# Onda research plan

**Status** — The first five Learning Science reviews are complete. Read [LS1 on lesson length](01-learning-science/findings.md), [LS2 on multimedia and cognitive load](01-learning-science/ls2/findings.md), [LS3 on retrieval practice and feedback](01-learning-science/ls3/findings.md), [LS4 on spacing and interleaving](01-learning-science/ls4/findings.md) and [LS5 on transfer](01-learning-science/ls5/findings.md).

[Onda](../../README.md) starts with a question. What could I learn this morning and use this afternoon? For the person preparing the lesson, there’s another question. How much work will it take to share what I know?

We want to find out when short, self-directed lessons help adults remember and apply what they learn, and how a small team can sustain that practice without a dedicated learning and development (L&D) department. We’ll keep the subject matter open. The same design should be questioned across different skills, levels of experience and working conditions.

## Research sources

Use the [source catalog](sources.csv) to find a paper and see how it informed a review. The same keys appear in the [BibTeX bibliography](references.bib). A source can appear in the catalog even if the review excluded it. Check each review’s evidence table before citing a result.

Commit links and original notes only. Keep papers you have permission to download in `.research-library/` at the repository root. Git ignores this directory. The catalog’s `local_path` is relative to that directory. The SHA-256 hash identifies the exact copy we checked. A blank path means we have no local copy on record.

## Research sequence

