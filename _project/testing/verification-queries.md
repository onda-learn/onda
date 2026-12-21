---
title: "Manual Testing — Verification Queries Against Onda's Database"
type: reference
status: draft
created: 2026-12-21
updated: 2026-12-21
related:
  - environment.md
tags: [testing, manual-tester, sql, verification, triangulation]
---

# Verification Queries

The UI is a rendering of the truth, not the truth. These are the read-only queries that
give a second, independent signal — the database itself — for any claim a session makes
about what an action actually did. Column and table names below should be taken directly
from the migration files; if a query in this doc ever stops matching a migration, the
migration wins — fix this doc, don't fix the assumption.

## 1. How to connect

```bash
psql postgresql://postgres:postgres@127.0.0.1:54322/postgres
```

The string is `[database].psql_url` in `environment.toml`.

**This connection is read-only for a testing session — SELECT only, no exceptions.**
Reason: the local database is _state_, not scratch space. If a session mutates a row to
"help" reproduce something, the next thing anyone observes — including the same
session's own later checks — is partly the tester's doing, not the product's. That
collapses the entire point of using the DB as an independent oracle. If a test needs
different data, drive it through the app (or ask for the project's database reset command), never through a
manual `UPDATE`.

## 2. Schema map

| Schema | Tables | Notes |
| --- | --- | --- |
| `public` | `members`, `lessons`, `lesson_activities`, `quiz_questions`, `quiz_question_keys`, `lesson_sources`, `files`, `question_attempts`, `activity_progress`, `courses`, `lectures`, `lecture_lessons` | Contracts in `docs/data-models/public/`. |
| `private` | helper functions only | No tables. |
| `auth` | `users` | Managed by Supabase. Join on `members.id = auth.users.id` for the email. |

Not built yet: rewards, enrollment, conversations, documents.

## 3. Queries by intent

Replace `:email` and `:title` with literals. Check column names against `docs/data-models/public/` if a query fails.

### Q1 — Seeded lessons and their activities

```sql
select l.id, l.title, l.status, a.position, a.kind, a.id as activity_id
from public.lessons l join public.lesson_activities a on a.lesson_id = l.id
where l.deleted_at is null order by l.title, a.position;
```

### Q2 — A member's attempts, newest first ("did my Check land?")

```sql
select qa.id, qa.question_id, qa.is_correct, qa.created_at
from public.question_attempts qa
join auth.users u on u.id = qa.member_id
where u.email = :email order by qa.created_at desc limit 10;
```

### Q3 — A member's progress in one lesson

```sql
select a.position, a.kind, p.created_at
from public.activity_progress p
join public.lesson_activities a on a.id = p.activity_id
join public.lessons l on l.id = a.lesson_id
join auth.users u on u.id = p.member_id
where u.email = :email and l.title = :title order by a.position;
```

### Q4 — Counts for one member (silent-failure oracle; run before and after an action)

```sql
select (select count(*) from public.question_attempts qa where qa.member_id = u.id) as attempts,
       (select count(*) from public.activity_progress p where p.member_id = u.id) as progress
from auth.users u where u.email = :email;
```

### Q5 — A member's saved profile

```sql
select m.display_name, m.locale, m.status, m.is_admin, m.deleted_at
from public.members m join auth.users u on u.id = m.id where u.email = :email;
```

## 4. Tips

- `psql` connects as `postgres`, which bypasses RLS. A row visible here says nothing about what a member can read; judge access from the app.
- Attempts are append-only. A retry adds a row; nothing updates one.
- A wrong answer still counts toward quiz completion: a quiz is complete when every question has at least one attempt.
- Compare counts before and after an action, never absolute numbers: earlier sessions leave rows.
