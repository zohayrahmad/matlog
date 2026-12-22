/* =========================================================
   Debrief: log a session in three taps, or by voice.
   Flow mode for new sessions (one question per screen, big
   targets in the thumb zone). Edit mode stacks every panel.
   ========================================================= */
import { html, useState, useEffect, useRef } from './h.js';
import { Icon } from './h.js';
import { getState, commit, closeSheet, openSheet, store, view, haptic, toast } from './app-state.js';
import { SheetBody, SheetFoot, Stepper, Chip, plural } from './kit.js';
import { emptyDraft, draftFrom, saveSession, deleteSession, restoreSession } from '../core/ops.js';
import { parseSessionText } from '../core/parse.js';
import { TAGGABLE, AREA, POSITION, BODY } from '../core/areas.js';
import { COMMON_SUBS, SESSION_TYPES } from '../core/catalogue.js';
import { FEELS, LEVELS, RESULTS, counted, weekCount, weekStreak, subLabel } from '../core/stats.js';
import { slotFor } from '../core/schedule.js';
import { todayISO, addDays, fmtDay, weekStart } from '../core/dates.js';
import { Week } from './today.js';

const TYPES = [...SESSION_TYPES.filter(t => ['class', 'open', 'comp', 'positional', 'wrestling'].includes(t.id)), { id: 'private', label: 'Private' }];

export function openDebrief({ id = null, slot = null, date = null } = {}) {
  openSheet(Debrief, { id, slot, date }, { full: true });
}

/** Usual length and round count from the last five sessions of this type. */
function usual(state, type) {
  const list = counted(state).filter(s => s.type === type).slice(0, 5);
  const mins = list.map(s => s.minutes).filter(n => n > 0).sort((a, b) => a - b);
  const rounds = list.map(s => s.spars).filter(n => Number.isFinite(n) && n > 0);
  const mode = rounds.sort((a, b) => rounds.filter(x => x === b).length - rounds.filter(x => x === a).length)[0];
  return { minutes: mins.length >= 2 ? mins[Math.floor(mins.length / 2)] : null, spars: rounds.length >= 2 ? mode : null };
}

function initialDraft(state, { id, slot, date }, { fresh = false } = {}) {
  if (id) return draftFrom(state, id);
  const saved = fresh ? null : store.draft.get();
  if (saved && !saved.id && saved.date >= addDays(todayISO(), -2)) return { ...saved, _restored: true };
  const d = emptyDraft(state, { date: date || todayISO(), slot: slot || slotFor(state, date || todayISO()) });
  const u = usual(state, d.type);
  d.minutes ??= u.minutes;
  d.spars ??= u.spars;
  const camp = view.camp();
  if (camp) d.camp = { id: camp.id, drill: null, outcome: null };
  return d;
}

