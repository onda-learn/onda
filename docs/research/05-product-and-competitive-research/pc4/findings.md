---
title: PC4 — Can a saved deck survive a correction?
type: explanation
status: first-pass-complete
updated: 2026-12-20
---

# PC4 — Can a saved deck survive a correction?

[Protocol](../README.md) · [Evidence](evidence.csv) · [Search log](search-log.csv)

Onda research, AI-assisted · 20 December 2026 · Anki 26.11 Python backend on macOS arm64, desktop manual, no sync

A saved deck can receive a corrected key while keeping review events. Someone still has to deliver the update. The [package manual](https://docs.ankiweb.net/manual/importing/packaged-decks) describes matching notes and import options. A [community reply](https://www.reddit.com/r/Anki/comments/1pl42hv/can_i_share_an_anki_deck_so_others_get_updates/) suggests reimporting a revised package.

## Isolated walkthrough

We used two fresh collections in a temporary directory. The author and learner operated through the backend. No user account, shared service or desktop interface was involved.

1. Create two Basic notes with the fragile four and ordinary nine prompts. Use the edition 1 answers.
2. Export the whole collection as a deck package without scheduling. Import it into the empty recipient collection.
3. Rate the fragile card [Again](https://docs.ankiweb.net/manual/studying) and the ordinary card Good. Close the recipient collection.
4. After two seconds, edit the original nine-piece answer to accept. Keep the note identity and type. Export another package.
5. Reopen the recipient collection. Read the key before importing. Import with scheduling off and other import settings at defaults.

Before reimport, nine still required review. After reimport, nine was accepted. The recipient still had two notes and two review entries with ratings 1 and 3. These are self-ratings. This check cannot recover the reasoning behind Good. We did not test a conflicting local edit or retention of the entire scheduling state.

## Decision for Onda

**Moderate confidence** in this specific update path. **Unresolved** for the cost of maintaining distributed copies. A competent author may prefer this control to a live link. Compare a revised package against a replacement sheet and a stable URL. Track which edition each learner actually uses.

For a late return, the [deck guide](https://docs.ankiweb.net/manual/deck-options) suggests pausing new cards while catching up. Test a capped review queue against that approach. Record time, skipped practice and a fresh unaided decision. This trial measured backend state only. It provides no human timing, accessibility or manager-view evidence.
