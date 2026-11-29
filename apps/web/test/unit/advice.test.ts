// The travel advice (docs/spec/web/screens.md §4.9, §4.12): its five sections in order, every link
// to a secure address or an email address, and no HTML of its own (WEB:SCREENS-F25, WEB:SCREENS-NR4).

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, test } from "node:test";
import { toHtml } from "../../src/screens/markdown.ts";

const text = readFileSync(new URL("../../src/screens/advice.md", import.meta.url), "utf8");

describe("the travel advice (WEB:SCREENS-F25)", () => {
  test("holds its five sections, in order, and no other heading of their level", () =>
    assert.deepEqual(
      text.split("\n").filter((line) => /^#{1,2} /.test(line)),
      ["## Before you go", "## At the border", "## Packing", "## Eating and drinking safely", "## If your passport is lost"],
    ));

  test("links only to secure web addresses, and to email addresses", () => {
    const links = Array.from(toHtml(text).matchAll(/<a href="([^"]*)"/g), (m) => m[1]!);
    assert.ok(links.length > 0);
    for (const link of links) assert.match(link, /^(https:\/\/|mailto:)/);
  });

  test("holds no HTML of its own", () => assert.doesNotMatch(text, /<[A-Za-z!/]/));
});
