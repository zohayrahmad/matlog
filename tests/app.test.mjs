import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadApp } from './harness.mjs';

const NOW = new Date(2026, 9, 4, 18).getTime();   // Sun 4 Oct 2026, 6pm

// A v1-era save: free-text stuck/fix, no schemaVersion, seed-style ids.
const v1 = {
  startedAt: new Date(2025, 8, 10).getTime(),
  beltStartedAt: new Date(2025, 8, 10).getTime(),
  belt: 'white', stripes: 0,
  moves: { e2: { state: 4, notes: '' }, t1: { state: 3, notes: '' } },
  customMoves: [{ id: 'cm_1', cat: 'Escapes', name: 'Turtle Defence' }, { id: 'cm_2', cat: 'Open Guard (no-gi)', name: 'Shin-on-Shin Guard' }],
  sessions: [
    { id: 'ses_2', date: '2026-09-30', minutes: 90, spars: 4, sparMins: 5, taught: 'ankle locks', drilled: '', stuck: 'protecting my guard on bottom, finishing subs', fix: 'stand up still', mood: 4, notes: '' },
    { id: 'ses_1', date: '2026-06-07', minutes: 60, spars: 3, sparMins: 10, taught: 'Super Sunday Open Mat', drilled: '', stuck: 'Back taken', fix: '', mood: 3, notes: 'Rib injury affected session' },
    { id: 'seed_0', date: '2026-05-01', minutes: 50, spars: 3, sparMins: 5, taught: '', drilled: '', stuck: '', fix: '', mood: 0, notes: '' },
  ],
  taps: [{ id: 'tap_1', dir: 'in', sub: 'Rear naked', pos: 'Back', opp: 'x', ts: new Date(2026, 5, 7).getTime() }],
  focus: [{ id: 'f_1', theme: 'Guard passing', success: '', attempts: 9, createdAt: 1 }],
  reviews: [],
  filter: 'all',
};

const boot = (data = v1) => loadApp({ matlog_v1: JSON.stringify(data) }, NOW);

test('migration keeps every record and original text', () => {
  const app = boot();
  const s = app.run('state');
  assert.equal(s.schemaVersion, 5);
  assert.deepEqual(s.sessions.map(x => x.id), ['ses_2', 'ses_1', 'seed_0']);
  assert.equal(s.taps.length, 1);
  assert.equal(s.customMoves.length, 2);
  assert.equal(s.moves.e2.state, 4);
  assert.equal(s.sessions[0].legacy.stuck, 'protecting my guard on bottom, finishing subs');
  assert.equal(s.sessions[0].legacy.fix, 'stand up still');
  assert.ok(app.store.matlog_v1_pre_v5, 'pre-upgrade copy saved');
});

test('legacy stuck/fix text becomes structured tags', () => {
  const s = boot().run('state');
  assert.deepEqual(s.sessions[0].workOn.sort(), ['finishing', 'guard-retention', 'standup']);
  assert.deepEqual(s.sessions[1].workOn, ['back-defence']);
  assert.equal(s.sessions[1].type, 'open');
  assert.equal(s.sessions[1].injury, 'Rib');
  assert.equal(s.sessions[0].workOnNote, 'protecting my guard on bottom, finishing subs → stand up still');
});

test('migration is idempotent', () => {
  const app = boot();
  const once = app.run('JSON.stringify(state)');
  const twice = app.run('JSON.stringify(migrate(JSON.parse(JSON.stringify(state))))');
  assert.equal(once, twice);
});

test('unreadable storage is parked, not overwritten', () => {
  const app = loadApp({ matlog_v1: '{not json' }, NOW);
  assert.equal(app.run('state.sessions.length'), 0);
  assert.ok(Object.keys(app.store).some(k => k.startsWith('matlog_v1_unreadable')));
});

test('fresh install has no sample sessions', () => {
  assert.equal(loadApp({}, NOW).run('state.sessions.length'), 0);
});

