/* =========================================================
   Mat Log: Log, Skills, Review and Progress screens + sheets
   ========================================================= */

/* =========================================================
   LOG
   ========================================================= */
function sessionCardHTML(s) {
  const d = new Date(fromISODate(s.date));
  const type = sessionTypeLabel(s.type);
  const events = state.taps.filter(t => t.sessionId === s.id);
  const taps = tapText(s.tapCoverage, events);
  const title = s.covered || (s.legacy && s.legacy.taught) || type;
  const note = s.notes || s.workOnNote || s.workedNote;
  return `
    <button class="session" data-act="log-edit" data-id="${s.id}">
      <div class="date-tile"><div class="d">${d.getDate()}</div><div class="w">${d.toLocaleDateString('en-GB', { weekday: 'short' })}</div></div>
      <div style="min-width:0">
        <div class="top">
          ${title !== type ? `<span class="tag type">${escapeHtml(type)}</span>` : ''}
          <span class="meta">${[s.minutes != null && s.minutes + ' min', roundText(s), disciplineOf(s) === 'unknown' && 'Discipline unconfirmed', disciplineOf(s) === 'gi' && 'Gi'].filter(Boolean).join(' · ')}</span>
          ${s.rollFeel ? `<span class="tag type">${ROLL_FEELS[s.rollFeel]}</span>` : s.feel ? `<span class="feel-mini" title="${FEEL[s.feel].label}">${[1, 2, 3, 4].map(i => `<i class="${i <= s.feel ? 'f' : ''}"></i>`).join('')}</span>` : ''}
        </div>
        <div class="covered">${escapeHtml(title)}</div>
        ${note ? `<div class="note">${escapeHtml(note)}</div>` : ''}
        ${taps ? `<div class="note">${escapeHtml(taps)}</div>` : ''}
        ${s.opponents?.length ? `<div class="note">${s.opponents.map(x => escapeHtml(OPPONENTS[x] || beltInfo(x).name)).join(' · ')}</div>` : ''}
        ${s.worked?.length ? `<div class="note">Worked · ${escapeHtml(s.worked.map(tagLabel).join(', '))}</div>` : ''}
        ${s.moves?.length ? `<div class="note">${s.moves.map(id => escapeHtml(moveById(id)?.name || id) + (s.liveMoves?.includes(id) ? ' (live)' : '')).join(' · ')}</div>` : ''}
        ${sessionEvidenceLine(s)}
        ${(s.workOn || []).length || s.injury ? `<div class="tags">
          ${(s.workOn || []).map(t => `<span class="tag work">${escapeHtml(tagLabel(t))}</span>`).join('')}
          ${s.injury ? `<span class="tag inj">${escapeHtml(s.injury)}</span>` : ''}
        </div>` : ''}
      </div>
    </button>`;
}

function sessionEvidenceLine(s) {
  const parts = [];
  ROLL_LEVELS.forEach(l => {
    const r = (s.rolls || {})[l.id];
    if (!r) return;
    parts.push(`vs ${l.short.toLowerCase()} ${r.win || 0}-${r.even || 0}-${r.loss || 0}`);
  });
  if ((s.positional || []).length) {
    const w = s.positional.filter(p => p.result === 'win').length;
    parts.push(`positional ${w}/${s.positional.length}`);
  }
  if ((s.partners || []).length) parts.push(s.partners.slice(0, 3).map(escapeHtml).join(', '));
  return parts.length ? `<div class="note">${parts.join(' · ')}</div>` : '';
}

function logListHTML() {
  const q = ui.logSearch.trim().toLowerCase();
  const list = q
    ? state.sessions.filter(s => [s.date, sessionTypeLabel(s.type), s.covered, s.notes, s.workOnNote, s.injury, s.workedNote, s.rollFeel, ...(s.worked || []).map(tagLabel), ...(s.workOn || []).map(tagLabel), ...(s.moves || []).map(id => moveById(id)?.name)]
        .filter(Boolean).join(' ').toLowerCase().includes(q))
    : state.sessions;
  if (!list.length) {
    return q ? `<div class="empty-state">No sessions match "${escapeHtml(q)}".</div>`
             : `<div class="empty-state"><div class="big">No sessions yet</div>Tap + Log after training. Add only what you remember.</div>`;
  }
  let out = '', month = '';
  list.forEach(s => {
    const m = s.date.slice(0, 7);
    if (m !== month) {
      month = m;
      const t = totals(list.filter(x => x.date.startsWith(m)));
      out += `<div class="month-head">${formatMonthYear(s.date)}<span>${t.count} ${t.count === 1 ? 'session' : 'sessions'}${t.timed ? ' · ' + t.hours.toFixed(1) + 'h' : ''}</span></div>`;
    }
    out += sessionCardHTML(s);
  });
  return out;
}

function renderLog() {
  const all = totals(state.sessions);
  const m = monthStart(todayISO());
  const month = totals(sessionsBetween(m, addMonths(m, 1)));
  return `
    <h1 class="screen-title">Journey</h1>
    <p class="screen-sub">${trainingSummary(all)}</p>
    <div class="grid-3" style="margin-bottom:12px">
      <div class="stat"><div class="v">${month.count}</div><div class="l">This month</div></div>
      <div class="stat"><div class="v">${month.timed ? month.hours.toFixed(1) + '<span class="u">h</span>' : '–'}</div><div class="l">Mat time</div></div>
      <div class="stat"><div class="v">${weekStreak()}</div><div class="l">Week streak</div></div>
    </div>
    <div class="card">
      <div class="card-title">Last 18 weeks</div>
      ${heatmapHTML(18)}
    </div>
    <input type="search" data-input="log-search" value="${escapeHtml(ui.logSearch)}" placeholder="Search sessions, moves, notes…" style="margin:6px 0 4px">
    <div id="logList">${logListHTML()}</div>
  `;
}

