---
title: Courses
type: feature
status: draft
created: 2026-12-21
updated: 2026-12-21
related: [README.md, lesson-activities.md, lesson-publication.md, learning-progress.md, ../adr/0019-studio-authoring.md, ../data-models/public/courses.md]
tags: [courses, lectures, lessons]
---

# Courses

A course arranges existing lessons into an ordered path. An admin builds it, and members follow it when they choose.

## How a course is built

A course has ordered lectures. A lecture has ordered lessons. A course places a lesson by reference, so the lesson itself stays unchanged. A lesson appears at most once in a course, and can belong to several courses or to none.

In the first release, an admin arranges courses in [Supabase Studio](../adr/0019-studio-authoring.md). Onda has no course editor yet.

## What members see

Members see each published course with its lectures and lessons in order. Lessons that belong to no course appear in their own list. A lesson that is still a draft stays hidden, even inside a published course.

A member opens any published lesson directly. A course never locks a lesson, and joining a course is not required.

## Publication and removal

A course is a draft until an admin publishes it. An admin can change the arrangement of a published course at any time. Rearranging a course changes no lesson and no learning record.

An admin can delete a course. Onda hides a deleted course and keeps its lessons.

## Planned

- A themed map that shows each lecture as a landmark.
- Joining and leaving a course, and progress through its lectures.
- A [quiz for a lecture or a course](lesson-activities.md#planned-quizzes-for-a-lecture-or-a-course).
