"""Assemble index.html à partir de haut.html, vue.css.html, moteur.js, reseau.js, vue.js et qr.js."""
R=lambda f:open(f,encoding='utf-8').read()
QR='\n'.join(l for l in R('qr.js').split('\n') if not l.strip().startswith('//') and l.strip())+'\n'
open('index.html','w',encoding='utf-8').write(R('haut.html')+R('vue.css.html')+"\n<script>\n/* QR Code Generator for JavaScript, Kazuhiko Arase, licence MIT */\n"+QR+"</script>\n<script>\n"+R('moteur.js')+R('reseau.js')+R('vue.js')+"</script></body></html>\n")
