import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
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

test('logger learns only from the five latest comparable confirmed sessions and never fills results', () => {
  const sessions = [70, 105, 80, 60, 90, 25].map((minutes,i) => ({
    id: 'lesson' + i, date: '2026-09-' + (26-i), type: 'wrestling', discipline: 'nogi', minutes,
    spars: [4, 3, 4, 3, 8, 3][i], rollFeel: 'strong', opponents: ['newer'],
  }));
  sessions.push({ id:'other', type:'open', date:'2026-09-27', minutes: 190, discipline:'nogi' },
    { id:'gi', type:'wrestling', date:'2026-09-28', minutes: 190, gi:'gi' },
    { id:'unknown', type:'wrestling', date:'2026-09-29', minutes: 190 });
  const app = boot({ ...v4, sessions, taps: [] });
  assert.deepEqual(app.run("sessionSuggestions('wrestling')"), {minutes:80, spars:4});
  assert.deepEqual(app.run("sessionSuggestions('open')"), {minutes:null, spars:null});
  const d = app.run('newSessionDraft()');
  assert.equal(d.type, 'wrestling');
  assert.equal(d.date, '2026-10-04');
  for (const key of ['minutes','spars','rollFeel','tapCoverage']) assert.equal(d[key], null);
  for (const key of ['opponents','taps','worked','workOn','moves']) assert.deepEqual(d[key], []);
  sessions[0].minutes = null;
  sessions[1].minutes = null;
  sessions[2].minutes = null;
  sessions[2].spars = sessions[1].spars = sessions[0].spars = 0;
  assert.deepEqual(boot({...v4,sessions}).run("sessionSuggestions('wrestling')"), {minutes:null,spars:0});
});

test('zero rounds, missing numbers, remembered taps and confirmed totals have distinct summaries', () => {
  const app = loadApp({},NOW);
  app.run("const d = newSessionDraft(); d.spars = 0; commitSession(d);");
  assert.equal(app.run("sessionSummary(state.sessions[0],[])"),'No rolls');
  assert.equal(app.run('state.sessions[0].minutes'),null);
  assert.throws(() => app.run('commitSession(d)'));
  assert.equal(app.run('state.sessions.length'),1);
  app.run("const mixed = newSessionDraft(); mixed.opponents = ['newer','similar','purple']; mixed.rollFeel = 'mixed'; recordTap(mixed,'out','rnc'); commitSession(mixed);");
  assert.equal(app.run("tapText('partial',state.taps)"),'1 for · Remembered only');
  assert.equal(app.run("tapText('complete',state.taps)"),'1 for · 0 against · All counted');
  assert.equal(app.run("tapText('none',[])"),'No taps');
  assert.equal(app.run("tapText(null,[])"),'');
  assert.equal(app.run("state.taps[0].opp"),undefined);
  assert.deepEqual(app.run("state.sessions.find(s => s.id === mixed.saveId).rolls"),{});
  app.run("const edit = newSessionDraft(mixed.saveId); recordTap(edit,'in','unnamed'); commitSession(edit)");
  assert.deepEqual(app.run("tapSummary(state.taps).caughtBy"),[['unnamed',1]]);
  app.run("const nameTap = newSessionDraft(mixed.saveId); nameTap.taps[1].sub='armbar'; commitSession(nameTap)");
  assert.deepEqual(app.run("tapSummary(state.taps).caughtBy"),[['armbar',1]]);
  assert.equal(app.run("state.taps.length"),2);
});

test('editing preserves unfamiliar session and tap fields, stable IDs, retired inputs and standalone taps', () => {
  const app = boot(v4);
  const before = app.run("state");
  app.run("const d = newSessionDraft('b'); d.notes = 'Example'; commitSession(d)");
  const after = app.run("state");
  for (const [key,value] of Object.entries(before.sessions[1])) assert.deepEqual(after.sessions[1][key],value);
  assert.deepEqual(after.taps.find(t=>t.id==='t2'),v4.taps[1]);
  app.run("const e = newSessionDraft('b'); e.date = '2026-09-25'; commitSession(e)");
  assert.equal(app.run("state.taps.find(t=>t.id==='t2').date"),'2026-09-25');
  assert.equal(app.run("state.taps.find(t=>t.id==='t2').extra"),1);
  const saved = app.store.matlog_v1;
  app.run("const undoDelete = commitSession(newSessionDraft('b'),true)");
  assert.deepEqual(app.run('state.taps.map(t => t.id)'),['t1','t3']);
  app.run('undoDelete()');
  assert.equal(app.store.matlog_v1,saved);
  assert.throws(()=>app.run('commitSession(d)'));
});

test('interrupted new and edited logs recover separately and cannot resurrect a saved draft', () => {
  const app = boot(v4);
  const initial = app.store.matlog_v1;
  app.run("const n = newSessionDraft(); n.notes='Sample note'; recordTap(n,'in','triangle'); storeDraft(n); const e=newSessionDraft('a'); e.workOn=['sweeps']; storeDraft(e)");
  assert.equal(app.store.matlog_v1,initial);
  const resumed = loadApp(app.store,NOW);
  assert.equal(resumed.run("recoveredDraft().notes"),'Sample note');
  assert.deepEqual(resumed.run("recoveredDraft('a').workOn"),['sweeps']);
  resumed.run('commitSession(recoveredDraft())');
  assert.equal(resumed.run('recoveredDraft()'),null);
  assert.equal(resumed.run('state.sessions.length'),4);
  assert.equal(resumed.run('state.taps.length'),4);
  resumed.run("forgetDraft(recoveredDraft('a'))");
  assert.equal(resumed.run("recoveredDraft('a')"),null);
});

