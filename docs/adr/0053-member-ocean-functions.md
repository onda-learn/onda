---
title: "ADR-0053: Show another member's ocean through functions, not policies"
type: adr
id: ADR-0053
template: decision-record
version: 1.0.0
status: accepted
deciders: [Lưu Trọng Hiếu]
created: 2027-01-01
updated: 2027-01-01
related: [README.md, 0010-member-rights.md, 0045-learning-counts.md, ../data-models/public/course-treasures.md, ../data-models/public/members.md, ../data-models/public/activity-progress.md, ../features/my-ocean.md]
tags: [access, privacy, rewards, members]
---

# ADR-0053: Show another member's ocean through functions, not policies

## Status

**Accepted** by Lưu Trọng Hiếu on 2027-01-01.

Decision 11 of [ADR-0010](0010-member-rights.md) stays: no policy lets a member read another member's progress rows.

## Context

[People](../features/my-ocean.md#people) shows each member's name, avatar, reef and opened treasures to the others. The policies of `members`, `course_treasures` and `activity_progress` return a member's own rows only.

- A reef is derived from progress rows. Those rows also hold the lesson and the time of each step.
- A treasure row holds the course and the date.
- A `members` row holds the status, the admin right and the language.

## Decision drivers

1. A visitor gets only what [the rules](../features/my-ocean.md#who-can-see-it) name.
2. A direct API call meets the same limit as the screen.
3. The reef a visitor sees has as many pieces as the one its owner sees.

## Options considered

| Option | Advantages | Disadvantages |
| :--- | :--- | :--- |
| **Two functions that return the allowed fields** | The policies stay as they are. The answer holds no private field | The rule for a finished lesson runs in SQL for a visitor and in the app for the owner |
| Read policies for every active member | No function | A policy opens whole rows, with lessons, courses and dates |
| Reads through the service client | Reuses the app's own rule | A fault in the app could return any field. [ADR-0002](0002-access-and-realtime.md) gives access to Postgres |
| A stored public profile | Fast reads | A second record to keep in step with progress and treasures |

## Decision

1. One function lists the active members with their newest opened treasures. One returns a single member's ocean.
2. Each function runs with its owner's rights and checks that the caller is active.
3. A reef leaves the database as a number of finished lessons. No lesson id leaves it.
4. The list returns each member's place, never the number of treasures.

## Consequences

### Easier

- A new field reaches visitors only when someone adds it to a function.

### Harder

- A change to the rule for a finished lesson must keep both readers in step.
- The list reads every member on each call. A very large organization may need pages.

## Confirmation

Integration tests check the exact fields of both answers. They read the tables directly as a member and as an admin, and get no row of another member. One test compares the number of pieces with the owner's own reef.

## Links

- [My Ocean](../features/my-ocean.md#who-can-see-it) holds the rules.
- [`public.course_treasures`](../data-models/public/course-treasures.md#functions) holds the functions.
