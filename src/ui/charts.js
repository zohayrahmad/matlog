/* Small SVG charts: progress ring, gauge, smooth area chart, bar chart.
   One series each, thin marks, quiet grid, tap or hover for the exact value. */
import { html, useState, useRef } from './h.js';

let uid = 0;
const useId = p => { const r = useRef(null); if (!r.current) r.current = `${p}${++uid}`; return r.current; };

/** Ring split into `of` segments, `value` of them filled (e.g. sessions this week vs target). */
export function SegRing({ value, of, size = 92, stroke = 9, children, label }) {
  const n = Math.max(1, Math.min(of, 14));
  const r = (size - stroke) / 2, c = size / 2, circ = 2 * Math.PI * r;
  const gap = n > 1 ? Math.min(10, circ / n * 0.18) : 0;
  const seg = circ / n - gap;
  const id = useId('sr');
  return html`<div class="ring" style=${{ width: size + 'px', height: size + 'px' }} role="img" aria-label=${label}>
    <svg width=${size} height=${size} viewBox=${`0 0 ${size} ${size}`} aria-hidden="true">
      <defs><linearGradient id=${id} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="var(--accent)"/><stop offset="1" stop-color="var(--accent-2)"/></linearGradient></defs>
      ${Array.from({ length: n }, (_, i) => html`<circle cx=${c} cy=${c} r=${r} fill="none" stroke-width=${stroke} stroke-linecap="round"
        stroke=${i < value ? `url(#${id})` : 'var(--track)'} stroke-dasharray=${`${Math.max(0.1, seg - stroke * 0.0)} ${circ}`}
        transform=${`rotate(${-90 + (i * 360) / n + (gap / circ) * 180} ${c} ${c})`}/>`)}
    </svg>
    <div class="ring-in">${children}</div>
  </div>`;
}

/** Continuous ring, 0..1. */
export function Ring({ value, size = 112, stroke = 11, children, label }) {
  const r = (size - stroke) / 2, c = size / 2, circ = 2 * Math.PI * r;
  const v = Math.max(0, Math.min(1, value || 0));
  const id = useId('r');
  return html`<div class="ring" style=${{ width: size + 'px', height: size + 'px' }} role="img" aria-label=${label}>
    <svg width=${size} height=${size} viewBox=${`0 0 ${size} ${size}`} aria-hidden="true">
      <defs><linearGradient id=${id} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="var(--accent)"/><stop offset="1" stop-color="var(--blue)"/></linearGradient></defs>
      <circle cx=${c} cy=${c} r=${r} fill="none" stroke="var(--track)" stroke-width=${stroke}/>
      ${v > 0 && html`<circle cx=${c} cy=${c} r=${r} fill="none" stroke=${`url(#${id})`} stroke-width=${stroke} stroke-linecap="round" stroke-dasharray=${`${circ * v} ${circ}`} transform=${`rotate(-90 ${c} ${c})`}/>`}
    </svg>
    <div class="ring-in">${children}</div>
  </div>`;
}

/** 270° gauge, 0..1. */
export function Gauge({ value, size = 220, stroke = 16, children, label }) {
  const r = (size - stroke) / 2, c = size / 2, circ = 2 * Math.PI * r, arc = circ * 0.75;
  const v = Math.max(0, Math.min(1, value || 0));
  const id = useId('g');
  return html`<div class="gauge" style=${{ width: size + 'px', height: size * 0.86 + 'px' }} role="img" aria-label=${label}>
    <svg width=${size} height=${size} viewBox=${`0 0 ${size} ${size}`} aria-hidden="true">
      <defs><linearGradient id=${id} x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="var(--accent)"/><stop offset="1" stop-color="var(--blue)"/></linearGradient></defs>
      <circle cx=${c} cy=${c} r=${r} fill="none" stroke="var(--track)" stroke-width=${stroke} stroke-linecap="round" stroke-dasharray=${`${arc} ${circ}`} transform=${`rotate(135 ${c} ${c})`}/>
      ${v > 0 && html`<circle class="gauge-v" cx=${c} cy=${c} r=${r} fill="none" stroke=${`url(#${id})`} stroke-width=${stroke} stroke-linecap="round" stroke-dasharray=${`${arc * v} ${circ}`} transform=${`rotate(135 ${c} ${c})`}/>`}
      ${[0.25, 0.5, 0.75].map(t => { const a = (135 + 270 * t) * Math.PI / 180; const r1 = r - stroke / 2 - 4, r2 = r - stroke / 2 - 9;
        return html`<line x1=${c + r1 * Math.cos(a)} y1=${c + r1 * Math.sin(a)} x2=${c + r2 * Math.cos(a)} y2=${c + r2 * Math.sin(a)} stroke="var(--ink3)" stroke-width="1.5" stroke-linecap="round"/>`; })}
    </svg>
    <div class="gauge-in">${children}</div>
  </div>`;
}

