'use strict';
/* TORK workout app. Data: LIB, ROUT, MUS, BODY (js/data.js); EX, REV, MN, TX (js/i18n.js).
   Every button carries data-act (handled by ACT) and every field data-in (handled by IN). */
{
/* ---------- helpers ---------- */
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ls={get(k,d){try{const v=localStorage.getItem(k);return v?JSON.parse(v):d}catch{return d}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch{}}};
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const DAY=864e5,RESTS=[30,45,60,90,120,150,180,240,300],PLATES=[25,20,15,10,5,2.5,1.25];
const first=(...a)=>a.find(x=>x!==undefined&&x!==null&&x!=='')??'';

let lang=LANGS.some(l=>l.k===ls.get('gym.lang','he'))?ls.get('gym.lang','he'):'he',T=TX[lang];
const L1=()=>LANGS.find(l=>l.k===lang);
const loc=()=>L1().loc;
const nm=n=>lang==='he'?n:lang==='ru'?(EXR[n]||EX[n]||n):(EX[n]||n);
const mn=k=>MN[k][{he:0,en:1,ru:2}[lang]]||MN[k][1];
const tipOf=n=>lang==='ru'?TIPR[n]||'':TIP[n]?.[lang==='en'?1:0]||'';
const num=(n,d=1)=>(+n||0).toLocaleString(loc(),{maximumFractionDigits:d});
const fmtD=t=>new Date(t).toLocaleDateString(loc(),{weekday:'long',day:'numeric',month:'long'});
const fmtS=t=>new Date(t).toLocaleDateString(loc(),{day:'numeric',month:'numeric'});
const fmtM=t=>new Date(t).toLocaleDateString(loc(),{month:'long',year:'numeric'});
const fmtDur=ms=>{const m=Math.max(0,Math.round(ms/6e4));return m<60?`${m} ${T.min}`:`${Math.floor(m/60)}:${String(m%60).padStart(2,'0')} ${T.hr}`};
const clock=ms=>{const s=Math.max(0,Math.floor(ms/1e3)),h=Math.floor(s/3600),m=Math.floor(s/60)%60,x=String(s%60).padStart(2,'0');return h?`${h}:${String(m).padStart(2,'0')}:${x}`:`${m}:${x}`};
const e1rm=(w,r)=>w>0&&r>0?Math.round(r===1?w:w*(1+r/30)):0;
const sx=s=>`<bdi dir="ltr">${esc(first(s.w,'0'))}×${esc(s.r)}</bdi>`;
const doneSets=e=>e.sets.filter(s=>s.done);
const vol=w=>w.ex.reduce((a,e)=>a+doneSets(e).reduce((b,s)=>b+(+s.w||0)*(+s.r||0),0),0);
const nSets=w=>w.ex.reduce((a,e)=>a+doneSets(e).length,0);
const weekStart=t=>{const d=new Date(t);d.setHours(0,0,0,0);d.setDate(d.getDate()-d.getDay());return d.getTime()};
const dayKey=t=>{const d=new Date(t);return d.getFullYear()+'-'+d.getMonth()+'-'+d.getDate()};
const kpi=(v,l)=>`<div><b>${v}</b><span>${l}</span></div>`;

/* ---------- state ---------- */
const DEF={rest:90,bar:20,restBy:{},plan:JSON.parse(JSON.stringify(PLAN0)),prog:true,range:[8,12],remT:'18:00',vid:{}};
const RANGES=[[6,10],[8,12],[12,15]];
const inClaude=!!window.claude?.use;
const st=Object.assign({},DEF,ls.get('gym.settings',{}));
const saveSt=()=>ls.set('gym.settings',st);
const restFor=n=>st.restBy[n]||st.rest;

const byStart=l=>l.sort((a,b)=>b.start-a.start);
const byMade=l=>l.sort((a,b)=>(b.created||0)-(a.created||0));
const byT=l=>l.sort((a,b)=>b.t-a.t);
const merge=(sort,...lists)=>{const m=new Map();lists.flat().forEach(x=>x&&x.id&&m.set(x.id,x));return sort([...m.values()])};

let hist=byStart(ls.get('gym.hist',[])),routines=byMade(ls.get('gym.routines',[])),bw=byT(ls.get('gym.bw',[]));
let libG='',planDay=new Date().getDay();
let cur=ls.get('gym.cur',null),tab='now',progEx='',hq='',status='';
let prevMap={},bests={},chartPts=[];
const saveCur=()=>ls.set('gym.cur',cur);

/* ---------- storage: the account's db when it allows, else this device ---------- */
let wcol=null,rcol=null,bcol=null,unsubs=[],cloudOff=false;
const persistLocal=()=>{ls.set('gym.hist',hist);ls.set('gym.routines',routines);ls.set('gym.bw',bw)};
function goLocal(){
  if(cloudOff)return;cloudOff=true;wcol=rcol=bcol=null;
  unsubs.forEach(f=>{try{f()}catch{}});unsubs=[];
  hist=merge(byStart,ls.get('gym.hist',[]),hist);routines=merge(byMade,ls.get('gym.routines',[]),routines);bw=merge(byT,ls.get('gym.bw',[]),bw);
  persistLocal();status=`<p class="sub">${T.saveFail}</p>`;render();
}
const colOf=k=>k==='w'?wcol:k==='b'?bcol:rcol;
async function put(kind,o){
  if(kind==='w')hist=merge(byStart,hist,[o]);else if(kind==='b')bw=merge(byT,bw,[o]);else routines=merge(byMade,routines,[o]);
  const c=colOf(kind);
  if(c){try{await c.doc(o.id).set(o)}catch{goLocal()}}else persistLocal();
}
async function del(kind,id){
  if(kind==='w')hist=hist.filter(x=>x.id!==id);else if(kind==='b')bw=bw.filter(x=>x.id!==id);else routines=routines.filter(x=>x.id!==id);
  const c=colOf(kind);
  if(c){try{await c.doc(id).delete()}catch{goLocal()}}else persistLocal();
}
async function connect(){try{
  const [d,u]=await Promise.all([window.claude?.use?.('db'),window.claude?.use?.('user')]);
  if(!d||!u)return;const id=await u.id();if(!id||cloudOff)return;
  wcol=d.collection('data/users/'+id);rcol=d.collection('data/users/'+id+'/lists/routines');bcol=d.collection('data/users/'+id+'/lists/bw');
  const sync=(col,key,ok,apply)=>{let local=ls.get(key,[]),moving=false;
    const un=col.onSnapshot(snap=>{if(cloudOff)return;
      const remote=snap.docs.map(x=>x.data()).filter(ok);
      if(!snap.metadata?.fromCache&&local.length&&!moving){moving=true;const ids=new Set(remote.map(r=>r.id));
        Promise.all(local.filter(x=>!ids.has(x.id)).map(x=>col.doc(x.id).set(x))).then(()=>{ls.set(key,[]);local=[]}).catch(goLocal)}
      apply(remote,local);status='';
      if(!document.activeElement?.closest?.('#view input,#view textarea'))render()},goLocal);
    if(typeof un==='function')unsubs.push(un)};
  sync(wcol,'gym.hist',x=>x&&x.id&&x.start&&Array.isArray(x.ex),(r,l)=>{hist=merge(byStart,r,l)});
  sync(rcol,'gym.routines',x=>x&&x.id&&Array.isArray(x.ex),(r,l)=>{routines=merge(byMade,r,l)});
  sync(bcol,'gym.bw',x=>x&&x.id&&+x.t&&+x.kg>0,(r,l)=>{bw=merge(byT,r,l)});
}catch{}}

/* ---------- derived data ---------- */
function derive(){
  prevMap={};bests={};
  for(const w of hist)for(const e of w.ex){
    const d=doneSets(e).filter(s=>+s.r>0);if(!d.length)continue;
    if(!prevMap[e.name])prevMap[e.name]=d;
    const b=bests[e.name]||(bests[e.name]={w:0,rm:0});
    for(const s of d){b.w=Math.max(b.w,+s.w||0);b.rm=Math.max(b.rm,e1rm(+s.w||0,+s.r))}
  }
}
/* Double progression: work in a rep range at one weight; once every top set reaches the top of the range, add weight and start again at the bottom. */
const LEGS=new Set([...LIB['רגליים'],'דדליפט']);
function suggest(n){
  const p=prevMap[n];if(!st.prog||!p)return null;const[lo,hi]=st.range;
  const W=Math.max(...p.map(s=>+s.w||0)),reps=p.filter(s=>(+s.w||0)===W).map(s=>+s.r);
  if(W<=0)return{w:'',r:String(Math.max(...reps)+1),k:'bw'};
  if(reps.every(r=>r>=hi))return{w:String(W+(LEGS.has(n)?5:2.5)),r:String(lo),k:'up'};
  return{w:String(W),r:String(Math.max(lo,Math.min(hi,Math.min(...reps)+1))),k:'reps'};
}
const ph=(e,j)=>{const g=suggest(e.name);if(g)return{w:first(g.w,prevMap[e.name]?.[j]?.w),r:g.r};const p=prevMap[e.name];return{w:first(p?.[j]?.w,e.sets[j-1]?.w,p?.at(-1)?.w),r:first(p?.[j]?.r,e.sets[j-1]?.r,p?.at(-1)?.r)}};
function muscleLoad(ws){const m={};for(const w of ws)for(const e of w.ex){const mm=MUS[e.name];if(!mm)continue;const n=doneSets(e).length;
  mm[0].forEach(k=>m[k]=(m[k]||0)+n);mm[1].forEach(k=>m[k]=(m[k]||0)+n/2)}return m}
const loadOf=names=>{const m={};names.forEach(n=>{const mm=MUS[n];if(mm){mm[0].forEach(k=>m[k]=(m[k]||0)+1);mm[1].forEach(k=>m[k]=(m[k]||0)+.5)}});return m};
function streak(){const has=new Set(hist.map(h=>weekStart(h.start)));let w=weekStart(Date.now());if(!has.has(w))w=weekStart(w-1);let n=0;while(has.has(w)){n++;w=weekStart(w-1)}return n}
function series(name){return hist.slice().reverse().map(w=>{const e=w.ex.find(x=>x.name===name);if(!e)return null;const d=doneSets(e).filter(s=>+s.r>0);if(!d.length)return null;
  const top=d.reduce((a,s)=>(+s.w||0)>(+a.w||0)?s:a,d[0]);
  return{t:w.start,w:+top.w||0,r:+top.r,rm:Math.max(...d.map(s=>e1rm(+s.w||0,+s.r))),vol:d.reduce((a,s)=>a+(+s.w||0)*(+s.r),0)}}).filter(Boolean)}

/* ---------- body figures ---------- */
const poly=(list,dx,c)=>`<g transform="translate(${dx} 0)">${list.map(([k,p])=>`<polygon points="${p}" fill="${c(k)}"/>`).join('')}</g>`;
const figSVG=(c,label,cls)=>`<svg class="fig ${cls}" viewBox="0 0 200 200" role="img" aria-label="${esc(label)}">${poly(BODY.f,0,c)}${poly(BODY.b,100,c)}</svg>`;
function exFig(n,cls){const m=MUS[n];if(!m)return`<span class="fig nofig ${cls}"></span>`;const[p,s]=m;
  return figSVG(k=>{if(k==='h'||k==='x')return'var(--sil)';const q=k==='ob'?'ab':k;return p.includes(q)?'var(--hi)':s.includes(q)?'var(--hi2)':'var(--mus)'},p.map(mn).join(', '),cls)}
function heatFig(load,cls){const max=Math.max(1,...Object.values(load));
  const lab=Object.keys(load).filter(k=>load[k]>0).sort((a,b)=>load[b]-load[a]).map(mn).join(', ')||T.none;
  return figSVG(k=>{if(k==='h'||k==='x')return'var(--sil)';const v=load[k==='ob'?'ab':k]||0;return v?`color-mix(in srgb,var(--hi) ${Math.round(30+70*v/max)}%,var(--mus))`:'var(--mus)'},lab,cls)}
const musTxt=n=>{const m=MUS[n];return m?`<span class="mus"><i>${esc(m[0].map(mn).join(' · '))}</i>${m[1].length?' · '+esc(m[1].map(mn).join(' · ')):''}</span>`:''};

/* ---------- views ---------- */
function viewStart(){
  const now=Date.now(),wk=hist.filter(w=>w.start>=weekStart(now)).length,last7=hist.filter(w=>w.start>now-7*DAY),last=hist[0];
  const card=(title,exs,attrs,extra)=>`<div class="rt">${heatFig(loadOf(exs),'rf')}<button class="rtb" ${attrs}><b>${esc(title)}</b><span>${exs.map(x=>esc(nm(x))).join(' · ')}</span></button>${extra}</div>`;
  return `<section class="hero"><div>${heatFig(muscleLoad(last7),'big')}<p class="cap">${T.weekMap}</p></div>
  <div class="hside"><p class="eyebrow">${esc(fmtD(now))}</p><h2>${T.today}</h2>
   ${ringCard(wk,streak(),num(last7.reduce((a,w)=>a+vol(w),0),0))}
   ${last?`<button class="wide" data-act="repeat" data-id="${esc(last.id)}"><b>${T.repeat}: ${esc(nm(last.name))}</b><span>${esc(fmtD(last.start))} · ${last.ex.map(e=>esc(nm(e.name))).join(' · ')}</span></button>`:`<p class="sub">${T.firstTime}</p>`}
   ${todayCard()}
   <button class="${(st.plan[new Date().getDay()]||[]).length?'ghost':'pri'}" data-act="blank">${T.blank}</button></div></section>
  <h3>${T.myRoutines}</h3>
  ${routines.length?`<div class="routines">${routines.map(r=>card(nm(r.name),r.ex,`data-act="ur" data-id="${esc(r.id)}"`,`<button class="x" data-act="urDel" data-id="${esc(r.id)}" aria-label="${T.del}">✕</button>`)).join('')}</div>`:`<p class="sub">${T.noRoutines}</p>`}
  <h3>${T.readyRoutines}</h3>
  <div class="routines">${ROUT.map((r,i)=>card(nm(r.n),r.ex,`data-act="rt" data-i="${i}"`,'')).join('')}</div>`;
}
function ringCard(wk,stk,v7){
  const goal=Object.values(st.plan).filter(a=>a&&a.length).length||3,f=Math.min(1,wk/goal),C=2*Math.PI*40;
  return `<div class="ringcard"><svg class="ring" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="40" class="rtrack"/><circle cx="50" cy="50" r="40" class="rbar" style="--c:${C.toFixed(1)};stroke-dasharray:${C.toFixed(1)};stroke-dashoffset:${(C*(1-f)).toFixed(1)}"/></svg>
  <div class="rtext"><b>${T.ringOf(wk,goal)}</b><span>${T.ringT}</span><small>${T.ringGoal(goal)}</small></div>
  <div class="rmini">${kpi(stk,T.kStreak)}${kpi(v7,T.kVol7)}</div></div>`}
function todayCard(){
  const tg=st.plan[new Date().getDay()]||[];
  return tg.length?`<div class="today"><span>${T.todayPlan}</span><b>${tg.map(g=>esc(nm(g))).join(' + ')}</b><div class="row"><button class="pri" data-act="startToday">${T.startToday}</button><button class="ghost" data-act="tab" data-t="lib">${T.editPlan}</button></div></div>`
    :`<div class="today"><span>${T.todayRest}</span><div class="row"><button class="ghost sm" data-act="tab" data-t="lib">${T.editPlan}</button></div></div>`;
}
const dayName=d=>new Date(2026,0,4+d).toLocaleDateString(loc(),{weekday:'short'});
function viewLib(){
  const G=Object.keys(LIB),today=new Date().getDay();
  if(!G.includes(libG))libG=(st.plan[today]||[])[0]||G[0];
  const inCur=new Set(cur?.ex.map(e=>e.name)||[]),pd=st.plan[planDay]||[];
  return `<h2>${T.lib}</h2>
  <div class="gtabs" role="tablist" aria-label="${T.lib}">${G.map((g,i)=>`<button role="tab" id="gt-${i}" data-act="libG" data-g="${esc(g)}" aria-selected="${g===libG}">${exFig(g,'tf')}<span>${esc(nm(g))}</span></button>`).join('')}</div>
  <section class="ghero">${exFig(libG,'gh')}<div><h2>${esc(nm(libG))}</h2><p class="sub">${T.exCount(LIB[libG].length)}</p>
    <button class="pri" data-act="startGroup" data-g="${esc(libG)}">${T.startGroup(nm(libG))}</button><p class="note">${T.startGroupP}</p></div></section>
  <div class="exlist">${LIB[libG].map((n,i)=>{const on=inCur.has(n);return `<article class="xc">${exFig(n,'pf')}<div class="xb"><b>${esc(nm(n))}</b>${i<5?` <small class="rec">${T.recStar}</small>`:''}${musTxt(n)}<p>${esc(tipOf(n))}</p></div>
    <div class="xa"><button id="al-${i}" class="${on?'ghost':'pri'} sm" data-act="addLib" data-n="${esc(n)}" ${on?'disabled':''}>${on?T.inW:T.addToW}</button>${demoBtn(n,'ghost sm')}</div></article>`}).join('')}</div>
  <h3 id="plan">${T.weekPlan}</h3><p class="sub">${T.planHint}</p>
  <div class="week">${[0,1,2,3,4,5,6].map(d=>`<button id="pd-${d}" class="day${d===today?' tdy':''}" data-act="planDay" data-d="${d}" aria-pressed="${d===planDay}"><b>${esc(dayName(d))}${d===today?` · ${T.todayIs}`:''}</b><span>${(st.plan[d]||[]).length?st.plan[d].map(g=>esc(nm(g))).join(' + '):T.restDay}</span></button>`).join('')}</div>
  <div class="chips">${G.map((g,i)=>`<button id="pc-${i}" data-act="planTog" data-g="${esc(g)}" aria-pressed="${pd.includes(g)}">${esc(nm(g))}</button>`).join('')}</div>`;
}
const sugLine=n=>{const g=suggest(n);return g?`<span class="sug${g.k==='up'?' up':''}">${T.sugL} <bdi dir="ltr">${g.w?esc(g.w)+'×':''}${esc(g.r)}</bdi> · ${T['sug_'+g.k]}</span>`:''};
function exCard(e,i){
  const p=prevMap[e.name],b=bests[e.name];
  return `<section class="ex" id="ex-${i}">
  <div class="exh">${exFig(e.name,'ex')}<div class="exn"><b>${esc(nm(e.name))}</b>${musTxt(e.name)}${p?`<span class="prev">${T.prevL}${p.map(sx).join(', ')}</span>`:''}${sugLine(e.name)}${demoBtn(e.name,'add dlink')}</div>
  <button class="icon" data-act="exMenu" data-i="${i}" aria-label="${T.options}">⋯</button></div>
  ${e.note?`<p class="enote">${esc(e.note)}</p>`:''}
  <table class="sets"><thead><tr><th>${T.set}</th><th>${T.weight}</th><th>${T.reps}</th><th><span class="vh">${T.done}</span></th><th></th></tr></thead><tbody>
  ${e.sets.map((s,j)=>{const h=ph(e,j),pr=s.done&&b&&(+s.w>b.w||e1rm(+s.w,+s.r)>b.rm);
    return `<tr class="${s.done?'done':''}"><td class="n">${j+1}${pr?`<small class="badge">${T.pr}</small>`:''}</td>
    <td><input inputmode="decimal" enterkeyhint="next" id="w-${i}-${j}" data-in="set" data-f="w" data-i="${i}" data-j="${j}" value="${esc(s.w)}" placeholder="${esc(h.w)}" aria-label="${T.wA(j+1)}"></td>
    <td><input inputmode="numeric" enterkeyhint="next" id="r-${i}-${j}" data-in="set" data-f="r" data-i="${i}" data-j="${j}" value="${esc(s.r)}" placeholder="${esc(h.r)}" aria-label="${T.rA(j+1)}"></td>
    <td><button class="chk" id="c-${i}-${j}" data-act="done" data-i="${i}" data-j="${j}" aria-pressed="${s.done}" aria-label="${T.mark(j+1)}">✓</button></td>
    <td><button class="x" data-act="rmSet" data-i="${i}" data-j="${j}" aria-label="${T.delSet}">✕</button></td></tr>`}).join('')}
  </tbody></table>
  <div class="exf"><button class="add" data-act="addSet" data-i="${i}">${T.addSet}</button><span class="sp"></span><span class="rest">${T.restL} ${clock(restFor(e.name)*1e3)}</span></div></section>`;
}
function viewWorkout(){
  const c=cur;
  return `<div class="whead"><input class="wname" id="wname" data-in="wname" value="${esc(nm(c.name))}" aria-label="${T.wname}">
  <p class="sub"><b id="wclock" dir="ltr">${clock(Date.now()-c.start)}</b> · ${nSets(c)} ${T.sets} · ${num(vol(c),0)} ${T.kg}</p>
  <p class="legend"><span><i class="lg1"></i>${T.main}</span><span><i class="lg2"></i>${T.helper}</span></p></div>
  ${c.ex.map(exCard).join('')||`<p class="sub empty">${T.noEx}</p>`}
  <div class="wfoot"><button class="ghost" data-act="addEx">${T.addEx}</button><span class="sp"></span><button class="ghost" data-act="cancelW">${T.cancel}</button><button class="pri" data-act="finish">${T.finish}</button></div>`;
}
function histList(){
  const q=hq.trim().toLowerCase();
  const list=hist.filter(w=>!q||[w.name,nm(w.name),...w.ex.flatMap(e=>[e.name,nm(e.name)])].some(s=>String(s).toLowerCase().includes(q)));
  let lastM='';
  return list.map(w=>{const m=fmtM(w.start),head=m!==lastM?`<li class="mh">${esc(m)}</li>`:'';lastM=m;
    return head+`<li class="hw">${heatFig(muscleLoad([w]),'hf')}<div class="hb"><div class="hd"><b>${esc(nm(w.name))}</b><small>${esc(fmtD(w.start))} · ${fmtDur((w.end||w.start)-w.start)} · ${nSets(w)} ${T.sets} · ${num(vol(w),0)} ${T.kg}</small></div>
    ${w.ex.map(e=>`<div class="he">${esc(nm(e.name))} <small>${doneSets(e).map(sx).join(', ')}</small></div>`).join('')}
    <div class="row ha"><button class="ghost sm" data-act="repeat" data-id="${esc(w.id)}">${T.repeatBtn}</button><button class="ghost sm" data-act="saveRt" data-id="${esc(w.id)}">${T.saveAsRoutine}</button><span class="sp"></span><button class="x" data-act="delW" data-id="${esc(w.id)}">${T.del}</button></div></div></li>`}).join('')||`<li class="sub">${T.noMatch}</li>`;
}
function viewHist(){
  if(!hist.length)return `<h2>${T.hist}</h2><p class="sub es es-h">${T.histEmpty}</p>${status}`;
  return `<h2>${T.hist}</h2><p class="sub">${T.histSub(hist.length)}</p>${status}
  <input type="search" id="hq" data-in="hq" value="${esc(hq)}" placeholder="${T.hSearch}" aria-label="${T.hSearch}">
  <ul class="hist" id="hlist">${histList()}</ul>`;
}
function heatCal(){
  const counts={};hist.forEach(w=>{const k=dayKey(w.start);counts[k]=(counts[k]||0)+1});
  const d=new Date(weekStart(Date.now()));d.setDate(d.getDate()-77);const now=Date.now();let out='';
  for(let i=0;i<84;i++){const t=d.getTime(),c=counts[dayKey(t)]||0;out+=`<i class="${t>now?'f':c>1?'c2':c?'c1':''}" title="${esc(fmtS(t))}${c?' · '+c:''}"></i>`;d.setDate(d.getDate()+1)}
  return `<div class="cal" aria-hidden="true">${out}</div><p class="note">${T.calNote}</p>`;
}
function viewStats(){
  chartPts=[];
  if(!hist.length)return `<h2>${T.stats}</h2><p class="sub es es-s">${T.statsEmpty}</p>${bwSection()}`;
  const now=Date.now(),load7=muscleLoad(hist.filter(w=>w.start>now-7*DAY));
  const keys=Object.keys(MN).filter(k=>load7[k]>0).sort((a,b)=>load7[b]-load7[a]),rest=Object.keys(MN).filter(k=>!(load7[k]>0)),maxL=Math.max(1,...keys.map(k=>load7[k]));
  const names=[...new Set(hist.flatMap(w=>w.ex.filter(e=>doneSets(e).length).map(e=>e.name)))];
  if(!names.includes(progEx))progEx=names[0];
  const pts=chartPts=series(progEx),b=bests[progEx]||{w:0,rm:0},ch=pts.length>1?pts.at(-1).rm-pts[0].rm:0;
  return `<h2>${T.stats}</h2>
  <div class="kpis">${kpi(hist.length,T.kTotal)}${kpi(hist.filter(w=>w.start>now-30*DAY).length,T.k30)}${kpi(streak(),T.kStreak)}</div>
  <h3>${T.consistency}</h3>${heatCal()}
  <h3>${T.muscles7}</h3>
  <div class="mgrid">${heatFig(load7,'big')}<div class="bars">${keys.map(k=>`<div class="br"><span>${esc(mn(k))}</span><span class="trk"><i style="width:${load7[k]/maxL*100}%"></i></span><em>${num(load7[k])}</em></div>`).join('')||`<p class="sub">${T.none}</p>`}${rest.length?`<p class="note">${T.untrained}: ${rest.map(k=>esc(mn(k))).join(' · ')}</p>`:''}</div></div>
  <p class="note">${T.setsNote}</p>
  <h3>${T.exProgress}</h3>
  <select id="pex" data-in="pex" aria-label="${T.exProgress}">${names.map(n=>`<option value="${esc(n)}" ${n===progEx?'selected':''}>${esc(nm(n))}</option>`).join('')}</select>
  <div class="kpis" style="margin-top:14px">${kpi(num(b.w)+' '+T.kg,T.prW)}${kpi(num(b.rm)+' '+T.kg,T.rmL)}${kpi(`<bdi dir="ltr">${ch>0?'+':''}${num(ch)}</bdi> ${T.kg}`,T.rmChange)}</div>
  ${pts.length>1?`<svg id="chart" class="chart" role="img" aria-label="${T.chartA}"></svg><div class="clg"><span><i></i>${T.legRm}</span><span><i class="w"></i>${T.legW}</span></div>`:`<p class="sub">${T.needMore}</p>`}
  <table class="ptab"><thead><tr><th>${T.date}</th><th>${T.topSet}</th><th>${T.rmL}</th><th>${T.volL}</th></tr></thead>
  <tbody>${pts.slice(-8).reverse().map(p=>`<tr><td>${fmtS(p.t)}</td><td>${sx(p)}</td><td>${num(p.rm)}</td><td>${num(p.vol,0)}</td></tr>`).join('')}</tbody></table>
  <p class="note">${T.epley}</p>${bwSection()}`;
}
/* ---------- body weight ---------- */
function bwSection(){
  const last=bw[0],first_=bw.at(-1),now=Date.now(),old=bw.find(x=>x.t<=now-30*DAY)||first_;
  const d30=last&&old&&old!==last?last.kg-old.kg:0,dAll=last&&first_!==last?last.kg-first_.kg:0,sg=v=>`<bdi dir="ltr">${v>0?'+':''}${num(v)}</bdi> ${T.kg}`;
  return `<h3 id="bwh">${T.bwTitle}</h3><p class="sub">${T.bwP}</p>
  <div class="bwin"><label class="vh" for="bwv">${T.bwA}</label><input id="bwv" inputmode="decimal" enterkeyhint="done" placeholder="${last?esc(num(last.kg)):'75'}"><span>${T.kg}</span><button class="pri" id="bwsave" data-act="bwAdd">${T.bwSave}</button></div>
  ${last?`<div class="kpis" style="margin-top:14px">${kpi(num(last.kg)+' '+T.kg,T.bwNow)}${kpi(sg(d30),T.bw30)}${kpi(sg(dAll),T.bwAll)}</div>`:''}
  ${bw.length>1?`<svg id="bwchart" class="chart" role="img" aria-label="${T.bwChartA}"></svg>`:''}
  ${bw.length?`<ul class="bwl">${bw.slice(0,6).map(x=>`<li><span>${esc(fmtD(x.t))}</span><b><bdi dir="ltr">${esc(num(x.kg))}</bdi> ${T.kg}</b><button class="x" data-act="bwDel" data-id="${esc(x.id)}" aria-label="${T.del}">✕</button></li>`).join('')}</ul>`:''}`;
}
function paintBw(){
  const svg=$('bwchart');if(!svg||bw.length<2)return;
  const P=bw.slice(0,60).reverse(),W=svg.clientWidth||320,H=180,L=40,R=14,Tp=12,B=26;
  let lo=Math.min(...P.map(p=>p.kg)),hi=Math.max(...P.map(p=>p.kg));if(hi-lo<2){lo-=1;hi+=1}
  const t0=P[0].t,span=(P.at(-1).t-t0)||1,x=t=>L+(W-L-R)*(t-t0)/span,y=v=>Tp+(H-Tp-B)*(1-(v-lo)/(hi-lo));
  svg.setAttribute('viewBox',`0 0 ${W} ${H}`);
  svg.innerHTML=[lo,(lo+hi)/2,hi].map(v=>`<line x1="${L}" x2="${W-R}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)"/><text x="${L-6}" y="${y(v)+4}" text-anchor="end">${num(v)}</text>`).join('')
    +`<polyline fill="none" stroke="var(--blue)" stroke-width="2.5" points="${P.map(p=>x(p.t).toFixed(1)+','+y(p.kg).toFixed(1)).join(' ')}"/>`+P.map(p=>`<circle cx="${x(p.t).toFixed(1)}" cy="${y(p.kg).toFixed(1)}" r="3.5" fill="var(--blue)"/>`).join('')
    +`<text x="${L}" y="${H-6}">${esc(fmtS(t0))}</text><text x="${W-R}" y="${H-6}" text-anchor="end">${esc(fmtS(P.at(-1).t))}</text>`;
}
function paintChart(){
  const svg=$('chart');if(!svg||chartPts.length<2)return;
  const P=chartPts,W=svg.clientWidth||320,H=200,L=40,R=14,Tp=12,B=26;
  let lo=Math.min(...P.map(p=>p.w)),hi=Math.max(...P.map(p=>p.rm));if(hi<=lo){hi=lo+5}
  const pad=(hi-lo)*.12;lo=Math.max(0,lo-pad);hi+=pad;
  const t0=P[0].t,span=(P.at(-1).t-t0)||1,x=t=>L+(W-L-R)*(t-t0)/span,y=v=>Tp+(H-Tp-B)*(1-(v-lo)/(hi-lo));
  const line=(k,c,dash)=>`<polyline fill="none" stroke="${c}" stroke-width="2.5" ${dash?'stroke-dasharray="5 4"':''} points="${P.map(p=>x(p.t).toFixed(1)+','+y(p[k]).toFixed(1)).join(' ')}"/>`+P.map(p=>`<circle cx="${x(p.t).toFixed(1)}" cy="${y(p[k]).toFixed(1)}" r="3.5" fill="${c}"/>`).join('');
  const grid=[lo,(lo+hi)/2,hi].map(v=>`<line x1="${L}" x2="${W-R}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)"/><text x="${L-6}" y="${y(v)+4}" text-anchor="end">${Math.round(v)}</text>`).join('');
  svg.setAttribute('viewBox',`0 0 ${W} ${H}`);
  svg.innerHTML=grid+line('w','var(--blue)',1)+line('rm','var(--red)')+`<text x="${L}" y="${H-6}">${esc(fmtS(t0))}</text><text x="${W-R}" y="${H-6}" text-anchor="end">${esc(fmtS(P.at(-1).t))}</text>`;
}
const chartRO=new ResizeObserver(()=>{paintChart();paintBw()});

function render(){
  T=TX[lang];derive();
  for(const b of document.querySelectorAll('nav [data-t]'))b.setAttribute('aria-selected',String(b.dataset.t===tab));
  $('view').innerHTML=tab==='now'?(cur?viewWorkout():viewStart()):tab==='lib'?viewLib():tab==='hist'?viewHist():viewStats();
  for(const id of ['chart','bwchart']){const c=$(id);if(c)chartRO.observe(c)}
}
function renderKeep(focusId){const a=focusId||document.activeElement?.id;render();if(a&&$(a))$(a).focus({preventScroll:true})}

/* ---------- modal, confirm, toast ---------- */
let mOpen=false,lastFocus=null,askFn=null,toastT=null,undoFn=null;
function openM(html){cancelAnimationFrame(demoRaf);$('toast').classList.remove('on');if(!mOpen)lastFocus=document.activeElement;$('mp').innerHTML=html;$('m').classList.add('on');mOpen=true;$('mp').scrollTop=0;$('mp').focus()}
function closeM(){cancelAnimationFrame(demoRaf);$('m').classList.remove('on');mOpen=false;$('mp').innerHTML='';try{lastFocus?.focus?.({preventScroll:true})}catch{}}
function ask(title,text,yes,fn){askFn=fn;openM(`<h2>${esc(title)}</h2><p class="sub">${esc(text)}</p><div class="row"><button class="pri" data-act="askY">${esc(yes)}</button><button class="ghost" data-act="close">${T.no}</button></div>`)}
function toast(msg,undo){$('toastm').textContent=msg;undoFn=undo||null;$('toastu').hidden=!undo;$('toast').classList.add('on');clearTimeout(toastT);toastT=setTimeout(()=>{$('toast').classList.remove('on');undoFn=null},5500)}

/* ---------- animated exercise demo (js/anim.js) ---------- */
let demoRaf=0,demoName='',demoT0=0,demoPaused=false,demoSlow=false,demoPhase=0,demoMode='',d3=false;
const ytId=s=>{s=String(s).trim();const m=s.match(/(?:youtu\.be\/|[?&]v=|\/(?:shorts|embed|live)\/)([\w-]{11})/);return m?m[1]:/^[\w-]{11}$/.test(s)?s:''};
const ytSearch=n=>'https://www.youtube.com/results?search_query='+encodeURIComponent((EX[n]||n)+' exercise proper form');
const demoLen=()=>demoDur(demoName)*(demoSlow?2.2:1);
function demoPaint(){const p=(1-Math.cos(demoPhase*2*Math.PI))/2;if(d3&&$('demo3')&&draw3(p))return true;const svg=$('demo');if(!svg)return false;svg.innerHTML=demoFrame(demoName,p);return true}
function demoLoop(){if(!mOpen||demoPaused)return;demoPhase=((performance.now()-demoT0)/demoLen())%1;if(demoPaint())demoRaf=requestAnimationFrame(demoLoop)}
function openDemo(n){
  if(n!==demoName)demoMode='';demoName=n;demoSlow=false;demoPaused=matchMedia('(prefers-reduced-motion: reduce)').matches;demoPhase=demoPaused?.5:0;
  const vid=st.vid?.[n],showVid=vid&&!inClaude&&demoMode!=='anim';
  openM(`<div class="row"><h2 class="grow">${esc(nm(n))}</h2><button class="ghost" data-act="close">${T.close}</button></div>${musTxt(n)}
  ${vid&&!inClaude?`<div class="seg dseg"><button data-act="demoMode" data-m="video" aria-pressed="${showVid}">${T.vidTab}</button><button data-act="demoMode" data-m="anim" aria-pressed="${!showVid}">${T.animTab}</button></div>`:''}
  ${showVid?`<div class="vwrap"><iframe src="https://www.youtube-nocookie.com/embed/${esc(vid)}?rel=0&playsinline=1" title="${esc(T.demoA(nm(n)))}" allow="encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe></div>`
   :`<div id="demo3" class="demo3" role="img" aria-label="${esc(T.demoA(nm(n)))}"><svg id="demo" class="demo" viewBox="0 -24 200 182" aria-hidden="true"></svg></div>
  <p class="legend"><span><i class="lg1"></i>${T.demoNote}</span><span><i class="lg2"></i>${T.helper}</span><span id="d3hint" hidden>${T.drag3}</span></p>`}
  ${tipOf(n)?`<p class="tipbig">${esc(tipOf(n))}</p>`:''}
  ${showVid?'':`<div class="row"><button class="pri" id="dplay" data-act="dPlay">${demoPaused?T.play:T.pause}</button><button class="ghost" id="dslow" data-act="dSlow" aria-pressed="false">${T.slow}</button></div>`}
  <h3>${T.vidH}</h3>
  <div class="row"><a class="btn ghost" href="${esc(vid&&inClaude?'https://youtu.be/'+vid:ytSearch(n))}" target="_blank" rel="noopener">${vid&&inClaude?T.vidOpen:T.vidFind}</a></div>
  <p class="sub" style="margin-top:10px">${vid?T.vidHave:T.vidHow}</p>
  <div class="row"><label class="vh" for="vidIn">${T.vidPaste}</label><input id="vidIn" class="grow vin" inputmode="url" placeholder="${T.vidPaste}" value=""><button class="ghost" data-act="vidSave">${T.vidSave}</button>${vid?`<button class="ghost danger" data-act="vidDel">${T.vidDel}</button>`:''}</div>
  <p id="vidMsg" class="sub" aria-live="polite"></p>`);
  d3=false;demoPaint();demoT0=performance.now()-demoPhase*demoLen();demoLoop();
  const box=$('demo3');
  if(box)load3().then(()=>{if(!mOpen||demoName!==n||$('demo3')!==box)return;if(mount3(box,n)){d3=true;$('d3hint').hidden=false;demoPaint()}}).catch(()=>{});
}
const demoBtn=(n,cls)=>DEMO[n]?`<button class="${cls}" data-act="demo" data-n="${esc(n)}">${T.demo}</button>`:'';

/* ---------- exercise picker ---------- */
function openPicker(){openM(`<div class="row"><h2 class="grow">${T.addTitle}</h2><button class="ghost" data-act="close">${T.close}</button></div>
  <p class="legend"><span><i class="lg1"></i>${T.main}</span><span><i class="lg2"></i>${T.helper}</span></p>
  <div class="row"><input type="search" id="pq" data-in="pq" placeholder="${T.search}" aria-label="${T.search}" class="grow" enterkeyhint="done"><button class="pri" data-act="pickNew">${T.add}</button></div><div id="plist"></div>`);drawPick()}
function drawPick(){
  const q=($('pq')?.value||'').trim().toLowerCase(),all=Object.values(LIB).flat();
  const used=[...new Set(hist.flatMap(w=>w.ex.map(e=>e.name)))],inCur=new Set(cur?.ex.map(e=>e.name)||[]);
  const groups=[...(q?[]:[['recent',used.slice(0,8)]]),...Object.entries(LIB),['mine',used.filter(n=>!all.includes(n))]];
  const match=n=>!q||n.toLowerCase().includes(q)||(EX[n]||'').toLowerCase().includes(q)||(EXR[n]||'').toLowerCase().includes(q);
  $('plist').innerHTML=groups.map(([g,l])=>{const f=l.filter(match);if(!f.length)return'';
    const title=g==='recent'?T.recent:g==='mine'?T.mine:nm(g);
    return `<div class="grp">${MUS[g]?exFig(g,'gf'):''}<span>${esc(title)}</span></div><div class="pick">${f.map(n=>`<button data-act="pick" data-n="${esc(n)}" ${inCur.has(n)?'class="in"':''}>${exFig(n,'pf')}<span>${esc(nm(n))}</span></button>`).join('')}</div>`}).join('')||`<p class="sub">${T.noMatch}</p>`;
}

/* ---------- plate calculator ---------- */
const PCOL={25:'#d7263d',20:'#1e4fd8',15:'#f2c200',10:'#1f9d55',5:'#f4f4f4',2.5:'#2a2a2a',1.25:'#9aa0a6'},PH={25:96,20:96,15:84,10:68,5:50,2.5:40,1.25:32},PW={25:16,20:14,15:12,10:10,5:8,2.5:7,1.25:6};
function platesOut(w){
  w=+String(w).replace(',','.');const bar=st.bar;if(!(w>0))return `<p class="sub">${T.enterW}</p>`;if(w<bar)return `<p class="sub">${T.lessThanBar}</p>`;
  let side=(w-bar)/2;const out=[];for(const p of PLATES)while(side>=p-1e-9){out.push(p);side-=p}
  let x=70;const rects=out.map(p=>{const r=`<rect x="${x}" y="${60-PH[p]/2}" width="${PW[p]}" height="${PH[p]}" rx="2" fill="${PCOL[p]}" stroke="#0005"/>`;x+=PW[p]+2;return r}).join('');
  return `<svg class="plates" viewBox="0 0 300 120" aria-hidden="true"><rect x="0" y="54" width="60" height="12" rx="3" fill="#bdbdb7"/><rect x="56" y="44" width="10" height="32" rx="2" fill="#8a8a85"/><rect x="66" y="52" width="230" height="16" rx="3" fill="#d6d6d2"/>${rects}</svg>
  <p class="plo"><span class="sub">${T.perSide}: </span><b dir="ltr">${out.length?out.map(p=>num(p,2)).join(' + '):T.barOnly}</b></p>${side>1e-6?`<p class="sub">${T.cantExact(num(side,2))}</p>`:''}`;
}
function openPlates(w){openM(`<h2>${T.plates}</h2><div class="row">
  <label class="grow"><span class="fl">${T.target}</span><input id="plw" data-in="plw" inputmode="decimal" value="${esc(w)}" style="width:100%;height:48px;padding:0 12px"></label>
  <label class="grow"><span class="fl">${T.bar}</span><select id="plb" data-in="plb">${[20,15,10].map(b=>`<option value="${b}" ${b===st.bar?'selected':''}>${b} ${T.kg}</option>`).join('')}</select></label></div>
  <div id="plo">${platesOut(w)}</div><button class="pri" data-act="close">${T.close}</button>`)}

/* ---------- workout reminders: weekly calendar events with an alert, one per training day ---------- */
const BYDAY=['SU','MO','TU','WE','TH','FR','SA'],pad2=n=>String(n).padStart(2,'0');
const appUrl=()=>/^https?:/.test(location.href)&&!inClaude?location.href.split('#')[0]:'';
const nextAt=d=>{const[h,m]=st.remT.split(':').map(Number),s=new Date();s.setHours(h||0,m||0,0,0);let k=(d-s.getDay()+7)%7;if(!k&&s<new Date())k=7;s.setDate(s.getDate()+k);return s};
const icsT=s=>`${s.getFullYear()}${pad2(s.getMonth()+1)}${pad2(s.getDate())}T${pad2(s.getHours())}${pad2(s.getMinutes())}00`;
const remTitle=d=>T.remTitle(st.plan[d].map(nm).join(' + '));
const icsEsc=s=>String(s).replace(/[\\;,]/g,c=>'\\'+c).replace(/\n/g,'\\n');
function fold(line){const enc=new TextEncoder();let out='',cur='',n=0;for(const ch of line){const b=enc.encode(ch).length;if(n+b>73){out+=cur+'\r\n ';cur='';n=1}cur+=ch;n+=b}return out+cur}
function icsText(){
  const now=new Date().toISOString().replace(/[-:]/g,'').replace(/\.\d+/,''),url=appUrl();
  const ev=[0,1,2,3,4,5,6].filter(d=>(st.plan[d]||[]).length).map(d=>['BEGIN:VEVENT',`UID:workout-day-${d}@workout-log`,`DTSTAMP:${now}`,`DTSTART:${icsT(nextAt(d))}`,'DURATION:PT1H',
    `RRULE:FREQ=WEEKLY;BYDAY=${BYDAY[d]}`,`SUMMARY:${icsEsc(remTitle(d))}`,`DESCRIPTION:${icsEsc(T.remDesc+(url?' '+url:''))}`,url&&`URL:${url}`,
    'BEGIN:VALARM','ACTION:DISPLAY',`DESCRIPTION:${icsEsc(remTitle(d))}`,'TRIGGER:PT0M','END:VALARM','END:VEVENT']);
  return ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//workout-log//reminders//EN','CALSCALE:GREGORIAN',...ev.flat(),'END:VCALENDAR'].filter(Boolean).map(fold).join('\r\n')+'\r\n';
}
const gcalUrl=d=>{const s=nextAt(d),e=new Date(s.getTime()+36e5),url=appUrl();
  return 'https://calendar.google.com/calendar/render?'+new URLSearchParams({action:'TEMPLATE',text:remTitle(d),dates:icsT(s)+'/'+icsT(e),recur:'RRULE:FREQ=WEEKLY;BYDAY='+BYDAY[d],details:T.remDesc+(url?' '+url:'')})};
function openReminders(){
  const days=[0,1,2,3,4,5,6].filter(d=>(st.plan[d]||[]).length);
  openM(`<div class="row"><h2 class="grow">${T.remH}</h2><button class="ghost" data-act="close">${T.close}</button></div>
  <p class="sub">${T.remP}</p>
  ${days.length?`<label class="fl" for="sRem">${T.remTime}</label><input type="time" id="sRem" data-in="sRem" value="${esc(st.remT)}" class="tm">
  <h3>${T.remApple}</h3>${inClaude?`<p class="sub">${T.remClaude}</p>`:`<p class="sub">${T.remAppleP}</p><button class="pri" data-act="ics">${T.remIcs}</button>`}
  <h3>${T.remGoogle}</h3><p class="sub">${T.remGoogleP}</p>
  <div class="gcal" id="gcal">${gcalLinks(days)}</div>
  <p class="note">${T.remNote}</p>`:`<p class="sub">${T.remNoPlan}</p><button class="pri" data-act="tab" data-t="lib">${T.editPlan}</button>`}`)}
const gcalLinks=days=>days.map(d=>`<a class="btn ghost" href="${esc(gcalUrl(d))}" target="_blank" rel="noopener"><b>${esc(dayName(d))}</b> ${esc(st.plan[d].map(nm).join(' + '))}</a>`).join('');

/* ---------- settings ---------- */
function openSettings(){openM(`<div class="row"><h2 class="grow">${T.settings}</h2><button class="ghost" data-act="close">${T.close}</button></div>
  <span class="fl">${T.language}</span><div class="seg">${LANGS.map(l=>`<button data-act="setLang" data-l="${l.k}" aria-pressed="${lang===l.k}" lang="${l.k}">${l.n}</button>`).join('')}</div>
  <label class="fl" for="sRest">${T.defRest}</label><select id="sRest" data-in="sRest">${RESTS.map(s=>`<option value="${s}" ${s===st.rest?'selected':''}>${clock(s*1e3)}</option>`).join('')}</select>
  <label class="fl" for="sBar">${T.bar}</label><select id="sBar" data-in="sBar">${[20,15,10].map(b=>`<option value="${b}" ${b===st.bar?'selected':''}>${b} ${T.kg}</option>`).join('')}</select>
  <h3>${T.progH}</h3><p class="sub">${T.progP}</p>
  <div class="seg"><button data-act="setProg" data-v="1" aria-pressed="${st.prog}">${T.on}</button><button data-act="setProg" data-v="0" aria-pressed="${!st.prog}">${T.off}</button></div>
  <label class="fl" for="sRange">${T.range}</label><select id="sRange" data-in="sRange">${RANGES.map((r,i)=>`<option value="${i}" ${r.join()===st.range.join()?'selected':''}>${r[0]}–${r[1]} ${T.repsW}</option>`).join('')}</select>
  <h3>${T.remH}</h3><p class="sub">${T.remShort}</p><button class="ghost" data-act="reminders">${T.remBtn}</button>
  <h3>${T.storage}</h3><p class="sub">${wcol?T.storeCloud:T.storeLocal}</p>
  <h3>${T.backup}</h3><p class="sub">${T.backupP}</p>
  <button class="ghost" data-act="copyB">${T.copyB}</button>
  <label class="vh" for="bk">${T.pasteB}</label><textarea id="bk" rows="3" placeholder="${T.pasteB}" style="margin-top:10px"></textarea>
  <button class="ghost" data-act="importB" style="margin-top:8px">${T.importB}</button><p id="bkmsg" class="sub" aria-live="polite"></p>`)}
const cleanW=w=>({id:String(w.id).slice(0,40),name:String(w.name??'').slice(0,80),start:+w.start,end:+w.end||+w.start,
  ex:(Array.isArray(w.ex)?w.ex:[]).slice(0,60).map(e=>({name:String(e?.name??'').slice(0,80),note:String(e?.note??'').slice(0,500),
    sets:(Array.isArray(e?.sets)?e.sets:[]).slice(0,60).map(s=>({w:String(s?.w??'').slice(0,8),r:String(s?.r??'').slice(0,6),done:!!s?.done}))}))});
const cleanR=r=>({id:String(r.id).slice(0,40),name:String(r.name??'').slice(0,80),created:+r.created||Date.now(),ex:(Array.isArray(r.ex)?r.ex:[]).slice(0,60).map(n=>String(n).slice(0,80))});

/* ---------- rest timer ---------- */
let tm=ls.get('gym.timer',null),tInt=null,actx=null;
function beep(){try{actx=actx||new (window.AudioContext||window.webkitAudioContext)();[0,.22,.44].forEach(d=>{const o=actx.createOscillator(),g=actx.createGain();o.frequency.value=880;o.connect(g);g.connect(actx.destination);const t=actx.currentTime+d;g.gain.setValueAtTime(.25,t);g.gain.exponentialRampToValueAtTime(.001,t+.18);o.start(t);o.stop(t+.2)})}catch{}}
function hideT(){$('timer').classList.remove('on');document.body.classList.remove('timing')}
function stopT(){clearInterval(tInt);tm=null;ls.set('gym.timer',null);hideT()}
function tick(){if(!tm)return;const left=tm.end-Date.now();if(left<=0){stopT();beep();try{navigator.vibrate?.([200,100,200])}catch{}toast(T.restOver);return}
  $('tnum').textContent=clock(left+999);$('tfill').style.transform=`scaleX(${Math.min(1,left/(tm.len*1e3))})`}
function runT(){if(!tm||tm.end<=Date.now()){stopT();return}$('timer').classList.add('on');document.body.classList.add('timing');clearInterval(tInt);tInt=setInterval(tick,250);tick()}
function startT(sec){try{actx=actx||new (window.AudioContext||window.webkitAudioContext)()}catch{}tm={end:Date.now()+sec*1e3,len:sec};ls.set('gym.timer',tm);runT()}

/* ---------- keep the screen on while training ---------- */
let wl=null;
async function wake(){try{if(cur&&!wl&&navigator.wakeLock&&document.visibilityState==='visible'){wl=await navigator.wakeLock.request('screen');wl.addEventListener('release',()=>{wl=null})}}catch{}}
function unwake(){try{wl?.release()}catch{}wl=null}
document.addEventListener('visibilitychange',()=>{wake();if(tm)tick()});

/* ---------- workout actions ---------- */
const FREE='אימון חופשי';
const seed=n=>{const p=prevMap[n];return(p||[0,1,2]).map(()=>({w:'',r:'',done:false}))};
function busy(){if(!cur)return false;tab='now';render();toast(T.inProgress);return true}
function startW(name,names){derive();cur={id:uid(),name,start:Date.now(),ex:names.map(n=>({name:n,note:'',sets:seed(n)}))};saveCur();tab='now';render();scrollTo(0,0);wake()}
function addEx(n){if(!cur)startW(FREE,[]);derive();cur.ex.push({name:n,note:'',sets:seed(n)});saveCur();render();$('ex-'+(cur.ex.length-1))?.scrollIntoView({block:'start'})}
const lastW=e=>first(...e.sets.map(s=>s.w).reverse(),prevMap[e.name]?.[0]?.w);
async function finishNow(){
  derive();const old=bests;
  const w={id:cur.id,name:cur.name,start:cur.start,end:Date.now(),ex:cur.ex.map(e=>({name:e.name,note:e.note||'',sets:doneSets(e).map(s=>({w:s.w,r:s.r,done:true}))})).filter(e=>e.sets.length)};
  const prs=w.ex.map(e=>{const b=old[e.name];if(!b)return null;const top=Math.max(...e.sets.map(s=>+s.w||0)),rm=Math.max(...e.sets.map(s=>e1rm(+s.w||0,+s.r)));
    return top>b.w?{n:e.name,k:T.prW,a:b.w,v:top}:rm>b.rm?{n:e.name,k:T.prRm,a:b.rm,v:rm}:null}).filter(Boolean);
  cur=null;saveCur();stopT();unwake();await put('w',w);tab='now';render();
  openM(`<h2>${T.wellDone}</h2><p class="sub">${esc(nm(w.name))} · ${esc(fmtD(w.start))}</p>
  <div class="sumgrid">${heatFig(muscleLoad([w]),'big')}<div><div class="kpis">${kpi(fmtDur(w.end-w.start),T.kDur)}${kpi(nSets(w),T.kSets)}${kpi(num(vol(w),0),T.kVol+' ('+T.kg+')')}</div>
  ${prs.length?`<h3>${T.newPRs}</h3><ul class="prs">${prs.map(p=>`<li><b>${esc(nm(p.n))}</b><span>${p.k}: <strong>${num(p.v)} ${T.kg}</strong> (${T.before} ${num(p.a)})</span></li>`).join('')}</ul>`:''}</div></div>
  <div class="row"><button class="ghost" data-act="saveRt" data-id="${esc(w.id)}">${T.saveAsRoutine}</button><span class="sp"></span><button class="pri" data-act="close">${T.close}</button></div>`);
}

const ACT={
  tab:d=>{tab=d.t;render();scrollTo(0,0);const v=$('view');v.classList.remove('enter');void v.offsetWidth;v.classList.add('enter')},
  lang:()=>langMenu($('lmenu').hidden),
  setLang:d=>{langMenu(false);if(!LANGS.some(l=>l.k===d.l))return;lang=d.l;ls.set('gym.lang',lang);applyLang();render();if(mOpen)openSettings()},
  settings:openSettings,
  close:()=>{closeM();render()},
  askY:()=>{const f=askFn;askFn=null;closeM();f?.()},
  undo:()=>{const f=undoFn;undoFn=null;$('toast').classList.remove('on');f?.()},
  rt:d=>{if(!busy()){const r=ROUT[d.i];startW(r.n,r.ex)}},
  ur:d=>{const r=routines.find(x=>x.id===d.id);if(r&&!busy())startW(r.name,r.ex)},
  urDel:d=>{const r=routines.find(x=>x.id===d.id);if(!r)return;del('r',r.id).then(render);toast(T.rtDeleted,()=>put('r',r).then(render))},
  repeat:d=>{const w=hist.find(x=>x.id===d.id);if(w&&!busy())startW(w.name,w.ex.map(e=>e.name))},
  blank:()=>{if(!busy()){startW(FREE,[]);openPicker()}},
  addEx:openPicker,
  libG:(d,el)=>{libG=d.g;renderKeep(el.id)},
  planDay:(d,el)=>{planDay=+d.d;renderKeep(el.id)},
  planTog:(d,el)=>{const a=new Set(st.plan[planDay]||[]);a.has(d.g)?a.delete(d.g):a.add(d.g);st.plan={...st.plan,[planDay]:Object.keys(LIB).filter(g=>a.has(g))};saveSt();renderKeep(el.id)},
  startGroup:d=>{if(LIB[d.g]&&!busy())startW(d.g,LIB[d.g].slice(0,5))},
  startToday:()=>{const tg=(st.plan[new Date().getDay()]||[]).filter(g=>LIB[g]);if(!tg.length||busy())return;const per=tg.length>1?3:5;
    startW(tg.length===1?tg[0]:tg.map(nm).join(' + '),tg.flatMap(g=>LIB[g].slice(0,per)))},
  addLib:d=>{derive();if(!cur){cur={id:uid(),name:libG,start:Date.now(),ex:[]};wake()}
    if(!cur.ex.some(e=>e.name===d.n))cur.ex.push({name:d.n,note:'',sets:seed(d.n)});saveCur();render();toast(T.addedTo(nm(d.n)))},
  pick:d=>{closeM();addEx(d.n)},
  pickNew:()=>{const v=$('pq')?.value.trim();if(v){closeM();addEx(REV[v.toLowerCase()]||v)}},
  done:d=>{const e=cur.ex[d.i],s=e.sets[d.j];
    if(s.done){s.done=false;saveCur();renderKeep();return}
    const h=ph(e,+d.j);if(s.w==='')s.w=h.w;if(s.r==='')s.r=h.r;
    if(!(+s.r>0)){saveCur();renderKeep(`r-${d.i}-${d.j}`);toast(T.needReps);return}
    s.done=true;saveCur();renderKeep();startT(restFor(e.name))},
  addSet:d=>{const e=cur.ex[d.i];e.sets.push({w:'',r:'',done:false});saveCur();renderKeep(`w-${d.i}-${e.sets.length-1}`)},
  rmSet:d=>{const i=+d.i,j=+d.j,s=cur.ex[i].sets.splice(j,1)[0];saveCur();render();toast(T.setDeleted,()=>{if(cur?.ex[i]){cur.ex[i].sets.splice(j,0,s);saveCur();render()}})},
  exMenu:d=>{const i=+d.i,e=cur.ex[i];openM(`<h2>${esc(nm(e.name))}</h2>${musTxt(e.name)}
    <label class="fl" for="exNote">${T.note}</label><textarea id="exNote" data-in="exNote" data-i="${i}" rows="2">${esc(e.note||'')}</textarea>
    <label class="fl" for="exRest">${T.restTime}</label><select id="exRest" data-in="exRest" data-i="${i}">${RESTS.map(s=>`<option value="${s}" ${s===restFor(e.name)?'selected':''}>${clock(s*1e3)}</option>`).join('')}</select>
    <div class="mlist"><button data-act="plates" data-w="${esc(lastW(e))}">${T.plates}</button><button data-act="mv" data-i="${i}" data-d="-1" ${i?'':'disabled'}>${T.up}</button><button data-act="mv" data-i="${i}" data-d="1" ${i<cur.ex.length-1?'':'disabled'}>${T.down}</button><button class="danger" data-act="rmEx" data-i="${i}">${T.removeEx}</button></div>
    <button class="pri" data-act="close">${T.doneBtn}</button>`)},
  mv:d=>{const i=+d.i,k=i+ +d.d;if(k<0||k>=cur.ex.length)return;[cur.ex[i],cur.ex[k]]=[cur.ex[k],cur.ex[i]];saveCur();closeM();render();$('ex-'+k)?.scrollIntoView({block:'center'})},
  rmEx:d=>{const i=+d.i,e=cur.ex.splice(i,1)[0];saveCur();closeM();render();toast(T.exDeleted,()=>{if(cur){cur.ex.splice(i,0,e);saveCur();render()}})},
  plates:d=>openPlates(d.w||''),
  demo:d=>openDemo(d.n),
  demoMode:d=>{demoMode=d.m;openDemo(demoName)},
  vidSave:()=>{const id=ytId($('vidIn')?.value||'');if(!id){$('vidMsg').textContent=T.vidBad;return}st.vid={...st.vid,[demoName]:id};saveSt();demoMode='video';openDemo(demoName)},
  vidDel:()=>{const v={...st.vid};delete v[demoName];st.vid=v;saveSt();demoMode='anim';openDemo(demoName)},
  setProg:(d,el)=>{st.prog=d.v==='1';saveSt();openSettings();$(el.id)?.focus()},
  reminders:openReminders,
  ics:()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([icsText()],{type:'text/calendar;charset=utf-8'}));a.download='workout-reminders.ics';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),6e4)},
  bwAdd:()=>{const v=+String($('bwv')?.value||'').replace(',','.');if(!(v>20&&v<400)){toast(T.bwBad);$('bwv')?.focus();return}
    const today=bw.find(x=>dayKey(x.t)===dayKey(Date.now()));put('b',{id:today?.id||uid(),t:Date.now(),kg:Math.round(v*10)/10}).then(()=>renderKeep('bwv'));render();toast(T.bwSaved);$('bwv')?.focus({preventScroll:true})},
  bwDel:d=>{const x=bw.find(b=>b.id===d.id);if(!x)return;del('b',x.id).then(render);render();toast(T.bwDeleted,()=>put('b',x).then(render))},
  dPlay:(d,el)=>{demoPaused=!demoPaused;el.textContent=demoPaused?T.play:T.pause;if(!demoPaused){demoT0=performance.now()-demoPhase*demoLen();demoLoop()}else cancelAnimationFrame(demoRaf)},
  dSlow:(d,el)=>{demoSlow=!demoSlow;el.setAttribute('aria-pressed',String(demoSlow));demoT0=performance.now()-demoPhase*demoLen()},
  cancelW:()=>ask(T.qCancel,T.qCancelP,T.yesCancel,()=>{const old=cur;cur=null;saveCur();stopT();unwake();render();toast(T.wCancelled,()=>{if(!cur){cur=old;saveCur();render();wake()}})}),
  finish:()=>{
    const filled=cur.ex.some(e=>e.sets.some(s=>!s.done&&s.r!==''));
    if(!nSets(cur)){
      if(filled)ask(T.qNone,T.qNoneFill,T.saveAnyway,()=>{cur.ex.forEach(e=>e.sets.forEach(s=>{if(+s.r>0)s.done=true}));finishNow()});
      else ask(T.qEmpty,T.qEmptyP,T.discard,()=>{cur=null;saveCur();stopT();unwake();render()});
      return}
    if(filled)ask(T.qUnticked,T.qUntickedP,T.finishBtn,finishNow);else finishNow()},
  saveRt:(d,el)=>{const w=hist.find(x=>x.id===d.id);if(!w)return;
    const names=w.ex.map(e=>e.name),same=routines.find(r=>r.name===w.name&&r.ex.join('|')===names.join('|'));
    if(!same)put('r',{id:uid(),name:w.name,ex:names,created:Date.now()}).then(()=>{if(!mOpen)render()});
    el.disabled=true;el.textContent=T.rtSaved;if(!mOpen)toast(T.rtSaved)},
  delW:d=>{const w=hist.find(x=>x.id===d.id);if(!w)return;del('w',w.id).then(render);toast(T.wDeleted,()=>put('w',w).then(render))},
  tPlus:()=>{if(tm){tm.end+=30e3;tm.len+=30;ls.set('gym.timer',tm);tick()}},
  tMinus:()=>{if(tm){tm.end-=15e3;ls.set('gym.timer',tm);tick()}},
  tSkip:stopT,
  copyB:()=>{const data=JSON.stringify({app:'gym-log',v:1,hist,routines,bw});const done=m=>{$('bkmsg').textContent=m};
    try{navigator.clipboard.writeText(data).then(()=>done(T.copied),()=>{$('bk').value=data;$('bk').select();done(T.copyManual)})}catch{$('bk').value=data;$('bk').select();done(T.copyManual)}},
  importB:async()=>{let o;try{o=JSON.parse($('bk').value)}catch{}
    if(!o||o.app!=='gym-log'||!Array.isArray(o.hist)){$('bkmsg').textContent=T.badBackup;return}
    const ws=o.hist.filter(w=>w&&w.id&&isFinite(+w.start)).map(cleanW).filter(w=>!hist.some(h=>h.id===w.id));
    const rs=(Array.isArray(o.routines)?o.routines:[]).filter(r=>r&&r.id).map(cleanR).filter(r=>!routines.some(x=>x.id===r.id));
    const bs=(Array.isArray(o.bw)?o.bw:[]).filter(x=>x&&x.id&&+x.t&&+x.kg>0&&+x.kg<500).map(x=>({id:String(x.id).slice(0,40),t:+x.t,kg:+x.kg})).filter(x=>!bw.some(b=>b.id===x.id));
    for(const w of ws)await put('w',w);for(const r of rs)await put('r',r);for(const b of bs)await put('b',b);
    $('bkmsg').textContent=T.imported(ws.length+rs.length+bs.length);$('bk').value='';render()}
};
const IN={
  wname:el=>{cur.name=el.value;saveCur()},
  set:el=>{const d=el.dataset;cur.ex[d.i].sets[d.j][d.f]=el.value.replace(',','.').trim();saveCur()},
  exNote:el=>{cur.ex[el.dataset.i].note=el.value.slice(0,500);saveCur()},
  exRest:el=>{st.restBy[cur.ex[el.dataset.i].name]=+el.value;saveSt()},
  pq:drawPick,
  hq:el=>{hq=el.value;$('hlist').innerHTML=histList()},
  pex:el=>{progEx=el.value;render()},
  plw:el=>{$('plo').innerHTML=platesOut(el.value)},
  plb:el=>{st.bar=+el.value;saveSt();$('plo').innerHTML=platesOut($('plw').value)},
  sRest:el=>{st.rest=+el.value;saveSt()},
  sBar:el=>{st.bar=+el.value;saveSt()},
  sRange:el=>{st.range=RANGES[+el.value]||RANGES[1];saveSt()},
  sRem:el=>{if(/^\d\d:\d\d$/.test(el.value)){st.remT=el.value;saveSt();const g=$('gcal');if(g)g.innerHTML=gcalLinks([0,1,2,3,4,5,6].filter(d=>(st.plan[d]||[]).length))}}
};

/* ---------- wiring ---------- */
document.addEventListener('click',e=>{
  const el=e.target.closest('[data-act]');
  if(el&&!el.disabled&&ACT[el.dataset.act]){ACT[el.dataset.act](el.dataset,el);return}
  if(e.target.id==='m'){closeM();render()}
  if(!$('lmenu').hidden&&!e.target.closest('.lwrap'))langMenu(false);
});
document.addEventListener('input',e=>{const f=IN[e.target.dataset?.in];if(f)f(e.target)});
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&!$('lmenu').hidden){langMenu(false);$('hlang').focus();return}
  if(e.key==='Escape'&&mOpen){closeM();render();return}
  const t=e.target;
  if(e.key==='Enter'&&t.dataset?.in==='set'){e.preventDefault();const i=t.dataset.i,j=+t.dataset.j;
    const next=t.dataset.f==='w'?$(`r-${i}-${j}`):$(`c-${i}-${j}`);next?.focus()}
  if(e.key==='Enter'&&t.id==='pq'){e.preventDefault();ACT.pickNew()}
  if(e.key==='Enter'&&t.id==='bwv'){e.preventDefault();ACT.bwAdd()}
  if(e.key==='Enter'&&t.id==='vidIn'){e.preventDefault();ACT.vidSave()}
});
addEventListener('scroll',()=>document.documentElement.classList.toggle('scrolled',scrollY>6),{passive:true});
setInterval(()=>{const c=$('wclock');if(c&&cur)c.textContent=clock(Date.now()-cur.start)},1000);

function langMenu(open){const m=$('lmenu'),b=$('hlang');m.hidden=!open;b.setAttribute('aria-expanded',String(open));if(open)(m.querySelector('[aria-checked=true]')||m.querySelector('button'))?.focus({preventScroll:true})}
function applyLang(){
  T=TX[lang];const r=document.documentElement;r.lang=lang;r.dir=L1().dir;document.title=T.title;
  $('h1').textContent=T.title;$('t-now').textContent=T.now;$('t-lib').textContent=T.lib;$('t-hist').textContent=T.hist;$('t-stats').textContent=T.stats;
  $('hlcode').textContent={he:'עב',en:'EN',ru:'RU'}[lang];$('hlang').setAttribute('aria-label',T.language+': '+L1().n);$('hset').textContent=T.settings;
  $('lmenu').innerHTML=LANGS.map(l=>`<button role="menuitemradio" aria-checked="${l.k===lang}" data-act="setLang" data-l="${l.k}" lang="${l.k}" dir="${l.dir}"><span>${l.n}</span><small>${{he:'Hebrew',en:'English',ru:'Russian'}[l.k]}</small></button>`).join('');
  $('trest').textContent=T.rest;$('tskip').textContent=T.skip;$('toastu').textContent=T.undo;
  if(status)status=`<p class="sub">${T.saveFail}</p>`;
}

addEventListener('claude:export',e=>{const c=T.cols;e.detail.setRows('#view',hist.flatMap(w=>w.ex.map(x=>({[c[0]]:fmtD(w.start),[c[1]]:nm(w.name),[c[2]]:nm(x.name),[c[3]]:doneSets(x).map(s=>first(s.w,'0')+'×'+s.r).join(', ')}))))});

applyLang();
const hot=window.claude?.hot;
hot?.snapshot?.(()=>({tab,libG}));
const boot=d=>{if(d&&['now','lib','hist','stats'].includes(d.tab))tab=d.tab;if(d&&LIB[d.libG])libG=d.libG;render();if(tm)runT();wake()};
hot?.ready?hot.ready(boot):boot(hot?.data);
connect();
}
