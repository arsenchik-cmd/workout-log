'use strict';
/* HYPERIONX layout check (Phase 3B): screenshots plus measured layout problems.
   Captures seven screens (home, active workout, program empty and with a saved program, exercises, profile, stats) in he/en/ru × dark/light
   at 360, 390 and 1280 px wide, with a fixed clock and reduced motion so runs are comparable.
   Measures, per shot:
     overflowX    the page is wider than the window
     tabClip      a tab-bar label does not fit its button
     tabSmall     a tab-bar button is smaller than 44 × 44 px
     tabGap       two neighbouring tab labels are less than 6 px apart (they read as one line)
     dockOverlap  the action dock overlaps the tab bar
     dockClip     the action dock's label does not fit, or the dock leaves the window
     hidden       after scrolling to the end, the last content ends under the tab bar or the dock
     startHidden  (home, phone widths) no start-workout control is fully visible on the first screen
   Usage:  node tests/layout.js <out-dir> [--only home,workout] [--widths 360,390] [--langs he] [--themes dark]
   Writes <out-dir>/<lang>-<theme>-<width>/<screen>.png and <out-dir>/report.json; exits 1 if any problem is found
   (startHidden counts as a problem only with --strict-start). Firebase and Google requests are blocked. */
const http=require('http'),fs=require('fs'),path=require('path');
const {chromium}=require('playwright');
const ROOT=path.resolve(__dirname,'..');
const TYPES={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.webmanifest':'application/manifest+json',
  '.png':'image/png','.glb':'model/gltf-binary','.woff2':'font/woff2','.svg':'image/svg+xml'};
const arg=(k,d)=>{const i=process.argv.indexOf('--'+k);return i>0?process.argv[i+1].split(','):d};
const OUT=path.resolve(process.argv[2]&&!process.argv[2].startsWith('--')?process.argv[2]:'layout-out');
const SCREENS=arg('only',['home','workout','program','plan','library','profile','stats']);
const WIDTHS=arg('widths',['360','390','1280']).map(Number),LANGS=arg('langs',['he','en','ru']),THEMES=arg('themes',['dark','light']);
const STRICT_START=process.argv.includes('--strict-start');
const NOW=new Date('2026-12-23T18:30:00').getTime(),DAY=864e5;

function serve(){return new Promise(ok=>{const s=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p.endsWith('/'))p+='index.html';
  const f=path.join(ROOT,p);if(!f.startsWith(ROOT)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.writeHead(404);r.end();return}
  r.writeHead(200,{'Content-Type':TYPES[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(r)}).listen(0,'127.0.0.1',()=>ok(s))})}
function hist(){const H=[];let id=0;for(let d=40;d>=1;d--){const t=NOW-d*DAY;if(![1,3,5].includes(new Date(t).getDay()))continue;
  H.push({id:'w'+(id++),name:'Push',start:t,end:t+52*6e4,ex:[['לחיצת חזה במוט',70+(40-d)/4,6],['סקוואט',95+(40-d)/3,5],['חתירה במוט',60,8]]
    .map(([n,w,r])=>({name:n,note:'',sets:[1,2,3].map(()=>({w:String(Math.round(w*2)/2),r:String(r),done:true,f:2}))}))})}return H.sort((a,b)=>b.start-a.start)}
const CUR={id:'c',name:'Push A',start:NOW-23*6e4,ex:[{name:'לחיצת חזה במוט',note:'',sets:[{w:'72.5',r:'8',done:true,f:2},{w:'72.5',r:'7',done:true},{w:'72.5',r:'',done:false}]},
  {name:'לחיצת כתפיים במוט',note:'',sets:[{w:'40',r:'8',done:false},{w:'40',r:'8',done:false}]}]};
