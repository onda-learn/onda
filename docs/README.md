---
title: "Onda Documentation"
type: index
status: accepted
created: 2026-12-20
updated: 2026-12-20
related: [features/README.md, workflows/README.md, adr/README.md, data-models/README.md, research/README.md]
tags: [index, documentation]
---

# Onda Documentation

Start here when you need project context. The [project README](../README.md) explains why Onda exists.

| Folder | Holds | Read it before |
| --- | --- | --- |
| [`features/`](features/README.md) | What each product area does, and its rules | Changing product behavior |
| [`workflows/`](workflows/README.md) | End-to-end flows across people, screens and services | Changing a step in a flow |
| [`adr/`](adr/README.md) | Technical decisions: what was chosen, why, and what it costs | Changing architecture, platform choices or cross-cutting rules |
| [`data-models/`](data-models/README.md) | The contract for each schema and table | Adding a migration, a column or an RLS policy |
| [`research/`](research/README.md) | Evidence on learning, motivation, workplace use and AI | Choosing a learning or product default |

## Where a fact belongs

State each fact in one place and link to it from the others.

| Fact | Home |
| --- | --- |
| What the product does, and its rules | `features/` |
| The steps of a process | `workflows/` |
| Why a technical choice was made | `adr/` |
| Fields, constraints and access rules of a table | `data-models/` |
| What a study found, and how sure we are | `research/` |
| BMad drafts and planning files | `_bmad-output/` at the repository root |

Add a folder here when its first document exists.
