/* Data safety. The new app must:
   1. read every field of a 2.0 save and write it back unchanged unless it owns it,
   2. keep the exact previous bytes before its first write,
   3. only write data that Mat Log 2.0 itself still accepts (so you can always roll back). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fixture, NOW } from './fixture.mjs';
import { legacyApp } from './legacy-harness.mjs';
import { clock } from '../src/core/dates.js';
import { normalise, createStore, readBackup, STORAGE_KEY, FIRST_RUN_COPY } from '../src/core/store.js';
import * as ops from '../src/core/ops.js';
import { newCamp } from '../src/core/camps.js';
import { analyse } from '../src/core/coach.js';

clock.now = () => NOW;

function memoryStorage(init = {}) {
  const m = new Map(Object.entries(init));
  return {
    getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k),
    key: i => [...m.keys()][i] ?? null, get length() { return m.size; }, dump: () => Object.fromEntries(m),
  };
}

/** Every leaf of `a` must exist in `b` with the same value (b may add things). */
function assertSuperset(a, b, path = '$') {
  if (a === null || typeof a !== 'object') return assert.deepEqual(b, a, `changed at ${path}`);
  assert.ok(b !== null && typeof b === 'object', `missing object at ${path}`);
  for (const k of Object.keys(a)) {
    if (Array.isArray(a)) continue;
    assert.ok(Object.hasOwn(b, k), `dropped ${path}.${k}`);
    assertSuperset(a[k], b[k], `${path}.${k}`);
  }
  if (Array.isArray(a)) {
    assert.ok(Array.isArray(b), `${path} no longer an array`);
    // arrays of records are compared by id where possible
    for (const item of a) {
      const match = item && typeof item === 'object' && 'id' in item ? b.find(x => x?.id === item.id) : b.find(x => JSON.stringify(x) === JSON.stringify(item));
      assert.ok(match !== undefined, `lost array item at ${path}: ${JSON.stringify(item).slice(0, 80)}`);
      if (item && typeof item === 'object') assertSuperset(item, match, `${path}[${item.id ?? '?'}]`);
    }
  }
}

test('normalising a 2.0 save loses nothing', () => {
  const input = fixture();
  const { data } = normalise(input);
  assertSuperset(input, data);
});

test('the old app accepts its own fixture (sanity check of the oracle)', () => {
  assert.doesNotThrow(() => legacyApp().validate(fixture()));
});

function exercise(state) {
  let s = state;
  // log a new session with everything the debrief can produce
  let r = ops.saveSession(s, {
    ...ops.emptyDraft(s, { date: '2026-12-22' }), minutes: 75, spars: 4, roundMinutes: 5, timingTouched: true, rollFeel: 'mixed', mood: 4,
    rolls: { higher: { loss: 1, even: 1 }, newer: { win: 2 } }, workOn: ['leg-locks', 'standup'], worked: ['guard-retention'],
    notes: 'Knee fine', covered: 'Ashi defence', moves: ['l8'], injury: '', tapsIn: { ankle: 1 }, tapsOut: { triangle: 2 },
    positional: [{ pos: 'legs-bottom', result: 'win' }, { pos: 'legs-bottom', result: 'loss' }],
  });
  s = r.next;
  const newId = r.id;
  // edit an existing 2.0 session without touching timing
  const edited = ops.draftFrom(s, s.sessions.find(x => x.date === '2026-12-20').id);
  s = ops.saveSession(s, { ...edited, notes: 'Edited note', tapsIn: { ankle: 1 } }).next;
  // edit a legacy v1 session
  const legacy = ops.draftFrom(s, s.sessions.find(x => x.date === '2025-10-13').id);
  s = ops.saveSession(s, { ...legacy, rollFeel: 'strong' }).next;
  // ratings
  s = ops.rate(s, 'l8', 2).next;
  s = ops.rate(s, 'p1', 1).next;
  // camp, study, drill, schedule, rank, goals, comp
  s = ops.startCamp(s, newCamp(s, 'leg-locks', { start: '2026-12-22' }));
  s = ops.logStudy(s, { area: 'leg-locks', title: 'Ankle lock defence', url: 'https://www.youtube.com/results?search_query=x', takeaway: 'Clear the knee line' });
  s = ops.logDrill(s, { mode: 'partner', items: ['Boot & hide'], moves: ['l8'], campId: s.camps[0].id });
  s = ops.setSchedule(s, [{ id: 'sl_1', day: 1, time: '12:30', minutes: 75, type: 'class' }, { id: 'sl_2', day: 2, time: '18:00', minutes: 75, type: 'class' }]);
  s = ops.setRank(s, 'white', 1, '2026-12-22');
  s = ops.setGoal(s, 3);
  s = ops.upsertComp(s, { id: 'comp_new', name: 'Spring Open', date: '2027-03-14', division: '-66kg', weightLimit: 66, notes: '' });
  s = ops.saveMatch(s, 'comp_new', { result: 'win', method: 'sub', sub: 'triangle', score: '', opponent: '', notes: 'Closed guard' });
  s = ops.addWeighIn(s, 'comp_new', 67.2);
  s = ops.addCustomMove(s, 'Choi bar', 'Top control & submissions').next;
  // delete then undo
  const del = ops.deleteSession(s, newId);
  s = ops.restoreSession(del.next, del.removed);
  return s;
}

