---
id: 5
type: story
title: "An owner decides who reads their course through their agent"
parent: epic-work-through-agent
covers: [E14-REQ-80, E14-REQ-81, E14-REQ-82, E14-REQ-83, E14-REQ-94, E14-REQ-95, E14-REQ-96]
okrs: [OKR-9]
invariants: [INV-12, INV-15]
context:
  - _bmad-output/initiative-onda-for-agents/tickets/epic-work-through-agent/arch-epic-work-through-agent/arch-epic-work-through-agent.md
  - _bmad-output/initiative-onda-for-agents/arch-spine-onda-for-agents/arch-spine-onda-for-agents.md
  - docs/features/courses.md
  - docs/workflows/manage-course.md
  - docs/operator-guide/manage-courses.md
  - docs/development-guide/implementation-rules.md
after: [4]
refined: true
hitl: false
risk: medium
---

# An owner decides who reads their course through their agent

## Description

An owner's agent searches members by name or email, adds and removes them, and asks to open the course to everyone. No task of a course owner needs the operator any more.

## Requirements

- **E14-REQ-80 — Add a member:** WHEN the owner's tool adds an active member, the API shall put that member on the course's list.
- **E14-REQ-81 — Remove a member:** WHEN the owner's tool removes a member, the API shall take that member off the list and block their own rejoining.
- **E14-REQ-82 — Course members:** WHEN the owner's tool asks, the API shall list the members of the course.
- **E14-REQ-83 — Ask to open:** WHEN the tool of a published course's owner asks to open it to everyone, the API shall add the request to the admins' list.
- **E14-REQ-94 — Answers:** WHEN the owner's tool reads their course, the API shall return the state of its request to open and each admin's note.
- **E14-REQ-95 — Already a member:** IF the member is already on the list, THEN the API shall change nothing and report success.
- **E14-REQ-96 — Find a member:** WHEN the owner's tool searches by name or email, the API shall list the matching active members.

## Invariants & Boundaries

- INV-12 — Same rules.
- INV-15 — Version check.
- Must not change: a member reads no other member's email anywhere else.
- Must not change: only an admin opens a course to everyone.
- Out: groups, invitations to Onda, and any notice to the member.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E14-REQ-96 | Search by a part of a name with and without accents, and by a whole email | Active members only, with a masked email; no suspended and no removed one | Integration test |
| E14-REQ-96 | Search as a member who does not own the course, and as an admin who does not | Refused | Integration test |
| E14-REQ-96 | Search by a part of an email | No member | Integration test |
| E14-REQ-96 | A search of one character | `invalid` | Integration test |
| E14-REQ-80, E14-REQ-95 | Add a member, twice; add a suspended member | On the list once; success both times; the third is refused | Integration test |
| E14-REQ-81 | Remove a member, who then opens the link of the course | They cannot join by themself. The owner can add them again. | Integration test |
| E14-REQ-82 | List as the owner and as a course member | The names; refused | Integration test |
| E14-REQ-83, E14-REQ-94 | Ask to open a published course, twice; a draft; a course that is open already | The request waits and keeps its place; the others are refused with the reason | Integration test |
| E14-REQ-94 | Read the course after an admin declined | The state and the note | Integration test |

Verify: Through the tool, add one member and remove another. The added member sees the course on Home. An integration test shows that the removed one cannot join again. The request to open the course waits for an admin.

## References

- design — _bmad-output/initiative-onda-for-agents/tickets/epic-work-through-agent/arch-epic-work-through-agent/arch-epic-work-through-agent.md (AD-29, AD-30)
- architecture — _bmad-output/initiative-onda-for-agents/arch-spine-onda-for-agents/arch-spine-onda-for-agents.md (AD-19)
- feature — docs/features/courses.md
- workflow — docs/workflows/manage-course.md
- convention — docs/development-guide/implementation-rules.md
