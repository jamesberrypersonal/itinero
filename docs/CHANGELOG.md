# Changelog

What has been done, newest first. The live work list, `TODO.md`, numbers each piece of work still
owed, such as TODO-9. An entry that finishes one of those items names it, so a reader can find what
became of its number. `documentation-system.md` sets the rules.

## 2026-12-07 — TODO-62, TODO-63 and TODO-65, connecting Claude in the web app

*By:* James Berry, with Claude

The web app has the screen at `/connect`, where a traveller signs in and approves or refuses an
assistant asking to connect, seeing its name and where its access goes (`WEB:SCREENS-F37`). The
settings list each connected assistant, with when it was connected and last used, and disconnect
one after asking first (`WEB:SCREENS-F38`). A page at `/claude`, readable without signing in, says
how to add Itinero to Claude Code, what Claude may do, and what to watch for (`WEB:SCREENS-F39`).
The browser tests connect a client as Claude Code does, through the screen, and prove it lists the
tools and reads a trip with them. ADR-0032, Claude reaches a trip through Itinero's own MCP server,
signed in with OAuth, is accepted. This completes Milestone Web-2.12.

## 2026-12-07 — TODO-63, Claude's tools for a trip

*By:* James Berry, with Claude

A new component, `planner/tools`, has its requirements and specification. It is Itinero's MCP
server, which the Worker serves at `/mcp` with the MCP TypeScript SDK, pinned to 1.32.2, behind the
tokens of `access/connections`. Seventeen tools list the traveller's trips, read a trip, its pages,
its calendar and its bookings, and add and change pages, stretches, firm items and bookings, each
as a request the trip host already answers, checked as the traveller's own (`PLN:TOOLS-F1` to
`PLN:TOOLS-F4`, `PLN-F23`, ADR-0032). No tool reaches members, grants, accounts or checklists
(`PLN:TOOLS-F5`), and the released tools are held in the online side's suite (`PLN:TOOLS-NFR1`).
This completes Milestone Planner-3.7. The rest of TODO-63, proving that Claude Code reaches the
tools through the web app, follows in Milestone Web-2.12.

## 2026-12-07 — TODO-62, connecting an assistant, online

*By:* James Berry, with Claude

Itinero is an OAuth authorisation server, with Cloudflare's OAuth provider for Workers, pinned to
1.4.0, and its MCP server at `/mcp` the one resource it issues tokens for (ADR-0032). A new
component, `access/connections`, has its requirements and specification. An assistant such as
Claude Code registers, and connects once a signed-in traveller approves it, through the requests the
web app's screen at `/connect` makes (`ACC:CONNECTIONS-F1`, `ACC-F15`). Each request with its token
is made by its traveller's account (`ACC:CONNECTIONS-F2`). A traveller lists their connections, with
when each was made and last used, and ends any of them (`ACC:CONNECTIONS-F3`,
`ACC:CONNECTIONS-F4`). A connection unused for 30 days ends by itself (`ACC:CONNECTIONS-F5`). The
provider keeps its clients, grants and tokens in Workers KV, and the last use of each connection is
kept in D1. This completes Milestone Access-2.1. The rest of TODO-62, the screen and the list in the
settings, follows in Milestone Web-2.12.

## 2026-12-06 — TODO-59, TODO-60 and TODO-61, bookings from the calendar, and a booking's page

*By:* James Berry, with Claude

The booking form chooses the page a booking names, and a booking's card on the calendar shows the
page, or says it is not available (`WEB:SCREENS-F34`). The form for a new firm item offers This is
booked, which leads to the booking form of the matching kind, filled in with what was typed, and
saves a booking alone (`WEB:SCREENS-F35`). A firm item already on the calendar offers Make it a
booking, which replaces the item with a booking filled in from it, in one change the trip store
sends with `book` (`WEB:SCREENS-F36`, `PLN-F22`, `WEB:STORE-F4`). ADR-0031 is accepted, and this
completes Milestone Web-2.11.

## 2026-12-06 — TODO-61, a firm item made a booking, online

*By:* James Berry, with Claude

The trip host makes a firm item a booking in one change, which removes the item from the calendar
and adds the booking, checked as both and applied whole or refused whole (`PLN-F22`,
`PLN:HOST-F12`, ADR-0031). It needs edit access to the calendar, and the booking is checked as any
added booking is. A booking filled in from an older revision of the item is refused with the item as
it stands. This completes Milestone Planner-3.6. The rest of TODO-61, Make it a booking in the
firm item's form, follows in Milestone Web-2.11.