test('live tags do not promote, explicit changes commit once with the log and undo restores everything', () => {
  const app = boot(v4);
  const before=app.store.matlog_v1;
  app.run("const d=newSessionDraft(); d.moves=['e1','st5']; d.liveMoves=['e1']; d.ratings.st5={before:3,to:4}; recordTap(d,'out','triangle'); const undoSave=commitSession(d)");
  assert.equal(app.run("moveState('e1')"),0);
  assert.deepEqual(app.run("ratingHistory('e1')"),[]);
  assert.equal(app.run("moveState('st5')"),4);
  assert.equal(app.run("ratingHistory('st5')[0].sessionId"),app.run('d.saveId'));
  assert.equal(app.run("ratingHistory('st5')[0].source"),'session');
  const saved = app.store.matlog_v1;
  const restored = loadApp({},NOW);
  restored.run('restoreBackup(prepareBackup(' + JSON.stringify(saved) + ').data)');
  assert.deepEqual(restored.run('state'),app.run('state'));
  app.run('undoSave()');
  assert.equal(app.store.matlog_v1,before);
  restored.run("const edit = newSessionDraft(state.sessions[0].id); edit.notes='New note'; commitSession(edit)");
  assert.equal(restored.run("ratingHistory('st5').length"),1);
  restored.run('commitSession(newSessionDraft(state.sessions[0].id),true)');
  assert.equal(restored.run("moveState('st5')"),4);
  assert.equal(restored.run("ratingHistory('st5')[0].sessionId"),undefined);
});

test('failed writes and stale pending ratings preserve saved data and draft', () => {
  const app = boot(v4);
  app.run("const d=newSessionDraft(); d.moves=['e2']; d.ratings.e2={before:1,to:3}; recordTap(d,'in','rnc'); storeDraft(d)");
  const saved=app.store.matlog_v1;
  const blocked = loadApp(app.store,NOW,'matlog_v1');
  assert.throws(()=>blocked.run('commitSession(recoveredDraft())'),/quota/);
  assert.equal(blocked.store.matlog_v1,saved);
  assert.equal(blocked.run('JSON.stringify(state)'),saved);
  assert.equal(blocked.run('recoveredDraft().taps.length'),1);
  app.run("commitAssessment(withRating(state,'e2',4))");
  assert.throws(()=>app.run('commitSession(d)'),/rating changed/);
  assert.equal(app.run("moveState('e2')"),4);
  assert.equal(app.run('state.sessions.length'),3);
});

test('local training dates span both UK daylight-saving transitions and Monday boundaries', () => {
  const old = process.env.TZ;
  try {
    process.env.TZ = 'Europe/London';
    const app = loadApp({}, NOW);
    for (const [sun,mon,hours] of [['2026-03-29','2026-03-30',23],['2026-10-25','2026-10-26',25]]) {
      assert.equal(app.run(`(fromISODate('${mon}')-fromISODate('${sun}'))/3600000`),hours);
      assert.equal(app.run(`daysBetween('${sun}','${mon}')`),1);
      assert.equal(app.run(`addDays('${sun}',1)`),mon);
      assert.equal(app.run(`weekStart('${mon}')`),mon);
    }
  } finally {
    if (old == null) delete process.env.TZ; else process.env.TZ = old;
  }
});

test('partial rounds are lower bounds and never teach a default', () => {
  const app = loadApp({}, NOW);
  app.run("for (const n of [3,4,5]) { const d = newSessionDraft(); d.spars = n; d.roundsPartial = true; commitSession(d); }");
  assert.equal(app.run("sessionSuggestions('class').spars"), null);
  assert.equal(app.run("trainingSummary(totals(state.sessions))"), '3 sessions · 12+ rounds');
  assert.equal(app.run("roundText({spars:4, roundsPartial:true})"), '4+ rounds');
});

test('a stale draft cannot overwrite another window’s edit', () => {
  const app = loadApp({},NOW);
  app.run("const a=newSessionDraft(); storeDraft(a); const b=recoveredDraft(); b.notes='Second window'; storeDraft(b)");
  for (const operation of ['storeDraft(a)','commitSession(a)','forgetDraft(a)']) {
    assert.throws(()=>app.run(operation), /draft/);
  }
  assert.equal(app.run("recoveredDraft().notes"),'Second window');
  assert.equal(app.run('state.sessions.length'),0);
});

test('calendar uses Monday offsets and includes unmeasured and multiple same-day sessions', () => {
  const sessions = [
    { id: 'one', date: '2024-02-29', minutes: 45 }, { id: 'two', date: '2024-02-29', minutes: 60 },
    { id: 'three', date: '2024-02-01' }, { id: 'other', date: '2024-03-01' },
  ];
  const app = boot({ ...v4, sessions });
  const month = app.run("monthDays('2024-02-13')");
  assert.equal(month.offset, 3);
  assert.equal(month.dates.length, 29);
  assert.equal(month.dates[0].intensity, 1);
  assert.equal(month.dates[28].count, 2);
  assert.equal(month.dates[28].intensity, 4);
  assert.equal(app.run("monthDays('2026-03-01').dates.length"),31);
  assert.equal(app.run("journeyResults({month:'2024-02-01',monthly:true}).length"),3);
  assert.equal(app.run("journeyResults({date:'2024-02-29'}).length"),2);
});

test('Journey searches date, tap, tag, technique and archived text together', () => {
  const app = boot({ ...v4, sessions: [{ ...v4.sessions[0], worked:['sweeps'], legacy:{fix:'Review'} }] });
  assert.equal(app.run("journeyResults({search:'2026-09 rnc sweeps test escape review'}).length"),1);
  assert.equal(app.run("journeyResults({search:'kimura'}).length"),0);
});

function coachingApp(n = 6) {
  const sessions = Array.from({length:n}, (_,i) => ({
    id:'class_' + i, discipline:'nogi', date:'2026-09-' + (30-i), workOn:i < 3 ? ['half-guard'] : [],
  }));
  return boot({schemaVersion:5, moves:{}, sessions});
}

