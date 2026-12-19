/* Home and the local evidence viewer. Nothing on Home creates a training log. */
function athleteHTML() {
  const name = String(state.profile.name || '').trim();
  const initials = name.split(/\s+/).slice(0,2).map(w => Array.from(w)[0]).join('').toUpperCase();
  const days = daysBetween(toISODate(state.startedAt), todayISO());
  const months = Math.floor(days / 30.4375);
  const duration = months >= 12 ? Math.floor(months/12) + 'y ' + months%12 + 'm' :
    months ? months + ' mo' : days + (days === 1 ? ' day' : ' days');
  const details = [state.profile.gym, days > 0 && duration + ' training'].filter(Boolean);
  return `<div class="athlete">
    <button class="avatar" data-act="settings" aria-label="Athlete settings">${escapeHtml(initials) ||
      '<svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="4"/><path d="M4 21v-2c0-6 16-6 16 0v2"/></svg>'}</button>
    <div><h1>${escapeHtml(name) || 'Your training'}</h1>
      <div>${escapeHtml(details.join(' · ')) || 'No-gi Jiu-Jitsu'}</div>
    </div>
    <button class="icon-btn" data-act="dashboard" aria-label="Customise Home">
      <svg viewBox="0 0 24 24"><path d="M3 7h3m5 0h10M3 17h10m5 0h3"/><circle cx="8.5" cy="7" r="2.5"/><circle cx="15.5" cy="17" r="2.5"/></svg>
    </button>
  </div>`;
}

function homeWeekHTML() {
  const today = todayISO(), from = weekStart(today);
  const logs = sessionsBetween(from, addDays(today,1)).filter(s => disciplineOf(s) === 'nogi');
  const week = totals(logs);
  const days = WEEKDAYS.map((label,i) => {
    const date = addDays(from,i);
    return { label, date, ...totals(logs.filter(s => s.date === date)) };
  });
  const scale = Math.max(...days.map(d => d.minutes), 1);
  const goal = weeklyTarget();
  const unconfirmed = sessionsBetween(from, addDays(today,1)).filter(s => disciplineOf(s) === 'unknown').length;
  return `<section class="training-week">
    <div class="home-title"><h2>Mat time</h2><span>${formatShort(from)} – ${formatShort(addDays(from,6))}</span></div>
    <div class="week-body"><div class="week-total"><strong>${week.count}${goal ? `<small> / ${goal}</small>` : ''}</strong>
      <span>${week.count === 1 && !goal ? 'session' : 'sessions'}</span>
      ${week.timed ? `<b>${Math.floor(week.minutes/60) ? Math.floor(week.minutes/60) + 'h ' : ''}${week.minutes%60 ? week.minutes%60 + 'm' : ''}</b>` : ''}
    </div>
    <div class="week-plot">
      ${days.map(d => `<button data-act="week-day" data-date="${d.date}" ${d.date > today ? 'disabled' : ''}
        aria-label="${formatDate(d.date)} · ${trainingSummary(d)}" ${d.date === today ? 'aria-current="date"' : ''}>
        <span class="week-track">${d.timed ? `<strong class="${d.minutes/scale < .45 ? 'above' : ''}">${d.minutes}m</strong>` : ''}${d.count ? `<i style="height:${Math.max(12,100*d.minutes/scale)}%" class="${d.timed ? '' : 'untimed'}"></i>` : ''}</span>
        ${d.label}</button>`).join('')}
    </div>
    </div>
    ${week.timed < week.count ? `<div class="small muted">Time recorded for ${week.timed} of ${week.count} sessions</div>` : ''}
    ${unconfirmed ? `<button class="text-action" data-act="settings">${unconfirmed} unconfirmed · Review discipline ${ICON.chev}</button>` : ''}
  </section>`;
}

function homeActionsHTML(prefs, findings) {
  const scheduled = plannedToday(prefs);
  const cue = scheduled && cueFor(prefs,findings);
  return `<div class="home-actions">
    <button data-act="update-moves">${ICON.skills} Update moves</button>
    <button data-act="training-today" aria-pressed="${scheduled}">${scheduled ? ICON.check : ICON.log} Training today</button>
  </div>
  ${cue ? `<div class="today-cue"><div class="eyebrow">Optional cue</div>
    <button class="text-action" data-act="cue-move" data-id="${cue.moveId}">${escapeHtml(cue.title)} ${ICON.chev}</button>
    <div>${escapeHtml(cue.text)}</div></div>` : ''}`;
}

