/* Settings: profile, rank, target, class schedule, calendar, theme, and your data. */
import { html, useState, useEffect, useRef } from './h.js';
import { getState, commit, openSheet, closeSheet, replaceAll, store, applyTheme, toast } from './app-state.js';
import { SheetBody, CloseX, Chip, Seg, Stepper, Belt } from './kit.js';
import { setProfile, setRank, setGoal, setSchedule, setSettings } from '../core/ops.js';
import { ics, scheduleOf } from '../core/schedule.js';
import { readBackup, summarise, exportName, RESTORE_COPY, DataError } from '../core/store.js';
import { DAY_SHORT, fmtShort, todayISO } from '../core/dates.js';

export function openSettings(section) { openSheet(Settings, { section }, { full: true }); }

const BELTS = [['white', 'White'], ['blue', 'Blue'], ['purple', 'Purple'], ['brown', 'Brown'], ['black', 'Black']];

function download(name, text, type) {
  const blob = new Blob([text], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export function Settings({ section }) {
  const s = getState();
  const ref = useRef();
  useEffect(() => { if (section) ref.current?.querySelector(`#set-${section}`)?.scrollIntoView({ block: 'start' }); }, []);
  return html`<div class="sheet-body" ref=${ref}>
    <${CloseX}/>
    <div class="lbl hot">Settings</div>
    <h2 class="disp">You</h2>
    <${Profile} s=${s}/>
    <${Rank} s=${s}/>
    <${Target} s=${s}/>
    <${Schedule} s=${s}/>
    <${Theme} s=${s}/>
    <${Data} s=${s}/>
    <p class="tiny faint" style="margin:26px 0 8px">Mat Log 3.0 · everything stays on this device. Nothing is uploaded.</p>
  </div>`;
}

function Profile({ s }) {
  const [name, setName] = useState(s.profile?.name || '');
  const [gym, setGym] = useState(s.profile?.gym || '');
  const save = () => { if (name !== (s.profile?.name || '') || gym !== (s.profile?.gym || '')) commit(setProfile(getState(), { name: name.trim(), gym: gym.trim() }), 'Saved'); };
  return html`<div class="grid2">
    <label class="field"><div class="lbl">Name</div><input type="text" value=${name} onInput=${e => setName(e.target.value)} onBlur=${save}/></label>
    <label class="field"><div class="lbl">Gym</div><input type="text" value=${gym} onInput=${e => setGym(e.target.value)} onBlur=${save}/></label>
  </div>`;
}

function Rank({ s }) {
  const [belt, setBelt] = useState(s.belt);
  const [stripes, setStripes] = useState(s.stripes);
  const changed = belt !== s.belt || stripes !== s.stripes;
  return html`<div class="field" id="set-rank"><div class="lbl">Rank</div>
    <div class="chips">${BELTS.map(([v, l]) => html`<${Chip} on=${belt === v} onClick=${() => { setBelt(v); if (v !== s.belt) setStripes(0); }}><${Belt} belt=${v}/> ${l}</${Chip}>`)}</div>
    <div class="row" style="margin-top:10px;gap:12px"><span class="lbl">Stripes</span><${Stepper} value=${stripes} min=${0} max=${4} onChange=${setStripes} label="Stripes"/></div>
    ${changed && html`<button class="btn sm" style="margin-top:10px" onClick=${() => commit(setRank(getState(), belt, stripes), belt !== s.belt ? `Promoted to ${belt} belt. Congratulations.` : 'Stripe recorded')}>Record promotion</button>`}
    ${(s.promotions || []).length ? html`<p class="tiny faint" style="margin-top:8px">${s.promotions.slice(-3).map(p => `${p.belt}${p.stripes ? ' ' + p.stripes + ' stripe' + (p.stripes > 1 ? 's' : '') : ''} · ${fmtShort(p.date)}`).join(' / ')}</p>` : ''}
  </div>`;
}

function Target({ s }) {
  return html`<div class="field" id="set-target"><div class="lbl">Weekly target</div>
    <div class="row" style="gap:12px"><${Stepper} value=${s.goals?.perWeek || 0} min=${0} max=${7} onChange=${v => commit(setGoal(getState(), v))} label="Sessions per week"/>
      <span class="small muted">${s.goals?.perWeek ? 'sessions a week' : 'no target'}</span></div>
  </div>`;
}

function Schedule({ s }) {
  const slots = scheduleOf(s);
  const [day, setDay] = useState(1);
  const [time, setTime] = useState('18:00');
  const [mins, setMins] = useState(75);
  const add = () => commit(setSchedule(getState(), [...slots, { id: 'sl_' + Date.now(), day, time, minutes: mins, type: 'class' }]), 'Class added');
  const remove = id => commit(setSchedule(getState(), slots.filter(x => x.id !== id)), 'Removed');
  const exportCal = () => download('matlog-classes.ics', ics(getState()), 'text/calendar');
  return html`<div class="field" id="set-schedule"><div class="lbl">Class times</div>
    <p class="small muted" style="margin-bottom:8px">Drives your next-session brief, planned days and the after-class debrief prompt.</p>
    ${slots.map(x => html`<div class="kv"><span><b>${DAY_SHORT[x.day]}</b> ${x.time} · ${x.minutes} min</span><button class="textbtn" onClick=${() => remove(x.id)}>Remove</button></div>`)}
    <div class="chips" style="margin-top:10px">${DAY_SHORT.map((d, i) => html`<${Chip} on=${day === i} onClick=${() => setDay(i)}>${d}</${Chip}>`)}</div>
    <div class="grid2" style="margin-top:8px"><input type="time" value=${time} onInput=${e => setTime(e.target.value)} aria-label="Start time"/>
      <select value=${mins} onChange=${e => setMins(Number(e.target.value))} aria-label="Length">${[60, 75, 90, 120].map(m => html`<option value=${m}>${m} min</option>`)}</select></div>
    <button class="btn sm block" style="margin-top:8px" onClick=${add}>Add class</button>
    ${slots.length ? html`<button class="btn sm ghost block" style="margin-top:8px" onClick=${exportCal}>Add to calendar (.ics)</button>
      <p class="tiny faint" style="margin-top:6px">Includes a reminder 45 min before class and a debrief nudge after.</p>` : ''}
  </div>`;
}

function Theme({ s }) {
  const value = s.settings?.theme || 'auto';
  const set = v => { commit(setSettings(getState(), { theme: v })); applyTheme(v); };
  return html`<div class="field" id="set-theme"><div class="lbl">Look</div>
    <${Seg} value=${value} onChange=${set} options=${[['auto', 'Match phone'], ['dark', 'Night'], ['light', 'Day']]}/></div>`;
}

/* ---------- your data ---------- */
function Data({ s }) {
  const sum = summarise(s);
  const [copies, setCopies] = useState(null);
  const backup = async () => {
    const text = JSON.stringify(s, null, 2);
    const name = exportName();
    try {
      const file = new File([text], name, { type: 'application/json' });
      if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file], title: 'Mat Log backup' }); return; }
    } catch (e) { if (e?.name === 'AbortError') return; }
    download(name, text, 'application/json');
  };
  const pick = () => {
    const input = document.createElement('input');
    input.type = 'file'; input.accept = '.json,application/json';
    input.onchange = async () => {
      const f = input.files?.[0]; if (!f) return;
      try { const preview = readBackup(await f.text()); openSheet(RestorePreview, { preview, source: f.name }); }
      catch (e) { toast(e instanceof DataError ? e.message : 'That file could not be read.'); }
    };
    input.click();
  };
  return html`<div class="field" id="set-data"><div class="lbl">Your data</div>
    <div class="card">
      <div class="kv"><span>Sessions</span><span>${sum.sessions}</span></div>
      <div class="kv"><span>Taps logged</span><span>${sum.taps}</span></div>
      <div class="kv"><span>Moves rated</span><span>${sum.rated}</span></div>
      <div class="kv" style="border:0"><span>First session</span><span>${sum.first ? fmtShort(sum.first) + ' ' + sum.first.slice(0, 4) : '–'}</span></div>
    </div>
    <div class="grid2" style="margin-top:10px"><button class="btn sm" onClick=${backup}>Back up</button><button class="btn sm ghost" onClick=${pick}>Restore</button></div>
    <p class="tiny faint" style="margin-top:8px">Saved on this phone, under the same key as every earlier Mat Log. Before this version first saved anything, it kept an exact copy of your previous save. Keep a backup in Files or iCloud too.</p>
    <button class="textbtn" style="margin-top:6px" onClick=${() => setCopies(store.recoveryCopies())}>Recovery copies</button>
    ${copies && html`<div>${copies.length ? copies.map(c => html`<button class="list-row" onClick=${() => { try { openSheet(RestorePreview, { preview: readBackup(store.readCopy(c.key)), source: c.key }); } catch (e) { toast(e.message); } }}>
        <div class="main"><div class="t">${c.key.replace('matlog_v1_', '')}</div><div class="s">${c.sessions ?? '?'} sessions · schema ${c.schema ?? '?'} · ${Math.round(c.bytes / 1024)} KB</div></div><span class="pill">Preview</span></button>`)
      : html`<p class="small muted">No recovery copies on this device.</p>`}</div>`}
  </div>`;
}

