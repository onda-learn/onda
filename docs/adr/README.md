---
title: "ADR Index"
type: index
status: accepted
created: 2026-12-20
updated: 2026-12-20
related: [../README.md, ../data-models/README.md]
tags: [index, adr, decisions]
---

# Architecture Decision Records

Each record holds one technical decision, its reasons, its costs and the rejected options.

## Decisions

| ADR | Decision | Status |
| --- | --- | --- |
| [0001](0001-nextjs-and-supabase.md) | Build Community v1 with Next.js and Supabase | Accepted |

## Authoring rules

- Name the file `NNNN-short-title.md`. Use the next free number, and never reuse a retired one.
- Use the sections of the BMad Decision Record: Status, Context, Decision drivers, Options considered, Decision, Consequences, Confirmation, Links.
- Set `status` in the frontmatter to `proposed`, `accepted`, `rejected`, `deprecated` or `superseded`. Keep the Status section and this index in step with it.
- Record a changed decision in a new ADR. In the old one, change only the status and link to its replacement.
- Put table contracts in [`data-models/`](../data-models/README.md) and link to them.
- Add every new ADR to the table above.
