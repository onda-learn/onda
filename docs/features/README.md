---
title: "Features Index"
type: index
status: accepted
created: 2026-12-20
updated: 2026-12-23
related: [../README.md, ../workflows/README.md, ../adr/README.md]
tags: [index, features]
---

# Features

Each page explains one product area: what it does, and the rules behind it. The steps a person follows belong in [`workflows/`](../workflows/README.md).

## Pages

These pages describe the approved [v0.1 scope](../../_bmad-output/initiative-onda-v1/prd-onda-v1/prd-onda-v1.md#scope-and-non-goals). Practice and progress, My Ocean, and the learner part of Courses are built. The rest is planned. The pilot works without AI.

| Page | Covers | Status |
| --- | --- | --- |
| [Account access](account-access.md) | E08 · Operator, admin and member permissions | Built (sign-in, invitation, recovery), Planned |
| [Lessons and learning activities](lesson-activities.md) | E02, E11 · One goal and an ordered sequence of videos, slides and quizzes | Built (slides for learners), Planned |
| [Video and lesson sources](lesson-media.md) | E01, E02, E11 · Playback, captions, uploads, slide images and optional source material | Built (link and uploaded video playback, captions and slide images for learners), Planned |
| [Lesson publication](lesson-publication.md) | E03, E11 · Draft access, preview, sharing by link and review | Planned |
| [Courses](courses.md) | E05, E07 · Lessons arranged into lectures | Built (learner view, course map, course quiz), Planned |
| [Practice and progress](learning-progress.md) | E01 · Transitions, feedback, saved position and review | Built |
| [Daily review](daily-review.md) | E09 · A few questions and flashcards each day, scheduled for each learner | Built |
| [My Ocean and learning rewards](my-ocean.md) | E06 · Stars, streak, private reef and summary rewards | Built |
| [Home page](home-page.md) | E06 · The home page, the bottom bar and wide screens | Built |
| [Installation and upgrades](installation-and-upgrades.md) | E12 · What an installation is, what a release holds and what an upgrade keeps | Built |
| [Companion](companion.md) | E04, E10 · What Mây answers, where a learner meets it, privacy of conversations and sensitive topics | Built, Planned |
| [Companion memory](companion-memory.md) | E10 · What Mây remembers, its journal, and how a learner reads and removes both | Built |
| [Lesson preparation](lesson-preparation.md) | E11 · How a member prepares a draft lesson with Mây | Built |

Status is `Planned` or `Built`. A page may cover both. Put each planned part under a heading that starts with `Planned`.

## Writing a page

- Use one page per product area, such as `spaced-review.md`. Follow the [rules for every page](../README.md#rules-for-every-page).
- Open with one or two sentences: who uses the feature, and what for.
- Then state the rules under descriptive headings. Include limits, permissions and what happens in the edge cases.
- Give the reason when a rule comes from [research](../research/README.md), and link the finding. Mark an untested idea as untested.
- Leave out table fields, API shapes and technical rationale. Link to [`data-models/`](../data-models/README.md) and [`adr/`](../adr/README.md).
