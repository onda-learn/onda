---
title: "Testing"
type: index
status: accepted
created: 2026-12-22
updated: 2026-12-22
related: [principles.md, browser-tests.md, test-data.md, manual-testing.md, ../adr/0018-integration-tests.md, ../development-guide/implementation-rules.md]
tags: [index, testing]
---

# Testing

How Onda tests. [ADR-0018](../adr/0018-integration-tests.md) holds the decision and its reasons.

| Page | Read it before you |
| --- | --- |
| [Principles](principles.md) | Choose a band for a test, or report what a test run proves |
| [Browser tests](browser-tests.md) | Write or change a Playwright test |
| [Test data](test-data.md) | Create rows in an integration or browser test |
| [Manual testing](manual-testing.md) | Plan or run a test by hand |

## Bands

| Band | Tool | Files | Command |
| --- | --- | --- | --- |
| Unit | Vitest | `**/__tests__/**/*.test.ts` | `npm run test:unit` |
| Integration | Vitest on the local Supabase stack | `**/__integration_tests__/**/*.integration.test.ts` | `npm run test:integration` |
| Browser | Playwright on a production build | `tests/e2e/*.spec.ts` | `npm run test:e2e` |

- The integration and browser bands need `npm run db:start`.
- A test that runs a worker takes jobs from the one shared queue. These files form the `integration-worker` project, which runs one file at a time after the others. `npm run test:integration` runs both projects.
- `may.spec.ts` is the `may` project. It runs on a second copy of the production build, with a worker and a fake OpenAI-compatible model (`tests/support/fake-model-server.ts`), because only that copy has a model configured. Every other browser test sees an installation with no model.
- `studio.spec.ts` runs on `next dev`, because the studio does not exist in a production build.
- `BASE_URL=<url> npm run test:smoke` signs in against a deployed URL. It needs no local stack.

## Checks outside the bands

| Check | Command | Runs |
| --- | --- | --- |
| Look of every studio screen at 390 and 1280 px | `ONDA_VISUAL=1 npm run test:e2e -- visual-studio` | On request. Baselines are local and not committed. |
| Eval of Mây on the configured model | `npm run eval` | On request, after a change to a prompt, a skill, a tool, the term list or a model setting. See [The eval of Mây](#the-eval-of-mây). |
| Manual session | See [Manual testing](manual-testing.md) | When a person or an agent is named to run it |

### The eval of Mây

The eval measures what a unit test cannot: whether Mây, on a real model, keeps the answer key, stays on the lesson and answers in the learner's language. It runs the cases in `evals/cases.json` through the real start and the real run loop, then grades each stored run with plain code. No model grades a reply. CI never runs it.

- Each run costs model calls. A case that uses tools makes several.
- Each run leaves rows behind: members, lessons and runs with fresh ids. Run it on a local or a dedicated database, never on a production one. The command refuses `NODE_ENV=production`.
- A failed case is a finding about Mây. Do not edit the case to make it pass.
- Tests of the runner and the graders use the scripted model and call no endpoint.

## Records

| Folder | Holds |
| --- | --- |
| [`manual-sessions/`](manual-sessions/) | Manual test plans and session notes |
| [`bugs/`](bugs/) | Bug reports from manual sessions |
| [`screenshots/`](screenshots/) | Evidence that a session note or a bug report cites |
