---
id: 1
type: story
title: "Operators load a lesson from one JSON document"
parent: epic-submit-video-lesson
covers: [E02-REQ-01, E02-REQ-02, E02-REQ-03, E02-REQ-04, E02-REQ-05, E02-REQ-06, E02-REQ-07, E02-REQ-08, E02-REQ-09, E02-REQ-10]
okrs: [OKR-3]
invariants: [INV-4]
context:
  - docs/adr/0016-json-for-kind-content.md
  - docs/adr/0013-video-playback.md
  - docs/adr/0019-studio-authoring.md
  - docs/features/lesson-activities.md
  - docs/data-models/public/lessons.md
  - docs/data-models/public/lesson-activities.md
  - docs/data-models/public/quiz-questions.md
  - docs/data-models/public/quiz-question-keys.md
  - docs/data-models/public/lesson-sources.md
  - docs/development-guide/implementation-rules.md
after: ["8.4", "8.5"]
refined: true
hitl: false
risk: high
---

# Operators load a lesson from one JSON document

## Description

One Postgres function takes one lesson document (title, goal, content language, ordered Video and Quiz activities, questions with choices, key and explanations, optional notes) and creates a complete draft, or nothing. The seed and the Studio SQL editor both call it. Two sample lesson documents live in the repository.

## Requirements

- **E02-REQ-01.1 — Draft:** WHEN an allowed caller passes a valid document, the import function shall create one draft lesson with its activities, questions, keys and notes.
- **E02-REQ-01.2 — Return:** WHEN the import succeeds, the function shall return the new lesson id.
- **E02-REQ-02.1 (OKR-3) — Created:** The database shall set `created_at` on the new lesson, and `created_by` to the calling admin or `NULL` from Studio.
- **E02-REQ-03.1 — Atomic:** IF any part fails validation, THEN the import function shall create no row.
- **E02-REQ-03.2 — Named part:** IF the import refuses, THEN the error shall name the failing part, such as "activity 2, question 1: key names an unknown choice".
- **E02-REQ-04.1 — Shapes:** The import function shall check each activity, question and key against its ADR-0016 shape and size limit.
- **E02-REQ-04.2 — Choice ids:** IF a key names a choice id that its question lacks, THEN the import function shall refuse.
- **E02-REQ-05.1 — Allow-list:** The import function shall classify a video link as YouTube, Vimeo, direct MP4 or on-demand HLS and store that provider.
- **E02-REQ-05.2 — Rejected link:** IF a link is not HTTPS, is embed code or matches no allowed source, THEN the import function shall refuse with that reason.
- **E02-REQ-06.1 — Callers:** IF the caller is neither an active admin nor the Studio database role, THEN the import function shall refuse with `forbidden`.
- **E02-REQ-07.1 — Studio:** The import function shall run from the Studio SQL editor with a pasted JSON document.
- **E02-REQ-07.2 — Seed:** The TypeScript seed shall load every sample document through the import function.
- **E02-REQ-08.1 — Samples:** The repository shall hold two sample documents in `vi`, one ordered Video, Quiz, Video, Quiz with YouTube links.
- **E02-REQ-09.1 — Reorder:** WHEN an admin swaps two draft activity positions, the database shall keep each activity id, question and key.
- **E02-REQ-10.1 — Revoked admin:** IF an admin's right is revoked, THEN that session's next import or draft write shall be refused.

## Invariants & Boundaries

- A draft may hold incomplete content (ADR-0019, rule 11). Import checks shapes; completeness is checked at publication (3.1).
- Binding invariants: `INV-4` (publication authority): import creates drafts only, never a published lesson.
- Must not change: the tables or database rules of 8.4.
- Must not add: an Onda form, upload or file rows (story 2.2 and later).

## Verification

Build sequence: `bmad-tea-automate` in red mode writes the failing acceptance tests and an ATDD checklist; `bmad-build` then turns them green.

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E02-REQ-01.1, 01.2, 02.1 | Admin session imports the four-activity sample | One draft, four activities in order, two quizzes with keys; id returned | Integration — `npm run test:integration` |
| E02-REQ-07.1 | Privileged connection imports the second sample | Draft created; `created_by` is `NULL` | Integration |
| E02-REQ-03.1, 03.2, 04.2 | Document whose second quiz key names a missing choice | No row created; error names the activity and question | Integration |
| E02-REQ-04.1 | Activity content over the size limit | Refused naming the activity | Integration |
| E02-REQ-05.1 | One link per source | Stored provider matches | Integration |
| E02-REQ-05.2 | `<iframe …>`, `http://` link, unsupported host | Each refused with its reason | Integration (release check 1 blocked embed part) |
| E02-REQ-06.1 | Member session; signed-out caller | `forbidden` | Integration |
| E02-REQ-09.1 | Admin swaps positions 2 and 4 of a draft | Same ids; each quiz keeps questions, keys and explanations | Integration (release check 4 reorder part) |
| E02-REQ-10.1 | Admin imports, `is_admin` set false, same session imports again | Second import refused | Integration (release check 9) |
| E02-REQ-07.2, 08.1 | `npx supabase db reset` | Both samples exist as drafts | Integration |

Verify: Paste the second sample into the Studio SQL editor as the function's argument and see a new draft; paste it with embed code and see the named refusal.

## References

- parent — _bmad-output/initiative-onda-v1/tickets/epic-submit-video-lesson/epic-submit-video-lesson.md, section Requirements
- adr — docs/adr/0016-json-for-kind-content.md, section Decision
- adr — docs/adr/0013-video-playback.md, section Decision
- adr — docs/adr/0011-database-clients.md, section Atomic writes
- adr — docs/adr/0019-studio-authoring.md
- feature — docs/features/lesson-activities.md
- convention — docs/development-guide/implementation-rules.md

## Notes

- Assumption: The import function holds the ADR-0013 allow-list, so a later lesson form calls the same server function instead of a second classifier.
- Decision (2026-12-21): Waits on 8.5 because 8.5 creates the TypeScript seed that this story extends.
- Assumption: Sample lessons use YouTube links first, per the maintainer's MVP video rule.
- Docs sync: mark the drafting parts of `docs/features/lesson-activities.md` and `docs/workflows/prepare-lesson.md` `Built`, noting Studio authoring.
- Release checks: integration parts of check 1 (blocked embed), check 4 (reorder keeps quizzes) and check 9 (revoked admin draft write).
- Dropped: 2026-12-21. ADR-0019 is rejected; the seed story 3.3 replaces this work for the MVP.
