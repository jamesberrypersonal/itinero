// A booking in its form as the traveller types it, the booking it gives, and the booking a firm item
// becomes, filled in from the item (docs/spec/web/screens.md §4.5, ADR-0031).

import type { ActivityBooking, Booking, Details, FlightBooking, JourneyBooking, Sort, StayBooking, Way } from "@itinero/bookings";
import { countries, type FirmItem, type Place, type When } from "@itinero/itinerary";
import { draftOf, emptyTime, timeOf, type TimeDraft } from "./time-draft.ts";

export type Kind = Booking["kind"];
export const KIND_WORDS: Record<Kind, string> = { flight: "Flight", stay: "Stay", journey: "Journey", activity: "Activity" };

export type LegDraft = { flight: string; from: string; fromName: string; to: string; toName: string; leaves: TimeDraft; arrives: TimeDraft };
export const emptyLeg = (): LegDraft => ({ flight: "", from: "", fromName: "", to: "", toName: "", leaves: emptyTime(), arrives: emptyTime() });

export type Draft = {
  kind: Kind;
  travellers: string[];
  details: Details;
  legs: LegDraft[];
  name: string;
  address: string;
  town: string;
  checkIn: TimeDraft;
  checkOut: TimeDraft;
  by: Way;
  from: string;
  to: string;
  leaves: TimeDraft;
  arrives: TimeDraft;
  hasArrival: boolean;
  operator: string;
  service: string;
  seat: string;
  sort: Sort;
  title: string;
  where: string;
  starts: TimeDraft;
  ends: TimeDraft;
  hasEnd: boolean;
};

/** An empty form of a kind, naming only the traveller adding it. */
export function newDraft(kind: Kind, account: string): Draft {
  return {
    kind,
    travellers: [account],
    details: {},
    legs: [emptyLeg()],
    name: "",
    address: "",
    town: "",
    checkIn: emptyTime("", "date"),
    checkOut: emptyTime("", "date"),
    by: "train",
    from: "",
    to: "",
    leaves: emptyTime(),
    arrives: emptyTime(),
    hasArrival: false,
    operator: "",
    service: "",
    seat: "",
    sort: "tour",
    title: "",
    where: "",
    starts: emptyTime(),
    ends: emptyTime(),
    hasEnd: false,
  };
}

/** The form of a booking held, to change it. */
export function draftOfBooking(booking: Booking): Draft {
  const draft = newDraft(booking.kind, "");
  draft.travellers = [...booking.travellers];
  draft.details = { ...booking.details };
  if (booking.kind === "flight") {
    draft.legs = booking.legs.map((leg) => ({
      flight: leg.flight,
      from: leg.from.code,
      fromName: leg.from.name ?? "",
      to: leg.to.code,
      toName: leg.to.name ?? "",
      leaves: draftOf(leg.leaves),
      arrives: draftOf(leg.arrives),
    }));
  } else if (booking.kind === "stay") {
    Object.assign(draft, { name: booking.name, address: booking.address ?? "", checkIn: draftOf(booking.checkIn), checkOut: draftOf(booking.checkOut) });
  } else if (booking.kind === "journey") {
    Object.assign(draft, {
      by: booking.by,
      from: booking.from,
      to: booking.to,
      leaves: draftOf(booking.leaves),
      arrives: draftOf(booking.arrives),
      hasArrival: booking.arrives !== undefined,
      operator: booking.operator ?? "",
      service: booking.service ?? "",
      seat: booking.seat ?? "",
    });
  } else {
    Object.assign(draft, { sort: booking.sort, title: booking.title, where: booking.where ?? "", starts: draftOf(booking.starts), ends: draftOf(booking.ends), hasEnd: booking.ends !== undefined });
  }
  return draft;
}

/** The booking a draft gives, for the bookings package to check online. */
export function bookingOf(draft: Draft, id: string, revision: number): Booking {
  const details: Details = {};
  for (const key of ["reference", "provider", "link", "notes", "page"] as const) {
    const value = draft.details[key]?.trim();
    if (value) details[key] = value;
  }
  const common = { id, revision, travellers: [...draft.travellers].sort(), details };
  const optional = <K extends string>(key: K, value: string) => (value.trim() ? ({ [key]: value.trim() } as Record<K, string>) : {});
  switch (draft.kind) {
    case "flight":
      return {
        ...common,
        kind: "flight",
        seats: [],
        legs: draft.legs.map((leg) => ({
          flight: leg.flight.trim().toUpperCase(),
          from: { code: leg.from.trim().toUpperCase(), ...optional("name", leg.fromName) },
          to: { code: leg.to.trim().toUpperCase(), ...optional("name", leg.toName) },
          leaves: timeOf(leg.leaves),
          arrives: timeOf(leg.arrives),
        })),
      } as FlightBooking;
    case "stay":
      return { ...common, kind: "stay", name: draft.name.trim(), ...optional("address", draft.address), checkIn: timeOf(draft.checkIn), checkOut: timeOf(draft.checkOut) } as StayBooking;
    case "journey":
      return {
        ...common,
        kind: "journey",
        by: draft.by,
        from: draft.from.trim(),
        to: draft.to.trim(),
        leaves: timeOf(draft.leaves),
        ...(draft.hasArrival ? { arrives: timeOf(draft.arrives) } : {}),
        ...optional("operator", draft.operator),
        ...optional("service", draft.service),
        ...optional("seat", draft.seat),
      } as JourneyBooking;
    case "activity":
      return {
        ...common,
        kind: "activity",
        sort: draft.sort,
        title: draft.title.trim(),
        ...optional("where", draft.where),
        starts: timeOf(draft.starts),
        ...(draft.hasEnd ? { ends: timeOf(draft.ends) } : {}),
      } as ActivityBooking;
  }
}

