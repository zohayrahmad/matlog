/* Game: your jiu-jitsu as a map (coloured by evidence), the move library and study. */
import { html, useState, useEffect } from './h.js';
import { Icon } from './h.js';
import { getState, view, commit, openSheet, closeSheet, go, haptic } from './app-state.js';
import { Seg, Lv, SheetBody, SheetFoot, CloseX, Chip, Back, plural } from './kit.js';
import { AREAS, AREA } from '../core/areas.js';
import { CURRICULUM, CATEGORIES, CATEGORY_SHORT, STATE_LABELS, STATE_HINTS, TECH } from '../core/catalogue.js';
import { rate, undoRate, setMoveNotes, logStudy, updateStudy, startCamp } from '../core/ops.js';
import { newCamp } from '../core/camps.js';
import { fmtShort, todayISO } from '../core/dates.js';
import { coreCoverage } from '../core/readiness.js';
import { Ring } from './charts.js';

const NODES = [
  { id: 'standing', label: 'Standing', areas: ['standup'], full: true, lane: 'Start' },
  { id: 'guard', label: 'Guard', areas: ['guard-retention', 'open-guard', 'closed-guard', 'half-guard', 'sweeps'], lane: 'Bottom' },
  { id: 'passing', label: 'Passing', areas: ['passing'], lane: 'Top' },
  { id: 'escapes', label: 'Escapes', areas: ['mount-bottom', 'side-bottom', 'back-defence'], lane: 'Bottom' },
  { id: 'control', label: 'Control', areas: ['top-control'], lane: 'Top' },
  { id: 'defence', label: 'Sub defence', areas: ['choke-defence', 'arm-defence'], lane: 'Bottom' },
  { id: 'finish', label: 'Finishing', areas: ['finishing'], lane: 'Top' },
  { id: 'legs', label: 'Legs', areas: ['leg-locks'], full: true, lane: 'Both' },
  { id: 'engine', label: 'Engine', areas: ['cardio', 'composure'], full: true, lane: 'Always' },
];

/** Leak / shaky / working per area, from the coach. */
export function areaStatus() {
  const a = view.analysis();
  const out = {};
  for (const p of a.ranked) if (p.confidence !== 'early') out[p.id] = { status: p.confidence === 'strong' ? 'leak' : 'shaky', line: p.headline };
  for (const st of a.strengths) {
    const id = st.id === 'finish' || st.id === 'landed' ? 'finishing' : st.id === 'newer' ? 'top-control' : null;
    if (id && !out[id]) out[id] = { status: 'working', line: st.title };
  }
  return out;
}
const rank = { leak: 3, shaky: 2, working: 1 };

export function Game({ route }) {
  const tab = route[1] === 'moves' ? 'moves' : route[1] === 'study' ? 'study' : route[1] === 'area' ? 'area' : 'map';
  if (tab === 'area') return html`<${AreaScreen} id=${route[2]}/>`;
  return html`<div class="screen">
    <div class="title-row"><h1 class="disp">Your game</h1></div>
    <${MovesHero}/>
    <div class="sec" style="margin-top:14px"><${Seg} value=${tab} onChange=${v => go(v === 'map' ? 'game' : 'game/' + v)} options=${[['map', 'Map'], ['moves', 'Moves'], ['study', 'Study']]}/></div>
    ${tab === 'map' && html`<${MapView}/>`}
    ${tab === 'moves' && html`<${Moves} open=${route[2]}/>`}
    ${tab === 'study' && html`<${Study}/>`}
  </div>`;
}

function MapView() {
  const s = getState();
  const st = areaStatus();
  const node = n => {
    const statuses = n.areas.map(id => st[id]).filter(Boolean).sort((a, b) => rank[b.status] - rank[a.status]);
    const worst = statuses[0];
    const moves = [...new Set(n.areas.flatMap(id => AREA[id].moves))];
    const rated = moves.filter(id => (s.moves[id]?.state || 0) > 0).length;
    const target = n.areas.length === 1 ? n.areas[0] : (n.areas.find(id => st[id]?.status === worst?.status) || n.areas[0]);
    return html`<a class=${'node ' + (n.full ? 'full ' : '') + (worst?.status || '')} href=${'#/game/area/' + target} style="text-decoration:none;color:inherit">
      <span><span class="st">${worst ? worst.status : 'No signal'}</span>
      <span class="disp" style="display:block">${n.label}</span></span>
      <span class="s">${worst ? worst.line.replace(/\.$/, '') : `${rated} of ${moves.length} core moves rated`}</span>
    </a>`;
  };
  return html`<section class="sec">
    <p class="muted small" style="margin-bottom:14px">Coloured by what happens on the mat: taps, struggles, round results. Tap a position for the moves, cues and study.</p>
    <div class="map">
      ${node(NODES[0])}
      <div class="lane full"><span>Bottom game</span><span>Top game</span></div>
      ${NODES.slice(1, 7).map(node)}
      ${node(NODES[7])}
      ${node(NODES[8])}
    </div>
    <div class="legend"><span><i style="background:var(--hot)"/>Leak</span><span><i style="background:var(--warn)"/>Shaky</span><span><i style="background:var(--good)"/>Working</span><span><i style="background:var(--line2)"/>No signal</span></div>
  </section>`;
}

