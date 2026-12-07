// WEB:SCREENS-F37 to WEB:SCREENS-F39 in each engine, against the online side in Wrangler with a
// stand-in for Google (docs/spec/web/screens.md §4.9, §4.13, §4.14). A client signs in as Claude Code
// does: it reads where to sign in from the Worker, registers itself, opens the screen at /connect
// with PKCE, and takes its tokens with the code the browser brings back to it.

import { createHash, randomBytes, randomUUID } from "node:crypto";
import { expect, test, type BrowserContext } from "@playwright/test";
import { startOutside, type Outside } from "./outside.ts";
import { createTrip, device, newTraveller, open, signIn, chooseName } from "./screens-helpers.ts";
import { versionDir } from "./versions.ts";
import { startWrangler, type Wrangler } from "./wrangler.ts";

let online: Wrangler;
let outside: Outside;

test.describe.configure({ mode: "serial", timeout: 120_000 });

test.beforeAll(async ({ browserName }) => {
  outside = await startOutside();
  online = await startWrangler(versionDir("one"), [], `connect-${browserName}`, {
    GOOGLE_CLIENT_ID: "itinero-test.apps.googleusercontent.com",
    GOOGLE_KEYS_URL: `${outside.url}/keys`,
    RESEND_URL: `${outside.url}/emails`,
    RESEND_API_KEY: "re_test",
    SESSION_COOKIE_INSECURE: "yes",
  });
});

test.afterAll(async () => {
  await online?.stop();
  await outside?.close();
});

/** Where Claude Code listens for the browser, on the traveller's own computer. */
const CALLBACK = "http://localhost:33418/callback";

const base64url = (bytes: Buffer) => bytes.toString("base64url");

type Client = { id: string; resource: string; issuer: string; tokenEndpoint: string };
type Started = { query: string; verifier: string; state: string };

/** Finds where to sign in, from the MCP server's own address, and registers, as Claude Code does. */
async function registerClient(name: string): Promise<Client> {
  const refused = await fetch(`${online.url}/mcp`, { method: "POST" });
  expect(refused.status).toBe(401);
  const challenge = refused.headers.get("WWW-Authenticate") ?? "";
  const metadataUrl = /resource_metadata="([^"]+)"/.exec(challenge)?.[1];
  expect(metadataUrl).toBeDefined();
  const resource = (await (await fetch(metadataUrl!)).json()) as { resource: string; authorization_servers: string[] };
  const issuer = resource.authorization_servers[0]!;
  const server = (await (await fetch(`${issuer}/.well-known/oauth-authorization-server`)).json()) as {
    authorization_endpoint: string;
    token_endpoint: string;
    registration_endpoint: string;
  };
  expect(server.authorization_endpoint).toBe(`${online.url}/connect`);
  const registered = await fetch(server.registration_endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      client_name: name,
      redirect_uris: [CALLBACK],
      grant_types: ["authorization_code", "refresh_token"],
      response_types: ["code"],
      token_endpoint_auth_method: "none",
    }),
  });
  expect(registered.status).toBe(201);
  const id = ((await registered.json()) as { client_id: string }).client_id;
  return { id, resource: resource.resource, issuer, tokenEndpoint: server.token_endpoint };
}

function start(client: Client): Started {
  const verifier = base64url(randomBytes(32));
  const state = randomUUID();
  const query = new URLSearchParams({
    response_type: "code",
    client_id: client.id,
    redirect_uri: CALLBACK,
    code_challenge: base64url(createHash("sha256").update(verifier).digest()),
    code_challenge_method: "S256",
    state,
    scope: "trips",
    resource: client.resource,
  });
  return { query: `?${query}`, verifier, state };
}

/** Catches the browser's return to the assistant, as Claude Code's own listener would, and gives the address. */
async function callbackOn(context: BrowserContext): Promise<() => Promise<URL>> {
  let reached: (url: URL) => void;
  const returned = new Promise<URL>((resolve) => (reached = resolve));
  await context.route(`${CALLBACK}**`, async (route) => {
    reached(new URL(route.request().url()));
    await route.fulfill({ status: 200, contentType: "text/html", body: "<p>Authentication complete. You may close this window.</p>" });
  });
  return () => returned;
}

async function mcp(token: string, method: string, params: unknown = {}): Promise<Response> {
  return fetch(`${online.url}/mcp`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      Accept: "application/json, text/event-stream",
      "MCP-Protocol-Version": "2025-06-18",
    },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
  });
}

