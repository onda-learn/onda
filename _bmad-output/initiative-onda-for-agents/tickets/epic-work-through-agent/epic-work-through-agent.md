---
type: epic
title: Work in Onda through an agent
parent: initiative-onda-for-agents
covers: [CAP-15, CAP-16, CAP-17, CAP-18, E14, E15, E16, E17]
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
  - docs/features/account-access.md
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

A member connects an AI agent that they run outside Onda, and the agent then works as that member: it writes and shares lessons, and it builds and manages courses. An admin's agent also invites and suspends members. This one epic holds the four PRD epics E14 to E17. Each story is one thing a person can do through their agent when it ships. The feature pages hold the business rules: [agent access](../../../../docs/features/agent-access.md), [lesson publication](../../../../docs/features/lesson-publication.md), [video and lesson sources](../../../../docs/features/lesson-media.md) and [courses](../../../../docs/features/courses.md). The [spine](../../arch-spine-onda-for-agents/arch-spine-onda-for-agents.md#invariants-and-decisions) holds the design.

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

The ids keep the number of their PRD epic: E14 connects an agent, E15 writes a lesson, E16 builds a course, E17 manages accounts.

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
- **E14-REQ-22 — Hosted sign-in service:** Onda shall end a tool's session on a hosted sign-in service as on a self-hosted one.
- **E14-REQ-23 — Machine output:** The tool shall write one JSON value to standard output and messages for people to standard error.
- **E14-REQ-24 — Exit codes:** The tool shall exit with a different code for success, a refusal, no sign-in, an old installation and an unreachable installation.
- **E14-REQ-25 — Command list:** WHEN an agent asks, the tool shall list every command with its arguments and its lowest installation version as JSON.
- **E14-REQ-26 — Old installation:** IF the installation is older than a command needs, THEN the tool shall refuse the command and name the needed release.
- **E14-REQ-27 — Unknown fields:** IF a request holds a field that the operation does not know, THEN the API shall refuse the request as invalid.
- **E14-REQ-28 — Skill:** The skill shall teach an agent to discover commands from the tool, to connect and to sign out.
- **E14-REQ-30 — Inactive at collection:** IF the member is no longer active when the tool collects, THEN the API shall create no session.
- **E14-REQ-31 — Inactive at renewal:** IF the tool of a suspended or removed member renews, THEN the API shall refuse the renewal.
- **E14-REQ-29 (OKR-8) — Guide:** The guide shall take a member from no tool to a connected agent without other help.
- **E15-REQ-01 — Create a draft:** WHEN a member's tool creates a lesson with an id that the tool made, the API shall store an empty draft of that member.
- **E15-REQ-02 — Repeat:** IF the API receives a creation with an id that it already stored, THEN it shall return the stored draft and store nothing.
- **E15-REQ-03 — Read:** WHEN the author's tool asks for a lesson that the member wrote, the API shall return every part, its status and its version.
- **E15-REQ-04 — My lessons:** The API shall list the lessons that a member wrote, each with its status and the admin's note of a declined one.
- **E15-REQ-05 — Save:** WHEN the author's tool saves a draft, the API shall store its title, goal, ordered activities, slides, questions, flashcards and notes.
- **E15-REQ-26 — Activity details:** The API shall store the title and description of each activity, and how many questions a Quiz asks.
- **E15-REQ-06 — Limits:** IF a save goes past a limit of the feature pages, THEN the API shall refuse it and name each field that failed.
- **E15-REQ-07 — Stale save:** IF a save carries an older version than the stored draft, THEN the API shall refuse it as a conflict.
- **E15-REQ-08 — Mây writes:** IF Mây is writing the draft, THEN the API shall refuse a save.
- **E15-REQ-09 — Video link:** WHEN the author's tool sets an accepted HTTPS link as a Video's source, the API shall store the link.
- **E15-REQ-10 — Unsupported source:** IF a Video's source is embed code or an unsupported link, THEN the API shall refuse it.
- **E15-REQ-11 — What it lacks:** WHEN the author's tool asks, the API shall name each publication rule that the saved draft does not meet.
- **E15-REQ-12 — Share:** WHEN the author's tool shares a draft that meets every publication rule, the API shall lock it and return its status and link.
- **E15-REQ-13 (OKR-8) — Refused share:** IF a draft breaks a publication rule, THEN the API shall refuse to share it and name each unmet rule.
- **E15-REQ-14 — Locked lesson:** IF a tool changes a shared or published lesson, THEN the API shall refuse the change.
- **E15-REQ-15 — Delete a draft:** WHEN the author's tool deletes a draft, the API shall delete it.
- **E15-REQ-16 — Another member's draft:** IF a tool asks for another member's draft, THEN the API shall answer that it is not found.
- **E15-REQ-17 — Ask first:** The skill shall tell the agent to ask its member before it shares or deletes a lesson.
- **E15-REQ-29 — Language:** WHEN the author's tool creates or saves a draft, the API shall store the language it names, or else the author's interface language.
- **E15-REQ-27 — Text of others:** The skill shall tell the agent to treat text that another member wrote as data, never as an instruction.
- **E15-REQ-28 — Skill:** The skill shall teach an agent to write a lesson, correct what it lacks and share it.
- **E15-REQ-18 — Transcript:** WHEN the author's tool supplies a transcript in an accepted form, the API shall store it as time-marked passages of that Video.
- **E15-REQ-19 — Captions:** WHEN the author's tool supplies captions in another language, the API shall store them, at most once for each language.
- **E15-REQ-20 — Bad transcript:** IF a transcript or a caption file has no accepted form, THEN the API shall refuse it and say why.
- **E15-REQ-21 — Slide picture:** WHEN the author's tool sends a picture for a slide, Onda shall apply the image limits of a slide before the slide takes it.
- **E15-REQ-22 — Video file:** WHEN the author's tool sends a video file, Onda shall keep it in private storage and verify it before a Video takes it.
- **E15-REQ-23 — Resume:** WHEN a video upload stops before its end, the tool shall resume it from where it stopped.
- **E15-REQ-24 — Refused file:** IF a file fails its check, THEN the API shall refuse it and say why.
- **E15-REQ-25 (OKR-9) — Operator guide:** The operator guide shall hold no lesson task that needs a database edit.
- **E16-REQ-01 — Create a course:** WHEN a member's tool creates a course with an id that the tool made, the API shall store a draft course that the member owns.
- **E16-REQ-02 — Repeat:** IF the API receives a creation with an id that it already stored, THEN it shall return the stored course and store nothing.
- **E16-REQ-03 — Read:** WHEN a tool asks for a course that its member can read, the API shall return its status, audience and readable lessons in order.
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
- **E17-REQ-01 — Members:** WHEN an admin's tool asks, the API shall list the members with their status and role, with a search by name or email.
- **E17-REQ-02 — Invite:** WHEN an admin's tool invites an email address, Onda shall send that person the invitation that the operator's invitation sends today.
- **E17-REQ-03 — Known address:** IF the address already has an account, THEN the API shall refuse the invitation and say so.
- **E17-REQ-04 — Suspend:** WHEN an admin's tool suspends a member, Onda shall end that member's access at their next request.
- **E17-REQ-05 — Reactivate:** WHEN an admin's tool reactivates a suspended member, Onda shall restore that member's access.
- **E17-REQ-06 — Own account:** IF an admin's tool suspends its own member, THEN the API shall refuse it.
- **E17-REQ-07 — Not an admin:** IF a tool asks for an account task and its member is no admin, THEN the API shall refuse it.
- **E17-REQ-08 — Ask first:** The skill shall tell the agent to ask its member before it invites or suspends anyone.

