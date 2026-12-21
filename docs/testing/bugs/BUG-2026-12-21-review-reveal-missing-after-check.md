---
title: "BUG: Review offers no way to reveal the earlier answer after the learner presses Check"
type: bug-report
severity: low
app: web
route: /review/{questionId}
date: 2026-12-21
session: 2026-12-21-mvp-learner-session.md
status: fixed
guarded-by: 'tests/e2e/learner-flow.spec.ts "review keeps ""show my earlier answer"" after Check"'
---

# BUG: Review offers no way to reveal the earlier answer after the learner presses Check

## Environment

| Field | Value |
| --- | --- |
| App / route | web — `/review/9efe2ec1-e2a5-4b9b-bab3-ab45bdee43b8` (ids change at each `db:reset`) |
| Account | member@example.test (member) |
| Seed state | dirty by the session itself (attempts from MT-03) |
| Reproduced | 3/3 attempts, on two questions |

## Steps to reproduce

1. Sign in as the member, who has attempted "Open and closed questions".
2. Open Review, then "Which one is an open question?".
3. Choose C and press Check.
4. Look for the action that shows the earlier answer.
5. Repeat on "A client says, "The process is confusing."…" and choose the right answer.

## Expected

After the new attempt is scored, the learner can retry, replay the video or reveal the earlier answer (`docs/workflows/review-lesson.md`, Flow step 4).

## Actual

Before Check the screen has "Show my earlier answer". After Check only "Try again" and "Continue" show (after a right answer, only "Continue"). The reveal comes back after "Try again". The "Watch the video again" link stays.

## Evidence

- Screenshot: feedback state with no reveal action.
  ![review after Check, no reveal](../screenshots/2026-12-21-mvp-learner/34_review-new-attempt-feedback.png)
- Screenshot: second question, right answer, only Continue.
  ![review after a right answer](../screenshots/2026-12-21-mvp-learner/36_review-after-check-no-reveal-second-repro.png)
- Deterministic signal: the list of buttons and links on the page after Check is `Lessons`, `Watch the video again`, three choices, `Try again`, `Continue`. Q2 shows one new attempt per Check, so the Check itself works.

```sql
select qa.is_correct, qa.created_at from public.question_attempts qa
join auth.users u on u.id = qa.member_id
where u.email = 'member@example.test'
  and qa.question_id = '9efe2ec1-e2a5-4b9b-bab3-ab45bdee43b8' order by 2;
-- 5 rows after the session; the Check at 08:22:29 (f) added exactly one
```

## Root-cause hypothesis (optional)

Hypothesis only. `features/learning/components/lesson-quiz-activity.tsx` shows the earlier answer only while `state.phase === 'question'`, so the reveal vanishes in the feedback phase. The story ticket (E01-REQ-17.1) names the reveal only before the answer, so the workflow page and the ticket may disagree; the owner should settle which one wins.

## Suggested regression check

After Check in review, the reveal action is present (or the workflow page drops step 4's reveal). Level: browser test on `/review/{id}`.
