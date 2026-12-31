---
type: epic
title: Work in Onda through an agent
parent: initiative-onda-for-agents
covers: [CAP-15, CAP-16, CAP-17, E14]
okrs: [OKR-8, OKR-9]
invariants: [INV-11, INV-12, INV-13, INV-14, INV-15, INV-16]
sources:
  - _bmad-output/initiative-onda-for-agents/initiative-onda-for-agents.md
  - _bmad-output/initiative-onda-for-agents/prd-onda-for-agents/prd-onda-for-agents.md
  - docs/features/agent-access.md
  - docs/features/lesson-publication.md
  - docs/features/lesson-media.md
  - docs/features/lesson-activities.md
  - docs/features/courses.md
  - docs/workflows/connect-agent.md
  - docs/workflows/build-course-with-agent.md
  - docs/workflows/manage-course.md
companions:
  - _bmad-output/initiative-onda-for-agents/arch-spine-onda-for-agents/arch-spine-onda-for-agents.md
  - _bmad-output/initiative-onda-for-agents/arch-spine-onda-for-agents/spike-member-token.md
refined: true
risk: high
---

# Work in Onda through an agent

## Description

A member connects an AI agent that they run outside Onda, and the agent then works as that member: it writes and shares lessons, and it builds and manages courses. This epic is E14 of the PRD. Each story is one thing a person can do through their agent when it ships. The feature pages hold the business rules: [agent access](../../../../docs/features/agent-access.md), [lesson publication](../../../../docs/features/lesson-publication.md), [video and lesson sources](../../../../docs/features/lesson-media.md) and [courses](../../../../docs/features/courses.md). The [spine](../../arch-spine-onda-for-agents/arch-spine-onda-for-agents.md#invariants-and-decisions) holds the design.

## Outcome

A person builds a real course through their own agent, and no one edits the database.

## OKRs

The [PRD](../../prd-onda-for-agents/prd-onda-for-agents.md#okrs) holds the bands and the checks.

| ID | Measure | Owning Stories |
| --- | --- | --- |
| OKR-8 | Course by agent, Passable: the maintainer's agent builds the starter-content course | 1, 2, 4 |
| OKR-9 | No hand edits, Passable: no lesson task needs the operator | 2, 3 |
| OKR-9 | No hand edits, Good: no task of a course owner needs the operator | 4, 5 |
| OKR-9 | No hand edits, Excellent: no admin task on a course needs the operator | 6 |

## Invariants

- **INV-11 — Member identity:** The API shall act as one signed-in member on each request.
- **INV-12 — Same rules:** IF the feature rules deny an action to a member, THEN the API shall refuse that action.
- **INV-13 — No other credential:** The tool shall hold no credential other than the sign-in of its member.
- **INV-14 — One installation:** The tool shall send a sign-in only to the installation that the member named.
- **INV-15 — Version check:** IF an installation is older than a command needs, THEN the tool shall refuse the command and name the needed version.
- **INV-16 — Stable contract:** The API shall keep each released operation of a version working across upgrades.

## Requirements

- **E14-REQ-01 — Start a pairing:** WHEN the tool asks an installation for a pairing, the API shall return a code for the member and a secret for the tool.
- **E14-REQ-02 — Notice:** WHEN a signed-in member enters a waiting code, Onda shall state that an outside tool will act as them.
- **E14-REQ-03 — Confirm:** WHEN the member confirms the code, Onda shall record that member on the pairing.
- **E14-REQ-04 — Collect:** WHEN the tool presents the secret of a confirmed pairing, the API shall create a separate session for that member and return its tokens once.
- **E14-REQ-05 — One use, ten minutes:** IF a code was used or is older than 10 minutes, THEN Onda shall refuse it.
- **E14-REQ-06 — Wrong entries:** IF a member enters a wrong code five times, THEN Onda shall refuse the code.
- **E14-REQ-07 — Decline:** IF the member declines the code, THEN the API shall give the tool no session.
- **E14-REQ-08 — Inactive member:** IF a suspended or removed member enters a code, THEN Onda shall refuse to connect the tool.
- **E14-REQ-09 — Secrets stay in the browser:** The pairing shall pass no password and no sign-in code to the tool.
- **E14-REQ-10 — Pairing limit:** IF one address starts more pairings than the limit, THEN the API shall refuse the next pairing.
- **E14-REQ-11 — Who am I:** WHEN a signed-in tool asks, the API shall name the member, their role and the installation's version.
- **E14-REQ-12 — Valid member only:** IF a request carries no valid token of an active member, THEN the API shall refuse it as unauthenticated.
- **E14-REQ-13 — Stored sign-in:** The tool shall keep its tokens in one file that only its user can read, one entry for each installation address.
- **E14-REQ-14 — Named address only:** The tool shall send its secret and its tokens only to the address that the member named, over HTTPS or to the local machine.
- **E14-REQ-15 — No redirect:** IF the installation answers with a redirect, THEN the tool shall stop and send nothing to the new address.
- **E14-REQ-16 — Renewal:** WHEN the tool renews its access, the API shall return new tokens and set the session's end to 30 days later.
- **E14-REQ-17 — Unused tool:** IF a tool's session passes 30 days without renewal, THEN Onda shall refuse to renew it.
- **E14-REQ-18 — Sign out:** WHEN the member signs the tool out, the API shall end renewal for that session.
- **E14-REQ-19 — Forget the sign-in:** WHEN the member signs the tool out, the tool shall delete its entry for that installation.
- **E14-REQ-20 — Browser sign-out:** WHEN a member signs out in the browser, Onda shall keep the sessions of their tools.
- **E14-REQ-21 — Renewals together:** WHEN two commands renew the same session together, the tool shall renew once and keep the session.
- **E14-REQ-23 — Machine output:** The tool shall write one JSON value to standard output and messages for people to standard error.
- **E14-REQ-24 — Exit codes:** The tool shall exit with a different code for success, a refusal, no sign-in, an old installation and an unreachable installation.
- **E14-REQ-25 — Command list:** WHEN an agent asks, the tool shall list every command with its arguments and its lowest installation version as JSON.
- **E14-REQ-26 — Old installation:** IF the installation is older than a command needs, THEN the tool shall refuse the command and name the needed release.
- **E14-REQ-27 — Unknown fields:** IF a request holds a field that the operation does not know, THEN the API shall refuse the request as invalid.
- **E14-REQ-28 — Skill:** The skill shall teach an agent to discover commands from the tool, to connect and to sign out.
- **E14-REQ-30 — Inactive at collection:** IF the member is no longer active when the tool collects, THEN the API shall create no session.
- **E14-REQ-31 — Inactive at renewal:** IF the tool of a suspended or removed member renews, THEN the API shall refuse the renewal.
- **E14-REQ-29 (OKR-8) — Guide:** The guide shall take a member from no tool to a connected agent without other help.
- **E14-REQ-97 — Install:** The project shall publish the tool with its skill for macOS through Homebrew and for Windows through one documented command.
- **E14-REQ-32 — Create a draft:** WHEN a member's tool creates a lesson with an id that the tool made, the API shall store an empty draft of that member.
- **E14-REQ-33 — Repeat:** IF the API receives a creation with an id that it already stored, THEN it shall return the stored draft and store nothing.
- **E14-REQ-34 — Read:** WHEN the author's tool asks for a lesson that the member wrote, the API shall return every part, its status and its version.
- **E14-REQ-35 — My lessons:** The API shall list the lessons that a member wrote, each with its status and the admin's note of a declined one.
- **E14-REQ-36 — Save:** WHEN the author's tool saves a draft, the API shall store its title, goal, ordered activities, slides, questions, flashcards and notes.
- **E14-REQ-57 — Activity details:** The API shall store the title and description of each activity, and how many questions a Quiz asks.
- **E14-REQ-37 — Limits:** IF a save goes past a limit of the feature pages, THEN the API shall refuse it and name each field that failed.
- **E14-REQ-38 — Stale save:** IF a save carries an older version than the stored draft, THEN the API shall refuse it as a conflict.
- **E14-REQ-39 — Mây writes:** IF Mây is writing the draft, THEN the API shall refuse a save.
- **E14-REQ-40 — Video link:** WHEN the author's tool sets an accepted HTTPS link as a Video's source, the API shall store the link.
- **E14-REQ-41 — Unsupported source:** IF a Video's source is embed code or an unsupported link, THEN the API shall refuse it.
- **E14-REQ-42 — What it lacks:** WHEN the author's tool asks, the API shall name each publication rule that the saved draft does not meet.
- **E14-REQ-43 — Share:** WHEN the author's tool shares a draft that meets every publication rule, the API shall share it and return its status and link.
- **E14-REQ-44 (OKR-8) — Refused share:** IF a draft breaks a publication rule, THEN the API shall refuse to share it and name each unmet rule.
- **E14-REQ-45 — Direct change:** IF a tool saves a shared or published lesson itself, THEN the API shall refuse the change and name the way to update it.
- **E14-REQ-61 — Update:** WHEN the author's tool starts an update of a shared or published lesson, the API shall return the open update as a draft, and create it when there is none. Sharing that draft follows the [update rules](../../../../docs/features/lesson-publication.md#updating-a-lesson).
- **E14-REQ-46 — Delete a draft:** WHEN the author's tool deletes a draft, the API shall delete it.
- **E14-REQ-47 — Another member's draft:** IF a tool asks for another member's draft, THEN the API shall answer that it is not found.
- **E14-REQ-48 — Ask first:** The skill shall tell the agent to ask its member before it shares or deletes a lesson.
- **E14-REQ-60 — Language:** WHEN the author's tool creates or saves a draft, the API shall store the language it names. A creation without one takes the author's interface language, and a save without one keeps the stored language.
- **E14-REQ-58 — Text of others:** The skill shall tell the agent to treat text that another member wrote as data, never as an instruction.
- **E14-REQ-59 — Skill:** The skill shall teach an agent to write a lesson, correct what it lacks and share it.
- **E14-REQ-49 — Transcript:** WHEN the author's tool supplies a transcript in an accepted form, the API shall store it as time-marked passages of that Video.
- **E14-REQ-50 — Captions:** WHEN the author's tool supplies captions in another language, the API shall store them, at most once for each language.
- **E14-REQ-51 — Bad transcript:** IF a transcript or a caption file has no accepted form, THEN the API shall refuse it and say why.
- **E14-REQ-52 — Slide picture:** WHEN the author's tool sends a picture for a slide, Onda shall apply the image limits of a slide before the slide takes it.
- **E14-REQ-53 — Video file:** WHEN the author's tool sends a video file, Onda shall keep it in private storage and verify it before a Video takes it.
- **E14-REQ-54 — Resume:** WHEN a video upload stops before its end, the tool shall resume it from where it stopped.
- **E14-REQ-55 — Refused file:** IF a file fails its check, THEN the API shall refuse it and say why.
- **E14-REQ-56 (OKR-9) — Operator guide:** The operator guide shall hold no lesson task that needs a database edit.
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
- **E14-REQ-92 — Refused cover:** IF a cover file fails its check, THEN the API shall refuse it and say why.
- **E14-REQ-79 — Course quiz:** WHEN the owner's tool turns the course quiz on or off, the API shall store the choice.
- **E14-REQ-96 — Find a member:** WHEN the owner's tool searches by name or email, the API shall list the matching active members.
- **E14-REQ-80 — Add a member:** WHEN the owner's tool adds an active member, the API shall put that member on the course's list.
- **E14-REQ-95 — Already a member:** IF the member is already on the list, THEN the API shall change nothing and report success.
- **E14-REQ-81 — Remove a member:** WHEN the owner's tool removes a member, the API shall take that member off the list and block their own rejoining.
- **E14-REQ-82 — Course members:** WHEN the owner's tool asks, the API shall list the members of the course.
- **E14-REQ-83 — Ask to open:** WHEN the tool of a published course's owner asks to open it to everyone, the API shall add the request to the admins' list.
- **E14-REQ-94 — Answers:** WHEN the owner's tool reads their course, the API shall return the state of its request to open and each admin's note.
- **E14-REQ-84 — Requests:** WHEN an admin's tool asks, the API shall list the waiting requests to open a course, the oldest first.
- **E14-REQ-85 — Approve:** WHEN an admin's tool approves a request, the API shall open that course to everyone.
- **E14-REQ-86 — Decline:** WHEN an admin's tool declines a request with a note of 1 to 500 characters, the API shall keep the audience and store the note.
- **E14-REQ-87 — Feature:** WHEN an admin's tool features a course or removes the mark, the API shall store it.
- **E14-REQ-88 — Disable:** WHEN an admin's tool disables a published or an unpublished course with a note of 1 to 500 characters, the API shall disable it.
- **E14-REQ-89 — Enable:** WHEN an admin's tool enables a disabled course, the API shall set it to unpublished.
- **E14-REQ-90 — Not an admin:** IF a tool asks for an admin task and its member is no admin, THEN the API shall refuse it.
- **E14-REQ-98 — Any course:** WHEN an admin's tool does an owner's task on a course of someone else, the API shall do it as for the owner, and the owner shall stay the owner.
- **E14-REQ-99 — Owner's lessons:** IF anyone places a shared lesson that the course's owner did not write, THEN the API shall refuse the arrangement.
- **E14-REQ-100 — Reviews:** WHEN an admin's tool asks, the API shall list the lessons and updates that wait for review and return every part of one.
- **E14-REQ-101 — Decide:** WHEN an admin's tool approves or declines the version that it read, the API shall store the decision. IF the lesson changed since, THEN the API shall refuse it.
- **E14-REQ-102 — Remove a lesson:** WHEN a tool removes a lesson, the API shall apply the rule of [Removing a lesson](../../../../docs/features/lesson-publication.md#removing-a-lesson).
- **E14-REQ-103 — Copy a lesson:** WHEN an author's tool copies their shared or published lesson, the API shall make a new draft of it.
- **E14-REQ-91 (OKR-9) — Operator guide:** The operator guide shall hold no course task that needs a database edit.

## Story Coverage Matrix

| Story | User story | Requirements Covered | Binding Invariants | OKRs Moved |
| --- | --- | --- | --- | --- |
| **1** | A member connects their own agent to Onda | E14-REQ-97, E14-REQ-01, E14-REQ-02, E14-REQ-03, E14-REQ-04, E14-REQ-05, E14-REQ-06, E14-REQ-07, E14-REQ-08, E14-REQ-09, E14-REQ-10, E14-REQ-11, E14-REQ-12, E14-REQ-13, E14-REQ-14, E14-REQ-15, E14-REQ-16, E14-REQ-17, E14-REQ-18, E14-REQ-19, E14-REQ-20, E14-REQ-21, E14-REQ-23, E14-REQ-24, E14-REQ-25, E14-REQ-26, E14-REQ-27, E14-REQ-28, E14-REQ-30, E14-REQ-31, E14-REQ-29 | INV-11, INV-12, INV-13, INV-14, INV-15, INV-16 | OKR-8 |
| **2** | An author shares a lesson through their agent | E14-REQ-32, E14-REQ-33, E14-REQ-34, E14-REQ-35, E14-REQ-36, E14-REQ-57, E14-REQ-37, E14-REQ-38, E14-REQ-39, E14-REQ-40, E14-REQ-41, E14-REQ-42, E14-REQ-43, E14-REQ-44, E14-REQ-45, E14-REQ-46, E14-REQ-47, E14-REQ-48, E14-REQ-58, E14-REQ-59, E14-REQ-60, E14-REQ-49, E14-REQ-50, E14-REQ-51, E14-REQ-52, E14-REQ-55 | INV-11, INV-12, INV-15, INV-16 | OKR-8, OKR-9 |
| **3** | An author adds a private video file through their agent | E14-REQ-53, E14-REQ-54, E14-REQ-56 | INV-12, INV-15 | OKR-9 |
| **4** | An owner builds and publishes a course through their agent | E14-REQ-61, E14-REQ-62, E14-REQ-63, E14-REQ-64, E14-REQ-65, E14-REQ-66, E14-REQ-67, E14-REQ-68, E14-REQ-69, E14-REQ-70, E14-REQ-71, E14-REQ-72, E14-REQ-73, E14-REQ-74, E14-REQ-75, E14-REQ-76, E14-REQ-93, E14-REQ-77, E14-REQ-78, E14-REQ-79, E14-REQ-92 | INV-11, INV-12, INV-15, INV-16 | OKR-8, OKR-9 |
| **5** | An owner decides who reads their course through their agent | E14-REQ-80, E14-REQ-81, E14-REQ-82, E14-REQ-83, E14-REQ-94, E14-REQ-95, E14-REQ-96 | INV-12, INV-15 | OKR-9 |
| **6** | An admin manages any course through their agent | E14-REQ-84, E14-REQ-85, E14-REQ-86, E14-REQ-87, E14-REQ-88, E14-REQ-89, E14-REQ-90, E14-REQ-91, E14-REQ-98, E14-REQ-99, E14-REQ-100, E14-REQ-101, E14-REQ-102, E14-REQ-103 | INV-12, INV-15 | OKR-9 |

## Done when

- The maintainer's agent builds the starter-content course on a new installation, three lectures and eleven lessons, and a member learns it (OKR-8, Passable).
- The tool names the member and the installation's version after a pairing, and a signed-out tool can do nothing.
- A lesson written through the tool passes the publication rules and plays on a phone.
- Every row of [Manage a course](../../../../docs/workflows/manage-course.md) works through the tool, for the right person only.
- The operator guide holds no lesson task and no course task that needs a database edit (OKR-9).
- The integration band covers each refusal of the requirements, for each kind of caller.

## Boundaries

- Non-goal: a way for a member to see or end a tool's access from Onda (OQ-20).
- Non-goal: an MCP server, a keychain of the operating system for the tokens, and a link that carries the pairing code.
- Non-goal: trying a draft as a learner through the tool. The author tries it on the learner screens.
- Non-goal: a picture or a transcript that Onda generates, flashcard media and supporting documents.
- Non-goal: the counts of members who started and finished a course. Reports come later.
- Non-goal: a group of members, and a screen for any course task.
- Non-goal: account tasks. `epic-manage-members-with-agent` owns them.
- Non-goal: the recovery steps of the installation guide. They stay with the operator.
- Touch point: the sign-in service — one session for each tool, and its end; owner: story 1.
- Touch point: private file storage — pictures and video files through a signed link (AD-19); owner: story 2.
- Touch point: the lesson services of V1 and the Postgres functions for a course — the API calls them and adds what they lack.

## References

- parent — _bmad-output/initiative-onda-for-agents/initiative-onda-for-agents.md, section Capabilities
- prd — _bmad-output/initiative-onda-for-agents/prd-onda-for-agents/prd-onda-for-agents.md, section Epic map
- architecture — _bmad-output/initiative-onda-for-agents/arch-spine-onda-for-agents/arch-spine-onda-for-agents.md (AD-14 to AD-19)
- spike — _bmad-output/initiative-onda-for-agents/arch-spine-onda-for-agents/spike-member-token.md
- adr — docs/adr/0049-public-api-for-member-agents.md, docs/adr/0003-file-storage.md, docs/adr/0012-lesson-version-and-lock.md
- features — docs/features/agent-access.md, docs/features/lesson-publication.md, docs/features/lesson-media.md, docs/features/lesson-activities.md, docs/features/courses.md
- workflows — docs/workflows/connect-agent.md, docs/workflows/build-course-with-agent.md, docs/workflows/manage-course.md
- operator guide — docs/operator-guide/add-private-video.md, docs/operator-guide/manage-courses.md

## Notes

- Decision (2026-12-26): The maintainer put E14 in one epic. A story is a user story: one value that can be delivered.
- Decision (2026-12-26): Six stories in one lane. Connecting is one story, with renewal, sign-out, the command list and the skill inside it.
- Decision (2026-12-26): The maintainer put the cover and the course quiz in story 4, with building the course. Story 5 keeps the members and the request to open.
- Decision (2026-12-26): The course treasure stays automatic. The owner chooses nothing about it, and story 4 only checks that a learner who finishes the course earns one.
- Decision (2026-12-26): No epic PRD. The initiative PRD and the feature pages hold every rule.
- Decision (2026-12-26): The maintainer decided that the project builds and publishes the tool with its skill. A member installs it on a Mac through Homebrew, and on Windows. The `arch-epic` designs the build, the Windows channel and how the skill reaches the agent.
- Assumption: Linux is not asked for. A person on Linux uses the published file.
- Decision (2026-12-26): The maintainer decided that the author chooses the lesson's language when they create or change a draft. The interface language is the fallback (E14-REQ-60).
- Decision (2026-12-26): The maintainer decided that the owner searches members by name or email and chooses one from the list (E14-REQ-96).
- Decision (2026-12-26): The tool never goes past a business rule. An admin opens a course only after its owner asked, as the courses page says. The row of Manage a course is corrected.
- Decision (2026-12-31): The maintainer decided that an admin does every task of a course's owner on any course, and that review, removal and copy of a lesson work through the tool (E14-REQ-98 to E14-REQ-103).
- Dropped: E14-REQ-22, the check of the session end on a hosted sign-in service. The maintainer decided on 2026-12-26 that the organization that runs Onda checks its own sign-in service. The project tests on the local stack.
- Assumption: How Onda counts five wrong entries (E14-REQ-06), the limit of E14-REQ-10 and the limits of a video file are set by the `arch-epic`.
- Assumption: Captions in other languages, the course description and deleting a course are in scope. The counts are not.