function findingLabel(item) {
  if (item.pinned) return 'Pinned';
  if (item.followUp) return 'Follow-up';
  return {patterns:'Recurring',practice:'Reflection',progress:'Progress',routes:'Game plan'}[item.group];
}

function findingText(item) {
  return `<h3>${escapeHtml(item.title)}</h3>
    <div class="finding-evidence">${escapeHtml(item.evidence)}</div>
    <p>${escapeHtml(item.suggestion)}</p>`;
}

function homeCoachHTML(items, fresh) {
  const last=state.sessions.find(s=>disciplineOf(s)==='nogi');
  const change=items.find(f=>f.id.startsWith('stage/') && (!last || f.date>=last.date));
  const gap=items.find(f=>f.id.startsWith('check/'));
  const priority=items[0]?.pinned || items[0]?.priority || items[0]?.followUp || items[0]?.weight>=90;
  const timely=items.find(f=>f.logs.length && last && f.logs[0].date>=last.date && f.weight>=70);
  const top=priority?items[0]:change || timely || gap || items[0];
  const prompt=!development().assessed && !top;
  const label=top?.id.startsWith('stage/')?'Stage change':top?.key?'Next check':top?findingLabel(top):prompt?'First assessment':'Technical review';
  const check=top?.moveId && byCheck(evidenceLink(top.moveId).key);
  const action=prompt?`<button class="next-step" data-act="area" data-area="0">Assess escapes ${ICON.next}</button>`:
    top?.key || check ? `<button class="next-step" data-act="area" data-area="${top.area??check.area}" data-key="${top.key||check.key}">Review ${RUBRIC.areas[top.area??check.area].short.toLowerCase()} ${ICON.next}</button>`:'';
  return `<section class="briefing">
    <div class="bench-top"><span class="kicker">${label}</span>
      <button class="text-action" data-act="coach">Mat Coach ${ICON.chev}</button></div>
    <h2>${top?escapeHtml(top.title):prompt?'Build your first baseline':'Review your game'}</h2>
    <p>${top?escapeHtml(top.evidence):prompt?'Start with three escapes. Rate the ones you know and leave the rest open.':'Revisit a position or update your ratings when something changes.'}</p>
    <div class="brief-actions">${action}
      ${top?`<button class="text-action" data-act="finding" data-id="${escapeHtml(top.id)}">Evidence ${ICON.chev}</button>`:
        fresh?'<button class="text-action" data-act="restore">Restore backup</button>':'<button class="text-action" data-act="update-moves">Open library</button>'}</div>
  </section>`;
}

function homeProgressHTML() {
  if (state.belt!=='white') return archiveHTML();
  const d=development();
  return `<button class="compact-score" data-act="open-performance">
    <span class="bench-top"><b>Blue belt development</b><span>${coverageText(d)}</span></span>
    ${coverageRail(d)}
    <span class="bench-top"><span>${d.index==null?d.assessed+'/24 assessed':d.index+'/100'} · ${d.live} live · ${bounds(d)}</span>${ICON.chev}</span>
  </button>`;
}

function homeRow(action, title, description = '', attrs = '', icon = '') {
  return `<button class="home-row" data-act="${action}" ${attrs}>${icon}
    <span>${escapeHtml(title)}${description ? `<small>${escapeHtml(description)}</small>` : ''}</span>${ICON.chev}</button>`;
}

function recentHTML() {
  const recent = state.sessions.slice(0,3);
  if (!recent.length) return '';
  return `<section class="home-block">
    <div class="home-title"><h2>Recent sessions</h2>
      <button class="text-action" data-act="all-logs">View all ${ICON.chev}</button></div>
    ${recent.map(s => homeRow('log-edit', s.covered || sessionTypeLabel(s.type),
      [ratingDate(s.date),s.minutes != null && s.minutes + ' min',roundText(s),
       disciplineOf(s)==='unknown' && 'Unconfirmed',disciplineOf(s)==='gi' && 'Gi'].filter(Boolean).join(' · '),
      `data-id="${escapeHtml(s.id)}"`)).join('')}
  </section>`;
}