test('coach uses distinct eligible logs, excludes inferred struggles, and recomputes on edits and restore', () => {
  const {run} = coachingApp(7);
  const find = "coachFindings().find(f => f.id === 'difficulty/half-guard')";
  assert.equal(run(find).logs.length, 3);
  assert.match(run(find).evidence, /3 of 6/);
  run("const orig = JSON.stringify(state); state.sessions[6].workOn=['half-guard']; state.sessions[0].workOn=[]");
  assert.equal(run(find), undefined);
  run("restoreBackup(JSON.parse(orig)); state.sessions[0].legacy={stuck:'half guard'}");
  assert.equal(run(find), undefined);
  run("state.sessions[0].confirmedStruggles=true; state.sessions[1].discipline='unknown'");
  assert.equal(run(find), undefined);
  run("state.sessions[1].discipline='gi'");
  assert.equal(run(find), undefined);
  run("restoreBackup(JSON.parse(orig)); state.sessions[2].date='2026-07-01'");
  assert.equal(run(find), undefined);
  run("restoreBackup(JSON.parse(orig)); state=withoutSession('class_1')");
  assert.equal(run(find), undefined);
});

test('one class cannot trigger a repeated submission, and unattributed or unnamed taps do not qualify', () => {
  const {run} = coachingApp();
  run(`state.taps = ['class_0','class_0','class_0',null].map(sessionId=>({sessionId,dir:'in',sub:'armbar'}));
    for (const sessionId of ['class_0','class_1']) state.taps.push({sessionId,dir:'in',sub:'unnamed'}, {sessionId,dir:'out',sub:'rnc'})`);
  const taps = "coachFindings().filter(i=>i.id.startsWith('tap/'))";
  assert.deepEqual(run(taps), []);
  run("state.taps.push({sessionId:'class_1',dir:'in',sub:'arm bar'});state.settings.home={priority:'sub-defence'}");
  assert.equal(run(taps)[0].logs.length, 2);
  assert.equal(run('coachFindings()[0].moveId'), 'd2');
});

test('dismissal needs new evidence, resolution asks before reopening and irrelevance persists', () => {
  const {run} = coachingApp();
  run(`const id='difficulty/half-guard', find=()=>coachFindings().find(i=>i.id===id);
    const decisions = {}; state.settings.home={decisions};
    decisions[id]=makeDecision(find(),'dismissed')`);
  assert.equal(run('find()'), undefined);
  run("state.sessions[3].workOn=['half-guard']; decisions[id]=makeDecision(find(),'resolved')");
  assert.equal(run('find()'), undefined);
  run("state.sessions[4].workOn=['half-guard']");
  assert.equal(run('find().followUp'), true);
  assert.equal(run('decisions[id].status'), 'resolved');
  run("decisions[id]=makeDecision(find(),'irrelevant');state.sessions[5].workOn=['half-guard']");
  assert.equal(run('find()'), undefined);
});

test('coach counts genuine stage changes only while current', () => {
  const {run} = coachingApp(0);
  run("const changes=()=>coachFindings().filter(f=>f.group==='progress'); state=withRating(state,'e1',2)");
  assert.deepEqual(run("changes()"), []);
  run("state=withRating(state,'e1',3)");
  assert.match(run("changes()[0].evidence"), /Drilling → In rolls/);
  run("state=withRating(state,'e1',4,{correction:true})");
  assert.deepEqual(run("changes()"), []);
  run("state=withRating(state,'e1',0);state=withRating(state,'e1',4)");
  assert.deepEqual(run("changes()"), []);
});

test('dashboard ordering, explicit schedule, optional targets, favourite routes and cue selection', () => {
  const {run} = coachingApp(0);
  assert.equal(run('weeklyTarget() || weekStreak() || bestWeekStreak() || plannedToday()'), false);
  assert.equal(run('withTarget(2).targetSince'), '2026-10-05');
  run(`state.settings.home={order:['focus','focus','junk'],hidden:['tools'],pinned:['recent'],days:[6],favourite:'standing',cueMove:'st5'}`);
  assert.deepEqual(run('visibleSections(homePreferences())'), ['recent','focus','week','coach','progress']);
  assert.equal(run("plannedToday()"), true);
  assert.equal(run("plannedToday(homePreferences(),'2026-10-05')"), false);
  assert.equal(run("cueFor(homePreferences(),coachFindings()).moveId"), 'st5');
  assert.equal(run("coachFindings()[0].posId"), 'standing');
  run("state.gameplan.standing={moves:['st5']}; state.comps.push({id:'meet',date:'2026-10-09',name:'Open'})");
  assert.deepEqual(run("coachFindings().map(i=>i.id)"), ['comp/meet']);
  assert.equal(run("coachFindings()[0].posId"), 'standing');
});

test('consistency needs four known complete weeks and volume discloses its baseline', () => {
  const {run} = coachingApp(0);
  run(`state.goals.perWeek=1;
    state.sessions=[0,1,2,3,7,14,21,28].map(i=>({id:'log_'+i,date:addDays(todayISO(),-i),discipline:'nogi',workOn:[],moves:[]}))`);
  assert.equal(run("coachFindings().some(i=>i.id.startsWith('consistent/'))"), false);
  run("state.goals.targetSince='2026-08-31'");
  assert.match(run("coachFindings().find(i=>i.id.startsWith('consistent/')).evidence"), /1 · 1 · 1 · 1/);
  assert.match(run("coachFindings().find(i=>i.id.startsWith('volume/')).evidence"), /4 full weeks \(4 logs\)/);
});

test('period comparisons need equal complete windows with at least four confirmed sessions each', () => {
  const {run} = coachingApp(0);
  run(`state.sessions = [0,1,2,3,7,8,9,10,14,15,16,17].map(i=>({
    id:'week'+i, date:addDays(todayISO(),-i), discipline:'nogi', workOn:[], moves:[]
  }))`);
  assert.equal(run("buildReview('week',todayISO()).previous"),null);
  assert.equal(run("buildReview('week','2026-09-27').previous.count"),4);
  assert.equal(run("journeyResults({week:'2026-09-21'}).length"),4);
  run("state.sessions[8].discipline='unknown'");
  assert.equal(run("buildReview('week','2026-09-27').previous"),null);
  assert.equal(run("weeklySeries(3)[0].sessions"),3);
  assert.equal(run("buildReview('week','2026-09-20').cur.count"),4);
  assert.equal(run("buildReview('week','2026-09-20').confirmed.count"),3);
});

