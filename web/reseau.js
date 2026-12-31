/* ---------- Commandes ----------
   Toute modification passe par ici, qu'elle vienne de la tablette ou d'un autre appareil.
   Les invités n'ont droit qu'à INVITE. Le reste demande un jeton, obtenu avec le code admin. */
const SUG=id=>st.sugs.find(s=>s.id===id),LISTE=id=>st.playlists.find(p=>p.id===id);
const connus=new Map,refDe=t=>t.uri||(t.dz?'dz:'+t.dz:'k:'+key(t));
/* Un appareil distant désigne un morceau par sa référence : la tablette garde sa propre copie, rien n'est cru sur parole. */
function T(x){if(x&&typeof x==='object'&&!x.ref)return x;const r=String(x?.ref||x),m=t=>t&&(refDe(t)===r||t.uri===r||'dz:'+t.dz===r||'k:'+key(t)===r)?t:null;let t=connus.get(r);if(t)return t;
 for(const l of[st.file,st.rdv,st.sugs,st.recent])for(const i of l)if(t=m(i.t))return t;if(t=m(st.cur?.t)||m(st.lock?.t))return t;for(const p of st.playlists)for(const u of p.tracks)if(m(u))return u;throw Error('Morceau introuvable. Refais la recherche.')}
const retient=l=>{for(const t of l){connus.set(refDe(t),t);if(connus.size>3000)connus.delete(connus.keys().next().value)}return l};
const quand=t=>{const i=preview(40).find(i=>key(i.t)===key(t));return i?i.at:0};
const texte=(x,n)=>String(x??'').replace(/[\u0000-\u001f]/g,' ').trim().slice(0,n);
const sauteInterdit=async()=>{if(running&&st.cur&&banned(st.cur.t))await advance()};
const libereVerrou=()=>{if(st.lock&&!st.lock.queued){const l=st.lock;st.lock=null;st.file.unshift({id:uid(),t:l.t,who:l.who||'',src:l.src,sug:l.sug})}};
const trie=(l,k,avant,cle,apres)=>{const i=l.findIndex(x=>cle(x)===k);if(i<0)throw Error('La liste vient de changer. Réessaie.');const[x]=l.splice(i,1);let j=avant!=null?l.findIndex(y=>cle(y)===avant):apres!=null?l.findIndex(y=>cle(y)===apres)+1:l.length;if(j<0)j=l.length;l.splice(j,0,x)};
function heure(hm_){const m=/^(\d{1,2}):(\d{2})$/.exec(hm_);if(!m||m[1]>23||m[2]>59)throw Error('Indique une heure.');const d=new Date;d.setHours(+m[1],+m[2],0,0);if(d<=Date.now())d.setDate(d.getDate()+1);return+d}
let importe='';
const INVITE={
 etat(){},
 async cherche(q){return retient(await search(texte(q,80))).slice(0,25)},
 async suggere(x,who,qui){const t=T(x);if(reel())try{await resolve(t)}catch(e){throw Error(e.nomatch?'Ce morceau n’est pas disponible sur nos comptes. Choisis-en un autre.':e.message)}const m=suggest(t,texte(who,20),qui);return{ok:/^C’est ajouté|^Suggestion envoyée|^\+1/.test(m),m,at:quand(t),attente:st.opt.moderate}},
 voteSug(id,qui){const s=SUG(id);if(!s||!st.opt.votes)throw Error('Cette chanson n’est plus dans la liste.');const m=vote(s,qui);return{ok:m[0]==='+',m,at:quand(s.t)}},
 votePl(x,qui){if(!st.opt.votes)throw Error('Les votes sont coupés.');const t=T(x),m=votePl(t,qui);return{ok:m[0]==='+',m,at:quand(t)}}};
