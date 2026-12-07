// Every check in the verification of each requirement access/connections claims, with an assistant
// that registers, asks a traveller to approve it, and takes its tokens as Claude Code does, and each
// refusal of docs/spec/access/connections.md §3.2 (§4.7).

import { createScheduledController, env } from "cloudflare:test";
import { afterEach, describe, expect, test, vi } from "vitest";
import { IDLE_LIFE, noteUse, whoConnected } from "../src/connections.ts";
import worker from "../src/index.ts";
import type { Person } from "./google.ts";
import { approveAndTake, asking, CALLBACK, connect, oauth, register, tokenRequest, type Tokens } from "./assistant.ts";
import { api, expectRefused, json, ORIGIN, send, signIn, type SignedIn } from "./helpers.ts";

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

let people = 0;
function person(): Person {
  people++;
  return { sub: `connections-${people}`, email: `connecting${people}@example.com`, name: `Connecting ${people}` };
}

afterEach(() => {
  vi.useRealTimers();
});

function bearer(token: string): Request {
  return new Request(`${ORIGIN}/mcp`, { method: "POST", headers: { Authorization: `Bearer ${token}` } });
}

type Listed = { id: string; client: string; made: number; lastUsed: number | null };

async function connections(by: SignedIn): Promise<Listed[]> {
  const response = await api("/api/connections", { session: by.session });
  expect(response.status).toBe(200);
  return json<Listed[]>(response);
}

async function refresh(client: string, token: string): Promise<Response> {
  return tokenRequest({ grant_type: "refresh_token", refresh_token: token, client_id: client });
}

describe("ACC:CONNECTIONS-F1 — an assistant connects only once its traveller approves it, signed in", () => {
  test("a traveller signed in is shown the assistant's name and where its access goes", async () => {
    const traveller = await signIn(person());
    const asked = await asking(await register("Claude Code"));
    const response = await api("/api/connections/ask", { method: "POST", session: traveller.session, body: { request: asked.query } });
    expect(response.status).toBe(200);
    expect(await json(response)).toEqual({ client: "Claude Code", host: "localhost", local: true });
  });

  test("asking or approving with no session is refused, and no connection is made", async () => {
    const asked = await asking(await register());
    await expectRefused(await api("/api/connections/ask", { method: "POST", body: { request: asked.query } }), 401, "no-session");
    await expectRefused(await api("/api/connections", { method: "POST", body: { request: asked.query } }), 401, "no-session");
  });

  test("approving gives the assistant a code, which it exchanges for tokens that work", async () => {
    const traveller = await signIn(person());
    const tokens = await connect(traveller);
    expect(tokens.token_type.toLowerCase()).toBe("bearer");
    expect(tokens.expires_in).toBe(3600);
    const who = await whoConnected(bearer(tokens.access_token));
    expect(who.ok && who.value.account.id).toBe(traveller.account);
  });

  test("refusing sends the assistant away with access_denied, and makes no connection", async () => {
    const traveller = await signIn(person());
    const asked = await asking(await register());
    const response = await api("/api/connections/refuse", { method: "POST", body: { request: asked.query } });
    expect(response.status).toBe(200);
    const redirect = new URL((await json<{ redirect: string }>(response)).redirect);
    expect(redirect.searchParams.get("error")).toBe("access_denied");
    expect(redirect.searchParams.get("state")).toBe(asked.state);
    expect(redirect.searchParams.get("code")).toBeNull();
    expect(await connections(traveller)).toEqual([]);
  });

  test("a code is taken only with the verifier it was asked with, and only once", async () => {
    const traveller = await signIn(person());
    const asked = await asking(await register());
    const approved = await api("/api/connections", { method: "POST", session: traveller.session, body: { request: asked.query } });
    const code = new URL((await json<{ redirect: string }>(approved)).redirect).searchParams.get("code")!;
    const fields = { grant_type: "authorization_code", code, redirect_uri: CALLBACK, client_id: asked.client };
    expect((await tokenRequest({ ...fields, code_verifier: "a-verifier-the-assistant-never-sent-at-all-0000" })).status).toBe(400);
    expect((await tokenRequest({ ...fields, code_verifier: asked.verifier })).status).toBe(200);
    expect((await tokenRequest({ ...fields, code_verifier: asked.verifier })).status).toBe(400);
  });

  test("a request to connect from an unknown assistant, or to an address it did not register, is refused on the screen", async () => {
    const traveller = await signIn(person());
    const unknown = await asking("no-such-client");
    const first = await api("/api/connections/ask", { method: "POST", session: traveller.session, body: { request: unknown.query } });
    const refusal = await json<{ code: string; message: string; redirect?: string }>(first);
    expect({ status: first.status, code: refusal.code, redirect: refusal.redirect }).toEqual({ status: 400, code: "bad-connection", redirect: undefined });
    expect(refusal.message).toMatch(/^[A-Z].*\.$/);

    const elsewhere = await asking(await register(), "http://evil.example/callback");
    const second = await api("/api/connections", { method: "POST", session: traveller.session, body: { request: elsewhere.query } });
    const refused = await json<{ code: string; redirect?: string }>(second);
    expect({ status: second.status, code: refused.code, redirect: refused.redirect }).toEqual({ status: 400, code: "bad-connection", redirect: undefined });
    expect(await connections(traveller)).toEqual([]);
  });

  test("a request to connect not in the form Itinero reads is refused", async () => {
    const traveller = await signIn(person());
    const response = await api("/api/connections/ask", { method: "POST", session: traveller.session, body: { request: 42 } });
    expect((await json<{ code: string }>(response)).code).toBe("bad-connection");
    await expectRefused(await api("/api/connections/ask", { method: "POST", session: traveller.session, body: "[]" }), 400, "malformed");
  });
});

