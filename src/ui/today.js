import { html } from './h.js';
import { Icon } from './h.js';
import { getState, view, openSheet, go, commit } from './app-state.js';
import { Bar, SheetBody, CloseX, plural } from './kit.js';
import { upcoming, debriefDue, weekPlan, scheduleOf, usualDays } from '../core/schedule.js';
import { counted, weekStreak, weekCount, weeklySeries, totals, between } from '../core/stats.js';
import { weekStart, todayISO, fmtShort, fmtDay, DAY_SHORT, daysBetween, clock, addDays, monthShort } from '../core/dates.js';
import { SegRing, AreaChart } from './charts.js';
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

  const hour = new Date(clock.now()).getHours();
  const hello = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  const first = (s.profile?.name || '').trim().split(' ')[0];
  return html`<div class="screen">
    <div class="greet"><div class="d">${fmtDay(today)}</div><h1>${hello}${first ? `, ${first}` : ''}</h1>
      ${camp && html`<a class="camp-chip" href="#/camp"><i/>${camp.title} camp · day ${cp.day} of ${cp.days}</a>`}</div>
    <${HomeHero} sessions=${sessions} today=${today} target=${target} thisWeek=${thisWeek} streak=${streak}/>

    ${camp && campEnded(camp, today) && html`<button class="banner" onClick=${() => go('camp')}>
      <div><div class="t">${camp.title} · finished ${fmtShort(camp.end)}</div><div class="disp">See the verdict</div></div>${Icon.plus()}</button>`}
    ${due && html`<button class="banner" onClick=${() => openDebrief({ slot: due })}>
      <div><div class="t">${due.time} class · finished</div><div class="disp">Debrief it</div></div>${Icon.plus()}</button>`}

    ${top ? html`<section class="event">
      <div class="lbl hot">${camp ? 'Camp focus' : 'Your #1 priority'}</div>
      <h1 class="disp">${lead && html`${lead} `}<em>${em}</em></h1>
      <p>${emphasise(top.headline)}</p>
      <${Metrics} p=${top}/>
      <div class="event-actions">
        <button class="why" onClick=${() => openSheet(WhySheet, { priority: top })}>Why this?</button>
        ${!camp && a.priorities[0] && html`<button class="btn sm" onClick=${() => { const c = newCamp(s, a.priorities[0].id); commit(startCamp(s, c), `${c.title} camp started. 14 days.`); }}>Start 2-week camp</button>`}
      </div>
    </section>` : html`<section class="event">
      <div class="lbl hot">Today</div>
      <h1 class="disp">Keep <em>logging</em></h1>
      <p>Nothing stands out yet. Debrief a few more sessions and the coach will find your biggest lever.</p>
    </section>`}

    <${NextSession}/>

    ${camp && html`<section class="sec"><div class="sec-h"><span class="lbl">Camp</span><a class="more" href="#/camp">Open</a></div><${CampTape} p=${cp} compact/></section>`}

    <${CoachNotes} a=${a}/>
    <${StudyNext} area=${top?.area}/>
  </div>`;
}

