---
title: "Manual test plan — learner home, course map, My Ocean and avatar"
type: reference
status: draft
created: 2026-12-21
updated: 2026-12-21
related:
  - 2026-12-21-mvp-learner-plan.md
  - ../../../_project/testing/environment.md
  - ../../../_project/testing/verification-queries.md
  - ../../features/my-ocean.md
  - ../../features/courses.md
  - ../../features/account-access.md
  - ../../workflows/take-lesson.md
---

# Manual test plan — learner home, course map, My Ocean and avatar

## Purpose

This plan checks by hand what was built after the first session: the home page, the bottom bar, the course map, My Ocean with rewards and motion, and the avatar. It holds only what automated tests cannot judge: whether a learner understands the screen, whether the motion is calm, whether the Vietnamese reads naturally, and whether the numbers on three screens agree with the rows. Timebox: 75 minutes.

## Oracle hierarchy

1. `docs/features/my-ocean.md`, `docs/features/courses.md`, `docs/features/account-access.md`, `docs/features/learning-progress.md`.
2. `docs/workflows/take-lesson.md`.
3. The story tickets 5.1, 6.1, 6.2, 6.3 and 8.7 under `_bmad-output/initiative-onda-v1/tickets/`. Where 6.3 and 6.2 differ, 6.3 wins.
4. The design system skill (`.agents/skills/onda-design-system/`) and `docs/brand/guide.html`.

The app's current behavior is never an oracle.

## Setup

1. `npm run db:start`, then `npm run db:reset`. The reset removes every earlier attempt.
2. `.env.local` as `CONTRIBUTING.md` describes, then `npm run dev`. The studio mocks exist only under `npm run dev`.

The machine needs internet access: videos play from YouTube. To finish a video in reasonable time, seek close to its end with the player's own controls, then let it end by itself.

| Role | Account | Use |
| --- | --- | --- |
| Learner | `member@example.test` | Every case. Starts with nothing learned after the reset. |
| Admin | `admin@example.test` | MT-18 only |

## Session rules

- Test at 390 × 844 unless a case says otherwise.
- Read `_project/testing/environment.md` first. The database is read-only.
- Judge a number by its rows. Stars, corals and the streak are derived, so compute the expected value from the member's rows (Q2, Q3, Q4 in `_project/testing/verification-queries.md`) with the rules in `docs/features/my-ocean.md`, then compare with every screen that shows it.
- Motion is judged by eye. Watch each animated screen for at least 20 seconds, or record it, before giving a verdict. A still screenshot cannot pass a motion case.
- On a blocker, stop the case, mark it UNVERIFIED and go on.
- Run the cases in order: MT-11 needs a learner with nothing learned.

## Cases

### MT-11 — A new learner understands the home page at a glance

- **Shows:** Whether the first screen answers "what do I learn today?" with no explanation.
- **Steps:** Sign in as the learner right after the reset. Do not scroll. Read the screen in English, then switch the language (Me, then Language) and read it in Vietnamese.
- **Expected:** Greeting with name and a line from Mây that fits a first visit; the reef; one keep-learning card that names a lesson; one action in the primary color. All of it in view without scrolling. No streak chip while nothing is learned. No raw key, no clipped accent, no mixed language. The Vietnamese line sounds like a friendly person, not a translation.

### MT-12 — The reef moves calmly and never gets in the way

- **Shows:** The quality of the motion, which no test can judge.
- **Steps:** Watch the home reef for 20 seconds. Open My Ocean and watch 20 seconds. Press the My Ocean reef several times, fast and slow. Scroll both screens while it moves.
- **Expected:** Bubbles rise, corals sway, light drifts and fish cross, all slowly. Fish face the way they swim. Nothing jumps, flashes, stutters on scroll or passes over text. A press on My Ocean lifts a few bubbles from the pressed spot and they clear. A press on the home reef opens My Ocean. Note anything that looks cheap or distracting as an OBSERVATION.

### MT-13 — Finishing a lesson pays out clearly and the numbers agree

- **Shows:** Rewards a learner can explain, equal on every screen and in the rows.
- **Steps:**
  1. From home, press Keep learning. Finish the lesson to its summary.
  2. Read the reward lines. Open My Ocean from the summary and watch the reef.
  3. Go home. Read the chips, the greeting and the keep-learning card.
  4. Run Q3 and Q4 for the learner. Compute stars, corals and streak by the rules.
