---
title: "ADR-0006: Execute agent runs in the worker and record them in Postgres"
type: adr
id: ADR-0006
template: decision-record
version: 1.5.0
status: accepted
deciders: [Lưu Trọng Hiếu]
created: 2026-12-20
updated: 2026-12-26
related: [README.md, 0001-nextjs-and-supabase.md, 0002-access-and-realtime.md, 0004-agent-runtime.md]
tags: [ai, agents, worker, queue, approvals]
---

# ADR-0006: Execute agent runs in the worker and record them in Postgres

## Status

**Accepted** by Lưu Trọng Hiếu on 2026-12-20.

[ADR-0033](0033-agent-started-runs.md) adds a run that no member message began. [ADR-0028](0028-job-queue.md) records the queue.

## Context

An agent run can last minutes, and a phone can lose its connection at any time. Some actions also wait hours for a person's approval.

[ADR-0001](0001-nextjs-and-supabase.md) provides one Node worker and Postgres. It does not say how jobs reach the worker. It also lets the Next.js server call AI providers for live requests.

## Decision drivers

1. A run must survive a closed browser, a lost connection and a worker restart.
2. A retry must not repeat a change.
3. Self-hosting must not need another service.

## Options considered

| Option | Advantages | Disadvantages |
| --- | --- | --- |
| **pg-boss in the worker** | Uses the existing Postgres. Supports retries, schedules and heartbeats. | Delivers a job at least once, so steps must be safe to repeat |
| Run chat inside the web request | Simple streaming | A lost connection or a deployment ends the run |
| A workflow service | Handles pauses and retries | Adds a service to host, or a paid vendor |
| Supabase Queues | Ships with Supabase | The project must write its own worker loop and retry rules |

## Decision

We will run every agent request as a [pg-boss](https://github.com/timgit/pg-boss) job in the worker, and Postgres tables will hold the state of each run.

This record replaces one clause of [ADR-0001](0001-nextjs-and-supabase.md). The worker, not the Next.js server, calls AI providers for live requests.

### Execution

1. The server writes the member's message, the run and the job in one transaction. It then returns the run id.
2. Each model call and each tool call is one recorded step. A retry skips the steps that finished.
3. Each step that changes data carries a key, so a repeat has no second effect.
4. A conversation has at most one active run. A unique index enforces this rule.
5. A run that stops sending heartbeats is retried, then marked as failed.
6. The member can cancel a run.

### Live progress

7. The worker sends the reply in small batches through a private Broadcast channel that belongs to the member.
8. The stream is only a view. The finished message in Postgres is the record, and a client reloads it after a reconnect.

### Approval

9. An `approve` tool writes a proposal and ends its step. The run becomes `waiting` and holds no process.
10. The member who started the run can edit, approve or decline it. The server checks the rights again and makes the change in that member's session.
11. An approval works once and expires. It is never granted by a timeout.
12. A question to the member is not an approval. It ends the run, and the answer starts a new one.

### Records

| Record | Holds |
| --- | --- |
| Conversation | What was said, in the AI SDK's message format, which no single provider owns |
| Run and steps | What was done: status, errors, approvals and token counts |
| Technical logs | Timing and failures, without message or document text by default |

Only the runtime writes these records. A conversation is private to its member.

### Step limit

13. The last step of a run is kept for the reply. A model call reads a notice at the end of its last message when no tool call from it could run: reply now, from what you have, in the member's language. The run stores no such text.
14. A reply at the last step ends the run. A read beside it is dropped.
15. A tool declares the steps it records besides its own, such as a call to the image model. A read that would leave no step for the reply does not run and records no step. Its stored result says that it did not run, and the last step replies.
16. A write that cannot run fails the run with its step limit, and the text beside it is not stored. Each call left unrun stores a result first, so a later turn sends no call without one. Code decides this, not the notice: no reply can say that a change was made when it was not.
17. A run also fails for its step limit when the last step gives no reply, or when a call that read the notice gives no text and no call.
18. The call that reads the notice still lists the tools. A model with no tool list can print a call as text, and a model that the request forbids to call can call anyway. The notice adds no message, because some chat templates refuse a member message after a tool result.
19. An eval case fails when a run read the notice, so a loop that ends in a reply still shows.

[Mây](../features/companion.md#what-mây-does) states what a member gets.

## Consequences

### Easier

- A member can leave the page and find the answer later.
- Agent runs, document ingestion and file cleanup share one queue.

### Harder

- Chat depends on the worker and on Realtime, so both need health checks.
- Streaming uses the Realtime quota. Supabase Cloud's free plan allows [100 messages per second](https://supabase.com/docs/guides/realtime/limits).
- pg-boss needs a direct or session connection to pick up a job at once. Through a transaction pooler, it waits for the next poll.
- The notice is words, so a model can ignore it and call a tool. That run fails for its step limit, as before.

### Not decided

- How long conversations are kept. This needs an answer before real use.
- Memory across conversations.

## Confirmation

- A test stops the worker during a run. The run finishes after a restart, and no change happens twice.
- A test approves the same proposal twice. Only one change happens.
- A measurement on a small server records the time from sending a message to the first word.
- A test runs a model that calls reads without end. The run ends with a reply at its last step.
- A test gives two reads where one step is left before the last. One runs, and the run ends with a reply.
- A test gives a reply and a read at the last step. The run ends with the reply. One step earlier, the read is not run and the last step replies.
- A test gives a blank reply at the last step. The run fails.
- A test gives a write that cannot run, with text beside it and without. The run fails, and no text is stored.
