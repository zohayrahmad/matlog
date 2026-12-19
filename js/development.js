/* Every surface reads the same manual ratings. The only persisted additions
   are mapping decisions and historical snapshots when a rank changes. */
const RUBRIC = {
  version:'1.0', date:'2026-12-19',
  areas:[
    ['Escapes and survival','Escapes',18,[
      ['mount','Escape mount'],['side','Escape side control'],['back','Escape back control']]],
    ['Submission defence','Defence',12,[
      ['neck','Defend neck threats'],['arms','Recognise and defend arm attacks'],['legs','Recognise lower-body threats and respond safely']]],
    ['Standing and wrestling','Wrestling',15,[
      ['entry','Establish an entry'],['takedown','Complete a controlled takedown'],['shot','Defend a shot and recover position']]],
    ['Guard retention','Retention',10,[
      ['frames','Maintain frames and inside position'],['recover','Recover guard during a pass'],['inside','Regain usable guard from a compromised position']]],
    ['Sweeps and wrestle-ups','Sweeps',12,[
      ['balance','Off-balance from guard'],['sweep','Come on top from a preferred guard'],['wrestle','Show a second route including a wrestle-up']]],
    ['Passing','Passing',12,[
      ['engage','Open or engage guard safely'],['open','Pass open guard'],['half','Clear half guard']]],
    ['Control and transitions','Control',11,[
      ['pin','Stabilise a pin'],['advance','Advance between controls'],['backRide','Maintain back control']]],
    ['Submission offence','Attacks',10,[
      ['isolate','Create isolation from control'],['topFinish','Finish a controlled attack from top or back'],['alternative','Demonstrate another attack from a different position']]]
  ].map(([name,short,weight,checks],area)=>({name,short,weight,area,checks:checks.map(([key,label])=>({key,label,area,weight:weight/3}))}))
};
const CHECKS=RUBRIC.areas.flatMap(a=>a.checks);
const byCheck=key=>CHECKS.find(c=>c.key===key);

function validateCredit(c) {
  if (c==null) return;
  check(isRecord(c) && (c.key===null || byCheck(c.key)) && validDate(c.date) &&
    ['instructor','confirmed','excluded'].includes(c.source) &&
    (c.level==null || validLevel(c.level)),'technique mapping');
}
function evidenceLink(id) {
  const m=TECH.get(id), credit=state.moves[id]?.credit;
  if (credit) return {...credit,pending:false};
  return {key:m?.check,pending:!!m?.ambiguous,source:'catalogue'};
}
function liveEvidence(today=todayISO()) {
  const logs=new Map();
  for (const s of state.sessions) if (s.date<=today && disciplineOf(s)==='nogi') {
    for (const id of new Set(s.liveMoves || [])) {
      if (!logs.has(id)) logs.set(id,[]);
      logs.get(id).push(s);
    }
  }
  return logs;
}
function techniqueEvidence(m,link,logs) {
  const level=moveState(m.id);
  const changes=ratingHistory(m.id);
  const date=changes.at(-1)?.date;
  const instructor=link.source==='instructor' && link.level===level && link.revision===changes.length && level>0;
  const confidence=instructor || logs.length>=2 ? 'Corroborated' : logs.length?'Live example':'Self-rated';
  return {m,level,link,logs,date,instructor,confidence};
}
function scoreChecks(checks) {
  const assessed=checks.filter(c=>c.level>0);
  const coverage=assessed.reduce((sum,c)=>sum+c.weight,0);
  const points=assessed.reduce((sum,c)=>sum+c.level*c.weight/4,0);
  const live=assessed.filter(c=>c.level>=3).length;
  const reliable=assessed.filter(c=>c.level===4).length;
  const pct=coverage?Math.round(100*points/coverage):null;
  return {assessed:assessed.length,coverage,points,pct,live,reliable};
}
function benchmark(checks) {
  const areas=RUBRIC.areas.map(area=>{
    const items=checks.filter(c=>c.area===area.area);
    return {...area,checks:items,...scoreChecks(items)};
  });
  const result=scoreChecks(checks);
  const index=result.coverage>=80-1e-8 && areas.every(a=>a.assessed) ? result.pct : null;
  return {...result,index,areas,checks,upper:Math.min(100,result.points+100-result.coverage)};
}
function development(today=todayISO()) {
  const logs=liveEvidence(today);
  const options=new Map(CHECKS.map(c=>[c.key,[]]));
  for (const m of getAllMoves()) {
    const link=evidenceLink(m.id);
    if (options.has(link.key)) options.get(link.key).push(techniqueEvidence(m,link,logs.get(m.id)||[]));
  }
  return benchmark(CHECKS.map(c=>{
    const candidates=options.get(c.key).sort((a,b)=>b.level-a.level || Number(!!b.instructor)-Number(!!a.instructor)
      || b.logs.length-a.logs.length || Number(!!b.m.core)-Number(!!a.m.core));
    const best=candidates.find(o=>!o.link.pending && o.level);
    return {...c,candidates,best,level:best?.level||0};
  }));
}
function rankSnapshot() {
  const d=development();
  return {version:RUBRIC.version,recorded:todayISO(),coverage:d.coverage,index:d.index,points:d.points,upper:d.upper,
    checks:d.checks.map(c=>({key:c.key,level:c.level,id:c.best?.m.id,date:c.best?.date}))};
}
function reviewAreas(d) {
  return d.areas.slice().sort((a,b)=>a.live-b.live || a.assessed-b.assessed || a.pct-b.pct || b.weight-a.weight);
}

