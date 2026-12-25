/* Phase 4C simulation: the rest timer when the phone suspends the app (locked screen, app in the background) or kills
   it. Phones stop JavaScript timers while locked; here Playwright's clock moves the time forward WITHOUT running the
   app's timers, which is the closest desktop simulation. It is not evidence for a real phone (checklist D7).
   Checks: after 60 s "locked" the countdown shows the real remaining time at once; past the end while locked the
   timer ends quietly (no late chime) and the workout is kept; a reload (app killed and reopened) during a rest
   resumes the same countdown. Usage: node tests/timer-suspend.js */
const {chromium}=require('playwright'),http=require('http'),fs=require('fs'),path=require('path');
const ROOT=path.join(__dirname,'..');
const MT={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.webmanifest':'application/manifest+json','.glb':'model/gltf-binary'};
const res=[];const check=(n,ok,d='')=>{res.push(ok);console.log(`${ok?'PASS':'FAIL'}  ${n}${ok?'':'  '+d}`)};
const srv=http.createServer((q,r)=>{let f=path.join(ROOT,decodeURIComponent(q.url.split('?')[0]));if(f.endsWith('/'))f+='index.html';fs.readFile(f,(e,b)=>{if(e){r.writeHead(404);r.end();return}r.writeHead(200,{'content-type':MT[path.extname(f)]||'application/octet-stream'});r.end(b)})});
srv.listen(0,'127.0.0.1',async()=>{const B=`http://127.0.0.1:${srv.address().port}`;const b=await chromium.launch();let code=0;
  try{const T0=new Date('2026-12-25T10:00:00Z').getTime();
    const cur={start:T0-6e5,ex:[{name:'סקוואט',rest:120,sets:[{w:'60',r:'5',done:false},{w:'60',r:'5',done:false},{w:'60',r:'5',done:false}]}]};
    const ctx=await b.newContext({viewport:{width:390,height:844}});await ctx.route(u=>!u.href.startsWith(B),r=>r.abort());
    await ctx.addInitScript(c=>{if(!sessionStorage.getItem('__s')){sessionStorage.setItem('__s','1');localStorage.setItem('gym.lang','"en"');localStorage.setItem('gym.cur',JSON.stringify(c))}},cur);
    const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
    await p.clock.install({time:T0});await p.goto(B+'/index.html');await p.clock.runFor(1500);
    const num=()=>p.$eval('#tnum',x=>x.textContent).catch(()=>'');const secs=s=>{const m=/(\d+):(\d\d)/.exec(s);return m?+m[1]*60+ +m[2]:NaN};
    await p.evaluate(()=>{const x=[...document.querySelectorAll('[data-act=done]')].find(e=>e.getAttribute('aria-pressed')!=='true');x?.click()});await p.clock.runFor(600);
    const s0=secs(await num());check('rest starts at 2:00',s0>=119&&s0<=120,String(s0));
    /* locked 60 s: time moves, the app's timers do not run; then one tick after unlocking */
    await p.clock.setSystemTime(T0+1500+600+60000);await p.clock.runFor(300);
    const s1=secs(await num());check('after 60 s locked the countdown shows the real remaining time (about 1:00)',s1>=58&&s1<=61,String(s1));
    /* killed and reopened during the rest */
    await p.reload();await p.clock.runFor(1500);const s2=secs(await num());const on=await p.$eval('#timer',x=>x.classList.contains('on')).catch(()=>false);
    check('app killed and reopened: the same countdown resumes',on&&s2>=55&&s2<=60,`on ${on}, ${s2}`);
    /* locked past the end (+30 s): ends quietly when unlocked, workout kept */
    await p.evaluate(()=>{window.__beeps=0;const O=window.AudioContext&&AudioContext.prototype.createOscillator;if(O)AudioContext.prototype.createOscillator=function(){window.__beeps++;return O.call(this)}});
    await p.clock.setSystemTime(T0+1500+600+60000+1500+90000);await p.clock.runFor(500);
    const st=await p.evaluate(()=>({on:document.querySelector('#timer')?.classList.contains('on'),timer:localStorage.getItem('gym.timer'),cur:!!JSON.parse(localStorage.getItem('gym.cur')||'null'),beeps:window.__beeps}));
    check('locked past the end: timer ended, no late chime, workout kept',!st.on&&(st.timer==='null'||st.timer===null)&&st.cur&&st.beeps===0,JSON.stringify(st));
    check('no page errors',!errs.length,errs.join(' | '));await ctx.close()}
  catch(e){console.error(e);code=1}finally{await b.close();srv.close()}
  const bad=res.filter(x=>!x).length;console.log(`\n${res.length-bad}/${res.length} passed`);process.exit(bad||code?1:0)});
