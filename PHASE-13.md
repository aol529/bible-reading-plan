# Phase 13 — Translation comparison and unified search

This update uses the Phase 12.1 sources. Android version 1.3 has version code 5.

## Find passages and writing

Open Bible. Enter John 3:16 to jump directly to a verse, or enter words to search. For an exact phrase, type "good shepherd" including the quotation marks. A word search matches all entered terms in any order, ignoring case and extra whitespace. Use a source, book or tag filter, then press Go on web or Search on Android. With a filter selected you can browse without typing words. Search study and prayer entries by text or by entering a date such as 2026-12. Search history holds up to eight entries on the device. Clear history removes them.

Scripture keyword searches read saved chapters in the current web version or Android default version. To expand coverage, open passages or save a book under More → Offline reading. Keyword search does not request missing chapters. References and comparison may need a connection. Notes, highlights, bookmarks, pinned verses, favourites, SOAP studies and prayer requests can be found locally. Results show linked entries and open the associated passage or editor.

## Compare translations

Open a passage and select Compare translations. Both versions share one scrolling list. A wide reader pairs matching verse numbers in columns. Narrow readers stack the translations. Use the layout selector to see only the primary or secondary version. The primary version determines the rows. An absent matching verse is labelled. Verses exclusive to the secondary edition require opening it as primary. An unavailable comparison does not replace the main text. Audio, copying and verse actions use the primary edition. The comparison settings are device preferences.

## Organise verses

Tap a primary verse and expand Organise this verse. Set a collection, comma-separated tags, a pin or a favourite. Web saves changed fields on blur or toggle. On Android press Save organisation. A range uses its first verse. On the Bible tab, select Pinned or Favourites, or enter a collection or tag. Pins appear first.

Organisation uses the shared org:Book|chapter|verse key with a JSON string containing tags, collection, pin and fav. Version 2 backups include an optional organisation group. Existing entries take priority on restore. Queries and comparison preferences are excluded from sync and exports.

## Deployment and tests

Phase 13 adds no SQL migration. If upgrading from Phase 12, apply the Phase 12.1 migration in the Android archive before deploying the clients. See PHASE-12.1.md. Upload all web files together and reopen online before testing offline.

Run the web suites from the website root with a loop such as `for f in tools/phase*.test.mjs; do node "$f" || exit 1; done`. Tests use simulated browser, storage and network responses. Android includes discovery and backup tests. Run ./gradlew :app:testDebugUnitTest assembleDebug in a configured Android environment. Verify both orientations, audio, returning to a search, offline comparison and two-device sync on real devices before release.