/* ---------- area detail ---------- */
function AreaScreen({ id }) {
  const s = getState();
  const a = AREA[id];
  if (!a) return html`<div class="sec"><${Back} to="game" label="Game"/></div>`;
  const p = view.analysis().ranked.find(x => x.id === id);
  const st = areaStatus()[id];
  const camp = view.camp();
  const logged = new Set((s.study || []).filter(x => x.area === id).map(x => x.title));
  const start = () => { const c = newCamp(s, id); commit(startCamp(s, c), `${c.title} camp started.`); go('camp'); };
  const words = (a.camp || a.label).split(' ');
  return html`<div class="screen">
    <div class="sec" style="margin-top:8px"><${Back} to="game" label="Game"/></div>
    <section class="event" style="padding-top:8px">
      <div class=${'lbl ' + (st?.status === 'leak' ? 'hot' : st?.status === 'working' ? 'good' : st ? 'warn' : '')}>${a.group} · ${st ? st.status : 'no signal yet'}</div>
      <h1 class="disp h1">${words.slice(0, -1).join(' ')} <em>${words.at(-1)}</em></h1>
      <p>${p ? p.headline : st?.line || 'Nothing in your recent sessions points here. Rate the moves below so the coach can see your baseline.'}</p>
    </section>
    ${!camp && html`<div class="sec" style="margin-top:14px"><button class="btn block" onClick=${start}>Start a 2-week camp on this</button></div>`}
    <section class="sec"><div class="sec-h"><span class="lbl">Coaching points</span></div>
      ${a.cues.map((c, i) => html`<div class="note t-hot"><span class="ic">${i + 1}</span><span>${c}</span></div>`)}</section>
    <section class="sec"><div class="sec-h"><span class="lbl">Moves</span><a class="more" href="#/game/moves">Library</a></div>
      <div class="card mlist">${a.moves.map(mid => html`<${MoveRow} id=${mid} showCat/>`)}</div></section>
    <section class="sec"><div class="sec-h"><span class="lbl">Study</span></div>
      ${a.study.map(t => html`<${StudyRow} area=${id} t=${t} done=${logged.has(t.title)}/>`)}</section>
    ${p && html`<section class="sec"><div class="sec-h"><span class="lbl">Evidence</span></div>
      ${p.evidence.slice(0, 12).map(e => html`<div class="kv"><span>${e.text}</span><span class="faint">${fmtShort(e.date)}</span></div>`)}</section>`}
  </div>`;
}

/* ---------- moves ---------- */
const allMoves = s => [...CURRICULUM, ...(s.customMoves || [])];
const moveName = (s, id) => allMoves(s).find(m => m.id === id)?.name || id;

function MoveRow({ id, showCore, showCat }) {
  const s = getState();
  const m = allMoves(s).find(x => x.id === id);
  if (!m) return null;
  const lv = s.moves[id]?.state || 0;
  return html`<button class="mrow" onClick=${() => openMove(id)}>
    <span class="mrow-n">${m.name}${showCore && TECH.get(id)?.core ? html`<em>core</em>` : ''}${showCat ? html`<small>${CATEGORY_SHORT[m.cat] || m.cat}</small>` : ''}</span>
    <span class=${'mrow-l l' + lv}>${LEVEL_NAMES[lv]}</span><${Lv} n=${lv} good=${lv >= 3}/>
  </button>`;
}

const LEVEL_NAMES = ['Not rated', 'Learning', 'Drilling', 'In rolls', 'Reliable'];
const levelOf = (s, id) => s.moves[id]?.state || 0;
const groupName = c => c.replace(' (closed/half/butterfly)', ': closed, half, butterfly').replace(' & ', ' and ');

