/* One sheet, with optional sections. Draft changes never update analytics. */
function openSession(id = null, date = null) {
  let recovered;
  try { recovered = recoveredDraft(id); }
  catch (err) {
    alert(err instanceof BackupError ? err.message : 'Cannot load drafts. Keep site data and enable storage.');
    return;
  }
  draft = recovered || newSessionDraft(id);
  if (date && !recovered) draft.date = date;
  if (date && recovered && recovered.date !== date) toast('Resuming your existing draft');
  draft.recovered = !!recovered;
  openSheet(sessionSheetHTML());
  fitLogger();
  if (date && !recovered) rememberLog();
}

function rememberLog() {
  const status = $('#draftStatus');
  try {
    storeDraft(draft);
    status.textContent = 'Draft saved';
    draft.unsaved = false;
  } catch (err) {
    draft.unsaved = true;
    status.textContent = 'Draft not saved';
    status.title = err instanceof BackupError ? err.message : STORAGE_HELP;
  }
  status.classList.toggle('failed', draft.unsaved);
}

function discardLog() {
  if (draft?.kind !== 'session' || !confirm('Discard these unsaved changes?')) return;
  try { forgetDraft(draft); }
  catch { alert(STORAGE_HELP); return; }
  closeSheet(true);
}

function logButton(key, value, label, selected = false, extra = '') {
  return `<button type="button" data-act="log-choice" data-key="${key}" data-val="${escapeHtml(value)}"
    class="log-option ${extra}" aria-pressed="${selected}">${escapeHtml(label)}</button>`;
}

function partialRoundsOption() {
  return draft.spars > 0 ? logButton('roundsPartial', 'partial', 'Partial count', draft.roundsPartial) : '';
}

function numberRow(key, label, choices, suggestion) {
  const value = draft[key];
  const suggested = suggestion != null && value == null;
  const unit = key === 'minutes' ? 'min' : 'rounds';
  if (suggested && !choices.includes(suggestion)) {
    choices[choices.length - 1] = suggestion;
    choices.sort((a,b) => a - b);
  }
  return `<div class="quantity" data-quantity="${key}">
    <div class="log-label">${label} <span class="suggestion">${suggested ? 'Suggested · ' + suggestion + ' ' + unit : ''}</span>${key === 'spars' ? `<span id="partialRounds">${partialRoundsOption()}</span>` : ''}</div>
    <div class="quantity-items">
      ${choices.map(n => logButton(key, n, n === 0 ? 'None' : String(n), value === n,
        suggested && suggestion === n ? 'suggested' : '')).join('')}
      <input type="number" min="${key === 'minutes' ? 1 : 0}" inputmode="numeric" step="1"
        data-field="${key}" value="${value != null && !choices.includes(value) ? value : ''}"
        placeholder="Other" aria-label="Custom ${unit}">
    </div>
  </div>`;
}

function logPanel(key, icon, title, summary, content) {
  const expanded = !!draft.panels[key];
  return `<section class="log-section">
    <button class="log-disclosure" data-act="log-panel" data-panel="${key}" aria-expanded="${expanded}">
      <svg class="panel-icon" viewBox="0 0 24 24" aria-hidden="true">${icon}</svg>
      <span>${title}</span><small>${escapeHtml(summary)}</small>${ICON.chev}
    </button>
    ${expanded ? `<div class="log-inner">${content()}</div>` : ''}
  </section>`;
}

