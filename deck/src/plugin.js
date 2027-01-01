/* Le Juke sur Stream Deck. L'extension parle directement à la tablette : elle marche même si la fenêtre du PC est fermée.
   Elle lit l'association faite par le PC, dessine chaque touche, et n'envoie que des commandes connues. */
import {readFileSync,existsSync} from 'node:fs';
import {join,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawn} from 'node:child_process';
import http from 'node:http';
import net from 'node:net';
import {initWasm,Resvg} from '@resvg/resvg-wasm';
const ICI=dirname(fileURLToPath(import.meta.url)),dors=ms=>new Promise(r=>setTimeout(r,ms));
const DOSSIER=join(process.env.LEJUKE_DIR||process.env.APPDATA||join(process.env.HOME||'.','.config'),'Le Juke');
const EXE=join(process.env.LOCALAPPDATA||'','Programs','Le Juke','Le Juke.exe');
const PRIVEE=process.env.LEJUKE_ESSAI?/^127\.0\.0\.\d+:\d+$/:/^(10\.\d+|192\.168|172\.(1[6-9]|2\d|3[01]))\.\d+\.\d+:\d{2,5}$/;

/* ---------- Liaison avec la tablette ---------- */
let J=null,S={},H={},v=0,rates=0,pret=false,lu=0,volL=0,volA=0;
function lisAssoc(){lu=Date.now();let j=null;try{j=JSON.parse(readFileSync(join(DOSSIER,'pc.json'),'utf8')).joueur}catch{}if(!j||!PRIVEE.test(j.h)||!/^[0-9a-f]{36}$/.test(j.dj)){J=null;pret=false;return}if(!J||J.dj!==j.dj||J.h!==j.h){if(!J||J.dj!==j.dj){S={};v=0;pret=false}J=j;rates=0}}
const requete=(h,chemin,corps,ms)=>new Promise((ok,no)=>{const[a,p]=h.split(':'),b=corps&&Buffer.from(JSON.stringify(corps)),r=http.request({host:a,port:+p,path:chemin,method:b?'POST':'GET',headers:b?{'Content-Type':'application/json','Content-Length':b.length}:{},timeout:ms},x=>{const l=[];x.on('data',d=>l.push(d));x.on('end',()=>{try{x.statusCode===200?ok(JSON.parse(Buffer.concat(l).toString('utf8'))):no(Error('code '+x.statusCode))}catch(e){no(e)}});x.on('error',no)});r.on('timeout',()=>r.destroy(Error('délai')));r.on('error',no);r.end(b)});
async function demande(c,...a){if(!J)throw Error('pas associé');const o=await requete(J.h,'/api',{c,a,d:J.dj,v},c==='etat'?7e3:3e4);
  if(!(o.v<v)&&o.s){v=o.v;Object.assign(S,o.s)}if(o.h){H=o.h;H.recu=Date.now();if(Date.now()-volA<1500&&H.vol!=null)H.vol=volL}if(o.code==='assoc'){pret=false;throw Object.assign(Error(o.e),{code:'assoc'})}rates=0;pret=!!o.h;if(o.e)throw Object.assign(Error(o.e),{code:o.code});return o.r}
/* La tablette a changé d'adresse : on la cherche à son numéro, sur le même réseau. */
let cherche=false;async function retrouve(){if(cherche||!J?.id||process.env.LEJUKE_ESSAI)return;cherche=true;const base=J.h.replace(/\d+:\d+$/,''),id=J.id;try{await Promise.all(Array.from({length:254},(_,i)=>(async()=>{const h=base+(i+1);await new Promise((ok,no)=>{const s=net.connect({host:h,port:8765,timeout:1500},()=>{s.destroy();ok()});s.on('error',no);s.on('timeout',()=>{s.destroy();no()})});const c=await requete(h+':8765','/juke',null,3e3);if(c.id===id&&J)J={...J,h:h+':8765'}})().catch(()=>{})))}finally{cherche=false}}
async function suit(){for(;;){if(touches.size){if(!J||rates%5===4)lisAssoc();if(J)try{await demande('etat')}catch(e){if(e.code!=='assoc')rates++;if(rates>3)pret=false;if(rates%20===12)retrouve()}nouvelles();dessineTout()}else if(Date.now()-lu>3e4)lisAssoc();await dors(pret?900:rates||!J&&touches.size?2500:250)}}

