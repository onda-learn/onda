---
title: "The admin review screen does not show a slide's image"
type: bug-report
severity: medium
status: fixed
created: 2026-12-23
found_in: "2026-12-23-share-what-you-know-session.md"
commit: b54391e
---

> Fixed: The review screen reads the signed image links the way the learner screen does, so an admin sees each slide's picture.

# The admin review screen does not show a slide's image

## What happens

A shared lesson whose first slide carries an image shows that slide on the review screen with its title and subtitle only. No image loads. The learner screen of the same lesson shows the image. An admin cannot judge the image before approving.

## Expected

`docs/features/lesson-publication.md#review`: the review screen "shows the lesson as a learner reads it". `lesson-media.md#slide-images`: a member who can open the lesson sees the image.

## Steps

1. As `member@example.test`, draft a lesson, upload a PNG on slide 1 with a description, share it.
2. As `first-run@example.test`, open `/lessons/{id}`: the image shows.
3. As `admin@example.test`, open `/lessons/{id}/review`, 390 × 844.
4. Slide 1 has no picture. `document.images` holds only the Onda logo.

Seen on the first lesson (`dc4f2178…`). The copy (`a41918cc…`) has the same file on slide 1; its image was not read on the review screen.

## Evidence

- ![Review screen](../screenshots/2026-12-23-e11-share/04-review-screen-no-image-390.jpg)
- Database: slide 1 content holds `image.file_id` for a file with status `verified`.

## Suggested regression check

Integration or browser test: a shared lesson with a slide image shows an `img` on `/lessons/{id}/review` for an admin.
