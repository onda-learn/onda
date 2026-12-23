---
title: "ADR-0021: Record agent calls in Postgres and export them through OpenTelemetry on request"
type: adr
id: ADR-0021
template: decision-record
version: 1.4.0
status: accepted
deciders: [Lưu Trọng Hiếu]
created: 2026-12-22
updated: 2026-12-24
related: [README.md, 0004-agent-runtime.md, 0006-agent-runs.md, 0008-model-classes.md, 0015-cloud-and-self-hosted.md, 0022-agent-reply-guardrails.md]
tags: [agent, telemetry, opentelemetry, privacy, cost]
---

# ADR-0021: Record agent calls in Postgres and export them through OpenTelemetry on request

## Status

**Accepted** by Lưu Trọng Hiếu on 2026-12-22.

[ADR-0034](0034-model-calls-without-a-run.md) adds the step of a model call that has no run.

This record adds to [ADR-0006](0006-agent-runs.md), which names run steps and technical logs, and to rule 8 of [ADR-0008](0008-model-classes.md). It replaces no decision.

## Context

An agent call costs money and takes seconds. Someone must be able to see what a run cost, how long it took and where it failed.

- Each organization hosts its own installation and brings its own AI key. Onda's maintainers operate none of them.
- A conversation is private to its member ([ADR-0006](0006-agent-runs.md)).
- An organization may already run a tracing platform, or none.
- The runtime records each model call and each tool call as a step in Postgres.

## Decision drivers

1. An installation with no extra service must still answer what a run cost and why it failed.
2. No conversation text leaves the installation unless its operator decides so.
3. A slow or broken tracing platform must never slow or fail a run.
4. An operator must be free to choose the platform.

## Options considered

| Option | Advantages | Disadvantages |
| --- | --- | --- |
| **Step record in Postgres, plus optional OTLP export built from it** | Works with no extra service. One writer. Any OpenTelemetry platform can receive it. | The runtime builds its own spans |
| The AI SDK's built-in telemetry | No span code to write | A second record beside the steps. It needs a tracer provider in the process. Its fields follow the SDK, not the run. |
| One vendor's SDK | Rich features on that platform | Ties every installation to one platform |
| Application logs only | Nothing to build | No cost per run. No trace across steps. |

## Decision

We will keep the measurements of every agent call in the run's step record, and the runtime will export the same record as OpenTelemetry spans when the operator configures an endpoint.

### The record

1. The step record in Postgres is the source of every measurement. Nothing is measured only in a span.
2. A model-call step stores its model class, the model that answered, input tokens, output tokens, tokens read from cache, the start time, the time of the first token, the end time and an error code.
3. A tool-call step stores the tool key, the start time, the end time and an error code.
4. The step that makes a call reads the clock. A call that reports no timing still gets a step.
5. Only the runtime writes these values ([ADR-0006](0006-agent-runs.md)).

### Export

6. The runtime builds each span from a finished step. No code uses the AI SDK's telemetry.
7. Spans leave over OTLP/HTTP. The operator sets the endpoint and its headers with the standard variables `OTEL_EXPORTER_OTLP_ENDPOINT` and `OTEL_EXPORTER_OTLP_HEADERS`. With no endpoint, the runtime exports nothing.
8. A run is one trace. Each step is one span. The run id is the trace's key, so a retry in another process joins the same trace.
9. Span attributes use the OpenTelemetry GenAI names where one exists. Onda's own attributes carry the run id, the step id, the agent key, the model class and the guardrail verdict of [ADR-0022](0022-agent-reply-guardrails.md).
10. A span never carries a member's id, name or email. An operator joins a trace to a member through the run id, inside the installation's own database.
11. A span carries no prompt, message, tool argument, tool result or document text. One setting, `ONDA_TELEMETRY_CONTENT`, adds them. It is off by default. When it is on, the result of the tool that reads the member's name is still withheld, and so is text that the guardrail refused. Free text stays as written, so it can hold a name that the member or the agent wrote.
12. The export runs after the step is stored and never inside its transaction. A failed export is dropped and logged once. It never retries a step, delays a reply or fails a run.

### Boundaries

13. Onda sends no data to its maintainers. No build contains a default endpoint.
14. The settings are deployment configuration, like the other secrets of [ADR-0015](0015-cloud-and-self-hosted.md). No member or admin screen changes them.

## Consequences

### Easier

- A fresh installation can report tokens, latency and failures per run from its own database.
- An operator points Onda at a tracing platform with two variables, and changes platform the same way.
- A span and a step cannot disagree, because one is built from the other.

### Harder

- The runtime owns span code that an SDK could have supplied.
- Without content, a trace shows that a reply was slow or flagged, not what it said. Debugging a bad answer needs the operator to turn content on, or the member to share the conversation.
- With content on, private conversations reach the operator's tracing platform. The operator answers for that platform's access rules.
- A dropped export leaves a gap in the trace. The step record still holds the values.

### Not decided

- The columns of the step table. They belong in [`data-models/`](../data-models/README.md).
- Whether Onda converts tokens to money. Prices differ per provider and change often.

## Confirmation

- A test runs an agent with no endpoint set and finds every value of decisions 2 and 3 in the step record, and no outgoing request.
- A test sets an endpoint that always fails. The run finishes with the same reply and the same steps.
- A test reads every exported span and finds no member id and, by default, no message text.
- A test turns content on and finds the message text.

## Links

- [OpenTelemetry: OTLP exporter configuration](https://opentelemetry.io/docs/specs/otel/protocol/exporter/)
- [OpenTelemetry: semantic conventions for generative AI](https://opentelemetry.io/docs/specs/semconv/gen-ai/)
