/* Development views. Unknown values have neither a marker at zero nor
   a connecting line across the missing spoke. */
const decimal=n=>Number(n.toFixed(1));
const coverageText=d=>decimal(d.coverage)+'% coverage';
function bounds(d) {
  return d.coverage>=99.999?'All checks assessed':Math.round(d.points)+'–'+Math.round(d.upper)+' possible';
}
function archiveHTML() {
  const p=state.promotions.slice().reverse().find(p=>p.blueAssessment)?.blueAssessment;
  return `<section class="archive"><div class="eyebrow">Blue belt benchmark</div>
    <h2>${p?'Archived · '+ratingDate(p.recorded):'Assessment closed'}</h2>
    <p>${p?(p.index==null?'No index':p.index+'/100')+' · '+coverageText(p)+' · '+bounds(p):'No snapshot was recorded at promotion.'}</p>
    <button class="text-action" data-act="rank-history">Belt history ${ICON.chev}</button></section>`;
}
function coverageRail(d) {
  return `<span class="coverage-rail" aria-hidden="true">${d.areas.map(a=>`<span style="flex:${a.weight}">${a.checks.map(c=>`<i class="grade-${c.level}"></i>`).join('')}</span>`).join('')}</span>`;
}
function benchmarkHTML(d) {
  if (state.belt!=='white') return archiveHTML();
  const eligible=d.index!=null;
  return `<button class="benchmark" data-act="calculation">
    <span class="bench-top"><span class="kicker">Blue belt · ${eligible?'Development index':'Checks assessed'}</span>
      <span class="formula">How it works ${ICON.chev}</span></span>
    <span class="bench-top baseline">
      <strong>${eligible?d.index:d.assessed}<em> / ${eligible?100:24}</em></strong>
      <span class="bench-detail">${coverageText(d)}<small>${bounds(d)}</small></span>
    </span>
    ${coverageRail(d)}
    <span class="bench-key"><span><i></i>${d.assessed} assessed</span><span><i></i>${d.live} live or better</span><span><i></i>${d.reliable} reliable</span></span>
  </button>`;
}
function radarHTML(d) {
  const xy=(i,r)=>[160+Math.sin(Math.PI*i/4)*r,160-Math.cos(Math.PI*i/4)*r];
  const point=(i,r)=>xy(i,r).join(',');
  const dot=a=>xy(a.area,a.pct==null?96:.96*a.pct);
  const mesh=[24,48,72,96].map(r=>`<polygon points="${d.areas.map(a=>point(a.area,r)).join(' ')}"/>`).join('');
  const spokes=d.areas.map(a=>`<path d="M160 160L${point(a.area,96)}" ${a.assessed?'':'stroke-dasharray="3 4"'}/>`).join('');
  const segments=d.areas.map((a,i)=>{
    const b=d.areas[(i+1)%8];
    if (!a.assessed || !b.assessed) return '';
    return `<path d="M160 160L${dot(a)}L${dot(b)}Z" fill="var(--accent)" fill-opacity=".16" stroke="none"/>
      <path d="M${dot(a)}L${dot(b)}" stroke="var(--accent)" stroke-width="2.3"/>`;
  }).join('');
  const dots=d.areas.map(a=>{
    const [x,y]=dot(a);
    return `<circle cx="${x}" cy="${y}" r="4" stroke-width="2.5" stroke="${a.assessed?'var(--accent)':'var(--line-2)'}" fill="var(--surface)"/>`;
  }).join('');
  const hitAreas=d.areas.map(a=>`<path d="M160 160L${point(a.area-.5,114)}L${point(a.area+.5,114)}Z"
    fill="transparent" stroke="none" data-act="area" data-area="${a.area}"/>`).join('');
  return `<div class="radar">
    <svg viewBox="0 0 320 320" aria-hidden="true" fill="none" stroke="var(--line-2)">${mesh}${spokes}${segments}${dots}${hitAreas}</svg>
    ${d.areas.map(a=>{
      const [x,y]=xy(a.area,133);
      return `<button data-act="area" data-area="${a.area}" style="left:${x/3.2}%;top:${y/3.2}%">
        ${a.short}<strong>${a.pct==null?'Open':a.pct+'%'}</strong></button>`;
    }).join('')}
  </div>`;
}
function areaRow(a,formula=false) {
  return `<button class="area-row" data-act="area" data-area="${a.area}">
    <span>${a.name}<small>${formula?decimal(a.points)+' of '+a.weight+' points':a.assessed+'/3 assessed · '+(a.live?a.live+' live or better':'No live stage')}</small></span>
    <b>${a.pct==null?'Open':a.pct+'%'}</b>${ICON.chev}</button>`;
}
function trendsHTML(d) {
  const pace=livePace(d);
  const changes=[30,90].map(n=>developmentTrend(d,n)).filter(Boolean);
  if (!changes.length) return '';
  return `<section class="analysis-block"><h2>Like-for-like change</h2>
    ${changes.map(t=>`<details class="ledger"><summary>${t.days} days · ${t.delta>0?'+':''}${t.delta} points · ${t.count} comparable</summary>
    <p>Change in weighted average across checks with dated ratings in both periods. New assessments, corrections and resets are excluded.</p>
    ${t.cohort.map(c=>homeRow('area',c.label,STATE_LABELS[c.prior]+' → '+STATE_LABELS[c.level],`data-area="${c.area}"`)).join('')}</details>`).join('')}
    ${pace?`<p>${pace.count} newly live in eight weeks. At this pace, three more could take about ${pace.weeks} weeks.</p>`:''}
  </section>`;
}
function styleHTML() {
  const s=styleProfile();
  return `<section class="analysis-block"><h2>Grappling identity</h2>
    <div class="kicker">Preferred game · ${s.preferred.length} starred</div>
    ${s.preferred.map(e=>homeRow('map-root',routeName(e),webPositions()[e.from]+' → '+webPositions()[e.to],`data-pos="${e.from}"`)).join('')||
      homeRow('map-root','Choose your A-game','Star a saved connection on the map.',`data-pos="${currentPosition()}"`)}
    <div class="kicker">Reported strengths · 90 days</div>
    <details class="ledger"><summary>${s.label} · ${s.logs.length} positive sessions</summary>
      <p>Tentative, based on “Worked live” tags in no-gi. Each starting family counts once per session. A single label needs eight sessions, four for one family and a lead of two.</p>
      ${s.ranked.map(([key,n])=>`<div class="bench-top">${key}<b>${n} of ${s.logs.length}</b></div>`).join('')}
      ${s.logs.map(log=>homeRow('log-edit',ratingDate(log.date),log.liveMoves.map(id=>moveById(id)?.name).filter(Boolean).join(', ')+' · Edit',`data-id="${escapeHtml(log.id)}"`)).join('')}
    </details></section>`;
}
function renderReview() {
  const training=ui.trainingReview;
  const header=`<div class="performance-heading"><h1 class="screen-title">Performance</h1>
    <div class="scope">${['Development','Training'].map((s,i)=>`<button data-act="performance" data-v="${i}" aria-pressed="${!!training===!!i}">${s}</button>`).join('')}</div></div>`;
  if (training) return header+`<div class="training-review">${trainingReviewHTML()}</div>`;
  const d=development();
  return header+`<div class="development"><div>${benchmarkHTML(d)}
    <section class="dna"><div class="bench-top"><h2>Athlete DNA</h2><span>Tap an area</span></div>
      ${radarHTML(d)}
      <p>Average of assessed checks in each area. Open axes need a first rating.</p>
    </section></div><div>
    <section class="priority"><h2>Areas to review</h2><p>Fewest live checks first</p>
    ${reviewAreas(d).map(a=>areaRow(a)).join('')}</section>
    ${trendsHTML(d)}${styleHTML()}
    ${homeRow('go','Legacy assessment','Earlier formula · Separate from development','data-to="progress"')}
    </div></div>`;
}

