// Where a firm item happens (docs/spec/web/screens.md §4.4, §4.9): the zone a firm item that is not
// travel starts with, from its day's stretches (WEB:SCREENS-F22), and the link that opens its
// address in the device's maps app (WEB:SCREENS-F15).

import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { mapsLink, stretchZone } from "../../src/screens/firm-place.ts";

const ZONES: Record<string, string> = { "CL Puerto Natales": "America/Punta_Arenas", "CL Santiago": "America/Santiago", FR: "Europe/Paris" };
const zoneOf = async (place: { country: string; name?: string }) => ZONES[place.name ? `${place.country} ${place.name}` : place.country];
const at = (country: string, name?: string) => ({ place: name ? { country, name } : { country } });

describe("the zone a firm item starts with, from its day's stretches (WEB:SCREENS-F22)", () => {
  test("the first stretch giving a zone, in the day's order", async () => {
    assert.equal(await stretchZone([at("CL"), at("CL", "Puerto Natales"), at("CL", "Santiago")], zoneOf), "America/Punta_Arenas");
    assert.equal(await stretchZone([at("FR"), at("CL", "Santiago")], zoneOf), "Europe/Paris");
  });
  test("none, where no stretch gives a zone, or the day has none", async () => {
    assert.equal(await stretchZone([at("CL"), at("CL", "Atlantis")], zoneOf), undefined);
    assert.equal(await stretchZone([], zoneOf), undefined);
  });
});

describe("the link that opens an address (WEB:SCREENS-F15)", () => {
  const address = "Hotel Las Torres, Torres del Paine";
  const iphone = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15";
  const mac = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15";
  const windows = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0";
  const android = "Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 Chrome/131.0 Mobile";
  test("an Apple device opens Apple Maps", () => {
    assert.equal(mapsLink(address, iphone), "https://maps.apple.com/?q=Hotel%20Las%20Torres%2C%20Torres%20del%20Paine");
    assert.ok(mapsLink(address, mac).startsWith("https://maps.apple.com/?q="));
  });
  test("any other opens Google Maps", () => {
    assert.equal(mapsLink(address, windows), "https://www.google.com/maps/search/?api=1&query=Hotel%20Las%20Torres%2C%20Torres%20del%20Paine");
    assert.ok(mapsLink(address, android).startsWith("https://www.google.com/maps/search/"));
  });
  test("the address is put in the link as written, every character escaped", () => {
    assert.equal(mapsLink("Av. Libertador 1234 & 5, Buenos Aires #2", windows), "https://www.google.com/maps/search/?api=1&query=Av.%20Libertador%201234%20%26%205%2C%20Buenos%20Aires%20%232");
  });
});
