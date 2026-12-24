---
title: "public.companion_journal_entries"
type: data-model
status: draft
created: 2026-12-22
updated: 2026-12-24
related: [README.md, members.md, companion-memories.md, agent-messages.md, ../../adr/0005-language-and-time.md, ../../adr/0010-member-rights.md, ../../adr/0017-soft-delete.md, ../../adr/0027-companion-memory.md, ../../features/companion-memory.md]
tags: [data-model, companion, memory]
---

# `public.companion_journal_entries`

Mây's short account of one member's conversations on one day. **Built.**

| Field | Type | Description |
| :---- | :--- | :---------- |
| `id` | `uuid` | Primary key. |
| `member_id` | `uuid` | FK to `public.members`. The member the entry is about. |
| `day` | `date` | The day of the conversations, in the organization's time zone. |
| `title` | `text` | What the day was about, 1 to 80 characters. |
| `body` | `text` | The account, 1 to 600 characters. |
| `read_through_seq` | `bigint` | The `seq` of the last message of `public.agent_messages` that the tidy-up had read when it wrote the entry. |
| `created_at`, `updated_at` | Multiple | Audit fields. |
| `is_deleted`, `deleted_at`, `deleted_by` | Multiple | Soft-delete trio. |

## Constraints

- `unique (member_id, day)`.

## CRUD permissions

Profile `self-read/self-write`.

| Operation | Who can access | Conditions |
| :--- | :--- | :--- |
| **Create** | Member | Per profile. |
| **Read** | Member | Per profile. A deleted row is returned, so the tidy-up finds where it stopped. The profile lists live entries only, never a deleted row or a `-` placeholder. |
| **Update** | Member | Per profile. `title`, `body`, `read_through_seq` and the soft-delete trio only. |
| **Delete** | Member | Soft delete only. |

## Notes

- The tidy-up writes an entry as the member, and starts after the highest `read_through_seq` of that member, deleted rows included ([ADR-0027](../../adr/0027-companion-memory.md)).
- A day whose text the tidy-up could not keep gets a deleted row with `-` as `title` and `body`. It holds only where the tidy-up stopped.
- A deleted entry keeps its day. A later tidy-up of that day changes only its `read_through_seq`.
- No admin reads this table ([Companion memory](../../features/companion-memory.md), [ADR-0010](../../adr/0010-member-rights.md)).