const CMD={...INVITE,
 async lecture(q){if(q==='start'||(q==='toggle'&&!running))await start();else if(q==='toggle')await toggle();else if(q==='skip')await advance();if(err)throw Object.assign(Error(err),{code:errC})},
 async volume(p){p=Math.max(0,Math.min(100,Math.round(+p)||0));if(st.device==='sdk')NATIF?.regleVolume?.(p);else{extVol=p;await api('PUT','/me/player/volume'+await dev()+'&volume_percent='+p)}},
 async regle(type,mode,x,artiste){if(!['artist','track'].includes(type)||!['ban','prio'].includes(mode))return;addRule(type,mode,x?T(x):null,artiste?texte(artiste,80):undefined);await sauteInterdit()},
 regleDel(id){st.rules=st.rules.filter(r=>r.id!==id)},
 sugAct(id,a){const s=SUG(id);if(!s)throw Error('Cette suggestion n’est plus là.');if(a==='okay')s.ok=true;else if(a==='prio')s.prio=!s.prio;else if(a==='del')st.sugs=st.sugs.filter(x=>x!==s)},
 async ensuite(x){const t=T(x),k=key(t),s=st.sugs.find(s=>key(s.t)===k);if(reel())await resolve(t).catch(e=>{throw Error(e.nomatch?'Ce morceau n’est pas disponible sur vos comptes.':e.message)});if(banned(t))throw Error('Ce morceau est interdit.');
  if(!st.file.length)st.avant=null;st.sugs=st.sugs.filter(y=>y!==s);st.file=st.file.filter(f=>key(f.t)!==k);libereVerrou();st.file.unshift({id:uid(),t,who:s?.who||'',src:s?'Suggestion':'Ajouté par l’admin',sug:s?1:undefined,main:1});return quand(t)},
 async finFile(x){const t=T(x);if(reel())await resolve(t).catch(e=>{throw Error(e.nomatch?'Ce morceau n’est pas disponible sur vos comptes.':e.message)});if(banned(t))throw Error('Ce morceau est interdit.');const s=st.sugs.find(s=>key(s.t)===key(t));if(!s)st.sugs.push({id:uid(),t,who:'',votes:1,at:Date.now(),ok:true});else s.ok=true;return quand(t)},
 async maintenant(x){const t=T(x),k=key(t);if(banned(t))throw Error('Ce morceau est interdit.');for(let i=0;busy&&i<30;i++)await dors(200);st.file=st.file.filter(f=>key(f.t)!==k);st.sugs=st.sugs.filter(s=>key(s.t)!==k);if(!running){running=true;wake()}if(st.lock&&!st.lock.queued)libereVerrou();await advance({t,who:'',src:'Ajouté par l’admin'});if(err)throw Error(err)},
 async planifie(x,h,pile,id){const at=heure(h),t=T(x);if(reel())await resolve(t).catch(e=>{throw Error(e.nomatch?'Ce morceau n’est pas disponible sur vos comptes.':e.message)});if(banned(t))throw Error('Ce morceau est interdit.');st.rdv=st.rdv.filter(r=>r.id!==id&&!(r.at===at&&pile&&r.exact));st.file=st.file.filter(f=>key(f.t)!==key(t));st.rdv.push({id:uid(),t,at,exact:!!pile});st.rdv.sort((a,b)=>a.at-b.at);return at},
 planDel(id){st.rdv=st.rdv.filter(r=>r.id!==id)},
 deplace(k,avant,apres){const l=libres(),i=l.findIndex(x=>key(x.t)===k),j=l.findIndex(x=>key(x.t)===(avant??apres));if(i<0||j<0)throw Error('La file vient de changer. Réessaie.');fige(Math.min(Math.max(i,j)+1,l.length));trie(st.file,k,avant,f=>key(f.t),apres)},
 retire(k){const r=st.rdv.find(r=>key(r.t)===k);if(r){st.rdv=st.rdv.filter(x=>x!==r);return}const i=libres().findIndex(x=>key(x.t)===k);if(i<0)throw Error('La file vient de changer. Réessaie.');fige(i+1);st.file=st.file.filter(f=>key(f.t)!==k)},
 autoOrdre(){for(const f of st.file)if(f.sug&&!f.main)st.sugs.push({id:uid(),t:f.t,who:f.who,votes:f.v||1,at:Date.now(),ok:true});st.file=st.file.filter(f=>f.main);if(st.avant)Object.assign(st,{pos:st.avant.pos,turn:st.avant.turn,since:st.avant.since});st.avant=null},
 prog(d){st.def=propreProg(d)},
 over(d){st.over=d?{name:'',...propreProg(d),until:Date.now()+Math.min(1440,Math.max(5,+d.duree||60))*6e4}:null;if(st.lock&&!st.lock.queued)libereVerrou()},
 slot(d){const h=x=>/^\d\d:\d\d$/.test(x);if(!h(d.a)||!h(d.b))throw Error('Indique les deux heures.');const s={id:d.id||uid(),name:texte(d.name,30)||'Créneau',days:[...new Set(d.days)].filter(i=>i>=0&&i<7).sort(),a:d.a,b:d.b,...propreProg(d)},i=st.slots.findIndex(x=>x.id===d.id);i<0?st.slots.push(s):st.slots[i]=s},
 slotDel(id){st.slots=st.slots.filter(s=>s.id!==id)},
 secours(id){if(LISTE(id))st.fallback=id},
 opt(k,v){if(['moderate','votes','noExplicit','fondu','deezer','qr'].includes(k))st.opt[k]=!!v;else if(k==='maxMin'||k==='gap')st.opt[k]=Math.max(0,Math.min(600,+v||0));memo.clear();if(k==='moderate'&&!v)st.sugs.forEach(s=>s.ok=true)},
 async chercherPl(v){v=texte(v,600);const l=await lisLien(v);if(l?.type==='playlist'){return{lance:CMD.plAjoute(l)}}return{l:l?await profilDz(l.id):await cherchePl(v)}},
 async mesPl(){return{l:(await api('GET','/me/playlists?limit=50')).items.filter(Boolean).map(spP)}},
 /* L'import peut durer : on répond tout de suite, l'avancée voyage avec l'état. */
 plAjoute(p,vieux){if(importe&&!importe.startsWith('!'))throw Error('Un import est déjà en cours.');if(!['deezer','spotify'].includes(p.from)||!/^[A-Za-z0-9]+$/.test(p.id))throw Error('Playlist inconnue.');importe='Import en cours…';
  (async()=>{try{const n=await chargePl({from:p.from,id:String(p.id)},(i,t)=>{importe=`Import en cours : ${i} sur ${t} titres`;draw()});if(!n.tracks.length)throw Error('Cette playlist est vide, ou privée. Rends-la publique, puis réessaie.');const old=vieux&&LISTE(vieux);
   if(old){const nom=old.name;Object.assign(old,n);if(old.renommee)old.name=nom;mix(old);st.pos[old.id]=0}else{const x={id:uid(),shuffle:true,...n};st.playlists.unshift(mix(x));const la=i=>st.playlists.some(y=>y.id===i&&y.from!=='demo');if(!st.def.pl.some(la))st.def.pl=[x.id];if(!la(st.fallback))st.fallback=x.id}
   importe=`!« ${n.name} » : ${n.tracks.length} titres ajoutés.`}catch(e){importe='!'+e.message}save();draw();const fin=importe;setTimeout(()=>{if(importe===fin){importe='';draw()}},8e3)})();return true},
 plSync(id){const p=LISTE(id);if(p?.ref)CMD.plAjoute({from:p.from,id:p.ref},id)},
 plNouv(n){const p=mix({id:uid(),name:texte(n,40)||'Ma playlist',from:'maison',shuffle:true,tracks:[]});st.playlists.unshift(p);if(!st.def.pl.length)st.def.pl=[p.id];st.fallback||=p.id;return p.id},
 plNom(id,n){const p=LISTE(id);if(p&&texte(n,40)){p.name=texte(n,40);p.renommee=1}},
 plSup(id){const ok=i=>i!==id;st.playlists=st.playlists.filter(x=>x.id!==id);st.def.pl=st.def.pl.filter(ok);if(!st.def.pl.length&&st.playlists[0])st.def.pl=[st.playlists[0].id];if(st.fallback===id)st.fallback=st.playlists[0]?.id||'';st.slots.forEach(s=>s.pl=s.pl.filter(ok));if(st.over)st.over.pl=st.over.pl.filter(ok)},
 plAlea(id,v){const p=LISTE(id);if(p){p.shuffle=!!v;mix(p);st.pos[id]=0}},
 plPlus(id,x){const p=LISTE(id),t=T(x);if(!p)return;if(p.tracks.some(u=>key(u)===key(t)))throw Error('Déjà dans la playlist.');p.tracks=[...p.tracks,{...t}];p.order.push(p.tracks.length-1)},
 plMoins(id,k){const p=LISTE(id),i=p?p.tracks.findIndex(t=>key(t)===k):-1;if(i<0)return;p.tracks=p.tracks.filter((_,n)=>n!==i);p.order=p.order.filter(n=>n!==i).map(n=>n>i?n-1:n)},
 plOrdre(id,k,avant,apres){const p=LISTE(id);if(!p)return;const l=[...p.tracks];trie(l,k,avant,key,apres);p.tracks=l;if(!p.shuffle)mix(p)},
 async devs(){const l=await listeDev(),m=NATIF?lesMiens(l):l.filter(d=>d.id===sdkId),moi=m.length===1?m[0].id:'';return{moi,l:l.map(d=>({id:d.id,name:d.name,type:d.type||'',actif:!!d.is_active}))}},
 /* Change la sortie du son, tout de suite si la musique joue. Avec moi, on apprend sous quel nom la tablette apparaît dans Spotify. */
 async device(id,nom,moi){id=texte(id,120)||'sdk';nom=texte(nom,80);const av={device:st.device,sortie:st.sortie,ici:st.ici,iciId:st.iciId},avId=appId;if(moi){id='sdk';st.ici=nom;st.iciId=texte(moi,120)}st.device=id;st.sortie=id==='sdk'?'':nom;extVol=null;appId=moi?st.iciId:id==='sdk'?null:id;memo.clear();
  if(!tok||!running||st.cur?.via!=='sp')return false;try{const d=decodeURIComponent((await dev()).slice(11));grace=Date.now()+6e3;await api('PUT','/me/player',{device_ids:[d],play:!paused});return true}catch(e){if(e.code!=='ici'){Object.assign(st,av);appId=avId}throw e}}};
