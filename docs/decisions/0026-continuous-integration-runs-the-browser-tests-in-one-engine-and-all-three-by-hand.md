# ADR-0026 — Continuous integration runs the browser tests in one engine, and all three by hand

- **Status:** Accepted
- **Date:** 2026-11-28
- **Scope:** workspace

## Problem

The workflow `test-packages` runs on each pull request and each push to `main` (ADR-0023). It ran
the test suite of every package of the npm workspace, the web app's among them. The web app's suite
runs its browser tests in Chromium, WebKit and Firefox, then its timing tests, one engine at a time.

A run took 9 to 11 minutes. The browser tests took nearly 9 of them. Every other package's suite,
and the online side's, took about 15 seconds together. Of the time the browser tests spent
testing, WebKit and Firefox took three quarters. Each push to a pull request kept the author
waiting that long, and kept a runner busy with the same work in three engines. The timing tests
also failed now and then on a shared runner, without any change to what they measure.

## Decision

`test-packages` runs every package's suite as before, but runs the web app's browser tests in
Chromium alone, without the timing tests. A second workflow, `test-browsers`, runs the web app's
whole suite: its browser tests in all three engines, then its timing tests. It runs only when
someone starts it by hand, on the branch they choose.

## Consequences

- Each push to a pull request is checked in a few minutes, not ten. Every test still runs in
  continuous integration in Chromium, so a fault in a screen, the shell or the trip store is still
  caught before it merges.
- A fault that shows in WebKit or Firefox alone, or a change that slows Itinero past a timing
  test's limit, is no longer caught by itself. The author starts `test-browsers` for a change that
  may behave differently in another engine, and before each release, beside the checks made by hand
  on a phone. `WEB-NFR3` is verified by that run.
- `just test-web` and `npm test` run the whole suite on an author's machine, as before. The recipe
  `just test-web-chromium` runs what `test-packages` runs of it.
- The specifications that say what `test-packages` runs say so, and `spec/web/shell.md` §4.5 says
  which workflow runs which of the web app's tests.

## Alternatives considered

- **Running everything on each pull request, as before.** Each push costs nine minutes or more of
  waiting, and of a runner's time.
- **Splitting the browser tests across several runners at once.** The wait shrinks, but the work,
  and the runners it takes, stay the same.
- **Leaving out the slowest test files instead of two engines.** The screens' and the system's
  tests are the slowest, and they check what a traveller does most. Leaving them out would let a
  broken screen merge.
- **Running the whole suite on a schedule.** A fault would show a day after it merged, on `main`,
  with no pull request to fix it in. A run started by hand on the branch catches it before.
