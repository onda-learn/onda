---
type: initiative
title: Onda for agents
parent: none
okrs: [OKR-8, OKR-9]
sources:
  - _bmad-output/initiative-onda-for-agents/prd-onda-for-agents/prd-onda-for-agents.md
companions:
  - _bmad-output/initiative-onda-for-agents/prd-onda-for-agents/prd-onda-for-agents.md
  - _bmad-output/initiative-onda-for-agents/arch-spine-onda-for-agents/arch-spine-onda-for-agents.md
  - _bmad-output/initiative-onda-for-agents/arch-spine-onda-for-agents/spike-member-token.md
risk: high
---

# Onda for agents

## Description

A member lets an AI agent that they run outside Onda build lessons and courses for them. Onda gains a public API, a command-line tool and a skill. It gains one new right: an admin invites and suspends members. The [PRD](prd-onda-for-agents/prd-onda-for-agents.md) holds the scope, and the [architecture spine](arch-spine-onda-for-agents/arch-spine-onda-for-agents.md) holds the shared decisions.

## Outcome

A person builds a real course through their own agent, and no one edits the database.

## OKRs

The [PRD](prd-onda-for-agents/prd-onda-for-agents.md#okrs) holds how to check each one. The maintainer runs the checks.

| ID | Measure | Baseline | Passable | Good | Excellent | Owning Children |
| --- | --- | --- | --- | --- | --- | --- |
| OKR-8 | Course by agent | Not possible | The maintainer's agent builds a course with the content of the starter course on a new installation: three lectures and eleven lessons | One person outside the project team builds a three-lesson course from their own material within 60 minutes, with the guide alone | Three of three such people succeed | E14, E15, E16 |
| OKR-9 | No hand edits | Every video file and every change in Manage a course | No lesson task needs the operator | No task of a course owner needs the operator | No admin task on a course needs the operator | E15, E16 |

Counter-measure for OKR-8: a lesson that breaks the [publication rules](../../docs/features/lesson-publication.md#publication-rules) fails the session.

## Capabilities

| ID | Capability / Workstream | Owning Children | OKRs Moved |
| --- | --- | --- | --- |
| CAP-15 | Agent access. A member's agent acts in an installation as that member | E14 | OKR-8 |
| CAP-16 | Lessons by agent. Delivers lesson creation (CAP-2) of V1 without a form | E15 | OKR-8, OKR-9 |
| CAP-17 | Courses by agent. Delivers course assembly (CAP-8) and the management tasks of course audience (CAP-14) of V1 | E16 | OKR-8, OKR-9 |
| CAP-18 | Accounts by agent. An admin looks up, invites, suspends and reactivates members | E17 | None |
| E14 | Connect an agent | epic-work-through-agent | OKR-8 |
| E15 | Write a lesson with an agent | epic-work-through-agent | OKR-8, OKR-9 |
| E16 | Build a course with an agent | epic-work-through-agent | OKR-8, OKR-9 |
| E17 | Manage members with an agent | epic-manage-members-with-agent | None |

## Invariants

The [V1 invariants](../initiative-onda-v1/initiative-onda-v1.md#invariants) still hold. For human approval (INV-9), a member's order to their own agent is the approval.

- **INV-11 — Member identity:** The API shall act as one signed-in member on each request.
- **INV-12 — Same rules:** IF the feature rules deny an action to a member, THEN the API shall refuse that action.
- **INV-13 — No other credential:** The tool shall hold no credential other than the sign-in of its member.
- **INV-14 — One installation:** The tool shall send a sign-in only to the installation that the member named.
- **INV-15 — Version check:** IF an installation is older than a command needs, THEN the tool shall refuse the command and name the needed version.
- **INV-16 — Stable contract:** The API shall keep each released operation of a version working across upgrades.

## Done when

- OKR-8 reaches Passable: the maintainer's agent builds the starter-content course on a new installation, with a recorded session, and no lesson breaks a publication rule.
- OKR-9 reaches Good: the operator guide holds no lesson task and no course-owner task that needs a database edit.
- Every operation has an integration test for each kind of caller, and each denial of the feature pages is refused through the API (INV-12).
- A tool on an older installation refuses a newer command and names the needed release (INV-15).
- The feature and workflow pages state as built what the epic shipped.

## Boundaries

- Later: reports, then an MCP server.
- Non-goal: removal of a member, recovery emails, admin rights and the sign-up domain list. They stay with the operator.
- Non-goal: an identity for the agent itself. An agent has no account, no role and no key of its own.
- Non-goal: a second set of permissions for the API. The new admin right is a feature rule, the same on every channel.
- Non-goal: a replacement for the learner screens or for Mây.
- Non-goal: a way for a member to see or end a tool's access from Onda (OQ-20).
- Touch point: the sign-in service — creates and ends a tool's session; owner: E14.
- Touch point: private file storage — takes a picture or a video through a signed link; owner: E15.
- Touch point: video hosts — a lesson keeps a link to a video; owner: E15.
- Touch point: the learner screens — the author tries a draft there; no epic changes them.

## References

- prd — _bmad-output/initiative-onda-for-agents/prd-onda-for-agents/prd-onda-for-agents.md, section Epic map
- companion — _bmad-output/initiative-onda-for-agents/arch-spine-onda-for-agents/arch-spine-onda-for-agents.md
- companion — _bmad-output/initiative-onda-for-agents/arch-spine-onda-for-agents/spike-member-token.md
- adr — docs/adr/0049-public-api-for-member-agents.md
- feature — docs/features/agent-access.md
- workflow — docs/workflows/connect-agent.md, docs/workflows/build-course-with-agent.md
- convention — docs/development-guide/implementation-rules.md

## Notes

- Decision (2026-12-26): Adopted the draft PRD and the draft architecture spine at the maintainer's request to slice. Both stay drafts until their assumptions are confirmed.
- Decision (2026-12-26): The maintainer put E14, E15 and E16 of the PRD Epic map in one epic, `epic-work-through-agent`. A story is a user story: one value that can be delivered. The requirement ids keep their PRD epic number.
- Decision (2026-12-26): Six thin stories in one lane, because every story adds to the tool and the skill. Each is detailed after the `arch-epic`.
- Decision (2026-12-26): The maintainer added accounts by agent (CAP-18, E17) as an epic of its own, `epic-manage-members-with-agent`. An admin invites and suspends members. This answers OQ-17: an agent never acts as the operator.
- Assumption: The bands of OKR-8 and OKR-9 are the PRD's proposal. The maintainer has not confirmed them.
- Assumption: The maintainer accepts the cost of a stable contract (INV-16) before 1.0.
- Open question: OQ-18 — Does V1 now say that an agent does the tasks it left to "the next initiative"? Owner: maintainer, before the PRD is final.
- Open question: OQ-21 — Does a hosted sign-in service allow the write that ends a session? Owner: E14, before its first release.
