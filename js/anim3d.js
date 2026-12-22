'use strict';
/* 3D exercise demos with three.js (js/three.min.js, loaded on first use).
   The poses come from js/anim.js: side-view patterns are lifted into 3D (the drawing plane is X forward / Y up,
   left and right limbs are spread along Z); front-view patterns map their drawing plane onto Z / Y, and a few
   patterns get a custom 3D build (lying, bent over, seated twist, side plank). Units are metres. */
const K3=1/92;
let G3=null;

function load3(){
  if(window.THREE)return Promise.resolve();
  if(load3.p)return load3.p;
  return load3.p=new Promise((ok,no)=>{const s=document.createElement('script');s.src='js/three.min.js';s.onload=ok;s.onerror=()=>{load3.p=null;no()};document.head.append(s)});
}

/* Extra 3D facts per pattern: gz hand spread (half), ef elbow flare, dax dumbbell axis, pr plate radius,
   v3 custom build, cam [azimuth°, elevation°], one = a single dumbbell held in both hands. */
const X3={
  bench:{gz:.26,ef:.07},incline:{gz:.26,ef:.07},decline:{gz:.26,ef:.07},mpress:{gz:.24,ef:.06},
  squat:{gz:.3,ef:.06},goblet:{gz:.05,one:'up'},hack:{gz:.2},deadlift:{gz:.22},rdl:{gz:.22},row:{gz:.24},dbrow:{gz:.2},
  dips:{gz:.26},tdips:{gz:.26},pushup:{gz:.26,ef:.06},pullup:{gz:.3,ef:.06},pulldown:{gz:.36,ef:.06},
  pullover:{gz:.05,one:'lat'},backext:{gz:.1},calf:{gz:.22,dax:'fwd'},hipthrust:{gz:.24},legext:{gz:.24},legcurl:{gz:.2},legpress:{gz:.26},
  lunge:{gz:.22,dax:'fwd'},bulgarian:{gz:.22,dax:'fwd'},ohp:{gz:.24,ef:.05},frontraise:{gz:.2},facepull:{gz:.1,ef:.08,cam:[16,10]},
  curl:{gz:.2,pr:.12},cablecurl:{gz:.14,cam:[16,10]},preacher:{gz:.16,pr:.1},pushdown:{gz:.1,cam:[16,10]},ohext:{gz:.05,one:'up'},skull:{gz:.12,pr:.1},
  wrist:{gz:.2},crow:{gz:.08,cam:[18,12]},plank:{gz:.14},sideplank:{v3:'side'},legraise:{gz:.3},ccrunch:{gz:.07,cam:[16,12]},twist:{v3:'twist',one:'lat'},abwheel:{gz:.12},
  crunch:{gz:.1,cam:[18,16]},bicycle:{gz:.1,cam:[22,22]},climber:{gz:.24},
  crossover:{dep:1,cam:[62,10]},mfly:{dep:1,cam:[62,10]},dbfly:{dep:1,v3:'lie',dax:'up',cam:[40,32]},
  shrug:{dax:'fwd',cam:[60,8]},uprow:{cam:[60,8]},lateral:{dax:'fwd',cam:[62,8]},cablelat:{cam:[62,8]},reardelt:{v3:'bend',dax:'fwd',cam:[58,14]},
  dbpress:{cam:[60,8]},arnold:{cam:[60,8]}
};

const V=(x,y,z)=>new THREE.Vector3(x,y,z);
const sideP=(p,z)=>V((p[0]-100)*K3,(151-p[1])*K3,z);
const frontP=(p,d=0)=>V(d,(151-p[1])*K3,(p[0]-100)*K3);
function ik3(S,W,l1,l2,pole){
  const d=W.clone().sub(S);let L=d.length();const m=l1+l2-.002;if(L>m){d.multiplyScalar(m/L);L=m}
  const dn=d.clone().normalize(),pn=pole.clone().sub(dn.clone().multiplyScalar(pole.dot(dn))).normalize();
  const a=Math.acos(Math.max(-1,Math.min(1,(l1*l1+L*L-l2*l2)/(2*l1*L))));
  return[S.clone().add(dn.multiplyScalar(l1*Math.cos(a)).add(pn.multiplyScalar(l1*Math.sin(a)))),S.clone().add(d)];
}
const UA=RIG.ua*K3,FA=RIG.fa*K3;