function rollingHTML() {
  const d = draft;
  if (d.spars === 0 && !recorded(d.rolls)) return '<p class="no-rolls">No rolls recorded. You can still add notes and techniques.</p>';
  const oldFeel = state.sessions.find(s => s.id === d.id)?.feel;
  const beltCount = d.opponents.filter(level => BELTS.some(b => b.id === level)).length;
  return `${logPanel('matrix','<path d="M3 3h18v18H3zM3 9h18M3 15h18M9 3v18m6-18v18"/>','Rolling table',d.panels.matrix?'':recorded(d.rolls)?gridSummary(d):'Optional',matrixHTML)}
    <div class="log-label partner-label">Partner mix
    <button class="text-action belt-toggle" data-act="log-panel" data-panel="belts" aria-expanded="${!!d.panels.belts}">
      ${d.panels.belts ? 'Hide belts' : 'Choose belts'}${beltCount ? ' · ' + beltCount + ' selected' : ''} ${ICON.chev}
    </button></div>
    <div class="log-options opponents">
      ${Object.entries(OPPONENTS).map(([v, label]) => logButton('opponents', v, label, d.opponents.includes(v) || recorded(d.rolls,[v==='similar'?'peer':v])>0)).join('')}
    </div>
    ${d.panels.belts ? `<div class="log-options belt-options">${BELTS.map(b => logButton('opponents', b.id, b.name, d.opponents.includes(b.id))).join('')}</div>` : ''}
    <div class="log-label">How did the rolls feel?${oldFeel && !d.rollFeel ? `<span>Previously · ${FEEL[oldFeel].label}</span>` : ''}</div>
    <div class="log-options feel-choices">
      ${Object.entries(ROLL_FEELS).map(([v, label]) => logButton('rollFeel', v, label, d.rollFeel === v)).join('')}
    </div>
    ${logPanel('taps', '<path d="M3 7h17l-4-4m5 14H4l4 4"/>', 'Taps', d.taps.length || (d.tapCoverage === 'none' ? 'None' : ''), tapPanel)}
  `;
}

function tapPanel() {
  const d = draft;
  const recent = [...state.taps].filter(t => t.date && t.sessionId !== d.id)
    .sort((a,b) => b.date.localeCompare(a.date)).map(t => normalizeSub(t.sub));
  const options = [...new Set([...recent, ...COMMON_SUBS.map(c => c.id)])].filter(id => id !== 'unnamed');
  return `<div class="tap-modes">
    ${logButton('tapCoverage','none','None',d.tapCoverage === 'none')}
    ${logButton('tapCoverage','partial','Remembered',!d.tapCoverage || d.tapCoverage === 'partial')}
    ${logButton('tapCoverage','complete','All counted',d.tapCoverage === 'complete')}
  </div>
  <p class="log-help">${d.tapCoverage === 'none' ? 'No taps for or against.' : d.tapCoverage === 'complete'
    ? 'Include every tap. Choose None if there were no taps.' : 'Only add what you remember. Missing details stay unknown.'}</p>
  ${['out','in'].map(dir => {
    const label = dir === 'out' ? 'For' : 'Against';
    const list = d.taps.map((t,i) => ({ ...t, i })).filter(t => t.dir === dir);
    return `<div class="tap-block">
      <div class="log-label">${label}<span>${list.length ? list.length + ' recorded' : ''}</span></div>
      <div class="log-options">
        ${options.slice(0, 3).map(sub => logButton(dir,sub,'+ ' + subLabel(sub))).join('')}
        <label class="tap-more">More ${ICON.chev}
          <select data-tap="${dir}" aria-label="More taps ${label.toLowerCase()}">
            <option value="">Select a submission</option>
            ${options.slice(3).map(sub => `<option value="${sub}">${subLabel(sub)}</option>`).join('')}
          </select>
        </label>
        ${logButton(dir,'unnamed','+ Unnamed')}
      </div>
      ${list.map(({ i, sub }) => `<div class="tap-event">
        <span>${escapeHtml(sub === 'unnamed' ? 'Unnamed tap' : normalizeSub(sub) === 'other' && sub !== 'other' ? sub || 'Other' : subLabel(normalizeSub(sub)))}</span>
        ${sub === 'unnamed' ? `<label class="tap-more">Name tap<select data-name-tap="${i}" aria-label="Name tap">
          <option value="">Choose a technique</option>${options.map(v => `<option value="${v}">${subLabel(v)}</option>`).join('')}
        </select></label>` : ''}
        ${logButton('removeTap', i, 'Remove')}
      </div>`).join('')}
    </div>`;
  }).join('')}`;
}

