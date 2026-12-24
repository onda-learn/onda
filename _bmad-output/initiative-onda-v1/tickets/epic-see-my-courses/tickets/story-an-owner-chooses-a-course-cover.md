---
id: 7
type: story
title: "An owner chooses a course cover"
parent: epic-see-my-courses
covers: [E13-REQ-60, E13-REQ-61, E13-REQ-62]
okrs: [OKR-1]
context:
  - docs/features/courses.md
  - docs/workflows/manage-course.md
  - docs/data-models/public/courses.md
  - .agents/skills/onda-design-system/references/DESIGN.md
  - docs/data-models/public/files.md
after: [3, 4]
refined: true
hitl: false
risk: medium
---

# An owner chooses a course cover

## Description

An owner gives a course a recognizable image on Home and in Explore.

## Requirements

- **E13-REQ-60** The owner shall choose an uploaded cover or one of twelve preset illustrations across islands, mountains and space.
- **E13-REQ-61** If the owner clears the cover, then course cards shall display the map theme artwork.
- **E13-REQ-62** When creating starter courses, the loader shall assign the palm beach to Vietnamese and the waterfall island to English.

## Invariants & Boundaries

- Course visibility and lesson progress follow the existing access rules.
- The operator uses Supabase Studio for course management.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| 60 | Select a preset, then replace it with an upload | Home and Explore show the same choice. The map theme stays intact | Browser |
| 60 | Unknown key or two cover sources | Database refuses the edit | Integration |
| 61 | Clear both sources | Cards show theme artwork | Browser |
| 62 | Load both languages | Both use islands with distinct covers | Unit |

## References

- Parent — _bmad-output/initiative-onda-v1/tickets/epic-see-my-courses/epic-see-my-courses.md, Rules this epic settles
- Design — .agents/skills/onda-design-system/references/DESIGN.md
- Starter courses — docs/features/installation-and-upgrades.md, Featured starter courses
