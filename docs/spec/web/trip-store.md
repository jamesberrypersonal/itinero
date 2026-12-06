# The trip store

**Assumes** [trip-store.md](../../requirements/web/trip-store.md) — what the trip store promises, and what a trip's copy holds.

## 1. Purpose

The trip store is the part of the web app that keeps each trip's copy on a device. It catches each
copy up with `planner/trip-host`, the component that holds each trip online, listens for changes
while a trip is open, sends each change a traveller makes, and deletes every copy on sign-out. It
keeps a copy of the traveller's library of checklist templates beside the trips, which it catches up
with `planner/library`, the component that holds each library online. It also carries every other
request a traveller makes about a trip, such as creating one or inviting a traveller. It
gives `web/screens` each trip as values of the planner's, the access system's and the bookings
system's packages, ready to show.

## 2. Scope

The trip store covers the device's copy of each trip, catching it up, the live connection to an
open trip, sending changes, whether the device is online, signing out, and sharing the copy between
windows. It also covers the copy of the traveller's library, creating a trip, the requests about a
trip's members and invitations, the requests about checklists and templates, and reading a page in
the graveyard.

Two things act on it:

- **`web/screens`** reads trips and the library, watches the trip open, sends changes, makes the
  requests of §4.8 and §4.9, and signs out (§3.3).
- **`planner/trip-host`**, **`planner/library`**, **`access/accounts`** and **`access/membership`**,
  on the online side, answer its requests (§3.4).

Deliberately absent:

- deciding what a copy may hold, which `planner/trip-host` decides, with `access/permissions`, and
  `planner/library` decides for the library
- keeping a change made with no connection (ADR-0004, a trip can be read without a connection, but
  changed only with one)
- protecting a copy beyond the device's own lock (ADR-0017, a trip's copy on a device is protected
  by the device's own lock, and deleted when its traveller signs out)
- the time-zone rules, which `web/shell` holds

