/* =========================================================
   Camps: two-week blocks built around one priority.
   Objectives are measured from the log, never ticked by hand.
   ========================================================= */
import { AREA, POSITION, POSITIONS, SUB_PLURAL } from './areas.js';
import { counted, normalizeSub } from './stats.js';
import { addDays, daysBetween, todayISO, fmtShort } from './dates.js';

export const CAMP_DAYS = 14;

export const activeCamp = (state, today = todayISO()) =>
  (state.camps || []).find(c => c.status === 'active' && c.start <= today) || null;
export const campEnded = (camp, today = todayISO()) => camp && today > camp.end;

const inWindow = (date, camp, until) => date >= camp.start && date <= (until || camp.end);
const subsFor = area => AREA[area]?.subs?.filter(s => s !== 'other') || [];

function tapsAgainst(state, area, from, to) {
  const subs = subsFor(area);
  return (state.taps || []).filter(t => t.dir === 'in' && t.date >= from && t.date <= to && subs.includes(normalizeSub(t.sub)));
}

/** Objectives for a new camp, scaled to the athlete's own baseline. */
export function planObjectives(state, areaId, start) {
  const a = AREA[areaId];
  const perWeek = Math.max(2, Math.min(5, state.goals?.perWeek || 3));
  const out = [{ id: 'sessions', kind: 'sessions', target: perWeek * 2 }];
  if (subsFor(areaId).length) {
    const before = tapsAgainst(state, areaId, addDays(start, -28), addDays(start, -1)).length;
    out.push({ id: 'taps', kind: 'taps', baseline: before, target: Math.floor(before / 4) });
  }
  if (a.position) out.push({ id: 'positional', kind: 'positional', position: a.position, target: 8, rate: POSITIONS.find(p => p.id === a.position)?.area === areaId ? 0.4 : 0.4 });
  out.push({ id: 'drill', kind: 'drill', target: 4 });
  out.push({ id: 'study', kind: 'study', target: 2 });
  if (a.kind === 'offence') out.push({ id: 'land', kind: 'land', target: 3 });
  return out;
}

export function newCamp(state, areaId, { start = todayISO(), comp = null } = {}) {
  const a = AREA[areaId];
  const end = comp ? comp.date : addDays(start, CAMP_DAYS - 1);
  return {
    id: 'camp_' + Date.now(),
    area: areaId,
    title: comp ? `${comp.name} camp` : a.camp || a.label,
    start, end, status: 'active',
    drill: { ...a.drill },
    objectives: planObjectives(state, areaId, start),
    ...(comp ? { compId: comp.id } : {}),
    createdAt: todayISO(),
  };
}

