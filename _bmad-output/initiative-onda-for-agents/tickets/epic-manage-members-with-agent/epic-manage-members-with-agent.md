---
type: epic
title: Manage members with an agent
parent: initiative-onda-for-agents
covers: [CAP-18, E15]
okrs: []
invariants: [INV-11, INV-12, INV-15, INV-16]
sources:
  - _bmad-output/initiative-onda-for-agents/initiative-onda-for-agents.md
  - _bmad-output/initiative-onda-for-agents/prd-onda-for-agents/prd-onda-for-agents.md
  - docs/features/account-access.md
  - docs/features/agent-access.md
companions:
  - _bmad-output/initiative-onda-for-agents/arch-spine-onda-for-agents/arch-spine-onda-for-agents.md
after: [epic-work-through-agent]
refined: true
risk: high
---

# Manage members with an agent

## Description

An admin's agent looks up members, invites a person by email, and suspends or reactivates a member. Today only the operator does these tasks, by hand. The right is new for an admin, and [account access](../../../../docs/features/account-access.md#planned-account-tasks-of-an-admin) holds it. The work builds on the sign-in, the tool and the skill of [Work in Onda through an agent](../epic-work-through-agent/epic-work-through-agent.md).

## Outcome

An admin brings a person into Onda and ends a member's access without the operator.

## Invariants

- **INV-11 — Member identity:** The API shall act as one signed-in member on each request.
- **INV-12 — Same rules:** IF the feature rules deny an action to a member, THEN the API shall refuse that action.
- **INV-15 — Version check:** IF an installation is older than a command needs, THEN the tool shall refuse the command and name the needed version.
- **INV-16 — Stable contract:** The API shall keep each released operation of a version working across upgrades.

## Requirements

- **E15-REQ-01 — Members:** WHEN an admin's tool asks, the API shall list the members with their status and role, with a search by name or email.
- **E15-REQ-02 — Invite:** WHEN an admin's tool invites an email address, Onda shall send that person the invitation that the operator's invitation sends today.
- **E15-REQ-03 — Known address:** IF the address already has an account, THEN the API shall refuse the invitation and say so.
- **E15-REQ-04 — Suspend:** WHEN an admin's tool suspends a member, Onda shall end that member's access at their next request.
- **E15-REQ-05 — Reactivate:** WHEN an admin's tool reactivates a suspended member, Onda shall restore that member's access.
- **E15-REQ-06 — Own account:** IF an admin's tool suspends its own member, THEN the API shall refuse it.
- **E15-REQ-09 — Another admin:** IF an admin's tool suspends a member who is an admin, THEN the API shall refuse it.
- **E15-REQ-07 — Not an admin:** IF a tool asks for an account task and its member is no admin, THEN the API shall refuse it.
- **E15-REQ-08 — Ask first:** The skill shall tell the agent to ask its member before it invites or suspends anyone.

## Story Coverage Matrix

| Story | User story | Requirements Covered | Binding Invariants | OKRs Moved |
| --- | --- | --- | --- | --- |
| **1** | An admin invites and suspends members through their agent | E15-REQ-01, E15-REQ-02, E15-REQ-03, E15-REQ-04, E15-REQ-05, E15-REQ-06, E15-REQ-07, E15-REQ-08, E15-REQ-09 | INV-11, INV-12, INV-15, INV-16 | None |

## Done when

- An admin invites a person through the tool, and that person signs in.
- An admin suspends a member through the tool, and the member loses access at their next request. The admin reactivates them.
- A member who is no admin is refused each task, and an admin cannot suspend their own account or another admin.
- The integration band covers each refusal, for each kind of caller.
- [Account access](../../../../docs/features/account-access.md) states as built what shipped.

## Boundaries

- Non-goal: removal of a member, recovery emails, admin rights and the sign-up domain list. They stay with the operator.
- Non-goal: a screen for these tasks.
- Non-goal: an agent that acts as the operator.
- Touch point: the sign-in service — sends the invitation; owner: this epic.
- Touch point: the sign-in, the tool and the skill; owner: epic-work-through-agent.

## References

- parent — _bmad-output/initiative-onda-for-agents/initiative-onda-for-agents.md, section Capabilities
- prd — _bmad-output/initiative-onda-for-agents/prd-onda-for-agents/prd-onda-for-agents.md, section Epic map
- architecture — _bmad-output/initiative-onda-for-agents/arch-spine-onda-for-agents/arch-spine-onda-for-agents.md (AD-14, AD-15)
- features — docs/features/account-access.md, docs/features/agent-access.md
- workflows — docs/workflows/invite-member.md, docs/workflows/change-member-access.md
- operator guide — docs/operator-guide/manage-accounts.md

## Notes

- Decision (2026-12-26): The maintainer gave an admin the right to look up, invite, suspend and reactivate members, and asked for an epic of its own. This settles OQ-17: no agent acts as the operator.
- Decision (2026-12-26): One story. It waits on the last story of `epic-work-through-agent`, because every story adds to the tool and the skill.
- Decision (2026-12-26): The maintainer decided that an admin cannot suspend another admin. The operator revokes the admin rights first.
- Open question: Inviting and suspending need the service client, which AD-15 limits to the steps of AD-3 and AD-16. An `arch-epic` amends AD-15 and ADR-0049 before the story.