function reflectionPanel() {
  return [['worked','What worked?','workedNote'], ['workOn','What was difficult?','workOnNote']].map(([key,label,note]) =>
    `<div class="reflection">
      <div class="log-label">${label}</div>
      <div class="log-options">
        ${WORK_TAGS.filter((tag,i) => i < 5 || draft.panels[key] || draft[key].includes(tag.id)).map(t =>
          logButton(key,t.id,t.label,draft[key].includes(t.id))).join('')}
        <button class="text-action" data-act="log-panel" data-panel="${key}">${draft.panels[key] ? 'Show less' : 'All areas'}</button>
      </div>
      <textarea data-field="${note}" rows="2" aria-label="${label}" placeholder="Add a detail">${escapeHtml(draft[note])}</textarea>
    </div>`
  ).join('') + `<label class="log-label" for="logNotes">One thing to remember</label>
    <textarea id="logNotes" rows="2" data-field="notes" placeholder="A cue or a correction">${escapeHtml(draft.notes)}</textarea>
    <label class="log-label" for="logCovered">Class topic</label>
    <input type="text" id="logCovered" data-field="covered" value="${escapeHtml(draft.covered)}" placeholder="What you practised">`;
}

function logMoveResults() {
  const terms = draft.moveSearch.trim().toLowerCase().split(/\s+/);
  const moves = getAllMoves().filter(m => !draft.moves.includes(m.id) &&
    terms.every(q => (m.name + ' ' + m.cat).toLowerCase().includes(q))).slice(0,6);
  return moves.map(m => logButton('attach', m.id, '+ ' + m.name)).join('') || '<p>No matching techniques</p>';
}

function techniquesPanel() {
  return `<p class="log-help">Attaching a technique or marking live use leaves your rating unchanged.</p>
    ${draft.moves.map(id => {
      const m = moveById(id);
      const rating = draft.ratings[id];
      return `<div class="session-move">
        <div class="row between"><b>${escapeHtml(m?.name || id)}</b>${logButton('detach', id, 'Remove')}</div>
        ${m ? `<div class="move-controls">
          ${draft.spars !== 0 ? logButton('liveMoves', id, 'Worked live', draft.liveMoves.includes(id)) : ''}
          <label class="log-select">
            <select data-rating="${escapeHtml(id)}" aria-label="Update rating for ${escapeHtml(m.name)}">
              <option value="">Keep · ${STATE_LABELS[moveState(id)]}</option>
              ${STATE_LABELS.map((name,n) => `<option value="${n}" ${rating?.to === n ? 'selected' : ''}>${name}</option>`).join('')}
            </select>${ICON.chev}
          </label>
        </div>
        ${rating ? `<label class="correction"><input type="checkbox" data-correction="${escapeHtml(id)}" ${rating.correction ? 'checked' : ''}>Correction</label>` : ''}` : ''}
      </div>`;
    }).join('')}
    <input type="search" data-field="moveSearch" value="${escapeHtml(draft.moveSearch)}" placeholder="Find a technique" aria-label="Find a technique">
    <div id="logResults">${logMoveResults()}</div>`;
}

