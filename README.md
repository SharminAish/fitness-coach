# Workout
Free Home Screen web app. All data stays on the phone.

- `npm run dev` runs it locally, `npm test` runs the tests, `npm run build` makes the hosted version.
- `npm run preview:page` makes one self-contained file for trying it without hosting.
- Every change to `main` is tested, built and published by `.github/workflows/deploy.yml`. An installed app updates itself when it is opened or brought back to the screen, but never during a workout (`src/update.ts`).

## Progress
- Built and approved: Home screen, tab bar, recovery bars (since replaced).
- Built, awaiting approval: guided workout (warm-up, sets, rest timer, stretch, summary), saved logs, a one-day grace period for missed workouts, then skipped; optional AMRAP Circuit (10 or 15-minute clock, counts full circuits, suggests more reps when ready, counts as that day's workout) with a list in History.
- Built: hosting on GitHub Pages, Home Screen icon, opening offline.
- Live: History (month and year calendar, missed days, best set per exercise over time, circuits) and backup (save a copy through the share sheet, restore that only adds what's missing, a reminder on Home at most once a week).
- Built, awaiting approval: run log (typed in from a Watch, own calendar, runs in History and in the backup).
- Live: glass tabs with a page slide (`src/Tabs.tsx`, `src/slide.ts`).
- Live: recovery figure (`src/body.ts` draws it, `src/recovery.ts` estimates from sets, effort, run time and marked soreness).
- Not built: quick stretch, onboarding.

## Saved data
Everything is in `localStorage` under `coach.*`. `coach.logs` holds finished workouts and `coach.runs` holds runs, and `coach.sore` holds muscles marked sore in the last day (not in backups); never change its shape without reading the old one. A backup file is JSON with `app`, `version`, `savedAt`, `settings`, `logs` and `runs`; raise `version` in `src/copies.ts` if older apps could no longer read it.
