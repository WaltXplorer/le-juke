/* ---------- Annuler ----------
   Avant chaque action qu'on peut regretter, on garde une photo de l'état. Annuler la remet, sans perdre ce que les invités ont fait entre-temps. */
const LIB={retire:'Retiré de la file.',regle:'Règle ajoutée.',regleDel:'Règle retirée.',planDel:'Programmation annulée.',plSup:'Playlist supprimée.',plMoins:'Retiré de la playlist.',plOrdre:'Ordre changé.',deplace:'Ordre changé.',autoOrdre:'Ordre automatique.',lirePl:'Playlist lancée.',ambiance:'Ambiance lancée.',ambDel:'Ambiance supprimée.',slotDel:'Créneau supprimé.',prog:'Programme enregistré.',over:'Programme changé.',sugAct:'Suggestion retirée.'};
const annulable=(c,a)=>Object.hasOwn(LIB,c)&&!(c==='lirePl'&&a[1]!=null)&&!(c==='sugAct'&&a[1]!=='del');
let pile=[];const dernier=()=>{const x=pile.at(-1);return x&&x.at>Date.now()-6e5?x:null};
function photo(c){const j=x=>JSON.parse(JSON.stringify(x??null));return{label:LIB[c],at:Date.now(),cur:st.cur&&{...st.cur},pos:progress(),joue:running,
 pl:st.playlists.map(p=>({...p,tracks:[...p.tracks],order:[...p.order]})),sugs:st.sugs.map(s=>({...s})),file:st.file.map(f=>({...f})),rdv:st.rdv.map(r=>({...r})),j:j({rules:st.rules,slots:st.slots,def:st.def,over:st.over,fallback:st.fallback,amb:st.amb,pos:st.pos,avant:st.avant,turn:st.turn,since:st.since})}}
async function execute(c,a){if(!annulable(c,a))return CMD[c](...a);const p=photo(c),r=await CMD[c](...a);pile.push(p);pile=pile.slice(-10);return r}
async function annule_(){const p=pile.pop();if(!p)throw Error('Il n’y a plus rien à annuler.');const passe=new Set(st.hist.filter(h=>h.at>p.at).map(h=>key(h.t))),la=new Set(p.sugs.map(s=>s.id)),ids=new Set(p.pl.map(x=>x.id)),encours=st.cur&&key(st.cur.t);
 const neuves=st.sugs.filter(s=>!la.has(s.id)&&s.at>p.at),voix=new Map(st.sugs.map(s=>[s.id,s.votes]));Object.assign(st,p.j);st.playlists=[...st.playlists.filter(x=>!ids.has(x.id)),...p.pl];
 const change=p.joue&&p.cur&&encours!==key(p.cur.t),garde=x=>!passe.has(key(x.t))||(change&&key(x.t)===encours);
 st.sugs=[...p.sugs.filter(garde).map(s=>({...s,votes:Math.max(s.votes,voix.get(s.id)||0)})),...neuves];st.file=p.file.filter(garde);st.rdv=p.rdv.filter(r=>garde(r)&&r.at>Date.now());
 if(st.lock&&!st.lock.queued)st.lock=null;save();if(change&&(p.cur.via||!reel())&&!banned(p.cur.t)){await joueTout(p.cur.t,p.cur.src||'');if(p.pos>5e3)await CMD.va(p.pos).catch(()=>{})}return p.label}

/* ---------- Passer un morceau par vote ----------
   Un vote par appareil et par morceau. Les adresses restent en mémoire, elles ne sont ni enregistrées ni envoyées. */
let passeV={k:0,l:new Set};const passeN=()=>passeV.k===st.hist[0]?.at?passeV.l.size:0;
function passeVote(qui){const n=st.opt.passe;if(!n)throw Error('Ce vote est coupé.');if(!running||!st.cur||paused||sec.on)throw Error('Aucun morceau à passer.');if(progress()<1e4)return{ok:false,m:'Laisse-lui une chance : attends quelques secondes.'};
 if(passeV.k!==st.hist[0]?.at)passeV={k:st.hist[0]?.at,l:new Set};if(passeV.l.has(qui))return{ok:false,m:'Tu as déjà voté pour passer ce morceau.'};passeV.l.add(qui);const reste=n-passeV.l.size;if(reste>0)return{ok:true,m:`C’est noté. Encore ${s_(reste,'vote')} pour passer.`};passeV={k:0,l:new Set};advance();return{ok:true,m:'Assez de votes : on passe au suivant !'}}

/* ---------- Ambiances ---------- */
async function lanceAmb(id){const b=st.amb.find(x=>x.id===id);if(!b)throw Error('Cette ambiance n’existe plus.');const pl=b.pl.filter(LISTE);if(b.mode!=='sug'&&!pl.length)throw Object.assign(Error('Choisis d’abord une playlist pour cette ambiance.'),{code:'amb'});
 st.over={name:b.name,mode:b.mode,pl,n:b.n,until:finMoment(),amb:b.id};if(st.lock&&!st.lock.queued){const l=st.lock;st.lock=null;if(l.sug)st.sugs.push({id:uid(),t:l.t,who:l.who||'',votes:1,at:Date.now(),ok:true})}CMD.autoOrdre();
 let bien=false,e;for(let i=0;i<8&&!bien;i++){const it=take(st,Date.now());if(!it)break;try{await joueTout(it.t,it.src);bien=true}catch(x){e=x;if(x.code||!/disponible|introuvable/i.test(x.message))throw x}}if(!bien&&e)throw e;
 if(b.vol!=null)setTimeout(()=>CMD.volume(b.vol).then(draw,()=>{}),2400)}

