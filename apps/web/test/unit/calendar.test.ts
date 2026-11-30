// The calendar's order of firm items and bookings (docs/spec/web/screens.md §4.4, §4.9): a day's
// firm items with no time first, then every other firm item and every booking in the order they
// happen, and a booking on every date it covers (WEB:SCREENS-F3, PLN-F5).

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, test } from "node:test";
import type { Booking } from "@itinero/bookings";
import type { FirmItem, Trip } from "@itinero/itinerary";
import { loadRules } from "@itinero/trip-time";
import { calendarDays, calendarMonths, calendarRange, COUNTRY_COLOURS, countryColours, countryTint, openingDay, type CalendarDay, type Fixed } from "../../src/screens/calendar-days.ts";
import { monthWords } from "../../src/screens/words.ts";

assert.ok(loadRules(readFileSync(new URL(import.meta.resolve("@itinero/trip-time/rules/2026f.json")), "utf8")).ok);

const SANTIAGO = "America/Santiago";
const exact = (date: string, time: string, zone = SANTIAGO) => ({ kind: "exact" as const, zone, date, at: { time } });

const firm = (id: string, when: FirmItem["when"]): FirmItem => ({ id, revision: 1, title: id, when });

const trip = (fields: Partial<Trip>): Trip => ({ format: 1, id: "t", name: "Chile", revision: 1, travellers: [], stretches: [], firm: [], ...fields });

const names = (fixed: readonly Fixed[]) => fixed.map((f) => (f.kind === "firm" ? f.item.id : f.booking.id));

const tour = (id: string, date: string, time: string, zone = SANTIAGO): Booking =>
  ({ id, revision: 1, travellers: ["a"], details: {}, kind: "activity", sort: "tour", title: id, starts: exact(date, time, zone) }) as unknown as Booking;

const stay: Booking = {
  id: "stay",
  revision: 1,
  travellers: ["a"],
  details: {},
  kind: "stay",
  name: "Hotel",
  checkIn: { kind: "date", zone: SANTIAGO, date: "2026-12-02" },
  checkOut: { kind: "date", zone: SANTIAGO, date: "2026-12-04" },
} as unknown as Booking;

describe("a day's firm items and bookings, in one order (WEB:SCREENS-F3)", () => {
  const t = trip({
    dates: { first: "2026-12-01", last: "2026-12-05" },
    stretches: [
      { id: "chile", place: { country: "CL" }, first: "2026-12-01", last: "2026-12-05" },
      { id: "santiago", place: { country: "CL", name: "Santiago" }, first: "2026-12-01", last: "2026-12-03", page: "santiago" },
    ],
    firm: [firm("dinner", exact("2026-12-02", "20:00")), firm("market", { kind: "day", date: "2026-12-02" }), firm("museum", exact("2026-12-02", "10:00"))],
  });
  const days = calendarDays(t, t.dates, [tour("tour", "2026-12-02", "15:00"), tour("early", "2026-12-02", "08:00"), stay]);

  test("lists each day of the trip's dates", () => assert.deepEqual(days.map((d) => d.date), ["2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04", "2026-12-05"]));

  test("gives each day its countries and the stretches covering it", () => {
    assert.deepEqual(days[1]!.countries, ["CL"]);
    assert.deepEqual(days[1]!.stretches.map((s) => s.id), ["santiago", "chile"]);
    assert.deepEqual(days[3]!.stretches.map((s) => s.id), ["chile"]);
  });

  test("puts the firm items with no time first, then the rest by when they happen", () => {
    assert.deepEqual(names(days[1]!.fixed), ["market", "stay", "early", "museum", "tour", "dinner"]);
  });

  test("shows a booking on every date it covers", () => {
    assert.deepEqual(days.map((d) => names(d.fixed).includes("stay")), [false, true, true, true, false]);
  });

  test("orders times in different zones by the moment they happen", () => {
    const one = trip({ dates: { first: "2026-12-02", last: "2026-12-02" }, firm: [firm("lisbon", exact("2026-12-02", "13:00", "Europe/Lisbon"))] });
    // 09:30 in Santiago is 12:30 in Lisbon, so it comes first.
    const [day] = calendarDays(one, one.dates, [tour("santiago", "2026-12-02", "09:30")]);
    assert.deepEqual(names(day!.fixed), ["santiago", "lisbon"]);
  });
});

describe("the calendar's range", () => {
  test("is the trip's dates where it has them", () => assert.deepEqual(calendarRange(trip({}), { first: "2026-12-01", last: "2026-12-03" }), { first: "2026-12-01", last: "2026-12-03" }));
  test("is the itinerary's extent where it has none", () => {
    const t = trip({ stretches: [{ id: "s", place: { country: "CL" }, first: "2026-12-04", last: "2026-12-06" }] });
    assert.deepEqual(calendarRange(t, undefined), { first: "2026-12-04", last: "2026-12-06" });
  });
  test("is nothing where the trip has neither", () => assert.deepEqual(calendarDays(trip({}), undefined, []), []));
});

