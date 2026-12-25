---
title: "ADR-0027: Keep a companion's memory as single memories and a daily journal, tidied by a job"
type: adr
id: ADR-0027
template: decision-record
version: 1.5.0
status: accepted
deciders: [Lưu Trọng Hiếu]
created: 2026-12-22
updated: 2026-12-26
related: [README.md, 0004-agent-runtime.md, 0006-agent-runs.md, 0008-model-classes.md, 0010-member-rights.md, 0017-soft-delete.md, 0021-agent-telemetry.md, 0022-agent-reply-guardrails.md, ../data-models/public/companion-memories.md, ../data-models/public/companion-journal-entries.md, ../features/companion-memory.md, ../features/companion.md]
tags: [ai, agents, companion, memory]
---

# ADR-0027: Keep a companion's memory as single memories and a daily journal, tidied by a job

## Status

**Accepted** by Lưu Trọng Hiếu on 2026-12-22.

[ADR-0033](0033-agent-started-runs.md) and [ADR-0034](0034-model-calls-without-a-run.md) record two mechanisms that this design needed: a run with no member message, and a recorded model call with no run.

## Context

A learner meets the companion in many conversations: one for each lesson and one outside lessons. The companion must know the learner in all of them, and still know them months later.

- A run sends its input to a model. The input must stay small, whatever the age of the conversation.
- A conversation is private to its member ([ADR-0010](0010-member-rights.md)).
- Text that reaches a prompt can carry instructions ([ADR-0022](0022-agent-reply-guardrails.md)).
- Anthropic's guide to [always-on agents](https://claude.com/resources/articles/building-always-on-agents) describes memory as small files the agent writes, plus a separate pass that reviews past sessions.

## Decision drivers

1. Memory must not lose detail as it ages.
2. The learner must be able to read and remove every remembered thing.
3. Memory must not become a path for injected text.
4. The cost of a run must not grow with the length of the history.

## Options considered

| Option | Advantages | Disadvantages |
| --- | --- | --- |
| **Memories and a dated journal, tidied by a job** | Small input. Each item can be shown and removed. Order in time is kept. | Two tables and one job to maintain |
| One summary, rewritten after each conversation | One row for each member | Each rewrite can drop detail. One item cannot be removed. |
| Search over every past message | Nothing is summarized | Costs an index and a search on each run. A wrong match reads as a false memory. The learner cannot see what is used. |
| Send the whole history | No memory system | Cost and delay grow without limit. Conversations stay separate. |

## Decision

We will keep the companion's memory in two stores and tidy it with one job.

### Stores

1. A memory is one lasting statement about the member. A journal entry is one short account of one day's conversations, with a title.
2. Memory holds only what no tool can read again. Progress, answers, stars and names stay in their own tables, and the agent reads them through tools.
3. No vector and no search index is kept over messages, memories or journal entries.

### What a run receives

4. A run receives the member's live memories, the most recent journal entries in full, the day and title of older entries, and the most recent messages of its conversation, up to a size set in code. It receives no older message.
5. One tool returns a journal entry in full by its day. The agent calls it when a title matches what the member asks about.
6. Memories and journal entries enter the prompt as marked untrusted content.

### Writers

7. Two writers exist: a tool that the agent calls during a run, and the tidy-up job in the worker. Both act as the member. Neither uses the service role.
8. The server queues the tidy-up when a run ends, with a delay. A member has at most one waiting, and a new run moves it later.
9. The tidy-up reads the messages after the last one it read, in all of the member's conversations with the agent. It reads the member's text and the agent's text. It reads no tool result and no turn that got a fixed reply.
10. The tidy-up returns one operation for each memory it touches: add, replace, remove or keep. Code applies them. No writer rewrites the whole set.
11. A memory states only what the member said about themselves. The term check of [ADR-0022](0022-agent-reply-guardrails.md) runs on every memory and journal entry before it is stored.
12. The tidy-up stores the journal entry together with the last message it read, in one transaction. A second delivery of the same job changes nothing.
13. The tidy-up uses a model class set in code ([ADR-0008](0008-model-classes.md)), and its call is recorded like any agent call ([ADR-0021](0021-agent-telemetry.md)).

### Removal

14. A member removes a memory or a journal entry by soft delete ([ADR-0017](0017-soft-delete.md)). Neither a run nor the tidy-up uses a removed row as a memory.
15. Removals since the oldest message read go to the run and to the tidy-up, so neither restores a removed memory. A function returns the member's own removed memories, because the read policy hides them.

### Earlier turns

16. Of an earlier turn, a run receives the text, each loaded skill and each call of a tool that writes, with its result. A reply that reports a save with no call would show the model that it can claim one without making it.
17. A run receives no call or result of an earlier turn's tool that reads. A tool reads the current state again, and a model that sees an old reading answers from it.
18. The size of decision 4 counts the stored content and context of the earlier turns that are sent. The current turn is sent whole.
19. The start of the conversation that is sent moves in steps of half that size, and lands on a message of the member. A provider's prompt cache then holds between two moves.
20. The last earlier turn is always sent, because the reply to it needs it. Over that size, it is sent as its text only.

## Consequences

### Easier

- The agent knows the member in every conversation at a fixed input size.
- The member sees each remembered item and removes it alone.
- A wrong memory is corrected in place, and the others stay as written.

### Harder

- A detail that reached neither a memory nor the journal is lost to the agent once its message is no longer recent.
- The agent finds an older day only when its title says enough.
- A follow-up question makes the agent call its tools again, which takes longer and costs more than an answer from the earlier reading.
- A removed memory keeps its text in the database until an operator erases the row. The messages it came from stay as well.
- The model that tidies sees the member's conversations. An installation that sends them to an outside provider sends them twice.
- The limits on memories, journal length and recent messages are untested starting values.

## Confirmation

- A test writes a memory in one conversation and finds it in the input of a run in another.
- A test puts a marker word in a tool result and in a declined turn, runs the tidy-up, and finds the marker in no memory and no journal entry.
- A test delivers the same tidy-up twice and finds the rows of one delivery.
- A test removes a memory and finds it in no later run input.
- A test builds the request of a later turn and finds the earlier text, skill and write in it, and no earlier reading.
- A test adds a short turn to a long conversation and finds the same first message in the request.
- A test reads memories and journal entries as an admin and as another member, and gets nothing.

## Links

- [ADR-0004: agent runtime](0004-agent-runtime.md)
- [ADR-0006: agent runs](0006-agent-runs.md)
- [ADR-0022: agent reply guardrails](0022-agent-reply-guardrails.md)
- [Companion memory](../features/companion-memory.md)
