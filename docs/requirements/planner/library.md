# The library

What the component `planner/library` promises to the components that use it, and through them to
travellers. The library holds each traveller's checklist templates online, outside any trip. It applies each change a traveller makes to one of their templates, and keeps each
of the traveller's devices up to date with their library, and with the templates the members of
their trips share. The component registry, `components.md`, gives it the prefix
`PLN:LIBRARY`.

Two roles appear below. A device is the app a traveller uses, on a computer or a phone, which the
web app provides. The traveller is the role `requirements/README.md` defines.

A template is a checklist a traveller keeps outside any trip, with a title and items in their order,
to start a trip's checklists from. `requirements/planner/checklists.md` defines checklists,
templates and the changes to them.

A traveller's library is every template they keep, listed in the order they give. A traveller's
library is their own, and only they change it. A template they share is seen by every member of
each trip they are on (ADR-0030, a trip's creator sets the text its pages start with, which keeps a
library to checklist templates and keeps their sharing). Those members are the traveller's
trip-mates: the travellers on a trip with them, neither removed.

---

## Functional requirements

### PLN:LIBRARY-F1 — A traveller adds a template to their library, empty or copied from a checklist of their own

A signed-in traveller adds a template to their library, either empty with a title, or copied from
one of their own checklists, with no item ticked. The library puts a new template after every other
it holds. It refuses a copy of a checklist that belongs to another traveller, and says
why. ^pln-library-f1

- **Verification:** on a running system, as a signed-in traveller with an empty library,
    - add an empty template titled Before leaving, and confirm the library holds it alone
    - copy the traveller's checklist Packing, from a trip, with two of its items ticked, and confirm
      the library holds Before leaving, then Packing, with no item ticked
    - copy a checklist belonging to another traveller, and confirm it is refused, with the reason

> **What does this buy?** A traveller writes the list they keep for every trip once, or keeps a list
> they improved on one trip for the next (`PLN-F17`).

### PLN:LIBRARY-F2 — A change is applied only to a template of the traveller's own

The library applies each change a traveller makes to one of their own templates, such as adding an
item or moving the template to the top. It refuses a change naming a template the traveller does
not hold, the same way whether another traveller holds it or nobody does. A refused change leaves
the library as it was, and says why. ^pln-library-f2

- **Verification:** on a running system, with the library of `PLN:LIBRARY-F1`'s verification,
    - add the item Travel insurance to Before leaving, and confirm it holds it
    - move Packing before Before leaving, and confirm the library lists Packing first
    - as another traveller, rename Before leaving by its identifier, and confirm it is refused in the
      same way as a rename of a template nobody holds, and that the template is unchanged
    - tick an item of Before leaving, and confirm it is refused, with the reason, and that the
      template is unchanged

> **What does this buy?** A traveller's library changes only as they change it (`PLN-F17`).

> **Why is a template another traveller holds refused like one nobody holds?** A refusal that told
> them apart would say that the template exists.

### PLN:LIBRARY-F3 — A traveller deletes a template for good

A traveller deletes any of their own templates. The library then holds nothing of it, and gives it
to no device again. Checklists already started from it are unchanged. ^pln-library-f3

- **Verification:** on a running system, with a trip's checklist copied from Before leaving,
    - delete Before leaving, and confirm the library no longer holds it
    - confirm the trip's checklist still holds its items and ticks
    - delete Before leaving again, and confirm it is refused, with the reason

> **What does this buy?** A traveller keeps their library to the lists they still use (`PLN-F17`).

> **Is the traveller asked first?** Yes. The web app asks before it sends a delete, since nothing
> restores a template once deleted (ADR-0024).

### PLN:LIBRARY-F4 — Each of a traveller's devices catches up on every template that changed while it was away

A device catches up on its traveller's library whenever it asks. It is given every template added
or changed since it last caught up, and learns of every template deleted since. A device that has
never caught up is given the whole library. ^pln-library-f4

- **Verification:** on a running system, with one traveller signed in on two devices,
    - on the first, add a template, change another, and delete a third
    - catch the second up, and confirm its library equals the first's
    - catch the second up again, with nothing changed, and confirm it is given no template's text
    - sign in on a third device, catch it up, and confirm it is given the whole library

> **What does this buy?** A traveller's library is the same on their phone and their computer, and a
> phone keeps a copy to read with no connection (`PLN-F17`).