/* =========================================================
   SKILLS: game plan + library
   ========================================================= */
function renderSkills() {
  const plan = ui.skillsTab === 'plan';
  return `
    <div class="game-heading">
      <h1 class="screen-title">${plan ? 'Game plan' : 'Game'}</h1>
      <button class="text-action" data-act="skills-tab" data-v="${plan ? 'library' : 'plan'}">
        ${plan ? 'Move library' : 'Game plan'} ${ICON.chev}
      </button>
    </div>
    ${plan ? gameplanHTML() : libraryHTML()}`;
}

function libraryOverviewHTML() {
  const levels = getAllMoves().map(m => moveState(m.id));
  const counts = [1, 3, 4].map(n => levels.filter(s => s >= n).length);
  return `<div class="game-stats">
    <div><b>${counts[0]}</b><span> / ${levels.length}</span><small>Assessed</small></div>
    <div><b>${counts[1]}</b><small>In rolls or higher</small></div>
    <div><b>${counts[2]}</b><small>Reliable</small></div>
  </div>
  <div class="coverage" aria-hidden="true">${levels.map((_, i) => `<i class="${i < counts[0] ? 'filled' : ''}"></i>`).join('')}</div>`;
}

function libraryCategories() {
  return [...new Set([...CATEGORIES, ...state.customMoves.map(m => m.cat)])];
}

function levelMark(level) {
  return `<span class="level-mark level-${level}" aria-hidden="true">${[1,2,3,4].map(n =>
    `<i class="${level >= n ? 'filled' : ''}"></i>`).join('')}</span>`;
}

function libListHTML() {
  const words = ui.libSearch.toLowerCase().trim().split(/[\s/-]+/);
  const all = getAllMoves().filter(m => {
    if (ui.libStage !== 'all' && moveState(m.id) !== Number(ui.libStage)) return false;
    const text = [m.name, m.cat, ...(Array.isArray(m.aliases) ? m.aliases : [])].join(' ').toLowerCase();
    return words.every(word => text.includes(word));
  });
  const cats = ui.libFilter === 'all' ? libraryCategories() : [ui.libFilter];
  const html = cats.map(cat => {
    const moves = all.filter(m => m.cat === cat);
    if (!moves.length) return '';
    return `<section class="move-group">
      <h2>${escapeHtml(CATEGORY_SHORT[cat] || cat)}<span>${moves.length}</span></h2>
      ${moves.map(m => {
        const level = moveState(m.id);
        const details = state.moves[m.id];
        return `<button class="move-row" data-act="move-open" data-id="${escapeHtml(m.id)}">
          <span class="move-name">${escapeHtml(m.name)}${details.notes || details.link ? ICON.doc : ''}</span>
          <span class="move-level level-${level}">${STATE_LABELS[level]} ${levelMark(level)}</span>
        </button>`;
      }).join('')}</section>`;
  }).join('');
  return html || `<div class="empty-state"><b>No matching moves</b>
    <button class="text-action" data-act="lib-reset">Clear search and filters</button></div>`;
}

function filterMenu(key, title, options) {
  const display = options.find(([v]) => v === ui[key])?.[1] || title;
  return `<label class="filter-menu ${ui[key] !== 'all' ? 'active' : ''}">
    <span>${escapeHtml(display)}</span>${ICON.chev}
    <select aria-label="${title}" data-filter="${key}">
      ${options.map(([value, label]) => `<option value="${escapeHtml(value)}" ${ui[key] === value ? 'selected' : ''}>${escapeHtml(label)}</option>`).join('')}
    </select>
  </label>`;
}

function libraryHTML() {
  return `<div id="libraryOverview">${libraryOverviewHTML()}</div>
    <div class="library-tools">
      <label class="library-search">
        <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10" cy="10" r="7"/><path d="M15 15l6 6"/></svg>
        <input type="search" data-input="lib-search" value="${escapeHtml(ui.libSearch)}" placeholder="Search techniques" aria-label="Search techniques">
      </label>
      <div class="library-filters">
        ${filterMenu('libFilter', 'All areas', [['all', 'All areas'], ...libraryCategories().map(c => [c, CATEGORY_SHORT[c] || c])])}
        ${filterMenu('libStage', 'All stages', [['all', 'All stages'], ...STATE_LABELS.map((s,i) => [String(i),s])])}
        <button class="text-action" data-act="custom-new">${ICON.plus} Add move</button>
      </div>
    </div>
    <div id="libList">${libListHTML()}</div>`;
}

const ratingKinds = {
  assessment: 'Assessment', correction: 'Correction', reset: 'Cleared',
  progress: 'Progress', reassessment: 'Reassessment',
};
function ratingDate(date) {
  return formatDate(date, { day: 'numeric', month: 'short', year: 'numeric' });
}

