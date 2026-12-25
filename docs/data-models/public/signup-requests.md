---
title: "public.signup_requests"
type: data-model
status: draft
created: 2026-12-26
updated: 2026-12-26
related: [README.md, ../../adr/0047-sign-up-as-self-service-invitation.md]
tags: [data-model, access, sign-up]
---

# `public.signup_requests`

The last accepted sign-up request of one email address. **Built.**

| Field | Type | Description |
| :---- | :--- | :---------- |
| `email` | `text` | Primary key. The address in lower case. |
| `requested_at` | `timestamptz` | Time of the last accepted request. Default `now()`. |

## CRUD permissions

| Operation | Who can access | Conditions |
| :--- | :--- | :--- |
| **Create** | Server | No member and no visitor. |
| **Read** | Server | No member and no visitor. |
| **Update** | Server | No member and no visitor. |
| **Delete** | Never | The server has no delete right. |

## Notes

- The table throttles sign-up, which needs no session ([ADR-0047](../../adr/0047-sign-up-as-self-service-invitation.md)).
- The system records each request atomically ([ADR-0047](../../adr/0047-sign-up-as-self-service-invitation.md)).
