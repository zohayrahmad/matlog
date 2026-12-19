# Mat Log

A personal BJJ training log. It's a static web app with no build step, served by GitHub Pages and installable on your phone.

**Live app:** https://zohayrahmad.github.io/matlog/

## Install on your phone
1. Open the live link in Safari (iPhone) or Chrome (Android).
2. Share → **Add to Home Screen**.
3. First launch: tap **Restore backup** and pick your latest `matlog-backup-*.json`. You only do this once.

After that, updates merged into `main` arrive automatically the next time you open the app online, and your data stays put. It also works offline.

## What's in it
- **30-second log.** Tap through session type, length, rounds, how the rolls went and energy. Or tap **Say it** and describe the session: Mat Log fills in length, rounds, taps, what to work on, moves and injuries from your words. Optional extras: who you rolled with (higher, similar or newer, and who won), positional rounds, focus check-ins, a tap tally and notes.
- **Blue belt readiness.** A score built from mat time, skill, live performance and consistency, using widely shared standards. Real results from positional rounds and rolls override self-ratings once there's enough data. The legacy assessment includes a checklist and a projected mat-time benchmark. Unassessed moves are excluded from averages.
- **Drill queue.** 10-minute partner or solo queues built from your weak spots, with a timer that keeps the screen awake.
- **Competition mode.** A countdown with a prep plan by phase, A-game rehearsal from your game plan, weigh-ins and a match log.
- **Coach report.** A one-page summary to share or print as a PDF.
- **Game plan.** Go-to moves from 12 key positions. **Game** opens the searchable library. Tap a technique and then a stage to rate it, independently of a session. Notes, links and dated changes are available in the same editor.
- **Review.** Week or month vs the period before, with a generated plan and your intention for next week.
- **Weekly target and streak.** It suggests ramping up once your current target holds for 4 weeks.

## Data
- Everything lives on the device (`localStorage`, key `matlog_v1`). Nothing is sent anywhere.
- **Settings → Back up** saves a JSON file to Files or iCloud. It's insurance against losing the phone; you don't need it for updates.
- Schema 5 reads older full-state backups from versions 1–4. Device upgrades preserve the original JSON in `matlog_v1_pre_v5`. Restores preview changes and keep the previous save in `matlog_v1_before_restore`. Numbered copies preserve earlier snapshots. Review them in Settings → Your data. If storage is full, keep site data and free space elsewhere.
- Ratings remain at `moves[id].state` from 0 (Unknown) to 4 (Reliable). A rating of 3 means In rolls. Migration adds no achievement dates. Optional `moves[id].ratingHistory` is ordered oldest first. Each entry stores the move ID, local date, prior and new values, kind, source and optional session ID. Undo retracts the latest entry. When interpreting progress, exclude corrections and the entries they correct, resets and first assessments. Sessions without explicit discipline are marked unknown. Confirm them together only if all were no-gi.

## Code
| File | Purpose |
|---|---|
| `index.html` | App shell |
| `css/app.css` | Design system (dark and light) |
| `js/data.js` | Curriculum, tags, readiness model constants |
| `js/store.js` | Storage, migration, date helpers |
| `js/analytics.js` | Readiness, streaks, reviews, insights (pure functions) |
| `js/charts.js` | SVG/HTML charts |
| `js/ui.js`, `js/screens.js` | Screens and sheets |
| `js/tools.js` | Drill queue, competition mode, coach report |
| `js/main.js` | Actions, input binding, startup |
| `sw.js` | Offline support and auto-updates |

Run the tests with `npm test` (Node 18+). There are no dependencies.

When you change any JS or CSS, bump the `?v=` query in `index.html` and the list in `sw.js` together with `CACHE`.
