---
title: "ADR-0039: Ship the starter course in the image, and one command that loads it"
type: adr
id: ADR-0039
template: decision-record
version: 1.0.0
status: accepted
deciders: [Lưu Trọng Hiếu]
created: 2026-12-23
updated: 2026-12-23
related: [README.md, 0005-language-and-time.md, 0019-studio-authoring.md, 0030-settings-in-environment.md, 0037-one-image-and-database-command.md, ../features/installation-and-upgrades.md, ../operator-guide/install-onda.md]
tags: [deployment, content, installation]
---

# ADR-0039: Ship the starter course in the image, and one command that loads it

## Status

**Accepted** by Lưu Trọng Hiếu on 2026-12-23.

It settles one point that [ADR-0019](0019-studio-authoring.md) left open: the format of a lesson file.

## Context

A new installation holds no lesson. Its members open an empty app.

- Onda has a course about Onda itself, in English and in Vietnamese. Each has three lectures and eleven lessons.
- The sample loader lives outside the image and creates accounts with a known password. An installation cannot run it.
- A published lesson names the member who published it. Migrations run before any member exists.
- The web app never runs a database command ([ADR-0037](0037-one-image-and-database-command.md)).
- Onda has no screen that builds a course.

## Decision drivers

1. An operator must get the course with the image, and fetch nothing else.
2. An organization must choose its language, or both.
3. Loading a course must use the same rules as publishing a lesson.

## Options considered

| Option | Advantages | Disadvantages |
| --- | --- | --- |
| **Content files in the image, and a command that loads them** | Same shape as the database command. No new screen. The operator chooses when. | One more step to run |
| Insert the course in a migration | No step to forget | No member exists to publish it. A released migration can never be corrected. Every installation gets it. |
| Load it when the web app starts | No step to forget | The web app would write content on its own. Two containers race. |
| A button for the admin | No terminal | Needs a course screen that is not built |

## Decision

We will keep the starter course as files in the image and give the image a command that loads it.

### Content

1. A course is one `course.json`: title, description, theme, and its lectures in order. A lecture lists its lessons by key.
2. A lesson is one folder: `lesson.json` with the title, goal, language, activities and flashcards, and the timed text files it names. The transcript is in the lesson's language. Each caption file adds one other language.
3. The files hold text and links only. A video is a link to its host. The image holds no video.
4. Each language is a course of its own, with its own lessons ([ADR-0005](0005-language-and-time.md)).

### Command

5. Only the operator runs the command. The web app never does.
6. It takes the languages to load. With none, it takes the installation's default language ([ADR-0030](0030-settings-in-environment.md)).
7. It publishes as the admin who has been a member longest. With no admin it writes nothing.
8. It checks every lesson of every requested language against the publication rules before it writes.
9. It builds and checks a lesson with the code that loads the sample lessons. There is one loader.
10. It skips a course whose title the installation already holds. A second run changes nothing.
11. It writes the course as a draft and publishes it last. When a load fails, it removes what that load wrote and says so.

## Consequences

### Easier

- A new installation can have a first course before its first member signs in.
- A lesson file is a format that other content can use.

### Harder

- The course's text ships with a release. A correction needs a new release.
- A newer release does not change a course that is already loaded. The lessons are locked once published.
- The videos play only where the learner's network reaches the video host.
- The command and the web app share no transaction. A run that is killed can leave a draft course to remove by hand.

## Confirmation

- A test checks every starter lesson, in both languages, against the publication rules.
- A test checks that each course holds three lectures of four, three and four lessons, in order.
- A test runs the command with no admin. It writes nothing.
- A test loads one language, runs again, then loads the other. The second run adds no row.
- A test makes a load fail midway. Its rows are removed.

## Links

- [ADR-0019: studio authoring](0019-studio-authoring.md)
- [ADR-0037: one image and its database command](0037-one-image-and-database-command.md)
- [Installation and upgrades](../features/installation-and-upgrades.md)
