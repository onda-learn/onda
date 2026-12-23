---
title: Video and lesson sources
type: feature
status: draft
created: 2026-12-21
updated: 2026-12-23
description: "Which video sources a lesson can play, and how an admin keeps documents and notes with a lesson."
audience: [learner, admin]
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

## Transcript

An admin can add a transcript to each Video: what is said, in time-marked passages. The admin pastes it or uploads a caption file. Onda accepts three forms: WebVTT, SRT, and the transcript as copied from the video's page on YouTube or Vimeo.

- Onda turns a pasted text or an uploaded file into the same list of passages, each with its start time. It does not keep the file.
- The admin can correct any passage or its time while the lesson is a draft.
- The transcript belongs to the lesson. It is locked with the lesson at publication.
- A member who can open the lesson can be shown its transcript. [Mây](companion.md) reads it to explain the passage a learner is watching.
- Onda creates no transcript itself. It does not transcribe audio and does not fetch captions from a video host.
- A Video without a transcript plays as usual.

## Supporting material

An admin can attach several text-based PDFs, DOCX files or Markdown files and enter notes in the same [draft](../workflows/prepare-lesson.md). For example, a note might explain when a closed question helps confirm a date. Replacing or removing that note leaves the videos and quizzes intact.

Only Onda admins can read supporting documents and notes. Publishing exposes the video and quiz activities to permitted learners. It keeps the documents and notes private. Manual quiz entry works even when an attachment fails.

## Later use

The pilot only stores the material. Later, an admin could select sources for a quiz draft and check each referenced answer. A companion could cite only passages the member may read in the current lesson. It must exclude removed material, private author notes and answer keys. See the [document ingestion decision](../adr/0007-document-ingestion.md).

## Slide images

A slide can show one image with its text description as alternative text. A member who can open the lesson sees the image. Onda signs each image link, and the link expires. A member who cannot open the lesson gets no link. An image comes from a [file](../data-models/public/files.md) that Onda has checked: PNG, JPEG or WebP, by its bytes, at most 5 MB. A slide that names any other file is refused.

## Planned: slide images

- An author can put one image on a slide: upload a PNG, JPEG or WebP file of at most 5 MB, or ask Mây to generate one.
- Every image has a text description. Mây writes one for an image it generates, and the author can change it.
- Mây generates an image only when the author asks. An author can add at most 20 images a day.
- When the organization has configured no image model, Onda offers upload only.
- The author's request and slide text go to the configured image model.
