---
title: "Session — Daily review by hand"
type: session-note
mode: verification
mission: "Run MT-01 to MT-07 and the exploratory charter of 2026-12-22-daily-review-plan.md on the daily review, in Vietnamese at phone size and in English on a wide screen"
app: Onda web
date: 2026-12-22
environment: local dev (`next dev` on port 3107, no worker, no model), seed state: fresh reset at the start
accounts_used: [member@example.test (member), first-run@example.test (member)]
timebox: 60 minutes
status: complete
---

# Session — Daily review by hand

Commit `66149a4`. Plan: [2026-12-22-daily-review-plan.md](2026-12-22-daily-review-plan.md). The plan's oracles: `docs/features/daily-review.md`, `docs/workflows/review-daily.md`, `docs/features/my-ocean.md`.

**How the browser was driven.** The built-in browser tools (`mcp__Claude_Browser__*`): navigate, read_page, find, click, key presses, `resize_window`, and `javascript_tool` for inspection only. Videos were finished by seeking the page's YouTube element to two seconds before its end, because the "manual action" on a video screen is only a link to the next quiz and records no progress. No Playwright script was needed. Screenshots are JPEG files saved from the browser tool into `../screenshots/2026-12-22-daily-review/`.

**S1 runs** (the only database write):

1. 17:26 (+07), after MT-01: `update public.review_items set due_at = now() - interval '1 minute';` → `UPDATE 7`. All seven rows were Learner A's.
2. 17:31, after Learner B finished "Ask follow-up questions": the same statement → `UPDATE 13`. The statement has no filter, so it also moved Learner A's six rated and unrated items. Learner A was not used again.

Accounts: Learner A `member@example.test`, Vietnamese, 390 × 844. Learner B `first-run@example.test`, English (installation default, no saved language), 1280 × 800.

## Log