## 2026-12-02 — A trip's creator sets the text its pages start with

*By:* James Berry, with Claude

A trip's creator sets the text its pages start with, in the form for a new trip: one template for
the pages of its countries, and a page template for every other page, which they change later
beside the trip's dates. No other traveller changes either, an admin included, and every new page
starts with the trip's page template (`PLN-F21`, `PLN:HOST-F11`, `WEB:SCREENS-F33`). Itinero's own
templates open with a guide to writing research, and a country's page holds Travel and Transport,
General Info, Cultural Info, Notes and Emergency Info (`PLN:PAGES-F11`). Travellers keep no page
templates of their own, and the libraries' page templates are deleted, while checklist templates
are still shared. ADR-0030 is accepted, and supersedes ADR-0028 and ADR-0029. This completes
Milestone Planner-3.5 and Milestone Web-2.10.

## 2026-11-30 — TODO-50, templates shared with a traveller's trip-mates

*By:* James Berry, with Claude

A traveller shares any template of theirs, a checklist template or a page template, from its
screen, and stops sharing it when they choose, and the library marks each shared
(`WEB:SCREENS-F31`, `PLN-F20`). The library lists the templates trip-mates share, under each one's
name, to read and to copy into the traveller's own, with no way to change them, and starting a
checklist or a page offers them after the traveller's own (`WEB:SCREENS-F32`). The device keeps them
to read with no connection (`WEB:STORE-F10`). Issue 35 asked for it. ADR-0029 is accepted, and
supersedes ADR-0024. This completes Milestone Web-2.9.

## 2026-11-30 — TODO-57, a new page from a traveller's page template

*By:* James Berry, with Claude

The form for a new page starts from the usual headings, or from one of the traveller's page
templates, whose text replaces the form's. Any traveller who may see a page saves it as a template
of their own. The library lists page templates beneath checklist templates, each with its number of
headings, and each opens on a screen of its own to rename, rewrite or delete it. The requirements
for both were removed on 2026-12-02, with ADR-0030. The page templates are kept on the device, and read with no
connection. Issue 42 asked for it. ADR-0028 is accepted, and this completes Milestone Web-2.8.

## 2026-11-30 — TODO-50, templates shared with a traveller's trip-mates, online

*By:* James Berry, with Claude

A traveller shares any template of theirs, a checklist template or a page template, and stops
sharing it when they choose (`PLN-F20`, ADR-0029). The online side gives each traveller the
templates their trip-mates share, with each one's name and as each now stands, and copies one into
their own library on request, reading it itself only where it is shared with them
(`PLN:LIBRARY-F9` to `PLN:LIBRARY-F11`). A trip-mate who leaves the trip is given them no more, and
no one changes a template but its traveller. `ACC-F14` now keeps from others only the templates not
shared. This completes Milestone Planner-3.4. The rest of TODO-50, offering shared templates in the
web app, follows in Milestone Web-2.9.

## 2026-11-30 — TODO-57, page templates kept in each traveller's library

*By:* James Berry, with Claude

Each traveller's library holds page templates beside their checklist templates, each a title and
text held to a page's limits, which only they see and change (ADR-0028). The online side adds,
renames, rewrites, orders and deletes them, and catches each device up on them, listed apart from
checklist templates. `@itinero/pages` makes each template and applies each change to one. Their
requirements were removed on 2026-12-02, with ADR-0030. This completes Milestone Planner-3.3. The rest of
TODO-57, the form for a new page and the screen of templates, follows in Milestone Web-2.8.

## 2026-11-30 — TODO-58, a calendar hidden trip by trip

*By:* James Berry, with Claude

The settings list each trip the traveller is granted the calendar on, with a switch that shows or
hides it (`WEB:SCREENS-F28`). A hidden calendar leaves the trip's bar, and its address opens the home
page, while the home page and the sheet to print are unchanged. The choice is kept on the device,
works with no connection, and is forgotten on signing out. This completes Milestone Web-2.7.

## 2026-11-30 — TODO-55, the calendar's days coloured by country

*By:* James Berry, with Claude

Each country on a trip's calendar has a colour of its own, taken in the order its first stretch was
pencilled, so it is the same on every device (`WEB:SCREENS-F27`). Each day is tinted with the
colours of its countries, a day in two showing both side by side, on a computer and in a phone's
month alike. Each country's name stays beside its colour, and each stretch's dashed edge is drawn in
it. The colours and the text on them can be read in the light theme and the dark.

## 2026-11-30 — TODO-56, the calendar as a month on a phone

*By:* James Berry, with Claude

