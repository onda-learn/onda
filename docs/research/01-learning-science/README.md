# Learning Science review protocol

[Onda research plan](../README.md) · Track 01

| Review | Report | Supporting records |
| --- | --- | --- |
| LS1 · Lesson length | [Where should a lesson end?](findings.md) | [Evidence](evidence.csv) · [Search log](search-log.csv) |
| LS2 · Cognitive load and multimedia | [Choosing a format and pacing controls](ls2/findings.md) | [Evidence](ls2/evidence.csv) · [Search log](ls2/search-log.csv) |
| LS3 · Retrieval practice and feedback | [When should a learner answer a question?](ls3/findings.md) | [Evidence](ls3/evidence.csv) · [Search log](ls3/search-log.csv) |
| LS4 · Spacing and interleaving | [What should come back, when and in what order?](ls4/findings.md) | [Evidence](ls4/evidence.csv) · [Search log](ls4/search-log.csv) |
| LS5 · Transfer | [Can the learner use the skill without a prompt?](ls5/findings.md) | [Evidence](ls5/evidence.csv) · [Search log](ls5/search-log.csv) |

Use the [Learning Design Guide](learning-design-guide.md) to draft a lesson. Choose an [assessment example](assessment-examples.md) for recall, a procedure or a judgment task. The original LS1 protocol is preserved below.

## First decision

Should Onda suggest a 3–5 minute lesson by default, let the learning objective determine its length, or recommend a longer guided session for some tasks?

Start with a narrow comparison. For adults learning the same material with similar total study time, how does dividing instruction into short units affect what they can recall and apply later?

Treat 3–5 minutes as a candidate design choice. Record the actual durations in each study. A comparison between two short videos and one long video could inform segmentation without identifying an optimal duration.

## Review questions in order

| ID | Question | Decision for Onda |
| --- | --- | --- |
| LS1 | When does segmentation help or hurt retention and transfer? Does it interrupt a procedure or obscure connections between ideas? | Suggest a duration, keep a task intact or link several units with a shared example |
| LS2 | How do prior knowledge, cognitive load, learner control and the mix of text, slides, audio and video affect understanding? | Select a format, pacing controls and a way to show the whole task |
| LS3 | What changes when learners retrieve an answer before seeing an explanation? When does immediate or delayed feedback help? | Choose question placement, response format and feedback timing |
| LS4 | How do spaced practice and interleaving compare with repeating one task in a single session? | Decide what to revisit, when and in what order |
| LS5 | When can adults use a skill in a new situation? How do experience, reflection and opportunities to practice affect transfer? | Design an independent application task and identify skills that need coaching |

Use the limitations of each review to refine the next search. Keep motivation, workplace constraints and automation questions for their respective tracks.

## LS2 scope

LS1 left a practical question open. A chapter marker, a forced pause and a separate lesson can all change what someone sees. Which part of the presentation needs to change when a learner struggles?

Compare equivalent explanations with different visual, spoken or written support. Record prior knowledge separately from language proficiency. Distinguish effort ratings from errors, immediate understanding and performance on a new task. Check whether learners used the controls they were offered. Carry forward any uncertainty about exposure time, practice and delayed use.

For an authoring recommendation, state when to try it, who might be disadvantaged and what would change the decision. Keep access to essential information available across formats.

## LS1 search and screening

1. Search ERIC and Google Scholar. Use Semantic Scholar or OpenAlex to follow citations. Log the search date and any coverage or access limits.
2. Start with reviews from the preceding ten years. Trace earlier foundational work without a cutoff and search for newer experiments published since each review’s last search date.
3. Adapt these starting queries to each database and save the exact versions used.

```text
("microlearning" OR "micro-learning") AND (adult OR workplace OR vocational) AND (retention OR transfer)
("segmenting principle" OR "segmented instruction") AND (multimedia OR video) AND (review OR meta-analysis)
("instructional video" OR "short lessons") AND (duration OR length) AND ("delayed test" OR application)
("segmented instruction" OR microlearning) AND (fragmentation OR "prior knowledge" OR "complex tasks" OR "no effect")
```

4. Screen titles and abstracts, then check full texts. Include comparisons reporting instructional structure and a measured learning outcome. Prioritize adult workplace and vocational samples. Analyze university and school settings separately and explain any extrapolation.
5. Keep satisfaction, watch time and completion in a separate engagement record. Exclude promotional claims, duplicates and descriptions without an outcome from the effect comparison. Mark abstract-only records as leads until the methods and results can be checked.
6. Search for independent replication, corrections and contradictory findings for each claim that could change a default. Stop the first pass when the planned searches and citation checks are logged and the strongest alternative explanation has been addressed or flagged.

## What to extract

Copy these headers into the working files when the review begins.

**Search log** · `search-log.csv`

```csv
date,database,query,filters,hits,duplicates,screened,full_text_checked,included,exclusions_and_limits
```

**Evidence table** · `evidence.csv` · One row per comparison, outcome and follow-up. Reuse the same study ID for related rows.

```csv
study_id,citation,doi_or_url,publication_date,access_date,publication_status,locator,design,population,sample_size,prior_knowledge,task,intervention,comparator,unit_duration,total_study_time,spacing,practice_and_feedback,outcome,follow_up,effect_and_uncertainty,attrition,bias_and_limits,applicability
```

Separate self-paced pauses from shorter lessons delivered across days. Check whether one group received more examples, practice, feedback or total time. If several factors changed together, describe the combined intervention and leave the effect of duration unresolved. Avoid counting an experiment twice when it appears in overlapping reviews.

## What would count as learning?

Consider a lesson on asking open questions. This example illustrates assessment design and can be replaced with a different subject.

| Outcome | Example assessment |
| --- | --- |
| Immediate understanding | Identify which of two questions invites a fuller answer and explain why |
| Delayed recall | A week later, explain the idea without hints |
| Transfer | Write a useful question for an unfamiliar conversation without assistance |
| Application in practice | Describe an occasion when the learner tried it and what happened, marking self-report separately |

For the literature review, preserve each study’s actual follow-up interval. For a future pilot, a week is a proposed checkpoint. Define a scoring rubric before looking at responses. Record preparation time and learner effort alongside performance.

## First deliverable

Write `findings.md` with a short answer to LS1, the strongest contrary evidence, confidence by outcome and links to the evidence rows. Include a table covering facts, procedures and judgment tasks, marking missing evidence explicitly.

- If comparable studies support segmentation for a task, describe the conditions and the range of durations tested.
- If results vary by complexity or experience, propose conditional guidance for authors.
- If duration remains confounded, leave the default open. Sketch a pilot comparing one continuous lesson against the same lesson in shorter sections, holding content, total time, practice and feedback constant.

End with the decision we can make now, what would change it and the next question to investigate.