function moveHistoryHTML(id) {
  const history = ratingHistory(id);
  const baseline = history[0]?.from ?? moveState(id);
  return `<div class="history-list">
    ${[...history].reverse().map((event, i) => {
      const session = state.sessions.find(s => s.id === event.sessionId);
      return `<div class="rating-event">
        <div class="event-top">
          <time datetime="${event.date}">${ratingDate(event.date)}</time>
          ${i === 0 ? '<button class="text-action" data-act="undo-rating">Undo</button>' : ''}
        </div>
        <b>${STATE_LABELS[event.from]} → ${STATE_LABELS[event.to]}</b>
        <div>${history[history.length - i]?.kind === 'correction' ? 'Corrected' : ratingKinds[event.kind]} · ${event.source === 'manual' ? 'Manual' : 'Session'}${session
          ? ` · <button class="text-action" data-act="log-edit" data-id="${escapeHtml(session.id)}">View log</button>` : ''}</div>
      </div>`;
    }).join('')}
    ${baseline ? `<div class="rating-event"><b>${STATE_LABELS[baseline]}</b><div>Self-rated baseline · Date unknown</div></div>` : ''}
    ${!baseline && !history.length ? '<p>Your first rating will appear here.</p>' : ''}
  </div>`;
}

function moveNotesHTML(m) {
  const { notes, link } = draft;
  const practice = movePractice()[m.id];
  const used = GAMEPLAN_POSITIONS.filter(p => state.gameplan[p.id]?.moves?.includes(m.id));
  return `<div class="move-notes">
    <label class="field"><span class="lbl">Personal notes</span>
      <textarea data-bind="notes" placeholder="A cue or an instructor’s correction">${escapeHtml(notes)}</textarea>
    </label>
    <label class="field"><span class="lbl">Instructional link</span>
      <input type="url" data-bind="link" value="${escapeHtml(link)}" placeholder="https://…" autocapitalize="none" spellcheck="false">
    </label>
    ${/^https?:\/\//i.test(link) ? `<a class="text-action" href="${escapeHtml(link)}" target="_blank" rel="noopener noreferrer">Open saved link ↗</a>` : ''}
    <button class="btn accent block" data-act="save-move">Save notes &amp; link</button>
    ${practice ? `<p>Last practised ${ratingDate(practice.last)} · ${practice.count} entries</p>` : ''}
    ${used.length ? `<p>Game plan · ${used.map(p => p.label).join(', ')}</p>` : ''}
    ${state.customMoves.some(c => c.id === m.id) ? '<button class="btn danger block" data-act="delete-move">Delete custom move</button>' : ''}
  </div>`;
}

function moveSheetHTML() {
  const { id, pane } = draft;
  const m = moveById(id);
  const level = moveState(id);
  const last = ratingHistory(id).at(-1);
  return `<div class="move-editor">
    <div class="editor-title">
      <div><div class="eyebrow">${escapeHtml(CATEGORY_SHORT[m.cat] || m.cat)}</div>
        <h2 class="sheet-title">${escapeHtml(m.name)}</h2>
      </div>
      <button class="icon-btn" data-act="sheet-close" aria-label="Close technique"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button>
    </div>
    <div class="seg">${[['stage','Stage'], ['notes','Notes & link'], ['history','History']].map(([key, label]) =>
      `<button class="${pane === key ? 'on' : ''}" aria-pressed="${pane === key}" data-act="move-pane" data-v="${key}">${label}</button>`
    ).join('')}</div>
    ${pane === 'history' ? moveHistoryHTML(id) : pane === 'notes' ? moveNotesHTML(m) : `
    <div class="picker-heading">Tap a stage to save</div>
    <div class="stage-picker">
      ${STATE_LABELS.map((name, i) => `<button class="level-${i}" data-act="m-state" data-v="${i}" aria-pressed="${i === level}">
        ${levelMark(i)}<span><strong>${name}</strong><small>${i === 0 && level ? 'Clear rating and keep history' : STATE_HINTS[i]}</small></span>
        ${i === level ? ICON.check : ''}
      </button>`).join('')}
    </div>
    ${level || last ? `<label class="correction"><input type="checkbox" data-input="correction">Correct a previous rating</label>` : ''}
    <div class="rating-stamp">${last ? `${ratingKinds[last.kind]} · ${ratingDate(last.date)}` : level ? 'Self-rated baseline · Date unknown' : 'No previous rating'}</div>`}
  </div>`;
}

function gameplanHTML() {
  const cov = gameplanCoverage();
  const groups = [
    ['Attacking', GAMEPLAN_POSITIONS.filter(p => !p.escape && p.id !== 'legs')],
    ['Escaping', GAMEPLAN_POSITIONS.filter(p => p.escape)],
    ['Legs', GAMEPLAN_POSITIONS.filter(p => p.id === 'legs')],
  ];
  return `
    <div class="card">
      <div class="row between"><div class="card-title" style="margin:0">Positions covered</div><b>${cov.filled}/${cov.total}</b></div>
      <div style="margin-top:10px">${meterHTML(cov.filled / cov.total, 'accent')}</div>
      ${cov.missing.length ? `<div class="small muted" style="margin-top:8px">No go-to yet: ${cov.missing.slice(0, 4).map(p => p.label).join(', ')}${cov.missing.length > 4 ? '…' : ''}</div>` : '<div class="small muted" style="margin-top:8px">You have an answer everywhere. Now sharpen them.</div>'}
    </div>
    ${groups.map(([g, list]) => `
      <div class="gp-group">${g}</div>
      ${list.map(p => {
        const plan = state.gameplan[p.id] || { moves: [], note: '' };
        return `
          <button class="gp-pos" data-act="gp-open" data-id="${p.id}">
            <div class="head"><div><div class="name">${p.label}</div><div class="role">${p.role}</div></div><span class="chev">${ICON.chev}</span></div>
            ${plan.moves.length ? `<div class="moves">${plan.moves.map(id => { const m = moveById(id); return m ? `<span class="pill st-${moveState(id)}">${escapeHtml(m.name)}</span>` : ''; }).join('')}</div>` : '<div class="empty">+ Pick your go-to</div>'}
            ${plan.note ? `<div class="ifthen">${escapeHtml(plan.note)}</div>` : ''}
          </button>`;
      }).join('')}
    `).join('')}
  `;
}

