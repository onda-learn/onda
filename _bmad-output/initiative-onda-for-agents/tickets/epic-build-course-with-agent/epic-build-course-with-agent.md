---
type: epic
title: Build a course with an agent
parent: initiative-onda-for-agents
covers: [CAP-17, E16]
okrs: [OKR-8, OKR-9]
invariants: [INV-11, INV-12, INV-15, INV-16]
sources:
  - _bmad-output/initiative-onda-for-agents/initiative-onda-for-agents.md
  - _bmad-output/initiative-onda-for-agents/prd-onda-for-agents/prd-onda-for-agents.md
  - docs/features/agent-access.md
  - docs/features/courses.md
  - docs/workflows/manage-course.md
  - docs/workflows/build-course-with-agent.md
companions:
  - _bmad-output/initiative-onda-for-agents/arch-spine-onda-for-agents/arch-spine-onda-for-agents.md
after: [epic-connect-agent, epic-write-lesson-with-agent]
refined: true
risk: high
---

# Build a course with an agent

## Description

An owner's agent creates a course through the tool, arranges its lectures and lessons, and publishes it. The agent also sets the cover and the course quiz, manages the course's members and asks to open the course to everyone. An admin's agent does the admin tasks. The rules of [courses](../../../../docs/features/courses.md) apply unchanged, and every row of [Manage a course](../../../../docs/workflows/manage-course.md) works through the tool.

## Outcome

A course owner and an admin change a course without the operator.

## OKRs

