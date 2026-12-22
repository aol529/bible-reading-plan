# Phase 7: Offline reading

- `sw.js` (service worker): the site's own files are network first with the last copy kept, so it opens with no connection; bible-api.com chapters are cache first (scripture never changes); Google Fonts are kept too.
- `manifest.json` + `img/icon/`: the site can be added to the home screen and opens like an app.
- `offline.js`: More › Offline reading. Shows how many chapters are saved in the current version; saves the next 14 readings, one book, or the whole Bible; Stop; remove saved chapters (tap twice).
- Chapters you open are kept automatically.
- bible-api.com allows about 15 requests per 30 seconds per address, so downloads go one at a time, 2.2 s apart (whole Bible ≈ 43 min). A 429 waits 31 s and retries; already-saved chapters are skipped, so a stopped download resumes.
- All versions offered are public domain, so keeping copies is allowed.
- Tested: book save, site opening with the server off, reader using the saved copy, no overflow at 360/390 px.
