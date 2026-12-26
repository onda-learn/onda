---
type: epic
title: Install and upgrade
parent: initiative-onda-v1
covers: [CAP-13, E12]
okrs: [OKR-6]
invariants: []
sources:
  - _bmad-output/initiative-onda-v1/prd-onda-v1/prd-onda-v1.md
  - docs/features/installation-and-upgrades.md
  - docs/operator-guide/install-onda.md
  - docs/operator-guide/upgrade-onda.md
  - docs/adr/0015-cloud-and-self-hosted.md
  - docs/adr/0030-settings-in-environment.md
  - docs/adr/0028-job-queue.md
refined: false
risk: high
---

# Install and upgrade

## Description

An organization's operator installs Onda from a published release and moves it to a newer release without losing data. Onda supplies the release, the image, the database command and the guides. The operator supplies the servers.

## Outcome

An operator outside the project team has a working Onda from the guide alone, and upgrades it in a few minutes when a new version appears.

## Rules this epic settles

| Subject | Rule |
| --- | --- |
| Version | `MAJOR.MINOR.PATCH`. Before 1.0 a minor release may hold a breaking change. A patch release never does. |
| Release | One git tag, one image tagged with the version, and release notes. |
| Release notes | "Upgrade notes" lists every action the operator must take: a new or changed setting, a Supabase setting, a breaking change. The notes name the Supabase versions tested. |
| Image | The same image runs every installation, as web and as worker. It holds no value of an installation. Every such value is a setting read at start. |
| Database | One command in the image brings a database to the image's version. It works the same on Supabase Cloud and on a self-hosted stack. Running it again changes nothing. It refuses a database that is newer than the image. |
| Released migrations | A migration that shipped in a release never changes. A change is a new migration. |
| Upgrade | The operator chooses when. Back up, run the database command of the new image, then start the new web and worker. Onda never upgrades itself. |
| Skipping versions | Allowed. The database changes apply in order. |
| Going back | No downgrade. The operator restores the backup taken before the upgrade. |
| What an upgrade keeps | Members, lessons, learning records, conversations and files. |
| Version report | A running Onda reports its version and whether its database matches. |
| Changed code | An organization that changes Onda's code builds its own image and merges each new version itself. |
| Operator's part | Servers, domain, HTTPS, backups, sizing, SMTP and the Supabase upgrade, per ADR-0015. |

## Stories

| # | Story | Needs |
| --- | --- | --- |
| 1 | One image runs any installation | — |
| 2 | An operator brings the database to the image's version | — |
| 3 | A maintainer publishes a release | 1, 2 |
| 4 | An operator installs Onda from the guide | 3 |
| 5 | An operator upgrades to a new release | 4 |

Story 1 removes the build arguments: today the image bakes in the Supabase URL and the public key. Story 2 opens with the decision record for the database command, which closes the open point of ADR-0015, and adds the version report. Story 3 adds the check that a released migration did not change. Story 4 ends with a fresh Supabase Cloud project and a fresh self-hosted stack, each installed from the guide. Story 5 ends with an installation that holds members and learning records, moved from one release to the next.

## Done when

- The PRD check for this epic passes: see the PRD Epic map.

## Boundaries

- Non-goal: hosting Onda for an organization.
- Non-goal: installing or upgrading Supabase itself. The guide links to Supabase's own.
- Non-goal: Kubernetes charts, one-click installers and platform-specific guides. The guide covers Docker.
- Non-goal: automatic upgrades, and a notice inside Onda that a new version exists.
- Non-goal: a downgrade path.
- Non-goal: backup and restore tooling.
- Non-goal: merging a release into a modified copy.
- Onda sends nothing about an installation to the project.

## References

- prd — _bmad-output/initiative-onda-v1/prd-onda-v1/prd-onda-v1.md, section Epic map
- features — docs/features/installation-and-upgrades.md
- workflows — docs/operator-guide/install-onda.md, docs/operator-guide/upgrade-onda.md
- decisions — docs/adr/0015-cloud-and-self-hosted.md, docs/adr/0030-settings-in-environment.md, docs/adr/0028-job-queue.md
