---
type: epic
title: Watch, practice and review
parent: initiative-onda-v1
covers: [CAP-1, E01]
okrs: [OKR-1, OKR-4]
invariants: [INV-1, INV-2, INV-6, INV-8]
sources:
  - _bmad-output/initiative-onda-v1/initiative-onda-v1.md
companions:
  - _bmad-output/initiative-onda-v1/ux-quick-onda/ux-quick-onda.md
  - _bmad-output/initiative-onda-v1/ux-quick-onda/EXPERIENCE.md
  - _bmad-output/initiative-onda-v1/arch-spine-onda-v1/arch-spine-onda-v1.md
refined: true
risk: high
---

# Watch, practice and review

## Description

A member opens a published lesson on a phone, watches each video, answers each quiz and reads why a choice was right or wrong. Onda saves progress by activity, resumes at the next step and lets the member review earlier questions. Story 1 is the MVP boundary "Onda runs". Story 2 puts Onda at a public URL.

## Outcome

A member practices a lesson at their own pace and returns on another day to review (OKR-1), without enrollment or deadlines.

## OKRs

| ID | Measure | Baseline | Passable | Good | Excellent | How Measured | Owning Stories |
| --- | --- | --- | --- | --- | --- | --- | --- |
| OKR-1 | Voluntary return | None | Open (OQ-1) | Open | Open | One SQL function returns counts of members with attempts on one day and on two or more days | 1 |
| OKR-4 | Independent application | None | Open (OQ-1) | Open | Open | Manual follow-up a week later, without AI; Onda keeps every attempt | 1 |

## Invariants

- **INV-1 — Voluntary learning:** Onda shall let a member stop learning without an overdue obligation.
- **INV-2 — Independent access:** Onda shall let a member open any permitted lesson without course enrollment.
- **INV-6 — Visible audience:** Onda shall show members who can see their learning progress.
- **INV-8 — Answer scoring:** The server shall score submitted answers.

## Requirements

- **E01-REQ-01 — Lesson list:** Onda shall list published lessons grouped by published course and lecture in order, then lessons in no course.
- **E01-REQ-02 — Privacy notice:** WHEN a member opens a lesson, Onda shall state who can see their progress, including the operator's database access.
- **E01-REQ-03 — Position:** Onda shall show a progress bar and the position, such as "Activity 2 of 4", on every activity.
- **E01-REQ-04 — One player:** Onda shall play every video link through the one video component of ADR-0013.
- **E01-REQ-05 — Video to quiz:** WHEN a video ends and a Quiz follows, Onda shall show the first question and move focus to it.
- **E01-REQ-06 — Video to video:** WHEN a video ends and a Video follows, Onda shall offer to play the next video.
- **E01-REQ-07 — Manual quiz action:** Onda shall keep a manual action to open the next quiz visible on every video.
- **E01-REQ-08 — No false completion:** IF playback pauses or fails, THEN Onda shall keep that Video incomplete and offer to retry playback.
- **E01-REQ-09 — Server scoring:** WHEN a member submits a choice, the server shall score it and return the explanation of that choice only.
- **E01-REQ-10 — One attempt per id:** IF the server receives an attempt id it already stored, THEN it shall return the stored result and store nothing.
- **E01-REQ-11 — Retry or continue:** WHEN a member reads feedback, Onda shall offer a retry and a continuation in the planned order.
- **E01-REQ-12 — Completion:** The server shall record a Video complete at its end and a Quiz complete when the member has answered as many different questions as it asks.
- **E01-REQ-13 — Resume:** WHEN a member reopens a lesson, Onda shall open the activity after the furthest completed one, or the first.
- **E01-REQ-14 — Free order:** Onda shall let a member open any activity of a lesson in any order.
- **E01-REQ-15 — Summary:** WHEN every activity of a lesson is complete, Onda shall show the lesson summary.
- **E01-REQ-16 — Review list:** Onda shall list the lessons a member has practiced, with an empty state that links to the lesson list.
- **E01-REQ-17 — Question first:** WHEN a member reviews an answered question, Onda shall show the question before the earlier answer.
- **E01-REQ-18 — Lost connection:** IF a submission or progress save fails, THEN Onda shall keep the choice and retry with the same request.
- **E01-REQ-19 — Access lost:** IF a lesson is deleted or the member loses access, THEN Onda shall show the access-lost state without lesson content.
- **E01-REQ-20 — Private records:** The database shall let only the owning member read their attempts and progress.
- **E01-REQ-21 (OKR-1) — Return counts:** The telemetry function shall return counts of members with attempts on one day and on two or more days.
- **E01-REQ-22 — Admin preview:** WHEN an admin opens a draft in the learner screens, the server shall score answers and store no attempt or progress.
- **E01-REQ-25 (OKR-4) — Kept attempts:** The database shall keep every attempt with its time, so a later follow-up can compare answers.
- **E01-REQ-23 — Public URL:** Onda shall serve the learner journey at a public HTTPS URL on one Supabase Cloud project and one app host.
- **E01-REQ-24 — Repeatable deploy:** The deploy steps shall reach a working installation through migrations, the seed and environment variables only.

## Story Coverage Matrix

| Story | Chunky Vertical Slice | Requirements Covered | Binding Invariants | OKRs Moved |
| --- | --- | --- | --- | --- |
| **1** | Take, resume and review a lesson (MVP boundary) | E01-REQ-01 to E01-REQ-22, E01-REQ-25 | INV-1, INV-2, INV-6, INV-8 | OKR-1, OKR-4 |
| **2** | Onda runs at a URL (dropped: each organization deploys its own installation) | E01-REQ-23, E01-REQ-24 | None | None |

## Done when

- On a phone viewport, a seeded member takes Video, Quiz, Video, Quiz, signs out at the third activity and resumes there (release checks 3, 5; check 4 resume part).
- Integration tests prove server scoring, one attempt per id, no record for a draft preview, and that only the owner reads attempts and progress.
- The OKR-1 counts function returns counts only and no member id.
- A person signs in on a real phone at the public URL and completes a sample lesson.
- `docs/features/learning-progress.md`, `docs/workflows/take-lesson.md` and `docs/workflows/review-lesson.md` say `Built` for what shipped.

## Boundaries

- Non-goal: themed maps, enrollment, course quizzes, streaks, stars, My Ocean, the companion, reminders and pass marks.
- Non-goal: offline use through a service worker; a self-hosted deploy target in story 2 (the spike covers self-hosted).
- Touch point: uploaded-video playback links; owner: epic-submit-video-lesson (2.2).
- Touch point: screen mocks; owner: epic-connect-invited-members (8.2).

## References

- parent — _bmad-output/initiative-onda-v1/initiative-onda-v1.md, section Capabilities
- prd — _bmad-output/initiative-onda-v1/prd-onda-v1/prd-onda-v1.md, section Learning activities
- design — _bmad-output/initiative-onda-v1/ux-quick-onda/EXPERIENCE.md, section Key flows
- architecture — _bmad-output/initiative-onda-v1/arch-spine-onda-v1/arch-spine-onda-v1.md, section Invariants and decisions (AD-5, AD-7, AD-9)
- convention — docs/development-guide/implementation-rules.md
- feature — docs/features/learning-progress.md
- feature — docs/features/courses.md
- workflow — docs/workflows/take-lesson.md
- workflow — docs/workflows/review-lesson.md

## Notes

- Decision (2026-12-21): One chunky learner story. Take, resume and review share the same views, records and scoring path, so they verify together.
- Decision (2026-12-21): Deploy sits in this epic as story 2, so it can wait on the learner journey without a cross-epic cycle.
