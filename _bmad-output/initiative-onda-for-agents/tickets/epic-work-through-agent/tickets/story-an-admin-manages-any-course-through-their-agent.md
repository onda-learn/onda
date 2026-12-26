---
id: 6
type: story
title: "An admin manages any course through their agent"
parent: epic-work-through-agent
covers: [E14-REQ-84, E14-REQ-85, E14-REQ-86, E14-REQ-87, E14-REQ-88, E14-REQ-89, E14-REQ-90, E14-REQ-91]
okrs: [OKR-9]
invariants: [INV-12, INV-15]
context:
  - _bmad-output/initiative-onda-for-agents/tickets/epic-work-through-agent/arch-epic-work-through-agent/arch-epic-work-through-agent.md
  - _bmad-output/initiative-onda-for-agents/arch-spine-onda-for-agents/arch-spine-onda-for-agents.md
  - docs/features/courses.md
  - docs/workflows/manage-course.md
  - docs/operator-guide/manage-courses.md
  - docs/development-guide/implementation-rules.md
after: [5]
refined: true
hitl: false
risk: medium
---

# An admin manages any course through their agent

## Description

An admin's agent approves or declines a request to open a course, features a course, and disables or enables one. No admin task on a course needs the operator any more.

## Requirements

- **E14-REQ-84 — Requests:** WHEN an admin's tool asks, the API shall list the waiting requests to open a course, the oldest first.
- **E14-REQ-85 — Approve:** WHEN an admin's tool approves a request, the API shall open that course to everyone.
- **E14-REQ-86 — Decline:** WHEN an admin's tool declines a request with a note of 1 to 500 characters, the API shall keep the audience and store the note.
- **E14-REQ-87 — Feature:** WHEN an admin's tool features a course or removes the mark, the API shall store it.
- **E14-REQ-88 — Disable:** WHEN an admin's tool disables a published or an unpublished course with a note of 1 to 500 characters, the API shall disable it.
- **E14-REQ-89 — Enable:** WHEN an admin's tool enables a disabled course, the API shall set it to unpublished.
- **E14-REQ-90 — Not an admin:** IF a tool asks for an admin task and its member is no admin, THEN the API shall refuse it.
- **E14-REQ-91 (OKR-9) — Operator guide:** The operator guide shall hold no course task that needs a database edit.

## Invariants & Boundaries

- INV-12 — Same rules.
- INV-15 — Version check.
- Must not change: an admin opens a course only after its owner asked.
- Must not change: an admin does not edit the content of someone else's course.
- Out: account tasks, which belong to E15.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E14-REQ-84 | Two waiting requests | Both, the oldest first | Integration test |
| E14-REQ-85 | Approve; approve a course with no request | Every member finds the course; the second is refused | Integration test |
| E14-REQ-86 | Decline with a note of 0, 1, 500 and 501 characters | Refused, stored, stored, refused. The audience stays. | Integration test |
| E14-REQ-87 | Feature a course and remove the mark | Stored both times | Integration test |
| E14-REQ-88, E14-REQ-89 | Disable a published and an unpublished course, then a draft; enable | Disabled with its note; the draft is refused; then unpublished | Integration test |
| E14-REQ-90 | Each task as a member, as the course's owner, and as an admin whose right was revoked | `not_admin` | Integration test |
| E14-REQ-91 | Read the operator guide | No course task needs a database edit | Review |
| E14-REQ-85, E14-REQ-88 | A new agent with the skill does each task | It asks before it disables a course | Session with a new agent |

Verify: As an admin through the tool, approve the request of story 5: every member then finds the course. Feature it, then disable it with a note: its owner cannot publish it until the admin enables it. Decline a second request: its owner reads the note. A member who is no admin is refused each task. The operator guide names no course task that needs a database edit.

## References

- design — _bmad-output/initiative-onda-for-agents/tickets/epic-work-through-agent/arch-epic-work-through-agent/arch-epic-work-through-agent.md (AD-30)
- architecture — _bmad-output/initiative-onda-for-agents/arch-spine-onda-for-agents/arch-spine-onda-for-agents.md (AD-14, AD-15)
- feature — docs/features/courses.md
- workflow — docs/workflows/manage-course.md
- operator guide — docs/operator-guide/manage-courses.md
- convention — docs/development-guide/implementation-rules.md

## Notes

- The page Manage courses in Studio leaves the operator guide, and the workflow Manage a course moves from the operator to the owner and the admin.
