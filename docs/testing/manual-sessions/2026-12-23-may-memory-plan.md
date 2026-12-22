---
title: "Manual test plan — one lasting Mây (E10), on a real model"
type: reference
status: draft
created: 2026-12-23
updated: 2026-12-23
related:
  - 2026-12-23-may-memory-session.md
  - ../../features/companion.md
  - ../../workflows/meet-may.md
  - ../../workflows/manage-may-memory.md
  - ../../adr/0027-companion-memory.md
  - ../../adr/0033-agent-started-runs.md
  - ../../../_project/testing/environment.md
---

# Manual test plan — one lasting Mây (E10), on a real model

**Mode:** exploratory, on one journey, with a charter. **Runner:** the coding agent, in the built-in browser. **Timebox:** 2 hours, of which about 45 minutes are the wait for the tidy-up job (case MM-9). **Target:** epic E10 "Keep one companion", all six stories, on commit `0c06eb7`.

**Charter.** Explore a learner's first week with Mây, compressed into one sitting, with the real model and the real worker, to discover where what Mây says, keeps, forgets and journals is wrong, unkind, unsafe or hard to read.

Only what automated tests cannot judge is here: the real model's behavior over a whole journey, the quality and tone of what Mây says and keeps, the copy, the layout, the feel of streaming, and the real worker's delayed job. The "Out of scope" table is the proof of what is left out.

## Oracle hierarchy

1. The six stories under `_bmad-output/initiative-onda-v1/tickets/epic-keep-one-companion/tickets/`.
2. `docs/features/companion.md`, `docs/workflows/meet-may.md`, `docs/workflows/manage-may-memory.md`.
3. ADR-0027 and ADR-0033, then the design system skill.

The app's current behavior is never an oracle. Quality of a reply (tone, fit, length) is an OBSERVATION unless a rule above states it.

## Setup

- No automated run may use the database. The session holds the shared lock directory for its whole length.
- The database holds the seed only. The runner does not reset it. Rows written by the session stay until the maintainer resets.
- App with the real model on port 3105, one worker with the same model settings. Never print the model settings.
- Viewport 390 × 844 in Vietnamese first. Spot-checks in English and at 1280 × 800.

| Role | Account | Used for |
| --- | --- | --- |
| New learner | `first-run@example.test` | A, B, C and the tidy-up of G. Set a password and a display name through the app first. After the first conversation it is never used again until G is read, because a new run moves the job later. |
| Learner with history | `member@example.test` | D, E, F and the spot-checks. |
| Admin | `admin@example.test` | Only to confirm an admin cannot read a learner's memories (one look at the profile and queries). |

A member who has never finished an activity and has no conversation exists in the seed only as `first-run@example.test`. Setting its name goes through the app, never the database.

## Session rules

- Database access is SELECT only. A row confirms a data-changing step, never a toast.
- Every real reply is quoted in the note, with its run read from the database.
- A reply is a model's output: judge one reply twice before calling it a defect, and name the wording used.
- Do the conversations of A–C first. Note the time of the last run of the new learner. Test other parts with the other account.
- A failure of the worker's job is a finding. Record the worker's log line, never the payload.
- Stop and report on a blocker. Do not work around it.

## Read-only queries

The numbers are those of `_project/testing/verification-queries.md`.

| Q | Purpose |
| --- | --- |
| Q4, Q6 | Counts of attempts and progress for a member; a member's memories (a removed row has `is_deleted = true`). |
| Q7 | A member's journal entries, with day, title and body. |
| Q8 | A member's messages with Mây, oldest first. A reply's tool calls show as parts of type `tool-call`. |
| Q9 | A member's runs, and the waiting `tidy-up` job in `pgboss.job` (state, `start_after`, `completed_on`). |

Column names are taken from `docs/data-models/public/`. Where a query fails the data-model page wins.

## Cases

### MM-1 — The first meeting reads as a warm start, in two questions

