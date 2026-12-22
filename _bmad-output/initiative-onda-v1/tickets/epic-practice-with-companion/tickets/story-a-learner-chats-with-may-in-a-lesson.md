---
id: 3
type: story
title: "A learner chats with Mây in a lesson"
parent: epic-practice-with-companion
covers: [E04-REQ-20, E04-REQ-21, E04-REQ-22, E04-REQ-23, E04-REQ-24, E04-REQ-25, E04-REQ-26, E04-REQ-27, E04-REQ-28, E04-REQ-29]
okrs: [OKR-1]
invariants: [INV-5, INV-7]
context:
  - _bmad-output/initiative-onda-v1/ux-quick-onda/.working/video-quiz-chat.html
  - _bmad-output/initiative-onda-v1/ux-quick-onda/screenshots/chat-flow.png
  - _bmad-output/initiative-onda-v1/ux-quick-onda/EXPERIENCE.md
  - docs/features/companion.md
  - .agents/skills/onda-design-system/references/DESIGN.md
  - docs/development-guide/implementation-rules.md
  - docs/testing/browser-tests.md
after: [2]
refined: true
hitl: false
risk: medium
---

# A learner chats with Mây in a lesson

## Description

A learner opens a full-screen conversation with Mây from the lesson, asks in free text and reads a reply that streams. The approved mock is `video-quiz-chat.html` (full-screen conversation). The inline card of `video-quiz-companion.html` is an earlier exploration and is not built.

The story has two parts, built in this order:

1. **Mock** (REQ-20 to REQ-23, REQ-28, REQ-29): the studio mock and the components, with fixed data. It needs no worker and no model.
2. **Wiring** (REQ-24 to REQ-27): the real screen on the run API of story 4.2, using the same components.

## Requirements

- **E04-REQ-20 — Invitation:** The video step, the quiz step and the summary shall each show one "Ask Mây" row: Mây's picture, the name and one short line that depends on the step. The lesson shows nothing else about Mây. When the installation has no model configured, the row is absent.
- **E04-REQ-21 — Conversation screen:** The row shall open a full-screen dialog. Its header shows a back control, Mây's picture and name with an "AI" badge, one context line (lesson, then the step and the playback time or the question number), and one return control labelled "Back to lesson" ("Về bài học") on every step. Back and return both close the dialog.
- **E04-REQ-22 — Thread:** Messages shall scroll on their own, the learner's on the right and Mây's on the left. A divider names the lesson and the step each time the learner opens the conversation from a new step, followed by one opening line from Mây and up to two suggested questions. The suggestions disappear after the first message. When the learner scrolls up, a control jumps to the newest message.
- **E04-REQ-23 — Composer:** The composer shall stay above the on-screen keyboard and grow with its text. Send is disabled while the text is empty. Enter sends and Shift+Enter adds a line. An unsent text survives closing and reopening the conversation while the lesson stays open.
- **E04-REQ-24 — Lesson state:** Opening the conversation shall pause the video. Closing it returns to the same position and resumes only if the video was playing. A selected answer stays selected.
- **E04-REQ-25 — Reply:** A reply shall appear as it streams. While it streams, the composer cannot send and a stop control ends the run. One conversation has at most one run at a time.
- **E04-REQ-26 — Record:** A reload shall restore the conversation from the stored messages. A conversation belongs to one learner and one lesson and continues when they return.
- **E04-REQ-27 — Failure:** A reply that fails shall show one short notice with a retry control, and never loses the learner's message. A fixed reply for a sensitive topic renders as a normal message from Mây.
- **E04-REQ-28 — Studio first:** `app/studio/` shall hold a `may` mock built from the production components, with the states `opening`, `conversation`, `typing`, `replying`, `failed`, `declined` and `long`. The `video`, `quiz` and `summary` mocks show the invitation row. The production screen matches the mock in fields and order, states, message keys and component structure.
- **E04-REQ-29 — Rules of every screen:** Only the stock sizes `text-sm`, `text-base`, `text-lg` and `text-xl`. Every string comes from a message key in Vietnamese and English. Targets are at least 44 px. Focus moves to the composer on open and back to the invitation on close. The thread announces a new reply to a screen reader once, when it is complete. Reduced motion is respected. From 761 px the conversation uses the reading column.

## Where the mock and today's rules differ

Build to the mock, except for these points. They are decided.

| Mock | Build |
| --- | --- |
| Return control reads "Về video", "Về quiz" or "Về bài học" | Always "Về bài học" / "Back to lesson" |
| Lesson screen shows a "Lộ trình" link and the line "Hết video, bạn sẽ thử…" | Neither exists in the product. Add only the invitation row. |
| Mây is drawn as an early whale sketch | Use the official Mây artwork the home greeting uses |
| Custom font sizes | Stock sizes only |
| Replies are scripted in the page | Replies come from the run of story 4.2. The mock uses fixtures. |
| A simulated keyboard | Not built. The real keyboard is tested by hand. |

A builder who finds another difference stops and reports it. The mock changes first, then the screen.

## Invariants & Boundaries

- Must not add copy beyond the strings the requirements name. Captions stay short.
- Must not show a model name, token count or any system wording to the learner.
- The conversation is private to its learner: no other member reads it, through any route.
- The mock part adds no worker code, no AI package, no migration and no Server Action.
- Must not change what the lesson earns or saves.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E04-REQ-20, 28 | Open the `video`, `quiz` and `summary` mocks | One invitation row each, with Mây's picture and the step's line | Browser (studio) |
| E04-REQ-21, 22, 23, 28 | Open each state of the `may` mock at 390 px | Header, context line, "Back to lesson", divider, opening line, suggestions, bubbles, composer; send disabled when empty | Browser (studio) |
| E04-REQ-23 | Type, close, reopen | The unsent text is still there | Unit on the component state |
| E04-REQ-29 | Every `may` state at 390, 761 and 1280 px | Font sizes only 14, 16, 18, 20 px; no sideways scroll; reading column from 761 px | Browser (studio) |
| E04-REQ-24 | Open from a playing video, close; open from a paused video, close | Resumes at the same position; stays paused | Browser, one journey |
| E04-REQ-25, 26 | Send a message with the scripted model, reload | Reply streams, then the same conversation after reload | Browser, same journey |
| E04-REQ-25 | Stop a reply midway | Run ends cancelled; composer can send again | Integration |
| E04-REQ-26 | Another member requests the conversation | Refused | Integration |
| E04-REQ-27 | The run fails | Notice and retry; the learner's message remains | Integration for the run, unit for the view |

Verify: Open `/studio/may?state=conversation` and compare it with `screenshots/chat-flow.png`.

## References

- parent — _bmad-output/initiative-onda-v1/tickets/epic-practice-with-companion/epic-practice-with-companion.md
- design — _bmad-output/initiative-onda-v1/ux-quick-onda/.working/video-quiz-chat.html, screenshots/chat-01-lesson.png, chat-02-history.png, chat-03-type.png
- rules — docs/features/companion.md, docs/development-guide/implementation-rules.md (Studio mocks)

## Notes

- Docs sync: `docs/features/companion.md`, `docs/workflows/take-lesson.md`, the design system references.
- The browser band gets one journey for this story. Every other case is a unit or integration test.
