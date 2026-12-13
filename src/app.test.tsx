// @vitest-environment jsdom
import { act, cleanup, render, screen } from "@testing-library/react";
import { createMemoryRouter, type RouteObject } from "react-router";
import { RouterProvider } from "react-router/dom";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { fakeServer, me } from "./auth/fake-server";
import * as session from "./auth/session";
import bn from "./i18n/bn.json";
import en from "./i18n/en.json";
import { routes } from "./app/routes";
import i18n from "./i18n";

beforeEach(async () => {
  session.reset();
  fakeServer({
    "POST /auth/refresh": { body: { access_token: "a1" } },
    "GET /me": { body: me },
    "GET /me/companies": { body: { data: [] } },
  });
  await session.restore();
});
afterEach(cleanup);

const open = (path: string, table: RouteObject[] = routes) =>
  render(<RouterProvider router={createMemoryRouter(table, { initialEntries: [path] })} />);

const keys = (value: object, prefix = ""): string[] =>
  Object.entries(value).flatMap(([key, child]) =>
    typeof child === "object" ? keys(child, `${prefix}${key}.`) : [prefix + key],
  );

test("both languages have the same texts", () => {
  expect(keys(bn)).toEqual(keys(en));
});

test("shows a section, and a not-found page for unknown addresses", async () => {
  open("/payroll");
  expect(await screen.findByRole("heading", { name: en.state.empty.title })).toBeTruthy();
  cleanup();
  open("/nope");
  expect(await screen.findByRole("heading", { name: en.state.notFound.title })).toBeTruthy();
});

test("a 403 from a page shows no-permission, a crash shows the error state", async () => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
  const failing = (thrown: unknown): RouteObject[] => [
    {
      ...routes[0],
      children: [
        {
          errorElement: (routes[0]!.children![0] as RouteObject).errorElement,
          children: [
            {
              path: "/x",
              loader: () => {
                throw thrown;
              },
              element: null,
            },
          ],
        },
      ],
    } as RouteObject,
  ];
  open("/x", failing(new Response("", { status: 403 })));
  expect(await screen.findByRole("heading", { name: en.state.forbidden.title })).toBeTruthy();
  cleanup();
  open("/x", failing(new Error("boom")));
  expect(await screen.findByRole("heading", { name: en.state.error.title })).toBeTruthy();
});

test("changing language updates the text, lang and direction", async () => {
  open("/");
  await act(() => i18n.changeLanguage("bn"));
  expect(screen.getByRole("heading", { name: bn.state.empty.title })).toBeTruthy();
  expect(document.documentElement.lang).toBe("bn");
  expect(document.documentElement.dir).toBe("ltr");
  await act(() => i18n.changeLanguage("ar"));
  expect(document.documentElement.dir).toBe("rtl");
});
