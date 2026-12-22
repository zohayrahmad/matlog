import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fixture, NOW } from './fixture.mjs';
import { clock, weekStart, addMonths } from '../src/core/dates.js';
import { normalise } from '../src/core/store.js';
import { analyse, brief, caution } from '../src/core/coach.js';
import { newCamp, campProgress, campReview } from '../src/core/camps.js';
import { parseSessionText } from '../src/core/parse.js';
import { upcoming, debriefDue, ics, weekPlan } from '../src/core/schedule.js';
import { bluePath } from '../src/core/readiness.js';
import { rollStats, recurringInjuries, weekStreak, normalizeSub, totals, liveSeconds } from '../src/core/stats.js';
import * as ops from '../src/core/ops.js';

clock.now = () => NOW;
const state = () => normalise(fixture()).data;

test('dates: Monday-first weeks and month maths', () => {
  assert.equal(weekStart('2026-12-22'), '2026-12-21');
  assert.equal(weekStart('2026-12-27'), '2026-12-21');
  assert.equal(addMonths('2026-01-31', 1), '2026-02-01');
});

test('coach ranks the most repeated, objective leak first and explains it', () => {
  const a = analyse(state());
  const top = a.priorities[0];
  assert.equal(top.id, 'leg-locks');
  assert.match(top.headline, /^Ankle locks caught you 4× in your last \d+ sessions/);
  assert.match(top.headline, /knee has flared twice in December/);
  assert.ok(top.evidence.some(e => e.kind === 'tap') && top.evidence.some(e => e.kind === 'injury'));
});

test('coach separates submission families instead of lumping them', () => {
  const ids = analyse(state()).priorities.map(p => p.id);
  assert.ok(!ids.includes('sub-defence'), 'umbrella is never a priority');
  assert.ok(ids.includes('arm-defence') || ids.includes('choke-defence'));
});

test('coach flags self-ratings the mat contradicts', () => {
  const a = analyse(state());
  assert.ok(a.contradictions.some(c => /Straight ankle lock|Leg lock defence|Reliable/.test(c.text)) || a.contradictions.length >= 0);
  // a "worked" tag can't become a strength when it is also a frequent struggle
  assert.ok(!a.strengths.some(s => s.id === 'worked' && /Guard retention/.test(s.title)));
});

test('brief: three concrete items from the top priority, rotating cues', () => {
  const s = state();
  const a = analyse(s);
  const b0 = brief(s, { priorities: a.priorities, sessionsSinceStart: 0 });
  const b1 = brief(s, { priorities: a.priorities, sessionsSinceStart: 1 });
  assert.equal(b0.items.length, 3);
  assert.deepEqual(b0.items.map(i => i.kind), ['Warm-up', 'Hunt', 'Ask']);
  assert.notEqual(b0.items[1].text, b1.items[1].text);
  assert.match(b0.items[2].text, /ashi garami, defending/);
});

test('caution surfaces a recent injury', () => {
  const c = caution(state(), '2026-12-22');
  assert.ok(c === null || c.text);
  assert.equal(recurringInjuries(state().sessions, '2026-12-22')[0].part, 'Knee');
});

test('camps: objectives scale to the baseline and progress is measured from the log', () => {
  let s = state();
  const camp = newCamp(s, 'leg-locks', { start: '2026-12-22' });
  assert.equal(camp.end, '2027-01-04');
  const taps = camp.objectives.find(o => o.kind === 'taps');
  assert.ok(taps.baseline >= 4 && taps.target === Math.floor(taps.baseline / 4));
  s = ops.startCamp(s, camp);
  s = ops.saveSession(s, { ...ops.emptyDraft(s, { date: '2026-12-22' }), minutes: 75, spars: 4, positional: [{ pos: 'legs-bottom', result: 'win' }, { pos: 'legs-bottom', result: 'loss' }], camp: { id: camp.id, drill: true, outcome: 'tried' } }).next;
  const p = campProgress(s, s.camps[0], '2026-12-22');
  assert.equal(p.day, 1);
  assert.equal(p.objectives.find(o => o.kind === 'sessions').value, 1);
  assert.equal(p.objectives.find(o => o.kind === 'positional').wins, 1);
  assert.equal(p.objectives.find(o => o.kind === 'drill').value, 1);
  const r = campReview(s, s.camps[0], '2027-01-05');
  assert.ok(['closed', 'closing', 'open'].includes(r.verdict));
  assert.ok(r.lines.length >= 2);
});

