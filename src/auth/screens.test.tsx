// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { createMemoryRouter } from "react-router";
import { RouterProvider } from "react-router/dom";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { routes } from "../app/routes";
import en from "../i18n/en.json";
import "../i18n";
import { safeNext } from "./Gate";
import { fakeServer, me } from "./fake-server";
import * as session from "./session";

beforeEach(() => session.reset());
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  history.replaceState(null, "", "/");
});

const open = (path: string) => {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(<RouterProvider router={router} />);
  return router;
};
const type = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
const press = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
const heading = (name: string) => screen.findByRole("heading", { name });
const signedIn = (extra: object = {}) => ({
  "POST /auth/refresh": { body: { access_token: "a1" } },
  "GET /me": { body: { ...me, ...extra } },
});

test("a signed-out visitor is sent to sign in and comes back afterwards", async () => {
  fakeServer({
    "POST /auth/refresh": { status: 401 },
    "POST /auth/login": { body: { access_token: "a1" } },
    "GET /me": { body: me },
    "GET /me/sessions": { body: { data: [] } },
    "GET /me/companies": { body: { data: [] } },
  });
  const router = open("/account");
  await heading(en.signIn.title);

  type(en.field.identifier, "rina@x.test");
  type(en.field.password, "pw");
  press(en.signIn.submit);

  await heading(en.account.title);
  expect(router.state.location.pathname).toBe("/account");
});

test("a refusal is shown in our words and keeps what was typed", async () => {
  fakeServer({
    "POST /auth/refresh": { status: 401 },
    "POST /auth/login": {
      status: 422,
      body: { code: "invalid_credentials", message: "server words" },
    },
  });
  open("/sign-in");
  await heading(en.signIn.title);
  type(en.field.identifier, "EMP-042");
  type(en.field.password, "wrong");
  press(en.signIn.submit);

  expect((await screen.findByRole("alert")).textContent).toContain(en.error.invalid_credentials);
  expect(screen.queryByText("server words")).toBeNull();
  expect(screen.getByLabelText<HTMLInputElement>(en.field.identifier).value).toBe("EMP-042");
});

test("the second step asks for a code", async () => {
  const server = fakeServer({
    "POST /auth/refresh": { status: 401 },
    "POST /auth/login": { body: { mfa_required: true, challenge: "c1" } },
    "POST /auth/mfa": { body: { access_token: "a1" } },
    "GET /me": { body: me },
  });
  open("/sign-in");
  await heading(en.signIn.title);
  type(en.field.identifier, "rina@x.test");
  type(en.field.password, "pw");
  press(en.signIn.submit);

  await heading(en.code.title);
  type(en.field.code, " 123456 ");
  press(en.code.submit);

  await heading(en.state.empty.title);
  expect(server.bodies("POST /auth/mfa")[0]).toEqual({ challenge: "c1", code: "123456" });
});

test("an owner without two-step sign-in only reaches its setup", async () => {
  fakeServer(signedIn({ is_owner: true, mfa_setup_required: true }));
  open("/payroll");

  await heading(en.mfa.title);
});

test("a reset link's token leaves the address bar and is sent with the password", async () => {
  const server = fakeServer({ "POST /auth/password/reset": { status: 204 } });
  history.replaceState(null, "", "/reset-password#token=abc123");
  open("/reset-password");
  await heading(en.reset.title);
  expect(location.hash).toBe("");

  type(en.field.newPassword, "a-long-new-password");
  press(en.reset.submit);

  await screen.findByText(en.reset.done);
  expect(server.bodies("POST /auth/password/reset")[0]).toEqual({
    token: "abc123",
    password: "a-long-new-password",
  });
});

test("a used link says so and offers a new one", async () => {
  fakeServer({ "POST /auth/password/reset": { status: 422, body: { code: "invalid_link" } } });
  history.replaceState(null, "", "/reset-password#token=old");
  open("/reset-password");
  await heading(en.reset.title);
  type(en.field.newPassword, "a-long-new-password");
  press(en.reset.submit);

  await heading(en.link.title);
});

test("the account page lists devices and signs one out after asking", async () => {
  const at = "2026-12-13T10:00:00Z";
  const server = fakeServer({
    ...signedIn(),
    "GET /me/companies": { body: { data: [] } },
    "GET /me/sessions": {
      body: {
        data: [
          { id: "s1", user_agent: "", ip: "10.0.0.1", last_seen_at: at, current: true },
          { id: "s2", user_agent: "", ip: "10.0.0.2", last_seen_at: at, current: false },
        ],
      },
    },
    "DELETE /me/sessions/s2": { status: 204 },
  });
  const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
  open("/account");
  await screen.findByText(/10\.0\.0\.2/);

  press(en.devices.end);
  expect(server.count("DELETE /me/sessions/s2")).toBe(0);

  confirm.mockReturnValue(true);
  press(en.devices.end);
  await waitFor(() => expect(server.count("DELETE /me/sessions/s2")).toBe(1));
});

test("after sign-in only an address inside the app is opened", () => {
  expect(safeNext("/payroll?month=2")).toBe("/payroll?month=2");
  for (const bad of [null, "", "https://evil.test", "//evil.test", "/\\evil.test", "/\t/evil.test"])
    expect(safeNext(bad)).toBe("/");
});
