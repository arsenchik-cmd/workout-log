/* Phase 4B.2: Content Security Policy regression tests.
   Static: the policy in index.html is present before any script, has no unsafe script sources, allows exactly the
   origins the app uses, and every inline script is covered by a hash; no inline event handlers or javascript: URLs in
   the app's markup. Dynamic: the real app in Chromium with the policy enforced; every CSP violation is recorded while the
   features that load something are used (tabs, menu pages, 3D demo, video demo, camera spotter with a fake camera and
   the MediaPipe engine, progress photos, backup download, calendar file, service worker and offline reload, the Firebase
   SDK files). External hosts are blocked at the network (fictional data, no external requests); a CSP check happens
   before the request, so a disallowed origin still reports a violation.
   Usage: node tests/csp.js */
const {chromium}=require('playwright'),http=require('http'),fs=require('fs'),path=require('path'),crypto=require('crypto');
const ROOT=path.join(__dirname,'..');
const MT={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.webmanifest':'application/manifest+json','.glb':'model/gltf-binary','.wasm':'application/wasm','.task':'application/octet-stream'};
const serve=()=>new Promise(r=>{const s=http.createServer((q,res)=>{let f=path.join(ROOT,decodeURIComponent(q.url.split('?')[0]));if(f.endsWith('/'))f+='index.html';
  fs.readFile(f,(e,b)=>{if(e){res.writeHead(404);res.end();return}res.writeHead(200,{'content-type':MT[path.extname(f)]||'application/octet-stream'});res.end(b)})}).listen(0,'127.0.0.1',()=>r(s))});
const res=[];const check=(name,ok,detail)=>{res.push({name,ok});console.log(`${ok?'PASS':'FAIL'}  ${name.padEnd(46)} ${ok?'':detail||''}`)};
const html=fs.readFileSync(path.join(ROOT,'index.html'),'utf8');
const metas=[...html.matchAll(/<meta http-equiv="Content-Security-Policy" content="([^"]+)">/g)];
const csp=metas[0]?.[1]||'',D={};for(const part of csp.split(';')){const [k,...v]=part.trim().split(/\s+/);if(k)D[k]=v}
const has=(d,...v)=>v.every(x=>(D[d]||[]).includes(x));
/* ---------- static ---------- */
check('one policy, before any script or stylesheet',metas.length===1&&html.indexOf('Content-Security-Policy')<html.search(/<script|<link rel="stylesheet"/),`${metas.length} policies`);
check("default-src 'self'",String(D['default-src'])==="'self'",String(D['default-src']));
check("object-src 'none', base-uri 'self', form-action 'self'",String(D['object-src'])==="'none'"&&String(D['base-uri'])==="'self'"&&String(D['form-action'])==="'self'",csp);
check('no unsafe script sources',!/'unsafe-inline'|'unsafe-eval'|\*|data:|blob:/.test((D['script-src']||[]).join(' '))&&!(D['script-src']||[]).some(x=>x==='https:'),(D['script-src']||[]).join(' '));
const inl=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>"'sha256-"+crypto.createHash('sha256').update(m[1]).digest('base64')+"'");
check('every inline script has its hash',inl.length>0&&inl.every(h=>(D['script-src']||[]).includes(h)),inl.join(' '));
const cfg=fs.readFileSync(path.join(ROOT,'js/fb-config.js'),'utf8'),ad=/authDomain:"([^"]+)"/.exec(cfg)?.[1];
check('connect-src: the app origin and the three Firebase APIs only',JSON.stringify([...(D['connect-src']||[])].sort())===JSON.stringify(["'self'",'https://firestore.googleapis.com','https://identitytoolkit.googleapis.com','https://securetoken.googleapis.com'].sort()),(D['connect-src']||[]).join(' '));
check('frame-src: video embeds and the sign-in domain',has('frame-src','https://www.youtube-nocookie.com')&&(!ad||has('frame-src','https://'+ad))&&(D['frame-src']||[]).length===2,(D['frame-src']||[]).join(' ')+' / authDomain '+ad);
check('no wildcard sources',!/(^|\s)(\*|https:|http:)(\s|;|$)/.test(csp),csp);
const app=fs.readFileSync(path.join(ROOT,'js/app.js'),'utf8');
const handlers=(html+app).match(/\son[a-z]+=["'`]/g)||[];
check('no inline event handlers in the markup',!handlers.length,handlers.join(','));
check('no javascript: URLs',!/["'`]javascript:/i.test(html+app),'');
/* ---------- dynamic ---------- */
(async()=>{const srv=await serve(),BASE=`http://127.0.0.1:${srv.address().port}`;
  const browser=await chromium.launch({args:['--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream','--enable-unsafe-swiftshader']});
  const V=[];let errors=[];
  async function page(lang,data={}){const ctx=await browser.newContext({viewport:{width:390,height:844},permissions:['camera']});
    await ctx.route(u=>!u.href.startsWith(BASE),r=>r.abort());
    await ctx.addInitScript(([lang,data])=>{if(window!==window.top)return;/* not in embedded frames */if(!localStorage.getItem('__s')){localStorage.setItem('__s','1');localStorage.setItem('gym.lang',JSON.stringify(lang));for(const[k,v]of Object.entries(data))localStorage.setItem(k,JSON.stringify(v))}
      document.addEventListener('securitypolicyviolation',e=>{(window.__v=window.__v||[]).push(`${e.violatedDirective} ${e.blockedURI} ${e.sourceFile||''}:${e.lineNumber||''}`)})},[lang,data]);
    const p=await ctx.newPage();p.on('pageerror',e=>errors.push(lang+': '+e.message));await p.goto(BASE+'/index.html');await p.waitForTimeout(1200);p.ctx=ctx;return p}
  /* expected and wanted: the MediaPipe library's usage log (odml.pa.googleapis.com/v1/log) is blocked; the engine works without it */
  const EXPECTED=/^connect-src https:\/\/odml\.pa\.googleapis\.com\/v1\/log /;let blockedLog=0;
  const grab=async(p,tag)=>{const v=await p.evaluate(()=>window.__v||[]).catch(()=>[]);for(const x of v){if(EXPECTED.test(x)){blockedLog++;continue}V.push(tag+': '+x)}await p.evaluate(()=>window.__v=[]).catch(()=>{})};
  const now=Date.now(),DAY=864e5;
  const hist=[{id:'h1',name:'Push',start:now-2*DAY,end:now-2*DAY+3e6,ex:[{name:'לחיצת חזה במוט',note:'',sets:[{w:'60',r:'8',done:true},{w:'62.5',r:'8',done:true}]}]}];
  const data={'gym.profile':{name:'Test',sex:'m',age:30,h:178,w:80,act:2,goal:'bulk',diet:'all'},'gym.settings':{plan:{}},'gym.hist':hist};
  try{
    for(const lang of['he','en','ru']){const p=await page(lang,data);
      for(const t of['now','pg','lib','me','stats','now'])await p.click('#t-'+t).catch(()=>{}),await p.waitForTimeout(350);
      /* every page of the menu */
      const gos=await p.evaluate(()=>{document.querySelector('#hmenu').click();return new Promise(r=>setTimeout(()=>r([...document.querySelectorAll('[data-act=navGo]')].map(b=>b.dataset.go)),500))});
      for(const g of gos){await p.evaluate(g=>{if(!document.querySelector('#nav.on'))document.querySelector('#hmenu').click()},g);await p.waitForTimeout(350);
        await p.evaluate(g=>document.querySelector(`[data-act=navGo][data-go="${g}"]`)?.click(),g);await p.waitForTimeout(500);
        await p.evaluate(()=>document.querySelector('#m.on [data-act=close]')?.click());await p.keyboard.press('Escape');await p.waitForTimeout(250)}
      await p.click('#hset');await p.waitForTimeout(600);await p.evaluate(()=>document.querySelector('#m [data-act=close]')?.click());await p.waitForTimeout(300);
      await grab(p,lang+' pages');await p.ctx.close()}
    check('tabs, menu pages and settings in he/en/ru: no violation',!V.length,V.slice(0,5).join(' | '));const n0=V.length;
    /* 3D demo (three.js, GLB model, textures) and the video demo (youtube-nocookie iframe) */
    let p=await page('en',data);
    await p.evaluate(()=>{document.body.insertAdjacentHTML('beforeend','<button id="__d" data-act="demo" data-n="סקוואט"></button>');document.getElementById('__d').click()});
    await p.waitForFunction(()=>typeof G3!=='undefined'&&G3&&G3.ren.domElement.isConnected,null,{timeout:30000}).catch(()=>{});
    const g3=await p.evaluate(()=>typeof G3!=='undefined'&&!!G3&&G3.ren.domElement.isConnected);await grab(p,'3D');
    check('3D demo renders, no violation',g3&&V.length===n0,`rendered ${g3}; ${V.slice(n0).join(' | ')}`);let n1=V.length;
    await p.keyboard.press('Escape');await p.waitForTimeout(300);
    await p.ctx.close();p=await page('en',{...data,'gym.settings':{plan:{},vid:{'סקוואט':'abcdefghijk'}}});/* a video the user added (fictional id) */
    await p.evaluate(()=>{document.body.insertAdjacentHTML('beforeend','<button id="__d" data-act="demo" data-n="סקוואט"></button>');document.getElementById('__d').click()});
    const ifr=await p.evaluate(()=>document.querySelector('#m.on iframe')?.src||'');
    await p.waitForTimeout(800);await grab(p,'video');
    check('video demo iframe allowed, no violation',/^https:\/\/www\.youtube-nocookie\.com\/embed\//.test(ifr)&&V.length===n1,`iframe "${ifr}"; ${V.slice(n1).join(' | ')}`);n1=V.length;await p.ctx.close();
    /* camera spotter: fake camera, MediaPipe module, WebAssembly, model file */
    p=await page('en',{...data,'gym.cur':{start:now-6e5,ex:[{name:'סקוואט',sets:[{w:'60',r:'',done:false}]}]}});
    await p.click('[data-act=spot]');await p.waitForTimeout(1000);
    let hud='';for(let i=0;i<40;i++){hud=await p.evaluate(()=>document.querySelector('#sphud')?.textContent||'');if(await p.evaluate(()=>!!document.querySelector('#spot video')?.srcObject)&&i>12)break;await p.waitForTimeout(500)}
    const fail=await p.evaluate(()=>TX.en.spFail);const cam=await p.evaluate(()=>!!document.querySelector('#spot video')?.srcObject);await grab(p,'spotter');
    check('camera spotter: camera and engine load, no violation',cam&&!hud.includes(fail)&&V.length===n1,`camera ${cam}; hud "${hud.slice(0,60)}"; ${V.slice(n1).join(' | ')}`);n1=V.length;
    await p.keyboard.press('Escape');await p.waitForTimeout(300);await p.ctx.close();
    /* progress photos (blob: images from IndexedDB), backup file, calendar file */
    p=await page('en',{...data,'gym.photos':[{id:'P1',t:now-DAY,a:'f',w:60,h:80}]});
    await p.evaluate(()=>new Promise(res=>{const c=document.createElement('canvas');c.width=60;c.height=80;c.getContext('2d').fillRect(0,0,60,80);c.toBlob(b=>{const r=indexedDB.open('hx-photos',1);r.onupgradeneeded=()=>r.result.createObjectStore('p',{keyPath:'id'});r.onsuccess=()=>{const t=r.result.transaction('p','readwrite');t.objectStore('p').put({id:'P1',full:b,th:b});t.oncomplete=()=>{r.result.close();res()}}},'image/jpeg')}));
    await p.reload();await p.waitForTimeout(1000);await p.click('#hmenu');await p.waitForTimeout(400);await p.evaluate(()=>document.querySelector('[data-act=navGo][data-go=ph]').click());await p.waitForTimeout(1200);
    const img=await p.evaluate(()=>[...document.querySelectorAll('#m img[data-ph]')].filter(i=>i.src.startsWith('blob:')&&i.naturalWidth>0).length);
    await p.evaluate(()=>document.querySelector('#m [data-act=close]')?.click());await p.waitForTimeout(300);
    await p.click('#hset');await p.waitForTimeout(600);const dl=p.waitForEvent('download',{timeout:8000}).catch(()=>null);await p.evaluate(()=>document.querySelector('[data-act=bkFile]').click());const d=await dl;
    const bk=d?JSON.parse(fs.readFileSync(await d.path(),'utf8')):null;await grab(p,'photos/backup');
    check('photos (blob:) and backup download, no violation',img===1&&bk&&bk.hist?.length===1&&V.length===n1,`images ${img}; backup ${!!bk}; ${V.slice(n1).join(' | ')}`);n1=V.length;
    /* service worker and offline reload with the policy */
    await p.waitForFunction(()=>navigator.serviceWorker&&navigator.serviceWorker.controller,null,{timeout:10000}).catch(()=>p.reload());await p.waitForTimeout(1500);
    await p.ctx.setOffline(true);await p.reload();await p.waitForTimeout(1500);const off=await p.evaluate(()=>!!document.querySelector('#t-now')&&typeof TX!=='undefined');await grab(p,'offline');
    check('offline reload through the service worker, no violation',off&&V.length===n1,`offline app ${off}; ${V.slice(n1).join(' | ')}`);n1=V.length;await p.ctx.close();
    /* the Firebase SDK files load under the policy (sign-in itself needs a real project: not tested here) */
    p=await page('en',data);const sdk=await p.evaluate(()=>new Promise(r=>{const a=document.createElement('script');a.src='js/vendor/firebase-app-compat.js';a.onload=()=>{const b=document.createElement('script');b.src='js/vendor/firebase-auth-compat.js';b.onload=()=>r(typeof firebase!=='undefined'&&typeof firebase.auth==='function');b.onerror=()=>r(false);document.head.append(b)};a.onerror=()=>r(false);document.head.append(a)}));
    await p.waitForTimeout(500);await grab(p,'firebase sdk');check('Firebase SDK files load, no violation',sdk&&V.length===n1,`loaded ${sdk}; ${V.slice(n1).join(' | ')}`);await p.ctx.close();
    console.log(`      MediaPipe usage-log requests blocked by the policy: ${blockedLog}`);
    check('no page errors',!errors.length,errors.slice(0,3).join(' | '));
  }finally{await browser.close();srv.close()}
  const bad=res.filter(r=>!r.ok).length;console.log(`\n${res.length-bad}/${res.length} passed`);process.exit(bad?1:0)})().catch(e=>{console.error(e);process.exit(1)});
