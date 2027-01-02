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
let importe='',imports=[],enImport=false,ordre=0;
async function importeTout(){if(enImport)return;enImport=true;let bilan='';while(imports.length){const i=imports[0],reste=()=>imports.length>1?` Encore ${imports.length-1} après.`:'';
 try{const n=await chargePl(i,(a,t)=>{if(!i.muet){importe=`Import en cours : ${a} sur ${t} titres.${reste()}`;draw()}});if(!n.tracks.length)throw Error('Cette playlist est vide, ou privée. Rends-la publique, puis réessaie.');let p=i.vieux&&LISTE(i.vieux);
  if(p){const k=fusionne(p,n);bilan=`« ${p.name} » est à jour${k?' : '+s_(k,'nouveau titre').replace('nouveau titres','nouveaux titres'):''}.`}else{p=mix({id:uid(),shuffle:true,...n,maj:Date.now()});delete p.total;st.playlists.unshift(p);const la=x=>st.playlists.some(y=>y.id===x&&y.from!=='demo');if(!st.def.pl.some(la))st.def.pl=[p.id];if(!la(st.fallback))st.fallback=p.id;bilan=`« ${n.name} » : ${n.tracks.length} titres ajoutés.`}
  if(!i.muet)importe='!'+bilan;if(i.lire)await CMD.lirePl(p.id)}catch(e){const p=i.vieux&&LISTE(i.vieux);if(p)p.maj=Date.now();if(!i.muet)importe='!'+e.message}
 imports.shift();save();draw()}enImport=false;const f=importe;setTimeout(()=>{if(importe===f&&!enImport){importe='';draw()}},8e3)}
/* Les playlists importées se tiennent à jour toutes seules, une à la fois, deux fois par jour. */
if(!TELE)setInterval(()=>{if(!st.opt.autoMaj||imports.length||!navigator.onLine)return;const p=st.playlists.find(p=>p.ref&&(p.from==='deezer'||tok)&&(p.maj||0)<Date.now()-432e5);if(p&&(p.from==='deezer'||!bloc())){imports.push({from:p.from,id:p.ref,vieux:p.id,muet:true});importeTout()}},6e5);
/* Joue un morceau tout de suite. Si on en touche plusieurs d'affilée, seul le dernier compte. */
async function joueTout(t,src){const k=key(t),n=++ordre;if(banned(t))throw Error('Ce morceau est interdit.');if(sec.on){if(!sec.essai)throw Error('Internet est coupé. La musique de secours joue en attendant.');await secFin(false)}for(let i=0;busy&&i<40;i++)await dors(150);if(n!==ordre)return;st.file=st.file.filter(f=>key(f.t)!==k);st.sugs=st.sugs.filter(s=>key(s.t)!==k);if(!running){running=true;wake()}if(st.lock&&!st.lock.queued)libereVerrou();err=errC='';await advance({t,who:'',src});if(err)throw Object.assign(Error(err),{code:errC})}
/* Une lecture lancée à la main dure jusqu'au prochain créneau prévu, ou un jour entier. */
const finMoment=()=>{const s=t=>st.slots.find(s=>slotOn(s,new Date(t)))?.id,d=Math.floor(Date.now()/6e4)*6e4,a=s(d);for(let i=1;i<1440;i++)if(s(d+i*6e4)!==a)return d+i*6e4;return d+864e5};
const INVITE={
 etat(){},
 async cherche(q){return retient(await search(texte(q,80))).slice(0,25)},
 async suggere(x,who,qui){const t=T(x);if(reel())try{await resolve(t)}catch(e){if(!e.bloc)throw Error(e.nomatch?'Ce morceau n’est pas disponible sur nos comptes. Choisis-en un autre.':e.message)}const m=suggest(t,texte(who,20),qui),n=/^C’est ajouté|^Suggestion envoyée/.test(m);return{id:n?st.sugs.at(-1).id:'',ok:/^C’est ajouté|^Suggestion envoyée|^\+1/.test(m),m,at:quand(t),attente:st.opt.moderate}},
 /* Juste après l'ajout, on peut signer ou se raviser. Seulement pour ses propres chansons. */
 signe(id,nom,qui){const s=SUG(id);if(s&&(s.qui||'ici')===(qui||'ici'))s.who=texte(nom,20)},
 passe(qui){return passeVote(qui||'ici')},
 annule(id,qui){const s=SUG(id);if(s&&(s.qui||'ici')===(qui||'ici')&&s.votes<2)st.sugs=st.sugs.filter(x=>x!==s)},
 voteSug(id,qui){const s=SUG(id);if(!s||!st.opt.votes)throw Error('Cette chanson n’est plus dans la liste.');const m=vote(s,qui);return{ok:m[0]==='+',m,at:quand(s.t)}},
 votePl(x,qui){if(!st.opt.votes)throw Error('Les votes sont coupés.');const t=T(x),m=votePl(t,qui);return{ok:m[0]==='+',m,at:quand(t)}}};
