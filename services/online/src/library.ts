// planner/library: each traveller's library of checklist templates and page templates, outside any
// trip, in two tables of the online side's D1 database. docs/spec/planner/library.md specifies it,
// and its sections are cited.

import { env } from "cloudflare:workers";
import { apply, changeFromText, checklistFromText, checklistToText, copyChecklist, newChecklist, ordered, type Checklist } from "@itinero/checklists";
import { applyToTemplate, newPageTemplate, templateChangeFromText, templateFromText, templateToText, type PageTemplate } from "@itinero/pages";
import type { AccountId } from "./accounts.ts";
import { defaultTemplates } from "./defaults.ts";
import { accept, type Refusal, type Result } from "./result.ts";

/** A library holds at most this many templates of each kind (PLN:LIBRARY-F5). */
export const MAX_TEMPLATES = 100;
/** A request whose write loses a race this many times running is refused with `busy` (§4). */
const TRIES = 3;

/** A template is a checklist's or a page's (§4.1). */
export type Kind = "checklist" | "page";
type Listed = { id: string; changed: number; template?: string; shared?: true };
/** A trip-mate's shared templates, as of their library's sequence (§4.7). */
export type Mate = { owner: AccountId; name: string; sequence: number; templates: Listed[]; pageTemplates: Listed[] };
export type Synced = { sequence: number; templates: Listed[]; pageTemplates: Listed[]; mates?: Mate[] };
/** For each trip-mate a device holds shared templates of, the sequence it holds them as of (§4.7). */
export type Held = Record<string, number>;

/**
 * A condition that holds where the account at ?1 and the account in `other` are both members of a
 * trip, neither removed (§4.7). Membership is access/membership's table of the same database.
 */
const mates = (other: string) =>
  `EXISTS (SELECT 1 FROM members m1 JOIN members m2 ON m2.trip = m1.trip
     WHERE m1.account = ?1 AND m2.account = ${other} AND m1.removed IS NULL AND m2.removed IS NULL)`;

const refuse = <T>(code: string, message: string): Result<T> => ({ ok: false, refusal: { code, message } });
const unknown = <T>() => refuse<T>("unknown-template", "Your library holds no such template.");
const passOn = <T>(refusal: Refusal): Result<T> => ({ ok: false, refusal: { code: refusal.code, message: refusal.message } });

/** What D1 reports for each statement, for the cost tests of §4.9. Unset outside them. */
let meter: ((meta: D1Meta) => void) | undefined;
export function setMeter(next: ((meta: D1Meta) => void) | undefined): void {
  meter = next;
}
function metered<T>(results: D1Result<T>[]): D1Result<T>[] {
  for (const r of results) meter?.(r.meta);
  return results;
}

const sequenceOf = (account: AccountId) => env.DB.prepare("SELECT sequence FROM libraries WHERE account = ?1").bind(account);
/** A condition that holds only where the library's sequence is still the one read, bound at ?n (§4). */
const still = (n: number) => `(SELECT sequence FROM libraries WHERE account = ?1) = ?${n}`;

/**
 * Makes the account's library, holding the default templates, with a sequence of 1 (§4.6). The
 * batch inserts the templates only while the library is still missing, then makes its row, so two
 * requests making it at once give it the defaults once.
 */
async function make(account: AccountId): Promise<void> {
  const missing = "NOT EXISTS (SELECT 1 FROM libraries WHERE account = ?1)";
  metered(
    await env.DB.batch([
      ...defaultTemplates(account).map((t) =>
        env.DB.prepare(`INSERT INTO templates (account, id, changed, ord, text, kind) SELECT ?1, ?2, 1, ?3, ?4, 'checklist' WHERE ${missing}`)
          .bind(account, t.id, t.order, checklistToText(t)),
      ),
      env.DB.prepare("INSERT OR IGNORE INTO libraries (account, sequence) VALUES (?1, 1)").bind(account),
    ]),
  );
}

/**
 * Reads the library, plans a write guarded by the sequence read, and runs it in one batch that
 * raises the sequence last (§4). Where the sequence moved in between, it reads again.
 */
