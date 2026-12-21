---
title: Onda V1 model map
status: draft
created: 2026-12-21
updated: 2026-12-21
sources:
  - arch-spine-onda-v1.md
  - ../prd-onda-v1/prd-onda-v1.md
  - ../../../docs/adr/README.md
  - ../../../docs/data-models/public/README.md
---

# Onda V1 model map

This map names the models that the whole V1 roadmap needs. It exists to check that the v0.1 tables block no later release.

Only the v0.1 rows are designed. The [`public` schema page](../../../docs/data-models/public/README.md) is their contract. Every later row is a plan, with no fields.

## Models by release

"Source" says how firm a row is. **ADR**: a decision record requires it. **PRD**: the PRD names the noun, and its rules are open. **Maintainer**: the maintainer stated it on 2026-12-21. **Guess**: no document states it.

| Release | Model | A row is | Source |
| --- | --- | --- | --- |
| v0.1 | `members` | One person with an account | ADR-0010 |
| v0.1 | `lessons`, `lesson_activities` | One lesson. One step of a lesson. | ADR-0012 |
| v0.1 | `quiz_questions`, `quiz_question_keys` | One question. Its answer key. | ADR-0016 |
| v0.1 | `lesson_sources`, `files` | One document or note of a lesson. One stored object. | ADR-0003 |
| v0.1 | `question_attempts`, `activity_progress` | One submitted answer. One completed activity. | ADR-0011 |
| v0.1 | `courses`, `lectures`, `lecture_lessons` | One course. One lecture. One lesson placed in a lecture. Managed in Studio. | ADR-0019 |
| v0.2 | `organization_settings` | The organization's time zone and default language | ADR-0005 |
| v0.2 | `star_awards` | One award of stars, append-only | PRD |
| v0.2 | `learning_days` | One day on which a member learned | Maintainer |
| v0.3 | `course_enrollments` | One member who joined a course | PRD |
| v0.3 | `course_quizzes`, `course_quiz_questions` | One quiz of a lecture or a course. One lesson question selected into it. | Maintainer |
| v0.4 | `conversations`, `messages` | One companion conversation. One turn, append-only. | ADR-0006 |
| v0.4 | `agent_runs`, `agent_run_steps` | One agent request. One model call or tool call, with its approval. | ADR-0006 |
| v0.4 | `documents`, `document_sections`, `document_chunks` | One ingested source. One section. One chunk with its vector. | ADR-0007 |
| v0.4 | `model_settings` | The model assigned to one model class | ADR-0008 |
| v0.5 | `lesson_snapshots` | A lesson's content before one agent edit | ADR-0009 |
| v0.6 | `groups`, `group_members`, `lesson_audiences` | One group. One member of it. One group that may see a lesson. | PRD |
| v0.6 | `lesson_transitions` | One status change of a lesson, once `proposed` exists | PRD |
| Unscheduled | `learner_notes` | One private note of a learner on a lesson | Maintainer |

## What the map fixed in v0.1

| Later need | v0.1 choice |
| --- | --- |
| A course quiz selects questions from its lessons and adds none of its own. | A question is a row with a stable id. An attempt points at the question, never at the activity. |
| More activity kinds and question kinds | Kind-specific content is JSON (ADR-0016). |
| Stars and streaks | Attempts and progress keep their time. A learning day is read from them. |
| Agent approvals | The approval lives on the run step. No separate proposal table. |
| Agent tables read by one member | Every private row carries its owner's id. |

## Not decided

| Question | Needed by |
| --- | --- |
| Does a result in a course quiz show in the lesson's own history? Each attempt can record where it was answered. | v0.3 |
| Does practice outside a course count toward the course (PRD OQ-5)? | v0.3 |
| What counts as a learning day, and can a repeated lesson earn stars (PRD OQ-8)? | v0.2 |
| What happens to a message sent while an agent run is in flight? | v0.4 |
| Does the companion remember a member across conversations (ADR-0006)? | v0.4 |
| How long are conversations kept (ADR-0006)? | v0.4 |