/* Monotone cubic path (no overshoot below zero). */
function smooth(pts) {
  if (pts.length < 2) return '';
  const n = pts.length, dx = [], m = [], t = [];
  for (let i = 0; i < n - 1; i++) { dx[i] = pts[i + 1][0] - pts[i][0]; m[i] = (pts[i + 1][1] - pts[i][1]) / dx[i]; }
  t[0] = m[0]; t[n - 1] = m[n - 2];
  for (let i = 1; i < n - 1; i++) t[i] = m[i - 1] * m[i] <= 0 ? 0 : (3 * (dx[i - 1] + dx[i])) / ((2 * dx[i] + dx[i - 1]) / m[i - 1] + (dx[i] + 2 * dx[i - 1]) / m[i]);
  let d = `M${pts[0][0]},${pts[0][1]}`;
  for (let i = 0; i < n - 1; i++) {
    const h = dx[i] / 3;
    d += ` C${pts[i][0] + h},${pts[i][1] + h * t[i]} ${pts[i + 1][0] - h},${pts[i + 1][1] - h * t[i + 1]} ${pts[i + 1][0]},${pts[i + 1][1]}`;
  }
  return d;
}

/** Smooth area chart. data: [{ v, label, tip }]. Labels show where `label` is set. */
export function AreaChart({ data, height = 120, target, targetLabel, fmt = v => v, label }) {
  const W = 320, H = height, top = 18, bottom = 6;
  const [hot, setHot] = useState(null);
  const ref = useRef(null);
  const id = useId('ac');
  const max = Math.max(target || 0, ...data.map(d => d.v), 0.0001) * 1.08;
  const x = i => (data.length === 1 ? W / 2 : (i / (data.length - 1)) * (W - 12) + 6);
  const y = v => top + (1 - v / max) * (H - top - bottom);
  const pts = data.map((d, i) => [x(i), y(d.v)]);
  const line = smooth(pts);
  const area = `${line} L${pts.at(-1)[0]},${H} L${pts[0][0]},${H} Z`;
  const pick = e => {
    const r = ref.current.getBoundingClientRect();
    const f = Math.max(0, Math.min(1, ((e.clientX - r.left) / r.width * W - 6) / (W - 12)));
    setHot(Math.round(f * (data.length - 1)));
  };
  const i = hot ?? data.length - 1;
  const d = data[i];
  return html`<div class="achart" role="img" aria-label=${label}>
    <div class="achart-plot" ref=${ref} onPointerDown=${pick} onPointerMove=${e => (e.pointerType === 'mouse' || e.buttons) && pick(e)} onPointerLeave=${e => e.pointerType === 'mouse' && setHot(null)}>
      <svg viewBox=${`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden="true">
        <defs><linearGradient id=${id} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--accent)" stop-opacity=".42"/><stop offset="1" stop-color="var(--accent)" stop-opacity="0"/></linearGradient></defs>
        ${[0.5, 1].map(f => html`<line x1="0" x2=${W} y1=${y(max / 1.08 * f)} y2=${y(max / 1.08 * f)} stroke="var(--grid)" stroke-width="1" vector-effect="non-scaling-stroke"/>`)}
        ${target ? html`<line x1="0" x2=${W} y1=${y(target)} y2=${y(target)} stroke="var(--ink3)" stroke-width="1.25" stroke-dasharray="4 4" vector-effect="non-scaling-stroke"/>` : ''}
        <path d=${area} fill=${`url(#${id})`}/>
        <path d=${line} fill="none" stroke="var(--accent)" stroke-width="2.25" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"/>
        <line x1=${pts[i][0]} x2=${pts[i][0]} y1=${top - 6} y2=${H} stroke="var(--ink3)" stroke-width="1" stroke-dasharray="2 3" vector-effect="non-scaling-stroke" opacity=${hot == null ? 0 : 1}/>
      </svg>
      <span class="achart-dot" style=${{ left: `${pts[i][0] / W * 100}%`, top: `${pts[i][1] / H * 100}%` }}/>
      <span class=${'achart-tip' + (pts[i][0] / W > 0.7 ? ' r' : pts[i][0] / W < 0.3 ? ' l' : '')} style=${{ left: `${pts[i][0] / W * 100}%` }}><b>${fmt(d.v)}</b> ${d.tip}</span>
      ${target && targetLabel ? html`<span class="achart-target" style=${{ top: `${y(target) / H * 100}%` }}>${targetLabel}</span>` : ''}
    </div>
    <div class="achart-x">${data.map((p, j) => html`<span style=${{ left: `${x(j) / W * 100}%` }}>${p.label || ''}</span>`)}</div>
  </div>`;
}

/** Vertical bars, one series. data: [{ v, label, tip, cur }]. */
export function BarChart({ data, height = 120, target, targetLabel, label }) {
  const [hot, setHot] = useState(null);
  const max = Math.max(target || 0, ...data.map(d => d.v), 1) * 1.2;
  const i = hot ?? data.length - 1;
  return html`<div class="bchart" role="img" aria-label=${label}>
    <div class="bchart-plot" style=${{ height: height + 'px' }}>
      ${target ? html`<span class="bchart-target" style=${{ bottom: `${target / max * 100}%` }}><em>${targetLabel || ''}</em></span>` : ''}
      ${data.map((d, j) => html`<button class=${'bchart-bar' + (j === i ? ' on' : '') + (d.cur ? ' cur' : '') + (target && d.v >= target ? ' hit' : '')}
        onClick=${() => setHot(j)} onMouseEnter=${() => setHot(j)} aria-label=${d.tip}>
        <i style=${{ height: `${Math.max(d.v ? 4 : 2, d.v / max * 100)}%` }}/></button>`)}
    </div>
    <div class="bchart-x">${data.map(d => html`<span>${d.label || ''}</span>`)}</div>
    <div class="bchart-tip">${data[i].tip}</div>
  </div>`;
}
