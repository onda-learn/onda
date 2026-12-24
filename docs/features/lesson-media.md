---
title: Video and lesson sources
type: feature
status: draft
created: 2026-12-21
updated: 2026-12-24
description: "Which video sources a lesson can play, how captions work, which image a slide can show and which notes a draft keeps."
audience: [learner, admin]
shipped: true
related: [README.md, companion.md, ../adr/0003-file-storage.md, ../workflows/prepare-lesson.md, ../adr/0007-document-ingestion.md, ../adr/0038-video-captions.md]
tags: [video, captions, documents, notes]
---

# Video and lesson sources

Each Video of a lesson plays from one source and can show captions. A slide can show an image.

## Playback

A Video plays from one of two sources.

| Source | What happens | Limit |
| --- | --- | --- |
| HTTPS link | The video plays from its original host: YouTube, Vimeo, a direct MP4 link or on-demand HLS. | The host controls access and embedding. A restricted lesson cannot make an external URL private, and learners may see the URL. |
| Uploaded video | The file sits in [private storage](../adr/0003-file-storage.md). Onda plays it from a signed link. | Onda plays the original file without transcoding. |

## Uploaded video

**Built.** Only a member who can open the lesson gets a link. A file that Onda has not checked, or has deleted, gets none.

- Onda signs a new link each time a learner opens the video. A learner who comes back later plays without an error.
- The link expires after one hour. When playback fails because the link expired, Onda asks for a new one once and continues from where the video stopped. If the second attempt also fails, the learner sees the usual error notice and can try again.
- Anyone holding a signed link can use it until it expires. Onda never shows a storage path or key.
- An operator adds the file in Supabase Studio. See [add a private video](../workflows/prepare-lesson.md#add-a-private-video-in-studio).

## Transcript

A Video can have a transcript: what is said, in time-marked passages, in the lesson's language.

- The transcript belongs to the lesson. It is locked with the lesson when the lesson is shared or published.
- A member who can open the lesson can be shown its transcript. It is the Video's captions in the lesson's language. [Mây](companion.md) reads it to explain the passage a learner is watching.
- Onda creates no transcript itself. It does not transcribe audio and does not fetch captions from a video host.
- A Video without a transcript plays as usual.

## Captions

**Built** for the learner. Captions show what the video is saying, below the player, in time with the playback.

| Rule | Behavior |
| --- | --- |
| Languages | A Video has captions in the lesson's language when it has a transcript. It can also have captions in other languages. Each language is there at most once. |
| Control | The learner chooses Off or one of the Video's languages. Each language shows by its own name. A Video with no captions shows no control. |
| First choice | Captions start on. Onda takes the learner's interface language, or else the lesson's language. When the Video has neither, captions start off. A regional variant, such as British English, counts as its language when the exact one is missing. |
| Memory | Onda remembers the choice on that device. A Video without the chosen language uses the first choice, and the remembered choice stays. |
| Timing | A passage shows from its start until the next passage starts. The last one stays one second for every 15 characters, for at least 3 and at most 15 seconds. |
| Space | Captions keep a fixed space of four lines, so nothing below them moves. The learner can scroll a longer passage. |
| Access | A member who can open the lesson can read its captions in every language. Only the author reads the captions of a draft. |

- Captions start on so that a learner without sound can follow at once. They cover no part of the video.
- Captions work for YouTube, Vimeo, MP4 and HLS. They show nothing for a player that reports no playback time.
- A video in full screen shows no Onda captions. A host's own captions are separate, and its player controls them.
- A screen reader can read the captions, and does not announce each new one over the sound of the video.
- Captions in every language are locked with the lesson, like its transcript, because a lesson that learners can open never changes. A shared or [published](lesson-publication.md) lesson takes no new or corrected language.
- Onda translates no captions. The sample lessons bring theirs. No screen adds a caption language.

## Slide images

**Built.** A slide can show one image with its text description as alternative text. A member who can open the lesson sees the image. Onda signs each image link, and the link expires. A member who cannot open the lesson gets no link. An image comes from a [file](../data-models/public/files.md) that Onda has checked: PNG, JPEG or WebP, by its bytes, at most 5 MB. A slide that names any other file is refused.

- An author puts one image on a slide of their draft: they upload a file, or ask Mây to generate one. The draft screen and the preview show it.
- Every image has a description of 1 to 200 characters, which the author can change. Mây writes one for an image it generates.
- The author can remove the image of a slide. The slide stays.
- A file that is not a PNG, JPEG or WebP image, or is over 5 MB, is refused with a short notice.
- Mây generates an image only when the author asks, for one slide at a time. An author adds at most 20 images a day, uploaded and generated together. Past that, Onda says so.
- When the organization has configured no image model, Onda offers upload only, and Mây says so.
- The author's request and the slide text go to the configured image model. A member's name and Mây's memory never do.

## Notes

**Built.** A note keeps source text with a lesson, such as a passage or a procedure the author pasted. A note is no learner step.

- [Mây](companion.md#preparing-a-lesson) saves a note when the author pastes source text or asks Mây to keep something. Mây saves the text unchanged.
- Mây then tells the author that the note is kept and who can read it.
- Mây removes a note only when the author asks.
- Notes have no order. Each note stands alone.
- A draft holds at most 3 notes of 6000 characters each.
- The draft screen shows the notes. No form changes them.
- The author reads their notes in every status. An admin reads them once the lesson is shared or published. No learner reads a note, and publishing keeps notes private.
- Mây reads the notes when it prepares the same draft in a later conversation.

## Planned: choosing a video

An admin chooses what learners watch for each Video.

| Input | What happens | Limit |
| --- | --- | --- |
| HTTPS link | Onda identifies the source and previews playback from the original host. | The host controls access and embedding. Learners may see the URL. |
| Uploaded video | The device uploads directly to [private storage](../adr/0003-file-storage.md). The admin sees progress and can resume an interrupted upload. | Onda plays the original file without transcoding. Playback links expire. |

Use a private upload for a confidential recording. Anyone holding a signed link can use it until it expires.

The link field rejects embed code and unsupported sources. A failed preview leaves the draft available for correction. The pilot shortlist includes YouTube, Vimeo, direct MP4 links and on-demand HLS. Each still needs a playback and quiz transition check on pilot phones. Live broadcasts are outside the pilot.

## Planned: adding a transcript

An admin can add a transcript to each Video. The admin pastes it or uploads a caption file. Onda accepts three forms: WebVTT, SRT, and the transcript as copied from the video's page on YouTube or Vimeo.

- Onda turns a pasted text or an uploaded file into the same list of passages, each with its start time. It does not keep the file.
- The admin can correct any passage or its time while the lesson is a draft.

## Planned: supporting material

An author can attach several text-based PDFs, DOCX files or Markdown files to a [draft](../workflows/prepare-lesson.md). Replacing or removing a document leaves the videos and quizzes intact.

A document is read by the same people as a [note](#notes). Publishing keeps it private. Manual quiz entry works even when an attachment fails.

## Planned: later use of supporting material

The pilot only stores the material. Later, an admin could select sources for a quiz draft and check each referenced answer. A companion could cite only passages the member may read in the current lesson. It must exclude removed material, private author notes and answer keys. See the [document ingestion decision](../adr/0007-document-ingestion.md).
