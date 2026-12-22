/* Log: month calendar, search, and every session at a glance. Tap to edit. */
import { html, useState } from './h.js';
import { Icon } from './h.js';
import { getState, go } from './app-state.js';
import { counted, totals, subLabel, normalizeSub, feelOf, LEVELS, rollCount } from '../core/stats.js';
import { AREA } from '../core/areas.js';
import { SESSION_TYPES } from '../core/catalogue.js';
import { todayISO, monthStart, addMonths, addDays, weekday, fmtMonth, fmtDay, DAY_SHORT, fromISODate } from '../core/dates.js';
import { openDebrief } from './debrief.js';

const typeLabel = id => ({ class: 'Class', open: 'Open mat', private: 'Private', comp: 'Competition', positional: 'Positional', wrestling: 'Wrestling', custom: 'Practice' })[id] || SESSION_TYPES.find(t => t.id === id)?.label || 'Session';

export function Log({ route }) {
  const s = getState();
  const sel = route[1] && /^\d{4}-\d{2}-\d{2}$/.test(route[1]) ? route[1] : null;
  const [month, setMonth] = useState(monthStart(sel || todayISO()));
  const [q, setQ] = useState('');
  const all = counted(s);
  const t = totals(all);
  const byDate = new Map();
  for (const x of s.sessions) byDate.set(x.date, [...(byDate.get(x.date) || []), x]);
  const query = q.trim().toLowerCase();
  const list = s.sessions.filter(x => (!sel || x.date === sel) && (!query || haystack(s, x).includes(query)));

  // calendar grid for the month
  const first = month, days = [];
  for (let i = 0; i < weekday(first); i++) days.push(null);
  for (let d = first; d < addMonths(first, 1); d = addDays(d, 1)) days.push(d);
  const monthCount = s.sessions.filter(x => x.date.startsWith(month.slice(0, 7))).length;

  let lastMonth = '';
  return html`<div class="screen">
    <div class="title-row"><h1 class="disp">Training log</h1>
      <p class="muted">${t.count} sessions · ${Math.round(t.hours)} hours · ${t.rounds} rounds${t.estimated ? html` <span class="faint">(${t.estimated} without a length ${t.estimated === 1 ? 'is' : 'are'} estimated)</span>` : ''}</p></div>

    <section class="sec">
      <div class="row between" style="margin-bottom:10px">
        <button class="textbtn" onClick=${() => setMonth(addMonths(month, -1))} aria-label="Previous month">${Icon.back()}</button>
        <div class="center"><div class="disp" style="font-size:28px">${fmtMonth(month)}</div><div class="lbl">${monthCount} session${monthCount === 1 ? '' : 's'}</div></div>
        <button class="textbtn" disabled=${addMonths(month, 1) > todayISO()} style=${addMonths(month, 1) > todayISO() ? 'opacity:.3' : ''} onClick=${() => setMonth(addMonths(month, 1))} aria-label="Next month"><span style="display:inline-block;transform:scaleX(-1)">${Icon.back()}</span></button>
      </div>
      <div class="cal">
        ${DAY_SHORT.map(d => html`<span class="wd">${d[0]}</span>`)}
        ${days.map(d => d ? html`<button class=${[byDate.has(d) ? 'has' : '', byDate.get(d)?.length === 1 && (byDate.get(d)[0].minutes || 60) < 60 ? 'l1' : '', d === todayISO() ? 'today' : '', d === sel ? 'sel' : ''].join(' ')}
            onClick=${() => go(sel === d ? 'log' : 'log/' + d)} aria-label=${`${fmtDay(d)}${byDate.has(d) ? ', trained' : ''}`}>${Number(d.slice(8))}</button>` : html`<button class="out" tabindex="-1" aria-hidden="true"/>`)}
      </div>
    </section>

    <section class="sec">
      ${sel ? html`<div class="row between"><span class="lbl hot">${fmtDay(sel)}</span><button class="textbtn" onClick=${() => go('log')}>Show all</button></div>`
        : html`<input type="search" placeholder="Search notes, techniques, taps" value=${q} onInput=${e => setQ(e.target.value)} aria-label="Search sessions"/>`}
      ${sel && !list.length && html`<div class="empty"><p>Rest day.</p><button class="btn sm" style="margin-top:12px" onClick=${() => openDebrief({ date: sel })}>Log this day</button></div>`}
      ${list.map(x => {
        const m = x.date.slice(0, 7);
        const head = !sel && m !== lastMonth ? (lastMonth = m, html`<div class="month-h"><span class="disp">${fmtMonth(x.date)}</span><span class="lbl">${s.sessions.filter(y => y.date.startsWith(m)).length} sessions</span></div>`) : null;
        return html`${head}<${SessionCard} s=${s} x=${x}/>`;
      })}
      ${!list.length && query && html`<div class="empty">No sessions match “${q}”.</div>`}
    </section>
  </div>`;
}

