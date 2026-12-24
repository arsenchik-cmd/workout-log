/* Phase 4B.1: the proposed firestore.rules on the Firestore emulator, with fictional accounts (alice, bob).
   Usage: FS_EMU_JAR=/path/cloud-firestore-emulator.jar node tests/firestore-rules.js */
const {startEmu,token,PROJECT}=require('./fs-emu');
const DOC=`projects/${PROJECT}/databases/(default)/documents`;
const rec=(k,j,extra={})=>({k:{stringValue:k},j:{stringValue:j},x:{booleanValue:false},u:{integerValue:String(Date.now())},...extra});
const W={id:'w1',name:'Push',start:1766000000000,end:1766003000000,ex:[{name:'Bench press',note:'',sets:[{w:'60',r:'8',done:true}]}]};
(async()=>{const E=await startEmu(),API=E.base+'/v1/'+DOC,res=[];
  const call=async(who,method,path,body)=>{const h={'Content-Type':'application/json'};if(who==='admin')h.Authorization='Bearer owner';else if(who)h.Authorization='Bearer '+token(who);
    const r=await fetch(path.startsWith('http')?path:API+path,{method,headers:h,body:body?JSON.stringify(body):undefined});return r.status};
  /* the app's own write: update + server time for "s" */
  const commit=(who,writes)=>call(who,'POST',E.base+'/v1/'+DOC+':commit',{writes});
  const wr=(uid,id,fields,ts=true)=>({update:{name:`${DOC}/users/${uid}/d/${id}`,fields},...(ts?{updateTransforms:[{fieldPath:'s',setToServerValue:'REQUEST_TIME'}]}:{})});
  const ph=(uid,id,th,full)=>({update:{name:`${DOC}/users/${uid}/p/${id}`,fields:{th:{stringValue:th},full:{stringValue:full}}}});
  const query=(who,uid,all)=>call(who,'POST',`/users/${uid}:runQuery`,{structuredQuery:{from:[{collectionId:'d',...(all?{allDescendants:true}:{})}],orderBy:[{field:{fieldPath:'s'}}]}});
  const groupQ=who=>call(who,'POST',':runQuery',{structuredQuery:{from:[{collectionId:'d',allDescendants:true}]}});
  const T=(name,got,want)=>{const ok=got===want;res.push({name,ok,got,want});console.log(`${ok?'PASS':'FAIL'}  ${name}  (got ${got}, want ${want})`)};
  try{
    await E.reset();
    /* own records */
    T('alice writes her workout (app write shape)',await commit('alice',[wr('alice','w~w1',rec('w',JSON.stringify(W)))]),200);
    T('alice writes a settings value',await commit('alice',[wr('alice','kv~gym.settings',rec('kv',JSON.stringify({key:'gym.settings',v:'{}'})))]),200);
    T('alice writes a single-value tombstone (app shape)',await commit('alice',[wr('alice','kv~gym.program',{...rec('kv',JSON.stringify({key:'gym.program',v:''})),x:{booleanValue:true}})]),200);
    T('alice writes a tombstone',await commit('alice',[wr('alice','b~b1',{...rec('b',''),x:{booleanValue:true}})]),200);
    T('alice updates her workout',await commit('alice',[wr('alice','w~w1',rec('w',JSON.stringify({...W,name:'Push 2'})))]),200);
    T('alice reads her workout',await call('alice','GET','/users/alice/d/w~w1'),200);
    T('alice runs the incremental sync query on her data',await query('alice','alice'),200);
    T('alice cannot delete a record (app uses tombstones)',await call('alice','DELETE','/users/alice/d/w~w1'),403);
    /* not signed in */
    T('signed out: read alice\'s workout',await call(null,'GET','/users/alice/d/w~w1'),403);
    T('signed out: query alice\'s data',await query(null,'alice'),403);
    T('signed out: write into alice\'s data',await commit(null,[wr('alice','w~x',rec('w','{}'))]),403);
    /* another account */
    T('bob reads alice\'s workout',await call('bob','GET','/users/alice/d/w~w1'),403);
    T('bob queries alice\'s data',await query('bob','alice'),403);
    T('bob lists alice\'s records',await call('bob','GET','/users/alice/d'),403);
    T('bob overwrites alice\'s workout',await commit('bob',[wr('alice','w~w1',rec('w','{}'))]),403);
    T('bob creates a record in alice\'s data',await commit('bob',[wr('alice','w~new',rec('w','{}'))]),403);
    T('bob deletes alice\'s workout',await call('bob','DELETE','/users/alice/d/w~w1'),403);
    T('bob reads alice\'s photo',await call('bob','GET','/users/alice/p/ph1'),403);
    T('bob queries every user\'s records (collection group)',await groupQ('bob'),403);
    T('signed out: collection group query',await groupQ(null),403);
    T('bob writes his own workout',await commit('bob',[wr('bob','w~w9',rec('w','{}'))]),200);
    T('batch with one write into alice\'s data is rejected whole',await commit('bob',[wr('bob','w~w10',rec('w','{}')),wr('alice','w~w10',rec('w','{}'))]),403);
    T('...and its own part was not written',await call('bob','GET','/users/bob/d/w~w10'),404);
    /* record shape */
    T('extra field rejected',await commit('alice',[wr('alice','w~x1',{...rec('w','{}'),evil:{stringValue:'1'}})]),403);
    T('missing field rejected',await commit('alice',[wr('alice','w~x2',(({u,...o})=>o)(rec('w','{}')))]),403);
    T('unknown kind rejected',await commit('alice',[wr('alice','z~x3',rec('z','{}'))]),403);
    T('document id that does not match its kind rejected',await commit('alice',[wr('alice','r~x4',rec('w','{}'))]),403);
    T('unknown single-value key rejected',await commit('alice',[wr('alice','kv~gym.secret',rec('kv','{}'))]),403);
    T('tombstone with content rejected',await commit('alice',[wr('alice','w~x5',{...rec('w','{}'),x:{booleanValue:true}})]),403);
    T('client-chosen server time rejected',await commit('alice',[wr('alice','w~x6',{...rec('w','{}'),s:{timestampValue:'2030-01-01T00:00:00Z'}},false)]),403);
    T('wrong type for u rejected',await commit('alice',[wr('alice','w~x7',{...rec('w','{}'),u:{stringValue:'1'}})]),403);
    /* photos */
    T('alice uploads a photo',await commit('alice',[ph('alice','ph1','dGg=','ZnVsbA==')]),200);
    T('alice reads her photo',await call('alice','GET','/users/alice/p/ph1'),200);
    T('alice cannot list photos (app reads by id)',await call('alice','GET','/users/alice/p'),403);
    T('oversized thumbnail rejected',await commit('alice',[ph('alice','ph2','x'.repeat(300001),'ZnVsbA==')]),403);
    T('oversized photo not stored',(await commit('alice',[ph('alice','ph5','dGg=','x'.repeat(1048577))]))!==200,true);
    T('photo near the document limit accepted (as today)',await commit('alice',[ph('alice','ph6','dGg=','x'.repeat(1040000))]),200);
    T('photo with an extra field rejected',await commit('alice',[{update:{name:`${DOC}/users/alice/p/ph3`,fields:{th:{stringValue:'a'},full:{stringValue:'b'},x:{stringValue:'c'}}}}]),403);
    T('bob deletes alice\'s photo',await call('bob','DELETE','/users/alice/p/ph1'),403);
    T('bob uploads a photo into alice\'s data',await commit('bob',[ph('alice','ph4','a','b')]),403);
    T('alice deletes her photo',await call('alice','DELETE','/users/alice/p/ph1'),200);
    /* everything else */
    T('alice writes outside her data (top level)',await commit('alice',[{update:{name:`${DOC}/public/x`,fields:{a:{stringValue:'1'}}}}]),403);
    T('alice writes her user document itself',await commit('alice',[{update:{name:`${DOC}/users/alice`,fields:{a:{stringValue:'1'}}}}]),403);
    T('alice writes an unknown sub-collection',await commit('alice',[{update:{name:`${DOC}/users/alice/z/x`,fields:{a:{stringValue:'1'}}}}]),403);
    T('alice reads an unknown path',await call('alice','GET','/config/app'),403);
  }finally{await E.stop()}
  const bad=res.filter(r=>!r.ok);console.log(`\n${res.length-bad.length}/${res.length} rule checks passed`);process.exit(bad.length?1:0)})().catch(e=>{console.error(e);process.exit(1)});
