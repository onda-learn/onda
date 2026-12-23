---
id: 1
type: story
title: "A learner follows slides in a lesson"
parent: epic-share-what-you-know
covers: [E11-REQ-1, E11-REQ-2, E11-REQ-3, E11-REQ-4, E11-REQ-5, E11-REQ-6, E11-REQ-7, E11-REQ-8]
okrs: [OKR-2, OKR-3]
context:
  - docs/features/lesson-activities.md
  - docs/features/lesson-publication.md
  - docs/features/companion.md
  - docs/data-models/public/lesson-activities.md
  - docs/data-models/public/lesson-passages.md
  - docs/adr/0016-json-for-kind-content.md
  - docs/testing/browser-tests.md
  - docs/development-guide/implementation-rules.md
  - docs/testing/README.md
after: []
refined: true
hitl: false
risk: medium
---

# A learner follows slides in a lesson

## Description

The activity kind `slides`: its schema, its screen for a learner, its completion, its place in the publication rules, and Mây's reading of it. One sample lesson with slides loads from the seed. The mock comes first in the studio, in every layout, and production uses the same components.

## Requirements

- **E11-REQ-1 — Kind:** Onda shall accept an activity of kind `slides` whose content follows the slide shape of the data-model page, and refuse any other content at every write.
- **E11-REQ-2 — Screen:** A learner shall read one slide at a time, in each of the six layouts, and move forward and back by a control, a swipe and the arrow keys. The screen shows the place, such as "3 of 6".
- **E11-REQ-3 — Text only:** A slide shall show every value as text. A value that holds HTML or Markdown shows as written.
- **E11-REQ-4 — Completion:** Reaching the last slide shall complete the activity once, through the server, and offer the next activity as a finished video does. A learner who returns resumes after it.
- **E11-REQ-5 — Publication rule:** A lesson shall be publishable with at least one Video or one Slides activity and at least one Quiz.
- **E11-REQ-6 — Mây:** On a slide, Mây's card shall offer to explain the slide and to give another example. Mây reads the slides of the conversation's lesson through a tool that acts as the learner.
- **E11-REQ-7 — Search:** The index of a published lesson shall hold its slide text, one piece for each slide.
- **E11-REQ-8 — Sample:** The seed shall load one published lesson with Slides, then a Quiz. It uses every layout but `image`, which story 7 adds.

## Invariants & Boundaries

- Must not add: an image on a slide (story 7 adds the file; this story draws a slide whose `image` is absent), an editor, animation, a presenter mode.
- Must not change: the video and quiz screens, the scoring, the rewards.
- A slide fits a 390px screen without horizontal scroll, and a wide screen keeps a readable column.
- Copy is short and names no system part. Sizes stay within the narrow type scale. Every string exists in `messages/vi.json` and `messages/en.json`.
- Write the failing test before each behavior.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E11-REQ-1 | Save slides with 11 slides, an unknown layout, a `points` slide with 6 points, a field of another layout | Each save fails | Unit, integration |
| E11-REQ-2 | Open the sample lesson at 390px and wide; move with control, swipe and keys | Each layout reads well; the place changes; no step past either end | Browser |
| E11-REQ-3 | A slide title `<b>x</b> **y** <img src=x onerror=1>` | The same characters on screen; no `b` or `img` element | Unit |
| E11-REQ-4 | Reach the last slide twice; reload | One progress row; the lesson resumes at the quiz | Integration, browser |
| E11-REQ-5 | Publish a lesson with Slides and Quiz; with Quiz only | Accepted; refused with the rule named | Integration |
| E11-REQ-6 | Ask Mây's tool for the slides of a lesson the learner may not open | Not found | Integration |
| E11-REQ-7 | Index the sample lesson | One `slide` piece for each slide, none with an answer | Integration |
| Accessibility | Keyboard and screen reader | Each slide is a named region; the place is announced; controls are named | Browser |
| Regression | The whole existing suite | Passes | All bands |

## References

- parent — _bmad-output/initiative-onda-v1/tickets/epic-share-what-you-know/epic-share-what-you-know.md

## Notes

- Docs sync: move `Planned: Slides` of `docs/features/lesson-activities.md` to built text; `docs/workflows/take-lesson.md`; `lesson-passages.md` gains the kind `slide`; the indexes.
- Add eval cases for the two quick questions on a slide. Do not run them.
