// Keyboard-operable HTML nodes over an SVG link layer. Layout is bounded
// to the current neighbourhood, even when saved paths form cycles.
function webNavigate(target={},back=false){
  if(draft){
    if(!canLeaveMove())return;
    closeSheet(true);
  }
  const prev=ui.web||{};
  if(target.pos && target.pos!=='loose')target.group=webGroup(target.pos);
  if(target.id && !visibleInWeb(moveById(target.id)))ui.webFilter='explore';
  if(!back)ui.webTrail=Object.keys(target).length?[...(ui.webTrail||[]),prev].slice(-24):[];
  ui.web=target;
  ui.skillsTab='map';
  ui.webExpanded=false;
  show('skills');
}
function webSummary(ms){
  const s=webStats(ms);
  return `${s.rated} rated · ${s.live} live · ${s.reliable} reliable`;
}
function webMoveLabel(m){
  const n=moveState(m.id);
  return (pinnedMove(m.id)?'★ ':'')+STATE_LABELS[n]+(state.moves[m.id]?.inconsistent?' · uneven':'');
}
function webGraph(w,moves,growth){
  const b=routeBook(), names=webPositions();
  // Match the padded viewport at phone sizes so text stays at native scale.
  const width=Math.max(342,Math.min(Math.round(innerWidth-2*Math.min(24,innerWidth*.05)+10),580)),mid=width/2;
  const side=mid-24,left=mid/2,right=width-left;
  const pos=w.pos,selected=moveById(w.id);
  const saved=e=>b.edges.some(x=>sameEdge(e,x));
  const filter=ui.webFilter||'mine';
  const total=(s,n)=>filter==='live'?s.live+' live':filter==='explore'?n+' in library':s.rated+' rated';
  const detail=(s,n)=>filter==='live'?s.live+' live · '+s.reliable+' reliable':
    filter==='explore'?n+' moves · '+s.rated+' rated':s.rated+' rated · '+s.live+' live';
  const distribution=ms=>{
    const levels=ms.filter(m=>visibleInWeb(m)).map(m=>moveState(m.id));
    return `<span class="web-mix" aria-hidden="true">${[4,3,2,1,0].map(k=>{
      const n=levels.filter(l=>l===k).length;
      return n?`<i class="lv${k}" style="flex:${n}"></i>`:'';
    }).join('')}</span>`;
  };
  const nodes=[],lines=[];
  let height=0;
  function node(x,y,width,h,cls,attrs,title,detail='',extra=''){
    height=Math.max(height,y+h/2+14);
    nodes.push(`<button class="wn ${cls}" style="left:${x}px;top:${y}px;width:${width}px;height:${h}px" ${attrs}
      aria-label="${escapeHtml(title+' '+detail)}"><b>${escapeHtml(title)}</b>${detail?`<small>${escapeHtml(detail)}</small>`:''}${extra}</button>`);
    return {x,y,h,width};
  }
  function wire(a,z,kind='group'){
    const start=a.y+a.h/2,end=z.y-z.h/2,cy=(start+end)/2;
    lines.push(`<path class="${kind}" d="M${a.x} ${start} C${a.x} ${cy} ${z.x} ${cy} ${z.x} ${end}" ${kind==='group'?'':`marker-end="url(#tip-${kind})"`}/>`);
  }
  function moveNode(m,p,x,y,cls='',size=side){
    const lvl=moveState(m.id);
    return node(x,y,size,70,`tech lv${lvl} ${cls}`,`data-act="web-move" data-id="${escapeHtml(m.id)}" data-pos="${p}"`,
      m.name,webMoveLabel(m),growth.some(g=>g.m.id===m.id)?'<i class="rise" aria-label="Improved">↑</i>':'');
  }
  if(!w.group&&!pos){
    const stats=webStats(moves);
    const ring=Object.keys(GROUPS);
    const loc=[[left+14,57],[right-14,57],[width-58,204],[right-14,351],[left+14,351],[58,204]];
    ring.forEach((g,i)=>{
      const [x,y]=loc[i],ms=webInventory(g),s=webStats(ms),lit=filter==='live'?s.live:s.rated;
      const isSide=i===2||i===5;
      const label={Standing:'Standing',Guard:'Guard',Passing:'Passing',Escapes:'Escapes',Finishes:'Legs',Control:'Control'}[g];
      const end=isSide?x:x+(x<mid?22:-22);
      const cy=isSide?204:y<204?128:280;
      lines.push(`<path class="stem ${lit?'lit':''}" d="M${mid} 204 C${mid} ${cy} ${end} ${cy} ${x} ${y}"/>`);
      node(x,y,isSide?Math.min(104,mid-69):Math.min(172,side-10),84,'branch '+(!lit?'quiet':''),`data-act="web-group" data-group="${g}"`,label,detail(s,ms.length),distribution(ms));
    });
    node(mid,204,96,96,'origin','data-act="web-build"','My Game',total(stats,moves.length),'<span>＋</span>');
    height=410;
  }else if(!selected){
    const items=pos?moves.filter(m=>visibleInWeb(m)):webBranch(w.group).filter(p=>p!=='finish');
    const hub=node(mid,43,Math.min(width-24,255),64,'hub','data-act="web-build"',pos?names[pos]||'Unplaced':w.group,items.length+(pos?' moves':' positions')+'   ＋');
    const count=ui.webExpanded?items.length:Math.min(items.length,8);
    for(let i=0;i<count;i++){
      const v=items[i],y=132+Math.floor(i/2)*80,x=i%2?right:left;
      if(pos)moveNode(v,pos,x,y);
      else{
        const ms=webInventory(null,v),s=webStats(ms);
        node(x,y,side,70,'position '+(!(filter==='live'?s.live:s.rated)?'quiet':''),`data-act="map-root" data-pos="${v}"`,names[v],detail(s,ms.length));
      }
      const k=x<mid?-1:1;
      lines.push(`<path d="M${mid} 75 V${y-14} Q${mid} ${y} ${mid+12*k} ${y}" />`);
    }
    if(!items.length){
      const empty=node(mid,198,246,82,'position','data-act="web-filter" data-v="explore"',pos==='finish'?'End of route':'No moves in this view',pos==='finish'?'Submission':'Explore possible techniques');
      wire(hub,empty);
    }
    if(count<items.length||items.length>8)node(mid,height+34,165,44,'position','data-act="web-expand"',ui.webExpanded?'Collapse':'Show all '+items.length);
  }else{
    const landing=webOptions(pos,w.id);
    const prev=webEntries(pos,w.id);
    const siblings=moves.filter(m=>m.id!==w.id&&visibleInWeb(m));
    let y=38;
    const entries=prev.slice(0,2).map((e,i)=>[e,moveNode(moveById(e.id),e.from,i?right:prev.length===1?mid:left,y,'incoming')]);
    if(entries.length)y+=76;
    const hub=node(mid,y,Math.min(width-36,238),50,'position',`data-act="map-root" data-pos="${pos}"`,names[pos]||'Unplaced');
    for(const [e,n] of entries)wire(n,hub,saved(e)?'confirmed':'possible');
    y+=78;
    const active=node(mid,y,Math.min(width-56,245),78,'hub selected',`data-act="move-open" data-id="${escapeHtml(w.id)}"`,selected.name,webMoveLabel(selected)+' · Rate');
    wire(hub,active);
    const count=Math.min(landing.length,2);

    for(let i=0;i<count;i++){
      const e=landing[i],x=count===1?mid:i%2?right:left,dy=y+90+Math.floor(i/2)*264;
      const dest=node(x,dy,count===1?230:side,60,'position destination-hub',`data-act="map-root" data-pos="${e.to}"`,names[e.to],e.to==='finish'?'Finish':saved(e)?'Saved landing':'Possible landing');
      wire(active,dest,saved(e)?'confirmed':'possible');
      const linked=o=>b.chains?.some(c=>sameEdge(c.first,e)&&sameEdge(c.next,o));
      const distinct=webNext(e).slice(0,2);
      if(!distinct.length&&e.to!=='finish'){
        const add=node(x,dy+94,side,60,'add',`data-act="web-follow" data-to="${e.to}"`,'＋ Follow-up','See options');
        wire(dest,add,'possible');
      }
      distinct.forEach((o,j)=>{
        const nx=count===1&&distinct.length===2?(j?right:left):x;
        const nextNode=moveNode(moveById(o.id),o.from,nx,dy+88+(count===1?0:j*88));
        if(j===1&&count>1){
          const bx=x<mid?x+side/2+6:x-side/2-6;
          lines.push(`<path class="${linked(o)?'confirmed':'possible'}" d="M${x} ${dy+30} Q${bx} ${dy+30} ${bx} ${dy+57} V${dy+129} Q${bx} ${dy+136} ${x} ${dy+141}" marker-end="url(#tip-${linked(o)?'confirmed':'possible'})"/>`);
        }else wire(dest,nextNode,linked(o)?'confirmed':'possible');
      });

    }
    if(landing.length>2)node(mid,height+30,206,44,'position','data-act="web-landings"','All '+landing.length+' landings');
    if(siblings.length){
      const yy=height+52;
      siblings.slice(0,2).forEach((m,i)=>moveNode(m,pos,i?right:left,yy,'muted-option'));
      nodes.push(`<span class="web-other" style="top:${yy-61}px">Other moves here</span>`);
    }
  }
  const markers=['possible','confirmed'].map(k=>`<marker id="tip-${k}" viewBox="0 0 10 10" refX="10" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path class="${k}" d="M0 0L10 5L0 10Z"/></marker>`).join('');
  return `<div class="web-canvas" tabindex="0" aria-label="Move web. Use arrow keys to pan or tab to a node.">
    <div class="web-world" style="width:${width}px;height:${height}px">
      <svg width="${width}" height="${height}" aria-hidden="true"><defs>${markers}</defs>${lines.join('')}</svg>${nodes.join('')}
    </div></div>`;
}
function webList(w,moves){
  const names=webPositions();
  if(w.id){
    return webMoveRow(moveById(w.id),w.pos)+webOptions(w.pos,w.id).map(e=>`<details open><summary>${escapeHtml(names[e.to])} · ${routeBook().edges.some(x=>sameEdge(x,e))?'Saved':'Possible'}</summary>
      ${webNext(e).map(o=>webMoveRow(moveById(o.id),o.from)).join('')||'No visible follow-up'}</details>`).join('');
  }
  if(w.pos)return moves.filter(m=>visibleInWeb(m)).map(m=>webMoveRow(m,w.pos)).join('')||'<p>Try Explore or add a technique.</p>';
  return (w.group?[w.group]:Object.keys(GROUPS)).map(g=>`<details ${w.group?'open':''}><summary>${g} · ${webSummary(webInventory(g))}</summary>
    ${webBranch(g).filter(p=>p!=='finish').map(p=>`<details><summary>${escapeHtml(names[p])}</summary>
      ${homeRow('map-root','Open position','',`data-pos="${p}"`)}
      ${webInventory(null,p).filter(m=>visibleInWeb(m)).map(m=>webMoveRow(m,p)).join('')}</details>`).join('')}</details>`).join('');
}
function webMoveRow(m,pos){
  return homeRow('web-move',m.name,webMoveLabel(m),`data-id="${escapeHtml(m.id)}" data-pos="${pos}"`);
}
function routeMapHTML(){
  const w=ui.web||{},b=routeBook(),favourite=b.favourite??homePreferences().favourite;
  const names=webPositions(),m=moveById(w.id),p=w.pos;
  const moves=webInventory(w.group,p),growth=webGrowth(moves),gap=p&&names[p]?routeGap(p):null;
  const filter=ui.webFilter||'mine';
  const count=p?moves.filter(m=>visibleInWeb(m)).length:w.group?webBranch(w.group).filter(pos=>pos!=='finish').length:0;
  return `<div class="web-layout"><section>
    <div class="web-mode">${[['mine','My moves'],['live','Live'],['explore','Explore']].map(([v,label])=>`<button data-act="web-filter" data-v="${v}" aria-pressed="${filter===v}">${label}</button>`).join('')}
      <button data-act="web-find" aria-label="Search web">${ICON.search||'Find'}</button>
      <button data-act="map-list">${ui.listMap?'Web':'List'}</button></div>
    <div class="web-board">
    <div class="web-head">
      ${w.group||p?`<button data-act="web-back" aria-label="Previous view">${ICON.back}</button><button data-act="web-home">My Game</button><span>›</span>`:''}
      ${p&&w.group&&!ui.listMap?`<button data-act="web-group" data-group="${w.group}">${w.group}</button>`:`<strong>${escapeHtml(names[p]||w.group||(p?'Unplaced':'Arsenal'))}</strong>`}
      <button data-act="web-build" aria-label="Build web">＋</button>
    </div>
    ${ui.listMap?`<div class="web-list">${webList(w,moves)}</div>`:webGraph(w,moves,growth)}
    ${ui.listMap?'':`<div class="web-toolbar">
      <button data-act="web-zoom" data-v="out" aria-label="Zoom out">−</button><button data-act="web-zoom" data-v="in" aria-label="Zoom in">＋</button>
      <button data-act="web-zoom" data-v="fit">Fit</button><button data-act="web-zoom" data-v="reset">Centre</button>
      ${w.group||p?'<button aria-label="Pan up" data-act="web-zoom" data-v="up">↑</button><button aria-label="Pan down" data-act="web-zoom" data-v="down">↓</button>':''}
    </div>`}
    </div></section>
    <aside class="web-info">
      ${!ui.listMap&&!m&&count>8?`<button class="text-action" data-act="web-expand">${ui.webExpanded?'Show first 8':'Show all '+count} ${p?'moves':'positions'}</button>`:''}
      ${m?`<div class="web-pair"><button class="btn accent" data-act="move-open" data-id="${escapeHtml(m.id)}">Rate · ${STATE_LABELS[moveState(m.id)]}</button>
        <button class="btn" data-act="web-build">＋ Connect</button></div>
        <h2>${escapeHtml(m.name)}</h2><p>Solid arrows show saved links. Dashed arrows show possibilities. A landing depends on the exchange.</p>
        ${webCrossLinks(w)}`:''}
      <div class="web-stats"><strong>${webSummary(moves)}</strong><small>Live includes reliable · Unique techniques</small></div>
      ${!p&&!w.group&&!ui.listMap?`<div class="web-key">${[4,3,2,1,0].map(n=>`<span class="lv${n}">${STATE_LABELS[n]}</span>`).join('')}</div>`:''}
      ${growth.length?homeRow('web-growth','↑ '+new Set(growth.map(x=>x.m.id)).size+' improved','Last 30 days · Review changes'):''}
      ${!m&&!p&&!w.group?`<p>${!webStats(moves).rated?'Choose a branch to explore it or rate your first technique in Library.':'Tap a branch to see positions. Lines group your techniques. Arrows show transitions.'}</p>`:''}
      ${ui.mapUndo?'<button class="text-action" data-act="edge-undo">↶ Undo web edit</button>':''}
      ${p&&names[p]&&p!=='finish'?`<div class="web-pair"><button class="text-action" data-act="map-star">${favourite===p?'★ Favourite':'☆ Favourite'}</button><button class="text-action" data-act="edge-add">Save landing</button></div>`:''}
      ${gap?`<div class="route-gap"><div class="kicker">No saved route · ${gap.goal}</div>
        ${gap.repair?`<button data-act="edge-save" data-index="-1" data-from="${p}" data-id="${escapeHtml(gap.repair.id)}" data-to="${gap.repair.to}">Add ${escapeHtml(routeName(gap.repair))} → ${escapeHtml(names[gap.repair.to])}</button>`:'Choose a compatible next step.'}</div>`:''}
      ${b.edges.map((e,i)=>e.from===p?homeRow('edge-menu',routeName(e),(e.star?'★ ':'')+'Saved → '+names[e.to],`data-index="${i}"`):'').join('')}
      ${!p&&names[favourite]?homeRow('map-root','★ '+names[favourite],'Favourite position',`data-pos="${favourite}"`):''}
      ${!p?homeRow('map-root','Unplaced & concepts',webSummary(webInventory(null,'loose')), 'data-pos="loose"'):''}
      ${homeRow('skills-tab','Game plans','Your original position choices','data-v="plan"')}
    </aside></div>`;
}

