---
title: "ADR-0030: Hold installation settings in environment variables"
type: adr
id: ADR-0030
template: decision-record
version: 1.4.0
status: accepted
deciders: [Lưu Trọng Hiếu]
created: 2026-12-22
updated: 2026-12-22
related: [README.md, 0005-language-and-time.md, 0008-model-classes.md, 0015-cloud-and-self-hosted.md, 0023-dialogue-model-class.md, ../features/account-access.md]
tags: [settings, configuration, models]
---

# ADR-0030: Hold installation settings in environment variables

## Status

**Accepted** by Lưu Trọng Hiếu on 2026-12-22. It records a choice that the code already makes.

It replaces decisions 4, 6 and 7 of [ADR-0008](0008-model-classes.md) until Onda has a settings screen: the mapping from class to model is an environment variable, with no reasoning level, no backup model and no test screen.

## Context

An installation serves one organization. A few choices differ between installations: which AI models to call, how members sign in, the time zone and the default language.

- [ADR-0008](0008-model-classes.md) planned a settings store and an admin screen for models.
- Onda has no admin screens yet.
- An operator already sets Supabase keys through the environment.

## Decision drivers

1. An operator must configure an installation without a screen.
2. A wrong value must stop the server at start, not fail a member later.
3. A secret must never reach the database or the browser.

## Options considered

| Option | Advantages | Disadvantages |
| --- | --- | --- |
| **Environment variables** | No table, no screen. Works the same on every host. Secrets stay with the host. | A change needs a restart. An admin cannot change a value. |
| A settings table | Changes without a restart | Needs a screen, access rules and a place for secrets |
| A configuration file | Reviewable | One more file to mount and keep out of the image |

## Decision

We will read installation settings from environment variables on the server.

1. One server module reads each setting. No other code reads the variable.
2. A setting with a fixed set of values refuses any other value when the server starts.
3. Model settings name one OpenAI-compatible endpoint, its key, one model for each class and one embedding model. An unset class takes the model of the next stronger class. With no model for the conversation class, AI features do not appear.
4. The sign-in method, the organization's time zone and the default language are settings of this kind.
5. No setting is sent to the browser unless the screen needs its value.
6. The web application and the worker read the same variables.

## Consequences

### Easier

- A fresh installation needs no data to be configured.
- Tests pass a setting as an argument.

### Harder

- An organization cannot change a setting without its operator.
- One endpoint serves every model class. An installation cannot mix providers.
- A settings screen, when built, needs a new decision on where values and secrets live.

## Confirmation

- A test starts the sign-in setting with an unknown value and gets an error.
- A test resolves a class with no model of its own and gets the model of the next stronger class.
- A test renders a lesson with no model configured and finds no companion.

## Links

- [ADR-0008: model classes](0008-model-classes.md)
- [ADR-0005: language and time](0005-language-and-time.md)
