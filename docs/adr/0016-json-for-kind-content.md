---
title: "ADR-0016: Store kind-specific content as JSON beside relational keys"
type: adr
id: ADR-0016
template: decision-record
version: 1.4.0
status: accepted
deciders: [Lưu Trọng Hiếu]
created: 2026-12-21
updated: 2026-12-21
related: [README.md, 0011-database-clients.md, 0012-lesson-version-and-lock.md, 0019-studio-authoring.md, ../data-models/README.md, ../data-models/public/README.md, ../features/lesson-activities.md]
tags: [data-model, json, lessons, quiz, attempts]
---

# ADR-0016: Store kind-specific content as JSON beside relational keys

## Status

**Accepted** by Lưu Trọng Hiếu on 2026-12-21.

[ADR-0019](0019-studio-authoring.md) moves the content checks of decision 7 to publication, inside the database.

This record settles the point that [ADR-0012](0012-lesson-version-and-lock.md) left open: whether the parts of a lesson are rows or one stored document.

## Context

A lesson is built from parts that come in kinds. v0.1 has two activity kinds, Video and Quiz, and one question kind, single choice. More kinds will follow.

- Each kind needs its own fields. A video needs a source. A single-choice question needs choices.
- Other records point at a part. An attempt points at a question. Progress points at an activity. A later course quiz will select questions from its lessons.
- A learner must not read an answer key ([ADR-0011](0011-database-clients.md)).
- A published lesson never changes ([ADR-0012](0012-lesson-version-and-lock.md)).

## Decision drivers

1. A new kind must not need a new table.
2. A record that others point at must keep a stable id and a foreign key.
3. Access rules must stay enforceable by row.

## Options considered

| Option | Advantages | Disadvantages |
| --- | --- | --- |
| **Rows for parts, one JSON column for kind-specific content** | A new kind is a new shape. Ids, order and access stay relational. | The database cannot check a value inside the JSON |
| A table for each kind | The database checks every field | Each kind adds tables, policies and joins |
| Nullable columns for every kind on one table | No JSON | The table grows with each kind. Most columns stay empty. |
| The whole lesson as one JSON document | One write saves a lesson | No foreign key to a question. The answer key cannot be hidden by row. |

## Decision

We will keep each part as a row and store its kind-specific content in one JSON column.

1. A real column holds every value that another table references, that a policy checks, or that a list filters or sorts.
2. One JSON column holds the content that only the part's own screen or scorer reads, as a whole.
3. An activity row holds its lesson, kind, position and file. Its JSON holds the rest, such as a video link.
4. A question row holds its activity, kind and position. Its JSON holds the prompt and the choices. Each choice has an id inside the JSON.
5. A separate row, readable only by admins, holds the answer key of a question as JSON. The key holds the explanation for each choice.
6. An attempt row holds the member, the question, the result and the time. Its JSON holds the response.
7. The server validates each JSON value against one schema per kind, at every write.
8. The database checks only that the value is a JSON object within a size limit.
9. The shape of a kind only gains optional fields. An incompatible shape is a new kind.

## Consequences

### Easier

- A new activity kind or question kind needs a schema and a screen, and no migration.
- A draft save writes fewer rows.
- A course quiz can reference a question by id.

### Harder

- The database cannot enforce that a response names a choice of its question. The scoring code must check it.
- The database cannot enforce one correct choice per question. Publication must check it.
- A report on choices must read inside the JSON.
- An old shape lives as long as a published lesson that uses it.

## Confirmation

- A test saves content that fails its kind's schema. The save fails.
- A test submits a response that names a choice of another question. Scoring refuses it.
- A test publishes a question with no correct choice. Publication fails.
- A test reads the answer key as a member and receives no row.

## Links

- [Data models: `public` schema](../data-models/public/README.md)
- [Lessons and learning activities](../features/lesson-activities.md)