- Reset the database, started the app. Preflight (API health, seeded lesson row, `/sign-in`) all passed.
- **MT-01.** Signed in as A (home greeted "Lan Nguyen", bottom bar shows "Trang chủ / Bài học / Ôn tập / Tôi"). `/language` → Tiếng Việt. The home text then read in Vietnamese. Finished "Open and closed questions": answered both quizzes right, finished both videos. The summary redirected back to step 1 until both videos had really ended, so lesson completion needs real playback. Q1 after the lesson: 7 rows (3 questions, 4 flashcards), every `due_at` `2026-12-23 00:00:00+00`, `last_rated_at` empty. Home: "Hôm nay bạn học tốt lắm.", the reef, "Học tiếp", no review card. [home](../screenshots/2026-12-22-daily-review/session-01-home-after-lesson.jpg). `/review`: "Hôm nay chưa có gì để ôn." / "Chọn một bài học để học tiếp nhé.", the older list of the lesson's three questions, and "Xem các bài học" with no count anywhere. [review](../screenshots/2026-12-22-daily-review/session-02-review-empty-phone-vi.jpg). Open point: with `getBoundingClientRect` the link spans y 720–764 and the bottom bar starts at y 786. `elementFromPoint` at the link's centre returns the link. The page does not scroll (`scrollHeight` 844). The action is fully visible and tappable. MT-01: PASS.
- **S1 run 1.** Q1 shows all seven rows due one minute ago.
- **MT-02.** Home now shows a card "Ôn nhanh vài câu" / "Nhớ lại một vài điều bạn đã học." / "Bắt đầu ôn", below the "Học tiếp" card, which stays the only primary-colour action. [home](../screenshots/2026-12-22-daily-review/session-03-home-invitation-phone-vi.jpg). The Review tab shows the same card on top, then the older list. [review](../screenshots/2026-12-22-daily-review/session-04-review-invitation-phone-vi.jpg). No number, no word about missed days. "Bắt đầu ôn" is a 44 px-high text link at 14 px. MT-02: PASS. Observation 1.
- **MT-03.** Started the session at `/review/daily`. Item 1, a flashcard: the front alone and one action "Xem đáp án" [front](../screenshots/2026-12-22-daily-review/session-05-flashcard-front-phone-vi.jpg). After the turn: "ĐÁP ÁN" with the back text, "Bạn nhớ được đến đâu?" and four ratings "Chưa nhớ / Khó / Vừa / Dễ" in a 2 × 2 grid, no clipped word [back](../screenshots/2026-12-22-daily-review/session-06-flashcard-back-ratings-phone-vi.jpg). Rated "Vừa". Item 2, a question: picked the wrong choice A and pressed "Kiểm tra". Feedback "Chưa đúng" on the choice, "Thử một góc khác nhé" with an explanation, the actions "Tiếp" and "↺ Xem lại video". No rating was asked [wrong](../screenshots/2026-12-22-daily-review/session-07-question-wrong-feedback-phone-vi.jpg). Q2 right after Check: a row `again`, `has_attempt` true, `ends_review` false, and a wrong attempt in Q3 of the verification queries. Item 3, a question: picked the right choice. Feedback "Đúng rồi!", then "Bạn thấy câu này thế nào?" with "Khó / Vừa / Dễ" in one row; "Chưa nhớ" absent [correct](../screenshots/2026-12-22-daily-review/session-10-question-correct-three-ratings-phone-vi.jpg). Rated "Dễ". The session ended after three items, with no count shown at any step. Q2 (newest first): `easy` attempt true ends_review true; `again` attempt true false; `good` attempt false false. Q1: the `again` question due `2026-12-23`, the `good` flashcard `2026-12-25`, the `easy` question `2027-01-01`, four items not rated still due. Lesson text is English and controls are Vietnamese; the pairing reads fine on screen (Observation 2). MT-03: PASS, with Observation 3 on the layout of four ratings.
- **MT-05** (in A's session, between items 2 and 3). The link "↺ Xem lại video" opens `/lessons/<id>/1`, titled "Open and closed questions", the video before the quiz that holds that question (the quiz of step 2) [landing](../screenshots/2026-12-22-daily-review/session-08-video-landing-from-review-phone-vi.jpg). The screen has no way back to the review: its actions are "Làm quiz →" (to the lesson's quiz) and "Bài học" (to the list). Browser back returned to `/review/daily` and showed the next unrated question, not the one just answered [back](../screenshots/2026-12-22-daily-review/session-09-back-to-review-next-item-phone-vi.jpg). Rating count 2 before and after the detour. MT-05: PASS. Observation 4.
- **MT-04.** The closing screen: "Ôn xong rồi", "Bạn làm tốt lắm. Tạm thế là đủ.", "Sao ôn tập +1", and "Xem các bài học" [end](../screenshots/2026-12-22-daily-review/session-11-session-end-star-phone-vi.jpg). My Ocean: 5 stars (was 4: daily 1 + lesson 3), 1 learning day [ocean](../screenshots/2026-12-22-daily-review/session-12-ocean-after-review-phone-vi.jpg). Home: no review card. Review: "Hôm nay chưa có gì để ôn.", though four items are still due (cap reached) [review](../screenshots/2026-12-22-daily-review/session-13-review-after-done-phone-vi.jpg). `/review/daily` opened directly redirects to `/review`. Q2: exactly one row with `ends_review` true. MT-04: PASS.
- Signed A out from `/profile` ("Đăng xuất"). Viewport 1280 × 800. Signed in as B, which landed on `/set-password`.
- ↪ First run: the seeded password was rejected with the field message "Use at least 8 characters." The password has 17 characters. The Auth log shows `422 same_password: New password should be different from the old password`. I set a different local test password to pass first run (name "Bao"). Observation 5; first run is not in this plan.
- B finished "Ask follow-up questions" (the seed title; the plan says "Follow-up questions"): videos by seeking, quizzes answered. Q1 for B: 6 rows (3 questions, 3 flashcards), due `2026-12-23`. **S1 run 2.**
- **MT-06.** Home: "A quick review" card, reef on the left and the cards on the right [home](../screenshots/2026-12-22-daily-review/session-14-home-invitation-wide-en.jpg). Started the review: the session sits in a 640 px column (`main` width 640, `scrollWidth` = `clientWidth` = 1280). Item 1 a question, answered right, rated "Good". Left with the "Lessons" link at the top. Q2: one row, `good`, `ends_review` false. Home still offers "A quick review", stars 4 [home](../screenshots/2026-12-22-daily-review/session-18-home-after-leaving-midway-wide-en.jpg). Review tab still offers it. Started again: the first item was the flashcard, the rated question did not return. Rated the flashcard "Hard", then answered the last question right and rated "Good". Closing screen "Review done" / "Nicely done. That's it for now." / "Review star +1" [end](../screenshots/2026-12-22-daily-review/session-20-session-end-star-wide-en.jpg). Q2 after: three rows, only the last `ends_review` true; Q1: rated items due `2026-12-24` (hard flashcard) and `2026-12-25` (good questions). My Ocean: 5 stars (4 + 1 once). Back button from the closing screen went to `/review`, "Nothing to review today." MT-06: PASS.
- **MT-07**, during MT-06 with the keyboard only. Tab order on a question: the page title "Lessons" link, choice A, B, C, "Check", then after Check the feedback box, "Hard", "Good", "Easy". Space selects a choice. Focus mark is a dark outline with an orange ring, visible on each control. After Enter on "Check", `document.activeElement` is the feedback box with a visible ring [after Check](../screenshots/2026-12-22-daily-review/session-15-keyboard-focus-after-check-wide-en.jpg), and the next Tab lands on "Hard" [rating focus](../screenshots/2026-12-22-daily-review/session-16-keyboard-focus-on-rating-wide-en.jpg). After "Show answer" with Enter, focus lands on the answer box with a ring, the next Tab on "Again" [flashcard](../screenshots/2026-12-22-daily-review/session-17-flashcard-back-focus-wide-en.jpg). After a mid-session rating, focus lands on the next item's heading with a ring [heading](../screenshots/2026-12-22-daily-review/session-19-keyboard-focus-after-rating-wide-en.jpg). After the last rating, `document.activeElement` is `BODY`: the closing screen shows no focused element. Reproduced 1 of 1; the three-item daily cap and the one-run-per-account rule leave no second end-of-session run. MT-07: PARTIAL, [bug](../bugs/BUG-2026-12-22-focus-lost-after-last-review-rating.md).
- **Exploratory charter** (rapid actions). On a rating button, three Enter presses within one key command stored one `review_ratings` row (Q2) and showed the next item once, the extra presses did nothing since focus was on the new item's heading. Browser back after a video detour (A) and from the closing screen (B) never showed a rated item again. Total rows across both accounts after the session: 6, equal to the 3 + 3 items rated. No double rating found. Not covered: reload in the middle of an item, a double tap on a pointer-driven rating, two tabs (see coverage).