/* Joint positions of exercise n at phase ph (0..1). */
function pose3(n,ph){
  const d=DEMO[n],pk=d[0],pat=PAT[pk],x=X3[pk]||{},s=mix(pat.A,pat.B,ph),o={x,pk};
  if(x.v3==='twist'){
    const L=((s.hA?.[0]??100)-100)*K3,a=L*2.4,up=V(-.62,.78,0).normalize();
    o.pel=V(0,.16,0);o.neckB=o.pel.clone().add(up.clone().multiplyScalar(.5));o.head=o.neckB.clone().add(up.clone().multiplyScalar(.17));
    const lat=V(0,0,1).applyAxisAngle(up,a),fwd=up.clone().cross(lat);
    o.shR=o.neckB.clone().add(lat.clone().multiplyScalar(.18));o.shL=o.neckB.clone().add(lat.clone().multiplyScalar(-.18));
    const hand=o.neckB.clone().add(fwd.clone().multiplyScalar(.36)).add(up.clone().multiplyScalar(-.2));
    [o.elR,o.wrR]=ik3(o.shR,hand.clone().add(lat.clone().multiplyScalar(.04)),UA,FA,lat.clone().add(V(0,-1,0)));
    [o.elL,o.wrL]=ik3(o.shL,hand.clone().add(lat.clone().multiplyScalar(-.04)),UA,FA,lat.clone().negate().add(V(0,-1,0)));
    for(const[k,z]of[['R',1],['L',-1]]){o['hip'+k]=V(0,.16,.09*z);o['kn'+k]=V(.33,.44,.12*z);o['an'+k]=V(.62,.26,.1*z);o['to'+k]=V(.72,.3,.11*z)}
    return o;
  }
  if(x.v3==='side'){
    const j=sidePose(s),H=sideP(j.H,0),S=sideP(j.S,0),u=S.clone().sub(H).normalize(),perp=V(-u.y,u.x,0);if(perp.y<0)perp.negate();
    const lift=V(0,.1,0),P=(p,k)=>sideP(p,0).add(perp.clone().multiplyScalar(k)).add(lift);
    o.pel=H.clone().add(lift);o.neckB=S.clone().add(lift);o.head=sideP(j.N,0).add(lift);
    o.shR=P(j.S,.18);o.shL=P(j.S,-.18);
    o.elL=V(o.shL.x+.02,Math.max(.05,o.shL.y-UA),0);o.wrL=o.elL.clone().add(V(0,-.01,.24));
    const fwd=u.clone().cross(perp);
    [o.elR,o.wrR]=ik3(o.shR,P(j.H,.12).add(fwd.clone().multiplyScalar(.05)),UA,FA,fwd.clone().negate().add(perp));
    for(const[k,z]of[['R',1],['L',-1]]){o['hip'+k]=P(j.H,.09*z);o['kn'+k]=P(j.K,.09*z);o['an'+k]=P(j.A,.09*z);o['to'+k]=P(j.T,.09*z)}
    return o;
  }
  if(pat.v!=='front'){
    const j=sidePose(s),zs=.18,zh=x.gz??.2,ze=(zs+zh)/2+(x.ef??.025),zl=.095;
    o.two=j.two;o.pel=sideP(j.H,0);o.neckB=sideP(j.S,0);o.head=sideP(j.N,0);
    o.shR=sideP(j.S,zs);o.shL=sideP(j.S,-zs);
    o.elR=sideP(j.E,ze);o.wrR=sideP(j.W,zh);o.elL=sideP(j.E2,-ze);o.wrL=sideP(j.W2,-zh);
    o.hipR=sideP(j.H,zl);o.knR=sideP(j.K,zl+.01);o.anR=sideP(j.A,zl+.01);o.toR=sideP(j.T,zl+.02);
    o.hipL=sideP(j.H,-zl);o.knL=sideP(j.K2,-zl-.01);o.anL=sideP(j.A2,-zl-.01);o.toL=sideP(j.T2,-zl-.02);
    if(pat.an)o.an=pat.an.map(a=>sideP(a,0));
    return o;
  }
  const j=frontPose(s);
  if(x.v3==='bend'){
    o.pel=V(0,.95,0);o.neckB=V(.42,1.22,0);o.head=V(.57,1.25,0);
    o.shR=V(.42,1.2,.18);o.shL=V(.42,1.2,-.18);
    const h=s.h||[2,46];
    for(const[k,z]of[['R',1],['L',-1]]){const S=o['sh'+k],W=S.clone().add(V(.03,-h[1]*K3,h[0]*K3*z));
      [o['el'+k],o['wr'+k]]=ik3(S,W,UA,FA,V(-.4,.3,z));
      o['hip'+k]=V(0,.95,.09*z);o['kn'+k]=V(.1,.52,.1*z);o['an'+k]=V(0,.08,.1*z);o['to'+k]=V(.12,.03,.11*z)}
    return o;
  }
  o.pel=frontP(j.HR).add(frontP(j.HL)).multiplyScalar(.5);o.neckB=frontP([100,j.Sy]);o.head=frontP(j.N);
  o.shR=frontP(j.SR);o.shL=frontP(j.SL);
  for(const[k,z,S2,E2,W2]of[['R',1,j.SR,j.ER,j.WR],['L',-1,j.SL,j.EL,j.WL]]){
    if(x.dep){const S=frontP(S2),W=frontP(W2),dd=W.distanceTo(S),R=(UA+FA)*.94,D=Math.sqrt(Math.max(0,R*R-dd*dd));
      [o['el'+k],o['wr'+k]]=ik3(S,W.add(V(D,0,0)),UA,FA,V(-.35,-.45,z))}
    else{o['el'+k]=frontP(E2);o['wr'+k]=frontP(W2)}
  }
  o.hipR=frontP(j.HR);o.knR=frontP(j.KR,.01);o.anR=frontP(j.AR);o.toR=o.anR.clone().add(V(.11,-.02,.01));
  o.hipL=frontP(j.HL);o.knL=frontP(j.KL,.01);o.anL=frontP(j.AL);o.toL=o.anL.clone().add(V(.11,-.02,-.01));
  if(pat.an)o.an=pat.an.map(a=>frontP(a,-.12));
  if(x.v3==='lie'){const yh=o.pel.y,top=.56;
    for(const k in o)if(o[k]?.isVector3)o[k].set(o[k].y-yh,top+o[k].x,-o[k].z);
    for(const k of['R','L']){o['an'+k].y=Math.max(o['an'+k].y,.5);o['to'+k].set(o['an'+k].x-.04,o['an'+k].y+.1,o['an'+k].z)}
  }
  return o;
}

