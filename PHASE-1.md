# Phase 1 — progress and sync

Keep both extracted projects in sibling folders with their original names. No database migration is required. Existing sync codes, item keys and version 1 exports remain usable. Dates are preserved when available. Legacy 1 values have no known reading date. Progress exports exclude notes and highlights.

Run the web checks with `node tools/phase1.test.mjs` in the website folder. The tests simulate browser storage and RPC replies. The web app still uses localStorage with reconciliation, without transactional guarantees for simultaneous edits. Close old tabs after deploying.

In the Android project run `./gradlew :app:testDebugUnitTest assembleDebug`. The packaging environment could not download Gradle 9.8.1. Android tests and build remain unverified.

Before release, use a fresh test profile and temporary sync code. Tick two readings, export, import on the other platform, then export back and compare dates. Repeat the import and check for duplicates. Change a note offline, reconnect, and check pending counts and the receiving device. Unlink during sync and verify the old request cannot advance the new cursor. No live service or device tests were performed during packaging.
