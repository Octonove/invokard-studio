"""Objetos de la batalla, trazados en coordenadas locales.
El centro es (0,0). El marco de detalle ocupa unos 580 x 550 px.
"""
from math import sin, cos, pi, tau
from .escena import _r as R,_e as E,_l as L,_p as P,_texto as T,_color as color,_estrella as estrella,_grad as grad,_sombra as sombra
from .grafica import NOCHE as N, CREMA as C, SOL as A, AGUA as V, suave, letras
M='f13454'
def marco(c,x=0,y=0,z=1,a=0):
    c.save();c.translate(x,y);c.rotate(a);c.scale(max(.001,z),max(.001,z))
def orla(c,t,tono,r=245):
    marco(c,0,0,r/245)
    sombra(c,8,20,390,380,N,.7)
    for k in range(13):
        a=k*tau/13+.025*sin(2*t);d=270+22*sin(4*t+3*k)
        P(c,[198*cos(a-.2),198*sin(a-.2),d*cos(a),d*sin(a),198*cos(a+.2),198*sin(a+.2)],C,N,7)
    E(c,0,0,238,238,grad(0,-248,0,238,tono,'c44143' if tono==A else '126d85'),N,10)
    E(c,0,0,230,230,None,C,5)
    for i in range(-10,11):
        for j in range(-10,11):
            if i*i+j*j<100:E(c,i*21,j*21,2.1+.8*sin(i*.7+t),2.1+.8*sin(i*.7+t),(N,.27))
    for k in range(3):
        estrella(c,(-1 if k!=1 else 1)*(213+16*cos(t+k)),(-1 if k==2 else 1)*(141+14*sin(t+k)),14+9*sin(6*t+k),C)
    c.restore()
def emblema(c,p=1,r=1):
    if r>.001:
        c.arc(0,0,137,-pi/2,-pi/2+tau*r);color(c,N);c.set_line_width(24);c.stroke()
    if p>.001:
        E(c,0,0,64*p,64*p,A,N,9)
        E(c,-18*p,-20*p,13*p,13*p,C)
def factura(c,t,q):
    marco(c,0,-5,1,.04)
    R(c,-196,-240,424,504,(N,.64),rad=14)
    R(c,-208,-254,416,505,C,N,10,9)
    for i in range(-5,6):
        E(c,i*34,-232,7,7,N)
    T(c,q['label'].upper(),0,-169,294,57,N,curso=.08)
    L(c,[-170,-113,170,-113],N,5)
    letras(c,q.get('detail','Identidad visual'),0,-65,53,318,N)
    for k in range(3):R(c,-160,-18+k*23,320-64*(k%2),9,('9f6871',.58))
    L(c,[-165,72,165,72],N,5)
    T(c,q['value'],0,150,240,92,N,curso=.07)
    if t>.3:
        p=suave((t-.3)/.22)
        marco(c,0,148,1,-.068)
        c.scale(1,.49);c.arc(0,0,165,pi,pi+2.18*pi*p);color(c,M);c.set_line_width(15);c.stroke()
        c.restore()
    c.restore()
def publico(c,t,alto=130,vivo=1):
    """Primera fila del corro. Cada brazo tiene su propio desfase."""
    for k in range(10):
        x=k*218+8;y=1116-alto+vivo*25*sin(8*t+k)
        marco(c,x,y,1+.07*sin(8*k))
        for d in (-1,1):
            marco(c,50*d,65,1,d*(.32+.34*sin(t*7+k)))
            h=119+28*cos(t*10+k*1.7)
            P(c,[-36,20,-21,-h,19,-h,40,18],N)
            R(c,-34,-h-41,68,65,N,rad=16)
            for i in range(4):R(c,-35+i*17,-h-53-i%2*6,20,37,N,rad=8)
            L(c,[-17,-h+31,14,-h+32],(A if k%3 else V,.85),10)
            c.restore()
        E(c,0,9,65,71,N);E(c,0,98,93,65,N)
        c.restore()
