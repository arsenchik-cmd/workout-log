'use strict';
/* B2 release check: fails when application files differ from the base (production) but sw.js VERSION was not raised,
   or when a file listed in the offline cache (SHELL) is missing.
   Usage:  node tests/check-sw-version.js [base-ref]     (default: origin/main, falls back to checkpoint/v73-baseline)
   Compares the working tree (committed or not) with base-ref. Exit code 0 = OK, 1 = problem. */
const {execFileSync}=require('child_process'),fs=require('fs'),path=require('path');
const ROOT=path.resolve(__dirname,'..');
const git=(...a)=>execFileSync('git',a,{cwd:ROOT,encoding:'utf8',stdio:['ignore','pipe','ignore']});
/* files that never reach the installed app: changing them needs no new version */
const NOT_APP=f=>/^(docs|tests|\.github)\//.test(f)||/\.md$/i.test(f)||/^(LICENSE|\.gitignore)/.test(f);
const verOf=src=>{const m=String(src).match(/const VERSION='gym-v(\d+)'/);return m?+m[1]:null};

function check(base){
  if(!base){for(const b of['origin/main','checkpoint/v73-baseline','main']){try{git('rev-parse','--verify','-q',b);base=b;break}catch{}}}
  const problems=[],sw=fs.readFileSync(path.join(ROOT,'sw.js'),'utf8'),now=verOf(sw);
  if(now==null)problems.push("sw.js has no VERSION of the form 'gym-vN'");
  const shell=JSON.parse((sw.match(/const SHELL=(\[[^\]]*\])/)||[,'[]'])[1].replace(/'/g,'"'));
  for(const f of shell)if(f!=='./'&&!fs.existsSync(path.join(ROOT,f)))problems.push('offline list (SHELL) names a missing file: '+f);
  const tracked=git('diff','--name-only',base).split('\n').filter(Boolean);
  const untracked=git('ls-files','--others','--exclude-standard').split('\n').filter(Boolean);
  const app=[...tracked,...untracked].filter(f=>!NOT_APP(f));
  const was=verOf(git('show',base+':sw.js'));
  if(app.length&&now!=null&&was!=null&&now<=was)problems.push(`application files changed since ${base} (${app.slice(0,6).join(', ')}${app.length>6?', …':''}) but VERSION is still gym-v${now} (base gym-v${was}); raise it`);
  if(!app.length&&now!==was)problems.push(`VERSION changed (gym-v${was} → gym-v${now}) with no application change`);
  return{base,was,now,app,problems}}

if(require.main===module){const r=check(process.argv[2]);
  console.log(`base ${r.base}: gym-v${r.was} → working tree: gym-v${r.now}; ${r.app.length} application file(s) changed`);
  r.problems.forEach(p=>console.log('FAIL: '+p));if(!r.problems.length)console.log('OK');process.exit(r.problems.length?1:0)}
module.exports={check};
