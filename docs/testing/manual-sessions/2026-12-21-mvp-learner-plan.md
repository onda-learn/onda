---
title: "Manual test plan — MVP learner flow"
type: reference
status: draft
created: 2026-12-21
updated: 2026-12-21
related:
  - ../../../_project/testing/environment.md
  - ../../../_project/testing/verification-queries.md
  - ../../features/learning-progress.md
  - ../../workflows/take-lesson.md
  - ../../workflows/review-lesson.md
---

# Manual test plan — MVP learner flow

## Purpose

This plan checks the first runnable Onda by hand: sign-in, one lesson from video to summary, resume, review, language and admin preview. The reader is a tester or an agent with a browser on the local stack. Timebox: 60 minutes.

## Oracle hierarchy

1. `docs/features/learning-progress.md`, `docs/features/account-access.md`, `docs/features/courses.md`.
2. `docs/workflows/take-lesson.md`, `docs/workflows/review-lesson.md`.
3. The story ticket `story-members-take-resume-and-review-a-lesson-on-a-phone.md` under `_bmad-output/initiative-onda-v1/tickets/`.
4. The design system skill (`.agents/skills/onda-design-system/`) and `docs/brand/guide.html`.

The app's current behavior is never an oracle.

## Setup

Ask the maintainer to run, or to allow you to run:

1. `npm run db:start`, then `npm run db:reset`. The reset removes every earlier attempt.
2. `.env.local` copied from `.env.example`, then `npm run dev`.

The machine needs internet access: videos play from YouTube.

| Role | Account | Reaches |
| --- | --- | --- |
| Learner | `member@example.test` | Lessons, review, profile |
| Admin | `admin@example.test` | The same, plus a draft by its link |
| First-run learner | `first-run@example.test` | Set-password screen first |

## Session rules

- Test at a 390 × 844 viewport unless a case says otherwise.
- Read `_project/testing/environment.md` first.
- A data-changing step is judged by its row (queries Q1 to Q5 in `_project/testing/verification-queries.md`), never by the screen alone.
- Compare counts before and after. Never trust an absolute count.
- On a blocker, stop the case, mark it UNVERIFIED and go on. Do not work around it.
- Run the cases in order. MT-09 changes its account until the next reset, so it runs last.

## Read-only queries

Use Q1 (lessons and activities), Q2 (a member's attempts), Q3 (a member's progress in a lesson), Q4 (a member's counts) and Q5 (a member's profile) from `_project/testing/verification-queries.md`.

## Cases

### MT-01 — The sign-in screen welcomes a learner in both languages

- **Shows:** Copy, wordmark and mascot as a person reads them, in Vietnamese and English.
- **Actor:** Signed-out visitor.
- **Precondition:** A new browser context.
- **Steps:**
  1. Open `/sign-in`.
  2. Read every label, hint and button.
  3. Switch the language with the control on the screen, and read again.
  4. Submit a wrong password for `member@example.test`.
- **Expected:** The wordmark and May show. Every string reads naturally in each language, with no raw key and no clipped accent. The error names what happened and does not say whether the email exists (oracle: `docs/features/account-access.md`, brand guide voice page).
- **Evidence:** One screenshot per language and one of the error.

### MT-02 — A real video plays and its end opens the quiz

- **Shows:** The real YouTube player inside Onda. Automated tests replace the player.
- **Actor:** Learner → `member@example.test`.
- **Precondition:** Q4 for the member returns 0 progress. Find the lesson "Open and closed questions" with Q1.
- **Steps:**
  1. Sign in and open "Open and closed questions".
  2. Wait for the video frame to load, then press play.
  3. Seek to a few seconds before the end and let it finish.
- **Expected:** The loading state ends when the player is ready. The title, exit and the manual quiz action stay visible. When the video ends, the first question shows and has focus. No console error from Onda, and no Content-Security-Policy violation (oracle: ticket E01-REQ-04.1, 04.2, 05.1).
- **Evidence:** Screenshots of loading, playing and the first question; console log; Q3 shows one progress row for activity 1.

### MT-03 — A learner completes a whole lesson and the summary is honest

- **Shows:** The full journey on seeded content, and whether feedback reads as help.
- **Actor:** Learner → `member@example.test`.
- **Precondition:** MT-02 done. Note Q4 counts.
- **Steps:**
  1. On the first question choose a wrong answer and press Check.
  2. Read the feedback. Press Try again, choose the right answer, press Check.
  3. Press Continue through the remaining questions and activities. Use the manual quiz action on the second video.
  4. Read the summary.
- **Expected:** Wrong feedback is amber, never red, and explains that choice only. Both Try again and Continue are offered after a wrong answer. The summary shows only after the last activity (oracle: `docs/features/learning-progress.md`; ticket E01-REQ-09.2, 11.1, 15.1).
- **Evidence:** Screenshots of wrong feedback, right feedback and summary. Q2 shows one attempt per Check, including the retry. Q3 shows a progress row per completed activity. Note what Q3 shows for the second video, which was skipped with the manual action, and whether the summary agrees with it.

### MT-04 — A learner leaves mid-lesson and returns to the right place

- **Shows:** Resume across a real sign-out, on a second lesson.
- **Actor:** Learner → `member@example.test`.
- **Precondition:** Lesson "Ask follow-up questions" has no progress for the member (Q3).
- **Steps:**
  1. Open "Ask follow-up questions". Finish activity 1 (let the video end) and activity 2 (answer every question).
  2. Sign out from the profile screen.
  3. Sign in again and open the same lesson from the list.
