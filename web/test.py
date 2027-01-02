"""Teste l'interface avec un faux Spotify, un faux Deezer et un faux pont Android.
pip install playwright && playwright install chromium && python test.py"""
import json,re,asyncio,glob,base64
from playwright.sync_api import sync_playwright
fonts=''
html=open('index.html').read()
import sys,os
T={'width':1180,'height':820};M={'width':390,'height':800};VP=T;D=os.environ.get('CAPTURES')
with sync_playwright() as p:
    b=p.chromium.launch(args=['--disable-web-security','--disable-features=LocalNetworkAccessChecks,PrivateNetworkAccessRespectPreflightResults,BlockInsecurePrivateNetworkRequests'])
    def page(spot=None,init=None,**k):
        c=b.new_context(viewport=VP,has_touch=True,locale='fr-FR',**k);pg=c.new_page();errs=[]
        pg.set_default_timeout(4000);pg.on('pageerror',lambda e:errs.append(str(e)))
        def r(rt):
            u=rt.request.url
            if '/f/' in u:return rt.fulfill(path='f/'+u.split('/')[-1],content_type='font/woff2')
            if u.startswith('https://juke.test/'):return rt.fulfill(body=html,content_type='text/html')
            if 'fonts.googleapis' in u:return rt.fulfill(body=fonts,content_type='text/css')
            if spot:return spot(rt)
            rt.abort()
        pg.route('**/*',r)
        if init:pg.add_init_script(init)
        pg.goto('https://juke.test/');return pg,errs
    # ---- Spotify simulé
    pl={'uri':None,'t0':0,'dur':30000,'q':[],'log':[]};import time
    def tr(n,isrc='X'):return {'type':'track','uri':'spotify:track:'+n,'name':n,'artists':[{'name':'Art '+n}],'album':{'images':[{'url':'https://i.test/a'}]},'duration_ms':30000,'explicit':False,'external_ids':{'isrc':isrc}}
    def adv():
        while pl['uri'] and 'stop' not in pl and (time.time()-pl['t0'])*1000>30000-pl.get('mix',0)*1000:
            if pl['q']:pl['uri']=pl['q'].pop(0);pl['t0']+=30-pl.get('mix',0);pl['log'].append('enchaine')
            else:pl['uri']=None
    def spot(rt):
        rq=rt.request;u=rq.url;H={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'*'}
        if rq.method=='OPTIONS':return rt.fulfill(status=204,headers=H)
        if 'api.deezer.com' in u:
            cb=re.search(r'callback=(\w+)',u)[1]
            if '/search/playlist' in u:return rt.fulfill(body=cb+'('+json.dumps({'data':[{'id':42,'title':'Soirée Vinz','nb_tracks':3,'user':{'name':'Noé'}},{'id':43,'title':'Soirée années 80','nb_tracks':120,'user':{'name':'Lou'}}]})+')',content_type='text/javascript')
            if '/search' in u:
                A=lambda i,t,a,isrc:{'id':i,'isrc':isrc,'title':t,'artist':{'name':a},'album':{'title':'Alb'},'duration':8,'readable':True}
                return rt.fulfill(body=cb+'('+json.dumps({'data':[A(1,'Karaoke Tube','Karaoke Star','K1'),A(2,'Tube','Vrai','V1'),A(7,'Tube','vrai','V2'),A(8,'Tubé (feat. Zed)','Vraï','V3'),A(3,'Tube Rare','Inconnu','R1')]})+')',content_type='text/javascript')
            d={'title':'Soirée Vinz','nb_tracks':3} if '/tracks' not in u else {'data':[{'id':50+i,'isrc':f'I{i}','title':f'D{i}','artist':{'name':f'Art D{i}'},'album':{},'duration':30} for i in range(3)]}
            return rt.fulfill(body=f'{cb}({json.dumps(d)})',content_type='text/javascript')
        if 'raw.githubusercontent' in u:return rt.fulfill(json={'v':pl.get('ver','9.1'),'quoi':'<b>Du neuf</b>'},headers=H)
        if 'sdk.scdn' in u:return rt.fulfill(body="window.Spotify={Player:class{addListener(k,f){if(k=='ready')setTimeout(()=>f({device_id:'SDK'}),50)}connect(){}activateElement(){}disconnect(){}}};onSpotifyWebPlaybackSDKReady()",content_type='text/javascript')
        if 'api.spotify.com' not in u or pl.get('coupe'):return rt.abort()
        path=u.split('/v1')[1];adv();j=None
        if path.startswith('/search') and 'type=playlist' in path:j={'playlists':{'items':[None,{'id':'A'*22,'name':'Spot','tracks':{'total':9}}]}}
        elif path.startswith('/search'):
            m=re.search(r'isrc%3AI(\d)',path);j={'tracks':{'items':[] if m and m[1]=='1' else [tr('D'+m[1])] if m else [dict(tr('Tube','V1'),artists=[{'name':'Vrai'}])] if 'q=tube' in path and 'offset=0' in path else []}}
        elif path.startswith('/me/player/play') and not rq.post_data:pl['log'].append('reprise');pl['t0']+=time.time()-pl.pop('stop',time.time())
        elif path.startswith('/me/player/pause'):pl.setdefault('stop',time.time())
        elif path.startswith('/me/player/play'):pl.pop('stop',None);pl.update(uri=json.loads(rq.post_data)['uris'][0],t0=time.time());pl['log'].append('play '+pl['uri'][-2:]+' '+path[-6:])
        elif path.startswith('/me/player/queue'):x=re.search('uri=([^&]+)',path)[1].replace('%3A',':');pl['q'].append(x);pl['log'].append('queue '+x[-2:])
        elif path.startswith('/me/player/next'):pl.pop('stop',None);pl.update(uri=pl['q'].pop(0) if pl['q'] else pl['uri'],t0=time.time());pl['log'].append('next')
        elif path=='/me/player/devices':
            pl['dv']=pl.get('dv',0)+1;j={'devices':[] if pl['dv']==1 else [{'id':'TV','name':'Télé','type':'TV'},{'id':'PC','name':'Mon PC','type':'Computer'},*([{'id':'SAL','name':'Salon','type':'Smartphone'}] if pl.get('multi') else []),{'id':'TAB','name':'Galaxy Tab','type':'Tablet'}]}
        elif path=='/me/player' and rq.method=='PUT':pl['log'].append('sortie '+json.loads(rq.post_data)['device_ids'][0])
        elif path.startswith('/me/player/seek'):ms=int(re.search(r'position_ms=(\d+)',path)[1]);pl['t0']=time.time()-ms/1000;pl['log'].append('va '+str(ms))
        elif path.startswith('/me/tracks'):return rt.fulfill(status=403,json={'error':{'message':'scope'}},headers=H)
        elif path.startswith('/me/playlists'):j={'items':[{'id':'B'*22,'name':'Route','items':{'total':12}}]}
        elif path.startswith('/me/player/volume'):pl['log'].append('vol '+re.search(r'percent=(\d+)',path)[1])
        elif path=='/me/player':
            if pl['uri']:j={'is_playing':'stop' not in pl,'progress_ms':int((pl.get('stop',time.time())-pl['t0'])*1000),'item':tr(pl['uri'][14:])}
        rt.fulfill(status=200 if j else 204,json=j,headers=H) if j else rt.fulfill(status=204,headers=H)

    N="""window._dz=null;window._f=[];window.Natif={fondu(h,ms){_f.push([h,ms])},nom:()=>'Galaxy Tab',modele:()=>'SM-X200',spotify(){window._sp=(window._sp||0)+1;return true},spotifyReglages(){window._spr=1;return true},ouvrir(u){window._u=u;return true},verrou(b){window._v=b},installe:()=>true,dessus:()=>window._ok||false,reglage(k){window._r=k;window._ok=true},copie(t){window._c=t},
     suivre(u,id){window._l=u;setTimeout(()=>rep(id,u.includes('bon')?'deezer.com/playlist/42':''),200)},
     deezer(id){window._dz={id,t0:Date.now(),t:id=='3'?'Tube Rare':'D'+(id-50),on:true};return true},media(p,o,x){(window._m=window._m||[]).push(o);if(o=='pause'&&_dz)_dz.on=false},etat(){return JSON.stringify({acces:!!window._ok,joue:!!(_dz&&_dz.on),pos:_dz?Date.now()-_dz.t0:0,titre:_dz?_dz.t:''})}};"""
    TK="localStorage.getItem('lejuke_tok')||localStorage.setItem('lejuke_tok',JSON.stringify({a:'x',r:'y',x:Date.now()+36e5}));"
    ok=lambda n,c:(print(('ok   ' if c else 'RATE ')+n),FAIL.append(n) if not c else None)
    FAIL=[]
    for nom,VP in(() if os.environ.get('RESEAU') else (('tel',M),('tab',T))):
        pl.update(uri=None,q=[],log=[],dv=0)
        pg,errs=page(spot,N);J=pg.evaluate;t=lambda q,**k:pg.locator(q).first.tap(**k)
        def cap(n):
            pg.wait_for_timeout(450)
            if D:pg.screenshot(path=f'{D}/{nom}-{n}.png')
            w=J("Math.max(document.documentElement.scrollWidth,$('#pane').scrollWidth-$('#pane').clientWidth+innerWidth)");ok(f'{nom} {n} sans débordement',w<=VP['width'])
        cap('1-accueil');ok('pas de démo dans l’appli',J("!st.playlists.length&&!st.sugs.length"));ok('lancer bloqué sans playlist',pg.locator('[data-a=start]').is_disabled())
        t('[data-a=spdlg]');cap('2-spotify');t('[data-a=copie]');ok('adresse copiée',J('_c')=='lejuke://callback');pg.fill('#cid','abc');t('[data-a=login]');ok('client id vérifié','32' in pg.inner_text('#derr'))
        pg.fill('#cid','a'*32);t('[data-a=login]');pg.wait_for_timeout(300);ok('connexion ouverte','lejuke%3A%2F%2Fcallback' in J('_u'))
        J(TK+"tok=JSON.parse(localStorage.getItem('lejuke_tok'));shut();render()")
        t('[data-a=dzdlg]');t('[data-k=ecoute]');ok('réglage ouvert',J('_r')=='ecoute');J("document.dispatchEvent(new Event('visibilitychange'))");cap('3-deezer');t('[data-a=shut]')
        t('[data-a=versPl]');pg.fill('#plq','soirée');pg.keyboard.press('Enter');pg.wait_for_timeout(500);cap('4-playlists');ok('recherche par nom',pg.locator('[data-a=plimp]').count()==3);pg.wait_for_timeout(500);ok('morceaux et playlists ensemble',pg.locator('[data-a=jouerch]').count()>0)
        t('[data-a=plvoir]');pg.wait_for_timeout(500);cap('4b-apercu');ok('aperçu avant ajout',pg.locator('[data-a=jouevu]').count()==3 and J('!st.playlists.length'));t('[data-a=apx]')
        pg.fill('#plq','Ma playlist sur Deezer https://link.deezer.com/s/faux');pg.keyboard.press('Enter');pg.wait_for_timeout(500);ok('lien mort expliqué','ne mène pas' in pg.inner_text('#pane'))
        pg.fill('#plq','Écoute ça : https://link.deezer.com/s/bon');pg.keyboard.press('Enter');pg.wait_for_timeout(800);ok('lien court importé',J("st.playlists.length==1&&st.playlists[0].tracks.length==3&&st.def.pl[0]==st.playlists[0].id"))
        J("partage('https://www.deezer.com/fr/playlist/42')");pg.wait_for_timeout(500);ok('partage : mise à jour, pas de doublon',J("st.playlists.length==1&&tab=='cherche'"));J("CMD.plNouv('Essai')")
        J("tab='pls';render()");cap('4c-biblio');t('.grille [data-a=plopen]');cap('4d-playlist');t('[data-a=plmenu]');t('[data-a=choix]:has-text("Supprimer")');pg.wait_for_timeout(100);t('[data-a=choix]');ok('playlist supprimée',J("st.playlists.length==1"))
        J("view='guest';render()");t('[data-a=pin]')
        for r in range(2):
            for n in '1234':t(f'#pad [data-n="{n}"]')
        pg.wait_for_timeout(150);ok('code choisi deux fois',J("st.pin=='1234'"));cap('5-pret')
        t('[data-a=start]');pg.wait_for_timeout(8500);cap('T1');ok('tuto montré au premier lancement',J("D.tuto=='invite'"))
        for i in(2,3,4,5):t('[data-a=tutosuiv]');cap(f'T{i}')
        t('[data-a=tutosuiv]');pg.wait_for_timeout(300);ok('lecture lancée',J('running&&(st.cur.via=="sp"||st.cur.via=="dz")'))
        cap('6-invites');k=J("montre.at(-1).t.title");t('.voix >> nth=-1');pg.wait_for_timeout(200);ok('vote sur la playlist : '+k,J("preview(3).slice(st.lock?1:0)[0].t.title")==k and J("Object.values(st.plv)[0].n")==1);t('.voix >> nth=0');ok('un vote à la fois',J("Object.values(st.plv)[0].n")==1);cap('6b-vote');t('[data-l=tout]');cap('6c-playlist');ok('toute la playlist',pg.locator('.lv').count()==3);t('[data-l=suite]')
        t('#q');pg.fill('#q','tube');pg.wait_for_timeout(700);cap('7-recherche');ok('une seule fois',pg.locator('.strip').count()==3);ok('bon morceau en premier','Vrai' in pg.locator('.strip').first.inner_text())
        t('.strip:has-text("Inconnu")');pg.wait_for_timeout(500);cap('8-merci');ok('proposée en un appui',J("st.sugs[0].t.title=='Tube Rare'"));t('[data-a=annule]');pg.wait_for_timeout(200);ok('annulée',J("!st.sugs.length"))
        pg.fill('#q','tube');pg.wait_for_timeout(700);t('.strip:has-text("Inconnu")');pg.wait_for_timeout(500);pg.fill('#who','Lina');pg.wait_for_timeout(4700);ok('la fenêtre attend le prénom',J('dlg.open'));t('[data-a=signe]');pg.wait_for_timeout(200);ok('suggestion avec prénom',J("st.sugs[0].who=='Lina'&&st.sugs[0].t.title=='Tube Rare'"));ok('retour automatique',J("!dlg.open&&!q"))
        # touche maintenue pendant un rafraîchissement : elle doit compter
        h=J("$('.strip')._n=1");J("doigt=true;draw()");ok('écran figé sous le doigt',J("$('.strip')._n")==1);J("lache()")
        t('[data-a=admin]')
        for n in '1111':t(f'#pad [data-n="{n}"]')
        ok('mauvais code refusé',J("view=='guest'"))
        for n in '1234':t(f'#pad [data-n="{n}"]')
        pg.wait_for_timeout(200);ok('admin ouvert',J("view=='admin'"));ok('tuto admin',J("D.tuto=='admin'"));cap('T5');t('[data-a=tutoprec]');pg.wait_for_timeout(300);t('[data-t=direct]');cap('A-accueil');ok('mode simple',pg.locator('#tabs [data-t]').count()==4)
        # lecteur : appui, retour en arrière, avance, volume
        a0=J("key(st.cur.t)");t('[data-tri=file] .tap[data-a=jouevu]');pg.wait_for_timeout(1900);a1=J("key(st.cur.t)");ok('un appui lance le morceau',a1!=a0 and J('running&&!err'));t('#lbout [data-a=prec]') if nom=='tab' else J("A.prec()");pg.wait_for_timeout(2000);ok('précédent',J("key(st.cur.t)")==a0);ok('le suivant y ramène',J("st.file[0]&&key(st.file[0].t)")==a1)
        t('[data-a=plein]');pg.wait_for_timeout(300);cap('A-plein');g_=pg.locator('#plein .gliss[data-g=pos]').bounding_box();pg.mouse.move(g_['x']+5,g_['y']+20);pg.mouse.down();pg.mouse.move(g_['x']+g_['width']/2,g_['y']+20,steps=4);J('render()');pg.mouse.move(g_['x']+g_['width']*.6,g_['y']+20);pg.mouse.up();pg.wait_for_timeout(500);ok('avance dans le morceau',any(x.startswith('va ') and 15000<int(x[3:])<20000 for x in pl['log']) or J("(window._m||[]).includes('va')"))
        if J("st.cur.via=='sp'"):J("A.prec()");pg.wait_for_timeout(600);ok('précédent en plein morceau : au début',pl['log'][-1]=='va 0' and J("key(st.cur.t)")==a0)
        GE="([q,x,y])=>{const e=$(q),r=e.getBoundingClientRect(),X=r.left+60,Y=r.top+20,f=(n,a,b)=>e.dispatchEvent(new TouchEvent(n,{bubbles:true,cancelable:true,touches:n=='touchend'?[]:[new Touch({identifier:1,target:e,clientX:a,clientY:b})]}));f('touchstart',X,Y);for(let i=1;i<=5;i++)f('touchmove',X+x*i/5,Y+y*i/5);f('touchend')}"
        pg.evaluate(GE,['#ptete',0,160]);ok('tirer vers le bas ferme le lecteur',J("$('#plein').hidden"));pg.evaluate(GE,['#ltitre',0,-60]);ok('tirer vers le haut l’ouvre',not J("$('#plein').hidden"));pg.wait_for_timeout(400)
        t('[data-a=pleinx]');k0=J('key(st.cur.t)');pg.evaluate(GE,['#ltitre',-120,0]);pg.wait_for_timeout(2600);ok('glisser change de morceau',J('key(st.cur.t)')!=k0 or J('st.hist.length')>2);J("st.sugs=[];render()")
        J("tab='pls';sel=st.playlists[0].id;render()");t('.tap[data-a=jouepl] >> nth=2');pg.wait_for_timeout(1900);ok('playlist lancée depuis un morceau',J("key(st.cur.t)==key(st.playlists[0].tracks[2])"));cap('A-playlist')
        t('[data-t=reg]');cap('A-reglages');t('[data-a=mode_][data-v="0"]');ok('mode avancé',pg.locator('#tabs [data-t]').count()==6);t('[data-t=direct]');cap('A-avance')
        J("st.over=null;st.lock=null;render()");t('.row .pts');cap('B-menu');t('[data-a=shut]')
        t('[data-a=now]');cap('C-moment');t('[data-v=mix]');t('[data-a=freq][data-v="1"]');t('[data-a=edok]');ok('moment lancé',J("st.over.mode=='mix'&&st.over.n==4"));t('[data-a=overstop]');ok('moment arrêté',J('st.over===null'))
        t('[data-t=prog]');t('[data-a=slot]');pg.fill('#sn','Heure des invités');t('.jours [data-i="0"]');ok('nom gardé en changeant de jour',pg.input_value('#sn')=='Heure des invités');cap('D-editeur');t('[data-a=edok]');ok('créneau enregistré',J("st.slots.length==1&&st.slots[0].days.length==6"));cap('E-programme')
        t('.row[data-a=slot]');t('[data-a=slotdel]');ok('créneau supprimé',J('st.slots.length==0'))
        t('[data-t=regles]');t('[data-a=regle][data-m=ban][data-t=artist]');pg.fill('#fq','inconnu');pg.wait_for_timeout(700);cap('F-interdire');t('#fr .row');ok('artiste interdit, suggestion retirée',J("st.rules.length==1&&!st.sugs.some(s=>s.t.artists[0]=='Inconnu')"));cap('G-regles');t('[data-a=ruledel]')
        for i in range(25):
            for x in('[data-t=direct]','[data-a=now]','[data-a=edok]','[data-a=overstop]','[data-t=prog]'):t(x)
        ok('125 touches rapides, aucune perdue',J("tab=='prog'&&!st.over"))
        t('[data-t=reg]');cap('H-reglages');ok('mise à jour signalée',pg.locator('#tabs .point').count()==1 and pg.locator('#pane b b').count()==0 and '<b>Du neuf' in pg.inner_text('#pane'));t('[data-a=majprend]');cap('H-maj');t('[data-a=majgo]');ok('téléchargement',J('_u')=='https://github.com/WaltXplorer/le-juke/raw/main/Le-Juke.apk');pl['ver']=J('VERSION_APP');J('verifie()');pg.wait_for_timeout(300);ok('à jour',J("maj.etat=='ajour'") and pg.locator('#tabs .point').count()==0);pl['ver']='9.1';t('[data-a=verrou]');ok('blocage',J('_v===true'));t('[data-a=verrou]')
        pg.wait_for_timeout(1500);pl['q'].clear();pl['t0']=time.time();J("async()=>{setPos(0);st.lock=null;st.playlists[0].tracks[1].noDz=Date.now();await CMD.ensuite({dz:3,title:'Tube Rare',artists:['Inconnu'],ms:8000})}");J('_f.length=0');t('[data-a=skip]');pg.wait_for_timeout(3900);ok('relais Deezer',J("st.cur.via=='dz'&&_dz.id=='3'"));pg.wait_for_timeout(7500);ok('volume baissé puis remonté '+str(J('_f')),J("_f.length>=4&&_f.every((x,i)=>x[0]===!!(i%2))"));ok('retour à Spotify',J("st.cur.via=='sp'&&_m.includes('pause')"))
        # fondu enchaîné : Spotify superpose, Le Juke le mesure et n'y touche pas
        if nom=='tab':
            J("st.mix={l:[]};st.opt.deezer=false;view='admin';tab='direct';render()");ok('fondu proposé',pg.locator('#pane [data-a=mixdlg]').count()==1);t('#pane [data-a=mixdlg]');cap('K-fondu');t('[data-a=mixouvre]');ok('ouvre Spotify',J('_spr')==1);t('[data-a=mixfait]');ok('mesure en attente',J('st.mix.vu==1&&!mixVu()'))
            def enchaine(m):
                pl['mix']=m;J("async()=>{for(let i=0;busy&&i<40;i++)await dors(150);await CMD.va(8000)}");pl['q'].clear();J('st.lock=null');pl['log'].clear();J('_f.length=0');k=J('st.hist.length+key(st.cur.t)');fin=time.time()+27
                while time.time()<fin and 'enchaine' not in pl['log']:pg.wait_for_timeout(300)
                pg.wait_for_timeout(2600);return J('_f.length')==0 and not any(x=='next' or x.startswith('play') for x in pl['log']) and J('!err&&st.cur.via')=='sp'
            J("idle=Date.now()");ok('enchaînement laissé à Spotify',enchaine(6));print('mix',J('st.mix'),pl['log']);ok('fondu mesuré',5<=J('mixS()')<=7);J('render()');ok('proposition retirée',pg.locator('#pane [data-a=mixdlg]').count()==0)
            J("idle=Date.now();tab='reg';render()");ok('état dans Réglages','Actif, environ' in pg.inner_text('#pane'));cap('K-reglages')
            J("st.mix={l:[]}");enchaine(0);print('sans',J('st.mix'));ok('fondu absent détecté',J('mixVu()&&!mixS()'));pl['mix']=0
            # combien de demandes pour un morceau de 3 min 30 ? Simulé seconde par seconde, avec et sans lecture locale
            n=J('''()=>{const sv=[st.cur,st.lock,paused,pos,posAt,NATIF.etat,st.mix,running];running=true;paused=false;st.mix={l:[8]};const r={};for(const local of[1,0]){st.cur={t:{title:'X',artists:['Y'],ms:21e4},via:'sp'};st.lock=null;vuT={};ecarts=0;let n=0,der=0;
              for(let s=0;s<203;s++){setPos(s*1e3);NATIF.etat=()=>JSON.stringify(local?{acces:true,joue:true,pos:s*1e3,titre:'X'}:{acces:false});if(doitVoir(21e4-s*1e3,(s-der)*1e3,localSp())){n++;der=s;if(21e4-s*1e3<seuilSp()&&!st.lock){st.lock={t:{title:'Z',artists:['Y'],ms:1e5},queued:true};n++}}}r[local?'local':'loin']=n}
              NATIF.etat=()=>JSON.stringify({acces:true,joue:true,pos:0,titre:'Autre'});r.change=doitVoir(1e5,3500,localSp());r.stable=doitVoir(1e5,2000,localSp());
              [st.cur,st.lock,paused,pos,posAt,,st.mix,running]=sv;NATIF.etat=sv[5];return r}''');print('demandes',n);ok('peu de demandes par morceau',n['local']<=5 and n['loin']<=18);ok('changement vu tout de suite',n['change'] and not n['stable'])
            # Spotify fait attendre : rien ne part, l'heure est affichée, la consigne survit à un redémarrage
            J("attendSp(7200);err='';render()");k=len(pl['log']);ok('heure de reprise affichée','Reprise' in J('blocCarte()') and J("api('GET','/me').then(()=>'',e=>e.message)").startswith('Trop de demandes'));ok('attente gardée',J("JSON.parse(localStorage.getItem('lejuke_attente')).t>Date.now()+7e6"))
            J("tab='direct';render()");cap('K-attente');ok('Deezer prend le relais',J("(st.opt.deezer=true,resolve({title:'D9',artists:['Art D9'],dz:59,ms:8e3,uri:'spotify:track:D9'}))")=='dz');J("st.opt.deezer=false;waitUntil=0;localStorage.removeItem('lejuke_attente')")
            ok('morceau retrouvé sans redemander',J("(retiensUri({title:'Connu',artists:['Lui'],uri:'spotify:track:Connu',ms:9e4}),resolve({title:'Connu',artists:['Lui'],ms:1}))")=='sp')
            # un titre Deezer ensuite : on passe la main avant que Spotify n'enchaîne seul
            J("st.mix={l:[6]};st.opt.deezer=true;st.lock=null;CMD.ensuite({dz:3,title:'Tube Rare',artists:['Inconnu'],ms:8000});CMD.va(18000)");t0_=time.time()
            while time.time()<t0_+14 and J("st.cur.via")!='dz':pg.wait_for_timeout(200)
            ok('Deezer prend la main avant le fondu',J("st.cur.via")=='dz' and time.time()-t0_<7.5);print(round(time.time()-t0_,1));J("running=false")
        J("idle=Date.now();view='admin';tab='direct'");J("retour()");J("retour()");ok('bouton retour',J("view=='guest'"));ok('aucune erreur '+str(errs),not errs);pg.close()
    VP=T;pg,errs=page();J=pg.evaluate;pg.locator('[data-a=start]').tap();pg.wait_for_timeout(300);ok('démo web',J("running&&st.cur.via===undefined"))
    r=J("""()=>{st.slots=[];const s={a:'23:00',b:'02:00',days:[4]},d=a=>new Date(a),o=[slotOn(s,d('2027-01-02T01:00')),!slotOn(s,d('2027-01-01T01:00'))];addRule('artist','ban',null,'dj tournesol');o.push(preview(60).every(i=>i.t.artists[0]!='DJ Tournesol'));st.sugs=[];for(const i of[16,17,18,19])suggest(DEMO[i],'a');st.def.n=2;st.since=0;o.push(preview(9).map(i=>i.sug?'S':'p').join('')=='ppSppSppS');return o}""");ok('programmation '+str(r),all(r));J("speed=3000;st.opt.gap=0;setPos(0)");n=J('st.recent.length');pg.wait_for_timeout(4000);ok('enchaînement',J('st.recent.length')>n+2);ok('aucune erreur '+str(errs),not errs)
    r=J('''()=>{const o={};st.rules=[];st.sugs=[];st.recent=[];st.plv={};st.lock=null;st.opt.gap=60;st.def={mode:'mix',pl:[st.playlists[0].id],n:3};st.since=0;st.over=null;
     const P=st.playlists[0].tracks,x=preview(12).at(-1).t;o.vote=votePl(x)[0]==='+';o.premier=preview(1)[0].t===x;o.uneFois=preview(P.length).filter(i=>i.t===x).length===1;
     for(const t of P)st.plv[key(t)]={n:9,at:1};st.sugs=DEMO.slice(20,24).map((t,i)=>({id:'w'+i,t,who:'',votes:1,at:i,ok:true}));o.part=preview(8).map(i=>i.sug?'S':'p').join('')==='pppSpppS';
     st.plv={};o.reconnu=dansPl({title:x.title.toUpperCase()+' (feat. Zed)',artists:[x.artists[0]]})===x;addRule('track','ban',x);st.plv[key(x)]={n:9,at:1};o.interdit=preview(20).every(i=>i.t!==x);st.rules=[];st.plv={};st.opt.votes=false;st.plv[key(x)]={n:9,at:1};o.coupe=dansPl(x)===null;st.opt.votes=true;st.plv={};return o}''');ok('votes playlist '+str(r),all(r.values()))
    r=J('''()=>{const o={};st.rules=[];st.recent=[];st.lock=null;st.opt.gap=0;st.def={mode:'mix',pl:[st.playlists[0].id],n:3};st.since=0;
     st.sugs=DEMO.slice(20,28).map((t,i)=>({id:'v'+i,t,who:'',votes:50+i,at:i,ok:true}));const sch=()=>preview(8).map(i=>i.sug?'S':'p').join('');o.votes=sch()==='pppSpppS';
     st.sugs.forEach(s=>s.prio=true);o.prio=!/SS/.test(sch());st.sugs.forEach(s=>s.prio=false);st.opt.votes=false;o.sansVotes=ranked(st.sugs)[0].id==='v0';st.opt.votes=true;o.avecVotes=ranked(st.sugs)[0].id==='v7';return o}''');ok('playlist protégée '+str(r),all(r.values()))
    r=J('''()=>{const T=(title,...artists)=>({title,artists}),o={};
     o.accent=meme(T('555','melissa'),T('555','Mélissa'));o.ordre=meme(T('555','melissa'),T('5.5.5 (feat. Melissa)','Prod','Melissa'));o.duo=meme(T('X','A & B'),T('X','B'));o.remaster=meme(T('Hey Jude (Remastered 2015)','The Beatles'),T('Hey Jude - Remastered 2009','The Beatles'));o.edit=meme(T('One More Time - Radio Edit','Daft Punk'),T('One More Time','Daft Punk'));
     o.live=!meme(T('Zombie (Live)','A'),T('Zombie','A'));o.remix=!meme(T('Zombie - B Remix','A'),T('Zombie','A'));o.autre=!meme(T('Hello','Adele'),T('Hello','Lionel Richie'));o.partie=!meme(T('Suite (Part 1)','A'),T('Suite (Part 2)','A'));return o}''');ok('doublons '+str(r),all(r.values()))
    # ---- File modifiable, heures programmées (moteur)
    r=J("""async()=>{const o={},K=i=>key(i.t),L=()=>libres().map(K);st.rules=[];st.sugs=[];st.recent=[];st.plv={};st.file=[];st.rdv=[];st.lock=null;st.slots=[];st.over=null;st.opt.gap=60;speed=1;setPos(0);st.def={mode:'mix',pl:[st.playlists[0].id],n:3};st.since=0;
     let a=L();await CMD.deplace(a[4],a[1]);let b=L();o.monte=b[1]===a[4]&&b[0]===a[0]&&b[2]===a[1]&&b[5]===a[5];
     await CMD.deplace(b[0],null,b[2]);let c=L();o.descend=c[2]===b[0]&&c[0]===b[1];
     await CMD.retire(c[1]);let d=L();o.retire=!d.slice(0,8).includes(c[1])&&d[1]===c[2];
     await CMD.ensuite(DEMO[22]);o.ensuite=L()[0]===key(DEMO[22]);await CMD.autoOrdre();o.auto=st.file.length===1&&L()[0]===key(DEMO[22]);
     st.file=[];const h=new Date(Date.now()+9*6e4),t=String(h.getHours()).padStart(2,'0')+':'+String(h.getMinutes()).padStart(2,'0');const at=await CMD.planifie(DEMO[17],t,true);
     const p=preview(12),x=p.find(i=>i.rdv);o.pile=x&&Math.abs(x.at-at)<9e3&&K(x)===key(DEMO[17]);o.uneFois=preview(30).filter(i=>K(i)===key(DEMO[17])).length===1;
     st.rdv[0].at=Date.now()+1500;const avant=key(st.cur.t);await dors(3200);o.coupe=key(st.cur.t)===key(DEMO[17])&&avant!==key(DEMO[17])&&!st.rdv.length;
     await CMD.planifie(DEMO[18],t,false);st.rdv[0].at=Date.now()+2000;await dors(3500);o.attend=key(st.cur.t)===key(DEMO[17]);await advance();o.puis=key(st.cur.t)===key(DEMO[18]);
     await CMD.maintenant(DEMO[25]);o.maintenant=key(st.cur.t)===key(DEMO[25]);addRule('track','ban',DEMO[26]);o.interdit=await CMD.maintenant(DEMO[26]).then(()=>false,()=>key(st.cur.t)===key(DEMO[25]));
     let e='';try{heure('25:00')}catch(x){e=x.message}o.heure=!!e;st.rules=[];return o}""");ok('file et heures '+str(r),all(r.values()))
    # glisser au doigt
    J("st.file=[];st.rdv=[];st.sugs=[];view='admin';tab='direct';st.vu.admin=2;shut();render()");pg.wait_for_timeout(700)
    ks=J("[...document.querySelectorAll('[data-tri] [data-k]')].map(x=>x.dataset.k)");g=lambda n:pg.locator('[data-tri] .grip:not(.rien)').nth(n).bounding_box()
    a=g(3);b2=g(0);pg.mouse.move(a['x']+20,a['y']+20);pg.mouse.down();pg.mouse.move(a['x']+20,a['y']-60,steps=5);pg.mouse.move(b2['x']+20,b2['y']+8,steps=8)
    if D:pg.screenshot(path=f'{D}/glisse.png')
    pg.mouse.up();pg.wait_for_timeout(400);n=J("[...document.querySelectorAll('[data-tri] [data-k]')].map(x=>x.dataset.k)");ok('glissé en tête',n[:4]==[ks[3],ks[0],ks[1],ks[2]]);ok('aucune erreur '+str(errs),not errs)
    r=J('''async()=>{const o={};st.rules=[];st.over=null;const p=st.playlists[0],q=st.playlists[1];p.shuffle=true;mix(p);const av=p.order.map(i=>key(p.tracks[i]));st.pos[p.id]=4;const neuf=DEMO[20],n={name:'X',tracks:[neuf,...p.tracks.filter(t=>key(t)!==av[6])]};
     fusionne(p,n);const ap=p.order.map(i=>key(p.tracks[i]));o.passe=ap.slice(0,4).join()===av.slice(0,4).join()&&st.pos[p.id]===4;o.neuf=ap.indexOf(key(neuf))>=4;o.enleve=!ap.includes(av[6]);o.tout=new Set(p.order).size===p.tracks.length;
     await CMD.lirePl(q.id);o.lance=st.over?.pl[0]===q.id&&q.tracks.some(t=>key(t)===key(st.cur.t));o.suite=preview(5).filter(i=>!i.sug).every(i=>i.src===q.name);
     st.slots=[{id:'z',name:'Z',days:[0,1,2,3,4,5,6],a:hm(Date.now()+36e5),b:hm(Date.now()+72e5),mode:'sug',pl:[],n:3}];const f=finMoment()-Date.now();o.creneau=f>34e5&&f<37e5;st.slots=[];
     const id=CMD.garde();o.garde=LISTE(id).tracks.length>1&&LISTE(id).tracks.length===new Set(LISTE(id).tracks.map(key)).size;CMD.minuteur(1);st.fin=Date.now()+300;await dors(1600);o.minuteur=paused&&!st.fin;await toggle();return o}''');ok('playlists '+str(r),all(r.values()))
    pg.close()
    # ---- Annuler, vote, ambiances, secours, arrière-plan
    VP=M;pl.update(uri=None,q=[],log=[],dv=1,coupe=False);pl.pop('stop',None)
    N2=N.replace("window.Natif={","window._v2=[];window._vol=60;window._loc='';window.Natif={partage:()=>'',monIp:()=>'',carte:()=>'x',volume:()=>_vol,regleVolume(v){_vol=v},veille(...a){_v2.push(a)},fond:()=>JSON.stringify({notif:false,batterie:false}),demandeNotif(){window._dn=1},choisirSons(){setTimeout(()=>sonsChoisis([{u:'content://a/1',n:'Zouk.mp3'},{u:'content://a/2',n:'Slow.mp3'}]),50)},sonLocal(u){_loc=u},pauseLocal(b){window._pl=b},etatLocal:()=>JSON.stringify({joue:!!_loc,pos:2000,dur:90000}),")
    pg,errs=page(spot,"localStorage.setItem('lejuke_role',JSON.stringify({role:'joue'}));"+TK+N2);J=pg.evaluate;t=lambda q,**k:pg.locator(q).first.tap(**k)
    J("st.vu={invite:2,admin:2};st.pin='';CMD.plAjoute({from:'deezer',id:'42'})");pg.wait_for_timeout(900);J("for(const t of st.playlists[0].tracks){t.uri='spotify:track:'+t.title;t.ms=30000}A.start()");pg.wait_for_timeout(1200)
    ok('notification lancée',J("_v2.at(-1)[0]===true&&_v2.at(-1)[3]===true&&_dn===1"));r=J("new Promise(async ok=>{const o=setTimeout;let fini=0;const x={t:Date.now()-1,r:()=>fini=1};siestes.add(x);battement();ok(fini)})");ok('battement',r==1)
    J("ordreNotif('pause')");pg.wait_for_timeout(1100);ok('pause depuis la notification',J("paused&&_v2.at(-1)[3]===false"));J("ordreNotif('pause')");pg.wait_for_timeout(900)
    J("A.admin();render()");pg.wait_for_timeout(300)
    if D:pg.screenshot(path=f'{D}/amb.png')
    a0=J("libres().slice(0,2).map(i=>key(i.t))");t('[data-tri=file] .pts');t('[data-a=choix]:has-text("Retirer")');pg.wait_for_timeout(300);ok('retiré, annulation proposée',pg.locator('#toast.act [data-a=undo]').count()==1)
    if D:pg.wait_for_timeout(300);pg.screenshot(path=f'{D}/undo.png')
    J("st.sugs.push({id:'inv',t:{title:'Entre',artists:['Temps'],ms:9e3,uri:'spotify:track:E'},who:'',votes:1,at:Date.now(),ok:true})");t('#toast [data-a=undo]');pg.wait_for_timeout(300);ok('annulé',J("libres().slice(0,2).map(i=>key(i.t))")[0]==a0[0]);ok('suggestion arrivée entre-temps gardée',J("st.sugs.some(s=>s.id==='inv')"));J("st.sugs=[];st.file=[]")
    J("faire('plSup',st.playlists[0].id)");pg.wait_for_timeout(200);ok('playlist supprimée',J('!st.playlists.length'));J("render()");t('.tetiere [data-a=undo]');pg.wait_for_timeout(300);ok('playlist revenue',J("st.playlists.length==1&&st.def.pl[0]==st.playlists[0].id&&st.playlists[0].tracks.length==3"))
    r=J("""async()=>{const o={},c=key(st.cur.t);await CMD.plNouv('B');const b=st.playlists.find(p=>p.name==='B');b.tracks=[{title:'D9',artists:['Art D9'],ms:30000,uri:'spotify:track:D9'}];mix(b);await faire('lirePl',b.id);o.lance=st.cur.t.title==='D9'&&st.over.pl[0]===b.id;await CMD.annuler();o.revenu=key(st.cur.t)===c&&!st.over;
     st.opt.passe=2;st.hist[0].at=Date.now();setPos(12e3);o.v1=passeVote('a').ok;o.double=!passeVote('a').ok;const k=key(st.cur.t);setPos(500);o.tot=!passeVote('b').ok;setPos(12e3);o.v2=passeVote('b').ok;await dors(1800);o.passe=key(st.cur.t)!==k;
     const id=await CMD.amb({id:'danse',name:'Ça danse',mode:'pl',pl:[b.id],n:4,vol:80});await CMD.ambiance(id);o.amb=st.over.amb==='danse'&&st.cur.t.title==='D9';await dors(2700);o.vol=_vol===80;const s=await CMD.ambiance('apero').then(()=>0,e=>e.code);o.regler=s==='amb';CMD.over(null);return o}""");ok('annuler, vote, ambiance '+str(r),all(r.values()))
    J("tab='reg';render()");t('[data-a=secdlg]');t('[data-v=fichiers]');pg.wait_for_timeout(500);ok('musiques choisies',J("st.sec.f.length==2&&st.sec.type=='fichiers'"))
    if D:pg.screenshot(path=f'{D}/secours.png')
    t('[data-a=secessai]');pg.wait_for_timeout(1500);ok('essai du secours',J("sec.on&&sec.essai&&_loc.startsWith('content://')&&['Zouk','Slow'].includes(st.cur.t.title)"));t('[data-a=secessai]');pg.wait_for_timeout(1500);ok('essai terminé',J("!sec.on&&!_loc&&running&&st.cur.via=='sp'"))
    J("shut()");pl['coupe']=True;pg.wait_for_timeout(5500);J("coupure=Date.now()-9e3;setPos(st.cur.t.ms-800)");pg.wait_for_timeout(3500);ok('secours automatique',J("sec.on&&!sec.essai&&st.cur.via=='sec'&&!!_loc"));l1=J('_loc');J("finLocal(true)");ok('musique suivante',J('_loc')!=l1);J("A.skip()");ok('suivant en secours',J('_loc')==l1);J("A.toggle()");ok('pause en secours',J('_pl===true&&paused'));J("A.toggle()")
    J("tab='direct';view='admin';render()");pg.wait_for_timeout(300)
    if D:pg.screenshot(path=f'{D}/secours-on.png')
    pl['coupe']=False;pg.wait_for_timeout(13500);ok('retour de Spotify',J("!sec.on&&!_loc&&st.cur?.via=='sp'&&running"));J("view='guest';render()");pg.wait_for_timeout(300)
    if D:pg.screenshot(path=f'{D}/passe.png')
    ok('aucune erreur '+str(errs),not errs);pg.close();VP=T;pl.pop('coupe')
    # ---- Vrai serveur, une tablette et trois appareils
    import subprocess,urllib.request
    ici=os.path.dirname(os.path.abspath(__file__));cl='/tmp/banc'
    env={k:v for k,v in os.environ.items() if 'JAVA' not in k}
    subprocess.run(f'rm -rf {cl};mkdir -p {cl}&&javac -nowarn -d {cl} {ici}/../android/src/fr/unclaim/lejuke/Serveur.java {ici}/../android/src/fr/unclaim/lejuke/Voisins.java {ici}/../android/essai/Banc.java',shell=True,check=True,env=env)
    banc=subprocess.Popen(['java','-cp',cl,'fr.unclaim.lejuke.Banc',ici],stdout=subprocess.PIPE,env=env);banc.stdout.readline()
    U='http://127.0.0.1:8765/'
    try:
        import threading
        pompe=[]
        def brut(d,**h):
            o=[];th=threading.Thread(target=lambda:o.append(brut_(d,**h)));th.start()
            while th.is_alive():pompe[0].wait_for_timeout(30) if pompe else th.join(.05)
            return o[0]
        def brut_(d,**h):
            try:return urllib.request.urlopen(urllib.request.Request(U+'api',d.encode(),{'Content-Type':'application/json',**h}),timeout=20).read().decode()
            except urllib.error.HTTPError as e:return e.code
        ok('site extérieur refusé',brut('{"c":"etat"}',Host='evil.example')==403);ok('type refusé',brut('{"c":"etat"}',**{'Content-Type':'text/plain'})==400)
        HOTE="""window.Natif={nom:()=>'Tablette du salon',modele:()=>'X',installe:()=>false,dessus:()=>true,etat:()=>'{"acces":true}',volume:()=>window._vol??60,regleVolume(v){window._vol=v},partage:o=>o?'127.0.0.1:8765':'',repond(id,j){fetch('http://127.0.0.1:9100/rep/'+id,{method:'POST',body:j})}};
         (async()=>{for(;;){try{const t=await(await fetch('http://127.0.0.1:9100/suivant')).text();if(t){const[i,ip,...c]=t.split('\\n');serveur(i,c.join('\\n'),ip)}}catch{await new Promise(r=>setTimeout(r,200))}}})();"""
        def contexte(vp,url,init=None,mobile=True):
            c=b_.new_context(viewport=vp,has_touch=True,locale='fr-FR');q=c.new_page();er=[];q.set_default_timeout(6000);q.on('pageerror',lambda e:er.append(str(e)))
            def rt_(rt):
                u=rt.request.url
                if u.startswith('http://127.0.0.1'):return rt.continue_()
                if '/f/' in u:return rt.fulfill(path='f/'+u.split('/')[-1],content_type='font/woff2')
                if u.startswith('https://juke.test/'):return rt.fulfill(body=html,content_type='text/html')
                return spot(rt)
            q.route('**/*',rt_)
            if init:q.add_init_script(init)
            q.goto(url);return q,er
        b_=b
        pl.update(uri=None,q=[],log=[],dv=1)
        hote,eh=contexte(T,'https://juke.test/',HOTE+"localStorage.setItem('lejuke_role',JSON.stringify({role:'joue'}));"+TK);pompe.append(hote)
        hote.evaluate("appId='TAB';st.pin='1234';st.vu={invite:2,admin:2};CMD.plAjoute({from:'deezer',id:'42'})");hote.wait_for_timeout(900)
        ok('fermé par défaut','pas ouverte' in brut('{"c":"etat"}'))
        hote.evaluate("st.opt.reseau=true;save();reseau();start()");hote.wait_for_timeout(1500);ok('la tablette joue',hote.evaluate('running&&!!st.cur'))
        if D:hote.screenshot(path=f'{D}/hote.png')
        inv,ei=contexte(M,U);inv.wait_for_timeout(2500);ok('invité synchronisé',inv.evaluate("pret_&&st.cur.t.title")==hote.evaluate("st.cur.t.title"))
        ok('rien de secret',inv.evaluate("JSON.stringify(st)").count('1234')==0 and not inv.evaluate("st.clientId||st.jetons.length||tok"))
        if D:inv.screenshot(path=f'{D}/invite.png')
        inv.fill('#q','tube');inv.wait_for_timeout(1500);inv.locator('.strip').first.tap();inv.wait_for_timeout(1200);inv.fill('#who','<b>Zoé</b>');inv.locator('[data-a=signe]').tap();inv.wait_for_timeout(1500)
        ok('proposé à distance',hote.evaluate("st.sugs.some(s=>s.t.title=='Tube'&&s.who=='<b>Zoé</b>')||st.file.length>0"));ok('nom affiché sans risque',hote.locator('#guest b:has-text("Zoé")').count()==0)
        def cmd(c,a,j=''):return json.loads(brut(json.dumps({'c':c,'a':a,'j':j,'v':0})))
        ok('invité bloqué',cmd('opt',['votes',False]).get('code')=='admin' and hote.evaluate('st.opt.votes'));ok('faux morceau refusé','e' in cmd('suggere',[{'title':'Faux','artists':['X'],'uri':'spotify:track:x'},'']));ok('référence inconnue','introuvable' in cmd('suggere',[{'ref':'spotify:track:zzz'},'']).get('e',''))
        ok('fonction interne refusée','inconnue' in cmd('constructor',[]).get('e','') and 'inconnue' in cmd('__proto__',[]).get('e',''))
        essais_=[cmd('entre',['0000']).get('e','') for _ in range(7)];ok('code protégé','Trop' in essais_[-1]);hote.evaluate("for(const k in essais)delete essais[k]")
        adm,ea=contexte(M,U+'#admin');adm.wait_for_timeout(2500)
        for n in '1234':adm.locator(f'#pad [data-n="{n}"]').tap()
        adm.wait_for_timeout(1800);ok('admin à distance',adm.evaluate("view=='admin'&&!!jeton"))
        if adm.evaluate('dlg.open'):adm.locator('[data-a=tutoprec]').tap()
        adm.wait_for_timeout(500)
        if D:adm.screenshot(path=f'{D}/admin.png')
        adm.locator('[data-a=ajoute]').tap();adm.fill('#plq','tube');adm.wait_for_timeout(1900)
        if D:adm.screenshot(path=f'{D}/cherche.png')
        adm.locator('.row:has-text("Karaoke") [data-a=menurch]').tap();adm.wait_for_timeout(300)
        if D:adm.screenshot(path=f'{D}/quand.png')
        adm.locator('[data-a=choix]:has-text("heure précise")').tap();adm.fill('#hh','23:59');adm.wait_for_timeout(450);adm.locator('#pile').check(force=True);adm.wait_for_timeout(300)
        if D:adm.screenshot(path=f'{D}/heure.png')
        adm.locator('[data-a=heureok]').tap();adm.wait_for_timeout(1500);print('rdv',hote.evaluate("JSON.stringify(st.rdv.map(r=>[r.t.title,r.exact]))"),adm.inner_text('#toast'))
        ok('programmé à distance',hote.evaluate("st.rdv.length==1&&st.rdv[0].exact") or 'compte' in adm.evaluate("$('#derr')?.textContent||''"));adm.evaluate("shut()")
        adm.evaluate("A.mode_({v:'0'});render()");adm.locator('[data-t=regles]').tap();adm.locator('[data-opt=votes]').tap();adm.wait_for_timeout(1000);ok('réglage à distance',hote.evaluate('st.opt.votes')==False);inv.wait_for_timeout(2500);ok('répercuté chez l’invité',inv.evaluate('st.opt.votes')==False)
        adm.locator('[data-t=direct]').tap();adm.locator('[data-a=plein]').tap();adm.wait_for_timeout(400);g_=adm.locator('#plein .gliss[data-g=vol]').bounding_box();adm.mouse.move(g_['x']+g_['width']*.8,g_['y']+20);adm.mouse.down();adm.mouse.move(g_['x']+g_['width']*.5,g_['y']+20,steps=3);adm.wait_for_timeout(1900);adm.mouse.move(g_['x']+g_['width']*.25,g_['y']+20,steps=3);adm.mouse.up();adm.wait_for_timeout(1200);ok('volume à distance',hote.evaluate('_vol')==25)
        if D:
            adm.screenshot(path=f'{D}/plein.png');adm.locator('[data-a=pleinx]').tap();adm.locator('[data-a=volx]').tap();adm.wait_for_timeout(300);adm.screenshot(path=f'{D}/volx.png');adm.locator('[data-a=volx]').tap();adm.locator('[data-a=plein]').tap()
        adm.locator('[data-a=pleinx]').tap()
        adm.locator('#lbout [data-a=toggle]').tap();adm.wait_for_timeout(1500);ok('pause à distance',hote.evaluate('paused'));adm.locator('#lbout [data-a=toggle]').tap();adm.wait_for_timeout(1500);ok('reprise à distance',not hote.evaluate('paused'))
        adm.locator('[data-t=cherche]').tap();adm.fill('#plq','soirée');adm.wait_for_timeout(1500);adm.locator('[data-a=plimp]').nth(1).tap();adm.wait_for_timeout(3500);ok('playlist ajoutée à distance',hote.evaluate('st.playlists.length')==2 and adm.evaluate('st.playlists.length')==2)
        adm.reload();adm.wait_for_timeout(2500);ok('admin retenu',adm.evaluate("view=='admin'&&!!st.cur"))
        if D:
            adm.locator('[data-t=reg]').tap();adm.wait_for_timeout(500);adm.screenshot(path=f'{D}/admin-reg.png')
            hote.evaluate("idle=Date.now();view='admin';tab='reg';render()");hote.wait_for_timeout(500);hote.screenshot(path=f'{D}/hote-reg.png')
        PONT_="""localStorage.setItem('lejuke_role',JSON.stringify({role:'tele',hote:'192.168.1.5:8765'}));window.Natif={partage:()=>'',demande(i,h,c){fetch('http://127.0.0.1:9100/relais',{method:'POST',body:c}).then(r=>r.text()).then(t=>rep(i,t))},voisins(i){rep(i,'["192.168.1.5:8765"]')}};"""
        app,ep=contexte(M,'https://juke.test/',PONT_);app.wait_for_timeout(2500);ok('appli en télécommande',app.evaluate("TELE&&pret_&&NATIF===null&&!!st.cur"))
        hote.evaluate("st.jetons=[];save()");adm.wait_for_timeout(300);adm.locator('#lbout [data-a=skip]').tap();adm.wait_for_timeout(1500);ok('admin déconnecté par la tablette',not adm.evaluate('jeton'))
        lien,el=contexte(M,'https://juke.test/?hote=192.168.1.5:8765',"window.Natif={nom:()=>'',modele:()=>'',installe:()=>false,partage:()=>'',volume:()=>50,monIp:()=>'10.0.0.4',demande(i){setTimeout(()=>rep(i,'!delai'),100)}};");lien.wait_for_timeout(600);ok('lien vers l’appli confirmé',lien.locator('[data-a=choix]').count()==1 and lien.evaluate("!localStorage.getItem('lejuke_role')"))
        lien.locator('[data-a=choix]').tap();lien.wait_for_timeout(700);ok('raison : autre Wi-Fi','même Wi-Fi' in lien.inner_text('#derr') and lien.evaluate("!localStorage.getItem('lejuke_role')"))
        choix,ec=contexte(M,'https://juke.test/',"window.Natif={nom:()=>'',modele:()=>'',installe:()=>false,partage:()=>'',volume:()=>50,voisins(i){setTimeout(()=>rep(i,JSON.stringify(['192.168.1.5:8765'])),300)}};");choix.wait_for_timeout(700)
        if D:choix.screenshot(path=f'{D}/role.png')
        ok('code d’association affiché',len(choix.inner_text('.codeA').replace(' ',''))==6);choix.locator('[data-a=sanspc]').tap();choix.wait_for_timeout(500)
        choix.locator('[data-r=tele]').tap();choix.wait_for_timeout(900);ok('tablette trouvée',choix.locator('#vois button').count()==1)
        if D:choix.screenshot(path=f'{D}/rejoindre.png')
        choix.evaluate("PONT.monIp=()=>'192.168.1.9';PONT.demande=i=>setTimeout(()=>rep(i,'!refus'),50)");choix.locator('#vois button').tap();choix.wait_for_timeout(400);ok('raison : partage fermé','Relier un téléphone' in choix.inner_text('#derr'))
        if D:choix.screenshot(path=f'{D}/raison.png')
        # le vrai code Java de recherche et d'appel, sur l'adresse réseau de cette machine
        lit=lambda c:urllib.request.urlopen('http://127.0.0.1:9100/'+c,timeout=20).read().decode()
        ip=lit('moi')
        if ip!='null':ok('vrai appel réseau '+ip,'"id":"banc"' in lit(f'appel/{ip}:8765'));ok('vrai refus',lit(f'appel/{ip}:8799')=='!refus');ok('adresse publique refusée',lit('appel/8.8.8.8:80')=='!adresse')
        # la tablette a changé d'adresse
        mv,em=contexte(M,'https://juke.test/',"if(!localStorage.getItem('lejuke_role'))localStorage.setItem('lejuke_role',JSON.stringify({role:'tele',hote:'192.168.1.5:8765',id:'banc'}));window.Natif={monIp:()=>'192.168.1.9',demande(i,h,c){if(h!='192.168.1.88:8765')return setTimeout(()=>rep(i,'!delai'),50);fetch('http://127.0.0.1:9100/relais',{method:'POST',body:c}).then(r=>r.text()).then(t=>rep(i,t))},voisins(i){setTimeout(()=>rep(i,JSON.stringify(['192.168.1.88:8765\\n{\"juke\":1,\"id\":\"banc\",\"n\":\"Salon\"}'])),100)}};")
        mv.wait_for_timeout(9000);ok('tablette retrouvée après changement d’adresse',mv.evaluate("pret_&&perdu==0&&ROLE.hote=='192.168.1.88:8765'"))
        # sortie du son, depuis la tablette puis à distance
        pl['log'].clear();pl['multi']=1;hote.evaluate("idle=Date.now();view='admin';tab='direct';render()");hote.locator('#lson [data-a=son]').tap();hote.wait_for_timeout(700)
        if D:hote.screenshot(path=f'{D}/son.png')
        ok('ni PC ni télé pour le son',hote.locator('#sorties button[data-id=TV],#sorties button[data-id=PC]').count()==0);hote.locator('#sorties button[data-id=SAL]').tap();hote.wait_for_timeout(900);ok('son envoyé ailleurs',hote.evaluate("st.device=='SAL'&&st.sortie=='Salon'") and ('sortie SAL' in pl['log'] or not hote.evaluate("running&&st.cur.via=='sp'")))
        ok('Deezer coupé ailleurs',not hote.evaluate('deezerOK()'));hote.evaluate("CMD.volume(33)");hote.wait_for_timeout(300);ok('volume de l’enceinte','vol 33' in pl['log'])
        hote.evaluate("st.pin='1234';save()");adm.reload();adm.wait_for_timeout(2500);[adm.locator(f'#pad [data-n="{n}"]').tap() for n in "1234"];adm.wait_for_timeout(2500)
        adm.locator('[data-a=plein]').tap();adm.wait_for_timeout(300);ok('sortie vue à distance','Salon' in adm.inner_text('#pson'));adm.locator('#pson [data-a=son]').tap();adm.wait_for_timeout(1200)
        if D:adm.screenshot(path=f'{D}/son-tel.png')
        hote.evaluate("ouvertA=Date.now()");adm.locator('#sorties button[data-id=sdk]').tap();adm.wait_for_timeout(1500);ok('demande laquelle est la tablette',adm.locator('[data-moi=TAB]').count()==1)
        if D:adm.screenshot(path=f'{D}/ici.png')
        adm.locator('[data-moi=TAB]').tap();adm.wait_for_timeout(1500);ok('tablette apprise',hote.evaluate("st.device=='sdk'&&st.iciId=='TAB'&&appId=='TAB'"));print(pl['log'])
        hote.evaluate("idle=Date.now();shut();view='admin'");hote.locator('.tetiere [data-a=relier]').tap();hote.wait_for_timeout(600);ok('fenêtre relier','relié' in hote.inner_text('#temoin'))
        if D:hote.screenshot(path=f'{D}/relier.png')
        hote.evaluate("shut();view='guest';running=false;render()");hote.wait_for_timeout(300)
        if D:hote.screenshot(path=f'{D}/go.png')
        ok('aucune erreur mv '+str(em),not em)
        hote.close();inv.wait_for_timeout(300);inv.evaluate("perdu=9;render()")
        if D:inv.wait_for_timeout(300);inv.screenshot(path=f'{D}/perdu.png')
        ok('aucune erreur '+str(eh+ei+ea+ep+ec),not(eh+ei+ea+ep+ec))
    finally:banc.kill()
    print('ÉCHECS :',FAIL or 'aucun');sys.exit(bool(FAIL))