function customMoveSheetHTML() {
  return `
    <h2 class="sheet-title">Add custom move</h2>
    <p class="sheet-sub">Anything your gym teaches that isn't in the library.</p>
    <label class="field"><div class="lbl">Name</div><input type="text" data-bind="name" value="${escapeHtml(draft.name)}" placeholder="e.g. Crucifix from turtle"></label>
    <div class="field"><div class="lbl">Category</div>
      <div class="chips">${CATEGORIES.map(c => chip(CATEGORY_SHORT[c], draft.cat === c, `data-act="d-set" data-k="cat" data-v="${escapeHtml(c)}"`)).join('')}</div>
    </div>
    <div class="sheet-actions">
      <button type="button" class="btn ghost" data-act="sheet-close">Cancel</button>
      <button type="button" class="btn accent" data-act="save-custom">Add move</button>
    </div>`;
}

/* ---------- game plan sheet ---------- */
function gpSheetHTML() {
  const pos = GAMEPLAN_POSITIONS.find(p => p.id === draft.pos);
  const cands = getAllMoves().filter(m => pos.cats.includes(m.cat))
    .sort((a, b) => moveState(b.id) - moveState(a.id));
  return `
    <h2 class="sheet-title">${pos.label}</h2>
    <p class="sheet-sub">${pos.role}. Pick 1-3 go-to moves, best first.</p>
    ${draft.moves.length ? `<div class="chips" style="margin-bottom:14px">${draft.moves.map((id, i) => chip(`${i + 1}. ${escapeHtml(moveById(id)?.name || id)} <span class="x">×</span>`, true, `data-act="d-toggle" data-k="moves" data-v="${id}"`, 'on-accent')).join('')}</div>` : ''}
    <label class="field">
      <div class="lbl">If-then plan <span class="opt">optional</span></div>
      <input type="text" data-bind="note" value="${escapeHtml(draft.note)}" placeholder="${pos.escape ? 'e.g. Frame first; if they post, bridge and roll' : 'e.g. If they posture up, go to the kimura'}">
    </label>
    <div class="field">
      <div class="lbl">Options</div>
      ${cands.map(m => `
        <button type="button" class="list-row" data-act="d-toggle" data-k="moves" data-v="${m.id}" style="${draft.moves.includes(m.id) ? 'border-color:var(--accent)' : ''}">
          <div class="main"><div class="title">${escapeHtml(m.name)}</div></div>
          <span class="pill st-${moveState(m.id)}">${STATE_LABELS[moveState(m.id)]}</span>
        </button>`).join('')}
    </div>
    <div class="sheet-actions">
      <button type="button" class="btn ghost" data-act="sheet-close">Cancel</button>
      <button type="button" class="btn accent" data-act="save-gp">Save</button>
    </div>`;
}

/* ---------- focus sheet ---------- */
function focusSheetHTML() {
  return `
    <h2 class="sheet-title">${draft.id ? 'Edit focus' : 'New focus'}</h2>
    <p class="sheet-sub">One specific thing to hunt for in live rounds. You'll mark tried/worked each time you log.</p>
    <label class="field"><div class="lbl">Focus</div><input type="text" data-bind="theme" value="${escapeHtml(draft.theme)}" placeholder="e.g. Elbow-knee escape from mount"></label>
    <label class="field"><div class="lbl">What success looks like <span class="opt">optional</span></div><textarea data-bind="success" placeholder="e.g. Escape mount twice a session against people my size">${escapeHtml(draft.success)}</textarea></label>
    <div class="field"><div class="lbl">Ideas</div><div class="chips">
      ${nextSessionPlan().filter(p => p.kind !== 'Hunt' && p.kind !== 'Start').map(p => chip(escapeHtml(p.text), false, `data-act="d-set" data-k="theme" data-v="${escapeHtml(p.text)}"`)).join('') || '<span class="small muted">Log a few sessions and suggestions appear here.</span>'}
    </div></div>
    <div class="sheet-actions">
      <button type="button" class="btn ghost" data-act="sheet-close">Cancel</button>
      <button type="button" class="btn accent" data-act="save-focus">Save</button>
    </div>
    ${draft.id ? `<button type="button" class="btn danger block sm" data-act="archive-focus" style="margin-top:12px">Done with this focus (archive)</button>` : ''}`;
}

/* =========================================================
   REVIEW
   ========================================================= */
function deltaHTML(cur, prev, fmt = v => v) {
  if (prev == null || cur == null) return '';
  const d = cur - prev;
  if (Math.abs(d) < 0.05) return '<span class="delta">=</span>';
  return `<span class="delta ${d > 0 ? 'up' : 'down'}">${d > 0 ? '+' : '−'}${fmt(Math.abs(d))}</span>`;
}