function calculationHTML(d) {
  return `<div class="explanation"><div class="kicker">Personal benchmark · v${RUBRIC.version} · ${ratingDate(RUBRIC.date)}</div>
    <h2 class="sheet-title">How it adds up</h2>
    <p>${d.assessed} of 24 assessed · ${coverageText(d)}. ${d.live} at In rolls or higher, including ${d.reliable} Reliable.</p>
    <p>Each check carries a third of its area’s weight. Your best confirmed technique counts once. Learning earns ¼ of that weight, Drilling ½, In rolls ¾ and Reliable the full weight. Unknown stays open.</p>
    <strong>${decimal(d.points)} points demonstrated · ${bounds(d)}</strong>
    <p>${d.index==null?'The index appears at 80% weighted coverage with a rating in all eight areas.':`${decimal(d.points)} ÷ ${decimal(d.coverage)} × 100 ≈ ${d.index}/100 over assessed checks.`}
    The range leaves ${decimal(100-d.coverage)} unassessed points open. It only describes missing data.</p>
    ${d.areas.map(a=>areaRow(a,true)).join('')}
    <p>Weights emphasise escapes, defence and wrestling. Choose a technique to record an instructor’s equivalent. Dated live tags support confidence. Only manual stages supply points.</p>
    <p>Self-assessment has limits. Discuss composure, safe participation and technical judgement with your instructor. Only they decide promotion.</p>
    <div class="sheet-actions"><button class="btn block" data-act="sheet-close">Done</button></div></div>`;
}
function supportingMoveHTML(o) {
  const {m,link,level,date,logs,instructor,confidence}=o;
  const source=link.pending?'Needs confirmation':link.source==='instructor'?'Instructor mapping':link.source==='confirmed'?'Confirmed match':'Catalogue match';
  return `<div class="support">
    ${homeRow('move-open',m.name,STATE_LABELS[level]+(level?' · '+(date?ratingDate(date):'Undated baseline'):''),`data-id="${escapeHtml(m.id)}"`)}
    <small>${source}${link.date?' · '+ratingDate(link.date):''}${level?' · '+confidence:''}${instructor?' by instructor':''}</small>
    ${link.pending?`<button class="text-action" data-act="confirm-match" data-id="${escapeHtml(m.id)}">Confirm this technique fits</button>`:''}
    ${logs.length?`<details class="ledger"><summary>${logs.length} worked live · Latest ${ratingDate(logs[0].date)}</summary>
      ${logs.map(s=>homeRow('log-edit',ratingDate(s.date),'Edit session',`data-id="${escapeHtml(s.id)}"`)).join('')}</details>`:''}
  </div>`;
}
function areaHTML(a) {
  return `<div class="explanation"><div class="kicker">${a.weight}% weight · ${a.assessed}/3 assessed · ${a.live} live or better</div>
    <h2 class="sheet-title">${a.name}</h2>
    <p>${a.pct==null?'Start with one technique.':a.pct+'% across assessed checks.'} Tap a technique to update its stage.</p>
    ${a.checks.map(c=>{
      const lead=c.best || c.candidates[0];
      const rest=c.candidates.filter(o=>o!==lead);
      return `<section class="check-item" id="check-${c.key}">
        <h3>${c.label}</h3><small>${STATE_LABELS[c.level]} · ${decimal(c.level*c.weight/4)} of ${decimal(c.weight)} points</small>
        ${lead?supportingMoveHTML(lead):'<p>No linked techniques. Assign an equivalent from its profile.</p>'}
        ${rest.length?`<details class="ledger"><summary>${rest.length} alternatives</summary>${rest.map(supportingMoveHTML).join('')}</details>`:''}
      </section>`;
    }).join('')}
    <div class="sheet-actions"><button class="btn block" data-act="sheet-close">Done</button></div></div>`;
}
function whyMoveHTML(m) {
  const link=evidenceLink(m.id),c=byCheck(link.key);
  return `<button class="why" data-act="why" data-id="${escapeHtml(m.id)}">${c?'Why this counts':'Check mapping'} · ${link.pending?'Confirm match':c?RUBRIC.areas[c.area].short:'Unlinked'} →</button>`;
}
function whyHTML(m) {
  const link=evidenceLink(m.id),c=byCheck(link.key);
  return `<div class="explanation"><div class="kicker">Technique evidence</div>
    <h2 class="sheet-title">${escapeHtml(m.name)}</h2>
    ${c?homeRow('area',c.label,RUBRIC.areas[c.area].name+' · View check',`data-area="${c.area}" data-key="${c.key}"`):'<p>No current check. Your rating is still part of your game.</p>'}
    ${link.pending?`<p>The technique name alone is ambiguous. Does your rating cover this whole check?</p>
      <button class="btn block accent" data-act="confirm-match" data-id="${escapeHtml(m.id)}">Yes, confirm match</button>`:
      c?`<p>${link.date?(link.source==='instructor'?'Instructor mapping':'Confirmed by you')+' · '+ratingDate(link.date):'Matched by the catalogue'}. Only your highest confirmed stage for this check counts.</p>`:''}
    <div class="field"><label for="creditKey">Instructor equivalent</label>
      <select id="creditKey"><option value="">Choose one check</option>${CHECKS.map(o=>`<option value="${o.key}" ${o.key===c?.key?'selected':''}>${o.label}</option>`).join('')}</select></div>
    <p>Use only after instructor feedback. This replaces the current link and confirms the current stage, if rated, until you change it.</p>
    <button class="btn block" data-act="instructor">Record instructor feedback</button>
    ${c?'<button class="text-action" data-act="exclude-match">Exclude from checks</button>':''}
    ${link.date?'<button class="text-action" data-act="default-match">Restore catalogue mapping</button>':''}
    <div class="sheet-actions"><button class="btn block" data-act="move-open" data-id="${escapeHtml(m.id)}">Back to technique</button></div>
  </div>`;
}
function setCredit(id,key,source) {
  const move={...state.moves[id]};
  if (source) move.credit={key,source,date:todayISO(),level:move.state,revision:ratingHistory(id).length};
  else delete move.credit;
  if (!tryAssessment(()=>commitAssessment({...state,moves:{...state.moves,[id]:move}}))) return;
  refreshRatings();
  if (key) openArea(byCheck(key).area,key);
  else openMove(id);
}
function openArea(area,key) {
  draft={kind:'area',area};
  openSheet(areaHTML(development().areas[area]));
  if (key) $('#check-'+key)?.scrollIntoView({block:'nearest'});
}
function intelligenceActions() { return {
  "open-performance":()=>{ui.trainingReview=false;ui.scroll.review=0;show("review");},
  performance:el=>{ui.trainingReview=el.dataset.v==='1';renderScreen();window.scrollTo(0,0);},
  calculation:()=>{draft={kind:'calculation'};openSheet(calculationHTML(development()));},
  area:el=>openArea(Number(el.dataset.area),el.dataset.key),
  why:el=>{draft={kind:'why',id:el.dataset.id};openSheet(whyHTML(moveById(draft.id)));},
  'confirm-match':el=>setCredit(el.dataset.id,TECH.get(el.dataset.id).check,'confirmed'),
  instructor:()=>{
    const key=$('#creditKey').value;
    if (key) setCredit(draft.id,key,'instructor');
    else $('#creditKey').focus();
  },
  'exclude-match':()=>setCredit(draft.id,null,'excluded'),
  'default-match':()=>setCredit(draft.id)
}; }