async function write(account: AccountId, plan: (sequence: number) => Promise<Result<D1PreparedStatement[]>>): Promise<Result<{ sequence: number }>> {
  for (let attempt = 0; attempt < TRIES; attempt++) {
    let read = await sequenceOf(account).first<{ sequence: number }>();
    // A library is made by the first request that uses it (§4).
    if (read === null) {
      await make(account);
      read = await sequenceOf(account).first<{ sequence: number }>();
    }
    const sequence = read!.sequence;
    const planned = await plan(sequence);
    if (!planned.ok) return planned;
    const raise = env.DB.prepare("UPDATE libraries SET sequence = ?2 WHERE account = ?1 AND sequence = ?3").bind(account, sequence + 1, sequence);
    const results = metered(await env.DB.batch([...planned.value, raise]));
    if (results.at(-1)!.meta.changes === 1) return accept({ sequence: sequence + 1 });
  }
  return refuse("busy", "Your library changed while this was being saved, three times running. Try again.");
}

/** Every template's identifier, order and kind, for placing a new one among those of its kind (§4.2). */
async function placed(account: AccountId): Promise<{ id: string; order: string; kind: Kind }[]> {
  const rows = await env.DB.prepare('SELECT id, ord AS "order", kind FROM templates WHERE account = ?1').bind(account).all<{ id: string; order: string; kind: Kind }>();
  meter?.(rows.meta);
  return rows.results;
}

/** The text of a template of the kind given, or undefined where the library holds none of that kind. */
async function held(account: AccountId, id: string, kind?: Kind): Promise<string | undefined> {
  const row = await env.DB.prepare("SELECT text FROM templates WHERE account = ?1 AND id = ?2 AND (?3 IS NULL OR kind = ?3)")
    .bind(account, id, kind ?? null)
    .first<{ text: string }>();
  return row?.text;
}

function insert(account: AccountId, kind: Kind, id: string, order: string, text: string, sequence: number): D1PreparedStatement {
  return env.DB.prepare(`INSERT INTO templates (account, id, changed, ord, text, kind) SELECT ?1, ?2, ?3, ?4, ?5, ?7 WHERE ${still(6)}`)
    .bind(account, id, sequence + 1, order, text, sequence, kind);
}

function update(account: AccountId, id: string, order: string, text: string, sequence: number): D1PreparedStatement {
  return env.DB.prepare(`UPDATE templates SET text = ?3, ord = ?4, changed = ?5 WHERE account = ?1 AND id = ?2 AND ${still(6)}`)
    .bind(account, id, text, order, sequence + 1, sequence);
}

/** The refusals every new template meets: a full library of its kind, or an identifier already held (§4.2). */
function room(all: { id: string; kind: Kind }[], kind: Kind, id: string): Result<never> | undefined {
  const what = kind === "page" ? "page templates" : "checklist templates";
  if (all.filter((t) => t.kind === kind).length >= MAX_TEMPLATES) return refuse("library-full", `Your library already holds ${MAX_TEMPLATES} ${what}. Delete one first.`);
  if (all.some((t) => t.id === id)) return refuse("duplicate-template", "Your library already holds a template of that identifier.");
  return undefined;
}

// §4.2 Adding a template.

export async function addTemplate(account: AccountId, body: Record<string, unknown>): Promise<Result<{ sequence: number }>> {
  const { id, title, from } = body;
  const keys = Object.keys(body);
  if (typeof id !== "string" || (title === undefined) === (from === undefined) || keys.some((k) => !["id", "title", "from"].includes(k))) {
    return refuse("malformed", "A new template needs its identifier, and either a title or a checklist to copy.");
  }
  if (title !== undefined && typeof title !== "string") return refuse("malformed", "A new template's title is text.");
  if (from !== undefined && typeof from !== "string") return refuse("malformed", "The checklist copied is in the checklists' text form.");
  let source: Checklist | undefined;
  if (from !== undefined) {
    const read = checklistFromText(from as string);
    if (!read.ok) return passOn(read.refusal);
    if (read.value.owner !== account) return refuse("not-yours", "The checklist copied belongs to another traveller.");
    source = read.value;
  }
  return write(account, async (sequence) => {
    const all = await placed(account);
    const full = room(all, "checklist", id);
    if (full) return full;
    const list = all.filter((t) => t.kind === "checklist").map(({ id, order }) => ({ id, order }));
    const made = source ? copyChecklist(source, id, list) : newChecklist(id, account, title as string, list);
    if (!made.ok) return passOn(made.refusal);
    return accept([insert(account, "checklist", made.value.id, made.value.order, checklistToText(made.value), sequence)]);
  });
}

// §4.2 Adding a page template.

