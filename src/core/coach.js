/* =========================================================
   Coach: turns the log into ranked priorities with reasons.
   Evidence from the mat outranks self-ratings. Every claim
   carries the data points behind it.
   ========================================================= */
import { AREAS, AREA, SUB_AREA, SUB_PLURAL, POSITION, inferTags } from './areas.js';
import { COMMON_SUBS } from './catalogue.js';
import { counted, rollStats, normalizeSub, subLabel, recurringInjuries } from './stats.js';
import { addDays, daysBetween, fmtShort, todayISO, monthName, fromISODate } from './dates.js';
import { STATE_LABELS, CURRICULUM } from './catalogue.js';

const CATALOGUE = new Map(CURRICULUM.map(m => [m.id, m]));

const WINDOW = 8;            // sessions considered for struggles
const TAP_DAYS = 90;         // submissions against you
const capitalise = s => s.charAt(0).toUpperCase() + s.slice(1);
const decay = (days, half) => Math.pow(0.5, Math.max(0, days) / half);
const plural = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;
const an = word => (/^[aeiou]/i.test(word) || /^(RNC|RDLR)\b/.test(word) ? 'an ' : 'a ') + word;
const times = n => (n === 1 ? 'once' : n === 2 ? 'twice' : `${n}×`);

function monthPhrase(dates) {
  const months = [...new Set(dates.map(d => d.slice(0, 7)))];
  if (months.length === 1) return `in ${monthName(Number(months[0].slice(5)) - 1)}`;
  return `since ${fmtShort(dates.reduce((a, b) => (a < b ? a : b)))}`;
}

