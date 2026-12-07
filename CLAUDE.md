# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What is here

Itinero is a trip planner: build itineraries day by day, organise bookings, keep every detail in
one place. The repository is documentation-first. The product is being built one component at a
time, in the order `docs/roadmap/` gives, as TypeScript packages in an npm workspace under
`packages/`. Beside them, `tools/doc-check` is the checker that holds the documentation to its
rules, and `tools/doc-scaffold` starts new documents as skeletons that pass it.

- `docs/` is the documentation, read both as an Obsidian vault and rendered on GitHub.
- `packages/` holds the product's packages: `packages/trip-time/` (`@itinero/trip-time`),
  `packages/itinerary/` (`@itinero/itinerary`), which uses it, `packages/pages/`
  (`@itinero/pages`), which imports only its types, and `packages/bookings/`
  (`@itinero/bookings`), which uses trip-time, and holds the bookings list and each kind of booking.
  `packages/checklists/` (`@itinero/checklists`) imports only trip-time's types, and holds each
  traveller's checklists and templates.
  `packages/permissions/` (`@itinero/permissions`) uses pages, and decides what each traveller may
  see and change. `package.json` at the root declares the npm workspace.
- `services/online/` (`@itinero/online`) is the Worker of the online side, on Cloudflare, with its
  D1 database. It holds `access/accounts`, `access/membership`, `access/connections`, which makes
  Itinero an OAuth authorisation server with Cloudflare's OAuth provider for Workers and keeps its
  records in Workers KV, `planner/library`, whose logic is in `src/library.ts`,
  `planner/trip-host`: a Durable Object for each trip, `TripHost`, whose logic is in
  `src/trip-core.ts`, and `planner/tools`, Itinero's MCP server at `/mcp`, in `src/tools.ts`.
- `apps/web/` (`@itinero/web`) is the web app, built with Preact and Vite, and served by the Worker
  as its static files. It holds `web/shell`, `web/places`, `web/trip-store` and `web/screens`.
  `npm run build-borders` builds the map of country borders into
  `apps/web/src/screens/borders.json`. Its places, every country's towns and every airport, are built into
  `apps/web/places/` by `npm run build-places -- <date>`.
- `tools/doc-check/` and `tools/doc-scaffold/` are Rust packages, run through `just`.
- `tools/hooks/pre-commit` is an optional hook that runs the checker before each commit.

## Commands

All commands run from any directory in the repository, because `just` runs recipes from the
repository root.

```
just check-docs                 # check every document in docs/ (exit 0 clean, 1 findings, 2 could not run)
just test-docs                  # the whole test suites of doc-check and doc-scaffold
just test-trip-time             # the test suite of @itinero/trip-time
just test-itinerary             # the test suite of @itinero/itinerary
just test-pages                 # the test suite of @itinero/pages
just test-checklists            # the test suite of @itinero/checklists
just test-bookings              # the test suite of @itinero/bookings
just test-permissions           # the test suite of @itinero/permissions
just test-online                # the test suite of the online side, in Wrangler
just test-web                   # the web app's unit tests, then its browser tests in three engines
just test-web-chromium          # the web app's unit tests, then its browser tests in Chromium, as CI runs them
just deploy                     # build the web app, migrate D1 and deploy the Worker, from a clean main alone
npm test                        # the test suites of every package in the npm workspace
just install-hook               # install the pre-commit hook
just new-component <system> <slug> <PREFIX> "<description>"   # start a component's documents and rows
just new-docs <system> <slug>                                 # start the missing documents of a registered component
just new-system <slug> <PREFIX> "<description>" "<keeper>"     # register a system and start its roadmap
just new-decision "<title>" <scope>... [--slug <slug>]        # start the next decision record
just new-guide <group> <slug> "<title>" "<description>"       # start a guide
```

Narrower test and development commands:

```
cargo test -p doc-check --lib                      # unit tests, including the rule-coverage test
cargo test -p doc-check --lib <name>               # one unit test, by name or part of one
cargo test -p doc-check --test rules               # every rule case under tools/doc-check/tests/rules/
cargo test -p doc-check --test behaviour <name>    # one behaviour test
cargo test --release -p doc-check -- --ignored     # the 1,000-document speed test (NFR1)
cargo test -p doc-scaffold                         # doc-scaffold's tests, which run doc-check on its output
cargo clippy -p doc-check -p doc-scaffold --all-targets   # lints; keep at zero warnings
cargo run -p doc-check -- --root tools/doc-check/tests/rules/links/breaks   # run against one case
```

