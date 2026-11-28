// A time in a form as the traveller types it, the check made of it before it is sent, and the
// zones that hold what a traveller types (docs/spec/web/screens.md §4.4, §4.5). Each problem is
// put beside the part of the field at fault, in words a traveller would use, not as trip-time
// words its refusal (WEB:SCREENS-F19).

import { create, type PartOfDay, type Refusal, type TripTime } from "@itinero/trip-time";

export type TimeDraft = {
  kind: TripTime["kind"];
  date: string;
  time: string;
  endDate: string;
  endTime: string;
  part: PartOfDay;
  zone: string;
};

export const emptyTime = (zone = "", kind: TripTime["kind"] = "exact"): TimeDraft => ({ kind, date: "", time: "", endDate: "", endTime: "", part: "morning", zone });

/** The draft of a time held, to change it. */
export function draftOf(value: TripTime | undefined, fallbackKind: TripTime["kind"] = "exact"): TimeDraft {
  if (!value) return emptyTime("", fallbackKind);
  const draft = emptyTime(value.zone, value.kind);
  draft.date = value.date;
  if (value.kind === "exact" || value.kind === "approx") draft.time = value.at.time;
  if (value.kind === "part") draft.part = value.part;
  if (value.kind === "window") {
    draft.time = value.from.time;
    draft.endDate = value.endDate;
    draft.endTime = value.to.time;
  }
  return draft;
}

/** The time a draft gives, for the bookings package to check. */
export function timeOf(draft: TimeDraft): TripTime {
  const base = { zone: draft.zone.trim(), date: draft.date };
  switch (draft.kind) {
    case "exact":
      return { kind: "exact", ...base, at: { time: draft.time } };
    case "approx":
      return { kind: "approx", ...base, at: { time: draft.time } };
    case "part":
      return { kind: "part", ...base, part: draft.part };
    case "window":
      return { kind: "window", ...base, from: { time: draft.time }, endDate: draft.endDate || draft.date, to: { time: draft.endTime } };
    case "date":
      return { kind: "date", ...base };
    case "tbd":
      return { kind: "tbd", ...base };
  }
}

/** The part of a time's field a problem sits beside. */
export type TimePart = "date" | "time" | "endTime" | "zone";

export type TimeProblem = { part: TimePart; words: string };

/** The zone a problem names as an example, where no zone the traveller typed suggests one. */
export const EXAMPLE_ZONE = "America/Santiago";

const spaced = (text: string) => text.toLowerCase().replaceAll("_", " ");

/**
 * The zones holding every word typed, in any case, with a space for an underscore, best first:
 * those whose city, the part after the last slash, starts with what was typed, then the rest, each
 * in the order given.
 */
export function matchZones(text: string, zones: readonly string[], most = 6): string[] {
  const words = spaced(text).split(/[\s/]+/).filter(Boolean);
  if (!words.length) return [];
  const typed = words.join(" ");
  const held = zones.filter((zone) => words.every((word) => spaced(zone).includes(word)));
  const city = (zone: string) => spaced(zone.slice(zone.lastIndexOf("/") + 1));
  const first = held.filter((zone) => city(zone).startsWith(typed));
  return [...first, ...held.filter((zone) => !first.includes(zone))].slice(0, most);
}

/** The zone the rules name as typed, ignoring case, or undefined. */
export function knownZone(text: string, zones: readonly string[]): string | undefined {
  const typed = text.trim().toLowerCase();
  return zones.find((zone) => zone.toLowerCase() === typed);
}

const holdsClock = (draft: TimeDraft) => draft.kind === "exact" || draft.kind === "approx" || draft.kind === "window";

/**
 * The first problem of a time, or undefined where trip-time takes it. A field left empty comes
 * first, then a zone the rules do not name, then what trip-time refuses. The zone is checked against
 * `zones`, every zone and alias the rules name.
 */
export function checkTime(draft: TimeDraft, zones: readonly string[]): TimeProblem | undefined {
  if (!draft.date) return { part: "date", words: "Choose a date." };
  if (holdsClock(draft) && !draft.time) return { part: "time", words: "Choose a time." };
  if (draft.kind === "window" && !draft.endTime) return { part: "endTime", words: "Choose when it ends." };
  const zone = draft.zone.trim();
  if (!zone) return { part: "zone", words: `Choose a time zone, such as ${EXAMPLE_ZONE}.` };
  if (!knownZone(zone, zones)) {
    const example = matchZones(zone, zones, 1)[0] ?? EXAMPLE_ZONE;
    return { part: "zone", words: `“${zone}” is not a time zone Itinero knows. Choose one from the list, such as ${example}.` };
  }
  const made = create(timeOf({ ...draft, zone: knownZone(zone, zones)! }));
  return made.ok ? undefined : timeRefusal(made.refusal);
}

/** A refusal of trip-time's, put beside the part of the time at fault. */
export function timeRefusal(refusal: Refusal): TimeProblem {
  switch (refusal.code) {
    case "invalid-date":
      return { part: "date", words: "That date does not exist. Choose another." };
    case "out-of-range":
      return { part: "date", words: "Choose a date between 1970 and 9999." };
    case "invalid-time":
      return { part: "time", words: "That time does not exist. Choose another." };
    case "skipped-time":
      return { part: "time", words: "The clocks go forward over that time in this zone, so it never happens that day. Choose an earlier or a later time." };
    case "window-order":
      return { part: "endTime", words: "It ends before it starts. Choose a later end." };
    case "unknown-zone":
      return { part: "zone", words: `That is not a time zone Itinero knows. Choose one from the list, such as ${EXAMPLE_ZONE}.` };
    default:
      return { part: "time", words: "Itinero could not take this time. Check its date, its time and its zone." };
  }
}