function focusHTML() {
  return `<section class="home-block"><div class="home-title"><h2>Personal focus</h2>
    ${state.focus.length < 3 ? `<button class="text-action" data-act="focus-new">${ICON.plus} Add</button>` : ''}</div>
    ${state.focus.map(f => homeRow('focus-edit', f.theme, f.success, `data-id="${escapeHtml(f.id)}"`)).join('') ||
      '<span class="small muted">Keep a reminder for your next class.</span>'}
  </section>`;
}

function renderHome() {
  const prefs = homePreferences(), findings = coachFindings();
  const fresh = !state.sessions.length && !getAllMoves().some(m => moveState(m.id));
  const sections = visibleSections(prefs);
  const content = {
    week:homeWeekHTML, coach:() => homeCoachHTML(findings,fresh), progress:homeProgressHTML,
    recent:recentHTML, focus:focusHTML, tools:toolsHTML,
  };
  const actions = homeActionsHTML(prefs,findings);
  const split=sections.findIndex((id,i)=>i>0 && !['week','coach','progress'].includes(id));
  const leading=sections.slice(0,split<0?sections.length:split);
  const rest=sections.slice(leading.length);
  return athleteHTML()+`<div class="home-layout"><div>
    ${leading.map(id=>content[id]()).join('')}${actions}</div>
    <div>${rest.map(id=>content[id]()).join('')}
    <button class="text-action customise" data-act="dashboard">${ICON.edit} Customise Home</button></div></div>`;
}

function coachHTML(group) {
  const findings = coachFindings();
  const filtered = group ? findings.filter(i => i.group === group) : findings;
  const prefs = homePreferences();
  const priority = WORK_TAGS.find(t => t.id === prefs.priority);
  const unknown = state.sessions.filter(s => disciplineOf(s) === 'unknown').length;
  return `<h2 class="sheet-title">Mat Coach</h2>
    <p class="sheet-sub">Based on your ratings, game plan and confirmed no-gi logs.
      ${unknown ? unknown + ' unconfirmed sessions excluded.' : ''}</p>
    <div class="questions">
      ${Object.entries(QUESTIONS).map(([key,label]) => `<button data-act="coach" data-group="${key}" aria-pressed="${key === group}">
        ${label}<span>${findings.filter(i=>i.group===key).length}</span></button>`).join('')}
    </div>
    <button class="text-action" data-act="dashboard">${priority ? 'Your priority · ' + priority.label : 'Set a priority'} ${ICON.chev}</button>
    <h3>${QUESTIONS[group] || 'All findings'}</h3>
    ${filtered.map(i => homeRow('finding', i.title, i.evidence, `data-id="${escapeHtml(i.id)}"`)).join('') ||
      '<p class="sheet-sub">Nothing qualifies here yet.</p>'}
    <div class="sheet-actions"><button class="btn block" data-act="sheet-close">Done</button></div>`;
}

