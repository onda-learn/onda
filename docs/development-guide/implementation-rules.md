---
title: "Implementation rules"
type: reference
status: draft
created: 2026-12-21
updated: 2026-12-30
related: [../README.md, ../adr/0006-agent-runs.md, ../adr/0011-database-clients.md, ../adr/0018-integration-tests.md, ../data-models/README.md]
tags: [development-guide, implementation, conventions, testing]
---

# Implementation rules

These rules bind every person and agent that writes Onda code. The [architecture spine](../../_bmad-output/initiative-onda-v1/arch-spine-onda-v1/arch-spine-onda-v1.md) and the [ADRs](../adr/README.md) hold the reasons.

## Test first

- Write a failing test before you change behavior.
- Prove each behavior in the cheapest band that can verify it ([ADR-0018](../adr/0018-integration-tests.md)). [Testing](../testing/README.md) holds the rules for each band.
- Logic that needs no database gets a unit test. A policy, a grant, a constraint or a Postgres function gets an integration test on real Postgres.
- Before you change untested logic, add a test for its current behavior.
- Docs, configuration and generated code are exempt.
- An integration test creates rows with fresh ids and asserts on its own ids only. It removes nothing.
- Keep one list of accepted and rejected video URLs. Run it against the URL classifier and against the publication function.

## Names and files

| Item | Rule |
| --- | --- |
| Files | `kebab-case` |
| Components | `PascalCase` |
| Functions and variables | `camelCase` |
| Hooks | `use-*.ts` |
| Database data | Stays `snake_case` in server code. Convert only at a UI boundary. |
| Route-local folders under `app/` | `_components/`, `_hooks/`, `_lib/` |
| Server Actions | `features/<area>/actions/<entity>-fetch-actions.ts` and `<entity>-mutation-actions.ts` |
| Unit tests | `__tests__/*.test.ts`, beside the code |
| Integration tests | `__integration_tests__/*.integration.test.ts` |
| Barrel files | None. Import a module directly. |

- Use `proxy.ts`, never `middleware.ts`.
- Use no broad `any` and no unsafe cast.
- Create an empty file for symmetry never.

## Server Actions and services

- A Server Action is a boundary. It checks the session, validates input and calls one service function. It holds no business logic.
- A service function holds the business rule and the database calls. It takes its database client and the member id as arguments, so a test can call it directly.
- A Server Component reads through a service function directly. It makes no HTTP call to its own server.
- A Route Handler exists only for a caller that cannot use a Server Action, such as the email-link callback.
- Only `server/privileged/` imports the service client ([ADR-0011](../adr/0011-database-clients.md)).
- After a write, call `router.refresh()`. Skip it where the member may tap a link right after the write, as in a quiz: a refresh that fails reloads the current page and cancels the tap. The next page reads its own data. Keep interface state in the component. Add no store library.

## Results and errors

- Every action and service function returns `{ success: true, data }` or `{ success: false, error }`. `error` is a code from the one registry file.
- Return a failure as a value. Throw only where the framework demands a throw.
- Keep a raw database error on the server. Log it there, and send only its code to the browser.
- A Postgres function refuses with a custom SQLSTATE. One module maps each SQLSTATE to a code.
- Keep one list of custom SQLSTATE values in the repository. Take the next free value from it.

## Database and migrations

- Create a migration only with `supabase migration new <name>`. Name it by feature. Never set its time by hand to a future one. When `main` gains a newer migration first, rename yours to the current UTC time.
- A migration on `main` is frozen. Correct it with a new migration.
- Before a branch merges, keep one migration file per feature and amend it in place.
- Regenerate the database types after every schema change.
- Write seeds in TypeScript. Create an Auth user through the Admin API, never with raw SQL.
- Never query inside a loop over the rows of another query. Fetch related rows in one batch.
- Read a list that can pass 1,000 rows with `readAll`. Read rows by a list of ids with `readByIds`. A longer answer loses rows, and a long `.in()` list makes the request URL too long.
- A policy that depends on a parent row looks up that row by id with `exists`. Never compare with a list of all readable parents ([ADR-0052](../adr/0052-policies-look-up-the-parent-row.md)).
- Read the [data-model pages](../data-models/README.md) before you change a table, a policy or a function. Change the page in the same pull request.