The toolchain is pinned to Rust 1.94.1 in `rust-toolchain.toml`.

## The product's packages

Each package is built as its specification gives it, and its tests prove each requirement it
claims by the verification that requirement carries. Constraints shared by every package:

- **TypeScript, run directly.** Node.js 24 or later runs the `.ts` sources with its type stripping,
  so there is no build step. Imports name `.ts` files, and only erasable syntax is allowed: no
  enums, namespaces or parameter properties. `npm test` in a package runs `tsc` first, as a type
  check only, then Node's built-in test runner over `test/**/*.test.ts`.
- **No runtime dependencies** outside the workspace, except the online side's OAuth provider, MCP
  SDK and `zod` (ADR-0032). A package depends on another workspace package
  by its exact version, and imports its `.ts` sources through npm's link, which Node resolves to
  the real path, so type stripping still applies.
- **One test file per process.** Node's test runner gives each test file a process of its own, so
  a module's state, such as trip-time's loaded rules, starts empty in each file.

The online side, in `services/online/`, is a Cloudflare Worker. It keeps the first two constraints,
but Wrangler bundles it, and `npm test` runs `tsc`, then Vitest with Cloudflare's integration,
which runs each test file in the Workers runtime with a local D1 database of its own. The suite
replaces Google with a stand-in that signs ID tokens with a key of its own, and Resend with one
that keeps each email sent. After Vitest, `node --test` runs the trip host's cost tests in
`test/node/` on Node's SQLite, since the Workers runtime keeps its clock still while code runs. The
SQL migrations in
`services/online/migrations/` make its D1 tables. Its secrets are set with Wrangler, never in the
repository.

The web app, in `apps/web/`, keeps the second constraint too, but Vite bundles it, so its screens
are `.tsx`. `npm test` runs `tsc` twice, once for the page and once for the service worker, then
Node's test runner over `test/unit/`, then Playwright over `test/browser/`, in Chromium, WebKit and
Firefox. Install the engines once with `npx playwright install chromium webkit firefox`. The browser
tests build three versions into `apps/web/test-results/`, and serve them from a stand-in for the
Worker. The trip store's and the screens' browser tests start the Worker itself in Wrangler, with
sessions seeded into a local D1 database, or travellers signed in through stand-ins for Google and
Resend that the Worker reaches through variables unset in every deploy. The trip store's unit tests
run the trip host's logic on Node's SQLite. `npm run build` in `apps/web/` writes the version the Worker serves, into `apps/web/dist/`.
The Worker's own module, `services/online/src/index.ts`, exports only its handlers: the Workers
runtime reads any other named export as an entrypoint, and refuses to start.

`@itinero/trip-time` never uses `Date`, Intl, Temporal, network calls or Node modules in `src/`,
and `test/source.test.ts` fails if it does. Its rules file is rebuilt from an IANA release with
`npm run build-rules -- <release>` in `packages/trip-time/` (spec §4.11).

## The documentation system

Read `docs/documentation-system.md` and `docs/style.md` before writing or changing any document.
They are the rules, and doc-check enforces the structural ones. `docs/guides/documenting-a-component.md`
walks through adding a component's documents in order.

How the vault is arranged:

- **Folders by question.** `requirements/` says what something promises, never how. `spec/` says how
  it is built, in eight fixed, numbered sections. `decisions/` holds the decision records. `guides/`
  holds step-by-step runbooks.
- **Folders follow systems.** `requirements/` and `spec/` hold one folder per system, plus `shared/`
  and `concerns/`. Documents sit at their component's address, such as
  `requirements/shared/doc-check.md`.
- **The registry comes first.** `docs/components.md` declares every system, component and concern,
  and its requirement prefix, before any document names it. The `just new-*` recipes add the rows
  for a new component or system, and every index row, and mark what is left with "To be written".