/* Program tab with a saved program in week 3 (Phase 3B step 5): push / pull / legs / upper on Mon, Tue, Thu, Sat */
const PX=(a)=>a.map(([n,s,r])=>({n,s,r,rest:90}));
const PROG={created:NOW-16*DAY,split:'ppl',lvl:1,goal:1,dl:true,days:[
  {dow:1,t:'pull',A:PX([['מתח',4,'6-8'],['חתירה במוט',4,'8-10'],['פולי עליון',3,'10-12'],['פייס פול',3,'12-15'],['כפיפת מרפקים במוט',3,'10-12']]),B:PX([['חתירה במשקולת',4,'8-10'],['פולי עליון',4,'10-12'],['פטישים',3,'10-12']])},
  {dow:2,t:'push',A:PX([['לחיצת חזה במוט',4,'6-8'],['לחיצת כתפיים במוט',4,'8-10'],['לחיצת חזה בשיפוע עליון',3,'8-10'],['הרחקה לצדדים',3,'12-15'],['פשיטת מרפקים בכבל',2,'10-12'],['לחיצה צרפתית',2,'10-12']]),B:PX([['לחיצת חזה במשקולות',4,'8-10'],['לחיצת ארנולד',3,'8-10'],['פרפר במכונה',3,'12-15']])},
  {dow:4,t:'legs',A:PX([['סקוואט',4,'5-8'],['דדליפט רומני',4,'8-10'],['לחיצת רגליים',3,'10-12'],['כפיפת ברכיים',3,'10-12'],['תאומים',3,'12-15']]),B:PX([['סקוואט בולגרי',3,'8-10'],['היפ תראסט',4,'8-10'],['פשיטת ברכיים',3,'12-15']])},
  {dow:6,t:'upper',A:PX([['לחיצת חזה במשקולות',4,'8-10'],['חתירה בכבל',4,'10-12'],['לחיצת כתפיים במשקולות',3,'8-10'],['מתח בסופינציה',3,'8-10'],['פטישים',2,'10-12'],['פשיטה מעל הראש',2,'10-12']]),B:PX([['לחיצת חזה צרה',3,'8-10'],['חתירת T',4,'8-10'],['חתירה אנכית',3,'10-12']])}]};
const TAB={program:'pg',plan:'pg',library:'lib',profile:'me',stats:'stats'};

/* runs in the page: returns a list of problems */
function measure(o){
  const P=[],vw=innerWidth,vh=innerHeight,R=e=>e.getBoundingClientRect(),vis=e=>{const r=R(e),s=getComputedStyle(e);return r.width>0&&r.height>0&&s.visibility!=='hidden'&&s.display!=='none'};
  if(document.documentElement.scrollWidth>vw+1)P.push(['overflowX',document.documentElement.scrollWidth+' > '+vw]);
  const tabs=document.querySelector('nav.tabs'),tr=tabs&&R(tabs),bottomNav=tabs&&getComputedStyle(tabs).position==='fixed';
  if(tabs)for(const b of tabs.querySelectorAll('button')){if(!vis(b))continue;const r=R(b);
    if(r.width<44||r.height<44)P.push(['tabSmall',b.dataset.t+' '+Math.round(r.width)+'×'+Math.round(r.height)]);
    for(const n of b.childNodes)if(n.nodeType===3&&n.textContent.trim()){const g=document.createRange();g.selectNodeContents(n);const t=g.getBoundingClientRect();
      if(t.left<r.left-1||t.right>r.right+1||b.scrollWidth>b.clientWidth+1)P.push(['tabClip',b.dataset.t+' "'+n.textContent.trim()+'" '+Math.round(t.width)+' in '+Math.round(r.width)])}}
  if(tabs){const L=[];for(const b of tabs.querySelectorAll('button'))if(vis(b))for(const n of b.childNodes)if(n.nodeType===3&&n.textContent.trim()){const g=document.createRange();g.selectNodeContents(n);L.push([g.getBoundingClientRect(),b.dataset.t])}
    L.sort((x,y)=>x[0].left-y[0].left);for(let i=1;i<L.length;i++){const gap=L[i][0].left-L[i-1][0].right;if(Math.abs(L[i][0].top-L[i-1][0].top)<4&&gap<6)P.push(['tabGap',L[i-1][1]+'/'+L[i][1]+' '+gap.toFixed(1)+' px'])}}
  const dock=document.getElementById('dock'),dk=dock&&vis(dock)?dock:null,dr=dk&&R(dk);
  if(dk){if(bottomNav&&dr.bottom>tr.top+1)P.push(['dockOverlap',Math.round(dr.bottom)+' > tab bar top '+Math.round(tr.top)]);
    if(dr.left<-1||dr.right>vw+1||dr.bottom>vh+1)P.push(['dockClip','dock outside the window']);
    for(const b of dk.querySelectorAll('button')){if(b.scrollWidth>b.clientWidth+1)P.push(['dockClip','"'+b.textContent.trim()+'" '+b.scrollWidth+' > '+b.clientWidth]);
      const r=R(b);if(r.height<48)P.push(['dockClip','button height '+Math.round(r.height)])}}
  if(o.home&&vw<760){const s=[...document.querySelectorAll('#view [data-act=pgStart],#view [data-act=startToday],#view [data-act=repeat],#view [data-act=blank],#dock button')]
      .filter(vis).some(e=>{const r=R(e),cover=Math.min(bottomNav?tr.top:vh,dk&&!dk.contains(e)?dr.top:vh);return r.top>=0&&r.bottom<=cover+1});
    if(!s)P.push(['startHidden','no start control fully visible on the first screen'])}
  return P}