// A phone's months (WEB:SCREENS-F26): a grid of weeks, Monday first, every date of each month, and a
// day only where the calendar lists one.
describe("calendarMonths", () => {
  const day = (date: string): CalendarDay => ({ date, countries: [], stretches: [], fixed: [] });
  const span = (first: string, last: string) => calendarDays(trip({}), { first, last }, []);

  test("lays out each month the days fall in, Monday first, seven to a row", () => {
    const months = calendarMonths(span("2026-11-28", "2026-12-20"));
    assert.deepEqual(months.map((m) => m.month), ["2026-11", "2026-12"]);
    const [november, december] = months as [(typeof months)[0], (typeof months)[0]];
    // 1 November 2026 is a Sunday: six gaps, then the 1st, last in its row.
    assert.equal(november.weeks[0]!.filter((cell) => cell === undefined).length, 6);
    assert.equal(november.weeks[0]![6]!.date, "2026-11-01");
    // 1 December 2026 is a Tuesday: in the second column.
    assert.equal(december.weeks[0]![0], undefined);
    assert.equal(december.weeks[0]![1]!.date, "2026-12-01");
    for (const month of months) for (const week of month.weeks) assert.equal(week.length, 7);
    assert.equal(december.weeks.flat().filter(Boolean).length, 31);
  });

  test("holds a day only where the calendar lists it", () => {
    const [november] = calendarMonths(span("2026-11-28", "2026-12-02"));
    const listed = november!.weeks.flat().filter((cell) => cell?.day).map((cell) => cell!.date);
    assert.deepEqual(listed, ["2026-11-28", "2026-11-29", "2026-11-30"]);
    assert.equal(november!.weeks.flat().find((cell) => cell?.date === "2026-11-27")!.day, undefined);
  });

  test("crosses a year, and lays out nothing for no days", () => {
    assert.deepEqual(calendarMonths(span("2026-12-30", "2027-01-02")).map((m) => m.month), ["2026-12", "2027-01"]);
    assert.deepEqual(calendarMonths([]), []);
  });

  test("opens at today where the calendar lists it, and otherwise at its first day", () => {
    const days = [day("2026-12-01"), day("2026-12-02")];
    assert.equal(openingDay(days, "2026-12-02"), "2026-12-02");
    assert.equal(openingDay(days, "2026-11-30"), "2026-12-01");
    assert.equal(openingDay([], "2026-11-30"), undefined);
  });

  test("names a month in full, with its year", () => {
    assert.equal(monthWords("2026-12"), "December 2026");
    assert.equal(monthWords("2027-01"), "January 2027");
  });
});

// The countries' colours (WEB:SCREENS-F27): taken in the order each country was first pencilled, so
// that every device gives a country the same one, and a day in several countries shows each.
describe("countryColours", () => {
  const stretch = (id: string, country: string, first: string, last: string) => ({ id, place: { country }, first, last });

  test("gives each country the next colour, in the order its first stretch was pencilled", () => {
    const held = trip({ stretches: [stretch("a", "AR", "2026-12-10", "2026-12-12"), stretch("b", "CL", "2026-12-01", "2026-12-09"), stretch("c", "AR", "2026-12-13", "2026-12-14"), stretch("d", "BO", "2026-12-15", "2026-12-16")] });
    assert.deepEqual([...countryColours(held)], [["AR", 0], ["CL", 1], ["BO", 2]]);
  });

  test("takes the colours again after the last", () => {
    const codes = ["AR", "BO", "BR", "CL", "CO", "EC", "PE", "PY", "UY"];
    const held = trip({ stretches: codes.map((code) => stretch(code, code, "2026-12-01", "2026-12-02")) });
    assert.equal(countryColours(held).get("UY"), 0);
    assert.equal(countryColours(held).get("PY"), COUNTRY_COLOURS - 1);
  });

  test("tints a day in one country with its colour, and a day in several with a band of each, in the day's order", () => {
    const colours = new Map([["CL", 0], ["AR", 1], ["BO", 2]]);
    assert.equal(countryTint([], colours), undefined);
    assert.equal(countryTint(["AR"], colours), "var(--country-tint-1)");
    assert.equal(countryTint(["CL", "AR"], colours), "linear-gradient(to right, var(--country-tint-0) 0% 50%, var(--country-tint-1) 50% 100%)");
    assert.equal(countryTint(["CL", "AR", "BO"], colours), "linear-gradient(to right, var(--country-tint-0) 0% 33.333%, var(--country-tint-1) 33.333% 66.667%, var(--country-tint-2) 66.667% 100%)");
  });
});
