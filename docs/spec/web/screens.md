# The screens

**Assumes** [screens.md](../../requirements/web/screens.md) — what the screens promise, and the parts of a trip they show.

## 1. Purpose

The screens are the part of the web app a traveller sees and uses. They draw each trip's copy, which
`web/trip-store` gives, with Preact, and turn each thing a traveller does into a change for the
trip's packages, sent through the trip store. They also find the country the phone is in, on the
phone itself.

## 2. Scope

The screens cover signing in and out, the list of trips, creating a trip, a trip's home page, its
calendar, its bookings, its pages and graveyard, the traveller's checklists and their library of
templates, its members and their access, the sheet of a trip to print, the travel advice, the
traveller's choice of clock and date order, finding the phone's country, approving and ending a
connection to an assistant, and the page of instructions for using Itinero with Claude.

Three things act on them:

- **A traveller**, through the screens of §3.1.
- **`web/trip-store`** gives each trip's copy, and tells the screens when it changes or the device
  goes offline.
- **`web/shell`** says when Itinero is ready offline, when a new version waits or is required, and
  when to suggest adding Itinero to an iPhone's home screen.

Deliberately absent:

- keeping or catching up a copy, or sending a request, which `web/trip-store` does. The only
  requests the screens send themselves are those of signing in, of choosing a name, and of
  connecting an assistant (§4.1, §4.8, §4.13)
- deciding what a traveller may do. The screens ask `access/permissions` only to choose what to
  offer, and the copy held online decides
- the rules of each part of a trip, which the planner's, the access system's and the bookings
  system's packages hold
- finding the city the phone is in

The screens are written in TypeScript with Preact, built with Vite as part of `@itinero/web`
(ADR-0018, the web app is built with Preact, and served by Itinero's own Worker). A trip's home page
follows each traveller's own dates, and finds the country on the phone (ADR-0014, a trip opens on a
home page for each traveller). The calendar is shown only to a traveller an admin grants it, and
bookings have a page of their own (ADR-0013, a trip's bookings have a page of their own, and its
calendar is seen only by the travellers an admin chooses). A traveller's checklists, and their
templates, are their own, and have screens of their own apart from the pages (ADR-0024, a
traveller's checklists are their own). Each traveller prints a sheet of their own trip (ADR-0027, a
trip's sheet to print holds each traveller's bookings, plan and emergency details).

## 3. Interface

### 3.1 User interface

Each screen has an address in the web app, so a traveller can return to it, and a link can name it:

| Address | Screen |
|---|---|
| `/sign-in` | Signing in with Google (§4.1) |
| `/` | The list of trips, and a new trip. Opening Itinero there opens the trip last opened (§4.2) |
| `/trips/{trip}` | The trip's home page (§4.3) |
| `/trips/{trip}/calendar` | The calendar, for a traveller granted it (§4.4) |
| `/trips/{trip}/bookings` and `/trips/{trip}/bookings/{booking}` | The bookings page, and one booking (§4.5) |
| `/trips/{trip}/bookings/new` | Adding a booking, or, with `?firm={item}`, making a firm item on the calendar a booking (§4.5) |
| `/trips/{trip}/pages` and `/trips/{trip}/pages/{page}` | The tree of pages, and one page (§4.6) |
| `/trips/{trip}/search` | Searching the pages (§4.6) |
| `/trips/{trip}/graveyard` | The deleted pages the traveller could see (§4.6) |
| `/trips/{trip}/checklists` and `/trips/{trip}/checklists/{checklist}` | The traveller's checklists on the trip, and one checklist (§4.10) |
| `/trips/{trip}/members` | The members, and for an admin their access and the invitations (§4.7) |
| `/trips/{trip}/sheet` | The traveller's sheet of the trip, to print (§4.11) |
| `/library` and `/library/{template}` | The traveller's library of templates, and one template (§4.10) |
| `/advice` | The travel advice, the same on every trip (§4.12) |
| `/settings` | The traveller's name, the clock and date order, the calendars shown on the device, the assistants connected, and signing out (§4.8, §4.13) |
| `/connect` | Approving or refusing an assistant asking to connect, opened by the assistant (§4.13) |
| `/claude` | Using Itinero with Claude, readable without signing in (§4.14) |
| `/name` | Choosing a name, at the first sign-in (§4.1) |
| `/invitations/{invitation}` | Accepting an invitation, from its email (§4.7) |

Every screen of a trip has a bar along its foot on a phone, and down its side on a computer, linking
to the home page, the calendar where the traveller is granted it and has not hidden it, the
bookings, the pages, the checklists and the members. On a phone each entry is an icon above a label of one short word, so
that six fit a screen 360 pixels wide. Each screen also has a menu, holding the settings, the
library, the travel advice, the list of trips and signing out, and, on a screen of a trip, the sheet
to print. A screen
wider than 720 pixels lays itself out for a computer.

### 3.2 Application interface

None. Every request but those of signing in, choosing a name and connecting an assistant goes
through `web/trip-store` (§3.4).

### 3.3 Programming interface

None. The screens are the top of the web app, and nothing calls them.

### 3.4 Systems this drives

- **`web/trip-store`**, through its functions in `spec/web/trip-store.md` §3.3.
- **`access/accounts`**, for signing in, with `POST /api/auth/nonce` and `POST /api/auth/sign-in`,
  and for choosing a name, with `PUT /api/auth/name`, as `spec/access/accounts.md` gives.
- **`access/connections`**, for an assistant asking to connect, with `POST /api/connections/ask`,
  `POST /api/connections` and `POST /api/connections/refuse`, and for the traveller's connections,
  with `GET /api/connections` and `DELETE /api/connections/{connection}`, as
  `spec/access/connections.md` §3.2 gives.
- **Google Identity Services**, Google's script that draws the Sign in with Google button and gives
  the web app an ID token: a signed statement from Google of who signed in, which
  `access/accounts` checks. Google's own documentation for Sign in with Google gives the detail.
- **The Geolocation API**, the browser's `navigator.geolocation`, which gives the device's position
  once the traveller allows it, with or without a connection where the device has its own fix.

## 4. Behaviour

Behaviour crossing every screen:

- **Offline.** While `web/trip-store`'s `isOnline()` is false, every screen of a trip shows a bar
  saying it is offline, and when the copy was last caught up, from `caughtUp`. Every control that
  changes the trip is left out, not greyed (`WEB:SCREENS-F1`).
- **A version too old.** While `web/shell`'s `updateRequired` is true, every screen shows a bar in
  place of the offline one. It says Itinero needs a new version before it can reach the
  traveller's trips, and that they should copy any text they are writing somewhere safe first. Its
  button, Update now, calls the shell's `applyUpdate`, and shows once `updateWaiting` is true. Every
  control that changes a trip is left out, as offline, except the editor a traveller already has
  open, which keeps its text until the traveller updates. Updating reloads every window, which the
  bar says (`WEB:SHELL-F5`).
- **A version waiting.** While `web/shell`'s `updateWaiting` is true and `updateRequired` is false,
  every screen shows the shell's quiet notice of a new version waiting at its top, above the
  offline bar. It leaves every control as it is (`WEB:SHELL-F6`, `spec/web/shell.md` §4.8).
- **What to offer.** A control that changes something is shown only where `access/permissions`'
  `authorise` allows it. A checklist or a template is the traveller's own, so every control that
  changes one is shown whenever the device is online, whatever the traveller's access. It is asked of the copy's grants, its pages and `you`, the traveller's own
  roles and grant (`spec/web/trip-store.md` §3.3). Where the copy held online still refuses a
  change, the screen shows the refusal's message.
- **Revisions.** A page, a firm item and a booking each carry a `revision`, which each change to it
  raises. A form keeps the revision it was opened from, and sends it with its change. The copy held
  online refuses a change made from an older revision with `stale`, giving the item as it now
  stands and its revision.
- **Times.** Every time is written with trip-time's `format`, and every duration with
  `formatDuration`, in the traveller's style: their choice of clock and date order, in §4.8
  (`WEB:SCREENS-F7`).
