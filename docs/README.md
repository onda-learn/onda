---
title: "Onda Documentation"
type: index
status: accepted
created: 2026-12-20
updated: 2026-12-22
related: [testing/README.md, features/README.md, workflows/README.md, adr/README.md, data-models/README.md, research/README.md]
tags: [index, documentation]
---

# Onda Documentation

Start here when you need project context. The [project README](../README.md) explains why Onda exists.

| Folder | Holds | Page type | Read it before you change |
| --- | --- | --- | --- |
| [`brand/`](brand/onda-brand-guide.pdf) | Visual identity, official mascot and voice samples | Reference | Brand artwork or copy |
| [`testing/`](testing/README.md) | Test bands, rules for browser tests and test data, manual sessions and bug reports | Reference | Any test |
| [`features/`](features/README.md) | What each product area does, and its rules | Explanation | Product behavior |
| [`workflows/`](workflows/README.md) | End-to-end flows across people, screens and services | How-to guide | A step in a flow |
| [`adr/`](adr/README.md) | Technical decisions, their reasons and their costs | Explanation | Architecture, platform choices or cross-cutting rules |
| [`data-models/`](data-models/README.md) | Fields, constraints and access rules of each table | Reference | A migration, a column or an RLS policy |
| [`development-guide/`](development-guide/implementation-rules.md) | Rules for writing Onda code and tests | Reference | Any code or test |
| [`research/`](research/README.md) | What studies found, and how sure we are | Explanation, with evidence tables | A learning or product default |

BMad drafts and planning files stay in `_bmad-output/` at the repository root.

## Rules for every page

- Give each page one reader job, as set by its page type. [Diataxis](https://diataxis.fr/) defines the types.
- State each fact on one page. Link to that page from the others.
- Name files in kebab-case, in English.
- Create a folder only when its first document exists.

## Frontmatter

Pages in `features/`, `workflows/`, `adr/` and `data-models/` start with these YAML fields:

| Field | Value |
| --- | --- |
| `title` | The page title |
| `type` | `index`, `feature`, `workflow`, `adr` or `data-model` |
| `status` | `draft` or `accepted`. ADRs have [more values](adr/README.md#authoring-rules). |
| `created`, `updated` | Dates as `YYYY-MM-DD` |
| `related` | Relative paths to related pages |
| `tags` | Search terms in lowercase |

`status` describes the page. The `Status` column in an index describes the product.