function findingHTML(item) {
  const pos = GAMEPLAN_POSITIONS.find(p => p.id === item.posId);
  const move = moveById(item.moveId);
  const choices = item.followUp ? [['clear','Reopen'],['resolved','Keep resolved']] :
    [[item.pinned ? 'clear' : 'pinned',item.pinned ? 'Unpin' : 'Pin'],['dismissed','Dismiss'],['resolved','Resolved'],['irrelevant','Not relevant']];
  return `<div class="finding">
    <button class="text-action sheet-title" data-act="coach" data-group="${item.group}">${ICON.back} Mat Coach</button>
    ${findingText(item)}
    ${item.id.startsWith('recall/') ? '<p>Keep this cue if it still helps, or mark it resolved.</p>' : ''}
    ${item.group === 'patterns' ? '<p class="small muted">Based on recorded details only. Untagged sessions and partial tap counts may leave gaps.</p>' : ''}
    ${move ? homeRow('cue-move', move.name, item.group === 'progress' ? 'Rating history' : 'Related technique',
      `data-id="${escapeHtml(move.id)}" data-pane="${item.group === 'progress' ? 'history' : 'stage'}"`,ICON.skills) : ''}
    ${item.area!=null ? homeRow('area','Review checks',item.title,`data-area="${item.area}" data-key="${item.key}"`):''}
    ${item.mapPos ? homeRow('map-root','Open Move Web',webPositions()[item.mapPos],`data-pos="${item.mapPos}"`):''}
    ${pos ? homeRow('gp-open', pos.label, 'Game plan', `data-id="${pos.id}"`) : ''}
    ${item.compId ? homeRow('coach-comp','Competition details','',`data-id="${escapeHtml(item.compId)}"`, ICON.trophy) : ''}
    <div class="finding-actions">${choices.map(([key,label]) =>
      `<button class="chip" data-act="decision" data-status="${key}">${label}</button>`).join('')}</div>
    ${item.logs.length ? `<h3>Source logs · ${item.logs.length}</h3>
      ${item.logs.map(s => `<div class="history-month">${ratingDate(s.date)}</div>${sessionCardHTML(s)}`).join('')}` : ''}
    <div class="sheet-actions"><button class="btn block" data-act="sheet-close">Done</button></div>
  </div>`;
}

function targetStepper(n) {
  return `<div class="stepper">
    <button type="button" data-act="d-step" data-k="perWeek" data-d="-1" data-min="0" aria-label="Reduce target" ${n ? '' : 'disabled'}>−</button>
    <span class="val">${n || 'Off'}</span>
    <button type="button" data-act="d-step" data-k="perWeek" data-d="1" data-max="14" aria-label="Increase target" ${n >= 14 ? 'disabled' : ''}>+</button>
  </div>`;
}

function preferenceMenu(key,label,empty,options) {
  return `<label class="field"><span class="lbl">${label}</span><span class="log-select">
    <select data-bind="${key}"><option value="">${empty}</option>
      ${options.map(o => `<option value="${escapeHtml(o.id)}" ${draft[key] === o.id ? 'selected' : ''}>${escapeHtml(o.label || o.name)}</option>`).join('')}
    </select>${ICON.chev}</span></label>`;
}

function dashboardHTML() {
  const d = draft;
  const decisions = Object.entries(d.decisions).filter(([,v]) => isRecord(v) && v.title);
  return `<div class="dashboard"><h2 class="sheet-title">Customise Home</h2>
    <div class="target-row"><b>Weekly target</b>${targetStepper(d.perWeek)}</div>
    <h3>Training days</h3>
    <p class="sheet-sub">Optional. Show a cue on selected days. Only a saved log counts as training.</p>
    <div class="day-options">${WEEKDAYS.map((day,i) => `<button aria-label="${day}" aria-pressed="${d.days.includes(i)}" data-act="schedule" data-i="${i}">${day.slice(0,2)}</button>`).join('')}</div>
    ${preferenceMenu('priority','Coaching priority','No preference',WORK_TAGS)}
    ${preferenceMenu('favourite','Favourite position','None selected',GAMEPLAN_POSITIONS)}
    ${preferenceMenu('cueMove','Technique for your cue','Choose for me',getAllMoves().sort((a,b)=>a.name.localeCompare(b.name)))}
    <h3>Home sections</h3><p class="sheet-sub">Pinned sections appear first, in the order below.</p>
    ${d.order.map((key,i) => {
      const name = HOME_SECTIONS[key], hidden = d.hidden.includes(key), pinned = d.pinned.includes(key);
      return `<div class="section-option">
        <button data-act="d-toggle" data-k="hidden" data-v="${key}" aria-pressed="${!hidden}"><span>${hidden ? '' : ICON.check}</span>${name}</button>
        <button data-act="d-toggle" data-k="pinned" data-v="${key}" aria-label="Pin ${name}" aria-pressed="${pinned}" ${hidden ? 'disabled' : ''}>${pinned ? 'Unpin' : 'Pin'}</button>
        <button data-act="reorder" data-i="${i}" data-d="-1" aria-label="Move ${name} up" ${!i ? 'disabled' : ''}>${ICON.chev}</button>
        <button data-act="reorder" data-i="${i}" data-d="1" aria-label="Move ${name} down" ${i === d.order.length - 1 ? 'disabled' : ''}>${ICON.chev}</button>
      </div>`;
    }).join('')}
    ${decisions.length ? `<details class="decision-list"><summary>Coach choices · ${decisions.length}</summary>
      ${decisions.map(([id,v]) => `<div class="target-row"><span>${escapeHtml(v.title)} · ${escapeHtml(v.status)}</span>
        <button class="text-action" data-act="clear-decision" data-id="${escapeHtml(id)}">Reset</button></div>`).join('')}
      </details>` : ''}
    <div class="sheet-actions"><button class="btn ghost" data-act="sheet-close">Cancel</button><button class="btn accent" data-act="dashboard-save">Save</button></div>
  </div>`;
}

