---
id: 4
type: story
title: "An author corrects and previews the draft"
parent: epic-share-what-you-know
covers: [E11-REQ-30, E11-REQ-31, E11-REQ-32, E11-REQ-33, E11-REQ-34, E11-REQ-35]
okrs: [OKR-2, OKR-3]
context:
  - docs/features/lesson-publication.md
  - docs/features/lesson-activities.md
  - docs/adr/0012-lesson-version-and-lock.md
  - docs/development-guide/implementation-rules.md
  - docs/testing/README.md
after: [3]
refined: true
hitl: false
risk: medium
---

# An author corrects and previews the draft

## Description

The author changes the draft by hand in the draft view, and tries it as a learner.

## Requirements

- **E11-REQ-30 — Edit text:** The author shall edit the title, the goal, each field of a slide, and each question with its choices, correct choice and explanations.
- **E11-REQ-31 — Arrange:** The author shall add a slide of a chosen layout, delete a slide and move a slide up or down. The same for questions.
- **E11-REQ-32 — Save:** Each save shall send the version it read. On a conflict the screen says the draft changed, reloads it and keeps the author's unsaved text in the field.
- **E11-REQ-33 — Limits:** The form shall show each limit as the author reaches it, and the server refuses content past a limit.
- **E11-REQ-34 — Preview:** The author shall follow the draft as a learner. The preview scores answers on the server and saves no attempt, no progress and no star.
- **E11-REQ-35 — Ready:** The draft view shall list what the lesson still lacks before it can be shared, in the author's language.

## Invariants & Boundaries

- Must not add: an editor for videos, flashcards or sources. A drag gesture for ordering.
- Must not change: the learner screens. The preview reuses them.
- While a run of Mây is active the form is read-only.
- Copy is short and names no system part. Sizes stay within the narrow type scale. Every string exists in `messages/vi.json` and `messages/en.json`.
- Write the failing test before each behavior.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E11-REQ-30 | Edit a slide title and a correct choice; reload | Both kept | Browser |
| E11-REQ-31 | Add, move and delete a slide | Order kept after reload; ids of the others unchanged | Integration, browser |
| E11-REQ-32 | Save from two tabs that read the same version | The second shows the conflict and keeps its text | Browser |
| E11-REQ-34 | Finish the preview | No attempt, progress, review item or reward row for it | Integration |
| E11-REQ-35 | A draft with no quiz | The missing rule is named | Browser |
| Accessibility | Keyboard only | Every field and control is reachable and named | Browser |
| Regression | The whole existing suite | Passes | All bands |

## References

- parent — _bmad-output/initiative-onda-v1/tickets/epic-share-what-you-know/epic-share-what-you-know.md

## Notes

- Docs sync: `docs/features/lesson-publication.md` Drafts; `docs/workflows/prepare-lesson-with-may.md`.
