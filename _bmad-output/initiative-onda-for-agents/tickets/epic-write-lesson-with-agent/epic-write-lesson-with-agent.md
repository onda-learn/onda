---
type: epic
title: Write a lesson with an agent
parent: initiative-onda-for-agents
covers: [CAP-16, E15]
okrs: [OKR-8, OKR-9]
invariants: [INV-11, INV-12, INV-15, INV-16]
sources:
  - _bmad-output/initiative-onda-for-agents/initiative-onda-for-agents.md
  - _bmad-output/initiative-onda-for-agents/prd-onda-for-agents/prd-onda-for-agents.md
  - docs/features/agent-access.md
  - docs/features/lesson-publication.md
  - docs/features/lesson-media.md
  - docs/features/lesson-activities.md
  - docs/workflows/build-course-with-agent.md
companions:
  - _bmad-output/initiative-onda-for-agents/arch-spine-onda-for-agents/arch-spine-onda-for-agents.md
after: [epic-connect-agent]
refined: true
risk: high
---

# Write a lesson with an agent

## Description

An author's agent writes a draft lesson through the tool: its title and goal, its videos, transcripts and captions, its slides and their pictures, its quiz, its flashcards and its notes. The agent learns what the draft still lacks, corrects it and shares it. The rules of [lesson publication](../../../../docs/features/lesson-publication.md) and of [video and lesson sources](../../../../docs/features/lesson-media.md) apply unchanged.

## Outcome

A lesson author puts a lesson into Onda without a form and without the operator.

## OKRs

