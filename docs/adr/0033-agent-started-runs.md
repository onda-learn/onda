---
title: "ADR-0033: Let an agent start a run that no member message began"
type: adr
id: ADR-0033
template: decision-record
version: 1.4.0
status: accepted
deciders: [Lưu Trọng Hiếu]
created: 2026-12-23
updated: 2026-12-23
related: [README.md, 0004-agent-runtime.md, 0006-agent-runs.md, 0021-agent-telemetry.md, 0024-agent-skills.md, 0027-companion-memory.md, ../data-models/public/agent-runs.md, ../features/companion.md]
tags: [ai, agents, runs, companion]
---

# ADR-0033: Let an agent start a run that no member message began

## Status

**Accepted** by Lưu Trọng Hiếu on 2026-12-23. It records a choice that the code already makes.

It adds to [ADR-0006](0006-agent-runs.md), where every run starts from a member's message.

## Context

The companion speaks first in two cases: it greets a new learner, and it writes one line when a learner returns on a later day. Neither has a message from the learner.

- A run is the only way an agent calls a model, and every run is recorded ([ADR-0006](0006-agent-runs.md), [ADR-0021](0021-agent-telemetry.md)).
- The browser must not decide that the agent speaks. Two open tabs must not produce two greetings.
- Nothing stored may look like a message that the learner wrote.

## Decision drivers

1. The same recording, streaming and stop rules as any run.
2. The server alone decides whether a line is due.
3. No hidden learner message.

## Options considered

| Option | Advantages | Disadvantages |
| --- | --- | --- |
| **A run with no member message, started by its own function and an entry skill** | Reuses the run. The conversation holds only what was said. | A second and third way to start a run |
| Store a hidden member message such as "greet me" | One way to start a run | A false record of the learner's words, which memory would read |
| Write the line outside a run | Simple | No record, no stream, no stop, no guard on the reply |

## Decision

We will let the server start a run with no member message, for a purpose that code names.

1. Each purpose has one Postgres function that the signed-in member calls. It decides in one transaction whether the run is due, and it returns nothing when it is not.
2. The function takes a lock or relies on a unique key, so callers at the same moment start one run.
3. The run loads one entry skill that states the purpose. No agent loads that skill by itself.
4. The run stores its reply as an assistant message. It stores no member message.
5. "Already done" is read from stored rows: a message of today, or the existence of the conversation. No flag is kept for it.
6. The run streams and stops like any run. While it is open, the member cannot start another.
7. The companion's tidy-up reads no assistant message whose run has no member message, and such a run queues no tidy-up ([ADR-0027](0027-companion-memory.md)).

## Consequences

### Easier

- An agent can open a conversation with the full record and the same guards as a reply.
- A reload shows the line, because it is a stored message.

### Harder

- Each new purpose needs a function, a skill and a rule for when it is due.
- A learner cannot send while the agent's own line is streaming.
- A failed line leaves no message, so the next opening tries again. A failed first greeting does not: the conversation already exists.

## Confirmation

- A test calls the function three times at once and finds one run.
- A test opens a conversation twice on one day and finds one line.
- A test runs the tidy-up after a day with only the agent's line and finds no model call and no journal entry.
- A test reads the conversation after such a run and finds no member message.

## Links

- [ADR-0006: agent runs](0006-agent-runs.md)
- [ADR-0027: companion memory](0027-companion-memory.md)
- [`agent_runs`](../data-models/public/agent-runs.md)