describe("ACC:CONNECTIONS-F2 — each request with a connection's token is made by its traveller's account", () => {
  test("a token gives its own traveller's account, and a second traveller's gives theirs", async () => {
    const one = await signIn(person());
    const two = await signIn(person());
    const first = await connect(one);
    const second = await connect(two);
    const a = await whoConnected(bearer(first.access_token));
    const b = await whoConnected(bearer(second.access_token));
    expect(a.ok && a.value.account.id).toBe(one.account);
    expect(b.ok && b.value.account.id).toBe(two.account);
  });

  test("a request with no token, a made-up one, or a refresh token is refused", async () => {
    const tokens = await connect(await signIn(person()));
    for (const request of [new Request(`${ORIGIN}/mcp`), bearer("u-made-up:g-made-up:nothing"), bearer(tokens.refresh_token)]) {
      const who = await whoConnected(request);
      expect(!who.ok && who.refusal.code).toBe("no-connection");
    }
  });

  test("a refreshed token names the same account", async () => {
    const traveller = await signIn(person());
    const tokens = await connect(traveller);
    const refreshed = await refresh(tokens.client, tokens.refresh_token);
    expect(refreshed.status).toBe(200);
    const who = await whoConnected(bearer((await json<Tokens>(refreshed)).access_token));
    expect(who.ok && who.value.account.id).toBe(traveller.account);
  });

  test("the MCP server challenges a request with no token, naming where to connect, and passes one with a token", async () => {
    const none = await oauth("/mcp", { method: "POST" });
    expect(none.status).toBe(401);
    expect(none.headers.get("WWW-Authenticate")).toContain(`resource_metadata="${ORIGIN}/.well-known/oauth-protected-resource/mcp"`);
    expect(none.headers.get("WWW-Authenticate")).toContain(`scope="trips"`);

    const metadata = await json<{ resource: string; authorization_servers: string[] }>(await oauth("/.well-known/oauth-protected-resource/mcp"));
    expect(metadata).toMatchObject({ resource: `${ORIGIN}/mcp`, authorization_servers: [ORIGIN] });
    const server = await json<Record<string, unknown>>(await oauth("/.well-known/oauth-authorization-server"));
    expect(server).toMatchObject({
      issuer: ORIGIN,
      authorization_endpoint: `${ORIGIN}/connect`,
      token_endpoint: `${ORIGIN}/oauth/token`,
      registration_endpoint: `${ORIGIN}/oauth/register`,
    });

    const tokens = await connect(await signIn(person()));
    const passed = await send(
      new Request(`${ORIGIN}/mcp`, {
        method: "POST",
        headers: { Authorization: `Bearer ${tokens.access_token}`, "Content-Type": "application/json", Accept: "application/json, text/event-stream" },
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list", params: {} }),
      }),
    );
    expect(passed.status).toBe(200);
  });

  test("a request with a token needs no version of the web app, and one under /api/ is not made with a token", async () => {
    const traveller = await signIn(person());
    const tokens = await connect(traveller);
    await expectRefused(await api("/api/connections", { headers: { Authorization: `Bearer ${tokens.access_token}` } }), 401, "no-session");
  });
});

