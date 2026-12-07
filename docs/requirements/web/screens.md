# The screens

What the component `web/screens` promises to travellers. The screens are everything a traveller sees
and uses in Itinero: signing in, the list of trips, a trip's home page, its calendar, its bookings,
its pages of research, the traveller's own checklists and templates, a sheet of the trip to print,
travel advice for every trip, and, for an admin, its members and their access. The component registry,
`components.md`, gives it the prefix `WEB:SCREENS`.

What a traveller can do with a trip is promised by the planner, the bookings system and the access
system, in `requirements/planner/planner.md`, `requirements/bookings/bookings.md` and
`requirements/access/access.md`. The screens promise how the web app presents it. Each trip's copy
on the device comes from `web/trip-store`, the component that keeps it there. A device is a phone or
a computer a traveller signs in on.

---

## Functional requirements

### WEB:SCREENS-F1 — Every screen fits a phone and a computer, says when the device is offline, and offers no change while it is

Every screen fits the width of a phone held upright and of a computer's window, with nothing to
scroll sideways. While the device is offline, every screen of a trip says so, and when the trip was
last brought up to date, and offers no way to change anything. ^web-screens-f1

- **Verification:** on a trip through Chile,
    - open every screen on a phone 360 pixels wide, and confirm none scrolls sideways
    - take the device offline, open every screen of the trip, and confirm each says it is offline,
      with the time the trip was last brought up to date
    - confirm no screen shows a button, a field or a gesture that changes the trip

> **What does this buy?** A traveller reads a trip anywhere, and is never offered a change that
> cannot be made (`WEB-F1`, `WEB-F2`).

### WEB:SCREENS-F2 — The home page shows the traveller's day, their bookings for today and next, and the page for the country they are in

A trip opens on its home page, for the traveller looking. It shows how many days are left until
their first date, which day of their trip today is, or that their trip is over. It lists their
bookings for today, and their next three after today. Once the traveller asks it to, it finds the
country the phone is in on the phone itself, and links to the trip's page for that country, where
they may see it. ^web-screens-f2

- **Verification:** on a trip from 1 to 20 December, with a traveller whose own dates are 6 to 13
  December, a tour for them on 9 December and a flight for them on 11 December,
    - on 3 December, confirm the home page says 3 days are left
    - on 9 December, confirm it says day 4 of 8, lists the tour for today and the flight next
    - with the phone offline in Chile, tap to find the country, allow the location, and confirm the
      home page links to the page for Chile
    - confirm no request the phone sends holds its location or the country
    - on 14 December, confirm it says the trip is over

> **What does this buy?** A traveller sees what matters to them that day, on the road, without
> anyone else's plan (`PLN-F15`, `WEB-F6`).

> **Why only once the traveller asks?** A phone asks the traveller before it lets any site read its
> location. Asking only when they tap keeps the request from appearing before they know what it is
> for.

### WEB:SCREENS-F3 — The calendar shows each day's countries, stretches, firm items and bookings, and is shown only to a traveller granted it

The calendar shows each day of the trip with the countries of the stretches that cover it, each
stretch pencilled, and the day's firm items and bookings standing apart from them, in the order they
happen. A stretch or a firm item that names a page opens it. A traveller with no access to the
calendar is shown no calendar, and no sign of one. ^web-screens-f3

- **Verification:** on a trip with Chile pencilled from 1 to 10 December, Santiago in Chile from 1
  to 3 December naming the page Santiago, a firm item on 4 December, and a booked flight on 5
  December,
    - as a traveller granted the calendar, confirm 2 December shows Chile, and both stretches as
      pencilled, and 5 December the flight standing apart
    - tap Santiago's stretch, and confirm it opens the page Santiago
    - as a traveller with no access to the calendar, confirm no screen shows the calendar, or offers
      to open it

> **What does this buy?** A traveller granted the calendar sees the rough plan and what is fixed
> against it (`PLN-F1`, `PLN-F2`, `PLN-F5`, `ACC-F5`).

### WEB:SCREENS-F4 — The bookings page lists the traveller's bookings and opens at the next, and each booking is added and changed in a form of its kind

The bookings page lists the traveller's bookings under the date each starts, and opens at the first
booking not yet over. A traveller adds and changes a booking in a form for its kind, which asks only
for that kind's details. Each booking shows its details, how long each part takes where it has
parts, and its reference, which one tap copies. ^web-screens-f4

- **Verification:** on a trip with a stay, a tour and a two-leg flight, as a traveller they all name,
    - open the bookings page after the tour, and confirm it opens at the flight, with the stay and
      the tour above it
    - open the flight, and confirm it shows each leg's duration and the connection between them
    - tap the flight's reference, and confirm it is copied
    - add a journey, and confirm the form asks for how it goes, where it leaves from and arrives at,
      and its times, and not for a flight number

> **What does this buy?** A traveller finds what comes next at once, and enters a booking as the
> confirmation gives it (`BKG-F1`, `BKG-F3`, `BKG-F4`, `BKG:FLIGHT-F3`).

### WEB:SCREENS-F5 — Pages show their text formatted, open the pages they link to, and are searched with no connection

A page shows its Markdown text formatted, with no HTML of its own run. A link to another page of the
trip opens that page, and a link to a page the traveller may not see says only that it is not
available. The trip's pages are shown as their tree, and are searched with or without a connection.
A traveller who saves a page another traveller changed meanwhile is shown both texts. ^web-screens-f5