- **The live work list.** `docs/TODO.md` holds the work still owed.

Rules that are easy to break, and that doc-check reports:

- **Links.** Use standard relative links only. Never use wikilinks or absolute paths. The only
  fragment a link may carry is a block ID, as in `doc-check.md#^shr-doc-check-f1`, never a heading
  anchor.
- **Code spans** never wrap across two lines.
- **No raw HTML.** That includes comments. A placeholder such as `<path>` must sit in a code span,
  or Obsidian swallows the rest of the page.
- **Fenced code blocks are the only exemption** from every check. An example identifier, citation or
  link that doesn't exist must go in a fence. A fence indented more than three spaces is not read as
  a fence, which is why the guides make their steps headings rather than long numbered lists.
- **Every requirement** has:
  - a heading holding its identifier and a title
  - a body ending in ` ^<id in lower case, colon as hyphen>`
  - a `- **Verification:**` list
  - a `> **What does this buy?**` block
- **Non-requirements tables** are followed, after one blank line, by `^<prefix>-nr`.
- **Claims.** Every requirement must be claimed in some specification's section 7 claim table.
- **Indexes.** Every new document gets a row in its folder's `README.md`, in the same commit. A new
  folder's `README.md` is linked from the one above it, up to `docs/README.md`.
- **The registry and the live list agree.** Every registered address needs a row in the Tags table
  of `docs/TODO.md`.
- **Nothing links to `docs/TODO.md`**, apart from `documentation-system.md` and `CHANGELOG.md`.
  Elsewhere, an item is cited only as a condition, in the form "until TODO-N is done".
- **Section citations** resolve against the nearest document named before them on the line, and
  otherwise against the document they sit in.

Rules about process, which doc-check cannot see:

- **Decision records** are append-only once accepted. A changed decision is a new record that
  supersedes the old one. A record's Status and Scope lines change in the record and in both views of
  `docs/decisions/README.md`.
- **Changing a rule** in `docs/documentation-system.md` takes a decision record scoped `workspace`.
  It lands in the same pull request as the matching change to doc-check.
- **Guide output is real.** Expected output in a guide is captured from a real run, never written
  from memory.
- **The final pass.** Before committing a document, run the final pass at the end of `docs/style.md`.
  The `final-pass` skill in `.claude/skills/` runs it over the documents a branch changes.

## doc-check's architecture

`docs/spec/shared/doc-check.md` specifies it, and code comments cite its sections. A run goes:

1. **`vault.rs`** walks `docs/` in byte order. It skips `graveyard/` and `.obsidian/` directories and
   `*-draft.md` files. Each condition in spec §4.6 stops the run with exit status 2.
2. **`markdown.rs`** reads each document line by line, as ADR-0001 records. Each line is classified,
   and each heading, cell or text line is scanned for code spans, links, identifiers and citations.
   The only state carried across lines is the open fence and the paragraph or table a line is in.
3. **`tables.rs`** reads the three tables every rule shares: the registry, the decision records, and
   the live list.
4. **`rules/`** runs the rules, then sorts and de-duplicates the findings. `rules/mod.rs` holds
   `RULES`: one entry for each row of the table of mechanical checks in `documentation-system.md`,
   with the heading of that document each finding cites.
5. **`main.rs`** prints the findings, writes the optional `--summary` file for the CI job summary,
   and sets the exit status. `lib.rs` exposes the run as `doc_check::check`, which only
   doc-scaffold's tests use.

Constraints to keep:

- **No dependencies.** doc-check uses the Rust standard library only (NFR5).
- **Read-only.** It never writes inside the repository (NFR3).
- **Deterministic.** Its output must not depend on the order the file system lists files, so the
  code uses ordered collections and sorts everything.
- **Fix the document, not the parser.** When doc-check misreads Markdown both renderers accept, the
  document is at fault and gets rewritten. The parser is not extended (ADR-0001).

Adding or changing a rule takes all of these together:

- a workspace decision record
- the row in the table of mechanical checks in `documentation-system.md`
- the subsection in spec §4.3
- the entry in `RULES`
- a `breaks/` and a `keeps/` case under `tools/doc-check/tests/rules/<rule>/`. Each case is a minimal
  repository root with a `docs/` vault. A `breaks/` case holds an `expected.txt` with the exact
  findings, all of its own rule.