test('everything the new app writes is still a valid Mat Log 2.0 save', () => {
  const { data } = normalise(fixture());
  const after = exercise(data);
  const legacy = legacyApp();
  assert.doesNotThrow(() => legacy.validate(after));
  const back = legacy.migrate(after);
  // and 2.0's own migration keeps the new app's additions
  assert.equal(back.camps.length, 1);
  assert.equal(back.study.length, 1);
  assert.equal(back.settings.schedule.length, 2);
  assert.equal(back.sessions.length, after.sessions.length);
});

test('edits keep fields the new app does not own', () => {
  const { data } = normalise(fixture());
  const id = data.sessions.find(x => x.date === '2026-12-20').id;
  const before = data.sessions.find(x => x.id === id);
  const { next } = ops.saveSession(data, { ...ops.draftFrom(data, id), notes: 'changed' });
  const after = next.sessions.find(x => x.id === id);
  for (const k of ['opponents', 'logRevision', 'liveMoves', 'roundsPartial', 'tapCoverage', 'roundTiming', 'workedNote', 'discipline']) {
    assert.deepEqual(after[k], before[k], k);
  }
  assert.equal(after.notes, 'changed');
});

test('the first write keeps the exact previous bytes, and conflicts are refused', () => {
  const raw = JSON.stringify(fixture());
  const storage = memoryStorage({ [STORAGE_KEY]: raw });
  const store = createStore(storage);
  const { state } = store.load();
  store.write(ops.setGoal(state, 3));
  assert.equal(storage.getItem(FIRST_RUN_COPY), raw);
  // a second write does not overwrite the copy
  store.write(ops.setGoal(state, 2));
  assert.equal(storage.getItem(FIRST_RUN_COPY), raw);
  // another tab changes the save underneath us
  storage.setItem(STORAGE_KEY, raw);
  assert.throws(() => store.write(ops.setGoal(state, 5)), /Another window/);
});

test('an unreadable save is preserved, never overwritten', () => {
  const storage = memoryStorage({ [STORAGE_KEY]: '{oops' });
  const store = createStore(storage);
  const r = store.load();
  assert.ok(r.error);
  assert.equal(storage.getItem(STORAGE_KEY + '_unreadable'), '{oops');
  assert.throws(() => store.write(r.state));
  assert.equal(storage.getItem(STORAGE_KEY), '{oops');
});

test('older backups (v1) are upgraded like 2.0 did', () => {
  const v1 = { startedAt: 1757462400000, belt: 'white', stripes: 0, moves: { f1: { state: 4, notes: '' } }, customMoves: [],
    sessions: [{ id: 'ses_1', date: '2026-09-30', minutes: 90, spars: 4, sparMins: 5, taught: 'ankle locks', drilled: '', stuck: 'protecting my guard on bottom, finishing subs', fix: 'stand up still', mood: 4, notes: '' }],
    taps: [{ id: 'tap_1', dir: 'in', sub: 'Rear Naked', ts: 1780859868108 }], focus: [], reviews: [], filter: 'all' };
  const { data, summary } = readBackup(JSON.stringify(v1));
  assert.equal(summary.sessions, 1);
  assert.deepEqual(data.sessions[0].workOn.sort(), ['finishing', 'guard-retention', 'standup']);
  assert.equal(data.taps[0].date, '2026-06-07');
  assert.doesNotThrow(() => legacyApp().validate(data));
});

test('a backup from a newer app is refused', () => {
  assert.throws(() => readBackup(JSON.stringify({ ...fixture(), schemaVersion: 6 })), /newer Mat Log/);
});

test('rating history stays valid for 2.0 through rate and undo', () => {
  const { data } = normalise(fixture());
  const { next, change } = ops.rate(data, 'g1', 3);
  assert.equal(next.moves.g1.ratingHistory.at(-1).kind, 'reassessment');
  const undone = ops.undoRate(next, change);
  assert.equal(undone.moves.g1.state, 4);
  assert.equal(undone.moves.g1.ratingHistory.length, 1);
  assert.doesNotThrow(() => legacyApp().validate(undone));
  // analysis still runs on the result
  assert.ok(analyse(undone).priorities.length > 0);
});

test('the service worker precaches every file the app needs offline', async () => {
  const fs = await import('node:fs');
  const sw = fs.readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
  const need = [];
  const walk = dir => { for (const f of fs.readdirSync(new URL(`../${dir}/`, import.meta.url))) { const p = `${dir}/${f}`; if (fs.statSync(new URL('../' + p, import.meta.url)).isDirectory()) walk(p); else need.push(p); } };
  for (const d of ['src', 'styles', 'fonts']) walk(d);
  for (const f of need) assert.ok(sw.includes(`'./${f}'`), `sw.js is missing ${f}`);
  for (const m of sw.matchAll(/'\.\/([^']+)'/g)) assert.ok(fs.existsSync(new URL('../' + m[1], import.meta.url)), `sw.js lists a missing file ${m[1]}`);
});
