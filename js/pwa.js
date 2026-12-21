'use strict';
/* PWA glue: registers offline support and shows a one-time install hint. */
{
if('serviceWorker' in navigator)addEventListener('load',()=>navigator.serviceWorker.register('sw.js').catch(()=>{}));
const he=()=>document.documentElement.lang!=='en';
const standalone=matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
const dismissed=()=>{try{return localStorage.getItem('gym.installHint')==='no'}catch{return false}};
const bar=document.getElementById('install'),msg=document.getElementById('installm'),go=document.getElementById('installgo'),x=document.getElementById('installx');
let deferred=null;
const show=(text,canInstall)=>{if(standalone||dismissed())return;msg.textContent=text;go.hidden=!canInstall;go.textContent=he()?'התקן':'Install';x.setAttribute('aria-label',he()?'סגור':'Close');bar.hidden=false};
addEventListener('beforeinstallprompt',e=>{e.preventDefault();deferred=e;show(he()?'אפשר להתקין את יומן האימונים כאפליקציה בטלפון.':'You can install the workout log as an app on this phone.',true)});
const ios=/iphone|ipad|ipod/i.test(navigator.userAgent)&&!/crios|fxios/i.test(navigator.userAgent);
if(ios)setTimeout(()=>show(he()?'להתקנה: לחץ על כפתור השיתוף ב-Safari ובחר "הוסף למסך הבית".':'To install: tap Share in Safari, then "Add to Home Screen".',false),1500);
go.addEventListener('click',async()=>{if(!deferred)return;deferred.prompt();try{await deferred.userChoice}catch{}deferred=null;bar.hidden=true});
x.addEventListener('click',()=>{bar.hidden=true;try{localStorage.setItem('gym.installHint','no')}catch{}});
addEventListener('appinstalled',()=>{bar.hidden=true});
}
