# The library

**Assumes** [library.md](../../requirements/planner/library.md) — what the library promises, and the templates and devices it works with.

## 1. Purpose

The library is the part of Itinero's online side that holds each traveller's checklist templates
and page templates, outside any trip. It adds, changes, shares and deletes a traveller's templates
as they ask, and catches each of their devices up on what changed, and on the templates their
trip-mates share. Every template it holds belongs to one traveller, who alone changes it. It
reaches no one else, unless that traveller shares it with the members of their trips (ADR-0024, a
traveller's checklists are their own, ADR-0028, a new page can start from one of its traveller's
own page templates, and ADR-0029, a traveller can share a template with the travellers on their
trips).

## 2. Scope

The library covers each traveller's templates of both kinds, the changes to them, deleting one,
sharing one, copying a trip-mate's, and catching a device up.

Five things act on it:

- **The web app**, the system travellers use on a computer or a phone, sends each request of §3.2.
  Its component `web/trip-store` keeps the copy of the library on each device.
- **`access/accounts`**, the component that holds each traveller's account, names the account
  behind every request, with `whoSent`.
- **`planner/checklists`**, the component that holds checklists and templates, makes each checklist
  template, applies each change, copies a checklist, and places a template among the others.
- **`planner/pages`**, the component that holds pages and page templates, makes each page template,
  and applies each change to one.
- **`access/membership`**, the component that holds who is on each trip, keeps its table of members
  in the same database. The library reads it to find each traveller's trip-mates, and never writes
  it.

Deliberately absent:

- checking what a template holds, which `planner/checklists` and `planner/pages` do
- copying a template into a trip, which `planner/trip-host`, the component holding each trip online,
  does with the template the device sends it, as a checklist or as a new page's text
- checking that a traveller may see a page they save as a template. The device sends the page's
  title and text from its own copy of the trip
- telling a device with the library open of a change at once
- sharing a template with a traveller who is not a trip-mate, or letting a trip-mate change one
  (ADR-0029)
- telling a traveller that a trip-mate shared a template
- keeping a deleted template for restoring (ADR-0024)
- accepting a change from a device with no connection (ADR-0004, a trip is read-only offline)

The library is part of the same Cloudflare Worker as `access/accounts`, a program Cloudflare runs
on its servers for each request that arrives. It holds its records in the same D1 database,
Cloudflare's hosted SQLite database (ADR-0015, Itinero's online side runs on Cloudflare's free plan,
and travellers sign in with Google alone).

## 3. Interface

### 3.1 User interface

None. The web app shows each traveller's library, in the section of its own that holds their
checklists, and offers their page templates in the form for a new page.

### 3.2 Application interface

The library answers eight requests over HTTPS, each with a JSON body, from a device signed in through
`access/accounts`. A request with no session is refused by `access/accounts` with `no-session`, as
`spec/access/accounts.md` §4.3 gives. A refusal gives a status of 400, 403, 404 or 409, and a JSON
body `{ "code": ..., "message": ..., "details": ... }`. The `message` is one English sentence the
web app may show.

| Request | Body | Gives |
|---|---|---|
| `POST /api/library/sync` | `{ "since": ..., "mates": ... }` | The library's sequence, and each template of each kind, with the text of each changed since, and the trip-mates' shared templates where `mates` is given (§4.4, §4.7) |
| `POST /api/library/templates` | `{ "id": ..., "title": ... }`, or `{ "id": ..., "from": ... }` | `{ "sequence": ... }`, with status 201 (§4.2) |
| `POST /api/library/changes` | `{ "change": ... }` | `{ "sequence": ... }` (§4.3) |
| `POST /api/library/page-templates` | `{ "id": ..., "title": ..., "text": ... }` | `{ "sequence": ... }`, with status 201 (§4.2) |
| `POST /api/library/page-changes` | `{ "change": ... }` | `{ "sequence": ... }` (§4.3) |
| `DELETE /api/library/templates/{id}` | None | `{ "sequence": ... }`, for a template of either kind (§4.5) |
| `POST /api/library/shares` | `{ "id": ..., "shared": ... }` | `{ "sequence": ... }` (§4.7) |
| `POST /api/library/copies` | `{ "id": ..., "owner": ..., "template": ... }` | `{ "sequence": ... }`, with status 201 (§4.8) |

