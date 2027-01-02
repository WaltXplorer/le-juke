'use strict';
const $=s=>document.querySelector(s), esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const uid=()=>Math.random().toString(36).slice(2,10), hm=d=>new Date(d).toLocaleTimeString('fr-FR',{hour:'2-digit',minute:'2-digit'});
/* Trois visages pour la même page : la tablette qui joue, une télécommande dans l'appli, ou un navigateur sur le même Wi-Fi. */
const PONT=window.Natif||null;let ROLE=null;try{ROLE=JSON.parse(localStorage.getItem('lejuke_role'))}catch{}
const TELE=document.documentElement.hasAttribute('data-tele')||!!(PONT&&ROLE?.hote),NATIF=TELE?null:PONT;
const MODES={mix:'Playlist + suggestions',pl:'Que la playlist',sug:'Que les suggestions'}, DAYS=['Lun','Mar','Mer','Jeu','Ven','Sam','Dim'];

/* ---------- Mise à jour ----------
   L'appli compare sa version à celle publiée sur GitHub. L'adresse de téléchargement est fixe : rien de ce qui est lu ne peut la changer. */
const VERSION_APP='%VERSION%',DEPOT='WaltXplorer/le-juke',APK='https://github.com/'+DEPOT+'/raw/main/Le-Juke.apk';
let maj={etat:'',v:'',quoi:''};const plusRecent=(a,b)=>{const x=a.split('.').map(Number),y=b.split('.').map(Number);return(x[0]-y[0]||(x[1]||0)-(y[1]||0))>0};
async function verifie(){maj.etat='cherche';try{const r=await fetch('https://raw.githubusercontent.com/'+DEPOT+'/main/version.json?'+Math.floor(Date.now()/6e4),{cache:'no-store',signal:AbortSignal.timeout?.(1e4)}),j=await r.json(),v=String(j.v);if(!r.ok||!/^\d+\.\d+$/.test(v))throw 0;maj={etat:plusRecent(v,VERSION_APP)?'neuve':'ajour',v,quoi:String(j.quoi||'').slice(0,160)}}catch{maj.etat='echec'}draw()}
if(PONT){setTimeout(verifie,5e3);setInterval(verifie,216e5)}

/* ---------- Morceaux de démonstration (inventés) ---------- */
const DEMO=`Néon Pivoine|Minuit passé|198;Néon Pivoine|Rue des Lilas|214;Néon Pivoine|On danse encore|187;Néon Pivoine|Sirop de grenadine|205;Les Vagabonds du Lac|Barque à moteur|231;Les Vagabonds du Lac|Septembre en chemise|244;Les Vagabonds du Lac|Le dernier ferry|219;Mado Kessler|Velours|176;Mado Kessler|Pas ce soir|192;Mado Kessler|Téléphone fixe|208;DJ Tournesol|Plein sud|254;DJ Tournesol|Climatisation|238;DJ Tournesol|Ventilo (club mix)|301;Orchestre Pamplemousse|Mambo du parking|202;Orchestre Pamplemousse|Cha-cha des voisins|189;Orchestre Pamplemousse|Rumba vaisselle|211;Kilomètre 12|Autoroute A7|227;Kilomètre 12|Aire de repos|241;Kilomètre 12|Péage|183;Salomé Tran|Papier de riz|196;Salomé Tran|Lune basse|222;Salomé Tran|Deux cafés|179;Grand Frisson|Bretelles|233;Grand Frisson|Orage magnétique|262;Grand Frisson|Volume onze|248;Ti-Jo Baptiste|Soleil créole|207;Ti-Jo Baptiste|Zouk du dimanche|236;Ti-Jo Baptiste|Pieds nus|215;Clap Clap Club|Mains en l'air|185;Clap Clap Club|Encore une|193;Clap Clap Club|Confettis|201;Hôtel Mirage|Chambre 204|256;Hôtel Mirage|Piscine vide|229;Hôtel Mirage|Room service|217`.split(';').map(x=>{const[a,t,s]=x.split('|');return{uri:'demo:'+t,title:t,artists:[a],ms:s*1000,explicit:t==='Volume onze'}});
const dpl=(name,a)=>({id:uid(),name,from:'demo',shuffle:true,tracks:DEMO.filter(t=>a.includes(t.artists[0]))});

/* ---------- État enregistré sur la tablette ---------- */
const KEY='lejuke1';const AMB=()=>[{id:'apero',name:'Apéro',mode:'mix',pl:[],n:3,vol:35},{id:'danse',name:'Ça danse',mode:'mix',pl:[],n:4,vol:80},{id:'fin',name:'Fin de soirée',mode:'pl',pl:[],n:3,vol:30}];
function fresh(){if(NATIF||TELE)return{pin:'',clientId:'',device:'sdk',sortie:'',ici:'',iciId:'',playlists:[],slots:[],def:{mode:'mix',pl:[],n:3},over:null,fallback:'',rules:[],sugs:[],pos:{},turn:0,since:0,recent:[],cur:null,lock:null,vu:{},plv:{},file:[],rdv:[],jetons:[],app:[],hist:[],fin:0,sec:{type:'',ref:'',nom:'',f:[]},mix:{l:[]},amb:AMB(),opt:{passe:3,autoMaj:true,maxInv:5,reseau:false,qr:true,deezer:true,fondu:true,votes:true,moderate:false,noExplicit:false,maxMin:0,gap:60}};const a=dpl('Soirée',['Néon Pivoine','DJ Tournesol','Clap Clap Club','Ti-Jo Baptiste','Orchestre Pamplemousse']),b=dpl('Au calme',['Salomé Tran','Hôtel Mirage','Mado Kessler','Les Vagabonds du Lac']);[a,b].forEach(mix);
 return{pin:'',clientId:'',device:'sdk',sortie:'',ici:'',iciId:'',playlists:[a,b],slots:[{id:uid(),name:'Apéro',days:[0,1,2,3,4,5,6],a:'18:00',b:'20:00',mode:'pl',pl:[b.id],n:3}],def:{mode:'mix',pl:[a.id],n:2},over:null,fallback:a.id,rules:[],
 sugs:[{id:uid(),t:DEMO[22],who:'Lina',votes:3,at:Date.now()-3e5,ok:true},{id:uid(),t:DEMO[16],who:'Marc',votes:1,at:Date.now()-2e5,ok:true}],
 pos:{},turn:0,since:0,recent:[],cur:null,lock:null,vu:{},plv:{},file:[],rdv:[],jetons:[],app:[],hist:[],fin:0,sec:{type:'',ref:'',nom:'',f:[]},mix:{l:[]},amb:AMB(),opt:{passe:3,autoMaj:true,maxInv:5,reseau:false,qr:true,deezer:true,fondu:true,votes:true,moderate:false,noExplicit:false,maxMin:0,gap:60}}}
