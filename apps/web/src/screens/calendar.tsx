// The calendar, shown only to a traveller granted it: each day's countries, its stretches drawn
// pencilled, and its firm items and bookings standing apart from them, in the order they happen
// (docs/spec/web/screens.md §4.4, WEB:SCREENS-F3). A phone shows a month at a time, as a grid of
// weeks, with the chosen day below it (WEB:SCREENS-F26). Each day is tinted with the colours of its
// countries (WEB:SCREENS-F27).

import type { ComponentChildren } from "preact";
import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import { extent as bookingExtent, label as bookingLabel } from "@itinero/bookings";
import { changeToText, countries, layout, travelDuration, type Change, type FirmItem, type Place, type Stretch, type Way, type When } from "@itinero/itinerary";
import { forPhone, state } from "@itinero/pages";
import { format, formatDuration, type TextStyle, type TripTime } from "@itinero/trip-time";
import * as store from "../store/index.ts";
import { allows } from "./access.ts";
import type { Copy } from "../store/index.ts";
import { calendarDays, calendarMonths, countryColours, countryTint, openingDay, type CalendarDay, type CalendarMonth, type Fixed } from "./calendar-days.ts";
import { localToday } from "./day.ts";
import { go, Link } from "./router.tsx";
import { useCanChange, useNow, useStyle, useWide } from "./state.ts";
import { checkTime, knownZone, type TimePart, type TimeProblem } from "./time-draft.ts";
import { draftOf, emptyTime, timeOf, TimeField, TownField, type TimeDraft } from "./time-field.tsx";
import { zoneNames } from "../shell/index.ts";
import * as places from "../places/index.ts";
import { mapsLink, stretchZone } from "./firm-place.ts";
import { TripMenu } from "./trip.tsx";
import { Button, Confirm, Empty, Field, Refused, Title } from "./ui.tsx";
import { dateWords, monthWords } from "./words.ts";

const tripPath = (id: string, rest = "") => `/trips/${encodeURIComponent(id)}${rest}`;
const COUNTRIES = countries();
const COUNTRY_NAMES = new Map(COUNTRIES.map((c) => [c.code, c.name]));
const WAYS: { way: Way; words: string }[] = [
  { way: "flight", words: "Flight" },
  { way: "train", words: "Train" },
  { way: "bus", words: "Bus" },
  { way: "ferry", words: "Ferry" },
  { way: "car", words: "Car" },
  { way: "other", words: "Other" },
];
/** A firm item's time always holds a time: a date alone is a day (spec/planner/itinerary.md §4.4). */
const TIMED: readonly TripTime["kind"][] = ["exact", "approx", "part", "window"];

/** Whether the traveller may change the calendar, from the copy's grants. */
function mayEdit(copy: Copy, account: string): boolean {
  return allows(copy, account, { kind: "change-calendar" });
}

/** A link to a page a stretch or a firm item names, or Not available where the traveller cannot open it (PLN-F11). */
function PageLink({ copy, page, children }: { copy: Copy; page: string | undefined; children: ComponentChildren }) {
  if (page === undefined) return <span class="cal-name">{children}</span>;
  const seen = forPhone(copy.pages).pages.some((p) => p.id === page);
  if (copy.graveyard.some((entry) => entry.id === page)) {
    // A page in the graveyard the traveller could see (PLN-F11).
    return (
      <span class="cal-name">
        {children} <span class="unavailable" data-graveyard={page}>Page deleted</span>
      </span>
    );
  }
  if (!seen || state(copy.pages, page) !== "tree") {
    return (
      <span class="cal-name">
        {children} <span class="unavailable">Page not available</span>
      </span>
    );
  }
  return (
    <Link class="cal-name" href={tripPath(copy.id, `/pages/${encodeURIComponent(page)}`)} data-page={page}>
      {children}
    </Link>
  );
}

/** A page's title, where the page is in the copy's tree or its graveyard, and otherwise none. */
function pageTitle(copy: Copy, page: string): string {
  const buried = copy.graveyard.find((entry) => entry.id === page);
  if (buried) return buried.title;
  return state(copy.pages, page) === "tree" ? (copy.pages.pages.find((p) => p.id === page)?.title ?? "") : "";
}

const placeName = (place: Place) => place.name ?? COUNTRY_NAMES.get(place.country) ?? place.country;
const placeWords = (stretch: Stretch) => stretch.place.name ?? COUNTRY_NAMES.get(stretch.place.country) ?? stretch.place.country;
const whenWords = (when: When, style: TextStyle) => (when.kind === "day" ? "All day" : format(when, style));

type Editing =
  | { kind: "choose"; date: string }
  | { kind: "stretch"; stretch?: Stretch; date: string }
  | { kind: "firm"; item?: FirmItem; date: string };

