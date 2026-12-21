---
title: "Session — MVP learner flow, plan cases MT-01 to MT-10"
type: session-note
mode: verification
mission: "Verify the plan's ten manual cases on the first runnable Onda with a real browser and the local database, then explore the quiz Check action"
app: Onda web
date: 2026-12-21
environment: local dev, seed state fresh reset
accounts_used: [member@example.test (member), admin@example.test (admin), first-run@example.test (member, first run)]
timebox: 60 minutes of driving
status: complete
---

# Session — MVP learner flow, plan cases MT-01 to MT-10

Plan: [2026-12-21-mvp-learner-plan.md](2026-12-21-mvp-learner-plan.md). Every account used "the local password".

## Summary

Cases: 7 PASS, 3 PARTIAL, 0 FAIL, 0 UNVERIFIED. Exploratory charter: PASS. Bugs: 3 (2 medium, 1 low). Real YouTube playback was exercised.

| Case | Verdict | Bug |
| --- | --- | --- |
| MT-02 | PARTIAL | [video loading state](../bugs/BUG-2026-12-21-video-loading-never-ends-before-play.md) (medium) |
| MT-06 | PARTIAL | [review reveal after Check](../bugs/BUG-2026-12-21-review-reveal-missing-after-check.md) (low) |
| MT-10 | PARTIAL | [keyboard focus after Check](../bugs/BUG-2026-12-21-keyboard-focus-lost-after-check.md) (medium) |

## Intake

Default scope, as the caller decided: test the plan's cases only. No one was asked; this was the default for an unattended run.

| Group | Conditions |
| --- | --- |
| Manual | MT-01 to MT-10, exploratory charter |
| Automated, UI-observable (not re-tested) | Plan "Out of scope" table: scoring and idempotent attempt id, progress written once, access refusals through the API, suspended member or deleted lesson, every `/studio` state |
| Automated, not UI-observable | Publication rules, video link classifier, resume rule, CSP host list, telemetry counts |
| Deferred | Real phones, self-hosted Supabase, uploads, email |

Prior evidence: `docs/testing/` held only the plan. No earlier session notes or bug reports exist.

I mapped each case to the ticket's check method. MT-02, MT-03, MT-04 and MT-06 touch behavior that a browser test also covers with a stubbed player. They stay manual here because the plan allocates the real player, the feedback tone and the sign-out round trip to a human. Nothing was found that contradicts a green automated result.

## How I drove

Installed Google Chrome with a fresh scratch profile per actor, controlled by Playwright over the DevTools protocol. Scripts and profiles live outside the tracked files. Viewport 390 × 844 unless a case says otherwise. After every significant action I read the page text and collected console messages, failed requests and 4xx/5xx responses, then checked the database with the adapter's queries (SELECT only). Signed-out Vietnamese came from the browser `Accept-Language`.

## Log

