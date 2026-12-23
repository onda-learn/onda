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
- Relative links and heading anchors must resolve. `npm run check:docs` checks them in every Markdown file outside the installed tooling, and checks that each ADR number is used once and each table has a page.

## Where a fact lives

Each fact has one defining page. Choose it by the kind of fact.

| Fact | Defining page | Never in |
| --- | --- | --- |
| Who may act, under which product conditions, with what result, and why | [`features/`](features/README.md) | An ADR, a data-model page |
| Ordered steps across people, screens and services | [`workflows/`](workflows/README.md) | A feature page, an ADR |
| A technical choice, its mechanism, its trade-offs and the rejected technical options | [`adr/`](adr/README.md) | A feature page |
| Fields, constraints, policies and function contracts | [`data-models/`](data-models/README.md) | An ADR, a feature page |
| Release scope, build order, shortcuts and what ships when | `_bmad-output/`: the PRD and the tickets | Any page under `docs/` |
| How to test | [`testing/`](testing/README.md) | An ADR |

- Another page names the fact in one sentence and links to its heading. Conditions, exceptions and reasons stay on the defining page.
- A database rule that enforces a business rule does not make the business rule technical. The feature page defines the rule. The data-model page states the constraint and links to it.
- An ADR holds no business rule and no release plan. It stays true whatever ships first.
- Code, comments and test titles cite pages under `docs/`. They never cite a ticket or a plan.
- When two accepted pages disagree, report both passages to the maintainer. Do not pick a winner.
- Move a fact before you remove its old copy. Do not change product behavior during a cleanup.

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

Pages in `features/` and `workflows/` add three fields, because agents read these pages to answer members ([ADR-0025](adr/0025-agents-read-product-pages.md)):

| Field | Value |
| --- | --- |
| `description` | One sentence that says what the page answers |
| `audience` | A list from `learner`, `admin` and `operator`: who the page concerns |
| `shipped` | `true` when the product does at least part of what the page describes, else `false` |

Write each of the three fields on one line. Keep `description` to one sentence of at most 30 words, with no id and no path. `npm run check:docs` checks the fields.

In these pages, put behavior that is not built yet under a heading that starts with `Planned`. Never mark it in running text. `npm run check:docs` fails on a page that does. An agent never sees a `Planned` section or a page with `shipped: false`.
