# Phase 9: Reading stats and calendar

- `stats.js`, shown at the top of Plans (Today's week card links to it: "Reading stats ›").
- Tiles: current and best streak, reading days, chapters read (of 1,189), books finished (of 66), words read (from data-wordcounts.js), reading time this week and in all.
- Old/New Testament bars, last 8 weeks of days read, "N of the last 28 days".
- Month calendar shaded by readings ticked per day; tap a day to see what was read; earlier months.
- Each started plan's status and projected finish date.
- Missed days, without guilt: "Catch up gently (+1 a day)" sets the plan's catch-up to 1; "Fresh start from my next reading" (tap twice) sets the schedule's base to the first unread reading and the anchor to today, so missed days are forgiven and every tick stays.
- Reading time: counted in 5 s steps while a passage is open, the page is in front, and there was a scroll/tap/key in the last 2 minutes or read-aloud is playing. Saved each minute and on leaving as `rt:<date>|<device>` = seconds (a random device id in localStorage), so devices add up through sync.
- Tests: `tools/phase9.test.mjs` (streaks, days, chapters, books, words, testaments, weeks, reading time).
