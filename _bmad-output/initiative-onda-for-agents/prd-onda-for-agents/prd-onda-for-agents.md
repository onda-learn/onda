---
title: Onda for agents
template: prd
label: Initiative PRD
version: 0.1.0
status: draft
created: 2026-12-26
updated: 2026-12-26
sources:
  - ../../initiative-onda-v1/initiative-onda-v1.md
  - ../../initiative-onda-v1/prd-onda-v1/prd-onda-v1.md
  - ../../../docs/features/account-access.md
  - ../../../docs/features/lesson-publication.md
  - ../../../docs/features/lesson-media.md
  - ../../../docs/features/courses.md
  - ../../../docs/features/installation-and-upgrades.md
  - ../../../docs/workflows/manage-course.md
  - ../../../AGENTS.md
---

# Onda for agents

A member lets an AI agent that they run outside Onda build lessons and courses for them. Onda gains a public API, a command-line tool and a skill. It gains one new right: an admin invites and suspends members.

## Table of Contents

[Problem and users](#problem-and-users) · [OKRs](#okrs) · [Scope and non-goals](#scope-and-non-goals) · [Invariants](#invariants) · [Shared nouns and seams](#shared-nouns-and-seams) · [Journeys](#journeys) · [Capabilities Matrix](#capabilities-matrix) · [Epic map](#epic-map) · [Deferred decisions and risks](#deferred-decisions-and-risks)

## Problem and users

Product, architecture and coding agents read this page. It builds on the [Onda V1 PRD](../../initiative-onda-v1/prd-onda-v1/prd-onda-v1.md) and continues its id numbers. The business rules stay in [`docs/features/`](../../../docs/features/README.md).

V1 ships the rules for lessons and courses, and few screens to use them. An operator adds a video file by hand and changes a course by hand. Onda has no public API.

People now do this kind of work through AI agents, not through screens. The maintainer makes Onda's introduction videos with an agent, then needs them packed into a course. Onda for agents lets that same agent do the packing.

- **Course owner or admin.** Builds and changes a course through an agent.
- **Lesson author.** Makes video and other material with outside AI tools, then puts the lesson into Onda through an agent.

A person who runs no agent is not served here. Members keep Mây to prepare a lesson. Learners keep the learner screens.

## OKRs

**Objective. A person builds a real course through their own agent, and no one edits the database.**

The project can test both results itself. Every band below is a proposal that the maintainer has not yet confirmed. [ASSUMPTION: the bands of OKR-8 and OKR-9]

| ID | Measure | Today | Passable | Good | Excellent | How to check | Epics |
| --- | --- | --- | --- | --- | --- | --- | --- |
| OKR-8 | **Course by agent** | Not possible | The maintainer's agent builds a course with the content of the starter course on a new installation: three lectures and eleven lessons. | One person outside the project team builds a three-lesson course from their own material within 60 minutes, with the guide alone. | Three of three such people succeed. | Watch each session. Time it from sign-in until the course is published. Include the person's checks and corrections. Read before the release. | E14 |
| OKR-9 | **No hand edits** | Every video file and every change in [Manage a course](../../../docs/workflows/manage-course.md) | No lesson task needs the operator. | No task of a course owner needs the operator. | No admin task on a course needs the operator. | Count the tasks in the operator guide that still need a database edit. Read at each release. | E14 |

Counter-measure for course by agent (OKR-8): a lesson that breaks the [publication rules](../../../docs/features/lesson-publication.md#publication-rules) fails the session.

The maintainer runs the checks and judges the results.

## Scope and non-goals

In now:

- A public HTTP API. Onda has none today.
- A command-line tool that calls the API and answers in a form an agent reads.
- A skill that teaches an agent to use the tool. The skill grows with each epic.
- Lessons: a draft with its video, transcript, slides, quiz, flashcards and notes, then sharing.
- Lessons that left draft: update, copy, removal, and an admin's review.
- Courses: every task of the owner and of an admin. An admin does the owner's tasks on any course.
- Accounts: an admin looks up members, invites a person, and suspends or reactivates a member. This right is new.

Later:

- **The other account tasks.** Removal, recovery emails and admin rights stay with the operator.
- **Reports.** After accounts.
- **An MCP server.** When members use agents that have no terminal.

Never:

- An identity for the agent itself. An agent has no account, no role and no key of its own.
- A second set of permissions for the API.
- A replacement for the learner screens or for Mây.

| | |
| --- | --- |
| Stays | Who may do what on lessons and courses. The publication rules. The learner screens. Mây. |
| Changes | A lesson author and a course owner no longer need the operator. An admin invites and suspends members. |
| Added | The API, the tool and the skill. |
| Must not change | The server scores answers. Access rules decide what a member reads. |

## Invariants

The [V1 invariants](../../initiative-onda-v1/prd-onda-v1/prd-onda-v1.md#invariants) still hold. This initiative adds six.

Human approval (INV-9) holds this way: a member's order to their own agent is the approval. The skill tells the agent to ask its member before it shares a lesson or publishes a course.

- **INV-11 — Member identity:** The API shall act as one signed-in member on each request.
- **INV-12 — Same rules:** IF the feature rules deny an action to a member, THEN the API shall refuse that action.
- **INV-13 — No other credential:** The tool shall hold no credential other than the sign-in of its member.
- **INV-14 — One installation:** The tool shall send a sign-in only to the installation that the member named.
- **INV-15 — Version check:** IF an installation is older than a command needs, THEN the tool shall refuse the command and name the needed version.
- **INV-16 — Stable contract:** The API shall keep each released operation of a version working across upgrades.

[ASSUMPTION: the maintainer accepts the cost of stable contract (INV-16). Today a minor release before 1.0 [may hold a breaking change](../../../docs/features/installation-and-upgrades.md#releases).]

## Shared nouns and seams

| Noun | What it is | States | Record held by |
| --- | --- | --- | --- |
| Installation | One organization's Onda, at its own address and version | — | The organization |
| API | The public HTTP contract of an installation | Versions | The installation |
| Tool | The command-line program a member's agent runs | Signed in, signed out | The member's machine |
| Pairing | A short-lived request to connect a tool, which a member confirms with a code | Waiting, confirmed, used, expired | The installation |
| Sign-in | The proof that the tool acts as one member on one installation | Active, ended | The installation and the member's machine |
| Skill | The instructions that teach an agent to use the tool | — | Ships with the tool |
| Lesson | As in V1 | Draft, waiting for review, declined, published | The installation |
| Course | As in V1 | Draft, published, unpublished, disabled | The installation |

```mermaid
flowchart LR
    Person -->|asks| Agent
    Agent -->|runs| Tool
    Tool -->|API, as the member| Installation
    Installation -->|plays| VideoHost[Video host]
    Agent -->|reads| Skill
```

| Seam | What crosses | Owner of the other side |
| --- | --- | --- |
| The member's agent | Commands in, results out. What the agent reads leaves Onda. | The member |
| Sign-in service | A new session for a member who confirmed a pairing | The installation |
| Video host | A link to a video | The host |

## Journeys

- **UJ-12 — Pack videos into a course.** The maintainer has eleven introduction videos with transcripts and questions. The agent starts a pairing with an installation. The maintainer confirms its code in Onda, and the agent then acts as the maintainer (E14). The agent writes each lesson as a draft and reads what the draft still lacks (E14). The maintainer tries the drafts in Onda, then orders sharing. The agent builds the course, places the lessons and publishes it (E14). The maintainer asks to open the course to everyone, and an admin approves. Every member can then learn the course.
- **UJ-13 — Share a lesson made outside.** A member makes a video with an outside AI tool. The member confirms their agent's pairing code (E14). The agent writes the draft with the video file and shares it (E14). An admin [reviews it](../../../docs/workflows/review-shared-lesson.md) as today.

```mermaid
flowchart LR
    A[Sign in to an installation] --> B[Write draft lessons]
    B --> C{Draft lacks nothing?}
    C -->|No| B
    C -->|Yes| D[Person tries the drafts]
    D --> E[Share the lessons]
    E --> F[Build and publish the course]
```

## Capabilities Matrix

| ID | Capability | Owning Epics | OKRs Moved |
| --- | --- | --- | --- |
| CAP-15 | **Agent access.** A member's agent acts in an installation as that member. | E14 | OKR-8 |
| CAP-16 | **Lessons by agent.** Delivers lesson creation (CAP-2) of V1 without a form. | E14 | OKR-8, OKR-9 |
| CAP-17 | **Courses by agent.** Delivers course assembly (CAP-8) and the management tasks of course audience (CAP-14) of V1. | E14 | OKR-8, OKR-9 |
| CAP-18 | **Accounts by agent.** An admin looks up, invites, suspends and reactivates members. | E15 | — |

## Epic map

Each story ships its part of the API, the tool and the skill together.

### E14: Work in Onda through an agent

Owns agent access (CAP-15), lessons by agent (CAP-16) and courses by agent (CAP-17). It has three parts, built in this order.

- **Connect.** A member connects the tool to an installation they name by confirming a pairing code in Onda, and signs the tool out. Check that the tool names the member and the installation's version, and that a signed-out tool can do nothing.
- **Lessons.** An author's agent writes a draft lesson, learns what it lacks and shares it. Check that a lesson written through the tool passes the publication rules and plays on a phone.
- **Courses.** An owner's agent creates a course, arranges lectures and lessons, and publishes it. An admin's agent does the admin tasks on a course. Check that every row of [Manage a course](../../../docs/workflows/manage-course.md) works through the tool, for the right person only.

Moves course by agent (OKR-8) and no hand edits (OKR-9). Needs nothing from another epic.

Saved for this epic: The tool takes the installation address at sign-in. An installation can be older than the tool. A video is a link or a file. People make the video with outside AI tools. The skill asks the member before it shares a lesson.

### E15: Manage members with an agent

Owns accounts by agent (CAP-18). An admin's agent looks up members, invites a person, and suspends or reactivates a member.
Check that only an admin can do these tasks, and that a suspended member loses access at the next check.
Moves no goal. Needs E14.

**First epic: E14.** E15 needs its sign-in.

The first draft of this map had four epics, E14 to E17. On 2026-12-26 the maintainer joined the first three into E14, and accounts became E15. The numbers E16 and E17 are not used.

## Deferred decisions and risks

| ID | Decision | Owner and timing |
| --- | --- | --- |
| OQ-15 | **Sign-in from a terminal** — Settled: the member confirms a pairing code in Onda, and the tool gets a session of its own. See [AD-16](../arch-spine-onda-for-agents/arch-spine-onda-for-agents.md#ad-16--the-tool-signs-in-with-a-pairing-code). | Settled |
| OQ-16 | **Distribution** — Settled: the tool and the skill ship from this repository with the installation's version. A member installs them on a Mac through Homebrew, and on Windows (settled on 2026-12-26). See [AD-18](../arch-spine-onda-for-agents/arch-spine-onda-for-agents.md#ad-18--the-tool-and-the-skill-ship-from-this-repository). | Settled |
| OQ-17 | **Operator identity** — Settled on 2026-12-26: an agent never acts as the operator. An admin gains the right to invite and to suspend. The operator keeps the other account tasks. | Settled |
| OQ-18 | **V1 wording** — V1 says that the missing screens belong to the next initiative. Does V1 now say that an agent does these tasks? | Maintainer, before this page is final |
| OQ-19 | **Approval before publication** — V1 requires a person's approval before an agent publishes (INV-9). Settled on 2026-12-26: a member's order to their own agent is that approval. The agent asks before it shares or publishes. | Settled |
| OQ-20 | **Ending a tool's access from Onda** — A browser sign-out leaves the tool signed in. Settled on 2026-12-26: not in this initiative. The member signs the tool out, or the operator suspends the account. | Settled |
| OQ-21 | **Session end on a hosted sign-in service** — Settled on 2026-12-26: the project tests on the local stack. An organization that uses a hosted sign-in service checks the session end there. | Settled |

| Risk | What is being done |
| --- | --- |
| An agent makes a large wrong change. | No other member reads a draft lesson. Sharing is one explicit step. An owner can unpublish a course. |
| A sign-in leaks from the member's machine. | Signing the tool out stops renewal. An access token lasts one hour. A tool's session ends after 30 days without use. The member cannot end it from Onda (OQ-20). The operator can suspend the account. |
| A stranger tricks a member into confirming a code. | The member types the code. The confirmation says that a tool will act as them. A code lasts 10 minutes. |
| The API freezes shapes that Onda later needs to change. | Versions (INV-16). Each epic releases only the operations it needs. |
| What the agent reads leaves the installation. | The agent reads only what its member may read. The feature page tells the member. |
