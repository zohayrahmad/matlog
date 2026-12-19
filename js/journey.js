/* Local dates throughout. A session with an unknown duration still marks its day. */
const WEEKDAYS = ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];

function monthDays(month) {
  const start = monthStart(month);
  const end = addMonths(start, 1);
  const byDate = new Map();
  for (const s of sessionsBetween(start, end)) {
    if (!byDate.has(s.date)) byDate.set(s.date, []);
    byDate.get(s.date).push(s);
  }
  const dates = [];
  for (let date = start; date < end; date = addDays(date, 1)) {
    const t = totals(byDate.get(date) || []);
    dates.push({ date, ...t, intensity: !t.count ? 0 : !t.timed ? 1 : t.minutes < 60 ? 2 : t.minutes < 90 ? 3 : 4 });
  }
  return { offset: daysBetween(weekStart(start), start), dates };
}

function journeyResults({ date, month, monthly, week, search = '' }) {
  const terms = search.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const base = date ? state.sessions.filter(s => s.date === date) :
    week ? sessionsBetween(week,addDays(week,7)) : monthly ? sessionsBetween(month, addMonths(month, 1)) : state.sessions;
  if (!terms.length) return base;
  const taps = new Map();
  for (const t of state.taps) {
    if (!t.sessionId) continue;
    if (!taps.has(t.sessionId)) taps.set(t.sessionId, []);
    taps.get(t.sessionId).push(t.sub, subLabel(normalizeSub(t.sub)));
  }
  const moves = new Map(getAllMoves().map(m => [m.id, m.name]));
  return base.filter(s => {
    const text = [s.date, ratingDate(s.date), sessionTypeLabel(s.type), s.covered, s.notes,
      s.workOnNote, s.injury, s.workedNote, s.rollFeel, ...(s.opponents || []),
      ...Object.values(s.legacy || {}), ...(s.worked || []).map(tagLabel),
      ...s.workOn.map(tagLabel), ...s.moves.map(id => moves.get(id) || id), ...(taps.get(s.id) || [])]
      .filter(Boolean).join(' ').toLowerCase();
    return terms.every(term => text.includes(term));
  });
}

function journeyMonthHTML(month) {
  const { offset, dates } = monthDays(month);
  const today = todayISO();
  const summary = totals(sessionsBetween(month, addMonths(month, 1)));
  return `<div class="month-controls">
      <button class="icon-btn" data-act="calendar-step" data-step="-1" aria-label="Previous month">${ICON.back}</button>
      <label class="month-picker">${formatMonthYear(month)}${ICON.chev}
        <input type="month" aria-label="Select month" data-calendar-month value="${month.slice(0,7)}" max="${today.slice(0,7)}">
      </label>
      <button class="icon-btn" data-act="calendar-step" data-step="1" aria-label="Next month" ${month >= monthStart(today) ? 'disabled' : ''}>${ICON.next}</button>
    </div>
    <button class="month-totals" data-act="calendar-filter" aria-label="${escapeHtml(trainingSummary(summary))} · Filter month">
      <span><b>${summary.count}</b>Sessions</span>
      <span><b>${summary.timed?summary.hours.toFixed(1)+'h':'–'}</b>Mat time</span>
      <span><b>${summary.counted?summary.rounds+(summary.partial?'+':''):'–'}</b>Rounds</span>
      <span>${ui.monthly && !ui.journeyDate?'All dates':'View logs'} ${ICON.chev}</span>
    </button>
    <div class="calendar-grid">
      ${WEEKDAYS.map(day => `<span aria-hidden="true">${day}</span>`).join('')}
      ${dates.map(({ date, count, timed, minutes, intensity }, i) => {
        const title = ratingDate(date) + ' · ' + count + (count === 1 ? ' session' : ' sessions') +
          (timed ? ' · ' + minutes + ' recorded minutes' : '');
        return `<button data-act="calendar-day" data-date="${date}" aria-pressed="${ui.journeyDate === date}"
          aria-label="${escapeHtml(title)}" ${date === today ? 'aria-current="date"' : ''}
          ${!i ? 'style="grid-column-start:' + (offset+1) + '"' : ''} ${date > today && !count ? 'disabled' : ''}>
          <span class="heat-${intensity}">${Number(date.slice(-2))}${count > 1 ? '<i></i>' : ''}</span></button>`;
      }).join('')}
    </div>
    <div class="calendar-key"><span><i class="heat-1"></i>Untimed</span><span><i class="heat-2"></i>&lt;60m</span><span><i class="heat-3"></i>60–89m</span><span><i class="heat-4"></i>90m+</span></div>
    ${summary.count && (summary.timed<summary.count || summary.counted<summary.count)?`<p class="caption">Time recorded for ${summary.timed}/${summary.count} · Rounds for ${summary.counted}/${summary.count}</p>`:''}`;
}

