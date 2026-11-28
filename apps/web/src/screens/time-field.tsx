// A time in a booking's or a firm item's form: its precision, its date, its clock times and its
// zone (docs/spec/web/screens.md §4.5). The zone is filled in from web/places where the form knows
// the place, and the traveller may choose another from trip-time's zones (WEB-F9). What went wrong
// with a part is shown beside it (WEB:SCREENS-F19).

import type { ComponentChildren } from "preact";
import { useEffect, useState } from "preact/hooks";
import type { PartOfDay, TripTime } from "@itinero/trip-time";
import { EXAMPLE_ZONE, knownZone, matchZones, type TimeDraft, type TimePart } from "./time-draft.ts";
import * as places from "../places/index.ts";
import type { Place } from "../places/index.ts";
import { zoneNames } from "../shell/index.ts";
import { Field } from "./ui.tsx";

export { draftOf, emptyTime, timeOf, type TimeDraft } from "./time-draft.ts";

const KINDS: { kind: TripTime["kind"]; words: string }[] = [
  { kind: "exact", words: "At a time" },
  { kind: "approx", words: "At about" },
  { kind: "part", words: "In the" },
  { kind: "window", words: "Starts and ends" },
  { kind: "date", words: "On the date" },
  { kind: "tbd", words: "Time to be decided" },
];

/** Every zone and alias the rules name, once the shell has read them. */
function useZones(): readonly string[] {
  const [zones, setZones] = useState<readonly string[]>([]);
  useEffect(() => {
    void zoneNames().then(setZones);
  }, []);
  return zones;
}

/** What went wrong with each part of a time, beside that part (WEB:SCREENS-F19). */
export type TimeErrors = { [part in TimePart]?: string | undefined };

function Problem({ id, words }: { id: string; words: string | undefined }) {
  if (!words) return null;
  return (
    <span class="field-error" id={id} data-error={id}>
      {words}
    </span>
  );
}

/** The attributes marking a part of a time at fault, and naming the words that say why. */
const fault = (id: string, words: string | undefined) => (words ? { "aria-invalid": "true" as const, "aria-describedby": id } : {});

/**
 * A time's zone, chosen from the zones the rules name. Typing part of one, a city or a region,
 * lists those that hold it, best first, and choosing one fills it in (§4.5, WEB:SCREENS-F19).
 */
function ZoneField({ label, name, value, onChange, error }: { label: string; name: string; value: string; onChange: (zone: string) => void; error: string | undefined }) {
  const zones = useZones();
  const [open, setOpen] = useState(false);
  const [lit, setLit] = useState(0);
  const listId = `${name}-zones`;
  const errorId = `${name}-zone-error`;
  const found = open && !knownZone(value, zones) ? matchZones(value, zones) : [];
  const choose = (zone: string) => {
    onChange(zone);
    setOpen(false);
  };
  return (
    <div class="zone-field">
      <input
        aria-label={`${label}: time zone`}
        class="zone"
        name={`${name}-zone`}
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={found.length > 0}
        aria-controls={listId}
        {...(found.length ? { "aria-activedescendant": `${listId}-${lit}` } : {})}
        placeholder={`Time zone, such as ${EXAMPLE_ZONE}`}
        autocomplete="off"
        autocapitalize="none"
        spellcheck={false}
        value={value}
        {...fault(errorId, error)}
        onInput={(e) => {
          onChange(e.currentTarget.value);
          setLit(0);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => {
          setOpen(false);
          const known = knownZone(value, zones);
          if (known && known !== value) onChange(known);
        }}
        onKeyDown={(e) => {
          if (!found.length) return;
          if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            setLit((lit + (e.key === "ArrowDown" ? 1 : found.length - 1)) % found.length);
          } else if (e.key === "Enter") {
            e.preventDefault();
            choose(found[Math.min(lit, found.length - 1)]!);
          } else if (e.key === "Escape") {
            setOpen(false);
          }
        }}
      />
      {found.length ? (
        <div class="suggestions" role="listbox" id={listId} aria-label={`${label}: time zones`}>
          {found.map((zone, i) => (
            <div
              role="option"
              id={`${listId}-${i}`}
              aria-selected={i === lit}
              class={`suggestion${i === lit ? " suggestion-lit" : ""}`}
              key={zone}
              data-zone={zone}
              // Pressing an option keeps the focus in the field, so the list stays open until the tap ends.
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => choose(zone)}
            >
              {zone.replaceAll("_", " ")}
            </div>
          ))}
        </div>
      ) : null}
      <Problem id={errorId} words={error} />
    </div>
  );
}

/**
 * A clock time's input, with a clock drawn at its right by the web app, so a traveller sees it
 * takes a time (§4.5, WEB:SCREENS-F20). Chromium's own clock lies over it, unseen, and still opens
 * its picker. Firefox keeps the clock it draws itself.
 */
