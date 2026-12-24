---
title: Prepare a lesson
type: workflow
status: draft
created: 2026-12-21
updated: 2026-12-24
description: "How an admin turns existing material into an ordered draft lesson."
audience: [admin]
shipped: false
related: [README.md, ../features/lesson-activities.md, ../features/lesson-media.md, publish-lesson.md, share-lesson.md]
tags: [authoring, video, quiz]
---

# Prepare a lesson

## Purpose

Prepare a [lesson](../features/lesson-activities.md) from existing material in one form.

## Prerequisites

- Sign in as an Onda admin.
- Have a [video link or file](../features/lesson-media.md) ready.
- Have the questions, correct answers and feedback ready.

## Flow

1. The admin enters a title and one learning goal.
2. For the first Video, the admin pastes an HTTPS link or uploads a video. Onda shows a preview.
3. The admin can add a [transcript](../features/lesson-media.md#transcript) to the Video. They paste it or upload a caption file. Learners see it as [captions](../features/lesson-media.md#captions) in the lesson's language.
4. The admin enters quiz questions, correct answers and explanations.
5. The admin arranges the activities in the order learners will see them. Keep at least one video or one slides activity, and one quiz.
6. The admin can upload supporting documents and enter notes. Only admins can read these sources, even after publication.
7. The admin previews the draft and checks that each quiz still has the intended answers and feedback.

## Sequence

```mermaid
sequenceDiagram
    Admin->>Onda: Enter title and goal
    loop Each activity
        Admin->>Onda: Add a video or quiz
    end
    Admin->>Onda: Arrange activities and preview
    Onda-->>Admin: Show draft in learner order
```

## Result

The draft is ready to [share](share-lesson.md). Reopen it to check the sequence and any saved documents or notes.

## Failures

- If a link fails, keep the draft. Replace the link or upload the video.
- If an upload is interrupted, resume it.
- If a supporting document fails, continue to enter quiz questions manually.

## Add a private video in Studio

Use this when the organization keeps a video in its own storage.

Before you start:

- The lesson and its Video activity already exist.
- The lesson is still a draft. A published lesson is locked.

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

Onda signs a new link each time a learner opens the video. Nothing else needs renewal. See [Video and lesson sources](../features/lesson-media.md#uploaded-video).
