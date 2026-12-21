---
title: "ADR-0009: Let agents open app views in a workspace beside the chat"
type: adr
id: ADR-0009
template: decision-record
version: 1.4.0
status: accepted
deciders: [Lưu Trọng Hiếu]
created: 2026-12-20
updated: 2026-12-20
related: [README.md, 0002-access-and-realtime.md, 0004-agent-runtime.md, 0006-agent-runs.md, 0012-lesson-version-and-lock.md]
tags: [ai, agents, workspace, authoring, realtime]
---

# ADR-0009: Let agents open app views in a workspace beside the chat

## Status

**Accepted** by Lưu Trọng Hiếu on 2026-12-20.

[ADR-0012](0012-lesson-version-and-lock.md) refines decision 12: a lesson and its parts share one version number.

## Context

Authors manage content with the authoring agent from [ADR-0004](0004-agent-runtime.md). Chat text is a poor place to read or edit a lesson. The author and the agent need to see and change the same draft.

The workspace is a panel beside the chat. The agent can open a document, a lesson or a list there, and the author can work in it directly.

- A run executes in the worker, so the agent cannot call the browser.
- The first client is a mobile web app, where two panels do not fit side by side.

## Decision drivers

1. The panel must never show data that the member cannot read.
2. An agent must not overwrite an author's work.
3. The work must survive a reload or a change of device.

## Options considered

| Option | Advantages | Disadvantages |
| --- | --- | --- |
| **Agent names a view from a fixed list** | The app checks every request and reuses its own screens | Each new view needs code |
| Agent generates the interface | Can show anything | Hard to test, and injected text could shape the screen |
| Agent drives the page by clicks | Needs no view list | Slow, fragile and needs an open browser |

## Decision

We will let the agent open registered views by name. The app loads the data and draws the screen. The first release covers content management only.

### Views and commands

1. Code registers each view with a key, a parameter schema and the right it needs. The agent sees only the views its member may open.
2. The agent has two `read` tools. `open_view` opens a view, and `highlight` marks items in it. Both send ids and filters, never markup or row data.
3. A view loads its own data in the member's session, so RLS applies. It uses the same components as the normal content pages.

### Delivery

4. The worker stores each command in the assistant message and sends it through the Broadcast channel from [ADR-0006](0006-agent-runs.md). Each command has an id, so the browser applies it once.
5. The URL holds the conversation and the open view. A reload and the back button then restore the same view.
6. The run never waits for the browser. A command that was sent does not prove that the member saw the view.
7. If the open view has unsaved changes, a command does not replace it. The chat shows a link instead.

### What the agent knows

8. Each message carries the open view's key, its ids and the selected items. The server checks them, and the prompt marks them as untrusted content.
9. The agent reads the content itself from Postgres. The browser never sends a copy of it.

### Changes to content

10. The author and the agent edit one saved draft. Learners see only the published version.
11. An agent's edit to its member's own draft is a `write` action. An edit to another person's draft, a publication or a deletion needs approval.
12. Each saved item has a version number. A save based on an old version fails, for the agent and for the author. Neither side overwrites the other silently.
13. Onda keeps the content from before each agent edit, so the author can compare and undo it.
14. After a save, Broadcast sends the item's id and version. Open views then reload that item.
15. An approval opens in the workspace, beside the content it changes. No agent command can open, close or answer it.

### Layout

16. A wide screen shows chat and workspace side by side. A phone shows one at a time, with a switch between them. On a phone, a command shows a link in the chat and does not change the screen.

## Consequences

### Easier

- An author can ask for a change, see it in the lesson and correct it by hand.
- The coach can use the same mechanism later with its own views.

### Harder

- The content editor must handle version conflicts from its first release.
- Every view must work in a narrow panel, on a full page and on a phone.
- The agent can do only what the registered views and tools allow.

### Not decided

- Which views ship first. The features pages will name them.
- Editing by several authors at the same moment.
- Telling the agent about changes in the panel while a run is active. It sees saved content, but not a new selection, until the next message.

## Confirmation

- A test asks the agent to open a lesson that the member cannot read. The panel shows none of its content.
- A test saves an author's edit during an agent run. The agent's older edit fails, and the author's text stays.
- A test reloads the page during a run. The same view opens, and no command applies twice.
- Authors complete one lesson on a phone and one on a wide screen.

## Links

- [ADR-0002: access and realtime](0002-access-and-realtime.md)
- [ADR-0004: agent runtime and approval levels](0004-agent-runtime.md)
- [ADR-0006: agent runs and live progress](0006-agent-runs.md)