/* ---------- scene ---------- */
function make3(){
  const T3=THREE;if(T3.ColorManagement)T3.ColorManagement.legacyMode=false;const ren=new T3.WebGLRenderer({antialias:true,alpha:true});
  ren.setPixelRatio(Math.min(2,devicePixelRatio||1));ren.shadowMap.enabled=true;ren.shadowMap.type=T3.PCFSoftShadowMap;
  if('outputEncoding' in ren)ren.outputEncoding=T3.sRGBEncoding;
  const sc=new T3.Scene(),cam=new T3.PerspectiveCamera(30,1,.05,40);
  sc.add(new T3.HemisphereLight(0xffffff,0x77716a,.95));
  const sun=new T3.DirectionalLight(0xffffff,1.25);sun.position.set(2.2,4.5,3.2);sun.castShadow=true;
  Object.assign(sun.shadow.camera,{left:-2.5,right:2.5,top:2.5,bottom:-2.5,near:.5,far:12});sun.shadow.mapSize.set(1024,1024);sun.shadow.bias=-.0005;sc.add(sun);sc.add(sun.target);
  const fill=new T3.DirectionalLight(0xffffff,.35);fill.position.set(-3,2,-2);sc.add(fill);
  const floor=new T3.Mesh(new T3.CircleGeometry(2.6,64),new T3.ShadowMaterial({opacity:.22}));floor.rotation.x=-Math.PI/2;floor.receiveShadow=true;sc.add(floor);
  const ring=new T3.Mesh(new T3.RingGeometry(1.15,1.18,72),new T3.MeshBasicMaterial({color:0x888888,transparent:true,opacity:.25}));ring.rotation.x=-Math.PI/2;ring.position.y=.002;sc.add(ring);
  const M=(c,r=.62,m=0)=>new T3.MeshStandardMaterial({color:c,roughness:r,metalness:m});
  const mat={skin:M(0xc9c2b8,.55),red:M(0xc8102e,.45),pink:M(0xe88a98,.55),eq:M(0x2e3033,.35,.6),plate:M(0x1d1e20,.5,.3),pad:M(0x34363b,.8),frame:M(0x9aa0a8,.35,.7),cable:M(0x111111,.6)};
  const body=new T3.Group();sc.add(body);
  const add=(geo,m=mat.skin)=>{const x=new T3.Mesh(geo,m);x.castShadow=true;x.receiveShadow=true;body.add(x);return x};
  const cyl=(r1,r2)=>{const g=new T3.CylinderGeometry(r2,r1,1,20,1,true);g.translate(0,.5,0);return g};
  const sph=r=>new T3.SphereGeometry(r,24,16);
  const P={};
  const limb=(k,r1,r2)=>{P[k]=add(cyl(r1,r2))};
  for(const s of['R','L']){
    limb('uaF'+s,.052,.042);limb('uaB'+s,.052,.042);limb('fa'+s,.042,.031);limb('thF'+s,.088,.062);limb('thB'+s,.088,.062);limb('shF'+s,.062,.042);limb('shB'+s,.058,.038);limb('ft'+s,.04,.032);
    P['sh'+s]=add(sph(.064));P['el'+s]=add(sph(.044));P['wr'+s]=add(sph(.043));P['kn'+s]=add(sph(.064));P['an'+s]=add(sph(.043));P['hip'+s]=add(sph(.085));P['to'+s]=add(sph(.033));
  }
  limb('neck',.052,.048);
  for(const k of['chF','chB','abF','abB','pelF','pelB','head','nose'])P[k]=add(sph(1));
  const eq=new T3.Group();sc.add(eq);const props=new T3.Group();sc.add(props);
  return G3={T3,ren,sc,cam,sun,mat,P,eq,props,az:35,el:12,box:null,n:'',eqP:{},ro:null};
}

