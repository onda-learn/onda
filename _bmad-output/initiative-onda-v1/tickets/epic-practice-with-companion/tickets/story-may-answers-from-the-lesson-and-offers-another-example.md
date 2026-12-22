---
id: 6
type: story
title: "Mây answers from the lesson and offers another example"
parent: epic-practice-with-companion
covers: [E04-REQ-70, E04-REQ-71, E04-REQ-72, E04-REQ-73, E04-REQ-74, E04-REQ-75]
okrs: [OKR-1, OKR-4]
invariants: [INV-5, INV-7]
context:
  - docs/features/companion.md
  - docs/features/lesson-media.md
  - docs/adr/0004-agent-runtime.md
  - docs/adr/0005-language-and-time.md
  - docs/adr/0024-agent-skills.md
  - docs/data-models/public/agent-messages.md
  - docs/data-models/public/lesson-activities.md
  - docs/data-models/public/quiz-questions.md
  - docs/data-models/public/question-attempts.md
  - docs/development-guide/implementation-rules.md
  - docs/testing/README.md
  - _bmad-output/initiative-onda-v1/tickets/epic-practice-with-companion/tickets/may-prompt/may.md
after: [3, 10, 11]
refined: true
hitl: false
risk: high
---

# Mây answers from the lesson and offers another example

## Description

Mây can run, load skills and call tools, but knows nothing about a lesson. This story gives Mây its prompt, three skills and the tools that read the lesson as the learner. After it, the quick choices on the card do what they say.

The prompt and skill texts are written. They are in `tickets/may-prompt/`. The builder places them unchanged and reports any passage that cannot work with the tools as built.

## Requirements

- **E04-REQ-70 — Prompt and skills:** The shared rules, Mây's prompt and the skills `explain-passage`, `guide-with-questions` and `role-play` shall ship with the texts of `tickets/may-prompt/`. The self-check skill of story 4.10 is removed. `may` lists the three skills and the tools below.
- **E04-REQ-71 — Lesson tools:** Three `read` tools shall act as the learner, on the lesson of the run's conversation and on no other. `get_lesson` returns the title, goal and content language. `read_transcript` takes a position in seconds and returns the passages of the Video at that step within one minute around it, or reports that the Video has no transcript. `get_question` takes a question id of that lesson and returns its text, its choices, and the learner's latest checked answer with its result when one exists.
- **E04-REQ-72 — The key stays hidden:** No tool shall return which choice is correct, or an explanation, for a question the learner has not checked. No tool reads the answer key table.
- **E04-REQ-73 — Entry skills:** A quick choice shall start its run with a skill: explain and another example with `explain-passage`, a hint with `guide-with-questions`, the practice choice and its replies with `role-play`. A typed message names no skill.
- **E04-REQ-74 — Language:** The learner's `context` shall carry their interface language. Mây's prompt uses it for a quick choice and the language of the text for a typed message.
- **E04-REQ-75 — No transcript, no offer:** On a Video without a transcript, the card shall not offer "explain this part" or "another example". Writing to Mây stays available.

## Invariants & Boundaries

- A tool reads only what its learner may read, through RLS. No tool body uses a privileged connection.
- Mây uses no part of the learner's history except their checked answers to the open question.
- Must not add: lesson search, the home conversation, guardrails, a new screen.
- The texts of `tickets/may-prompt/` are the product's voice. Do not rewrite them. Report a needed change.
- A role play runs in the full-screen conversation: the practice choice opens it. The card shows no reply buttons.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E04-REQ-70 | Build the system text; run the agents check | The shared rules, then Mây's prompt, then three skill lines; the check passes | Unit |
| E04-REQ-71 | Each tool as the learner on a published lesson, on a draft, and on a question of another lesson | The data; not found; not found | Integration |
| E04-REQ-71 | `read_transcript` at second 0, mid-video, past the end, and on a Video without a transcript | The passages within one minute; the last passages; "no transcript" | Integration |
| E04-REQ-72 | `get_question` before and after the learner checks an answer | Choices only; choices with the learner's answer and its result; never the key or an explanation | Integration |
| E04-REQ-73 | Start a run for each quick choice with the scripted model | A load step of the matching skill before the first model call | Integration |
| E04-REQ-74 | Send a quick choice with the interface in Vietnamese | The model request carries `language: vi` inside the untrusted context | Unit |
| E04-REQ-75 | Open the card on a Video with and without a transcript | Two quick choices; none, with the write control | Unit for the choice list, studio mock state |
| Regression | The whole existing suite with no model configured | Passes | All bands |

Verify: With the dev model configured, open a sample lesson, pause the video and tap "Explain this part".

## References

- parent — _bmad-output/initiative-onda-v1/tickets/epic-practice-with-companion/epic-practice-with-companion.md
- texts — _bmad-output/initiative-onda-v1/tickets/epic-practice-with-companion/tickets/may-prompt/

## Notes

- Docs sync: `docs/features/companion.md` (move what is now built out of its `Planned` headings), `docs/data-models/public/agent-messages.md` (the `language` field of `context`).
- A manual session with the dev model follows this story.
