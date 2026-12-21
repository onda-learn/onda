---
title: Lesson publication
type: feature
status: draft
created: 2026-12-21
updated: 2026-12-21
related: [README.md, ../workflows/publish-lesson.md, lesson-activities.md, lesson-media.md]
tags: [lessons, publication, permissions]
---

# Lesson publication

An Onda admin can [publish a reviewed draft](../workflows/publish-lesson.md) directly to members. In the first release the admin publishes from [Supabase Studio](../adr/0019-studio-authoring.md), and the same rules apply. The pilot assumes one audience of invited members.

## From draft to published lesson

A draft lets an admin check a lesson on a phone before anyone learns from it. The admin opens the draft in the Onda learning screens. The preview scores answers and saves no attempt and no progress. An ordinary member cannot open a draft, obtain playback links for its private files or publish it.

A publishable lesson meets every rule below. Onda names each unmet rule when it rejects publication.

| Part | Rule |
| --- | --- |
| Lesson | Has a title and one goal. Has at least one Video and one Quiz. |
| Video | Has one source: an accepted link, or an uploaded file that Onda has verified. |
| Quiz | Has at least one question. |
| Question | Has at least two choices and exactly one correct choice. Every choice has an explanation. |
 The preview follows the [activity order](lesson-activities.md) learners will see. [Supporting material](lesson-media.md) is optional.

Onda checks publication permission when the admin publishes. The pilot has no separate approval queue. Members with access can then open the lesson directly without joining a course.

An admin can delete a draft or a published lesson. Onda hides a deleted lesson from admins and members, and keeps its record. Learners keep their attempts and progress for it.

## Changes after publication

In v0.1, admins can edit drafts only. Publication locks the title, goal, activities and supporting material. Onda rejects later edits, even from a draft form that was already open.

How future revisions affect past attempts and course references remains open. Member proposals belong to a later release. If an agent publishes content in the future, an authorized person must approve it first.
