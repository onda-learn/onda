---
runScope: 'system'
runKey: 'system'
workflowStatus: 'completed'
totalSteps: 5
stepsCompleted: ['step-01-detect-mode', 'step-02-load-context', 'step-03-risk-and-testability', 'step-04-coverage-plan', 'step-05-generate-output']
lastStep: 'step-05-generate-output'
nextStep: ''
lastSaved: '2026-12-21'
inputDocuments:
  - _bmad-output/initiative-onda-v1/prd-onda-v1/prd-onda-v1.md
  - _bmad-output/initiative-onda-v1/ux-quick-onda/EXPERIENCE.md
  - _bmad-output/initiative-onda-v1/arch-spine-onda-v1/arch-spine-onda-v1.md
  - docs/adr/0010-member-rights.md to docs/adr/0019-studio-authoring.md
  - docs/data-models/public/
  - docs/features/
  - docs/workflows/
  - docs/development-guide/implementation-rules.md
---

# Test design progress: system

> **Build note, 2026-12-21.** ADR-0019 was rejected. Entering content in Supabase Studio is only a shortcut for the first runnable version. Rules that this document derives from ADR-0019 are out of scope: database enforcement for every role, tests on a privileged connection, and the publication function's rule-by-rule checks. They return with the lesson form.

## Step 1: Mode

System-Level Mode, by explicit request (headless, `initiative-onda-v1`, v0.1). No prior checkpoint.

## Step 2: Context

Loaded PRD, UX, spine, ADR-0010 to ADR-0019, twelve table pages, feature and workflow pages, implementation rules. Knowledge: adr-quality-readiness-checklist, nfr-criteria, test-levels-framework, risk-governance, test-quality, playwright-cli. Stack: fullstack (Next.js + Supabase), no code yet. Contract testing not relevant: no Pact artifacts and no external API consumer. Browser exploration skipped: no running app.

Mid-run scope change from the maintainer (commit f194f6a, ADR-0019): Studio authoring, courses, link-only video, mock studio, preview. Outputs were rewritten against it.

## Step 3: Risk and testability

24 risks registered; 20 scored for the first release (6 high), 4 deferred. Blockers B-1 to B-4; recommendations C-1 to C-4.

## Step 4: Coverage

~180 cases (P0 52, P1 103, P2 23, P3 2); ~35 deferred. Every PR runs all three bands.

## Step 5: Outputs

- `test-design-architecture.md`
- `test-design-qa.md`
- `onda-handoff.md`

Checked against `checklist.md`: unique risk IDs, Score = P × I, one risk-linked row per scored risk, priority headings, ranges for effort, deferred risks outside the scored bands. No CLI browser session opened. `workflow.on_complete` is empty.
