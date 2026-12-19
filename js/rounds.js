/* The original aggregate grid is the sole source for recorded outcomes. */
const TIERS = {newer:'Newer',peer:'Same level',higher:'Higher'};
const OUTCOMES = {loss:'Lost',even:'Even',win:'Controlled'};
function roundCell(grid,t,k) {
  const value=grid?.[t]?.[k];
  const n=typeof value==='string' && /^\d+$/.test(value)?Number(value):value;
  return Number.isSafeInteger(n) && n > 0 ? n : 0;
}
function recorded(grid, tiers = Object.keys(TIERS)) {
  return tiers.reduce((n,t) => n + Object.keys(OUTCOMES).reduce((v,k) => v+roundCell(grid,t,k),0),0);
}
function gridSummary(d) {
  const n = recorded(d.rolls);
  return d.spars == null || d.roundsPartial ? n+' recorded' : `${n} of ${d.spars} rounds recorded`;
}
function gridConflict(d) {
  return d.spars != null && !d.roundsPartial && recorded(d.rolls) > d.spars;
}
function changeGrid(d, action, tier, key) {
  const history = d.gridUndo ||= [];
  if (action === 'undo') {
    if (history.length) d.rolls = history.pop();
    return;
  }
  const grid = {...d.rolls};
  if (action === 'clear') {
    for (const t of Object.keys(TIERS)) if (grid[t]) {
      grid[t] = {...grid[t]};
      for (const k of Object.keys(OUTCOMES)) delete grid[t][k];
      if (!Object.keys(grid[t]).length) delete grid[t];
    }
  } else {
    if (!Object.hasOwn(TIERS,tier) || !Object.hasOwn(OUTCOMES,key)) return;
    const n = roundCell(grid,tier,key)+(action==='minus' ? -1 : 1);
    if (n < 0) return;
    grid[tier] = {...grid[tier]};
    if (n) grid[tier][key]=n;
    else delete grid[tier][key];
    if (!Object.keys(grid[tier]).length) delete grid[tier];
  }
  history.push(d.rolls || {});
  if (history.length > 50) history.shift();
  d.rolls = grid;
}
function matrixHTML() {
  const d=draft;
  return `<div class="matrix"><div class="grid-total" role="status">${gridSummary(d)}</div>
    <div class="round-grid">
      <span>Partner</span><span>Lost</span><span>Even</span><span>Won / controlled</span>
      ${Object.entries(TIERS).map(([t,name])=>`<b>${name}</b>${Object.keys(OUTCOMES).map(k=>{
        const n=roundCell(d.rolls,t,k);
        return `<button class="result-${k}" aria-label="${name}, ${OUTCOMES[k]}, ${n}, ${d.minus?'subtract':'add'} one"
          data-act="matrix" data-key="${t}" data-val="${k}" data-set="${!!n}" ${d.minus&&!n?'disabled':''}>${n}<small>${d.minus?'−':'+'}</small></button>`;
      }).join('')}`).join('')}
    </div>
    <div class="grid-options">
      <button class="text-action" data-act="matrix" data-mode="undo" ${d.gridUndo?.length?'':'disabled'}>↶ Undo</button>
      <button class="chip" data-act="matrix" data-mode="minus" aria-pressed="${!!d.minus}">− Subtract</button>
      <button class="text-action" data-act="matrix" data-mode="clear" ${recorded(d.rolls)?'':'disabled'}>Clear</button>
    </div>
    ${gridConflict(d)?`<button class="btn block" data-act="matrix" data-mode="total">Update total to ${recorded(d.rolls)} rounds</button>`:''}
    <p class="log-help">Tap a count for each round you remember. Won or controlled is your judgement. Partner groups here already count towards the mix.</p></div>`;
}
function editMatrix(el) {
  const mode=el.dataset.mode;
  if (mode==='minus') draft.minus=!draft.minus;
  else if (mode==='total') draft.spars=recorded(draft.rolls);
  else changeGrid(draft,mode || (draft.minus?'minus':'plus'),el.dataset.key,el.dataset.val);
  updateLog();
}
function roundReport(logs) {
  const units=(n,unit)=>n+' '+unit+(n===1?'':'s');
  const rows=logs.filter(s=>disciplineOf(s)==='nogi' && recorded(s.rolls));
  if (!rows.length) return '';
  return `<section class="round-report"><h3>Recorded rounds</h3><p class="caption">${units(rows.length,'session')} · ${units(rows.reduce((n,s)=>n+recorded(s.rolls),0),'round')} · ${evidenceDates(rows)}</p>
    ${Object.entries(TIERS).map(([tier,name])=>{
      const sample=rows.filter(s=>recorded(s.rolls,[tier]));
      const n=sample.reduce((sum,s)=>sum+recorded(s.rolls,[tier]),0);
      const counts=Object.keys(OUTCOMES).map(k=>[k,sample.reduce((sum,s)=>sum+roundCell(s.rolls,tier,k),0)]);
      return `<div class="tier"><b>${name}</b><small>${units(n,'round')} · ${units(sample.length,'session')}</small></div>
        ${n?`<div class="result-track">${counts.map(([k,v])=>`<i class="result-${k}" style="flex:${v}"></i>`).join('')}</div>
        <div class="tier">${counts.map(([k,v])=>`<span>${OUTCOMES[k]} ${v}</span>`).join('')}</div>`:''}`;
    }).join('')}<details class="ledger"><summary>Source sessions</summary>
      ${rows.map(s=>homeRow('log-edit',ratingDate(s.date),gridSummary(s),`data-id="${escapeHtml(s.id)}"`)).join('')}</details>
      <p class="caption">Your judgement of recorded rounds only. Missing rounds stay unknown.</p></section>`;
}
