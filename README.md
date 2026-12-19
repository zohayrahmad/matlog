# Mat Log

A personal no-gi BJJ training log, including wrestling and stand-up. It's a static web app with no build step, served by GitHub Pages and installable on your phone.

**Live app:** https://zohayrahmad.github.io/matlog/

## Install on your phone
1. Open the live link in Safari (iPhone) or Chrome (Android).
2. Share → **Add to Home Screen**.
3. On a new device, tap **Restore backup** to preview your JSON before replacing local records. Existing installs upgrade in place.

After that, updates merged into `main` arrive automatically the next time you open the app online, and your data stays put. It also works offline.

## What's in it
- **Home.** Use Customise Home to pin, reorder and hide sections. Targets and training days are optional. Training today shows a cue without creating a log. Update moves opens the independent technique editor.
- **Mat Coach.** Open a finding to see its sources and pin, dismiss or resolve it. Repeated struggles require three of the last six confirmed no-gi sessions within 60 days. Named submissions against you must appear in two distinct sessions among the last six. Coach choices, schedules and layout live in `settings.home`. Findings are rebuilt locally.
- **Live time.** After choosing rounds, tap a length or enter minutes and seconds. Add another length increases the count. Split one shortens a round without changing the count. Tap the live total in Performance to check coverage or edit the source sessions.
- **Journey.** Select a day, browse months, or search across sessions, techniques and taps. Tap a result to edit it. Weeks start on Monday in local time. Career timeline shows personal records, milestones and optional levels. Wrapped opens the annual recap.
- **Quick log.** Select a format and log only what you remember. Leave counts blank when unknown. None means no rolls. Partial counts are lower bounds. A suggested time or round count is saved only when tapped. After three known values, the app suggests median minutes and the most common full round count from the last five confirmed no-gi sessions of that format.
- **Taps and technique updates.** Name an unnamed tap in place to avoid counting it twice. Tagging a technique or marking live use never changes proficiency. An explicit rating saves with the session. Undo on the confirmation reverses the whole save. Deleting the log later removes its taps and detaches its assessment links while keeping intentional ratings.
- **Drafts.** Close and reopen + Log to resume. Reopen a session in Journey to resume its edits. Drafts are local to this device in `matlog_v1_session_drafts` and stay outside backup files. Restore asks before discarding them.
- **Legacy blue belt assessment.** The original model uses mat time, skills, historical live results and consistency. Open it at the end of Development. Its historical formula remains separate from the current benchmark. The legacy assessment includes a checklist and a projected mat-time benchmark. Unassessed moves are excluded from averages.
- **Drill queue.** Partner and solo drills with a timer and screen wake lock where supported.
- **Competition mode.** Set a division, rules link, reminder and pinned web path alongside the countdown, optional checklist, weigh-ins and match history. Removing the path leaves the event intact.
- **Coach report.** A one-page summary to share or print as a PDF.
- **Move web.** Choose a stem, position and move. Plain lines group moves. Solid arrows mark saved links and dashed arrows show possibilities. Use ＋ to build, Find for search and List for a gesture-free view. Live filters to stages 3–4. Explore includes unrated suggestions. Pin a move or star a saved landing. Game plans keeps earlier choices. Edits never rate a move.
- **Library.** Search Core, All or Wishlist by alias, position and stage. Tap a technique to rate, inspect its mapping or see its landings. Custom techniques can stay unplaced.
- **Performance.** Development opens the weighted checks and Athlete DNA. Tap an area to review three checks and their evidence. Training offers weekly and monthly reviews, 30/90-day and lifetime analytics and annual recaps. Use the rolling table in Log to record any subset of rounds. Only a confirmed total sets full volume.
- **Blue belt benchmark.** Each area has three equally weighted checks. The highest qualifying stage earns its fraction of four. Unknown leaves the check open. Only show the weighted index once 80% of the weight and all eight areas are represented. The upper bound adds the weight still open. The model is personal and has no authority over promotion.

## Phase 2 catalogue audit

There are 179 distinct mapped techniques across 50 positions including the finish, 69 in Blue Belt Core. All 24 checks have Core options. The library also preserves 15 concepts and the original bridge movement (f2, related to e1) outside the technique count. Core entries have short cues. Wider coverage is metadata only. Compound historical labels retain their IDs and original ratings. Some graph labels narrow the specific example, such as the mount arm triangle on t3. A destination is a possible landing.

Thirteen links need confirmation because they describe multiple skills, a partial response or a context-dependent result. They are f1, d2, d5, d6, o8, p1, p4, p8, t3, l8, st5, r17 and r18. In particular, grip retention alone cannot certify arm defence. A lower-body response needs explicit confirmation of recognition and safety. Advanced leg attacks are outside Core. Instructors should review the individual mappings, routes and cues for their own curriculum.

