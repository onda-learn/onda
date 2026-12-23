---
id: 2
type: story
title: "A member keeps their own draft lessons"
parent: epic-share-what-you-know
covers: [E11-REQ-10, E11-REQ-11, E11-REQ-12, E11-REQ-13, E11-REQ-14, E11-REQ-15]
okrs: [OKR-2, OKR-3]
context:
  - docs/adr/0035-member-drafts-and-shared-lessons.md
  - docs/adr/0012-lesson-version-and-lock.md
  - docs/features/lesson-publication.md
  - docs/data-models/public/lessons.md
  - docs/data-models/public/lesson-activities.md
  - docs/data-models/public/quiz-question-keys.md
  - docs/development-guide/implementation-rules.md
  - docs/testing/README.md
after: [1]
refined: true
hitl: false
risk: high
---

# A member keeps their own draft lessons

## Description

Ownership of drafts in the database, and the screen where a member finds their lessons. After this story a member can start an empty draft, see it in "My lessons" and delete it. No one else can read it.

## Requirements

- **E11-REQ-10 — Author only:** Only its author shall read and change a draft lesson and its parts. An admin who is not the author reads none of it.
- **E11-REQ-11 — Any member:** Every active member shall create a draft, through one server path that sets the author from the session.
- **E11-REQ-12 — Status:** The lesson status shall gain `shared`, with the columns and constraints of the data-model page. The lock holds for every status but `draft`.
- **E11-REQ-13 — My lessons:** The profile shall list the member's own lessons, the newest first, each with its title and state. A lesson with no title yet shows a placeholder.
- **E11-REQ-14 — Delete:** The author shall delete a draft after one confirmation.
- **E11-REQ-15 — Lists:** Every existing list, search and index shall return published lessons only.

## Invariants & Boundaries

- Must not add: sharing, review, the conversation with Mây, an editor.
- Must not change: how an operator loads or publishes a lesson from Studio and the SQL editor. Those paths keep working.
- Each list that reads lessons names its status filter, and a test covers it.
- Copy is short and names no system part. Sizes stay within the narrow type scale. Every string exists in `messages/vi.json` and `messages/en.json`.
- Write the failing test before each behavior.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E11-REQ-10 | Read a member's draft, its activities, questions and keys as another member and as an admin | No row | Integration |
| E11-REQ-10 | Save a draft as another member | Refused | Integration |
| E11-REQ-11 | Create a draft as a member; as a suspended member | Created with that author; refused | Integration |
| E11-REQ-12 | Move a lesson from `shared` to `draft`; update a shared lesson's title | Both refused | Integration |
| E11-REQ-13 | A member with two drafts | Both listed, newest first; another member sees neither | Browser |
| E11-REQ-14 | Delete and confirm; delete and cancel | Gone; unchanged | Browser |
| E11-REQ-15 | A lesson set to `shared` in the database | Absent from the home list, the search, the course pages and Mây's search | Integration |
| Regression | The whole existing suite | Passes | All bands |

## References

- parent — _bmad-output/initiative-onda-v1/tickets/epic-share-what-you-know/epic-share-what-you-know.md

## Notes

- Docs sync: `docs/features/lesson-publication.md` Drafts; the data-model pages already describe the target.
