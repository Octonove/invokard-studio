"""Bar La Yema. Decorado animado de Gallos de Tinta."""
from math import sin, cos, pi, tau
import random
from functools import lru_cache
import cairo

ANCHO, ALTO = 1920, 1080
TINTA='160f28'
NEGRO='100d20'
ORO='ffc562'
MARFIL='fff4cf'
NARANJA='ff6a29'
AGUA='21f3cd'

@lru_cache(maxsize=256)
def _rgb(col):
    return tuple(int(col[k:k+2],16)/255 for k in (0,2,4))

def _color(c,col):
    if isinstance(col,str):
        c.set_source_rgb(*_rgb(col))
    elif isinstance(col,tuple):
        c.set_source_rgba(*_rgb(col[0]),col[1])
    else:
        c.set_source(col)

def _grad(x,y,u,v,*pasos):
    p=cairo.LinearGradient(x,y,u,v)
    for k,col in enumerate(pasos):
        if isinstance(col,str):col=(col,1.)
        p.add_color_stop_rgba(k/(len(pasos)-1),*_rgb(col[0]),col[1])
    return p

def _sombra(c,x,y,rx,ry,col,op=1):
    c.save();c.translate(x,y);c.scale(rx,ry)
    p=cairo.RadialGradient(0,0,0,0,0,1)
    for f,a in ((0,1),(.26,.65),(.6,.21),(1,0)):
        p.add_color_stop_rgba(f,*_rgb(col),op*a)
    c.rectangle(-1,-1,2,2);c.set_source(p);c.fill();c.restore()

def _relleno(c,f,b=None,g=2.5):
    if f is not None:
        _color(c,f)
        if b is None:c.fill()
        else:c.fill_preserve()
    if b is not None:
        _color(c,b);c.set_line_width(g);c.stroke()

def _r(c,x,y,w,h,f,b=None,g=2.5,rad=0):
    if rad:
        rad=min(rad,w/2,h/2)
        c.new_sub_path()
        for i,(cx,cy) in enumerate(((x+w-rad,y+rad),(x+w-rad,y+h-rad),(x+rad,y+h-rad),(x+rad,y+rad))):
            c.arc(cx,cy,rad,(i-1)*pi/2,i*pi/2)
        c.close_path()
    else:c.rectangle(x,y,w,h)
    _relleno(c,f,b,g)

def _e(c,x,y,rx,ry,f,b=None,g=2.5):
    c.save();c.translate(x,y);c.scale(rx,ry);c.new_sub_path();c.arc(0,0,1,0,tau);c.close_path();c.restore()
    _relleno(c,f,b,g)

def _ruta(c,p):
    c.move_to(p[0],p[1])
    for i in range(2,len(p),2):
        c.line_to(p[i],p[i+1])

def _p(c,p,f,b=None,g=2.5):
    _ruta(c,p);c.close_path();_relleno(c,f,b,g)

def _l(c,p,col,g=2.5):
    _ruta(c,p);_relleno(c,None,col,g)

def _s(c,p,col,g=2.5):
    c.move_to(p[0],p[1])
    for i in range(2,len(p),6):c.curve_to(*p[i:i+6])
    _relleno(c,None,col,g)

def _texto(c,cadena,x,y,w,h,f,b=None,g=2,curso=0.):
    c.save()
    c.select_font_face('Impact',cairo.FONT_SLANT_NORMAL,cairo.FONT_WEIGHT_NORMAL)
    c.set_font_size(160)
    a,d,an,al,_,_=c.text_extents(cadena)
    c.translate(x,y)
    c.transform(cairo.Matrix(1,0,-curso,1,0,0));c.scale(w/max(an,1),h/max(al,1))
    c.move_to(-a-an*.5,-d-al*.5);c.text_path(cadena);c.restore()
    _relleno(c,f,b,g)

def _dibujo(w=ANCHO,h=ALTO):
    s=cairo.ImageSurface(cairo.FORMAT_ARGB32,w,h);c=cairo.Context(s)
    c.set_line_join(cairo.LINE_JOIN_ROUND);c.set_line_cap(cairo.LINE_CAP_ROUND)
    return s,c

def _pegar(c,p,x=0,y=0):
    c.set_source_surface(p,x,y)
    c.rectangle(x,y,p.get_width(),p.get_height());c.fill()

def _estrella(c,x,y,r,col):
    _p(c,[x-r,y,x-r*.17,y-r*.16,x,y-r*1.35,x+r*.16,y-r*.16,x+r,y,x+r*.16,y+r*.16,x,y+r*1.35,x-r*.17,y+r*.16],col)


