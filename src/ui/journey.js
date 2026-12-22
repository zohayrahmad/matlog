/* Journey: blue belt path, what the mat says, trends, camps, comps, report. Camp screen too. */
import { html, useState } from './h.js';
import { Icon } from './h.js';
import { getState, view, commit, openSheet, closeSheet, go } from './app-state.js';
import { Bar, Lv, SheetBody, SheetFoot, CloseX, Chip, Seg, Back, plural } from './kit.js';
import { CampTape } from './today.js';
import { openDrills } from './drills.js';
import { openStudyLog } from './game.js';
import { counted, rollStats, recent, tapSummary, subLabel, weeklySeries, bestStreak, perWeek, injuries, LEVELS } from '../core/stats.js';
import { AREA, AREAS, inferTags } from '../core/areas.js';
import { COMMON_SUBS } from '../core/catalogue.js';
import { newCamp, campProgress, campReview, campEnded } from '../core/camps.js';
import { startCamp, closeCamp, abandonCamp, upsertComp, deleteComp, saveMatch, deleteMatch, addWeighIn } from '../core/ops.js';
import { todayISO, fmtShort, fmtDay, addDays, daysBetween, fmtMonth } from '../core/dates.js';

const RUBRIC_AREA = { 0: 'mount-bottom', 1: 'choke-defence', 2: 'standup', 3: 'guard-retention', 4: 'sweeps', 5: 'passing', 6: 'top-control', 7: 'finishing' };

