---
title: Manage a course
type: workflow
status: draft
created: 2026-12-23
updated: 2026-12-24
description: "How an admin limits a course to invited members, adds and removes them, sets a cover, turns the course quiz on or off and unpublishes a course."
audience: [admin]
shipped: true
related: [README.md, ../features/courses.md, ../data-models/public/courses.md, ../data-models/public/course-members.md, ../data-models/public/files.md, take-lesson.md]
tags: [courses, access, studio]
---

# Manage a course

## Purpose

Change these parts of a [course](../features/courses.md):

- [who sees it](../features/courses.md#who-reads-a-course);
- its cover;
- whether it ends with a quiz;
- whether members can open it at all.

An admin may change a course. Onda has no screen for this yet. Until it has one, an admin with database access does it by hand in Supabase Studio.

## Prerequisites

- Sign in to Supabase Studio.
- Have the course id from `public.courses`.
- Have each member's id from `public.members`.

## Flow

Each part below is a separate task. Run each command in the SQL editor.

### Limit a course to invited members

1. The admin sets the audience. Do this while the course is a draft, so nobody sees it open.

   ```sql
   update public.courses set audience = 'invited' where id = '<course id>';
   ```

2. Onda hides the course from every member who is not added. It also hides each of its lessons that no other open course places.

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
2. In Storage, the admin uploads the image to the `course-covers` bucket. Name it with that id. Use a PNG, JPEG or WebP image of at most 5 MiB.
3. The admin records the file and names it on the course.

   ```sql
   insert into public.files (id, purpose, filename, media_type, size_bytes, status, verified_at)
   values ('<file id>', 'course_cover', 'cover.png', 'image/png', <size>, 'verified', now());
   update public.courses set cover_file_id = '<file id>' where id = '<course id>';
   ```

### Turn the course quiz on or off

A new course has the [course quiz](../features/courses.md#course-quiz) on.

1. The admin turns it off, at any time. To turn it on again, set `true`.

   ```sql
   update public.courses set has_final_quiz = false where id = '<course id>';
   ```

2. The course no longer offers the quiz. Learning records stay.

### Unpublish and publish again

1. The admin finds each lesson that must stay open and that no other open course places. They take it out of this course by deleting its row in `public.lecture_lessons`. A lesson in no course stays readable.
2. The admin unpublishes the course.

   ```sql
   update public.courses set status = 'unpublished' where id = '<course id>';
   ```

3. Onda hides the course from every member. It also hides each remaining lesson that no other open course places. The lesson's author and admins keep access to it. Learning records stay.
4. To bring it back, the admin sets `status` to `published`.

## Result

Sign in as a member who is not added:

- The course is absent from Home, Explore and the Lessons tab.
- The course link shows that the course is not available.
- A link to one of its lessons does not open the lesson, unless another open course places it.

Sign in as an added member. The course is on Home with its cover.

## Failures

| What happens | Cause, and how to continue |
| --- | --- |
| The database refuses to return a course to `draft`. | Use `unpublished`. |
| The database refuses a new row in `public.course_members`. | The member is already in the course. |
| Storage refuses the cover at upload. | The file is not an image, or is over 5 MiB. |
| A lesson stays visible after its course is limited or unpublished. | Another open course places it. Check `public.lecture_lessons` for the lesson. |
