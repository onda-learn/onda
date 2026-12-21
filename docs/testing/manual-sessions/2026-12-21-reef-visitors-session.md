---
title: "Session — reef scenes, daily visitors and motion (story 6.5 and 6.6)"
type: session-note
mode: verification
mission: "Judge by eye the four reef scenes, the daily visitors and the motion by kind on home and My Ocean, run a real lesson on the production build, then explore growth levels, days, reduced motion and speed"
app: Onda web
date: 2026-12-21
environment: local dev, production build on 3100, next dev on 3101 (studio). Seed state dirty (see Log)
accounts_used: [member@example.test (member)]
timebox: 90 minutes plan, about 3 hours used
status: complete
---

# Session — reef scenes, daily visitors and motion

Plan: [2026-12-21-reef-visitors-plan.md](2026-12-21-reef-visitors-plan.md). Screenshots: `../screenshots/2026-12-21-reef-visitors/`.

## Summary

Cases: 8 PASS, 3 PARTIAL, 0 FAIL, 0 UNVERIFIED as a whole case (two sub-checks UNVERIFIED). Bugs: 2 (1 medium, 1 low). Earlier observations: 3 fixed, 4 still reproduce.

| Case | Verdict | Note |
| --- | --- | --- |
| RV-1 reef looks alive and attractive | PARTIAL | Attractive in all four scenes and at every growth level. Peach and Mint seen on My Ocean only, never on home (the studio has no home state for them). Moving frames show the two bugs below. |
| RV-2 motion | PARTIAL | No backwards swimming, no upside-down, no jump, no jank. [leave frame, under chips](../bugs/BUG-2026-12-21-swimmers-leave-the-frame-and-pass-under-the-chips.md) (medium), [creatures hide each other](../bugs/BUG-2026-12-21-creatures-hide-each-other.md) (low). |
| RV-3 days | PASS | 12 of 12 days give a different visitor set on each of the four scenes; coral, plant and shell markup identical on every day. Visitors that "land badly" are the two bugs. |
| RV-4 growth | PASS | Visitors 2, 3, 2, 7, 6, 6, 6 at empty, 4 pieces, second island, and the four full scenes; the count equals 2 plus the earned creature pieces. |
| RV-5 home equals My Ocean | PASS | Studio: 8 of 8 day and state pairs identical. Real app: identical. |
| RV-6 real lesson | PASS | See log. |
| RV-7 reduced motion | PASS | |
| RV-8 chips | PASS | Solid white chips, readable on Moonlit (dark) and Peach (light); the numbers fit. They are hidden by a creature only through the bug above. |
| RV-9 performance | PASS | |
| RV-10 product rules | PASS | |
| RV-11 earlier observations | PARTIAL | Table below. |

## Intake

Default scope: manual conditions only. Automated tests (273 unit, 225 integration, 166 e2e) were not repeated. Prior evidence: [learner home session](2026-12-21-learner-home-session.md).

## How I drove

