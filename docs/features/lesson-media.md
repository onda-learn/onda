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

Each Video of a lesson plays from one source and can show captions. A slide can show an image. A draft can keep notes.

## Playback

A Video plays from one of two sources.

| Source | What happens | Limit |
| --- | --- | --- |
| HTTPS link | The video plays from its original host: YouTube, Vimeo, a direct MP4 link or on-demand HLS. | The host controls access and embedding. A restricted lesson cannot make an external URL private. Learners may see the URL. |
| Uploaded video | The file sits in [private storage](../adr/0003-file-storage.md). Onda plays it from a signed link. | Onda plays the original file without transcoding. |

## Uploaded video

**Built.** Only a member who can open the lesson gets a link. A file that Onda has not checked gets none. A deleted file gets none.

- Onda signs a new link each time a learner opens the video. A learner who comes back later plays without an error.
- The link expires after one hour.
- When playback fails because the link expired, Onda asks for a new link once. The video continues from where it stopped.
- If the second attempt also fails, the learner sees the usual error notice. The learner can try again.
- Anyone holding a signed link can use it until it expires.
- Onda never shows a storage path or key.
- An operator adds the file in Supabase Studio. See [add a private video](../workflows/prepare-lesson.md#add-a-private-video-in-studio).

## Transcript

A Video can have a transcript. It holds what is said, in time-marked passages, in the lesson's language.

- The transcript belongs to the lesson. It is locked with the lesson when the lesson is shared or published.
- A member who can open the lesson can be shown its transcript.
- The transcript is the Video's captions in the lesson's language.
- [Mây](companion.md) reads it to explain the passage a learner is watching.
- Onda creates no transcript itself. It does not transcribe audio. It does not fetch captions from a video host.
- A Video without a transcript plays as usual.

## Captions

**Built** for the learner. Captions show what the video is saying, in time with the playback. They sit below the player and cover no part of the video.

| Rule | Behavior |
| --- | --- |
| Languages | A Video with a transcript has captions in the lesson's language. It can also have captions in other languages. Each language is there at most once. |
| Control | The learner chooses Off or one of the Video's languages. Each language shows by its own name. A Video with no captions shows no control. |
| First choice | Captions start on, so that a learner without sound can follow at once. Onda takes the learner's interface language, or else the lesson's language. When the Video has neither, captions start off. |
| Regional variant | A variant, such as British English, counts as its language when the exact one is missing. |
| Memory | Onda remembers the choice on that device. A Video without the chosen language uses the first choice. The remembered choice stays. |
| Timing | A passage shows from its start until the next passage starts. The last one stays one second for every 15 characters, for at least 3 and at most 15 seconds. |
| Space | Captions keep a fixed space of four lines, so nothing below them moves. The learner can scroll a longer passage. |
| Access | A member who can open the lesson can read its captions in every language. Only the author reads the captions of a draft. |
| Players | Captions work for YouTube, Vimeo, MP4 and HLS. They show nothing for a player that reports no playback time. |
| Full screen | A video in full screen shows no Onda captions. |
| Host captions | A host's own captions are separate. The host's player controls them. |
| Screen reader | A screen reader can read the captions. It does not announce each new one over the sound of the video. |

- Captions in every language are locked with the lesson, because a lesson that learners can open never changes.
- A shared or [published](lesson-publication.md) lesson takes no new or corrected language.
- Onda translates no captions. The sample lessons bring theirs.
- No screen adds a caption language.

## Slide images

**Built.** A slide can show one image. The image's text description is its alternative text.

### Who sees an image

- A member who can open the lesson sees the image. A member who cannot open the lesson gets no link.
- Onda signs each image link. The link expires.

### Adding an image

- An author adds an image to a slide of their draft. They upload a file, or ask Mây to generate one.
- The draft screen and the preview show the image.
- The author can remove the image of a slide. The slide stays.
- Mây generates an image only when the author asks, for one slide at a time.
- When the organization has configured no image model, Onda offers upload only. Mây says so.
- The author's request and the slide text go to the configured image model. A member's name and Mây's memory never do.

### Image limits

| Subject | Limit |
| --- | --- |
| File | PNG, JPEG or WebP, at most 5 MB. Onda checks the type by the [file](../data-models/public/files.md)'s bytes. It refuses any other file with a short notice. |
| Slide | A slide can name only a file that Onda has checked. A slide that names any other file is refused. |
| Description | Every image has one, of 1 to 200 characters. Mây writes one for an image it generates. The author can change it. |
| Images a day | An author adds at most 20, uploaded and generated together. Past that, Onda says so. |

## Notes

**Built.** A note keeps source text with a lesson, such as a passage or a procedure the author pasted. A note is no learner step.

- The author adds a note by [asking Mây](lesson-preparation.md) to keep the text. Mây saves it unchanged.
- Mây removes a note only when the author asks.
- A draft holds at most 3 notes of 6000 characters each.
- The draft screen shows the notes. No form changes them.
- The author reads their notes in every status.
- An admin reads them once the lesson is shared or published.
- No learner reads a note. Publishing keeps notes private.
- Mây reads the notes when it prepares the same draft in a later conversation.

## Planned: choosing a video

An admin chooses what learners watch for each Video. The admin can also keep documents and notes with the whole lesson.

| Input | What happens |
| --- | --- |
| HTTPS link | Onda identifies the source. It previews playback from the original host. |
| Uploaded video | The device uploads directly to [private storage](../adr/0003-file-storage.md). The admin sees progress and can resume an interrupted upload. |

- The limits of each source are under [Playback](#playback). The rules for signed links are under [Uploaded video](#uploaded-video).
- Use a private upload for a confidential recording.
- The link field rejects embed code and unsupported sources.
- A failed preview leaves the draft available for correction.
- The pilot shortlist includes YouTube, Vimeo, direct MP4 links and on-demand HLS. Each still needs a playback and quiz transition check on pilot phones.
- Live broadcasts are outside the pilot.

## Planned: adding a transcript

An admin can add a transcript to each Video. The admin pastes it or uploads a caption file.

- Onda accepts three forms: WebVTT, SRT, and the transcript as copied from the video's page on YouTube or Vimeo.
- Onda turns a pasted text or an uploaded file into the same list of passages. Each passage has its start time.
- Onda does not keep the file.
- The admin can correct any passage or its time while the lesson is a draft.

## Planned: supporting material

An author can attach several documents to a [draft](../workflows/prepare-lesson.md). Each is a text-based PDF, a DOCX file or a Markdown file.

- Replacing or removing a document leaves the videos and quizzes intact.
- A document is read by the same people as a [note](#notes). Publishing keeps it private.
- Manual quiz entry works even when an attachment fails.

## Planned: later use of supporting material

The pilot only stores the material. See the [document ingestion decision](../adr/0007-document-ingestion.md).

- Later, an admin could select sources for a quiz draft and check each referenced answer.
- A companion could cite only passages the member may read in the current lesson.
- It must exclude removed material, private author notes and answer keys.
