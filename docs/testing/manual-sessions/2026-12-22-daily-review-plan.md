---
title: "Manual test plan — daily review"
type: reference
status: draft
created: 2026-12-22
updated: 2026-12-22
related:
  - 2026-12-22-daily-review-session.md
  - ../../features/daily-review.md
  - ../../workflows/review-daily.md
  - ../../features/my-ocean.md
  - ../../../_project/testing/environment.md
tags: [testing, manual, daily-review]
---

# Manual test plan — daily review

## Purpose

Target: the daily review a learner does on the Review screen, from the invitation to the review star. Runner: a coding agent in a browser, on the local stack. Timebox: 60 minutes. Nobody has used this feature by hand yet, and its browser test runs in English only.

## Oracle hierarchy

1. `docs/features/daily-review.md`, `docs/workflows/review-daily.md`, `docs/features/my-ocean.md`.
2. The `onda-design-system` skill, for layout, copy length and type sizes.

The app's current behavior is never an oracle.

## Setup

1. Take the stack lock. Run `npm run db:reset`.
2. Start the app from the main checkout on a spare port. Mây is not needed.
3. S1, the only database write of the session. A new item first returns the next day, and a session cannot wait a day. After MT-01, and again after account B finishes its lesson, run:

   ```sql
   update public.review_items set due_at = now() - interval '1 minute';
   ```

   Record each run in the session note. Every other database access is `SELECT`.

| Role | Account | Used for |
| --- | --- | --- |
| Learner A | `member@example.test` | Vietnamese, 390 × 844 |
| Learner B | `first-run@example.test` | English, 1280 × 800. Completing first run changes the account until the next reset. |

A learner gets at most three items a day, so each account gives one session. Which kinds appear is random. A kind that neither account met is NOT RUN.

## Session rules

- Read `docs/testing/bugs/BUG-2026-12-21-keyboard-focus-lost-after-check.md` first.
- A verdict needs the row, not the screen alone.
- Statuses: PASS, FAIL, PARTIAL, BLOCKED, NOT RUN. A matter of taste is an observation with no status.
- On a blocker, stop and report. Do not work around it.
- Quote each piece of copy you judge, in the language shown.

## Read-only queries

Replace `:email`.

**Q1 — a learner's review items**

```sql
select i.id, case when i.question_id is null then 'flashcard' else 'question' end as kind,
       i.due_at, i.last_rated_at
from public.review_items i join auth.users u on u.id = i.member_id
where u.email = :email order by i.due_at, i.id;
```

**Q2 — a learner's ratings, newest first**

```sql
select r.created_at, r.rating, r.attempt_id is not null as has_attempt, r.ends_review, r.review_item_id
from public.review_ratings r join auth.users u on u.id = r.member_id
where u.email = :email order by r.created_at desc;
```

**Q3 — the last attempts**: Q2 of `_project/testing/verification-queries.md`.

## Cases

### MT-01 — A lesson just finished leaves nothing to review today

- **Shows:** the home page and the empty Review screen on real data, in Vietnamese, at phone size.
- **Actor:** Learner A.
- **Precondition:** fresh reset. Q1 returns no row.
- **Steps:**
  1. Sign in. Set the language to Vietnamese. Set the viewport to 390 × 844.
  2. Finish the lesson "Open and closed questions".
  3. Open the home page.
  4. Open the Review screen.
- **Expected:** the home page shows no review invitation. The Review screen says nothing is due and offers a lesson. Every action is fully visible above the bottom bar. No count appears. (oracle: daily-review.md, "The daily session", "No overdue work")
- **Evidence:** screenshots of both screens. Q1 returns one row per question and flashcard of the lesson, each due on a later local day.

### MT-02 — The invitation reads well and shows no number

- **Shows:** the invitation's copy and place on the home page and the Review screen.
- **Actor:** Learner A.
- **Precondition:** S1 ran. Q1 shows every item due.
- **Steps:**
  1. Open the home page.
  2. Open the Review screen.
- **Expected:** both offer the review. Neither shows a number of items or mentions missed days. The copy is short, warm Vietnamese, with no system wording. The invitation does not push "keep learning" out of reach. (oracle: daily-review.md, "The daily session", "No overdue work")
- **Evidence:** screenshots of both.

### MT-03 — A session of three reads well item by item

- **Shows:** each kind of item as a learner meets it: the question, the feedback, the flashcard's two faces, the rating row.
- **Actor:** Learner A.
- **Precondition:** MT-02 state.
- **Steps:**
  1. Start the review.
  2. On the first question, pick a wrong choice and check.
  3. On a later question, pick the right choice, check, then rate.
  4. On a flashcard, read the front, turn the card, rate.
  5. Go on until the session ends. Take a screenshot at every state.
