---
title: AI in Education Research Protocol
type: reference
status: first-pass-complete
updated: 2026-12-20
---

# AI in Education Research Protocol

[Research plan](../README.md) · [Learning outcomes](../01-learning-science/learning-design-guide.md) · [Learner control](../02-behavioral-science/behavioral-design-guide.md) · [Workload](../03-workplace-learning/workload-budget.md)

When can assistance reduce the work needed to produce an accurate lesson or help an adult perform independently later? What would justify the additional data, cost and risk?

**Scope.** Adults learning at work, occasional authors, reviewers and trainers in small teams. Separate evidence from workplaces, higher education, schools and simulations. Compare routine recall, procedures and judgment. Treat author productivity, assisted task performance, prediction and delayed learning as separate outcomes.

## Decisions

### AIE1 — Generative authoring

[Findings](aie1/findings.md) · [Evidence](aie1/evidence.csv) · [Search log](aie1/search-log.csv)

Compare a person using a template with a person checking a draft generated from the same source. Include source selection, editing, rejection and final approval. Count unsupported claims, omitted exceptions, ambiguous items and reviewer disagreement. Prefer the template if review erases time savings. Stop release for an unresolved material error.

### AIE2 — Intelligent tutoring systems

[Findings](aie2/findings.md) · [Evidence](aie2/evidence.csv) · [Search log](aie2/search-log.csv)

Compare structured tutoring with worked examples, fixed hints, ordinary practice and human tutoring. Separate step checking from conversational generation. Look for prior skill, task structure, equal practice time and performance on a new problem after support is removed. Use a simpler path if the gain depends on extra content or time.

### AIE3 — Adaptive feedback and generative tutors

[Findings](aie3/findings.md) · [Evidence](aie3/evidence.csv) · [Search log](aie3/search-log.csv)

Compare a fixed hint, a rule keyed to an error and a generated hint. Examine factual accuracy, diagnosis, premature answers, uncertainty, learner effort and transfer. Include confident wrong responses, incomplete questions and conflicting sources. Reject an intervention that improves assisted completion while harming unaided work.

### AIE4 — Knowledge tracing

[Findings](aie4/findings.md) · [Evidence](aie4/evidence.csv) · [Search log](aie4/search-log.csv)

Compare recent independent performance and simple statistical models with sequence models. Examine cold starts, repeated items, hints, time gaps, calibration and false mastery. Separate prediction on future attempts from a decision to skip practice. Reject a more complex model if its advantage disappears on new learners or items, or if learners cannot correct their history.

### AIE5 — Adaptive review scheduling

[Findings](aie5/findings.md) · [Evidence](aie5/evidence.csv) · [Search log](aie5/search-log.csv)

Compare a transparent fixed schedule with an error-based rule and a personalized scheduler. Keep item pools and time budgets comparable. Measure delayed recall, transfer, unnecessary reviews, overload and overrides. Include people who return late. Prefer the fixed option if extra reviews explain the gain or the schedule creates pressure.

## Evidence procedure

Follow the [shared confidence rules](../README.md#how-we-evaluate-evidence). Search English-language syntheses and original comparisons. Seek null results, adverse effects, replications, corrections and time-matched controls. Include benchmark studies for technical claims only. Exclude marketing claims from effect estimates. Record design, population, comparator, task, timing, uncertainty, attrition and applicability. Flag overlapping samples. Do not pool unlike outcomes.

For each direction publish findings.md, evidence.csv and search-log.csv. Record the access level and unknown counts. Add stable records to the [catalog](../sources.csv) and [bibliography](../references.bib). Keep paper copies outside Git. State confidence, competing explanations, limits and a test that could reverse the decision.

## Evaluation constraints

1. Start with public or synthetic tasks. Freeze the source version, prompt, scoring key, allowed help and data boundary. Include clean, incomplete, ambiguous, conflicting and revised sources. Test when the correct action is to ask, defer to an owner or decline.
2. Compare local and hosted candidates on identical inputs and repeat runs. Record model identifier, version, configuration, prompt, source, date, output, latency, resource use and reviewer decisions. Account for separate embedding, logging and retrieval services. Document what leaves the installation and what remains after a reset.
3. Score independently before reconciliation. Keep factual errors separate from style. Count rejected attempts, retries, timeouts and corrections. Do not let the system under test decide its own success.
4. Before any participant study obtain voluntary consent and set a primary outcome, sample size, useful difference, harm limits, follow-up and missing-data analysis. Use a fresh independent task at seven days and a longer retention check where feasible. Separate voluntary practice from required training. Keep individual responses private.
5. Stop on unintended disclosure, unsafe guidance or loss of learner control. Preserve a usable path without personalization. A passing synthetic test permits further evaluation only.

## First review outputs

[Decision table and evaluation plan](evaluation-plan.md) · [Synthetic cases](cases.csv) · [Blank run log](run-log.csv)

This focused review includes 21 publications with 23 evidence rows. We checked full texts for 16 and used abstracts or evaluation summaries for five. Search logs count a publication once within each review. The Sonnet headless queries were a separate discovery pass. A supplementary Lumina wiki search on independent performance after AI withdrawal led to two public studies checked directly for AIE3. The logs record reported queries, with unknown retrieval totals. Screening was selective and correction checks were limited. The comparison cases are proposals. No Onda intervention has been evaluated here.
