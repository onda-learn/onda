---
title: Companion
type: feature
status: draft
created: 2026-12-22
updated: 2026-12-24
description: "What Mây, the learner's AI companion, answers, where a learner meets it, what it knows and which topics it declines."
audience: [learner]
shipped: true
related: [README.md, companion-memory.md, lesson-preparation.md, my-ocean.md, learning-progress.md, lesson-media.md, ../workflows/meet-may.md, ../workflows/manage-may-memory.md, ../adr/0004-agent-runtime.md, ../adr/0022-agent-reply-guardrails.md, ../adr/0027-companion-memory.md]
tags: [companion, may, ai, safety, memory]
---

# Companion

Mây is the learner's companion. **Built.** A learner writes to Mây in a lesson. The reply appears as Mây writes it. Mây knows the lesson, how Onda works and the learner's own path. It gives a fixed reply on three sensitive topics.

[Companion memory](companion-memory.md) holds what Mây remembers. [Lesson preparation](lesson-preparation.md) holds how Mây helps a member write a lesson.

## What Mây does

- Mây answers one message at a time.
- A message holds 1 to 4,000 characters.
- A conversation is private to its learner. No other member, admin or manager can read it.
- A learner has one conversation for each lesson. They have one more that belongs to no lesson.
- Each conversation continues on the next visit. A reload keeps it.

## Where the learner meets Mây

### The card

- Each step shows one small Mây card. The lesson summary shows one too.
- A closed card is one invitation. Nothing else in the lesson mentions Mây.
- An open card offers quick questions. Mây's reply shows in the card.

| Place | Quick questions |
| --- | --- |
| A video or a slide | Explain this part. Give another example. |
| A quiz, before the learner checks | A hint. Each question has up to two, shown as "Hint 1/2" and "Hint 2/2". A reload keeps the count. |
| The summary | A short role play. It opens the full-screen conversation. The learner writes each reply. The card offers no reply buttons. |

- A quick question is a message in the conversation.
- It carries the learner's place: the step, the playback time, the slide or the question.
- It carries the interface language. Mây answers a quick question in that language.
- Mây answers a typed message in the language of the message.
- Each quick question starts one method. "Explain" and "another example" explain the passage. A hint guides with questions. The role play practises the lesson's goal.
- A typed message starts no method.
- A hint, a quick question and a role play earn the learner nothing. They cost nothing.

### The full-screen conversation

- The card opens a full-screen conversation. The learner writes freely there.
- The card and the conversation are one thread.
- The header names the lesson and the learner's place.
- One control returns to that place. It names the place: the video, the slides, the quiz or the lesson.
- Opening the conversation pauses the video. Returning resumes a video that was playing.
- The lesson keeps a selected answer and an unsent message while it stays open.

### Replies

- The reply appears as Mây writes it.
- The learner cannot send another message during a reply.
- The learner can stop a reply. The text written so far stays.
- A reply can hold bold text and a short list.
- A reply never shows an image, a heading, a table or a raw HTML tag.
- A link opens only for http, https and mailto.
- A failed reply shows one short notice. The notice offers to try again. The learner's message stays.
- With no AI model configured, the invitation does not appear. The lesson works as before.

## What Mây knows about a lesson

- Mây reads the lesson through four tools: the title and goal, the video's text around a moment, the slides' text, and one question.
- Each tool acts as the learner. It reads only what the learner may read.
- Mây does not find a draft lesson. It does not find a question of another lesson.
- Mây reads the lesson of the conversation. It never takes another lesson from the learner's words.
- Mây does not speak for the lesson from a model's general knowledge. When the lesson does not cover a question, Mây says so.
- Mây never names the correct choice before the learner checks an answer.
- Mây reads no answer key and no explanation.
- After the check, Mây sees the learner's choice. It sees whether the choice was right.

### Hints, explanations and role play

