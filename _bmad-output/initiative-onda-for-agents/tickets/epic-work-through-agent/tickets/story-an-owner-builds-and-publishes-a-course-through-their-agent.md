---
id: 4
type: story
title: "An owner builds and publishes a course through their agent"
parent: epic-work-through-agent
covers: [E14-REQ-61, E14-REQ-62, E14-REQ-63, E14-REQ-64, E14-REQ-65, E14-REQ-66, E14-REQ-67, E14-REQ-68, E14-REQ-69, E14-REQ-70, E14-REQ-71, E14-REQ-72, E14-REQ-73, E14-REQ-74, E14-REQ-75, E14-REQ-76, E14-REQ-93, E14-REQ-77, E14-REQ-78, E14-REQ-79, E14-REQ-92]
okrs: [OKR-8, OKR-9]
invariants: [INV-11, INV-12, INV-15, INV-16]
context:
  - _bmad-output/initiative-onda-for-agents/tickets/epic-work-through-agent/arch-epic-work-through-agent/arch-epic-work-through-agent.md
  - _bmad-output/initiative-onda-for-agents/arch-spine-onda-for-agents/arch-spine-onda-for-agents.md
  - docs/features/courses.md
  - docs/workflows/manage-course.md
  - docs/workflows/build-course-with-agent.md
  - docs/development-guide/implementation-rules.md
after: [3]
refined: true
hitl: false
risk: high
---

# An owner builds and publishes a course through their agent

## Description

A member's agent creates a course, places the lessons in lectures, sets the cover and the course quiz, and publishes it. The owner finds every lesson in its place. With stories 1 and 2, the maintainer's agent builds the starter-content course.

## Requirements

- **E14-REQ-61 — Create a course:** WHEN a member's tool creates a course with an id that the tool made, the API shall store a draft course that the member owns.
- **E14-REQ-62 — Repeat:** IF the API receives a creation with an id that it already stored, THEN it shall return the stored course and store nothing.
- **E14-REQ-63 — Read:** WHEN a tool asks for a course that its member can read, the API shall return its status, audience and readable lessons in order.
- **E14-REQ-64 — My courses:** The API shall list the courses that a member owns or can read, with a search by title.
- **E14-REQ-65 — Lessons to place:** The API shall list the published lessons and the member's own shared lessons, with a search by title.
- **E14-REQ-66 — Arrange:** WHEN the owner's tool saves an arrangement, the API shall store the lectures and their lessons in the given order in one write.
- **E14-REQ-67 — Refused lesson:** IF an arrangement holds a lesson that the owner cannot place, or one lesson twice, THEN the API shall refuse it and name that lesson.
- **E14-REQ-68 — Title and theme:** WHEN the owner's tool sets the title, the description or one of the three themes, the API shall store it.
- **E14-REQ-69 (OKR-8) — Publish:** WHEN the owner's tool publishes a draft or an unpublished course, the API shall publish it for invited members or its earlier audience.
- **E14-REQ-70 — Unpublish:** WHEN the owner's tool unpublishes a published course, the API shall unpublish it.
- **E14-REQ-71 — Disabled course:** IF the owner's tool publishes a disabled course, THEN the API shall refuse and say that an admin enables it first.
- **E14-REQ-72 — Delete:** WHEN the tool of the owner or of an admin deletes a course, the API shall hide the course and keep its lessons.
- **E14-REQ-73 — Not the owner:** IF a tool asks for an owner's task on a course that its member does not own, THEN the API shall refuse it.
- **E14-REQ-74 — Hidden course:** IF a tool asks for a course that its member cannot read, THEN the API shall answer that it is not found.
- **E14-REQ-75 — Ask first:** The skill shall tell the agent to ask its member before it publishes, unpublishes, disables or deletes a course.
- **E14-REQ-76 — Skill:** The skill shall teach an agent to build, arrange and publish a course.
- **E14-REQ-93 (OKR-8) — Guide:** The guide shall take a member from their material to a published course without other help.
- **E14-REQ-77 — Illustration:** WHEN the owner's tool chooses one of the 24 illustrations or clears the cover, the API shall store the choice.
- **E14-REQ-78 — Uploaded cover:** WHEN the owner's tool sends a cover picture, Onda shall verify the file before the course shows it.
- **E14-REQ-79 — Course quiz:** WHEN the owner's tool turns the course quiz on or off, the API shall store the choice.
- **E14-REQ-92 — Refused cover:** IF a cover file fails its check, THEN the API shall refuse it and say why.

