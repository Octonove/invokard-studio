"""Actores de Gallos de Tinta. Dibujo original en vectores, sin imágenes externas.
Llamar a pintar sobre un cairo.Context. El origen lógico está entre los pies.
"""
from functools import lru_cache
from math import sin, cos, pi, hypot, atan2, sqrt
from re import compile as patron
import cairo

T='#171229'
CREMA='#fff4d2'
BLANCO='#fffef6'
ORO='#ffba36'
ORO2='#a84923'
SOL='#ffea85'
IZQ={'piel':'#e69263','media':'#bd5747','osc':'#79333e','luz':'#ffd69a','tela':'#342455','hondo':'#211934','vivo':'#764891','reflejo':'#fdba49','ribete':'#f8517d','pantalon':'#22434b','claro':'#427976','pelo':'#3e2345','mecha':'#804064'}
DER={'piel':'#93503e','media':'#6d2d36','osc':'#491e32','luz':'#f39164','tela':'#f3ece3','hondo':'#b98a99','vivo':'#fffff5','reflejo':'#ffd25c','ribete':'#9b1446','pantalon':'#702245','claro':'#bd3161','pelo':'#211c37','mecha':'#544063'}

MUJER=(False,True)
ANCHO=(.91,.83)
UNIDAD=pi*2
tokens=patron(r'[MLCQZ]|[-+]?(?:\d+(?:\.\d*)?|\.\d+)')

@lru_cache(maxsize=384)
def _color(clave):
    n=clave.lstrip('#')
    return tuple(int(n[i:i+2],16)/255 for i in range(0,len(n),2))

@lru_cache(maxsize=1800)
def _trazo(texto):
    # Construye el trazado una vez y conserva sus curvas Bézier.
    cc=cairo.Context(cairo.RecordingSurface(cairo.CONTENT_COLOR_ALPHA,None))
    pts=iter(tokens.findall(texto))
    for op in pts:
        x=lambda:float(next(pts))
        if op=='M':cc.move_to(x(),x())
        elif op=='L':cc.line_to(x(),x())
        elif op=='C':cc.curve_to(x(),x(),x(),x(),x(),x())
        elif op=='Q':
            a,b=cc.get_current_point()
            q,r,d,e=x(),x(),x(),x()
            cc.curve_to((a+2*q)/3,(b+2*r)/3,(d+2*q)/3,(e+2*r)/3,d,e)
        elif op=='Z':cc.close_path()
        else:raise ValueError((op,texto))
    return cc.copy_path()