The [PRD](../../prd-onda-for-agents/prd-onda-for-agents.md#okrs) holds the bands and the checks.

| ID | Measure | Owning Stories |
| --- | --- | --- |
| OKR-8 | Course by agent: the course is built and published | 1 |
| OKR-9 | No hand edits, Good: no task of a course owner needs the operator | 1, 2 |
| OKR-9 | No hand edits, Excellent: no admin task on a course needs the operator | 3 |

## Invariants

- **INV-11 — Member identity:** The API shall act as one signed-in member on each request.
- **INV-12 — Same rules:** IF the feature rules deny an action to a member, THEN the API shall refuse that action.
- **INV-15 — Version check:** IF an installation is older than a command needs, THEN the tool shall refuse the command and name the needed version.
- **INV-16 — Stable contract:** The API shall keep each released operation of a version working across upgrades.

## Requirements

- **E16-REQ-01 — Create a course:** WHEN a member's tool creates a course with an id that the tool made, the API shall store a draft course that the member owns.
- **E16-REQ-02 — Repeat:** IF the API receives a creation with an id that it already stored, THEN it shall return the stored course and store nothing.
- **E16-REQ-03 — Read:** WHEN a tool asks for a course that its member can read, the API shall return its status, its audience and the lessons that the member can read, in order.
- **E16-REQ-04 — My courses:** The API shall list the courses that a member owns or can read, with a search by title.
- **E16-REQ-05 — Lessons to place:** The API shall list the published lessons and the member's own shared lessons, with a search by title.
- **E16-REQ-06 — Arrange:** WHEN the owner's tool saves an arrangement, the API shall store the lectures and their lessons in the given order in one write.
- **E16-REQ-07 — Refused lesson:** IF an arrangement holds a lesson that the owner cannot place, or one lesson twice, THEN the API shall refuse it and name that lesson.
- **E16-REQ-08 — Title and theme:** WHEN the owner's tool sets the title, the description or one of the three themes, the API shall store it.
- **E16-REQ-09 (OKR-8) — Publish:** WHEN the owner's tool publishes a draft or an unpublished course, the API shall publish it for invited members or its earlier audience.
- **E16-REQ-10 — Unpublish:** WHEN the owner's tool unpublishes a published course, the API shall unpublish it.
- **E16-REQ-11 — Disabled course:** IF the owner's tool publishes a disabled course, THEN the API shall refuse and say that an admin enables it first.
- **E16-REQ-12 — Delete:** WHEN the tool of the owner or of an admin deletes a course, the API shall hide the course and keep its lessons.
- **E16-REQ-13 — Not the owner:** IF a tool asks for an owner's task on a course that its member does not own, THEN the API shall refuse it.
- **E16-REQ-14 — Hidden course:** IF a tool asks for a course that its member cannot read, THEN the API shall answer that it is not found.
- **E16-REQ-15 — Ask first:** The skill shall tell the agent to ask its member before it publishes, unpublishes, disables or deletes a course.
- **E16-REQ-16 — Skill:** The skill shall teach an agent to build, arrange and publish a course.
- **E16-REQ-33 (OKR-8) — Guide:** The guide shall take a member from their material to a published course without other help.
- **E16-REQ-17 — Illustration:** WHEN the owner's tool chooses one of the 24 illustrations or clears the cover, the API shall store the choice.
- **E16-REQ-18 — Uploaded cover:** WHEN the owner's tool sends a cover picture, Onda shall verify the file before the course shows it.
- **E16-REQ-32 — Refused cover:** IF a cover file fails its check, THEN the API shall refuse it and say why.
- **E16-REQ-19 — Course quiz:** WHEN the owner's tool turns the course quiz on or off, the API shall store the choice.
- **E16-REQ-20 — Add a member:** WHEN the owner's tool adds an active member, the API shall put that member on the course's list.
- **E16-REQ-35 — Already a member:** IF the member is already on the list, THEN the API shall change nothing and report success.
- **E16-REQ-21 — Remove a member:** WHEN the owner's tool removes a member, the API shall take that member off the list and block their own rejoining.
- **E16-REQ-22 — Course members:** WHEN the owner's tool asks, the API shall list the members of the course.
- **E16-REQ-23 — Ask to open:** WHEN the tool of a published course's owner asks to open it to everyone, the API shall add the request to the admins' list.
- **E16-REQ-34 — Answers:** WHEN the owner's tool reads their course, the API shall return the state of its request to open and each admin's note.
- **E16-REQ-24 — Requests:** WHEN an admin's tool asks, the API shall list the waiting requests to open a course, the oldest first.
- **E16-REQ-25 — Approve:** WHEN an admin's tool approves a request, the API shall open that course to everyone.
- **E16-REQ-26 — Decline:** WHEN an admin's tool declines a request with a note of 1 to 500 characters, the API shall keep the audience and store the note.
- **E16-REQ-27 — Feature:** WHEN an admin's tool features a course or removes the mark, the API shall store it.
- **E16-REQ-28 — Disable:** WHEN an admin's tool disables a published or an unpublished course with a note of 1 to 500 characters, the API shall disable it.
- **E16-REQ-29 — Enable:** WHEN an admin's tool enables a disabled course, the API shall set it to unpublished.
- **E16-REQ-30 — Not an admin:** IF a tool asks for an admin task and its member is no admin, THEN the API shall refuse it.
- **E16-REQ-31 (OKR-9) — Operator guide:** The operator guide shall hold no course task that needs a database edit.

## Story Coverage Matrix

| Story | Chunky Vertical Slice | Requirements Covered | Binding Invariants | OKRs Moved |
| --- | --- | --- | --- | --- |
| **1** | An owner's agent builds and publishes a course | E16-REQ-01 to E16-REQ-16, E16-REQ-33 | INV-11, INV-12, INV-15, INV-16 | OKR-8, OKR-9 |
| **2** | An owner's agent sets the cover, the quiz and who reads the course | E16-REQ-17 to E16-REQ-23, E16-REQ-32, E16-REQ-34, E16-REQ-35 | INV-12, INV-15 | OKR-9 |
| **3** | An admin's agent does the admin tasks | E16-REQ-24 to E16-REQ-31 | INV-12, INV-15 | OKR-9 |

## Done when

- Every row of [Manage a course](../../../../docs/workflows/manage-course.md) works through the tool, for the right person only (PRD check for E16).
- The maintainer's agent builds the starter-content course on a new installation, three lectures and eleven lessons, and a member learns it (OKR-8, Passable).
- The integration band covers each refusal of the requirements, for each kind of caller.
- The operator guide holds no course task that needs a database edit (OKR-9, Good and Excellent).
- [Courses](../../../../docs/features/courses.md) and [Manage a course](../../../../docs/workflows/manage-course.md) state that a member does these tasks through an agent.

## Boundaries

- Non-goal: the counts of members who started and finished a course. Reports come later.
- Non-goal: a screen for any of these tasks.
- Non-goal: a group of members. The owner adds one member at a time, as the rule says.
- Non-goal: a change to the map, to Explore or to the course quiz itself.
- Touch point: the lesson services of E15 — the list of lessons to place builds on them; owner: E15.
- Non-goal: the recovery steps of the installation guide. They stay with the operator.
- Touch point: private file storage — a cover picture through a signed link (AD-19); owner: E15.
- Touch point: the Postgres functions for a course's status, audience and joining — the new services call them; owner: V1.

## References

- parent — _bmad-output/initiative-onda-for-agents/initiative-onda-for-agents.md, section Capabilities
- prd — _bmad-output/initiative-onda-for-agents/prd-onda-for-agents/prd-onda-for-agents.md, section Epic map
- architecture — _bmad-output/initiative-onda-for-agents/arch-spine-onda-for-agents/arch-spine-onda-for-agents.md (AD-14, AD-15, AD-17, AD-19)
- features — docs/features/courses.md, docs/features/agent-access.md
- workflows — docs/workflows/manage-course.md, docs/workflows/build-course-with-agent.md
- operator guide — docs/operator-guide/manage-courses.md

## Notes

- Decision (2026-12-26): No epic PRD. The courses page holds every rule, and this epic adds none.
- Decision (2026-12-26): Three stories by person: the owner builds, the owner sets who reads, the admin acts. Story 1 completes OKR-8.
- Assumption: The counts stay out as reports, although the courses page lists them under who manages a course.
- Assumption: The owner may change the course description. The data model allows it, and the courses page does not mention it.
- Open question: Manage a course lets an admin open a course without a request. The courses page needs the owner's request first. These requirements follow the courses page. Which is right?
- Assumption: A deleted course is in scope, because the PRD names every task of the owner and of an admin.
- Open question: How does the owner name the member to add: by email address, or from a list of members? A list shows members to each other. It blocks story 2.