The coverage test fails for any rule missing either case. The `case-collisions` breaking case needs a
case-sensitive file system, so it is skipped on macOS and runs in CI, on Linux.

## doc-scaffold

`docs/spec/shared/doc-scaffold.md` specifies it, and ADR-0006 records why it is a separate program.
It reads the registry and the index tables, refuses before writing anything, and edits existing
files only by inserting lines. The one exception: `just new-docs` links a registered component's
slug in the registry to the specification it has just written. Its tests in
`tools/doc-scaffold/tests/scaffold.rs` run each command on a copy of the real vault and require
doc-check's findings to be unchanged afterwards. A change to what a new document must hold, in
`documentation-system.md`, changes doc-scaffold's skeletons in `src/commands.rs` in the same pull
request.

## Continuous integration

`.github/workflows/check-docs.yml` runs on each pull request and each push to `main` (ADR-0023). It
runs `just test-docs`, then `just check-docs --summary "$GITHUB_STEP_SUMMARY"`. A pull request with
findings fails its check. `.github/workflows/test-packages.yml` runs `npm ci`, installs Chromium, and
runs every package's suite with Node.js 24, on the same events, with the web app's browser tests in
Chromium alone and no timing tests (ADR-0026). `.github/workflows/test-browsers.yml` runs the web
app's whole suite, in three engines with its timing tests. It runs only when started by hand, with
`gh workflow run test-browsers --ref <branch>`. Start it for a change that may behave differently in
WebKit or Firefox, and before each release.

## GitHub pull requests

### Title

Write the title as `type(component): Title`, for example `docs(workspace): A finished item leaves the live list in the commit that finishes it`.

### Description

Whenever you create or edit a GitHub pull request description (for example with `gh pr create`, `gh pr edit`, or the GitHub API), give it two parts:

1. A `# Summary` heading, followed by a short summary of the pull request: one or two sentences, three at most.
2. Below the summary, a collapsible `<details>` block that holds the full description. The `<summary>` of the block must be the name of the model that wrote it.

```markdown
# Summary

One to three sentences that say what the pull request did.

<details>
  <summary>Claude Opus 5.5</summary>

  ...the full PR description goes here...
</details>
```

- Replace `Claude Opus 5.5` with the name of the model you are actually running as (for example `Claude Sonnet 5.5` or `Claude Fable 5.2`).
- Put nothing outside the summary and the `<details>` block. Any attribution line (such as "Generated with Claude Code") goes inside the `<details>` block, at the end.
- Leave a blank line after `<summary>...</summary>` so GitHub renders the Markdown inside the block.
- Write the whole description, the summary and the full description alike, in the past tense: say what the pull request did ("Added the skill", "Fixed the guide"), not what it does or will do ("Adds the skill"). The title keeps its own form, above.

### Assignee and labels

- Set the assignee to the user's GitHub account (for example `gh pr create --assignee jamesberrypersonal`, or `gh pr edit --add-assignee jamesberrypersonal`).
- Add the repository label that matches the `type` in the title. For example, a pull request titled `docs(workspace): ...` gets the `docs` label (`--label docs`). Check the labels with `gh label list` first. If no label matches, do not create one: tell me instead.
- Add any other existing repository labels that clearly apply.

### Linked issues

- Link every issue the pull request resolves, so GitHub closes it when the pull request is merged.
  Find them in the work the pull request finishes: an item of `docs/TODO.md` or `docs/CHANGELOG.md`
  that cites an issue, or an issue the conversation names. Check each is open with `gh issue view`.
- Write one closing keyword line for each issue, such as `Closes #31`, at the end of the full
  description inside the `<details>` block, before any attribution line. GitHub reads the keywords
  there too. A pull request into a branch other than the default branch does not close issues, so
  say so when that is the case.
- Name an issue the pull request only touches, without resolving it, as `Refs #N`, so it stays open.
- After creating the pull request, confirm the links with
  `gh pr view --json closingIssuesReferences`, and fix the description if an issue is missing.

Example: https://github.com/jamesberrypersonal/itinero/pull/8
