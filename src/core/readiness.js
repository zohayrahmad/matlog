/* =========================================================
   Blue belt path. Self-ratings (the 2.0 rubric: 8 areas × 3 checks)
   are checked against what happens on the mat, then blended with
   mat time, live results and consistency.
   ========================================================= */
import { RUBRIC, CHECKS, TECH, CURRICULUM } from './catalogue.js';
import { AREA } from './areas.js';
import { counted, totals, rollStats, perWeek, recent } from './stats.js';
import { addDays, todayISO, fmtMonth, weekStart, weekday } from './dates.js';

const CATALOGUE = new Map(CURRICULUM.map(m => [m.id, m]));

function link(state, id) {
  const credit = state.moves[id]?.credit;
  if (credit) return { key: credit.source === 'excluded' ? null : credit.key, pending: false };
  const m = TECH.get(id);
  return { key: m?.check || null, pending: !!m?.ambiguous };
}

/** The 24 rubric checks, each at the best non-pending rating mapped to it (as in 2.0). */
export function ratedChecks(state) {
  const options = new Map(CHECKS.map(c => [c.key, []]));
  const ids = [...CURRICULUM.map(m => m.id), ...(state.customMoves || []).map(m => m.id)];
  for (const id of ids) {
    const l = link(state, id);
    if (l.key && options.has(l.key) && !l.pending) options.get(l.key).push({ id, level: state.moves[id]?.state || 0 });
  }
  return CHECKS.map(c => {
    const best = options.get(c.key).sort((a, b) => b.level - a.level)[0];
    return { ...c, level: best?.level || 0, best: best?.level ? best.id : null };
  });
}

/** Per rubric area: what you rated vs what the mat says. */
export function areaEvidence(analysis) {
  const status = new Map();
  const rank = { leak: 3, shaky: 2, working: 1 };
  const set = (i, s, why) => { if (i == null) return; const cur = status.get(i); if (!cur || rank[s] > rank[cur.status]) status.set(i, { status: s, why }); };
  for (const p of analysis.ranked || analysis.priorities) if (p.confidence !== 'early') set(p.area.rubric, p.confidence === 'strong' ? 'leak' : 'shaky', p.headline);
  for (const s of analysis.strengths) {
    if (s.id === 'finish' || s.id === 'landed') set(7, 'working', s.text);
  }
  return status;
}

/* Benchmarks. Promotion is the coach's call; these are the typical numbers.
   - Time: the Gold BJJ survey (1,948 people) puts white to blue at ~2.3 years;
     guides put it at roughly 250-400 mat hours. 300h is the midpoint.
   - Pace: the 18-30 month timelines assume about 3 sessions a week.
   - Live: share of rounds won (or held even against higher belts) that a
     blue-belt-ready white belt usually manages. Higher belts weigh most. */
export const HOURS_TARGET = 300, HOURS_RANGE = [250, 400], MONTHS_TYPICAL = 28, PACE_TARGET = 3;
export const LIVE = { higher: { bench: 0.35, weight: 0.5 }, peer: { bench: 0.5, weight: 0.3 }, newer: { bench: 0.75, weight: 0.2 } };
const PILLAR_WEIGHTS = { time: 0.35, skill: 0.35, live: 0.2, consistency: 0.1 };

/** Blue-belt core moves: share of the way to Reliable, averaged. */
export function coreCoverage(state) {
  const core = CURRICULUM.filter(m => m.core);
  const levels = core.map(m => state.moves[m.id]?.state || 0);
  return {
    total: core.length,
    score: levels.reduce((a, l) => a + l, 0) / (core.length * 4),
    known: levels.filter(l => l >= 1).length,
    working: levels.filter(l => l >= 3).length,
    reliable: levels.filter(l => l >= 4).length,
  };
}

const monthsBetween = (a, b) => (new Date(b) - new Date(a)) / (86400000 * 30.44);

