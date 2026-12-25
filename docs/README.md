---
title: "Onda Documentation"
type: index
status: accepted
created: 2026-12-20
updated: 2026-12-25
related: [testing/README.md, features/README.md, workflows/README.md, operator-guide/README.md, adr/README.md, data-models/README.md, research/README.md]
tags: [index, documentation]
---

# Onda Documentation

Start here when you need project context. The [project README](../README.md) explains why Onda exists.

| Folder | Holds | Page type | Read it before you change |
| --- | --- | --- | --- |
| [`brand/`](brand/onda-brand-guide.pdf) | Visual identity, official mascot and voice samples | Reference | Brand artwork or copy |
| [`testing/`](testing/README.md) | Test bands, rules for browser tests and test data, manual sessions and bug reports | Reference | Any test |
| [`features/`](features/README.md) | What each product area does, and its rules | Explanation | Product behavior |
| [`workflows/`](workflows/README.md) | Business flows from start to finish, across people and Onda | How-to guide | A step in a flow |
| [`operator-guide/`](operator-guide/README.md) | Commands, settings and database edits for the installation operator | How-to guide | Installation, upgrade or a manual step |
| [`adr/`](adr/README.md) | Technical decisions, their reasons and their costs | Explanation | Architecture, platform choices or cross-cutting rules |
| [`data-models/`](data-models/README.md) | Fields, constraints and access rules of each table | Reference | A migration, a column or an RLS policy |
| [`development-guide/`](development-guide/implementation-rules.md) | Rules for writing Onda code and tests | Reference | Any code or test |
| [`research/`](research/README.md) | What studies found, and how sure we are | Explanation, with evidence tables | A learning or product default |

BMad drafts and planning files stay in `_bmad-output/` at the repository root.

## Rules for every page

- Give each page one reader job, as set by its page type. [Diataxis](https://diataxis.fr/) defines the types.
- State each fact on one page. Link to that page from the others.
- Write every page in English. Quote interface text, learner messages and Mây's replies in their original language.
- Name files in kebab-case, in English.
- Create a folder only when its first document exists.
- Relative links and heading anchors must resolve. `pnpm check:docs` checks them in every Markdown file outside the installed tooling, and checks that each ADR number is used once and each table has a page.

## Where a fact lives

Each fact has one defining page. Choose it by the kind of fact.

| Fact | Defining page | Never in |
| --- | --- | --- |
| Who may act, under which product conditions, with what result, and why | [`features/`](features/README.md) | An ADR, a data-model page |
| Ordered steps of a business flow, across people and Onda | [`workflows/`](workflows/README.md) | A feature page, an ADR |
| Commands, settings and database edits that an operator makes | [`operator-guide/`](operator-guide/README.md) | A feature page, a workflow page |
| A technical choice, its mechanism, its trade-offs and the rejected technical options | [`adr/`](adr/README.md) | A feature page |
| Fields, constraints, policies and function contracts | [`data-models/`](data-models/README.md) | An ADR, a feature page |
| Release scope, build order, shortcuts and what ships when | `_bmad-output/`: the PRD and the tickets | Any page under `docs/` |
| How to test | [`testing/`](testing/README.md) | An ADR |

- Another page names the fact in one sentence and links to its heading. Conditions, exceptions and reasons stay on the defining page.
- A link under `related` is no reason to define the fact a second time.
- A business rule says who may act, under which product conditions, and with what result. A technical guarantee says how the system keeps a contract, such as one save for each version.
- A database rule that enforces a business rule does not make the business rule technical. The feature page defines the rule. The data-model page states the constraint and links to it.
- A feature or workflow page names roles and permissions. It names no table, column, function, policy, code path, setting, command or service such as Supabase. It links to the technical page.
- One exception: [Installation and upgrades](features/installation-and-upgrades.md) names the parts of an installation, because they are its subject.
- A workflow links to the feature page for a prerequisite or a permission. It keeps no second list of who may do what.
- An index names each page in one line. It keeps no second list of limits or exceptions.
- State a default once, on its defining page. Another page mentions it only where it departs from the default.
- An ADR never restates who may do what. It names the mechanism and links to the feature page. A data-model page states access only as the conditions of its policies.
- An ADR holds no business rule and no release plan. It stays true whatever ships first.
- Code, comments and test titles cite pages under `docs/`. They never cite a ticket or a plan.
- Move a fact before you remove its old copy. Keep the heading anchors that other pages link to. Do not change product behavior during a cleanup.

## What a feature or workflow page holds

- It states behavior and business rules: who may do what, what a member gets, limits and failure paths.
- It leaves out layout, breakpoints, motion, focus and other screen detail. The code and the design system hold them.
- It names a control only when a member needs the name to find the feature.
- A stopgap is not a rule. When a task has no screen yet, the feature page says who may do it and that Onda has no screen for it.
- The workflow page keeps the business steps: who asks, who acts and what the member then gets. The manual steps, such as an edit in the database, stay in the [operator guide](operator-guide/README.md).

## When pages disagree

- A page never contradicts the code, and pages never contradict each other.
- For behavior that is built, the code decides. Check the code, then fix every page that states the fact.
- The code may break a rule that a page states as a decision. That can be a defect. Report it to the maintainer, and leave the rule as it is.
- For behavior that is not built, or when the code does not settle it, report both passages to the maintainer. Do not pick a winner.

## Before you finish a change

- Search the other pages for each fact you wrote or changed. Search by the entity and by the business term.
- Settle each hit one of three ways: it agrees, you updated it, or you raised it with both passages.

## Reviewing pages

- A finding gives the file and line, the claim in its own words, the defining passage and the effect.
- Two pages that contradict each other are the most serious finding. They need a decision.
- A fact with no defining page comes next. An accurate copy of a fact that has a home comes last.
- A reference of one sentence with a link is not a copy.

## Frontmatter

Pages in `features/`, `workflows/`, `operator-guide/`, `adr/` and `data-models/` start with these YAML fields:

| Field | Value |
| --- | --- |
| `title` | The page title |
| `type` | `index`, `feature`, `workflow`, `how-to`, `adr` or `data-model` |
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

Write each of the three fields on one line. Keep `description` to one sentence of at most 30 words, with no id and no path. `pnpm check:docs` checks the fields.

In these pages, put behavior that is not built yet under a heading that starts with `Planned`. Never mark it in running text. `pnpm check:docs` fails on a page that does. An agent never sees a `Planned` section or a page with `shipped: false`.
