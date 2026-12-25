---
id: 11
type: story
title: "A visitor chooses a language before sign-in"
parent: epic-connect-invited-members
covers: [E08-REQ-37, E08-REQ-38, E08-REQ-39]
okrs: [OKR-5]
invariants: []
context:
  - docs/adr/0048-visitor-language-cookie.md
  - docs/features/account-access.md
  - docs/development-guide/implementation-rules.md
after: [10]
refined: true
hitl: false
risk: low
---

# A visitor chooses a language before sign-in

## Description

A person whose phone is set to English can read the sign-in and sign-up screens in Vietnamese, and the reverse. The browser keeps the choice.

## Requirements

- **E08-REQ-37 — Visitor language:** WHEN a visitor picks a language on the sign-in or sign-up screen, Onda shall show that browser's signed-out screens in that language.
- **E08-REQ-38 — Member choice wins:** WHERE a member has a saved language, Onda shall use the saved language in place of the visitor's choice.
- **E08-REQ-39 — First language:** WHEN a new member has no saved language, Onda shall keep the language the visitor picked on that browser.

## Invariants & Boundaries

- Must not change: the language order for a signed-in member with a saved language.
- Must not change: URLs carry no language code.
- Out: the language of emails.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E08-REQ-37 | Browser in English; visitor picks Vietnamese on sign-in | Sign-in and sign-up read in Vietnamese after a reload | Browser test |
| E08-REQ-37 | No choice made | The browser language applies, then the installation default | Unit test |
| E08-REQ-38 | Visitor choice Vietnamese; member saved English | The member's pages read in English | Unit test |
| E08-REQ-39 | Visitor picks Vietnamese, then signs up | The first-run step reads in Vietnamese | Browser test |
| E08-REQ-37 | A cookie holds an unsupported language | Onda ignores it | Unit test |

Verify: set the browser to English, open the sign-in screen, pick Vietnamese and reload. The screen stays in Vietnamese.

## References

- parent — _bmad-output/initiative-onda-v1/tickets/epic-connect-invited-members/epic-connect-invited-members.md, section Requirements
- adr — docs/adr/0048-visitor-language-cookie.md, section Decision
- design — the `/studio` mocks of the sign-in and sign-up screens
- convention — docs/development-guide/implementation-rules.md
