---
title: "ADR-0032: Let the service client read removed lessons for rewards and store review ratings"
type: adr
id: ADR-0032
template: decision-record
version: 1.4.0
status: accepted
deciders: [Lưu Trọng Hiếu]
created: 2026-12-22
updated: 2026-12-22
related: [README.md, 0010-member-rights.md, 0011-database-clients.md, 0017-soft-delete.md, 0026-review-scheduling.md, ../features/my-ocean.md, ../features/daily-review.md]
tags: [access, service-role, rewards, review]
---

# ADR-0032: Let the service client read removed lessons for rewards and store review ratings

## Status

**Accepted** by Lưu Trọng Hiếu on 2026-12-22. It records a choice that the code already makes.

It refines decision 2 of [ADR-0011](0011-database-clients.md), which limits the service client to four steps.

## Context

Two features need a privileged step that the four did not cover.

- A learner keeps the coral and the stars of a lesson that an admin removed ([ADR-0017](0017-soft-delete.md)). The learner can no longer read that lesson, so the member client cannot return its title or its number of activities.
- A review rating changes an item's schedule. The server decides it, never the member ([ADR-0026](0026-review-scheduling.md)).

## Decision drivers

1. A privileged step must not be able to return another member's data.
2. The list of privileged steps must stay short and named.

## Options considered

| Option | Advantages | Disadvantages |
| --- | --- | --- |
| **Two more named steps for the service client** | Small. Each step is easy to review. | The list of steps grows |
| Copy a lesson's title and size onto each progress row | No privileged read | Duplicates lesson facts on every row |
| Let members read removed lessons | No privileged read | A removed lesson would stay readable |

## Decision

We will allow the service client two more steps.

1. It reads the title and the number of activities of lessons that the member's own progress rows name. It takes lesson ids from rows read through the member client, and it takes no member id.
2. It stores a review rating with the item's new schedule, as one learning record, through one Postgres function.
3. Every other rule of [ADR-0011](0011-database-clients.md) holds: the governing row is read through the member client first, the member id comes from the verified session, and only `server/privileged/` imports the service client.

## Consequences

### Easier

- A learner's rewards survive the removal of a lesson.

### Harder

- The companion reads the learner's path as the member, so its star count leaves out a removed lesson and can be lower than the count on screen.
- Each new privileged step needs a decision like this one.

## Confirmation

- A test removes a lesson that a learner finished and finds its coral and stars in My Ocean.
- A test asks for the rewards of another member and gets nothing.
- A test rates an item of another member and gets a refusal.

## Links

- [ADR-0011: database clients](0011-database-clients.md)
- [ADR-0017: soft delete](0017-soft-delete.md)
