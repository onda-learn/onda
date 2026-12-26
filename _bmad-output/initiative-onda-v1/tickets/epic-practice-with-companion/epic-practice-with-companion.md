---
type: epic
title: Practice with a companion
parent: initiative-onda-v1
covers: [CAP-4, E04]
okrs: [OKR-7, OKR-1, OKR-4]
invariants: [INV-5, INV-7, INV-9]
sources:
  - _bmad-output/initiative-onda-v1/initiative-onda-v1.md
refined: true
risk: medium
---

# Practice with a companion

## Description

A member asks Mây about a lesson and gets a different example based on a previous difficulty, within their own permissions. The worker, the agent runtime, its telemetry and its guardrails ship with this epic.

## Outcome

A member gets a different example based on a previous difficulty, within their own permissions.

## Invariants

- **INV-5 — Private conversations:** Onda shall keep each member's companion conversations private from other members, including managers.
- **INV-7 — AI access:** Onda shall restrict each AI action to the requesting member's permissions.
- **INV-9 — Human approval:** Onda shall require an authorized person's approval before an agent publishes content.

## Done when

- The PRD check for this epic passes: see the PRD Epic map.

## Boundaries

- Non-goal: the authoring agent, document ingestion and the agent workspace.
- Product rules: docs/features/companion.md. Decisions: ADR-0004, 0006, 0008, 0021, 0022.


## References

- parent — _bmad-output/initiative-onda-v1/initiative-onda-v1.md, section Capabilities
- prd — _bmad-output/initiative-onda-v1/prd-onda-v1/prd-onda-v1.md, section Epic map
