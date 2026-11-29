// The traveller's sheet of a trip, to print for when a phone is lost: their bookings not yet over,
// their days, each country's Emergency Info, the trip's members, and lines for the numbers Itinero
// does not hold (docs/spec/web/screens.md §4.11, WEB:SCREENS-F23, WEB:SCREENS-F24, ADR-0027).

import { Fragment, type ComponentChildren } from "preact";
import { useLayoutEffect, useMemo, useRef } from "preact/hooks";
import { journeyDuration, label, nights, notOver, order, type Booking } from "@itinero/bookings";
import { countries, travelDuration, type FirmItem, type Place } from "@itinero/itinerary";
import { forPhone, linkTarget, tree, type Branch, type Page } from "@itinero/pages";
import { format, formatDuration, type TextStyle } from "@itinero/trip-time";
import type { Copy } from "../store/index.ts";
import { calendarDays } from "./calendar-days.ts";
import { localToday, utcNow } from "./day.ts";
import { toHtml } from "./markdown.ts";
import { emergencyInfo, sheetDays } from "./sheet-parts.ts";
import { useNow, useStyle } from "./state.ts";
import { nameOf, TripMenu } from "./trip.tsx";
import { Button } from "./ui.tsx";
import { dateWords, datesWords, momentWords } from "./words.ts";

const COUNTRY_NAMES = new Map(countries().map((c) => [c.code, c.name]));
const placeName = (place: Place) => place.name ?? COUNTRY_NAMES.get(place.country) ?? place.country;

/** The trip's country pages the traveller may see, in the tree's order. */
function countryPages(copy: Copy): Page[] {
  const found: Page[] = [];
  const walk = (branches: readonly Branch[]) => {
    for (const branch of branches) {
      if (branch.page.country) found.push(branch.page);
      walk(branch.under);
    }
  };
  walk(tree(forPhone(copy.pages)));
  return found;
}

/** A line of the sheet: what it is, then its value. */
function Line({ name, children }: { name: string; children: ComponentChildren }) {
  return (
    <div class="sheet-line">
      <dt>{name}</dt>
      <dd>{children}</dd>
    </div>
  );
}

/** One booking, with its times, its place, its reference and the traveller's seats (§4.11). */
function SheetBooking({ copy, account, booking, style }: { copy: Copy; account: string; booking: Booking; style: TextStyle }) {
  const details = booking.details;
  return (
    <section class="sheet-item" data-sheet-booking={booking.id}>
      <h3>{label(booking)}</h3>
      <dl>
        {booking.kind === "flight"
          ? booking.legs.map((leg, i) => {
              const seat = booking.seats.find((s) => s.leg === i && s.traveller === account);
              return (
                <Fragment key={i}>
                  <Line name={`Leaves ${leg.from.code}`}>
                    {leg.flight}, {format(leg.leaves, style)}
                  </Line>
                  <Line name={`Arrives ${leg.to.code}`}>{format(leg.arrives, style)}</Line>
                  {seat ? (
                    <Line name="Seat">
                      <span data-seat>{seat.seat}</span>
                    </Line>
                  ) : null}
                </Fragment>
              );
            })
          : null}
        {booking.kind === "stay" ? (
          <>
            <Line name="Check in">{format(booking.checkIn, style)}</Line>
            <Line name="Check out">{format(booking.checkOut, style)}</Line>
            <Line name="Stay">{nights(booking) === 1 ? "1 night" : `${nights(booking)} nights`}</Line>
            {booking.address ? <Line name="Address">{booking.address}</Line> : null}
          </>
        ) : null}
        {booking.kind === "journey" ? (
          <>
            <Line name={`Leaves ${booking.from}`}>{format(booking.leaves, style)}</Line>
            {booking.arrives ? <Line name={`Arrives ${booking.to}`}>{format(booking.arrives, style)}</Line> : <Line name="To">{booking.to}</Line>}
            {journeyDuration(booking) ? <Line name="Takes">{formatDuration(journeyDuration(booking)!)}</Line> : null}
            {booking.operator ? <Line name="With">{booking.operator}</Line> : null}
            {booking.service ? <Line name="Service">{booking.service}</Line> : null}
            {booking.seat ? <Line name="Seat">{booking.seat}</Line> : null}
          </>
        ) : null}
        {booking.kind === "activity" ? (
          <>
            <Line name="Starts">{format(booking.starts, style)}</Line>
            {booking.ends ? <Line name="Ends">{format(booking.ends, style)}</Line> : null}
            {booking.where ? <Line name="Where">{booking.where}</Line> : null}
          </>
        ) : null}
        {details.reference ? (
          <Line name="Reference">
            <span class="reference" data-reference>
              {details.reference}
            </span>
          </Line>
        ) : null}
        {details.provider ? <Line name="Booked with">{details.provider}</Line> : null}
        <Line name="For">{booking.travellers.map((t) => nameOf(copy, t)).join(", ")}</Line>
      </dl>
    </section>
  );
}

/** A firm item on a day: its title, its time, its two ends where it is travel, and its address. */
function SheetFirm({ item, style }: { item: FirmItem; style: TextStyle }) {
  const took = travelDuration(item);
  return (
    <li data-sheet-firm={item.id}>
      <strong>{item.title}</strong>
      {" · "}
      {item.when.kind === "day" ? "All day" : format(item.when, style)}
      {item.travel ? ` · ${placeName(item.travel.from)} to ${placeName(item.travel.to)}` : ""}
      {item.travel?.arrive ? ` · arrives ${item.travel.arrive.kind === "day" ? dateWords(item.travel.arrive.date, style) : format(item.travel.arrive, style)}` : ""}
      {took ? ` · ${formatDuration(took)}` : ""}
      {item.address ? (
        <span class="sheet-address" data-address>
          {item.address}
        </span>
      ) : null}
    </li>
  );
}