Item kinds met. A: flashcard, question (wrong), question (right). B: question (right), flashcard, question (right). Both kinds were met by both accounts, so no kind is NOT RUN.

## Findings

| # | Verdict | Summary | Evidence | Filed as |
| --- | --- | --- | --- | --- |
| MT-01 | PASS | Nothing offered after a lesson; empty Review screen; "Xem các bài học" fully visible and tappable at 390 × 844 | Q1 7 rows due next day; rect and hit test; screenshots 01, 02 | — |
| MT-02 | PASS | Invitation on home and Review, no number, short Vietnamese | screenshots 03, 04 | — |
| MT-03 | PASS | Question, wrong feedback, three ratings, flashcard faces and four ratings behave per the rules | Q2, Q1; screenshots 05–07, 10 | — |
| MT-04 | PASS | Closing screen with the star, My Ocean 4 → 5 stars, invitation gone | Q2 one `ends_review`; screenshots 11–13 | — |
| MT-05 | PASS | The video link opens the video before the question's quiz; browser back returns to the review without the rated item | Q2 unchanged; screenshots 08, 09 | — (Observation 4) |
| MT-06 | PASS | Leaving midway keeps the rating and gives no star; second visit shows only unrated items; one star at the end; reading column, no sideways scroll | Q2 1 row then 3 rows; screenshots 14, 18, 20 | — |
| MT-07 | PARTIAL | Focus is right after Check, after turning a card and after a mid-session rating; it drops to `BODY` after the last rating | `activeElement` logs; screenshots 15–17, 19, 20 | [BUG-2026-12-22-focus-lost-after-last-review-rating.md](../bugs/BUG-2026-12-22-focus-lost-after-last-review-rating.md) |
| Charter | PASS | No double rating, no rated item shown again | Q2 count 6 | — |

