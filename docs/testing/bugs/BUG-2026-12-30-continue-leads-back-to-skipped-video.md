---
title: "BUG: Continue after a right answer leads back to the same lesson with no warning"
type: bug-report
severity: high
app: web
route: /lessons/{id}/{n} (quiz activity)
date: 2026-12-30
session: none, reported by a learner in issues 137 and 138
status: fixed
guarded-by: 'tests/e2e/learner-flow.spec.ts "Continue that returns to a skipped video says what is left"'
---

# BUG: Continue after a right answer leads back to the same lesson with no warning

## Steps to reproduce

1. Open a lesson with a video and then a quiz. Tap the quiz button before the video ends.
2. Answer the last question correctly.
3. Tap "Continue".

## Expected

The learner knows before the tap that the video is still incomplete.

## Actual

"Continue" opened the video of the same lesson. The learner read this as a broken button and a lost completion. The stored records showed a complete quiz and an incomplete video.

## Root cause

The button led to the summary, and the summary sent the learner back to the incomplete activity. The notice on the video explained it only after the move.

## Fix

- The button names what is left, such as "Finish the video", and still goes through the summary, which reads the progress again.
- A video counts as complete at 90% of its length.
- A quiz counts as complete on right answers only, as [Practice and progress](../../features/learning-progress.md#when-an-activity-counts-as-complete) states.
