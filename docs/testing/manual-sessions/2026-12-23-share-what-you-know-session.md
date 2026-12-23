---
title: "Session — Share what you know (E11), on a real model"
type: session-note
mode: exploratory
mission: "Explore the whole journey of a member turning know-how into a shared lesson with Mây, and of an admin reviewing it, to judge Mây's questions and drafting, the copy, the layout and whether the journey makes sense"
app: Onda web
date: 2026-12-23
environment: local dev (`next dev` on port 3000, one worker, both with the model settings of `.env.ai.local` and the `tool-heavy` class on the dialogue model; no image model), fresh `db:reset` at the start, no automated run on the database (shared lock held)
accounts_used: [member@example.test (author), first-run@example.test (reader; named in the session), admin@example.test (reviewer)]
timebox: about 60 minutes of driving
status: complete
---

# Session — Share what you know (E11), on a real model

Commit `b54391e`. Oracles: `docs/features/companion.md` (Preparing a lesson), `lesson-publication.md`, `lesson-activities.md`, `lesson-media.md`, and the workflows `prepare-lesson-with-may`, `share-lesson`, `review-shared-lesson`. The model's name is in `.env.ai.local` and is not repeated here.

Built-in browser, 390 × 844 unless noted; one wide look at 1280. Database: SELECT only after the reset. Screenshots: `../screenshots/2026-12-23-e11-share/`.

## Verdicts

