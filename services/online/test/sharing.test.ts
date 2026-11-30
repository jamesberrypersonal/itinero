// Shared templates in planner/library (docs/spec/planner/library.md §4.7, §4.8): every check in the
// verification of PLN:LIBRARY-F9 to PLN:LIBRARY-F11, the shared checks of PLN:LIBRARY-NFR1, and the
// cost of a catch-up with trip-mates' templates (PLN:LIBRARY-NFR2).

import { env } from "cloudflare:test";
import { afterEach, describe, expect, test } from "vitest";
import { changeToText, checklistFromText } from "@itinero/checklists";
import { templateChangeToText, templateFromText } from "@itinero/pages";
import { DEFAULT_TEMPLATES } from "../src/defaults.ts";
import { MAX_TEMPLATES, setMeter } from "../src/library.ts";
import { createTrip } from "../src/membership.ts";
import { api, expectRefused, json, signIn, type SignedIn } from "./helpers.ts";

type Listed = { id: string; changed: number; template?: string; shared?: true };
type Mate = { owner: string; name: string; sequence: number; templates: Listed[]; pageTemplates: Listed[] };
type Synced = { sequence: number; templates: Listed[]; pageTemplates: Listed[]; mates?: Mate[] };

let count = 0;
/** A traveller whose library has been made and emptied of its default templates. */
async function traveller(name: string): Promise<SignedIn> {
  count++;
  const t = await signIn({ sub: `sharing-${count}`, email: `${name.toLowerCase()}${count}@example.com`, name, emailVerified: true });
  for (const { id } of DEFAULT_TEMPLATES) expect((await remove(t, id)).status).toBe(200);
  return t;
}

let trips = 0;
/** A trip made by its first traveller, with every other a member. */
async function trip(...who: SignedIn[]): Promise<string> {
  trips++;
  const id = `sharing-trip-${trips}`;
  await createTrip(id, who[0]!.account);
  for (const t of who.slice(1)) {
    await env.DB.prepare("INSERT INTO members (trip, account, admin, creator, joined) VALUES (?1, ?2, 0, 0, 0)").bind(id, t.account).run();
  }
  return id;
}
const leave = (id: string, who: SignedIn) => env.DB.prepare("UPDATE members SET removed = 1 WHERE trip = ?1 AND account = ?2").bind(id, who.account).run();

const add = (who: SignedIn, body: unknown) => api("/api/library/templates", { method: "POST", session: who.session, body });
const addPage = (who: SignedIn, body: unknown) => api("/api/library/page-templates", { method: "POST", session: who.session, body });
const share = (who: SignedIn, id: string, shared = true) => api("/api/library/shares", { method: "POST", session: who.session, body: { id, shared } });
const copy = (who: SignedIn, body: unknown) => api("/api/library/copies", { method: "POST", session: who.session, body });
const remove = (who: SignedIn, id: string) => api(`/api/library/templates/${id}`, { method: "DELETE", session: who.session });
const syncOf = async (who: SignedIn, body: { since?: number; mates?: Record<string, number> } = {}) =>
  json<Synced>(await api("/api/library/sync", { method: "POST", session: who.session, body }));
const matesOf = async (who: SignedIn, held: Record<string, number> = {}) => (await syncOf(who, { mates: held })).mates!;

async function ok(response: Response, status = 200): Promise<void> {
  expect(response.status).toBe(status);
}

/** Ana's library: Before leaving and the page template City research, shared, and Packing, not. */
async function anaShares(ana: SignedIn): Promise<void> {
  await ok(await add(ana, { id: "before", title: "Before leaving" }), 201);
  await ok(await api("/api/library/changes", { method: "POST", session: ana.session, body: { change: changeToText({ op: "add", checklist: "before", item: "pass", text: "Passport" }) } }), 200);
  await ok(await add(ana, { id: "packing", title: "Packing" }), 201);
  await ok(await addPage(ana, { id: "city", title: "City research", text: "## Getting Around\n" }), 201);
  await ok(await share(ana, "before"));
  await ok(await share(ana, "city"));
}

afterEach(() => setMeter(undefined));

describe("PLN:LIBRARY-F9 — a traveller shares a template of theirs, and stops sharing it", () => {
  test("a shared template is marked so on its traveller's devices, and is not once they stop", async () => {
    const ana = await traveller("Ana");
    await anaShares(ana);
    const shared = await syncOf(ana);
    expect(shared.templates.map((t) => [t.id, t.shared === true])).toEqual([["before", true], ["packing", false]]);
    expect(shared.pageTemplates.map((t) => [t.id, t.shared === true])).toEqual([["city", true]]);
    await ok(await share(ana, "city", false));
    const caught = await syncOf(ana, { since: shared.sequence });
    expect(caught.pageTemplates).toEqual([{ id: "city", changed: caught.sequence, template: expect.any(String) }]);
  });

  test("sharing a template the traveller does not hold is refused as for one nobody holds", async () => {
    const ana = await traveller("Ana");
    await anaShares(ana);
    const ben = await traveller("Ben");
    await trip(ana, ben);
    const nobody = await expectRefused(await share(ben, "nowhere"), 404, "unknown-template");
    expect(await expectRefused(await share(ben, "packing"), 404, "unknown-template")).toBe(nobody);
    expect((await matesOf(ben))[0]!.templates.map((t) => t.id)).toEqual(["before"]);
  });
});

