---
id: 7
type: story
title: "Members choose an avatar"
parent: epic-connect-invited-members
covers: [E08-REQ-24]
okrs: []
invariants: []
context:
  - docs/features/account-access.md
  - docs/data-models/public/members.md
  - assets/onda/README.md
  - docs/development-guide/implementation-rules.md
after: [5]
refined: true
hitl: false
risk: low
---

# Members choose an avatar

## Description

A member picks one of eight ocean portraits on their profile. Onda has no avatar upload. The mascot Mây stays distinct from member avatars.

## Requirements

- **E08-REQ-24.1 — Choices:** The profile shall offer the eight portraits of `assets/onda/avatars/`: octopus, turtle, seal, puffer, shark, jelly, penguin, otter. Each has a localized label.
- **E08-REQ-24.2 — Save:** WHEN a member picks a portrait, Onda shall save it on their own member row and show it selected. A member can change it at any time.
- **E08-REQ-24.3 — No choice yet:** Until a member picks one, Onda shall show a neutral placeholder with the first letter of their display name. Onda never picks for them and never requires a choice.
- **E08-REQ-24.4 — Where it shows:** The avatar shall show on the profile, on My Ocean, and as the link to the profile on the lesson list.
- **E08-REQ-24.5 — Stored value:** The database shall accept only the eight identifiers or no value.
- **E08-REQ-24.6 — Picker access:** The picker shall be one radio group: arrow keys move, each option names its animal, the selected state is not color alone, and every target is at least 44 px.
- **E08-REQ-24.7 — Own row only:** A member shall not be able to set another member's avatar.

## Invariants & Boundaries

- Must not add: upload, cropping, an avatar in first-run, avatars visible to other members.
- Only `members.avatar` is new in the database.
- The picker gets a studio mock first (story 8.2 rule).

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E08-REQ-24.5 | Write an unknown identifier | Refused by the database | Integration — `npm run test:integration` |
| E08-REQ-24.7 | Member A updates member B's avatar | No row changed | Integration |
| E08-REQ-24.2, 24.4 | Member picks the turtle, reloads, opens lessons and My Ocean | Turtle selected and shown in all three places | Browser — `npm run test:e2e` |
| E08-REQ-24.3 | New member opens the profile | Placeholder with their initial; nothing selected | Browser |
| E08-REQ-24.6 | Keyboard through the picker | Arrow keys move the selection; names announced | Browser |

Verify: Sign in, open the profile, pick an avatar, and see it on the lesson list and My Ocean.

## References

- parent — _bmad-output/initiative-onda-v1/tickets/epic-connect-invited-members/epic-connect-invited-members.md
- design — assets/onda/ocean.html (picker prototype), assets/onda/README.md, section Ocean collection

## Notes

- Docs sync: `docs/features/account-access.md` (profile), `docs/data-models/public/members.md` (`avatar`).