function reviewEvidenceHTML(r) {
  const rl = ROLL_LEVELS.filter(l => r.rolls[l.id].n);
  const ps = POSITIONAL.filter(p => r.positional[p.id]);
  if (!rl.length && !ps.length && !r.drills) return '';
  return `<div class="card"><div class="card-title">Live evidence</div>
    ${rl.map(l => { const x = r.rolls[l.id]; return `<div class="row between small" style="padding:4px 0"><span>vs ${l.label.toLowerCase()}</span><span><b style="color:var(--green)">${x.win}W</b> ${x.even}E <b style="color:var(--accent)">${x.loss}L</b></span></div>`; }).join('')}
    ${ps.map(p => { const x = r.positional[p.id]; return `<div class="row between small" style="padding:4px 0"><span>${p.label}</span><span>${x.win}/${x.n} ${p.win.toLowerCase()}</span></div>`; }).join('')}
    ${r.drills ? `<div class="small muted" style="margin-top:6px">${r.drills} drill session${r.drills > 1 ? 's' : ''} logged.</div>` : ''}
  </div>`;
}

function renderReview() {
  const r = buildReview(ui.reviewMode, ui.reviewAnchor);
  const isCurrent = r.from <= todayISO() && todayISO() < r.to;
  const label = ui.reviewMode === 'week'
    ? `${formatShort(r.from)} – ${formatShort(addDays(r.to, -1))}`
    : formatMonthYear(r.from);
  const feelings = r.sessions.map(s => s.rollFeel).filter(Boolean);
  const note = (state.reviews[r.key] || {}).note || '';
  const series = weeklySeries(12, ui.reviewMode === 'week' ? r.from : addDays(r.to, -1));

  return `
    <h1 class="screen-title">Performance</h1>
    <p class="screen-sub">Review your training by week or month.</p>
    <button class="text-action" data-act="go" data-to="progress">Legacy assessment ${ICON.chev}</button>
    <div class="seg" style="margin-bottom:12px">
      <button class="${ui.reviewMode === 'week' ? 'on' : ''}" data-act="review-mode" data-v="week">Week</button>
      <button class="${ui.reviewMode === 'month' ? 'on' : ''}" data-act="review-mode" data-v="month">Month</button>
    </div>
    <div class="row between" style="margin-bottom:12px">
      <button class="icon-btn" data-act="review-step" data-d="-1" aria-label="Previous">${ICON.back}</button>
      <div style="text-align:center"><div style="font-weight:700">${label}</div><div class="small muted">${isCurrent ? 'In progress' : ''}</div></div>
      <button class="icon-btn" data-act="review-step" data-d="1" aria-label="Next" ${isCurrent ? 'disabled style="opacity:.3"' : ''}>${ICON.next}</button>
    </div>

    <div class="card" style="background:linear-gradient(135deg, var(--accent-soft), var(--blue-soft)); border-color:transparent">
      <div style="font-family:var(--display); font-size:20px; font-weight:700; letter-spacing:-0.02em; line-height:1.3">${r.headline}</div>
    </div>

    <div class="grid-2" style="margin-bottom:12px">
      <div class="stat"><div class="v">${r.cur.count}<span class="u">/ ${r.targetSessions}</span>${deltaHTML(r.cur.count, r.prev.count)}</div><div class="l">Sessions vs target</div></div>
      <div class="stat"><div class="v">${r.cur.timed ? r.cur.hours.toFixed(1) + 'h' : '–'}</div><div class="l">Mat time · ${r.cur.timed}/${r.cur.count} logs</div></div>
      <div class="stat"><div class="v">${r.cur.counted ? r.cur.rounds + (r.cur.partial ? '+' : '') : '–'}</div><div class="l">Rounds · ${r.cur.counted}/${r.cur.count} logs</div></div>
      <div class="stat"><div class="v" style="font-size:20px">${feelings.length ? ROLL_FEELS[feelings[0]] : r.cur.avgFeel ? capitalize(feelWord(r.cur.avgFeel)) : '–'}</div><div class="l">${feelings.length ? 'Latest roll feel' : 'Legacy roll feel'}</div></div>
    </div>

    <div class="card">
      <div class="card-title">Sessions per week</div>
      ${weekBarsSVG(series, state.goals.perWeek)}
    </div>

    ${r.changes.length ? `<div class="section-head"><h2>What changed</h2></div>
      ${r.changes.map(c => `<div class="insight tone-${c.tone}"><span class="ic">${c.tone === 'good' ? '↑' : c.tone === 'warn' ? '!' : 'i'}</span><div>${c.text}</div></div>`).join('')}` : ''}

    ${r.tags.length ? `<div class="card" style="margin-top:12px"><div class="card-title">What held you back</div>
      ${hbarsHTML(r.tags.map(([t, n]) => [tagLabel(t), n, `${n} of ${r.cur.count} sessions`]))}</div>` : ''}

    ${r.taps.inCount + r.taps.outCount ? `<div class="card"><div class="card-title">Recorded taps</div><p class="small muted">Counts may be partial.</p>
      <div class="grid-2">
        <div><div class="small muted" style="margin-bottom:6px">Caught me · ${r.taps.inCount}</div>${hbarsHTML(r.taps.caughtBy.map(([k, n]) => [subLabel(k), n]), { cls: 'accent' })}</div>
        <div><div class="small muted" style="margin-bottom:6px">I caught · ${r.taps.outCount}</div>${hbarsHTML(r.taps.caught.map(([k, n]) => [subLabel(k), n]), { cls: 'green' })}</div>
      </div></div>` : ''}

    ${reviewEvidenceHTML(r)}

    ${r.focus.length ? `<div class="card"><div class="card-title">Focus</div>
      ${r.focus.map(f => `<div class="row between" style="padding:6px 0; font-size:13px"><span style="flex:1">${escapeHtml(f.f.theme)}</span><span class="muted">${f.tried} tried · <b style="color:var(--green)">${f.worked} worked</b></span></div>`).join('')}</div>` : ''}

    ${r.movesWorked.length ? `<div class="card"><div class="card-title">Moves worked</div><div class="chips">
      ${r.movesWorked.map(([id, n]) => { const m = moveById(id); return m ? `<span class="tag">${escapeHtml(m.name)}${n > 1 ? ` ×${n}` : ''}</span>` : ''; }).join('')}</div></div>` : ''}

    ${r.injuries.length || r.notes.length ? `<div class="card"><div class="card-title">Notes</div>
      ${r.injuries.map(i => `<div class="small" style="padding:4px 0"><span class="tag inj">${escapeHtml(i.what)}</span> <span class="muted">${formatShort(i.date)}</span></div>`).join('')}
      ${r.notes.map(n => `<div class="small" style="padding:4px 0"><span class="muted">${formatShort(n.date)}</span> ${escapeHtml(n.text)}</div>`).join('')}</div>` : ''}

    <div class="section-head"><h2>Plan for next week</h2></div>
    <div class="card">
      ${r.plan.map((p, i) => `<div class="plan-item"><span class="plan-kind k-${['hunt', 'fix', 'defend', 'revisit'][i % 4]}">${i + 1}</span><div class="plan-text" style="font-weight:500">${p}</div></div>`).join('')}
      <label class="field" style="margin:14px 0 0">
        <div class="lbl">My intention <span class="opt">saved with this ${ui.reviewMode}</span></div>
        <textarea data-input="review-note" data-key="${r.key}" placeholder="One sentence you'll hold yourself to.">${escapeHtml(note)}</textarea>
      </label>
    </div>
  `;
}