const UP=()=>new THREE.Vector3(0,1,0);
function seg3(m,a,b){const d=b.clone().sub(a),l=d.length()||1e-4;m.position.copy(a);m.quaternion.setFromUnitVectors(UP(),d.divideScalar(l));m.scale.set(1,l,1)}
function ell(m,c,basis,sx,sy,sz){m.position.copy(c);m.quaternion.setFromRotationMatrix(basis);m.scale.set(sx,sy,sz)}

/* Colour each part by the exercise's primary (red) and secondary (pink) muscles. */
function paint3(n){
  const{P,mat}=G3,[p,s]=MUS[n]||[[],[]],c=keys=>keys.some(k=>p.includes(k))?mat.red:keys.some(k=>s.includes(k))?mat.pink:mat.skin;
  const map={chF:['ch'],chB:['ub','lt'],abF:['ab','ob'],abB:['lb','lt'],pelF:[],pelB:['gl'],head:[],nose:[],neck:['ub']};
  for(const k in map)P[k].material=c(map[k]);
  for(const sd of['R','L']){
    const m={['sh'+sd]:['fd','sd'],['uaF'+sd]:['bi'],['uaB'+sd]:['tr'],['fa'+sd]:['fa'],['thF'+sd]:['qd','ad'],['thB'+sd]:['hm'],['shF'+sd]:[],['shB'+sd]:['cf'],['hip'+sd]:['gl']};
    for(const k in m)P[k].material=c(m[k]);
    for(const k of['el','wr','kn','an','ft','to'])P[k+sd].material=mat.skin;
  }
}

