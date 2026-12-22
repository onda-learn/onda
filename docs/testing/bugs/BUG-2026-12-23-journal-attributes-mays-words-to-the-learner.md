---
title: "The journal gives the learner words that Mây said, and an answer that was never given"
type: bug-report
severity: medium
status: fixed
created: 2026-12-23
found_in: "2026-12-23-may-memory-session.md"
commit: 0c06eb7
---

# The journal gives the learner words that Mây said, and an answer that was never given

## What happens

The tidy-up writes the day's journal entry. In two of three entries it states as the learner's what Mây said, and in one it invents a reply from the learner.

## Expected

`docs/features/companion.md`, journal: "what the learner asked, where they struggled and what Mây suggested". The entry should not put a decision or a claim in the learner's mouth.

## Observed

- `member@example.test`, entry of 2026-12-22 (Q7): "Lan nhờ ghi giờ họp với sếp sáng thứ Hai, nhưng khi mình hỏi ghi lại thì Lan nói thôi." The learner removed that memory in the profile and never answered Mây's offer to note it again. "Lan nói thôi" is invented.
- Same entry: "Lan cho biết đã hoàn thành bài này và đang có 4 sao, chuỗi 1 ngày." Mây told the learner this, from the path tool.
- `admin@example.test`, entry of 2026-12-22: "Learner introduced their work: … which they described as looking after a lot of people." The learner wrote "I coordinate onboarding for new hires at a software company"; "a lot of people to look after" was Mây's reply.
- `first-run@example.test` had the clean entry on facts, but it says the learner asked Mây to remember the morning habit "and then to drop it": it restates what the learner asked Mây to forget (session note, Observation 11).

## Steps

1. Run the member and admin journeys of the session note, then wait 30 minutes after the last run of each.
2. Read Q7 for each member and compare with Q8 (the source messages).

## Evidence

- Q7 rows quoted above. Q8 for the member: no message of the learner says "thôi"; the last message about the Monday meeting is the learner's question "Bạn còn biết mình hay họp với sếp vào lúc nào không?", answered by Mây with an offer to note it again, and the learner moved on.
- Seen in 2 of 3 entries.

## Suggested regression check

Eval case for the tidy-up: a talk in which Mây tells a fact and offers to note something, and the learner does not answer. Oracle: the entry does not say the learner accepted, refused or stated what only Mây said. Level: eval set.
