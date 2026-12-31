---
id: 1
type: story
title: "Members take, resume and review a lesson on a phone"
parent: epic-watch-practice-review
covers: [E01-REQ-01, E01-REQ-02, E01-REQ-03, E01-REQ-04, E01-REQ-05, E01-REQ-06, E01-REQ-07, E01-REQ-08, E01-REQ-09, E01-REQ-10, E01-REQ-11, E01-REQ-12, E01-REQ-13, E01-REQ-14, E01-REQ-15, E01-REQ-16, E01-REQ-17, E01-REQ-18, E01-REQ-19, E01-REQ-20, E01-REQ-21, E01-REQ-22, E01-REQ-25]
okrs: [OKR-1, OKR-4]
invariants: [INV-1, INV-2, INV-6, INV-8]
context:
  - _bmad-output/initiative-onda-v1/ux-quick-onda/EXPERIENCE.md
  - _bmad-output/initiative-onda-v1/ux-quick-onda/ux-quick-onda.md
  - _bmad-output/initiative-onda-v1/ux-quick-onda/screenshots/01-video.png
  - _bmad-output/initiative-onda-v1/ux-quick-onda/screenshots/02-quiz.png
  - _bmad-output/initiative-onda-v1/ux-quick-onda/screenshots/03-retry.png
  - _bmad-output/initiative-onda-v1/ux-quick-onda/screenshots/04-correct.png
  - docs/features/learning-progress.md
  - docs/features/courses.md
  - docs/workflows/take-lesson.md
  - docs/workflows/review-lesson.md
  - docs/adr/0011-database-clients.md
  - docs/adr/0013-video-playback.md
  - docs/data-models/public/question-attempts.md
  - docs/data-models/public/activity-progress.md
  - docs/development-guide/implementation-rules.md
after: ["8.2", "8.5", "3.3"]
refined: true
hitl: false
risk: high
---

# Members take, resume and review a lesson on a phone

## Description

**MVP boundary: when this story is done, Onda runs.** A real person signs in on a phone, picks a published lesson from a list grouped by course and lecture, watches, answers with server scoring and per-choice explanations, retries, leaves, resumes at the right activity and reviews. An admin can open a draft in the same screens as a preview that stores nothing.

## Requirements