For a checklist template, `from` is a checklist, and `change` a change, each in the checklists'
text form, which `spec/planner/checklists.md` §5.1 gives. For a page template, `change` is a
change in the text form of page templates, which `spec/planner/pages.md` §5.2 gives.

| Refusal code | Status | When |
|---|---|---|
| `unknown-template` | 404 | A change, a delete or a share naming a template the traveller's library does not hold, or a change naming one of the other kind, whether or not another traveller's holds one of that identifier. A copy of a template not shared with the traveller |
| `not-yours` | 403 | A `from` whose owner is not the account that sent it |
| `duplicate-template` | 409 | A new template whose identifier the traveller's library already holds, for a template of either kind |
| `library-full` | 409 | A new template for a library that holds 100 templates of its kind |
| `busy` | 409 | A request whose write found the library changed by another request three times running (§4) |
| `malformed` | 400 | A body not in the forms above |

Every refusal from `planner/checklists` or `planner/pages` is returned with its own code unchanged,
with status 409, such as `bad-title`, `template-tick` or `text-length`.

### 3.3 Programming interface

None. Nothing else in the online side calls the library. A device reaches it through its requests
(§3.2).

### 3.4 Systems this drives

The library drives D1, Cloudflare's hosted SQLite database, which the Worker reaches through a
binding, a name in its Wrangler configuration. A Worker sends D1 one statement at a time, or a
batch: a list of statements D1 runs in order as one transaction, all or none. D1 runs one batch at a
time, so no batch sees another half done. A statement and a batch report how many rows each
statement changed. Two requests to the Worker may still run at once, and each may read the library
before the other writes. §4 gives how the library keeps them apart.

Cloudflare's free plan limits each day's use of D1 by the rows read, the rows written and the data
stored. Cloudflare's documents for D1 give the limits and the full interface.

## 4. Behaviour

Behaviour crossing every operation:

- **Every request names its account.** The library calls `access/accounts`' `whoSent`, and works
  only on the library of the account it gives. Nothing in a request names any other library.
- **The sequence.** Each traveller's library has a `sequence`, which starts at 0. Every request
  that changes the library raises it by one, and marks each template it writes with the new
  sequence, as that template's `changed`.
- **Each write is checked against what was read.** A request first reads the library's `sequence`,
  and what else it needs. It then writes in one batch, whose every statement holds only where the
  `sequence` is still the one read. The batch raises the `sequence` last, so either every statement
  holds or none does. Where none holds, another request changed the library in between, and the
  request reads again and retries. A third failure is refused with `busy`, and nothing is written.
- **A library is made by the first request that uses it.** The first catch-up or change of an
  account with no row of `libraries` makes its library, holding the default templates, with a
  `sequence` of 1 (§4.6). The request then goes on as for a library already made.

### 4.1 What the library stores

*Plumbing:* the library keeps two tables of the online side's D1 database:

| Table | Holds |
|---|---|
| `libraries` | One row for each account that has used its library: the account, and its `sequence` |
| `templates` | One row for each template: the account, its identifier, its `kind`, its `changed`, its `order` in the column `ord`, its text form, and whether it is `shared` |

A template's `kind` is `checklist` or `page`. A checklist template's text form is the checklists',
and a page template's is the one `spec/planner/pages.md` §5.2 gives. The migration that added the
column gave every template already held the kind `checklist`.

A template is `shared` where its traveller shares it (§4.7). The migration that added the column
shared no template. A partial index, `templates_shared`, holds each account's shared templates
alone, so a catch-up reads a trip-mate's shared templates without reading their others.

The pair of the account and the identifier is unique among templates of both kinds, so two
travellers' templates may share an identifier, but one traveller's two kinds may not. Each
template's `order` is also held in its text form. The column lets the library place a new template
among the others of its kind, and order the catch-up, without reading any template's text.

### 4.2 Adding a template

*Porcelain:* `POST /api/library/templates` adds a checklist template to the traveller's library,
at the end (`PLN:LIBRARY-F1`). The library reads the `sequence`, and the identifier, `kind` and
`order` of every template the traveller holds. It refuses with `library-full` a library that holds
100 checklist templates (`PLN:LIBRARY-F5`), and with `duplicate-template` an identifier it already
holds, of either kind. It then makes the template with `planner/checklists`:

- **With a title**, with `newChecklist`, owned by the account, with no trip.
- **With `from`**, with `copyChecklist`, with no trip, once `checklistFromText` has read `from`. A
  `from` whose `owner` is not the account is refused with `not-yours`. The copy keeps the owner of
  `from`, so a template never passes from one traveller to another.

Each is given the checklist templates read as its list, so the new template sorts after every one.
Any refusal from `planner/checklists` is returned unchanged. The batch inserts the template, of the
kind `checklist`, and raises the `sequence`.

`POST /api/library/page-templates` adds a page template the same way, at the end of the traveller's
page templates (`PLN:LIBRARY-F7`). It refuses with `library-full` a library that holds 100 page
templates, and with `duplicate-template` an identifier it already holds, of either kind. It makes
the template with `planner/pages`' `newPageTemplate`, owned by the account, with the title and text
sent, and the page templates read as its list. Any refusal from `planner/pages` is returned
unchanged, such as `text-length`. The batch inserts the template, of the kind `page`, and raises the
`sequence`.

A device saves a page as a template by sending the page's title and text, from its own copy of the
trip. The library never asks the trip host for the page, so it does not check that the traveller
may see it. A device that sends other text adds only to its own traveller's library.

A device copies a trip's checklist into its library by sending that checklist as `from`, from its
own copy of the trip. The library never asks the trip host for it. The checklist is the traveller's
own, so a device that sends altered text alters only its own traveller's library.

### 4.3 Changing a template

*Porcelain:* `POST /api/library/changes` reads the change with `changeFromText`, and reads the
checklist template its `checklist` names from the traveller's library (`PLN:LIBRARY-F2`). A
template the library does not hold, or holds as a page template, is refused with
`unknown-template`. The change is applied with
`planner/checklists`' `apply`, and any refusal is returned unchanged, such as `template-tick`. The
batch writes the template's text form and its `order`, and raises the `sequence`.

A move of a template is a `place` change, which the device works out with `placeAfter` from its own
copy of the library. Two changes to the same template stand in the order they arrive, so the later
one's field stands.

`POST /api/library/page-changes` does the same for a page template (`PLN:LIBRARY-F8`). It reads the
change with `planner/pages`' `templateChangeFromText`, and reads the page template its `template`
names. A template the library does not hold, or holds as a checklist template, is refused with
`unknown-template`. The change is applied with `applyToTemplate`, and any refusal is returned
unchanged, such as `bad-title`. The batch writes the template's text form and its `order`, and
raises the `sequence`. The device works out a move with `placeTemplateAfter`, from its own copy of
the library's page templates.

### 4.4 Catching a device up

*Porcelain:* `POST /api/library/sync` gives the device this body (`PLN:LIBRARY-F4`):

| Field | Holds |
|---|---|
| `sequence` | The library's sequence now. The device keeps it, and gives it as `since` next time |
| `templates` | For each checklist template of the traveller's library, in the order `ordered` gives, its identifier and its `changed`. A template whose `changed` is after `since` also holds its text form, as `template` |
| `pageTemplates` | The same, for each page template, in the same order, which `orderedTemplates` also gives |

Each template of either list that the traveller shares also holds `shared`, as `true`.

A `since` that is absent counts as 0, so every template holds its text form. The device keeps each
template given with its text, and drops each template it holds that neither list names, since it
was deleted. The library reads every template's identifier, `kind`, `changed` and `order`, and the
text of only those changed since, in one statement.

Both kinds share the library's one `sequence`. A device that kept only `templates` before page
templates existed has been given a `sequence` past page templates it never kept. It catches up
once from the start, with no `since`, to be given them.

The library is caught up when `web/trip-store` catches the device's trips up: when Itinero opens,
when the device comes back online, and when a window of Itinero comes to the front. No socket tells
a device of a change (`PLN:LIBRARY-NR1`).

A device that sends `mates` is also given the templates its traveller's trip-mates share
(§4.7), as `mates`. A device that does not send it, such as a version made before templates were
shared, is given none.

### 4.5 Deleting a template

*Porcelain:* `DELETE /api/library/templates/{id}` deletes the template, of either kind, from the
traveller's library for good, and raises the `sequence` (`PLN:LIBRARY-F3`). A template the library
does not hold is refused with `unknown-template`, so a second delete of the same template is
refused. Each device drops the template at its next catch-up. A checklist on a trip copied from the
template, or a page started from it, holds no reference to it, and is unchanged. A shared template
deleted leaves each trip-mate's next catch-up, and each copy of it is unchanged.