- **Verification:** on a trip whose page Chile holds a table, a link to Santiago and a link to a
  restaurant's website,
    - open Chile, and confirm the table is drawn as a table, and the links as links
    - put an HTML script in a page's text, open the page, and confirm the text is shown and the
      script never runs
    - follow the link to Santiago, and confirm Santiago opens
    - as a traveller who may not see Santiago, confirm the link says its page is not available,
      without its title
    - with no connection, search for a word of Santiago's text, and confirm Santiago is found
    - save Chile from an older version than another traveller's save, and confirm both texts are
      shown

> **What does this buy?** Research reads as it was written, and a page's text can never run code on
> another traveller's device (`PLN-F7`, `PLN-F9`, `PLN-F12`, `PLN-F16`, `ACC-F8`).

### WEB:SCREENS-F6 — An admin manages the trip's members and their access, and every traveller sees who is on it

Every traveller sees the trip's members, with its admins marked. An admin invites a traveller by
email address, with view or edit access to the trip and a level for the calendar. An admin
withdraws an invitation, makes a member an admin, removes a member, and changes a member's access
to the trip, the calendar or a branch of pages. A move that lets more travellers see a page says how
many, and asks first. ^web-screens-f6

- **Verification:** on a trip with an admin and two travellers,
    - as a traveller who is not an admin, confirm they see every member, with the admin marked, and
      no way to change anyone's access
    - as the admin, invite an address with view access and no calendar, and confirm the invitation
      is listed
    - give the first traveller no access to the page Santiago, and confirm it is accepted
    - as a traveller, move a page seen by fewer travellers under Chile, and confirm the screen says
      how many more will see it, and asks first

> **What does this buy?** An admin manages who sees what from the trip itself (`ACC-F2`, `ACC-F3`,
> `ACC-F5`, `ACC-F7`, `ACC-F9`, `ACC-F11`).

### WEB:SCREENS-F7 — Every time is written in its place's local time, in the clock and date order the traveller chooses

Every date and time is written in the local time of the place it happens, as `shared/trip-time`
writes it. A traveller chooses a 12-hour or a 24-hour clock, and whether dates are written day first
or month first. Until they choose, both follow the device's own settings. The choice is the
device's, and stays after signing out. ^web-screens-f7

- **Verification:**
    - on a device set to a 24-hour clock, confirm a train shows 09:10
    - choose a 12-hour clock, and confirm it shows 9:10 am
    - sign out and back in, and confirm the 12-hour clock is kept

> **What does this buy?** A traveller reads every time in the form they read most easily
> (`WEB-F7`, `SHR:TRIP-TIME-F8`).

### WEB:SCREENS-F8 — Deleting a page, a checklist or a template, removing a booking and removing a traveller each ask first

Before deleting a page, a checklist or a template, removing a booking or removing a traveller from
the trip, the screens ask the traveller to confirm, saying what will go. Deleting a page says how many pages beneath it go
with it. ^web-screens-f8

- **Verification:**
    - delete a page with three pages beneath it, and confirm the screen says four pages will go, and
      asks first
    - decline, and confirm nothing is deleted
    - remove a booking, remove a traveller, delete a checklist and delete a template, and confirm
      each asks first

> **What does this buy?** A slip of the finger never removes something a traveller then has to
> enter again, or an admin has to restore (`PLN-F8`, `BKG-NR5`). A deleted checklist or template
> cannot be restored at all (`PLN-F17`, `PLN-F18`).

### WEB:SCREENS-F9 — A traveller signs in with Google, and signs out, and a computer says its trips stay until they do

The sign-in screen offers Google's own sign-in button. Signing in on a computer says that its trips
stay on it until the traveller signs out. Signing out is offered from every trip's menu. ^web-screens-f9

- **Verification:**
    - sign in on a phone with a Google account, and confirm the list of trips opens
    - sign in on a computer, and confirm the screen says its trips stay until the traveller signs out
    - sign out from a trip's menu, and confirm the sign-in screen opens

> **What does this buy?** A traveller signs in with an account they already have, and knows to sign
> out of a shared computer (`ACC-F1`, `WEB-F5`).

### WEB:SCREENS-F10 — A traveller signing in for the first time chooses their name before anything else, and changes it later

A traveller signing in for the first time, from an invitation or not, is asked for their name before
any other screen opens. The name starts as the one their Google account gives. A traveller changes
their name in their settings while online. Every screen names each traveller by their name. ^web-screens-f10

- **Verification:** with a Google account named Sam Taylor that has never signed in,
    - open an invitation for its address, sign in, and confirm the next screen asks for a name,
      starting as Sam Taylor, before the invitation is accepted
    - change it to Sam, and confirm the invitation is then accepted, and the trip opens
    - confirm the members screen, and each booking naming them, show Sam
    - in the settings, change the name to Sam T, and confirm every screen shows Sam T

> **What does this buy?** A new member is known by the name they chose from their first moment on
> the trip (`ACC-F13`).

### WEB:SCREENS-F11 — A trip's checklists have a screen of their own, where the traveller starts, ticks and arranges theirs

A trip's checklists have a screen of their own, apart from the pages, which every screen of the trip
links to. It lists the traveller's own checklists on the trip, in their order, each with how many of
its items are ticked. A traveller starts a checklist there, empty or from one of their templates,
and saves one as a template. In a checklist, they tick and untick items, and add, change, reorder
and remove them. A ticked item keeps its place, marked as done. ^web-screens-f11

