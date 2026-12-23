---
id: 3
type: story
title: "Mây drafts a lesson from a conversation"
parent: epic-share-what-you-know
covers: [E11-REQ-20, E11-REQ-21, E11-REQ-22, E11-REQ-23, E11-REQ-24, E11-REQ-25, E11-REQ-26, E11-REQ-27, E11-REQ-28]
okrs: [OKR-2, OKR-3]
context:
  - docs/features/companion.md
  - docs/features/lesson-activities.md
  - docs/adr/0004-agent-runtime.md
  - docs/adr/0008-model-classes.md
  - docs/adr/0009-agent-workspace.md
  - docs/adr/0024-agent-skills.md
  - docs/adr/0022-agent-reply-guardrails.md
  - docs/development-guide/implementation-rules.md
  - docs/testing/README.md
after: [2]
refined: true
hitl: false
risk: high
---

# Mây drafts a lesson from a conversation

## Description

"Share what you know" starts a draft and its conversation with Mây. Mây interviews the member, then writes the title, goal, slides and quiz into the draft with tools that act as the member. The screen shows the conversation and the draft as a learner would see it.

## Requirements

- **E11-REQ-20 — Start:** "Share what you know", on the home page and in "My lessons", shall create a draft and open its conversation. Opening a draft from "My lessons" opens the same conversation.
- **E11-REQ-21 — Interview:** Mây shall ask what the member knows, who it is for and what a learner should remember, one or two questions at a time, before it drafts.
- **E11-REQ-22 — Draft:** Mây shall write the title, the goal, one Slides activity and one Quiz into the draft. Each question has 2 to 4 choices, one correct choice and an explanation for every choice.
- **E11-REQ-23 — Author's words:** Mây shall add no fact the author did not give, and ask when something is missing.
- **E11-REQ-24 — Change by asking:** Mây shall read the draft as it is before each change, change what the author asks, and report the change in one line.
- **E11-REQ-25 — Tools:** Each tool shall act as the member, validate its content like any save, and send the lesson version it read. A stale version fails and Mây reads again.
- **E11-REQ-26 — Screen:** The screen shall show the conversation and the draft: side by side when wide, one at a time on a phone with a switch. The draft view reloads when a run ends.
- **E11-REQ-27 — Never publishes:** Mây shall have no tool that shares, publishes, deletes or copies a lesson.
- **E11-REQ-28 — Off:** With no AI model configured, "Share what you know" does not appear.

## Invariants & Boundaries

- The agent is a separate declaration that the member meets as Mây. Its main loop uses the class for tool work (ADR-0008 rule 2).
- Must not add: hand editing (story 4), images (story 7), sharing (story 5), undo of an agent edit.
- Must not change: Mây's conversations in a lesson and outside lessons, the memory tools, the tidy-up.
- The sensitive-term guard applies to this conversation as to every other.
- Copy is short and names no system part. Sizes stay within the narrow type scale. Every string exists in `messages/vi.json` and `messages/en.json`.
- Write the failing test before each behavior.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E11-REQ-20 | Tap the control twice in two tabs | Two drafts, each with its conversation | Browser |
| E11-REQ-22 | A run with a scripted model that calls the draft tools | The draft holds the title, goal, slides and quiz; the keys hold one correct choice and all explanations | Integration |
| E11-REQ-25 | A tool call on another member's draft; a tool call with a stale version; slides that fail the schema | Not found; conflict; refused with the rule | Integration |
| E11-REQ-26 | 390px and wide | Switch on the phone; both panels when wide; the draft shows after the run | Browser |
| E11-REQ-27 | Read the agent's tool list | No such tool | Unit |
| E11-REQ-28 | No model configured | No control | Browser |
| E11-REQ-21, 23, 24 | Eval cases: a first message with one sentence; a request to add a statistic the author did not give; "make slide 2 shorter" | Mây asks before drafting; asks for the figure; changes only slide 2 | Eval, not run in CI |
| Regression | The whole existing suite | Passes | All bands |

## References

- parent — _bmad-output/initiative-onda-v1/tickets/epic-share-what-you-know/epic-share-what-you-know.md

## Notes

- Docs sync: move `Planned: preparing a lesson` of `docs/features/companion.md` to built text; new `docs/workflows/prepare-lesson-with-may.md`; the indexes.
- The prompt and the skill follow the `system-prompt-creator` skill.