- **Expected:** The summary lists the daily star and the lesson reward as separate lines with the star picture. My Ocean shows one new coral growing in once, a sentence that names the lesson, and totals equal to the summary's sum. Home shows the same totals, a "learned today" greeting, a streak chip of one day and the next lesson on the card. The computed values equal all three screens.

### MT-14 — A repeat earns nothing new and says so honestly

- **Steps:** Open the finished lesson again. It opens at its summary, which still lists the first completion's rewards. Open Review from the summary link and answer one question. Reload My Ocean and home.
- **Expected:** The summary shows no reward line and no empty heading. Totals do not change on any screen. Reloading My Ocean does not grow a coral again without the summary link.

### MT-15 — Keep learning always points at the right place

- **Steps:**
  1. Start the next lesson, complete its first activity only, leave by the header.
  2. On home, read the card and press its action.
  3. Finish that lesson. Return home and read the card.
- **Expected:** After step 1 the card names the unfinished lesson with "1 of N activities done" and opens it at the second activity. After step 3 the card names the next unfinished lesson: the current stop of the same course if one remains, otherwise the first unfinished lesson in list order. The bar fills in step with the text.

### MT-16 — The course map shows where the learner stands

- **Steps:** By now the learner has finished the whole course. From the home course card, open the map and read it top to bottom (the completed state). Open a stop. Come back. Sign in as the admin, who has learned nothing, and open the same map: the marker stands on stop 1. Then open `/studio/course-map?state=space`, `islands`, `mountains` and `complete` and look at each theme and state.
- **Expected:** One landmark per lecture, one stop per lesson, the marker on the first unfinished stop, the count "N of M stops" equal to the home card and the Lessons tab. Finished stops and lectures read as finished in text. Any stop opens. In the studio, islands, mountains and space each look finished and consistent: artwork not stretched, labels readable over it, marker on the path. A completed course shows no action that implies more work.

### MT-17 — The avatar is easy to pick and follows the learner

- **Steps:** Open Me. Pick an avatar with touch, change it with the keyboard arrows. Visit home and My Ocean. Run Q5.
- **Expected:** Eight portraits with names in the current language. The choice saves at once and survives a reload. The same portrait shows in the home greeting and on My Ocean. The row holds the identifier. Before any choice, a placeholder with the learner's initial shows.

### MT-18 — The bottom bar is where a learner expects it, and nowhere else

- **Steps:** Visit Home, Lessons, Review, Me and My Ocean. Then open a lesson activity, a review question, the course map and, signed out, the sign-in screen. Use the browser's back button across three of these moves. Sign in as the admin and open home.
- **Expected:** The bar shows on the five screens with the current item marked, labels readable in both languages, and no content hidden behind it at the bottom of a long page. It is absent inside a lesson, a review question and sign-in. Back returns to the previous screen without a redirect loop. The admin sees their own home with their own numbers, never the learner's.

### MT-19 — Reduced motion and keyboard still give a complete home

- **Steps:** Turn on the reduced-motion preference and reload home and My Ocean. Then, with the keyboard only, go from sign-in to the first activity of a lesson and to My Ocean.
- **Expected:** With reduced motion nothing moves and nothing is missing. By keyboard, focus is always visible, the order follows reading order, the home reef is reachable as one link named My Ocean, and the bar's items are reachable.

### MT-20 — Small and large screens, long text

- **Steps:** Look at Home, My Ocean, the map and the Lessons tab at 320 × 568 and 1200 × 800, in Vietnamese. Open `/studio/home` and `/studio/ocean` and go through their states, including long names, a failed reef read, nothing left to learn and the large reef.
- **Expected:** No overlap, no clipped text, no horizontal page scroll. At 1200 px the page does not look like a stretched phone screen left broken. The large reef stays readable and its numbers stay above the fold or one short scroll away. Each failure state says what happened in plain words.

## Exploratory charter (15 minutes)

Explore stars, streak and corals with unusual use: two tabs at once, signing out mid-lesson, answering a quiz by its link (`/lessons/<id>/2`) before the video, as the admin (a question never attempted has no Review page), finishing two lessons back to back, and switching language between steps. Look for a number that disagrees between two screens, a reward shown twice, or a sentence that pressures the learner to return.

## Not covered

Real phones and touch, screen readers, a second learning day (the streak beyond one day needs another calendar day), invitation and recovery emails, and the deployed installation.
