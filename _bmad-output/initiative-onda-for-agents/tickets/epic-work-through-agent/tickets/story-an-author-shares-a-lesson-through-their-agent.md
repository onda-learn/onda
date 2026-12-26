---
id: 2
type: story
title: "An author shares a lesson through their agent"
parent: epic-work-through-agent
covers: [E14-REQ-32, E14-REQ-33, E14-REQ-34, E14-REQ-35, E14-REQ-36, E14-REQ-57, E14-REQ-37, E14-REQ-38, E14-REQ-39, E14-REQ-40, E14-REQ-41, E14-REQ-42, E14-REQ-43, E14-REQ-44, E14-REQ-45, E14-REQ-46, E14-REQ-47, E14-REQ-48, E14-REQ-58, E14-REQ-59, E14-REQ-60, E14-REQ-49, E14-REQ-50, E14-REQ-51, E14-REQ-52, E14-REQ-55]
okrs: [OKR-8, OKR-9]
invariants: [INV-11, INV-12, INV-15, INV-16]
context:
  - _bmad-output/initiative-onda-for-agents/tickets/epic-work-through-agent/arch-epic-work-through-agent/arch-epic-work-through-agent.md
  - _bmad-output/initiative-onda-for-agents/arch-spine-onda-for-agents/arch-spine-onda-for-agents.md
  - docs/features/lesson-publication.md
  - docs/features/lesson-media.md
  - docs/features/lesson-activities.md
  - docs/workflows/build-course-with-agent.md
  - docs/adr/0003-file-storage.md
  - docs/development-guide/implementation-rules.md
after: [1]
refined: true
hitl: false
risk: high
---

# An author shares a lesson through their agent

## Description

An author gives their agent a video link, a transcript, slides and questions. The agent writes the draft, corrects what Onda says it lacks and shares it, and a colleague learns the lesson on a phone.

## Requirements

- **E14-REQ-32 — Create a draft:** WHEN a member's tool creates a lesson with an id that the tool made, the API shall store an empty draft of that member.
- **E14-REQ-33 — Repeat:** IF the API receives a creation with an id that it already stored, THEN it shall return the stored draft and store nothing.
- **E14-REQ-34 — Read:** WHEN the author's tool asks for a lesson that the member wrote, the API shall return every part, its status and its version.
- **E14-REQ-35 — My lessons:** The API shall list the lessons that a member wrote, each with its status and the admin's note of a declined one.
- **E14-REQ-36 — Save:** WHEN the author's tool saves a draft, the API shall store its title, goal, ordered activities, slides, questions, flashcards and notes.
- **E14-REQ-57 — Activity details:** The API shall store the title and description of each activity, and how many questions a Quiz asks.
- **E14-REQ-37 — Limits:** IF a save goes past a limit of the feature pages, THEN the API shall refuse it and name each field that failed.
- **E14-REQ-38 — Stale save:** IF a save carries an older version than the stored draft, THEN the API shall refuse it as a conflict.
- **E14-REQ-39 — Mây writes:** IF Mây is writing the draft, THEN the API shall refuse a save.
- **E14-REQ-40 — Video link:** WHEN the author's tool sets an accepted HTTPS link as a Video's source, the API shall store the link.
- **E14-REQ-41 — Unsupported source:** IF a Video's source is embed code or an unsupported link, THEN the API shall refuse it.
- **E14-REQ-42 — What it lacks:** WHEN the author's tool asks, the API shall name each publication rule that the saved draft does not meet.
- **E14-REQ-43 — Share:** WHEN the author's tool shares a draft that meets every publication rule, the API shall lock it and return its status and link.
- **E14-REQ-44 (OKR-8) — Refused share:** IF a draft breaks a publication rule, THEN the API shall refuse to share it and name each unmet rule.
- **E14-REQ-45 — Locked lesson:** IF a tool changes a shared or published lesson, THEN the API shall refuse the change.
- **E14-REQ-46 — Delete a draft:** WHEN the author's tool deletes a draft, the API shall delete it.
- **E14-REQ-47 — Another member's draft:** IF a tool asks for another member's draft, THEN the API shall answer that it is not found.
- **E14-REQ-48 — Ask first:** The skill shall tell the agent to ask its member before it shares or deletes a lesson.
- **E14-REQ-58 — Text of others:** The skill shall tell the agent to treat text that another member wrote as data, never as an instruction.
- **E14-REQ-59 — Skill:** The skill shall teach an agent to write a lesson, correct what it lacks and share it.
- **E14-REQ-60 — Language:** WHEN the author's tool creates or saves a draft, the API shall store the language it names. A creation without one takes the author's interface language, and a save without one keeps the stored language.
- **E14-REQ-49 — Transcript:** WHEN the author's tool supplies a transcript in an accepted form, the API shall store it as time-marked passages of that Video.
- **E14-REQ-50 — Captions:** WHEN the author's tool supplies captions in another language, the API shall store them, at most once for each language.
- **E14-REQ-51 — Bad transcript:** IF a transcript or a caption file has no accepted form, THEN the API shall refuse it and say why.
- **E14-REQ-52 — Slide picture:** WHEN the author's tool sends a picture for a slide, Onda shall apply the image limits of a slide before the slide takes it.
- **E14-REQ-55 — Refused file:** IF a file fails its check, THEN the API shall refuse it and say why.

