# Phase 5 — scripture reader

Open a passage and choose **Aa**. Adjust text size, line spacing and margins, choose Lora, system serif or sans serif, and show or hide numbers. Reset restores the defaults. These changes are saved on this device and included in full backups when applying preferences. Older files leave reader settings unchanged.

**Focus** hides supporting panels. Use **Exit focus** to return. Android Back and web Escape also exit focus. Chapter jump is available inside multi-chapter readings. Previous and Next move between plan segments, or between adjacent chapters when reading outside a plan. Android lays out one verse per row for scrolling and accessibility. The web keeps flowing paragraphs.

Tap a verse. Use **+ Verse** or **− Verse** to extend or shrink the selection within that chapter. Copy, share and highlight work across the selection. A note stays on its first verse. Sharing depends on platform support. Listen, pause, resume and stop use device speech voices. Leaving the reader stops playback.

**Continue reading** uses a local reference to the first visible verse rather than a pixel offset. A new explicit search uses the requested verse. Text layout, missing verses in a different translation and the end of a chapter can affect positioning. Neither the local reading position nor focus mode is synced. No SQL updates are required.

## Verification

From the website directory, run each tools/phase*.test.mjs with Node. The five suites simulate browser controls, layout measurements, network and speech. They do not verify rendered layout, real voices or live services. The website cache revision has been updated. Deploy all website files together, including reader.js.

From the Android directory run `./gradlew :app:testDebugUnitTest assembleDebug`. The packaging environment could not download Gradle 9.8.1. The Android archive contains source and tests. Compilation and device behavior remain unverified.

Before release, test narrow screens, enlarged text, dark mode and screen rotation. Open a multi-chapter reading, scroll, leave and continue, then switch translation. Confirm a note on the first verse and highlights on the full selection after opening Journal. Verify speech with the device's installed voices.
