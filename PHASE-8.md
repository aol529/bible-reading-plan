# Phase 8: Bookmarks, highlights and notes

- Bookmarks: the verse sheet has a Bookmark button for one verse or the selected range. Stored as a sync item `bm:Book|chapter|verse` = date added, or `date:lastVerse` for a range ("2026-12-22:17"). The sync server already accepts any key, so no SQL; older apps ignore the new items.
- A 🔖 mark shows on bookmarked verses in the reader.
- Journal (My notes): All / Notes / Highlights / Bookmarks with counts, a colour filter for highlights, a search box (reference or note text), Bible order or most recent first (remembered), and Export to a .txt of what's shown (everything when nothing matches).
- Full backup: new optional `bookmarks` field, validated (real date, range end after the verse); older backups without it still restore.
- Tests: `tools/phase8.test.mjs` (backup round trip, old backups, bad bookmarks refused). The export text is identical to the app's (JournalTest).
