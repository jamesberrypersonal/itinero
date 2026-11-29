// The sheet's pure parts (docs/spec/web/screens.md §4.11): the text under a country page's
// Emergency Info, and the days the sheet lists. Kept apart from the browser's APIs, so that Node's
// test runner tests them.

import type { Dates } from "@itinero/itinerary";
import type { CalendarDay } from "./calendar-days.ts";

/** A heading written with hashes, indented at most three spaces: its level and its text. */
const HEADING = /^ {0,3}(#{1,6})(?:[ \t]+(.*?))?(?:[ \t]+#+)?[ \t]*$/;
/** The opening or closing line of a fenced block of code. */
const FENCE = /^ {0,3}(`{3,}|~{3,})/;

/**
 * The text under a page's first heading reading Emergency Info, at any level and in any case, up to
 * the next heading of the same level or higher, trimmed. A heading inside a fence is not counted.
 * Undefined where the page has no such heading.
 */
export function emergencyInfo(text: string): string | undefined {
  const lines = text.split(/\r?\n/);
  let fence: string | undefined;
  let level: number | undefined;
  const taken: string[] = [];
  for (const line of lines) {
    const opens = FENCE.exec(line);
    if (fence !== undefined) {
      if (opens && opens[1]![0] === fence[0] && opens[1]!.length >= fence.length) fence = undefined;
      if (level !== undefined) taken.push(line);
      continue;
    }
    if (opens) {
      fence = opens[1]!;
      if (level !== undefined) taken.push(line);
      continue;
    }
    const heading = HEADING.exec(line);
    if (heading) {
      const depth = heading[1]!.length;
      if (level !== undefined && depth <= level) break;
      if (level === undefined) {
        if ((heading[2] ?? "").trim().toLowerCase() === "emergency info") level = depth;
        continue;
      }
    }
    if (level !== undefined) taken.push(line);
  }
  return level === undefined ? undefined : taken.join("\n").trim();
}

/** The calendar's days the sheet lists: from the later of today and the traveller's first date, to their last. */
export function sheetDays(days: readonly CalendarDay[], today: string, mine: Dates): CalendarDay[] {
  const from = today > mine.first ? today : mine.first;
  return days.filter((day) => day.date >= from && day.date <= mine.last);
}
