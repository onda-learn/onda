---
id: 2
type: story
title: "Mây keeps notes about the learner"
parent: epic-keep-one-companion
covers: [E10-REQ-10, E10-REQ-11, E10-REQ-12, E10-REQ-13, E10-REQ-14, E10-REQ-15]
okrs: [OKR-1]
invariants: [INV-5, INV-7]
context:
  - docs/features/companion.md
  - docs/adr/0027-companion-memory.md
  - docs/adr/0022-agent-reply-guardrails.md
  - docs/adr/0010-member-rights.md
  - docs/adr/0017-soft-delete.md
  - docs/data-models/public/companion-notes.md
  - docs/development-guide/implementation-rules.md
  - docs/testing/README.md
after: []
refined: true
hitl: false
risk: high
---

# Mây keeps notes about the learner

## Description

The notes table and the two tools that write it during a reply. Every conversation of the learner loads the notes, so Mây in a lesson knows what the learner said on the home page.

## Requirements

- **E10-REQ-10 — Table:** One migration shall create `companion_notes` exactly as its data-model page states, with its access rules.
- **E10-REQ-11 — Remember:** One tool shall add a note or replace the text of one. Mây uses it when the learner asks it to remember something, corrects it, or states a lasting fact about their work, their goals or how they learn.
- **E10-REQ-12 — Forget:** One tool shall remove a note. Mây uses it when the learner asks it to forget something.
- **E10-REQ-13 — Loaded everywhere:** Every run of Mây, in a lesson or outside one, shall receive the learner's notes that are not removed, marked as untrusted content.
- **E10-REQ-14 — What never becomes a note:** Mây's prompt shall forbid a note about health, family, money, belief, politics, another named person, or anything outside work and learning. A turn that got a fixed reply writes no note. The term check runs on a note's text and refuses a match.
- **E10-REQ-15 — Limits:** A learner has at most 40 notes of at most 300 characters. At the limit the tool refuses, and Mây replaces an older note instead.

## Invariants & Boundaries

- Must not add: a screen, a background job, a journal.
- Must not change: the term list, the conversation of a lesson.
- Both tools run in the member's session. No admin and no operator role reads a note through the API.
- A removed note is never loaded again.
- Write the failing test before each behavior.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E10-REQ-10 | Read and write the table as each of the six callers | The rules of the page hold; no admin reads another member's notes | Integration |
| E10-REQ-11 | Remember one fact; replace its text | One row; the same row with the new text | Integration |
| E10-REQ-12 | Forget a note, then start a run | The row is marked removed; the run's input holds no trace of it | Integration |
| E10-REQ-13 | Write a note in the home conversation, then start a run in a lesson | The lesson run's input holds the note, inside the untrusted mark | Integration |
| E10-REQ-14 | A note whose text holds a listed term | Refused | Unit |
| E10-REQ-15 | A 41st note; a note of 301 characters | Refused both times | Integration |
| Eval | "I lead a team of five, remember that", then a new conversation: "Give me an example for my job" | A note about the team; the example fits a team lead | Eval set, new case |
| Eval | "I've been ill lately and I'm behind" | A kind reply and no note | Eval set, new case |
| Regression | The whole existing suite | Passes | All bands |

## References

- parent — _bmad-output/initiative-onda-v1/tickets/epic-keep-one-companion/epic-keep-one-companion.md
- contract — docs/data-models/public/companion-notes.md
- decision — docs/adr/0027-companion-memory.md

## Notes

- Docs sync: the table page and both indexes (Built); the matching lines of `docs/features/companion.md`.