test('submission names normalise', () => {
  const app = boot();
  const n = x => app.run(`normalizeSub(${JSON.stringify(x)})`);
  assert.equal(n('Rear Naked'), 'rnc');
  assert.equal(n('RNC'), 'rnc');
  assert.equal(n('arm triangle'), 'armtri');
  assert.equal(n('Triangle'), 'triangle');
  assert.equal(n('Straight Ankle Lock'), 'ankle');
  assert.equal(n('Arm bar'), 'armbar');
  assert.equal(n('inside heel hook'), 'heelhook');
  assert.equal(n('something odd'), 'other');
});

test('readiness stays in range and responds to inputs', () => {
  const app = boot();
  app.run('state.moves.e1.state = 1');
  const r0 = app.run('calcReadiness()');
  assert.ok(r0.pct >= 0 && r0.pct <= 100);
  assert.equal(r0.pillars.find(p => p.id === 'live').score, null, 'no feel ratings -> live pillar excluded');
  // rating every core move "reliable" should move skill to 100%
  app.run(`READINESS.domains.forEach(d => d.moves.forEach(id => state.moves[id].state = 4))`);
  const r1 = app.run('calcReadiness()');
  assert.equal(Math.round(r1.pillars.find(p => p.id === 'skill').score * 100), 100);
  assert.ok(r1.pct > r0.pct);
});

test('week streak counts completed weeks and ignores the unfinished one', () => {
  const app = boot({ ...v1, sessions: [
    { id: 'a', date: '2026-09-29', minutes: 60 },                                   // this week: 1 (not met yet)
    { id: 'b', date: '2026-09-22', minutes: 60 }, { id: 'c', date: '2026-09-24', minutes: 60 }, // met
    { id: 'd', date: '2026-09-15', minutes: 60 }, { id: 'e', date: '2026-09-17', minutes: 60 }, // met
    { id: 'f', date: '2026-09-08', minutes: 60 },                                   // not met
  ] });
  assert.equal(app.run('weekStreak()'), 2);
  assert.equal(app.run('currentWeek().count'), 1);
});

test('weeks run Monday to Sunday in local time', () => {
  const app = boot();
  assert.equal(app.run("weekStart('2026-10-04')"), '2026-09-28');
  assert.equal(app.run("weekStart('2026-09-28')"), '2026-09-28');
  assert.equal(app.run("addMonths('2026-01-31', 1)"), '2026-02-01');
});

test('monthly review compares with the previous month', () => {
  const app = boot();
  const r = app.run("buildReview('month', '2026-06-15')");
  assert.equal(r.cur.count, 1);
  assert.equal(r.prev.count, 1);
  assert.ok(r.plan.length >= 2);
  assert.equal(r.taps.caughtBy[0][0], 'rnc');
});

test('historical discipline retained outside the no-gi catalogue, categories renamed', () => {
  const app = boot({ ...v1, sessions: [{ ...v1.sessions[0], gi: 'gi' }] });
  const s = app.run('state');
  assert.equal(s.sessions[0].gi, 'gi');
  assert.equal(s.sessions[0].discipline, 'gi');
  assert.equal(s.customMoves.find(m => m.id === 'cm_2').cat, 'Open guard');
  const src = app.run('JSON.stringify([CURRICULUM, CATEGORIES, WORK_TAGS, SESSION_TYPES, READINESS.domains])');
  assert.doesNotMatch(src, /\bgi\b|no-gi|nogi/i);
});

