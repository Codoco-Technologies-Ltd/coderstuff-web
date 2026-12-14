// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { createMemoryRouter } from "react-router";
import { RouterProvider } from "react-router/dom";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { routes } from "./app/routes";
import { fakeServer, me } from "./auth/fake-server";
import * as session from "./auth/session";
import en from "./i18n/en.json";
import "./i18n";

beforeEach(() => session.reset());
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const page = (data: unknown[], more: object = {}) => ({
  body: {
    data,
    current_page: 1,
    last_page: 1,
    from: 1,
    to: data.length,
    total: data.length,
    ...more,
  },
});
const signedIn = (...permissions: string[]) => ({
  "POST /auth/refresh": { body: { access_token: "a1" } },
  "GET /me": { body: me },
  "GET /me/permissions": { body: { data: permissions } },
  "GET /me/companies": { body: { data: [] } },
});
const open = (path: string) => {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(<RouterProvider router={router} />);
  return router;
};

test("picked requests are approved one by one, at the step that was shown", async () => {
  const row = (id: string, step: number) => ({
    id,
    type: "leave",
    title: `Leave ${id}`,
    status: "pending",
    current_step: step,
    step_name: "Check",
    step_count: 2,
    requested_by_name: "Karim",
    created_at: "2026-12-14T09:00:00Z",
    escalated: false,
    for_name: null,
  });
  const server = fakeServer({
    ...signedIn(),
    "GET /approvals?box=inbox": page([row("r1", 0), row("r2", 1)]),
    "POST /approvals/r1/actions": { status: 204 },
    "POST /approvals/r2/actions": { status: 409, body: { code: "not_pending" } },
  });
  vi.spyOn(window, "confirm").mockReturnValue(true);
  open("/approvals");

  fireEvent.click(await screen.findByLabelText("Select all"));
  fireEvent.click(await screen.findByRole("button", { name: "Approve 2" }));

  expect(await screen.findByText(/Approved 1 request\. 1 could not be approved/)).toBeTruthy();
  expect(server.bodies("POST /approvals/r2/actions")).toEqual([{ action: "approve", step: 1 }]);
});

test("a form is checked before it is sent, then sent in the server's shapes", async () => {
  const server = fakeServer({
    ...signedIn(),
    "GET /forms/f1": {
      body: {
        id: "f1",
        title: "Laptop",
        entity: null,
        is_active: true,
        fields: [
          { key: "count", label: "Count", type: "number", required: true },
          { key: "note", label: "Note", type: "text" },
        ],
      },
    },
    "POST /forms/f1/submissions": { status: 201, body: { id: "s1" } },
  });
  open("/forms/f1");

  fireEvent.click(await screen.findByRole("button", { name: en.forms.send }));
  expect(screen.getByText(en.forms.required)).toBeTruthy();
  expect(server.count("POST /forms/f1/submissions")).toBe(0);

  fireEvent.change(screen.getByLabelText(/Count/), { target: { value: "2" } });
  fireEvent.click(screen.getByRole("button", { name: en.forms.send }));

  await waitFor(() =>
    expect(server.bodies("POST /forms/f1/submissions")).toEqual([{ answers: { count: 2 } }]),
  );
});

test("a new form names each field's key from its label", async () => {
  const server = fakeServer({
    ...signedIn("core.form.create"),
    "POST /forms": { status: 201, body: { id: "f2" } },
    "GET /forms?kind=open": page([]),
  });
  const router = open("/forms/new");

  fireEvent.change(await screen.findByLabelText(en.forms.formTitle), {
    target: { value: "Visit" },
  });
  fireEvent.change(screen.getByLabelText(en.forms.label), { target: { value: "Who visits?" } });
  fireEvent.click(screen.getByRole("button", { name: en.forms.addField }));
  fireEvent.change(screen.getAllByLabelText(en.forms.label)[1]!, { target: { value: "কখন" } });
  fireEvent.click(screen.getByRole("button", { name: en.forms.save }));

  await waitFor(() => expect(router.state.location.pathname).toBe("/forms"));
  expect(server.bodies("POST /forms")).toEqual([
    {
      title: "Visit",
      is_active: true,
      fields: [
        { key: "who_visits", label: "Who visits?", type: "text", required: false },
        { key: "field_2", label: "কখন", type: "text", required: false },
      ],
    },
  ]);
});
