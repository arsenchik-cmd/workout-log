'use strict';
/* HYPERIONX tests: the Phase 1 baseline (existing features) and Phase 2 regression tests (fixed bugs).
   Runs the app from this checkout in headless Chromium.
   Usage:  node tests/baseline.js            (all tests)
           node tests/baseline.js boot xss  (only the named tests)
   Needs:  Playwright with Chromium (require('playwright') must resolve). No network access is needed:
           Firebase and Google Fonts requests are blocked so tests never touch production data. The service-worker
           tests (offlineFallback, swUpgrade, oldBackup) cannot block requests (Playwright routing disables service
           workers), so there the page may request Google Fonts; Firebase is never loaded by them. */
const http=require('http'),fs=require('fs'),path=require('path');
const {chromium}=require('playwright');
const ROOT=path.resolve(__dirname,'..');
const TYPES={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.webmanifest':'application/manifest+json',
  '.png':'image/png','.glb':'model/gltf-binary','.wasm':'application/wasm','.task':'application/octet-stream'};
/* static server; s.root can be switched while running (used to replace the app version under a live page) */
function serve(root=ROOT){return new Promise(ok=>{const s=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p.endsWith('/'))p+='index.html';
  const R=s.root,f=path.join(R,p);if(!f.startsWith(R)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.writeHead(404);r.end();return}
  r.writeHead(200,{'Content-Type':TYPES[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(r)}).listen(0,'127.0.0.1',()=>ok(s));s.root=root})}

const DAY=864e5;
function seedHist(){const now=Date.now(),H=[];let id=0;
  for(let d=40;d>=1;d--){if(![0,2,4].includes(new Date(now-d*DAY).getDay()))continue;const t=now-d*DAY;
    H.push({id:'w'+(id++),name:'חזה',start:t,end:t+50*6e4,ex:[['לחיצת חזה במוט',70+(40-d)/4,5],['סקוואט',90+(40-d)/3,5],['חתירה במוט',60,8],['כפיפת מרפקים במוט',25,10]]
      .map(([n,w,r])=>({name:n,note:'',sets:[1,2,3].map(()=>({w:String(Math.round(w*2)/2),r:String(r),done:true,f:2}))}))})}
  return H.sort((a,b)=>b.start-a.start)}
const PROFILE={name:'A',sex:'m',age:27,h:178,w:80,act:2,goal:'bulk',diet:'all'};
const SEED=()=>({'gym.hist':seedHist(),'gym.profile':PROFILE,
  'gym.routines':[{id:'r1',name:'Push day',created:Date.now()-5*DAY,ex:['לחיצת חזה במוט','לחיצת כתפיים במוט']}],
  'gym.bw':[{id:'b1',t:Date.now()-36e5,kg:78.4},{id:'b2',t:Date.now()-9*DAY,kg:79.1}],
  'gym.meas':[{id:'m0',t:Date.now()-30*DAY,v:{chest:101,arm:37,waist:86,hips:98}}]});

let BASE='',browser=null;
async function page(o={}){
  const ctx=await browser.newContext({viewport:{width:o.w||390,height:o.h||844},colorScheme:o.scheme||'dark',permissions:o.perm||[],
    ...(o.ctx||{})});
  if(!o.sw)await ctx.route(/firebase|googleapis|gstatic|youtube/,r=>r.abort());
  if(o.quota)await ctx.addInitScript(QUOTA);
  const data=o.data===undefined?SEED():o.data;
  await ctx.addInitScript(([lang,data,extra])=>{if(location.protocol==='about:'||sessionStorage.__seeded)return;sessionStorage.__seeded=1;localStorage.clear();
    localStorage.setItem('gym.lang',JSON.stringify(lang));for(const k in data)localStorage.setItem(k,JSON.stringify(data[k]));Object.assign(window,extra||{})},[o.lang||'he',data||{},o.win]);
  const p=await ctx.newPage();p.errors=[];p.on('pageerror',e=>p.errors.push(e.message));
  p.on('console',m=>{if(m.type()==='error'&&!/net::ERR|Failed to load resource|firebase|ERR_FAILED/i.test(m.text()))p.errors.push('console: '+m.text())});
  await p.goto((o.base||BASE)+'/index.html');await p.waitForTimeout(1000);p.ctx=ctx;return p}
/* Simulated storage limit: window.__failKeys = [keys] makes writes of just those keys fail. Once window.__quota is set, a localStorage write that would push the total past it throws
   QuotaExceededError, exactly like a full phone. window.__lsFail counts refused writes. */
const QUOTA=`(()=>{const P=Storage.prototype,set=P.setItem;window.__lsFail=0;
  P.setItem=function(k,v){if(this===window.localStorage&&(window.__failKeys||[]).includes(k)){window.__lsFail++;throw new DOMException('quota','QuotaExceededError')}
    if(this===window.localStorage&&window.__quota){let t=0;for(let i=0;i<this.length;i++){const kk=this.key(i);if(kk!==k)t+=kk.length+(this.getItem(kk)||'').length}
    if(t+k.length+String(v).length>window.__quota){window.__lsFail++;throw new DOMException('quota','QuotaExceededError')}}return set.call(this,k,v)}})()`;
const fillStorage=(p,margin=0)=>p.evaluate(m=>{let t=0;for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);t+=k.length+localStorage.getItem(k).length}window.__quota=t+m},margin);
const finish=async p=>{await click(p,'[data-act=finish]');await wait(p,500);const y=await p.$('[data-act=askY]');if(y)await y.evaluate(x=>x.click());await wait(p,1000)};
const sheetTitle=p=>p.$eval('#m.on h2',x=>x.textContent).catch(()=>'');
const backupFile=async(p,sel)=>{const [dl]=await Promise.all([p.waitForEvent('download'),click(p,sel)]);return JSON.parse(fs.readFileSync(await dl.path(),'utf8'))};
const restore=async(p,o)=>{await click(p,'#hset');await wait(p,600);await p.fill('#bk',JSON.stringify(o));await click(p,'[data-act=importB]');await wait(p,800);await p.keyboard.press('Escape');await wait(p,300)};
const ids=H=>H.map(w=>w.id),dupes=H=>ids(H).length-new Set(ids(H)).size;
const store=(p,k)=>p.evaluate(k=>JSON.parse(localStorage.getItem(k)),k);
const bkImp=async(p,text,viaEval)=>{if(!(await p.$('#m.on #bk'))){await click(p,'#hset');await wait(p,600)}
  await p.evaluate(t=>{const b=document.querySelector('#bk');b.value=t},text);await click(p,'[data-act=importB]');await wait(p,700)};
const bkMsg=p=>p.evaluate(()=>document.querySelector('#bkmsg')?.textContent||'');
const snap=p=>p.evaluate(()=>JSON.stringify(Object.keys(localStorage).filter(k=>!/^gym\.(lastBk|map|mapSide|stsub)$/.test(k)).sort().map(k=>[k,localStorage.getItem(k)])));
const swReady=async p=>{await p.evaluate(()=>navigator.serviceWorker.ready);await p.reload();await p.waitForTimeout(1200);
  assert(await p.evaluate(()=>!!navigator.serviceWorker.controller),'service worker does not control the page')};
const CUR=(n=3,done=0)=>({id:'cur1',name:'Today',start:Date.now()-18e5,ex:[{name:'לחיצת חזה במוט',note:'',sets:Array.from({length:n},(_,i)=>({w:'80',r:'5',done:i<done}))}]});
let OLD=null;/* checkout of the production baseline, for upgrade and backup-format tests */
function oldTree(){if(OLD)return OLD;const os=require('os'),{execSync}=require('child_process');OLD=fs.mkdtempSync(path.join(os.tmpdir(),'hx-v73-'));
  execSync(`git archive checkpoint/v73-baseline -- . ':!js/vendor/mp' ':!docs' | tar -x -C "${OLD}"`,{cwd:ROOT,shell:'/bin/bash'});return OLD}
const wait=(p,ms=400)=>p.waitForTimeout(ms);
const click=(p,sel)=>p.$eval(sel,x=>x.click());
function assert(c,msg){if(!c)throw new Error(msg)}

