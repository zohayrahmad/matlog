/* Session drafts are separate from saved training records. The only published
   changes are atomic replacements of the existing full-state storage key. */
const LOG_DRAFTS = STORAGE_KEY + '_session_drafts';
const ROLL_FEELS = { tough: 'Tough', mixed: 'Mixed', strong: 'Strong' };
const OPPONENTS = { newer: 'Newer', similar: 'Similar', higher: 'More experienced' };
const LOG_FIELDS = ['date', 'type', 'minutes', 'spars', 'roundsPartial', 'rollFeel', 'opponents', 'tapCoverage',
  'worked', 'workOn', 'workedNote', 'workOnNote', 'notes', 'covered', 'moves', 'liveMoves'];

function sessionTypeLabel(type) {
  return SESSION_TYPES.find(t => t.id === type)?.label || (type === 'private' ? 'Private' : type);
}

// Sessions are stored newest first. Ties favour the most recent value.
function usualValue(values) {
  if (!values.length) return null;
  const counts = new Map();
  values.forEach(v => counts.set(v, (counts.get(v) || 0) + 1));
  return [...counts].sort((a, b) => b[1] - a[1])[0][0];
}

function usualSessionType() {
  return usualValue(state.sessions.filter(s => disciplineOf(s) === 'nogi' &&
    SESSION_TYPES.some(t => t.id === s.type)).map(s => s.type)) || 'class';
}

function sessionSuggestions(type) {
  const recent = state.sessions.filter(s => s.type === type && disciplineOf(s) === 'nogi').slice(0, 5);
  const times = recent.map(s => s.minutes).filter(n => n > 0).sort((a, b) => a - b);
  const rounds = recent.filter(s => !s.roundsPartial).map(s => s.spars).filter(Number.isInteger);
  const mid = Math.floor(times.length / 2);
  return {
    minutes: times.length < 3 ? null : Math.round((times[mid] + times[Math.floor((times.length - 1) / 2)]) / 2),
    spars: rounds.length < 3 ? null : usualValue(rounds),
  };
}

function logId(prefix) {
  return prefix + '_' + Date.now() + '_' + (globalThis.crypto?.randomUUID?.() || Math.random().toString(36).slice(2));
}

function sessionVersion(id) {
  if (!id) return null;
  const session = state.sessions.find(s => s.id === id);
  if (!session) throw new BackupError('This session no longer exists.');
  return JSON.stringify([session, state.taps.filter(t => t.sessionId === id)]);
}

function newSessionDraft(id = null) {
  const original = state.sessions.find(s => s.id === id);
  const events = id ? state.taps.filter(t => t.sessionId === id) : [];
  const d = {
    kind: 'session', id, key: id ? 'edit:' + id : 'new', saveId: logId('ses'),
    version: sessionVersion(id), date: todayISO(), type: original?.type || usualSessionType(),
    rolls: original?.rolls || {}, minutes: null, spars: null, roundsPartial: false, rollFeel: null, opponents: [],
    tapCoverage: events.length ? 'partial' : null, taps: events.map(t => ({ ...t })),
    worked: [], workOn: [], workedNote: '', workOnNote: '', notes: '', covered: '',
    moves: [], liveMoves: [], ratings: {}, moveSearch: '', panels: {},
  };
  initTiming(d,original);
  if (original) {
    for (const key of LOG_FIELDS) {
      const value = original[key];
      if (value != null) d[key] = Array.isArray(value) ? [...value] : value;
    }
  }
  return d;
}

function readDrafts() {
  const raw = localStorage.getItem(LOG_DRAFTS);
  if (raw === null) return {};
  const saved = JSON.parse(raw);
  if (!isRecord(saved)) throw new BackupError('Cannot read session drafts.');
  return saved;
}

function storeDraft(d) {
  const drafts = readDrafts();
  const previous = drafts[d.key];
  if (previous && (previous.saveId !== d.saveId || previous.draftRevision !== d.draftRevision)) throw new BackupError('Another draft exists. Reopen the logger before continuing.');
  const draftRevision = (d.draftRevision || 0) + 1;
  drafts[d.key] = { ...d, draftRevision };
  localStorage.setItem(LOG_DRAFTS, JSON.stringify(drafts));
  d.draftRevision = draftRevision;
}

