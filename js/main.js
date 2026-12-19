/* =========================================================
   Mat Log: actions, input binding and startup
   ========================================================= */

function rerenderSheet() {
  const html = {
    session: sessionSheetHTML, move: moveSheetHTML, custom: customMoveSheetHTML,
    gp: gpSheetHTML, focus: focusSheetHTML, settings: settingsSheetHTML,
    drills: drillSheetHTML, comp: compSheetHTML, match: matchSheetHTML,
  }[draft.kind];
  if (html) refreshSheet(html());
}

const ACTIONS = {
  /* navigation */
  tab: el => {
    if (el.dataset.tab === 'skills') ui.skillsTab = 'library';
    show(el.dataset.tab);
  },
  go: el => show(el.dataset.to),
  'sheet-close': () => closeSheet(),

  /* session */
  'log-new': () => { draft = newSessionDraft(null); openSheet(sessionSheetHTML()); },
  'log-edit': el => { draft = newSessionDraft(el.dataset.id); openSheet(sessionSheetHTML()); },
  'save-session': () => saveSessionFromDraft(),
  'delete-session': () => {
    const id = draft.id;
    const snapshot = { sessions: state.sessions.slice(), taps: state.taps.slice() };
    state.sessions = state.sessions.filter(s => s.id !== id);
    state.taps = state.taps.filter(t => t.sessionId !== id);
    if (!save()) return; closeSheet(); renderScreen();
    toast('Session deleted', { label: 'Undo', fn: () => { state.sessions = snapshot.sessions; state.taps = snapshot.taps; if (!save()) return; renderScreen(); toast('Restored'); } });
  },

  /* generic draft edits */
  'd-set': el => {
    draft[el.dataset.k] = el.dataset.num ? Number(el.dataset.v) : el.dataset.v;
    rerenderSheet();
  },
  'd-toggle': el => {
    const arr = draft[el.dataset.k];
    const v = el.dataset.v;
    const i = arr.indexOf(v);
    if (i >= 0) arr.splice(i, 1); else arr.push(v);
    rerenderSheet();
  },
  'd-step': el => {
    const k = el.dataset.k;
    const min = el.dataset.min != null ? Number(el.dataset.min) : 0;
    const max = el.dataset.max != null ? Number(el.dataset.max) : 99;
    draft[k] = Math.min(max, Math.max(min, (draft[k] || 0) + Number(el.dataset.d)));
    rerenderSheet();
  },
  'd-focus': el => {
    const v = Number(el.dataset.v);
    if (v === 0) delete draft.focus[el.dataset.id]; else draft.focus[el.dataset.id] = v;
    rerenderSheet();
  },
  'd-tap': el => {
    const map = el.dataset.dir === 'in' ? draft.tapsIn : draft.tapsOut;
    map[el.dataset.sub] = (map[el.dataset.sub] || 0) + 1;
    rerenderSheet();
  },
  'd-tap-clear': () => { draft.tapsIn = {}; draft.tapsOut = {}; rerenderSheet(); },
  'd-more': () => { draft.more = !draft.more; rerenderSheet(); },
  'd-flag': el => { draft[el.dataset.k] = !draft[el.dataset.k]; rerenderSheet(); },
  'd-roll': el => {
    const l = el.dataset.l, r = el.dataset.r;
    draft.rolls[l] = draft.rolls[l] || {};
    draft.rolls[l][r] = (draft.rolls[l][r] || 0) + 1;
    haptic(); rerenderSheet();
  },
  'd-roll-clear': () => { draft.rolls = {}; rerenderSheet(); },
  'd-partner-add': () => addPartner(draft.partnerInput),
  'd-partner-pick': el => addPartner(el.dataset.v),
  'd-partner-rm': el => { draft.partners = draft.partners.filter(p => p !== el.dataset.v); rerenderSheet(); },
  'd-pos': el => {
    if (!draft.posPick) return;
    draft.positional.push({ pos: draft.posPick, result: el.dataset.r });
    haptic(); rerenderSheet();
  },
  'd-pos-rm': el => { draft.positional.splice(Number(el.dataset.i), 1); rerenderSheet(); },
  'voice-start': () => startVoice(),
  'voice-stop': () => stopVoice(),
  'voice-apply': () => { applyVoice(); rerenderSheet(); },
  'voice-close': () => { draft.voice = null; rerenderSheet(); },
  'd-addmove': el => { draft.moves.push(el.dataset.id); draft.moveSearch = ''; rerenderSheet(); },

  /* skills */
  'skills-tab': el => {
    ui.skillsTab = el.dataset.v;
    show('skills');
  },
  'lib-reset': () => {
    ui.libFilter = ui.libStage = 'all';
    ui.libSearch = '';
    renderScreen();
    window.scrollTo(0, 0);
  },
  'update-moves': () => { ui.skillsTab = 'library'; show('skills'); },
  'unrated-moves': () => {
    ui.skillsTab = 'library';
    ui.libStage = '0'; ui.libFilter = 'all'; ui.libSearch = ''; ui.libraryScroll = 0;
    show('skills');
  },
  'move-open': el => openMove(el.dataset.id),
  'move-pane': el => {
    if (!canLeaveMove()) return;
    openMove(draft.id, el.dataset.v);
  },
  'm-state': el => {
    if (draft?.kind !== 'move') return;
    const id = draft.id;
    const value = Number(el.dataset.v);
    if (moveState(id) === value) { closeSheet(); return; }
    const correction = !!$('[data-input="correction"]')?.checked;
    if (!tryAssessment(() => commitAssessment(withRating(state, id, value, { correction })))) return;
    const change = ratingHistory(id).at(-1);
    closeSheet();
    refreshRatings();
    toast(correction ? 'Rating corrected' : value ? STATE_LABELS[value] + ' saved' : 'Rating cleared',
      { label: 'Undo', fn: () => undoMove(change) });
  },
  'undo-rating': () => undoMove(ratingHistory(draft.id).at(-1)),
  'save-move': () => {
    const { id, notes, link } = draft;
    const url = link.trim();
    if (url && url !== state.moves[id].link) {
      try {
        if (!['http:', 'https:'].includes(new URL(url).protocol)) throw Error();
      } catch {
        const input = $('[data-bind="link"]');
        input.setCustomValidity('Enter a link starting with https:// or http://');
        input.reportValidity();
        input.oninput = () => input.setCustomValidity('');
        return;
      }
    }
    if (!tryAssessment(() => saveMoveDetails(id, notes, url))) return;
    closeSheet(true);
    refreshRatings();
    toast('Notes saved');
  },
  'delete-move': () => {
    if (!confirm('Delete this custom move, its notes and all its ratings?')) return;
    const id = draft.id;
    state.customMoves = state.customMoves.filter(m => m.id !== id);
    delete state.moves[id];
    Object.values(state.gameplan).forEach(p => { p.moves = (p.moves || []).filter(x => x !== id); });
    if (!save()) return;
    closeSheet(true); renderScreen(); toast('Deleted');
  },
  'custom-new': () => {
    draft = { kind: 'custom', name: '', cat: CATEGORIES.includes(ui.libFilter) ? ui.libFilter : CATEGORIES[1] };
    openSheet(customMoveSheetHTML());
  },
  'save-custom': () => {
    if (draft?.kind !== 'custom') return;
    const name = draft.name.trim();
    if (!name) { toast('Name required'); return; }
    const id = 'cm_' + Date.now();
    state.customMoves.push({ id, cat: draft.cat, name });
    state.moves[id] = { state: 0, notes: '' };
    if (!save()) return;
    refreshRatings();
    openMove(id);
  },

  /* game plan */
  'gp-open': el => {
    const cur = state.gameplan[el.dataset.id] || { moves: [], note: '' };
    draft = { kind: 'gp', pos: el.dataset.id, moves: [...(cur.moves || [])], note: cur.note || '' };
    openSheet(gpSheetHTML());
  },
  'save-gp': () => {
    state.gameplan[draft.pos] = { ...state.gameplan[draft.pos], moves: draft.moves.slice(0, 5), note: draft.note.trim() };
    if (!save()) return; closeSheet(); toast('Game plan saved'); renderScreen();
  },

  /* focus */
  'focus-new': () => {
    if (state.focus.length >= 3) { toast('Max 3. Archive one first.'); return; }
    draft = { kind: 'focus', id: null, theme: '', success: '' };
    openSheet(focusSheetHTML());
  },
  'focus-edit': el => {
    const f = state.focus.find(x => x.id === el.dataset.id);
    draft = { kind: 'focus', id: f.id, theme: f.theme, success: f.success || '' };
    openSheet(focusSheetHTML());
  },
  'save-focus': () => {
    const theme = draft.theme.trim();
    if (!theme) { toast('Add a focus'); return; }
    if (draft.id) Object.assign(state.focus.find(f => f.id === draft.id), { theme, success: draft.success.trim() });
    else state.focus.push({ id: 'f_' + Date.now(), theme, success: draft.success.trim(), attempts: 0, createdAt: Date.now() });
    if (!save()) return; closeSheet(); renderScreen();
  },
  'archive-focus': () => {
    const f = state.focus.find(x => x.id === draft.id);
    state.focusArchive.push({ ...f, archivedAt: Date.now(), stats: focusStats(f) });
    state.focus = state.focus.filter(x => x.id !== draft.id);
    if (!save()) return; closeSheet(); toast('Focus archived'); renderScreen();
  },

  /* goals */
  'ramp-up': () => {
    state.goals.perWeek = state.goals.rampTo;
    if (!save()) return; toast(`Target is now ${state.goals.perWeek}×/week`); renderScreen();
  },
  'ramp-later': () => { state.goals.rampDismissedAt = Date.now(); if (!save()) return; renderScreen(); },

  /* review */
  'review-mode': el => { ui.reviewMode = el.dataset.v; ui.reviewAnchor = todayISO(); renderScreen(); },
  'review-step': el => {
    const d = Number(el.dataset.d);
    ui.reviewAnchor = ui.reviewMode === 'week' ? addDays(weekStart(ui.reviewAnchor), 7 * d) : addMonths(monthStart(ui.reviewAnchor), d);
    if (ui.reviewAnchor > todayISO()) ui.reviewAnchor = todayISO();
    renderScreen();
  },

  /* settings */
  settings: () => {
    draft = {
      kind: 'settings', belt: state.belt, stripes: state.stripes, name: state.profile.name, gym: state.profile.gym,
      since: toISODate(state.beltStartedAt), started: toISODate(state.startedAt),
      perWeek: state.goals.perWeek, rampTo: state.goals.rampTo, theme: state.settings.theme,
    };
    openSheet(settingsSheetHTML());
  },
  'set-belt': el => {
    if (el.dataset.v !== draft.belt) {
      draft.stripes = 0;
      draft.since = el.dataset.v === state.belt ? toISODate(state.beltStartedAt) : todayISO();
    }
    draft.belt = el.dataset.v;
    rerenderSheet();
  },
  'save-settings': () => {
    const d = draft;
    const rankChanged = d.belt !== state.belt || d.stripes !== state.stripes;
    if (rankChanged) state.promotions.push({ date: d.belt !== state.belt && d.since ? d.since : todayISO(), belt: d.belt, stripes: d.stripes });
    state.belt = d.belt;
    state.stripes = d.stripes;
    if (d.since) state.beltStartedAt = fromISODate(d.since);
    if (d.started) state.startedAt = fromISODate(d.started);
    state.goals.perWeek = d.perWeek;
    state.goals.rampTo = Math.max(d.rampTo, d.perWeek);
    state.settings.theme = d.theme;
    state.profile.name = (d.name || '').trim();
    state.profile.gym = (d.gym || '').trim();
    if (!save()) return; applyTheme(); closeSheet();
    toast(rankChanged ? 'Rank updated' : 'Saved');
    renderScreen();
  },
  backup: () => exportData(),

  /* drills */
  'drills-open': () => openDrills(),
  'drills-mode': el => {
    if (draft.timerId) clearInterval(draft.timerId);
    draft = { kind: 'drills', mode: el.dataset.v, items: drillQueue(el.dataset.v), done: {}, active: null, left: 0, timerId: null };
    rerenderSheet();
  },
  'drill-start': el => startDrill(el.dataset.id),
  'drill-pause': () => {
    if (draft.timerId) { clearInterval(draft.timerId); draft.timerId = null; }
    else draft.timerId = setInterval(tickDrill, 1000);
    rerenderSheet();
  },
  'drill-done': el => {
    clearInterval(draft.timerId); draft.timerId = null;
    draft.done[el.dataset.id] = true; draft.active = null; haptic();
    rerenderSheet();
  },
  'drill-toggle': el => {
    if (draft.done[el.dataset.id]) delete draft.done[el.dataset.id]; else draft.done[el.dataset.id] = true;
    haptic(); rerenderSheet();
  },
  'drills-finish': () => {
    const done = draft.items.filter(i => draft.done[i.id]);
    if (!done.length) return;
    state.drillLog.push({ id: 'dr_' + Date.now(), date: todayISO(), mode: draft.mode, items: done.map(i => i.name), moves: [...new Set(done.flatMap(i => i.moves))] });
    if (!save()) return; closeSheet(); toast(`${done.length} drill${done.length > 1 ? 's' : ''} logged`); renderScreen();
  },

  /* competitions */
  'comp-new': () => {
    draft = { kind: 'comp', id: null, name: '', date: addDays(todayISO(), 42), division: '', weightLimit: '', notes: '' };
    openSheet(compSheetHTML());
  },
  'comp-open': el => { ui.compId = el.dataset.id; show('comp'); },
  'comp-edit': el => {
    const c = state.comps.find(x => x.id === el.dataset.id);
    draft = { kind: 'comp', id: c.id, name: c.name, date: c.date, division: c.division || '', weightLimit: c.weightLimit || '', notes: c.notes || '' };
    openSheet(compSheetHTML());
  },
  'comp-save': () => {
    const d = draft;
    if (!d.name.trim() || !d.date) { toast('Name and date needed'); return; }
    const fields = { name: d.name.trim(), date: d.date, division: d.division.trim(), weightLimit: Number(d.weightLimit) || null, notes: d.notes.trim() };
    if (d.id) Object.assign(state.comps.find(c => c.id === d.id), fields);
    else { const id = 'comp_' + Date.now(); state.comps.push({ id, ...fields, matches: [], weighIns: [], done: {} }); ui.compId = id; }
    if (!save()) return; closeSheet(); show('comp');
  },
  'comp-delete': () => {
    if (!confirm('Delete this competition and its matches?')) return;
    state.comps = state.comps.filter(c => c.id !== ui.compId);
    if (!save()) return; show('comps'); toast('Deleted');
  },
  'comp-task': el => {
    const c = state.comps.find(x => x.id === ui.compId);
    c.done[el.dataset.k] = !c.done[el.dataset.k];
    haptic(); if (!save()) return; renderScreen();
  },
  'weigh-add': () => {
    const kg = Number($('#weighIn').value);
    if (!kg) { toast('Enter a weight'); return; }
    const c = state.comps.find(x => x.id === ui.compId);
    c.weighIns = c.weighIns.filter(w => w.date !== todayISO());
    c.weighIns.push({ date: todayISO(), kg });
    if (!save()) return; renderScreen();
  },
  'match-new': () => { draft = { kind: 'match', i: null, result: 'win', method: 'sub', sub: null, score: '', opponent: '', notes: '' }; openSheet(matchSheetHTML()); },
  'match-edit': el => {
    const m = state.comps.find(x => x.id === ui.compId).matches[Number(el.dataset.i)];
    draft = { kind: 'match', i: Number(el.dataset.i), result: m.result, method: m.method, sub: m.sub || null, score: m.score || '', opponent: m.opponent || '', notes: m.notes || '' };
    openSheet(matchSheetHTML());
  },
  'match-save': () => {
    const c = state.comps.find(x => x.id === ui.compId);
    const d = draft;
    const m = { result: d.result, method: d.method, sub: d.method === 'sub' ? d.sub : null, score: d.score.trim(), opponent: d.opponent.trim(), notes: d.notes.trim() };
    if (d.i != null) c.matches[d.i] = { ...c.matches[d.i], ...m }; else c.matches.push(m);
    // a submission in competition is a tap too
    if (!save()) return; closeSheet(); toast('Match saved'); renderScreen();
  },
  'match-delete': () => {
    state.comps.find(x => x.id === ui.compId).matches.splice(draft.i, 1);
    if (!save()) return; closeSheet(); renderScreen();
  },
  'go-plan': () => { ui.skillsTab = 'plan'; show('skills'); },

  /* report */
  'report-print': () => window.print(),
  'report-share': async () => {
    const text = reportText();
    try {
      if (navigator.share) { await navigator.share({ title: 'Mat Log training report', text }); return; }
    } catch (e) { if (e && e.name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(text); toast('Copied to clipboard'); } catch (_) { toast('Sharing not available'); }
  },
  restore: () => importData(),
  'restore-confirm': finishRestore,
  'raw-download': downloadOriginal,
  retry: () => location.reload(),
  'recovery-preview': el => {
    try { previewRestore(localStorage.getItem(el.dataset.key)); }
    catch (err) { alert(err instanceof BackupError ? err.message : STORAGE_HELP); }
  },
  'confirm-nogi': () => {
    if (!confirm('Mark every unconfirmed session as no-gi? Known records stay unchanged.')) return;
    try { confirmUnknownSessions(); }
    catch (err) { alert(err instanceof BackupError ? err.message : STORAGE_HELP); return; }
    rerenderSheet();
    renderScreen();
    toast('Sessions confirmed');
  },
};

function openMove(id, pane = 'stage') {
  const cur = state.moves[id];
  if (!cur || !moveById(id)) return;
  draft = { kind: 'move', id, pane, notes: cur.notes || '', link: cur.link || '' };
  openSheet(moveSheetHTML());
  $('[data-act="move-pane"][aria-pressed="true"]').focus({ preventScroll: true });
}

function canLeaveMove() {
  if (draft?.kind !== 'move' || draft.pane !== 'notes') return true;
  const move = state.moves[draft.id];
  return (draft.notes === (move.notes || '') && draft.link === (move.link || '')) ||
    confirm('Discard unsaved notes and link?');
}

function tryAssessment(fn) {
  try { fn(); return true; }
  catch (err) { alert(err instanceof BackupError ? err.message : STORAGE_HELP); return false; }
}

function undoMove(change) {
  if (!tryAssessment(() => {
    if (!undoRating(change)) throw new BackupError('This rating has changed. Check its history.');
  })) return;
  if (draft?.kind === 'move') openMove(change.moveId, 'history');
  refreshRatings();
  toast('Rating undone');
}

function refreshRatings() {
  if (ui.screen !== 'skills' || ui.skillsTab !== 'library') { renderScreen(); return; }
  const focused = document.activeElement?.dataset.id;
  const top = window.scrollY;
  $('#libraryOverview').innerHTML = libraryOverviewHTML();
  $('#libList').innerHTML = libListHTML();
  window.scrollTo(0, top);
  if (focused) {
    const row = [...document.querySelectorAll('.move-row')].find(b => b.dataset.id === focused);
    (row || $('[data-filter="libStage"]')).focus({ preventScroll: true });
  }
}

function scrollToLibrary() {
  const tools = $('#libraryOverview');
  if (tools) window.scrollBy(0, Math.min(0, tools.getBoundingClientRect().bottom - $('.app-header').offsetHeight));
}

document.addEventListener('change', e => {
  const key = e.target.dataset.filter;
  if (key !== 'libFilter' && key !== 'libStage') return;
  ui[key] = e.target.value;
  const top = window.scrollY;
  renderScreen();
  window.scrollTo(0, top);
  scrollToLibrary();
  $('[data-filter="' + key + '"]').focus({ preventScroll: true });
});


function addPartner(name) {
  const n = (name || '').trim().replace(/\s+/g, ' ');
  if (!n) return;
  const existing = partnerList().find(p => p.toLowerCase() === n.toLowerCase()) || capitalize(n);
  if (!draft.partners.includes(existing)) draft.partners.push(existing);
  draft.partnerInput = '';
  rerenderSheet();
}

/* ---------- backup / restore ---------- */
async function exportData() {
  const name = `matlog-backup-${todayISO()}.json`;
  const json = JSON.stringify(state, null, 2);
  const markDone = () => { state.lastBackupAt = Date.now(); if (!save()) return; toast('Backed up'); if (draft?.kind === 'settings') rerenderSheet(); };
  try {
    const file = new File([json], name, { type: 'application/json' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({ files: [file], title: 'Mat Log backup' });
      markDone();
      return;
    }
  } catch (e) {
    if (e && e.name === 'AbortError') return;
  }
  const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url; a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  markDone();
}

function importData() {
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = '.json,application/json';
  input.onchange = async () => {
    const file = input.files[0];
    if (!file) return;
    try { previewRestore(await file.text()); }
    catch (err) { alert(err instanceof BackupError ? err.message : 'Could not read this file. Try another backup.'); }
  };
  input.click();
}

function previewRestore(raw) {
  const { version, data } = prepareBackup(raw);
  const known = new Set([...CURRICULUM, ...data.customMoves].map(m => m.id));
  const ids = new Set([...Object.keys(state.moves), ...Object.keys(data.moves)]);
  const changed = [...ids].filter(id => moveState(id) !== (data.moves[id]?.state ?? 0)).length;
  const missing = Object.keys(data.moves).filter(id => !known.has(id)).length;
  const uncertain = data.sessions.filter(s => disciplineOf(s) === 'unknown').length;
  const undated = data.taps.filter(t => !t.date).length;
  const rows = [
    ['Sessions', d => d.sessions.length],
    ['Taps', d => d.taps.length],
    ['Rated moves', d => Object.values(d.moves).filter(m => m.state > 0).length],
    ['Rating changes', d => Object.values(d.moves).reduce((n, m) => n + (m.ratingHistory?.length || 0), 0)],
    ['Custom moves', d => d.customMoves.length],
    ['Competitions', d => d.comps.length],
    ['Promotions', d => d.promotions.length],
  ];
  draft = { kind: 'restore', data };
  openSheet(`<div class="restore-panel">
    <div class="eyebrow">Mat Log · Backup v${version}</div>
    <h2 class="sheet-title">Review backup</h2>
    <p>This replaces all records and settings on this device. A local copy of your current save will be kept.</p>
    <table><thead><tr><th>Records</th><th>Device</th><th>Backup</th></tr></thead>
    <tbody>${rows.map(([name, count]) => `<tr><th>${name}</th><td>${count(state)}</td><td>${count(data)}</td></tr>`).join('')}</tbody></table>
    <p><b>${changed} rating${changed === 1 ? '' : 's'} would change.</b> All five levels keep their values. Undated ratings stay undated.</p>
    ${uncertain ? `<p>${uncertain} session${uncertain === 1 ? ' has' : 's have'} unconfirmed discipline. Review in Settings.</p>` : ''}
    ${missing ? `<p>${missing} unlisted move${missing === 1 ? '' : 's'} will be preserved.</p>` : ''}
    ${undated ? `<p>${undated} tap${undated === 1 ? ' has' : 's have'} no known date.</p>` : ''}
    <div class="sheet-actions">
      <button class="btn ghost" data-act="sheet-close">Cancel</button>
      <button class="btn" data-act="restore-confirm">Replace data</button>
    </div></div>`);
}

function finishRestore() {
  if (draft?.kind !== 'restore') return;
  try { restoreBackup(draft.data); }
  catch (err) { alert(err instanceof BackupError ? err.message : STORAGE_HELP); return; }
  clearTimeout(reviewSaveTimer);
  closeSheet();
  applyTheme();
  ui.libFilter = ui.libStage = 'all';
  ui.libSearch = '';
  ui.libraryScroll = 0;
  show('home');
  toast('Backup restored');
}

function recoveryOptions() {
  const unknown = state.sessions.filter(s => disciplineOf(s) === 'unknown').length;
  let options = '';
  for (const [key, label] of [[UPGRADE_COPY, 'Before upgrade'], [RESTORE_COPY, 'Before replacement']]) {
    for (let n = 0; ; n++) {
      const slot = n ? key + '_' + n : key;
      if (localStorage.getItem(slot) === null) break;
      options += `<button class="btn ghost block" data-act="recovery-preview" data-key="${slot}">${label} · Copy ${n + 1}</button>`;
    }
  }
  return `${unknown ? `<p>${unknown} session${unknown === 1 ? ' has' : 's have'} no confirmed discipline. Only confirm if all were no-gi.</p>
    <button class="btn ghost block" data-act="confirm-nogi">Confirm ${unknown} as no-gi</button>` : ''}
    ${options ? `<details class="recovery"><summary>Review local recovery copies</summary>${options}</details>` : ''}`;
}

function showRecovery() {
  $('nav.tabs').hidden = true;
  $('nav.tabs').style.display = 'none';
  $('.app').innerHTML = `<main class="restore-panel" role="alert">
    <h1>Save protected</h1><p>${escapeHtml(startupError)}</p>
    <p>Your original data has not been replaced. Keep a copy before changing browser settings. Do not clear site data.</p>
    ${storedRaw !== null ? '<button class="btn block" data-act="raw-download">Download original</button>' : ''}
    <button class="btn ghost block" data-act="retry">Retry</button></main>`;
}

function downloadOriginal() {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([storedRaw], { type: 'application/json' }));
  a.download = 'matlog-original-' + todayISO() + '.json';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

/* ---------- event wiring ---------- */
document.addEventListener('click', e => {
  const el = e.target.closest('[data-act]');
  if (el && ACTIONS[el.dataset.act]) {
    e.preventDefault();
    ACTIONS[el.dataset.act](el, e);
    return;
  }
  const tipEl = e.target.closest('[data-tip]');
  if (tipEl) showTip(tipEl);
});
document.addEventListener('pointerover', e => {
  if (e.pointerType !== 'mouse') return;
  const tipEl = e.target.closest('[data-tip]');
  if (tipEl) showTip(tipEl);
});

let reviewSaveTimer;
document.addEventListener('input', e => {
  const el = e.target;
  if (el.dataset.bindVoice && draft?.voice) { draft.voice.text = el.value; return; }
  if (el.dataset.bind && draft) {
    draft[el.dataset.bind] = el.dataset.num ? (Number(el.value) || 0) : el.value;
    // minutes typed by hand: update the chips without stealing focus
    if (el.dataset.bind === 'minutes') {
      document.querySelectorAll('[data-k="minutes"]').forEach(c => c.classList.toggle('on', Number(c.dataset.v) === draft.minutes));
    }
    if (el.dataset.bind === 'date') {
      document.querySelectorAll('[data-k="date"]').forEach(c => c.classList.toggle('on', c.dataset.v === draft.date));
    }
    return;
  }
  switch (el.dataset.input) {
    case 'move-search':
      draft.moveSearch = el.value;
      $('#moveResults').innerHTML = moveResultsHTML();
      break;
    case 'log-search':
      ui.logSearch = el.value;
      $('#logList').innerHTML = logListHTML();
      break;
    case 'lib-search':
      ui.libSearch = el.value;
      $('#libList').innerHTML = libListHTML();
      scrollToLibrary();
      break;
    case 'review-note':
      state.reviews[el.dataset.key] = { ...(state.reviews[el.dataset.key] || {}), note: el.value, updatedAt: Date.now() };
      clearTimeout(reviewSaveTimer);
      reviewSaveTimer = setTimeout(save, 400);
      break;
  }
});
$('#sheetBg').addEventListener('click', e => { if (e.target.id === 'sheetBg') closeSheet(); });
document.addEventListener('keydown', e => {
  if (e.key === 'Tab' && $('#sheetBg').classList.contains('open')) {
    const targets = [...document.querySelectorAll('#sheetBody button, #sheetBody a, #sheetBody input, #sheetBody select, #sheetBody textarea, #sheetBody summary')]
      .filter(el => !el.disabled && el.getClientRects().length);
    const first = targets[0], last = targets.at(-1);
    if (first && e.shiftKey && [first, $('.sheet')].includes(document.activeElement)) { e.preventDefault(); last.focus(); }
    else if (first && !e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }
  if (e.key === 'Escape' && $('#sheetBg').classList.contains('open')) closeSheet();
  if (e.key === 'Enter' && e.target.dataset?.bind === 'partnerInput') { e.preventDefault(); addPartner(draft.partnerInput); }
});
window.addEventListener('scroll', () => $('#tip').classList.remove('show'), { passive: true });

/* ---------- startup ---------- */
applyTheme();
if (window.matchMedia) {
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', () => { if (!startupError) renderScreen(); });
}
if (startupError) showRecovery();
else {
  history.replaceState({ screen: 'home', plan: false }, '');
  show('home');
}

// Re-render when the app comes back to the foreground (dates, streaks move on).
document.addEventListener('visibilitychange', () => {
  if (!startupError && document.visibilityState === 'visible' && !$('#sheetBg').classList.contains('open')) renderScreen();
});

if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}
