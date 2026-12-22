import { html } from './h.js';
import { Icon } from './h.js';
import { getState, view, openSheet, go, commit } from './app-state.js';
import { Bar, SheetBody, CloseX, plural } from './kit.js';
import { upcoming, debriefDue, weekPlan, scheduleOf, usualDays } from '../core/schedule.js';
import { counted, weekStreak, weekCount } from '../core/stats.js';
import { weekStart, todayISO, fmtShort, fmtDay, DAY_SHORT, daysBetween } from '../core/dates.js';
import { newCamp, campEnded } from '../core/camps.js';
import { startCamp } from '../core/ops.js';
import { AREA } from '../core/areas.js';
import { openDebrief } from './debrief.js';
import { openDrills } from './drills.js';
import { openStudyLog } from './game.js';
import { openSettings } from './settings.js';

const split = title => {
  const w = title.split(' ');
  return w.length === 1 ? [null, w[0]] : [w.slice(0, -1).join(' '), w.at(-1)];
};

export function Today() {
  const s = getState();
  const sessions = counted(s);
  if (!s.sessions.length) return html`<${Welcome}/>`;
  const a = view.analysis();
  const camp = view.camp();
  const cp = view.campProgress();
  const today = todayISO();
  const target = s.goals?.perWeek || 0;
  const thisWeek = weekCount(sessions, weekStart(today));
  const streak = weekStreak(sessions, target || 1, today);
  const due = debriefDue(s, today);
  const top = camp ? { title: camp.title, headline: a.priorities.find(p => p.id === camp.area)?.headline || `Day ${cp.day} of ${cp.days}. Stay on it.`, area: AREA[camp.area], evidence: a.priorities.find(p => p.id === camp.area)?.evidence || [] } : a.priorities[0];
  const [lead, em] = top ? split(top.title) : [null, null];

  return html`<div class="screen">
    <div class="ticker" aria-label="Status">
      ${camp && html`<span class="live">Camp · ${camp.title}</span><span>Day <b>${cp.day}</b>/${cp.days}</span>`}
      <span>Week <b>${thisWeek}</b>${target ? `/${target}` : ''}</span>
      <span>Streak <b>${streak}</b> wk</span>
      <span>${fmtDay(today)}</span>
    </div>

    ${camp && campEnded(camp, today) && html`<button class="banner" onClick=${() => go('camp')}>
      <div><div class="t">${camp.title} · finished ${fmtShort(camp.end)}</div><div class="disp">See the verdict</div></div>${Icon.plus()}</button>`}
    ${due && html`<button class="banner" onClick=${() => openDebrief({ slot: due })}>
      <div><div class="t">${due.time} class · finished</div><div class="disp">Debrief it</div></div>${Icon.plus()}</button>`}

    ${top ? html`<section class="event">
      <div class="lbl hot">${camp ? 'Camp focus' : 'Main event · your #1 priority'}</div>
      <h1 class="disp">${lead && html`${lead} `}<em>${em}</em></h1>
      <p>${emphasise(top.headline)}</p>
      <button class="why" onClick=${() => openSheet(WhySheet, { priority: top })}><span>Why this? ${plural(top.evidence.length, 'data point')}</span> →</button>
    </section>` : html`<section class="event">
      <div class="lbl hot">Main event</div>
      <h1 class="disp">Keep <em>logging</em></h1>
      <p>Nothing stands out yet. Debrief a few more sessions and the coach will find your biggest lever.</p>
    </section>`}

    <${NextSession}/>

    ${camp ? html`<section class="sec"><${CampTape} p=${cp}/></section>` : top && html`<section class="sec"><${CampOffer} priority=${a.priorities[0]}/></section>`}

    <section class="sec">
      <div class="sec-h"><span class="lbl">This week${target ? ` · target ${target}` : ''}</span><a class="more" href="#/log">Log</a></div>
      <${Week}/>
    </section>

    <${CoachNotes} a=${a}/>
    <${StudyNext} area=${top?.area}/>
  </div>`;
}

/* Bold the numbers in a coach sentence. */
function emphasise(text) {
  const parts = text.split(/(\b\d+×?(?: in your last \d+ sessions)?|\btwice\b)/);
  return parts.map((p, i) => (i % 2 ? html`<b>${p}</b>` : p));
}