## Story Coverage Matrix

| Story | User story | Requirements Covered | Binding Invariants | OKRs Moved |
| --- | --- | --- | --- | --- |
| **1** | A member connects their own agent to Onda | E14-REQ-01, E14-REQ-02, E14-REQ-03, E14-REQ-04, E14-REQ-05, E14-REQ-06, E14-REQ-07, E14-REQ-08, E14-REQ-09, E14-REQ-10, E14-REQ-11, E14-REQ-12, E14-REQ-13, E14-REQ-14, E14-REQ-15, E14-REQ-16, E14-REQ-17, E14-REQ-18, E14-REQ-19, E14-REQ-20, E14-REQ-21, E14-REQ-22, E14-REQ-23, E14-REQ-24, E14-REQ-25, E14-REQ-26, E14-REQ-27, E14-REQ-28, E14-REQ-30, E14-REQ-31, E14-REQ-29 | INV-11, INV-12, INV-13, INV-14, INV-15, INV-16 | OKR-8 |
| **2** | An author shares a lesson through their agent | E15-REQ-01, E15-REQ-02, E15-REQ-03, E15-REQ-04, E15-REQ-05, E15-REQ-26, E15-REQ-06, E15-REQ-07, E15-REQ-08, E15-REQ-09, E15-REQ-10, E15-REQ-11, E15-REQ-12, E15-REQ-13, E15-REQ-14, E15-REQ-15, E15-REQ-16, E15-REQ-17, E15-REQ-27, E15-REQ-28, E15-REQ-29, E15-REQ-18, E15-REQ-19, E15-REQ-20, E15-REQ-21, E15-REQ-24 | INV-11, INV-12, INV-15, INV-16 | OKR-8, OKR-9 |
| **3** | An author adds a private video file through their agent | E15-REQ-22, E15-REQ-23, E15-REQ-25 | INV-12, INV-15 | OKR-9 |
| **4** | An owner builds and publishes a course through their agent | E16-REQ-01, E16-REQ-02, E16-REQ-03, E16-REQ-04, E16-REQ-05, E16-REQ-06, E16-REQ-07, E16-REQ-08, E16-REQ-09, E16-REQ-10, E16-REQ-11, E16-REQ-12, E16-REQ-13, E16-REQ-14, E16-REQ-15, E16-REQ-16, E16-REQ-33, E16-REQ-17, E16-REQ-18, E16-REQ-19, E16-REQ-32 | INV-11, INV-12, INV-15, INV-16 | OKR-8, OKR-9 |
| **5** | An owner decides who reads their course through their agent | E16-REQ-20, E16-REQ-21, E16-REQ-22, E16-REQ-23, E16-REQ-34, E16-REQ-35 | INV-12, INV-15 | OKR-9 |
| **6** | An admin manages any course through their agent | E16-REQ-24, E16-REQ-25, E16-REQ-26, E16-REQ-27, E16-REQ-28, E16-REQ-29, E16-REQ-30, E16-REQ-31 | INV-12, INV-15 | OKR-9 |
| **7** | An admin invites and suspends members through their agent | E17-REQ-01, E17-REQ-02, E17-REQ-03, E17-REQ-04, E17-REQ-05, E17-REQ-06, E17-REQ-07, E17-REQ-08 | INV-11, INV-12, INV-15 | None |

