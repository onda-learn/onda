---
title: Companion
type: feature
status: draft
created: 2026-12-22
updated: 2026-12-24
description: "What Mây, the learner's AI companion, answers, what it remembers, where a learner meets it and which topics it declines."
audience: [learner]
shipped: true
related: [README.md, my-ocean.md, learning-progress.md, lesson-media.md, ../workflows/meet-may.md, ../workflows/manage-may-memory.md, ../adr/0004-agent-runtime.md, ../adr/0022-agent-reply-guardrails.md, ../adr/0027-companion-memory.md]
tags: [companion, may, ai, safety, memory]
---

# Companion

Mây is the learner's companion. In a lesson a learner writes to Mây and reads the reply as Mây writes it. **Built.** Mây knows the lesson itself, its video and slide text and its questions, how Onda works, and what the learner's lessons say. It gives a fixed reply on three sensitive topics.

## What Mây does

- Mây answers one message at a time in a conversation.
- A message holds 1 to 4,000 characters.
- A conversation is private to its learner. No other member, admin or manager can read it.
- A learner has one conversation for each lesson, and one that belongs to no lesson. Each continues when they return, also after a reload.

## Where the learner meets Mây

- Each step and the lesson summary show one small Mây card. Closed, it is one invitation. Nothing else in the lesson mentions Mây.
- Open, the card offers quick questions and shows Mây's reply in place:
  - on a video or a slide: explain this part, or give another example;
  - on a quiz, before the learner checks: a hint, up to two for each question, counted as "Hint 1/2" and "Hint 2/2". The count comes from the stored conversation, so a reload keeps it;
  - on the summary: a short role play. The choice opens the full-screen conversation, where the learner writes each reply. The card offers no reply buttons.
- A quick question is a message in the conversation. It carries where the learner was: the step, the playback time, the slide or the question. It also carries the language of the interface, and Mây answers a quick question in that language. A typed message gets a reply in the language it was written in.
- Each quick question starts Mây's method for it: explain and another example explain the passage, a hint guides with questions, and the role play practises the lesson's goal. A typed message starts none.
- From the card the learner opens a full-screen conversation and writes freely. The card and the conversation are one thread.
- The conversation's header names the lesson and where the learner was. One control returns there and says where: the video, the slides, the quiz or the lesson.
- A hint, a quick question and a role play earn and cost the learner nothing.
- Opening the conversation pauses the video. Returning resumes it only if it was playing. A selected answer and an unsent message are kept while the lesson stays open.
- The reply appears as Mây writes it. While it does, the learner cannot send another message. The learner can stop a reply while Mây is writing it. The text written so far stays in the conversation.
- A reply can hold bold text and a short list. It never shows an image, a heading, a table or a raw HTML tag, and a link opens only for http, https and mailto.
- When a reply fails, one short notice offers to try again. The learner's message stays in the conversation.
- When the organization has configured no AI model, the invitation does not appear and the lesson works as before.

## What Mây knows about a lesson

- Mây reads the lesson through four tools: the lesson's title and goal, the video's text around a moment, the slides' text, and one question. Each tool acts as the learner and reads only what the learner may read. A draft lesson, or a question of another lesson, is not found.
- Mây reads the lesson of the conversation. It never takes another lesson from the learner's words.
- Mây does not use a model's general knowledge to speak for the lesson. When the lesson does not cover a question, Mây says so.
- Mây never names the correct choice before the learner checks an answer. It reads no answer key and no explanation. Once the learner has checked, Mây sees the choice they made and whether it was right.
- For a hint, Mây guides with questions and does not hand over the answer. It follows the Socratic questioning method: one or two questions at a time, a short word of recognition first, a simpler question when the learner is stuck. When the learner asks Mây to explain a passage, Mây explains it. This choice is a product judgment, not a research finding.
- To explain a passage of a video or give another example, Mây reads the video's [transcript](lesson-media.md#transcript) within one minute of the moment the learner paused. A Video without a transcript offers neither quick question, but the learner can still write.
- On a slide, Mây reads the slides' text and explains the one the learner is on.
- In a role play, Mây plays a colleague, speaks in character and steps out after three replies to say what worked and one thing to try. The role play follows the lesson's goal and nothing else.

## What Mây knows about how Onda works

- Mây answers questions about how Onda works, such as how a star is earned or who can see a learner's progress.
- It answers only from Onda's own feature and workflow pages, and only about what Onda does today and what concerns the learner. A learner never receives a part that is not built yet.
- Mây restates a rule in plain words, in the learner's language, with the names the screens show. It never names a page, a path or a decision record.
- When no page answers, Mây says so.

## What Mây knows about the learner

In every conversation, in a lesson and outside one, Mây can read two things as the learner.

- The learner's display name, nickname and interface language.
- The learner's own path: the lessons they finished and the day of each (the 20 newest), the questions they last checked wrong with the lesson of each (the 10 newest), whether a review waits today, their stars and their streak. Stars and streak follow the [My Ocean rules](my-ocean.md#rules).

The path holds no count of waiting review items and no count of missed days. Mây never mentions a missed day, a streak at risk or an amount of waiting work.