- **Verification:** on a trip, as a traveller whose library holds Before leaving, with four items,
    - open the checklists from the trip's bar, start a checklist from Before leaving, and confirm it
      is listed with 0 of 4 ticked
    - tick the second item, and confirm it stays second, marked as done, and the list says 1 of 4
    - add an item, move it to the top, and rewrite it, and confirm each is shown at once
    - save the checklist as a template, and confirm the library lists it
    - with the device offline, confirm the checklists are shown, and no control ticks or changes
      them

> **What does this buy?** A traveller works through their own lists for a trip in one place, apart
> from the research the travellers share (`PLN-F18`, ADR-0024, a traveller's checklists are their
> own).

> **Why does a ticked item keep its place?** The traveller gave the order. An item that moved as it
> was ticked would put another under their finger.

### WEB:SCREENS-F12 — A traveller keeps their templates on a screen of their own, reached from any trip

A traveller's library has a screen of its own, which every screen's menu links to, whichever trip
is open, and which the checklists of a trip link to. It lists the traveller's templates, in their
order, each with how many items it holds. A traveller adds, renames, arranges and deletes templates
there, and adds, changes, reorders and removes each template's items. ^web-screens-f12

- **Verification:** as a traveller with a library holding Before leaving,
    - open the library from the menu of a trip, and from the list of trips, and confirm each lists
      Before leaving with its number of items
    - add the template Packing, give it three items, and move it to the top, and confirm the library
      lists Packing first, with 3 items
    - confirm a template offers no way to tick an item
    - with the device offline, confirm the library is shown, and no control changes it

> **What does this buy?** A traveller keeps the lists they use for every trip in one place, outside
> any trip (`PLN-F17`).

### WEB:SCREENS-F13 — Until their trip starts, the home page lists the traveller's checklists not yet done

Before the first of the traveller's own dates, the home page lists each of their checklists on the
trip with an item not yet ticked, in their order, each with how many of its items are ticked, and
each opening that checklist. From their first date on, the home page lists no checklist. ^web-screens-f13

- **Verification:** on a trip with a traveller whose own dates are 6 to 13 December, with the
  checklists Before leaving, 2 of 5 ticked, and Packing, 4 of 4 ticked,
    - on 3 December, confirm the home page lists Before leaving, 2 of 5, and not Packing
    - tap Before leaving, and confirm it opens
    - on 6 December, confirm the home page lists no checklist

> **What does this buy?** In the days before leaving, a traveller sees what is left to do as soon as
> they open the trip (`PLN-F18`).

> **Why not once the trip has started?** On the road the home page is about the day: its bookings
> and the country. A checklist is still a tap away in the trip's bar.

### WEB:SCREENS-F14 — The form for a new page starts with the trip's page template

The form for a new page, at the top of the trip or beneath another page, opens with its text
holding the trip's page template, or Itinero's template for a page where the trip's creator gave
none (`PLN:PAGES-F11`). The traveller writes beneath its headings, rewrites them or deletes them
before saving, and the page saved holds the text as the traveller left it. ^web-screens-f14

- **Verification:** on a trip with the page Chile, whose creator gave no page template,
    - open the form for a new page at the top of the trip, and confirm its text holds the formatting
      guide, then General Info, Things to Do, Places to See, Food to Eat, Nightlife, Getting Around
      and Notes, and not Emergency Info
    - open the form for a new page beneath Chile, and confirm its text holds the same
    - delete Nightlife, write a line under Getting Around, save, and confirm the page shows the
      headings and the line as left

> **What does this buy?** Every city and every place a traveller adds starts laid out the same way,
> so the research is in the same place on each (`PLN-F7`, `PLN-F21`).

### WEB:SCREENS-F15 — A firm item's address shows on its card, and opens the device's maps app

The form of a firm item, travel or not, offers an address of one line, which the traveller may
leave empty. The calendar shows a firm item's address on its card. A tap on the address opens the
device's maps app, searching for the address as written. With no connection, the address still
shows, and the traveller can copy it (ADR-0025, a firm item may hold an address). ^web-screens-f15

- **Verification:** on a trip with Chile pencilled from 1 to 10 December,
    - add a hike on 4 December with the address "Hotel Las Torres, Torres del Paine", and confirm
      its card shows the address
    - add a dinner on 4 December with the address left empty, and confirm its card shows none
    - on an iPhone, tap the hike's address, and confirm Apple Maps opens, searching for it
    - on a computer that is not a Mac, tap it, and confirm Google Maps opens, searching for it
    - with no connection, confirm the hike's card still shows its address
    - change the hike's address, save, and confirm the card shows the new one

> **What does this buy?** On the day, a traveller reaches the trailhead or the restaurant from the
> item itself, with no page written for it (`PLN-F3`).

### WEB:SCREENS-F16 — A page dragged in the tree goes before, after or beneath the page it is dropped on

A traveller who may move a page drags it in the tree onto another page's row. Dropped on the top
of the row, the page goes before that page, among its siblings. Dropped on the bottom, it goes
after that page. Dropped on the middle, it goes beneath that page, after the last page there. While
the page is held, the tree shows where it would go. ^web-screens-f16

- **Verification:** on a trip whose page Chile holds Santiago, Puerto Natales and Punta Arenas, in
  that order, on a phone and on a computer,
    - drag Punta Arenas onto the top of Santiago's row, and confirm Chile holds Punta Arenas,
      Santiago and Puerto Natales, in that order
    - drag Punta Arenas onto the bottom of Puerto Natales's row, and confirm it is last again
    - drag Puerto Natales onto the middle of Santiago's row, and confirm it is beneath Santiago

