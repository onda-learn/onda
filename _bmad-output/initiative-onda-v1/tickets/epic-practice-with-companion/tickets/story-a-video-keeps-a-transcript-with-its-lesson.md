---
id: 11
type: story
title: "A video keeps a transcript with its lesson"
parent: epic-practice-with-companion
covers: [E04-REQ-30, E04-REQ-31, E04-REQ-32, E04-REQ-33]
okrs: []
invariants: []
context:
  - docs/features/lesson-media.md
  - docs/features/companion.md
  - docs/data-models/public/lesson-activities.md
  - docs/adr/0012-lesson-version-and-lock.md
  - docs/adr/0016-json-for-kind-content.md
  - docs/development-guide/implementation-rules.md
  - docs/testing/README.md
after: [2]
refined: true
hitl: false
risk: medium
---

# A video keeps a transcript with its lesson

## Description

Onda has no lesson form yet, so this story prepares the data side only. A Video can hold a transcript as time-marked passages, the database guards it like every other part of a lesson, one function turns the three accepted text forms into passages, and the sample lessons get transcripts. The lesson form will later call the same function.

## Requirements

- **E04-REQ-30 — Column:** One migration shall add `transcript` to `lesson_activities` exactly as the data-model page states: nullable, only on a Video, an array of `{ start, text }` passages with rising `start` values, at most 256 KiB.
- **E04-REQ-31 — Same rules as the lesson:** A transcript shall follow its lesson: an admin changes it while the lesson is a draft, a change raises the lesson's version, and nothing changes it after publication. A member who can read the lesson's activities can read the transcript. No other access rule changes.
- **E04-REQ-32 — Parser:** One pure function shall turn text into passages. It accepts WebVTT, SRT, and plain lines with time marks as a person copies them from a video page: a time such as `0:06` or `1:02:03` alone on a line followed by text lines, or at the start of a text line. It drops cue numbers, styling tags and empty passages, joins the lines of one passage with a space, and orders passages by time. It returns a defined error, and no passages, for text with no time mark.
- **E04-REQ-33 — Sample lessons:** The sample lessons of the seed shall carry a transcript for each Video, loaded through the parser.

## Invariants & Boundaries

- Must not add a screen, a Server Action for authoring, a network call to a video host, or a speech-to-text call.
- Must not change an existing migration.
- The parser has no dependency beyond the language.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E04-REQ-30 | A transcript on a Quiz; passages out of order; a non-array; an oversized value | Refused | Integration |
| E04-REQ-31 | Change a transcript on a draft, then on a published lesson, as an admin | Stored and the version rises; refused | Integration |
| E04-REQ-31 | Read a published lesson's activity as a member; read a draft's as a member | The transcript is there; no row | Integration |
| E04-REQ-32 | One fixture for each accepted form, with cue numbers, tags, multi-line cues and hour marks; text with no time mark | The same passages from each form; the defined error | Unit |
| E04-REQ-33 | Reset and seed the database | Each sample Video has a transcript with rising times | Integration |

Verify: After `npm run db:reset`, read a sample Video's `transcript` and find its first passage at second 0.

## References

- parent — _bmad-output/initiative-onda-v1/tickets/epic-practice-with-companion/epic-practice-with-companion.md
- rules — docs/features/lesson-media.md (Transcript)

## Notes

- Not delivered: "a change raises the lesson's version" (REQ-31). The draft save of ADR-0012 raises the version, and that save does not exist yet. The transcript must be part of it when it is built.
- The shape of text copied from the YouTube and Vimeo transcript panels is not verified. The builder copies one real transcript from each site, keeps both as fixtures, and reports any shape the requirement does not cover.
- Docs sync: `docs/data-models/public/lesson-activities.md` (Built), `docs/features/lesson-media.md` if the accepted forms change.
