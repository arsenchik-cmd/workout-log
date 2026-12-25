/* Phase 4C: integration checks against a real, isolated Firebase TEST project. Never the production project.
   Usage:
     FS_EMU_JAR=... node tests/real-firebase.js --emulator
         validates the Firestore rule checks of this script here, on the emulator (authentication, password policy,
         enumeration and API key checks need a real project and are reported as skipped)
     HX_TEST_CONFIG=/path/test-config.json node tests/real-firebase.js [--app https://<staging built for the test project>]
         test-config.json = the TEST project's web config {apiKey, authDomain, projectId, ...} (docs/PHASE4C_REAL_DEVICE_TESTING.md, section 2)
   Safety: refuses to run when projectId is "hyperionx" or the key equals the one in js/fb-config.js (production).
   Accounts: fictional, created by this script (hx-test-<random>-<n>@example.com, random passwords, never printed) and
   deleted at the end (also the two made through the app). Test records stay in the test project. Results are printed; nothing is written to the repository. */
const fs=require('fs'),path=require('path'),crypto=require('crypto');
const EMU=process.argv.includes('--emulator'),appArg=process.argv.indexOf('--app'),APP=appArg>0?process.argv[appArg+1]:'';
const res=[];const T=(name,ok,detail='')=>{res.push({name,ok});console.log(`${ok===null?'SKIP':ok?'PASS':'FAIL'}  ${name}${detail?'  ('+detail+')':''}`)};
const rnd=()=>crypto.randomBytes(6).toString('hex');
const uiAccts=[];
(async()=>{let cfg,emu,DOCROOT,FS,ref='';
  if(EMU){const {startEmu,token,PROJECT}=require('./fs-emu');emu=await startEmu();cfg={projectId:PROJECT};FS=emu.base;emu.token=token}
  else{const f=process.env.HX_TEST_CONFIG;if(!f||!fs.existsSync(f)){console.error('Set HX_TEST_CONFIG to the test project\'s web config JSON (or use --emulator).');process.exit(2)}
    cfg=JSON.parse(fs.readFileSync(f,'utf8'));const prod=/apiKey:"([^"]+)"/.exec(fs.readFileSync(path.join(__dirname,'..','js','fb-config.js'),'utf8'))?.[1];
    if(!cfg.projectId||cfg.projectId==='hyperionx'||!cfg.apiKey||cfg.apiKey===prod){console.error('Refused: this is not a separate test project.');process.exit(2)}
    FS='https://firestore.googleapis.com';ref=(APP||'https://hyperionx-staging.github.io').replace(/\/?$/,'/')}
  DOCROOT=`projects/${cfg.projectId}/databases/(default)/documents`;
  const H=(tok,extra={})=>({'Content-Type':'application/json',...(ref?{Referer:ref}:{}),...(tok?{Authorization:'Bearer '+tok}:{}),...extra});
  const idt=async(op,body,referer=ref)=>{const r=await fetch(`https://identitytoolkit.googleapis.com/v1/${op}?key=${cfg.apiKey}`,{method:'POST',headers:{'Content-Type':'application/json',...(referer?{Referer:referer}:{})},body:JSON.stringify(body)});return{status:r.status,j:await r.json().catch(()=>({}))}};
  const accts=[];
  const mk=async(n)=>{if(EMU){const uid='u'+n+rnd();const a={uid,tok:emu.token(uid)};accts.push(a);return a}
    const email=`hx-test-${rnd()}-${n}@example.com`,pw=crypto.randomBytes(12).toString('base64url');const r=await idt('accounts:signUp',{email,password:pw,returnSecureToken:true});
    if(r.status!==200)throw new Error('sign-up of a fictional test account failed: '+(r.j.error?.message||r.status));const a={uid:r.j.localId,tok:r.j.idToken,refresh:r.j.refreshToken,email,pw};accts.push(a);return a};
  const call=async(tok,method,p,body)=>{const r=await fetch(p.startsWith('http')?p:`${FS}/v1/${DOCROOT}${p}`,{method,headers:H(tok),body:body?JSON.stringify(body):undefined});return r.status};
  const commit=(tok,writes)=>call(tok,'POST',`${FS}/v1/${DOCROOT}:commit`,{writes});
  const rec=(k,j)=>({k:{stringValue:k},j:{stringValue:j},x:{booleanValue:false},u:{integerValue:String(Date.now())}});
  const wr=(uid,id,fields)=>({update:{name:`${DOCROOT}/users/${uid}/d/${id}`,fields},updateTransforms:[{fieldPath:'s',setToServerValue:'REQUEST_TIME'}]});
  const ph=(uid,id)=>({update:{name:`${DOCROOT}/users/${uid}/p/${id}`,fields:{th:{stringValue:'dGg='},full:{stringValue:'ZnVsbA=='}}}});
  const W=JSON.stringify({id:'t1',name:'Fictional test workout',start:1766000000000,end:1766003000000,ex:[{name:'Bench press',note:'',sets:[{w:'60',r:'8',done:true}]}]});
  try{
    /* ---------- authentication (real project only) ---------- */
    const A=await mk(1),B=await mk(2);
    if(EMU){for(const n of['sign-up and sign-in (email/password)','token refresh','enumeration: unknown email at sign-in','enumeration: unknown email at password reset','password policy: 7 characters at sign-up','API key: request from another site','API key: non-Firebase API'])T(n,null,'needs the real test project')}
    else{
      T('sign-up of fictional accounts (email/password)',!!(A.tok&&B.tok));
      const si=await idt('accounts:signInWithPassword',{email:A.email,password:A.pw,returnSecureToken:true});T('sign-in with the right password',si.status===200);
      const bad=await idt('accounts:signInWithPassword',{email:A.email,password:'wrong-'+rnd(),returnSecureToken:true});
      const none=await idt('accounts:signInWithPassword',{email:`hx-none-${rnd()}@example.com`,password:'wrong-'+rnd(),returnSecureToken:true});
      T('enumeration: unknown email and wrong password give the same error at sign-in',bad.j.error?.message===none.j.error?.message,`${bad.j.error?.message} / ${none.j.error?.message}`);
      const rs=await idt('accounts:sendOobCode',{requestType:'PASSWORD_RESET',email:`hx-none-${rnd()}@example.com`});
      T('enumeration: password reset for an unknown email does not say so',rs.status===200,rs.j.error?.message||'200');
      const cu=await idt('accounts:createAuthUri',{identifier:A.email,continueUri:ref||'http://localhost/'});
      T('enumeration: createAuthUri does not reveal the account',cu.j.registered===undefined&&!(cu.j.signinMethods||[]).length,JSON.stringify({registered:cu.j.registered,methods:cu.j.signinMethods}));
      const p7=await idt('accounts:signUp',{email:`hx-test-${rnd()}-p7@example.com`,password:'abc1234',returnSecureToken:true});
      if(p7.status===200)accts.push({uid:p7.j.localId,tok:p7.j.idToken});
      T('password policy: a 7-character password is refused at sign-up (Require mode)',p7.status!==200,p7.status===200?'accepted: policy off or in Notify mode':p7.j.error?.message);
      const rf=await fetch(`https://securetoken.googleapis.com/v1/token?key=${cfg.apiKey}`,{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded',Referer:ref},body:`grant_type=refresh_token&refresh_token=${encodeURIComponent(A.refresh)}`});
      T('token refresh (Token Service API)',rf.status===200,String(rf.status));
      const other=await idt('accounts:signInWithPassword',{email:A.email,password:A.pw,returnSecureToken:true},'https://example.invalid/');
      T('API key: refused from another site (HTTP referrer restriction)',other.status===403,`${other.status} ${other.j.error?.message||''}`);
      const tr=await fetch(`https://translation.googleapis.com/language/translate/v2/languages?key=${cfg.apiKey}`,{headers:{Referer:ref}});
      T('API key: refused for a non-Firebase API (API restriction)',tr.status===403||tr.status===400,String(tr.status))}
    /* ---------- Firestore rules (deployed test rules, or the emulator) ---------- */
    T('owner writes a record',await commit(A.tok,[wr(A.uid,'w~t1',rec('w',W))])===200);
    T('owner reads it',await call(A.tok,'GET',`/users/${A.uid}/d/w~t1`)===200);
    T('owner runs the sync query',await call(A.tok,'POST',`/users/${A.uid}:runQuery`,{structuredQuery:{from:[{collectionId:'d'}],orderBy:[{field:{fieldPath:'s'}}]}})===200);
    T('another account cannot read it',await call(B.tok,'GET',`/users/${A.uid}/d/w~t1`)===403);
    T('another account cannot query it',await call(B.tok,'POST',`/users/${A.uid}:runQuery`,{structuredQuery:{from:[{collectionId:'d'}]}})===403);
    T('another account cannot write into it',await commit(B.tok,[wr(A.uid,'w~t2',rec('w',W))])===403);
    T('signed out: no read',await call(null,'GET',`/users/${A.uid}/d/w~t1`)===403);
    T('signed out: no list of users',await call(null,'GET','/users')===403);
    T('owner cannot delete a record (tombstones only)',await call(A.tok,'DELETE',`/users/${A.uid}/d/w~t1`)===403);
    T('a record of an unknown shape is refused',await commit(A.tok,[wr(A.uid,'w~t3',{...rec('w',W),extra:{stringValue:'x'}})])===403);
    T('photo: owner writes and reads',await commit(A.tok,[ph(A.uid,'P1')])===200&&await call(A.tok,'GET',`/users/${A.uid}/p/P1`)===200);
    T('photo: another account cannot read it',await call(B.tok,'GET',`/users/${A.uid}/p/P1`)===403);
    T('photo: owner deletes it',await call(A.tok,'DELETE',`/users/${A.uid}/p/P1`)===200);
    /* ---------- the app (staging build for the test project), optional ---------- */
    if(APP&&!EMU)await appChecks(APP,cfg,T,(email,pw)=>uiAccts.push({email,pw}));else T('app: sign-in, sync, two accounts on one device, photos, CSP in the browser',null,'pass --app with a staging build for the test project');
  }catch(e){T('harness',false,e.message)}
  finally{
    if(!EMU)for(const a of accts){if(!a.tok)continue;
      for(const id of['w~t1'])await call(a.tok,'GET',`/users/${a.uid}/d/${id}`).catch(()=>{});/* records stay as test data in the test project; the accounts go */
      await idt('accounts:delete',{idToken:a.tok}).catch(()=>{})}
    if(!EMU){let left=0;for(const u of uiAccts){const r=await idt('accounts:signInWithPassword',{email:u.email,password:u.pw,returnSecureToken:true}).catch(()=>({status:0}));
      const d=r.status===200?await idt('accounts:delete',{idToken:r.j.idToken}).catch(()=>({status:0})):{status:0};if(d.status!==200)left++}
      if(uiAccts.length)console.log(left?`NOTE  ${left} account(s) made through the app could not be deleted (remove hx-test-*@example.com in the console)`:`NOTE  ${uiAccts.length} account(s) made through the app deleted`)}
    if(emu)await emu.stop()}
  const bad=res.filter(r=>r.ok===false).length,skip=res.filter(r=>r.ok===null).length;console.log(`\n${res.length-bad-skip}/${res.length-skip} passed, ${skip} skipped`);process.exit(bad?1:0)})();

