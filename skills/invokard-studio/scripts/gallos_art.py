"""Original, procedural cast for the free Clásica example. Units are half pixels."""
from functools import lru_cache
from math import cos, sin, tau

from PIL import Image, ImageDraw, ImageFont
from pathlib import Path

INK, PAPER, RED = "#1B112C", "#FFF1D1", "#FC455B"
FONT = Path(__file__).resolve().parents[1] / "assets/fonts/InterDisplay-Black.ttf"


@lru_cache(maxsize=64)
def font(size):
    return ImageFont.truetype(str(FONT), size)


class Pen:
    def __init__(self, image, x=0, y=0, zoom=1, direction=1):
        self.d = ImageDraw.Draw(image)
        self.x, self.y, self.z, self.sign = x, y, zoom, direction

    def point(self, x, y):
        return round(2*(self.x+self.sign*x*self.z)), round(2*(self.y+y*self.z))

    def line(self, points, color=INK, width=5):
        self.d.line([self.point(*p) for p in points], color, round(2*width*self.z), joint="curve")

    def poly(self, points, color, edge=5):
        self.d.polygon([self.point(*p) for p in points], color)
        if edge:
            self.line(points+[points[0]], INK, edge)

    def oval(self, x, y, w, h, color, edge=4):
        a, b = self.point(x-self.sign*w, y-h)
        c, d = self.point(x+self.sign*w, y+h)
        self.d.ellipse((a, b, c, d), color, INK, round(2*edge*self.z))

    def text(self, x, y, text, size, limit, color=INK, stroke=0):
        face = font(2*size)
        width = max(1, face.getlength(text))
        if width > 2*limit:
            face = font(max(2, int(4*size*limit/width)))
        self.d.text(self.point(x, y), text, color, font=face, anchor="mm",
                    stroke_width=2*stroke, stroke_fill=INK)

    def banner(self, x, y, w, h, color, text, size, lettering=INK):
        l, r, a, b = x-w/2, x+w/2, y-h/2, y+h/2
        self.poly([(l+10, a), (r+10, a-4), (r, b), (l, b+4)], color, 3)
        self.text(x+4, y-2, text.upper(), size, w-24, lettering)


@lru_cache(maxsize=1)
def stage():
    image = Image.new("RGB", (1920, 1080), "#582947")
    p = Pen(image)
    for i in range(-8, 24):
        x = i*62
        p.poly([(x, 0), (x+32, 0), (x+235, 540), (x+180, 540)], "#66304B", 0)
    for y in range(8, 540, 12):
        for x in range(0, 960, 12):
            p.oval(x+y%24/2, y, 1.5, 1.5, "#803F50", 0)
    for y in (135, 258):
        for i in range(21):
            x = 51*i
            h = 63 + 13*cos(i*7+y)
            p.poly([(x-14, y), (x-14, y-h+23), (x-5, y-h+14), (x-5, y-h),
                    (x+5, y-h), (x+5, y-h+14), (x+14, y-h+23), (x+14, y)],
                   ("#356064", "#844553", "#AC5E44")[i%3], 3)
            p.line([(x-11, y-21), (x+12, y-21)], "#C48964", 16)
            p.line([(x-8, y-h+23), (x-8, y-31)], "#D3A872", 2)
        p.line([(0, y), (960, y)], INK, 18)
        p.line([(0, y-5), (960, y-5)], "#B15C44", 4)
    for x in range(0, 970, 63):
        p.line([(x, 336), (x, 540)], "#361B37", 7)
    p.line([(0, 337), (960, 337)], INK, 48)
    p.line([(0, 336), (960, 336)], "#B85442", 31)
    p.line([(0, 326), (960, 326)], "#F7995F", 6)
    return image


