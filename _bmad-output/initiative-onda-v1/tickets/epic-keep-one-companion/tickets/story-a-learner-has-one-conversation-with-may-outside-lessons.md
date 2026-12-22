---
id: 5
type: story
title: "A learner has one conversation with Mây outside lessons"
parent: epic-keep-one-companion
covers: [E10-REQ-40, E10-REQ-41, E10-REQ-42, E10-REQ-43, E10-REQ-44]
okrs: [OKR-1]
invariants: [INV-1, INV-5]
context:
  - docs/features/companion.md
  - docs/features/my-ocean.md
  - docs/features/daily-review.md
  - docs/adr/0027-companion-memory.md
  - docs/data-models/public/agent-conversations.md
  - docs/development-guide/implementation-rules.md
  - docs/testing/browser-tests.md
after: [1, 3]
refined: true
hitl: false
risk: medium
---

# A learner has one conversation with Mây outside lessons

## Description

The home conversation becomes the one place to talk to Mây outside a lesson. It opens from more screens, shows its days, and Mây speaks first when the learner comes back. The mock comes first in the studio.

## Requirements

- **E10-REQ-40 — One conversation:** The home page, My Ocean, the daily review and the profile shall each open the same conversation, the one that belongs to no lesson. Its return control names the screen the learner came from.
- **E10-REQ-41 — Days:** A conversation, in a lesson or outside one, shall show a day line above the first message of each day. It opens at its newest message, and older messages load as the learner scrolls up.
- **E10-REQ-42 — Mây speaks first:** WHEN the learner opens this conversation and its last message is from an earlier day, Mây shall write one short opening line from the memories, the journal and the learner's path. It writes at most one a day. The learner can type before it ends.
- **E10-REQ-43 — No pressure:** An opening line shall name no missed day, no count of waiting items and no streak at risk.
- **E10-REQ-44 — Unchanged:** The conversation of a lesson, its card, its quick questions and its hint count shall work as before.

## Invariants & Boundaries

- Must not add: a list of conversations, a "new chat" control, a notification, a badge that counts messages.
- Must not change: one conversation for each lesson.
- An opening line earns and costs the learner nothing. With no model configured, no control appears.
- Write the failing test before each behavior.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E10-REQ-40 | Write on the home page, then open Mây from My Ocean, the review and the profile | The same messages each time; the return control names each screen | Browser |
| E10-REQ-41 | A conversation with messages on three days and more than one screen of them | Three day lines; opened at the newest; older ones load on scroll | Browser, phone and wide |
| E10-REQ-42 | Open the day after the last message; close and open again; open on the same day as the last message | One opening line; no second line; none | Integration, injected clock |
| E10-REQ-43 | A learner away ten days with eight due items | The line holds no number of days or items | Eval set, new case |
| E10-REQ-44 | The existing lesson suites | Pass unchanged | Browser, integration |
| Accessibility | Keyboard only, screen reader names | Day lines are read as separators; focus returns to the control that opened Mây | Browser |
| Regression | The whole existing suite | Passes | All bands |

## References

- parent — _bmad-output/initiative-onda-v1/tickets/epic-keep-one-companion/epic-keep-one-companion.md
- feature — docs/features/companion.md

## Notes

- Docs sync: the home conversation and the matching `Planned` lines of `docs/features/companion.md`.