Scope references reviewed in December 2026 include the [Apex MMA no-gi beginner syllabus](https://www.apexmma.com.au/Syllabus/apex_mma_nogi_beginner.pdf) for hand fighting, takedowns, pins, escapes and sweeps, and [Academy Jiu-Jitsu’s adult blue belt syllabus](https://academyjiujitsu.com.au/docs/AJJ-Adult_Blue_Belt.pdf) for transferable positional and situational skills. Neither source validates the app’s weights, individual routes or every cue.

## Data
- Everything lives on the device (`localStorage`, key `matlog_v1`). Nothing is sent anywhere.
- **Settings → Back up** saves a JSON file to Files or iCloud. Keep a separate copy in case you lose your phone or clear site data.
- Schema 5 reads older full-state backups from versions 1–4. Device upgrades preserve the original JSON in `matlog_v1_pre_v5`. Restores preview changes and keep the previous save in `matlog_v1_before_restore`. Numbered copies preserve earlier snapshots. Review them in Settings → Your data. If storage is full, keep site data and free space elsewhere.
- Ratings remain at `moves[id].state` from 0 (Unknown) to 4 (Reliable). A rating of 3 means In rolls. Migration adds no achievement dates. Optional `moves[id].ratingHistory` is ordered oldest first. Each entry stores the move ID, local date, prior and new values, kind, source and optional session ID. Undo retracts the latest entry. When interpreting progress, exclude corrections and the entries they correct, resets and first assessments. Sessions without explicit discipline are marked unknown. Confirm them together only if all were no-gi.

## Phase 3 handover

The Phase 2 baseline is `d3917e4`. Opening an existing schema 5 save requires no new conversion. New fields are optional.

- Keep schema 5 additive. A Phase 1 save is extended in memory. Before the first normal write its exact bytes go to `matlog_v1_pre_phase2` with numbered copies when needed. Settings can preview recovery copies. Restore replaces the full state after validation. Never merge two copies of a session grid.
- `routeBook.edges` stores explicit source, technique and landing triples. Keep `gameplan` preferences and custom `placement` separate from inferred suggestions. `moves[id].credit` holds an optional confirmation, exclusion or instructor substitution. A rating change invalidates instructor corroboration of the prior stage. The mapping remains.
- Derive the current view with `development()`. Reuse `CHECKS`, `developmentTrend()` and `styleProfile()`. Compare the same evidence under one rubric. Older undated baselines do not establish a change date. White belt promotions capture `promotions[].blueAssessment` at the time of recording. Never apply that index to a later rank.
- `session.rolls` is the only rolling grid. `spars` is independent. `liveMoves` supports confidence and style without changing stages. Preserve Coach decisions under `settings.home`.

- `routeBook.positions`, `attached`, `pins` and `hidden` customise the projection. Only `chains` confirms that a pair of saved transitions belongs together. Deleting a transition prunes invalid pairs. Competition `webPath` references resolve only against current saved paths.
- `roundTiming.seconds` applies to the remaining rounds after subtracting `extra` groups of `{count, seconds}` from `spars`. Live time is part of class time. Missing lengths remain unknown. A historical positive `sparMins` may have been a default, so totals flag these calculations and never use them for suggestions. A null override clears the length without removing the original field.
- `periodStats` uses confirmed no-gi sessions and an exclusive end date. Career XP is rebuilt by ID with 10 per session, 20 per first linked live check and 30 per event with matches. One level takes 100 XP. `settings.hideXP` controls visibility. No XP for victories, taps or building the web.

## Release checks

1. Keep an exported backup from the existing installation before upgrading. Compare session counts, notes, ratings, custom moves, favourite paths and both assessments after restore on a separate test origin.
2. Run `npm test`. Check both themes in Safari and installed mode on an iPhone at the intended `/matlog/` path. Verify a cache upgrade to `matlog-v18`, an offline relaunch, web gestures and mixed-time editing. Verify the keyboard and safe areas on the physical device.
3. After review, publish the development branch for a pull request into `main`. Merging updates GitHub Pages. Refresh online, confirm the new cache, then repeat the offline check. Keep the original export and avoid clearing site data.

## Code
| File | Purpose |
|---|---|
| `index.html` | App shell |
| `css/app.css` | Design system (dark and light) |
| `js/data.js` | Curriculum, tags, readiness model constants |
| `js/catalogue.js`, `js/routes.js` | Canonical positions, directed possibilities, map and connection edits |
| `js/development.js`, `js/intelligence.js` | Versioned rubric, evidence, trends, DNA and check review |
| `js/web.js`, `js/webview.js` | Move web projection, graph, list and touch controls |
| `js/rounds.js`, `js/livetime.js` | Aggregate grid, precise lengths and coverage |
| `js/career.js` | Reports, annual summaries, milestones and XP |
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
