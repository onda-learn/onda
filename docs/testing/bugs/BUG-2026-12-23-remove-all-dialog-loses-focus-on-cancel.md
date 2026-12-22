---
title: "Closing the \"remove all\" confirmation drops keyboard focus to the page"
type: bug-report
severity: low
status: fixed
created: 2026-12-23
found_in: "2026-12-23-may-memory-session.md"
commit: 0c06eb7
---

# Closing the "remove all" confirmation drops keyboard focus to the page

## What happens

In the profile, "Xóa tất cả" opens a dialog. Escape or "Giữ lại" closes it, and focus goes to the page body instead of back to "Xóa tất cả". A keyboard user starts again from the top of the page. Also, the dialog opens with focus on the destructive "Xóa tất cả" button, so Enter at once deletes everything.

## Expected

`docs/features/companion.md` and the epic's accessibility line for the memory section: every control is reachable and named. A dialog returns focus to the control that opened it (the same rule the epic states for Mây's conversation).

## Steps

1. Sign in as `member@example.test` with at least one memory. Open the profile, Vietnamese, 390 × 844.
2. Click "Xóa tất cả". Read `document.activeElement`: the "Xóa tất cả" button inside the dialog.
3. Press Escape. `document.activeElement` is `body`.
4. Repeat, close with "Giữ lại". `body` again (2 of 2).

## Evidence

- ![The dialog](../screenshots/2026-12-23-may-memory/session-16-remove-all-confirm-vi.jpg)
- Console check on `document.activeElement` after each close (no screenshot can show focus on the body).
- After the confirm path, focus lands on the section heading, which is fine.

## Suggested regression check

Browser test: open the confirmation, press Escape, expect focus on the "Xóa tất cả" opener. Add: the dialog's initial focus is on "Giữ lại".
