"""Teste l'interface avec un faux Spotify, un faux Deezer et un faux pont Android.
pip install playwright && playwright install chromium && python test.py"""
import json,re,asyncio,glob,base64
from playwright.sync_api import sync_playwright
fonts=''
html=open('index.html').read()
with sync_playwright() as p:
    b=p.chromium.launch()
    def page(spot=None,init=None,**k):
        c=b.new_context(viewport={'width':1180,'height':820},**k);pg=c.new_page();errs=[]
        pg.on('pageerror',lambda e:errs.append(str(e)))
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
    pg,errs=page()
    pg.click('[data-a=start]');pg.wait_for_timeout(1200);pg.screenshot(path='1.png')
    pg.fill('#q','mado');pg.fill('#who','Noé');pg.wait_for_timeout(600);pg.click('.strip >> nth=1');pg.wait_for_timeout(700);pg.screenshot(path='2.png')
    pg.fill('#q','');pg.click('#right [data-a=admin]')
    for n in '1234':pg.click(f'#pad [data-n="{n}"]')
    pg.screenshot(path='3.png')
    for t in('slots','pls','rules','set'):
        pg.click(f'[data-t={t}]');pg.wait_for_timeout(100);pg.screenshot(path=f'4{t}.png')
    pg.click('[data-t=slots]');pg.click('#pane [data-a=slot] >> nth=0');pg.wait_for_timeout(500);pg.screenshot(path='5.png')
    pg.fill('#sn','Nuit');pg.fill('#sa','23:00');pg.fill('#sb','02:00');pg.click('[data-a=slotok]')
    print(pg.evaluate('''()=>{const o={};const s=st.slots.at(-1);const d=(a)=>new Date(a);
     o.night=[slotOn(s,d('2026-12-30T23:30')),slotOn(s,d('2026-12-31T01:59')),slotOn(s,d('2026-12-31T02:00'))];
     o.fri=[slotOn({...s,days:[4]},d('2027-01-02T01:00')),slotOn({...s,days:[4]},d('2027-01-01T01:00'))];
     // banned artist never planned
     addRule('artist','ban',null,'dj tournesol');st.slots=[];o.noban=preview(60).every(i=>i.t.artists[0]!=='DJ Tournesol');
     o.sugban=suggest(DEMO[10],'x');
     o.feat=hasArtist({title:'Truc (feat. DJ Tournesol)',artists:['Z']},'dj tournesol');
     st.sugs=[];for(let i of[16,17,18,19])suggest(DEMO[i],'a');st.def={mode:'mix',pl:[st.playlists[0].id],n:2};st.since=0;
     o.mix=preview(9).map(i=>i.sug?'S':'p').join('');
     addRule('artist','prio',null,'Salomé Tran');o.prio=preview(1)[0].t.title;
     st.over={mode:'pl',pl:[st.playlists[1].id],n:2,until:Date.now()+36e5};const pv=preview(40);
     o.over=pv.filter(i=>i.at<st.over.until).every(i=>i.src==='Au calme')+' then '+pv.find(i=>i.at>st.over.until)?.src;
     st.over={...st.over,mode:'sug'};o.sug=preview(7).map(i=>i.sug?'S':'p').join('');st.over=null;
     const n=st.playlists;st.playlists=[{id:'z',name:'Une',shuffle:true,from:'maison',tracks:[DEMO[0]],order:[0]}];st.sugs=[];o.single=preview(5).length;st.playlists=n;return o}'''))
    pg.evaluate("st.opt.gap=0;speed=3000;setPos(0)");a=pg.evaluate('st.recent.length');pg.wait_for_timeout(6000);print('demo avance',a,pg.evaluate('[st.recent.length,running]'));print('ERR',errs)
    # petit écran
    pg.set_viewport_size({'width':390,'height':800});pg.evaluate("speed=1;view='guest';draw()");pg.screenshot(path='6.png');print('overflow',pg.evaluate('document.documentElement.scrollWidth'))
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
            if '/search' in u:
                A=lambda i,t,a,isrc:{'id':i,'isrc':isrc,'title':t,'artist':{'name':a},'album':{'title':'Alb'},'duration':8,'readable':True}
                return rt.fulfill(body=cb+'('+json.dumps({'data':[A(1,'Karaoke Tube','Karaoke Star','K1'),A(2,'Tube','Vrai','V1'),A(3,'Tube Rare','Inconnu','R1')]})+')',content_type='text/javascript')
            d={'title':'DZ','nb_tracks':3} if '/tracks' not in u else {'data':[{'id':50+i,'isrc':f'I{i}','title':f'D{i}','artist':{'name':f'Art D{i}'},'album':{},'duration':30} for i in range(3)]}
            return rt.fulfill(body=f'{cb}({json.dumps(d)})',content_type='text/javascript')
        if 'sdk.scdn' in u:return rt.fulfill(body="window.Spotify={Player:class{addListener(k,f){if(k=='ready')setTimeout(()=>f({device_id:'SDK'}),50)}connect(){}activateElement(){}disconnect(){}}};onSpotifyWebPlaybackSDKReady()",content_type='text/javascript')
        if 'api.spotify.com' not in u:return rt.abort()
        path=u.split('/v1')[1];adv();j=None
        if path.startswith('/search'):
            m=re.search('isrc%3AI(\d)',path);j={'tracks':{'items':[] if m and m[1]=='1' else [tr('D'+m[1])] if m else [dict(tr('Tube','V1'),artists=[{'name':'Vrai'}])] if 'q=tube' in path and 'offset=0' in path else []}}
        elif path.startswith('/me/player/play'):pl.update(uri=json.loads(rq.post_data)['uris'][0],t0=time.time());pl['log'].append('play '+pl['uri'][-2:]+' '+path[-6:])
        elif path.startswith('/me/player/queue'):x=re.search('uri=([^&]+)',path)[1].replace('%3A',':');pl['q'].append(x);pl['log'].append('queue '+x[-2:])
        elif path.startswith('/me/player/next'):pl.update(uri=pl['q'].pop(0),t0=time.time());pl['log'].append('next')
        elif path=='/me/player/devices':
            pl['dv']=pl.get('dv',0)+1;j={'devices':[] if pl['dv']==1 else [{'id':'TV','name':'Salon','type':'TV'},{'id':'TAB','name':'Galaxy Tab','type':'Tablet'}]}
        elif path=='/me/player':
            if pl['uri']:j={'is_playing':True,'progress_ms':int((time.time()-pl['t0'])*1000),'item':tr(pl['uri'][14:])}
        rt.fulfill(status=200 if j else 204,json=j,headers=H) if j else rt.fulfill(status=204,headers=H)
    pg,errs=page(spot,"localStorage.setItem('lejuke_tok',JSON.stringify({a:'x',r:'y',x:Date.now()+36e5}))")
    pg.wait_for_timeout(300);pg.evaluate("doImport('https://www.deezer.com/fr/playlist/42')");pg.wait_for_timeout(500)
    print(pg.evaluate("[st.playlists[0].name,st.playlists[0].tracks.length]"))
    pg.evaluate("st.slots=[];st.sugs=[];draw()");pg.click('[data-a=start]')
    hist=[]
    for i in range(38):
        pg.wait_for_timeout(2000);hist.append(pg.evaluate("st.cur&&st.cur.t.title+(err?' '+err:'')"))
    print(pl['log']);print(hist);print('mort',pg.evaluate("st.playlists[0].tracks.map(t=>!!t.dead)"),errs)

    pg.close()
    pl.update(uri=None,q=[],log=[])
    N="""window._dz=null;window.Natif={nom:()=>'Galaxy Tab',modele:()=>'SM-X200',spotify(){window._sp=(window._sp||0)+1;return true},ouvrir(u){window._u=u;return true},verrou(b){window._v=b},installe:()=>true,dessus:()=>false,reglage(k){window._r=k},
     deezer(id){window._dz={id,t0:Date.now(),t:id=='3'?'Tube Rare':'?',on:true};return true},media(p,o,x){(window._m=window._m||[]).push(o);if(o=='pause'&&_dz)_dz.on=false},etat(){return JSON.stringify({acces:true,joue:!!(_dz&&_dz.on),pos:_dz?Date.now()-_dz.t0:0,titre:_dz?_dz.t:''})}};"""
    TK="localStorage.getItem('lejuke_tok')||localStorage.setItem('lejuke_tok',JSON.stringify({a:'x',r:'y',x:Date.now()+36e5}))"
    pg,errs=page(spot,N+TK)
    pg.evaluate("doImport('https://www.deezer.com/fr/playlist/42')");pg.wait_for_timeout(500);pg.evaluate("st.slots=[];st.sugs=[];draw()");pg.click('[data-a=start]');pg.wait_for_timeout(9000)
    print('natif',pl['log'],pg.evaluate("[window._sp,appId,running,err,!!$('#sdkjs')]"))
    print('recherche',pg.evaluate("search('tube').then(r=>r.map(t=>[t.title,t.artists[0],!!t.uri,t.dz]))"))
    pg.fill('#q','tube');pg.wait_for_timeout(900);pg.click('.strip:has-text("Inconnu")');pg.wait_for_timeout(500);print(pg.inner_text('#toast'))
    pg.evaluate("st.playlists[0].tracks[1].noDz=Date.now();st.sugs[0].next=true;st.lock=null;advance()");pg.wait_for_timeout(3000);print('deezer en cours',pg.evaluate("[st.cur.t.title,st.cur.via,_dz.id,Math.round(progress()/1000)]"),pl['log'][-1])
    pg.wait_for_timeout(6500);print('retour spotify',pg.evaluate("[st.cur.t.title,st.cur.via,_m,err]"),pl['log'][-1])
    pg.evaluate("kiosk=true;$('#q').value=''");print('bloquee',pg.evaluate("resolve({title:'X',artists:['Y'],dz:9,ms:1}).catch(e=>e.message)"));pg.evaluate("kiosk=false")
    pg.evaluate("st.clientId='a'.repeat(32);login()");pg.wait_for_timeout(200);print(pg.evaluate("window._u")[:170])
    pg.evaluate("view='admin';tab='set';draw()");pg.wait_for_timeout(200);pg.screenshot(path='8.png',full_page=True);pg.click('[data-a=verrou]');print('verrou',pg.evaluate('_v'));pg.evaluate("retour()");print(pg.evaluate('view'),errs)
    pg.close();pg,errs=page(spot,N);pg.evaluate("doImport('https://www.deezer.com/fr/playlist/42')");pg.wait_for_timeout(500);pg.evaluate("st.slots=[];st.sugs=[]");pg.click('[data-a=start]');pg.wait_for_timeout(500);print('deezer seul',pg.evaluate("[st.cur&&st.cur.via,err]"),errs)
    pg.close();pg,errs=page();pg.wait_for_timeout(1300);pg.screenshot(path='0.png');pg.click('[data-a=start]');pg.wait_for_timeout(900);pg.set_viewport_size({'width':820,'height':1180});pg.wait_for_timeout(300);pg.screenshot(path='7.png')