function savePreferences(home, target = weeklyTarget()) {
  const next = { ...state, goals:withTarget(target), settings:{ ...state.settings, home } };
  if (!tryAssessment(() => writeState(next))) return false;
  state = next;
  renderScreen();
  return true;
}

function showJourney(date = '', period = '') {
  ui.journeyDate = period ? '' : date;
  ui.journeyWeek = period === 'week' ? date : '';
  ui.journeyMonth = monthStart(date || todayISO());
  ui.monthly = period === 'month';
  ui.logSearch = '';
  ui.scroll.log = 0;
  show('log');
  if (date) $('#logList').scrollIntoView({ block:'nearest' });
}

const HOME_ACTIONS = {
  'review-logs': el => showJourney(el.dataset.date, ui.reviewMode),
  'week-day': el => showJourney(el.dataset.date),
  'all-logs': () => showJourney(),
  'training-today': () => {
    const prefs = homePreferences();
    const on = plannedToday(prefs);
    prefs.trainingDate = on ? '' : todayISO();
    prefs.skipDate = on ? todayISO() : '';
    savePreferences(prefs);
  },
  'cue-move': el => openMove(el.dataset.id, el.dataset.pane || 'stage'),
  'coach-comp': el => { closeSheet(); ACTIONS['comp-open'](el); },
  coach: el => {
    const group = el.dataset.group;
    draft = {kind:'coach', group:group === draft?.group && draft?.kind === 'coach' ? null : group};
    openSheet(coachHTML(draft.group));
  },
  finding: el => {
    const item = coachFindings().find(i => i.id === el.dataset.id);
    if (!item) return;
    draft = {kind:'finding', item};
    openSheet(findingHTML(item));
  },
  decision: el => {
    const {item} = draft, status = el.dataset.status;
    const prefs = homePreferences();
    prefs.decisions = {...prefs.decisions};
    if (status === 'clear') delete prefs.decisions[item.id];
    else prefs.decisions[item.id] = makeDecision(item,status);
    if (savePreferences(prefs)) { closeSheet(); toast('Coach updated'); }
  },
  dashboard: () => {
    draft = {...JSON.parse(JSON.stringify(homePreferences())), kind:'dashboard', perWeek:weeklyTarget()};
    openSheet(dashboardHTML());
  },
  'clear-decision': el => {
    delete draft.decisions[el.dataset.id];
    rerenderSheet();
    const list = $('.decision-list');
    if (list) list.open = true;
  },
  schedule: el => {
    const n = Number(el.dataset.i);
    draft.days = draft.days.includes(n) ? draft.days.filter(i => i !== n) : [...draft.days,n];
    if (n === daysBetween(weekStart(todayISO()),todayISO())) draft.skipDate = draft.trainingDate = '';
    el.setAttribute('aria-pressed', String(draft.days.includes(n)));
  },
  reorder: el => {
    const i = Number(el.dataset.i), j = i + Number(el.dataset.d);
    draft.order.splice(j,0,draft.order.splice(i,1)[0]);
    rerenderSheet();
  },
  'dashboard-save': () => {
    const {kind,perWeek,...prefs} = draft;
    if (savePreferences(prefs,perWeek)) { closeSheet(); toast('Home updated'); }
  },
};