/* ---------- Dessin des touches ---------- */
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';').replace(/[\u0000-\u0008\u000b-\u001f]/g,'');
const polices=['texte.ttf','gras.ttf','titre.ttf'].map(f=>new Uint8Array(readFileSync(join(ICI,f))));
const C={fond:'#0a0d14',plan:'#1a2130',encre:'#f4f5f7',doux:'#aab1bf',rouge:'#e02440',vert:'#3fae7a'};
const LARG={i:.25,l:.25,j:.26,f:.33,t:.35,r:.38,' ':.25,'’':.22,"'":.22,'.':.25,',':.25,I:.27,m:.86,w:.78,M:.88,W:.98};
const large=(s,t)=>[...s].reduce((n,c)=>n+(LARG[c]??(c===c.toUpperCase()&&/\p{L}/u.test(c)?.68:.56)),0)*t;
function coupe(s,t,l,max){const m=String(s||'').split(/\s+/),r=[''];for(const x of m){const y=(r.at(-1)+' '+x).trim();if(large(y,t)<=l||!r.at(-1))r[r.length-1]=y;else if(r.length<max)r.push(x);else{r[r.length-1]+='…';break}}return r.map(x=>{let y=x;while(large(y,t)>l&&y.length>2)y=y.replace(/…$/,'').slice(0,-1)+'…';return y})}
const txt=(s,y,t,o={})=>`<text x="72" y="${y}" font-family="${o.f||'Instrument Sans'}" font-weight="${o.g?600:400}" font-size="${t}" fill="${o.c||C.encre}" text-anchor="middle">${esc(s)}</text>`;
const lignes=(s,bas,t,max,o={})=>{const l=coupe(s,t,128,max);return l.map((x,i)=>txt(x,bas-(l.length-1-i)*t*1.12,t,o)).join('')};
const IC={lire:'<path d="M54 42v60l48-30z" fill="#fff"/>',pause:'<path d="M54 44h13v56H54zM77 44h13v56H77z" fill="#fff"/>',suiv:'<path d="M46 44v56l42-28z" fill="#fff"/><path d="M92 44h9v56h-9z" fill="#fff"/>',prec:'<path d="M98 44v56L56 72z" fill="#fff"/><path d="M43 44h9v56h-9z" fill="#fff"/>',
 son:'<path d="M40 60v24h16l20 17V43L56 60z" fill="#fff"/>',onde:'<path d="M88 58a20 20 0 0 1 0 28M99 48a34 34 0 0 1 0 48" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round"/>',croix:'<path d="m90 60 24 24m0-24L90 84" stroke="#fff" stroke-width="8" stroke-linecap="round"/>',note:'<g fill="none" stroke="#6d7689" stroke-width="7" stroke-linejoin="round"><path d="M58 90V46l36-8v44"/><circle cx="49" cy="90" r="9"/><circle cx="85" cy="82" r="9"/></g>',ok:'<path d="m44 72 20 20 38-42" fill="none" stroke="#fff" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"/>',non:'<path d="m50 50 44 44m0-44L50 94" stroke="#fff" stroke-width="12" stroke-linecap="round"/>',undo:'<path d="M60 44 44 60l16 16M46 60h34a19 19 0 0 1 0 38H62" fill="none" stroke="#fff" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/>',plus:'<g fill="#fff"><circle cx="46" cy="66" r="8"/><circle cx="72" cy="66" r="8"/><circle cx="98" cy="66" r="8"/></g>',retour:'<path d="M84 42 54 70l30 28" fill="none" stroke="#fff" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/>'};
