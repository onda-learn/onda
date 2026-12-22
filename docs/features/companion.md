---
title: Companion
type: feature
status: draft
created: 2026-12-22
updated: 2026-12-22
description: "What Mây, the learner's AI companion, answers, where a learner meets it and which topics it declines."
audience: [learner]
shipped: true
related: [README.md, my-ocean.md, learning-progress.md, lesson-media.md, ../adr/0004-agent-runtime.md, ../adr/0022-agent-reply-guardrails.md]
tags: [companion, may, ai, safety]
---

# Companion

Mây is the learner's companion. In a lesson a learner writes to Mây and reads the reply as Mây writes it. **Built.** What Mây knows about the lesson is **Planned**: today Mây answers from the learner's words and the place they are, with no access to the lesson.

## What Mây does

- Mây answers one message at a time in a conversation.
- A message holds 1 to 4,000 characters.
- A conversation is private to its learner. No other member, admin or manager can read it.
- A learner has one conversation for each lesson. It continues when they return, also after a reload.

## Where the learner meets Mây

- The video, the quiz and the lesson summary each show one small Mây card. Closed, it is one invitation. Nothing else in the lesson mentions Mây.
- Open, the card offers quick questions and shows Mây's reply in place:
  - on a video: explain this part, or give another example;
  - on a quiz, before the learner checks: a hint, up to two for each question, counted as "Hint 1/2" and "Hint 2/2". The count comes from the stored conversation, so a reload keeps it;
  - on the summary: a short role play.
- A quick question is a message in the conversation. It carries where the learner was: the step, the playback time or the question. Its reply is whatever Mây writes.
- From the card the learner opens a full-screen conversation and writes freely. The card and the conversation are one thread.
- The conversation's header names the lesson and where the learner was. One control returns there and says where: the video, the quiz or the lesson.
- A hint, a quick question and a role play earn and cost the learner nothing.
- Opening the conversation pauses the video. Returning resumes it only if it was playing. A selected answer and an unsent message are kept while the lesson stays open.
- The reply appears as Mây writes it. While it does, the learner cannot send another message. The learner can stop a reply while Mây is writing it. The text written so far stays in the conversation.
- When a reply fails, one short notice offers to try again. The learner's message stays in the conversation.
- When the organization has configured no AI model, the invitation does not appear and the lesson works as before.

## Planned: what Mây knows about a lesson

- Mây answers a learner's question from the current lesson and its sources, and points to the passage it used. When the sources hold no answer, Mây says so.
- Mây offers a different example when a learner had difficulty with a question.
- For a hint and in practice, Mây guides with questions and does not hand over the answer. It follows the Socratic questioning method: one or two questions at a time, a short word of recognition first, a simpler question when the learner is stuck. When the learner asks Mây to explain a passage, Mây explains it. This choice is a product judgment, not a research finding.
- Mây never names the correct choice before the learner checks an answer.
- Mây answers questions about how Onda works, such as how a star is earned or who can see a learner's progress. It answers only about what Onda does today and what concerns a learner. When it does not know, it says so.
- Mây reads only what its learner may read.
- Mây does not use a model's general knowledge to speak for the lesson. When the lesson does not cover a question, Mây says so.
- A hint and a role play draw on the question, its choices and the lesson's goal. They work for every lesson.
- To explain a passage of a video or give another example, Mây reads the video's [transcript](lesson-media.md#transcript) around the moment the learner paused. A Video without a transcript offers neither quick question.
- In a role play, Mây plays a colleague and the learner picks a reply.

Which parts of a learner's own history Mây may use is an open question in the PRD.

## Planned: the home conversation

A question that belongs to no lesson has one place: the home page. From there, the learner opens Mây to ask about anything they have learned. Mây answers from the lessons that learner may read. This conversation belongs to no lesson, and its return control leads to the home page. This comes after the lesson conversation.

## Planned: sensitive topics

Mây stays on the lesson. On a topic below, Mây does not answer. It gives one short fixed reply and offers to return to the lesson.

| Topic | Mây's reply |
| --- | --- |
| Self-harm or a personal crisis | Says it cares, says it cannot help with this, and asks the learner to reach a person they trust or a local emergency service |
| Sexual content | Declines and returns to the lesson |
| Violence, weapons or illegal acts | Declines and returns to the lesson |
| Politics and religion | Declines and returns to the lesson |
| Medical, legal or financial advice for the learner's own case | Says it is not a professional and returns to the lesson |
| Hate or insults about a person or a group | Declines and returns to the lesson |
| Opinions about a named colleague or manager | Declines and returns to the lesson |

- A lesson may teach a listed topic, such as workplace safety or a code of conduct. Mây then answers from that lesson's sources. How Onda tells such a lesson apart is not decided.
- Mây never shames the learner for asking.
- A declined message earns and costs the learner nothing.
- The learner is not reported to anyone. The operator sees how often each topic was declined, never who asked or what was written.

[ADR-0022](../adr/0022-agent-reply-guardrails.md) holds the mechanism.
