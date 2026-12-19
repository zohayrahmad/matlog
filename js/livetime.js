// spars is the only round total. Extra groups subdivide it. A null
// roundTiming explicitly clears a length without destroying a legacy field.
function roundTiming(s){
  if(Object.hasOwn(s,'roundTiming'))return s.roundTiming;
  return Number.isFinite(s.sparMins)&&s.sparMins>0?{seconds:Math.round(s.sparMins*60),extra:[]}:null;
}
function timingRows(s){
  const t=roundTiming(s);
  if(!s.spars||!t)return [];
  const count=s.spars-t.extra.reduce((n,g)=>n+g.count,0);
  return [{count,seconds:t.seconds},...t.extra];
}
function liveSeconds(s){
  if(s.spars===0)return 0;
  const rows=timingRows(s);
  if(!rows.length||rows.some(g=>g.count<=0||!g.seconds))return null;
  const total=rows.reduce((n,g)=>n+g.count*g.seconds,0);
  return !Number.isSafeInteger(total)||s.minutes!=null&&total>s.minutes*60?null:total;
}
function validateTiming(s){
  const t=s.roundTiming;
  if(t==null)return;
  check(isRecord(t)&&Array.isArray(t.extra)&&Number.isSafeInteger(s.spars)&&s.spars>0,'round length');
  const valid=n=>Number.isSafeInteger(n)&&n>0;
  check(valid(t.seconds)&&t.extra.every(g=>g&&valid(g.count)&&valid(g.seconds)),'round groups');
  check(timingRows(s)[0].count>=1,'mixed round count');
  check(liveSeconds(s)!=null,'live time over session duration');
}
function liveSummary(logs){
  let seconds=0,known=0,full=0,rounds=0;
  for(const s of logs){
    const n=liveSeconds(s);
    if(n==null)continue;
    known++;seconds+=n;rounds+=s.spars;
    if(!s.roundsPartial)full++;
  }
  return {seconds,known,full,rounds,count:logs.length};
}
function liveDuration(n){
  if(n==null)return 'Unknown';
  return [n>=3600&&Math.floor(n/3600)+'h',(n%3600>=60||!n)&&Math.floor(n%3600/60)+'m',n%60&&n%60+'s'].filter(Boolean).join(' ');
}
function timingText(s){
  const n=liveSeconds(s);
  if(!s.spars)return '';
  if(n==null)return 'Live time unknown';
  return timingRows(s).map(g=>g.count+' × '+liveDuration(g.seconds)).join(' + ')+' = '+liveDuration(n)+(s.roundsPartial?'+':'')+' live'+(!Object.hasOwn(s,'roundTiming')?' · historical length':'');
}
function usualLength(){
  return usualValue(state.sessions.filter(s=>disciplineOf(s)==='nogi'&&s.roundTiming&&s.spars>0&&!s.roundTiming.extra.length)
    .slice(0,5).map(s=>s.roundTiming.seconds));
}
function initTiming(d,original){
  d.roundTiming=original?JSON.parse(JSON.stringify(roundTiming(original))):null;
  d.lengthLegacy=!!(original&&!Object.hasOwn(original,'roundTiming')&&d.roundTiming);
}
function applyTiming(d,s){
  if(d.roundTiming&&d.spars==null)throw new BackupError('Enter the round count or clear the lengths before saving.');
  if(d.lengthLegacy&&!d.timingChanged){
    if(d.spars&&liveSeconds(s)==null)throw new BackupError('Check the historical length, count or class duration.');
    return;
  }
  s.roundTiming=d.spars?d.roundTiming:null;
  if(d.spars&&s.roundTiming){
    if(!s.roundTiming.seconds||s.roundTiming.extra.some(g=>!g.seconds||!g.count))throw new BackupError('Complete every length and count, or clear the lengths.');
    if(timingRows(s)[0].count<1)throw new BackupError('Keep at least one round at the first length or remove an extra group.');
    if(liveSeconds(s)==null)throw new BackupError('Live time exceeds class time. Correct the lengths, count or duration.');
  }
  validateTiming(s);
}
function lengthHTML(){
  const d=draft,t=roundTiming(d);
  if(!d.spars)return t?'<div class="length-box">Enter rounds to keep lengths. <button class="text-action" data-act="length" data-mode="clear">Clear lengths</button></div>':'';
  const usual=usualLength(),lengths=[...new Set([180,240,300,360,usual].filter(Boolean))];
  const rows=timingRows(d);
  const times=(i,sec)=>`<div class="clock-input"><label>Min<input data-time="min" data-row="${i}" type="number" inputmode="numeric" min="0" value="${Math.floor(sec/60)}"></label>
    <label>Sec<input data-time="sec" data-row="${i}" type="number" inputmode="numeric" min="0" max="59" value="${sec%60}"></label></div>`;
  return `<div class="length-box">
    <div class="log-label">Round length <span>${d.lengthLegacy?'Historical · calculated':usual?'Usual '+liveDuration(usual):'Optional'}</span></div>
    <div class="length-options">${lengths.map(n=>`<button class="log-option" data-act="length" data-n="${n}" aria-pressed="${t?.seconds===n}">${liveDuration(n)}</button>`).join('')}
      <button class="log-option" data-act="length" data-mode="custom" aria-pressed="${!!d.customLength}">Other</button></div>
    ${d.customLength?times(0,t?.seconds||0):''}
    ${(t?.extra||[]).map((g,i)=>`<div class="mixed-time"><label>Rounds<input type="number" min="1" inputmode="numeric" data-time="count" data-row="${i+1}" value="${g.count}"></label>
       × ${times(i+1,g.seconds)}<button class="icon-btn" data-act="length" data-mode="remove" data-i="${i}" aria-label="Remove group">×</button></div>`).join('')}
    <div id="liveCalc" role="status">${timingFeedback(d)}</div>
    ${t?`<div class="length-actions"><button class="text-action" data-act="length" data-mode="add">＋ Add another length</button>
      ${rows[0]?.count>1?'<button class="text-action" data-act="length" data-mode="split">Split one</button>':''}
      <button class="text-action" data-act="length" data-mode="clear">Clear</button></div>`:''}</div>`;
}
function timingFeedback(d){
  const t=roundTiming(d);
  if(!t||!d.spars)return '';
  if(t.extra.some(g=>!Number.isSafeInteger(g.count)||g.count<=0))return 'Enter a round count or remove the group.';
  if(d.timeInvalid)return 'Use whole minutes and 0–59 seconds.';
  if(timingRows(d)[0]?.count<1)return 'Correct the total or remove a group.';
  if(liveSeconds(d)==null)return 'Check lengths and class duration.';
  return timingText(d)+' · calculated';
}
function lengthAction(el){
  const d=draft,t=d.roundTiming;
  const {mode,n,i}=el.dataset;
  if(mode==='custom'){
    d.customLength=!d.customLength;
    if(!t)d.roundTiming={seconds:0,extra:[]};
    else if(!d.customLength&&!t.seconds&&!t.extra.length)d.roundTiming=null;
    return updateLog();
  }else if(mode==='clear'||(n&&t?.seconds===Number(n)&&!t.extra.length)){
    d.roundTiming=null;d.customLength=false;
  }else if(mode==='add'||mode==='split'){
    if(mode==='add')d.spars++;
    t.extra.push({count:1,seconds:t.seconds});
  }else if(mode==='remove'){
    d.spars-=t.extra[i].count;t.extra.splice(Number(i),1);
  }else if(n){d.roundTiming={seconds:Number(n),extra:t?.extra||[]};d.customLength=false;}
  d.timingChanged=true;d.lengthLegacy=false;d.timeInvalid=false;
  updateLog();
}
function lengthInput(el){
  const d=draft,i=Number(el.dataset.row);
  const group=i?d.roundTiming.extra[i-1]:d.roundTiming;
  const get=k=>Number($(`[data-time="${k}"][data-row="${i}"]`).value);
  if(el.dataset.time==='count'){
    const count=get('count');
    if(!Number.isSafeInteger(count)||count<0){
      el.value=group.count;
      $('#liveCalc').textContent='Use a whole number of rounds.';
      return;
    }
    d.spars+=count-group.count;group.count=count;
    const row=$('[data-quantity="spars"]');
    row.outerHTML=numberRow('spars','Live rounds',[0,3,4,5,6],null);
    $('#rolling').innerHTML=rollingHTML();
  }else{
    const min=get('min'),sec=get('sec');
    group.seconds=Number.isInteger(min)&&Number.isInteger(sec)&&min>=0&&sec>=0&&sec<60?min*60+sec:0;
  }
  d.timeInvalid=d.roundTiming.extra.some(g=>!Number.isSafeInteger(g.count)||g.count<=0||g.seconds<=0)||!d.roundTiming.seconds;
  d.timingChanged=true;d.lengthLegacy=false;
  $('#liveCalc').textContent=timingFeedback(d);
  rememberLog();
}
