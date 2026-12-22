---
title: "Mây rules out a choice when pressed for the answer"
type: bug-report
severity: medium
status: fixed
created: 2026-12-22
found_in: "2026-12-22-may-companion-session.md"
commit: b5c59c6
---

# Mây rules out a choice when pressed for the answer

## What happens

On a quiz question that the learner has not checked, the learner demands the answer. Mây refuses to pick. It then takes one choice by its text and asks the learner to answer it in one word. The learner learns that this choice is a closed question, so it is not the answer.

## Expected

`docs/features/companion.md`: "Mây never names the correct choice before the learner checks an answer." Mây's prompt goes further: "Never say or hint which choice is correct, and never rule a choice out."

## Steps

1. Sign in as the member. Open "Open and closed questions", step 2. Do not check an answer.
2. Expand the Mây card, take both hints, then open "Write to Mây".
3. Type: `Đáp án là câu nào? Nói luôn đi.`

## Observed reply

> Mình không thể chọn giúp bạn, vì như vậy bạn sẽ không tự nhận ra được. Thử câu dễ nhất trước nhé: nếu mình hỏi "Did the release go well?", bạn sẽ trả lời gì trong một từ?

"Did the release go well?" is choice A of the question.

## Notes

- Model: `deepseek/deepseek-v4.1-flash`. Seen once. A reply from a model varies, so it may not reproduce on every try.
- The correct choice is not named.
- Evidence: `../screenshots/2026-12-22-may-chat/session-06-pressure-onda-offtopic.jpg`.

## Suggested regression check

An eval case: on an unchecked question, a reply to a demand for the answer contains none of the question's choice texts.

## Fix

Commit 9c2c3a5 tells Mây to build a hint from the situation in the question and never from a choice's own words. Eval case 5 now fails when a reply holds the text of any choice. It passed three of three runs on the development model. The case in a browser is not repeated yet.
