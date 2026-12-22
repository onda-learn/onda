---
id: 7
type: story
title: "A learner asks Mây from the home page"
parent: epic-practice-with-companion
covers: [E04-REQ-100, E04-REQ-101, E04-REQ-102, E04-REQ-103]
okrs: [OKR-1]
invariants: [INV-5, INV-7]
context:
  - docs/features/companion.md
  - docs/features/my-ocean.md
  - docs/adr/0007-document-ingestion.md
  - docs/adr/0024-agent-skills.md
  - docs/data-models/public/lesson-passages.md
  - docs/data-models/public/agent-conversations.md
  - docs/data-models/public/agent-messages.md
  - .agents/skills/onda-design-system/references/DESIGN.md
  - docs/development-guide/implementation-rules.md
  - docs/testing/README.md
after: [6, 8, 12]
refined: true
hitl: false
risk: medium
---

# A learner asks Mây from the home page

## Description

A question that belongs to no lesson has one place: the home page. The learner opens Mây there and asks about anything they have learned, or about Onda. Mây finds the answer across the lessons the learner may open, with the search of story 4.12.

The skill text is written. It is in `tickets/may-prompt/skills/find-in-lessons/SKILL.md`. The builder places it unchanged.

## Requirements

- **E04-REQ-100 — Entry on home:** Mây in the home greeting shall open the full-screen conversation. Its context line names the home page, and its return control reads "Back to home". The conversation belongs to no lesson and continues when the learner returns. With no model configured, the greeting is as before and opens nothing.
- **E04-REQ-101 — Search tools:** Two `read` tools shall act as the learner. `search_lessons` takes a question and returns the best pieces with their lesson title, kind and start time. `read_lesson_part` takes one returned piece and returns it with the pieces just before and after it in the same lesson. Both return only pieces of lessons the learner may read. With no embedding model configured, `search_lessons` reports that it is unavailable.
- **E04-REQ-102 — Skill:** The skill `find-in-lessons` shall ship with the text of `tickets/may-prompt/` and name both tools. `may` lists it. A message from the home page starts with no entry skill: the model chooses between this skill and `about-onda`.
- **E04-REQ-103 — Same rules as in a lesson:** The home conversation shall use the same screen, the same stop and retry, the same fixed replies and the same language rule as the lesson conversation. It offers no quick choices. Its opening shows one line from Mây and one suggested question about Onda.

## Invariants & Boundaries

- A tool result never holds a piece of a draft or deleted lesson, an answer key or an explanation.
- The conversation is private to its learner.
- Must not add: a tab in the bottom bar, a link from a reply to a lesson, search over source documents, a new table.
- The mock comes first: the home mock gains the state with Mây as a control, and the `may` mock gains a `home` state.
- The lesson tools return their coded "no lesson" result in this conversation. The skill texts already tell Mây what to do then.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E04-REQ-100 | Open home with and without a model configured | A control on Mây that opens the conversation with "Back to home"; the plain greeting | Unit for the decision, studio mock states, one step added to the existing Mây browser journey |
| E04-REQ-100 | Send a message from home, reload, open again | The same conversation, with no lesson | Integration |
| E04-REQ-101 | `search_lessons` as the learner for text of a published lesson and of a draft; with no embedding model | The published piece with its lesson title; nothing of the draft; "unavailable" | Integration |
| E04-REQ-101 | `read_lesson_part` for a returned piece, for a piece of a draft, for a made-up reference | The piece with its neighbours; not found; not found | Integration |
| E04-REQ-102 | Call a search tool before and after loading the skill; run the agents check | Refused with the skill's name, then allowed; the check passes | Integration |
| E04-REQ-103 | A listed term from home; a stop; a failed run | The fixed reply; cancelled with the partial text; the notice with retry | Integration, unit |
| Regression | The whole existing suite with no model configured | Passes | All bands |

Verify: With the dev model and the embedding model configured, run `npm run index:lessons`, open home, and ask which lesson talks about open questions.

## References

- parent — _bmad-output/initiative-onda-v1/tickets/epic-practice-with-companion/epic-practice-with-companion.md
- built on — story 4.12: `server/lessons/search-lessons.ts`

## Notes

- Docs sync: `docs/features/companion.md` (move the home conversation out of `Planned`), `docs/features/my-ocean.md` (the greeting opens Mây), the design-system references.
