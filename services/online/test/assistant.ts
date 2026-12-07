// A stand-in assistant, which registers, asks a traveller to approve it, and takes its tokens with
// PKCE, as Claude Code does (docs/spec/access/connections.md §4.7, docs/spec/planner/tools.md §4.8).

import { expect } from "vitest";
import { toBase64url } from "../src/bytes.ts";
import { api, json, ORIGIN, send, type SignedIn } from "./helpers.ts";

export const CALLBACK = "http://localhost:33418/callback";

/** A request to one of the OAuth provider's own paths, or the MCP server's. */
export function oauth(path: string, init: RequestInit = {}): Promise<Response> {
  return send(new Request(`${ORIGIN}${path}`, init));
}

/** Registers an assistant, as Claude Code does on its first connection, and gives its client ID. */
export async function register(name = "Claude Code", redirect = CALLBACK): Promise<string> {
  const response = await oauth("/oauth/register", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      client_name: name,
      redirect_uris: [redirect],
      grant_types: ["authorization_code", "refresh_token"],
      response_types: ["code"],
      token_endpoint_auth_method: "none",
    }),
  });
  expect(response.status).toBe(201);
  return (await json<{ client_id: string }>(response)).client_id;
}

export type Asked = { client: string; query: string; verifier: string; state: string };

/** The query an assistant opens the screen at /connect with, using PKCE as Claude Code does. */
export async function asking(client: string, redirect = CALLBACK): Promise<Asked> {
  const verifier = toBase64url(crypto.getRandomValues(new Uint8Array(32)));
  const challenge = toBase64url(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier))));
  const state = crypto.randomUUID();
  const query = new URLSearchParams({
    response_type: "code",
    client_id: client,
    redirect_uri: redirect,
    code_challenge: challenge,
    code_challenge_method: "S256",
    state,
    scope: "trips",
    resource: `${ORIGIN}/mcp`,
  });
  return { client, query: `?${query}`, verifier, state };
}

export type Tokens = { access_token: string; refresh_token: string; token_type: string; expires_in: number };

export async function tokenRequest(fields: Record<string, string>): Promise<Response> {
  return oauth("/oauth/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams(fields).toString(),
  });
}

/** Approves an assistant's request as a traveller, and takes its tokens with the code given. */
export async function approveAndTake(by: SignedIn, asked: Asked): Promise<Tokens> {
  const approved = await api("/api/connections", { method: "POST", session: by.session, body: { request: asked.query } });
  expect(approved.status).toBe(201);
  const redirect = new URL((await json<{ redirect: string }>(approved)).redirect);
  expect(`${redirect.origin}${redirect.pathname}`).toBe(CALLBACK);
  expect(redirect.searchParams.get("state")).toBe(asked.state);
  expect(redirect.searchParams.get("iss")).toBe(ORIGIN);
  const taken = await tokenRequest({
    grant_type: "authorization_code",
    code: redirect.searchParams.get("code")!,
    redirect_uri: CALLBACK,
    client_id: asked.client,
    code_verifier: asked.verifier,
    resource: `${ORIGIN}/mcp`,
  });
  expect(taken.status).toBe(200);
  return json<Tokens>(taken);
}

/** Registers an assistant, and connects it to a traveller's account. */
export async function connect(by: SignedIn, name = "Claude Code"): Promise<Tokens & { client: string }> {
  const client = await register(name);
  return { ...(await approveAndTake(by, await asking(client))), client };
}