The bug of 2026-12-21 (focus lost after Check) did not reproduce on the review's question screen.

## Observations for human review

1. **Weak start action.** "Bắt đầu ôn" / "Start review" is a small text link inside the card, while the heading above it is larger. A learner may read the card as information. The link is 44 px high, so touch is fine. Anchor: the card should look like something to press.
2. **Language mix.** In Vietnamese, the lesson text (questions, choices, flashcards, explanations) is English and the controls are Vietnamese. It reads acceptably on a phone, but a Vietnamese-only learner sees "Which one is an open question?" under "Ôn tập".
3. **Four ratings in a grid.** The flashcard's four ratings sit in a 2 × 2 grid at 390 px, while the question's three ratings sit in one row. No word is clipped. The plan expected one row; the oracle does not say. The order reads "Chưa nhớ, Khó / Vừa, Dễ", which is correct left to right, top to bottom.
4. **No way back from the video.** The video screen reached from the review offers "Làm quiz →" and "Bài học" but no link back to the review. Only the browser's back button returns. After "Làm quiz →" the learner leaves the review path.
5. **Wrong message at first run.** A first-run password equal to the current one gives "Use at least 8 characters." The cause is Auth's `same_password`. This is outside the plan; it also means the local first-run account cannot take the documented local password.
6. **Two words for "next".** In Vietnamese the review's wrong-answer action is "Tiếp"; the lesson quiz uses "Tiếp tục".
7. **Home order.** The review card sits under "Học tiếp" and pushes the courses row down. At 390 × 844 the whole card still shows without scrolling.

## Improvements

Not an assessment session. None.

## Automated checks

Not an assessment session. None.

## Open questions

- Should the last rating move focus somewhere (the closing screen's heading or its action), as the other states do?
- Should the review's video screen offer a way back to the session?
- Should "Tiếp" in the review match "Tiếp tục" in lessons?

## Automation candidates

- **Focus after the last rating.** Scenario: keyboard-only review, rate the last item. Oracle: `document.activeElement` is inside the closing screen, not `BODY`. Level: browser (extend `daily-review.spec.ts`, English phone viewport is enough).
- **Leaving midway.** Scenario: rate one item, leave, return. Oracle: one `review_ratings` row, `ends_review` false, no star, the rated item absent on return. Level: integration (`review-records`) probably covers it; a browser check of the home invitation is the missing piece.
- **Triple activation of a rating.** Scenario: press Enter three times on one rating. Oracle: one row. Level: integration with a repeated rating id (exists in `review-records` per the plan) plus a browser double-click.

## Coverage map

- **Visited:** `/`, `/review`, `/review/daily`, `/ocean`, `/language`, `/profile`, `/set-password`, `/sign-in`, the lesson video and quiz screens, in Vietnamese at 390 × 844 and English at 1280 × 800.
- **Seen, not exercised:** the "Chưa nhớ" rating on a question (absent by design, checked); "Again" on a flashcard (present, not pressed); the failure states ("server cannot score or save").
- **Not reached:** reload in the middle of an item; two tabs on one session; an account with a removed lesson; the English copy at 390 px; Vietnamese at 1280 px; a real phone, touch gestures and a screen reader; a day boundary (the next local day); a learner with fewer than three items due; Mây (not needed, no worker).
- **Environment notes:** The Next.js dev badge overlaps the bottom-left of the phone screens and is not part of the product.

## Proposed next sessions

1. Assessment of the Review screens at 360 × 640 and with a screen reader (rated by a person with a real phone).
2. Exploratory session on reload, two tabs and the back button inside one session, with a second S1 run per account.
3. Verification session of the first-run password message once someone decides what it should say.