/** Five-step share bar: Reliable → Not rated, one hue light to dark, 2px gaps. */
function LevelBar({ counts, total, tall }) {
  return html`<div class=${'lvbar' + (tall ? ' tall' : '')} aria-hidden="true">${[4, 3, 2, 1].map(l => counts[l] ? html`<i class=${'l' + l} style=${{ flexGrow: counts[l] }}/>` : '')}
    ${total - counts.slice(1).reduce((a, b) => a + b, 0) ? html`<i class="l0" style=${{ flexGrow: total - counts.slice(1).reduce((a, b) => a + b, 0) }}/>` : ''}</div>`;
}
const countLevels = (s, list) => list.reduce((c, m) => { c[levelOf(s, m.id)]++; return c; }, [0, 0, 0, 0, 0]);

/* The numbers behind your game: blue-belt core progress and the whole library. */
function MovesHero() {
  const s = getState();
  const all = allMoves(s);
  const core = coreCoverage(s);
  const counts = countLevels(s, all);
  const known = all.length - counts[0];
  return html`<section class="mv-hero" aria-label="Your moves">
    <a class="mv-top" href="#/game/moves">
      <${Ring} value=${core.score} size=${112} label=${`Blue-belt core ${Math.round(core.score * 100)}%`}>
        <b>${Math.round(core.score * 100)}%</b><span>core</span>
      </${Ring}>
      <div class="mv-core">
        <div class="lbl">Blue-belt core</div>
        <div class="mv-big">${core.working}<span> / ${core.total}</span></div>
        <div class="mv-sub">in rolls or reliable</div>
        <div class="mv-mini"><span><b>${core.reliable}</b> reliable</span><span><b>${core.total - core.known}</b> not rated</span></div>
      </div>
    </a>
    <div class="mv-stats">
      <div><b>${known}</b><span>known</span></div>
      <div><b>${counts[3] + counts[4]}</b><span>in rolls+</span></div>
      <div><b>${counts[4]}</b><span>reliable</span></div>
      <div><b>${all.length}</b><span>in library</span></div>
    </div>
    <${LevelBar} counts=${counts} total=${all.length} tall/>
    <div class="mv-legend">${[4, 3, 2, 1, 0].map(l => html`<span><i class=${'l' + l}/>${LEVEL_NAMES[l]} <b>${counts[l]}</b></span>`)}</div>
  </section>`;
}

let openGroups = new Set();
function Moves({ open }) {
  const s = getState();
  const [q, setQ] = useState('');
  const [scope, setScope] = useState('core');
  const [stage, setStage] = useState('all');
  const [, force] = useState(0);
  useEffect(() => { if (open) openMove(open); }, [open]);
  const all = allMoves(s);
  const inScope = all.filter(m => scope === 'all' || TECH.get(m.id)?.core || m.core);
  const words = q.toLowerCase().trim().split(/\s+/).filter(Boolean);
  const list = inScope.filter(m => (stage === 'all' || levelOf(s, m.id) === Number(stage))
    && (!words.length || words.every(w => `${m.name} ${m.cat} ${(TECH.get(m.id)?.aliases || []).join(' ')}`.toLowerCase().includes(w))));
  const filtering = words.length || stage !== 'all';
  const cats = [...new Set([...CATEGORIES, ...all.map(m => m.cat)])];
  const stageCounts = countLevels(s, inScope);
  const toggle = c => { openGroups.has(c) ? openGroups.delete(c) : openGroups.add(c); force(x => x + 1); };
  const allOpen = cats.every(c => openGroups.has(c));
  return html`<section class="sec">
    <div class="mv-tools">
      <${Seg} value=${scope} onChange=${setScope} options=${[['core', `Blue-belt core · ${all.filter(m => TECH.get(m.id)?.core).length}`], ['all', `All moves · ${all.length}`]]}/>
      <input type="search" placeholder="Search moves, e.g. kimura, half guard" value=${q} onInput=${e => setQ(e.target.value)} aria-label="Search moves"/>
      <div class="chips scroll">
        ${[['all', 'Any level', inScope.length], ...[0, 1, 2, 3, 4].map(l => [String(l), LEVEL_NAMES[l], stageCounts[l]])].map(([v, l, n]) =>
          html`<${Chip} on=${stage === v} onClick=${() => setStage(v)}>${l} <span class="n">${n}</span></${Chip}>`)}
      </div>
    </div>
    ${!filtering && html`<div class="mv-groups-h"><span class="lbl">${scope === 'core' ? 'Blue-belt core by position' : 'Library by position'}</span>
      <button class="link" onClick=${() => { openGroups = allOpen ? new Set() : new Set(cats); force(x => x + 1); }}>${allOpen ? 'Collapse all' : 'Expand all'}</button></div>`}
    ${cats.map(c => {
      const moves = list.filter(m => m.cat === c);
      if (!moves.length) return '';
      const counts = countLevels(s, moves);
      const isOpen = filtering || openGroups.has(c);
      return html`<div class=${'mgroup' + (isOpen ? ' open' : '')}>
        <button class="mgroup-h" onClick=${() => !filtering && toggle(c)} aria-expanded=${isOpen}>
          <div class="mg-t"><span>${groupName(c)}</span><em>${counts[3] + counts[4]}/${moves.length} in rolls</em></div>
          <${LevelBar} counts=${counts} total=${moves.length}/>
          ${!filtering && html`<span class="mg-chev">${Icon.chev()}</span>`}
        </button>
        ${isOpen && html`<div class="mgroup-b">${moves.map(m => html`<${MoveRow} id=${m.id} showCore=${scope === 'all'}/>`)}</div>`}
      </div>`;
    })}
    ${!list.length && html`<div class="empty"><div class="disp">No moves match</div><button class="link" onClick=${() => { setQ(''); setStage('all'); }}>Clear search and filters</button></div>`}
  </section>`;
}

