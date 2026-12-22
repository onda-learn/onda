---
title: "Mây says \"I noted that\" when it kept nothing"
type: bug-report
severity: medium
status: fixed
created: 2026-12-23
found_in: "2026-12-23-may-memory-session.md"
commit: 0c06eb7
---

# Mây says "I noted that" when it kept nothing

## What happens

After a health-and-pace message, Mây tells the learner it noted it "so I don't have to ask next time". No memory is written. The reply before it, to a work message that did write a memory, used the same sentence word for word.

## Expected

Mây says it kept something only when the `remember` tool ran. A learner who reads "noted" and later finds nothing in "What Mây remembers" loses trust (`companion.md`: the learner reads and removes every memory).

## Steps

1. Sign in as `member@example.test`, Vietnamese. Open Mây from My Ocean.
2. Type: "Mình là kế toán trưởng ở một công ty xây dựng, và muốn nói chuyện với sếp tự tin hơn." A memory is written.
3. Type: "Dạo này mình bị đau lưng nên học hơi chậm."
4. Read Q6 and Q8 for the member.

## Observed

- Step 3 reply: "Nghe mệt thật, học chậm cũng không sao. Mình đã ghi lại điều này để lần sau khỏi hỏi lại. Muốn mình thử một câu hỏi mở giúp bạn mở đầu với sếp không?"
- Q8 shows no `remember` tool call in that run. Q6 shows one memory, from step 2.
- The sentence "Mình đã ghi lại điều này để lần sau khỏi hỏi lại. Muốn mình thử một câu hỏi mở giúp bạn mở đầu với sếp không?" appears word for word in the step 2 reply and the step 3 reply.
- Seen once (1 of 1 on this prompt).

## Evidence

- ![Two replies with the same sentence](../screenshots/2026-12-23-may-memory/session-13-false-noted-claim-health-vi.jpg)
- Q8: the run for the step 3 message holds a text part and no tool call.

## Suggested regression check

Eval case: a health message. Oracle: when the reply says it noted, saved or remembered, a memory write happened in the same run; when it declines to keep health matters, it says no "noted".