The trip store is part of the package `@itinero/web`, in `apps/web/src/store/`, built with the rest
of the web app (ADR-0018, the web app is built with Preact, and served by Itinero's own Worker).

## 3. Interface

### 3.1 User interface

None. `web/screens` shows what the trip store gives.

### 3.2 Application interface

None. The trip store answers no requests. It sends the requests of §3.4.

### 3.3 Programming interface

```ts
import type { Trip, Dates } from "@itinero/itinerary";
import type { Page, Pages } from "@itinero/pages";
import type { Booking } from "@itinero/bookings";
import type { Grant, Grants, Level, TripLevel } from "@itinero/permissions";
import type { Checklist } from "@itinero/checklists";
import type { Result } from "@itinero/trip-time";

type Member = { account: string; name: string; admin: boolean; creator: boolean; joined: string;
                removed?: string };                   // present: a former member, removed then
type Invitation = { id: string; email: string; trip: TripLevel; calendar: Level;
                    expires: string };                    // expires: an ISO 8601 UTC time

type Copy = {
  id: string; name: string; dates: Dates; mine: Dates;   // mine: the traveller's own dates
  you: { admin: boolean; creator: boolean; grant: Grant };
  calendar?: Trip;                                        // absent: not granted
  pages: Pages; graveyard: readonly { id: string; title: string;
                                       went: number }[];   // went: how many pages went with it
  bookings: readonly Booking[]; members: readonly Member[];
  checklists: readonly Checklist[];                       // the traveller's own, in their order
  pageTemplate?: string;                                  // absent: the creator gave none
  grants?: Grants;                                        // an admin's copy alone: everyone's access
  invitations?: readonly Invitation[];                    // an admin's copy alone: those still open
  sequence: number; caughtUp: number;                     // caughtUp: milliseconds since 1970 UTC
};
type Summary = { id: string; name: string; dates: Dates; caughtUp: number };
type Target = "calendar" | "pages" | "grants" | "bookings" | "checklists";
type Mate = { owner: string; name: string;                // a trip-mate who shares templates
              templates: readonly Checklist[] };           // in their order
type Library = { templates: readonly Checklist[];           // in the traveller's order
                 shared: readonly string[];                 // the traveller's own they share
                 mates: readonly Mate[];                    // ordered by account
                 sequence: number; caughtUp: number };
type Start = { title: string } | { from: Checklist }      // from: a template, or a checklist
           | { shared: Checklist };                         // a template a trip-mate shares

function open(): Promise<{ account?: string; last?: string }>;   // undefined: signed out
function opened(id: string): Promise<void>;
function trips(): Promise<readonly Summary[]>;
function trip(id: string): Promise<Copy | undefined>;
function watch(id: string, listener: (copy: Copy | undefined) => void): () => void;
function onTrips(listener: (trips: readonly Summary[]) => void): () => void;
function send(id: string, target: Target, change: string,
              agreed?: number): Promise<Result<{ sequence: number }>>;
function book(id: string, item: string, base: number,
              booking: string): Promise<Result<{ sequence: number }>>;
function isOnline(): boolean;
function onOnline(listener: (online: boolean) => void): () => void;
function signedIn(account: string): Promise<void>;
function signOut(): Promise<void>;
function onSignedOut(listener: () => void): () => void;   // this window or another signed out

function create(name: string, dates: Dates, countries: readonly string[],
                templates?: { country?: string; page?: string }): Promise<Result<{ trip: string }>>;
function setPageTemplate(id: string, text: string): Promise<Result<true>>;
function accept(invitation: string, token: string): Promise<Result<{ trip: string }>>;
function invite(id: string, email: string, trip: TripLevel,
                calendar: Level): Promise<Result<Invitation>>;
function withdraw(id: string, invitation: string): Promise<Result<true>>;
function makeAdmin(id: string, account: string): Promise<Result<true>>;
function remove(id: string, account: string): Promise<Result<true>>;
function buried(id: string, page: string): Promise<Result<Page>>;

function library(): Promise<Library>;
function onLibrary(listener: (library: Library) => void): () => void;
function addChecklist(id: string, start: Start): Promise<Result<{ checklist: string }>>;
function deleteChecklist(id: string, checklist: string): Promise<Result<true>>;
function addTemplate(start: Start): Promise<Result<{ template: string }>>;
function changeTemplate(change: string): Promise<Result<true>>;
function deleteTemplate(template: string): Promise<Result<true>>;
function shareTemplate(template: string, shared: boolean): Promise<Result<true>>;
function copyShared(owner: string, template: string): Promise<Result<{ template: string }>>;
```

`open` opens the device's database as the web app starts, and gives the account signed in on the
device, or none, and the trip that account last opened on the device, while the device holds it.
`opened` records that trip (§4.5). `agreed` is the number of travellers the traveller agreed would come to see
a moved page, as `planner/trip-host` takes it. `token` is the one the invitation's email carries in
its link. A page's or a booking's `changed` is the trip's sequence at its last change.

`change` is in the text form of its target's package, as `planner/trip-host` takes it. `onSignedOut`
tells its listener once this window or another has signed out, or the session has ended, so that
`web/screens` shows the sign-in screen (§4.6). `send`
returns every refusal from the online side unchanged, and refuses with its own code `offline`,
whose message says the device has no connection, where it sends nothing. `book` makes a firm item a
booking, as one change: `item` is the item's identifier, `base` the revision of it the booking was
filled in from, and `booking` the booking in the bookings' text form. It refuses as `send` does. The eight functions from
`create` to `buried`, and the seven from `addChecklist` to `copyShared`, refuse in the same
ways. `library` gives an empty library, with a `sequence` of 0, to a device that has never caught
it up. Once the online side has refused this version of the
web app, each of them, `send` included, refuses with `update-first` (§4).

### 3.4 Systems this drives

The trip store sends these requests to the online side, with the session cookie the browser sends
on its own:

| Request | Answered by | Used for |
|---|---|---|
| `GET /api/trips` | `planner/trip-host` | The trips the traveller is on (§4.2) |
| `POST /api/trips/{trip}/sync` | `planner/trip-host` | Catching a trip up (§4.2) |
| `POST /api/trips/{trip}/pages`, `POST /api/trips/{trip}/bookings` | `planner/trip-host` | Pages and bookings the traveller may now see (§4.2) |
| `GET /api/trips/{trip}/members` | `access/membership` | The trip's members (§4.2) |
| `GET /api/trips/{trip}/live` | `planner/trip-host` | The WebSocket told of each change (§4.3) |
| `POST /api/trips/{trip}/changes` | `planner/trip-host` | Sending a change (§4.4) |
| `POST /api/auth/sign-out` | `access/accounts` | Ending the session (§4.5) |
| `POST /api/trips` | `planner/trip-host` | Creating a trip (§4.8) |
| `GET /api/trips/{trip}/buried/{page}` | `planner/trip-host` | Reading a page in the graveyard (§4.8) |
| `POST /api/trips/{trip}/checklists`, `DELETE /api/trips/{trip}/checklists/{id}` | `planner/trip-host` | Starting a checklist on a trip, and deleting one (§4.9) |
| `POST /api/library/sync` | `planner/library` | Catching the library up (§4.2) |
| `POST /api/library/templates`, `POST /api/library/changes`, `DELETE /api/library/templates/{id}` | `planner/library` | Adding, changing and deleting a template (§4.9) |
| `POST /api/invitations/{invitation}/accept` | `access/membership` | Accepting an invitation (§4.8) |
| `POST /api/trips/{trip}/invitations`, `DELETE /api/trips/{trip}/invitations/{invitation}` | `access/membership` | Inviting a traveller, and withdrawing an invitation (§4.8) |
| `POST /api/trips/{trip}/admins`, `DELETE /api/trips/{trip}/members/{account}` | `access/membership` | Making a member an admin, and removing one (§4.8) |

`spec/planner/trip-host.md`, `spec/planner/library.md`, `spec/access/membership.md` and
`spec/access/accounts.md` give each request's body and refusals.

It stores the copy in IndexedDB, the browser's database for a site's own data, which other sites
cannot read. An IndexedDB database holds object stores, each a set of records under keys, and every
read and write is made in a transaction that is applied whole or not at all. It tells other windows
of changes with a BroadcastChannel, which carries messages between the windows of one site on one
device. The MDN Web Docs give the detail of both.

## 4. Behaviour

Behaviour crossing every operation:

- **The copy is the trip store's alone.** Nothing else in the web app writes to its database.
- **Each catch-up is one transaction.** A catch-up is written in one IndexedDB transaction, after
  every request it needs has answered, so a copy is brought up to date whole or not at all
  (`WEB:STORE-F2`).
- **A version too old stops everything but reading.** Every request carries, in the header
  `Itinero-Api`, the shell's `API`. It numbers the form of the requests and records this version of
  the web app sends and reads (`spec/web/shell.md` §4.7). Any request refused with `update-first`
  writes nothing. The trip store then calls the shell's `updateFirst`, which has the shell fetch the
  new version (`WEB:SHELL-F5`). It then sends no request until the window reloads, and refuses with
  `update-first` every `send`, and every function from `create` to `buried`. Every copy stays as it
  is, and is still read.
- **A session that has ended deletes everything.** Any request refused with `no-session` signs the
  device out, as §4.5 gives, before anything else is done (`WEB:STORE-F5`).

### 4.1 What the device stores

*Plumbing:* the trip store keeps one IndexedDB database, `itinero`, at version 5, with seven object
stores. A database at version 1 is upgraded by adding the `checklists` and `templates` object
stores, empty, and keeping the rest. A database at version 3 is upgraded by adding the `shared`
object store, empty. It holds no trip-mate's `sequence`, so its next catch-up is given every shared
template in full.

A database at version 3 or 4 also deletes the `pageTemplates` object store, which held the
traveller's page templates, and a database at version 4 empties `shared`, whose records then held
page templates too, and drops the `mates` of the library's record (ADR-0030, a trip's creator sets
the text its pages start with). Every trip's `sequence` was written while the device kept neither
its checklists, before version 2, nor its page template, before version 5. The library's was
written while the device kept page templates. A catch-up from either would leave out what the
device never kept, so the upgrade from any version from 1 to 4 marks every trip and the library to
be caught up from the start.

