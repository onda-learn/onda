---
title: Video and lesson sources
type: feature
status: draft
created: 2026-12-21
updated: 2026-12-21
description: "Which video sources a lesson can play, and how an admin keeps documents and notes with a lesson."
audience: [admin]
shipped: false
related: [README.md, ../adr/0003-file-storage.md, ../workflows/prepare-lesson.md, ../adr/0007-document-ingestion.md]
tags: [video, documents, notes]
---

# Video and lesson sources

An admin chooses what learners watch for each Video. The admin can also keep documents and notes with the whole lesson.

## Playback choices

| Input | What happens | Limit |
| --- | --- | --- |
| HTTPS link | Onda identifies the source and previews playback from the original host. | The host controls access and embedding. Learners may see the URL. |
| Uploaded video | The device uploads directly to [private storage](../adr/0003-file-storage.md). The admin sees progress and can resume an interrupted upload. | Onda plays the original file without transcoding. Playback links expire. |

A restricted lesson cannot make an external URL private. Use a private upload for a confidential recording. Anyone holding a signed link can use it until it expires.

The link field rejects embed code and unsupported sources. A failed preview leaves the draft available for correction. The pilot shortlist includes YouTube, Vimeo, direct MP4 links and on-demand HLS. Each still needs a playback and quiz transition check on pilot phones. Live broadcasts are outside the pilot.

## Supporting material

An admin can attach several text-based PDFs, DOCX files or Markdown files and enter notes in the same [draft](../workflows/prepare-lesson.md). For example, a note might explain when a closed question helps confirm a date. Replacing or removing that note leaves the videos and quizzes intact.

Only Onda admins can read supporting documents and notes. Publishing exposes the video and quiz activities to permitted learners. It keeps the documents and notes private. A video link supplies no transcript. Manual quiz entry works even when an attachment fails.

## Later use

The pilot only stores the material. Later, an admin could select sources for a quiz draft and check each referenced answer. A companion could cite only passages the member may read in the current lesson. It must exclude removed material, private author notes and answer keys. See the [document ingestion decision](../adr/0007-document-ingestion.md).