describe("ACC:CONNECTIONS-F3 — a traveller sees each of their connections, when it was made and when last used", () => {
  test("two connections are listed newest first, by the assistant's name, and no other traveller sees them", async () => {
    const traveller = await signIn(person());
    const before = Date.now();
    await connect(traveller, "Claude Code");
    await connect(traveller, "Claude Code on the laptop");
    const listed = await connections(traveller);
    expect(listed.map((one) => one.client).sort()).toEqual(["Claude Code", "Claude Code on the laptop"]);
    for (const one of listed) {
      expect(one.id).toMatch(/^c-[A-Za-z0-9_-]{22}$/);
      expect(one.made).toBeGreaterThanOrEqual(Math.floor(before / 1000) * 1000);
      expect(one.lastUsed).toBeNull();
    }
    expect(listed[0]!.made).toBeGreaterThanOrEqual(listed[1]!.made);
    expect(await connections(await signIn(person()))).toEqual([]);
  });

  test("a connection's last use is given once it is used, and written at most once an hour", async () => {
    const traveller = await signIn(person());
    const tokens = await connect(traveller);
    const now = Date.now();
    await whoConnected(bearer(tokens.access_token), now);
    expect((await connections(traveller))[0]!.lastUsed).toBe(now);
    await whoConnected(bearer(tokens.access_token), now + 30 * 60 * 1000);
    expect((await connections(traveller))[0]!.lastUsed).toBe(now);
    await whoConnected(bearer(tokens.access_token), now + HOUR);
    expect((await connections(traveller))[0]!.lastUsed).toBe(now + HOUR);
  });

  test("the list needs a session", async () => {
    await expectRefused(await api("/api/connections"), 401, "no-session");
  });
});

describe("ACC:CONNECTIONS-F4 — a traveller ends any of their connections, and it is refused from then on", () => {
  test("ending one refuses its tokens, and leaves the traveller's others working", async () => {
    const traveller = await signIn(person());
    const ended = await connect(traveller, "Ended");
    const kept = await connect(traveller, "Kept");
    const id = (await connections(traveller)).find((one) => one.client === "Ended")!.id;
    expect((await api(`/api/connections/${id}`, { method: "DELETE", session: traveller.session })).status).toBe(204);

    const refused = await whoConnected(bearer(ended.access_token));
    expect(!refused.ok && refused.refusal.code).toBe("no-connection");
    expect((await refresh(ended.client, ended.refresh_token)).status).toBe(400);
    const working = await whoConnected(bearer(kept.access_token));
    expect(working.ok).toBe(true);
    expect((await connections(traveller)).map((one) => one.client)).toEqual(["Kept"]);
  });

  test("a traveller cannot end another traveller's connection, nor one already ended", async () => {
    const owner = await signIn(person());
    const other = await signIn(person());
    await connect(owner);
    const id = (await connections(owner))[0]!.id;
    await expectRefused(await api(`/api/connections/${id}`, { method: "DELETE", session: other.session }), 404, "not-a-connection");
    expect(await connections(owner)).toHaveLength(1);
    await api(`/api/connections/${id}`, { method: "DELETE", session: owner.session });
    await expectRefused(await api(`/api/connections/${id}`, { method: "DELETE", session: owner.session }), 404, "not-a-connection");
  });

  test("an identifier that is not one, a broken escape among them, is refused with not-a-connection", async () => {
    const traveller = await signIn(person());
    await connect(traveller);
    for (const id of ["c-nothing", "%E0%A4%A", "%"]) {
      await expectRefused(await api(`/api/connections/${id}`, { method: "DELETE", session: traveller.session }), 404, "not-a-connection");
    }
    expect(await connections(traveller)).toHaveLength(1);
  });

  test("a use noted after the connection ended writes nothing, and the daily task forgets it a day later", async () => {
    const traveller = await signIn(person());
    const tokens = await connect(traveller);
    expect((await whoConnected(bearer(tokens.access_token))).ok).toBe(true);
    const id = (await connections(traveller))[0]!.id;
    const row = () =>
      env.DB.prepare("SELECT last_used, ended FROM connection_uses WHERE connection = ?1").bind(id).first<{ last_used: number; ended: number | null }>();
    const before = (await row())!.last_used;
    expect((await api(`/api/connections/${id}`, { method: "DELETE", session: traveller.session })).status).toBe(204);

    // A request whose token was checked just before the connection ended notes its use just after.
    await noteUse(id, traveller.account, Date.now() + 2 * HOUR);
    expect((await row())!.last_used).toBe(before);
    expect((await row())!.ended).not.toBeNull();

    const ended = (await row())!.ended!;
    await worker.scheduled!(createScheduledController({ scheduledTime: ended + DAY - 1 }), env, {} as ExecutionContext);
    expect(await row()).not.toBeNull();
    await worker.scheduled!(createScheduledController({ scheduledTime: ended + DAY }), env, {} as ExecutionContext);
    expect(await row()).toBeNull();
  });

  test("signing out of the web app ends no connection", async () => {
    const traveller = await signIn(person());
    const tokens = await connect(traveller);
    await api("/api/auth/sign-out", { method: "POST", session: traveller.session });
    const who = await whoConnected(bearer(tokens.access_token));
    expect(who.ok).toBe(true);
  });

  test("approving the same assistant again replaces its connection", async () => {
    const traveller = await signIn(person());
    const first = await connect(traveller);
    const again = await approveAndTake(traveller, await asking(first.client));
    expect(await connections(traveller)).toHaveLength(1);
    expect((await whoConnected(bearer(first.access_token))).ok).toBe(false);
    expect((await whoConnected(bearer(again.access_token))).ok).toBe(true);
  });
});

