// The only requests the screens send themselves: signing in, choosing a name, and connecting an
// assistant (docs/spec/web/screens.md §2, §4.1, §4.8, §4.13). Every other goes through
// web/trip-store.

import { API, API_HEADER, updateFirst } from "../shell/index.ts";
import * as store from "../store/index.ts";
import type { Result } from "../store/index.ts";

/**
 * Set while a traveller has signed in and not yet chosen their name, so the next opening asks
 * again (§4.1). It holds the name their Google account gave, which the name starts as.
 */
const NAME_OWED = "itinero-name-owed";

async function request<T>(method: string, path: string, body?: unknown): Promise<Result<T>> {
  const headers: Record<string, string> = { [API_HEADER]: String(API) };
  const init: RequestInit = { method, headers, credentials: "same-origin" };
  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
    init.body = JSON.stringify(body);
  }
  let response: Response;
  try {
    response = await fetch(path, init);
  } catch {
    return { ok: false, refusal: { code: "offline", message: "This device has no connection. Connect it, and try again." } };
  }
  const answer = (await response.json().catch(() => ({}))) as T & { code?: string; message?: string };
  if (response.status === 204) return { ok: true, value: undefined as T };
  if (response.ok) return { ok: true, value: answer };
  if (answer.code === "update-first") updateFirst();
  const refusal: { code: string; message: string; details?: Record<string, string> } = {
    code: answer.code ?? "failed",
    message: answer.message ?? "Something went wrong. Try again.",
  };
  // A request to connect that is refused may say where to send the browser, to tell the assistant (§4.13).
  const redirect = (answer as { redirect?: unknown }).redirect;
  if (typeof redirect === "string") refusal.details = { redirect };
  return { ok: false, refusal };
}

/** A nonce for the next sign-in, and Itinero's client identifier at Google. */
export function nonce(): Promise<Result<{ nonce: string; google: string }>> {
  return request("POST", "/api/auth/nonce");
}

export type SignedIn = { account: string; email: string; name: string; named: boolean };

/** Sends Google's ID token, and records the account with the trip store once it is signed in. */
export async function signIn(idToken: string, nonce: string): Promise<Result<SignedIn>> {
  const result = await request<SignedIn>("POST", "/api/auth/sign-in", { provider: "google", idToken, nonce });
  if (!result.ok) return result;
  setNameOwed(result.value.named ? undefined : result.value.name);
  await store.signedIn(result.value.account);
  return result;
}

/** Sets the name other travellers see, and brings it to every trip's members (§4.8). */
export async function setName(name: string): Promise<Result<{ name: string }>> {
  const result = await request<{ name: string }>("PUT", "/api/auth/name", { name });
  if (result.ok) {
    setNameOwed(undefined);
    await store.catchUpAll();
  }
  return result;
}

/** What a traveller is asked to approve: the assistant's name, the host its access is sent to, and whether that is this computer (§4.13). */
export type Asking = { client: string; host: string; local: boolean };
/** One of the traveller's connections, as the settings list it (§4.8). */
export type Connection = { id: string; client: string; made: number; lastUsed: number | null };

/** What an assistant's request to connect, the query `/connect` was opened with, asks. */
export function askConnection(query: string): Promise<Result<Asking>> {
  return request("POST", "/api/connections/ask", { request: query });
}

/** Approves the request: gives where to send the browser, to give the assistant its code. */
export function approveConnection(query: string): Promise<Result<{ redirect: string }>> {
  return request("POST", "/api/connections", { request: query });
}

/** Refuses the request: gives where to send the browser, to tell the assistant. */
export function refuseConnection(query: string): Promise<Result<{ redirect: string }>> {
  return request("POST", "/api/connections/refuse", { request: query });
}

/** The traveller's connections, newest first. */
export function connections(): Promise<Result<Connection[]>> {
  return request("GET", "/api/connections");
}

/** Ends one of the traveller's connections. */
export function disconnect(id: string): Promise<Result<undefined>> {
  return request("DELETE", `/api/connections/${encodeURIComponent(id)}`);
}

/** Forgets the name owed, which holds a traveller's name, on signing out. */
export function forgetNameOwed(): void {
  setNameOwed(undefined);
}

/** The name a traveller who has not chosen one starts from, or undefined once they have. */
export function nameOwed(): string | undefined {
  try {
    return localStorage.getItem(NAME_OWED) ?? undefined;
  } catch {
    return undefined;
  }
}

function setNameOwed(given: string | undefined): void {
  try {
    if (given !== undefined) localStorage.setItem(NAME_OWED, given);
    else localStorage.removeItem(NAME_OWED);
  } catch {
    // Not kept: the traveller is asked only in this window.
  }
}