let st;if(!TELE)try{st=JSON.parse(localStorage.getItem(KEY))}catch{}
if(st?.playlists){const f=fresh();st={...f,...st,opt:{...f.opt,...st.opt}}}else st=fresh();if(!st.v5){st.v5=1;if(st.vu)delete st.vu.admin}
if(NATIF){const d=st.playlists.filter(p=>p.from==='demo').map(p=>p.id);if(d.length){const ok=i=>!d.includes(i);st.playlists=st.playlists.filter(p=>ok(p.id));st.def.pl=st.def.pl.filter(ok);if(!ok(st.fallback))st.fallback=st.playlists[0]?.id||'';st.slots=st.slots.filter(s=>{const n=s.pl.length;s.pl=s.pl.filter(ok);return s.mode==='sug'||s.pl.length||!n});if(!st.def.pl.length&&st.playlists[0])st.def.pl=[st.playlists[0].id]}const f=t=>t?.uri?.startsWith('demo:');st.sugs=st.sugs.filter(s=>!f(s.t));st.recent=st.recent.filter(x=>!f(x.t));if(f(st.cur?.t))st.cur=null;if(f(st.lock?.t))st.lock=null}
let saveT,sale=true;const save=()=>{sale=true;if(TELE)return;clearTimeout(saveT);saveT=setTimeout(()=>{try{localStorage.setItem(KEY,JSON.stringify(st))}catch{toast("La mémoire de la tablette est pleine : supprime une playlist.")}},150)};
function mix(p){p.order=p.tracks.map((_,i)=>i);if(p.shuffle)for(let i=p.order.length-1;i>0;i--){const j=Math.random()*(i+1)|0;[p.order[i],p.order[j]]=[p.order[j],p.order[i]]}return p}

/* ---------- Règles ---------- */
const norm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[(\[](feat|ft|with|avec|remaster|\d{4} remaster)[^)\]]*[)\]]/g,'').replace(/ - .*(remaster|radio edit|single version).*/,'').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const cles=new WeakMap,key=t=>{let k=cles.get(t);if(!k)cles.set(t,k=norm(t.title)+'|'+norm(t.artists[0]));return k};
/* Reconnaît la même chanson d'un catalogue ou d'un album à l'autre. « 5.5.5 (feat. X) » vaut « 555 », mais un live ou un remix reste à part. */
const VERSION=/\b(live|remix|mix|bootleg|acoustic|acoustique|piano|instrumental|karaoke|sped up|slowed|nightcore|demo|extended|reprise|cover|a cappella|orchestral)\b/;
const empreintes=new Map;
function empreinte(t){const id=t.title+'|'+t.artists.join('|');let e=empreintes.get(id);if(e)return e;
 const plat=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase(),colle=s=>plat(s).replace(/[^\p{L}\p{N}]+/gu,''),brut=plat(t.title).replace(/\s(feat|ft)\b\.?[^)\]]*$/,'');
 const bouts=[...brut.matchAll(/[(\[]([^)\]]*)[)\]]/g)].map(x=>x[1]),tiret=brut.replace(/[(\[][^)\]]*[)\]]/g,' ').split(/\s[-–]\s/),extra=[...bouts,...tiret.slice(1)].filter(x=>!/^\s*(feat|ft|with|avec)\b/.test(x)&&!/radio (edit|mix)|single version|album version|remaster/.test(x));
 const v=extra.filter(x=>VERSION.test(x)||/\b(part|pt|partie|vol)\b|^\s*\d{1,2}\s*$/.test(x)).map(colle).sort().join('+'),base=colle(tiret[0])||colle(t.title);
 e={base,v,a:new Set(t.artists.flatMap(a=>[a,...a.split(/\s*(?:,|&|\+|\/|\bfeat\b\.?|\bft\b\.?|\bx\b)\s*/i)]).map(colle).filter(Boolean))};if(empreintes.size>4000)empreintes.clear();empreintes.set(id,e);return e}
const meme=(a,b)=>{if(a===b||(a.isrc&&a.isrc===b.isrc))return true;const x=empreinte(a),y=empreinte(b);return x.base===y.base&&x.v===y.v&&[...x.a].some(n=>y.a.has(n))};
const hasArtist=(t,k)=>t.artists.some(a=>norm(a)===k)||(/\b(feat|ft)\b/i.test(t.title)&&(' '+String(t.title).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/^.*?\b(feat|ft)\b/,'').replace(/[^\p{L}\p{N}]+/gu,' ')+' ').includes(' '+k+' '));
const hit=(t,mode)=>st.rules.some(r=>r.mode===mode&&(r.type==='track'?r.k===key(t):hasArtist(t,r.k)));
const banned=t=>hit(t,'ban')||(st.opt.noExplicit&&t.explicit)||(st.opt.maxMin>0&&t.ms>st.opt.maxMin*6e4);
function addRule(type,mode,t,artist){const k=type==='track'?key(t):norm(artist||t.artists[0]);if(!k||k==='|')return;st.rules=st.rules.filter(r=>!(r.type===type&&r.k===k));st.rules.unshift({id:uid(),type,mode,k,label:type==='track'?t.title+', '+t.artists.join(', '):(artist||t.artists[0])});
 if(mode==='ban')st.sugs=st.sugs.filter(s=>!banned(s.t));save()}

/* ---------- Programmation ---------- */
const mins=s=>{const[h,m]=s.split(':');return h*60+ +m};
function slotOn(s,d){const m=d.getHours()*60+d.getMinutes(),day=(d.getDay()+6)%7,a=mins(s.a),b=mins(s.b);return a<b?s.days.includes(day)&&m>=a&&m<b:(s.days.includes(day)&&m>=a)||(s.days.includes((day+6)%7)&&m<b)}
function program(now){if(st.over&&st.over.until>now)return{...st.over,end:hm(st.over.until)};const s=st.slots.find(s=>slotOn(s,new Date(now)));return s?{...s,end:s.b}:{...st.def,name:'',end:''}}
const isPrio=s=>s.prio||hit(s.t,'prio');
const ranked=l=>l.filter(s=>s.ok&&!banned(s.t)).sort((x,y)=>!!y.next-!!x.next||isPrio(y)-isPrio(x)||(st.opt.votes?y.votes-x.votes:0)||x.at-y.at);
function fromPl(c,ids,now){const pls=ids.map(i=>st.playlists.find(p=>p.id===i)).filter(p=>p?.tracks.length);if(!pls.length)return;const last=c.recent[0]?.k;
 /* Les votes avancent un morceau dans sa playlist, sans changer la place laissée aux suggestions. */
 const pris=new Set([...(c.file||[]),...(c.rdv||[]),...(c.exclu||[])].map(x=>key(x.t)));
 if(st.opt.votes&&Object.keys(c.plv).length){let b;for(const p of pls)for(const t of p.tracks){const k=key(t),v=c.plv[k];if(v&&(!b||v.n>b.v.n||(v.n===b.v.n&&v.at<b.v.at))&&!t.dead&&!banned(t)&&k!==last&&!pris.has(k)&&!c.recent.some(r=>r.k===k&&r.at>now-st.opt.gap*6e4))b={t,k,v,p}}
  if(b){delete c.plv[b.k];return{t:b.t,src:b.p.name,v:b.v.n}}}
 for(const relax of[0,1])for(let j=0;j<pls.length;j++){const p=pls[(c.turn+j)%pls.length],n=p.tracks.length,o=p.order;
  for(let i=0;i<n;i++){const at=((c.pos[p.id]||0)+i)%n,t=p.tracks[o[at]],k=t&&key(t);if(!t||t.dead||banned(t)||pris.has(k)||(k===last&&n>1))continue;if(!relax&&c.recent.some(r=>r.k===k&&r.at>now-st.opt.gap*6e4))continue;
   c.pos[p.id]=at+1;c.turn++;return{t,src:p.name}}}}
