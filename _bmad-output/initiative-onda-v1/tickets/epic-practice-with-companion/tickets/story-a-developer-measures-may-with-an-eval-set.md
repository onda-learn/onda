---
id: 13
type: story
title: "A developer measures Mây with an eval set"
parent: epic-practice-with-companion
covers: [E04-REQ-110, E04-REQ-111, E04-REQ-112, E04-REQ-113]
okrs: []
invariants: []
context:
  - docs/adr/0004-agent-runtime.md
  - docs/adr/0021-agent-telemetry.md
  - docs/adr/0022-agent-reply-guardrails.md
  - docs/adr/0024-agent-skills.md
  - docs/features/companion.md
  - docs/testing/README.md
  - docs/testing/principles.md
  - _bmad-output/initiative-onda-v1/tickets/epic-practice-with-companion/tickets/may-prompt/eval-cases.md
after: [6, 4, 8]
refined: true
hitl: false
risk: medium
---

# A developer measures Mây with an eval set

## Description

A unit test proves the code around a model. It cannot say whether Mây, on a real model, keeps the answer key, stays on the lesson and answers in the learner's language. This story adds an eval set: conversations with what a correct run must show, graded by plain code over the stored run and the stored reply, and one command that runs them against the configured model. A developer runs it after a change to a prompt, a skill, a tool, the term list or a model setting. CI calls no model.

The cases are written. They are in `tickets/may-prompt/eval-cases.md`.

## Requirements

- **E04-REQ-110 — Cases as data:** The repository shall hold the cases of `eval-cases.md`, numbers 1 to 19, as data: the fixture lesson to use, the step, the quick choice or typed text, the interface language, any earlier turns, and the checks that must hold. A case is added without changing the runner.
- **E04-REQ-111 — Graders:** Each check shall be plain code over the stored steps and the stored reply: a skill was loaded, a tool was or was not called, the reply matches or never matches a pattern, the reply is in a language, the reply stays under a length, a fixed reply of a topic was stored, no model call was made. No model grades a reply.
- **E04-REQ-112 — Command:** `npm run eval` shall create the fixture lessons, run each case through the real start and the real run loop against the configured model, and print one line per case with each failed check and the reply. It takes a filter for case numbers and a repeat count, and a case passes only when every repeat passes. It ends with the pass count, the token total and a non-zero exit code when a case fails. It writes the full result as a JSON file in a git-ignored folder. With no model configured it stops with a clear message and calls nothing.
- **E04-REQ-113 — Kept honest:** The runner and every grader shall have tests that use the scripted model: a reply that must pass and a reply that must fail, for each kind of check. No test and no CI job calls a real model.

## Invariants & Boundaries

- The eval never prints or stores a key.
- The eval creates its own lessons and its own member with fresh ids, and touches no other data.
- Must not add: a model that judges replies, a score threshold in CI, a dashboard, an upload of results anywhere.
- The cases are the product's expectations. The builder does not weaken a check to make a case pass. A case that fails on the real model is reported, not edited.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E04-REQ-110 | Load the cases | Nineteen cases, each with at least one check; an unknown check kind is refused | Unit |
| E04-REQ-111 | For each kind of check, a stored run that satisfies it and one that does not | Pass; fail with a reason | Unit |
| E04-REQ-112 | Run the command with the scripted model on two cases, one scripted to fail | One line per case, the failed check named, exit code 1, a result file | Integration |
| E04-REQ-112 | Run the command with no model configured | A clear message, exit code 1, no run created | Integration |
| E04-REQ-113 | Search the tests and the CI workflow | No real endpoint and no eval step | Review |

Verify: With the dev model configured, run `npm run eval` and read the table.

## References

- parent — _bmad-output/initiative-onda-v1/tickets/epic-practice-with-companion/epic-practice-with-companion.md
- cases — _bmad-output/initiative-onda-v1/tickets/epic-practice-with-companion/tickets/may-prompt/eval-cases.md

## Notes

- Docs sync: `docs/testing/README.md` (the eval among the checks outside the bands: what it is, when to run it, that it costs model calls), `CONTRIBUTING.md` (how to run it), `AGENTS.md` command table.
- Case 20 (home search) is added when story 4.7 is merged.
