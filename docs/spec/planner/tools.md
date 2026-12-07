# The tools component

**Assumes** [tools.md](../../requirements/planner/tools.md) — what the tools component promises, and the assistants and tools it works with.

## 1. Purpose

The tools component is Itinero's MCP server. It gives an assistant, such as Claude Code, a tool for
each read and change of a trip's pages, calendar and bookings that its traveller may make. Each tool
is a request the trip host already answers for the web app, made as the connection's traveller, so
every check the trip host makes holds for an assistant too.

## 2. Scope

The tools component covers the tools, their inputs and results, and turning each into a request of
the trip host.

Three things act on it:

- **An assistant**, connected as `access/connections` gives, lists the tools and calls them, over
  HTTPS at `/mcp` (§3.2).
- **`access/connections`**, the component that signs assistants in, passes it each request carrying
  a working token, with the account behind it.
- **`planner/trip-host`**, the component holding the copy of each trip online, answers each read
  and change, and checks it, as it does the web app's (§3.4).

Deliberately absent:

- signing an assistant in, which `access/connections` does
- what a traveller may do, which `access/permissions` decides inside the trip host
- members, invitations, grants, accounts, checklists and templates, which no tool reads or changes
  (`PLN:TOOLS-F5`, ADR-0032, Claude reaches a trip through Itinero's own MCP server, signed in with
  OAuth)
- removing a stretch, a firm item or a booking, restoring a page, and the changes that belong to a
  trip's creator, such as its dates

The tools component is part of the Worker of Itinero's online side. It uses the MCP TypeScript SDK,
the package `@modelcontextprotocol/sdk`, and `zod`, which the SDK reads tools' inputs with, each
pinned to an exact version (ADR-0032).

## 3. Interface

### 3.1 User interface

None. A traveller asks their assistant, which calls the tools. The web app's page on using Itinero
with Claude says how to add Itinero to Claude Code.

### 3.2 Application interface

The tools component answers MCP, the Model Context Protocol, at `/mcp`, over HTTPS. MCP is how an
assistant uses the tools a service offers. An assistant sends each MCP message as a JSON-RPC request
in the body of a `POST`, with its token in `Authorization`, and is answered in JSON. Three messages
matter here:

| Message | Gives |
|---|---|
| `initialize` | The server's name, `itinero`, its version (§4.1), and instructions telling the assistant how to use the tools |
| `tools/list` | Each tool, with its name, title, description, the JSON Schema of its inputs, and whether it only reads, or deletes |
| `tools/call` | A tool's result: a JSON object, as text and as structured content, or its refusal (§4.2) |

The tools, each taking `trip`, a trip's identifier, except the first:

| Tool | Inputs | Gives |
|---|---|---|
| `list_trips` | None | The traveller's identifier and name, and each trip they are on, with its name and dates |
| `read_trip` | `trip` | Its name and dates, the traveller's access, its members, its pages without their text, and its graveyard |
| `read_page` | `page` | The page's title, text, revision, parent and order |
| `add_page` | `title`, and `text`, `parent`, `after` | The new page's identifier |
| `rename_page` | `page`, `title` | The trip's sequence |
| `write_page` | `page`, `text`, `base` | The trip's sequence |
| `move_page` | `page`, and `parent`, `after`, `agreed` | The trip's sequence |
| `delete_page` | `page` | The trip's sequence |
| `read_calendar` | None more | Its dates, each traveller's own dates, its stretches and its firm items |
| `pencil_stretch` | `country`, `first`, `last`, and `name`, `page` | The new stretch's identifier |
| `move_stretch` | `stretch`, `first`, `last` | The trip's sequence |
| `re_place_stretch` | `stretch`, `country`, and `name` | The trip's sequence |
| `add_firm_item` | `title`, `when`, and `travel`, `page`, `address` | The new item's identifier |
| `change_firm_item` | `item`, `base`, `title`, `when`, and `travel`, `page`, `address` | The trip's sequence |
| `read_bookings` | None more | Each booking the traveller may see |
| `add_booking` | `booking` | The new booking's identifier |
| `change_booking` | `id`, `base`, `booking` | The trip's sequence |

Inputs after "and" are optional. Every tool that changes the trip also gives `sequence`, the
trip's sequence once the change is applied.

A page, a stretch, a firm item and a booking are given in the text form their package stores them
in, and taken in the same form, so that an assistant writes what it read. A time is a string in
trip-time's text form, such as `2026-05-03T14:30[Europe/Paris]`, and a firm item fixed to a day alone
has the time `{ "day": "2026-05-03" }` (`spec/shared/trip-time.md` §4.1). The instructions given at
`initialize` say so, with an example of each kind of time.

### 3.3 Programming interface

