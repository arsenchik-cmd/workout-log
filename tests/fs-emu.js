/* Starts the official Cloud Firestore emulator (Java) with the repository's firestore.rules, for tests only.
   The emulator jar is not in the repository: set FS_EMU_JAR to its path (see tests/README.md).
   Project id "demo-hyperionx": a demo- project can never reach a real Firebase project. Fictional accounts only. */
const {spawn}=require('child_process'),fs=require('fs'),path=require('path'),net=require('net');
const PROJECT='demo-hyperionx';
const freePort=()=>new Promise(r=>{const s=net.createServer();s.listen(0,'127.0.0.1',()=>{const p=s.address().port;s.close(()=>r(p))})});
async function startEmu(rules=process.env.FS_RULES||path.join(__dirname,'..','firestore.rules')){
  const jar=process.env.FS_EMU_JAR;if(!jar||!fs.existsSync(jar))throw new Error('FS_EMU_JAR is not set to the Cloud Firestore emulator jar (see tests/README.md)');
  const port=await freePort(),p=spawn('java',['-jar',jar,'--host=127.0.0.1','--port='+port,'--project_id='+PROJECT,'--rules='+rules],{stdio:['ignore','pipe','pipe']});
  let log='';p.stdout.on('data',d=>log+=d);p.stderr.on('data',d=>log+=d);
  const base=`http://127.0.0.1:${port}`;
  for(let i=0;i<120;i++){try{const r=await fetch(base+'/');if(r.ok||r.status<500)break}catch{}await new Promise(r=>setTimeout(r,500));if(p.exitCode!=null)throw new Error('emulator exited: '+log.slice(-400))}
  const stop=()=>new Promise(r=>{if(p.exitCode!=null)return r();p.once('exit',r);p.kill('SIGTERM');setTimeout(()=>{try{p.kill('SIGKILL')}catch{}},4000)});
  /* wipe all data between tests (emulator-only endpoint) */
  const reset=()=>fetch(`${base}/emulator/v1/projects/${PROJECT}/databases/(default)/documents`,{method:'DELETE'});
  return{base,port,stop,reset,log:()=>log}}
/* an unsigned ID token, as accepted by the emulator only (the same form as Firebase's own test tools) */
const b64=o=>Buffer.from(JSON.stringify(o)).toString('base64url');
function token(uid,extra={}){const now=Math.floor(Date.now()/1000);
  return b64({alg:'none',kid:'fakekid',typ:'JWT'})+'.'+b64({iss:'https://securetoken.google.com/'+PROJECT,aud:PROJECT,iat:now,exp:now+3600,auth_time:now,sub:uid,user_id:uid,
    email:uid+'@example.test',email_verified:true,firebase:{sign_in_provider:'password',identities:{email:[uid+'@example.test']}},...extra})+'.'}
module.exports={startEmu,token,PROJECT};
