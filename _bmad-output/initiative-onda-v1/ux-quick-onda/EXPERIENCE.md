---
title: Onda lesson experience
status: draft
updated: 2026-12-21
---

# Onda lesson experience

## Foundation

A phone user should know what to do next and feel free to leave. Follow the [behavioral design guide](../../../docs/research/02-behavioral-science/behavioral-design-guide.md) when welcoming someone back.

## Key flows

**First attempt.** Mai opens a published lesson. Show the title, purpose and video controls. Start playback on request. Keep practice within reach without making Mai watch to the end.

**A useful mistake.** Mai picks a leading question. The sketch checks each tap immediately. For the pilot, let Mai confirm her choice before submitting. Explain which words suggest an answer. Leave time to read before she decides to retry. A wrong answer never forces a replay.

**Review.** Mai returns after a break. Offer the question before revealing the earlier answer. Keep replay available. Show saved progress only after the server confirms it. Let her finish without starting another lesson.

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
