---
title: Estimating a sustainable workload
type: how-to
status: draft
updated: 2026-12-20
---

# Estimating a sustainable workload

Use the [blank time log](workload-log.csv) and [fieldwork guide](fieldwork-guide.md) to compare the [three routes](workflow-map.md). **There is no measured Onda budget yet.** The numbers below test the arithmetic. Replace them with observed times and limits agreed by the people doing the work.

## Record the work

Choose one task, a common observation window and a unit of demand such as one request for help. Count unanswered requests. Use one row per person per activity. Use local random codes for people and requests. Keep the filled file privately outside Git.

- Record the route, week, role, phase and activity. Use setup, use, revision or retirement as the phase. Include preparation, search, teaching, practice, review, coordination, reorientation and repair. Count each minute once per person even if they hold two roles.
- A five-minute conversation between two people costs ten person-minutes. If the learner waited an hour first, record 60 minutes of elapsed wait once per request. Count actual follow-up work separately. Do not add passive wait to active minutes.
- Record the request outcome once on the learner’s closing row. Use independent success, assisted success, incorrect, unanswered, no opportunity or unknown. Keep the assessment window explicit. Record safety errors separately. Never treat missing evidence as success.
- Mark every row observed, simulated or estimated. Keep one-time study administration outside normal delivery costs. Include ordinary assessment work if the team will keep doing it.

## Compare feasible routes

First reject any route that fails the agreed safety, access or learning criteria. For each remaining route calculate total active person-minutes over the same window.

`total = setup + requests × mean use cost + revisions × mean revision cost + retirement`

Use all requests to estimate mean use cost, including work on unsuccessful requests. Calculate the observed total directly from log rows. The formula projects other volumes. Do not add the projection to the observed total.

Divide total minutes by independent successes to compare effort per successful result. Report success counts, missing outcomes and elapsed wait alongside the ratio. If no one succeeded, report that fact and leave the ratio undefined. Compare median and high-cost cases as well as the mean.

## Worked example with invented inputs

Assume a four-week window, 12 requests, one source revision and retirement at the end. All routes are assumed to meet the same quality criteria for this illustration.

| Route | Setup | Per request | Per revision | Retirement | Total person-minutes |
| --- | ---: | ---: | ---: | ---: | ---: |
| Conversation | 0 | 12 | 6 | 0 | 150 |
| Reference | 24 | 5 | 10 | 2 | 96 |
| Lesson | 60 | 4 | 18 | 6 | 132 |

With one revision the reference costs 36 fixed minutes and the lesson costs 84. The lesson saves one minute per request. They tie at 48 requests and the lesson first saves time at 49. With three revisions the tie moves to 64. At two requests and one revision, conversation costs 30 minutes, the reference 46 and the lesson 92.

For any pair, divide extra fixed time by the saving per request. If there is no saving per request, greater volume alone cannot repay extra fixed time. A higher-cost route may still be justified by better access or fewer serious errors. Record that trade-off separately.

## Check who can carry the work

For each person sum active minutes by week across roles. Compare the busiest week with their stated protected time. If a reviewer has 15 available minutes and a release requires 22 that week, the shortfall is seven minutes even if the team saves an hour. Move the release, reduce scope or find qualified coverage. Preserve required checks.

Before adopting a budget, report the observation dates, number of requests and revisions, forecast range, individual capacity shortfalls and assumptions. Ask each role privately whether the observed pace is sustainable. Recheck after a source change or staffing change. [WL5 evidence and limits](wl5/findings.md)
