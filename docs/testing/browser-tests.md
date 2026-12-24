---
title: "Browser tests"
type: reference
status: accepted
created: 2026-12-22
updated: 2026-12-24
related: [README.md, principles.md, test-data.md, ../adr/0018-integration-tests.md, ../adr/0005-language-and-time.md]
tags: [testing, e2e, playwright, i18n, flaky]
---

# Browser tests

Rules for Playwright tests in `tests/e2e/`.

## Scope

A browser test proves that a member completes a critical journey in a real browser on the real stack.

- A new browser test covers the happy path of one journey. It includes the steps that need a browser: playback, navigation, a dialog, a reload.
- Write no new browser test for a denial, a validation error, an edge case, a boundary value or a layout measurement. [Principles](principles.md#choose-the-band) names the band for each.
- A test outside this scope stays only when it shows a failure that needs a browser, such as a lost connection or a refused sign-in. Remove any other once a lower band proves its rule.
- The studio mocks get no browser test. A mock prepares a screen for its build and holds no rule.
- Add a case to an existing journey test before you add a new test.

## Language

Onda ships in several languages, so a test never depends on exact wording.

- Never type interface text into a test. Read it from `messages/en.json` by key, as the `m('home.keepLearning')` helper in the existing tests does.
- Find an element by role, and take its accessible name from a message key or from data the test created.
- Assert a state or a value: a role, a count, a URL, an attribute, a row the test wrote. Do not assert a sentence.
- For a message with a value, assert the value. Do not rebuild the sentence around it.
- Do not assert on a toast. Assert the state it reports.
- One test proves that the language switch changes the interface. No other test repeats a journey per language. `pnpm check:messages` proves that both languages hold the same keys.

## Sign-in

- Only a test of the sign-in screen fills the form. It lives in `sign-in.spec.ts`.
- Every other test starts signed in with `signInAs` from `tests/support/sign-in.ts`. It signs the account in from Node and gives the browser the session cookies for the project's base URL.
- A test that proves what a session may reach, such as sign-out, suspension or a revoked session, signs in the real way. A made session can hide a leak.

## Waiting

- Never use `page.waitForTimeout()` or another fixed sleep.
- Wait on the real signal with a retrying assertion: `expect(locator)`, `expect.poll`, or `waitForURL` to a URL the page is not on yet.

## Assertions that can fail

An assertion that already held before the action proves nothing.

| Pattern | Problem | Use instead |
| --- | --- | --- |
| `toBeChecked()` right after `check()` | `check()` already asserts it | Nothing |
| `waitForURL` to the current URL | It resolves at once | A signal of the action, such as a dialog closing |
| `toBeHidden()` on an element that never existed | Absence satisfies it | Assert something visible that proves the state, then the absence |
| A broad locator with `.first()` | It matches another test's rows | Scope it to the row the test created |

## Repeat runs

| Case | Run before merge |
| --- | --- |
| New test | `--repeat-each=3 --workers=1` on its file |
| Changed test | `--repeat-each=10 --workers=1` on the changed tests |

One failure in a repeat run means the test is flaky. Fix it before merge.

Run one file after a build with `node scripts/with-stack-env.ts "pnpm exec playwright test <file> --project=phone --repeat-each=3 --workers=1"`.

## Flaky tests

- CI retries a failed test once and records a trace of the retry. Download `playwright-traces` from the run and open it with `pnpm exec playwright show-trace <trace.zip>`.
- A test that passes on retry is still flaky. Open a bug report in [`bugs/`](bugs/).
- Never skip a test silently. `test.fixme()` needs a bug report that names an owner and the condition to remove it.
- A skipped test is not a passed test. Report it apart.

## Data

Each test creates the rows it changes. [Test data](test-data.md) holds the rules.