describe("PLN:LIBRARY-F10 — a traveller is given the templates the members of their trips share, as they now stand", () => {
  test("a trip-mate is given each shared template with its traveller's name, and a traveller on none of the trips nothing", async () => {
    const ana = await traveller("Ana");
    await anaShares(ana);
    const ben = await traveller("Ben");
    const cleo = await traveller("Cleo");
    await trip(ana, ben);
    const mates = await matesOf(ben);
    expect(mates).toHaveLength(1);
    expect(mates[0]).toMatchObject({ owner: ana.account, name: "Ana" });
    expect(mates[0]!.templates.map((t) => t.id)).toEqual(["before"]);
    const before = checklistFromText(mates[0]!.templates[0]!.template!);
    expect(before.ok && before.value.items.map((i) => i.text)).toEqual(["Passport"]);
    expect(templateFromText(mates[0]!.pageTemplates[0]!.template!)).toMatchObject({ ok: true, value: { title: "City research" } });
    expect(await matesOf(cleo)).toEqual([]);
    expect(await matesOf(ana)).toEqual([]);
  });

  test("a rewrite reaches a trip-mate, who is given only what changed, and a template no longer shared leaves them", async () => {
    const ana = await traveller("Ana");
    await anaShares(ana);
    const ben = await traveller("Ben");
    await trip(ana, ben);
    const first = await matesOf(ben);
    const held = { [ana.account]: first[0]!.sequence };
    expect((await matesOf(ben, held))[0]!.pageTemplates.every((t) => t.template === undefined)).toBe(true);
    await ok(await api("/api/library/page-changes", { method: "POST", session: ana.session, body: { change: templateChangeToText({ op: "write", template: "city", text: "## Visas\n" }) } }));
    const caught = (await matesOf(ben, held))[0]!;
    expect(caught.templates.map((t) => t.template)).toEqual([undefined]);
    expect(templateFromText(caught.pageTemplates[0]!.template!)).toMatchObject({ ok: true, value: { text: "## Visas\n" } });
    await ok(await share(ana, "before", false));
    expect((await matesOf(ben, { [ana.account]: caught.sequence }))[0]!.templates).toEqual([]);
  });

  test("a trip-mate changes and deletes none of them, each refused as for a template nobody holds", async () => {
    const ana = await traveller("Ana");
    await anaShares(ana);
    const ben = await traveller("Ben");
    await trip(ana, ben);
    const nobody = await expectRefused(await remove(ben, "nowhere"), 404, "unknown-template");
    const rename = { change: changeToText({ op: "rename", checklist: "before", title: "Mine" }) };
    expect(await expectRefused(await api("/api/library/changes", { method: "POST", session: ben.session, body: rename }), 404, "unknown-template")).toBe(nobody);
    const write = { change: templateChangeToText({ op: "write", template: "city", text: "Mine" }) };
    expect(await expectRefused(await api("/api/library/page-changes", { method: "POST", session: ben.session, body: write }), 404, "unknown-template")).toBe(nobody);
    expect(await expectRefused(await remove(ben, "city"), 404, "unknown-template")).toBe(nobody);
    expect(await expectRefused(await remove(ben, "before"), 404, "unknown-template")).toBe(nobody);
    expect((await matesOf(ben))[0]!.pageTemplates.map((t) => t.id)).toEqual(["city"]);
  });

  test("a traveller who leaves the trip, or whose trip-mate leaves it, is given them no more, unless they share another trip", async () => {
    const ana = await traveller("Ana");
    await anaShares(ana);
    const ben = await traveller("Ben");
    const dana = await traveller("Dana");
    const chile = await trip(ana, ben, dana);
    const peru = await trip(dana, ana);
    await leave(chile, ben);
    expect(await matesOf(ben)).toEqual([]);
    await leave(chile, ana);
    expect((await matesOf(dana)).map((m) => m.name)).toEqual(["Ana"]);
    await leave(peru, ana);
    expect(await matesOf(dana)).toEqual([]);
  });

  test("a catch-up that does not ask for trip-mates' templates is given none", async () => {
    const ana = await traveller("Ana");
    await anaShares(ana);
    const ben = await traveller("Ben");
    await trip(ana, ben);
    expect((await syncOf(ben)).mates).toBeUndefined();
  });
});

