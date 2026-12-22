/* =========================================================
   Blue belt path. Self-ratings (the 2.0 rubric: 8 areas × 3 checks)
   are checked against what happens on the mat, then blended with
   mat time, live results and consistency.
   ========================================================= */
import { RUBRIC, CHECKS, TECH, CURRICULUM } from './catalogue.js';
import { AREA } from './areas.js';
import { counted, totals, rollStats, perWeek, recent } from './stats.js';
import { addDays, todayISO, fmtMonth } from './dates.js';

const CATALOGUE = new Map(CURRICULUM.map(m => [m.id, m]));
export const HOURS_TARGET = 225, ROUNDS_TARGET = 500;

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

export function bluePath(state, analysis, today = todayISO()) {
  const sessions = counted(state).filter(s => s.date <= today);
  const t = totals(sessions);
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
  const skill = areas.reduce((s, a) => s + a.score * a.weight, 0) / weightSum;
  const ratedOnly = areas.reduce((s, a) => s + a.rated * a.weight, 0) / weightSum;

  const time = Math.min(1, t.hours / HOURS_TARGET) * 0.75 + Math.min(1, t.rounds / ROUNDS_TARGET) * 0.25;
  const rolls = rollStats(recent(sessions, 120, today));
  const bench = { higher: 0.35, peer: 0.5, newer: 0.75 };
  const lv = Object.entries(rolls).filter(([, r]) => r.n >= 3);
  const totalRolls = Object.values(rolls).reduce((s, r) => s + r.n, 0);
  const live = totalRolls >= 6 && lv.length ? lv.reduce((s, [k, r]) => s + Math.min(1, r.score / bench[k]), 0) / lv.length : null;
  const pw = perWeek(sessions, 12, today);
  const consistency = Math.min(1, pw / 2.5);

  const pillars = [
    { id: 'time', label: 'Mat time', weight: 0.35, score: time },
    { id: 'skill', label: 'Skills', weight: 0.40, score: skill },
    { id: 'live', label: 'Live rounds', weight: 0.15, score: live },
    { id: 'consistency', label: 'Consistency', weight: 0.10, score: consistency },
  ];
  const used = pillars.filter(p => p.score != null);
  const wsum = used.reduce((s, p) => s + p.weight, 0);
  const pct = Math.round(100 * used.reduce((s, p) => s + p.score * p.weight, 0) / wsum);
  const stage = pct >= 90 ? 'Blue belt range' : pct >= 80 ? 'Senior white belt' : pct >= 60 ? 'Experienced white belt'
    : pct >= 40 ? 'Mid white belt' : pct >= 20 ? 'Developing white belt' : 'New white belt';

  // Projection for the mat-time benchmark (the slow part).
  const recentHours = totals(sessions.filter(s => s.date > addDays(today, -56))).hours / 8;
  const avgSession = t.count ? t.hours / t.count : 1.2;
  const left = Math.max(0, HOURS_TARGET - t.hours);
  const when = perWk => (perWk > 0 && left > 0 ? fmtMonth(addDays(today, Math.ceil(left / perWk * 7))) : null);
  const target = Math.max(1, state.goals?.perWeek || 3);

  const leaks = areas.filter(a => a.evidence?.status === 'leak');
  const levers = used.map(p => ({ ...p, gap: p.weight * (1 - p.score) })).sort((a, b) => b.gap - a.gap).slice(0, 2).map(p => {
    if (p.id === 'time') return { ...p, text: `${Math.round(t.hours)}h of ~${HOURS_TARGET}h on the mat. At ${target}×/week you reach it around ${when(target * avgSession) || 'soon'}.` };
    if (p.id === 'skill') return { ...p, text: leaks.length ? `${leaks.map(a => a.short).join(' and ')} leak on the mat even where you rate yourself well. Closing them moves this most.` : `Rate and test the open checks: ${areas.filter(a => a.assessed < 3).map(a => a.short).join(', ') || 'all assessed'}.` };
    if (p.id === 'live') return { ...p, text: `Against higher belts you're ${rolls.higher.n ? Math.round(rolls.higher.score * 100) : 0}% even-or-better (benchmark ~35%). Surviving them is the next step.` };
    return { ...p, text: `${pw.toFixed(1)} sessions a week over 12 weeks. Blue belts are built at 2–3, every week.` };
  });

  return {
    pct, stage, stripes: Math.min(4, Math.floor(pct / 20)), pillars, levers, areas, checks,
    skillRated: ratedOnly, skill, hours: t.hours, rounds: t.rounds, estimated: t.estimated,
    perWeek: pw, recentHours, projection: { left, atRecent: when(recentHours), atTarget: when(target * avgSession), target },
    rolls,
  };
}

export const moveLabel = (state, id) => CATALOGUE.get(id)?.name || state.customMoves?.find(m => m.id === id)?.name || id;
export const areaOf = id => AREA[id];