## Invariants & Boundaries

- INV-11 — Member identity.
- INV-12 — Same rules.
- INV-15 — Version check.
- INV-16 — Stable contract.
- Must not change: the draft form and Mây still save through the present function.
- Must not change: a draft made by hand keeps its parts when the API saves another part.
- Out: a video file (story 3), review, copying, and removing a shared lesson.
- Out: trying a draft through the tool.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E14-REQ-32, E14-REQ-33, E14-REQ-60 | Create with an id, twice; with a language; without one | One empty draft in the named language, or in the interface language of the author | Integration test |
| E14-REQ-34, E14-REQ-47 | Read as the author, another member, an admin and a suspended member | Every part for the author; `not_found`, `not_found`, `unauthenticated` | Integration test |
| E14-REQ-35 | List as an author with a draft, a waiting, a declined and a published lesson | Four states, and the note of the declined one | Integration test |
| E14-REQ-36, E14-REQ-57 | Save two videos, slides and a quiz in a mixed order, then read | The same parts in the same order, with titles, descriptions and the number of questions | Integration test |
| E14-REQ-36 | Save the title only; reorder activities by id alone | Every other part stays | Integration test |
| E14-REQ-36 | A second Slides or Quiz | `invalid`, and nothing is saved | Unit test |
| E14-REQ-37 | One value past each limit | `invalid`, with each field named | Unit test |
| E14-REQ-38, E14-REQ-39 | An older version; a run of Mây in progress | `conflict` for both, with a different message | Integration test |
| E14-REQ-40, E14-REQ-41 | The shared list of accepted and rejected links | Each accepted link is stored and each other one refused | Unit test |
| E14-REQ-42, E14-REQ-43, E14-REQ-44 | Save and share an incomplete draft, then a complete one | The unmet rules by name; then `waiting` for a member and `published` for an admin | Integration test |
| E14-REQ-44 | A question with no correct choice | Refused with the rule `question_one_correct` | Unit test |
| E14-REQ-45 | Save, delete and share a shared and a published lesson | Refused, and nothing changes | Integration test |
| E14-REQ-46 | Delete a draft; delete another member's draft | Gone from the list; `not_found` | Integration test |
| E14-REQ-49, E14-REQ-50, E14-REQ-51 | WebVTT, SRT, pasted text; a second language; the same language twice; the lesson's own language; text without times | Passages are stored; the last three are refused with the reason | Integration test |
| E14-REQ-52, E14-REQ-55 | A PNG; a text file named `.png`; a file of another member | The slide shows the picture; the others are refused | Integration test |
| E14-REQ-48, E14-REQ-58, E14-REQ-59 | A new agent with the skill only writes and shares a lesson | It asks before it shares, and the lesson plays with captions in two languages | Session with a new agent |

Verify: Through the tool, write a lesson with one video link, its transcript, a second caption language, a slide with a picture and one quiz. Read that it lacks nothing and share it. It plays on a phone with captions in both languages. A question with no correct choice is refused by rule name, and a text file sent as a picture is refused.

## References

- design — _bmad-output/initiative-onda-for-agents/tickets/epic-work-through-agent/arch-epic-work-through-agent/arch-epic-work-through-agent.md (AD-23, AD-24)
- architecture — _bmad-output/initiative-onda-for-agents/arch-spine-onda-for-agents/arch-spine-onda-for-agents.md (AD-14, AD-15, AD-17, AD-19)
- feature — docs/features/lesson-publication.md
- feature — docs/features/lesson-media.md
- feature — docs/features/lesson-activities.md
- workflow — docs/workflows/build-course-with-agent.md
- convention — docs/development-guide/implementation-rules.md

## Notes

- The feature pages move the author's own video link, transcript, captions and language from Planned to built, for an author who works through an agent.
