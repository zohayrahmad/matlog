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
        ${s.spars?`<div class="note">${timingText(s)}${liveSeconds(s)!=null?' · calculated':''}</div>`:''}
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
    if (!recorded(s.rolls,[l.id])) return;
    const [loss,even,win]=Object.keys(OUTCOMES).map(key=>roundCell(s.rolls,l.id,key));
    parts.push(`vs ${l.short.toLowerCase()} ${loss} lost, ${even} even, ${win} controlled`);
  });
  if ((s.positional || []).length) {
    const w = s.positional.filter(p => p.result === 'win').length;
    parts.push(`positional ${w}/${s.positional.length}`);
  }
  if ((s.partners || []).length) parts.push(s.partners.slice(0, 3).map(escapeHtml).join(', '));
  return parts.length ? `<div class="note">${parts.join(' · ')}</div>` : '';
}

/* =========================================================
   SKILLS: game plan + library
   ========================================================= */
function renderSkills() {
  const tab=ui.skillsTab;
  return `<div class="game-heading">
    <h1 class="screen-title">${tab==='map'?'Move web':tab==='plan'?'My plans':'Library'}</h1>
    <div class="switcher">${['map','library'].map(v=>`<button data-act="skills-tab" data-v="${v}" aria-pressed="${v===tab}" >${v==='map'?'Web':capitalize(v)}</button>`).join('')}</div>
    </div>
    ${tab==='map' ? routeMapHTML() : tab==='plan'?gameplanHTML(): libraryHTML()}`;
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
    if (ui.scope==='core' && !m.core || ui.scope==='wish' && !state.moves[m.id]?.wish) return false;
    const positions=TECH.has(m.id)?[...m.from,...m.to]:m.placement?[m.placement.from,m.placement.to]:[];
    if (ui.libPos!=='all' && !positions.includes(ui.libPos)) return false;
    if (ui.libStage !== 'all' && moveState(m.id) !== Number(ui.libStage)) return false;
    const text = [m.name, m.cat, ...positions.map(p=>webPositions()[p]), ...(Array.isArray(m.aliases) ? m.aliases : [])].join(' ').toLowerCase();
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
        return `<div class="library-line"><button class="move-row" data-act="move-open" data-id="${escapeHtml(m.id)}">
          <span class="move-name">${escapeHtml(m.name)}${details.notes || details.link ? ICON.doc : ''}</span>
          <span class="move-level level-${level}">${STATE_LABELS[level]} ${levelMark(level)}</span>
        </button><button class="wish" data-act="wish" data-id="${escapeHtml(m.id)}" aria-pressed="${!!details.wish}" aria-label="Wishlist ${escapeHtml(m.name)}">${details.wish?'♥':'♡'}</button></div>`;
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
      <div class="scope">${[['core','Blue Belt Core'],['all','All techniques'],['wish','Wishlist']].map(([v,label])=>`<button data-act="library-scope" data-v="${v}" aria-pressed="${ui.scope===v}">${label}</button>`).join('')}</div>
      <label class="library-search">
        <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10" cy="10" r="7"/><path d="M15 15l6 6"/></svg>
        <input type="search" data-input="lib-search" value="${escapeHtml(ui.libSearch)}" placeholder="Search techniques" aria-label="Search techniques">
      </label>
      <div class="library-filters">
        ${filterMenu('libPos','Position',[['all','Position'],...Object.entries(webPositions())])}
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
    <div class="profile-path">${movePathHTML(m)}</div>
    <div class="picker-heading">Tap a stage to save</div>
    <div class="stage-picker">
      ${STATE_LABELS.map((name, i) => `<button class="level-${i}" data-act="m-state" data-v="${i}" aria-pressed="${i === level}">
        ${levelMark(i)}<span><strong>${name}</strong><small>${i === 0 && level ? 'Clear rating and keep history' : STATE_HINTS[i]}</small></span>
        ${i === level ? ICON.check : ''}
      </button>`).join('')}
    </div>
    ${level || last ? `<label class="correction"><input type="checkbox" data-input="correction">Correct a previous rating</label>` : ''}
    <div class="rating-stamp">${last ? `${ratingKinds[last.kind]} · ${ratingDate(last.date)}` : level ? 'Self-rated baseline · Date unknown' : 'No previous rating'}</div>
    <div class="profile-actions">
      <button class="text-action" data-act="wish" data-id="${id}">${state.moves[id].wish?'♥ Saved':'♡ Wishlist'}</button>
      <button class="text-action" data-act="uneven" data-id="${id}">${state.moves[id].inconsistent?'✓ Inconsistent':'Mark inconsistent'}</button>
    </div>${TECH.get(m.id)?.aliases.length?`<div class="caption">Also called ${escapeHtml(m.aliases.join(', '))}</div>`:''}
    ${m.cue?`<p class="caption">${escapeHtml(m.cue)}</p>`:''}`}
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
        const plan = { moves: [], note: '', ...state.gameplan[p.id] };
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
    <p class="sheet-sub">A reminder for when the position comes up.</p>
    <label class="field"><div class="lbl">Focus</div><input type="text" data-bind="theme" value="${escapeHtml(draft.theme)}" placeholder="e.g. Elbow-knee escape from mount"></label>
    <label class="field"><div class="lbl">What success looks like <span class="opt">optional</span></div><textarea data-bind="success" placeholder="e.g. Make space for my knee before turning">${escapeHtml(draft.success)}</textarea></label>
    <div class="field"><div class="lbl">Ideas</div><div class="chips">
      ${coachFindings().filter(f => f.group === 'patterns' && !f.followUp).map(f => ({text:f.suggestion})).map(p => chip(escapeHtml(p.text), false, `data-act="d-set" data-k="theme" data-v="${escapeHtml(p.text)}"`)).join('') || '<span class="small muted">Log a few sessions and suggestions appear here.</span>'}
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
function reviewEvidenceHTML(r) {
  const ps = POSITIONAL.filter(p => r.positional[p.id]);
  if (!ps.length && !r.drills) return '';
  return `<div class="card"><div class="card-title">Live evidence</div>
    ${ps.map(p => { const x = r.positional[p.id]; return `<div class="row between small" style="padding:4px 0"><span>${p.label}</span><span>${x.win}/${x.n} ${p.win.toLowerCase()}</span></div>`; }).join('')}
    ${r.drills ? `<div class="small muted" style="margin-top:6px">${r.drills} drill session${r.drills > 1 ? 's' : ''} logged.</div>` : ''}
  </div>`;
}

function trainingReviewHTML() {
  const r = buildReview(ui.reviewMode, ui.reviewAnchor);
  const isCurrent = r.from <= todayISO() && todayISO() < r.to;
  const label = ui.reviewMode === 'week'
    ? `${formatShort(r.from)} – ${formatShort(addDays(r.to, -1))}`
    : formatMonthYear(r.from);
  const feelings = r.sessions.filter(s => disciplineOf(s) === 'nogi' && s.rollFeel);
  const current = r.confirmed;
  const note = (state.reviews[r.key] || {}).note || '';
  const series = weeklySeries(12, isCurrent ? todayISO() : addDays(r.to, -1));

  return `

    ${homeRow('analytics','Training analytics','30 days · 90 days · Lifetime · Wrapped')}
    <div class="seg" style="margin-bottom:12px">
      <button class="${ui.reviewMode === 'week' ? 'on' : ''}" data-act="review-mode" data-v="week">Week</button>
      <button class="${ui.reviewMode === 'month' ? 'on' : ''}" data-act="review-mode" data-v="month">Month</button>
    </div>
    <div class="row between" style="margin-bottom:12px">
      <button class="icon-btn" data-act="review-step" data-d="-1" aria-label="Previous">${ICON.back}</button>
      <div style="text-align:center"><div style="font-weight:700">${label}</div><div class="small muted">${isCurrent ? 'In progress' : ''}</div></div>
      <button class="icon-btn" data-act="review-step" data-d="1" aria-label="Next" ${isCurrent ? 'disabled style="opacity:.3"' : ''}>${ICON.next}</button>
    </div>

    <div class="period-stats">
      <div><b>${current.count}${r.targetSessions ? `<small> / ${r.targetSessions}</small>` : ''}</b>Sessions</div>
      <div><b>${current.timed ? current.hours.toFixed(1) + 'h' : '–'}</b>Mat time</div>
      <div><b>${current.counted ? current.rounds + (current.partial ? '+' : '') : '–'}</b>Rounds</div>
    </div>
    <p class="period-caption">No-gi${current.count < r.cur.count ? ` · ${current.count} of ${r.cur.count} logs confirmed` : ''}
      ${current.count ? ` · Time in ${current.timed}/${current.count} · Rounds in ${current.counted}/${current.count}` : ''}
    </p>
    ${developmentReview(periodStats(r.from,r.to))}
    ${feelings.length ? `<p class="period-caption">Latest roll feel · ${ROLL_FEELS[feelings[0].rollFeel]} on ${formatShort(feelings[0].date)} · ${feelings.length}/${current.count} rated</p>` : ''}
    ${r.previous ? `<p class="period-caption">Previous ${ui.reviewMode} · ${r.previous.count} of ${r.prev.count} logs confirmed no-gi</p>` : ''}
    <section class="home-block">
      <div class="home-title"><h2>Sessions per week</h2><span>No-gi · 12 weeks</span></div>
      ${series.some(s=>s.sessions) ? `<button class="series-link" data-act="period-logs" data-from="${addDays(weekStart(isCurrent?todayISO():addDays(r.to,-1)),-77)}" data-to="${r.to}" aria-label="View source sessions">${weekBarsSVG(series)}</button>` : '<p class="period-caption">No confirmed sessions in these weeks.</p>'}
    </section>

    ${r.tags.length ? `<div class="card"><div class="card-title">Struggles · ${r.eligible} eligible logs</div>
      ${hbarsHTML(r.tags.map(([t,n]) => [tagLabel(t), n, `${n} of ${r.eligible} eligible logs`]), {max:r.eligible})}</div>` : ''}
    ${r.cur.count ? `<div class="section-head"><h2>Training details</h2>
      <button class="text-action" data-act="review-logs" data-date="${r.from}">All logs · ${r.cur.count} ${ICON.chev}</button></div>` : ''}
    ${current.count < r.cur.count ? `<p class="period-caption">${trainingSummary(r.cur)} including historical records</p>` : ''}
    ${r.taps.inCount + r.taps.outCount ? `<div class="card"><div class="card-title">Recorded taps</div><p class="small muted">Counts may be partial.</p>
      <div class="grid-2">
        <div><div class="small muted" style="margin-bottom:6px">Caught me · ${r.taps.inCount}</div>${hbarsHTML(r.taps.caughtBy.map(([k, n]) => [subLabel(k), n]), { cls: 'accent' })}</div>
        <div><div class="small muted" style="margin-bottom:6px">I caught · ${r.taps.outCount}</div>${hbarsHTML(r.taps.caught.map(([k, n]) => [subLabel(k), n]), { cls: 'green' })}</div>
      </div></div>` : ''}

    ${roundReport(r.sessions)}
    ${reviewEvidenceHTML(r)}

    ${r.focus.length ? `<div class="card"><div class="card-title">Focus</div>
      ${r.focus.map(f => `<div class="row between" style="padding:6px 0; font-size:13px"><span style="flex:1">${escapeHtml(f.f.theme)}</span><span class="muted">${f.tried} tried · <b style="color:var(--green)">${f.worked} worked</b></span></div>`).join('')}</div>` : ''}

    ${r.movesWorked.length ? `<div class="card"><div class="card-title">Moves worked</div><div class="chips">
      ${r.movesWorked.map(([id, n]) => { const m = moveById(id); return m ? `<span class="tag">${escapeHtml(m.name)}${n > 1 ? ` ×${n}` : ''}</span>` : ''; }).join('')}</div></div>` : ''}

    ${r.injuries.length || r.notes.length ? `<div class="card"><div class="card-title">Notes</div>
      ${r.injuries.map(i => `<div class="small" style="padding:4px 0"><span class="tag inj">${escapeHtml(i.what)}</span> <span class="muted">${formatShort(i.date)}</span></div>`).join('')}
      ${r.notes.map(n => `<div class="small" style="padding:4px 0"><span class="muted">${formatShort(n.date)}</span> ${escapeHtml(n.text)}</div>`).join('')}</div>` : ''}

    <div class="section-head"><h2>Ideas for next time</h2></div>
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
    case 'time': return `Time recorded in ${r.all.timed}/${r.sessions} logs · Rounds in ${r.all.counted}/${r.sessions}`;
    case 'skill': return `${r.assessed} rated out of ${READINESS.domains.reduce((a, d) => a + d.moves.length, 0)} blue-belt core moves`;
    case 'live': {
      const n = Object.values(r.rolls).reduce((a, x) => a + x.n, 0);
      const parts = [];
      if (n) parts.push(`${n} logged round${n > 1 ? 's' : ''} by level${n < 6 ? ' (6+ needed)' : ''}`);
      if (r.ratedCount) parts.push(`rolls felt ${feelWord(r.avgFeel)} (${r.ratedCount} rated${r.ratedCount < 3 ? ', 3+ needed' : ''})`);
      return parts.length ? capitalize(parts.join(' · ')) + '.' : 'No historical roll results. Overall feel in quick logs is recorded separately.';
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
      <div class="card small muted">No historical positional or partner-level results in this period. Quick logs keep the overall feel separate from partner groups.</div>`;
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
      <button class="icon-btn" data-act="back" data-to="review" aria-label="Back">${ICON.back}</button>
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

    ${pr.sample.timed ? `<div class="card">
      <div class="card-title">Mat-time benchmark (${READINESS.hoursTarget}h)</div>
      <div class="small" style="line-height:1.6">
        <div class="row between"><span>At your last 8 weeks' pace (${pr.recentHoursPerWeek.toFixed(1)}h/wk)</span><b>${pr.hoursLeft <= 0 ? 'Reached' : pr.atRecent ? formatMonthYear(pr.atRecent) : '–'}</b></div>
        ${weeklyTarget() ? `<div class="row between"><span>At ${weeklyTarget()}×/week</span><b>${pr.hoursLeft <= 0 ? 'Reached' : pr.atTarget ? formatMonthYear(pr.atTarget) : '–'}</b></div>` : ''}
      </div>
      <div class="small muted" style="margin-top:8px">${pr.hoursLeft.toFixed(0)} hours to go at ~${(pr.avgSessionHours * 60).toFixed(0)} min a session (${pr.sample.timed}/${pr.sample.count} recent logs timed).</div>
    </div>` : ''}

    <div class="section-head"><h2>Blue belt checklist</h2><span class="small muted">${met}/${r.checklist.length}</span></div>
    <div class="card">
      ${r.checklist.map(c => `
        <div class="check"><span class="ic s${c.status}">${c.status === 2 ? '✓' : c.status === 1 ? '~' : ''}</span><span>${c.label}${c.evidence ? `<br><span class="small muted">${escapeHtml(c.evidence)}</span>` : ''}</span><span class="grp">${c.group}</span></div>`).join('')}
      <div class="small muted" style="margin-top:10px">✓ met · ~ developing. Historical positional results and roll records contribute where available.</div>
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
      <label class="field"><div class="lbl">Name <span class="opt">optional</span></div><input type="text" data-bind="name" value="${escapeHtml(d.name)}" placeholder="Your name"></label>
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

    <div class="field"><div class="lbl">Weekly target <span class="opt">optional</span></div>
      ${targetStepper(d.perWeek)}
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