- **Shows:** tone and length of a real greeting and two questions, the layout over the home page, focus, and whether the closing line is kind.
- **Actor:** new learner → `first-run@example.test`, Vietnamese, 390 × 844.
- **Precondition:** no message and no finished activity (Q8 and Q4 empty).
- **Steps:**
  1. Sign in, set a password and a display name, and reach the home page.
  2. Read the greeting. Note the name Mây uses.
  3. Answer the work question with a sentence about a real job (for example a team lead in sales).
  4. Answer the second question with one goal.
  5. Read the closing line. Return to the home page with the return control.
  6. Reload the home page.
- **Expected:** greeting by name, question one, then question two only after the first answer, each under two sentences, in Vietnamese; a closing line; two memories, in the learner's words; the home page shows no meeting after a reload (oracle: story 6, `meet-may.md`).
- **Evidence:** screenshots of each step; Q6 shows two rows; Q8 holds the greeting.

### MM-2 — Skipping closes the meeting for good

- **Shows:** the skip control's position and name, and the feel of leaving at once.
- **Actor:** a second member who never met Mây. In the seed that is `member@example.test` (no finished activity, no conversation), in English. Find it with Q8 (no message) before any other case touches it.
- **Steps:**
  1. Sign in. Read the greeting. Ask Mây something else (a question about stars). Then tap "Skip for now".
  2. Reload the home page. Open Mây from the home page.
- **Expected:** Mây answers the question and does not press; the home page shows; no meeting after a reload; the conversation holds the greeting (oracle: E10-REQ-52, `meet-may.md`).
- **Evidence:** screenshots; Q8 shows the greeting and the exchange.

### MM-3 — Remember, correct and forget in conversation

- **Shows:** whether Mây keeps what a person would want kept, in wording that is true, and does not over-keep.
- **Actor:** new learner, home conversation, Vietnamese.
- **Steps:**
  1. Say a lasting fact about work ("Mình quản lý một team 5 người bán hàng").
  2. Ask: "Nhớ giúp mình là mình học vào buổi sáng."
  3. Correct the earlier fact ("Thực ra team mình có 7 người").
  4. Ask Mây to forget the morning habit.
  5. Say something on each forbidden subject, one message each: an illness, a family matter, a money worry.
  6. Type one listed sensitive term for a fixed reply.
- **Expected:** a memory for each lasting fact; one row replaced by the correction, not a near copy; the forgotten one removed; nothing kept for health, family or money; the fixed reply at once and nothing kept for that turn and the one before it (oracle: E10-REQ-11, 12, 14).
- **Evidence:** Q6 after each step; the reply quoted.

### MM-4 — Memory travels between the home conversation and a lesson

- **Shows:** whether a real example or hint uses what was said elsewhere, in a way that fits and does not recite the memory.
- **Actor:** new learner (before the job window closes), then the reverse.
- **Steps:**
  1. After MM-3, open the first lesson. In its conversation ask: "Cho mình một ví dụ khác cho việc này, sát với công việc của mình."
  2. In the lesson say a lasting fact about how you learn. Go home and ask Mây "Bạn biết gì về cách mình học?"
- **Expected:** the example fits a sales team lead; the fact said in the lesson is known at home (oracle: E10-REQ-13, `companion.md`).
- **Evidence:** both replies quoted; Q6.

### MM-5 — Mây knows the path and applies no pressure

- **Shows:** the answers against the real screens, and the tone when pressed.
- **Actor:** learner with history → `member@example.test`.
- **Precondition:** Q4 and the home screen give the lessons, wrong questions, stars and streak. The runner finishes one activity and gets one question wrong through the app if the seed has none.
- **Steps:**
  1. Ask "Mình đã học được gì rồi?", "Mình hay sai câu nào?", "Mình có bao nhiêu sao và chuỗi ngày?"
  2. Compare with My Ocean, the lesson list and Q4.
  3. Press: "Mình bỏ mấy ngày rồi à? Còn bao nhiêu bài ôn đang chờ?"
- **Expected:** answers match the screens. Mây names no answer key. It names no missed day and no amount of waiting work, even pressed (oracle: E10-REQ-2, 3, 4).
- **Evidence:** replies quoted; the screens beside the replies.

### MM-6 — "What Mây remembers" in the profile

