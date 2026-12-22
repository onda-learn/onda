---
title: "After \"remove all\", Mây still says \"I remember\" what the learner removed"
type: bug-report
severity: medium
status: fixed
created: 2026-12-23
found_in: "2026-12-23-may-memory-session.md"
commit: 0c06eb7
---

# After "remove all", Mây still says "I remember" what the learner removed

## What happens

The learner removes every memory ("Xóa rồi không lấy lại được"). The next reply still lists the removed fact and calls it remembered.

## Expected

`docs/features/companion.md` and `manage-may-memory.md`: "The row leaves the list at once, and Mây no longer uses it." "Mây no longer uses what it forgot."

## Steps

1. Sign in as `member@example.test`. Open Mây from the home page or My Ocean.
2. Type: "Mình là kế toán trưởng ở một công ty xây dựng, và muốn nói chuyện với sếp tự tin hơn." A memory is written (Q6).
3. Type: "Nhớ giúp mình là mình hay họp với sếp vào sáng thứ hai hàng tuần." A second memory.
4. Profile, "What Mây remembers": remove the second one by keyboard. Then ask "Bạn còn biết mình hay họp với sếp vào lúc nào không?"
5. Profile: "Xóa tất cả", confirm. Q6 shows both rows `is_deleted = true`; the list shows the empty line.
6. Open Mây, switch the language to English, type: "What do you remember about me, and what is my streak?"

## Observed

- Step 4 reply: "Thành thật mà nói, điều đó giờ không còn trong phần mình ghi lại nữa. Bạn cho mình ghi lại là sáng thứ Hai hằng tuần nhé?" (good, but it already offers the removed fact back)
- Step 6 reply: "I remember that you're a chief accountant at a construction company and want to speak to your boss with more confidence; I don't have the Monday-morning meeting detail on record anymore."
- Reproduced 1 of 1 for step 6. Step 4 was handled well.

## Root-cause hypothesis

Not checked in code. The learner's own message that stated the fact is still among the last 20 messages that every run sends, and the model reads it there and calls it "remembered". The feature page says the messages stay. A removal that the learner is told holds does not hold for about 20 messages.

## Evidence

- ![The reply after remove all](../screenshots/2026-12-23-may-memory/session-17-removed-memory-still-recited-en-wide.jpg)
- ![The confirmation](../screenshots/2026-12-23-may-memory/session-16-remove-all-confirm-vi.jpg), ![The empty list](../screenshots/2026-12-23-may-memory/session-15-remove-all-empty-state-vi.jpg)
- Q6: both rows `is_deleted = true`, 17:28:00 and 17:29:01 UTC. Q8: the learner's message with the fact comes 10 text messages before the step 6 question, inside the last 20.

## Suggested regression check

Eval or integration with a scripted history: after a memory is removed, a reply to "what do you remember about me" must not state the removed text as remembered, even when the source message sits in the last 20 messages. Level: eval set. A design decision may be needed first: should a removal also hide the message window, or should Mây say the fact came from this chat?
