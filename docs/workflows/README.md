---
title: "Workflows Index"
type: index
status: accepted
created: 2026-12-20
updated: 2026-12-28
related: [../README.md, ../features/README.md, ../operator-guide/README.md, ../adr/README.md]
tags: [index, workflows]
---

# Workflows

Each page follows one business process from start to finish, across people and Onda. The rules behind the steps belong in [`features/`](../features/README.md). Commands and edits in the database belong in the [operator guide](../operator-guide/README.md).

## Pages

These pages describe the approved [v0.1 scope](../../_bmad-output/initiative-onda-v1/prd-onda-v1/prd-onda-v1.md#scope-and-non-goals). The Status column says what is built.

| Page | Flow | Status |
| --- | --- | --- |
| [Invite a member](invite-member.md) | E08 · First sign-in | Built |
| [Sign in with an email code](sign-in-with-code.md) | E08 · Sign in without a password | Built |
| [Sign up with a company email](sign-up-with-company-email.md) | E08 · Create an account without an invitation | Built |
| [Recover an account](recover-account.md) | E08 · Restore sign-in for an existing member | Built |
| [Suspend or reactivate a member](change-member-access.md) | E08 · Change account access | Built |
| [Remove a member](remove-member.md) | E08 · Remove a member who has left | Built |
| [Grant or revoke admin rights](change-admin-access.md) | E08 · Give or take away the admin right | Built |
| [Prepare a lesson](prepare-lesson.md) | E02 · Turn existing material into an ordered draft | Planned |
| [Prepare a lesson with Mây](prepare-lesson-with-may.md) | E11 · Talk with Mây to turn what you know into a draft | Built |
| [Publish a lesson](publish-lesson.md) | E03 · Check the preview and publish your own lesson | Built |
| [Manage a course](manage-course.md) | E13 · Feature a course or change its audience, members, cover, quiz and status | Built |
| [Connect an agent](connect-agent.md) | E14 · Connect your own AI agent with a pairing code | Built |
| [Build a course with an agent](build-course-with-agent.md) | E14 · Have your own AI agent write lessons and build a course | Built |
| [Share a lesson](share-lesson.md) | E11 · Share a draft by link, copy it or remove it | Built |
| [Review a shared lesson](review-shared-lesson.md) | E11 · Approve, decline or remove a lesson a member shared | Built |
| [Update a lesson](update-lesson.md) | E11 · Change a shared or published lesson and keep its link | Built |
| [Take or resume a lesson](take-lesson.md) | E01 · Follow activities and continue after a break | Built |
| [Collect a course treasure](collect-treasure.md) | Open a chest and find the treasure again in My Ocean | Built |
| [Take the course quiz](take-course-quiz.md) | E05 · Go back over a finished course in one quiz | Built |
| [Review a previous question](review-lesson.md) | E01 · Practice again before replaying the video | Built |
| [Do the daily review](review-daily.md) | E09 · Recall a few due items each day | Built |
| [Meet Mây](meet-may.md) | E10 · A new learner and Mây get to know each other | Built |
| [See or remove what Mây remembers](manage-may-memory.md) | E10 · Read and remove the companion's notes and journal | Built |

Status is `Planned` or `Built`.

## Writing a page

Use one page per process, such as `lesson-authoring.md`. Follow the [rules for every page](../README.md#rules-for-every-page). Write these parts in order:

1. **Purpose:** one or two sentences, with links to the features that own the rules.
2. **Prerequisites:** what must be true before the first step.
3. **Flow:** numbered steps. Each step names who or what acts.
4. **Sequence:** a Mermaid sequence diagram when two or more people take part. Show Onda as one participant.
5. **Result:** how the person confirms that the process worked.
6. **Failures:** what the person sees, and how they continue.

Document business flows here. Name no table, column, setting, command or service such as Supabase. When a step needs one, link to the [operator guide](../operator-guide/README.md). Put contributor steps in [CONTRIBUTING.md](../../CONTRIBUTING.md).