> **What does this buy?** A traveller puts a country's cities in the order they visit them, with
> one gesture (`PLN-F8`).

> **What of the bottom of a row whose branch is open?** The pages beneath it show directly below
> it, so a page dropped there goes first beneath it, where the tree shows the line.

### WEB:SCREENS-F17 — A page lists the pages beneath it, and links to the pages before and after it

Under its text, a page lists the pages directly beneath it, in the tree's order, each opening that
page. It then links to the page before it and the page after it, among the pages beside it in the
tree, where it has them. A page the traveller may not see is neither listed nor linked. ^web-screens-f17

- **Verification:** on a trip whose page Chile holds Santiago, Puerto Natales and Punta Arenas, in
  that order,
    - open Chile, and confirm it lists Santiago, Puerto Natales and Punta Arenas beneath its text
    - tap Puerto Natales, and confirm it opens, linking to Santiago before it and Punta Arenas
      after it
    - tap Punta Arenas, and confirm it opens
    - open Santiago, and confirm it links to Puerto Natales after it, and to no page before it
    - as a traveller who may not see Puerto Natales, confirm Chile lists Santiago and Punta Arenas
      alone, and Santiago links to Punta Arenas after it

> **What does this buy?** A traveller goes from one city to the next in one tap, without going back
> through the country's page or the tree (`PLN-F8`).

> **Why the pages before and after, and not every page beside it?** A country of many cities would
> repeat its whole list on each city. The page above already lists them, one tap back.

### WEB:SCREENS-F18 — The tree keeps open the branches a traveller opened, on that device, until they sign out

The tree of a trip's pages opens with each branch the traveller left open on that device. It keeps
them after they leave the tree, and after Itinero is closed and opened again. Each trip keeps its
own. Signing out forgets them. ^web-screens-f18

- **Verification:** on two trips, each with a page Chile holding Santiago,
    - on the first trip, open Chile's branch, open Santiago, go back to the tree, and confirm
      Chile's branch is open
    - open the second trip's tree, and confirm its Chile is folded
    - close Itinero, open the first trip's tree again, and confirm Chile's branch is open
    - fold Chile, open the tree again, and confirm Chile is folded
    - open Chile's branch, sign out and back in, and confirm Chile is folded

> **What does this buy?** A traveller working through one country's cities opens the country once
> (`PLN-F8`).

> **Why keep them after Itinero closes?** A phone closes an app in the background whenever it needs
> the memory, so a traveller reading between two cities would find the tree folded again. The
> branches hold nothing of the trip but which pages are open, and go with the trips on signing out.

### WEB:SCREENS-F19 — A refused firm item says what is wrong beside the field at fault, in plain words

A firm item's form that cannot be saved says what is wrong beside each field at fault, in the
colour of an error, in words a traveller would use, and moves the focus to the first of them. Add
can always be pressed, and says what is missing rather than doing nothing. A time's zone is one the
time-zone rules name: typing part of a city or a region lists the zones holding it, and a zone typed
that the rules do not name is refused beside the zone, naming a zone that would do. ^web-screens-f19

- **Verification:** on a phone, on a trip through Chile, add a firm item on 4 December,
    - press Add with nothing filled in, and confirm the form says beside the name that the item
      needs one, with the focus there
    - name it Bus to Valparaíso, at 20:30, in the zone "local", press Add, and confirm the form
      says beside the zone that "local" is not a time zone, suggesting America/Santiago, with the
      focus there, and that nothing was added
    - type "santiago" in the zone, and confirm America/Santiago is listed, and choose it
    - make it travel within Chile, arriving at 19:00 on the same day, press Add, and confirm the
      form says beside the arrival's time that it arrives before it leaves, with the focus there
    - change the arrival to 22:00, press Add, and confirm the bus is on the calendar

> **What does this buy?** On a phone, a traveller sees at once why an item was not added, and where
> to put it right, instead of a button that seems to do nothing (`PLN-F3`).

> **Why accept only a zone the rules name?** Any other is refused when it is sent. Listing the zones
> as the traveller types means they need not know how a zone is written, such as America/Santiago
> for Chile.

### WEB:SCREENS-F20 — A time field shows its clock, and every field its edge and its focus, clearly

Every field that takes a clock time shows a clock at its right, which opens the browser's picker
where the browser has one. Every field shows its edge, and shows when it has the focus. The clock,
each edge and the focus each stand out by a contrast of at least 3:1 from the field and from what
it is drawn on, in the device's light and dark settings alike. ^web-screens-f20

- **Verification:** on a phone, in each of Chromium, WebKit and Firefox, in light and in dark, open
  the form of a firm item between two times,
    - confirm each time's field shows one clock at its right, at a contrast of at least 3:1 with
      the field
    - confirm the name's, the date's, a time's and the zone's fields each show an edge at a
      contrast of at least 3:1 with the field and with the form
    - put the focus in each, and confirm it shows, at a contrast of at least 3:1 with the field

> **What does this buy?** A traveller sees at once that a time can be picked rather than typed, and
> where each field starts and ends, on a dark screen as on a light one (`PLN-F3`).

> **Why Firefox's own clock?** Firefox draws a clock of its own inside the field, which no style
> reaches. Drawing a second would show two, so the screens draw theirs only in the other engines.

### WEB:SCREENS-F21 — A time that starts and ends says so, and labels its start and its end

The choice of a time with a start and an end is named Starts and ends. Chosen, it shows the start's
date and time under the label Starts, and the end's under the label Ends, and says the end may be
on a later day. ^web-screens-f21