| Object store | Key | Holds |
|---|---|---|
| `account` | `"me"` | The account signed in, the trip it last opened as `last`, `signOutOwed` where the session is still to be ended (§4.5), and the library's `sequence` and `caughtUp`, with the name and library `sequence` of each trip-mate who shares templates, as `mates` |
| `trips` | The trip's identifier | The trip's name, its dates, the traveller's own, `you`, the calendar in the itinerary's text form or `null`, the graveyard's titles, the members, the page template where the trip holds one, `sequence` and `caughtUp`. For an admin, also the trip's grants in the permissions' text form, and the open invitations |
| `pages` | The trip's identifier and the page's | The page in the pages' text form, and its `changed` |
| `bookings` | The trip's identifier and the booking's | The booking in the bookings' text form, and its `changed` |
| `checklists` | The trip's identifier and the checklist's | One of the traveller's checklists on the trip, in the checklists' text form, and its `changed` |
| `templates` | The template's identifier | One of the traveller's templates, in the checklists' text form, and its `changed` |
| `shared` | The owner's account and the template's identifier | A template a trip-mate shares, in the checklists' text form, and its `changed` |

A record of the `templates` object store also holds `shared` where the traveller shares it.

`trip(id)` reads a trip's records in one transaction, and builds its `Copy` with each package's
`FromText` function. It gives the checklists in the order the checklists' `ordered` gives.
`library()` reads the `templates` and `shared` object stores and the `account` record in one
transaction, in the same way. It groups the shared templates by owner, each with the name `mates`
holds. A record a package refuses to read is left out of the `Copy`, and the trip is
caught up from the start the next time the device is online.

