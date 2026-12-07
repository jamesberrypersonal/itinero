# The web app's roadmap

**Kept by:** James Berry

The web app is what travellers use on a computer or a phone, including reading a trip with no
connection. Phase 0 designs it: its requirements, its components and their specifications, before
any of it is built. It ends with a trial on a real phone, of what the design cannot settle on paper.
Phase 1 builds it, one component at a time. Phase 2 readies the screens and the tests for a first
trip with the app.

The web app shows what the planner holds and what the access system allows. Its design follows the
planner's, made in Milestone Planner-0.2, and the access system's, made in Milestone Access-0.1.
Each part of a system is named by its address, the system and the part's own name, such as
`web/shell`.

## Completed

### Phase 2 — Before a first trip

#### Milestone Web-2.12 — Connecting Claude

- The screen at `/connect` names an assistant asking to connect, and where its access goes, and the
  traveller approves or refuses it, signing in first (`WEB:SCREENS-F37`). The settings list each
  connection, with when it was made and last used, and disconnect one after asking first
  (`WEB:SCREENS-F38`, `ACC-F15`).
- A page at `/claude`, readable without signing in, says how to add Itinero to Claude Code, what
  Claude may do, and what to watch for, linked from the settings and the screen at `/connect`
  (`WEB:SCREENS-F39`).
- The browser tests connect a client as Claude Code does, through the screen, and prove it lists
  the tools and reads a trip with them. ADR-0032, Claude reaches a trip through Itinero's own MCP
  server, signed in with OAuth, is accepted.

#### Milestone Web-2.11 — Bookings from the calendar, and a booking's page

- The booking form chooses the page a booking names, and a booking's card on the calendar shows it,
  or says it is not available (`WEB:SCREENS-F34`, `BKG-F4`).
- The form for a new firm item offers This is booked, which leads to the booking form of the
  matching kind, filled in with what was typed, and saves a booking alone (`WEB:SCREENS-F35`,
  ADR-0031, a firm item that is booked becomes a booking).
- A firm item's form offers Make it a booking, which replaces the item with a booking filled in from
  it, in one change (`WEB:SCREENS-F36`, `PLN-F22`). The trip store sends it with `book`
  (`WEB:STORE-F4`).
- The unit tests prove `WEB:STORE-F4` and the booking a firm item becomes, and the browser tests
  prove `WEB:SCREENS-F34` to `WEB:SCREENS-F36` and `PLN-F22` by the verification each carries, in
  the three engines.

#### Milestone Web-2.10 — A trip's templates for its pages

