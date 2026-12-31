"""Gallos de Tinta · Clásica. Dirección original adaptada a una partitura editable."""
from math import sin, tau
import sys

import cairo
from PIL import Image

from . import actores, escena, grafica as g
from .utileria import E, marco, factura, orla, emblema, publico

ACTORES = ("autonomo", "clienta")
GESTOS = {"shock": "sorpresa", "calm": "normal", "smirk": "burla", "accuse": "acusa"}


def plano(c, data, t, zoom, cx, cy, energia, gestos, voz=None, labios=(0, "a"), solo=None):
    cx = max(960/zoom, min(1920-960/zoom, cx))
    cy = max(540/zoom, min(1080-540/zoom, cy))
    marco(c, 960, 540, zoom)
    c.translate(-cx, -cy)
    escena.pintar(c, t, data["bpm"], data["title"].upper() if zoom < 1.13 else "", energia)
    if zoom > 1.42:
        g.color(c, g.NOCHE, .35)
        c.paint()
    for lado, x in enumerate((501, 1419)):
        if solo is not None and lado != solo:
            continue
        boca, vocal = labios if lado == voz else (0, "a")
        E(c, x, 944, 205, 27, (g.NOCHE, .62))
        actores.pintar(c, ACTORES[lado], x, 944, 1, t, data["bpm"], lado == voz,
                       boca, gestos[lado], vocal)
    c.restore()


def cabecera(c, data, t, energia):
    risa = data.get("laugh") or {}
    fin = risa.get("end", 0)
    if t < fin:
        lado = risa["side"]
        activa = .07 < t < fin-.06
        gestos = ["sorpresa", "burla"]
        if activa:
            gestos[lado] = "ríe"
        plano(c, data, t, 1.87+.34*g.suave(t/max(.01, fin-.02)), 1224 if lado else 696, 421,
              energia, gestos, lado if activa else None, (.28+.64*abs(sin(t*16.1)), "a"), lado)
        arriba, _, abajo = data["title"].upper().partition(" ")
        x = 458 if lado else 1462
        g.grito(c, arriba, x, 365, 713, 175, g.SOL)
        g.grito(c, abajo, x, 528, 788, 163, g.CREMA)
        publico(c, t, 91)
    else:
        u = t-fin
        plano(c, data, t, 1.04-.029*g.suave(u/2.5), 960, 540, energia, ("sorpresa", "burla"))
        if u < .56:
            g.color(c, g.NOCHE, .07)
            c.paint()
        else:
            marco(c, 960, 720, g.entrada((u-.56)/.24))
            arriba, _, abajo = data["subtitle"].upper().partition(" ")
            g.grito(c, arriba, 0, -64, 590, 158, g.CREMA)
            g.grito(c, abajo, 0, 78, 713, 167, g.SOL)
            c.restore()


def replica(c, data, q, t, labios, energia, nombres, colores):
    lado, tipo = q["side"], q["shot"]
    tono = colores[lado]
    signo = 1 if lado else -1
    dt = t-q["start"]
    p = g.tope(dt/(q["end"]-q["start"]))
    voz = lado if -.055 <= dt and t < q["end"]+.04 else None
    gestos = ["normal", "sorpresa"]
    gestos[lado] = GESTOS[q["pose"]]
    if tipo == "duo":
        plano(c, data, t, 1.016+.049*p+.011*energia, 960, 540, energia, gestos, voz, labios)
    else:
        cerca = tipo == "close"
        zoom = (2.14 if cerca else 1.79)+.11*p+.013*energia
        cx = 960+signo*((402 if cerca else 213)+12*sin(t*1.42))
        plano(c, data, t, zoom, cx, 399 if cerca else 433, energia, gestos, voz, labios, lado)
        z = g.entrada((dt+.057)/.24)
        if not cerca and z >= .005:
            marco(c, 960-519*signo, 466+8*sin(t*3), z*1.08, .032*sin(t*2.7))
            if tipo == "bill":
                factura(c, max(0, dt), q)
            else:
                orla(c, t, tono)
                E(c, 0, 0, 207, 207, g.CREMA, g.NOCHE, 9)
                emblema(c, g.entrada((max(0, dt)+.03)/.22), g.suave(dt/.46) if tipo == "ring" else 0)
            c.restore()
    ancho = 380 if lado else 516
    margen = 46+ancho/2
    g.sticker(c, nombres[lado], 1920-margen if bool(lado) == (tipo == "duo") else margen,
              86, ancho, 78, tono)
    g.cartela(c, t, q, tono)


def draw(data, turns, turn, t, lips, bass):
    surface = cairo.ImageSurface(cairo.FORMAT_RGB24, 1920, 1080)
    c = cairo.Context(surface)
    c.set_line_join(cairo.LINE_JOIN_ROUND)
    c.set_line_cap(cairo.LINE_CAP_ROUND)
    g.color(c, g.NOCHE)
    c.paint()
    nombres = [n.upper() for n in data["names"]]
    colores = [color[1:].lower() for color in data["colors"]]
    if turn:
        replica(c, data, turn, t, lips, bass, nombres, colores)
    elif t < turns[0]["start"]:
        cabecera(c, data, t, bass)
    else:
        u = t-turns[-1]["end"]-.223
        voz = data["laugh"]["side"] if data.get("laugh") and .97 < u < 2.78 else None
        boca = .8*max(0, sin((u-.98)*tau/.63))**.45
        plano(c, data, t, 1.012+.014*bass, 960, 540, bass, ("acusa", "celebra"), voz, (boca, "a"))
        g.rayos(c, 960, 552, t, 34, g.CREMA, .095, 469)
        g.particulas(c, t, 1920, 1080, .82)
        g.titulo(c, nombres, u, colores)
    if data.get("credit") and t >= data["duration"]-2.6:
        g.placa(c, -40, 1026, 2000, 54, g.NOCHE)
        g.letras(c, data["credit"], 960, 1052, 34, 1790, g.CREMA)
    surface.flush()
    layout = "BGRX" if sys.byteorder == "little" else "XRGB"
    return Image.frombytes("RGB", (1920, 1080), bytes(surface.get_data()), "raw", layout)
