---
title: Work in Onda through an agent technical design
template: arch-epic
label: "Epic Technical Design"
version: 0.1.0
status: draft
created: 2026-12-26
updated: 2026-12-26
sources:
  - ../epic-work-through-agent.md
  - ../../../arch-spine-onda-for-agents/arch-spine-onda-for-agents.md
  - ../../../arch-spine-onda-for-agents/spike-member-token.md
  - ../../../../../docs/adr/0049-public-api-for-member-agents.md
  - ../../../../../docs/adr/0003-file-storage.md
---

# Work in Onda through an agent technical design

This page designs [E14](../epic-work-through-agent.md) against the code at version 0.12.0. The [spine](../../../arch-spine-onda-for-agents/arch-spine-onda-for-agents.md) binds it, and the decision numbers continue from there.

## Table of Contents

[Context and inherited spine](#context-and-inherited-spine) · [Codebase grounding](#codebase-grounding) · [Story seam contracts](#story-seam-contracts) · [Data schema and migrations](#data-schema-and-migrations) · [Component and state flows](#component-and-state-flows) · [Invariants and decisions](#invariants-and-decisions) · [Stack](#stack) · [Spine impact and deferred](#spine-impact-and-deferred)

## Context and inherited spine

- **Capabilities:** agent access (CAP-15), lessons by agent (CAP-16), courses by agent (CAP-17).
- **Goals:** course by agent (OKR-8) and no hand edits (OKR-9).
- **Invariants:** INV-11 to INV-16.
- **Binding decisions:** route handlers over service functions (AD-14), the Bearer client (AD-15), the pairing code (AD-16), additive change (AD-17), one repository (AD-18), signed links (AD-19).

## Codebase grounding

| What exists | What this epic does with it |
| --- | --- |
| `server/result.ts`: the result shape and nine error codes | Reused. A refusal gains an optional list of issues. |
| `server/auth/verified-session.ts`, `active-member.ts` | Reused for the token. Neither reads a cookie. |
| `server/privileged/` holds the only service client | The pairing and the file steps go there. |
| `save_lesson_draft()` keeps one Slides, one Quiz and no Video | Kept for the draft form and for Mây. The API needs several activities, so it gets its own function. |
| "Mây is writing" is checked on the screen only | The new save function checks it in the database. |
| `parseTranscript()` and `classifyVideoUrl()` | Reused. They accept the forms and the links of the feature page. |
| `server/privileged/slide-images.ts`: request, send, confirm | Kept. A picture through the API follows the same three steps. |
| Course functions for status and audience exist, with no caller | Called through new service functions. |
| Direct writes for a course's title, theme, illustration, quiz and mark | Row access rules already allow them to the right person. |
| No write for an uploaded cover, for arranging, and no member search | New functions. |
| `lesson-videos` has no size limit of its own | Story 3 sets 500 MB and MP4 on the bucket. A signed link carries no limit. |
| A member writes `lesson_activities.file_id` and slide pictures directly | The database checks the file at each write (AD-24). |

## Story seam contracts

### Every operation

- Success is `200` with `{ "success": true, "data": … }`.
- A refusal is `{ "success": false, "error": "<code>", "issues": [{ "field", "message", "rule" }] }`. `issues` is optional. `rule` is there only for a publication rule.
- A body is JSON of at most 4 MB.
- A list takes `cursor`, and `search` where its row names it. It returns `{ "items": […], "next": "<cursor>" | null }` with at most 100 items.
- Every path below starts with `/api/v1`.

### Connect (story 1)

| Operation | Input | Result |
| --- | --- | --- |
| `POST /pairings` | `{}` and no token | `{ code, secret, expiresAt, path, pollSeconds }` |
| `POST /pairings/collect` | `{ secret }` and no token | `{ status: "waiting" }`, `{ status: "declined" }` or `{ status: "connected", session }` |
| `GET /session` | — | `{ member: { id, name, role }, version }` |
| `POST /session/renew` | `{ refreshToken }` and no token | `{ session }` |
| `POST /session/end` | `{}` | `{}` |

- `session` is `{ accessToken, refreshToken, expiresAt, endsAt }`.
- `role` is `admin` or `member`.
- `path` is `/pair`, the page where the member enters the code.
- An unknown, used or expired secret gets `not_found`. A full limit gets `daily_limit` for one address and `unavailable` for the installation.

### Lessons (story 2)

| Operation | Input | Result |
| --- | --- | --- |
| `POST /lessons` | `{ id, language? }` | The lesson |
| `GET /lessons` | `search?`, `cursor?` | Items of `{ id, title, status, note }` |
| `GET /lessons/{id}` | — | The lesson |
| `PUT /lessons/{id}` | `{ version, … }` | `{ version, unmet }` |
| `POST /lessons/{id}/share` | `{}` | `{ status, path }` |
| `DELETE /lessons/{id}` | — | `{}` |

`status` is `draft`, `waiting`, `declined` or `published`, the four states of My lessons.

The lesson:

```json
{
  "id": "uuid", "version": 3, "status": "draft", "note": null, "path": "/lessons/uuid",
  "title": "Ask open questions", "goal": "…", "language": "en",
  "activities": [
    { "id": "uuid", "kind": "video", "title": null, "description": null,
      "source": { "link": "https://youtu.be/…" },
      "transcript": [{ "start": 0, "text": "…" }],
      "captions": [{ "language": "vi", "text": [{ "start": 0, "text": "…" }] }] },
    { "id": "uuid", "kind": "slides", "title": null, "description": null,
      "slides": [{ "id": "uuid", "layout": "points", "title": "…", "points": ["…"], "image": { "fileId": "uuid", "alt": "…" } }] },
    { "id": "uuid", "kind": "quiz", "title": null, "description": null, "questionsShown": 1,
      "questions": [{ "id": "uuid", "prompt": "…", "choices": [{ "id": "uuid", "text": "…", "explanation": "…", "correct": true }] }] }
  ],
  "flashcards": [{ "front": "…", "back": "…" }],
  "notes": [{ "id": "uuid", "text": "…" }],
  "unmet": [{ "rule": "lesson_goal", "field": "goal" }]
}
```

A save takes `version` and any of `title`, `goal`, `language`, `activities`, `flashcards` and `notes`.

- An absent field keeps its value. A present list replaces the whole list, in order.
- An item with the `id` that Onda returned keeps that id. An item without one is new.
- In an item with an `id`, an absent field also keeps its value. `null` or `[]` clears it.
- A draft takes several Videos, one Slides and one Quiz (AD-23).
- `source` is `{ "link" }` or `{ "file" }`, or `null` while the Video has none.
- `transcript` and the `text` of a caption take the text of a caption file, or the passages that a read returns.

### Files (stories 2, 3 and 4)

| Operation | Input | Result | Story |
| --- | --- | --- | --- |
| `POST /files` | `{ purpose, filename, mediaType, sizeBytes }` | `{ id, upload }` | 2 |
| `POST /files/{id}/verify` | `{}` | `{ id }` | 2 |
| `POST /files/{id}/link` | `{}` | `{ id, upload }` | 3 |

- `purpose` is `slide_image` in story 2, `video` from story 3 and `course_cover` from story 4.
- `upload` is `{ url, headers, metadata, chunkBytes }`. The tool sends it back unchanged and does not read it.

### Courses (story 4)

| Operation | Input | Result |
| --- | --- | --- |
| `POST /courses` | `{ id, title, description?, theme? }` | The course |
| `GET /courses` | `search?`, `cursor?` | Items of `{ id, title, status, audience, owned }` |
| `GET /courses/{id}` | — | The course |
| `PATCH /courses/{id}` | `title?`, `description?`, `theme?`, `cover?`, `quiz?` | The course |
| `PUT /courses/{id}/arrangement` | `{ lectures: [{ id?, title, lessons: [lessonId] }] }` | The course |
| `POST /courses/{id}/publish`, `…/unpublish` | `{}` | The course |
| `DELETE /courses/{id}` | — | `{}` |
| `GET /lessons/placeable` | `search?`, `cursor?` | Items of `{ id, title, status }` |

- `cover` is `{ "illustration": "palm" }`, `{ "file": "uuid" }` or `null`.
- The course is `{ id, path, title, description, theme, cover, quiz, status, audience, owned, featured, lectures: [{ id, title, lessons: [{ id, title, status }] }], opening, disabledNote }`.
- `opening` is `null` or `{ state: "waiting" | "declined", note }`. Only the owner and an admin get `opening` and `disabledNote`.

### Members and opening (story 5)

| Operation | Input | Result |
| --- | --- | --- |
| `POST /courses/{id}/candidates` | `{ search }`, 2 characters or more. In the body, because a log keeps an address and the search can be an email. | At most 20 of `{ id, name, email, added }`, with the email masked |
| `GET /courses/{id}/members` | `cursor?` | Items of `{ id, name }` |
| `PUT /courses/{id}/members/{memberId}` | — | `{}` |
| `DELETE /courses/{id}/members/{memberId}` | — | `{}` |
| `POST /courses/{id}/opening` | `{}` | The course. A request that already waits keeps its place. |

### Admin tasks (story 6)

| Operation | Input | Result |
| --- | --- | --- |
| `GET /openings` | `cursor?` | Items of `{ courseId, title, owner, requestedAt }`, the oldest first |
| `POST /courses/{id}/opening/approve` | `{}` | The course |
| `POST /courses/{id}/opening/decline` | `{ note }` | The course |
| `POST /courses/{id}/feature`, `…/unfeature`, `…/enable` | `{}` | The course |
| `POST /courses/{id}/disable` | `{ note }` | The course |

### The tool

`onda <noun> <verb>` calls one operation. `--at <address>` names the installation. With one stored installation, the tool uses that one.

| Command | Does |
| --- | --- |
| `onda commands [<noun>]` | Prints every command with its arguments, an example of its input and its lowest version |
| `onda connect start <address>` | Starts a pairing, prints the code and returns at once |
| `onda connect finish` | Waits up to 90 seconds for the answer. An agent runs it again while the status is `waiting`. |
| `onda session show`, `onda session end` | Names the member, signs the tool out |
| `onda skill install [--dir <folder>]` | Puts the skill where agents look for it |
| `onda file send <path> --for <purpose>` | Sends a file and has it verified |

- A command that takes a body reads it from `--input <file>`, or from standard input with `--input -`.
- In that JSON, `{ "$file": "intro.srt" }` stands for the text of a file. The path starts at the folder of the input file.

## Data schema and migrations

One new table, `public.agent_pairings`. Story 1 writes its data-model page before its migration.

| Field | Type | Holds |
| --- | --- | --- |
| `id` | `uuid` | Primary key |
| `code` | `text` | Eight letters, unique |
| `secret_hash` | `text` | SHA-256 of the tool's secret, unique |
| `status` | `text` | `waiting`, `confirmed`, `declined`, `used` |
| `member_id` | `uuid` | The member who confirmed or declined. Null while waiting. |
| `wrong_entries` | `jsonb` | How many wrong codes each member entered while this code waited |
| `address_hash` | `text` | SHA-256 of the address that asked |
| `expires_at` | `timestamptz` | Ten minutes after creation |
| `created_at`, `updated_at` | `timestamptz` | Audit fields |

- Row access is on, with no policy. Only the server reads or writes the table.
- A row leaves for good one hour after its creation, when the next pairing starts. It has no business meaning after that, so it has no history table.

| Function | Runs as | Story | Does |
| --- | --- | --- | --- |
| `start_agent_pairing()` | Server | 1 | Applies both limits, removes old rows, stores the pairing |
| `answer_agent_pairing()` | Server | 1 | Checks, confirms or declines a code for a member, and counts a wrong one |
| `claim_agent_pairing()` | Server | 1 | Marks a confirmed pairing used and returns its member, once |
| `set_agent_session_end()` | Server, as the owner of the function | 1 | Sets the end of one session. A renewal moves only an end that exists. |
| `save_lesson_document()` | The member | 2 | Replaces the named parts of a draft in one write |
| `arrange_course()` | The member | 4 | Replaces the lectures and their lessons in one write |
| `set_course_cover()` | The member, as the owner of the function | 4 | Sets an illustration, a verified cover that the owner uploaded, or no cover, and clears the other column |
| `course_candidates()`, `course_member_names()` | The member, as the owner of the function | 5 | Read names for the course's owner only |

- Each of stories 1, 2, 4 and 5 that changes the schema adds one migration.
- Every migration only adds. The version before it keeps working on the new schema.

## Component and state flows

### Pairing

```mermaid
sequenceDiagram
    Agent->>Tool: connect start
    Tool->>API: POST /pairings
    API-->>Tool: code, secret
    Tool-->>Agent: code and page
    Agent-->>Member: Enter this code
    Member->>Page: Enter the code
    Page-->>Member: An outside tool will act as you
    Member->>Page: Confirm
    Agent->>Tool: connect finish
    loop every 3 seconds, up to 90 seconds
        Tool->>API: POST /pairings/collect
    end
    API->>SignIn: Create a link and verify it
    API-->>Tool: session, once
```

```mermaid
stateDiagram-v2
    [*] --> waiting
    waiting --> confirmed: member confirms
    waiting --> declined: member declines
    confirmed --> used: tool collects
    waiting --> [*]: 10 minutes
    confirmed --> [*]: 10 minutes
```

The server marks the pairing used before it creates the session. When the sign-in service then fails, the member connects again. No path returns a session twice.

### Video upload

1. The tool asks for a file and keeps the answer in `uploads.json`, beside its stored sign-ins. The key is the installation, the path, the size and the time of last change.
2. It opens the upload at the signed link, keeps the upload's address, and sends chunks of 6 MB.
3. After a stop, the same command finds the entry and asks storage how much it holds. It sends the rest.
4. When storage refuses the signature, the tool asks the API for a new link to the same file.
5. When storage no longer knows the upload, the tool asks for a new link too and starts it again with that file. A `conflict` says that the whole file has arrived, and the tool goes to step 6.
6. The API verifies the file and the tool removes the entry.

A run on the local stack on 2026-12-26 sent a 13 MB file this way in three chunks. Storage reported the right offset after the first chunk. It refused a chunk without the signature and a chunk at a wrong offset.

## Invariants and decisions

### AD-20 — A code counts the wrong entries of each member

- **Binds:** 14.1
- **Prevents:** One member blocking another. A new code that is refused because of an old mistake.
- **Rule:** A code has eight letters from `BCFGHJKLMNPQRSTVXZ`, shown as `XXXX-XXXX`. Onda ignores case, spaces and the hyphen.
- **Rule:** A wrong entry adds one for that member on every waiting pairing.
- **Rule:** Onda refuses a code to a member who has five wrong entries on its pairing.
- **Rule:** Every refusal of a code reads the same.
- **Rule:** A repeated confirmation by the same member succeeds, and that member can still decline until the tool collects.
- **Why:** A wrong code names no pairing. A pairing that starts later starts at zero, so connecting again works, as the workflow says. A Vietnamese keyboard changes `W` and a double `D`, so no code holds them.

### AD-21 — Two limits on starting a pairing

- **Binds:** 14.1
- **Rule:** One address starts at most 20 pairings an hour. One installation starts at most 200 an hour.
- **Rule:** The address is the last entry of `X-Forwarded-For`. Without one, all callers share a count.
- **Rule:** The installation page requires a proxy that writes the caller's address as the last entry.
- **Why:** Behind such a proxy a caller cannot choose the last entry. The second limit holds when a proxy hides the addresses.

### AD-22 — A refresh through the API is for tool sessions only

- **Binds:** 14.1
- **Rule:** A session that the server created for a pairing has an end. The renewal moves that end to 30 days ahead.
- **Rule:** The renewal refuses a session without an end as `unauthenticated`.
- **Rule:** The renewal checks that the member is active before it returns tokens.
- **Why:** A browser session has no end. The API must not give it one.

### AD-23 — A lesson is saved as one document

- **Binds:** 14.2, 14.3
- **Prevents:** Ten small calls for one lesson. A lesson half written after a failure.
- **Rule:** One call saves any parts of a draft, in one transaction, under one version.
- **Rule:** A save refuses a second Slides or a second Quiz. The draft form and Mây edit one of each, and the author must be able to change every part there. One that an older draft already holds stays.
- **Rule:** The function refuses while a run of the author's agent for that lesson is `queued`, `running` or `waiting`.
- **Rule:** The save answers with the publication rules that the draft does not meet.
- **Rule:** A question that breaks a publication rule is refused at the save, with the name of that rule. `unmet` never names a rule of a question.
- **Rule:** A save without a language keeps the stored one. The interface language is the fallback at the creation only.
- **Why:** The agent learns what is missing without a second call. The stored shape of a question already needs one correct choice.

### AD-24 — One upload protocol for every file

- **Binds:** 14.2, 14.3, 14.4
- **Prevents:** A second uploader when video arrives.
- **Rule:** Every file goes to storage with the resumable protocol (TUS 1.0) and the signature of the signed link. The tool sends no key and no token to storage.
- **Rule:** The tool resumes a `video` only. A picture fits in one chunk.
- **Rule:** A cover is a PNG, JPEG or WebP picture of at most 5 MiB. A member starts at most 20 cover uploads a day.
- **Rule:** A member uses only a file that they sent and that Onda verified. A lesson keeps a file that it already holds.
- **Rule:** The database checks this at each write of a member, because a member's token also reaches the database without the API.

### AD-25 — What Onda checks on a video

- **Binds:** 14.3
- **Rule:** A video is an MP4 file of at most 500 MB. A member starts at most 20 a day.
- **Rule:** The bucket takes MP4 files of at most 500 MB. Onda removes a file that fails its check.
- **Rule:** To verify it, the server compares the stored size with the declared size, and reads the first bytes only.
- **Why:** Phones play MP4 without conversion. The server must not hold a whole video in memory. The storage service can have a lower limit of its own, and the tool then says so.

### AD-26 — The tool is compiled JavaScript in one package file

- **Binds:** 14.1
- **Prevents:** A build for each system, and a signature from Apple.
- **Rule:** The source is TypeScript. `tsc` compiles it, and `npm pack` makes one file with the skill inside. It has no dependency.
- **Rule:** The release workflow adds the file to the GitHub release of `onda-learn/onda`, once with the version in its name and once as `onda-cli.tgz`.
- **Rule:** On a Mac: `brew install onda-learn/tap/onda`. The formula runs the file with Homebrew's Node.js. The release workflow writes the formula to `onda-learn/homebrew-tap` with the secret `HOMEBREW_TAP_TOKEN`. The maintainer sets that secret before the first release.
- **Rule:** On Windows, with Node.js 24 or later: `npm install -g https://github.com/onda-learn/onda/releases/latest/download/onda-cli.tgz`. The same command serves Linux.
- **Rule:** CI installs the packed file on Windows, and through the formula on macOS, and runs a command.
- **Why:** A formula and not a cask. Homebrew marks the files of a cask for Apple's check and does not mark those of a formula. On a Mac on 2026-12-26, none of 400 programs from formulae carried the mark, and files from casks did.
- **Why:** Node.js does not run TypeScript from a `node_modules` folder, so the package holds JavaScript.

### AD-27 — A member installs the skill with the skills installer or with the tool

- **Binds:** 14.1
- **Rule:** The skill is `skills/onda` in the repository. `npx skills add onda-learn/onda -g` installs it. The skills of its developers carry `metadata.internal: true`, so the command does not offer them.
- **Rule:** The tool's package holds a copy. `onda skill install` puts it in `~/.agents/skills/onda`, and in `~/.claude/skills/onda` when `~/.claude` exists. `--dir` names another folder.
- **Rule:** The skill says how to install the tool when it is missing, and names no other command than `onda commands`, connecting and signing out.
- **Why:** Many agents and the directory skills.sh know the skills installer. The copy serves a computer without `npx` and has the version of the tool.
- **Why:** The installer takes the skill of `main`, which can be newer than the tool. The skill reads each command from the installed tool, so it still fits.

### AD-28 — The version of the next release is on `main`

- **Binds:** 14.1
- **Rule:** Story 1 sets the version of the application and of the tool to 0.13.0. Every command of this epic names 0.13.0 as its lowest version.
- **Rule:** Nobody releases 0.13.0 before all six stories are on `main`.
- **Rule:** Story 1 also names 0.13.0 in `deploy/vercel-worker/Dockerfile`. The image exists once the tag is pushed, and an installation on Vercel deploys a released tag.
- **Rule:** The release check fails when the two versions differ.
- **Why:** The health check of a development build must answer with the version that serves the commands.

### AD-29 — An owner reads names, and only for their own course

- **Binds:** 14.5
- **Rule:** Search and the member list go through a course that the caller owns. An admin who is not its owner is refused.
- **Rule:** A part of a name finds a member. An email finds one only as the whole address.
- **Rule:** A search result holds the name and a masked email, such as `la…@example.com`. The member list holds the name.
- **Why:** Two members can share a name, and the masked email tells them apart. Any member can own a course, so a search must not hand out the addresses of the organization.

### AD-30 — A refusal on a course says as much as its reader may know

- **Binds:** 14.4, 14.5, 14.6
- **Rule:** A course that the member cannot read is `not_found`. An owner's task on a readable course of someone else is `forbidden`. An admin's task by another member is `not_admin`.
- **Rule:** A task that the course's status does not allow is `conflict`, with an issue that says what to do first.

## Stack

Nothing new enters the application or the tool. TypeScript 5.9 is already a development dependency and compiles the tool.

## Spine impact and deferred

- **Contract index:** the three rows of E14 point to [Story seam contracts](#story-seam-contracts).
- **AD-15 and AD-3:** no change. The file steps are the steps that slide pictures already have, for two more purposes.
- **Deferred row on the starter folder:** the tool does not read that folder. `$file` covers its caption files.

Deferred to each story: file and function names inside the application, message texts, and the studio mock of `/pair`.
