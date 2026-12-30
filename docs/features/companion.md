---
title: Companion
type: feature
status: draft
created: 2026-12-22
updated: 2026-12-30
description: "What Mây, the learner's AI companion, answers, where a learner meets it, what it knows and which topics it declines."
audience: [learner]
shipped: true
related: [README.md, companion-memory.md, lesson-preparation.md, my-ocean.md, learning-progress.md, lesson-media.md, ../workflows/meet-may.md, ../workflows/manage-may-memory.md, ../adr/0004-agent-runtime.md, ../adr/0022-agent-reply-guardrails.md, ../adr/0027-companion-memory.md]
tags: [companion, may, ai, safety, memory]
---

# Companion

Mây is the learner's companion. **Built.** A learner writes to Mây in a lesson or outside one. Mây knows the lesson, how Onda works and the learner's own path. It gives a fixed reply on three sensitive topics.

Mây needs an AI model that the organization configured. Without one, the learner cannot open a conversation with Mây. Lessons work as before.

[Companion memory](companion-memory.md) holds what Mây remembers. [Lesson preparation](lesson-preparation.md) holds how Mây helps a member write a lesson.

## What Mây does

- A learner has one conversation for each lesson. They have one more that belongs to no lesson.
- Each conversation continues on the next visit.
- A learner cannot start a second conversation, and Onda keeps no list of conversations.
- A conversation is private to its learner. No other member, admin or manager can read it.
- A message holds 1 to 4,000 characters.
- Mây answers one message at a time.
- The learner can stop a reply. The text written so far stays.
- When a reply fails, the learner's message stays. The learner can try again.
- Mây takes a limited number of steps to answer one message. At the last one it replies from what it has read. When a change did not fit in those steps, the reply fails instead, and changes made before it stay.
- Mây answers a typed message in the language of the message.
- A reply shows no image and no table. A link in a reply opens only for a web or an email address.
- Opening the conversation pauses the video. Returning resumes a video that was playing.

## Where the learner meets Mây

A learner can write to Mây at each step of a lesson and at its summary. Mây also offers quick questions there.

| Place | Quick question | What Mây does |
| --- | --- | --- |
| A video or a slide | Explain this part | Explains the passage |
| A video or a slide | Give another example | Explains the passage with another example |
| A quiz, before the learner checks | A hint, up to two for each question | Guides with questions |
| The summary | A short role play | Practises the lesson's goal with the learner |

- A quick question is a message in the lesson's conversation.
- It tells Mây the learner's place: the step, the playback time, the slide or the question.
- Mây answers a quick question in the interface language.
- A later visit does not reset the number of hints.
- A typed message starts none of these methods by itself. Mây chooses how to help from the learner's words.
- A video without a transcript offers no quick question. The learner can still write.
- A hint, a quick question and a role play earn the learner nothing. They cost nothing.

## What Mây knows about a lesson

