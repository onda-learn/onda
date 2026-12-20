---
title: PC5 — Should a changed rule alter an old grade?
type: explanation
status: first-pass-complete
updated: 2026-12-20
---

# PC5 — Should a changed rule alter an old grade?

[Protocol](../README.md) · [Evidence](evidence.csv) · [Search log](search-log.csv)

Onda research, AI-assisted · 20 December 2026 · Moodle 5.1 self-hosted web, Quiz and manual enrollment, documentation only

[Moodle 5.1](https://moodledev.io/general/releases/5.1) is a comparison snapshot. Its release page flags the end of general bug fixes. Choose a supported release for any installation trial. Budget for the web server, database, updates, backup and restore before timing course creation. An existing administrator could make the incremental cost small.

## Two different reasons to edit a key

After [enrollment](https://docs.moodle.org/501/en/manual_enrolment), the teacher can [build a quiz](https://docs.moodle.org/501/en/mod/quiz/edit) and configure [review options](https://docs.moodle.org/501/en/Quiz_configuration). Decide when the learner may see an explanation. Inspect the [response report](https://docs.moodle.org/501/en/Quiz_results) for the instructor. A local manager's permissions require a separate role check.

**A faulty key.** Suppose a fragile set was marked acceptable under edition 1 by mistake. The [grades report](https://docs.moodle.org/501/en/Quiz_grades_report) describes a preview before regrading. A pinned question version and the latest version can give different results. Changing the number of choices can make an old response impossible to map. [Lane Community College](https://support.lanecc.edu/moodle-faculty-quiz-module/re-grading-quizzes-in-moodle) independently describes regrading all or selected attempts. Its installation may differ.

**A new rule.** Nine ordinary pieces correctly went for review yesterday. Accepting them today reflects a policy change. Regrading yesterday against today's key would turn a correct decision into an apparent error. Keep the old evidence and issue a fresh check. This is a proposed operating rule for Onda.

## What would change the decision?

**Moderate confidence** in configurable regrading. **Unresolved** for work per revision in a small team. Compare two teachers maintaining an existing Moodle instance and a simple sheet. Count administrator interventions, accidental grade changes and time until the revised item reaches learners. Check an open attempt, keyboard focus, mobile zoom and report access after withdrawal. No installation or timed trial was performed. If a configured quiz already handles the distinction cheaply, prefer that existing workflow.
