---
title: "BUG: Video loading state lasts until the learner presses play, and its spinner covers the centre of the play button"
type: bug-report
severity: medium
app: web
route: /lessons/{id}/{n} (video activity)
date: 2026-12-21
session: 2026-12-21-mvp-learner-session.md
status: fixed
guarded-by: 'tests/e2e/learner-flow.spec.ts "the video loading state ends on ready and its mark never takes pointer events"'
---

# BUG: Video loading state lasts until the learner presses play, and its spinner covers the centre of the play button

## Environment

| Field | Value |
| --- | --- |
| App / route | web — `/lessons/7da75359-38fb-47c9-9a49-e2070b0be639/1` (id changes at each `db:reset`) |
| Account | member@example.test (member) |
| Seed state | fresh reset |
| Browser | Google Chrome (installed), 390 × 844, real YouTube embed |
| Reproduced | 4/4 attempts (headless and headed Chrome) |

## Steps to reproduce

1. Sign in as the member and open "Open and closed questions" (activity 1, a YouTube video).
2. Wait 36 seconds. Do not touch the player.
3. Tap the centre of the YouTube play button (195, 333 in the screenshot).
4. Tap the player elsewhere, for example 40 px above the centre.

## Expected

The loading state ends when the player is ready, so the learner sees the player and the normal video hint (ADR-0013 decision 4, ticket E01-REQ-04.2; plan MT-02: "The loading state ends when the player is ready"). A tap on the play button starts the video.

## Actual

- The notice "Getting your video ready…" stays for as long as the learner does not press play (36 s observed), while the player already shows its thumbnail and a play button.
- A tap at the centre of the play button does nothing: nothing starts after 14 s, twice. `document.elementFromPoint(195, 333)` returns the loading spinner `span` of Onda's video slot, not the player. Playwright reports `<span ... animate-spin> intercepts pointer events`.
- A tap anywhere else on the player starts the video; the loading notice then ends and the hint appears.

## Evidence

- Screenshot: the player shows a thumbnail and play button while the screen still says "Getting your video ready…".
  ![loading notice with a ready player](../screenshots/2026-12-21-mvp-learner/06_video-loading.png)
- Screenshot: same state after the element probe; the topmost element at the play button is the spinner.
  ![spinner covers the play button](../screenshots/2026-12-21-mvp-learner/11_spinner-overlay-covers-player.png)
- Screenshot: after a tap off-centre, the loading state is gone.
  ![loading ended after play](../screenshots/2026-12-21-mvp-learner/13_video-playing-loading-ended.png)
- Deterministic signal: `elementFromPoint(195,333)` = `SPAN.relative.size-10.rounded-full.border-4 … animate-spin`; the YouTube frame's `<video>` has `readyState 0` until play, then `readyState 4`, `duration 377.6`, and `loading-visible` flips to false. No console error or failed Onda request.

```sql
-- no database effect: Q3 for the member shows no progress row until the video ends
```

## Root-cause hypothesis (optional)

Hypothesis only. `features/learning/components/video-slot.tsx` renders the spinner after the player as a sibling in the same grid cell, so it sits on top at the centre. `onReady` comes from react-player; for a cued YouTube embed it appears to fire only after play, not when the player is shown.

## Suggested regression check

Real-player check on a phone viewport: the loading notice ends without a tap, and a tap at the centre of the play button starts playback. Level: e2e with the real player (the current e2e replaces the player). A unit check that the loading mark has `pointer-events: none` is cheaper.