def player(image, side, x, y, zoom, t, accent, lips, pose, beat):
    """Face towards the other player. Move head and microphone on separate pivots."""
    sign = 1 if side == 0 else -1
    skin, shadow = ("#FFB773", "#D76749") if not side else ("#BF6048", "#883752")
    hair = "#F52F62" if not side else "#342246"
    body = Pen(image, x, y, zoom, sign)
    body.poly([(-117, 284), (-95, 98), (-48, 76), (52, 83), (91, 116), (119, 284)],
              "#392452" if not side else "#FFF1E4", 7)
    if side:
        body.line([(-53, 89), (-42, 149), (63, 135), (55, 89)], INK, 14)
        body.poly([(-47, 134), (66, 122), (100, 274), (-88, 274)], "#126366")
        body.line([(-44, 141), (64, 129)], accent, 4)
        body.line([(-82, 231), (91, 224)], RED, 17)
        body.line([(-94, 129), (-57, 141)], RED, 10)
    else:
        body.line([(-76, 99), (-32, 127), (12, 144), (52, 127)], "#774F93", 7)
        body.line([(-101, 144), (-60, 155)], hair, 12)
    body.oval(12, 164, 28, 27, PAPER if side else "#2EF2D1")
    body.oval(12, 164, 12, 12, "#FFAE27" if side else INK, 2)
    body.poly([(-33, 45), (34, 48), (35, 91), (9, 119), (-36, 90)], shadow)
    p = Pen(image, x+sign*zoom*(6*sin(t*4)+7*beat), y-zoom*beat*7, zoom, sign)
    if side:
        for i in range(6):
            p.oval(-57+42*cos(i), -69+43*sin(i), 40, 42, hair)
        p.line([(-108, -76), (-77, -102), (-47, -99)], "#754674", 5)
    p.oval(-5, -12, 88, 98, hair, 6)
    p.poly([(-63, -49), (26, -76), (69, -51), (78, -2), (89, 11),
            (77, 19), (74, 49), (45, 80), (8, 85), (-53, 48)], skin, 6)
    p.poly([(-53, 1), (-12, 57), (39, 78), (7, 81), (-52, 47)], shadow, 0)
    p.oval(-60, 11, 23, 24, skin, 5)
    p.line([(-71, 9), (-63, 4), (-52, 18)], shadow, 5)
    if side:
        p.oval(-65, 36, 12, 17, "#FFCC49", 4)
        p.line([(-80, -28), (-47, -73), (22, -86), (69, -60)], RED, 17)
        for i in range(5):
            p.oval(-61+28*i, -53-30*sin(i*.74), 4, 4, PAPER, 0)
        p.poly([(-53, -68), (-81, -126), (-43, -116), (-31, -88), (0, -123), (0, -88)], RED)
    else:
        p.poly([(-77, -44), (-94, -83), (-50, -81), (-63, -116), (-8, -99),
                (54, -129), (91, -108), (78, -77), (26, -51), (-31, -54), (-53, -21)], hair, 6)
        p.line([(-35, -72), (39, -105), (59, -102)], "#FF9392", 7)
        p.line([(-72, -7), (-100, -82)], INK, 12)
        p.line([(-72, -7), (-100, -82)], "#FFCB39", 6)
        p.poly([(-36, 45), (20, 71), (39, 63), (65, 61), (39, 96), (7, 82)], "#492248", 3)
    blink = (t+.81*side+.43) % 2.67 < .09
    for i, cx in enumerate((-4, 52)):
        eye = 22 if pose == "shock" else 16
        if not blink:
            p.oval(cx, -9, 20, eye, PAPER, 3)
            p.oval(cx+7, -8, 9, eye*.76, INK, 0)
            p.oval(cx+5, -12, 3.5, 3.5, PAPER, 0)
        else:
            p.line([(cx-18, -8), (cx+17, -8)], INK, 5)
        height = -42 if pose == "shock" or (pose == "smirk" and i == 0) else -33
        tilt = (1-2*i)*(9 if pose == "accuse" else 3)
        p.line([(cx-19, height-tilt), (cx+19, height+tilt)], INK, 8)
        if not side:
            rims = [(cx-27, -29), (cx+25, -33), (cx+29, 5), (cx+21, 14), (cx-23, 16), (cx-28, 8)]
            p.line(rims+[rims[0]], INK, 9)
            p.line(rims+[rims[0]], "#32F5CC", 4)
    if not side:
        p.line([(-61, -16), (-32, -8)], INK, 7)
        p.line([(-59, -16), (-32, -8)], "#32F5CC", 3)
    else:
        p.line([(-22, -19), (-32, -26)], INK, 4)
        p.line([(-22, -15), (-35, -19)], INK, 3)
        for i in range(3):
            p.oval(-23+6*i, 17+3*(i%2), 1.6, 1.6, PAPER, 0)
    p.line([(26, 3), (37, 15), (25, 16)], shadow, 4)
    p.oval(-17, 21, 12, 5, shadow, 0)
    opening, vowel = lips
    if opening > .06:
        w = 13 if vowel in "ouóúü" else 24
        h = 4+opening*16
        p.oval(31, 40, w, h, INK, 0)
        p.oval(31, 40+h*.46, w*.62, h*.35, RED, 0)
        p.line([(31-w*.55, 41-h*.6), (31+w*.55, 41-h*.6)], PAPER, 3)
    elif pose == "smirk":
        p.poly([(1, 31), (54, 35), (40, 49), (20, 48)], PAPER, 3)
    else:
        p.line([(12, 41), (32, 37), (51, 40)], INK, 4)
    # Hand, striped cuff and a live microphone, clear of the lips.
    p = Pen(image, x, y+zoom*6*sin(t*6+side), zoom, sign)
    p.line([(42, 211), (111, 95)], INK, 26)
    p.line([(42, 211), (111, 95)], "#705074", 14)
    p.oval(113, 90, 30, 30, "#372943", 6)
    for i in (-9, 0, 9):
        p.line([(91+i, 81-i), (125+i, 101-i)], "#926883", 2)
    p.line([(86, 100), (114, 118)], accent, 6)
    p.line([(-72, 161), (-23, 198), (66, 154)], INK, 48)
    p.line([(-72, 161), (-23, 198), (66, 154)], skin, 35)
    p.line([(27, 149), (47, 189)], accent, 15)
    for i in range(4):
        p.oval(84-i*5, 131+i*10, 17, 9, skin, 3)


