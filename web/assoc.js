/* ---------- Association ----------
   Le PC met la soirée en place et donne à chaque appareil un seul rôle :
   « joue » (la tablette des invités, qui fait le son), « admin », ou « mixte » (invité, et admin avec le code).
   L'appareil affiche un code à six chiffres : le taper sur le PC prouve qu'on l'a sous les yeux. */
const PCH=document.documentElement.hasAttribute('data-pc');
let dj=ROLE?.dj||'';if(TELE&&!PONT&&!PCH)try{const m=/^#dj=([0-9a-f]{36})$/.exec(location.hash);if(m){localStorage.setItem('lejuke_dj',m[1]);history.replaceState(null,'',location.pathname)}dj=localStorage.getItem('lejuke_dj')||''}catch{}
/* Rôle de cet appareil quand il commande une tablette. */
const MODE=()=>PCH?'pc':ROLE?.mode||H?.mode||'',seul=()=>['pc','admin'].includes(MODE());
const secret=()=>[...crypto.getRandomValues(new Uint8Array(18))].map(x=>x.toString(16).padStart(2,'0')).join('');
let att=null;const nouvCode=()=>({code:String(crypto.getRandomValues(new Uint32Array(1))[0]%900000+100000),n:0});
function attends(oui){if(!!oui===!!att)return;att=oui?nouvCode():null;reseau()}
const ROLES={joue:'Tablette des invités',admin:'Admin',mixte:'Admin et invité',pc:'PC'};
const PCSEUL=new Set(['appNouv','appRole','appSup','codePin','ouvreSur','soiree','soireeLance']);
/* Demandes acceptées avant toute association. */
const PORTE={
 qui(){return{attente:!!att,joue:st.app.length>0,v:VERSION_APP}},
 assoc(d){if(!att)throw Error('Cet appareil n’attend pas d’association. Ouvre Le Juke dessus.');if(String(d?.code)!==att.code){if(++att.n>=5)att=nouvCode();draw();throw Error('Ce n’est pas le code affiché sur l’appareil.')}
  if(d.role==='joue'){if(/^\d{4}$/.test(d.pin))st.pin=d.pin;if(!st.pin)throw Error('Choisis un code admin à 4 chiffres.');const t=secret();st.app=[...st.app.filter(x=>x.role!=='pc'),{id:texte(d.pcid,40)||uid(),nom:texte(d.pc,40)||'PC',role:'pc',dj:t}];st.opt.reseau=true;st.opt.moderate=!!d.moderate;st.jetons=[];att=null;ROLE={role:'joue'};try{localStorage.setItem('lejuke_role',JSON.stringify(ROLE))}catch{}if($('#dlg').open)shut();toast('Associée à '+(texte(d.pc,40)||'ton PC')+'.');setTimeout(reseau,0);return{dj:t,jid:NATIF?.carte?.()||'',nom:nomIci()}}
  if(!['admin','mixte'].includes(d.role)||!/^(10\.\d{1,3}|192\.168|172\.(1[6-9]|2\d|3[01])|127\.0)\.\d{1,3}\.\d{1,3}:\d{2,5}$/.test(d.hote)||!/^[0-9a-f]{36}$/.test(d.dj))throw Error('Association refusée.');
  att=null;const r={role:'tele',hote:d.hote,id:texte(d.jid,60),mode:d.role,dj:d.dj};setTimeout(async()=>{try{if(running&&!paused)await toggle()}catch{}running=false;try{localStorage.setItem('lejuke_role',JSON.stringify(r));localStorage.removeItem('lejuke_jeton');localStorage.removeItem('lejuke_vue')}catch{}location.reload()},600);return{nom:nomIci()}}};
/* Ce que le PC voit des appareils : jamais leurs clés. */
const appVus={},apps=()=>st.app.map(x=>({id:x.id,nom:x.nom,role:x.role,la:(appVus[x.id]||0)>Date.now()-2e4}));
let muet_=null;const rampe=async(de,a)=>{for(let i=1;i<=7;i++){NATIF.regleVolume(Math.round(de+(a-de)*i/7));await dors(110)}};
const propreT=t=>{const o={title:texte(t?.title,200),artists:(Array.isArray(t?.artists)?t.artists:[]).slice(0,8).map(a=>texte(a,120)).filter(Boolean),ms:Math.max(1e3,Math.min(36e5,+t?.ms||18e4)),explicit:!!t?.explicit};if(!o.title||!o.artists.length)return null;if(/^spotify:track:\w+$/.test(t.uri))o.uri=t.uri;if(/^\d+$/.test(t.dz))o.dz=+t.dz;if(/^[\w-]{5,20}$/.test(t.isrc))o.isrc=t.isrc;if(/^https:\/\/[^\s"'<>]+$/.test(t.img))o.img=t.img;return o};
Object.assign(CMD,{
 appNouv(d){if(!['admin','mixte'].includes(d?.role))throw Error('Choisis un rôle.');const x={id:uid(),nom:texte(d.nom,40)||'Appareil',role:d.role,dj:secret()};st.app=[...st.app,x].slice(-30);return{id:x.id,dj:x.dj,jid:NATIF?.carte?.()||''}},
 appRole(id,r){const x=st.app.find(x=>x.id===id);if(x&&x.role!=='pc'&&['admin','mixte'].includes(r)){x.role=r;x.s=''}},
 appSup(id){st.app=st.app.filter(x=>x.id!==id||x.role==='pc')},
 codePin(p){if(!/^\d{4}$/.test(p))throw Error('Le code a 4 chiffres.');st.pin=p;st.jetons=[];for(const x of st.app)x.s=''},
 /* Ouvre sur la tablette un réglage qui ne peut se faire que là. */
 ouvreSur(k){if(k==='spotify'){NATIF?.devant?.();view='guest';spDlg()}else if(k==='bluetooth')NATIF?.reglage?.('bluetooth')},
 /* Coupe le son en fondu sans arrêter la musique, puis le remet au même niveau. */
 async urgence(){if(!NATIF?.regleVolume||st.device!=='sdk')return CMD.lecture('toggle');if(muet_==null){const v=NATIF.volume();if(v<3)return;muet_=v;await rampe(v,0)}else{const v=muet_;muet_=null;await rampe(0,v)}},
 /* Une soirée : playlists, horaires, ambiances et règles. Ni code, ni compte, ni appareils. */
 soiree(){const o={};for(const k of['moderate','votes','noExplicit','fondu','maxMin','gap','maxInv','passe'])o[k]=st.opt[k];return{v:1,def:st.def,slots:st.slots,amb:st.amb,rules:st.rules,fallback:st.fallback,opt:o,pl:st.playlists.slice(0,60).map(p=>({id:p.id,name:p.name,from:p.from,ref:p.ref,shuffle:!!p.shuffle,img:p.img,...(p.ref?{}:{tracks:p.tracks.slice(0,500).map(propreT).filter(Boolean)})}))}},
 async soireeLance(d){if(d?.v!==1||!Array.isArray(d.pl))throw Error('Cette soirée est illisible.');const map={},mes=[],aller=[];
  for(const p of d.pl.slice(0,60)){const ref=/^\w+$/.test(p.ref)&&['spotify','deezer'].includes(p.from)?String(p.ref):'';let q=st.playlists.find(x=>ref?x.ref===ref&&x.from===p.from:!x.ref&&x.id===p.id);if(!q){q=mix({id:uid(),name:texte(p.name,60)||'Playlist',from:ref?p.from:'maison',...(ref&&{ref}),shuffle:!!p.shuffle,tracks:ref?[]:(p.tracks||[]).slice(0,500).map(propreT).filter(Boolean)});if(/^https:\/\/[^\s"'<>]+$/.test(p.img))q.img=p.img;if(ref)aller.push(q)}map[p.id]=q.id;mes.push(q)}
  st.playlists=[...mes,...st.playlists.filter(x=>!mes.includes(x))];const pr=x=>propreProg({...x,pl:(x?.pl||[]).map(i=>map[i])}),h=x=>/^\d\d:\d\d$/.test(x);
  st.def=pr(d.def||{});st.slots=(d.slots||[]).filter(s=>h(s.a)&&h(s.b)).slice(0,40).map(s=>({id:uid(),name:texte(s.name,30)||'Créneau',days:(s.days||[]).filter(i=>i>=0&&i<7),a:s.a,b:s.b,...pr(s)}));st.amb=(d.amb||[]).slice(0,12).map(s=>({id:uid(),name:texte(s.name,24)||'Ambiance',...pr(s),vol:s.vol==null?null:Math.max(0,Math.min(100,+s.vol||0))}));
  st.rules=(d.rules||[]).slice(0,300).filter(r=>['artist','track'].includes(r.type)&&['ban','prio'].includes(r.mode)).map(r=>{const o={id:uid()};for(const k in r)if(k!=='id'&&typeof r[k]==='string')o[k]=texte(r[k],200);return o});st.fallback=map[d.fallback]||mes[0]?.id||'';for(const k in d.opt||{})CMD.opt(k,d.opt[k]);
  Object.assign(st,{over:null,file:[],sugs:[],rdv:[],hist:[],avant:null});if(st.lock&&!st.lock.queued)st.lock=null;memo.clear();const pretes=st.def.pl.some(i=>LISTE(i)?.tracks.length);aller.forEach((q,i)=>imports.push({from:q.from,id:q.ref,vieux:q.id,lire:!pretes&&q.id===(st.def.pl[0]||aller[0].id)}));if(aller.length){importe||='Import en cours…';importeTout()}
  if(pretes){if(running)await advance();else await start();if(err)throw Object.assign(Error(err),{code:errC})}}});
Object.assign(LIB,{soireeLance:'Soirée lancée.'});
/* L'appareil n'est plus associé : il revient à l'écran du code. */
function plusAssocie(){if(PCH)return;try{localStorage.removeItem('lejuke_role');localStorage.removeItem('lejuke_dj');localStorage.removeItem('lejuke_jeton')}catch{}if(PONT)location.reload();else{souci='Cet appareil n’est plus associé. Scanne à nouveau le QR code du PC.';pret_=false;perdu=1;draw()}}
const quitteAdmin=()=>{if(TELE&&MODE()==='mixte'&&jeton){jeton='';envoie('sors').catch(()=>{})}};
/* Arrivée par le QR code du PC : on lui montre notre code, et c'est lui qui vient nous associer. */
async function parQr(code,hote){attends(true);show('<h2 class="did">Association</h2><p class="txt" id="derr" role="status">Je préviens le PC…</p>');const k=D={};for(let i=0;i<20&&!adresse;i++){await dors(300);reseau()}if(!adresse){erreur('Connecte cet appareil au même Wi-Fi que le PC, puis scanne à nouveau.');return}
 const id=uid(),x=await new Promise(ok=>{attend[id]=ok;setTimeout(()=>{delete attend[id];ok('!lent')},2e4);PONT.demande(id,hote,JSON.stringify({c:'qr',code,secret:att.code,port:+adresse.split(':')[1],nom:nomIci()}))});let o=null;try{o=JSON.parse(x)}catch{}if(D!==k)return;if(!o||o.e)return erreur(o?.e||(x==='!refus'||x==='!delai'||x==='!route'?'Le PC ne répond pas. Sur le PC, autorise Le Juke dans le pare-feu Windows pour les réseaux privés, puis scanne à nouveau.':raison(x,hote)))}