## Agent tools

A tool gives the agent the most useful information in the fewest calls. Each model call and each tool call uses one of the run's limited steps ([ADR-0006](../adr/0006-agent-runs.md)). A run that uses them all ends with no reply.

- Return what the agent needs for its next decision. A tool that reads a parent, such as a lesson, also says which parts exist, so the agent never probes for a part that is absent.
- When a task can name several items, take a list and handle it in one call.
- Read the batch with a fixed number of queries, whatever its size.
- Cap the result. Past the cap, return one page and the argument that reads the next.
- Name each item that the tool could not find or read.
- An error says what the agent can do next, such as "This lesson has no slides. Read the video." It never reveals that something exists which the member may not read.
- For a large group, return facts and counts, and point to a tool that pages through its items.
- Say in the tool's description what one call returns and how to read the rest.
- Test one call with many items, and a result past the cap.
- When an eval case ends in `step_limit`, read the run's steps and fix the tool or the skill first. Raise the step limit last.

These rules apply to a new tool and to a tool you change.

## Commands

- Check the `scripts` of `package.json` before you type a raw CLI command.
- Run only the narrow command for what you changed. CI runs the full set.
- CI skips the integration, browser and image jobs for a pull request that changes only planning files and pages the app does not ship. `docs/features/` and `docs/workflows/` ship in the image, so they count as code. `scripts/docs-only.sh` holds the rule.
- CI installs the command-line tool on macOS only on a pull request that can change the tool. A new version number alone does not count. `main` and a release skip macOS. `scripts/cli-changed.sh` holds the paths.

## React Doctor

`pnpm check:react` must report no problem. That is a score of 100.

- Fix the code first. Split a component that is too complex by what it shows.
- Suppress a report only when it is wrong here or the code is deliberate. Put `// react-doctor-disable-next-line react-doctor/<rule> -- <reason>` directly above the reported line. In JSX, use `{/* */}`.
- Never turn a rule off, and never add a file to `ignore` in `doctor.config.json` to pass. That list holds only code that never reaches a member.
- Upgrade React Doctor in its own pull request, with the fixes for its new rules.
- `pnpm exec react-doctor why <file>:<line>` explains a report. `pnpm exec react-doctor --score` prints the score. It sends the repository name, the commit and the reports to react.doctor.

## Interface text

- Add every new message key to every locale file, in `camelCase`, grouped by feature.
- A parity element in a test or a mock names a message key, never a literal string.
- In `vi.json`, write "xóa", "hóa" and "khóa", with the tone mark on the `o`.
- One concept has one Vietnamese term in every screen.

## Comments

- A comment says why this, why here, or why not the obvious alternative.
- A comment never narrates history, restates the code or restates a library's behavior.
- Keep a file comment under 150 words, a function comment under 100, and a line comment under 15. Move longer text to a doc and link it.
- Never cite a dependency's internal file or line. Cite its contract: an environment variable, a config key, a CLI command.

## Studio mocks

The mock studio is a dev-only area at `/studio`. It shows whole screens with fixed data, before any data is wired.

- A story that adds or changes a screen first adds or updates its mock.
- One mock is one whole screen: one folder and one `page.tsx`, built from the real app components.
- A mock uses typed fixtures in its own `_data/` folder. It makes no network call and runs no Server Action.
- A mock renders each state of its screen, selected by `?state=`: empty, loading, error and success.
- `app/studio/screens.ts` lists every mock. The studio's start page reads that list.
- The studio does not exist in a production build.
- Production code never imports from `app/studio/`. The studio can import production components.
- The production screen matches its mock in four things: the fields and their order, the states, the message keys and the main component structure.
- A builder who thinks the mock is wrong stops and reports it. The mock changes first, then the screen.
- Naming, action and test-location rules above do not apply inside `app/studio/`.

## Documents

- A rule has one home: meaning in `docs/features/`, business flows in `docs/workflows/`, operator commands in `docs/operator-guide/`, decisions in `docs/adr/`, table contracts in `docs/data-models/`. Other pages link to it.
- Feature, workflow, ADR and data-model pages name no other product. Research pages can.