function RestorePreview({ preview, source }) {
  const s = getState();
  const now = summarise(s);
  const p = preview.summary;
  const confirmRestore = () => {
    try { replaceAll(preview.data, RESTORE_COPY); closeSheet(); toast(`Restored ${p.sessions} sessions. Your previous save was kept as a recovery copy.`); }
    catch (e) { toast(e.message); }
  };
  return html`<${SheetBody}>
    <${CloseX}/>
    <div class="lbl hot">Restore</div>
    <h2 class="disp">Check first</h2>
    <p class="sub">${source}${preview.version < 5 ? ` · older format (v${preview.version}), will be upgraded` : ''}</p>
    <div class="grid2" style="margin-top:14px">
      <div class="card"><div class="lbl">On this phone</div><div class="num" style="font-size:38px;margin-top:6px">${now.sessions}</div><div class="small muted">sessions · last ${now.last ? fmtShort(now.last) : '–'}</div></div>
      <div class="card"><div class="lbl hot">Backup</div><div class="num" style="font-size:38px;margin-top:6px">${p.sessions}</div><div class="small muted">sessions · last ${p.last ? fmtShort(p.last) : '–'}</div></div>
    </div>
    ${p.sessions < now.sessions && html`<p class="caution" style="margin-top:12px">The backup has fewer sessions than this phone. Restoring replaces everything here. Your current save is kept as a recovery copy.</p>`}
    <button class="btn block" style="margin-top:18px" onClick=${confirmRestore}>Replace with backup</button>
    <button class="btn ghost block" style="margin-top:10px" onClick=${() => closeSheet()}>Cancel</button>
  </${SheetBody}>`;
}

export const _settings = { todayISO };
