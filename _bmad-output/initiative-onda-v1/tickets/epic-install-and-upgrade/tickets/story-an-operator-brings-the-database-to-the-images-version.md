---
id: 2
type: story
title: "An operator brings the database to the image's version"
parent: epic-install-and-upgrade
covers: [E12-REQ-10, E12-REQ-11, E12-REQ-12, E12-REQ-13, E12-REQ-14, E12-REQ-15]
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

# An operator brings the database to the image's version

## Description

One command in the image applies the pending migrations. A running Onda reports its version and whether its database matches.

## Requirements

- **E12-REQ-10 — Apply:** The command shall apply each pending migration in name order, one transaction for each file, and record it where the Supabase CLI records its own.
- **E12-REQ-11 — Again:** A second run shall apply nothing and succeed.
- **E12-REQ-12 — Newer database:** The command shall refuse a database that records a migration the image does not hold.
- **E12-REQ-13 — Failure:** The command shall stop at the first failing file, name it and exit with an error. Earlier files stay applied.
- **E12-REQ-14 — One at a time:** A second run started during a first shall wait for it.
- **E12-REQ-15 — Version report:** One route shall report the image's version and whether the database matches, and nothing else.

## Invariants & Boundaries

- The web app never applies a migration.
- The command prints no connection string and no secret.
- `npm run db:reset` keeps working for developers.
- Write the failing test before each behavior.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E12-REQ-10 | An empty Supabase database | Every migration applied; the integration suite passes on it | Integration |
| E12-REQ-11 | Run twice | The second run reports nothing to apply | Integration |
| E12-REQ-12 | One extra record | Refused, database unchanged | Integration |
| E12-REQ-13 | A file with invalid SQL after a valid one | The valid one is recorded, the invalid one is named | Integration |
| E12-REQ-15 | Matching database; database one file behind | "match"; "behind" | Integration |
| Regression | The whole existing suite | Passes | All bands |

## Notes

- Docs sync: `docs/data-models/` for the function the route calls; `AGENTS.md` command table.

## References

- parent — _bmad-output/initiative-onda-v1/tickets/epic-install-and-upgrade/epic-install-and-upgrade.md