export function analyse(state, today = todayISO()) {
  const sessions = counted(state).filter(s => s.date <= today);
  const window = sessions.slice(0, WINDOW);
  const score = Object.fromEntries(AREAS.map(a => [a.id, 0]));
  const evidence = Object.fromEntries(AREAS.map(a => [a.id, []]));
  const flags = Object.fromEntries(AREAS.map(a => [a.id, 0]));
  const praised = Object.fromEntries(AREAS.map(a => [a.id, 0]));
  const add = (area, weight, item) => {
    if (!(area in score)) return;
    // The umbrella tag spreads its weight over the specific families.
    const fam = AREA[area].umbrella;
    if (fam) { for (const f of fam) add(f, weight / 2, item); return; }
    score[area] += weight;
    if (item) evidence[area].push({ ...item, weight });
  };

  // 1. Submissions against you: the most objective signal in the log.
  const tapsIn = (state.taps || []).filter(t => t.dir === 'in' && t.date && t.date <= today && daysBetween(t.date, today) <= TAP_DAYS);
  for (const t of tapsIn) {
    const sub = normalizeSub(t.sub);
    add(SUB_AREA[sub], 3 * decay(daysBetween(t.date, today), 30), { kind: 'tap', sub, date: t.date, text: `Caught by ${subLabel(sub).toLowerCase()}` });
  }

  // 2. Struggles, normalised by how many chips were ticked that day.
  window.forEach(s => {
    const tags = new Set(s.workOn || []);
    const noteTags = inferTags(`${s.workOnNote || ''} ${s.notes || ''}`).filter(t => !tags.has(t));
    const k = Math.max(1, tags.size);
    const age = daysBetween(s.date, today);
    for (const t of tags) {
      for (const f of AREA[t]?.umbrella || [t]) flags[f] = (flags[f] || 0) + 1;
      add(t, (1.6 / Math.sqrt(k)) * decay(age, 21), { kind: 'flag', date: s.date, text: 'Flagged as a struggle' });
    }
    for (const t of noteTags) add(t, 0.5 * decay(age, 21), { kind: 'note', date: s.date, text: `Note: “${(s.workOnNote || s.notes).slice(0, 70)}”` });
    for (const t of new Set(s.worked || [])) {
      for (const f of AREA[t]?.umbrella || [t]) praised[f] = (praised[f] || 0) + 1;
      add(t, -(0.9 / Math.sqrt(Math.max(1, (s.worked || []).length))) * decay(age, 21), null);
    }
    // 3. Positional rounds.
    for (const p of s.positional || []) {
      const area = POSITION[p.pos]?.area;
      if (!area) continue;
      const w = { loss: 1.2, even: 0.4, win: -0.8 }[p.result] ?? 0;
      add(area, w * decay(age, 30), { kind: 'positional', date: s.date, text: `Positional from ${POSITION[p.pos].label.toLowerCase()}: ${p.result === 'win' ? POSITION[p.pos].win.toLowerCase() : p.result === 'even' ? 'stalemate' : 'lost it'}` });
    }
  });

  // Submissions you land are evidence that finishing works.
  for (const t of (state.taps || [])) {
    if (t.dir !== 'out' || !t.date || t.date > today || daysBetween(t.date, today) > TAP_DAYS) continue;
    add('finishing', -0.6 * decay(daysBetween(t.date, today), 30), null);
  }

  // 4. Competition losses by submission.
  for (const c of state.comps || []) {
    if (!c.date || c.date > today || daysBetween(c.date, today) > 365) continue;
    for (const m of c.matches || []) {
      if (m.result !== 'loss' || m.method !== 'sub' || !m.sub) continue;
      add(SUB_AREA[m.sub] || 'sub-defence', 2 * decay(daysBetween(c.date, today), 120), { kind: 'comp', date: c.date, text: `Lost to ${an(subLabel(m.sub).replace(/^(?!RNC)\w/, c => c.toLowerCase()))} at ${c.name}` });
    }
  }

  // 5. Recurring injury that the leak puts at risk.
  const hurt = recurringInjuries(sessions, today);
  const knee = hurt.find(h => h.part === 'Knee' || h.part === 'Ankle');
  if (knee && evidence['leg-locks'].some(e => e.kind === 'tap')) {
    const phrase = monthPhrase(knee.list.map(i => i.date));
    add('leg-locks', 2, { kind: 'injury', date: knee.last, part: knee.part, count: knee.list.length, phrase, text: `${knee.part} flagged ${times(knee.list.length)} ${phrase}` });
  }

  // A single submission that keeps landing is a clearer hole than a scatter.
  for (const a of AREAS) {
    const counts = new Map();
    for (const e of evidence[a.id]) if (e.kind === 'tap') counts.set(e.sub, (counts.get(e.sub) || 0) + 1);
    if (Math.max(0, ...counts.values()) >= 3) score[a.id] *= 1.25;
  }

  const ranked = AREAS.filter(a => !a.umbrella).map(a => ({ area: a, score: score[a.id], flags: flags[a.id] || 0, praised: praised[a.id] || 0, evidence: evidence[a.id] }))
    .filter(p => p.score > 0.6)
    .sort((a, b) => b.score - a.score);

  const described = ranked.map(p => describe(p, { sessions, window, tapsIn, hurt, today }));
  return {
    priorities: described.slice(0, 4),
    ranked: described,
    strengths: strengths(state, sessions, today),
    contradictions: contradictions(state, ranked, window, today, flags),
    injuries: hurt,
    window: window.length,
    sessions,
  };
}