### 4.2 Catching up

*Porcelain:* the trip store catches every trip up (`WEB:STORE-F2`):

- when it opens and the device is online
- each time the browser fires its `online` event, and each time a window of Itinero comes to the
  front
- every 60 seconds while the device is offline, since the trip store learns the device is online
  again only by a request answered

It first asks `GET /api/trips`. It deletes each trip it holds that the answer does not list, and
adds each that it lists and the device does not hold. It then catches the library up, catches each
trip up in turn, and tells `web/shell` the device is online. Where no traveller is signed in, the trip store catches
nothing up, and still tells `web/shell` the device is online, so that the shell takes newer
time-zone rules. Only one catch-up of every trip runs at a time, and a trip is never caught up by
two at once.

To catch one trip up, the trip store:

1. sends `POST /api/trips/{trip}/sync`, with `since` set to the trip's `sequence`, and
   `holdsCalendar` set to whether it holds the calendar. `since` is absent for a trip not yet held,
   or one with a record a package refused to read (§4.1)
2. sends `POST /api/trips/{trip}/pages` for every page the answer lists without its text that the
   device does not hold, and `POST /api/trips/{trip}/bookings` for every such booking, in groups of
   100
3. sends `GET /api/trips/{trip}/members`, which gives an admin the open invitations too
4. in one transaction, writes the trip's record, with the grants and the invitations where the
   answers hold them, writes every page and booking it was given, deletes every page and booking
   the answer did not list, and sets `sequence` and `caughtUp`

A trip's catch-up writes every checklist the answer gives with its text, and deletes every
checklist the answer does not list, in the same transaction (`WEB:STORE-F2`). It writes the
`pageTemplate` the answer gives, keeps the one held where the answer gives none, and holds none
after a catch-up with no `since` that gives none (`WEB:STORE-F7`, `spec/planner/trip-host.md`
§4.9).

To catch the library up, the trip store sends `POST /api/library/sync`, with `since` set to the
library's `sequence`, or absent for a device that has never caught it up (`WEB:STORE-F8`). In one
transaction, it writes every template given with its text, deletes every template the list does
not name, and sets the library's `sequence` and `caughtUp`.

The same request sends `mates`: each trip-mate's `sequence` the device holds, or `{}` where the
library is caught up from the start (`WEB:STORE-F10`). In the same transaction, the trip store
writes every shared template given with its text, deletes every one the answer does not list,
including every template of a trip-mate it no longer lists, and keeps each listed trip-mate's
`name` and `sequence`. A template a package refuses to read is
left out of the `Library`, and the library is caught up from the start the next time, as for a trip.

`caughtUp` is the device's clock when the transaction is written. A catch-up refused with
`not-a-member` deletes the trip. A catch-up that fails part way, such as on a lost connection,
writes nothing, and the trip keeps its old `sequence`, so the next catch-up asks again from there.