export function Debrief(props) {
  const state = getState();
  const [d, setD] = useState(() => initialDraft(state, props));
  const editing = !!props.id;
  const camp = d.camp ? (state.camps || []).find(c => c.id === d.camp.id) : null;
  const steps = ['feel', 'rounds', 'what', ...(camp ? ['camp'] : []), 'notes'];
  const [step, setStep] = useState(0);
  const [saved, setSaved] = useState(null);
  const body = useRef();
  const set = patch => setD(prev => ({ ...prev, ...(typeof patch === 'function' ? patch(prev) : patch) }));

  // Recoverable draft for new sessions (outside backups, this device only).
  useEffect(() => { if (!editing && !saved) store.draft.set({ ...d, _restored: undefined }); }, [d]);
  useEffect(() => { body.current?.scrollTo?.(0, 0); }, [step]);

  if (saved) return html`<${Done} id=${saved} />`;

  const save = () => {
    const { next, id } = saveSession(state, d);
    if (!commit(next)) return;
    store.draft.clear();
    haptic();
    if (editing) { closeSheet(); toast('Session updated'); } else setSaved(id);
  };
  const remove = () => {
    const { next, removed } = deleteSession(state, d.id);
    if (!commit(next)) return;
    closeSheet();
    toast('Session deleted', { label: 'Undo', fn: () => commit(restoreSession(getState(), removed), 'Restored') });
  };
  const discard = () => { store.draft.clear(); closeSheet(); };

  const panels = {
    feel: html`<${FeelPanel} d=${d} set=${set} onPick=${() => { haptic(); setStep(1); }} editing=${editing}/>`,
    rounds: html`<${RoundsPanel} d=${d} set=${set}/>`,
    what: html`<${WhatPanel} d=${d} set=${set}/>`,
    camp: camp && html`<${CampPanel} d=${d} set=${set} camp=${camp}/>`,
    notes: html`<${NotesPanel} d=${d} set=${set}/>`,
  };

  if (editing) {
    return html`<div class="sheet-body" ref=${body}>
        <div class="lbl hot" style="margin-top:4px">Edit session</div>
        <h2 class="disp">${fmtDay(d.date)}</h2>
        ${steps.map(k => html`<div style="margin-top:8px">${panels[k]}</div><hr class="rule"/>`)}
        <button class="textbtn" style="color:var(--hot)" onClick=${remove}>Delete this session</button>
      </div>
      <${SheetFoot}><button class="textbtn" onClick=${() => closeSheet()}>Cancel</button><button class="btn" onClick=${save}>Save</button></${SheetFoot}>`;
  }

  const last = step === steps.length - 1;
  return html`<div class="sheet-body" ref=${body}>
      <div class="steps" role="tablist" aria-label="Debrief steps">${steps.map((k, i) =>
        html`<button role="tab" aria-label=${k} aria-selected=${i === step} class=${i === step ? 'on' : i < step ? 'done' : ''} onClick=${() => setStep(i)}><i/></button>`)}</div>
      ${d._restored && step === 0 && html`<div class="row between tiny faint" style="margin-top:6px"><span>Draft from ${fmtDay(d.date)} restored.</span><button class="textbtn" onClick=${() => { store.draft.clear(); setD(initialDraft(state, props, { fresh: true })); }}>Start fresh</button></div>`}
      ${panels[steps[step]]}
    </div>
    <${SheetFoot}>
      ${step > 0 ? html`<button class="textbtn" onClick=${() => setStep(step - 1)}>Back</button>` : html`<button class="textbtn" onClick=${discard}>Close</button>`}
      ${!last && html`<button class="btn ghost" onClick=${() => setStep(step + 1)}>Next</button>`}
      <button class="btn" onClick=${save}>Save</button>
    </${SheetFoot}>`;
}

/* ---------- step 1: how did it go (and the summary line) ---------- */
function FeelPanel({ d, set, onPick, editing }) {
  const [open, setOpen] = useState(null);
  const [voice, setVoice] = useState(false);
  const yday = addDays(todayISO(), -1);
  const typeLabel = TYPES.find(t => t.id === d.type)?.label || 'Class';
  return html`
    <h2 class="q">${editing ? 'How it went' : 'How did it go?'}</h2>
    <div class="summary-line">
      <${Chip} onClick=${() => setOpen(open === 'date' ? null : 'date')} on=${open === 'date'}>${d.date === todayISO() ? 'Today' : d.date === yday ? 'Yesterday' : fmtDay(d.date)}</${Chip}>
      <${Chip} onClick=${() => setOpen(open === 'type' ? null : 'type')} on=${open === 'type'}>${typeLabel}</${Chip}>
      <${Chip} onClick=${() => setOpen(open === 'len' ? null : 'len')} on=${open === 'len'}>${d.minutes ? d.minutes + ' min' : 'Length?'}</${Chip}>
      <${Chip} onClick=${() => setOpen(open === 'len' ? null : 'len')} on=${open === 'len'}>${d.spars == null ? 'Rounds?' : d.spars === 0 ? 'No rolls' : plural(d.spars, 'round')}</${Chip}>
    </div>
    ${open === 'date' && html`<div class="field"><div class="chips">
      <${Chip} on=${d.date === todayISO()} onClick=${() => set({ date: todayISO() })}>Today</${Chip}>
      <${Chip} on=${d.date === yday} onClick=${() => set({ date: yday })}>Yesterday</${Chip}>
      <input type="date" value=${d.date} max=${todayISO()} onInput=${e => e.target.value && set({ date: e.target.value })} style="width:auto;flex:1;min-height:40px;padding:6px 10px"/>
    </div></div>`}
    ${open === 'type' && html`<div class="field"><div class="chips">${TYPES.map(t => html`<${Chip} on=${d.type === t.id} onClick=${() => { set({ type: t.id }); setOpen(null); }}>${t.label}</${Chip}>`)}</div></div>`}
    ${open === 'len' && html`<${LengthEditor} d=${d} set=${set}/>`}

    <div class="tiles" style="margin-top:18px">${FEELS.map(f => html`<button class=${'tile' + (d.rollFeel === f.id ? ' on' : '')} onClick=${() => { set({ rollFeel: d.rollFeel === f.id && editing ? null : f.id }); if (!editing) onPick(); }} aria-pressed=${d.rollFeel === f.id}>
      <span class="disp">${f.label}</span><span class="h">${f.hint}</span></button>`)}</div>
    <button class="btn ghost block" style="margin-top:12px" onClick=${() => setVoice(!voice)}>${Icon.mic()} ${voice ? 'Hide' : editing ? 'Add by voice' : 'Say it instead'}</button>
    ${voice && html`<${Voice} d=${d} set=${set} onFilled=${() => !editing && onPick()}/>`}
  `;
}

