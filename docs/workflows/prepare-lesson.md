---
title: Prepare a lesson
type: workflow
status: draft
created: 2026-12-21
updated: 2026-12-25
description: "How a member turns existing material into an ordered draft lesson."
audience: [learner, operator]
shipped: false
related: [README.md, ../features/lesson-activities.md, ../features/lesson-media.md, publish-lesson.md, share-lesson.md]
tags: [authoring, video, quiz]
---

# Prepare a lesson

## Purpose

Prepare a [lesson](../features/lesson-activities.md) from existing material in one form.

## Prerequisites

- Sign in as an active member. The member is the lesson's author. Only the author edits a draft.
- Have a [video link or file](../features/lesson-media.md) ready.
- Have the questions, correct answers and feedback ready.

## Flow

1. The author enters a title and one learning goal.
2. For the first Video, the author pastes an HTTPS link or uploads a video. Onda shows a preview.
3. The author can add a [transcript](../features/lesson-media.md#transcript) to the Video. They paste it or upload a caption file. Learners see it as [captions](../features/lesson-media.md#captions) in the lesson's language.
4. The author enters quiz questions, correct answers and explanations. The author can set [how many questions the quiz asks](../features/lesson-activities.md#questions-of-a-quiz).
5. The author arranges the activities in the order learners will see them. Keep at least one video or one slides activity, and one quiz.
6. The author can upload supporting documents and enter notes. The author can read these sources at any time. Admins can read them once the lesson is shared or published. No other member can.
7. The author previews the draft and checks that each quiz still has the intended answers and feedback.

## Sequence

```mermaid
sequenceDiagram
    Author->>Onda: Enter title and goal
    loop Each activity
        Author->>Onda: Add a video or quiz
    end
    Author->>Onda: Arrange activities and preview
    Onda-->>Author: Show draft in learner order
```

## Result

The draft is ready to [share](share-lesson.md). Reopen it to check the sequence and any saved documents or notes.

## Failures

- If a link fails, keep the draft. Replace the link or upload the video.
- If an upload is interrupted, resume it.
- If a supporting document fails, continue to enter quiz questions manually.

## Add a private video in Studio

Use this when the organization keeps a video in its own storage. Onda has no screen for this yet. Until it has one, the operator adds the video by hand in Supabase Studio.

Before you start:

- The lesson and its Video activity already exist.
- The lesson is still a draft. A shared or published lesson is locked.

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
