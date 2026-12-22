# Phase 2 — full backup and restore

Open **Full backup & restore** below the web progress controls or in Android Settings. Save the JSON somewhere private outside the app. Files contain unencrypted personal text. The older progress-only controls remain available for version 1.

Choose **Restore file** and review the additions. Existing readings, start dates, notes, highlights and prayer keys take priority. A dated tick can fill an unknown date. No existing entry is removed. Restoring can bring back previously deleted items, and linked devices receive restored ticks, starts, highlights and notes. Personal prayers stay local. The shelf includes two bundled personal entries. Additional unique personal entries from backups appear on the shelf. This release adds no prayer editor.

Choose whether to apply plan, theme and translation. Unsupported translations leave the current selection in place. Reminders, sync credentials, backup schedule, deleted items and temporary reader state are excluded. A restore merges entries, so keep a separate file before changing devices. If storage fills up, some groups may already have been saved. Free space and retry.

Daily and weekly settings keep one rolling copy on this device when you return after the interval. Turning the option off removes that copy. It does not survive clearing app or site storage. No background service, hosting change or SQL update is needed.

## Verification

Run both Node tests from the web root with `node tools/phase1.test.mjs` and `node tools/phase2.test.mjs`. They simulate browser APIs. Android includes a web-generated fixture and tests in app/src/test. Run `./gradlew :app:testDebugUnitTest assembleDebug` from the Android root. Gradle 9.8.1 could not be fetched during packaging. Android builds, device transfers, visual layout and live sync remain unverified.
