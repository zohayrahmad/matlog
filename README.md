# Mat Log

Your no-gi BJJ coach between classes. A static web app with no build step, served by GitHub Pages, installable on your phone and fully offline.

**Live app:** https://zohayrahmad.github.io/matlog/

## The loop
**Plan → Train → Debrief → Adjust.** Every screen serves it.

- **Today.** A training card first: this week against your target, the days, and 12 weeks of mat time with your blue belt %. Then the coach's #1 priority with the evidence behind it. A brief for your next class: a warm-up drill, what to hunt and a positional round to ask for. Your camp, your week and coach notes.
- **Debrief.** Three taps (how it went → confirm length and rounds → save), or say it and the form fills itself. Optional:
  - rounds by partner level (higher, similar, newer × won, even, lost);
  - what went well and what held you back;
  - taps both ways;
  - a camp check with positional reps;
  - a body check.
- **Coach.** Ranks priorities from what happens on the mat:
  - submissions against you, grouped by the skill that would have stopped them;
  - struggles, weighted down when you tick many at once;
  - positional rounds, comp losses and recurring injuries.

  Recent sessions count more. It also calls out where your ratings disagree with the mat, and what's going well.
- **Camps.** Two-week blocks on one theme, with objectives measured from your debriefs. These cover sessions, fewer taps, positional reps, the camp drill, study and landing it live. Each camp ends in a review and a proposal for the next one, and can build towards a competition.
- **Study.** Instructional topics per area, linked as YouTube searches so they never go stale. Log one takeaway and it shows up in your next brief.
- **Game.** Your move numbers up front (blue-belt core progress, known, in rolls, reliable, library size). The library is grouped by position with progress per group, a blue-belt-core / all-moves switch, search and level filters, plus two-tap ratings with history and undo. Also a map of your game coloured by evidence (leak, shaky, working), and area pages with coaching points, moves and study.
- **Journey.**
  - **Blue belt:** a readiness gauge with four pillars:
    - mat time against ~300h;
    - technique, from your 24 checks (capped where the mat disagrees) plus the 69 blue-belt core moves;
    - live rounds, weighted to higher belts;
    - consistency against 3 a week.

    It also lists six concrete gates, your fastest levers and a dated projection. The benchmarks are about 2.3 years on average from white to blue (Gold BJJ survey) and 250–400 mat hours typically.
  - **Training:** sessions per week, rounds by partner, submissions and body.
  - **Record:** camps, competitions and the printable coach report.
- **Schedule.** Class times drive the brief, planned days and the after-class debrief prompt. Export them to your calendar (`.ics`) with reminders.

## Your data
- Everything stays on the device in `localStorage` under `matlog_v1`, the same key as every earlier version. Nothing is uploaded.
- **Schema 5, additive only.** 3.0 reads 2.0 saves in place and never drops or renames a field. New data lives in new fields: `camps`, `study`, `settings.schedule` and `session.camp`.
- Before its first write, 3.0 keeps the exact previous bytes in `matlog_v1_pre_v3app`. Restores show a preview first and keep the previous save in `matlog_v1_before_restore`. Settings → Your data lists every recovery copy.
- `tests/compat.test.mjs` runs Mat Log 2.0's own validator (copied verbatim into `tests/legacy/`) against everything 3.0 writes, so you can always roll back.
- Retired from the interface but kept in your data: Move Web routes (`routeBook`), Home layout (`settings.home`), focus items (now offered as camp themes), 2.0 drafts, and credits and rating history (still shown on moves).

## Install
1. Open the live link in Safari (iPhone) or Chrome (Android).
2. Share → **Add to Home Screen**.
3. Updates arrive the next time you open it online.

## Code
| Path | Purpose |
|---|---|
| `index.html`, `styles/app.css`, `fonts/` | Shell, Fight Card design system (Night and Day), self-hosted OFL fonts |
| `src/core/` | Pure, Node-tested logic: `coach`, `camps`, `schedule`, `parse` (voice), `readiness`, `stats`, `store`/`ops` (persistence), `catalogue` (ported 2.0 curriculum and rubric), `areas` (coaching knowledge) |
| `src/ui/` | Preact + htm screens and sheets |
| `src/vendor/preact-htm.js` | Preact + hooks + htm (MIT), one file, no build |
| `sw.js` | Offline precache (fresh on install), network-first with revalidation |
| `design/` | The four home-screen directions and the scored evaluation |

Run `npm test` (Node 18+). There are no dependencies. When you add a file the app needs offline, add it to `PRECACHE` in `sw.js` and bump `CACHE`. A test fails if you forget.
