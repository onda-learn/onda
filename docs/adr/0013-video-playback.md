---
title: "ADR-0013: Play video through one component and a source allow-list"
type: adr
id: ADR-0013
template: decision-record
version: 1.4.0
status: accepted
deciders: [Lưu Trọng Hiếu]
created: 2026-12-21
updated: 2026-12-31
related: [README.md, 0003-file-storage.md, ../features/lesson-media.md, ../features/learning-progress.md, ../workflows/take-lesson.md, 0038-video-captions.md]
tags: [video, playback, security, csp]
---

# ADR-0013: Play video through one component and a source allow-list

## Status

**Accepted** by Lưu Trọng Hiếu on 2026-12-21.

[ADR-0038](0038-video-captions.md) extends decision 4: the component also reports the playback time. The video's length comes with it.

## Context

The [media rules](../features/lesson-media.md) accept an HTTPS link or an uploaded file for each Video. The pilot shortlist is YouTube, Vimeo, direct MP4 links and on-demand HLS.

- The author preview and the learner player must accept the same sources.
- A quiz opens when the preceding video ends. Each provider's own player reports that event.
- An embedded player loads frames and scripts from another host.
- Onda is also sold under commercial licenses, so a GPL or AGPL player cannot ship.

## Decision drivers

1. A source that passes the preview must play for the learner.
2. The lesson must continue when a player reports no end event.
3. The server must not fetch a URL that an admin pasted.

## Options considered

| Option | Advantages | Disadvantages |
| --- | --- | --- |
| **react-player behind one Onda component** | One library covers the four sources. MIT license. | Version 3 is a rewrite. Each provider reports events its own way. |
| A separate player per provider | Full control of each provider | Four integrations to write and test |
| Native `<video>` only | No dependency | No YouTube or Vimeo |
| Server-side check of each URL | Detects a dead link early | The server requests arbitrary hosts |

## Decision

We will play every video through one component, and one server function will decide which sources are allowed.

1. A Video activity holds either an external HTTPS URL or one uploaded file.
2. One server function classifies a URL: YouTube, Vimeo, direct MP4 or on-demand HLS. It rejects every other input.
3. The server never fetches the URL.
4. One client component plays every source, in the preview and in lessons. It wraps react-player and reports `ready`, `ended` and `error` only. `ready` ends the loading state.
5. No other code imports the player library.
6. The browser reports when a video [counts as complete](../features/learning-progress.md#when-an-activity-counts-as-complete). The server records it as progress, never as a score.
7. The manual quiz action stays visible on every video. No flow depends on `ended` alone.
8. The Content Security Policy lists the frame hosts of the allow-list. A new provider changes the classifier and the policy together.
9. An uploaded file plays from a signed URL, as [ADR-0003](0003-file-storage.md) requires. The player requests a new URL after a playback error.

## Consequences

### Easier

- A new provider is one classifier entry, one policy entry and one phone test.
- A change of player library touches one component.

### Harder

- A learner can mark a video as finished without watching it. Onda accepts this, because a video carries no score.
- A link can die after publication. The learner sees the playback error state.
- The frame hosts for YouTube and Vimeo come from the player's source code. A player upgrade can change them.

### Not decided

- Which sources pass the playback and transition test on pilot phones.
- DASH, Mux and Wistia.

## Confirmation

- A unit test classifies one accepted URL per source, plus embed code and an unsupported host.
- A browser test ends a video and finds the first quiz question.
- A manual pass on pilot phones plays each source to its end.
- A lint rule rejects a react-player import outside the video component.

## Links

- [react-player](https://github.com/cookpete/react-player)
- [Take or resume a lesson](../workflows/take-lesson.md)
