/* Local, reproducible coaching. All evidence is rebuilt from saved records.
   Only the athlete's choices and the IDs they acted on are persisted. */
const HOME_SECTIONS = {
  week: 'Training week', coach: 'Mat Coach', progress: 'Blue belt progress',
  recent: 'Recent sessions', focus: 'Personal focus', tools: 'Training tools',
};
const QUESTIONS = {
  patterns: 'What keeps coming up?', progress: 'What has improved?',
  practice: 'What could I try?', routes: 'What is missing from my game?',
};
const CUES = {
  standup: 'Can you get inside hand position before you change levels?',
  'guard-retention': 'Can you bring a knee back inside before the pass settles?',
  passing: 'Which frame is stopping you from clearing the knees?',
  sweeps: 'Which post could you take away before you tilt your partner?',
  'closed-guard': 'Can you break posture before you open your guard?',
  'half-guard': 'Can you stay on your side and win the underhook?',
  'open-guard': 'What connection lets you keep your feet between you?',
  'mount-bottom': 'Where can you make room for your elbow and knee to meet?',
  'side-bottom': 'Which frame lets you turn towards your partner?',
  'back-defence': 'Can you control the choking hand before moving your hips?',
  'sub-defence': 'What was the first grip you could have interrupted?',
  'top-control': 'Can you settle your weight before you advance?',
  finishing: 'Which grip keeps the position stable before the finish?',
  'leg-locks': 'Ask your coach to show the safe stopping point for this position.',
  cardio: 'Where could you relax your grip and catch your breath?',
  composure: 'Which familiar position gives you a moment to reset?',
};

function homePreferences() {
  const raw = state.settings.home || {};
  const list = value => Array.isArray(value) ? value : [];
  const order = [...new Set([...list(raw.order), ...Object.keys(HOME_SECTIONS)])]
    .filter(k => Object.hasOwn(HOME_SECTIONS,k));
  return {
    ...raw, order, hidden: list(raw.hidden), pinned: list(raw.pinned), days: list(raw.days),
    decisions: isRecord(raw.decisions) ? raw.decisions : {},
  };
}

function visibleSections(prefs) {
  const sections = prefs.order.filter(id => !prefs.hidden.includes(id));
  return sections.filter(id => prefs.pinned.includes(id)).concat(sections.filter(id => !prefs.pinned.includes(id)));
}

function plannedToday(prefs = homePreferences(), today = todayISO()) {
  if (prefs.skipDate === today) return false;
  return prefs.trainingDate === today || prefs.days.includes(daysBetween(weekStart(today), today));
}

function cueFor(prefs, findings) {
  const chosen = moveById(prefs.cueMove);
  if (chosen) {
    const tag = WORK_TAGS.find(t => TAG_MOVES[t.id].includes(chosen.id));
    return { title: chosen.name, moveId: chosen.id, text: CUES[tag?.id] || 'If it comes up, notice what helps you start the move.' };
  }
  const priority = prefs.priority;
  const topic = findings.find(f => f.group === 'patterns' && f.moveId && !f.followUp);
  if (!priority && topic) return { title: topic.title, text: topic.suggestion, moveId: topic.moveId };
  const tag = Object.hasOwn(CUES, priority) ? priority : 'standup';
  return { title: tagLabel(tag), text: CUES[tag], moveId: TAG_MOVES[tag]?.[0] };
}

function evidenceDates(logs) {
  const first = logs.at(-1)?.date, last = logs[0]?.date;
  if (!first) return '';
  return first === last ? formatShort(first) : formatShort(first) + ' – ' + formatShort(last);
}

function progressEvents() {
  const changes = [];
  for (const move of getAllMoves()) {
    const history = ratingHistory(move.id);
    // Only a still-current move into live use or reliability is actionable here.
    const event = history.at(-1);
    if (event?.kind !== 'progress' || ![2,3].includes(event.from) || event.to !== event.from + 1) continue;
    changes.push({ move, event });
  }
  return changes.sort((a,b) => b.event.date.localeCompare(a.event.date));
}

function makeDecision(item, status) {
  const title = item.followUp ? homePreferences().decisions[item.id]?.title : item.title;
  return { status, refs:item.refs, title, date:todayISO() };
}