> **Is a device with the library open told of a change at once?** No. A device catches up when
> Itinero opens or comes to the front, which is enough for a list one traveller changes
> (`PLN:LIBRARY-NR1`).

### PLN:LIBRARY-F5 — A traveller's library holds at most 100 templates

The library refuses a template added to a library that holds 100 templates, and says
why. ^pln-library-f5

- **Verification:** on a running system,
    - fill a traveller's library with 100 templates, add one more, and confirm it is refused, with
      the reason
    - delete one, add one, and confirm it is accepted

> **What does this buy?** A library whose every template is as large as a checklist may be stays
> small enough for a phone to keep a copy of.

### PLN:LIBRARY-F6 — A traveller's library starts with two default templates, given once

A traveller's library starts with two templates: Before leaving, then Packing, each with items to
start from and no item ticked. The library gives them once, when it makes
the library. The traveller changes and deletes each as any other template, and a deleted one never
comes back. ^pln-library-f6

- **Verification:** on a running system, as a traveller signed in for the first time,
    - catch up, and confirm the library holds Before leaving, then Packing, each with its items, none
      ticked
    - as another new traveller, add the template Flying, and confirm the library holds the two
      defaults, then Flying
    - with two devices catching up at once for the first time, confirm the library holds each
      default once
    - rename Packing and delete Before leaving, and confirm the library holds only the renamed
      Packing
    - delete Packing, add a template, and confirm the library holds only the one added

> **What does this buy?** A new traveller starts a trip's checklists from lists already written,
> rather than from an empty library (`PLN-F17`).

> **Why are the defaults given only once?** A traveller who deletes one has chosen not to keep it.
> Giving it again would undo that choice.

> **Does a library hold templates for pages?** No. A trip's creator sets the text its pages start
> with, on the trip (`PLN-F21`).

### PLN:LIBRARY-F9 — A traveller shares a template of theirs, and stops sharing it

A traveller shares any template of their own, and stops sharing it whenever they choose. A template
is not shared until they share it. Each of their devices learns which of their templates are
shared. The library refuses a share naming a template the traveller does not hold, the same way
whether another traveller holds it or nobody does. ^pln-library-f9

- **Verification:** on a running system, with a traveller whose library holds Before leaving,
  Packing and A day out,
    - share Before leaving and A day out, and confirm a catch-up marks those two as shared, and
      Packing as not
    - stop sharing A day out, and confirm the next catch-up marks it as not shared
    - as a trip-mate, share Packing by its identifier, and confirm it is refused in the same way as a
      share of a template nobody holds

> **What does this buy?** A traveller chooses which of their lists the travellers they plan with see
> (`PLN-F20`).

### PLN:LIBRARY-F10 — A traveller is given the templates their trip-mates share, as they now stand

A device that asks is given every template each of its traveller's trip-mates shares, with the
trip-mate's name, as the template now stands. It is given the text of only those changed since it
last caught up, and learns of each it should no longer hold: one no longer shared, deleted, or
shared by a traveller who is no longer a trip-mate. A trip-mate never changes or deletes a template
shared with them, and a change or delete naming one is refused as for a template nobody
holds. ^pln-library-f10

- **Verification:** on a running system, with the library of `PLN:LIBRARY-F9`'s verification,
  its traveller on one trip with a second traveller and a fourth, and a third traveller on no trip
  with them,
    - as the second traveller, catch up, and confirm they are given Before leaving and A day out,
      each with the first traveller's name, and not Packing
    - as the third traveller, and as the first, confirm neither is given a template the first shares
    - as the first traveller, rename A day out, then catch the second up, and confirm they are given
      A day out's new text, and no text of Before leaving
    - stop sharing Before leaving, and confirm the second traveller's next catch-up no longer lists
      it
    - as the second traveller, rename Before leaving and delete each shared template, by their
      identifiers, and confirm each is refused as for a template nobody holds
    - remove the second traveller from the trip, and confirm they are given no template the first
      shares
    - put the fourth traveller on a second trip with the first, remove the first from the first
      trip, and confirm the fourth is still given the shared templates, and no longer once the first
      leaves the second trip too

> **What does this buy?** A traveller starts a trip's checklists from the lists of the travellers
> they plan with, on any device, and with no connection (`PLN-F20`).

> **Who is told when a trip-mate shares a template?** No one at once. Each device is given it when
> it next catches up, as with the traveller's own library (`PLN:LIBRARY-NR1`).

