---
id: 4
type: story
title: "An operator installs Onda from the guide"
parent: epic-install-and-upgrade
covers: [E12-REQ-30, E12-REQ-31, E12-REQ-32, E12-REQ-33]
okrs: []
context:
  - docs/adr/0037-one-image-and-database-command.md
  - docs/adr/0015-cloud-and-self-hosted.md
  - docs/adr/0030-settings-in-environment.md
  - docs/features/installation-and-upgrades.md
  - docs/development-guide/implementation-rules.md
  - docs/testing/README.md
after: [3]
refined: true
hitl: true
risk: high
---

# An operator installs Onda from the guide

## Description

The install guide takes an operator from an empty Supabase project to the first admin, with every setting listed.

## Requirements

- **E12-REQ-30 — Guide:** `docs/workflows/install-onda.md` shall hold every step with its exact command.
- **E12-REQ-31 — Settings:** One page shall list every setting: its name, whether it is required, its default and what it does.
- **E12-REQ-32 — Compose file:** The repository shall hold an example Compose file that starts the web app and the worker from the published image.
- **E12-REQ-33 — README:** The README shall say that Onda can be installed and link to the guide.

## Invariants & Boundaries

- The guide does not explain how to install Supabase. It links to Supabase's guide.
- The guide names no hosting provider beyond Supabase.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E12-REQ-30 | A fresh self-hosted Supabase stack, the guide alone | The first admin signs in | Manual session |
| E12-REQ-30 | A fresh Supabase Cloud project, the guide alone | The first admin signs in | Manual session, needs the maintainer's project |
| E12-REQ-31 | Every `process.env` name in the settings modules | Listed on the page | Unit |

## Notes

- Docs sync: `docs/workflows/install-onda.md`, `docs/features/installation-and-upgrades.md`, both indexes, `README.md`.

## References

- parent — _bmad-output/initiative-onda-v1/tickets/epic-install-and-upgrade/epic-install-and-upgrade.md
