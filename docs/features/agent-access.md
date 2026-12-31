---
title: Agent access
type: feature
status: draft
created: 2026-12-26
updated: 2026-12-31
description: "How a member lets an AI agent that they run outside Onda work in Onda for them, and what that agent may do."
audience: [learner, admin]
shipped: true
related: [README.md, account-access.md, lesson-publication.md, courses.md, companion.md, ../workflows/connect-agent.md, ../workflows/build-course-with-agent.md]
tags: [agents, access, authoring]
---

# Agent access

A member can connect an AI agent that they run outside Onda. The agent then works in Onda as that member. [Mây](companion.md) is Onda's own companion and follows its own rules.

## Connecting an agent

**Built.** The [guide of the tool](../../cli/README.md) holds the steps on the member's machine.

- The agent works through a command-line tool on the member's machine. The member installs it on a Mac, on Windows or on Linux, together with a skill that teaches their agent to use it.
- The tool shows a pairing code and the address of the page that asks for it. It also opens that page in the browser of the machine it runs on.
- A member who is signed out signs in as usual and returns to that page. After a [first sign-in](account-access.md), they open "Connect an agent" in their profile instead. They enter the code. A code has eight letters.
- The address never holds the code. A link from someone else therefore cannot arrive with their code filled in.
- Onda says that an outside tool will act as the member, and names the machine that the tool runs on. The member confirms or declines.
- The tool gives that name itself, and Onda cannot check it. The member confirms only a code that they asked for. A tool of version 0.13.0 gives no name.
- Onda deletes the name with the pairing, when the next pairing starts after an hour.
- After the confirmation, Onda says that the member can close the page.
- A code works once, and for 10 minutes. After a member's fifth wrong entry, Onda refuses that member every code that waited at that time. A code that the tool gets later works. An incomplete code does not count.
- One network address starts at most 20 connections an hour, and the whole installation at most 200.
- A suspended or removed member cannot connect an agent.
- The member's password and sign-in code never reach the agent.

## Several installations

**Built.**

- The tool can be connected to several installations at the same time, with one account on each.
- The tool lists its connections: each address, the member's name there and whether the connection works.
- There is no current installation. With several addresses in the list, the tool refuses a task that does not name one.
- The agent asks its member which installation to use when they did not say.
- A connection that ended stays in the list as signed out, until the member connects again or signs out of it.
- Signing out covers one installation and takes it off the list. The other connections stay.

## Acting as a member

- The agent acts as that member. It may do what the member [may do](account-access.md#who-can-do-what), and nothing more.
- Onda treats each action as the member's own. An agent has no account and no role of its own.
- Signing the tool out stops the agent from renewing its access. Access ends within one hour.
- Signing out in the browser does not disconnect the tool.
- Onda disconnects a tool that the agent has not used for 30 days. The member connects it again.
- An agent of a suspended or removed member can do nothing.

## What an agent can do

A connected agent can name its member, their role and the version of Onda.

| Work on the member's own lessons | Rules |
| --- | --- |
| List them and read every part of one | [Who can see a draft](lesson-publication.md#who-can-see-a-draft) |
| Write or correct a draft, and learn what it still lacks | [Changes through an agent](lesson-publication.md#changes-through-an-agent) |
| Add a video as a link, a transcript and captions | [Adding a video link](lesson-media.md#adding-a-video-link) |
| Add a video as a file | [Sending a video file](lesson-media.md#sending-a-video-file) |
| Add background for Mây, as text or from a file | [References](lesson-media.md#references) |
| Add a picture to a slide | [Slide images](lesson-media.md#slide-images) |
| Share a draft or delete it | [Sharing a lesson](lesson-publication.md#sharing-a-lesson) |
| Start an update of a shared or published lesson, change it and send it | [Updating a lesson](lesson-publication.md#updating-a-lesson) |
| Copy a shared or published lesson | [Copying a lesson](lesson-publication.md#copying-a-lesson) |
| Remove a shared lesson | [Removing a lesson](lesson-publication.md#removing-a-lesson) |

| Work of an admin on any lesson | Rules |
| --- | --- |
| List the lessons and updates that wait for review, and read every part of one | [Review](lesson-publication.md#review) |
| Approve or decline one | [Review](lesson-publication.md#review) |
| Remove a shared or published lesson | [Removing a lesson](lesson-publication.md#removing-a-lesson) |

| Work on courses | Rules |
| --- | --- |
| Create a course and arrange its lectures and lessons | [How a course is built](courses.md#how-a-course-is-built) |
| Set its title, theme and cover, and turn its quiz on or off | [How a course is built](courses.md#how-a-course-is-built) |
| Publish, unpublish or delete it | [Publication and removal](courses.md#publication-and-removal) |
| Find, list, add and remove the members of a course | [Finding members](courses.md#finding-members) |
| Ask to open it to everyone, and read the answer | [Opening a course to everyone](courses.md#opening-a-course-to-everyone) |
| List the courses that the member reads | [Who reads a course](courses.md#who-reads-a-course) |

| Work of an admin on any course | Rules |
| --- | --- |
| Do each task of the table above | [Who manages a course](courses.md#who-manages-a-course) |
| List the requests to open a course, approve or decline one | [Opening a course to everyone](courses.md#opening-a-course-to-everyone) |
| Feature a course or remove the mark | [Featured courses](courses.md#featured-courses) |
| Disable or enable a course | [Disabling a course](courses.md#disabling-a-course) |

- A member's shared lesson, and their update of a published one, still wait for [review](lesson-publication.md#review).
- An approval or a decline covers the version that the agent read. Onda refuses it when the lesson changed since.
- The agent asks its member before it shares, updates, deletes or removes a lesson, and before it publishes, unpublishes or deletes a course, removes a member from one or asks to open one to everyone. The agent of an admin also asks before it changes a course of someone else, and before each task that only an admin does. Listing and reading need no question. Before a removal, it says that Onda cannot bring the lesson back. The member's answer is the approval.
- Onda cannot tell an agent's action from the member's own, so it adds no check of its own.
- An agent cannot try a draft as a learner. The member does that in Onda.

## Planned: accounts

| Work | Rules |
| --- | --- |
| For an admin: look up members, invite a person, suspend or reactivate a member | [Account tasks of an admin](account-access.md#planned-account-tasks-of-an-admin) |

## What leaves Onda

- The agent reads only what its member can read.
- What the agent reads leaves Onda with that agent. Onda does not control where the agent sends it.

## An older installation

When an installation is too old for a task, the tool refuses the task and names the release that the installation needs.
