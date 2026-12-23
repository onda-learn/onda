---
id: 1
type: story
title: "An admin limits a course to chosen members"
parent: epic-see-my-courses
covers: [E13-REQ-01, E13-REQ-02, E13-REQ-03, E13-REQ-04, E13-REQ-05, E13-REQ-06]
okrs: [OKR-1]
context:
  - docs/adr/0040-course-gate.md
  - docs/data-models/public/courses.md
  - docs/data-models/public/course-members.md
  - docs/data-models/public/files.md
  - docs/workflows/manage-course.md
  - docs/features/courses.md
  - docs/development-guide/implementation-rules.md
  - docs/testing/README.md
after: []
refined: true
hitl: false
risk: high
---

# An admin limits a course to chosen members

## Description

A course has an audience, members, a cover and an unpublished status. RLS decides who reads it.

## Requirements

- **E13-REQ-01 — Audience:** A course shall be for `everyone` or for `invited` members, `everyone` by default.
- **E13-REQ-02 — Course members:** An admin shall add and soft-delete one member of one course. A member reads only their own rows.
- **E13-REQ-03 — Status:** A course shall move from `draft` to `published` and between `published` and `unpublished`. The database refuses a return to `draft`.
- **E13-REQ-04 — Reading:** A member shall read a published course, its lectures and its placements only when the course is for everyone or has them as a member. An admin reads every course.
- **E13-REQ-05 — Cover:** A course shall name an optional `course_cover` file. The server signs its URL only for a caller who reads the course.
- **E13-REQ-06 — Not found:** The link of a course the member cannot read shall show the not-found state of a draft course.

## Invariants & Boundaries

- No tenant identifier. No group of members.
- Soft delete and audit fields per the table pages.
- The seed gains an invited course with one member, an unpublished course and a cover.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E13-REQ-01..04 | Each caller of ADR-0040 Confirmation, each audience and status | Rows per the table pages | Integration |
| E13-REQ-03 | Set a published course to `draft` | Refused | Integration |
| E13-REQ-05 | Sign a cover as a member who cannot read the course | No URL | Integration |
| E13-REQ-06 | Open the course link as a member who is not invited | Not-found state | Browser |

## Notes

- Docs sync: mark the table pages and the workflow Built.

## References

- parent — _bmad-output/initiative-onda-v1/tickets/epic-see-my-courses/epic-see-my-courses.md
