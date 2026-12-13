import { vi } from "vitest";
import type { Me } from "./session";

export const me: Me = {
  account: { id: "a", name: "Rina", email: "rina@x.test", phone: null },
  company: { id: "t", name: "Acme", slug: "acme" },
  is_owner: false,
  mfa_enabled: false,
  mfa_setup_required: false,
  permissions: [],
};

type Answer = { status?: number; body?: unknown };
type Route = Answer | ((headers: Record<string, string>) => Answer);

/** Stands in for the API: answers by "METHOD /path" and records what was asked. */
export function fakeServer(routes: Record<string, Route>) {
  const calls: { key: string; headers: Record<string, string>; body: unknown }[] = [];

  vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
    const key = `${init.method} ${url.replace(/^\/v1/, "")}`;
    const headers = init.headers as Record<string, string>;
    calls.push({ key, headers, body: init.body ? JSON.parse(String(init.body)) : undefined });
    const route = routes[key];
    if (!route) throw new Error(`No fake answer for ${key}`);
    const { status = 200, body } = typeof route === "function" ? route(headers) : route;
    return new Response(status === 204 ? null : JSON.stringify(body ?? {}), { status });
  });

  const of = (key: string) => calls.filter((call) => call.key === key);
  return {
    count: (key: string) => of(key).length,
    headers: (key: string) => of(key).map((call) => call.headers),
    bodies: (key: string) => of(key).map((call) => call.body),
  };
}
