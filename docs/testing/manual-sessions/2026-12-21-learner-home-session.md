---
title: "Session — learner home, course map, My Ocean and avatar, plan cases MT-11 to MT-20"
type: session-note
mode: verification
mission: "Verify the plan's ten manual cases on the home page, bottom bar, course map, My Ocean, rewards and avatar with a real browser and the local database, then explore stars, streak and corals with unusual use"
app: Onda web
date: 2026-12-21
environment: local dev, seed state fresh reset
accounts_used: [member@example.test (member), admin@example.test (admin)]
timebox: 75 minutes plan, 15 minutes charter
status: complete
---

# Session — learner home, course map, My Ocean and avatar, plan cases MT-11 to MT-20

Plan: [2026-12-21-learner-home-plan.md](2026-12-21-learner-home-plan.md). Both accounts used "the local password".

## Summary

Cases: 8 PASS, 2 PARTIAL, 0 FAIL, 0 UNVERIFIED. Exploratory charter: no defect. Bugs: 1 (low). Plan fixes: 4.

| Case | Verdict | Note |
| --- | --- | --- |
| MT-11 | PASS | |
| MT-12 | PARTIAL | No defect. Motion judged from sampled frames, not a continuous watch. |
| MT-13 | PASS | |
| MT-14 | PASS | |
| MT-15 | PASS | |
| MT-16 | PASS | |
| MT-17 | PASS | |
| MT-18 | PASS | |
| MT-19 | PASS | |
| MT-20 | PARTIAL | [large reef totals](../bugs/BUG-2026-12-21-large-reef-pushes-totals-out-of-reach.md) (low) |

## Intake

Default scope: the plan's manual cases only. No one was asked. The plan holds only manual conditions, so nothing in the plan was classed as automated. Prior evidence: the first session ([note](2026-12-21-mvp-learner-session.md)) and its three bugs. Of those, only the review reveal was seen again: it exists after Check (MT-14). A centre tap on the video at 390 px did nothing at first, but the player was still loading, so I did not re-test that bug. Tab order after Check was not re-tested.

## How I drove

The built-in browser of the desktop app (`mcp__Claude_Browser__*`) on `http://localhost:3000`, signed in as the member and then as the admin. 390 × 844 by emulation. With the phone emulation on (mobile user agent), the YouTube player stayed black. I played and ended every video in the default desktop-width pane instead (about 800 px, same page), and went back to 390 × 844 for everything else. The pane is not always on screen, so I took sampled frames, never a recording.

Three things the built-in browser cannot do, done with scripted Google Chrome (Playwright, `channel: chrome`, scripts and profiles outside the repository): the reduced-motion preference (MT-19), real keyboard sequences with focus measurement (MT-19), and the 320, 360 and 1200 px sweeps with overflow measurement and the studio states (MT-20). The charter's two-tab and sign-out probes also ran there. I read the database after every data-changing step with `psql` (SELECT only).

The reward rules were applied by hand to the rows: a learning day is a day with a completed activity or an answer (one day, `UTC`, all rows created on 2026-12-21); 1 daily star per day; 3 per finished lesson; streak 3 not reached.

## Log

