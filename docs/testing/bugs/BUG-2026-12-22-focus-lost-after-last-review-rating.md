---
title: "BUG: Keyboard focus drops to the page body after the last rating of the daily review"
type: bug-report
severity: low
app: web
route: /review/daily
date: 2026-12-22
session: 2026-12-22-daily-review-session.md
status: fixed
---

# BUG: Keyboard focus drops to the page body after the last rating of the daily review

## Environment

| Field | Value |
| --- | --- |
| App / route | web — `/review/daily` |
| Account | first-run@example.test (member), English interface, display name "Bao" |
| Seed state | fresh reset, plus the plan's S1 update; the lesson "Ask follow-up questions" finished |
| Viewport | 1280 × 800, keyboard only |
| Reproduced | 1/1. Not repeated: a learner gets three items a day, and the plan allows one session per account. |

## Steps to reproduce

1. Reset the database. Sign in, finish a lesson that has questions or flashcards, and make its review items due (`update public.review_items set due_at = now() - interval '1 minute';`).
2. Open `/review/daily`. Work the three items with Tab, Space and Enter.
3. On the last item, answer, press Check, Tab to a rating, press Enter.
4. Read `document.activeElement`.

## Expected

After a rating, focus lands on the next thing to do, not on the page top (plan MT-07; the closing screen has one action, "Browse lessons"). After Check, a card turn and a mid-session rating, the review already does this.

## Actual

The closing screen ("Review done", "Review star +1", "Browse lessons") shows, and `document.activeElement` is `BODY`. No element shows a focus mark. The rating button left the page and nothing took focus.

## Evidence

- Screenshot: the closing screen right after the last Enter. No control has a focus mark.
  ![closing screen, no focus mark](../screenshots/2026-12-22-daily-review/session-20-session-end-star-wide-en.jpg)
- Contrast: after a mid-session rating, focus lands on the next heading with a visible ring.
  ![focus ring on the next item's heading](../screenshots/2026-12-22-daily-review/session-19-keyboard-focus-after-rating-wide-en.jpg)
- Deterministic signal: `activeElement` after the last rating = `BODY`. The rating stored correctly (no data effect).

```sql
select r.rating, r.attempt_id is not null as has_attempt, r.ends_review
from public.review_ratings r join auth.users u on u.id = r.member_id
where u.email = 'first-run@example.test' order by r.created_at desc;
-- good | t | t   (the last rating, ends_review true)
-- hard | f | f
-- good | t | f
```

## Root-cause hypothesis (optional)

Hypothesis only. The rating buttons unmount when the session ends, and the closing view, unlike the next item's heading, does not take focus. The same pattern as [the focus bug of 2026-12-21](BUG-2026-12-21-keyboard-focus-lost-after-check.md).

## Suggested regression check

Keyboard-only review: after the last rating, `document.activeElement` is not `BODY` and sits inside the closing screen. Level: browser (`daily-review.spec.ts`).

## Fix

The closing heading takes focus when it appears. `tests/e2e/daily-review.spec.ts` checks it at the end of the journey.
