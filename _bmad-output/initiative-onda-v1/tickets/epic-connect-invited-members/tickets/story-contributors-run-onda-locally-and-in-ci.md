---
id: 1
type: story
title: "Contributors run Onda locally and in CI"
parent: epic-connect-invited-members
covers: [E08-REQ-01, E08-REQ-02, E08-REQ-03]
okrs: []
invariants: []
context:
  - _bmad-output/initiative-onda-v1/arch-spine-onda-v1/arch-spine-onda-v1.md
  - docs/adr/0018-integration-tests.md
  - docs/adr/0005-language-and-time.md
  - docs/development-guide/implementation-rules.md
after: []
refined: true
hitl: false
risk: medium
---

# Contributors run Onda locally and in CI

## Description

The repository gains its one Next.js project at the root, per the spine's "Directory scaffold" and "Stack" sections, with runnable commands and a CI workflow for every test band. Every later story adds code and tests on this base.

## Requirements

- **E08-REQ-01.1 — Project:** The repository shall hold one Next.js 16 App Router project at its root, with `proxy.ts`, TypeScript 5.9 strict mode and Tailwind 4.
- **E08-REQ-01.2 — Local stack:** The project shall run the local Supabase stack through the Supabase CLI installed as a dev dependency.
- **E08-REQ-01.3 — Commands:** `package.json` shall define `dev`, `build`, `lint`, `typecheck`, `test:unit`, `test:integration` and `test:e2e` scripts.
- **E08-REQ-01.4 — Commands doc:** `AGENTS.md` shall list the commands.
- **E08-REQ-01.7 — Setup doc:** `CONTRIBUTING.md` shall list setup steps from a clean clone to a running app.
- **E08-REQ-01.5 — Scaffold:** The project shall create the spine's top-level folders: `app/`, `features/`, `server/`, `messages/`, `supabase/` and the test locations of the implementation rules.
- **E08-REQ-01.6 — Image:** The project shall build one Docker image with Next.js `output: 'standalone'` that serves the app.
- **E08-REQ-02.1 — CI jobs:** WHEN a pull request changes code, CI shall run lint, typecheck, unit, integration against the local Supabase stack, and Playwright on a production build.
- **E08-REQ-02.2 — Import boundaries:** The lint step shall reject a service-client import outside `server/privileged/`, a Storage API call outside its module, and a player import outside the video component.
- **E08-REQ-02.3 — Message keys:** IF the `vi` and `en` message files hold different keys, THEN CI shall fail.
- **E08-REQ-02.4 — License note:** The pull request shall state the license of every added package.
- **E08-REQ-02.5 — License limit:** IF a package is GPL or AGPL, THEN review shall reject it.
- **E08-REQ-03.1 — Strings:** Onda shall render every interface string through next-intl from `messages/vi.json` or `messages/en.json`.
- **E08-REQ-03.2 — Locale order:** Onda shall pick the locale from the browser language, then the installation default from one environment variable, with no locale in the URL.

## Invariants & Boundaries

- Must not change: anything under `_bmad/`, `docs/adr/` or `docs/data-models/`.
- Must not add: a worker, queue, AI SDK or Realtime channel (ADR-0014).

## Verification

Build sequence: `bmad-tea-automate` in red mode writes the failing acceptance tests and an ATDD checklist for this story; `bmad-build` then turns them green.

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E08-REQ-01.1, 01.3 | Clean clone, `npm ci`, `npm run build` | Build succeeds | CI job |
| E08-REQ-01.2, 02.1 | `npx supabase start`, then `npm run test:integration` | A smoke test connects to the local stack and passes | Integration — `npm run test:integration` |
| E08-REQ-02.2 | A fixture file imports the service client outside `server/privileged/` | `npm run lint` fails naming the rule | Unit — `npm run test:unit` (lint rule test) |
| E08-REQ-02.3 | A key present in `en.json` only | The key check fails | Unit — `npm run test:unit` |
| E08-REQ-03.1, 03.2 | Browser with `Accept-Language: en`, then `vi`, at a phone viewport | The home page shows English, then Vietnamese text; the URL has no locale segment | Browser — `npm run test:e2e` |
| E08-REQ-01.6 | `docker build` then `docker run` | The container serves the home page | CI job |
| E08-REQ-01.4, 01.7 | A contributor follows `CONTRIBUTING.md` on a clean machine | The app runs at `localhost` | Manual |
| E08-REQ-02.4, 02.5 | The pull request description | Each added package lists its license; none is GPL or AGPL | Code review |

Verify: On a clean clone, the commands in `AGENTS.md` start the app, and a pull request shows five green jobs.

## References

- parent — _bmad-output/initiative-onda-v1/tickets/epic-connect-invited-members/epic-connect-invited-members.md, section Requirements
- architecture — _bmad-output/initiative-onda-v1/arch-spine-onda-v1/arch-spine-onda-v1.md, section Structural seed and operations
- architecture — _bmad-output/initiative-onda-v1/arch-spine-onda-v1/arch-spine-onda-v1.md, section Stack
- adr — docs/adr/0018-integration-tests.md
- adr — docs/adr/0005-language-and-time.md
- convention — docs/development-guide/implementation-rules.md

## Notes

- Decision (2026-12-21): The maintainer asked for this scaffold story before any journey story.
- Assumption: npm is the package manager.
- Assumption: The installation default language comes from one environment variable until an organization settings table exists (spine, Explicitly deferred decisions).
- Release checks: none directly. This story owns the bands that every check runs in.
