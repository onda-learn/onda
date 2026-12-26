---
type: epic
title: Connect an agent
parent: initiative-onda-for-agents
covers: [CAP-15, E14]
okrs: [OKR-8]
invariants: [INV-11, INV-12, INV-13, INV-14, INV-15, INV-16]
sources:
  - _bmad-output/initiative-onda-for-agents/initiative-onda-for-agents.md
  - _bmad-output/initiative-onda-for-agents/prd-onda-for-agents/prd-onda-for-agents.md
  - docs/features/agent-access.md
  - docs/workflows/connect-agent.md
companions:
  - _bmad-output/initiative-onda-for-agents/arch-spine-onda-for-agents/arch-spine-onda-for-agents.md
  - _bmad-output/initiative-onda-for-agents/arch-spine-onda-for-agents/spike-member-token.md
refined: true
risk: high
---

# Connect an agent

## Description

A member connects a command-line tool to an installation they name. The tool shows a pairing code, the member confirms it in Onda in a browser, and the tool then acts as that member. This epic opens the public API, the tool and the skill that E15 and E16 add to. [Agent access](../../../../docs/features/agent-access.md) holds the business rules, and [AD-14 to AD-18](../../arch-spine-onda-for-agents/arch-spine-onda-for-agents.md#invariants-and-decisions) hold the design.

## Outcome

A member's agent acts in an installation as that member, and the member's password never reaches it.

## OKRs

The [PRD](../../prd-onda-for-agents/prd-onda-for-agents.md#okrs) holds the bands and the check.

| ID | Measure | Owning Stories |
| --- | --- | --- |
| OKR-8 | Course by agent: the session starts at this sign-in | 1, 3 |

## Invariants

- **INV-11 — Member identity:** The API shall act as one signed-in member on each request.
- **INV-12 — Same rules:** IF the feature rules deny an action to a member, THEN the API shall refuse that action.
- **INV-13 — No other credential:** The tool shall hold no credential other than the sign-in of its member.
- **INV-14 — One installation:** The tool shall send a sign-in only to the installation that the member named.
- **INV-15 — Version check:** IF an installation is older than a command needs, THEN the tool shall refuse the command and name the needed version.
- **INV-16 — Stable contract:** The API shall keep each released operation of a version working across upgrades.

## Requirements

- **E14-REQ-01 — Start a pairing:** WHEN the tool asks an installation for a pairing, the API shall return a code for the member and a secret for the tool.
- **E14-REQ-02 — Notice:** WHEN a signed-in member enters a waiting code, Onda shall state that an outside tool will act as them.
- **E14-REQ-03 — Confirm:** WHEN the member confirms the code, Onda shall record that member on the pairing.
- **E14-REQ-04 — Collect:** WHEN the tool presents the secret of a confirmed pairing, the API shall create a separate session for that member and return its tokens once.
- **E14-REQ-04 — Collect:** WHEN the tool presents the secret of a confirmed pairing, the API shall create a separate session for that member and return its tokens.
- **E14-REQ-06 — Wrong entries:** IF a member enters a wrong code five times, THEN Onda shall refuse the code.
- **E14-REQ-07 — Decline:** IF the member declines the code, THEN the API shall give the tool no session.
- **E14-REQ-08 — Inactive member:** IF a suspended or removed member enters a code, THEN Onda shall refuse to connect the tool.
- **E14-REQ-09 — Secrets stay in the browser:** The pairing shall pass no password and no sign-in code to the tool.
- **E14-REQ-10 — Pairing limit:** IF one address starts more pairings than the limit, THEN the API shall refuse the next pairing.
- **E14-REQ-11 — Who am I:** WHEN a signed-in tool asks, the API shall name the member, their role and the installation's version.
- **E14-REQ-12 — Valid member only:** IF a request carries no valid token of an active member, THEN the API shall refuse it as unauthenticated.
- **E14-REQ-13 — Stored sign-in:** The tool shall keep its tokens in one file that only its user can read, one entry for each installation address.
- **E14-REQ-14 — Named address only:** The tool shall send its secret and its tokens only to the address that the member named, over HTTPS or to the local machine.
- **E14-REQ-15 — No redirect:** IF the installation answers with a redirect, THEN the tool shall stop and send nothing to the new address.
- **E14-REQ-16 — Renewal:** WHEN the tool renews its access, the API shall return new tokens and set the session's end to 30 days later.
- **E14-REQ-17 — Unused tool:** IF a tool's session passes 30 days without renewal, THEN Onda shall refuse to renew it.
- **E14-REQ-18 — Sign out:** WHEN the member signs the tool out, the API shall end renewal for that session.
- **E14-REQ-19 — Forget the sign-in:** WHEN the member signs the tool out, the tool shall delete its entry for that installation.
- **E14-REQ-20 — Browser sign-out:** WHEN a member signs out in the browser, Onda shall keep the sessions of their tools.
- **E14-REQ-21 — Renewals together:** WHEN two commands renew the same session together, the tool shall renew once and keep the session.
- **E14-REQ-22 — Hosted sign-in service:** Onda shall end a tool's session on a hosted sign-in service as on a self-hosted one.
- **E14-REQ-23 — Machine output:** The tool shall write one JSON value to standard output and messages for people to standard error.
- **E14-REQ-24 — Exit codes:** The tool shall exit with a different code for success, a refusal, no sign-in, an old installation and an unreachable installation.
- **E14-REQ-25 — Command list:** WHEN an agent asks, the tool shall list every command with its arguments and its lowest installation version as JSON.
- **E14-REQ-26 — Old installation:** IF the installation is older than a command needs, THEN the tool shall refuse the command and name the needed release.
- **E14-REQ-27 — Unknown fields:** IF a request holds a field that the operation does not know, THEN the API shall refuse the request as invalid.
- **E14-REQ-28 — Skill:** The skill shall teach an agent to discover commands from the tool, to connect and to sign out.
- **E14-REQ-30 — Inactive at collection:** IF the member is no longer active when the tool collects, THEN the API shall create no session.
- **E14-REQ-31 — Inactive at renewal:** IF the tool of a suspended or removed member renews, THEN the API shall refuse the renewal.
- **E14-REQ-29 (OKR-8) — Guide:** The guide shall take a member from no tool to a connected agent without other help.

## Story Coverage Matrix

| Story | Chunky Vertical Slice | Requirements Covered | Binding Invariants | OKRs Moved |
| --- | --- | --- | --- | --- |
| **1** | A member connects the tool with a pairing code | E14-REQ-01 to E14-REQ-15, E14-REQ-23, E14-REQ-24, E14-REQ-27, E14-REQ-30 | INV-11, INV-12, INV-13, INV-14 | OKR-8 |
| **2** | The tool keeps its access and gives it up | E14-REQ-16 to E14-REQ-22, E14-REQ-31 | INV-11, INV-13 | None |
| **3** | An agent finds its way with the skill alone | E14-REQ-25, E14-REQ-26, E14-REQ-28, E14-REQ-29 | INV-15, INV-16 | OKR-8 |

## Done when

- The tool names the member and the installation's version after a pairing, and a signed-out tool can do nothing (PRD check for E14).
- An agent that holds only the skill connects to a local installation and reports the member's name (OKR-8).
- The integration band covers each refusal of E14-REQ-05 to E14-REQ-12, for each kind of caller.
- The session end works on a hosted sign-in service, with a recorded result (OQ-21).
- [Agent access](../../../../docs/features/agent-access.md) and [Connect an agent](../../../../docs/workflows/connect-agent.md) state as built what shipped.

## Boundaries

- Non-goal: a way for a member to see or end a tool's access from Onda (OQ-20).
- Non-goal: an operation on lessons (E15) or courses (E16).
- Non-goal: an MCP server, and a keychain of the operating system for the tokens.
- Non-goal: a link that carries the pairing code.
- Touch point: the sign-in service — one session for each tool, and its end; owner: this epic.
- Touch point: the sign-in screens — the member signs in as today before they enter a code; no change.

## References

- parent — _bmad-output/initiative-onda-for-agents/initiative-onda-for-agents.md, section Capabilities
- prd — _bmad-output/initiative-onda-for-agents/prd-onda-for-agents/prd-onda-for-agents.md, section Epic map
- architecture — _bmad-output/initiative-onda-for-agents/arch-spine-onda-for-agents/arch-spine-onda-for-agents.md (AD-14 to AD-18)
- spike — _bmad-output/initiative-onda-for-agents/arch-spine-onda-for-agents/spike-member-token.md
- adr — docs/adr/0049-public-api-for-member-agents.md
- features — docs/features/agent-access.md, docs/features/account-access.md
- workflow — docs/workflows/connect-agent.md

## Notes

- Decision (2026-12-26): No epic PRD. The initiative PRD, the feature page and the spine settle the rules.
- Decision (2026-12-26): Three stories in one lane. Story 1 proves the riskiest path: a session made from a pairing. Stories 2 and 3 add to the same tool.
- Assumption: How Onda counts five wrong entries (E14-REQ-06) and the limit of E14-REQ-10 are set by the `arch-epic` of this epic.
- Assumption: The role in E14-REQ-11 is member or admin, so an agent knows which tasks its member may do.
- Open question: OQ-21 — Does a hosted sign-in service allow the write that ends a session? Story 2 answers it before the first release.
- Open question: Where does a member get the tool, and under which package name? The `arch-epic` of this epic decides. It blocks story 3.