const CMD={...INVITE,
 async lecture(q){if(q==='start'||(q==='toggle'&&!running))await start();else if(q==='toggle')await toggle();else if(q==='skip'){for(let i=0;busy&&i<25;i++)await dors(150);await advance()}if(err)throw Object.assign(Error(err),{code:errC})},
 async volume(p,fin){muet_=null;p=Math.max(0,Math.min(100,Math.round(+p)||0));if(st.device==='sdk'){NATIF?.regleVolume?.(p);if(fin&&NATIF?.volume){await dors(350);if(Math.abs(NATIF.volume()-p)>12)throw Error('Cette tablette refuse le réglage à distance. Utilise ses boutons de volume.')}}else{extVol=p;await api('PUT','/me/player/volume'+await dev()+'&volume_percent='+p)}},
 async regle(type,mode,x,artiste){if(!['artist','track'].includes(type)||!['ban','prio'].includes(mode))return;addRule(type,mode,x?T(x):null,artiste?texte(artiste,80):undefined);await sauteInterdit()},
 regleDel(id){st.rules=st.rules.filter(r=>r.id!==id)},
 sugAct(id,a){const s=SUG(id);if(!s)throw Error('Cette suggestion n’est plus là.');if(a==='okay')s.ok=true;else if(a==='prio')s.prio=!s.prio;else if(a==='del')st.sugs=st.sugs.filter(x=>x!==s)},
 async ensuite(x){const t=T(x),k=key(t),s=st.sugs.find(s=>key(s.t)===k);if(reel())await resolve(t).catch(e=>{throw Error(e.nomatch?'Ce morceau n’est pas disponible sur vos comptes.':e.message)});if(banned(t))throw Error('Ce morceau est interdit.');
  if(!st.file.length)st.avant=null;st.sugs=st.sugs.filter(y=>y!==s);st.file=st.file.filter(f=>key(f.t)!==k);libereVerrou();st.file.unshift({id:uid(),t,who:s?.who||'',src:s?'Suggestion':'Ajouté par l’admin',sug:s?1:undefined,main:1});return quand(t)},
 async finFile(x){const t=T(x);if(reel())await resolve(t).catch(e=>{throw Error(e.nomatch?'Ce morceau n’est pas disponible sur vos comptes.':e.message)});if(banned(t))throw Error('Ce morceau est interdit.');const s=st.sugs.find(s=>key(s.t)===key(t));if(!s)st.sugs.push({id:uid(),t,who:'',votes:1,at:Date.now(),ok:true});else s.ok=true;return quand(t)},
 async maintenant(x){await joueTout(T(x),'Ajouté par l’admin')},
 /* Avance ou recule dans le morceau. */
 async va(ms){const c=st.cur;if(!c||sec.on)return;ms=Math.max(0,Math.min(c.t.ms-1500,Math.round(+ms)||0));if(c.via==='dz')NATIF?.media('deezer.android.app','va',String(ms));else if(c.via==='sp')await api('PUT','/me/player/seek'+await dev()+'&position_ms='+ms);setPos(ms);grace=Date.now()+3e3},
 /* Comme partout : au début du morceau, on revient au précédent ; sinon, on reprend celui-ci du début. */
 async precedent(){const c=st.cur,h=st.hist;if(!c||sec.on)return;const p=h.slice(1).find(x=>!banned(x.t)&&!x.t.dead);if(!p||progress()>4e3)return CMD.va(0);
  for(let i=0;busy&&i<30;i++)await dors(200);if(st.lock&&!st.lock.queued)libereVerrou();const f0=st.file,h0=st.hist;st.hist=h.slice(h.indexOf(p)+1);st.file=[{id:uid(),t:c.t,who:c.who||'',src:c.src||'',main:1},...st.file.filter(f=>key(f.t)!==key(c.t)&&key(f.t)!==key(p.t))];if(!f0.length)st.avant=null;
  if(!running){running=true;wake()}await advance({t:p.t,who:p.who,src:p.src});if(err){st.file=f0;st.hist=h0;throw Object.assign(Error(err),{code:errC})}},
 /* Un appui sur une playlist la lance tout de suite ; un appui sur un de ses morceaux la lance à partir de là. */
 async lirePl(id,x){const p=LISTE(id);if(!p?.tracks.length)throw Error('Cette playlist est vide.');const k=x==null?null:key(T(x)),i=k?p.tracks.findIndex(t=>key(t)===k):-1;if(i>=0&&banned(p.tracks[i]))throw Error('Ce morceau est interdit.');
  const m=program(Date.now());if(m.mode==='sug'||m.pl.length!==1||m.pl[0]!==id)st.over={name:p.name,mode:m.mode==='pl'?'pl':'mix',pl:[id],n:m.n||st.def.n,until:finMoment(),lire:1};
  if(st.lock&&!st.lock.queued){const l=st.lock;st.lock=null;if(l.sug)st.sugs.push({id:uid(),t:l.t,who:l.who||'',votes:1,at:Date.now(),ok:true})}CMD.autoOrdre();mix(p);
  if(i>=0&&p.shuffle){p.order.splice(p.order.indexOf(i),1);p.order.unshift(i)}let n=i>=0&&!p.shuffle?i:0;
  for(let e=0;n<p.order.length&&e<8;n++){const t=p.tracks[p.order[n]];if(t.dead||banned(t))continue;e++;st.pos[id]=n+1;try{return await joueTout(t,p.name)}catch(z){if(i>=0||z.code||!/disponible|introuvable/i.test(z.message))throw z}}throw Error('Aucun morceau de cette playlist n’est disponible.')},
 /* Aperçu d'une playlist en ligne, avant de l'ajouter. */
 async apercu(p){if(!['deezer','spotify'].includes(p.from)||!/^[A-Za-z0-9]+$/.test(p.id))throw Error('Playlist inconnue.');const n=await chargePl({from:p.from,id:String(p.id)},undefined,100);retient(n.tracks);return{name:n.name,img:n.img||n.tracks[0]?.img,n:n.total??n.tracks.length,tracks:n.tracks}},
 garde(){const l=[],vu=new Set;for(const h of[...st.hist].reverse()){const k=key(h.t);if(!vu.has(k)){vu.add(k);l.push({...h.t})}}if(!l.length)throw Error('Rien n’est encore passé.');const p=mix({id:uid(),name:'Soirée du '+new Date().toLocaleDateString('fr-FR',{day:'numeric',month:'long'}),from:'maison',shuffle:false,tracks:l});st.playlists.unshift(p);return p.id},
 annuler(){return annule_()},
 ambiance(id){return lanceAmb(id)},
 amb(d){const s={id:d.id&&st.amb.some(x=>x.id===d.id)?d.id:uid(),name:texte(d.name,24)||'Ambiance',...propreProg(d),vol:d.vol==null||d.vol===''?null:Math.max(0,Math.min(100,+d.vol||0))},i=st.amb.findIndex(x=>x.id===s.id);i<0?st.amb.push(s):st.amb[i]=s;return s.id},
 ambDel(id){st.amb=st.amb.filter(x=>x.id!==id);if(st.over?.amb===id)st.over=null},
 minuteur(min){st.fin=+min?Date.now()+Math.min(1440,+min)*6e4:0},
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
 mixOuvre(){if(!(NATIF?.spotifyReglages||NATIF?.spotify)?.call(NATIF))throw Error('L’appli Spotify n’est pas installée sur la tablette.')},mixFait(){st.mix={l:[],vu:1}},mixTard(){st.mix={...st.mix,non:1}},
 opt(k,v){if(['moderate','votes','noExplicit','fondu','deezer','qr','autoMaj'].includes(k))st.opt[k]=!!v;else if(k==='maxMin'||k==='gap'||k==='maxInv'||k==='passe')st.opt[k]=Math.max(0,Math.min(600,+v||0));memo.clear();if(k==='moderate'&&!v)st.sugs.forEach(s=>s.ok=true)},
 async chercherPl(v){v=texte(v,600);const l=await lisLien(v);if(l?.type==='playlist'){return{lance:CMD.plAjoute(l)}}return{l:l?await profilDz(l.id):await cherchePl(v)}},
 async mesPl(){return{l:[{from:'spotify',id:'likes',name:'Titres likés',n:null,who:'tes favoris'},...(await api('GET','/me/playlists?limit=50')).items.filter(Boolean).map(spP)]}},
 /* Les imports se suivent : on peut en demander plusieurs d'affilée. On répond tout de suite, l'avancée voyage avec l'état. */
 plAjoute(p,vieux,lire){if(!['deezer','spotify'].includes(p.from)||!/^[A-Za-z0-9]+$/.test(p.id))throw Error('Playlist inconnue.');const id=String(p.id),deja=vieux||st.playlists.find(x=>x.ref===id&&x.from===p.from)?.id;if(imports.some(i=>i.id===id&&i.from===p.from))return true;imports.push({from:p.from,id,vieux:deja,lire:!!lire});importe||='Import en cours…';importeTout();return true},
 plSync(id){const p=LISTE(id);if(p?.ref)CMD.plAjoute({from:p.from,id:p.ref},id)},
 plNouv(n){const p=mix({id:uid(),name:texte(n,40)||'Ma playlist',from:'maison',shuffle:true,tracks:[]});st.playlists.unshift(p);if(!st.def.pl.length)st.def.pl=[p.id];st.fallback||=p.id;return p.id},
 plNom(id,n){const p=LISTE(id);if(p&&texte(n,40)){p.name=texte(n,40);p.renommee=1}},
 plSup(id){const ok=i=>i!==id;st.playlists=st.playlists.filter(x=>x.id!==id);st.def.pl=st.def.pl.filter(ok);if(!st.def.pl.length&&st.playlists[0])st.def.pl=[st.playlists[0].id];if(st.fallback===id)st.fallback=st.playlists[0]?.id||'';st.slots.forEach(s=>s.pl=s.pl.filter(ok));st.amb.forEach(s=>s.pl=s.pl.filter(ok));if(st.over)st.over.pl=st.over.pl.filter(ok)},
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
const DIRECT=['sugs','file','rdv','playlists','slots','def','over','fallback','rules','opt','pos','turn','since','recent','cur','lock','plv','avant','hist','fin','amb','mix'];
const parts={};let vers=Date.now();
function morceaux(vues){if(sale){sale=false;for(const k of DIRECT){const j=JSON.stringify(st[k]??null);if(parts[k]?.j!==j)parts[k]={j,v:++vers}}}
 const s={};for(const k of DIRECT)if(!(vues>=parts[k].v))s[k]=JSON.parse(parts[k].j);return{v:vers,s}}
const nomIci=()=>NATIF?.nom?.()||NATIF?.modele?.()||'Cette tablette';
const vivant=admin=>({bloc:bloc(),muet:muet_!=null,assoc:st.app.length>0,pv:passeN(),sec:sec.on,...(admin&&{undo:dernier()?.label||'',device:st.device,sortie:st.sortie}),jid:NATIF?.carte?.()||'',running,paused,pos:progress(),err,reel:reel(),tok:!!tok,deezer:deezerOK(),pin:!!st.pin,vol:st.device==='sdk'?NATIF?.volume?.()??null:extVol,importe,nom:nomIci(),h:Date.now()});
const essais={};
/* Appelée par la partie Android pour chaque requête. Répond toujours, même en cas d'erreur. */
const relies={},combien=()=>Object.values(relies).filter(t=>t>Date.now()-3e4).length;
window.serveur=async(id,corps,ip)=>{let o={};try{const d=JSON.parse(corps),c=String(d.c),a=Array.isArray(d.a)?d.a:[],cle=typeof d.d==='string'&&d.d.length===36?d.d:'',app=cle&&st.app.find(x=>x.dj===cle),jok=typeof d.j==='string'&&d.j.length>20,admin=app?app.role!=='mixte'||(jok&&app.s===d.j):jok&&st.jetons.includes(d.j),qui=app?app.id:ip;
  if(Object.hasOwn(PORTE,c)){o.r=PORTE[c](a[0]);save();draw();o.r??=null;PONT.repond(id,JSON.stringify(o));return}
  if(!st.opt.reseau)throw Error('Cette tablette n’est pas ouverte aux autres appareils.');
  if(!app&&(cle||st.app.length))throw Object.assign(Error('Cet appareil n’est pas associé. Associe-le depuis le PC.'),{code:'assoc'});if(app){appVus[app.id]=Date.now();o.mode=app.role}
  relies[ip]=Date.now();if(c==='sors'){if(app)app.s=''}else if(c==='entre'){const e=essais[ip]??={n:0,t:0};if(Date.now()-e.t>6e4)e.n=0;if(!st.pin)throw Error('Choisis d’abord un code admin sur la tablette.');if(e.n>=5)throw Error('Trop d’essais. Attends une minute.');e.t=Date.now();if(String(a[0])!==st.pin){e.n++;throw Error('Ce n’est pas le bon code.')}e.n=0;const j=[...crypto.getRandomValues(new Uint8Array(18))].map(x=>x.toString(16).padStart(2,'0')).join('');if(app)app.s=j;else st.jetons=[...st.jetons,j].slice(-30);save();o.r=j}
  else if(Object.hasOwn(INVITE,c)){const n={cherche:1,suggere:2,voteSug:1,votePl:1,signe:2,annule:1,passe:0}[c]||0;const p=a.slice(0,n).map(x=>{if(x&&typeof x==='object'){if(typeof x.ref!=='string')throw Error('Demande refusée.');return{ref:x.ref}}return texte(x,200)});o.r=await INVITE[c](...p,...Array(Math.max(0,n-a.length)).fill(undefined),...(c==='etat'||c==='cherche'?[]:[qui]))}
  else if(Object.hasOwn(CMD,c)){if(!admin)throw Object.assign(Error('Il faut le code admin.'),{code:'admin'});if(PCSEUL.has(c)&&app?.role!=='pc')throw Error('Ça se fait depuis le PC.');o.r=await execute(c,a.slice(0,5))}
  else throw Error('Commande inconnue.');
  if(c!=='etat'&&c!=='cherche'){save();draw()}o.admin=admin;Object.assign(o,morceaux(+d.v||0))}catch(e){o.e=e.message||'Erreur';if(e.code)o.code=e.code}
 o.r??=null;o.h={...vivant(o.admin),mode:o.mode||'',...(o.mode==='pc'&&{apps:apps()})};PONT.repond(id,JSON.stringify(o))};
let adresse='';
/* Ouvre ou ferme le partage selon le réglage, et suit les changements d'adresse Wi-Fi. */
function reseau(){if(!NATIF?.partage)return;const a=NATIF.partage(!!st.opt.reseau||!!att)||'';if(a!==adresse){adresse=a;draw()}}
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
async function envoie(c,a=[]){let o,x='';try{x=await poste(JSON.stringify({c,a:a.map(allege),j:jeton,d:dj,v:vuV}),c==='etat'?9e3:45e3);o=JSON.parse(x)}catch{o=null}
 if(!o){perdu++;souci=raison(x,ROLE?.hote||location.host);if(PONT&&perdu%6===3)retrouve();draw();throw Object.assign(Error(souci),{reseau:1})}
 perdu=0;pret_=true;if(o.s&&!(o.v<vuV)){vuV=o.v;for(const k in o.s)st[k]=o.s[k]??(k==='over'||k==='cur'||k==='lock'||k==='avant'?null:st[k])}
 if(o.h){H=o.h;if(H.jid&&ROLE?.hote&&ROLE.id!==H.jid){ROLE.id=H.jid;try{localStorage.setItem('lejuke_role',JSON.stringify(ROLE))}catch{}}if(ROLE?.mode&&['admin','mixte'].includes(H.mode)&&H.mode!==ROLE.mode){ROLE.mode=H.mode;try{localStorage.setItem('lejuke_role',JSON.stringify(ROLE))}catch{}jeton='';view=seul()?'admin':'guest';if($('#dlg').open)shut();toast('Nouveau rôle : '+ROLES[H.mode]+'.')}running=H.running;paused=H.paused;err=H.err||'';importe=H.importe||'';setPos(H.pos)}
 if(o.code==='assoc')plusAssocie();
 if(o.code==='admin'&&jeton){jeton='';try{localStorage.removeItem('lejuke_jeton')}catch{}}draw();if(o.e)throw Object.assign(Error(o.e),{code:o.code});return o.r}
/* Point d'entrée unique des écrans : ici, ou à travers le Wi-Fi. */
async function faire(c,...a){const u=annulable(c,a),dit=()=>{if(!u)return;undoT=Date.now();const t=undoT;setTimeout(()=>{if(undoT===t)toast(LIB[c])},80)};if(TELE){const r=await envoie(c,a);dit();return r}const r=await execute(c,a);save();dit();return r}
const garde_=j=>{jeton=j;if(MODE()==='mixte')return;try{localStorage.setItem('lejuke_jeton',j)}catch{}};
if(TELE)setTimeout(async function suit(){try{await envoie('etat')}catch{}setTimeout(suit,document.hidden?12e3:perdu>3?4e3:1500)},0);
const qrSvg=t=>{const q=qrcode(0,'M');q.addData(t);q.make();const n=q.getModuleCount();let d='';for(let y=0;y<n;y++)for(let x=0;x<n;x++)if(q.isDark(y,x))d+=`M${x} ${y}h1v1h-1z`;return`<svg class="qr" viewBox="-3 -3 ${n+6} ${n+6}" role="img" aria-label="QR code"><path d="M-3-3h${n+6}v${n+6}h-${n+6}z" fill="#fff" stroke="none"/><path d="${d}" fill="#0a0d14" stroke="none"/></svg>`};

