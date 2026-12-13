// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { createMemoryRouter } from "react-router";
import { RouterProvider } from "react-router/dom";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { routes } from "../app/routes";
import { fakeServer, me } from "../auth/fake-server";
import * as session from "../auth/session";
import en from "../i18n/en.json";
import "../i18n";

beforeEach(() => session.reset());
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const page = (data: unknown[]) => ({
  body: { data, current_page: 1, last_page: 1, from: 1, to: data.length, total: data.length },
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
const heading = (name: string) => screen.findByRole("heading", { name });
const perm = (key: string, description: string) => ({
  key,
  module: "core",
  description,
  sensitive: false,
});

test("the menu shows only what the person may open, and a refused list says so", async () => {
  fakeServer({
    ...signedIn("core.audit.view"),
    "GET /users": { status: 403, body: { code: "forbidden" } },
    "GET /roles": { status: 403 },
  });
  open("/users");

  await heading(en.state.forbidden.title);
  const menu = screen.getAllByRole("navigation", { name: en.nav.label })[0]!;
  expect(within(menu).queryByRole("link", { name: en.nav.audit })).not.toBeNull();
  expect(within(menu).queryByRole("link", { name: en.nav.users })).toBeNull();
  expect(within(menu).queryByRole("link", { name: en.nav.roles })).toBeNull();
});

test("the answer to 'can they' says which roles would allow it", async () => {
  fakeServer({
    ...signedIn("core.assignment.view"),
    "GET /users/u1": {
      body: { id: "u1", name: "Karim", status: "active", sign_in: "k@x.test", is_owner: false },
    },
    "GET /assignments?user_id=u1": page([]),
    "GET /permissions": { body: { data: [perm("core.role.create", "Add roles")] } },
    "GET /access/explain?user_id=u1&permission=core.role.create": {
      body: { allowed: "no", reason: null, ways: [], roles: ["Admin"] },
    },
  });
  open("/users/u1");
  await heading("Karim");

  const action = await screen.findByLabelText(en.check.action);
  fireEvent.change(action, { target: { value: "core.role.create" } });
  fireEvent.click(screen.getByRole("button", { name: en.check.submit }));

  expect(await screen.findByText(/Roles that do: Admin\./)).toBeTruthy();
  expect(screen.getByText(/None of Karim's roles include this\./)).toBeTruthy();
  // Without the right to give roles there is no form for it.
  expect(screen.queryByRole("button", { name: en.person.giveSubmit })).toBeNull();
});

test("a copied role is saved with what was ticked, and what is not held cannot be given", async () => {
  const server = fakeServer({
    ...signedIn("core.role.view", "core.role.create", "core.audit.view"),
    "GET /roles": {
      body: {
        data: [
          {
            id: "r1",
            key: "auditor",
            name: "Auditor",
            is_system: true,
            permissions: [{ permission: "core.role.view", scope: "tenant" }],
          },
        ],
      },
    },
    "GET /permissions": {
      body: {
        data: [
          perm("core.role.view", "See roles"),
          perm("core.audit.view", "Read the log"),
          perm("core.role.delete", "Remove roles"),
        ],
      },
    },
    "POST /roles": { status: 201, body: { id: "r2" } },
  });
  const router = open("/roles/new?copy=r1");
  const audit = await screen.findByLabelText(en.perm.core_audit_view);

  expect(screen.getByLabelText<HTMLInputElement>(en.perm.core_role_delete).disabled).toBe(true);
  fireEvent.click(audit);
  fireEvent.click(screen.getByRole("button", { name: en.roles.save }));

  await waitFor(() => expect(router.state.location.pathname).toBe("/roles"));
  expect(server.bodies("POST /roles")).toEqual([
    {
      name: "Copy of Auditor",
      permissions: [
        { permission: "core.role.view", scope: "tenant" },
        { permission: "core.audit.view", scope: "tenant" },
      ],
    },
  ]);
});

test("the audit log reads in words, with names for ids, and filters in the address", async () => {
  const id = "0190a000-0000-7000-8000-00000000000a";
  const entry = {
    id: 1,
    at: "2026-12-13T09:00:00Z",
    actor: { type: "account", id: "a", name: "Rina" },
    action: "assignment.created",
    target: "t",
    before: null,
    after: { user_id: id },
    ip: null,
  };
  const answer = {
    body: { ...page([entry]).body, names: { [id]: "Karim" } },
  };
  fakeServer({
    ...signedIn("core.audit.view"),
    "GET /audit": answer,
    "GET /audit?log=sign_ins": { body: { ...page([]).body, names: {} } },
  });
  const router = open("/audit");

  expect(await screen.findByText(en.audit.action_assignment_created)).toBeTruthy();
  expect(screen.getByText(`${en.audit.field_user_id}: Karim`)).toBeTruthy();

  fireEvent.click(screen.getByRole("button", { name: en.audit.sign_ins }));
  expect(await screen.findByText(en.audit.none)).toBeTruthy();
  expect(router.state.location.search).toBe("?log=sign_ins");
  expect(screen.queryByLabelText(en.audit.what)).toBeNull();
});
