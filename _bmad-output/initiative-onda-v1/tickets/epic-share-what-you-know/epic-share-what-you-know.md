---
type: epic
title: Share what you know
parent: initiative-onda-v1
covers: [CAP-12, E11]
okrs: [OKR-3, OKR-7, OKR-2]
invariants: [INV-3, INV-4, INV-7, INV-8, INV-9]
sources:
  - _bmad-output/initiative-onda-v1/prd-onda-v1/prd-onda-v1.md
  - docs/features/lesson-activities.md
  - docs/features/lesson-publication.md
  - docs/features/companion.md
  - docs/adr/0009-agent-workspace.md
  - docs/adr/0012-lesson-version-and-lock.md
  - docs/adr/0016-json-for-kind-content.md
refined: false
risk: high
---

# Share what you know

## Description

Any member turns what they know into a lesson by talking with Mây. Mây asks, then drafts slides and a quiz. The member corrects the draft, shares it by link, and an admin reviews it for everyone. Slides are the second learning format beside Video: structured content that Onda draws itself.

## Outcome

A member with something to pass on has a lesson that colleagues can learn the same day, without a video and without a form.

## Rules this epic settles

| Subject | Rule |
| --- | --- |
| Slides | A new activity kind. One activity holds 1 to 10 slides. Each slide has one layout from a fixed list and plain text fields. Onda stores no HTML from an author or a model. |
| Layouts | Title, points, image, quote, comparison, steps. |
| Publishable lesson | At least one Video or one Slides activity, and at least one Quiz. |
| Authors | Every active member prepares lessons. An admin prepares them the same way. |
| Content | The lesson says what the author told Mây. Mây proposes wording, order, questions and explanations. The author checks all of it before sharing. |
| Draft | Only its author reads and changes a draft. Mây acts for the author. |
| Sharing | The author shares a draft. The lesson locks, gets a link and enters the admins' review list. Any member with the link learns it. It carries a "not reviewed" mark and appears in no list or search. |
| Review | An admin approves or declines a shared lesson, with a note on a decline. An approved lesson is published: every member finds it. A declined lesson stays reachable by its link. |
| An admin's own lesson | Sharing it publishes it. |
| Corrections | A shared or published lesson does not change, except for how many questions its quiz asks (ADR-0050). For any other correction, its author copies it into a new draft. |
| Removal | The author removes their own shared lesson. An admin removes any lesson. |
| Learning records | A shared lesson counts like any lesson for progress, stars and review. The author's preview saves nothing. |
| Author name | A member-made lesson shows its author's display name and avatar. |
| Images | Mây generates an image for a slide when the author asks. The author can also upload one. Every image has a text description. With no image model configured, Onda offers upload only. |

## Stories

| # | Story | Needs |
| --- | --- | --- |
| 1 | A learner follows slides in a lesson | — |
| 2 | A member keeps their own draft lessons | 1 |
| 3 | Mây drafts a lesson from a conversation | 2 |
| 4 | An author corrects and previews the draft | 3 |
| 5 | A member shares a lesson by link | 4 |
| 6 | An admin reviews shared lessons | 5 |
| 7 | Mây adds images to slides | 4 |

Story 1 includes Mây reading the slides of a lesson as it reads a transcript. Story 2 opens with the decision records: who owns a draft, the `shared` status, and the image model setting.

## Invariants

- **INV-3 — Open contribution:** Onda shall let every member propose a lesson for publication.
- **INV-4 — Publication authority:** IF a member lacks publication permission, THEN Onda shall reject publication by that member.
- **INV-7 — AI access:** Onda shall restrict each AI action to the requesting member's permissions.
- **INV-8 — Answer scoring:** The server shall score submitted answers.
- **INV-9 — Human approval:** Onda shall require an authorized person's approval before an agent publishes content.

## Done when

- The PRD check for this epic passes: see the PRD Epic map.

## Boundaries

- Non-goal: export to or import from PowerPoint, Google Slides or PDF. No presenter mode.
- Non-goal: HTML, scripts or free styling in a slide.
- Non-goal: adding a Video while preparing a lesson with Mây. Videos keep their current path.
- Non-goal: drafting from an uploaded document. That belongs to lesson sources.
- Non-goal: editing a shared lesson in place, or a history of versions.
- Non-goal: groups, a chosen audience, or co-authors.
- Non-goal: showing an author who learned their lesson.
- Mây never shares, publishes or removes a lesson. The author and the admin do.
- The numbers in the stories are starting values.

## References

- prd — _bmad-output/initiative-onda-v1/prd-onda-v1/prd-onda-v1.md, section Epic map
- features — docs/features/lesson-activities.md, docs/features/lesson-publication.md, docs/features/companion.md
- decisions — docs/adr/0009-agent-workspace.md, docs/adr/0012-lesson-version-and-lock.md, docs/adr/0016-json-for-kind-content.md, docs/adr/0008-model-classes.md
