---
title: "BUG: Keyboard focus drops to the page body after Check, and the next Tab skips Try again"
type: bug-report
severity: medium
app: web
route: /lessons/{id}/{n} (quiz activity)
date: 2026-12-21
session: 2026-12-21-mvp-learner-session.md
status: fixed
guarded-by: 'tests/e2e/learner-flow.spec.ts "keyboard focus lands on the feedback after Check, then Tab reaches Try again, then Continue"'
---

# BUG: Keyboard focus drops to the page body after Check, and the next Tab skips Try again

## Environment

| Field | Value |
| --- | --- |
| App / route | web — `/lessons/bd7a2f06-f7a3-4671-a937-a0f529375169/2` and `/lessons/7da75359-38fb-47c9-9a49-e2070b0be639/2?q=2` (ids change at each `db:reset`) |
| Account | member@example.test (member), Vietnamese interface |
| Seed state | dirty by the session itself |
| Viewport | 1200 × 900, Google Chrome, keyboard only |
| Reproduced | 3/3 attempts, on two lessons |

## Steps to reproduce

1. Open a quiz question. Focus starts on the question heading.
2. Press Tab to reach choice A, Space to select it, Tab to the Check button ("Kiểm tra").
3. Press Enter.
4. Read `document.activeElement`, then press Tab once.

## Expected

Focus is always visible and follows reading order. After Check, focus lands on the feedback or on the first action, and Tab moves to the next action in reading order: Try again, then Continue (design system `DESIGN.md`: visible focus ring; plan MT-10).

## Actual

- After Enter, `document.activeElement` is `BODY`. No element shows a focus ring (the Check button left the page).
- The first Tab goes to "Tiếp tục" (Continue). "Thử lại" (Try again), which comes before Continue in reading order, is reached only with Shift+Tab.
- Pointer users are not affected. The feedback is not moved into focus, so a screen reader user gets no cue except a live region, if any (not checked).

## Evidence

- Screenshot: after Enter on Check the feedback shows and no control has a focus ring.
  ![no focus ring after Check](../screenshots/2026-12-21-mvp-learner/58_keyboard-focus-lost-after-check.png)
- Screenshot: for contrast, focus on a selected choice is visible and distinct from the selection.
  ![visible focus ring on a selected choice](../screenshots/2026-12-21-mvp-learner/55_keyboard-focused-selected-choice-1200.png)
- Deterministic signal: `activeElement` log after Enter on Check = `{"tag":"BODY"}`; next Tab = `{"tag":"A","t":"Tiếp tục"}`; Shift+Tab twice from there = `Thử lại`. No console error, no failed request.

```sql
-- no database effect: Check still stored one attempt (Q2 count +1 per Enter)
```

## Root-cause hypothesis (optional)

Hypothesis only. The Check button is unmounted when the quiz moves to the feedback phase, and nothing moves focus afterwards. Focus on the first question after a video ends does work (heading), so the pattern exists.

## Suggested regression check

Keyboard-only quiz: after Enter on Check, `document.activeElement` is inside the quiz and is not `BODY`; Tab order is Try again, then Continue. Level: browser (Playwright keyboard test).
