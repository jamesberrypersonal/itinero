# ADR-0031 — A firm item that is booked becomes a booking

- **Status:** Proposed until TODO-60 and TODO-61 are done
- **Date:** 2026-12-06
- **Scope:** planner, bookings, web/screens

## Problem

A trip holds two things with dates: its calendar, which is the plan, and its bookings, which have a
page of their own (ADR-0013, a trip's bookings have a page of their own, and its calendar is seen
only by the travellers an admin chooses). A firm item is something decided but not booked. Once it
is booked, ADR-0013 makes it a booking, but nothing in Itinero turns one into the other.

Travellers add what they have booked from the calendar, where they are planning. The calendar's
Add to a day offers a stretch and a firm item, and nothing else, so a booked train or tour goes in
as a firm item. It never reaches the bookings page, the home page's bookings for today and next, or
the sheet to print, and its reference and its link have nowhere to go. A traveller who is not
granted the calendar never sees it at all.

## Decision

**The firm item's form asks whether it is booked.** A traveller adding a firm item ticks This is
booked, and the form becomes the booking form of the matching kind, keeping what was typed:

- travel by plane becomes a flight, and travel by train, bus, ferry or car a journey
- anything else becomes an activity, or a stay where the traveller chooses one

What is saved is a booking alone, never a firm item beside it. The calendar shows the booking on its
days, as it shows every booking.

**A firm item already on the calendar can become a booking.** Its form offers Make it a booking,
which opens the booking form of the matching kind, filled in from the item: its title, its times,
its places, its address and its page. Saving it adds the booking and removes the firm item in one
change, which the trip host applies whole or refuses whole, so the trip never holds both or
neither.

**The booking follows the bookings' rules from then on.** It names, to start, only the traveller
making it, who chooses others from the trip's members. Making a firm item a booking needs edit
access to the calendar, to remove the item, and is checked as adding the booking is.

## Consequences

- What a traveller has booked reaches the bookings page, the home page and the sheet to print,
  wherever they entered it.
- A firm item made a booking is seen only by the travellers it names and the admins, where every
  traveller granted the calendar saw it before. The form says so before it saves.
- The trip host gains a change that spans the calendar and the bookings, where every change before
  it touched one or the other. Its checks are both of theirs together.
- The firm item's form knows each booking kind's form, and the bookings package's kinds, so a new
  kind of booking means a new choice in it.
- A booking never becomes a firm item again. A booking cancelled but still planned is removed and
  added again as a firm item by hand.

## Alternatives considered

- **Saving a firm item and a booking, linked to each other.** The calendar would show the same
  thing twice, or hide one of them, and a change to either would need copying to the other.
- **A third choice in Add to a day, opening the booking form.** It is simpler, but travellers who
  pick a firm item by habit, as they do now, would never see it.
- **Making new firm items alone bookable.** The firm items already entered as bookings would have to
  be typed again by hand.