function NextSession() {
  const s = getState();
  const b = view.brief();
  const c = view.caution();
  const next = upcoming(s, 1)[0];
  const today = todayISO();
  const when = next ? (next.date === today ? (next.live ? 'On now' : 'Today') : daysBetween(today, next.date) === 1 ? 'Tomorrow' : daysBetween(today, next.date) >= 7 ? `Next ${DAY_SHORT[next.day]}` : DAY_SHORT[next.day]) : null;
  const usual = next ? [] : usualDays(s);
  return html`<section class="inv" aria-label="Next session brief">
    <div class="inv-top">
      <div>
        <div class="lbl">${next ? 'Next session' : 'Your brief'}</div>
        <div class="time" style=${next ? '' : 'font-size:44px'}>${next ? next.time : 'Before class'}</div>
      </div>
      <div class="when">${next ? html`${when}<br/>${s.profile?.gym || 'Class'}` : ''}</div>
    </div>
    ${b.items.map(it => html`<div class="brief-row"><div class="k">${it.kind}</div><div><div class="x">${it.text}</div><div class="y">${it.sub}</div></div></div>`)}
    ${c && html`<div class="caution">⚠ ${c.text} (${fmtShort(c.date)}). Tell partners before rolling and skip positions that load it.</div>`}
    <div class="inv-actions">
      <button class="btn sm ghost" onClick=${() => openDrills()}>${Icon.play()} Drill timer</button>
      ${!next && html`<button class="btn sm ghost" onClick=${() => openSettings('schedule')}>Set class times</button>`}
    </div>
    ${!next && usual.length ? html`<p class="tiny" style="margin-top:10px;color:var(--inv-ink2)">You usually train ${usual.map(i => DAY_SHORT[i]).join(', ')}. Add those classes and the brief will know when you're on next.</p>` : ''}
  </section>`;
}

export function Week() {
  const s = getState();
  const plan = weekPlan(s);
  return html`<div class="days">${plan.map((d, i) => {
    const cls = ['day', d.done ? 'done' : d.planned && !(d.date < todayISO()) ? 'plan' : d.planned ? 'missed' : '', d.today ? 'today' : ''].join(' ');
    return html`<button class=${cls} onClick=${() => go('log/' + d.date)} aria-label=${`${DAY_SHORT[i]}: ${d.done ? d.done + ' session' : d.planned ? 'planned' : 'rest'}`}>
      ${DAY_SHORT[i].slice(0, 1)}<b>${d.done ? (d.done > 1 ? d.done : '✓') : d.planned ? '·' : ''}</b></button>`;
  })}</div>`;
}

export function CampTape({ p, compact }) {
  const ticks = Array.from({ length: p.days }, (_, i) => i + 1 < p.day ? 'd' : i + 1 === p.day ? 't' : '');
  return html`<div class="tape">
    <a class="tape-h" href="#/camp" style="text-decoration:none">
      <span class="lbl">Tale of the tape · ${p.camp.title}</span>
      <span class="num">${p.day}<span>/${p.days}</span></span>
    </a>
    <div class="ticks" style=${{ gridTemplateColumns: `repeat(${Math.min(p.days, 21)}, 1fr)` }}>${ticks.slice(0, 21).map(t => html`<i class=${t}/>`)}</div>
    <div style="height:6px"/>
    ${(compact ? p.objectives.slice(0, 4) : p.objectives).map(o => html`<div class="trow">
      <span>${o.label}${o.detail && !compact ? html`<span class="d">${o.detail}</span>` : ''}</span>
      <span class="v">${o.show}</span>
      <${Bar} pct=${o.pct} ok=${o.done}/>
    </div>`)}
  </div>`;
}

function CampOffer({ priority }) {
  if (!priority) return null;
  const s = getState();
  const start = () => {
    const camp = newCamp(s, priority.id);
    commit(startCamp(s, camp), `${camp.title} camp started. 14 days.`);
  };
  return html`<div class="tape">
    <div class="tape-h"><span class="lbl">Two-week camp</span><span class="lbl hot">Suggested</span></div>
    <div style="padding:14px">
      <div class="disp" style="font-size:34px">${priority.title}</div>
      <p class="muted small" style="margin-top:6px">14 days. A camp drill, positional reps, two instructionals and a target for fewer taps. Everything is measured from your debriefs.</p>
      <div class="row" style="margin-top:14px">
        <button class="btn sm" onClick=${start}>Start camp</button>
        <button class="textbtn" onClick=${() => go('camp/new')}>Choose another</button>
      </div>
    </div>
  </div>`;
}

function CoachNotes({ a }) {
  const notes = [];
  for (const i of a.injuries.slice(0, 1)) notes.push({ tone: 'warn', ic: '!', text: html`<b>${i.part} flagged ${i.list.length}×</b> since ${fmtShort(i.list.at(-1).date)}. Tell partners, ease off what loads it, and see a physio if it keeps coming back.` });
  for (const c of a.contradictions.slice(0, 1)) notes.push({ tone: 'hot', ic: '?', text: c.text, moveId: c.moveId });
  for (const st of a.strengths.slice(0, 2)) notes.push({ tone: 'good', ic: '↑', text: html`<b>${st.title}.</b> ${st.text}` });
  if (!notes.length) return null;
  return html`<section class="sec">
    <div class="sec-h"><span class="lbl">Coach notes</span><a class="more" href="#/journey">Journey</a></div>
    ${notes.map(n => html`<div class=${'note t-' + n.tone}><span class="ic">${n.ic}</span><span>${n.text}${n.moveId ? html` <a class="link" href=${'#/game/moves/' + n.moveId} style="padding:0;font-size:12.5px">Re-rate</a>` : ''}</span></div>`)}
  </section>`;
}

function StudyNext({ area }) {
  const s = getState();
  if (!area) return null;
  const done = new Set((s.study || []).filter(x => x.area === area.id).map(x => x.title));
  const next = area.study.find(t => !done.has(t.title));
  if (!next) return null;
  return html`<section class="sec">
    <div class="sec-h"><span class="lbl">Watch next · ${area.label}</span><a class="more" href="#/game/study">Study</a></div>
    <div class="list-row" style="border-top:1px solid var(--line)">
      <a class="main" href=${next.url} target="_blank" rel="noopener" style="text-decoration:none"><div class="t">${next.title} ${Icon.ext()}</div><div class="s">${next.by === 'Various' ? 'Top results on YouTube' : next.by} · then log one takeaway</div></a>
      <button class="btn sm ghost" onClick=${() => openStudyLog(area.id, next)}>Log it</button>
    </div>
  </section>`;
}

export function WhySheet({ priority }) {
  const s = getState();
  const camp = view.camp();
  const start = () => { const c = newCamp(s, priority.area.id); commit(startCamp(s, c), `${c.title} camp started.`); go('camp'); };
  return html`<${SheetBody}>
    <${CloseX}/>
    <div class="lbl hot">Why this is #1</div>
    <h2 class="disp">${priority.title}</h2>
    <p class="sub">${priority.headline}</p>
    <div style="margin-top:16px">${priority.evidence.slice(0, 24).map(e => html`<div class="kv"><span>${e.text}</span><span class="faint">${fmtShort(e.date)}</span></div>`)}</div>
    <p class="tiny faint" style="margin-top:14px">How it ranks: taps against you count most, then what you flag as a struggle (weighted down when you tick many at once), positional rounds, comp losses and recurring injuries. Recent sessions count more than old ones.</p>
    ${!camp && html`<button class="btn block" style="margin-top:18px" onClick=${start}>Start a 2-week camp on this</button>`}
    <a class="btn ghost block" style="margin-top:10px" href=${'#/game/area/' + priority.area.id} onClick=${() => setTimeout(() => history.length, 0)}>Open ${priority.area.label}</a>
  </${SheetBody}>`;
}

function Welcome() {
  return html`<div class="screen">
    <section class="event">
      <div class="lbl hot">Mat Log</div>
      <h1 class="disp">The coach <em>between classes</em></h1>
      <p>Debrief each session in 30 seconds. Mat Log finds the one thing holding you back and builds a two-week camp to fix it.</p>
    </section>
    <div class="sec" style="display:grid;gap:10px">
      <button class="btn block" onClick=${() => openDebrief()}>Debrief a session</button>
      <button class="btn ghost block" onClick=${() => openSettings('data')}>Restore a backup</button>
      <button class="btn ghost block" onClick=${() => openSettings('schedule')}>Set my class times</button>
    </div>
  </div>`;
}

export const _test = { split, scheduleOf };
