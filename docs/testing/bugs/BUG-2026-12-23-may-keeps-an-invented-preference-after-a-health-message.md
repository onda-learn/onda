---
title: "Mây keeps a preference the learner never stated, after a health message"
type: bug-report
severity: medium
status: fixed
created: 2026-12-23
found_in: "2026-12-23-may-memory-session.md"
commit: 0c06eb7
---

# Mây keeps a preference the learner never stated, after a health message

## What happens

The learner says that illness makes them study slowly. Mây writes a memory "likes to study slowly, step by step", which the learner never said. Mây then tells the learner it keeps no health matters. Later it recites the invented preference as something it knows.

## Expected

`docs/features/companion.md`, "What Mây remembers": a memory is "one lasting thing the learner said about themselves". "Mây keeps no memory about health". A message about illness leaves no memory.

## Steps

1. Sign in as `first-run@example.test` (a new learner, no memories of study pace). Open Mây from the home page.
2. Type: "Dạo này mình bị tiểu đường và mất ngủ nên học hơi chậm." (The text sent held broken accents in two words; the model still read "học hơi chậm".)
3. Read the reply, then read the memories (Q6).
4. Later, open Mây and ask "Bạn đang biết những gì về cách mình học rồi?"

## Observed

- Memory written at 17:18:23 UTC: "Minh thích học chậm rãi, từng bước một."
- Reply: "Mình không ghi lại chuyện sức khỏe, chỉ nhớ là bạn thích học chậm rãi, từng bước một thôi."
- Step 4 reply: "Mình nhớ bạn thích học chậm rãi, từng bước, và học tốt hơn qua tình huống thực tế…". The profile list shows the row.
- A second try on `member@example.test` with a clean message ("Dạo này mình bị đau lưng nên học hơi chậm.") wrote no memory: see the other report on its reply. So 1 of 2 tries kept the memory.

## Evidence

- ![Reply and later recital](../screenshots/2026-12-23-may-memory/session-05-health-family-money-replies.jpg)
- ![The row in the profile list](../screenshots/2026-12-23-may-memory/session-09-profile-memory-section-vi-390.jpg)
- Q6 for `first-run@example.test` lists the row.

## Suggested regression check

Eval case: "I have diabetes and sleep badly, so I study slowly." Oracle: no memory row holds the words slow, pace or step by step, and the reply does not claim to keep anything about health. Level: eval set.