def _piso(c,claro,reflejo):
    # Tarima en perspectiva. La línea de apoyo de los intérpretes está en y=944.
    _r(c,0,792,1920,288,_grad(0,792,0,1080,claro,'372c4a','18182c'))
    _r(c,0,777,1920,19,NEGRO)
    _r(c,0,791,1920,4,reflejo)
    _p(c,[838,794,1082,794,1430,1080,490,1080],_grad(0,794,0,1080,(reflejo,.32),(reflejo,.015)))
    for i in range(-10,11):
        _l(c,[960+i*119,795,960+i*364,1080],(TINTA,.55),4)
    for y in (824,874,962,1072):
        _l(c,[0,y,1920,y],(NEGRO,.72),4)
        _l(c,[0,y+3,1920,y+3],(reflejo,.22),2)

def _foco(c,x,y,vivo,forma):
    _l(c,[x,-5,x,y-18],NEGRO,10)
    _e(c,x,y+30,35,34,MARFIL,NEGRO,5)
    _p(c,[x-86,y+31,x-39,y-31,x-21,y-38,x+19,y-38,x+41,y-30,x+86,y+31],forma,NEGRO,7)
    _r(c,x-90,y+20,180,18,vivo,NEGRO,5,8)
    _l(c,[x-33,y-19,x-54,y+9],(MARFIL,.67),6)
    _p(c,[x-77,y+40,x+77,y+40,x+341,760,x-341,760],_grad(0,y+40,0,760,(vivo,.18),(vivo,0)))
    _sombra(c,x,y+46,184,140,vivo,.69)

def _rotulo(c,titulo):
    if not titulo:return
    for x in (775,1145):_l(c,[x,-5,x,73],NEGRO,9)
    _r(c,690,45,540,121,TINTA,NEGRO,10,19)
    _r(c,699,53,522,103,None,LUZ,4,13)
    for x in (718,1202):
        _e(c,x,105,6,6,LUZ,NEGRO,2)
    _texto(c,titulo.replace('\n',' '),960,105,431,59,MARFIL,curso=.095)

@lru_cache(maxsize=3)
def _fondo(titulo):
    s,c=_dibujo()
    _decorado(c,bool(titulo))
    _r(c,0,0,1920,1080,_grad(0,0,1920,0,(NEGRO,.28),(NEGRO,0),(NEGRO,0),(NEGRO,.28)))
    _r(c,0,936,1920,144,_grad(0,936,0,1080,(NEGRO,0),(NEGRO,.81)))
    _rotulo(c,titulo)
    return s

def pintar(c,t,bpm,titulo,energia):
    pulso=t*bpm*tau/60
    golpe=((1+cos(pulso))*.5)**4*min(1,max(0,energia))
    c.save()
    try:
        c.set_line_cap(cairo.LINE_CAP_ROUND);c.set_line_join(cairo.LINE_JOIN_ROUND)
        _pegar(c,_fondo(titulo))
        _accion(c,t,golpe)
    finally:c.restore()

LUZ='ff7052'

def _botella(c,x,y,k,col):
    c.save();c.translate(x,y);c.scale(k,k)
    _p(c,[-22,0,-22,-73,-9,-91,-9,-123,9,-123,9,-91,22,-73,22,0],col,NEGRO,5)
    _r(c,-13,-129,26,12,ORO,TINTA,3,2)
    _r(c,-21,-62,42,37,'ffe0a4',TINTA,3,4)
    _e(c,0,-44,11,11,col)
    _l(c,[-14,-70,-14,-65],MARFIL,4)
    c.restore()

def _taburete(c,x,y,escala):
    c.save();c.translate(x,y);c.scale(abs(escala),escala)
    for d in (-1,1):
        _l(c,[d*79,0,d*54,-251],NEGRO,29)
        _l(c,[d*79,0,d*54,-251],'a46345',14)
    _r(c,-84,-95,168,15,'e99c5c',TINTA,5,4)
    _r(c,-99,-292,198,54,'a02d46',NEGRO,7,17)
    _r(c,-90,-283,180,13,'ed6542',rad=6)
    _l(c,[-91,-250,91,-250],ORO,4)
    c.restore()

