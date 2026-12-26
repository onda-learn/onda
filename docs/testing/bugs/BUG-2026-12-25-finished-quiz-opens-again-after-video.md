---
title: "BUG: A finished quiz opens again after the learner goes back to a skipped video"
type: bug-report
severity: high
app: web
route: /lessons/{id}/{n} (video activity)
date: 2026-12-25
session: none, found in the stored attempts of a hosted installation
status: fixed
guarded-by: 'tests/e2e/learner-flow.spec.ts "Continue that returns to a skipped video says what is left"'
---

# BUG: A finished quiz opens again after the learner goes back to a skipped video

## Steps to reproduce

1. Open a lesson with a video and then a quiz. Tap the quiz button before the video ends.
2. Answer every question. Onda leads back to the video.
3. Watch the video to its end, or tap the quiz button.

## Expected

The end of the video completes the lesson and opens the summary. The screen makes clear that the video is what is left.

## Actual

The quiz opens again from question 1 in both cases. The main button on the video also led to the finished quiz, so a learner could repeat it and never finish the lesson.

## Root cause

An activity always led to the one after it, complete or not.

## Fix

An incomplete activity leads to the next incomplete one, or to the summary. When every quiz after the video is complete, its quiz button becomes a quiet "Do the quiz again". A quiz still open keeps the main button.