- Preflight: Supabase answered; `.env.local` was missing, so I created it from `.env.example` with the two keys from `npx supabase status -o env` (ignored by git). `db:reset` ran; the app answered 200 on `/sign-in`. `AGENTS.md` stayed clean.
- MT-11: signed in as the member (no saved language, browser English). Home, no scroll, 390 × 844: avatar placeholder "L" and name, line "Let's grow your first coral together.", reef with a "0 star" chip and no streak chip, card "Open and closed questions", "0 of 4 activities done", one violet action "Keep learning", the Courses row starts in view. The reef is one link named "My Ocean" (`/ocean`, accessibility tree). The card target is rule 3 (nothing worked on, first unfinished published lesson in list order): the Lessons tab shows the same lesson first. Switched to Tiếng Việt on `/language` (Q5: `locale = vi` at the choice). Vietnamese home: "Mình cùng trồng cụm san hô đầu tiên nhé.", "Học tiếp", "Đã xong 0/4 hoạt động", accents intact, no raw key; lesson titles stay English (seed content). Screenshots [01](../screenshots/2026-12-21-learner-home/01_home-first-visit-en.jpg), [02](../screenshots/2026-12-21-learner-home/02_home-first-visit-vi.jpg). PASS.
- MT-12: home reef, six frames over 24 s plus two full-size frames: bubbles rise (9 to 12 s loops), light rays drift (13 and 17 s), two fish cross (30 and 38 s loops), 13 px/s. The orange fish swims left with its head left; the purple one swims right with its head right; the fish that swims in reverse is mirrored in CSS (`-scale-x-100`). A fish passes under the chips, never over text. A press on the home reef opened `/ocean`. My Ocean empty reef: four frames over 20 s, three fish. Presses at six spots, fast and slow: bubbles lift from the pressed spot and are gone after about 5 s; `activeElement` stays `BODY`; one polite status region exists. Scroll while moving: 180 frames, median 16.7 ms, worst 18.6 ms. After MT-13 the coral sways: `coral-sway` 5 s, ±1.5°. PARTIAL for coverage; no defect.
- MT-13: Keep learning opened "Open and closed questions" at activity 1. Played video 1 and 3 and ended each by seeking to 3 s before the end with the player's own bar and letting it end (6:18 and 6:04 long). Answered both quizzes. Summary: "Sao mỗi ngày +1" and "Thưởng hoàn thành bài +3", each with the star picture, as separate lines ([03](../screenshots/2026-12-21-learner-home/03_summary-two-reward-lines-vi.jpg)). Q3 held positions 1 to 4; Q2 held 3 correct attempts. By the rules: 1 learning day, 1 lesson: stars 1 + 3 = 4, corals 1, streak 1. My Ocean from the summary link: sentence "Thêm một cụm san hô mới vì bạn đã hoàn thành “Open and closed questions”.", San hô 1, Sao 4, Chuỗi ngày học 1 ngày. The coral wrapper runs `coral-grow` 2.4 s, once (the first screenshot caught it still scaled to nothing, the second shows it grown: [04](../screenshots/2026-12-21-learner-home/04_ocean-after-first-lesson-1-coral-4-stars.jpg)). Home: "4" star chip, "1 ngày học liên tiếp" chip, greeting "Hôm nay bạn học tốt lắm.", card "Ask follow-up questions" (current stop of the same course) ([05](../screenshots/2026-12-21-learner-home/05_home-after-first-lesson-vi.jpg)). All three screens equal the computed 4, 1, 1. PASS.
- MT-14: opening the finished lesson from the Lessons tab goes straight to its summary, which still lists +1 and +3 (that is the first completion, per the feature page). From it I opened Review and answered one question wrongly. Q2: 4th attempt (false). The summary now has no reward line and no empty heading ([06](../screenshots/2026-12-21-learner-home/06_summary-repeat-no-rewards-vi.jpg)). `/ocean` and home: still 1 coral, 4 stars, 1 day; plain `/ocean` renders the coral with no `animate-coral-grow` element. The review reveal ("Xem câu trả lời trước đây") is present after Check. PASS.
- MT-15: card "Ask follow-up questions"; played and ended video 1; left by the header "Bài học" link. Home: "Đã xong 1/4 hoạt động", bar a quarter full ([08](../screenshots/2026-12-21-learner-home/08_home-card-one-of-four-activities-vi.jpg)); Q3 had 5 rows. The card action opened `/lessons/…/2` (activity 2 of 4). Finished the lesson: summary lists only "Thưởng hoàn thành bài +3" (the daily star was earned earlier today). Home: 7 stars, two corals, still 1 day, card "Questions that open a one-on-one" 0 of 4 (the course has no unfinished stop, so list order) ([07](../screenshots/2026-12-21-learner-home/07_home-after-two-lessons-7-stars-2-corals-vi.jpg)). Stars by rules: 1 + 3 + 3 = 7. Both branches of the target rule seen (current stop, then list order). PASS.
- MT-16: the learner had finished the course (2 of 2), the same on home, the Lessons tab and the map. Map: landmark "Open questions" and "Follow-up questions" both "ĐÃ HOÀN THÀNH", stops "ĐÃ XONG" with a tick, banner "Đã hoàn thành khóa học … Mở bất kỳ chặng nào để xem lại." and a link to the lessons, no continue action. A stop opens its lesson summary. Admin (nothing learned) on the same course: "0 of 2 stops done", marker on stop 1 "YOU ARE HERE", "STOP 1 OF 2", action "Continue" ([10](../screenshots/2026-12-21-learner-home/10_admin-map-marker-on-first-stop-en.jpg)). Studio: space, islands and mountains each show finished landmarks and ticks, a marker (rocket, sailboat, backpack) on the path, 10 stops with the artwork reused, labels readable on the artwork and not stretched; the map opens scrolled to stop 5 (`scrollY` 825); `complete` shows the banner; `not-found` says the course is not available. PASS.
- MT-17: Me: placeholder circle "L" before a choice (also on home before). Eight portraits with names in Vietnamese (Bạch tuộc, Rùa biển, Hải cẩu, Cá nóc, Cá mập, Sứa, Chim cánh cụt, Rái cá) and English (Octopus … Otter), each tile 81 × 81 px. A press on Rái cá saved at once (Q5 `avatar = otter`, banner "Đã lưu."). Left arrow from the focused option moved to Chim cánh cụt and saved (`penguin`). Reload: `penguin` checked. The same portrait shows in the home greeting and on My Ocean (`/avatars/penguin.svg`). [09](../screenshots/2026-12-21-learner-home/09_profile-avatar-picked-otter-vi.jpg). PASS.
- MT-18: bar present on Home, Lessons, Review, Me and My Ocean with the current item marked (Home on My Ocean, per the feature page), labels natural in both languages; absent in a lesson activity, a review question, the course map, the language screen and sign-in. Bottom of `/profile` at 390: last content 764 px, bar top 786 px. Three bar moves then Back three times: profile, review, lessons, home, no loop. Admin: home shows "Admin Onda", 0 stars, no coral, its own card; none of the learner's 7. PASS.
- MT-19: reduced motion (Chrome, `prefers-reduced-motion: reduce` confirmed): home and My Ocean frames 4 s apart are byte-identical, 0 elements with a running animation, two corals at opacity 1 and no transform, `?new=<lesson>` shows the coral at once, a press on the reef starts no animation ([11](../screenshots/2026-12-21-learner-home/11_home-reduced-motion-en.png)). Keyboard: sign-in Tab order email, password, Sign in; after Enter, home ([12](../screenshots/2026-12-21-learner-home/12_keyboard-focus-on-home-en.png)) Tab order My Ocean, Keep learning, course card, Home, Lessons, Review, Me. Enter on the reef link reached `/ocean`; there Tab reaches "Back to home" and the four bar items. From "Keep learning" Enter opened the first activity; Tab reaches Lessons, the four activity segments, then the video. Every stop had a ring and matched `:focus-visible`. On the video the page element shows none; inside the player the play button draws a thin blue rectangle ([13](../screenshots/2026-12-21-learner-home/13_keyboard-focus-on-video-player-en.png)). Tab order matches reading order. PASS.
- MT-20: Chrome sweep at 320 × 568, 360 × 640 and 1200 × 800, Vietnamese: home, My Ocean, map, Lessons, Review, Me and all 14 studio states: `scrollWidth` equals `clientWidth` in all 60 runs, no element past the edge, no visible clipped text (the two "clipped" hits are visually hidden labels). Long names wrap at 320 and 390 ([screenshot at 320](../screenshots/2026-12-21-learner-home/15_home-320-action-behind-bar-vi.png) is the home, with the action cut by the bar). At 1200 the app is a centred phone column about 530 px wide, with the bar inside the column; nothing breaks. At 360 × 640 the Keep learning action ends at 544 px, bar top 582 (rule met). Studio texts read in plain Vietnamese: reef-failed ("Đại dương của tôi" link replaces the reef, greeting kept), all-done ("Bạn đã học hết các bài hiện có. Mở bất kỳ bài nào để xem lại." with "Xem tất cả bài học"), empty ("Chưa có bài học nào."), no-courses (no Courses row). Large reef (53 corals): totals at 1556, 1353 and 2072 px from the top, 1.8 to 2.6 screens down: the plan's "numbers above the fold or one short scroll away" fails ([14](../screenshots/2026-12-21-learner-home/14_ocean-large-reef-totals-below-fold-1200-vi.png)). PARTIAL, bug filed.
- Charter (admin, never learned): a quiz answered by its link before its video (Q2, wrong): stars 0 to 1, "1 day in a row", greeting "Lovely work today.", My Ocean 0 corals and 1 star, card now names "Questions that open a one-on-one", "1 of 4 activities done". Two tabs on the same question, different choices, Check at once: two rows (one true, one false), stars stay 1. In a third tab I signed out, then pressed Check in the first: it went to `/sign-in`, no console error, no new row (admin 3 attempts, 2 progress; member unchanged at 7 and 8). Finishing two lessons back to back: second gave only +3 (MT-15). Switching language between steps (vi, en, vi): every screen followed, the numbers stayed 4, then 7. No sentence urges a return: the lines read "Welcome back, your reef is just as you left it" and the like. A Review page for a question never attempted shows "This lesson is no longer available to you" (OBSERVATION below). No bug.

