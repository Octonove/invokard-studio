"""Dirección y composición de Gallos de Tinta. Coordenadas de pantalla en píxeles."""
from math import sin,cos,tau
from functools import lru_cache
import random,cairo


NOCHE='160e25'; CREMA='fff4d8'; AGUA='28f5d0'; SOL='ffb436'; FUEGO='ff6334'; BLANCO='ffffff'
def tope(x):return min(1.,max(0.,x))
def suave(x):
    v=tope(x)
    return v*v*(3-2*v)
def entrada(x):
    return 1-((1-tope(x))**3)*(1-2.88*tope(x))
@lru_cache(None)
def rgb(s):return tuple(q/255 for q in bytes.fromhex(s))
def color(c,s,a=1):c.set_source_rgba(*rgb(s),tope(a))
def placa(c,x,y,w,h,tinta,op=1,des=20):
    color(c,tinta,op);c.move_to(x+des,y);c.line_to(x+w,y);c.line_to(x+w-des,y+h);c.line_to(x,y+h);c.close_path();c.fill()
def fuente(c,h):
    c.select_font_face('Impact',cairo.FONT_SLANT_NORMAL,cairo.FONT_WEIGHT_NORMAL)
    c.set_font_size(h)
def letras(c,s,x,y,h,mx,tono=CREMA,borde=0,ital=.065):
    if not s:return
    c.save();fuente(c,h)
    ex=c.text_extents(s);ancho=max(1,ex.width)
    c.translate(x,y);c.scale(min(1,mx/ancho),1);c.transform(cairo.Matrix(1,0,-ital,1,0,0))
    c.move_to(-ex.x_bearing-ancho/2,-ex.y_bearing-ex.height/2)
    c.text_path(s)
    if borde:
        color(c,NOCHE);c.set_line_width(borde);c.stroke_preserve()
    color(c,tono);c.fill();c.restore()
def grito(c,s,x,y,mx,h,tono,angulo=-.075):
    c.save();c.translate(x,y);c.rotate(angulo)
    letras(c,s,0,h*.07,h,mx,FUEGO,max(13,h*.13),.125)
    letras(c,s,0,0,h,mx,tono,max(7,h*.069),.125)
    c.restore()
def rayos(c,x,y,t,n,tono,amplitud=.08,rmin=450):
    c.save();c.translate(x,y)
    for k in range(n):
        a=k*tau/n+.041*sin(13*k+.3*t)+.014*t
        radio=rmin*(1+.14*sin(k*376+t*5))
        color(c,tono,amplitud*(.7+.3*sin(k*2)))
        c.move_to(radio*cos(a),radio*sin(a));c.line_to(2300*cos(a-.041),2300*sin(a-.041));c.line_to(2300*cos(a+.041),2300*sin(a+.041));c.fill()
    c.restore()
def sticker(c,s,x,y,w,h,tono):
    c.save();c.translate(x,y);c.rotate(-.021)
    placa(c,-w/2-5,-h/2-4,w+10,h+10,NOCHE)
    placa(c,-w/2,-h/2,w,h,tono)
    letras(c,s,0,-1,h*.72,w-50,NOCHE)
    c.restore()
def telon(c,ancho,alto,t,tono):
    for k in range(5):
        d=(t-.024*k)/.21
        if not 0<d<1:continue
        y=k*alto/5-1
        placa(c,ancho*(-1.45+2.55*d)-20,y,ancho*.96,alto/5+4,NOCHE,1,70)
        placa(c,ancho*(-1.48+2.55*d),y,ancho*.84,alto/5+4,tono,1,70)
def titulo(c,d,p,colores):
    # Presentación de las dos esquinas en la pausa anterior a la primera estrofa.
    for j,(nom,tono) in enumerate(zip(d,colores)):
        x=[474,1480][j]
        delta=entrada((p-.21*j)/.34)
        if delta>0:sticker(c,nom,x+(-1 if not j else 1)*880*(1-delta),873,480 if j else 754,122,tono)
    tam=entrada((p-.51)/.22)
    if tam>.05:
        c.save();c.translate(960,674);c.scale(tam,tam)
        grito(c,'VS',0,0,331,212,CREMA);c.restore()

def particulas(c,t,w,h,vel=1):
    r=random.Random(236)
    for i in range(66):
        x=(r.random()*w+65*sin(i+3*t))%w
        y=(r.random()*(h+100)+t*(170+210*r.random())*vel)%(h+100)-55
        c.save();c.translate(x,y);c.rotate(i+5*t);color(c,[SOL,AGUA,FUEGO,CREMA][i%4],.85)
        c.rectangle(-9,-5,18,4+10*abs(sin(t*4+i)));c.fill();c.restore()

def dividir(p,n):
    if n<=1 or len(p)<2:return [p]
    total=sum(len(w[2])+1 for w in p)
    ind=min(range(1,len(p)),key=lambda k:abs(sum(len(w[2])+1 for w in p[:k])-total/n)-(2 if p[k-1][2][-1] in ',.?!' else 0))
    return [p[:ind]]+dividir(p[ind:],n-1)

def cartela(c,t,q,col):
    # Dos renglones por sentido y un color diferente por esquina.
    desde=q['start']; hasta=q['end']
    if t<desde-.08 or t>hasta+.23:return
    p=q['words'];k=len(p)//2 if len(q['text'])>31 else 0
    if k and (min(k,len(p)-k)<3 or max(sum(len(z[-1]) for z in l) for l in [p[:k],p[k:]])>33):
        lineas=dividir(p,2)
    else:lineas=[p[:k],p[k:]] if k else [p]
    fs=80
    fuente(c,fs)
    for j,r in enumerate(lineas):
        y=977-(len(lineas)-1-j)*(fs+4)+13*(1-entrada((t-desde+.081)/.15))
        anchos=[c.text_extents(a[2].upper()).x_advance for a in r];esp=fs*.195
        suma=sum(anchos)+(len(r)-1)*esp
        c.save();c.translate(960,y);c.scale(min(1,1660/max(1,suma)),1)
        placa(c,-suma/2-41,-fs*.54,suma+82,fs*1.07,NOCHE,.97,16)
        x=-suma/2
        for (a,b,txt),an in zip(r,anchos):
            activo=a-.015<=t<b-.015
            if activo:placa(c,x-7,-fs*.51,an+14,fs*1.055,col,1,9)
            letras(c,txt.upper(),x+an/2,-1,fs*.94,an+4,NOCHE if activo else CREMA)
            x+=an+esp
        c.restore()
