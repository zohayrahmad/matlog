# Mat Log

A personal BJJ training log. It's a static web app with no build step, served by GitHub Pages and installable on your phone.

**Live app:** https://zohayrahmad.github.io/matlog/

## Install on your phone
1. Open the live link in Safari (iPhone) or Chrome (Android).
2. Share → **Add to Home Screen**.
3. On a new device, tap **Restore backup** to preview your JSON before replacing local records. Existing installs upgrade in place.

After that, updates merged into `main` arrive automatically the next time you open the app online, and your data stays put. It also works offline.

## What's in it
- **Home.** Use Customise Home to pin, reorder and hide sections. Targets and training days are optional. Training today shows a cue without creating a log. Update moves opens the independent technique editor.
- **Mat Coach.** Open a finding to see its sources and pin, dismiss or resolve it. Repeated struggles require three of the last six confirmed no-gi sessions within 60 days. Named submissions against you must appear in two distinct sessions among the last six. Coach choices, schedules and layout live in `settings.home`. Findings are rebuilt locally.
- **Journey.** Select a day, browse months, or search across sessions, techniques and taps. Tap a result to edit it. Weeks start on Monday in local time.
- **Quick log.** Select a format and log only what you remember. Leave counts blank when unknown. None means no rolls. Partial counts are lower bounds. A suggested time or round count is saved only when tapped. After three known values, the app suggests median minutes and the most common full round count from the last five confirmed no-gi sessions of that format.
- **Taps and technique updates.** Name an unnamed tap in place to avoid counting it twice. Tagging a technique or marking live use never changes proficiency. An explicit rating saves with the session. Undo on the confirmation reverses the whole save. Deleting the log later removes its taps and detaches its assessment links while keeping intentional ratings.
- **Drafts.** Close and reopen + Log to resume. Reopen a session in Journey to resume its edits. Drafts are local to this device in `matlog_v1_session_drafts` and stay outside backup files. Restore asks before discarding them.
- **Legacy blue belt assessment.** The original model uses mat time, skills, historical live results and consistency. It is separate from any future assessment. The legacy assessment includes a checklist and a projected mat-time benchmark. Unassessed moves are excluded from averages.
- **Drill queue.** Partner and solo drills with a timer and screen wake lock where supported.
- **Competition mode.** A countdown with a prep plan by phase, A-game rehearsal from your game plan, weigh-ins and a match log.
- **Coach report.** A one-page summary to share or print as a PDF.
- **Game plan.** Go-to moves from 12 key positions. **Game** opens the searchable library. Tap a technique and then a stage to rate it, independently of a session. Notes, links and dated changes are available in the same editor.
- **Performance.** Review confirmed no-gi training by week or month, follow links to all logs, and save a personal review. Missing time and rounds have separate coverage counts. Weekly comparisons use complete periods with at least four confirmed sessions each.

## Data
- Everything lives on the device (`localStorage`, key `matlog_v1`). Nothing is sent anywhere.
- **Settings → Back up** saves a JSON file to Files or iCloud. Keep a separate copy in case you lose your phone or clear site data.
- Schema 5 reads older full-state backups from versions 1–4. Device upgrades preserve the original JSON in `matlog_v1_pre_v5`. Restores preview changes and keep the previous save in `matlog_v1_before_restore`. Numbered copies preserve earlier snapshots. Review them in Settings → Your data. If storage is full, keep site data and free space elsewhere.
- Ratings remain at `moves[id].state` from 0 (Unknown) to 4 (Reliable). A rating of 3 means In rolls. Migration adds no achievement dates. Optional `moves[id].ratingHistory` is ordered oldest first. Each entry stores the move ID, local date, prior and new values, kind, source and optional session ID. Undo retracts the latest entry. When interpreting progress, exclude corrections and the entries they correct, resets and first assessments. Sessions without explicit discipline are marked unknown. Confirm them together only if all were no-gi.

## Code
| File | Purpose |
|---|---|
| `index.html` | App shell |
| `css/app.css` | Design system (dark and light) |
| `js/data.js` | Curriculum, tags, readiness model constants |
| `js/store.js` | Storage, migration, date helpers |
| `js/sessions.js`, `js/logger.js` | Session transactions, drafts, learned defaults and quick log |
| `js/analytics.js` | Legacy readiness, streaks and reviews |
| `js/coach.js`, `js/home.js` | Evidence rules, dashboard preferences, Home and Coach |
| `js/journey.js` | Calendar, history filters and search |
| `js/charts.js` | SVG/HTML charts |
| `js/ui.js`, `js/screens.js` | Screens and sheets |
| `js/tools.js` | Drill queue, competition mode, coach report |
| `js/main.js` | Actions, input binding, startup |
| `sw.js` | Offline support and auto-updates |

Run the tests with `npm test` (Node 18+). There are no dependencies.

When you change any JS or CSS, bump the `?v=` query in `index.html` and the list in `sw.js` together with `CACHE`.