/* ---------- equipment ---------- */
function bar3(len,pr,thin){const{T3,mat}=G3,g=new T3.Group(),b=new T3.Mesh(new T3.CylinderGeometry(thin?.012:.016,thin?.012:.016,len,12),mat.eq);b.rotation.x=Math.PI/2;g.add(b);
  if(pr)for(const z of[-1,1]){for(const[o,r,w]of[[.5,pr,.05],[.56,pr*.8,.04]]){const p=new T3.Mesh(new T3.CylinderGeometry(r,r,w,32),mat.plate);p.rotation.x=Math.PI/2;p.position.z=z*(len/2-.25+o-.5);p.castShadow=true;g.add(p)}}
  b.castShadow=true;return g}
function db3(){const{T3,mat}=G3,g=new T3.Group(),h=new T3.Mesh(new T3.CylinderGeometry(.016,.016,.16,10),mat.eq);h.rotation.x=Math.PI/2;g.add(h);
  for(const z of[-1,1]){const p=new T3.Mesh(new T3.CylinderGeometry(.058,.058,.07,6),mat.plate);p.rotation.x=Math.PI/2;p.position.z=z*.105;p.castShadow=true;g.add(p)}return g}
function build3eq(n){
  const{T3,eq,mat}=G3;eq.clear();const d=DEMO[n],pat=PAT[d[0]],x=X3[d[0]]||{},kind=d[1]??pat.eq??'',E={kind,x};
  const add=o=>{eq.add(o);return o};
  if(kind==='bar'||kind==='fbar')E.bar=add(bar3(kind==='fbar'?.9:1.6,kind==='fbar'?0:(x.pr??.2)));
  if(kind==='hipbar')E.bar=add(bar3(1.6,.2));
  if(kind==='db'){E.dbR=add(db3());if(!x.one)E.dbL=add(db3())}
  if(kind==='wheel'){E.wheel=add(new T3.Mesh(new T3.TorusGeometry(.09,.025,12,32),mat.plate));E.axle=add(bar3(.3,0,1))}
  if(kind==='sled'){E.sled=add(new T3.Mesh(new T3.BoxGeometry(.06,.5,.7),mat.pad));E.sled.castShadow=true}
  if(kind==='pad'){E.pad=add(new T3.Mesh(new T3.CylinderGeometry(.05,.05,.36,16),mat.pad));E.pad.castShadow=true}
  if(kind==='cable'||kind==='handle'){
    const single=pat.v!=='front';E.single=single;
    if(single&&kind==='cable')E.grip=add(bar3(1,0,1));
    E.cab=(pat.an||[]).map(()=>{const g=new T3.CylinderGeometry(.005,.005,1,6);g.translate(0,.5,0);return add(new T3.Mesh(g,mat.cable))});
    if(pat.one)E.cab=E.cab.slice(0,1);
  }
  G3.eqP=E;
}
function place3eq(o){
  const E=G3.eqP,wm=o.wrR.clone().add(o.wrL).multiplyScalar(.5),lat=o.wrR.clone().sub(o.wrL);
  const basis=o._b,ax=k=>k==='fwd'?basis.f:k==='up'?basis.u:basis.l;
  const orient=(g,dir)=>{g.quaternion.setFromUnitVectors(V(0,0,1),dir.clone().normalize())};
  if(E.bar){
    if(E.kind==='hipbar'){E.bar.position.copy(o.pel).add(V(0,.17,0));orient(E.bar,V(0,0,1))}
    else{E.bar.position.copy(wm);orient(E.bar,lat.lengthSq()>1e-4?lat:basis.l)}}
  if(E.dbR){const dir=ax(E.x.dax||'lat');
    if(E.x.one){E.dbR.position.copy(wm);orient(E.dbR,E.x.one==='up'?basis.u:dir)}
    else{E.dbR.position.copy(o.wrR);orient(E.dbR,dir);
      if(E.dbL){E.dbL.visible=!o.two;E.dbL.position.copy(o.wrL);orient(E.dbL,dir)}}}
  if(E.wheel){const c=wm.clone();c.y=Math.max(c.y,.115);E.wheel.position.copy(c);orient(E.wheel,V(0,0,1));E.wheel.rotation.z=o.wrR.x*6;E.axle.position.copy(c)}
  if(E.sled){const c=o.anR.clone().add(o.anL).multiplyScalar(.5),dir=c.clone().sub(o.pel).normalize();E.sled.position.copy(c).add(dir.multiplyScalar(.06));E.sled.quaternion.setFromUnitVectors(V(1,0,0),c.clone().sub(o.pel).normalize())}
  if(E.pad){const c=o.anR.clone().add(o.anL).multiplyScalar(.5);E.pad.position.copy(c);E.pad.quaternion.setFromUnitVectors(UP(),V(0,0,1))}
  if(E.cab){const tg=E.single?[wm]:[o.wrR,o.wrL];
    E.cab.forEach((c,i)=>{const a=o.an?.[i];if(a)seg3(c,a,tg[Math.min(i,tg.length-1)])});
    if(E.grip){E.grip.position.copy(wm);const l=lat.length();E.grip.scale.set(1,1,Math.max(.12,l+.08));orient(E.grip,l>1e-3?lat:basis.l)}}
}