function sessionSheetHTML() {
  const d = draft;
  const suggested = d.id ? {} : sessionSuggestions(d.type);
  const types = [...SESSION_TYPES];
  if (!types.some(t => t.id === d.type)) types.push({ id:d.type, label:sessionTypeLabel(d.type) });
  const reflectionCount = d.worked.length + d.workOn.length;
  const dateText = d.date === todayISO() ? 'Today' : d.date === addDays(todayISO(), -1) ? 'Yesterday' : validDate(d.date) ? formatDate(d.date,{day:'numeric',month:'short',year:'numeric'}) : 'Choose date';
  return `<div class="logger">
    <header class="logger-head">
      <div><h2 class="sheet-title">${d.id ? 'Edit session' : 'Log session'}</h2>
        <span id="draftStatus" role="status">${d.unsaved ? 'Draft not saved' : d.recovered ? 'Draft saved' : 'Details optional'}</span>
      </div>
      <button class="icon-btn" data-act="sheet-close" aria-label="Close and keep draft"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button>
    </header>
    <div class="log-scroll">
      ${d.recovered ? '<div class="recovered">Resumed your saved draft</div>' : ''}
      <div class="log-basics">
        <label class="log-date">${ICON.log}<span>${dateText}</span>
          <input type="date" data-field="date" aria-label="Session date" value="${escapeHtml(d.date)}">
        </label>
        <label class="log-select"><select data-field="type" aria-label="Session format">
          ${types.map(t => `<option value="${escapeHtml(t.id)}" ${t.id === d.type ? 'selected' : ''}>${escapeHtml(t.label)}</option>`).join('')}
        </select>${ICON.chev}</label>
      </div>
      ${numberRow('minutes','Duration · min',[45,60,75,90],suggested.minutes)}
      ${numberRow('spars','Live rounds',[0,3,4,5,6],suggested.spars)}
      <div id="lengthPanel">${lengthHTML()}</div>
      <div id="rolling">${rollingHTML()}</div>
      ${logPanel('reflection','<path d="M5 4h14v16H5zM9 9h6M9 13h4"/>','Reflection',reflectionCount || (d.notes || d.workedNote || d.workOnNote || d.covered ? 'Notes' : 'Worked · Struggled'),reflectionPanel)}
      ${logPanel('techniques','<path d="m12 3 10 5-10 5L2 8zM2 12l10 5 10-5M2 16l10 5 10-5"/>','Techniques',d.moves.length || 'Attach or rate',techniquesPanel)}
      ${d.id ? '<button class="delete-log text-action" data-act="delete-session">Delete session</button>' : ''}
    </div>
    <footer class="log-footer">
      <button class="text-action" data-act="discard-session">${d.id ? 'Discard edits' : 'Discard draft'}</button>
      <button class="btn accent block" data-act="save-session">${d.id ? 'Save changes' : 'Save session'}</button>
    </footer>
  </div>`;
}

function updateLog(panel) {
  const scroll = $('.log-scroll');
  const top = scroll.scrollTop;
  const current = document.activeElement;
  const key = current?.dataset;
  const trigger = key?.key != null ? ['key','val'] : ['mode','panel','field','rating','correction'].filter(k => key?.[k] != null);
  $('#sheetBody').innerHTML = sessionSheetHTML();
  const next = $('.log-scroll');
  next.scrollTop = top;
  if (trigger.length) {
    const target = [...next.querySelectorAll('button,select,input')].find(el => trigger.every(k => el.dataset[k] === key[k]));
    target?.focus({ preventScroll:true });
  }
  if (panel && draft.panels[panel]) {
    const button = [...next.querySelectorAll('[data-panel]')].find(el => el.dataset.panel === panel);
    if (button) next.scrollTop += button.getBoundingClientRect().top - next.getBoundingClientRect().top;
  }
  rememberLog();
}

function toggleLogPanel(key) {
  draft.panels[key] = !draft.panels[key];
  updateLog(['matrix','reflection','techniques','taps'].includes(key) ? key : null);
}

function changeRoundCount(value) {
  const d = draft;
  if (value === 0 && recorded(d.rolls)) {
    alert('Clear recorded outcomes in the rolling table before selecting None.');
    return;
  }
  if (value === 0 && d.spars !== 0 && (d.rollFeel || d.taps.length || d.opponents.length || d.liveMoves.length)) {
    if (!confirm('No rolls will clear partners, roll feel, live tags and taps from this draft. Continue?')) return;
    d.rollFeel = null;
    d.opponents = [];
    d.taps = [];
    d.tapCoverage = null;
    d.liveMoves = [];
  }
  if (!value) d.roundsPartial = false;
  if(value===0 && d.roundTiming){d.roundTiming=null;d.lengthLegacy=false;d.customLength=false;d.timingChanged=true;}
  d.spars = value;
}

