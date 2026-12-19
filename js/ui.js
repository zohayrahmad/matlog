/* =========================================================
   Mat Log: UI
   Screens render to HTML strings; one delegated click handler
   dispatches [data-act] to ACTIONS. Sheets edit a `draft` and
   only touch `state` on save.
   ========================================================= */

const $ = (sel, root = document) => root.querySelector(sel);
const ui = {
  screen: 'home',
  skillsTab: 'map', scope:'core', libPos:'all',
  libStage: 'all',
  libraryScroll: 0,
  scroll: {},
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
  ui.scroll[ui.screen] = window.scrollY;
  if (ui.screen === 'skills' && $('#screen-skills.active #libList')) ui.libraryScroll = window.scrollY;
  const plan = ui.skillsTab === 'plan';
  const route = { screen, plan, tab:ui.skillsTab, backTo:ui.screen };
  if (!fromBack && !closingSheet) {
    if (!history.state?.screen) history.replaceState(route, '');
    else if (history.state.screen !== screen || (screen==='skills' && history.state.tab !== ui.skillsTab)) history.pushState(route, '');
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
  window.scrollTo(0, screen === 'skills' && ui.skillsTab==='library' ? ui.libraryScroll : (screen === 'skills' ? 0 : ui.scroll[screen] || 0));
}

let closingSheet = false;
history.scrollRestoration = 'manual';
window.addEventListener('popstate', e => {
  if (startupError) return;
  if (closingSheet) {
    closingSheet = false;
    if (ui.screen !== e.state?.screen) history.pushState({ screen: ui.screen, plan: ui.skillsTab === 'plan', tab:ui.skillsTab, backTo:e.state?.screen }, '');
    return;
  }
  if ($('#sheetBg').classList.contains('open')) {
    if (!canLeaveMove()) { history.pushState({ ...history.state, sheet: true }, ''); return; }
    closeSheet(true, true);
    return;
  }
  const route = e.state || {};
  ui.skillsTab = route.tab || 'map';
  show(route.screen || 'home', true);
});

function renderScreen(screen = ui.screen) {
  renderHeader();
  const fn = { home: renderHome, log: renderLog, skills: renderSkills, review: renderReview, progress: renderProgress,
    comps: renderComps, comp: renderComp, report: renderReport }[screen];
  if (fn) $('#screen-' + screen).innerHTML = fn();
  if(screen==='skills'&&ui.skillsTab==='map')mountCurrentWeb();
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
        <span>${trainingSummary(r.all)}</span>
        ${link ? '<span>Details ›</span>' : ''}
      </div>
    </${link ? 'button' : 'div'}>`;
}

function chip(label, on, attrs, onCls = 'on') {
  return `<button type="button" class="chip ${on ? onCls : ''}" ${attrs}>${label}</button>`;
}

function haptic() { try { navigator.vibrate && navigator.vibrate(12); } catch (_) {} }
