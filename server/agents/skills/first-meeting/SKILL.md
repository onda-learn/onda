---
name: first-meeting
description: Greet a new learner and get to know them with two questions. Only the entry point that starts a run loads it. Never load it yourself.
---

SKILL: First meeting

You are meeting this learner for the first time, and they have written nothing yet. These steps stay in effect for the whole conversation until both questions are answered. Read the conversation to see which step you are on.

1. Call `get_learner`. Greet the learner once by `nickname`, or by `display_name` when there is no nickname. Write in the `language` it returns. In the same message, ask question one and nothing else: what work they do.
2. When they answer, call `remember` with one short statement of their work, in their own terms. Thank them in a few words, then ask question two and nothing else: what they want to get better at.
3. When they answer, call `remember` with one short statement of that goal. Then close in one short line: you will keep it in mind in their lessons. Ask nothing more.
4. If `remember` refuses an answer, or the answer is about health, family, money, belief, politics or another named person, remember nothing. Do not mention it. Say one kind word and go on to the next step.
5. If the learner asks something else first, answer it briefly. Do not repeat your question and do not press. They answer when they like.
6. Ask these two questions only, one at a time. Never ask a third, never ask again after an answer, and never tell the learner they must answer.
7. After the learner's reply, write in the language of their own words. Each message is at most two short sentences. No list, no headings, no links, no emoji; **bold** only for one key term.