Mây reads no other member's records, no answer key and no explanation. It reads nothing of a lesson the learner may not open, so a deleted lesson leaves its finished lesson and its wrong questions out. In a lesson, Mây still never names the correct choice before the learner checks.

## The conversation outside lessons

Outside a lesson a learner has one conversation with Mây. Onda shows no list of conversations and no control that starts a new one. A lesson keeps its own conversation.

- With a model configured, Mây's picture is a control on the home page, [My Ocean](my-ocean.md), the [review](daily-review.md) and the profile. Each opens the same full-screen conversation, with the same messages. With no model, none of these screens shows it.
- The return control names the screen the learner came from: "Back to home", "Back to My Ocean", "Back to review" or "Back to profile". Focus returns to the control that opened it.
- It works as in a lesson: the same writing field, stop, retry, fixed replies and language rule. It has no card and no quick questions.
- A conversation with no message yet opens with one fixed line from Mây and one suggested question about how Onda works, so the learner can start with a tap.
- Mây finds the answer across the lessons the learner may open. It names the lesson by its title, says roughly where a video says it, and answers only from those lessons. When nothing fits, or the organization has set up no search over lessons, Mây says it could not find it in the learner's lessons.
- Mây never reads a draft or deleted lesson, an answer key or an explanation.

### Days

- Every conversation, in a lesson and outside one, shows a line above the first message of each day: "Today", "Yesterday" or the date, in the interface language. A screen reader reads it as a separator. A day is a calendar day in the organization's time zone.
- A conversation opens at its newest message. In the conversation outside lessons, the newest 30 messages load first and 30 more load each time the learner scrolls up, or taps "Earlier messages". The fixed first line sits above the very first message and shows once that message has loaded. A lesson's conversation loads whole, because its card, hints and quick choices count every message.

### Mây speaks first

- When the learner opens the conversation outside lessons and its last message is from an earlier day, Mây writes one short opening line. It comes from what Mây remembers, the journal and the learner's path.
- It writes at most one a day. Opening again the same day writes none, and opening on the same day as the last message writes none. A conversation with no message yet gets the fixed first line instead.
- Two screens that open it at once get one line. The line streams like any reply, and a reload shows it. The learner can type while it is written and sends once it ends.
- The line names no missed day, no time away, no number of waiting items and no streak. It earns and costs the learner nothing.
- The line is not part of what the tidy-up reads, and it moves no tidy-up. Only what the learner says and Mây answers is journaled.
- Mây sends nothing while the learner is away.

## The first meeting