const ANA = { sub: "ana-c", email: "ana-c@example.com", name: "Ana Rojas" };
const SAM = { sub: "sam-c", email: "sam-c@example.com", name: "Sam Taylor" };

test("WEB:SCREENS-F37 — a traveller signs in and approves Claude Code, which reaches the tools, or refuses it", async ({ browser }) => {
  const phone = await device(browser, "phone");
  const home = await newTraveller(phone, online, ANA, "Ana");
  const trip = await createTrip(home, "Patagonia", "2026-12-01", "2026-12-20", ["CL"]);
  await phone.close();
  // The computer Claude Code runs on, where the traveller is not signed in to Itinero.
  const computer = await device(browser, "computer");
  const returned = await callbackOn(computer);

  const client = await registerClient("Claude Code");
  const started = start(client);
  const page = await computer.newPage();
  await page.goto(`${online.url}/connect${started.query}`);
  await expect(page.locator('[data-screen="sign-in"]')).toBeVisible();
  await signIn(page, ANA);

  // The screen names the assistant, where its access goes, and that it is a program on this computer.
  await expect(page.locator('[data-screen="connect"]')).toBeVisible();
  await expect(page.locator('[data-connect="client"]')).toHaveText("Claude Code");
  await expect(page.locator('[data-connect="host"]')).toContainText("localhost");
  await expect(page.locator('[data-connect="local"]')).toBeVisible();
  await expect(page.getByRole("link", { name: "Using Itinero with Claude" })).toBeVisible();
  await page.locator('[data-action="approve"]').click();

  const back = await returned();
  expect(back.searchParams.get("state")).toBe(started.state);
  expect(back.searchParams.get("iss")).toBe(client.issuer);
  const taken = await fetch(client.tokenEndpoint, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "authorization_code",
      code: back.searchParams.get("code")!,
      redirect_uri: CALLBACK,
      client_id: client.id,
      code_verifier: started.verifier,
      resource: client.resource,
    }).toString(),
  });
  expect(taken.status).toBe(200);
  const token = ((await taken.json()) as { access_token: string }).access_token;

  // The assistant lists the tools, and reads the traveller's trip with them.
  const listed = (await (await mcp(token, "tools/list")).json()) as { result: { tools: { name: string }[] } };
  expect(listed.result.tools.map((t) => t.name)).toContain("read_trip");
  const read = (await (await mcp(token, "tools/call", { name: "read_trip", arguments: { trip } })).json()) as {
    result: { isError?: boolean; structuredContent: { name: string } };
  };
  expect(read.result.isError).toBeFalsy();
  expect(read.result.structuredContent.name).toBe("Patagonia");

  // A second assistant is refused: the browser tells it so, and it is given no code.
  const other = await registerClient("Something else");
  const refusing = start(other);
  const second = await computer.newPage();
  await second.goto(`${online.url}/connect${refusing.query}`);
  await expect(second.locator('[data-connect="client"]')).toHaveText("Something else");
  await second.locator('[data-action="refuse"]').click();
  await expect.poll(() => second.url()).toContain(CALLBACK);
  const refusedAt = new URL(second.url());
  expect(refusedAt.searchParams.get("error")).toBe("access_denied");
  expect(refusedAt.searchParams.get("code")).toBeNull();
  await computer.close();
});

test("WEB:SCREENS-F37 — a request to connect that is not valid is refused, with the reason", async ({ browser }) => {
  const computer = await device(browser, "computer");
  await newTraveller(computer, online, SAM, "Sam");
  const page = await open(computer, online, "/connect?response_type=code&client_id=nobody");
  await expect(page.locator('[data-screen="connect"] .refused')).toBeVisible();
  await expect(page.locator('[data-action="approve"]')).toHaveCount(0);
  await computer.close();
});