const haut=(p,e=.8)=>`<g transform="translate(${72-72*e} ${58-72*e}) scale(${e})">${p}</g>`;
const fond=(c=C.plan)=>`<defs><radialGradient id="g" cx=".3" cy=".15" r="1"><stop offset="0" stop-color="${c===C.plan?'#39445c':c}"/><stop offset=".75" stop-color="${c===C.plan?'#151b28':c}"/></radialGradient></defs><rect width="144" height="144" fill="url(#g)"/>`;
const pochettes=new Map;function pochette(u){if(!/^https:\/\/[\w.-]+\.(scdn\.co|dzcdn\.net|spotifycdn\.com)\//.test(u||'')&&!process.env.LEJUKE_ESSAI)return'';if(!u)return'';const x=pochettes.get(u);if(x!==undefined)return x;pochettes.set(u,'');if(pochettes.size>80)pochettes.delete(pochettes.keys().next().value);
 fetch(u,{signal:AbortSignal.timeout(8e3)}).then(async r=>{const t=r.headers.get('content-type')||'';if(!r.ok||!/^image\/(jpeg|png|webp)/.test(t))return;const b=Buffer.from(await r.arrayBuffer());if(b.length<3e6){pochettes.set(u,`data:${t.split(';')[0]};base64,${b.toString('base64')}`);dessineTout()}},()=>{});return''}
const image=u=>{const d=pochette(u);return d?`<image href="${d}" width="144" height="144" preserveAspectRatio="xMidYMid slice"/><defs><linearGradient id="o" x2="0" y2="1"><stop offset=".15" stop-color="#05070b" stop-opacity=".2"/><stop offset=".95" stop-color="#05070b" stop-opacity=".93"/></linearGradient></defs><rect width="144" height="144" fill="url(#o)"/>`:fond()};
const cle=t=>t?t.title+'|'+t.artists?.[0]:'';
const propre=t=>t&&typeof t.title==='string'&&t.title&&Array.isArray(t.artists)&&t.artists[0]?{title:t.title.slice(0,200),artists:t.artists.slice(0,8).map(String),ms:+t.ms||18e4,...(t.explicit&&{explicit:true}),...(t.uri&&{uri:t.uri}),...(t.dz&&{dz:t.dz}),...(t.isrc&&{isrc:t.isrc}),...(t.img&&{img:t.img})}:null;
const attente=()=>(S.sugs||[]).filter(s=>!s.ok);
const trouve=(l,r)=>(l||[]).find(x=>x.id===r?.id)||(l||[]).find(x=>r?.nom&&x.name===r.nom);
const actifPl=p=>{const m=S.over&&S.over.until>Date.now()?S.over:S.def;return!!H.running&&!S.over?.amb&&m?.mode!=='sug'&&m?.pl?.includes(p.id)};
const progres=()=>{const c=S.cur;if(!c?.t?.ms)return 0;return Math.min(1,((H.pos||0)+(H.running&&!H.paused?Date.now()-(H.recu||0):0))/c.t.ms)};
const VUES={
 sug(k){const l=attente(),s=l[0];if(k.fait)return fond(k.fait==='ok'?C.vert:C.rouge)+haut(IC[k.fait==='ok'?'ok':'non'],.9)+txt(k.fait==='ok'?'Acceptée':'Refusée',126,23,{g:1});
  if(!s)return fond()+haut(IC.note,.9)+(S.opt?.moderate===false?lignes('Validation coupée',126,20,2,{c:C.doux}):lignes('Aucune suggestion',128,20,2,{c:C.doux}));
  if(k.long)return fond(C.rouge)+haut(IC.non,.8)+lignes('Lâche pour refuser',128,21,2,{g:1});
  const cl=Math.floor(Date.now()/800)%2;return image(s.t.img)+lignes(s.t.title,s.who?110:128,23,2,{g:1})+(s.who?txt(coupe(s.who,18,124,1)[0],131,18,{c:'#d5dae3'}):'')+`<rect x="4" y="4" width="136" height="136" rx="16" fill="none" stroke="${cl?C.rouge:'#fff'}" stroke-width="8"/>`+(l.length>1?`<circle cx="116" cy="28" r="19" fill="${C.rouge}"/><text x="116" y="36" font-family="Instrument Sans" font-weight="600" font-size="22" fill="#fff" text-anchor="middle">${Math.min(99,l.length)}</text>`:'')},
 lecture(){const c=S.cur,on=H.running&&!H.paused;if(!c||!H.running)return fond()+haut(IC.lire)+txt('Lancer',124,22,{g:1});return image(c.t.img)+haut(on?IC.pause:IC.lire,.72)+lignes(c.t.title,122,20,1,{g:1})+`<rect x="12" y="131" width="120" height="5" rx="2.5" fill="#fff" fill-opacity=".3"/><rect x="12" y="131" width="${Math.max(5,120*progres())}" height="5" rx="2.5" fill="#fff"/>`},
 suiv:()=>fond()+haut(IC.suiv)+txt('Suivant',124,22,{g:1}),prec:()=>fond()+haut(IC.prec)+txt('Précédent',124,22,{g:1}),
 volp:()=>fond()+haut(IC.son+IC.onde)+txt(H.vol==null?'Volume +':'+  '+H.vol+' %',124,22,{g:1}),volm:()=>fond()+haut(IC.son)+txt(H.vol==null?'Volume −':'−  '+H.vol+' %',124,22,{g:1}),
 urgence:()=>H.muet?fond(Math.floor(Date.now()/800)%2?C.rouge:'#8f1729')+haut(IC.son+IC.croix)+txt('Remettre',124,22,{g:1}):fond()+haut(IC.son+IC.croix)+txt('Couper',124,22,{g:1}),
 annuler:()=>fond()+haut(IC.undo)+(H.undo?lignes('Annuler',124,22,1,{g:1}):txt('Rien à annuler',124,18,{c:C.doux})),
 plus:()=>fond()+haut(IC.plus)+txt('Plus',118,24,{g:1}),retour:()=>fond()+haut(IC.retour)+txt('Retour',124,22,{g:1}),
 pageAmb:()=>fond()+lignes('Ambiances',80,24,1,{f:'Bodoni Moda'}),pagePl:()=>fond()+lignes('Playlists',80,24,1,{f:'Bodoni Moda'}),suite:()=>fond()+haut(IC.suiv)+txt('La suite',124,22,{g:1}),
 ambiance(k,r){const a=r.a||trouve(S.amb,r);if(!a)return fond()+lignes(r.nom?'« '+r.nom+' » absente':'Choisis une ambiance',90,20,3,{c:C.doux});const on=S.over?.amb===a.id&&S.over.until>Date.now(),l=coupe(a.name,30,126,3),vide=a.mode!=='sug'&&!a.pl?.length;return fond(on?C.rouge:C.plan)+l.map((x,i)=>txt(x,(on||vide?70:84)+(i-(l.length-1)/2)*33,30,{f:'Bodoni Moda'})).join('')+(on?txt('En cours',124,19,{g:1}):vide?txt('À régler',124,18,{c:C.doux}):'')},
 playlist(k,r){const p=r.p||trouve(S.playlists,r);if(!p)return fond()+lignes(r.nom?'« '+r.nom+' » absente':'Choisis une playlist',90,20,3,{c:C.doux});return image(p.img||p.tracks?.[0]?.img)+lignes(p.name,126,23,2,{g:1})+(actifPl(p)?`<rect x="4" y="4" width="136" height="136" rx="16" fill="none" stroke="${C.rouge}" stroke-width="8"/>`:'')},
 /* Un morceau choisi d'avance : appui, il part ; appui long, il passe juste après. */
 morceau(k,r){const t=propre(r.morceau);if(!t)return fond()+lignes('Choisis un morceau',90,20,3,{c:C.doux});if(k.fait)return fond(C.vert)+haut(IC[k.fait==='ok'?'ok':'suiv'],.9)+txt(k.fait==='ok'?'C’est parti':'Juste après',126,22,{g:1});if(k.long)return fond(C.vert)+haut(IC.suiv,.8)+lignes('Lâche : juste après',128,21,2,{g:1});const on=H.running&&cle(S.cur?.t)===cle(t);return image(t.img)+lignes(t.title,110,22,2,{g:1})+txt(coupe(t.artists[0],17,124,1)[0],131,17,{c:'#d5dae3'})+(on?`<rect x="4" y="4" width="136" height="136" rx="16" fill="none" stroke="${C.rouge}" stroke-width="8"/>`:'')},
 vide:()=>`<rect width="144" height="144" fill="${C.fond}"/>`};
const PANNE=()=>!J?fond()+haut(IC.note,.8)+lignes('Ouvre Le Juke sur le PC',122,20,2,{g:1}):fond()+haut(IC.note,.8)+lignes(rates>3?'Tablette introuvable':'Connexion…',122,20,2,{g:1,c:C.doux});

/* ---------- Touches ---------- */
const touches=new Map;/* contexte -> {t: type, r: réglages, x, y, ap: appareil} */
const ecran={};let tailles={};const SIX=6;
const page=k=>ecran[k.ap]??={p:'home',n:0,at:0};
/* Action unique : chaque case sait ce qu'elle montre selon sa place et la page ouverte. */
function role(k){if(k.t!=='auto')return{t:k.t,...k.r};const col=tailles[k.ap]?.columns||3,i=k.y*col+k.x,e=page(k),liste=(l,f)=>{const places=[...touches.values()].filter(x=>x.t==='auto'&&x.ap===k.ap).map(x=>x.y*col+x.x).sort((a,b)=>a-b).slice(0,SIX),i=places.indexOf(k.y*col+k.x),n=places.length-1;if(i<0)return{t:'vide'};if(i===n)return{t:'retour'};const long=l.length>n&&n>1,pas=long?n-1:n,tot=Math.ceil(l.length/pas);if(long&&i===n-1)return{t:'suite',tot};const x=l[(e.n%Math.max(1,tot))*pas+i];return x?f(x):{t:'vide'}};
 if(e.p==='amb')return liste(S.amb||[],a=>({t:'ambiance',a}));if(e.p==='pl')return liste((S.playlists||[]).filter(p=>p.tracks?.length),p=>({t:'playlist',p}));
 return{t:(e.p==='plus'?['prec','urgence','annuler','pageAmb','pagePl','retour']:['sug','lecture','suiv','volm','volp','plus'])[i]||(e.p==='home'?['prec','urgence','annuler','pageAmb','pagePl'][i-SIX]:null)||'vide'}}
let file=Promise.resolve();function rend(svg){const r=new Resvg(`<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="144" height="144" viewBox="0 0 144 144">${svg}</svg>`,{font:{fontBuffers:polices,defaultFontFamily:'Instrument Sans'}});const p=r.render(),b=p.asPng();p.free();r.free();return'data:image/png;base64,'+Buffer.from(b).toString('base64')}
function dessine(c){const k=touches.get(c);if(!k)return;const r=role(k);let svg;try{svg=!pret&&r.t!=='vide'?PANNE():VUES[r.t](k,r)}catch{svg=PANNE()}if(k.vu===svg)return;k.vu=svg;try{envoie({event:'setImage',context:c,payload:{image:rend(svg),target:0}})}catch(e){note('dessin : '+e.message)}}
const dessineTout=()=>{for(const c of touches.keys())dessine(c)};
/* Une nouvelle suggestion ramène la page principale, sauf si on est en train de s'en servir. */
let connues=new Set;function nouvelles(){const l=attente().map(s=>s.id),neuve=l.some(i=>!connues.has(i));connues=new Set(l);const n=Date.now();for(const a in ecran){const e=ecran[a];if(e.p!=='home'&&((neuve&&n-e.at>4e3)||n-e.at>2e4))ecran[a]={p:'home',n:0,at:n}}}
const va=(k,p)=>{ecran[k.ap]={p,n:0,at:Date.now()};for(const[c,x]of touches)if(x.ap===k.ap)dessine(c)};
async function appui(c,k,r,long){const e=page(k);e.at=Date.now();
 if(!pret){if(!J&&existsSync(EXE)){spawn(EXE,{detached:true,stdio:'ignore'}).unref();return}lisAssoc();throw Error('hors ligne')}
 switch(r.t){
 case'sug':{const s=k.cible;k.cible=null;if(!s)return;k.fait=long?'non':'ok';dessine(c);S.sugs=S.sugs.filter(x=>x.id!==s);setTimeout(()=>{k.fait='';dessine(c)},1100);return demande('sugAct',s,long?'del':'okay')}
 case'lecture':if(H.running)H={...H,pos:progres()*(S.cur?.t?.ms||0),recu:Date.now(),paused:!H.paused};dessine(c);return demande('lecture','toggle');
 case'suiv':return demande('lecture','skip');case'prec':return demande('precedent');
 case'urgence':H={...H,muet:!H.muet};dessine(c);return demande('urgence');case'annuler':return H.undo?demande('annuler'):undefined;
 case'ambiance':{const a=r.a||trouve(S.amb,r);if(!a)throw Error('absente');return demande(S.over?.amb===a.id?'over':'ambiance',S.over?.amb===a.id?null:a.id)}
 case'playlist':{const p=r.p||trouve(S.playlists,r);if(!p)throw Error('absente');return demande('lirePl',p.id)}
 case'morceau':{const t=propre(r.morceau);if(!t)throw Error('aucun morceau choisi');k.fait=long?'apres':'ok';dessine(c);setTimeout(()=>{k.fait='';dessine(c)},1400);try{return await demande(long?'ensuite':'maintenant',t)}catch(x){k.fait='';throw x}}
 case'plus':return va(k,'plus');case'pageAmb':return va(k,'amb');case'pagePl':return va(k,'pl');case'retour':return va(k,e.p==='plus'?'home':'plus');case'suite':e.n++;for(const x of touches.keys())dessine(x)}}
/* Volume : un appui fait 5 %, garder appuyé continue. */
let volT=null;async function volume(s){if(H.vol==null)throw Error('pas de volume');H={...H,vol:Math.max(0,Math.min(100,H.vol+s*5))};volL=H.vol;volA=Date.now();dessineTout();clearTimeout(volT);volT=setTimeout(()=>demande('volume',H.vol,true).catch(()=>{}),180)}

/* ---------- Stream Deck ---------- */
let ws;const arg=n=>process.argv[process.argv.indexOf(n)+1],envoie=o=>{if(ws?.readyState===1)ws.send(JSON.stringify(o))},note=m=>envoie({event:'logMessage',payload:{message:String(m)}});
const TYPE=a=>a.split('.').pop();
const rate=(c,e)=>{note(e?.message||e);envoie({event:'showAlert',context:c})};
const ECOUTE={
 willAppear(m){const p=m.payload,k={t:TYPE(m.action),r:p.settings||{},x:p.coordinates?.column||0,y:p.coordinates?.row||0,ap:m.device};touches.set(m.context,k);envoie({event:'setTitle',context:m.context,payload:{title:'',target:0}});if(!J)lisAssoc();dessine(m.context)},
 willDisappear(m){const k=touches.get(m.context);clearTimeout(k?.tl);clearInterval(k?.rep);touches.delete(m.context)},
 didReceiveSettings(m){const k=touches.get(m.context);if(k){k.r=m.payload.settings||{};dessine(m.context)}},
 deviceDidConnect(m){tailles[m.device]=m.deviceInfo?.size},
 keyDown(m){const c=m.context,k=touches.get(c);if(!k)return;const r=k.role=role(k);k.long=false;
  if(r.t==='sug'&&pret){k.cible=attente()[0]?.id||null;if(k.cible)k.tl=setTimeout(()=>{k.long=true;dessine(c)},600)}
  else if(r.t==='morceau'&&pret&&propre(r.morceau))k.tl=setTimeout(()=>{k.long=true;dessine(c)},600);
  else if((r.t==='volp'||r.t==='volm')&&pret){const s=r.t==='volp'?1:-1;page(k).at=Date.now();volume(s).catch(e=>rate(c,e));k.rep=setInterval(()=>volume(s).catch(()=>{}),260)}},
 keyUp(m){const c=m.context,k=touches.get(c);if(!k?.role)return;clearTimeout(k.tl);clearInterval(k.rep);const r=k.role,l=k.long;k.long=false;k.role=null;if((r.t==='volp'||r.t==='volm')&&pret)return;appui(c,k,r,l).then(()=>demande('etat').catch(()=>{}),e=>rate(c,e)).finally(dessineTout)},
 propertyInspectorDidAppear(m){choix(m)},sendToPlugin(m){const q=m.payload?.q;if(typeof q==='string')cherchePour(m,q.trim().slice(0,80));else choix(m)}};
const dit=(m,payload)=>envoie({event:'sendToPropertyInspector',context:m.context,action:m.action,payload});
async function cherchePour(m,q){if(!q)return;try{if(!pret)throw Error('La tablette ne répond pas. Ouvre Le Juke dessus, puis réessaie.');dit(m,{q,l:((await demande('cherche',q))||[]).map(propre).filter(Boolean).slice(0,12)})}catch(e){dit(m,{q,l:[],e:e.message})}}
const choix=m=>envoie({event:'sendToPropertyInspector',context:m.context,action:m.action,payload:{pret,cours:propre(S.cur?.t),ambiances:(S.amb||[]).map(a=>({id:a.id,nom:a.name})),playlists:(S.playlists||[]).map(a=>({id:a.id,nom:a.name}))}});
await initWasm(readFileSync(join(ICI,'resvg.wasm')));
try{for(const d of JSON.parse(arg('-info')).devices||[])tailles[d.id]=d.size}catch{}
lisAssoc();ws=new WebSocket('ws://127.0.0.1:'+arg('-port'));
ws.onopen=()=>{ws.send(JSON.stringify({event:arg('-registerEvent'),uuid:arg('-pluginUUID')}));suit()};
ws.onmessage=e=>{let m;try{m=JSON.parse(e.data)}catch{return}try{ECOUTE[m.event]?.(m)}catch(x){note(x.message)}};
ws.onclose=()=>process.exit(0);
/* Le clignotement et la barre de progression avancent entre deux nouvelles de la tablette. */
setInterval(()=>{if(pret)dessineTout()},400);
process.on('unhandledRejection',e=>note('erreur : '+(e?.message||e)));
