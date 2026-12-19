// Only explicit connections belong to the athlete. A legacy plan is a set of
// preferences, never enough information to pick a particular landing.
const STARTERS = [
 ['standing','st5','half-top'],['half-top','p1','side-top'],['side-top','p10','mount-top'],['mount-top','t3','finish'],
 ['butterfly','g13','half-top'],['mount-bottom','e2','half-bottom'],['half-bottom','g10','dogfight'],
 ['dogfight','s03','half-top'],['back-top','b4','finish'],['back-bottom','e5','half-bottom'],
 ['side-bottom','e4','open-bottom'],['open-bottom','s04','passing'],['passing','p2','side-top'],
 ['standing','st3','front'],['front','st4','turtle'],['turtle','b1','back-top'],
 ['standing','st7','side-top'],['side-top','a01','side-top'],['mount-top','t1','mount-top']
].map(([from,id,to])=>({from,id,to}));
function routeBook(data=state) {
  return {edges:[],...data.routeBook};
}
function compatibleEdge(edge,data=state) {
  const positions=webPositions(data);
  if (!isRecord(edge) || typeof edge.from!=='string' || typeof edge.to!=='string' || !Object.hasOwn(positions,edge.from) || !Object.hasOwn(positions,edge.to) || edge.from==='finish') return false;
  const m=TECH.get(edge.id);
  if (m) return m.from.includes(edge.from) && m.to.includes(edge.to);
  return data.customMoves?.some(c=>c.id===edge.id && c.placement?.from===edge.from && c.placement?.to===edge.to) || false;
}
function sameEdge(a,b) { return a.from===b.from && a.id===b.id && a.to===b.to; }
function validateRoutes(d) {
  if(d.routeBook){
    check(isRecord(d.routeBook)&&Array.isArray(d.routeBook.edges),'map connections');
    validateWeb(d,d.routeBook);
  }
  const positions=webPositions(d);
  for (const m of d.customMoves || []) if (m.placement!=null) {
    check(isRecord(m.placement) && typeof m.placement.from==='string' && typeof m.placement.to==='string' && m.placement.from!=='finish' && Object.hasOwn(positions,m.placement.from) &&
      Object.hasOwn(positions,m.placement.to),'custom position');
  }
  if (!d.routeBook) return;
  const {edges,last,favourite}=d.routeBook;
  check(Array.isArray(edges) && (!last || Object.hasOwn(positions,last)) &&
    (!favourite || Object.hasOwn(positions,favourite)), 'map positions');
  const keys=new Set();
  for (const edge of edges) {
    check(compatibleEdge(edge,d),'map connection');
    const key=JSON.stringify([edge.from,edge.id,edge.to]);
    check(!keys.has(key),'duplicate connection');
    keys.add(key);
  }
}
function editedRoutes(book,edge,index,remove=false) {
  const edges=book.edges.slice();
  if (remove) edges.splice(index,1);
  else {
    if (!compatibleEdge(edge) || edges.some((e,i)=>i!==index && sameEdge(e,edge))) throw new BackupError('Choose a different compatible connection.');
    if (index==null) edges.push(edge);
    else edges[index]=edge;
  }
  return cleanWeb({...book,edges});
}
function edgesFrom(pos) {
  const options=[];
  for (const m of TECH.values()) if (m.from.includes(pos)) {
    for (const to of m.to) options.push({from:pos,id:m.id,to});
  }
  for (const m of state.customMoves) if (m.placement?.from===pos) options.push({id:m.id,...m.placement});
  const prior=state.gameplan[pos]?.moves || [];
  const rank=e=> (prior.includes(e.id)?100:0)+10*moveState(e.id)+(TECH.get(e.id)?.core?2:0)+(e.from!==e.to?1:0);
  return options.sort((a,b)=>rank(b)-rank(a));
}
function reachable(pos,edges) {
  const seen=new Set([pos]);
  for (const p of seen) for (const e of edges) if (e.from===p) seen.add(e.to);
  return seen;
}
function routeGap(pos,edges=routeBook().edges) {
  if (pos==='finish') return null;
  const group=webGroup(pos);
  const paths=reachable(pos,edges);
  const tests={
    Guard:['route to top',p=>['Control','Passing'].includes(webGroup(p))],
    Standing:['transition to the ground',p=>['Control','Passing','Guard'].includes(webGroup(p))],
    Passing:['follow-up control',p=>webGroup(p)==='Control'],
    Escapes:['defensive recovery',p=>!['Escapes','Finishes'].includes(webGroup(p))],
    Control:['finish path',p=>p==='finish'],
    Finishes:['finish path',p=>p==='finish']
  };
  const [goal,ok]=tests[group];
  const repairs=webOptions(pos).filter(o=>!edges.some(e=>sameEdge(o,e)));
  const best=arr=>arr.sort((a,b)=>moveState(b.id)-moveState(a.id))[0];
  const pin=['mount-top','side-top','back-top'].includes(pos);
  if (pin && !edges.some(e=>e.to===pos && e.from===pos)) {
    return {goal:'stabilisation',repair:best(repairs.filter(e=>e.to===pos))};
  }
  if ([...paths].some(ok)) return null;
  const forward=repairs.filter(e=>!paths.has(e.to));
  return {goal,repair:best(forward.filter(e=>ok(e.to))) || best(forward) || best(repairs)};
}
function positionFor(m) { return TECH.get(m.id)?.from[0] || m.placement?.from; }
function currentPosition() {
  return ui.web?.pos || routeBook().last || routeBook().favourite || 'standing';
}
function saveBook(next,undo=false) {
  const before=routeBook();
  if (!tryAssessment(()=>commitAssessment({...state,routeBook:next}))) return false;
  if (undo) ui.mapUndo={before,after:next};
  return true;
}
function routeName(e) { return e.id==='t3'?'Arm triangle from mount':moveById(e.id)?.name; }
function connectionPicker(index) {
  const book=routeBook(), pos=currentPosition();
  const prior=state.gameplan[pos]?.moves || [];
  const choices=edgesFrom(pos).filter(e=>!book.edges.some(x=>sameEdge(x,e)));
  draft={kind:'routes'};
  openSheet(`<h2 class="sheet-title">${index<0?'Add':'Replace'} connection</h2>
    <p class="sheet-sub">From ${escapeHtml(webPositions()[pos])} · Choose a possible landing.</p>
    ${choices.map(e=>homeRow('edge-save',routeName(e),`${prior.includes(e.id)?'Plan · ':''}${STATE_LABELS[moveState(e.id)]} → ${webPositions()[e.to]}`,
      `data-index="${index}" data-id="${escapeHtml(e.id)}" data-from="${pos}" data-to="${e.to}"`)).join('') || 'All available connections are saved.'}
    <div class="sheet-actions"><button class="btn" data-act="sheet-close">Cancel</button></div>`);
}
function applyEdge(e,index,remove=false) {
  let next;
  if (!tryAssessment(()=>next=editedRoutes(routeBook(),e,index<0?null:index,remove))) return;
  if (!saveBook(next,true)) return;
  if (draft) closeSheet();
  renderScreen();toast(remove?'Connection removed':'Route saved');
}
function toggleMoveFlag(key,id) {
  if (!canLeaveMove()) return;
  const current=state.moves[id];
  if (!tryAssessment(()=>commitAssessment({...state,moves:{...state.moves,[id]:{...current,[key]:!current[key]}}}))) return;
  refreshRatings();
  if (draft?.kind==='move') openMove(id,draft.pane);
}
function routeActions() { return {
 ...webActions(),
 'map-root':el=>webNavigate({pos:el.dataset.pos}),
 'focus-move':el=>webNavigate({pos:el.dataset.pos,id:el.dataset.id}),
 'map-star':()=>{
   const b=routeBook(),pos=currentPosition();
   if(saveBook({...b,favourite:(b.favourite??homePreferences().favourite)===pos?'':pos})) renderScreen();
 },
 'map-list':()=>{ui.listMap=!ui.listMap;renderScreen();},
 'edge-add':()=>connectionPicker(-1),
 'edge-save':el=>applyEdge({id:el.dataset.id,from:el.dataset.from,to:el.dataset.to},Number(el.dataset.index)),
 'edge-menu':el=>{
    const i=Number(el.dataset.index), edge=routeBook().edges[i];
    draft={kind:'edge',i};
    openSheet(`<h2 class="sheet-title">${escapeHtml(routeName(edge))}</h2>
      <p class="sheet-sub">${escapeHtml(webPositions()[edge.from])} → ${escapeHtml(webPositions()[edge.to])}</p>
      ${homeRow('edge-star',edge.star?'Remove from A-game':'★ Mark as A-game')}
      ${homeRow('edge-replace','Replace connection')}
      ${homeRow('edge-remove','Remove connection')}
      <button class="btn block" data-act="sheet-close">Done</button>`);
 },
 'edge-replace':()=>connectionPicker(draft.i),
 'edge-star':()=>{const edge=routeBook().edges[draft.i];applyEdge({...edge,star:!edge.star},draft.i);},
 'edge-remove':()=>applyEdge(null,draft.i,true),
 'edge-undo':()=>{
    if(ui.mapUndo && saveBook({...ui.mapUndo.before,last:routeBook().last,favourite:routeBook().favourite})) {ui.mapUndo=null;renderScreen();}
 },
 'wish':el=>toggleMoveFlag('wish',el.dataset.id),
 'uneven':el=>toggleMoveFlag('inconsistent',el.dataset.id),
 'library-scope':el=>{ui.scope=el.dataset.v;ui.libraryScroll=0;renderScreen();window.scrollTo(0,0);},
 'place-custom':()=>{
   const id=draft.id;
   const from=$('#placeFrom').value,to=$('#placeTo').value;
   if (!from || !to) return toast('Select both positions');
   const customMoves=state.customMoves.map(m=>m.id===id?{...m,placement:{from,to}}:m);
   if (!tryAssessment(()=>commitAssessment({...state,customMoves,routeBook:cleanWeb({...routeBook(),hidden:routeBook().hidden?.filter(e=>e.id!==id),edges:routeBook().edges.filter(e=>e.id!==id || (e.from===from && e.to===to))})}))) return;
   ui.mapUndo=null;openMove(id);refreshRatings();
 }
}; }