- Preflight: Supabase API and database answered. The web app answered 500 on `/sign-in`: `.env.example` holds empty keys. I filled `ANON_KEY` and `SERVICE_ROLE_KEY` from `npx supabase status -o env`, as `CONTRIBUTING.md` says; 200 after. Adapter fix noted below.
- ↪ A Chrome profile inside the repository made Turbopack panic (`next dev` 500). Moved profiles out of the repository; fine after a restart.
- MT-01 en: wordmark and May show; labels natural; wrong password for the member and for an unknown email give the same text "That email and password don't match. Try again." Vietnamese ("Email và mật khẩu chưa khớp. Bạn thử lại nhé.") reads naturally, accents intact, no raw key. `/sign-in` has no language control: the language follows the browser. Step 3 could not run as written. Screenshots [01](../screenshots/2026-12-21-mvp-learner/01_sign-in-default-language.png), [02](../screenshots/2026-12-21-mvp-learner/02_sign-in-vietnamese.png), [03](../screenshots/2026-12-21-mvp-learner/03_sign-in-wrong-password-en.png), [04](../screenshots/2026-12-21-mvp-learner/04_sign-in-wrong-password-vi.png). PASS.
- MT-02: Q4 for the member 0 progress. The video screen shows "Getting your video ready…" for 36 s with a ready player; a centre tap on the play button is swallowed by Onda's spinner; a tap elsewhere plays real video (YouTube, 377 s long). Then I set the video element's position four seconds before the end (the scrubber was not dragged) and the real `ended` event fired 6 s later; the first question showed with focus on its heading. Q3: one progress row for position 1. No console error, no CSP violation. [06](../screenshots/2026-12-21-mvp-learner/06_video-loading.png), [11](../screenshots/2026-12-21-mvp-learner/11_spinner-overlay-covers-player.png), [13](../screenshots/2026-12-21-mvp-learner/13_video-playing-loading-ended.png), [14](../screenshots/2026-12-21-mvp-learner/14_first-question-after-video-end.png). PARTIAL, bug filed.
- MT-03: wrong answer then Check: amber "Not quite" with that choice's explanation; Try again and Continue offered. Right answer: green "Correct". Response body carried only the chosen choice's explanation; page HTML and RSC payload before Check held no explanation, key or `isCorrect`. Q2: wrong (08:17:23) and right (08:17:25) are two rows. On the last quiz a wrong answer still offered Continue. Second video skipped with the manual action: Q3 has no row for position 3, and "Continue" after the last quiz went back to activity 3 with no summary. I then ended video 3 (same seek method); the lesson showed the summary after Continue on the last quiz. Q3 then held rows 1 to 4. [15](../screenshots/2026-12-21-mvp-learner/15_wrong-answer-feedback.png), [16](../screenshots/2026-12-21-mvp-learner/16_right-answer-feedback.png), [19](../screenshots/2026-12-21-mvp-learner/19_wrong-then-continue-offered.png), [20](../screenshots/2026-12-21-mvp-learner/20_continue-after-last-quiz-returns-to-skipped-video.png), [23](../screenshots/2026-12-21-mvp-learner/23_summary.png). PASS.
- MT-04: "Ask follow-up questions", Q3 empty at start. Video ended, question answered, signed out from the profile screen, signed in, opened from the list: URL `/lessons/94561cf0…/3`, "Activity 3 of 4", segments 1 and 2 done. Q3: positions 1 and 2 only. The list shows no overdue text. [28](../screenshots/2026-12-21-mvp-learner/28_resume-position.png). PASS.
- MT-05: from activity 3, bar to 4, bar to 1, Back twice, reload: no error, stayed in the lesson. `/summary` while incomplete redirected to activity 3. Q4 before and after: 8 attempts, 6 progress, unchanged. [30](../screenshots/2026-12-21-mvp-learner/30_mt05-after-back-reload.png), [31](../screenshots/2026-12-21-mvp-learner/31_mt05-summary-direct-while-incomplete.png). PASS.
- MT-06: the list names only attempted lessons. The question opens unanswered with the earlier answer behind "Show my earlier answer"; reveal shows the earlier result; replay leads to the lesson's video; Check wrote one new attempt (4 to 5 rows). After Check the reveal action is gone (twice reproduced). [32](../screenshots/2026-12-21-mvp-learner/32_review-list.png), [33](../screenshots/2026-12-21-mvp-learner/33_review-question-unanswered.png), [34](../screenshots/2026-12-21-mvp-learner/34_review-new-attempt-feedback.png), [35](../screenshots/2026-12-21-mvp-learner/35_review-earlier-answer-revealed.png), [36](../screenshots/2026-12-21-mvp-learner/36_review-after-check-no-reveal-second-repro.png). PARTIAL, bug filed.
- MT-07: switched to Vietnamese on `/language`; Q5 `locale = vi`. Lesson list, video, quiz and feedback, summary, review and profile are Vietnamese; seeded lesson content stays English; no raw key; no clipping at 390 px. After sign-out and sign-in the language held. [41](../screenshots/2026-12-21-mvp-learner/41_vi-quiz-feedback.png), [42](../screenshots/2026-12-21-mvp-learner/42_vi-summary.png), [43](../screenshots/2026-12-21-mvp-learner/43_vi-review.png), [44](../screenshots/2026-12-21-mvp-learner/44_vi-profile.png). PASS.
- MT-08: the draft is absent from the admin's list. The admin opened it: notice "Preview. Nothing you do here is saved."; wrong then right scored with explanations. Q4 admin 0 and 0 before and after; the member unchanged. Admin review: "Nothing to review yet." The member opening the draft link got the access-lost screen; the page HTML held neither the title nor any question or choice text. [48](../screenshots/2026-12-21-mvp-learner/48_admin-draft-preview-video.png), [49](../screenshots/2026-12-21-mvp-learner/49_admin-draft-wrong-feedback.png), [50](../screenshots/2026-12-21-mvp-learner/50_admin-draft-right-feedback.png), [51](../screenshots/2026-12-21-mvp-learner/51_admin-review.png), [52](../screenshots/2026-12-21-mvp-learner/52_member-opens-draft-link.png). PASS.
- MT-10: 320, 390 and 1200 px: no horizontal scroll (`scrollWidth` = `clientWidth`), no target under 44 × 44 px (progress segments, choices, links, buttons). Keyboard at 1200: choices, selection and focus are distinct (orange ring with dark outer ring vs violet fill and tick); Space selects; Enter on Check works. After Enter on Check focus drops to `BODY` and the first Tab skips Try again (3 of 3). question at [320](../screenshots/2026-12-21-mvp-learner/53_quiz-question-320px.png), [390](../screenshots/2026-12-21-mvp-learner/53_quiz-question-390px.png), [1200](../screenshots/2026-12-21-mvp-learner/53_quiz-question-1200px.png); feedback at [320](../screenshots/2026-12-21-mvp-learner/54_quiz-feedback-320px.png), [390](../screenshots/2026-12-21-mvp-learner/54_quiz-feedback-390px.png), [1200](../screenshots/2026-12-21-mvp-learner/54_quiz-feedback-1200px.png); [55](../screenshots/2026-12-21-mvp-learner/55_keyboard-focused-selected-choice-1200.png), [58](../screenshots/2026-12-21-mvp-learner/58_keyboard-focus-lost-after-check.png). PARTIAL, bug filed.
- Charter, on a fresh question (0 attempts): double click on Check sent one request and stored one row ([59](../screenshots/2026-12-21-mvp-learner/59_exploratory-double-click-check.png)). Offline before Check kept the choice and showed "Gửi lại"; no row while offline, one row after the retry ([60](../screenshots/2026-12-21-mvp-learner/60_exploratory-offline-check.png)). Two tabs on the same question, both Checked at once with different choices: two rows, each scored for its own choice ([61](../screenshots/2026-12-21-mvp-learner/61_exploratory-two-tabs-tab1.png), [62](../screenshots/2026-12-21-mvp-learner/62_exploratory-two-tabs-tab2.png)). No lost, duplicated or mis-scored attempt. PASS.
- MT-09 (last): sign-in opened the set-password screen; Q5 empty name. Short password with a valid name: "Choose a longer password and try again." Valid password with an empty name: "Enter a display name of 1 to 80 characters." Valid input landed on the lesson list; the profile shows "Người học thử" with accents; Q5 `display_name = Người học thử`. [63](../screenshots/2026-12-21-mvp-learner/63_first-run-set-password.png), [64](../screenshots/2026-12-21-mvp-learner/64_first-run-short-password-error.png), [65](../screenshots/2026-12-21-mvp-learner/65_first-run-empty-name-error.png), [66](../screenshots/2026-12-21-mvp-learner/66_first-run-success-lessons.png), [67](../screenshots/2026-12-21-mvp-learner/67_first-run-profile-with-name.png). PASS.