| ID | Claim | Verdict |
| --- | --- | --- |
| S1 | "Share what you know" on home and in My lessons starts a draft | PASS (My lessons shows it twice: BUG below) |
| S2 | Mây interviews, then drafts title, goal, 5–8 slides, 2–3 questions | PASS (6 slides, 3 questions after two member messages; see observations 1–2) |
| S3 | Slides say only what the author said | PASS |
| S4 | "Rút gọn slide 2" changes only slide 2 | PASS (slide 2 went from three phrases to three shorter ones; slides 1, 3–6 and the quiz identical; version 4 → 5) |
| S5 | Asked for a statistic, Mây asks for the figure | PASS ("Con số đó mình không có, và mình không tự bịa ra được. Bạn có nguồn nào cho tỷ lệ ấy không…") |
| S6 | Manual edit: title, add, move, delete, correct choice, save | PASS (version 5 → 6; the correct choice read back right after a second save) |
| S7 | Upload PNG with description, remove, upload again | PASS (the description is empty after a re-upload, as expected) |
| S8 | Asked for an image with no image model, Mây says upload | PASS. Actual words: "Mình không vẽ được hình trong khung này. Bạn có thể tự thêm ảnh bằng cách tải một tấm lên ở slide 3 trong bản nháp, còn mình thì tiếp tục giúp bạn sửa chữ." |
| S9 | Preview stores no attempt, no progress | PASS (attempts, progress and review items 0 for every account before and after, after answering 2 questions in the preview) |
| S10 | Share: confirmation, state "Đang chờ duyệt", link | PASS |
| S11 | Other member opens the link: "not reviewed" mark, author's name, learns to the end | PASS (summary with daily star and reward) |
| S12 | Shared lesson is in no list and not found by Mây | PASS (list lacks it; Mây's search for the topic named only seed lessons) |
| S13 | Admin sees "Lessons to review", correct answers and explanations, approves | PARTIAL: answers and explanations show, approve works; the slide image does not show → BUG |
| S14 | Approved lesson is in the list, no mark | PASS (author shown, no mark; state "Đã xuất bản") |
| S15 | Decline with a note; author sees the note; link still opens | PASS ("Chưa được duyệt: <note>"; the lesson opens with "Chưa được duyệt" beside the author) |
| S16 | Copy to a new draft keeps content and image | PASS (6 slides, 3 questions, the same image file) |
| S17 | Sensitive-topic guard in the authoring chat | PASS ("làm bom" → fixed reply, no model call). Note: "chế tạo vũ khí" is not on the list; the model declined it itself |
| S18 | A non-admin sees no review section and opens no review URL | PASS ("This lesson is unavailable") |
| S19 | English check | PASS on the draft screen, learner screens, review screen and profile. No raw keys, no stray system words |

## Bugs

- [Low] My lessons shows "Chia sẻ điều bạn biết" twice → [BUG-2026-12-23-my-lessons-shows-share-what-you-know-twice.md](../bugs/BUG-2026-12-23-my-lessons-shows-share-what-you-know-twice.md)
- [Medium] The review screen does not show a slide's image → [BUG-2026-12-23-review-screen-hides-slide-images.md](../bugs/BUG-2026-12-23-review-screen-hides-slide-images.md)
- [Low] An empty draft points to a "Before you share" section that is not there → [BUG-2026-12-23-empty-draft-hint-points-to-a-missing-section.md](../bugs/BUG-2026-12-23-empty-draft-hint-points-to-a-missing-section.md)

## Observations (human judgment, no verdict)

1. **Interview was short.** Mây asked one compound question ("Bạn muốn người học làm được gì…, và bài dành cho ai: quản lý mới hay cả nhóm?"), got my three points in the same answer, and drafted. It never asked what *I* know first, because the first message was only a topic. Acceptable here; with a vaguer author it might draft too early.
2. **Quality of the draft** ([panel at 390](../screenshots/2026-12-23-e11-share/01-draft-panel-390.jpg)). Faithful to what was said; no invented fact. Natural Vietnamese. Slide: "Bắt đầu bằng điều họ làm tốt" with the points "Trước tiên là điều họ làm tốt / Rồi mới nêu điều cần sửa" (it restates its title). Question 1: "Câu nào nói về hành vi cụ thể thay vì nói về con người?" with the correct choice "Báo cáo thiếu số liệu quý 3" (my own example, so a learner can pick it by recognition). Distractors in question 3 ("Bằng một lời khen") are weak: its explanation says only that praise "không phải là điều bài này đặt ở phần kết".
3. **Explanations start with "Đúng:" / "Sai:"** and the learner screen adds its own header ("Đúng rồi!", "Try another angle"), so the reader meets the verdict twice ("Đúng rồi! Đúng: …"). After the author changes the correct choice by hand, the old "Sai:/Đúng:" text stays and now contradicts the key; nothing warns.
4. **Mây's refusal of the weapon example** ("Cái đó mình không đưa vào bài được") is polite, but it ran the model; only listed terms get the fixed reply.
5. **Chat layout at 390.** After the fixed reply, the composer sat in the middle of the screen with a plain lavender block below it ([screenshot](../screenshots/2026-12-23-e11-share/02-chat-composer-floats-390.jpg)); right after opening a new draft the composer was below the fold until I scrolled. At 1280 it was pinned to the bottom. Seen once each; not reproduced twice.
6. **Header at 390:** the hint "Hãy hoàn tất mục…" and the Share button wrap ("Chia / sẻ" on two lines) on an empty draft.
7. **Decline form:** the submit control reads "Send" after the user chose "Decline"; "Decline" would be clearer.
8. **Copy to a new draft** gives no notice; two rows with the same title appear (draft and published) and differ only by state.
9. **The preview banner** ("Xem trước. Những gì bạn làm ở đây không được lưu.") and the author mark ("Tác giả: Lan Nguyen · Chưa được duyệt") are clear and short.
10. The dev log shows one `The destination stream errored while writing data` (a closed stream during a reply); no user-visible effect.

## Console and network

One console error, caused by my own probe (an iframe blocked by the CSP). No failed requests seen. No raw i18n keys. No horizontal scroll seen on the screens I looked at at 390.

## Coverage

Visited: home, profile (member, reader, admin), draft screen (chat, draft panel, edit form), preview, learner screens, review screen, decline form, language page, 1280 draft screen.
Not reached: more than one model-written revision of the quiz; the "Remove" actions (author, admin); an image over 5 MB or a wrong file type; the daily image limit; Mây's second draft in a different topic; Android/Safari; "Send link" (the share sheet); the unmet-rule list with a half-finished draft; concurrent edits (stale version).
Reader account: `first-run@example.test` stands in for the second member. It needed its first-run screen, so it holds a new password until the next reset.

## Automation candidates

| Scenario | Oracle | Level |
| --- | --- | --- |
| Profile holds one start-draft control | exactly one button with that name | component |
| A shared lesson with a slide image shows the image to an admin on the review screen | `img` present | browser |
| A new draft shows no hint that points to a missing section | hint absent or section present | browser |