/* ---------- props (benches, bars, machines) in drawing coordinates ---------- */
function build3props(pk){
  const{T3,props,mat}=G3;props.clear();const pat=PAT[pk],front=pat.v==='front';
  const box=(x1,y1,x2,y2,th,zd,m=mat.pad,zc=0)=>{const a=front?frontP([x1,y1]):sideP([x1,y1],zc),b=front?frontP([x2,y2]):sideP([x2,y2],zc),d=b.clone().sub(a),l=d.length();
    const g=new T3.Mesh(new T3.BoxGeometry(th*K3,l+th*K3*.2,zd),m);g.position.copy(a.clone().add(b).multiplyScalar(.5));
    g.quaternion.setFromUnitVectors(UP(),d.normalize());if(front){g.rotateY(Math.PI/2)}g.castShadow=g.receiveShadow=true;props.add(g);return g};
  const R=(x,y,w,h,zd,m,zc)=>w>=h?box(x,y+h/2,x+w,y+h/2,h,zd,m,zc):box(x+w/2,y,x+w/2,y+h,w,zd,m,zc);
  const legs=(x,y,w,h)=>{R(x,y,w,h,.04,mat.frame,.12);R(x,y,w,h,.04,mat.frame,-.12)};
  const rod=(x,y,r,len,m=mat.frame,ax='z',zc=0)=>{const g=new T3.Mesh(new T3.CylinderGeometry(r,r,len,16),m);g.position.copy(sideP([x,y],zc));if(ax==='z')g.rotation.x=Math.PI/2;else if(ax==='x')g.rotation.z=Math.PI/2;g.castShadow=true;props.add(g);return g};
  const L=(x1,y1,x2,y2,th,zd,m)=>box(x1,y1,x2,y2,th,zd,m);
  const flat=()=>{R(58,109,82,7,.3);legs(64,116,5,34);legs(129,116,5,34)};
  const seat=()=>{R(62,115,44,6,.36);R(80,121,5,29,.06,mat.frame)};
  const stack=(x,top=-22)=>{R(x-4,top,8,150-top,.2,mat.frame);R(x-8,122,16,28,.26,mat.pad)};
  const P3={
    bench:flat,skull:flat,pullover:flat,
    incline:()=>{L(66,114,114,80,8,.3);R(56,112,40,6,.3);R(70,118,5,32,.06,mat.frame)},
    decline:()=>{L(72,96,134,122,8,.3);R(96,112,5,38,.06,mat.frame);rod(58,114,5*K3,.36,mat.pad)},
    mpress:()=>{seat();L(66,116,58,66,7,.34);R(128,40,6,110,.04,mat.frame,.36);R(128,40,6,110,.04,mat.frame,-.36)},
    pulldown:()=>{seat();R(114,100,18,7,.3);R(97,-22,6,24,.08,mat.frame)},
    wrist:seat,legext:()=>{seat();L(66,116,58,66,7,.34)},
    crow:()=>{R(52,133,40,6,.34);R(124,118,6,32,.4,mat.frame);stack(188,96)},
    dips:()=>{for(const z of[-.27,.27]){rod(117,52,.018,38*K3,mat.frame,'x',z);R(128,52,5,98,.04,mat.frame,z)}},
    tdips:()=>P3.dips(),
    pullup:()=>{rod(100,-12,.016,1.3);for(const z of[-.6,.6]){R(146,-12,5,162,.05,mat.frame,z);box(100,-12,148,-12,5,.04,mat.frame,z)}},
    legraise:()=>P3.pullup(),
    dbrow:()=>{R(98,112,62,7,.3);legs(104,119,5,31);legs(150,119,5,31)},
    hipthrust:()=>{R(126,108,46,7,.4);R(160,115,5,35,.06,mat.frame)},
    backext:()=>{L(90,112,60,142,7,.3,mat.frame);rod(104,104,7*K3,.36,mat.pad);R(48,142,22,5,.3,mat.frame)},
    legpress:()=>{L(30,92,62,126,7,.4);R(58,124,34,6,.4);R(70,130,5,20,.06,mat.frame)},
    legcurl:()=>{R(40,112,104,7,.32);legs(50,119,5,31);legs(132,119,5,31)},
    preacher:()=>{R(62,115,40,6,.34);R(78,121,5,29,.06,mat.frame);L(104,64,124,90,7,.4);R(118,90,5,60,.06,mat.frame)},
    bulgarian:()=>{R(28,117,44,6,.3);legs(34,123,5,27);legs(62,123,5,27)},
    hack:()=>{L(58,140,104,20,8,.42)},
    facepull:()=>stack(181),cablecurl:()=>stack(181),pushdown:()=>stack(181),ccrunch:()=>stack(181),
    crossover:()=>{for(const x of[19,181]){const g=box(x,-22,x,150,10,.2,mat.frame);g.position.x=-.12}},
    cablelat:()=>{const g=box(19,-22,19,150,10,.2,mat.frame);g.position.x=-.12},
    mfly:()=>{const g=new T3.Mesh(new T3.BoxGeometry(.08,70*K3,48*K3),mat.pad);g.position.set(-.17,(151-55)*K3,0);g.castShadow=g.receiveShadow=true;props.add(g)},
    dbfly:()=>{const b=new T3.Mesh(new T3.BoxGeometry(1.25,.08,.3),mat.pad);b.position.set(.05,.41,0);b.castShadow=b.receiveShadow=true;props.add(b);
      for(const x of[-.45,.55]){const l=new T3.Mesh(new T3.BoxGeometry(.05,.37,.26),mat.frame);l.position.set(x,.185,0);l.castShadow=true;props.add(l)}}
  };
  P3[pk]?.();
}

