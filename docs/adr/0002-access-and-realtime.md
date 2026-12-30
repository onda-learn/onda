---
title: "ADR-0002: Enforce access in Postgres and send realtime through Broadcast"
type: adr
id: ADR-0002
template: decision-record
version: 1.4.0
status: accepted
deciders: [Lưu Trọng Hiếu]
created: 2026-12-20
updated: 2026-12-20
related: [README.md, 0001-nextjs-and-supabase.md, 0003-file-storage.md, 0004-agent-runtime.md, 0010-member-rights.md, 0018-integration-tests.md]
tags: [access, rls, roles, realtime]
---

# ADR-0002: Enforce access in Postgres and send realtime through Broadcast

## Status

**Accepted** by Lưu Trọng Hiếu on 2026-12-20.

[ADR-0010](0010-member-rights.md) stores the roles and sets one audience for v0.1. Groups and channels wait for a later release. [ADR-0018](0018-integration-tests.md) names the test tool.

[ADR-0052](0052-policies-look-up-the-parent-row.md) replaces the set filter in decision 2: a policy looks up the parent of each row.

## Context

[ADR-0001](0001-nextjs-and-supabase.md) makes Row Level Security (RLS) the judge of who can read data. It also selects Supabase Broadcast for live progress, group study and quiz contests.

- A policy runs for every candidate row, so its shape decides how a list performs as data grows.
- The RLS of a table does not cover a Broadcast message. Supabase checks policies on `realtime.messages` instead.
- A small organization has no one to maintain a detailed permission system.

## Decision drivers

1. A missing check in a screen must not expose data.
2. A list must stay usable as attempts and answers accumulate.
3. An administrator must understand who can do what.

## Options considered

| Topic | Option | Advantages | Disadvantages |
| --- | --- | --- | --- |
| Roles | **Fixed roles in code** | Simple to explain and test | An organization cannot shape its own roles |
| Roles | Custom roles and permissions | Fits any organization chart | More tables, screens and tests before anyone needs them |
| Live updates | **Broadcast** | One send reaches all subscribers | Each topic needs its own policy |
| Live updates | Postgres Changes | Less setup | Supabase checks access per subscriber for each change |

## Decision

We will use a few fixed roles, RLS policies that filter by set, and private Broadcast channels.

1. **Roles.** Code defines the roles. The features pages name them. Groups decide which content a member sees.
2. **Policies.** A policy finds the allowed ids once per query, then filters by that set. It never calls a function that takes a column of the row.
3. **Writes.** The server checks the role and the business rule before it writes. RLS stays on as the second check.
4. **Channels.** Every channel is private. Its policy on `realtime.messages` repeats the full read rule of the data it carries.
5. **Senders.** Only the server and the database send Broadcast messages. A browser may publish its own Presence and nothing else.
6. **Quiz answers.** A message never carries the correct answer before the round closes. Postgres holds the contest state, and a client reloads it after a reconnect.
7. **Client.** Each page shares one realtime client, which sends a fresh token before the old one expires.

## Consequences

### Easier

- A coach, a screen and an API call all meet the same read rule.
- Contests and progress share one way to send live updates.

### Harder

- Each read rule exists twice when its data is also broadcast. Tests must cover both.
- Supabase [caches channel access](https://supabase.com/docs/guides/realtime/authorization) until the client sends a new token. A removed member can receive messages until then.
- An organization that needs a custom role must wait for a later decision.

## Confirmation

- Tests act as each role and prove that it cannot read another group's rows or join its channel.
- A test loads a realistic number of attempts and compares list times with RLS on and off.

## Links

- [Supabase: RLS performance](https://supabase.com/docs/guides/database/postgres/row-level-security-performance)
- [Supabase: Broadcast and Postgres Changes](https://supabase.com/docs/guides/realtime/subscribing-to-database-changes)