function logListHTML() {
  const date = ui.journeyDate;
  const month = ui.journeyMonth || monthStart(todayISO());
  const week = ui.journeyWeek;
  const rows = journeyResults({ date, month, week, monthly: ui.monthly, search: ui.logSearch });
  const filtered = date || week || ui.monthly || ui.logSearch;
  let out = `<div class="history-heading"><h2>${date ? ratingDate(date) : week ? formatShort(week) + ' – ' + formatShort(addDays(week,6)) : ui.logSearch ? 'Search results' : ui.monthly ? formatMonthYear(month) : 'All sessions'}</h2>
    ${filtered ? '<button class="text-action" data-act="calendar-clear">Clear filters</button>' : ''}</div>`;
  if (!rows.length) {
    out += `<p class="history-empty">${ui.logSearch ? 'No sessions match this search.' : date ? 'No session logged on this date.' : 'No sessions logged here yet.'}</p>`;
  }
  if (date && date <= todayISO()) out += `<button class="text-action" data-act="log-date" data-date="${date}">${ICON.plus} Log for ${formatShort(date)}</button>`;
  const groups = new Map();
  for (const row of rows) {
    const key = monthStart(row.date);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(row);
  }
  for (const [key, sessions] of groups) {
    if (!date && !ui.monthly && !week) out += `<div class="history-month">${formatMonthYear(key)}<span>${sessions.length}</span></div>`;
    out += sessions.map(s => sessionCardHTML(s)).join('');
  }
  return out;
}

function renderLog() {
  const month = ui.journeyMonth || monthStart(todayISO());
  return `<div class="page-heading"><h1 class="screen-title">Journey</h1>
      <button class="text-action" data-act="calendar-today">Today</button></div>
    <div class="journey-layout"><div><div class="journey-calendar">${journeyMonthHTML(month)}</div>
    <div class="journey-links">
      <button class="text-action" data-act="go" data-to="comps">${ICON.trophy} Competitions</button>
      <button class="text-action" data-act="career">Career</button>
      <button class="text-action" data-act="rank-history">${beltSwatch()} Belt history</button>
    </div>
    </div><div><label class="library-search">
      <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10" cy="10" r="7"/><path d="M15 15l6 6"/></svg>
      <input type="search" data-input="log-search" value="${escapeHtml(ui.logSearch)}" aria-label="Search training history" placeholder="Search logs, techniques or taps">
    </label>
    <div id="logList">${logListHTML()}</div></div></div>`;
}

function rankHistoryHTML() {
  const rows = [...state.promotions].sort((a,b) => b.date.localeCompare(a.date));
  return `<h2 class="sheet-title">Belt history</h2>
    <p>${beltSwatch()} ${beltInfo().name} belt · ${state.stripes} ${state.stripes === 1 ? 'stripe' : 'stripes'}</p>
    ${rows.map(p => `<div class="rank-row">${beltSwatch(p.belt,p.stripes)}<b>${beltInfo(p.belt).name} · ${p.stripes ?? 0}</b><time>${ratingDate(p.date)}</time></div>`).join('') || '<p>No promotions recorded yet.</p>'}
    <button class="btn block accent" data-act="settings">Edit rank</button>`;
}

function selectCalendar(month, date = '', monthly = false) {
  ui.journeyWeek = '';
  ui.journeyMonth = monthStart(month);
  ui.journeyDate = date;
  ui.monthly = monthly;
  ui.logSearch = '';
  renderScreen();
}

const JOURNEY_ACTIONS = {
  'calendar-day': el => {
    const date = el.dataset.date;
    selectCalendar(date, ui.journeyDate === date ? '' : date);
    if (ui.journeyDate) $('#logList').scrollIntoView({ block: 'nearest' });
  },
  'calendar-step': el => selectCalendar(addMonths(ui.journeyMonth || todayISO(), Number(el.dataset.step)), '', true),
  'calendar-filter': () => selectCalendar(ui.journeyMonth || todayISO(), '', !ui.monthly || !!ui.journeyDate),
  'calendar-clear': () => selectCalendar(ui.journeyMonth || todayISO()),
  'calendar-today': () => selectCalendar(todayISO(), todayISO()),
  'log-date': el => openSession(null, el.dataset.date),
  'rank-history': () => { draft = { kind: 'ranks' }; openSheet(rankHistoryHTML()); },
};
