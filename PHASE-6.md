# Phase 6 — plan management

Open Plans to see the library. View selects a plan. Start or Schedule sets a date, daily target and optional catch-up allowance. Multiple plans can run independently. Today focuses on the selected plan and offers shortcuts to the other active plans. Android reminders and the widget follow the selected plan.

One assignment is one tickable reading, even if it has multiple passages. Choose 1–5 assignments per day, plus 0–2 extra when behind. The queue prioritizes the oldest incomplete assignments. The estimate uses remaining assignments, today's dated ticks and future catch-up capacity. It assumes daily reading with no further pauses. Bible in 90 Days has 88 assignments and two grace days. Estimates count the 88 assignments only.

Calendar schedules begin with the assignment for the chosen start date, then follow calendar order through the available unique readings. Numbered plans begin with Day 1. Previously started plans use the original schedule until you edit or pause them. Changing the target applies from today. Changing the start date recalculates the schedule and ends any pause. Neither operation clears completed readings. Future plans start on their chosen date. Pausing freezes the due count, hides the finish estimate and suspends Android reminders. Manual reading is still available.

Completed plans move to Archive automatically. They retain their full progress until reset. Resetting a completed plan preserves a summary with its last dated completion, or the reset date if undated. Summaries are unique per plan and date. They do not contain individual ticks. Export a full backup before resetting if you want a permanent detailed record.

Schedules and archived summaries use schedule: and finish: entries in the existing sync store. No SQL change is required. Use Phase 6 on both devices. Full backups include these optional groups and accept earlier files. Existing local schedules are preserved on import. A schedule that conflicts with a local start date is skipped. Progress-only files keep their earlier format.

## Checks

Run each tools/phase*.test.mjs with Node from the website root. The six suites simulate browser controls, dates, service replies and storage. Deploy all website files together, including schedule.js.
Run ./gradlew :app:testDebugUnitTest assembleDebug from the Android root. This environment could not download Gradle 9.8.1. Android compilation, device reminders, rendered layouts and live sync remain unverified.
