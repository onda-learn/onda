---
title: "ADR-0052: Look up the parent of each row in a policy"
type: adr
id: ADR-0052
template: decision-record
version: 1.0.0
status: accepted
deciders: [Lưu Trọng Hiếu]
created: 2026-12-30
updated: 2026-12-31
related: [README.md, 0002-access-and-realtime.md, 0010-member-rights.md, 0040-course-gate.md]
tags: [access, rls, performance]
---

# ADR-0052: Look up the parent of each row in a policy

## Status

**Accepted** by Lưu Trọng Hiếu on 2026-12-31.

It replaces the set filter in decision 2 of [ADR-0002](0002-access-and-realtime.md) and the second sentence of decision 9 of [ADR-0010](0010-member-rights.md).

## Context

A policy on a part of a lesson compared the row's lesson id with the set of all readable lessons. [ADR-0040](0040-course-gate.md) later added a check that runs for each shared lesson. Postgres then ran that check for every shared lesson before it returned one row.

With about 9,500 lessons, reading one quiz question by id took 221 ms. With a lookup of its one lesson, it took 0.1 ms.

## Decision drivers

1. The time to read one row must not grow with the number of lessons.
2. A read of many rows must stay as fast as it was.
3. Who can read what must not change.

## Options considered

| Option | Advantages | Disadvantages |
| --- | --- | --- |
| **`exists` on the parent's id** | One index lookup for a row. Postgres can still build the set when a query reads most of the table. | The policy names its own table in the subquery |
| The set of allowed parent ids | One set serves a whole-table read | One row pays for every parent |
| A function that takes the parent's id | Short policies | It hides the parent's own policy, and Postgres cannot turn it into a set |

## Decision

We will look up the parent row by its id with `exists`.

1. A policy that depends on a parent row tests `exists` on that parent, matched by the id in the row.
2. The subquery reads the parent as the caller, so the parent's own policy still applies.
3. A policy can compare with a set when an index bounds the set to the caller's own rows, such as their drafts.

## Consequences

### Easier

- A read by id or by lesson costs the same on a small and a large installation.

### Harder

- Every column of the outer row in the subquery needs its table name. An unqualified name can bind to the parent.

## Confirmation

- A schema test rejects a policy that lists lessons, except the caller's own drafts.
- The access tests of lessons and courses pass unchanged.

## Links

- [ADR-0002: access and realtime](0002-access-and-realtime.md)
- [ADR-0010: member rights](0010-member-rights.md)
- [ADR-0040: course gate](0040-course-gate.md)