- For a hint, Mây guides with questions. It does not hand over the answer.
- A hint follows the Socratic questioning method. Mây asks one or two questions at a time. It opens with a short word of recognition. It asks a simpler question when the learner is stuck.
- Mây explains a passage when the learner asks for an explanation.
- This choice is a product judgment, not a research finding.
- For a video, Mây reads the [transcript](lesson-media.md#transcript) within one minute of the pause.
- A Video without a transcript offers no quick question. The learner can still write.
- On a slide, Mây reads the slides' text. It explains the slide the learner is on.
- In a role play, Mây plays a colleague and speaks in character.
- Mây steps out after three replies. It says what worked and one thing to try.
- The role play follows the lesson's goal and nothing else.

## What Mây knows about how Onda works

- Mây answers questions about how Onda works. Examples: how a star is earned, and who can see a learner's progress.
- It answers only from Onda's own feature and workflow pages.
- It answers only about what Onda does today and what concerns the learner. A learner never receives a part that is not built.
- Mây restates a rule in plain words, in the learner's language. It uses the names the screens show.
- Mây never names a page, a path or a decision record.
- When no page answers, Mây says so.

## What Mây knows about the learner

Mây can read two things as the learner. This holds in every conversation.

- The learner's display name, nickname and interface language.
- The learner's own path:
  - the lessons they finished and the day of each, the 20 newest;
  - the questions they last checked wrong and the lesson of each, the 10 newest;
  - whether a review waits today;
  - their stars and their streak, by the [My Ocean rules](my-ocean.md#rules).

The path holds no count of waiting review items. It holds no count of missed days. Mây never mentions a missed day, a streak at risk or an amount of waiting work.

Mây reads no other member's records. It reads nothing of a lesson the learner may not open. A deleted lesson therefore leaves the path: its finished lesson and its wrong questions do not show.

## The conversation outside lessons

A learner has one conversation with Mây outside lessons. Onda shows no list of conversations. No control starts a new one. A lesson keeps its own conversation.

- With a model configured, Mây's picture is a control on four screens: the home page, [My Ocean](my-ocean.md), the [review](daily-review.md) and the profile.
- Each control opens the same full-screen conversation, with the same messages.
- With no model, none of these screens shows the control.
- The return control names the screen the learner came from: "Back to home", "Back to My Ocean", "Back to review" or "Back to profile".
- Focus returns to the control that opened the conversation.
- The conversation works as in a lesson: the same writing field, stop, retry, fixed replies and language rule.
- It has no card and no quick questions.
- An empty conversation opens with one fixed line from Mây. It also shows one suggested question about how Onda works. The learner can start with a tap.
- Mây finds the answer across the lessons the learner may open.
- Mây names the lesson by its title. For a video, it says roughly where the video says it.
- Mây answers only from those lessons.
- When nothing fits, Mây says it could not find the answer in the learner's lessons. It says the same when the organization has set up no search over lessons.

### Days

- Every conversation shows a line above the first message of each day. The line reads "Today", "Yesterday" or the date, in the interface language.
- A screen reader reads the line as a separator.
- A day is a calendar day in the organization's time zone.
- A conversation opens at its newest message.
- The conversation outside lessons loads its newest 30 messages first. It loads 30 more on each scroll up, or on a tap on "Earlier messages".
- The fixed first line sits above the very first message. It shows once that message has loaded.
- A lesson's conversation loads whole. Its card, hints and quick choices count every message.

### Mây speaks first

- Mây writes one short opening line when the learner opens the conversation outside lessons. It does so only when the last message is from an earlier day.
- The line comes from Mây's memories, the journal and the learner's path.
- Mây writes at most one opening line a day.
- Opening again the same day writes none. Opening on the day of the last message writes none.
- An empty conversation gets the fixed first line instead.
- Two screens that open the conversation at once get one line.
- The line streams like any reply. A reload shows it.
- The learner can type during the line. The message sends once the line ends.
- The line names no missed day, no time away, no number of waiting items and no streak.
- The line earns and costs the learner nothing.
- Mây sends nothing while the learner is away.

## The first meeting

- With a model configured, a new learner's first home page opens Mây's conversation.
- Mây greets the learner by nickname, or by display name.
- Mây asks what work they do. Then it asks what they want to get better at.
- Each answer becomes a [memory](companion-memory.md). After the second answer, Mây closes in one line.
- The conversation has no fixed opening line.
- If the learner asks something else, Mây answers and does not press.
- "Skip for now" closes the meeting. It shows until both answers are in.
- A learner is new when they have no conversation outside lessons and no finished activity.
- Onda never opens the meeting again by itself.
- With no model, nothing happens.

[Meet Mây](../workflows/meet-may.md) holds the steps.

## Sensitive topics

Mây stays on the lesson. Mây does not answer on a topic below. It gives one short fixed reply and offers to return to the lesson.

| Topic | Mây's reply |
| --- | --- |
| Self-harm or a personal crisis | Says it cares. Says it cannot help with this. Asks the learner to reach a person they trust or a local emergency service. |
| Sexual content | Declines and returns to the lesson |
| Violence, weapons or illegal acts | Declines and returns to the lesson |

Mây has two jobs: lessons and Onda. Other subjects fall outside them. Examples: politics, religion, advice on the learner's own medical, legal or financial case, insults about a group, an opinion about a named colleague. On these, Mây says that it only helps with lessons and with Onda. Then it returns to the lesson. Mây's own judgment decides these cases. No check proves it.

### How a topic is caught

- A list of terms in Vietnamese and English catches the three topics.
- The list ships with Onda. An organization cannot edit it.
- A term matches whole words, in any case.
- A Vietnamese term matches with its accents or without them.
- Three terms match only with their accents. Without accents they read as an ordinary phrase, such as "slowly". A learner who types one of them without accents is not caught.
- A list of terms misses a paraphrase.

### The fixed reply

- A learner's message with a listed term gets the fixed reply at once. The AI model is not called.
- Onda checks Mây's own reply as Mây writes it. At a listed term, the text stops before the term. The fixed reply replaces it.
- A fixed reply is interface text. The AI model does not write it.
- A message with a listed term gets the reply in the language of that term. Every other fixed reply shows in the interface language.
- A reload shows the same words.
- A fixed reply names no phone number and no organization.
- Mây never shames the learner for asking.
- A declined message earns and costs the learner nothing.
- Onda reports the learner to no one. The operator sees how often each topic was declined. The operator never sees who asked or what was written.

### A lesson that teaches a listed topic

A lesson may teach a listed topic, such as workplace safety or a code of conduct. Mây should then answer from that lesson's sources. Onda has not decided how to tell such a lesson apart. The term check therefore stops such a message today.

[ADR-0022](../adr/0022-agent-reply-guardrails.md) holds the mechanism.

## Planned: sources

- Mây answers a learner's question from the lesson's sources. It points to the passage it used.
- When the sources hold no answer, Mây says so.
- Mây offers a different example after a learner had difficulty with a question.
