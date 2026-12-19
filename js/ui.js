/* =========================================================
   Mat Log: UI
   Screens render to HTML strings; one delegated click handler
   dispatches [data-act] to ACTIONS. Sheets edit a `draft` and
   only touch `state` on save.
   ========================================================= */

const $ = (sel, root = document) => root.querySelector(sel);
const ui = {
  screen: 'home',
  skillsTab: 'library',
  libStage: 'all',
  libraryScroll: 0,
  libFilter: 'all',
  libSearch: '',
  logSearch: '',
  reviewMode: 'week',
  reviewAnchor: todayISO(),
  compId: null,
};
let draft = null;

const ICON = {
  home: '<svg viewBox="0 0 24 24"><path d="M3 11l9-7 9 7"/><path d="M5 10v10h5v-6h4v6h5V10"/></svg>',
  log: '<svg viewBox="0 0 24 24"><rect x="4" y="4" width="16" height="17" rx="3"/><path d="M8 2v4M16 2v4M4 10h16M8 14h3M8 17h6"/></svg>',
  plus: '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',
  skills: '<svg viewBox="0 0 24 24"><path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z"/><path d="M12 12l8-4.5M12 12v9M12 12L4 7.5"/></svg>',
  review: '<svg viewBox="0 0 24 24"><path d="M4 19V9M10 19V5M16 19v-7M22 19H2"/></svg>',
  gear: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>',
  back: '<svg viewBox="0 0 24 24"><path d="M15 18l-6-6 6-6"/></svg>',
  next: '<svg viewBox="0 0 24 24"><path d="M9 18l6-6-6-6"/></svg>',
  chev: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 18l6-6-6-6"/></svg>',
  edit: '<svg viewBox="0 0 24 24"><path d="M12 20h9M16.5 3.5l4 4L7 21l-4 1 1-4z"/></svg>',
  trophy: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3"/></svg>',
  doc: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6M8 13h8M8 17h5"/></svg>',
  play: '<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor"><path d="M7 4l13 8-13 8z"/></svg>',
  check: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5 9-10"/></svg>',
};

/* =========================================================
   CORE
   ========================================================= */
// toast('Saved') or toast('Deleted', { label: 'Undo', fn: () => ... })
function toast(msg, action) {
  const t = $('#toast');
  t.innerHTML = escapeHtml(msg) + (action ? ` <button class="toast-btn" id="toastAct">${escapeHtml(action.label)}</button>` : '');
  t.classList.toggle('has-action', !!action);
  t.classList.add('show');
  if (action) $('#toastAct').onclick = e => { e.stopPropagation(); t.classList.remove('show'); t.replaceChildren(); action.fn(); };
  clearTimeout(toast._t);
  toast._t = setTimeout(() => { t.classList.remove('show'); t.replaceChildren(); }, action ? 5000 : 2000);
}

function applyTheme() {
  const t = state.settings.theme;
  if (t === 'auto') document.documentElement.removeAttribute('data-theme');
  else document.documentElement.setAttribute('data-theme', t);
  document.querySelectorAll('meta[name="theme-color"]').forEach(meta => {
    const dark = t === 'dark' || (t === 'auto' && meta.media.includes('dark'));
    meta.content = dark ? '#0d0e10' : '#f7f7f5';
  });
}

function show(screen, fromBack = false) {
  if (ui.screen === 'skills' && $('#screen-skills.active #libList')) ui.libraryScroll = window.scrollY;
  const plan = ui.skillsTab === 'plan';
  const route = { screen, plan };
  if (!fromBack && !closingSheet) {
    if (!history.state?.screen) history.replaceState(route, '');
    else if (history.state.screen !== screen || history.state.plan !== plan) history.pushState(route, '');
  }
  ui.screen = screen;
  document.querySelectorAll('.screen').forEach(s => s.classList.toggle('active', s.id === 'screen-' + screen));
  const tab = ['progress', 'report'].includes(screen) ? 'review' : ['comps', 'comp'].includes(screen) ? 'log' : screen;
  document.querySelectorAll('nav.tabs [data-tab]').forEach(b => {
    b.classList.toggle('on', b.dataset.tab === tab);
    if (b.dataset.tab === tab) b.setAttribute('aria-current', 'page');
    else b.removeAttribute('aria-current');
  });
  renderScreen(screen);
  window.scrollTo(0, screen === 'skills' && !plan ? ui.libraryScroll : 0);
}

let closingSheet = false;
history.scrollRestoration = 'manual';
window.addEventListener('popstate', e => {
  if (startupError) return;
  if (closingSheet) {
    closingSheet = false;
    if (ui.screen !== e.state?.screen) history.pushState({ screen: ui.screen, plan: ui.skillsTab === 'plan' }, '');
    return;
  }
  if ($('#sheetBg').classList.contains('open')) {
    if (!canLeaveMove()) { history.pushState({ ...history.state, sheet: true }, ''); return; }
    closeSheet(true, true);
    return;
  }
  const route = e.state || {};
  ui.skillsTab = route.plan ? 'plan' : 'library';
  show(route.screen || 'home', true);
});

