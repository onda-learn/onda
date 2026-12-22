---
title: "ADR-0026: Schedule review with FSRS"
type: adr
id: ADR-0026
template: decision-record
version: 1.4.0
status: accepted
deciders: [Lưu Trọng Hiếu]
created: 2026-12-22
updated: 2026-12-22
related: [README.md, 0001-nextjs-and-supabase.md, 0010-member-rights.md, 0011-database-clients.md, 0016-json-for-kind-content.md, ../data-models/public/review-items.md, ../data-models/public/review-ratings.md, ../research/01-learning-science/ls4/findings.md, ../research/04-ai-in-education/aie5/findings.md]
tags: [review, scheduling, fsrs, spacing]
---

# ADR-0026: Schedule review with FSRS

## Status

**Accepted** by Lưu Trọng Hiếu on 2026-12-22.

## Context

Onda brings a learner's items back for review. Something must decide when each item returns for each learner.

- An item gets one of four ratings: again, hard, good, easy.
- The [spacing review](../research/01-learning-science/ls4/findings.md) supports a later attempt and leaves the exact schedule open.
- The [adaptive review findings](../research/04-ai-in-education/aie5/findings.md) give low confidence that a personal schedule beats a simple rule for busy adults.
- Review records are private to the member ([ADR-0010](0010-member-rights.md)).

## Decision drivers

1. The schedule must come from a method that is documented and widely used, so nobody maintains a formula of our own.
2. It must run inside the installation, with no outside service.
3. A change of settings or of method must not lose a learner's history.
4. The dependency must be usable under Onda's licences.

## Options considered

| Option | Advantages | Disadvantages |
| --- | --- | --- |
| **FSRS through the `ts-fsrs` library** | Open method with published parameters. Uses all four ratings. MIT licence. Runs in the server process. | One dependency. More state for each item than a counter. Its gain over a simple rule is unproven for workplace skills. |
| Fixed steps, such as 1, 3, 7, 14 and 30 days | No dependency. Easy to explain. | Ignores how hard an item is. Uses only right or wrong. We would own the step table. |
| SM-2 | Simple and well known | Older method that FSRS replaced in the tools that used it. We would write and own the code. |
| A model trained on Onda's own answers | Could fit workplace material | No data yet. Needs many learners in one installation. |

## Decision

We will schedule review with FSRS, through the `ts-fsrs` library.

1. One server module calls the library. No other code imports it.
2. The module uses the FSRS-6 method with its default parameters and a target recall of 0.9. It turns same-day steps off and rounds each return to the start of a later day, so no item returns on the day it was rated. It keeps the library's small random spread of return dates on. The library's newer default method returns an item within hours, which the rule above excludes.
3. The four ratings map one to one onto the library's grades.
4. Onda keeps every rating in an append-only table, and the current state of each item beside it. The state can be rebuilt from the ratings.
5. Onda does not fit parameters to one learner or to one installation.
6. The browser never computes a schedule.

## Consequences

### Easier

- A change of target recall, of parameters or of the method itself replays the stored ratings.
- The schedule adapts to each item without code of our own.

### Harder

- The item state follows the library's card shape. A major version of the library may need a replay.
- The schedule is harder to explain to a learner than fixed steps.
- Whether it beats fixed steps for Onda's material stays unknown until the two are compared.

## Confirmation

- A lint rule fails when a file other than the scheduling module imports `ts-fsrs`.
- A test rates one item again and another easy, and finds the first due earlier.
- A test rebuilds every item's state from the stored ratings and finds it equal to the stored state.
- A test rates an item and finds its next return on a later day.

## Links

- [ADR-0016: JSON for content that depends on a kind](0016-json-for-kind-content.md)
- [`review_items`](../data-models/public/review-items.md) and [`review_ratings`](../data-models/public/review-ratings.md)
- [FSRS](https://github.com/open-spaced-repetition/fsrs4anki/wiki/The-Algorithm) and [`ts-fsrs`](https://github.com/open-spaced-repetition/ts-fsrs)
