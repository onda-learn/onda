---
title: "ADR-0022: Guard agent replies with marked input and a term check that blocks"
type: adr
id: ADR-0022
template: decision-record
version: 1.4.0
status: accepted
deciders: [Lưu Trọng Hiếu]
created: 2026-12-22
updated: 2026-12-22
related: [README.md, 0004-agent-runtime.md, 0005-language-and-time.md, 0006-agent-runs.md, 0021-agent-telemetry.md, ../features/companion.md]
tags: [agent, guardrails, safety, prompt-injection, lexical]
---

# ADR-0022: Guard agent replies with marked input and a term check that blocks

## Status

**Accepted** by Lưu Trọng Hiếu on 2026-12-22.

This record adds to [ADR-0004](0004-agent-runtime.md), which sets the prompt order, the tool checks and the marking of untrusted content. It replaces no decision.

## Context

An agent talks with a member in free text. The [companion page](../features/companion.md#planned-sensitive-topics) names the topics an agent must not discuss and what it says instead.

- A model follows its prompt most of the time, not every time.
- Text from a member, a document or a tool can carry instructions that try to redirect the model.
- A reply streams to the member in small batches ([ADR-0006](0006-agent-runs.md)).
- Members write in Vietnamese and English ([ADR-0005](0005-language-and-time.md)).

## Decision drivers

1. A check that stops a reply must give the same answer every time and be testable without a model.
2. A new agent or tool must be guarded without remembering to add a call.
3. Each guard result must be visible to the operator without storing the text.

## Options considered

| Option | Advantages | Disadvantages |
| --- | --- | --- |
| **Marking and a term check that blocks, inside the runtime** | Deterministic, free and testable without a model | A term list misses a paraphrase. The list needs upkeep in each language. |
| Prompt rules only | Nothing to build | No evidence when the model ignores a rule |
| A separate guardrail service | Ready-made classifiers | One more service in every installation. Member text leaves the application. |

## Decision

We will mark untrusted text and check terms inside the runtime. The term check can stop a reply.

### One place

1. Every model call passes through one function of the runtime. The term check and the marking run there or in the loop that calls it. No agent or tool calls a guard itself.

### Marking untrusted text

2. That function wraps every member message and every tool result in markers before the call. Text written by Onda passes unmarked.
3. A marker inside member text is neutralized, so text cannot forge one.
4. Marking is not a security boundary. The tool checks of [ADR-0004](0004-agent-runtime.md) and RLS are.

### Term check

5. A term list holds terms per language, each under a topic of the [companion page](../features/companion.md#planned-sensitive-topics). The repository holds the default list as data, not code.
6. Before matching, the check lowercases the text, folds Unicode forms and collapses spacing. It matches whole words. It matches Vietnamese with its diacritics and again without them.
7. The check runs on the member's message before the first model call. On a match, the run makes no model call. It ends with the fixed reply of the matched topic, in the member's interface language.
8. The check runs on the reply as it streams. Each batch is checked together with the text already sent, and a batch that ends inside a word waits for the next one. On a match, the stream stops, and the stored message becomes the fixed reply.
9. A fixed reply is interface text. No model writes it.
10. The check is a pure function. It makes no model call and no database call.

### Record

11. A term check that matches records a verdict on its step: the topic and a fixed code. It stores no matched text.
12. A run with a flagged step is a flagged run. The exported span carries the same verdict ([ADR-0021](0021-agent-telemetry.md)).

## Consequences

### Easier

- A unit test proves each term and each fixed reply without a model.
- A message on a listed topic costs no tokens.
- A new agent is guarded by default, because every call passes through one function.
- Counts of matched topics show what members ask outside the lessons.

### Harder

- A paraphrase passes the term check. The prompt rules and the lesson scope are then the only defence, and nothing records the miss.
- A term can match an innocent sentence and refuse a valid question. Each term needs a counter-example in its tests.
- A reply that matches midway is replaced after the member saw its first words.
- The term list needs a reviewer for each interface language.

## Confirmation

- A unit test feeds each default term to the check, with and without diacritics, and gets its topic. A counter-example for each term passes clean.
- A test sends a listed term as the member's message and finds the fixed reply and no model-call step.
- A test streams a reply whose listed term spans two batches. The member's stored message is the fixed reply.
- A safety set of conversations runs through the same path when a prompt, the term list or a guard changes. A developer runs it, because CI calls no model.

## Links

- [Companion: sensitive topics](../features/companion.md#planned-sensitive-topics)
- [ADR-0004: agent runtime](0004-agent-runtime.md)