function measureEnd(){const P=[],V=document.getElementById('view'),tabs=document.querySelector('nav.tabs'),dock=document.getElementById('dock');
  const fixedTop=[tabs&&getComputedStyle(tabs).position==='fixed'?tabs.getBoundingClientRect().top:innerHeight,
    dock&&dock.getBoundingClientRect().height>0?dock.getBoundingClientRect().top:innerHeight];
  let last=null;for(const e of V.querySelectorAll('*')){const r=e.getBoundingClientRect();if(r.height>0&&r.width>0&&getComputedStyle(e).visibility!=='hidden'&&(!last||r.bottom>last.bottom))last=r}
  const limit=Math.min(...fixedTop);if(last&&last.bottom>limit+1)P.push(['hidden','content ends at '+Math.round(last.bottom)+', fixed bar starts at '+Math.round(limit)]);return P}

(async()=>{
  const srv=await serve(),BASE='http://127.0.0.1:'+srv.address().port,browser=await chromium.launch(),report=[];let bad=0;
  for(const lang of LANGS)for(const theme of THEMES)for(const w of WIDTHS){
    const D=path.join(OUT,`${lang}-${theme}-${w}`);fs.mkdirSync(D,{recursive:true});
    for(const sc of SCREENS){
      const ctx=await browser.newContext({viewport:{width:w,height:w>=760?900:(w<380?740:844)},deviceScaleFactor:w>=760?1:2,colorScheme:theme,reducedMotion:'reduce',locale:lang});
      await ctx.route(u=>/firebase|googleapis|gstatic|youtube|accounts\.google/.test(u.href),r=>r.abort());
      await ctx.clock.setFixedTime(NOW);
      const data={'gym.lang':lang,'gym.theme':theme,'gym.hist':hist(),'gym.profile':{name:'Noa',sex:'f',age:29,h:168,w:62,act:2,goal:'cut',diet:'all'},
        'gym.bw':[{id:'b1',t:NOW-DAY,kg:62.4}],...(sc==='workout'?{'gym.cur':CUR}:{}),...(sc==='plan'?{'gym.program':PROG}:{})};
      await ctx.addInitScript(d=>{if(location.protocol==='about:'||sessionStorage.s)return;sessionStorage.s=1;localStorage.clear();for(const k in d)localStorage.setItem(k,JSON.stringify(d[k]))},data);
      const p=await ctx.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
      await p.goto(BASE+'/index.html');await p.waitForTimeout(900);
      if(TAB[sc]){await p.$eval('#t-'+TAB[sc],x=>x.click());await p.waitForTimeout(500)}
      await p.evaluate(()=>document.fonts.ready);await p.waitForTimeout(200);
      await p.screenshot({path:path.join(D,sc+'.png')});
      const probs=await p.evaluate(measure,{home:sc==='home'});
      await p.evaluate(()=>scrollTo(0,document.documentElement.scrollHeight));await p.waitForTimeout(250);
      probs.push(...await p.evaluate(measureEnd));
      await p.screenshot({path:path.join(D,sc+'-end.png')});
      for(const e of errors)probs.push(['pageError',e]);
      const counted=probs.filter(x=>x[0]!=='startHidden'||STRICT_START);bad+=counted.length;
      report.push({lang,theme,width:w,screen:sc,problems:probs});
      if(probs.length)console.log(`${lang}-${theme}-${w} ${sc}: `+probs.map(x=>x.join(' ')).join(' | '));
      await ctx.close();
    }
  }
  fs.writeFileSync(path.join(OUT,'report.json'),JSON.stringify(report,null,1));
  const n=report.length,withP=report.filter(r=>r.problems.length).length;
  console.log(`\n${n} shots, ${withP} with problems, ${bad} counted problems. Report: ${path.join(OUT,'report.json')}`);
  await browser.close();srv.close();process.exit(bad?1:0)})().catch(e=>{console.error(e);process.exit(2)});