const propreProg=d=>({mode:['mix','sug','pl'].includes(d.mode)?d.mode:'mix',pl:(d.pl||[]).filter(LISTE),n:Math.max(1,Math.min(15,+d.n||3))});

/* ---------- La tablette répond aux autres appareils ---------- */
const DIRECT=['sugs','file','rdv','playlists','slots','def','over','fallback','rules','opt','pos','turn','since','recent','cur','lock','plv','avant'];
const parts={};let vers=Date.now();
function morceaux(vues){if(sale){sale=false;for(const k of DIRECT){const j=JSON.stringify(st[k]??null);if(parts[k]?.j!==j)parts[k]={j,v:++vers}}}
 const s={};for(const k of DIRECT)if(!(vues>=parts[k].v))s[k]=JSON.parse(parts[k].j);return{v:vers,s}}
const nomIci=()=>NATIF?.nom?.()||NATIF?.modele?.()||'Cette tablette';
const vivant=admin=>({...(admin&&{device:st.device,sortie:st.sortie}),jid:NATIF?.carte?.()||'',running,paused,pos:progress(),err,reel:reel(),tok:!!tok,deezer:deezerOK(),pin:!!st.pin,vol:st.device==='sdk'?NATIF?.volume?.()??null:extVol,importe,nom:nomIci(),h:Date.now()});
const essais={};
/* Appelée par la partie Android pour chaque requête. Répond toujours, même en cas d'erreur. */
const relies={},combien=()=>Object.values(relies).filter(t=>t>Date.now()-3e4).length;
window.serveur=async(id,corps,ip)=>{let o={};try{const d=JSON.parse(corps),c=String(d.c),a=Array.isArray(d.a)?d.a:[],admin=typeof d.j==='string'&&d.j.length>20&&st.jetons.includes(d.j);
  if(!st.opt.reseau)throw Error('Cette tablette n’est pas ouverte aux autres appareils.');
  relies[ip]=Date.now();if(c==='entre'){const e=essais[ip]??={n:0,t:0};if(Date.now()-e.t>6e4)e.n=0;if(!st.pin)throw Error('Choisis d’abord un code admin sur la tablette.');if(e.n>=5)throw Error('Trop d’essais. Attends une minute.');e.t=Date.now();if(String(a[0])!==st.pin){e.n++;throw Error('Ce n’est pas le bon code.')}e.n=0;const j=[...crypto.getRandomValues(new Uint8Array(18))].map(x=>x.toString(16).padStart(2,'0')).join('');st.jetons=[...st.jetons,j].slice(-30);save();o.r=j}
  else if(Object.hasOwn(INVITE,c)){const n={cherche:1,suggere:2,voteSug:1,votePl:1}[c]||0;const p=a.slice(0,n).map(x=>{if(x&&typeof x==='object'){if(typeof x.ref!=='string')throw Error('Demande refusée.');return{ref:x.ref}}return texte(x,200)});o.r=await INVITE[c](...p,...Array(Math.max(0,n-a.length)).fill(undefined),...(c==='etat'||c==='cherche'?[]:[ip]))}
  else if(Object.hasOwn(CMD,c)){if(!admin)throw Object.assign(Error('Il faut le code admin.'),{code:'admin'});o.r=await CMD[c](...a.slice(0,5))}
  else throw Error('Commande inconnue.');
  if(c!=='etat'&&c!=='cherche'){save();draw()}o.admin=admin;Object.assign(o,morceaux(+d.v||0))}catch(e){o.e=e.message||'Erreur';if(e.code)o.code=e.code}
 o.r??=null;o.h=vivant(o.admin);PONT.repond(id,JSON.stringify(o))};
