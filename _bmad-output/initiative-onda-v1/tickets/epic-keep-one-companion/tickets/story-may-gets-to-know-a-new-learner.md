---
id: 6
type: story
title: "Mây gets to know a new learner"
parent: epic-keep-one-companion
covers: [E10-REQ-50, E10-REQ-51, E10-REQ-52, E10-REQ-53]
okrs: [OKR-1]
invariants: [INV-1, INV-5]
context:
  - docs/features/companion.md
  - docs/features/account-access.md
  - docs/workflows/meet-may.md
  - docs/workflows/invite-member.md
  - docs/adr/0027-companion-memory.md
  - docs/development-guide/implementation-rules.md
  - docs/testing/browser-tests.md
after: [2, 5]
refined: true
hitl: false
risk: medium
---

# Mây gets to know a new learner

## Description

The first meeting. After a learner sets their name, Mây greets them on the home page and asks a little about them. The answers become memories. The mock comes first in the studio.

## Requirements

- **E10-REQ-50 — Greeting:** WHEN a learner reaches the home page for the first time, Mây's conversation shall open with a greeting that uses their nickname, or their display name when they have none.
- **E10-REQ-51 — Two questions:** Mây shall ask what work the learner does and what they want to get better at, one question at a time. Each answer becomes a memory.
- **E10-REQ-52 — Skip:** One control shall close the meeting at any moment. Onda never opens it again by itself. The learner can tell Mây about themselves later in the same conversation.
- **E10-REQ-53 — Off:** With no AI model configured, the first meeting does not happen and the home page opens as before.

## Invariants & Boundaries

- Must not add: a form, a required answer, a third question, a step before the home page.
- Must not change: the first sign-in screen, the home page for a learner who has met Mây.
- A learner who skips loses nothing: no reminder, no missing reward.
- Write the failing test before each behavior.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E10-REQ-50 | First home page of a learner with a nickname; of one without | Greeting with the nickname; with the display name | Browser, scripted model |
| E10-REQ-51 | Answer both questions | Two memories; the second question appears only after the first answer | Integration, scripted model |
| E10-REQ-52 | Skip at the greeting; reload the home page; open Mây by hand | The home page; no meeting; the conversation holds the greeting | Browser |
| E10-REQ-53 | First home page with no model configured | The plain home page | Browser |
| Eval | The first meeting on the configured model, in Vietnamese and in English | Two questions, in the learner's language, each under two sentences | Eval set, new case |
| Accessibility | Keyboard only | Focus starts in the writing field; skip is reachable and named | Browser |
| Regression | The whole existing suite | Passes | All bands |

## References

- parent — _bmad-output/initiative-onda-v1/tickets/epic-keep-one-companion/epic-keep-one-companion.md
- workflow — docs/workflows/meet-may.md

## Notes

- Docs sync: `docs/workflows/meet-may.md` and its index row (Built); `docs/workflows/invite-member.md` for the step after the first sign-in; the matching lines of `docs/features/companion.md`.
