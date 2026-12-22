/* Shared UI primitives. */
import { html, useRef, useEffect } from './h.js';
import { Icon } from './h.js';
import { useUI, closeSheet, dismissToast, getState } from './app-state.js';

export function Belt({ belt = 'white', stripes = 0 }) {
  const colors = { white: '#f3efe7', blue: '#2f62d8', purple: '#6c3fc4', brown: '#6e4426', black: '#141414' };
  return html`<span class=${'belt ' + belt} style=${{ background: colors[belt] || colors.white }}><i>${Array.from({ length: stripes }, () => html`<b/>`)}</i></span>`;
}

export function TopBar({ onSettings }) {
  const s = getState();
  const beltName = { white: 'White', blue: 'Blue', purple: 'Purple', brown: 'Brown', black: 'Black' }[s.belt] || 'White';
  return html`<header class="top">
    <a class="mark" href="#/" aria-label="Mat Log, Today"><i/>Mat Log</a>
    <button class="beltchip" onClick=${onSettings} aria-label="Belt, schedule and settings">
      <${Belt} belt=${s.belt} stripes=${s.stripes}/> ${beltName}${s.stripes ? ` · ${s.stripes}` : ''}
      <span class="gear">${s.profile?.name ? s.profile.name.trim()[0].toUpperCase() : Icon.gear()}</span>
    </button>
  </header>`;
}

export function Tabs({ route, onDebrief }) {
  const tab = (id, label, icon) => html`<a href=${'#/' + (id === 'today' ? '' : id)} class=${route[0] === id ? 'on' : ''} aria-current=${route[0] === id ? 'page' : null}>${icon}${label}</a>`;
  return html`<nav class="tabs" aria-label="Main">
    ${tab('today', 'Today', Icon.today())}
    ${tab('log', 'Log', Icon.log())}
    <button class="go" onClick=${onDebrief} aria-label="Debrief a session">${Icon.plus()}Debrief</button>
    ${tab('game', 'Game', Icon.game())}
    ${tab('journey', 'Journey', Icon.journey())}
  </nav>`;
}

/** Rating as five bars (0–4). */
export const Lv = ({ n, good }) => html`<span class=${'lv' + (good ? ' good' : '')} aria-label=${`Level ${n} of 4`}>${[1, 2, 3, 4].map(i => html`<i class=${i <= n ? 'on' : ''}/>`)}</span>`;

export function SheetHost() {
  const ui = useUI();
  const ref = useRef();
  const drag = useRef(null);
  useEffect(() => {
    if (!ui.sheet) return;
    document.body.style.overflow = 'hidden';
    const onKey = e => { if (e.key === 'Escape') closeSheet(); };
    addEventListener('keydown', onKey);
    return () => { document.body.style.overflow = ''; removeEventListener('keydown', onKey); };
  }, [ui.sheet?.key]);
  if (!ui.sheet) return null;
  const { component: C, props, full, key } = ui.sheet;
  // Swipe down on the grip to dismiss.
  const down = e => { drag.current = { y: e.clientY, dy: 0 }; e.currentTarget.setPointerCapture?.(e.pointerId); };
  const move = e => {
    if (!drag.current) return;
    drag.current.dy = Math.max(0, e.clientY - drag.current.y);
    ref.current.style.transform = `translate(-50%, ${drag.current.dy}px)`;
  };
  const up = () => {
    if (!drag.current) return;
    const dy = drag.current.dy; drag.current = null;
    if (dy > 110) closeSheet(); else if (ref.current) ref.current.style.transform = '';
  };
  return html`<div class="shade" onClick=${() => closeSheet()}/>
    <div class=${'sheet' + (full ? ' full' : '')} ref=${ref} role="dialog" aria-modal="true" key=${key}>
      <div class="sheet-grip" onPointerDown=${down} onPointerMove=${move} onPointerUp=${up} onPointerCancel=${up}/>
      <${C} ...${props}/>
    </div>`;
}

export function Toast() {
  const ui = useUI();
  if (!ui.toast) return null;
  const { message, action } = ui.toast;
  return html`<div class="toast" role="status" key=${ui.toast.key}>
    <span>${message}</span>
    ${action ? html`<button onClick=${() => { dismissToast(); action.fn(); }}>${action.label}</button>` : html`<span style="width:12px"/>`}
  </div>`;
}

/** Sheet layout: scrolling body + optional sticky footer. */
export const SheetBody = ({ children }) => html`<div class="sheet-body">${children}</div>`;
export const SheetFoot = ({ children }) => html`<div class="sheet-foot">${children}</div>`;
export const CloseX = () => html`<button class="x-btn" onClick=${() => closeSheet()} aria-label="Close">${Icon.close()}</button>`;

export function Stepper({ value, onChange, min = 0, max = 99, label }) {
  return html`<div class="stepper" role="group" aria-label=${label}>
    <button onClick=${() => onChange(Math.max(min, (value ?? 0) - 1))} aria-label="Fewer">−</button>
    <span class="v">${value ?? '–'}</span>
    <button onClick=${() => onChange(Math.min(max, (value ?? 0) + 1))} aria-label="More">+</button>
  </div>`;
}

export const Chip = ({ on, onClick, children, kind = '' }) =>
  html`<button class=${'chip' + (on ? ' on' + (kind ? '-' + kind : '') : '')} onClick=${onClick} aria-pressed=${!!on}>${children}</button>`;

export function Seg({ value, options, onChange }) {
  return html`<div class="seg" role="tablist">${options.map(([v, l]) =>
    html`<button role="tab" aria-selected=${value === v} class=${value === v ? 'on' : ''} onClick=${() => onChange(v)}>${l}</button>`)}</div>`;
}

export const Bar = ({ pct, ok }) => html`<div class="bar"><i class=${ok ? 'ok' : ''} style=${{ width: Math.round(Math.max(0, Math.min(1, pct || 0)) * 100) + '%' }}/></div>`;

export const Back = ({ to, label }) => html`<a class="textbtn" href=${'#/' + to} style="display:inline-flex;align-items:center;gap:4px;padding-left:0">${Icon.back()} ${label}</a>`;

export const plural = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;
