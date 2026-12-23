---
title: "My lessons shows the \"Share what you know\" control twice"
type: bug-report
severity: low
status: fixed
created: 2026-12-23
found_in: "2026-12-23-share-what-you-know-session.md"
commit: b54391e
---

> Fixed: My lessons renders the start control once.

# My lessons shows the "Share what you know" control twice

## What happens

The profile section "My lessons" (Bài học của tôi) holds two identical "Chia sẻ điều bạn biết" buttons, one under the other. Both start a draft.

## Expected

One start control (`docs/workflows/prepare-lesson-with-may.md`, step 1).

## Steps

1. Sign in as `member@example.test`. Open `/profile`, 390 × 844, Vietnamese.
2. Scroll to "Bài học của tôi".
3. Two buttons read "Chia sẻ điều bạn biết". Same with no lessons and with several.

## Evidence

- ![Two buttons](../screenshots/2026-12-23-e11-share/03-my-lessons-duplicate-share-button-390.jpg)
- DOM: two `button` elements with that text.
- Source: `features/lessons/components/my-lessons.tsx` lines 143 and 144 both render `{share && <div className="mt-1">{share}</div>}`.

## Suggested regression check

Component or browser test: the profile holds exactly one start-draft control.