/* Three quick numbers under the headline. */
function Metrics({ p }) {
  const taps = (p.evidence || []).filter(e => e.kind === 'tap').length;
  const flags = (p.evidence || []).filter(e => e.kind === 'flag').length;
  const inj = (p.evidence || []).find(e => e.kind === 'injury');
  const items = [];
  if (taps) items.push(['bad', taps, taps === 1 ? 'tap on you' : 'taps on you']);
  if (flags) items.push(['', flags, 'flagged']);
  if (inj) items.push(['warn', `${inj.part} ×${inj.count}`, 'injury watch']);
  if (!items.length) return null;
  return html`<div class="metrics">${items.slice(0, 3).map(([t, v, l]) => html`<div class=${'metric ' + t}><b>${v}</b><span>${l}</span></div>`)}</div>`;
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
        <div class=${'time' + (next ? '' : ' sm')}>${next ? next.time : 'Before class'}</div>
      </div>
      <div class="when">${next ? html`${when}<br/>${s.profile?.gym || 'Class'}` : ''}</div>
    </div>
    ${b.items.map(it => html`<div class="brief-row"><div class="k" aria-hidden="true"/><div><span class="tagk">${it.kind}</span><div class="x">${it.text}</div><div class="y">${it.sub}</div></div></div>`)}
    ${c && html`<div class="caution">⚠ ${c.text} (${fmtShort(c.date)}). Tell partners before rolling and skip positions that load it.</div>`}
    <div class="inv-actions">
      <button class="btn sm ghost" onClick=${() => openDrills()}>${Icon.play()} Drill timer</button>
      ${!next && html`<button class="btn sm ghost" onClick=${() => openSettings('schedule')}>Set class times</button>`}
    </div>
    ${!next && usual.length ? html`<p class="tiny" style="margin-top:10px;color:var(--inv-ink2)">You usually train ${usual.map(i => DAY_SHORT[i]).join(', ')}. Add those classes and the brief will know when you're on next.</p>` : ''}
  </section>`;
}

/* The main visual: this week against your target, the days, and 12 weeks of mat time. */
function HomeHero({ sessions, today, target, thisWeek, streak }) {
  const p = view.path();
  const weeks = weeklySeries(sessions, 12, today);
  const last = weeks.length - 1;
  const avgSession = p.sessions ? p.hours / p.sessions : 1;
  const weekMins = totals(between(sessions, weekStart(today), addDays(weekStart(today), 7))).minutes;
  const avg = p.recentHours;
  const data = weeks.map((w, i) => ({
    v: w.minutes / 60,
    label: i === 0 || w.week.slice(5, 7) !== weeks[i - 1].week.slice(5, 7) ? monthShort(Number(w.week.slice(5, 7)) - 1) : '',
    tip: `${i === last ? 'this week' : `w/c ${fmtShort(w.week)}`} · ${plural(w.count, 'session')}`,
  }));
  const left = target ? Math.max(0, target - thisWeek) : 0;
  const hm = m => (m >= 60 ? `${Math.floor(m / 60)}h${m % 60 ? ` ${Math.round(m % 60)}m` : ''}` : `${Math.round(m)}m`);
  return html`<section class="hero-card" aria-label="Your training">
    <div class="hc-top">
      <div>
        <div class="lbl">This week</div>
        <div class="hc-big">${thisWeek}${target ? html`<span>/${target}</span>` : ''}</div>
        <div class="hc-sub">${thisWeek ? `${hm(weekMins)} on the mat` : 'No sessions yet'}${streak ? ` · ${streak} wk streak` : ''}</div>
      </div>
      <${SegRing} value=${thisWeek} of=${target || Math.max(1, thisWeek)} label=${`${thisWeek} of ${target} sessions this week`}>
        ${target && left === 0 ? html`<b>Done</b><span>target hit</span>` : html`<b>${left || thisWeek}</b><span>${target ? 'to go' : 'sessions'}</span>`}
      </${SegRing}>
    </div>
    <${Week}/>
    <div class="hc-chart-h"><span class="lbl">Mat time · 12 weeks</span><span class="hc-avg"><b>${avg.toFixed(1)}h</b> a week</span></div>
    <${AreaChart} data=${data} height=${118} target=${target ? target * avgSession : null} targetLabel=${target ? `Target ${(target * avgSession).toFixed(1)}h` : ''}
      fmt=${v => `${v.toFixed(1)}h`} label=${`Mat hours per week for 12 weeks, averaging ${avg.toFixed(1)} hours`}/>
    <a class="hc-foot" href="#/journey">
      <span class="hc-belt"><i style=${{ width: p.pct + '%' }}/></span>
      <span>Blue belt <b>${p.pct}%</b></span><span class="faint">${Math.round(p.hours)}h total</span><span class="chev">›</span>
    </a>
  </section>`;
}

export function Week() {
  const s = getState();
  const plan = weekPlan(s);
  return html`<div class="days">${plan.map((d, i) => {
    const cls = ['day', d.done ? 'done' : d.planned && !(d.date < todayISO()) ? 'plan' : d.planned ? 'missed' : '', d.today ? 'today' : ''].join(' ');
    return html`<button class=${cls} onClick=${() => go('log/' + d.date)} aria-label=${`${DAY_SHORT[i]}: ${d.done ? d.done + ' session' : d.planned ? 'planned' : 'rest'}`}>
      ${DAY_SHORT[i].slice(0, 1)}<b>${d.done ? (d.done > 1 ? d.done : '✓') : ''}</b></button>`;
  })}</div>`;
}

export function CampTape({ p, compact }) {
  const ticks = Array.from({ length: p.days }, (_, i) => i + 1 < p.day ? 'd' : i + 1 === p.day ? 't' : '');
  return html`<div class="tape">
    <a class="tape-h" href="#/camp" style="text-decoration:none">
      <span class="lbl">${p.camp.title}</span>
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

function CoachNotes({ a }) {
  const notes = [];
  for (const i of a.injuries.slice(0, 1)) notes.push({ tone: 'warn', ic: '!', text: html`<b>${i.part} flagged ${i.list.length}×</b> since ${fmtShort(i.list.at(-1).date)}. Tell partners, ease off what loads it, and see a physio if it keeps coming back.` });
  for (const c of a.contradictions.slice(0, 1)) notes.push({ tone: 'hot', ic: '?', text: c.text, moveId: c.moveId });
  for (const st of a.strengths.slice(0, 2)) notes.push({ tone: 'good', ic: '↑', text: html`<b>${st.title}.</b> ${st.text}` });
  if (!notes.length) return null;
  return html`<section class="sec">
    <div class="sec-h"><span class="lbl">Coach notes</span><a class="more" href="#/journey">Journey</a></div>
    <div class="notes">${notes.map(n => html`<div class=${'note t-' + n.tone}><span class="ic">${n.ic}</span><span>${n.text}${n.moveId ? html` <a class="link" href=${'#/game/moves/' + n.moveId} style="padding:0">Re-rate</a>` : ''}</span></div>`)}</div>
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
