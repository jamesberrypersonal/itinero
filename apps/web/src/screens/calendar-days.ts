// The calendar's days (docs/spec/web/screens.md §4.4): each day's countries and stretches, and its
// firm items and bookings in one order. Kept apart from the browser's APIs, so that Node's test
// runner tests it.

import { extent as bookingExtent, type Booking } from "@itinero/bookings";
import { extent as tripExtent, layout, type Dates, type DayLayout, type FirmItem, type Stretch, type Trip } from "@itinero/itinerary";
import { compare, type TripTime } from "@itinero/trip-time";

/** A thing standing apart from the stretches on a day: a firm item or a booking. */
export type Fixed = { kind: "firm"; item: FirmItem } | { kind: "booking"; booking: Booking };

export type CalendarDay = { date: string; countries: readonly string[]; stretches: readonly Stretch[]; fixed: readonly Fixed[] };

/** The days the calendar lists: the trip's dates, or across the itinerary's extent where the trip has none. */
export function calendarRange(trip: Trip, dates: Dates | undefined): Dates | undefined {
  if (dates && dates.first && dates.last) return dates;
  return tripExtent(trip);
}

/**
 * A day's firm items and bookings, in one order. The firm items whose `when` is a day come first, as
 * `layout` gives them. Every other firm item and every booking follow, ordered together by
 * trip-time's order on the firm item's `when` and the booking's `starts`, the earlier first where
 * two are equal.
 */
export function dayFixed(day: DayLayout, bookings: readonly Booking[]): Fixed[] {
  const allDay = day.firm.filter((item) => item.when.kind === "day").map((item): Fixed => ({ kind: "firm", item }));
  const timed: { fixed: Fixed; at: TripTime; index: number }[] = [];
  for (const item of day.firm) {
    if (item.when.kind !== "day") timed.push({ fixed: { kind: "firm", item }, at: item.when, index: timed.length });
  }
  for (const booking of bookings) {
    const { first, last, starts } = bookingExtent(booking);
    if (first <= day.date && day.date <= last) timed.push({ fixed: { kind: "booking", booking }, at: starts, index: timed.length });
  }
  timed.sort((a, b) => compare(a.at, b.at) || a.index - b.index);
  return [...allDay, ...timed.map((entry) => entry.fixed)];
}

/** Every day of the calendar, or none where the trip has no dates and nothing on it. */
export function calendarDays(trip: Trip, dates: Dates | undefined, bookings: readonly Booking[]): CalendarDay[] {
  const range = calendarRange(trip, dates);
  if (!range) return [];
  const laid = layout(trip, range.first, range.last);
  if (!laid.ok) return [];
  return laid.value.map((day) => ({ date: day.date, countries: day.countries, stretches: day.stretches, fixed: dayFixed(day, bookings) }));
}

/** A day of a month on a phone: its date, and the calendar's day where the trip covers it. */
export type MonthCell = { date: string; day: CalendarDay | undefined };

/** A month of the calendar on a phone: its weeks, Monday first, each of seven cells or gaps outside the month. */
export type CalendarMonth = { month: string; weeks: (MonthCell | undefined)[][] };

const isoDate = (at: Date) => at.toISOString().slice(0, 10);

/**
 * The months the calendar's days fall in, each laid out as a grid of weeks, Monday first, for a
 * phone (§4.4). Every date of a month has a cell, and a date the calendar does not list holds no day.
 */
export function calendarMonths(days: readonly CalendarDay[]): CalendarMonth[] {
  if (days.length === 0) return [];
  const byDate = new Map(days.map((day) => [day.date, day]));
  const months: CalendarMonth[] = [];
  const last = days.at(-1)!.date.slice(0, 7);
  let [y, m] = days[0]!.date.split("-").map(Number) as [number, number];
  for (;;) {
    const month = `${y}-${String(m).padStart(2, "0")}`;
    const lead = (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7;
    const length = new Date(Date.UTC(y, m, 0)).getUTCDate();
    const cells: (MonthCell | undefined)[] = Array.from({ length: lead }, () => undefined);
    for (let d = 1; d <= length; d++) {
      const date = isoDate(new Date(Date.UTC(y, m - 1, d)));
      cells.push({ date, day: byDate.get(date) });
    }
    while (cells.length % 7) cells.push(undefined);
    const weeks: (MonthCell | undefined)[][] = [];
    for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
    months.push({ month, weeks });
    if (month >= last) return months;
    [y, m] = m === 12 ? [y + 1, 1] : [y, m + 1];
  }
}

/** The day a phone's calendar opens at: today where the calendar lists it, and otherwise its first day. */
export function openingDay(days: readonly CalendarDay[], today: string): string | undefined {
  return days.some((day) => day.date === today) ? today : days[0]?.date;
}

/** How many colours the calendar gives countries, before a trip's further countries take them again. */
export const COUNTRY_COLOURS = 8;

/**
 * Each country of the calendar, with the colour it is drawn in, from 0 to `COUNTRY_COLOURS` less
 * one (§4.4). The countries take the colours in the order their first stretch was pencilled, which
 * is the order the calendar holds its stretches in, so every device gives a country the same one.
 */
export function countryColours(trip: Trip): Map<string, number> {
  const colours = new Map<string, number>();
  for (const stretch of trip.stretches) {
    if (!colours.has(stretch.place.country)) colours.set(stretch.place.country, colours.size % COUNTRY_COLOURS);
  }
  return colours;
}

/**
 * The background of a day in its countries' colours, as CSS: one country's tint, or for a day in
 * several, a band of each, side by side, in the day's order of countries. Undefined for a day in no
 * country.
 */
export function countryTint(countries: readonly string[], colours: ReadonlyMap<string, number>): string | undefined {
  const tints = countries.map((country) => `var(--country-tint-${colours.get(country) ?? 0})`);
  if (tints.length === 0) return undefined;
  if (tints.length === 1) return tints[0];
  const width = 100 / tints.length;
  const bands = tints.map((tint, i) => `${tint} ${+(i * width).toFixed(3)}% ${+((i + 1) * width).toFixed(3)}%`);
  return `linear-gradient(to right, ${bands.join(", ")})`;
}