export function Journey() {
  const s = getState();
  const p = view.path();
  const sessions = counted(s);
  const today = todayISO();
  const rolls = rollStats(recent(sessions, 120, today));
  const taps = tapSummary((s.taps || []).filter(t => t.date && daysBetween(t.date, today) <= 90));
  const weeks = weeklySeries(sessions, 12, today);
  const target = s.goals?.perWeek || 0;
  const maxW = Math.max(target, ...weeks.map(w => w.count), 1);
  const inj = injuries(sessions).slice(0, 4);
  const camps = (s.camps || []).slice().reverse();
  const comps = (s.comps || []).slice().sort((a, b) => b.date.localeCompare(a.date));
  const record = comps.flatMap(c => c.matches || []);
  const year = today.slice(0, 4);
  const yearList = sessions.filter(x => x.date.startsWith(year));
  return html`<div class="screen">
    <div class="title-row"><h1 class="disp">Journey</h1></div>

    <section class="sec" aria-label="Blue belt path">
      <div class="row between"><span class="lbl hot">Blue belt path</span><span class="lbl">${p.stage}</span></div>
      <div class="bigbelt" role="img" aria-label=${`${p.pct}% of the way, predicted ${p.stripes} stripes`}>
        <div class="fill" style=${{ width: `calc((100% - 92px) * ${p.pct / 100})` }}/>
        <div class="rank">${[1, 2, 3, 4].map(i => html`<i class=${i <= s.stripes ? 'on' : i <= p.stripes ? 'pred' : ''}/>`)}</div>
      </div>
      <div class="pct-row"><span class="num" style="font-size:46px">${p.pct}<span class="faint" style="font-size:24px">%</span></span>
        <span class="small muted" style="text-align:right">Predicted level: ${p.stripes} stripe${p.stripes === 1 ? '' : 's'}<br/>Actual: ${s.stripes}</span></div>
      <div style="margin-top:12px">${p.levers.map((l, i) => html`<div class="note t-hot"><span class="ic">${i + 1}</span><span><b>${l.label}.</b> ${l.text}</span></div>`)}</div>
      <div class="tape" style="margin-top:12px">${p.pillars.map(x => html`<div class="trow"><span>${x.label}<span class="d">${Math.round(x.weight * 100)}% of the score</span></span><span class="v">${x.score == null ? '–' : Math.round(x.score * 100)}</span><${Bar} pct=${x.score || 0} ok=${(x.score || 0) >= 0.75}/></div>`)}</div>
      <p class="tiny faint" style="margin-top:10px">Promotion is your coach's call. This blends mat time (~225h typical), your ratings of the 24 blue-belt checks (capped where the mat disagrees), results by partner level and consistency.</p>
    </section>

    <section class="sec">
      <div class="sec-h"><span class="lbl">What the mat says</span><span class="lbl faint">Rated · On the mat</span></div>
      ${p.areas.map(a => html`<a class="list-row" href=${'#/game/area/' + RUBRIC_AREA[a.area]} style="text-decoration:none">
        <div class="main"><div class="t">${a.name}</div><div class="s">${a.evidence ? a.evidence.why : `${a.assessed}/3 checks rated`}</div></div>
        <${Lv} n=${Math.round(a.rated * 4)}/>
        ${a.evidence ? html`<span class=${'pill ' + (a.evidence.status === 'leak' ? 'hot' : a.evidence.status === 'shaky' ? 'warn' : 'good')} style="min-width:66px;text-align:center">${a.evidence.status}</span>`
          : html`<span class="lbl faint" style="min-width:66px;text-align:center">Quiet</span>`}
      </a>`)}
    </section>

    <section class="sec">
      <div class="sec-h"><span class="lbl">Rounds by partner · 120 days</span><span class="lbl faint">Won–Even–Lost</span></div>
      ${LEVELS.map(l => { const r = rolls[l.id]; const n = r.n || 1; return html`<div class="lvl-row">
        <span class="lbl" style="color:var(--ink)">${l.label}</span>
        <div class="stack" aria-label=${`${r.win} won, ${r.even} even, ${r.loss} lost`}>${r.n ? html`<i class="w" style=${{ width: r.win / n * 100 + '%' }}/><i class="e" style=${{ width: r.even / n * 100 + '%' }}/><i class="l" style=${{ width: r.loss / n * 100 + '%' }}/>` : ''}<span class="mark" style=${{ left: l.benchmark * 100 + '%' }} title="Blue-belt benchmark"/></div>
        <span class="num" style="font-size:20px;text-align:right">${r.n ? `${r.win}–${r.even}–${r.loss}` : '–'}</span></div>`; })}
      <p class="tiny faint" style="margin-top:8px">The white line marks a typical blue-belt-ready share of rounds won (even counts as a win against higher belts).</p>
    </section>

    <section class="sec">
      <div class="sec-h"><span class="lbl">Submissions · 90 days</span></div>
      <div class="grid2">
        <div class="card"><div class="lbl hot">Caught you · ${taps.against}</div>${taps.caughtBy.slice(0, 5).map(([k, n]) => html`<div class="kv"><span>${subLabel(k)}</span><span>${n}</span></div>`)}${!taps.against ? html`<p class="small muted" style="margin-top:8px">Nothing logged.</p>` : ''}</div>
        <div class="card"><div class="lbl good">You caught · ${taps.landed}</div>${taps.caught.slice(0, 5).map(([k, n]) => html`<div class="kv"><span>${subLabel(k)}</span><span>${n}</span></div>`)}${!taps.landed ? html`<p class="small muted" style="margin-top:8px">Nothing logged.</p>` : ''}</div>
      </div>
    </section>

    <section class="sec">
      <div class="sec-h"><span class="lbl">Sessions per week · 12 weeks</span><span class="lbl faint">Best streak ${bestStreak(sessions, target || 1)} wk</span></div>
      <div class="vbars">${target ? html`<span class="target" style=${{ bottom: target / maxW * 100 + '%' }}/>` : ''}
        ${weeks.map((w, i) => html`<i class=${i === weeks.length - 1 ? 'cur' : w.count >= (target || 1) ? 'hit' : ''} style=${{ height: w.count / maxW * 100 + '%' }} title=${`${fmtShort(w.week)}: ${w.count}`}/>`)}</div>
      <div class="vlabels">${weeks.map((w, i) => html`<span>${i === 0 || w.week.slice(5, 7) !== addDays(w.week, -7).slice(5, 7) ? fmtShort(addDays(w.week, 6)).split(' ')[1] : ''}</span>`)}</div>
      <div class="stats" style="margin-top:12px"><div><div class="num">${perWeek(sessions, 12, today).toFixed(1)}</div><div class="lbl">Per week</div></div>
        <div><div class="num">${yearList.length}</div><div class="lbl">In ${year}</div></div>
        <div><div class="num">${Math.round(yearList.reduce((a, x) => a + (x.minutes || 0), 0) / 60)}<span>h</span></div><div class="lbl">Logged ${year}</div></div></div>
    </section>

    ${inj.length ? html`<section class="sec"><div class="sec-h"><span class="lbl warn">Injury log</span></div>
      ${inj.map(i => html`<div class="kv"><span>${i.text}</span><span class="faint">${fmtShort(i.date)}</span></div>`)}</section>` : ''}

    <section class="sec">
      <div class="sec-h"><span class="lbl">Camps</span><a class="more" href="#/camp">${view.camp() ? 'Current' : 'New camp'}</a></div>
      ${camps.length ? camps.map(c => html`<a class="list-row" href="#/camp" onClick=${e => { if (c.status !== 'active') { e.preventDefault(); openSheet(CampReviewSheet, { id: c.id }); } }} style="text-decoration:none">
        <div class="main"><div class="t">${c.title}</div><div class="s">${fmtShort(c.start)} – ${fmtShort(c.end)}</div></div>
        <span class=${'pill ' + (c.status === 'active' ? 'hot' : c.review?.verdict === 'closed' ? 'good' : '')}>${c.status === 'active' ? 'Live' : c.review?.verdict || c.status}</span></a>`) : html`<p class="small muted">No camps yet. Start one on your #1 priority from Today.</p>`}
    </section>

    <section class="sec">
      <div class="sec-h"><span class="lbl">Competitions${record.length ? ` · ${record.filter(m => m.result === 'win').length}–${record.filter(m => m.result !== 'win').length}` : ''}</span><button class="more" onClick=${() => openSheet(CompSheet, {}, { full: true })}>Add</button></div>
      ${comps.map(c => html`<button class="list-row" onClick=${() => openSheet(CompSheet, { id: c.id }, { full: true })}>
        <div class="main"><div class="t">${c.name}</div><div class="s">${fmtDay(c.date)}${c.division ? ' · ' + c.division : ''}</div></div>
        ${c.date >= today ? html`<span class="pill hot">${daysBetween(today, c.date)}d</span>` : html`<span class="pill">${(c.matches || []).filter(m => m.result === 'win').length}–${(c.matches || []).filter(m => m.result !== 'win').length}</span>`}</button>`)}
      ${!comps.length && html`<p class="small muted">No competitions logged.</p>`}
    </section>

    <section class="sec">
      <a class="btn ghost block" href="#/report">Coach report</a>
    </section>
  </div>`;
}

/* =========================================================
   Camp screen
   ========================================================= */
export function Camp({ route }) {
  const s = getState();
  const camp = view.camp();
  if (route[1] === 'new' || !camp) return html`<${CampBuilder}/>`;
  const today = todayISO();
  if (campEnded(camp, today)) return html`<${CampReviewScreen} camp=${camp}/>`;
  const p = view.campProgress();
  const a = AREA[camp.area];
  const logged = new Set((s.study || []).filter(x => x.area === a.id).map(x => x.title));
  const end = () => { if (confirm('End this camp early? Progress so far is kept.')) { commit(abandonCamp(getState(), camp.id), 'Camp ended'); go(''); } };
  return html`<div class="screen">
    <div class="sec" style="margin-top:8px"><${Back} to="" label="Today"/></div>
    <section class="event" style="padding-top:6px">
      <div class="lbl hot">Camp · day ${p.day} of ${p.days} · ends ${fmtDay(camp.end)}</div>
      <h1 class="disp" style="font-size:64px">${camp.title.split(' ').slice(0, -1).join(' ')} <em>${camp.title.split(' ').at(-1)}</em></h1>
    </section>
    <section class="sec"><${CampTape} p=${p}/></section>
    <section class="sec"><div class="sec-h"><span class="lbl">Camp drill</span></div>
      <div class="card"><div class="disp" style="font-size:30px">${camp.drill.name}</div><p class="muted small" style="margin-top:6px">${camp.drill.dose}. Before class, ask a partner for two minutes.</p>
        <button class="btn sm" style="margin-top:12px" onClick=${() => openDrills()}>${Icon.play()} Start timer</button></div></section>
    <section class="sec"><div class="sec-h"><span class="lbl">Coaching points</span></div>
      ${a.cues.map((c, i) => html`<div class="note t-hot"><span class="ic">${i + 1}</span><span>${c}</span></div>`)}</section>
    <section class="sec"><div class="sec-h"><span class="lbl">Study · ${p.objectives.find(o => o.kind === 'study')?.show || ''}</span></div>
      ${a.study.map(t => html`<div class="list-row"><a class="main" href=${t.url} target="_blank" rel="noopener" style="text-decoration:none"><div class="t">${t.title} ${Icon.ext()}</div><div class="s">${t.by === 'Various' ? 'YouTube search' : t.by}</div></a>
        ${logged.has(t.title) ? html`<span class="pill good">Done</span>` : html`<button class="btn sm ghost" onClick=${() => openStudyLog(a.id, t)}>Log</button>`}</div>`)}</section>
    <section class="sec"><div class="sec-h"><span class="lbl">Sessions in this camp · ${p.sessions.length}</span></div>
      ${p.sessions.map(x => html`<div class="kv"><span>${fmtDay(x.date)}${x.camp?.outcome && x.camp.outcome !== 'none' ? ` · ${x.camp.outcome === 'worked' ? 'it worked' : 'tried it'}` : ''}</span><span>${(x.positional || []).filter(r => r.pos === a.position).length ? `${(x.positional || []).filter(r => r.pos === a.position && r.result === 'win').length}/${(x.positional || []).filter(r => r.pos === a.position).length} reps` : ''}</span></div>`)}
      ${!p.sessions.length && html`<p class="small muted">Debrief your next session and the camp check appears.</p>`}</section>
    <section class="sec"><button class="textbtn" onClick=${end}>End camp early</button></section>
  </div>`;
}

function CampBuilder() {
  const s = getState();
  const a = view.analysis();
  const today = todayISO();
  const options = a.priorities.slice(0, 3);
  // Focus themes from Mat Log 2.0 live on as camp options.
  const focus = (s.focus || []).map(f => ({ f, area: inferTags(f.theme)[0] })).filter(x => x.area && AREA[x.area]);
  const [pick, setPick] = useState(options[0]?.id || 'guard-retention');
  const [days, setDays] = useState(14);
  const comp = (s.comps || []).filter(c => c.date > today && daysBetween(today, c.date) <= 56).sort((x, y) => x.date.localeCompare(y.date))[0];
  const [forComp, setForComp] = useState(false);
  const start = () => {
    const camp = newCamp(s, pick, { comp: forComp ? comp : null });
    if (!forComp) camp.end = addDays(camp.start, days - 1);
    commit(startCamp(getState(), camp), `${camp.title} camp started`);
    go('camp');
  };
  return html`<div class="screen">
    <div class="sec" style="margin-top:8px"><${Back} to="" label="Today"/></div>
    <section class="event" style="padding-top:6px"><div class="lbl hot">New camp</div><h1 class="disp" style="font-size:64px">Pick <em>one thing</em></h1>
      <p>A camp is a short block on a single theme. The coach measures it from your debriefs, so all you do is train and log.</p></section>
    <section class="sec"><div class="lbl">Suggested by the coach</div>
      <div class="tiles" style="margin-top:8px">${options.map(o => html`<button class=${'tile' + (pick === o.id ? ' on' : '')} onClick=${() => setPick(o.id)}><span class="disp" style="font-size:28px">${o.title}</span><span class="h">${o.headline}</span></button>`)}</div>
      ${focus.length ? html`<div class="lbl" style="margin-top:18px">Your focus list</div>
        <div class="tiles" style="margin-top:8px">${focus.map(({ f, area }) => html`<button class=${'tile' + (pick === area ? ' on' : '')} style="min-height:70px" onClick=${() => setPick(area)}><span class="disp" style="font-size:24px">${f.theme}</span><span class="h">${f.success || AREA[area].label}</span></button>`)}</div>` : ''}
      <div class="lbl" style="margin-top:18px">Or choose any area</div>
      <div class="chips" style="margin-top:8px">${AREAS.filter(x => !x.umbrella).map(x => html`<${Chip} on=${pick === x.id} onClick=${() => setPick(x.id)}>${x.label}</${Chip}>`)}</div>
      ${comp ? html`<div class="field"><div class="lbl">Comp prep</div><button class=${'tile' + (forComp ? ' on' : '')} onClick=${() => setForComp(!forComp)}><span class="disp" style="font-size:24px">Build towards ${comp.name}</span><span class="h">Ends ${fmtDay(comp.date)}</span></button></div>` : ''}
      ${!forComp && html`<div class="field"><div class="lbl">Length</div><${Seg} value=${days} onChange=${setDays} options=${[[7, '1 week'], [14, '2 weeks'], [21, '3 weeks']]}/></div>`}
      <button class="btn block" style="margin-top:22px" onClick=${start}>Start ${AREA[pick]?.camp || AREA[pick]?.label} camp</button>
    </section>
  </div>`;
}

function CampReviewScreen({ camp }) {
  const s = getState();
  const r = campReview(s, camp);
  const next = view.analysis().priorities.find(p => p.id !== camp.area);
  const close = again => {
    let n = closeCamp(getState(), camp.id, { verdict: r.verdict, lines: r.lines, done: r.done, total: r.objectives.length });
    if (again) n = startCamp(n, newCamp(n, again));
    commit(n, again ? 'Next camp started' : 'Camp closed');
    go(again ? 'camp' : '');
  };
  return html`<div class="screen">
    <section class="event"><div class="lbl hot">Camp review · ${camp.title}</div>
      <h1 class="disp" style="font-size:64px">${r.verdict === 'closed' ? html`Leak <em>closed</em>` : r.verdict === 'closing' ? html`Getting <em>better</em>` : html`Still <em>open</em>`}</h1>
      <p>${r.headline} ${r.done} of ${r.objectives.length} objectives met.</p></section>
    <section class="sec"><${CampTape} p=${r}/></section>
    <section class="sec">${r.lines.map(l => html`<div class="note"><span class="ic">·</span><span>${l}</span></div>`)}</section>
    <section class="sec" style="display:grid;gap:10px">
      ${next && html`<button class="btn block" onClick=${() => close(next.id)}>Next: ${next.title}</button>`}
      <button class="btn ghost block" onClick=${() => close(camp.area)}>Run it back</button>
      <button class="textbtn" onClick=${() => close(null)}>Close without a new camp</button>
    </section>
  </div>`;
}

function CampReviewSheet({ id }) {
  const c = getState().camps.find(x => x.id === id);
  const p = campProgress(getState(), c, c.end);
  return html`<${SheetBody}><${CloseX}/>
    <div class="lbl">${fmtShort(c.start)} – ${fmtShort(c.end)}</div><h2 class="disp">${c.title}</h2>
    <p class="sub">${c.review ? `Verdict: ${c.review.verdict}. ${c.review.done}/${c.review.total} objectives met.` : 'Ended early.'}</p>
    <div style="margin-top:14px"><${CampTape} p=${p}/></div>
    ${(c.review?.lines || []).map(l => html`<div class="note"><span class="ic">·</span><span>${l}</span></div>`)}
  </${SheetBody}>`;
}

/* =========================================================
   Competitions
   ========================================================= */
function CompSheet({ id }) {
  const s = getState();
  const existing = (s.comps || []).find(c => c.id === id);
  const [c, setC] = useState(existing || { id: null, name: '', date: addDays(todayISO(), 42), division: '', weightLimit: null, notes: '' });
  const [m, setM] = useState(null);
  const [kg, setKg] = useState('');
  const set = patch => setC({ ...c, ...patch });
  const persist = () => { if (!c.name.trim()) return null; const n = upsertComp(getState(), { ...c, name: c.name.trim(), id: c.id || 'comp_' + Date.now() }); return n; };
  const save = () => { const n = persist(); if (n && commit(n, 'Competition saved')) closeSheet(); };
  const addMatch = () => {
    let n = persist(); if (!n) return;
    const cid = c.id || n.comps.at(-1).id;
    n = saveMatch(n, cid, { result: m.result, method: m.method, sub: m.method === 'sub' ? m.sub : null, score: m.score || '', opponent: '', notes: m.notes || '' });
    if (commit(n, 'Match logged')) { setC(n.comps.find(x => x.id === cid)); setM(null); }
  };
  const weigh = () => { const n0 = persist(); if (!n0 || !Number(kg)) return; const cid = c.id || n0.comps.at(-1).id; const n = addWeighIn(n0, cid, Number(kg)); if (commit(n, 'Weigh-in saved')) { setC(n.comps.find(x => x.id === cid)); setKg(''); } };
  const del = () => { if (confirm('Delete this competition and its matches?')) { commit(deleteComp(getState(), c.id), 'Deleted'); closeSheet(); } };
  return html`<${SheetBody}>
      <${CloseX}/>
      <div class="lbl hot">Competition</div>
      <h2 class="disp">${c.name || 'New comp'}</h2>
      <label class="field"><div class="lbl">Name</div><input type="text" value=${c.name} onInput=${e => set({ name: e.target.value })} placeholder="e.g. Grapple Industries London"/></label>
      <div class="grid2"><label class="field"><div class="lbl">Date</div><input type="date" value=${c.date} onInput=${e => e.target.value && set({ date: e.target.value })}/></label>
        <label class="field"><div class="lbl">Weight limit kg</div><input type="number" inputmode="decimal" value=${c.weightLimit ?? ''} onInput=${e => set({ weightLimit: Number(e.target.value) || null })}/></label></div>
      <label class="field"><div class="lbl">Division</div><input type="text" value=${c.division} onInput=${e => set({ division: e.target.value })} placeholder="e.g. Novice -66kg"/></label>
      ${c.id && html`
        <div class="lbl" style="margin-top:22px">Matches</div>
        ${(c.matches || []).map((x, i) => html`<div class="kv"><span>${x.result === 'win' ? 'Won' : 'Lost'} · ${x.method === 'sub' ? 'by ' + subLabel(x.sub) : x.method}${x.score ? ' · ' + x.score : ''}</span><button class="textbtn" onClick=${() => { const n = deleteMatch(getState(), c.id, i); if (commit(n, 'Match removed')) setC(n.comps.find(y => y.id === c.id)); }}>Remove</button></div>`)}
        ${m ? html`<div class="card" style="margin-top:10px">
            <div class="grid2"><button class=${'tile' + (m.result === 'win' ? ' on' : '')} style="min-height:56px" onClick=${() => setM({ ...m, result: 'win' })}><span class="disp" style="font-size:24px">Won</span></button><button class=${'tile' + (m.result === 'loss' ? ' on' : '')} style="min-height:56px" onClick=${() => setM({ ...m, result: 'loss' })}><span class="disp" style="font-size:24px">Lost</span></button></div>
            <div class="chips" style="margin-top:10px">${[['sub', 'Submission'], ['points', 'Points'], ['decision', 'Decision']].map(([v, l]) => html`<${Chip} on=${m.method === v} onClick=${() => setM({ ...m, method: v })}>${l}</${Chip}>`)}</div>
            ${m.method === 'sub' ? html`<div class="chips" style="margin-top:10px">${COMMON_SUBS.map(x => html`<${Chip} on=${m.sub === x.id} onClick=${() => setM({ ...m, sub: x.id })}>${x.label}</${Chip}>`)}</div>` : html`<input type="text" style="margin-top:10px" placeholder="Score, e.g. 4-2" value=${m.score || ''} onInput=${e => setM({ ...m, score: e.target.value })}/>`}
            <input type="text" style="margin-top:10px" placeholder="One lesson" value=${m.notes || ''} onInput=${e => setM({ ...m, notes: e.target.value })}/>
            <button class="btn sm block" style="margin-top:10px" onClick=${addMatch}>Add match</button></div>`
          : html`<button class="btn sm ghost" style="margin-top:10px" onClick=${() => setM({ result: 'win', method: 'sub', sub: 'rnc' })}>+ Log a match</button>`}
        <div class="lbl" style="margin-top:22px">Weigh-ins</div>
        ${(c.weighIns || []).slice(-5).map(w => html`<div class="kv"><span>${fmtShort(w.date)}</span><span>${w.kg} kg${c.weightLimit ? (w.kg <= c.weightLimit ? ' · on weight' : ` · ${(w.kg - c.weightLimit).toFixed(1)} over`) : ''}</span></div>`)}
        <div class="row" style="margin-top:8px"><input type="number" inputmode="decimal" placeholder="kg" value=${kg} onInput=${e => setKg(e.target.value)}/><button class="btn sm ghost" onClick=${weigh}>Add</button></div>
        <button class="textbtn" style="margin-top:18px;color:var(--hot)" onClick=${del}>Delete competition</button>`}
    </${SheetBody}>
    <${SheetFoot}><button class="btn block" disabled=${!c.name.trim()} onClick=${save}>Save</button></${SheetFoot}>`;
}

/* =========================================================
   Coach report (share or print)
   ========================================================= */
export function Report() {
  const s = getState();
  const a = view.analysis();
  const p = view.path();
  const camp = view.camp();
  const sessions = counted(s);
  const rolls = rollStats(recent(sessions, 120));
  const text = () => [
    `${s.profile?.name || 'Training report'}${s.profile?.gym ? ' · ' + s.profile.gym : ''} · ${s.belt} belt${s.stripes ? `, ${s.stripes} stripe${s.stripes > 1 ? 's' : ''}` : ''}`,
    `${sessions.length} sessions, ~${Math.round(p.hours)} hours, ${p.rounds} rounds. ${p.perWeek.toFixed(1)}/week over 12 weeks.`,
    `Blue belt path: ${p.pct}% (${p.stage.toLowerCase()}).`,
    '', 'Working on:', ...a.priorities.slice(0, 3).map(x => `- ${x.title}: ${x.headline}`),
    '', 'Going well:', ...a.strengths.map(x => `- ${x.title}. ${x.text}`),
    camp ? `\nCurrent camp: ${camp.title} (${fmtShort(camp.start)}–${fmtShort(camp.end)})` : '',
  ].join('\n');
  const share = async () => {
    try { if (navigator.share) { await navigator.share({ title: 'Mat Log report', text: text() }); return; } } catch (e) { if (e?.name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(text()); alert('Copied to clipboard'); } catch { /* ignore */ }
  };
  return html`<div class="screen">
    <div class="sec no-print" style="margin-top:8px"><${Back} to="journey" label="Journey"/></div>
    <div class="title-row"><h1 class="disp">Coach report</h1><p class="muted no-print">For a promotion chat or a private lesson. Share as text or print to PDF.</p></div>
    <div class="sec no-print row"><button class="btn sm" onClick=${share}>Share</button><button class="btn sm ghost" onClick=${() => print()}>Print / PDF</button></div>
    <section class="sec"><div class="report">
      <div class="lbl hot">${fmtMonth(todayISO())}</div>
      <div class="disp" style="font-size:40px;margin-top:4px">${s.profile?.name || 'Training report'}</div>
      <p class="muted">${[s.profile?.gym, `${s.belt} belt${s.stripes ? ` · ${s.stripes} stripe${s.stripes > 1 ? 's' : ''}` : ''}`].filter(Boolean).join(' · ')}</p>
      <h3>Training</h3><p>${sessions.length} sessions since ${fmtMonth(sessions.at(-1)?.date || todayISO())}, about ${Math.round(p.hours)} hours and ${p.rounds} live rounds. ${p.perWeek.toFixed(1)} sessions a week over the last 12 weeks.</p>
      <h3>Blue belt path</h3><p>${p.pct}% · ${p.stage}. ${p.levers.map(l => l.text).join(' ')}</p>
      <h3>Rounds by partner level (120 days)</h3><ul>${LEVELS.map(l => html`<li>${l.long}: ${rolls[l.id].win}–${rolls[l.id].even}–${rolls[l.id].loss} (won–even–lost)</li>`)}</ul>
      <h3>Working on</h3><ul>${a.priorities.slice(0, 3).map(x => html`<li><b>${x.title}.</b> ${x.headline}</li>`)}</ul>
      <h3>Going well</h3><ul>${a.strengths.map(x => html`<li><b>${x.title}.</b> ${x.text}</li>`)}</ul>
      ${camp && html`<h3>Current camp</h3><p>${camp.title}, ${fmtShort(camp.start)} – ${fmtShort(camp.end)}.</p>`}
      <p class="tiny faint" style="margin-top:16px">Self-tracked in Mat Log. Ratings are self-assessed; priorities come from logged taps, round results and debriefs.</p>
    </div></section>
  </div>`;
}

export const _journey = { plural, injuries };
