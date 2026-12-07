// The page of instructions for using Itinero with Claude (docs/spec/web/screens.md §4.9, §4.14): its
// five sections in order, the command that adds Itinero to Claude Code, and no HTML of its own
// (WEB:SCREENS-F39).

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, test } from "node:test";
import { toHtml } from "../../src/screens/markdown.ts";

const text = readFileSync(new URL("../../src/screens/using-claude.md", import.meta.url), "utf8");

describe("the page of instructions for using Itinero with Claude (WEB:SCREENS-F39)", () => {
  test("holds its five sections, in order, and no other heading of their level", () =>
    assert.deepEqual(
      text.split("\n").filter((line) => /^#{1,2} /.test(line)),
      ["## What Claude may do", "## Adding Itinero to Claude Code", "## Asking Claude to research a trip", "## Disconnecting Claude", "## What to watch for"],
    ));

  test("gives the command that adds Itinero's MCP server to Claude Code", () =>
    assert.match(toHtml(text), /<code>claude mcp add --transport http itinero https:\/\/useitinero\.ca\/mcp\n<\/code>/));

  test("holds no HTML of its own", () => assert.doesNotMatch(text.replace(/```[\s\S]*?```/g, ""), /<[A-Za-z!/]/));
});