function renderScreen(screen = ui.screen) {
  renderHeader();
  const fn = { home: renderHome, log: renderLog, skills: renderSkills, review: renderReview, progress: renderProgress,
    comps: renderComps, comp: renderComp, report: renderReport }[screen];
  if (fn) $('#screen-' + screen).innerHTML = fn();
}

function save() { return saveState(); }

/* ---------- sheet ---------- */
let sheetTrigger;
function openSheet(html) {
  $('.sheet').classList.toggle('logging', draft?.kind === 'session');
  if (!$('#sheetBg').classList.contains('open')) {
    sheetTrigger = document.activeElement;
    history.pushState({ ...history.state, sheet: true }, '');
    $('.app').inert = $('nav.tabs').inert = true;
    $('#toast').classList.remove('show');
    $('#toast').replaceChildren();
  }
  $('#sheetBody').innerHTML = html;
  $('#sheetBg').classList.add('open');
  $('.sheet').scrollTop = 0;
  $('.sheet').setAttribute('aria-label', $('.sheet-title')?.textContent || 'Mat Log');
  $('.sheet').focus({ preventScroll: true });
  document.body.style.overflow = 'hidden';
}
function refreshSheet(html) {
  const sh = $('.sheet');
  const top = sh.scrollTop;
  const active = document.activeElement;
  const activeKey = active && active.dataset ? (active.dataset.bind || active.dataset.input) : null;
  $('#sheetBody').innerHTML = html;
  sh.scrollTop = top;
  if (activeKey) {
    const el = $(`[data-bind="${activeKey}"], [data-input="${activeKey}"]`, sh);
    if (el) { el.focus(); if (el.setSelectionRange && el.type === 'text') el.setSelectionRange(el.value.length, el.value.length); }
  }
}
function closeSheet(force = false, fromBack = false) {
  if (!force && !canLeaveMove()) return;
  if (!fromBack && history.state?.sheet) {
    closingSheet = true;
    history.back();
  }
  $('.app').inert = $('nav.tabs').inert = false;
  sheetTrigger?.focus({ preventScroll: true });
  $('#sheetBg').classList.remove('open');
  document.body.style.overflow = '';
  if (draft?.timerId) clearInterval(draft.timerId);
  releaseWakeLock();
  draft = null;
}

/* ---------- tooltip ---------- */
function showTip(el) {
  const tip = $('#tip');
  tip.textContent = el.dataset.tip;
  const r = el.getBoundingClientRect();
  const x = Math.min(window.innerWidth - 80, Math.max(80, r.left + r.width / 2));
  tip.style.left = x + 'px';
  tip.style.top = Math.max(40, r.top) + 'px';
  tip.classList.add('show');
  clearTimeout(showTip._t);
  showTip._t = setTimeout(() => tip.classList.remove('show'), 1800);
}

/* =========================================================
   HEADER
   ========================================================= */
function beltSwatch(beltId = state.belt, stripes = state.stripes) {
  const b = beltInfo(beltId);
  return `<span class="belt-swatch ${beltId === 'black' ? 'is-black' : ''}" style="background:${b.color}"><span class="bar">${'<i></i>'.repeat(stripes)}</span></span>`;
}
function renderHeader() {
  $('#beltBadge').innerHTML = `${beltSwatch()}<span>${beltInfo().name}${state.stripes ? ` · ${state.stripes}` : ''}</span>`;
}

/* =========================================================
   HOME
   ========================================================= */
function heroCard(r, { link = true } = {}) {
  return `
    <${link ? 'button' : 'div'} class="hero" ${link ? 'data-act="go" data-to="progress"' : ''}>
      <div class="hero-body">
        ${ringSVG(r.pct, { size: 78, stroke: 7, color: 'var(--accent)', track: 'var(--track)', label: r.pct == null ? '—' : r.pct + '%' })}
        <div>
          <div class="eyebrow">Legacy assessment</div>
          <div class="hero-stage">${r.pct == null ? 'No score yet' : r.stage.label}</div>
          <div class="hero-meta">${r.assessed} core moves rated</div>
        </div>
      </div>
      <div class="hero-foot">
        <span>${r.hours.toFixed(0)}h on the mat · ${r.sessions} sessions</span>
        ${link ? '<span>Details ›</span>' : ''}
      </div>
    </${link ? 'button' : 'div'}>`;
}

function weekCard() {
  const w = currentWeek();
  const streak = weekStreak();
  const dots = [];
  for (let i = 0; i < Math.max(w.target, w.count); i++) {
    dots.push(`<i class="${i < w.count ? (i >= w.target ? 'on extra' : 'on') : ''}"></i>`);
  }
  const msg = w.met ? 'Target hit this week' : `${w.left} more to hit ${w.target} this week`;
  return `
    <div class="card week-card">
      <div>
        <div class="card-title" style="margin-bottom:8px">This week</div>
        <div class="week-dots">${dots.join('')}</div>
        <div class="small muted" style="margin-top:8px">${msg}</div>
      </div>
      <div class="streak">
        <div class="v"><svg class="flame" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path fill="currentColor" d="M12 2c1 3.5-1.5 5.5-3 7.5S7 13 7 15a5 5 0 0 0 10 0c0-2.2-1-3.6-2-4.8.2 1.6-.4 2.8-1.5 3.3.6-2.7-.2-6.6-1.5-11.5z"/></svg> ${streak}</div>
        <div class="l">week streak</div>
      </div>
    </div>`;
}

