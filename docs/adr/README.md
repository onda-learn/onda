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
| [0002](0002-access-and-realtime.md) | Enforce access in Postgres and send realtime through Broadcast | Accepted |
| [0003](0003-file-storage.md) | Keep files in private buckets behind signed URLs | Accepted |
| [0004](0004-agent-runtime.md) | Run agents through one guarded runtime | Accepted |
| [0005](0005-language-and-time.md) | Keep interface language, content language and time zone separate | Accepted |
| [0006](0006-agent-runs.md) | Execute agent runs in the worker and record them in Postgres | Accepted |
| [0007](0007-document-ingestion.md) | Ingest documents in the worker and search them with hybrid search | Accepted |
| [0008](0008-model-classes.md) | Match each kind of work to a model class | Accepted |
| [0009](0009-agent-workspace.md) | Let agents open app views in a workspace beside the chat | Accepted |

## Authoring rules

- Name the file `NNNN-short-title.md`. Use the next free number, and never reuse a retired one.
- Use the sections of the BMad Decision Record: Status, Context, Decision drivers, Options considered, Decision, Consequences, Confirmation, Links.
- Set `status` in the frontmatter to `proposed`, `accepted`, `rejected`, `deprecated` or `superseded`. Keep the Status section and this index in step with it.
- Record a changed decision in a new ADR. In the old one, change only the status and link to its replacement.
- Put table contracts in [`data-models/`](../data-models/README.md) and link to them.
- Add every new ADR to the table above.
