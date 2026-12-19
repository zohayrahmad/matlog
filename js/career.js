/* One reporting window, local dates, exclusive end. Each detail links back
   to the records used for the total. */
function periodStats(from,to,today=todayISO()){
  const end=to>addDays(today,1)?addDays(today,1):to;
  const sessions=sessionsBetween(from,end);
  const logs=sessions.filter(s=>disciplineOf(s)==='nogi');
  const ids=new Set(logs.map(s=>s.id));
  const taps=tapSummary(tapsBetween(from,end).filter(t=>ids.has(t.sessionId)));
  const strengths=tagCounts(logs,s=>s.worked||[]);
  const eligible=logs.filter(s=>!s.legacy||s.confirmedStruggles);
  const struggles=tagCounts(eligible,confirmedTags);
  const branches=tagCounts(logs,s=>(s.liveMoves||[]).map(id=>moveById(id)).filter(Boolean)
    .map(m=>webGroup(positionFor(m))).filter(Boolean));
  const changes=realChanges(from,addDays(end,-1));
  const volume=totals(logs),live=liveSummary(logs);
  const goal=weeklyTarget();
  let hit=0,weeks=0;
  if(goal&&validDate(state.goals.targetSince)){
    const start=state.goals.targetSince>from?state.goals.targetSince:from;
    for(let week=weekStart(start);addDays(week,7)<=end&&addDays(week,7)<=today;week=addDays(week,7)){
      if(week<start)continue;
      weeks++;
      if(logs.filter(s=>weekStart(s.date)===week).length>=goal)hit++;
    }
  }
  return {from,to:end,logs,eligible:eligible.length,volume,live,taps,changes,goal,hit,weeks,branches,strengths,struggles,
    excluded:sessions.length-logs.length,complete:logs.filter(s=>['complete','none'].includes(s.tapCoverage)).length};
}
function careerStats(today=todayISO()){
  const logs=state.sessions.filter(s=>s.date<=today&&disciplineOf(s)==='nogi');
  const events=state.comps.filter(c=>c.date<=today&&c.matches.length);
  const awards=new Map();
  function award(id,date,xp,label,ref){
    if(date<=today&&(!awards.has(id)||date<awards.get(id).date))awards.set(id,{id,date,xp,label,...ref});
  }
  for(const s of logs)award('log/'+s.id,s.date,10,sessionTypeLabel(s.type),{log:s.id});
  for(const c of events)award('comp/'+c.id,c.date,30,c.name,{comp:c.id});
  // A stage inventory is not a dated first success. Count actual live tags
  // or a dated transition from a lower assessed stage. One ID per check.
  const positives=liveEvidence(today);
  for(const m of getAllMoves()){
    const link=evidenceLink(m.id),c=byCheck(link.key);
    if(!c||link.pending)continue;
    const record=date=>award('check/'+c.key,link.date>date?link.date:date,20,c.label,{move:m.id,area:c.area});
    for(const s of positives.get(m.id)||[])if(s.spars!==0)record(s.date);
    const history=ratingHistory(m.id);
    history.forEach((e,i)=>{
      if(e.kind==='progress'&&e.from>0&&e.from<3&&e.to>=3&&history[i+1]?.kind!=='correction')record(e.date);
    });
  }
  const all=[...awards.values()].sort((a,b)=>a.date.localeCompare(b.date));
  const xp=all.reduce((n,a)=>n+a.xp,0);
  const dates=new Set(logs.map(s=>s.date));
  const weeks=new Set(logs.map(s=>weekStart(s.date)));
  let streak=0,best=0,previous;
  for(const date of [...weeks].sort()){
    streak=previous&&daysBetween(previous,date)===7?streak+1:1;
    best=Math.max(best,streak);previous=date;
  }
  const badges=[
    ['Ten sessions',logs.length>=10],['First live sweep',awards.has('check/sweep')],
    ['Standing success',awards.has('check/takedown')],['Linked game',!!routeBook().chains?.length],
    ['Four active weeks',best>=4],['First competition',events.length>0]
  ];
  const maxBy=read=>logs.filter(s=>read(s)>0).sort((a,b)=>read(b)-read(a))[0];
  const timeline=all.filter(a=>a.comp||a.move);
  for(const n of [1,10,25,50,100,150,200,250,500,750,1000]){
    const s=all.filter(a=>a.log)[n-1];
    if(s)timeline.push({date:s.date,label:n===1?'First session':n+' sessions',log:s.log});
  }
  const reached=new Set();
  let minutes=0,rounds=0,active=0,last;
  for(const s of logs.slice().sort((a,b)=>a.date.localeCompare(b.date))){
    minutes+=s.minutes||0;
    rounds+=s.spars||0;
    const week=weekStart(s.date);
    if(last!==week)active=last&&daysBetween(last,week)===7?active+1:1;
    last=week;
    const values={hours:minutes/60,rounds,streak:active};
    for(const m of MILESTONES){
      if(!reached.has(m.id)&&values[m.kind]>=m.n){
        reached.add(m.id);
        timeline.push({date:s.date,label:m.label,log:s.id});
      }
    }
  }
  for(const p of state.promotions)timeline.push({date:p.date,label:beltInfo(p.belt).name+' belt · '+(p.stripes||0)+' stripes',rank:true});
  return {xp,level:1+Math.floor(xp/100),awards:all,badges,best,days:dates.size,longest:maxBy(s=>s.minutes),
    mostLive:maxBy(liveSeconds),timeline:timeline.sort((a,b)=>b.date.localeCompare(a.date))};
}
function liveBlock(r){
  const {live:l,volume:v}=r;
  return `<button class="live-block" data-act="period-logs" data-from="${r.from}" data-to="${r.to}">
    <span><small>Calculated live time</small><b>${l.known?liveDuration(l.seconds)+(l.known>l.full?'+':''):'Unknown'}</b></span>
    <span>${l.full}/${l.count} complete${l.full<l.known?' · '+(l.known-l.full)+' partial':''}<small>${l.rounds} timed rounds · ${v.counted}/${v.count} counts</small></span>${ICON.chev}</button>`;
}
function changeRows(changes){
  return changes.map(({m,e})=>homeRow('cue-move',m.name,ratingDate(e.date)+' · '+STATE_LABELS[e.from]+' → '+STATE_LABELS[e.to],`data-id="${escapeHtml(m.id)}" data-pane="history"`)).join('');
}
function developmentReview(r){
  const b=routeBook(),preferred=b.edges.filter(e=>e.star);
  const pins=(b.pins||[]).filter(id=>!preferred.some(e=>e.id===id)).map(moveById).filter(Boolean);
  const favourite=b.favourite||'';
  const saved=preferred.length+pins.length+Number(!!favourite);
  const highlights=[['Worked well',r.strengths],['Work on',r.struggles],['Worked live by position',r.branches]];
  return `<div class="development-review">
    ${liveBlock(r)}
    ${r.logs.some(s=>s.spars>0&&s.sparMins>0&&!Object.hasOwn(s,'roundTiming')&&liveSeconds(s)!=null)?
      '<p class="caption">Includes historical lengths, which may have been defaults. Tap the total to review or correct them.</p>':''}
    <details class="ledger"><summary>Stage progress · ${r.changes.length} ${r.changes.length===1?'change':'changes'}</summary>
      ${changeRows(r.changes)||'<p>No dated improvements in this period.</p>'}</details>
    ${highlights.map(([name,items],i)=>items.length?`<details class="ledger"><summary>${name} · ${escapeHtml(tagLabel(items[0][0]))}</summary>
      ${items.map(([k,n])=>homeRow('period-logs',tagLabel(k),n+' of '+(i===1?r.eligible+' eligible':r.logs.length)+' sessions',`data-from="${r.from}" data-to="${r.to}" data-match="${i}" data-tag="${escapeHtml(k)}"`)).join('')}</details>`:'').join('')}
    ${saved?`<details class="ledger"><summary>Current favourites · ${saved}</summary>
      ${favourite?homeRow('map-root',webPositions()[favourite],'Position',`data-pos="${favourite}"`):''}
      ${pins.map(m=>webMoveRow(m,webSources(m)[0]||'loose')).join('')}
      ${preferred.map(e=>homeRow('web-move',routeName(e),webPositions()[e.from]+' → '+webPositions()[e.to],`data-id="${escapeHtml(e.id)}" data-pos="${e.from}"`)).join('')}</details>`:''}
  </div>`;
}
function reportRange(period){
  const today=todayISO(),to=addDays(today,1);
  if(period==='all')return {from:'0001-01-01',to};
  if(period==='30'||period==='90')return {from:addDays(to,-Number(period)),to};
  return {from:period+'-01-01',to:(Number(period)+1)+'-01-01'};
}
function reportHTML(period){
  const {from,to}=reportRange(period),r=periodStats(from,to);
  const v=r.volume,year=period.length===4;
  const core=development();
  const trend=['30','90'].includes(period)?developmentTrend(core,Number(period)):null;
  const counts=(items)=>items.map(([k,n])=>`<div class="bench-top">${escapeHtml(subLabel(k))}<b>${n}</b></div>`).join('')||'<small>None recorded</small>';
  return `<div class="analysis-view">
    <div class="kicker">${year?'Mat Log Wrapped · '+period:'Training analytics'}</div>
    <h2 class="sheet-title">${year?'Your year on the mat':period==='all'?'All time':'Last '+period+' days'}</h2>
    <div class="scope">${['30','90','all'].map(k=>`<button data-act="analytics" data-period="${k}" aria-pressed="${period===k}">${k==='all'?'Lifetime':k+' days'}</button>`).join('')}
    <select id="wrapYear" aria-label="Annual recap"><option value="">Wrapped</option>${reportYears().map(y=>`<option ${y===period?'selected':''}>${y}</option>`).join('')}</select></div>
    <button class="period-stats report-stats" data-act="period-logs" data-from="${from}" data-to="${r.to}">
     <span><b>${v.count}</b>Sessions</span><span><b>${v.timed?v.hours.toFixed(1)+'h':'–'}</b>Mat time</span><span><b>${v.counted?v.rounds+(v.partial?'+':''):'–'}</b>Rounds</span></button>
    <p class="caption">No-gi · Time in ${v.timed}/${v.count} · ${r.excluded} other or unconfirmed logs excluded</p>
    ${year?yearPlot(period,r):''}
    ${developmentReview(r)}
    <p class="caption">${r.weeks?`Target met in ${r.hit} of ${r.weeks} complete weeks with a known target of ${r.goal}.`:'No full weeks with a recorded target.'}</p>
    ${homeRow('report-development','Blue belt development',trend?
      (trend.delta>0?'+':'')+trend.delta+' points · '+trend.count+' comparable checks over '+period+' days':
      'Current · '+core.assessed+' of 24 checks assessed')}
    <h3>Remembered submissions</h3>
    <p class="caption">Complete tap records in ${r.complete}/${v.count} logs. Other counts may be partial.</p>
    <div class="grid-2"><div><b>Caught me · ${r.taps.inCount}</b>${counts(r.taps.caughtBy)}</div>
    <div><b>I caught · ${r.taps.outCount}</b>${counts(r.taps.caught)}</div></div>
    ${roundReport(r.logs)}
    ${homeRow('period-logs','All source logs',v.count+' sessions',`data-from="${from}" data-to="${r.to}"`)}
    <div class="sheet-actions"><button class="btn block" data-act="sheet-close">Done</button></div></div>`;
}
function reportYears(){
  const years=[todayISO(),...state.sessions.map(s=>s.date),...state.comps.filter(c=>validDate(c.date)&&c.date<=todayISO()&&c.matches.length).map(c=>c.date),...getAllMoves().flatMap(m=>ratingHistory(m.id).map(h=>h.date))];
  return [...new Set(years.map(d=>d.slice(0,4)))].sort().reverse();
}
function yearPlot(year,r){
  const months=Array.from({length:12},(_,i)=>addMonths(year+'-01-01',i));
  const counts=months.map(d=>r.logs.filter(s=>s.date.slice(0,7)===d.slice(0,7)).length);
  const peak=Math.max(...counts),best=months.filter((_,i)=>counts[i]===peak);
  const days=new Set(r.logs.map(s=>s.date)).size;
  const events=state.comps.filter(c=>c.date>=r.from&&c.date<r.to&&c.matches.length);
  return `<div class="year-plot">${months.map((m,i)=>`<button data-act="period-logs" data-from="${m}" data-to="${addMonths(m,1)}" aria-label="${formatMonthYear(m)} · ${counts[i]} sessions">
    ${counts[i]}<i style="height:${counts[i]*76/Math.max(1,...counts)}px"></i>${'JFMAMJJASOND'[i]}</button>`).join('')}</div>
    ${days?`<p class="caption">${days} training days across ${counts.filter(Boolean).length} active months. ${best.length===1?formatMonthYear(best[0])+' was busiest with '+peak+(peak===1?' session.':' sessions.'):''}</p>`:''}
    ${events.map(c=>homeRow('coach-comp',c.name,c.matches.length+(c.matches.length===1?' match · ':' matches · ')+ratingDate(c.date),`data-id="${escapeHtml(c.id)}"`)).join('')}`;
}
function careerRow(a,points=false){
  const act=a.move?'cue-move':a.log?'log-edit':a.comp?'coach-comp':'rank-history';
  return homeRow(act,a.label,ratingDate(a.date)+(points?' · +'+a.xp+' XP':''),`data-id="${escapeHtml(a.move||a.log||a.comp||'')}" data-pane="history"`);
}
function careerHTML(){
  const c=careerStats(),hide=state.settings.hideXP;
  return `<div class="career"><div class="kicker">Journey</div><h2 class="sheet-title">Career timeline</h2>
    ${hide?'':`<div class="level-strip"><span>Level ${c.level}</span><b>${c.xp} XP</b></div>
      <progress value="${c.xp%100}" max="100" aria-label="Level progress"></progress>
      <details class="ledger"><summary>${100-c.xp%100} XP to next level · See history</summary>
      <p>10 per no-gi session, 20 per first dated live check and 30 per event with a match. Each level takes 100 XP.</p>
      ${c.awards.slice().reverse().map(a=>careerRow(a,true)).join('')}</details>`}
    <button class="text-action" data-act="toggle-xp">${hide?'Show levels and XP':'Hide levels and XP'}</button>
    <h3>Personal records</h3>
    <p>${c.days} training days · ${c.best} consecutive active weeks at best</p>
    ${c.longest?homeRow('log-edit','Longest session',c.longest.minutes+' min · '+ratingDate(c.longest.date),`data-id="${escapeHtml(c.longest.id)}"`):''}
    ${c.mostLive?homeRow('log-edit','Most recorded live time',liveDuration(liveSeconds(c.mostLive))+' · '+ratingDate(c.mostLive.date),`data-id="${escapeHtml(c.mostLive.id)}"`):''}
    <h3>Achievements</h3>
    <div class="achievements">${c.badges.map(([name,on])=>`<span class="${on?'earned':''}">${on?'✓':'○'} ${name}</span>`).join('')}</div>
    ${homeRow('analytics','Mat Log Wrapped','Explore a training year',`data-period="${todayISO().slice(0,4)}"`)}
    <h3>Milestones</h3>
    ${c.timeline.map(a=>careerRow(a)).join('')||'<p>Your first session or breakthrough will appear here.</p>'}
    <div class="sheet-actions"><button class="btn block" data-act="sheet-close">Done</button></div></div>`;
}
function openAnalytics(period){
  draft={kind:'analytics',period};
  openSheet(reportHTML(period));
  $('#wrapYear').onchange=e=>{if(e.target.value)openAnalytics(e.target.value);};
}
function careerActions(){return {
  'report-development':()=>{closeSheet();ui.trainingReview=false;show('review');window.scrollTo(0,0);},
  analytics:el=>openAnalytics(el.dataset.period||'30'),
  'period-logs':el=>{
    const {from,to,match,tag}=el.dataset;
    const logs=periodStats(from,to).logs.filter(s=>match==null||[s.worked||[],confirmedTags(s),(s.liveMoves||[]).map(id=>moveById(id)).filter(Boolean).map(m=>webGroup(positionFor(m)))][match].includes(tag));
    const period=draft?.period;
    draft={kind:'sources'};
    openSheet(`<h2 class="sheet-title">Source logs · ${logs.length}</h2>${logs.map(s=>homeRow('log-edit',ratingDate(s.date),sessionSummary(s,state.taps.filter(t=>t.sessionId===s.id)),`data-id="${escapeHtml(s.id)}"`)).join('')}
      <div class="sheet-actions">${period?`<button class="btn" data-act="analytics" data-period="${period}">Back</button>`:''}<button class="btn" data-act="sheet-close">Done</button></div>`);
  },
  career:()=>{draft={kind:'career'};openSheet(careerHTML());},
  'toggle-xp':()=>{if(tryAssessment(()=>commitAssessment({...state,settings:{...state.settings,hideXP:!state.settings.hideXP}})))openSheet(careerHTML());}
};}