function logChoice(el) {
  const { key, val } = el.dataset;
  const d = draft;
  if (d?.kind !== 'session') return;
  switch (key) {
    case 'minutes': d.minutes = d.minutes === Number(val) ? null : Number(val); break;
    case 'spars': changeRoundCount(d.spars === Number(val) ? null : Number(val)); break;
    case 'opponents':
      if (recorded(d.rolls,[val==='similar'?'peer':val])) { toast('Included from rolling table'); return; }
      // fall through
    case 'worked': case 'workOn': case 'liveMoves':
      d[key] = d[key].includes(val) ? d[key].filter(x => x !== val) : [...d[key], val];
      break;
    case 'roundsPartial': d.roundsPartial = !d.roundsPartial; break;
    case 'rollFeel': d.rollFeel = d.rollFeel === val ? null : val; break;
    case 'out': case 'in': recordTap(d, key, val); break;
    case 'removeTap': removeTap(d, Number(val)); break;
    case 'tapCoverage':
      if (val === 'none' && d.taps.length) {
        if (!confirm('Remove the taps from this session?')) return;
        d.taps = [];
      }
      d.tapCoverage = d.tapCoverage === val ? null : val;
      break;
    case 'attach':
      if (!d.moves.includes(val)) d.moves.push(val);
      d.moveSearch = '';
      break;
    case 'detach':
      d.moves = d.moves.filter(x => x !== val);
      d.liveMoves = d.liveMoves.filter(x => x !== val);
      delete d.ratings[val];
      break;
  }
  updateLog();
}

function logInput(el) {
  if(el.dataset.time)return lengthInput(el);
  const { field, tap, nameTap, rating, correction } = el.dataset;
  const d = draft;
  if (tap && el.value) recordTap(d, tap, el.value);
  else if (nameTap != null && el.value) d.taps[Number(nameTap)].sub = el.value;
  else if (rating) {
    const before = moveState(rating);
    if (el.value === '' || Number(el.value) === before) delete d.ratings[rating];
    else d.ratings[rating] = { before, to: Number(el.value), correction: !!d.ratings[rating]?.correction };
  } else if (correction) {
    d.ratings[correction].correction = el.checked;
    rememberLog();
    return;
  } else if (field === 'date' || field === 'type') d[field] = el.value;
  else if (field === 'minutes' || field === 'spars') {
    const value = el.value === '' ? null : Number(el.value);
    if (field === 'spars') {
      const old = d.spars;
      changeRoundCount(value);
      if (d.spars !== value) { el.value = old ?? ''; return; }
      $('#partialRounds').innerHTML = partialRoundsOption();
      $('#lengthPanel').innerHTML=lengthHTML();
      if (old === 0 || value === 0 || recorded(d.rolls)) {
        $('#rolling').innerHTML = rollingHTML();
        if (d.panels.techniques) $('[data-panel="techniques"]').nextElementSibling.innerHTML = techniquesPanel();
      }
    } else {
      d.minutes = value;
      if($('#liveCalc'))$('#liveCalc').textContent=timingFeedback(d);
    }
    const group = el.closest('.quantity');
    group.querySelectorAll('.quantity-items .log-option').forEach(b => {
      b.classList.remove('suggested'); b.setAttribute('aria-pressed', 'false');
    });
    $('.suggestion', group).textContent = '';
    rememberLog();
    return;
  } else if (field) {
    d[field] = el.value;
    if (field === 'moveSearch') $('#logResults').innerHTML = logMoveResults();
    rememberLog();
    return;
  } else return;
  updateLog();
}

