"""Assemble index.html à partir de haut.html, vue.css.html, moteur.js, reseau.js, vue.js et qr.js."""
R=lambda f:open(f,encoding='utf-8').read()
QR='\n'.join(l for l in R('qr.js').split('\n') if not l.strip().startswith('//') and l.strip())+'\n'
import re,json
V=re.search(r'versionName: (\S+)',R('../android/projet/apktool.yml'))[1]
assert json.loads(R('../version.json'))['v']==V,'version.json et apktool.yml ne disent pas la même version'
open('index.html','w',encoding='utf-8').write(R('haut.html')+R('vue.css.html')+"\n<script>\n/* QR Code Generator for JavaScript, Kazuhiko Arase, licence MIT */\n"+QR+"</script>\n<script>\n"+R('moteur.js').replace('%VERSION%',V)+R('reseau.js')+R('secours.js')+R('assoc.js')+R('vue.js')+R('pc.js')+R('depart.js')+"</script></body></html>\n")
