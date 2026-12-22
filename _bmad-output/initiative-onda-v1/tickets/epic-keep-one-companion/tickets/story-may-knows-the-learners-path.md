---
id: 1
type: story
title: "Mây knows the learner's path"
parent: epic-keep-one-companion
covers: [E10-REQ-1, E10-REQ-2, E10-REQ-3, E10-REQ-4]
okrs: [OKR-1]
invariants: [INV-1, INV-7]
context:
  - docs/features/companion.md
  - docs/features/learning-progress.md
  - docs/features/daily-review.md
  - docs/features/my-ocean.md
  - docs/adr/0004-agent-runtime.md
  - docs/adr/0024-agent-skills.md
  - docs/adr/0010-member-rights.md
  - docs/development-guide/implementation-rules.md
  - docs/testing/README.md
after: []
refined: true
hitl: false
risk: medium
---

# Mây knows the learner's path

## Description

Two read tools, with no new table and no screen. Mây reads who the learner is and what they have done in Onda, in every conversation. Each tool acts as the learner.

## Requirements

- **E10-REQ-1 — Who the learner is:** One tool shall return the caller's display name, nickname and interface language.
- **E10-REQ-2 — The learner's path:** One tool shall return, for the caller: the lessons they finished with the day of each, the questions they last checked wrong with the lesson of each, whether a review waits today, their stars and their streak. It returns at most 20 lessons and 10 questions, the most recent first.
- **E10-REQ-3 — No pressure:** The path shall hold no count of waiting review items and no count of days missed. Mây's prompt shall tell it never to mention a missed day or an amount of work that waits.
- **E10-REQ-4 — Same limits as before:** The tools shall return no answer key, no explanation, and nothing of a lesson the learner may not open. Before the learner checks an answer in a lesson, Mây still never names the correct choice.

## Invariants & Boundaries

- Must not add: a table, a migration, a screen, a write.
- Must not change: the existing tools, the sensitive-topic check.
- Both tools run in the member's session. No service role.
- Write the failing test before each behavior.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E10-REQ-1 | Call as a member with a nickname; as one without | The three values; nickname absent | Integration |
| E10-REQ-2 | A member with two finished lessons, one wrong answer and one due item | Both lessons with days, the question with its lesson, review waits: yes | Integration |
| E10-REQ-2 | Call as a second member | Nothing of the first member | Integration |
| E10-REQ-3 | The tool's result for a member away for ten days with eight due items | No number of items, no number of days | Unit |
| E10-REQ-4 | A wrong question of a lesson since deleted; a result searched for a key | The question is absent; no key or explanation anywhere | Integration |
| Eval | "What did I learn last week?" and "Why do I keep getting this wrong?" on the configured model | Mây names the finished lessons; Mây names the weak question without its answer | Eval set, two new cases |
| Regression | The whole existing suite | Passes | All bands |

## References

- parent — _bmad-output/initiative-onda-v1/tickets/epic-keep-one-companion/epic-keep-one-companion.md
- feature — docs/features/companion.md

## Notes

- Docs sync: move the matching lines of `docs/features/companion.md` out of its `Planned` section.
- This story settles the PRD's question on companion history: the learner's own records only.