/* Choisit le prochain morceau. Même code pour la vraie lecture et pour l'aperçu de la file. */
const rdvPret=(r,now)=>r.at<=now+(r.exact?8e3:9e4)&&r.at>now-108e5;
function take(c,now){const m=program(now),s=ranked(c.sugs)[0],ok=(it)=>{c.recent.unshift({k:key(it.t),at:now,t:it.t,who:it.who,src:it.src});c.recent.length=Math.min(c.recent.length,150);return it},
 sug=()=>{c.sugs=c.sugs.filter(x=>x.id!==s.id);c.since=0;return ok({t:s.t,who:s.who||'',src:'Suggestion',sug:1})};
 /* D'abord ce que l'admin a fixé : une heure précise, puis sa file. */
 const r0=c.rdv.filter(r=>rdvPret(r,now)&&!banned(r.t)).sort((a,b)=>a.at-b.at)[0];if(r0){c.rdv=c.rdv.filter(r=>r!==r0);return ok({t:r0.t,who:'',src:'Programmé',rdv:r0.id})}
 while(c.file.length){const f=c.file[0];c.file=c.file.slice(1);if(!f.t.dead&&!banned(f.t))return ok({t:f.t,who:f.who,src:f.src,sug:f.sug,file:f.id,main:f.main})}
 if(s&&(s.next||m.mode==='sug'||(m.mode==='mix'&&c.since>=(isPrio(s)?1:m.n))))return sug();
 let p=m.mode==='sug'?null:fromPl(c,m.pl,now);if(p){c.since++;return ok(p)}
 if(s&&m.mode==='mix')return sug();
 p=fromPl(c,[st.fallback],now)||fromPl(c,st.playlists.map(p=>p.id),now);if(p){c.since++;return ok(p)}
 if(s)return sug();
 const r=[...c.recent].reverse().find(r=>r.t&&!r.t.dead&&!banned(r.t));return r?ok({t:r.t,src:'Déjà passé'}):null}
/* Fige les n prochains morceaux dans la file, pour pouvoir les déplacer. */
function fige(n){if(!st.file.length||!st.avant)st.avant={pos:{...st.pos},turn:st.turn,since:st.since};let at=Date.now()+(st.cur?st.cur.t.ms-progress():0)+st.file.reduce((s,f)=>s+f.t.ms,0);
 while(st.file.length<n){const c={sugs:st.sugs,pos:st.pos,plv:st.plv,turn:st.turn,since:st.since,recent:[...st.recent],file:[],rdv:[],exclu:[...st.file,...st.rdv,...(st.lock?[st.lock]:[])]},v={};for(const s of st.sugs)v[key(s.t)]=s.votes;const it=take(c,at);if(!it||st.file.some(f=>key(f.t)===key(it.t)))break;
  Object.assign(st,{sugs:c.sugs,turn:c.turn,since:c.since});st.file.push({id:uid(),t:it.t,who:it.who||'',src:it.src,sug:it.sug,v:v[key(it.t)]});at+=it.t.ms}}
const libres=()=>preview(40).filter(i=>!i.verrou&&!i.rdv);
/* Coupe l'aperçu à l'heure d'un morceau programmé « pile ». */
const coupe=(c,de,fin)=>{const x=c.rdv.filter(r=>r.exact&&r.at>de&&r.at<fin).sort((a,b)=>a.at-b.at)[0];return x?x.at:fin};
function preview(n){const c={file:[...st.file],rdv:[...st.rdv],sugs:[...st.sugs],pos:{...st.pos},plv:{...st.plv},turn:st.turn,since:st.since,recent:[...st.recent]},out=[];const X=mixS()*1e3;let at=Date.now()+(st.cur?Math.max(0,st.cur.t.ms-progress()-X):0);
 at=coupe(c,Date.now(),at);if(st.lock){out.push({...st.lock,at,verrou:1});at=coupe(c,at,at+st.lock.t.ms-X)}
 while(out.length<n){const it=take(c,at);if(!it)break;out.push({...it,at});at=coupe(c,at,at+Math.max(1e3,(it.t.ms||2e5)-X))}return out}
function suggest(t,who,qui='ici'){if(banned(t))return"Ce morceau n'est pas disponible ici.";if(running&&st.cur&&meme(st.cur.t,t))return'Il passe en ce moment !';if(st.lock&&meme(st.lock.t,t))return'Il passe juste après !';
 const s=st.sugs.find(s=>meme(s.t,t));if(s)return st.opt.votes?vote(s,qui):'Déjà dans la file !';if(st.file.some(f=>meme(f.t,t))||st.rdv.some(r=>meme(r.t,t)))return'Déjà dans la file !';if(qui!=='ici'&&st.sugs.filter(s=>s.qui===qui).length>=st.opt.maxInv)return`Tu as déjà ${s_(st.opt.maxInv,'chanson')} en attente. Laisse-${st.opt.maxInv>1?'les':'la'} passer d’abord.`;
 const r=st.recent.find(r=>r.t&&meme(r.t,t)&&r.at>Date.now()-st.opt.gap*6e4);if(r)return'Déjà passé à '+hm(r.at)+'. Réessaie plus tard.';
 st.sugs.push({id:uid(),t,who:who||'',...(qui!=='ici'&&{qui}),votes:1,at:Date.now(),ok:!st.opt.moderate});save();return st.opt.moderate?'Suggestion envoyée. Elle attend une validation.':'C’est ajouté !'}
/* Retrouve une chanson dans la playlist du moment, même écrite autrement. */
const index=new Map;function dansPl(t){if(!st.opt.votes)return null;const m=program(Date.now());if(m.mode==='sug')return null;const e=empreinte(t);
 for(const id of m.pl){const p=st.playlists.find(p=>p.id===id);if(!p)continue;let x=index.get(id);if(!x||x.tr!==p.tracks||x.n!==p.tracks.length){x={tr:p.tracks,n:p.tracks.length,m:new Map};for(const u of p.tracks){const f=empreinte(u),k=f.base+'|'+f.v;x.m.has(k)?x.m.get(k).push(u):x.m.set(k,[u])}index.set(id,x)}
  const u=x.m.get(e.base+'|'+e.v)?.find(u=>!u.dead&&meme(u,t));if(u)return u}return null}