/* =========================================================
   PROGRESS (readiness detail)
   ========================================================= */
function pillarDetail(p, r) {
  switch (p.id) {
    case 'time': return `${r.hours.toFixed(0)}h of ~${READINESS.hoursTarget}h, ${r.rounds} of ~${READINESS.roundsTarget} live rounds`;
    case 'skill': return `${r.assessed} rated out of ${READINESS.domains.reduce((a, d) => a + d.moves.length, 0)} blue-belt core moves`;
    case 'live': {
      const n = Object.values(r.rolls).reduce((a, x) => a + x.n, 0);
      const parts = [];
      if (n) parts.push(`${n} logged round${n > 1 ? 's' : ''} by level${n < 6 ? ' (6+ needed)' : ''}`);
      if (r.ratedCount) parts.push(`rolls felt ${feelWord(r.avgFeel)} (${r.ratedCount} rated${r.ratedCount < 3 ? ', 3+ needed' : ''})`);
      return parts.length ? capitalize(parts.join(' · ')) + '.' : 'Log who you rolled with, or rate how rolls went. Until then the other pillars carry the weight.';
    }
    case 'consistency': return `${r.perWeek12.toFixed(1)} sessions/week over the last 12 weeks (2+ is the norm)`;
  }
  return '';
}

function liveEvidenceHTML(r) {
  const pos = positionalStats(recentSessions(120));
  const posRows = POSITIONAL.filter(p => pos[p.id]);
  const rollRows = ROLL_LEVELS.filter(l => r.rolls[l.id].n);
  if (!posRows.length && !rollRows.length) {
    return `<div class="section-head"><h2>Live evidence</h2></div>
      <div class="card small muted">Log <b>who you rolled with</b> and <b>positional rounds</b> (both optional, in the log sheet) and real results start replacing self-ratings here.</div>`;
  }
  return `<div class="section-head"><h2>Live evidence</h2></div>
    ${rollRows.length ? `<div class="card"><div class="card-title">Rolls by level · last 90 days</div>
      ${rollRows.map(l => {
        const x = r.rolls[l.id];
        return `<div class="hbar" data-tip="${x.win} won · ${x.even} even · ${x.loss} lost. Blue-belt benchmark ~${Math.round(ROLL_BENCHMARKS[l.id] * 100)}%">
          <span>${l.label} <span class="muted small">${x.n} rounds</span></span><span class="val">${Math.round(x.score * 100)}%</span>
          ${meterHTML(x.score, x.score >= ROLL_BENCHMARKS[l.id] ? 'green' : '')}</div>`;
      }).join('')}
      <div class="small muted">Vs higher belts, holding them even counts as success.</div></div>` : ''}
    ${posRows.length ? `<div class="card"><div class="card-title">Positional rounds · last 120 days</div>
      ${posRows.map(p => {
        const x = pos[p.id];
        return `<div class="hbar" data-tip="${x.win} ${p.win.toLowerCase()} · ${x.even} stalemate · ${x.loss} lost. Benchmark ~${Math.round(p.benchmark * 100)}%">
          <span>${p.label} <span class="muted small">${x.n} reps</span></span><span class="val">${Math.round(x.rate * 100)}%</span>
          ${meterHTML(x.rate, x.rate >= p.benchmark ? 'green' : '')}</div>`;
      }).join('')}</div>` : ''}`;
}

