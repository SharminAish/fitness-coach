# Fitness coach
Free Home Screen web app. All data stays on the phone.

- `npm run dev` runs it locally, `npm test` runs the tests, `npm run build` makes the hosted version.
- `npm run preview:page` makes one self-contained file for trying it without hosting.
- Every change to `main` is tested, built and published by `.github/workflows/deploy.yml`. An installed app shows a new version the second time it is opened.

## Progress
- Built and approved: Home screen, tab bar, recovery bars.
- Built, awaiting approval: guided workout (warm-up, sets, rest timer, stretch, summary), saved logs, a one-day grace period for missed workouts, then skipped; optional AMRAP Circuit (10 or 15-minute clock, counts full circuits, suggests more reps when ready, counts as that day's workout) with a list in History.
- Built: hosting on GitHub Pages, Home Screen icon, opening offline.
- Built, awaiting approval: History (month and year calendar, missed days, best set per exercise over time, circuits) and backup (save a copy through the share sheet, restore that only adds what's missing, a reminder on Home at most once a week).
- Not built: run log, quick stretch, onboarding.

## Saved data
Everything is in `localStorage` under `coach.*`. `coach.logs` holds finished workouts; never change its shape without reading the old one. A backup file is JSON with `app`, `version`, `savedAt`, `settings` and `logs`; raise `version` in `src/copies.ts` if older apps could no longer read it.