## Invariants & Boundaries

- INV-11 — Member identity.
- INV-12 — Same rules.
- INV-15 — Version check.
- INV-16 — Stable contract.
- Must not change: the learner screens of a course, and the reward for finishing one.
- Must not change: a new arrangement changes no lesson and no learning record.
- Out: members and opening to everyone (story 5), and the admin tasks except deleting (story 6).
- Out: a choice about the treasure. It stays automatic.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E14-REQ-61, E14-REQ-62 | Create with an id, twice | One draft course for invited members, owned by the caller | Integration test |
| E14-REQ-63, E14-REQ-64, E14-REQ-74 | Read and list as the owner, a course member, another member and an admin | Each reads what the courses page allows; others get `not_found` | Integration test |
| E14-REQ-64, E14-REQ-65 | Search with and without accents | The same items | Integration test |
| E14-REQ-65 | Published lessons, own shared ones, drafts, shared ones of others | The first two only | Integration test |
| E14-REQ-66 | Three lectures with lessons, then a new order, then a removed lecture | The stored order is the given one; a kept lecture keeps its id | Integration test |
| E14-REQ-66 | Arrange a course that a learner has started | Progress and rewards stay | Integration test |
| E14-REQ-67 | A draft; a shared lesson of someone else; one lesson twice | Refused, the lesson is named, and the former arrangement stays | Integration test |
| E14-REQ-68, E14-REQ-77, E14-REQ-79 | Title, description, theme, illustration, no cover, quiz on and off | Each is stored; another value is refused | Integration test |
| E14-REQ-78, E14-REQ-92 | A PNG cover; a text file named `.png`; a file of another member | The course shows the first; the others are refused | Integration test |
| E14-REQ-69, E14-REQ-70, E14-REQ-71 | Publish a draft, unpublish, publish again, publish a disabled course | Three changes; then a refusal that says an admin enables it first | Integration test |
| E14-REQ-72 | Delete as the owner, as an admin and as another member | Hidden for the first two, and the lessons stay; refused for the third | Integration test |
| E14-REQ-73 | Each owner's task by a course member and by an admin | `forbidden` | Integration test |
| E14-REQ-69, E14-REQ-79 | A learner finishes the course, with the quiz on and off | A treasure each time; the course quiz only when it is on | Browser test |
| E14-REQ-75, E14-REQ-76, E14-REQ-93 | A new agent with the skill and the guide builds the starter course | Three lectures and eleven lessons; it asks before it publishes | Session with a new agent |

Verify: Through the tool, create a course with three lectures, place published lessons, set a cover and publish it. The owner finds each lesson in its place on a phone, with the cover. A learner who finishes the course is offered the course quiz and earns a treasure. With the quiz turned off, the map offers none. A text file sent as a cover is refused. Another member's tool cannot change the course, and a draft lesson is refused by name.

## References

- design — _bmad-output/initiative-onda-for-agents/tickets/epic-work-through-agent/arch-epic-work-through-agent/arch-epic-work-through-agent.md (AD-24, AD-30)
- architecture — _bmad-output/initiative-onda-for-agents/arch-spine-onda-for-agents/arch-spine-onda-for-agents.md (AD-14, AD-15, AD-17, AD-19)
- feature — docs/features/courses.md
- feature — docs/features/my-ocean.md
- workflow — docs/workflows/build-course-with-agent.md
- convention — docs/development-guide/implementation-rules.md
