// A traveller's page templates (spec §4.9): a title and text kept outside any trip, held to a
// page's limits, placed among the traveller's others, and written in a text form of their own.

import { checkId, checkText, checkTitle, fields, text } from "./apply.ts";
import { between, ORDER } from "./order.ts";
import { canonical, readJson, type Json } from "./text.ts";
import { attempt, fail, type Id, type PageTemplate, type Placed, type Result, type TemplateChange } from "./types.ts";

function makeTemplate(fieldsOf: Omit<PageTemplate, "format">): PageTemplate {
  return Object.freeze({
    format: 1,
    id: fieldsOf.id,
    owner: fieldsOf.owner,
    order: fieldsOf.order,
    title: fieldsOf.title,
    text: fieldsOf.text,
  });
}

function compare(a: Placed, b: Placed): number {
  if (a.order !== b.order) return a.order < b.order ? -1 : 1;
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

/** Checks a list holds identifiers and orders, and gives it sorted by order, then identifier. */
function readList<T extends Placed>(list: readonly T[]): T[] {
  if (!Array.isArray(list)) fail("malformed", "The list is not a list.");
  for (const entry of list) {
    if (typeof entry !== "object" || entry === null) fail("malformed", "The list's template is not an object.");
    text(entry.id, "list's identifier");
    text(entry.order, "list's order");
  }
  return [...list].sort(compare);
}

/** The list sorted, as checklists' ordered gives it. A list not of identifiers and orders throws. */
export function orderedTemplates<T extends Placed>(list: readonly T[]): readonly T[] {
  return Object.freeze(readList(list));
}

export function newPageTemplate(id: Id, owner: Id, title: string, body: string, list: readonly Placed[]): Result<PageTemplate> {
  return attempt(() => {
    checkId(text(id, "template's identifier"), "template's identifier");
    checkId(text(owner, "template's owner"), "template's owner");
    const trimmed = checkTitle(text(title, "template's title"), "template");
    checkText(text(body, "template's text"), "template");
    return makeTemplate({ id, owner, order: between(readList(list).at(-1)?.order, undefined), title: trimmed, text: body });
  });
}

const OPS: Record<TemplateChange["op"], readonly string[]> = {
  rename: ["title"],
  write: ["text"],
  place: ["order"],
};

export function applyToTemplate(template: PageTemplate, change: TemplateChange): Result<PageTemplate> {
  return attempt(() => {
    const op = (change as { op?: unknown } | null)?.op;
    if (typeof op !== "string" || !(op in OPS)) fail("malformed", `The change ${JSON.stringify(op)} is not one made to a page template.`);
    const r = fields(change, `change ${op}`, ["op", "template", ...OPS[op as TemplateChange["op"]]]);
    if (text(r.template, "change's template") !== template.id) {
      fail("wrong-template", `The change names the template ${JSON.stringify(r.template)}, not ${JSON.stringify(template.id)}.`);
    }
    const next: Omit<PageTemplate, "format"> = { ...template };
    switch (op as TemplateChange["op"]) {
      case "rename":
        next.title = checkTitle(text(r.title, "template's title"), "template");
        break;
      case "write":
        next.text = text(r.text, "template's text");
        checkText(next.text, "template");
        break;
      case "place": {
        const order = text(r.order, "change's order");
        if (!ORDER.test(order)) fail("bad-order", `The order ${JSON.stringify(order)} is not in the form of an order.`);
        next.order = order;
        break;
      }
    }
    return makeTemplate(next);
  });
}

/** The place change that moves a template after another of the list, or first where `after` is absent. */
export function placeTemplateAfter(list: readonly Placed[], id: Id, after?: Id): Result<Extract<TemplateChange, { op: "place" }>> {
  return attempt((): Extract<TemplateChange, { op: "place" }> => {
    const sorted = readList(list);
    const moving = sorted.find((t) => t.id === id);
    if (!moving) fail("unknown-id", `The list holds no template ${JSON.stringify(id)}.`);
    if (after !== undefined && !sorted.some((t) => t.id === after)) fail("unknown-id", `The list holds no template ${JSON.stringify(after)}.`);
    let order: string;
    if (after === id) {
      order = moving.order;
    } else {
      const others = sorted.filter((t) => t.id !== id);
      if (after === undefined) {
        order = between(undefined, others[0]?.order);
      } else {
        const at = others.findIndex((t) => t.id === after);
        order = between(others[at]!.order, others[at + 1]?.order);
      }
    }
    return Object.freeze({ op: "place", template: id, order });
  });
}

// The text form (§5.2), checked for its form only, so a template stored once is always read back.

export function templateToText(template: PageTemplate): string {
  return canonical(JSON.parse(JSON.stringify(template)) as Json);
}

export function templateChangeToText(change: TemplateChange): string {
  return canonical(JSON.parse(JSON.stringify(change)) as Json);
}

export function templateFromText(source: string): Result<PageTemplate> {
  return attempt(() => {
    const json = readJson(source, "template");
    if (typeof json === "object" && json !== null && "format" in json && (json as { format: unknown }).format !== 1) {
      fail("unknown-format", `The template is written in format ${JSON.stringify((json as { format: unknown }).format)}, and the pages component reads format 1.`);
    }
    const r = fields(json, "template", ["format", "id", "owner", "order", "title", "text"]);
    const order = text(r.order, "template's order");
    if (!ORDER.test(order)) fail("malformed", `The template's order ${JSON.stringify(order)} is not in the form of an order.`);
    return makeTemplate({
      id: text(r.id, "template's identifier"),
      owner: text(r.owner, "template's owner"),
      order,
      title: text(r.title, "template's title"),
      text: text(r.text, "template's text"),
    });
  });
}

export function templateChangeFromText(source: string): Result<TemplateChange> {
  return attempt((): TemplateChange => {
    const json = readJson(source, "change");
    const op = (json as { op?: unknown } | null)?.op;
    if (typeof op !== "string" || !(op in OPS)) fail("malformed", `The change ${JSON.stringify(op)} is not one made to a page template.`);
    const field = OPS[op as TemplateChange["op"]][0]!;
    const r = fields(json, "change", ["op", "template", field]);
    return Object.freeze({ op, template: text(r.template, "change's template"), [field]: text(r[field], `change's ${field}`) } as TemplateChange);
  });
}
