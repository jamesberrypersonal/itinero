# The connections component

**Assumes** [connections.md](../../requirements/access/connections.md) — what the connections component promises, and the assistants, connections and tokens it works with.

## 1. Purpose

The connections component is the part of Itinero's online side that lets a traveller connect an
assistant, such as Claude Code, to their account. It signs the assistant in once the traveller
approves it, names the account behind each of the assistant's requests, and lets the traveller see
and end each connection. Itinero's MCP server, which gives an assistant its tools for a trip, starts
every check of a request from the account it gives.

## 2. Scope

The connections component covers registering an assistant, the traveller's approval, the tokens
an assistant is given, naming the account behind a request made with one, and listing and ending a
traveller's connections.

Four things act on it:

- **An assistant**, such as Claude Code, registers, opens the web app's screen to connect, takes
  its tokens, and sends a token with each request to the MCP server (§3.4).
- **The web app**, the system travellers use on a computer or a phone, shows the screen where a
  traveller approves or refuses a connection, and lists their connections in the settings (§3.2).
- **Itinero's MCP server**, at `/mcp`, passes it each request, and is given the account behind it
  (§3.3). Its tools are the planner's.
- **`access/accounts`**, the component holding each traveller's account, gives it the account a
  connection acts as, and names the traveller approving a connection by their session.

Deliberately absent:

