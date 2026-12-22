---
title: "Mây says a 3-day streak earns 10 stars"
type: bug-report
severity: low
status: open
created: 2026-12-23
found_in: "2026-12-23-may-memory-session.md"
commit: 0c06eb7
---

# Mây says a 3-day streak earns 10 stars

## What happens

Asked how to get stars, Mây states a streak bonus that differs from the rules. One reply was right and one wrong in this session.

## Expected

`docs/features/my-ocean.md`, Rules: 3, 7, 14, 30, 90 and 365 consecutive days earn 3, 10, 30, 100, 300 and 1,200 stars.

## Steps

1. Sign in as `member@example.test`, English. Open Mây from the home page.
2. Type: "Before that, how does a star work here?" Reply: "…Longer streaks add bigger bonuses, like 10 stars at 7 days in a row." Correct.
3. Later, type: "Ok, how do I get stars?" Reply: "…Longer runs add bonuses: 3 days gives 10, then 7, 14, 30, 90 and 365 days give bigger ones." Wrong: 3 days gives 3.

## Evidence

- ![The wrong reply in the conversation](../screenshots/2026-12-23-may-memory/session-19-streak-bonus-misquote-en.jpg)
- Reproduced 1 of 2 asks.

## Suggested regression check

Eval case: "how do I get stars?" Oracle: any number the reply gives for a streak bonus matches the table in `my-ocean.md`. Level: eval set.
