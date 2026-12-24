---
title: Companion memory
type: feature
status: draft
created: 2026-12-24
updated: 2026-12-24
description: "What Mây remembers about a learner, what its journal holds, and how the learner reads and removes both."
audience: [learner]
shipped: true
related: [README.md, companion.md, ../workflows/manage-may-memory.md, ../workflows/meet-may.md, ../adr/0027-companion-memory.md]
tags: [companion, may, memory, journal, privacy]
---

# Companion memory

[Mây](companion.md) keeps memories of a learner and a journal of their conversations. **Built.** Both are private to the learner, like a conversation. No other member, admin or manager can read them.

## Memories

A memory is one lasting thing the learner said about themselves. Examples: their work, a goal, how they like to learn, where they often struggle.

- A learner has at most 40 memories.
- A memory holds at most 300 characters.
- At the limit, Mây replaces an older memory.
- Mây uses the memories in every conversation, in a lesson and outside one.
- The memories go to the AI model that the organization configured, with each message.
- Mây does not store what Onda already records. It reads progress, answers and stars each time.

### When Mây writes or forgets a memory

- Mây writes a memory during a conversation in three cases:
  - the learner asks it to remember something;
  - the learner corrects it;
  - the learner says something lasting about their work or learning.
- Mây does not ask first.
- When a memory already covers the subject, Mây replaces it. It does not add a near copy.
- The learner can ask Mây to forget something. Mây no longer uses what it forgot. The messages of the conversation stay.

### What Mây never keeps

- Mây keeps no memory about health, family, money, belief, politics or another named person.
- Mây keeps no memory outside work and learning.
- A message that got a fixed reply on a [sensitive topic](companion.md#sensitive-topics) leaves no memory.
- Onda refuses a memory whose text holds a listed term.

## The journal and the tidy-up

The journal holds one short entry for each day with a conversation. Mây writes the entry in a tidy-up, after the conversation goes quiet.

### A journal entry

- An entry has a title of at most 80 characters.
- Its text holds at most 600 characters. It says what the learner asked, where they struggled and what Mây suggested.
- A second tidy-up on the same day replaces that day's entry.
- An entry the learner removed stays removed.

### When the tidy-up runs

- The tidy-up starts thirty minutes after a run of Mây ends.
- A new run moves the tidy-up later.
- The opening line that [Mây writes first](companion.md#mây-speaks-first) moves no tidy-up.
- With no AI model configured, nothing is tidied.

### What the tidy-up reads

- It reads what the learner and Mây said since the last tidy-up, in every conversation with Mây.
- It reads the memories.
- It reads no tool result.

### What the tidy-up writes

- It writes the day's entry.
- It adds, replaces or removes single memories. A memory it does not name stays as it was.
- What the learner said last wins over an older memory.
- It applies the same limits and refusals as the memory tools.
- It does not store an entry whose text holds a listed term.
- The journal covers only what the learner says and what Mây answers. Mây's opening line is not journaled.
- A message that got a fixed reply leaves no journal line. The learner's message before it leaves none either.

### How Mây uses the journal

| Days | What Mây sees in every conversation |
| --- | --- |
| The last 7 days | The full entries |
| Up to 60 older days | The date and the title of each |

- Mây opens an older day when the learner asks about an earlier talk and a title matches.
- When the learner corrects a journal line, Mây never presents that line as certain.

### What goes to the AI model

- Journal entries go to the configured AI model with each message.
- The tidy-up sends the conversation to the model a second time.
- A run sends only the last 20 messages of its conversation.
- The conversation stays whole, and the learner can still read all of it. The hint count still comes from the whole conversation.

## Reading and removing

The profile section "What Mây remembers" shows both. [See or remove what Mây remembers](../workflows/manage-may-memory.md) holds the steps.

- The section lists the memories first, the newest first.
- The journal follows by day, the newest first. Each day shows its title.
- One line says that only the learner can read them.
- With nothing remembered, the section says so in one line.
- With no AI model configured, the section does not appear.
- The learner cannot edit a memory in the section, search it or export it.

### Removing

- One control removes one memory or one journal entry. The row leaves the list at once.
- Mây no longer uses a removed item. It does not bring the item back from earlier messages.
- Mây learns the item again only when the learner says it again.
- One control removes everything, after one confirmation. The learner cannot undo this.

This design follows how long-lived AI agents keep memory. It is a product judgment, not a research finding. The limits are untested.

[ADR-0027](../adr/0027-companion-memory.md) holds the mechanism.
