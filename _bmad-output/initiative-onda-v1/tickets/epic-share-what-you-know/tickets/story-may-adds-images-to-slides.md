---
id: 7
type: story
title: "Mây adds images to slides"
parent: epic-share-what-you-know
covers: [E11-REQ-60, E11-REQ-61, E11-REQ-62, E11-REQ-63, E11-REQ-64, E11-REQ-65, E11-REQ-66]
okrs: [OKR-2, OKR-3]
context:
  - docs/adr/0036-image-model.md
  - docs/adr/0003-file-storage.md
  - docs/adr/0030-settings-in-environment.md
  - docs/features/lesson-media.md
  - docs/data-models/public/files.md
  - docs/data-models/public/lesson-activities.md
  - docs/development-guide/implementation-rules.md
  - docs/testing/README.md
after: [4]
refined: true
hitl: false
risk: high
---

# Mây adds images to slides

## Description

A slide carries one image. The author uploads it, or asks Mây to generate it with the optional image model.

## Requirements

- **E11-REQ-60 — Show:** A slide with an image shall show it with its description as alternative text, from a signed link, to a member who may read the lesson.
- **E11-REQ-61 — Upload:** The author shall upload a PNG, JPEG or WebP file of at most 5 MB to a slide of their draft, and write or change its description.
- **E11-REQ-62 — Generate:** When the author asks, Mây shall generate one image for one slide, store it as a file, set it on the slide with a description, and say so in one line.
- **E11-REQ-63 — Setting:** `ONDA_MODEL_IMAGE` shall name the image model. With it unset, Mây has no image tool and says images can be uploaded.
- **E11-REQ-64 — Limit:** The server shall refuse an image beyond 20 a day for one member, with a short notice.
- **E11-REQ-65 — Remove:** The author shall remove the image of a slide.
- **E11-REQ-66 — Checks:** The server shall check the bytes of every stored image, and refuse a slide that names a file of another purpose or a file that is not verified.

## Invariants & Boundaries

- Must not add: an image library, cropping, editing an image, an image in a quiz or in Mây's reply.
- Must not change: the rule that a reply shows no image. The image shows in the draft view only.
- The prompt to the image model holds no member name and no memory.
- Copy is short and names no system part. Sizes stay within the narrow type scale. Every string exists in `messages/vi.json` and `messages/en.json`.
- Write the failing test before each behavior.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E11-REQ-60 | A member who may read the lesson; a signed link after its expiry | The image with its alt text; refused | Browser, integration |
| E11-REQ-61 | Upload a PNG; a 6 MB file; a text file named .png | Stored; both refused | Integration, browser |
| E11-REQ-62 | A run against a stub image endpoint | A verified file, the slide names it, an alt text is set | Integration |
| E11-REQ-63 | Unset the setting | No image tool in the tool list | Unit |
| E11-REQ-64 | The 21st image of a day | Refused | Integration |
| E11-REQ-66 | Save a slide that names a video file | Refused | Integration |
| Regression | The whole existing suite | Passes | All bands |

## References

- parent — _bmad-output/initiative-onda-v1/tickets/epic-share-what-you-know/epic-share-what-you-know.md

## Notes

- Docs sync: move `Planned: slide images` of `docs/features/lesson-media.md` to built text; `CONTRIBUTING.md` for the new variable; the indexes.
- Add one eval case: the author asks for an image. Do not run it.
