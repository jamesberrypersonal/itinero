// access/connections: the assistants, such as Claude Code, a traveller connects to their account.
// Itinero is an OAuth authorisation server, with Cloudflare's OAuth provider for Workers, and its
// MCP server at /mcp the one resource it issues tokens for (ADR-0032).
// docs/spec/access/connections.md specifies it, and its sections are cited.

import {
  AuthorizationError,
  authorizationErrorRedirect,
  OAuthAuthorizationServer,
  OAuthResourceServer,
  type AuthRequest,
  type OAuthHelpers,
} from "@cloudflare/workers-oauth-provider";
import { env } from "cloudflare:workers";
import { account, type Account, type AccountId } from "./accounts.ts";
import { randomToken } from "./bytes.ts";
import { accept, refuse, type Result } from "./result.ts";

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** An access token lasts an hour (§4.4). */
export const ACCESS_LIFE = HOUR;
/** A connection ends once it goes this long unused (§4.4). */
export const IDLE_LIFE = 30 * DAY;
/** A connection's last use is written at most this often (§4.5). */
const TOUCH_EVERY = HOUR;
/** The one scope a connection is given: all its traveller may do on their trips (§4.2). */
export const SCOPE = "trips";

/** "c-" and 22 characters of base64url, unique and never reused (§3.3). */
export type ConnectionId = string;
/** What a connection's tokens carry, encrypted, and give back with each request (§4.2). */
type Props = { account: AccountId; connection: ConnectionId };
/** What a connection's grant is listed with (§4.2). */
type Metadata = { connection: ConnectionId; client: string };

/** A request made with a connection's token: the connection, and the account it acts as. */
export type Connected = { account: Account; connection: ConnectionId };

/** Itinero's own origin, such as `https://useitinero.ca`, without a final slash (§5). */
function origin(): string {
  return env.ITINERO_ORIGIN.replace(/\/+$/, "");
}

/** The MCP server's address: the one resource Itinero issues tokens for (§3.4). */
export function resource(): string {
  return `${origin()}/mcp`;
}

// §3.4 The authorisation server, made once for each origin the Worker is given.

let made: { origin: string; server: OAuthAuthorizationServer } | undefined;

function authorisationServer(): OAuthAuthorizationServer {
  if (made?.origin !== origin()) {
    made = {
      origin: origin(),
      server: new OAuthAuthorizationServer({
        issuer: origin(),
        resources: [resource()],
        authorizeEndpoint: "/connect",
        tokenEndpoint: "/oauth/token",
        clientRegistrationEndpoint: "/oauth/register",
        clientIdMetadataDocumentEnabled: false,
        scopesSupported: [SCOPE],
        accessTokenTTL: ACCESS_LIFE / 1000,
        refreshTokenTTL: IDLE_LIFE / 1000,
        refreshTokenIdleTTL: IDLE_LIFE / 1000,
      }),
    };
  }
  return made.server;
}

function oauth(): OAuthHelpers {
  return authorisationServer().getOAuthApi(env);
}

/** Answers the requests the OAuth provider owns: its metadata, registration and tokens (§4.1). */
export function serveAuthorisation(request: Request, ctx: ExecutionContext): Promise<Response> {
  return authorisationServer().fetch(request, env, ctx);
}

// §4.3 A request made with a connection's token.

/**
 * The connection a token belongs to, and the account it acts as, or undefined where the token is
 * not a working access token for the MCP server. Notes the connection's use (§4.5).
 */
async function connectionOf(token: string, now: number): Promise<Connected | undefined> {
  const found = await authorisationServer().validateToken<Props>(resource(), token, env);
  if (!found) return undefined;
  const { account: id, connection } = found.props;
  const traveller = await account(id);
  if (!traveller) return undefined;
  await noteUse(connection, id, now);
  return { account: traveller, connection };
}

/** The connection behind a request to the MCP server, or `no-connection` (§3.3). */
export async function whoConnected(request: Request, now: number = Date.now()): Promise<Result<Connected>> {
  const none = refuse<Connected>("no-connection", "This request carries no working connection to Itinero. Connect again.");
  const header = request.headers.get("Authorization") ?? "";
  const match = /^Bearer ([^\s]+)$/i.exec(header);
  if (!match) return none;
  const connected = await connectionOf(match[1]!, now);
  return connected ? accept(connected) : none;
}