## Findings

| # | Verdict | Summary | Evidence | Filed as |
| --- | --- | --- | --- | --- |
| 1 | PARTIAL (MT-20) | On a 53-coral reef the totals sit 1.8 to 2.6 screens below the top | screenshot 14; DOM measurement | BUG-2026-12-21-large-reef-pushes-totals-out-of-reach.md |
| 2 | PARTIAL (MT-12) | Motion judged from sampled frames | frames, CSS durations, 180-frame scroll timing | — |

## Observations for human review

No verdict claimed.

- **Coral sway is faint.** `coral-sway` turns the coral ±1.5° over 5 s ([04](../screenshots/2026-12-21-learner-home/04_ocean-after-first-lesson-1-coral-4-stars.jpg)). The feature page says corals sway; one coral barely shows it. Anchor: claims.
- **Home at 320 × 568.** The Keep learning action starts under the bar until the learner scrolls ([15](../screenshots/2026-12-21-learner-home/15_home-320-action-behind-bar-vi.png)). The feature page promises it only at 360 × 640. Anchor: purpose.
- **Language screen.** After the choice the screen stays in the old language until Done. Done leads to Lessons, not to the Me screen the learner came from. Anchor: user expectation.
- **Avatar save.** The "Đã lưu." banner pushes the portraits down about 65 px at the moment of the press ([09](../screenshots/2026-12-21-learner-home/09_profile-avatar-picked-otter-vi.jpg)). Anchor: user expectation.
- **Lessons tab.** A finished lesson looks the same as an unstarted one; only the course line carries "N of M". Anchor: user expectation.
- **Greeting wording.** "Hôm nay bạn học tốt lắm." reads as praise; it is natural. Anchor: tone. Fine.
- **Never-attempted review link.** `/review/<question>` of a question the member never attempted says "This lesson is no longer available to you", which suggests the lesson was removed. Anchor: claims.
- **Wide screens.** At 1200 px the page is a 530 px column with a lot of empty space; the bar sits inside the column. Anchor: purpose.
- **Dev overlay.** The `N` badge and one extra Tab stop at the start of each page are Next.js dev tools, not the product.

