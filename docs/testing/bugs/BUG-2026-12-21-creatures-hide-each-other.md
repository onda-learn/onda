---
title: "BUG: Creatures swim through each other and one can be hidden behind another"
type: bug-report
severity: low
app: Onda web
route: /studio/ocean?state=full-3&day=10
date: 2026-12-21
session: 2026-12-21-reef-visitors-session.md
status: fixed
---

> Fixed: the daily draw skips a species that would hide more than a third of another at rest, or let a swimmer cover one that stands still; the draw reruns when it cannot be avoided.

# BUG: Creatures swim through each other and one can be hidden behind another

## Environment

| Field | Value |
| --- | --- |
| App / route | Onda web, studio mock, `/studio/ocean` and `/studio/home` |
| Account | none (studio mock) |
| Seed state | dirty, not relevant to a mock |
| Reproduced | every scene, most days (sampled 12 days x 4 scenes at 390 px) |

## Steps to reproduce

1. Open `http://localhost:3101/studio/ocean?state=full-3&day=10` at 390 × 844.
2. Freeze the animation: `document.getAnimations().forEach(a=>{a.pause();a.currentTime=0})`. A clownfish sits behind the jellyfish and a yellow fish sits on the seahorse.
3. Also `/studio/ocean?state=full-2&day=3` at time 0, and `/studio/ocean?state=full&day=11` (turtle, seahorse and jellyfish stacked; see `50_days1-8-turtle-bay.jpg`, day 7).
4. Without freezing, watch 30 s: fish cross the jellyfish, ray and turtle for several seconds.

## Expected

"Overlapping another creature badly" is a defect in the owner's check list. A small fish may cross in front of a large one for a moment. It should not stay hidden, and two creatures should not stack into one blob.

## Actual

On 8 of 12 days (Moonlit Passage, Peach Cove) and 12 of 12 days (Mint Gardens, Turtle Bay) some pair overlaps by more than 35 % of the smaller one for over 15 % of the 120 s sampled loop. Pairs that fully cover the smaller one: fish over jellyfish, seahorse or ray. Examples last for several seconds because the large creatures glide slowly.

## Evidence

- Clownfish behind the jellyfish and a fish on the seahorse, Peach Cove day 10.
  ![Peach Cove day 10 overlap](../screenshots/2026-12-21-reef-visitors/43_bug-creatures-overlap-peach-day10-390.jpg)
- Jellyfish, orange fish and blue fish stacked, Moonlit Passage day 3.
  ![Moonlit Passage day 3 overlap](../screenshots/2026-12-21-reef-visitors/44_bug-creatures-overlap-moonlit-day3-390.jpg)
- Deterministic signal: pairwise overlap of painted boxes over 0 to 120 s.

## Root-cause hypothesis

Hypothesis: the draw picks species per spot with no spacing rule for the swim ranges, so spots whose paths cross can hold two swimmers at once.

## Suggested regression check

Browser test on the studio states and days 1 to 12: the share of time a pair overlaps by more than 50 % stays under a set limit. Level: browser. A rule in `visitors.ts` that keeps crossing spots to one swimmer would also be testable in unit.
