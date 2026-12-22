/* A synthetic, deterministic schema-5 save shaped like a real 2.0 install:
   legacy v1 sessions, 2.0 fields (rollFeel, worked, roundTiming, logRevision,
   tapCoverage, liveMoves), rating history, credits, a comp and Home settings.
   No real training data lives in this repository. */
export function fixture() {
  const sessions = [];
  let n = 0;
  const add = (date, extra) => sessions.push({
    id: `ses_fx_${++n}`, discipline: 'nogi', date, type: 'class', minutes: 75, spars: 4, sparMins: null,
    rolls: {}, partners: [], positional: [], focus: {}, feel: null, mood: null, injury: '',
    workOn: [], workOnNote: '', notes: '', covered: '', moves: [], ...extra,
  });
  // v1-era sessions carried over through every migration
  add('2025-10-13', { minutes: 33, spars: 5, sparMins: 5, taught: 'Open mat', drilled: '', stuck: '', fix: '', legacy: { taught: 'Open mat', drilled: '', stuck: '', fix: '' }, type: 'open', covered: 'Open mat', notes: 'Open mat — sparring only.' });
  add('2026-05-12', { taught: 'Butterfly passing', drilled: '', stuck: 'Got stuck in half guard', fix: 'Stand up arm fighting', legacy: { taught: 'Butterfly passing', drilled: '', stuck: 'Got stuck in half guard', fix: 'Stand up arm fighting' }, workOn: ['half-guard', 'standup'], feel: 4, mood: 5, sparMins: 3 });
  // 2.0-era sessions
  add('2026-11-10', { workOn: ['guard-retention', 'open-guard'], injury: 'right arm fatigue pain', feel: 3, mood: 4, sparMins: 5, rolls: { higher: { loss: 2 }, peer: { even: 1 } } });
  add('2026-12-05', { type: 'open', spars: 5, sparMins: 5, workOn: ['guard-retention', 'leg-locks'], injury: 'Back of knee bone', notes: 'Breathing difficulties', rolls: { higher: { loss: 1 }, peer: { win: 2, even: 1 } } });
  add('2026-12-15', { workOn: ['standup', 'guard-retention', 'leg-locks', 'finishing'], injury: 'Left knee front and back bone', feel: 2, mood: 5, sparMins: 5, rolls: { higher: { loss: 3 } }, moves: ['g9', 'o8'] });
  add('2026-12-16', { minutes: 90, spars: 3, workOn: ['guard-retention', 'finishing', 'leg-locks'], rolls: { peer: { win: 1 }, newer: { win: 1 }, higher: { loss: 1 } }, roundsPartial: false, rollFeel: null, opponents: [], tapCoverage: 'partial', worked: [], workedNote: '', liveMoves: [], logRevision: 'ses_fx_rev_1' });
  add('2026-12-20', { minutes: 75, spars: 4, roundsPartial: false, rollFeel: 'strong', opponents: ['blue', 'purple', 'brown', 'white'], tapCoverage: 'partial', worked: ['guard-retention', 'passing', 'cardio'], workOn: ['standup', 'sweeps', 'finishing'], workedNote: '', workOnNote: 'Performed well against higher belts', liveMoves: [], roundTiming: { seconds: 300, extra: [] }, rolls: { peer: { even: 1 }, higher: { even: 2, loss: 1 } }, logRevision: 'ses_fx_rev_2' });
  add('2026-12-21', { minutes: null, spars: 4, roundsPartial: false, rollFeel: 'tough', tapCoverage: 'partial', worked: ['closed-guard', 'composure'], workOn: ['standup', 'sweeps', 'top-control', 'finishing'], workOnNote: 'Standup was poor today', notes: 'Top pressure needs to improve', covered: 'Turtle attacks', moves: ['b1'], liveMoves: [], roundTiming: { seconds: 300, extra: [] }, rolls: { newer: { win: 1, even: 1 }, peer: { loss: 1 }, higher: { loss: 1 } }, logRevision: 'ses_fx_rev_3' });
  sessions.sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
  const sid = d => sessions.find(s => s.date === d).id;
  const tap = (date, dir, sub, i = 0) => ({ id: `tap_${sid(date)}_${dir}_${sub}_${i}`, dir, sub, date, ts: Date.parse(date + 'T12:00:00'), sessionId: sid(date) });
  return {
    schemaVersion: 5, startedAt: 1757462400000, beltStartedAt: 1757462400000, belt: 'white', stripes: 0, promotions: [],
    moves: {
      e2: { state: 4, notes: '' }, g16: { state: 4, notes: '' }, l8: { state: 1, notes: '', credit: { key: 'legs', source: 'confirmed', date: '2026-12-20', level: 1, revision: 0 } },
      l1: { state: 4, notes: '' }, d1: { state: 3, notes: '' }, t1: { state: 4, notes: '' }, st1: { state: 4, notes: '' },
      g1: { state: 4, notes: '', ratingHistory: [{ moveId: 'g1', from: 3, to: 4, date: '2026-12-20', kind: 'progress', source: 'manual' }] },
      e3: { state: 1, notes: '', ratingHistory: [{ moveId: 'e3', from: 0, to: 1, date: '2026-12-20', kind: 'assessment', source: 'manual' }] },
      cm_1: { state: 3, notes: 'Keep elbows tight' },
    },
    customMoves: [{ id: 'cm_1', cat: 'Escapes', name: 'Turtle Defence' }],
    sessions,
    taps: [
      { id: 'tap_legacy_1', dir: 'in', sub: 'Rear Naked', pos: 'Back Control', opp: 'Partner', ts: 1780859868108, date: '2026-06-07' },
      tap('2026-12-05', 'in', 'ankle'), tap('2026-12-05', 'out', 'triangle'),
      tap('2026-12-15', 'in', 'ankle'), tap('2026-12-15', 'in', 'ankle', 1), tap('2026-12-15', 'in', 'armbar'),
      tap('2026-12-16', 'in', 'darce'), tap('2026-12-16', 'out', 'kimura'),
      tap('2026-12-20', 'in', 'ankle'), tap('2026-12-21', 'out', 'kneebar'), tap('2026-12-21', 'in', 'rnc'),
    ],
    focus: [{ id: 'f_1', theme: 'Open Guard', success: 'Consistent in rolls', attempts: 6, createdAt: 1777759093471 }],
    focusArchive: [], gameplan: {}, reviews: {},
    comps: [{ id: 'comp_1', name: 'Mat Masters 3', date: '2026-04-12', division: '-66kg', weightLimit: 66, notes: '', matches: [
      { result: 'loss', method: 'points', sub: null, score: '15-0', opponent: '', notes: '' },
      { result: 'loss', method: 'sub', sub: 'darce', score: '', opponent: '', notes: '' },
    ], weighIns: [], done: {} }],
    drillLog: [{ id: 'dr_1', date: '2026-12-18', mode: 'partner', items: ['Butterfly guard hook sweep'], moves: ['g13'] }],
    profile: { name: 'Test', gym: 'Test Academy' },
    goals: { perWeek: 4, rampTo: 4, rampDismissedAt: null },
    settings: { theme: 'dark', home: { order: ['week', 'coach'], hidden: [], pinned: [], days: [], decisions: { 'stage/g16': { status: 'resolved', refs: ['2026-12-20/3/1'], title: 'Guard retention', date: '2026-12-20' } }, trainingDate: '2026-12-21', skipDate: '' } },
    seen: { newMovesV3: false }, filter: 'all', lastBackupAt: 1797800000000,
  };
}

export const NOW = new Date(2026, 11, 22, 10, 0).getTime(); // Tue 22 Dec 2026, 10:00