test('editing one inferred tag cannot confirm every legacy suggestion', () => {
  const {run} = coachingApp(3);
  run(`state.sessions[0].legacy={stuck:'half guard'};
    const edit=newSessionDraft('class_0');edit.workOn.push('standup');commitSession(edit)`);
  assert.deepEqual(run("confirmedTags(state.sessions[0])"), ['standup']);
  assert.deepEqual(run("state.sessions[0].workOn"), ['half-guard','standup']);
  assert.equal(run("coachFindings().some(f=>f.id==='difficulty/half-guard')"),false);
});

test('preferences and evidence decisions survive replacement and repeated export', () => {
  const {run} = coachingApp();
  run(`const item = coachFindings().find(i=>i.id==='difficulty/half-guard');
    state.settings.home = {days:[6],skipDate:todayISO(),decisions:{[item.id]:makeDecision(item,'resolved')}};
    const raw=JSON.stringify(state);
    restoreBackup(prepareBackup(raw).data)`);
  assert.equal(run("plannedToday()"),false);
  assert.equal(run("JSON.stringify(state)===raw"),true);
  assert.equal(run("coachFindings().some(f=>f.id===item.id)"),false);
  assert.equal(run("plannedToday(homePreferences(), '2026-10-11')"),true);
});

test('timing estimates exclude missing duration and empty history has no pace projection', () => {
  const {run} = coachingApp(3);
  assert.equal(run("calcReadiness().projection.avgSessionHours"),null);
  run("state.sessions[1].minutes=90");
  assert.equal(run("calcReadiness().projection.avgSessionHours"),1.5);
});

test('offline shell and install manifest share relative paths and one asset version', () => {
  const root = new URL('../', import.meta.url);
  const read = file => readFileSync(new URL(file, root), 'utf8');
  const sw = read('sw.js');
  const version = sw.match(/const CACHE = 'matlog-v(\d+)'/)[1];
  const core = [...sw.matchAll(/'(\.\/[^']*)'/g)].map(m => m[1]);
  for (const path of core) assert.ok(existsSync(new URL(path,root)),path);
  const manifest = JSON.parse(read('manifest.webmanifest'));
  assert.equal(manifest.start_url,'./');
  assert.equal(manifest.scope,'./');
  for (const icon of manifest.icons) assert.ok(core.includes('./' + icon.src),icon.src);
  const assets = [...read('index.html').matchAll(/(?:src|href)="((?:css|js)\/[^"]+)"/g)].map(m=>m[1]);
  assert.ok(assets.length);
  for (const asset of assets) {
    assert.ok(asset.endsWith('?v=' + version),asset);
    assert.ok(core.includes('./' + asset),asset);
  }
});

test('remembered rounds edit one aggregate only and survive drafts and backup',()=>{
  const {run}=coachingApp(0);
  run(`const grid=newSessionDraft(); grid.spars=6;
    for(const [tier,k] of [['newer','win'],['peer','even'],['peer','even'],['higher','loss']])changeGrid(grid,'plus',tier,k);
    storeDraft(grid); const resumed=recoveredDraft()`);
  assert.equal(run('gridSummary(resumed)'), '4 of 6 rounds recorded');
  run("changeGrid(resumed,'minus','peer','even');changeGrid(resumed,'undo');resumed.spars=3");
  assert.throws(()=>run('buildSessionUpdate(resumed)'));
  run("resumed.spars=null");
  assert.equal(run('gridSummary(resumed)'), '4 recorded');
  run("resumed.spars=6;const next=buildSessionUpdate(resumed);restoreBackup(prepareBackup(JSON.stringify(next)).data);const editGrid=newSessionDraft(resumed.saveId)");
  assert.deepEqual(run('editGrid.rolls'),{newer:{win:1},peer:{even:2},higher:{loss:1}});
  assert.equal(run('totals(state.sessions).rounds'),6);
  assert.equal(run('state.taps.length'),0);
  run("changeGrid(editGrid,'clear')");
  assert.equal(run('recorded(editGrid.rolls)'),0);
  assert.equal(run('recorded(state.sessions[0].rolls)'),4);
  run("changeGrid(editGrid,'undo')");
  assert.equal(run('recorded(editGrid.rolls)'),4);
});

test('old grid stays intact with unknown fields during separate note edits',()=>{
  const {run}=boot({...v4,sessions:[{id:'a',date:'2026-09-30',rolls:{peer:{loss:1,retired:2},legacy:{win:8}}}]});
  assert.deepEqual(run("buildSessionUpdate(newSessionDraft('a')).sessions[0].rolls"),run("state.sessions[0].rolls"));
  assert.equal(run("recorded(state.sessions[0].rolls)"),1);
});

test('catalogue identities, aliases and directed connections cover every position and Core option',()=>{
  const {run}=coachingApp(0);
  assert.equal(run('new Set(CURRICULUM.map(m=>m.id)).size'),run('CURRICULUM.length'));
  assert.equal(run('TECH.size'),179);
  assert.equal(run('Array.from(TECH.values()).filter(m=>m.core).length'),69);
  assert.deepEqual(run('Object.keys(POSITIONS).sort()'),run('Object.values(GROUPS).flat().sort()'));
  assert.deepEqual(run('Object.keys(POSITIONS).filter(p=>!edgesFrom(p).length)'),['finish']);
  assert.equal(run('const opts=Object.keys(POSITIONS).flatMap(edgesFrom);opts.every(e=>compatibleEdge(e))'),true);
  assert.equal(run('new Set(opts.map(e=>e.id)).size'),179);
  assert.equal(run('const names=[...TECH.values()].flatMap(m=>[m.name,...m.aliases].map(n=>n.trim().toLowerCase()));new Set(names).size'),run('names.length'));
  assert.equal(run('STARTERS.every(e=>compatibleEdge(e))'),true);
  assert.equal(run("['standing','butterfly','mount-bottom'].every(p=>reachable(p,STARTERS).has('finish'))"),true);
  assert.equal(run("edgesFrom('back-bottom').some(e=>e.to==='finish')"),false);
  assert.equal(run("edgesFrom('back-top').some(e=>e.to==='finish')"),true);
});

