'use strict';
/* Phase 3B action-dock check. On a 360 × 740 phone: the dock is shown on Home with no open workout, its button
   starts a workout through the app's own handler, once the workout is open the dock holds Done set / Finish (Phase 3B
   active workout), it hides on other tabs, it
   comes back after the workout is discarded, and it never shows at 1280 px. Usage: node tests/dock.js */
const http=require('http'),fs=require('fs'),path=require('path');const {chromium}=require('playwright');
const ROOT=path.resolve(__dirname,'..'),T={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.svg':'image/svg+xml','.webmanifest':'application/manifest+json'};
const srv=http.createServer((q,r)=>{const f=path.join(ROOT,decodeURIComponent(q.url.split('?')[0])==='/'?'index.html':decodeURIComponent(q.url.split('?')[0]));
  if(!f.startsWith(ROOT)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.writeHead(404);r.end();return}r.writeHead(200,{'Content-Type':T[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(r)});
let pass=0,fail=0;const ok=(c,m)=>{if(c){pass++;console.log('ok   '+m)}else{fail++;console.log('FAIL '+m)}};
srv.listen(0,'127.0.0.1',async()=>{const base='http://127.0.0.1:'+srv.address().port,b=await chromium.launch();
  try{for(const lang of ['he','en','ru']){
    const c=await b.newContext({viewport:{width:360,height:740}});await c.route(u=>/firebase|googleapis|gstatic|youtube|accounts\.google/.test(u.href),r=>r.abort());
    await c.addInitScript(l=>{if(!sessionStorage.getItem('seeded')){localStorage.setItem('gym.lang',JSON.stringify(l));sessionStorage.setItem('seeded',1)}},lang);
    const p=await c.newPage(),errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('dialog',d=>d.accept());await p.goto(base+'/');await p.waitForTimeout(700);
    const st=()=>p.evaluate(()=>{const d=document.getElementById('dock'),r=d.getBoundingClientRect(),n=document.querySelector('nav.tabs').getBoundingClientRect();
      return{shown:!d.hidden&&r.height>0,above:r.bottom<=n.top+1,label:d.textContent.trim(),act:d.querySelector('button')?.dataset.act,cur:!!localStorage.getItem('gym.cur')}});
    let s=await st();ok(s.shown&&s.above&&s.label&&!s.cur,`${lang}: dock shown above the tab bar on Home ("${s.label}", ${s.act})`);
    await p.click('#dock button');await p.waitForTimeout(500);s=await st();ok(s.cur&&s.shown&&s.above&&(s.act==='done'||s.act==='finish'||s.act==='addEx'),`${lang}: dock button starts a workout; the dock now holds "${s.label}" (${s.act})`);
    await p.keyboard.press('Escape');await p.waitForTimeout(300);   /* a blank workout opens the exercise picker */
    await p.click('#t-stats');await p.waitForTimeout(300);s=await st();ok(!s.shown,`${lang}: dock hidden on Stats`);
    await p.evaluate(()=>{localStorage.removeItem('gym.cur')});await p.reload();await p.waitForTimeout(700);await p.click('#t-now');await p.waitForTimeout(300);
    s=await st();ok(s.shown,`${lang}: dock back on Home after the workout is gone`);ok(!errs.length,`${lang}: no page errors ${errs.join(' ')}`);await c.close()}
    const c=await b.newContext({viewport:{width:1280,height:900}});const p=await c.newPage();await c.route(u=>/firebase|googleapis|gstatic/.test(u.href),r=>r.abort());await p.goto(base+'/');await p.waitForTimeout(700);
    ok(await p.evaluate(()=>getComputedStyle(document.getElementById('dock')).display==='none'),'1280 px: no dock');await c.close();
  }catch(e){fail++;console.log('FAIL '+e.message)}
  console.log(`\n${pass}/${pass+fail} passed`);await b.close();srv.close();process.exit(fail?1:0)});