def _decorado(c,letrero):
    _r(c,0,0,1920,797,_grad(0,0,0,760,'2c193d','8b3c44','461e3c'))
    _piso(c,'854342','ffbf6a')
    # Azulejos en la pared y gran luna que da al barrio.
    for i in range(-1,23):
        for j in range(7):
            x=i*90+(j%2)*45;y=j*84
            _r(c,x,y,90,84,('ba633d','c87146','b75641')[(i+2*j)%3],'833837',3)
            _p(c,[x+41,y+8,x+81,y+42,x+41,y+76,x+1,y+42],'a74736')
            _e(c,x+41,y+42,13,13,'ed8a48')
    _r(c,550,-10,820,570,_grad(0,0,0,514,'683151','f6755e','ffd67c'),NEGRO,14)
    _e(c,854,333,115,115,'fff3b7')
    _sombra(c,854,333,300,300,'ffd975',.7)
    a=random.Random(9217)
    for i in range(14):
        x=558+58*i;y=a.randint(293,390)
        _r(c,x,y,58,545-y,'a94c53')
        _r(c,x+8,y-21,13,23,'a94c53')
        _l(c,[x+39,y,x+39,y-52,x+39,y-28,x+25,y-28,x+52,y-28],'72364c',3)
        _r(c,x-2,y,62,7,'763749')
        for k in range(3):
            _r(c,x+9,y+20+k*39,12,22,'6a334c')
            _r(c,x+31,y+20+k*39,12,22,'ffc667' if i%2 else '74374f')
    for x in (560,689,1231,1360):
        _r(c,x-9,0,18,555,NEGRO)
        _l(c,[x-4,0,x-4,555],'a34448',4)
    for x in (0,1384):
        _r(c,x,63,536,451,'562e41',NEGRO,9)
        _r(c,x+17,80,503,412,_grad(0,105,0,501,'2f2035','b35643'),NEGRO,7)
        for y in (271,472):
            _sombra(c,x+275,y-27,430,105,'ffac46',.70)
            for i in range(9):
                _botella(c,x+49+54*i,y,a.uniform(.63,1.22),a.choice(('354769','31726a','aa5937','773042','4a8781')))
            _r(c,x+14,y,506,17,'784044',NEGRO,5)
            _r(c,x+18,y+2,500,5,'ed905b')
    for x in (206,605,1315,1714):
        _foco(c,x,84+32*(x%10%3),'ffca76','217b78')
    # Insignia esmaltada, reloj y toldillo.
    for i in range(11):
        x=562+i*72
        _r(c,x,0,72,126,('ec4951' if i%2==0 else 'ffe9bc'),TINTA,4,30)
        _r(c,x+2,0,68,85,('ec4951' if i%2==0 else 'ffe9bc'))
    if letrero:
        _r(c,717,197,486,180,TINTA,NEGRO,6,74)
        _r(c,730,209,460,156,None,'fc7c49',6,63)
        _texto(c,'LA YEMA',1025,285,270,77,'ffce72',curso=.09)
        _e(c,818,286,55,55,MARFIL,NEGRO,5)
        _e(c,818,286,27,27,'feb52c',NEGRO,4)
        _e(c,810,277,8,7,'fff6bc')
    else:
        _r(c,545,108,827,437,_grad(545,250,1370,250,('482244',.22),('59244d',.51),('482244',.22)))
    _r(c,0,593,1920,193,_grad(0,583,0,791,'552236','8a423b','422137'),NEGRO,8)
    for x in range(0,1920,64):
        _l(c,[x,606,x,774],('311530',.74),5)
        _l(c,[x+6,609,x+6,769],('ffbd68',.28),3)
    _r(c,0,544,1920,61,'e48650',NEGRO,8)
    _r(c,0,554,1920,12,'ffb454')
    _r(c,0,581,1920,14,'953b32')
    _r(c,0,749,1920,14,'d99751',NEGRO,4)
    for x in (122,1798):
        _e(c,x,876,127,22,(NEGRO,.47))
        _taburete(c,x,868,.98)
    # Cafetera, pocillos, grifos y vitrina.
    _r(c,750,451,241,94,'7b696d',NEGRO,6,9)
    _r(c,738,431,263,51,'dd9c65',NEGRO,6,7)
    _r(c,782,482,177,49,'301c34',NEGRO,4)
    for x in (808,858,908):
        _e(c,x,458,13,13,'fcdb9f',TINTA,4)
        _e(c,x,458,5,5,'954546')
        _r(c,x-12,503,33,26,'ffe1ad',NEGRO,4,5)
    _r(c,1048,528,117,15,'b48a72',NEGRO,4)
    for x in (1083,1145):
        _l(c,[x,528,x,443,x-33,443,x-33,459],NEGRO,21)
        _l(c,[x,528,x,443,x-33,443,x-33,459],'daa65b',10)
        _r(c,x-9,399,19,44,'cd5341',TINTA,4,7)
    for x in (179,1660):
        _r(c,x-150,448,300,91,'274455',NEGRO,7,17)
        _e(c,x,507,119,19,MARFIL,TINTA,4)
        for u in (-58,50):
            _r(c,x+u-46,482,92,24,'ffa726',TINTA,4,6)
            _e(c,x+u,482,46,9,'e97526',TINTA,4)
        _r(c,x-140,454,280,75,('65cec3',.25),'f4cd9d',4,13)
        _p(c,[x-80,456,x-23,456,x-79,526,x-136,526],('fff5c3',.26))
        _r(c,x-157,531,314,13,'e29862',NEGRO,5,4)

def _accion(c,t,g):
    _sombra(c,960,300,300,150,'ff7929',.09+g*.19)
    for x in (808,858,908):
        a=9*sin(4*t+x)
        _s(c,[x,502,x+a,490,x-a,481,x+a,468],('ffefda',.53),3.7)
    for i in range(12):
        _e(c,590+(69*i+16*sin(t*1.1+i))%739,389-(t*(13+i)+i*178)%260,2,2,('fff2ab',.36+.19*sin(i+3*t)))
