/* Phase 4B.1: cloud sync of the real app against the Firestore emulator with the proposed firestore.rules.
   Fictional accounts (alice on devices A and B, bob on device C) and fictional workouts. Sign-in is a stand-in for the
   Firebase Auth SDK that returns emulator-only unsigned tokens; every Firestore request of the app goes to the emulator.
   Usage: FS_EMU_JAR=/path/cloud-firestore-emulator.jar node tests/sync.js [names] */
const {chromium}=require('playwright'),http=require('http'),fs=require('fs'),path=require('path');
const {startEmu,token,PROJECT}=require('./fs-emu');
const finish=async p=>{await p.click('[data-act=finish]');await p.waitForTimeout(500);const y=await p.$('[data-act=askY]');if(y)await y.evaluate(x=>x.click());await p.waitForTimeout(1000);
  for(let i=0;i<3&&await p.$('#m.on');i++){await p.evaluate(()=>document.querySelector('#m.on [data-act=close]')?.click());await p.keyboard.press('Escape');await p.waitForTimeout(400)}};
const ROOT=path.join(__dirname,'..'),only=process.argv.slice(2);
const MT={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.webmanifest':'application/manifest+json','.glb':'model/gltf-binary','.woff2':'font/woff2'};
const serve=()=>new Promise(r=>{const s=http.createServer((q,res)=>{let f=path.join(ROOT,decodeURIComponent(q.url.split('?')[0]));if(f.endsWith('/'))f+='index.html';
  fs.readFile(f,(e,b)=>{if(e){res.writeHead(404);res.end();return}res.writeHead(200,{'content-type':MT[path.extname(f)]||'application/octet-stream'});res.end(b)})}).listen(0,'127.0.0.1',()=>r(s))});
const FB_CONFIG=`window.HX_FB={apiKey:"test-only",authDomain:"${PROJECT}.firebaseapp.com",projectId:"${PROJECT}",appId:"test-only"};`;
/* stand-in for the Firebase Auth compat SDK: email sign-in with the fictional password "correct-horse" */
const FAKE_SDK=`(()=>{const tok=uid=>{const b=o=>btoa(unescape(encodeURIComponent(JSON.stringify(o)))).replace(/=+$/,'').replace(/\\+/g,'-').replace(/\\//g,'_'),n=Math.floor(Date.now()/1000);
  return b({alg:'none',kid:'fakekid',typ:'JWT'})+'.'+b({iss:'https://securetoken.google.com/${PROJECT}',aud:'${PROJECT}',iat:n,exp:n+3600,auth_time:n,sub:uid,user_id:uid,email:uid+'@example.test',firebase:{sign_in_provider:'password',identities:{}}})+'.'};
  const U=uid=>uid?{uid,email:uid+'@example.test',displayName:uid==='alice'?'Alice Test':'Bob Test',getIdToken:async()=>tok(uid)}:null;
  let cb=null,cur=U(localStorage.getItem('__fbUid'));
  const A={onAuthStateChanged(f){cb=f;setTimeout(()=>f(cur),0);return()=>{}},
    async signInWithEmailAndPassword(e,p){if(p!=='correct-horse')throw{code:'auth/wrong-password'};const uid=e.split('@')[0];localStorage.setItem('__fbUid',uid);cur=U(uid);setTimeout(()=>cb&&cb(cur),0)},
    async createUserWithEmailAndPassword(e,p){return A.signInWithEmailAndPassword(e,p)},async signOut(){localStorage.removeItem('__fbUid');cur=null;setTimeout(()=>cb&&cb(null),0)},
    async sendPasswordResetEmail(){},async signInWithPopup(){throw{code:'auth/popup-blocked'}}};
  window.firebase={apps:[],initializeApp(){const a={};this.apps.push(a);return a},auth:Object.assign(()=>A,{GoogleAuthProvider:function(){}})}})();`;
const PROFILE={name:'A',sex:'m',age:27,h:178,w:80,act:2,goal:'bulk',diet:'all'};
const now=Date.now(),DAY=864e5,M=6e4;
const sets=(n,w)=>Array.from({length:n},(_,i)=>({w:String(w+i*2.5),r:'8',done:true}));
const W=(id,d,ex)=>({id,name:'Session '+id,start:now-d*DAY,end:now-d*DAY+50*M,ex});
const FULL=()=>W('X',2,[{name:'לחיצת חזה במוט',note:'',sets:sets(4,60)},{name:'סקוואט',note:'',sets:sets(3,80)}]);
const PART=()=>({...FULL(),end:now-2*DAY+20*M,ex:[{name:'לחיצת חזה במוט',note:'',sets:sets(2,60)}]});
const cnt=w=>w?w.ex.reduce((a,e)=>a+e.sets.filter(s=>s.done).length,0):-1;
const assert=(c,m)=>{if(!c)throw new Error(m)};
let E,BASE,browser;
async function device(o={}){const ctx=await browser.newContext({viewport:{width:390,height:844}});const st={offline:false,fail:0};
  await ctx.route(/\/js\/fb-config\.js/,r=>r.fulfill({contentType:'text/javascript',body:FB_CONFIG}));
  await ctx.route(/\/js\/vendor\/firebase-app-compat\.js/,r=>r.fulfill({contentType:'text/javascript',body:FAKE_SDK}));
  await ctx.route(/\/js\/vendor\/firebase-auth-compat\.js/,r=>r.fulfill({contentType:'text/javascript',body:''}));
  await ctx.route(/googleapis\.com\/(?!.*firestore)|gstatic|youtube/,r=>r.abort());
  const CORS={'access-control-allow-origin':'*','access-control-allow-headers':'authorization,content-type','access-control-allow-methods':'GET,POST,PATCH,DELETE,OPTIONS'};
  await ctx.route('https://firestore.googleapis.com/**',async r=>{if(st.offline)return r.abort('internetdisconnected');
    const q=r.request(),h=q.headers();if(q.method()==='OPTIONS')return r.fulfill({status:204,headers:CORS});
    if(st.fail&&q.method()!=='OPTIONS'){st.fail--;return r.fulfill({status:403,contentType:'application/json',body:'{"error":{"code":403,"status":"PERMISSION_DENIED"}}'})}
    const x=await fetch(q.url().replace('https://firestore.googleapis.com',E.base),{method:q.method(),headers:{'content-type':'application/json',...(h.authorization?{authorization:h.authorization}:{})},body:q.postData()||undefined});
    const body=await x.text();r.fulfill({status:x.status,contentType:'application/json',headers:CORS,body})});
  const data={'gym.profile':PROFILE,'gym.settings':{plan:{}},...(o.data||{})};
  await ctx.addInitScript(([lang,data])=>{if(sessionStorage.__seeded)return;sessionStorage.__seeded=1;localStorage.clear();localStorage.setItem('gym.lang',JSON.stringify(lang));
    for(const[k,v]of Object.entries(data))localStorage.setItem(k,JSON.stringify(v))},[o.lang||'en',data]);
  const p=await ctx.newPage();p.errors=[];p.on('pageerror',e=>p.errors.push(e.message));if(process.env.SYDBG)p.on('console',m=>console.log('console:',m.text().slice(0,300)));p.st=st;p.ctx=ctx;
  await p.goto(BASE+'/index.html');await p.waitForTimeout(900);return p}
const hist=p=>p.evaluate(()=>JSON.parse(localStorage.getItem('gym.hist')||'[]'));
const syncAt=p=>p.evaluate(()=>(JSON.parse(localStorage.getItem('gym.sync')||'{}').at)||0);
async function waitSync(p,since,ms=20000){const t=Date.now();while(Date.now()-t<ms){if(await syncAt(p)>since&&!(await p.evaluate(()=>document.querySelector('.sybadge.busy'))))return;await p.waitForTimeout(250)}throw new Error('sync did not complete')}
async function signIn(p,uid){const t0=await syncAt(p);await p.click('#hset');await p.waitForTimeout(700);await p.evaluate(()=>{const d=document.querySelector('.syem');if(d)d.open=true});
  await p.fill('#sye',uid+'@example.test');await p.fill('#syp','correct-horse');await p.click('[data-act=syIn]');await waitSync(p,t0);await p.waitForTimeout(400);
  await p.evaluate(()=>document.querySelector('#m [data-act=close]')?.click());await p.waitForTimeout(300)}
async function syncNow(p){const t0=await syncAt(p);await p.evaluate(()=>{const b=document.querySelector('[data-act=syNow]');if(b)b.click()});
  if(!(await p.$('[data-act=syNow]'))){await p.click('#t-me');await p.waitForTimeout(500);await p.click('.mesync [data-act=syNow]')}await waitSync(p,t0);await p.waitForTimeout(300)}
async function profStatus(p){await p.click('#t-me');await p.waitForTimeout(500);return p.evaluate(()=>document.querySelector('#mesyst')?.textContent||'')}
/* the cloud as the owner of the data sees it (emulator admin) */
async function cloud(uid){const r=await fetch(`${E.base}/v1/projects/${PROJECT}/databases/(default)/documents/users/${uid}/d?pageSize=300`,{headers:{Authorization:'Bearer owner'}});const j=await r.json();
  const o={};for(const d of j.documents||[]){const id=d.name.split('/').pop();o[id]={j:d.fields.j.stringValue,x:d.fields.x.booleanValue}}return o}
const cloudW=async(uid,id)=>{const c=(await cloud(uid))['w~'+id];return c&&!c.x?JSON.parse(c.j):null};
/* a write as another client of the same account would make it (e.g. an older app version) */
async function writeAs(uid,w){const r=await fetch(`${E.base}/v1/projects/${PROJECT}/databases/(default)/documents:commit`,{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token(uid)},
  body:JSON.stringify({writes:[{update:{name:`projects/${PROJECT}/databases/(default)/documents/users/${uid}/d/w~${w.id}`,fields:{k:{stringValue:'w'},j:{stringValue:JSON.stringify(w)},x:{booleanValue:false},u:{integerValue:String(Date.now())}}},updateTransforms:[{fieldPath:'s',setToServerValue:'REQUEST_TIME'}]}]})});assert(r.ok,'writeAs '+r.status)}
