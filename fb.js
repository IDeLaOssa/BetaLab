/* BetaLab web: inicio de sesión con Google y datos de cada usuario en Firestore (users/{uid}/...).
   Expone window.BL_DB(): una promesa que da un objeto con la misma forma que la base de datos de Claude
   (doc(ruta), collection(nombre)), pero dentro de la carpeta de ese usuario. */
(function(){
const CFG=window.FB_CONFIG||{};
const READY=!!(CFG.apiKey&&!/PON_AQUI/.test(CFG.apiKey)&&window.firebase);
const LSK=k=>'bl3.'+k;
const css=`#blLogin{position:fixed;inset:0;z-index:9999;background:#1a1918;color:#f4efe9;display:flex;align-items:center;justify-content:center;padding:24px;font:16px/1.5 Inter,system-ui,sans-serif}
#blLogin[hidden]{display:none}
#blLogin .bx{max-width:380px;width:100%;text-align:center}
#blLogin h2{font:800 40px/1.05 'Barlow Condensed',sans-serif;margin:0 0 10px;text-transform:uppercase;background:linear-gradient(90deg,#ff3d3d,#ffb23f);-webkit-background-clip:text;background-clip:text;color:transparent}
#blLogin p{color:#b8b0a8;margin:0 0 22px}
#blLogin button{min-height:52px;width:100%;border:0;border-radius:999px;font:700 17px Inter,system-ui,sans-serif;cursor:pointer;background:linear-gradient(90deg,#ffb23f,#ff3d3d);color:#151414}
#blLogin button.gh{background:#272524;color:#f4efe9;margin-top:10px}
#blLogin .msg{color:#ff7a2a;margin-top:14px;min-height:1.5em}`;
function el(h){const d=document.createElement('div');d.innerHTML=h;return d.firstElementChild}
let resolveDb;const dbP=new Promise(r=>resolveDb=r);
window.BL_DB=()=>dbP;
if(!READY){resolveDb(null);return}
document.head.appendChild(Object.assign(document.createElement('style'),{textContent:css}));
const box=el(`<div id="blLogin" hidden role="dialog" aria-modal="true" aria-label="Entrar"><div class="bx"><h2>BetaLab</h2><p>Entra con tu cuenta de Google. Cada persona ve su propio plan y sus propios registros.</p><button type="button" id="blIn">Entrar con Google</button><button type="button" class="gh" id="blOut" hidden>Cambiar de cuenta</button><div class="msg" id="blMsg" aria-live="polite"></div></div></div>`);
document.body.appendChild(box);
firebase.initializeApp(CFG);
const fs=firebase.firestore();
try{fs.settings({ignoreUndefinedProperties:true})}catch(e){}
fs.enablePersistence({synchronizeTabs:true}).catch(()=>{});
const auth=firebase.auth();
const prov=new firebase.auth.GoogleAuthProvider();prov.setCustomParameters({prompt:'select_account'});
const $=s=>document.querySelector(s);
$('#blIn').onclick=async()=>{$('#blMsg').textContent='';try{await auth.signInWithPopup(prov)}catch(x){
  const c=x&&x.code;
  if(c==='auth/popup-blocked'||c==='auth/operation-not-supported-in-this-environment')auth.signInWithRedirect(prov);
  else if(c!=='auth/popup-closed-by-user'&&c!=='auth/cancelled-popup-request')$('#blMsg').textContent='No se ha podido entrar ('+(c||'error')+'). Prueba otra vez.'}};
$('#blOut').onclick=()=>auth.signOut();
auth.getRedirectResult().catch(()=>{});
let started=false;
auth.onAuthStateChanged(async u=>{
  if(!u){if(started){location.reload();return}box.hidden=false;$('#blIn').hidden=false;$('#blOut').hidden=true;return}
  /* otra cuenta en este dispositivo: se borran los datos locales de la anterior */
  let prev=null;try{prev=localStorage.getItem(LSK('uid'))}catch(e){}
  if(prev&&prev!==JSON.stringify(u.uid)){try{Object.keys(localStorage).filter(k=>k.startsWith('bl3.')&&k!=='bl3.lang').forEach(k=>localStorage.removeItem(k));localStorage.setItem(LSK('uid'),JSON.stringify(u.uid))}catch(e){}location.reload();return}
  try{localStorage.setItem(LSK('uid'),JSON.stringify(u.uid))}catch(e){}
  const base='users/'+u.uid+'/';
  try{await fs.doc(base+'ajustes/perfil').get()}catch(e){
    if(e&&e.code==='permission-denied'){box.hidden=false;$('#blIn').hidden=true;$('#blOut').hidden=false;$('#blMsg').textContent='La cuenta '+(u.email||'')+' no está en la lista de BetaLab. Pide a quien gestiona la app que la añada.';return}}
  box.hidden=true;started=true;
  window.BL_USER=u;
  resolveDb({doc:p=>fs.doc(base+p),collection:c=>fs.collection(base+c)});
  addAccountCard(u,base);
});
const COLLS=['sesiones','ascensos_kilter','vias_roca','tests'],DOCS=['ajustes/perfil','kilter/lista','plan/actual'];
function save(name,text){const b=new Blob([text],{type:'application/json'});const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download=name;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},1500)}
function addAccountCard(u,base){
  const host=document.querySelector('#v-ajustes');if(!host||document.querySelector('#blAcc'))return;
  const c=el(`<div class="card" id="blAcc"><h3>Cuenta y copia de seguridad</h3><p class="small mute">Has entrado como <b data-notr></b>.</p>
   <div class="row"><button class="btn ghost" type="button" id="blExp">Descargar copia (JSON)</button><button class="btn ghost" type="button" id="blImpB">Importar copia</button><button class="btn ghost" type="button" id="blSignOut">Cerrar sesión</button></div>
   <p class="small" id="blAccMsg" aria-live="polite"></p></div>`);
  const inp=el(`<input type="file" id="blImp" accept="application/json,.json" hidden>`);document.body.appendChild(inp);
  c.querySelector('b').textContent=u.email||'';
  const h1=host.querySelector('h1');h1.after(c);
  const msg=t=>{c.querySelector('#blAccMsg').textContent=t};
  c.querySelector('#blSignOut').onclick=()=>auth.signOut();
  c.querySelector('#blExp').onclick=async()=>{msg('Preparando la copia…');try{const docs={};
    for(const p of DOCS){const s=await fs.doc(base+p).get();if(s.exists)docs[p]=s.data()}
    for(const k of COLLS){const q=await fs.collection(base+k).get();q.docs.forEach(d=>{docs[k+'/'+d.id]=d.data()})}
    save('copia-betalab-'+new Date().toISOString().slice(0,10)+'.json',JSON.stringify({app:'betalab',version:1,exported:new Date().toISOString(),docs},null,1));msg('Copia descargada.')}catch(e){msg('No se pudo hacer la copia: '+(e&&e.message||e))}};
  c.querySelector('#blImpB').onclick=()=>inp.click();
  inp.onchange=async ev=>{const f=ev.target.files[0];if(!f)return;msg('Importando…');
    try{const j=JSON.parse(await f.text());if(!j||j.app!=='betalab'||!j.docs)throw new Error('no es una copia de BetaLab');
      const ents=Object.entries(j.docs).filter(([p])=>/^[\w-]+\/[\w.-]+$/.test(p));let n=0;
      for(let i=0;i<ents.length;i+=400){const b=fs.batch();ents.slice(i,i+400).forEach(([p,d])=>{b.set(fs.doc(base+p),d);n++});await b.commit()}
      try{Object.keys(localStorage).filter(k=>k.startsWith('bl3.')&&!['bl3.lang','bl3.uid'].includes(k)).forEach(k=>localStorage.removeItem(k))}catch(e){}
      msg(n+' documentos importados. Recargando…');setTimeout(()=>location.reload(),900)}
    catch(e){msg('No se pudo importar: '+(e&&e.message||e))}finally{ev.target.value=''}};
}
if('serviceWorker' in navigator)window.addEventListener('load',()=>navigator.serviceWorker.register('sw.js').catch(()=>{}));
})();
