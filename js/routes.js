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
  if (!edge || !Object.hasOwn(POSITIONS,edge.from) || !Object.hasOwn(POSITIONS,edge.to) || edge.from==='finish') return false;
  const m=TECH.get(edge.id);
  if (m) return m.from.includes(edge.from) && m.to.includes(edge.to);
  return data.customMoves?.some(c=>c.id===edge.id && c.placement?.from===edge.from && c.placement?.to===edge.to) || false;
}
function sameEdge(a,b) { return a.from===b.from && a.id===b.id && a.to===b.to; }
function validateRoutes(d) {
  for (const m of d.customMoves || []) if (m.placement!=null) {
    check(isRecord(m.placement) && m.placement.from!=='finish' && Object.hasOwn(POSITIONS,m.placement.from) &&
      Object.hasOwn(POSITIONS,m.placement.to),'custom position');
  }
  if (!d.routeBook) return;
  const {edges,last,favourite}=d.routeBook;
  check(Array.isArray(edges) && (!last || Object.hasOwn(POSITIONS,last)) &&
    (!favourite || Object.hasOwn(POSITIONS,favourite)), 'map positions');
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
  return {...book,edges};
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
  const group=positionGroup(pos);
  const paths=reachable(pos,edges);
  const tests={
    Guard:['route to top',p=>['Control','Passing'].includes(positionGroup(p))],
    Standing:['transition to the ground',p=>['Control','Passing','Guard'].includes(positionGroup(p))],
    Passing:['follow-up control',p=>positionGroup(p)==='Control'],
    Escapes:['defensive recovery',p=>!['Escapes','Finishes'].includes(positionGroup(p))],
    Control:['finish path',p=>p==='finish'],
    Finishes:['finish path',p=>p==='finish']
  };
  const [goal,ok]=tests[group];
  const repairs=edgesFrom(pos).filter(o=>!edges.some(e=>sameEdge(o,e)));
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
  const b=routeBook();
  const primary=homePreferences().favourite;
  return ui.mapPath?.at(-1) || b.last || (b.favourite ?? (Object.hasOwn(POSITIONS,primary)?primary:'')) || 'standing';
}
function saveBook(next,undo=false) {
  const before=routeBook();
  if (!tryAssessment(()=>commitAssessment({...state,routeBook:next}))) return false;
  if (undo) ui.mapUndo={before,after:next};
  return true;
}
function gotoPosition(pos, reset=false) {
  if (!Object.hasOwn(POSITIONS,pos)) return;
  const path=ui.mapPath || [currentPosition()];
  if (!saveBook({...routeBook(),last:pos})) return;
  ui.mapPath=reset?[pos]:[...path,pos].slice(-18);
  ui.showAll=false;
  ui.spotlight=null;
  ui.skillsTab='map';
  show('skills');
}
function routeStage(m) {
  const s=moveState(m.id);
  if (!s) return ['unknown','○ Unknown'];
  if (state.moves[m.id]?.inconsistent) return ['uneven','≈ Inconsistent · '+STATE_LABELS[s]];
  if (s===4) return ['reliable','✓ Reliable'];
  return ['building','● '+STATE_LABELS[s]];
}
function routeName(e) { return e.id==='t3'?'Arm triangle from mount':moveById(e.id)?.name; }
function routeOption(e,saved) {
  const m=moveById(e.id);
  const [tone,label]=routeStage(m);
  const index=saved?routeBook().edges.findIndex(x=>sameEdge(x,e)):-1;
  const fields=`data-id="${escapeHtml(e.id)}" data-to="${e.to}" data-from="${e.from}" data-index="${index}"`;
  return `<li class="route-option ${tone}">
    <button class="edge-move" data-act="move-open" data-id="${escapeHtml(m.id)}">
      <strong>${e.star?'★ ':''}${escapeHtml(routeName(e))}</strong><small>${label} · Rate</small>
    </button>
    <button class="edge-menu" data-act="${saved?'edge-menu':'edge-save'}" ${fields} aria-label="${saved?'Edit':'Save'} ${escapeHtml(m.name)}">${saved?'•••':ICON.plus}</button>
    <button class="destination" data-act="route-go" data-pos="${e.to}"><span>${POSITIONS[e.to]}</span>${ICON.chev}</button>
  </li>`;
}
function routeMapHTML() {
  const pos=currentPosition(), book=routeBook();
  const path=ui.mapPath || [pos];
  const saved=book.edges.filter(e=>e.from===pos).sort((a,b)=>Number(!!b.star)-Number(!!a.star));
  const seeds=STARTERS.filter(e=>e.from===pos);
  const available=edgesFrom(pos);
  const more=available.filter(e=>!seeds.some(x=>sameEdge(x,e)));
  const unique=more.filter((e,i)=>!seeds.some(x=>x.id===e.id) && more.findIndex(x=>x.id===e.id)===i);
  const options=saved.length?saved:[...seeds,...unique,...more.filter(e=>!unique.includes(e))];
  const gap=routeGap(pos);
  const legacy=state.gameplan[pos]?.moves || [];
  const focused=ui.spotlight && moveById(ui.spotlight);
  const landings=focused?edgesFrom(pos).filter(e=>e.id===focused.id):[];
  const previous=path.at(-2);
  const incoming=book.edges.find(e=>e.to===pos && e.from!==pos);
  const anchor=previous || incoming?.from;
  const nested=path.slice(0,-1);
  const favourite=book.favourite ?? homePreferences().favourite;
  return `<div class="route-layout">
    <section class="route-main">
      <div class="route-nav">
        <button data-act="map-overview">Positions ▾</button>
        ${favourite && Object.hasOwn(POSITIONS,favourite)?`<button data-act="map-root" data-pos="${favourite}">★ Favourite</button>`:''}
        <button data-act="map-list">${ui.listMap?'Map':'List'}</button>
        <button data-act="skills-tab" data-v="plan">Plans</button>
      </div>
      <div class="map-stage ${ui.listMap?'plain':''}">
        <div class="breadcrumbs">${nested.slice(0,-1).map((p,i)=>`<button data-act="map-back" data-i="${i}">${POSITIONS[p]} ›</button>`).join('')}</div>
        ${anchor?`<button class="previous" data-act="${previous?'map-back':'map-root'}" data-pos="${anchor}" data-i="${path.length-2}">← ${POSITIONS[anchor]}</button>`:''}
        <div class="current-node">
          <div><small>${pos==='finish'?'Terminal':'Current position'}</small><h2>${POSITIONS[pos]}</h2></div>
          <button data-act="map-star" aria-pressed="${favourite===pos}" aria-label="Favourite position">${favourite===pos?'★':'☆'}</button>
        </div>
        ${landings.length?`<div class="spotlight">
          <div class="bench-top"><b>${escapeHtml(focused.name)}</b><button class="text-action" data-act="clear-focus">Close</button></div>
          <small>Possible landings · ${STATE_LABELS[moveState(focused.id)]}</small>
          ${landings.map(e=>`<div class="bench-top"><button data-act="route-go" data-pos="${e.to}">→ ${POSITIONS[e.to]}</button>
          ${book.edges.some(x=>sameEdge(x,e))?'<small>Saved</small>':`<button data-act="edge-save" data-from="${pos}" data-id="${escapeHtml(e.id)}" data-to="${e.to}" data-index="-1">＋ Save</button>`}</div>`).join('')}
        </div>`:''}
        ${pos==='finish'?'<p>End of this route. Choose a position to explore another path.</p>':`
        <div class="path-label">${saved.length?'Saved connections · '+saved.length:'Suggested options · No saved route'}</div>
        <ol class="path-branches">${options.slice(0,ui.showAll?undefined:3).map(e=>routeOption(e,!!saved.length)).join('')}</ol>
        ${options.length>3?`<button class="text-action" data-act="map-expand">${ui.showAll?'Show less':'Show all '+options.length}</button>`:''}`}
      </div>
    </section>
    <aside>
      ${pos!=='finish'?`<button class="btn block accent" data-act="edge-add">＋ Add connection</button>`:''}
      ${ui.mapUndo?'<button class="text-action" data-act="edge-undo">↶ Undo connection change</button>':''}
      ${gap?`<div class="route-gap"><div class="kicker">◇ No saved route · ${gap.goal}</div>
        ${gap.repair?`<button data-act="edge-save" data-index="-1" data-from="${pos}" data-id="${escapeHtml(gap.repair.id)}" data-to="${gap.repair.to}">Add ${escapeHtml(routeName(gap.repair))} → ${POSITIONS[gap.repair.to]}</button>`:
        '<p>Explore the next position to connect this route.</p>'}</div>`:''}
      ${legacy.length?`<button class="text-action" data-act="gp-open" data-id="${pos}">${legacy.length} saved plan choices · Review</button>`:''}
      <p class="caption">Tap a technique to rate it. Follow an arrow to explore a possible landing. Only saved links belong to your game.</p>
      ${homeRow('map-overview','Explore the system',book.edges.length+' saved connections · '+Object.keys(POSITIONS).length+' positions')}
    </aside></div>`;
}
function connectionPicker(index) {
  const book=routeBook(), pos=currentPosition();
  const prior=state.gameplan[pos]?.moves || [];
  const choices=edgesFrom(pos).filter(e=>!book.edges.some(x=>sameEdge(x,e)));
  draft={kind:'routes'};
  openSheet(`<h2 class="sheet-title">${index<0?'Add':'Replace'} connection</h2>
    <p class="sheet-sub">From ${POSITIONS[pos]} · Choose a possible landing.</p>
    ${choices.map(e=>homeRow('edge-save',routeName(e),`${prior.includes(e.id)?'Plan · ':''}${STATE_LABELS[moveState(e.id)]} → ${POSITIONS[e.to]}`,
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
 'map-overview':()=>{
    draft={kind:'positions'};
    openSheet(`<h2 class="sheet-title">All positions</h2><p class="sheet-sub">Jump to any position. Counts show your saved exits.</p>
      ${Object.entries(GROUPS).map(([name,list])=>`<details class="position-set" ${list.includes(currentPosition())?'open':''}><summary>${name}</summary>
        ${list.map(pos=>homeRow('map-root',POSITIONS[pos],routeBook().edges.filter(e=>e.from===pos).length+' saved',`data-pos="${pos}"`)).join('')}</details>`).join('')}
      <div class="sheet-actions"><button class="btn" data-act="sheet-close">Done</button></div>`);
 },
 'map-root':el=>{if(draft) closeSheet();gotoPosition(el.dataset.pos,true);},
 'focus-move':el=>{
   const {pos,id}=el.dataset;
   closeSheet();
   gotoPosition(pos,true);
   ui.spotlight=id;
   renderScreen();
 },
 'clear-focus':()=>{ui.spotlight=null;renderScreen();},
 'route-go':el=>gotoPosition(el.dataset.pos),
 'map-back':el=>{ui.mapPath=ui.mapPath.slice(0,Number(el.dataset.i)+1);gotoPosition(ui.mapPath.pop());},
 'map-star':()=>{
   const b=routeBook(),pos=currentPosition();
   if(saveBook({...b,favourite:(b.favourite??homePreferences().favourite)===pos?'':pos})) renderScreen();
 },
 'map-expand':()=>{ui.showAll=!ui.showAll;renderScreen();},
 'map-list':()=>{ui.listMap=!ui.listMap;renderScreen();},
 'edge-add':()=>connectionPicker(-1),
 'edge-save':el=>applyEdge({id:el.dataset.id,from:el.dataset.from,to:el.dataset.to},Number(el.dataset.index)),
 'edge-menu':el=>{
    const i=Number(el.dataset.index), edge=routeBook().edges[i];
    draft={kind:'edge',i};
    openSheet(`<h2 class="sheet-title">${escapeHtml(routeName(edge))}</h2>
      <p class="sheet-sub">${POSITIONS[edge.from]} → ${POSITIONS[edge.to]}</p>
      ${homeRow('edge-star',edge.star?'Remove from A-game':'★ Mark as A-game')}
      ${homeRow('edge-replace','Replace connection')}
      ${homeRow('edge-remove','Remove connection')}
      <button class="btn block" data-act="sheet-close">Done</button>`);
 },
 'edge-replace':()=>connectionPicker(draft.i),
 'edge-star':()=>{const edge=routeBook().edges[draft.i];applyEdge({...edge,star:!edge.star},draft.i);},
 'edge-remove':()=>applyEdge(null,draft.i,true),
 'edge-undo':()=>{
    if(ui.mapUndo && saveBook({...routeBook(),edges:ui.mapUndo.before.edges})) {ui.mapUndo=null;renderScreen();}
 },
 'wish':el=>toggleMoveFlag('wish',el.dataset.id),
 'uneven':el=>toggleMoveFlag('inconsistent',el.dataset.id),
 'library-scope':el=>{ui.scope=el.dataset.v;ui.libraryScroll=0;renderScreen();window.scrollTo(0,0);},
 'place-custom':()=>{
   const id=draft.id;
   const from=$('#placeFrom').value,to=$('#placeTo').value;
   if (!from || !to) return toast('Select both positions');
   const customMoves=state.customMoves.map(m=>m.id===id?{...m,placement:{from,to}}:m);
   if (!tryAssessment(()=>commitAssessment({...state,customMoves,routeBook:{...routeBook(),edges:routeBook().edges.filter(e=>e.id!==id || (e.from===from && e.to===to))}}))) return;
   ui.mapUndo=null;openMove(id);refreshRatings();
 }
}; }

function movePathHTML(m) {
  const from=positionFor(m);
  const fromOptions=TECH.get(m.id)?.from || [from];
  const path=from?`<button data-act="focus-move" data-id="${escapeHtml(m.id)}" data-pos="${from}">${POSITIONS[from]} → ${(TECH.get(m.id)?.to||[m.placement.to]).map(p=>POSITIONS[p]).join(' / ')}<small>Show on map →</small></button>
    ${fromOptions.slice(1).map(pos=>`<button data-act="focus-move" data-id="${escapeHtml(m.id)}" data-pos="${pos}">Also from ${POSITIONS[pos]} →</button>`).join('')}`:'';
  const menu=(id,selected)=>`<select id="${id}" aria-label="${id==='placeFrom'?'Start position':'End position'}"><option value="">Choose position</option>
    ${Object.entries(POSITIONS).filter(([k])=>id==='placeTo'||k!=='finish').map(([k,name])=>`<option value="${k}" ${selected===k?'selected':''}>${name}</option>`).join('')}</select>`;
  const placement=state.customMoves.some(c=>c.id===m.id)?`<details><summary>${from?'Edit':'Assign'} position</summary>
    <p>Changing position removes incompatible links.</p>From ${menu('placeFrom',from)} To ${menu('placeTo',m.placement?.to)}
    <button class="text-action" data-act="place-custom">Confirm placement</button></details>`:'';
  return path+placement+whyMoveHTML(m);
}