const TESTS={
  /* Every tab renders in every language, theme and width with no script errors and no sideways scroll. */
  async boot(){const out=[];
    for(const lang of['he','en','ru'])for(const [scheme,w] of [['dark',360],['light',390],['dark',1280]]){
      const p=await page({lang,scheme,w});
      for(const t of['now','pg','lib','me','stats']){await click(p,'#t-'+t);await wait(p,350);
        const r=await p.evaluate(()=>({len:document.getElementById('view').children.length,ov:document.documentElement.scrollWidth-innerWidth}));
        assert(r.len>0,`${lang}/${w}: tab ${t} is empty`);if(r.ov>2)out.push(`${lang}/${scheme}/${w}: tab ${t} is ${r.ov}px wider than the screen`)}
      await click(p,'#hmenu');await wait(p);assert(await p.$('#nav.on, #nav:not([hidden])'),'menu did not open');await p.keyboard.press('Escape');await wait(p,300);
      await click(p,'#hset');await wait(p);assert(await p.$('#m.on'),'settings did not open');await p.keyboard.press('Escape');await wait(p,300);
      assert(!p.errors.length,`${lang}/${scheme}/${w}: ${p.errors.join(' | ')}`);await p.ctx.close()}
    return out},
  /* Loading the app and visiting every screen must not change or drop saved data. */
  async dataPreserved(){const seed=SEED(),p=await page({data:seed});
    for(const t of['now','pg','lib','me','stats','now'])await click(p,'#t-'+t),await wait(p,300);
    await p.reload();await wait(p,1000);
    const got=await p.evaluate(ks=>Object.fromEntries(ks.map(k=>[k,JSON.parse(localStorage.getItem(k))])),Object.keys(seed));
    const norm=v=>Array.isArray(v)?JSON.stringify([...v].sort((a,b)=>String(a.id).localeCompare(String(b.id)))):JSON.stringify(v);
    for(const k in seed)assert(norm(got[k])===norm(seed[k]),`${k} changed after load: ${norm(got[k]).slice(0,120)}`);
    assert(!p.errors.length,p.errors.join(' | '));await p.ctx.close()},
  /* Repeat a past workout, complete every set, finish: one more workout in history, nothing in progress. */
  async workout(){const p=await page();const n0=await p.evaluate(()=>JSON.parse(localStorage.getItem('gym.hist')).length);
    await click(p,'.hiscta');await wait(p,700);await click(p,'.hw [data-act=repeat]');await wait(p,800);
    assert(await p.evaluate(()=>!!JSON.parse(localStorage.getItem('gym.cur'))),'workout did not start');
    for(let i=0;i<40;i++){const L=await p.$$('[data-act=done]:not(.on)');if(!L.length)break;await L[0].evaluate(x=>x.click());await wait(p,40)}
    await click(p,'[data-act=finish]');await wait(p,500);const y=await p.$('[data-act=askY]');if(y){await y.evaluate(x=>x.click());await wait(p,1500)}
    const r=await p.evaluate(()=>({n:JSON.parse(localStorage.getItem('gym.hist')).length,cur:JSON.parse(localStorage.getItem('gym.cur'))}));
    assert(r.n===n0+1,`history ${n0} -> ${r.n}`);assert(!r.cur,'a workout is still in progress');assert(!p.errors.length,p.errors.join(' | '));await p.ctx.close()},
  /* Profile, food search, logging an amount, the suggested menu. */
  async nutrition(){const p=await page({data:{}});await click(p,'#t-me');await wait(p,700);
    await click(p,'.pfsetup [data-act=profEdit]');await wait(p,500);
    await p.fill('#pf-age','27');await p.fill('#pf-h','178');await p.fill('#pf-w','80');await click(p,'[data-act=pfSet][data-f=goal][data-v=bulk]');await click(p,'[data-act=pfSave]');await wait(p,800);
    const target=await p.$eval('.kin span',x=>x.textContent);assert(/\d/.test(target),'no calorie target: '+target);
    await click(p,'[data-act=fAdd][data-m=b]');await wait(p,500);await p.type('#fq','שיבו',{delay:20});await wait(p,400);
    assert((await p.$$('.fdrow')).length>0,'food search found nothing');await click(p,'.fdrow');await wait(p,500);await click(p,'[data-act=amSave]');await wait(p,800);
    const eaten=+(await p.$eval('.kin b',x=>x.textContent)).replace(/\D/g,'');assert(eaten>0,'food was not logged');
    await click(p,'[data-act=fMenu]');await wait(p,600);assert(await p.$('.mtot'),'suggested menu did not open');assert(!p.errors.length,p.errors.join(' | '));await p.ctx.close()},
  /* Switching to lbs changes what is shown, never what is stored. */
  async units(){const p=await page();const before=await p.evaluate(()=>localStorage.getItem('gym.hist'));
    await click(p,'#hset');await wait(p,600);await click(p,'[data-act=setUnit][data-u=lb]');await wait(p,500);await p.keyboard.press('Escape');await wait(p,300);
    await click(p,'#t-stats');await wait(p,600);const txt=await p.$eval('#view',x=>x.innerText);
    assert(/lbs?/i.test(txt),'no lbs shown on the stats tab');
    assert(await p.evaluate(()=>localStorage.getItem('gym.hist'))===before,'stored workouts changed when switching units');
    await click(p,'#hset');await wait(p,600);await click(p,'[data-act=setUnit][data-u=kg]');await wait(p,300);assert(!p.errors.length,p.errors.join(' | '));await p.ctx.close()},
  /* Copy a backup on one device, restore it on an empty one. */
  async backup(){const p=await page({perm:['clipboard-read','clipboard-write']});await click(p,'#hset');await wait(p,600);
    await click(p,'[data-act=copyB]');await wait(p,600);
    const text=await p.evaluate(()=>navigator.clipboard.readText().catch(()=>'')).catch(()=>'')||await p.$eval('#bk',x=>x.value).catch(()=>'');
    let o=null;try{o=JSON.parse(text)}catch{}assert(o&&o.app==='gym-log'&&o.hist.length>0,'backup text is not a valid backup');await p.ctx.close();
    const q=await page({data:{}});await click(q,'#hset');await wait(q,600);await q.fill('#bk',text);await click(q,'[data-act=importB]');await wait(q,800);
    const n=await q.evaluate(()=>JSON.parse(localStorage.getItem('gym.hist')||'[]').length);assert(n===o.hist.length,`restored ${n} of ${o.hist.length} workouts`);
    assert(!q.errors.length,q.errors.join(' | '));await q.ctx.close()},
  /* Recovery map: tap a muscle, flip to the back, the side is remembered. */
  async bodyMap(){const p=await page();const b=await (await p.$('.bm-f')).boundingBox();
    await p.evaluate(()=>document.querySelector('.mapcard').scrollIntoView());await wait(p,300);
    const box=await (await p.$('.bm-f')).boundingBox();await p.mouse.click(box.x+box.width*.42,box.y+box.height*.25);await wait(p,300);
    const tip=await p.textContent('.bmtip');assert(/%/.test(tip),'muscle tap shows no status: '+tip);
    await click(p,'.bmsd button[data-s=b]');await wait(p,900);await p.reload();await wait(p,1000);
    assert(await p.$('.bmfl.bk'),'back side not remembered');assert(!p.errors.length,p.errors.join(' | '));await p.ctx.close()},
  /* An exercise demo opens and draws the 3D model (software WebGL). */
  async demo3d(){const p=await page();await click(p,'#t-lib');await wait(p,600);
    await p.evaluate(()=>{document.body.insertAdjacentHTML('beforeend','<button id="__d" data-act="demo" data-n="סקוואט"></button>');document.getElementById('__d').click()});
    await p.waitForFunction(()=>typeof G3!=='undefined'&&G3&&G3.ren.domElement.isConnected,null,{timeout:30000}).catch(()=>{});
    const ok=await p.evaluate(()=>typeof G3!=='undefined'&&!!G3&&G3.ren.domElement.isConnected);assert(ok,'3D demo did not render');
    assert(!p.errors.length,p.errors.join(' | '));await p.ctx.close()},
  /* The camera spotter opens on a workout exercise, locks the page behind, and closes cleanly. */
  async spotter(){const cur={start:Date.now()-6e5,ex:[{name:'סקוואט',sets:[{w:'60',r:'',done:false}]}]};
    const p=await page({data:{...SEED(),'gym.cur':cur},perm:['camera']});
    await click(p,'[data-act=spot]');await wait(p,1500);assert(await p.$('#spot'),'spotter did not open');
    await p.keyboard.press('Escape');await wait(p,500);assert(!await p.$('#spot:not([hidden])'),'spotter did not close');
    assert(!p.errors.length,p.errors.join(' | '));await p.ctx.close()},
  /* Text the user typed (or a restored backup) is shown as text, never run as markup. */
  async xss(){const X='<img src=x onerror="window.__xss=(window.__xss||0)+1">';
    const H=seedHist();H[0].name='W'+X;H[0].ex[0].note='N'+X;
    const data={...SEED(),'gym.hist':H,'gym.routines':[{id:'r1',name:'R'+X,created:Date.now(),ex:['סקוואט']}],'gym.profile':{...PROFILE,name:'P'+X},
      'gym.cur':{start:Date.now()-6e5,name:'C'+X,ex:[{name:'סקוואט',note:'E'+X,sets:[{w:'60',r:'5',done:false}]}]}};
    const p=await page({data});for(const t of['now','pg','lib','me','stats','now'])await click(p,'#t-'+t),await wait(p,350);
    await click(p,'.hiscta').catch(()=>{});await wait(p,600);
    const n=await p.evaluate(()=>window.__xss||0);assert(n===0,`injected markup ran ${n} time(s)`);await p.ctx.close()},
  /* Static checks: the offline file list exists, and every language has the same text keys. */
  /* QA report (staging gym-v77): one bench press set of 50 kg x 10 showed readiness 92%, "Full recovery" and a high-intensity tip while chest was 58%.
     The status and tip must not claim full recovery while any muscle is still recovering. The scores themselves (overall average and per muscle) must not change. */
  async readinessConsistent(){
    const one=(ago,sets)=>({id:'q1',name:'Push',start:Date.now()-ago-20*6e4,end:Date.now()-ago,ex:[{name:'לחיצת חזה במוט',note:'',sets:Array.from({length:sets},()=>({w:'50',r:'10',done:true}))}]});
    const big=()=>({id:'q2',name:'Full',start:Date.now()-70*6e4,end:Date.now()-6e4,ex:['לחיצת חזה במוט','סקוואט','חתירה במוט','לחיצת כתפיים במוט','כפיפת מרפקים במוט','פשיטת מרפקים בפולי','דדליפט רומני','מתח']
      .map(n=>({name:n,note:'',sets:Array.from({length:5},()=>({w:'40',r:'10',done:true}))}))});
    for(const lang of['he','en','ru'])for(const [name,w,want] of [['one set just now',one(6e4,1),1],['one set 5 days ago',one(5*DAY,1),0],['full-body session just now',big(),2]]){
      const p=await page({lang,data:{'gym.hist':[w],'gym.profile':PROFILE}});await click(p,'#t-now');await wait(p,400);
      /* values as the user sees them: the recovery figure's label lists every muscle with its %, in order from least recovered */
      const r=await p.evaluate(()=>{const L=document.querySelector('svg.bm-f')?.getAttribute('aria-label')||'',v=[...L.matchAll(/(\d+)%/g)].map(m=>+m[1]);
        return{v,avg:v.length?Math.round(v.reduce((a,b)=>a+b,0)/v.length):null,low:v.filter(x=>x<90),
        n:document.querySelector('.dash .rdn')?.textContent,st:document.querySelector('.dash .rdst')?.textContent,tip:document.querySelector('.dash .rdft')?.textContent}});
      const X=await p.evaluate(l=>TX[l],lang).catch(()=>null);
      const tag=`${lang}, ${name}:`;
      assert(r.v.length===14,`${lang}, ${name}: recovery figure lists ${r.v.length} muscles, expected 14`);
      assert(X&&X.hRdSt,`${lang}: no text table`);r.S=X.hRdSt;r.P=X.hRdTip;assert(r.n===String(r.avg),`${tag} shown readiness ${r.n} is not the muscle average ${r.avg}`);
      if(r.low.length){assert(r.st!==r.S[0],`${tag} says "${r.st}" while ${r.low.length} muscles still recovering (lowest ${r.v[0]}%)`);
        assert(r.tip!==r.P[0],`${tag} recommends "${r.tip}" while ${r.low.length} muscles are still recovering`)}
      assert(r.st===r.S[want]&&r.tip===r.P[want],`${tag} expected "${r.S[want]}" / "${r.P[want]}", got "${r.st}" / "${r.tip}" (avg ${r.avg}, below 90%: ${r.low.join(', ')||'none'})`);
      if(name==='one set just now')assert(r.avg>=85&&r.low.length===3&&r.v[0]<70,`${tag} scenario not reproduced: avg ${r.avg}, below 90%: ${r.low.join(', ')}`);
      assert(!p.errors.length,`${tag} ${p.errors.join(' | ')}`);await p.ctx.close()}},
  /* Phase 3B active workout: the current-set card, its steppers and the Done set button drive the same workout data as the set table. */
  async workoutCard(){
    const EX2=(sg)=>({id:'cw1',name:'Push A',start:Date.now()-20*6e4,ex:[
      {name:'לחיצת חזה במוט',note:'',...(sg?{sg:'s1'}:{}),sets:[{w:'70',r:'8',done:true},{w:'',r:'',done:false},{w:'',r:'',done:false}]},
      {name:'לחיצת כתפיים במוט',note:'',...(sg?{sg:'s1'}:{}),sets:[{w:'',r:'',done:false},{w:'',r:'',done:false}]}]});
    const S=p=>p.evaluate(()=>{const c=JSON.parse(localStorage.getItem('gym.cur'));const q=s=>document.querySelector(s);return{c,set:q('.cw .cwset')?.textContent,name:q('.cw .hx-title')?.textContent,
      w:q('#cw-w')?.value,wph:q('#cw-w')?.placeholder,r:q('#cw-r')?.value,ij:[q('#cw-w')?.dataset.i,q('#cw-w')?.dataset.j].join(','),chips:[...document.querySelectorAll('.cwchip')].map(x=>x.textContent.trim()),
      dock:q('#dock')?.hidden?'':q('#dock').textContent.trim(),timer:q('#timer')?.classList.contains('on'),prog:q('.cwp span')?.textContent,next:[...document.querySelectorAll('.cwup b')].map(x=>x.textContent)}});
    for(const lang of['he','en','ru']){const X=await (async()=>{const p=await page({lang,w:lang==='ru'?360:390,h:lang==='ru'?740:844,data:{'gym.hist':seedHist(),'gym.profile':PROFILE,'gym.cur':EX2(false)}});return p})();const p=X,tag=lang+':';
      /* expected texts, built in the page (text functions cannot be passed out) */
      const L=await p.evaluate(l=>{const t=TX[l];return{s23:t.gmSetOf(2,3),s33:t.gmSetOf(3,3),d1:t.wcDone(1),d2:t.wcDone(2),finish:t.finish,gmAll:t.gmAll,needReps:t.needReps}},lang);
      let r=await S(p);
      /* the card shows the first set that is not done, in performed order */
      assert(r.ij==='0,1'&&r.set===L.s23,`${tag} card should show bench set 2 of 3, shows ${r.ij} "${r.set}"`);
      assert(r.chips.length===1&&r.chips[0].includes('70')&&r.chips[0].includes('8'),`${tag} done-set chip missing: ${r.chips}`);
      assert(r.dock.includes(L.d2),`${tag} dock should say "${L.d2}", says "${r.dock}"`);
      assert(r.next.length===1,`${tag} next up should list the shoulder press, lists ${r.next}`);
      /* steppers: barbell step 2.5 kg from the suggested value, reps step 1, never below zero; the set table shows the same value */
      const w0=+String(r.w||r.wph).replace(',','.');
      await click(p,'.cw [data-act=cwStep][data-f=w][data-d="1"]');await click(p,'.cw [data-act=cwStep][data-f=w][data-d="1"]');await click(p,'.cw [data-act=cwStep][data-f=w][data-d="-1"]');
      r=await S(p);assert(Math.abs(+r.c.ex[0].sets[1].w-(w0+2.5))<1e-6,`${tag} weight stepper: expected ${w0+2.5} kg stored, got ${r.c.ex[0].sets[1].w}`);
      assert(await p.$eval('#w-0-1',x=>x.value)===r.w,`${tag} set table does not show the stepped weight`);
      for(let k=0;k<12;k++)await click(p,'.cw [data-act=cwStep][data-f=r][data-d="-1"]');
      r=await S(p);assert(r.c.ex[0].sets[1].r==='0',`${tag} reps went below zero: ${r.c.ex[0].sets[1].r}`);
      for(let k=0;k<6;k++)await click(p,'.cw [data-act=cwStep][data-f=r][data-d="1"]');
      r=await S(p);assert(r.c.ex[0].sets[1].r==='6'&&await p.$eval('#r-0-1',x=>x.value)==='6',`${tag} reps stepper: expected 6, got ${r.c.ex[0].sets[1].r}`);
      /* typing: the card field and the table field write the same set */
      await p.fill('#cw-w','77.5');r=await S(p);assert(r.c.ex[0].sets[1].w==='77.5'&&await p.$eval('#w-0-1',x=>x.value)==='77.5',`${tag} typed weight not stored or not mirrored`);
      await p.fill('#r-0-1','7');r=await S(p);assert(r.c.ex[0].sets[1].r==='7'&&r.r==='7',`${tag} table reps not mirrored in the card (${r.r})`);
      /* validation: 0 reps is refused by the same rule as the table */
      await p.fill('#cw-r','0');await click(p,'#dkdone');await wait(p,300);r=await S(p);
      assert(!r.c.ex[0].sets[1].done,`${tag} a set with 0 reps was marked done`);
      await p.fill('#cw-r','7');
      /* Done set from the dock: set saved as done, rest timer starts, card moves on, chip added */
      await click(p,'#dkdone');await wait(p,400);r=await S(p);
      assert(r.c.ex[0].sets[1].done&&r.c.ex[0].sets[1].w==='77.5'&&r.c.ex[0].sets[1].r==='7',`${tag} Done set did not save 77.5 × 7 as done`);
      assert(r.timer,`${tag} rest timer did not start after Done set`);
      /* the rest timer bar fits: no item overlaps the next (Russian labels are the longest) */
      const ov=await p.evaluate(()=>{const box=e=>{if(e.tagName==='STRONG'||e.tagName==='SPAN'){const g=document.createRange();g.selectNodeContents(e);return g.getBoundingClientRect()}return e.getBoundingClientRect()};
        const R=[...document.querySelectorAll('#timer .row>*')].filter(e=>getComputedStyle(e).display!=='none').map(box).sort((a,b)=>a.left-b.left);
        for(let k=1;k<R.length;k++)if(R[k].left<R[k-1].right-1)return k;return 0});
      assert(!ov,`${tag} rest timer items overlap (item ${ov})`);
      assert(r.ij==='0,2'&&r.set===L.s33&&r.chips.length===2,`${tag} card did not move to set 3 (${r.ij}, "${r.set}", chips ${r.chips.length})`);
      /* editing an earlier set: its chip focuses that set in the table; the edit is stored */
      await p.evaluate(()=>{const b=document.querySelector('[data-act=tSkip]');b&&b.click()});
      await click(p,'.cwchip');await wait(p,500);
      assert(await p.evaluate(()=>document.activeElement?.id)==='w-0-0',`${tag} chip did not open set 1 for editing`);
      await p.fill('#w-0-0','72.5');r=await S(p);assert(r.c.ex[0].sets[0].w==='72.5',`${tag} earlier set edit not stored`);
      /* empty fields: Done set uses the shown suggestion, like the table */
      await p.evaluate(()=>{const b=document.querySelector('[data-act=tSkip]');b&&b.click()});await click(p,'#dkdone');await wait(p,400);r=await S(p);
      assert(r.c.ex[0].sets[2].done&&+r.c.ex[0].sets[2].r>0,`${tag} empty set was not completed from the suggestion`);
      assert(r.ij==='1,0'&&r.dock.includes(L.d1),`${tag} card should move to the shoulder press set 1 (${r.ij}, dock "${r.dock}")`);
      /* reload: the open workout and the card position survive */
      await p.reload();await wait(p,1000);r=await S(p);assert(r.ij==='1,0'&&r.c.ex[0].sets.filter(x=>x.done).length===3,`${tag} after reload card shows ${r.ij}`);
      /* all sets done: card says so, the dock offers Finish, finishing saves the workout */
      /* no history for this exercise, so no suggested reps: Done set asks for reps (same rule as the table) */
      await click(p,'#dkdone');await wait(p,300);r=await S(p);
      assert(!r.c.ex[1].sets[0].done&&await p.evaluate(()=>document.getElementById('toastm')?.textContent)===L.needReps,`${tag} empty set without a suggestion should ask for reps`);
      for(let k=0;k<2;k++){await p.evaluate(()=>{const b=document.querySelector('[data-act=tSkip]');b&&b.click()});await p.fill('#cw-w','40');await p.fill('#cw-r','10');await click(p,'#dkdone');await wait(p,400)}
      r=await S(p);assert(await p.$('.cwall')&&r.dock===L.finish,`${tag} after the last set expected "${L.gmAll}" and a Finish dock, dock "${r.dock}"`);
      const n0=(await store(p,'gym.hist')).length;await p.evaluate(()=>{const b=document.querySelector('[data-act=tSkip]');b&&b.click()});
      await click(p,'#dkfin');await wait(p,500);const y=await p.$('[data-act=askY]');if(y){await y.evaluate(x=>x.click());await wait(p,1200)}
      assert((await store(p,'gym.hist')).length===n0+1&&!(await store(p,'gym.cur')),`${tag} Finish from the dock did not save the workout`);
      assert(!p.errors.length,`${tag} ${p.errors.join(' | ')}`);await p.ctx.close()}
    /* superset (round-robin: bench 1, shoulder 1, bench 2, shoulder 2 ...): the card follows that order; rest starts only at the end of a round */
    {const p=await page({lang:'en',w:390,data:{'gym.hist':seedHist(),'gym.profile':PROFILE,'gym.cur':EX2(true)}});let r=await S(p);
      assert(r.ij==='1,0',`superset: bench set 1 is done, so the card should show shoulder press set 1, shows ${r.ij}`);
      await p.fill('#cw-w','40');await p.fill('#cw-r','10');await click(p,'#dkdone');await wait(p,400);r=await S(p);
      assert(r.ij==='0,1'&&r.timer,`superset: after the round the card should show bench set 2 and the rest should start (${r.ij}, timer ${r.timer})`);
      await p.evaluate(()=>{const b=document.querySelector('[data-act=tSkip]');b&&b.click()});await click(p,'#dkdone');await wait(p,400);r=await S(p);
      assert(r.ij==='1,1'&&!r.timer,`superset: after bench set 2 the card should go straight to shoulder press set 2 with no rest (${r.ij}, timer ${r.timer})`);
      await p.ctx.close()}
    /* pounds: the stepper moves 5 lb, the set is still stored in kg */
    {const p=await page({lang:'en',w:390,data:{'gym.hist':seedHist(),'gym.profile':PROFILE,'gym.cur':EX2(false)}});
      await click(p,'#hset');await wait(p,600);await click(p,'[data-act=setUnit][data-u=lb]');await wait(p,500);await p.keyboard.press('Escape');await wait(p,300);
      await p.fill('#cw-w','100');await click(p,'.cw [data-act=cwStep][data-f=w][data-d="1"]');const r=await S(p);
      assert(r.w==='105'&&Math.abs(+r.c.ex[0].sets[1].w-105/2.20462)<0.01,`lb: expected 105 lb shown and ${(105/2.20462).toFixed(2)} kg stored, got ${r.w} / ${r.c.ex[0].sets[1].w}`);
      await click(p,'#hset');await wait(p,600);await click(p,'[data-act=setUnit][data-u=kg]');await wait(p,300);await p.ctx.close()}
    /* desktop: no dock, the card's own Done set button works; gym mode still opens */
    {const p=await page({lang:'he',w:1280,h:900,data:{'gym.hist':seedHist(),'gym.profile':PROFILE,'gym.cur':EX2(false)}});
      assert(await p.evaluate(()=>getComputedStyle(document.getElementById('dock')).display==='none'&&getComputedStyle(document.querySelector('.cwdone')).display!=='none'),'1280: dock should be hidden and the card button shown');
      await click(p,'.cwdone');await wait(p,400);const r=await S(p);assert(r.c.ex[0].sets[1].done&&r.ij==='0,2','1280: card Done set did not complete the set');
      await click(p,'[data-act=gm]');await wait(p,500);assert(await p.evaluate(()=>!document.getElementById('gym').hidden),'gym mode did not open');
      assert(!p.errors.length,p.errors.join(' | '));await p.ctx.close()}},
  /* QA-2 (gym-v79): editing a done set must update its chip, the header volume/sets and the PR badge at once, while typing keeps focus */
  async qaEditSync(){
    const CUR={id:'q2',name:'Push A',start:Date.now()-15*6e4,ex:[{name:'לחיצת חזה במוט',note:'',sets:[{w:'52.5',r:'9',done:true},{w:'',r:'',done:false},{w:'',r:'',done:false}]}]};
    const S=p=>p.evaluate(()=>({chip:document.querySelector('.cwchip[data-i="0"][data-j="0"]')?.textContent.trim(),vol:document.getElementById('wvol')?.textContent.replace(/\D/g,''),
      sets:document.getElementById('wsets')?.textContent.trim(),act:document.activeElement?.id,val:document.getElementById('w-0-0')?.value,badge:!!document.getElementById('w-0-0')?.closest('tr').querySelector('.badge'),
      st:JSON.parse(localStorage.getItem('gym.cur')).ex[0].sets[0]}));
    for(const lang of['he','en','ru']){const p=await page({lang,w:390,data:{'gym.hist':seedHist(),'gym.profile':PROFILE,'gym.cur':CUR}}),tag=lang+':';
      let r=await S(p);assert(r.chip.includes('52.5 × 9')&&r.vol==='473'&&r.sets==='1',`${tag} start: chip "${r.chip}", volume ${r.vol}`);
      /* open the done set from its chip and retype the weight key by key, as on a phone */
      await click(p,'.cwchip');await wait(p,500);assert((await S(p)).act==='w-0-0',`${tag} chip did not focus the set`);
      await p.keyboard.press('Control+A');await p.keyboard.press('Backspace');
      for(const k of '55'){await p.keyboard.type(k);r=await S(p);assert(r.act==='w-0-0',`${tag} focus lost while typing (now on "${r.act}")`)}
      r=await S(p);assert(r.val==='55'&&r.st.w==='55',`${tag} typed weight not kept: field "${r.val}", stored "${r.st.w}"`);
      assert(r.chip.includes('55 × 9')&&!r.chip.includes('52.5'),`${tag} chip not updated after the edit: "${r.chip}"`);
      assert(r.vol==='495'&&r.sets==='1',`${tag} header volume not updated: ${r.vol} (expected 495)`);
      /* the caret stays where the person is typing: insert a digit in the middle */
      await p.evaluate(()=>document.getElementById('w-0-0').setSelectionRange(1,1));await p.keyboard.type('7');r=await S(p);assert(r.val==='575'&&r.act==='w-0-0',`${tag} caret moved during the update (field "${r.val}")`);
      /* above the best set: PR badge appears; back to normal: it goes */
      assert(r.badge,`${tag} PR badge missing for 575 kg`);
      await p.evaluate(()=>document.getElementById('w-0-0').setSelectionRange(2,2));await p.keyboard.press('Backspace');r=await S(p);
      assert(r.val==='55'&&!r.badge&&r.vol==='495',`${tag} PR badge or volume stale after correcting to 55 (badge ${r.badge}, volume ${r.vol})`);
      /* reps of the done set, typed in the table */
      await p.fill('#r-0-0','10');r=await S(p);assert(r.chip.includes('55 × 10')&&r.vol==='550',`${tag} reps edit: chip "${r.chip}", volume ${r.vol}`);
      /* same values after a refresh (the stored data was always right) */
      await p.reload();await wait(p,1000);r=await S(p);assert(r.chip.includes('55 × 10')&&r.vol==='550'&&r.st.w==='55'&&r.st.r==='10',`${tag} after refresh: chip "${r.chip}", volume ${r.vol}`);
      assert(!p.errors.length,`${tag} ${p.errors.join(' | ')}`);await p.ctx.close()}},
  /* QA-3 (gym-v79): after Done set the rest timer must not cover the card's weight/reps controls or the Done set button, on narrow and short phones */
  async qaRestTimerClear(){
    const CUR={id:'q3',name:'Push A',start:Date.now()-15*6e4,ex:[{name:'לחיצת חזה במוט',note:'',sets:[{w:'72.5',r:'8',done:true},{w:'72.5',r:'8',done:false},{w:'',r:'',done:false},{w:'',r:'',done:false}]},
      {name:'לחיצת כתפיים במוט',note:'',sets:[{w:'',r:'',done:false},{w:'',r:'',done:false}]}]};
    for(const[w,h]of[[320,568],[360,640],[360,740],[390,664],[390,844]])for(const lang of['he','en','ru']){
      const p=await page({lang,w,h,data:{'gym.hist':seedHist(),'gym.profile':PROFILE,'gym.cur':CUR}}),tag=`${lang} ${w}×${h}:`;
      await click(p,'#dkdone');await wait(p,1100);
      const g=await p.evaluate(()=>{const R=s=>document.querySelector(s)?.getBoundingClientRect(),f=R('#cwc .cwf'),t=R('#timer'),d=R('#dock'),hd=R('header');
        return{on:document.getElementById('timer').classList.contains('on'),f:f&&[f.top,f.bottom],t:t&&[t.top,t.bottom],d:d&&[d.top,d.bottom],hd:hd.bottom,set:document.querySelector('.cw .cwset')?.textContent}});
      assert(g.on,`${tag} rest timer did not start`);
      assert(g.set&&g.f,`${tag} card missing after Done set`);
      assert(g.f[0]>=g.hd-1,`${tag} weight/reps controls under the header (top ${g.f[0]|0}, header ${g.hd|0})`);
      assert(g.f[1]<=g.t[0]+1,`${tag} rest timer covers the weight/reps controls (controls end ${g.f[1]|0}, timer starts ${g.t[0]|0})`);
      assert(g.t[1]<=g.d[0]+1,`${tag} rest timer covers the Done set dock`);
      assert(!p.errors.length,`${tag} ${p.errors.join(' | ')}`);await p.ctx.close()}},
  /* Phase 3B step 5 (Home): today's suggestion agrees with muscle recovery, and planned workouts and free choice are kept */
  async homeRecoverySuggestion(){
    const now=Date.now(),dow=new Date().getDay();
    const push=(t,id='p1')=>({id,name:'דחיפה (Push)',start:t,end:t+40*6e4,ex:[{name:'לחיצת חזה במוט',note:'',sets:[1,2,3,4].map(()=>({w:'70',r:'8',done:true}))},{name:'לחיצת חזה בשיפוע עליון',note:'',sets:[1,2,3].map(()=>({w:'50',r:'10',done:true}))}]});
    const H=t=>({h:document.querySelector('.hxtoday .sst')?.textContent,ey:document.querySelector('.hxtoday .hxey')?.textContent,warn:document.querySelector('.hxtoday .rwarn')?.textContent||'',
      alt:document.querySelector('.hxtoday .slink')?.getAttribute('data-act'),co:document.querySelector('.dash .cocta')?.textContent||'',st:document.querySelector('.dash .rdst')?.textContent});
    for(const lang of['he','en','ru']){const tag=lang+':';
      const L=await (async()=>{const p=await page({lang,data:{}});const r=await p.evaluate(l=>{const t=TX[l];return{fresh:t.hxFresh,repeat:t.repeat,full:t.hRdSt[0],chest:MN[l]?.ch||null,pull:null,split:t.split,why:t.hxFreshWhy('§',1).split('§')[1].split('1')[0].trim()}},lang);await p.ctx.close();return r})();
      /* A. the QA scenario: a push session just now, no program and no weekly plan. Home must not offer to repeat it. */
      {const p=await page({lang,data:{'gym.hist':[push(now-36e5)],'gym.profile':PROFILE,'gym.settings':{plan:{}}}});const r=await p.evaluate(H);
        assert(r.ey.includes(L.fresh),`${tag} A: expected a fresh-muscles suggestion, eyebrow "${r.ey}"`);
        assert(!/push|דחיפה|жим/i.test(r.h),`${tag} A: still suggests repeating the push session ("${r.h}")`);
        assert(r.warn&&/\d+%/.test(r.warn),`${tag} A: the reason (recovering muscle and %) is not shown: "${r.warn}"`);
        assert(r.st!==L.full,`${tag} A: readiness says full recovery right after the session`);
        /* the coach either names the same session, or (session already logged today) says today's workout is done */
        const done=await p.evaluate(l=>TX[l].coB_done.h,lang);
        assert(r.co.includes(r.h)||r.co.includes(done),`${tag} A: the coach line names a different session than the today card ("${r.co}" vs "${r.h}")`);
        /* free choice: repeating the last workout is one tap away and still works */
        assert(r.alt==='repeat',`${tag} A: no "repeat last workout" option`);
        await click(p,'.hxtoday .slink');await wait(p,700);let c=await store(p,'gym.cur');
        assert(c&&c.ex.map(e=>e.name).join()==='לחיצת חזה במוט,לחיצת חזה בשיפוע עליון',`${tag} A: repeat option did not start the last workout`);
        await p.evaluate(()=>{localStorage.removeItem('gym.cur')});await p.reload();await wait(p,900);
        /* Start (dock) starts the suggested fresh session */
        const sugg=await p.evaluate(()=>document.querySelector('.hxtoday .hxex')?.textContent);await click(p,'#dock button');await wait(p,700);c=await store(p,'gym.cur');
        assert(c&&c.ex.length&&!c.ex.some(e=>/לחיצת חזה/.test(e.name)),`${tag} A: Start did not start the fresh session (${c&&c.ex.map(e=>e.name)})`);
        assert(!p.errors.length,`${tag} ${p.errors.join(' | ')}`);await p.ctx.close()}
      /* B. recovered: the same push session 5 days ago. Repeating it is suggested exactly as before. */
      {const p=await page({lang,data:{'gym.hist':[push(now-5*DAY)],'gym.profile':PROFILE,'gym.settings':{plan:{}}}});const r=await p.evaluate(H);
        assert(r.ey.includes(L.repeat)&&!r.warn,`${tag} B: recovered muscles should keep "repeat last workout" (eyebrow "${r.ey}", warning "${r.warn}")`);await p.ctx.close()}
      /* C. weekly plan for today trains chest: the plan stays, with a recovery warning (choice stays with the user) */
      {const p=await page({lang,data:{'gym.hist':[push(now-36e5)],'gym.profile':PROFILE,'gym.settings':{plan:{[dow]:['חזה']}}}});const r=await p.evaluate(H);
        assert(!r.ey.includes(L.fresh)&&r.warn,`${tag} C: the weekly plan was replaced or lost its warning (eyebrow "${r.ey}", warning "${r.warn}")`);
        await click(p,'#dock button');await wait(p,700);const c=await store(p,'gym.cur');assert(c&&c.ex.some(e=>/לחיצת חזה|חזה/.test(e.name)),`${tag} C: Start did not start the planned chest session`);await p.ctx.close()}
      /* D. program day today: the program day stays, with a recovery note */
      {const prog={created:now-3*DAY,dl:false,days:[{dow,t:'push',A:[{n:'לחיצת חזה במוט',s:4,r:'6-8'},{n:'לחיצת כתפיים במוט',s:3,r:'8-10'}],B:[{n:'לחיצת חזה במשקולות',s:4,r:'8-10'}]}]};
        const p=await page({lang,data:{'gym.hist':[push(now-36e5)],'gym.profile':PROFILE,'gym.settings':{plan:{}},'gym.program':prog}});const r=await p.evaluate(H);
        assert(r.h===L.split.push&&r.warn,`${tag} D: program day not kept or no recovery note ("${r.h}", warning "${r.warn}")`);
        assert(!p.errors.length,`${tag} ${p.errors.join(' | ')}`);await p.ctx.close()}}},
  /* Phase 3B step 5 (Home): layout pieces work */
  async homeLayout(){
    for(const lang of['he','en','ru'])for(const w of[360,390]){const tag=`${lang} ${w}:`;
      const p=await page({lang,w,h:780});
      const g=await p.evaluate(()=>{const q=s=>document.querySelector(s);return{hi:q('.hxhi')?.textContent,nums:document.querySelectorAll('.hxnums .hxnum').length,
        lines:[...document.querySelectorAll('.hxnotes>*')].map(e=>Math.round(e.getBoundingClientRect().height)),rows:document.querySelectorAll('.hxbars li').length,
        today:q('.hxtoday')?.getBoundingClientRect().top,start:q('#dock')?.getBoundingClientRect().top,
        over:[...document.querySelectorAll('.dash.hxhome *')].filter(e=>e.scrollWidth>e.clientWidth+1&&getComputedStyle(e).overflowX==='visible'&&e.children.length===0).map(e=>e.className||e.tagName).slice(0,3)}});
      assert(g.hi&&g.hi.includes('A'),`${tag} greeting without the profile name: "${g.hi}"`);
      assert(g.nums===3,`${tag} expected 3 key numbers, found ${g.nums}`);
      assert(g.lines.every(h=>h<=60),`${tag} a notice is taller than one line: ${g.lines}`);
      assert(g.rows===3,`${tag} recovery summary should list 3 muscle groups, lists ${g.rows}`);
      assert(g.today<g.start,`${tag} today card is not on the first screen`);
      /* Open map scrolls to the body map */
      await click(p,'.hxrec .slink');await wait(p,900);assert(await p.evaluate(()=>{const r=document.getElementById('hxmap').getBoundingClientRect();return r.top<innerHeight*.5&&r.bottom>0}),`${tag} "Open map" did not bring the map into view`);
      assert(!p.errors.length,`${tag} ${p.errors.join(' | ')}`);await p.ctx.close()}
    /* first steps line: opens the next step; ✕ hides it for good */
    const p=await page({lang:'en',data:{'gym.hist':seedHist()}});
    assert(await p.$('.gsline'),'first steps line missing for a user without a profile');
    await click(p,'.gsline .x');await wait(p,400);assert(!await p.$('.gsline'),'first steps line did not hide');await p.reload();await wait(p,800);assert(!await p.$('.gsline'),'first steps line came back after reload');
    await p.ctx.close();
    /* new user: no numbers invented */
    const n=await page({lang:'en',data:{}});const v=await n.evaluate(()=>({rdn:document.querySelector('.dash .rdn')?.textContent,rows:document.querySelectorAll('.hxbars li').length}));
    assert(v.rdn==='–'&&v.rows===0,`new user: readiness "${v.rdn}", recovery rows ${v.rows}`);assert(!n.errors.length,n.errors.join(' | '));await n.ctx.close()},
  /* Phase 3B step 5 (Program): week progress, 7-day strip, A/B view, day cards with Start on today; generator data unchanged */
  async programScreen(){
    const now=Date.now(),td=new Date().getDay(),it=(n,s,k,c)=>({n,s,r:'8-10',rest:90,k,c});
    const days=[td,(td+2)%7,(td+4)%7].map((dow,i)=>({dow,t:['push','pull','legs'][i],A:[it('לחיצת חזה במוט',4,'ch',1),it('לחיצת כתפיים במוט',3,'fd',1),it('הרחקה לצדדים',3,'sd',0)].slice(0,3-i%2),B:[it('לחיצת חזה במשקולות',4,'ch',1),it('לחיצת ארנולד',3,'fd',1)]}));
    const PROG={created:now-16*DAY,split:'ppl',lvl:1,goal:1,dl:true,days};
    for(const lang of['he','en','ru']){const tag=lang+':';
      const p=await page({lang,data:{'gym.hist':seedHist(),'gym.profile':PROFILE,'gym.program':PROG}});
      await click(p,'#t-pg');await wait(p,500);
      const L=await p.evaluate(l=>{const t=TX[l];return{wk3:t.pgWk(3),light:t.pgLightAt(4),split:t.splitN.ppl,ex3:t.hxEx(3),ex2:t.hxEx(2)}},lang);
      const before=await p.evaluate(()=>localStorage.getItem('gym.program'));
      let g=await p.evaluate(()=>({h:document.querySelector('.pghx p')?.textContent,wk:document.querySelector('.pgwkh b')?.textContent,lt:document.querySelector('.pgwkh small')?.textContent,
        seg:[...document.querySelectorAll('.pgseg i')].map(i=>i.className),strip:document.querySelectorAll('.pgstrip li').length,on:document.querySelectorAll('.pgstrip button:not([disabled])').length,
        tdy:!!document.querySelector('.pgstrip .pgs.tdy:not([disabled])'),st:document.querySelectorAll('.pgday .pgst').length,ab:[...document.querySelectorAll('.pgab button')].map(b=>b.getAttribute('aria-pressed'))}));
      assert(g.h.includes(L.split),`${tag} header without the split: "${g.h}"`);
      assert(g.wk===L.wk3&&g.lt===L.light,`${tag} week card: "${g.wk}" / "${g.lt}"`);
      assert(g.seg.length===4&&g.seg[2].includes('now')&&g.seg[0].includes('past')&&g.seg[3].includes('dl'),`${tag} week segments: ${g.seg}`);
      assert(g.strip===7&&g.on===3&&g.tdy,`${tag} 7-day strip: ${g.strip} days, ${g.on} training days, today marked ${g.tdy}`);
      assert(g.st===1,`${tag} expected one Start button, on today's card (found ${g.st})`);
      /* A/B: view the other week, read only */
      const other=g.ab[0]==='true'?'B':'A';await click(p,`#pgvw-${other}`);await wait(p,400);
      g=await p.evaluate(()=>({prev:!!document.querySelector('.pgprev'),st:document.querySelectorAll('.pgday .pgst,.pgday .pgstart').length,sw:document.querySelectorAll('.pgday [data-act=pgSwap]').length,meta:document.querySelector('.pgday .pghm small')?.textContent,foc:document.activeElement?.id}));
      assert(g.prev&&g.st===0&&g.sw===0,`${tag} other week should be a read-only preview (note ${g.prev}, start ${g.st}, swap ${g.sw})`);
      assert(g.meta.includes(L.ex2),`${tag} other week does not show its own exercises: "${g.meta}"`);
      assert(g.foc===`pgvw-${other}`,`${tag} focus lost after switching week (${g.foc})`);
      await click(p,`#pgvw-${other==='A'?'B':'A'}`);await wait(p,400);
      assert(await p.evaluate(()=>localStorage.getItem('gym.program'))===before,`${tag} viewing week A/B changed the saved program`);
      /* strip: jump to a training day opens its card */
      const ji=await p.evaluate(()=>{const b=[...document.querySelectorAll('.pgstrip button:not([disabled])')].find(b=>!b.classList.contains('tdy'));return b?.dataset.i});
      await click(p,`.pgstrip button[data-i="${ji}"]`);await wait(p,900);
      assert(await p.evaluate(i=>{const c=document.getElementById('pgd-'+i),b=c?.querySelector('.pghd');const r=c.getBoundingClientRect();return b.getAttribute('aria-expanded')==='true'&&r.top<innerHeight&&r.bottom>0},ji),`${tag} strip did not open and show day ${ji}`);
      /* swap still works on this week */
      await p.evaluate(i=>document.querySelector(`#pgd-${i} [data-act=pgSwap]`).click(),ji);await wait(p,600);
      const sv=await p.evaluate(()=>localStorage.getItem('gym.program'));assert(sv!==before,`${tag} swapping an exercise did not change the program`);
      /* Start on today's card starts today's session of this week */
      const cvar=await p.evaluate(()=>document.querySelector('.pgab .pgcur').closest('button').dataset.v);
      await p.evaluate(()=>document.querySelector('.pgday .pgst').click());await wait(p,800);const c=await store(p,'gym.cur');
      const P=JSON.parse(sv),want=P.days.find(d=>d.dow===td)[cvar].map(x=>x.n).join();
      assert(c&&c.ex.map(e=>e.name).join()===want,`${tag} Start on today's card did not start today's week-${cvar} session (${c&&c.ex.map(e=>e.name)})`);
      assert(!p.errors.length,`${tag} ${p.errors.join(' | ')}`);await p.ctx.close()}},
  /* QA-4 (gym-v82): no raw code or interpolation on screen. Root cause was a duplicate text key (a later function value replaced
     a heading), so this checks: no duplicate keys in the text files, the same kind of value (text or function) per key in all
     languages, and no "=>", "${", "function", "undefined", "NaN" or "[object" in any screen or sheet, program builder included. */
  async noRawCode(){
    const fs=require('fs'),path=require('path'),dups=src=>{const out=[],stack=[];let i=0,n=src.length;
      const str=q=>{i++;while(i<n&&src[i]!==q){if(src[i]==='\\')i++;else if(q==='`'&&src[i]==='$'&&src[i+1]==='{'){i+=2;let d=1;while(i<n&&d){if(src[i]==='{')d++;else if(src[i]==='}')d--;else if('`\'"'.includes(src[i]))str(src[i]);if(d)i++}continue}i++}};
      while(i<n){const c=src[i];if(c==='/'&&src[i+1]==='/'){while(i<n&&src[i]!=='\n')i++;continue}if(c==='/'&&src[i+1]==='*'){i=src.indexOf('*/',i+2)+2;continue}
        if('\'"`'.includes(c)){str(c);i++;continue}if('{[('.includes(c)){stack.push({c,k:new Set()});i++;continue}if('}])'.includes(c)){stack.pop();i++;continue}
        const top=stack[stack.length-1];if(top&&top.c==='{'&&/[A-Za-z_$]/.test(c)&&/[{,]\s*$/.test(src.slice(Math.max(0,i-40),i))){const m=/^([A-Za-z_$][\w$]*)\s*:/.exec(src.slice(i,i+80));
          if(m){if(top.k.has(m[1]))out.push(m[1]);else top.k.add(m[1]);i+=m[0].length;continue}}i++}return out};
    for(const f of['js/i18n.js','js/i18n-ru.js']){const d=dups(fs.readFileSync(path.join(__dirname,'..',f),'utf8'));assert(!d.length,`${f}: duplicate text keys ${d.join(', ')}`)}
    const now=Date.now(),td=new Date().getDay(),it=(n,s,k,c)=>({n,s,r:'8-10',rest:90,k,c});
    const PROG={created:now-16*DAY,split:'ppl',lvl:1,goal:1,dl:true,days:[td,(td+2)%7,(td+4)%7].map((dow,i)=>({dow,t:['upper','pull','legs'][i],A:[it('לחיצת חזה במוט',4,'ch',1),it('חתירה במוט',3,'lt',1)],B:[it('לחיצת חזה במשקולות',4,'ch',1)]}))};
    const p=await page({lang:'en',data:{...SEED(),'gym.program':PROG}});
    const kinds=await p.evaluate(()=>{const bad=[];for(const k of Object.keys(TX.en)){const t=typeof TX.en[k];for(const l of['he','ru'])if(k in TX[l]&&typeof TX[l][k]!==t)bad.push(`${l}.${k} is ${typeof TX[l][k]}, en is ${t}`)}return bad});
    assert(!kinds.length,'text keys of different kinds: '+kinds.slice(0,6).join('; '));
    const RAW=/=>|\$\{|\bfunction\b|\bundefined\b|\bNaN\b|\[object/;
    const scan=async where=>{const t=await p.evaluate(()=>[document.getElementById('view')?.innerText||'',document.querySelector('#m.on')?.innerText||'',document.getElementById('dock')?.innerText||''].join('\n'));
      const m=t.split('\n').find(x=>RAW.test(x));assert(!m,`raw code on screen (${where}): "${m}"`)};
    for(const lang of['he','en','ru']){
      await p.evaluate(l=>{localStorage.setItem('gym.lang',JSON.stringify(l))},lang);await p.reload();await wait(p,900);
      for(const t of['now','pg','lib','me','stats']){await click(p,'#t-'+t);await wait(p,400);await scan(`${lang} tab ${t}`)}
      /* program builder at every level, deload on and off (QA-4 scenario: Hebrew, Intermediate, below the deload setting) */
      await click(p,'#t-pg');await wait(p,400);await click(p,'.pgbtns [data-act=pgNew]');await wait(p,500);
      for(const l of[0,1,2]){await click(p,`#pl-${l}`);await wait(p,300);await scan(`${lang} builder level ${l}`);
        const h=await p.evaluate(()=>[...document.querySelectorAll('#m.on h3')].map(x=>x.textContent));assert(h.every(x=>x&&!RAW.test(x)),`${lang} builder headings: ${h}`)}
      await click(p,'#pgdl');await wait(p,300);await scan(`${lang} builder deload off`);await click(p,'#pgdl');await wait(p,200);
      const want=await p.evaluate(l=>TX[l].pgPreview,lang);assert(await p.evaluate(w=>[...document.querySelectorAll('#m.on h3')].some(x=>x.textContent===w),want),`${lang}: builder preview heading "${want}" missing`);
      await p.keyboard.press('Escape');await wait(p,300);
      /* A/B preview note, settings, menu, coach */
      const other=await p.evaluate(()=>document.querySelector('.pgab button[aria-pressed=false]')?.id);if(other){await click(p,'#'+other);await wait(p,300);await scan(`${lang} week preview`);await click(p,'#'+other.replace(/A$/,'X').replace(/B$/,'A').replace('X','B'));await wait(p,200)}
      await click(p,'#hset');await wait(p,500);await scan(`${lang} settings`);await p.keyboard.press('Escape');await wait(p,300);
      await click(p,'#t-now');await wait(p,400);await click(p,'#hmenu');await wait(p,400);await p.evaluate(()=>document.querySelector('#nav [data-go=coach]').click());await wait(p,700);assert(await p.$('#m.on'),`${lang}: coach did not open`);await scan(`${lang} coach`);await p.keyboard.press('Escape');await wait(p,300)}
    assert(!p.errors.length,p.errors.join(' | '));await p.ctx.close()},
  /* QA-5 (gym-v82): an unrelated workout logged today is not shown as completion of today's planned session */
  async programDayStatus(){
    const now=Date.now(),td=new Date().getDay(),it=(n,s,k,c)=>({n,s,r:'8-10',rest:90,k,c});
    const up=[it('לחיצת חזה במוט',4,'ch',1),it('חתירה במוט',4,'lt',1),it('לחיצת כתפיים במוט',3,'fd',1),it('כפיפת מרפקים במוט',3,'bi',0)];
    const PROG={created:now-60e3,split:'ul',lvl:1,goal:1,dl:true,days:[{dow:td,t:'upper',A:up,B:up},{dow:(td+3)%7,t:'lower',A:[it('סקוואט',4,'qd',1)],B:[it('סקוואט',4,'qd',1)]}]};
    const W=(id,names,mins)=>({id,name:'x',start:now-mins*6e4,end:now-mins*6e4+30*6e4,ex:names.map(n=>({name:n,note:'',sets:[1,2,3].map(()=>({w:'60',r:'8',done:true}))}))});
    const legs=W('l1',['סקוואט','לחיצת רגליים','דדליפט רומני'],Math.min(90,new Date().getHours()*60+new Date().getMinutes()-1));
    const S=p=>p.evaluate(()=>{const c=document.querySelector('.pgday.tdy');return{ok:!!c?.querySelector('.pgok'),log:c?.querySelector('.pglog')?.textContent||'',dot:document.querySelector('.pgstrip .pgs.tdy i')?.className}});
    for(const lang of['he','en','ru']){const tag=lang+':';const L=await (async()=>{const q=await page({lang,data:{}});const r=await q.evaluate(l=>({lt:TX[l].pgLoggedT,done:TX[l].coB_done.h}),lang);await q.ctx.close();return r})();
      /* A. new program, an unrelated (legs) workout earlier today: not done; "workout logged today" instead */
      let p=await page({lang,data:{'gym.hist':[legs],'gym.profile':PROFILE,'gym.program':PROG}});const before=await p.evaluate(()=>localStorage.getItem('gym.hist'));
      await click(p,'#t-pg');await wait(p,500);let r=await S(p);
      assert(!r.ok,`${tag} A: today's upper-body session is marked done after an unrelated legs workout`);
      assert(r.log===L.lt&&r.dot==='lg',`${tag} A: expected "${L.lt}" and the logged marker, got "${r.log}" / ${r.dot}`);
      /* coach wording: says a workout was logged, not that today's (planned) workout is done */
      await click(p,'#t-now');await wait(p,400);const co=await p.$eval('.dash .cocta',x=>x.textContent);
      assert(co.includes(L.done)&&/💪/.test(L.done),`${tag} A: coach line "${co}"`);
      assert(await p.evaluate(()=>localStorage.getItem('gym.hist'))===before,`${tag} A: history changed`);
      assert(!p.errors.length,`${tag} ${p.errors.join(' | ')}`);await p.ctx.close();
      /* B. every planned exercise with all its planned sets (4+4+3+3): done */
      const full={id:'u1',name:'x',start:now-6e4,end:now,ex:up.map(x=>({name:x.n,note:'',sets:Array.from({length:x.s},()=>({w:'60',r:'8',done:true}))}))};
      p=await page({lang,data:{'gym.hist':[full],'gym.profile':PROFILE,'gym.program':PROG}});
      await click(p,'#t-pg');await wait(p,500);r=await S(p);assert(r.ok&&!r.log&&r.dot==='ok',`${tag} B: fully completed planned workout not shown as done (${JSON.stringify(r)})`);await p.ctx.close();
      /* B2. every planned exercise but one set short on the last: logged, not done */
      const short={...full,id:'u3',ex:full.ex.map((e,i)=>i===3?{...e,sets:e.sets.slice(1)}:e)};
      p=await page({lang,data:{'gym.hist':[short],'gym.profile':PROFILE,'gym.program':PROG}});
      await click(p,'#t-pg');await wait(p,500);r=await S(p);assert(!r.ok&&r.log===L.lt&&r.dot==='lg',`${tag} B2: one set short shown as done (${JSON.stringify(r)})`);await p.ctx.close();
      /* E. QA review case: 22 planned sets (4+4+4+4+3+3), only 3 performed (one set of three exercises): logged, not done */
      const big=[it('לחיצת חזה במוט',4,'ch',1),it('חתירה במוט',4,'lt',1),it('לחיצת כתפיים במוט',4,'fd',1),it('סקוואט',4,'qd',1),it('כפיפת מרפקים במוט',3,'bi',0),it('פשיטת מרפקים בפולי',3,'tr',0)];
      assert(big.reduce((a,x)=>a+x.s,0)===22,'test setup: 22 planned sets');
      const P22={...PROG,days:[{dow:td,t:'full',A:big,B:big},PROG.days[1]]};
      const three={id:'u4',name:'x',start:now-6e4,end:now,ex:big.slice(0,3).map(x=>({name:x.n,note:'',sets:[{w:'60',r:'8',done:true}]}))};
      p=await page({lang,data:{'gym.hist':[three],'gym.profile':PROFILE,'gym.program':P22}});
      await click(p,'#t-pg');await wait(p,500);r=await S(p);
      assert(!r.ok&&r.log===L.lt&&r.dot==='lg',`${tag} E: 3 of 22 planned sets shown as a completed planned workout (${JSON.stringify(r)})`);
      const al=await p.evaluate(()=>document.querySelector('.pgstrip .pgs.tdy')?.getAttribute('aria-label')||'');const dw=await p.evaluate(l=>TX[l].pgDoneWk,lang);
      assert(!al.includes(dw),`${tag} E: strip says done: ${al}`);await p.ctx.close();
      /* C. only 1 of 4 planned exercises: logged, not done */
      p=await page({lang,data:{'gym.hist':[W('u2',['לחיצת חזה במוט','סקוואט'],1)],'gym.profile':PROFILE,'gym.program':PROG}});
      await click(p,'#t-pg');await wait(p,500);r=await S(p);assert(!r.ok&&r.log===L.lt,`${tag} C: a mostly different workout counted as done (${JSON.stringify(r)})`);await p.ctx.close();
      /* D. nothing logged: neither marker */
      p=await page({lang,data:{'gym.hist':[],'gym.profile':PROFILE,'gym.program':PROG}});
      await click(p,'#t-pg');await wait(p,500);r=await S(p);assert(!r.ok&&!r.log&&r.dot==='on',`${tag} D: markers without a workout (${JSON.stringify(r)})`);await p.ctx.close()}},
  /* Phase 3B step 6a: exercise library. First screen shows the list; groups are one chip row; filters (level, equipment) work in a sheet
     and save nothing; Add works from the row; details show muscles, how-to, own history (link to Stats), recovery and the demo. */
  async libraryScreen(){
    for(const lang of['he','en','ru'])for(const w of[360,390]){const tag=`${lang} ${w}:`;
      const p=await page({lang,w,h:w<380?740:844});const snap0=await p.evaluate(()=>JSON.stringify(Object.keys(localStorage).sort().map(k=>[k,localStorage.getItem(k)])));
      await click(p,'#t-lib');await wait(p,500);await click(p,'#gt-0');await wait(p,300);
      const L=await p.evaluate(()=>{const g=[...document.querySelectorAll('.lbgrp button')],bar=Math.min(...[...document.querySelectorAll('#tabs,.tabs,nav.tabbar,#dock')].filter(e=>getComputedStyle(e).position==='fixed'&&e.offsetHeight).map(e=>e.getBoundingClientRect().top),innerHeight);
        const rows=[...document.querySelectorAll('.lblist .lbr')];return{gn:Object.keys(LIB).length,groups:g.length,oneRow:new Set(g.map(b=>Math.round(b.getBoundingClientRect().top))).size===1,
          tiles:!!document.querySelector('.gtabs,.ghero'),search:!!document.querySelector('#lq'),firstRowTop:rows[0]?.getBoundingClientRect().top,bar,n:rows.length,
          dir:document.documentElement.dir,x0:g[0]?.getBoundingClientRect().left,x1:g[1]?.getBoundingClientRect().left,chip:document.querySelector('.lbt .rchip')?.textContent||''}});
      assert(L.search&&!L.tiles&&L.groups===L.gn&&L.oneRow,`${tag} search and one row of ${L.groups} group chips (${JSON.stringify(L)})`);
      assert(L.firstRowTop<L.bar-60,`${tag} no exercise on the first screen (first row at ${L.firstRowTop}, bars at ${L.bar})`);
      assert(lang==='he'?L.dir==='rtl'&&L.x0>L.x1:L.x0<L.x1,`${tag} group chips run in the wrong direction`);
      const words=await p.evaluate(l=>TX[l].recLeg,lang);assert(words.some(x=>L.chip.includes(x))&&/\d+%/.test(L.chip),`${tag} group recovery chip "${L.chip}" lacks a status word or %`);
      /* filters: barbell + intermediate, then clear */
      await click(p,'#lbfb');await wait(p,400);assert(await p.$('#m.on .lbfs'),`${tag} filters sheet did not open`);
      await click(p,'#ef-bb');await wait(p,300);await click(p,'#lf-2');await wait(p,300);
      const go=await p.$eval('#lbf-go',x=>x.textContent);await click(p,'#lbf-go');await wait(p,400);
      const F=await p.evaluate(l=>({rows:[...document.querySelectorAll('.lblist .lbm')].map(x=>x.textContent),eq:TX[l].eqN.bb,lv:TX[l].lvls[1],badge:document.querySelector('#lbfb .lbn')?.textContent,chips:document.querySelectorAll('.lbact button').length,none:!!document.querySelector('.lbnone')}),lang);
      assert(F.badge==='2'&&F.chips>=2,`${tag} active filters not shown (${JSON.stringify(F)})`);
      assert(F.none||F.rows.length&&F.rows.every(x=>x.includes(F.eq)&&x.includes(F.lv)),`${tag} filtered list has other equipment or level: ${F.rows.join(' | ')}`);
      assert(go.includes(String(F.rows.length)),`${tag} sheet promised "${go}", list shows ${F.rows.length}`);
      await click(p,'#lbx-a');await wait(p,300);const nAll=await p.evaluate(()=>document.querySelectorAll('.lblist .lbr').length);
      assert(nAll===L.n&&!await p.$('.lbact'),`${tag} clear filters: ${nAll} of ${L.n} rows`);
      /* details of a logged exercise: muscles, how-to, history, recovery, demo; then Stats progress */
      const nm0=await p.$eval('.lblist .lbr .lbx b',x=>x.textContent);await click(p,'#xi-0');await wait(p,400);
      const D=await p.evaluate(l=>{const m=document.querySelector('#m.on');return{h:m?.querySelector('h2')?.textContent,main:m?.innerText.includes(TX[l].xdMain),how:!!m?.querySelector('.tipbig'),
        hist:m?.querySelectorAll('.xdh>div').length,rec:m?.querySelectorAll('.xdrec li').length,note:m?.innerText.includes(TX[l].recP),demo:!!m?.querySelector('[data-act=demo]'),raw:/=>|\$\{|undefined|NaN/.test(m?.innerText||'')}},lang);
      assert(D.h===nm0&&D.main&&D.how&&D.hist===3&&D.rec>=1&&D.note&&D.demo&&!D.raw,`${tag} details incomplete ${JSON.stringify(D)}`);
      await click(p,'#xd-prog');await wait(p,600);const S=await p.evaluate(()=>({t:document.querySelector('#t-stats')?.getAttribute('aria-selected')||document.querySelector('#t-stats')?.getAttribute('aria-current'),v:document.querySelector('#pex')?.value}));
      assert(S.v==='לחיצת חזה במוט',`${tag} Progress in Stats did not open the exercise (${JSON.stringify(S)})`);
      /* Add from the row, then from details the button shows "in workout" */
      await click(p,'#t-lib');await wait(p,400);await click(p,'#al-1');await wait(p,400);
      const C=await p.evaluate(()=>{const c=JSON.parse(localStorage.getItem('gym.cur')||'null');return{n:c?.ex.length,dis:document.querySelector('#al-1')?.disabled}});
      assert(C.n===1&&C.dis,`${tag} Add from the list did not add (${JSON.stringify(C)})`);
      await click(p,'#xi-1');await wait(p,400);assert(await p.$eval('#xd-add',x=>x.disabled),`${tag} details do not show the exercise as in the workout`);
      await click(p,'#m.on [data-act=demo]');await wait(p,600);assert(await p.$('#m.on #demo3, #m.on .vwrap'),`${tag} demo did not open from details`);
      await p.keyboard.press('Escape');await wait(p,300);
      /* search results open details too */
      await p.fill('#lq',lang==='he'?'סקוואט':lang==='ru'?'присед':'squat');await wait(p,500);await click(p,'.xsl .xsnm');await wait(p,400);
      assert(await p.$('#m.on .xdkv'),`${tag} search result did not open details`);await p.keyboard.press('Escape');await wait(p,200);
      const snap1=await p.evaluate(()=>JSON.stringify(Object.keys(localStorage).sort().filter(k=>!/^gym\.(cur|stsub|tab)$/.test(k)).map(k=>[k,localStorage.getItem(k)])));
      assert(snap1===JSON.stringify(JSON.parse(snap0).filter(([k])=>!/^gym\.(cur|stsub|tab)$/.test(k))),`${tag} the library changed stored data other than the workout`);
      assert(!p.errors.length,`${tag} ${p.errors.join(' | ')}`);await p.ctx.close()}
    /* a new user: no recovery chip or recovery section; details say "not logged yet" */
    for(const lang of['he','en','ru']){const p=await page({lang,data:{}});await click(p,'#t-lib');await wait(p,400);
      assert(!await p.$('.lbt .rchip'),`${lang}: new user sees a recovery chip`);await click(p,'#xi-0');await wait(p,400);
      const N=await p.evaluate(l=>({noh:document.querySelector('#m.on')?.innerText.includes(TX[l].xdNoH),rec:!!document.querySelector('#m.on .xdrec')}),lang);
      assert(N.noh&&!N.rec,`${lang}: new user details ${JSON.stringify(N)}`);assert(!p.errors.length,p.errors.join(' | '));await p.ctx.close()}},
  /* Phase 3B step 6b: recovery map. Empty history shows no numbers; with recent workouts every muscle has a state word that matches its %
     (below 50 fatigued, 50-89 recovering, 90+ ready) and colour; counts add up; the estimate note is shown; muscles can be selected from the
     figure or from the list (keyboard too), which flips to the back when needed and links to the muscle's exercises. */
  async recoveryMap(){const now=Date.now(),H=36e5;
    const W=(id,ago,names)=>({id,name:'x',start:now-ago,end:now-ago+40*6e4,ex:names.map(n=>({name:n,note:'',sets:[1,2,3,4].map(()=>({w:'60',r:'8',done:true}))}))});
    const hist=[W('a',2*H,['לחיצת חזה במוט','לחיצת חזה בשיפוע עליון','פרפר במכונה']),W('b',30*H,['סקוואט','לחיצת רגליים']),W('c',100*H,['חתירה במוט','מתח'])];
    const toMap=p=>p.evaluate(()=>{const m=document.querySelector('.mapcard');scrollTo(0,m.getBoundingClientRect().top+scrollY-80)});
    for(const lang of['he','en','ru']){const tag=lang+':';
      /* A. empty history */
      let p=await page({lang,data:{'gym.settings':{plan:{}}}});await toMap(p);await wait(p,200);
      const E=await p.evaluate(l=>{const m=document.querySelector('.mapcard'),f=m.querySelector('.bmface')?.getAttribute('style')||'';return{pct:/\d+%/.test(m.innerText),cnt:!!m.querySelector('.rcnt'),list:!!m.querySelector('.rmus'),
        none:m.innerText.includes(TX[l].recNone),leg:m.querySelectorAll('.rleg span').length,note:m.innerText.includes(TX[l].recP),col:/var\(--hi\)|var\(--warn\)|var\(--ok\)/.test(f)}},lang);
      assert(!E.pct&&!E.cnt&&!E.list&&E.none&&E.leg===4&&E.note&&!E.col,`${tag} A empty history ${JSON.stringify(E)}`);await p.ctx.close();
      /* B. recent workouts: fatigued, recovering and ready muscles */
      p=await page({lang,data:{'gym.hist':hist,'gym.profile':PROFILE,'gym.settings':{plan:{}}}});const snap0=await p.evaluate(()=>JSON.stringify(Object.entries(localStorage).filter(([k])=>!/^gym\.(map|mapSide)$/.test(k)).sort()));
      await toMap(p);await wait(p,200);await click(p,'#rmall');await wait(p,300);
      const B=await p.evaluate(l=>{const m=document.querySelector('.mapcard'),w=TX[l].recLeg,col=['var(--hi)','var(--warn)','var(--ok)'];
        const rows=[...m.querySelectorAll('.rmus button')].map(b=>{const v=+b.querySelector('.rst bdi').textContent.replace('%','');const st=v>=90?2:v>=50?1:0;
          return{v,word:b.querySelector('.rst').textContent.includes(w[st]),cls:b.querySelector('.rst').classList.contains('rs'+st),bar:b.querySelector('.trk i').getAttribute('style').includes(col[st]),st}});
        const cnt=[...m.querySelectorAll('.rcnt span')].map(x=>+x.querySelector('b').textContent),f=m.querySelector('.bmface').getAttribute('style');
        return{rows,cnt,exp:rows.length,note:m.querySelector('.rmest')?.textContent===TX[l].recP,fig:['var(--hi)','var(--warn)','color-mix(in srgb,var(--ok) 42%'].map(c=>f.includes(c)),
          aria:m.querySelector('.bmface').getAttribute('aria-label').includes(w[0])}},lang);
      assert(B.exp===14&&B.rows.every(r=>r.word&&r.cls&&r.bar),`${tag} B rows: state word/colour does not match % ${JSON.stringify(B.rows.filter(r=>!(r.word&&r.cls&&r.bar)))}`);
      const by=[0,1,2].map(x=>B.rows.filter(r=>r.st===x).length);
      assert(by.every(n=>n>0),`${tag} B expected fatigued, recovering and ready muscles, got ${by}`);
      assert(JSON.stringify(B.cnt)===JSON.stringify(by)&&B.cnt.reduce((a,b)=>a+b,0)===14,`${tag} B counts ${B.cnt} vs list ${by}`);
      assert(B.note&&B.fig.every(Boolean)&&B.aria,`${tag} B estimate note / figure colours / label ${JSON.stringify(B)}`);
      assert(await p.$eval('#rmall',x=>x.getAttribute('aria-expanded'))==='true',`${tag} All muscles not expanded`);
      /* C. select from the list with the keyboard: panel shows name, word, %, and links to exercises */
      await p.focus('.rmus li:first-child button');await p.keyboard.press('Enter');await wait(p,300);
      const C=await p.evaluate(l=>{const b=document.querySelector('.rmus li:first-child button'),t=document.querySelector('.bmtip');return{pressed:b.getAttribute('aria-pressed'),name:b.querySelector('.rmn').textContent,
        tip:t.textContent,word:TX[l].recLeg.some(w=>t.textContent.includes(w)),sel:document.querySelectorAll('.bmface path.sel').length,go:t.querySelector('.bmgo')?.dataset.g}},lang);
      assert(C.pressed==='true'&&C.tip.includes(C.name)&&C.word&&/\d+%/.test(C.tip)&&C.sel>0,`${tag} C list selection ${JSON.stringify(C)}`);
      /* D. a back muscle selected while the front shows flips the figure */
      await p.evaluate(()=>{if(document.querySelector('.bmfl.bk'))document.querySelector('.bmsd button[data-s=f]').click()});await wait(p,200);
      const bk=await p.evaluate(()=>[...document.querySelectorAll('.rmus button')].map(b=>b.dataset.k).find(k=>!document.querySelector(`.bm-f path[data-r="${k}"]`)&&document.querySelector(`.bm-b path[data-r="${k}"]`)));
      assert(bk,`${tag} D no back-only muscle found`);await click(p,`.rmus button[data-k="${bk}"]`);await wait(p,400);
      assert(await p.evaluate(k=>!!document.querySelector('.bmfl.bk')&&!!document.querySelector(`.bm-b path.sel[data-r="${k}"]`),bk),`${tag} D selecting ${bk} did not flip to the back`);
      /* E. tap on the figure still works, then the exercises link opens that group in the library */
      await click(p,'.bmsd button[data-s=f]');await wait(p,300);const box=await (await p.$('.bm-f')).boundingBox();await p.mouse.click(box.x+box.width*.42,box.y+box.height*.25);await wait(p,300);
      const E2=await p.evaluate(()=>({tip:document.querySelector('.bmtip').textContent,g:document.querySelector('.bmtip .bmgo')?.dataset.g}));
      assert(/\d+%/.test(E2.tip)&&E2.g,`${tag} E figure tap ${JSON.stringify(E2)}`);
      await click(p,'.bmtip .bmgo');await wait(p,500);const L=await p.evaluate(()=>({t:document.querySelector('#lq')?1:0,g:document.querySelector('.lbgrp [aria-selected=true]')?.dataset.g}));
      assert(L.t&&L.g===E2.g,`${tag} E exercises link opened ${JSON.stringify(L)}`);
      /* F. This week mode still works and the data did not change */
      await click(p,'#t-now');await wait(p,400);await toMap(p);await click(p,'#mm-week');await wait(p,400);assert(await p.$('.mapcard .bmface')&&!await p.$('.mapcard .rmus'),`${tag} F week mode`);await click(p,'#mm-rec');await wait(p,300);
      const snap1=await p.evaluate(()=>JSON.stringify(Object.entries(localStorage).filter(([k])=>!/^gym\.(map|mapSide)$/.test(k)).sort()));
      assert(snap0===snap1,`${tag} the map changed stored data`);assert(!p.errors.length,`${tag} ${p.errors.join(' | ')}`);await p.ctx.close()}},
  /* Phase 3B step 7 · Stats overview: period switch, estimated-max trend for one of the three most logged lifts, three totals
     and recent records match the stored workouts; switching keeps focus; tabs scroll inside their row; no data written. */
  async statsScreen(){const now=Date.now(),DAYMS=864e5,E1=(w,r)=>w>0&&r>0?Math.round(r===1?w:w*(1+r/30)):0,N=t=>parseFloat(String(t).replace(/[\s\u00a0\u202f]/g,'').replace(',','.').replace('−','-'));
    const H=[];let id=0;for(let d=130;d>=1;d--){if(![1,3,5].includes(new Date(now-d*DAYMS).getDay()))continue;const t=now-d*DAYMS+36e5;/* Phase 4C: one hour inside the day, so no workout sits exactly on a period boundary (the app computes its window a few ms after this oracle; failed on dates where the boundary day was seeded) */
      H.push({id:'s'+(id++),name:'x',start:t,end:t+50*6e4,ex:[['לחיצת חזה במוט',60+(130-d)/5,6],['סקוואט',80+(130-d)/4,5],['חתירה במוט',55+(130-d)/9,8],['מתח',0,8]].map(([n,w,r])=>({name:n,note:'',sets:[1,2,3].map(()=>({w:String(Math.round(w*2)/2),r:String(r),done:true}))}))})}
    H.sort((a,b)=>b.start-a.start);
    const oracle=days=>{const from=now-days*DAYMS,W=H.filter(w=>w.start>=from),best={},rec=new Set;let v=0;
      for(const w of H.slice().reverse())for(const e of w.ex)for(const s of e.sets){const rm=E1(+s.w,+s.r);if(w.start>=from)v+=(+s.w)*(+s.r);if(!rm)continue;const b=best[e.name]||0;if(w.start>=from&&b&&rm>b+.01)rec.add(e.name);if(rm>b)best[e.name]=rm}
      const lastRm=n=>{const w=W.find(w=>w.ex.some(e=>e.name===n));return w?Math.max(...w.ex.find(e=>e.name===n).sets.map(s=>E1(+s.w,+s.r))):0};return{n:W.length,v,rec:rec.size,lastRm}};
    const read=p=>p.evaluate(()=>{const tot=[...document.querySelectorAll('.sttot .hxnum b')].map(b=>b.textContent);return{tot,per:[...document.querySelectorAll('.stper button')].map(b=>b.getAttribute('aria-pressed')),
      lifts:[...document.querySelectorAll('.stlifts button')].map(b=>({n:b.dataset.n,on:b.getAttribute('aria-pressed')})),val:document.querySelector('.stv b')?.textContent,chart:document.querySelector('.stch svg')?.getAttribute('aria-label')||'',
      recs:document.querySelectorAll('.strec li').length,txt:document.querySelector('#stpage').innerText,over:document.scrollingElement.scrollWidth-innerWidth,nav:(n=>n.scrollWidth>n.clientWidth&&getComputedStyle(n).overflowX)(document.querySelector('.stnav')),
      focus:document.activeElement?.id}});
    for(const lang of['he','en','ru']){const tag=lang+':';
      let p=await page({lang,w:360,h:740,data:{'gym.hist':H,'gym.profile':PROFILE,'gym.settings':{plan:{}},'gym.stsub':'sum'}});const snap=await p.evaluate(()=>JSON.stringify(Object.entries(localStorage).filter(([k])=>k!=='gym.stsub').sort()));
      await click(p,'#t-stats');await wait(p,500);let R=await read(p);const O=oracle(84);
      assert(R.over<=0&&R.nav==='auto',`${tag} page overflows (${R.over}px) or tab row does not scroll (${R.nav})`);
      assert(JSON.stringify(R.per)==='["false","true","false"]',`${tag} default period is not 12 weeks ${R.per}`);
      assert(R.lifts.length===3&&R.lifts.filter(x=>x.on==='true').length===1&&R.lifts.every(x=>x.n!=='מתח'),`${tag} lift chips ${JSON.stringify(R.lifts)}`);
      const cur=R.lifts.find(x=>x.on==='true').n;assert(N(R.val)===O.lastRm(cur),`${tag} estimated max ${R.val} != ${O.lastRm(cur)} for ${cur}`);
      assert(R.chart&&!/undefined|NaN|\$\{/.test(R.chart),`${tag} chart label "${R.chart}"`);
      assert(N(R.tot[0])===O.n,`${tag} workouts ${R.tot[0]} != ${O.n}`);assert(Math.abs(N(R.tot[1])-Math.round(O.v/100)/10)<.051,`${tag} lifted ${R.tot[1]} != ${O.v}`);
      assert(N(R.tot[2])===O.rec&&R.recs===Math.min(5,O.rec)&&O.rec>0,`${tag} records ${R.tot[2]}/${R.recs} != ${O.rec}`);
      assert(!/undefined|NaN|\$\{|=>/.test(R.txt),`${tag} raw text on Stats`);
      /* switch period with the keyboard: totals follow, focus stays on the button */
      await p.focus('#sp-28');await p.keyboard.press('Enter');await wait(p,300);R=await read(p);const O4=oracle(28);
      assert(R.per[0]==='true'&&R.focus==='sp-28'&&N(R.tot[0])===O4.n&&N(R.tot[2])===O4.rec,`${tag} 4-week period ${JSON.stringify({per:R.per,f:R.focus,tot:R.tot})} vs ${O4.n}/${O4.rec}`);
      /* another lift */
      const other=R.lifts.find(x=>x.on!=='true');await click(p,`.stlifts button[data-n="${other.n}"]`);await wait(p,300);R=await read(p);
      assert(R.lifts.find(x=>x.n===other.n).on==='true'&&N(R.val)===O4.lastRm(other.n),`${tag} lift switch ${R.val} vs ${O4.lastRm(other.n)}`);
      /* existing overview and strength page still there */
      assert(await p.evaluate(()=>!!document.querySelector('.kpis')&&!!document.querySelector('.hcal,.heat,.cal, #stpage h3')),`${tag} overview sections missing`);
      await click(p,'[data-act=stSub][data-v=str]');await wait(p,400);assert(await p.$('#pex'),`${tag} strength page lost its exercise picker`);
      assert(await p.evaluate(()=>JSON.stringify(Object.entries(localStorage).filter(([k])=>k!=='gym.stsub').sort()))===snap,`${tag} Stats wrote data`);
      assert(!p.errors.length,`${tag} errors ${p.errors}`);await p.ctx.close();
      /* empty history */
      p=await page({lang,data:{'gym.settings':{plan:{}},'gym.stsub':'sum'}});await click(p,'#t-stats');await wait(p,400);
      assert(await p.evaluate(()=>!document.querySelector('.stprog')),`${tag} progress card shown with no history`);await p.ctx.close()}
  },
  /* Phase 3B step 7 · Profile: tiles read stored values and open their sections; the settings list uses the existing handlers
     on the page (no sheet opens), stored kg and other data are unchanged; all settings, reminders, sync status and backup work. */
  async profileScreen(){const now=Date.now(),BW=[{id:'b1',t:now-36e5,kg:80.4},{id:'b2',t:now-12*864e5,kg:81},{id:'b3',t:now-30*864e5,kg:81.6}];
    for(const lang of['he','en','ru']){const tag=lang+':';
      let p=await page({lang,w:360,h:740,data:{...SEED(),'gym.bw':BW}});await click(p,'#t-me');await wait(p,400);
      const keep=()=>p.evaluate(()=>JSON.stringify(['gym.hist','gym.bw','gym.profile','gym.food','gym.routines'].map(k=>localStorage.getItem(k))));const snap=await keep();
      const A=await p.evaluate(l=>{const t=[...document.querySelectorAll('.metile')];return{n:t.length,bw:t[0]?.querySelector('b').textContent,ch:t[0]?.querySelector('em').textContent,eat:t[1]?.querySelector('b').textContent,ring:document.querySelector('.kin b')?.textContent,
        rows:document.querySelectorAll('.meset .mesr').length,over:document.scrollingElement.scrollWidth-innerWidth,sync:document.querySelector('.mesync')?.innerText||'',
        unnamed:[...document.querySelectorAll('#view button,#view select')].filter(b=>!(b.textContent.trim()||b.getAttribute('aria-label')||(b.id&&document.querySelector(`label[for="${b.id}"]`)))).map(b=>b.outerHTML.slice(0,80)),
        order:[...document.querySelectorAll('#view .metiles,#view .meset,#view .mesync,#view .goalseg')].map(x=>x.className.split(' ').find(c=>/^(metiles|meset|mesync|goalseg)$/.test(c)))}},lang);
      assert(A.n===2&&/80[.,]4/.test(A.bw)&&/1[.,]2/.test(A.ch),`${tag} body-weight tile ${JSON.stringify(A)}`);
      assert(A.eat===A.ring,`${tag} eaten-today tile ${A.eat} != ring ${A.ring}`);
      assert(A.rows===6&&A.over<=0&&!A.unnamed.length,`${tag} settings rows ${A.rows} / overflow ${A.over} / unnamed ${A.unnamed}`);
      assert(JSON.stringify(A.order)==='["metiles","meset","mesync","goalseg"]',`${tag} order ${A.order}`);
      assert(/\S/.test(A.sync)&&await p.$('.mesync [data-act=bkFile]'),`${tag} sync/backup status ${A.sync}`);
      /* units on the page: no sheet, stored kg unchanged, shown in lb */
      await click(p,'#mu-lb');await wait(p,300);
      const U=await p.evaluate(()=>({open:document.querySelector('#m')?.classList.contains('on')||!!document.querySelector('#m.open'),unit:JSON.parse(localStorage.getItem('gym.settings')).unit,f:document.activeElement?.id,bw:document.querySelector('.metile b').textContent}));
      assert(!U.open&&U.unit==='lb'&&U.f==='mu-lb'&&/177/.test(U.bw),`${tag} unit switch ${JSON.stringify(U)}`);
      await click(p,'#mu-kg');await wait(p,300);
      /* theme and rest */
      await click(p,'#mt-light');await wait(p,300);assert(await p.evaluate(()=>JSON.parse(localStorage.getItem('gym.theme'))==='light'&&document.documentElement.dataset.theme==='light'),`${tag} theme`);await click(p,'#mt-dark');await wait(p,200);
      await p.selectOption('#mRest','120');await wait(p,200);assert(await p.evaluate(()=>JSON.parse(localStorage.getItem('gym.settings')).rest)===120,`${tag} default rest`);
      /* language switch from the page keeps the page, then back */
      const other=lang==='en'?'ru':'en';await click(p,`#ml-${other}`);await wait(p,400);
      assert(await p.evaluate(o=>JSON.parse(localStorage.getItem('gym.lang'))===o&&!!document.querySelector('.meset'),other),`${tag} language switch`);await click(p,`#ml-${lang}`);await wait(p,400);
      assert(await keep()===snap,`${tag} Profile settings changed stored data`);
      /* rows that open sheets */
      await click(p,'.meset [data-go=settings]');await wait(p,500);assert(await p.$('#mp #sRest'),`${tag} All settings did not open`);
      await click(p,'#mp [data-act=setUnit][data-u=lb]');await wait(p,300);assert(await p.$('#mp #sRest'),`${tag} unit inside settings closed the sheet`);await click(p,'#mp [data-act=setUnit][data-u=kg]');await wait(p,300);
      await click(p,'#mp [data-act=close]');await wait(p,400);
      await click(p,'.meset [data-act=reminders]');await wait(p,500);assert(await p.evaluate(()=>!!document.querySelector('#mp')?.innerText.trim()),`${tag} reminders did not open`);await click(p,'#mp [data-act=close]');await wait(p,400);
      /* tiles open their sections */
      await click(p,'.metile[data-go=nutri]');await wait(p,900);assert(await p.evaluate(()=>{const r=document.querySelector('.goalseg').getBoundingClientRect();return r.top>=0&&r.top<innerHeight}),`${tag} nutrition tile did not scroll to nutrition`);
      const [dl]=await Promise.all([p.waitForEvent('download',{timeout:5000}),click(p,'.mesync [data-act=bkFile]')]);
      const bk=JSON.parse(require('fs').readFileSync(await dl.path(),'utf8'));assert(Array.isArray(bk.hist||bk.h||bk.workouts||Object.values(bk).find(Array.isArray)),`${tag} backup file`);
      await click(p,'.metile[data-go=bw]');await wait(p,900);assert(await p.evaluate(()=>document.querySelector('#t-stats')?.getAttribute('aria-selected')==='true'||document.querySelector('#t-stats.on')||!!document.querySelector('#bwh')),`${tag} body-weight tile`);
      assert(!p.errors.length,`${tag} errors ${p.errors}`);await p.ctx.close();
      /* no profile yet: setup prompt stays, nutrition tile asks for setup */
      p=await page({lang,data:{'gym.settings':{plan:{}}}});await click(p,'#t-me');await wait(p,400);
      assert(await p.evaluate(()=>!!document.querySelector('.pfsetup')&&document.querySelectorAll('.metile').length===2&&!!document.querySelector('.metile[data-act=profEdit]')),`${tag} no-profile state`);await p.ctx.close()}
  },
  /* Phase 3B step 7 · Coach sheet: today's call is the coaching output unchanged, facts are read from data, every control
     does something that existed before, no purple/blue surfaces, questions open their answers. */
  async coachSheet(){const now=Date.now();
    const openCo=async p=>{await click(p,'#hmenu');await wait(p,400);await click(p,'#nav [data-go=coach]');await wait(p,700)};
    for(const lang of['he','en','ru']){const tag=lang+':';
      const today={...SEED()};today['gym.hist']=[{id:'t1',name:'x',start:now-36e5,end:now-30e5,ex:[{name:'לחיצת חזה במוט',note:'',sets:[{w:'60',r:'8',done:true}]}]},...today['gym.hist']];
      let p=await page({lang,w:360,h:740,data:today});await openCo(p);
      const A=await p.evaluate(l=>{const s=document.querySelector('#mp .cosh'),b=s.querySelector('.cobrief'),bg=getComputedStyle(b).backgroundColor+getComputedStyle(b).backgroundImage;
        return{h:b.querySelector('h3').textContent,p:b.querySelector('p').innerHTML,why:[...b.querySelectorAll('.cowhy li')].map(x=>x.textContent),call:b.querySelector('.cocall').textContent,
          dead:[...s.querySelectorAll('button')].filter(x=>!x.dataset.act).map(x=>x.outerHTML.slice(0,80)),txt:s.innerText,purple:/124,\s*108,\s*255|91,\s*75,\s*255|139,\s*123,\s*255/.test(bg),
          faq:s.querySelectorAll('.cofaq details').length,q:TX[l].coQ.length,done:TX[l].coB_done,r0:TX[l].coR_last(0),over:document.querySelector('#mp').scrollWidth-document.querySelector('#mp').clientWidth}},lang);
      assert(A.h===A.done.h&&A.p===A.done.p,`${tag} today's call is not the coaching output ${A.h}`);
      assert(A.why.length===3&&A.why[2]===A.r0&&/\d+%/.test(A.why[0]),`${tag} facts ${A.why}`);
      assert(!A.dead.length,`${tag} buttons without an action ${A.dead}`);assert(!A.purple,`${tag} purple surface`);
      assert(!/undefined|NaN|\$\{|=>/.test(A.txt),`${tag} raw text in coach`);assert(A.faq===A.q&&A.over<=0,`${tag} questions ${A.faq}/${A.q} overflow ${A.over}`);
      await click(p,'#mp .cofaq summary');await wait(p,200);assert(await p.evaluate(()=>document.querySelector('#mp .cofaq details').open),`${tag} question did not open`);
      await click(p,'#mp .coact [data-act]');await wait(p,600);assert(!p.errors.length,`${tag} errors ${p.errors}`);await p.ctx.close();
      /* new user: the call for no history, no facts list */
      p=await page({lang,data:{'gym.settings':{plan:{}}}});await openCo(p);
      const B=await p.evaluate(l=>({h:document.querySelector('#mp .cobrief h3')?.textContent,why:document.querySelectorAll('#mp .cowhy li').length,exp:TX[l].coB_new.h}),lang);
      assert(B.h===B.exp&&B.why===0,`${tag} new-user call ${JSON.stringify(B)}`);await p.ctx.close()}
  },
  /* Phase 3B step 8 · QA-1: Stats period records are the weekly summary's records of each week in the period (once per
     exercise), so a week's record is always in the period count. Four workouts in one week with no earlier history: 0 in both. */
  async qaRecordRules(){const now=Date.now(),D=864e5,M=6e4;
    const W=(id,t,w,r=8,n='לחיצת חזה במוט')=>({id,name:'x',start:t,end:t+30*M,ex:[{name:n,note:'',sets:[1,2,3].map(()=>({w:String(w),r:String(r),done:true}))}]});
    const cases=[
      ['fresh week',[W('a',now-40*M,60),W('b',now-30*M,65),W('c',now-20*M,70),W('d',now-10*M,75)],0,0],
      ['earlier history before the period',[W('a',now-10*M,70),W('o',now-40*D,60)],1,1],
      ['earlier history inside the period',[W('a',now-10*M,70),W('o',now-20*D,60)],1,1],
      ['record in an earlier week only',[W('a',now-10*M,65),W('m',now-12*D,70),W('o',now-45*D,60)],0,1],
      ['same exercise in two weeks counts once',[W('a',now-10*M,75),W('m',now-12*D,70),W('o',now-45*D,60)],1,1]];
    for(const lang of['he','en','ru'])for(const[name,hist,week,p4]of cases){const tag=`${lang}: ${name}:`;
      const p=await page({lang,data:{'gym.hist':hist.sort((a,b)=>b.start-a.start),'gym.profile':PROFILE,'gym.settings':{plan:{}},'gym.stsub':'sum'}});
      await click(p,'#t-stats');await wait(p,500);await click(p,'#sp-28');await wait(p,300);
      const R=await p.evaluate(l=>{const lab=TX[l].wkPRs.toLocaleLowerCase(l==='he'?'he-IL':l==='ru'?'ru-RU':'en-US'),sm=document.querySelector('.wkcard small').textContent,m=sm.match(new RegExp('(\\d+) '+lab));
        return{week:m?+m[1]:null,p4:+document.querySelectorAll('.sttot .hxnum b')[2].textContent,list:document.querySelectorAll('.strec li').length,note:document.querySelector('.strecp')?.textContent===TX[l].stRecP}},lang);
      assert(R.week===week,`${tag} weekly summary records ${R.week}, expected ${week}`);
      assert(R.p4===p4&&R.list===p4,`${tag} 4-week records ${R.p4} (list ${R.list}), expected ${p4}`);
      assert(R.note,`${tag} record definition note missing`);
      await click(p,'.wkcard');await wait(p,500);const sh=await p.evaluate(l=>{const s=[...document.querySelectorAll('#mp div')].find(d=>d.querySelector(':scope>span')?.textContent===TX[l].wkPRs);return s?+s.querySelector('b').textContent:null},lang);
      assert(sh===week,`${tag} weekly sheet records ${sh}, expected ${week}`);assert(!p.errors.length,`${tag} errors ${p.errors}`);await p.ctx.close()}
  },
  /* QA-2: the coach's "sets a week" and Stats' 7-day sets count the same way; with less than 14 days of history the coach
     averages over the history it has (at least 7 days), so a first week reads the same as Stats. */
  async qaCoachSets(){const now=Date.now(),D=864e5,M=6e4;
    const W=(id,t)=>({id,name:'x',start:t,end:t+30*M,ex:[{name:'לחיצת חזה במוט',note:'',sets:[1,2].map(()=>({w:'60',r:'8',done:true}))}]});
    const openCo=async p=>{await click(p,'#hmenu');await wait(p,400);await click(p,'#nav [data-go=coach]');await wait(p,700)};
    for(const lang of['he','en','ru']){const tag=lang+':';
      /* A. first week: 3 workouts × 2 chest sets = 6 in Stats and about 6 a week in the coach (was 3) */
      let p=await page({lang,data:{'gym.hist':[W('a',now-10*M),W('b',now-D-10*M),W('c',now-2*D-10*M)],'gym.profile':PROFILE,'gym.settings':{plan:{}},'gym.stsub':'sum'}});
      await click(p,'#t-stats');await wait(p,500);
      const st=await p.evaluate(l=>{const r=[...document.querySelectorAll('.bars .br')].find(x=>x.querySelector('span').textContent===MN.ch[l==='he'?0:l==='en'?1:2]||x.querySelector('span').textContent.includes(TX[l].mus?.ch||'@@'));return r?+r.querySelector('em').textContent:null},lang);
      await openCo(p);const co=await p.evaluate(l=>{const li=[...document.querySelectorAll('#mp .coins li')].find(x=>x.querySelector('b').textContent.includes(TX[l].coI_low('X',0).t.replace('X','')));return li?li.querySelector('p').textContent:''},lang);
      assert(st===6,`${tag} Stats chest sets ${st}, expected 6`);
      assert(/(^|\D)6(\D|$)/.test(co)&&/14/.test(co),`${tag} coach low-sets insight "${co}" should say about 6 a week over the last 14 days`);await p.ctx.close();
      /* B. longer history: the 14-day average is kept (6 sets in 14 days = 3 a week) */
      p=await page({lang,data:{'gym.hist':[W('a',now-10*M),W('b',now-5*D),W('c',now-10*D),W('o',now-40*D)],'gym.profile':PROFILE,'gym.settings':{plan:{}}}});await openCo(p);
      const co2=await p.evaluate(l=>{const li=[...document.querySelectorAll('#mp .coins li')].find(x=>x.querySelector('b').textContent.includes(TX[l].coI_low('X',0).t.replace('X','')));return li?li.querySelector('p').textContent:''},lang);
      assert(/(^|\D)3(\D|$)/.test(co2),`${tag} coach 14-day average "${co2}" should be about 3 a week`);assert(!p.errors.length,`${tag} errors ${p.errors}`);await p.ctx.close()}
  },
  /* QA-3 / QA-4: exercise search results have no empty or doubled separators, and machine exercises are not tagged "pull". */
  async qaSearchResults(){const Q={he:['כפיפה','חתירה','לחיצה','מכונה','curl','row'],en:['curl','row','press','machine','raise','extension','pull'],ru:['сгибание','тяга','жим','тренажер','curl','row']};
    for(const lang of['he','en','ru']){const p=await page({lang,data:{'gym.settings':{plan:{}}}});await click(p,'#t-lib');await wait(p,400);
      for(const q of Q[lang]){await p.fill('#lq',q);await wait(p,400);
        const R=await p.evaluate(l=>[...document.querySelectorAll('.xsr')].map(x=>({n:x.querySelector('.xsnm').dataset.n,meta:x.querySelector('div>span').textContent,mus:x.querySelector('.mus')?.textContent||'',pull:TX[l].xcon.pull})),lang);
        assert(R.length>0,`${lang}: "${q}" no results`);
        const bad=R.filter(r=>/·\s*$|^\s*·|·\s*·/.test(r.meta)||/·\s*$|·\s*·/.test(r.mus));assert(!bad.length,`${lang}: "${q}" separators: ${JSON.stringify(bad.slice(0,3))}`);
        const mp=R.filter(r=>['לחיצת חזה במכונה','פרפר במכונה'].includes(r.n)&&r.meta.includes('· '+r.pull));assert(!mp.length,`${lang}: "${q}" machine tagged pull: ${mp.map(r=>r.n)}`);
        if(['row','חתירה','тяга'].includes(q))assert(!R.some(r=>['לחיצת חזה במכונה','פרפר במכונה'].includes(r.n)),`${lang}: "${q}" lists a chest machine`);}
      assert(!p.errors.length,`${lang}: errors ${p.errors}`);await p.ctx.close()}
  },
  /* Phase 3B step 8 · accessibility sweep at 360 px in he/en/ru: on Home, Program, Exercises (list, search, details),
     Profile, settings, Stats (overview, strength, weekly sheet), Coach and the active workout every visible control has a
     name, every field a label, no id is used twice, no target is smaller than 24 px, and the page language/direction match. */
  async a11yScreens(){const now=Date.now();
    const AUDIT=()=>{const vis=e=>{const r=e.getBoundingClientRect(),s=getComputedStyle(e);return r.width>0&&r.height>0&&s.visibility!=='hidden'&&!e.closest('[hidden],[aria-hidden=true]')};
      const name=e=>(e.getAttribute('aria-label')||(e.getAttribute('aria-labelledby')&&document.getElementById(e.getAttribute('aria-labelledby'))?.textContent)||e.textContent||e.getAttribute('title')||e.value||(e.id&&document.querySelector(`label[for="${e.id}"]`)?.textContent)||e.closest('label')?.textContent||e.getAttribute('placeholder')||'').trim();
      const root=document.querySelector('#m.on #mp')||document.querySelector('#view'),bad=[];
      for(const e of root.querySelectorAll('button,a[href],[role=button],[role=tab],summary')){if(!vis(e))continue;if(!name(e))bad.push('unnamed '+e.outerHTML.slice(0,80));const r=e.getBoundingClientRect();if(Math.min(r.width,r.height)<24&&!e.closest('p,.note'))bad.push(`small ${Math.round(r.width)}x${Math.round(r.height)} `+e.outerHTML.slice(0,60))}
      for(const e of root.querySelectorAll('input,select,textarea')){if(vis(e)&&e.type!=='hidden'&&e.type!=='file'&&!name(e))bad.push('no label '+e.outerHTML.slice(0,80))}
      const ids={};document.querySelectorAll('[id]').forEach(e=>ids[e.id]=(ids[e.id]||0)+1);Object.keys(ids).filter(k=>ids[k]>1).forEach(k=>bad.push('duplicate id '+k));
      return{bad,lang:document.documentElement.lang,dir:document.documentElement.dir}};
    const ev=(p,f)=>p.evaluate(f);const close=p=>ev(p,()=>document.querySelector('#m.on [data-act=close]')?.click());
    for(const lang of['he','en','ru']){const p=await page({lang,w:360,h:740,data:{...SEED(),'gym.bw':[{id:'b1',t:now-36e5,kg:80},{id:'b2',t:now-20*864e5,kg:81}]}});
      const steps=[['home',()=>click(p,'#t-now')],['program',()=>click(p,'#t-pg')],['library',()=>click(p,'#t-lib')],['search',()=>p.fill('#lq','press')],['details',()=>click(p,'.xsnm')],
        ['profile',async()=>{await close(p);await wait(p,300);await click(p,'#t-me')}],['settings',()=>click(p,'.meset [data-go=settings]')],
        ['stats',async()=>{await close(p);await wait(p,300);await click(p,'#t-stats');await wait(p,600);await ev(p,()=>document.querySelector('[data-act=stSub][data-v=sum]').click())}],
        ['strength',()=>ev(p,()=>document.querySelector('[data-act=stSub][data-v=str]').click())],
        ['week sheet',async()=>{await ev(p,()=>document.querySelector('[data-act=stSub][data-v=sum]').click());await wait(p,300);await click(p,'.wkcard')}],
        ['coach',async()=>{await close(p);await wait(p,300);await click(p,'#t-now');await wait(p,300);await click(p,'#hmenu');await wait(p,300);await click(p,'#nav [data-go=coach]')}],
        ['workout',async()=>{await close(p);await wait(p,300);await ev(p,()=>document.querySelector('#dock [data-act]')?.click())}]];
      for(const[n,f]of steps){try{await f()}catch(e){throw new Error(`${lang}: ${n}: ${e.message.split('\n')[0]}`)}await wait(p,600);const A=await p.evaluate(AUDIT);
        assert(A.lang===lang&&A.dir===(lang==='he'?'rtl':'ltr'),`${lang}: ${n}: document ${A.lang}/${A.dir}`);
        assert(!A.bad.length,`${lang}: ${n}: ${A.bad.slice(0,4).join(' | ')}`)}
      assert(!p.errors.length,`${lang}: errors ${p.errors}`);await p.ctx.close()}
  },
  /* Phase 4A · backup and restore integrity (fictional data). Helpers: a workout with n completed sets; import text through
     the settings sheet; a snapshot of every stored key. */
  async bkPartialFull(){const now=Date.now(),t=now-3*864e5,M=6e4;
    const sets=(n,w=60)=>Array.from({length:n},(_,i)=>({w:String(w+i*2.5),r:'8',done:true}));
    const full={id:'wFULL1',name:'Push',start:t,end:t+50*M,ex:[{name:'לחיצת חזה במוט',note:'',sets:sets(4)},{name:'סקוואט',note:'',sets:sets(3,80)}]};
    const part={id:'wFULL1',name:'Push',start:t,end:t+20*M,ex:[{name:'לחיצת חזה במוט',note:'',sets:sets(2)}]};
    const other={id:'wOTHER',name:'Legs',start:t-2*864e5,end:t-2*864e5+40*M,ex:[{name:'סקוואט',note:'',sets:sets(3,90)}]};
    const bk=h=>JSON.stringify({app:'gym-log',v:2,made:now,hist:h,routines:[],bw:[]});
    const cnt=w=>w.ex.reduce((a,e)=>a+e.sets.filter(s=>s.done).length,0);
    /* A. this device has the partial copy; the full backup brings back the completed sets, no duplicate */
    let p=await page({data:{'gym.hist':[part,other],'gym.settings':{plan:{}}}});await bkImp(p,bk([full,other]));
    let H=await store(p,'gym.hist');assert(H.length===2&&cnt(H.find(w=>w.id==='wFULL1'))===7,`A partial then full: ${H.length} workouts, ${cnt(H.find(w=>w.id==='wFULL1'))} sets (want 2, 7)`);
    assert((await bkMsg(p)).includes(await p.evaluate(()=>TX.he.bkRes({upd:1}))),`A message "${await bkMsg(p)}"`);await p.ctx.close();
    /* B. this device has the full copy; a partial backup never replaces it */
    p=await page({data:{'gym.hist':[full],'gym.settings':{plan:{}}}});const s0=await snap(p);await bkImp(p,bk([part]));
    H=await store(p,'gym.hist');assert(H.length===1&&cnt(H[0])===7,`B full then partial: ${H.length} workouts, ${cnt(H[0])} sets`);assert(await snap(p)===s0,'B data changed');await p.ctx.close();
    /* C. a backup holding both copies of one workout keeps the fuller one */
    p=await page({data:{'gym.settings':{plan:{}}}});await bkImp(p,bk([part,full,other]));H=await store(p,'gym.hist');
    assert(H.length===2&&cnt(H.find(w=>w.id==='wFULL1'))===7,`C both copies in one file: ${H.length} workouts`);
    /* C2. the partial copy's note was typed further before finishing: the full copy still wins, with its note */
    await p.ctx.close();p=await page({data:{'gym.hist':[{...part,ex:[{...part.ex[0],note:'Good'}]}],'gym.settings':{plan:{}}}});
    await bkImp(p,bk([{...full,ex:[{...full.ex[0],note:'Good session'},full.ex[1]]}]));H=await store(p,'gym.hist');
    assert(cnt(H[0])===7&&H[0].ex[0].note==='Good session',`C2 note typed further: ${cnt(H[0])} sets, note "${H[0].ex[0].note}"`);
    /* D. a partial set done out of order (set 1 open, set 2 done) is still covered by the full copy */
    await p.ctx.close();const part2={...part,ex:[{name:'לחיצת חזה במוט',note:'',sets:[sets(4)[1]]}]};
    p=await page({data:{'gym.hist':[part2],'gym.settings':{plan:{}}}});await bkImp(p,bk([full]));H=await store(p,'gym.hist');
    assert(H.length===1&&cnt(H[0])===7,`D out-of-order partial: ${cnt(H[0])} sets`);assert(!p.errors.length,p.errors.join('|'));await p.ctx.close()},
  async bkRepeatImport(){const now=Date.now();const W=(id,d,w)=>({id,name:'x',start:now-d*864e5,end:now-d*864e5+36e5,ex:[{name:'חתירה במוט',note:'',sets:[{w:String(w),r:'8',done:true}]}]});
    const text=JSON.stringify({app:'gym-log',v:2,made:now,hist:[W('r1',9,50),W('r2',6,52),W('r3',3,55)],routines:[{id:'rt1',name:'A',created:now-9e8,ex:['חתירה במוט']}],bw:[{id:'b1',t:now-864e5,kg:70.5}],meas:[{id:'m1',t:now-864e5,v:{waist:80}}],cardio:[],stretch:[]});
    for(const lang of['he','en','ru']){const p=await page({lang,data:{'gym.hist':[W('mine',1,60)],'gym.settings':{plan:{}}}});
      await bkImp(p,text);const s1=await snap(p);const H=await store(p,'gym.hist');assert(H.length===4,`${lang}: first import ${H.length} workouts`);
      await bkImp(p,text);assert(await snap(p)===s1,`${lang}: second import changed stored data`);
      const m=await bkMsg(p),exp=await p.evaluate(l=>TX[l].bkRes({same:3}),lang);assert(m===exp,`${lang}: repeat message "${m}" want "${exp}"`);
      await bkImp(p,text);assert(await snap(p)===s1,`${lang}: third import changed stored data`);assert(!p.errors.length,p.errors.join('|'));await p.ctx.close()}},
  async bkInvalidFiles(){const now=Date.now(),w={id:'ok1',name:'x',start:now-864e5,end:now-864e5+36e5,ex:[{name:'סקוואט',note:'',sets:[{w:'80',r:'5',done:true}]}]};
    const good={app:'gym-log',v:2,made:now,hist:[w],routines:[],bw:[],settings:{rest:180}};
    const cases=[['empty',''],['not JSON','{"app":"gym-log","hist":[{"id":"x"'],['truncated',JSON.stringify(good).slice(0,-20)],['other app',JSON.stringify({...good,app:'other'})],
      ['array',JSON.stringify([good])],['hist not a list',JSON.stringify({...good,hist:{a:w}})],['bw not a list',JSON.stringify({...good,bw:'x'})],['settings a string',JSON.stringify({...good,settings:'x'})],
      ['damaged workout (no id)',JSON.stringify({...good,hist:[w,{...w,id:undefined}]})],['damaged workout (bad start)',JSON.stringify({...good,hist:[w,{...w,id:'z',start:'soon'}]})],
      ['damaged exercise list',JSON.stringify({...good,hist:[w,{...w,id:'z',ex:'x'}]})],['newer format',JSON.stringify({...good,v:3})],['null',JSON.stringify(null)]];
    for(const lang of['he','en']){const p=await page({lang});const s0=await snap(p);
      for(const[name,text]of cases){await bkImp(p,text);const m=await bkMsg(p);
        assert(await snap(p)===s0,`${lang}: "${name}" changed stored data`);
        const exp=await p.evaluate(([l,n])=>n==='newer format'?TX[l].bkNewer:/damaged/.test(n)?TX[l].bkDmg(1):TX[l].badBackup,[lang,name]);assert(m===exp,`${lang}: "${name}" message "${m}" want "${exp}"`)}
      assert(!p.errors.length,p.errors.join('|'));await p.ctx.close()}},
  async bkConflicts(){const now=Date.now(),t=now-2*864e5;const mk=(id,w,note='',st=t)=>({id,name:'Pull',start:st,end:st+36e5,ex:[{name:'חתירה במוט',note,sets:[{w:String(w),r:'8',done:true},{w:String(w),r:'8',done:true}]}]});
    const bk=h=>JSON.stringify({app:'gym-log',v:2,made:now,hist:h});
    /* edited differently on two devices (weights changed): this device's copy is kept, nothing duplicated, reported */
    for(const lang of['he','en','ru']){let p=await page({lang,data:{'gym.hist':[mk('c1',60)],'gym.settings':{plan:{}}}});const s0=await snap(p);await bkImp(p,bk([mk('c1',62.5)]));
      assert(await snap(p)===s0,`${lang}: conflicting copy changed data`);const m=await bkMsg(p),exp=await p.evaluate(l=>TX[l].bkRes({conf:1}),lang);assert(m===exp,`${lang}: conflict message "${m}" want "${exp}"`);await p.ctx.close();
      /* the same workout saved under another id (same start, same sets): not added again */
      p=await page({lang,data:{'gym.hist':[mk('c1',60)],'gym.settings':{plan:{}}}});const s1=await snap(p);await bkImp(p,bk([mk('c9',60)]));assert(await snap(p)===s1,`${lang}: same workout under a new id was added`);
      /* another id with the same start but different sets: ambiguous, not added */
      await bkImp(p,bk([mk('c8',70)]));assert(await snap(p)===s1,`${lang}: ambiguous same-start workout was added`);
      /* same sets, a different note: this device's note is kept (no silent overwrite) */
      await p.ctx.close();p=await page({lang,data:{'gym.hist':[mk('c1',60,'mine')],'gym.settings':{plan:{}}}});const s2=await snap(p);
      await bkImp(p,bk([mk('c1',60,'other note')]));assert(await snap(p)===s2,`${lang}: note overwritten`);
      /* same sets, the backup's note continues this device's note (typed further during the workout): taken */
      await bkImp(p,bk([mk('c1',60,'mine, felt strong')]));assert((await store(p,'gym.hist'))[0].ex[0].note==='mine, felt strong',`${lang}: extended note not taken`);
      await p.ctx.close();p=await page({lang,data:{'gym.hist':[mk('c1',60)],'gym.settings':{plan:{}}}});
      /* a genuinely new workout in the same file is still added */
      await bkImp(p,bk([mk('c1',62.5),mk('n1',50,'',t-864e5)]));const H=await store(p,'gym.hist');assert(H.length===2&&H.find(w=>w.id==='c1').ex[0].sets[0].w==='60',`${lang}: mixed file ${H.map(w=>w.id)}`);
      assert(!p.errors.length,p.errors.join('|'));await p.ctx.close()}},
  async bkOversize(){const now=Date.now(),w=i=>({id:'o'+i,name:'x',start:now-(i+1)*6e4,end:now-i*6e4,ex:[{name:'סקוואט',note:'',sets:[{w:'80',r:'5',done:true}]}]});
    const p=await page({lang:'en'});const s0=await snap(p);
    /* pasted text over 10 MB */
    await p.evaluate(()=>{document.querySelector('#hset').click()});await wait(p,600);
    await p.evaluate(()=>{const big=JSON.stringify({app:'gym-log',v:2,hist:[],pad:'x'.repeat(10.2e6)});document.querySelector('#bk').value=big});await click(p,'[data-act=importB]');await wait(p,800);
    assert(await bkMsg(p)===await p.evaluate(()=>TX.en.bkBig),`pasted >10 MB: "${await bkMsg(p)}"`);assert(await snap(p)===s0,'pasted >10 MB changed data');
    /* too many workouts in an otherwise valid file */
    const many=JSON.stringify({app:'gym-log',v:2,hist:Array.from({length:20001},(_,i)=>w(i))});await bkImp(p,many,true);
    assert(await bkMsg(p)===await p.evaluate(()=>TX.en.bkBig),`20001 workouts: "${await bkMsg(p)}"`);assert(await snap(p)===s0,'too many workouts changed data');
    /* a file over 10 MB chosen with "Open file" is refused before it is read */
    const fs=require('fs'),os=require('os'),f=path.join(os.tmpdir(),'hx-big-backup.json');fs.writeFileSync(f,JSON.stringify({app:'gym-log',v:2,hist:[],pad:'x'.repeat(10.5e6)}));
    await p.setInputFiles('#bkf',f);await wait(p,1200);fs.unlinkSync(f);
    assert(await bkMsg(p)===await p.evaluate(()=>TX.en.bkBig),`file >10 MB: "${await bkMsg(p)}"`);assert(await snap(p)===s0,'file >10 MB changed data');
    /* a normal file through "Open file" still imports */
    const g=path.join(os.tmpdir(),'hx-ok-backup.json');fs.writeFileSync(g,JSON.stringify({app:'gym-log',v:2,hist:[w(1)]}));await p.setInputFiles('#bkf',g);await wait(p,1200);fs.unlinkSync(g);
    assert((await store(p,'gym.hist')).some(x=>x.id==='o1'),'normal file not imported');assert(!p.errors.length,p.errors.join('|'));await p.ctx.close()},
  async bkSafeRestore(){const now=Date.now(),t=now-30*6e4;
    /* the open workout's recovery copy (Phase 2.1) restores once; the open workout itself is untouched; a repeat is a no-op */
    const cur={id:'live1',name:'Push',start:t,ex:[{name:'לחיצת חזה במוט',note:'',sets:[{w:'60',r:'8',done:true},{w:'60',r:'',done:false}]}]};
    let p=await page({data:{...SEED(),'gym.cur':cur}});const h0=(await store(p,'gym.hist')).length;
    const rec=JSON.stringify({app:'gym-log',v:2,hist:[{id:'live1',name:'Push',start:t,end:now,ex:[{name:'לחיצת חזה במוט',note:'',sets:[{w:'60',r:'8',done:true}]}]}]});
    await bkImp(p,rec);const s1=await snap(p);await bkImp(p,rec);const H=await store(p,'gym.hist'),C=await store(p,'gym.cur');
    assert(H.length===h0+1&&C&&C.id==='live1'&&C.ex[0].sets.length===2,`open workout: hist ${H.length}/${h0+1}, cur ${C&&C.id} ${C&&C.ex[0].sets.length}`);assert(await snap(p)===s1,'second restore changed data');await p.ctx.close();
    /* an older program in a backup does not replace this device's newer program */
    const pr=(cr,lvl)=>({created:cr,split:'fb',lvl,goal:1,days:[{dow:1,t:'full',A:[{n:'סקוואט',k:'qd',c:1,s:3,r:'8-10',rest:120}],B:[{n:'סקוואט',k:'qd',c:1,s:3,r:'8-10',rest:120}]}]});
    p=await page({data:{...SEED(),'gym.program':pr(now-864e5,2)}});const k='gym.program';
    const before=await p.evaluate(k=>localStorage.getItem(k),k);await bkImp(p,JSON.stringify({app:'gym-log',v:2,hist:[],program:pr(now-30*864e5,0)}));
    assert(await p.evaluate(k=>localStorage.getItem(k),k)===before,'older program replaced the newer one');
    await bkImp(p,JSON.stringify({app:'gym-log',v:2,hist:[],program:pr(now-36e5,0)}));assert(JSON.parse(await p.evaluate(k=>localStorage.getItem(k),k)).lvl===0,'newer program not restored');await p.ctx.close();
    /* a v1 backup (first release: hist and routines only) still restores */
    p=await page({data:{'gym.settings':{plan:{}}}});await bkImp(p,JSON.stringify({app:'gym-log',v:1,hist:[{id:'v1a',name:'Old',start:now-9e8,end:now-9e8+36e5,ex:[{name:'סקוואט',note:'',sets:[{w:'70',r:'5',done:true}]}]}],routines:[{id:'v1r',name:'R',created:now-9e8,ex:['סקוואט']}]}));
    assert((await store(p,'gym.hist')).length===1&&(await store(p,'gym.routines')).length===1,'v1 backup not restored');assert(!p.errors.length,p.errors.join('|'));await p.ctx.close()},
  async staticChecks(){const out=[];const sw=fs.readFileSync(path.join(ROOT,'sw.js'),'utf8');
    const shell=JSON.parse(sw.match(/const SHELL=(\[[^\]]*\])/)[1].replace(/'/g,'"'));
    for(const f of shell)if(f!=='./')assert(fs.existsSync(path.join(ROOT,f)),'sw.js caches a missing file: '+f);
    const p=await page({data:{}});const keys=await p.evaluate(()=>{const o={};for(const l of['he','en','ru'])o[l]=Object.keys(TX[l]||{});return o}).catch(()=>null);await p.ctx.close();
    if(keys){for(const a of['en','ru']){const miss=keys.he.filter(k=>!keys[a].includes(k));if(miss.length)out.push(`${a} is missing ${miss.length} text keys: ${miss.slice(0,12).join(', ')}`)}
      const extra=keys.en.filter(k=>!keys.he.includes(k));if(extra.length)out.push(`he is missing ${extra.length} text keys present in en: ${extra.slice(0,12).join(', ')}`)}
    else out.push('could not read the text tables (TX is not global)');return out},

  /* ---------- Phase 2 regression tests ---------- */
  /* B2: application files changed since production must come with a higher sw.js VERSION. */
  async swVersion(){const r=require('./check-sw-version.js').check();assert(!r.problems.length,r.problems.join(' | '));return[`base ${r.base} gym-v${r.was} → gym-v${r.now}, ${r.app.length} app file(s) changed`]},
  /* B1: storage full while finishing: no "well done", workout kept, old records untouched, backup holds the workout, retry saves it. */
  async storageFull(){const seed=SEED(),p=await page({lang:'en',quota:true,data:{...seed,'gym.cur':CUR(3,3)}});
    const before=await p.evaluate(()=>localStorage.getItem('gym.hist'));await fillStorage(p,0);
    await click(p,'[data-act=finish]');await wait(p,500);const y=await p.$('[data-act=askY]');if(y)await y.evaluate(x=>x.click());await wait(p,1000);
    const h2=await p.$eval('#m.on h2',x=>x.textContent).catch(()=>'');assert(/not saved/i.test(h2),'finish under a full storage showed: '+h2);
    assert(await p.$('#lswarn'),'no storage warning shown');
    const [dl]=await Promise.all([p.waitForEvent('download'),click(p,'#m.on [data-act=bkFile]')]);const bk=JSON.parse(fs.readFileSync(await dl.path(),'utf8'));
    assert(bk.app==='gym-log'&&bk.hist.some(w=>w.id==='cur1'),'backup file does not contain the unsaved workout');
    await click(p,'#m.on [data-act=close]');await wait(p,300);
    await p.evaluate(()=>document.querySelector('[data-act=addSet]')?.click());await wait(p,300);
    const t=await p.$eval('#toastm',x=>x.textContent).catch(()=>'');assert(!t||/not saved/i.test(t),'a success message was shown while saving fails: '+t);
    assert(await p.evaluate(()=>localStorage.getItem('gym.hist'))===before,'saved history changed while storage was full');
    assert((await store(p,'gym.cur'))?.id==='cur1','in-progress workout lost from storage');
    await p.evaluate(()=>window.__quota=0);await click(p,'#lswarn [data-act=lsRetry]');await wait(p,500);
    assert(!await p.$('#lswarn'),'warning still shown after space was freed and Try again tapped');
    assert(/well done/i.test(await sheetTitle(p)),'Try again did not complete the unsaved finish');
    const H=await store(p,'gym.hist');assert(H.length===seed['gym.hist'].length+1&&H.some(w=>w.id==='cur1'),'workout not saved after retry');
    assert(!await store(p,'gym.cur'),'workout still in progress after a successful finish');
    assert(!p.errors.length,p.errors.join(' | '));await p.ctx.close()},
  /* B1: storage full during a workout (marking a set): warning appears at once. */
  async storageFullDuringWorkout(){const p=await page({lang:'ru',quota:true,data:{'gym.cur':CUR(3,0)}});await fillStorage(p,0);
    await click(p,'[data-act=addSet]');await wait(p,500);const w=await p.$eval('#lswarn',x=>x.innerText).catch(()=>'');
    assert(/Данные не сохраняются/.test(w),'no Russian storage warning: '+w);assert(!p.errors.length,p.errors.join(' | '));await p.ctx.close()},
  /* B1: storage blocked by the browser: the app still opens and says that nothing will be kept. */
  async storageBlocked(){const ctx=await browser.newContext({viewport:{width:1280,height:900}});await ctx.route(/firebase|googleapis|gstatic|youtube/,r=>r.abort());
    await ctx.addInitScript(()=>{Object.defineProperty(window,'localStorage',{configurable:true,get(){throw new DOMException('denied','SecurityError')}})});
    const p=await ctx.newPage();const E=[];p.on('pageerror',e=>E.push(e.message));await p.goto(BASE+'/index.html');await wait(p,1200);
    assert(await p.evaluate(()=>document.getElementById('view').children.length>0),'app did not render');
    const w=await p.$eval('#lswarn',x=>x.innerText).catch(()=>'');assert(/חוסם/.test(w),'no blocked-storage warning: '+w);
    assert(!E.length,E.join(' | '));await ctx.close()},
  /* P2.1: storage full, workout NOT finished: the warning's backup holds the workout in progress (done sets only), and
     saved history is unchanged in the file. */
  async recoveryExportFull(){const seed=SEED(),p=await page({lang:'en',quota:true,data:{...seed,'gym.cur':CUR(4,2)}});await fillStorage(p,0);
    await click(p,'[data-act=addSet]');await wait(p,500);assert(await p.$('#lswarn'),'no warning');
    const bk=await backupFile(p,'#lswarn [data-act=bkFile]');const w=bk.hist.find(x=>x.id==='cur1');
    assert(w&&w.ex[0].sets.length===2&&w.ex[0].sets.every(s=>s.done),'backup does not hold the 2 logged sets of the open workout');
    assert(bk.hist.length===seed['gym.hist'].length+1&&!dupes(bk.hist),'backup history count wrong or duplicated');
    for(const o of seed['gym.hist'])assert(JSON.stringify(bk.hist.find(x=>x.id===o.id))===JSON.stringify(o),'a saved workout differs in the backup: '+o.id);
    assert(!p.errors.length,p.errors.join(' | '));await p.ctx.close()},
  /* P2.1: storage blocked (writes refused): the open workout can still be exported. */
  async recoveryExportBlocked(){const seed=SEED(),data={...seed,'gym.cur':CUR(3,1)};
    const ctx=await browser.newContext({viewport:{width:390,height:844}});await ctx.route(/firebase|googleapis|gstatic|youtube/,r=>r.abort());
    await ctx.addInitScript(d=>{const m=new Map(Object.entries(d).map(([k,v])=>[k,JSON.stringify(v)]));m.set('gym.lang','"en"');
      const fake={getItem:k=>m.has(k)?m.get(k):null,setItem(){throw new DOMException('denied','SecurityError')},removeItem(){throw new DOMException('denied','SecurityError')},key:i=>[...m.keys()][i]??null,get length(){return m.size},clear(){}};
      Object.defineProperty(window,'localStorage',{configurable:true,get:()=>fake})},data);
    const p=await ctx.newPage();const E=[];p.on('pageerror',e=>E.push(e.message));await p.goto(BASE+'/index.html');await wait(p,1100);
    assert(/blocking/i.test(await p.$eval('#lswarn',x=>x.innerText).catch(()=>'')),'no blocked warning');
    const bk=await backupFile(p,'#lswarn [data-act=bkFile]');const w=bk.hist.find(x=>x.id==='cur1');
    assert(w&&w.ex[0].sets.length===1,'blocked: backup does not hold the open workout');assert(!dupes(bk.hist),'duplicates in backup');
    await click(p,'#lswarn [data-act=lsRetry]');await wait(p,400);assert(await p.$('#lswarn'),'retry claimed success while storage is blocked');
    assert(!/Saved\. Everything/.test(await p.$eval('#toastm',x=>x.textContent)),'success toast shown while blocked');
    assert(!E.length,E.join(' | '));await ctx.close()},
  /* P2.1: restoring the recovery backup never overwrites or duplicates: (a) same device, workout still open, then finished;
     (b) a device that already has the finished (fuller) version; (c) the same file restored twice. */
  async recoveryImport(){const seed=SEED(),p=await page({lang:'en',quota:true,perm:['clipboard-read','clipboard-write'],data:{...seed,'gym.cur':CUR(4,2)}});
    await fillStorage(p,0);await click(p,'[data-act=addSet]');await wait(p,400);const bk=await backupFile(p,'#lswarn [data-act=bkFile]');
    await p.evaluate(()=>window.__quota=0);await click(p,'#lswarn [data-act=lsRetry]');await wait(p,500);assert(!await p.$('#lswarn'),'retry failed after space was freed');
    await restore(p,bk);await restore(p,bk);let H=await store(p,'gym.hist');
    assert(H.length===seed['gym.hist'].length+1&&!dupes(H),`(a/c) after restoring twice: ${H.length} records, ${dupes(H)} duplicates`);
    await p.evaluate(()=>{const x=[...document.querySelectorAll('[data-act=done]')].find(e=>!e.classList.contains('on')&&e.getAttribute('aria-pressed')!=='true');x?.click()});await wait(p,300);
    await finish(p);H=await store(p,'gym.hist');const w=H.find(x=>x.id==='cur1');
    assert(H.length===seed['gym.hist'].length+1&&!dupes(H),'(a) finishing after restore duplicated the workout');assert(w.ex[0].sets.length===3,'(a) finished workout does not have all 3 logged sets');
    for(const o of seed['gym.hist'])assert(JSON.stringify(H.find(x=>x.id===o.id))===JSON.stringify(o),'(a) an existing workout was changed: '+o.id);
    await p.ctx.close();
    const full={...w};const q=await page({lang:'en',data:{...seed,'gym.hist':[full,...seed['gym.hist']]}});await restore(q,bk);H=await store(q,'gym.hist');
    assert(H.length===seed['gym.hist'].length+1&&!dupes(H),'(b) duplicate on a device that has the finished workout');
    assert(H.find(x=>x.id==='cur1').ex[0].sets.length===3,'(b) the finished workout was overwritten by the older partial copy');
    assert(!q.errors.length,q.errors.join(' | '));await q.ctx.close()},
  /* P2.1 (requirement 3): history saves but clearing the in-progress workout fails. No duplicate; reopening does not show
     the finished workout as still open; nothing logged is lost. */
  async clearFails(){const seed=SEED(),p=await page({lang:'en',quota:true,data:{...seed,'gym.cur':CUR(3,3)}});
    await p.evaluate(()=>window.__failKeys=['gym.cur']);await finish(p);
    let H=await store(p,'gym.hist');assert(H.length===seed['gym.hist'].length+1&&!dupes(H),'history not saved once');
    assert((await store(p,'gym.cur'))?.id==='cur1','test setup: in-progress copy should still be stored');
    assert(await p.$('#lswarn'),'no warning when clearing the open workout failed');
    await p.reload();await wait(p,1000);assert(!await p.$('[data-act=finish]'),'reopened app shows the finished workout as still in progress');
    await p.evaluate(()=>window.__failKeys=[]);await p.reload();await wait(p,1000);
    H=await store(p,'gym.hist');assert(H.length===seed['gym.hist'].length+1&&!dupes(H),'duplicate after reopening');
    assert(!await store(p,'gym.cur'),'stale in-progress copy not cleared once storage works');assert(!await p.$('#lswarn'),'warning still shown with nothing pending');
    assert(H.find(x=>x.id==='cur1').ex[0].sets.length===3,'logged sets lost');
    /* an open workout with MORE sets than its history copy (e.g. a restored partial backup) is kept */
    const more=CUR(3,3);const q=await page({lang:'en',data:{...seed,'gym.hist':[{...H.find(x=>x.id==='cur1'),ex:[{name:'לחיצת חזה במוט',note:'',sets:[{w:'80',r:'5',done:true}]}]},...seed['gym.hist']],'gym.cur':more}});
    assert(await q.$('[data-act=finish]'),'an open workout with newer sets was wrongly closed');
    assert(!p.errors.length&&!q.errors.length,[...p.errors,...q.errors].join(' | '));await p.ctx.close();await q.ctx.close()},
  /* P2.1 (requirement 4): repeated failed finishes, repeated retries and repeated finishes never duplicate a workout. */
  async noDuplicates(){const seed=SEED(),p=await page({lang:'en',quota:true,data:{...seed,'gym.cur':CUR(3,3)}});
    await p.evaluate(()=>window.__failKeys=['gym.hist']);await finish(p);await click(p,'#m.on [data-act=close]').catch(()=>{});await wait(p,300);
    await finish(p);assert(/not saved/i.test(await sheetTitle(p)),'second failed finish not reported');await click(p,'#m.on [data-act=close]').catch(()=>{});await wait(p,300);
    await click(p,'#lswarn [data-act=lsRetry]');await wait(p,400);await click(p,'#lswarn [data-act=lsRetry]');await wait(p,400);
    let H=await store(p,'gym.hist');assert(H.length===seed['gym.hist'].length,'history changed while its writes fail');
    await p.evaluate(()=>window.__failKeys=[]);await click(p,'#lswarn [data-act=lsRetry]');await wait(p,1200);
    assert(/well done/i.test(await sheetTitle(p)),'retry did not complete the finish: '+await sheetTitle(p));
    H=await store(p,'gym.hist');assert(H.length===seed['gym.hist'].length+1&&!dupes(H),`after retry: ${H.length}, duplicates ${dupes(H)}`);
    assert(!await store(p,'gym.cur'),'workout still open after the completed finish');
    await click(p,'#m.on [data-act=close]').catch(()=>{});await wait(p,300);assert(!await p.$('#lswarn [data-act=lsRetry]'),'warning left after success');
    await p.reload();await wait(p,900);H=await store(p,'gym.hist');assert(H.length===seed['gym.hist'].length+1&&!dupes(H),'duplicate after reload');
    assert(!p.errors.length,p.errors.join(' | '));await p.ctx.close()},
  /* P2.1 (requirement 5): Try again reports success only when every failed write, including the unsaved finish, is saved. */
  async retryHonest(){const seed=SEED(),p=await page({lang:'en',quota:true,data:{...seed,'gym.cur':CUR(3,3)}});
    await p.evaluate(()=>window.__failKeys=['gym.hist','gym.settings']);
    await click(p,'[data-act=exMenu]');await wait(p,400);await p.selectOption('#exRest','60');await wait(p,200);await click(p,'#m.on [data-act=close]');await wait(p,300);
    assert(!(await store(p,'gym.settings'))?.restBy?.['לחיצת חזה במוט'],'test setup: settings write should have failed');
    await finish(p);await click(p,'#m.on [data-act=close]').catch(()=>{});await wait(p,300);
    await p.evaluate(()=>{window.__failKeys=['gym.hist']});await click(p,'#lswarn [data-act=lsRetry]');await wait(p,500);
    assert((await store(p,'gym.settings'))?.restBy?.['לחיצת חזה במוט']===60,'retry did not save the failed settings write');
    assert(await p.$('#lswarn'),'warning removed while history is still unsaved');
    const t=await p.$eval('#toastm',x=>x.textContent);assert(!/Saved\. Everything/.test(t),'retry reported success with history unsaved: '+t);
    assert((await store(p,'gym.hist')).length===seed['gym.hist'].length&&(await store(p,'gym.cur'))?.id==='cur1','state wrong while partially saved');
    await p.evaluate(()=>{window.__failKeys=[]});await click(p,'#lswarn [data-act=lsRetry]');await wait(p,1200);
    assert(/well done/i.test(await sheetTitle(p)),'finish not completed once everything could be saved');
    assert((await store(p,'gym.hist')).length===seed['gym.hist'].length+1&&!await store(p,'gym.cur'),'not fully saved after success');
    assert(!p.errors.length,p.errors.join(' | '));await p.ctx.close()},
  /* P2.1 (requirement 5): data other than workouts (food log) whose save failed keeps the warning until it is really saved. */
  async retryOtherData(){const p=await page({lang:'en',quota:true});await p.evaluate(()=>window.__failKeys=['gym.food']);
    await click(p,'#t-me');await wait(p,600);await click(p,'[data-act=fAdd][data-m=b]');await wait(p,500);await p.type('#fq','שיבו',{delay:20});await wait(p,400);
    await click(p,'.fdrow');await wait(p,500);await click(p,'[data-act=amSave]');await wait(p,600);
    assert(!await store(p,'gym.food'),'test setup: food write should have failed');assert(await p.$('#lswarn'),'no warning for a failed food save');
    await click(p,'#lswarn [data-act=lsRetry]');await wait(p,500);
    assert(await p.$('#lswarn'),'retry claimed success while the food log is unsaved');assert(!/Saved\. Everything/.test(await p.$eval('#toastm',x=>x.textContent)),'success toast while food unsaved');
    await p.evaluate(()=>window.__failKeys=[]);await click(p,'#lswarn [data-act=lsRetry]');await wait(p,500);
    assert(!await p.$('#lswarn'),'warning stays after the food log was saved');assert(JSON.stringify(await store(p,'gym.food')||{}).length>2,'food log not saved by retry');
    assert(!p.errors.length,p.errors.join(' | '));await p.ctx.close()},
  /* Rest: the exercise menu shows the rest the countdown uses, and changing it changes the countdown. */
  async restTimer(){const cur={...CUR(3,0)};cur.ex[0].rest=120;const p=await page({lang:'en',data:{'gym.cur':cur}});
    const menu=async()=>{await click(p,'[data-act=exMenu]');await wait(p,400);return p.$eval('#exRest',x=>+x.value)};
    const next=async()=>{await p.evaluate(()=>{const L=[...document.querySelectorAll('[data-act=done]')];const x=L.find(e=>!e.classList.contains('on')&&e.getAttribute('aria-pressed')!=='true');x?.click()});await wait(p,600);return(await store(p,'gym.timer'))?.len};
    assert(await menu()===120,'menu does not show the prescribed 2:00');await click(p,'#m.on [data-act=close]');await wait(p,300);
    assert(await next()===120,'countdown is not 2:00');
    await menu();await p.selectOption('#exRest','60');await wait(p,200);await click(p,'#m.on [data-act=close]');await wait(p,300);
    assert(await next()===60,'countdown ignores the rest chosen in the menu');assert(await menu()===60,'menu does not show the chosen rest');
    assert(!p.errors.length,p.errors.join(' | '));await p.ctx.close()},
  /* Recovery: a new user sees "no data", not 100%; a user with history still sees a number. */
  async newUserRecovery(){const out=[];
    for(const lang of['he','en','ru']){const p=await page({lang,data:{}});
      const card=await p.$eval('.dash .rdn',x=>x.textContent);assert(card==='–',`${lang}: readiness shows ${card} with no workouts`);
      const pct=await p.$eval('.mapcard',x=>(x.innerText.match(/\d+%/g)||[]).length);assert(!pct,`${lang}: body map shows percentages with no workouts`);
      await click(p,'#t-lib');await wait(p,400);assert(!await p.$('.rchip'),`${lang}: library shows a readiness chip with no workouts`);await p.ctx.close()}
    const q=await page({lang:'en'});const n=await q.$eval('.dash .rdn',x=>x.textContent);assert(/^\d+$/.test(n),'user with history lost the readiness number: '+n);
    assert(await q.$eval('.mapcard',x=>/\d+%/.test(x.innerText)),'user with history lost the body map percentages');await q.ctx.close();return out},
  /* Interrupted workout: reload or leave mid-workout and come back: the workout and its done sets are still there. */
  async interrupted(){const p=await page({data:{...SEED(),'gym.cur':CUR(4,0)}});
    for(let i=0;i<2;i++){await p.evaluate(()=>{const x=[...document.querySelectorAll('[data-act=done]')].find(e=>!e.classList.contains('on')&&e.getAttribute('aria-pressed')!=='true');x?.click()});await wait(p,300)}
    await p.reload();await wait(p,900);let c=await store(p,'gym.cur');assert(c&&c.ex[0].sets.filter(s=>s.done).length===2,'done sets lost on reload');
    await p.goto('about:blank');await p.goto(BASE+'/index.html');await wait(p,900);c=await store(p,'gym.cur');
    assert(c&&c.ex[0].sets.filter(s=>s.done).length===2,'workout lost after leaving the app');assert(await p.$('[data-act=finish]'),'workout screen not restored');
    assert(!p.errors.length,p.errors.join(' | '));await p.ctx.close()},
  /* B3: offline, a file that is not cached fails cleanly (no HTML in its place); the app itself still opens offline. */
  async offlineFallback(){const p=await page({sw:true,data:SEED()});await swReady(p);await p.ctx.setOffline(true);
    const r=await p.evaluate(async()=>{try{const x=await fetch('js/not-cached.js');return 'got '+x.status+' '+x.headers.get('content-type')}catch(e){return 'error'}});
    assert(r==='error','missing script offline returned: '+r);
    const tag=await p.evaluate(()=>new Promise(ok=>{const s=document.createElement('script');s.src='js/not-cached-2.js';window.onerror=m=>{ok('ran: '+m);return true};s.onload=()=>ok('loaded');s.onerror=()=>ok('clean');document.head.append(s)}));
    assert(tag==='clean','missing script tag offline: '+tag);
    await p.reload();await wait(p,1200);assert(await p.evaluate(()=>document.getElementById('view').children.length>0),'app does not open offline');
    assert((await store(p,'gym.hist')).length===SEED()['gym.hist'].length,'data changed offline');
    const q=await p.ctx.newPage();await q.goto(BASE+'/a/deep/link');await wait(q,1000);assert(await q.$('#view'),'offline navigation did not fall back to the app');
    await p.ctx.close()},
  /* B2: a phone on production gym-v73 in the middle of a workout receives the new version: no reload, workout and timer kept,
     the spotter engine cache kept, old caches removed; after reopening, the new version runs with the same workout. */
  async swUpgrade(){const srv=await serve(oldTree()),base='http://127.0.0.1:'+srv.address().port;
    const p=await page({sw:true,base,lang:'en',data:{...SEED(),'gym.cur':CUR(4,1)}});await swReady(p);
    assert((await p.evaluate(()=>caches.keys())).includes('gym-v73'),'old version not installed');
    await p.evaluate(()=>caches.open('gym-mp-1.5.0').then(c=>c.put('/js/vendor/mp/marker',new Response('x'))));
    await p.evaluate(()=>{const x=[...document.querySelectorAll('[data-act=done]')].find(e=>!e.classList.contains('on')&&e.getAttribute('aria-pressed')!=='true');x?.click()});await wait(p,500);
    let navs=0;p.on('framenavigated',f=>{if(f===p.mainFrame())navs++});
    srv.root=ROOT;await p.evaluate(()=>navigator.serviceWorker.getRegistration().then(r=>r.update()));
    const NEW=fs.readFileSync(path.join(ROOT,'sw.js'),'utf8').match(/VERSION='([^']+)'/)[1];/* the version in this checkout */
    assert(NEW!=='gym-v73','this checkout still has the production version');
    for(let i=0;i<60;i++){const k=await p.evaluate(()=>caches.keys());if(k.includes(NEW)&&!k.includes('gym-v73'))break;await wait(p,500)}
    const keys=await p.evaluate(()=>caches.keys());assert(keys.includes(NEW)&&!keys.includes('gym-v73'),'update did not activate: '+keys);
    assert(keys.includes('gym-mp-1.5.0'),'spotter engine cache was deleted by the update');assert(navs===0,'the page was reloaded by the update');
    let c=await store(p,'gym.cur');assert(c&&c.ex[0].sets.filter(s=>s.done).length===2,'workout changed during the update');
    assert(await store(p,'gym.timer'),'rest timer was lost during the update');
    await p.evaluate(()=>{const x=[...document.querySelectorAll('[data-act=done]')].find(e=>!e.classList.contains('on')&&e.getAttribute('aria-pressed')!=='true');x?.click()});await wait(p,400);
    await p.reload();await wait(p,1200);c=await store(p,'gym.cur');assert(c&&c.ex[0].sets.filter(s=>s.done).length===3,'workout not kept after reopening on the new version');
    const swSrc=await p.evaluate(()=>fetch('sw.js').then(r=>r.text()));assert(swSrc.includes("VERSION='"+NEW+"'"),'new version not served');
    assert(!p.errors.length,p.errors.join(' | '));await p.ctx.close();srv.close()},
  /* Backup files made by the production version (gym-v73) restore into this version. */
  async oldBackup(){const srv=await serve(oldTree()),base='http://127.0.0.1:'+srv.address().port;
    const p=await page({base,perm:['clipboard-read','clipboard-write']});await click(p,'#hset');await wait(p,600);await click(p,'[data-act=copyB]');await wait(p,600);
    const text=await p.evaluate(()=>navigator.clipboard.readText());const o=JSON.parse(text);await p.ctx.close();srv.close();
    const q=await page({data:{}});await click(q,'#hset');await wait(q,600);await q.fill('#bk',text);await click(q,'[data-act=importB]');await wait(q,800);
    const got={hist:(await store(q,'gym.hist'))||[],routines:(await store(q,'gym.routines'))||[],bw:(await store(q,'gym.bw'))||[],meas:(await store(q,'gym.meas'))||[]};
    for(const k of['hist','routines','bw','meas'])assert(got[k].length===(o[k]||[]).length,`${k}: restored ${got[k].length} of ${(o[k]||[]).length}`);
    assert(JSON.stringify(got.hist.map(w=>w.id).sort())===JSON.stringify(o.hist.map(w=>w.id).sort()),'restored workouts differ');
    assert(!q.errors.length,q.errors.join(' | '));await q.ctx.close()}
};

(async()=>{const srv=await serve();BASE='http://127.0.0.1:'+srv.address().port;
  browser=await chromium.launch({args:['--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream','--enable-unsafe-swiftshader']});
  const only=process.argv.slice(2),res=[];
  for(const [name,fn] of Object.entries(TESTS)){if(only.length&&!only.includes(name))continue;const t0=Date.now();
    try{const notes=await fn()||[];res.push({name,ok:true,ms:Date.now()-t0,notes})}catch(e){res.push({name,ok:false,ms:Date.now()-t0,err:e.message.split('\n')[0]})}
    const r=res.at(-1);console.log(`${r.ok?'PASS':'FAIL'}  ${name.padEnd(14)} ${(r.ms/1000).toFixed(1)}s${r.err?'  '+r.err:''}`);(r.notes||[]).forEach(n=>console.log('      note: '+n))}
  await browser.close();srv.close();if(OLD)fs.rmSync(OLD,{recursive:true,force:true});const bad=res.filter(r=>!r.ok).length;console.log(`\n${res.length-bad}/${res.length} passed`);
  if(process.env.JSON_OUT)fs.writeFileSync(process.env.JSON_OUT,JSON.stringify(res,null,1));process.exit(bad?1:0)})();