async function paste(p,text){await p.click('#hset');await p.waitForTimeout(700);await p.evaluate(t=>{document.querySelector('#bk').value=t},text);await p.click('[data-act=importB]');await p.waitForTimeout(700);
  await p.evaluate(()=>document.querySelector('#m [data-act=close]')?.click());await p.waitForTimeout(300)}
const close=async(...ps)=>{for(const p of ps){assert(!p.errors.length,'page errors: '+p.errors.join(' | '));await p.ctx.close()}};

const TESTS={
  async firstSyncAndSecondDevice(){await E.reset();
    const A=await device({data:{'gym.hist':[W('w1',9,[{name:'סקוואט',note:'',sets:sets(3,80)}]),W('w2',6,[{name:'חתירה במוט',note:'',sets:sets(3,50)}]),W('w3',3,[{name:'סקוואט',note:'',sets:sets(3,85)}])]}});
    await signIn(A,'alice');const C=await cloud('alice');assert(['w~w1','w~w2','w~w3'].every(k=>C[k]),'cloud after first sign-in: '+Object.keys(C));
    assert((await profStatus(A)).startsWith('Synced'),'device A status: '+await profStatus(A));
    const B=await device();await signIn(B,'alice');const hb=await hist(B),ha=await hist(A);
    assert(JSON.stringify(hb)===JSON.stringify(ha),`device B has ${hb.length} workouts, A ${ha.length}`);await close(A,B)},
  async accountIsolation(){await E.reset();
    const A=await device({data:{'gym.hist':[FULL()]}});await signIn(A,'alice');
    const C=await device({data:{'gym.hist':[W('bob1',1,[{name:'סקוואט',note:'',sets:sets(2,100)}])]}});await signIn(C,'bob');
    const hc=await hist(C);assert(hc.length===1&&hc[0].id==='bob1',"bob's device got: "+hc.map(w=>w.id));
    const ca=await cloud('alice'),cb=await cloud('bob');assert(!ca['w~bob1']&&!cb['w~X']&&cb['w~bob1']&&ca['w~X'],`alice ${Object.keys(ca)} / bob ${Object.keys(cb)}`);
    /* bob's token cannot read alice's data through the same REST call the app makes */
    const r=await fetch(`${E.base}/v1/projects/${PROJECT}/databases/(default)/documents/users/alice:runQuery`,{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token('bob')},body:JSON.stringify({structuredQuery:{from:[{collectionId:'d'}]}})});
    assert(r.status===403,'bob query on alice: '+r.status);await close(A,C)},
  /* started on one device, finished on another: the partial copy never replaces the full one */
  async partialThenFull(){await E.reset();
    const A=await device({data:{'gym.hist':[PART()]}});await signIn(A,'alice');assert(cnt(await cloudW('alice','X'))===2,'cloud has the partial copy first');
    const B=await device({data:{'gym.hist':[FULL()]}});await signIn(B,'alice');
    assert(cnt((await hist(B)).find(w=>w.id==='X'))===7,'B lost sets on sign-in: '+cnt((await hist(B)).find(w=>w.id==='X')));
    assert(cnt(await cloudW('alice','X'))===7,'cloud not completed by B: '+cnt(await cloudW('alice','X')));
    await syncNow(A);assert(cnt((await hist(A)).find(w=>w.id==='X'))===7,'A not completed: '+cnt((await hist(A)).find(w=>w.id==='X')));
    assert((await hist(A)).length===1&&(await hist(B)).length===1,'duplicate workouts');await close(A,B)},
  /* started on device A (2 sets), finished on device B (all 5); A, offline, finishes its own copy with 2 sets and reconnects:
     A's partial copy must not overwrite B's full workout in the cloud or on B */
  async offlinePartialDoesNotOverwrite(){await E.reset();
    const CURX={id:'X',name:'Push',start:now-40*M,ex:[{name:'לחיצת חזה במוט',note:'',sets:Array.from({length:5},(_,i)=>({w:'60',r:'8',done:i<2}))}]};
    const A=await device({data:{'gym.cur':CURX}});await signIn(A,'alice');
    const B=await device();await signIn(B,'alice');assert((await B.evaluate(()=>JSON.parse(localStorage.getItem('gym.cur')||'null')))?.id==='X','open workout did not reach B');
    A.st.offline=true;await A.ctx.setOffline(true);
    await B.reload();await B.waitForTimeout(1500);
    for(let i=0;i<5;i++){const n=await B.evaluate(()=>{const x=[...document.querySelectorAll('[data-act=done]')].find(e=>!e.classList.contains('on')&&e.getAttribute('aria-pressed')!=='true');if(!x)return 0;x.click();return 1});if(!n)break;await B.waitForTimeout(350)}
    await finish(B);await B.waitForTimeout(2500);assert(cnt((await hist(B)).find(w=>w.id==='X'))===5,'B finished with '+cnt((await hist(B)).find(w=>w.id==='X')));assert(cnt(await cloudW('alice','X'))===5,'B upload '+cnt(await cloudW('alice','X')));
    await A.evaluate(()=>document.querySelector('#t-now')?.click());await A.waitForTimeout(600);await finish(A);await A.waitForTimeout(2500);assert(cnt((await hist(A)).find(w=>w.id==='X'))===2,'A offline finish '+cnt((await hist(A)).find(w=>w.id==='X')));
    assert((await profStatus(A))===await A.evaluate(()=>TX.en.syOff),'offline status: '+await profStatus(A));
    const t0=await syncAt(A);A.st.offline=false;await A.ctx.setOffline(false);await waitSync(A,t0,40000);await A.waitForTimeout(2500);
    assert(cnt(await cloudW('alice','X'))===5,'cloud overwritten by the partial copy: '+cnt(await cloudW('alice','X')));
    assert(cnt((await hist(A)).find(w=>w.id==='X'))===5,'A not completed after reconnecting: '+cnt((await hist(A)).find(w=>w.id==='X')));
    await syncNow(B);assert(cnt((await hist(B)).find(w=>w.id==='X'))===5,'B lost sets: '+cnt((await hist(B)).find(w=>w.id==='X')));
    assert((await hist(A)).length===1&&(await hist(B)).length===1,'duplicates');assert((await profStatus(A)).startsWith('Synced'),'status after reconnect: '+await profStatus(A));await close(A,B)},
  /* a stale, less complete copy written by another client is not taken; the fuller copy is uploaded again */
  async staleCopyRepaired(){await E.reset();
    const A=await device({data:{'gym.hist':[FULL()]}});await signIn(A,'alice');await writeAs('alice',PART());
    await syncNow(A);assert(cnt((await hist(A)).find(w=>w.id==='X'))===7,'A replaced its full copy with the stale one');
    await A.waitForTimeout(2500);assert(cnt(await cloudW('alice','X'))===7,'cloud not repaired: '+cnt(await cloudW('alice','X')));await close(A)},
  /* the same id edited differently: each device keeps its copy; the cloud copy is not overwritten */
  async conflictKept(){await E.reset();
    const A=await device({data:{'gym.hist':[FULL()]}});await signIn(A,'alice');
    const other={...FULL(),ex:[{name:'לחיצת חזה במוט',note:'',sets:sets(4,70)},{name:'סקוואט',note:'',sets:sets(3,80)}]};await writeAs('alice',other);
    await syncNow(A);await A.waitForTimeout(2000);const a=(await hist(A)).find(w=>w.id==='X'),c=await cloudW('alice','X');
    assert(a.ex[0].sets[0].w==='60'&&c.ex[0].sets[0].w==='70'&&(await hist(A)).length===1,`A ${a.ex[0].sets[0].w}, cloud ${c.ex[0].sets[0].w}`);await close(A)},
  /* repeated syncs and repeated uploads never create duplicates */
  async noDuplicates(){await E.reset();
    const A=await device({data:{'gym.hist':[FULL(),W('w2',5,[{name:'סקוואט',note:'',sets:sets(3,80)}])]}});await signIn(A,'alice');const B=await device({data:{'gym.hist':[FULL()]}});await signIn(B,'alice');
    for(let i=0;i<3;i++){await syncNow(A);await syncNow(B)}
    const ha=await hist(A),hb=await hist(B),ids=l=>l.map(w=>w.id).sort().join();assert(ids(ha)==='X,w2'&&ids(hb)==='X,w2',`A ${ids(ha)} B ${ids(hb)}`);
    const C=Object.keys(await cloud('alice')).filter(k=>k.startsWith('w~'));assert(C.sort().join()==='w~X,w~w2','cloud '+C);await close(A,B)},
  /* sync errors: shown in Profile, local data kept, retried automatically; messages in he/en/ru */
  async profileStatusAndErrors(){for(const lang of['he','en','ru']){await E.reset();
    const A=await device({lang,data:{'gym.hist':[FULL()]}});await signIn(A,'alice');const tx=k=>A.evaluate(([l,k])=>TX[l][k],[lang,k]);
    assert((await profStatus(A)).startsWith((await A.evaluate(l=>TX[l].syDone(''),lang)).trim()),`${lang} done status: ${await profStatus(A)}`);
    assert(await A.evaluate(()=>!!document.querySelector('.mesync [data-act=syNow]')),`${lang} no Sync now in Profile`);
    const kv=async()=>(await cloud('alice'))['kv~gym.settings']?.j||'',k0=await kv();
    A.st.fail=50;await A.click('#t-me');await A.waitForTimeout(500);await A.click('#mu-lb');await A.waitForTimeout(3500);
    assert((await profStatus(A))===await tx('syFail'),`${lang} failure status: ${await profStatus(A)}`);
    assert((await hist(A)).some(w=>w.id==='X')&&await kv()===k0,`${lang} local data lost, or a write got through, after a failed sync`);
    const t0=await syncAt(A);A.st.fail=0;await waitSync(A,t0,40000);await A.waitForTimeout(500);assert(await kv()!==k0,`${lang} the failed upload was not retried`);
    assert((await profStatus(A)).startsWith((await A.evaluate(l=>TX[l].syDone(''),lang)).trim()),`${lang} status after retry: ${await profStatus(A)}`);await close(A)}},
  /* signing out keeps the device's data and shows the device-only status */
  async signOutStatus(){await E.reset();const A=await device({data:{'gym.hist':[FULL()]}});await signIn(A,'alice');
    await A.click('#hset');await A.waitForTimeout(600);await A.click('[data-act=syOut]');await A.waitForTimeout(400);
    await A.click('[data-act=askY]');await A.waitForTimeout(800);
    const s=await A.evaluate(()=>JSON.parse(localStorage.getItem('gym.sync')||'{}').uid||'');await A.evaluate(()=>document.querySelector('#m [data-act=close]')?.click());
    const txt=await A.evaluate(()=>{document.querySelector('#t-me').click();return new Promise(r=>setTimeout(()=>r(document.querySelector('.mesync')?.textContent||''),500))});
    assert(s===''&&txt.includes(await A.evaluate(()=>TX.en.meSyLocal)),`after sign-out uid "${s}", Profile "${txt.slice(0,80)}"`);assert((await hist(A)).length===1,'data removed on sign-out');await close(A)}
};
(async()=>{E=await startEmu();const srv=await serve();BASE='http://127.0.0.1:'+srv.address().port;browser=await chromium.launch();const res=[];
  try{for(const[name,fn]of Object.entries(TESTS)){if(only.length&&!only.includes(name))continue;const t0=Date.now();
    try{await fn();res.push({name,ok:true});console.log(`PASS  ${name.padEnd(30)} ${((Date.now()-t0)/1000).toFixed(1)}s`)}catch(e){res.push({name,ok:false});console.log(`FAIL  ${name.padEnd(30)} ${((Date.now()-t0)/1000).toFixed(1)}s  ${String(e.message).split('\n')[0]}`)}}}
  finally{await browser.close();srv.close();await E.stop()}
  const bad=res.filter(r=>!r.ok).length;console.log(`\n${res.length-bad}/${res.length} passed`);process.exit(bad?1:0)})().catch(e=>{console.error(e);process.exit(1)});