function LengthEditor({ d, set }) {
  return html`<div class="field">
    <div class="lbl">Class length</div>
    <div class="chips">${[45, 60, 75, 90, 120].map(m => html`<${Chip} on=${d.minutes === m} onClick=${() => set({ minutes: d.minutes === m ? null : m })}>${m}</${Chip}>`)}
      <input type="number" inputmode="numeric" placeholder="min" value=${[45, 60, 75, 90, 120].includes(d.minutes) ? '' : d.minutes ?? ''} onInput=${e => set({ minutes: Number(e.target.value) || null })} style="width:84px;min-height:40px;padding:6px 10px"/></div>
    <div class="lbl" style="margin-top:14px">Live rounds</div>
    <div class="row" style="margin-top:8px;gap:10px"><${Stepper} value=${d.spars} onChange=${v => set({ spars: v })} label="Rounds"/>
      <button class="textbtn" onClick=${() => set({ spars: 0 })}>No rolls</button></div>
    <div class="lbl" style="margin-top:14px">Round length</div>
    <div class="chips" style="margin-top:8px">${[3, 4, 5, 6, 8].map(m => html`<${Chip} on=${d.roundMinutes === m} onClick=${() => set({ roundMinutes: d.roundMinutes === m ? null : m, timingTouched: true })}>${m} min</${Chip}>`)}</div>
  </div>`;
}

