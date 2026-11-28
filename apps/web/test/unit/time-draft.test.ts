// Checking a time in a form before it is sent, and the zones that hold what a traveller types
// (docs/spec/web/screens.md §4.4, §4.5, §4.9): each problem beside the part of the field at fault,
// in a traveller's words (WEB:SCREENS-F19).

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, test } from "node:test";
import { loadRules } from "@itinero/trip-time";
import { checkTime, emptyTime, knownZone, matchZones, type TimeDraft } from "../../src/screens/time-draft.ts";

const rules = readFileSync(new URL(import.meta.resolve("@itinero/trip-time/rules/2026f.json")), "utf8");
assert.ok(loadRules(rules).ok);
const parsed = JSON.parse(rules) as { zones: Record<string, unknown>; aliases: Record<string, unknown> };
const ZONES = [...Object.keys(parsed.zones), ...Object.keys(parsed.aliases)].sort();

const at = (patch: Partial<TimeDraft>): TimeDraft => ({ ...emptyTime("America/Santiago"), date: "2026-12-04", time: "09:00", ...patch });

describe("the zones that hold what is typed (WEB:SCREENS-F19)", () => {
  test("a city typed in lower case, with a space, finds its zone first", () => {
    assert.equal(matchZones("buenos aires", ZONES)[0], "America/Argentina/Buenos_Aires");
    assert.equal(matchZones("santiago", ZONES)[0], "America/Santiago");
  });
  test("a region finds the zones within it", () => assert.ok(matchZones("europe", ZONES).every((zone) => zone.startsWith("Europe/"))));
  test("nothing typed, or a word no zone holds, finds none", () => {
    assert.deepEqual(matchZones("  ", ZONES), []);
    assert.deepEqual(matchZones("local", ZONES), []);
  });
  test("at most the number asked for are found", () => assert.equal(matchZones("america", ZONES, 6).length, 6));
  test("a zone typed in another case is the one the rules name", () => {
    assert.equal(knownZone(" america/santiago ", ZONES), "America/Santiago");
    assert.equal(knownZone("Santiago", ZONES), undefined);
  });
});

describe("a time's problems, beside the part at fault (WEB:SCREENS-F19)", () => {
  test("a whole time has none", () => assert.equal(checkTime(at({}), ZONES), undefined));

  test("a zone the rules do not name is put beside the zone, in plain words", () => {
    assert.deepEqual(checkTime(at({ zone: "local" }), ZONES), {
      part: "zone",
      words: "“local” is not a time zone Itinero knows. Choose one from the list, such as America/Santiago.",
    });
  });
  test("a zone close to one the rules name offers it", () => {
    assert.equal(checkTime(at({ zone: "Guatemala" }), ZONES)?.words, "“Guatemala” is not a time zone Itinero knows. Choose one from the list, such as America/Guatemala.");
  });
  test("a zone in another case is taken", () => assert.equal(checkTime(at({ zone: "america/santiago" }), ZONES), undefined));

  test("each part left empty is put beside that part", () => {
    assert.deepEqual(checkTime(at({ date: "" }), ZONES), { part: "date", words: "Choose a date." });
    assert.deepEqual(checkTime(at({ time: "" }), ZONES), { part: "time", words: "Choose a time." });
    assert.deepEqual(checkTime(at({ kind: "window", endTime: "" }), ZONES), { part: "endTime", words: "Choose when it ends." });
    assert.equal(checkTime(at({ zone: " " }), ZONES)?.part, "zone");
  });
  test("a part of the day needs no clock time", () => assert.equal(checkTime(at({ kind: "part", time: "" }), ZONES), undefined));

  test("a time the clocks skip is put beside the time", () => {
    assert.equal(checkTime(at({ zone: "Europe/London", date: "2026-03-29", time: "01:30" }), ZONES)?.part, "time");
  });
  test("a window ending before it starts is put beside its end", () => {
    assert.deepEqual(checkTime(at({ kind: "window", time: "18:00", endTime: "17:00" }), ZONES), { part: "endTime", words: "It ends before it starts. Choose a later end." });
  });
});