On a phone the calendar shows a month at a time, as a grid of weeks, seven days to a row, with
today marked. Each day's cell shows its date, a dashed line where a stretch covers it, and a mark
for each firm item and booking. A tap on a day shows its stretches, firm items and bookings below
the grid, where a traveller with edit access adds and changes them (`WEB:SCREENS-F26`). A computer
shows every day, one week to a row, as before.

## 2026-11-29 — TODO-53, travel advice for every trip

*By:* James Berry, with Claude

Travel advice has a screen of its own, reached from the list of trips and every trip's menu, the
same on every trip, and read with no connection (`WEB:SCREENS-F25`). James Berry wrote the advice:
what to do before going, at the border, in packing, in eating and drinking safely, and if a passport
is lost. This completes Milestone Web-2.6.

## 2026-11-29 — TODO-40, a sheet of the trip to print

*By:* James Berry, with Claude

Each traveller prints a sheet of their trip from its menu, for when their phone is lost, stolen or
flat (ADR-0027). It holds their bookings not yet over, with their references and seats, their days
where they are granted the calendar, the Emergency Info of each country page they may see, the
trip's members, and lines for the numbers Itinero does not hold (`WEB:SCREENS-F23`). It opens with
no connection, and prints with nothing of the screen around it (`WEB:SCREENS-F24`). This completes
Milestone Web-2.5.

## 2026-11-28 — TODO-45, a firm item's zone and address

*By:* James Berry, with Claude

A new firm item's zone starts as the zone of the stretch its day falls in, from the town or the
country the device holds, and the traveller may still choose another (`WEB:SCREENS-F22`, ADR-0025).
Issue 30 reported it. A firm item's form takes an address, which its card shows, opening Apple Maps
on an Apple device and Google Maps on any other (`WEB:SCREENS-F15`). This completes Milestone
Web-2.4.

## 2026-11-28 — TODO-49, a time that starts and ends says so

*By:* James Berry, with Claude

The choice once named Between is named Starts and ends, and shows its start and its end each under
a label of its own, saying the end may be on a later day (`WEB:SCREENS-F21`). A traveller adding a
two-day hike finds it at once. Issue 34 reported it. This completes Milestone Web-2.3.

## 2026-11-28 — TODO-47, a time field's clock is easy to see

*By:* James Berry, with Claude

Every field that takes a clock time shows a clock at its right, in the accent colour, and every
field shows its edge and its focus, each at a contrast of at least 3:1, in light and in dark
(`WEB:SCREENS-F20`). In Chromium the clock still opens its picker. Firefox keeps the clock it
draws itself. Issue 32 reported it.

## 2026-11-28 — TODO-46, a refused firm item says what is wrong beside the field at fault

*By:* James Berry, with Claude

A firm item's form is checked before it is sent, and says what is wrong beside each field at fault,
in the colour of an error and in a traveller's words, with the focus moved there
(`WEB:SCREENS-F19`). Add can always be pressed, and says what is missing. A time's zone is one the
rules name: typing part of a city or a region lists the zones holding it, and any other zone is
refused beside the field, naming one that would do. Issue 31 reported it.

## 2026-11-27 — TODO-44, the tree keeps open the branches a traveller opened

*By:* James Berry, with Claude

The tree of a trip's pages opens with each branch the traveller left open on that device, after
they leave the tree and after Itinero is closed (`WEB:SCREENS-F18`). Each trip keeps its own, and
signing out forgets them all, as it does the trips.

## 2026-11-27 — TODO-43, a page lists the pages beneath it, and those beside it

*By:* James Berry, with Claude

Under its text, a page lists the pages directly beneath it, in the tree's order, and then links to
the page before it and the page after it among its siblings (`WEB:SCREENS-F17`). A traveller goes
from one city to the next in one tap. A page the traveller may not see is neither listed nor
linked.

## 2026-11-27 — TODO-42, a page dropped in the tree goes before, after or beneath another

*By:* James Berry, with Claude

A page dragged in the tree goes before the page it is dropped on when let go on the top quarter of
its row, after it on the bottom quarter, and beneath it in the middle (`WEB:SCREENS-F16`). A line
or a highlight shows where it would go while it is held. The form of a new page now starts with the
headings `@itinero/pages` gives (`WEB:SCREENS-F14`), which completes Milestone Web-2.2.

## 2026-11-27 — TODO-48, a firm item may hold an address

*By:* James Berry, with Claude