test('voice/text summary fills the form', () => {
  const app = boot();
  const { patch } = app.run(`parseSessionText("90 minute class, five rounds of 6 minute rounds. We drilled knee cut passing. Got smashed, caught by a heel hook twice, I caught someone with a triangle. Struggled with guard retention and got gassed. Knee is a bit sore.")`);
  assert.equal(patch.minutes, 90);
  assert.equal(patch.spars, 5);
  assert.equal(patch.sparMins, 6);
  assert.equal(patch.feel, 1);
  assert.deepEqual(patch.tapsIn, { heelhook: 2 });
  assert.deepEqual(patch.tapsOut, { triangle: 1 });
  assert.ok(patch.workOn.includes('guard-retention'));
  assert.ok(patch.moves.includes('p1'));
  assert.equal(patch.injury, 'Knee');
  const p2 = app.run(`parseSessionText("open mat, an hour and a half, 8 rolls, felt competitive").patch`);
  assert.equal(p2.type, 'open');
  assert.equal(p2.minutes, 90);
  assert.equal(p2.spars, 8);
  assert.equal(p2.feel, 3);
});

test('rolls by level score against blue-belt benchmarks', () => {
  const app = boot({ ...v1, sessions: [
    { id: 'r1', date: '2026-10-01', minutes: 60, rolls: { peer: { win: 2, even: 2 }, newer: { win: 3 }, higher: { even: 1, loss: 2 } } },
  ] });
  const r = app.run("rollStats(state.sessions)");
  assert.equal(r.peer.n, 4);
  assert.equal(r.peer.score, 0.75);            // 2 wins + half of 2 evens
  assert.equal(r.higher.score, 1 / 3);         // even vs higher counts as success
  const live = app.run('calcReadiness().pillars.find(p => p.id === "live").score');
  assert.ok(live > 0.9, 'live pillar uses roll results');
  const chk = app.run('calcReadiness().checklist.find(c => c.label === "Competitive with peers")');
  assert.equal(chk.status, 2);
});

test('positional rounds override self-rating once there are 5+ reps', () => {
  const sessions = [{ id: 'p1', date: '2026-10-01', minutes: 60, positional: [
    { pos: 'mount-bottom', result: 'loss' }, { pos: 'mount-bottom', result: 'loss' }, { pos: 'mount-bottom', result: 'loss' },
    { pos: 'mount-bottom', result: 'loss' }, { pos: 'mount-bottom', result: 'loss' },
  ] }];
  const app = boot({ ...v1, sessions });   // e2 self-rated "reliable"
  const item = app.run('calcReadiness().checklist.find(c => c.label === "Escape bottom mount")');
  assert.equal(item.status, 0, 'failing every escape beats a "reliable" self-rating');
  const esc = app.run('domainScores().find(d => d.id === "escapes")');
  assert.ok(esc.evidence && esc.pct < esc.selfPct);
});

test('drill queue is built from weak spots and logs practice', () => {
  const app = boot();
  const partner = app.run("drillQueue('partner')");
  assert.ok(partner.length >= 3 && partner.length <= 5);
  assert.ok(partner.some(d => d.name.startsWith('Positional')));
  const solo = app.run("drillQueue('solo')");
  assert.ok(solo.every(d => d.secs > 0));
  app.run(`state.drillLog.push({ date: '2026-10-04', moves: ['e5'] })`);
  assert.equal(app.run('movePractice().e5.last'), '2026-10-04');
});

test('competition phases count down to the date', () => {
  const app = boot({ ...v1, comps: [{ id: 'c1', name: 'Open', date: '2026-10-20', matches: [{ result: 'win', method: 'sub', sub: 'rnc' }, { result: 'loss', method: 'points' }] }] });
  const ph = app.run("compPhase(upcomingComp())");
  assert.equal(ph.days, 16);
  assert.equal(ph.phase.label, 'Simulate');
  assert.deepEqual(app.run('compRecord()'), { win: 1, loss: 1, subs: 1, comps: 1 });
});

