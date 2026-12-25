---
title: "BUG: Continue after a quiz answer shows the same question again on a slow network"
type: bug-report
severity: high
app: web
route: /lessons/{id}/{n} (quiz activity)
date: 2026-12-25
session: none, reported by a learner on a phone
status: fixed
guarded-by: 'tests/e2e/learner-flow.spec.ts "Continue opens the next question when a background read fails under it"'
---

# BUG: Continue after a quiz answer shows the same question again on a slow network

## Environment

| Field | Value |
| --- | --- |
| App / route | web — `/lessons/{id}/{n}`, reported on a hosted installation over 5G |
| Seed state | local seed for the reproduction |
| Viewport | Pixel 7, Chromium, production build |
| Reproduced | 1/1 in the browser test, which drops the background read |

## Steps to reproduce

1. Open a quiz question and answer it.
2. Tap Continue while the page's background read is still running.
3. Let that read fail before the next page answers.

## Expected

The next question or activity opens.

## Actual

The same question opens again, unanswered. The attempt is stored, so the learner answers it again and can meet the same failure.

## Root cause

After Check, the quiz called `router.refresh()`. When that request fails, Next.js falls back to a browser navigation to the current URL. The fallback cancels the navigation that Continue started.

A slow database or network makes the window longer. It is not the cause.

## Fix

The quiz no longer refreshes after Check or after a retried save. Each next page reads its own data. The segment of the finished quiz turns mint on the next page instead of at once.