/* Plain-English headline built from the strongest evidence. */
function describe(p, { sessions, window, tapsIn }) {
  const a = p.area;
  const taps = tapsIn.filter(t => SUB_AREA[normalizeSub(t.sub)] === a.id);
  let headline, title = a.label, kind = 'flags';
  if (taps.length >= 2) {
    const bySub = new Map();
    for (const t of taps) { const k = normalizeSub(t.sub); bySub.set(k, (bySub.get(k) || 0) + 1); }
    const subs = [...bySub].sort((x, y) => y[1] - x[1]);
    const earliest = taps.reduce((m, t) => (t.date < m ? t.date : m), taps[0].date);
    const span = sessions.filter(s => s.date >= earliest).length;
    const who = subs.length === 1 ? SUB_PLURAL[subs[0][0]] : (a.noun || 'Submissions');
    headline = `${who} caught you ${taps.length}× in your last ${plural(span, 'session')}`;
    if (subs.length > 1) headline += ` (${subs.map(([k, n]) => `${SUB_PLURAL[k].toLowerCase()} ${n}`).join(', ')})`;
    headline += '.';
    title = a.camp || a.label;
    kind = 'taps';
  } else if (taps.length === 1) {
    const t = taps[0];
    const lbl = subLabel(normalizeSub(t.sub));
    headline = `${capitalise(an(lbl === 'RNC' ? lbl : lbl.toLowerCase()))} caught you on ${fmtShort(t.date)}`;
    headline += p.flags ? `, and you've flagged ${a.label.toLowerCase()} ${times(p.flags)} lately.` : '.';
    kind = 'taps';
  } else if (p.flags >= 2) {
    headline = `You flagged ${a.label.toLowerCase()} in ${p.flags} of your last ${plural(window.length, 'session')}.`;
  } else {
    const pos = p.evidence.filter(e => e.kind === 'positional');
    headline = pos.length
      ? `${pos.filter(e => / lost/.test(e.text)).length} of ${pos.length} positional rounds went against you here.`
      : `Your notes keep coming back to ${a.label.toLowerCase()}.`;
  }
  const inj = p.evidence.find(e => e.kind === 'injury');
  if (inj) headline = headline.replace(/\.$/, '') + `, and your ${inj.part.toLowerCase()} has flared ${times(inj.count)} ${inj.phrase}.`;
  const sorted = [...p.evidence].sort((x, y) => y.date.localeCompare(x.date));
  return {
    id: a.id, area: a, title, headline, kind,
    score: p.score, flags: p.flags, taps: taps.length,
    confidence: p.score >= 4 ? 'strong' : p.score >= 2 ? 'clear' : 'early',
    evidence: sorted,
  };
}

function strengths(state, sessions, today) {
  const out = [];
  const rolls = rollStats(sessions.filter(s => daysBetween(s.date, today) <= 120));
  const r = (o) => `${o.win}–${o.even}–${o.loss}`;
  if (rolls.newer.n >= 4 && rolls.newer.score >= 0.7) out.push({ id: 'newer', title: 'Control newer partners', text: `${r(rolls.newer)} (won–even–lost) against newer people. Your top game works on people you should control.` });
  if (rolls.peer.n >= 4 && rolls.peer.score >= 0.5) out.push({ id: 'peer', title: 'Even with your peers', text: `${r(rolls.peer)} against similar-level partners. Lost just ${rolls.peer.loss} of ${rolls.peer.n}.` });
  if (rolls.higher.n >= 4 && rolls.higher.score >= 0.35) out.push({ id: 'higher', title: 'Surviving higher belts', text: `${rolls.higher.win + rolls.higher.even} of ${rolls.higher.n} rounds even or better against more experienced partners.` });
  const landed = new Map();
  for (const t of state.taps || []) if (t.dir === 'out' && t.date && daysBetween(t.date, today) <= 180) {
    const k = normalizeSub(t.sub); landed.set(k, (landed.get(k) || 0) + 1);
  }
  const month = (state.taps || []).filter(t => t.dir === 'out' && t.date && daysBetween(t.date, today) <= 30);
  if (month.length >= 5) {
    const kinds = new Set(month.map(t => normalizeSub(t.sub)));
    out.push({ id: 'landed', title: `${month.length} finishes in 30 days`, text: `Across ${kinds.size} different submissions. When you get to a dominant position, you finish.` });
  }
  const top = [...landed].sort((a, b) => b[1] - a[1])[0];
  if (top && top[1] >= 2 && top[0] !== 'other') out.push({ id: 'finish', title: `${subLabel(top[0])}: your finish`, text: `Landed ${top[1]}× in the last six months. Build your offence around it.` });
  const worked = new Map();
  for (const s of sessions.slice(0, WINDOW)) for (const t of s.worked || []) worked.set(t, (worked.get(t) || 0) + 1);
  const bestWorked = [...worked].sort((a, b) => b[1] - a[1])[0];
  const flagged = new Map();
  for (const s of sessions.slice(0, WINDOW)) for (const t of s.workOn || []) flagged.set(t, (flagged.get(t) || 0) + 1);
  if (bestWorked && bestWorked[1] >= 2 && bestWorked[1] > (flagged.get(bestWorked[0]) || 0) && AREA[bestWorked[0]]) out.push({ id: 'worked', title: `${AREA[bestWorked[0]].label} is clicking`, text: `Marked as going well in ${bestWorked[1]} recent sessions.` });
  return out;
}