function coachFindings(today = todayISO()) {
  const prefs = homePreferences();
  const confirmed = state.sessions.filter(s => s.date <= today && disciplineOf(s) === 'nogi');
  const recent = confirmed.slice(0,6);
  const items = [];
  function add(item) {
    item.logs ??= [];
    item.refs ??= item.logs.map(s => s.id);
    item.date ??= item.logs[0]?.date || '';
    const decision = prefs.decisions[item.id];
    const fresh = item.refs.some(ref => !Array.isArray(decision?.refs) || !decision.refs.includes(ref));
    if (decision?.status === 'irrelevant' || (decision?.status === 'dismissed' && !fresh)) return;
    if (decision?.status === 'resolved') {
      if (!fresh || item.group !== 'patterns') return;
      item.followUp = true;
      item.title = 'Reopen ' + (decision.title || item.title) + '?';
      item.suggestion = 'You marked this resolved. It appeared in another log. Reopen it if it matters again.';
    }
    item.pinned = decision?.status === 'pinned';
    item.priority = Object.hasOwn(TAG_MOVES, prefs.priority) && (item.tag === prefs.priority || TAG_MOVES[prefs.priority]?.includes(item.moveId));
    items.push(item);
  }

  const within60 = recent.filter(s => daysBetween(s.date, today) < 60);
  for (const tag of WORK_TAGS) {
    // Old free-text migrations inferred tags. Do not present those as confirmed.
    const logs = within60.filter(s => confirmedTags(s).includes(tag.id));
    const id = 'difficulty/' + tag.id;
    if (!logs.length || (logs.length < 3 && prefs.decisions[id]?.status !== 'resolved')) continue;
    add({ id, group:'patterns', tag:tag.id, title:tag.label, logs,
      evidence: `Flagged as difficult in ${logs.length} of ${within60.length} recent sessions · ${evidenceDates(logs)}`,
      suggestion: CUES[tag.id], moveId:TAG_MOVES[tag.id]?.[0], weight:80 + logs.length });
  }

  const bySub = new Map();
  for (const t of state.taps) {
    if (t.dir !== 'in' || !t.sessionId) continue;
    const id = normalizeSub(t.sub);
    if (!bySub.has(id)) bySub.set(id, new Set());
    bySub.get(id).add(t.sessionId);
  }
  for (const sub of COMMON_SUBS.filter(s => s.id !== 'other')) {
    const logs = recent.filter(s => bySub.get(sub.id)?.has(s.id));
    const id = 'tap/' + sub.id;
    if (!logs.length || (logs.length < 2 && prefs.decisions[id]?.status !== 'resolved')) continue;
    add({ id, group:'patterns', tag:'sub-defence', title:sub.label + ' defence', logs,
      evidence: `Recorded against you in ${logs.length} of ${recent.length} recent sessions · ${evidenceDates(logs)}`,
      suggestion: 'Ask your coach which early warning sign to watch for before the finish.',
      moveId:sub.defence, weight:80 + logs.length });
  }

  for (const {move,event} of progressEvents()) {
    if (event.date > today || daysBetween(event.date,today) > 90) continue;
    const route = GAMEPLAN_POSITIONS.find(p => state.gameplan[p.id]?.moves?.includes(move.id));
    add({ id:'stage/' + move.id, group:'progress', title:move.name, moveId:move.id, date:event.date,
      refs:[event.date + '/' + event.to + '/' + ratingHistory(move.id).length],
      evidence: `${STATE_LABELS[event.from]} → ${STATE_LABELS[event.to]} · Self-rated ${ratingDate(event.date)}`,
      suggestion: route ? 'Revisit your ' + route.label.toLowerCase() + ' route and check the setup.' : 'What made the difference? Save a cue in the technique notes.',
      posId:route?.id, mapPos:routeBook().edges.find(e=>e.id===move.id)?.from, logs: confirmed.filter(s => s.id === event.sessionId), weight:74 });
  }

  const profile=development(today);
  const review=reviewAreas(profile)[0];
  if (profile.assessed && review.live<3) {
    const next=review.checks.slice().sort((a,b)=>a.level-b.level)[0];
    add({id:'check/'+next.key,group:'practice',title:next.label,area:review.area,key:next.key,
      refs:review.checks.map(c=>c.key+'/'+c.level),
      evidence:review.short+' · '+review.assessed+'/3 assessed · '+review.live+' live or better',
      suggestion:next.level?'Review this stage after a chance to try it live.':'Choose a familiar technique to fill this gap in your assessment.',weight:54});
  }
  const book=routeBook();
  const star=book.favourite||book.edges.find(e=>e.star&&routeGap(e.to,book.edges))?.to;
  if (star && routeGap(star,book.edges)) {
    const gap=routeGap(star,book.edges);
    add({id:'map/'+star,group:'routes',title:webPositions()[star],mapPos:star,refs:[star+'/'+gap.goal],
      evidence:'No saved route · '+gap.goal,suggestion:gap.repair?'Consider '+routeName(gap.repair)+' from here.':'Explore a follow-up from this position.',weight:59});
  }
  const favourite = GAMEPLAN_POSITIONS.find(p => p.id === prefs.favourite && p.id!==star && !book.edges.some(e=>e.from===p.id));
  const route = favourite && state.gameplan[favourite.id]?.moves?.map(moveById).find(Boolean);
  if (favourite && !route) {
    add({ id:'route/' + favourite.id, group:'routes', title:favourite.label, posId:favourite.id,
      refs:[favourite.id], evidence:'Your favourite position has no saved route. This is a planning gap.',
      suggestion:'Choose one option you like from here and save it to your game plan.', weight:58 });
  }

  const comp = upcomingComp(today);
  if (comp && daysBetween(today,comp.date) >= 0 && daysBetween(today,comp.date) <= 7) {
    const pin = route ? favourite : GAMEPLAN_POSITIONS.find(p => state.gameplan[p.id]?.moves?.some(moveById));
    const move = pin && state.gameplan[pin.id].moves.map(moveById).find(Boolean);
    const path=savedPath(comp);
    add({ id:'comp/' + comp.id, group:'practice', title:comp.name, compId:comp.id, mapPos:path?.[0]?.from,posId:path?undefined:pin?.id,
      date:comp.date, refs:[comp.id + '/' + comp.date], evidence:'Competition · ' + ratingDate(comp.date),
      suggestion:path?'Rehearse '+pathTitle(path)+(comp.reminder?' · '+comp.reminder:''):move ? `Rehearse your saved route from ${pin.label.toLowerCase()} into ${move.name}.` :
        'Choose a familiar opening from your game plan.', weight:94 });
  }

  const week = weekStart(today);
  const thisWeek = confirmed.filter(s => s.date >= week);
  const past = confirmed.filter(s => s.date >= addDays(week,-28) && s.date < week);
  if (thisWeek.length >= 4 && past.length >= 4 && thisWeek.length >= 1.5 * (past.length / 4)) {
    add({id:'volume/' + week, group:'practice', title:'A busier week', logs:[...thisWeek,...past],
      evidence:`${thisWeek.length} sessions so far · ${(past.length / 4).toFixed(1)} per week across the previous 4 full weeks (${past.length} logs).`,
      suggestion:'Keep your next session simple. Consider revisiting a familiar position.', weight:65 });
  }

  const target = weeklyTarget();
  if (target && validDate(state.goals.targetSince) && state.goals.targetSince <= addDays(week,-28)) {
    const counts = [4,3,2,1].map(i => past.filter(s => weekStart(s.date) === addDays(week,-7*i)).length);
    if (counts.every(n => n >= target)) add({ id:'consistent/' + week, group:'progress', title:'Four consistent weeks',
      logs:past, evidence:`${counts.join(' · ')} sessions across the last four complete weeks, against a target of ${target} each week.`,
      suggestion:'Keep your current rhythm if it suits you.', weight:60 });
  }
  if (thisWeek.length && daysBetween(week,today) === 6) add({
    id:'recap/' + week, group:'practice', title:'Your week on the mat', logs:thisWeek,
    evidence:trainingSummary(totals(thisWeek)) + ' · ' + evidenceDates(thisWeek),
    suggestion:'Look back at your logs and keep one useful cue for next week.', weight:52,
  });

  const peers=within60.filter(s=>recorded(s.rolls,['peer']));
  const even=peers.reduce((n,s)=>n+roundCell(s.rolls,'peer','even'),0);
  if (peers.length>=3 && even>=2) add({id:'rounds/peer',group:'practice',title:'Same-level rounds',logs:peers,
    evidence:`${even} even out of ${peers.reduce((n,s)=>n+recorded(s.rolls,['peer']),0)} recorded across ${peers.length} sessions · ${evidenceDates(peers)}`,
    suggestion:'Which position kept the round close? Revisit it with a training partner.',weight:43});
  const last = confirmed[0];
  if (last && last.date !== today) {
    const source = confirmed.find(s => (s.notes || s.workOnNote || s.workedNote || s.moves.some(moveById)) &&
      !['resolved','irrelevant','dismissed'].includes(prefs.decisions['recall/' + s.id]?.status));
    if (source) {
      const note = source.notes || source.workOnNote || source.workedNote;
      const move = source.moves.map(moveById).find(Boolean);
      add({ id:'recall/' + source.id, group:'practice', title:note ? 'From your notes' : move.name, logs:[source],
        evidence:ratingDate(source.date) + ' · ' + sessionTypeLabel(source.type),
        suggestion:note ? '“' + note + '”' : 'Revisit the last technique you tagged.',
        moveId:move?.id, weight:daysBetween(last.date,today) >= 8 ? 78 : 40 });
    }
  }

  // A specific submission and a generic defence tag may describe the same logs.
  const specific = items.filter(i => i.id.startsWith('tap/'));
  const coveredAreas=new Set(items.filter(i=>i.group==='patterns'||i.group==='progress').map(i=>i.moveId&&byCheck(evidenceLink(i.moveId).key)?.area));
  return items.filter(i=>i.pinned||i.area==null||!coveredAreas.has(i.area)).filter(i => i.id !== 'difficulty/sub-defence' || i.pinned || i.followUp ||
    !specific.some(t => i.refs.every(id => t.refs.includes(id)))).sort((a,b) => Number(b.pinned) - Number(a.pinned) || Number(b.priority) - Number(a.priority)
    || b.weight - a.weight || b.date.localeCompare(a.date) || a.id.localeCompare(b.id));
}


function withTarget(perWeek) {
  if (perWeek === weeklyTarget()) return state.goals;
  const monday = weekStart(todayISO());
  return { ...state.goals, perWeek,
    targetSince: perWeek ? (monday === todayISO() ? monday : addDays(monday, 7)) : null };
}