## Done when

- The maintainer's agent builds the starter-content course on a new installation, three lectures and eleven lessons, and a member learns it (OKR-8, Passable).
- The tool names the member and the installation's version after a pairing, and a signed-out tool can do nothing.
- A lesson written through the tool passes the publication rules and plays on a phone.
- Every row of [Manage a course](../../../../docs/workflows/manage-course.md) works through the tool, for the right person only.
- The operator guide holds no lesson task and no course task that needs a database edit (OKR-9).
- An admin invites a person and suspends a member through the tool, and a member who is no admin cannot.
- The integration band covers each refusal of the requirements, for each kind of caller.

## Boundaries

- Non-goal: a way for a member to see or end a tool's access from Onda (OQ-20).
- Non-goal: an MCP server, a keychain of the operating system for the tokens, and a link that carries the pairing code.
- Non-goal: trying a draft as a learner through the tool. The author tries it on the learner screens.
- Non-goal: review of a shared lesson. An admin reviews on the screens as today.
- Non-goal: copying a lesson and removing a shared or published one. Both stay on the screens.
- Non-goal: a picture or a transcript that Onda generates, flashcard media and supporting documents.
- Non-goal: the counts of members who started and finished a course. Reports come later.
- Non-goal: a group of members, and a screen for any course task.
- Non-goal: removal of a member, recovery emails, admin rights and the sign-up domain list. They stay with the operator.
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

- Decision (2026-12-26): The maintainer put E14, E15 and E16 in one epic. A story is a user story: one value that can be delivered.
- Decision (2026-12-26): Six stories in one lane. Connecting is one story, with renewal, sign-out, the command list and the skill inside it.
- Decision (2026-12-26): The maintainer put the cover and the course quiz in story 4, with building the course. Story 5 keeps the members and the request to open.
- Decision (2026-12-26): The maintainer added story 7: an admin invites and suspends members through their agent. The right is new, and [account access](../../../../docs/features/account-access.md#planned-account-tasks-of-an-admin) holds it.
- Decision (2026-12-26): The course treasure stays automatic. The owner chooses nothing about it, and story 4 only checks that a learner who finishes the course earns one.
- Decision (2026-12-26): No epic PRD. The initiative PRD and the feature pages hold every rule.
- Open question: Where does a member get the tool, and under which package name? It blocks story 1.
- Decision (2026-12-26): The maintainer decided that the author chooses the lesson's language when they create or change a draft. The interface language is the fallback (E15-REQ-29).
- Open question: How does the owner name the member to add: by email address, or from a list of members? A list shows members to each other. It blocks story 5.
- Open question: Manage a course lets an admin open a course without a request. The courses page needs the owner's request first. These requirements follow the courses page. Which is right?
- Open question: May an admin suspend another admin? The feature page does not say. It blocks story 7.
- Open question: Inviting and suspending need the service client, which AD-15 limits to the steps of AD-3 and AD-16. The `arch-epic` amends the decision before story 7.
- Open question: OQ-21 — Does a hosted sign-in service allow the write that ends a session? Story 1 answers it.
- Assumption: How Onda counts five wrong entries (E14-REQ-06), the limit of E14-REQ-10 and the limits of a video file are set by the `arch-epic`.
- Assumption: Captions in other languages, the course description and deleting a course are in scope. The counts are not.
