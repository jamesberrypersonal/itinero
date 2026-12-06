# ADR-0027 — A trip's sheet to print holds each traveller's bookings, plan and emergency details

- **Status:** Accepted
- **Date:** 2026-11-29
- **Scope:** web/screens

## Problem

A traveller whose phone is lost, stolen or flat has no copy of their trip. Reading a trip with no
connection covers a phone that is offline, not one that is gone (ADR-0004, a trip is read-only
offline). Their dates, their stays, their flight numbers and their booking references, and the
numbers to call for help, each sit on a screen of their own: the bookings page, the calendar and the
country pages.

Nothing in the web app is laid out for paper. Printing a screen prints its bar, its menu and one
booking at a time. A sheet could take the trip whole, but a trip's pages of research would run to
many pages of paper, and hold far more than a traveller needs when their phone is gone. Each
traveller also sees a trip differently: their own bookings, the calendar only where an admin grants
it, and only the pages they may see (ADR-0013, a trip's bookings have a page of their own, and its
calendar is seen only by the travellers an admin chooses).

## Decision

**Each traveller prints a sheet of their own, from their copy of the trip.** The sheet holds only
what that traveller may see, so printing it shows nothing a screen would not. It is printed with the
browser's own printing, which also saves it as a PDF, and it is drawn from the copy on the device,
with or without a connection.

**It holds, in this order:**

- the trip's name, the traveller's name and their own dates, and when the copy was last brought up
  to date
- the traveller's bookings not yet over, each with its times, its place, its reference, who it is
  booked with, and the seats that are theirs. A booking's notes and its link are left off
- for a traveller granted the calendar, each of their days not yet over, with its countries, its
  stretches and its firm items, each firm item with its address
- the Emergency Info of each of the trip's country pages the traveller may see: the text under that
  heading alone, as the travellers wrote it
- the trip's members, with its admins marked
- a box of empty lines, for the numbers Itinero does not hold, such as someone at home, the bank
  that issued a card, and the traveller's insurance

## Consequences

- The web app's screens gain the sheet, in Milestone Web-2.5, opened from each trip's menu.
- A sheet printed before leaving is as current as the copy it came from. The sheet says when that
  was, and a traveller prints it again after a change.
- The Emergency Info on the sheet is only what the travellers wrote, since the planner holds no
  facts about a country (`PLN-NR6`). A country page with nothing under the heading prints saying so.
- A booking's notes, which may run to 4,000 characters, never fill the sheet. A traveller who needs
  them on paper prints the booking's own screen.
- A traveller's insurance, once a member's account holds it, is a candidate for the sheet, in
  Milestone Web-2.13. Until then the empty box holds it.

## Alternatives considered

- **The country pages whole.** A trip's research would run to many pages of paper, most of it of no
  use when a phone is gone.
- **Every booking of the trip, past ones included.** A sheet printed during a trip would fill with
  bookings already over, as the bookings page does not.
- **The bookings alone, with no calendar.** A traveller granted the calendar would lose where they
  sleep on the nights no booking covers. One not granted it is shown no sign of one, as on every
  screen.
- **A PDF made on the device.** A library to write PDFs would add to the web app's download, and the
  browser's printing already saves one.
- **A sheet for the whole group, made by an admin.** It would show each traveller's bookings to the
  others, which no screen does.
