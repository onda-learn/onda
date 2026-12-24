---
title: Manage a course
type: workflow
status: draft
created: 2026-12-23
updated: 2026-12-24
description: "How an admin limits a course to invited members, adds and removes them, sets a cover, turns the course quiz on or off and unpublishes a course, in Supabase Studio."
audience: [admin]
shipped: true
related: [README.md, ../features/courses.md, ../data-models/public/courses.md, ../data-models/public/course-members.md, ../data-models/public/files.md, take-lesson.md]
tags: [courses, access, studio]
---

# Manage a course

## Purpose

Decide who sees a [course](../features/courses.md#who-reads-a-course), give it a cover, choose whether it ends with a quiz and take it away again. Onda has no screen for this. The admin works in Supabase Studio.

## Prerequisites

Sign in to Supabase Studio. Have the course id from `public.courses`, and each member's id from `public.members`.

## Flow

### Limit a course to invited members

1. In the SQL editor, the admin sets the audience. Do this while the course is a draft, so nobody sees it open.

   ```sql
   update public.courses set audience = 'invited' where id = '<course id>';
   ```

2. Onda hides the course, and each lesson that no open course places, from every member who is not added.

### Add or remove a member

1. The admin adds one member.

   ```sql
   insert into public.course_members (course_id, member_id) values ('<course id>', '<member id>');
   ```

2. The member finds the course on their home page at the next visit.
3. To remove the member, the admin soft-deletes the row.

   ```sql
   update public.course_members set is_deleted = true
   where course_id = '<course id>' and member_id = '<member id>' and not is_deleted;
   ```

### Set a cover

1. The admin makes an id with `select gen_random_uuid();`.
2. In Storage, the admin uploads a PNG, JPEG or WebP image of at most 5 MiB to the `course-covers` bucket, named with that id.
3. The admin records the file and names it on the course.

   ```sql
   insert into public.files (id, purpose, filename, media_type, size_bytes, status, verified_at)
   values ('<file id>', 'course_cover', 'cover.png', 'image/png', <size>, 'verified', now());
   update public.courses set cover_file_id = '<file id>' where id = '<course id>';
   ```

### Turn the course quiz on or off

A new course has the [course quiz](../features/courses.md#course-quiz) on.

1. The admin turns it off, at any time. To turn it on again, they set `true`.

   ```sql
   update public.courses set has_final_quiz = false where id = '<course id>';
   ```

2. The course map stops offering the quiz at the next visit. Learning records stay.

### Unpublish and publish again

1. The admin takes out each lesson that must stay open, by deleting its row in `public.lecture_lessons`.
2. The admin unpublishes the course.

   ```sql
   update public.courses set status = 'unpublished' where id = '<course id>';
   ```

3. Onda hides the course and its remaining lessons from every member. Learning records stay.
4. To bring it back, the admin sets `status` to `published`.

## Result

Sign in as a member who is not added. Check that the course is absent from Home, Explore and the Lessons tab, and that its link and a link to one of its lessons show the not-found state. Sign in as an added member and check that the course is on Home with its cover.

## Failures

- The database refuses a course that returns to `draft`. Use `unpublished`.
- The database refuses a second row for a member already in the course.
- A cover that is not an image, or is over 5 MiB, is refused at upload.
- A lesson stays visible after its course is limited or unpublished when another open course places it. Check `public.lecture_lessons` for the lesson.
