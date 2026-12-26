---
type: epic
title: See my courses
parent: initiative-onda-v1
covers: [CAP-14, E13]
okrs: [OKR-7, OKR-1]
invariants: []
sources:
  - _bmad-output/initiative-onda-v1/prd-onda-v1/prd-onda-v1.md
  - docs/features/courses.md
  - docs/features/my-ocean.md
  - docs/features/learning-progress.md
  - docs/features/daily-review.md
  - docs/adr/0002-access-and-realtime.md
  - docs/adr/0010-member-rights.md
  - docs/data-models/public/courses.md
refined: false
risk: high
---

# See my courses

## Description

An organization with many courses limits a course to chosen members, and learners can resume their courses or discover featured ones. A new Explore tab holds every course the learner can read, each with a cover. An admin takes a published course away again, with its lessons, and can bring it back.

## Outcome

A learner in an organization with two hundred courses opens Onda and sees the few courses they learn. A course meant for one team stays unseen by everyone else.

## Rules this epic settles

| Subject | Rule |
| --- | --- |
| Audience | A course is for `everyone` or for `invited` members. The default is `everyone`, which is today's behavior. |
| Course member | An admin adds a member to a course, one member at a time, in Supabase Studio. There is no group. |
| Status | A course is `draft`, `published` or `unpublished`. It moves from `draft` to `published`, then between `published` and `unpublished`. It never returns to `draft`, so a draft is a course nobody has seen. |
| Unpublished course | It disappears for every member, wherever it showed. An admin still reads and changes it. Publishing it again shows it as before. |
| Reading a course | A member reads a published course when it is for everyone or when they are its member. An admin reads every course. |
| A course the member cannot read | It appears nowhere. Its link shows the same not-found state as a draft course. |
| Adding to an open course | Allowed. It grants no access. It only puts the course among the member's courses. |
| Lesson in a course | A lesson placed in courses is open to a member when one of those courses is for everyone or has them as a member, and is not unpublished. A draft course counts, so a draft course for invited members already hides its lessons. An unpublished course opens no lesson. The author and an admin always read the lesson. |
| Lesson in no course | Open to every member, as today. |
| Member lessons | A lesson shared by link stays readable through its link. The author reads their own lesson. |
| Losing a course | A member removed from a course, or whose course is unpublished, loses it at the next check. Their progress, stars, reef and review records stay. Review items of a lesson they can no longer read are not offered, and return with access. Nothing tells the member. |
| My courses | The home page row shows the courses the member was added to and the courses they have started, and leaves out a finished course. A course is started when one of its lessons has progress. |
| Order of my courses | Last learned first. Courses not started follow, newest addition first. |
| Joining | A member never joins a course by an action. Learning its first lesson is enough. |
| Cover | A course has an optional cover image, set in Studio. Without one, the course shows its theme artwork. A cover is read with its course. |
| Explore | A new tab lists every course the member can read as cover cards: not started, in progress and finished, each with its state. A search by title narrows the list. A card opens the course map. |
| Lessons tab | It lists every lesson the member can read, in a course or not, with a search by title. Each lesson names the courses that hold it and that the member can read. A course name opens its map. The tab no longer groups lessons by course and lecture. |
| Featured courses (E13-REQ-50 through E13-REQ-57) | Follow [course discovery](../../../../docs/features/courses.md#featured-courses) and [Home selection](../../../../docs/features/home-page.md#featured-courses). |
| Cover choices (E13-REQ-60 through E13-REQ-62) | The owner can upload a cover or choose a preset. |
| Bottom bar | Home, Explore, Lessons, Review. The wide-screen rail holds the same four. |
| Me | The avatar and name in the home greeting open the Me page. Me leaves the bar and the rail. |
| Home greeting | The learner's avatar, larger, and name sit on the left. Mây's picture and line sit on the right. |
| No obligation | Being added sets no deadline, no required completion and no reminder. |
| Mây | Mây reads lessons as the member, so it finds and cites only lessons the member can read. |

## Stories

| # | Story | Needs |
| --- | --- | --- |
| 1 | An admin limits a course to chosen members | — |
| 2 | A lesson follows the audience of its courses | 1 |
| 3 | The home page shows my courses | 1 |
| 4 | A learner explores courses | 1 |
| 5 | The greeting opens Me and shows Mây on the right | — |
| 6 | [Learners discover featured courses](tickets/story-learners-discover-featured-courses.md) | 3, 4 |
| 7 | [An owner chooses a course cover](tickets/story-an-owner-chooses-a-course-cover.md) | 3, 4 |

Story 1 builds the tables and the read rules of a course, its lectures and its placements per ADR-0040: the audience, the course members, the `unpublished` status and the cover. It ends with the Studio guide. Story 2 changes the read policy of a lesson and checks every reader of a lesson: the Lessons tab, a direct link, the keep-learning card, the daily review, the lesson summary and Mây's search. Story 1 also designs the cover. Story 4 adds the Explore tab, changes the bar and the rail, and turns the Lessons tab into one searchable list of lessons, each naming its courses. Story 5 changes the home greeting and removes Me from the bar and the rail.

## Done when

- The PRD check for this epic passes: see the PRD Epic map.

## Boundaries

- Non-goal: groups of members, and adding members in bulk.
- Non-goal: an administration screen. Studio holds the audience and the members.
- Non-goal: deadlines, required completion, reminders and a notice that a course was added.
- Non-goal: letting a learner finish a course after it is unpublished.
- Non-goal: an audience on a single lesson. A lesson is limited by placing it in a course.
- Non-goal: a request to join a course.
- Non-goal: categories and tags for courses.
- Non-goal: a report of who finished a course. Progress stays private to the learner.

## References

- prd — _bmad-output/initiative-onda-v1/prd-onda-v1/prd-onda-v1.md, section Epic map
- features — docs/features/courses.md, docs/features/my-ocean.md, docs/features/daily-review.md
- workflows — docs/workflows/manage-course.md
- decisions — docs/adr/0040-course-gate.md, docs/adr/0002-access-and-realtime.md, docs/adr/0010-member-rights.md
- tables — docs/data-models/public/courses.md, docs/data-models/public/course-members.md, docs/data-models/public/lessons.md, docs/data-models/public/files.md
