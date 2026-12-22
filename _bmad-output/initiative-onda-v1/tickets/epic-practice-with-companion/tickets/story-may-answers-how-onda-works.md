---
id: 8
type: story
title: "Mây answers how Onda works"
parent: epic-practice-with-companion
covers: [E04-REQ-90, E04-REQ-91, E04-REQ-92, E04-REQ-93]
okrs: []
invariants: [INV-7]
context:
  - docs/adr/0025-agents-read-product-pages.md
  - docs/adr/0024-agent-skills.md
  - docs/README.md
  - docs/features/README.md
  - docs/workflows/README.md
  - docs/features/companion.md
  - docs/development-guide/implementation-rules.md
  - docs/testing/README.md
after: [10]
refined: true
hitl: false
risk: medium
---

# Mây answers how Onda works

## Description

A learner asks Mây how a star is earned or who sees their progress. The answer is in Onda's own feature and workflow pages. This story ships those pages with the application, gives agents two tools to list and read them, and one skill that unlocks the tools, as ADR-0025 decides. It also brings the existing pages to the one way of marking planned behavior, so that the tools can remove it.

## Requirements

- **E04-REQ-90 — Pages are ready:** Every page of `docs/features/` and `docs/workflows/` shall keep behavior that is not built under a heading that starts with `Planned`, and nowhere else. `npm run check:docs` fails on a page that marks planned behavior in running text. No rule, permission or limit changes: text only moves.
- **E04-REQ-91 — Tools:** `list_pages` shall return the title, description and audience of each page the member may read, with no body. `read_page` returns one whole page from that list and refuses any other path. A member reads a page when their role is in its `audience`; an admin also reads the learner pages. Both tools leave out every page with `shipped: false` and every `Planned` section. They read the files that ship with the application and keep them in memory.
- **E04-REQ-92 — Skill:** One skill, `about-onda`, shall name both tools. Its text tells the agent to restate a rule in plain words and in the member's language, to use the names the interface shows, never to name a page, a path, a decision record or a tool, and to say so when no page answers. `may` lists the skill and the tools.
- **E04-REQ-93 — Ships with the app:** The production build and the worker shall both find the pages. A page edited in the repository reaches the tools with the next deployment, with no other step.

## Invariants & Boundaries

- The pages stay the one home of each rule. No second text for agents.
- A tool result never holds a `Planned` section, front matter, or a link target a learner cannot open.
- Must not add: an index, a database table, search over the pages, a screen.
- The skill text is written by the builder following the repo's `system-prompt-creator` skill and the voice of Mây's prompt in `server/agents/prompts/may.md`: its body starts with the word `SKILL`, it is short, and it is reported in full for review.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E04-REQ-90 | A fixture page with planned behavior marked in running text; the real pages | The check fails and names the page; the real pages pass | Unit |
| E04-REQ-91 | `list_pages` as a learner, as an admin | Learner pages only, none with `shipped: false`; learner and admin pages | Integration |
| E04-REQ-91 | `read_page` for a listed page with a `Planned` section; for an unlisted path; for a path outside the folders | The page without that section and without front matter; refused; refused | Unit, integration |
| E04-REQ-92 | Call a page tool before and after loading `about-onda`; run the agents check | Refused with the skill's name, then allowed; the check passes | Integration |
| E04-REQ-93 | Build for production; start the worker from the repository | The standalone build holds the pages; both read the same page | Unit on the build config, integration |
| Regression | The whole existing suite with no model configured | Passes | All bands |

Verify: With the dev model configured, ask Mây "Who can see my progress?" and get an answer that matches `docs/features/learning-progress.md`.

## References

- parent — _bmad-output/initiative-onda-v1/tickets/epic-practice-with-companion/epic-practice-with-companion.md
- decision — docs/adr/0025-agents-read-product-pages.md

## Notes

- Docs sync: `docs/README.md` (the check now covers the `Planned` rule), `docs/features/companion.md` (move this behavior out of `Planned`).
