# ADR-0030 — A trip's creator sets the text its pages start with

- **Status:** Accepted
- **Date:** 2026-12-02
- **Scope:** planner, access, web

## Problem

A trip's pages are where its travellers write up their research by hand, one page for each country
and each city. A new page starts with text a traveller then fills in: headings such as General Info
and Things to Do. Each country chosen for a new trip gets a page of its own when the trip is
created, and every other page is added later, by any traveller who may change the trip.

A group researching one trip wants every page laid out the same way, so each piece of research is
in the same place on each page. A layout each traveller chooses page by page does not give that: a
trip's pages end up laid out however each traveller last chose. A country's page is made before
anyone chooses anything, so no choice made in the form for a new page reaches it.

Itinero's own text also needed to change. Travellers wanted a short guide at the top of each page to
how research is written there, and a country's page laid out for what is the country's alone:
crossing the border, money, phones and health.

> [!NOTE]
> **History.** Each traveller kept page templates of their own, outside any trip, and could share
> them with the travellers on their trips. The form for a new page offered Itinero's headings, then
> each of the traveller's templates, then each one a trip-mate shared (ADR-0028, a new page can start
> from one of its traveller's own page templates, and ADR-0029, a traveller can share a template with
> the travellers on their trips). Tried on a trip, it gave no group one layout.

## Decision

This record supersedes ADR-0028 and ADR-0029. Everything ADR-0029 decides about checklist
templates stands, as the section below on checklist templates restates.

**A trip holds the text its pages start with, and only its creator sets it.** The creator is the
traveller who created the trip, and the access system gives every trip exactly one. There are two
texts:

- **The country template** is the text each country's page starts with. Those pages are made when
  the trip is created, so the creator sets it in the form that creates the trip, and only there.
- **The page template** is the text every other page starts with, such as a city's. The creator
  sets it in the form that creates the trip, and changes it afterwards beside the trip's dates.

Admins set neither. Every other traveller on the trip starts their new pages from the page template,
and is offered no way to change it.

**Itinero's own texts are the default.** A creator who leaves a template as it opens creates the
trip with Itinero's text. Both of Itinero's texts open with a formatting guide: how to label where a
piece of research came from, how to mark it unconfirmed, how to note a follow-up, and how to write a
link and a heading. A rule follows it, then the headings:

- For a page: General Info, Things to Do, Places to See, Food to Eat, Nightlife, Getting Around and
  Notes.
- For a country's page: Travel and Transport, General Info, Cultural Info, Notes, then Emergency Info
  with the embassy and the local services beneath it. Each heading below the first level carries a
  line saying what goes under it.

**A copy stands alone.** A page copies the template's text when it is made. Changing the page
template never changes a page already made, and changing a page never changes the template.

**Travellers keep no page templates of their own.** A traveller's library of templates outside any
trip holds checklist templates alone. The page templates libraries held are deleted, a shared one
included.

**Checklist templates are shared as ADR-0029 decided.** A traveller shares any checklist template
of theirs with every member of each trip they are on, and stops sharing it when they choose.
Membership of a trip decides who sees a shared template, so a member who leaves the trip sees it no
more. A trip-mate starts a checklist from it, or copies it into their own library, and never
changes it. A checklist on a trip is never shared. A copy stands alone.

## Consequences

- A group researches under one layout, set once by the traveller who created the trip, and every
  page added to the trip starts from it, whoever adds it.
- The country template cannot be changed once the trip is created, since every page it starts is
  made then. A creator who wants a different layout on a country's page rewrites the page.
- A trip's page template is part of the trip. Every traveller on the trip is given it with the trip,
  and reads it with no connection, as the rest of the trip. Setting it needs a connection, as every
  change to a trip does (ADR-0004, a trip is read-only offline).
- The trip host holds the page template, and its changes are refused for everyone but the trip's
  creator. `spec/planner/trip-host.md` must move with this record.
- The pages component gives Itinero's two texts, and holds a template's text to the same limit as a
  page's. `spec/planner/pages.md` must move with this record.
- The library holds no page template, and drops the column of its table that told the two kinds
  apart. `spec/planner/library.md` must move with this record.
- The web app's form for a new trip, its home page and its form for a new page change, and a
  device's copy of a trip holds the page template. The device's database drops the page templates
  it kept. `spec/web/screens.md` and `spec/web/trip-store.md` must move with this record.
- A traveller who kept page templates loses them. Itinero was in its first trials, and the page
  templates held were few.
- A trip created before this record has no page template of its own, and its new pages start with
  Itinero's text.
- A creator cannot hand the setting on, since a trip's creator cannot be changed (`ACC-NR4`).

## Alternatives considered

- **Page templates kept beside the trip's, as a choice in the form for a new page.** It keeps two
  ways to start a page, and a group's layout still depends on what each traveller chooses.
- **Letting every admin set the templates.** A trip can have several admins, and the layout would
  change with whichever admin changed it last.
- **A country template changeable after the trip is created.** No page would ever start from it,
  since country pages are made only with the trip.
- **Rewriting each page still holding the old template when the template changes.** It changes
  pages a traveller may be part way through, and needs a rule for when a page counts as untouched.
