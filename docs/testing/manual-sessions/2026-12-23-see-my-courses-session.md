---
title: "Session — E13 See my courses"
type: session-note
mode: verification
mission: "Verify the E13 claims (bar, Explore, audience, My courses, Lessons tab, admin steps in manage-course.md, Mây on Home) on the running app, then sweep the neighbourhood"
app: Onda web (next dev, port 3231)
date: 2026-12-23
environment: local dev, seed state fresh reset (HEAD de3b82e, branch docs/epic-course-audience); no model configured
accounts_used: [member@example.test (Lan Nguyen, learner), first-run@example.test (Binh Tran after first run, learner), admin@example.test (admin)]
timebox: 45 min driving + 10 min sweep
status: complete
---

# Session — E13 See my courses

Screenshots: `docs/testing/screenshots/SESSION-2026-12-23-see-my-courses/`. Scripts and raw logs stayed in the session scratchpad.

## Log

Seed ids: Lan `46a2c3a0…`, Binh (first-run account, finished first run through the UI) `3018778a…`; courses Asking better questions `2db76610…` (everyone, cover), Team onboarding `f23ca5ec…` (invited, Lan member), Retired catalogue `3a5122eb…` (unpublished).

### Database writes (authorized exception, local port 54322 only; all statements of `manage-course.md`)

| # | Statement | Result |
| --- | --- | --- |
| W1 | `insert into course_members` Binh → Team onboarding | INSERT 0 1 |
| W2 | `update course_members set is_deleted = true …` Binh | UPDATE 1 |
| W3 | Insert again for Binh (re-add after removal) | OK, new row. Matches `course-members.md` |
| W4 | Insert a duplicate while active | Refused: `course_members_once` |
| W5 | Soft-delete Binh again | UPDATE 1 |
| W6 | `update courses set status='unpublished'` Asking better questions | UPDATE 1 |
| W7 | `update courses set status='published'` same | UPDATE 1 |
| W8 | Soft-delete Lan's row, then insert it again (hide / return of "Welcome to the team") | UPDATE 1, INSERT 0 1 |
| W9 | `set status='draft'` on the published course and on Retired catalogue | Both refused: "cannot change from published/unpublished to draft" |
| W10 | `select gen_random_uuid()`; upload 550-byte PNG to bucket `course-covers` through the local Storage API (HTTP 200); `insert into files …`; `update courses set cover_file_id` on Team onboarding | OK; later removed that Storage object through the API |

Then `npm run db:reset`.

### Verdicts

| # | Claim | Verdict | Evidence |
| --- | --- | --- | --- |
| 1 | Bar: Home, Explore, Lessons, Review; no Me; greeting avatar/name → `/profile`; on Me, `/privacy` no item current; Mây right, line short. EN + VI, 390 + 1024 (left rail) | PASS | `nav a` list + `aria-current` per route in 4 combinations; `home-lan-en-390.png`, `home-lan-vi-390.png`, `home-lan-en-1024.png`, `me-lan-en-390.png`. `/ocean` marks Home current as documented |
| 2 | Explore as Lan: cards incl. Team onboarding, never Retired catalogue; states; search ignores accents, no-match line; card opens map | PASS | `askíng`, `questións` match; `zzz` → "No course matches."; cover `<img>` loads (signed URL 200); `explore-lan-nomatch.png`, `course-map-team-lan.png` |
| 3 | Other learner (Binh, not added): course and lesson absent from Explore, Lessons, Home; course URL not-found; lesson URL unavailable | PASS | `binh-_courses_id.png` ("This course is not available."), `binh-_lessons_id.png` ("This lesson is unavailable"); SELECT ids from `courses`, `lessons` |
| 4 | Home "my courses" | PASS | Lan: only Team onboarding (added). After one quiz activity of "Open and closed questions" (row in `activity_progress`): Asking better questions joined and came first. After finishing Team onboarding (slides + quiz, 3 progress rows): left the row, Explore shows "✓ Done" |
| 5 | Lessons tab | PASS | One flat A–Z list; search `phan hoi` finds "Phản hồi đồng nghiệp"; course names link to `/courses/<id>` and open the map; lessons in no course name none |
| 6a | Add Binh → Home + Explore at next load | PASS | `binh-added-_.png` |
| 6b | Remove → gone; progress remains | PASS | `binh-removed-_.png`; `select count(*) from activity_progress` = 1 after removal |
| 6c | Unpublish with Lan's progress | PASS | Course + its two lessons gone from Home/Explore/Lessons/links; stars 4, streak 1, reef 1 unchanged; review lists only "Welcome to the team"; `activity_progress` count 3 unchanged. My Ocean names no hidden lesson: shown with W8 (`6c2-lan-removed-lan-_ocean.png`: "New from a lesson.") |
| 6d | Publish again | PASS | Text of all screens identical to before (`6d-republished-lan-_.png`); review offers the lesson again |
| 6e | Back to `draft` refused | PASS | W9 |
| 6f | Cover per guide | PASS | `cover-set-explore.png`; natural width 320 px matches the upload. The guide worked as written |
| 7 | Mây on Home, no model configured | PASS (no-model case only) | `.env.local` holds no model settings. Home shows Mây's picture and line, not a link or button; `/may` is 404. Model-configured case: UNVERIFIED (`.env.ai.local` off limits) |