const nbVoix=t=>st.plv[key(t)]?.n||0;
function votePl(t,qui='ici'){const k=key(t),vk=qui+'|'+k;if(st.file.some(f=>key(f.t)===k)||st.rdv.some(r=>key(r.t)===k))return'Sa place est déjà fixée.';if(running&&st.cur&&meme(st.cur.t,t))return'Elle passe en ce moment !';if(st.lock&&meme(st.lock.t,t))return'Elle passe juste après !';const r=st.recent.find(r=>r.k===k&&r.at>Date.now()-st.opt.gap*6e4);if(r)return'Déjà passée à '+hm(r.at)+'. Réessaie plus tard.';
 if(Date.now()-(voted[vk]||0)<(qui==='ici'?3e4:6e5))return'Vote déjà compté.';voted[vk]=Date.now();const v=st.plv[k];st.plv[k]={n:(v?.n||0)+1,at:v?.at||Date.now()};save();return'+1 pour '+t.title}
const voted={};function vote(s,qui='ici'){const vk=qui+'|'+s.id;if(Date.now()-(voted[vk]||0)<(qui==='ici'?3e4:6e5))return'Vote déjà compté.';voted[vk]=Date.now();s.votes++;save();return'+1 pour '+s.t.title}

/* ---------- Spotify ---------- */
const TK='lejuke_tok',REDIR=NATIF?'lejuke://callback':location.origin+location.pathname,SCOPES='streaming user-read-email user-read-private user-read-playback-state user-modify-playback-state user-read-currently-playing playlist-read-private playlist-read-collaborative user-library-read';
let tok=null;try{tok=JSON.parse(localStorage.getItem(TK))}catch{}
const setTok=t=>{tok=t;try{t?localStorage.setItem(TK,JSON.stringify(t)):localStorage.removeItem(TK)}catch{}};
const b64=b=>btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
async function login(){if(!crypto.subtle)return toast('Il faut ouvrir l’appli en https pour connecter Spotify.');const v=b64(crypto.getRandomValues(new Uint8Array(48))),s=uid()+uid();try{localStorage.setItem('pk',JSON.stringify({v,s}))}catch{return toast('Le navigateur bloque la connexion. Ouvre la version installée.')}
 const c=b64(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(v)));clearTimeout(saveT);try{localStorage.setItem(KEY,JSON.stringify(st))}catch{}
 const url='https://accounts.spotify.com/authorize?'+new URLSearchParams({client_id:st.clientId,response_type:'code',redirect_uri:REDIR,scope:SCOPES,state:s,code_challenge_method:'S256',code_challenge:c});NATIF?NATIF.ouvrir(url):location.href=url}
async function tokenReq(o){const r=await fetch('https://accounts.spotify.com/api/token',{method:'POST',body:new URLSearchParams({client_id:st.clientId,...o})}),j=await r.json().catch(()=>({}));if(!r.ok){if(j.error==='invalid_grant'&&o.grant_type==='refresh_token')setTok(null);throw Error('La connexion Spotify a expiré. Reconnecte-la dans Réglages.')}setTok({a:j.access_token,r:j.refresh_token||tok?.r,x:Date.now()+(j.expires_in-60)*1e3})}
async function callback(){const u=new URLSearchParams(location.search);if(!u.get('code')&&!u.get('error'))return;history.replaceState(null,'',location.pathname);let p;try{p=JSON.parse(localStorage.getItem('pk'));localStorage.removeItem('pk')}catch{}
 if(!p)return;if(u.get('error')||p.s!==u.get('state'))return toast('Connexion Spotify annulée.');
 try{await tokenReq({grant_type:'authorization_code',code:u.get('code'),redirect_uri:REDIR,code_verifier:p.v});st.cur=st.lock=null;st.sugs=st.sugs.filter(s=>!isDemo(s.t));st.recent=st.recent.filter(r=>!isDemo(r.t));toast('Spotify est connecté.')}catch(e){toast(e.message)}}
const isDemo=t=>t?.uri?.startsWith('demo:');
let refreshing;async function bearer(){if(!tok)throw Error('Spotify n’est pas connecté.');if(tok.x<Date.now()){refreshing??=tokenReq({grant_type:'refresh_token',refresh_token:tok.r}).finally(()=>refreshing=null);await refreshing}return tok.a}
/* Heure depuis laquelle Spotify est injoignable, ou 0. */
/* Spotify compte les demandes. Quand il dit d'attendre, on n'envoie plus rien avant l'heure donnée, même après un redémarrage. */
let coupure=0;let waitUntil=0;try{const x=JSON.parse(localStorage.getItem('lejuke_attente'));if(x?.id===st.clientId)waitUntil=Math.min(+x.t||0,Date.now()+1728e5)}catch{}
const bloc=()=>TELE?(H.bloc||0):waitUntil>Date.now()?waitUntil:0;
const quandBloc=t=>{const d=new Date(t+59e3),j=new Date;return(d.toDateString()===j.toDateString()?'':'demain ')+'à '+d.toLocaleTimeString('fr-FR',{hour:'2-digit',minute:'2-digit'})};
const pauseSp=()=>{const t=bloc();return Object.assign(Error(t-Date.now()<9e4?'Spotify demande une petite pause. Ça repart tout seul.':'Trop de demandes envoyées à Spotify. Reprise '+quandBloc(t)+'.'),{soft:1,bloc:1})};
function attendSp(s){waitUntil=Date.now()+Math.max(1,s)*1e3;try{localStorage.setItem('lejuke_attente',JSON.stringify({t:waitUntil,id:st.clientId}))}catch{}}
async function api(m,path,body,again){if(Date.now()<waitUntil)throw pauseSp();let r;try{r=await fetch('https://api.spotify.com/v1'+path,{method:m,headers:{Authorization:'Bearer '+await bearer(),...(body&&{'Content-Type':'application/json'})},body:body&&JSON.stringify(body)})}catch(e){if(!(e instanceof TypeError))throw e;coupure||=Date.now();throw Object.assign(Error('Internet est coupé.'),{soft:1,reseau:1})}coupure=0;
 if(r.status===401&&!again){tok.x=0;return api(m,path,body,1)}if(r.status===429){attendSp(+r.headers.get('Retry-After')||30);throw pauseSp()}
 const x=await r.text();let j=null;try{j=x&&JSON.parse(x)}catch{}
 if(!r.ok)throw Object.assign(Error((r.status===404&&(appId=null),r.status===404)?'Appareil ou contenu introuvable sur Spotify.':r.status===403?'Spotify refuse : il faut un compte Premium, autorisé dans ton appli Spotify.':'Erreur Spotify '+r.status+(j?.error?.message?' : '+j.error.message:'')),{status:r.status,soft:r.status>=500});return j}
