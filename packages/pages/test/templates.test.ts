// Page templates (spec §4.9, §5.2): every check in the verification of PLN:PAGES-F12, and each
// refusal of §3.3 that a template's functions return.

import assert from "node:assert/strict";
import { describe, test } from "node:test";
import {
  applyToTemplate,
  newPageTemplate,
  orderedTemplates,
  placeTemplateAfter,
  startingText,
  templateChangeFromText,
  templateChangeToText,
  templateFromText,
  templateToText,
  type PageTemplate,
  type TemplateChange,
} from "../src/index.ts";
import { ORDER } from "../src/order.ts";
import { ok, refusal } from "./helpers.ts";

const RESEARCH = "## Getting Around\n\n- [ ] Bip! card\n- [x] Metro map\n\n¿Cachai? Al tiro, po.\n";

const research = (): PageTemplate => ok(newPageTemplate("research", "ana", "Country research", RESEARCH, []));
const change = (t: PageTemplate, c: unknown) => applyToTemplate(t, c as TemplateChange);

describe("PLN:PAGES-F12 — a page template holds a title and text as a page does, and is placed among its traveller's others", () => {
  test("a template's text reads back unchanged, and through its stored form", () => {
    const t = research();
    assert.equal(t.text, RESEARCH);
    assert.equal(t.title, "Country research");
    assert.equal(t.owner, "ana");
    assert.deepEqual(ok(templateFromText(templateToText(t))), t);
    assert.equal(templateToText(ok(templateFromText(templateToText(t)))), templateToText(t));
  });

  test("a second template goes after the first, and placing it first lists it first", () => {
    const first = research();
    const second = ok(newPageTemplate("city", "ana", "City research", startingText("page"), [first]));
    assert.ok(second.order > first.order);
    assert.deepEqual(orderedTemplates([second, first]).map((t) => t.id), ["research", "city"]);
    const placed = ok(placeTemplateAfter([first, second], "city"));
    assert.deepEqual(placed, { op: "place", template: "city", order: placed.order });
    const moved = ok(change(second, placed));
    assert.deepEqual(orderedTemplates([first, moved]).map((t) => t.id), ["city", "research"]);
  });

  test("a rename and a rewrite are kept, text of exactly 100,000 characters among them", () => {
    let t = ok(change(research(), { op: "rename", template: "research", title: "  Research  " }));
    assert.equal(t.title, "Research");
    const longest = "é".repeat(100_000);
    t = ok(change(t, { op: "write", template: "research", text: longest }));
    assert.equal(t.text, longest);
    assert.equal(ok(newPageTemplate("long", "ana", "Long", longest, [])).text, longest);
  });

  test("text of 100,001 characters and a title of 201 are refused, with the reason, and the template is unchanged", () => {
    const t = research();
    const text = refusal(change(t, { op: "write", template: "research", text: "a".repeat(100_001) }));
    assert.equal(text.code, "text-length");
    assert.match(text.message, /100,000/);
    const title = refusal(change(t, { op: "rename", template: "research", title: "a".repeat(201) }));
    assert.equal(title.code, "bad-title");
    assert.match(title.message, /200/);
    assert.equal(refusal(newPageTemplate("x", "ana", "X", "a".repeat(100_001), [])).code, "text-length");
    assert.equal(refusal(newPageTemplate("x", "ana", "a".repeat(201), "", [])).code, "bad-title");
    assert.deepEqual(t, research());
  });

  test("a change naming another template is refused", () => {
    assert.equal(refusal(change(research(), { op: "rename", template: "city", title: "City" })).code, "wrong-template");
  });
});

describe("page templates' refusals and forms", () => {
  test("malformed", () => {
    const t = research();
    for (const c of [null, {}, { op: "bury", template: "research" }, { op: "rename", template: "research" },
      { op: "write", template: "research", text: 1 }, { op: "place", template: "research", order: "V", extra: true }]) {
      assert.equal(refusal(change(t, c)).code, "malformed", JSON.stringify(c));
    }
    assert.equal(refusal(templateChangeFromText('{"op":"write","template":"research"}')).code, "malformed");
    assert.equal(refusal(templateFromText('{"format":1,"id":"a","owner":"o","order":"10","title":"A","text":""}')).code, "malformed");
    assert.equal(refusal(templateFromText("not json")).code, "malformed");
    assert.equal(refusal(newPageTemplate("x", "ana", "X", 3 as never, [])).code, "malformed");
  });

  test("bad-id, bad-title, bad-order, unknown-id and unknown-format", () => {
    assert.equal(refusal(newPageTemplate("a b", "ana", "X", "", [])).code, "bad-id");
    assert.equal(refusal(newPageTemplate("x", "", "X", "", [])).code, "bad-id");
    assert.equal(refusal(newPageTemplate("x", "ana", "  ", "", [])).code, "bad-title");
    assert.equal(refusal(change(research(), { op: "place", template: "research", order: "V0" })).code, "bad-order");
    assert.equal(refusal(placeTemplateAfter([research()], "nowhere")).code, "unknown-id");
    assert.equal(refusal(placeTemplateAfter([research()], "research", "nowhere")).code, "unknown-id");
    assert.equal(refusal(templateFromText('{"format":2}')).code, "unknown-format");
  });

  test("a change reads back unchanged from its text form", () => {
    for (const c of [
      { op: "rename", template: "research", title: "Research" },
      { op: "write", template: "research", text: RESEARCH },
      { op: "place", template: "research", order: "V" },
    ] satisfies TemplateChange[]) {
      assert.deepEqual(ok(templateChangeFromText(templateChangeToText(c))), c);
    }
  });

  test("a template placed after itself keeps its place, and a thousand placed first keep their orders in form", () => {
    const t = research();
    assert.equal(ok(placeTemplateAfter([t], "research", "research")).order, t.order);
    let list: PageTemplate[] = [t];
    for (let n = 0; n < 1000; n++) {
      const made = ok(newPageTemplate(`t${n}`, "ana", `T${n}`, "", list));
      const placed = ok(applyToTemplate(made, ok(placeTemplateAfter([...list, made], made.id))));
      assert.match(placed.order, ORDER);
      list = [...list, placed];
      assert.equal(orderedTemplates(list)[0]!.id, made.id);
    }
  });
});
