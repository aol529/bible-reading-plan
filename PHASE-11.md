# Phase 11: Prayer journal

- `prayer.js`: prayer requests, one sync item each: `pr:<id>` = a JSON string `{"d","u","t","c","r","n","rem","pc","pl","ad","tm"}`: title, category (Family, Friends, Health, Work and study, Church, Guidance, Thanksgiving, The world, Other), optional scripture, private reflections, "remind me daily", prayed count + last prayed date (history), answered date + testimony. The app's PrayerJournal.kt writes identical text.
- Journal page, above the Study journal: Praying / Answered tabs, category filter (when more than one is used), "🙏 Prayed" once a day per request, reminded requests not yet prayed for today first with a "🔔 N to pray for today" line.
- Editor: two-tap Delete; unsaved changes need a second Cancel/Escape; answered date can't be in the future.
- Reminders: daily notifications are in the app (Journal → Prayer reminder, default 9 PM). The website shows due requests first; it can't notify when closed.
- Kept apart from the shelf's own prayers (the "prayers" backup field); full backups carry requests in a new optional `requests` field, validated. Export adds a PRAYER JOURNAL section.
- Found and fixed while testing: an impossible date (e.g. month 13) threw an error instead of being refused, in both prayer.js and study.js.
- Tests: `tools/phase11.test.mjs`.