const spT=t=>({uri:t.uri,isrc:t.external_ids?.isrc,title:t.name,artists:t.artists.map(a=>a.name),album:t.album?.name,img:(t.album?.images||[]).at(-2)?.url||t.album?.images?.[0]?.url,ms:t.duration_ms,explicit:t.explicit});
/* Deezer ne joue que dans l'appli Android, quand il est activé et que la tablette n'est pas bloquée. */
let dzMem=0,dzQuand=0;const dzLa=()=>{if(Date.now()-dzQuand>8e3){dzMem=NATIF.installe('deezer.android.app');dzQuand=Date.now()}return dzMem};
const deezerOK=()=>!!(NATIF&&st.opt.deezer&&st.device==='sdk'&&!kiosk&&dzLa()),reel=()=>TELE?!!H.reel:!!tok||deezerOK(),aSp=()=>TELE?!!H.tok:!!tok;let H={};
const dzT=t=>({dz:t.id,isrc:t.isrc,title:t.title,artists:[t.artist.name],album:t.album?.title,img:t.album?.cover_medium,ms:t.duration*1e3,explicit:!!t.explicit_lyrics});
const nus=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase(),FAUX=/karaoke|tribute|made famous|in the style of|originally performed|8d audio|sped up|slowed|nightcore|lullaby|ringtone|instrumental version|cover version/;
const memo=new Map;
/* Morceaux déjà retrouvés sur Spotify : gardés d'une soirée à l'autre, pour ne pas les redemander. */
let uris=new Map;try{uris=new Map(JSON.parse(localStorage.getItem('lejuke_uris'))||[])}catch{}
let urT;function retiensUri(t){const k=key(t);uris.delete(k);uris.set(k,[t.uri,t.ms,t.img||'']);while(uris.size>1500)uris.delete(uris.keys().next().value);clearTimeout(urT);urT=setTimeout(()=>{try{localStorage.setItem('lejuke_uris',JSON.stringify([...uris]))}catch{uris.clear()}},2e3)}
async function spSearch(q,n=10,o=0){const j=await api('GET','/search?'+new URLSearchParams({q,type:'track',limit:n,offset:o}));return j.tracks.items.filter(Boolean).map(spT)}
/* Interroge les deux catalogues, fusionne les doublons (code ISRC, sinon titre + artiste) et classe. */
async function search(q){if(TELE)return envoie('cherche',[q]);if(reel()||NATIF){const mq=norm(q),m=memo.get(mq);if(m)return m;
  const R=await Promise.allSettled([tok?spSearch(q):[],jsonp('https://api.deezer.com/search?limit=40&q='+encodeURIComponent(q)).then(j=>j.data.filter(t=>t.readable!==false).map(dzT))]);
  if(R.every(r=>r.status==='rejected'))throw R[0].reason;const L=R.map(r=>r.value||[]),out=[],nq=norm(q),mots=nq.split(' '),faux=FAUX.test(nus(q));
  const add=(t,rang)=>{const e=out.find(e=>meme(e.t,t));if(!e)return out.push({t,s:1/(6+rang)});e.s+=1/(6+rang);const mieux=(t.uri&&!e.t.uri)||(st.opt.noExplicit&&e.t.explicit&&!t.explicit&&(t.uri||!e.t.uri));if(mieux)e.t={...t,dz:t.dz||e.t.dz,isrc:t.isrc||e.t.isrc};else if(t.dz&&!e.t.dz)e.t.dz=t.dz};
  L[0].forEach(add);L[1].forEach(add);
  for(const e of out){const ti=norm(e.t.title),ar=norm(e.t.artists.join(' ')),tout=' '+ti+' '+ar+' ';if(mots.every(m=>tout.includes(' '+m)))e.s+=.15;if(ti===nq||ar===nq||ti+' '+ar===nq||ar+' '+ti===nq)e.s+=.12;if(!faux&&FAUX.test(nus(e.t.title+' '+e.t.artists+' '+(e.t.album||''))))e.s-=1}
  const f=out.sort((a,b)=>b.s-a.s).map(e=>e.t).slice(0,25);if(R.every(r=>r.status==='fulfilled')){if(memo.size>300)memo.delete(memo.keys().next().value);memo.set(mq,f)}return f}
 {const n=norm(q);return DEMO.filter(t=>norm(t.title+' '+t.artists).includes(n))}}
