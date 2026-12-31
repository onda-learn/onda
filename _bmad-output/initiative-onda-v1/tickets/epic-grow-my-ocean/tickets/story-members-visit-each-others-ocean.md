---
id: 5
type: story
title: "Members visit each other's ocean"
parent: epic-grow-my-ocean
covers: [E06-REQ-14, E06-REQ-15, E06-REQ-16]
okrs: [OKR-1]
invariants: [INV-1, INV-6]
context:
  - docs/features/my-ocean.md
  - docs/features/learning-progress.md
  - docs/features/account-access.md
  - docs/adr/0010-member-rights.md
  - .agents/skills/onda-design-system/references/DESIGN.md
  - docs/development-guide/implementation-rules.md
after: [4]
refined: true
hitl: false
risk: medium
---

# Members visit each other's ocean

## Description

Members see who else learns in Onda and what each one has collected. A member list shows everyone with their treasures. Choosing a person opens their ocean. There is nothing to set up.

## Requirements

- **E06-REQ-14.1 — Member list:** The list shall show every active member, the one with the most opened treasures first. Members with the same number follow in order of name.
- **E06-REQ-14.2 — Row:** Each row shall show the member's avatar, name and up to 16 of their newest opened treasures.
- **E06-REQ-14.4 — Name:** Onda shall show the member's nickname, or their display name when they have no nickname. The order by name uses the same name.
- **E06-REQ-14.3 — Entry:** The bottom bar, and the left rail on wide screens, shall hold Home, Explore, Lessons and People, in this order. My Ocean shall link to the list too.
- **E06-REQ-14.5 — Review:** The home page shall always link to Review, which leaves the bar.
- **E06-REQ-15.1 — Visit:** WHEN a member chooses a person in the list, Onda shall show that person's reef and all their opened treasures.
- **E06-REQ-15.2 — Course name:** Onda shall give a visitor no course name of another member's treasure.
- **E06-REQ-15.3 — Not active:** IF the person is not an active member, THEN Onda shall answer that the page is not found.
- **E06-REQ-16.1 — Still private:** Onda shall give a visitor no stars, streak, lesson names, dates, answers or unopened chests of another member.
- **E06-REQ-16.2 — Privacy page:** The privacy page shall say that other members can see a member's reef and opened treasures.

## Invariants & Boundaries

- INV-1 — Voluntary learning. INV-6 — Visible audience.
- Supersedes E06-REQ-03.5: the reef is no longer visible to its owner only.
- Out: rank numbers, treasure count, privacy setting, search, reactions, comments.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E06-REQ-14.1, 14.2 | Active members with 3, 1 and 1 treasures, and one suspended | Three rows: the member with 3 first, then the other two in order of name | Integration — `pnpm test:integration` |
| E06-REQ-14.3, 15.1 | Open the list from the bar, then a person | That person's reef and treasures | Browser — `pnpm test:e2e` |
| E06-REQ-14.4 | One member with a nickname, one without | The nickname, and the display name | Integration |
| E06-REQ-15.2 | Visit a member with treasures | The treasures, and no course name in the response | Integration |
| E06-REQ-15.3 | Address of a suspended member | Not found | Integration |
| E06-REQ-16.1 | Read another member's data as a member and as an admin | None of the private fields in the response | Integration |
| E06-REQ-14.5 | Open Home with and without an item due | A link to Review both times | Browser |
| E06-REQ-16.2 | Open the privacy page in English and Vietnamese | The new sentence in both | Browser |

Verify: Sign in, open the member list from the bottom bar, choose a colleague and see their reef and treasures.

## References

- parent — _bmad-output/initiative-onda-v1/tickets/epic-grow-my-ocean/epic-grow-my-ocean.md
- previous — story 6.4 in the same folder
- design — .agents/skills/onda-design-system/references/DESIGN.md

## Notes

- Decision (2027-01-01, maintainer): every member's ocean is visible to the others. There is no setting, because a treasure takes a whole course and a large difference takes 20 to 30 courses.
- Decision (2027-01-01, maintainer): the member with the most treasures comes first. `why-onda.md` says that Onda has no rankings, so its text changes with this story.
- Decision (2027-01-01, maintainer): the list takes the place of Review in the bar, because five items are crowded. Review moves to the home page.
- Assumption: the item reads "People" in English and "Bạn học" in Vietnamese.
- The release notes tell current members that their ocean becomes visible.
- Docs sync: `home-page.md`, `daily-review.md`, `my-ocean.md`, `learning-progress.md`, `account-access.md` and `why-onda.md` in `docs/features/`, and ADR-0010. The epic and the PRD still list a shared ocean as a non-goal.
