---
title: Video and lesson sources
type: feature
status: draft
created: 2026-12-21
updated: 2026-12-30
description: "Which video sources a lesson can play, how captions work, which image a slide can show, and which notes and references a lesson keeps."
audience: [learner, admin]
shipped: true
related: [README.md, companion.md, agent-access.md, ../adr/0003-file-storage.md, ../workflows/prepare-lesson.md, ../adr/0007-document-ingestion.md, ../adr/0038-video-captions.md, ../adr/0051-lesson-references.md]
tags: [video, captions, documents, notes, references]
---

# Video and lesson sources

Each Video of a lesson plays from one source and can show captions. A slide can show an image. A draft can keep notes and references.

## Playback

A Video plays from one of two sources.

| Source | What happens | Limit |
| --- | --- | --- |
| HTTPS link | The video plays from its original host: YouTube, Vimeo, a direct MP4 link or on-demand HLS. | The host controls access and embedding. A restricted lesson cannot make an external URL private. Learners may see the URL. |
| Uploaded video | The file sits in [private storage](../adr/0003-file-storage.md). Onda plays it from a signed link. | Onda plays the original file without transcoding. |

An author adds a [video link](#adding-a-video-link) or [file](#sending-a-video-file), a transcript and captions through their own agent. Onda has no screen for it.

## Adding a video link

**Built** for an author who works through [their own agent](agent-access.md).

- The author names a link for each Video of their draft.
- Onda accepts the HTTPS links under [Playback](#playback). It refuses embed code and any other source.
- A Video can wait without a source while the lesson is a draft.
- Live broadcasts are not supported.

## Sending a video file

**Built** for an author who works through [their own agent](agent-access.md).

| Subject | Rule |
| --- | --- |
| File | MP4, at most 500 MB. An installation can have a lower limit. Onda then says so. |
| Files a day | A member sends at most 20. |
| Check | Onda checks the size and the start of the file. It refuses a file that is no MP4 and says why. |
| Use | A Video takes only a file that its author sent and Onda checked. |

- An upload that stops goes on from where it stopped when the agent sends the same file again. Onda keeps an unfinished upload for a day.
- Onda does not convert a video. A phone that cannot play the file shows that the video failed.
- Use a file, and not a link, for a confidential recording. The rules under [Uploaded video](#uploaded-video) then apply.

## Uploaded video

**Built.** Only a member who can open the lesson gets a link. A file that Onda has not checked gets none. A deleted file gets none.

- Onda signs a new link each time a learner opens the video. The link expires after one hour.
- When the link expires during playback, Onda gets a new one and the video continues from where it stopped.
- If the video still fails, Onda says so. The learner can try again.
- Anyone who holds a signed link can use it until it expires.
- Onda never shows a storage path or key.

## Transcript

A Video can have a transcript. It holds what is said, in time-marked passages, in the lesson's language.

- The transcript belongs to the lesson. After sharing, the author changes it in an [update](lesson-publication.md#updating-a-lesson).
- A member who can open the lesson can read its transcript.
- The transcript is the Video's captions in the lesson's language.
- [Mây](companion.md) reads it to explain the passage a learner is watching.
- Onda creates no transcript itself. It does not transcribe audio. It does not fetch captions from a video host.
- A Video without a transcript plays as usual.

## Adding a transcript and captions

**Built** for an author who works through [their own agent](agent-access.md).

- Onda accepts three forms: WebVTT, SRT, and the transcript as copied from the video's page on YouTube or Vimeo.
- Onda turns each form into the same list of passages. Each passage has its start time.
- Onda refuses a text without times and says why.
- Onda does not keep the file.
- Captions in another language take the same forms. Each language is there at most once.
- The transcript is the text in the lesson's own language. Onda refuses captions in that language.
- The author can correct any passage or its time while the lesson is a draft.

## Captions

**Built** for the learner. Captions show what the video says, in time with the playback.

| Rule | Behavior |
| --- | --- |
| Languages | A Video with a transcript has captions in the lesson's language. It can also have captions in other languages. Each language is there at most once. |
| Choice | The learner chooses Off or one of the Video's languages. |
| First choice | Captions start on, so that a learner without sound can follow at once. Onda takes the learner's interface language, or else the lesson's language. When the Video has neither, captions start off. |
| Regional variant | A variant, such as British English, counts as its language when the exact one is missing. |
| Memory | Onda remembers the choice on that device. A Video without the chosen language uses the first choice. The remembered choice stays. |
| Access | A member who can open the lesson can read its captions in every language. [Who can see a draft](lesson-publication.md#who-can-see-a-draft) decides who reads the captions of a draft. |
| Timing | A passage shows from its start until the next passage starts. The last one stays one second for every 15 characters, for at least 3 and at most 15 seconds. |
| Sources | Captions work for YouTube, Vimeo, MP4 and HLS. |
| Full screen | A video in full screen shows no Onda captions. |
| Host captions | A video host's own captions are separate. Onda does not control them. |

- A shared or published lesson takes a new or corrected language through an [update](lesson-publication.md#updating-a-lesson).
- Onda has no screen to add a caption language. An author adds one [through their agent](#adding-a-transcript-and-captions).
- Onda translates no captions. The sample lessons bring theirs.

## Slide images

**Built.** A slide can show one image. The image's text description is its alternative text.

### Who sees an image

- A member who can open the lesson sees the image. A member who cannot open the lesson gets no link.
- Onda signs each image link. The link expires.

### Adding an image

- An author adds an image to a slide of their draft. They upload a file, send one through [their own agent](agent-access.md), or ask Mây to generate one.
- The author can remove the image of a slide. The slide stays.
- Mây generates an image only when the author asks, for one slide at a time.
- When the organization has configured no image model, Onda offers upload only. Mây says so.
- The author's request and the slide text go to the configured image model. A member's name and Mây's memory never do.

### Image limits

| Subject | Limit |
| --- | --- |
| File | PNG, JPEG or WebP, at most 5 MB. Onda checks the type by the [file](../data-models/public/files.md)'s content. It refuses any other file and says so. |
| Slide | A slide takes only an image that Onda has checked. |
| Description | Every image has one, of 1 to 200 characters. Mây writes one for an image it generates. The author can change it. |
| Images a day | An author adds at most 20, uploaded, sent and generated together. Past that, Onda says so. |

## Notes

**Built.** A note keeps source text with a lesson, such as a passage or a procedure the author pasted. A note is no learner step.

- [Mây](lesson-preparation.md) saves a note when the author pastes source text or asks Mây to keep something. Mây saves the text unchanged.
- Mây then tells the author that the note is kept and who can read it.
- Mây removes a note only when the author asks.
- Notes have no order. Each note stands alone.
- A draft holds at most 3 notes of 6000 characters each.
- Only the author can add or remove notes, and only while the lesson is a draft.
- The author reads their notes in every status.
- An admin reads them once the lesson is shared or published.
- No other member reads a note. Publishing keeps notes private.
- Mây reads the notes when it prepares the same draft in a later conversation.

## References

**Built.** A reference gives [Mây](companion.md) background that the video and the slides leave out. The lesson's author adds it to a draft as typed text or as a file, on the draft's screen or through [their own agent](agent-access.md).

- A lesson holds at most 5 references. Each has a title of at most 120 characters and a text of at most 30,000 characters.
- A file is a text-based PDF, a DOCX file, a Markdown file or a plain text file, of at most 4 MB. Onda takes the text out of it and does not keep the file.
- The author can check and correct that text before saving. Pictures in the file are not part of it.
- Onda refuses a file without text, such as a scan, and says why.
- A reference follows its lesson. Mây uses it to answer any member who can open the lesson, and nobody else.
- Before the author saves a reference, Onda says that learners can get its content through Mây.
- A reference is no learner step. Learners get no list of references and no file to download.
- Source text that must stay private belongs in a [note](#notes). A note never becomes a reference by itself.
- Mây keeps an [unchecked answer](companion.md#what-mây-knows-about-a-lesson) to itself, also with references.
- A file that fails leaves the draft as it is.
- After sharing, the author changes references in an [update](lesson-publication.md#updating-a-lesson).

The [decision on lesson references](../adr/0051-lesson-references.md) holds the mechanism.

## Planned: choosing a video on a screen

The lesson's author chooses what learners watch for each Video, without an agent.

- The author can preview the video. A failed preview leaves the draft open for correction.
- The author can also upload a video file to [private storage](../adr/0003-file-storage.md), and resume an interrupted upload. The limits are those of [a file from an agent](#sending-a-video-file).
- The limits of each source are under [Playback](#playback). The rules for signed links are under [Uploaded video](#uploaded-video).
- Use a private upload for a confidential recording.
- The author can add a [transcript and captions](#adding-a-transcript-and-captions) there too.

## Planned: flashcard media

A [flashcard](daily-review.md#flashcards) can carry a picture, a sound or a video, beside its text.

- The lesson's author uploads the file while the lesson is a draft.
- The author can also ask Mây to make a picture, as for a slide.
- A picture follows the [image limits](#image-limits) of a slide.
- A member who can open the lesson can open the media. No other member can.
