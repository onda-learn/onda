---
title: "ADR-0023: Name the conversation class `dialogue`"
type: adr
id: ADR-0023
template: decision-record
version: 1.4.0
status: accepted
deciders: [Lưu Trọng Hiếu]
created: 2026-12-22
updated: 2026-12-22
related: [README.md, 0004-agent-runtime.md, 0008-model-classes.md]
tags: [model-classes, naming, agents]
---

# ADR-0023: Name the conversation class `dialogue`

## Status

**Accepted** by Lưu Trọng Hiếu on 2026-12-22.

This record replaces the name `coach` in [ADR-0008](0008-model-classes.md). Every other decision of ADR-0008 stands.

## Context

ADR-0008 names four model classes. Three are named for a kind of work: `light`, `tool-heavy` and `reasoning`. The fourth, `coach`, is named for one agent.

- A class is a setting that an administrator maps to a model.
- More than one agent can hold a live conversation with a person.
- No code uses a class name yet.

## Decision drivers

1. A class name must tell an administrator what kind of model to choose.
2. A second agent that talks with people must not need a new class.
3. An organization must be able to give live conversation its own model, because its call volume grows with the number of learners and a person waits for each reply.

## Options considered

| Option | Advantages | Disadvantages |
| --- | --- | --- |
| **Keep the class, name it `dialogue`** | Named for the work, like the others. One class for every agent that converses. | One more setting than three classes |
| Keep `coach` | No change | Named for one agent. A second conversing agent would use a class named for another. |
| Merge it into `tool-heavy` | Three classes | Learner conversation and lesson drafting would share one model, at one price and one speed |

## Decision

We will name the class for live conversation with a person `dialogue`.

1. `dialogue` takes the place of `coach` in the order of ADR-0008: `light`, `dialogue`, `tool-heavy`, `reasoning`.
2. An unset `dialogue` uses `tool-heavy`, as `coach` did.
3. The main loop of a run that converses with a person uses `dialogue`. Any other main loop uses `tool-heavy`.
4. The settings screen tests tool calls for `dialogue`, as it did for `coach`.

## Consequences

### Easier

- The four names describe four kinds of work.
- An organization with one model sets `reasoning` alone and gets it for every class.

### Harder

- ADR-0008 and this record must be read together.

## Confirmation

- A search of the code finds no class named `coach`.
- A test leaves `dialogue` unset and finds that a conversation run uses the `tool-heavy` model.

## Links

- [ADR-0008: model classes](0008-model-classes.md)
