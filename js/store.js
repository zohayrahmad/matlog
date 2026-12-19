/* =========================================================
   Mat Log: storage, migration and date helpers
   ========================================================= */

const STORAGE_KEY = 'matlog_v1';     // never change: existing installs load from here
const SCHEMA_VERSION = 5;

/* ---------- dates (always local time, never UTC) ---------- */
function toISODate(ms) {
  const d = new Date(ms);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
function todayISO() { return toISODate(Date.now()); }
function fromISODate(str) {
  const [y, m, d] = str.split('-').map(Number);
  return new Date(y, m - 1, d).getTime();
}
function addDays(iso, n) {
  const d = new Date(fromISODate(iso));
  d.setDate(d.getDate() + n);
  return toISODate(d.getTime());
}
function daysBetween(aIso, bIso) {
  return Math.round((fromISODate(bIso) - fromISODate(aIso)) / 86400000);
}
// Training weeks run Monday to Sunday.
function weekStart(iso) {
  const d = new Date(fromISODate(iso));
  const dow = (d.getDay() + 6) % 7;
  d.setDate(d.getDate() - dow);
  return toISODate(d.getTime());
}
function monthStart(iso) { return iso.slice(0, 7) + '-01'; }
function addMonths(iso, n) {
  const d = new Date(fromISODate(iso));
  d.setDate(1);
  d.setMonth(d.getMonth() + n);
  return toISODate(d.getTime());
}

/* ---------- state ---------- */
function defaultState() {
  return {
    schemaVersion: SCHEMA_VERSION,
    startedAt: Date.now(),
    beltStartedAt: Date.now(),
    belt: 'white',
    stripes: 0,
    promotions: [],
    moves: CURRICULUM.reduce((acc, m) => { acc[m.id] = { state: 0, notes: '' }; return acc; }, {}),
    customMoves: [],
    sessions: [],
    taps: [],
    focus: [],
    focusArchive: [],
    gameplan: {},
    reviews: {},
    comps: [],
    drillLog: [],
    profile: { name: '', gym: '' },
    goals: { perWeek: 0, rampTo: 3, rampDismissedAt: null },
    settings: { theme: 'auto' },
    seen: { newMovesV3: false },
    filter: 'all',
    lastBackupAt: null,
  };
}

/* Old free-text "stuck"/"fix" answers -> structured tags, so history feeds the
   new review and readiness straight away. Original text is kept in s.legacy. */
const LEGACY_TAG_RULES = [
  ['standup',         /stand ?up|takedown|wrestl|arm ?drag|foot ?swe|arm fighting|single leg|double leg/i],
  ['guard-retention', /got passed|retention|protecting my guard|guard.*passed/i],
  ['passing',         /passing|to pass\b|pass guard|toreando/i],
  ['back-defence',    /back (taken|takes)|back control/i],
  ['mount-bottom',    /(bottom|under).{0,12}(mount|mound)|mount pressure/i],
  ['side-bottom',     /side control|north south|bottom side/i],
  ['half-guard',      /half guard|\bhg\b/i],
  ['closed-guard',    /\bcg\b|closed guard/i],
  ['open-guard',      /\bog\b|open guard/i],
  ['finishing',       /finish/i],
  ['sub-defence',     /arm ?bars?|guill?y|guillotine|subs from|kimura/i],
  ['top-control',     /(or|from|in) top mount|top pressure/i],
  ['leg-locks',       /heel hook|leg ?lock/i],
];

function inferWorkTags(text) {
  return LEGACY_TAG_RULES.filter(([, re]) => re.test(text)).map(([id]) => id);
}

function inferLegacySession(s) {
  if (s.legacy) return;   // already converted
  s.legacy = { taught: s.taught || '', drilled: s.drilled || '', stuck: s.stuck || '', fix: s.fix || '' };

  const problemText = `${s.stuck || ''} ${s.fix || ''}`;
  const tags = inferWorkTags(problemText);
  if (/cardio|fatigue|gassed|energy\/fatigue|passed out/i.test(`${problemText} ${s.notes || ''}`)) tags.push('cardio');
  s.workOn ??= [...new Set(tags)];
  s.workOnNote ??= [s.stuck, s.fix].filter(Boolean).join(' → ');

  s.covered ??= [s.taught, s.drilled].filter(Boolean).join(' · ');
  const all = `${s.taught || ''} ${s.notes || ''}`;
  s.type ??= /open mat/i.test(all) ? 'open' : 'class';
  const injury = (s.notes || '').match(/(\w+)\s+injury/i);
  s.injury ??= injury ? injury[1] : '';
}

/* ---------- backup contract ---------- */
class BackupError extends Error {}
function check(ok, field) {
  if (!ok) throw new BackupError('Invalid ' + field + '. Choose another Mat Log backup.');
}
const isRecord = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const validDate = v => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && toISODate(fromISODate(v)) === v;
const validLevel = n => Number.isInteger(n) && n >= 0 && n <= 4;
const validId = id => typeof id === 'string' && id.length > 0 && !(id in Object.prototype) && !/["'<>]/.test(id);

function validateSessionDetails(s) {
  for (const key of ['opponents', 'worked', 'liveMoves']) {
    if (key in s) check(Array.isArray(s[key]) && s[key].every(v => typeof v === 'string'), key);
  }
  if (s.roundsPartial != null) check(typeof s.roundsPartial === 'boolean', 'round count');
  if (s.tapCoverage != null) check(['none', 'partial', 'complete'].includes(s.tapCoverage), 'tap coverage');
  if (s.rollFeel != null) check(['tough', 'mixed', 'strong'].includes(s.rollFeel), 'roll feel');
  if (s.workedNote != null) check(typeof s.workedNote === 'string', 'reflection');
}

function validateBackup(d) {
  check(isRecord(d), 'backup');
  const version = d.schemaVersion === undefined ? 1 : d.schemaVersion;
  if (version > SCHEMA_VERSION) throw new BackupError('This save needs a newer Mat Log. Update the app before trying again.');
  check(Number.isInteger(version) && version >= 1, 'version');
  check(isRecord(d.moves) && Array.isArray(d.sessions), 'backup');
  for (const key of ['settings', 'profile', 'goals', 'gameplan', 'seen']) {
    if (key in d) check(isRecord(d[key]), key);
  }
  if ('reviews' in d) check(isRecord(d.reviews) || Array.isArray(d.reviews), 'reviews');
  if ('stripes' in d) check(validLevel(d.stripes), 'stripes');
  if (d.goals?.perWeek != null) check(Number.isInteger(d.goals.perWeek) && d.goals.perWeek >= 0 && d.goals.perWeek <= 100, 'weekly goal');
  for (const key of ['sessions', 'customMoves', 'taps', 'focus', 'focusArchive', 'promotions', 'comps', 'drillLog']) {
    if (!(key in d)) continue;
    check(Array.isArray(d[key]), key);
    const ids = new Set(key === 'customMoves' ? CURRICULUM.map(m => m.id) : []);
    for (const row of d[key]) {
      check(isRecord(row), key);
      if ('id' in row || ['sessions', 'customMoves', 'comps'].includes(key)) {
        check(validId(row.id) && !ids.has(row.id), key + ' ID or duplicate');
        ids.add(row.id);
      }
      if (['sessions', 'comps', 'promotions'].includes(key) || row.date != null) check(validDate(row.date), key + ' date');
    }
  }
  for (const [id, m] of Object.entries(d.moves)) {
    check(validId(id) && isRecord(m) && validLevel(m.state), 'move rating');
    validateRatings(id, m);
    validateCredit(m.credit);
    for (const key of ['link', 'notes']) check(m[key] == null || typeof m[key] === 'string', 'move ' + key);
  }
  for (const m of d.customMoves || []) check(typeof m.name === 'string' && typeof m.cat === 'string', 'custom move');
  for (const s of d.sessions) {
    validateSessionDetails(s);
    validateTiming(s);
    for (const key of ['minutes', 'spars', 'sparMins', 'mood']) check(s[key] == null || (Number.isFinite(s[key]) && s[key] >= 0), key);
    check(s.feel == null || validLevel(s.feel), 'roll assessment');
    for (const key of ['workOn', 'moves', 'partners']) {
      if (key in s) check(Array.isArray(s[key]) && s[key].every(x => typeof x === 'string'), key);
    }
    if ('positional' in s) check(Array.isArray(s.positional) && s.positional.every(isRecord), 'positional rounds');
    if ('rolls' in s) check(isRecord(s.rolls) && Object.values(s.rolls).every(isRecord), 'rolls');
    if ('focus' in s) check(isRecord(s.focus), 'focus');
    for (const key of ['notes', 'covered', 'workOnNote', 'injury', 'type']) check(s[key] == null || typeof s[key] === 'string', key);
  }
  for (const p of Object.values(d.gameplan || {})) check(isRecord(p) && (p.moves === undefined || Array.isArray(p.moves)), 'game plan');
  for (const c of d.comps || []) {
    for (const k of ['weighIns', 'matches']) if (k in c) check(Array.isArray(c[k]) && c[k].every(isRecord), k);
    if ('done' in c) check(isRecord(c.done), 'competition checklist');
  }
  for (const p of d.promotions || []) if (p.stripes != null) check(validLevel(p.stripes), 'promotion');
  for (const row of d.drillLog || []) if ('moves' in row) check(Array.isArray(row.moves), 'drills');
  for (const p of d.promotions || []) {
    const a=p.blueAssessment;
    if (a!=null) check(isRecord(a) && validDate(a.recorded) &&
      [a.coverage,a.points,a.upper].every(n=>Number.isFinite(n) && n>=0 && n<=100.00001) &&
      (a.index==null || (Number.isInteger(a.index) && a.index>=0 && a.index<=100)), 'archived assessment');
  }
  validateRoutes(d);
  return version;
}

// Historical fields stay intact even when no longer collected. Never infer
// discipline from attendance, version, or words in a training note.
function disciplineOf(s) {
  const value = s.discipline ?? s.gi;
  if (value === 'gi' || value === true) return 'gi';
  if (['nogi', 'no-gi', 'no_gi', false].includes(value)) return 'nogi';
  return 'unknown';
}

function migrate(input) {
  const version = validateBackup(input);
  const original = JSON.parse(JSON.stringify(input));
  const base = defaultState();
  if (version < 5) base.goals.perWeek = 2; // historic default
  const d = { ...base, ...original, beltStartedAt: original.beltStartedAt ?? original.startedAt ?? base.beltStartedAt };
  for (const k of ['settings', 'goals', 'profile', 'seen']) d[k] = { ...base[k], ...original[k] };
  // Old review arrays can contain retired records. Keep them by index
  // alongside the date-keyed notes so future exports retain both.
  if (Array.isArray(d.reviews)) d.reviews = { ...d.reviews };
  for (const m of [...CURRICULUM, ...d.customMoves]) {
    d.moves[m.id] ??= { state: 0, notes: '' };
    if (Object.hasOwn(CATEGORY_RENAMES, m.cat)) m.cat = CATEGORY_RENAMES[m.cat];
  }
  if (Object.hasOwn(CATEGORY_RENAMES, d.filter)) d.filter = CATEGORY_RENAMES[d.filter];
  for (const s of d.sessions) {
    if (version < 3) inferLegacySession(s);
    s.discipline ??= disciplineOf(s);
    for (const k of ['workOn', 'moves', 'partners', 'positional']) s[k] ??= [];
    s.focus ??= {};
    s.rolls ??= {};
    s.type ??= 'class';
    s.covered ??= s.taught || '';
    s.workOnNote ??= '';
    s.injury ??= '';
    for (const k of ['feel', 'mood', 'spars', 'sparMins', 'minutes']) s[k] ??= null;
  }
  const dates = new Map(d.sessions.map(s => [s.id, s.date]));
  for (const t of d.taps) {
    if (t.date == null) t.date = dates.get(t.sessionId) ?? (Number.isFinite(t.ts) ? toISODate(t.ts) : null);
  }
  for (const c of d.comps) {
    c.matches ??= [];
    c.weighIns ??= [];
    c.done ??= {};
  }
  d.schemaVersion = SCHEMA_VERSION;
  sortSessions(d);
  validateBackup(d);
  return d;
}

function sortSessions(d) {
  d.sessions.sort((x, y) => y.date.localeCompare(x.date) || y.id.localeCompare(x.id));
}

function prepareBackup(raw) {
  let parsed;
  try { parsed = JSON.parse(raw); }
  catch { throw new BackupError('Unreadable JSON. Try the original exported file.'); }
  return { version: parsed?.schemaVersion ?? 1, data: migrate(parsed) };
}

/* ---------- durable writes ---------- */
const UPGRADE_COPY = STORAGE_KEY + '_pre_v' + SCHEMA_VERSION;
const RESTORE_COPY = STORAGE_KEY + '_before_restore';
const STORAGE_HELP = 'Storage is full or blocked. Free space or enable site storage, then retry. Keep Mat Log site data.';
let storedRaw = null;
let startupError = null;

// Never recycle an earlier recovery point, including one from a previous app.
function preserveRaw(key, raw) {
  for (let n = 0; ; n++) {
    const slot = n ? key + '_' + n : key;
    const previous = localStorage.getItem(slot);
    if (previous === raw) return;
    if (previous !== null) continue;
    localStorage.setItem(slot, raw);
    if (localStorage.getItem(slot) !== raw) throw new BackupError(STORAGE_HELP);
    return;
  }
}

function writeState(next, snapshotKey) {
  if (startupError) throw new BackupError(startupError);
  const raw = JSON.stringify(next);
  validateBackup(JSON.parse(raw));
  if (localStorage.getItem(STORAGE_KEY) !== storedRaw) {
    throw new BackupError('Another window changed your log. Reload before saving.');
  }
  if (raw === storedRaw) return;
  // Phase 2 extends schema 5 without writing anything on a v5 read.
  // Retain the exact pre-catalogue copy on its first normal update.
  if (!snapshotKey && storedRaw && !JSON.parse(storedRaw).moves?.w01) snapshotKey = STORAGE_KEY + '_pre_phase2';
  if (snapshotKey && storedRaw !== null) preserveRaw(snapshotKey, storedRaw);
  // Web Storage setItem is atomic on failure. Never remove the old key first.
  localStorage.setItem(STORAGE_KEY, raw);
  storedRaw = raw;
}

function loadState() {
  try {
    storedRaw = localStorage.getItem(STORAGE_KEY);
    if (storedRaw === null) return defaultState();
    const { version, data } = prepareBackup(storedRaw);
    if (version < SCHEMA_VERSION) writeState(data, UPGRADE_COPY);
    return data;
  } catch (e) {
    startupError = e instanceof BackupError ? e.message : STORAGE_HELP;
    if (storedRaw !== null && e instanceof BackupError && e.message.startsWith('Unreadable')) {
      try { preserveRaw(STORAGE_KEY + '_unreadable', storedRaw); } catch { /* original is still in place */ }
    }
    return defaultState();
  }
}

let state = loadState();

function saveState() {
  try {
    writeState(state);
    return true;
  } catch (e) {
    if (!startupError) state = storedRaw === null ? defaultState() : prepareBackup(storedRaw).data;
    if (typeof alert === 'function') alert('Changes could not be saved. ' + (e instanceof BackupError ? e.message : STORAGE_HELP));
    return false;
  }
}

function restoreBackup(data) {
  const next = migrate(data);
  writeState(next, RESTORE_COPY);
  state = next;
}

function confirmUnknownSessions() {
  const next = { ...state, sessions: state.sessions.map(s => disciplineOf(s) === 'unknown'
    ? { ...s, ...(s.discipline !== 'unknown' ? { originalDiscipline: s.discipline } : {}), discipline: 'nogi' } : s) };
  writeState(next, RESTORE_COPY);
  state = next;
}

/* ---------- small lookups ---------- */
function getAllMoves() { return [...CURRICULUM, ...state.customMoves]; }
function moveById(id) { return getAllMoves().find(m => m.id === id); }
function moveState(id) { return state.moves[id]?.state ?? 0; }
function beltInfo(id = state.belt) { return BELTS.find(b => b.id === id) || BELTS[0]; }
function nextBelt() { return BELTS[BELTS.findIndex(b => b.id === state.belt) + 1] || null; }

/* Manual assessments. The current value stays in moves[id].state. An absent
   history means an undated baseline, never a fabricated event at import. */
function ratingKind(from, to, correction) {
  if (correction) return 'correction';
  if (!to) return 'reset';
  if (!from) return 'assessment';
  return to > from ? 'progress' : 'reassessment';
}

function validateRatings(id, move) {
  if (!('ratingHistory' in move)) return;
  check(Array.isArray(move.ratingHistory), 'rating history');
  let previous;
  for (const change of move.ratingHistory) {
    check(isRecord(change) && change.moveId === id && validDate(change.date)
      && validLevel(change.from) && validLevel(change.to) && change.from !== change.to
      && (previous === undefined || previous === change.from)
      && change.kind === ratingKind(change.from, change.to, change.kind === 'correction')
      && ['manual', 'session'].includes(change.source)
      && (change.sessionId == null || validId(change.sessionId)), 'rating change');
    previous = change.to;
  }
  check(previous === undefined || previous === move.state, 'current rating');
}

// Pure so a future session save can commit its explicit ratings in the same write.
function withRating(data, id, to, { correction = false, sessionId = null, date = todayISO() } = {}) {
  check(Object.hasOwn(data.moves, id) && validLevel(to) && validDate(date), 'rating');
  const move = data.moves[id];
  const from = move.state;
  if (from === to) return data;
  const change = {
    moveId: id, from, to, date, kind: ratingKind(from, to, correction),
    source: sessionId == null ? 'manual' : 'session',
    ...(sessionId == null ? {} : { sessionId }),
  };
  const updated = { ...move, state: to, ratingHistory: [...(move.ratingHistory || []), change] };
  return { ...data, moves: { ...data.moves, [id]: updated } };
}

function ratingHistory(id) { return state.moves[id]?.ratingHistory || []; }

function commitAssessment(next) {
  if (next === state) return;
  writeState(next);
  state = next;
}

// Undo retracts the last entry instead of recording an opposite achievement.
// A stale toast must never undo a newer assessment or a restored record.
function undoRating(change) {
  if (!change || ratingHistory(change.moveId).at(-1) !== change) return false;
  const id = change.moveId;
  const move = { ...state.moves[id], state: change.from, ratingHistory: ratingHistory(id).slice(0, -1) };
  commitAssessment({ ...state, moves: { ...state.moves, [id]: move } });
  return true;
}

function saveMoveDetails(id, notes, link) {
  const move = { ...state.moves[id], notes, link };
  commitAssessment({ ...state, moves: { ...state.moves, [id]: move } });
}
