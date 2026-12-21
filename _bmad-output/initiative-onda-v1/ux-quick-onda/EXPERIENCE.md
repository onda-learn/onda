---
title: Onda lesson experience
status: draft
updated: 2026-12-21
---

# Onda lesson experience

## Foundation

A phone user should know what to do next and feel free to leave. Follow the [behavioral design guide](../../../docs/research/02-behavioral-science/behavioral-design-guide.md) when welcoming someone back.

## Key flows

**First attempt.** Mai opens a published lesson. Show the title, purpose and video controls. Start playback on request. When playback ends, show the first quiz question immediately and move focus to it. Skip the intermediate start screen. Mai can also enter practice early or replay the video.

**A useful mistake.** Mai picks a leading question. Mai can change her selection before pressing Check. Explain which words suggest an answer. Leave time to read before she decides to retry. A wrong answer never forces a replay.

**Review.** Mai returns after a break. Offer the question before revealing the earlier answer. Keep replay available. Show saved progress only after the server confirms it. Let her finish without starting another lesson.

[Try the video and quiz](.working/video-quiz.html) · [Video](screenshots/01-video.png) · [Question](screenshots/02-quiz.png) · [Try again](screenshots/03-retry.png) · [Correct answer](screenshots/04-correct.png)

The example uses a silent, captioned animation and local scoring. The app will score on the server.

## Companion exploration

[Try the full-screen conversation](.working/video-quiz-chat.html) · [Compare reading and typing](screenshots/chat-flow.png)

This prototype explores a later release. Responses are scripted. The keyboard in the comparison is simulated.

On phones, keep one invitation in the lesson. Open the conversation full screen on request. Show the lesson and playback time or quiz context in the header. Keep the composer above the keyboard and let messages scroll independently.

Pause playback while chatting. Return to the same position and resume only if the video was playing. Preserve the selected answer, conversation and unsent text while the lesson stays open.

## Component patterns

- Put the next action in one prominent button. Keep a quieter exit visible.
- Make the whole answer row tappable. Show selection with a mark and a border. Let the learner change choices before submitting.
- Keep the explanation near the question. Use words as well as color to convey the result. Avoid alarm sounds and countdowns.
- Keep touch targets at least 44 CSS pixels. Allow Vietnamese text to wrap. Keep keyboard focus visible. Respect reduced motion.

## State patterns

Proposed English copy for the product. The sketch explores Vietnamese copy.

| State | Message | Recovery or next action |
| --- | --- | --- |
| Empty review list | Nothing to review yet. | Browse lessons |
| Loading video | Getting your video ready… | Keep the title and exit visible. |
| Playback error | The video couldn’t load. | Retry playback |
| Access lost | This lesson is no longer available to you. | Return to lessons without showing private content. |
| Checking | Checking your answer… | Prevent duplicate submissions. |
| Offline submission | Your answer hasn’t been sent yet. | Keep the choice. Offer Retry. |
| Leading question | “Was it the schedule?” suggests a cause. Give your colleague room to name one. | Try again |
| Open question | “What happened?” lets your colleague choose where to start. | Finish |
| Save failed | Your progress hasn’t been saved yet. | Retry saving without creating another attempt. |

## Responsive and platform

Keep one reading column on wide screens. Preserve the learner's place when switching orientation. Show feedback in reading order and announce changes to assistive technology.
