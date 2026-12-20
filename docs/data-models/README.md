---
title: "Data Models — index"
type: index
status: accepted
created: 2026-12-20
updated: 2026-12-20
related: [../README.md, ../adr/0001-nextjs-and-supabase.md]
tags: [index, data-model, schema]
---

# Data Models

These pages hold the contract for Onda's Postgres tables. Migrations hold the SQL that implements it.

## Schemas

No schema is designed yet. Add a row here with the first one.

| Schema | Reference | Status | Description |
| --- | --- | --- | --- |

Status is `Draft`, `Designed` or `Built`. `Built` means a merged migration creates it.

## Layout

- Use one folder per schema and one file per table, such as `learning/lesson-attempts.md` for `learning.lesson_attempts`.
- Use kebab-case paths. Keep SQL names unchanged in the text.
- Skip schemas that Supabase owns, such as `auth`, `storage` and `realtime`.

**Schema `README.md`:** purpose, table index, a diagram of the relationships, and the rules its tables share.

**Table page**, in this order:

1. One sentence that says what a row is.
2. Fields: name, type, description.
3. Constraints.
4. Access: who can create, read, update and delete, and under which conditions.
5. Notes, when a reader needs them.

## Rules for every table

- [ADR-0001](../adr/0001-nextjs-and-supabase.md) sets two limits: RLS decides who can read data, and no table carries a tenant identifier.
- Change the page and its migration in the same pull request.
- Put the reason behind a design in an [ADR](../adr/README.md) and link to it.
