# ADR-0029 — A traveller can share a template with the travellers on their trips

- **Status:** Proposed until TODO-50 is done
- **Date:** 2026-11-30
- **Scope:** planner, access, web/screens

## Problem

Each traveller's checklists and templates are their own, and no other traveller sees them, admins
included (ADR-0024, a traveller's checklists are their own, and start from templates kept outside
any trip). A traveller's page templates are kept the same way (ADR-0028, a new page can start from
one of its traveller's own page templates).

Travellers who plan together want to learn from each other's lists. A beta tester asked on
2026-11-26, in [issue 35](https://github.com/jamesberrypersonal/itinero/issues/35), to share a
checklist with everyone on the trip, so others could see what they check before leaving and
borrow from it. A group that researches under one layout wants each traveller's new pages to start
from it, without each traveller saving the layout as a template of their own.

Sharing a checklist itself runs into its ticks, which are about one traveller. Others would need to
be told whether they may tick it, and whether they see its owner's ticks.

## Decision

This record supersedes ADR-0024 once it is accepted. Everything ADR-0024 decides stands, except
that a library is no longer seen by its traveller alone.

**A traveller can share any template of theirs**, a checklist template or a page template. A
template is not shared until its traveller shares it, and they can stop sharing it at any time. A
checklist on a trip is never shared: a traveller who wants to share one saves it as a template
first, and shares that.

**A shared template is seen by the travellers on its traveller's trips.** Every member of each trip
its traveller is on sees it, with its traveller's name, for as long as both are on the trip. No one
else sees it: nothing is shared with every traveller on Itinero, and nothing is shared with a trip
the traveller has left.

**Others use a shared template, and never change it.** A trip-mate starts a checklist or a page from
it, as from a template of their own, or copies it into their own library. Only its traveller
changes it, renames it or deletes it.

**A copy stands alone**, as ADR-0024 and ADR-0028 keep it. A trip-mate always sees a shared
template as it now stands, and a checklist, page or template made from it never changes with it. A
template that stops being shared, or is deleted, leaves every copy as it is.

**A shared template is on the device with no connection**, as the traveller's own library is.

## Consequences

- A traveller shares a checklist without sharing its ticks, and a trip-mate borrows it without
  being able to tick or change it.
- A group keeps one layout for its pages, in one traveller's shared page template, and every
  trip-mate starts pages from it.
- A traveller on two trips with different groups shares a template with both. A traveller who wants
  a template seen by one group alone does not share it.
- The library's promise that nothing of it leaves its traveller holds only for templates not
  shared. The online side gives a traveller the shared templates of the members of their trips, and
  follows each trip's members to know whose.
- The access system holds no grant for a template. Membership of a trip decides who sees a shared
  one, and an admin can neither hide nor change it.
- A copied template counts towards the copier's limit on templates.

## Alternatives considered

- **Sharing a checklist on a trip, as the issue first proposed.** Each sharer's ticks would have to
  be shown or hidden, and a list kept on a trip helps no one planning the next.
- **Sharing a template with every traveller on Itinero.** Itinero is by invitation. A template open
  to all would need a way to find, report and remove what others share, for a request that asked
  only for the trip's members.
- **Sharing a template with one chosen trip.** It keeps a template from one group, but asks for a
  choice of trips at each share, where a template is a list or a layout rarely kept from anyone a
  traveller travels with.
- **Letting trip-mates change a shared template.** A traveller's own template could change under
  them, and a template would need a rule for whose change wins.
- **Shared templates kept on the trip**, as a trip's pages are. Each new trip would start with none,
  and the access rules of a trip's templates would need deciding.