### 4.3 The open trip

*Porcelain:* `watch(id, listener)` gives the listener the trip's `Copy` at once, and again each time
the copy changes (`WEB:STORE-F3`). Each window runs a trip store of its own. While a window
watches a trip and the device is online, its trip store holds a WebSocket open to
`GET /api/trips/{trip}/live`. A message holding a `sequence`
higher than the copy's catches the trip up.

A socket that closes is opened again after 1 second, then after twice as long each time, up to 1
minute, and the trip is caught up each time it opens, as `spec/planner/trip-host.md` §4.5 gives. A
socket closed with the code 4403 catches the trip up at once, which deletes it where the traveller
has been removed. The socket is closed once no window watches the trip.

### 4.4 Sending a change

*Porcelain:* `send(id, target, change, agreed)` refuses with `offline` where `isOnline()` is false,
and sends nothing (`WEB:STORE-F4`). Otherwise it sends `POST /api/trips/{trip}/changes`. A refusal
is returned unchanged. A request that fails on the network refuses with `offline`, and the change is
not sent again.

Where the change is accepted, the trip store catches the trip up before it returns the sequence. The
copy therefore holds the change, and every change made before it, once `send` returns.

`book(id, item, base, booking)` is sent in the same way, as `POST /api/trips/{trip}/book`
(`spec/planner/trip-host.md` §4.10). Once accepted, the copy holds the booking, and no longer holds
the item, because the trip host made both in one change (`WEB:STORE-F4`).

`isOnline()` is false from the first request that fails on the network, or the browser's `offline`
event, until a request is next answered.

### 4.5 Signing in and out

*Porcelain:* `signedIn(account)` records the account once `access/accounts` has signed the traveller
in, and catches every trip up.

`opened(id)` records `id` as `last` in the `account` record, where an account is signed in and no
sign-out is owed. `open` gives `last` only while the `trips` object store holds that trip, so a trip
deleted since, such as by the traveller's removal, is not given. Signing in again, signing out and a
session ended each write the `account` record afresh, without `last`.

`signOut()` (`WEB:STORE-F5`):

1. closes every socket, and tells every other window, which closes its own
2. deletes the `itinero` database, with every trip and the library, and makes it again with only
   the `account` record, holding no account and `signOutOwed` set
3. sends `POST /api/auth/sign-out`, and clears `signOutOwed` once it is answered

Where the device is offline, `signOutOwed` stays set. The trip store sends `POST /api/auth/sign-out`
the next time it learns the device is online, whether in `open` or in a later catch-up, before
anything else. While `signOutOwed` is set, `open` gives no
account, so the web app shows the sign-in screen. A sign-in clears it.

A session ended by `access/accounts`, after 180 days unused, is learned from the first request it
refuses with `no-session`. The trip store then deletes the database as `signOut` does, with nothing
owed.

### 4.6 Several windows

*Porcelain:* every window of Itinero on a device opens the same database (`WEB:STORE-F6`). After
each write, the window that wrote sends `{ "trip": ..., "sequence": ... }` on a BroadcastChannel
named `itinero`, and a window that receives it reads the trip again and tells its listeners. After
each write of the library, it sends `{ "library": ... }`, holding the library's sequence, and a
window that receives it reads the library again and tells the listeners of `onLibrary`. A
sign-out sends `{ "signedOut": true }`, and every window shows the sign-in screen.

### 4.7 The test suite

The trip store's tests run in the suite of `apps/web/`, which `spec/web/shell.md` §4.5 describes.

- **Unit tests**, with Node's test runner, IndexedDB from the `fake-indexeddb` package, and a
  stand-in for the online side, cover each step of §4.2, the refusals of §4.4, §4.5 online and
  offline, and each function of §4.8. The stand-in runs the trip host's own logic,
  `services/online/src/trip-core.ts`, on Node's SQLite, with membership and sessions in memory, so
  a catch-up holds what the online side's does. Each device has its own database, fetch, socket and
  BroadcastChannel, so two devices in one test do not hear each other.
