// The sheet's pure parts (docs/spec/web/screens.md §4.9, §4.11): the text taken from under a
// country page's Emergency Info, and the days the sheet lists against today and the traveller's
// dates (WEB:SCREENS-F23).

import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { startingText } from "@itinero/pages";
import type { CalendarDay } from "../../src/screens/calendar-days.ts";
import { emergencyInfo, sheetDays } from "../../src/screens/sheet-parts.ts";

describe("the text under Emergency Info (WEB:SCREENS-F23)", () => {
  const chile = [
    "# Chile",
    "",
    "## Things to Do",
    "",
    "Museo de la Memoria.",
    "",
    "## Emergency Info",
    "",
    "Embassy: +56 2 2370 4100",
    "",
    "### Numbers",
    "",
    "Police 133, ambulance 131.",
    "",
    "## Nightlife",
    "",
    "Bellavista.",
  ].join("\n");

  test("takes the text under the heading, with the headings beneath it, up to the next of its level", () =>
    assert.equal(emergencyInfo(chile), "Embassy: +56 2 2370 4100\n\n### Numbers\n\nPolice 133, ambulance 131."));

  test("leaves out every other heading's text", () => {
    const taken = emergencyInfo(chile)!;
    assert.doesNotMatch(taken, /Museo|Bellavista/);
  });

  test("stops at a heading of a higher level", () =>
    assert.equal(emergencyInfo("### Emergency Info\nCall 112.\n## Getting Around\nBuses."), "Call 112."));

  test("reads the heading at any level, in any case, with closing hashes", () => {
    assert.equal(emergencyInfo("# EMERGENCY INFO\nCall 112."), "Call 112.");
    assert.equal(emergencyInfo("###### emergency info ######\nCall 112."), "Call 112.");
    assert.equal(emergencyInfo("   ## Emergency Info\nCall 112."), "Call 112.");
  });

  test("takes the text to the end of the page where no heading follows", () =>
    assert.equal(emergencyInfo("## Emergency Info\n\nCall 112.\n\nEmbassy on the corner.\n"), "Call 112.\n\nEmbassy on the corner."));

  test("takes the first such heading alone", () =>
    assert.equal(emergencyInfo("## Emergency Info\nFirst.\n## Emergency Info\nSecond."), "First."));

  test("counts no heading inside a fence", () => {
    assert.equal(emergencyInfo("```\n## Emergency Info\n```\nText."), undefined);
    assert.equal(emergencyInfo("## Emergency Info\n~~~\n## Nightlife\n~~~\nCall 112.\n## Nightlife\nBars."), "~~~\n## Nightlife\n~~~\nCall 112.");
  });

  test("gives nothing where the page has no such heading", () => {
    assert.equal(emergencyInfo("## General Info\nText."), undefined);
    assert.equal(emergencyInfo(""), undefined);
    assert.equal(emergencyInfo("Emergency Info\nNot a heading."), undefined);
    assert.equal(emergencyInfo("##Emergency Info\nNot a heading."), undefined);
  });

  test("gives the labels a new country page starts with under it, the embassy's and the local services', for a traveller to fill in", () => {
    const text = emergencyInfo(startingText("country"))!;
    assert.match(text, /^### Embassy\n\n- \*\*Address:\*\*\n/);
    assert.match(text, /### Local Services\n\n\* \*\*Emergency Line:\*\*$/);
    assert.ok(!text.includes("## Notes"));
  });

  test("gives empty text where nothing is written under it", () => assert.equal(emergencyInfo("## Notes\n\n# Emergency Info\n\n# Money\n"), ""));
});

describe("the days the sheet lists (WEB:SCREENS-F23)", () => {
  const day = (date: string): CalendarDay => ({ date, countries: [], stretches: [], fixed: [] });
  const trip = Array.from({ length: 20 }, (_, i) => day(`2026-12-${String(i + 1).padStart(2, "0")}`));
  const mine = { first: "2026-12-06", last: "2026-12-13" };
  const dates = (days: CalendarDay[]) => days.map((d) => d.date);

  test("before the trip, each of the traveller's own days", () =>
    assert.deepEqual(dates(sheetDays(trip, "2026-12-03", mine)), ["2026-12-06", "2026-12-07", "2026-12-08", "2026-12-09", "2026-12-10", "2026-12-11", "2026-12-12", "2026-12-13"]));

  test("during it, from today to their last", () =>
    assert.deepEqual(dates(sheetDays(trip, "2026-12-08", mine)), ["2026-12-08", "2026-12-09", "2026-12-10", "2026-12-11", "2026-12-12", "2026-12-13"]));

  test("on their last day, that day alone", () => assert.deepEqual(dates(sheetDays(trip, "2026-12-13", mine)), ["2026-12-13"]));

  test("after it, none", () => assert.deepEqual(sheetDays(trip, "2026-12-14", mine), []));
});