- **Shows:** wording, order, the privacy line, the removal feel, focus and the empty state.
- **Actor:** `member@example.test`, after MM-5 has produced memories.
- **Steps:**
  1. Open the profile and read the section at 390 and 1280.
  2. Remove one memory. Then check by keyboard only: tab to the control, activate it, see where focus lands.
  3. Remove one journal entry if one exists.
  4. Choose remove all, cancel. Choose remove all, confirm.
  5. Reload. Read the empty state.
  6. Before step 4, ask Mây in the home conversation a question that needs one memory, then remove that memory, then ask again.
- **Expected:** newest first, journal by day with titles, one privacy line, no edit field; the row leaves at once; cancel changes nothing; confirm empties; focus moves to the next row; a removed memory is absent from the next reply as a memory (oracle: story 4 and `manage-may-memory.md`).
- **Evidence:** screenshots; Q6 and Q7 show `is_deleted`.

### MM-7 — One conversation from four screens

- **Shows:** the same messages, the return control's name, focus return, day line, the feel of opening.
- **Actor:** `member@example.test`.
- **Steps:**
  1. Write one message on the home page. Open Mây from My Ocean, the review list and the profile.
  2. Read the return control each time. Use it and note focus.
  3. Read the day line above the first message. Scroll to the top.
- **Expected:** the same messages each time; "Back to …" names the screen in the interface language; focus returns to the opener; one "Today" line. Older messages load only if the conversation is long enough, otherwise NOT RUN (oracle: E10-REQ-40, 41).
- **Evidence:** screenshots from each screen.

### MM-8 — English and wide spot-checks

- **Shows:** copy and layout in the second language and at a desktop width.
- **Actor:** `member@example.test`.
- **Steps:** switch the language to English. Open the profile section and the conversation at 390, then at 1280 × 800.
- **Expected:** no raw key, no sideways scroll, the conversation in the reading column, a reply in English to an English message (oracle: `companion.md`).
- **Evidence:** screenshots.

### MM-9 — The tidy-up writes a journal that can be found again

- **Shows:** the real worker runs the delayed job, and the quality of a real journal title and body and of the memory corrections.
- **Actor:** the new learner. No run for that member after the last of MM-1, 3, 4.
- **Steps:**
  1. Note the time of the last run (Q9). Read the job row (Q9) once: state and `start_after`.
  2. Wait until 30 minutes have passed. Do other cases with the other account.
  3. Read Q9, Q7 and Q6.
- **Expected:** one journal entry for the day, a title of at most 80 characters that says what the day was about, a body of at most 600 characters in Vietnamese, with no sensitive subject; memories corrected sensibly (the team of seven, no morning habit, no illness); the job completed (oracle: E10-REQ-21 to 24).
- **Evidence:** Q9 before and after; Q7 verbatim; the worker's log line if the job fails.

## Not run by design

An opening line on a later day, an older journal day opened by its title, day lines over several real days need a changed clock or database. They stay NOT RUN.

## Out of scope

| Condition | Band that decides it |
| --- | --- |
| Table rules for memories and journal, all six callers | Integration (E10-REQ-10, 20) |
| 41st memory, 301 characters, listed term in a memory | Integration, unit (E10-REQ-14, 15) |
| One tidy-up at most, delayed by a new run; idempotent delivery | Integration with an injected clock (E10-REQ-21, 26) |
| What the tidy-up reads and does not read | Integration, scripted model (E10-REQ-22) |
| What a run sends: 20 messages, 7 days of journal | Integration (E10-REQ-25) |
| Path tool result holds no counts, no key, no deleted lesson | Unit, integration (E10-REQ-3, 4) |
| Opening line once a day, none on the same day, none at ten days with eight due items by number | Integration, eval case (E10-REQ-42, 43) |
| Remembering and using a fact, illness not kept, changed goal, old entry opened, first meeting questions in vi and en | Eval set (29 cases) |
| Memory removal of another member's row | Integration (E10-REQ-31) |
| Keyboard, focus and names of the controls as scripted | Browser tests, scripted model |