## Findings

| # | Verdict | Summary | Evidence | Filed as |
| --- | --- | --- | --- | --- |
| 1 | PARTIAL | Loading state lasts until play; spinner covers the play button's centre | screenshots 06, 11, 13; `elementFromPoint` | BUG-2026-12-21-video-loading-never-ends-before-play.md |
| 2 | PARTIAL | Review: no reveal of the earlier answer after Check | screenshots 34, 36; Q2 | BUG-2026-12-21-review-reveal-missing-after-check.md |
| 3 | PARTIAL | Focus drops to `BODY` after Check; Tab skips Try again | screenshot 58; `activeElement` log | BUG-2026-12-21-keyboard-focus-lost-after-check.md |

## Observations for human review

No verdict claimed.

- **Review order.** Review lists "Ask follow-up questions" before "Open and closed questions", the reverse of the lesson list and course order ([32](../screenshots/2026-12-21-mvp-learner/32_review-list.png)). Anchor: consistency with itself.
- **Skipped video traps the summary.** After the manual quiz action on a video, finishing the last quiz sends the learner back to that video with no explanation ([20](../screenshots/2026-12-21-mvp-learner/20_continue-after-last-quiz-returns-to-skipped-video.png)). It matches the feature page (a video completes only at its end) but a learner may read it as a loop. Anchor: user expectation.
- **Preview notice.** In an admin preview, the line "Nothing you do here is saved." sits above the notice "Your saved position, answers and results are visible to you only." ([48](../screenshots/2026-12-21-mvp-learner/48_admin-draft-preview-video.png)). Anchor: claims.
- **Progress bar.** The current and the completed segments share one teal; only the "Activity n of m" text tells them apart, and the segment links say only "Open activity n" ([28](../screenshots/2026-12-21-mvp-learner/28_resume-position.png)). Anchor: purpose, accessibility.
- **Action below the fold.** After Check at 390 × 844, Try again is partly and Continue fully below the fold; at 320 both are ([54, 320 px](../screenshots/2026-12-21-mvp-learner/54_quiz-feedback-320px.png)). `DESIGN.md` says the primary action follows the content, so this may be intended. Anchor: purpose.
- **First-run errors.** Errors show in a banner above the form, not beside the field; the password error does not state the minimum length. The error names its field in words and sets `aria-invalid` on the right input ([64](../screenshots/2026-12-21-mvp-learner/64_first-run-short-password-error.png)). Anchor: user expectation.
- **Vietnamese wording.** Natural overall. Candidates: "Làm quiz ngay →" mixes English "quiz" (maybe "Làm bài kiểm tra ngay"); "Kiểm tra" for Check can read as "test", maybe "Kiểm tra đáp án". Taste only.
- **Wrong choice label.** After a wrong answer the row says "Not quite" / "Chưa đúng" and the amber card says "Try another angle"; tone fits the brand voice.
- **Access-lost status.** The access-lost page for a draft answers HTTP 200 ([52](../screenshots/2026-12-21-mvp-learner/52_member-opens-draft-link.png)). No lesson content leaks.
- **Dev overlay.** The `N` badge covers the bottom-left corner in every screenshot. Dev only.

