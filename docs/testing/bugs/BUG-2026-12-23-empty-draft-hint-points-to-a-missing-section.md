---
title: "An empty draft says to fill \"Before you share\", but the Draft panel has no such section"
type: bug-report
severity: low
status: fixed
created: 2026-12-23
found_in: "2026-12-23-share-what-you-know-session.md"
commit: b54391e
---

> Fixed: The hint shows only when the draft panel shows the "Before you share" list; an empty draft shows neither.

# An empty draft says to fill "Before you share", but the Draft panel has no such section

## What happens

On a new draft, the line beside the disabled Share control reads "Hãy hoàn tất mục “Trước khi chia sẻ” trước." (English: Fill “Before you share” first). The Draft panel shows only "Bài học của bạn sẽ hiện ở đây khi mình trò chuyện." The list of what the lesson lacks appears only after Mây has written something.

## Expected

`docs/features/lesson-publication.md#drafts`: the draft screen lists what the saved draft still lacks. The hint should point to something that is there.

## Steps

1. As `member@example.test`, select "Chia sẻ điều bạn biết". Open the "Bản nháp" tab, 390 × 844.
2. The hint exists; no "Trước khi chia sẻ" section exists. Same on 1280 wide and in English.

## Evidence

- ![Empty draft](../screenshots/2026-12-23-e11-share/05-empty-draft-hint-points-nowhere-390.jpg)

## Suggested regression check

Browser test: with a new draft, either the section is present or the hint is absent.