/* ---------- voice ---------- */
const Rec = typeof window !== 'undefined' && (window.SpeechRecognition || window.webkitSpeechRecognition);
function Voice({ d, set, onFilled }) {
  const [text, setText] = useState('');
  const [rec, setRec] = useState(false);
  const [found, setFound] = useState(null);
  const r = useRef(null);
  const start = () => {
    if (!Rec) return;
    const x = new Rec();
    x.lang = navigator.language || 'en-GB'; x.continuous = true; x.interimResults = true;
    const base = text ? text.trim() + ' ' : '';
    x.onresult = e => { let t = ''; for (let i = 0; i < e.results.length; i++) t += e.results[i][0].transcript; setText(base + t); };
    x.onend = () => setRec(false);
    x.onerror = () => setRec(false);
    r.current = x; x.start(); setRec(true);
  };
  const stop = () => { r.current?.stop(); setRec(false); };
  const fill = () => {
    const { patch, found: f } = parseSessionText(text);
    set(prev => {
      const n = { ...prev };
      for (const k of ['minutes', 'spars', 'type', 'rollFeel', 'mood', 'injury']) if (patch[k] != null) n[k] = patch[k];
      if (patch.roundMinutes) { n.roundMinutes = patch.roundMinutes; n.timingTouched = true; }
      if (patch.covered && !n.covered) n.covered = patch.covered;
      n.workOn = [...new Set([...n.workOn, ...(patch.workOn || [])])];
      n.worked = [...new Set([...n.worked, ...(patch.worked || [])])];
      n.moves = [...new Set([...n.moves, ...(patch.moves || [])])];
      for (const [k, v] of Object.entries(patch.tapsIn || {})) n.tapsIn = { ...n.tapsIn, [k]: Math.max(n.tapsIn[k] || 0, v) };
      for (const [k, v] of Object.entries(patch.tapsOut || {})) n.tapsOut = { ...n.tapsOut, [k]: Math.max(n.tapsOut[k] || 0, v) };
      if (patch.rolls) { n.rolls = { ...n.rolls }; for (const [l, rr] of Object.entries(patch.rolls)) n.rolls[l] = { ...(n.rolls[l] || {}), ...rr }; }
      if (!n.notes.includes(text.trim())) n.notes = [n.notes, text.trim()].filter(Boolean).join('\n');
      return n;
    });
    setFound(f);
    haptic();
    if (f.length && onFilled) setTimeout(onFilled, 650);
  };
  return html`<div class=${'voice' + (rec ? ' on' : '')}>
    <div class="row">
      ${Rec ? html`<button class=${'mic' + (rec ? ' rec' : '')} onClick=${rec ? stop : start} aria-label=${rec ? 'Stop listening' : 'Start listening'}>${Icon.mic()}</button>` : ''}
      <div class="small muted">${Rec ? (rec ? 'Listening… talk it through.' : 'Tap and talk: length, rounds, who you rolled with, taps, what worked, what didn\'t, anything that hurts.') : 'Type it, or tap the mic on your keyboard to dictate. Length, rounds, taps, what worked, what didn\'t.'}</div>
    </div>
    <textarea style="margin-top:12px" value=${text} onInput=${e => setText(e.target.value)} placeholder="75 minute class, 4 rounds of 5. Got caught by two ankle locks, hit a triangle. Guard retention was good, standup was poor. Lost to a purple belt, beat a newer guy. Knee a bit sore."/>
    <button class="btn sm block" style="margin-top:10px" disabled=${!text.trim()} onClick=${fill}>Fill it in</button>
    ${found && html`<div class="filled">${found.length ? '✓ ' + found.join(' · ') : 'Nothing recognised yet. Mention length, rounds, taps or what you struggled with.'}</div>`}
  </div>`;
}

/* ---------- step 2: rounds and who with ---------- */
function RoundsPanel({ d, set }) {
  const total = Object.values(d.rolls).reduce((a, r) => a + (r.win || 0) + (r.even || 0) + (r.loss || 0), 0);
  const bump = (lvl, res, by) => {
    haptic();
    set(prev => {
      const rolls = { ...prev.rolls, [lvl]: { ...(prev.rolls[lvl] || {}) } };
      rolls[lvl][res] = Math.max(0, (rolls[lvl][res] || 0) + by);
      const t = Object.values(rolls).reduce((a, r) => a + (r.win || 0) + (r.even || 0) + (r.loss || 0), 0);
      return { rolls, spars: Math.max(prev.spars || 0, t) };
    });
  };
  return html`
    <h2 class="q">Rounds</h2>
    <p class="q-sub">How many live rounds? Then, if you remember, tap each one by who it was with.</p>
    <div class="row" style="margin-top:16px;gap:12px"><${Stepper} value=${d.spars} onChange=${v => set({ spars: v })} label="Live rounds"/>
      <button class="textbtn" onClick=${() => set({ spars: 0, rolls: {} })}>No rolls</button></div>
    <div class="lbl" style="margin-top:22px">Who with · optional ${total ? `· ${total} logged` : ''}</div>
    <div class="rgrid" style="margin-top:10px">
      <span/>${RESULTS.map(r => html`<span class="h">${r.label}</span>`)}
      ${LEVELS.map(l => html`<span class="l">${l.label}</span>${RESULTS.map(r => {
        const n = d.rolls[l.id]?.[r.id] || 0;
        return html`<button class=${'rcell' + (n ? ' on ' + r.id : '')} onClick=${() => bump(l.id, r.id, 1)} aria-label=${`${l.long}: ${r.label}, ${n}`}>${n || '+'}
          ${n ? html`<span class="minus" role="button" aria-label="One fewer" onClick=${e => { e.stopPropagation(); bump(l.id, r.id, -1); }}>−</span>` : ''}</button>`;
      })}`)}
    </div>
    <p class="tiny faint" style="margin-top:10px">Higher means more experienced than you. Holding them even is a win at white belt.</p>
  `;
}

