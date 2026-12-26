---
id: 3
type: story
title: "An author adds a private video file through their agent"
parent: epic-work-through-agent
covers: [E14-REQ-53, E14-REQ-54, E14-REQ-56]
okrs: [OKR-9]
invariants: [INV-12, INV-15]
context:
  - _bmad-output/initiative-onda-for-agents/tickets/epic-work-through-agent/arch-epic-work-through-agent/arch-epic-work-through-agent.md
  - _bmad-output/initiative-onda-for-agents/arch-spine-onda-for-agents/arch-spine-onda-for-agents.md
  - docs/features/lesson-media.md
  - docs/adr/0003-file-storage.md
  - docs/operator-guide/add-private-video.md
  - docs/development-guide/implementation-rules.md
after: [2]
refined: true
hitl: false
risk: high
---

# An author adds a private video file through their agent

## Description

An author's agent sends a video file to private storage, resumes an upload that stopped, and learners play the video once Onda has verified the file. No lesson task needs the operator any more.

## Requirements

- **E14-REQ-53 — Video file:** WHEN the author's tool sends a video file, Onda shall keep it in private storage and verify it before a Video takes it.
- **E14-REQ-54 — Resume:** WHEN a video upload stops before its end, the tool shall resume it from where it stopped.
- **E14-REQ-56 (OKR-9) — Operator guide:** The operator guide shall hold no lesson task that needs a database edit.

## Invariants & Boundaries

- INV-12 — Same rules.
- INV-15 — Version check.
- Must not change: who gets a playback link of a private file.
- Must not change: a file that an operator added keeps playing.
- Out: conversion of a video, and a cleanup of files that no lesson uses.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E14-REQ-53 | Send an MP4, verify it, save it as a source, share the lesson | The video plays from a signed link | Integration test |
| E14-REQ-53 | Use the file before it is verified; use the file of another member | Refused both times | Integration test |
| E14-REQ-53 | Another type; a file of 500 MB and one byte; the 21st file of a day | Refused before any upload | Integration test |
| E14-REQ-53 | A stored object of another size, or without the marks of an MP4 | Refused, and the reason is given | Integration test |
| E14-REQ-54 | Stop after the first chunk and run the command again | The second run starts at the stored offset | Integration test of the tool |
| E14-REQ-54 | The signed link expired between the two runs | The tool gets a new link and goes on | Unit test of the tool |
| E14-REQ-54 | The local file changed between the two runs | A new upload starts | Unit test of the tool |
| E14-REQ-56 | Read the operator guide | No lesson task needs a database edit | Review |

Verify: Through the tool, send a video file to a draft, stop the upload halfway and run the command again. The upload resumes, the lesson is shared and the video plays on a phone. The operator guide names no lesson task that needs a database edit.

## References

- design — _bmad-output/initiative-onda-for-agents/tickets/epic-work-through-agent/arch-epic-work-through-agent/arch-epic-work-through-agent.md (AD-24, AD-25)
- architecture — _bmad-output/initiative-onda-for-agents/arch-spine-onda-for-agents/arch-spine-onda-for-agents.md (AD-19)
- feature — docs/features/lesson-media.md
- adr — docs/adr/0003-file-storage.md
- operator guide — docs/operator-guide/add-private-video.md
- convention — docs/development-guide/implementation-rules.md

## Notes

- The page Add a private video leaves the operator guide. The installation guide says how to raise the size limit of the storage service.
