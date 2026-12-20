---
title: AIE3 — What happens when help disappears?
type: explanation
status: first-pass-complete
updated: 2026-12-20
---

# AIE3 — What happens when help disappears?

[Protocol](../README.md) · [Evidence](evidence.csv) · [Search log](search-log.csv)

**First review, 20 December 2026 · Onda research, AI-assisted**

**Ask for an attempt, then offer one cue.** Keep a reviewed hint available even when generation is disabled. A learner can choose to see a solution, but that attempt must remain marked as assisted.

## Different interventions, different tests

In [Bastani et al.](https://doi.org/10.1073/pnas.2422633122), unrestricted help raised practice scores by 13.7 percentage points. Once access ended, exam scores fell by 5.4 points against a control mean of 32.1%, about 17% in relative terms. A tutor with teacher guidance and restrictions raised practice scores even more. Its exam estimate was close to zero. This leaves the contribution of any single safeguard unresolved. The [correction](https://doi.org/10.1073/pnas.2518204122) concerns an affiliation.

A carefully sequenced tutor could still be useful. [Kestin et al.](https://doi.org/10.1038/s41598-025-97652-6) found higher immediate physics scores with a custom tutor. Learners also had different pacing and settings. The headline ratio depends on a pooled pretest baseline. The comparison cannot isolate generated feedback or establish week-later retention.

[Pardos and Bhandari](https://doi.org/10.1371/journal.pone.0304013) screened math help before delivery. The disqualification counts in Table 1 sum to 23 across 74 questions while the narrative reports 24. Either count leaves substantial review work. Repeating test questions and excluding incomplete participants weaken transfer claims. A nonsignificant difference from human hints leaves equivalence open.

[Wang et al.](https://doi.org/10.26300/81nh-8262) instead gave suggestions to human tutors. The four-point improvement concerns session mastery. A team with an available trainer could test that approach separately.

## What carries over to work?

In [Shen and Tamkin’s randomized study](https://arxiv.org/pdf/2601.20245v3), 52 developers learned an unfamiliar library. Those given AI access scored 4.15 points lower on a 27-point unaided quiz immediately afterwards. This is 15.4 percentage points of the available score in version 3. Average completion time showed no clear improvement. The authors observed different ways of asking for help. Participants chose those strategies, so better scores among people who asked conceptual questions cannot prove that requiring such questions would help.

[Customer support data](https://doi.org/10.1093/qje/qjae044) offer a counterexample worth investigating. After rollout, previously assisted workers still handled chats faster during large outages. The outage analysis measured duration. It could not confirm that a particular chat was resolved. Rare interruptions and changes in case mix leave room for other explanations. Repeated exposure to useful responses may help people learn familiar tasks even when delegating a new task impairs understanding.

**Low confidence** about which mechanism dominates at work. Separate first encounters from recurring cases. On an independent task, measure both correctness and time, then ask the learner to spot a plausible error in a proposed solution. A quicker incorrect decision is a failure.

## What to test in Onda

**Moderate confidence** that assisted success can mask harm. **Low confidence** that free generation adds lasting value over an error-specific rule for adults.

For a confident wrong answer, point to the relevant condition and ask what changes if it fails. If the learner's reason is missing, ask for it before diagnosing. For conflicting instructions, defer to the owner. Compare fixed, error-specific and generated cues with identical reveal options and time limits. Score unsupported diagnoses, leaked answers and corrections separately. Prefer the rule unless generated cues improve independent decisions on new cases after seven days without increasing material errors. Stop for worse unaided performance even when completion improves.