describe("ACC:CONNECTIONS-F5 — a connection unused for 30 days ends by itself", () => {
  test("a connection refreshed within 30 days keeps working, and one left 30 days is refused", async () => {
    const traveller = await signIn(person());
    const tokens = await connect(traveller);
    const start = Date.now();
    vi.useFakeTimers({ toFake: ["Date"] });

    vi.setSystemTime(start + 29 * DAY);
    const kept = await refresh(tokens.client, tokens.refresh_token);
    expect(kept.status).toBe(200);
    const next = await json<Tokens>(kept);

    vi.setSystemTime(start + 29 * DAY + 2 * HOUR);
    expect((await whoConnected(bearer(next.access_token))).ok).toBe(false);

    vi.setSystemTime(start + 58 * DAY);
    const still = await refresh(tokens.client, next.refresh_token);
    expect(still.status).toBe(200);
    const last = await json<Tokens>(still);

    vi.setSystemTime(start + 58 * DAY + IDLE_LIFE + HOUR);
    expect((await refresh(tokens.client, last.refresh_token)).status).toBe(400);
    expect(await connections(traveller)).toEqual([]);
  });

  test("the daily task forgets the last use of a connection that ended by going unused", async () => {
    const traveller = await signIn(person());
    const tokens = await connect(traveller);
    const now = Date.now();
    await whoConnected(bearer(tokens.access_token), now - IDLE_LIFE - 2 * DAY);
    const count = () => env.DB.prepare("SELECT count(*) AS n FROM connection_uses WHERE account = ?1").bind(traveller.account).first<{ n: number }>();
    expect((await count())!.n).toBe(1);
    await worker.scheduled!(createScheduledController({ scheduledTime: now }), env, {} as ExecutionContext);
    expect((await count())!.n).toBe(0);
  });
});

describe("ACC:CONNECTIONS-NFR1 — nothing Itinero stores lets a stolen copy act as a connection", () => {
  test("no token, code or secret is stored as it was given", async () => {
    const traveller = await signIn(person());
    const tokens = await connect(traveller);
    const stored: string[] = [];
    let cursor: string | undefined;
    do {
      const page = await env.OAUTH_KV.list(cursor === undefined ? {} : { cursor });
      for (const key of page.keys) stored.push(key.name, (await env.OAUTH_KV.get(key.name)) ?? "", JSON.stringify(key.metadata ?? null));
      cursor = page.list_complete ? undefined : page.cursor;
    } while (cursor);
    const uses = await env.DB.prepare("SELECT * FROM connection_uses").all();
    stored.push(JSON.stringify(uses.results));
    const secretOf = (token: string) => token.split(":").pop()!;
    for (const text of stored) {
      expect(text).not.toContain(secretOf(tokens.access_token));
      expect(text).not.toContain(secretOf(tokens.refresh_token));
    }
  });
});