- **Verification:** on a phone, on a trip through Chile, add a firm item on 4 December,
    - confirm its choices of time are At a time, At about, In the, and Starts and ends
    - choose Starts and ends, and confirm it shows a date and a time labelled Starts and another
      labelled Ends, both dates 4 December, and says the end may be on a later day
    - add a hike starting at 06:30 on 4 December and ending at 20:00 on 5 December, and confirm the
      calendar shows it on both days

> **What does this buy?** A traveller adding a two-day hike finds at once how to give its start and
> its end, rather than reading the choice as two times on one day (`PLN-F3`).

### WEB:SCREENS-F22 — A new firm item's zone starts as the zone of the stretch its day falls in

A new firm item at a time starts with its zone filled in from the stretches its day falls in, in
the day's order: the zone of the first whose town the device holds, or whose country has one zone.
Where none gives a zone, it starts empty. The zone follows the item's date until the traveller
chooses another, and the traveller is always free to (ADR-0025, a firm item may hold an address). ^web-screens-f22

- **Verification:** on a phone holding Chile's towns, on a trip with Santiago pencilled on 1 and 2
  December, and Puerto Natales from 3 to 6 December,
    - add a firm item on 4 December, and confirm its zone starts as America/Punta_Arenas
    - change its date to 1 December, and confirm its zone becomes America/Santiago
    - choose Europe/London, change its date to 4 December, and confirm its zone stays Europe/London
    - add a firm item on 15 December, and confirm its zone starts empty

> **What does this buy?** A traveller adds a hike at three, or a dinner at eight, without saying
> which zone three o'clock is in (`PLN-F3`, `WEB-F9`).

### WEB:SCREENS-F23 — A traveller's sheet holds their bookings, their days, each country's Emergency Info and the trip's members, from what they may see

