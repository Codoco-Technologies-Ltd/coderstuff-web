import { beforeEach, expect, test, vi } from "vitest";
import { fakeServer, me } from "./fake-server";
import * as session from "./session";

beforeEach(() => session.reset());

test("signing in keeps the token in memory and loads the person", async () => {
  const server = fakeServer({
    "POST /auth/login": { body: { access_token: "a1", expires_in: 900 } },
    "GET /me": { body: me },
  });

  expect(await session.signIn("rina@x.test", "pw")).toBeNull();

  expect(session.state().status).toBe("signedIn");
  expect(server.headers("GET /me")[0]?.Authorization).toBe("Bearer a1");
  expect(server.bodies("POST /auth/login")[0]).toEqual({
    identifier: "rina@x.test",
    password: "pw",
  });
});

test("two-step sign-in gives back a challenge and stays signed out", async () => {
  fakeServer({ "POST /auth/login": { body: { mfa_required: true, challenge: "c1" } } });

  expect(await session.signIn("rina@x.test", "pw")).toBe("c1");

  expect(session.state().status).not.toBe("signedIn");
});

test("requests that find the token expired share one refresh and are tried again", async () => {
  let token = "old";
  const server = fakeServer({
    "POST /auth/login": { body: { access_token: "old", expires_in: 900 } },
    "GET /me": { body: me },
    "POST /auth/refresh": () => {
      token = "new";
      return { body: { access_token: "new", expires_in: 900 } };
    },
    "GET /me/sessions": (headers) =>
      headers.Authorization === `Bearer ${token}` ? { body: { data: [] } } : { status: 401 },
  });
  await session.signIn("rina@x.test", "pw");
  token = "expired-by-now";

  await Promise.all([session.call("get", "/me/sessions"), session.call("get", "/me/sessions")]);

  expect(server.count("POST /auth/refresh")).toBe(1);
});

test("a refused refresh ends the session and says so", async () => {
  fakeServer({
    "POST /auth/login": { body: { access_token: "a1", expires_in: 900 } },
    "GET /me": { body: me },
    "GET /me/sessions": { status: 401 },
    "POST /auth/refresh": { status: 401, body: { code: "session_ended" } },
  });
  await session.signIn("rina@x.test", "pw");

  await expect(session.call("get", "/me/sessions")).rejects.toMatchObject({ status: 401 });

  expect(session.state()).toMatchObject({ status: "anonymous", ended: true });
});

test("starting with no cookie is signed out, without saying a session ended", async () => {
  fakeServer({ "POST /auth/refresh": { status: 401 } });

  await session.restore();

  expect(session.state()).toMatchObject({ status: "anonymous", ended: false });
});

test("starting with no connection can be tried again", async () => {
  vi.stubGlobal("fetch", () => Promise.reject(new TypeError("offline")));
  await session.restore();
  expect(session.state().status).toBe("offline");

  fakeServer({
    "POST /auth/refresh": { body: { access_token: "a1", expires_in: 900 } },
    "GET /me": { body: me },
  });
  await session.restore();
  expect(session.state().status).toBe("signedIn");
});

test("a wrong password at sign-in does not try to refresh", async () => {
  const server = fakeServer({ "POST /auth/login": { status: 422 } });

  await expect(session.signIn("rina@x.test", "no")).rejects.toMatchObject({ status: 422 });

  expect(server.count("POST /auth/refresh")).toBe(0);
});
