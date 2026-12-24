---
title: "public.companion_memories"
type: data-model
status: draft
created: 2026-12-22
updated: 2026-12-24
related: [README.md, members.md, companion-journal-entries.md, ../../adr/0010-member-rights.md, ../../adr/0017-soft-delete.md, ../../adr/0027-companion-memory.md, ../../features/companion-memory.md]
tags: [data-model, companion, memory]
---

# `public.companion_memories`

One lasting thing that Mây remembers about a member. **Built.**

| Field | Type | Description |
| :---- | :--- | :---------- |
| `id` | `uuid` | Primary key. |
| `member_id` | `uuid` | FK to `public.members`. The member the memory is about. |
| `body` | `text` | The memory, 1 to 300 characters. |
| `created_at`, `updated_at` | Multiple | Audit fields. |
| `is_deleted`, `deleted_at`, `deleted_by` | Multiple | Soft-delete trio. |

## Constraints

- A member has at most 40 memories that are not deleted.

## CRUD permissions

Profile `self-read/self-write`.

| Operation | Who can access | Conditions |
| :--- | :--- | :--- |
| **Create** | Member | Per profile. |
| **Read** | Member | Per profile. Deleted rows are not returned. |
| **Update** | Member | Per profile. `body` and the soft-delete trio only. |
| **Delete** | Member | Soft delete only. |

## Notes

- Mây and its tidy-up write a memory as the member ([ADR-0027](../../adr/0027-companion-memory.md)).
- `public.companion_removed_memories(p_since, p_limit)` returns the caller's own removed memories since an instant, newest first: `body` and `deleted_at` only. A run and the tidy-up call it, as the member.
- No admin reads this table ([Companion memory](../../features/companion-memory.md), [ADR-0010](../../adr/0010-member-rights.md)).