| Order | Track | Decision it informs | First deliverable |
| --- | --- | --- | --- |
| 1 | [Learning Science](01-learning-science/README.md) | When should we split a lesson, and what should stay together? | Lesson design guide and assessment examples |
| 2 | [Behavioral Science](#02-behavioral-science) | How should Onda invite people back after a break? | Motivation and recovery design options |
| 3 | [Workplace Learning](#03-workplace-learning) | Who can create, check and maintain a lesson with limited time? | Workflow map and workload budget |
| 4 | [AI in Education](#04-ai-in-education) | Which tasks benefit from AI, and who retains control? | Evaluation plan for authoring and personalized practice |
| 5 | [Product and Competitive Research](#05-product-and-competitive-research) | What can we learn from existing tools, and where could Onda help? | Reproducible comparison of real tasks |

Start with learning outcomes. Use them to judge whether a habit is useful. Study how people teach each other before automating their work. Once we have criteria from those tracks, compare products against the same criteria. Revisit earlier decisions whenever a later track challenges them.

## 01 Learning Science

Use the [Learning Design Guide](01-learning-science/learning-design-guide.md) to plan a short lesson. The [assessment examples](01-learning-science/assessment-examples.md) include prompts, corrections and scoring criteria for three kinds of tasks.

The [review protocol](01-learning-science/README.md) links each decision to its findings, evidence table and search log.

## 02 Behavioral Science

The [review protocol](02-behavioral-science/README.md) covers BS1 through BS5. Read [BS1 on motivation and goal choice](02-behavioral-science/bs1/findings.md) and [BS2 on habits, targets and reminders](02-behavioral-science/bs2/findings.md).

**Question.** Would someone choose to come back tomorrow? What about after missing two weeks?

- Examine autonomy, competence and social connection through research on self-determination, habit formation, attention, flow and rewards. Look for evidence of pressure, avoidance and loss of interest alongside engagement.
- Compare a self-chosen weekly goal, a team streak and an experience with no visible streak. Check who can see missed days, how reminders work and whether opting out carries a social cost.
- Sketch the return experience after a missed session. Ask volunteers to walk through it. Separate voluntary use from mandatory training and manager prompts.

**Decision.** Record which reminders and social features to offer by default, make optional or avoid. Track voluntary return after a gap, perceived pressure, opt-outs and delayed learning together. If return rates rise while people feel obliged to protect a team score, revise the design before adopting it.

- [BS3 — Attention and resumption](02-behavioral-science/bs3/findings.md)

- [BS4 — Rewards and social motivation](02-behavioral-science/bs4/findings.md)

- [BS5 — Returning after a break](02-behavioral-science/bs5/findings.md)

## 03 Workplace Learning

**Question.** How does one colleague’s useful explanation become something another can find, trust and apply later?

- Review research on informal learning, peer teaching, knowledge sharing and transfer in small and medium-sized organizations. Compare teams with and without L&D specialists. Look for cases where direct conversation already works well.
- Invite learners, occasional authors and experienced trainers to reconstruct the last time they taught or learned a task. Ask what prompted it, who checked the advice and what happened when it changed.
- Map the same task through a conversation, a shared document and a short lesson. Count preparation, review, corrections, coordination and upkeep. Include time spent by everyone involved.

**Decision.** Define the simplest viable path from draft to correction or retirement. Identify who owns accuracy, when expert review is essential and when a lesson adds unnecessary work. Derive a time budget from observed alternatives and what participants consider sustainable.

## 04 AI in Education

**Question.** When does AI save people work or improve independent learning, and when does it get in the way?

| Task | Comparison | What to check |
| --- | --- | --- |
| Authoring | A person using a template versus a person reviewing an AI draft from the same source | Total time to an approved lesson, unsupported claims, omissions, corrections and reviewer agreement |
| Tutoring | A worked example or fixed hint versus an adaptive hint | Quality of feedback, premature answers and performance on a new task without help |
| Review scheduling | A fixed schedule versus one adapted to previous responses | Delayed recall, unnecessary repetition, incorrect assumptions about mastery and learner control |

Review intelligent tutoring, knowledge tracing, adaptive feedback and generative AI separately. Record the model, version, prompt, source material and evaluation date. Use public or synthetic material first. Include ambiguous, incomplete and conflicting sources and check whether the system asks for clarification.

**Decision.** Specify when to use a simple rule, offer AI assistance, require human review or decline to generate an answer. Document what data each option needs, what leaves the deployment and how learners can correct or reset personalization. Evaluate hosted and local options under the same tasks.

## 05 Product and Competitive Research

**Question.** How well can someone teach, practice and revisit one useful idea with tools available today?

Sample at least one accessible product from each group. Candidate names are starting points for investigation.

| Group | Candidates |
| --- | --- |
| Consumer learning | Duolingo, Brilliant, Khan Academy |
| Microlearning | 7taps, TalentCards, Axonify |
| Workplace learning | 360Learning, Sana, TalentLMS |
| Study and knowledge tools | Anki, RemNote, NotebookLM |
| Self-hostable learning platforms to investigate | Moodle, Frappe LMS, LearnHouse, Mentingo |

Use one fictional source document and a consistent walkthrough. Create and share a lesson, answer incorrectly, return after a break, correct the source and check what learners and managers can see. Compare with sharing a document directly. Record setup effort, steps, time, accessibility, data controls and deployment requirements.

Label each observation **tested**, **documented**, **reported by users**, **unverified** or **outside the product’s scope**. Record edition, platform, version and date. Check current documentation and a second independent source for any capability central to a proposed gap. Recheck feature and pricing details older than three months before publishing.

**Decision.** Produce a task comparison with patterns to borrow, risks to avoid and unmet needs to validate. A missing feature in the sample is insufficient evidence of market demand or educational benefit.

## How we evaluate evidence

This is a focused evidence review. Keep enough detail for a contributor to reproduce the search and challenge the interpretation.

1. **Frame the decision.** Name the population, task, alternative, outcome and follow-up period. Write down what would change the proposed design before searching.
2. **Find relevant evidence.** Start with recent systematic reviews and meta-analyses. Follow citations backward to original studies and forward to replications and critiques. Seek null results and adverse effects. Use interviews for lived experience and direct observation for usability.
3. **Keep a search log.** Record database, date, exact query, filters, counts, duplicate removal and reasons for exclusion. Disclose inaccessible texts and language limits. Label peer-reviewed work, preprints, vendor claims and firsthand observations separately.
4. **Check each important claim.** Link the original source, author or publisher, publication and access dates, and page, table or section. Check corrections, retractions, shared datasets and independent corroboration. Distinguish studies of students from studies of working adults.
5. **Explain disagreements.** Compare task difficulty, prior knowledge, time spent, follow-up, attrition and measurement. Preserve competing interpretations and record what evidence could resolve them.

| Confidence in a specific claim | Working rule | Design response |
| --- | --- | --- |
| High | Independent, relevant studies converge with limited risk of bias | Propose a default within the studied conditions |
| Moderate | Credible evidence has gaps in consistency, precision or relevance | Pilot a reversible option and state the uncertainty |
| Low | Evidence is indirect, isolated or affected by serious limitations | Keep it as a hypothesis |
| Unresolved | Evidence is missing or conflicts cannot yet be explained | Record the open question and use the simplest reversible alternative |

For participant research, obtain informed consent, make participation optional and keep identifiable notes and private materials out of the public repository. Report only anonymized findings. Agree on the primary outcome, follow-up, comparison, minimum useful difference and stopping criteria before running an experiment.

## From evidence to product decisions

For each track, keep a brief, search log, evidence table and findings in its numbered directory. Create the directory when work starts. Close the first pass once every priority question has a supported answer or an explicit gap, a counterargument, a confidence rating and a proposed next step.

Use this format for each decision.

| Field | What to record |
| --- | --- |
| Question and alternatives | What choice are we making, and for whom? |
| Finding and confidence | What did the sources show, under which conditions, and how sure are we? |
| Limits and dissent | What failed, who was missing and what might reverse the conclusion? |
| Implication for Onda | Which default, optional behavior or constraint follows? Which part reflects our values? |
| Next test | What will we compare, measure and do if the idea fails? |
| Traceability | Source links, review date, contributor and reason to revisit |

After the five reviews, publish the following in `synthesis/`.

- `learning-principles.md` — how Onda supports understanding, retention and application.
- `design-principles.md` — how those principles shape authoring, practice and learner control.
- `design-anti-patterns.md` — choices to avoid and the circumstances in which they cause problems.
- `open-questions.md` — unresolved disagreements and evidence gaps.
- `experiment-backlog.md` — tests ranked by potential harm, decision impact, uncertainty and effort.

Use the synthesis to draft the Product Brief. Keep personal values, empirical findings and untested product bets distinguishable throughout.