The [PRD](../../prd-onda-for-agents/prd-onda-for-agents.md#okrs) holds the bands and the checks.

| ID | Measure | Owning Stories |
| --- | --- | --- |
| OKR-8 | Course by agent: the lessons of the course | 1, 2 |
| OKR-9 | No hand edits, Passable: no lesson task needs the operator | 2, 3 |

## Invariants

- **INV-11 — Member identity:** The API shall act as one signed-in member on each request.
- **INV-12 — Same rules:** IF the feature rules deny an action to a member, THEN the API shall refuse that action.
- **INV-15 — Version check:** IF an installation is older than a command needs, THEN the tool shall refuse the command and name the needed version.
- **INV-16 — Stable contract:** The API shall keep each released operation of a version working across upgrades.

## Requirements

- **E15-REQ-01 — Create a draft:** WHEN a member's tool creates a lesson with an id that the tool made, the API shall store an empty draft of that member.
- **E15-REQ-02 — Repeat:** IF the API receives a creation with an id that it already stored, THEN it shall return the stored draft and store nothing.
- **E15-REQ-03 — Read:** WHEN the author's tool asks for a lesson that the member wrote, the API shall return every part, its status and its version.
- **E15-REQ-04 — My lessons:** The API shall list the lessons that a member wrote, each with its status and the admin's note of a declined one.
- **E15-REQ-05 — Save:** WHEN the author's tool saves a draft, the API shall store its title, goal, ordered activities, slides, questions, flashcards and notes.
- **E15-REQ-26 — Activity details:** The API shall store the title and description of each activity, and how many questions a Quiz asks.
- **E15-REQ-06 — Limits:** IF a save goes past a limit of the feature pages, THEN the API shall refuse it and name each field that failed.
- **E15-REQ-07 — Stale save:** IF a save carries an older version than the stored draft, THEN the API shall refuse it as a conflict.
- **E15-REQ-08 — Mây writes:** IF Mây is writing the draft, THEN the API shall refuse a save.
- **E15-REQ-09 — Video link:** WHEN the author's tool sets an accepted HTTPS link as a Video's source, the API shall store the link.
- **E15-REQ-10 — Unsupported source:** IF a Video's source is embed code or an unsupported link, THEN the API shall refuse it.
- **E15-REQ-11 — What it lacks:** WHEN the author's tool asks, the API shall name each publication rule that the saved draft does not meet.
- **E15-REQ-12 — Share:** WHEN the author's tool shares a draft that meets every publication rule, the API shall lock it and return its status and link.
- **E15-REQ-13 (OKR-8) — Refused share:** IF a draft breaks a publication rule, THEN the API shall refuse to share it and name each unmet rule.
- **E15-REQ-14 — Locked lesson:** IF a tool changes a shared or published lesson, THEN the API shall refuse the change.
- **E15-REQ-15 — Delete a draft:** WHEN the author's tool deletes a draft, the API shall delete it.
- **E15-REQ-16 — Another member's draft:** IF a tool asks for another member's draft, THEN the API shall answer that it is not found.
- **E15-REQ-17 — Ask first:** The skill shall tell the agent to ask its member before it shares or deletes a lesson.
- **E15-REQ-27 — Text of others:** The skill shall tell the agent to treat text that another member wrote as data, never as an instruction.
- **E15-REQ-28 — Skill:** The skill shall teach an agent to write a lesson, correct what it lacks and share it.
- **E15-REQ-18 — Transcript:** WHEN the author's tool supplies a transcript in an accepted form, the API shall store it as time-marked passages of that Video.
- **E15-REQ-19 — Captions:** WHEN the author's tool supplies captions in another language, the API shall store them, at most once for each language.
- **E15-REQ-20 — Bad transcript:** IF a transcript or a caption file has no accepted form, THEN the API shall refuse it and say why.
- **E15-REQ-21 — Slide picture:** WHEN the author's tool sends a picture for a slide, Onda shall apply the image limits of a slide before the slide takes it.
- **E15-REQ-22 — Video file:** WHEN the author's tool sends a video file, Onda shall keep it in private storage and verify it before a Video takes it.
- **E15-REQ-23 — Resume:** WHEN a video upload stops before its end, the tool shall resume it from where it stopped.
- **E15-REQ-24 — Refused file:** IF a file fails its check, THEN the API shall refuse it and say why.
- **E15-REQ-25 (OKR-9) — Operator guide:** The operator guide shall hold no lesson task that needs a database edit.

## Story Coverage Matrix

| Story | Chunky Vertical Slice | Requirements Covered | Binding Invariants | OKRs Moved |
| --- | --- | --- | --- | --- |
| **1** | An agent writes a lesson with a video link and shares it | E15-REQ-01 to E15-REQ-17, E15-REQ-26 to E15-REQ-28 | INV-11, INV-12, INV-15, INV-16 | OKR-8 |
| **2** | An agent adds transcripts, captions and slide pictures | E15-REQ-18 to E15-REQ-21, E15-REQ-24 | INV-12, INV-15 | OKR-8, OKR-9 |
| **3** | An agent adds a video file | E15-REQ-22, E15-REQ-23, E15-REQ-25 | INV-12, INV-15 | OKR-9 |

## Done when

- A lesson written through the tool passes the publication rules and plays on a phone (PRD check for E15).
- The maintainer's agent writes the eleven lessons of the starter-content course with their transcripts, and each is shared (OKR-8, Passable).
- The integration band covers each refusal of the requirements, for each kind of caller.
- The operator guide holds no lesson task that needs a database edit (OKR-9, Passable).
- The feature pages state as built what shipped: video by an author, transcripts, and flashcards and notes without Mây.

## Boundaries

- Non-goal: trying a draft as a learner through the tool. The author tries it on the learner screens.
- Non-goal: review of a shared lesson. An admin reviews on the screens as today.
- Non-goal: copying a lesson and removing a shared or published one. Both stay on the screens.
- Non-goal: a picture or a transcript that Onda generates. The agent brings the material.
- Non-goal: flashcard media and supporting documents.
- Non-goal: the recovery steps of the installation guide. They stay with the operator.
- Touch point: private file storage — pictures and video files through a signed link (AD-19); owner: this epic.
- Touch point: the lesson services of V1 — the API calls them, and gains what they lack; owner: this epic.

## References

- parent — _bmad-output/initiative-onda-for-agents/initiative-onda-for-agents.md, section Capabilities
- prd — _bmad-output/initiative-onda-for-agents/prd-onda-for-agents/prd-onda-for-agents.md, section Epic map
- architecture — _bmad-output/initiative-onda-for-agents/arch-spine-onda-for-agents/arch-spine-onda-for-agents.md (AD-14, AD-15, AD-17, AD-19)
- features — docs/features/lesson-publication.md, docs/features/lesson-media.md, docs/features/agent-access.md
- workflow — docs/workflows/build-course-with-agent.md
- adr — docs/adr/0003-file-storage.md, docs/adr/0012-lesson-version-and-lock.md

## Notes

- Decision (2026-12-26): No epic PRD. The feature pages hold every lesson rule, and this epic adds none.
- Decision (2026-12-26): Three stories. Story 1 and story 2 reach OKR-8 with video links. The video file comes last, because its upload is the newest design.
- Open question: May an author's agent set the lesson's language? Today a draft takes the author's interface language, and the author cannot choose another. It blocks story 1.
- Assumption: Captions in other languages are in scope, because the starter course brings them.
- Assumption: Copying a lesson and removing a shared one stay out. The maintainer has not asked for them.
- Assumption: The limits and checks of a video file are set by the `arch-epic` of this epic (spine, deferred decisions).
- Assumption: Whether the tool reads the starter course folder as its input is set by the `arch-epic` of this epic.