/* ---------- per-frame update ---------- */
function apply3(o){
  const{P}=G3,up=o.neckB.clone().sub(o.pel).normalize(),l0=o.shR.clone().sub(o.shL);
  const lat=l0.sub(up.clone().multiplyScalar(l0.dot(up))).normalize(),fwd=up.clone().cross(lat).normalize();
  const B=new THREE.Matrix4().makeBasis(lat,up,fwd);o._b={l:lat,u:up,f:fwd};
  const at=(f,du,df=0)=>o.pel.clone().add(o.neckB.clone().sub(o.pel).multiplyScalar(f)).add(up.clone().multiplyScalar(du)).add(fwd.clone().multiplyScalar(df));
  ell(P.chF,at(.74,0,.02),B,.19,.17,.12);ell(P.chB,at(.74,0,-.02),B,.19,.17,.12);
  ell(P.abF,at(.4,0,.015),B,.15,.17,.11);ell(P.abB,at(.4,0,-.015),B,.15,.17,.11);
  ell(P.pelF,at(.02,0,.015),B,.17,.12,.12);ell(P.pelB,at(.02,0,-.02),B,.17,.12,.13);
  const hu=o.head.clone().sub(o.neckB).normalize();
  ell(P.head,o.head,B,.098,.118,.108);ell(P.nose,o.head.clone().add(fwd.clone().multiplyScalar(.1)).add(hu.clone().multiplyScalar(-.01)),B,.022,.032,.025);
  seg3(P.neck,o.neckB.clone().add(up.clone().multiplyScalar(-.03)),o.head);
  for(const s of['R','L']){
    const sh=o['sh'+s],el=o['el'+s],wr=o['wr'+s],hp=o['hip'+s],kn=o['kn'+s],an=o['an'+s],to=o['to'+s];
    P['sh'+s].position.copy(sh);P['el'+s].position.copy(el);P['wr'+s].position.copy(wr);P['hip'+s].position.copy(hp);P['kn'+s].position.copy(kn);P['an'+s].position.copy(an);P['to'+s].position.copy(to);
    const off=(a,b,k)=>{const d=b.clone().sub(a).normalize(),f=fwd.clone().sub(d.clone().multiplyScalar(fwd.dot(d)));return f.lengthSq()>1e-6?f.normalize().multiplyScalar(k):V(0,0,0)};
    const ua=off(sh,el,.012),th=off(hp,kn,.014),sn=off(kn,an,.01);
    seg3(P['uaF'+s],sh.clone().add(ua),el.clone().add(ua));seg3(P['uaB'+s],sh.clone().sub(ua),el.clone().sub(ua));
    seg3(P['fa'+s],el,wr);
    seg3(P['thF'+s],hp.clone().add(th),kn.clone().add(th));seg3(P['thB'+s],hp.clone().sub(th),kn.clone().sub(th));
    seg3(P['shF'+s],kn.clone().add(sn),an.clone().add(sn));seg3(P['shB'+s],kn.clone().sub(sn),an.clone().sub(sn));
    seg3(P['ft'+s],an,to);
  }
  place3eq(o);
}

