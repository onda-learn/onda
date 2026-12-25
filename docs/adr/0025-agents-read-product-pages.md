---
title: "ADR-0025: Let agents read Onda's own product pages through two tools"
type: adr
id: ADR-0025
template: decision-record
version: 1.6.0
status: accepted
deciders: [Lưu Trọng Hiếu]
created: 2026-12-22
updated: 2026-12-26
related: [README.md, 0004-agent-runtime.md, 0007-document-ingestion.md, 0024-agent-skills.md, 0027-companion-memory.md, ../README.md, ../features/README.md, ../workflows/README.md]
tags: [agent, skills, tools, documentation, help]
---

# ADR-0025: Let agents read Onda's own product pages through two tools

## Status

**Accepted** by Lưu Trọng Hiếu on 2026-12-22.

## Context

A member asks an agent how Onda works: how a star is earned, who can see their progress, how to publish a lesson. The answers already exist.

- [`features/`](../features/README.md) defines each product rule, and [`workflows/`](../workflows/README.md) defines each procedure ([Where a fact lives](../README.md#where-a-fact-lives)).
- The pages are few and short. The largest is about 12 KB. One page fits a model's context.
- The pages are written in English, for people who build Onda. Some describe behavior that is planned and not built. Some describe what only an admin or an operator does.
- [ADR-0007](0007-document-ingestion.md) indexes an organization's own documents with hybrid search. That index returns passages, not whole rules.
- A second copy of the rules, written for an agent, would drift from the pages.

## Decision drivers

1. An agent's answer about Onda must come from the page that defines the rule.
2. An agent must never present planned behavior as available.
3. A member must learn only what concerns their role.
4. Reading the pages must need no index, no database and no build step.

## Options considered

| Option | Advantages | Disadvantages |
| --- | --- | --- |
| **List and read whole pages with two tools** | One source for people and agents. A rule arrives whole. Nothing to index. | Each read costs the page's tokens. Pages need metadata and one way to mark planned parts. |
| Put the rules in each agent's prompt | No tool call | A second copy that drifts. Every call pays for every rule. |
| Index the pages with the document search of ADR-0007 | One retrieval path | A rule that spans two sections arrives in half. The result depends on the member's wording. |
| A separate help text for agents | Written for the reader | A second home for every rule |

## Decision

We will ship the feature and workflow pages with the application, and agents will read them through two `read` tools that a skill unlocks.

### The pages

1. The corpus is every page of `docs/features/` and `docs/workflows/`, without the index pages.
2. Each page states three more fields in its front matter: `description`, one sentence on what the page answers; `audience`, a list from `learner`, `admin` and `operator`; and `shipped`, which is `false` while nothing the page describes is built.
3. A page marks planned behavior in one way: under a heading that starts with `Planned`.
4. CI fails when a page lacks a field, or marks planned behavior in another way.

### The tools

5. `list_pages` returns the title, description and audience of each page the member may read, with no body.
6. `read_page` returns one whole page from that list. It refuses any other path.
7. A member reads a page when their role is in its audience. An admin also reads the learner pages.
8. Both tools remove planned sections and planned pages before they answer. A model never sees planned behavior.
9. The pages ship inside the application. The tools read them from disk and keep them in memory. No database or index is involved.

### The skill

10. One skill names both tools ([ADR-0024](0024-agent-skills.md)). An agent answers about Onda only after it loads that skill.
11. The skill tells the agent to restate a rule in plain words and in the member's language, to use the names the interface shows, and never to name a page, a path, a decision record or a tool.
12. When no page answers the question, the agent says that it does not know.
13. A lookup reaches the model only in the turn that made it, as every tool result does ([ADR-0027](0027-companion-memory.md) decision 16). The skill goes with it, where another skill stays: a later turn loads it again before it reads a page.

## Consequences

### Easier

- A changed rule reaches every agent with the next deployment, with no second text to edit.
- Planned behavior cannot leak, because the tools remove it before a model reads it.
- A new agent gains this knowledge by listing one skill.

### Harder

- Every feature and workflow page needs the three new fields, and the planned parts of existing pages must move under `Planned` headings.
- The pages are written for builders. A page that confuses an agent must be made clearer for both readers.
- Each read costs the page's tokens, and a follow-up question reads again.
- An agent can restate a rule wrongly. The pages stay the reference, not the reply.

## Confirmation

- A test lists pages as a learner and finds no admin-only or operator-only page. The same test as an admin finds the learner and admin pages.
- A test reads a page with a planned section and finds the section absent.
- A test asks `read_page` for a path outside the list and is refused.
- A test builds the request of a later turn and finds no earlier lookup in it.
- The CI check fails on a fixture page without `audience`, and on one that marks planned behavior in running text.

## Links

- [Where a fact lives](../README.md#where-a-fact-lives)
- [ADR-0024: agent skills](0024-agent-skills.md)
