/* =========================================================
   Persistence. Your data is sacred:
   - same key as every earlier version ('matlog_v1')
   - schema 5, additive only: unknown fields are never dropped
   - the exact bytes of the old save are copied before the first write
   - every restore keeps the previous save; nothing is ever overwritten blind
   ========================================================= */
import { CURRICULUM, CATEGORY_RENAMES } from './catalogue.js';
import { toISODate, todayISO, validDate } from './dates.js';
import { inferTags } from './areas.js';

export const STORAGE_KEY = 'matlog_v1';
export const SCHEMA_VERSION = 5;
export const FIRST_RUN_COPY = STORAGE_KEY + '_pre_v3app';
export const UPGRADE_COPY = STORAGE_KEY + '_pre_v5';
export const RESTORE_COPY = STORAGE_KEY + '_before_restore';
export const DRAFT_KEY = STORAGE_KEY + '_debrief_draft';

export class DataError extends Error {}
const isRecord = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const validId = id => typeof id === 'string' && id.length > 0 && !(id in Object.prototype) && !/["'<>]/.test(id);
const check = (ok, what) => { if (!ok) throw new DataError(`Invalid ${what}. Choose another Mat Log backup.`); };

export function defaultState() {
  return {
    schemaVersion: SCHEMA_VERSION, startedAt: Date.now(), beltStartedAt: Date.now(), belt: 'white', stripes: 0,
    promotions: [], moves: Object.fromEntries(CURRICULUM.map(m => [m.id, { state: 0, notes: '' }])),
    customMoves: [], sessions: [], taps: [], focus: [], focusArchive: [], gameplan: {}, reviews: {}, comps: [], drillLog: [],
    camps: [], study: [],
    profile: { name: '', gym: '' }, goals: { perWeek: 3, rampTo: 4, rampDismissedAt: null },
    settings: { theme: 'auto', schedule: [] }, seen: {}, filter: 'all', lastBackupAt: null,
  };
}

/** Structural checks for anything we read or are about to write. */
export function validate(d) {
  check(isRecord(d), 'backup');
  const version = d.schemaVersion ?? 1;
  if (version > SCHEMA_VERSION) throw new DataError('This save needs a newer Mat Log. Update the app first.');
  check(Number.isInteger(version) && version >= 1, 'version');
  check(isRecord(d.moves) && Array.isArray(d.sessions), 'backup');
  for (const [id, m] of Object.entries(d.moves)) check(validId(id) && isRecord(m) && Number.isInteger(m.state) && m.state >= 0 && m.state <= 4, 'move rating');
  const ids = new Set();
  for (const s of d.sessions) {
    check(isRecord(s) && validId(s.id) && !ids.has(s.id) && validDate(s.date), 'session');
    ids.add(s.id);
    if (s.rollFeel != null) check(['tough', 'mixed', 'strong'].includes(s.rollFeel), 'roll feel');
    for (const k of ['workOn', 'worked', 'moves', 'liveMoves', 'opponents', 'partners']) if (k in s) check(Array.isArray(s[k]), k);
    if ('rolls' in s) check(isRecord(s.rolls) && Object.values(s.rolls).every(isRecord), 'rolls');
    if ('positional' in s) check(Array.isArray(s.positional) && s.positional.every(isRecord), 'positional rounds');
    for (const k of ['minutes', 'spars', 'mood']) check(s[k] == null || (Number.isFinite(s[k]) && s[k] >= 0), k);
  }
  for (const k of ['taps', 'customMoves', 'comps', 'drillLog', 'promotions', 'focus', 'camps', 'study']) if (k in d) check(Array.isArray(d[k]), k);
  for (const k of ['settings', 'profile', 'goals']) if (k in d) check(isRecord(d[k]), k);
  return version;
}

/* ---------- versions 1–4 (ported from Mat Log 2.0's migrate) ---------- */
function upgradeLegacySession(s) {
  if (s.legacy) return;
  s.legacy = { taught: s.taught || '', drilled: s.drilled || '', stuck: s.stuck || '', fix: s.fix || '' };
  const problem = `${s.stuck || ''} ${s.fix || ''}`;
  const tags = inferTags(problem).filter(t => t !== 'cardio');
  if (/cardio|fatigue|gassed|energy\/fatigue|passed out/i.test(`${problem} ${s.notes || ''}`)) tags.push('cardio');
  s.workOn ??= [...new Set(tags)];
  s.workOnNote ??= [s.stuck, s.fix].filter(Boolean).join(' → ');
  s.covered ??= [s.taught, s.drilled].filter(Boolean).join(' · ');
  s.type ??= /open mat/i.test(`${s.taught || ''} ${s.notes || ''}`) ? 'open' : 'class';
  const injury = (s.notes || '').match(/(\w+)\s+injury/i);
  s.injury ??= injury ? injury[1] : '';
}
function disciplineOf(s) {
  const v = s.discipline ?? s.gi;
  if (v === 'gi' || v === true) return 'gi';
  if (['nogi', 'no-gi', 'no_gi', false].includes(v)) return 'nogi';
  return 'unknown';
}

/** In-memory normalisation. Adds missing structure; never removes or renames a field. */
export function normalise(input) {
  const version = validate(input);
  const d = JSON.parse(JSON.stringify(input));
  const base = defaultState();
  for (const k of ['sessions', 'taps', 'customMoves', 'focus', 'focusArchive', 'promotions', 'comps', 'drillLog', 'camps', 'study']) d[k] ??= [];
  for (const k of ['gameplan', 'seen']) d[k] ??= {};
  if (Array.isArray(d.reviews)) d.reviews = { ...d.reviews };
  d.reviews ??= {};
  d.settings = { ...base.settings, ...(d.settings || {}) };
  d.settings.schedule ??= [];
  d.profile = { ...base.profile, ...(d.profile || {}) };
  d.goals = { ...base.goals, ...(d.goals || {}) };
  d.belt ??= 'white';
  d.stripes ??= 0;
  d.startedAt ??= base.startedAt;
  d.beltStartedAt ??= d.startedAt;
  for (const m of [...CURRICULUM, ...d.customMoves]) {
    d.moves[m.id] ??= { state: 0, notes: '' };
    if (Object.hasOwn(CATEGORY_RENAMES, m.cat)) m.cat = CATEGORY_RENAMES[m.cat];
  }
  if (version < 5) {
    if (version < 5 && d.goals.perWeek == null) d.goals.perWeek = 2;
    for (const s of d.sessions) {
      if (version < 3) upgradeLegacySession(s);
      s.discipline ??= disciplineOf(s);
      for (const k of ['workOn', 'moves', 'partners', 'positional']) s[k] ??= [];
      s.focus ??= {}; s.rolls ??= {}; s.type ??= 'class'; s.covered ??= s.taught || ''; s.workOnNote ??= ''; s.injury ??= '';
      for (const k of ['feel', 'mood', 'spars', 'sparMins', 'minutes']) s[k] ??= null;
    }
    const dates = new Map(d.sessions.map(s => [s.id, s.date]));
    for (const t of d.taps) if (t.date == null) t.date = dates.get(t.sessionId) ?? (Number.isFinite(t.ts) ? toISODate(t.ts) : null);
    for (const c of d.comps) { c.matches ??= []; c.weighIns ??= []; c.done ??= {}; }
  }
  d.schemaVersion = SCHEMA_VERSION;
  d.sessions.sort((x, y) => y.date.localeCompare(x.date) || String(y.id).localeCompare(String(x.id)));
  validate(d);
  return { version, data: d };
}

/* ---------- storage ---------- */
export function createStore(storage = globalThis.localStorage) {
  let raw = null;          // exact bytes last read or written
  let firstWriteDone = false;
  let startupError = null;

  function preserve(key, value) {
    for (let n = 0; n < 50; n++) {
      const slot = n ? `${key}_${n}` : key;
      const prev = storage.getItem(slot);
      if (prev === value) return slot;
      if (prev !== null) continue;
      storage.setItem(slot, value);
      if (storage.getItem(slot) !== value) throw new DataError('Storage is full. Free some space, then retry.');
      return slot;
    }
    throw new DataError('Too many recovery copies. Export a backup and clear old copies in Settings.');
  }

  function load() {
    try {
      raw = storage.getItem(STORAGE_KEY);
      if (raw === null) return { state: defaultState(), fresh: true };
      let parsed;
      try { parsed = JSON.parse(raw); } catch {
        preserve(STORAGE_KEY + '_unreadable', raw);
        throw new DataError('Your saved log could not be read. A copy was kept in Settings → Your data.');
      }
      const { version, data } = normalise(parsed);
      return { state: data, fresh: false, upgradedFrom: version < SCHEMA_VERSION ? version : null };
    } catch (e) {
      startupError = e.message;
      return { state: defaultState(), fresh: true, error: e.message };
    }
  }

  function write(next, { snapshot } = {}) {
    if (startupError) throw new DataError(startupError);
    const value = JSON.stringify(next);
    validate(JSON.parse(value));
    if (storage.getItem(STORAGE_KEY) !== raw) throw new DataError('Another window changed your log. Reload before saving.');
    if (value === raw) return;
    if (raw !== null && !firstWriteDone) {
      // The very first write by this app keeps the exact previous bytes.
      preserve(FIRST_RUN_COPY, raw);
      if (JSON.parse(raw).schemaVersion !== SCHEMA_VERSION) preserve(UPGRADE_COPY, raw);
    }
    if (snapshot && raw !== null) preserve(snapshot, raw);
    storage.setItem(STORAGE_KEY, value);   // atomic: the old value stays if this throws
    raw = value;
    firstWriteDone = true;
  }

  function recoveryCopies() {
    const out = [];
    for (let i = 0; i < storage.length; i++) {
      const key = storage.key(i);
      if (!key || !key.startsWith(STORAGE_KEY + '_') || key === DRAFT_KEY || key.endsWith('_session_drafts')) continue;
      const value = storage.getItem(key);
      let sessions = null, schema = null;
      try { const p = JSON.parse(value); sessions = p.sessions?.length ?? null; schema = p.schemaVersion ?? 1; } catch { /* unreadable */ }
      out.push({ key, bytes: value.length, sessions, schema });
    }
    return out.sort((a, b) => a.key.localeCompare(b.key));
  }

  return {
    load, write, preserve, recoveryCopies,
    get raw() { return raw; },
    get error() { return startupError; },
    readCopy: key => storage.getItem(key),
    draft: {
      get: () => { try { return JSON.parse(storage.getItem(DRAFT_KEY) || 'null'); } catch { return null; } },
      set: v => { try { storage.setItem(DRAFT_KEY, JSON.stringify(v)); } catch { /* drafts are best-effort */ } },
      clear: () => { try { storage.removeItem(DRAFT_KEY); } catch { /* ignore */ } },
    },
  };
}

/** Parse a backup file for preview. Throws DataError with a human message. */
export function readBackup(text) {
  let parsed;
  try { parsed = JSON.parse(text); } catch { throw new DataError('That file isn\'t readable JSON. Choose the original export.'); }
  const { version, data } = normalise(parsed);
  return { version, data, summary: summarise(data) };
}
export const summarise = d => ({
  sessions: d.sessions.length,
  taps: d.taps.length,
  rated: Object.values(d.moves).filter(m => m.state > 0).length,
  first: d.sessions.at(-1)?.date || null,
  last: d.sessions[0]?.date || null,
  camps: (d.camps || []).length,
});
export const exportName = () => `matlog-backup-${todayISO()}.json`;
