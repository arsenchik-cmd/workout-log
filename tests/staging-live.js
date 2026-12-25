/* Live staging check (Phase 4C): label, version.json, service worker, Firebase mode, no Firebase or Google sign-in
   traffic while signed out, no page errors, workout flow, Home and Program.
   Usage: node tests/staging-live.js <built site folder from tools/build-staging.sh> [https://hyperionx-staging.github.io]
   Expectations come from the built folder's version.json (version, commit, firebase mode):
     firebase "disabled"     label "STAGING · <version> · <commit>", window.HX_FB is null
     firebase "test:<id>"    label "... · TEST FIREBASE", window.HX_FB is the test project <id> (never "hyperionx",
                             never the production key), CSP frame-src allows only that project's auth domain
   In both modes nothing may be requested from Firebase or Google sign-in while signed out, and no request may ever
   name the production project or carry the production key. */
const http=require('http'),fs=require('fs'),path=require('path');const {chromium}=require('playwright');
const ROOT=process.argv[2],T={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.webmanifest':'application/manifest+json','.png':'image/png','.svg':'image/svg+xml','.glb':'model/gltf-binary','.wasm':'application/wasm'};
const srv=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p.endsWith('/'))p+='index.html';const f=path.join(ROOT,p);
 if(!f.startsWith(ROOT)||!fs.existsSync(f)){r.writeHead(404);r.end();return}r.writeHead(200,{'Content-Type':T[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(r)});
const EXP=JSON.parse(fs.readFileSync(path.join(ROOT,'version.json'),'utf8'));const MODE=EXP.firebase||'disabled';
const PROD_KEY=/apiKey:"([^"]+)"/.exec(fs.readFileSync(path.join(__dirname,'..','js','fb-config.js'),'utf8'))?.[1]||'';
const TESTID=MODE.startsWith('test:')?MODE.slice(5):'';if(MODE!=='disabled'&&(!TESTID||TESTID==='hyperionx')){console.error('Refused: unknown or production Firebase mode '+MODE);process.exit(2)}
const LABEL=`STAGING · ${EXP.version} · ${EXP.short}`+(TESTID?' · TEST FIREBASE':'');const prodHit=u=>/[/.]hyperionx\.firebaseapp\.com|projects\/hyperionx\//.test(u)||(!!PROD_KEY&&u.includes(PROD_KEY));
console.log(`expecting ${LABEL} (firebase ${MODE})`);
const LIVE=process.argv[3];srv.listen(0,'127.0.0.1',async()=>{const base=LIVE||('http://127.0.0.1:'+srv.address().port);const b=await chromium.launch();let fails=0;const ok=(c,m)=>{console.log((c?'ok   ':'FAIL ')+m);if(!c)fails++};
 for(const lang of ['he','en','ru']){
  const ctx=await b.newContext({viewport:{width:390,height:844}});const fb=[],prod=[];
  ctx.on('request',r=>{if(prodHit(r.url()))prod.push(r.url());if(!r.url().startsWith(base)&&/firebase|firestore|identitytoolkit|securetoken|accounts\.google|gstatic\.com\/firebasejs/.test(r.url()))fb.push(r.url())});
  await ctx.route(u=>/fonts\.(googleapis|gstatic)|youtube/.test(u.href),r=>r.abort());
  await ctx.addInitScript(l=>{if(!sessionStorage.s){localStorage.setItem('gym.lang',JSON.stringify(l));sessionStorage.s=1}},lang);
  const p=await ctx.newPage(),errs=[];p.on('pageerror',e=>errs.push(e.message));
  await p.goto(base+'/');await p.waitForTimeout(1500);
  const r=await p.evaluate(async()=>({tag:document.getElementById('hx-staging')?.textContent,sw:!!(await navigator.serviceWorker.ready.catch(()=>null))?.active,
     keys:await caches.keys(),fb:window.HX_FB,csp:document.querySelector('meta[http-equiv=Content-Security-Policy]')?.content||'',v:await (await fetch('version.json')).json(),dock:document.querySelector('#dock button')?.textContent}));
  ok(r.tag===LABEL,`${lang}: label "${r.tag}"`);
  ok(r.v.commit===EXP.commit&&r.v.version===EXP.version&&r.v.firebase===EXP.firebase,`${lang}: version.json ${r.v.short} ${r.v.version} firebase ${r.v.firebase}`);
  ok(r.sw&&r.keys.includes(EXP.version),`${lang}: service worker active, cache ${r.keys.join(',')}`);
  if(!TESTID)ok(r.fb===null,`${lang}: Firebase config disabled`);
  else{const f=r.fb||{},fs_=(/frame-src([^;]*)/.exec(r.csp)||[])[1]||'';
   ok(f.projectId===TESTID&&f.authDomain===TESTID+'.firebaseapp.com'&&!!f.apiKey&&f.apiKey!==PROD_KEY,`${lang}: Firebase config is the test project ${f.projectId}, not production`);
   ok(fs_.includes('https://'+TESTID+'.firebaseapp.com')&&!/hyperionx\.firebaseapp\.com/.test(fs_),`${lang}: CSP frame-src allows only the test auth domain`)}
  for(const t of ['me','stats','now']){await p.click('#t-'+t);await p.waitForTimeout(300)}
  await p.click('#hset');await p.waitForTimeout(500);await p.keyboard.press('Escape');await p.waitForTimeout(300);
  await p.click('#dock button');await p.waitForTimeout(600);
  ok(!!(await p.evaluate(()=>localStorage.getItem('gym.cur'))),`${lang}: workout started from the dock ("${r.dock}")`);
  /* gym-v98 workout flow on the live site: add an exercise, step weight and reps on the card, Done set from the dock, rest starts, card moves on */
  /* a planned day starts with its exercises; a rest day starts empty and opens the picker */
  await p.waitForTimeout(800);const planned=!!(await p.$('.cw #cw-w'));
  if(!planned){if(!(await p.$('[data-act=pick]')))await p.click('#dock button');await p.waitForSelector('[data-act=pick]',{timeout:4000});await p.evaluate(()=>{const b=[...document.querySelectorAll('[data-act=pick]')].find(x=>/במוט/.test(x.dataset.n)&&/חזה/.test(x.dataset.n))||document.querySelector('[data-act=pick]');b.click()});await p.waitForTimeout(700)}
  const card=await p.$('.cw #cw-w');ok(!!card,`${lang}: current-set card shown after adding an exercise`);
  if(card){await p.fill('#cw-w','40');await p.click('.cw [data-act=cwStep][data-f=w][data-d="1"]');await p.fill('#cw-r','8');await p.click('.cw [data-act=cwStep][data-f=r][data-d="1"]');
    const w=await p.$eval('#cw-w',x=>x.value),rr=await p.$eval('#cw-r',x=>x.value),stp=+(await p.$eval('.cw [data-act=cwStep][data-f=w][data-d="1"]',x=>x.getAttribute('aria-label'))).match(/[\d.]+/)[0],W=String(40+stp);ok(w===W&&rr==='9',`${lang}: steppers 40→${w} kg (step ${stp}), 8→${rr} reps`);
    const lab=await p.$eval('#dkdone',x=>x.textContent.trim());await p.click('#dkdone');await p.waitForTimeout(600);
    const st=await p.evaluate(()=>{const c=JSON.parse(localStorage.getItem('gym.cur'));return{done:c.ex[0].sets[0].done,w:c.ex[0].sets[0].w,r:c.ex[0].sets[0].r,timer:document.getElementById('timer').classList.contains('on'),set:document.querySelector('.cw .cwset')?.textContent}});
    ok(st.done&&st.w===W&&st.r==='9'&&st.timer,`${lang}: "${lab}" saved ${W} × 9, rest timer ${st.timer?'on':'off'}, card now "${st.set}"`);
    if(lang==='ru')await p.screenshot({path:path.join(path.dirname(ROOT),'live-ru-workout-390.png')})
    /* QA-2: edit the done set from its chip; chip and volume update at once, focus kept */
    await p.click('.cwchip');await p.waitForTimeout(500);await p.keyboard.press('Control+A');await p.keyboard.type('45');await p.waitForTimeout(150);
    const q2=await p.evaluate(()=>({chip:document.querySelector('.cwchip')?.textContent,vol:document.getElementById('wvol')?.textContent.replace(/\D/g,''),act:document.activeElement?.id}));
    ok(q2.chip.includes('45 × 9')&&q2.vol==='405'&&q2.act==='w-0-0',`${lang}: QA-2 edit ${W}→45: chip "${q2.chip.trim()}", volume ${q2.vol}, focus ${q2.act}`);
    /* QA-3: next Done set on a short 360 × 640 phone; steppers clear of the timer and header */
    await p.evaluate(()=>{document.querySelector('[data-act=tSkip]')?.click();document.activeElement?.blur()});await p.setViewportSize({width:360,height:640});await p.evaluate(()=>scrollTo(0,0));await p.waitForTimeout(300);
    await p.click('#dkdone');await p.waitForTimeout(1100);
    const g=await p.evaluate(()=>{const R=s=>document.querySelector(s)?.getBoundingClientRect();const f=R('#cwc .cwf'),t=R('#timer'),h=R('header'),d=R('#dock');return{on:document.getElementById('timer').classList.contains('on'),ok:!!f&&f.top>=h.bottom-1&&f.bottom<=t.top+1&&t.bottom<=d.top+1}});
    ok(g.on&&g.ok,`${lang}: QA-3 at 360×640 the rest timer is on and clear of the steppers and Done set`);
    if(lang==='he')await p.screenshot({path:path.join(path.dirname(ROOT),'live-he-qa3-360x640.png')});
    await p.setViewportSize({width:390,height:844});
  }
  await p.reload();await p.waitForTimeout(1200);
  if(fb.length)console.log('     ',fb.join(' '));ok(fb.length===0,`${lang}: no Firebase / Google sign-in requests while signed out (${fb.length})`);ok(prod.length===0,`${lang}: no request to the production project or with the production key (${prod.length})`);ok(!errs.length,`${lang}: no page errors ${errs.join('|')}`);
  if(lang==='he')await p.screenshot({path:path.join(path.dirname(ROOT),LIVE?'live-he-390.png':'staging-he-390.png')});
  await ctx.close();
  /* gym-v98 Home and Program on the live site, with seeded test data in a fresh context (staging origin only) */
  {const c2=await b.newContext({viewport:{width:390,height:844}}),now=Date.now(),td=new Date().getDay();
   const push={id:'p1',name:'דחיפה (Push)',start:now-36e5,end:now-36e5+40*6e4,ex:[{name:'לחיצת חזה במוט',note:'',sets:[1,2,3,4].map(()=>({w:'70',r:'8',done:true}))},{name:'לחיצת חזה בשיפוע עליון',note:'',sets:[1,2,3].map(()=>({w:'50',r:'10',done:true}))}]};
   const it=(n,s,k,c)=>({n,s,r:'8-10',rest:90,k,c}),prog={created:now-16*864e5,split:'ppl',lvl:1,goal:1,dl:true,days:[td,(td+2)%7,(td+4)%7].map((dow,i)=>({dow,t:['push','pull','legs'][i],A:[it('לחיצת חזה במוט',4,'ch',1),it('לחיצת כתפיים במוט',3,'fd',1)],B:[it('לחיצת חזה במשקולות',4,'ch',1)]}))};
   await c2.addInitScript(([l,h])=>{if(sessionStorage.s)return;sessionStorage.s=1;localStorage.clear();const S=(k,v)=>localStorage.setItem(k,JSON.stringify(v));S('gym.lang',l);S('gym.hist',h);S('gym.settings',{plan:{}});S('gym.profile',{name:'QA',sex:'m',age:30,h:180,w:80,act:2,goal:'bulk',diet:'all'})},[lang,[push]]);
   const q=await c2.newPage();const e2=[];q.on('pageerror',e=>e2.push(e.message));await q.goto(base+'/?t='+Date.now());await q.waitForTimeout(1500);
   const H=await q.evaluate(l=>({ey:document.querySelector('.hxtoday .hxey')?.textContent||'',fresh:TX[l].hxFresh,h:document.querySelector('.hxtoday .sst')?.textContent,warn:document.querySelector('.hxtoday .rwarn')?.textContent||'',rep:!!document.querySelector('.hxtoday .slink[data-act=repeat]'),hi:document.querySelector('.hxhi')?.textContent,n:document.querySelectorAll('.hxnums .hxnum').length}),lang);
   ok(H.ey.includes(H.fresh)&&H.rep&&/\d+%/.test(H.warn),`${lang}: Home after a push session suggests "${H.h}" (fresh muscles, reason shown, repeat option kept)`);
   ok(/QA/.test(H.hi)&&H.n===3,`${lang}: Home greeting "${H.hi}" and ${H.n} key numbers`);
   if(lang==='he')await q.screenshot({path:path.join(path.dirname(ROOT),'live-he-home-fresh.png')});
   /* step 6: recovery map and exercise library */
   const M6=await q.evaluate(l=>{const m=document.querySelector('.mapcard');const c=[...m.querySelectorAll('.rcnt b')].map(x=>+x.textContent);document.querySelector('.rmus button')?.click();
     const t=document.querySelector('.bmtip').textContent;return{sum:c.reduce((a,b)=>a+b,0),note:m.querySelector('.rmest')?.textContent===TX[l].recP,tip:t,word:TX[l].recLeg.some(w=>t.includes(w))}},lang);
   ok(M6.sum===14&&M6.note&&M6.word&&/\d+%/.test(M6.tip),`${lang}: recovery map counts 14 muscles, estimate note, list selection "${M6.tip.slice(0,60)}"`);
   await q.click('#t-lib');await q.waitForTimeout(500);await q.click('#lbfb');await q.waitForTimeout(400);await q.click('#ef-bb');await q.waitForTimeout(300);await q.click('#lbf-go');await q.waitForTimeout(400);
   const L6=await q.evaluate(l=>{const r=[...document.querySelectorAll('.lblist .lbm')].map(x=>x.textContent);return{n:r.length,ok:r.every(x=>x.includes(TX[l].eqN.bb))}},lang);
   await q.click('#lbx-a');await q.waitForTimeout(300);await q.click('#xi-0');await q.waitForTimeout(400);
   const X6=await q.evaluate(l=>{const m=document.querySelector('#m.on');return{kv:!!m?.querySelector('.xdkv'),main:!!m?.innerText.includes(TX[l].xdMain)}},lang);
   ok(L6.n>0&&L6.ok&&X6.kv&&X6.main,`${lang}: library barbell filter (${L6.n} rows, all barbell) and exercise details`);
   await q.keyboard.press('Escape');await q.waitForTimeout(300);await q.click('#t-now');await q.waitForTimeout(400);
   await q.evaluate(p=>{localStorage.setItem('gym.program',JSON.stringify(p))},prog);await q.reload();await q.waitForTimeout(1200);await q.click('#t-pg');await q.waitForTimeout(600);
   const P=await q.evaluate(()=>({strip:document.querySelectorAll('.pgstrip li').length,on:document.querySelectorAll('.pgstrip button:not([disabled])').length,st:document.querySelectorAll('.pgday .pgst').length,wk:document.querySelector('.pgwkh b')?.textContent}));
   ok(P.strip===7&&P.on===3&&P.st===1,`${lang}: Program "${P.wk}", 7-day strip with ${P.on} training days, Start on today's card`);
   /* QA-4: builder at Intermediate shows the localized preview heading, no raw code */
   await q.click('.pgbtns [data-act=pgNew]');await q.waitForTimeout(500);await q.click('#pl-1');await q.waitForTimeout(400);
   const B4=await q.evaluate(l=>({h:[...document.querySelectorAll('#m.on h3')].map(x=>x.textContent),want:TX[l].pgPreview,raw:/=>|\$\{|\bundefined\b|\bNaN\b/.test(document.querySelector('#m.on').innerText)}),lang);
   ok(B4.h.includes(B4.want)&&!B4.raw,`${lang}: QA-4 builder at Intermediate shows "${B4.want}", no raw code`);
   await q.keyboard.press('Escape');await q.waitForTimeout(300);
   /* QA-5: an unrelated (legs) workout today is shown as "workout logged", not as the planned session done */
   await q.evaluate(()=>{const n=Date.now(),m=Math.max(2,Math.min(90,new Date().getHours()*60+new Date().getMinutes()-1));localStorage.setItem('gym.hist',JSON.stringify([{id:'l1',name:'x',start:n-m*6e4,end:n-m*6e4+18e5,ex:['סקוואט','לחיצת רגליים'].map(x=>({name:x,note:'',sets:[{w:'60',r:'8',done:true}]}))}]))});
   await q.reload();await q.waitForTimeout(1200);await q.click('#t-pg');await q.waitForTimeout(600);
   const D5=await q.evaluate(l=>{const c=document.querySelector('.pgday.tdy');return{ok:!!c?.querySelector('.pgok'),log:c?.querySelector('.pglog')?.textContent,want:TX[l].pgLoggedT}},lang);
   ok(!D5.ok&&D5.log===D5.want,`${lang}: QA-5 unrelated workout today shows "${D5.log}", not done`);
   /* QA-5 follow-up: a partial session of today's planned exercises (1 of 7 planned sets) is "workout logged", not done */
   await q.evaluate(()=>{const n=Date.now(),m=Math.max(2,Math.min(90,new Date().getHours()*60+new Date().getMinutes()-1));localStorage.setItem('gym.hist',JSON.stringify([{id:'pp',name:'x',start:n-m*6e4,end:n-m*6e4+6e5,ex:[{name:'לחיצת חזה במוט',note:'',sets:[{w:'60',r:'8',done:true}]},{name:'לחיצת כתפיים במוט',note:'',sets:[{w:'30',r:'8',done:false}]}]}]))});
   await q.reload();await q.waitForTimeout(1200);await q.click('#t-pg');await q.waitForTimeout(600);
   const P5=await q.evaluate(l=>{const c=document.querySelector('.pgday.tdy');return{ok:!!c?.querySelector('.pgok'),log:c?.querySelector('.pglog')?.textContent,want:TX[l].pgLoggedT}},lang);
   ok(!P5.ok&&P5.log===P5.want,`${lang}: QA-5 partial session (1 of 7 planned sets) shows "${P5.log}", not done`);
   await q.click('.pgday .pgst');await q.waitForTimeout(800);const cur=await q.evaluate(()=>JSON.parse(localStorage.getItem('gym.cur')||'null'));
   ok(cur&&cur.ex.length>=1,`${lang}: Start on today's program card started a workout (${cur?cur.ex.length:0} exercises)`);
   /* step 7: Stats, Profile, Coach */
   await q.evaluate(()=>{document.querySelector('#m.on [data-act=close]')?.click();document.querySelector('#t-stats').click()});await q.waitForTimeout(700);
   await q.evaluate(()=>document.querySelector('[data-act=stSub][data-v=sum]')?.click());await q.waitForTimeout(500);
   const S7=await q.evaluate(()=>({per:document.querySelectorAll('.stper button').length,on:document.querySelector('.stper [aria-pressed=true]')?.id,tot:[...document.querySelectorAll('.sttot .hxnum b')].map(b=>b.textContent),
     n:JSON.parse(localStorage.getItem('gym.hist')).filter(w=>w.start>=Date.now()-84*864e5).length,txt:document.querySelector('#stpage').innerText,over:document.scrollingElement.scrollWidth-innerWidth}));
   ok(S7.per===3&&S7.on==='sp-84'&&S7.tot.length===3&&+S7.tot[0]===S7.n&&S7.over<=0&&!/undefined|NaN|\$\{/.test(S7.txt),`${lang}: Stats progress: 12 weeks, totals ${S7.tot.join(' / ')} (${S7.n} workouts stored)`);
   if(lang==='he')await q.screenshot({path:path.join(path.dirname(ROOT),'live-he-stats.png')});
   await q.evaluate(()=>document.querySelector('#t-me').click());await q.waitForTimeout(700);
   const P7=await q.evaluate(l=>({tiles:document.querySelectorAll('.metile').length,rows:document.querySelectorAll('.meset .mesr').length,sync:document.querySelector('.mesync')?.innerText||'',loc:TX[l].meSyLocal,bk:!!document.querySelector('.mesync [data-act=bkFile]')}),lang);
   ok(P7.tiles===2&&P7.rows===6&&P7.sync.includes(P7.loc)&&P7.bk,`${lang}: Profile tiles ${P7.tiles}, settings rows ${P7.rows}, status "${P7.sync.split('\n')[0]}"`);
   if(lang==='he')await q.screenshot({path:path.join(path.dirname(ROOT),'live-he-profile.png')});
   await q.evaluate(()=>document.querySelector('#hmenu').click());await q.waitForTimeout(500);await q.evaluate(()=>document.querySelector('#nav [data-go=coach]').click());await q.waitForTimeout(800);
   const C7=await q.evaluate(l=>({h:document.querySelector('#mp .cosh .cobrief h3')?.textContent,exp:TX[l].coB_done.h,why:document.querySelectorAll('#mp .cowhy li').length,dead:[...document.querySelectorAll('#mp .cosh button')].filter(b=>!b.dataset.act).length}),lang);
   ok(C7.h===C7.exp&&C7.why===3&&!C7.dead,`${lang}: Coach today's call "${C7.h}", ${C7.why} facts, ${C7.dead} buttons without action`);
   if(lang==='he')await q.screenshot({path:path.join(path.dirname(ROOT),'live-he-coach.png')});
   await q.evaluate(()=>document.querySelector('#m.on [data-act=close]')?.click());
   /* step 8: QA scenario of four workouts in one fresh week (records 0 in Stats and the weekly summary, coach sets = Stats), search fixes */
   await q.evaluate(()=>{const n=Date.now(),M=6e4,W=(id,m,w)=>({id,name:'x',start:n-m*M,end:n-m*M+20*M,ex:[{name:'לחיצת חזה במוט',note:'',sets:[1,2].map(()=>({w:String(w),r:'8',done:true}))}]});
     localStorage.removeItem('gym.cur');localStorage.setItem('gym.hist',JSON.stringify([W('d',10,75),W('c',40,70),W('b',70,65),W('a',100,60)]));localStorage.setItem('gym.stsub',JSON.stringify('sum'))});
   await q.reload();await q.waitForTimeout(1500);await q.evaluate(()=>document.querySelector('#t-stats').click());await q.waitForTimeout(700);await q.evaluate(()=>document.querySelector('#sp-28')?.click());await q.waitForTimeout(400);
   const R8=await q.evaluate(l=>{const lab=TX[l].wkPRs.toLocaleLowerCase(l==='he'?'he-IL':l==='ru'?'ru-RU':'en-US'),m=document.querySelector('.wkcard small').textContent.match(new RegExp('(\\d+) '+lab));
     const ch=[...document.querySelectorAll('.bars .br')].find(x=>x.querySelector('span').textContent===MN.ch[{he:0,en:1,ru:2}[l]]);
     return{week:m?+m[1]:null,p4:+document.querySelectorAll('.sttot .hxnum b')[2].textContent,note:document.querySelector('.strecp')?.textContent===TX[l].stRecP,ch:ch?+ch.querySelector('em').textContent:null}},lang);
   ok(R8.week===0&&R8.p4===0&&R8.note,`${lang}: QA-1 four workouts in one week: weekly summary ${R8.week}, 4-week records ${R8.p4}, rule shown ${R8.note}`);
   if(lang==='he')await q.screenshot({path:path.join(path.dirname(ROOT),'live-he-records.png')});
   await q.evaluate(()=>document.querySelector('#t-now').click());await q.waitForTimeout(500);await q.evaluate(()=>document.querySelector('#hmenu').click());await q.waitForTimeout(500);await q.evaluate(()=>document.querySelector('#nav [data-go=coach]').click());await q.waitForTimeout(800);
   const C8=await q.evaluate(l=>{const t=TX[l].coI_low('X',0).t.replace('X',''),li=[...document.querySelectorAll('#mp .coins li')].find(x=>x.querySelector('b').textContent.includes(t)&&x.querySelector('b').textContent.includes(MN.ch[{he:0,en:1,ru:2}[l]]));return li?li.querySelector('p').textContent:''},lang);
   ok(R8.ch===8&&C8==='',`${lang}: QA-2 chest sets: Stats ${R8.ch} a week; coach agrees (no "few sets" warning; gym-v87 said about 4) ${C8.slice(0,60)}`);
   await q.evaluate(()=>document.querySelector('#m.on [data-act=close]')?.click());await q.waitForTimeout(400);await q.evaluate(()=>document.querySelector('#t-lib').click());await q.waitForTimeout(600);
   let sepBad=0,rowBad=0;for(const w of['curl','row']){await q.fill('#lq',w);await q.waitForTimeout(500);
     const r=await q.evaluate(()=>[...document.querySelectorAll('.xsr')].map(x=>({n:x.querySelector('.xsnm').dataset.n,m:x.querySelector('div>span').textContent})));
     sepBad+=r.filter(x=>/·\s*$|·\s*·/.test(x.m)).length;if(w==='row')rowBad+=r.filter(x=>['לחיצת חזה במכונה','פרפר במכונה'].includes(x.n)).length}
   ok(!sepBad&&!rowBad,`${lang}: QA-3/4 search: ${sepBad} empty separators, ${rowBad} chest machines for "row"`);
   if(lang==='he')await q.screenshot({path:path.join(path.dirname(ROOT),'live-he-search.png')});
   ok(!e2.length,`${lang}: no page errors on Home/Program ${e2.join('|')}`);
   await c2.close()}
  }
 console.log(fails?`\n${fails} FAILED`:'\nall passed');await b.close();srv.close();process.exit(fails?1:0)});