/* ---------- step 3: what happened ---------- */
function usedTags(state) {
  const m = new Map();
  for (const s of counted(state).slice(0, 12)) for (const t of [...(s.workOn || []), ...(s.worked || [])]) m.set(t, (m.get(t) || 0) + 1);
  return TAGGABLE.slice().sort((a, b) => (m.get(b.id) || 0) - (m.get(a.id) || 0));
}
function WhatPanel({ d, set }) {
  const state = getState();
  const tags = usedTags(state);
  const toggle = (key, id) => set(prev => ({ [key]: prev[key].includes(id) ? prev[key].filter(x => x !== id) : [...prev[key], id] }));
  const tap = (dir, id, by = 1) => set(prev => {
    const key = dir === 'in' ? 'tapsIn' : 'tapsOut';
    const map = { ...prev[key], [id]: Math.max(0, (prev[key][id] || 0) + by) };
    if (!map[id]) delete map[id];
    return { [key]: map };
  });
  const subs = COMMON_SUBS;
  return html`
    <h2 class="q">What happened?</h2>
    <div class="lbl good" style="margin-top:16px">Went well</div>
    <div class="chips" style="margin-top:8px">${tags.map(t => html`<${Chip} kind="volt" on=${d.worked.includes(t.id)} onClick=${() => toggle('worked', t.id)}>${t.label}</${Chip}>`)}</div>
    <div class="lbl hot" style="margin-top:18px">Held you back</div>
    <div class="chips" style="margin-top:8px">${tags.map(t => html`<${Chip} kind="hot" on=${d.workOn.includes(t.id)} onClick=${() => toggle('workOn', t.id)}>${t.label}</${Chip}>`)}</div>
    <div class="lbl" style="margin-top:22px">Caught you · tap again for more</div>
    <div class="chips" style="margin-top:8px">${subs.map(c => html`<${Chip} kind="hot" on=${d.tapsIn[c.id]} onClick=${() => tap('in', c.id)}>${c.label}${d.tapsIn[c.id] ? html` <span class="n">${d.tapsIn[c.id]}</span>` : ''}</${Chip}>`)}</div>
    <div class="lbl" style="margin-top:18px">You caught</div>
    <div class="chips" style="margin-top:8px">${subs.map(c => html`<${Chip} kind="volt" on=${d.tapsOut[c.id]} onClick=${() => tap('out', c.id)}>${c.label}${d.tapsOut[c.id] ? html` <span class="n">${d.tapsOut[c.id]}</span>` : ''}</${Chip}>`)}</div>
    ${(Object.keys(d.tapsIn).length || Object.keys(d.tapsOut).length) ? html`<button class="textbtn" style="margin-top:8px" onClick=${() => set({ tapsIn: {}, tapsOut: {} })}>Clear taps</button>` : ''}
  `;
}

/* ---------- step 4: camp check ---------- */
function CampPanel({ d, set, camp }) {
  const a = AREA[camp.area];
  const pos = a.position ? POSITION[a.position] : null;
  const reps = d.positional.filter(p => p.pos === a.position);
  const c = d.camp || { id: camp.id, drill: null, outcome: null };
  const setC = patch => set({ camp: { ...c, ...patch } });
  const addRep = result => { haptic(); set(prev => ({ positional: [...prev.positional, { pos: a.position, result }] })); };
  const undoRep = () => set(prev => { const i = prev.positional.map(p => p.pos).lastIndexOf(a.position); const p = prev.positional.slice(); if (i >= 0) p.splice(i, 1); return { positional: p }; });
  return html`
    <div class="lbl hot" style="margin-top:6px">Camp check</div>
    <h2 class="q">${camp.title}</h2>
    <div class="lbl" style="margin-top:18px">Did the camp drill? · ${camp.drill.name}</div>
    <div class="grid2" style="margin-top:8px">
      <button class=${'tile' + (c.drill ? ' on' : '')} style="min-height:64px" onClick=${() => setC({ drill: true })}><span class="disp" style="font-size:26px">Yes</span></button>
      <button class=${'tile' + (c.drill === false ? ' on' : '')} style="min-height:64px" onClick=${() => setC({ drill: false })}><span class="disp" style="font-size:26px">Not today</span></button>
    </div>
    <div class="lbl" style="margin-top:18px">In live rounds</div>
    <div class="grid3" style="margin-top:8px">${[['none', 'Didn\'t come up'], ['tried', 'Tried it'], ['worked', 'It worked']].map(([v, l]) =>
      html`<button class=${'tile' + (c.outcome === v ? ' on' : '')} style="min-height:72px" onClick=${() => setC({ outcome: v })}><span class="disp" style="font-size:21px">${l}</span></button>`)}</div>
    ${pos && html`<div class="lbl" style="margin-top:18px">Positional rounds from ${pos.label.toLowerCase()}</div>
      <div class="grid3" style="margin-top:8px">
        <button class="btn volt" onClick=${() => addRep('win')}>${pos.win.split('/')[0]}</button>
        <button class="btn ghost" onClick=${() => addRep('even')}>Stalled</button>
        <button class="btn" onClick=${() => addRep('loss')}>Lost it</button>
      </div>
      <div class="row between" style="margin-top:10px"><span class="small muted">${reps.length ? `${reps.filter(r => r.result === 'win').length} ${pos.win.toLowerCase()} of ${reps.length}` : 'Tap once per positional round'}</span>
        ${reps.length ? html`<button class="textbtn" onClick=${undoRep}>Undo</button>` : ''}</div>`}
  `;
}

