'use strict';
/* HYPERIONX baseline tests (Phase 1).
   Runs the app from this checkout in headless Chromium and checks the existing features.
   Usage:  node tests/baseline.js            (all tests)
           node tests/baseline.js boot xss  (only the named tests)
   Needs:  Playwright with Chromium (require('playwright') must resolve). No network access is needed:
           Firebase and Google Fonts requests are blocked so tests never touch production data. */
const http=require('http'),fs=require('fs'),path=require('path');
const {chromium}=require('playwright');
const ROOT=path.resolve(__dirname,'..');
const TYPES={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.webmanifest':'application/manifest+json',
  '.png':'image/png','.glb':'model/gltf-binary','.wasm':'application/wasm','.task':'application/octet-stream'};
function serve(){return new Promise(ok=>{const s=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p.endsWith('/'))p+='index.html';
  const f=path.join(ROOT,p);if(!f.startsWith(ROOT)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.writeHead(404);r.end();return}
  r.writeHead(200,{'Content-Type':TYPES[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(r)}).listen(0,'127.0.0.1',()=>ok(s))})}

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
  await ctx.route(/firebase|googleapis|gstatic|youtube/,r=>r.abort());
  const data=o.data===undefined?SEED():o.data;
  await ctx.addInitScript(([lang,data,extra])=>{if(sessionStorage.__seeded)return;sessionStorage.__seeded=1;localStorage.clear();
    localStorage.setItem('gym.lang',JSON.stringify(lang));for(const k in data)localStorage.setItem(k,JSON.stringify(data[k]));Object.assign(window,extra||{})},[o.lang||'he',data||{},o.win]);
  const p=await ctx.newPage();p.errors=[];p.on('pageerror',e=>p.errors.push(e.message));
  p.on('console',m=>{if(m.type()==='error'&&!/net::ERR|Failed to load resource|firebase|ERR_FAILED/i.test(m.text()))p.errors.push('console: '+m.text())});
  await p.goto(BASE+'/index.html');await p.waitForTimeout(1000);p.ctx=ctx;return p}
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
  async staticChecks(){const out=[];const sw=fs.readFileSync(path.join(ROOT,'sw.js'),'utf8');
    const shell=JSON.parse(sw.match(/const SHELL=(\[[^\]]*\])/)[1].replace(/'/g,'"'));
    for(const f of shell)if(f!=='./')assert(fs.existsSync(path.join(ROOT,f)),'sw.js caches a missing file: '+f);
    const p=await page({data:{}});const keys=await p.evaluate(()=>{const o={};for(const l of['he','en','ru'])o[l]=Object.keys(TX[l]||{});return o}).catch(()=>null);await p.ctx.close();
    if(keys){for(const a of['en','ru']){const miss=keys.he.filter(k=>!keys[a].includes(k));if(miss.length)out.push(`${a} is missing ${miss.length} text keys: ${miss.slice(0,12).join(', ')}`)}
      const extra=keys.en.filter(k=>!keys.he.includes(k));if(extra.length)out.push(`he is missing ${extra.length} text keys present in en: ${extra.slice(0,12).join(', ')}`)}
    else out.push('could not read the text tables (TX is not global)');return out}
};

(async()=>{const srv=await serve();BASE='http://127.0.0.1:'+srv.address().port;
  browser=await chromium.launch({args:['--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream','--enable-unsafe-swiftshader']});
  const only=process.argv.slice(2),res=[];
  for(const [name,fn] of Object.entries(TESTS)){if(only.length&&!only.includes(name))continue;const t0=Date.now();
    try{const notes=await fn()||[];res.push({name,ok:true,ms:Date.now()-t0,notes})}catch(e){res.push({name,ok:false,ms:Date.now()-t0,err:e.message.split('\n')[0]})}
    const r=res.at(-1);console.log(`${r.ok?'PASS':'FAIL'}  ${name.padEnd(14)} ${(r.ms/1000).toFixed(1)}s${r.err?'  '+r.err:''}`);(r.notes||[]).forEach(n=>console.log('      note: '+n))}
  await browser.close();srv.close();const bad=res.filter(r=>!r.ok).length;console.log(`\n${res.length-bad}/${res.length} passed`);
  if(process.env.JSON_OUT)fs.writeFileSync(process.env.JSON_OUT,JSON.stringify(res,null,1));process.exit(bad?1:0)})();
