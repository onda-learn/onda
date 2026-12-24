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

[Mây](companion.md) keeps memories of a learner and a journal of their conversations. **Built.** Both are private to the learner, like a conversation: no other member, admin or manager can read them.

## Memories

- A memory is one lasting thing the learner said about themselves: their work, a goal, how they like to learn, where they often struggle. A learner has at most 40 memories of at most 300 characters. At the limit, Mây replaces an older memory.
- Mây writes a memory during a conversation when the learner asks it to remember something, corrects it, or says something lasting about their work or learning. It does not ask first. It replaces a memory that already covers the subject instead of adding a near copy.
- The learner can ask Mây to forget something. Mây no longer uses what it forgot. The messages of the conversation stay.
- Mây uses the memories in every conversation, in a lesson and outside one.
- Mây keeps no memory about health, family, money, belief, politics or another named person, and none outside work and learning. A message that got a fixed reply on a [sensitive topic](companion.md#sensitive-topics) leaves no memory. A memory whose text holds a listed term is refused.
- Mây's memories go to the AI model that the organization configured, with each message.
- Mây does not store what Onda already records. It reads progress, answers and stars each time.

## The journal and the tidy-up

- The journal holds one short entry for each day with a conversation: a title of at most 80 characters, then at most 600 characters on what the learner asked, where they struggled and what Mây suggested.
- Thirty minutes after a run of Mây ends, Mây tidies up. A new run moves the tidy-up later, so it comes after the conversation goes quiet. With no AI model configured, nothing is tidied.
- The tidy-up reads what the learner and Mây said since the last time, in every conversation with Mây, and the memories. It writes the day's entry, and adds, replaces or removes single memories. A memory it does not name stays as it was. What the learner said last wins over an older memory.
- The opening line that [Mây writes first](companion.md#mây-speaks-first) is not journaled and moves no tidy-up. Only what the learner says and Mây answers is.
- A second tidy-up on the same day replaces that day's entry. An entry the learner removed stays removed.
- The tidy-up applies the same limits and refusals as the memory tools. An entry whose text holds a listed term is not stored.
- Mây reads no tool result in the tidy-up. A message that got a fixed reply, and the learner's message before it, leave no journal line.
- Mây uses the journal of the last 7 days, in full, in every conversation. Of up to 60 older days it sees the date and title, and it opens a day when the learner asks about an earlier talk and a title matches. It never presents a journal line as certain when the learner corrects it.
- A run sends only the last 20 messages of its conversation. The conversation stays whole and the learner still reads all of it, and the hint count still comes from it.
- Journal entries go to the configured AI model with each message, and the tidy-up sends the conversation to the model a second time.

## Reading and removing

- The profile section "What Mây remembers" lists the learner's memories, the newest first, then the journal by day, the newest first, each day with its title. One line says that only the learner can read them.
- The learner [removes](../workflows/manage-may-memory.md) one memory or one journal entry with one control. The row leaves the list at once, and Mây no longer uses it, nor brings it back from earlier messages. It learns it again only when the learner says it again. One control removes everything after one confirmation, which cannot be undone.
- With nothing remembered, the section says so in one line. With no AI model configured, the section does not appear.
- The learner cannot edit a memory in the section, search it or export it.

This design follows how long-lived AI agents keep memory. It is a product judgment, not a research finding. The limits are untested.

[ADR-0027](../adr/0027-companion-memory.md) holds the mechanism.