/* ---------- step 5: notes & body ---------- */
function NotesPanel({ d, set }) {
  const parts = BODY.filter(p => p !== 'Arm');
  const has = p => new RegExp(p.replace(/s$/, ''), 'i').test(d.injury);
  const toggle = p => set(prev => ({ injury: has(p) ? prev.injury.replace(new RegExp(`(left |right )?${p.replace(/s$/, '')}s?`, 'i'), '').replace(/\s+/g, ' ').trim() : (prev.injury ? prev.injury + ', ' : '') + p }));
  return html`
    <h2 class="q">Anything else?</h2>
    <label class="field"><div class="lbl">What was taught</div>
      <input type="text" value=${d.covered} onInput=${e => set({ covered: e.target.value })} placeholder="e.g. Turtle attacks and the truck"/></label>
    <label class="field"><div class="lbl">Notes</div>
      <textarea value=${d.notes} onInput=${e => set({ notes: e.target.value })} placeholder="One detail worth remembering"/></label>
    <div class="field"><div class="lbl">Anything hurt?</div>
      <div class="chips">${parts.map(p => html`<${Chip} kind="hot" on=${has(p)} onClick=${() => toggle(p)}>${p}</${Chip}>`)}</div>
      <input type="text" style="margin-top:8px" value=${d.injury} onInput=${e => set({ injury: e.target.value })} placeholder="e.g. Left knee, sore after ashi"/></div>
  `;
}

/* ---------- after saving ---------- */
function Done({ id }) {
  const s = getState();
  const sessions = counted(s);
  const target = s.goals?.perWeek || 0;
  const week = weekCount(sessions, weekStart(todayISO()));
  const streak = weekStreak(sessions, target || 1);
  const cp = view.campProgress();
  const top = view.analysis().priorities[0];
  const session = s.sessions.find(x => x.id === id);
  return html`<div class="sheet-body">
      <div class="done-hero"><div class="lbl hot">Session ${sessions.length}</div><h2 class="disp">Logged<em>.</em></h2></div>
      <div class="stats">
        <div><div class="num">${week}<span>${target ? '/' + target : ''}</span></div><div class="lbl">This week</div></div>
        <div><div class="num">${streak}</div><div class="lbl">Week streak</div></div>
        <div><div class="num">${session?.spars ?? '–'}</div><div class="lbl">Rounds</div></div>
      </div>
      <div style="margin-top:16px"><${Week}/></div>
      ${cp && html`<div class="card" style="margin-top:16px"><div class="lbl hot">${cp.camp.title} · day ${cp.day}/${cp.days}</div>
        ${cp.objectives.slice(0, 3).map(o => html`<div class="kv"><span>${o.label}</span><span>${o.show}</span></div>`)}</div>`}
      ${top && html`<div class="card" style="margin-top:12px"><div class="lbl">Coach</div><p style="margin-top:6px">${top.headline}</p></div>`}
    </div>
    <${SheetFoot}><button class="btn block" onClick=${() => closeSheet()}>Done</button></${SheetFoot}>`;
}

export const _debrief = { usual, subLabel };
