# The tools component

What the component `planner/tools` promises to assistants, and through them to travellers. The
tools component is Itinero's MCP server: the tools an assistant, such as Claude Code, uses to read
and change the trips of the traveller who connected it. The component registry, `components.md`,
gives it the prefix `PLN:TOOLS`.

Two roles appear below. The traveller is the role `requirements/README.md` defines. An assistant is
a program that acts for a traveller outside Itinero's own app, connected to their account as
`access/connections` promises (ADR-0032, Claude reaches a trip through Itinero's own MCP server,
signed in with OAuth). A tool is one read or change an assistant asks for by name, with its inputs.

---

## Functional requirements

### PLN:TOOLS-F1 — Every tool acts as the connection's traveller, and no more

Each tool reads and changes a trip as the traveller who connected the assistant. It gives only what
the traveller may see, and refuses a change the traveller may not make, saying why, as the app
would refuse it. A trip the traveller is not on, or has been removed from, is refused, and nothing
of it is given. ^pln-tools-f1

- **Verification:** against the tools component, with a trip whose creator, an editor and a viewer
  each have an assistant connected,
    - list each traveller's trips, and confirm each is given the trip, and a traveller not on it is
      given none, and refused when they name it
    - as the viewer, add a page, read the calendar they may not see, and pencil in a stretch, and
      confirm each is refused, with the reason
    - hide a page from the viewer, and confirm their assistant is given neither the page nor its
      title
    - remove the editor from the trip, and confirm their assistant is refused the trip

> **What does this buy?** A traveller lets an assistant work on their trips without its seeing or
> changing more than they themselves could (`PLN-F23`, `ACC-NFR1`).

### PLN:TOOLS-F2 — An assistant reads and changes a trip's pages

An assistant reads a trip's pages as a tree, and each page's text, and adds, renames, rewrites,
moves and deletes pages. A rewrite of a page that changed since the assistant read it is refused,
with the page's text as it stands. A move that would let more travellers see a page is refused with
their count, until the assistant says the traveller agreed to it. A deleted page goes to the
graveyard. A page added with no text starts as one added in the app does. ^pln-tools-f2

- **Verification:** against the tools component, on a trip with an editor's assistant,
    - add a page and one beneath it, and confirm the tree shows both, without their text
    - read the page beneath, rename it and rewrite it, and confirm it reads back changed
    - rewrite it from the revision first read, and confirm it is refused, with its text as it stands
    - move it to the top of the trip, delete the first, and confirm the first is in the graveyard
    - add a page with no text, and confirm it starts with the trip's page template, or the starting
      text where the trip has none
    - as an admin, move a page from beneath a page hidden from a traveller, and confirm it is
      refused with the count 1, then passes once 1 is agreed

> **What does this buy?** An assistant writes up research as the trip's pages, and keeps them in
> order, as a traveller would (`PLN-F23`).

### PLN:TOOLS-F3 — An assistant reads a trip's calendar, and adds and changes its stretches and firm items

An assistant reads a trip's calendar: its dates, each traveller's own dates, its stretches and its
firm items. It pencils in a stretch, moves one to other dates or another place, and adds and changes
firm items, travel among them. A change of a firm item that changed since the assistant read it is
refused. A stretch or a firm item the calendar refuses is refused with the calendar's own reason. ^pln-tools-f3

- **Verification:** against the tools component, on a trip with an editor's assistant,
    - pencil in a stretch in Puerto Natales, move it, and place it in El Calafate, and confirm the
      calendar gives it so
    - add a bus as a firm item, change it to a day alone with an address, and confirm the calendar
      gives it so
    - change it from the revision first read, and confirm it is refused
    - add a firm item at a time not in Itinero's form, and a stretch in a country that does not
      exist, and confirm each is refused, with the reason

> **What does this buy?** An assistant that works out a route sets it down on the calendar
> (`PLN-F23`).

### PLN:TOOLS-F4 — An assistant reads the bookings its traveller sees, and adds and changes bookings

An assistant reads the bookings of a trip its traveller may see, and adds and changes bookings of
every kind, each for the travellers it names. A change of a booking that changed since the
assistant read it is refused, and a booking naming a traveller who is not on the trip is refused. ^pln-tools-f4

- **Verification:** against the tools component, on a trip with an editor, a viewer and an admin,
  each with an assistant,
    - as the editor, add a stay naming them, and confirm it reads back
    - change its name, and confirm the admin reads it changed, and the viewer reads no booking
    - change it from the revision first read, and confirm it is refused
    - as the admin, add a booking naming a traveller not on the trip, and confirm it is refused
    - as the viewer, add a booking naming them, and confirm it is refused

> **What does this buy?** An assistant that reads a confirmation sets the booking down on the trip,
> for the travellers it is for (`PLN-F23`).

### PLN:TOOLS-F5 — No tool changes who is on a trip, a grant, an account or a checklist

The tools component offers tools for a trip's pages, calendar and bookings alone. None changes a
trip's members, its invitations, any traveller's access, an account, or a checklist or template. ^pln-tools-f5

- **Verification:** against the tools component,
    - list the tools offered, and confirm none reads or changes members, invitations, grants,
      accounts, checklists or templates

> **What does this buy?** A page a traveller or a site wrote cannot trick an assistant into letting
> someone into a trip, or into changing what anyone may see (ADR-0032).

---

## Non-functional requirements

### PLN:TOOLS-NFR1 — A released tool keeps its name and its inputs

Once a tool is released, it keeps its name, the names of its inputs, and which of them are
required. A tool that must change in a way an assistant already using it would misread is offered
as a new tool, beside the old one. ^pln-tools-nfr1

- **Verification:** against the tools component,
    - list the tools offered, and confirm their names, inputs and required inputs are those released
    - start a session, and confirm the server gives its name and its version

> **What does this buy?** An assistant set up once keeps working while the app changes (ADR-0032).

---

## Non-requirements

| Identifier | The tools component does not | Because |
|---|---|---|
| **PLN:TOOLS-NR1** | Remove a stretch, a firm item or a booking | A connection adds and changes them. Removing one is left to the traveller in the app, for now |
| **PLN:TOOLS-NR2** | Restore a page from the graveyard | Only an admin restores a page, in the app |
| **PLN:TOOLS-NR3** | Rename a trip, or set its dates or a traveller's own dates | These belong to the trip's creator and its travellers, in the app |
| **PLN:TOOLS-NR4** | Decide what a traveller may do | `access/permissions` decides, through the trip host, as for the app |

^pln-tools-nr
