'use strict';
/* HYPERIONX base-component check (Phase 3B step 2).
   Opens tests/components.html in he/en/ru × dark/light at 360, 390 and 1280 px and measures every element marked data-c:
     clip       text does not fit its box (scrollWidth > clientWidth)
     small      a control (button, input) is smaller than 44 × 44 px
     contrast   text contrast below 4.5:1 (3:1 for text ≥ 24 px, or ≥ 18.66 px bold), computed from the actual colours
                against the nearest opaque background; disabled controls are exempt (WCAG 1.4.3)
     overflowX  the page is wider than the window
   Usage: node tests/components.js <out-dir>   Writes screenshots and report.json; exits 1 on any problem. */
const http=require('http'),fs=require('fs'),path=require('path');
const {chromium}=require('playwright');
const ROOT=path.resolve(__dirname,'..'),OUT=path.resolve(process.argv[2]||'components-out');
const TYPES={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.woff2':'font/woff2'};
function serve(){return new Promise(ok=>{const s=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);const f=path.join(ROOT,p);
  if(!f.startsWith(ROOT)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.writeHead(404);r.end();return}
  r.writeHead(200,{'Content-Type':TYPES[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(r)}).listen(0,'127.0.0.1',()=>ok(s))})}
function measure(){
  const P=[],parse=c=>{const m=c.match(/rgba?\(([^)]+)\)/);if(!m)return null;const v=m[1].split(/[ ,/]+/).filter(Boolean).map(Number);return{r:v[0],g:v[1],b:v[2],a:v.length>3?v[3]:1}};
  const lum=c=>{const f=x=>{x/=255;return x<=.03928?x/12.92:((x+.055)/1.055)**2.4};return .2126*f(c.r)+.7152*f(c.g)+.0722*f(c.b)};
  const over=(top,bot)=>({r:top.r*top.a+bot.r*(1-top.a),g:top.g*top.a+bot.g*(1-top.a),b:top.b*top.a+bot.b*(1-top.a),a:1});
  const bgOf=e=>{const layers=[];for(let n=e;n;n=n.parentElement){const c=parse(getComputedStyle(n).backgroundColor);if(c&&c.a>0){layers.push(c);if(c.a>=1)break}}
    let b=layers.length&&layers.at(-1).a>=1?layers.pop():{r:255,g:255,b:255,a:1};for(const l of layers.reverse())b=over(l,b);return b};
  const ratio=(a,b)=>{const x=lum(a),y=lum(b);return(Math.max(x,y)+.05)/(Math.min(x,y)+.05)};
  if(document.documentElement.scrollWidth>innerWidth+1)P.push(['overflowX',document.documentElement.scrollWidth+' > '+innerWidth]);
  for(const e of document.querySelectorAll('[data-c]')){const r=e.getBoundingClientRect(),name=(e.className||e.tagName)+' "'+(e.value||e.textContent).trim().slice(0,30)+'"';
    if(e.scrollWidth>e.clientWidth+1)P.push(['clip',name+' '+e.scrollWidth+' > '+e.clientWidth]);
    if(/^(BUTTON|INPUT)$/.test(e.tagName)&&(r.width<44||r.height<44))P.push(['small',name+' '+Math.round(r.width)+'×'+Math.round(r.height)]);
    if(e.disabled)continue;
    const texts=[e,...e.querySelectorAll('*')].filter(n=>[...n.childNodes].some(c=>c.nodeType===3&&c.textContent.trim())||n.tagName==='INPUT');
    for(const n of texts){const cs=getComputedStyle(n),fg=parse(cs.color),bg=bgOf(n);if(!fg)continue;const k=ratio(over(fg,bg),bg),px=parseFloat(cs.fontSize),bold=+cs.fontWeight>=700;
      const need=px>=24||(bold&&px>=18.66)?3:4.5;if(k<need)P.push(['contrast',name+' '+k.toFixed(2)+' < '+need+' ('+cs.color+' on rgb('+[bg.r,bg.g,bg.b].map(Math.round)+'))'])}}
  return P}
(async()=>{const srv=await serve(),base='http://127.0.0.1:'+srv.address().port,b=await chromium.launch(),report=[];let bad=0;
  for(const lang of ['he','en','ru'])for(const theme of ['dark','light'])for(const w of [360,390,1280]){
    const ctx=await b.newContext({viewport:{width:w,height:900},deviceScaleFactor:w>=760?1:2,colorScheme:theme,reducedMotion:'reduce'});
    await ctx.route(u=>/googleapis|gstatic/.test(u.href),r=>r.abort());
    const p=await ctx.newPage(),errs=[];p.on('pageerror',e=>errs.push(e.message));
    await p.goto(`${base}/tests/components.html?lang=${lang}&theme=${theme}`);await p.evaluate(()=>document.fonts.ready);await p.waitForTimeout(200);
    const probs=await p.evaluate(measure);for(const e of errs)probs.push(['pageError',e]);
    fs.mkdirSync(OUT,{recursive:true});await p.screenshot({path:path.join(OUT,`${lang}-${theme}-${w}.png`),fullPage:true});
    bad+=probs.length;report.push({lang,theme,width:w,problems:probs});if(probs.length)console.log(`${lang}-${theme}-${w}: `+probs.map(x=>x.join(' ')).join(' | '));await ctx.close()}
  fs.writeFileSync(path.join(OUT,'report.json'),JSON.stringify(report,null,1));console.log(`\n${report.length} pages, ${bad} problems.`);await b.close();srv.close();process.exit(bad?1:0)})()
  .catch(e=>{console.error(e);process.exit(2)});
