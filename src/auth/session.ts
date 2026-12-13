import { ApiError, createApiClient, type RequestOptions } from "@codoco-technologies-ltd/shared-ts";
import { useSyncExternalStore } from "react";

export interface Me {
  account: { id: string; name: string; email: string | null; phone: string | null };
  company: { id: string; name: string; slug: string };
  is_owner: boolean;
  mfa_enabled: boolean;
  mfa_setup_required: boolean;
  /** What this person may open company-wide. */
  permissions: string[];
}

interface Tokens {
  access_token: string;
}

export type SessionState =
  | { status: "unknown" | "offline"; me: null; ended: false }
  | { status: "anonymous"; me: null; ended: boolean }
  | { status: "signedIn"; me: Me; ended: false };

const UNKNOWN: SessionState = { status: "unknown", me: null, ended: false };

// Memory only: page scripts that get in later find nothing stored. The refresh token is an HttpOnly cookie.
let token: string | null = null;
let current: SessionState = UNKNOWN;
let refreshing: Promise<boolean> | null = null;
let restoring: Promise<void> | null = null;
const listeners = new Set<() => void>();

// The API is on the company's own address, so there is no host to configure.
const api = createApiClient({ baseUrl: "/v1", token: () => token });

function set(next: SessionState) {
  current = next;
  listeners.forEach((listener) => listener());
}

function signedOut(ended: boolean) {
  token = null;
  set({ status: "anonymous", me: null, ended });
}

export const state = () => current;

export function useSession(): SessionState {
  return useSyncExternalStore((listener) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
  }, state);
}

/** For tests. */
export function reset() {
  token = null;
  refreshing = restoring = null;
  set(UNKNOWN);
}

/** False when the server says the session is over. Throws when it cannot be asked. */
function refresh(): Promise<boolean> {
  const ask = async () => {
    try {
      token = (await api.post<Tokens>("/auth/refresh")).access_token;
      return true;
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) return false;
      throw error;
    }
  };
  // A refresh token works once, so tabs take turns: two at once would end the session.
  refreshing ??= (
    navigator.locks ? Promise.resolve(navigator.locks.request("cs-refresh", ask)) : ask()
  ).finally(() => (refreshing = null));
  return refreshing;
}

type Method = "get" | "post" | "put" | "delete";

/** A request as the signed-in person, renewing the access token once if it has run out. */
export async function call<T = void>(
  method: Method,
  path: string,
  init?: RequestOptions,
): Promise<T> {
  try {
    return await api[method]<T>(path, init);
  } catch (error) {
    if (!(error instanceof ApiError) || error.status !== 401) throw error;
    if (!(await refresh())) {
      signedOut(true);
      throw error;
    }
    return api[method]<T>(path, init);
  }
}

export async function loadMe() {
  const me = await call<Me>("get", "/me");
  let permissions: string[] = [];
  if (!me.mfa_setup_required) {
    // Without the list only the administration menu is missing; the rest works.
    permissions = await call<{ data: string[] }>("get", "/me/permissions").then(
      (answer) => answer.data,
      () => [],
    );
  }
  set({ status: "signedIn", me: { ...me, permissions }, ended: false });
}

/** Picks up the session the browser already has, once per page load. */
export function restore(): Promise<void> {
  restoring ??= (async () => {
    try {
      if (await refresh()) await loadMe();
      else signedOut(false);
    } catch {
      set({ status: "offline", me: null, ended: false });
    }
  })().finally(() => (restoring = null));
  return restoring;
}

/** Returns the challenge when a second step is needed, or null once signed in. */
export async function signIn(identifier: string, password: string): Promise<string | null> {
  const answer = await api.post<Tokens & { challenge?: string }>("/auth/login", {
    body: { identifier, password },
  });
  if (answer.challenge) return answer.challenge;
  token = answer.access_token;
  await loadMe();
  return null;
}

export async function secondStep(challenge: string, code: string) {
  token = (await api.post<Tokens>("/auth/mfa", { body: { challenge, code } })).access_token;
  await loadMe();
}

export async function signOut() {
  try {
    await call("post", "/auth/logout");
  } catch (error) {
    // Already over is as good; anything else leaves the person signed in, and they are told.
    if (!(error instanceof ApiError) || error.status !== 401) throw error;
  }
  signedOut(false);
}