- Mây reads the lesson's title and goal, the video's transcript, the slides' text, the questions and the [references](lesson-media.md#references).
- Mây sees every part of the lesson in order: its kind, its [title and description](lesson-activities.md#what-counts-as-an-activity), and whether it has text to read.
- It reads only what the learner may read. It does not find a draft lesson.
- In a lesson, Mây reads that lesson only. It never takes another lesson from the learner's words.
- Mây does not speak for the lesson from a model's general knowledge. When neither the lesson nor its references cover a question, Mây says so.
- Mây never names the correct choice before the learner checks an answer, even when a reference holds it.
- Mây reads no answer key, no explanation and no private [note](lesson-media.md#notes).
- After the check, Mây sees the learner's choice. It sees whether the choice was right.

### Hints, explanations and role play

- For a hint, Mây guides with questions. It does not hand over the answer.
- A hint follows the Socratic questioning method. Mây asks one or two questions at a time. It opens with a short word of recognition. It asks a simpler question when the learner is stuck.
- Mây explains a passage when the learner asks for an explanation.
- This choice is a product judgment, not a research finding.
- For a video, Mây reads the [transcript](lesson-media.md#transcript) within one minute of the learner's place.
- When a learner asks about another part, Mây can read that part from any step.
- At the summary, Mây can read every part. When it names none, it reads the lesson's last video.
- For slides, Mây explains the slide the learner is on.
- In a role play, Mây plays a colleague and speaks in character. The learner writes each reply.
- Mây steps out after three replies. It says what worked and one thing to try.
- The role play follows the lesson's goal and nothing else.

### Thinking an idea through

A learner can ask Mây to question them about an idea, so that they understand it more deeply. This works in a lesson and in the conversation outside lessons. It has no quick question: the learner writes to Mây.

- Mây may also offer it after it answers a why or a how question. It does not repeat an offer it made shortly before.
- The idea must come from a lesson the learner may open. When no lesson covers it, Mây says so.
- Mây first asks what the learner already thinks. Each later question follows from their last answer.
- Mây asks one question at a time, about three to five in all. At least one brings the idea to the learner's own work.
- When an answer conflicts with the lesson, Mây says which detail does not fit. It does not confirm the answer.
- When the learner is stuck twice or asks for the answer, Mây gives the lesson's point in one sentence. A quiz question that is not checked yet keeps its answer.
- At the end, the learner sums up the idea in their own words. Mây names one thing they now see more clearly.
- The learner can stop at any time.
- It earns the learner nothing and costs nothing.

This method is a product judgment, not a research finding.

## What Mây knows about how Onda works

- Mây answers questions about how Onda works. Examples: how a star is earned, and who can see a learner's progress.
- Mây also answers what Onda believes about learning and [why it is designed this way](why-onda.md). It presents a belief as a belief, not as a research finding.
- It answers only from Onda's own feature and workflow pages.
- It answers only about what Onda does today and what concerns the learner. A learner never receives a part that is not built.
- Mây restates a rule in plain words, in the learner's language. It uses the names the screens show.
- Mây never names a page, a path or a decision record.
- When no page answers, Mây says so.

## What Mây knows about the learner

In every conversation, Mây can read two things about the learner:

- Their display name, nickname and interface language.
- Their own path:
  - the lessons they finished and the day of each, the 20 newest;
  - the questions they last checked wrong and the lesson of each, the 10 newest;
  - whether a review waits today;
  - their stars and their streak, by the [My Ocean rules](my-ocean.md#rules).

The path holds no count of waiting review items. It holds no count of missed days. Mây never mentions a missed day, a streak at risk or an amount of waiting work.

Mây reads no other member's records. It reads nothing of a lesson the learner may not open. A deleted lesson therefore leaves the path, with its wrong questions.

## The conversation outside lessons

- The learner opens this conversation from the home page, [My Ocean](my-ocean.md), the [review](daily-review.md) or the profile. It is the same conversation in each place.
- It has no quick questions.
- An empty conversation starts with a fixed greeting and one suggested question about how Onda works.
- Mây finds the answer across the lessons the learner may open. It answers only from those lessons.
- Mây names the lesson by its title. For a video, it says roughly where the video says it.
- When nothing fits, Mây says it could not find the answer in the learner's lessons. It says the same when the organization has set up no search over lessons.

### Mây speaks first

- Mây writes one short opening line when the learner opens the conversation outside lessons. It does so only when the last message is from an earlier day.
- Mây writes at most one opening line a day.
- A day is a calendar day in the organization's time zone.
- An empty conversation gets the fixed greeting instead.
- The line comes from Mây's memories, the journal and the learner's path.
- The line names no missed day, no time away, no number of waiting items and no streak.
- The line earns and costs the learner nothing.
- Mây sends nothing while the learner is away.

## The first meeting

- Mây's conversation opens on a new learner's first visit to the home page.
- A learner is new when they have no conversation outside lessons and no finished activity.
- Mây greets the learner by nickname, or by display name.
- Mây asks what work they do. Then it asks what they want to get better at.
- Each answer becomes a [memory](companion-memory.md). After the second answer, Mây closes in one line.
- If the learner asks something else, Mây answers and does not press.
- "Skip for now" closes the meeting at any time before both answers are in.
- Onda never opens the meeting again by itself.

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
- Onda also checks Mây's own reply. The reply stops before a listed term. The fixed reply replaces it.
- The AI model does not write a fixed reply.
- A message with a listed term gets the reply in the language of that term. Every other fixed reply is in the interface language.
- A fixed reply names no phone number and no organization.
- Mây never shames the learner for asking.
- A declined message earns and costs the learner nothing.
- Onda reports the learner to no one. The operator sees how often each topic was declined. The operator never sees who asked or what was written.

### A lesson that teaches a listed topic

A lesson may teach a listed topic, such as workplace safety or a code of conduct. Mây should then answer from that lesson's sources. Onda has not decided how to tell such a lesson apart. The term check therefore stops such a message today.

[ADR-0022](../adr/0022-agent-reply-guardrails.md) holds the mechanism.

## Planned: sources

- Mây points to the passage it used.
- Mây offers a different example after a learner had difficulty with a question.
