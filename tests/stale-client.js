/* Phase 4B.1 final hardening: how installed gym-v73 apps (production) move to this version, measured with the real files.
   The old version is taken from git (default: main = gym-v73) into a temporary worktree; the same local origin first
   serves it, then this checkout. Firebase is switched off for both (no network beyond 127.0.0.1); fictional data only.
   It records what a release reaches and what it does not; every check passes when the behaviour matches the release
   plan in docs/PHASE4B1_FIREBASE_SECURITY.md section 10.
   Usage: node tests/stale-client.js [old-ref] */
const {chromium}=require('playwright'),http=require('http'),fs=require('fs'),path=require('path'),os=require('os'),{execFileSync}=require('child_process');
const NEW=path.join(__dirname,'..'),REF=process.argv[2]||'main';
const OLD=fs.mkdtempSync(path.join(os.tmpdir(),'hx-old-'));
const MT={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.webmanifest':'application/manifest+json','.glb':'model/gltf-binary','.woff2':'font/woff2'};
let ROOT=OLD;
const serve=()=>new Promise(r=>{const s=http.createServer((q,res)=>{const u=decodeURIComponent(q.url.split('?')[0]);
  if(u.endsWith('/js/fb-config.js')){res.writeHead(200,{'content-type':'text/javascript','cache-control':'no-store'});res.end('window.HX_FB=null;');return}
  let f=path.join(ROOT,u);if(f.endsWith('/'))f+='index.html';
  fs.readFile(f,(e,b)=>{if(e){res.writeHead(404);res.end();return}res.writeHead(200,{'content-type':MT[path.extname(f)]||'application/octet-stream','cache-control':'no-store'});res.end(b)})}).listen(0,'127.0.0.1',()=>r(s))});
const now=Date.now(),DAY=864e5;
const W={id:'old1',name:'Session old1',start:now-2*DAY,end:now-2*DAY+3e6,ex:[{name:'סקוואט',note:'',sets:[{w:'80',r:'5',done:true},{w:'85',r:'5',done:true}]}]};
/* which version runs in a page: gym-v73 has none of the account texts; this version has the locked-data texts */
const ver=p=>p.evaluate(()=>typeof TX==='undefined'?'none':TX.en.acLockH?'new':TX.en.acQ?'v92':'old');
const res=[];const check=(name,ok,detail)=>{res.push({name,ok});console.log(`${ok?'PASS':'FAIL'}  ${name.padEnd(44)} ${detail||''}`)};
async function ready(p){await p.waitForFunction(()=>navigator.serviceWorker&&navigator.serviceWorker.controller,null,{timeout:15000}).catch(()=>{})}
(async()=>{execFileSync('git',['worktree','add','-q','--detach',OLD,REF],{cwd:NEW});const srv=await serve(),BASE=`http://127.0.0.1:${srv.address().port}`;const browser=await chromium.launch();
  try{
    /* 1. an installed old app; the release happens while a tab is open */
    ROOT=OLD;const ctx=await browser.newContext({viewport:{width:390,height:844}});
    await ctx.route(u=>!u.href.startsWith(BASE),r=>r.abort());
    await ctx.addInitScript(([W])=>{if(localStorage.getItem('__seeded'))return;localStorage.setItem('__seeded','1');localStorage.setItem('gym.lang','"en"');localStorage.setItem('gym.hist',JSON.stringify([W]))},[W]);
    const t1=await ctx.newPage();await t1.goto(BASE+'/index.html');await ready(t1);await t1.reload();await ready(t1);await t1.waitForTimeout(800);
    check('old version installed and controlled',await ver(t1)==='old'&&await t1.evaluate(()=>!!navigator.serviceWorker.controller),await ver(t1));
    ROOT=NEW;await t1.evaluate(()=>window.__mark=1);await t1.waitForTimeout(4000);
    check('open old tab keeps running the old code',await ver(t1)==='old'&&await t1.evaluate(()=>window.__mark===1),'no reload, no prompt');
    /* 2. a second tab opened after the release gets the new files (network first): two versions run side by side */
    const t2=await ctx.newPage();await t2.goto(BASE+'/index.html');await t2.waitForTimeout(2500);
    check('new tab after the release runs the new code',await ver(t2)==='new',await ver(t2));
    check('the old tab still runs the old code',await ver(t1)==='old','mixed versions in one browser');
    /* 3. the old tab does not react to an account switch made by the new code in another tab */
    const tm=await t2.evaluate(()=>{localStorage.setItem('gym.acct.txn',JSON.stringify({id:'probe',f:'',t:'',p:'w',at:Date.now()}));return 1});await t1.waitForTimeout(1500);
    const stillOld=await t1.evaluate(()=>window.__mark===1);await t2.evaluate(()=>localStorage.removeItem('gym.acct.txn'));await t1.waitForTimeout(500);
    check('old tab ignores the switch notice',stillOld&&tm===1,'it would keep writing the previous owner\'s data');
    /* 4. once reloaded, the old tab runs the new code and its data is intact; data without an account stays unassigned */
    await t1.reload();await t1.waitForTimeout(2500);
    const h=await t1.evaluate(()=>JSON.parse(localStorage.getItem('gym.hist')||'[]'));
    check('after a reload the old tab runs the new code',await ver(t1)==='new',await ver(t1));
    check('data from the old version intact and unassigned',h.length===1&&h[0].id==='old1'&&!(await t1.evaluate(()=>localStorage.getItem('gym.owner'))),`${h.length} workout, owner none`);
    const caches1=await t1.evaluate(async()=>(await caches.keys()).filter(k=>/^gym-v\d+$/.test(k)));
    check('only the new cache remains',caches1.length===1&&caches1[0]!=='gym-v73',caches1.join());
    await ctx.close();
    /* 5. an installed old app that stays offline across the release keeps the old version */
    ROOT=OLD;const c2=await browser.newContext({viewport:{width:390,height:844}});await c2.route(u=>!u.href.startsWith(BASE),r=>r.abort());
    const o1=await c2.newPage();await o1.goto(BASE+'/index.html');await ready(o1);await o1.reload();await ready(o1);await o1.waitForTimeout(800);
    ROOT=NEW;await c2.setOffline(true);await o1.reload();await o1.waitForTimeout(1500);
    check('offline after the release: still the old version',await ver(o1)==='old',await ver(o1));
    await c2.setOffline(false);await o1.reload();await o1.waitForTimeout(2500);
    check('first start online: the new version',await ver(o1)==='new',await ver(o1));
    await c2.close();
  }finally{await browser.close();srv.close();try{execFileSync('git',['worktree','remove','--force',OLD],{cwd:NEW})}catch{}}
  const bad=res.filter(r=>!r.ok).length;console.log(`\n${res.length-bad}/${res.length} passed`);process.exit(bad?1:0)})().catch(e=>{console.error(e);try{execFileSync('git',['worktree','remove','--force',OLD],{cwd:NEW})}catch{}process.exit(1)});
