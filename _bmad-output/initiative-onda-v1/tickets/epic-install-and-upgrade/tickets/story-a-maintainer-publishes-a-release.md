---
id: 3
type: story
title: "A maintainer publishes a release"
parent: epic-install-and-upgrade
covers: [E12-REQ-20, E12-REQ-21, E12-REQ-22, E12-REQ-23]
okrs: []
context:
  - docs/adr/0037-one-image-and-database-command.md
  - docs/adr/0015-cloud-and-self-hosted.md
  - docs/adr/0030-settings-in-environment.md
  - docs/features/installation-and-upgrades.md
  - docs/development-guide/implementation-rules.md
  - docs/testing/README.md
after: [1, 2]
refined: true
hitl: false
risk: medium
---

# A maintainer publishes a release

## Description

Pushing a version tag publishes the image and a release with its notes. CI guards released migrations.

## Requirements

- **E12-REQ-20 — Image:** A tag `vX.Y.Z` shall publish the image as `ghcr.io/onda-learn/onda:X.Y.Z`. The tag must equal the version in `package.json`.
- **E12-REQ-21 — Notes:** The release shall carry the notes of that version from `CHANGELOG.md`, with an "Upgrade notes" part and the Supabase versions tested.
- **E12-REQ-22 — Released migrations:** CI shall fail when a migration file differs from the same file at the newest release tag, or is removed.
- **E12-REQ-23 — Image contents:** The image shall hold the migration files and the database command.

## Invariants & Boundaries

- The workflow uses the repository's own token. It needs no stored secret.
- A release runs the same checks as a pull request before it publishes.
- Nobody pushes a tag as part of this story. The maintainer cuts the first release.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E12-REQ-20 | A tag that differs from `package.json` | The workflow fails before it publishes | Unit on the check script |
| E12-REQ-22 | Change a released migration; add a new one; with no tag yet | Fails; passes; passes | Unit on the check script |
| E12-REQ-23 | Build the image, run the database command in it against the local stack | Nothing to apply | Manual, recorded |

## Notes

- Docs sync: `CONTRIBUTING.md` release steps; `CHANGELOG.md` is new.

## References

- parent — _bmad-output/initiative-onda-v1/tickets/epic-install-and-upgrade/epic-install-and-upgrade.md
