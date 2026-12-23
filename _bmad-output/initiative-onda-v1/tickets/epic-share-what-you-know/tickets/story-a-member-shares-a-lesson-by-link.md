---
id: 5
type: story
title: "A member shares a lesson by link"
parent: epic-share-what-you-know
covers: [E11-REQ-40, E11-REQ-41, E11-REQ-42, E11-REQ-43, E11-REQ-44, E11-REQ-45, E11-REQ-46, E11-REQ-47, E11-REQ-48]
okrs: [OKR-2, OKR-3]
context:
  - docs/adr/0035-member-drafts-and-shared-lessons.md
  - docs/features/lesson-publication.md
  - docs/features/learning-progress.md
  - docs/features/my-ocean.md
  - docs/features/daily-review.md
  - docs/data-models/public/lessons.md
  - docs/development-guide/implementation-rules.md
  - docs/testing/README.md
after: [4]
refined: true
hitl: false
risk: high
---

# A member shares a lesson by link

## Description

The author shares a draft. The lesson locks and gets a link that any member can learn from. The author can copy it to correct it, or remove it.

## Requirements

- **E11-REQ-40 — Share:** The author shall share a draft that meets the publication rules, after one confirmation that says the lesson can no longer change. Onda names each unmet rule.
- **E11-REQ-41 — Link:** After sharing, the author shall copy the lesson's link or pass it to the device's share sheet.
- **E11-REQ-42 — Open by link:** Any active member shall open a shared lesson by its link and learn it. It shows a "not reviewed" mark and the author's name and picture.
- **E11-REQ-43 — Hidden:** A shared lesson shall appear in no list, search or index other than its author's "My lessons".
- **E11-REQ-44 — Records:** A shared lesson shall store attempts, progress, review items and rewards like a published one.
- **E11-REQ-45 — Admin's own:** Sharing by an author who is an admin shall publish the lesson in the same step.
- **E11-REQ-46 — Copy:** The author shall copy a shared or published lesson of theirs into a new draft, with its slides, quiz, keys and images.
- **E11-REQ-47 — Remove:** The author shall remove their own shared lesson after one confirmation. Its link then opens the usual not-found screen.
- **E11-REQ-48 — Author name:** A published lesson that a member wrote shall keep showing its author.

## Invariants & Boundaries

- Must not add: a chosen audience, a share to named members, a count of learners.
- Must not change: the lock rule. A shared lesson changes in no column but its status columns and soft delete.
- The author's own visit to their shared lesson is a normal learner visit.
- Copy is short and names no system part. Sizes stay within the narrow type scale. Every string exists in `messages/vi.json` and `messages/en.json`.
- Write the failing test before each behavior.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E11-REQ-40 | Share a draft with no quiz; share a valid draft; save it afterwards | Refused with the rule; shared; the save is refused | Integration, browser |
| E11-REQ-42 | Another member opens the link and finishes the lesson | Mark and author shown; progress, stars and review items stored | Browser, integration |
| E11-REQ-43 | The same member's home list, search and Mây's search | The lesson is absent | Integration |
| E11-REQ-45 | An admin shares their draft | Status `published` | Integration |
| E11-REQ-46 | Copy as the author; as another member | A new draft with new ids and the same content; refused | Integration |
| E11-REQ-47 | Remove; open the link as another member | Not found; that member's earlier records stay | Integration, browser |
| Suspended | A suspended member opens the link | Refused | Integration |
| Regression | The whole existing suite | Passes | All bands |

## References

- parent — _bmad-output/initiative-onda-v1/tickets/epic-share-what-you-know/epic-share-what-you-know.md

## Notes

- Docs sync: `docs/features/lesson-publication.md` Sharing and After sharing; new `docs/workflows/share-lesson.md`; `learning-progress.md`, `my-ocean.md` and `daily-review.md` where they say "published".