function rampCard() {
  const g = state.goals;
  if (g.perWeek >= g.rampTo) return '';
  if (weekStreak() < 4) return '';
  if (g.rampDismissedAt && Date.now() - g.rampDismissedAt < 14 * 86400000) return '';
  return `
    <div class="banner">
      <div style="flex:1">
        <div class="t">Ready to ramp up?</div>
        <div class="s">${weekStreak()} weeks straight at ${g.perWeek}×/week. Your plan was to move to ${g.rampTo}× once ${g.perWeek}× stuck.</div>
        <div class="row" style="margin-top:10px">
          <button class="btn sm accent" data-act="ramp-up">Go ${g.rampTo}×/week</button>
          <button class="btn sm ghost" data-act="ramp-later">Not yet</button>
        </div>
      </div>
    </div>`;
}

function focusCards() {
  if (!state.focus.length) {
    return `<button class="list-row" data-act="focus-new"><div class="main"><div class="title">Set a focus</div><div class="sub">Pick 1-3 things to hunt for in rolls. You'll tick them off as you log.</div></div><span class="chev">${ICON.chev}</span></button>`;
  }
  return state.focus.map(f => {
    const st = focusStats(f);
    return `
      <div class="card focus-card">
        <button class="icon-btn edit" data-act="focus-edit" data-id="${f.id}" aria-label="Edit focus">${ICON.edit}</button>
        <div class="theme">${escapeHtml(f.theme)}</div>
        ${f.success ? `<div class="success">${escapeHtml(f.success)}</div>` : ''}
        <div class="focus-stats">
          <span><b>${st.tried}</b>tried</span>
          <span><b>${st.worked}</b>worked</span>
          ${st.rate != null ? `<span style="flex:1">${meterHTML(st.rate, 'green')}</span><span>${Math.round(st.rate * 100)}%</span>` : '<span class="small">Log to track</span>'}
        </div>
      </div>`;
  }).join('') + (state.focus.length < 3 ? `<button class="btn sm ghost block" data-act="focus-new">+ Add focus</button>` : '');
}

function renderHome() {
  const r = calcReadiness();
  const plan = nextSessionPlan();
  const ins = insights();
  const last = state.sessions[0];
  const sub = last
    ? (() => { const d = daysBetween(last.date, todayISO()); return d === 0 ? 'Trained today. Nice.' : d === 1 ? 'Trained yesterday.' : `Last session ${d} days ago.`; })()
    : 'Let\'s get your first session in.';

  const welcome = state.sessions.length ? '' : `
    <div class="welcome">
      <div class="grid-2">
        <button class="btn sm accent" data-act="restore">Restore backup</button>
        <button class="btn sm ghost" data-act="log-new">Log first session</button>
      </div>
    </div>`;

  return `
    <div class="eyebrow" style="margin-top:4px">${formatDate(todayISO(), { weekday: 'long', day: 'numeric', month: 'long' })}</div>
    <h1 class="screen-title">${escapeHtml(state.profile.name || 'Training overview')}</h1>
    <p class="screen-sub">${sub}</p>
    ${welcome}
    <button class="home-moves" data-act="update-moves">
      <span>Update moves</span><span>${getAllMoves().filter(m => moveState(m.id) > 0).length} assessed ${ICON.chev}</span>
    </button>
    ${compHomeCard()}
    ${weekCard()}
    ${heroCard(r)}
    ${rampCard()}
    ${toolsHTML()}

    <div class="section-head"><h2>Next session</h2></div>
    <div class="card">
      ${plan.map(p => `
        <div class="plan-item" ${p.moveId ? `data-act="move-open" data-id="${p.moveId}" style="cursor:pointer"` : ''}>
          <span class="plan-kind k-${p.kind.toLowerCase()}">${p.kind}</span>
          <div><div class="plan-text">${escapeHtml(p.text)}</div><div class="plan-sub">${p.sub}</div></div>
        </div>`).join('')}
    </div>

    <div class="section-head"><h2>Focus</h2>${state.focus.length ? `<span class="small muted">${state.focus.length}/3 active</span>` : ''}</div>
    ${focusCards()}

    ${ins.length ? `<div class="section-head"><h2>Insights</h2></div>` + ins.map(i => `
      <div class="insight tone-${i.tone}"><span class="ic">${i.tone === 'good' ? '↑' : i.tone === 'warn' ? '!' : 'i'}</span><div>${i.text}</div></div>`).join('') : ''}
  `;
}

function chip(label, on, attrs, onCls = 'on') {
  return `<button type="button" class="chip ${on ? onCls : ''}" ${attrs}>${label}</button>`;
}

function haptic() { try { navigator.vibrate && navigator.vibrate(12); } catch (_) {} }
