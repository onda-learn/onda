---
title: "ADR-0008: Match each kind of work to a model class"
type: adr
id: ADR-0008
template: decision-record
version: 1.4.0
status: accepted
deciders: [Lưu Trọng Hiếu]
created: 2026-12-20
updated: 2026-12-23
related: [README.md, 0004-agent-runtime.md, 0006-agent-runs.md, 0007-document-ingestion.md]
tags: [ai, models, byok, settings]
---

# ADR-0008: Match each kind of work to a model class

## Status

**Accepted** by Lưu Trọng Hiếu on 2026-12-20.

[ADR-0030](0030-settings-in-environment.md) replaces decisions 4, 6 and 7 until Onda has a settings screen: environment variables map a class to a model.

This record replaces decisions 9 and 10 of [ADR-0004](0004-agent-runtime.md), which set and tested one chat model.

[ADR-0023](0023-dialogue-model-class.md) renames the class `coach` to `dialogue`.

[ADR-0036](0036-image-model.md) adds the optional setting `image`.

## Context

Onda's work needs different levels of model. Drafting a lesson is harder than naming a conversation, and one agent can do both in a single run.

A member sees an agent as a name and a voice. That identity says nothing about how hard a step is.

The kinds of work will grow with each feature. Each organization pays for its own models, or runs them on its own hardware.

## Decision drivers

1. Spend on a strong model only where the work needs it.
2. New work must not add a setting for administrators.
3. A small organization must be able to start with few settings.

## Options considered

| Option | Advantages | Disadvantages |
| --- | --- | --- |
| **Work maps to a class, and a class maps to a model** | Work can grow freely while the settings stay the same | Code must choose a class for each kind of work |
| A model setting for each kind of work | Full control | Every feature adds a setting |
| A model for each agent | Easy to explain | One agent pays the same price for simple and hard steps |

## Decision

We will map work to a model class in code, and map each class to a model in settings. An agent never names a class or a model.

### Classes

The classes run from the least to the most capable model:

| Class | Used for | If unset |
| --- | --- | --- |
| `light` | Small, quick work: titles and summaries | Uses `coach` |
| `coach` | Dialogue with a learner: answers, hints and review questions | Uses `tool-heavy` |
| `tool-heavy` | Work that chooses tools over several steps | Uses `reasoning` |
| `reasoning` | Careful judgment or long writing, such as a lesson draft | Required |

An unset class takes the model of the next stronger class. Work never moves to a weaker model by default.

The order guides an administrator's choice. Onda does not enforce it, because no single measure ranks all models.

Two settings sit beside the classes, because they depend on what a model can accept:

- `embedding` serves document ingestion and search queries. It is required. [ADR-0007](0007-document-ingestion.md) owns its rules.
- `vision` takes an image that the model of a class cannot read. If it is unset, Onda refuses that image with a clear message.

### Rules

1. The list of work is open. Each tool and each runtime step declares its class where the code defines it.
2. A run's main loop uses one class from start to end: `coach` for a coaching conversation, `tool-heavy` for any other. Before a call, the runtime cannot know whether the model will choose a tool or reply.
3. Work for another class runs inside a tool or as a separate runtime step. A model cannot ask for a stronger class.
4. Each class setting holds a provider, a model, a reasoning level and an optional list of backup models for outages.
5. No backup model is set by default. A backup on another provider receives the organization's data, so an administrator must choose it.
6. An administrator can set a model for every class, including the optional ones. A member sees no model setting.
7. The settings screen shows the model that each class uses, set or inherited. It tests that model for every class it serves: tool calls for `coach` and `tool-heavy`, and structured output for `light`.
8. Each recorded step stores its class, the model that answered and its token counts.

## Consequences

### Easier

- A new feature or agent works with the existing settings.
- An organization can change the model of one class without changing code.

### Harder

- Each class needs its own small evaluation set. Reliable tool calls matter more than benchmark rank for `tool-heavy`.
- Documents can reach more than one provider. The settings screen must show which provider receives the data of each class.
- An installation with only the required models pays the `reasoning` price for small work too.
- A wrong class wastes money or lowers quality, and only evaluation shows it.

## Confirmation

- A fresh installation works with only `reasoning` and `embedding` set.
- A test clears each class in turn and checks that its work uses the next stronger class.
- A test runs one request that uses two classes, and the recorded steps show both models.
- A lint rule rejects a model name outside the settings module, `server/agents/gateway.ts`. Tests, evals and scripts are exempt.