### 4.6 The default templates

*Plumbing:* a library is made holding two default checklist templates, Before leaving, then Packing
(`PLN:LIBRARY-F6`). It holds no default page template. `services/online/src/defaults.ts` holds each one's
identifier, title and items, and makes each with `planner/checklists`, owned by the account, with
no trip and no item ticked. Each identifier starts with `default-`, and each item's is `item-` and
its place, so none meets an identifier a device makes, which is a random UUID.

One batch makes the library. It inserts each default, of the kind `checklist`, with a `changed` of 1, each only where the
account still has no row of `libraries`, then makes that row, with a `sequence` of 1. Two requests
making the same library at once are run one batch at a time, so the second finds the row and
inserts nothing. A library already made is never given the defaults again, so a default the
traveller deletes stays deleted, and a library made before the defaults existed is unchanged.

A catch-up that finds no library makes it, then reads it again, so the device is given the
defaults with their text. Only an account's first request does this, so it adds nothing to the
day of `PLN:LIBRARY-NFR2`.

### 4.7 Sharing a template

*Porcelain:* `POST /api/library/shares` sets whether one of the traveller's templates, of either
kind, is shared (`PLN:LIBRARY-F9`). A template the library does not hold is refused with
`unknown-template`. The batch sets the template's `shared` and its `changed`, and raises the
`sequence`, so each of the traveller's devices learns of it at its next catch-up. Sharing a template
already shared changes nothing else, and still raises the `sequence`.

*Plumbing:* a traveller's trip-mates are the accounts that are members of a trip the traveller is a
member of, neither removed, other than the traveller. The library reads them from
`access/membership`'s table `members` in each request that needs them, so a traveller removed from
a trip, or who leaves it, is no longer a trip-mate from that moment, and a traveller who joins one
is a trip-mate at once.

A device asks for its trip-mates' shared templates by sending `mates` to `POST /api/library/sync`:
an object naming, for each trip-mate it holds shared templates of, the `sequence` of their library
it holds them as of. The first catch-up sends `{}`. A `mates` naming over 1,000 trip-mates is
refused with `malformed`, so a device cannot make a catch-up read more. The catch-up gives, as
`mates`, one entry for each trip-mate who shares a template, ordered by account:

| Field | Holds |
|---|---|
| `owner` | The trip-mate's account |
| `name` | The name other travellers see them by, from their account |
| `sequence` | Their library's sequence now. The device keeps it, and sends it in `mates` next time |
| `templates` | Each checklist template they share, as the traveller's own are listed, without `shared`. A template whose `changed` is after the `sequence` the device sent for them also holds its text form |
| `pageTemplates` | The same, for each page template they share |

The device keeps each template given with its text, and drops each it holds that the entry does not
list, since it is no longer shared or was deleted. It drops every template of a trip-mate `mates`
does not list, and forgets the `sequence` it held of them, since they share none, or are no longer
a trip-mate. A trip-mate listed again later is given every shared template with its text, since the
device sends no `sequence` for them.

One statement reads every trip-mate's shared templates. It works out the trip-mates, their names,
their libraries' sequences and the `sequence` the device sent for each once, then reads each one's
shared templates through `templates_shared`. Each part is materialised, so no template's row reads
the members or `mates` again, which D1 would count as rows read.

A trip-mate's shared template is never changed or deleted by the traveller. Every change, share and
delete works on the traveller's own library alone (§4), so one naming a trip-mate's template is
refused with `unknown-template`, as for a template nobody holds (`PLN:LIBRARY-F10`).

A device starts a checklist on a trip from a trip-mate's shared template by sending it to
`planner/trip-host` as `from`, as from one of its own, with its traveller's account as `owner`.
`planner/trip-host` refuses a `from` of another owner (`spec/planner/trip-host.md` §4.8), and the
checklist made is the traveller's own. A device starts a page from a shared page template with an
`add` holding its text, as from one of its own.

### 4.8 Copying a trip-mate's shared template

*Porcelain:* `POST /api/library/copies` copies the template that `owner` holds as `template` into
the traveller's library, as a new template of the same kind, with the identifier `id`
(`PLN:LIBRARY-F11`). The library reads the template itself, only where it is shared and its owner
is a trip-mate. Any other template is refused with `unknown-template`: one not shared, one whose
owner is not a trip-mate, one of the traveller's own, and one nobody holds alike. The device never
sends the template's text, so it cannot copy what is not shared with it.