### PLN:LIBRARY-F11 — A traveller copies a template a trip-mate shares into their own library

A traveller copies a template a trip-mate shares into their own library, as a new template at the
end of their templates. The copy is the traveller's own, not shared,
and counts towards their limit (`PLN:LIBRARY-F5`). It changes apart from the template copied, and
stays as it is when that template is changed, stops being shared or is deleted. The library refuses
a copy of a template not shared with the traveller, the same way whether it is unshared, held by a
traveller who is not a trip-mate, or held by nobody. ^pln-library-f11

- **Verification:** on a running system, with the trip of `PLN:LIBRARY-F10`'s verification,
    - as the second traveller, with the template Flying of their own, copy Before leaving and A day
      out, and confirm their library lists Flying, then the copy of Before leaving, then the copy of
      A day out, each theirs and not shared
    - as the first traveller, stop sharing Before leaving and delete A day out, and confirm the
      second traveller's copies are unchanged
    - copy Packing, and copy a template as the third traveller, and confirm each is refused in the
      same way as a copy of a template nobody holds
    - with the second traveller's library full, copy a shared template, and confirm it is refused,
      with the reason

> **What does this buy?** A traveller keeps a trip-mate's list for good, and makes it their own
> (`PLN-F20`).

---

## Non-functional requirements

### PLN:LIBRARY-NFR1 — Nothing of a library leaves the library except to its traveller, and what they share to their trip-mates

The library gives a traveller's devices their own templates, and the templates their trip-mates
share, and nothing else of any other traveller's library: no template, no title and no count. That
holds whatever the device asks for. ^pln-library-nfr1

- **Verification:** with a device altered to send any request, as a traveller whose library is
  empty, while another traveller's library holds Before leaving,
    - catch up from the start, and confirm nothing is given
    - change and delete Before leaving by its identifier, and confirm each is refused as for a
      template nobody holds
    - with Before leaving shared, and the two travellers on no trip together, catch up with
      trip-mates' templates, and copy Before leaving, and confirm nothing is given and the copy is
      refused as for a template nobody holds
    - send a request with no session, and confirm it is refused

> **What does this buy?** A traveller's library is their own, so it reaches no one but the
> travellers they choose to plan with (ADR-0030, a trip's creator sets the text its pages start
> with, which keeps the sharing of checklist templates).

### PLN:LIBRARY-NFR2 — A traveller's library costs nothing to host

A traveller's library, used each day from three devices, stays within the free plan Itinero's
online side runs on. ^pln-library-nfr2

- **Verification:**
    - with ten travellers, each with a library of 50 templates, and three devices catching up
      thirty times a day, and changing ten templates a day, confirm the
      day's requests, rows read and rows written stay within the free plan's daily limits
    - with the ten travellers on one trip, each sharing ten of their templates, and each catch-up
      asking for trip-mates' templates, confirm the day's rows read stay within the same limits

> **What does this buy?** Itinero is personal software, and costs nothing to run beyond its domain
> name (ADR-0015, Itinero's online side runs on Cloudflare's free plan, and travellers sign in with
> Google alone).

---

## Non-requirements

| Identifier | The library does not | Because |
|---|---|---|
| **PLN:LIBRARY-NR1** | Tell a device with the library open of a change at once | A library changes only as its one traveller changes it, and each device catches up when Itinero opens or comes to the front |
| **PLN:LIBRARY-NR2** | Share a template with a traveller who is not a trip-mate, or let a trip-mate change one | A template is shared only with the travellers its traveller plans with, and only its traveller changes it (ADR-0030, a trip's creator sets the text its pages start with, which keeps the sharing of checklist templates) |
| **PLN:LIBRARY-NR3** | Keep a deleted template for restoring | A delete is for good, once the traveller confirms (ADR-0024, a traveller's checklists are their own) |
| **PLN:LIBRARY-NR4** | Accept a change from a device with no connection, or merge changes made while apart | A traveller's library changes only while they are online, as a trip does (ADR-0004, a trip is read-only offline) |
| **PLN:LIBRARY-NR5** | Check what a template holds | `planner/checklists`, which holds checklists and checklist templates, checks every change to one |
| **PLN:LIBRARY-NR6** | Copy a template into a trip, or hold the text a trip's pages start with | `planner/trip-host`, which holds each trip online, adds a copy to the trip as a checklist, and holds the trip's templates for its pages |

^pln-library-nr
