---
title: Manage a course
type: workflow
status: draft
created: 2026-12-23
updated: 2026-12-25
description: "How an operator changes a course by hand for its owner or an admin: its audience, its members, its cover, its quiz and its status."
audience: [operator]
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

The owner changes their course. An admin can feature it, open it to everyone or disable it. Onda has no screen for these tasks yet. Until it has one, an operator with database access does them by hand in Supabase Studio, for the owner or the admin who asks.

## Prerequisites

- Sign in to Supabase Studio.
- Have the course id from `public.courses`.
- Have each member's id from `public.members`.
- Check that the person who asks is the course's owner in `created_by`, or an admin for the two admin tasks.

## Flow

Each part below is a separate task. Run each command in the SQL editor.

### Open a course to everyone

A new course is for invited members. Do this task only for an admin.

1. The operator sets the audience.

   ```sql
   update public.courses set audience = 'everyone' where id = '<course id>';
   ```

2. Every member finds the published course in Explore. They see its published lessons.

### Add or remove a member

1. The operator adds one member for the owner.

   ```sql
   insert into public.course_members (course_id, member_id) values ('<course id>', '<member id>');
   ```

2. The member finds the course on their home page at the next visit. They also read the course's shared lessons.
3. To remove the member, the operator soft-deletes the row.

   ```sql
   update public.course_members set is_deleted = true
   where course_id = '<course id>' and member_id = '<member id>' and not is_deleted;
   ```

### Feature a course

1. At an admin's request, open the course in the Supabase Studio table editor under `public.courses`. Check its ID.
2. Set `is_featured` to `true` to feature it or `false` to remove the mark. Save the row.
3. Reopen the row to confirm the value. If the course is missing from Home, check [who can see it](../features/courses.md#featured-courses) and [which courses Home selects](../features/home-page.md#featured-courses).

### Set a cover

Ask the owner to choose a preset or supply an image. To restore the theme artwork, clear both cover fields.

For a preset, set `cover_file_id` to `null` and `cover_preset` to one of these keys in the same edit.

| Collection | Keys |
| --- | --- |
| Islands | `palm`, `falls`, `beacon`, `sailboat`, `arch`, `seaplane`, `surfboard`, `pier` |
| Mountains | `camp`, `cabin`, `summit`, `backpack`, `cable-car`, `bridge`, `compass`, `aurora` |
| Space | `saturn`, `earth`, `mars`, `rocket`, `satellite`, `comet`, `rover`, `galaxy` |

For an upload, follow these steps.

1. The operator makes an id with `select gen_random_uuid();`.
2. In Storage, the operator uploads the image to the `course-covers` bucket. Name it with that id. Use a PNG, JPEG or WebP image of at most 5 MiB.
3. The operator records the file and names it on the course.

   ```sql
   insert into public.files (id, purpose, filename, media_type, size_bytes, status, verified_at)
   values ('<file id>', 'course_cover', 'cover.png', 'image/png', <size>, 'verified', now());
   update public.courses set cover_preset = null, cover_file_id = '<file id>' where id = '<course id>';
   ```

### Turn the course quiz on or off

A new course has the [course quiz](../features/courses.md#course-quiz) on.

1. The operator turns it off, at any time. To turn it on again, set `true`.

   ```sql
   update public.courses set has_final_quiz = false where id = '<course id>';
   ```

2. The course no longer offers the quiz. Learning records stay.

### Unpublish and publish again

1. The operator unpublishes the course for its owner.

   ```sql
   update public.courses set status = 'unpublished' where id = '<course id>';
   ```

2. Onda hides the course from every member except its owner and admins. Its shared lessons close to its members. Its published lessons stay open. Learning records stay.
3. To bring it back, the operator sets `status` to `published`.

### Disable and enable

Do this task only for an admin.

1. The operator disables the published or unpublished course, with the admin's note and id.

   ```sql
   update public.courses
   set status = 'disabled', disabled_at = now(), disabled_by = '<admin id>', disable_note = '<note>'
   where id = '<course id>';
   ```

2. Onda treats the course as unpublished. Its owner cannot publish it.
3. To enable it, the operator sets `status` to `unpublished` and clears the three disable columns. The owner then publishes it.

   ```sql
   update public.courses
   set status = 'unpublished', disabled_at = null, disabled_by = null, disable_note = null
   where id = '<course id>';
   ```

## Result

Sign in as a member who is not added to a course for invited members:

- The course is absent from Home and Explore.
- The course link shows that the course is not available.
- A link to one of its shared lessons does not open the lesson. Its published lessons open.

Sign in as an added member. The course is on Home with its cover.

## Failures

| What happens | Cause, and how to continue |
| --- | --- |
| The database refuses to return a course to `draft`. | Use `unpublished`. |
| The database refuses a new row in `public.course_members`. | The member is already in the course. |
| Storage refuses the cover at upload. | The file is not an image, or is over 5 MiB. |
| The database refuses `disabled`. | A disable column is missing. |