const v4 = {
  schemaVersion: 4,
  moves: {
    e1: { state: 0 }, e2: { state: 1 }, e3: { state: 2 }, st5: { state: 3 },
    st7: { state: 4, notes: 'Test', link: 'https://example.org/?t=25', retired: true },
    cm_7: { state: 2 }, retired: { state: 3, notes: 'Unmapped' },
  },
  customMoves: [{ id: 'cm_7', cat: 'Escapes', name: 'Test escape' }],
  sessions: [
    { id: 'a', date: '2026-09-30', moves: ['cm_7', 'retired'], gi: 'gi', archived: { example: true } },
    { id: 'b', date: '2026-09-29', gi: 'nogi', spars: 0 },
    { id: 'c', date: '2026-09-28', notes: 'No evidence', spars: null },
  ],
  taps: [
    { id: 't1', dir: 'out', sub: 'rnc', sessionId: 'a', date: '2026-09-30' },
    { id: 't2', dir: 'in', sub: 'other', sessionId: 'b', date: '2026-09-29', extra: 1 },
    { id: 't3', dir: 'in', sub: 'armbar', date: null },
  ],
  promotions: [{ date: '2026-01-21', belt: 'white', stripes: 1 }],
  goals: { perWeek: 2, rampTo: 4, rampDismissedAt: null },
  settings: { theme: 'dark', unknown: 1 },
  gameplan: { standing: { moves: ['st5'] } },
  reviews: { week: { note: 'Test review' } },
  comps: [{ id: 'comp1', name: 'Example', date: '2025-08-22', matches: [{ result: 'win' }], weighIns: [], done: {} }],
  extra: { retired: ['abc'] },
};

test('v4 preserves exact original, every level, unmapped moves, fields and unknown counts', () => {
  const raw = JSON.stringify(v4, null, 2);
  const app = loadApp({ matlog_v1: raw }, NOW);
  const migrated = app.run('state');
  assert.equal(app.store.matlog_v1_pre_v5, raw);
  assert.deepEqual(JSON.parse(app.store.matlog_v1), migrated);
  assert.deepEqual(app.run('STATE_LABELS'), ['Unknown', 'Learning', 'Drilling', 'In rolls', 'Reliable']);
  for (const [id, m] of Object.entries(v4.moves)) assert.deepEqual(migrated.moves[id], m);
  for (const k of Object.keys(v4).filter(k => !['sessions', 'moves', 'schemaVersion'].includes(k))) assert.deepEqual(migrated[k], v4[k], k);
  for (const [i, s] of v4.sessions.entries()) {
    for (const [key, value] of Object.entries(s)) assert.deepEqual(migrated.sessions[i][key], value);
  }
  assert.deepEqual(migrated.sessions.map(s => s.discipline), ['gi', 'nogi', 'unknown']);
  assert.deepEqual(migrated.sessions.map(s => s.spars), [null, 0, null]);
  const again = loadApp(app.store, NOW);
  assert.deepEqual(again.store, app.store);
  assert.deepEqual(again.run('state'), migrated);
  app.run('confirmUnknownSessions()');
  assert.deepEqual(app.run('state.sessions.map(disciplineOf)'), ['gi', 'nogi', 'nogi']);
  assert.equal(app.store.matlog_v1_before_restore, again.store.matlog_v1);
});

test('preview is read-only, repeated replacement never merges, and exports round-trip', () => {
  const app = boot();
  const initial = { ...app.store };
  const preview = app.run('prepareBackup(' + JSON.stringify(JSON.stringify(v4)) + ')');
  assert.deepEqual(app.store, initial);
  assert.equal(app.run('state.sessions[0].id'), 'ses_2');
  app.run('restoreBackup(' + JSON.stringify(preview.data) + ')');
  assert.equal(app.store.matlog_v1_before_restore, initial.matlog_v1);
  const saved = app.run('JSON.stringify(state)');
  app.run('restoreBackup(prepareBackup(JSON.stringify(state)).data)');
  assert.equal(app.run('JSON.stringify(state)'), saved);
  assert.equal(app.store.matlog_v1_before_restore, initial.matlog_v1);
  assert.deepEqual(JSON.parse(saved), preview.data);
  app.run('restoreBackup(prepareBackup(localStorage.getItem(RESTORE_COPY)).data)');
  assert.equal(app.store.matlog_v1, initial.matlog_v1);
  assert.equal(app.store.matlog_v1_before_restore_1, saved);
});