/**
 * The text under a country page's Emergency Info, drawn as a page is (§4.6). A link to a page of the
 * trip is drawn as its text alone, and any other keeps its address, which prints beside it.
 */
function SheetText({ text }: { text: string }) {
  const host = useRef<HTMLDivElement>(null);
  const html = useMemo(() => toHtml(text), [text]);
  useLayoutEffect(() => {
    for (const link of Array.from(host.current?.querySelectorAll("a") ?? [])) {
      const href = link.getAttribute("href") ?? "";
      if (linkTarget(href) !== undefined || href === "" || href.startsWith("#")) {
        const span = document.createElement("span");
        span.textContent = link.textContent;
        link.replaceWith(span);
      } else {
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        link.referrerPolicy = "no-referrer";
      }
    }
  }, [html]);
  return <div class="prose" ref={host} dangerouslySetInnerHTML={{ __html: html }} />;
}

/** The traveller's sheet of the trip, to print (§4.11). */
export function Sheet({ copy, account }: { copy: Copy; account: string }) {
  const style = useStyle();
  const now = useNow();
  const today = localToday(now);
  const bookings = useMemo(
    () =>
      notOver(
        order(copy.bookings.filter((b) => b.travellers.includes(account))),
        utcNow(now),
      ),
    [copy.bookings, account, now],
  );
  const days = useMemo(() => (copy.calendar ? sheetDays(calendarDays(copy.calendar, copy.dates, []), today, copy.mine) : undefined), [copy.calendar, copy.dates, copy.mine, today]);
  const emergency = useMemo(() => countryPages(copy).map((page) => ({ page, text: emergencyInfo(page.text) })), [copy.pages]);
  const members = copy.members.filter((m) => !m.removed);

  return (
    <main class="screen sheet" data-screen="sheet">
      <header class="title-bar sheet-no-print">
        <div class="title-row">
          <p class="sheet-hint">A sheet of this trip for you, to print and keep apart from your phone.</p>
          <TripMenu id={copy.id} />
        </div>
        <Button onClick={() => print()} data-action="print-sheet">
          Print
        </Button>
      </header>

      <header class="sheet-head">
        <h1 class="title" data-sheet-trip>
          {copy.name}
        </h1>
        <p class="sheet-who">
          <span data-sheet-traveller>{nameOf(copy, account)}</span> · <span data-sheet-dates>{datesWords(copy.mine, style)}</span>
        </p>
        <p class="sheet-caught-up" data-sheet-caught-up>
          From this device's copy, brought up to date {momentWords(copy.caughtUp, style, now.getTime())}
        </p>
      </header>

      <section class="sheet-part" data-sheet-part="bookings">
        <h2>Bookings</h2>
        {bookings.length ? bookings.map((b) => <SheetBooking key={b.id} copy={copy} account={account} booking={b} style={style} />) : <p>No bookings still to come.</p>}
      </section>

      {days ? (
        <section class="sheet-part" data-sheet-part="days">
          <h2>Your days</h2>
          {days.length === 0 ? <p>No days still to come.</p> : null}
          {days.map((day) => {
            const firm = day.fixed.flatMap((f) => (f.kind === "firm" ? [f.item] : []));
            return (
              <section key={day.date} class="sheet-item sheet-day" data-sheet-day={day.date}>
                <h3>
                  {dateWords(day.date, style, { weekday: true })}
                  {day.countries.length ? <span class="sheet-countries"> · {day.countries.map((c) => COUNTRY_NAMES.get(c) ?? c).join(", ")}</span> : null}
                </h3>
                {day.stretches.length ? <p class="sheet-stretches">{day.stretches.map((s) => placeName(s.place)).join(", ")}</p> : null}
                {firm.length ? (
                  <ul>
                    {firm.map((item) => (
                      <SheetFirm key={item.id} item={item} style={style} />
                    ))}
                  </ul>
                ) : null}
              </section>
            );
          })}
        </section>
      ) : null}

      {emergency.length ? (
        <section class="sheet-part" data-sheet-part="emergency">
          <h2>Emergency Info</h2>
          {emergency.map(({ page, text }) => (
            <section key={page.id} class="sheet-item" data-sheet-emergency={page.country}>
              <h3>{page.title}</h3>
              {text ? <SheetText text={text} /> : <p class="sheet-empty">Nothing is written under Emergency Info.</p>}
            </section>
          ))}
        </section>
      ) : null}

      <section class="sheet-part" data-sheet-part="travellers">
        <h2>Travellers</h2>
        <ul class="sheet-members">
          {members.map((m) => (
            <li key={m.account} data-sheet-member={m.account}>
              {m.name}
              {m.creator ? " (creator)" : m.admin ? " (admin)" : ""}
            </li>
          ))}
        </ul>
      </section>

      <section class="sheet-part sheet-numbers" data-sheet-part="numbers">
        <h2>Numbers to keep</h2>
        <dl>
          {["Someone at home", "The bank that issued my card", "Insurance", "", "", ""].map((name, i) => (
            <div key={i} class="sheet-write">
              <dt>{name}</dt>
              <dd />
            </div>
          ))}
        </dl>
      </section>
    </main>
  );
}