def insert(p, turn, x, t, accent):
    dt = t-turn["start"]
    if turn["shot"] == "bill":
        p.poly([(x-118, 94), (x+126, 112), (x+106, 382), (x-133, 364)], PAPER, 6)
        for j in range(11):
            p.oval(x-97+20*j, 115+1.4*j, 4, 4, INK, 0)
        p.text(x, 164, turn["label"].upper(), 35, 206)
        for j in range(3):
            p.line([(x-89, 201+j*14), (x+83-28*(j%2), 201+j*14)], "#BE897D", 4)
        p.text(x-8, 291, turn["value"], 55, 205)
        if dt > .21:
            p.d.arc((*p.point(x-119, 243), *p.point(x+101, 344)), -75, -75+min(360, (dt-.21)*960), RED, 10)
    else:
        p.oval(x, 239, 135, 135, accent, 6)
        p.oval(x, 239, 122, 122, PAPER, 5)
        p.oval(x, 239, 34+3*sin(10*t), 34+3*sin(10*t), "#FFB938", 5)
        if turn["shot"] == "ring":
            p.d.arc((*p.point(x-85, 154), *p.point(x+85, 324)), -90, -90+min(360, dt*530), INK, 23)


def captions(p, turn, t, accent):
    words = turn["words"]
    cut = len(words)
    if len(turn["text"]) > 29 and cut > 1:
        cut = min(range(1, cut), key=lambda k: abs(sum(len(w[2])+1 for w in words[:k])-len(turn["text"])/2))
    for j, line in enumerate((words[:cut], words[cut:])):
        if not line:
            continue
        y = 478 - 57*(j == 0 and cut < len(words))
        sizes = [font(76).getlength(w.upper())/2+12 for _, _, w in line]
        scale = min(1., 842/sum(sizes))
        x = 480-sum(sizes)*scale/2
        p.line([(x-12, y), (960-x+12, y)], INK, 55)
        for (start, end, word), width in zip(line, sizes):
            width *= scale
            active = start <= t < end
            if active:
                p.line([(x, y), (x+width, y)], accent, 47)
            p.text(x+width/2, y-2, word.upper(), 38, width*.96, INK if active else PAPER)
            x += width


def draw(data, turn, t, lips, bass):
    image = stage().copy()
    p = Pen(image)
    beat = (.5+.5*cos(t*tau*data["bpm"]/60))**3 + .32*bass
    laugh = data.get("laugh")
    if laugh and t < laugh["end"]:
        side = laugh["side"]
        z = 1.51 + .17*t/laugh["end"] + .025*beat
        player(image, side, 708 if side else 252, 267, z, t, data["colors"][side],
               lips, "shock", beat)
        x = 245 if side else 715
        for i in range(22):
            angle = tau*i/22 + .2*t
            p.line([(x+126*cos(angle), 260+126*sin(angle)),
                    (x+190*cos(angle), 260+190*sin(angle))], data["colors"][i%2], 4)
        p.banner(x, 227-8*beat, 412, 78, INK, data["title"], 49, PAPER)
        p.banner(x, 307+6*beat, 338, 58, data["colors"][0], data["subtitle"], 36)
        return image
    duo = not turn or turn["shot"] == "duo"
    for side in range(2):
        speaking = turn and side == turn["side"]
        if not duo and not speaking:
            continue
        x = (204 if duo else 244) if not side else (756 if duo else 716)
        if not duo and turn["shot"] == "close":
            x = 480
        zoom = (1.24 if duo else 1.55) + .035*beat
        pose = turn["pose"] if speaking else ("smirk" if side == 0 else "shock")
        player(image, side, x, 246 if duo else 265, zoom, t, data["colors"][side],
               lips if speaking else (0, "a"), pose, beat)
    if turn:
        side = turn["side"]
        accent = data["colors"][side]
        if turn["shot"] in ("bill", "dot", "ring"):
            insert(p, turn, 236 if side else 724, t, accent)
        p.banner(767 if side else 183, 41, 300, 41, accent, data["names"][side], 24)
        if t < turn["end"]+.20:
            captions(p, turn, t, accent)
    else:
        p.banner(476, 78, 356, 51, INK, data["title"], 32, PAPER)
        for i in range(18):
            a = tau*i/18 + .12*t
            r = 83+10*sin(3*i+t*3)
            p.line([(480+r*cos(a), 228+r*sin(a)), (480+1.26*r*cos(a), 228+1.26*r*sin(a))],
                   data["colors"][i%2], 5)
        p.text(480, 224, "VS", 84+round(beat*7), 155, PAPER, 7)
        p.banner(476, 349, 273, 47, RED, data["subtitle"], 27, PAPER)
        for i in range(2):
            p.banner(200+550*i, 435, 326, 50, data["colors"][i], data["names"][i], 28)
    if data.get("credit") and t >= data["duration"]-2.6:
        p.line([(0, 520), (960, 520)], INK, 42)
        p.text(480, 517, data["credit"], 20, 892, PAPER)
    return image
