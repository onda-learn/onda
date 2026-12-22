---
title: "ADR-0024: Give agents skills as instruction files that unlock tools"
type: adr
id: ADR-0024
template: decision-record
version: 1.4.0
status: proposed
deciders: [Lưu Trọng Hiếu]
created: 2026-12-22
updated: 2026-12-22
related: [README.md, 0004-agent-runtime.md, 0006-agent-runs.md, 0008-model-classes.md, 0021-agent-telemetry.md, 0022-agent-reply-guardrails.md]
tags: [agent, skills, prompt, tools, prompt-cache]
---

# ADR-0024: Give agents skills as instruction files that unlock tools

## Status

**Proposed** on 2026-12-22.

This record adds to decisions 1 to 3 of [ADR-0004](0004-agent-runtime.md), which say that an agent lists skills, that a skill is a `SKILL.md` file with no script, and where the skill list sits in the prompt. It replaces no decision.

## Context

A skill is a method an agent follows for one kind of task, such as guiding a learner with questions. ADR-0004 names skills and leaves their mechanism open.

- An agent needs a method only for some turns. A method in every prompt costs tokens on every call.
- A provider caches the front of a prompt. A front that changes between calls loses the cache.
- A small model decides less reliably than a large one when to load a method.
- Many entry points already state the task: a learner who taps a hint has asked for a hint.
- A reply must be traceable to the exact instructions behind it.
- Skill files in the public Agent Skills format already exist and can be reused.

## Decision drivers

1. A skill must never give an agent a tool or a right it did not have.
2. The front of the prompt must stay identical across the calls of a run.
3. Loading a method must not cost the learner a model round trip when the task is already known.
4. A changed skill must be visible on every run it touched, without anyone remembering to raise a number.

## Options considered

| Option | Advantages | Disadvantages |
| --- | --- | --- |
| **Skill files with an index in the prompt, loaded by a tool or by the entry point** | Tokens only when needed. The front of the prompt is stable. A known task needs no extra call. | A loader, a guard rule and a check in CI to maintain |
| Every method inside the agent's system prompt | Nothing to build | Every call pays for every method. One long prompt is hard to review and to test in parts. |
| Loaded by the model only | One path | A hint waits for an extra model call. A small model may skip the load. |
| Skills that carry scripts | A skill can do work itself | A script runs outside the tool checks of ADR-0004 |

## Decision

We will keep each skill as an instruction file in the repository, list its description in the prompt, and load its body by a guarded tool or by the entry point that started the run.

### The file

1. A skill is a folder with a `SKILL.md`. Its front matter follows the [Agent Skills specification](https://agentskills.io/specification): `name`, equal to the folder name, and `description`, which says what the skill holds and when to load it.
2. A skill may name tools in `metadata.tools`. It carries no script and no executable file.
3. A skill is written in English. It never sets the language of a reply ([ADR-0005](0005-language-and-time.md)).
4. An agent's declaration lists skills by name only. The description has one copy, in the skill's own file.

### What a skill can reach

5. A skill unlocks only tools that its agent already lists and that the member's rights allow. A skill never widens an agent.
6. Every tool of an agent is in the model's tool list from the first call of a run, and the list never changes during the run.
7. The guard refuses a tool that a skill names until that skill is loaded in the conversation. The refusal names the skill to load.

### Loading

8. The prompt holds an index: one line per skill of the agent, taken from each description. The index is part of the agent's definition.
9. `load_skill` is a `read` tool. It returns the body of one skill that the agent lists and refuses any other name.
10. An entry point may name a skill when it starts a run. The runtime then loads that skill before the first model call, as a recorded step, with no model call spent on choosing it.
11. A loaded skill's body enters the conversation as a tool result. It never enters the system text.

### The record

12. The system text holds the definition only: the shared rules, the agent's prompt, the skill index and the tool list. The conversation and every other changing part travel as messages.
13. Each run stores the agent's key and a hash of that definition.
14. Each load is a step that stores the skill's name and a hash of its body. A skill has no version number to maintain.

### Checks

15. CI fails when a skill folder holds a script, when a name differs from its folder, when an agent lists a missing skill, or when a skill names a tool its agent does not list.

## Consequences

### Easier

- A method costs tokens only on the turns that use it.
- A hint or another known task starts with its method already loaded.
- Any run can be tied to the exact prompt and skill text behind it.
- A skill written for another tool that reads Agent Skills can be adapted with little change.

### Harder

- Two ways to load a skill must behave the same and be tested the same.
- A tool that waits for its skill can confuse a model. The refusal text must tell it what to do.
- A skill body arrives as a tool result, among text the model is told to distrust. The marking of [ADR-0022](0022-agent-reply-guardrails.md) must label it as Onda's own text.
- A reused skill needs editing to fit the agent's voice and the product rules before it ships.

### Not decided

- Whether an organization can write skills or coaching notes of its own, and how such text is kept from overriding the shared rules.
- Whether a skill carries its own test conversations.

## Confirmation

- A test starts a run with a named skill and finds its load step before the first model call, with no model call between them.
- A test calls `load_skill` with a name outside the agent's list and is refused.
- A test calls a skill's tool before the skill is loaded and is refused, then loads the skill and succeeds.
- A test compares the system text and the tool list across every call of a run and finds them identical.
- A test edits one word of a skill and finds a different hash on the next load step.
- The CI check of decision 15 fails on a fixture for each of its four cases.

## Links

- [Agent Skills specification](https://agentskills.io/specification)
- [ADR-0004: agent runtime](0004-agent-runtime.md)