function renderProgress() {
  const r = calcReadiness();
  const nb = nextBelt();
  const pr = r.projection;
  const ms = milestones();
  const groups = [...new Set(r.checklist.map(c => c.group))];
  const met = r.checklist.filter(c => c.status === 2).length;

  return `
    <div class="back-row">
      <button class="icon-btn" data-act="go" data-to="review" aria-label="Back">${ICON.back}</button>
      <span class="eyebrow">Legacy assessment</span>
    </div>
    ${heroCard(r, { link: false })}

    ${r.unratedCore ? `<button class="banner" data-act="unrated-moves"><div style="flex:1"><div class="t">${r.unratedCore} core moves unrated</div><div class="s">Browse all unrated moves. They stay outside the average.</div></div><span class="chev">${ICON.chev}</span></button>` : ''}

    <div class="card">
      <div class="card-title">What the score is made of</div>
      ${r.pillars.map(p => `
        <div class="pillar">
          <div class="top"><b>${p.label}</b><span class="muted">${p.score == null ? 'no data yet' : Math.round(p.score * 100) + '%'} · weight ${Math.round(p.weight * 100)}%</span></div>
          ${meterHTML(p.score || 0, p.id === 'skill' ? '' : p.id === 'time' ? 'accent' : 'green')}
          <div class="detail">${pillarDetail(p, r)}</div>
        </div>`).join('')}
      <div class="small muted">Actual rank: ${beltInfo().name}${state.stripes ? `, ${state.stripes} stripe${state.stripes > 1 ? 's' : ''}` : ''}. ${(r.monthsAtBelt).toFixed(0)} months at this belt. Promotion is always your coach's call. The legacy score includes sessions with unconfirmed discipline. Scores from different assessment methods cannot be compared.</div>
    </div>

    <div class="card">
      <div class="card-title">Mat-time benchmark (${READINESS.hoursTarget}h)</div>
      <div class="small" style="line-height:1.6">
        <div class="row between"><span>At your last 8 weeks' pace (${pr.recentHoursPerWeek.toFixed(1)}h/wk)</span><b>${pr.hoursLeft <= 0 ? 'Reached' : pr.atRecent ? formatMonthYear(pr.atRecent) : 'Not moving'}</b></div>
        <div class="row between"><span>At ${state.goals.perWeek}×/week</span><b>${pr.hoursLeft <= 0 ? 'Reached' : pr.atTarget ? formatMonthYear(pr.atTarget) : '–'}</b></div>
        ${state.goals.rampTo > state.goals.perWeek ? `<div class="row between"><span>At ${state.goals.rampTo}×/week</span><b>${pr.hoursLeft <= 0 ? 'Reached' : pr.atRamp ? formatMonthYear(pr.atRamp) : '–'}</b></div>` : ''}
      </div>
      <div class="small muted" style="margin-top:8px">${pr.hoursLeft.toFixed(0)} hours to go at ~${(pr.avgSessionHours * 60).toFixed(0)} min a session. Hours are the slow part; skills move faster when you train with intent.</div>
    </div>

    <div class="section-head"><h2>Blue belt checklist</h2><span class="small muted">${met}/${r.checklist.length}</span></div>
    <div class="card">
      ${r.checklist.map(c => `
        <div class="check"><span class="ic s${c.status}">${c.status === 2 ? '✓' : c.status === 1 ? '~' : ''}</span><span>${c.label}${c.evidence ? `<br><span class="small muted">${escapeHtml(c.evidence)}</span>` : ''}</span><span class="grp">${c.group}</span></div>`).join('')}
      <div class="small muted" style="margin-top:10px">✓ met · ~ getting there. Positional rounds and roll results override self-ratings once there's enough data.</div>
    </div>

    <div class="section-head"><h2>Skill areas</h2></div>
    ${r.domains.map(d => `
      <div class="card tight">
        <div class="row between"><b style="font-size:14px">${d.label}</b><span class="small muted">${legacyPercent(d.pct)} · weight ${Math.round(d.weight * 100)}%</span></div>
        <div style="margin:8px 0">${meterHTML(d.pct)}</div>
        <div class="small muted">${d.why}${d.evidence ? ` · <b>based on ${d.evidence.reps} positional rounds</b> + your ratings` : ''}</div>
        ${d.pct < 1 ? `<div class="chips" style="margin-top:8px">${d.weakest.filter(w => w.move).map(w => `<button class="chip sm" data-act="move-open" data-id="${w.move.id}">${escapeHtml(w.move.name)} · ${STATE_LABELS[w.s]}</button>`).join('')}</div>` : ''}
      </div>`).join('')}

    ${liveEvidenceHTML(r)}

    <button class="btn ghost block" data-act="go" data-to="report" style="margin-top:16px">${ICON.doc} Coach report</button>

    <div class="section-head"><h2>Milestones</h2><span class="small muted">${ms.earned.length}/${ms.list.length}</span></div>
    <div class="badges">
      ${ms.list.map(m => `<div class="badge ${m.done ? 'done' : ''}" data-tip="${escapeHtml(m.done ? 'Earned' : `${Math.floor(m.value)} / ${m.n}`)}"><span class="b">${m.n}</span>${{ hours: 'mat hours', sessions: 'sessions', rounds: 'rounds', streak: 'week streak' }[m.kind]}</div>`).join('')}
    </div>

    <div class="card" style="margin-top:16px">
      <details class="method">
        <summary>How this is calculated <span class="muted">+</span></summary>
        <p>No federation sets fixed blue-belt criteria. The IBJJF only requires you to be 16 and leaves the rest to your instructor, so this model averages what academies, coaches and survey data agree on.</p>
        <ul>
          <li><b>Mat time (35%).</b> White to blue typically takes 150-300 mat hours. A survey of 1,948 practitioners found ~2.3 years on average, and most coaches say 1-3 years at 2-3 sessions a week. The target here is ${READINESS.hoursTarget}h plus ~${READINESS.roundsTarget} live rounds.</li>
          <li><b>Technical skill (40%).</b> The common standard is "hard to pin, hard to submit, hard to pass." That means escapes from mount, side and back; defence against the common submissions; guard retention with a sweep and attacks; a couple of passes; holding top positions and finishing standard subs; and a takedown or safe guard pull. Escapes carry the most weight because white belt is about survival and escapes come next.</li>
          <li><b>Live performance (15%).</b> Instructors promote on what they see in rolls: being competitive with peers and controlling newer white belts safely.</li>
          <li><b>Consistency (10%).</b> Attendance is the most cited non-technical factor.</li>
        </ul>
        <p><b>Evidence beats self-rating.</b> With 5+ positional rounds in an area, real success rates make up 60% of that area's score. With 6+ logged rolls, results against higher, similar and newer partners make up most of the live score.</p>
        <p>Unknown ratings are excluded. Areas without ratings or positional evidence have no weight.</p>
        <p class="small">Sources: ${READINESS.sources.map(s => `<a href="${s.url}" target="_blank" rel="noopener">${s.label}</a>`).join(' · ')}</p>
      </details>
    </div>
  `;
}