- **E01-REQ-01.1 — Grouped list:** The lesson list shall show each published course, its lectures in order and their published lessons in order.
- **E01-REQ-01.2 — Loose lessons:** The lesson list shall show published lessons that belong to no course after the courses.
- **E01-REQ-01.3 — No enrollment:** WHEN a member opens any listed lesson, Onda shall open it without a join or enrollment step.
- **E01-REQ-02.1 — Notice:** WHEN a member opens a lesson, Onda shall state that only they see their progress and that the operator has database access.
- **E01-REQ-03.1 — Position:** Each activity screen shall show a progress bar and "Activity n of m".
- **E01-REQ-04.1 — Player:** Onda shall play each video link through the one video component, which reports `ended` and `error` only.
- **E01-REQ-04.3 — Frame hosts:** The Content Security Policy shall list the frame hosts of the ADR-0013 allow-list and no other frame host.
- **E01-REQ-04.2 — Loading:** WHILE a video loads, Onda shall show the loading state with the title and exit visible.
- **E01-REQ-05.1 — Video to quiz:** WHEN a video ends before a Quiz, Onda shall show the first question and move focus to it.
- **E01-REQ-06.1 — Video to video:** WHEN a video ends before another Video, Onda shall offer to play the next video.
- **E01-REQ-07.1 — Manual action:** Every video screen shall show a manual action that opens the next quiz.
- **E01-REQ-08.1 — Playback error:** IF playback fails, THEN Onda shall show the playback-error state with Retry and keep the Video incomplete.
- **E01-REQ-08.2 — Pause:** IF a member pauses or leaves a video, THEN the server shall record no completion for it.
- **E01-REQ-09.1 — Select then check:** Onda shall let a member tap a whole answer row and change the selection before pressing Check.
- **E01-REQ-09.2 — Scoring:** WHEN a member presses Check, the server shall read the key, store the attempt and return the result and that choice's explanation only.
- **E01-REQ-09.3 — Foreign choice:** IF a response names a choice of another question, THEN the server shall refuse it with `invalid`.
- **E01-REQ-09.4 — Checking:** WHILE an answer is checked, Onda shall show the checking state and block a second submission.
- **E01-REQ-10.1 — Idempotent:** IF the same attempt id arrives twice, THEN the server shall store one attempt and return the same result both times.
- **E01-REQ-11.1 — After feedback:** WHEN feedback shows, Onda shall offer Try again and a way on. WHEN another activity is left after the last one, the way on shall name it.
- **E01-REQ-11.2 — No forced replay:** IF an answer is wrong and this Quiz is not all that is left, THEN Onda shall still offer the way on without a replay.
- **E01-REQ-12.1 — Video complete:** WHEN the browser reports 90% of the length or `ended`, the server shall store progress for that Video once.
- **E01-REQ-12.2 — Quiz complete:** WHEN the member has right attempts at as many different questions of a Quiz as it asks (one by default), the server shall store progress for that Quiz once.
- **E01-REQ-12.3 — Confirmed only:** Onda shall show saved progress only after the server confirms it.
- **E01-REQ-13.1 — Resume:** WHEN a member reopens a lesson, Onda shall open the activity after the furthest completed one, or the first.
- **E01-REQ-14.1 — Free order:** Onda shall let a member open any activity from the progress bar in any order.
- **E01-REQ-15.1 — Summary:** WHEN every required activity is complete, Onda shall show the lesson summary.
- **E01-REQ-15.2 — Not early:** WHILE any required activity is incomplete, Onda shall not show the lesson summary.
- **E01-REQ-16.1 — Review list:** The review screen shall list lessons with the member's attempts, or "Nothing to review yet." with a link to lessons.
- **E01-REQ-17.1 — Question first:** WHEN a member reviews a question, Onda shall show it unanswered first, with the earlier result behind a reveal and replay available.
- **E01-REQ-18.1 — Offline:** IF a submission fails for lost connection, THEN Onda shall keep the choice and offer Retry.
- **E01-REQ-18.3 — Same id:** WHEN a member presses Retry, Onda shall resend the same attempt id.
- **E01-REQ-18.2 — Save failed:** IF a progress save fails, THEN Onda shall show the save-failed state and retry without another attempt.
- **E01-REQ-19.1 — Access lost:** IF the lesson is deleted or the member is suspended, THEN Onda shall show the access-lost state with no lesson content.
- **E01-REQ-20.1 — Own records:** The server shall read a member's attempts and progress through the member client only.
- **E01-REQ-21.1 (OKR-1) — Counts:** The telemetry function shall return two counts, members with attempts on exactly one day and on two or more days, and no member id.
- **E01-REQ-21.2 — Counts caller:** IF a member or admin session calls the telemetry function, THEN the database shall refuse; only the operator's database role runs it.
- **E01-REQ-25.1 (OKR-4) — Kept attempts:** The server shall keep every attempt of a member, including retries, with its time.
- **E01-REQ-22.1 — Admin preview:** WHEN an admin opens a draft lesson by its link, Onda shall show it in the learner screens.
- **E01-REQ-22.2 — Preview stores nothing:** WHEN an admin answers in a draft, the server shall score with the key and store no attempt or progress.

## Invariants & Boundaries

- Binding invariants: `INV-1` (no overdue state or forced replay), `INV-2` (no enrollment), `INV-6` (notice), `INV-8` (server scoring).
- Must not change: the tables and RLS of 8.4, or the seed of 3.3.
- Must not add: maps, enrollment, course quizzes, rewards or reminders. Uploaded-video playback waits for 2.2.
- Each screen matches its `/studio` mock from 8.2. Production code never imports from `app/studio/`.

## Verification