/* Frame the camera on the whole movement. */
function frame3(n){
  const pts=[];for(const ph of[0,.5,1]){const o=pose3(n,ph);for(const k in o)if(o[k]?.isVector3)pts.push(o[k])}
  const b=new THREE.Box3().setFromPoints(pts);b.min.y=Math.min(b.min.y,0);b.expandByScalar(.12);
  const c=b.getCenter(V(0,0,0)),r=b.getSize(V(0,0,0)).length()/2;G3.box={c,r};
  const x=X3[DEMO[n][0]]||{},cm=x.cam||[35,12];G3.az=cm[0];G3.el=cm[1];
}
function cam3(){
  const{cam,box,ren}=G3,w=ren.domElement.clientWidth||320,h=ren.domElement.clientHeight||300,asp=w/h;
  const a=G3.az*Math.PI/180,e=G3.el*Math.PI/180,fov=cam.fov*Math.PI/360,dist=box.r/Math.sin(Math.min(fov,Math.atan(Math.tan(fov)*asp)))*1.02;
  cam.aspect=asp;cam.updateProjectionMatrix();
  cam.position.set(box.c.x+dist*Math.cos(e)*Math.sin(a),box.c.y+dist*Math.sin(e),box.c.z+dist*Math.cos(e)*Math.cos(a));cam.lookAt(box.c);
}
function size3(){const{ren}=G3,el=ren.domElement.parentElement;if(!el)return;const w=el.clientWidth,h=Math.round(w*.82);ren.setSize(w,h,false);ren.domElement.style.width=w+'px';ren.domElement.style.height=h+'px';cam3()}

/* Mount into a container; returns false if WebGL is not available. */
function mount3(box,n){
  try{if(!G3)make3()}catch{return false}
  const{ren}=G3;box.innerHTML='';box.append(ren.domElement);
  G3.n=n;paint3(n);build3eq(n);build3props(DEMO[n][0]);frame3(n);
  G3.ro?.disconnect();G3.ro=new ResizeObserver(size3);G3.ro.observe(box);size3();
  let drag=null;const c=ren.domElement;c.style.touchAction='none';
  c.onpointerdown=e=>{drag={x:e.clientX,y:e.clientY,az:G3.az,el:G3.el};c.setPointerCapture(e.pointerId)};
  c.onpointermove=e=>{if(!drag)return;G3.az=drag.az-(e.clientX-drag.x)*.45;G3.el=Math.max(-5,Math.min(70,drag.el+(e.clientY-drag.y)*.3));cam3();draw3(G3.lastP??.5)};
  c.onpointerup=c.onpointercancel=()=>{drag=null};
  return true;
}
function draw3(p){if(!G3||!G3.ren.domElement.isConnected)return false;G3.lastP=p;apply3(pose3(G3.n,p));G3.ren.render(G3.sc,G3.cam);return true}
