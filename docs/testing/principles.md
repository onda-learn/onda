---
title: "Testing principles"
type: reference
status: accepted
created: 2026-12-22
updated: 2026-12-22
related: [README.md, browser-tests.md, test-data.md, ../adr/0018-integration-tests.md]
tags: [testing, principles, bands, coverage]
---

# Testing principles

Rules for placing a test and for reporting what a run proves. They apply to people and to agents.

## Choose the band

- Put each assertion in the cheapest band that can prove it. The order is unit, integration, browser.
- A higher band never does a lower band's job. When behavior is logic plus a database rule, the logic gets a unit test and the rule gets an integration test.
- Prove a policy, a grant, a constraint, a trigger and a Postgres function on real Postgres.
- A denial, a validation error, an edge case and a boundary value go to the unit or integration band.
- Before you write a browser test, ask: can a database assertion or a unit test prove it? If yes, it is not a browser test.

| Behavior | Band |
| --- | --- |
| Scoring, validation, URL classification, reward and streak rules, placement of reef pieces | Unit |
| Who can read or change a row, publication rules, attempt and progress writes | Integration |
| A member completes a journey in a real browser | [Browser](browser-tests.md) |
| Look, copy, motion, touch, screen readers | [Manual](manual-testing.md) or the visual check |

## Report what a run proves

- A passing run shows that the tested cases pass. It does not show that the feature is correct.
- State what was tested and what was not.
- Separate what you observed from what you infer.
- Name the remaining risk: a device not tried, a path not covered, a test never seen failing.
- A test that passed after a retry is flaky. Report it as flaky, never as passed.

## Design cases from a model

- Name the risk first, then choose cases that cover it.
- Derive cases from a model: value partitions, boundaries, a decision table or state transitions.
- Drop a case that covers nothing new. A high test count proves nothing.
- Test hardest where bugs were found before. Read [`bugs/`](bugs/) and the session notes.
- A new kind of bug needs a new case. Running the same suite again does not cover it.

## Mocks

A mock proves only the code on the near side of it. Do not claim from a mocked test what only the real boundary shows: policy behavior, query results, browser rendering, a provider's response. Name the test that crosses the real boundary, or report the gap.

## When sources disagree

The higher source wins:

1. The maintainer's instruction for the task
2. `AGENTS.md`
3. Accepted ADRs, feature pages, workflow pages and data-model pages
4. Acceptance criteria and approved mocks
5. These testing pages
6. Existing tests and code. They are evidence, not product truth.

Report a real contradiction to the maintainer with both passages. Do not settle it silently.
