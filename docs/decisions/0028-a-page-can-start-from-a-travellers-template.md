# ADR-0028 — A new page can start from one of its traveller's own page templates

- **Status:** Proposed until TODO-57 is done
- **Date:** 2026-11-30
- **Scope:** planner, web/screens

## Problem

Every new page starts with the same headings: General Info, Getting Around, Things to Do, Places
to See, Food to Eat and Nightlife, and Emergency Info on a country's page (`PLN:PAGES-F11`). They
are fixed in the code, so no traveller can change them. A group that researches under headings of
its own rearranges every new page by hand, or copies the text of a page it keeps as a template.
A beta tester asked for templates of their own on 2026-11-27, in
[issue 42](https://github.com/jamesberrypersonal/itinero/issues/42).

## Decision

**A traveller keeps page templates of their own.** A page template is a title and a text in
Markdown, the plain-text format the pages use, held to the same limits as a page's title and text
(`PLN:PAGES-F2`). It belongs to the traveller's account and to no trip. It is kept in their library
beside their checklist templates, in `planner/library`, and only they see and change it (ADR-0024,
a traveller's checklists are their own, and start from templates kept outside any trip).

**The form for a new page offers a choice.** It starts with the built-in headings, as it does
today, and lets the traveller choose one of their page templates instead, at the top of the trip
or beneath another page. Choosing one replaces the form's text with the template's.

**A copy stands alone.** A new page copies the template's text when it is made. Changing the
template never changes a page already made from it, and changing the page never changes the
template.

**A traveller can save a page as a template.** A traveller who may see a page can save its text as
a new page template of their own. A group's layout kept on a page reaches each traveller who saves
it.

**Templates are managed where checklist templates are.** A traveller adds, renames, changes,
orders and deletes their page templates in the web app's screen of their templates. A delete asks
first, and is for good, as a checklist template's is.

## Consequences

- The built-in headings stay, and remain the form's starting text. A traveller with no page
  templates sees the form as it is now.
- A new trip's country pages still start with the built-in headings, since a trip is made before
  any traveller chooses (`PLN:PAGES-F6`).
- A traveller's page templates carry across every trip they plan, and are on their phone with no
  connection, as their library is. Making a page still needs a connection (ADR-0004, a trip is
  read-only offline).
- A template is shared only as ADR-0029 (a traveller can share a template with the travellers on
  their trips) gives. Without it, a group that wants one layout keeps it on a page, and each
  traveller saves it as a template of their own.
- The access system holds no grant for a template: whatever signs a traveller in gives them their
  own templates, and no one else's.
- A template is not a page, so it is never in a trip's tree, its search or its home page.
- `planner/library` holds page templates beside checklist templates. `spec/planner/library.md`, the
  web app's screens and their requirements must move with this record.

## Alternatives considered

- **Templates as pages of the trip**, found by title, as the issue first proposed. Everyone on the
  trip would share them, but each new trip would start with none, a renamed template would quietly
  stop being used, and a template would show in the trip's search and home page as research.
- **Templates both in the library and on the trip.** It gives a group a shared template, but needs
  both built and specified, and the access rules of a trip's templates decided, for what saving a
  page as a template already gives.
- **Letting a traveller rewrite the built-in headings.** It gives one layout for every page, where a
  group may want one for a country and another for a city.
- **A page that follows its template.** A change to a template would rewrite pages already
  written, and could remove a traveller's research.
