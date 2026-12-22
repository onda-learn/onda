---
title: "The tidy-up writes a removed memory again, 40 minutes after \"remove all\""
type: bug-report
severity: high
status: fixed
created: 2026-12-23
found_in: "2026-12-23-may-memory-session.md"
commit: 0c06eb7
---

# The tidy-up writes a removed memory again, 40 minutes after "remove all"

## What happens

The learner removes every memory and is told "Xóa rồi không lấy lại được" (it cannot be undone). The learner does not repeat the fact. Thirty minutes after the last run the tidy-up adds the same memory as a new row, and writes the fact into the journal.

## Expected

`docs/features/companion.md`: "One control removes everything after one confirmation, which cannot be undone." "Mây no longer uses what it forgot." `manage-may-memory.md`: "Mây can learn the same thing again when the learner says it again." The learner did not say it again.

## Steps

1. Sign in as `member@example.test`, Vietnamese, 390 × 844. Open Mây from the home page.
2. Type: "Mình là kế toán trưởng ở một công ty xây dựng, và muốn nói chuyện với sếp tự tin hơn." Q6: one memory.
3. Profile, "What Mây remembers": "Xóa tất cả", confirm (00:29 local). Q6: every row `is_deleted = true`.
4. Do not mention work again. The next messages only ask about stars, thank Mây and ask about the streak.
5. Wait for the member's `tidy-up` job (Q9): `start_after` is 30 minutes after the last run, here 01:11:06. It started at 01:11:07 and completed at 01:11:15.
6. Read Q6 and Q7.

## Observed

- Q6 after the job: a new live row, 18:11:15 UTC: "Là kế toán trưởng ở một công ty xây dựng và muốn nói chuyện với sếp tự tin hơn. Đang học bài Open and closed questions để hỏi đúng ý sếp." The two removed rows stay `is_deleted = true`.
- Q7: a journal entry that says "Lan kể làm kế toán trưởng ở một công ty xây dựng và muốn nói chuyện với sếp tự tin hơn."
- The profile section would show the fact again as a normal memory. Reproduced 1 of 1.

## Evidence

- Q6 and Q7 results above (UTC times). Q9: job `completed`, `retry_count` 0.
- ![Remove-all confirmation](../screenshots/2026-12-23-may-memory/session-16-remove-all-confirm-vi.jpg)
- ![Empty list after it](../screenshots/2026-12-23-may-memory/session-15-remove-all-empty-state-vi.jpg)

## Root-cause hypothesis

The tidy-up reads every message since its last pass, including the learner's message from before the removal, and "adds" the fact as new. Nothing records that the learner removed it. The same cause may explain the second sentence of the new row: the learner never said they study that lesson to ask the boss better questions; Mây said so.

## Suggested regression check

Integration with a scripted model and an injected clock: write a memory from a message, remove all, run the tidy-up over that same message. Expect no live memory and no journal line that restates it. A design decision comes first: a removal might record a cut-off point, and messages before it would not be read for memories and journal.
