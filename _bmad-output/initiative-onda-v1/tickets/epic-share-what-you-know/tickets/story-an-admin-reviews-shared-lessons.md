---
id: 6
type: story
title: "An admin reviews shared lessons"
parent: epic-share-what-you-know
covers: [E11-REQ-50, E11-REQ-51, E11-REQ-52, E11-REQ-53, E11-REQ-54, E11-REQ-55, E11-REQ-56]
okrs: [OKR-2, OKR-3]
context:
  - docs/adr/0035-member-drafts-and-shared-lessons.md
  - docs/features/lesson-publication.md
  - docs/data-models/public/lessons.md
  - docs/development-guide/implementation-rules.md
  - docs/testing/README.md
after: [5]
refined: true
hitl: false
risk: medium
---

# An admin reviews shared lessons

## Description

An admin finds the lessons that wait, reads one with its answers, and approves or declines it. The author sees the outcome.

## Requirements

- **E11-REQ-50 — List:** An admin's profile shall show "Lessons to review": shared lessons that are not declined, the oldest first, each with its title, author and day. A member who is not an admin sees no such section.
- **E11-REQ-51 — Read:** An admin shall open a waiting lesson as a learner does, and see for each question the correct choice and every explanation.
- **E11-REQ-52 — Approve:** Approval shall publish the lesson. Every member then finds it, and the mark goes.
- **E11-REQ-53 — Decline:** A decline shall need a note of 1 to 500 characters. The lesson stays reachable by its link and leaves the list.
- **E11-REQ-54 — Outcome:** "My lessons" shall show each lesson's state: draft, waiting for review, declined with its note, or published.
- **E11-REQ-55 — Remove:** An admin shall remove any shared or published lesson after one confirmation.
- **E11-REQ-56 — Right:** The server shall check the admin right in current rows for approve, decline and remove.

## Invariants & Boundaries

- Must not add: a notification, an email, a comment thread, a second reviewer.
- Must not change: a declined lesson. It is never published.
- An admin reads no draft and no learner's records.
- Copy is short and names no system part. Sizes stay within the narrow type scale. Every string exists in `messages/vi.json` and `messages/en.json`.
- Write the failing test before each behavior.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E11-REQ-50 | Two shared lessons and one declined | The two, oldest first | Browser |
| E11-REQ-52 | Approve; another member opens the home list | The lesson is listed without the mark | Integration, browser |
| E11-REQ-53 | Decline without a note; with a note; approve afterwards | Refused; declined; refused | Integration |
| E11-REQ-54 | The author opens "My lessons" after a decline | The state and the note | Browser |
| E11-REQ-56 | A member calls approve; an admin whose right was revoked in the same session calls approve | Both refused | Integration |
| Regression | The whole existing suite | Passes | All bands |

## References

- parent — _bmad-output/initiative-onda-v1/tickets/epic-share-what-you-know/epic-share-what-you-know.md

## Notes

- Docs sync: `docs/features/lesson-publication.md` Review; new `docs/workflows/review-shared-lesson.md`; `docs/workflows/publish-lesson.md` and `prepare-lesson.md` where they differ; the indexes.