export function bluePath(state, analysis, today = todayISO()) {
  const sessions = counted(state).filter(s => s.date <= today);
  const t = totals(sessions);
  const first = sessions.reduce((m, s) => (!m || s.date < m ? s.date : m), null);
  const months = first ? monthsBetween(first, today) : 0;
  const checks = ratedChecks(state);
  const evidence = areaEvidence(analysis);
  const areas = RUBRIC.areas.map(a => {
    const list = checks.filter(c => c.area === a.area);
    const assessed = list.filter(c => c.level > 0).length;
    const rated = list.reduce((s, c) => s + c.level, 0) / (list.length * 4);
    const ev = evidence.get(a.area) || null;
    // The mat overrules a flattering rating.
    const capped = ev?.status === 'leak' ? Math.min(rated, 0.5) : ev?.status === 'shaky' ? Math.min(rated, 0.75) : rated;
    return { ...a, checks: list, assessed, rated, score: capped, evidence: ev };
  });
  const weightSum = RUBRIC.areas.reduce((s, a) => s + a.weight, 0);
  const rubric = areas.reduce((s, a) => s + a.score * a.weight, 0) / weightSum;
  const rubricRated = areas.reduce((s, a) => s + a.rated * a.weight, 0) / weightSum;
  const core = coreCoverage(state);
  const skill = rubric * 0.7 + core.score * 0.3;
  const skillRated = rubricRated * 0.7 + core.score * 0.3;

  const rolls = rollStats(recent(sessions, 120, today));
  const lv = Object.entries(LIVE).filter(([k]) => rolls[k].n >= 3);
  const totalRolls = Object.values(rolls).reduce((s, r) => s + r.n, 0);
  const lw = lv.reduce((s, [, c]) => s + c.weight, 0);
  const live = totalRolls >= 6 && lv.length ? lv.reduce((s, [k, c]) => s + Math.min(1, rolls[k].score / c.bench) * c.weight, 0) / lw : null;
  const pw = perWeek(sessions, 12, today);

  const pillars = [
    { id: 'time', label: 'Mat time', score: Math.min(1, t.hours / HOURS_TARGET), value: `${Math.round(t.hours)}h`, of: `of ~${HOURS_TARGET}h`, detail: `${t.count} sessions · ${t.rounds} rounds${t.estimated ? ` · ${t.estimated} length${t.estimated === 1 ? '' : 's'} estimated` : ''}` },
    { id: 'skill', label: 'Technique', score: skill, value: `${Math.round(skill * 100)}%`, of: 'of the blue belt syllabus', detail: `You rate ${Math.round(skillRated * 100)}%; the mat says ${Math.round(skill * 100)}%` },
    { id: 'live', label: 'Live rounds', score: live, value: live == null ? '–' : `${Math.round(live * 100)}%`, of: 'of blue-belt results', detail: rolls.higher.n ? `vs higher belts ${rolls.higher.win}–${rolls.higher.even}–${rolls.higher.loss}` : 'Log rounds by partner level' },
    { id: 'consistency', label: 'Consistency', score: Math.min(1, pw / PACE_TARGET), value: pw.toFixed(1), of: `of ${PACE_TARGET} a week`, detail: '12-week average' },
  ].map(p => ({ ...p, weight: PILLAR_WEIGHTS[p.id] }));
  const used = pillars.filter(p => p.score != null);
  const wsum = used.reduce((s, p) => s + p.weight, 0);
  const pct = Math.round(100 * used.reduce((s, p) => s + p.score * p.weight, 0) / wsum);
  const stage = pct >= 90 ? 'Blue belt range' : pct >= 75 ? 'Senior white belt' : pct >= 55 ? 'Experienced white belt'
    : pct >= 35 ? 'Mid white belt' : pct >= 15 ? 'Developing white belt' : 'New white belt';

  // Gates: the concrete things a coach looks for. All met = in the blue belt range.
  const leaks = areas.filter(a => a.evidence?.status === 'leak');
  const weak = areas.filter(a => a.score < 0.5);
  const hi = rolls.higher;
  const gates = [
    { id: 'hours', label: `${HOURS_RANGE[0]}+ mat hours`, met: t.hours >= HOURS_RANGE[0], now: `${Math.round(t.hours)}h`, progress: Math.min(1, t.hours / HOURS_RANGE[0]) },
    { id: 'months', label: '18+ months training', met: months >= 18, now: `${Math.floor(months)} months`, progress: Math.min(1, months / 18) },
    { id: 'syllabus', label: 'Every area at Drilling or better', met: !weak.length, now: weak.length ? `${weak.length} below: ${weak.map(a => a.short).join(', ')}` : 'All 8', progress: (8 - weak.length) / 8 },
    { id: 'leaks', label: 'No area leaking on the mat', met: !leaks.length, now: leaks.length ? leaks.map(a => a.short).join(', ') : 'None', progress: (8 - leaks.length) / 8 },
    { id: 'higher', label: 'Hold 35% vs higher belts', met: hi.n >= 5 && hi.score >= 0.35, now: hi.n ? `${Math.round(hi.score * 100)}% of ${hi.n}` : 'No rounds logged', progress: hi.n ? Math.min(1, hi.score / 0.35) : 0 },
    { id: 'pace', label: `${PACE_TARGET} sessions a week`, met: pw >= PACE_TARGET - 0.25, now: `${pw.toFixed(1)} a week`, progress: Math.min(1, pw / PACE_TARGET) },
  ];

  // Projection: mat time is the slow, predictable part.
  const from = addDays(weekStart(today), -77);
  const recentHours = totals(sessions.filter(s => s.date >= from)).hours / (11 + (weekday(today) + 1) / 7);
  const avgSession = t.count ? t.hours / t.count : 1.1;
  const target = Math.max(1, state.goals?.perWeek || PACE_TARGET);
  const reach = (hours, perWk) => (hours <= t.hours ? today : perWk > 0 ? addDays(today, Math.ceil((hours - t.hours) / perWk * 7)) : null);
  const projection = {
    recentHours, target, avgSession,
    atRecent: reach(HOURS_TARGET, recentHours), atTarget: reach(HOURS_TARGET, target * avgSession),
    earlyAtTarget: reach(HOURS_RANGE[0], target * avgSession),
    typicalAge: first ? addDays(first, Math.round(MONTHS_TYPICAL * 30.44)) : null,
  };

  const levers = used.map(p => ({ ...p, gap: p.weight * (1 - p.score) })).sort((a, b) => b.gap - a.gap).slice(0, 2).map(p => {
    if (p.id === 'time') return { ...p, text: `${Math.round(t.hours)}h of ~${HOURS_TARGET}h. At ${target}×/week you'd reach it around ${projection.atTarget ? fmtMonth(projection.atTarget) : 'soon'}; at your recent pace, ${projection.atRecent ? fmtMonth(projection.atRecent) : 'not yet in sight'}.` };
    if (p.id === 'skill') return { ...p, text: leaks.length ? `${leaks.map(a => a.short).join(' and ')} leak on the mat even where you rate yourself well. Closing them moves this most.` : weak.length ? `Bring ${weak.map(a => a.short).join(', ')} up to Drilling.` : 'Push your blue-belt core moves from Drilling to In rolls.' };
    if (p.id === 'live') return { ...p, text: `Against higher belts you're ${hi.n ? Math.round(hi.score * 100) : 0}% even-or-better (blue-belt level ~35%). Surviving them is the next step.` };
    return { ...p, text: `${pw.toFixed(1)} sessions a week over 12 weeks. The 18–30 month timelines assume about ${PACE_TARGET}.` };
  });

  return {
    pct, stage, pillars, levers, areas, checks, gates, core, months, first,
    skillRated, skill, hours: t.hours, rounds: t.rounds, sessions: t.count, estimated: t.estimated,
    perWeek: pw, recentHours, projection, rolls,
  };
}

export const moveLabel = (state, id) => CATALOGUE.get(id)?.name || state.customMoves?.find(m => m.id === id)?.name || id;
export const areaOf = id => AREA[id];