function forgetDraft(d) {
  const drafts = readDrafts();
  if (drafts[d.key]?.saveId !== d.saveId) return;
  if (drafts[d.key].draftRevision !== d.draftRevision) throw new BackupError('The draft changed in another window.');
  delete drafts[d.key];
  if (Object.keys(drafts).length) localStorage.setItem(LOG_DRAFTS, JSON.stringify(drafts));
  else localStorage.removeItem(LOG_DRAFTS);
}

function recoveredDraft(id = null) {
  const d = readDrafts()[id ? 'edit:' + id : 'new'];
  if (!d) return null;
  if (d.kind !== 'session' || d.id !== id || !validId(d.saveId) || !Array.isArray(d.taps) ||
      !isRecord(d.ratings) || !isRecord(d.panels) || !['worked','workOn','moves','opponents','liveMoves'].every(k => Array.isArray(d[k]))) {
    throw new BackupError('This draft cannot be opened. Your saved sessions are unchanged.');
  }
  // Phase 1 editing drafts omitted the grid. Inherit the original before
  // the first new tap so it cannot replace remembered rounds.
  if(!Object.hasOwn(d,'roundTiming'))initTiming(d,state.sessions.find(s=>s.id===id));
  const timing=d.roundTiming;
  if(timing!=null && (!isRecord(timing)||!Array.isArray(timing.extra)||![timing,...timing.extra].every((g,i)=>isRecord(g)
    &&Number.isSafeInteger(g.seconds)&&g.seconds>=0&&(!i||Number.isSafeInteger(g.count)&&g.count>=0)))){
    throw new BackupError('Cannot read the round lengths in this draft. Saved sessions are unchanged.');
  }
  d.rolls ??= state.sessions.find(s=>s.id===id)?.rolls || {};
  // A crash between saving and clearing the draft must not create a second log.
  if (state.sessions.some(s => s.id === d.saveId || s.logRevision === d.saveId)) {
    forgetDraft(d);
    return null;
  }
  return d;
}

function recordTap(d, dir, sub) {
  d.taps.push({ id: logId('tap'), dir, sub, sessionId: d.id || d.saveId, date: d.date });
  if (d.tapCoverage !== 'complete') d.tapCoverage = 'partial';
}

function removeTap(d, index) {
  d.taps.splice(index, 1);
  if (!d.taps.length) d.tapCoverage = null;
}

function tapText(coverage, events) {
  if (!events.length) return coverage === 'none' ? 'No taps' : '';
  const parts = [];
  for (const [dir, label] of [['out', 'for'], ['in', 'against']]) {
    const n = events.filter(t => t.dir === dir).length;
    if (n || coverage === 'complete') parts.push(n + ' ' + label);
  }
  return parts.join(' · ') + (coverage === 'complete' ? ' · All counted' : ' · Remembered only');
}

function roundText(s) {
  if (s.spars == null) return '';
  if (s.spars === 0) return 'No rolls';
  return s.spars + (s.roundsPartial ? '+ rounds' : s.spars === 1 ? ' round' : ' rounds');
}

function sessionSummary(s, events) {
  const counts = [s.minutes != null ? s.minutes + ' min' : '',
    roundText(s), timingText(s),
    ROLL_FEELS[s.rollFeel], recorded(s.rolls) && gridSummary(s), tapText(s.tapCoverage, events)];
  return counts.filter(Boolean).join(' · ');
}