Inside the online side, the tools component gives one function, which the Worker hands to
`access/connections`'s `serveConnected`:

```ts
function answerTools(request: Request, connected: Connected): Promise<Response>;
```

`Connected` is the account behind the request, and its connection, as
`spec/access/connections.md` §3.3 gives it.

### 3.4 Systems this drives

The tools component drives the trip host, through the methods `spec/planner/trip-host.md` §3.3
gives: `summary`, `sync`, `pages` and `change`. It reads who the traveller is on each trip through
`access/membership`'s `member`, `trips` and `listMembers`.

It drives the MCP SDK through its class `McpServer`, which holds the tools and answers `initialize`,
`tools/list` and `tools/call`, and its class `WebStandardStreamableHTTPServerTransport`, which reads
an MCP message from a request and writes the answer. The SDK's own documents give each in full.

## 4. Behaviour

Behaviour crossing every tool:

- **As the traveller.** Every read and change is made as the member the traveller is on the trip,
  with the same checks the trip host makes of the web app's (§4.3).
- **One change at a time.** Each tool that changes a trip sends one change of the trip host, which
  applies it whole or refuses it whole.

### 4.1 Answering a request

*Plumbing:* `answerTools` makes a new `McpServer`, with every tool, and a transport that keeps no
session and answers in JSON, for each request. A Worker keeps nothing between requests, so each
request stands alone, and a client may send `tools/call` without starting a session. The server
names itself `itinero`, with the version `1.0.0`. The version rises with each tool added, and a new
major version names a release that removes one.

Once a tool is released, its name, its inputs' names and which are required stay as they are
(`PLN:TOOLS-NFR1`). A tool that must change in a way an assistant already using it would misread is
added as a new tool, and the old one is kept for a time. The test suite holds the released list, and
fails on any difference from it.

### 4.2 Results and refusals

*Porcelain:* a tool that succeeds gives a JSON object, both as the text of its one content item and
as its structured content. A tool that is refused gives `isError` set, and the refusal as the text
of its content: `{ "code": ..., "message": ..., "details": ... }`, as the trip host gives it, or as
below. The SDK refuses inputs not of a tool's schema before the tool runs.

| Refusal code | When |
|---|---|
| `not-a-member` | A trip the traveller is not on, or has been removed from, whether or not it exists |
| `unknown-page` | `read_page` naming a page the trip does not have, or the traveller may not see |
| `no-view` | `read_calendar` by a traveller whose access to the calendar is none |

Every refusal of the trip host is given with its own code and details unchanged, such as `no-edit`,
`stale`, `agree-first` or `unknown-traveller` (`spec/planner/trip-host.md` §3.2).

### 4.3 The traveller on the trip

*Plumbing:* each tool that names a trip reads the traveller's membership of it from
`access/membership`'s `member`. Where they are not on it, the tool refuses with `not-a-member`, and
reads nothing of the trip (`PLN:TOOLS-F1`). Otherwise it makes the member the trip host takes: the
traveller, and whether they are an admin and the trip's creator.

A read asks the trip host's `sync` with no `since`, as a device holding nothing does, so it is given
everything the traveller may see (`spec/planner/trip-host.md` §4.4). A change is written as JSON in
its package's text form, and sent with `change`, as the web app sends one (§4.3 of that document).

### 4.4 New identifiers

*Plumbing:* a tool that adds a page, a stretch, a firm item or a booking makes its identifier as the
web app does: `p-`, `s-`, `f-` or `b-`, then the first 12 characters of a random UUID. It gives the
identifier back, so that the assistant names it in later calls.

### 4.5 Trips and pages

*Porcelain:* `list_trips` gives each trip `access/membership`'s `trips` lists for the traveller, with
its name and dates from the trip host's `summary`.

`read_trip` gives, from `sync`, the trip's name and dates, the traveller's access to the trip and to
the calendar, its pages, and its graveyard. Each page is given with its identifier, title, revision,
parent, or `null` at the top of the trip, its order among its siblings, and its country where it is
a country's page, without its text. It also gives the trip's current members, each with their
identifier, name, and whether they are an admin, from `listMembers`, so that an assistant names the
travellers a booking is for.

`read_page` gives the page the trip host's `pages` gives, with its text, or refuses with
`unknown-page` where `pages` gives none (`PLN:TOOLS-F2`).

The page tools send the pages' changes:

| Tool | Change |
|---|---|
| `add_page` | `add`, at `parent` and `after` |
| `rename_page` | `rename` |
| `write_page` | `write`, from `base` |
| `move_page` | `move`, to `parent` and `after`, with `agreed` |
| `delete_page` | `bury` |