/** What answers a request to the MCP server, once its connection is known. */
export type ConnectedHandler = (request: Request, connected: Connected) => Promise<Response>;

/** The MCP server, behind its tokens: what answers a request to it, as `serveConnected` gives it. */
export type ConnectedResource = { fetch(request: Request, ctx: ExecutionContext): Promise<Response> };

/**
 * The MCP server, behind its tokens (§4.3): requests to /mcp and beneath it, and to its protected
 * resource metadata. Each request carrying a working token is passed to `handler`, and every other
 * is refused with a challenge naming where to connect.
 */
export function serveConnected(handler: ConnectedHandler): ConnectedResource {
  let server: { origin: string; host: OAuthResourceServer<Cloudflare.Env, Connected> } | undefined;
  return {
    fetch(request, ctx) {
      if (server?.origin !== origin()) {
        server = {
          origin: origin(),
          host: new OAuthResourceServer<Cloudflare.Env, Connected>({
            resourceMetadata: { resource: resource(), authorization_servers: [origin()], bearer_methods_supported: ["header"], resource_name: "Itinero" },
            requiredScopes: [SCOPE],
            validateToken: () => async (wanted, token) => {
              if (wanted !== resource()) return null;
              const connected = await connectionOf(token, Date.now());
              return connected ? { props: connected, audience: resource() } : null;
            },
            handler: { fetch: (request, _env, ctx) => handler(request, ctx.props) },
          }),
        };
      }
      return server.host.fetch(request, env, ctx);
    },
  };
}

// §4.5 Last use: written at most once an hour, in D1, where the OAuth provider keeps nothing of it.

export async function noteUse(connection: ConnectionId, id: AccountId, now: number): Promise<void> {
  // An ended connection's row is never written: a request whose token was checked just before the
  // connection ended may get here after `disconnect` (§4.6).
  await env.DB.prepare(
    `INSERT INTO connection_uses (connection, account, last_used) VALUES (?1, ?2, ?3)
     ON CONFLICT (connection) DO UPDATE SET last_used = excluded.last_used
     WHERE connection_uses.ended IS NULL AND excluded.last_used - connection_uses.last_used >= ?4`,
  )
    .bind(connection, id, now, TOUCH_EVERY)
    .run();
}

// §4.2 Asking, approving and refusing.

/** The query of a request to connect, as the web app's screen at /connect was opened with. */
function parsed(query: unknown): Promise<AuthRequest> {
  if (typeof query !== "string" || !query.startsWith("?")) {
    throw new AuthorizationError("invalid_request", { description: "The request to connect is not in the form Itinero reads." });
  }
  return oauth().parseAuthRequest(new Request(`${origin()}/connect${query}`));
}

/** A request to connect that Itinero refuses: its message, and where the assistant waits, when that is safe. */
export type BadConnection = { code: "bad-connection"; message: string; redirect?: string };

/** Runs a step of asking or approving, giving `bad-connection` where the request to connect is refused. */
async function step<T>(run: () => Promise<T>): Promise<{ ok: true; value: T } | { ok: false; bad: BadConnection }> {
  try {
    return { ok: true, value: await run() };
  } catch (error) {
    if (!(error instanceof AuthorizationError)) throw error;
    const bad: BadConnection = { code: "bad-connection", message: sentence(error.description) };
    if (error.redirectTo) bad.redirect = error.redirectTo;
    return { ok: false, bad };
  }
}

/** The provider's description of a refusal, as one sentence the web app may show. */
function sentence(description: string): string {
  const text = description.trim() || "The request to connect is not one Itinero accepts";
  const opened = text[0]!.toUpperCase() + text.slice(1);
  return /[.!?]$/.test(opened) ? opened : `${opened}.`;
}

export type Asking = { client: string; host: string; local: boolean };

/** What the screen shows a traveller asked to approve a connection (§4.2). */
export function ask(query: unknown) {
  return step<Asking>(async () => {
    const described = await oauth().describeConsent(await parsed(query));
    return { client: described.clientName, host: described.redirectHost, local: described.redirectIsLoopback };
  });
}

