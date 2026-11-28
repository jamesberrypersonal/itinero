// Where a firm item happens (docs/spec/web/screens.md §4.4): the zone a firm item that is not travel
// starts with, from the stretches its day falls in, and the link that opens its address in the
// device's maps app (ADR-0025, a firm item may hold an address).

/**
 * The zone of the first of a day's stretches, in the day's order, whose place gives one: its town's,
 * or its country's where the country has one zone. Undefined where none gives a zone
 * (WEB:SCREENS-F22).
 */
export async function stretchZone(
  stretches: readonly { place: { country: string; name?: string } }[],
  zoneOf: (place: { country: string; name?: string }) => Promise<string | undefined>,
): Promise<string | undefined> {
  for (const stretch of stretches) {
    const zone = await zoneOf(stretch.place);
    if (zone) return zone;
  }
  return undefined;
}

/** Whether a device is Apple's, as its user agent names an iPhone, an iPad or a Mac. */
export const isApple = (userAgent: string) => /iPhone|iPad|Macintosh/.test(userAgent);

/**
 * The link searching for an address as written: Apple Maps on an Apple device, and Google Maps on
 * any other (WEB:SCREENS-F15).
 */
export function mapsLink(address: string, userAgent: string): string {
  const query = encodeURIComponent(address);
  return isApple(userAgent) ? `https://maps.apple.com/?q=${query}` : `https://www.google.com/maps/search/?api=1&query=${query}`;
}
