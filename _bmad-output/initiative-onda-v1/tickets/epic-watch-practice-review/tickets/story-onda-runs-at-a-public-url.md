---
id: 2
type: story
title: "Onda runs at a public URL"
parent: epic-watch-practice-review
covers: [E01-REQ-23, E01-REQ-24]
okrs: []
invariants: []
context:
  - docs/adr/0015-cloud-and-self-hosted.md
  - docs/adr/0014-no-worker-in-v0-1.md
  - _bmad-output/initiative-onda-v1/arch-spine-onda-v1/arch-spine-onda-v1.md
  - docs/development-guide/implementation-rules.md
after: [1]
refined: true
hitl: true
risk: medium
---

# Onda runs at a public URL

## Description

After the MVP boundary. Onda serves the learner journey at a public HTTPS URL from one Supabase Cloud project and one host for the Next.js app, with no worker. A person creates the Cloud project and the host account and holds their secrets.

## Requirements

- **E01-REQ-23.1 — URL:** Onda shall answer at one public HTTPS URL from the Docker image of story 8.1 or the host's Next.js build.
- **E01-REQ-23.2 — Cloud project:** The installation shall use one Supabase Cloud project with public signup disabled and the Onda redirect URL set.
- **E01-REQ-23.3 — No worker:** The deploy shall run the Next.js app only, with no worker or queue (ADR-0014).
- **E01-REQ-24.1 — Migrations:** The deploy steps shall apply every migration to the Cloud project with the Supabase CLI.
- **E01-REQ-24.2 — Env only:** The deploy shall differ from local only in environment variables.
- **E01-REQ-24.5 — Secret names:** The build shall expose no service key under a `NEXT_PUBLIC_` name.
- **E01-REQ-24.3 — Steps recorded:** `CONTRIBUTING.md` shall list the deploy steps, and the Supabase version tested.
- **E01-REQ-24.4 — Smoke:** WHEN a deploy finishes, the browser band's sign-in happy path shall pass against the public URL.

## Invariants & Boundaries

- Must not change: application code beyond configuration the deploy needs.
- Must not add: a self-hosted target here; the spike (8.3) and the release gate cover it.

## Verification

Build sequence: `bmad-tea-automate` in red mode writes the failing smoke test against a configurable base URL and an ATDD checklist; `bmad-build` then turns it green.

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E01-REQ-23.1, 24.4 | `BASE_URL=<public url> npm run test:e2e -- --grep sign-in` | Pass | Browser |
| E01-REQ-24.1 | Migration list on the Cloud project | Matches the repository | Manual |
| E01-REQ-24.5 | Build output scanned for the service key | Not present | Unit — `npm run test:unit` |
| E01-REQ-23.3, 24.2 | Deployed process list and env diff against `.env.example` | One app process; only env values differ | Manual |
| E01-REQ-24.3 | A second person deploys from `CONTRIBUTING.md` alone | Working URL | Manual |
| E01-REQ-23.2 | Signup attempt on the Cloud project | Refused | Manual |
| E01-REQ-23.1 | A person on a real phone at the URL | Signs in and completes a sample lesson | Manual |

Verify: Open the public URL on a real phone, sign in as a seeded member and complete a sample lesson.

## References

- parent — _bmad-output/initiative-onda-v1/tickets/epic-watch-practice-review/epic-watch-practice-review.md, section Requirements
- adr — docs/adr/0015-cloud-and-self-hosted.md
- adr — docs/adr/0014-no-worker-in-v0-1.md
- architecture — _bmad-output/initiative-onda-v1/arch-spine-onda-v1/arch-spine-onda-v1.md, section Deployment and environments
- convention — docs/development-guide/implementation-rules.md

## Notes

- hitl: a person creates the Supabase Cloud project and the app host account, and enters secrets.
- Assumption: The host is chosen at build time by the maintainer; the story names none, because the repository is public and the choice is the operator's.
- Assumption: The deployed seed creates test accounts only; real members come from Studio.
- Release checks: provides the deployed installation that every manual check and OKR-5 need.