- what a connection may do on a trip, which the MCP server's tools and `access/permissions` decide
- a connection with less than its traveller may do, since a connection acts as its traveller and no
  more (ADR-0032, Claude reaches a trip through Itinero's own MCP server, signed in with OAuth)
- a token a traveller copies from the app into an assistant
- signing in an assistant by a metadata document at its own address, the second way MCP lets an
  assistant register (§8)

The connections component is part of the Worker of Itinero's online side, the program Cloudflare
runs on its servers for each request that arrives. It uses Cloudflare's OAuth provider for Workers,
the package `@cloudflare/workers-oauth-provider`, pinned to an exact version (ADR-0032). The
provider keeps its records in Workers KV, Cloudflare's key-value store (§5).

## 3. Interface

### 3.1 User interface

None. The web app shows the screen where a traveller approves a connection, at `/connect`, and the
list of their connections in the settings.

### 3.2 Application interface

The connections component answers five requests over HTTPS from the web app, each with a JSON body.
Each is a request of the online side, so it carries the `Itinero-Api` header and is checked as
`spec/access/accounts.md` §4.7 gives. Every response that refuses gives a status and a JSON body
`{ "code": ..., "message": ... }`, whose message is one English sentence the web app may show.

The screen at `/connect` is opened with the query of an assistant's request to connect, as §3.4
gives it. The screen passes that query, as it stands, with its opening `?`, in the `request` field.

| Request | Session | Body | Gives |
|---|---|---|---|
| `POST /api/connections/ask` | Needed | `{ "request": ... }` | `{ "client": ..., "host": ..., "local": ... }`: the assistant's name, the host its access is sent to, and whether that host is the traveller's own computer (§4.2) |
| `POST /api/connections` | Needed | `{ "request": ... }` | 201, and `{ "redirect": ... }`: where the screen sends the browser, to give the assistant its code (§4.2) |
| `POST /api/connections/refuse` | Not needed | `{ "request": ... }` | `{ "redirect": ... }`: where the screen sends the browser, to tell the assistant it was refused (§4.2) |
| `GET /api/connections` | Needed | None | The traveller's connections, newest first, each `{ "id": ..., "client": ..., "made": ..., "lastUsed": ... }` (§4.6) |
| `DELETE /api/connections/{id}` | Needed | None | 204, and ends the connection (§4.6) |

`made` and `lastUsed` are milliseconds since 1970. `lastUsed` is `null` for a connection not yet
used.

| Refusal code | Status | When |
|---|---|---|
| `bad-connection` | 400 | A request to connect that Itinero refuses (§4.2). The body may also carry `redirect`, where the screen may send the browser to tell the assistant |
| `not-a-connection` | 404 | A connection the traveller does not hold, or that has ended (§4.6) |
| `no-session` | 401 | A request needing a session that has none, as `spec/access/accounts.md` §3.2 gives |
| `malformed` | 400 | A body not in the form above |

### 3.3 Programming interface

Inside the online side, the connections component gives the MCP server two functions:

```ts
type ConnectionId = string;   // "c-" and 22 characters of base64url, unique and never reused
type Connected = { account: Account; connection: ConnectionId };

function serveConnected(handler: (request: Request, connected: Connected) => Promise<Response>):
  { fetch(request: Request, ctx: ExecutionContext): Promise<Response> };
function whoConnected(request: Request): Promise<Result<Connected>>;
```

`serveConnected` is how the Worker serves the MCP server (§4.3). It passes the handler each request
carrying a working token, with the account behind it, and refuses every other request itself.
`whoConnected` gives the connection behind a request, or refuses it with `no-connection`
(`ACC:CONNECTIONS-F2`). `Account` is the type `spec/access/accounts.md` §3.3 gives, and `Result` the
form `shared/trip-time` gives it.

### 3.4 Systems this drives

The connections component drives two things: an assistant, through OAuth, and the OAuth provider,
through its functions.

OAuth 2.1 is the standard by which one program, the client, is given access to an account held by
another, without the account's password. MCP, the Model Context Protocol, is how an assistant uses
the tools a service offers. Its authorisation rules make OAuth the way an assistant signs in to an
MCP server. Five words of OAuth are used below:

| Word | Means |
|---|---|
| Client | The program given access. Here, an assistant |
| Authorisation server | The service that asks the account's owner, and issues tokens. Here, Itinero's online side, which the issuer names: its own origin, such as `https://useitinero.ca` |
| Resource | What a token gives access to. Here, the MCP server, at the issuer's `/mcp` |
| Grant | One owner's approval of one client, from which its tokens are issued. Each connection is one grant |
| PKCE | Proof Key for Code Exchange: the client sends a digest of a secret when it asks, and the secret itself when it takes its tokens, so that a code taken by anyone else is useless |

An assistant connects in five steps, which the provider and MCP's authorisation rules give in full:

1. It sends a request to `/mcp` with no token, and is answered 401, naming where the MCP server's
   protected resource metadata is.
2. It reads that metadata, and then the authorisation server's, which name the paths below.
3. It registers at `/oauth/register`, giving its name and the address its access is sent to, its
   redirect address, such as `http://localhost:33418/callback`. It is given a client identifier.
4. It opens the browser at `/connect`, with its client identifier, its redirect address, a PKCE
   digest, a `state` of its own and the resource, as a query. The traveller approves it there.
5. The browser is sent to its redirect address with a code, which the assistant exchanges at
   `/oauth/token`, with its PKCE secret, for an access token and a refresh token.

| Path | Answered by | Holds |
|---|---|---|
| `/.well-known/oauth-protected-resource/mcp` | The provider | The MCP server's protected resource metadata, naming the issuer |
| `/.well-known/oauth-authorization-server` | The provider | The authorisation server's metadata, naming the paths below |
| `/oauth/register` | The provider | Dynamic client registration |
| `/oauth/token` | The provider | Exchanging a code, renewing tokens, and revoking a token |
| `/connect` | The web app | The screen where the traveller approves or refuses |
| `/mcp` | The MCP server, through `serveConnected` | The tools |

The component drives the provider through its class `OAuthAuthorizationServer` and its functions
`parseAuthRequest`, `describeConsent`, `completeAuthorization`, `listUserGrants`, `revokeGrant` and
`validateToken`, and serves the MCP server through its class `OAuthResourceServer`. The provider's
own documents, in its package, give each in full.

## 4. Behaviour

Behaviour crossing every operation:

- **The server's clock is the only clock**, as `spec/access/accounts.md` §4 gives.
- **One scope.** Every connection is given the one scope `trips`: all its traveller may do on their
  trips. The MCP server's metadata names it as the scope an assistant asks for.

### 4.1 Which requests reach the provider

*Plumbing:* the Worker passes a request whose path is `/mcp`, or begins `/mcp/` or
`/.well-known/oauth-protected-resource`, to the MCP server, through `serveConnected`. It passes one
whose path begins `/oauth/` or `/.well-known/oauth-authorization-server` to the provider. Neither
kind carries `Itinero-Api`, and neither is refused for the version of the web app. Every other
request is answered as before.

Cloudflare serves the web app's files for every path the Worker is not listed for, and a screen's
address gets the web app's `index.html`. The Worker's Wrangler configuration lists the paths above,
so they reach the Worker. `/connect` is not listed, so it is the web app's screen.

The provider is made once for each issuer, from `ITINERO_ORIGIN` (§5), with these settings:

| Setting | Value |
|---|---|
| Issuer | `ITINERO_ORIGIN` |
| Resources | The issuer's `/mcp`, alone |
| Authorisation endpoint | `/connect` |
| Token endpoint | `/oauth/token` |
| Registration endpoint | `/oauth/register` |
| Client metadata documents | Off |
| Scopes | `trips` |
| Access token | One hour |
| Refresh token, and a grant | 30 days, moved to 30 days after each renewal (§4.4) |

### 4.2 Asking, approving and refusing

*Porcelain:* each of the three requests reads the query in `request`. It is refused with
`bad-connection` where the field is not text that begins `?`. The component then rebuilds the
assistant's request to connect, as a request to the issuer's `/connect` with that query, and has the
provider's `parseAuthRequest` check it. The provider refuses an unknown client, a redirect address
the client did not register, a response type other than `code`, a missing PKCE digest, and a
resource other than the MCP server. Each refusal is given as `bad-connection`, with the provider's
description as its message. Where the provider has checked the client and its redirect address
first, the refusal also carries `redirect`: the redirect address, with the error, the `state` and
the issuer.

`POST /api/connections/ask` gives what the provider's `describeConsent` gives: the client's name, as
it registered it, the host of its redirect address, and whether that host is the computer's own,
such as `localhost` (`ACC:CONNECTIONS-F1`). It writes nothing.

`POST /api/connections` approves the request for the account behind the session. It makes a new
connection identifier, and has the provider's `completeAuthorization` store a grant for the account,
with the scope `trips`. The grant's metadata holds the connection identifier and the client's name,
which the list reads (§4.6). Its properties, which the provider encrypts and gives back with each
request a token makes, hold the account and the connection identifier. The provider gives the
redirect address, with a code, the `state` and the issuer, and the request gives it as `redirect`.
The web app's screen sends the browser there. A code is taken once, within ten minutes, and only
with the PKCE secret whose digest the request carried.

Approving a client the account has approved before replaces its grant: the provider revokes the
account's earlier grants to the same client once the new one is stored (`ACC:CONNECTIONS-F4`). Each
copy of Claude Code registers as a client of its own, so two computers hold two connections.

`POST /api/connections/refuse` gives the redirect address with the error `access_denied`, the
`state` and the issuer. It needs no session, so that a traveller not signed in can refuse, and
writes nothing.

The web app's requests carry the session as a cookie marked `SameSite=Lax`, and the `Itinero-Api`
header. A browser sends neither header nor cookie on a request another site makes, so no other site
can approve a connection in a traveller's name. Nor can another site show the screen at `/connect`
in a frame, where a traveller could press Approve without knowing it: the web app forbids every
frame (`spec/web/shell.md` §3.2).

### 4.3 A request with a token

*Porcelain:* the MCP server's requests go through `serveConnected`, which hands them to the
provider's `OAuthResourceServer`. A request with no token is answered 401, with a
`WWW-Authenticate` challenge naming the MCP server's protected resource metadata, and the scope
`trips`. A request with a token has the token checked by the provider's `validateToken`, against the
MCP server's address, which refuses a token that is unknown, expired, revoked, or issued for another
resource. The component then finds the account the token's properties name, and notes the
connection's use (§4.5). The handler is given the request, the account and the connection
(`ACC:CONNECTIONS-F2`). Any token that fails is answered 401 with the same challenge.

`whoConnected` does the same for a request whose `Authorization` header holds `Bearer` and a token,
and refuses any other request with `no-connection`, status 401.

The Worker's handler is `answerTools`, which serves the MCP server's tools
([tools](../planner/tools.md)).

A request to `/api/` with a token and no session is refused with `no-session`. A token reaches the
MCP server alone.

### 4.4 How long a connection lasts

*Plumbing:* an access token lasts an hour. An assistant renews it at `/oauth/token` with its refresh
token, and is given a new pair. The refresh token it used keeps working until the new one is first
used, so an assistant that lost the answer can try again.

A grant expires 30 days after it was made, and each renewal moves its expiry to 30 days after the
renewal. A connection whose assistant neither uses it nor renews it for 30 days has ended, and its
refresh token is refused (`ACC:CONNECTIONS-F5`). Its records stay in KV until KV deletes them at
their expiry, so the list leaves out a grant past its expiry (§4.6).

Signing out of the web app ends a session of `access/accounts` and nothing else, so it ends no
connection.

### 4.5 Last use

*Plumbing:* each request with a working token writes the connection's last use, with its account,
to the D1 table `connection_uses`. The write is one statement that changes nothing where the last
use written is under an hour old, or where the connection has ended, so a busy connection writes at
most once an hour. The list gives the last use to within an hour (`ACC:CONNECTIONS-F3`).

### 4.6 Listing and ending connections

*Porcelain:* `GET /api/connections` reads the account's grants through the provider's
`listUserGrants`, page by page. It keeps each grant whose metadata holds a connection identifier and
a client's name, and whose expiry has not passed. For each, it gives the connection identifier, the
client's name, when the grant was made, and the last use `connection_uses` holds, or `null`. The
newest comes first (`ACC:CONNECTIONS-F3`). A traveller is given only grants made for their own
account.

`DELETE /api/connections/{id}` finds the account's grant whose metadata holds the identifier. It
marks the connection's last use ended, writing it where there is none, then has the provider's
`revokeGrant` delete the grant with every token issued from it. A request whose token was checked
just before then may still note its use, which then changes nothing, and the list no longer gives
it. A request from then on with any of its tokens is refused (`ACC:CONNECTIONS-F4`). An identifier
the account holds no working grant for, another traveller's among them and one that is not a
well-formed path segment, is refused with `not-a-connection`, and nothing changes.

### 4.7 The test suite

The suite runs the checks in the verification of each requirement the connections component
claims. A stand-in assistant registers, asks, takes its code with PKCE, and renews its tokens, as
Claude Code does, through the Worker's own paths. The suite also checks each refusal of §3.2, the
metadata of §3.4, and that nothing stored holds a token as it was given. It moves the clock on with
Vitest's fake timers to check how long a connection lasts. It runs with the online side's suite, as
`spec/access/accounts.md` §4.6 gives, with `ITINERO_ORIGIN` set to `https://itinero.test`, and a KV
namespace of its own.

## 5. Resources

The connections component keeps one kind of record in the online side's D1 database, and the
provider keeps its own in Workers KV.

| Record | Held in | Holds | Kept |
|---|---|---|---|
| Client | KV, the provider's | An assistant's client identifier, name and redirect addresses | 90 days from registering, renewed while its assistant keeps renewing its tokens |
| Grant | KV, the provider's | Its account, its client, its scope, its metadata, its properties encrypted, when it was made, and when it expires | Until revoked, or 30 days unused |
| Token | KV, the provider's | The SHA-256 digest of an access or refresh token, and the key to its grant's properties, wrapped by the token | Until it expires, or its grant is revoked |
| Last use | D1, the table `connection_uses` | The connection identifier, its account, when it was last used, and when it was ended | A day past when the connection is ended, or a day past the 30 days after its last use |

The provider keeps tokens, codes and client secrets only as digests, and a grant's properties
encrypted with a key only its tokens unwrap (`ACC:CONNECTIONS-NFR1`). A grant's account and metadata
are not encrypted, so that the list reads them. The scheduled task of the Worker, which Cloudflare
runs once a day, deletes each last use more than 31 days old, by when its connection has ended,
and each whose connection was ended more than a day ago, by when no request checked before then is
still running.

`ITINERO_ORIGIN` is a variable of the Worker in its Wrangler configuration: Itinero's own origin,
`https://useitinero.ca`. Each test sets its own. The KV namespace is bound as `OAUTH_KV`, the name
the provider reads. Wrangler makes the namespace at the first deploy that names it.

| Resource | Path | Owned by |
|---|---|---|
| The table `connection_uses` | The online side's D1 database | Whoever keeps the access system's roadmap |
| The provider's clients, grants and tokens | The KV namespace bound as `OAUTH_KV` | Whoever keeps the access system's roadmap |
| Itinero's origin | `ITINERO_ORIGIN`, in the Worker's Wrangler configuration | Whoever keeps the access system's roadmap |

## 6. Quality attributes

- **Nothing to replay** (`ACC:CONNECTIONS-NFR1`). Tokens and codes are kept only as digests, so a
  copy of the stored records makes no request as any connection.
- **A code is useless to anyone else** (`ACC:CONNECTIONS-F1`). PKCE ties a code to the assistant
  that asked for it, and a code is taken once, within ten minutes.
- **A token works for the MCP server alone** (`ACC:CONNECTIONS-F2`). Each token is issued for the
  MCP server's address, and refused anywhere else.
- **Fails closed** (`ACC:CONNECTIONS-F2`). A request whose token is missing, unknown, expired or
  revoked names no account, and is refused.
- **Within the free plan.** KV's free plan allows 1,000 writes a day. Registering, approving, and
  each renewal of a token write to it, which is ample for a few travellers. Registration needs no
  account, so anyone can use the day's writes (§8).

## 7. Requirements this satisfies

| Requirement | What this component contributes |
|---|---|
| [ACC:CONNECTIONS-F1](../../requirements/access/connections.md#^acc-connections-f1) | Asking, approving and refusing, with every check of the provider, in §4.2. |
| [ACC:CONNECTIONS-F2](../../requirements/access/connections.md#^acc-connections-f2) | `serveConnected` and `whoConnected`, in §3.3 and §4.3. |
| [ACC:CONNECTIONS-F3](../../requirements/access/connections.md#^acc-connections-f3) | The list, in §4.6, and last use, in §4.5. |
| [ACC:CONNECTIONS-F4](../../requirements/access/connections.md#^acc-connections-f4) | Ending a connection, in §4.6, and replacing a client's grant, in §4.2. |
| [ACC:CONNECTIONS-F5](../../requirements/access/connections.md#^acc-connections-f5) | The lifetimes of tokens and grants, in §4.4. |
| [ACC:CONNECTIONS-NFR1](../../requirements/access/connections.md#^acc-connections-nfr1) | The provider's digests and encryption, in §5. |
| [ACC-F15](../../requirements/access/access.md#^acc-f15) | Connecting, listing and ending, in §4.2 and §4.6, and the account behind each request, in §4.3. The screens are `web/screens`, and what a connection may do on a trip is the MCP server's. |
| [ACC-NFR1](../../requirements/access/access.md#^acc-nfr1) | Naming, for certain, the account behind each request with a token (§4.3). What that account may do is `access/permissions`. |

## 8. Open

- **Open registration.** Anyone may register a client, and each registration writes to KV, whose
  free plan allows 1,000 writes a day. A flood of registrations would stop travellers connecting
  until the next day. A limit on registrations, such as a Cloudflare rule on `/oauth/register`, is
  undecided.
- **Client metadata documents.** MCP's newer rules prefer that an assistant name itself by the
  address of a document it publishes, over registering. Claude Code registers, so Itinero accepts
  registration alone. Accepting documents too needs a compatibility flag of the Worker that changes
  how it fetches, and is undecided.