function Clock({ children }: { children: ComponentChildren }) {
  return <span class="clock-input">{children}</span>;
}

export function TimeField({
  label,
  value,
  onChange,
  name,
  kinds,
  errors = {},
}: {
  label: string;
  value: TimeDraft;
  onChange: (next: TimeDraft) => void;
  name: string;
  /** The precisions offered, where not every one is: a firm item's time always holds a time. */
  kinds?: readonly TripTime["kind"][];
  /** What went wrong with each part, shown beside it. */
  errors?: TimeErrors;
}) {
  const set = (patch: Partial<TimeDraft>) => onChange({ ...value, ...patch });
  const ids = { date: `${name}-date-error`, time: `${name}-time-error`, endTime: `${name}-end-time-error` };
  // A time that starts and ends names its two dates and times as its start and its end, which may
  // be on a later day (§4.5, WEB:SCREENS-F21).
  const span = value.kind === "window";
  const [onDate, atTime] = span ? ["starts on", "starts at"] : ["date", "time"];
  return (
    <fieldset class="time-field" data-time={name}>
      <legend class="field-label">{label}</legend>
      <select aria-label={`${label}: precision`} name={`${name}-kind`} value={value.kind} onChange={(e) => set({ kind: e.currentTarget.value as TripTime["kind"] })}>
        {KINDS.filter((k) => !kinds || kinds.includes(k.kind)).map((k) => (
          <option key={k.kind} value={k.kind}>
            {k.words}
          </option>
        ))}
      </select>
      {span ? <span class="time-part-label">Starts</span> : null}
      <div class="field-pair">
        <input aria-label={`${label}: ${onDate}`} type="date" name={`${name}-date`} value={value.date} onInput={(e) => set({ date: e.currentTarget.value })} required {...fault(ids.date, errors.date)} />
        {value.kind === "exact" || value.kind === "approx" || value.kind === "window" ? (
          <Clock>
            <input aria-label={`${label}: ${atTime}`} type="time" name={`${name}-time`} value={value.time} onInput={(e) => set({ time: e.currentTarget.value })} required {...fault(ids.time, errors.time)} />
          </Clock>
        ) : null}
        {value.kind === "part" ? (
          <select aria-label={`${label}: part of the day`} name={`${name}-part`} value={value.part} onChange={(e) => set({ part: e.currentTarget.value as PartOfDay })}>
            {(["morning", "afternoon", "evening", "night"] as const).map((part) => (
              <option key={part} value={part}>
                {part}
              </option>
            ))}
          </select>
        ) : null}
      </div>
      <Problem id={ids.date} words={errors.date} />
      <Problem id={ids.time} words={errors.time} />
      {span ? (
        <>
          <span class="time-part-label">Ends</span>
          <div class="field-pair">
            <input aria-label={`${label}: ends on`} type="date" name={`${name}-end-date`} value={value.endDate || value.date} onInput={(e) => set({ endDate: e.currentTarget.value })} />
            <Clock>
              <input aria-label={`${label}: ends at`} type="time" name={`${name}-end-time`} value={value.endTime} onInput={(e) => set({ endTime: e.currentTarget.value })} required {...fault(ids.endTime, errors.endTime)} />
            </Clock>
          </div>
          <span class="field-hint">It may end on a later day, such as the second day of a hike.</span>
          <Problem id={ids.endTime} words={errors.endTime} />
        </>
      ) : null}
      <ZoneField label={label} name={name} value={value.zone} onChange={(zone) => set({ zone })} error={errors.zone} />
    </fieldset>
  );
}

/** A town typed, with the towns the device holds suggested as the traveller types; choosing one gives its zone. */
export function TownField({ label, value, onChange, onPlace, name }: { label: string; value: string; onChange: (text: string) => void; onPlace: (place: Place) => void; name: string }) {
  const [found, setFound] = useState<readonly Place[]>([]);
  return (
    <Field label={label}>
      <input
        name={name}
        value={value}
        autocomplete="off"
        onInput={async (e) => {
          const text = e.currentTarget.value;
          onChange(text);
          setFound(text.trim().length >= 2 ? await places.towns(text, 5) : []);
        }}
      />
      {found.length ? (
        <div class="suggestions" role="listbox">
          {found.map((place) => (
            <button
              type="button"
              role="option"
              aria-selected="false"
              class="suggestion"
              key={`${place.country}-${place.name}-${place.region}`}
              onClick={() => {
                onChange(place.name);
                onPlace(place);
                setFound([]);
              }}
            >
              {place.name}
              <span class="suggestion-detail">
                {place.region ? `${place.region}, ` : ""}
                {place.country}
              </span>
            </button>
          ))}
        </div>
      ) : null}
    </Field>
  );
}
