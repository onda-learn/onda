---
title: "public.agent_conversations"
type: data-model
status: draft
created: 2026-12-22
updated: 2026-12-22
related: [README.md, members.md, lessons.md, agent-messages.md, agent-runs.md, ../../adr/0006-agent-runs.md, ../../adr/0010-member-rights.md, ../../features/companion.md]
tags: [data-model, agent, conversations]
---

# `public.agent_conversations`

One thread between a member and an agent. **Built.**

| Field | Type | Description |
| :---- | :--- | :---------- |
| `id` | `uuid` | Primary key. |
| `member_id` | `uuid` | FK to `public.members`. The member the thread belongs to. |
| `agent_key` | `text` | The key of the agent's declaration. |
| `lesson_id` | `uuid` | _Nullable._ FK to `public.lessons`. `NULL` for a thread that belongs to no lesson. |
| `created_at`, `updated_at` | Multiple | Audit fields. |

## Constraints

- `unique (member_id, agent_key, lesson_id)`.
- At most one row for each `(member_id, agent_key)` has no lesson.

## CRUD permissions

Profile `self-read/server-write`.

| Operation | Who can access | Conditions |
| :--- | :--- | :--- |
| **Create** | Server | Per profile. |
| **Read** | Member | Per profile. |
| **Update** | Server | Per profile. |
| **Delete** | Never | No removal is defined. |

## Notes

- No admin reads this table ([Companion](../../features/companion.md), [ADR-0010](../../adr/0010-member-rights.md)).
- The system creates the row with the member's first message. The first meeting creates the conversation outside lessons with the greeting's run, so a member with that row is never met again ([Companion](../../features/companion.md#the-first-meeting)).
