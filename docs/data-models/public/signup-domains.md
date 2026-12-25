---
title: "public.signup_domains"
type: data-model
status: draft
created: 2026-12-26
updated: 2026-12-26
related: [README.md, ../../adr/0047-sign-up-as-self-service-invitation.md]
tags: [data-model, access, sign-up]
---

# `public.signup_domains`

One email domain that may sign up. **Built.**

| Field | Type | Description |
| :---- | :--- | :---------- |
| `domain` | `text` | Primary key. The part of an email address after `@`. |
| `created_at` | `timestamptz` | Default `now()`. |

## Constraints

- `domain` is lower case, not empty, with no `@` and no whitespace.

## CRUD permissions

| Operation | Who can access | Conditions |
| :--- | :--- | :--- |
| **Create** | Operator | By hand, in the database. |
| **Read** | Server, Operator | No member and no visitor. |
| **Update** | Operator | By hand, in the database. |
| **Delete** | Operator | Hard delete. |

## Notes

- An empty table closes sign-up ([ADR-0047](../../adr/0047-sign-up-as-self-service-invitation.md)).
- No row is seeded.
