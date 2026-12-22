/* =========================================================
   App state: the persisted log, derived (memoised) views,
   transient UI (sheet, toast) and a tiny hash router.
   ========================================================= */
import { useEffect, useState } from './h.js';
import { createStore, DataError } from '../core/store.js';
import { analyse, brief, caution } from '../core/coach.js';
import { activeCamp, campProgress } from '../core/camps.js';
import { bluePath } from '../core/readiness.js';
import { clock, todayISO } from '../core/dates.js';
import { counted } from '../core/stats.js';

// Preview support: ?today=2026-12-22T19:30 pins the clock (screenshots, QA).
const pinned = new URLSearchParams(location.search).get('today');
if (pinned && !Number.isNaN(Date.parse(pinned))) { const t = Date.parse(pinned); const start = Date.now(); clock.now = () => t + (Date.now() - start); }

export const store = createStore();
const loaded = store.load();
let state = loaded.state;
export const boot = { fresh: loaded.fresh, error: loaded.error || null, upgradedFrom: loaded.upgradedFrom || null };

const listeners = new Set();
const emit = () => listeners.forEach(f => f());
export const getState = () => state;

/** Persist a new state. Returns true on success; shows the reason otherwise. */
export function commit(next, message, undo) {
  try {
    store.write(next);
    state = next;
    derived.clear();
    emit();
    if (message) toast(message, undo);
    return true;
  } catch (e) {
    toast(e instanceof DataError ? e.message : 'Could not save. Storage may be full or blocked.');
    return false;
  }
}
/** Replace the whole state (restore), keeping a recovery copy of the previous save. */
export function replaceAll(next, snapshot) {
  store.write(next, { snapshot });
  state = next;
  derived.clear();
  emit();
}

export function useApp() {
  const [, force] = useState(0);
  useEffect(() => { const f = () => force(x => x + 1); listeners.add(f); return () => listeners.delete(f); }, []);
  return state;
}

/* ---------- derived views (recomputed once per state) ---------- */
const derived = new Map();
function memo(key, fn) {
  if (!derived.has(key)) derived.set(key, fn());
  return derived.get(key);
}
export const view = {
  analysis: () => memo('analysis', () => analyse(state, todayISO())),
  camp: () => memo('camp', () => activeCamp(state, todayISO())),
  campProgress: () => memo('campProgress', () => { const c = view.camp(); return c ? campProgress(state, c, todayISO()) : null; }),
  brief: () => memo('brief', () => {
    const camp = view.camp();
    const since = camp ? counted(state).filter(s => s.date >= camp.start).length : counted(state).length;
    return brief(state, { camp, priorities: view.analysis().priorities, today: todayISO(), sessionsSinceStart: since });
  }),
  caution: () => memo('caution', () => caution(state, todayISO())),
  path: () => memo('path', () => bluePath(state, view.analysis(), todayISO())),
};

/* ---------- transient UI ---------- */
const ui = { sheet: null, toast: null };
const uiListeners = new Set();
const uiEmit = () => uiListeners.forEach(f => f());
export function useUI() {
  const [, force] = useState(0);
  useEffect(() => { const f = () => force(x => x + 1); uiListeners.add(f); return () => uiListeners.delete(f); }, []);
  return ui;
}
let sheetHistory = false;
export function openSheet(component, props = {}, opts = {}) {
  ui.sheet = { component, props, full: !!opts.full, key: Date.now() };
  if (!sheetHistory) { history.pushState({ sheet: true }, ''); sheetHistory = true; }
  uiEmit();
}
export function closeSheet(fromHistory = false) {
  if (!ui.sheet) return;
  ui.sheet = null;
  if (sheetHistory && !fromHistory) { sheetHistory = false; history.back(); } else sheetHistory = false;
  uiEmit();
}
let toastTimer;
export function toast(message, action) {
  ui.toast = { message, action, key: Date.now() };
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { ui.toast = null; uiEmit(); }, action ? 6000 : 2600);
  uiEmit();
}
export function dismissToast() { ui.toast = null; uiEmit(); }

/* ---------- router ---------- */
export function useRoute() {
  const read = () => (location.hash.replace(/^#\/?/, '') || 'today').split('/');
  const [route, set] = useState(read());
  useEffect(() => {
    const onHash = () => { set(read()); window.scrollTo(0, 0); };
    const onPop = () => { if (ui.sheet) closeSheet(true); };
    addEventListener('hashchange', onHash);
    addEventListener('popstate', onPop);
    return () => { removeEventListener('hashchange', onHash); removeEventListener('popstate', onPop); };
  }, []);
  return route;
}
export const go = path => { location.hash = '#/' + path; };

/* ---------- theme ---------- */
export function applyTheme(theme = state.settings?.theme) {
  const t = theme === 'dark' ? 'night' : theme === 'light' ? 'day' : theme || 'auto';
  document.documentElement.dataset.theme = t;
  const meta = document.querySelector('meta[name=theme-color]');
  if (meta) meta.content = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim() || '#0b0b0c';
}

/* ---------- haptics (iOS 18 switch trick, Android vibrate) ---------- */
let hapticLabel;
export function haptic() {
  try {
    if (navigator.vibrate) { navigator.vibrate(10); return; }
    if (!hapticLabel) {
      hapticLabel = document.createElement('label');
      hapticLabel.style.display = 'none';
      const input = document.createElement('input');
      input.type = 'checkbox'; input.setAttribute('switch', '');
      hapticLabel.appendChild(input);
      document.body.appendChild(hapticLabel);
    }
    hapticLabel.click();
  } catch { /* haptics are a nicety */ }
}
