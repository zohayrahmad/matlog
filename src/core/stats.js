/* Pure training statistics over a Mat Log state. */
import { COMMON_SUBS } from './catalogue.js';
import { addDays, daysBetween, todayISO, weekStart, weekday } from './dates.js';
import { bodyParts, bodySide } from './areas.js';

/** Sessions that count. Gi is excluded; unknown discipline is treated as no-gi. */
export const counted = state => state.sessions.filter(s => s.discipline !== 'gi');

export const between = (sessions, from, to) => sessions.filter(s => s.date >= from && s.date < to);
export const recent = (sessions, days, today = todayISO()) => sessions.filter(s => s.date > addDays(today, -days) && s.date <= today);

export function medianMinutes(sessions) {
  const known = sessions.map(s => s.minutes).filter(n => Number.isFinite(n) && n > 0).sort((a, b) => a - b);
  if (!known.length) return null;
  return known[Math.floor(known.length / 2)];
}

/** Totals. Unknown durations are estimated with the median and reported separately. */
export function totals(sessions) {
  const med = medianMinutes(sessions) ?? 60;
  let minutes = 0, estimated = 0, rounds = 0;
  for (const s of sessions) {
    if (Number.isFinite(s.minutes) && s.minutes > 0) minutes += s.minutes;
    else { minutes += med; estimated++; }
    rounds += Number.isFinite(s.spars) ? s.spars : 0;
  }
  return { count: sessions.length, minutes, hours: minutes / 60, estimated, rounds };
}

/* ---------- how rolls felt ---------- */
export function feelOf(s) {
  if (s.rollFeel) return s.rollFeel;
  if (s.feel === 1 || s.feel === 2) return 'tough';
  if (s.feel === 3) return 'mixed';
  if (s.feel === 4) return 'strong';
  return null;
}
export const FEELS = [
  { id: 'tough', label: 'Tough', hint: 'Mostly surviving' },
  { id: 'mixed', label: 'Mixed', hint: 'Traded positions' },
  { id: 'strong', label: 'Strong', hint: 'Imposed my game' },
];

/* ---------- rounds by level ---------- */
export const LEVELS = [
  { id: 'higher', label: 'Higher', long: 'More experienced', benchmark: 0.35 },
  { id: 'peer', label: 'Similar', long: 'Similar level', benchmark: 0.5 },
  { id: 'newer', label: 'Newer', long: 'Newer than you', benchmark: 0.75 },
];
export const RESULTS = [
  { id: 'loss', label: 'Lost' },
  { id: 'even', label: 'Even' },
  { id: 'win', label: 'Won' },
];
export function rollStats(sessions) {
  const out = {};
  for (const l of LEVELS) out[l.id] = { win: 0, even: 0, loss: 0, n: 0, score: 0 };
  for (const s of sessions) {
    for (const [lvl, r] of Object.entries(s.rolls || {})) {
      if (!out[lvl] || !r) continue;
      for (const k of ['win', 'even', 'loss']) out[lvl][k] += Number(r[k]) || 0;
    }
  }
  for (const [lvl, o] of Object.entries(out)) {
    o.n = o.win + o.even + o.loss;
    // Against higher belts, holding them even is the standard.
    o.score = o.n ? (lvl === 'higher' ? (o.win + o.even) / o.n : (o.win + o.even * 0.5) / o.n) : null;
  }
  return out;
}
export const rollCount = s => Object.values(s.rolls || {}).reduce((a, r) => a + (r.win || 0) + (r.even || 0) + (r.loss || 0), 0);

/* ---------- submissions ---------- */
const SUB_ORDER = ['armtri', 'darce', 'rnc', 'heelhook', 'kneebar', 'ankle', 'armbar', 'triangle', 'guillotine', 'kimura', 'americana'];
export function normalizeSub(text) {
  if (!text) return 'other';
  if (COMMON_SUBS.some(c => c.id === text)) return text;
  for (const id of SUB_ORDER) if (COMMON_SUBS.find(c => c.id === id).re.test(text)) return id;
  return 'other';
}
export const subLabel = id => (COMMON_SUBS.find(c => c.id === id) || { label: 'Other' }).label;
export function tapSummary(taps) {
  const tally = dir => {
    const m = new Map();
    for (const t of taps) if (t.dir === dir) { const k = normalizeSub(t.sub); m.set(k, (m.get(k) || 0) + 1); }
    return [...m].sort((a, b) => b[1] - a[1]);
  };
  return {
    against: taps.filter(t => t.dir === 'in').length,
    landed: taps.filter(t => t.dir === 'out').length,
    caughtBy: tally('in'),
    caught: tally('out'),
  };
}
export const tapsBetween = (taps, from, to) => taps.filter(t => t.date && t.date >= from && t.date < to);

