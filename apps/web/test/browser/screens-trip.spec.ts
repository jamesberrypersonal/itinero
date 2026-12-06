// The requirements of web/screens the first screens meet, and the bookings system's that need the
// bookings page, each by the verification it carries, in each engine, at a phone's width and a
// computer's (docs/spec/web/screens.md §4.9). The online side runs in Wrangler, with stand-ins for
// Google and Resend. The checks that need a real phone are made by hand.

import { expect, test, type Browser, type BrowserContext, type Page } from "@playwright/test";
import { startOutside, type Outside } from "./outside.ts";
import {
  booking,
  bookingChange,
  calendarChange,
  chooseDay,
  COMPUTER,
  createTrip,
  device,
  exact,
  invite,
  newTraveller,
  noSidewaysScroll,
  open,
  pageChange,
  send,
  signIn,
} from "./screens-helpers.ts";
import { startingText } from "@itinero/pages";
import { versionDir } from "./versions.ts";
import { startWrangler, type Wrangler } from "./wrangler.ts";

let online: Wrangler;
let outside: Outside;
let engine = "";

test.describe.configure({ mode: "serial", timeout: 180_000 });

test.beforeAll(async ({ browserName }) => {
  engine = browserName;
  outside = await startOutside();
  online = await startWrangler(versionDir("one"), [], `trip-${browserName}`, {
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

type Traveller = { context: BrowserContext; page: Page; account: string; email: string };
let count = 0;

/** A traveller signed in on a device of their own. */
async function traveller(browser: Browser, name: string, kind: "phone" | "computer" = "phone", options: Parameters<Browser["newContext"]>[0] = {}): Promise<Traveller> {
  count++;
  const email = `${name.toLowerCase()}${count}@example.com`;
  const context = await device(browser, kind, options);
  const page = await newTraveller(context, online, { sub: `${engine}-${name}-${count}`, email, name }, name);
  const account = await page.evaluate(async () => (await (window as unknown as { itineroStore: { open(): Promise<{ account?: string }> } }).itineroStore.open()).account!);
  return { context, page, account, email };
}

/** Invites a traveller to a trip, and has them accept from the email's link. */
async function join(admin: Traveller, who: Traveller, trip: string, level = "edit", calendar = "none"): Promise<void> {
  const link = await invite(admin.page, outside, trip, who.email, level, calendar);
  await who.page.goto(new URL(link, online.url).href);
  await expect(who.page.locator('[data-screen="home"]')).toBeVisible();
}

const at = (path: string) => new URL(path, online.url).href;

/** Opens a screen of a trip, and waits for it to draw. */
async function screen(page: Page, path: string, name: string): Promise<void> {
  await page.goto(at(path));
  await expect(page.locator(`[data-screen="${name}"]`)).toBeVisible();
}

async function catchUp(page: Page): Promise<void> {
  await page.evaluate(() => (window as unknown as { itineroStore: { catchUpAll(): Promise<void> } }).itineroStore.catchUpAll());
}

/** Sets the device's clock, from the next page drawn, to a time in a zone's local time. */
async function clock(page: Page, when: string): Promise<void> {
  await page.clock.setFixedTime(new Date(when));
}

const PUNTA_ARENAS = "America/Punta_Arenas";
const SANTIAGO = "America/Santiago";

test("WEB:SCREENS-F2, WEB-F6 — the home page shows the traveller's day, their bookings for today and next, and the page for their country", async ({ browser }) => {
  const ana = await traveller(browser, "Ana", "computer");
  const sam = await traveller(browser, "Sam", "phone", { geolocation: { latitude: -33.45, longitude: -70.66 }, permissions: ["geolocation"] });
  const trip = await createTrip(ana.page, "Patagonia", "2026-12-01", "2026-12-20", ["CL", "AR"]);
  await join(ana, sam, trip);
  await send(sam.page, trip, "calendar", calendarChange({ op: "traveller-dates", traveller: sam.account, dates: { first: "2026-12-06", last: "2026-12-13" } }));
  await send(ana.page, trip, "bookings", bookingChange({ op: "add", booking: booking({ id: "tour", travellers: [sam.account], kind: "activity", sort: "tour", title: "Torres del Paine full day", starts: exact(PUNTA_ARENAS, "2026-12-09", "07:30") }) }));
  await send(ana.page, trip, "bookings", bookingChange({ op: "add", booking: booking({ id: "flight", travellers: [sam.account], kind: "flight", seats: [], legs: [{ flight: "LA 98", from: { code: "PUQ", name: "Punta Arenas" }, to: { code: "SCL", name: "Santiago" }, leaves: exact(PUNTA_ARENAS, "2026-12-11", "12:10"), arrives: exact(SANTIAGO, "2026-12-11", "15:35") }] }) }));
  await catchUp(sam.page);

  await clock(sam.page, "2026-12-03T12:00:00");
  await screen(sam.page, `/trips/${trip}`, "home");
  await expect(sam.page.locator("[data-day]")).toHaveText("3 days to go");

  await clock(sam.page, "2026-12-09T12:00:00");
  await screen(sam.page, `/trips/${trip}`, "home");
  await expect(sam.page.locator("[data-day]")).toHaveText("Day 4 of 8");
  await expect(sam.page.locator(".group", { hasText: "Today" })).toContainText("Torres del Paine full day");
  await expect(sam.page.locator(".group", { hasText: "Next" })).toContainText("LA 98");

  // Online, nothing the phone sends holds its position or its country.
  const sent: string[] = [];
  sam.page.on("request", (request) => sent.push(`${request.url()} ${request.postData() ?? ""}`));
  await sam.page.locator('[data-action="find-country"]').click();
  await expect(sam.page.locator('a [data-country="CL"]')).toBeVisible();
  for (const request of sent) {
    expect(request).not.toMatch(/-33\.4|-70\.6|"CL"|country=CL/);
  }

  // Offline in Chile, the country is found on the phone, and links to its page.
  await sam.context.setOffline(true);
  await screen(sam.page, `/trips/${trip}`, "home");
  await expect(sam.page.locator('a [data-country="CL"]')).toBeVisible();
  await sam.page.locator('a:has([data-country="CL"])').click();
  await expect(sam.page.locator('[data-screen="page"] .title')).toHaveText("Chile");
  await sam.context.setOffline(false);

  await clock(sam.page, "2026-12-14T12:00:00");
  await screen(sam.page, `/trips/${trip}`, "home");
  await expect(sam.page.locator("[data-day]")).toHaveText("Your trip is over");

  // A traveller who refuses the location sees their day and bookings, and no country.
  const kim = await traveller(browser, "Kim", "phone");
  await join(ana, kim, trip);
  await kim.page.locator('[data-action="find-country"]').click();
  await kim.page.waitForTimeout(1_000);
  await expect(kim.page.locator("[data-day]")).toBeVisible();
  await expect(kim.page.locator(".group", { hasText: "Today" })).toBeVisible();
  await expect(kim.page.locator("[data-country]")).toHaveCount(0);
  for (const t of [ana, sam, kim]) await t.context.close();
});

test("WEB:SCREENS-F4, BKG-F2, BKG-F3 — the bookings page opens at the next, and each booking shows its times in their place's local time", async ({ browser }) => {
  const ana = await traveller(browser, "Ana", "computer");
  const fran = await traveller(browser, "Fran", "phone");
  const kim = await traveller(browser, "Kim", "phone");
  const trip = await createTrip(ana.page, "Patagonia", "2026-11-25", "2026-12-20", ["CL"]);
  await join(ana, fran, trip);
  await join(ana, kim, trip);
  const add = (b: Record<string, unknown>) => send(fran.page, trip, "bookings", bookingChange({ op: "add", booking: booking(b) }));
  await add({ id: "stay", travellers: [fran.account], kind: "stay", name: "Hotel Plaza San Francisco", checkIn: { kind: "date", zone: SANTIAGO, date: "2026-11-29" }, checkOut: { kind: "approx", zone: SANTIAGO, date: "2026-12-01", at: { time: "11:00" } } });
  await add({ id: "tour", travellers: [fran.account], kind: "activity", sort: "tour", title: "Wine tour", starts: exact(SANTIAGO, "2026-12-01", "09:00") });
  await add({
    id: "flight",
    travellers: [fran.account],
    details: { reference: "K7Q2ZP" },
    kind: "flight",
    seats: [],
    legs: [
      { flight: "LA 704", from: { code: "SCL", name: "Santiago" }, to: { code: "MAD", name: "Madrid" }, leaves: exact(SANTIAGO, "2026-12-01", "23:40"), arrives: exact("Europe/Madrid", "2026-12-02", "16:35") },
      { flight: "IB 3170", from: { code: "MAD", name: "Madrid" }, to: { code: "LIS", name: "Lisbon" }, leaves: exact("Europe/Madrid", "2026-12-02", "19:05"), arrives: exact("Europe/Lisbon", "2026-12-02", "19:25") },
    ],
  });
  await send(ana.page, trip, "bookings", bookingChange({ op: "add", booking: booking({ id: "kims", travellers: [kim.account], kind: "activity", sort: "table", title: "Dinner for Kim", starts: exact(SANTIAGO, "2026-12-01", "20:00") }) }));
  await catchUp(fran.page);

  // BKG-F3: the stay, then the tour, then the flight; the stay shows both its dates; Kim's is not listed.
  await clock(fran.page, "2026-12-01T15:00:00Z"); // 12:00 in Santiago
  await screen(fran.page, `/trips/${trip}/bookings`, "bookings");
  const rows = fran.page.locator('[data-screen="bookings"] .row');
  await expect(rows).toHaveCount(3);
  await expect(rows.nth(0)).toContainText("Hotel Plaza San Francisco");
  await expect(rows.nth(1)).toContainText("Wine tour");
  await expect(rows.nth(2)).toContainText("LA 704");
  await expect(fran.page.locator(".booking-day").first().locator(".group-heading")).toHaveText("Sun 29 Nov – 1 Dec");
  await expect(fran.page.getByText("Dinner for Kim")).toHaveCount(0);
  // It opens at the flight, with the stay and the tour above it.
  const next = fran.page.locator(".booking-day[data-next]");
  await expect(next).toContainText("LA 704");
  // Scrolled to the flight, or as far towards it as the page goes, with the flight in view.
  const placed = await next.evaluate((element) => {
    const box = element.getBoundingClientRect();
    const most = document.documentElement.scrollHeight - innerHeight;
    return { top: box.top, inView: box.top >= 0 && box.top < innerHeight, atEnd: scrollY >= most - 2, scrolled: scrollY };
  });
  expect(placed.inView).toBe(true);
  expect(placed.top < 200 || placed.atEnd).toBe(true);
  expect(await rows.nth(0).evaluate((element) => element.getBoundingClientRect().top)).toBeLessThan(placed.top);

  // BKG-F2 and BKG:FLIGHT-F3: each time in its place's local time, each leg's duration, and the connection.
  await fran.page.locator(".row", { hasText: "LA 704" }).click();
  await expect(fran.page.locator('[data-screen="booking"]')).toBeVisible();
  await expect(fran.page.getByText("Tue 1 December 2026, 23:40, Santiago time")).toBeVisible();
  await expect(fran.page.getByText("Wed 2 December 2026, 16:35, Madrid time")).toBeVisible();
  await expect(fran.page.locator('[data-leg-duration="0"]')).toHaveText("12 h 55 min");
  await expect(fran.page.locator('[data-connection="0"]')).toContainText("2 h 30 min");

  // BKG-F4: the reference is copied in one tap.
  await fran.page.evaluate(() => {
    Object.defineProperty(navigator, "clipboard", { value: { writeText: async (text: string) => void ((window as unknown as { copied: string }).copied = text) }, configurable: true });
  });
  await fran.page.locator('[data-action="copy-reference"]').click();
  await expect(fran.page.locator('[data-action="copy-reference"]')).toContainText("Copied");
  expect(await fran.page.evaluate(() => (window as unknown as { copied: string }).copied)).toBe("K7Q2ZP");

  // Adding a journey asks how it goes, where from and to, and its times, and not for a flight number.
  await fran.page.clock.setFixedTime(new Date("2026-11-20T12:00:00Z"));
  await screen(fran.page, `/trips/${trip}/bookings/new`, "booking-kind");
  await fran.page.locator('[data-kind="journey"]').click();
  const form = fran.page.locator('[data-screen="booking-form"]');
  await expect(form.locator('select[name="by"]')).toBeVisible();
  await expect(form.locator('input[name="from"]')).toBeVisible();
  await expect(form.locator('input[name="to"]')).toBeVisible();
  await expect(form.locator('[data-time="leaves"]')).toBeVisible();
  await expect(form.locator('input[name*="flight"]')).toHaveCount(0);

  // BKG-F2: a journey with no arrival is accepted with no duration; one arriving before it leaves is refused.
  await form.locator('input[name="from"]').fill("Punta Arenas");
  await form.locator('input[name="to"]').fill("Puerto Natales");
  await form.locator('input[name="leaves-date"]').fill("2026-12-09");
  await form.locator('input[name="leaves-time"]').fill("13:00");
  await form.locator('input[name="leaves-zone"]').fill(PUNTA_ARENAS);
  await form.locator('input[name="has-arrival"]').check();
  await form.locator('input[name="arrives-date"]').fill("2026-12-09");
  await form.locator('input[name="arrives-time"]').fill("11:00");
  await form.locator('input[name="arrives-zone"]').fill(PUNTA_ARENAS);
  await form.locator('[data-action="save-booking"]').click();
  await expect(form.locator(".refused")).toContainText(/before/);
  await form.locator('input[name="has-arrival"]').uncheck();
  await form.locator('[data-action="save-booking"]').click();
  await expect(fran.page.locator('[data-screen="booking"]')).toBeVisible();
  await expect(fran.page.getByText("Takes")).toHaveCount(0);
  for (const t of [ana, fran, kim]) await t.context.close();
});

test("BKG-F4, BKG-F6 — a booking shows its details, and is read with no connection", async ({ browser }) => {
  const ana = await traveller(browser, "Ana", "computer");
  const sam = await traveller(browser, "Sam", "phone");
  const trip = await createTrip(ana.page, "Patagonia", "2026-12-01", "2026-12-20", ["CL"]);
  await send(ana.page, trip, "pages", pageChange({ op: "add", id: "natales", title: "Puerto Natales", at: { parent: "country-cl" } }));
  await join(ana, sam, trip);
  await send(ana.page, trip, "bookings", bookingChange({
    op: "add",
    booking: booking({
      id: "stay",
      travellers: [ana.account, sam.account],
      details: { reference: "K7Q2ZP", provider: "Hostal Lady Florence", link: "https://example.com/lady-florence", notes: "Ring the bell on arrival.", page: "natales" },
      kind: "stay",
      name: "Hostal Lady Florence",
      checkIn: { kind: "date", zone: PUNTA_ARENAS, date: "2026-12-09" },
      checkOut: { kind: "date", zone: PUNTA_ARENAS, date: "2026-12-12" },
    }),
  }));
  await screen(ana.page, `/trips/${trip}/bookings/stay`, "booking");
  for (const text of ["K7Q2ZP", "Hostal Lady Florence", "Ring the bell on arrival.", "Puerto Natales", "Opens in a new tab"]) await expect(ana.page.getByText(text).first()).toBeVisible();
  await expect(ana.page.locator('a[href="https://example.com/lady-florence"]')).toHaveAttribute("target", "_blank");
  await ana.page.locator(".row", { hasText: "Puerto Natales" }).click();
  await expect(ana.page.locator('[data-screen="page"] .title')).toHaveText("Puerto Natales");

  // Sam may not see the page, so the stay says only that it is not available.
  await send(ana.page, trip, "grants", JSON.stringify({ op: "page", page: "natales", level: "none", traveller: sam.account }));
  await catchUp(sam.page);
  await screen(sam.page, `/trips/${trip}/bookings/stay`, "booking");
  await expect(sam.page.locator('.row:has(.row-main:text-is("Page"))')).toContainText("Not available");
  await expect(sam.page.getByText("Puerto Natales")).toHaveCount(0);

  // BKG-F6: offline, the phone shows the stay with its reference and notes, as they were.
  await sam.context.setOffline(true);
  await send(ana.page, trip, "bookings", bookingChange({ op: "change", base: 1, booking: booking({ id: "stay", revision: 1, travellers: [ana.account, sam.account], details: { reference: "K7Q2ZP", notes: "Ring twice." }, kind: "stay", name: "Hostal Lady Florence", checkIn: { kind: "date", zone: PUNTA_ARENAS, date: "2026-12-09" }, checkOut: { kind: "date", zone: PUNTA_ARENAS, date: "2026-12-12" } }) }));
  await screen(sam.page, `/trips/${trip}/bookings/stay`, "booking");
  await expect(sam.page.getByText("Ring the bell on arrival.")).toBeVisible();
  await expect(sam.page.getByText("K7Q2ZP")).toBeVisible();
  await sam.context.setOffline(false);
  await catchUp(sam.page);
  await expect(sam.page.getByText("Ring twice.")).toBeVisible();
  for (const t of [ana, sam]) await t.context.close();
});

test("WEB:SCREENS-F5 — pages show their text formatted, open the pages they link to, and are searched with no connection", async ({ browser }) => {
  const ana = await traveller(browser, "Ana", "computer");
  const sam = await traveller(browser, "Sam", "computer");
  const trip = await createTrip(ana.page, "Patagonia", "2026-12-01", "2026-12-20", ["CL"]);
  await send(ana.page, trip, "pages", pageChange({ op: "add", id: "santiago", title: "Santiago", text: "Empanadas at the Mercado Central.", at: { parent: "country-cl" } }));
  await send(ana.page, trip, "pages", pageChange({ op: "write", id: "country-cl", base: 1, text: "| From | To | Bus |\n|---|---|---|\n| Punta Arenas | Puerto Natales | 3 h |\n\nSee [Santiago](#page:santiago), and [Liguria](https://liguria.cl).\n\n<script>window.ran = true</script><img src=x onerror=\"window.ran = true\">" }));
  await join(ana, sam, trip);

  await screen(ana.page, `/trips/${trip}/pages/country-cl`, "page");
  await expect(ana.page.locator(".prose table td").first()).toHaveText("Punta Arenas");
  await expect(ana.page.locator('.prose a[href="https://liguria.cl/"], .prose a[href="https://liguria.cl"]')).toHaveAttribute("rel", /noreferrer/);
  await expect(ana.page.locator(".prose")).toContainText("<script>window.ran = true</script>");
  expect(await ana.page.evaluate(() => (window as unknown as { ran?: boolean }).ran)).toBeUndefined();
  await ana.page.locator(".prose a", { hasText: "Santiago" }).click();
  await expect(ana.page.locator('[data-screen="page"] .title')).toHaveText("Santiago");

  // A traveller who may not see Santiago is told only that the page is not available.
  await send(ana.page, trip, "grants", JSON.stringify({ op: "page", page: "santiago", level: "none", traveller: sam.account }));
  await catchUp(sam.page);
  await screen(sam.page, `/trips/${trip}/pages/country-cl`, "page");
  await expect(sam.page.locator(".prose .unavailable")).toHaveText("Page not available");
  await expect(sam.page.locator(".prose")).not.toContainText("Santiago");

  // With no connection, a word of Santiago's text finds Santiago.
  await ana.context.setOffline(true);
  await screen(ana.page, `/trips/${trip}/search`, "search");
  await ana.page.locator('input[name="words"]').fill("empanadas");
  await expect(ana.page.locator('[data-hit="santiago"]')).toBeVisible();
  await ana.context.setOffline(false);
  await catchUp(ana.page);

  // Saving Chile from an older version than another traveller's save shows both texts.
  await send(ana.page, trip, "grants", JSON.stringify({ op: "unpage", page: "santiago", traveller: sam.account }));
  await catchUp(sam.page);
  await screen(ana.page, `/trips/${trip}/pages/country-cl/edit`, "page-editor");
  await screen(sam.page, `/trips/${trip}/pages/country-cl/edit`, "page-editor");
  await ana.page.locator('textarea[name="text"]').fill("Ana's Chile.");
  await ana.page.locator('[data-action="save-page"]').click();
  await expect(ana.page.locator('[data-screen="page"]')).toBeVisible();
  await sam.page.locator('textarea[name="text"]').fill("Sam's Chile.");
  await sam.page.locator('[data-action="save-page"]').click();
  await expect(sam.page.locator("[data-theirs] textarea")).toHaveValue("Ana's Chile.");
  await expect(sam.page.locator('textarea[name="text"]')).toHaveValue("Sam's Chile.");
  await sam.page.locator('textarea[name="text"]').fill("Ana's Chile. Sam's Chile.");
  await sam.page.locator('[data-action="save-page"]').click();
  await expect(sam.page.locator('[data-screen="page"] .prose')).toHaveText("Ana's Chile. Sam's Chile.");
  for (const t of [ana, sam]) await t.context.close();
});

/** Chile, with Santiago, Puerto Natales and Punta Arenas beneath it, in that order. */
async function chileCities(page: Page, trip: string): Promise<void> {
  await send(page, trip, "pages", pageChange({ op: "add", id: "santiago", title: "Santiago", at: { parent: "country-cl" } }));
  await send(page, trip, "pages", pageChange({ op: "add", id: "natales", title: "Puerto Natales", at: { parent: "country-cl", after: "santiago" } }));
  await send(page, trip, "pages", pageChange({ op: "add", id: "arenas", title: "Punta Arenas", at: { parent: "country-cl", after: "natales" } }));
}

/** The titles of the pages directly beneath a page, in the tree. */
const underInTree = (page: Page, id: string) => page.locator(`[role="treeitem"]:has(> .tree-row[data-drop="${id}"]) > .tree > li > .tree-row .tree-title`);

test("WEB:SCREENS-F14 — the form for a new page starts with the trip's page template, Itinero's where its creator gave none", async ({ browser }) => {
  const ana = await traveller(browser, "Ana", "computer");
  const trip = await createTrip(ana.page, "Patagonia", "2026-12-01", "2026-12-20", ["CL"]);
  const headings = ["General Info", "Things to Do", "Places to See", "Food to Eat", "Nightlife", "Getting Around", "Notes"];
  const text = ana.page.locator('textarea[name="text"]');

  await screen(ana.page, `/trips/${trip}/pages`, "pages");
  await ana.page.locator('[data-action="new-page"]').click();
  await expect(ana.page.locator('[data-screen="page-editor"]')).toBeVisible();
  await expect(text).toHaveValue(startingText("page"));
  await expect(text).toHaveValue(/^### Formatting Guide$/m);
  for (const heading of headings) await expect(text).toHaveValue(new RegExp(`^## ${heading}$`, "m"));
  await expect(text).not.toHaveValue(/Emergency Info/);

  await screen(ana.page, `/trips/${trip}/pages/country-cl`, "page");
  await ana.page.getByRole("button", { name: "Add a page beneath" }).click();
  await expect(ana.page.locator('[data-screen="page-editor"]')).toBeVisible();
  await expect(text).toHaveValue(startingText("page"));

  // Nightlife deleted and a line written under Getting Around are saved as left.
  await ana.page.locator('input[name="title"]').fill("Puerto Natales");
  await text.fill(startingText("page").replace("## Nightlife\n\n-\n\n", "").replace("## Getting Around\n\n-\n", "## Getting Around\n\nThe bus from Punta Arenas takes three hours.\n"));
  await ana.page.locator('[data-action="save-page"]').click();
  await expect(ana.page.locator('[data-screen="page"] .title')).toHaveText("Puerto Natales");
  await expect(ana.page.locator(".prose h2")).toHaveText(["General Info", "Things to Do", "Places to See", "Food to Eat", "Getting Around", "Notes"]);
  await expect(ana.page.locator(".prose h3")).toHaveText(["Formatting Guide"]);
  await expect(ana.page.locator(".prose p", { hasText: "The bus from Punta Arenas takes three hours." })).toHaveCount(1);
  await ana.context.close();
});

test("WEB:SCREENS-F33, PLN-F21 — a trip's creator sets the texts its pages start with, and no one else", async ({ browser }) => {
  const ana = await traveller(browser, "Ana", "computer");
  const sam = await traveller(browser, "Sam", "phone");
  const text = (page: Page) => page.locator('textarea[name="text"]');

  // A trip started with Itinero's templates, the fields left as they open.
  await screen(ana.page, "/trips/new", "new-trip");
  await ana.page.locator("[data-templates] summary").click();
  await expect(ana.page.locator('textarea[name="country-template"]')).toHaveValue(startingText("country"));
  await expect(ana.page.locator('textarea[name="page-template"]')).toHaveValue(startingText("page"));

  // A trip started with templates of the creator's own.
  await ana.page.locator('input[name="name"]').fill("Patagonia");
  await ana.page.locator('input[name="first"]').fill("2026-12-01");
  await ana.page.locator('input[name="last"]').fill("2026-12-20");
  await ana.page.locator('input[name="country"]').fill("Chile");
  await ana.page.locator('input[name="country"]').press("Enter");
  await ana.page.locator('textarea[name="country-template"]').fill("## Getting in\n\n## Emergency Info\n");
  await ana.page.locator('textarea[name="page-template"]').fill("## Where we sleep\n");
  await ana.page.getByRole("button", { name: "Start the trip" }).click();
  await expect(ana.page.locator('[data-screen="home"]')).toBeVisible();
  const trip = decodeURIComponent(new URL(ana.page.url()).pathname.split("/")[2]!);
  await screen(ana.page, `/trips/${trip}/pages/country-cl`, "page");
  await expect(ana.page.locator(".prose h2")).toHaveText(["Getting in", "Emergency Info"]);
  await screen(ana.page, `/trips/${trip}/pages/new`, "page-editor");
  await expect(text(ana.page)).toHaveValue("## Where we sleep\n");
  await ana.page.locator('input[name="title"]').fill("Santiago");
  await ana.page.locator('[data-action="save-page"]').click();
  await expect(ana.page.locator('[data-screen="page"] .title')).toHaveText("Santiago");
  const santiago = new URL(ana.page.url()).pathname;

  // The creator changes the page template beside the trip's dates. A page made before is unchanged.
  await join(ana, sam, trip, "edit", "edit");
  await screen(ana.page, `/trips/${trip}`, "home");
  await ana.page.getByText("Change the page template").click();
  await expect(ana.page.locator('[data-form="page-template"] textarea')).toHaveValue("## Where we sleep\n");
  await ana.page.locator('[data-form="page-template"] textarea').fill("## Neighbourhoods\n");
  await ana.page.locator('[data-action="save-page-template"]').click();
  await expect(ana.page.locator("[data-saved]")).toContainText("Saved");
  await screen(ana.page, santiago, "page");
  await expect(ana.page.locator(".prose h2")).toHaveText(["Where we sleep"]);

  // Sam, who may edit the trip, starts a page with it, and is offered no way to change it.
  await catchUp(sam.page);
  await screen(sam.page, `/trips/${trip}/pages/new`, "page-editor");
  await expect(text(sam.page)).toHaveValue("## Neighbourhoods\n");
  await screen(sam.page, `/trips/${trip}`, "home");
  await expect(sam.page.getByText("Change the page template")).toHaveCount(0);
  await expect(sam.page.locator('[data-form="page-template"]')).toHaveCount(0);

  // Itinero's template again, from the same form.
  await screen(ana.page, `/trips/${trip}`, "home");
  await ana.page.getByText("Change the page template").click();
  await ana.page.locator('[data-action="itinero-template"]').click();
  await expect(ana.page.locator('[data-form="page-template"] textarea')).toHaveValue(startingText("page"));
  await ana.page.locator('[data-action="save-page-template"]').click();
  await expect(ana.page.locator("[data-saved]")).toContainText("Saved");

  // With the device offline, the creator is offered no way to change it.
  await ana.context.setOffline(true);
  await ana.page.evaluate(() => dispatchEvent(new Event("offline")));
  await expect(ana.page.getByText("Change the page template")).toHaveCount(0);
  await ana.context.setOffline(false);
  for (const who of [ana, sam]) await who.context.close();
});

test("WEB:SCREENS-F16 — a page dragged in the tree goes before, after or beneath the page it is dropped on, on a phone and a computer", async ({ browser }) => {
  for (const kind of ["phone", "computer"] as const) {
    const ana = await traveller(browser, "Ana", kind);
    const trip = await createTrip(ana.page, "Patagonia", "2026-12-01", "2026-12-20", ["CL"]);
    await chileCities(ana.page, trip);
    await screen(ana.page, `/trips/${trip}/pages`, "pages");
    await ana.page.getByRole("button", { name: "Open Chile" }).click();
    const handle = (id: string) => ana.page.locator(`[data-action="move-page"][data-page="${id}"]`);
    const row = (id: string) => ana.page.locator(`.tree-row[data-drop="${id}"]`);

    // Punta Arenas dropped on the top of Santiago's row goes before it.
    await dragTo(ana.page, handle("arenas"), row("santiago"), 0.1);
    await expect(underInTree(ana.page, "country-cl")).toHaveText(["Punta Arenas", "Santiago", "Puerto Natales"]);

    // Dropped on the bottom of Puerto Natales's row, it goes after it, last.
    await dragTo(ana.page, handle("arenas"), row("natales"), 0.9);
    await expect(underInTree(ana.page, "country-cl")).toHaveText(["Santiago", "Puerto Natales", "Punta Arenas"]);

    // Puerto Natales dropped on the middle of Santiago's row goes beneath it.
    await dragTo(ana.page, handle("natales"), row("santiago"), 0.5);
    await expect(underInTree(ana.page, "country-cl")).toHaveText(["Santiago", "Punta Arenas"]);
    await expect(underInTree(ana.page, "santiago")).toHaveText(["Puerto Natales"]);
    expect((await held(ana.page, trip)).pages.pages.find((p) => p.id === "natales")!.parent).toBe("santiago");
    await ana.context.close();
  }
});

test("WEB:SCREENS-F17 — a page lists the pages beneath it, and links to the pages before and after it", async ({ browser }) => {
  const ana = await traveller(browser, "Ana", "phone");
  const sam = await traveller(browser, "Sam", "phone");
  const trip = await createTrip(ana.page, "Patagonia", "2026-12-01", "2026-12-20", ["CL"]);
  await chileCities(ana.page, trip);
  await join(ana, sam, trip);

  await screen(ana.page, `/trips/${trip}/pages/country-cl`, "page");
  await expect(ana.page.locator("[data-beneath]")).toHaveText(["Santiago", "Puerto Natales", "Punta Arenas"]);
  await ana.page.locator('[data-beneath="natales"]').click();
  await expect(ana.page.locator('[data-screen="page"] .title')).toHaveText("Puerto Natales");
  await expect(ana.page.locator('[data-neighbour="before"]')).toContainText("Santiago");
  await expect(ana.page.locator('[data-neighbour="after"]')).toContainText("Punta Arenas");
  await expect(ana.page.locator("[data-beneath]")).toHaveCount(0);
  await ana.page.locator('[data-neighbour="after"]').click();
  await expect(ana.page.locator('[data-screen="page"] .title')).toHaveText("Punta Arenas");

  await screen(ana.page, `/trips/${trip}/pages/santiago`, "page");
  await expect(ana.page.locator('[data-neighbour="after"]')).toContainText("Puerto Natales");
  await expect(ana.page.locator('[data-neighbour="before"]')).toHaveCount(0);
  await noSidewaysScroll(ana.page);

  // A traveller who may not see Puerto Natales is neither shown it beneath Chile nor beside Santiago.
  await send(ana.page, trip, "grants", JSON.stringify({ op: "page", page: "natales", level: "none", traveller: sam.account }));
  await catchUp(sam.page);
  await screen(sam.page, `/trips/${trip}/pages/country-cl`, "page");
  await expect(sam.page.locator("[data-beneath]")).toHaveText(["Santiago", "Punta Arenas"]);
  await screen(sam.page, `/trips/${trip}/pages/santiago`, "page");
  await expect(sam.page.locator('[data-neighbour="after"]')).toContainText("Punta Arenas");
  await expect(sam.page.locator('[data-screen="page"]')).not.toContainText("Puerto Natales");
  for (const t of [ana, sam]) await t.context.close();
});

test("WEB:SCREENS-F18 — the tree keeps open the branches a traveller opened, on the device, until they sign out", async ({ browser }) => {
  const ana = await traveller(browser, "Ana", "computer");
  const trip = await createTrip(ana.page, "Patagonia", "2026-12-01", "2026-12-20", ["CL"]);
  const other = await createTrip(ana.page, "Atacama", "2027-03-01", "2027-03-10", ["CL"]);
  for (const id of [trip, other]) await send(ana.page, id, "pages", pageChange({ op: "add", id: "santiago", title: "Santiago", at: { parent: "country-cl" } }));
  const opened = (page: Page) => page.getByRole("button", { name: "Fold Chile" });
  const folded = (page: Page) => page.getByRole("button", { name: "Open Chile" });

  // Chile opened, then Santiago opened, and the tree is open at Chile again.
  await screen(ana.page, `/trips/${trip}/pages`, "pages");
  await folded(ana.page).click();
  await ana.page.locator(".tree-title", { hasText: "Santiago" }).click();
  await expect(ana.page.locator('[data-screen="page"] .title')).toHaveText("Santiago");
  await ana.page.locator('[data-screen="page"] .back').click();
  await expect(ana.page.locator('[data-screen="page"] .title')).toHaveText("Chile");
  await ana.page.locator('[data-screen="page"] .back').click();
  await expect(ana.page.locator('[data-screen="pages"]')).toBeVisible();
  await expect(opened(ana.page)).toBeVisible();

  // The other trip keeps its own.
  await screen(ana.page, `/trips/${other}/pages`, "pages");
  await expect(folded(ana.page)).toBeVisible();

  // Itinero closed and opened again opens the tree with Chile open.
  await ana.page.close();
  const page = await open(ana.context, online, `/trips/${trip}/pages`);
  await expect(page.locator('[data-screen="pages"]')).toBeVisible();
  await expect(opened(page)).toBeVisible();

  // Folded, it stays folded.
  await opened(page).click();
  await screen(page, `/trips/${trip}/pages`, "pages");
  await expect(folded(page)).toBeVisible();

  // Signing out forgets every branch opened.
  await folded(page).click();
  await expect(opened(page)).toBeVisible();
  await screen(page, "/settings", "settings");
  await page.locator('[data-action="sign-out"]').click();
  await expect(page.locator('[data-screen="sign-in"]')).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem("itinero-open-branches"))).toBeNull();
  await signIn(page, { sub: `${engine}-Ana-${count}`, email: ana.email, name: "Ana" });
  await expect(page.locator('[data-screen="trips"]')).toBeVisible();
  await screen(page, `/trips/${trip}/pages`, "pages");
  await expect(folded(page)).toBeVisible();
  await ana.context.close();
});

test("WEB:SCREENS-F7 — every time is written in the clock the traveller chooses, which stays after signing out", async ({ browser }) => {
  const ana = await traveller(browser, "Ana", "phone");
  const trip = await createTrip(ana.page, "Patagonia", "2026-12-01", "2026-12-20", ["CL"]);
  await send(ana.page, trip, "bookings", bookingChange({ op: "add", booking: booking({ id: "train", travellers: [ana.account], kind: "journey", by: "train", from: "Santiago", to: "Chillán", leaves: exact(SANTIAGO, "2026-12-04", "09:10") }) }));
  await screen(ana.page, `/trips/${trip}/bookings/train`, "booking");
  await expect(ana.page.locator(".row", { hasText: "Leaves Santiago" })).toContainText("09:10");
  await screen(ana.page, "/settings", "settings");
  await ana.page.getByRole("radio", { name: "12-hour" }).click();
  await screen(ana.page, `/trips/${trip}/bookings/train`, "booking");
  await expect(ana.page.locator(".row", { hasText: "Leaves Santiago" })).toContainText("9:10 am");
  await screen(ana.page, "/settings", "settings");
  await ana.page.locator('[data-action="sign-out"]').click();
  await expect(ana.page.locator('[data-screen="sign-in"]')).toBeVisible();
  await signIn(ana.page, { sub: `${engine}-Ana-${count}`, email: ana.email, name: "Ana" });
  await expect(ana.page.locator('[data-screen="trips"]')).toBeVisible();
  await screen(ana.page, `/trips/${trip}/bookings/train`, "booking");
  await expect(ana.page.locator(".row", { hasText: "Leaves Santiago" })).toContainText("9:10 am");
  await ana.context.close();
});

test("WEB:SCREENS-F8 — deleting a page and removing a booking each ask first", async ({ browser }) => {
  const ana = await traveller(browser, "Ana", "computer");
  const trip = await createTrip(ana.page, "Patagonia", "2026-12-01", "2026-12-20", ["CL"]);
  for (const id of ["one", "two", "three"]) await send(ana.page, trip, "pages", pageChange({ op: "add", id, title: id, at: { parent: "country-cl" } }));
  await screen(ana.page, `/trips/${trip}/pages/country-cl`, "page");
  await ana.page.locator('[data-action="delete-page"]').click();
  await expect(ana.page.getByRole("alertdialog")).toContainText("4 pages will go");
  await expect(ana.page.locator('[data-dialog="cancel"]')).toBeFocused();
  await ana.page.locator('[data-dialog="cancel"]').click();
  await expect(ana.page.getByRole("alertdialog")).toHaveCount(0);
  expect((await ana.page.evaluate(async (id) => (await (window as unknown as { itineroStore: { trip(id: string): Promise<{ pages: { pages: unknown[] } }> } }).itineroStore.trip(id)).pages.pages.length, trip))).toBe(4);

  await send(ana.page, trip, "bookings", bookingChange({ op: "add", booking: booking({ id: "tour", travellers: [ana.account], kind: "activity", sort: "tour", title: "Wine tour", starts: exact(SANTIAGO, "2026-12-01", "09:00") }) }));
  await screen(ana.page, `/trips/${trip}/bookings/tour`, "booking");
  await ana.page.locator('[data-action="remove-booking"]').click();
  await expect(ana.page.getByRole("alertdialog")).toContainText("Wine tour will be removed");
  await ana.page.locator('[data-dialog="confirm"]').click();
  await expect(ana.page.locator('[data-screen="bookings"]')).toBeVisible();
  await ana.context.close();
});

test("BKG-F5 — a removed booking is gone from every traveller's bookings page", async ({ browser }) => {
  const ana = await traveller(browser, "Ana", "computer");
  const sam = await traveller(browser, "Sam", "phone");
  const trip = await createTrip(ana.page, "Patagonia", "2026-12-01", "2026-12-20", ["CL"]);
  await join(ana, sam, trip);
  await send(ana.page, trip, "bookings", bookingChange({ op: "add", booking: booking({ id: "flight", travellers: [ana.account, sam.account], kind: "flight", seats: [], legs: [{ flight: "LA 98", from: { code: "PUQ" }, to: { code: "SCL" }, leaves: exact(PUNTA_ARENAS, "2026-12-11", "12:10"), arrives: exact(SANTIAGO, "2026-12-11", "15:35") }] }) }));
  await screen(sam.page, `/trips/${trip}/bookings`, "bookings");
  await expect(sam.page.getByText("LA 98")).toBeVisible();
  await screen(ana.page, `/trips/${trip}/bookings/flight`, "booking");
  await ana.page.locator('[data-action="remove-booking"]').click();
  await ana.page.locator('[data-dialog="confirm"]').click();
  await expect(ana.page.locator('[data-screen="bookings"]')).not.toContainText("LA 98");
  await expect(sam.page.locator('[data-screen="bookings"]')).not.toContainText("LA 98", { timeout: 5_000 });
  for (const t of [ana, sam]) await t.context.close();
});

/** Drags an element's centre onto another's, with the pointer, in steps, as a finger or a mouse would. */
async function drag(page: Page, from: ReturnType<Page["locator"]>, to: ReturnType<Page["locator"]>): Promise<void> {
  await from.scrollIntoViewIfNeeded();
  const start = (await from.boundingBox())!;
  await page.mouse.move(start.x + start.width / 2, start.y + start.height / 2);
  await page.mouse.down();
  const b = (await to.boundingBox())!;
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 12 });
  await page.mouse.up();
}

/** Drags an element onto another, letting go at a fraction of the way down it, as a finger or a mouse would. */
async function dragTo(page: Page, from: ReturnType<Page["locator"]>, to: ReturnType<Page["locator"]>, down: number): Promise<void> {
  await from.scrollIntoViewIfNeeded();
  const start = (await from.boundingBox())!;
  await page.mouse.move(start.x + start.width / 2, start.y + start.height / 2);
  await page.mouse.down();
  const b = (await to.boundingBox())!;
  await page.mouse.move(b.x + b.width / 2, b.y + b.height * down, { steps: 12 });
  await page.mouse.up();
}

type TripWindow = { itineroStore: { trip(id: string): Promise<{ calendar?: { stretches: { id: string; first: string; last: string }[]; firm: { id: string; title: string; when: unknown }[] }; pages: { pages: { id: string; parent?: string }[] }; bookings: (Record<string, unknown> & { id: string; kind: string; title?: string; details: Record<string, string> })[] }> } };
const held = (page: Page, trip: string) => page.evaluate(async (id) => (await (window as unknown as TripWindow).itineroStore.trip(id))!, trip);

test("WEB:SCREENS-F3 — the calendar shows each day's countries, stretches pencilled, and firm items and bookings apart, only to a traveller granted it", async ({ browser }) => {
  const ana = await traveller(browser, "Ana", "computer");
  const sam = await traveller(browser, "Sam", "phone");
  const kim = await traveller(browser, "Kim", "phone");
  const trip = await createTrip(ana.page, "Patagonia", "2026-12-01", "2026-12-20", ["CL"]);
  await join(ana, sam, trip, "edit", "view");
  await join(ana, kim, trip, "edit", "none");

  // Ana pencils Chile from 1 to 10 December, from the calendar.
  await screen(ana.page, `/trips/${trip}/calendar`, "calendar");
  await chooseDay(ana.page, "2026-12-01");
  await ana.page.locator('[data-date="2026-12-01"] [data-action="add-to-day"]').click();
  await ana.page.locator('[data-action="add-stretch"]').click();
  const stretchForm = ana.page.locator('[data-form="stretch"]');
  await stretchForm.locator('select[name="country"]').selectOption("CL");
  await stretchForm.locator('input[name="last"]').fill("2026-12-10");
  await stretchForm.locator('[data-action="save-stretch"]').click();
  await expect(ana.page.locator('[data-date="2026-12-10"] .stretch')).toHaveCount(1);
  await expect(ana.page.locator('[data-date="2026-12-11"] .stretch')).toHaveCount(0);

  await send(ana.page, trip, "pages", pageChange({ op: "add", id: "santiago", title: "Santiago", at: { parent: "country-cl" } }));
  await send(ana.page, trip, "calendar", calendarChange({ op: "pencil", stretch: { id: "santiago", place: { country: "CL", name: "Santiago" }, first: "2026-12-01", last: "2026-12-03", page: "santiago" } }));
  await send(ana.page, trip, "bookings", bookingChange({ op: "add", booking: booking({ id: "flight", travellers: [ana.account, sam.account], kind: "flight", seats: [], legs: [{ flight: "LA 98", from: { code: "SCL" }, to: { code: "PUQ" }, leaves: exact(SANTIAGO, "2026-12-05", "07:05"), arrives: exact(PUNTA_ARENAS, "2026-12-05", "10:30") }] }) }));

  // Ana adds a firm item on 4 December: a train, with its two ends and its duration.
  await chooseDay(ana.page, "2026-12-04");
  await ana.page.locator('[data-date="2026-12-04"] [data-action="add-to-day"]').click();
  await ana.page.locator('[data-action="add-firm"]').click();
  const firmForm = ana.page.locator('[data-form="firm"]');
  await firmForm.locator('input[name="title"]').fill("Train to Valparaíso");
  await firmForm.locator('input[name="when-time"]').fill("09:00");
  await firmForm.locator('input[name="when-zone"]').fill(SANTIAGO);
  await firmForm.locator('input[name="travel"]').check();
  await firmForm.locator('select[name="from-country"]').selectOption("CL");
  await firmForm.locator('input[name="from"]').fill("Santiago");
  await firmForm.locator('select[name="to-country"]').selectOption("CL");
  await firmForm.locator('input[name="to"]').fill("Valparaíso");
  await firmForm.locator('input[name="has-arrival"]').check();
  await firmForm.locator('input[name="arrive-date"]').fill("2026-12-04");
  await firmForm.locator('input[name="arrive-time"]').fill("10:45");
  await firmForm.locator('input[name="arrive-zone"]').fill(SANTIAGO);
  await firmForm.locator('[data-action="save-firm"]').click();
  await expect(ana.page.locator('[data-date="2026-12-04"] .fixed')).toContainText("Train to Valparaíso");
  await expect(ana.page.locator('[data-date="2026-12-04"] .fixed')).toContainText("1 h 45 min");
  await noSidewaysScroll(ana.page);

  // Ana drags Chile's last day from 10 to 12 December (PLN-F1).
  const chile = (await held(ana.page, trip)).calendar!.stretches.find((s) => s.id !== "santiago")!;
  await drag(ana.page, ana.page.locator(`[data-date="2026-12-10"] [data-stretch="${chile.id}"] [data-end="last"]`), ana.page.locator('[data-date="2026-12-12"]'));
  await expect(ana.page.locator(`[data-date="2026-12-12"] [data-stretch="${chile.id}"]`)).toBeVisible();
  expect((await held(ana.page, trip)).calendar!.stretches.find((s) => s.id === chile.id)).toMatchObject({ first: "2026-12-01", last: "2026-12-12" });

  // A firm item saved from an older revision shows the item as it now stands (PLN:ITINERARY-F11).
  await ana.page.locator('[data-date="2026-12-04"] [data-action="edit-firm"]').click();
  const firmId = (await ana.page.locator("[data-firm]").first().getAttribute("data-firm"))!;
  await send(ana.page, trip, "calendar", calendarChange({ op: "change-firm", base: 1, item: { id: firmId, revision: 1, title: "Train to Viña", when: exact(SANTIAGO, "2026-12-04", "09:00") } as never }));
  await ana.page.locator('[data-form="firm"] input[name="title"]').fill("Early train to Valparaíso");
  await ana.page.locator('[data-action="save-firm"]').click();
  await expect(ana.page.locator('[data-form="firm"] [data-theirs]')).toContainText("Train to Viña");
  await ana.page.keyboard.press("Escape");
  await expect(ana.page.locator('[data-form="firm"]')).toHaveCount(0);

  // Sam, granted the calendar, sees 2 December's country and both stretches pencilled, and 5
  // December's flight standing apart.
  await catchUp(sam.page);
  await screen(sam.page, `/trips/${trip}/calendar`, "calendar");
  await chooseDay(sam.page, "2026-12-02");
  await expect(sam.page.locator('[data-date="2026-12-02"] .cal-countries')).toHaveText("Chile");
  await noSidewaysScroll(sam.page);
  const stretches = sam.page.locator('[data-date="2026-12-02"] .stretch');
  await expect(stretches).toHaveCount(2);
  for (const band of await stretches.all()) expect(await band.evaluate((el) => getComputedStyle(el).borderTopStyle)).toBe("dashed");
  await chooseDay(sam.page, "2026-12-05");
  const flight = sam.page.locator('[data-date="2026-12-05"] [data-booking="flight"]');
  await expect(flight).toContainText("LA 98");
  expect(await flight.evaluate((el) => getComputedStyle(el).borderTopStyle)).toBe("none");
  expect(await flight.evaluate((el) => el.closest(".stretch"))).toBeNull();
  await expect(sam.page.locator('[data-action="add-to-day"], [data-action="edit-stretch"], [data-action="resize-stretch"]')).toHaveCount(0);

  // Tapping Santiago's stretch opens the page Santiago.
  await chooseDay(sam.page, "2026-12-02");
  await sam.page.locator('[data-date="2026-12-02"] [data-stretch="santiago"] a').click();
  await expect(sam.page.locator('[data-screen="page"] .title')).toHaveText("Santiago");

  // Kim, with no access to the calendar, is shown no calendar, and no way to open it.
  await catchUp(kim.page);
  await screen(kim.page, `/trips/${trip}`, "home");
  await expect(kim.page.locator(".trip-bar")).not.toContainText("Calendar");
  await kim.page.goto(at(`/trips/${trip}/calendar`));
  await expect(kim.page.locator('[data-screen="home"]')).toBeVisible();
  await expect(kim.page.locator('[data-screen="calendar"]')).toHaveCount(0);
  await expect(kim.page.getByText("Calendar")).toHaveCount(0);
  for (const t of [ana, sam, kim]) await t.context.close();
});

test("WEB:SCREENS-F26 — on a phone, the calendar shows a month as a grid of weeks, and the chosen day below it", async ({ browser }, info) => {
  const ana = await traveller(browser, "Ana", "phone");
  const trip = await createTrip(ana.page, "Patagonia", "2026-11-28", "2026-12-20", ["CL"]);
  await send(ana.page, trip, "calendar", calendarChange({ op: "pencil", stretch: { id: "chile", place: { country: "CL" }, first: "2026-12-01", last: "2026-12-10" } }));
  await send(ana.page, trip, "calendar", calendarChange({ op: "add-firm", item: { id: "museum", revision: 0, title: "Museum", when: { kind: "day", date: "2026-12-04" } } as never }));
  await send(ana.page, trip, "bookings", bookingChange({ op: "add", booking: booking({ id: "flight", travellers: [ana.account], kind: "flight", seats: [], legs: [{ flight: "LA 98", from: { code: "SCL" }, to: { code: "PUQ" }, leaves: exact(SANTIAGO, "2026-12-05", "07:05"), arrives: exact(PUNTA_ARENAS, "2026-12-05", "10:30") }] }) }));
  await clock(ana.page, "2026-12-03T12:00:00Z");
  await screen(ana.page, `/trips/${trip}/calendar`, "calendar");
  const cell = (date: string) => ana.page.locator(`[data-cell][data-date="${date}"]`);
  const month = ana.page.locator(".cal-month-name");
  const chosen = ana.page.locator("section.cal-day");

  // It opens at today's month, with today marked and chosen, and nothing to scroll sideways.
  await expect(month).toHaveText("December 2026");
  await expect(cell("2026-12-03")).toHaveAttribute("aria-current", "date");
  await expect(cell("2026-12-03")).toHaveAttribute("aria-pressed", "true");
  await expect(chosen).toHaveAttribute("data-date", "2026-12-03");
  await noSidewaysScroll(ana.page);

  // Seven days to a row, Monday first: Tuesday 1 December in the second column, and 8 December
  // below it; Monday 7 December first in its row, and Sunday 13 December last.
  const box = async (date: string) => (await cell(date).boundingBox())!;
  const [d1, d7, d8, d13] = await Promise.all(["2026-12-01", "2026-12-07", "2026-12-08", "2026-12-13"].map(box));
  expect(Math.abs(d8!.x - d1!.x)).toBeLessThan(1);
  expect(d8!.y).toBeGreaterThan(d1!.y);
  expect(Math.abs(d7!.y - d8!.y)).toBeLessThan(1);
  expect(Math.abs(d13!.x - d7!.x - 6 * (d8!.x - d7!.x))).toBeLessThan(2);

  // Each cell holds its date, a dashed band where a stretch covers it, and a mark for each firm
  // item or booking, but no card.
  await expect(cell("2026-12-04")).toContainText("4");
  await expect(ana.page.locator(".cal-grid .fixed, .cal-grid .stretch")).toHaveCount(0);
  expect(await cell("2026-12-02").locator("[data-pencilled]").evaluate((el) => getComputedStyle(el).borderTopStyle)).toBe("dashed");
  await expect(cell("2026-12-15").locator("[data-pencilled]")).toHaveCount(0);
  await expect(cell("2026-12-04").locator('[data-mark="firm"]')).toHaveCount(1);
  await expect(cell("2026-12-05").locator('[data-mark="booking"]')).toHaveCount(1);
  await expect(cell("2026-12-06").locator("[data-mark]")).toHaveCount(0);

  // A tap on 5 December shows its country, its stretch and its flight below the grid.
  await cell("2026-12-05").click();
  await expect(chosen).toHaveAttribute("data-date", "2026-12-05");
  await expect(cell("2026-12-05")).toHaveAttribute("aria-pressed", "true");
  await expect(chosen.locator(".cal-countries")).toHaveText("Chile");
  await expect(chosen.locator('[data-stretch="chile"]')).toHaveCount(1);
  await expect(chosen.locator('[data-booking="flight"]')).toContainText("LA 98");
  const grid = (await ana.page.locator(".cal-grid").boundingBox())!;
  expect((await chosen.boundingBox())!.y).toBeGreaterThanOrEqual(grid.y + grid.height);

  // A firm item added from the chosen day adds a mark to its cell.
  await chosen.locator('[data-action="add-to-day"]').click();
  await ana.page.locator('[data-action="add-firm"]').click();
  const firmForm = ana.page.locator('[data-form="firm"]');
  await firmForm.locator('input[name="title"]').fill("Dinner");
  await firmForm.locator('input[name="all-day"]').check();
  await firmForm.locator('[data-action="save-firm"]').click();
  await expect(firmForm).toHaveCount(0);
  await expect(chosen.locator(".fixed", { hasText: "Dinner" })).toBeVisible();
  await expect(cell("2026-12-05").locator("[data-mark]")).toHaveCount(2);
  await ana.page.screenshot({ path: info.outputPath("calendar-phone.png"), fullPage: true });

  // Chile's last day, dragged from the chosen 10 December onto 12 December's cell, moves there.
  await cell("2026-12-10").click();
  await drag(ana.page, chosen.locator('[data-stretch="chile"] [data-end="last"]'), cell("2026-12-12"));
  await expect(cell("2026-12-12").locator("[data-pencilled]")).toHaveCount(1);
  expect((await held(ana.page, trip)).calendar!.stretches.find((s) => s.id === "chile")).toMatchObject({ first: "2026-12-01", last: "2026-12-12" });

  // The month before holds only the trip's last three days of November, and is its first.
  await ana.page.locator('[data-step="previous"]').click();
  await expect(month).toHaveText("November 2026");
  await expect(ana.page.locator("[data-cell]")).toHaveCount(3);
  await expect(chosen).toHaveAttribute("data-date", "2026-11-28");
  await expect(ana.page.locator('[data-step="previous"]')).toBeDisabled();
  await ana.page.locator('[data-step="next"]').click();
  await expect(month).toHaveText("December 2026");
  await expect(chosen).toHaveAttribute("data-date", "2026-12-03");
  await expect(ana.page.locator('[data-step="next"]')).toBeDisabled();

  // On a computer's width, every day shows its cards, one week to a row, with no month to step through.
  await ana.page.setViewportSize(COMPUTER);
  await expect(ana.page.locator(".cal-month")).toHaveCount(0);
  await expect(ana.page.locator("li.cal-day")).toHaveCount(23);
  await expect(ana.page.locator('li.cal-day[data-date="2026-12-05"] [data-booking="flight"]')).toBeVisible();
  await ana.context.close();
});

/** A colour as the browser resolves it, as `rgb(r, g, b)`, from `rgb()` or from `color(srgb …)`, which a mix of colours gives. */
function rgbOf(colour: string): string {
  const parts = colour.match(/[\d.]+/g)!.slice(0, 3).map(Number);
  const scale = colour.startsWith("color(") ? 255 : 1;
  return `rgb(${parts.map((part) => Math.round(part * scale)).join(", ")})`;
}

/** Colours in the page's own theme, each as the browser resolves it. */
const resolve = (page: Page, colours: string[]) =>
  page.evaluate((colours) => {
    const probe = document.createElement("div");
    document.body.append(probe);
    const found = colours.map((colour) => {
      probe.style.backgroundColor = colour;
      return getComputedStyle(probe).backgroundColor;
    });
    probe.remove();
    return found;
  }, colours);

for (const scheme of ["light", "dark"] as const) {
  test(`WEB:SCREENS-F27 — the calendar tints each day with its countries' colours, the same on every device, with their names, in ${scheme}`, async ({ browser }, info) => {
    const ana = await traveller(browser, "Ana", "computer", { colorScheme: scheme });
    const sam = await traveller(browser, "Sam", "phone", { colorScheme: scheme });
    const trip = await createTrip(ana.page, "Patagonia", "2026-12-01", "2026-12-20", ["CL", "AR"]);
    await join(ana, sam, trip, "edit", "view");
    // Chile is pencilled first, so it takes the first colour, and Argentina the second.
    await send(ana.page, trip, "calendar", calendarChange({ op: "pencil", stretch: { id: "chile", place: { country: "CL" }, first: "2026-12-01", last: "2026-12-05" } }));
    await send(ana.page, trip, "calendar", calendarChange({ op: "pencil", stretch: { id: "argentina", place: { country: "AR" }, first: "2026-12-05", last: "2026-12-09" } }));
    await send(ana.page, trip, "calendar", calendarChange({ op: "pencil", stretch: { id: "bariloche", place: { country: "AR", name: "Bariloche" }, first: "2026-12-06", last: "2026-12-07" } }));
    await screen(ana.page, `/trips/${trip}/calendar`, "calendar");
    const [chileTint, argentinaTint, chile, argentina, surface] = await resolve(ana.page, ["var(--country-tint-0)", "var(--country-tint-1)", "var(--country-0)", "var(--country-1)", "var(--group-bg)"]);
    const looks = (where: ReturnType<Page["locator"]>) => where.evaluate((el) => ({ colour: getComputedStyle(el).backgroundColor, image: getComputedStyle(el).backgroundImage }));
    const day = (page: Page, date: string) => page.locator(`li.cal-day[data-date="${date}"], [data-cell][data-date="${date}"]`);

    // 2 December is tinted Chile's colour, 7 December Argentina's, and 12 December, in no
    // country, is not tinted.
    expect((await looks(day(ana.page, "2026-12-02"))).colour).toBe(chileTint);
    expect((await looks(day(ana.page, "2026-12-07"))).colour).toBe(argentinaTint);
    expect(await looks(day(ana.page, "2026-12-12"))).toEqual({ colour: surface, image: "none" });

    // 5 December, in both, shows both colours, side by side, and both names, each beside its colour.
    const both = await looks(day(ana.page, "2026-12-05"));
    expect(both.image).toContain("linear-gradient");
    expect(both.image).toContain(chileTint!);
    expect(both.image).toContain(argentinaTint!);
    expect(both.image.indexOf(chileTint!)).toBeLessThan(both.image.indexOf(argentinaTint!));
    await expect(ana.page.locator('li.cal-day[data-date="2026-12-05"] .cal-countries')).toHaveText("Chile, Argentina");
    const swatches = ana.page.locator('li.cal-day[data-date="2026-12-05"] .cal-swatch');
    expect(await swatches.evaluateAll((all) => all.map((swatch) => getComputedStyle(swatch).backgroundColor))).toEqual([chile, argentina]);
    expect(await ana.page.locator('li.cal-day[data-date="2026-12-07"] [data-stretch="bariloche"]').evaluate((el) => getComputedStyle(el).borderTopColor)).toBe(argentina);
    await ana.page.screenshot({ path: info.outputPath(`calendar-computer-${scheme}.png`) });

    // Sam's phone gives each country the same colour, in its cells and in the chosen day.
    await catchUp(sam.page);
    await screen(sam.page, `/trips/${trip}/calendar`, "calendar");
    expect((await looks(day(sam.page, "2026-12-02"))).colour).toBe(chileTint);
    expect((await looks(day(sam.page, "2026-12-07"))).colour).toBe(argentinaTint);
    expect((await looks(day(sam.page, "2026-12-05"))).image).toContain("linear-gradient");
    await chooseDay(sam.page, "2026-12-05");
    expect((await looks(sam.page.locator("section.cal-day"))).image).toBe(both.image);
    await expect(sam.page.locator("section.cal-day .cal-countries")).toHaveText("Chile, Argentina");
    await sam.page.screenshot({ path: info.outputPath(`calendar-phone-${scheme}.png`) });

    // Every colour stands out from the surface and from its tint, and the text and the accent on a
    // tint can be read.
    const colours = Array.from({ length: 8 }, (_, n) => [`var(--country-${n})`, `var(--country-tint-${n})`]).flat();
    const [text, accent, ...resolved] = await resolve(ana.page, ["var(--text)", "var(--accent)", ...colours]);
    for (let n = 0; n < 8; n++) {
      const [colour, tint] = [rgbOf(resolved[2 * n]!), rgbOf(resolved[2 * n + 1]!)];
      expect(contrast(colour, rgbOf(surface!)), `colour ${n} on the surface`).toBeGreaterThanOrEqual(3);
      expect(contrast(colour, tint), `colour ${n} on its tint`).toBeGreaterThanOrEqual(3);
      expect(contrast(rgbOf(text!), tint), `text on tint ${n}`).toBeGreaterThanOrEqual(4.5);
      expect(contrast(rgbOf(accent!), tint), `the accent on tint ${n}`).toBeGreaterThanOrEqual(4.5);
    }
    for (const t of [ana, sam]) await t.context.close();
  });
}

test("WEB:SCREENS-F28 — a traveller granted the calendar hides it trip by trip, on the device, with or without a connection", async ({ browser }, info) => {
  const ana = await traveller(browser, "Ana", "computer");
  const sam = await traveller(browser, "Sam", "phone");
  const samSub = `${engine}-Sam-${count}`;
  const kim = await traveller(browser, "Kim", "phone");
  const patagonia = await createTrip(ana.page, "Patagonia", "2026-12-01", "2026-12-20", ["CL"]);
  const peru = await createTrip(ana.page, "Peru", "2027-03-01", "2027-03-10", ["PE"]);
  for (const trip of [patagonia, peru]) await join(ana, sam, trip, "edit", "view");
  await join(ana, kim, patagonia, "edit", "none");
  await send(ana.page, patagonia, "calendar", calendarChange({ op: "pencil", stretch: { id: "chile", place: { country: "CL" }, first: "2026-12-01", last: "2026-12-20" } }));
  await catchUp(sam.page);
  const calendars = () => sam.page.locator(".group", { hasText: "Calendars on this device" });
  const shown = (name: string) => calendars().getByRole("switch", { name: `Show the calendar of ${name}` });
  const bar = (trip: string) => screen(sam.page, `/trips/${trip}`, "home").then(() => sam.page.locator(".trip-bar"));

  // The settings list each trip Sam is granted the calendar on, each shown.
  await screen(sam.page, "/settings", "settings");
  await expect(calendars().locator("[data-calendar-trip]")).toHaveCount(2);
  await expect(shown("Patagonia")).toBeChecked();
  await expect(shown("Peru")).toBeChecked();
  await noSidewaysScroll(sam.page);

  // Hidden on Patagonia, the calendar leaves its bar, and its address opens the home page; Peru keeps its own.
  await shown("Patagonia").click();
  await expect(shown("Patagonia")).not.toBeChecked();
  await calendars().screenshot({ path: info.outputPath("settings-calendars.png") });
  await expect(await bar(patagonia)).not.toContainText("Calendar");
  await sam.page.goto(at(`/trips/${patagonia}/calendar`));
  await expect(sam.page.locator('[data-screen="home"]')).toBeVisible();
  await expect(sam.page.locator('[data-screen="calendar"]')).toHaveCount(0);
  await expect(await bar(peru)).toContainText("Calendar");

  // The sheet to print still lists Sam's days in Chile, which it lists from today, before the trip.
  await clock(sam.page, "2026-11-20T12:00:00");
  await screen(sam.page, `/trips/${patagonia}/sheet`, "sheet");
  await expect(sam.page.locator('[data-sheet-day="2026-12-01"] .sheet-countries')).toContainText("Chile");

  // With no connection, after closing Itinero, the calendar stays hidden, and is shown again from the settings.
  await sam.context.setOffline(true);
  await sam.page.close();
  sam.page = await sam.context.newPage();
  await expect(await bar(patagonia)).not.toContainText("Calendar");
  await screen(sam.page, "/settings", "settings");
  await shown("Patagonia").click();
  await expect(await bar(patagonia)).toContainText("Calendar");
  await screen(sam.page, "/settings", "settings");
  await shown("Patagonia").click();
  await sam.context.setOffline(false);

  // With the grant on Peru taken away, Peru leaves the list.
  await screen(ana.page, `/trips/${peru}/members/${sam.account}`, "member");
  await ana.page.locator('[data-choice="calendar"] [data-value="none"]').click();
  await expect(ana.page.locator('[data-choice="calendar"] [data-value="none"]')).toHaveAttribute("aria-checked", "true");
  await catchUp(sam.page);
  await screen(sam.page, "/settings", "settings");
  await expect(calendars().locator("[data-calendar-trip]")).toHaveCount(1);
  await expect(shown("Peru")).toHaveCount(0);

  // Signing out forgets the choice: signed in again, Patagonia's calendar is shown.
  await sam.page.locator('[data-action="sign-out"]').click();
  await expect(sam.page.locator('[data-screen="sign-in"]')).toBeVisible();
  await signIn(sam.page, { sub: samSub, email: sam.email, name: "Sam" });
  await expect(sam.page.locator('[data-screen="trips"]')).toBeVisible();
  await expect(await bar(patagonia)).toContainText("Calendar");

  // Kim, granted the calendar on no trip, has no such list.
  await screen(kim.page, "/settings", "settings");
  await expect(kim.page.getByText("Calendars on this device")).toHaveCount(0);
  for (const t of [ana, sam, kim]) await t.context.close();
});

test("WEB:SCREENS-F19 — a refused firm item shows each problem beside its field, in plain words, with the focus there", async ({ browser }) => {
  const ana = await traveller(browser, "Ana", "phone");
  const trip = await createTrip(ana.page, "Patagonia", "2026-12-01", "2026-12-20", ["CL"]);
  await screen(ana.page, `/trips/${trip}/calendar`, "calendar");
  await chooseDay(ana.page, "2026-12-04");
  await ana.page.locator('[data-date="2026-12-04"] [data-action="add-to-day"]').click();
  await ana.page.locator('[data-action="add-firm"]').click();
  const form = ana.page.locator('[data-form="firm"]');
  const save = form.locator('[data-action="save-firm"]');

  // Add, with nothing filled in, says what is missing beside the name, and moves the focus there.
  await expect(save).toBeEnabled();
  await save.click();
  await expect(form.locator('input[name="title"]')).toBeFocused();
  await expect(form.locator('input[name="title"]')).toHaveAttribute("aria-invalid", "true");
  await expect(form.locator(".field", { has: ana.page.locator('input[name="title"]') })).toContainText("Give the item a name");

  // A zone the rules do not name is refused beside the zone, which takes the focus, and nothing is
  // sent.
  await form.locator('input[name="title"]').fill("Bus to Valparaíso");
  await form.locator('input[name="when-time"]').fill("20:30");
  const zone = form.locator('input[name="when-zone"]');
  await zone.fill("local");
  await save.click();
  await expect(zone).toBeFocused();
  await expect(zone).toHaveAttribute("aria-invalid", "true");
  await expect(form.locator('[data-error="when-zone-error"]')).toHaveText("“local” is not a time zone Itinero knows. Choose one from the list, such as America/Santiago.");
  await expect(form.locator('input[name="title"]')).not.toHaveAttribute("aria-invalid");
  expect((await held(ana.page, trip)).calendar!.firm).toHaveLength(0);

  // Typing part of a city lists the zones holding it, and choosing one clears the problem.
  await zone.fill("santiago");
  await expect(zone).not.toHaveAttribute("aria-invalid");
  await form.locator('[role="option"][data-zone="America/Santiago"]').click();
  await expect(zone).toHaveValue(SANTIAGO);
  await expect(form.locator('[role="listbox"]')).toHaveCount(0);

  // Travel that arrives before it leaves is refused by the copy held online, beside the arrival.
  await form.locator('input[name="travel"]').check();
  await form.locator('select[name="from-country"]').selectOption("CL");
  await form.locator('select[name="to-country"]').selectOption("CL");
  await form.locator('input[name="has-arrival"]').check();
  await form.locator('input[name="arrive-date"]').fill("2026-12-04");
  await form.locator('input[name="arrive-time"]').fill("19:00");
  await form.locator('input[name="arrive-zone"]').fill(SANTIAGO);
  await save.click();
  await expect(form.locator('input[name="arrive-time"]')).toBeFocused();
  await expect(form.locator('[data-error="arrive-time-error"]')).toHaveText("It arrives before it leaves. Check both times and their time zones.");

  // Once each problem is put right, the item is added.
  await form.locator('input[name="arrive-time"]').fill("22:00");
  await expect(form.locator('[data-error="arrive-time-error"]')).toHaveCount(0);
  await save.click();
  await expect(form).toHaveCount(0);
  await expect(ana.page.locator('[data-date="2026-12-04"] .fixed')).toContainText("Bus to Valparaíso");
});

test("WEB:SCREENS-F21 — a firm item that starts and ends says so, and labels its start and its end, which may be on a later day", async ({ browser }) => {
  const ana = await traveller(browser, "Ana", "phone");
  const trip = await createTrip(ana.page, "Patagonia", "2026-12-01", "2026-12-20", ["CL"]);
  await screen(ana.page, `/trips/${trip}/calendar`, "calendar");
  await chooseDay(ana.page, "2026-12-04");
  await ana.page.locator('[data-date="2026-12-04"] [data-action="add-to-day"]').click();
  await ana.page.locator('[data-action="add-firm"]').click();
  const form = ana.page.locator('[data-form="firm"]');

  // The choice is named for what it does, and shows a start and an end, each labelled.
  const kind = form.locator('select[name="when-kind"]');
  await expect(kind.locator("option")).toHaveText(["At a time", "At about", "In the", "Starts and ends"]);
  await kind.selectOption({ label: "Starts and ends" });
  await expect(form.locator(".time-part-label")).toHaveText(["Starts", "Ends"]);
  await expect(form.getByLabel("When: starts on")).toHaveValue("2026-12-04");
  await expect(form.getByLabel("When: ends on")).toHaveValue("2026-12-04");
  await expect(form).toContainText("It may end on a later day");

  // A two-day hike, from 06:30 on 4 December to 20:00 on 5 December, shows on both days.
  await form.locator('input[name="title"]').fill("W trek, first two days");
  await form.getByLabel("When: starts at").fill("06:30");
  await form.getByLabel("When: ends on").fill("2026-12-05");
  await form.getByLabel("When: ends at").fill("20:00");
  await form.locator('input[name="when-zone"]').fill(PUNTA_ARENAS);
  await form.locator('[data-action="save-firm"]').click();
  await expect(form).toHaveCount(0);
  expect((await held(ana.page, trip)).calendar!.firm[0]!.when).toMatchObject({ kind: "window", date: "2026-12-04", from: { time: "06:30" }, endDate: "2026-12-05", to: { time: "20:00" } });
  await expect(ana.page.locator('[data-date="2026-12-04"] .fixed')).toContainText("W trek, first two days");
  await chooseDay(ana.page, "2026-12-05");
  await expect(ana.page.locator('[data-date="2026-12-05"] .fixed')).toContainText("W trek, first two days");
});

const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1";
const WINDOWS = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

test("WEB:SCREENS-F15 — a firm item's address shows on its card, and opens the device's maps app", async ({ browser }) => {
  const ana = await traveller(browser, "Ana", "phone", { userAgent: IPHONE });
  const sam = await traveller(browser, "Sam", "computer", { userAgent: WINDOWS });
  const trip = await createTrip(ana.page, "Patagonia", "2026-12-01", "2026-12-20", ["CL"]);
  await join(ana, sam, trip, "edit", "view");
  const form = ana.page.locator('[data-form="firm"]');
  const add = async (title: string, time: string, address: string) => {
    await chooseDay(ana.page, "2026-12-04");
    await ana.page.locator('[data-date="2026-12-04"] [data-action="add-to-day"]').click();
    await ana.page.locator('[data-action="add-firm"]').click();
    await form.locator('input[name="title"]').fill(title);
    await form.locator('input[name="when-time"]').fill(time);
    await form.locator('input[name="when-zone"]').fill(PUNTA_ARENAS);
    await form.locator('input[name="address"]').fill(address);
    await form.locator('[data-action="save-firm"]').click();
    await expect(form).toHaveCount(0);
  };
  const card = (page: Page, title: string) => page.locator('[data-date="2026-12-04"] .fixed', { hasText: title });

  // A hike with an address shows it, linking to Apple Maps on an iPhone; a dinner with none shows none.
  await screen(ana.page, `/trips/${trip}/calendar`, "calendar");
  await add("Hike to the towers", "07:00", "Hotel Las Torres, Torres del Paine");
  await add("Dinner", "20:00", "");
  const address = card(ana.page, "Hike to the towers").locator("[data-address]");
  await expect(address).toHaveText("Hotel Las Torres, Torres del Paine");
  await expect(address).toHaveAttribute("href", "https://maps.apple.com/?q=Hotel%20Las%20Torres%2C%20Torres%20del%20Paine");
  await expect(address).toHaveAttribute("target", "_blank");
  await expect(address).toHaveAttribute("rel", "noreferrer");
  await expect(card(ana.page, "Dinner").locator("[data-address]")).toHaveCount(0);
  expect((await held(ana.page, trip)).calendar!.firm.find((item) => item.title === "Dinner")).not.toHaveProperty("address");

  // On a computer that is not a Mac it links to Google Maps, and with no connection it still shows.
  await catchUp(sam.page);
  await screen(sam.page, `/trips/${trip}/calendar`, "calendar");
  const samAddress = card(sam.page, "Hike to the towers").locator("[data-address]");
  await expect(samAddress).toHaveAttribute("href", "https://www.google.com/maps/search/?api=1&query=Hotel%20Las%20Torres%2C%20Torres%20del%20Paine");
  await sam.context.setOffline(true);
  await screen(sam.page, `/trips/${trip}/calendar`, "calendar");
  await expect(samAddress).toHaveText("Hotel Las Torres, Torres del Paine");
  expect(await samAddress.evaluate((link) => getComputedStyle(link).userSelect)).toBe("text");
  await sam.context.setOffline(false);

  // The address changed shows the new one; it takes one line, of at most 200 characters.
  await card(ana.page, "Hike to the towers").locator('[data-action="edit-firm"]').click();
  await expect(form.locator('input[name="address"]')).toHaveValue("Hotel Las Torres, Torres del Paine");
  await expect(form.locator('input[name="address"]')).toHaveAttribute("maxlength", "200");
  await form.locator('input[name="address"]').fill("Refugio Chileno, Torres del Paine");
  await form.locator('[data-action="save-firm"]').click();
  await expect(card(ana.page, "Hike to the towers").locator("[data-address]")).toHaveText("Refugio Chileno, Torres del Paine");
  for (const t of [ana, sam]) await t.context.close();
});

test("WEB:SCREENS-F22 — a new firm item's zone starts as the zone of the stretch its day falls in", async ({ browser }) => {
  const ana = await traveller(browser, "Ana", "phone");
  const trip = await createTrip(ana.page, "Patagonia", "2026-12-01", "2026-12-20", ["CL"]);
  await expect.poll(() => ana.page.evaluate(() => (window as unknown as { itineroPlaces: { held(): Promise<readonly string[]> } }).itineroPlaces.held()), { timeout: 30_000 }).toContain("CL");
  await send(ana.page, trip, "calendar", calendarChange({ op: "pencil", stretch: { id: "santiago", place: { country: "CL", name: "Santiago" }, first: "2026-12-01", last: "2026-12-02" } }));
  await send(ana.page, trip, "calendar", calendarChange({ op: "pencil", stretch: { id: "natales", place: { country: "CL", name: "Puerto Natales" }, first: "2026-12-03", last: "2026-12-06" } }));
  await screen(ana.page, `/trips/${trip}/calendar`, "calendar");
  const form = ana.page.locator('[data-form="firm"]');
  const zone = form.locator('input[name="when-zone"]');
  const open = async (date: string) => {
    await chooseDay(ana.page, date);
    await ana.page.locator(`[data-date="${date}"] [data-action="add-to-day"]`).click();
    await ana.page.locator('[data-action="add-firm"]').click();
  };

  // A hike at three on 4 December, in Puerto Natales, starts in Punta Arenas's zone.
  await open("2026-12-04");
  await expect(zone).toHaveValue(PUNTA_ARENAS);

  // Moved to 1 December, in Santiago, it follows; a zone the traveller chose stays.
  await form.locator('input[name="when-date"]').fill("2026-12-01");
  await expect(zone).toHaveValue(SANTIAGO);
  await zone.fill("Europe/London");
  await form.locator('input[name="when-date"]').fill("2026-12-04");
  await expect(form.locator('input[name="when-date"]')).toHaveValue("2026-12-04");
  await expect(zone).toHaveValue("Europe/London");
  await form.locator('input[name="title"]').fill("Hike to the towers");
  await zone.fill(PUNTA_ARENAS);
  await form.locator('input[name="when-time"]').fill("15:00");
  await form.locator('[data-action="save-firm"]').click();
  await expect(form).toHaveCount(0);

  // A day no stretch gives a zone starts empty, as does a day with no stretch.
  await open("2026-12-15");
  await expect(form.locator('input[name="when-date"]')).toHaveValue("2026-12-15");
  await expect(zone).toHaveValue("");
  await ana.context.close();
});

test("WEB:SCREENS-F34, BKG-F4 — the booking form chooses the page a booking names, and the calendar shows it on the booking's card", async ({ browser }) => {
  const ana = await traveller(browser, "Ana", "computer");
  const sam = await traveller(browser, "Sam", "phone");
  const trip = await createTrip(ana.page, "Patagonia", "2026-12-01", "2026-12-20", ["CL"]);
  await send(ana.page, trip, "pages", pageChange({ op: "add", id: "natales", title: "Puerto Natales", at: { parent: "country-cl" } }));
  await join(ana, sam, trip, "edit", "view");
  await catchUp(ana.page);

  // Ana adds a stay for both of them, naming the page Puerto Natales.
  await screen(ana.page, `/trips/${trip}/bookings/new`, "booking-kind");
  await ana.page.locator('[data-kind="stay"]').click();
  const form = ana.page.locator('[data-screen="booking-form"]');
  await form.locator('input[name="name"]').fill("Hostal Lady Florence");
  await form.locator('input[name="check-in-date"]').fill("2026-12-09");
  await form.locator('input[name="check-in-zone"]').fill(PUNTA_ARENAS);
  await form.locator('input[name="check-out-date"]').fill("2026-12-12");
  await form.locator('input[name="check-out-zone"]').fill(PUNTA_ARENAS);
  await form.locator(`input[name="traveller"][value="${sam.account}"]`).check();
  await expect(form.locator('select[name="page"] option').first()).toHaveText("No page");
  await form.locator('select[name="page"]').selectOption("natales");
  await form.locator('[data-action="save-booking"]').click();
  await expect(ana.page.locator('[data-screen="booking"] .row', { hasText: "Puerto Natales" })).toBeVisible();

  // Its card on the calendar shows the page, which opens it, and the card still opens the stay.
  await screen(ana.page, `/trips/${trip}/calendar`, "calendar");
  const card = ana.page.locator('[data-date="2026-12-09"] [data-booking]');
  await expect(card.locator("[data-booking-page]")).toHaveText("Puerto Natales");
  await card.locator("[data-booking-page] a").click();
  await expect(ana.page.locator('[data-screen="page"] .title')).toHaveText("Puerto Natales");
  await screen(ana.page, `/trips/${trip}/calendar`, "calendar");
  await card.locator(".fixed-open").click();
  await expect(ana.page.locator('[data-screen="booking"]')).toBeVisible();

  // Sam may not see the page: his card says it is not available, without its title, and his form
  // keeps it named.
  await send(ana.page, trip, "grants", JSON.stringify({ op: "page", page: "natales", level: "none", traveller: sam.account }));
  await catchUp(sam.page);
  await screen(sam.page, `/trips/${trip}/calendar`, "calendar");
  await chooseDay(sam.page, "2026-12-09");
  const samCard = sam.page.locator('[data-date="2026-12-09"] [data-booking] [data-booking-page]');
  await expect(samCard).toContainText("Page not available");
  await expect(samCard).not.toContainText("Puerto Natales");
  const stay = (await held(sam.page, trip)).bookings[0]!;
  await screen(sam.page, `/trips/${trip}/bookings/${stay.id}/edit`, "booking-form");
  await expect(sam.page.locator('select[name="page"] option:checked')).toHaveText("Not available");
  await sam.page.locator('input[name="reference"]').fill("K7Q2ZP");
  await sam.page.locator('[data-action="save-booking"]').click();
  await expect(sam.page.locator('[data-screen="booking"]')).toBeVisible();
  await catchUp(ana.page);
  expect((await held(ana.page, trip)).bookings[0]!.details).toMatchObject({ page: "natales", reference: "K7Q2ZP" });
  for (const t of [ana, sam]) await t.context.close();
});

test("WEB:SCREENS-F35 — a new firm item that is booked is saved as a booking alone, keeping what was typed", async ({ browser }) => {
  const ana = await traveller(browser, "Ana", "phone");
  const trip = await createTrip(ana.page, "Patagonia", "2026-12-01", "2026-12-20", ["CL"]);
  await screen(ana.page, `/trips/${trip}/calendar`, "calendar");
  await chooseDay(ana.page, "2026-12-09");
  await ana.page.locator('[data-date="2026-12-09"] [data-action="add-to-day"]').click();
  await ana.page.locator('[data-action="add-firm"]').click();
  const firm = ana.page.locator('[data-form="firm"]');
  await firm.locator('input[name="title"]').fill("Bus to Puerto Natales");
  await firm.locator('input[name="when-time"]').fill("13:00");
  await firm.locator('input[name="when-zone"]').fill(PUNTA_ARENAS);
  await firm.locator('input[name="travel"]').check();
  await firm.locator('select[name="by"]').selectOption("bus");
  await firm.locator('select[name="from-country"]').selectOption("CL");
  await firm.locator('input[name="from"]').fill("Punta Arenas");
  await firm.locator('select[name="to-country"]').selectOption("CL");
  await firm.locator('input[name="to"]').fill("Puerto Natales");
  await firm.locator('input[name="booked"]').check();
  await expect(firm.locator('[data-action="save-firm"]')).toHaveText("Continue to the booking");
  await firm.locator('[data-action="save-firm"]').click();

  // The journey's form, with what was typed, and the warning of who sees a booking.
  const form = ana.page.locator('[data-screen="booking-form"][data-kind="journey"]');
  await expect(form).toBeVisible();
  await expect(ana.page.locator('[data-notice="booked"]')).toContainText("Only the travellers it is for");
  await expect(form.locator('select[name="by"]')).toHaveValue("bus");
  await expect(form.locator('input[name="from"]')).toHaveValue("Punta Arenas");
  await expect(form.locator('input[name="to"]')).toHaveValue("Puerto Natales");
  await expect(form.locator('input[name="leaves-date"]')).toHaveValue("2026-12-09");
  await expect(form.locator('input[name="leaves-time"]')).toHaveValue("13:00");
  await expect(form.locator('input[name="leaves-zone"]')).toHaveValue(PUNTA_ARENAS);

  // A reload keeps the form as it was handed over.
  await ana.page.reload();
  await expect(form.locator('input[name="from"]')).toHaveValue("Punta Arenas");

  await form.locator('input[name="operator"]').fill("Bus-Sur");
  await form.locator('[data-action="save-booking"]').click();
  await expect(ana.page.locator('[data-screen="calendar"]')).toBeVisible();
  const copy = await held(ana.page, trip);
  expect(copy.calendar!.firm).toEqual([]);
  expect(copy.bookings).toHaveLength(1);
  expect(copy.bookings[0]).toMatchObject({ kind: "journey", by: "bus", from: "Punta Arenas", to: "Puerto Natales", operator: "Bus-Sur", travellers: [ana.account] });
  await chooseDay(ana.page, "2026-12-09");
  await expect(ana.page.locator('[data-date="2026-12-09"] [data-booking]')).toBeVisible();
  await expect(ana.page.locator('[data-date="2026-12-09"] [data-firm]')).toHaveCount(0);
  await ana.context.close();
});

test("WEB:SCREENS-F36, PLN-F22 — a firm item on the calendar is made a booking, which takes its place in one change", async ({ browser }) => {
  const ana = await traveller(browser, "Ana", "computer");
  const sam = await traveller(browser, "Sam", "phone");
  const kim = await traveller(browser, "Kim", "phone");
  const trip = await createTrip(ana.page, "Patagonia", "2026-12-01", "2026-12-20", ["CL"]);
  await join(ana, sam, trip, "edit", "view");
  await join(ana, kim, trip, "edit", "edit");
  await send(ana.page, trip, "pages", pageChange({ op: "add", id: "paine", title: "Torres del Paine", at: { parent: "country-cl" } }));
  await send(ana.page, trip, "calendar", calendarChange({ op: "add-firm", item: { id: "museum", revision: 0, title: "Museo Regional", when: { kind: "part", zone: PUNTA_ARENAS, date: "2026-12-04", part: "afternoon" }, page: "paine" } as never }));
  await send(ana.page, trip, "calendar", calendarChange({ op: "add-firm", item: { id: "tour", revision: 0, title: "Torres del Paine full day", when: exact(PUNTA_ARENAS, "2026-12-10", "07:30"), address: "Hotel Las Torres" } as never }));
  await catchUp(ana.page);

  // Ana makes the museum visit an activity: the form is filled in from it, and says what saving does.
  await screen(ana.page, `/trips/${trip}/calendar`, "calendar");
  await ana.page.locator('[data-firm="museum"] [data-action="edit-firm"]').click();
  await ana.page.locator('[data-action="make-booking"]').click();
  const form = ana.page.locator('[data-screen="booking-form"]');
  await expect(form).toHaveAttribute("data-kind", "activity");
  await expect(ana.page.locator('[data-notice="booked"]')).toContainText("Museo Regional leaves the calendar");
  await expect(form.locator('select[name="kind"] option')).toHaveText(["Activity", "Stay"]);
  await expect(form.locator('input[name="title"]')).toHaveValue("Museo Regional");
  await expect(form.locator('select[name="starts-kind"]')).toHaveValue("part");
  await expect(form.locator('select[name="page"]')).toHaveValue("paine");
  await expect(form.locator('input[name="traveller"]:checked')).toHaveCount(1);
  await form.locator('[data-action="save-booking"]').click();
  await expect(ana.page.locator('[data-screen="calendar"]')).toBeVisible();
  await expect(ana.page.locator('[data-date="2026-12-04"] [data-booking]')).toContainText("Museo Regional");
  await expect(ana.page.locator('[data-firm="museum"]')).toHaveCount(0);

  // A booking naming a traveller removed while the form was open is refused, with the reason, and
  // the item stays.
  await ana.page.locator('[data-firm="tour"] [data-action="edit-firm"]').click();
  await ana.page.locator('[data-action="make-booking"]').click();
  await form.locator(`input[name="traveller"][value="${kim.account}"]`).check();
  await ana.page.evaluate(({ trip, kim }) => (window as unknown as { itineroStore: { remove(t: string, a: string): Promise<unknown> } }).itineroStore.remove(trip, kim), { trip, kim: kim.account });
  await form.locator('[data-action="save-booking"]').click();
  await expect(form.locator(".refused")).toContainText("only travellers on the trip");
  expect((await held(ana.page, trip)).calendar!.firm.map((f) => f.id)).toEqual(["tour"]);

  // Saved from an older version of the item: the item as it now stands is shown, and the next save
  // goes through.
  await ana.page.goto(at(`/trips/${trip}/bookings/new?firm=tour`));
  await expect(form.locator('input[name="title"]')).toHaveValue("Torres del Paine full day");
  await send(ana.page, trip, "calendar", calendarChange({ op: "change-firm", base: 1, item: { id: "tour", revision: 1, title: "Torres del Paine, the W", when: exact(PUNTA_ARENAS, "2026-12-10", "07:30") } as never }));
  await form.locator('[data-action="save-booking"]').click();
  await expect(form.locator("[data-theirs]")).toContainText("Torres del Paine, the W");
  await form.locator('input[name="title"]').fill("Torres del Paine, the W");
  await form.locator('[data-action="save-booking"]').click();
  await expect(ana.page.locator('[data-screen="calendar"]')).toBeVisible();
  const copy = await held(ana.page, trip);
  expect(copy.calendar!.firm).toEqual([]);
  expect(copy.bookings.map((b) => (b.kind === "activity" ? b.title : b.kind)).sort()).toEqual(["Museo Regional", "Torres del Paine, the W"]);

  // Sam, who may only view the calendar, is offered no way, and a form he reaches is refused.
  await send(ana.page, trip, "calendar", calendarChange({ op: "add-firm", item: { id: "boat", revision: 0, title: "Boat to Grey Glacier", when: { kind: "day", date: "2026-12-11" } } as never }));
  await catchUp(sam.page);
  await screen(sam.page, `/trips/${trip}/calendar`, "calendar");
  await chooseDay(sam.page, "2026-12-11");
  await expect(sam.page.locator('[data-firm="boat"]')).toBeVisible();
  await expect(sam.page.locator('[data-action="edit-firm"], [data-action="make-booking"]')).toHaveCount(0);
  await screen(sam.page, `/trips/${trip}/bookings/new?firm=boat`, "booking-form");
  await sam.page.locator('input[name="starts-zone"]').fill(PUNTA_ARENAS);
  await sam.page.locator('[data-action="save-booking"]').click();
  await expect(sam.page.locator('[data-screen="booking-form"] .refused')).toBeVisible();
  await catchUp(sam.page);
  expect((await held(sam.page, trip)).calendar!.firm.map((f) => f.id)).toEqual(["boat"]);
  for (const t of [ana, sam, kim]) await t.context.close();
});

/** The contrast of two colours as the browser computes them, from 1 to 21 (WCAG 2.2). */
function contrast(a: string, b: string): number {
  const light = (colour: string) => {
    const [r, g, b] = colour.match(/[\d.]+/g)!.slice(0, 3).map((part) => Number(part) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
  };
  const [high, low] = [light(a), light(b)].sort((x, y) => y - x);
  return (high! + 0.05) / (low! + 0.05);
}

for (const scheme of ["light", "dark"] as const) {
  test(`WEB:SCREENS-F20 — a time field shows its clock, and every field its edge and its focus, clearly, in ${scheme}`, async ({ browser }, info) => {
    const ana = await traveller(browser, "Ana", "phone", { colorScheme: scheme });
    const trip = await createTrip(ana.page, "Patagonia", "2026-12-01", "2026-12-20", ["CL"]);
    await screen(ana.page, `/trips/${trip}/calendar`, "calendar");
    await chooseDay(ana.page, "2026-12-04");
    await ana.page.locator('[data-date="2026-12-04"] [data-action="add-to-day"]').click();
    await ana.page.locator('[data-action="add-firm"]').click();
    const form = ana.page.locator('[data-form="firm"]');
    await form.locator('select[name="when-kind"]').selectOption("window");
    await form.locator('input[name="title"]').fill("Hike to the towers");

    const looks = (name: string) =>
      form.locator(`input[name="${name}"]`).evaluate((input) => {
        const field = getComputedStyle(input);
        const clock = input.parentElement!.classList.contains("clock-input") ? getComputedStyle(input.parentElement!, "::after") : undefined;
        const box = input.getBoundingClientRect();
        return {
          surface: getComputedStyle(input.closest(".dialog, .sheet, .screen") ?? document.body).backgroundColor,
          background: field.backgroundColor,
          edge: field.boxShadow,
          outline: `${field.outlineStyle} ${field.outlineColor}`,
          clock: clock && { drawn: clock.content !== "none", colour: clock.backgroundColor, mask: clock.maskImage || clock.getPropertyValue("-webkit-mask-image"), width: clock.width, right: box.right },
        };
      });

    // Each clock time's field draws a clock, which stands out from the field by at least 3:1.
    // Firefox keeps its own clock, which no style reaches, and draws none.
    for (const name of ["when-time", "when-end-time"]) {
      const seen = await looks(name);
      expect(seen.clock, name).toBeDefined();
      if (engine === "firefox") {
        expect(seen.clock!.drawn).toBe(false);
        continue;
      }
      expect(seen.clock!.drawn).toBe(true);
      expect(seen.clock!.mask).toContain("svg");
      expect(seen.clock!.width).toBe("20px");
      expect(contrast(seen.clock!.colour, seen.background)).toBeGreaterThanOrEqual(3);
    }

    // Every field's edge stands out from the field and from what it is drawn on, and its focus shows.
    for (const name of ["title", "when-date", "when-time", "when-zone"]) {
      const seen = await looks(name);
      expect(contrast(seen.edge, seen.background), name).toBeGreaterThanOrEqual(3);
      expect(contrast(seen.edge, seen.surface), name).toBeGreaterThanOrEqual(3);
      await form.locator(`input[name="${name}"]`).focus();
      const focused = await looks(name);
      expect(focused.outline.startsWith("solid"), name).toBe(true);
      expect(contrast(focused.outline, seen.background), name).toBeGreaterThanOrEqual(3);
    }

    await form.locator('input[name="when-time"]').fill("09:00");
    await form.screenshot({ path: info.outputPath(`firm-form-${scheme}.png`) });
  });
}

test("WEB:SCREENS-F6, WEB:SCREENS-F8, ACC-F9 — an admin manages the members and their access, every traveller sees who is on the trip, a move asks first, and removing a traveller asks first", async ({ browser }) => {
  const ana = await traveller(browser, "Ana", "computer");
  const sam = await traveller(browser, "Sam", "phone");
  const kim = await traveller(browser, "Kim", "phone");
  const trip = await createTrip(ana.page, "Patagonia", "2026-12-01", "2026-12-20", ["CL"]);
  await join(ana, sam, trip);
  await join(ana, kim, trip);
  await send(ana.page, trip, "pages", pageChange({ op: "add", id: "santiago", title: "Santiago", at: { parent: "country-cl" } }));
  await send(ana.page, trip, "pages", pageChange({ op: "add", id: "hidden", title: "Surprise", at: {} }));
  await send(ana.page, trip, "pages", pageChange({ op: "add", id: "notes", title: "Notes", at: { parent: "hidden" } }));

  // A traveller who is not an admin sees every member, with the admin marked, and no way to change anyone's access.
  await catchUp(sam.page);
  await screen(sam.page, `/trips/${trip}/members`, "members");
  for (const t of [ana, sam, kim]) await expect(sam.page.locator(`[data-member="${t.account}"]`)).toBeVisible();
  await expect(sam.page.locator(".row", { has: sam.page.locator(`[data-member="${ana.account}"]`) })).toContainText("Creator");
  await expect(sam.page.locator('[data-screen="members"] a.row-link, [data-screen="members"] [data-action]:not([data-action="trip-menu"]), [data-form="invite"]')).toHaveCount(0);
  await sam.page.goto(at(`/trips/${trip}/members/${kim.account}`));
  await expect(sam.page.locator('[data-screen="member"] .title')).toHaveText("Member not available");

  // The admin invites an address with view access and no calendar, and the invitation is listed.
  await screen(ana.page, `/trips/${trip}/members`, "members");
  const form = ana.page.locator('[data-form="invite"]');
  await form.locator('input[name="email"]').fill("lee@example.com");
  await form.locator('[data-choice="invite-trip"] [data-value="view"]').click();
  await form.locator('[data-choice="invite-calendar"] [data-value="none"]').click();
  await form.locator('[data-action="invite"]').click();
  const invitation = ana.page.locator('[data-invitation="lee@example.com"]');
  await expect(invitation).toContainText("Can view");
  await expect(invitation).toContainText("calendar: no access");
  await invitation.locator('[data-action="withdraw-invitation"]').click();
  await expect(ana.page.getByRole("alertdialog")).toContainText("lee@example.com");
  await ana.page.locator('[data-dialog="confirm"]').click();
  await expect(invitation).toHaveCount(0);

  // The admin gives Sam no access to the page Santiago, and it is accepted.
  await ana.page.locator(`a:has([data-member="${sam.account}"])`).click();
  await expect(ana.page.locator('[data-screen="member"] .title')).toHaveText("Sam");
  await noSidewaysScroll(ana.page);
  await ana.page.locator('select[name="page-santiago"]').selectOption("none");
  await expect(ana.page.locator('select[name="page-santiago"]')).toHaveValue("none");
  await expect(ana.page.locator('[data-screen="member"] .refused')).toHaveCount(0);
  await catchUp(sam.page);
  await screen(sam.page, `/trips/${trip}/pages/santiago`, "page");
  await expect(sam.page.locator(".title")).toHaveText("Page not available");

  // A page beneath one hidden from Sam cannot be opened to him first: the screen names the page above.
  await ana.page.locator('select[name="page-hidden"]').selectOption("none");
  await expect(ana.page.locator('select[name="page-hidden"]')).toHaveValue("none");
  // Notes takes its level from Surprise once the trip holds the change, not just once the list shows it.
  await expect(ana.page.locator('select[name="page-notes"] option[value=""]')).toHaveText("As above (no access)");
  await ana.page.locator('select[name="page-notes"]').selectOption("view");
  await expect(ana.page.locator('[data-screen="member"] .refused')).toContainText('Give them access to "Surprise" first');

  // Kim moves Notes, which Sam cannot see, under Chile, which he can: the screen says one more
  // traveller will see it, and asks first.
  await catchUp(kim.page);
  await screen(kim.page, `/trips/${trip}/pages`, "pages");
  await kim.page.getByRole("button", { name: "Open Surprise" }).click();
  await drag(kim.page, kim.page.locator('[data-action="move-page"][data-page="notes"]'), kim.page.locator('.tree-row[data-drop="country-cl"]'));
  await expect(kim.page.getByRole("alertdialog")).toContainText("1 more traveller will see this page");
  await kim.page.locator('[data-dialog="cancel"]').click();
  expect((await held(kim.page, trip)).pages.pages.find((p) => p.id === "notes")!.parent).toBe("hidden");
  await drag(kim.page, kim.page.locator('[data-action="move-page"][data-page="notes"]'), kim.page.locator('.tree-row[data-drop="country-cl"]'));
  await kim.page.locator('[data-dialog="confirm"]').click();
  await expect.poll(async () => (await held(kim.page, trip)).pages.pages.find((p) => p.id === "notes")!.parent).toBe("country-cl");

  // A move that lets no one more see a page is made at once.
  await drag(kim.page, kim.page.locator('[data-action="move-page"][data-page="notes"]'), kim.page.locator('.tree-row[data-drop="hidden"]'));
  await expect.poll(async () => (await held(kim.page, trip)).pages.pages.find((p) => p.id === "notes")!.parent).toBe("hidden");
  await expect(kim.page.getByRole("alertdialog")).toHaveCount(0);

  // The admin makes Sam an admin, and Sam then sees each member's access.
  await ana.page.locator('[data-action="make-admin"]').click();
  await expect(ana.page.locator('[data-action="make-admin"]')).toHaveCount(0);
  await expect(ana.page.locator('[data-screen="member"] .lead')).toContainText("Admin");
  await catchUp(sam.page);
  await screen(sam.page, `/trips/${trip}/members`, "members");
  await expect(sam.page.locator(`a:has([data-member="${kim.account}"])`)).toBeVisible();

  // Removing a traveller asks first; declining keeps them, and confirming removes them.
  await screen(ana.page, `/trips/${trip}/members/${kim.account}`, "member");
  await ana.page.locator('[data-action="remove-member"]').click();
  await expect(ana.page.getByRole("alertdialog")).toContainText("Kim will be removed from the trip");
  await expect(ana.page.locator('[data-dialog="cancel"]')).toBeFocused();
  await ana.page.locator('[data-dialog="cancel"]').click();
  await screen(ana.page, `/trips/${trip}/members`, "members");
  await expect(ana.page.locator(`[data-member="${kim.account}"]`)).toBeVisible();
  await screen(ana.page, `/trips/${trip}/members/${kim.account}`, "member");
  await ana.page.locator('[data-action="remove-member"]').click();
  await ana.page.locator('[data-dialog="confirm"]').click();
  await expect(ana.page.locator('[data-screen="members"]')).toBeVisible();
  await expect(ana.page.locator(`[data-member="${kim.account}"]`)).toHaveCount(0);
  for (const t of [ana, sam, kim]) await t.context.close();
});

test("PLN-F13 — an admin reads a deleted page online, and restores it", async ({ browser }) => {
  const ana = await traveller(browser, "Ana", "computer");
  const trip = await createTrip(ana.page, "Patagonia", "2026-12-01", "2026-12-20", ["CL"]);
  await send(ana.page, trip, "pages", pageChange({ op: "add", id: "santiago", title: "Santiago", text: "Cerro San Cristóbal at sunset.", at: { parent: "country-cl" } }));
  await send(ana.page, trip, "pages", pageChange({ op: "bury", id: "santiago" }));
  await screen(ana.page, `/trips/${trip}/graveyard`, "graveyard");
  await ana.page.getByRole("button", { name: /Santiago/ }).click();
  await expect(ana.page.locator('[data-buried="santiago"]')).toContainText("Cerro San Cristóbal at sunset.");
  await ana.page.locator('[data-buried="santiago"]').getByRole("button", { name: "Restore" }).click();
  await expect(ana.page.locator('[data-screen="page"] .title')).toHaveText("Santiago");
  await screen(ana.page, `/trips/${trip}/graveyard`, "graveyard");
  await expect(ana.page.getByText("No deleted pages.")).toBeVisible();
  await ana.context.close();
});

/** Every screen of a trip, by its address and the name it draws. */
/** Sam's trip for the sheet: Chile's page, Sam's bookings and days, and Kim, who sees neither (WEB:SCREENS-F23). */
async function sheetTrip(browser: Browser): Promise<{ ana: Traveller; sam: Traveller; kim: Traveller; trip: string }> {
  const ana = await traveller(browser, "Ana", "computer");
  const sam = await traveller(browser, "Sam", "phone");
  const kim = await traveller(browser, "Kim", "phone");
  const trip = await createTrip(ana.page, "Patagonia", "2026-12-01", "2026-12-20", ["CL"]);
  await join(ana, sam, trip, "edit", "view");
  await join(ana, kim, trip, "edit", "none");
  await send(ana.page, trip, "grants", JSON.stringify({ op: "page", page: "country-cl", level: "none", traveller: kim.account }));
  await send(ana.page, trip, "pages", pageChange({ op: "write", id: "country-cl", base: 1, text: "## Things to Do\n\nMuseo de la Memoria.\n\n## Emergency Info\n\nEmbassy: +56 2 2370 4100\n\n## Nightlife\n\nBellavista." }));
  await send(sam.page, trip, "calendar", calendarChange({ op: "traveller-dates", traveller: sam.account, dates: { first: "2026-12-06", last: "2026-12-13" } }));
  await send(ana.page, trip, "calendar", calendarChange({ op: "pencil", stretch: { id: "natales", place: { country: "CL", name: "Puerto Natales" }, first: "2026-12-06", last: "2026-12-13" } }));
  await send(ana.page, trip, "calendar", calendarChange({ op: "add-firm", item: { id: "hike", revision: 0, title: "Hike to the towers", when: exact(PUNTA_ARENAS, "2026-12-10", "07:00"), address: "Hotel Las Torres, Torres del Paine" } as never }));
  const add = (fields: Record<string, unknown>) => send(ana.page, trip, "bookings", bookingChange({ op: "add", booking: booking(fields) }));
  await add({ id: "tour", travellers: [sam.account], kind: "activity", sort: "tour", title: "Penguin colony tour", starts: exact(PUNTA_ARENAS, "2026-12-07", "08:00") });
  await add({ id: "stay", travellers: [sam.account], details: { reference: "K7Q2ZP", provider: "Booking.com", notes: "Ring twice on arrival." }, kind: "stay", name: "Hostal Lady Florence", address: "Dr. Ibáñez 315, Puerto Natales", checkIn: { kind: "date", zone: PUNTA_ARENAS, date: "2026-12-06" }, checkOut: { kind: "date", zone: PUNTA_ARENAS, date: "2026-12-09" } });
  await add({ id: "flight", travellers: [ana.account, sam.account], kind: "flight", seats: [{ traveller: sam.account, leg: 0, seat: "14C" }, { traveller: ana.account, leg: 0, seat: "14D" }], legs: [{ flight: "LA 98", from: { code: "PUQ", name: "Punta Arenas" }, to: { code: "SCL", name: "Santiago" }, leaves: exact(PUNTA_ARENAS, "2026-12-11", "12:10"), arrives: exact(SANTIAGO, "2026-12-11", "15:35") }] });
  await add({ id: "train", travellers: [ana.account], kind: "journey", by: "train", from: "Santiago", to: "Valparaíso", leaves: exact(SANTIAGO, "2026-12-12", "09:00") });
  for (const t of [sam, kim]) await catchUp(t.page);
  return { ana, sam, kim, trip };
}

test("WEB:SCREENS-F23 — a traveller's sheet holds their bookings, their days, each country's Emergency Info and the trip's members, from what they may see", async ({ browser }) => {
  const { ana, sam, kim, trip } = await sheetTrip(browser);

  // On 8 December, Sam opens their sheet from the trip's menu.
  await clock(sam.page, "2026-12-08T12:00:00");
  await screen(sam.page, `/trips/${trip}`, "home");
  await sam.page.locator('[data-action="trip-menu"]').click();
  await sam.page.locator('[data-menu="sheet"]').click();
  await expect(sam.page.locator('[data-screen="sheet"]')).toBeVisible();
  await noSidewaysScroll(sam.page);
  await expect(sam.page.locator("[data-sheet-trip]")).toHaveText("Patagonia");
  await expect(sam.page.locator("[data-sheet-traveller]")).toHaveText("Sam");
  await expect(sam.page.locator("[data-sheet-dates]")).toHaveText("6 – 13 Dec 2026");

  // Its bookings: the stay, with its reference, and the flight, with Sam's seat alone. The tour is
  // over, and the train is Ana's.
  const bookings = sam.page.locator('[data-sheet-part="bookings"]');
  await expect(bookings.locator("[data-sheet-booking]")).toHaveCount(2);
  await expect(bookings.locator('[data-sheet-booking="stay"]')).toContainText("K7Q2ZP");
  await expect(bookings.locator('[data-sheet-booking="stay"]')).toContainText("Dr. Ibáñez 315, Puerto Natales");
  await expect(bookings.locator('[data-sheet-booking="stay"]')).not.toContainText("Ring twice");
  await expect(bookings.locator('[data-sheet-booking="flight"] [data-seat]')).toHaveText("14C");
  await expect(bookings.locator('[data-sheet-booking="flight"]')).not.toContainText("14D");
  await expect(bookings).not.toContainText("Penguin colony tour");
  await expect(bookings).not.toContainText("Valparaíso");

  // Its days: 8 to 13 December, Chile on each, and the hike on 10 December with its address.
  const days = sam.page.locator("[data-sheet-day]");
  expect(await days.evaluateAll((els) => els.map((el) => el.getAttribute("data-sheet-day")))).toEqual(["2026-12-08", "2026-12-09", "2026-12-10", "2026-12-11", "2026-12-12", "2026-12-13"]);
  for (const day of await days.all()) await expect(day.locator(".sheet-countries")).toContainText("Chile");
  await expect(sam.page.locator('[data-sheet-day="2026-12-10"] [data-sheet-firm="hike"]')).toContainText("Hike to the towers");
  await expect(sam.page.locator('[data-sheet-day="2026-12-10"] [data-address]')).toHaveText("Hotel Las Torres, Torres del Paine");

  // Chile's Emergency Info, and not its other headings' text.
  const chile = sam.page.locator('[data-sheet-emergency="CL"]');
  await expect(chile).toContainText("Embassy: +56 2 2370 4100");
  await expect(chile).not.toContainText("Museo");
  await expect(chile).not.toContainText("Bellavista");

  // Every member, with the creator marked, and lines to write numbers on.
  const members = sam.page.locator("[data-sheet-member]");
  await expect(members).toHaveCount(3);
  await expect(sam.page.locator(`[data-sheet-member="${ana.account}"]`)).toHaveText("Ana (creator)");
  await expect(sam.page.locator('[data-sheet-part="numbers"] .sheet-write')).toHaveCount(6);
  await expect(sam.page.locator('[data-sheet-part="numbers"]')).toContainText("Someone at home");

  // Kim, with no access to the calendar or to Chile, has no days and no Emergency Info for Chile.
  await clock(kim.page, "2026-12-08T12:00:00");
  await screen(kim.page, `/trips/${trip}/sheet`, "sheet");
  await expect(kim.page.locator('[data-sheet-part="days"]')).toHaveCount(0);
  await expect(kim.page.locator("[data-sheet-day]")).toHaveCount(0);
  await expect(kim.page.locator('[data-sheet-emergency="CL"]')).toHaveCount(0);
  await expect(kim.page.locator('[data-screen="sheet"]')).not.toContainText("Embassy");
  await expect(kim.page.locator("[data-sheet-member]")).toHaveCount(3);
  for (const t of [ana, sam, kim]) await t.context.close();
});

test("WEB:SCREENS-F24 — the sheet prints with nothing of the screen around it, with or without a connection", async ({ browser }) => {
  const { ana, sam, kim, trip } = await sheetTrip(browser);
  await send(ana.page, trip, "pages", pageChange({ op: "write", id: "country-cl", base: 2, text: "## Emergency Info\n\nEmbassy: +56 2 2370 4100, [the embassy's page](https://www.gov.uk/world/chile), and [Santiago](#page:santiago).\n" }));
  await catchUp(sam.page);

  // Offline, the sheet opens from the device's copy, saying when it was brought up to date.
  await clock(sam.page, "2026-12-08T12:00:00");
  await screen(sam.page, `/trips/${trip}`, "home");
  await sam.context.setOffline(true);
  await screen(sam.page, `/trips/${trip}/sheet`, "sheet");
  await expect(sam.page.locator("[data-sheet-caught-up]")).toContainText(/brought up to date/);
  await expect(sam.page.locator('[data-sheet-booking="stay"]')).toContainText("K7Q2ZP");
  await expect(sam.page.locator('[data-action="print-sheet"]')).toBeVisible();

  // Printed, it holds the sheet alone: no bar, no menu, no offline line and no button.
  await sam.page.emulateMedia({ media: "print" });
  for (const hidden of [".trip-bar", '[data-action="trip-menu"]', "[data-offline]", '[data-action="print-sheet"]']) {
    await expect(sam.page.locator(hidden)).toBeHidden();
  }
  await expect(sam.page.locator("[data-sheet-trip]")).toBeVisible();

  // A link leaving the trip prints its address beside its text, and a link to a page its text alone.
  const link = sam.page.locator('[data-sheet-emergency="CL"] a');
  await expect(link).toHaveCount(1);
  // Chromium gives the content resolved, and WebKit and Firefox its parts, each quoted.
  const after = await link.evaluate((el) => getComputedStyle(el, "::after").content);
  expect(after.replace(/" "/g, "")).toBe('" (https://www.gov.uk/world/chile)"');
  await expect(sam.page.locator('[data-sheet-emergency="CL"]')).toContainText("Santiago");

  // Nothing printed is wider than the printable width of A4 or Letter, at the browser's own margins.
  for (const width of [700, 720]) {
    await sam.page.setViewportSize({ width, height: 1000 });
    await noSidewaysScroll(sam.page);
    const widest = await sam.page.evaluate(() => Math.max(...Array.from(document.querySelectorAll(".sheet *")).map((el) => el.getBoundingClientRect().right)));
    // Firefox lays out in fractions of a pixel, so the edge may fall a sliver past the window's.
    expect(widest).toBeLessThanOrEqual(width + 0.5);
  }
  await sam.context.setOffline(false);
  for (const t of [ana, sam, kim]) await t.context.close();
});

test("WEB:SCREENS-F25 — travel advice has a screen of its own, the same on every trip, reached from every menu and read with no connection", async ({ browser }) => {
  const ana = await traveller(browser, "Ana", "phone");
  const first = await createTrip(ana.page, "Patagonia", "2026-12-01", "2026-12-20", ["CL"]);
  const second = await createTrip(ana.page, "Japan", "2027-04-01", "2027-04-14", ["JP"]);
  const sections = ["Before you go", "At the border", "Packing", "Eating and drinking safely", "If your passport is lost"];

  // From the list of trips.
  await screen(ana.page, "/trips/new", "new-trip");
  await ana.page.locator('a[href="/"]').first().click();
  await expect(ana.page.locator('[data-screen="trips"]')).toBeVisible();
  await ana.page.locator('a[href="/advice"]').click();
  await expect(ana.page.locator('[data-screen="advice"] .title')).toHaveText("Travel advice");
  await expect(ana.page.locator('[data-screen="advice"] h2')).toHaveText(sections);
  await noSidewaysScroll(ana.page);

  // From each trip's menu, the same advice.
  for (const trip of [first, second]) {
    await screen(ana.page, `/trips/${trip}`, "home");
    await ana.page.locator('[data-action="trip-menu"]').click();
    await ana.page.locator('[data-menu="advice"]').click();
    await expect(ana.page.locator('[data-screen="advice"] h2')).toHaveText(sections);
  }

  // Every link leaves Itinero in a new tab, with no referrer.
  const links = ana.page.locator('[data-screen="advice"] a[href^="https:"]');
  expect(await links.count()).toBeGreaterThan(0);
  for (const link of await links.all()) {
    await expect(link).toHaveAttribute("target", "_blank");
    await expect(link).toHaveAttribute("rel", "noopener noreferrer");
  }

  // With no connection, after closing Itinero, the advice still opens whole.
  await ana.context.setOffline(true);
  await ana.page.close();
  const page = await ana.context.newPage();
  await screen(page, "/advice", "advice");
  await expect(page.locator('[data-screen="advice"] h2')).toHaveText(sections);
  await expect(page.locator('[data-screen="advice"]')).toContainText("+1-613-996-8885");
  await ana.context.close();
});

const TRIP_SCREENS = (trip: string, account: string): [string, string][] => [
  [`/trips/${trip}`, "home"],
  [`/trips/${trip}/calendar`, "calendar"],
  [`/trips/${trip}/bookings`, "bookings"],
  [`/trips/${trip}/bookings/tour`, "booking"],
  [`/trips/${trip}/pages`, "pages"],
  [`/trips/${trip}/pages/country-cl`, "page"],
  [`/trips/${trip}/search`, "search"],
  [`/trips/${trip}/graveyard`, "graveyard"],
  [`/trips/${trip}/members`, "members"],
  [`/trips/${trip}/members/${account}`, "member"],
  [`/trips/${trip}/sheet`, "sheet"],
];

test("WEB:SCREENS-F1, WEB:SHELL-F1 — every screen fits a phone, and offline each says so and offers no change", async ({ browser }) => {
  const ana = await traveller(browser, "Ana", "phone");
  const trip = await createTrip(ana.page, "Patagonia with a long name that has to wrap on a phone", "2026-12-01", "2026-12-20", ["CL"]);
  await send(ana.page, trip, "bookings", bookingChange({ op: "add", booking: booking({ id: "tour", travellers: [ana.account], details: { reference: "AVERYLONGREFERENCE1234567890" }, kind: "activity", sort: "tour", title: "Torres del Paine full day, with lunch, and a boat across Lago Grey", starts: exact(PUNTA_ARENAS, "2026-12-09", "07:30") }) }));
  await send(ana.page, trip, "pages", pageChange({ op: "write", id: "country-cl", base: 1, text: "| A very wide table | with | many | columns | to | scroll | across |\n|---|---|---|---|---|---|---|\n| 1 | 2 | 3 | 4 | 5 | 6 | 7 |\n\nhttps://example.com/a/very/long/address/that/goes/on/and/on/and/on" }));
  await send(ana.page, trip, "calendar", calendarChange({ op: "pencil", stretch: { id: "chile", place: { country: "CL", name: "A place with a very long name indeed, to wrap" }, first: "2026-12-01", last: "2026-12-10" } }));
  // Opened at `/`, Itinero opens the trip last opened, so the list of trips is reached by its link.
  await screen(ana.page, "/trips/new", "new-trip");
  await ana.page.locator('a[href="/"]').first().click();
  await expect(ana.page.locator('[data-screen="trips"]')).toBeVisible();
  await noSidewaysScroll(ana.page);
  const all = [...TRIP_SCREENS(trip, ana.account), ["/trips/new", "new-trip"], ["/settings", "settings"], ["/advice", "advice"], [`/trips/${trip}/bookings/new`, "booking-kind"], [`/trips/${trip}/pages/country-cl/edit`, "page-editor"]] as [string, string][];
  for (const [path, name] of all) {
    await screen(ana.page, path, name);
    await noSidewaysScroll(ana.page);
  }

  // Offline, after closing Itinero: every screen of the trip opens, says it is offline and when it
  // was brought up to date, and offers no change.
  await ana.context.setOffline(true);
  await ana.page.close();
  const page = await ana.context.newPage();
  for (const [path, name] of TRIP_SCREENS(trip, ana.account)) {
    await screen(page, path, name);
    await expect(page.locator("[data-offline]")).toContainText(/Offline · brought up to date today at \d\d:\d\d/);
    await expect(page.locator('[data-action]:not([data-action="trip-menu"]):not([data-action="find-country"]):not([data-action="copy-reference"]):not([data-action="print-sheet"])')).toHaveCount(0);
    await expect(page.locator('button[type="submit"]:enabled')).toHaveCount(0);
    await expect(page.getByText("Change dates")).toHaveCount(0);
  }
  await ana.context.close();
});

test("WEB-NFR1 — Itinero opens at the trip last opened, also with no connection, and its link opens the list of trips", async ({ browser }) => {
  const ana = await traveller(browser, "Ana", "phone");
  const patagonia = await createTrip(ana.page, "Patagonia", "2026-12-01", "2026-12-20", ["CL"]);
  const lisbon = await createTrip(ana.page, "Lisbon", "2027-03-01", "2027-03-05", ["PT"]);
  await screen(ana.page, "/", "trips");
  await screen(ana.page, `/trips/${patagonia}`, "home");
  await screen(ana.page, `/trips/${lisbon}/bookings`, "bookings");
  await ana.page.waitForFunction(
    async (trip) => (await (window as unknown as { itineroStore: { open(): Promise<{ last?: string }> } }).itineroStore.open()).last === trip,
    lisbon,
  );

  await ana.context.setOffline(true);
  await ana.page.close();
  // Every screen the new window draws is recorded, to show it draws no list before the home page
  // (spec/web/screens.md §4.2). The home page may draw again as the shell's state settles.
  await ana.context.addInitScript(() => {
    const drawn: string[] = [];
    (window as unknown as { itineroDrawn: string[] }).itineroDrawn = drawn;
    new MutationObserver(() => {
      const showing = document.querySelector("[data-screen]")?.getAttribute("data-screen");
      if (showing && drawn.at(-1) !== showing) drawn.push(showing);
    }).observe(document, { subtree: true, childList: true });
  });
  const page = await ana.context.newPage();
  await screen(page, "/", "home");
  expect(new URL(page.url()).pathname).toBe(`/trips/${lisbon}`);
  await expect(page.locator("h1")).toContainText("Lisbon");
  expect(await page.evaluate(() => (window as unknown as { itineroDrawn: string[] }).itineroDrawn)).toEqual(["home"]);

  await page.locator('[data-action="trip-menu"]').click();
  await page.getByRole("menuitem", { name: "All trips" }).click();
  await expect(page.locator('[data-screen="trips"]')).toBeVisible();
  await ana.context.close();
});

test("WEB:SHELL-F5 — while a new version is required, every trip opens, no screen offers a change, and the new version brings each up to date", async ({ browser }) => {
  const ana = await traveller(browser, "Ana", "computer");
  const sam = await traveller(browser, "Sam", "computer");
  const trip = await createTrip(ana.page, "Patagonia", "2026-12-01", "2026-12-20", ["CL"]);
  const other = await createTrip(ana.page, "Lisbon", "2027-03-01", "2027-03-05", ["PT"]);
  await join(ana, sam, trip);
  await expect(ana.page.locator('[data-shell="ready-offline"], [data-screen]').first()).toBeVisible();

  // Meanwhile Sam renames Chile. Then a version is deployed whose online side answers nothing older.
  await send(sam.page, trip, "pages", pageChange({ op: "rename", id: "country-cl", title: "Chile, renamed meanwhile" }));
  await online.publish(versionDir("three"), { OLDEST_API: "3" });
  await catchUp(ana.page);
  await expect(ana.page.locator('[data-shell="update-required"]')).toBeVisible();
  for (const id of [trip, other]) {
    for (const [path, name] of TRIP_SCREENS(id, ana.account).filter(([, n]) => n !== "booking")) {
      await ana.page.evaluate((path) => {
        history.pushState(null, "", path);
        dispatchEvent(new PopStateEvent("popstate"));
      }, path);
      await expect(ana.page.locator(`[data-screen="${name}"]`)).toBeVisible();
      await expect(ana.page.locator('[data-shell="update-required"]')).toBeVisible();
      await expect(ana.page.locator('[data-action]:not([data-action="trip-menu"]):not([data-action="find-country"]):not([data-action="print-sheet"])')).toHaveCount(0);
    }
  }
  // The trip was caught up before the deploy, so the rename has not reached it.
  await expect(ana.page.getByText("Chile, renamed meanwhile")).toHaveCount(0);

  // Starting the new version brings the trip up to date.
  await expect(ana.page.getByRole("button", { name: "Update now" })).toBeVisible({ timeout: 30_000 });
  await Promise.all([ana.page.waitForEvent("load"), ana.page.getByRole("button", { name: "Update now" }).click()]);
  await expect(ana.page.locator('[data-shell="update-required"]')).toHaveCount(0);
  await screen(ana.page, `/trips/${trip}/pages`, "pages");
  await expect(ana.page.getByText("Chile, renamed meanwhile")).toBeVisible({ timeout: 10_000 });
  await online.publish(versionDir("one"), { OLDEST_API: "2" });
  for (const t of [ana, sam]) await t.context.close();
});
