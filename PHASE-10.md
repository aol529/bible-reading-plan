# Phase 10: Study journal (SOAP)

- `study.js`: Scripture, Observation, Application, Prayer entries. One sync item each: `study:<id>` = a JSON string `{"d","u","label","ref","end","plan","s","o","a","p"}` (ref/end link verses, plan links a plan reading). The app's Study.kt writes byte-identical text.
- Start one from the verse sheet ("Study (SOAP)", linked to the selected verses, with their text as Scripture), from "✎ Study this reading" under a plan reading (reopens the entry already linked to it), or "New entry" in the Journal.
- Journal: "Study journal" list above My notes, newest first; tap to edit; Delete takes two taps; "Open passage" for verse-linked entries.
- Saving needs a passage and at least one of Observation / Application / Prayer. Leaving with unsaved writing takes a second Cancel or Escape.
- Placeholders are neutral questions only; nothing is written for the reader.
- Export (Journal) adds a STUDY JOURNAL section. Full backup: optional `study` field, validated; older backups still restore.
- Found and fixed while testing: the editor sat inside the hidden More page, so it opened invisibly elsewhere; it now lives at the end of the page.
- Tests: `tools/phase10.test.mjs` (format, refusals, export text, backup round trip).