test('saved paths handle loops, gaps, edits and custom moves independently of proficiency',()=>{
  const {run}=coachingApp(0);
  run("state.gameplan.standing={moves:['st7']};state.moves.st5.state=4");
  assert.equal(run("edgesFrom('standing')[0].id"),'st7');
  assert.equal(run('routeBook().edges.length'),0);
  assert.equal(run("routeGap('mount-bottom').goal"),'defensive recovery');
  assert.equal(run("routeGap('butterfly').goal"),'route to top');
  assert.equal(run("routeGap('standing').repair.id"),'st5');
  assert.equal(run("routeGap('mount-top').goal"),'stabilisation');
  assert.equal(run("routeGap('mount-top',[STARTERS.at(-1)]).goal"),'finish path');
  assert.equal(run("routeGap('mount-top',STARTERS)"),null);
  run("const orig=editedRoutes(routeBook(),STARTERS[0]); const changed=editedRoutes(orig,STARTERS[13],0)");
  assert.equal(run('editedRoutes(changed,null,0,true).edges.length'),0);
  assert.equal(run("orig.edges[0].id"),'st5');
  assert.equal(run("moveState('st5')"),4);
  assert.throws(()=>run("editedRoutes(orig,STARTERS[0])"));
  assert.throws(()=>run("editedRoutes(orig,{...STARTERS[0],to:'finish'})"));
  run("state.customMoves.push({id:'cm_a',name:'Sweep',cat:'Open guard',placement:{from:'seated',to:'passing'}});state.routeBook={edges:[{id:'cm_a',from:'seated',to:'passing'}]};validateBackup(state)");
  assert.throws(()=>run("validateBackup({...state,customMoves:[]})"));
  assert.throws(()=>run("validateBackup({...state,routeBook:{edges:[...STARTERS,...STARTERS]}})"));
});


function ratedProfile(level) {
  const app=coachingApp(0);
  app.run(`const allTech=[...TECH.values()];
    const primary=CHECKS.map(c=>allTech.find(m=>m.core && m.check===c.key));
    function populate(n) {
      for (const m of primary) state.moves[m.id]={state:n,credit:{source:'confirmed',date:todayISO(),key:m.check}};
    }
    populate(${level})`);
  return app;
}

test('all rubric links resolve, each check has a Core route and the five stages scale linearly',()=>{
  const {run}=ratedProfile(0);
  assert.equal(run('new Set(primary.map(m=>m.id)).size'),24);
  assert.equal(run('allTech.every(m=>!m.check || byCheck(m.check))'),true);
  assert.equal(run('allTech.filter(m=>m.ambiguous).length'),13);
  assert.deepEqual(run('RUBRIC.areas.map(a=>a.weight)'),[18,12,15,10,12,12,11,10]);
  assert.equal(run('development().areas.every(a=>a.pct==null)'),true);
  assert.equal(run('development().index'),null);
  assert.equal(run('development().upper'),100);
  for (let level=1;level<=4;level++) {
    run('populate('+level+')');
    assert.equal(run('development().index'),level*25);
    assert.equal(run('development().live'),level>=3?24:0);
    assert.equal(run('development().reliable'),level===4?24:0);
    assert.equal(run('Math.round(development().coverage)'),100);
  }
  run('for(const m of primary.slice(0,3))state.moves[m.id].state=0');
  assert.equal(run('Math.round(development().coverage)'),82);
  assert.equal(run('development().index'),null);
});

test('coverage rule at 80 and 90 percent, 63 demonstrated points, unknown range and no dilution',()=>{
  const {run}=ratedProfile(3);
  // Two wrestling checks open (10). Three escapes at level two remove 4.5 points.
  run("for(const i of [6,7])state.moves[primary[i].id].state=0;for(const m of primary.slice(0,3))state.moves[m.id].state=2");
  assert.equal(run('Math.round(development().coverage)'),90);
  assert.equal(run('Math.round(development().points)'),63);
  assert.equal(run('development().index'),70);
  assert.equal(run('Math.round(development().upper)'),73);
  run("state.customMoves.push({id:'cm_test',cat:'Escapes',name:'Unrated'});state.moves.cm_test={state:0}");
  assert.equal(run('development().index'),70);
  run("for(const i of [0,3])state.moves[primary[i].id].state=0");
  assert.equal(run("Math.round(development().coverage)"),80);
  assert.ok(run('development().index'));
  run("state.moves[primary[4].id].state=0");
  assert.equal(run('development().index'),null);
});

test('only one best alternative counts, ambiguity waits, instructor overrides move a single link',()=>{
  const {run}=coachingApp(0);
  run("state.moves.st5.state=4;state.routeBook={edges:STARTERS};state.sessions=[{id:'a',discipline:'nogi',date:todayISO(),moves:['g13'],liveMoves:['g13'],rolls:{peer:{win:12}}}]");
  assert.equal(run('development().assessed'),0);
  run("state.moves.g13.state=3;state.moves.g2.state=2");
  assert.equal(run('development().assessed'),1);
  assert.equal(run('development().points'),3);
  assert.equal(run("development().checks.find(c=>c.key==='sweep').best.confidence"),'Live example');
  run("state.moves.st5.credit={key:'takedown',source:'confirmed',date:todayISO()}");
  assert.equal(run('development().reliable'),1);
  run("state.moves.g2.state=0;state.moves.g13.credit={key:'balance',source:'instructor',date:todayISO(),level:3,revision:0};restoreBackup(prepareBackup(JSON.stringify(state)).data)");
  assert.equal(run("development().checks.find(c=>c.key==='sweep').level"),0);
  assert.equal(run("development().checks.find(c=>c.key==='balance').best.instructor"),true);
  run("state=withRating(state,'g13',4)");
  assert.equal(run("development().checks.find(c=>c.key==='balance').best.instructor"),false);
  assert.equal(run('development().assessed'),2);
  assert.throws(()=>run("state.moves.g13.credit.key='missing';validateBackup(state)"));
});

