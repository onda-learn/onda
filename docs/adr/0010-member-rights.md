---
title: "ADR-0010: Read member rights from Postgres on every check"
type: adr
id: ADR-0010
template: decision-record
version: 1.4.0
status: accepted
deciders: [Lưu Trọng Hiếu]
created: 2026-12-21
updated: 2026-12-23
related: [README.md, 0002-access-and-realtime.md, 0011-database-clients.md, 0017-soft-delete.md, ../workflows/remove-member.md, ../features/account-access.md, ../features/learning-progress.md, ../workflows/change-member-access.md, ../workflows/change-admin-access.md]
tags: [access, rls, roles, suspension, privacy]
---

# ADR-0010: Read member rights from Postgres on every check

## Status

**Accepted** by Lưu Trọng Hiếu on 2026-12-21.

[ADR-0017](0017-soft-delete.md) extends the meaning of active: the status is `active` and the row is not deleted.

[ADR-0035](0035-member-drafts-and-shared-lessons.md) replaces decision 7: a draft policy checks the lesson's author, not the admin right.

[ADR-0045](0045-learning-counts.md) replaces decision 13: more than one function returns counts.

[ADR-0052](0052-policies-look-up-the-parent-row.md) replaces the second sentence of decision 9: a policy looks up the parent of each row.

## Context

[ADR-0002](0002-access-and-realtime.md) sets fixed roles and makes RLS the judge of each read. It does not say where a role is stored.

- The [account rules](../features/account-access.md) require a revoked right to stop at the next check, even in an open session.
- A Supabase access token lasts one hour by default. PostgREST accepts it until it expires, even after an Auth ban.
- The operator manages rights in Supabase Studio. Onda has no administration screen in v0.1.
- The [progress rules](../features/learning-progress.md) keep a learner's records private from other members, admins included.

## Decision drivers

1. A suspension or a revoked admin right must take effect at once.
2. The operator must change a right in one place.
3. A policy must stay fast as rows accumulate.

## Options considered

| Option | Advantages | Disadvantages |
| --- | --- | --- |
| **A `members` row that every policy reads** | Takes effect at the next request. One row holds both rights. | Each query runs one more lookup |
| Rights in token claims | No lookup | A revoked right lasts until the token expires |
| Supabase Auth ban for suspension | Uses a built-in Studio action | PostgREST still accepts the token. A policy would have to read the Auth schema. |
| Shorter token lifetime | No schema work | Still a delay. Supabase advises against lifetimes under five minutes. |

## Decision

We will keep member rights in a `members` row and read that row in every access check.

### Rights

1. A `members` row, keyed by the Auth user id, holds the member status and the admin flag.
2. A migration creates the trigger that adds this row for each new Auth user.
3. The operator edits the status and the admin flag in Studio.
4. Suspension sets the member status. Onda does not depend on the Supabase Auth ban.
5. The sign-in action signs out a member whose status is not active.

### Policies

6. Two helper functions answer "is the caller active" and "is the caller an admin". Each reads current rows, never a token claim.
7. Every RLS policy on an Onda table calls the active check. Every draft policy also calls the admin check.
8. A policy wraps each helper call in `(select …)`, so Postgres runs it once per query.
9. A helper call takes no column of the row. A policy on a child row filters by the set of allowed parent ids.
10. All active members form one audience in v0.1. They read every published lesson.

### Learning records

11. A member reads their own attempts and progress. No policy grants an admin more.
12. The installation operator keeps database access. The privacy notice says so.
13. Pilot measurement reads counts only, through one SQL function.

## Consequences

### Easier

- The operator suspends a member or revokes an admin right with one edit.
- A direct API call with an old token meets the same rule as a screen.

### Harder

- Every policy depends on the two helpers, so a fault in one affects every table.
- A helper runs with its owner's rights. Its body must return the caller's own status and nothing else.
- A suspended member can still obtain a session from Supabase Auth. The session reads no Onda data.

### Not decided

- Groups and a second audience.
- An Onda screen for managing members.

## Confirmation

- A test revokes the admin flag and repeats a draft edit with the same session. The edit fails, and a published lesson still opens.
- A test suspends a member and repeats a read with the same token. The read returns no row.
- A test creates an Auth user and finds the new `members` row.
- A test acts as an admin and reads no attempt of another member.

## Links

- [Supabase: RLS performance](https://supabase.com/docs/guides/database/postgres/row-level-security-performance)
- [Supabase: sessions](https://supabase.com/docs/guides/auth/sessions)
- [Suspend or reactivate a member](../workflows/change-member-access.md)