test("WEB:SCREENS-F37 — Approve sends once, however often it is pressed, and a refused approval offers the way back", async ({ browser }) => {
  const computer = await device(browser, "computer");
  await newTraveller(computer, online, { ...SAM, sub: "sam-e", email: "sam-e@example.com" }, "Sam");
  const client = await registerClient("Claude Code");
  const page = await computer.newPage();
  await page.goto(`${online.url}/connect${start(client).query}`);
  await expect(page.locator('[data-connect="client"]')).toHaveText("Claude Code");

  // The approval is held until both presses are made, then refused with where the assistant waits.
  let sent = 0;
  let release!: () => void;
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route(`${online.url}/api/connections`, async (route) => {
    if (route.request().method() !== "POST") return route.fallback();
    sent += 1;
    await held;
    await route.fulfill({
      status: 400,
      contentType: "application/json",
      body: JSON.stringify({ code: "bad-connection", message: "This request to connect has ended.", redirect: `${CALLBACK}?error=invalid_request` }),
    });
  });
  const approve = page.locator('[data-action="approve"]');
  await approve.click();
  await expect(approve).toBeDisabled();
  await expect(page.locator('[data-action="refuse"]')).toBeDisabled();
  await approve.dispatchEvent("click");
  release();
  await expect(page.locator('[data-screen="connect"] .refused')).toContainText("This request to connect has ended.");
  await expect(page.locator('[data-action="back-to-assistant"]')).toBeVisible();
  expect(sent).toBe(1);
  await computer.close();
});

test("WEB:SCREENS-F37 — no other site may show the screen at /connect, or any other, in a frame", async () => {
  for (const path of ["/connect?response_type=code", "/", "/settings"]) {
    const response = await fetch(`${online.url}${path}`);
    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Security-Policy")).toBe("frame-ancestors 'none'");
    expect(response.headers.get("X-Frame-Options")).toBe("DENY");
  }
  // The Worker reads the file of headers, and never serves it.
  expect(await (await fetch(`${online.url}/_headers`)).text()).not.toContain("frame-ancestors");
});

test("WEB:SCREENS-F38 — the settings list each connected assistant, and disconnect one, which then reaches nothing", async ({ browser }) => {
  const computer = await device(browser, "computer");
  const page = await open(computer, online, "/settings");
  await signIn(page, { ...ANA, sub: "ana-d", email: "ana-d@example.com" });
  await chooseName(page, "Ana");
  await expect(page.locator('[data-screen="settings"]')).toBeVisible();
  await expect(page.locator('[data-screen="settings"]')).toContainText("No assistant is connected.");

  const returned = await callbackOn(computer);
  const client = await registerClient("Claude Code");
  const started = start(client);
  await page.goto(`${online.url}/connect${started.query}`);
  await page.locator('[data-action="approve"]').click();
  const back = await returned();
  const taken = await fetch(client.tokenEndpoint, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "authorization_code",
      code: back.searchParams.get("code")!,
      redirect_uri: CALLBACK,
      client_id: client.id,
      code_verifier: started.verifier,
      resource: client.resource,
    }).toString(),
  });
  const token = ((await taken.json()) as { access_token: string }).access_token;
  expect((await mcp(token, "tools/list")).status).toBe(200);

  await page.goto(`${online.url}/settings`);
  const row = page.locator("[data-connection]");
  await expect(row).toHaveCount(1);
  await expect(row).toContainText("Claude Code");
  await expect(row).toContainText("Connected today at");
  await row.locator('[data-action="disconnect"]').click();
  await expect(page.getByRole("alertdialog")).toContainText("Disconnect Claude Code?");
  await page.locator('[data-dialog="confirm"]').click();
  await expect(page.locator("[data-connection]")).toHaveCount(0);
  await expect(page.locator('[data-screen="settings"]')).toContainText("No assistant is connected.");
  expect((await mcp(token, "tools/list")).status).toBe(401);

  // The settings link to the page of instructions.
  await page.locator('[data-link="claude"]').click();
  await expect(page.locator('[data-screen="claude"]')).toBeVisible();
  await computer.close();
});

test("WEB:SCREENS-F39 — the page of instructions for using Itinero with Claude reads without signing in", async ({ browser }) => {
  const phone = await device(browser, "phone");
  const page = await open(phone, online, "/claude");
  await expect(page.locator('[data-screen="claude"]')).toBeVisible();
  await expect(page).toHaveURL(/\/claude$/);
  for (const heading of ["What Claude may do", "Adding Itinero to Claude Code", "Asking Claude to research a trip", "Disconnecting Claude", "What to watch for"]) {
    await expect(page.getByRole("heading", { name: heading })).toBeVisible();
  }
  await expect(page.locator(".prose pre")).toContainText("claude mcp add --transport http itinero");
  await expect(page.locator(".back")).toHaveText("Sign in");
  await phone.close();
});