test('dated comparable cohorts exclude first ratings, undated imports, resets and corrections, undo recomputes',()=>{
  const {run}=coachingApp(0);
  run(`state.moves.e1.state=3;
    state=withRating(state,'g13',2,{date:'2026-07-01'});
    state=withRating(state,'g13',3);
    state=withRating(state,'e4',3);
    state=withRating(state,'e5',2,{date:'2026-08-01'});
    state=withRating(state,'e5',4,{correction:true});
    const beforeUndo=rankSnapshot()`);
  assert.equal(run('developmentTrend(development(),30).count'),1);
  assert.equal(run('developmentTrend(development(),90).delta'),25);
  assert.equal(run('livePace(development())'),null);
  run("undoRating(ratingHistory('g13').at(-1))");
  assert.equal(run('developmentTrend(development(),30).delta'),0);
  assert.equal(run('beforeUndo.points-development().points'),1);
  run("state=withRating(state,'g13',0);state=withRating(state,'g13',4)");
  assert.equal(run('developmentTrend(development(),30)'),null);
});

test('conditional pace requires sustained dated progress across separate dates',()=>{
  const {run}=coachingApp(0);
  run(`for(const [i,id] of ['e1','e4','e5'].entries()) {
    state=withRating(state,id,2,{date:'2026-07-01'});
    state=withRating(state,id,3,{date:addDays(todayISO(),-i*10)});
  }`);
  assert.deepEqual(run('livePace(development())'),{count:3,weeks:8});
  run("state=withRating(state,'e4',2)");
  assert.equal(run('livePace(development())'),null);
});

test('style uses distinct explicit positives only, separates preferences, and enforces the lead',()=>{
  const {run}=coachingApp(10);
  run("state.routeBook={edges:[{...STARTERS[0],star:true}]};state.sessions.forEach((s,i)=>{s.moves=['st5'];s.liveMoves=i<4?['g2','g13','g13']:i<8?['st7']:[]})");
  assert.equal(run('styleProfile().preferred.length'),1);
  assert.equal(run('styleProfile().label'),'Mixed');
  assert.equal(run('styleProfile().ranked[0][1]'),4);
  run("state.sessions[4].liveMoves=['g13']");
  assert.equal(run('styleProfile().label'),'Guard');
  assert.equal(run('development().assessed'),0);
  run("state.sessions[0].discipline='gi'");
  assert.equal(run('styleProfile().label'),'Insufficient evidence');
});

test('schema 5 stays byte-identical on load and preserves an exact snapshot before first Phase 2 write',()=>{
  const raw=JSON.stringify({schemaVersion:5,sessions:[],moves:{g13:{state:2,extra:true}},other:{value:'saved'}},null,2);
  for (const key of ['matlog_v1_pre_phase2','matlog_v1',null]) {
    const {store,run}=loadApp({matlog_v1:raw},NOW,key);
    assert.equal(store.matlog_v1,raw);
    const save="commitAssessment(withRating(state,'g13',3))";
    if(key) {
      assert.throws(()=>run(save));
      assert.equal(store.matlog_v1,raw);
      assert.equal(run("moveState('g13')"),2);
    } else {
      run(save);
      assert.equal(store.matlog_v1_pre_phase2,raw);
      assert.equal(run('state.moves.g13.extra'),true);
      assert.equal(run('state.other.value'),'saved');
    }
  }
});

test('an interrupted Phase 1 edit inherits historical cells before a first new tap',()=>{
  const {run}=boot({...v4,sessions:[{id:'a',date:'2026-09-30',rolls:{peer:{even:'2'},higher:{other:true}}}]});
  run("const old=newSessionDraft('a');delete old.rolls;storeDraft(old);const resumed=recoveredDraft('a')");
  assert.equal(run('recorded(resumed.rolls)'),2);
  run("changeGrid(resumed,'plus','peer','even')");
  assert.deepEqual(run('buildSessionUpdate(resumed).sessions[0].rolls'),{peer:{even:3},higher:{other:true}});
  assert.equal(run("recorded(state.sessions[0].rolls)"),2);
});

test('rolling context links only eligible logs and remains separate from skills and attendance',()=>{
  const {run}=coachingApp(4);
  run("state.sessions.forEach(s=>s.rolls={peer:{even:2}});state.sessions[0].discipline='unknown'");
  assert.equal(run("coachFindings().find(i=>i.id==='rounds/peer').logs.length"),3);
  assert.equal(run('development().coverage'),0);
  assert.equal(run('totals(state.sessions).counted'),0);
  run("state.sessions[1].discipline='gi'");
  assert.equal(run("coachFindings().some(i=>i.id==='rounds/peer')"),false);
});

test('web membership is distinct across source positions, filters and saved placeholders',()=>{
  const {run}=coachingApp(0);
  assert.equal(run("webInventory('Standing').filter(m=>visibleInWeb(m,'mine')).length"),0);
  run("state=withRating(state,'st5',1)");
  assert.deepEqual(run("webStats(webInventory('Standing'))"),{rated:1,live:0,reliable:0});
  assert.equal(run("visibleInWeb(moveById('st5'),'live')"),false);
  run("state=withRating(state,'st5',4);state.routeBook={edges:[STARTERS[0]]}");
  assert.equal(run("webStats(webInventory('Standing')).live"),1);
  assert.equal(run("webGrowth(webInventory('Standing')).length"),1);
  run("state=withRating(state,'st5',0)");
  assert.equal(run("visibleInWeb(moveById('st5'),'mine')"),true);
  assert.equal(run("webStats(webInventory('Standing')).rated"),0);
  assert.equal(run("webGrowth(webInventory('Standing')).length"),0);
});