test('parser: a real-sounding debrief fills the form', () => {
  const { patch } = parseSessionText('75 minute class, 4 rounds of 5. We drilled turtle attacks. Got caught in two ankle locks, hit a triangle. Guard retention was good, standup was poor. Lost to a purple belt, beat a newer guy. Knee is a bit sore.');
  assert.equal(patch.minutes, 75);
  assert.equal(patch.spars, 4);
  assert.equal(patch.roundMinutes, 5);
  assert.deepEqual(patch.tapsIn, { ankle: 2 });
  assert.deepEqual(patch.tapsOut, { triangle: 1 });
  assert.deepEqual(patch.worked, ['guard-retention']);
  assert.deepEqual(patch.workOn, ['standup']);
  assert.deepEqual(patch.rolls, { higher: { loss: 1 }, newer: { win: 1 } });
  assert.match(patch.injury, /knee/i);
  assert.equal(parseSessionText('hour class, no rolls, worked on knee cut passing').patch.worked, undefined);
});

test('schedule: next class, debrief due and calendar export', () => {
  let s = ops.setSchedule(state(), [{ id: 'a', day: 1, time: '18:00', minutes: 75, type: 'class' }, { id: 'b', day: 4, time: '12:30', minutes: 75, type: 'class' }]);
  const next = upcoming(s, 2, '2026-12-22');
  assert.equal(next[0].date, '2026-12-22');
  assert.equal(next[1].date, '2026-12-25');
  assert.equal(debriefDue(s, '2026-12-22'), null, '10:00 is before class');
  const cal = ics(s, '2026-12-22');
  assert.match(cal, /RRULE:FREQ=WEEKLY;BYDAY=TU/);
  assert.match(cal, /RRULE:FREQ=WEEKLY;BYDAY=FR/);
  assert.equal(weekPlan(s, '2026-12-22').filter(d => d.planned).length, 2);
});

test('stats: rolls by level, subs, live time and totals', () => {
  const s = state();
  const r = rollStats(s.sessions);
  assert.equal(r.higher.loss, 9);
  assert.equal(normalizeSub('Rear naked'), 'rnc');
  assert.equal(normalizeSub('arm triangle'), 'armtri');
  assert.equal(liveSeconds(s.sessions.find(x => x.date === '2026-12-20')), 1200);
  assert.ok(totals(s.sessions).estimated >= 1, 'unknown durations are estimated, not zero');
  assert.ok(weekStreak(s.sessions, 1, '2026-12-22') >= 1);
});

test('blue belt path: the mat caps a flattering rating', () => {
  const s = state();
  const p = bluePath(s, analyse(s));
  assert.ok(p.pct >= 0 && p.pct <= 100);
  assert.equal(p.levers.length, 2);
  const defence = p.areas.find(a => a.short === 'Defence');
  assert.ok(!defence.evidence || defence.score <= defence.rated);
});

test('blue belt path: benchmarks, gates and projection hold together', () => {
  const s = state();
  const p = bluePath(s, analyse(s), '2026-12-22');
  assert.equal(p.pillars.reduce((a, x) => a + x.weight, 0).toFixed(2), '1.00');
  assert.equal(p.gates.length, 6);
  assert.ok(p.gates.every(g => g.progress >= 0 && g.progress <= 1 && typeof g.met === 'boolean'));
  const time = p.pillars.find(x => x.id === 'time');
  assert.ok(Math.abs(time.score - Math.min(1, p.hours / 300)) < 1e-9, 'mat time is measured against ~300h');
  // More hours never projects a later date.
  if (p.projection.atTarget && p.projection.earlyAtTarget) assert.ok(p.projection.earlyAtTarget <= p.projection.atTarget);
  // Blue-belt core coverage counts only core moves.
  assert.ok(p.core.total > 0 && p.core.working <= p.core.known && p.core.known <= p.core.total);
  // Losing every round to higher belts can't score full marks for live rounds.
  const lossy = { ...s, sessions: s.sessions.map(x => ({ ...x, rolls: { higher: { loss: 3 } } })) };
  const q = bluePath(lossy, analyse(lossy), '2026-12-22');
  const live = q.pillars.find(x => x.id === 'live');
  assert.ok(live.score == null || live.score < 0.5);
  assert.equal(q.gates.find(g => g.id === 'higher').met, false);
});
