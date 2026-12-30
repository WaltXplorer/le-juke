"""Assemble index.html à partir de haut.html, vue.css.html, moteur.js et vue.js."""
R=lambda f:open(f,encoding='utf-8').read()
open('index.html','w',encoding='utf-8').write(R('haut.html')+R('vue.css.html')+"\n<script>\n"+R('moteur.js')+R('vue.js')+"</script></body></html>\n")
