---
name: e2e-test-builder
description: >
  Writes and changes Onda's Playwright browser tests in tests/e2e/. Use before you add
  or change a browser test, a browser-test helper or the Playwright projects, and when
  a browser test is flaky. Vietnamese triggers: "viết e2e", "thêm test e2e", "sửa test
  e2e", "test trình duyệt", "test bị flaky". Not for unit or integration tests, and not
  for manual sessions.
metadata:
  internal: true
---

# Browser tests for Onda

Three sources, one job each. Do not blend them.

| Source | Holds |
| --- | --- |
| `docs/testing/` | The rules: `principles.md` picks the band, `browser-tests.md` rules a browser test, `test-data.md` rules its data. They win over this file and over memory. |
| `_project/testing/` | The facts of the local environment: ports, accounts, the current state, read-only queries. |
| `playwright-best-practices` skill | Generic Playwright technique: locators, waiting, fixtures, debugging a flaky test. |

One override: `browser-tests.md` forbids interface text in a test, so ignore any generic advice to find an element by its text.

## Workflow

1. **Choose the band.** Read `docs/testing/principles.md`. A browser test covers the happy path of one journey that needs a real browser. A denial, a validation error, an edge case or a measurement goes to a lower band. Say so and stop if the case does not belong here.
2. **Look for the journey.** Add a step to an existing journey test before you add a new test.
3. **Decide how the test signs in.** Only a test of the sign-in screen fills the form. Every other test starts signed in through `signInAs` in `tests/support/sign-in.ts`. A test that proves what a session may reach must still sign in the real way, because a made session can hide the leak.
4. **Make the data.** Each test creates the rows it changes, with fresh names, through a service-role helper. Drive the interface only for the behavior under test. Take accounts from `_project/testing/environment.toml`, never invent one.
5. **Write the test.** Find elements by role with a name read from `messages/en.json` by key, or by data the test made. Assert a state, a value, a URL or a stored row. Never assert a sentence or a toast. Wait on a real signal, never on a fixed time.
6. **Prove the write.** When a step changes data, read the row back. A passing screen is not proof.
7. **Run it.** Check that the stack is up first. Then use the repeat runs of `browser-tests.md`: three times for a new test, ten for a changed one, one worker. One failure means flaky: fix it, do not retry it.
8. **See it fail.** Break the behavior or the assertion once and watch the test go red. A test never seen red proves nothing.

## The shared local stack

Browser and integration tests share one database and one job queue.

- Run one suite at a time. Two runs at once give false failures.
- A test that needs a model uses the `may` project, which starts its own app copy, fake model and worker. Never point a test at a real model.
- `next dev` or a build may append a block to `AGENTS.md`. Revert it.

## Before you finish

- The case is a journey's happy path that no lower band can prove.
- No interface text typed into the test. No sentence or toast asserted.
- No fixed sleep. No assertion that held before the action.
- Sign-in through the form only where sign-in is the behavior under test.
- Data is the test's own, and a second run without a reset still passes.
- Repeat runs are green, and the test was seen red once.
- A changed helper or a changed seed has its doc updated in the same change.
