---
title: "Data Models — index"
type: index
status: accepted
created: 2026-12-20
updated: 2026-12-30
related: [../README.md, ../adr/0001-nextjs-and-supabase.md, public/README.md]
tags: [index, data-model, schema]
---

# Data Models

These pages hold the contract for Onda's Postgres tables. Migrations hold the SQL that implements it.

## Schemas

Every Onda table lives in `public`. Helper functions live in `private`, which has no table and no page. `public.latest_migration_version()` is run by the server, and [its contract](public/README.md#migration-version) sits with the schema. `public.learning_return_counts()` is run only by the operator, and [its contract](public/question-attempts.md#return-counts) sits with the table it counts. The four functions of a pairing are run by the server, and [their contract](public/agent-pairings.md#functions) sits with the pairings. `public.start_agent_run()`, `public.start_agent_opener()`, `public.start_first_meeting()` and `public.request_agent_run_stop()` are run by a signed-in member, and [their contract](public/agent-runs.md) sits with the runs. `public.search_lesson_passages()` is run as the caller, and [its contract](public/lesson-passages.md#search) sits with the pieces it searches. `public.companion_removed_memories()` is run as the caller, and [its contract](public/companion-memories.md) sits with the memories. `public.complete_activity()` and `public.store_review_rating()` are run by the server, and `public.review_session()` is run as the caller. [Their contract](public/review-items.md#functions) sits with the review items. `public.share_lesson()`, `public.start_lesson_update()`, `public.approve_lesson()`, `public.decline_lesson()`, `public.copy_lesson()`, `public.lesson_author()`, `public.lessons_to_review()`, `public.accept_lesson_share()`, `public.shared_lesson_preview()` and `public.lesson_learning_counts()` are run by a signed-in member, and [their contract](public/lessons.md#functions) sits with the lessons. `public.lessons_page()` and `public.courses_page()` are run as the caller. Their contracts sit with [the lessons](public/lessons.md#functions) and [the courses](public/courses.md#functions). The twelve course functions, from `public.publish_course()` to `public.course_lesson_counts()`, are run by a signed-in member, and [their contract](public/courses.md#functions) sits with the courses. A signed-in member calls `public.my_course_treasures()` and `public.open_course_treasure()` to [list and open their chests](public/course-treasures.md). `public.member_list()` and `public.member_ocean()` are run by a signed-in member, and [their contract](public/course-treasures.md#functions) sits with the treasures.

| Schema | Reference | Status | Description |
| --- | --- | --- | --- |
| `public` | [`public/`](public/README.md) | Built | Members, lessons, courses, files and learning records |

Status is `Draft`, `Designed` or `Built`. `Built` means a merged migration creates it.

## Layout

- Use one folder per schema and one file per table, such as `public/question-attempts.md` for `public.question_attempts`.
- Keep SQL names unchanged in the text.
- Skip schemas that Supabase owns, such as `auth`, `storage` and `realtime`.

**Schema `README.md`:** purpose, table index, a diagram of the relationships, and the rules its tables share.

**Table page:** one sentence that says what a row is, then fields, constraints, CRUD permissions and notes. The [`data-model-designer`](../../.agents/skills/data-model-designer/SKILL.md) skill holds the template and the shared conventions.

## Rules for every table

- [ADR-0001](../adr/0001-nextjs-and-supabase.md) sets two limits: RLS decides who can read data, and no table carries a tenant identifier.
- Change the page and its migration in the same pull request.
- Put the reason behind a design in an [ADR](../adr/README.md) and link to it.