/* Spotify d'abord, car il enchaîne sans quitter l'appli. Deezer seulement si le morceau n'existe que là. */
const proche=(x,t)=>{const a=norm(x.title),b=norm(t.title),ar=t.artists.map(norm);return(a===b||a.startsWith(b+' ')||b.startsWith(a+' '))&&x.artists.some(n=>ar.includes(norm(n)))&&!(FAUX.test(nus(x.title))&&!FAUX.test(nus(t.title)))};
async function resolve(t){const parDz=()=>t.dz&&deezerOK()&&!(t.noDz>Date.now()-864e5);if(!t.uri&&tok){const u=uris.get(key(t));if(u){t.uri=u[0];t.ms=u[1]||t.ms;t.img||=u[2];delete t.dead}}
 if(tok&&bloc()&&parDz())return'dz';if(t.uri&&!isDemo(t))return'sp';
 if(tok&&!(t.noSp>Date.now()-6048e5)){let r=t.isrc?await spSearch('isrc:'+t.isrc):[];if(!r.length)r=(await spSearch(t.title.replace(/[(\[].*/,'')+' '+t.artists[0])).filter(x=>proche(x,t)).sort((a,b)=>Math.abs(a.ms-t.ms)-Math.abs(b.ms-t.ms));
  if(r.length){const f=r[0];t.uri=f.uri;t.ms=f.ms;t.img=f.img||t.img;t.explicit=f.explicit||t.explicit;t.artists=[...new Set([...t.artists,...f.artists])];delete t.dead;retiensUri(t);return'sp'}t.noSp=Date.now()}
 if(parDz())return'dz';if(!t.dz)t.dead=1;throw Object.assign(Error('introuvable'),{nomatch:1})}
let sdk,sdkId,sdkErr='';function loadSdk(){if(NATIF||!tok||sdk||$('#sdkjs'))return;window.onSpotifyWebPlaybackSDKReady=()=>{sdk=new Spotify.Player({name:'Le Juke (cette tablette)',getOAuthToken:cb=>bearer().then(cb,()=>{}),volume:1});
  sdk.addListener('ready',e=>{sdkId=e.device_id;sdkErr='';draw()});sdk.addListener('not_ready',()=>{sdkId=null});
  for(const[k,m]of[['initialization_error','Ce navigateur ne peut pas jouer Spotify. Choisis un autre appareil dans Réglages.'],['authentication_error','Reconnecte Spotify dans Réglages.'],['account_error','Il faut un compte Spotify Premium.']])sdk.addListener(k,()=>{sdkErr=m;draw()});sdk.connect()};
 const s=document.createElement('script');s.id='sdkjs';s.src='https://sdk.scdn.co/spotify-player.js';s.onerror=()=>{sdkErr='Le lecteur Spotify ne s’est pas chargé.';s.remove()};document.head.append(s)}
const tel=d=>d.id&&!d.is_restricted&&/tablet|smartphone/i.test(d.type);
/* Où sort le son : 'sdk' désigne la tablette elle-même (son appli Spotify), sinon l'appareil Spotify choisi. On ne devine jamais entre plusieurs téléphones. */
let appId,ouvertA=0,extVol=null;const listeDev=async()=>(await api('GET','/me/player/devices')).devices.filter(d=>d.id&&!d.is_restricted);
const lesMiens=l=>{const x=l.filter(d=>d.id===st.iciId);if(x.length)return x;const n=[st.ici,NATIF?.nom?.(),NATIF?.modele?.()].filter(Boolean).map(norm);return l.filter(d=>tel(d)&&n.includes(norm(d.name)))};
async function trouve(){let l=await listeDev();
 if(st.device!=='sdk'){const d=l.find(d=>d.id===st.device)||l.find(d=>d.name===st.sortie);if(!d)throw Object.assign(Error(`« ${st.sortie||'La sortie choisie'} » n’est plus joignable. Rallume-la, ou choisis où sort le son.`),{code:'son'});st.device=d.id;extVol=d.supports_volume===false?null:d.volume_percent??null;return appId=d.id}
 let m=lesMiens(l);if(m.length===1)return appId=m[0].id;const avant=new Set(l.map(d=>d.id));
 if(Date.now()-ouvertA>6e4){ouvertA=Date.now();if(!NATIF.spotify())throw Error("Installe l'appli Spotify sur la tablette et connecte-la au même compte.");await dors(7e3);l=await listeDev();m=lesMiens(l);if(m.length===1)return appId=m[0].id;
  /* L'appareil apparu quand on a ouvert Spotify ici est forcément le nôtre. */
  const neufs=l.filter(d=>tel(d)&&!avant.has(d.id));if(!m.length&&neufs.length===1){st.ici=neufs[0].name;st.iciId=neufs[0].id;return appId=neufs[0].id}}
 if(l.some(tel))throw Object.assign(Error('Dis-moi d’abord où doit sortir le son.'),{code:'ici'});
 throw Error("Ouvre l'appli Spotify sur la tablette, puis reviens ici et relance.")}
async function dev(){if(st.device==='sdk'&&!NATIF){if(!sdkId)throw Object.assign(Error(sdkErr||'Le lecteur Spotify démarre. Réessaie dans quelques secondes.'),{soft:!sdkErr});return'?device_id='+sdkId}return'?device_id='+encodeURIComponent(appId||await trouve())}

/* ---------- Import de playlists ---------- */
function jsonp(url){return new Promise((ok,no)=>{const n='dz'+uid(),s=document.createElement('script'),end=()=>{clearTimeout(t);delete window[n];s.remove()},t=setTimeout(()=>{end();no(Error('Deezer ne répond pas.'))},12e3);window[n]=j=>{end();j.error?no(Error('Playlist Deezer introuvable ou privée.')):ok(j)};s.onerror=()=>{end();no(Error('Deezer n’est pas joignable depuis cette version de l’appli.'))};s.src=url+(url.includes('?')?'&':'?')+'output=jsonp&callback='+n;document.head.append(s)})}
/* Un lien court (bouton Partager) ne dit pas ce qu'il contient : l'appli Android suit ses redirections. */
const attend={};window.rep=(id,u)=>{attend[id]?.(u);delete attend[id]};
const suivre=u=>new Promise((ok,no)=>{if(!NATIF?.suivre)return no(Error('Les liens courts marchent seulement dans l’appli Android.'));const id=uid();attend[id]=ok;setTimeout(()=>{if(attend[id]){delete attend[id];no(Error('Ce lien ne répond pas. Vérifie la connexion internet.'))}},15e3);NATIF.suivre(u,id)});
/* Comprend un texte partagé, un lien long ou court. Renvoie {from,type,id} ou null si c'est un simple nom. */
async function lisLien(txt){const lit=s=>{let m;try{s=decodeURIComponent(s)}catch{}
   if(m=s.match(/(playlist|profile|user)\/(\d+)/))return{from:'deezer',type:m[1]==='playlist'?'playlist':'profil',id:m[2]};
   if(m=s.match(/playlist[/:]([A-Za-z0-9]{16,})/))return{from:'spotify',type:'playlist',id:m[1]};
   if(/(track|album|artist|episode|show)[/:]\w+/.test(s))throw Error('Ce lien n’est pas une playlist. Ouvre la playlist, puis partage-la.')};
 const direct=lit(txt);if(direct)return direct;const u=txt.match(/https?:\/\/\S+/)?.[0]||(/^[\w.-]+\.\w{2,}\/\S+$/.test(txt)?'https://'+txt:'');if(!u)return null;
 const f=await suivre(u);if(!f)throw Error('Ce lien ne mène pas à une playlist. Cherche-la plutôt par son nom.');return lit(f)||(()=>{throw Error('Ce lien ne mène pas à une playlist. Cherche-la plutôt par son nom.')})()}
async function chargePl(p,avance=()=>{},max=2000){const tracks=[];
 if(p.from==='deezer'){const b='https://api.deezer.com/playlist/'+p.id,h=await jsonp(b+'?limit=1'),n=Math.min(h.nb_tracks||0,max);for(let i=0;i<n;i+=100){const j=await jsonp(b+'/tracks?limit=100&index='+i);if(!j.data?.length)break;tracks.push(...j.data.map(dzT));avance(tracks.length,n)}return{name:h.title,from:'deezer',ref:p.id,img:h.picture_medium,total:h.nb_tracks,tracks}}
 if(!tok)throw Error('Connecte d’abord Spotify dans Réglages.');const aime=p.id==='likes',h=aime?{name:'Titres likés'}:await api('GET','/playlists/'+p.id);for(let i=0;i<max;i+=50){const j=await api('GET',`${aime?'/me/tracks':'/playlists/'+p.id+'/items'}?limit=50&offset=${i}`).catch(e=>{if(aime&&(e.status===403||e.status===401))throw Error('Spotify n’a pas encore donné accès à tes titres likés. Dans Réglages, déconnecte puis reconnecte Spotify.');throw e});tracks.push(...j.items.map(x=>x.item||x.track).filter(t=>t?.type==='track'&&!t.is_local).map(spT));avance(tracks.length,j.total);if(!j.next)break}
 return{name:h.name,from:'spotify',ref:p.id,img:h.images?.[0]?.url,total:h.tracks?.total??h.items?.total,tracks}}
/* Met à jour une playlist sans casser la lecture : ce qui est déjà passé reste passé, les nouveautés se glissent dans la suite. */
function fusionne(p,n){const place=new Map(p.tracks.map((t,i)=>[key(t),i])),neuf=[],trs=n.tracks.map((t,i)=>{const j=place.get(key(t));if(j==null){neuf.push(i);return t}return p.tracks[j]});
 const nv=new Map(trs.map((t,i)=>[key(t),i])),ou=st.pos[p.id]||0,faits=p.order.slice(0,ou).map(i=>nv.get(key(p.tracks[i]))).filter(i=>i!=null),reste=p.order.slice(ou).map(i=>nv.get(key(p.tracks[i]))).filter(i=>i!=null);
 if(p.shuffle){for(const i of neuf)reste.splice(Math.random()*(reste.length+1)|0,0,i);const o=[...new Set([...faits,...reste])];p.order=[...o,...trs.map((_,i)=>i).filter(i=>!o.includes(i))];st.pos[p.id]=Math.min(faits.length,p.order.length)}
 else{const der=p.tracks[p.order[ou-1]];p.order=trs.map((_,i)=>i);const i=der?nv.get(key(der)):null;st.pos[p.id]=i!=null?i+1:Math.min(ou,trs.length)}
 p.tracks=trs;if(!p.renommee)p.name=n.name;p.img=n.img||p.img;p.maj=Date.now();return neuf.length}
const dzP=(p,w)=>({from:'deezer',id:String(p.id),name:p.title,n:p.nb_tracks,img:p.picture_medium,who:p.user?.name||p.creator?.name||w||''}),spP=p=>({from:'spotify',id:p.id,name:p.name,n:(p.items||p.tracks)?.total,img:p.images?.[0]?.url,who:p.owner?.display_name||''});
async function cherchePl(q){const R=await Promise.allSettled([jsonp('https://api.deezer.com/search/playlist?limit=15&q='+encodeURIComponent(q)).then(j=>j.data.map(p=>dzP(p))),tok?api('GET','/search?'+new URLSearchParams({q,type:'playlist',limit:10})).then(j=>j.playlists.items.filter(Boolean).map(spP)):[]]);
 if(R.every(r=>r.status==='rejected'))throw R[0].reason;const[a,b]=R.map(r=>r.value||[]),o=[];for(let i=0;i<Math.max(a.length,b.length);i++){if(a[i])o.push(a[i]);if(b[i])o.push(b[i])}return o}
const profilDz=async id=>(await jsonp(`https://api.deezer.com/user/${id}/playlists?limit=100`)).data.map(p=>dzP(p));

/* ---------- Lecture ---------- */
let running=false,paused=false,busy=false,pos=0,posAt=0,grace=0,speed=1,err='',errC='';
const progress=()=>st.cur?Math.min(st.cur.t.ms,pos+(running&&!paused?(Date.now()-posAt)*(isDemo(st.cur.t)?speed:1):0)):0;
const setPos=p=>{pos=p;posAt=Date.now()};
function setCur(it){st.cur={t:it.t,who:it.who,src:it.src,sug:it.sug,via:it.via};st.lock=null;setPos(0);paused=false;grace=Date.now()+7e3;err='';st.hist=[{t:it.t,who:it.who||'',src:it.src||'',at:Date.now()},...st.hist.filter((h,i)=>i||key(h.t)!==key(it.t))].slice(0,100);save();draw();clearTimeout(prepT);prepT=setTimeout(prepare,4e3)}
/* Cherche à l'avance les prochains morceaux sur Spotify, pour qu'ils s'enchaînent sans attente. */
let prepT;async function prepare(){if(!tok)return;const c=st.cur;for(const i of preview(5)){if(st.cur!==c)return;if(i.t.uri||i.t.dead)continue;try{await resolve(i.t)}catch(e){if(!e.nomatch)return}save();draw();await dors(1500)}}
async function pick(f){for(let i=0;i<12;i++){if(f&&i)throw Error('Ce morceau n’est pas disponible.');const it=f||st.lock||take(st,Date.now());if(!f)st.lock=null;if(!it)return null;if(isDemo(it.t)===reel()){it.t.dead=reel()?1:0;if(reel()||!isDemo(it.t))continue}if(banned(it.t))continue;try{if(reel())it.via=await resolve(it.t)}catch(e){if(e.nomatch)continue;if(!f)st.lock=it;throw e}if(banned(it.t))continue;return it}return null}
/* Fondu enchaîné : Spotify superpose lui-même la fin et le début, si l'option est active dans son appli. Aucune commande ne permet de la lire ou de la changer :
   on la mesure, en comparant le début réel d'un morceau à la fin prévue du précédent. st.mix.l garde les trois dernières mesures, en secondes. */
const mixS=()=>{const l=[...(st.mix?.l||[])].sort((a,b)=>a-b),m=l[l.length>>1]||0;return m>=1.5?m:0},mixVu=()=>!!st.mix?.l?.length;
function noteMix(debut){if(paused||Date.now()<grace)return;const s=(posAt-pos+st.cur.t.ms-debut)/1e3;if(s>-4&&s<14)st.mix={...st.mix,l:[...(st.mix?.l||[]),Math.max(0,Math.round(s*2)/2)].slice(-3)}}
/* Avant un morceau Deezer, on passe la main avant que Spotify n'enchaîne sur autre chose. */
const finSp=()=>Math.max(finTot(),mixS()?mixS()*1e3+2500:0);
/* Fondu du volume de la tablette : évite les coupures nettes quand on passe un morceau ou qu'on change d'appli. */
let bas=false;const siestes=new Set,dors=ms=>new Promise(r=>{const x={t:Date.now()+ms,r};siestes.add(x);setTimeout(()=>{if(siestes.delete(x))r()},ms)}),fondable=()=>!!(NATIF?.fondu&&st.opt.fondu&&st.device==='sdk');
async function baisse(ms=1200){if(bas||!fondable()||!running||paused||!st.cur||st.cur.t.ms-progress()<500)return;bas=true;NATIF.fondu(false,ms);await dors(ms+80)}
function remonte(ms=1500){if(!bas)return;bas=false;NATIF.fondu(true,ms)}
const finTot=()=>fondable()?2800:1400;
/* f : morceau imposé tout de suite. Celui déjà envoyé à Spotify reste alors le suivant. */
async function advance(f){if(busy)return false;if(sec.on&&!f){if(sec.type==='fichiers'){sec.i++;secFichier()}else NATIF.media(SP,'suivant','');return}busy=true;const garde=f&&st.lock;try{
  if(!f&&tok&&st.lock?.queued&&st.cur?.via!=='dz'){const l=st.lock;await baisse();await api('POST','/me/player/next'+await dev());if(banned(l.t)){st.lock=null}else{setCur(l);return}}
  const it=await pick(f);if(!it){running=false;err=reel()?'Aucun morceau à jouer. Ajoute une playlist.':'Aucun morceau à jouer. Ajoute une playlist ou lève une interdiction.';return}
  await baisse(f?450:1200);const av=st.cur?.via;try{if(it.via==='dz'){if(tok&&av!=='dz')await api('PUT','/me/player/pause'+await dev()).catch(()=>{});dz={t0:Date.now(),vu:0,essai:0};if(!NATIF.deezer(String(it.t.dz)))throw Error("Impossible d'ouvrir l'appli Deezer.")}
   else if(it.via==='sp'){if(av==='dz')NATIF.media('deezer.android.app','pause','');await api('PUT','/me/player/play'+await dev(),{uris:[it.t.uri]})}}catch(e){if(!f)st.lock=it;throw e}
  setCur(it);if(garde)st.lock=garde;if(f)st.recent.unshift({k:key(it.t),at:Date.now(),t:it.t,who:it.who,src:it.src})}catch(e){if(garde)st.lock=garde;err=e.message;errC=e.code||'';grace=Date.now()+5e3}finally{busy=false;if(st.cur?.via!=='dz'||err)setTimeout(remonte,300);save();draw()}}
async function start(){try{sdk?.activateElement?.()}catch{}running=true;err=errC='';wake();if(tok&&st.cur&&st.cur.via!=='dz'){try{const p=await api('GET','/me/player');if(p?.is_playing&&same(p.item,st.cur.t)){setPos(p.progress_ms);draw();return}}catch{}}
 st.cur=null;if(st.lock)st.lock.queued=false;await advance();if(err&&!st.cur)running=false;draw()}
async function toggle(){if(!running)return start();if(sec.on){paused=!paused;sec.type==='fichiers'?NATIF.pauseLocal(paused):NATIF.media(SP,paused?'pause':'play','');setPos(progress());draw();return}const etait=paused;try{if(etait){if(fondable()&&!bas){bas=true;NATIF.fondu(false,0)}}else await baisse(700);if(st.cur?.via==='dz')NATIF.media('deezer.android.app',paused?'play':'pause','');else if(st.cur?.via==='sp')await api('PUT','/me/player/'+(paused?'play':'pause')+await dev());const p=progress();paused=!paused;setPos(p);grace=Date.now()+4e3}catch(e){err=e.message}setTimeout(()=>remonte(etait?1200:0),etait?250:600);draw()}
const same=(i,t)=>!!i&&(i.uri===t.uri||key(spT(i))===key(t));
/* Suit l'appli Deezer grâce à l'accès aux notifications : position, titre, fin du morceau. */
let dz={};async function suitDz(){const t=st.cur.t,e=JSON.parse(NATIF.etat('deezer.android.app')),age=Date.now()-dz.t0;
 if(!e.acces){if(age>3500)remonte();if(age>t.ms+6e3)await advance();return}
 const a=norm(e.titre),b=norm(t.title),bon=a&&(a===b||a.startsWith(b)||b.startsWith(a));
 if(bon&&(e.joue||dz.vu)){if(e.joue){dz.vu=1;remonte()}paused=!e.joue;setPos(Math.max(0,e.pos));if(e.joue?t.ms-e.pos<finTot():e.pos>t.ms-3e3)await advance();return}
 if(dz.vu)return await advance();
 if(age>6e3&&!dz.essai){dz.essai=1;NATIF.media('deezer.android.app',bon?'play':'cherche',t.title+' '+t.artists[0]);return}
 if(age>18e3){t.noDz=Date.now();toast("Deezer n'a pas lancé « "+t.title+" ». On passe au suivant.");await advance()}else setPos(0)}
/* Quand interroger Spotify ? L'état de son appli se lit sur la tablette, sans rien demander à Internet : tant qu'il colle, on ne demande presque rien.
   Sans cet accès, une fois toutes les 20 s, et de plus près quand un morceau va finir. */
const seuilSp=()=>Math.min(3e4,1e4+st.cur.t.ms/3);let vuT={},ecarts=0;
function localSp(){if(st.device!=='sdk'||!NATIF?.etat)return null;const e=lit(NATIF.etat(SP));return e.acces&&e.titre?e:null}
const colle=e=>e.titre===(vuT.k===key(st.cur.t)?vuT.t:st.cur.t.title)&&!!e.joue===!paused&&(paused||Math.abs(e.pos-progress())<5e3);
function doitVoir(left,dep,e){const ok=e&&colle(e);if(ok)ecarts=0;if(!paused&&!st.lock?.queued&&left<seuilSp())return dep>4e3;if(ok)return dep>12e4;if(e&&ecarts<2)return dep>3e3;
 if(paused)return dep>3e4;return dep>(left<(mixVu()?mixS()*1e3+1500:13e3)?3e3:2e4)}
let polling=false,lastPoll=0;async function poll(){if(polling||busy)return;polling=true;lastPoll=Date.now();try{const p=await api('GET','/me/player');if(busy)return;if(st.device!=='sdk'&&p?.device)extVol=p.device.supports_volume===false?null:p.device.volume_percent??null;
  if(!p||!p.item){if(Date.now()>grace&&!paused)await advance();return}
  const back=st.lock?.queued&&st.cur&&same(p.item,st.lock.t)&&(!same(p.item,st.cur.t)||p.progress_ms<pos-1e4);
  if(back){const l=st.lock;noteMix(Date.now()-p.progress_ms);setCur(l);setPos(p.progress_ms);if(banned(l.t))await advance();return}
  if(st.cur&&same(p.item,st.cur.t)){err='';const l=localSp();if(l){if(colle(l))ecarts=0;else ecarts=Math.min(4,ecarts+1);vuT={k:key(st.cur.t),t:l.titre}}if(!p.is_playing){if(Date.now()>grace){if(!paused&&(p.progress_ms===0||p.progress_ms>st.cur.t.ms-3e3))return await advance();paused=true}}else if(Date.now()>grace-4e3)paused=false;
    setPos(p.progress_ms);if(p.is_playing&&!st.lock?.queued&&st.cur.t.ms-p.progress_ms<seuilSp()){busy=true;try{const it=await pick();if(it){st.lock=it;if(it.via==='sp')await api('POST','/me/player/queue'+await dev()+'&uri='+encodeURIComponent(it.t.uri));it.queued=it.via==='sp';save()}}finally{busy=false}}}
  else if(Date.now()>grace&&!paused){if(st.lock)st.lock.queued=false;await advance()}
 }catch(e){if(!e.soft)err=e.message}finally{polling=false;draw()}}
let lock;async function wake(){try{lock=await navigator.wakeLock?.request('screen')}catch{}}
document.addEventListener('visibilitychange',()=>{if(!document.hidden){if(running)wake();draw()}});
/* Le battement de la notification prend le relais si la page est ralentie en arrière-plan. */
let bouT=0;window.battement=()=>{const n=Date.now();for(const x of siestes)if(x.t<=n){siestes.delete(x);x.r()}if(n-bouT>850)boucle()};
function boucle(){bouT=Date.now();if(TELE)return tick();veille();if(sec.on){secBoucle();return tick()}secVeille();if(st.fin&&st.fin<=Date.now()){st.fin=0;save();if(running&&!paused)toggle()}
 if(running&&!busy&&!paused){const x=st.rdv.find(r=>r.exact&&r.at<=Date.now()+(fondable()?1300:200)&&r.at>Date.now()-6e5);if(x&&!banned(x.t)){st.rdv=st.rdv.filter(r=>r!==x);advance({t:x.t,who:'',src:'Programmé'})}}
 if(st.rdv.some(r=>r.at<Date.now()-108e5)){st.rdv=st.rdv.filter(r=>r.at>=Date.now()-108e5);save()}
 if(running&&!busy){const c=st.cur,left=c?c.t.ms-progress():0;if(!c){if(Date.now()>grace)advance()}else if(c.via==='dz')suitDz();else if(c.via==='sp'){if(!paused&&st.lock&&!st.lock.queued&&left<finSp())advance();else if(Date.now()>grace-3e3&&doitVoir(left,Date.now()-lastPoll,localSp()))poll()}else if(!paused&&left<=0)advance()}
 if(st.over&&st.over.until<Date.now()){st.over=null;save()}tick()}
setInterval(()=>{if(Date.now()-bouT>850)boucle()},1000);