- **Cut tests** fail the stand-in at each request of a catch-up, and confirm the copy is unchanged
  (`WEB:STORE-F2`).
- **Browser tests**, with Playwright and the online side running in Wrangler, open a trip in two
  windows and on two devices, and confirm each change is shown within five seconds
  (`WEB:STORE-F3`, `WEB:STORE-F6`). The second device loses its connection for a minute, and takes
  the change made meanwhile within five seconds of reconnecting. Each test file starts Wrangler on
  a port of its own, serving a version the tests built, with a local D1 database seeded with an
  account and its sessions, so no test signs in through Google. Both devices are the same
  traveller's, since a second traveller joins only through an invitation's email.
- **Offline tests**, in the same browsers, open the trip with no connection on two devices, one set
  to English and London time and one to Turkish and Tokyo time. They make the checks of
  `PLN:ITINERARY-NFR1`, `PLN:PAGES-NFR1` and `ACC:PERMISSIONS-NFR1` on the copy, and confirm both
  devices and Node.js give the same results.
- **Checklist tests**, with the same stand-in, cover each function of §4.9, the catch-up of the
  library in §4.2, and the upgrades from versions 1 and 4 of §4.1 (`WEB:STORE-F8`, `WEB:STORE-F9`,
  `WEB:STORE-F10`). The stand-in finds each traveller's trip-mates from the members it holds, and
  gives their shared templates as `planner/library` does. The stand-in keeps each traveller's
  library in memory, with `@itinero/checklists` making and changing each template, as
  `planner/library` answers its requests. Cut tests fail the stand-in during the library's
  catch-up, and confirm the library's copy is unchanged.
- **Timing tests** read a trip of 500 pages and 300 bookings ten times, and fail where a read takes
  over one second on the machine running them. The check on a phone of `WEB:STORE-NFR1` is made by
  hand before each release.

### 4.8 Creating a trip, the members and the graveyard

*Porcelain:* eight functions carry the requests a traveller makes that are not changes to a trip
(`WEB:STORE-F7`). Each refuses with `offline` where `isOnline()` is false, as `send` does, and sends
nothing. Otherwise each sends one request, and returns a refusal unchanged.

| Function | Sends | Once it is answered |
|---|---|---|
| `create` | `POST /api/trips`, with `templates` | Catches every trip up, so `trips` lists the new trip |
| `setPageTemplate` | `PUT /api/trips/{trip}/page-template` | Catches the trip up, so its copy holds the new page template |
| `accept` | `POST /api/invitations/{invitation}/accept` | Catches every trip up, so `trips` lists the trip joined |
| `invite` | `POST /api/trips/{trip}/invitations` | Catches the trip up, which fetches its invitations again |
| `withdraw` | `DELETE /api/trips/{trip}/invitations/{invitation}` | Catches the trip up |
| `makeAdmin` | `POST /api/trips/{trip}/admins` | Catches the trip up, which fetches its members again |
| `remove` | `DELETE /api/trips/{trip}/members/{account}` | Catches the trip up |
| `buried` | `GET /api/trips/{trip}/buried/{page}` | Reads the page with the pages' `pageFromText`, and gives it |

Each function returns only once its catch-up is written, so the copy holds what the request did.
`buried` stores nothing, so the text of a page in the graveyard is never on the device. The copy
holds only the graveyard's titles (`PLN-F13`).

An admin's copy holds the trip's `grants` and its open `invitations`, which each catch-up replaces
whole. A copy whose traveller is no longer an admin is given neither, and the catch-up deletes
both.

### 4.9 Checklists and the library

*Porcelain:* seven functions carry the requests a traveller makes about their checklists and
templates (`WEB:STORE-F9`, `WEB:STORE-F10`). Each refuses with `offline` where `isOnline()` is false, as `send` does,
and sends nothing. Otherwise each sends one request, and returns a refusal unchanged. A change to a
checklist on a trip, such as a tick, is sent with `send`, with the target `checklists`.