## Improvements

None (not an assessment session).

## Automated checks

None (not an assessment session).

## Plan fixes

1. MT-11: "switch the language on the profile" now names the path (Me, then Language).
2. MT-14: a finished lesson opens at its summary, which still shows the first completion's rewards; the review question is reached through Review.
3. MT-16: by then the learner has finished the course, so the marker on the real map is checked with the admin, and the studio URLs are listed with their states.
4. Charter: "review questions before any lesson" cannot be done (an unattempted question has no Review page); it now says to answer a quiz by its link before the video, as the admin.

## Open questions

- Should the totals on My Ocean come before the reef so that a large reef never hides them? The feature page says "show smaller than the reef" only.
- Should the Language screen follow the new choice at once, and lead back to the Me screen?
- Should the Review page of a never-attempted question say something other than "no longer available"?

## Automation candidates

| Scenario | Oracle | Level |
| --- | --- | --- |
| Large reef at 390 × 844 | The "Corals" tile top is under 2 × viewport height | browser, studio mock |
| Two lessons the same day | Summary 1 lists +1 and +3, summary 2 lists only +3; totals 7, 2 corals, streak 1 | integration |
| Quiz answered before its video, then home | Stars 1, streak 1, 0 corals, card names that lesson at 1 of 4 | integration |
| Reduced motion on home and My Ocean | No element with a running animation, coral opacity 1 | browser |
| Check after sign-out in another tab | Redirect to sign-in, attempt count unchanged | browser |

## Coverage map

- **Visited:** `/sign-in`, `/`, `/lessons`, lesson video, quiz and summary screens, `/review`, `/review/{id}`, `/ocean`, `/courses/{id}`, `/profile`, `/language`, `/studio`, `/studio/home` (9 states), `/studio/ocean` (5), `/studio/course-map` (5). English and Vietnamese. 320, 360, 390 and 1200 px. Member and admin.
- **Seen, not exercised:** the map marker moving between stops on real data (seen on the studio mock and at stop 1 and at the completed state); the "nothing left to learn" card on real data (studio only); keyboard on the quiz after Check.
- **Not reached:** an invalid `ONDA_TIME_ZONE` (needs a server restart with another setting), a failed My Ocean read in the product, a second learning day and the streak bonus, `first-run@example.test`, screen readers, real phones and touch, a recording of the motion.

## Proposed next sessions

1. Assessment: motion, with a screen recording reviewed frame by frame, on a real phone (mode: assessment).
2. Verification: the streak beyond one day and the 3-day bonus, with a controlled clock or `ONDA_TIME_ZONE` change (mode: verification).
3. Exploratory: the keyboard path through a quiz after Check, since the first session's bug was not re-run here (mode: exploratory).