function saveLog(deleting = false) {
  const d = draft;
  if (d?.kind !== 'session') return;
  if (deleting && !confirm('Delete this session and its taps? Your technique ratings will stay in Game.')) return;
  if (!deleting && !d.taps.length && ['complete','partial'].includes(d.tapCoverage)) {
    if (d.tapCoverage === 'complete') {
      alert('Select None for zero taps, or add your taps before saving.');
      return;
    }
    d.tapCoverage = null;
  }
  if (!deleting && gridConflict(d)) {
    if (!confirm(gridSummary(d) + '. Update total to ' + recorded(d.rolls) + '? Cancel to correct the grid.')) return;
    d.spars=recorded(d.rolls);
  }
  let undo;
  try { undo = commitSession(d, deleting); }
  catch (err) { alert(err instanceof BackupError ? err.message : STORAGE_HELP); return; }
  try { forgetDraft(d); }
  catch { alert('Session saved. Your browser could not remove the old draft.'); }
  const id = d.id || d.saveId;
  const s = state.sessions.find(row => row.id === id);
  const summary = s ? [sessionTypeLabel(s.type), sessionSummary(s, d.taps)].filter(Boolean).join(' · ') : '';
  const changes = Object.entries(d.ratings).map(([key, r]) => moveById(key)?.name + ' · ' + STATE_LABELS[r.before] + ' → ' + STATE_LABELS[r.to]);
  const reflection = s ? [
    s.worked.length && 'Worked · ' + s.worked.map(tagLabel).join(', '),
    s.workOn.length && 'Struggled · ' + s.workOn.map(tagLabel).join(', '),
    s.workedNote, s.workOnNote, s.notes || s.covered,
    ...changes,
  ].filter(Boolean) : [];
  draft = { kind: 'receipt', undo };
  renderScreen();
  haptic();
  openSheet(`<div class="receipt">
    <div class="eyebrow">${deleting ? 'Removed' : escapeHtml(ratingDate(s.date))}</div>
    <h2 class="sheet-title">${deleting ? 'Session deleted' : d.id ? 'Session updated' : 'Session logged'}</h2>
    ${summary ? `<p>${escapeHtml(summary)}</p>` : ''}
    ${reflection.map(text => `<div class="receipt-row">${escapeHtml(text)}</div>`).join('')}
    <div class="receipt-actions">
      <button class="text-action" data-act="undo-session">Undo</button>
      ${deleting ? '' : `<button class="text-action" data-act="log-edit" data-id="${escapeHtml(id)}">Edit</button>`}
      <button class="btn accent" data-act="log-done">Done</button>
    </div>
  </div>`);
  // Do not let the second tap of a double save activate Undo, Edit or Done.
  const receipt = $('.receipt');
  receipt.inert = true;
  setTimeout(() => { receipt.inert = false; }, 320);
}

function undoLog() {
  if (draft?.kind !== 'receipt') return;
  try { draft.undo(); }
  catch (err) { alert(err instanceof BackupError ? err.message : STORAGE_HELP); return; }
  closeSheet();
  renderScreen();
  toast('Change undone');
}

// Mobile keyboards may resize only the visual viewport, leaving fixed buttons
// underneath the keyboard. Keep the footer and the focused field in reach.
function fitLogger() {
  const sheet = $('.sheet.logging');
  if (!sheet || draft?.kind !== 'session') return;
  const view = window.visualViewport;
  const height = view?.height || window.innerHeight;
  const inset = Math.max(0, window.innerHeight - height - (view?.offsetTop || 0));
  sheet.style.setProperty('--keyboard', inset + 'px');
  sheet.style.setProperty('--visible-height', height + 'px');
  const field = document.activeElement;
  if (field?.matches('.log-scroll input, .log-scroll textarea')) {
    const area = $('.log-scroll');
    const box = field.getBoundingClientRect(), visible = area.getBoundingClientRect();
    if (box.bottom > visible.bottom - 8) area.scrollTop += box.bottom - visible.bottom + 8;
    else if (box.top < visible.top) area.scrollTop += box.top - visible.top - 8;
  }
}
window.visualViewport?.addEventListener('resize', fitLogger);
window.addEventListener('resize', fitLogger);