// --- A firm item made a booking (ADR-0031) ---

const COUNTRY_NAMES = new Map(countries().map((c) => [c.code, c.name]));
const placeName = (place: Place) => place.name ?? COUNTRY_NAMES.get(place.country) ?? place.country;

/**
 * The kinds of booking a firm item can become, the first the one it starts as: a flight for travel
 * by plane, a journey for a train, a bus, a ferry or a car, and otherwise an activity or a stay.
 */
export function kindsFor(item: FirmItem): readonly Kind[] {
  const by = item.travel?.by;
  if (by === "flight") return ["flight"];
  if (by === "train" || by === "bus" || by === "ferry" || by === "car") return ["journey"];
  return ["activity", "stay"];
}

/** A firm item's time in a booking's form: a day becomes a time on the date alone. */
function timeFor(when: When): TimeDraft {
  return when.kind === "day" ? { ...emptyTime("", "date"), date: when.date } : draftOf(when);
}

/** A firm item's time in a flight's form, whose times are exact: the clock time is kept where the item held one at a time or about a time. */
function exactFor(when: When): TimeDraft {
  if (when.kind === "day") return { ...emptyTime(), date: when.date };
  const draft = draftOf(when);
  if (when.kind === "exact" || when.kind === "approx") return { ...draft, kind: "exact" };
  return { ...emptyTime(when.zone), date: when.date };
}

/**
 * The booking form of a kind, filled in from a firm item: its title, its times, its places, its
 * address and its page, where the kind has a field for each. It names only the traveller making it.
 */
export function draftOfFirm(item: FirmItem, kind: Kind, account: string): Draft {
  const draft = newDraft(kind, account);
  if (item.page) draft.details = { page: item.page };
  const travel = item.travel;
  switch (kind) {
    case "flight":
      draft.legs = [
        {
          ...emptyLeg(),
          fromName: travel ? placeName(travel.from) : "",
          toName: travel ? placeName(travel.to) : "",
          leaves: exactFor(item.when),
          arrives: travel?.arrive ? exactFor(travel.arrive) : emptyTime(),
        },
      ];
      break;
    case "journey":
      if (travel && travel.by !== "flight" && travel.by !== "other") draft.by = travel.by;
      draft.from = travel ? placeName(travel.from) : "";
      draft.to = travel ? placeName(travel.to) : "";
      draft.leaves = timeFor(item.when);
      if (travel?.arrive) {
        draft.hasArrival = true;
        draft.arrives = timeFor(travel.arrive);
      }
      break;
    case "activity":
      draft.sort = "other";
      draft.title = item.title;
      draft.where = item.address ?? "";
      draft.starts = timeFor(item.when);
      break;
    case "stay":
      draft.name = item.title;
      draft.address = item.address ?? "";
      draft.checkIn = timeFor(item.when);
      draft.checkOut = emptyTime(item.when.kind === "day" ? "" : item.when.zone, "date");
      break;
  }
  return draft;
}

/**
 * A draft with every time at the item's own place that holds no zone given one: the zone of the
 * stretches a firm item's day falls in, as a new firm item's starts (WEB:SCREENS-F22). An arrival
 * happens elsewhere, so it keeps its own zone, or none, for its airport or the traveller to fill
 * in. A zone already held is kept.
 */
export function withZone(draft: Draft, zone: string): Draft {
  const fill = (time: TimeDraft): TimeDraft => (time.zone.trim() ? time : { ...time, zone });
  return {
    ...draft,
    legs: draft.legs.map((leg, i) => (i === 0 ? { ...leg, leaves: fill(leg.leaves) } : leg)),
    checkIn: fill(draft.checkIn),
    checkOut: fill(draft.checkOut),
    leaves: fill(draft.leaves),
    starts: fill(draft.starts),
    ends: fill(draft.ends),
  };
}