/** Approves a connection for the account: where the browser goes next, to give the assistant its code. */
export function approve(query: unknown, by: Account) {
  return step<{ redirect: string }>(async () => {
    const request = await parsed(query);
    const described = await oauth().describeConsent(request);
    const connection: ConnectionId = `c-${randomToken(16)}`;
    const metadata: Metadata = { connection, client: described.clientName };
    const props: Props = { account: by.id, connection };
    const { redirectTo } = await oauth().completeAuthorization({ request, userId: by.id, metadata, scope: [SCOPE], props });
    return { redirect: redirectTo };
  });
}

/** Refuses a connection: where the browser goes next, to tell the assistant it was refused. */
export function refuseConnection(query: unknown) {
  return step<{ redirect: string }>(async () => {
    const request = await parsed(query);
    return { redirect: authorizationErrorRedirect(request, "access_denied", "The traveller refused the connection.") };
  });
}

// §4.6 Listing and ending a traveller's connections.

export type Connection = { id: ConnectionId; client: string; made: number; lastUsed: number | null };

type Held = { grant: string; metadata: Metadata; made: number };

/**
 * Every grant the account holds that this component made, and that has not ended. A grant that has
 * gone unused for its 30 days stays in KV until KV deletes it, so its expiry is checked here.
 */
async function held(id: AccountId, now: number = Date.now()): Promise<Held[]> {
  const found: Held[] = [];
  let cursor: string | undefined;
  do {
    const page = await oauth().listUserGrants(id, cursor === undefined ? {} : { cursor });
    for (const grant of page.items) {
      const metadata = grant.metadata as Partial<Metadata> | undefined;
      if (typeof metadata?.connection !== "string" || typeof metadata.client !== "string") continue;
      if (grant.expiresAt !== undefined && grant.expiresAt * 1000 <= now) continue;
      found.push({ grant: grant.id, metadata: { connection: metadata.connection, client: metadata.client }, made: grant.createdAt * 1000 });
    }
    cursor = page.cursor;
  } while (cursor);
  return found;
}

/** The account's connections, newest first, each with when it was made and last used. */
export async function listConnections(by: Account): Promise<Connection[]> {
  const grants = await held(by.id);
  const uses = await env.DB.prepare("SELECT connection, last_used FROM connection_uses WHERE account = ?1 AND ended IS NULL")
    .bind(by.id)
    .all<{ connection: string; last_used: number }>();
  const lastUse = new Map(uses.results.map((row) => [row.connection, row.last_used]));
  return grants
    .map(({ metadata, made }) => ({ id: metadata.connection, client: metadata.client, made, lastUsed: lastUse.get(metadata.connection) ?? null }))
    .sort((a, b) => b.made - a.made || (a.id < b.id ? -1 : 1));
}

/** Ends one of the account's connections, which is refused from then on. */
export async function disconnect(by: Account, connection: string, now: number = Date.now()): Promise<Result<undefined>> {
  const grant = (await held(by.id)).find((one) => one.metadata.connection === connection);
  if (!grant) return refuse("not-a-connection", "You have no such connection. It may have ended already.");
  // The last use is marked ended before the grant is revoked, so no request can write it again, and
  // the daily task deletes it a day later.
  await env.DB.prepare(
    `INSERT INTO connection_uses (connection, account, last_used, ended) VALUES (?1, ?2, ?3, ?3)
     ON CONFLICT (connection) DO UPDATE SET ended = excluded.ended`,
  )
    .bind(connection, by.id, now)
    .run();
  await oauth().revokeGrant(grant.grant, by.id);
  return accept(undefined);
}

// §5 The daily task: forget the last use of connections that have ended by going unused, or were ended
// a day ago. A last use lags the real one by up to an hour, and a token outlives its last refresh by an
// hour, so a day's margin keeps every connection that may still work, and outlasts every request
// whose token was checked before its connection was ended.

export async function forgetIdle(now: number): Promise<void> {
  await env.DB.prepare("DELETE FROM connection_uses WHERE last_used <= ?1 OR ended <= ?2")
    .bind(now - IDLE_LIFE - DAY, now - DAY)
    .run();
}