/* ---------- Si Internet coupe ----------
   Sans Internet, Spotify ne reçoit plus nos ordres. On lance alors une playlist téléchargée dans l'appli Spotify, ou des musiques de la tablette. */
const SP='com.spotify.music';let sec={on:false};const lit=s=>{try{return JSON.parse(s)}catch{return{}}};
const secPret=()=>!!NATIF?.etatLocal&&(st.sec.type==='spotify'&&st.sec.ref||st.sec.type==='fichiers'&&st.sec.f.length);
const secNom=()=>st.sec.type==='spotify'?'« '+st.sec.nom+' », dans Spotify':st.sec.type==='fichiers'?s_(st.sec.f.length,'musique')+' de la tablette':'';
async function secLance(essai){if(sec.on)return;const s=st.sec,f=[...s.f];for(let i=f.length-1;i>0;i--){const j=Math.random()*(i+1)|0;[f[i],f[j]]=[f[j],f[i]]}const av=running&&!paused;if(essai&&av)await toggle();
 sec={on:true,av,essai:!!essai,type:s.type,f,i:0,rates:0,t0:Date.now(),sonde:Date.now()};if(st.lock)st.lock.queued=false;running=true;paused=false;err='';draw();
 if(s.type==='fichiers')return secFichier();
 const k=sec,e=()=>lit(NATIF.etat(SP));let x=e();if(!x.acces)return secRate('Il manque l’accès aux notifications, pour commander Spotify sans Internet.');
 const avant=x.titre;NATIF.media(SP,'uri','spotify:playlist:'+s.ref);secMorceau('Musique de secours',s.nom);for(let i=0;i<8;i++){await dors(1e3);if(sec!==k)return;x=e();if(x.joue&&(x.titre!==avant||i>3))return secMorceau(x.titre||s.nom,s.nom)}
 NATIF.media(SP,'play','');await dors(2500);if(sec!==k)return;if(e().joue)return secMorceau(e().titre||s.nom,s.nom);return secRate('Spotify n’a pas lancé cette playlist.')}
function secRate(m){if(sec.f.length&&sec.type==='spotify'){sec.type='fichiers';return secFichier()}const essai=sec.essai;sec={on:false};st.cur=null;running=!essai;err=essai?'':'Internet est coupé. '+m;grace=Date.now()+2e4;draw();if(essai)throw Error(m+' Essaie plutôt des musiques de la tablette.')}
function secMorceau(titre,sous,ms=0){st.cur={t:{title:titre,artists:[sous],ms:ms||24e4},via:'sec',src:'Secours',who:''};setPos(0);save();draw()}
function secFichier(){const x=sec.f[sec.i%sec.f.length];NATIF.sonLocal(x.u);secMorceau(x.n.replace(/\.\w{2,5}$/,'')||'Musique','Musique de secours')}
window.finLocal=bien=>{if(!sec.on||sec.type!=='fichiers')return;sec.rates=bien?0:sec.rates+1;if(sec.rates>=sec.f.length){try{secRate('Les musiques choisies sont introuvables. Choisis-les à nouveau.')}catch(e){toast(e.message)}return}sec.i++;secFichier()};
async function secFin(suite=true){const essai=sec.essai,t=sec.type,av=sec.av;sec={on:false};if(t==='fichiers')NATIF.sonLocal('');else if(essai||!suite)NATIF.media(SP,'pause','');st.cur=null;coupure=0;paused=false;if(essai){running=false;if(suite&&av)await start()}else if(suite){err='';await advance()}draw()}
function secBoucle(){if(!paused){const e=lit(sec.type==='fichiers'?NATIF.etatLocal():NATIF.etat(SP));if(sec.type==='fichiers'&&e.dur>0)st.cur.t.ms=e.dur;if(e.pos!=null&&(e.joue||e.pos))setPos(e.pos);if(sec.type==='spotify'&&e.titre&&e.titre!==st.cur?.t.title&&Date.now()-sec.t0>9e3)secMorceau(e.titre,st.sec.nom)}
 if(!sec.essai&&Date.now()-sec.sonde>1e4){sec.sonde=Date.now();const k=sec;api('GET','/me').then(()=>{if(sec===k)secFin()},()=>{})}}
/* À chaque seconde : la connexion est tombée et le morceau se termine ? */
function secVeille(){if(!running||paused||busy||!coupure||Date.now()-coupure<6e3||!secPret())return;const c=st.cur,e=st.cur?.via==='sp'?lit(NATIF.etat(SP)):{};if(c&&c.t.ms-progress()>1500&&!(e.acces&&!e.joue&&Date.now()-coupure>12e3))return;secLance().catch(x=>{err=x.message;draw()})}
window.sonsChoisis=l=>{if(!l)return toast('Aucun sélecteur de fichiers sur cet appareil.');if(!l.length)return;st.sec.f=l.slice(0,300).map(x=>({u:String(x.u),n:String(x.n||'').slice(0,120)}));st.sec.type='fichiers';save();if(D.sec)secDlg();toast(s_(st.sec.f.length,'musique')+' de secours.')};

/* ---------- En arrière-plan ----------
   Une notification garde l'appli éveillée. Son battement remplace les minuteries, qu'Android ralentit quand l'écran est quitté. */
let veilleVu='';function veille(){if(!NATIF?.veille)return;const c=st.cur,k=running?[c?.t.title||'Le Juke',c?.t.artists.join(', ')||'',!paused].join('|'):'';if(k===veilleVu)return;veilleVu=k;NATIF.veille(running,c?.t.title||'Le Juke',c?.t.artists.join(', ')||'',running&&!paused)}
window.ordreNotif=async o=>{try{if(o==='suiv')await advance();else if(o==='prec')await CMD.precedent();else await toggle()}catch(e){err=e.message}save();draw();veille()};
