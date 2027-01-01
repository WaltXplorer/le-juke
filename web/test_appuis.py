# Appuis pendant les animations : chacun doit compter.
from playwright.sync_api import sync_playwright
h=open('index.html').read()
with sync_playwright() as p:
    b=p.chromium.launch();bad=0
    for vp in({'width':390,'height':800},{'width':1180,'height':820}):
        g=b.new_context(viewport=vp,has_touch=True).new_page();er=[];g.on('pageerror',lambda e:er.append(str(e)));g.set_default_timeout(3000)
        g.route('**/*',lambda r:r.fulfill(body=h,content_type='text/html') if r.request.url.startswith('https://juke.test/') else r.abort());g.goto('https://juke.test/');g.evaluate("st.vu={invite:2,admin:2};A.start()");g.wait_for_timeout(700);g.evaluate("A.admin();render()")
        T=lambda q:g.locator(q).first.tap(force=True);J=g.evaluate
        for i in range(25):
            T('#tabs [data-t=pls]');g.wait_for_timeout(i*12);T('.grille [data-a=plopen]');g.wait_for_timeout(i*12)
            if not J('!!sel'):bad+=1;print('playlist',i)
            T('[data-a=plein]');g.wait_for_timeout(i*12+30);T('#plein [data-a=toggle]');k=J('paused');T('#plein [data-a=toggle]')
            if J('paused')==k:bad+=1;print('pause',i)
            T('[data-a=pleinx]');g.wait_for_timeout(i*12);T('#tabs [data-t=direct]')
            if J('tab')!='direct' or not J("$('#plein').hidden"):bad+=1;print('retour',i)
        g.wait_for_timeout(600);print('restes',J("document.getAnimations().length"),J("document.querySelectorAll('#pcov>*').length"),er)
    print('appuis perdus :',bad)