- The form for a new trip offers the template its country pages start with and its page template,
  each opening as Itinero's, and the creator changes the page template beside the trip's dates on
  the home page (`WEB:SCREENS-F33`, ADR-0030, a trip's creator sets the text its pages start with).
- The form for a new page starts with the trip's page template, or Itinero's (`WEB:SCREENS-F14`).
  Its choice of templates, Save as template on a page, and the library's page templates are gone.
- The trip store keeps the page template in each trip's copy, carries the templates of a new trip
  and each change of the page template, and holds a database at version 5, which drops the page
  templates a device kept and catches every trip and the library up from the start (`WEB:STORE-F7`,
  `WEB:STORE-F8`).
- The unit tests prove `WEB:STORE-F7` and `WEB:STORE-F8`, and the browser tests prove
  `WEB:SCREENS-F14`, `WEB:SCREENS-F33` and `PLN-F21` by the verification each carries.

#### Milestone Web-2.9 — Templates shared with a trip's members

- A traveller shares each of their templates with everyone on their trips, or stops sharing it,
  from its screen, and the library marks each shared (`WEB:SCREENS-F31`, ADR-0029, a traveller can
  share a template with the travellers on their trips).
- The library lists the templates trip-mates share, with each one's name, to read and to copy, and
  starting a checklist or a page offers them after the traveller's own (`WEB:SCREENS-F32`).
- The trip store keeps the shared templates in the library's copy on the device, in a database at
  version 4, and carries each request to share or copy one (`WEB:STORE-F10`).
- The unit tests prove `WEB:STORE-F10`, and the browser tests prove `WEB:SCREENS-F31`,
  `WEB:SCREENS-F32` and `PLN-F20` by the verification each carries, in all three engines.

#### Milestone Web-2.8 — A new page from a traveller's template

- The form for a new page starts from the usual headings, or from a page template the traveller
  chooses (ADR-0028, a new page can start from one of its traveller's own page templates).
- A page saves as a page template, and the library lists the page templates beneath the checklist
  templates, each with a screen of its own where it is renamed, rewritten and deleted.
- The trip store keeps the page templates in the library's copy on the device, in a database at
  version 3, and a device upgraded from version 2 catches its library up from the start.
- The unit tests prove `WEB:STORE-F8` and `WEB:STORE-F9` for page templates, and the browser tests
  prove the requirements of the form and the library's page templates, in all three engines.
  Milestone Web-2.10 removes those requirements.

#### Milestone Web-2.7 — A calendar coloured by country, laid out as a month on a phone, and hidden by choice

- On a phone the calendar shows a month at a time, as a grid of weeks, with each day's date, its
  stretches and a mark for each firm item and booking, and the chosen day below it
  (`WEB:SCREENS-F26`).
- Each day is tinted with the colours of its countries, each country's colour the same on every
  device, with its name beside it, in both themes (`WEB:SCREENS-F27`).
- A traveller granted the calendar hides it, trip by trip, in the settings, kept on the device until
  they sign out (`WEB:SCREENS-F28`).
- The browser tests prove `WEB:SCREENS-F26`, `WEB:SCREENS-F27` and `WEB:SCREENS-F28` by the
  verification each carries, in all three engines.

#### Milestone Web-2.6 — Travel advice

- Travel advice has a screen of its own, the same on every trip, linked from the list of trips and
  every trip's menu, and built into each version, so it reads with no connection
  (`WEB:SCREENS-F25`).
- The advice, written by James Berry, covers what to do before going, at the border, in packing,
  in eating and drinking safely, and if a passport is lost, with the apps and sites that help where
  each is of use.
- The browser tests prove `WEB:SCREENS-F25` by the verification it carries, in all three engines.

#### Milestone Web-2.5 — A sheet to print

- Each traveller prints a sheet of their trip, from their own copy: their bookings not yet over,
  their days where they are granted the calendar, the Emergency Info of each country page they may
  see, the trip's members, and lines for the numbers Itinero does not hold (ADR-0027,
  `WEB:SCREENS-F23`).
- The sheet opens with no connection, and prints with nothing of the screen around it, each link
  with its address (`WEB:SCREENS-F24`).
- The browser tests prove `WEB:SCREENS-F23` and `WEB:SCREENS-F24` by the verification each
  carries, in all three engines, apart from opening the device's own printing, which is checked by
  hand on an iPhone and a computer.

#### Milestone Web-2.4 — Where a firm item happens

- A firm item's form takes an address, which its card shows, opening the device's maps app
  (`WEB:SCREENS-F15`, ADR-0025).
- A new firm item's zone starts as the zone of the stretch its day falls in, from `web/places`'
  `zoneOf` (`WEB:SCREENS-F22`).
- The browser tests prove `WEB:SCREENS-F15` and `WEB:SCREENS-F22` by the verification each
  carries, in all three engines, apart from opening the maps app, which needs a real phone.

#### Milestone Web-2.3 — A firm item's form

- A refused firm item says what is wrong beside the field at fault, in plain words, with the focus
  there, and a time's zone is chosen from those the rules name (`WEB:SCREENS-F19`).
- A time field shows its clock, and every field its edge and its focus, at a contrast of at least
  3:1, in light and dark (`WEB:SCREENS-F20`).
- The choice of a time with a start and an end is named Starts and ends, and labels its start and
  its end (`WEB:SCREENS-F21`).
- The browser tests prove `WEB:SCREENS-F19`, `WEB:SCREENS-F20` and `WEB:SCREENS-F21` by the
  verification each carries, in all three engines.

#### Milestone Web-2.2 — Moving through the pages

- A page dragged in the tree goes before, after or beneath the page it is dropped on, by where on
  its row it is let go (`WEB:SCREENS-F16`).
- A page lists the pages beneath it under its text, and links to the pages before and after it
  (`WEB:SCREENS-F17`).
- The tree keeps open the branches a traveller opened, for each trip, on the device, until they
  sign out (`WEB:SCREENS-F18`).
- The form of a new page starts with the headings `@itinero/pages` gives (`WEB:SCREENS-F14`).
- The browser tests prove `WEB:SCREENS-F14`, `WEB:SCREENS-F16`, `WEB:SCREENS-F17` and
  `WEB:SCREENS-F18` by the verification each carries, in all three engines.

#### Milestone Web-2.1 — Browser tests that pass every run

- Each browser test of the web app waits on the state its screen depends on. A new traveller's name
  is sent with Enter from its field, a checklist's tick is awaited on its item, the settings' name
  field is changed once it holds the name read, and a new traveller's library is caught up before
  its screen is used.
- The check that Itinero opens at the trip last opened confirms no list is drawn first, as
  `web/screens` specifies, and the timing test of `WEB:SHELL-NFR1` runs alone, after every other
  browser test.

### Phase 1 — Build

#### Milestone Web-1.6 — Checklists

- `web/trip-store` keeps each traveller's library and their checklists on each trip, as its
  specification gives them. The device's database is at version 2, with two more object stores,
  and a device holding version 1 catches every trip up from the start once upgraded.
- Its unit tests prove `WEB:STORE-F8` and `WEB:STORE-F9`, and that signing out deletes the library
  too, against the stand-in for the online side.
- `web/screens` shows a trip's checklists and the traveller's library in screens of their own, as
  its specification gives them. The trip's bar has a sixth entry, Checklists, and the home page
  lists the checklists not yet done until the traveller's first date.
- Its browser tests prove `WEB:SCREENS-F11`, `WEB:SCREENS-F12` and `WEB:SCREENS-F13`, the
  checklists and templates of `WEB:SCREENS-F8`, and the checks of `PLN-F17` and `PLN-F18` that
  need the screens, in all three engines.

#### Milestone Web-1.5 — The calendar, and the screens an admin manages a trip on

- The rest of `web/screens` is built, as its specification gives it: the calendar, one day to a row
  on a phone and one week to a row on a computer, with each stretch drawn pencilled and resized by
  dragging its ends, and stretches and firm items, travel among them, added from a day. An admin's
  members screen lists the open invitations, invites an address and withdraws an invitation, and
  opens each member, to set their access to the trip, the calendar and each branch of pages, make
  them an admin, or remove them. A page is moved by dragging it in the tree.
- A traveller who is not an admin is offered each change their own grant allows, on every screen.
- Its test suite proves `WEB:SCREENS-F3`, `WEB:SCREENS-F6`, `ACC-F9` and `PLN-F13` by the
  verification each carries, the check of `WEB:SCREENS-F8` that removing a traveller asks first,
  and the checks of `WEB:SCREENS-F1` on the calendar and the screens an admin manages a trip on, in
  Chromium, WebKit and Firefox, against the online side in Wrangler. Its unit tests prove the
  calendar's order of firm items and bookings, and `WEB:SCREENS-NFR2`.
- The same suite proves `ACC-F4` to `ACC-F8`, `ACC-F10`, `PLN-F2`, `PLN-F3`, `PLN-F4`, `PLN-F7`,
  `PLN-F8`, `PLN-F9`, `PLN-F11`, `PLN-F15` and `WEB-F7` through the screens, by the verification
  each carries, and `WEB-F6` but for its check on a phone in Chile. A link, a stretch or a firm
  item naming a page in the graveyard says the page is deleted, and travel on the calendar shows
  when it arrives.
- `npm run fill-trip` makes a trip of 500 pages and 300 bookings on a running online side, for the
  timing checks made by hand on a phone.
- From 2026-11-18 to 2026-11-21, checks made by hand on an iPhone and on a computer, against the
  deploy at useitinero.ca, proved `WEB-F1` to `WEB-F5`, `WEB-NFR1`, `WEB-NFR3`, `WEB:SHELL-F3`,
  `WEB:SHELL-NFR1`, `WEB:STORE-NFR1`, `WEB:SCREENS-F9` and `WEB:SCREENS-NFR1`, by the verification
  each carries. Everything the web app downloads before a trip is fetched is 974.5 kilobytes as sent
  (`WEB-NFR2`).
- The same checks proved `ACC-F1`, `ACC-F2`, `ACC-F11` to `ACC-F13`, `ACC-NFR1`, `BKG-NFR1` and
  `PLN-F12` on the iPhone and the computer, and `PLN:ITINERARY-NFR1`, `PLN:PAGES-NFR1`,
  `ACC:PERMISSIONS-NFR1` and `SHR:TRIP-TIME-NFR1` on the iPhone with no connection. They proved the
  checks of `ACC-F3` that an invitation with view access gives view access, and that a withdrawn
  invitation cannot be accepted, and the check of `WEB-F8` on a device opened for the first time.
- The online side's suite proves the check of `ACC-F3` that an invitation expires after 14 days.
  The suites' runs on the computer prove `BKG:LIST-NFR2` and `WEB:PLACES-NFR1`, and the browser
  test that places the phone in Chile proves `WEB-F6`.

#### Milestone Web-1.4 — The screens a traveller reads a trip on

- The first screens of `web/screens` are built, as its specification gives them: signing in and
  choosing a name, accepting an invitation, the list of trips and a new trip, a trip's home page,
  its bookings with a form for each kind, its pages with their search and deleted pages, the list
  of its members, and the settings. Each screen of a trip has a bar of links to its other screens,
  along the foot of a phone and down the side of a computer.
- The map of country borders, `npm run build-borders`, is built from Natural Earth's countries at
  1:50 million, and is 416 kilobytes as sent. The home page finds the phone's country in it, on the
  phone.
- `POST /api/auth/nonce`, which gives the single-use value a sign-in sends back, also gives
  Itinero's client identifier at Google. The sign-in screen draws Google's button with it.
- Its test suite proves `WEB:SCREENS-F2`, `WEB:SCREENS-F4`, `WEB:SCREENS-F5`, `WEB:SCREENS-F7` and
  `WEB:SCREENS-F10` by the verification each carries. It proves `WEB:SCREENS-F1`, `WEB:SCREENS-F8`
  and `WEB:SCREENS-F9` except the checks left to Milestone Web-1.5. Its tests run in Chromium,
  WebKit and Firefox, against the online side in Wrangler, Cloudflare's tool that runs it on a
  computer, with stand-ins for Google and for Resend, the service that sends invitations.
- The suite proves the checks of `WEB:SHELL-F5` that need a trip's copy and the screens. It deploys
  a new version whose online side refuses the version the device is running.
- The suite proves `BKG-F2`, `BKG-F3`, `BKG-F4` and `BKG-F6`, and the check of `BKG-F5` that a
  removed booking is gone from every traveller's bookings page. `BKG-NFR1`, `BKG:LIST-NFR2` and
  `WEB:SCREENS-NFR1` hold in each engine on the computer running the tests, and their checks on a
  phone are left to Milestone Web-1.5.

#### Milestone Web-1.3 — A trip's copy on a device

- `web/trip-store` is built in `@itinero/web`, as its specification gives it, with each trip's copy
  in IndexedDB, a live socket for each trip a window shows, and a BroadcastChannel between windows.
  The trip store starts `web/places` once it opens.
- Its test suite proves each requirement of `web/trip-store` by the verification it carries: on
  Node.js against a stand-in running `planner/trip-host`'s own logic, and in Chromium, WebKit and
  Firefox against the online side in Wrangler. A trip of 500 pages and 300 bookings is read in under
  10 milliseconds. The check of `WEB:STORE-NFR1` on a phone is left to Milestone Web-1.5.
- `PLN:ITINERARY-NFR1`, `PLN:PAGES-NFR1` and `ACC:PERMISSIONS-NFR1` hold on a copy read with no
  connection, in the same three engines, on devices set to two languages and two time zones, with
  the same results as on Node.js. The checks on a phone are left to Milestone Web-1.5.

#### Milestone Web-1.2 — Places

- The build of the places, `npm run build-places`, makes every country's towns from GeoNames and
  every airport from OurAirports, each airport in the time zone of the nearest town in its country.
  Its files, built from the data of 2026-11-16, are in `apps/web/places/`, and each build of the web
  app serves them beside its own files.
- `web/places` is built in `@itinero/web`, as its specification gives it. Each town in its files
  carries its population.
- Its test suite proves each requirement of `web/places` by the verification it carries, except the
  check of `WEB:PLACES-NFR1` on a phone. Its tests of fetching run in Chromium, WebKit and Firefox,
  with a stand-in for the trip store.

#### Milestone Web-1.1 — The shell

- `@itinero/web` is started, in `apps/web/`, with Preact and Vite, and is served by the Worker of
  the online side as its static files. Every path under `/api/` goes to the Worker, and every other
  path to the web app.
- `web/shell` is built in it, as its specification gives it, with a service worker written by hand,
  the web app's manifest and icons, and the time-zone rules: those each version carries, and the
  newest fetched.
- Its test suite proves each requirement of `web/shell` by the verification it carries, in
  Chromium, WebKit and Firefox, against a stand-in for the online side. It leaves the checks that
  need a phone, or the trip store and the screens, to later milestones.
- `SHR:TRIP-TIME-NFR1` holds with no connection in the same three engines, with the rules the shell
  keeps. The check on a phone is left to Milestone Web-1.5.
- The Worker's own module exports only its handlers.

### Phase 0 — Design

#### Milestone Web-0.2 — A trial on a real phone

- A trial app and a trial Worker, deployed to Cloudflare's free plan, signed a traveller in with
  Google, held one page in a Durable Object, Cloudflare's object with storage of its own that
  handles one request at a time, brought an iPhone's copy of the page up to date, and
  showed it with no connection. Nothing of the trial became `@itinero/web` or the online side.
- Google's button signs a traveller in from an iPhone's home screen as it does in Safari. It opens
  a second window, which gives back to Itinero the ID token, Google's signed statement of who signed
  in (`spec/web/screens.md` §4.1). The online side therefore needs no way of its own to send a
  traveller to Google's sign-in page and back.
- Adding Itinero to an iPhone's home screen carries Safari's session into it, so a traveller signed
  in in Safari need not sign in once more there (`spec/web/shell.md` §4.3).
- Itinero, added to an iPhone's home screen and brought up to date, opens and shows its page with
  no connection after the phone is restarted.
- A Durable Object on the free plan is not held to the 10 milliseconds of processor time a Worker
  is. It loaded the rules file in 6 to 23 milliseconds, and read 500 rows in 1 to 4
  (`spec/planner/trip-host.md` §4.7).
- Nothing the trial found changes a decision.

#### Milestone Web-0.1 — Reading and changing a trip

- The web app is registered.
- A trip can be read on a phone with no connection, and changed only with one (ADR-0004, a trip
  is read-only offline).
- The web app fetches, stores and loads the time-zone rules file that `shared/trip-time` uses
  (ADR-0008, trip-time carries its own copy of the time-zone rules).
- A trip's copy on a device is protected by the device's own lock, every device keeps one, and
  signing out deletes it (ADR-0017, a trip's copy on a device is protected by the device's own
  lock, and deleted when its traveller signs out).
- The web app has its requirements. A traveller uses Itinero in the browser of a phone or a
  computer, and adds it to a phone's home screen. A device with no connection shows every trip it
  holds, says when each was brought up to date, and offers no change. The home page finds the
  phone's country on the phone itself, and never sends it.
- The web app is built with Preact and Vite, and served by Itinero's own Worker (ADR-0018, the web
  app is built with Preact, and served by Itinero's own Worker).
- The web app is divided into three components: `web/shell`, `web/trip-store` and `web/screens`.
  Each has its requirements and its specification, and all three are built as one package,
  `@itinero/web`.
- A place's time zone is filled in from a list of places on the device: every airport, and the
  towns of each country the device's trips visit (ADR-0019, a place's time zone is filled in from a
  list of places, kept on the phone one country at a time). A fourth component, `web/places`,
  holds it, in the same package.

## Pending

### Phase 2 — Before a first trip

#### Milestone Web-2.13 — A traveller's insurance

**Waits on:** Milestone Access-2.2

- Keep each member's insurance in the trip's copy on the device, and show it on the members screen,
  with a form in the settings for the traveller's own. Prove its requirements in the three engines.
- This work moved here from Milestone Web-2.7 on 2026-11-30, so that the calendar and the templates
  need not wait on the access system's insurance. It moved to Milestone Web-2.11 on 2026-12-02, so
  that a trip's templates for its pages need not wait on it either, and to Milestone Web-2.13 on
  2026-12-06, so that bookings from the calendar and connecting Claude need not wait on it.