| Function | Sends | Once it is answered |
|---|---|---|
| `addChecklist` | `POST /api/trips/{trip}/checklists` | Catches the trip up, and gives the new checklist's identifier |
| `deleteChecklist` | `DELETE /api/trips/{trip}/checklists/{id}` | Catches the trip up |
| `addTemplate` | `POST /api/library/templates` | Catches the library up, and gives the new template's identifier |
| `changeTemplate` | `POST /api/library/changes` | Catches the library up |
| `deleteTemplate` | `DELETE /api/library/templates/{id}` | Catches the library up |
| `shareTemplate` | `POST /api/library/shares` | Catches the library up |
| `copyShared` | `POST /api/library/copies` | Catches the library up, and gives the copy's identifier |

`addChecklist` and `addTemplate` make the new identifier with `crypto.randomUUID()`. `copyShared`
makes the copy's identifier the same way, and names the template copied by its owner and identifier alone.

A `Start` holding `shared` sends the trip-mate's template as `from`, with the signed-in account as
its `owner`, since the checklist started from it is the traveller's own, and `planner/trip-host`
refuses a `from` of another owner (`spec/planner/library.md` §4.7). A `Start`
holding a title sends `{ "id": ..., "title": ... }`. One holding `from` sends
`{ "id": ..., "from": ... }`, with `from` in the checklists' text form, from the device's own copy. A checklist on a trip
is therefore started from a template, and a template saved from a trip's checklist, with what the
device holds, and the online side asks no other component for it.

Each function returns only once its catch-up is written, so the copy holds what the request did. A
change to a checklist sent with `send` is caught up in the same way (§4.4).

## 5. Resources

| Resource | Path | Owned by |
|---|---|---|
| The trip store | `apps/web/src/store/`: `store.ts` holds `createStore`, over the browser's IndexedDB, fetch, WebSocket and BroadcastChannel, and `index.ts` makes the window's own | Whoever keeps the web app's roadmap |
| A device's copies | The IndexedDB database `itinero`, for Itinero's site | The device's browser |
| The channel between windows | The BroadcastChannel `itinero` | The device's browser |

The trip store holds nothing online. A copy holds personal details, such as a booking's reference
and seats. It is protected by the device's own lock, and deleted on sign-out (ADR-0017).

## 6. Quality attributes

- **Whole or not at all** (`WEB:STORE-F2`). A catch-up waits for every answer, then writes once.
- **Nothing it may not hold** (`ACC-NFR1`). The trip store holds only what `planner/trip-host`
  gives, and drops whatever a catch-up no longer lists.
- **Deleted on sign-out** (`WEB:STORE-F5`). The database is deleted before the session is ended,
  and a sign-out owed is sent on the next connection.
- **Quick to read** (`WEB:STORE-NFR1`). A trip is read in one transaction, with one record for each
  page and booking.
- **Costs little online** (`PLN:HOST-NFR2`, `PLN:LIBRARY-NFR2`). Catching one trip up is two
  requests, with more only for pages and bookings newly seen. Catching every trip up adds one
  `GET /api/trips`, and one `POST /api/library/sync`. Each
  window holds one socket for each trip it shows.

## 7. Requirements this satisfies