// Use a common, dated baseline. Exclude checks with new contributors,
// corrected/cleared ratings, changed mappings or out-of-order history.
function comparableChecks(d,days,today=todayISO()) {
  const cutoff=addDays(today,-days);
  const result=[];
  for (const c of d.checks) {
    if (!c.best || !c.best.date) continue;
    let prior=0,skip=false;
    for (const o of c.candidates) {
      if (o.link.pending) continue;
      const changes=ratingHistory(o.m.id);
      const previous=changes.filter(h=>h.date<=cutoff).at(-1);
      const recent=changes.filter(h=>h.date>cutoff);
      if (!o.level && !recent.length) continue;
      if (!previous?.to || o.link.date>cutoff || recent.some(h=>h.date>today || !['progress','reassessment'].includes(h.kind)) ||
        changes.some((h,i)=>i && h.date<changes[i-1].date)) {skip=true;break;}
      prior=Math.max(prior,previous.to);
    }
    if (!skip && prior) result.push({...c,prior});
  }
  return result;
}
function developmentTrend(d,days,today=todayISO()) {
  const cohort=comparableChecks(d,days,today);
  if (!cohort.length) return null;
  const after=scoreChecks(cohort),before=scoreChecks(cohort.map(c=>({...c,level:c.prior})));
  return {days,count:cohort.length,delta:after.pct-before.pct,cohort};
}
function livePace(d,today=todayISO()) {
  if (d.live>21) return null;
  const newlyLive=comparableChecks(d,56,today).filter(c=>c.prior<3 && c.level>=3);
  const dates=new Set(newlyLive.map(c=>ratingHistory(c.best.m.id).find(h=>h.to>=3)?.date));
  if (newlyLive.length<3 || dates.size<3 || [...dates].some(date=>date<=addDays(today,-56))) return null;
  return {count:newlyLive.length,weeks:Math.ceil(24/newlyLive.length)};
}
function styleProfile(today=todayISO()) {
  const preferred=routeBook().edges.filter(e=>e.star);
  const counts=new Map(),logs=[];
  for (const s of state.sessions) {
    if (disciplineOf(s)!=='nogi' || s.date>today || s.date<addDays(today,-89)) continue;
    const families=new Set((s.liveMoves||[]).map(id=>{
      const pos=TECH.get(id)?.from[0] || state.customMoves.find(m=>m.id===id)?.placement?.from;
      return pos && positionGroup(pos);
    }).filter(Boolean));
    if (!families.size) continue;
    logs.push(s);
    for (const family of families) counts.set(family,(counts.get(family)||0)+1);
  }
  const ranked=[...counts].sort((a,b)=>b[1]-a[1]);
  const leading=ranked[0]?.[1]||0;
  const label=logs.length<8 || leading<4?'Insufficient evidence':leading-(ranked[1]?.[1]||0)<2?'Mixed':ranked[0][0];
  return {label,preferred,ranked,logs};
}
