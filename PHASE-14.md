# Phase 14 — Accessibility, privacy and performance

This source builds on Phase 13. Android version 1.4 uses version code 6. No new SQL is required. The Phase 12.1 migration is still required for checked sync.

## Preferences

In More, expand Accessibility and privacy. Toggle high contrast separately from your usual theme. Reduce motion disables web animation and smooth scrolling, Android screen fades and animated audio tracking. Android settings sections and web journal sections can be collapsed. Keyboard users can move through the verse sheet with Tab and Shift+Tab and return to the verse with Escape.

Screen cover is optional. It hides the interface on return and on opening the app until someone selects Show my reading. Anyone can dismiss it. Android also requests screenshot protection when enabled. Browser previews may still show content. Use your device or browser profile controls for access protection. Covering the screen does not silence playback unless Pause audio when leaving is enabled.

## Drafts

Local recovery is on by default for SOAP studies and prayer requests. Make an edit and reopen Journal after interruption to resume. Check recovered text before saving, especially when another device has edited the same entry. Saving, deleting or confirming discard clears that draft. Disabling future draft saves does not erase existing drafts. Discard individual drafts in Journal.

Drafts use browser local storage or private Android preferences and are not encrypted by the application. They are excluded from app export and sync. Android backup rules also exclude the draft preference file. Storage failures, clearing app data and abrupt process termination can lose recent edits. Verse notes use the existing save controls.

## Audio and performance

Browser Media Session actions support play, pause, stop and verse navigation when exposed by the browser and speech engine. Android requests speech audio focus and pauses when interrupted. Resume manually. No new foreground playback service is installed. Background speech may be suspended by the operating system. Android keeps 32 recently used chapters in memory. Disk copies remain available. The website defers statistics rendering to the Plans page.

## Validation before release

Deploy all web files together over HTTPS. Run each suite in tools/phase*.test.mjs with Node. Tests use simulated browser APIs. Test keyboard focus, contrast in all themes, large text, VoiceOver or TalkBack, app previews, draft recovery and audio interruption on actual devices. For Android run ./gradlew :app:testDebugUnitTest assembleDebug in the configured build environment. The build could not be verified here because the Gradle distribution was unreachable.

## Merged 2026-12-22 (with 12.1 and 13)
- Compiled and tested here (ChatGPT couldn't run Gradle): app 1.4 builds, 34 unit tests, 14 website test sets.
- Sync: both clients fall back to the old sync_push while supabase/sync-push-checked.sql isn't run yet, so deploy order doesn't matter (test in phase1.test.mjs). The SQL now confirms an item when the server holds that version or a newer one, so two devices saving the same key in the same millisecond can't block sync forever.
- Tags: the website saves tags and collection as you type (they were lost if the verse sheet closed with Escape before the field lost focus); the app writes the org: value with the same JSON text as the website.
- Checked in Chrome and on the emulator: Jude 1 now has all 25 verses (old address returned only verse 1), KJV comparison, word/phrase/tag/pin/reference search, history, high contrast, cover screen (app: screenshots blocked), local draft recovery after the app is closed.