/** The calendar (§4.4). */
export function Calendar({ copy, account }: { copy: Copy; account: string }) {
  const canChange = useCanChange();
  const style = useStyle();
  const trip = copy.calendar!;
  const days = useMemo(() => calendarDays(trip, copy.dates, copy.bookings), [trip, copy.dates, copy.bookings]);
  const colours = useMemo(() => countryColours(trip), [trip]);
  const edit = canChange && mayEdit(copy, account);
  const [editing, setEditing] = useState<Editing>();
  const [error, setError] = useState<string>();
  const [dragging, setDragging] = useState<{ stretch: Stretch; end: "first" | "last"; over?: string }>();
  const lead = days.length ? (new Date(`${days[0]!.date}T00:00:00Z`).getUTCDay() + 6) % 7 : 0;
  const wide = useWide();

  const send = async (change: Change) => {
    const result = await store.send(copy.id, "calendar", changeToText(change));
    if (!result.ok) {
      setError(result.refusal.message);
      return result;
    }
    setError(undefined);
    return result;
  };

  /** A stretch's end dragged to another day: the day under the pointer (PLN-F1). */
  const dragEnd = (event: PointerEvent, stretch: Stretch, end: "first" | "last", phase: "down" | "move" | "up") => {
    if (phase === "down") {
      (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
      setDragging({ stretch, end });
      return;
    }
    const under = document.elementFromPoint(event.clientX, event.clientY)?.closest<HTMLElement>("[data-date]")?.dataset["date"];
    if (phase === "move") {
      if (dragging && under !== dragging.over) setDragging({ ...dragging, ...(under ? { over: under } : {}) });
      return;
    }
    setDragging(undefined);
    if (!under) return;
    const first = end === "first" ? under : stretch.first;
    const last = end === "last" ? under : stretch.last;
    if (first === stretch.first && last === stretch.last) return;
    if (last < first) return setError("A stretch's last day cannot come before its first.");
    void send({ op: "move", id: stretch.id, first, last });
  };

  const covered = (date: string) => dragging?.over !== undefined && (dragging.end === "first" ? dragging.over <= date && date <= dragging.stretch.last : dragging.stretch.first <= date && date <= dragging.over);

  const day = (day: CalendarDay, as: "li" | "section" = "li") => (
    <Day
      key={day.date}
      as={as}
      copy={copy}
      day={day}
      colours={colours}
      style={style}
      edit={edit}
      target={covered(day.date)}
      onAdd={() => setEditing({ kind: "choose", date: day.date })}
      onStretch={(stretch) => setEditing({ kind: "stretch", stretch, date: day.date })}
      onFirm={(item) => setEditing({ kind: "firm", item, date: day.date })}
      onDrag={dragEnd}
    />
  );

  return (
    <main class="screen wide-screen" data-screen="calendar">
      <Title action={<TripMenu id={copy.id} />}>Calendar</Title>
      <Refused message={error} />
      {days.length === 0 ? <Empty>Nothing on the calendar yet.</Empty> : null}
      {wide ? (
        <ol class="calendar" aria-label="Days">
          {Array.from({ length: lead }, (_, i) => (
            <li key={`pad-${i}`} class="cal-pad" aria-hidden="true" />
          ))}
          {days.map((d) => day(d))}
        </ol>
      ) : days.length ? (
        <Months days={days} colours={colours} style={style} covered={covered} render={(d) => day(d, "section")} />
      ) : null}
      {editing?.kind === "choose" ? (
        <Sheet title={`Add to ${dateWords(editing.date, style, { weekday: true })}`} onClose={() => setEditing(undefined)}>
          <div class="sheet-choices">
            <Button kind="plain" onClick={() => setEditing({ kind: "stretch", date: editing.date })} data-action="add-stretch">
              A stretch, pencilled
            </Button>
            <Button kind="plain" onClick={() => setEditing({ kind: "firm", date: editing.date })} data-action="add-firm">
              A firm item
            </Button>
          </div>
        </Sheet>
      ) : null}
      {editing?.kind === "stretch" ? <StretchForm copy={copy} stretch={editing.stretch} date={editing.date} send={send} close={() => setEditing(undefined)} /> : null}
      {editing?.kind === "firm" ? <FirmForm copy={copy} item={editing.item} date={editing.date} close={() => setEditing(undefined)} /> : null}
    </main>
  );
}

const WEEKDAY_LETTERS = [
  ["M", "Monday"],
  ["T", "Tuesday"],
  ["W", "Wednesday"],
  ["T", "Thursday"],
  ["F", "Friday"],
  ["S", "Saturday"],
  ["S", "Sunday"],
] as const;

/** At most this many marks in a day's cell; a day holding more shows a plus after them. */
const MARKS = 3;

/** What a day's cell says to a screen reader: its date, its countries, and how many firm items and bookings it holds. */
function cellWords(day: CalendarDay, style: TextStyle): string {
  const words = [dateWords(day.date, style, { weekday: true })];
  if (day.countries.length) words.push(day.countries.map((c) => COUNTRY_NAMES.get(c) ?? c).join(" and "));
  if (day.stretches.length && !day.countries.length) words.push("pencilled");
  if (day.fixed.length) words.push(day.fixed.length === 1 ? "1 item" : `${day.fixed.length} items`);
  return words.join(", ");
}

/**
 * The calendar on a phone: a month at a time, as a grid of weeks, Monday first, and the chosen day
 * below it, as a computer shows each day (WEB:SCREENS-F26). It opens at today where the calendar
 * lists it, and otherwise at the first day.
 */
function Months({ days, colours, style, covered, render }: { days: readonly CalendarDay[]; colours: ReadonlyMap<string, number>; style: TextStyle; covered: (date: string) => boolean; render: (day: CalendarDay) => ComponentChildren }) {
  const today = localToday(useNow());
  const months = useMemo(() => calendarMonths(days), [days]);
  const [picked, setPicked] = useState<string>();
  const chosenDay = days.find((d) => d.date === picked) ?? days.find((d) => d.date === openingDay(days, today))!;
  const at = months.findIndex((m) => m.month === chosenDay.date.slice(0, 7));
  const month = months[at]!;
  /** Another month opens at its first day the calendar lists, or today where it lists that. */
  const step = (by: number) => {
    const next = months[at + by]!;
    const listed = next.weeks.flat().filter((cell): cell is { date: string; day: CalendarDay } => cell?.day !== undefined);
    setPicked(listed.find((cell) => cell.date === today)?.date ?? listed[0]!.date);
  };
  return (
    <>
      <section class="cal-month" aria-label={monthWords(month.month)} data-month={month.month}>
        <div class="cal-month-bar">
          <button type="button" class="cal-step" aria-label="Previous month" data-step="previous" disabled={at === 0} onClick={() => step(-1)}>
            <Chevron back />
          </button>
          <h2 class="cal-month-name">{monthWords(month.month)}</h2>
          <button type="button" class="cal-step" aria-label="Next month" data-step="next" disabled={at === months.length - 1} onClick={() => step(1)}>
            <Chevron />
          </button>
        </div>
        <div class="cal-weekdays" aria-hidden="true">
          {WEEKDAY_LETTERS.map(([letter, name]) => (
            <span key={name} title={name}>
              {letter}
            </span>
          ))}
        </div>
        <MonthGrid month={month} colours={colours} chosen={chosenDay.date} today={today} style={style} covered={covered} onChoose={setPicked} />
      </section>
      <div class="cal-chosen" aria-live="polite">
        {render(chosenDay)}
      </div>
    </>
  );
}

function MonthGrid({
  month,
  colours,
  chosen,
  today,
  style,
  covered,
  onChoose,
}: {
  month: CalendarMonth;
  colours: ReadonlyMap<string, number>;
  chosen: string;
  today: string;
  style: TextStyle;
  covered: (date: string) => boolean;
  onChoose: (date: string) => void;
}) {
  return (
    <ol class="cal-grid" aria-label={`Days of ${monthWords(month.month)}`}>
      {month.weeks.flat().map((cell, i) => {
        if (!cell) return <li key={`gap-${i}`} class="cal-gap" aria-hidden="true" />;
        const number = Number(cell.date.slice(8));
        const day = cell.day;
        if (!day) {
          // A date of the month outside the trip: shown, so the month keeps its shape, but not chosen.
          return (
            <li key={cell.date} class="cal-cell-outside" aria-hidden="true">
              {number}
            </li>
          );
        }
        const classes = ["cal-cell"];
        if (day.date === chosen) classes.push("cal-chosen-cell");
        if (day.date === today) classes.push("cal-today");
        if (covered(day.date)) classes.push("cal-target");
        const tint = countryTint(day.countries, colours);
        return (
          <li key={cell.date}>
            <button
              type="button"
              class={classes.join(" ")}
              data-date={day.date}
              data-cell=""
              {...(tint ? { style: { background: tint } } : {})}
              aria-pressed={day.date === chosen}
              aria-label={cellWords(day, style)}
              {...(day.date === today ? { "aria-current": "date" as const } : {})}
              onClick={() => onChoose(day.date)}
            >
              <span class="cal-cell-date">{number}</span>
              <span class={`cal-cell-band${day.stretches.length ? " cal-cell-pencilled" : ""}`} {...(day.stretches.length ? { "data-pencilled": "" } : {})} />
              <span class="cal-marks">
                {day.fixed.slice(0, MARKS).map((fixed, n) => (
                  <span key={n} class={`cal-mark cal-mark-${fixed.kind}`} data-mark={fixed.kind} />
                ))}
                {day.fixed.length > MARKS ? <span class="cal-more">+</span> : null}
              </span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}

function Chevron({ back = false }: { back?: boolean }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 16 16" width="16" height="16">
      <path d={back ? "M10 3L5 8l5 5" : "M6 3l5 5-5 5"} fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
    </svg>
  );
}

function Day({
  as = "li",
  copy,
  day,
  colours,
  style,
  edit,
  target,
  onAdd,
  onStretch,
  onFirm,
  onDrag,
}: {
  as?: "li" | "section";
  copy: Copy;
  day: CalendarDay;
  colours: ReadonlyMap<string, number>;
  style: TextStyle;
  edit: boolean;
  target: boolean;
  onAdd: () => void;
  onStretch: (stretch: Stretch) => void;
  onFirm: (item: FirmItem) => void;
  onDrag: (event: PointerEvent, stretch: Stretch, end: "first" | "last", phase: "down" | "move" | "up") => void;
}) {
  const handle = (stretch: Stretch, end: "first" | "last") => (
    <span
      class={`cal-handle cal-handle-${end}`}
      role="button"
      tabIndex={-1}
      aria-label={end === "first" ? `Drag to change when ${placeWords(stretch)} starts` : `Drag to change when ${placeWords(stretch)} ends`}
      data-action="resize-stretch"
      data-end={end}
      onPointerDown={(e) => onDrag(e, stretch, end, "down")}
      onPointerMove={(e) => onDrag(e, stretch, end, "move")}
      onPointerUp={(e) => onDrag(e, stretch, end, "up")}
    />
  );
  const Tag = as;
  const tint = countryTint(day.countries, colours);
  const colour = (country: string) => colours.get(country) ?? 0;
  return (
    <Tag
      class={`cal-day${target ? " cal-target" : ""}`}
      data-date={day.date}
      {...(tint ? { style: { background: tint } } : {})}
      {...(as === "section" ? { "aria-label": dateWords(day.date, style, { weekday: true }) } : {})}
    >
      <header class="cal-date">
        <span class="cal-weekday">{dateWords(day.date, style, { weekday: true })}</span>
        {day.countries.length ? (
          <span class="cal-countries" data-countries={day.countries.join(" ")}>
            {day.countries.map((c, i) => (
              <span key={c} class="cal-country" data-country={c} data-colour={colour(c)}>
                {i > 0 ? <span class="cal-sep">, </span> : null}
                <span class="cal-swatch" aria-hidden="true" style={{ background: `var(--country-${colour(c)})` }} />
                {COUNTRY_NAMES.get(c) ?? c}
              </span>
            ))}
          </span>
        ) : null}
      </header>
      {day.stretches.map((stretch) => (
        <div key={stretch.id} class="stretch" data-stretch={stretch.id} data-pencilled="" style={{ "--band": `var(--country-${colour(stretch.place.country)})` }}>
          {edit && stretch.first === day.date ? handle(stretch, "first") : null}
          <PageLink copy={copy} page={stretch.page}>
            {placeWords(stretch)}
          </PageLink>
          {edit ? (
            <button type="button" class="cal-edit" aria-label={`Change ${placeWords(stretch)}`} data-action="edit-stretch" onClick={() => onStretch(stretch)}>
              <Pencil />
            </button>
          ) : null}
          {edit && stretch.last === day.date ? handle(stretch, "last") : null}
        </div>
      ))}
      {day.fixed.map((fixed) => (
        <FixedCard key={fixed.kind === "firm" ? `f-${fixed.item.id}` : `b-${fixed.booking.id}`} copy={copy} fixed={fixed} style={style} edit={edit} onFirm={onFirm} />
      ))}
      {edit ? (
        <button type="button" class="cal-add" data-action="add-to-day" aria-label={`Add to ${dateWords(day.date, style)}`} onClick={onAdd}>
          +
        </button>
      ) : null}
    </Tag>
  );
}

function FixedCard({ copy, fixed, style, edit, onFirm }: { copy: Copy; fixed: Fixed; style: TextStyle; edit: boolean; onFirm: (item: FirmItem) => void }) {
  if (fixed.kind === "booking") {
    const booking = fixed.booking;
    const { starts } = bookingExtent(booking);
    return (
      <div class="fixed fixed-booking" data-booking={booking.id}>
        <Link class="fixed-open" href={tripPath(copy.id, `/bookings/${encodeURIComponent(booking.id)}`)}>
          <span class="fixed-title">{bookingLabel(booking)}</span>
          <span class="fixed-when">{format(starts, style)}</span>
        </Link>
        {booking.details.page ? (
          // The page a booking names, as a firm item's is shown, with no title where the traveller
          // cannot open it (WEB:SCREENS-F34, ACC-F8).
          <span class="fixed-page" data-booking-page>
            <PageLink copy={copy} page={booking.details.page}>
              {pageTitle(copy, booking.details.page)}
            </PageLink>
          </span>
        ) : null}
      </div>
    );
  }
  const item = fixed.item;
  const took = travelDuration(item);
  return (
    <div class="fixed" data-firm={item.id}>
      <PageLink copy={copy} page={item.page}>
        <span class="fixed-title">{item.title}</span>
      </PageLink>
      {item.address ? (
        // Opens the device's maps app, which sees the address only when the traveller taps it
        // (ADR-0025, WEB:SCREENS-F15).
        <a class="fixed-address" href={mapsLink(item.address, navigator.userAgent)} target="_blank" rel="noreferrer" data-address>
          {item.address}
        </a>
      ) : null}
      <span class="fixed-when">
        {whenWords(item.when, style)}
        {item.travel ? ` · ${placeName(item.travel.from)} to ${placeName(item.travel.to)}` : ""}
        {item.travel?.arrive ? ` · arrives ${item.travel.arrive.kind === "day" ? dateWords(item.travel.arrive.date, style) : format(item.travel.arrive, style)}` : ""}
        {took ? ` · ${formatDuration(took)}` : ""}
      </span>
      {edit ? (
        <button type="button" class="cal-edit" aria-label={`Change ${item.title}`} data-action="edit-firm" onClick={() => onFirm(item)}>
          <Pencil />
        </button>
      ) : null}
    </div>
  );
}

function Pencil() {
  return (
    <svg aria-hidden="true" viewBox="0 0 16 16" width="14" height="14">
      <path d="M11 2.5l2.5 2.5L5.5 13H3v-2.5z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" />
    </svg>
  );
}

/** A form drawn over the calendar, closed with Escape, a tap outside, or Cancel. */
function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ComponentChildren }) {
  // Listened for on the window, since Safari leaves the focus where it was when a button is clicked.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      // A dialog asking first, drawn over the sheet, takes its own Escape.
      if (event.key === "Escape" && !document.querySelector('[role="alertdialog"]')) onClose();
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div class="scrim" onClick={(event) => event.target === event.currentTarget && onClose()}>
      <div class="dialog sheet" role="dialog" aria-modal="true" aria-label={title}>
        <div class="title-row">
          <h2>{title}</h2>
          <Button kind="plain" onClick={onClose}>
            Cancel
          </Button>
        </div>
        {children}
      </div>
    </div>
  );
}

function CountrySelect({ label, value, onChange, name, error }: { label: string; value: string; onChange: (code: string) => void; name: string; error?: string | undefined }) {
  return (
    <Field label={label} error={error}>
      <select name={name} value={value} onChange={(e) => onChange(e.currentTarget.value)} required {...invalid(error)}>
        <option value="" disabled>
          Choose a country
        </option>
        {COUNTRIES.map((c) => (
          <option key={c.code} value={c.code}>
            {c.name}
          </option>
        ))}
      </select>
    </Field>
  );
}

/**
 * The page a stretch, a firm item or a booking names, No page first. A page named that the traveller
 * cannot open is kept, as Not available, so that saving leaves it named (ACC-F8).
 */
export function PageSelect({ copy, value, onChange }: { copy: Copy; value: string; onChange: (page: string) => void }) {
  const pages = [...forPhone(copy.pages).pages].filter((p) => state(copy.pages, p.id) === "tree").sort((a, b) => a.title.localeCompare(b.title));
  return (
    <Field label="Page">
      <select name="page" value={value} onChange={(e) => onChange(e.currentTarget.value)}>
        <option value="">No page</option>
        {value && !pages.some((p) => p.id === value) ? <option value={value}>Not available</option> : null}
        {pages.map((p) => (
          <option key={p.id} value={p.id}>
            {p.title}
          </option>
        ))}
      </select>
    </Field>
  );
}

type Send = (change: Change) => Promise<{ ok: boolean }>;

/** Pencilling a stretch, or changing its place or dates, from a day (PLN-F1). */
function StretchForm({ copy, stretch, date, send, close }: { copy: Copy; stretch: Stretch | undefined; date: string; send: Send; close: () => void }) {
  const [country, setCountry] = useState(stretch?.place.country ?? copy.calendar?.stretches.at(-1)?.place.country ?? "");
  const [name, setName] = useState(stretch?.place.name ?? "");
  const [first, setFirst] = useState(stretch?.first ?? date);
  const [last, setLast] = useState(stretch?.last ?? date);
  const [page, setPage] = useState(stretch?.page ?? "");
  const [asking, setAsking] = useState(false);
  const place = () => (name.trim() ? { country, name: name.trim() } : { country });

  const save = async (event: Event) => {
    event.preventDefault();
    if (!stretch) {
      const made: Stretch = { id: `s-${crypto.randomUUID().slice(0, 12)}`, place: place(), first, last, ...(page ? { page } : {}) };
      if ((await send({ op: "pencil", stretch: made })).ok) close();
      return;
    }
    const placed = place();
    if (placed.country !== stretch.place.country || placed.name !== stretch.place.name) {
      if (!(await send({ op: "re-place", id: stretch.id, place: placed })).ok) return;
    }
    if (first !== stretch.first || last !== stretch.last) {
      if (!(await send({ op: "move", id: stretch.id, first, last })).ok) return;
    }
    close();
  };

  return (
    <Sheet title={stretch ? `Change ${placeWords(stretch)}` : "Pencil a stretch"} onClose={close}>
      <form class="form" onSubmit={save} data-form="stretch">
        <CountrySelect label="Country" name="country" value={country} onChange={setCountry} />
        <TownField label="Place in it (optional)" name="place" value={name} onChange={setName} onPlace={(found) => (setName(found.name), setCountry(found.country))} />
        <div class="field-pair">
          <Field label="First day">
            <input type="date" name="first" value={first} onInput={(e) => setFirst(e.currentTarget.value)} required />
          </Field>
          <Field label="Last day">
            <input type="date" name="last" value={last} min={first} onInput={(e) => setLast(e.currentTarget.value)} required />
          </Field>
        </div>
        {stretch ? null : <PageSelect copy={copy} value={page} onChange={setPage} />}
        <Button type="submit" data-action="save-stretch">
          {stretch ? "Save" : "Pencil it in"}
        </Button>
        {stretch ? (
          <Button kind="plain" class="danger-text" onClick={() => setAsking(true)} data-action="remove-stretch">
            Remove the stretch
          </Button>
        ) : null}
      </form>
      {asking && stretch ? (
        <Confirm
          title={`Remove ${placeWords(stretch)}?`}
          message={`The stretch from ${stretch.first} to ${stretch.last} will be removed from the calendar.`}
          confirm="Remove"
          onCancel={() => setAsking(false)}
          onConfirm={async () => {
            setAsking(false);
            if ((await send({ op: "remove-stretch", id: stretch.id })).ok) close();
          }}
        />
      ) : null}
    </Sheet>
  );
}

type FirmDraft = {
  title: string;
  allDay: boolean;
  day: string;
  when: TimeDraft;
  travel: boolean;
  by: Way;
  fromCountry: string;
  fromName: string;
  toCountry: string;
  toName: string;
  hasArrival: boolean;
  arrive: TimeDraft;
  page: string;
  address: string;
};

function firmDraft(item: FirmItem | undefined, date: string): FirmDraft {
  const time = (when: When | undefined, fallback: string): TimeDraft => (when && when.kind !== "day" ? draftOf(when) : { ...emptyTime(), date: when?.kind === "day" ? when.date : fallback });
  return {
    title: item?.title ?? "",
    allDay: item ? item.when.kind === "day" : false,
    day: item?.when.kind === "day" ? item.when.date : (item?.when as TripTime | undefined)?.date ?? date,
    when: time(item?.when, date),
    travel: item?.travel !== undefined,
    by: item?.travel?.by ?? "train",
    fromCountry: item?.travel?.from.country ?? "",
    fromName: item?.travel?.from.name ?? "",
    toCountry: item?.travel?.to.country ?? "",
    toName: item?.travel?.to.name ?? "",
    hasArrival: item?.travel?.arrive !== undefined,
    arrive: time(item?.travel?.arrive, date),
    page: item?.page ?? "",
    address: item?.address ?? "",
  };
}

/** A time with a town's zone, where its zone is empty or the one filled in from the stretch. */
const zoned = (time: TimeDraft, zone: string, filled: string | undefined): TimeDraft => (time.zone.trim() && time.zone !== filled ? time : { ...time, zone });

/** Marks a control at fault, for the screen to show it and to move the focus to it. */
const invalid = (error: string | undefined) => (error ? { "aria-invalid": "true" as const } : {});

/** Where the problems of a firm item's form are kept: the field's name, as each control's own. */
type FirmErrors = Record<string, string>;

const PARTS: Record<TimePart, (keyof TimeDraft)[]> = { date: ["date"], time: ["time", "part"], endTime: ["endDate", "endTime"], zone: ["zone"] };

/** The problems left once a time changes: a part changed loses its own, and a new precision every one. */
function clearTime(errors: FirmErrors, name: string, before: TimeDraft, after: TimeDraft): FirmErrors {
  const left = { ...errors };
  for (const part of Object.keys(PARTS) as TimePart[]) {
    if (before.kind !== after.kind || PARTS[part].some((key) => before[key] !== after[key])) delete left[`${name}-${part}`];
  }
  return left;
}

const timeErrors = (errors: FirmErrors, name: string) => ({ date: errors[`${name}-date`], time: errors[`${name}-time`], endTime: errors[`${name}-endTime`], zone: errors[`${name}-zone`] });

/**
 * The problems of a firm item's form, each beside its field, found before anything is sent
 * (WEB:SCREENS-F19). `zones` holds every zone and alias the rules name.
 */
function firmProblems(draft: FirmDraft, zones: readonly string[]): FirmErrors {
  const found: FirmErrors = {};
  const time = (name: string, problem: TimeProblem | undefined) => {
    if (problem) found[`${name}-${problem.part}`] = problem.words;
  };
  if (!draft.title.trim()) found["title"] = "Give the item a name, such as Dinner at Boragó.";
  if (draft.allDay && !draft.day) found["day"] = "Choose a day.";
  if (!draft.allDay) time("when", checkTime(draft.when, zones));
  if (draft.travel) {
    if (!draft.fromCountry) found["from-country"] = "Choose the country it leaves from.";
    if (!draft.toCountry) found["to-country"] = "Choose the country it arrives in.";
    if (draft.hasArrival && draft.allDay && !draft.arrive.date) found["arrive-day"] = "Choose the day it arrives.";
    if (draft.hasArrival && !draft.allDay) time("arrive", checkTime(draft.arrive, zones));
  }
  return found;
}

/** The field a refusal of the copy held online is at fault in, and what to say there. */
function refusedField(code: string, draft: FirmDraft): [string, string] | undefined {
  if (code === "travel-order") return [draft.allDay ? "arrive-day" : "arrive-time", "It arrives before it leaves. Check both times and their time zones."];
  return undefined;
}

/**
 * Adding a firm item from a day, or changing one. Travel asks how it goes, and for each end its
 * place and its time, with the zone filled in from the town (PLN-F3, PLN-F4). A change made from
 * an older revision shows the item as it now stands (PLN:ITINERARY-F11).
 */
function FirmForm({ copy, item, date, close }: { copy: Copy; item: FirmItem | undefined; date: string; close: () => void }) {
  const [draft, setDraft] = useState(() => firmDraft(item, date));
  const [base, setBase] = useState(item?.revision ?? 0);
  const [theirs, setTheirs] = useState<string>();
  const [error, setError] = useState<string>();
  const [errors, setErrors] = useState<FirmErrors>({});
  const [tries, setTries] = useState(0);
  const [asking, setAsking] = useState(false);
  const [booked, setBooked] = useState(false);
  const form = useRef<HTMLFormElement>(null);
  const id = useRef(item?.id ?? `f-${crypto.randomUUID().slice(0, 12)}`);
  const set = (patch: Partial<FirmDraft>) => {
    setDraft({ ...draft, ...patch });
    let left = { ...errors };
    for (const key of Object.keys(patch) as (keyof FirmDraft)[]) {
      if (key === "when" || key === "arrive") left = clearTime(left, key, draft[key], patch[key]!);
      else if (key === "fromCountry" || key === "toCountry") delete left[key === "fromCountry" ? "from-country" : "to-country"];
      else delete left[key];
    }
    if (patch.arrive && patch.arrive.date !== draft.arrive.date) delete left["arrive-day"];
    setErrors(left);
  };

  // A new item's zone starts as the zone of the stretches its day falls in, and follows its date
  // while the traveller has chosen no other (ADR-0025, WEB:SCREENS-F22).
  const filled = useRef<string | undefined>(undefined);
  useEffect(() => {
    const date = draft.when.date;
    if (item || !copy.calendar || !date) return;
    const laid = layout(copy.calendar, date, date);
    if (!laid.ok) return;
    let live = true;
    void stretchZone(laid.value[0]?.stretches ?? [], places.zoneOf).then((zone) => {
      if (!live || !zone) return;
      setDraft((now) => {
        const current = now.when.zone.trim();
        if (current && current !== filled.current) return now;
        filled.current = zone;
        return { ...now, when: { ...now.when, zone } };
      });
    });
    return () => {
      live = false;
    };
  }, [draft.when.date]);

  // Each time the form is refused, the focus moves to the first field at fault, which scrolls it
  // into view (WEB:SCREENS-F19).
  useEffect(() => {
    if (tries) form.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  }, [tries]);

  const refuse = (found: FirmErrors, message?: string) => {
    setErrors(found);
    setError(message);
    setTries((n) => n + 1);
  };

  const save = async (event: Event) => {
    event.preventDefault();
    const zones = await zoneNames();
    const found = firmProblems(draft, zones);
    if (Object.keys(found).length) return refuse(found);
    // A zone typed in another case is sent as the rules name it.
    const named = (time: TimeDraft): TimeDraft => ({ ...time, zone: knownZone(time.zone, zones) ?? time.zone.trim() });
    const when: When = draft.allDay ? { kind: "day", date: draft.day } : timeOf(named(draft.when));
    const made: FirmItem = {
      id: id.current,
      revision: item ? base : 0,
      title: draft.title.trim(),
      when,
      ...(draft.travel
        ? {
            travel: {
              by: draft.by,
              from: draft.fromName.trim() ? { country: draft.fromCountry, name: draft.fromName.trim() } : { country: draft.fromCountry },
              to: draft.toName.trim() ? { country: draft.toCountry, name: draft.toName.trim() } : { country: draft.toCountry },
              ...(draft.hasArrival ? { arrive: draft.allDay ? { kind: "day" as const, date: draft.arrive.date } : timeOf(named(draft.arrive)) } : {}),
            },
          }
        : {}),
      ...(draft.page ? { page: draft.page } : {}),
      ...(draft.address.trim() ? { address: draft.address.trim() } : {}),
    };
    // A new item that is booked is saved as a booking alone, in the booking form, which keeps what
    // was typed (ADR-0031).
    if (booked) return go(tripPath(copy.id, "/bookings/new"), false, { firm: made });
    const result = await store.send(copy.id, "calendar", changeToText(item ? { op: "change-firm", item: made, base } : { op: "add-firm", item: made }));
    if (result.ok) return close();
    if (result.refusal.code === "stale") {
      setTheirs(result.refusal.details?.["item"]);
      setBase(Number(result.refusal.details?.["revision"] ?? base));
      return refuse({}, "Another traveller changed this item while you were. It is shown as it now stands: change yours to match, and save again.");
    }
    const field = refusedField(result.refusal.code, draft);
    if (field) return refuse({ [field[0]]: field[1] });
    refuse({}, result.refusal.message);
  };

  return (
    <Sheet title={item ? `Change ${item.title}` : "Add a firm item"} onClose={close}>
      <form class="form" onSubmit={save} data-form="firm" ref={form} noValidate>
        <Field label="What" error={errors["title"]}>
          <input name="title" value={draft.title} onInput={(e) => set({ title: e.currentTarget.value })} required {...invalid(errors["title"])} />
        </Field>
        <label class="check">
          <input type="checkbox" name="all-day" checked={draft.allDay} onChange={(e) => set({ allDay: e.currentTarget.checked })} />
          All day, with no time
        </label>
        {draft.allDay ? (
          <Field label="Day" error={errors["day"]}>
            <input type="date" name="day" value={draft.day} onInput={(e) => set({ day: e.currentTarget.value })} required {...invalid(errors["day"])} />
          </Field>
        ) : (
          <TimeField label={draft.travel ? "Leaves" : "When"} name="when" kinds={TIMED} value={draft.when} onChange={(when) => set({ when })} errors={timeErrors(errors, "when")} />
        )}
        <label class="check">
          <input type="checkbox" name="travel" checked={draft.travel} onChange={(e) => set({ travel: e.currentTarget.checked })} />
          This is travel
        </label>
        {draft.travel ? (
          <fieldset class="group-form">
            <legend class="group-heading">Travel</legend>
            <Field label="By">
              <select name="by" value={draft.by} onChange={(e) => set({ by: e.currentTarget.value as Way })}>
                {WAYS.map((w) => (
                  <option key={w.way} value={w.way}>
                    {w.words}
                  </option>
                ))}
              </select>
            </Field>
            <CountrySelect label="From country" name="from-country" value={draft.fromCountry} onChange={(fromCountry) => set({ fromCountry })} error={errors["from-country"]} />
            <TownField
              label="From"
              name="from"
              value={draft.fromName}
              onChange={(fromName) => set({ fromName })}
              onPlace={(place) => set({ fromName: place.name, fromCountry: place.country, when: zoned(draft.when, place.zone, filled.current) })}
            />
            <CountrySelect label="To country" name="to-country" value={draft.toCountry} onChange={(toCountry) => set({ toCountry })} error={errors["to-country"]} />
            <TownField
              label="To"
              name="to"
              value={draft.toName}
              onChange={(toName) => set({ toName })}
              onPlace={(place) => set({ toName: place.name, toCountry: place.country, arrive: zoned(draft.arrive, place.zone, undefined) })}
            />
            <label class="check">
              <input type="checkbox" name="has-arrival" checked={draft.hasArrival} onChange={(e) => set({ hasArrival: e.currentTarget.checked })} />
              It arrives at a known time
            </label>
            {draft.hasArrival ? (
              draft.allDay ? (
                <Field label="Arrives on" error={errors["arrive-day"]}>
                  <input type="date" name="arrive-day" value={draft.arrive.date} onInput={(e) => set({ arrive: { ...draft.arrive, date: e.currentTarget.value } })} required {...invalid(errors["arrive-day"])} />
                </Field>
              ) : (
                <TimeField label="Arrives" name="arrive" kinds={TIMED} value={draft.arrive} onChange={(arrive) => set({ arrive })} errors={timeErrors(errors, "arrive")} />
              )
            ) : null}
          </fieldset>
        ) : null}
        <Field label="Address" hint="Optional, such as Hotel Las Torres, Torres del Paine">
          <input name="address" value={draft.address} maxLength={200} autocomplete="off" onInput={(e) => set({ address: e.currentTarget.value.replace(/[\r\n]+/g, " ") })} />
        </Field>
        <PageSelect copy={copy} value={draft.page} onChange={(page) => set({ page })} />
        {item ? null : (
          <>
            <label class="check">
              <input type="checkbox" name="booked" checked={booked} onChange={(e) => setBooked(e.currentTarget.checked)} />
              This is booked
            </label>
            {booked ? <p class="field-hint" data-notice="booked">It is saved as a booking, in the next form, with what you typed here.</p> : null}
          </>
        )}
        {theirs ? (
          <section class="theirs" data-theirs>
            <h2 class="group-heading">The item as it now stands</h2>
            <pre>{theirs}</pre>
          </section>
        ) : null}
        <Refused message={error} />
        <Button type="submit" data-action="save-firm">
          {item ? "Save" : booked ? "Continue to the booking" : "Add it"}
        </Button>
        {item ? (
          <Button kind="plain" onClick={() => go(tripPath(copy.id, `/bookings/new?firm=${encodeURIComponent(item.id)}`))} data-action="make-booking">
            Make it a booking
          </Button>
        ) : null}
        {item ? (
          <Button kind="plain" class="danger-text" onClick={() => setAsking(true)} data-action="remove-firm">
            Remove the item
          </Button>
        ) : null}
      </form>
      {asking && item ? (
        <Confirm
          title={`Remove ${item.title}?`}
          message={`${item.title} will be removed from the calendar.`}
          confirm="Remove"
          onCancel={() => setAsking(false)}
          onConfirm={async () => {
            setAsking(false);
            const result = await store.send(copy.id, "calendar", changeToText({ op: "remove-firm", id: item.id }));
            if (result.ok) close();
            else setError(result.refusal.message);
          }}
        />
      ) : null}
    </Sheet>
  );
}
