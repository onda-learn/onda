---
title: "Features Index"
type: index
status: accepted
created: 2026-12-20
updated: 2026-12-20
related: [../README.md, ../workflows/README.md, ../adr/README.md]
tags: [index, features]
---

# Features

Each page explains one product area: what it does, and the rules behind it. The steps a person follows belong in [`workflows/`](../workflows/README.md).

## Pages

No feature is documented yet. Add a row here with the first one.

| Page | Covers | Status |
| --- | --- | --- |

Status is `Planned` or `Built`. A page may cover both; mark each planned part in the text.

## Writing a page

- Use one page per product area, named in kebab-case, such as `spaced-review.md`.
- Set `type: feature` in the frontmatter. Link related workflows, ADRs and data models in `related`.
- Open with one or two sentences: who uses the feature, and what for.
- Then state the rules under descriptive headings. Include limits, permissions and what happens in the edge cases.
- Give the reason when a rule comes from [research](../research/README.md), and link the finding. Mark an untested idea as untested.
- Leave out table fields, API shapes and technical rationale. Link to [`data-models/`](../data-models/README.md) and [`adr/`](../adr/README.md).
