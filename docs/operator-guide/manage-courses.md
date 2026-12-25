---
title: Manage courses in Studio
type: how-to
status: draft
created: 2026-12-25
updated: 2026-12-25
related: [README.md, ../features/courses.md, ../workflows/manage-course.md, ../data-models/public/courses.md, ../data-models/public/course-members.md, ../data-models/public/files.md]
tags: [courses, operator, studio]
---

# Manage courses in Studio

## Purpose

Change a course by hand in Supabase Studio, because Onda has no screen for it yet. [Manage a course](../workflows/manage-course.md) says who asks for each change and what members then see.

## Prerequisites

- Sign in to Supabase Studio.
- Have the course id from `public.courses`.
- Have each member's id from `public.members`.
- Check that the person who asks is the course's owner in `created_by`, or an admin with `is_admin` for an admin task.

Each part below is a separate task. Run each command in the SQL editor.

## Open a course to everyone

Do this task only for an admin.

```sql
update public.courses set audience = 'everyone' where id = '<course id>';
```

## Add or remove a member

1. Add one member at a time.

   ```sql
   insert into public.course_members (course_id, member_id) values ('<course id>', '<member id>');
   ```

2. To remove the member, soft-delete the row.

   ```sql
   update public.course_members set is_deleted = true
   where course_id = '<course id>' and member_id = '<member id>' and not is_deleted;
   ```

## Feature a course

Do this task only for an admin.

1. In the table editor, open the course in `public.courses`. Check its id.
2. Set `is_featured` to `true` to feature it or `false` to remove the mark. Save the row.
3. Reopen the row to check the value. If the course is missing from Home, check [who can see it](../features/courses.md#featured-courses) and [which courses Home selects](../features/home-page.md#featured-courses).

## Set a cover

Ask the owner to choose a preset or supply an image. To restore the theme artwork, clear both cover fields.

For a preset, set `cover_file_id` to `null` and `cover_preset` to one of these keys in the same edit.

| Collection | Keys |
| --- | --- |
| Islands | `palm`, `falls`, `beacon`, `sailboat`, `arch`, `seaplane`, `surfboard`, `pier` |
| Mountains | `camp`, `cabin`, `summit`, `backpack`, `cable-car`, `bridge`, `compass`, `aurora` |
| Space | `saturn`, `earth`, `mars`, `rocket`, `satellite`, `comet`, `rover`, `galaxy` |

For an upload:

1. Make an id with `select gen_random_uuid();`.
2. In Storage, upload the image to the `course-covers` bucket. Name it with that id. Use a PNG, JPEG or WebP image of at most 5 MiB.
3. Record the file and name it on the course.

   ```sql
   insert into public.files (id, purpose, filename, media_type, size_bytes, status, verified_at)
   values ('<file id>', 'course_cover', 'cover.png', 'image/png', <size>, 'verified', now());
   update public.courses set cover_preset = null, cover_file_id = '<file id>' where id = '<course id>';
   ```

## Turn the course quiz on or off

Turn the [course quiz](../features/courses.md#course-quiz) off. To turn it on again, set `true`.

```sql
update public.courses set has_final_quiz = false where id = '<course id>';
```

## Unpublish and publish again

Unpublish the course. To publish it again, set `published`.

```sql
update public.courses set status = 'unpublished' where id = '<course id>';
```

## Disable and enable

Do this task only for an admin.

1. Disable the published or unpublished course, with the admin's note and id.

   ```sql
   update public.courses
   set status = 'disabled', disabled_at = now(), disabled_by = '<admin id>', disable_note = '<note>'
   where id = '<course id>';
   ```

2. To enable it, set `status` to `unpublished` and clear the three disable columns.

   ```sql
   update public.courses
   set status = 'unpublished', disabled_at = null, disabled_by = null, disable_note = null
   where id = '<course id>';
   ```

## Failures

| What happens | Cause, and how to continue |
| --- | --- |
| The database refuses to return a course to `draft`. | Use `unpublished`. |
| The database refuses a new row in `public.course_members`. | The member is already in the course. |
| Storage refuses the cover at upload. | The file is not an image, or is over 5 MiB. |
| The database refuses `disabled`. | A disable column is missing. |