function haystack(s, x) {
  const taps = s.taps.filter(t => t.sessionId === x.id).map(t => subLabel(normalizeSub(t.sub)));
  return [x.covered, x.notes, x.workOnNote, x.workedNote, x.injury, typeLabel(x.type), ...(x.workOn || []).map(t => AREA[t]?.label), ...(x.worked || []).map(t => AREA[t]?.label), ...taps]
    .filter(Boolean).join(' ').toLowerCase();
}

function SessionCard({ s, x }) {
  const d = new Date(fromISODate(x.date));
  const feel = feelOf(x);
  const taps = s.taps.filter(t => t.sessionId === x.id || (!t.sessionId && t.date === x.date));
  const tin = taps.filter(t => t.dir === 'in'), tout = taps.filter(t => t.dir === 'out');
  const rolls = LEVELS.filter(l => x.rolls?.[l.id]).map(l => { const r = x.rolls[l.id]; return `${l.label} ${r.win || 0}–${r.even || 0}–${r.loss || 0}`; });
  const title = x.covered || (x.legacy?.taught) || typeLabel(x.type);
  return html`<button class="sess" onClick=${() => openDebrief({ id: x.id })}>
    <div class="dd"><b>${d.getDate()}</b><span>${DAY_SHORT[weekday(x.date)]}</span></div>
    <div>
      <div class="t">${title}</div>
      <div class="m">
        ${x.covered && x.type !== 'class' ? html`<span>${typeLabel(x.type)}</span>` : ''}
        ${x.minutes ? html`<span>${x.minutes} min</span>` : ''}
        ${x.spars != null ? html`<span>${x.spars ? x.spars + ' rounds' : 'No rolls'}</span>` : ''}
        ${feel && html`<span class=${feel === 'strong' ? 'good' : feel === 'tough' ? 'hot' : ''}>${feel}</span>`}
      </div>
      ${rolls.length ? html`<div class="m">${rolls.map(r => html`<span>${r}</span>`)}</div>` : ''}
      ${(tin.length || tout.length) ? html`<div class="m">${tout.length ? html`<span class="good">Landed ${tout.map(t => subLabel(normalizeSub(t.sub))).join(', ')}</span>` : ''}${tin.length ? html`<span class="hot">Caught by ${tin.map(t => subLabel(normalizeSub(t.sub))).join(', ')}</span>` : ''}</div>` : ''}
      ${(x.notes || x.workOnNote) && html`<div class="n">${x.workOnNote || x.notes}</div>`}
      ${((x.worked || []).length || (x.workOn || []).length || x.injury) ? html`<div class="tags">
        ${(x.worked || []).slice(0, 3).map(t => html`<span class="tag good">${AREA[t]?.label || t}</span>`)}
        ${(x.workOn || []).slice(0, 3).map(t => html`<span class="tag hot">${AREA[t]?.label || t}</span>`)}
        ${(x.workOn || []).length > 3 ? html`<span class="tag">+${x.workOn.length - 3}</span>` : ''}
        ${x.injury && html`<span class="tag warn">${x.injury}</span>`}
      </div>` : ''}
    </div>
  </button>`;
}

export const _log = { rollCount };