test('web follow-ups require the same landing, survive restore, and never create ratings',()=>{
  const {run}=coachingApp(0);
  run("const link=linkedBook(routeBook(),STARTERS[4],STARTERS[1]);state.routeBook=linkedBook(link,STARTERS[4],STARTERS[1]);restoreBackup(prepareBackup(JSON.stringify(state)).data)");
  assert.equal(run('routeBook().edges.length'),2);
  assert.equal(run('routeBook().chains.length'),1);
  assert.equal(run('development().assessed'),0);
  assert.throws(()=>run('linkedBook(link,STARTERS[0],STARTERS[3])'));
  assert.equal(run('editedRoutes(link,null,0,true).chains.length'),0);
  run("state=withRating(state,'g13',3);state.routeBook=editedRoutes(link,null,1,true)");
  assert.equal(run("moveState('g13')"),3);
  assert.equal(run("webIncoming('half-top').some(e=>e.id==='g13')"),true);
});

test('custom web positions round-trip, group-only attachments cannot fabricate transitions',()=>{
  const {run}=coachingApp(0);
  run(`state.routeBook={positions:[{id:'pos_a',name:'Test bottom',group:'Guard'}],attached:[{pos:'pos_a',id:'g13'}],edges:[]};
    state.customMoves=[{id:'cm_new',name:'New',cat:'Escapes',placement:{from:'pos_a',to:'standing'}}];
    restoreBackup(prepareBackup(JSON.stringify(state)).data)`);
  assert.equal(run("webInventory(null,'pos_a').length"),2);
  assert.equal(run("webOptions('pos_a').length"),1);
  assert.equal(run("webOptions('pos_a')[0].id"),'cm_new');
  assert.throws(()=>run("state.routeBook.positions=[];validateBackup(state)"));
});

test('web growth excludes first inventory, subsequent corrections and undone stages',()=>{
  const {run}=coachingApp(0);
  run("state=withRating(state,'g13',2);const growth=()=>webGrowth(webInventory('Guard')).length");
  assert.equal(run('growth()'),0);
  run("state=withRating(state,'g13',3);state=withRating(state,'g13',4,{correction:true})");
  assert.equal(run('growth()'),0);
  run("undoRating(ratingHistory('g13').at(-1))");
  assert.equal(run('growth()'),1);
  run("undoRating(ratingHistory('g13').at(-1))");
  assert.equal(run('growth()'),0);
});

test('round lengths are independent of outcomes, partial counts, class time and assessments',()=>{
  const {run}=coachingApp(0);
  run("const d=newSessionDraft();d.spars=3;d.minutes=90;d.timingChanged=true;d.roundTiming={seconds:300,extra:[]};changeGrid(d,'plus','peer','win');changeGrid(d,'plus','peer','even')");
  assert.equal(run('liveSeconds(buildSessionUpdate(d).sessions[0])'),900);
  run('d.spars=5;d.roundTiming.extra.push({count:2,seconds:360});storeDraft(d);const mixed=buildSessionUpdate(recoveredDraft());restoreBackup(prepareBackup(JSON.stringify(mixed)).data)');
  assert.equal(run('liveSeconds(state.sessions[0])'),1620);
  assert.equal(run('totals(state.sessions).hours'),1.5);
  assert.equal(run('totals(state.sessions).rounds'),5);
  assert.equal(run('development().assessed'),0);
  assert.equal(run('usualLength()'),null);
  run("const edit=newSessionDraft(state.sessions[0].id);edit.roundTiming.extra[0].seconds=215;edit.timingChanged=true;edit.roundsPartial=true");
  assert.equal(run("liveSeconds(buildSessionUpdate(edit).sessions[0])"),1330);
  assert.equal(run("liveSummary([edit]).full"),0);
  assert.equal(run('liveSeconds(state.sessions[0])'),1620);
  assert.throws(()=>run("edit.minutes=20;buildSessionUpdate(edit)"),/exceeds/);
  assert.throws(()=>run("edit.minutes=90;edit.spars=2;buildSessionUpdate(edit)"),/one round/);
});

test('explicit zero and unknown live time differ, legacy length survives backfill and clear',()=>{
  const {run}=boot({...v4,sessions:[{id:'a',discipline:'nogi',date:'2026-09-30',minutes:90,spars:5,sparMins:5}]});
  assert.equal(run('liveSeconds(state.sessions[0])'),1500);
  assert.equal(run('liveSeconds({spars:3,sparMins:0})'),null);
  assert.equal(run('liveSeconds({spars:null,sparMins:5})'),null);
  assert.equal(run('liveSeconds({spars:0})'),0);
  assert.equal(run('usualLength()'),null);
  assert.deepEqual(run('liveSummary([...state.sessions,{spars:0},{spars:4}])'),{seconds:1500,known:2,full:2,count:3,rounds:5});
  run("const d=newSessionDraft('a');d.timingChanged=true;d.roundTiming=null;state=buildSessionUpdate(d)");
  assert.equal(run('liveSeconds(state.sessions[0])'),null);
  assert.equal(run('state.sessions[0].sparMins'),5);
  run("const e=newSessionDraft('a');e.timingChanged=true;e.roundTiming={seconds:275,extra:[]};state=buildSessionUpdate(e)");
  assert.equal(run('usualLength()'),275);
  assert.throws(()=>run("state.sessions[0].roundTiming.seconds=-1;validateBackup(state)"));
});

