// Draws Itinero's icons into public/icons/ (docs/spec/web/shell.md §4.3): a rat backpacker on a teal
// field, at the sizes a phone's home screen and the web app manifest ask for. The logo is drawn in
// scripts/logo.svg, and Playwright's Chromium, which the browser tests install, renders it to PNGs.
//
//     node scripts/icons.ts
//
// The icons are committed, so this runs only when the design changes.

import { chromium } from "@playwright/test";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const out = join(here, "..", "public", "icons");
const logo = readFileSync(join(here, "logo.svg"), "utf8");

// A maskable icon may be cut to a circle of 80% of its side, so its figure is smaller.
const icons: [string, number, number][] = [
  ["icon-192.png", 192, 1],
  ["icon-512.png", 512, 1],
  ["maskable-512.png", 512, 0.8],
  ["apple-touch-icon.png", 180, 1],
  ["favicon-32.png", 32, 1.12],
];

const browser = await chromium.launch();
try {
  for (const [name, size, scale] of icons) {
    const page = await browser.newPage({ viewport: { width: size, height: size } });
    await page.setContent(
      `<style>* { margin: 0 } svg { display: block; width: ${size}px; height: ${size}px }` +
        ` #figure { transform-origin: 264px 266px; transform: scale(${scale}) }</style>${logo}`,
    );
    await page.screenshot({ path: join(out, name) });
    await page.close();
  }
} finally {
  await browser.close();
}
console.log(`Wrote ${icons.length} icons to ${out}`);