let adresse='';
/* Ouvre ou ferme le partage selon le réglage, et suit les changements d'adresse Wi-Fi. */
function reseau(){if(!NATIF?.partage)return;const a=NATIF.partage(!!st.opt.reseau)||'';if(a!==adresse){adresse=a;draw()}}
if(!TELE&&NATIF?.partage){setTimeout(reseau,0);setInterval(reseau,5e3)}

/* ---------- Les autres appareils parlent à la tablette ---------- */
let jeton='';try{jeton=localStorage.getItem('lejuke_jeton')||''}catch{}
let vuV=0,perdu=0,pret_=false,echo=Promise.resolve();
const poste=(corps,ms)=>document.documentElement.hasAttribute('data-tele')?Promise.race([fetch('/api',{method:'POST',headers:{'Content-Type':'application/json'},body:corps}).then(r=>r.text()),dors(ms).then(()=>'!lent')]):new Promise(ok=>{const id=uid();attend[id]=ok;setTimeout(()=>{if(attend[id]){delete attend[id];ok('!lent')}},ms);PONT.demande(id,ROLE.hote,corps)});
const allege=x=>x&&typeof x==='object'&&x.title&&x.artists?{ref:refDe(x)}:x;
/* Dit ce qui coince vraiment, plutôt que « ça ne marche pas ». */
let souci='';function raison(x,hote){const moi=PONT?.monIp?.()??null,t=String(hote||'').split(':')[0],r=i=>i.split('.').slice(0,3).join('.');
 if(moi==='')return'Cet appareil n’est pas connecté au Wi-Fi.';if(moi&&t&&r(moi)!==r(t))return`Les deux appareils ne sont pas sur le même Wi-Fi : celui-ci est en ${moi}, la tablette en ${t}.`;
 if(x==='!refus')return'La tablette est bien là, mais Le Juke n’y est pas ouvert aux autres appareils. Dessus, touche « Relier un téléphone ».';
 if(x==='!lent'||x==='!503')return'La tablette répond trop lentement. Garde Le Juke affiché à l’écran dessus.';
 return'Le Wi-Fi ne laisse pas passer la demande. Vérifie que la tablette est allumée. Si elle l’est, la box isole les appareils : évite le réseau « invité », ou connecte ce téléphone au partage de connexion de la tablette.'}