- **Asking first.** A delete or a removal, of a checklist and a template included, opens a dialog, drawn by the web app rather than the
  browser's own, saying what will go, with Cancel as its first choice (`WEB:SCREENS-F8`).

### 4.1 Signing in and out

*Invoked from:* opening Itinero with no account, a trip's menu, and `/settings`.

The sign-in screen first asks `POST /api/auth/nonce`, which gives a nonce and Itinero's client
identifier at Google. It loads Google Identity Services, and draws its button with that identifier.
The button opens Google's sign-in in a second window and gives the ID token back to the screen. It
does so from an iPhone's home screen as well as in Safari, as Milestone Web-0.2's trial showed. On a
computer, where the screen is wider than 720 pixels and the device also has no touch screen, so that
a tablet held sideways is not counted, it says that the trips it opens stay on the computer until
the traveller signs out (`WEB:SCREENS-F9`). A sign-in asks `POST /api/auth/nonce`, gives the nonce
to Google, and sends the ID token with `POST /api/auth/sign-in`. On success it calls the trip
store's `signedIn`. Where the sign-in gives `named` as false, it opens `/name` first. Otherwise it
opens the screen the traveller came for, such as an invitation, or the list of trips.

`/name` asks for the name other travellers will see, filled with the `name` the sign-in gave, and
sends it with `PUT /api/auth/name`. Until it is saved, the name the sign-in gave is kept in
`localStorage` as `itinero-name-owed`. While it is kept, the screens open `/name` before any other
screen, starting from that name. Saving the name, or signing out, deletes it. A `bad-name` refusal
shows its message beside the box. Once the name is set, the screen the traveller came for opens, so
an invitation is accepted only after its new member has chosen their name (`WEB:SCREENS-F10`,
`ACC-F13`). `/name` offers no way to any other screen until the name is saved. A traveller who
closes Itinero there keeps `named` false, and is asked again the next time Itinero opens.

Signing out calls the trip store's `signOut`, which deletes every trip, and opens the sign-in
screen.

### 4.2 The list of trips

*Invoked from:* `/`, and from signing in.

Itinero opened at `/`, as the home screen's icon opens it, opens the home page of the trip the trip
store's `open` gives as `last` in its place, replacing the address in the browser's history, and
draws no list first. With no `last`, the list shows. Every screen of a trip calls the trip store's
`opened` once it holds the trip's copy. The list's links within Itinero, such as All trips in a
trip's menu, still open the list (`WEB-NFR1`).

The list shows each trip of the trip store's `trips`, with its name and dates, newest first, and
links to the library and the travel advice (§4.12). While
`web/shell`'s `suggestInstall` is true, it shows the notice that says how to add Itinero to the home
screen.

