# ADR-0032 — Claude reaches a trip through Itinero's own MCP server, signed in with OAuth

- **Status:** Proposed until TODO-62 and TODO-63 are done
- **Date:** 2026-12-06
- **Scope:** access, planner, web

## Problem

Many travellers research a trip with Claude, and have Claude write up the research as the trip's
pages. To do so today, Claude drives a browser through the web app, screen by screen. It is slow,
it breaks when a screen changes, and the traveller watches it click.

Nothing else lets Claude in. The online side answers requests whose paths begin `/api/` only from a
version of the web app it still answers, named in each request's `Itinero-Api` header, and only with
a session set as a cookie by signing in with Google (`spec/access/accounts.md` §4.3, §4.7). Those
requests are the web app's own, and change whenever the web app needs them to. A client outside
the web app has no stable way in, and no way to sign in.

The travellers asking for this use Claude Code first. Claude on the web and on the phone is wanted
later.

## Decision

**Itinero serves an MCP server from its own Worker**, at `/mcp`, outside `/api/`. MCP, the Model
Context Protocol, is how Claude and other assistants use tools a service offers. The server's tools
are a contract of their own, kept apart from the web app's requests, so the web app changes without
breaking Claude.

**Claude signs in with OAuth.** Itinero is its own OAuth authorisation server. Claude registers as a
client, opens the web app's screen to connect, where the traveller signs in with Google as ever,
sees what Claude may do, and approves it. Claude keeps the token it is given, and no traveller
copies a secret. Claude Code, and Claude on the web and phone later, all sign in this way.

**A connection acts as its traveller, and no more.** Each tool becomes a change or a read the trip
host already answers, checked against the traveller's grants as the web app's are. A connection
reads and changes what its traveller may, on the trips they are on:

- the pages: reading the tree and each page, and adding, changing, moving and deleting pages
- the calendar: reading it, and adding and changing its stretches and firm items
- the bookings: reading those the traveller sees, and adding and changing bookings

A connection never changes who is on a trip, any grant, the traveller's account, or any
checklist. A change made from an older version is refused, as in the web app. A move that lets more
travellers see a page is refused with the count of them, until the traveller agrees, and a deleted
page goes to the graveyard, where an admin restores it.

**The traveller sees and ends each connection.** The settings list each connection, with when it
was made and last used, and the traveller disconnects any of them. Signing out of the web app ends
no connection, and a connection unused for a while ends by itself.

**A page of the site tells travellers how.** It says what Claude may do in a trip, how to add
Itinero to Claude, how to approve and end a connection, and what to watch for, and anyone can read
it without signing in.

**The Worker takes on two libraries.** It uses Cloudflare's OAuth provider for Workers and the MCP
TypeScript SDK, each pinned to an exact version, rather than writing an OAuth server and the
protocol by hand.

## Consequences

- A traveller asks Claude Code to research a trip and write it up, and Claude reads the trip and
  writes the pages directly, in a fraction of the time.
- The tools have to be kept stable once Claude uses them. A change to one that an old client would
  misread takes a new tool, and the old one is kept for a time.
- A page written by any traveller, or by a site Claude reads, can carry instructions meant for
  Claude. A connection has its traveller's edit access, so the graveyard and the agreement to a
  wider move are the guards against a page Claude is tricked into deleting or moving.
- The Worker gains its first runtime dependencies from outside the workspace, and their updates
  need reviewing, as the web app's do.
- Cloudflare's OAuth provider keeps its clients and tokens in Workers KV, which the online side has
  not used before, and whose free plan allows 1,000 writes a day. That is ample for a few travellers,
  and is watched as the online side's other limits are.
- Claude on the web and on the phone can connect to the same server later, with no new way of
  signing in.

## Alternatives considered

- **Claude driving the web app in a browser**, as now. It is slow, and breaks with every change to a
  screen.
- **A public API, with tokens a traveller makes and pastes into Claude.** Claude would still need a
  server to turn the API into tools, a traveller would handle a secret that grants their whole
  account, and Claude on the web and phone would need OAuth all the same.
- **A local MCP server for Claude Code alone**, run on the traveller's computer. It needs a token
  as well, and never reaches Claude on the web or phone.
- **Writing OAuth and MCP by hand**, to keep the Worker free of dependencies. Both are long
  specifications that still change, and a mistake in OAuth hands a stranger a traveller's trips.