/* =========================================================
   SETTINGS
   ========================================================= */
function settingsSheetHTML() {
  const d = draft;
  const last = state.lastBackupAt;
  const promos = [...state.promotions].sort((a, b) => b.date.localeCompare(a.date));
  return `
    <h2 class="sheet-title">Settings</h2>
    <p class="sheet-sub">Rank, weekly goal, look and your data.</p>

    <div class="grid-2">
      <label class="field"><div class="lbl">Name <span class="opt">for reports</span></div><input type="text" data-bind="name" value="${escapeHtml(d.name)}" placeholder="Your name"></label>
      <label class="field"><div class="lbl">Gym <span class="opt">optional</span></div><input type="text" data-bind="gym" value="${escapeHtml(d.gym)}" placeholder="Academy"></label>
    </div>
    <div class="field"><div class="lbl">Belt</div>
      <div class="chips">${BELTS.map(b => chip(`${beltSwatch(b.id, 0)} ${b.name}`, d.belt === b.id, `data-act="set-belt" data-v="${b.id}"`)).join('')}</div>
    </div>
    <div class="field"><div class="lbl">Stripes</div>
      <div class="chips">${[0, 1, 2, 3, 4].map(n => chip(String(n), d.stripes === n, `data-act="d-set" data-k="stripes" data-v="${n}" data-num="1"`)).join('')}</div>
    </div>
    <div class="grid-2">
      <label class="field"><div class="lbl">At this belt since</div><input type="date" data-bind="since" value="${d.since}"></label>
      <label class="field"><div class="lbl">Started BJJ</div><input type="date" data-bind="started" value="${d.started}"></label>
    </div>

    <div class="field"><div class="lbl">Weekly target</div>
      <div class="inline-fields">
        <div class="stepper"><button type="button" data-act="d-step" data-k="perWeek" data-d="-1" data-min="1">−</button><span class="val">${d.perWeek}</span><button type="button" data-act="d-step" data-k="perWeek" data-d="1" data-max="7">+</button></div>
        <span class="small muted">now, ramping to</span>
        <div class="stepper"><button type="button" data-act="d-step" data-k="rampTo" data-d="-1" data-min="1">−</button><span class="val">${d.rampTo}</span><button type="button" data-act="d-step" data-k="rampTo" data-d="1" data-max="7">+</button></div>
      </div>
      <div class="small muted" style="margin-top:6px">After 4 weeks in a row at your target, Mat Log will suggest ramping up.</div>
    </div>

    <div class="field"><div class="lbl">Appearance</div>
      <div class="seg">${['auto', 'dark', 'light'].map(t => `<button type="button" class="${d.theme === t ? 'on' : ''}" data-act="d-set" data-k="theme" data-v="${t}">${capitalize(t === 'auto' ? 'match phone' : t)}</button>`).join('')}</div>
    </div>

    <div class="sheet-actions" style="position:static; padding-top:4px">
      <button type="button" class="btn ghost" data-act="sheet-close">Cancel</button>
      <button type="button" class="btn accent" data-act="save-settings">Save</button>
    </div>

    ${promos.length ? `<hr class="div"><div class="card-title">Promotion history</div>
      ${promos.map(p => `<div class="row between small" style="padding:6px 0; border-top:1px solid var(--line)"><span>${beltSwatch(p.belt, p.stripes)} ${beltInfo(p.belt).name}${p.stripes ? ` · ${p.stripes} stripe${p.stripes > 1 ? 's' : ''}` : ''}</span><span class="muted">${formatDate(p.date)}</span></div>`).join('')}` : ''}

    <hr class="div">
    <div class="card-title">Your data</div>
    <p class="small" style="color:var(--ink-2); margin:0 0 10px">Saved on this phone automatically. ${state.sessions.length} sessions, ${state.taps.length} taps. ${last ? `Last backup ${Math.floor((Date.now() - last) / 86400000)} days ago.` : 'No backup from this device yet.'} Backups are insurance against losing your phone. You don't need one to get app updates.</p>
    <div class="grid-2">
      <button type="button" class="btn ghost sm" data-act="backup">Back up</button>
      <button type="button" class="btn ghost sm" data-act="restore">Restore</button>
    </div>
    ${recoveryOptions()}
  `;
}