const lisVoisins=async()=>{if(!PONT?.voisins)return[];const id=uid(),x=await new Promise(ok=>{attend[id]=ok;setTimeout(()=>{delete attend[id];ok('[]')},32e3);PONT.voisins(id)});try{return JSON.parse(x||'[]').map(v=>{const[h,c]=String(v).split('\n');let o={};try{o=JSON.parse(c)||{}}catch{}return{h,id:texte(o.id,60),n:texte(o.n,60)}})}catch{return[]}};
/* L'adresse d'une tablette change parfois avec le Wi-Fi : on la retrouve grâce à son numéro. */
let cherche_=false;async function retrouve(){if(cherche_||!ROLE?.id)return;cherche_=true;try{const v=(await lisVoisins()).find(v=>v.id===ROLE.id);if(v&&v.h!==ROLE.hote){ROLE.hote=v.h;localStorage.setItem('lejuke_role',JSON.stringify(ROLE))}}catch{}finally{cherche_=false}}
async function envoie(c,a=[]){let o,x='';try{x=await poste(JSON.stringify({c,a:a.map(allege),j:jeton,v:vuV}),c==='etat'?9e3:45e3);o=JSON.parse(x)}catch{o=null}
 if(!o){perdu++;souci=raison(x,ROLE?.hote||location.host);if(PONT&&perdu%6===3)retrouve();draw();throw Object.assign(Error(souci),{reseau:1})}
 perdu=0;pret_=true;if(o.s&&!(o.v<vuV)){vuV=o.v;for(const k in o.s)st[k]=o.s[k]??(k==='over'||k==='cur'||k==='lock'||k==='avant'?null:st[k])}
 if(o.h){H=o.h;if(H.jid&&ROLE?.hote&&ROLE.id!==H.jid){ROLE.id=H.jid;try{localStorage.setItem('lejuke_role',JSON.stringify(ROLE))}catch{}}running=H.running;paused=H.paused;err=H.err||'';importe=H.importe||'';setPos(H.pos)}
 if(o.code==='admin'&&jeton){jeton='';try{localStorage.removeItem('lejuke_jeton')}catch{}}draw();if(o.e)throw Object.assign(Error(o.e),{code:o.code});return o.r}
/* Point d'entrée unique des écrans : ici, ou à travers le Wi-Fi. */
async function faire(c,...a){if(TELE)return envoie(c,a);const r=await CMD[c](...a);save();return r}
const garde_=j=>{jeton=j;try{localStorage.setItem('lejuke_jeton',j)}catch{}};
if(TELE)setTimeout(async function suit(){try{await envoie('etat')}catch{}setTimeout(suit,document.hidden?12e3:perdu>3?4e3:1500)},0);
const qrSvg=t=>{const q=qrcode(0,'M');q.addData(t);q.make();const n=q.getModuleCount();let d='';for(let y=0;y<n;y++)for(let x=0;x<n;x++)if(q.isDark(y,x))d+=`M${x} ${y}h1v1h-1z`;return`<svg class="qr" viewBox="-3 -3 ${n+6} ${n+6}" role="img" aria-label="QR code"><path d="M-3-3h${n+6}v${n+6}h-${n+6}z" fill="#fff" stroke="none"/><path d="${d}" fill="#0a0d14" stroke="none"/></svg>`};

