---
id: 2
type: story
title: "Operators follow a Studio guide for lessons and members"
parent: epic-publish-lesson
covers: [E03-REQ-13, E03-REQ-14]
okrs: []
invariants: [INV-4]
context:
  - docs/workflows/publish-lesson.md
  - docs/workflows/change-admin-access.md
  - docs/workflows/change-member-access.md
  - docs/workflows/remove-member.md
  - docs/features/courses.md
  - docs/adr/0019-studio-authoring.md
  - docs/README.md
after: [1]
refined: true
hitl: true
risk: medium
---

# Operators follow a Studio guide for lessons and members

## Description

After the MVP boundary. One how-to guide gives the operator tested Studio steps for every v0.1 authoring and account task. A person who did not write it runs it once to prove it works.

## Requirements

- **E03-REQ-13.1 — Lesson steps:** The guide shall give Studio steps to load a lesson document, publish it, and delete it with the functions of 2.1 and 3.1.
- **E03-REQ-13.2 — Course steps:** The guide shall give Studio steps to create a course and lecture and place, order and remove a lesson.
- **E03-REQ-13.3 — Refusals:** The guide shall show what a publication refusal looks like and how to fix each named rule.
- **E03-REQ-14.1 — Admin steps:** The guide shall give Studio steps to grant and revoke `is_admin`, including the first admin at setup.
- **E03-REQ-14.2 — Member steps:** The guide shall give Studio steps to create an account, suspend, reactivate and remove a member, and warn against deleting the Auth user.
- **E03-REQ-14.3 — Diataxis:** The guide shall be one how-to page under `docs/`, written with the `diataxis-writer` skill and linked from `docs/README.md`.

## Invariants & Boundaries

- Binding invariants: `INV-4` (publication authority): the guide never tells a non-admin to publish.
- Must not change: the workflows' rules; the guide links to them.

## Verification

Build sequence: `bmad-tea-automate` in red mode writes an ATDD checklist with one manual check per guide task; `bmad-build` writes the guide until every check passes.

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E03-REQ-13.1 | Tester loads, publishes, then deletes a lesson by the guide | Lesson appears, then disappears in Onda | Manual on the local stack |
| E03-REQ-13.2 | Tester places a lesson in a lecture | Onda's list shows it under that lecture | Manual |
| E03-REQ-13.3 | Tester publishes a draft missing an explanation | The refusal matches the guide's example | Manual |
| E03-REQ-14.1, 14.2 | Tester grants admin, suspends, then removes a member | Effects show in Onda at the next request | Manual |
| E03-REQ-14.3 | Docs link check | The page is linked and its links resolve | Unit — `npm run test:unit` (link check) |

Verify: A person who did not write the guide completes every task in it on the local stack.

## References

- parent — _bmad-output/initiative-onda-v1/tickets/epic-publish-lesson/epic-publish-lesson.md, section Requirements
- workflow — docs/workflows/publish-lesson.md
- workflow — docs/workflows/change-admin-access.md
- workflow — docs/workflows/change-member-access.md
- workflow — docs/workflows/remove-member.md
- adr — docs/adr/0019-studio-authoring.md
- convention — docs/README.md

## Notes

- hitl: a person who did not write the guide runs it.
- Assumption: A docs link check is a unit-band script; if none exists, the builder adds the smallest one.
- Release checks: supports the manual Studio pass of the pre-ship gates.
- Dropped: 2026-12-21. ADR-0019 is rejected; the seed story 3.3 replaces this work for the MVP.