The copy is then added as §4.2 adds a template of its kind, with the same refusals, such as
`library-full` and `duplicate-template`. A checklist template is copied with `copyChecklist`, with
the traveller's account as its owner, so the copy is theirs. A page template is made with
`newPageTemplate`, owned by the traveller, with the title and text of the template copied. The copy
is not shared, and holds no reference to the template copied, so neither changes with the other.

### 4.9 The test suite

The suite runs with the online side's, through `just test-online`, in Vitest with Cloudflare's
integration, which runs each test file in the Workers runtime with a local D1 database of its own.

- **Request tests** cover each request and each refusal of §3.2, and every check in the verification
  of each requirement the library claims, for templates of both kinds.
- **Isolation tests** send each request as one traveller, naming another's template of either kind,
  and confirm each is refused as for a template nobody holds, and that the other library is
  unchanged (`PLN:LIBRARY-NFR1`).
- **Sharing tests**, in a test file of their own, put travellers on trips by writing `members`
  directly, and cover every check in the verification of `PLN:LIBRARY-F9` to `PLN:LIBRARY-F11`, with
  trip-mates on one trip, on two, and removed from each.
- **Race tests** send two changes to the same library at once, and confirm both are applied, each
  with a sequence of its own, and that no write is lost.
- **Cost tests** count the rows each request reads and writes, through what D1 reports for each
  statement, and confirm the day of `PLN:LIBRARY-NFR2`'s verification stays within the free plan,
  with a catch-up of trip-mates' shared templates too (§6).
- **Default tests** make a library by a catch-up, by a change, and by two catch-ups at once, and
  confirm it holds each default once (`PLN:LIBRARY-F6`). Every other test starts from a library
  emptied of its defaults.

## 5. Resources

The library stores two kinds of record, each a table of the online side's D1 database.

| Record | Holds | Kept |
|---|---|---|
| Library | The account, and its `sequence` | For as long as the account is kept. Deleting an account is future work |
| Template | The account, its identifier, its `kind`, its `changed`, its `order`, its text form, and whether it is `shared` | Until the traveller deletes it |

| Resource | Path | Owned by |
|---|---|---|
| The tables `libraries` and `templates` | The online side's D1 database, made by the migrations `0003_library.sql`, `0004_page_templates.sql` and `0005_shared_templates.sql` in `services/online/migrations/` | Whoever keeps the planner's roadmap |
| The library's logic | `services/online/src/library.ts` | Whoever keeps the planner's roadmap |
| The requests of §3.2 | `services/online/src/library-routes.ts` | Whoever keeps the planner's roadmap |
| The default templates | `services/online/src/defaults.ts` | Whoever keeps the planner's roadmap |

The Worker uses `@itinero/checklists` and `@itinero/pages` as runtime dependencies.

## 6. Quality attributes

- **Nothing leaks** (`PLN:LIBRARY-NFR1`). Every statement names the account `whoSent` gives. A
  template another traveller holds is refused as one nobody holds, so no refusal says that it
  exists. Only a template its traveller shares reaches anyone else, and only their trip-mates, read
  from `members` in the same statement (§4.7, §4.8).
- **Fails closed** (`PLN:LIBRARY-NFR1`). A request with no session reaches no data.
- **No write is lost.** Every batch holds only where the library is as it was read (§4). A request
  that loses a race reads again, rather than writing over the other.
- **Costs nothing at this scale** (`PLN:LIBRARY-NFR2`). A catch-up reads one row of `libraries` and
  one row for each template, so a library of 50 checklist templates and 50 page templates caught up
  30 times a day from each of three devices reads about 9,100 rows a day. A change reads and writes
  the library's row and one template's. Ten such travellers read under 100,000 rows a day, and write
  a few hundred, against a free allowance of 5 million rows read and 100,000 written. A catch-up of
  trip-mates' shared templates reads each trip-mate's account, library and shared templates once:
  for nine trip-mates each sharing ten, about 180 rows. Ten travellers on one trip, each with three
  devices catching up thirty times a day, read under 300,000 rows a day for it, beside the trip
  host's 2 million.
- **Bounded** (`PLN:LIBRARY-F5`). A library holds at most 100 templates of each kind. A checklist
  template holds at most 200 items of 500 characters, as `planner/checklists` limits them, and a
  page template at most 100,000 characters of text, as `planner/pages` limits a page's.