- **Expected:**
  - Wrong answer: feedback, a link to the video, a way on. No rating is asked.
  - Right answer: three ratings, Khó, Vừa, Dễ. "Chưa nhớ" is absent.
  - Flashcard: the back stays hidden until the card is turned. Then four ratings.
  - The session holds at most three items and shows no count of what waits.
  - Ratings fit one row at 390 px without clipped words. Only the four stock text sizes.
  - The lesson text is English and the controls are Vietnamese. Note how the mix reads.
  (oracle: daily-review.md, "Answering and rating")
- **Evidence:** one screenshot per state. Q2 returns one row per item: `again` with an attempt for the wrong answer, the chosen rating with an attempt for the right one, the chosen rating without an attempt for the flashcard. Q1 shows each rated item due on a later day, the `again` item no later than the others.

### MT-04 — The end of the session shows the star and a way on

- **Shows:** the closing screen and the star as a learner sees them, and the star in My Ocean.
- **Actor:** Learner A.
- **Precondition:** MT-03 just ended.
- **Steps:**
  1. Read the closing screen.
  2. Open My Ocean.
  3. Open the home page, then the Review screen.
- **Expected:** the closing screen says the review is done, shows one review star and offers a lesson. My Ocean counts the star, and the day counts as a learning day. The home page and the Review screen no longer invite. Nothing says how many items still wait. (oracle: daily-review.md, "Rewards"; my-ocean.md)
- **Evidence:** screenshots. Q2: exactly one row of today has `ends_review` true.

### MT-05 — "Watch the video" leads to the right place and back

- **Shows:** the journey from a wrong answer to the video and back to the review.
- **Actor:** Learner A in MT-03, or Learner B.
- **Precondition:** a question was just answered wrong in a session.
- **Steps:**
  1. Follow the video link on the feedback.
  2. Look at where it lands.
  3. Return to the review.
- **Expected:** it opens the video before that question's quiz. The learner can return to the session. The items already rated are not shown again. (oracle: daily-review.md, "Answering and rating"; review-daily.md, "Failures")
- **Evidence:** screenshot of the landing screen with its title. Q2 count unchanged by the detour.

### MT-06 — Leaving midway keeps what was rated and gives no star

- **Shows:** the journey of stopping and coming back, in English on a wide screen.
- **Actor:** Learner B.
- **Precondition:** first run completed, language English, viewport 1280 × 800, the lesson "Follow-up questions" finished, S1 run again.
- **Steps:**
  1. Start the review. Rate one item.
  2. Leave with the link at the top.
  3. Open the home page and the Review screen.
  4. Start the review again. Finish it.
- **Expected:** after leaving, the review is still offered and no star was given. The second visit shows only items not yet rated today. The star appears once, at the end. English copy everywhere. The session sits in the reading column, with no sideways scroll. (oracle: daily-review.md, "The daily session", "Rewards")
- **Evidence:** screenshots of each step. Q2 after step 2: one row, `ends_review` false. After step 4: three rows at most, the last with `ends_review` true.

### MT-07 — The whole session works from the keyboard

- **Shows:** focus order and a visible focus mark, which no automated test judges.
- **Actor:** Learner B, during MT-06.
- **Precondition:** a session is open at 1280 × 800.
- **Steps:**
  1. Use Tab, the arrow keys, Space and Enter only.
  2. Answer a question, check it, rate it.
  3. Turn a flashcard and rate it.
- **Expected:** every control is reachable in reading order. The focus mark is always visible. After Check, after turning a card and after a rating, focus lands on the next thing to do, not on the page top. (oracle: design system skill; the focus bug of 2026-12-21)
- **Evidence:** a screenshot of the focus mark after Check and after a rating.

## Exploratory charter

Explore the Review screen with repeated taps, reloads and the browser's back button during a session, to discover a rating stored twice or an item shown again after it was rated. 10 minutes, inside the timebox. Judge by Q2.

## Out of scope

| Condition | Band |
| --- | --- |
| Who can read items and ratings; an admin reads none | Integration, `review-tables` |
| The server scores; no key before the answer | Integration, `review-records` |
| The cap of three, the pick of the longest-waiting, a repeated rating id | Integration, `review-records` |
| Return dates by rating, the next local day | Unit, `schedule-review` |
| One review star a day; none when stopping midway | Integration and unit, `derive-ocean` |
| A removed lesson's items leave review | Integration |
| The journey once, in English at phone size | Browser, `daily-review.spec.ts` |
| A real phone, touch, a screen reader | Not reachable in this session |
| "The server cannot score or save" | Not reachable without breaking the stack |