Each trip offers, from its menu, a sheet of the trip for the traveller looking, to print. It names
the trip, the traveller and their own dates. It lists their bookings not yet over, each with its
times, its place, its reference, who it is booked with and the seats that are theirs. For a
traveller granted the calendar, it lists each of their own days not yet over, with its countries,
its stretches and its firm items, each with its address. It holds the text under the heading
Emergency Info of each country page the traveller may see, the trip's members with the admins
marked, and empty lines for the numbers Itinero does not hold (ADR-0027, a trip's sheet to print
holds each traveller's bookings, plan and emergency details). ^web-screens-f23

- **Verification:** on a trip from 1 to 20 December, whose page Chile holds the embassy's number
  under Emergency Info and a museum under Things to Do, with a traveller Sam, granted the calendar,
  whose own dates are 6 to 13 December, a tour for Sam on 7 December, a stay for Sam from 6 to 9
  December with the reference `K7Q2ZP`, a flight for Sam on 11 December with Sam's seat, a train
  for another traveller alone, and a hike on 10 December at "Hotel Las Torres, Torres del Paine",
    - on 8 December, open Sam's sheet from the trip's menu, and confirm it names the trip, Sam, and
      6 to 13 December
    - confirm it lists the stay, with `K7Q2ZP`, and the flight, with Sam's seat, and neither the
      tour nor the train
    - confirm it lists 8 to 13 December, with Chile on each, and the hike on 10 December with its
      address, and not 7 December
    - confirm it shows the embassy's number under Chile, and not the museum
    - confirm it lists every member, with the admin marked, and lines to write numbers on
    - as a traveller with no access to the calendar or to Chile, confirm their sheet lists no day,
      and no Emergency Info for Chile

> **What does this buy?** A traveller whose phone is lost, stolen or flat still has their stays,
> their flights, their references and the numbers to call, on paper, with nothing on it another
> traveller's screens would not show them (`WEB-F2`, `ACC-F5`, `ACC-F8`).

> **Why only Emergency Info, and not the country pages whole?** A trip's research would run to many
> pages of paper. The embassy and the emergency numbers are what a traveller with no phone needs.

### WEB:SCREENS-F24 — The sheet prints with nothing of the screen around it, with or without a connection

The sheet opens with no connection, from the trip's copy on the device, and says when the copy was
last brought up to date. Printed, it holds the sheet alone: no bar, no menu and no button. A link in
its text prints with its address written out, and it fits the width of a sheet of A4 or Letter
paper. ^web-screens-f24

- **Verification:** on the trip of `WEB:SCREENS-F23`,
    - with the device offline, open Sam's sheet, and confirm it opens, saying when the trip was last
      brought up to date
    - print it, and confirm the trip's bar, its menu, the offline line and the button to print are
      not printed
    - put a link to a website under Chile's Emergency Info, print the sheet, and confirm the link's
      address is printed beside its text
    - confirm nothing printed is wider than a sheet of A4 paper or of Letter paper
    - on an iPhone and on a computer, press Print, and confirm the device's own printing opens

> **What does this buy?** A traveller prints their sheet the evening before leaving, wherever they
> are, and the paper reads as a page, not a screen (`WEB-F2`).

### WEB:SCREENS-F25 — Travel advice has a screen of its own, the same on every trip, and reads with no connection

Travel advice has a screen of its own, which the list of trips and every trip's menu link to. It
holds the same advice whichever trip is open: what to do before going, at the border, in packing,
in eating and drinking safely, and if a passport is lost. The advice comes with each version of the
web app, so it opens with no connection. Each of its links opens in a new tab. ^web-screens-f25

- **Verification:** as a traveller on two trips,
    - open the advice from the list of trips, and confirm it shows Before you go, At the border,
      Packing, Eating and drinking safely, and If your passport is lost, in that order
    - open it from each trip's menu, and confirm it shows the same advice
    - confirm each of its links opens in a new tab
    - close Itinero, take the device offline, open the advice, and confirm it is shown whole

> **What does this buy?** Advice a traveller needs on every trip, such as what to do about a lost
> passport, is written once and at hand on the road, rather than copied into a page of each trip
> (`PLN-NR4`).

> **Why kept with the web app, not in a trip?** Every page belongs to one trip. The advice is the
> same for every trip and every traveller, so it ships with the web app, and changes with a new
> version of it.

### WEB:SCREENS-F26 — On a phone, the calendar shows a month as a grid of weeks, and the chosen day below it

On a phone, the calendar shows a month at a time, as a grid of weeks, seven days to a row, Monday
first. Each day of the trip has a cell holding its date, a dashed band where a stretch covers it,
and a mark for each firm item and booking. A tap on a day shows its countries, stretches, firm items
and bookings below the grid, as a computer shows each day, and a traveller with edit access adds and
changes them there. The calendar opens at today where the trip covers it, and otherwise at the
trip's first day. ^web-screens-f26

- **Verification:** on a phone 360 pixels wide, on a trip from 28 November to 20 December, with
  Chile pencilled from 1 to 10 December, a firm item on 4 December, a booked flight on 5 December,
  and the device's clock on 3 December,
    - open the calendar, and confirm it shows December, with 3 December marked as today and chosen,
      and nothing to scroll sideways
    - confirm Tuesday 1 December is in the second column, with 8 December below it
    - confirm 2 December's cell shows a dashed band, 4 December's and 5 December's a mark each, and
      no cell shows a card
    - tap 5 December, and confirm Chile and the flight show below the grid
    - add a firm item to 5 December, and confirm its cell shows two marks
    - tap 10 December, drag Chile's end onto 12 December's cell, and confirm Chile ends on 12
      December
    - go back a month, and confirm November offers only 28 to 30 November, and no month before it
    - widen the window to a computer's, and confirm every day shows its cards, one week to a row

> **What does this buy?** A traveller planning on a phone sees the shape of the trip at a glance:
> how long each stretch lasts, which days fall on a weekend, and which are already full, without
> scrolling past every day (`PLN-F1`, `PLN-F5`).

### WEB:SCREENS-F27 — The calendar tints each day with the colours of its countries, the same on every device

Each country on a trip's calendar has a colour of its own, the same on every device, and the
calendar tints each day with the colours of the countries covering it. A day in two countries shows
both, side by side. Each country's name stays beside its colour, and the text on a tint can be read,
in the light theme and the dark. ^web-screens-f27

- **Verification:** on a trip with Chile pencilled from 1 to 5 December, then Argentina from 5 to 9
  December, and Bariloche, in Argentina, from 6 to 7 December, in the light theme and then the dark,
    - on a computer, confirm 2 December is tinted one colour, 7 December another, and 12 December
      not at all
    - confirm 5 December shows both colours, Chile's first, and names Chile and Argentina, each
      beside its colour
    - confirm Bariloche's stretch is drawn in Argentina's colour
    - on a phone of another traveller granted the calendar, confirm each day is tinted as on the
      computer
    - confirm each colour stands at least 3:1 against the background and against its own tint, and
      the text and the accent colour at least 4.5:1 against every tint

> **What does this buy?** A traveller reading the calendar sees at a glance which stretch of the
> trip is in which country, and where it crosses a border, without reading each day's line of
> countries (`PLN-F2`).

> **Why the same on every device?** Travellers planning together talk of "the blue days". A colour
> that changed from one phone to another would mislead them.

### WEB:SCREENS-F28 — A traveller granted the calendar hides it, trip by trip, on the device

The settings list each trip the traveller is granted the calendar on, with a switch for each that
shows or hides it. A hidden calendar leaves the trip's bar, and its address opens the home page, as
for a traveller with no access. The home page and the sheet to print are unchanged. The choice is
the device's, holds with no connection, and is forgotten on signing out. A traveller granted the
calendar on no trip sees no such list, and a trip whose grant is taken away leaves it. ^web-screens-f28

- **Verification:** as a traveller granted the calendar on Patagonia and on Peru,
    - open the settings, and confirm both trips are listed, each with its calendar shown
    - hide Patagonia's, and confirm its bar has no calendar, its calendar's address opens its home
      page, and Peru's bar still has a calendar
    - open Patagonia's sheet, and confirm it still lists the traveller's days
    - close Itinero, take the device offline, open Patagonia, and confirm its bar has no calendar
    - with the device still offline, show Patagonia's calendar in the settings, and confirm its bar
      has a calendar again
    - have an admin take away the calendar on Peru, and confirm Peru leaves the list
    - hide Patagonia's calendar, sign out and back in, and confirm its bar has a calendar
    - as a traveller granted the calendar on no trip, confirm the settings show no such list

> **What does this buy?** A traveller who plans from the pages and the bookings alone keeps the bar
> of a trip to what they use, without asking an admin to take a grant away (`ACC-F5`).

> **Why on the device, not with the account?** The choice needs nothing online, so it holds with no
> connection, as the clock and date order do. A traveller who wants the calendar on a computer but
> not on a phone can have both.

### WEB:SCREENS-F31 — A traveller shares a template, or stops sharing it, and the library marks each shared

The screen of each of the traveller's templates says whether it is shared, and, while the device is online, shares it with everyone on the traveller's
trips, or stops sharing it. The library marks each template the traveller shares. ^web-screens-f31

- **Verification:** as a traveller with the templates Before leaving and A day out,
    - open Before leaving, and confirm it says only they see it
    - share it, and confirm it says it is shared, and the library marks it shared
    - share A day out from its screen, and confirm it says it is shared
    - stop sharing Before leaving, and confirm the library no longer marks it
    - with the device offline, confirm A day out says it is shared, and no control shares or stops
      sharing

> **What does this buy?** A traveller chooses which lists the travellers they plan with see, and
> always knows which they are (`PLN-F20`).

### WEB:SCREENS-F32 — The library shows the templates trip-mates share, to read, copy and start from, and never to change

The library lists the templates the traveller's trip-mates share, under the heading Shared with
you, grouped by each trip-mate's name. Each opens on a screen that shows it, says who shares it,
and, while the device is online, copies it into the traveller's own templates, with no control that
changes it. Starting a checklist on a trip offers each template a trip-mate shares, with their
name, after the traveller's own. ^web-screens-f32

- **Verification:** with a traveller sharing Before leaving and A day out, and keeping Packing
  unshared, on one trip with a second traveller and on another with a third,
    - as the second and the third traveller, confirm the library lists the two under From and the
      first traveller's name, and not Packing
    - as the second traveller, start a checklist on the trip from Before leaving, and confirm it
      holds its items
    - open Before leaving, confirm it says who shares it and offers no control that changes it,
      copy it, and confirm the copy is the second traveller's, and unshared
    - as the first traveller, add an item to Before leaving, and confirm the second traveller's
      library shows it, while the checklist started from it is unchanged
    - stop sharing Before leaving, and confirm the library no longer lists it, while the copy stays
    - with the second traveller's device offline, confirm A day out shows as last caught up, and
      offers no copy
    - remove the second traveller from the trip, and confirm their library lists no shared template

> **What does this buy?** A traveller borrows the lists of the travellers they plan with, at the
> moment they start a checklist (`PLN-F20`).

### WEB:SCREENS-F33 — A trip's creator sets the text its pages start with, as they create it and beside its dates

The form for a new trip offers the template each of its country's pages starts with, and the
trip's page template, each opening as Itinero's own, for the traveller to rewrite before the trip
is created. A template left as it opened is Itinero's. The trip's home page shows its creator
whether a new page starts with their own template or Itinero's, beside the trip's dates. There,
while the device is online, the creator rewrites the page template, or puts Itinero's back. No other
traveller on the trip is offered either control. ^web-screens-f33

- **Verification:** with a second traveller who may edit the trip,
    - open the form for a new trip, and confirm both templates hold Itinero's
    - create a trip visiting Chile, with a template of the creator's own for each, and confirm the
      page Chile holds the first, and the form for a new page holds the second
    - on the home page, rewrite the page template, and confirm a page made before is unchanged
    - as the second traveller, confirm the form for a new page holds the new template, and the home
      page offers no way to change it
    - as the creator, put Itinero's template back, and confirm it is saved
    - with the creator's device offline, confirm the home page offers no way to change it

> **What does this buy?** The traveller who starts a trip lays out its research once, for every
> traveller on it (`PLN-F21`).

> **Why only as the trip is created, for a country's page?** Each country's page is made with the
> trip, so no page would start from a template set later (ADR-0030, a trip's creator sets the text
> its pages start with).

### WEB:SCREENS-F34 — The booking form chooses the page a booking names, and the calendar shows it on the booking's card

The form for a booking of every kind offers the trip's pages the traveller may see, with No page
first, and names the page chosen. A booking's card on the calendar shows the page it names, which
opens it, as a firm item's does. Where the traveller may not see the page, the card says it is not
available, without its title, and the booking's form keeps the page named. ^web-screens-f34

- **Verification:** on a trip with a page Puerto Natales, and a second traveller granted the
  calendar,
    - add a stay naming both travellers and the page Puerto Natales, and confirm the stay shows the
      page
    - on the calendar, confirm the stay's card shows Puerto Natales, which opens the page, and the
      card still opens the stay
    - as the second traveller, with no access to the page, confirm the card says the page is not
      available, without its title
    - as the second traveller, change the stay, and confirm it still names the page

> **What does this buy?** A booking links to the research about its place, as a firm item does
> (`BKG-F4`).

### WEB:SCREENS-F35 — A new firm item that is booked is saved as a booking alone, keeping what was typed

The form for a new firm item offers This is booked. Where the traveller ticks it, the form leads to
the booking form of the matching kind, filled in with what was typed, and says that only the
travellers the booking is for and the admins will see it. Saving there adds a booking alone, which
the calendar shows on its days, and no firm item. ^web-screens-f35

- **Verification:** on the calendar of a trip,
    - add a bus from Punta Arenas to Puerto Natales at 13:00 on 9 December, tick This is booked, and
      confirm the journey's form holds the bus, both places and the time, and says who will see it
    - reload the form, and confirm it still holds them
    - save it, and confirm the trip holds the journey, naming only the traveller, and no firm item,
      and the calendar shows the journey on 9 December

> **What does this buy?** A traveller adding from the calendar what they have booked records it
> once, as a booking, without leaving for the bookings page (`PLN-F22`, ADR-0031, a firm item that
> is booked becomes a booking).

> **What is the matching kind?** A flight for travel by plane, a journey for a train, a bus, a
> ferry or a car, and otherwise an activity, which the traveller may change to a stay.

### WEB:SCREENS-F36 — A firm item on the calendar is made a booking, which takes its place

The form of a firm item already on the calendar offers Make it a booking, to a traveller who may
change the calendar. It opens the booking form of the matching kind, filled in from the item, which
says the item will leave the calendar, and who will see the booking. Saving replaces the item with
the booking in one change. A refusal leaves the item on the calendar, and is shown on the form.
Where another traveller changed the item meanwhile, the form shows the item as it now
stands. ^web-screens-f36

- **Verification:** on a trip with a museum visit and a tour as firm items, a second traveller who
  may only view the calendar, and a third on the trip,
    - make the museum visit a booking, and confirm the activity's form holds its title, its time and
      its page, names only the traveller, and says the visit will leave the calendar
    - save it, and confirm the calendar shows the activity, and not the visit
    - make the tour a booking naming the third traveller, remove them from the trip before saving,
      and confirm it is refused, with the reason, and the tour stays on the calendar
    - make the tour a booking, have the tour changed meanwhile, and confirm saving shows the tour as
      it now stands, and saving again replaces it
    - as the second traveller, confirm the calendar offers no way to make an item a booking, and the
      booking form, reached by its address, is refused, with the item still on the calendar

> **What does this buy?** A traveller who booked something entered as a firm item never types it
> again, and the trip never holds both, or neither (`PLN-F22`, ADR-0031).

### WEB:SCREENS-F37 — A traveller approves or refuses an assistant asking to connect, signing in first

An assistant asking to connect opens a screen of the web app in the traveller's browser. Signed
out, the traveller signs in first, and returns to it. The screen names the assistant, what it will
be able to read and change, and the host its access is sent to, and says when that host is the
traveller's own computer. Approving or refusing returns the browser to the assistant, which is told
which. A request that is not valid is refused, with the reason, and offers no approval. ^web-screens-f37

- **Verification:** on a computer, with a traveller on a trip, signed out,
    - start connecting a client as Claude Code does, and confirm the browser asks the traveller to
      sign in, then shows the screen naming Claude Code, the host `localhost`, and that it is a
      program on this computer
    - approve it, and confirm the client is given a code, takes its tokens with it, lists the tools,
      and reads the trip with them
    - start connecting a second client, refuse it, and confirm the client is told it was refused,
      and given no code
    - open the screen with a request naming no registered client, and confirm it is refused, with
      the reason, and offers no approval

> **What does this buy?** A traveller connects Claude Code from the browser it opens, in a few
> taps, and sees which program they are letting in (`ACC-F15`, ADR-0032, Claude reaches a trip
> through Itinero's own MCP server, signed in with OAuth).

### WEB:SCREENS-F38 — The settings list each assistant connected, and disconnect one

The settings list each assistant connected to the traveller's account, with when it was connected
and last used, and say when none is. Disconnecting one asks first, and the assistant's next request
is refused. ^web-screens-f38

- **Verification:** on a computer, with a traveller signed in,
    - confirm the settings say no assistant is connected
    - connect a client as Claude Code does, and confirm the settings list Claude Code, connected
      today
    - disconnect it, and confirm the settings ask first, then say no assistant is connected, and the
      client's next request to the tools is refused

> **What does this buy?** A traveller sees every program that can act as them, and cuts any off at
> once (`ACC-F15`).

### WEB:SCREENS-F39 — A page of instructions for using Itinero with Claude reads without signing in

A page of the web app says how to use Itinero with Claude: what Claude may read and change, the
command that adds Itinero to Claude Code and the approval that follows, how to ask Claude to
research a trip, how to disconnect it, and that text Claude reads can carry instructions meant for
it. It reads without signing in, and the settings and the screen that approves a connection link
to it. ^web-screens-f39

- **Verification:** on a phone, signed out,
    - open the page, and confirm it shows, under its five headings, with the command that adds
      Itinero to Claude Code
    - on a computer, signed in, confirm the settings and the screen that approves a connection each
      link to it

> **What does this buy?** A traveller learns how to connect Claude, and what to watch for, before
> they connect it (ADR-0032).

---

## Non-functional requirements

### WEB:SCREENS-NFR1 — The home page is drawn quickly from the device's copy

Given a trip's copy holding 500 pages and 300 bookings, the screens draw its home page within 500
milliseconds, on a phone. ^web-screens-nfr1

- **Verification:** on such a phone, with no connection,
    - open the trip ten times, and confirm the home page is drawn within 500 milliseconds of its
      copy being given each time

> **What does this buy?** With the shell and the trip store, a trip opens within two seconds
> (`WEB-NFR1`).

### WEB:SCREENS-NFR2 — The map of country borders is small

The map of country borders the home page uses is at most 500 kilobytes, compressed as it is sent. ^web-screens-nfr2

- **Verification:**
    - measure the map as the web app serves it, and confirm it is at most 500 kilobytes

> **What does this buy?** The first download stays within 3 megabytes (`WEB-NFR2`).

---

## Non-requirements

| Identifier | The screens do not | Because |
|---|---|---|
| **WEB:SCREENS-NR1** | Show any language but English | Itinero is in English alone, for now (`WEB-NR6`) |
| **WEB:SCREENS-NR2** | Show a map of the trip, or of where a booking is | A map needs a connection and a service to draw it. Places are text |
| **WEB:SCREENS-NR3** | Link to the page for the city the phone is in | Finding the city is future work (`WEB-NR7`) |
| **WEB:SCREENS-NR4** | Run any HTML written in a page's text | A page's text could otherwise run code on another traveller's device |

^web-screens-nr
