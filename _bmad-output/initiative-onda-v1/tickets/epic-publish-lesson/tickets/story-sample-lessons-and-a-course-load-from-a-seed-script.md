---
id: 3
type: story
title: "Sample lessons and a course load from a seed script"
parent: epic-publish-lesson
covers: [E03-REQ-15, E03-REQ-16, E03-REQ-17, E03-REQ-18, E03-REQ-19]
okrs: [OKR-3]
invariants: [INV-2, INV-4]
context:
  - docs/features/lesson-publication.md
  - docs/features/lesson-activities.md
  - docs/features/courses.md
  - docs/adr/0012-lesson-version-and-lock.md
  - docs/adr/0013-video-playback.md
  - docs/adr/0016-json-for-kind-content.md
  - docs/data-models/public/lessons.md
  - docs/data-models/public/courses.md
  - docs/data-models/public/lectures.md
  - docs/data-models/public/lecture-lessons.md
  - docs/development-guide/implementation-rules.md
after: ["8.5"]
refined: true
hitl: false
risk: medium
---

# Sample lessons and a course load from a seed script

## Description

The TypeScript seed of story 8.5 grows to load real learning content: two published lessons, one draft and one published course. A small unit-tested validator checks the lesson data first; it is the start of the server-side publication check of ADR-0012.

## Requirements

- **E03-REQ-15.1 — Rules:** The validator shall check every rule in the lesson publication feature: title, goal, Video and Quiz present, sources, questions, choices, one correct choice, explanations.
- **E03-REQ-15.2 — Every unmet rule:** IF lesson data breaks rules, THEN the validator shall return every unmet rule, not only the first.
- **E03-REQ-16.1 — Shapes:** The validator shall check each activity, question and key against one Zod schema per ADR-0016 kind.
- **E03-REQ-16.2 — Links:** The validator shall accept only video links that the ADR-0013 allow-list classifies, and reject embed code.
- **E03-REQ-17.1 (OKR-3) — Lessons:** The seed shall insert two published lessons ordered Video, Quiz, Video, Quiz with YouTube links, with `published_at` set.
- **E03-REQ-17.2 — Draft:** The seed shall insert one draft lesson for the admin preview test of story 1.1.
- **E03-REQ-18.1 — Course:** The seed shall insert one published course with two ordered lectures, each placing one published lesson.
- **E03-REQ-19.1 — Stop on failure:** IF any seed lesson fails the validator, THEN the seed shall print the unmet rules and insert no lesson.

## Invariants & Boundaries

- Binding invariants: `INV-2` (lessons open without enrollment), `INV-4` (only the seed or an admin creates content).
- Reuse: the accounts of story 8.5's seed, not new ones.
- Must not add: a Postgres import or publish function, an SQL-editor workflow, or any admin screen.

## Verification

Build sequence: `bmad-tea-automate` in red mode writes the failing acceptance tests and an ATDD checklist; `bmad-build` then turns them green.

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E03-REQ-15.1, 15.2 | Lesson with a blank goal, a Quiz with no question and a choice with no explanation | Three unmet rules named | Unit — `npm run test:unit` |
| E03-REQ-16.1 | Question content that fails its schema | Refused naming the part | Unit |
| E03-REQ-16.2 | One link per allowed source; `<iframe>`; `http://`; unsupported host | Accepted, then three refusals with reasons | Unit (release check 1 blocked embed part) |
| E03-REQ-17.1, 17.2, 18.1 | `npx supabase db reset`, then the seed | Two published lessons, one draft, one published course with two lectures | Integration — `npm run test:integration` |
| E03-REQ-19.1 | Seed fixture with a broken lesson | Seed exits non-zero; no lesson row | Integration |

Verify: Run `npx supabase db reset` and the seed, sign in as the seeded member, and see the course, its two lectures and both lessons.

## References

- parent — _bmad-output/initiative-onda-v1/tickets/epic-publish-lesson/epic-publish-lesson.md, section Requirements
- feature — docs/features/lesson-publication.md, section From draft to published lesson
- feature — docs/features/courses.md
- adr — docs/adr/0012-lesson-version-and-lock.md
- adr — docs/adr/0016-json-for-kind-content.md
- adr — docs/adr/0013-video-playback.md
- convention — docs/development-guide/implementation-rules.md, section Database and migrations

## Notes

- MVP shortcut: content comes from this seed script or from hand edits in Supabase Studio. This is a build-order choice, not a product decision. Hand edits need no story and no database enforcement.
- Release checks: the blocked-embed part of check 1 (unit); seed content for checks 3, 4 and 5.
