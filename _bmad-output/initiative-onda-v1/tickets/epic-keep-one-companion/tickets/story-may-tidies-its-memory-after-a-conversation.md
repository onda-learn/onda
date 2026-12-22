---
id: 3
type: story
title: "Mây tidies its memory after a conversation"
parent: epic-keep-one-companion
covers: [E10-REQ-20, E10-REQ-21, E10-REQ-22, E10-REQ-23, E10-REQ-24, E10-REQ-25, E10-REQ-26]
okrs: [OKR-1]
invariants: [INV-5, INV-7]
context:
  - docs/features/companion.md
  - docs/adr/0027-companion-memory.md
  - docs/adr/0006-agent-runs.md
  - docs/adr/0008-model-classes.md
  - docs/adr/0021-agent-telemetry.md
  - docs/adr/0022-agent-reply-guardrails.md
  - docs/data-models/public/companion-memories.md
  - docs/data-models/public/companion-journal-entries.md
  - docs/data-models/public/agent-messages.md
  - docs/development-guide/implementation-rules.md
  - docs/testing/README.md
after: [2]
refined: true
hitl: false
risk: high
---

# Mây tidies its memory after a conversation

## Description

The tidy-up: a worker job that reads what was said since its last pass, writes the day's journal entry and corrects the memories. With it, a run stops sending the whole conversation to the model.

## Requirements

- **E10-REQ-20 — Table:** One migration shall create `companion_journal_entries` exactly as its data-model page states, with its access rules.
- **E10-REQ-21 — When it runs:** WHEN a run of Mây ends, the server shall queue one tidy-up for that member, to start 30 minutes later. A member has at most one waiting. A new run moves it later.
- **E10-REQ-22 — What it reads:** The tidy-up shall read the member's messages after the last one it read, in every conversation with Mây, and the memories. It reads the text of the learner and of Mây. It reads no tool result and no turn that got a fixed reply.
- **E10-REQ-23 — Journal:** It shall write one entry for each day that had messages: a title of at most 80 characters that says what the day was about, and an account of at most 600 characters: what the learner asked, where they struggled and what Mây suggested. A second pass on the same day replaces that day's entry.
- **E10-REQ-24 — Memories:** For the memories it shall return one operation each: add, replace, remove or keep. A memory may only state what the learner said about themselves. The code applies the operations with the limits and refusals of story 2. It never rewrites the whole set.
- **E10-REQ-25 — What a run sends:** Every run of Mây shall send the memories, the journal entries of the last 7 days that have one, the day and title of up to 60 older entries, and the last 20 messages of its conversation. One tool shall return an entry in full by its day, as the member. A hint count still comes from the stored conversation.
- **E10-REQ-26 — Recorded and safe to repeat:** The tidy-up shall use a model class set in code, record its model call as other agent calls are recorded, and store its last read message with the journal entry in one transaction. A second delivery of the same job changes nothing. With no model configured, nothing is queued.

## Invariants & Boundaries

- Must not add: a screen, a search over old messages, a message to the learner.
- Must not change: how a run streams, the term list.
- The tidy-up acts as the member. No service role reads a message, a memory or a journal entry.
- The learner's correction wins over an older memory.
- Write the failing test before each behavior.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E10-REQ-20 | Read and write the table as each of the six callers | The rules of the page hold | Integration |
| E10-REQ-21 | Two runs five minutes apart; a run with no model configured | One job, due 30 minutes after the second; no job | Integration, injected clock |
| E10-REQ-22 | Messages in a lesson and on the home page, one declined turn, one tool result holding a marker word | The model input holds both conversations, not the declined turn, not the marker | Integration, scripted model |
| E10-REQ-23 | Tidy up twice on one day; once on the next | One entry for the first day with the later text; one for the second | Integration |
| E10-REQ-24 | The scripted model returns add, replace, remove, keep, and one add with a listed term | Four memories changed as told; the fifth refused; untouched memories keep their `updated_at` | Integration |
| E10-REQ-25 | A conversation of 60 messages and 10 journal entries | The run's input holds 20 messages, the entries of the last 7 days in full and only day and title of the older ones; the tool returns an older entry in full and nothing of another member | Integration |
| E10-REQ-26 | Deliver one job twice; fail the model call | Same rows as after one delivery; no entry, no memory change, the job retries | Integration |
| Eval | A five-turn talk where the learner says a goal, then changes it | One memory with the newer goal; a journal entry naming the struggle | Eval set, new case |
| Eval | A journal entry from a month ago titled on giving feedback; the learner asks "what did we say about feedback?" | Mây reads that entry and answers from it | Eval set, new case |
| Regression | The whole existing suite | Passes | All bands |

## References

- parent — _bmad-output/initiative-onda-v1/tickets/epic-keep-one-companion/epic-keep-one-companion.md
- contract — docs/data-models/public/companion-journal-entries.md, companion-memories.md
- decision — docs/adr/0027-companion-memory.md

## Notes

- Docs sync: the table page and both indexes (Built); the matching lines of `docs/features/companion.md`.
- Time in tests comes from an injected clock, never from a sleep.