A new trip asks for its name, its first and last dates, and its countries, chosen from the
itinerary's `countries()` by typing part of a name (`PLN-F10`). Below them, Page templates opens
two plain text boxes, each in the editor's type: Each country's page starts with, holding the
pages' `startingText("country")`, and Every other page starts with, holding `startingText("page")`
(`WEB:SCREENS-F33`). The traveller creating the trip is its creator, so the form offers both to
whoever fills it in. It calls the trip store's `create`, which catches up and lists the new trip.
`create` is given, as `templates`, only the text of each box the traveller changed: a box left as
it opened is sent as nothing, so the trip starts with Itinero's text, and holds no page template
(ADR-0030, a trip's creator sets the text its pages start with).

### 4.3 The home page

*Invoked from:* opening a trip.

The home page shows (`WEB:SCREENS-F2`):

- **the traveller's day.** Today is the device's own date, read from its clock and time zone.
  Against the traveller's own dates, from the copy's `mine`, it says `3 days to go`, `Day 4 of 8`,
  or `Your trip is over`
- **their bookings.** Of the bookings naming the traveller, those of the bookings package's `onDate`
  for today, then the first three of its `notOver` whose `first` is after today. `notOver` takes the
  moment now, from the device's clock, made as `spec/bookings/list.md` §4.4 gives
- **their country**, once found, as below

The country is found only when the traveller taps Find the country I'm in. The screen then asks
`navigator.geolocation.getCurrentPosition`, with a position up to ten minutes old allowed, and the
phone's coarse position enough. It finds the country holding the position in the map of country
borders (§5.1), and links to the pages' `countryPage` for it, where the copy holds it. Once the
traveller has allowed the position, the screen finds the country each time the home page opens. That
the traveller allowed it is kept in the browser's `localStorage` as `itinero-find-country`. The
position and the country are held only in the page's memory, and never stored or sent (`WEB-F6`).

Before the first of the traveller's own dates, from the copy's `mine`, the home page also lists
their checklists not yet done: each of the copy's `checklists` whose `progress` gives `ticked` less
than `of`, in their order, each with its count, such as `2 of 5`, and each opening that checklist
(`WEB:SCREENS-F13`). A checklist with no items is not listed. From the traveller's first date on,
the home page lists no checklist.

A traveller sets their own dates from the home page, within the trip's, as a `traveller-dates`
change, and the trip's creator changes the trip's dates there, as a `trip-dates` change. A refusal
naming the travellers whose dates would fall outside shows each of them (`PLN-F14`).

Below the dates, the home page shows the trip's creator a group, New pages, saying whether a new
page starts with Your template, where the copy holds `pageTemplate`, or Itinero's template
(`WEB:SCREENS-F33`). No other traveller is shown the group. While the device is online, Change the
page template opens a plain text box holding the copy's `pageTemplate`, or `startingText("page")`.
Save the page template calls the trip store's `setPageTemplate` with the box's text, and says it is
saved and that pages already made are unchanged. Use Itinero's template puts `startingText("page")`
in the box, to be saved the same way, and Cancel closes it.

A position in no country and not near one, such as far out at sea, shows no country (§5.1). A
country the trip has no page for, or a page hidden from the traveller, shows the country's name
without a link.

The sign-in screen, the list of trips and the settings each end with a line holding the shell's
notice that Itinero is ready offline, its version and the release of its time-zone rules. The
sign-in screen and the list of trips show the shell's notice for an iPhone, so that a traveller
adds Itinero to the home screen before signing in.

### 4.4 The calendar

*Invoked from:* the calendar in a trip's bar, shown only where the copy holds a calendar.

The calendar lists the trip's days from its first date to its last, or across the itinerary's
`extent` where the trip has no dates (`WEB:SCREENS-F3`). A computer, wider than 720 pixels, shows
every day, one week to a row. A phone shows a month at a time, as below. Each day shows:

- the countries of the itinerary's `layout` for the day, each name beside its country's colour
- each stretch covering it, as a band drawn with a dashed edge in its country's colour, which marks
  it pencilled
- its firm items and its bookings, as solid cards, in one order. The day's firm items whose `when` is
  a `day` come first, as `layout` gives them. Every other firm item and every booking follow, sorted
  together by trip-time's `sort` on the firm item's `when` and the booking's `starts`. A booking
  shows on every date from its extent's `first` to its `last` (`PLN-F5`)

A stretch or a firm item that names a page links to it. The link shows the page deleted where the
copy's `graveyard` lists it, and not available where the page is otherwise not in the copy's tree,
being hidden, absent, or deleted beneath another page (`PLN-F11`, `ACC-F8`). A
traveller with edit access to the calendar drags a stretch's ends to resize it, or taps its pencil
to change its place or dates, and adds a stretch or a firm item from a day (`PLN-F1`, `PLN-F3`,
`PLN-F4`). A firm item of travel asks how it goes, and for each end its place and its time, with the
zone filled in as §4.5 gives. The calendar shows when it leaves and arrives, and its duration, the
itinerary's `travelDuration`, as trip-time's `formatDuration` writes it. A firm item's form sends a `change-firm` with the revision it
was opened from. A `stale` refusal shows the item as it now stands, from `details.item`, beside the
traveller's own, to start again from (`PLN:ITINERARY-F11`). A traveller with no calendar in their
copy has no calendar in their bar, and its address opens the home page. Nor does a traveller who
hid the trip's calendar on the device (§4.8, `WEB:SCREENS-F28`).

On a phone, the calendar shows one month as a grid of weeks, seven days to a row, Monday first,
with a button each for the month before and the month after, among the months the trip's days fall
in (`WEB:SCREENS-F26`). Every date of the month has a cell, so the month keeps its shape, but only
a day the calendar lists is a button. A day's cell holds its date, a line with a dashed edge where a
stretch covers it, and a solid mark for each firm item and booking, up to three, then a plus. A
booking's mark is in the accent colour. Each cell's label names its day, its countries and how many
items it holds, for a screen reader. The chosen day is drawn below the grid, as a computer draws each
day, with its stretches' handles, its pencils and its button to add. A stretch's end dragged from it
onto a cell moves the stretch's end to that day.

The calendar opens at today, from the device's clock, where it lists today, and otherwise at its
first day. Another month opens at today where it holds today, and otherwise at the first of its days
the calendar lists. The layout follows the window's width as it changes.

Each country has a colour of its own, from eight, taken in the order of the itinerary's
`stretches`, which is the order each country's first stretch was pencilled in (`WEB:SCREENS-F27`).
A ninth country takes the first colour again. Every copy of the calendar holds its stretches in the
same order, so every device gives a country the same colour. Removing the first stretch of a country
pencilled early can change the colours of those pencilled after it. A day, on a computer and on a
phone alike, and a day's cell on a phone, are tinted with a mix of their countries' colours and the
surface, 20% of the colour in the light theme and 18% in the dark. A day in several countries is
split into a band of each, side by side, from left to right in the order of `layout`'s countries.
Each colour has a value for each theme, and stands at least 3:1 against the surface and against its
own tint, and the text and the accent colour at least 4.5:1 against each tint (WCAG 2.2). The names
of a day's countries are written in the text's colour, not the secondary colour, which falls below
4.5:1 on a tint.

A firm item's form is checked before it is sent, and each problem is shown beside its field, in the
colour of an error, in words a traveller would use, rather than as trip-time or the itinerary words
a refusal (`WEB:SCREENS-F19`). Each control at fault is marked `aria-invalid`, and names the words
beside it with `aria-describedby`. Each time the form is refused, the focus moves to the first
control at fault, which brings it into view. Add can always be pressed: the form is sent with
`novalidate`, so the browser's own checks never stand in for these. The checks, in the order they
are made:

- the item needs a title, and a day where it is all day
- travel needs the country of each end
- each time needs its date, its clock time where its precision holds one, and the end of a window
- each time's zone must be one of `web/shell`'s `zoneNames`, in any case, and is sent as the rules
  name it. A zone they do not name is refused beside the zone, naming the first zone that holds
  what was typed, or America/Santiago where none does
- each time is then made with trip-time's `create`, and its refusal is put beside the date, for
  `invalid-date` and `out-of-range`, the time, for `invalid-time` and `skipped-time`, or the end,
  for `window-order`

A field's problem goes once the traveller changes that field. Of the refusals of the copy held
online, `travel-order` is put beside the arrival's time, or its day where the item is all day,
`stale` is shown as above, and any other is shown below the form, as its message.

A new firm item's zone, travel or not, starts as the zone of the stretches its day falls in
(`WEB:SCREENS-F22`, ADR-0025). The form takes the day's stretches from the itinerary's `layout`, in
the day's order, and asks `web/places`' `zoneOf` of each place in turn, until one gives a zone
(`spec/web/places.md` §4.7). Where none does, the zone starts empty. Whenever the item's date
changes, the zone is found again, and replaces the zone shown only where it is empty or still the
one filled in. A town chosen for travel's start replaces it in the same way. A firm item being
changed keeps its zone.

A firm item's form, travel or not, has a field for its address, of one line, at most 200
characters, which a line end cannot be typed into (`WEB:SCREENS-F15`). An empty field sends the
item with no `address`, and the itinerary keeps an address as typed (`PLN:ITINERARY-F12`). A firm
item's card shows its address below its title, as a link that opens in a new tab, with no referrer.
The link searches for the address as written, put in the address of the link with
`encodeURIComponent`:

- on an Apple device, one whose `navigator.userAgent` names an iPhone, an iPad or a Mac, it is
  `https://maps.apple.com/?q=` and the address, which the system opens in Apple Maps
- on any other device it is `https://www.google.com/maps/search/?api=1&query=` and the address,
  which Android opens in Google Maps, and a computer in the browser

The address is sent to the maps app only when the traveller taps it (ADR-0025, a firm item may hold
an address). With no connection the card still shows the address, and a long press selects it.

A booking's card opens the booking, and shows beneath it the page the booking names, as a link
drawn as a stretch's or a firm item's is: Page deleted for a page in the graveyard, and Page not
available, with no title, for a page the traveller may not see (`WEB:SCREENS-F34`, `ACC-F8`). The
choice of a page, in the forms of a stretch, a firm item and a booking, lists the pages of the
copy's tree, by title, with No page first. A page the item names that the list does not hold is
kept, as the choice Not available, so that saving leaves it named.

A firm item becomes a booking from its form, in either of two ways (ADR-0031, a firm item that is
booked becomes a booking):

- **A new item.** The form for a new firm item has a box, This is booked. Where it is ticked, Add it
  reads Continue to the booking, and the form is checked as for any firm item. It then sends
  nothing, and opens `/trips/{trip}/bookings/new` with the item it would have added kept in the
  browser's history, as the address's state, so that a reload keeps it (`WEB:SCREENS-F35`).
- **An item on the calendar.** The form of a firm item being changed has a button, Make it a
  booking, which opens `/trips/{trip}/bookings/new?firm=` and the item's identifier
  (`WEB:SCREENS-F36`). The form is offered only to a traveller who may change the calendar, as every
  form of the calendar is.

### 4.5 The bookings

*Invoked from:* the bookings in a trip's bar, and a booking on the home page or the calendar.

The bookings page lists the copy's bookings, which are those naming the traveller, or every booking
for an admin, in the order of the bookings' `order`, under the date of
each one's `first`, with its `last` where they differ (`BKG-F3`). It scrolls on opening to the
first booking of `notOver`. Each booking shows its `label`, its times, and its travellers.

A booking's own screen shows every detail, among them a reference, a link to the provider's page and
a page of the trip, where it has them. A flight shows each leg with `legDurations`, and each
connection with `connections`, and a journey its `journeyDuration` (`BKG:FLIGHT-F3`). Its
reference is a button that copies it with the browser's `navigator.clipboard`. Its link opens in a
new tab, and its page opens as §4.6 gives (`WEB:SCREENS-F4`). A page the traveller may not see, or
one in the graveyard, is shown as Not available, without its title (`ACC-F8`).

Adding a booking asks first for its kind, then shows that kind's form (`BKG-F1`). The booking names,
to start, only the traveller adding it. They choose any others from the copy's members. A time asks
for its precision, its date, its clock times and its time zone. The precisions are named At a time,
At about, In the, Starts and ends, On the date and Time to be decided, for trip-time's `exact`,
`approx`, `part`, `window`, `date` and `tbd`. A firm item's time offers the first four. Starts and
ends shows its start's date and time under the label Starts, and its end's under Ends, with the
end's date starting as the start's, and says the end may be on a later day (`WEB:SCREENS-F21`). The zone is filled in from
`web/places`, the component that knows the time zone of each airport and town the device holds: from
an airport's code for a flight, and from the town typed for a journey's ends, a stay or an activity,
which `towns` suggests as the traveller types. The traveller can choose another zone from
trip-time's zones, and does so for a place `web/places` does not hold (`WEB-F9`). Typing part of a
city or a region, in any case and with spaces for underscores, lists at most six of `web/shell`'s
`zoneNames` holding every word typed: first those whose city, after the last slash, starts with
what was typed, then the rest, in byte order. The list is the web app's own, not the browser's,
which offers nothing as a traveller types on an iPhone, and the arrow keys and Enter choose from it
(`WEB:SCREENS-F19`).

Every field that takes a clock time draws a clock at its right, 20 pixels wide, in the accent
colour (`WEB:SCREENS-F20`). In Chromium, the browser's own clock is laid over it, unseen, so a tap
on the clock opens Chromium's picker, and a date's calendar is drawn in the accent colour too.
WebKit draws no clock, and on an iPhone the whole field opens the picker. Firefox draws a clock of
its own that no style reaches, so the screens draw none there, which a style kept to Firefox, by
`@supports (-moz-appearance: none)`, decides. Every field's edge is a line of 1 pixel in
`--field-edge`, `#7c7c80` in light and `#76767c` in dark, at least 3:1 against the surface and the
page. A field with the focus, however it took it, shows a ring of 2 pixels in the accent colour,
and Safari's dates and times start at the left of their field rather than its middle. A firm item's times on the calendar are filled in in the same way. The form sends
an `add`, or a `change` with the revision the screen was opened from, as the bookings'
`changeToText` writes it. A `stale` refusal shows the booking as it now stands, from
`details.booking`, beside the traveller's own, to start again from (`BKG-F5`).

The form's details end with the page the booking names, chosen as §4.4 gives, and sent as the
booking's `page` (`WEB:SCREENS-F34`, `BKG-F4`).

*A booking from a firm item.* The form opens filled in from a firm item where its address names one
with `?firm=`, or the history's state holds one (§4.4). The item named by the address is read from
the copy's calendar as the form opens. Where the calendar no longer holds it, the form shows Item
not available instead. The form opens on the kind the item matches, and holds the item's details
that kind has a field for. It names only the traveller making it (`WEB:SCREENS-F35`,
`WEB:SCREENS-F36`):

| The item | Opens as | Filled in |
|---|---|---|
| Travel by plane | A flight, of one leg | Each end's town, or its country where it names none, beside the empty airport code, and its times, as exact times |
| Travel by train, bus, ferry or car | A journey | How it goes, each end's town or country, and its times |
| Anything else | An activity, which a choice, Book it as, changes to a stay | For an activity, its title, its address as where it is, and its time. For a stay, its title as the name, its address, and its time as the check-in |

Every kind also takes the item's page. A time held to a day becomes On the date, on that date. A
flight takes an exact time where the item gave one at or about a time, and otherwise only its date,
for the traveller to complete. A time at the item's own place that holds no zone, such as a day's,
takes the zone of the stretches the item's day falls in, found as for a new firm item. An arrival
happens elsewhere, so it is never given that zone, and its airport or the traveller fills it in.
Where the copy does not yet hold the item the address names, the form shows Item not available
until a catch-up brings it. Above the form, a line says that
only the travellers the booking is for, and the trip's admins, will see it, and, for an item on the
calendar, that the item leaves the calendar.

Saving a booking from a new item sends an `add`. Saving one from an item on the calendar sends the
trip store's `book`, with the item's identifier, the revision it was read at, and the booking in the
bookings' `bookingToText` form. Either returns to the calendar once accepted. A `stale` refusal of
`book` shows the item as it now stands, from `details.item`, and the next save sends the revision it
gives. Any other refusal is shown below the form, and the item stays on the calendar.

### 4.6 The pages

*Invoked from:* the pages in a trip's bar, a link, a search, and the home page's country.

The tree of pages is the pages' `tree` of the copy, each branch folded or open. The branches a
traveller opens are kept for each trip, in `localStorage`, as a list of the pages whose branches are
open, and the tree opens with them. Folding a branch takes its page from the list. Each time the
list is written, it drops any page the copy no longer holds. Signing out deletes every trip's list,
as it does the trips (`WEB:SCREENS-F18`). A move that puts a page beneath another opens that page's
branch.

A traveller with edit access drags a page by its handle to move it. Where it drops follows the row
under the pointer as it is let go (`WEB:SCREENS-F16`):

- **The row's top quarter** puts the page before that row's page: after the sibling above it, or
  first among its siblings where none is. A line above the row shows it while the page is held.
- **The row's bottom quarter** puts the page after that row's page. Where that row's branch is
  open and holds pages, it puts the page first beneath it, since those pages show directly below
  it. A line below the row shows it.
- **The middle** puts the page beneath that row's page, after the last page already there, and the
  row is highlighted.
- **The top of the tree**, a row shown only while a page is held, puts it at the top of the trip,
  after the last page there.

The screen sends the `move` with the `parent` and the `after` these give. It sends nothing where
the page would keep its place, and the copy held online refuses a page moved beneath itself, with
the refusal's message shown. The move is sent with no `agreed`. Where the copy held online
refuses it with `agree-first`, the screen says how many more travellers will see the page, from
`details.count`. It sends the move again, with `agreed` set to that number, once the traveller
confirms (`ACC-F9`). The device never counts them itself, because a copy holds only its own
traveller's access unless they are an admin.

A page shows its title and its text drawn from Markdown with micromark, with its extension for
GitHub's tables and lists. micromark writes no HTML found in the text, which is shown as the text it
is (`WEB:SCREENS-NR4`). It also empties the destination of every link that is not an `http:`, an
`https:` or a `mailto:` address, or an address within the page. The screens leave micromark's
settings for both as they are.

micromark gives the page as HTML, and the screens then go through its links. Where the pages'
`linkTarget` reads a page's identifier from a link's destination, the link is to a page of the
trip. It opens that page where the page is in the copy's tree. It shows Page deleted where the
copy's `graveyard` lists the page, which the traveller could see as it was deleted, and otherwise
Page not available, without a title (`PLN-F9`, `ACC-F8`). Every other link opens in a new tab, with no referrer.

Under its text, a page lists the pages directly beneath it in the copy's tree, under the heading
Pages beneath, in order, each opening its page. Below that, Previous and Next link to the pages
before and after it among its siblings in the tree, where it has them. The copy's tree holds only
the pages the traveller may see, so a page they may not see is neither listed nor linked
(`WEB:SCREENS-F17`).

A page is edited as its Markdown text, in a plain text box, with the formatted page beside it on a
computer and a tab to switch on a phone. Saving sends a `write` with the revision the editor was
opened from. A `stale` refusal shows the traveller's text and the page's text as it now stands, side
by side, from `details.text`, and the traveller saves again from the revision `details.revision`
gives (`PLN-F16`).

The editor for a new page, at the top of the trip or beneath another page, opens with its text box
holding the copy's `pageTemplate`, or the pages' `startingText("page")` where the copy holds none
(`WEB:SCREENS-F14`). Saving sends an `add` with the text as the traveller left it, headings deleted
or not, and no reference to the template. A new trip's country pages already hold their own text,
from the copy held online.

Search runs the pages' `search` over the copy, with or without a connection, and lists each page
found with the words around each match (`PLN-F12`). The graveyard lists the titles of the copy's
`graveyard`, each with the number of pages that went with it. An admin, online, opens a page there
with the trip store's `buried`, and restores it with a `restore` change (`PLN-F13`).

### 4.7 The members and their access

*Invoked from:* the members in a trip's bar, and the link in an invitation's email.

The members screen lists the copy's members by name, with the creator and the admins marked
(`ACC-F2`). A former member, one with `removed`, is not listed there. Every other screen names a
traveller in the same way, such as each traveller a booking names, and writes a former member's
name followed by `(left the trip)`. A booking form offers only the members still on the trip.

An admin also sees the open invitations, from the copy's `invitations`, and each member's access,
from the copy's `grants`. Online, an admin can:

- invite an address, with view or edit access to the trip and none, view or edit for the calendar
  (`ACC-F3`)
- withdraw an invitation, make a member an admin, or remove a member (`ACC-F11`)
- open a member, and set their access to the trip, their level for the calendar, and their level
  for any page, which covers the branch beneath it (`ACC-F5`, `ACC-F7`)

Where `access/permissions`' `applyGrant` refuses a level for a page with `hidden-above`, the screen
names the page above, whose level the admin must open up first.
Inviting, withdrawing, making an admin and removing are the trip store's `invite`, `withdraw`,
`makeAdmin` and `remove`. Every other change is a grant change to the trip, sent with the trip
store's `send`.

`/invitations/{invitation}` takes the token from the address the email gave, asks the traveller to
sign in where they have not, and to choose their name where they have not (§4.1), and accepts with
the trip store's `accept`. A
`wrong-account` refusal says which address the invitation was sent to.

### 4.8 The clock and date order

*Invoked from:* `/settings`.

The settings list the countries whose places the device holds, offer to fetch another while online
with `web/places`' `fetchCountry`, and say `Place names from GeoNames, under CC BY 4.0`.

The settings show the traveller's name, which they change online with `PUT /api/auth/name`. A trip
store catch-up then brings the new name to every trip's members (`WEB:SCREENS-F10`).

The traveller chooses a 12-hour or a 24-hour clock, and day first or month first (`WEB:SCREENS-F7`).
Until they choose, the clock follows the `hourCycle` the browser's `Intl.DateTimeFormat` gives for
the device's language, and the date order follows where that format puts the day. The choice is
kept in `localStorage` as `itinero-style`, which signing out leaves in place, since it holds nothing
of any trip.

Under Calendars on this device, the settings list each trip whose copy on the device holds a
calendar, in the order of the list of trips, each with a switch that shows or hides its calendar
(`WEB:SCREENS-F28`). The list is read from the copies each time the settings open, so a trip whose
grant is taken away leaves it once its copy catches up, and a traveller granted the calendar on no
trip sees no heading. A hidden calendar leaves the trip's bar, and its address opens the home page
(§4.4). The home page and the sheet (§4.11) read the copy's calendar as before. The trips whose
calendar is hidden are kept in `localStorage` as `itinero-hidden-calendars`, a list of the trips'
identifiers, so the switch works with no connection and sends nothing online. Every screen that
reads it draws again when it changes. A trip whose grant is taken away keeps its place in the list
kept, so a calendar granted again comes back hidden. Signing out deletes it, as it does the open
branches (§4.6), since it names the traveller's trips.

A switch is a checkbox with the role `switch`, drawn as a track and a round thumb, the track in the
accent colour when on and in the colour of a field's edge when off, at least 3:1 against the
surface (`WEB:SCREENS-F20`).

### 4.9 The test suite

The screens' tests run in the suite of `apps/web/`, which `spec/web/shell.md` §4.5 describes.

- **Unit tests** cover the home page's day, its checklists not yet done before and after the
  traveller's first date, the calendar's order of firm items and bookings, the months it lays out
  on a phone and the day it opens at, the countries' colours and the tint of a day, the zones
  listed for what is typed and the problems found in a time (§4.4, §4.5), the zone a firm item
  starts with, and the link that opens its address (§4.4), the default style, writing dates, finding a country, at positions inside, outside and
  near the border of each of a sample of countries, and the map's size.
- **Unit tests of the sheet** cover the text taken from under Emergency Info, at every level of
  heading, with headings inside a fence and with none, and the days the sheet lists against today
  and the traveller's dates (§4.11).
- **Unit tests of the advice** confirm its five sections, in order, that each of its links is to a
  secure web address or an email address, and that it holds no HTML (§4.12).
- **Unit tests of the page on Claude** confirm its five sections, in order, the command that adds
  Itinero to Claude Code, and that it holds no HTML outside its fence (§4.14).
- **Browser tests**, with Playwright, run every verification of `requirements/web/screens.md` that
  needs no real phone, at 360 pixels wide and at 1280. They also run those of the planner's, the
  access system's and the web app's own requirements that the screens show and that need neither a
  real phone nor Google itself. They watch every request for a position or a country (`WEB-F6`).
  They run against the online side in Wrangler, with stand-ins for Google's key set and for Resend,
  so a test signs travellers in with ID tokens of its own and accepts invitations from the emails
  the stand-in keeps. Google's own button cannot be drawn in a test, so a test gives the sign-in
  screen the token as the button would. A test connects an assistant as Claude Code does: it reads
  where to sign in from the Worker, registers a client, opens `/connect` with PKCE, catches the
  browser's return to the client, and takes the client's tokens. Wrangler serves the Worker at its
  own address on the machine, not the custom domain `wrangler.toml` routes it to, and the Worker
  names itself by that address. The tests set the device's clock, its position and its
  connection. They also deploy a new version whose online side refuses the version the device is
  running.
- **Safety tests** draw pages whose text holds HTML of every kind, and links to `javascript:` and
  `data:` addresses, and confirm none is drawn as HTML or kept as a link (`WEB:SCREENS-NR4`).
- **Timing tests** draw the home page of a trip of 500 pages and 300 bookings ten times, and fail
  above 500 milliseconds on the machine running them. They open its bookings page ten times, and
  fail above a second (`BKG-NFR1`). They order 1,000 bookings of every kind, and find those not yet
  over, and fail where either takes over 50 milliseconds (`BKG:LIST-NFR2`). They run alone on the
  machine, with the timing tests of `spec/web/shell.md` §4.5, since a single call shared with the
  other browser tests now and then took twice as long. The checks on a phone of
  `WEB:SCREENS-NFR1` and `BKG-NFR1` are made by hand before each release.

### 4.10 Checklists and the library

*Invoked from:* the checklists in a trip's bar, a checklist on the home page, and the library in
the menu, on the list of trips and on the checklists of a trip. A template a trip-mate shares is
invoked from the library.

The checklists of a trip are the copy's `checklists`, which hold the traveller's own alone, in their
order (`WEB:SCREENS-F11`). Each is listed with its title and its count from the checklists'
`progress`, such as `1 of 4`. The library is the trip store's `library`, listed in the same way,
with each template's number of items, such as `4 items` (`WEB:SCREENS-F12`). The library is drawn
from the trip store's `onLibrary`, and the checklists from the open trip's copy, so a change made on
another device is shown once the trip store takes it.

New checklist opens a list of choices: Empty, then each template of the library, in its order. Empty
asks for a title. Either calls the trip store's `addChecklist`, with the title, or with the template
chosen as `from`, and opens the new checklist. New template, in the library, asks for a title and
calls `addTemplate`. Save as template, on a checklist of a trip, calls `addTemplate` with the
checklist as `from`, and says the library now holds it. A traveller arranges checklists, and
templates, by dragging one. The screen sends the `place` change that the checklists' `placeAfter`
gives, with the trip store's `send` for a trip's checklist, and `changeTemplate` for a template.

A checklist, or a template, shows its title, then its items in their order. Each item of a trip's
checklist has a box to tick. Tapping the box, or the item's text, sends a `tick` change. A ticked
item keeps its place, with its box ticked and its text struck through and dimmed. An item of a
template has no box. A traveller edits in place:

- tapping the title renames the checklist, with a `rename` change
- holding an item's text for half a second, or choosing Edit in the item's menu, rewrites it, with a
  `write` change
- Add item, at the foot, adds an item after the last, with an `add` change. The field clears as the
  item is sent, so the next can be typed at once, and a refused item's text comes back
- dragging an item by its handle moves it, with a `move` change. Dropped on an item above, it goes
  before that item, and dropped on one below, after it
- each item's menu removes it, with a `remove` change, asking nothing first, since an item is put
  back by adding it again

Each item's identifier is made with `crypto.randomUUID()`. Each change is written with the
checklists' `changeToText`, and refused as §4 gives, with the refusal's message shown. Delete, in a
checklist's menu, asks first, saying the checklist and its items go for good, and calls
`deleteChecklist` or `deleteTemplate`. A traveller whose library is full, or whose trip holds 50 of
their checklists, is shown the refusal's message.

The screen of each of the traveller's templates says whether it is shared, from
the library's `shared`, and offers Share with your trips, or Stop sharing, which calls the trip
store's `shareTemplate` (`WEB:SCREENS-F31`). The library shows Shared after the detail of each
template the traveller shares.

Under the heading Shared with you, the library lists each of the library's `mates`, under From and
their name, with their templates, each with its detail (`WEB:SCREENS-F32`). Each opens at
`/library/shared/{owner}/{id}`, a screen showing its items, and Shared by and the trip-mate's
name. It has no control that changes the
template, and, online, Copy to your templates calls `copyShared` and opens the copy's screen. New
checklist, on a trip, lists each checklist template trip-mates share after the traveller's own,
each with Shared by and their name, and starts one with a `Start` holding `shared`.

While the device is offline, the checklists and the library are shown as the copy holds them, with
no box to tick and no control that changes them (`WEB:SCREENS-F1`). No template is then shared,
unshared or copied.

### 4.11 The sheet to print

*Invoked from:* Print a sheet, in a trip's menu.

The sheet is drawn from the traveller's copy alone, so it opens with or without a connection, and
says, under its title, when the copy was last brought up to date, from `caughtUp`. It holds nothing
that changes the trip, so it is the same offline as online. Its button, Print, calls the browser's
`print()`, which on every device also saves the sheet as a PDF (`WEB:SCREENS-F24`, ADR-0027).

Today is the device's date, and now its moment, as the home page reads them (§4.3). The sheet holds,
in this order (`WEB:SCREENS-F23`):

- **Its title**: the trip's name, the traveller's name, and their own dates from the copy's `mine`.
- **Bookings**: of the bookings naming the traveller, those of the bookings package's `notOver`, in
  its order. An admin's copy holds every booking, and the sheet still takes only theirs. Each shows
  its label, and the times and places its kind gives: a flight's legs, each with its seat for the
  traveller; a stay's check-in, check-out, nights and address; a journey's ends, times, operator,
  service and seat; an activity's start, end and place. Each then gives its reference, who it is
  booked with, and the travellers it names. Its notes, its link and its page are left off.
- **Days**: only where the copy holds a calendar. Each date from the later of today and the
  traveller's first date, to their last, as the calendar lays it out (§4.4), with its countries,
  each stretch's place, and each firm item, with its time, its two ends where it is travel, and its
  address. A booking is not repeated among the days, since it is listed above. A day with nothing on
  it is listed with its date alone.
- **Emergency Info**: for each page of the copy's tree that is a country's, in the tree's order, the
  text under its first heading reading Emergency Info, at any level and in any case, up to the next
  heading of the same level or higher. A heading inside a fenced block of code is not counted. The
  text is drawn as a page's is (§4.6). A link to a page of the trip is drawn as its text alone, and
  any other keeps its address. A country page with no such heading, or nothing under it, says that
  nothing is written under Emergency Info.
- **Travellers**: the copy's members still on the trip, by name, with the creator and the admins
  marked, as the members screen lists them (§4.7).
- **Numbers to keep**: a box of labelled empty lines, for someone at home, the bank that issued a
  card, and insurance, and three lines more.

The screens' style sheet holds the sheet's styles for printing, under `@media print`. Printed, the
page is white with black text, whatever the device's dark setting, and holds the sheet alone: the
trip's bar, its menu, the offline line, the notices of a new version and the Print button are not
printed. Each link that leaves the trip prints its address after its text, from its `href`. Each
booking and each day is kept whole on one sheet of paper where it fits, with `break-inside: avoid`.
The sheet sets no paper size, so the browser's own, A4 or Letter, applies, and its text wraps to
the paper's width.

### 4.12 The travel advice

*Invoked from:* Travel advice, in the list of trips and in every trip's menu.

The advice is Markdown, kept in the repository as `apps/web/src/screens/advice.md`, under five
headings: Before you go, At the border, Packing, Eating and drinking safely, and If your passport is
lost. Vite builds it into the screens' script, as text, so each version carries it, and
`web/shell`'s service worker keeps it on the device with the rest of the version. It therefore
opens with no connection, and changes only with a new version (`WEB:SCREENS-F25`). It is the same
for every traveller and every trip, and reads nothing of any trip's copy.

The screen draws it as a page's text is drawn (§4.6), with micromark, so no HTML in it runs. Every
link in it leaves Itinero, and opens in a new tab with no referrer. Its back link opens the list of
trips, as the library's does.

### 4.13 Connecting an assistant

*Invoked from:* an assistant, such as Claude Code, which opens `/connect` in the traveller's
browser, and the settings.

*Porcelain:* the assistant opens `/connect` with its request to connect as the query, as OAuth's
authorization request gives it (`spec/access/connections.md` §4.2). A traveller signed out is sent
to sign in first, with the address, its query included, as where to return. Where the session has
ended though the device still holds the account, the trip store's signing out sends the traveller to
sign in with it too. The screen reads its query once, and sends it as it stands with each request.

The screen asks `POST /api/connections/ask` what the request asks, and shows:

- the assistant's name, as it registered itself
- what it will be able to read and change: the trip's pages, its calendar and the bookings the
  traveller sees, and no more than the traveller may, and that it cannot change who is on a trip,
  anyone's access, the account or the checklists
- the host its access is sent to, and where that host is the traveller's own computer, that it is a
  program on this computer, to approve only if they just started connecting from it
- a link to the page on Claude (§4.14)
- Refuse, first, and Approve

Approve sends `POST /api/connections`, and Refuse `POST /api/connections/refuse`. Each answers with
the address to send the browser to, which returns it to the assistant, with a code or with the
refusal. The screen sends the browser there, and says to go back to the assistant. While either is
being sent, both are disabled, so a second press sends nothing. A request that is not valid is
refused with its message, and no approval is offered. Where the refusal names an address to tell
the assistant, whether it answers the first question or Approve or Refuse, the screen offers to go
back to it (`WEB:SCREENS-F37`).

The settings list the traveller's connections under Connected assistants, from
`GET /api/connections`, newest first. Each row gives the assistant's name, when it was connected and
when it was last used, or that it is not used yet, written as the moment the trip store last caught
up is (§4.8). Where there is none, the group says no assistant is connected, and where the device
is offline, that the connections show when it is online. The group's note links to the page on
Claude. Disconnect, beside each, asks first (§4), sends `DELETE /api/connections/{connection}`, and
reads the list again (`WEB:SCREENS-F38`).

### 4.14 The page on Claude

*Invoked from:* the settings, the screen at `/connect`, and its address, signed in or not.

The page is drawn as the travel advice is (§4.12), and its links leave Itinero in the same way. It
reads without signing in. Its back link opens the list of trips for a traveller signed in, and the
sign-in screen otherwise (`WEB:SCREENS-F39`).

It is Markdown, built into each version, and kept in the repository as
`apps/web/src/screens/using-claude.md`, under five headings: What Claude may do, Adding Itinero to
Claude Code, Asking Claude to research a trip, Disconnecting Claude, and What to watch for. The
file's name is not `claude.md`, which Claude Code reads, in any case of its letters, as
instructions for itself.

## 5. Resources

### 5.1 The map of country borders

The map is built from Natural Earth's countries at a scale of 1:50 million, which is in the public
domain. A build script, `npm run build-borders` in `apps/web/`, reads its shapefile and writes
`apps/web/src/screens/borders.json`:

- one entry for each country, keyed by its ISO 3166-1 alpha-2 code, taken from the field Natural
  Earth names `ISO_A2_EH`
- each entry's outline as rings of points, with each coordinate rounded to two decimal places, about
  a kilometre
- each entry's bounding box, so that a position is tested only against the countries whose box
  holds it

A position is in a country where it is inside an odd number of the country's rings, counted by
casting a ray east from it. Where two countries hold it, the one with the smaller bounding box is
the one, since an enclave, such as Vatican City inside Italy, is drawn inside the country around it.
The map draws each coast coarsely, and puts the centre of a coastal city such as Lisbon at sea. A
position in no country, but within about 10 kilometres of one, is therefore in the nearest. The file
is one of the files of each version of the web app, which `web/shell`'s service worker keeps on the
device before Itinero says it is ready offline. The country is therefore found with no connection
from the first launch. The screens read the file into memory only once the traveller first asks for
their country (`WEB:SCREENS-NFR2`).

Natural Earth draws each border as it stands on the ground. A traveller in a disputed place is shown
the country that holds it.

### 5.2 Where it lives

| Resource | Path | Owned by |
|---|---|---|
| The screens | `apps/web/src/screens/` | Whoever keeps the web app's roadmap |
| The map of country borders | `apps/web/src/screens/borders.json`, built by `npm run build-borders` | Whoever keeps the web app's roadmap |
| The traveller's style | `localStorage`, `itinero-style` | The device's browser |
| Finding the country on opening | `localStorage`, `itinero-find-country` | The device's browser |
| A name not yet chosen | `localStorage`, `itinero-name-owed`, deleted once the name is chosen or on signing out | The device's browser |
| The travel advice | `apps/web/src/screens/advice.md`, built into each version | James Berry |
| The page on Claude | `apps/web/src/screens/using-claude.md`, built into each version | James Berry |
| The open branches of each trip's tree | `localStorage`, `itinero-open-branches`, deleted on signing out | The device's browser |
| The trips whose calendar is hidden | `localStorage`, `itinero-hidden-calendars`, deleted on signing out | The device's browser |

The screens' runtime dependencies are Preact, micromark and its extension for GitHub's Markdown,
and the packages of the trip's parts, which `spec/web/shell.md` §5 lists.

## 6. Quality attributes

- **Nothing a page writes runs** (`WEB:SCREENS-NR4`). micromark writes no HTML from a page's text,
  and empties the destination of a link that would run a script. Every link outside the trip opens
  in a new tab with no referrer.
- **The location stays on the phone** (`WEB-F6`). The country is found from a file already on the
  phone, and neither the position nor the country is stored or sent.
- **Nothing offered that would be refused** (`WEB:SCREENS-F1`). Controls follow `authorise` and the
  connection.
- **Quick to draw** (`WEB:SCREENS-NFR1`). The home page reads only today's and the next bookings,
  and the calendar and the bookings page draw the rows on screen first.

## 7. Requirements this satisfies

| Requirement | What this component contributes |
|---|---|
| [WEB:SCREENS-F1](../../requirements/web/screens.md#^web-screens-f1) | The layouts of §3.1, and offline, in §4. |
| [WEB:SCREENS-F2](../../requirements/web/screens.md#^web-screens-f2) | The home page, in §4.3, and the map of §5.1. |
| [WEB:SCREENS-F3](../../requirements/web/screens.md#^web-screens-f3) | The calendar, in §4.4. |
| [WEB:SCREENS-F4](../../requirements/web/screens.md#^web-screens-f4) | The bookings page, a booking's screen and its forms, in §4.5. |
| [WEB:SCREENS-F34](../../requirements/web/screens.md#^web-screens-f34) | The choice of a page in the booking form, and the page on a booking's card (§4.4, §4.5). |
| [WEB:SCREENS-F35](../../requirements/web/screens.md#^web-screens-f35) | This is booked, in the form for a new firm item, and the booking form filled in from it (§4.4, §4.5). |
| [WEB:SCREENS-F36](../../requirements/web/screens.md#^web-screens-f36) | Make it a booking, in a firm item's form, the booking form filled in from it, and `book` sent on saving (§4.4, §4.5). |
| [WEB:SCREENS-F37](../../requirements/web/screens.md#^web-screens-f37) | The screen at `/connect`, and signing in first (§4.13). |
| [WEB:SCREENS-F38](../../requirements/web/screens.md#^web-screens-f38) | Connected assistants, in the settings (§4.13). |
| [WEB:SCREENS-F39](../../requirements/web/screens.md#^web-screens-f39) | The page on Claude (§4.14). |
| [PLN-F22](../../requirements/planner/planner.md#^pln-f22) | Offering a firm item to be made a booking, and showing the booking in its place (§4.4, §4.5). Replacing it in one change is `planner/trip-host`. |
| [WEB:SCREENS-F5](../../requirements/web/screens.md#^web-screens-f5) | The pages, search and graveyard, in §4.6. |
| [WEB:SCREENS-F6](../../requirements/web/screens.md#^web-screens-f6) | The members screen, in §4.7, with each member's access from an admin's copy, and asking before a move, in §4.6. |
| [WEB:SCREENS-F7](../../requirements/web/screens.md#^web-screens-f7) | The style of §4.8, used for every time (§4). |
| [WEB:SCREENS-F8](../../requirements/web/screens.md#^web-screens-f8) | Asking first, in §4. |
| [WEB:SCREENS-F9](../../requirements/web/screens.md#^web-screens-f9) | Signing in and out, in §4.1. |
| [WEB:SCREENS-F11](../../requirements/web/screens.md#^web-screens-f11) | The checklists of a trip, the trip's bar, and ticking in place, in §3.1 and §4.10. |
| [WEB:SCREENS-F12](../../requirements/web/screens.md#^web-screens-f12) | The library, linked from every menu and from the list of trips, in §3.1, §4.2 and §4.10. |
| [WEB:SCREENS-F13](../../requirements/web/screens.md#^web-screens-f13) | The checklists not yet done on the home page, before the traveller's first date (§4.3). |
| [WEB:SCREENS-F14](../../requirements/web/screens.md#^web-screens-f14) | The editor for a new page, opened with the trip's page template, or Itinero's (§4.6). Itinero's is `planner/pages`, and the trip's is `planner/trip-host`. |
| [WEB:SCREENS-F15](../../requirements/web/screens.md#^web-screens-f15) | A firm item's address on its form and its card, and the link to the device's maps app (§4.4). Holding the address is `planner/itinerary`. |
| [WEB:SCREENS-F16](../../requirements/web/screens.md#^web-screens-f16) | Dropping a page before, after or beneath a row, by where on the row it is let go (§4.6). Keeping the order given is `planner/pages`. |
| [WEB:SCREENS-F17](../../requirements/web/screens.md#^web-screens-f17) | Pages beneath, and Previous and Next, under a page's text, from the copy's tree (§4.6). |
| [WEB:SCREENS-F18](../../requirements/web/screens.md#^web-screens-f18) | The open branches kept for each trip, and deleted on signing out (§4.6, §5.2). |
| [WEB:SCREENS-F19](../../requirements/web/screens.md#^web-screens-f19) | A firm item's form checked before it is sent, each problem beside its field, and the list of zones (§4.4, §4.5). |
| [WEB:SCREENS-F20](../../requirements/web/screens.md#^web-screens-f20) | The clock of a time's field, and every field's edge and focus (§4.5). |
| [WEB:SCREENS-F21](../../requirements/web/screens.md#^web-screens-f21) | The name of Starts and ends, and the labels of its start and its end (§4.5). |
| [WEB:SCREENS-F22](../../requirements/web/screens.md#^web-screens-f22) | A new firm item's zone, from the stretches its day falls in (§4.4). Finding each place's zone is `web/places`. |
| [WEB:SCREENS-F23](../../requirements/web/screens.md#^web-screens-f23) | The sheet, from the traveller's copy, its bookings not yet over, their days, each country's Emergency Info, the members and the empty lines (§4.11). |
| [WEB:SCREENS-F24](../../requirements/web/screens.md#^web-screens-f24) | The sheet drawn offline, the styles for printing, and links printed with their addresses (§4.11). |
| [WEB:SCREENS-F25](../../requirements/web/screens.md#^web-screens-f25) | The advice's screen, linked from the list of trips and each menu, and built into each version (§3.1, §4.2, §4.12). |
| [WEB:SCREENS-F26](../../requirements/web/screens.md#^web-screens-f26) | The calendar on a phone, a month at a time, with the chosen day below it (§4.4). |
| [WEB:SCREENS-F27](../../requirements/web/screens.md#^web-screens-f27) | The countries' colours, from the order of the stretches, and each day's tint, in both themes (§4.4). |
| [WEB:SCREENS-F28](../../requirements/web/screens.md#^web-screens-f28) | The calendars shown on the device, in the settings, kept until signing out, and the bar and the calendar's address that follow them (§3.1, §4.4, §4.8, §5.2). |
| [WEB:SCREENS-F33](../../requirements/web/screens.md#^web-screens-f33) | Page templates in the form for a new trip, sending only those changed, and New pages on the creator's home page (§4.2, §4.3). |
| [PLN-F17](../../requirements/planner/planner.md#^pln-f17) | The library, its templates, saving a checklist as a template, and asking before a delete (§4, §4.10). Keeping the library is `web/trip-store`. |
| [WEB:SCREENS-F31](../../requirements/web/screens.md#^web-screens-f31) | Whether a template is shared, and the switch, on each template's screen, and Shared in the library (§4.10). |
| [WEB:SCREENS-F32](../../requirements/web/screens.md#^web-screens-f32) | Shared with you in the library, the screen of a shared template and its copy, and shared templates offered to start a checklist (§4.10). |
| [PLN-F20](../../requirements/planner/planner.md#^pln-f20) | Sharing a template, and reading, copying and starting from the templates trip-mates share, never changing them (§4.10). Keeping them is `web/trip-store` and `planner/library`. |
| [PLN-F21](../../requirements/planner/planner.md#^pln-f21) | The creator's templates in the form for a new trip and on the home page, and a new page started from the trip's page template (§4.2, §4.3, §4.6). Keeping the page template is `planner/trip-host` and `web/trip-store`. |
| [PLN-F18](../../requirements/planner/planner.md#^pln-f18) | Starting a checklist from a template, ticking, arranging and asking before a delete (§4, §4.10). |
| [WEB:SCREENS-F10](../../requirements/web/screens.md#^web-screens-f10) | `/name` at the first sign-in, before an invitation is accepted (§4.1, §4.7), and changing the name in the settings (§4.8). |
| [ACC-F13](../../requirements/access/access.md#^acc-f13) | Asking for a name at the first sign-in, and changing it later (§4.1, §4.8). |
| [WEB:SHELL-F5](../../requirements/web/shell.md#^web-shell-f5) | The bar and its button, and no control that changes a trip while a new version is required (§4). |
| [WEB:SHELL-F6](../../requirements/web/shell.md#^web-shell-f6) | The notice of a new version waiting, on every screen (§4). |
| [WEB:SCREENS-NFR1](../../requirements/web/screens.md#^web-screens-nfr1) | Drawing what is on screen first (§6), and the timing tests of §4.9. |
| [WEB:SCREENS-NFR2](../../requirements/web/screens.md#^web-screens-nfr2) | The map's rounded coordinates (§5.1). |
| [WEB-F1](../../requirements/web/web.md#^web-f1) | Every screen at a phone's width and a computer's (§3.1). Adding Itinero to a home screen is `web/shell`. |
| [WEB-F2](../../requirements/web/web.md#^web-f2) | The offline bar, and no control that changes the trip (§4). The copy is `web/trip-store`. |
| [WEB-F4](../../requirements/web/web.md#^web-f4) | Drawing each copy the trip store gives as it changes (§1). Taking the change is `web/trip-store`. |
| [WEB-F5](../../requirements/web/web.md#^web-f5) | The notice on a computer at sign-in (§4.1). Deleting the trips is `web/trip-store`. |
| [WEB-F6](../../requirements/web/web.md#^web-f6) | Finding the country on the phone, and never storing or sending it (§4.3, §5.1). |
| [WEB-F7](../../requirements/web/web.md#^web-f7) | The style of §4.8. |
| [WEB-F9](../../requirements/web/web.md#^web-f9) | Filling each zone in from `web/places`, and letting the traveller choose another (§4.5). |
| [WEB-NFR1](../../requirements/web/web.md#^web-nfr1) | Opening at the trip last opened (§4.2), and drawing the home page within 500 milliseconds (§6). Opening and reading the copy are `web/shell` and `web/trip-store`. |
| [WEB-NFR2](../../requirements/web/web.md#^web-nfr2) | The map of §5.1, at most 500 kilobytes. The rest of the download is `web/shell`. |
| [WEB-NFR3](../../requirements/web/web.md#^web-nfr3) | The browser tests of §4.9, in the three engines `spec/web/shell.md` §4.5 names. |
| [PLN-F1](../../requirements/planner/planner.md#^pln-f1) | Stretches shown pencilled, and moved and resized (§4.4). |
| [PLN-F2](../../requirements/planner/planner.md#^pln-f2) | Each day's countries (§4.4). |
| [PLN-F3](../../requirements/planner/planner.md#^pln-f3) | Adding a firm item from a day (§4.4). |
| [PLN-F4](../../requirements/planner/planner.md#^pln-f4) | Entering travel's two ends, and showing its duration (§4.4). |
| [PLN-F5](../../requirements/planner/planner.md#^pln-f5) | Firm items and bookings in one order, apart from the stretches, on every date each covers (§4.4). |
| [PLN-F6](../../requirements/planner/planner.md#^pln-f6) | Drawing each change as the trip store takes it (§1). |
| [PLN-F7](../../requirements/planner/planner.md#^pln-f7) | Pages drawn from Markdown, and edited as text (§4.6). |
| [PLN-F8](../../requirements/planner/planner.md#^pln-f8) | The tree, moving a page, and asking before a delete (§4, §4.6). |
| [PLN-F9](../../requirements/planner/planner.md#^pln-f9) | Opening a page from a link (§4.6). |
| [PLN-F10](../../requirements/planner/planner.md#^pln-f10) | Choosing a new trip's countries (§4.2). |
| [PLN-F11](../../requirements/planner/planner.md#^pln-f11) | Opening a stretch's or a firm item's page (§4.4). |
| [PLN-F12](../../requirements/planner/planner.md#^pln-f12) | Search, with or without a connection (§4.6). |
| [PLN-F13](../../requirements/planner/planner.md#^pln-f13) | The graveyard, and an admin's restore (§4.6). |
| [PLN-F14](../../requirements/planner/planner.md#^pln-f14) | Setting the trip's dates when it is created, and each traveller's own (§4.2, §4.3). |
| [PLN-F15](../../requirements/planner/planner.md#^pln-f15) | The home page's day, bookings and country (§4.3). |
| [PLN:ITINERARY-F11](../../requirements/planner/itinerary.md#^pln-itinerary-f11) | Both versions of a firm item, side by side, on a `stale` refusal (§4.4). |
| [PLN-F16](../../requirements/planner/planner.md#^pln-f16) | Both texts, side by side, on a `stale` refusal (§4.6). |
| [BKG-F1](../../requirements/bookings/bookings.md#^bkg-f1) | The form of each kind, naming the traveller adding it to start (§4.5). |
| [BKG-F3](../../requirements/bookings/bookings.md#^bkg-f3) | The bookings page, opening at the first not yet over (§4.5). |
| [BKG-F4](../../requirements/bookings/bookings.md#^bkg-f4) | A booking's screen, with its reference copied in one tap (§4.5). |
| [BKG-F5](../../requirements/bookings/bookings.md#^bkg-f5) | Asking before a removal, and showing the booking as it stands on `stale` (§4, §4.5). |
| [BKG-NFR1](../../requirements/bookings/bookings.md#^bkg-nfr1) | Drawing the rows on screen first (§6). |
| [BKG:FLIGHT-F3](../../requirements/bookings/flight.md#^bkg-flight-f3) | Each leg's duration and each connection on a flight's screen (§4.5). |
| [ACC-F1](../../requirements/access/access.md#^acc-f1) | Google's sign-in button, and signing in (§4.1). |
| [ACC-F2](../../requirements/access/access.md#^acc-f2) | Every member listed, with the admins marked (§4.7). |
| [ACC-F3](../../requirements/access/access.md#^acc-f3) | Inviting, and accepting from the email (§4.7). |
| [ACC-F5](../../requirements/access/access.md#^acc-f5) | Granting the calendar, and showing it only where the copy holds it (§4.4, §4.7). |
| [ACC-F7](../../requirements/access/access.md#^acc-f7) | Setting a member's level for a branch (§4.7). |
| [ACC-F8](../../requirements/access/access.md#^acc-f8) | Page not available, without a title (§4.6). |
| [ACC-F9](../../requirements/access/access.md#^acc-f9) | Saying how many more will see a moved page, and asking first (§4.6). |
| [ACC-F11](../../requirements/access/access.md#^acc-f11) | Removing a member, after asking first (§4, §4.7). |
| [ACC-F15](../../requirements/access/access.md#^acc-f15) | Approving a connection, and listing and ending each in the settings (§4.13). |
| [SHR:TRIP-TIME-F8](../../requirements/shared/trip-time.md#^shr-trip-time-f8) | Choosing the style every time is written in (§4.8). |

## 8. Open

None. Nothing in this specification is undecided.