describe("PLN:LIBRARY-F11 — a traveller copies a template a trip-mate shares into their own library", () => {
  test("a copy is the traveller's own, at the end of its kind, and stands apart from the template copied", async () => {
    const ana = await traveller("Ana");
    await anaShares(ana);
    const ben = await traveller("Ben");
    await trip(ana, ben);
    await ok(await add(ben, { id: "flying", title: "Flying" }), 201);
    await ok(await copy(ben, { id: "anas-before", owner: ana.account, template: "before" }), 201);
    await ok(await copy(ben, { id: "anas-city", owner: ana.account, template: "city" }), 201);
    const own = await syncOf(ben);
    expect(own.templates.map((t) => t.id)).toEqual(["flying", "anas-before"]);
    const copied = checklistFromText(own.templates[1]!.template!);
    expect(copied.ok && { owner: copied.value.owner, items: copied.value.items.map((i) => i.text) }).toEqual({ owner: ben.account, items: ["Passport"] });
    expect(own.templates[1]!.shared).toBeUndefined();
    expect(templateFromText(own.pageTemplates[0]!.template!)).toMatchObject({ ok: true, value: { owner: ben.account, title: "City research" } });
    await ok(await share(ana, "before", false));
    await ok(await remove(ana, "city"));
    const after = await syncOf(ben);
    expect(after.templates.map((t) => t.template)).toEqual(own.templates.map((t) => t.template));
    expect(after.pageTemplates.map((t) => t.template)).toEqual(own.pageTemplates.map((t) => t.template));
  });

  test("a template not shared with the traveller is refused as for one nobody holds", async () => {
    const ana = await traveller("Ana");
    await anaShares(ana);
    const ben = await traveller("Ben");
    const cleo = await traveller("Cleo");
    await trip(ana, ben);
    const nobody = await expectRefused(await copy(ben, { id: "x", owner: ana.account, template: "nowhere" }), 404, "unknown-template");
    expect(await expectRefused(await copy(ben, { id: "x", owner: ana.account, template: "packing" }), 404, "unknown-template")).toBe(nobody);
    expect(await expectRefused(await copy(cleo, { id: "x", owner: ana.account, template: "before" }), 404, "unknown-template")).toBe(nobody);
    expect(await expectRefused(await copy(ana, { id: "x", owner: ana.account, template: "before" }), 404, "unknown-template")).toBe(nobody);
    expect((await syncOf(cleo)).templates).toEqual([]);
  });

  test("a copy counts towards the traveller's limit, and its identifier must be new", async () => {
    const ana = await traveller("Ana");
    await anaShares(ana);
    const ben = await traveller("Ben");
    await trip(ana, ben);
    await ok(await add(ben, { id: "before", title: "Mine" }), 201);
    await expectRefused(await copy(ben, { id: "before", owner: ana.account, template: "before" }), 409, "duplicate-template");
    for (let n = 1; n < MAX_TEMPLATES; n++) await ok(await add(ben, { id: `t${n}`, title: `T${n}` }), 201);
    await expectRefused(await copy(ben, { id: "copy", owner: ana.account, template: "before" }), 409, "library-full");
  });
});

describe("the refusals of §3.2 for sharing", () => {
  test("malformed bodies", async () => {
    const ana = await traveller("Ana");
    for (const body of [{}, { id: "a" }, { id: "a", shared: "yes" }, { id: "a", shared: true, extra: 1 }]) {
      await expectRefused(await api("/api/library/shares", { method: "POST", session: ana.session, body }), 400, "malformed");
    }
    for (const body of [{}, { id: "a", owner: "b" }, { id: "a", owner: 1, template: "c" }]) await expectRefused(await copy(ana, body), 400, "malformed");
    const many = Object.fromEntries(Array.from({ length: 1001 }, (_, n) => [`a${n}`, 0]));
    for (const mates of [[], { x: -1 }, { x: "1" }, 3, many]) await expectRefused(await api("/api/library/sync", { method: "POST", session: ana.session, body: { mates } }), 400, "malformed");
  });

  test("a request with no session is refused", async () => {
    for (const path of ["/api/library/shares", "/api/library/copies"]) await expectRefused(await api(path, { method: "POST", body: {} }), 401, "no-session");
  });
});

describe("cost (PLN:LIBRARY-NFR2)", () => {
  test("ten travellers on one trip, each sharing ten of 100 templates, stay within the free plan with three devices each", async () => {
    const group: SignedIn[] = [];
    for (let n = 0; n < 10; n++) group.push(await traveller(`T${n}`));
    await trip(...group);
    for (const t of group) {
      for (let n = 0; n < 50; n++) await ok(await add(t, { id: `c${n}`, title: `C${n}` }), 201);
      for (let n = 0; n < 50; n++) await ok(await addPage(t, { id: `p${n}`, title: `P${n}`, text: "" }), 201);
      for (let n = 0; n < 10; n++) await ok(await share(t, n % 2 === 0 ? `c${n}` : `p${n}`));
    }
    const ben = group[1]!;
    const first = await syncOf(ben, { mates: {} });
    expect(first.mates).toHaveLength(9);
    expect(first.mates!.every((m) => m.templates.length + m.pageTemplates.length === 10)).toBe(true);
    const held = Object.fromEntries(first.mates!.map((m) => [m.owner, m.sequence]));
    let read = 0;
    setMeter((meta) => {
      read += meta.rows_read;
    });
    await syncOf(ben, { since: first.sequence, mates: held });
    setMeter(undefined);
    // Each traveller: three devices catching up thirty times a day, as PLN:LIBRARY-NFR2 gives.
    const day = 10 * 3 * 30 * read;
    expect(read).toBeLessThanOrEqual(400);
    expect(day).toBeLessThan(500_000);
  });
});
