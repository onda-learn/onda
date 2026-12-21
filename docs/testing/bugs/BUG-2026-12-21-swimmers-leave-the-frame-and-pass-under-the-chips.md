---
title: "BUG: Fish swim out of the reef frame and under the star and flame chips"
type: bug-report
severity: medium
app: Onda web
route: /studio/ocean?state=full-2&day=5 (the same scene markup serves /ocean and the home reef)
date: 2026-12-21
session: 2026-12-21-reef-visitors-session.md
status: fixed
---

> Fixed: each swimmer keeps its whole travel inside the frame and, where it could reach the chips, below the chip box (sized for the narrowest picture); turns take 0.4% of the loop.

# BUG: Fish swim out of the reef frame and under the star and flame chips

## Environment

| Field | Value |
| --- | --- |
| App / route | Onda web, studio mocks on `next dev` (port 3101), `/studio/ocean` |
| Account | none (studio mock) |
| Seed state | dirty (integration test rows), not relevant to a mock |
| Reproduced | 48 of 48 scene and day runs measured at 390 px; every scene except Turtle Bay |

## Steps to reproduce

1. Open `http://localhost:3101/studio/ocean?state=full-2&day=5` at 390 × 844. Watch the main reef for 30 s. Around 12 s after load a blue fish swims out of the right edge and is cut by about 37 px.
2. Open `/studio/ocean?state=full-4&day=1` at 390 × 844. Around 13 s after load a red fish slides under the star chip.
3. Same under `/studio/ocean?state=full-4&day=4` at 320 × 568.
4. Deterministic freeze: in the console run `document.getAnimations().forEach(a=>{a.pause();a.currentTime=12500})` (step 1) or `13500` (steps 2 and 3).

States `full`, `full-2`, `full-3`, `full-4` are Turtle Bay, Moonlit Passage, Peach Cove and Mint Gardens, each full. Any `day` from 1 to 12 was measured.

## Expected

The owner's reef rules and `docs/features/my-ocean.md` (Motion): fish swim across and back; "the chips sit over the reef"; nothing passes over text or controls. A creature stays inside the picture and is never hidden behind a chip.

## Actual

All animation times 0 to 120 s were sampled in 0.5 s steps with the painted shapes of each creature (not its empty box). Days 1 to 12 per scene:

| Scene | Days with a fish cut by the frame edge | Worst cut at 390 px | Days with a creature under a chip, 390 / 360 / 320 px | Worst hidden area at 390 / 320 px |
| --- | --- | --- | --- | --- |
| Turtle Bay | 0 of 12 | 0 | 0 / 2 / 12 | 0 / 189 px² |
| Moonlit Passage | 9 of 12 | 37 px | 0 / 0 / 4 | 0 / 68 px² |
| Peach Cove | 7 of 12 | 14 px | 5 / 6 / 12 | 43 / 335 px² |
| Mint Gardens | 9 of 12 | 26 px | 9 / 10 / 12 | 387 / 724 px² |

A cut fish is out of the frame for 30 to 45 % of the loop. At 320 px every scene has days where a fish hides behind a chip.

## Evidence

- A blue fish half outside the right edge, Moonlit Passage day 5, 390 px.
  ![Fish cut by the right edge](../screenshots/2026-12-21-reef-visitors/42_bug-fish-leaves-frame-moonlit-day5-390.jpg)
- A red fish partly under the star chip, Mint Gardens day 1, 390 px.
  ![Fish under the star chip](../screenshots/2026-12-21-reef-visitors/40_bug-fish-under-chip-mint-day1-390.jpg)
- The same at 320 px, Mint Gardens day 4.
  ![Fish under the chip at 320](../screenshots/2026-12-21-reef-visitors/41_bug-fish-under-chip-mint-day4-320.jpg)
- Deterministic signal: ink bounding boxes of each creature compared with the reef box and the two chip boxes, per sampled time (script outside the repository).

## Root-cause hypothesis

Hypothesis: `features/ocean/scenes/scene-markup.ts` clamps a spot against the frame and the chip box at its resting position only. The swim (`--swim`, up to about 73 scene units each way in `fish-swim`) then moves the fish past both limits. The chip box is also fixed in scene units (`CHIPS`), while the chips keep a fixed pixel size, so it covers more of the scene as the picture gets narrower.

## Suggested regression check

Browser test over the four `full*` studio states and days 1 to 12 at 390 and 320 px: with animations jumped to several times, no creature's painted box leaves the reef box or meets a chip box. Level: browser (studio mock).