| Requirement | What this component contributes |
|---|---|
| [WEB:STORE-F1](../../requirements/web/trip-store.md#^web-store-f1) | The database of §4.1, `caughtUp`, and `isOnline`, in §4.4. |
| [WEB:STORE-F2](../../requirements/web/trip-store.md#^web-store-f2) | Catching up, in §4.2, in one transaction (§4). |
| [WEB:STORE-F3](../../requirements/web/trip-store.md#^web-store-f3) | `watch` and the socket, in §4.3. |
| [WEB:STORE-F4](../../requirements/web/trip-store.md#^web-store-f4) | `send`, in §4.4. |
| [WEB:STORE-F5](../../requirements/web/trip-store.md#^web-store-f5) | `signOut`, `signOutOwed` and the session ended, in §4.5. |
| [WEB:STORE-F6](../../requirements/web/trip-store.md#^web-store-f6) | The BroadcastChannel of §4.6. |
| [WEB:STORE-F7](../../requirements/web/trip-store.md#^web-store-f7) | The eight functions of §4.8, the grants and invitations of an admin's copy, and the page template in every member's, in §4.1 and §4.2. |
| [WEB:STORE-F8](../../requirements/web/trip-store.md#^web-store-f8) | The `templates` object store, `library`, the upgrade from version 4, and catching the library up, in one transaction, in §4.1 and §4.2. |
| [WEB:STORE-F9](../../requirements/web/trip-store.md#^web-store-f9) | The functions of §4.9 for the traveller's own checklists and templates, and `send` with the target `checklists`. |
| [WEB:STORE-F10](../../requirements/web/trip-store.md#^web-store-f10) | The `shared` object store, `mates` in the library's catch-up, `shareTemplate`, `copyShared` and a `Start` holding `shared` (§4.1, §4.2, §4.9). |
| [PLN-F20](../../requirements/planner/planner.md#^pln-f20) | A copy of the templates trip-mates share, read with no connection, and the requests that share and copy them (§4.1, §4.2, §4.9). Showing them is `web/screens`. |
| [PLN:LIBRARY-F4](../../requirements/planner/library.md#^pln-library-f4) | Keeping each template given, and dropping each the catch-up does not list (§4.2). |
| [PLN:CHECKLISTS-NFR1](../../requirements/planner/checklists.md#^pln-checklists-nfr1) | Keeping the traveller's checklists and templates on the phone (§4.1). |
| [PLN-F17](../../requirements/planner/planner.md#^pln-f17) | A copy of the library, read with no connection (§4.1, §4.2). Showing it is `web/screens`. |
| [PLN-F21](../../requirements/planner/planner.md#^pln-f21) | The trip's page template in each member's copy, read with no connection, and the requests that give the templates and change the page template (§4.1, §4.2, §4.8). Showing them is `web/screens`. |
| [PLN-F18](../../requirements/planner/planner.md#^pln-f18) | The traveller's checklists in each trip's copy, read with no connection, and the requests of §4.9. Showing them is `web/screens`. |
| [WEB:STORE-NFR1](../../requirements/web/trip-store.md#^web-store-nfr1) | One transaction for each trip read (§4.1, §6). |
| [WEB:SHELL-F5](../../requirements/web/shell.md#^web-shell-f5) | Sending `API` with every request, and stopping on `update-first` with every copy kept (§4). |
| [WEB-F2](../../requirements/web/web.md#^web-f2) | Every trip given offline, with `caughtUp` and `isOnline` (§4.1, §4.4). Saying so on every screen, and offering no change offline, is `web/screens`. |
| [WEB-F3](../../requirements/web/web.md#^web-f3) | A copy that stays until sign-out (§4.5). Keeping the browser from clearing it is `web/shell`. |
| [WEB-F4](../../requirements/web/web.md#^web-f4) | Catching up on connecting, and the socket of an open trip (§4.2, §4.3). |
| [WEB-F5](../../requirements/web/web.md#^web-f5) | Deleting every trip on sign-out and when a session has ended (§4.5). The notice on a computer is `web/screens`. |
| [WEB-NFR1](../../requirements/web/web.md#^web-nfr1) | Reading a large trip within one second (§6), and giving the trip last opened (§4.5). Showing it is `web/screens`. |
| [BKG-F6](../../requirements/bookings/bookings.md#^bkg-f6) | Keeping every booking the traveller may see, whole, on the device (§4.1, §4.2). |
| [PLN-F6](../../requirements/planner/planner.md#^pln-f6) | Taking each change while a trip is open (§4.3). Showing it is `web/screens`. |
| [PLN:ITINERARY-NFR1](../../requirements/planner/itinerary.md#^pln-itinerary-nfr1) | Keeping a trip's calendar on the phone (§4.1). |
| [PLN:PAGES-NFR1](../../requirements/planner/pages.md#^pln-pages-nfr1) | Keeping a trip's pages on the phone (§4.1). Searching them is `web/screens`. |
| [ACC-F11](../../requirements/access/access.md#^acc-f11) | Deleting a trip the traveller is no longer on, on the next catch-up (§4.2). |
| [ACC-F12](../../requirements/access/access.md#^acc-f12) | Dropping and gaining pages, bookings and the calendar on each catch-up (§4.2). |

## 8. Open

- **A catch-up that grows large.** A trip whose every page changed while a device was away is
  caught up in one answer. A trip large enough for that answer to be slow on a poor connection may
  need its catch-up given in parts.