/* Browser checks on a staging build that uses the test project (build with HX_TEST_FB, see the doc). Email/password
   only: Google sign-in and receiving the reset email are manual (they need a real Google account and a mailbox). */
async function appChecks(APP,cfg,T,track=()=>{}){const {chromium}=require('playwright');const b=await chromium.launch();const V=[];
  const dev=async()=>{const ctx=await b.newContext({viewport:{width:390,height:844}});await ctx.addInitScript(()=>{if(window!==window.top)return;if(!localStorage.getItem('__s')){localStorage.setItem('__s','1');localStorage.setItem('gym.lang','"en"')}
      document.addEventListener('securitypolicyviolation',e=>{if(!/odml\.pa\.googleapis\.com/.test(e.blockedURI))(window.__v=window.__v||[]).push(e.violatedDirective+' '+e.blockedURI)})});
    const p=await ctx.newPage();await p.goto(APP);await p.waitForTimeout(2500);p.ctx=ctx;return p};
  const grab=async p=>{for(const x of await p.evaluate(()=>window.__v||[]).catch(()=>[]))V.push(x)};
  const form=async(p,email,pw,act)=>{if(!(await p.$('#m.on #sye'))){await p.click('#hset');await p.waitForTimeout(800)}await p.evaluate(()=>{const d=document.querySelector('.syem');if(d)d.open=true});
    await p.fill('#sye',email);await p.fill('#syp',pw);await p.click(`[data-act=${act}]`);await p.waitForTimeout(6000);if(await p.$('#acq'))await p.click('[data-act=acAdd]'),await p.waitForTimeout(6000)};
  const synced=p=>p.evaluate(()=>{try{return JSON.parse(localStorage.getItem('gym.sync')||'{}')}catch{return{}}});
  try{const e1=`hx-test-${rnd()}-ui@example.com`,p1=crypto.randomBytes(12).toString('base64url'),e2=`hx-test-${rnd()}-ui2@example.com`,p2=crypto.randomBytes(12).toString('base64url');track(e1,p1);track(e2,p2);
    let A=await dev();await form(A,e1,p1,'syUp');const s1=await synced(A);T('app: sign-up through the app, first sync',!!s1.uid&&s1.at>0,s1.uid?'signed in':'not signed in');
    /* a workout on device 1 reaches device 2 */
    await A.evaluate(()=>{const h=JSON.parse(localStorage.getItem('gym.hist')||'[]');h.push({id:'ui1',name:'Fictional UI workout',start:Date.now()-36e5,end:Date.now()-3e5,ex:[{name:'סקוואט',note:'',sets:[{w:'50',r:'5',done:true}]}]});localStorage.setItem('gym.hist',JSON.stringify(h))});
    await A.reload();await A.waitForTimeout(6000);let Bp=await dev();await form(Bp,e1,p1,'syIn');
    T('app: second device receives the workout',(await Bp.evaluate(()=>localStorage.getItem('gym.hist')||'')).includes('ui1'));await grab(Bp);await Bp.ctx.close();
    /* shared device: sign out, sign up a second account: the first account's workout is not shown or uploaded */
    await A.click('#hset');await A.waitForTimeout(800);await A.click('[data-act=syOut]');await A.waitForTimeout(500);await A.click('[data-act=askY]');await A.waitForTimeout(5000);
    await form(A,e2,p2,'syUp');
    T('app: second account on the same device does not get the first account\'s data',!(await A.evaluate(()=>localStorage.getItem('gym.hist')||'')).includes('ui1'));
    /* neutral password reset answer */
    await A.click('#hset').catch(()=>{});await A.waitForTimeout(800);
    T('app: real Firebase SDK loaded under the CSP',await A.evaluate(()=>typeof firebase!=='undefined'));
    await grab(A);T('app: no CSP violation with the real Firebase endpoints',!V.length,V.slice(0,4).join(' | '));await A.ctx.close()}
  catch(e){T('app checks',false,e.message)}finally{await b.close()}}