test('career XP has stable check, event and log identities through duplicate edits, restore and reset',()=>{
  const {run}=coachingApp(2);
  run("state.sessions[0].liveMoves=['g13','g13','g2'];state.sessions[1].liveMoves=['g2'];state.comps.push({id:'one',date:todayISO(),matches:[{result:'loss'},{result:'win'}]})");
  assert.equal(run('careerStats().xp'),70);
  run("state=withRating(state,'g13',2);state=withRating(state,'g13',3);state=withRating(state,'g13',0);state=withRating(state,'g13',3);restoreBackup(prepareBackup(JSON.stringify(state)).data)");
  assert.equal(run('careerStats().xp'),70);
  assert.equal(run('careerStats().awards.filter(a=>a.move).length'),1);
  run("state.sessions[0].notes='Changed';state.comps[0].matches=[];state.routeBook={edges:STARTERS}");
  assert.equal(run('careerStats().xp'),40);
  run("state.sessions=[];state=withRating(state,'g13',0)");
  assert.equal(run('careerStats().xp'),20);
});

test('undated inventory, unconfirmed credit, corrections and undo cannot farm XP',()=>{
  const {run}=coachingApp(0);
  run("state.moves.g13.state=4;state=withRating(state,'e1',4);state=withRating(state,'st5',2);state=withRating(state,'st5',3);state=withRating(state,'e4',2);state=withRating(state,'e4',3,{correction:true})");
  assert.equal(run('careerStats().xp'),0);
  run("state=withRating(state,'e5',2);state=withRating(state,'e5',3)");
  assert.equal(run('careerStats().xp'),20);
  run("undoRating(ratingHistory('e5').at(-1))");
  assert.equal(run('careerStats().xp'),0);
});

test('reviews, rolling totals, annual recap and career share no-gi source records',()=>{
  const {run}=coachingApp(6);
  run(`state.sessions[0].discipline='gi';state.sessions[1].discipline='unknown';
    for(const s of state.sessions){s.spars=3;s.minutes=90;s.sparMins=5;s.worked=['sweeps'];s.liveMoves=['g13','g2']}
    state.sessions[2].roundsPartial=true;state.sessions[3].sparMins=null;
    state.taps=[{id:'t',dir:'in',date:state.sessions[0].date,sessionId:state.sessions[0].id,sub:'rnc'}];
    const report=periodStats('2026-01-01','2027-01-01')`);
  assert.equal(run('report.volume.hours'),6);
  assert.equal(run('report.live.seconds'),2700);
  assert.equal(run('report.live.full'),2);
  assert.equal(run('report.taps.inCount'),0);
  assert.equal(run('report.branches[0][1]'),4);
  assert.equal(run('report.strengths[0][1]'),4);
  assert.equal(run('careerStats().days'),4);
  assert.equal(run("periodStats(reportRange('30').from,reportRange('30').to).live.seconds"),2700);
});

test('competition references only current saved paths, upcoming coach uses them and they confer no points',()=>{
  const {run}=coachingApp(0);
  run("state.routeBook=linkedBook(routeBook(),STARTERS[4],STARTERS[1]);state.comps=[{id:'c',date:todayISO(),name:'Open',matches:[],webPath:webPaths()[0]}]");
  assert.match(run("coachFindings().find(x=>x.compId==='c').suggestion"),/Knee cut/);
  assert.equal(run('careerStats().xp'),0);
  assert.equal(run('development().coverage'),0);
  run("state.routeBook=editedRoutes(routeBook(),null,1,true)");
  assert.equal(run('!!savedPath(state.comps[0])'),false);
});

test('web focus prefers a connected predecessor, respects Live and deduplicates alternate landings',()=>{
  const {run}=coachingApp(0);
  run("const ui={webFilter:'live'};state.routeBook=linkedBook({edges:[STARTERS[0]]},STARTERS[4],STARTERS[1])");
  assert.equal(run("webNext(STARTERS[4]).length"),0);
  run("state.moves.g13.state=3;state.moves.p1.state=3;state.moves.st5.state=4");
  assert.equal(run("webEntries('half-top','p1')[0].id"),'g13');
  assert.equal(run("webNext(STARTERS[4])[0].id"),'p1');
  run("ui.webFilter='explore';const ids=webNext(STARTERS[4]).map(e=>e.id)");
  assert.equal(run('new Set(ids).size'),run('ids.length'));
  assert.throws(()=>run("state.routeBook.positions=[{id:['pos_a'],group:'Guard',name:'Bad ID'}];validateRoutes(state)"),/custom position/);
  assert.throws(()=>run("delete state.routeBook.edges;validateRoutes(state)"),/map connections/);
});

test('drafts protect mixed groups against unintentional clearing and reject malformed lengths',()=>{
  const {run}=coachingApp(0);
  run("const d=newSessionDraft();d.minutes=60;d.spars=null;d.roundTiming={seconds:300,extra:[{count:1,seconds:215}]};d.timingChanged=true");
  assert.throws(()=>run("buildSessionUpdate(d)"),/round count/);
  assert.throws(()=>run("d.roundTiming.extra=[null];storeDraft(d);recoveredDraft()"),/draft/);
  assert.equal(run('liveSeconds({minutes:0,spars:1,sparMins:5})'),null);
});

test('editing class duration alone never turns an inherited historical length into a learned default',()=>{
  const {run}=boot({...v4,sessions:[{id:'a',discipline:'nogi',date:'2026-09-30',minutes:90,spars:5,sparMins:5}]});
  run("const d=newSessionDraft('a');d.minutes=80;state=buildSessionUpdate(d)");
  assert.equal(run('liveSeconds(state.sessions[0])'),1500);
  assert.equal(run('usualLength()'),null);
  assert.throws(()=>run("const e=newSessionDraft('a');e.minutes=15;buildSessionUpdate(e)"),/historical length/);
});

test('timeline dates milestones by their first confirmed crossing and preserves streaks across gaps',()=>{
  const {run}=coachingApp(6);
  run("state.sessions.forEach((s,i)=>{s.date=addDays(todayISO(),i?-7*(i+2):0);s.minutes=300;s.spars=50});const line=careerStats().timeline");
  for(const label of ['25 mat hours','250 rounds','4-week streak']){
    assert.equal(run(`line.filter(a=>a.label==='${label}').length`),1);
  }
  assert.equal(run("line.find(a=>a.label==='25 mat hours').date"),run('state.sessions[1].date'));
  assert.equal(run('careerStats().best'),5);
});