test('invalid, future and duplicate saves remain untouched and cannot be saved over', () => {
  for (const raw of ['{', '{}', ...[
    { ...v4, schemaVersion: 99 },
    { ...v4, sessions: [v4.sessions[0], v4.sessions[0]] },
    { ...v4, moves: { e1: { state: 5 } } },
    { ...v4, sessions: [{ id: 'bad', date: '2026-02-30' }] },
    { ...v4, taps: {} },
  ].map(d => JSON.stringify(d))]) {
    const app = loadApp({ matlog_v1: raw }, NOW);
    assert.ok(app.run('startupError'));
    assert.equal(app.run('saveState()'), false);
    assert.equal(app.store.matlog_v1, raw);
    if (raw !== '{') assert.deepEqual(Object.keys(app.store), ['matlog_v1']);
    const other = boot();
    const original = { ...other.store };
    assert.throws(() => other.run('prepareBackup(' + JSON.stringify(raw) + ')'));
    assert.deepEqual(other.store, original);
  }
});

test('quota failure at either write keeps device and restore state unchanged', () => {
  for (const failKey of ['matlog_v1', 'matlog_v1_pre_v5']) {
    const raw = JSON.stringify(v4);
    const app = loadApp({ matlog_v1: raw }, NOW, failKey);
    assert.ok(app.run('startupError'));
    assert.equal(app.store.matlog_v1, raw);
    assert.equal(app.run('saveState()'), false);
  }
  for (const failKey of ['matlog_v1', 'matlog_v1_before_restore']) {
    const app = boot();
    const before = app.store.matlog_v1;
    const write = app.ctx.localStorage.setItem;
    app.ctx.localStorage.setItem = (k, v) => { if (k === failKey) throw Error('quota'); write(k, v); };
    assert.throws(() => app.run('restoreBackup(' + JSON.stringify(v4) + ')'));
    assert.equal(app.store.matlog_v1, before);
    assert.equal(app.run('JSON.stringify(state)'), before);
  }
});

test('older reviews survive and a pre-existing safety copy is never overwritten', () => {
  const raw = JSON.stringify({ ...v1, schemaVersion: 2, reviews: [{ example: true }] });
  const app = loadApp({ matlog_v1: raw, matlog_v1_pre_v5: 'original' }, NOW);
  assert.equal(app.store.matlog_v1_pre_v5, 'original');
  assert.equal(app.store.matlog_v1_pre_v5_1, raw);
  assert.deepEqual(app.run('state.reviews[0]'), { example: true });
  app.store.matlog_v1 = 'changed in a different tab';
  assert.equal(app.run('saveState()'), false);
  assert.equal(app.store.matlog_v1, 'changed in a different tab');
});

test('legacy assessment excludes unknowns, separates coverage, and keeps the live threshold at 3', () => {
  const app = loadApp({}, NOW);
  assert.equal(app.run('calcReadiness().pct'), null);
  assert.equal(app.run('domainScores()[0].avg'), null);
  app.run('state.moves.e1.state = 2');
  assert.equal(app.run('domainScores()[0].avg'), 0.5);
  assert.equal(app.run('calcReadiness().assessed'), 1);
  assert.equal(app.run("countAt(['e1', 'e2'], 3)"), 0);
  app.run('state.moves.e1.state = 3; state.moves.e2.state = 4');
  assert.equal(app.run("countAt(['e1', 'e2'], 3)"), 2);
  assert.equal(app.run("countAt(['e1', 'e2'], 4)"), 1);
  assert.equal(boot(v4).run('calcReadiness().sessions'), 2);
});

