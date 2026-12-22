# Phase 12.1 — Reliability and data integrity

These sources build on the supplied Phase 12 archives. Android version 1.2.1 uses version code 4. Earlier phase notes describe previous releases.

## Deployment order

1. Export a full backup before upgrading. Keep it private because it contains personal notes and journals.
2. On an existing Supabase installation with sync_push and sync_pull, run supabase/sync-push-checked.sql from the Android archive in the SQL editor. On a fresh installation run supabase/sync.sql first. The new function leaves the old clients' endpoints in place. Test on a staging project before production.
3. Verify that sync_push_checked returns the submitted item count for a valid batch. It confirms stored values or a newer server record, following existing timestamp rules. A conflicting value at an identical timestamp fails the batch. Missing or unsuccessful confirmation keeps changes pending. Shorten oversized notes and retry using Sync now. Until the function is installed, new clients with pending changes cannot complete sync.
4. Deploy the entire website over HTTPS. Reopen online once to update the service worker. Reopen each of the five single-chapter books online if an incomplete saved copy was removed. Existing valid cached chapters are migrated locally.
5. Build Android with the project's Gradle wrapper using ./gradlew :app:testDebugUnitTest assembleDebug. Install on a test device and verify sync before signing or distributing a release.

## Changes

- Web uses the same identifier-based chapter addresses as Android. Both reject empty scripture, wrong chapter identifiers and single-verse responses for single-chapter books. Validation cannot detect every partial response.
- Whole-Bible download is disabled pending a permitted bulk dataset. Individual books and the next 14 readings remain available. Both platforms use supported editions and fall back to WEB for retired default codes. Removed editions are no longer selectable. Previously saved files for retired editions are not automatically purged.
- The offline panel shows stored chapter payload size per selected version. The connection indicator is a network signal. It cannot guarantee service availability.
- Version 2 backups now include optional readingTime by date and device. Restore retains the larger value for the same day and device. Different devices retain separate totals. Older backups remain readable.
- The updated clients isolate oversized items and require server confirmation. Old clients retain their original sync behaviour until upgraded.

## Verification

Run every web suite with a loop, for example `for f in tools/phase*.test.mjs; do node "$f" || exit 1; done`. Browser storage, service workers and network calls are simulated. The Android tests include an exported web fixture named web-time.json. Test an Android backup on web and a web backup on Android twice, checking reading time, prayer requests, SOAP entries and bookmarks. Verify offline restart, reconnection and sync with two devices using a test code. Test a long note and confirm that unrelated changes still sync.

Android compilation, live database execution, real browser installation and device tests remain outstanding. No production service was modified.