Build sequence: the learner mocks exist in `/studio` (8.2); `bmad-tea-automate` in red mode writes the failing acceptance tests and an ATDD checklist; `bmad-build` then turns them green.

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E01-REQ-01.1, 01.2, 01.3 | Seeded member opens the list at a phone viewport | Course, lecture and its lesson first, then the loose lesson; one tap opens a lesson | Browser — `npm run test:e2e` |
| E01-REQ-02.1, 03.1, 05.1 | Open the four-activity sample; the test player fires `ended` | Notice shown; "Activity 1 of 4"; first question focused | Browser (release check 2 video-to-quiz part) |
| E01-REQ-09.2, 11.1 | Choose the wrong choice, Check, Try again, choose the right one | Wrong feedback with its explanation, then correct feedback | Browser (release check 3) |
| E01-REQ-06.1, 13.1 | Continue to activity 3, sign out, sign in, reopen | First quiz led to the second video; lesson opens at activity 3 | Browser (release check 4 sequence and resume parts) |
| E01-REQ-17.1 | Open review, pick the first question | Question shown unanswered before the earlier result; replay available | Browser (release check 5) |
| E01-REQ-15.1 | Complete all four activities | Summary shown | Browser |
| E01-REQ-22.1 | Admin opens a draft by link | Draft shown in learner screens | Browser |
| E01-REQ-09.2, 09.3 | Score as member; response with a foreign choice id | Result and one explanation only; foreign choice `invalid` | Integration — `npm run test:integration` |
| E01-REQ-10.1, 18.1 | Same attempt id twice | One attempt; equal responses | Integration |
| E01-REQ-12.1, 12.2, 08.2 | `ended` reported twice; quiz with two questions, one answered | One Video progress row; no Quiz row until the second answer | Integration |
| E01-REQ-22.2 | Admin answers in a draft | Result returned; no attempt, no progress | Integration |
| E01-REQ-20.1 | Another member and an admin read a member's attempts | No row | Integration (release check 7 progress part) |
| E01-REQ-19.1 | Lesson deleted, or member suspended, mid-lesson; next action | `forbidden` or `not_found`; no content returned | Integration (release check 9: learning denied after suspension) |
| — | Admin right revoked mid-lesson | Learning actions still succeed | Integration (release check 9: learning allowed) |
| E01-REQ-21.1 | Attempts on one day and on two days | Counts 1 and 1; no ids | Integration |
| E01-REQ-25.1 | Wrong answer, then a retry | Two attempts with times | Integration |
| E01-REQ-21.2 | Member and admin sessions call the telemetry function | Refused | Integration |
| E01-REQ-04.3 | Response headers of a lesson page | CSP frame hosts equal the allow-list hosts | Unit — `npm run test:unit` |
| E01-REQ-04.1, 07.1, 11.2, 14.1, 15.2 | Wrong answer then Continue; tap activity 4 from the bar; manual quiz action on a video | Continues without replay; activity 4 opens; quiz opens; no summary while incomplete | Browser |
| E01-REQ-12.3, 18.3 | Progress save delayed, then Retry after an offline failure | No saved mark until confirmed; retry carries the first attempt id | Unit — `npm run test:unit` |
| E01-REQ-13.1 | Resume rule for none, some and all complete | First, next, summary | Unit — `npm run test:unit` |
| E01-REQ-04.2, 08.1, 09.4, 16.1, 18.2 | Each state | Matches its `/studio` mock | Browser (one screenshot test per state) |

Verify: On a real phone against the local stack, sign in as the seeded member, take the four-activity sample, answer wrong then right, sign out at activity 3, sign back in, resume at activity 3, and review the first question before replaying the video.

## References

- parent — _bmad-output/initiative-onda-v1/tickets/epic-watch-practice-review/epic-watch-practice-review.md, section Requirements
- design — _bmad-output/initiative-onda-v1/ux-quick-onda/EXPERIENCE.md, section Key flows
- design — _bmad-output/initiative-onda-v1/ux-quick-onda/EXPERIENCE.md, section State patterns
- design — _bmad-output/initiative-onda-v1/ux-quick-onda/.working/video-quiz.html
- feature — docs/features/learning-progress.md
- feature — docs/features/courses.md
- workflow — docs/workflows/take-lesson.md
- workflow — docs/workflows/review-lesson.md
- adr — docs/adr/0011-database-clients.md, section Scoring
- adr — docs/adr/0013-video-playback.md
- architecture — _bmad-output/initiative-onda-v1/arch-spine-onda-v1/arch-spine-onda-v1.md, section Invariants and decisions (AD-5, AD-7, AD-9, AD-10)
- convention — docs/development-guide/implementation-rules.md

## Notes

- Decision (2026-12-21): This story is the MVP boundary "Onda runs".
- Assumption: Browser tests stub the player's `ended` event; the real event per source on phones is the spike's job (8.3).
- Assumption: The telemetry function runs with its owner's rights and checks its caller in its own body (ADR-0011, rule 16); the operator calls it from the Studio SQL editor.
- Assumption: Browser tests use the named seeded member; the first-run member is for 8.5 only.
- Assumption: An admin reaches a draft preview by its URL; the admin draft list belongs to later E03 work.
- Docs sync: mark `docs/features/learning-progress.md`, `docs/workflows/take-lesson.md`, `docs/workflows/review-lesson.md` and the learner part of `docs/features/courses.md` `Built`.
- Release checks: fully satisfies checks 3 and 5; adds the video-to-quiz part of check 2, the sequence and resume parts of check 4, the progress part of check 7 and the learning part of check 9.
- High risk check beyond criteria: the maintainer runs the Verify line on one iPhone and one Android phone.
