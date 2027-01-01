"""Prépare les polices de l'extension à partir de celles de l'appli (pip install fonttools brotli)."""
import os
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer
os.chdir(os.path.dirname(os.path.abspath(__file__)))
def fait(src,w,nom,out,poids):
    f=TTFont('../web/f/'+src)
    if 'fvar' in f:f=instancer.instantiateVariableFont(f,{a.axisTag:w if a.axisTag=='wght' else min(a.maxValue,28) if a.axisTag=='opsz' else a.defaultValue for a in f['fvar'].axes})
    for r in f['name'].names:
        if r.nameID in(1,16):r.string=nom
        if r.nameID in(2,17):r.string='SemiBold' if poids==600 else 'Regular'
    f['OS/2'].usWeightClass=poids;f.flavor=None;f.save('fr.unclaim.lejuke.sdPlugin/bin/'+out)
fait('instrument.woff2',450,'Instrument Sans','texte.ttf',400);fait('instrument.woff2',620,'Instrument Sans','gras.ttf',600);fait('bodoni-normal.woff2',500,'Bodoni Moda','titre.ttf',400)