A firm item, travel or not, may hold an address of one line, such as the trailhead of a hike or
the restaurant of a dinner (ADR-0025, a firm item may hold an address). The itinerary keeps it as
written, and never looks it up (`PLN:ITINERARY-F12`). The calendar shows it on the item's card, and
a tap opens the device's maps app (`WEB:SCREENS-F15`), once Milestone Web-2.4 builds it. A firm
item that is not travel takes its time zone from the stretch the day falls in, which TODO-45 builds.
The web app and the online side now read and send records at `API` 2, so an older version updates
before it meets an address.

## 2026-11-27 — TODO-52, a new page starts with the headings a traveller researches under

*By:* James Berry, with Claude

Every new page starts with the headings General Info, Getting Around, Things to Do, Places to See,
Food to Eat, with Dishes to Try and Where to Eat beneath it, and Nightlife (`PLN:PAGES-F11`). A new
trip's country pages hold Emergency Info too, last, for the embassy's contacts and the local
emergency numbers. The headings are ordinary text, which a traveller rewrites or deletes.
`@itinero/pages` gives the text, and starts each country page with it. The form for a new page
offers it (`WEB:SCREENS-F14`), once Milestone Web-2.2 builds the form.

## 2026-11-27 — TODO-41, the web app's browser tests pass every run

*By:* James Berry, with Claude

The browser tests of `test-packages` wait on the state each screen depends on, rather than on a
screen that may not hold it yet. A new traveller's name is sent with Enter from its field, since
Firefox now and then loses the first press on a new page. A checklist's tick is awaited on its item,
which shows it once the trip holds it. The settings' name field is changed only once it holds the
name read. A new traveller's library is caught up before a test presses its screen. Itinero opened
at the trip last opened is shown to draw no list first, rather than to draw the home page once. The
timing test of `WEB:SHELL-NFR1` runs alone, once every other browser test has passed.

## 2026-11-23 — TODO-39, a trip's checklists start from templates

*By:* James Berry, with Claude

A traveller keeps checklist templates of their own, in a library outside any trip, and starts a
trip's checklists from them (ADR-0024, a traveller's checklists are their own). A checklist on a
trip is its traveller's alone, which no other traveller sees, an admin included, and its items are
ticked by that traveller. A copy stands apart from its template, a delete is for good, and a
traveller who leaves a trip finds their checklists there if they rejoin. The design is written in
the requirements and specifications of two new components, `planner/checklists` and
`planner/library`, and of `planner/trip-host`, `access`, `web/trip-store` and `web/screens`.
Building it is Milestone Planner-2.2 and Milestone Web-1.6.

## 2026-11-19 — TODO-19, a new version waiting says so

*By:* James Berry, with Claude

While a new version of Itinero waits for every window to close, every screen shows a quiet notice
that says so (`WEB:SHELL-F6`). It says the new version opens once every window of Itinero is
closed, and offers Update now, which reloads every window into it, and Later, which puts the notice
away until the window reloads. It never takes the focus, and gives way to the notice of a version
too old.

## 2026-11-17 — TODO-18, a privacy policy is published

*By:* James Berry, with Claude
*Commits:* 8869b0c

Itinero serves a privacy policy at `https://useitinero.ca/privacy`, a static page of the web app
that needs no sign-in. It says what Itinero holds, where it is held, who sees it and how long it is
kept, and gives `privacy@useitinero.ca` as its contact, which Cloudflare forwards. With it and the
homepage, Itinero is published at Google, so any Google account can sign in, not only its test
users.

## 2026-11-16 — TODO-17, trip-time reads back a stored window in any order

*By:* James Berry, with Claude

trip-time's `parse` reads back every window `toText` wrote, under any later rules. Later rules
could put a stored window out of order, when they skip the hour both its ends fall in, or when its
end loses its mark as the second occurrence of a repeated time. `parse` refused such a window with
`window-order`. It now reads a window in any order, and one whose end is not after its start covers
only its start. `create` still refuses a window out of order.

## 2026-11-14 — TODO-5, a place's time zone is filled in from the place

*By:* James Berry, with Claude

The web app fills in a place's time zone when a traveller enters an airport's code or a town's name
(ADR-0019, a place's time zone is filled in from a list of places, kept on the phone one country at
a time). A device holds every airport, and the towns of 1,000 people or more of each country its
trips visit, fetched in the background after sign-in and read with no connection. The towns come
from GeoNames, and the airports from OurAirports. The traveller can still choose another zone.
`web/places` holds the list.

## 2026-11-14 — TODO-12, Itinero's online side runs on Cloudflare

*By:* James Berry, with Claude