function movePathHTML(m) {
  const from=positionFor(m);
  const fromOptions=TECH.get(m.id)?.from || [from];
  const path=from?`<button data-act="focus-move" data-id="${escapeHtml(m.id)}" data-pos="${from}">${escapeHtml(webPositions()[from])} → ${(TECH.get(m.id)?.to||[m.placement.to]).map(p=>escapeHtml(webPositions()[p])).join(' / ')}<small>Show on web →</small></button>
    ${fromOptions.slice(1).map(pos=>`<button data-act="focus-move" data-id="${escapeHtml(m.id)}" data-pos="${pos}">Also from ${escapeHtml(webPositions()[pos])} →</button>`).join('')}`:'';
  const menu=(id,selected)=>`<select id="${id}" aria-label="${id==='placeFrom'?'Start position':'End position'}"><option value="">Choose position</option>
    ${Object.entries(webPositions()).filter(([k])=>id==='placeTo'||k!=='finish').map(([k,name])=>`<option value="${k}" ${selected===k?'selected':''}>${escapeHtml(name)}</option>`).join('')}</select>`;
  const placement=state.customMoves.some(c=>c.id===m.id)?`<details><summary>${from?'Edit':'Assign'} position</summary>
    <p>Changing position removes incompatible links.</p>From ${menu('placeFrom',from)} To ${menu('placeTo',m.placement?.to)}
    <button class="text-action" data-act="place-custom">Confirm placement</button></details>`:'';
  return (path||`<button data-act="focus-move" data-id="${escapeHtml(m.id)}" data-pos="${webSources(m)[0]||'loose'}">Show on web →</button>`)+placement+whyMoveHTML(m);
}
