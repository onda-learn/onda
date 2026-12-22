---
title: "Manual testing"
type: reference
status: accepted
created: 2026-12-22
updated: 2026-12-22
related: [README.md, principles.md, browser-tests.md]
tags: [testing, manual, session-note, bug-report]
---

# Manual testing

Rules for a test that a person or an agent runs by hand. The `manual-tester` skill runs a session. `_project/testing/` holds the environment facts it reads.

## What to test by hand

Test by hand only what an automated test cannot judge:

- Look, layout and motion
- Copy in each language
- Touch on a real phone
- Keyboard use and screen readers
- Video playback from YouTube, Vimeo and HLS ([ADR-0013](../adr/0013-video-playback.md))
- An agent's answers

Everything else belongs to a [band](README.md#bands).

## Rules

1. Every manual run is a session. Every session writes a session note, even when it finds nothing.
2. A plan is a script for a session. Write one only when a named person or agent will run it.
3. A plan is never evidence. The session note and the commit it ran on are the evidence.
4. A session note states what was not tested.
5. Each bug gets its own report. The report says how to reproduce it and links its screenshot.
6. When a bug is fixed, add an automated test in the cheapest band that can catch it. Then mark the report as fixed.

## Files

| File | Name |
| --- | --- |
| Plan | `manual-sessions/<YYYY-MM-DD>-<slug>-plan.md` |
| Session note | `manual-sessions/<YYYY-MM-DD>-<slug>-session.md` |
| Bug report | `bugs/BUG-<YYYY-MM-DD>-<slug>.md` |
| Screenshot | `screenshots/<YYYY-MM-DD>-<slug>/` |

## A plan nobody ran

Before an epic closes, run each of its plans or mark the plan as deferred, with the person who accepted the gap and one sentence of reason. A plan that was never run is not a passed test.
