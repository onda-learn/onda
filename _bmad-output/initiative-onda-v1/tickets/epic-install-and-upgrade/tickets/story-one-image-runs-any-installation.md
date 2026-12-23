---
id: 1
type: story
title: "One image runs any installation"
parent: epic-install-and-upgrade
covers: [E12-REQ-01, E12-REQ-02, E12-REQ-03, E12-REQ-04]
okrs: []
context:
  - docs/adr/0037-one-image-and-database-command.md
  - docs/adr/0015-cloud-and-self-hosted.md
  - docs/adr/0030-settings-in-environment.md
  - docs/features/installation-and-upgrades.md
  - docs/development-guide/implementation-rules.md
  - docs/testing/README.md
after: []
refined: true
hitl: false
risk: high
---

# One image runs any installation

## Description

The image is built with no value of an installation. The Supabase address and the anonymous key become settings read at start.

## Requirements

- **E12-REQ-01 — Settings:** The server shall read `SUPABASE_URL` and `SUPABASE_ANON_KEY` at start, in one module. No other code reads them.
- **E12-REQ-02 — Browser:** The browser shall receive the two values from the server with the page.
- **E12-REQ-03 — Build:** The image shall build with no Supabase value and no build argument.
- **E12-REQ-04 — Missing setting:** The server shall refuse to start without either value, and name it.

## Invariants & Boundaries

- Must not change: what a member sees or may do.
- `NEXT_PUBLIC_ONDA_E2E` stays a build-time test hook.
- The service key and every other secret stay on the server.
- Write the failing test before each behavior.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E12-REQ-01 | Search the code for `NEXT_PUBLIC_SUPABASE` | No match outside history | Lint or unit |
| E12-REQ-02 | A member chats with Mây and uploads a slide image | Both work | Browser |
| E12-REQ-03 | Build the image with no build argument, start it with the local stack's values | Sign-in works | Manual, recorded |
| E12-REQ-04 | Start with `SUPABASE_URL` unset | The server stops and names the setting | Unit |
| Regression | The whole existing suite | Passes | All bands |

## Notes

- Docs sync: `.env.example`, `CONTRIBUTING.md`.

## References

- parent — _bmad-output/initiative-onda-v1/tickets/epic-install-and-upgrade/epic-install-and-upgrade.md
