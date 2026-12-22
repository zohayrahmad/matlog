/* Drill timer: the camp drill first, then two solo drills that target the same leak. */
import { html, useState, useEffect, useRef } from './h.js';
import { Icon } from './h.js';
import { getState, view, commit, closeSheet, openSheet, haptic } from './app-state.js';
import { SheetBody, SheetFoot, CloseX } from './kit.js';
import { SOLO_DRILLS } from '../core/catalogue.js';
import { logDrill } from '../core/ops.js';

export function openDrills() { openSheet(Drills, {}, { full: true }); }

function queue() {
  const camp = view.camp();
  const area = camp ? null : view.brief().area;
  const a = camp ? { id: camp.area, drill: camp.drill } : area;
  const items = [];
  if (a?.drill) items.push({ id: 'camp', name: a.drill.name, dose: a.drill.dose, secs: a.drill.secs || 180, partner: true, moves: [] });
  const tags = a ? [a.id, ...(a.id.includes('defence') || a.id === 'leg-locks' ? ['guard-retention'] : [])] : ['guard-retention', 'standup'];
  const solo = SOLO_DRILLS.map(d => ({ d, score: d.tags.filter(t => tags.includes(t)).length })).sort((x, y) => y.score - x.score).slice(0, 2);
  for (const { d } of solo) items.push({ id: d.id, name: d.name, dose: d.dose, secs: d.secs, moves: d.moves });
  items.push({ id: 'breath', name: 'Box breathing', dose: '4-4-4-4, 2 min', secs: 120, moves: ['c14'] });
  return { items, campId: camp?.id || null };
}

const fmt = n => `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`;

export function Drills() {
  const [{ items, campId }] = useState(queue);
  const [done, setDone] = useState({});
  const [active, setActive] = useState(null);
  const [left, setLeft] = useState(0);
  const [running, setRunning] = useState(false);
  const lock = useRef(null);
  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => setLeft(n => n - 1), 1000);
    return () => clearInterval(t);
  }, [running]);
  useEffect(() => {
    if (running && left <= 0) {
      setRunning(false);
      haptic();
      try { navigator.vibrate?.([200, 100, 200]); } catch { /* optional */ }
      setDone(x => ({ ...x, [active]: true }));
      const next = items.find(i => i.id !== active && !done[i.id]);
      if (next) start(next);
    }
  }, [left, running]);
  useEffect(() => () => lock.current?.release?.(), []);
  async function start(it) {
    setActive(it.id); setLeft(it.secs); setRunning(true);
    try { if ('wakeLock' in navigator && !lock.current) lock.current = await navigator.wakeLock.request('screen'); } catch { /* not supported */ }
  }
  const count = Object.keys(done).length;
  const finish = () => {
    const list = items.filter(i => done[i.id]);
    commit(logDrill(getState(), { mode: list.some(i => i.partner) ? 'partner' : 'solo', items: list.map(i => i.name), moves: [...new Set(list.flatMap(i => i.moves))], ...(campId ? { campId } : {}) }), `${list.length} drill${list.length > 1 ? 's' : ''} logged`);
    closeSheet();
  };
  const cur = items.find(i => i.id === active);
  return html`<${SheetBody}>
      <${CloseX}/>
      <div class="lbl hot">Drill timer</div>
      <h2 class="disp">${cur ? cur.name : 'Ten minutes'}</h2>
      ${cur ? html`<div class="timer" aria-live="polite">${fmt(Math.max(0, left))}</div>
        <div class="row" style="justify-content:center;gap:10px">
          <button class="btn sm ghost" onClick=${() => setRunning(!running)}>${running ? 'Pause' : 'Resume'}</button>
          <button class="btn sm" onClick=${() => { setRunning(false); setDone(x => ({ ...x, [active]: true })); setActive(null); }}>Done</button>
        </div>` : html`<p class="sub">Before class or on a rest day. The screen stays awake while the timer runs.</p>`}
      <div style="margin-top:18px">${items.map((it, i) => html`<div class="list-row">
        <span class="num" style=${{ fontSize: '26px', width: '30px', color: done[it.id] ? 'var(--good)' : 'var(--ink3)' }}>${done[it.id] ? '✓' : i + 1}</span>
        <div class="main"><div class="t" style=${done[it.id] ? 'text-decoration:line-through;opacity:.6' : ''}>${it.name}</div><div class="s">${it.dose}${it.partner ? ' · camp drill' : ''}</div></div>
        <button class="btn sm ghost" onClick=${() => start(it)} aria-label=${'Start ' + it.name}>${Icon.play()}</button>
      </div>`)}</div>
    </${SheetBody}>
    <${SheetFoot}><button class="btn block" disabled=${!count} onClick=${finish}>Log ${count || ''} drill${count === 1 ? '' : 's'}</button></${SheetFoot}>`;
}
