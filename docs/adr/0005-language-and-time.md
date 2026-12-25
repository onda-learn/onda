---
title: "ADR-0005: Keep interface language, content language and time zone separate"
type: adr
id: ADR-0005
template: decision-record
version: 1.5.0
status: accepted
deciders: [Lưu Trọng Hiếu]
created: 2026-12-20
updated: 2026-12-26
related: [README.md, 0001-nextjs-and-supabase.md]
tags: [i18n, language, time-zone]
---

# ADR-0005: Keep interface language, content language and time zone separate

## Status

**Accepted** by Lưu Trọng Hiếu on 2026-12-20.

The first release ships Vietnamese and English, through next-intl without locale routing. The [architecture spine](../../_bmad-output/initiative-onda-v1/arch-spine-onda-v1/arch-spine-onda-v1.md#invariants-and-decisions) records this as AD-12.

## Context

Onda targets organizations in more than one country. A team can mix people who read different languages.

- The interface, a lesson and a member can each use a different language.
- Team streaks and reminders depend on when a day starts.
- Text search and AI replies need to know the language of the content.

## Decision drivers

1. Adding a language must not require a change to each screen.
2. All members of a team must agree on which day a streak counts.
3. A member must be able to change language without help.

## Options considered

| Topic | Option | Advantages | Disadvantages |
| --- | --- | --- | --- |
| Interface text | **Message files from the first screen** | A new language is a new file | Each text needs a key |
| Interface text | Add translation later | Faster first screens | Every screen changes later |
| Day boundary | **The organization's time zone** | One shared day for a team | Unusual hours for members in distant zones |
| Day boundary | Each member's time zone | Fair to each person | Teammates can disagree on the current day |

## Decision

We will treat interface language, content language and time zone as three independent settings.

1. **Interface language** belongs to the member. The first visit uses the browser's language. If Onda does not support it, the organization's default applies. A cookie keeps a choice made [before sign-in](../features/account-access.md#language-before-sign-in). The order is the member's saved choice, the cookie, the browser's language, then the default.
2. **Content language** belongs to each lesson and document. A coach replies in the language of the member's question.
3. **Time zone** belongs to the organization. It sets the start of a day and the hours for reminders.
4. The database stores every moment in UTC. Screens convert it for display.
5. Interface text lives in message files. URLs carry no language code.
6. Screens format dates and numbers with the browser's `Intl` functions.

## Consequences

### Easier

- Contributors can add a language without changing screens.
- A streak has one clear rule for the whole team.

### Harder

- Each new interface text needs an entry in every supported language.
- A member far from the organization's time zone can see a day change at an unusual hour.
- The coach can answer in one language from a document in another, so a reader may not be able to check the source.

### Not decided

- The interface languages for the first release.
- Text search settings for each content language. Vietnamese needs a test with real documents.

## Confirmation

- A check in continuous integration fails when a message file lacks a key.
- A test proves that two members in different time zones see the same streak day.

## Links

- [Research plan: Behavioral Science](../research/README.md#02-behavioral-science)
