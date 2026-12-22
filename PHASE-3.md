# Phase 3 — navigation and appearance

Today opens the current reading. Bible combines search with book browsing. Plans switches schedules. Journal brings together notes, highlights and prayers. More opens settings, sync and backups. The full-screen reader keeps its own Back control.

The website switches from bottom controls to a collapsible sidebar at 900 CSS pixels. The sidebar preference stays in this browser. Android uses a bottom bar and replaces horizontal plan selection with a dropdown. The prayer and chart shelves expand into two columns.

Appearance includes Auto, Light, Dark, Sepia and AMOLED. Phase 3 accepts Phase 2 full backups. Install Phase 3 on both sides before transferring new themes since Phase 2 readers only accept the original three. No database change is necessary.

From the website root run the three scripts in tools named phase1.test.mjs through phase3.test.mjs with Node. They simulate browser APIs. Before release, check narrow phones, desktop keyboard focus, landscape, larger type, reader Back, backups and the system theme on real devices.

Android build command is ./gradlew :app:testDebugUnitTest assembleDebug. The packaging environment could not download Gradle 9.8.1. Android compilation, live server sync and rendered layouts remain unverified.
