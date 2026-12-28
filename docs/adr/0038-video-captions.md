---
title: "ADR-0038: Keep added caption languages in their own table and draw captions in Onda"
type: adr
id: ADR-0038
template: decision-record
version: 1.4.0
status: accepted
deciders: [Lưu Trọng Hiếu]
created: 2026-12-23
updated: 2026-12-28
related: [README.md, 0005-language-and-time.md, 0012-lesson-version-and-lock.md, 0013-video-playback.md, 0016-json-for-kind-content.md, 0035-member-drafts-and-shared-lessons.md, ../data-models/public/lesson-captions.md, ../data-models/public/lesson-activities.md, ../features/lesson-media.md]
tags: [video, captions, language, accessibility]
---

# ADR-0038: Keep added caption languages in their own table and draw captions in Onda

## Status

**Accepted** by Lưu Trọng Hiếu on 2026-12-23.

It extends decision 4 of [ADR-0013](0013-video-playback.md): the video component also reports the playback time.

## Context

A Video can show captions in several languages. The [caption rules](../features/lesson-media.md#captions) hold the product behavior.

- A Video already stores its transcript: ordered passages with a start time, in the lesson's language. The companion and the lesson search read it.
- The transcript is one column of the activity. The lesson form will write it.
- A lesson changes after it leaves `draft` only through an update ([ADR-0050](0050-lesson-updates.md)).
- YouTube and Vimeo play in a frame of another host. Onda cannot draw inside it or add its own caption file to it.

## Decision drivers

1. The text in the lesson's language must exist once.
2. A member reads a caption track exactly when they may open the lesson.
3. Captions work the same way for every video source.
4. The companion and the search keep reading what they read today.

## Options considered

### Where tracks live

| Option | Advantages | Disadvantages |
| --- | --- | --- |
| **Keep the transcript on the activity. Add a table for the other languages.** | No change to the companion, the search or the lesson form | A reader of captions joins two places. A rule must keep the lesson's language out of the table. |
| One table for every language, with the transcript as a view of one row | One shape for every track | The companion, the search, the seed and the lesson form all change. The writable column becomes a view. |
| A map from language to passages in the activity's JSON | No new table | One large value. No unique key and no size limit for each language. |

### Who draws captions

| Option | Advantages | Disadvantages |
| --- | --- | --- |
| **Onda, below the player, from the player's time** | One behavior for the four sources | Full-screen playback shows no Onda captions |
| `<track>` elements of the player | The browser draws captions, also in full screen | Works for MP4 and HLS only. YouTube and Vimeo ignore it. |
| Each host's own captions | No work in Onda | The host holds the text. Onda cannot supply a language. |

## Decision

We will store added languages in `lesson_captions` and draw every caption below the player.

### Storage

1. The caption track in the lesson's language is the activity's `transcript`. It is stored nowhere else.
2. `lesson_captions` holds one row for each other language of a Video, with passages in the transcript's shape and limits.
3. The database refuses a track in the lesson's language. It also refuses to change a lesson's language to that of one of its tracks.
4. A track is a part of the lesson. It has the read and write rules of the other parts, so it locks with the lesson. The database refuses a track outside a draft from every writer, the server included. The one exception is an applied [update](0050-lesson-updates.md).

### Reading and drawing

5. The server reads the tracks of the open Video through the member client. The service client takes no part.
6. The browser receives every track of that Video at once, so a change of language needs no request.
7. The video component reports the playback time from the player's media element. This is the element that the companion reads its position from.
8. Onda uses one place for captions, below the frame, for every source.
9. The learner's choice stays in the browser's local storage. The server stores none.

## Consequences

### Easier

- A new language is one row. No code names a language.
- A new video source needs only a playback time to have captions.

### Harder

- A new or corrected caption language on a shared or published lesson needs an update of the lesson ([ADR-0050](0050-lesson-updates.md)).
- Code that copies a lesson must copy its caption tracks.
- A video in full screen shows no Onda captions.
- The choice does not follow a learner to another device.
- A page with many long tracks sends more text to the browser.

## Confirmation

- An integration test reads and writes a track as each kind of caller, in a draft, a shared, a published and a deleted lesson.
- An integration test stores a track in the lesson's language and finds it refused, from the track and from the lesson.
- An integration test shares a lesson while a track is being written and finds the track refused.
- A unit test picks the passage for a time and the track for a choice.
- A browser test moves the playback time, switches the language and finds the matching text.
- A manual pass plays one video of each source and watches the captions follow it.

## Links

- [`lesson_captions`](../data-models/public/lesson-captions.md)
- [react-player: multiple sources and tracks](https://github.com/cookpete/react-player#multiple-sources-and-tracks)
