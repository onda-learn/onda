---
title: "ADR-0048: Keep a visitor's language in a cookie"
type: adr
id: ADR-0048
template: decision-record
version: 1.0.0
status: proposed
deciders: [Lưu Trọng Hiếu]
created: 2026-12-26
updated: 2026-12-26
related: [README.md, 0005-language-and-time.md, ../features/account-access.md]
tags: [i18n, language, access]
---

# ADR-0048: Keep a visitor's language in a cookie

## Status

**Proposed** on 2026-12-26. The maintainer approved the behavior. This record proposes the mechanism.

It refines decision 1 of [ADR-0005](0005-language-and-time.md).

## Context

[ADR-0005](0005-language-and-time.md) takes the interface language from the member's saved choice, then from the browser. A person [chooses a language before sign-in](../features/account-access.md#language-before-sign-in), and no member row exists to hold that choice.

- Many phones are set to English while their owner reads Vietnamese.
- URLs carry no language code.

## Decision drivers

1. The choice must hold across the sign-in, sign-up and first-run pages.
2. The server renders the page, so it must read the choice on the first request.
3. A member's saved language must stay the first source.

## Options considered

| Option | Advantages | Disadvantages |
| --- | --- | --- |
| **A cookie** | The server reads it on every request. No table and no session. | One value per browser, not per person. |
| Browser storage | No cookie | The server cannot read it, so the first paint is in the wrong language. |
| A language code in the URL | Shareable | ADR-0005 forbids it. Every link would carry it. |

## Decision

We will keep the visitor's choice in one cookie.

1. The cookie holds a supported language code and nothing else. An unsupported value is ignored.
2. The language order is the member's saved choice, the cookie, the browser's language, then the installation default.
3. One server module names the cookie and reads it.
4. Completing the first run saves the cookie's language to a member who has none saved.
5. A member who changes language also sets the cookie, so the pages after sign-out stay in that language.

## Consequences

### Easier

- The signed-out pages need no member and no database read to choose a language.

### Harder

- Two people on one browser share the choice until one signs in.
- The cookie is one more value to keep in step with the saved language.

## Confirmation

- A unit test resolves the language with a cookie and a different browser language, and gets the cookie's.
- A unit test resolves with a saved language and a different cookie, and gets the saved one.
- A browser test picks a language on the sign-in page, reloads and reads the page in that language.

## Links

- [ADR-0005: language and time](0005-language-and-time.md)
