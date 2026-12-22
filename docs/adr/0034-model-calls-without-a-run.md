---
title: "ADR-0034: Record a model call that has no run against its member"
type: adr
id: ADR-0034
template: decision-record
version: 1.4.0
status: accepted
deciders: [Lưu Trọng Hiếu]
created: 2026-12-23
updated: 2026-12-23
related: [README.md, 0006-agent-runs.md, 0008-model-classes.md, 0021-agent-telemetry.md, 0027-companion-memory.md, ../data-models/public/agent-run-steps.md]
tags: [ai, telemetry, worker]
---

# ADR-0034: Record a model call that has no run against its member

## Status

**Accepted** by Lưu Trọng Hiếu on 2026-12-23. It records a choice that the code already makes.

It adds to [ADR-0021](0021-agent-telemetry.md), where every recorded step belongs to a run.

## Context

The companion's tidy-up calls a model from a worker job. It answers no message and streams to nobody, so it is not a run. [ADR-0027](0027-companion-memory.md) still requires its call to be recorded like any agent call.

## Decision drivers

1. Every model call must be counted: model, tokens and time.
2. A run must stay what a member sees: one execution for one of their conversations.

## Options considered

| Option | Advantages | Disadvantages |
| --- | --- | --- |
| **A step that names a member where it has no run** | One table for every model call. No false run. | A step has two kinds of owner |
| A run row for each background call | No schema change | The member's conversation would show runs that answer nothing |
| A second table for background calls | Clean split | Two places to count cost |

## Decision

We will record a model call outside a run as a step that names its member.

1. A step has a run or a member, never both and never neither.
2. A step without a run is a model call. It holds the model class, the model, token counts and times, and no text.
3. The worker writes the step after the call returns and before it judges the output, so a paid call is always counted.
4. The operator reads these steps as they read the others. No member and no admin does.

## Consequences

### Easier

- The cost of background work shows in the same record as the cost of replies.

### Harder

- A report that joins steps to runs misses these rows unless it also reads the member.
- The step and the work it paid for are not one transaction. A failed write after the call leaves a step with no result.

## Confirmation

- A test runs a tidy-up and finds one step with a member, a model class and no run.
- A test inserts a step with both a run and a member, and one with neither. The database refuses both.

## Links

- [ADR-0021: agent telemetry](0021-agent-telemetry.md)
- [ADR-0027: companion memory](0027-companion-memory.md)
- [`agent_run_steps`](../data-models/public/agent-run-steps.md)