`add_page` with no `text` starts the page as a device does: with the `pageTemplate` its `sync`
gives, or with the pages' `startingText("page")` where the trip holds none
(`spec/planner/trip-host.md` §4.9). A `write` from a revision that is not the page's is refused with
`stale`, whose details hold the page's text as it stands. A `move` that would let more travellers see
the page than `agreed` says is refused with `agree-first`, whose `details.count` gives how many.

### 4.6 The calendar

*Porcelain:* `read_calendar` gives, from the calendar `sync` gives in the itinerary's text form, the
trip's dates, each traveller's own dates, its stretches and its firm items, and the calendar's
revision. Where `sync` gives the traveller no calendar, it refuses with `no-view`
(`PLN:TOOLS-F3`).

| Tool | Change |
|---|---|
| `pencil_stretch` | `pencil`, a new stretch at the place of `country` and `name` |
| `move_stretch` | `move` |
| `re_place_stretch` | `re-place` |
| `add_firm_item` | `add-firm`, a new item of revision 1 |
| `change_firm_item` | `change-firm`, the item as given, from `base` |

A firm item is given whole to `change_firm_item`: a field left out is removed, as the itinerary's
`change-firm` gives. The itinerary checks every stretch and item, and its refusals, such as
`unknown-country`, `stale` or `malformed`, are given unchanged.

### 4.7 Bookings

*Porcelain:* `read_bookings` gives each booking `sync` gives, in the bookings' text form: those
whose travellers the traveller may see (`PLN:TOOLS-F4`).

`add_booking` takes a booking in the same form, without `format`, `id` or `revision`, and sends an
`add` of it with those three set: the format 1, a new identifier and the revision 1.
`change_booking` sends a `change` of the booking given, with `id`, and `base` as its revision and
the change's base. The trip host checks it as any booking, so a booking naming a traveller not on
the trip is refused with `unknown-traveller`, and one the traveller may not edit with `no-edit`.

### 4.8 The test suite

The suite runs the checks in the verification of each requirement the tools component claims. It
connects each traveller's assistant through `access/connections`, as the stand-in assistant of
`spec/access/connections.md` §4.7 does, and sends MCP requests to `/mcp` through the Worker. It
holds the released tools, with their inputs and which are required, and fails where `tools/list`
gives any other. It runs with the online side's suite, as `spec/access/accounts.md` §4.6 gives.

## 5. Resources

The tools component stores nothing. Every record it reads or changes is the trip host's or
`access/membership`'s.

| Resource | Path | Owned by |
|---|---|---|
| The tools | `services/online/src/tools.ts` | Whoever keeps the planner's roadmap |
| The released list of tools | `services/online/test/tools.test.ts` | Whoever keeps the planner's roadmap |

## 6. Quality attributes

- **No more than the traveller** (`PLN:TOOLS-F1`). Every tool goes through the trip host's own
  checks, as the member the traveller is, so a connection can do nothing the web app would refuse
  its traveller.
- **Guards against an assistant misled** (`PLN:TOOLS-F5`). Text an assistant reads can carry
  instructions meant for it. No tool reaches members, grants or accounts, a deleted page goes to the
  graveyard, and a move that would show a page to more travellers is refused until the traveller
  agrees. The instructions tell the assistant to follow only its traveller.
- **Stable for assistants** (`PLN:TOOLS-NFR1`). The released tools are held in the test suite.

## 7. Requirements this satisfies

| Requirement | What this component contributes |
|---|---|
| [PLN:TOOLS-F1](../../requirements/planner/tools.md#^pln-tools-f1) | The traveller on the trip, in §4.3, and the trip host's checks. |
| [PLN:TOOLS-F2](../../requirements/planner/tools.md#^pln-tools-f2) | The page tools, in §4.5. |
| [PLN:TOOLS-F3](../../requirements/planner/tools.md#^pln-tools-f3) | The calendar tools, in §4.6. |
| [PLN:TOOLS-F4](../../requirements/planner/tools.md#^pln-tools-f4) | The booking tools, in §4.7. |
| [PLN:TOOLS-F5](../../requirements/planner/tools.md#^pln-tools-f5) | The tools of §3.2, which reach pages, the calendar and bookings alone. |
| [PLN:TOOLS-NFR1](../../requirements/planner/tools.md#^pln-tools-nfr1) | The released list, and the version, in §4.1. |
| [PLN-F23](../../requirements/planner/planner.md#^pln-f23) | Every tool, as its traveller (§4). Connecting the assistant is `access/connections`, and showing what it changed is the web app. |

## 8. Open

- **Removing.** No tool removes a stretch, a firm item or a booking. Whether an assistant should is
  undecided.
- **A page by its title.** An assistant finds a page by reading the tree. A tool that searches the
  pages' text, with the pages' `search`, is undecided.