export async function addPageTemplate(account: AccountId, body: Record<string, unknown>): Promise<Result<{ sequence: number }>> {
  const { id, title, text } = body;
  if (typeof id !== "string" || typeof title !== "string" || typeof text !== "string" || Object.keys(body).length !== 3) {
    return refuse("malformed", "A new page template needs its identifier, its title and its text, alone.");
  }
  return write(account, async (sequence) => {
    const all = await placed(account);
    const full = room(all, "page", id);
    if (full) return full;
    const list = all.filter((t) => t.kind === "page").map(({ id, order }) => ({ id, order }));
    const made = newPageTemplate(id, account, title, text, list);
    if (!made.ok) return passOn(made.refusal);
    return accept([insert(account, "page", made.value.id, made.value.order, templateToText(made.value), sequence)]);
  });
}

// §4.3 Changing a template.

export async function changeTemplate(account: AccountId, body: Record<string, unknown>): Promise<Result<{ sequence: number }>> {
  if (typeof body.change !== "string" || Object.keys(body).length !== 1) return refuse("malformed", "A change to a template is sent as its text, alone.");
  const change = changeFromText(body.change);
  if (!change.ok) return passOn(change.refusal);
  return write(account, async (sequence) => {
    const text = await held(account, change.value.checklist, "checklist");
    if (text === undefined) return unknown();
    const template = checklistFromText(text);
    if (!template.ok) return passOn(template.refusal);
    const changed = apply(template.value, change.value);
    if (!changed.ok) return passOn(changed.refusal);
    const next = changed.value;
    return accept([update(account, next.id, next.order, checklistToText(next), sequence)]);
  });
}

// §4.3 Changing a page template.

export async function changePageTemplate(account: AccountId, body: Record<string, unknown>): Promise<Result<{ sequence: number }>> {
  if (typeof body.change !== "string" || Object.keys(body).length !== 1) return refuse("malformed", "A change to a page template is sent as its text, alone.");
  const change = templateChangeFromText(body.change);
  if (!change.ok) return passOn(change.refusal);
  return write(account, async (sequence) => {
    const text = await held(account, change.value.template, "page");
    if (text === undefined) return unknown();
    const template = templateFromText(text);
    if (!template.ok) return passOn(template.refusal);
    const changed = applyToTemplate(template.value, change.value);
    if (!changed.ok) return passOn(changed.refusal);
    const next: PageTemplate = changed.value;
    return accept([update(account, next.id, next.order, templateToText(next), sequence)]);
  });
}

// §4.5 Deleting a template.

export async function deleteTemplate(account: AccountId, id: string): Promise<Result<{ sequence: number }>> {
  return write(account, async (sequence) => {
    if ((await held(account, id)) === undefined) return unknown();
    return accept([env.DB.prepare(`DELETE FROM templates WHERE account = ?1 AND id = ?2 AND ${still(3)}`).bind(account, id, sequence)]);
  });
}

// §4.7 Sharing a template.

export async function shareTemplate(account: AccountId, body: Record<string, unknown>): Promise<Result<{ sequence: number }>> {
  const { id, shared } = body;
  if (typeof id !== "string" || typeof shared !== "boolean" || Object.keys(body).length !== 2) {
    return refuse("malformed", "A share names its template, and whether it is shared.");
  }
  return write(account, async (sequence) => {
    if ((await held(account, id)) === undefined) return unknown();
    return accept([
      env.DB.prepare(`UPDATE templates SET shared = ?3, changed = ?4 WHERE account = ?1 AND id = ?2 AND ${still(5)}`)
        .bind(account, id, shared ? 1 : 0, sequence + 1, sequence),
    ]);
  });
}

// §4.8 Copying a trip-mate's shared template.

