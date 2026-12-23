---
id: 5
type: story
title: "An operator upgrades to a new release"
parent: epic-install-and-upgrade
covers: [E12-REQ-40, E12-REQ-41]
okrs: []
context:
  - docs/adr/0037-one-image-and-database-command.md
  - docs/adr/0015-cloud-and-self-hosted.md
  - docs/adr/0030-settings-in-environment.md
  - docs/features/installation-and-upgrades.md
  - docs/development-guide/implementation-rules.md
  - docs/testing/README.md
after: [4]
refined: true
hitl: true
risk: medium
---

# An operator upgrades to a new release

## Description

The upgrade guide moves a running installation to a newer release and keeps its data.

## Requirements

- **E12-REQ-40 — Guide:** `docs/workflows/upgrade-onda.md` shall hold every step with its exact command.
- **E12-REQ-41 — Data kept:** An installation with members, progress and conversations shall hold the same records after an upgrade.

## Invariants & Boundaries

- The guide does not cover backup tools. It says what to back up.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E12-REQ-41 | A database at an older migration with seeded members and progress, then the database command | Every migration applied; the records are unchanged | Integration |
| E12-REQ-40 | An installation on one release, the guide alone, the next release | The version report shows the new release; a member finds their progress | Manual session, needs two releases |

## Notes

- Docs sync: `docs/workflows/upgrade-onda.md`, both indexes.

## References

- parent — _bmad-output/initiative-onda-v1/tickets/epic-install-and-upgrade/epic-install-and-upgrade.md