function buildSessionUpdate(d) {
  if (!validDate(d.date)) throw new BackupError('Choose a session date.');
  if (d.version !== sessionVersion(d.id)) throw new BackupError('The saved session has changed. Discard this draft and reopen the entry.');
  const id = d.id || d.saveId;
  const original = state.sessions.find(s => s.id === id);
  if (!d.id && original) throw new BackupError('This session was already saved.');
  const s = original ? { ...original } : {
    id, discipline: 'nogi', rolls: {}, partners: [], positional: [], focus: {},
    sparMins: null, mood: null, feel: null, injury: '',
  };
  for (const k of LOG_FIELDS) s[k] = Array.isArray(d[k]) ? [...d[k]] : d[k];
  if (s.legacy && JSON.stringify(original.workOn) !== JSON.stringify(s.workOn)) {
    const selected = confirmedTags(original);
    s.confirmedStruggles = s.workOn.filter(tag => selected.includes(tag) || !original.workOn.includes(tag));
  }
  if (d.rolls) s.rolls = d.rolls;
  if(d.timingChanged || d.roundTiming && (s.spars!==original?.spars || s.minutes!==original?.minutes))
    applyTiming(d,s);
  if (gridConflict(s) && (!original || original.spars !== s.spars || JSON.stringify(s.rolls) !== JSON.stringify(original.rolls))) {
    throw new BackupError('More outcomes than rounds. Adjust the grid or update the total.');
  }
  s.logRevision = d.saveId;
  if (!s.spars) s.roundsPartial = false;
  if (s.spars === 0 && (s.rollFeel || s.opponents.length || d.taps.length || s.liveMoves.length) &&
      original?.spars !== 0) {
    throw new BackupError('Clear rolling details or change the round count.');
  }
  if (s.spars != null && (!Number.isInteger(s.spars) || s.spars < 0)) throw new BackupError('Check the number of rounds.');
  if (s.minutes != null && (!Number.isInteger(s.minutes) || s.minutes <= 0)) throw new BackupError('Enter whole minutes or leave duration blank.');
  if (d.taps.some(t => t.sessionId !== id)) throw new BackupError('These taps belong to a different session. Reopen the log.');
  if (d.taps.length && !['partial','complete'].includes(s.tapCoverage)) throw new BackupError('Check the tap count.');
  // Keep original events, IDs, timestamps and unknown fields through note-only edits.
  const taps = d.taps.map(t => original && original.date === s.date && state.taps.some(old => old.id && old.id === t.id)
    ? { ...t } : { ...t, date: s.date, sessionId: id });
  let next = {
    ...state,
    sessions: [s, ...state.sessions.filter(x => x.id !== id)],
    taps: [...state.taps.filter(t => t.sessionId !== id), ...taps],
  };
  sortSessions(next);
  for (const [moveId, rating] of Object.entries(d.ratings)) {
    if (!s.moves.includes(moveId)) continue;
    if (!moveById(moveId) || moveState(moveId) !== rating.before) {
      throw new BackupError('A technique rating changed. Review it under Techniques before saving.');
    }
    next = withRating(next, moveId, rating.to, { sessionId: id, correction: rating.correction });
  }
  return next;
}

function withoutSession(id) {
  const next = {
    ...state, sessions: state.sessions.filter(s => s.id !== id),
    taps: state.taps.filter(t => t.sessionId !== id), moves: { ...state.moves },
  };
  // A deliberate assessment is independent. Remove only the deleted log link.
  for (const [key, m] of Object.entries(state.moves)) {
    if (!m.ratingHistory?.some(c => c.sessionId === id)) continue;
    next.moves[key] = { ...m, ratingHistory: m.ratingHistory.map(c => {
      if (c.sessionId !== id) return c;
      const { sessionId, ...event } = c;
      return event;
    }) };
  }
  return next;
}

function commitSession(d, deleting = false) {
  const existing = readDrafts()[d.key];
  if (existing && (existing.saveId !== d.saveId || existing.draftRevision !== d.draftRevision)) {
    throw new BackupError('Another window changed this draft. Reopen the logger before saving.');
  }
  const before = state;
  if (deleting && (!d.id || sessionVersion(d.id) !== d.version)) throw new BackupError('Reopen this session before deleting.');
  const next = deleting ? withoutSession(d.id) : buildSessionUpdate(d);
  writeState(next);
  state = next;
  return () => {
    if (state !== next || JSON.stringify(state) !== storedRaw) throw new BackupError('The log changed. Reopen the session to edit it.');
    writeState(before);
    state = before;
  };
}