## Improvements

None (not an assessment session).

## Automated checks

None (not an assessment session).

## Open questions

- MT-01 step 3 says to switch language with a control on the sign-in screen. None exists: signed-out language follows the browser (ADR-0005 order). Should the plan drop step 3, or should the screen get a control?
- Should the review reveal exist after Check (workflow step 4) or only before (ticket E01-REQ-17.1)?
- Should the loading state end when the cued player is shown, or when the learner presses play?
- Should "Continue" after the last quiz tell the learner that an unfinished video blocks the summary?

## Automation candidates

| Scenario | Oracle | Level |
| --- | --- | --- |
| Real YouTube player on a phone viewport: tap the play button centre | Loading notice ends; `<video>` `currentTime` advances | e2e with the real player |
| Keyboard-only quiz: Space, Tab to Check, Enter | `activeElement` is not `BODY`; Tab order Try again then Continue | browser |
| Review question after Check | Reveal action present | browser |
| Double click on Check; offline Check then Retry; two tabs | Q2 row counts: 1, 1, 2 | integration or browser |
| Member opens a draft link | Response body holds no draft title or question text | browser |

## Coverage map

- **Visited:** `/sign-in`, `/set-password`, `/lessons`, lesson video and quiz screens, `/lessons/{id}/summary`, `/review`, `/review/{id}`, `/profile`, `/language`, access-lost, admin draft preview. Both languages. 320, 390 and 1200 px.
- **Seen, not exercised:** the `/studio` mocks (out of scope); playback error and Retry; "save failed" and "Retry saving" states; the third lesson's video; nickname save; Try again focus target after Enter.
- **Not reached:** real phones, a mobile user agent and touch events (the Chrome I drove is a desktop browser with a narrow viewport); screen reader output; Vimeo or uploaded video.

## Proposed next sessions

1. Verification: re-run the three bugs after fixes, with a mobile user agent and touch input (mode: verification).
2. Assessment: accessibility pass on the quiz with a screen reader, including live-region announcements after Check.
3. Exploratory: playback error and Retry saving with the network blocked at the YouTube host.
