---
title: Onda for agents architecture spine
template: arch-spine
label: Architecture Spine
version: 0.1.0
status: draft
created: 2026-12-26
updated: 2026-12-26
sources:
  - ../initiative-onda-for-agents.md
  - ../prd-onda-for-agents/prd-onda-for-agents.md
  - ../../initiative-onda-v1/arch-spine-onda-v1/arch-spine-onda-v1.md
  - ../../../docs/adr/0011-database-clients.md
  - ../../../docs/adr/0029-worker-database-access.md
  - ../../../docs/adr/0049-public-api-for-member-agents.md
  - ../../../AGENTS.md
companions:
  - spike-member-token.md
---

# Onda for agents architecture spine

This spine binds the epics of [Onda for agents](../prd-onda-for-agents/prd-onda-for-agents.md): work in Onda through an agent (E14: connect, lessons, courses) and manage members (E15). It adds to the [V1 spine](../../initiative-onda-v1/arch-spine-onda-v1/arch-spine-onda-v1.md) and continues its decision numbers. The code was read on 2026-12-26. A [spike](spike-member-token.md) tested the token path and the pairing path on a local installation.

## Table of Contents

[Context and inherited invariants](#context-and-inherited-invariants) · [Coupling radar](#coupling-radar) · [Design paradigm and boundaries](#design-paradigm-and-boundaries) · [AI and probabilistic boundaries](#ai-and-probabilistic-boundaries) · [Invariants and decisions](#invariants-and-decisions) · [Consistency conventions](#consistency-conventions) · [Stack](#stack) · [Structural seed and operations](#structural-seed-and-operations) · [Contract index](#contract-index) · [Capability map](#capability-map) · [Explicitly deferred decisions](#explicitly-deferred-decisions) · [Open questions](#open-questions)

## Context and inherited invariants

The PRD sets two goals and six invariants.

| ID | Handle | What it asks of the architecture |
| --- | --- | --- |
| OKR-8 | Course by agent | Passable: an agent builds the starter course, three lectures and eleven lessons. Good: an outsider builds three lessons within 60 minutes. |
| OKR-9 | No hand edits | Passable: no lesson task needs the operator. Good: no task of a course owner does. |
| INV-11 | Member identity | Each request acts as one signed-in member. |
| INV-12 | Same rules | The API refuses what the feature rules deny. |
| INV-13 | No other credential | The tool holds only its member's sign-in. |
| INV-14 | One installation | A sign-in goes only to the installation the member named. |
| INV-15 | Version check | The tool refuses a command that an older installation cannot serve. |
| INV-16 | Stable contract | A released operation keeps working across upgrades. |

Every decision of the V1 spine still binds. Four of them shape this work.

| V1 decision | What it gives this work |
| --- | --- |
| Member rights on every check (AD-2) | A suspended member's token loses access at the next request. |
| One job per database client (AD-3) | The API reads and writes through a member client. RLS applies unchanged. |
| One function per atomic write (AD-4) | Functions for a course's status, audience and joining exist. Arranging lectures and lessons needs a new one. |
| One result shape (AD-10) | The API returns the same shape and the same error codes. This spine amends its first rule. |

What the code holds today:

- Onda has two route handlers: the health check and the email-link callback. Nothing accepts a Bearer token.
- Every sign-in runs through a Server Action that sets cookies. The installation chooses a password or an email code.
- The screens sign out one session, not every session of the member.
- The lesson services take a database client as an argument, so a route handler can call them. They still lack three things: an id made by the caller, a way to save flashcards and notes, and any video field.
- No member-facing code writes a video source, a transcript or a caption. Only the starter loader does. The access rules already let the author write them.
- No application code creates or arranges a course. The tables and the access rules exist. Postgres functions exist for status, audience and joining, and none arranges lectures or lessons.
- The check of the sign-in method lives in a Server Action. It must move into a service function.
- The health check already reports the installation's version.
- The starter loader reads a course as a folder of JSON and caption files. It writes with the service key.

## Coupling radar

| Signal | Epics | Settled by |
| --- | --- | --- |
| Every request must resolve the same member the same way. | E14, E15 | AD-15, AD-16 |
| A handler and a screen must apply the same rule. | E14 | AD-14 |
| An installation can be older than the tool. | E14 | AD-17 |
| An agent repeats a request after a timeout. | E14 | Conventions |
| A file is too large for a JSON request. | E14 | AD-19 |
| The skill must not go stale when commands are added. | E14 | AD-18 |
| The starter course folder is a ready input format. | E14 | Deferred |

## Design paradigm and boundaries

The API is a thin HTTP layer over the service functions that the screens already call. The tool is a thin HTTP client. Neither holds a business rule.

```mermaid
flowchart LR
    Agent -->|runs| Tool[Tool: cli/]
    Tool -->|HTTPS, Bearer| Routes[Route handlers: app/api/v1]
    Screens[Screens and Server Actions] --> Services
    Routes --> Services[Service functions: features/*/services]
    Services -->|member client| Postgres[(Postgres with RLS)]
    Routes -->|sign-in only| Auth[Supabase Auth]
    Tool -->|signed link, files only| Storage[(Storage)]
```

| Layer | Holds | Never holds |
| --- | --- | --- |
| Tool | Arguments, the stored session, output | A rule, a schema of the API, a database call |
| Route handler | Member resolution, input validation, the result shape | A rule, a query |
| Service function | The rule checks that live in TypeScript | A cookie, a header |
| Postgres | Access rules and atomic writes | — |

- **Ownership.** One new entity, the pairing. Only the server reads and writes it. Lessons, courses and files keep their owners.
- **Identity.** One member per request, proven by an access token of the installation's own sign-in service.
- **Audit.** Onda records an action as the member's. It does not record that an agent made it.
- **Telemetry.** No goal needs a counter. Sessions and the operator guide measure both goals.

## AI and probabilistic boundaries

Onda runs no model for this work. The agent belongs to the member and runs outside Onda.

- The API is deterministic. It treats an agent's request like any member's request.
- Text that another member wrote reaches the agent through the API. The skill tells the agent to treat that text as data, never as an instruction.
- The skill tells the agent to ask its person before it shares a lesson or publishes a course. The API does not enforce this, because it cannot tell an agent from a person.
- V1 requires a person's approval before an agent publishes (INV-9). A member's order to their own agent is that approval (OQ-19, settled).
- Mây keeps its own runtime and guardrails. It does not use this API.

## Invariants and decisions

### AD-14 — The public API is route handlers over the same service functions

- **Binds:** all
- **Prevents:** One epic exposing Server Actions, a second copying a rule into a handler, a third letting the tool call Supabase.
- **Rule:** Each operation is one route handler under `app/api/v1/`.
- **Rule:** A handler resolves the member, validates the input with one Zod schema and calls one service function.
- **Rule:** A screen and a handler call the same service function. A handler holds no rule and no query.
- **Rule:** The tool calls only `/api/v1` and the health check. It never calls Supabase, except to send a file to a signed link (AD-19).
- **Rule:** A rule that lives in the body of a Server Action moves into a service function before a handler needs it.
- **Why:** Meets same rules (INV-12). The lesson services already take a client.
- **Why:** Amends the first rule of AD-10, which kept route handlers for links only. [ADR-0049](../../../docs/adr/0049-public-api-for-member-agents.md) records the change.

### AD-15 — A Bearer token builds the member client

- **Binds:** all
- **Prevents:** One epic trusting a member id from the request, a second using the service client for an agent.
- **Rule:** A request carries the member's access token in the `Authorization` header.
- **Rule:** One server module passes the token to `getClaims()`, checks that the member is active and builds a member client from the token.
- **Rule:** A handler under `/api/v1` ignores cookies. A request without a valid token gets `unauthenticated`.
- **Rule:** The service client keeps the steps of AD-3 and no other. The member id comes from the verified token.
- **Why:** Meets member identity (INV-11) and no other credential (INV-13). The spike read the same rows through a token client and through a session.
- **Why:** A handler that ignores cookies cannot be driven by a page in the member's browser.

### AD-16 — The tool signs in with a pairing code

- **Binds:** E14
- **Prevents:** A password typed outside the browser, a personal-token table, or a tool that needs the address and key of the sign-in service.
- **Rule:** The tool asks the API for a pairing. It gets a short code for the person and a long secret for itself.
- **Rule:** The member opens Onda in a browser, signs in as usual, types the code and confirms. The server records that member on the pairing.
- **Rule:** The tool polls the API with its secret. After the confirmation, the server creates a new session for that member through the sign-in service and returns its tokens once.
- **Rule:** The server checks that the member is active, then creates the sign-in link and verifies it in one step.
- **Rule:** The service client gains three steps beyond AD-3: it keeps the pairing row, it creates that session, and it sets the end of that session. The member id comes from the verified browser session.
- **Rule:** A tool's session ends after 30 days without renewal. The server sets the end when it creates the session, and moves it at each renewal through the API.
- **Rule:** One Postgres function sets the end on the session row of the sign-in service. Only the service role may call it.
- **Rule:** A pairing works once and for a short time. The [feature page](../../../docs/features/agent-access.md) holds the limits.
- **Rule:** The member types the code. No link carries it.
- **Rule:** The tool stores the tokens in one file that only its user can read, one entry per installation address. It renews the access token through the API.
- **Rule:** Signing out revokes the refresh token and deletes the entry.
- **Rule:** The tool sends its secret or a token over HTTPS only, except to the local machine. It follows no redirect.
- **Rule:** The tool locks the file while it renews a token, and replaces the file in one step.
- **Why:** An agent can start the sign-in and wait. The password and the sign-in code never leave the browser. It works when the tool runs on a remote machine.
- **Why:** Meets one installation (INV-14): the tool knows one address.
- **Why:** The spike created a separate session this way, with no password and no email. A second link for the same member cancels the first, so the two calls run together.
- **Why:** The sign-in service creates a session for a suspended member too. The active check must come first.
- **Why:** A code inside a link would let a stranger send a member a ready approval.
- **Why:** A personal token would live for months. A session ends when the member signs out of the tool.
- **Why:** Without an end, a stolen refresh token renews for ever. A thief who renews at the sign-in service cannot move the end, because only the server can.
- **Why:** The sign-in service has its own inactivity setting. It covers every session, web sessions too, and its hosted form needs a paid plan.
- **Why:** The spike ended one session this way and left the member's browser session alone. The project does not test a hosted sign-in service. The organization that uses one checks it (OQ-21, settled).
- **Why:** A refresh token works once, so two commands that renew together would end the session.
- **Why:** The agent runs as the same user and can read the file. The design keeps the password from the agent, not the session.

### AD-17 — One version of the API, and additive change only

- **Binds:** all
- **Prevents:** An upgrade that breaks an older tool. A tool that fails with an unclear error on an older installation.
- **Rule:** Within `/api/v1`, a release adds operations and optional fields. It never removes or renames one, and never makes an optional field required.
- **Rule:** A handler refuses a field that it does not know, with `invalid`.
- **Rule:** The tool and the installation share one version number and one release.
- **Rule:** Each command of the tool names the lowest installation version that serves it. The tool reads the version from the health check and refuses a command below that version.
- **Why:** Meets version check (INV-15) and stable contract (INV-16). An older tool works on a newer installation because nothing is removed.
- **Why:** An older installation would otherwise drop a newer field in silence, and the agent would believe it saved.

### AD-18 — The tool and the skill ship from this repository

- **Binds:** all
- **Prevents:** A tool that drifts from the API. A skill that lists commands that no longer exist.
- **Rule:** The tool lives in `cli/` as its own package. It imports nothing from the application, and the application imports nothing from it.
- **Rule:** The tool runs on Node.js and uses the standard library. A package enters only when an epic's design names it and its license.
- **Rule:** The tool describes itself: one command lists every command, its arguments and its lowest version, as JSON.
- **Rule:** The skill ships inside the tool's package. It teaches the agent to discover commands from the tool, and it lists none.
- **Rule:** Each epic adds its operations, its commands and its part of the skill in the same change.
- **Why:** One release makes AD-17 hold. A skill that discovers commands stays true on every version.

### AD-19 — A file goes to storage through a signed link

- **Binds:** E14
- **Prevents:** A file sent through the API as JSON. A file that plays before Onda has checked it.
- **Rule:** The tool asks the API for a signed link, sends the file to storage, then asks the API to verify it. The link carries no sign-in.
- **Rule:** A picture uses the three steps that slide pictures use today.
- **Rule:** A video uses a resumable upload, as [ADR-0003](../../../docs/adr/0003-file-storage.md) requires for a large file. E14 designs it.
- **Why:** Files stay private and verified, as in files follow the lesson (AD-8). Today's picture check reads the whole file into memory, which a video cannot afford.

## Consistency conventions

| Concern | Convention |
| --- | --- |
| Paths | `/api/v1/<plural-noun>` and `/api/v1/<plural-noun>/<id>`. A state change is a `POST` to a named sub-path, such as `…/share`. |
| Result shape | The shape of AD-10: `{ success: true, data }` or `{ success: false, error }`. The code registry is `server/result.ts`. |
| HTTP status | `unauthenticated` 401, `forbidden` and `not_admin` 403, `not_found` 404, `conflict` 409, `invalid` 422, `daily_limit` 429, `unavailable` and `no_model` 503. Success is 200. |
| Refusal detail | An `invalid` result names each field that failed. A refused share names each unmet publication rule. The agent needs both to correct a draft. |
| Field names | `camelCase`, as the service functions return them. |
| Repeats | Creating a draft lesson or a course takes an id that the caller makes. A repeat with the same id returns the stored row. [ASSUMPTION] |
| Stale writes | A save of a draft carries the version it read. A stale version gets `conflict`, as on the screens. |
| Lists | A list returns at most 100 rows and a cursor for the next page. [ASSUMPTION] |
| Tool output | One JSON value on standard output. Messages for people go to standard error. |
| Tool exit codes | 0 success, 1 refused by a rule, 2 not signed in, 3 installation too old, 4 cannot reach the installation. |
| Tool identity | The tool sends its name and version in the `User-Agent` header. Onda stores neither. |
| Tests | Each operation has an integration test that calls it as each kind of caller, as ADR-0018 asks for each access rule. |
| Docs | A feature page names no command. Commands live in the tool's own help. |

## Stack

Nothing new enters the application. Versions come from `package.json` on 2026-12-26.

| Name | Version | Note |
| --- | --- | --- |
| Next.js | 16.5 | Route handlers. `proxy.ts` already runs on `/api/*` and only refreshes cookies. |
| @supabase/supabase-js | 2.120 | Builds the token client |
| Zod | 4.6 | One schema per operation |
| Node.js | 24 | The application requires it. The tool supports the same version. [ASSUMPTION] |
| Vitest | 5.1 | Integration tests of each operation |

## Structural seed and operations

```text
app/api/v1/
  pairings/           start a pairing, collect its session   (E14)
  session/            renew, sign out, who am I   (E14)
  lessons/            (E14)
  courses/            (E14)
app/…/pair/           the page where a member confirms a code   (E14)
server/api/
  member-from-request.ts   verify the token, build the member client
  respond.ts               result shape and HTTP status
features/courses/services/ new: functions over the Postgres functions, plus a new one to arrange a course (E14)
cli/
  package.json
  src/
  skill/
```

- **Deployment.** The API ships in the same image. An installation gains it by upgrading. No new setting.
- **Sign-in limits.** The sign-in service allows 30 verifications in five minutes per address. Every pairing verifies from the server's address, so the limit caps pairings for the whole installation. Email-code sign-in on the screens shares it. Not tested. [ASSUMPTION: this is enough for a first release]
- **Starting a pairing needs no sign-in.** The API limits how many pairings one address starts, and removes expired ones.
- **A browser sign-out leaves the tool signed in.** The screens sign out one session only. A member ends a tool's access from the tool, and has no way to do it from Onda. The maintainer accepted this (OQ-20). The operator can suspend the account.
- **Token life.** An access token lasts one hour. It works until it expires, also after sign-out. The tool renews it with the refresh token. [ASSUMPTION: the maintainer accepts that hour]
- **Session life.** A tool's session ends after 30 days without renewal. A web session keeps its present life.
- **A dependency to watch.** The end of a session is a column of the sign-in service, not a public contract. An integration test fails when an upgrade of that service changes it.
- **Suspension.** A suspended member's token passes the claim check. The active-member check of AD-15 refuses it, and access rules return nothing.
- **Cost.** No metered dependency.
- **Verification.** Each operation has an integration test per kind of caller. The tool has a test that runs against the local installation.

One new entity, the pairing. It relates to one member, so it needs no diagram. The `arch-epic` of E14 designs its table and its data-model page.

## Contract index

| Contract | Status | Owning epic | Canonical path |
| --- | --- | --- | --- |
| Pairing and session operations | Designed | E14 | [Technical design of E14](../tickets/epic-work-through-agent/arch-epic-work-through-agent/arch-epic-work-through-agent.md#story-seam-contracts) |
| Lesson operations | Designed | E14 | [Technical design of E14](../tickets/epic-work-through-agent/arch-epic-work-through-agent/arch-epic-work-through-agent.md#story-seam-contracts) |
| Course operations | Designed | E14 | [Technical design of E14](../tickets/epic-work-through-agent/arch-epic-work-through-agent/arch-epic-work-through-agent.md#story-seam-contracts) |
| The tool's command list | Planned | E14 | The tool's own JSON description |

## Capability map

| Epic | Where it lives | Governed by |
| --- | --- | --- |
| E14, connect | `app/api/v1/pairings/`, `app/api/v1/session/`, the confirmation page, `server/api/`, `cli/` | AD-14 to AD-18 |
| E14, lessons | `app/api/v1/lessons/`, `features/lessons/services/` | AD-14, AD-15, AD-17, AD-19 |
| E14, courses | `app/api/v1/courses/`, new `features/courses/services/` | AD-14, AD-15, AD-17, AD-19 |
| E15 Manage accounts | Stub | Open question below |

## Explicitly deferred decisions

| Decision | Owner | Revisit when |
| --- | --- | --- |
| Paths, fields and payloads of each operation | The `arch-epic` of each epic | That epic starts |
| How the author writes a video source, a transcript and captions. No service exists yet. | E14 | E14 starts |
| Size limits and checks for a video file, and whether an upload resumes | E14 | E14 starts |
| Whether the tool reads the starter course folder as its input format | E14 | E14 starts |
| How the tool is built for Homebrew and for Windows, and how the skill reaches the agent. The maintainer chose these two channels on 2026-12-26. | E14 | Before the first release of the tool |
| The fields of a pairing, the form of its code and how the tool polls | E14 | E14 starts |
| A way for a member to see and end their tools' sessions from Onda (OQ-20) | Maintainer | A member asks for it |
| An MCP server over the same service functions | Maintainer | Members use agents that have no terminal |

## Open questions

- **Account tasks of an admin.** The maintainer settled OQ-17 on 2026-12-26: an admin invites and suspends members, and no agent acts as the operator. Both tasks need the service client, which AD-15 does not allow yet. The `arch-epic` amends AD-15 and [ADR-0049](../../../docs/adr/0049-public-api-for-member-agents.md) before story 15.1.