/* ---------- weeks ---------- */
export function weekCount(sessions, weekIso) {
  const to = addDays(weekIso, 7);
  return sessions.filter(s => s.date >= weekIso && s.date < to).length;
}
export function weeklySeries(sessions, n, end = todayISO()) {
  const last = weekStart(end);
  const out = [];
  for (let i = n - 1; i >= 0; i--) {
    const week = addDays(last, -7 * i);
    const list = between(sessions, week, addDays(week, 7));
    out.push({ week, count: list.length, minutes: totals(list).minutes });
  }
  return out;
}
/** Consecutive weeks meeting `target` (≥1 when no target). The current week counts once met. */
export function weekStreak(sessions, target, today = todayISO()) {
  const need = Math.max(1, target || 1);
  let week = weekStart(today), streak = 0;
  if (weekCount(sessions, week) >= need) streak++;
  week = addDays(week, -7);
  for (let i = 0; i < 520 && weekCount(sessions, week) >= need; i++, week = addDays(week, -7)) streak++;
  return streak;
}
export function bestStreak(sessions, target) {
  if (!sessions.length) return 0;
  const need = Math.max(1, target || 1);
  const counts = new Map();
  for (const s of sessions) { const w = weekStart(s.date); counts.set(w, (counts.get(w) || 0) + 1); }
  const first = weekStart(sessions.reduce((m, s) => (s.date < m ? s.date : m), sessions[0].date));
  let best = 0, run = 0;
  for (let w = first; w <= todayISO(); w = addDays(w, 7)) {
    if ((counts.get(w) || 0) >= need) best = Math.max(best, ++run); else run = 0;
  }
  return best;
}
export function perWeek(sessions, weeks, today = todayISO()) {
  const from = addDays(weekStart(today), -7 * (weeks - 1));
  const n = sessions.filter(s => s.date >= from && s.date <= today).length;
  const elapsed = weeks - 1 + (weekday(today) + 1) / 7;
  return n / elapsed;
}

/* ---------- injuries ---------- */
export function injuries(sessions) {
  return sessions.filter(s => (s.injury || '').trim()).map(s => ({
    date: s.date, text: s.injury.trim(), parts: bodyParts(s.injury), side: bodySide(s.injury), sessionId: s.id,
  }));
}
/** Same body part twice within 45 days, most recent first. */
export function recurringInjuries(sessions, today = todayISO()) {
  const recentList = injuries(sessions).filter(i => daysBetween(i.date, today) <= 60);
  const byPart = new Map();
  for (const i of recentList) for (const p of i.parts) {
    if (!byPart.has(p)) byPart.set(p, []);
    byPart.get(p).push(i);
  }
  const out = [];
  for (const [part, list] of byPart) {
    if (list.length >= 2 && daysBetween(list[list.length - 1].date, list[0].date) <= 45) out.push({ part, list, last: list[0].date });
  }
  return out.sort((a, b) => b.last.localeCompare(a.last));
}

/* ---------- live time ---------- */
/** Mirrors Mat Log 2.0: roundTiming wins; a legacy sparMins is a fallback; null when unknown or impossible. */
export function roundTimingOf(s) {
  if (Object.hasOwn(s, 'roundTiming')) return s.roundTiming;
  return Number.isFinite(s.sparMins) && s.sparMins > 0 ? { seconds: Math.round(s.sparMins * 60), extra: [] } : null;
}
export function liveSeconds(s) {
  if (s.spars === 0) return 0;
  const t = roundTimingOf(s);
  if (!s.spars || !t) return null;
  const rows = [{ count: s.spars - t.extra.reduce((n, g) => n + g.count, 0), seconds: t.seconds }, ...t.extra];
  if (rows.some(g => g.count <= 0 || !g.seconds)) return null;
  const total = rows.reduce((n, g) => n + g.count * g.seconds, 0);
  return s.minutes != null && total > s.minutes * 60 ? null : total;
}