test('manual ratings are independent, with undated baselines and no false improvements', () => {
  const app = boot(v4);
  const initial = app.run('state');
  assert.deepEqual(app.run("ratingHistory('st7')"), []);
  app.run("commitAssessment(withRating(state, 'e1', 3))");
  assert.deepEqual(app.run("ratingHistory('e1')"), [
    { moveId: 'e1', from: 0, to: 3, date: '2026-10-04', kind: 'assessment', source: 'manual' },
  ]);
  app.run("commitAssessment(withRating(state, 'e1', 3)); saveMoveDetails('e1', 'Cue', 'https://example.org/')");
  assert.equal(app.run("ratingHistory('e1').length"), 1);
  app.run("commitAssessment(withRating(state, 'e1', 4, {correction:true}))");
  app.run("commitAssessment(withRating(state, 'e1', 2))");
  app.run("commitAssessment(withRating(state, 'e1', 3))");
  app.run("commitAssessment(withRating(state, 'e1', 0))");
  assert.deepEqual(app.run("ratingHistory('e1').map(c => c.kind)"),
    ['assessment', 'correction', 'reassessment', 'progress', 'reset']);
  assert.equal(app.run("moveState('e1')"), 0);
  assert.equal(app.run("undoRating(ratingHistory('e1')[1])"), false);
  assert.equal(app.run("undoRating(ratingHistory('e1').at(-1))"), true);
  assert.equal(app.run("moveState('e1')"), 3);
  assert.equal(app.run("state.moves.e1.notes"), 'Cue');
  assert.equal(app.run("state.moves.e1.link"), 'https://example.org/');
  assert.equal(app.run("ratingHistory('e1').length"), 4);
  assert.deepEqual(app.run('state.sessions'), initial.sessions);
  assert.deepEqual(app.run('state.taps'), initial.taps);
});

test('rating history survives reload and restore without inventing events or losing references', () => {
  const app = boot(v4);
  app.run("commitAssessment(withRating(state, 'cm_7', 3, {sessionId:'b', date:'2026-09-29'}))");
  app.run("commitAssessment(withRating(state, 'cm_7', 4))");
  const raw = app.store.matlog_v1;
  const reloaded = loadApp(app.store, NOW);
  assert.deepEqual(reloaded.run("ratingHistory('cm_7')"), [
    { moveId: 'cm_7', from: 2, to: 3, date: '2026-09-29', kind: 'progress', source: 'session', sessionId: 'b' },
    { moveId: 'cm_7', from: 3, to: 4, date: '2026-10-04', kind: 'progress', source: 'manual' },
  ]);
  const fresh = loadApp({}, NOW);
  fresh.run('restoreBackup(prepareBackup(' + JSON.stringify(raw) + ').data)');
  assert.equal(fresh.run('JSON.stringify(state)'), raw);
  assert.equal(fresh.run("moveState('cm_7')"), 4);
  for (const patch of [{ from: 1 }, { to: 3 }, { date: 'invalid' }, { moveId: 'other' }, { kind: 'assessment' }]) {
    const bad = JSON.parse(raw);
    Object.assign(bad.moves.cm_7.ratingHistory[1], patch);
    assert.throws(() => fresh.run('restoreBackup(' + JSON.stringify(bad) + ')'));
    assert.equal(fresh.store.matlog_v1, raw);
  }
});

test('rating and undo fail atomically on quota errors', () => {
  const app = boot(v4);
  app.run("commitAssessment(withRating(state, 'e3', 3))");
  const saved = app.store.matlog_v1;
  app.ctx.localStorage.setItem = () => { throw Error('quota'); };
  assert.throws(() => app.run("commitAssessment(withRating(state, 'e3', 4))"));
  assert.throws(() => app.run("undoRating(ratingHistory('e3')[0])"));
  assert.equal(app.store.matlog_v1, saved);
  assert.equal(app.run('JSON.stringify(state)'), saved);
});