Itinero's online side runs on Cloudflare's free plan, and travellers sign in with Google alone
(ADR-0015, Itinero's online side runs on Cloudflare's free plan, and travellers sign in with Google
alone). Requests are served by a Cloudflare Worker. Each trip is held in a Durable Object of its
own, which applies its changes one at a time. Accounts and membership are held in a D1 database,
and invitations are sent through Resend. Apple's sign-in was dropped, because offering it on a
website costs $99 a year. Itinero's only running cost is its domain name.

## 2026-11-14 — TODO-10, a trip opens on a home page for each traveller

*By:* James Berry, with Claude

A trip opens on a home page for each traveller (ADR-0014, a trip opens on a home page for each
traveller). A trip has its own first and last dates, and each traveller sets their own within them.
Before their dates, the home page counts the days left. During them, it says which day of their
trip it is. It lists the traveller's bookings for today and the next ones, and links to the page
for the country the phone is in. The phone works out its country itself, and its location never
leaves it. A trip's bookings have a page of their own, and its calendar is seen only by the
travellers an admin chooses (ADR-0013, which supersedes ADR-0010).

## 2026-11-14 — TODO-3, access to a page passes down the tree

*By:* James Berry, with Claude

Access to a page passes down to the pages beneath it (ADR-0012, access to a page passes down to the
pages beneath it). An admin gives each traveller view or edit access to the trip, and it passes to
every page, including pages added later. An admin can change a traveller's access for a branch. A
traveller who may see a page may see every page above it. A new page takes its parent's access,
and a moved page takes its new place's, once the traveller moving it confirms any move that lets
more travellers see it.

## 2026-11-14 — TODO-9, the style guide's final pass from a Claude skill

*By:* James Berry, with Claude

The project skill `final-pass`, in `.claude/skills/final-pass/SKILL.md`, runs the final pass over
the documents a branch changes. The final pass is the list of checks at the end of `style.md` that
every document gets before it is committed. An author starts the skill by typing `/final-pass` in
Claude Code. The skill runs the first three checks itself. It gives the fourth, reading each
document as a newcomer would, to a fresh subagent. That subagent reads only the document and the
documents it declares it assumes. Whoever wrote the documents has seen the work, and cannot read
them as a newcomer. The skill then applies its fixes, and rewraps at 100 columns only the paragraphs
it changed. Last, it runs the documentation checker, `just check-docs`, and the test suites,
`just test-docs`. It asks before it edits a decision record that has been accepted, because an
accepted record is never changed.

## 2026-11-14 — TODO-2, a trip's pages form a tree

*By:* James Berry, with Claude

A trip's pages form a tree, nested to any depth, and any page can link to any other, across
branches (ADR-0011, a trip's pages form a tree, with links between any two). A page holds Markdown
text, with no structure imposed. A traveller creating a trip chooses its countries, and each gets a
page. A stretch or a firm item on the trip's calendar can link to a page. Deleting a page moves it,
with the pages under it, to the trip's graveyard, once the traveller confirms. Each traveller sees
the graveyard as a list of the deleted pages they could see, and only an admin reads or restores a
page in it.

## 2026-11-12 — TODO-8, the documents of a registered component from one command

*By:* James Berry, with Claude

doc-scaffold, the program that starts new documents as skeletons, has a new command,
`just new-docs <system> <slug>`. It starts the documents of a component that was registered in
`components.md` before anyone wrote them. `planner/itinerary` is one, with the system `planner` and
the slug `itinerary`. The command writes whichever of the requirements and the specification is
missing, with their index rows, and takes the prefix and description from the registry. Where it
writes the specification, it also links the component's slug in the registry to it. That is the one
existing line doc-scaffold changes. Every other edit it makes only adds lines.

A new specification from either `just new-docs` or `just new-component` now cites each accepted
decision record whose Consequences section names that specification. The checker requires that
citation, so a new specification adds nothing to the checker's report.

## 2026-11-11 — TODO-1, a new component's documents from one command

*By:* James Berry, with Claude

The scaffolder doc-scaffold starts a new component with `just new-component`. It writes the
component's requirements and specification as skeletons. It also adds the component's rows to the
registry, to the tags of the live work list and to every index. It starts a system with
`just new-system`, a decision record with `just new-decision`, and a guide with `just new-guide`.
What it writes passes the checker, and it marks each part the author still writes with "To be
written". It is a component of its own, `shared/doc-scaffold`. It is built as the checker doc-check
is, in Rust with no third-party packages, and run through `just`. Decision record ADR-0006 records
why the skeletons come from a program of their own, rather than from the checker.
