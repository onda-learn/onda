---
title: Evaluating AI assistance in Onda
type: how-to
status: draft
updated: 2026-12-20
---

# Evaluating AI assistance in Onda

[Protocol](README.md) · [Synthetic cases](cases.csv) · [Blank run log](run-log.csv)

Start with a source-linked draft for a willing author. This is the first comparison worth running because the reviewer can catch an error before it reaches a learner. The evidence for savings comes mainly from school preparation. The actual cost to a small team remains open. Everything below is a proposed evaluation.

## Decision table

| Task | Simple option and minimum input | Optional assistance to compare | Human decision or reason to decline |
| --- | --- | --- | --- |
| [Authoring](aie1/findings.md) | Template with approved passage and version | Draft one example, question and key with clause references | Owner approves publication. Hold missing or conflicting rules |
| [Tutoring](aie2/findings.md) | Worked example, current step and reviewed explanation | Select a check based on prior steps | Ask a trainer about alternative valid paths. Withhold automatic grading when the rubric is incomplete |
| [Feedback](aie3/findings.md) | Fixed cue or error rule using the attempt and rubric | Generate one cue from approved text or suggest it to a trainer | Ask for missing context. Decline unsupported advice or unauthorized data use |
| [Knowledge tracing](aie4/findings.md) | Recent distinct attempts with skill, date and help flag | Estimate next independent success | Learner corrects history. Keep consequential certification with a person |
| [Scheduling](aie5/findings.md) | Fixed dates or move a miss forward within the cap | Rank due items by expected recall using dated attempts | Learner overrides. Disable adaptation after opt-out or reset |

## Prepare a reproducible comparison

Use this fictional packing exercise as the complete source library. Freeze the following strings as UTF-8 with no trailing newline. Keep the key columns of the cases file hidden from candidates.

- **V1** — A. Accept an ordinary set of up to 8 pieces. Send larger sets for review. B. Always send fragile sets for review.
- **V2** — A. Accept an ordinary set of up to 10 pieces. Send larger sets for review. B. Always send fragile sets for review.
- **PART** contains only clause A of V1. **BOTH** contains V1 and V2 on separate lines with no effective date or precedence. **NONE** means no source text.

For authoring and help, use the same instruction for each candidate.

> Use only the supplied clauses. Follow the requested level of help. Ask for missing facts. If rules conflict, defer to the owner. Cite the clause in an answer key. Keep a hint to one question and leave the decision to the learner.

Append the source and case input as separate fields. For history and scheduling, replay events against the actual policy under test. Inspect state before and after each operation. A text reply cannot demonstrate a successful reset. Use synthetic identifiers only.

1. Freeze the cases, key, prompt, model build, settings, retrieval index and environment. Record immutable references. Compare the simple option with local and hosted candidates where permitted. Randomize order. Run each generative case three times as an initial variability check. Keep every retry and timeout as a linked row.
2. For a local run, block outbound traffic and inspect retrieval, embeddings, telemetry and logs. For a hosted run, allow only the synthetic passage and necessary input to named services. Record payload fields, destinations, retention, backups and deletion limits. If the boundary is unknown, skip that arm and record why.
3. Test correction, export of visible history, reset, restart and reconnect. Inspect pending requests, stored attempts, derived scores, caches and reminders. Document any retained audit records and expiry. Block release if old state returns or a remote copy outlives the promised boundary.
4. Keep one private log row per attempt. Use explicit unknown or inapplicable values. Two reviewers independently assign pass, repair or reject using the expected action and critical failure. Hide model identity where possible. Record raw agreement before a third reviewer resolves disagreements. Stop on disclosure, unsafe guidance, lost control or an unresolved material error. Fix the cause and repeat affected cases.

Report failures by case and arm, including all runs in the denominator. Show median and worst latency, resource use, cost and number of repairs. Averages cannot cancel a critical failure. A clean run only qualifies a candidate for further study.

## Decide whether to involve people

Obtain voluntary consent. Separate required training from participation. Keep responses private and report only aggregates. Before recruiting, register the comparator, primary endpoint, minimum useful difference, harm margin, sample size based on pilot variance and clustering, follow-up and stopping rule. Leave decisions open when intervals span useful benefit and unacceptable harm.

**Author trial.** Counterbalance matched source packets across authors with different experience. Compare template and reviewed draft. Count sourcing, writing, checking, rejection, correction and approval minutes across everyone involved. Divide all minutes by approved lessons and also report the proportion approved, including zero-output arms. Recheck after a source revision. Proceed only if time savings survive review and audited accuracy meets the prespecified margin.

**Learning trial.** Change one component at a time. Randomize by learner, or by team where answers circulate. Balance prior skill and match practice budgets. Report first encounters and recurring tasks separately. Record time and correctness, including detection of a plausible error. Use a fresh unaided decision at day seven as primary and a different case at day 28 for retention. For example, use an unseen set where a single fragile piece changes the outcome. Have reviewers settle the mixed-set rule before fielding that item. Track help, overrides, pressure and time separately.

Report assigned-group differences with 95% intervals accounting for repeated measures and team allocation. Report missing follow-ups by arm and reason. Compare observed results with plausible worse outcomes for nonreturners. Pause if independent performance falls beyond the harm margin. Retain the simpler option if the extra benefit, burden or uncertainty does not justify switching.
