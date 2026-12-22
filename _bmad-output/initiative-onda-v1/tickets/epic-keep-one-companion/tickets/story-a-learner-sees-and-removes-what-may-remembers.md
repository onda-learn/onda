---
id: 4
type: story
title: "A learner sees and removes what Mây remembers"
parent: epic-keep-one-companion
covers: [E10-REQ-30, E10-REQ-31, E10-REQ-32, E10-REQ-33]
okrs: [OKR-1]
invariants: [INV-5]
context:
  - docs/features/companion.md
  - docs/workflows/manage-may-memory.md
  - docs/data-models/public/companion-memories.md
  - docs/data-models/public/companion-journal-entries.md
  - docs/development-guide/implementation-rules.md
  - docs/testing/browser-tests.md
after: [3]
refined: true
hitl: false
risk: medium
---

# A learner sees and removes what Mây remembers

## Description

One section of the profile, "What Mây remembers". The learner reads every memory and recent journal entry, and removes any of them. The mock comes first in the studio, in every state, and production uses the same components.

## Requirements

- **E10-REQ-30 — See:** The profile shall show the learner's memories, the newest first, and their journal entries by day, each with its title. It says in one line that only the learner can read them.
- **E10-REQ-31 — Remove one:** The learner shall remove one memory or one journal entry with one control. The row leaves the list at once, and Mây no longer uses it.
- **E10-REQ-32 — Remove all:** One control shall remove every memory and every journal entry after one confirmation.
- **E10-REQ-33 — Empty and off:** With nothing remembered, the section says so in one line. With no AI model configured, the section does not appear.

## Invariants & Boundaries

- Must not add: an edit field for a memory, a search, an export.
- Must not change: the rest of the profile.
- The learner removes only their own rows. No admin screen shows them.
- Copy is short and names no system part. Sizes stay within the narrow type scale.
- Write the failing test before each behavior.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E10-REQ-30 | A learner with three memories and two journal entries | All five, in order, with the privacy line | Browser, phone and wide |
| E10-REQ-31 | Remove one memory; reload; start a run | Gone from the list; still gone; absent from the run's input | Browser, integration |
| E10-REQ-31 | Remove a memory of another member by its id | Refused | Integration |
| E10-REQ-32 | Remove all and confirm; remove all and cancel | Empty state; nothing changes | Browser |
| E10-REQ-33 | A learner with nothing remembered; no model configured | The one line; no section | Browser |
| Accessibility | Keyboard only | Every control is reachable and named; focus moves to the next row after a removal | Browser |
| Regression | The whole existing suite | Passes | All bands |

## References

- parent — _bmad-output/initiative-onda-v1/tickets/epic-keep-one-companion/epic-keep-one-companion.md
- workflow — docs/workflows/manage-may-memory.md

## Notes

- Docs sync: `docs/workflows/manage-may-memory.md` and its index row (Built); the matching lines of `docs/features/companion.md`.
