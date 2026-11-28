// WEB:SCREENS-NFR1 and BKG-NFR1 on the machine running the tests (docs/spec/web/screens.md §4.9):
// a trip of 500 pages and 300 bookings draws its home page within 500 milliseconds, and shows its
// bookings page within a second, each of ten times. It runs with the other timing tests, alone on
// the machine. The checks on a phone are made by hand before each release.

import { expect, test, type Browser, type BrowserContext, type Page } from "@playwright/test";
import { startOutside, type Outside } from "./outside.ts";
import { booking, bookingChange, createTrip, device, exact, newTraveller, pageChange } from "./screens-helpers.ts";
import { versionDir } from "./versions.ts";
import { startWrangler, type Wrangler } from "./wrangler.ts";

let online: Wrangler;
let outside: Outside;
let engine = "";

test.describe.configure({ timeout: 180_000 });

test.beforeAll(async ({ browserName }) => {
  engine = browserName;
  outside = await startOutside();
  online = await startWrangler(versionDir("one"), [], `timing-trip-${browserName}`, {
    GOOGLE_CLIENT_ID: "itinero-test.apps.googleusercontent.com",
    GOOGLE_KEYS_URL: `${outside.url}/keys`,
    RESEND_URL: `${outside.url}/emails`,
    RESEND_API_KEY: "re_test",
    SESSION_COOKIE_INSECURE: "yes",
  });
});

test.afterAll(async () => {
  await online?.stop();
  await outside?.close();
});

type Traveller = { context: BrowserContext; page: Page; account: string };

/** A traveller signed in on a device of their own. */
async function traveller(browser: Browser, name: string, kind: "phone" | "computer"): Promise<Traveller> {
  const context = await device(browser, kind);
  const page = await newTraveller(context, online, { sub: `${engine}-${name}`, email: `${name.toLowerCase()}@example.com`, name }, name);
  const account = await page.evaluate(async () => (await (window as unknown as { itineroStore: { open(): Promise<{ account?: string }> } }).itineroStore.open()).account!);
  return { context, page, account };
}

const at = (path: string) => new URL(path, online.url).href;

async function catchUp(page: Page): Promise<void> {
  await page.evaluate(() => (window as unknown as { itineroStore: { catchUpAll(): Promise<void> } }).itineroStore.catchUpAll());
}

const PUNTA_ARENAS = "America/Punta_Arenas";
const SANTIAGO = "America/Santiago";

test("WEB:SCREENS-NFR1, BKG-NFR1 — a trip of 500 pages and 300 bookings draws quickly", async ({ browser }) => {
  const ana = await traveller(browser, "Ana", "computer");
  const trip = await createTrip(ana.page, "Patagonia", "2026-12-01", "2026-12-20", ["CL", "AR"]);
  const changes: { target: string; change: string }[] = [];
  for (let i = 0; i < 498; i++) changes.push({ target: "pages", change: pageChange({ op: "add", id: `p-${i}`, title: `Page ${i}`, text: "Torres del Paine, the W trek. ".repeat(40), at: i < 48 ? {} : { parent: `p-${i % 48}` } }) });
  const kinds = [
    (i: number) => ({ kind: "activity", sort: "tour", title: `Tour ${i}`, starts: exact(SANTIAGO, `2026-12-${String(1 + (i % 20)).padStart(2, "0")}`, "09:00") }),
    (i: number) => ({ kind: "stay", name: `Stay ${i}`, checkIn: { kind: "date", zone: SANTIAGO, date: `2026-12-${String(1 + (i % 19)).padStart(2, "0")}` }, checkOut: { kind: "date", zone: SANTIAGO, date: `2026-12-${String(2 + (i % 19)).padStart(2, "0")}` } }),
    (i: number) => ({ kind: "journey", by: "bus", from: "Santiago", to: "Valparaíso", leaves: exact(SANTIAGO, `2026-12-${String(1 + (i % 20)).padStart(2, "0")}`, "08:00") }),
    (i: number) => ({ kind: "flight", seats: [], legs: [{ flight: `LA ${100 + i}`, from: { code: "SCL" }, to: { code: "PUQ" }, leaves: exact(SANTIAGO, `2026-12-${String(1 + (i % 20)).padStart(2, "0")}`, "07:05"), arrives: exact(PUNTA_ARENAS, `2026-12-${String(1 + (i % 20)).padStart(2, "0")}`, "10:30") }] }),
  ];
  for (let i = 0; i < 300; i++) changes.push({ target: "bookings", change: bookingChange({ op: "add", booking: booking({ id: `b-${i}`, travellers: [ana.account], ...kinds[i % 4]!(i) }) }) });
  // Sent straight to the online side, eight at a time, then caught up once.
  await ana.page.evaluate(async ({ trip, changes }) => {
    for (let at = 0; at < changes.length; at += 8) {
      await Promise.all(
        changes.slice(at, at + 8).map((c) => fetch(`/api/trips/${trip}/changes`, { method: "POST", headers: { "Itinero-Api": "2", "Content-Type": "application/json" }, body: JSON.stringify(c) })),
      );
    }
  }, { trip, changes });
  await catchUp(ana.page);
  await ana.context.setOffline(true);

  const home: number[] = [];
  const bookings: number[] = [];
  for (let i = 0; i < 10; i++) {
    await ana.page.goto(at(`/trips/${trip}`));
    await expect(ana.page.locator('[data-screen="home"]')).toBeVisible();
    home.push(await ana.page.evaluate(() => {
      const given = performance.getEntriesByName("itinero-copy-given")[0]!.startTime;
      const drawn = performance.getEntriesByName("itinero-home-drawn").at(-1)!.startTime;
      return drawn - given;
    }));
    const started = Date.now();
    await ana.page.goto(at(`/trips/${trip}/bookings`));
    await expect(ana.page.locator('[data-screen="bookings"] .row').first()).toBeVisible();
    bookings.push(Date.now() - started);
  }
  console.log(`[${engine}] home page drawn in ${home.map((t) => t.toFixed(0)).join(", ")} ms; bookings page shown in ${bookings.join(", ")} ms`);
  for (const t of home) expect(t).toBeLessThan(500);
  for (const t of bookings) expect(t).toBeLessThan(1_000);

  await ana.context.close();
});