- Studio mocks on `next dev` at 3101 with scripted Google Chrome (Playwright, scripts outside the repository). The studio shell adds a 40 px bar at the top, so its page heights differ from the product.
- Motion: for each state and day, all CSS animations were paused and jumped to 0 to 120 s in 0.5 s steps. At each step the painted shapes of every creature were compared with the reef box, the chip boxes and each other, and swim direction with facing. Then 30 s of real time per scene with a frame-by-frame position log (1801 frames each), and frozen frames judged by eye (contact sheets, `50` to `53`).
- Real flow: production build on 3100 (needs the `.env.local` values in the server's environment, otherwise home returns a server error), signed in as the member. Quizzes by script; videos in the built-in browser pane with the player's own bar (headless Chrome stalls after about 60 s; a signed-in cookie was copied into the pane, no password typed).
- Database read with SELECT only.

## Log

- Preflight: Supabase answered. The database is **dirty**: 755 published lessons and 346 courses from integration runs, so Lessons and the home Courses row are long and the keep-learning card shows a test lesson after the two seed ones. The member had no progress, so the numbers are still checkable. I did not reset it (needs the owner). The first production start returned a server error on `/` because the service key was not in the server environment; restarting with `.env.local` loaded fixed it. `AGENTS.md` stayed clean.
- RV-1, RV-3: [empty](../screenshots/2026-12-21-reef-visitors/01_ocean-empty-turtle-bay.jpg), [4 pieces](../screenshots/2026-12-21-reef-visitors/02_ocean-4-pieces-turtle-bay.jpg), [second island](../screenshots/2026-12-21-reef-visitors/03_ocean-two-islands-moonlit-3.jpg), [full Turtle Bay](../screenshots/2026-12-21-reef-visitors/04_ocean-full-turtle-bay.jpg), [Moonlit](../screenshots/2026-12-21-reef-visitors/05_ocean-full-moonlit-passage.jpg), [Peach](../screenshots/2026-12-21-reef-visitors/06_ocean-full-peach-cove.jpg), [Mint with three finished islands](../screenshots/2026-12-21-reef-visitors/07_ocean-full-mint-gardens.jpg), [whole page](../screenshots/2026-12-21-reef-visitors/11_ocean-full-mint-gardens-whole-page.jpg); home [first](../screenshots/2026-12-21-reef-visitors/08_home-first-empty.jpg), [4 pieces](../screenshots/2026-12-21-reef-visitors/09_home-4-pieces.jpg), [second island](../screenshots/2026-12-21-reef-visitors/10_home-second-island-moonlit.jpg). Day sheets: [Turtle Bay](../screenshots/2026-12-21-reef-visitors/50_days1-8-turtle-bay.jpg), [Moonlit](../screenshots/2026-12-21-reef-visitors/51_days1-8-moonlit-passage.jpg), [Peach](../screenshots/2026-12-21-reef-visitors/52_days1-8-peach-cove.jpg), [Mint](../screenshots/2026-12-21-reef-visitors/53_days1-8-mint-gardens.jpg). Each scene reads as a different place and is attractive; the picture is balanced, creatures are at natural size, floor spots hold crab or octopus, large spots turtle or ray (Moonlit and Mint have no floor spot). Species used over 12 days: 14, fish most often (8 fish species). No species repeats inside one reef in any of the 48 runs. Day 1 to 12 give 12 different sets per scene.
- Corals: the hash of every coral, plant and shell element is the same on all 12 days of each scene.
- Growth: visitors 2 (empty), 3 (4 pieces), 2 (second island, Moonlit with 3 pieces), 7, 6, 6, 6 (full scenes), 3 (large, fifth island with 5 pieces).
- RV-2 numbers (390 px, 120 s sampled): 0 backwards frames of a swimmer (one 0.17 px reading at a turn is noise), 0 upside-down or tilt past 8 degrees, 0 per-frame jump above 0.2 px in 1801 real-time frames per scene, 16.7 ms median and 16.8 ms worst frame. Fish cut by the frame, fish under chips and overlaps: bugs. A turning ray, turtle or fish thins to a hairline for about a second ([frame](../screenshots/2026-12-21-reef-visitors/35_real-ocean-two-pieces-vi.jpg), the red fish at the top) — OBSERVATION.
- RV-6 (real, Vietnamese, 390 × 844). Member started with nothing learned ([home 1 piece, `/ocean`](../screenshots/2026-12-21-reef-visitors/36_real-home-two-pieces-vi.jpg)). Lesson 1 "Open and closed questions": quizzes and the two videos done; the summary opened as a repeat and listed no reward (the daily star and the +3 belong to the first completion), OBSERVATION below. Home then showed 4 stars, 1 day, 1 piece; `/ocean` said "New from “Open and closed questions”." (4 stars, streak 1, 1 piece). Lesson 2 "Ask follow-up questions", natural order: video, quiz, video, two questions. [Summary](../screenshots/2026-12-21-reef-visitors/27_real-summary-second-lesson-vi.jpg) lists only "Thưởng hoàn thành bài +3" (daily star earned earlier today, correct). The link is `/ocean?new=<lesson>`. [My Ocean](../screenshots/2026-12-21-reef-visitors/28_real-ocean-grow-in-start-vi.jpg) shows the second coral `shelves` scaling in (`coral-grow`, [mid frame](../screenshots/2026-12-21-reef-visitors/29_real-ocean-grow-in-mid-vi.jpg), [final](../screenshots/2026-12-21-reef-visitors/35_real-ocean-two-pieces-vi.jpg)); sentence "Mới từ bài “Ask follow-up questions”.", 7 stars, streak 1, 2 pieces. Rules: 1 daily + 3 + 3 = 7. A plain `/ocean` grows nothing. Home and My Ocean show the same two visitors. Not possible here: a second day and a creature-piece growth in the real flow (the first two pieces are corals).
- RV-7: reduced motion in Chrome: studio My Ocean and home 0 running animations, positions identical after 4 s; `new-coral` state shows the piece at opacity 1 with no animation; real `/ocean?new=…` the same (opacity 1, 0 animations); a press on the reef starts no animation; without the preference 31 to 40 animations run.
- RV-9: scroll test with touch emulation: no dropped frame at 1x and 4x CPU throttle on My Ocean with 5 and 4 islands and home; at 6x throttle on the large state 42 of 240 frames over 25 ms (a very slow device). DOM size 8309 nodes and 149 SVG elements with 5 islands, 6906 with 4, 2113 on home. HTML (production, real member): home 304 KB raw, 28 KB gzip (the Courses row holds about 350 test courses from the dirty database); My Ocean with one island 218 KB raw, 22.5 KB gzip, of which one island is about 91 KB. Studio `large` (dev server): 1.17 MB raw, 87 KB gzip; `full-4`: 976 KB raw, 74 KB gzip. Each finished island repeats the whole scene markup.
- RV-10 (14, 16, 18 and 20 px only on home, My Ocean, summary, Lessons, Review, Me, Language and the course map): four close sizes. Chips and the summary row hold a number beside an icon only; no sentence repeats a heading; no technology word seen; headings short ("Đại dương của tôi", "Bài học").

### Earlier observations (RV-11)

| Observation | Now |
| --- | --- |
| Keep learning under the bottom bar at 320 × 568 | Does not reproduce: action ends at 484, bar starts at 510 (home with the dirty list, [320](../screenshots/2026-12-21-reef-visitors/37_real-home-320x568-vi.jpg)). At 360 × 640 ends at 509, bar 582. |
| Finished lesson looks like unstarted in Lessons | Still reproduces ([screenshot](../screenshots/2026-12-21-reef-visitors/34_real-lessons-tab-one-finished-vi.jpg)); only the course line says 1/2. |
| Language changes only after Done and leads to Lessons | Half fixed: the screen turns Vietnamese at once on the choice; Done still leads to Lessons, not Me. |
| "Saved" banner shifts avatar tiles | Still reproduces: tiles move from 234 to 300 px on a press at 390 × 844. |
| Never-attempted review question says "no longer available" | Wording is now "This lesson is unavailable / Pick another lesson to carry on". Still implies a removed lesson. Still reproduces in meaning. |
| 1200 px shows a 530 px column | Still reproduces (`main` 530 px wide, left 335). |
| Large reef pushes totals out of reach | Fixed: the totals are chips on the reef, at 207 px from the top at 390, 320 and 1200 px even with 85 pieces and 4 finished islands. The bug file is still marked open; close it. |

## Findings

| # | Verdict | Summary | Evidence | Filed as |
| --- | --- | --- | --- | --- |
| 1 | FAIL (RV-2) | Fish leave the frame (up to 37 px) and slide under chips (up to 724 px² at 320) | screenshots 40 to 42, sweep | BUG-2026-12-21-swimmers-leave-the-frame-and-pass-under-the-chips.md |
| 2 | FAIL (RV-2) | Creatures swim through each other; a fish is hidden behind a jellyfish | screenshots 43, 44 | BUG-2026-12-21-creatures-hide-each-other.md |
| 3 | OBSERVATION | Summary after a repeat shows no reward | below | — |

## Observations for human review

- **Turn.** A fish, ray or turtle turns by squeezing to a hairline and back. It reads as a paper card turning. A ray and turtle hold the thin shape for about one to three seconds. Anchor: purpose.
- **Summary order.** A learner who finishes the quizzes first and a video last is sent to the next step, and the summary reached afterwards treats the visit as a repeat: it lists no reward although the lesson had just been completed. Anchor: claims (`my-ocean.md`, "The lesson summary"). Probably rare; worth a decision.
- **Few creatures early.** At 2 pieces only two swimmers live in the reef. Quiet, but alive. Anchor: purpose.
- **Fixed dev-only YouTube quirk.** At device scale 2 in automated Chrome the embedded player drew in the top-left quarter of its box. Not seen in the pane. Anchor: consistency; likely automation only.
- **Growth in markup.** Every finished island repeats about 91 KB of markup, so a learner with ten islands loads about 1 MB of HTML. Anchor: purpose.
- **Dev overlay** `N` badge is not the product.

## Automation candidates

| Scenario | Oracle | Level |
| --- | --- | --- |
| Four `full*` states, days 1 to 12, 390 and 320 px, animations jumped to several times | No painted creature box leaves the reef box or touches a chip box | browser (studio) |
| Same states and days | Visitor set differs between consecutive days; coral markup identical | unit (`visitors.ts`, `scene-markup.ts`) |
| Home and My Ocean on one day | Same visitors | browser |
| Reduced motion on `new-coral` | Piece opacity 1, 0 running animations | browser (exists in e2e) |

## Coverage map

- **Visited:** studio `ocean` (empty, small, second, full, full-2, full-3, full-4, large, new-coral), studio `home` (first, courses, second-island), real `/`, `/ocean`, `/lessons`, `/profile`, `/language`, `/review/<id>`, summary, lesson steps. English and Vietnamese. 390, 360, 320 and 1200 px. Member only.
- **Not reached:** Peach Cove and Mint Gardens on the home page; half-filled Moonlit, Peach and Mint (the studio has no such state); a second real day (visitors changing on the real app); a real creature piece growing in; a lesson summary that grants the streak bonus; real phones and touch; screen readers; a recorded video of the motion; the admin account.
- **Cleanup:** I started the production server and `next dev`, and stopped both. The database was not changed except through the app: two lessons done and the language set to Vietnamese for the member.

## Proposed next sessions

1. After the two bugs are fixed: repeat the sweep on the four scenes at 390, 360 and 320 px (verification).
2. Assessment of the motion on a real phone with a recording, including the turn.
3. Verification with a controlled clock: a second day and the streak bonus on the real app.

## Resolved (earlier observations)

- **Finished lesson looks unstarted in Lessons.** Each card now shows a check mark (read as "Done"), or "N/M" with a text alternative while some activities are done. Not started: unchanged.
- **"Saved" notice shifts the avatar tiles.** The notice sits beside the avatar preview, in a row the avatar already makes tall enough. No tile or control moves.
- **Never-attempted review question says "unavailable".** It now says the member has not answered it yet and offers "Open the lesson". A question whose lesson is gone keeps the unavailable message.
- **Language Done leads to Lessons.** The profile opens `/language?next=profile`, and Done returns to the profile. Any other entry goes home. Unknown `next` values are ignored.
