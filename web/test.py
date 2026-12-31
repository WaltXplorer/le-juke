"""Teste l'interface avec un faux Spotify, un faux Deezer et un faux pont Android.
pip install playwright && playwright install chromium && python test.py"""
import json,re,asyncio,glob,base64
from playwright.sync_api import sync_playwright
fonts=''
html=open('index.html').read()
import sys,os
T={'width':1180,'height':820};M={'width':390,'height':800};VP=T;D=os.environ.get('CAPTURES')
with sync_playwright() as p:
    b=p.chromium.launch()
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
        while pl['uri'] and (time.time()-pl['t0'])*1000>30000:
            if pl['q']:pl['uri']=pl['q'].pop(0);pl['t0']+=30
            else:pl['uri']=None
    def spot(rt):
        rq=rt.request;u=rq.url;H={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'*'}
        if rq.method=='OPTIONS':return rt.fulfill(status=204,headers=H)
        if 'api.deezer.com' in u:
            cb=re.search('callback=(\w+)',u)[1]
            if '/search/playlist' in u:return rt.fulfill(body=cb+'('+json.dumps({'data':[{'id':42,'title':'Soirée Vinz','nb_tracks':3,'user':{'name':'Noé'}},{'id':43,'title':'Soirée années 80','nb_tracks':120,'user':{'name':'Lou'}}]})+')',content_type='text/javascript')
            if '/search' in u:
                A=lambda i,t,a,isrc:{'id':i,'isrc':isrc,'title':t,'artist':{'name':a},'album':{'title':'Alb'},'duration':8,'readable':True}
                return rt.fulfill(body=cb+'('+json.dumps({'data':[A(1,'Karaoke Tube','Karaoke Star','K1'),A(2,'Tube','Vrai','V1'),A(7,'Tube','vrai','V2'),A(8,'Tubé (feat. Zed)','Vraï','V3'),A(3,'Tube Rare','Inconnu','R1')]})+')',content_type='text/javascript')
            d={'title':'Soirée Vinz','nb_tracks':3} if '/tracks' not in u else {'data':[{'id':50+i,'isrc':f'I{i}','title':f'D{i}','artist':{'name':f'Art D{i}'},'album':{},'duration':30} for i in range(3)]}
            return rt.fulfill(body=f'{cb}({json.dumps(d)})',content_type='text/javascript')
        if 'sdk.scdn' in u:return rt.fulfill(body="window.Spotify={Player:class{addListener(k,f){if(k=='ready')setTimeout(()=>f({device_id:'SDK'}),50)}connect(){}activateElement(){}disconnect(){}}};onSpotifyWebPlaybackSDKReady()",content_type='text/javascript')
        if 'api.spotify.com' not in u:return rt.abort()
        path=u.split('/v1')[1];adv();j=None
        if path.startswith('/search') and 'type=playlist' in path:j={'playlists':{'items':[None,{'id':'A'*22,'name':'Spot','tracks':{'total':9}}]}}
        elif path.startswith('/search'):
            m=re.search('isrc%3AI(\d)',path);j={'tracks':{'items':[] if m and m[1]=='1' else [tr('D'+m[1])] if m else [dict(tr('Tube','V1'),artists=[{'name':'Vrai'}])] if 'q=tube' in path and 'offset=0' in path else []}}
        elif path.startswith('/me/player/play'):pl.update(uri=json.loads(rq.post_data)['uris'][0],t0=time.time());pl['log'].append('play '+pl['uri'][-2:]+' '+path[-6:])
        elif path.startswith('/me/player/queue'):x=re.search('uri=([^&]+)',path)[1].replace('%3A',':');pl['q'].append(x);pl['log'].append('queue '+x[-2:])
        elif path.startswith('/me/player/next'):pl.update(uri=pl['q'].pop(0),t0=time.time());pl['log'].append('next')
        elif path=='/me/player/devices':
            pl['dv']=pl.get('dv',0)+1;j={'devices':[] if pl['dv']==1 else [{'id':'TV','name':'Salon','type':'TV'},{'id':'TAB','name':'Galaxy Tab','type':'Tablet'}]}
        elif path=='/me/player':
            if pl['uri']:j={'is_playing':True,'progress_ms':int((time.time()-pl['t0'])*1000),'item':tr(pl['uri'][14:])}
        rt.fulfill(status=200 if j else 204,json=j,headers=H) if j else rt.fulfill(status=204,headers=H)

    N="""window._dz=null;window._f=[];window.Natif={fondu(h,ms){_f.push([h,ms])},nom:()=>'Galaxy Tab',modele:()=>'SM-X200',spotify(){window._sp=(window._sp||0)+1;return true},ouvrir(u){window._u=u;return true},verrou(b){window._v=b},installe:()=>true,dessus:()=>window._ok||false,reglage(k){window._r=k;window._ok=true},copie(t){window._c=t},
     suivre(u,id){window._l=u;setTimeout(()=>rep(id,u.includes('bon')?'deezer.com/playlist/42':''),200)},
     deezer(id){window._dz={id,t0:Date.now(),t:id=='3'?'Tube Rare':'D'+(id-50),on:true};return true},media(p,o,x){(window._m=window._m||[]).push(o);if(o=='pause'&&_dz)_dz.on=false},etat(){return JSON.stringify({acces:!!window._ok,joue:!!(_dz&&_dz.on),pos:_dz?Date.now()-_dz.t0:0,titre:_dz?_dz.t:''})}};"""
    TK="localStorage.getItem('lejuke_tok')||localStorage.setItem('lejuke_tok',JSON.stringify({a:'x',r:'y',x:Date.now()+36e5}));"
    ok=lambda n,c:(print(('ok   ' if c else 'RATE ')+n),FAIL.append(n) if not c else None)
    FAIL=[]
    for nom,VP in(('tel',M),('tab',T)):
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
        t('[data-a=versPl]');pg.fill('#plq','soirée');pg.keyboard.press('Enter');pg.wait_for_timeout(500);cap('4-playlists');ok('recherche par nom',pg.locator('[data-a=plimp]').count()==3)
        pg.fill('#plq','Ma playlist sur Deezer https://link.deezer.com/s/faux');t('[data-a=plgo]');pg.wait_for_timeout(500);ok('lien mort expliqué','ne mène pas' in pg.inner_text('#pane'))
        pg.fill('#plq','Écoute ça : https://link.deezer.com/s/bon');t('[data-a=plgo]');pg.wait_for_timeout(800);ok('lien court importé',J("st.playlists.length==1&&st.playlists[0].tracks.length==3&&st.def.pl[0]==st.playlists[0].id"))
        J("partage('https://www.deezer.com/fr/playlist/42')");pg.wait_for_timeout(500);ok('partage depuis Deezer',J("st.playlists.length==2"))
        t('[data-a=plopen]');t('[data-a=pldel]');t('[data-a=choix]');ok('playlist supprimée',J("st.playlists.length==1"))
        J("view='guest';render()");t('[data-a=pin]')
        for r in range(2):
            for n in '1234':t(f'#pad [data-n="{n}"]')
        pg.wait_for_timeout(150);ok('code choisi deux fois',J("st.pin=='1234'"));cap('5-pret')
        t('[data-a=start]');pg.wait_for_timeout(8500);cap('T1');ok('tuto montré au premier lancement',J("D.tuto=='invite'"))
        for i in(2,3,4,5):t('[data-a=tutosuiv]');cap(f'T{i}')
        t('[data-a=tutosuiv]');pg.wait_for_timeout(300);ok('lecture lancée',J('running&&(st.cur.via=="sp"||st.cur.via=="dz")'))
        cap('6-invites');k=J("montre.at(-1).t.title");t('.voix >> nth=-1');pg.wait_for_timeout(200);ok('vote sur la playlist : '+k,J("preview(3).slice(st.lock?1:0)[0].t.title")==k and J("Object.values(st.plv)[0].n")==1);t('.voix >> nth=0');ok('un vote à la fois',J("Object.values(st.plv)[0].n")==1);cap('6b-vote');t('[data-l=tout]');cap('6c-playlist');ok('toute la playlist',pg.locator('.lv').count()==3);t('[data-l=suite]')
        t('#q');pg.fill('#q','tube');pg.wait_for_timeout(700);cap('7-recherche');ok('une seule fois',pg.locator('.strip').count()==3);ok('bon morceau en premier','Vrai' in pg.locator('.strip').first.inner_text())
        t('.strip:has-text("Inconnu")');pg.fill('#who','Lina');cap('8-fiche');t('[data-a=propose]');pg.wait_for_timeout(400);cap('9-merci');ok('suggestion avec prénom',J("st.sugs[0].who=='Lina'&&st.sugs[0].t.title=='Tube Rare'"));pg.wait_for_timeout(2600);ok('retour automatique',J("!dlg.open&&!q"))
        # touche maintenue pendant un rafraîchissement : elle doit compter
        h=J("$('.strip')._n=1");J("doigt=true;draw()");ok('écran figé sous le doigt',J("$('.strip')._n")==1);J("lache()")
        t('[data-a=admin]')
        for n in '1111':t(f'#pad [data-n="{n}"]')
        ok('mauvais code refusé',J("view=='guest'"))
        for n in '1234':t(f'#pad [data-n="{n}"]')
        pg.wait_for_timeout(200);ok('admin ouvert',J("view=='admin'"));ok('tuto admin',J("D.tuto=='admin'"));cap('T5');t('[data-a=tutoprec]');pg.wait_for_timeout(300);t('[data-t=direct]');cap('A-direct')
        J("st.lock=null;render()");t('.row .pts');cap('B-menu');t('[data-a=shut]')
        t('[data-a=now]');cap('C-moment');t('[data-v=mix]');t('[data-a=freq][data-v="1"]');t('[data-a=edok]');ok('moment lancé',J("st.over.mode=='mix'&&st.over.n==4"));t('[data-a=overstop]');ok('moment arrêté',J('st.over===null'))
        t('[data-t=prog]');t('[data-a=slot]');pg.fill('#sn','Heure des invités');t('.jours [data-i="0"]');ok('nom gardé en changeant de jour',pg.input_value('#sn')=='Heure des invités');cap('D-editeur');t('[data-a=edok]');ok('créneau enregistré',J("st.slots.length==1&&st.slots[0].days.length==6"));cap('E-programme')
        t('.row[data-a=slot]');t('[data-a=slotdel]');ok('créneau supprimé',J('st.slots.length==0'))
        t('[data-t=regles]');t('[data-a=regle][data-m=ban][data-t=artist]');pg.fill('#fq','inconnu');pg.wait_for_timeout(700);cap('F-interdire');t('#fr .row');ok('artiste interdit, suggestion retirée',J("st.rules.length==1&&!st.sugs.some(s=>s.t.artists[0]=='Inconnu')"));cap('G-regles');t('[data-a=ruledel]')
        for i in range(25):
            for x in('[data-t=direct]','[data-a=now]','[data-a=edok]','[data-a=overstop]','[data-t=prog]'):t(x)
        ok('125 touches rapides, aucune perdue',J("tab=='prog'&&!st.over"))
        t('[data-t=reg]');cap('H-reglages');t('[data-a=verrou]');ok('blocage',J('_v===true'));t('[data-a=verrou]')
        pl['q'].clear();J("st.lock=null;ensuite({dz:3,title:'Tube Rare',artists:['Inconnu'],ms:8000});st.playlists[0].tracks[1].noDz=Date.now()");J('_f.length=0');t('[data-a=skip]');pg.wait_for_timeout(3900);ok('relais Deezer',J("st.cur.via=='dz'&&_dz.id=='3'"));pg.wait_for_timeout(7500);ok('volume baissé puis remonté '+str(J('_f')),J("_f.length>=4&&_f.every((x,i)=>x[0]===!!(i%2))"));ok('retour à Spotify',J("st.cur.via=='sp'&&_m.includes('pause')"))
        J("retour()");J("retour()");ok('bouton retour',J("view=='guest'"));ok('aucune erreur '+str(errs),not errs);pg.close()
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
    print('ÉCHECS :',FAIL or 'aucun');sys.exit(bool(FAIL))
