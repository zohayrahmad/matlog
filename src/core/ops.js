/* =========================================================
   Pure state operations. Each returns a new state and never
   drops a field it doesn't own. Writes stay readable by
   Mat Log 2.0 (verified in tests/compat.test.mjs).
   ========================================================= */
import { todayISO, fromISODate } from './dates.js';

const clone = v => JSON.parse(JSON.stringify(v));
const uid = prefix => `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

/* ---------- sessions ---------- */
export function emptyDraft(state, { date = todayISO(), slot = null } = {}) {
  const last = state.sessions.find(s => s.discipline !== 'gi') || {};
  return {
    id: null, date, type: slot?.type || (last.type === 'comp' ? 'class' : last.type) || 'class',
    minutes: slot?.minutes ?? null, spars: null, roundMinutes: null, timingTouched: false,
    rollFeel: null, mood: null, rolls: {}, workOn: [], worked: [], workOnNote: '', notes: '', covered: '',
    moves: [], injury: '', tapsIn: {}, tapsOut: {}, positional: [], camp: null,
  };
}

export function draftFrom(state, id) {
  const s = state.sessions.find(x => x.id === id);
  if (!s) return null;
  const taps = (state.taps || []).filter(t => t.sessionId === id);
  const tally = dir => taps.filter(t => t.dir === dir).reduce((m, t) => ({ ...m, [t.sub]: (m[t.sub] || 0) + 1 }), {});
  const t = s.roundTiming;
  const rm = t && !t.extra?.length && t.seconds % 60 === 0 ? t.seconds / 60 : (Number.isFinite(s.sparMins) && s.sparMins > 0 && !t ? s.sparMins : null);
  return {
    id, date: s.date, type: s.type || 'class', minutes: s.minutes ?? null, spars: s.spars ?? null,
    roundMinutes: rm, timingTouched: false,
    rollFeel: s.rollFeel ?? null, legacyFeel: s.feel ?? null, mood: s.mood ?? null,
    rolls: clone(s.rolls || {}), workOn: [...(s.workOn || [])], worked: [...(s.worked || [])],
    workOnNote: s.workOnNote || '', notes: s.notes || '', covered: s.covered || '',
    moves: [...(s.moves || [])], injury: s.injury || '', tapsIn: tally('in'), tapsOut: tally('out'),
    positional: clone(s.positional || []), camp: s.camp ? { ...s.camp } : null,
  };
}

const cleanRolls = rolls => {
  const out = {};
  for (const [lvl, r] of Object.entries(rolls || {})) {
    const c = {};
    for (const k of ['win', 'even', 'loss']) if (r?.[k] > 0) c[k] = r[k];
    if (Object.keys(c).length) out[lvl] = c;
  }
  return out;
};

/** Save a draft as a new or edited session. Unknown fields on an existing session are kept. */
export function saveSession(state, d) {
  const next = clone(state);
  const existing = d.id ? next.sessions.find(s => s.id === d.id) : null;
  const id = existing ? existing.id : uid('ses');
  const minutes = Number.isFinite(d.minutes) && d.minutes > 0 ? Math.round(d.minutes) : null;
  const rollCount = Object.values(d.rolls || {}).reduce((a, r) => a + (r.win || 0) + (r.even || 0) + (r.loss || 0), 0);
  const spars = Number.isFinite(d.spars) ? Math.max(d.spars, rollCount) : rollCount || null;
  const fields = {
    date: d.date, type: d.type || 'class', minutes, spars,
    rolls: cleanRolls(d.rolls), rollFeel: d.rollFeel || null,
    workOn: [...new Set(d.workOn || [])], worked: [...new Set(d.worked || [])],
    workOnNote: (d.workOnNote || '').trim(), notes: (d.notes || '').trim(), covered: (d.covered || '').trim(),
    moves: [...new Set(d.moves || [])], injury: (d.injury || '').trim(),
    positional: (d.positional || []).filter(p => p && p.pos && p.result),
  };
  if (d.mood != null) fields.mood = d.mood;
  if (d.camp?.id) fields.camp = { id: d.camp.id, drill: !!d.camp.drill, outcome: d.camp.outcome || 'none' };
  else if (existing?.camp) fields.camp = existing.camp;
  // Round length: only written when set here, and only when it fits inside the class.
  if (!existing || d.timingTouched) {
    const secs = d.roundMinutes > 0 ? Math.round(d.roundMinutes * 60) : null;
    if (secs && spars > 0 && (minutes == null || spars * secs <= minutes * 60)) fields.roundTiming = { seconds: secs, extra: [] };
    else if (existing && d.timingTouched) fields.roundTiming = null;
  }
  if (existing) Object.assign(existing, fields);
  else next.sessions.push({ id, discipline: 'nogi', sparMins: null, feel: null, mood: null, partners: [], focus: {}, ...fields });

  // Taps logged with this session are rewritten from the tally; older unlinked taps are untouched.
  const linked = (next.taps || []).filter(t => t.sessionId === id);
  next.taps = (next.taps || []).filter(t => t.sessionId !== id);
  const ts = fromISODate(d.date) + 12 * 3600000;
  let added = 0;
  for (const [dir, map] of [['in', d.tapsIn], ['out', d.tapsOut]]) {
    for (const [sub, n] of Object.entries(map || {})) {
      for (let i = 0; i < n; i++) { next.taps.push({ id: `tap_${id}_${dir}_${sub}_${i}`, dir, sub, date: d.date, ts, sessionId: id }); added++; }
    }
  }
  const s = next.sessions.find(x => x.id === id);
  if (added && !s.tapCoverage) s.tapCoverage = 'partial';
  if (!added && linked.length && s.tapCoverage === 'partial') delete s.tapCoverage;
  next.sessions.sort((x, y) => y.date.localeCompare(x.date) || String(y.id).localeCompare(String(x.id)));
  return { next, id };
}

export function deleteSession(state, id) {
  const next = clone(state);
  const session = next.sessions.find(s => s.id === id);
  next.sessions = next.sessions.filter(s => s.id !== id);
  const taps = next.taps.filter(t => t.sessionId === id);
  next.taps = next.taps.filter(t => t.sessionId !== id);
  return { next, removed: { session, taps } };
}
export function restoreSession(state, removed) {
  const next = clone(state);
  if (!removed?.session || next.sessions.some(s => s.id === removed.session.id)) return next;
  next.sessions.push(removed.session);
  next.taps.push(...removed.taps);
  next.sessions.sort((x, y) => y.date.localeCompare(x.date) || String(y.id).localeCompare(String(x.id)));
  return next;
}

/* ---------- ratings (identical rules to 2.0: ordered history, undo retracts) ---------- */
export function ratingKind(from, to, correction) {
  if (correction) return 'correction';
  if (!to) return 'reset';
  if (!from) return 'assessment';
  return to > from ? 'progress' : 'reassessment';
}
export function rate(state, id, to, { date = todayISO(), sessionId = null, correction = false } = {}) {
  const move = state.moves[id] || { state: 0, notes: '' };
  const from = move.state;
  if (from === to) return { next: state, change: null };
  const change = { moveId: id, from, to, date, kind: ratingKind(from, to, correction), source: sessionId == null ? 'manual' : 'session', ...(sessionId == null ? {} : { sessionId }) };
  const updated = { ...move, state: to, ratingHistory: [...(move.ratingHistory || []), change] };
  return { next: { ...state, moves: { ...state.moves, [id]: updated } }, change };
}
export function undoRate(state, change) {
  const move = state.moves[change?.moveId];
  if (!move || move.ratingHistory?.at(-1) !== change && JSON.stringify(move.ratingHistory?.at(-1)) !== JSON.stringify(change)) return state;
  const history = move.ratingHistory.slice(0, -1);
  const updated = { ...move, state: change.from, ratingHistory: history };
  if (!history.length) delete updated.ratingHistory;
  return { ...state, moves: { ...state.moves, [change.moveId]: updated } };
}
export function setMoveNotes(state, id, notes) {
  return { ...state, moves: { ...state.moves, [id]: { ...state.moves[id], notes } } };
}

/* ---------- camps ---------- */
export function startCamp(state, camp) {
  const next = clone(state);
  next.camps = (next.camps || []).map(c => (c.status === 'active' ? { ...c, status: 'ended', endedAt: todayISO() } : c));
  next.camps.push(camp);
  return next;
}
export function closeCamp(state, id, review) {
  const next = clone(state);
  const c = next.camps.find(x => x.id === id);
  if (c) Object.assign(c, { status: 'done', endedAt: todayISO(), ...(review ? { review } : {}) });
  return next;
}
export function abandonCamp(state, id) {
  const next = clone(state);
  const c = next.camps.find(x => x.id === id);
  if (c) Object.assign(c, { status: 'ended', endedAt: todayISO() });
  return next;
}

/* ---------- study ---------- */
export function logStudy(state, entry) {
  const next = clone(state);
  next.study = next.study || [];
  next.study.push({ id: uid('st'), date: todayISO(), tested: false, ...entry });
  return next;
}
export function updateStudy(state, id, patch) {
  const next = clone(state);
  const s = next.study.find(x => x.id === id);
  if (s) Object.assign(s, patch);
  return next;
}

/* ---------- drills ---------- */
export function logDrill(state, entry) {
  const next = clone(state);
  next.drillLog.push({ id: uid('dr'), date: todayISO(), ...entry });
  return next;
}

/* ---------- settings, rank, goals ---------- */
export function setSchedule(state, schedule) {
  return { ...state, settings: { ...state.settings, schedule } };
}
export function setSettings(state, patch) {
  return { ...state, settings: { ...state.settings, ...patch } };
}
export function setProfile(state, patch) {
  return { ...state, profile: { ...state.profile, ...patch } };
}
export function setGoal(state, perWeek) {
  return { ...state, goals: { ...state.goals, perWeek } };
}
export function setRank(state, belt, stripes, date = todayISO()) {
  if (belt === state.belt && stripes === state.stripes) return state;
  const next = clone(state);
  if (belt !== state.belt) next.beltStartedAt = fromISODate(date);
  next.belt = belt; next.stripes = stripes;
  next.promotions.push({ date, belt, stripes });
  return next;
}

/* ---------- competitions ---------- */
export function upsertComp(state, comp) {
  const next = clone(state);
  const i = next.comps.findIndex(c => c.id === comp.id);
  const merged = { matches: [], weighIns: [], done: {}, ...(i >= 0 ? next.comps[i] : {}), ...comp };
  if (i >= 0) next.comps[i] = merged; else next.comps.push({ ...merged, id: comp.id || uid('comp') });
  return next;
}
export function deleteComp(state, id) {
  return { ...state, comps: state.comps.filter(c => c.id !== id) };
}
export function saveMatch(state, compId, match, index = null) {
  const next = clone(state);
  const c = next.comps.find(x => x.id === compId);
  if (index == null) c.matches.push(match); else c.matches[index] = match;
  return next;
}
export function deleteMatch(state, compId, index) {
  const next = clone(state);
  next.comps.find(x => x.id === compId).matches.splice(index, 1);
  return next;
}
export function addWeighIn(state, compId, kg, date = todayISO()) {
  const next = clone(state);
  const c = next.comps.find(x => x.id === compId);
  c.weighIns = c.weighIns.filter(w => w.date !== date).concat({ date, kg });
  return next;
}

/* ---------- custom moves ---------- */
export function addCustomMove(state, name, cat) {
  const next = clone(state);
  const id = 'cm_' + Date.now();
  next.customMoves.push({ id, cat, name });
  next.moves[id] = { state: 0, notes: '' };
  return { next, id };
}