/* Where self-ratings disagree with what happens on the mat. */
function contradictions(state, ranked, window, today, flags = {}) {
  const out = [];
  const landed = (state.taps || []).filter(t => t.dir === 'out' && t.date && daysBetween(t.date, today) <= 30).length;
  if ((flags.finishing || 0) >= 3 && landed >= 5) {
    out.push({ area: AREA.finishing, kind: 'reframe', text: `You flagged finishing in ${flags.finishing} of your last ${window.length} sessions, yet you landed ${landed} submissions in 30 days. Your finishing works. Ask who it works on, and hunt finishes against similar-level partners.` });
  }
  for (const p of ranked) {
    if (p.area.id === 'finishing') continue;
    const taps = p.evidence.filter(e => e.kind === 'tap');
    let candidates, reason;
    if (taps.length >= 2) {
      // Only the move that defends the submissions that actually landed.
      const subs = [...new Set(taps.map(t => t.sub))];
      candidates = subs.map(sub => COMMON_SUBS.find(c => c.id === sub)?.defence).filter(Boolean);
      reason = `${taps.length} ${(p.area.noun || 'submissions').toLowerCase()} caught you in the last 90 days`;
    } else if (p.flags >= 3) {
      candidates = p.area.moves || [];
      reason = `you flagged ${p.area.label.toLowerCase()} in ${p.flags} of your last ${window.length} sessions`;
    } else continue;
    const rated = [...new Set(candidates)].map(id => ({ id, s: state.moves[id]?.state || 0 })).filter(m => m.s >= 3).sort((a, b) => b.s - a.s);
    if (!rated.length) continue;
    out.push({ area: p.area, moveId: rated[0].id, text: `You rate ${moveName(state, rated[0].id)} “${STATE_LABELS[rated[0].s]}”, yet ${reason}.` });
  }
  return out.slice(0, 3);
}

export function moveName(state, id) {
  return CATALOGUE.get(id)?.name || state.customMoves?.find(m => m.id === id)?.name || id;
}

/* ---------- the session brief ---------- */
export function brief(state, { camp, priorities, today = todayISO(), sessionsSinceStart = 0 } = {}) {
  const top = camp ? AREA[camp.area] : priorities?.[0]?.area;
  if (!top) {
    return {
      area: null,
      items: [
        { kind: 'Warm-up', text: 'Shrimp lines and technical stand-ups', sub: '2 minutes, before class' },
        { kind: 'Hunt', text: 'Survive first, then look for one escape', sub: 'The coach learns from your debriefs' },
        { kind: 'Ask', text: 'Ask for one round from your worst position', sub: 'Then tell the app how it went' },
      ],
    };
  }
  const drill = camp?.drill || top.drill;
  const pending = (state.study || []).filter(s => s.area === top.id && s.takeaway && !s.tested).sort((a, b) => b.date.localeCompare(a.date))[0];
  const cue = top.cues[sessionsSinceStart % top.cues.length];
  const pos = Object.values(POSITION).find(p => p.area === top.id);
  const items = [
    { kind: 'Warm-up', text: drill.name, sub: drill.dose },
    pending
      ? { kind: 'Hunt', text: pending.takeaway, sub: `From your study: ${pending.title}`, studyId: pending.id }
      : { kind: 'Hunt', text: cue, sub: `${camp ? 'Camp' : 'Priority'} · ${top.label.toLowerCase()}` },
    pos
      ? { kind: 'Ask', text: `2 rounds starting in ${pos.label.toLowerCase()}`, sub: `Positional · count how often you ${pos.win.toLowerCase().replace('/', ' or ')}`, position: pos.id }
      : { kind: 'Ask', text: top.cues[(sessionsSinceStart + 1) % top.cues.length], sub: 'One round at 70% on just this' },
  ];
  return { area: top, items };
}

/* Short caution if an injury was flagged in the last fortnight. */
export function caution(state, today = todayISO()) {
  const s = counted(state).find(x => (x.injury || '').trim() && daysBetween(x.date, today) <= 14);
  if (!s) return null;
  return { date: s.date, text: s.injury.trim() };
}

export const debug = { decay, fromISODate, addDays };
