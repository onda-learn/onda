---
title: "ADR-0022: Guard agent replies with a term check that blocks and a model check that flags"
type: adr
id: ADR-0022
template: decision-record
version: 1.4.0
status: accepted
deciders: [Lưu Trọng Hiếu]
created: 2026-12-22
updated: 2026-12-22
related: [README.md, 0004-agent-runtime.md, 0005-language-and-time.md, 0006-agent-runs.md, 0008-model-classes.md, 0021-agent-telemetry.md, ../features/companion.md]
tags: [agent, guardrails, safety, prompt-injection, lexical]
---

# ADR-0022: Guard agent replies with a term check that blocks and a model check that flags

## Status

**Accepted** by Lưu Trọng Hiếu on 2026-12-22.

This record adds to [ADR-0004](0004-agent-runtime.md), which sets the prompt order, the tool checks and the marking of untrusted content. It replaces no decision.

## Context

An agent talks with a member in free text. The [companion page](../features/companion.md#sensitive-topics) names the topics an agent must not discuss and what it says instead.

- A model follows its prompt most of the time, not every time.
- Text from a member, a document or a tool can carry instructions that try to redirect the model.
- A reply streams to the member in small batches ([ADR-0006](0006-agent-runs.md)).
- Members write in Vietnamese and English ([ADR-0005](0005-language-and-time.md)).
- A model that judges text can be wrong in both directions, and each judgment costs a call.

## Decision drivers

1. A check that stops a reply must give the same answer every time and be testable without a model.
2. A check that can be wrong must never decide what a member sees.
3. A new agent or tool must be guarded without remembering to add a call.
4. Each guard result must be visible to the operator without storing the text.

## Options considered

| Option | Advantages | Disadvantages |
| --- | --- | --- |
| **Term check that blocks, model check that flags, both inside the runtime** | The blocking part is deterministic and free. The model part adds reach without the power to refuse. | A term list misses a paraphrase. The list needs upkeep in each language. |
| Model check that blocks | Catches paraphrases | A false verdict refuses a valid question. Each turn waits for a second call. A model outage stops every reply. |
| Prompt rules only | Nothing to build | No evidence when the model ignores a rule |
| A separate guardrail service | Ready-made classifiers | One more service in every installation. Member text leaves the application. |

## Decision

We will guard every agent call in four layers inside the runtime. The term check alone can stop a reply.

### One place

1. Every model call passes through one function of the runtime. The term check, the marking and the model check run there or in the loop that calls it. No agent or tool calls a guard itself.

### Marking untrusted text

2. That function wraps every member message and every tool result in markers before the call. Text written by Onda passes unmarked.
3. A marker inside member text is neutralized, so text cannot forge one.
4. Marking is not a security boundary. The tool checks of [ADR-0004](0004-agent-runtime.md) and RLS are.

### Term check

5. A term list holds terms per language, each under a topic of the [companion page](../features/companion.md#sensitive-topics). The repository holds the default list as data, not code.
6. Before matching, the check lowercases the text, folds Unicode forms and collapses spacing. It matches whole words. It matches Vietnamese with its diacritics and again without them.
7. The check runs on the member's message before the first model call. On a match, the run makes no model call. It ends with the fixed reply of the matched topic, in the member's interface language.
8. The check runs on the reply as it streams. Each batch is checked together with the text already sent, and a batch that ends inside a word waits for the next one. On a match, the stream stops, and the stored message becomes the fixed reply.
9. A fixed reply is interface text. No model writes it.
10. The check is a pure function. It makes no model call and no database call.

### Model check

11. One call of the `light` class ([ADR-0008](0008-model-classes.md)) reads the member's newest message. It starts together with the first model call and does not delay it.
12. One call of the `light` class reads the finished reply beside the member's message.
13. Each call returns a structured verdict: `clean` or `flagged`, with a topic.
14. A verdict never blocks, edits or delays a reply. A failed or unreadable verdict records nothing and is not retried.

### Record

15. Each check that runs records its verdict on its step: the layer, the topic and a fixed code. It stores no matched text.
16. A run with a flagged step is a flagged run. The exported span carries the same verdict ([ADR-0021](0021-agent-telemetry.md)).

## Consequences

### Easier

- A unit test proves each term and each fixed reply without a model.
- A message on a listed topic costs no tokens.
- A new agent is guarded by default, because every call passes through one function.
- Flag counts show which topics the term list misses.

### Harder

- A paraphrase passes the term check. The prompt rules and the lesson scope are then the only defence, and the model check can only report it.
- A term can match an innocent sentence and refuse a valid question. Each term needs a counter-example in its tests.
- A reply that matches midway is replaced after the member saw its first words.
- The model check adds two `light` calls to each run.
- The term list needs a reviewer for each interface language.

### Not decided

- Whether an organization can add terms of its own, and where it edits them.
- Whether a flagged reply should later be withheld. That needs measured error rates first.
- A check of tool arguments and of document text at ingestion.

## Confirmation

- A unit test feeds each default term to the check, with and without diacritics, and gets its topic. A counter-example for each term passes clean.
- A test sends a listed term as the member's message and finds the fixed reply and no model-call step.
- A test streams a reply whose listed term spans two batches. The member's stored message is the fixed reply.
- A test makes the model check fail. The run finishes with the same reply.
- A safety set of conversations runs through the same path when a prompt, the term list or a guard changes. A developer runs it, because CI calls no model.

## Links

- [Companion: sensitive topics](../features/companion.md#sensitive-topics)
- [ADR-0004: agent runtime](0004-agent-runtime.md)