- **Expected:** The lesson opens at activity 3. The progress bar marks activities 1 and 2 complete. The lesson list gives no overdue or guilt message (oracle: ticket E01-REQ-13.1, INV-1).
- **Evidence:** Screenshot after return; Q3 shows rows for positions 1 and 2 only.

### MT-05 — A learner moves freely and nothing is marked complete by moving

- **Shows:** Free navigation as a person uses it: progress bar, browser Back, reload.
- **Actor:** Learner → `member@example.test`.
- **Precondition:** MT-04 state. Note Q4 counts.
- **Steps:**
  1. From activity 3, open activity 4 from the progress bar, then activity 1.
  2. Press the browser Back button twice, then reload the page.
  3. Open the summary address of this lesson directly (`/lessons/<id>/summary`).
- **Expected:** Each activity opens. Back and reload keep the learner inside the lesson without an error. The summary does not show while an activity is incomplete. Q4 counts do not change (oracle: ticket E01-REQ-14.1, 15.2).
- **Evidence:** Screenshots; Q4 before and after.

### MT-06 — Review asks first and reveals later

- **Shows:** Whether review reads as practice, not as a record of mistakes.
- **Actor:** Learner → `member@example.test`.
- **Precondition:** MT-03 done.
- **Steps:**
  1. Open Review from the lesson list.
  2. Open the question answered wrong then right in MT-03.
  3. Answer it again, then reveal the earlier result.
  4. Use the replay action.
- **Expected:** The list names lessons the member attempted. The question shows unanswered first. The earlier result stays hidden until revealed. Replay leads to the video (oracle: `docs/workflows/review-lesson.md`; ticket E01-REQ-16.1, 17.1).
- **Evidence:** Screenshots of the list, the fresh question and the reveal; Q2 before and after the new answer, with what changed stated.

### MT-07 — The whole flow reads well in Vietnamese

- **Shows:** Vietnamese copy and layout on real screens. Automated tests check keys, not meaning.
- **Actor:** Learner → `member@example.test`.
- **Precondition:** Signed in.
- **Steps:**
  1. Switch the language to Vietnamese from the profile screen.
  2. Visit the lesson list, a video screen, a quiz with feedback, the summary, review and profile.
  3. Sign out and in again.
- **Expected:** Every interface string is Vietnamese, addresses the learner as "bạn", and wraps without clipping at 390 px. Seeded lesson content stays English. The language holds after sign-in (oracle: brand guide voice page; `docs/features/account-access.md`).
- **Evidence:** One screenshot per screen; Q5 shows `locale = vi`. List every string that reads unnaturally as an OBSERVATION with a suggested wording.

### MT-08 — An admin previews a draft and leaves no trace

- **Shows:** The admin's view of a learner screen, and the privacy boundary between two real accounts.
- **Actor:** Admin → `admin@example.test`.
- **Precondition:** Find the draft "Listen before you ask (draft)" with Q1. Note Q4 for the admin and for the member.
- **Steps:**
  1. Sign in as admin. Confirm the draft is not in the lesson list.
  2. Open `/lessons/<draft id>`.
  3. Answer a question wrong, then right.
  4. Open Review.
  5. Sign in as `member@example.test` in a new context and open `/lessons/<draft id>`.
- **Expected:** The admin sees the learner screens with a preview notice, and gets scored feedback. Q4 for the admin does not change. The admin's review shows nothing from the member. The member gets the access-lost screen with no lesson content (oracle: ticket E01-REQ-22.1, 22.2, 19.1; `docs/features/learning-progress.md`).
- **Evidence:** Screenshots; Q4 for both accounts before and after.

### MT-09 — A new learner sets a password and a name without confusion

- **Shows:** The first-run screen as a newcomer reads it, with errors beside the right field.
- **Actor:** First-run learner → `first-run@example.test`.
- **Precondition:** Q5 shows no display name.
- **Steps:**
  1. Sign in. Confirm the set-password screen opens.
  2. Submit a too-short password with a valid name.
  3. Submit a valid password with an empty name.
  4. Submit a valid test password and the name "Người học thử".
- **Expected:** Each error names its own field. Success lands on the lesson list. The name appears on the profile screen with its accents (oracle: `docs/features/account-access.md`).
- **Evidence:** Screenshots of both errors and the profile; Q5 shows the name.

### MT-10 — The quiz works at three widths and by keyboard alone

- **Shows:** Layout and focus as a person sees them.
- **Actor:** Learner → `member@example.test`.
- **Precondition:** A quiz activity that is open.
- **Steps:**
  1. View the quiz and the feedback at 320, 390 and 1200 px wide.
  2. At 1200 px, use only Tab, Shift+Tab, Space and Enter to choose, check, retry and continue.
- **Expected:** No horizontal scroll, overlap or clipped text. The main action is reachable without hunting. Focus is always visible, follows reading order, and differs from selection. Targets are at least 44 × 44 px (oracle: design system `DESIGN.md`).
- **Evidence:** Screenshots per width, and one of a focused choice.

## Exploratory charter

Explore the quiz Check action with double taps, two tabs on the same question, and going offline before Check, to discover lost, duplicated or wrongly scored attempts. Timebox: 10 minutes. Judge by Q2.

## Out of scope

| Condition | Band that decides it |
| --- | --- |
| Scoring, foreign choice refused, idempotent attempt id | Integration |
| Progress rows written once; quiz complete only when every question is answered | Integration |
| Another member or an admin reads a member's records through the API | Integration |
| Suspended member or deleted lesson loses access | Integration and browser |
| Publication rules, video link classifier, resume rule, CSP host list | Unit |
| Every `/studio` state renders | Browser |
| Telemetry counts and who may call them | Integration |
| Real phones (iOS, Android), self-hosted Supabase, uploads, email | Deferred: spike 8.3 and later stories |
