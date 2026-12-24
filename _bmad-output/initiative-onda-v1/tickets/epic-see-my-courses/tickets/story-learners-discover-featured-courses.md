---
id: 6
type: story
title: "Learners discover featured courses"
parent: epic-see-my-courses
covers: [E13-REQ-50, E13-REQ-51, E13-REQ-52, E13-REQ-53, E13-REQ-54, E13-REQ-55, E13-REQ-56, E13-REQ-57]
okrs: [OKR-1]
context:
  - docs/features/courses.md
  - docs/workflows/manage-course.md
  - docs/data-models/public/courses.md
  - .agents/skills/onda-design-system/references/DESIGN.md
  - docs/features/home-page.md
after: [3, 4]
refined: true
hitl: false
risk: medium
---

# Learners discover featured courses

## Description

Learners find new courses on Home and return to courses they started through My courses.

## Requirements

- **E13-REQ-50** Only an admin shall change the featured mark on any course.
- **E13-REQ-51** When creating a starter course, the loader shall feature it.
- **E13-REQ-52** Home shall show up to eight unstarted featured courses outside My courses, most recently published first, after My courses.
- **E13-REQ-53** If no courses qualify, then Home shall omit Featured courses.
- **E13-REQ-54** Explore shall list every readable published course once, with featured unstarted courses first, then other unstarted courses, courses in progress and finished courses.
- **E13-REQ-55** Explore shall order each group by publication time, newest first.
- **E13-REQ-56** When a learner completes the first activity, Onda shall stop prioritizing that course for that learner.
- **E13-REQ-57** When a learner searches by title, Explore shall preserve the order of matching courses.

## Invariants & Boundaries

- Course visibility and lesson progress follow the existing access rules.
- The operator uses Supabase Studio for course management.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| 50 | Owner and admin toggle the same course | Only the admin succeeds | Integration |
| 51 | Load both languages, clear one mark and reload | Both start featured. The cleared mark stays off | Integration |
| 52–55 | Ten featured courses, newest already in My courses | Home offers the next eight. Explore includes all ten | Unit |
| 53, 56 | Complete one activity of the only featured course | Featured disappears for this learner. My courses opens the map | Browser |
| 54–57 | Search across all four groups | Each match appears once in group order | Browser |

## References

- Parent — _bmad-output/initiative-onda-v1/tickets/epic-see-my-courses/epic-see-my-courses.md, Rules this epic settles
- Design — .agents/skills/onda-design-system/references/DESIGN.md
- Starter courses — docs/features/installation-and-upgrades.md, Featured starter courses