Sweep: 320 px (Home, Explore, Lessons, course map, Me): no horizontal overflow, nothing clipped. Keyboard: Explore order is search, cards, bar; Lessons order is search, each lesson and course link, bar; every stop shows a focus ring; Enter opens the course. Back/forward return correctly. Reload resets the search box (fine). Signed out: `/explore`, `/lessons`, course and lesson links redirect to `/sign-in`. No console error and no 4xx/5xx in any run. No raw i18n key and no untranslated UI string in VI (only lesson and course titles are content).

## Findings

No FAIL, no PARTIAL, no UNVERIFIED except the model case of claim 7.

## Observations for human review

1. **State mismatch Home vs Explore.** After one finished activity (course "started"), Home shows "0 of 2 stops done", Explore still shows "2 stops". Intent: Explore says "count of stops before a start". Which should win? (`6d-republished-lan-_.png`, `explore-lan-en-390.png`.)
2. **Plural.** "0 of 1 stops done" (EN) on Home and the course map.
3. **Vietnamese Mây line wraps.** "Làm quen với Mây nhé." takes two lines at 390 px (`home-lan-vi-390.png`); at 1024 px the name "Lan Nguyen" wraps (`home-lan-en-1024.png`).
4. **Mây line with no model.** "Meet Mây." invites to a picture that does nothing when no model is set. Matches the spec; judge the wording.
5. **Admin and unpublished courses.** `courses.md` says an admin "still reads and changes" an unpublished course and "reads every course", but the course link shows not-found for the admin, and the admin's Explore omits it. The admin's Lessons tab lists "A retired topic" with no course name. The map section of the same page says not-found. Which text is right?
6. **Not-found answers HTTP 200** (course and lesson). Probably intended (no existence leak), but crawlers and monitors see success.
7. **`/language` top-right link** is labelled "Lessons" but points to `/` (`lan-en-390-language.png`). The `/courses/<id>` not-found state offers "All lessons" and no link to Explore.
8. Dev-only console warnings about LCP images (`/brand/may.svg`, `/journey/islands/palm.svg`).

## Open questions

- Should Explore show "N of M stops done" as soon as an activity is done (observation 1)?
- Should an admin reach an unpublished course by its link (observation 5)?

## Automation candidates

- Remove a member whose newest reef piece is from a lesson of that course → My Ocean text has no lesson title (integration or e2e; the manual run proves it).
- Re-add a removed member: second row created, first stays soft-deleted (integration).
- Course with 0 stops done but one finished activity: Home and Explore state agree, once the intended text is decided (e2e).

## Coverage map

- **Visited:** Home, Explore, Lessons tab, course map (incl. completed state), Me, Privacy, My Ocean, Review, `/language`, first-run, a lesson (video, quiz, slides), lesson summary; EN/VI; 320, 390, 1024 px; Lan, Binh, admin; signed out.
- **Not exercised:** a title long enough to wrap (needs an `update courses set title`, not in the guide); a cover on a card with a long title; Explore at 1280 px (3–4 columns, only 2 courses exist); video playback (YouTube did not play in the headless browser, so a quiz was the finished activity); the model-configured Mây control; finishing every stop of a multi-lesson course; draft-course audience step (`set audience`) of the guide: Team onboarding was already invited, so the statement itself was not run.
- **Not reached:** OTP sign-in; screen reader pass.

## Proposed next sessions

1. Assessment (copy and layout) of Explore and Lessons with long and Vietnamese titles at 320 px.
2. Verification of the model-configured Mây control on Home with `onda-may`.