function webCrossLinks(w){
  const names=webPositions(),b=routeBook();
  const incoming=webEntries(w.pos,w.id);
  const sections=webOptions(w.pos,w.id).map(e=>{
    const shared=webIncoming(e.to).filter(o=>o.id!==w.id && visibleInWeb(moveById(o.id)));
    const links=(b.chains||[]).map((c,i)=>sameEdge(c.first,e)?homeRow('web-unlink','Remove follow-up · '+routeName(c.next),'Keep both individual landings',`data-i="${i}"`):'').join('');
    return `${links}${shared.length&&e.to!=='finish'?`<details class="ledger"><summary>Also reaches ${escapeHtml(names[e.to])} · ${shared.length}</summary>
      ${shared.map(o=>homeRow('web-move',routeName(o),names[o.from]+' → '+names[e.to],`data-pos="${o.from}" data-id="${escapeHtml(o.id)}"`)).join('')}</details>`:''}`;
  });
  return sections.join('')+(incoming.length?`<details class="ledger"><summary>Possible entries · ${incoming.length}</summary>${incoming.map(o=>webMoveRow(moveById(o.id),o.from)).join('')}</details>`:'');
}
function webCommit(next,target){
  if(!saveBook(next,true))return;
  if(draft)closeSheet();
  if(target)webNavigate(target);
  else renderScreen();
}
function webFindHTML(q){
  const match=s=>s.toLowerCase().includes(q.trim().toLowerCase());
  return Object.entries(webPositions()).filter(([,n])=>match(n)).map(([p,n])=>homeRow('map-root',n,'Position',`data-pos="${p}"`)).join('')+
    getAllMoves().filter(m=>match([m.name,...(TECH.get(m.id)?.aliases||[])].join(' '))).map(m=>webMoveRow(m,webSources(m)[0]||'loose')).join('');
}
function buildWeb(){
  const w=ui.web||{},m=moveById(w.id),p=w.pos,book=routeBook(),names=webPositions();
  const source=names[p]&&p!=='finish'?p:null;
  const choices=m?webOptions(p,w.id):[];
  const hidden=(book.hidden||[]).filter(e=>e.from===p&&(!m||e.id===m.id));
  const attachments=(book.attached||[]).map((a,i)=>a.id===w.id&&a.pos===p?homeRow('web-detach','Remove from this position','Keep the library entry',`data-i="${i}"`):'').join('');
  draft={kind:'build'};
  openSheet(`<h2 class="sheet-title">${escapeHtml(m?.name||names[p]||w.group||'Build your web')}</h2>
    ${m?homeRow('web-pin',book.pins?.includes(m.id)?'Unpin technique':'★ Pin technique','Keep visible in My moves'):''}
    ${choices.filter(e=>e.to!=='finish').map(e=>homeRow('web-follow','Connect via '+names[e.to],'Choose a compatible follow-up',`data-to="${e.to}"`)).join('')}
    ${source?homeRow('edge-add','Save a landing','Choose a transition from here')+homeRow('web-attach','Attach existing move','Group here without creating a transition'):''}
    ${homeRow('web-new','Create technique','Saved to your library','data-kind="move"')}
    ${homeRow('web-new','Create position','Choose a stem and perspective','data-kind="position"')}
    ${!source?homeRow('web-choose','Choose position to attach a move'):''}
    ${attachments}
    ${choices.filter(e=>!book.edges.some(x=>sameEdge(x,e))).map(e=>homeRow('web-hide','Hide suggestion → '+names[e.to],'',`data-to="${e.to}"`)).join('')}
    ${hidden.length?homeRow('web-unhide','Restore hidden suggestions',hidden.length+' here'):''}
    <div class="sheet-actions"><button class="btn block" data-act="sheet-close">Done</button></div>`);
}
function webCreate(kind){
  const w=ui.web||{},pos=w.pos,group=w.group||'Standing';
  const positions=Object.entries(webPositions()).sort(([a],[b])=>Number(webGroup(b)===group)-Number(webGroup(a)===group));
  const menu=(id,empty)=>`<select id="${id}"><option value="">${empty}</option>${positions.filter(([p])=>id==='webTo'||p!=='finish').map(([p,n])=>`<option value="${p}" ${p===pos&&id==='webFrom'?'selected':''}>${escapeHtml(n)}</option>`).join('')}</select>`;
  draft={kind:'web-create',type:kind};
  openSheet(`<h2 class="sheet-title">New ${kind}</h2><div class="web-form">
    <label>Name<input id="webName" maxlength="90" placeholder="${kind==='position'?'Include top or bottom':'Technique name'}"></label>
    ${kind==='position'?`<label>Branch<select id="webGroup">${Object.keys(GROUPS).map(g=>`<option ${g===group?'selected':''}>${g}</option>`).join('')}</select></label>`:
      `<label>Library area<select id="webCategory">${CATEGORIES.map(c=>`<option>${escapeHtml(c)}</option>`).join('')}</select></label>
      <label>From${menu('webFrom','Unplaced')}</label><label>Possible landing${menu('webTo','Group only')}</label>`}
    </div><div class="sheet-actions"><button class="btn" data-act="sheet-close">Cancel</button><button class="btn accent" data-act="web-create">Create</button></div>`);
}
function storeWebItem(){
  const name=$('#webName').value.trim(),b=routeBook();
  if(!name)return $('#webName').focus();
  if(draft.type==='position'){
    if(Object.values(webPositions()).some(n=>n.toLowerCase()===name.toLowerCase()))return toast('Position already exists');
    const id=logId('pos'),group=$('#webGroup').value;
    if(!saveBook({...b,positions:[...(b.positions||[]),{id,group,name}]}))return;
    ui.mapUndo=null;
    return webNavigate({pos:id});
  }
  const id=logId('cm'),from=$('#webFrom').value,to=$('#webTo').value;
  if(to&&!from)return toast('Choose a start position');
  const m={id,name,cat:$('#webCategory').value,...(to?{placement:{from,to}}:{})};
  const book=from&&!to?{...b,attached:[...(b.attached||[]),{pos:from,id}]}:b;
  if(!tryAssessment(()=>commitAssessment({...state,routeBook:book,customMoves:[...state.customMoves,m],moves:{...state.moves,[id]:{state:0,notes:''}}})))return;
  ui.mapUndo=null;
  webNavigate({pos:from||'loose',id});
}
function webActions(){return {
 'web-group':el=>webNavigate({group:el.dataset.group}),
 'web-home':()=>webNavigate(),
 'web-back':()=>webNavigate(ui.webTrail?.pop()||{},true),
 'web-filter':el=>{ui.webFilter=el.dataset.v;if(ui.web?.id&&!visibleInWeb(moveById(ui.web.id)))delete ui.web.id;renderScreen();},
 'web-move':el=>webNavigate({pos:el.dataset.pos,id:el.dataset.id}),
 'web-zoom':el=>$('#screen-skills .web-canvas')?.zoomView(el.dataset.v),
 'web-landings':()=>{
   const {pos,id}=ui.web;
   draft={kind:'landings'};
   openSheet(`<h2 class="sheet-title">Possible landings</h2>${webOptions(pos,id).map(e=>homeRow('map-root',webPositions()[e.to],routeName(e),`data-pos="${e.to}"`)).join('')}<button class="btn block" data-act="sheet-close">Done</button>`);
 },
 'web-expand':()=>{ui.webExpanded=!ui.webExpanded;renderScreen();},
 'web-growth':()=>{
   const w=ui.web||{};
   draft={kind:'growth'};
   openSheet(`<h2 class="sheet-title">Progress · 30 days</h2>${webGrowth(webInventory(w.group,w.pos)).map(({m,e})=>homeRow('cue-move',m.name,ratingDate(e.date)+' · '+STATE_LABELS[e.from]+' → '+STATE_LABELS[e.to],`data-id="${escapeHtml(m.id)}" data-pane="history"`)).join('')}<button class="btn block" data-act="sheet-close">Done</button>`);
 },
 'web-find':()=>{
   draft={kind:'search'};
   openSheet(`<h2 class="sheet-title">Find on web</h2><input id="webQuery" type="search" aria-label="Search web" placeholder="Technique or position">
     <div id="webHits">${webFindHTML('')}</div><div class="sheet-actions"><button class="btn block" data-act="sheet-close">Done</button></div>`);
   $('#webQuery').oninput=e=>$('#webHits').innerHTML=webFindHTML(e.target.value)||'No matches';
   $('#webQuery').focus();
 },
 'web-build':buildWeb,
 'web-new':el=>webCreate(el.dataset.kind),
 'web-create':storeWebItem,
 'web-pin':()=>{
   const b=routeBook(),id=ui.web.id,pins=new Set(b.pins);
   if(pins.has(id))pins.delete(id);else pins.add(id);
   webCommit({...b,pins:[...pins]});
 },
 'web-choose':()=>{
   const w=ui.web||{};
   openSheet(`<h2 class="sheet-title">Choose a position</h2>${Object.entries(webPositions()).filter(([p])=>p!=='finish'&&(!w.group||w.group===webGroup(p))).map(([p,n])=>homeRow('web-attach',n,'',`data-pos="${p}"`)).join('')}<button class="btn block" data-act="sheet-close">Cancel</button>`);
 },
 'web-attach':el=>{
   const p=el.dataset.pos||ui.web.pos;
   draft={kind:'attach',p};
   const list=getAllMoves().sort((a,b)=>Number(webMembership(b,p))-Number(webMembership(a,p))||moveState(b.id)-moveState(a.id));
   openSheet(`<h2 class="sheet-title">${escapeHtml(webPositions()[p])}</h2><p>Compatible moves first. Grouping adds no transition or rating.</p>
     ${list.map(m=>homeRow('web-attach-id',m.name,(webMembership(m,p)?'From here · ':'Group only · ')+STATE_LABELS[moveState(m.id)],`data-id="${escapeHtml(m.id)}"`)).join('')}
     <div class="sheet-actions"><button class="btn block" data-act="sheet-close">Cancel</button></div>`);
 },
 'web-attach-id':el=>{
   const b=routeBook(),pos=draft.p,id=el.dataset.id,attached=b.attached||[];
   if(attached.some(a=>a.pos===pos&&a.id===id))return webNavigate({pos,id});
   webCommit({...b,attached:[...attached,{pos,id}]},{pos,id});
 },
 'web-detach':el=>{
   const b=routeBook(),pos=ui.web.pos;
   webCommit({...b,attached:b.attached.filter((a,i)=>i!==Number(el.dataset.i))},{pos});
 },
 'web-follow':el=>{
   const {pos,id}=ui.web,to=el.dataset.to;
   const first={from:pos,id,to},b=routeBook();
   const choices=webOptions(to).filter(o=>!b.chains?.some(c=>sameEdge(c.first,first)&&sameEdge(c.next,o)));
   draft={kind:'follow',first,choices};
   openSheet(`<h2 class="sheet-title">From ${escapeHtml(webPositions()[to])}</h2><p>Connect after ${escapeHtml(routeName(first))}. Both landings will be saved.</p>
     ${choices.map((e,i)=>homeRow('web-link',routeName(e),STATE_LABELS[moveState(e.id)]+' → '+webPositions()[e.to],`data-i="${i}"`)).join('')||'No further compatible moves.'}
     <div class="sheet-actions"><button class="btn block" data-act="sheet-close">Cancel</button></div>`);
 },
 'web-link':el=>webCommit(linkedBook(routeBook(),draft.first,draft.choices[Number(el.dataset.i)])),
 'web-unlink':el=>{const b=routeBook();webCommit({...b,chains:b.chains.filter((c,i)=>i!==Number(el.dataset.i))});},
 'web-hide':el=>{const b=routeBook();webCommit({...b,hidden:[...(b.hidden||[]),{from:ui.web.pos,id:ui.web.id,to:el.dataset.to}]});},
 'web-unhide':()=>{const b=routeBook();webCommit({...b,hidden:b.hidden.filter(e=>e.from!==ui.web.pos||ui.web.id&&ui.web.id!==e.id)});}
};}

