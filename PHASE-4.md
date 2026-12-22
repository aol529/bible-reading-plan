# Phase 4 — Today

Use More to add an optional greeting name. Continue reading appears after opening a passage. It returns to the plan segment or chapter, including a verse selection when supplied. This is a last-opened reference, not a scroll offset or proof of completion. Returning to a different plan selects it. The greeting and last place are local and excluded from exports and sync.

The progress percentage counts assignments in the selected plan, rounded down. The Monday–Sunday tracker counts distinct dated reading days across plans, excluding undated legacy ticks and future dates. Catch up suggests the oldest missed assignment with its estimated duration. The time comes from chapter word counts.

Daily scripture rotates through 14 New Testament references. Passage text uses the selected translation on the web and the default translation on Android. New text needs a working Bible API connection and availability in that version. A previously fetched daily verse is cached locally. The four daily prayers come from the existing shelf. Find the complete shelf in Journal.

The web app refreshes the date without reloading the page. No database or sync change is needed. Run all four Node test scripts under tools. Web tests simulate the browser and verse service. Android includes DashboardTest. The build command is ./gradlew :app:testDebugUnitTest assembleDebug. Gradle 9.8.1 was unreachable during packaging. Verify both layouts, Android tests, live scripture retrieval and sync on devices before release.