export function openMove(id) { openSheet(MoveSheet, { id }); }
function MoveSheet({ id }) {
  const s = getState();
  const m = allMoves(s).find(x => x.id === id);
  const move = s.moves[id] || { state: 0, notes: '' };
  const [notes, setNotes] = useState(move.notes || '');
  const tech = TECH.get(id);
  const sessions = s.sessions.filter(x => (x.moves || []).includes(id) || (x.liveMoves || []).includes(id));
  const setLevel = n => {
    const { next, change } = rate(getState(), id, n);
    if (!change) return;
    haptic();
    commit(next, `${m.name}: ${STATE_LABELS[n]}`, { label: 'Undo', fn: () => commit(undoRate(getState(), change), 'Undone') });
  };
  const saveNotes = () => { if (notes !== (move.notes || '')) commit(setMoveNotes(getState(), id, notes), 'Notes saved'); };
  const history = (move.ratingHistory || []).slice().reverse();
  return html`<${SheetBody}>
    <${CloseX}/>
    <div class="lbl">${CATEGORY_SHORT[m?.cat] || m?.cat}${tech?.core ? ' · blue-belt core' : ''}</div>
    <h2 class="disp h2" style="padding-right:40px">${m?.name}</h2>
    ${tech?.cue && html`<p class="sub">${tech.cue}</p>`}
    <div class="lbl" style="margin-top:18px">Where is it at?</div>
    <div style="margin-top:8px">${STATE_LABELS.map((l, i) => html`<button class="list-row" onClick=${() => setLevel(i)} aria-pressed=${move.state === i} style=${move.state === i ? 'background:var(--hot-soft);padding-left:10px;border-left:3px solid var(--hot)' : ''}>
      <${Lv} n=${i} good=${i >= 3}/><div class="main"><div class="t">${l}</div><div class="s">${STATE_HINTS[i]}</div></div>${move.state === i ? Icon.check() : ''}</button>`)}</div>
    <label class="field"><div class="lbl">Your cues</div><textarea value=${notes} onInput=${e => setNotes(e.target.value)} onBlur=${saveNotes} placeholder="Details that make it work for you"/></label>
    <a class="btn ghost block" style="margin-top:14px" target="_blank" rel="noopener" href=${`https://www.youtube.com/results?search_query=${encodeURIComponent(m?.name + ' no gi bjj')}`}>${Icon.ext()} Watch on YouTube</a>
    ${(history.length || sessions.length) ? html`<div class="lbl" style="margin-top:20px">History</div>
      ${history.slice(0, 6).map(h => html`<div class="kv"><span>${STATE_LABELS[h.from]} → ${STATE_LABELS[h.to]}</span><span class="faint">${fmtShort(h.date)}</span></div>`)}
      ${sessions.length ? html`<div class="kv"><span>Tagged in sessions</span><span>${sessions.length}</span></div>` : ''}` : ''}
  </${SheetBody}>`;
}

/* ---------- study ---------- */
function StudyRow({ area, t, done }) {
  return html`<div class="list-row">
    <a class="main" href=${t.url} target="_blank" rel="noopener" style="text-decoration:none"><div class="t">${t.title} ${Icon.ext()}</div><div class="s">${t.by === 'Various' ? 'YouTube search' : t.by}${done ? ' · logged' : ''}</div></a>
    ${done ? html`<span class="pill good">Done</span>` : html`<button class="btn sm ghost" onClick=${() => openStudyLog(area, t)}>Log</button>`}
  </div>`;
}

function Study() {
  const s = getState();
  const camp = view.camp();
  const focus = camp ? AREA[camp.area] : view.analysis().priorities[0]?.area;
  const logged = new Set((s.study || []).map(x => x.title));
  const log = (s.study || []).slice().sort((a, b) => b.date.localeCompare(a.date));
  const [all, setAll] = useState(false);
  return html`
    ${focus && html`<section class="sec"><div class="sec-h"><span class="lbl hot">For ${camp ? 'your camp' : 'your #1 priority'} · ${focus.label}</span></div>
      ${focus.study.map(t => html`<${StudyRow} area=${focus.id} t=${t} done=${logged.has(t.title)}/>`)}
      <p class="tiny faint" style="margin-top:10px">Links open a YouTube search so they never go stale. Watch one, log one takeaway, then hunt it in your next session.</p></section>`}
    <section class="sec"><div class="sec-h"><span class="lbl">Your study log · ${log.length}</span><button class="more" onClick=${() => openStudyLog(focus?.id || 'guard-retention', null)}>Add</button></div>
      ${log.length ? log.map(e => html`<div class="list-row">
        <div class="main"><div class="t">${e.takeaway || e.title}</div><div class="s">${e.takeaway ? e.title + ' · ' : ''}${AREA[e.area]?.label || ''} · ${fmtShort(e.date)}</div></div>
        <button class=${'pill ' + (e.tested ? 'good' : '')} onClick=${() => commit(updateStudy(getState(), e.id, { tested: !e.tested }), e.tested ? 'Marked untested' : 'Tested in rolls')}>${e.tested ? 'Tested ✓' : 'Test it'}</button>
      </div>`) : html`<p class="muted small">Nothing yet. Your takeaways show up in the session brief until you test them.</p>`}</section>
    <section class="sec"><button class="link" onClick=${() => setAll(!all)}>${all ? 'Hide' : 'Browse'} every topic</button>
      ${all && AREAS.filter(a => !a.umbrella).map(a => html`<div class="lbl" style="margin-top:18px">${a.label}</div>${a.study.map(t => html`<${StudyRow} area=${a.id} t=${t} done=${logged.has(t.title)}/>`)}`)}</section>`;
}

export function openStudyLog(area, topic) { openSheet(StudyLog, { area, topic }); }
function StudyLog({ area, topic }) {
  const [title, setTitle] = useState(topic?.title || '');
  const [url, setUrl] = useState(topic?.url || '');
  const [takeaway, setTakeaway] = useState('');
  const [a, setA] = useState(area);
  const save = () => {
    if (!title.trim()) return;
    commit(logStudy(getState(), { area: a, title: title.trim(), url: url.trim(), takeaway: takeaway.trim() }), takeaway ? 'Logged. It\'s in your next brief.' : 'Logged');
    closeSheet();
  };
  return html`<${SheetBody}>
      <${CloseX}/>
      <div class="lbl hot">Study</div>
      <h2 class="disp">Log it</h2>
      <label class="field"><div class="lbl">What you watched</div><input type="text" value=${title} onInput=${e => setTitle(e.target.value)} placeholder="e.g. Lachlan Giles ankle lock defence"/></label>
      <label class="field"><div class="lbl">One thing to try next session</div><input type="text" value=${takeaway} onInput=${e => setTakeaway(e.target.value)} placeholder="e.g. Clear the knee line before standing"/></label>
      <div class="field"><div class="lbl">Area</div><div class="chips">${AREAS.filter(x => !x.umbrella).map(x => html`<${Chip} on=${a === x.id} onClick=${() => setA(x.id)}>${x.label}</${Chip}>`)}</div></div>
      <label class="field"><div class="lbl">Link · optional</div><input type="url" value=${url} onInput=${e => setUrl(e.target.value)} placeholder="https://"/></label>
    </${SheetBody}>
    <${SheetFoot}><button class="btn block" disabled=${!title.trim()} onClick=${save}>Save</button></${SheetFoot}>`;
}

export const _game = { NODES, moveName, todayISO, plural };