function mountCurrentWeb(){
  const view=$('#screen-skills .web-canvas');
  if(view)mountWeb(view);
}
function mountWeb(view){
  const world=view.firstElementChild,points=new Map();
  let x,y,scale,travel=0;
  function paint(){
    const dx=view.clientWidth-world.offsetWidth*scale,dy=view.clientHeight-world.offsetHeight*scale;
    x=dx>=0?dx/2:Math.max(dx,Math.min(0,x));
    y=dy>=0?dy/2:Math.max(dy,Math.min(0,y));
    world.style.transform=`translate(${x}px,${y}px) scale(${scale})`;
  }
  function zoom(k,cx=view.clientWidth/2,cy=view.clientHeight/2){
    const factor=Math.max(.18,Math.min(2.6,k))/scale;
    x=cx+(x-cx)*factor;y=cy+(y-cy)*factor;scale*=factor;paint();
  }
  view.zoomView=mode=>{
    const base=Math.min(1,view.clientWidth/world.offsetWidth);
    if(mode==='up'||mode==='down'){y+=(mode==='up'?1:-1)*view.clientHeight*.67;paint();}
    else if(mode==='in'||mode==='out')zoom(scale*(mode==='in'?1.22:1/1.22));
    else {scale=mode==='fit'?Math.min(base,view.clientHeight/world.offsetHeight):base;x=0;y=0;paint();}
  };
  view.zoomView('reset');
  view.onpointerdown=e=>{if(!points.size)travel=0;points.set(e.pointerId,[e.clientX,e.clientY]);};
  view.onpointermove=e=>{
    if(!points.has(e.pointerId))return;
    const [px,py]=points.get(e.pointerId),dx=e.clientX-px,dy=e.clientY-py;
    travel+=Math.hypot(dx,dy);
    if(travel<5)return;
    view.setPointerCapture(e.pointerId);
    if(points.size===2){
      const [ax,ay]=[...points.entries()].find(([id])=>id!==e.pointerId)[1];
      const rect=view.getBoundingClientRect();
      zoom(scale*Math.hypot(ax-e.clientX,ay-e.clientY)/Math.max(1,Math.hypot(ax-px,ay-py)),(ax+px)/2-rect.left,(ay+py)/2-rect.top);
    }else{x+=dx;y+=dy;paint();}
    points.set(e.pointerId,[e.clientX,e.clientY]);
  };
  view.onpointerup=view.onpointercancel=e=>points.delete(e.pointerId);
  view.addEventListener('click',e=>{if(travel>=5&&e.detail)e.stopPropagation();},true);
  view.onkeydown=e=>{
    const delta={ArrowLeft:[55,0],ArrowRight:[-55,0],ArrowUp:[0,55],ArrowDown:[0,-55]}[e.key];
    if(delta){e.preventDefault();x+=delta[0];y+=delta[1];paint();}
  };
  view.onfocusin=e=>{
    if(!e.target.matches('button:focus-visible'))return;
    const r=e.target.getBoundingClientRect(),v=view.getBoundingClientRect();
    x+=Math.max(v.left-r.left,0)-Math.max(r.right-v.right,0);
    y+=Math.max(v.top-r.top,0)-Math.max(r.bottom-v.bottom,0);
    paint();
  };
}