export async function copyShared(account: AccountId, body: Record<string, unknown>): Promise<Result<{ sequence: number }>> {
  const { id, owner, template } = body;
  if (typeof id !== "string" || typeof owner !== "string" || typeof template !== "string" || Object.keys(body).length !== 3) {
    return refuse("malformed", "A copy needs its new identifier, and the owner and identifier of the template copied.");
  }
  // A template not shared with the traveller is refused as one nobody holds, so no refusal says it exists.
  const source = await env.DB.prepare(`SELECT kind, text FROM templates t WHERE t.account = ?2 AND t.id = ?3 AND t.shared = 1 AND ?2 <> ?1 AND ${mates("t.account")}`)
    .bind(account, owner, template)
    .first<{ kind: Kind; text: string }>();
  if (source === null) return unknown();
  return write(account, async (sequence) => {
    const all = await placed(account);
    const full = room(all, source.kind, id);
    if (full) return full;
    const list = all.filter((t) => t.kind === source.kind).map(({ id, order }) => ({ id, order }));
    if (source.kind === "page") {
      const read = templateFromText(source.text);
      if (!read.ok) return passOn(read.refusal);
      const made = newPageTemplate(id, account, read.value.title, read.value.text, list);
      if (!made.ok) return passOn(made.refusal);
      return accept([insert(account, "page", made.value.id, made.value.order, templateToText(made.value), sequence)]);
    }
    const read = checklistFromText(source.text);
    if (!read.ok) return passOn(read.refusal);
    // The copy is the traveller's own, so it takes their account as its owner.
    const made = copyChecklist({ ...read.value, owner: account }, id, list);
    if (!made.ok) return passOn(made.refusal);
    return accept([insert(account, "checklist", made.value.id, made.value.order, checklistToText(made.value), sequence)]);
  });
}

// §4.4 Catching a device up.

export async function sync(account: AccountId, since: number | undefined, holding?: Held): Promise<Synced> {
  const after = since ?? 0;
  const statements = () => [
    sequenceOf(account),
    env.DB.prepare('SELECT id, changed, ord AS "order", kind, shared, CASE WHEN changed > ?2 THEN text END AS text FROM templates WHERE account = ?1').bind(account, after),
    // §4.7 The templates trip-mates share, read through the partial index of shared templates.
    ...(holding === undefined
      ? []
      : [
          env.DB.prepare(
            // The trip-mates and the sequence the device holds of each are worked out once, and
            // materialised, so that no template's row reads them again: each would count as rows read.
            `WITH h AS MATERIALIZED (SELECT key, value FROM json_each(?2)),
                  m AS MATERIALIZED (SELECT DISTINCT m2.account AS owner FROM members m1 JOIN members m2 ON m2.trip = m1.trip
                                      WHERE m1.account = ?1 AND m2.account <> ?1 AND m1.removed IS NULL AND m2.removed IS NULL),
                  s AS MATERIALIZED (SELECT m.owner, a.name, l.sequence AS ownerSequence, coalesce(h.value, 0) AS since
                                       FROM m JOIN accounts a ON a.id = m.owner JOIN libraries l ON l.account = m.owner
                                       LEFT JOIN h ON h.key = m.owner)
             SELECT s.owner, s.name, s.ownerSequence, t.id, t.changed, t.ord AS "order", t.kind, 0 AS shared,
                    CASE WHEN t.changed > s.since THEN t.text END AS text
               FROM s JOIN templates t INDEXED BY templates_shared ON t.account = s.owner AND t.shared = 1`,
          ).bind(account, JSON.stringify(holding)),
        ]),
  ];
  const read = async () => metered(await env.DB.batch<Record<string, unknown>>(statements()));
  let [sequence, rows, shared] = await read();
  // A library is made by the first request that uses it, a catch-up included (§4).
  if (sequence!.results.length === 0) {
    await make(account);
    [sequence, rows, shared] = await read();
  }
  type Row = { id: string; changed: number; order: string; kind: Kind; shared: number; text: string | null };
  // Each kind is listed in its own order. Both packages order a list the same way: by order, then identifier.
  const of = (all: Row[], kind: Kind): Listed[] =>
    ordered(all.filter((r) => r.kind === kind).map((r) => ({ ...r }))).map((r) => {
      const listed: Listed = { id: r.id, changed: r.changed };
      if (r.text !== null) listed.template = r.text;
      if (r.shared === 1) listed.shared = true;
      return listed;
    });
  const own = rows!.results as Row[];
  const synced: Synced = {
    sequence: (sequence!.results[0] as { sequence: number } | undefined)?.sequence ?? 0,
    templates: of(own, "checklist"),
    pageTemplates: of(own, "page"),
  };
  if (shared !== undefined) {
    const byOwner = new Map<string, (Row & { owner: string; name: string; ownerSequence: number })[]>();
    for (const r of shared.results as (Row & { owner: string; name: string; ownerSequence: number })[]) {
      byOwner.set(r.owner, [...(byOwner.get(r.owner) ?? []), r]);
    }
    synced.mates = [...byOwner.entries()]
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
      .map(([owner, list]) => ({
        owner,
        name: list[0]!.name,
        sequence: list[0]!.ownerSequence,
        templates: of(list, "checklist"),
        pageTemplates: of(list, "page"),
      }));
  }
  return synced;
}