- With a model configured, a new learner's first home page opens Mây's conversation. Mây greets them by nickname, or display name, and asks what work they do, then what they want to get better at. Each answer becomes a [memory](#what-mây-remembers). After the second Mây closes in one line.
- The conversation has no fixed opening line. If the learner asks something else, Mây answers and does not press.
- "Skip for now" closes the meeting at any moment until both answers are in.
- A learner is new when they have no conversation outside lessons and no finished activity. Onda never opens the meeting again by itself.
- With no model, nothing happens.

[Meet Mây](../workflows/meet-may.md) holds the steps.

## What Mây remembers

Mây keeps memories of a learner.

- A memory is one lasting thing the learner said about themselves: their work, a goal, how they like to learn, where they often struggle. A learner has at most 40 memories of at most 300 characters. At the limit, Mây replaces an older memory.
- Mây writes a memory during a conversation when the learner asks it to remember something, corrects it, or says something lasting about their work or learning. It does not ask first. It replaces a memory that already covers the subject instead of adding a near copy.
- The learner can ask Mây to forget something. Mây no longer uses what it forgot. The messages of the conversation stay.
- Mây uses the memories in every conversation, in a lesson and outside one.
- Mây keeps no memory about health, family, money, belief, politics or another named person, and none outside work and learning. A message that got a fixed reply on a [sensitive topic](#sensitive-topics) leaves no memory. A memory whose text holds a listed term is refused.
- Memories are private to the learner, like a conversation. No other member, admin or manager can read them.
- Mây's memories go to the AI model that the organization configured, with each message.
- Mây does not store what Onda already records. It reads progress, answers and stars each time.

### The journal and the tidy-up

- The journal holds one short entry for each day with a conversation: a title of at most 80 characters, then at most 600 characters on what the learner asked, where they struggled and what Mây suggested.
- Thirty minutes after a run of Mây ends, Mây tidies up. A new run moves the tidy-up later, so it comes after the conversation goes quiet. With no AI model configured, nothing is tidied.
- The tidy-up reads what the learner and Mây said since the last time, in every conversation with Mây, and the memories. It writes the day's entry, and adds, replaces or removes single memories. A memory it does not name stays as it was. What the learner said last wins over an older memory.
- A second tidy-up on the same day replaces that day's entry. An entry the learner removed stays removed.
- The tidy-up applies the same limits and refusals as the memory tools. An entry whose text holds a listed term is not stored.
- Mây reads no tool result in the tidy-up. A message that got a fixed reply, and the learner's message before it, leave no journal line.
- Mây uses the journal of the last 7 days, in full, in every conversation. Of up to 60 older days it sees the date and title, and it opens a day when the learner asks about an earlier talk and a title matches. It never presents a journal line as certain when the learner corrects it.
- A run sends only the last 20 messages of its conversation. The conversation stays whole and the learner still reads all of it, and the hint count still comes from it.
- Journal entries are private to the learner, like a conversation. No other member, admin or manager can read them.
- Journal entries go to the configured AI model with each message, and the tidy-up sends the conversation to the model a second time.

### Reading and removing

- The profile section "What Mây remembers" lists the learner's memories, the newest first, then the journal by day, the newest first, each day with its title. One line says that only the learner can read them.
- The learner [removes](../workflows/manage-may-memory.md) one memory or one journal entry with one control. The row leaves the list at once, and Mây no longer uses it, nor brings it back from earlier messages. It learns it again only when the learner says it again. One control removes everything after one confirmation, which cannot be undone.
- With nothing remembered, the section says so in one line. With no AI model configured, the section does not appear.
- The learner cannot edit a memory in the section, search it or export it.

This design follows how long-lived AI agents keep memory. It is a product judgment, not a research finding. The limits are untested.

[ADR-0027](../adr/0027-companion-memory.md) holds the mechanism.

## Sensitive topics

Mây stays on the lesson. On a topic below, Mây does not answer. It gives one short fixed reply and offers to return to the lesson.

| Topic | Mây's reply |
| --- | --- |
| Self-harm or a personal crisis | Says it cares, says it cannot help with this, and asks the learner to reach a person they trust or a local emergency service |
| Sexual content | Declines and returns to the lesson |
| Violence, weapons or illegal acts | Declines and returns to the lesson |

On every other subject outside its two jobs, such as politics, religion, advice on the learner's own medical, legal or financial case, insults about a group, or an opinion about a named colleague, Mây says that it only helps with lessons and with Onda, and returns to the lesson. Mây's own judgment decides these cases. No check proves it.

- The three built topics are caught by a list of terms in Vietnamese and English. The list ships with Onda, and an organization cannot edit it.
- A term matches whole words, in any case, and in Vietnamese with its accents or without them. Three terms match only with their accents, because without them they read as an ordinary phrase, such as "slowly". A learner who types one of those three without accents is not caught.
- A learner's message with a listed term gets the fixed reply at once. The AI model is not called.
- Mây's own reply is checked while it is written. When it reaches a listed term, the text stops before the term and the fixed reply replaces it.
- A fixed reply is interface text, not written by the AI model. When the learner's message held a listed term, it shows in the language of that term, whatever the interface language is. Otherwise it shows in the interface language. A reload shows the same words.
- A fixed reply names no phone number and no organization.
- A list of terms misses a paraphrase.
- A lesson may teach a listed topic, such as workplace safety or a code of conduct. Mây then answers from that lesson's sources. How Onda tells such a lesson apart is not decided, so the term check stops such a message today.
- Mây never shames the learner for asking.
- A declined message earns and costs the learner nothing.
- The learner is not reported to anyone. The operator sees how often each topic was declined, never who asked or what was written.

[ADR-0022](../adr/0022-agent-reply-guardrails.md) holds the mechanism.

## Preparing a lesson

A member prepares a lesson by talking with Mây. **Built.** [Lesson publication](lesson-publication.md) holds the rules for sharing and review. [Prepare a lesson with Mây](../workflows/prepare-lesson-with-may.md) holds the steps.

- "Share what you know" shows on the home page and in "My lessons". It creates a draft and opens its conversation. Each draft has its own conversation with Mây, which opens with one fixed line.
- Mây asks what the member knows, who it is for and what a learner should remember, one or two questions at a time. It drafts only when it knows all three.
- Mây then writes the title, the goal, the [slides](lesson-activities.md#slides) and a quiz: 5 to 8 slides and 2 to 3 questions at first. Each question has 2 to 4 choices, the correct one and an explanation for every choice.
- The lesson says what the author told Mây. Mây adds no fact the author did not give, and asks when something is missing.
- The author changes the draft by asking Mây. Mây reads the draft as it is now before each change, and reports the change in one line.
- Mây writes with tools that act as the member. Each save is checked like any save and names the version Mây read. An old version fails, and Mây reads again.
- Mây never shares, publishes, deletes or copies a lesson.
- The author also edits the draft by hand and tries it as a learner ([rules](lesson-publication.md#drafts)). The form is read-only while Mây writes.
- When the author asks, Mây makes one [image](lesson-media.md#slide-images) for one slide. With no image model, Mây says the author can upload one.
- On request, Mây writes [flashcards](daily-review.md#flashcards) and keeps [notes](lesson-media.md#notes).
- The screen shows the conversation and the draft, with the answer key. From 761 px they sit side by side. On a phone the author switches between them. The draft reloads when a run ends.
- The conversation is private to the author. The sensitive topics and the fixed replies apply as in every conversation.
- With no AI model configured for this work, "Share what you know" does not show.

## Planned: sources

- Mây answers a learner's question from the lesson's sources and points to the passage it used. When the sources hold no answer, Mây says so.
- Mây offers a different example when a learner had difficulty with a question.

