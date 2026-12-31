---
title: "public.members"
type: data-model
status: draft
created: 2026-12-21
updated: 2027-01-01
related: [README.md, ../../adr/0010-member-rights.md, ../../adr/0017-soft-delete.md, ../../workflows/remove-member.md, ../../adr/0005-language-and-time.md, ../../adr/0048-visitor-language-cookie.md, ../../features/account-access.md]
tags: [data-model, members, access]
---

# `public.members`

One person with an account in the installation. **Built.**

| Field | Type | Description |
| :---- | :--- | :---------- |
| `id` | `uuid` | Primary key. FK to the Supabase Auth user. |
| `status` | `text` | `text` + `CHECK`: `active`, `suspended`. Default `active`. |
| `is_admin` | `boolean` | The Onda admin right. Default `false`. |
| `display_name` | `text` | _Nullable._ The member's name. `NULL` until the member enters it. |
| `nickname` | `text` | _Nullable._ A second, informal name. |
| `locale` | `text` | _Nullable._ Interface language as a language tag. `NULL` means no saved choice. |
| `avatar` | `text` | _Nullable._ The portrait the member picked. `NULL` means no choice yet. |
| `is_deleted`, `deleted_at`, `deleted_by` | Multiple | Soft-delete trio. |
| `created_at`, `updated_at`, `updated_by` | Multiple | Audit fields. `updated_by` is `NULL` for a change made in Studio. |

## Constraints

- The database refuses the deletion of an Auth user who has a row here.
- `display_name` and `nickname` are each 1 to 80 characters when set.
- `avatar` is one of `octopus`, `turtle`, `seal`, `puffer`, `shark`, `jelly`, `penguin`, `otter`, or `NULL`. The names are the filenames under `assets/onda/avatars/`.
- `locale` matches a language tag such as `vi` or `en`. The table holds no list of supported languages.

## CRUD permissions

| Operation | Who can access | Conditions |
| :--- | :--- | :--- |
| **Create** | Server | The system adds the row when Supabase Auth creates the user. |
| **Read** | Member | The member's own row, while the member is active. Two [functions](course-treasures.md#functions) return the name and avatar of other active members. |
| **Update** | Member, Installation operator | A member changes `display_name`, `nickname`, `locale` and `avatar` on their own row. The operator changes `status` and `is_admin` in Studio. |
| **Delete** | Installation operator | Soft delete only, in Studio. |

## Notes

- Every access check reads `status` and `is_admin` from this table ([ADR-0010](../../adr/0010-member-rights.md)).
- A member is active when `status` is `active` and the row is not deleted ([ADR-0017](../../adr/0017-soft-delete.md)).
- The system sets `deleted_at` when the operator sets `is_deleted` in Studio.
- The row and the learning records of a deleted member stay.
- `status` and the soft-delete trio are independent. Suspension is reversible and marks no removal.
- An invited person who has not yet signed in already has a row. Supabase Auth holds the invitation state.
- The saved `locale` comes first in the language order ([ADR-0048](../../adr/0048-visitor-language-cookie.md)).
