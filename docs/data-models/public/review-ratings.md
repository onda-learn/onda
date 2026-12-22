---
title: "public.review_ratings"
type: data-model
status: draft
created: 2026-12-22
updated: 2026-12-22
related: [README.md, review-items.md, question-attempts.md, members.md, ../../adr/0010-member-rights.md, ../../adr/0011-database-clients.md, ../../adr/0026-review-scheduling.md, ../../features/daily-review.md, ../../features/my-ocean.md]
tags: [data-model, review, ratings]
---

# `public.review_ratings`

One rating that a member gave a review item. **Built.**

| Field | Type | Description |
| :---- | :--- | :---------- |
| `id` | `uuid` | Primary key. The browser supplies it with the rating. |
| `member_id` | `uuid` | FK to `public.members`. The member who rated. |
| `review_item_id` | `uuid` | FK to `public.review_items`. |
| `rating` | `text` | `text` + `CHECK`: `again`, `hard`, `good`, `easy`. |
| `attempt_id` | `uuid` | _Nullable._ FK to `public.question_attempts`. The scored answer behind a rating of a question. |
| `ends_review` | `boolean` | Whether no item was left for the member that day after this rating. Default `false`. |
| `created_at` | `timestamptz` | When the server stored the rating. |

## Constraints

- `unique (attempt_id)`.
- The item belongs to the member of the rating.
- A rating of a question has an `attempt_id`. It is `again` when the attempt is wrong, and another value when it is correct.
- A rating of a flashcard has no `attempt_id`.

## CRUD permissions

Profile `self-read/server-write`.

| Operation | Who can access | Conditions |
| :--- | :--- | :--- |
| **Create** | Server | Per profile. |
| **Read** | Member | Per profile. |
| **Update** | Never | Append-only. |
| **Delete** | Never | Append-only. |

## Notes

- The database refuses a rating of a question whose attempt is missing, belongs to another member or another question, or does not match the rating as the constraints say. It does not check when the attempt was made.
- A rating of a wrong answer uses the attempt's `id` as its own `id`, so a retry stores nothing twice.

- A second submission with the same `id` stores nothing. The server returns the stored result ([ADR-0011](../../adr/0011-database-clients.md)).
- The server stores the rating and updates its [`review_items`](review-items.md) row in one transaction.
- No admin reads this table ([ADR-0010](../../adr/0010-member-rights.md)).
- [My Ocean](../../features/my-ocean.md) counts the day of each rating as a learning day, and one review star for each day with a rating where `ends_review` is true.
