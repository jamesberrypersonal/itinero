// The trips whose calendar the traveller hid on this device, kept in localStorage, so the choice
// holds with no connection and needs nothing online, until they sign out
// (docs/spec/web/screens.md §4.8, §5.2, WEB:SCREENS-F28).

const KEY = "itinero-hidden-calendars";

function read(): Set<string> {
  try {
    const kept = JSON.parse(localStorage.getItem(KEY) ?? "null") as unknown;
    return new Set(Array.isArray(kept) ? kept.filter((id): id is string => typeof id === "string") : []);
  } catch {
    return new Set();
  }
}

let current: ReadonlySet<string> | undefined;
const listeners = new Set<(hidden: ReadonlySet<string>) => void>();

/** The trips whose calendar is hidden on this device. */
export function hiddenCalendars(): ReadonlySet<string> {
  current ??= read();
  return current;
}

function keep(next: ReadonlySet<string>): void {
  current = next;
  try {
    if (next.size) localStorage.setItem(KEY, JSON.stringify([...next].sort()));
    else localStorage.removeItem(KEY);
  } catch {
    // Kept for this window only.
  }
  for (const listener of listeners) listener(next);
}

/** Shows or hides a trip's calendar on this device, and redraws every screen that asks. */
export function showCalendar(trip: string, shown: boolean): void {
  const next = new Set(hiddenCalendars());
  if (shown) next.delete(trip);
  else next.add(trip);
  keep(next);
}

export function onHiddenCalendars(listener: (hidden: ReadonlySet<string>) => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Forgets every hidden calendar, on signing out. */
export function forgetHiddenCalendars(): void {
  current = undefined;
  try {
    localStorage.removeItem(KEY);
  } catch {
    // Nothing was kept.
  }
  for (const listener of listeners) listener(new Set());
}
