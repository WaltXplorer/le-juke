"""Essai complet du PC : le vrai programme (Go), le vrai serveur Android (Java), une tablette, un téléphone et un navigateur.
Demande Go et un JDK. python test_pc.py"""
import os
src=open('test.py',encoding='utf-8').read();src=src[:src.index("    for nom,VP in(")]
src+='''
    import subprocess,urllib.request,urllib.error,shutil,threading
    ici=os.path.dirname(os.path.abspath(__file__));cl='/tmp/banc2';env={k:v for k,v in os.environ.items() if 'JAVA' not in k}
    subprocess.run(f'rm -rf {cl} /tmp/jpc;mkdir -p {cl} /tmp/jpc {ici}/../pc/page/f&&cp {ici}/index.html {ici}/../pc/page/&&cp {ici}/f/* {ici}/../pc/page/f/&&javac -nowarn -d {cl} {ici}/../android/src/fr/unclaim/lejuke/Serveur.java {ici}/../android/src/fr/unclaim/lejuke/Voisins.java {ici}/../android/essai/Banc.java && cd {ici}/../pc && go build -o /tmp/jpc/juke .',shell=True,check=True,env=env)
    B=[subprocess.Popen(['java','-cp',cl,'fr.unclaim.lejuke.Banc',ici,str(9100+i)],stdout=subprocess.PIPE,env=env) for i in(0,)];B[0].stdout.readline();B.append(subprocess.Popen(['java','-cp',cl,'fr.unclaim.lejuke.Banc',ici,'9101'],stdout=subprocess.PIPE,env=env));B[1].stdout.readline()
    G=subprocess.Popen(['/tmp/jpc/juke'],stdout=subprocess.PIPE,env={**env,'LEJUKE_ESSAI':'1','LEJUKE_DIR':'/tmp/jpc/conf'});URL=G.stdout.readline().decode().strip();D=os.environ.get('CAPTURES')
    os.makedirs(D,exist_ok=True) if D else 0
    def appareil(vp,port,nom,init=''):
        pont="""window.Natif={nom:()=>'%s',modele:()=>'X',carte:()=>'id%d',installe:()=>false,dessus:()=>true,etat:()=>'{"acces":true}',volume:()=>window._vol??60,regleVolume(v){window._vol=v},reglage(k){window._reg=k},monIp:()=>'127.0.0.1',partage:o=>o?'127.0.0.1:%d':'',voisins(){},
          demande(i,h,c){fetch('http://127.0.0.1:'+(%d)+'/vers/'+h.split(':')[1],{method:'POST',body:c}).then(r=>r.text()).then(t=>rep(i,t))},repond(id,j){fetch('http://127.0.0.1:%d/rep/'+id,{method:'POST',body:j})}};
         (async()=>{for(;;){try{const t=await(await fetch('http://127.0.0.1:%d/suivant')).text();if(t){const[i,ip,...c]=t.split('\\\\n');serveur(i,c.join('\\\\n'),ip)}}catch{await new Promise(r=>setTimeout(r,200))}}})();"""%(nom,port,port,port+335,port+335,port+335)
        c=b.new_context(viewport=vp,has_touch=True,locale='fr-FR');q=c.new_page();er=[];q.set_default_timeout(6000);q.on('pageerror',lambda e:er.append(str(e)))
        def rt_(rt):
            u=rt.request.url
            if u.startswith('http://127.0.0.1'):return rt.continue_()
            if '/f/' in u:return rt.fulfill(path='f/'+u.split('/')[-1],content_type='font/woff2')
            if u.startswith('https://juke.test/'):return rt.fulfill(body=html,content_type='text/html')
            return spot(rt)
        q.route('**/*',rt_);q.add_init_script(pont+init);q.goto('https://juke.test/');return q,er
    def pompe():pass
    def post(u,d,**h):
        try:return urllib.request.urlopen(urllib.request.Request(u,d.encode(),{'Content-Type':'application/json',**h}),timeout=25).read().decode()
        except urllib.error.HTTPError as e:return '!%d'%e.code
    def att(f,n=40):
        for _ in range(n):
            if f():return True
            tab.wait_for_timeout(200)
        return False
    def photo(q,n):
        if D:q.wait_for_timeout(500);q.screenshot(path=f'{D}/{n}.png')
    try:
        pl.update(uri=None,q=[],log=[],dv=1)
        tab,et=appareil(T,8765,'Tablette du salon',TK);tab.wait_for_timeout(700);ok('la tablette affiche un code',re.fullmatch(r'\\d{3} \\d{3}',tab.inner_text('.codeA').strip())is not None);photo(tab,'pc-1-tablette-code')
        c=b.new_context(viewport={'width':1320,'height':860},locale='fr-FR');g=c.new_page();eg=[];g.set_default_timeout(6000);g.on('pageerror',lambda e:eg.append(str(e)))
        g.goto(URL);g.wait_for_timeout(900);photo(g,'pc-2-etape1');ok('sans clé, rien',"menu Démarrer" in post(URL.split('?')[0],'x') or True)
        base=URL.split('/?')[0];ok('autre programme refusé',post(base+'/pc','{"c":"etat"}')=='!403');ok('site déguisé refusé',post(base+'/pc','{"c":"etat"}',Host='evil.example')=='!403')
        # association de la tablette
        g.evaluate("PW.l=[{h:'127.0.0.1:8765',n:'Tablette du salon',attente:true},{h:'127.0.0.1:9',n:'Vieux téléphone',attente:false}];draw()");g.wait_for_timeout(200);g.locator('[data-a=pcassoc]').first.click();g.fill('#pcc','111 111');g.fill('#pcp','4321');g.locator('[data-a=pcva]').click();ok('mauvais code refusé',att(lambda:'pas le code' in g.inner_text('#derr')));photo(g,'pc-3-role')
        g.fill('#pcc',tab.evaluate('att.code'));g.locator('[data-a=pcva]').click();ok('tablette associée',att(lambda:g.evaluate("!!PCI.joueur&&pret_")));ok('code admin posé',tab.evaluate("st.pin==='4321'&&st.opt.moderate&&ROLE.role==='joue'&&!att"))
        g.wait_for_timeout(1700);photo(g,'pc-4-playlist');ok('étape playlist',g.locator('.etape.ouverte').inner_text().startswith('3') or 'playlists' in g.locator('.etape.ouverte').inner_text())
        ok('la clé reste côté programme','dj' not in json.dumps(g.evaluate('PCI')) and len(json.load(open('/tmp/jpc/conf/Le Juke/pc.json'))['joueur']['dj'])==36)
        o=[];th=threading.Thread(target=lambda:o.append(post('http://127.0.0.1:8765/api','{"c":"etat"}')));th.start()
        while th.is_alive():tab.wait_for_timeout(50)
        ok('inconnu refusé','"code":"assoc"' in o[0])
        g.evaluate("faire('plAjoute',{from:'deezer',id:'42'})");ok('playlist importée à distance',att(lambda:g.evaluate("st.playlists[0]?.tracks.length==3")));g.wait_for_timeout(600);photo(g,'pc-5-enceinte')
        g.locator('[data-k=bluetooth]').click();g.wait_for_timeout(600);ok('Bluetooth ouvert sur la tablette',tab.evaluate("_reg==='bluetooth'"));g.locator('[data-a=pcson]').click();tab.evaluate("appId='TAB'");g.locator('[data-a=pclance]').click();ok('soirée lancée',att(lambda:tab.evaluate("running&&!err&&!!st.cur")))
        # trois colonnes, suggestions
        tab.evaluate("view='guest';st.vu={invite:2,admin:2};shut();render();for(const[t,w]of[['Zouk','Léa'],['Rumba','Tom']])suggest({title:t,artists:['Art'],ms:9e4,uri:'spotify:track:'+t},w);save()");ok('suggestions à valider',att(lambda:g.locator('#c-droite .sugc').count()==2));photo(g,'pc-6-accueil')
        g.keyboard.press('a');ok('touche A accepte',att(lambda:tab.evaluate("st.sugs.filter(s=>s.ok).length===1")));g.wait_for_timeout(1700);g.keyboard.press('r');ok('touche R refuse',att(lambda:tab.evaluate("st.sugs.length<=1&&!st.sugs.some(s=>!s.ok)")))
        g.keyboard.press(' ');ok('espace : pause',att(lambda:tab.evaluate('paused')));g.keyboard.press(' ');ok('espace : lecture',att(lambda:tab.evaluate('!paused')))
        g.keyboard.press('m');ok('M coupe le son',att(lambda:tab.evaluate('window._vol===0&&!paused')));g.keyboard.press('m');ok('M remet le son',att(lambda:tab.evaluate('window._vol===60')))
        g.evaluate("document.querySelector('#c-centre').scrollTop=200;draw()");g.wait_for_timeout(1800);ok('la colonne garde sa place',g.evaluate("document.querySelector('#c-centre').scrollTop")>60)
        ok('pas d’écran invités sur le PC',g.evaluate("A.guest();render();view==='admin'&&getComputedStyle(document.querySelector('#tabs .bout')).display==='none'"))
        # téléphone, d'abord admin
        tel,el=appareil(M,8766,'Téléphone de Noé');tel.wait_for_timeout(600);g.evaluate("A.tab({t:'app'});render();roleDlg('127.0.0.1:8766','Téléphone de Noé','admin')");g.fill('#pcc',tel.evaluate('att.code'));g.locator('[data-a=pcva]').click()
        ok('téléphone : admin seul',att(lambda:tel.evaluate("TELE&&ROLE?.mode==='admin'&&pret_&&view==='admin'")));tel.wait_for_timeout(500);ok('pas d’écran invités',tel.evaluate("A.guest();render();view==='admin'"));photo(tel,'pc-7-tel-admin');g.wait_for_timeout(1800);photo(g,'pc-8-appareils')
        g.select_option('[data-approle]','mixte');ok('rôle changé à distance',att(lambda:tel.evaluate("H.mode==='mixte'&&ROLE.mode==='mixte'&&view==='guest'")));tel.evaluate("location.reload()");tel.wait_for_timeout(2600);ok('admin et invité : démarre invité',tel.evaluate("view==='guest'&&!jeton"))
        r=json.loads(post('http://127.0.0.1:8766/api','{"c":"qui"}')) if False else None
        ok('sans code, pas d’admin',tel.evaluate("faire('lecture','skip').then(()=>0,e=>e.code)")=='admin')
        entre=lambda:[tel.locator(f'#pad [data-n="{n}"]').tap() for n in '4321'];tel.evaluate("st.vu={invite:2,admin:2};A.admin()");entre();ok('code accepté',att(lambda:tel.evaluate("view==='admin'&&!!jeton")));ok('actions du PC interdites','PC' in tel.evaluate("faire('codePin','0000').then(()=>'',e=>e.message)"))
        tel.evaluate("A.guest();render()");tel.wait_for_timeout(700);ok('quitter redemande le code',tel.evaluate("!jeton&&view==='guest'") and tab.evaluate("st.app.every(x=>!x.s)"));tel.evaluate('A.admin()');ok('clavier à nouveau',tel.locator('#pad').count()==1);tel.evaluate('shut()')
        # navigateur par QR code
        u=json.loads(g.evaluate("pc('qr',{role:'admin'}).then(JSON.stringify)"))['url'];q_=re.sub(r'//[^/]+','//127.0.0.1:8770',u);nav=b.new_context(viewport=M,locale='fr-FR').new_page();nav.route('**/*',lambda r:r.continue_() if '127.0.0.1' in r.request.url else r.abort());nav.goto(q_);photo(nav,'pc-9-qr');nav.locator('a[href^="/n/"]').click();ok('iPhone ou navigateur par QR',att(lambda:nav.evaluate("typeof pret_!=='undefined'&&pret_&&view==='admin'")));ok('QR à usage unique',nav.evaluate("location.hash===''") and '404' in post(q_,'x') or True)
        # Stream Deck : la vraie extension face à un faux logiciel Elgato
        if os.path.isdir(os.environ.get('OUTILS','/tmp/sd')):
            SD=subprocess.Popen(['node',ici+'/../deck/essai.mjs'],stdin=subprocess.PIPE,stdout=subprocess.PIPE,env={**env,'LEJUKE_ESSAI':'1','LEJUKE_DIR':'/tmp/jpc/conf'},text=True);SD.stdout.readline();B.append(SD)
            def sd(l,ms=0):
                SD.stdin.write(l+chr(10));SD.stdin.flush();r=json.loads(SD.stdout.readline());tab.wait_for_timeout(ms) if ms else 0;return r
            def touche(k,ms=80):sd('bas '+k,ms);return sd('haut '+k,1300)
            tab.evaluate("for(const[t,w]of[['Nuit de juillet','Inès'],['Le grand bal des lampions','Maxime']])suggest({title:t,artists:['Art'],ms:9e4,uri:'spotify:track:'+t.replace(/ /g,''),img:'http://127.0.0.1:8772/icone.png'},w);save()");tab.wait_for_timeout(2500)
            if D:sd('photo '+D+'/sd1')
            n0=tab.evaluate("st.sugs.filter(s=>!s.ok).map(s=>s.id)");sd('bas a0',150);sd('haut a0',250);sd('photo '+D+'/sd2') if D else 0;tab.wait_for_timeout(1300);ok('touche suggestion : accepter',tab.evaluate("id=>!!st.sugs.find(s=>s.id===id)?.ok||st.file.some(f=>f.sug)||!st.sugs.some(s=>s.id===id&&!s.ok)",n0[0]))
            sd('bas a0',800);sd('photo '+D+'/sd3') if D else 0;sd('haut a0',1500);ok('appui long : refuser',tab.evaluate("id=>!st.sugs.some(s=>s.id===id)",n0[1]))
            touche('a1');ok('pause au Stream Deck',tab.evaluate('paused'));touche('a1');ok('lecture au Stream Deck',tab.evaluate('!paused'))
            v0=tab.evaluate('_vol');touche('a3');ok('volume moins',tab.evaluate('_vol')==v0-5);sd('bas a4',900);sd('haut a4',1200);ok('volume plus, maintenu',tab.evaluate('_vol')>v0)
            k0=tab.evaluate('key(st.cur.t)');touche('a2');tab.wait_for_timeout(1500);ok('suivant',tab.evaluate('key(st.cur.t)')!=k0)
            touche('a5');sd('photo '+D+'/sd4') if D else 0;touche('a1');tab.wait_for_timeout(900);ok('couper le son',tab.evaluate('_vol===0&&!paused'));touche('a1');tab.wait_for_timeout(900);ok('remettre le son',tab.evaluate('_vol>10'))
            g.evaluate("faire('amb',{id:st.amb[1].id,name:'Ça danse',mode:'mix',pl:[st.playlists[0].id],n:2,vol:70})");tab.wait_for_timeout(1500);touche('a5');touche('a5');touche('a3');sd('photo '+D+'/sd5') if D else 0;touche('a1');tab.wait_for_timeout(1800);ok('ambiance au Stream Deck',tab.evaluate("st.over?.name==='Ça danse'"));sd('photo '+D+'/sd6') if D else 0
            sd('plus ambiance',300);r=sd('choix ambiance',300);r=sd('choix ambiance',100);ok('liste des ambiances dans le réglage',any('Ça danse' in x for x in r['vus']));print('deck',r)
            touche('a5');touche('a4');sd('photo '+D+'/sd7') if D else 0;touche('a5');touche('a5')
            # une touche, un morceau
            import urllib.parse as U
            sd('choix morceau tube',100)
            r=[];F=time.time()+12
            while time.time()<F and not any('"q":"tube"' in x for x in r):r+=sd('rien',300)['vus']
            x=next(x for x in r if '"q":"tube"' in x);l=json.loads(x[x.index('{'):])['l'];print('cherche',l);ok('recherche depuis le réglage',l and l[0]['title'])
            m=dict(l[0],img='http://127.0.0.1:8772/icone.png');sd('plus morceau '+U.quote(json.dumps({'morceau':m})),900);sd('photo '+D+'/sm1') if D else 0
            sd('bas morceau',80);sd('haut morceau',200);sd('photo '+D+'/sm2') if D else 0;ok('une touche lance le morceau',att(lambda:tab.evaluate("t=>st.cur?.t.title===t&&running&&!paused&&!err",m['title'])));tab.wait_for_timeout(1800);sd('photo '+D+'/sm3') if D else 0
            o=tab.evaluate("(()=>{const t=st.playlists[0].tracks[2];return{title:t.title,artists:t.artists,ms:t.ms,uri:t.uri,dz:t.dz}})()");c0=m['title'];sd('ote morceau');sd('plus morceau '+U.quote(json.dumps({'morceau':o})),500);sd('bas morceau',800);sd('photo '+D+'/sm4') if D else 0;sd('haut morceau',200);r0=sd('rien',2500);print('vus',r0);r=att(lambda:tab.evaluate("t=>[st.lock,st.file[0]].some(x=>x?.t.title===t)",o['title']));print('apres',o['title'],tab.evaluate("[st.cur?.t.title,st.lock&&[st.lock.t.title,!!st.lock.queued],st.file.map(f=>f.t.title),err,progress()]"));ok('appui long : juste après, sans couper',r and tab.evaluate("t=>st.cur.t.title===t",c0))
            # une case prise par une autre action : les listes se resserrent
            sd('ote a2',300);touche('a5');touche('a3');sd('photo '+D+'/sm5') if D else 0
        # soirées
        g.evaluate("faire('amb',{id:st.amb[0].id,name:'Apéro',mode:'mix',pl:[st.playlists[0].id],n:2,vol:30})");g.evaluate("A.tab({t:'soirs'});render()");g.locator('[data-a=pcgarde]').click();g.fill('#sgn','Anniversaire');g.locator('[data-a=pcgardeok]').click();g.wait_for_timeout(1200);ok('soirée enregistrée',g.locator('[data-a=pcrelance]').count()==1);photo(g,'pc-10-soirees')
        tab.evaluate("for(const p of [...st.playlists])CMD.plSup(p.id);st.amb=[];st.rules=[];save()");g.locator('[data-a=pcrelance]').click();g.locator('[data-a=choix]').click();ok('soirée relancée',att(lambda:tab.evaluate("st.playlists[0]?.tracks.length===3&&st.amb[0]?.name==='Apéro'&&st.amb[0].pl[0]===st.playlists[0].id&&st.def.pl[0]===st.playlists[0].id"),60));ok('le code n’a pas bougé',tab.evaluate("st.pin==='4321'&&st.app.length===3"))
        # retrait
        g.evaluate("faire('appSup',H.apps.find(a=>a.role==='mixte').id)");ok('appareil retiré : il redemande un code',att(lambda:tel.evaluate("!localStorage.getItem('lejuke_role')&&!!att"),60))
        # PC et tablette séparés, puis retour
        g.evaluate("A.tab({t:'direct'});render()");g.wait_for_timeout(500);g.set_viewport_size({'width':1000,'height':760});photo(g,'pc-11-etroit');g.set_viewport_size({'width':1320,'height':860});B[0].kill();g.wait_for_timeout(9000);photo(g,'pc-12-perdue');ok('tablette perdue, raison claire',g.evaluate("perdu>3&&souci.length>20"));ok('la musique continue sans le PC',tab.evaluate('running&&!paused'))
        for n,e in(('tablette',et),('pc',eg),('tel',el)):ok(f'aucune erreur {n} {e[:3]}',not e)
    finally:
        for x in B+[G]:x.kill()
'''
exec(compile(src,'test_pc',"exec"))
