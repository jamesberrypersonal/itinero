// The booking a firm item becomes, filled in from the item (docs/spec/web/screens.md §4.5,
// WEB:SCREENS-F35, WEB:SCREENS-F36, ADR-0031).

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, test } from "node:test";
import { apply } from "@itinero/bookings";
import type { FirmItem } from "@itinero/itinerary";
import { loadRules } from "@itinero/trip-time";
import { bookingOf, draftOfFirm, kindsFor, withZone } from "../../src/screens/booking-draft.ts";

assert.ok(loadRules(readFileSync(new URL(import.meta.resolve("@itinero/trip-time/rules/2026f.json")), "utf8")).ok);

const at = (date: string, time: string, zone = "America/Punta_Arenas") => ({ kind: "exact" as const, zone, date, at: { time } });

const bus: FirmItem = {
  id: "f-bus",
  revision: 3,
  title: "Bus to Puerto Natales",
  when: at("2026-12-09", "13:00"),
  travel: { by: "bus", from: { country: "CL", name: "Punta Arenas" }, to: { country: "CL", name: "Puerto Natales" }, arrive: at("2026-12-09", "16:00") },
  page: "natales",
};
const flight: FirmItem = {
  id: "f-flight",
  revision: 1,
  title: "Fly south",
  when: { kind: "approx", zone: "America/Santiago", date: "2026-12-06", at: { time: "07:00" } },
  travel: { by: "flight", from: { country: "CL", name: "Santiago" }, to: { country: "CL" } },
};
const tour: FirmItem = { id: "f-tour", revision: 1, title: "Torres del Paine full day", when: { kind: "day", date: "2026-12-10" }, address: "Hotel Las Torres" };

describe("the kinds a firm item can become", () => {
  test("a flight for travel by plane", () => assert.deepEqual(kindsFor(flight), ["flight"]));
  test("a journey for a train, a bus, a ferry or a car", () => {
    for (const by of ["train", "bus", "ferry", "car"] as const) assert.deepEqual(kindsFor({ ...bus, travel: { ...bus.travel!, by } }), ["journey"]);
  });
  test("an activity or a stay for anything else, travel another way included", () => {
    assert.deepEqual(kindsFor(tour), ["activity", "stay"]);
    assert.deepEqual(kindsFor({ ...bus, travel: { ...bus.travel!, by: "other" } }), ["activity", "stay"]);
  });
});

describe("the booking form filled in from a firm item", () => {
  test("a journey keeps the way, the places, both times and the page, and names only the traveller", () => {
    const draft = draftOfFirm(bus, "journey", "ana");
    assert.deepEqual(draft.travellers, ["ana"]);
    assert.equal(draft.by, "bus");
    assert.equal(draft.from, "Punta Arenas");
    assert.equal(draft.to, "Puerto Natales");
    assert.equal(draft.hasArrival, true);
    const booking = bookingOf(draft, "b1", 0);
    assert.equal(booking.details.page, "natales");
    assert.ok(apply(undefined, { op: "add", booking }).ok, "the bookings package accepts it as it stands");
  });

  test("a flight keeps the places, and its time as exact, and asks for the airports and the flight", () => {
    const leg = draftOfFirm(flight, "flight", "ana").legs[0]!;
    assert.equal(leg.fromName, "Santiago");
    assert.equal(leg.toName, "Chile");
    assert.deepEqual([leg.leaves.kind, leg.leaves.date, leg.leaves.time, leg.leaves.zone], ["exact", "2026-12-06", "07:00", "America/Santiago"]);
    assert.equal(leg.flight, "");
    assert.equal(leg.from, "");
  });

  test("an activity keeps the title, the address as where it is, and a day as its date, with no zone until one is filled in", () => {
    const draft = draftOfFirm(tour, "activity", "ana");
    assert.deepEqual([draft.sort, draft.title, draft.where, draft.starts.kind, draft.starts.date, draft.starts.zone], ["other", "Torres del Paine full day", "Hotel Las Torres", "date", "2026-12-10", ""]);
    const booking = bookingOf({ ...draft, starts: { ...draft.starts, zone: "America/Punta_Arenas" } }, "b2", 0);
    assert.ok(apply(undefined, { op: "add", booking }).ok);
  });

  test("a stay takes the title as its name, the address, and its check-in from the item, and asks for its check-out", () => {
    const draft = draftOfFirm(tour, "stay", "ana");
    assert.deepEqual([draft.name, draft.address, draft.checkIn.kind, draft.checkIn.date, draft.checkOut.date], ["Torres del Paine full day", "Hotel Las Torres", "date", "2026-12-10", ""]);
  });

  test("a time with no zone is given the zone of the item's day, and a zone held is kept", () => {
    const filled = withZone(draftOfFirm(tour, "stay", "ana"), "America/Punta_Arenas");
    assert.deepEqual([filled.checkIn.zone, filled.checkOut.zone], ["America/Punta_Arenas", "America/Punta_Arenas"]);
    assert.equal(withZone(draftOfFirm(flight, "flight", "ana"), "Europe/Paris").legs[0]!.leaves.zone, "America/Santiago");
  });

  test("an arrival happens elsewhere, so it is never given the zone of the item's day", () => {
    const leg = withZone(draftOfFirm({ ...flight, when: { kind: "day", date: "2026-12-06" } }, "flight", "ana"), "America/Santiago").legs[0]!;
    assert.deepEqual([leg.leaves.zone, leg.arrives.zone], ["America/Santiago", ""]);
    const journey = withZone(draftOfFirm({ ...bus, travel: { ...bus.travel!, arrive: { kind: "day", date: "2026-12-09" } } }, "journey", "ana"), "Europe/London");
    assert.deepEqual([journey.leaves.zone, journey.arrives.zone], ["America/Punta_Arenas", ""]);
  });
});
