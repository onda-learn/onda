---
title: Add a private video in Studio
type: how-to
status: draft
created: 2026-12-25
updated: 2026-12-25
related: [README.md, ../features/lesson-media.md, ../workflows/prepare-lesson.md, ../data-models/public/files.md, ../data-models/public/lesson-activities.md]
tags: [video, lessons, operator, studio]
---

# Add a private video in Studio

## Purpose

Put a video from the organization's own storage in a draft lesson. Onda has no screen for this yet. [Uploaded video](../features/lesson-media.md#uploaded-video) holds the rules.

## Prerequisites

- The lesson and its Video activity already exist.
- The lesson is still a draft. A shared or published lesson is locked.

## Steps

1. Choose a new file id. In the SQL editor, run `select gen_random_uuid();` and keep the result.
2. In Studio, open Storage and the private bucket `lesson-videos`. Upload the MP4. Then rename the object to the file id, with no extension.
3. In the SQL editor, record the file. Replace `<file id>` and `<size in bytes>` with the id and the real size of the object:

   ```sql
   insert into public.files (id, purpose, filename, media_type, size_bytes, status, verified_at)
   values ('<file id>', 'video', 'intro.mp4', 'video/mp4', <size in bytes>, 'verified', now());
   ```

   - `purpose`, `filename`, `media_type` and `size_bytes` are required.
   - A file plays only when `status` is `verified` and `verified_at` is set.
   - `filename` is 1 to 255 characters and shows nowhere else.

4. Point the Video activity at the file:

   ```sql
   update public.lesson_activities
   set file_id = '<file id>', content = '{"source":"upload"}'
   where id = '<activity id>';
   ```

5. Open the lesson as its author, or share it, and play the video.
