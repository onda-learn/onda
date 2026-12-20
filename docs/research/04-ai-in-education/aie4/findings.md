---
title: AIE4 — When can practice be skipped?
type: explanation
status: first-pass-complete
updated: 2026-12-20
---

# AIE4 — When can practice be skipped?

[Protocol](../README.md) · [Evidence](evidence.csv) · [Search log](search-log.csv)

**First review, 20 December 2026 · Onda research, AI-assisted**

**Keep the learner in control of review.** Show the latest independent attempts, when they happened and whether help was used. With no usable history, offer a fresh check or the normal sequence. A missing attempt says nothing about ability.

## Three questions behind a score

**Can a model rank future answers?** [Gervet et al.](https://theophilegervet.github.io/assets/pdf/gervet2020deep.pdf) found competitive logistic models with carefully constructed features. On algebra05 the logistic and feed-forward results differ by .002 AUC, less than their fold variability. Deep models have more room to help on large datasets with useful sequence information. A feature-rich logistic model still needs data. This result gives no accuracy guarantee for a two-attempt rule.

[Choffin et al.](https://hal.science/hal-02197659) show how counts over recent and older windows can represent forgetting. Some logs recur across these benchmarks. They describe behavior under previous scheduling policies. A different schedule changes which responses become observable.

**Can we trust a probability?** Even a useful ranking may systematically overstate success. For predictions around 80%, check how many learners actually succeed independently. Report counts, uncertainty and Brier score alongside calibration by history length, task and time gap. [Liu et al.](https://papers.neurips.cc/paper_files/paper/2022/file/75ca2b23d9794f02a92449af65a57556-Paper-Datasets_and_Benchmarks.pdf) show how one answer attached to multiple skills can inflate ranking scores. Predict all tags before updating any.

**Should that probability change practice?** In [simulations](https://educationaldatamining.org/EDM2013/papers/rn_paper_08.pdf), a stricter Bayesian threshold can exchange premature progression for unnecessary repetition. Real costs depend on the task. An incorrect skip matters more when mistakes are costly. Keep required verification independent of the model.

## Proposed test

Compare recent distinct unaided items, logistic regression, Bayesian knowledge tracing and a sequence model on the same chronological events. Hold out learners and item families separately. Exclude future hints, eventual duration and repeated versions of the target from the prediction inputs. Report cold starts separately.

**Moderate confidence** in the need for these benchmark controls. **Unresolved** whether prediction improves workplace learning. First simulate recommendations without changing anyone's practice. Sample suggested skips and repeats for fresh unaided probes. Count failed skips and minutes spent on already successful skills. Only test live recommendations if errors and burden improve across groups. Let a learner correct an assisted attempt, recompute or clear the history and opt out.
