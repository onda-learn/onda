---
title: "BUG: On a large reef, My Ocean puts the star, coral and streak totals two to three screens below the top"
type: bug-report
severity: low
app: Onda web
route: /studio/ocean?state=large (the same layout serves /ocean)
date: 2026-12-21
session: 2026-12-21-learner-home-session.md
status: fixed
---

# BUG: On a large reef, My Ocean puts the star, coral and streak totals two to three screens below the top

## Environment

| Field | Value |
| --- | --- |
| App / route | Onda web, `/studio/ocean?state=large` (53 corals), Vietnamese |
| Account | none needed, the studio mock is public under `npm run dev` |
| Seed state | fresh reset |
| Reproduced | 3/3 viewports (390 × 844, 320 × 568, 1200 × 800) |

## Steps to reproduce

1. Run `npm run dev`. Open `http://localhost:3000/studio/ocean?state=large`.
2. Without scrolling, read the screen. Scroll down to the "Corals", "Stars" and streak tiles.
3. Measure the top of the "Corals" tile from the top of the page.

## Expected

Manual test plan MT-20: "The large reef stays readable and its numbers stay above the fold or one short scroll away." `docs/features/my-ocean.md` says a very large reef grows taller and the three counts "show smaller than the reef", with text labels.

## Actual

The totals sit below the reef, so they move down as the reef grows.

| Viewport | Top of the totals | Screens down |
| --- | --- | --- |
| 390 × 844 | 1556 px | 1.8 |
| 320 × 568 | 1353 px | 2.4 |
| 1200 × 800 | 2072 px | 2.6 |

Small state (2 corals) puts them at 642, 651 and 714 px. A learner with 50 lessons finished must scroll past the whole reef to read their own stars and streak.

## Evidence

- Screenshot: the first screen at 1200 × 800 holds only corals and no total.
  ![First screen of the large reef at 1200 px, no totals visible](../screenshots/2026-12-21-learner-home/14_ocean-large-reef-totals-below-fold-1200-vi.png)
- Deterministic signal: DOM measurement of the "San hô" tile, `getBoundingClientRect().top + scrollY`, with 53 `img[src*=coral]` elements (values in the table above).

## Root-cause hypothesis (optional)

Hypothesis: the totals are rendered after the reef in document order. Rendering them before the reef, or in a sticky bar, would remove the dependency on reef height.

## Suggested regression check

Browser test at 390 × 844 on the large state: the "Corals" tile top is less than 2 × viewport height, or above the reef. Level: browser (the studio mock needs no data).