/** Live progress of every objective. */
export function campProgress(state, camp, today = todayISO()) {
  const until = today < camp.end ? today : camp.end;
  const days = daysBetween(camp.start, camp.end) + 1;
  const day = Math.min(days, Math.max(1, daysBetween(camp.start, today) + 1));
  const sessions = counted(state).filter(s => inWindow(s.date, camp, until));
  const a = AREA[camp.area];
  const objectives = camp.objectives.map(o => {
    switch (o.kind) {
      case 'sessions': {
        const v = sessions.length;
        return { ...o, label: 'Sessions', value: v, show: `${v}/${o.target}`, pct: v / o.target, done: v >= o.target };
      }
      case 'taps': {
        const list = tapsAgainst(state, camp.area, camp.start, until);
        const v = list.length;
        const noun = (a.noun || 'Taps').toLowerCase();
        return { ...o, label: `${a.noun || 'Taps'} against`, value: v, show: String(v),
          detail: o.baseline ? `${o.baseline} in the 4 weeks before. Aim for ${o.target} or fewer.` : `Aim for 0 ${noun}.`,
          pct: v <= o.target ? 1 : Math.max(0, 1 - (v - o.target) / Math.max(1, o.baseline || 2)), done: v <= o.target, inverse: true };
      }
      case 'positional': {
        const reps = sessions.flatMap(s => (s.positional || []).filter(p => p.pos === o.position));
        const wins = reps.filter(p => p.result === 'win').length;
        const label = POSITION[o.position]?.win || 'Won';
        return { ...o, label: 'Positional reps', value: reps.length, wins,
          show: reps.length ? `${wins}/${reps.length}` : '0',
          detail: reps.length ? `From ${POSITION[o.position]?.label.toLowerCase()}: ${label.toLowerCase()} ${wins} of ${reps.length}. Target ${o.target} reps.` : `Start rounds from ${POSITION[o.position]?.label.toLowerCase()}. Target ${o.target} reps.`,
          pct: Math.min(1, reps.length / o.target), done: reps.length >= o.target };
      }
      case 'drill': {
        const v = sessions.filter(s => s.camp?.id === camp.id && s.camp.drill).length
          + (state.drillLog || []).filter(d => d.campId === camp.id && inWindow(d.date, camp, until)).length;
        return { ...o, label: 'Camp drill', value: v, show: `${v}/${o.target}`, pct: Math.min(1, v / o.target), done: v >= o.target };
      }
      case 'study': {
        const v = (state.study || []).filter(s => s.area === camp.area && inWindow(s.date, camp, until)).length;
        return { ...o, label: 'Studied', value: v, show: `${v}/${o.target}`, pct: Math.min(1, v / o.target), done: v >= o.target };
      }
      case 'land': {
        const v = sessions.filter(s => s.camp?.id === camp.id && s.camp.outcome === 'worked').length;
        return { ...o, label: 'Landed live', value: v, show: `${v}/${o.target}`, pct: Math.min(1, v / o.target), done: v >= o.target };
      }
      default: return { ...o, label: o.kind, value: 0, show: '–', pct: 0, done: false };
    }
  });
  const flagged = sessions.filter(s => (s.workOn || []).includes(camp.area) || (camp.area.endsWith('-defence') && (s.workOn || []).includes('sub-defence'))).length;
  return { camp, area: a, day, days, sessions, objectives, flagged, done: objectives.filter(o => o.done).length };
}

/** End-of-camp verdict comparing the camp with the same length of time before it. */
export function campReview(state, camp, today = todayISO()) {
  const p = campProgress(state, camp, today);
  const len = daysBetween(camp.start, camp.end) + 1;
  const beforeFrom = addDays(camp.start, -len), beforeTo = addDays(camp.start, -1);
  const before = counted(state).filter(s => s.date >= beforeFrom && s.date <= beforeTo);
  const tapsBefore = tapsAgainst(state, camp.area, beforeFrom, beforeTo).length;
  const tapsDuring = tapsAgainst(state, camp.area, camp.start, camp.end).length;
  const flagsBefore = before.filter(s => (s.workOn || []).includes(camp.area)).length;
  const lines = [];
  lines.push(`${p.sessions.length} sessions in the camp (${before.length} in the ${len} days before).`);
  if (subsFor(camp.area).length) lines.push(`${p.area.noun || 'Taps'} against: ${tapsBefore} before → ${tapsDuring} during.`);
  if (before.length || p.sessions.length) lines.push(`Flagged as a struggle: ${flagsBefore}/${before.length || 0} before → ${p.flagged}/${p.sessions.length} during.`);
  const pos = p.objectives.find(o => o.kind === 'positional');
  if (pos && pos.value) lines.push(`Positional: ${pos.wins} of ${pos.value} ${POSITION[pos.position].win.toLowerCase()}.`);
  const improved = (subsFor(camp.area).length ? tapsDuring < tapsBefore || (tapsBefore === 0 && tapsDuring === 0) : true)
    && (p.sessions.length ? p.flagged / p.sessions.length <= (before.length ? flagsBefore / before.length : 1) : false);
  const verdict = p.done >= Math.ceil(p.objectives.length * 0.6) && improved ? 'closed'
    : improved ? 'closing' : 'open';
  return {
    ...p, lines, verdict,
    headline: verdict === 'closed' ? 'Leak closed. Move on.' : verdict === 'closing' ? 'Getting better. Keep pressure on it.' : 'Still open. Run it back.',
  };
}

export const campLabel = c => `${c.title} · ${fmtShort(c.start)}–${fmtShort(c.end)}`;
export const SUB_NOUN = SUB_PLURAL;