class _Dibujo:
    __slots__='c','p','mujer','der','b','gesto','habla','abre','vocal'
    def __init__(self,c,der,b,gesto,habla,boca,vocal):
        self.c=c;self.p=DER if der else IZQ;self.der=der;self.mujer=MUJER[der];self.b=b
        self.gesto=gesto;self.habla=habla;self.abre=boca;self.vocal=vocal
    def estilo(self,fondo,linea,w):
        c=self.c
        if fondo:
            c.set_source_rgb(*_color(fondo))
            if linea and w:c.fill_preserve()
            else:c.fill()
        if linea and w:
            c.set_source_rgb(*_color(linea));c.set_line_width(w);c.stroke()
        else:c.new_path()
    def f(self,color,trazo,w=0,lin=T):
        c=self.c;c.new_path();c.append_path(_trazo(trazo));self.estilo(color,lin,w)
    def l(self,color,w,trazo):
        self.f(None,trazo,w,color)
    def o(self,color,x,y,a,b=None,w=0,lin=T):
        c=self.c;c.save();c.new_path();c.translate(x,y);c.scale(a,a if b is None else b);c.arc(0,0,1,0,UNIDAD);c.restore();self.estilo(color,lin,w)
    def push(self,x=0,y=0,angulo=0,sx=1,sy=1):
        self.c.save();self.c.translate(x,y);self.c.rotate(angulo);self.c.scale(sx,sy)
    def pop(self):self.c.restore()
    def ojo(self,x,y,lejano,parpadeo):
        f,l,o=self.f,self.l,self.o
        p=self.p
        sorpresa=self.gesto=='sorpresa'
        esceptico=(self.gesto=='burla' or not self.habla) and not sorpresa
        cierre=parpadeo
        if self.gesto=='celebra' and not lejano:cierre=.01
        if self.gesto=='ríe':cierre=.01
        if self.mujer:
            alza=1.18 if sorpresa else (.66 if esceptico else .75+.075*sin(self.b))
        else:
            alza=1.31 if sorpresa else (.84 if esceptico and not lejano else 1.13)
        self.push(x,y,0,.7 if lejano else 1,1)
        f(p['osc'],'M-36 0 Q-34 -40 -4 -39 Q31 -37 32 0 Q0 -15 -36 0Z')
        self.push(0,0,0,1,(1.02 if self.mujer else .93)*alza*cierre)
        if cierre<.12:
            self.pop()
            l(T,6,'M-27 4 Q0 -8 25 4')
        else:
            forma='M-28 1 C-21 -23 2 -25 18 -15 Q28 -9 28 7 C13 19 -16 20 -28 1Z' if self.mujer else 'M-28 -7 Q-11 -20 17 -13 Q29 -10 28 3 C24 23 -15 20 -28 -7Z'
            f(BLANCO,forma)
            self.c.save();self.c.append_path(_trazo(forma));self.c.clip()
            f('#c7bed1','M-33 -23 L30 -24 L29 -6 Q13 -16 -3 -12 Q-24 -7 -29 8Z')
            mov=(8.5 if self.mujer else 9.5)+(2 if lejano else 0)+(1 if self.mujer else 2.4)*sin(self.b*.92)
            alto=15 if self.mujer else 14
            self.push(mov,-1+1.5*sin(self.b*1.35),0,.87 if sorpresa else 1,1)
            o(T,0,0,14,alto+2)
            o('#b17635' if self.der else '#13767b',-.5,1,11,alto-1)
            o(T,1,-1,8.5,12)
            o(BLANCO,-4,-7,4.4)
            o(SOL,6,6,2.1)
            self.pop()
            self.c.restore()
            l(T,4.2,forma)
            if self.mujer:
                f(T,'M28 0 C22 -23 -11 -19 -20 -12 L-36 -18 L-31 -9 L-43 -11 L-27 5 C-10 -19 20 -17 28 0Z')
            else:f(T,'M-35 -13 Q1 -26 26 -11 L28 -6 Q-9 -16 -31 -3Z')
            self.pop()
        if not self.mujer:
            l(p['osc'],2.8,'M-22 13 Q-12 22 4 22 M-29 6 L-36 10')
        else:
            l('#753649',2.4,'M-16 16 Q-4 22 6 19')
        # Cejas en piezas independientes. La orientación y el arco cambian con la réplica.
        dy=-12 if sorpresa else (-7 if esceptico and not lejano else -2*sin(2*self.b))
        rot=(-.16 if lejano else .15) if not sorpresa else (.09 if lejano else -.13)
        if self.mujer and not sorpresa:
            dy+=4 if lejano else -7-4*sin(.5*self.b)
            rot+=-.06 if lejano else .07
        elif not self.mujer and self.habla:
            dy-=4*self.abre+4*sin(2*self.b+.6)
        self.push(0,-29+dy,rot,-1 if lejano else 1,1)
        if self.mujer:
            f('#3b203b','M-39 4 Q-27 -17 -11 -14 L31 -1 Q36 10 20 7 L-10 -6 Q-21 -10 -39 4Z')
        else:
            f(T,'M-43 -1 Q-30 -18 -14 -15 L-22 -21 Q-3 -18 13 -10 L33 -5 L32 7 Q17 11 -9 1 Q-24 -4 -43 -1Z')
            l(p['piel'],3,'M-19 -16 L-14 3')
        self.pop();self.pop()

    def labios(self):
        f,l,o=self.f,self.l,self.o
        p=self.p;mujer=self.mujer
        sorpresa=self.gesto=='sorpresa'
        v=self.abre if self.habla else (.48 if sorpresa else .01)
        sonrisa=self.gesto in ('burla','celebra','ríe')
        redonda=(self.habla and self.vocal in 'oóuú' and v>.15) or (sorpresa and not self.habla)
        self.push(55 if mujer else 61,189 if mujer else 193,-.12 if sonrisa else .015,.84 if mujer else 1.03,1)
        if mujer and v<.08 and not sonrisa:
            f('#b42453','M-29 -6 Q-6 -9 0 -7 Q7 -11 24 -4 Q2 16 -29 -6Z')
        if v<.08 and (not sonrisa or self.habla):
            l(T,4.4,'M-29 -6 Q-10 4 23 -1')
            l(p['osc'],3.8,'M-9 10 Q5 14 14 10')
            if mujer:l('#a02942',4.4,'M-17 1 Q4 7 20 1')
        else:
            forma='M-30 -1 C-28 -14 24 -14 28 -1 C34 20 24 31 -2 31 C-22 32 -35 19 -30 -1Z' if redonda else 'M-41 -11 Q-8 -3 32 -10 C36 4 27 25 6 26 Q-23 27 -41 -11Z'
            apertura=(.53 if sonrisa and not self.habla else .19)+v*.9
            self.push(0,-1+(3 if not mujer else 0),0,.55+.25*v if redonda else 1,max(.26,apertura))
            f('#42142a',forma,8,'#b52f44' if mujer else T)
            self.c.save();self.c.append_path(_trazo(forma));self.c.clip()
            if v>.18 or redonda:
                f('#f76771','M-36 30 Q-15 10 5 15 Q24 17 26 35 L-30 37Z')
                l('#ff9a86',3,'M-11 20 Q0 16 6 19')
            if not redonda:
                f(CREMA,'M-48 -20 L32 -20 L31 1 Q4 7 -39 3Z')
                f(BLANCO,'M-31 -9 L29 -11 L28 -4 Q-3 1 -31 -4Z')
                if v<=.18:f(BLANCO,'M-37 12 Q-14 3 35 6 L32 32 L-18 29Z')
                elif v>.58:f(CREMA,'M-36 26 Q-16 20 22 26 L26 32 L-19 34Z')
                if mujer:l(T,1.8,'M-3 -8 L-3 -1')
            self.c.restore()
            l(T,4.5,forma)
            self.pop()
            if mujer:
                self.push(0,29*apertura)
                l('#983b4a',3.3,'M-4 3 Q3 6 13 1')
                self.pop()
        self.pop()
    def cabeza(self,t):
        f,l,o=self.f,self.l,self.o
        p=self.p;mujer=self.mujer
        if mujer:
            f(p['piel'],'M-73 135 C-89 70 -39 21 24 27 C87 25 114 74 108 122 Q119 144 109 160 Q114 190 99 211 L84 227 Q58 250 29 234 L-35 206 L-67 180Z',8)
            f(p['media'],'M-61 99 Q-37 65 21 44 C5 81 -26 116 -13 153 Q-11 170 -25 178 Q3 212 84 225 Q64 249 31 230 L-32 204 L-58 176Z')
            f(p['osc'],'M-45 89 L14 50 Q-5 108 -31 117 L-35 161 L-53 169Z')
            f(p['luz'],'M83 64 Q105 83 101 119 L94 107 Q91 79 65 62Z')
            f(p['luz'],'M-6 161 Q9 148 34 161 L9 166Z M79 210 L96 186 Q93 201 79 210Z')
        else:

            f(p['piel'],'M-88 147 C-92 65 -38 29 32 29 Q101 33 104 108 L110 144 L103 201 Q94 245 62 249 Q15 245 -63 196Z',8)
            f(p['media'],'M-81 144 L-20 69 L-34 154 Q-32 174 -45 181 Q-4 209 18 204 Q36 234 88 230 Q70 260 19 231 L-62 193Z')
            f(p['osc'],'M-51 191 Q-9 214 19 214 L44 238 L4 223Z')
            f(p['luz'],'M79 60 Q101 72 102 121 L96 103 Q92 80 68 70Z M80 222 L100 196 Q95 219 80 222Z')
        self.pelo()
        # Oreja próxima y pendientes.
        self.push(-53 if mujer else -62,157 if mujer else 162,-.18,.88 if mujer else 1,1)
        f(p['piel'],'M17 -13 Q7 -37 -15 -29 C-47 -19 -32 23 -7 28 Q15 36 20 15',6)
        f(p['media'],'M-22 -10 Q-7 -30 11 -7 L0 -1 Q18 6 6 17 Q-15 16 -22 -10Z')
        l(p['osc'],3.8,'M-22 -9 Q-13 -23 7 -8 L-4 -1 L2 9')
        l(p['luz'],4.2,'M-24 -13 Q-20 -26 -7 -25')
        self.pop()
        cierre=min(1.,abs(((t+.25*sin(t*1.1)+(1 if mujer else .2))%3.39)-1.4)/.075)
        self.ojo(17 if mujer else 15,122 if mujer else 127,False,max(.02,cierre))
        self.ojo(81,118 if mujer else 124,True,max(.02,cierre))
        if mujer:
            l('#a44349',2.5,'M-12 129 Q-3 137 10 136 M84 136 Q97 134 103 130')
            f(p['media'],'M-23 159 Q-2 148 25 158 Q12 172 -15 172Z')
            l('#ffd6ac',4,'M-16 154 L-1 153')
            f(p['media'],'M62 127 Q59 142 47 151 C48 161 68 168 81 156 L88 151Z')
            f(p['piel'],'M63 119 C68 139 80 143 96 150 Q91 162 70 160',4)
            l(T,3.8,'M50 153 Q54 147 61 153')
            l(p['luz'],4.4,'M72 137 L83 148')
        else:
            f(p['media'],'M57 134 Q61 150 45 159 Q59 182 91 166 L94 151Z')
            f(p['piel'],'M63 130 Q70 140 95 148 Q102 154 94 160 Q83 169 68 165',4)
            l(T,4,'M49 159 Q54 154 60 160')
            l(p['luz'],5,'M83 146 L92 150')
        if self.der:
            for x,y in ((-13,153),(-3,158),(14,153),(6,151),(5,164),(21,160),(94,144),(99,148)):
                o(p['osc'],x,y,2.1)
        self.detalles()
        self.labios()

    def elementos(self):
        f,l,o=self.f,self.l,self.o;p=self.p
        base,brillo=p['pelo'],p['mecha']
        if self.der:
            # Volumen del recogido, con sombra independiente detrás de la cara.
            self.push(-79,39,.04*sin(self.b-.45))
            for x,y,a in ((-20,28,58),(-44,2,47),(-12,-34,50),(20,-24,42),(14,21,62)):
                o(T,x,y,a+4);o(base,x,y,a);o(brillo,x-8,y-11,a*.74)
            l(ORO,7,'M-27 -25 Q-50 -8 -40 38 M-16 -23 Q-36 19 -28 42')
            self.pop()
        else:
            pass

    def pelo(self):
        f,l,o=self.f,self.l,self.o;p=self.p
        base,brillo=p['pelo'],p['mecha']
        if self.der:
            f(base,'M-98 174 Q-121 74 -100 34 Q-76 -13 -14 3 Q68 -35 105 27 Q120 59 102 81 L69 46 Q40 71 -30 85 L-42 150 L-62 123Z',8)
            f(brillo,'M-87 53 Q-73 7 -26 18 Q2 14 37 9 Q-5 32 -87 53Z M-59 62 Q23 28 62 20 Q12 60 -59 62Z M66 11 Q102 25 103 58Z')
            l('#917078',4,'M-61 30 Q-26 15 5 17 M-74 66 Q-2 35 26 48')
            l(ORO,6,'M-85 69 L-57 106 M-69 63 L-44 96')
            o(CREMA,-72,88,9,w=3)
            f('#e13d50','M-102 59 Q-53 0 46 -1 L81 15 Q-39 21 -94 89Z',5)
            f('#ec5260','M-89 66 Q-121 -4 -166 27 Q-139 62 -89 66 Q-122 61 -152 80 Q-116 103 -89 66Z',6)
            for x,y in [(-83,58),(-58,38),(-26,23),(6,14),(-130,35),(-121,79)]:
                o(CREMA,x,y,5)
            o('#b8314c',-96,60,14,13,4)
        else:
            # Tupé magenta asimétrico y lápiz detrás de la oreja.
            f(base,'M-91 157 L-102 112 L-97 42 L-70 3 L32 -13 L95 8 L108 69 L55 49 L-2 74 L-30 70 L-37 153Z',8)
            f(brillo,'M-95 122 L-89 68 L-44 66 L-45 109Z')
            f('#bf2858','M-94 72 Q-116 5 -51 1 Q-30 -53 33 -21 Q97 -46 133 6 L108 4 Q151 62 80 77 L83 53 Q27 88 -18 50 L6 49 Q-35 22 -94 72Z',8)
            f('#ff5c77','M-79 39 Q-57 14 -33 15 Q-10 -25 36 -7 L21 1 Q79 -21 101 10 L80 5 Q108 40 77 48 Q74 23 14 29 L43 42 Q-25 23 -79 39Z')
            l('#ffb580',6,'M-23 13 L3 -3 M-1 16 L22 4 M89 20 L95 35')
            l(T,19,'M-73 146 L-126 43');l(ORO,11,'M-73 146 L-126 43')
            f(CREMA,'M-133 51 L-138 25 L-117 43Z',4)

    def detalles(self):
        f,l,o=self.f,self.l,self.o;p=self.p
        base,brillo=p['pelo'],p['mecha']
        if self.der:
            o(T,-2,173,4)
            o(ORO,-56,178,11,w=3)
            self.push(-57,183,.22*sin(self.b-.7))
            f(ORO,'M0 -3 L17 23 L0 53 L-16 23Z',4)
            f('#ae1844','M0 8 L10 23 L0 41 L-9 23Z')
            l(CREMA,3,'M1 13 L6 23')
            self.pop()
            l('#753446',3,'M85 139 L101 133 M-15 145 L-25 142')
        else:
            # Gafas de acetato angulares y patillas de dos colores.
            l(T,14,'M-65 117 L-20 110 M48 125 L57 122')
            l(ORO,5,'M-65 116 L-24 110')
            for x,y,k in ((12,124,1),(87,121,.78)):
                self.push(x,y,-.04,k,1)
                forma='M-39 -21 L-21 -31 L28 -31 L41 -21 L37 15 L26 28 L-22 28 L-36 16Z'
                l(T,13,forma);l('#22dac5',6,forma)
                l(CREMA,4,'M-30 -12 L-19 -23 M-29 1 L-22 -8')
                self.pop()
            f(base,'M-11 184 Q4 208 36 228 L52 227 L57 220 L68 227 L98 210 Q93 244 68 264 L58 254 L49 264 L2 228Z',4)
            l(brillo,4,'M20 229 L46 250 M64 237 L63 248 M74 236 L72 243')
            o(T,-66,180,11);o(ORO,-66,180,5)

    def cuerpo(self):
        f,l,o=self.f,self.l,self.o;p=self.p
        color,sombra,luz,r=p['tela'],p['hondo'],p['vivo'],p['ribete']
        f(p['pantalon'],'M-125 430 L119 417 L139 496 L37 514 L6 498 L-42 513 L-133 491Z',8)
        f(color,'M-49 215 Q-128 234 -151 278 L-123 380 L-137 466 Q2 499 131 470 L122 406 Q173 275 59 224Z',9)
        f(sombra,'M-123 257 L-47 387 L-68 397 L32 432 L-60 427 L-41 474 L-132 462 L-117 379Z M136 325 L89 418 L109 415 L103 470 L127 466 L118 409Z')
        f(luz,'M123 308 Q92 350 59 348 L74 361 L-9 365 Q85 393 119 345Z')
        f(p['piel'],'M-38 176 L-46 252 Q2 314 40 301 Q78 292 69 230 L62 174Z',6)
        f(p['media'],'M-36 209 L-42 248 L29 289 L62 249 L64 200Z')
        f(p['osc'],'M-33 198 Q-22 236 28 264 L64 242 L62 196Z')
        if self.der:
            # Delantal de la casa con peto, bolsillo, costuras y ribete marino.
            l(T,24,'M-49 241 L-59 320 M72 244 L87 318')
            l('#218c88',13,'M-49 241 L-59 320 M72 244 L87 318')
            f('#196069','M-77 300 L97 300 L119 428 L-115 429Z',7)
            f('#2a8882','M-67 308 L87 308 L93 381 L-26 386 L-53 340Z')
            f('#194c5b','M-128 410 Q-4 440 127 413 L150 534 Q0 564 -156 534Z',7)
            f('#20666d','M-78 433 L119 426 L139 526 L38 533 L55 509 L-40 521Z')
            f('#f7444f','M-130 414 Q0 436 128 411 L132 437 Q0 464 -132 440Z',5)
            f('#4aa194','M-51 456 L86 454 L84 508 Q31 534 -48 508Z',6)
            l('#ffe6b4',4,'M-43 466 L78 464 M-134 522 L-47 530 M87 527 L137 521')
            o(CREMA,21,357,46,43,5)
            o(ORO,24,355,23,23,4)
            o('#fff7ab',17,348,7)
            for x in (-58,83):o(ORO,x,316,7,7,3)
        else:
            # Camiseta de estampación a cuatro tintas.
            f(color,'M-68 245 Q8 330 71 249 L105 284 L22 363 L-83 313Z')
            l(luz,8,'M-57 245 Q15 329 77 251')
            for i,j,col in ((14,334,'#02dbcf'),(59,334,'#fd4069'),(14,377,ORO),(59,377,T)):
                o(col,i,j,24,w=4)
            l(CREMA,3,'M-19 334 L1 334 M14 305 L14 319 M77 375 L92 375 M59 394 L59 408')
            l(r,7,'M-125 451 Q54 477 122 449')
            for i,j,k in ((-74,431,8),(-87,407,4),(77,442,6),(90,431,4)):o(ORO,i,j,k)

    def pierna(self,frente,dx,dy):
        f,l,o=self.f,self.l,self.o
        p=self.p;mujer=self.mujer
        sentido=1 if frente else -1
        # Tobillo anclado, muslo y rodilla responden al peso.
        ax=(89 if mujer else 106)*sentido
        ay=694
        hx=dx+46*sentido
        hy=446+dy
        kx=(ax+hx)/2+18+dy*.57+4*sin(self.b+.6)
        ky=(ay+hy)/2+15
        ancho=.9*ANCHO[self.der]**.45
        tela=p['pantalon']
        luz=p['claro']
        def segmento(a,b,x,y,sx=1):
            self.push(a,b,atan2(b-y,a-x)+pi/2,sx,hypot(x-a,y-b)/130)
        # El bajo del pantalón cae por detrás del cuello de la zapatilla.
        segmento(hx,hy,kx,ky,ancho)
        f(tela,'M-63 7 L53 0 L58 74 L53 92 L60 123 L48 152 L-49 151 L-62 137 L-57 105 L-68 58Z',8)
        f('#241b37','M18 37 L55 49 L47 88 L57 122 L13 130 L35 116 L-13 115 L29 102Z')
        f(luz,'M-58 33 Q-36 56 -40 85 L-23 120 L-51 136 L-49 99Z')
        l(T,4,'M-42 107 Q-15 119 26 116')
        if not frente:l(p['reflejo'],5,'M-62 54 L-54 93')
        self.pop()
        segmento(kx,ky,ax,ay,.75)
        f(tela,'M-50 -7 L53 -11 L36 50 L33 91 L42 107 L35 136 L-42 136 L-52 114 L-42 100 L-54 54Z',7)
        f(luz,'M-43 0 L20 -1 L-32 19 L-27 90 L-44 97Z')
        f('#221a35','M47 -3 L15 70 L-15 79 L27 90 L17 113 L-36 104 L-11 122 L-44 126 L-45 134 L28 133 L33 108 L29 95Z')
        l(T,4,'M-47 21 L-12 13 M-48 54 L-27 68 M-49 102 L12 114 M-34 120 L-13 117')
        if not frente:l(p['reflejo'],5,'M-49 18 L-54 54 L-46 80')
        self.pop()
        # Pie, suela y puntera con leve alzamiento del talón.
        alzar=max(0.,sin(self.b-1.6))**4*(.078 if self.habla else .033) if not frente else 0
        self.push(ax,ay,.035 if not frente else 0,1 if frente else -.82,1)
        self.c.translate(82,60);self.c.rotate(alzar);self.c.translate(-82,-60)
        if self.der:
            # Mocasín de ante con herraje a juego con el cinturón.
            f('#391c36','M-42 -12 Q-8 9 31 -12 L54 19 L92 30 Q110 36 106 54 L29 56 L3 44 L-12 44 L-16 62 L-44 62Z',8)
            f('#8f2148','M-35 -3 L14 1 L27 23 L-26 30Z M8 35 L58 23 L96 37 L91 49 L41 48Z')
            l('#ee6164',4,'M56 28 L85 36 M-31 19 L-17 19')
            f(ORO,'M8 16 L28 3 L45 24 L25 39Z',4)
            f('#5f1c3e','M19 18 L28 12 L35 23 L26 29Z')
            l(ORO,4,'M32 51 L100 50 M-39 49 L-19 49')
            self.pop()
            return
        f(CREMA,'M-42 -9 L29 -18 Q48 4 71 16 L91 21 Q109 24 106 54 Q88 67 34 63 L-44 63 Q-56 59 -52 30Z',8)
        f('#ad90aa','M-42 35 L-25 -5 L21 -10 L43 14 L71 27 L46 42 L-13 41Z')
        f(p['tela'],'M-39 -8 L26 -17 L35 0 L12 8 L38 26 L58 19 L73 29 L43 45 L-47 40Z',5)
        f(p['ribete'],'M-40 7 L-29 5 L-16 21 L19 18 L27 27 L-20 35Z')
        f('#fcfaee','M52 30 Q80 17 95 28 L100 43 L68 45Z')
        f('#bda7ac','M-50 37 Q19 45 100 39 L104 54 Q83 64 6 62 L-48 60Z',5)
        l(CREMA,8,'M-43 46 Q40 54 97 46')
        l(T,3,'M-26 51 L-30 59 M-14 52 L-17 60 M22 52 L19 60 M33 52 L31 60 M84 53 L82 60')
        l(T,8,'M28 -2 L14 7 M40 7 L26 15 M51 13 L38 22')
        l(CREMA,4,'M28 -2 L14 7 M40 7 L26 15 M51 13 L38 22')
        self.pop()

    def manga(self,origen,destino,primer,tramos=False):
        f,l,o=self.f,self.l,self.o;p=self.p;mujer=self.mujer
        x,y=origen;dx,dy=destino[0]-x,destino[1]-y
        ang=atan2(dy,dx)
        tam=hypot(dx,dy)
        self.push(x,y,ang,tam/130,ANCHO[self.der])
        if primer:
            f(p['piel'],'M-45 21 C-68 -38 -3 -72 48 -46 Q90 -54 110 -32 Q148 -49 158 -14 Q176 51 98 39 Q42 69 4 54 Q-27 53 -45 21Z',8)
            f(p['media'],'M-49 -7 Q-36 -64 41 -43 Q76 -50 107 -27 L94 -13 L132 -24 L142 -3 Q90 -11 60 17 L71 -12 Q50 -12 29 18 L28 -2Z')
            f(p['luz'],'M-34 20 Q0 54 46 31 L61 35 Q-9 68 -34 20Z M68 39 L94 23 L127 29Z')
            l(p['osc'],4,'M-12 -22 Q22 -32 40 4 M44 39 Q53 24 74 22 M87 -41 L100 -27 L95 -17')
            f(p['tela'],'M-53 12 Q-58 -60 24 -55 L81 -55 Q108 -3 88 57 L12 61 Q-39 62 -53 12Z',8)
            f(p['hondo'],'M-48 12 Q-42 -68 79 -49 L85 -21 L8 -26 L37 -8Z')
            f(p['ribete'],'M61 -56 L89 -52 Q108 13 92 55 L60 59 Q84 4 61 -56Z',5)
            l(p['vivo'],5,'M-45 18 Q-32 58 54 52')
            l(T,4,'M8 32 L52 40 M25 -38 L50 -32')
        else:
            f(p['piel'],'M-23 -22 Q-7 -49 41 -38 L131 -27 L140 25 Q130 33 104 31 Q54 55 -4 42 Q-37 34 -23 -22Z',8)
            f(p['media'],'M-21 -12 Q-11 -57 66 -31 L123 -23 L121 -11 L63 -9 L79 -3 Q29 -10 14 8Z')
            f(p['luz'],'M-17 18 Q2 43 87 27 Q14 53 -17 18Z')
            l(p['osc'],3,'M21 -22 L36 -28 M31 30 L59 18 L65 20 L84 11')
            if tramos:
                f(T,'M84 -35 L110 -31 Q98 -9 113 35 L86 39 Q72 0 84 -35Z',3)
                o(T,89,13,22,22,4)
                o(p['ribete'],89,13,16);l(T,3,'M83 11 L89 15 L95 2')
        self.pop()

    def micro(self,x,y,ang):
        f,l,o=self.f,self.l,self.o;p=self.p
        self.push(x,y,ang)
        f('#271c40','M-51 -12 L72 -21 L72 21 L-51 12 Q-62 0 -51 -12Z',6)
        f('#a296b2','M-48 -8 L69 -17 L63 -10 L-46 -2Z')
        f('#775484','M-42 7 L64 8 L64 15Z')
        l(ORO,5,'M-45 -8 L-45 8 M48 -16 L48 16')
        o('#413452',91,0,34,32,7)
        o('#766486',91,-5,31,24)
        self.c.save();self.c.new_path();self.c.arc(91,0,31,0,UNIDAD);self.c.clip()
        for i in range(-48,49,10):
            self.c.move_to(91+i-26,-40);self.c.line_to(91+i+26,40);self.c.move_to(91+i+26,-40);self.c.line_to(91+i-26,40)
        self.c.set_line_width(2.4);self.c.set_source_rgb(*_color('#29213e'));self.c.stroke();self.c.restore()
        l('#1a1331',8,'M95 -31 L95 31')
        l(p['reflejo'],3,'M95 -31 L95 26')
        l('#fff4df',3.5,'M72 -19 Q79 -27 87 -26')
        f(p['reflejo'],'M59 -25 L72 -26 L72 26 L59 25Z',4.5)
        # Agarre, falanges y pulgar montado sobre el cuerpo del micrófono.
        f(p['piel'],'M-44 0 Q-51 -19 -28 -31 L-3 -41 Q13 -44 20 -26 Q39 -24 36 -7 L28 23 Q23 35 9 34 L-23 29 L-39 19Z',6)
        f(p['media'],'M-42 3 L29 -4 L25 21 L9 30 L-24 26 L-37 17Z')
        l(p['osc'],4,'M-22 10 L-29 22 M-7 11 L-13 27 M10 14 L5 28')
        f(p['piel'],'M-10 -25 C12 -32 39 -44 39 -27 Q40 -15 25 -11 L14 -9 Q7 9 -20 1',5)
        f(p['luz'],'M-15 -28 L21 -36 L-6 -22Z M22 0 L30 -2 L24 11Z')
        l(T,3.4,'M3 8 L-1 23 M16 6 L12 23 M-15 7 L-19 18')
        f(ORO,'M-9 5 L5 8 L2 16 L-12 14Z',2.4)
        self.pop()

    def libre(self,x,y,ang):
        f,l,o=self.f,self.l,self.o;p=self.p
        gesto=self.gesto
        self.push(x,y,ang)
        if gesto=='telefono':
            f(p['piel'],'M-26 20 L-36 -16 Q-43 -38 -26 -41 L27 -41 Q45 -38 42 -20 L32 28 L22 40 L-25 34Z',6)
            f('#363356','M-33 -84 Q-34 -94 -23 -94 L23 -94 Q33 -94 33 -84 L33 19 Q33 27 25 27 L-23 27 Q-33 27 -33 17Z',6)
            f('#0e464d','M-26 -80 L26 -80 L26 15 L-26 15Z')
            l('#a9c5e0',3,'M-8 -87 L8 -87')
            o('#36dbbc',0,-52,19)
            f(CREMA,'M7 -63 L-12 -52 L7 -41Z')
            l('#b7fff2',4,'M-16 -23 L16 -23 M-12 -14 L11 -14');o('#ff735c',0,2,7)
            f(p['piel'],'M-35 -1 L-38 -32 Q-35 -52 -20 -45 L-13 -23 Q1 0 -18 13',5)
            f(p['media'],'M-34 -5 L-23 3 L-26 -24Z')
            for i in range(3):o(p['piel'],34,-26+14*i,11,8,4)
        elif gesto=='celebra' or (gesto=='normal' and not self.habla):
            f(p['piel'],'M-33 22 L-39 -18 L-29 -44 L-13 -51 L-1 -48 L10 -55 L25 -52 L30 -44 L43 -36 L41 -6 L34 25 L18 35 L-19 35Z',6)
            f(p['media'],'M-25 20 L-24 -20 L30 -34 L40 -20 L24 31Z')
            f(p['piel'],'M-34 -23 Q-21 -31 7 -29 Q21 -25 6 -13 L-13 -8 L-20 1',4)
            l(T,4,'M0 -47 L0 -29 M26 -43 L20 -20 L7 -16 M-16 -48 L-16 -38 M16 -16 L31 -12')
            l(p['luz'],4,'M-30 -30 L-23 -40 L-15 -44 M4 -44 L14 -49')
        elif gesto=='acusa':
            f(p['piel'],'M-29 17 L-30 -25 Q-25 -39 -16 -37 L68 -41 Q81 -39 78 -28 Q77 -19 61 -20 L32 -16 Q43 -4 33 8 L30 21 Q28 37 10 34 L-15 33Z',6)
            f(p['media'],'M-27 4 L25 -15 L31 10 L20 30 L-10 30Z')
            f(p['piel'],'M-15 -15 L17 -20 Q33 -16 25 -4 Q22 3 -2 6 L-8 12',5)
            l(T,4,'M29 9 L8 11 M25 21 L7 21 M5 -19 L9 -25')
            l(p['luz'],6,'M-13 -29 L61 -34')
            l(p['osc'],2,'M36 -28 L37 -22')
        else:
            f(p['piel'],'M-30 20 L-36 0 Q-44 -17 -35 -26 L-36 -51 Q-35 -62 -25 -60 Q-18 -59 -15 -33 L-12 -28 L-5 -54 Q-2 -66 6 -62 Q14 -61 11 -44 L8 -26 L21 -49 Q29 -57 34 -51 Q40 -45 31 -32 L19 -12 L37 -25 Q47 -29 49 -20 L42 -8 L26 17 Q14 39 -5 34 L-27 32Z',6)
            f(p['media'],'M-22 3 Q0 -11 18 -10 L34 -15 L19 18 L5 32 L-20 29Z')
            f(p['piel'],'M-29 14 Q-44 10 -53 -21 Q-57 -36 -46 -34 Q-40 -35 -33 -22 L-18 -12 Q-8 -10 -6 4',5)
            l(p['osc'],3,'M-5 -19 Q8 -17 13 -11 M-2 17 L15 12')
            l(p['luz'],4,'M-26 -49 L-23 -27 M4 -53 L2 -24 M27 -42 L16 -23')
        self.pop()

    def brazo_lejano(self):
        b=self.b;g=self.gesto
        p=self.p
        acc=(1+cos(b))*.5
        bx,by,hx,hy,r={
          'acusa':(181+8*acc,327-10*acc,304+24*acc,313-27*acc,-.02-.14*acc),
          'ríe':(173,365,233,301+13*sin(2*b),.92),
          'burla':(155,377,261+14*acc,301+23*sin(b),.91+.18*sin(b)),
          'sorpresa':(178,344,239+8*acc,222-17*acc,.09+.17*sin(b)),
          'telefono':(191,366,244+4*sin(b),230+5*cos(b),.08*sin(b*.5)+.01),
          'celebra':(195,234,244+8*sin(b),85+26*(1-acc),.17*sin(b)),
          'normal':(151,380,274+21*sin(b),391-56*acc,1.15+.19*sin(b)) if self.habla else (142,376,187+11*sin(.5*b),495-13*acc,2.88+.12*sin(.5*b)),
        }[g]
        if self.mujer:
            bx-=7;hx-=8
            if g=='acusa':hy-=36+5*cos(.5*b);r-=.17
            elif g=='normal' and not self.habla:
                bx=187;by=363;hx=181+5*sin(.5*b);hy=476-8*acc;r=3.12
        elif self.habla:
            hx+=11*sin(b*2);hy+=12*cos(2*b+.4);r+=.10*sin(2*b)
        u=(78 if self.mujer else 82,290)
        el=(bx,by);palma=(hx,hy)
        d=hypot(hx-bx,hy-by)
        muñeca=hx-26*(hx-bx)/d,hy-26*(hy-by)/d
        self.manga(u,el,True)
        self.manga(el,muñeca,False)
        self.libre(*palma,r)

    def brazo_cercano(self):
        b=self.b
        ax=-89 if self.mujer else -99;ay=292
        if self.habla:
            hx=94+7*sin(b+.7);hy=296+8*sin(b*1.1)-(8 if self.mujer else 0)
            ang=-.725+.038*sin(2*b)
        else:
            hx=33+10*sin(b);hy=373+7*sin(b*1.1)
            ang=-.93+.055*sin(b)
        if self.gesto=='celebra':hy-=13;hx+=16
        if self.gesto=='telefono':hy+=20;hx-=17
        wx=hx-29*cos(ang);wy=hy-24*sin(ang)
        # Cinemática de dos eslabones. El codo se resuelve en la rama inferior.
        an=atan2(wy-ay,wx-ax)
        d=hypot(wy-ay,wx-ax)
        aa=132 if self.mujer else 141; bb=143 if self.mujer else 151
        tramo=(aa*aa-bb*bb+d*d)/(2*d)
        alto=sqrt(max(0,aa*aa-tramo*tramo))
        ex=ax+tramo*cos(an)-alto*sin(an)
        ey=ay+tramo*sin(an)+alto*cos(an)
        self.manga((ax,ay),(ex,ey),True,True)
        self.manga((ex,ey),(wx,wy),False,True)
        self.micro(hx,hy,ang)

    def cuadro(self,t):
        b=self.b;g=self.gesto;mujer=self.mujer
        pot=(.74 if self.habla else .29) if mujer else (1.22 if self.habla else .66)
        paso=.3*sin(2*b-.7)+.7*cos(b+.14)
        dx=7*sin(.5*b+.67)*pot+4*sin(b)
        dy=(13 if g=='celebra' else 9)*paso*pot+4
        torso=-(.033 if self.habla else .019)*sin(.5*b)-.035
        if g=='acusa':torso+=.085
        elif g=='sorpresa':torso-=.04
        elif g=='telefono':torso-=.02
        if mujer:
            torso*=.49
            dx*=.57
        else:torso-=.04*cos(b+.9)
        self.pierna(True,dx,dy);self.pierna(False,dx,dy)
        self.push(dx,dy+459,torso)
        self.c.translate(0,-459)
        cabeza_x=(3 if mujer else 10)+(5 if self.habla else 0)*sin(b+.12)
        cabeza_y=6*cos(b-.4)*pot+3*sin(2*b-.7)*pot+(3 if mujer else 0)
        inclinacion=(.039*cos(b-.36)+.025*sin(2*b-.9))*pot
        if g=='burla':inclinacion-=.093
        if g=='ríe':inclinacion-=.2; cabeza_y+=6*sin(3*b)
        if g=='acusa':inclinacion+=.043
        if g=='sorpresa':inclinacion-=.098
        if g=='celebra':inclinacion-=.06
        if mujer:inclinacion-=.057 if not self.habla else .018
        else:inclinacion+=.045*sin(b+.7)
        self.push(cabeza_x+3,164+cabeza_y,inclinacion)
        self.c.translate(0,-164);self.elementos();self.pop()
        self.brazo_lejano()
        self.push(0,0,0,.91 if self.der else .94,1);self.cuerpo();self.pop()
        self.push(cabeza_x+3,164+cabeza_y,inclinacion,1 if self.der else .93,1)
        self.c.translate(0,-164)
        self.cabeza(t)
        self.pop()
        self.brazo_cercano()
        self.pop()

def pintar(c,quien,x,y,escala,t,bpm,habla,boca,gesto,vocal='a'):
    """Dibuja una figura de 760 unidades, centro en los pies.

    quien = autonomo (diseñador) | clienta (dueña del bar). t en segundos. bpm en pulsos por minuto.
    habla = bool. boca de 0 a 1. Hay seis poses. Llamar con el mismo tiempo
    de capítulo para ambos, incluso al cambiar de cámara.
    """
    if quien not in ('autonomo','clienta'):raise ValueError('Actor desconocido')
    if gesto not in ('normal','acusa','burla','sorpresa','telefono','celebra','ríe'):raise ValueError('Gesto desconocido')
    der=quien=='clienta'
    if escala<=0:return
    c.save()
    try:
        c.set_line_join(cairo.LINE_JOIN_ROUND);c.set_line_cap(cairo.LINE_CAP_ROUND)
        c.translate(x,y);c.scale((-0.9 if der else 0.93)*escala,(0.97 if der else 1)*escala);c.translate(0,-760)
        b=t*bpm*UNIDAD/60+(.36 if der else 0)
        _Dibujo(c,der,b,gesto,habla,max(0.,min(1.,boca)),vocal).cuadro(t)
    finally:c.restore()