## 7. Requirements this satisfies

| Requirement | What this component contributes |
|---|---|
| [PLN:LIBRARY-F1](../../requirements/planner/library.md#^pln-library-f1) | `POST /api/library/templates`, with a title or `from`, and the `not-yours` refusal (§4.2). |
| [PLN:LIBRARY-F2](../../requirements/planner/library.md#^pln-library-f2) | `POST /api/library/changes`, and `unknown-template` for every template the traveller does not hold (§4.3). |
| [PLN:LIBRARY-F3](../../requirements/planner/library.md#^pln-library-f3) | `DELETE /api/library/templates/{id}` (§4.5). Asking the traveller first is `web/screens`. |
| [PLN:LIBRARY-F4](../../requirements/planner/library.md#^pln-library-f4) | `POST /api/library/sync`, and the `sequence` and `changed` of §4 (§4.4). Keeping the copy on the device is `web/trip-store`. |
| [PLN:LIBRARY-F5](../../requirements/planner/library.md#^pln-library-f5) | The `library-full` refusal (§4.2). |
| [PLN:LIBRARY-F6](../../requirements/planner/library.md#^pln-library-f6) | A library made holding the default templates, once, by its first catch-up or change (§4, §4.6). |
| [PLN:LIBRARY-F7](../../requirements/planner/library.md#^pln-library-f7) | `POST /api/library/page-templates`, and page templates listed apart in the catch-up (§4.2, §4.4). Keeping a page's text and title is `planner/pages`. |
| [PLN:LIBRARY-F8](../../requirements/planner/library.md#^pln-library-f8) | `POST /api/library/page-changes`, and `unknown-template` for a template of the other kind (§4.3). |
| [PLN:LIBRARY-F9](../../requirements/planner/library.md#^pln-library-f9) | `POST /api/library/shares`, and `shared` in the traveller's own catch-up (§4.4, §4.7). |
| [PLN:LIBRARY-F10](../../requirements/planner/library.md#^pln-library-f10) | `mates` in `POST /api/library/sync`, worked out from `members` at each request, and every change working on the traveller's own library alone (§4.7). |
| [PLN:LIBRARY-F11](../../requirements/planner/library.md#^pln-library-f11) | `POST /api/library/copies`, reading the template copied itself, only where it is shared with the traveller (§4.8). |
| [PLN:LIBRARY-NFR1](../../requirements/planner/library.md#^pln-library-nfr1) | Every request working on the account `whoSent` gives alone, one refusal for any template the traveller does not hold, and shared templates given to trip-mates alone (§4, §4.7, §4.8, §6). |
| [PLN:LIBRARY-NFR2](../../requirements/planner/library.md#^pln-library-nfr2) | The `order` column, a catch-up that reads the text of only the templates changed, and the partial index of shared templates (§4.1, §4.4, §4.7, §6). |
| [ACC-F14](../../requirements/access/access.md#^acc-f14) | Each library worked on only for the account `whoSent` gives, so no traveller, an admin included, is given another's templates unless they are shared with them as a trip-mate (§4, §4.7). A trip's checklists are `planner/trip-host`. |
| [ACC-NFR1](../../requirements/access/access.md#^acc-nfr1) | One refusal for any template the traveller does not hold, whatever the device sends (§4.3, §4.5). |
| [PLN-F17](../../requirements/planner/planner.md#^pln-f17) | Each traveller's templates, kept online outside any trip, and given to their devices alone (§4). The templates themselves are `planner/checklists`. |
| [PLN-F20](../../requirements/planner/planner.md#^pln-f20) | Sharing a template, giving trip-mates each shared template as it now stands, and copying one (§4.7, §4.8). Offering them, and starting a checklist or a page from one, are `web/screens` and `web/trip-store`. |
| [PLN-F19](../../requirements/planner/planner.md#^pln-f19) | Each traveller's page templates, kept online beside their checklist templates, and given to their devices alone (§4.2 to §4.5). The templates themselves are `planner/pages`, and the form for a new page is `web/screens`. |

## 8. Open

None. `web/trip-store` keeps the copy of the library on each device, and `web/screens` shows it.
Each keeps checklist templates alone until TODO-57 is done, and neither keeps a trip-mate's shared
templates until TODO-50 is done.
