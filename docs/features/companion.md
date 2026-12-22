---
title: Companion
type: feature
status: draft
created: 2026-12-22
updated: 2026-12-22
related: [README.md, my-ocean.md, learning-progress.md, lesson-media.md, ../adr/0004-agent-runtime.md, ../adr/0022-agent-reply-guardrails.md]
tags: [companion, may, ai, safety]
---

# Companion

Mây is the learner's companion. A learner asks Mây about a lesson and practices with it. **Planned.**

## What Mây does

- Mây answers a learner's question from the current lesson and its sources, and points to the passage it used. When the sources hold no answer, Mây says so.
- Mây offers a different example when a learner had difficulty with a question.
- Mây reads only what its learner may read.
- A conversation is private to its learner. No other member, admin or manager can read it.

Which parts of a learner's own history Mây may use is an open question in the PRD.

## Sensitive topics

**Proposed, not yet approved.**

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
