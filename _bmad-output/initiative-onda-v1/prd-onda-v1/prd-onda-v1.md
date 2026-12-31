---
title: Onda V1
template: prd
label: Initiative PRD
version: 1.16.0
status: draft
created: 2026-12-21
updated: 2026-12-28
sources:
  - ../../brief-onda/brief-onda.md
  - ../../../docs/research/synthesis/README.md
  - ../../../docs/research/02-behavioral-science/behavioral-design-guide.md
  - ../../../docs/adr/0005-language-and-time.md
  - ../../../docs/adr/0003-file-storage.md
  - ../../../docs/adr/0002-access-and-realtime.md
  - ../../../docs/adr/0004-agent-runtime.md
  - ../../../docs/adr/0007-document-ingestion.md
  - ../../../docs/adr/0009-agent-workspace.md
  - ../../../docs/adr/0038-video-captions.md
  - ../../../docs/adr/README.md
  - ../../../AGENTS.md
  - ../../plan-standalone-lesson.md
---

# Onda V1

**V1 scope approved on 2026-12-25.** V1 serves the learner. A member signs up or is invited, learns on a phone, returns to review and shares a lesson of their own. Screens for admins and course owners that are not built belong to the next initiative.

## Table of Contents

[Problem and users](#problem-and-users) · [OKRs](#okrs) · [Scope and non-goals](#scope-and-non-goals) · [Invariants](#invariants) · [Shared nouns and seams](#shared-nouns-and-seams) · [Journeys](#journeys) · [Capabilities Matrix](#capabilities-matrix) · [Epic map](#epic-map) · [Deferred decisions and risks](#deferred-decisions-and-risks)

## Problem and users
<!-- open -->

A colleague discovers that a better question only helps if they wait for the answer. They can share that insight over lunch. Someone joining six months later misses both the conversation and the chance to practice.

Onda helps members turn experiences like this into short lessons that others can choose, practice and use. V1 serves small and medium-sized businesses where people prepare training alongside their regular work.

A member can learn today and teach tomorrow. A team lead can recommend a course. The organization chooses who can publish a lesson and who can see it.

Some teams already have training material. A training coordinator needs to bring that work into Onda without rewriting each lesson or managing everyone's account.

Designers, engineers and contributors use this document to turn the [Product Brief](../../brief-onda/brief-onda.md) into work they can deliver together. The [research synthesis](../../../docs/research/synthesis/README.md) informs the tests. Onda has no pilot results yet.

## OKRs
<!-- open -->

**Objective. A person who has never seen Onda can learn, share and run it without help.**

Each organization runs its own installation. The goals of V1 therefore cover what the project can test itself. They do not depend on how an organization uses Onda. The targets are starting values. No baseline exists yet.

| ID | Measure | Target | How to check | Epics |
| --- | --- | --- | --- | --- |
| OKR-5 | **First lesson** | At least 4 of 5 people succeed without help. | People outside the project team use their own phones. Each gets an account, signs in, completes a lesson and returns to review it. | E01, E08, E09 |
| OKR-3 | **Time to share** | At least 4 of 5 people succeed without help, each within 30 minutes. | People outside the project team prepare a lesson with Mây and send its link. Time each from the first message to Mây until the link is sent. Include preview and corrections. | E03, E10, E11 |
| OKR-6 | **Self-service operation** | One person succeeds with the guides alone. | A person who has never installed Onda installs a release. They then upgrade it to a newer one. Compare the members' data before and after. | E12 |
| OKR-7 | **Trust** | Every access and privacy test passes. Mây passes at least 90% of its eval runs. | Run the integration tests and the eval on the release. | E04, E08, E10, E11, E13 |

The maintainer runs these checks and judges the results. V1 is done when all four targets are met. The [v0.1 release checks](#v01-release-checks) cover v0.1 only.

### Product hypotheses

These outcomes explain why Onda has daily review, My Ocean and Mây. They depend on the organization: its lessons, its culture and how it introduces Onda. They set no target and do not block V1. An organization can measure them and share what it finds. Each keeps its first ID, so earlier references stay valid.

| ID | Hypothesis | How an organization can check | Countercheck | Epics |
| --- | --- | --- | --- | --- |
| OKR-1 | **Voluntary return** | Of members who try a lesson, how many choose to practice again on another day? | Separate visits from practice. Ask about reminders and pressure to keep a streak. | E01, E04, E05, E06, E09, E10, E13 |
| OKR-2 | **Voluntary contribution** | Of returning learners, how many propose a lesson from their own experience? | Check for requests from managers. Count people once. | E03, E11 |
| OKR-4 | **Independent application** | A week later, ask volunteers to apply the idea in a new case without AI. Check the response against a predefined example. | Record who declined or missed the follow-up. Separate assisted attempts. | E01, E04, E09 |

## Scope and non-goals
<!-- open -->

### V1 scope

V1 keeps every rule, table and screen that is built. It adds no admin or owner screen.

| In V1 | Epics |
| --- | --- |
| Sign up with a company email, join by invitation, sign in and recover access | E08 |
| Learn a lesson, review each day, follow a course map, grow My Ocean | E01, E09, E05, E06 |
| Practice with Mây, and keep one companion | E04, E10 |
| Prepare a lesson with Mây, share it by link, and have an admin review it | E11 |
| Find my courses and explore featured ones | E13 |
| Install and upgrade | E12 |
| The publication rules and the starter courses that the operator loads | E03 |

| Next initiative | Epics |
| --- | --- |
| The admin lesson form, video upload and lesson sources | E02 |
| The preview, publish and delete screens | E03 |
| The course editor | E07 |
| Screens to create a course, change its members or audience, feature it, disable it and choose its cover | E13 |
| A screen for the list of sign-up domains, and a screen to close an account | E08 |

These tasks stay possible in V1. Until the screens exist, owners and admins do the [course tasks](../../../docs/workflows/manage-course.md) through their own agent. The operator does the [account tasks](../../../docs/operator-guide/manage-accounts.md) in Supabase Studio. The rules for courses and publication already apply.

### v0.1 — Learn

The first release covered account access (E08) and standalone learning (E01). The lesson form (E02) and the publication screens (E03) described in this section belong to the next initiative. Each lesson has one learning goal and an ordered sequence of learning activities. Text supports instructions, questions, explanations and review.

| Who | Minimum experience |
| --- | --- |
| Installation operator | Install Onda from a release and upgrade it (E12). Invite members and send recovery emails from Supabase Studio. Manually grant and revoke Onda admin rights in Supabase Studio. |
| Admin | Enter a title and goal. Add and arrange videos and quizzes. Supply correct answers and feedback for each quiz. Optionally attach documents or enter notes. Preview the draft and publish. |
| Learner | Sign in on a phone, find a published lesson and follow the activities in order. Read the explanation, see saved progress and return later for review. |

[ASSUMPTION: Begin with one audience of invited members, at least one single-choice question per quiz and a personal list for review. No reminder scheduler is required.]

### Approved v0.1 rules

| Decision | Rule |
| --- | --- |
| Progress (D-1) | Only the learner can see their saved position, attempts and results. Tell learners this when they open a lesson. The notice also states that the installation operator has database access. |
| Publication (D-2) | Admins can edit drafts only. Once published, the lesson and its activities and sources are read-only. |
| Admin rights (D-3) | The operator grants the first admin access during setup and manages all Onda admin rights manually in Supabase Studio. |
| Revocation (D-4) | The server denies the revoked access on the next permission check, even in an existing session. Suspension blocks member access. Removing admin rights alone leaves member access intact. |
| Lesson sources (D-5) | Only Onda admins can read supporting documents and notes, even after publication. Learners can play the videos in published lessons they can access. |

### Learning activities

Start the form with one Video followed by one Quiz. An admin can add, remove and reorder activities of either type. Keep at least one of each for publication. Preview the sequence in learner order. An activity can have an optional title and short description, so a learner and Mây can tell the parts apart. A quiz holds a pool of questions and asks a number that the author sets, one by default. Each visit draws them at random. An author can make an activity optional: a learner finishes the lesson without it. A lesson keeps at least one required activity.

For example, a lesson on asking open questions can show a short demonstration, ask learners to identify an open question, show a workplace conversation and ask how they would respond.

Show the learner a compact progress bar and their position, such as “Activity 2 of 4”. Save progress by activity so learners can resume where they left off. After quiz feedback, offer a retry or let the learner continue. Show the lesson summary only after the final activity.

### Video sources

For each Video activity, an admin can paste a link or upload a file. Show a learner preview for both paths.

| Input | Author experience | Playback and access |
| --- | --- | --- |
| Paste a link | Paste one HTTPS URL. Onda identifies the source and shows the player. | Play from the original host. The host controls embedding and access. Onda does not copy the video. |
| Upload a file | Choose a video from the device. Show progress and allow interrupted uploads to resume. | Upload directly to private Supabase Storage. Follow the [file storage decision](../../../docs/adr/0003-file-storage.md) for access checks and short-lived playback links. |

[ASSUMPTION: Start with embeddable YouTube and Vimeo recordings, direct MP4 links and on-demand HLS streams. Evaluate DASH, Mux and Wistia against pilot needs. Live broadcasts are outside this pilot.]

Accept URLs only in the link field. Reject pasted embed code and unsupported sources. If preview fails, keep the draft and offer to replace the link or upload a file.

Tell admins that a restricted lesson cannot make an external video private. Publishing a link may expose its URL to learners. Use private uploads for confidential recordings.

When a video ends and a Quiz follows, show its first question immediately. Keep a manual quiz action available for that transition. If another Video follows, offer to play it next. A playback error or pause must never count as completion.

An admin can add a transcript to a Video: time-marked text, pasted or uploaded as a caption file. Onda accepts WebVTT, SRT and the transcript as copied from the video's page on YouTube or Vimeo, and turns each into passages the admin can correct. The companion reads it to explain the passage a learner is watching. Onda does not transcribe audio and does not fetch captions from a video host. A Video without a transcript plays as usual.

A Video can show captions in time with the playback, below the player. The transcript is the caption track in the lesson's language. A Video can hold more tracks, one for each other language. The learner chooses a language or turns captions off. Added languages arrive with the sample lessons. Onda does not translate captions. Follow the [caption rules](../../../docs/features/lesson-media.md#captions) and the [caption decision](../../../docs/adr/0038-video-captions.md).

### Lesson sources

An admin can add supporting material directly to a lesson, including lessons that use external video links. Keep the optional **Lesson sources** section separate from the activity list. Adding a source creates no learner step and does not affect progress. Both inputs can coexist.

| Input | Example | Admin action |
| --- | --- | --- |
| Documents | A handbook or training guide | Upload one or more text-based PDFs, DOCX files or Markdown files to [private storage](../../../docs/adr/0003-file-storage.md). |
| Notes | A transcript, key points, examples or exceptions | Type or paste text, edit it and save it with the draft. |

For example, a trainer links a video about open questions and adds a note about confirming facts. A closed question can be useful when checking a date. That exception can inform both a quiz and a later explanation.

Admins can replace or remove sources while the lesson is a draft. This leaves all activities intact. A video URL alone does not supply a transcript.

The pilot needs no AI provider, automatic transcription or search index. Keep manual quiz entry available even if a source fails to upload.

### Later use of lesson sources

| Use | Expected behavior |
| --- | --- |
| Draft a quiz | The admin selects sources. AI proposes questions, answers and explanations with references to the relevant page, heading or note. The admin checks and edits each item before publication. |
| Answer a learner's question | The companion retrieves passages from the current lesson that the learner may read. Cite the relevant passage. If the sources lack an answer, say so. |

Follow the [document ingestion decision](../../../docs/adr/0007-document-ingestion.md) for retrieval. Exclude removed and unauthorized sources from answers and citations. Keep quiz answer keys and private author notes out of learner retrieval. Test both paths with a private note and a learner-visible source.

### v0.1 release checks

Run these checks on the pilot installation with an admin and an invited member. The learning flow must work without Studio privileges, course enrollment or an AI provider.

1. **Publish.** Test one recording per supported source, a blocked embed, an unsupported file and an interrupted upload. Verify preview, recovery and publication.
2. **Access.** An invited member can sign in, recover access and play each supported video on a phone. Verify that a video opens the next quiz when playback ends. Members cannot publish, read draft sources or request playback links for private draft files.
3. **Practice.** The server scores the answer. The learner sees why a choice was correct or incorrect and can retry.
4. **Sequence.** Preview and publish Video → Quiz → Video → Quiz. Check that the first quiz leads to the second video after feedback. Resume at the third activity after signing back in. Verify that reordering a draft preserves each quiz’s questions and feedback.
5. **Return.** After signing out and back in, the learner can find their saved progress and retry a previous question before replaying the video.
6. **Lesson sources.** Save a document and a typed note together. Reopen the draft and verify both. Remove one and confirm the other stays. Verify publication with no sources and no AI.
7. **Privacy.** Publish a lesson with a document and a note. Verify that a learner cannot retrieve either, even by direct link. Check that another member and an admin cannot read the learner’s progress.
8. **Publication.** Try to save changes from an editor left open before publication. Verify that Onda rejects the changes and preserves the published lesson.
9. **Revocation.** Grant admin rights in Studio and create a draft. Revoke those rights and retry a draft edit in the same session. Verify that the server denies the edit but allows learning. Suspend the member and verify that the next protected request fails.

**Pilot question.** After one lesson, does the learner choose another? Observe this with at least two published lessons. Use the result to guide the next release. No adoption threshold blocks v0.1.

### Non-goals

V1 excludes mandatory assignments, deadlines and required completion. Learning groups, Living Lessons and personal goals remembered across subjects remain future options.

One common ocean for the organization is an idea for later exploration. Members can visit each other's ocean through story 6.5.

Organization charts, workforce skill inventories and general knowledge management fall outside Onda's purpose.

### Account boundary

For people outside the listed domains, the installation operator uses [Studio Users](https://github.com/supabase/supabase/tree/master/apps/studio/components/interfaces/Auth/Users) for invitations, account lookup, suspension, reactivation and recovery email requests. The self-hosted routes include [invite](https://github.com/supabase/supabase/blob/master/apps/studio/routes/api/platform/auth/$ref/invite.ts) and [recovery](https://github.com/supabase/supabase/blob/master/apps/studio/routes/api/platform/auth/$ref/recover.ts). Verify the deployed Studio version before inviting learners.

A person signs up with an email whose domain is on the organization's list. An organization can list several domains. The operator enters the list in Supabase Studio. Onda refuses sign-up from any other domain, and the operator invites those people instead.

A new account works only after the person proves the address. With codes, the emailed code is the proof. With passwords, the person follows a confirmation link from an email. Removing a domain from the list leaves existing accounts unchanged.

Each installation signs in with email and password, or with an 8-digit code sent by email when the operator sets `ONDA_SIGN_IN=otp`. The two are never offered together. Configure [SMTP on Cloud](https://supabase.com/docs/guides/auth/auth-smtp) or [self-hosted SMTP](https://supabase.com/docs/guides/self-hosting/docker) and [redirects](https://supabase.com/docs/guides/auth/redirect-urls). Onda handles sign-in, sign-out, email links and [setting a password](https://supabase.com/docs/guides/auth/passwords). An invalid link offers a way to request a fresh email from the operator.

Onda enforces [content access](../../../docs/adr/0002-access-and-realtime.md). Every member learns and can prepare a lesson (E11). Onda admins review and publish. Neither needs Studio permissions for those tasks. Defer the member directory, custom administration screens, closing an account from Onda, delegated Publisher role and group management.

## Invariants
<!-- open -->

- **INV-1 — Voluntary learning:** Onda shall let a member stop learning without an overdue obligation.
- **INV-2 — Independent access:** Onda shall let a member open any permitted lesson without course enrollment.
- **INV-3 — Open contribution:** Onda shall let every member propose a lesson for publication.
- **INV-4 — Publication authority:** IF a member lacks publication permission, THEN Onda shall reject publication by that member. Sharing an unreviewed lesson by link is not publication.
- **INV-5 — Private conversations:** Onda shall keep each member's companion conversations private from other members, including managers.
- **INV-6 — Visible audience:** Onda shall show members who can see their learning progress.
- **INV-7 — AI access:** Onda shall restrict each AI action to the requesting member's permissions.
- **INV-8 — Answer scoring:** The server shall score submitted answers.
- **INV-9 — Human approval:** Onda shall require an authorized person's approval before an agent publishes content.
- **INV-10 — Course reuse:** Onda shall preserve the original lesson when an author rearranges its position in a course.

## Shared nouns and seams
<!-- open -->

[ASSUMPTION: Onda keeps the following records. The states describe experiences that cross epic boundaries.]

| Term | Meaning | States or changes | Record holder |
| --- | --- | --- | --- |
| Member | A person who can learn and contribute | Invited, active, suspended | Organization in Onda |
| Lesson | A reusable unit with one goal and ordered activities | Draft, shared, published | Onda |
| Learning activity | One step in a lesson: Video, Slides or Quiz | Added, reordered or removed in a draft | Onda |
| Audience | Members allowed to see a lesson | Access granted or removed | Organization in Onda |
| Course | An ordered journey through lectures | Draft, published, unpublished. A member is added or removed. | Onda |
| Lecture | A section of a course that groups lessons at one landmark | Upcoming, current, completed | Onda |
| Streak | Consecutive days of learning | Starts, grows or ends | Onda |
| Star | A unit of personal reward | Earned through learning | Onda |
| Learning history | A member's previous learning activity | Grows with practice | Onda |

For later AI features, the [architecture decisions](../../../docs/adr/README.md) govern access, documents, AI and language. The organization configures an external or local model. Onda controls the context it sends. Provider retention and the scope of learning history need explicit decisions before an AI pilot.

Supabase Auth handles identity. Onda controls membership, roles and content access. The [authoring agent](../../../docs/adr/0004-agent-runtime.md) acts with the member's permissions. The author and agent work on [one saved draft](../../../docs/adr/0009-agent-workspace.md). The author can compare and undo agent edits.

## Journeys
<!-- open -->

**UJ-1 — Learn and review.** An invited member opens a video about asking open questions. They choose a response, read why it suggests an answer and retry (E01). On another day, they try the question before replaying the video. A repeat attempt alone cannot establish independent application.

### Later journeys

**UJ-2 — Pass experience on.** The colleague discovers that waiting matters. They tell Mây about the exchange. Mây asks who it is for, then drafts six slides and a quiz. The colleague corrects one slide, asks for an image and shares the lesson (E11). They send the link to their team, who learn it the same day (E01). An admin approves it, and every member can now find it.

**UJ-3 — Find my place.** A member starts a feedback course on Listening Island (E05). They practice two lessons on listening (E01). Completing the lecture moves their marker to the next island, Asking Questions. After a break, they can see their current lecture and resume a lesson (E05).

**UJ-4 — Keep a streak.** A member learns on three consecutive days. On day three they finish a lesson (E01). They see the daily star, the lesson reward and the three-day bonus separately (E06).

**UJ-5 — Return to My Ocean.** A learner finishes a standalone lesson (E01) and sees the first coral in their reef (E06). Later, they complete a lesson in a mountain course (E05). Their course marker shows the current camp. Back in My Ocean, the same reef has grown (E06).

### Setup journeys

**UJ-6 — Publish a ready lesson (next initiative).** An admin links or uploads a video. They can add notes and documents before entering a quiz and checking the learner preview (E02). They publish it to members (E03). Later they can reuse that lesson in a course (E07).

**UJ-8 — Review a little each day.** A learner finished two lessons last week (E01). Today the home page offers a review of three items. They answer a question wrong and watch that part of the video again. They get the next one right and rate it Hard, then turn a flashcard and rate it Good (E09). The day counts for their streak (E06).

**UJ-9 — Come back to the same Mây.** On their first visit a learner tells Mây that they lead a small team and want to give clearer feedback (E10). A week later, in a lesson, Mây's example is about a team lead (E04). On the home page Mây opens with a line about the part they found hard. In their profile the learner reads what Mây remembers and removes one memory (E10).

**UJ-10 — Install and stay current.** An operator at another organization creates a Supabase project, writes the settings and runs one database command. They start Onda, check the version report and invite the first admin (E12, E08). Two months later a new release appears. They read its upgrade notes, back up, run the database command of the new image and restart. Members find their progress as before.

**UJ-11 — Find my courses.** An organization has two hundred courses. An admin limits the course for new managers to invited members and adds three of them in Studio (E13). Each of the three finds the course on the home page. Nobody else can find it or open its link. A learner opens Explore, picks an open course by its cover and tries its first lesson. The next day that course is on their home page, beside the one they were added to.

**UJ-7 — Join and recover.** A new colleague opens Onda and signs up with their company email. They confirm the address and start their first lesson (E08). A contractor has an address on another domain, so the operator invites them from Studio. The learner follows the email link into Onda and sets a password. If they forget it, the operator sends a recovery email. The learner sets a new password in Onda. On an installation that signs in with email codes, the learner sets no password on joining, and signs in with a code from their mailbox.

## Capabilities Matrix
<!-- open -->

[ASSUMPTION: These ownership boundaries and links to outcomes are provisional.]

| ID | Capability | Owning Epics | Goals and hypotheses |
| --- | --- | --- | --- |
| CAP-1 | **Independent learning** | E01 | OKR-5, OKR-1, OKR-4 |
| CAP-2 | **Lesson creation** | E02 | OKR-3, OKR-2 |
| CAP-3 | **Controlled publication** | E03 | OKR-3, OKR-2 |
| CAP-4 | **Personalized practice** | E04 | OKR-7, OKR-1, OKR-4 |
| CAP-5 | **Course navigation** | E05 | OKR-1 |
| CAP-6 | **Learning rewards** | E06 | OKR-1 |
| CAP-7 | **My Ocean** | E06 | OKR-1 |
| CAP-8 | **Course assembly** | E07 | OKR-3 |
| CAP-9 | **Account access** | E08 | OKR-5, OKR-7 |
| CAP-10 | **Daily review** | E09 | OKR-5, OKR-1, OKR-4 |
| CAP-11 | **Lasting companion** | E10 | OKR-3, OKR-7, OKR-1 |
| CAP-12 | **Member lessons** | E11 | OKR-3, OKR-7, OKR-2 |
| CAP-13 | **Installation and upgrades** | E12 | OKR-6 |
| CAP-14 | **Course audience** | E13 | OKR-7, OKR-1 |

## Epic map
<!-- open -->

The [V1 scope](#v1-scope) says which epics V1 holds. E02 and E07 belong to the next initiative, with the screens of E03.

### E01: Watch, practice and review

**Independent learning (CAP-1).** A learner follows the [learning activities](#learning-activities) in order and receives server-scored quiz feedback. Onda saves activity progress for resumption and review. The learner can follow a video with [captions](#video-sources) in a language the video offers.
Check that the learner can return to the lesson for review without course enrollment. Check that captions follow the playback and switch language. Uses published lessons (E03).
Moves the first lesson (OKR-5). Supports voluntary return (OKR-1) and independent application (OKR-4).

Saved for this epic: The [public sample plan](../../plan-standalone-lesson.md) is an earlier exercise idea. Its anonymous, text-only scope does not define this release.

### E02: Submit a video lesson

**Lesson creation (CAP-2). Next initiative.** An admin arranges videos and manual quizzes in one form and can add [lesson sources](#lesson-sources).
Check that the admin can preview and correct the lesson before publication. Uses account access (E08).
Supports time to share (OKR-3). Later member authoring supports voluntary contribution (OKR-2).

Saved for this epic: Use the [video source rules](#video-sources). Play uploads without transcoding. [ReactPlayer](https://github.com/cookpete/react-player) is the preferred player for provider detection and playback events. Verify playback and the transition to the quiz on pilot phones. URL recognition alone cannot verify embedding rights. See [signed resumable uploads](https://supabase.com/docs/guides/storage/uploads/resumable-uploads) for interrupted transfers.

### E03: Publish a lesson

**Controlled publication (CAP-3).** In V1, Onda checks the publication rules, publishes a lesson and loads the starter lessons and courses. An admin publishes their own lesson by sharing it (E11). The preview, publish and delete screens belong to the next initiative.
Verify that learners can open the published lesson and cannot publish drafts.
Supports time to share (OKR-3). Later proposals support voluntary contribution (OKR-2).

### E04: Practice with a companion

**Personalized practice (CAP-4).** A member gets a different example based on a previous difficulty.

The companion is Mây. The [companion page](../../../docs/features/companion.md) holds its rules. In scope:

- **In a lesson.** A small card on the video, the quiz and the summary offers quick questions: explain this passage, another example, a hint (two for each question), a short role play. From the card the learner opens a full-screen conversation and writes freely.
- **From the home page.** The learner asks about anything they have learned. This is the one place for a question that belongs to no lesson.
- **Sources.** Mây speaks only from what the lesson holds: its goal, its questions and choices, and each Video's transcript. It does not use a model's general knowledge to speak for the lesson, and says so when the lesson does not cover a question.
- **Method.** For a hint and in practice, Mây guides with questions and does not hand over the answer. It never names the correct choice before the learner checks.
- **Thinking an idea through.** On request, Mây questions the learner about an idea from their lessons over several turns, until they can sum it up themselves. A learner who stays stuck gets the lesson's point.
- **About Onda.** Mây answers how Onda works, from Onda's own product pages, limited to what is built and what concerns a learner.
- **Sensitive topics.** Mây declines a fixed list of topics with a short fixed reply.
- **Privacy and cost.** A conversation is private to its learner. Hints, quick questions and role plays earn and cost the learner nothing. With no AI model configured, Mây does not appear.
Check that the companion respects lesson access from controlled publication (E03) and uses the member's own practice history from standalone learning (E01).
Moves trust (OKR-7). Supports voluntary return (OKR-1) and independent application (OKR-4).

### E05: Find your place in a course

**Course navigation (CAP-5).** Each lesson is one stop on the themed map, regardless of its activity count. Each lecture groups stops at one landmark. A sample course uses standalone learning (E01). Live courses use course assembly (E07) and controlled publication (E03).
Check that completing a lecture advances the marker to the next landmark. After a break, learners can identify their lecture and resume without help.
Supports voluntary return (OKR-1).

Saved for this epic: Explore an archipelago of islands, a solar system of planets or a mountain route with camps. The theme changes the scenery. The same lectures, lesson order and learner progress carry across themes. A shared journey belongs to future learning groups.

### E06: Grow My Ocean

**My Ocean (CAP-7)** gives each learner a lasting view of their activity. **Learning rewards (CAP-6)** mark individual milestones.
Start with standalone learning (E01). Include course activity when course navigation (E05) is available.
Check that a learner can explain what changed in their reef and distinguish a streak bonus from a lesson reward.
Supports voluntary return (OKR-1). Use the [behavioral design guide](../../../docs/research/02-behavioral-science/behavioral-design-guide.md) to check for pressure after a break.

Saved for this epic: [ASSUMPTION: Start with one reef. The first completed lesson adds coral. Later learning adds visible growth. A break leaves the reef intact, even if a streak ends.]

During the My Ocean trial, ask returning learners what they remember learning when they look at the reef. Track independent application separately.

Proposed reward schedule for the My Ocean trial. The [organization's time zone](../../../docs/adr/0005-language-and-time.md) defines each day.

| Event | Stars earned |
| --- | ---: |
| Learn for the first time that day | 1 |
| Complete a lesson | 3 |
| Finish the day's review | 1 |
| Reach 3 consecutive days | 3 |
| Reach 7 consecutive days | 10 |
| Reach 14 consecutive days | 30 |
| Reach 30 consecutive days | 100 |
| Reach 90 consecutive days | 300 |
| Reach 365 consecutive days | 1,200 |

[ASSUMPTION: The quarterly and yearly milestones use 90 and 365 consecutive learning days from the start of a streak. Calendar boundaries do not reset the count. The proposed bonuses are 300 and 1,200 stars respectively.]

[ASSUMPTION: A member earns each milestone bonus once per streak. Daily, lesson and milestone rewards add up. A missed day restarts the streak without taking away stars, levels or course progress.]

With these rules, one new lesson per day for seven days earns 41 stars. Daily learning earns 7, lessons earn 21 and milestones earn 13.

### E07: Assemble existing lessons later

**Course assembly (CAP-8). Next initiative.** An admin selects saved lessons from lesson creation (E02) and orders them within lectures.
Check that rearranging the course preserves standalone lessons. Measure assembly time separately when extending time to share (OKR-3).
Document import and the authoring agent can wait until a team needs them.

### E08: Connect invited members

**Account access (CAP-9).** Use the account boundary above. Test sign-up, an invitation and recovery on the deployed installation.
Check that an address on a listed domain signs up and that any other address is refused. Check that an unproven address opens no lesson. Check that invitation and recovery links return to Onda and that the recovered account keeps its previous access.
Moves the first lesson (OKR-5) and trust (OKR-7). No prior epic.

### E09: Review every day

**Daily review (CAP-10).** Each day Onda offers a learner at most three items to recall: the quiz questions they answered and the flashcards, from lessons they finished. Flashcards are optional for a lesson. A lesson without them is reviewed by its questions alone. Onda schedules each item for each learner with FSRS, from the learner's own ratings.
The server scores a question. A wrong answer counts as Again and Onda offers the part of the video. After a correct answer the learner rates it Hard, Good or Easy. A flashcard is rated by the learner on all four.
Leaving creates no overdue work (INV-1): no count of waiting items, no mention of missed days, no reminder. A rated item counts as learning that day, and finishing the day's review earns 1 star (E06).
Check that the items of a lesson finished today are offered on a later day, and that it returns sooner after Again than after Easy. Check that after a week away the session still holds at most three items and says nothing of the break.
Moves the first lesson (OKR-5). Supports voluntary return (OKR-1) and independent application (OKR-4). Uses standalone learning (E01). [Daily review](../../../docs/features/daily-review.md) holds the rules.

[ASSUMPTION: Three items a day and the rating after a correct answer are untested. The gain of a personal schedule over a simple rule is unproven for workplace skills ([adaptive review findings](../../../docs/research/04-ai-in-education/aie5/findings.md)). Compare both at equal practice time before tuning the schedule.]

### E10: Keep one companion

**Lasting companion (CAP-11).** Mây is one companion that lasts. A learner who returns does not explain themselves again.
In scope:

- **One conversation.** A lesson keeps its own conversation. Outside lessons the learner has one, opened from the home page, My Ocean, the daily review and the profile. Onda shows no list of conversations.
- **The learner's path.** Mây reads the learner's names and their own records: finished lessons, questions checked wrong, whether a review waits, stars and streak. This settles the earlier question on companion history: the learner's own records, read as the learner.
- **Memory.** Mây keeps short memories about the learner and one journal entry for each day with a conversation. It writes a memory during a conversation, and tidies memories and journal some time after the conversation goes quiet. Every conversation uses them.
- **Control.** Memory is private to the learner. The learner reads all of it in their profile and removes any part. Mây keeps no memory on a sensitive subject.
- **First meeting.** On the first visit Mây greets the learner and asks two questions about their work and their goal. The learner can skip.
- **Initiative.** Mây writes one opening line when the learner returns on a later day. It sends nothing while they are away, and never mentions a missed day or waiting work (INV-1).

Check that a memory written on the home page changes Mây's reply in a lesson. Check that a removed memory is used in no later reply. Check that no admin can read a memory or a journal entry (INV-5), and that a learner away for ten days gets an opening line with no count of days or items.
Moves time to share (OKR-3) and trust (OKR-7). Supports voluntary return (OKR-1). Uses the companion (E04), daily review (E09) and My Ocean (E06). The [companion page](../../../docs/features/companion.md) holds the rules.

[ASSUMPTION: That a companion with memory brings learners back is untested. The limits on memories and journal are starting values. Memories and journal go to the configured AI model with each message, which adds to OQ-6.]

### E11: Share what you know

**Member lessons (CAP-12).** Any member turns what they know into a lesson by talking with Mây. An admin prepares lessons the same way and also reviews.
In scope:

- **Slides.** A second learning format beside Video. One Slides activity holds up to 10 slides. Each slide uses one layout from a fixed list: title, points, image, quote, comparison, steps. Onda draws the slides itself and stores no HTML. A lesson needs at least one Video or one Slides activity, and one Quiz.
- **Drafting.** Mây asks what the member knows, who it is for and what a learner should remember. It drafts slides and a quiz with answers and explanations. The lesson says what the author told Mây. The author corrects it by asking Mây or by hand, and previews it as a learner.
- **Images.** Mây generates an image for a slide on request, and the author can upload one. Each image has a text description. With no image model configured, Onda offers upload only.
- **Sharing.** The author shares the lesson. It gets a link and enters the admins' review list. Any member with the link learns it. It carries a "not reviewed" mark and appears in no list or search. It counts like any lesson for progress, stars and review.
- **Review.** An admin approves or declines, with a note on a decline. An approved lesson is published to every member. A declined lesson stays reachable by its link. Sharing an admin's own lesson publishes it.
- **After sharing.** The author updates a shared or published lesson in place. The link and the learners' records stay, and the lesson gets the next version number. An admin approves a member's update of a published lesson first. The author can also copy a lesson into a new draft, and remove their own shared lesson. An admin can remove any lesson.

Mây never shares, publishes or removes a lesson (INV-9). Check that a member cannot read another member's draft, and cannot approve a lesson (INV-4). Check that a shared lesson opens by its link for another member and appears in no list until approved. Check that slide text holding HTML shows as text.
Moves time to share (OKR-3) and trust (OKR-7). Supports voluntary contribution (OKR-2). Uses the companion (E10), publication (E03) and standalone learning (E01).

[ASSUMPTION: That members share without being asked is untested. An unreviewed lesson can spread by link before an admin reads it. The author's words and generated images go to the configured AI models, which adds to OQ-6.]

### E12: Install and upgrade

**Installation and upgrades (CAP-13).** An organization's operator installs Onda from a published release and moves it to a newer one without losing data. The [installation page](../../../docs/features/installation-and-upgrades.md) holds the rules.
In scope:

- **Release.** A version number, a git tag, a published image and release notes. "Upgrade notes" lists every action the operator must take.
- **One image.** The same image runs every installation, as web and as worker. It holds no value of an installation.
- **Database.** One command in the image brings a database to the image's version, on Supabase Cloud and on a self-hosted stack. A released migration never changes.
- **Guides.** [Install Onda](../../../docs/operator-guide/install-onda.md) and [Upgrade Onda](../../../docs/operator-guide/upgrade-onda.md), with every setting listed.

Hosting, backups, the Supabase upgrade, automatic upgrades and a downgrade path are out of scope.
Check that a fresh Supabase Cloud project and a fresh self-hosted stack each reach a working installation from the guide alone. Check that an installation with members and learning records moves from one release to the next and keeps them.
Moves self-service operation (OKR-6). Uses the migrations and settings (E08) and the worker (E04).

[ASSUMPTION: Nobody outside the project team has installed Onda. The guides are untested until someone does.]

### E13: See my courses

**Course audience (CAP-14).** An organization with many courses limits a course to chosen members, and learners can resume their courses or discover featured ones. The [courses page](../../../docs/features/courses.md#who-reads-a-course) holds the rules.
In scope:

- **Audience.** A course is for everyone or for invited members. An admin adds a member to a course, one at a time, in Studio.
- **Unpublish.** An admin takes a published course away and can publish it again. It never returns to draft.
- **Lessons.** A lesson follows its courses: it is open when one of them is open to the member and not unpublished. A lesson in no course stays open to every member.
- **My courses.** The home page shows the courses a member was added to and the courses they started.
- **Featured courses.** Admins can [feature courses](../../../docs/features/courses.md#featured-courses) for discovery on Home and in Explore. The starter loader features new courses.
- **Explore.** A new tab lists every course the member can read as cover cards, finished ones included, with a search by title. Owners can upload a cover or choose from 24 images.
- **Lessons tab.** One searchable list of every lesson the member can read. Each lesson names its courses.
- **Navigation.** The bar holds Home, Explore, Lessons and People. Home always links to Review. The home greeting opens Me, and shows the learner on the left and Mây on the right.

Groups, deadlines, required completion and reminders are out of scope. The screens to manage a course belong to the next initiative.
Check that an unpublished course and its lessons disappear for every member, and that their progress returns when it is published again. Check that a member who is not invited finds an invited course nowhere: the home page, the Lessons tab, its link, a link to one of its lessons, the daily review and Mây. Check that a learner with two hundred readable courses sees their own courses and up to eight other featured courses on Home. Explore lists all two hundred once.
Moves trust (OKR-7). Supports voluntary return (OKR-1). Uses the course map and the home page (E05, E06), the daily review (E09) and Mây's search (E10).

[ASSUMPTION: Adding members one at a time is enough for the small organizations Onda serves first.]

## Deferred decisions and risks
<!-- open -->

| ID | Decision | Owner and timing |
| --- | --- | --- |
| OQ-3 | **Video readiness** — Which providers, streams and file formats pass playback and quiz transition tests on pilot phones? | E01 and E02 before inviting learners |
| OQ-5 | **Shared progress** — Does practice outside a course count toward that course and other courses using the same lesson? | E05 before enrollment design |
| OQ-6 | **Private context** — What leaves the installation, what persists and how can members find out? | E02 and E04 before sending member content to a provider |
| OQ-7 | **Lecture progression** — Each lecture is one landmark. What counts as finishing a lecture, and can members explore ahead? | E05 before testing navigation |
| OQ-8 | **Reward rules** — What counts as a learning day? Can repeat lessons earn stars? Do totals span courses? Should levels ship in V1? | E06 before piloting rewards |
| OQ-9 | **Import depth** — Which source formats need direct import without AI? Should the agent preserve source text by default or adapt it for practice? | E07 before import design |
| OQ-12 | **Future source sharing** — If sharing becomes available, which sources may learners read and cite? How can admins preview access? | Before introducing learner access to sources after v0.1 |

For later authoring, an AI draft can move effort from writing to checking. Measure both costs. A manager's suggestion can feel compulsory. Ask members privately why they returned. A correct assisted answer can hide a gap in understanding. Use a fresh case later.
