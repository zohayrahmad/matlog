// The web is a projection. Membership is never evidence for a transition.
function webPositions(data=state){
  return {...POSITIONS,...Object.fromEntries((data.routeBook?.positions||[]).map(p=>[p.id,p.name]))};
}
function webGroup(pos,data=state){
  return positionGroup(pos) || data.routeBook?.positions?.find(p=>p.id===pos)?.group;
}
function webBranch(group){
  return [...GROUPS[group],...(routeBook().positions||[]).filter(p=>p.group===group).map(p=>p.id)];
}
function validateWeb(d,b){
  const ids=new Set([...CURRICULUM,...(d.customMoves||[])].map(m=>m.id));
  for(const key of ['positions','chains','pins','attached','hidden']) if(key in b) check(Array.isArray(b[key]),'web '+key);
  const seen=new Set();
  for(const p of b.positions||[]){
    check(isRecord(p)&&typeof p.id==='string'&&typeof p.group==='string'&&/^pos_[\w-]+$/.test(p.id)&&!seen.has(p.id)&&typeof p.name==='string'&&p.name.trim()&&Object.hasOwn(GROUPS,p.group),'custom position');
    seen.add(p.id);
  }
  const positions=webPositions(d);
  for(const id of b.pins||[])check(ids.has(id),'web favourite');
  for(const a of b.attached||[])check(a&&typeof a.pos==='string'&&ids.has(a.id)&&Object.hasOwn(positions,a.pos)&&a.pos!=='finish','attachment');
  for(const e of b.hidden||[])check(compatibleEdge(e,d),'hidden landing');
  for(const pair of b.chains||[])check(pair && compatibleEdge(pair.first,d) && compatibleEdge(pair.next,d)
    && pair.first.to===pair.next.from && [pair.first,pair.next].every(e=>b.edges.some(x=>sameEdge(x,e))),'follow-up');
}
function cleanWeb(b,removed){
  const edges=b.edges.filter(e=>e.id!==removed);
  return {...b,edges,chains:(b.chains||[]).filter(pair=>[pair.first,pair.next].every(e=>edges.some(x=>sameEdge(x,e)))),
    attached:(b.attached||[]).filter(a=>a.id!==removed),pins:(b.pins||[]).filter(id=>id!==removed),
    hidden:(b.hidden||[]).filter(e=>e.id!==removed&&!edges.some(x=>sameEdge(x,e)))};
}
function linkedBook(b,first,next){
  if(first.to!==next.from || !compatibleEdge(first)||!compatibleEdge(next))throw new BackupError('Choose a compatible landing.');
  const edges=b.edges.slice();
  for(const e of [first,next])if(!edges.some(x=>sameEdge(x,e)))edges.push(e);
  const chains=(b.chains||[]).slice();
  if(!chains.some(c=>sameEdge(c.first,first)&&sameEdge(c.next,next)))chains.push({first,next});
  return cleanWeb({...b,edges,chains});
}
function webSources(m){
  const native=TECH.get(m.id)?.from || (m.placement?[m.placement.from]:[]);
  const extras=(routeBook().attached||[]).filter(a=>a.id===m.id).map(a=>a.pos);
  return [...new Set([...native,...extras])];
}
function webMembership(m,pos){
  const sources=webSources(m);
  return pos==='loose'?!sources.length:sources.includes(pos);
}
function pinnedMove(id,b=routeBook()){
  return b.pins?.includes(id)||b.edges.some(e=>e.id===id&&e.star);
}
function visibleInWeb(m,filter=ui.webFilter||'mine'){
  const s=moveState(m.id),b=routeBook();
  if(filter==='live')return s>=3;
  if(filter==='explore'||s)return true;
  return !!(pinnedMove(m.id,b)||b.edges.some(e=>e.id===m.id)||b.attached?.some(a=>a.id===m.id)||m.placement);
}
function webInventory(group,pos){
  const branch=group&&webBranch(group);
  return getAllMoves().filter(m=>pos?webMembership(m,pos):!branch||webSources(m).some(p=>branch.includes(p)));
}
function webStats(moves){
  const levels=[...new Set(moves.map(m=>m.id))].map(moveState);
  return {rated:levels.filter(Boolean).length,live:levels.filter(n=>n>=3).length,reliable:levels.filter(n=>n===4).length};
}
function realChanges(from,to){
  const events=[];
  for(const m of getAllMoves()){
    const h=ratingHistory(m.id);
    h.forEach((e,i)=>{
      if(e.date<from||e.date>to||e.kind!=='progress'||h[i+1]?.kind==='correction')return;
      events.push({m,e});
    });
  }
  return events.sort((a,b)=>b.e.date.localeCompare(a.e.date));
}
function webGrowth(moves,today=todayISO()){
  const ids=new Set(moves.map(m=>m.id));
  return realChanges(addDays(today,-29),today).filter(({m,e})=>ids.has(m.id)&&moveState(m.id)>=e.to);
}
function webOptions(pos,id){
  const b=routeBook();
  const options=edgesFrom(pos).filter(e=>(!id||id===e.id)&&!b.hidden?.some(x=>sameEdge(x,e)));
  const score=e=>b.chains?.some(c=>sameEdge(c.first,e))?200:b.edges.some(x=>sameEdge(x,e))?100:STARTERS.some(x=>sameEdge(x,e))?10:0;
  return options.sort((a,b)=>score(b)-score(a));
}
function webIncoming(pos,nextId){
  const b=routeBook();
  const sources=Object.keys(webPositions()).flatMap(p=>edgesFrom(p)).filter(e=>e.to===pos && e.from!==pos &&
    !b.hidden?.some(x=>sameEdge(x,e)));
  const score=e=>(b.chains?.some(c=>sameEdge(c.first,e)&&c.next.id===nextId)?200:0)+(b.edges.some(x=>sameEdge(x,e))?100:0)+(STARTERS.some(x=>sameEdge(x,e))?10:0)+moveState(e.id);
  return sources.sort((a,b)=>score(b)-score(a)).filter((e,i,a)=>a.findIndex(x=>x.id===e.id)===i);
}
function webEntries(pos,id){
  return webIncoming(pos,id).filter(e=>e.id!==id&&visibleInWeb(moveById(e.id)));
}
function webNext(edge){
  const linked=o=>routeBook().chains?.some(c=>sameEdge(c.first,edge)&&sameEdge(c.next,o));
  const options=webOptions(edge.to).filter(o=>o.id!==edge.id&&visibleInWeb(moveById(o.id)))
    .sort((a,b)=>Number(!!linked(b))-Number(!!linked(a)));
  return options.filter((o,i)=>options.findIndex(n=>n.id===o.id)===i);
}
function webPaths(){
  const b=routeBook();
  return [...(b.chains||[]).map(c=>[c.first,c.next]),...b.edges.map(e=>[e])];
}
function pathTitle(path){
  return [webPositions()[path[0].from],...path.flatMap(e=>[routeName(e),webPositions()[e.to]])].join(' → ');
}
function savedPath(c){
  return Array.isArray(c?.webPath)&&webPaths().find(path=>path.length===c.webPath.length&&path.every((e,i)=>c.webPath[i]&&sameEdge(e,c.webPath[i])));
}
