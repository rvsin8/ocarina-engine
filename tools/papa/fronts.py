"""Paints the house fronts of the New York chapters: windows, a door, eight shopfronts and four strips of stonework.

    python3 tools/papa/fronts.py        (needs cairocffi, numpy, Pillow)

Every shape here is drawn by this file. The shops are kinds of shop, not real businesses. Two pictures come out: front.webp is
what the surface looks like, front-l.webp is only what gives off light.
"""
import math, random
import cairocffi as cairo, numpy as np
from PIL import Image

W, H = 2048, 1024
alb, lit = (cairo.ImageSurface(cairo.FORMAT_RGB24, W, H) for _ in range(2))
A, L = cairo.Context(alb), cairo.Context(lit)
R = random.Random(1978)
BLACK = '#000000'

def rgb(h): return tuple(int(h[i:i + 2], 16) / 255 for i in (1, 3, 5))
def mix(a, b, t): return '#' + ''.join('%02x' % round(255 * (p + (q - p) * t)) for p, q in zip(rgb(a), rgb(b)))
def dim(h, k): return mix(BLACK, h, k)

class Pen:
    """Draws the same shape on both pictures: `c` is its colour, `g` the light it gives (nothing unless said)."""
    def __init__(s, x, y, w, h): s.o, s.w, s.h = (x, y), w, h
    def __enter__(s):
        for k in (A, L): k.save(); k.rectangle(*s.o, s.w, s.h); k.clip(); k.translate(*s.o)
        return s
    def __exit__(s, *_):
        for k in (A, L): k.restore()
    def fill(s, path, c, g=BLACK, a=1.0, ga=None):
        for k, col, al in ((A, c, a), (L, g, a if ga is None else ga)):
            k.new_path(); path(k)
            if isinstance(col, tuple):
                p = cairo.LinearGradient(*col[0]); n = len(col[1])
                for i, q in enumerate(col[1]): p.add_color_stop_rgba(i / (n - 1), *rgb(q), al)
                k.set_source(p)
            else: k.set_source_rgba(*rgb(col), al)
            k.fill()
    def rect(s, x, y, w, h, c, g=BLACK, a=1.0, ga=None): s.fill(lambda k: k.rectangle(x, y, w, h), c, g, a, ga)
    def disc(s, x, y, r, c, g=BLACK, a=1.0, ga=None): s.fill(lambda k: k.arc(x, y, r, 0, math.tau), c, g, a, ga)
    def poly(s, pts, c, g=BLACK, a=1.0, ga=None):
        def path(k):
            k.move_to(*pts[0]); [k.line_to(*p) for p in pts[1:]]; k.close_path()
        s.fill(path, c, g, a, ga)
    def text(s, t, x, y, size, c, g=BLACK, face='Poppins', bold=True, wide=1.0, glow=0.0, italic=False):
        for k, col in ((A, c), (L, g)):
            k.select_font_face(face, cairo.FONT_SLANT_ITALIC if italic else cairo.FONT_SLANT_NORMAL, cairo.FONT_WEIGHT_BOLD if bold else cairo.FONT_WEIGHT_NORMAL); k.set_font_size(size)
            e = k.text_extents(t); k.save(); k.translate(x - e[2] * wide / 2, y); k.scale(wide, 1)
            if glow and k is L:
                for q in (9, 6, 3): k.move_to(0, 0); k.text_path(t); k.set_line_width(q); k.set_source_rgba(*rgb(col), glow * .16); k.stroke()
            k.move_to(0, 0); k.text_path(t); k.set_source_rgb(*rgb(col)); k.fill(); k.restore()

# ------------------------------------------------------------------ windows: 128 by 192, sixteen across
FRAMES = ['#cfc7b4', '#5d6b58', '#6a4a3a', '#d9d3c6', '#3d4552']
STONE = '#b9ab98'
def surround(p, frame, i):
    """Lintel, sill and the shadowed reveal. The wall itself meets the edge of the picture."""
    p.rect(0, 0, 128, 192, '#201c20'); s = mix(STONE, ['#8f7a6a', '#d2c6b2', '#a08a78'][i % 3], .5)
    p.rect(0, 0, 128, 27, ((0, 0, 0, 27), [mix(s, '#ffffff', .14), s, dim(s, .72)]))
    if i % 3 == 1: p.poly([(54, 0), (74, 0), (70, 29), (58, 29)], mix(s, '#ffffff', .2)); 
    if i % 3 == 2: p.rect(0, 0, 128, 7, mix(s, '#ffffff', .22)); p.rect(0, 7, 128, 2, dim(s, .5))
    p.rect(0, 175, 128, 17, ((0, 175, 0, 192), [mix(s, '#ffffff', .24), s, dim(s, .45)]))
    p.rect(9, 27, 110, 6, '#0b0a0d'); p.rect(12, 31, 104, 144, frame); p.rect(12, 31, 104, 2, dim(frame, .4))
def glazing(p, frame, bars):
    d, l = dim(frame, .62), mix(frame, '#ffffff', .18)
    p.rect(12, 99, 104, 9, frame); p.rect(12, 106, 104, 2, d); p.rect(12, 99, 104, 1.4, l)
    if bars: p.rect(62, 38, 4, 62, frame); p.rect(62, 106, 4, 62, frame) if bars > 1 else None
    for x in (12, 110): p.rect(x, 31, 6 if x == 12 else 6, 144, frame)
    p.rect(12, 31, 104, 6, frame); p.rect(12, 168, 104, 7, frame)
X0, Y0, GW, GH = 18, 37, 92, 131
def dark(p, i):
    p.rect(X0, Y0, GW, GH, ((0, Y0, 0, Y0 + GH), ['#39425f', '#232a42', '#151a2b']))
    if i % 3 == 0: p.poly([(18, 92), (62, 37), (86, 37), (18, 124)], '#6d7ba4', a=.26)
    if i % 3 == 1:
        for x, w in ((18, 24), (86, 24)): p.poly([(x, 37), (x + w, 37), (x + w * (.55 if x < 50 else 1), 168), (x + (0 if x < 50 else w * .45), 168)], '#8f8a92', a=.5)
    if i % 3 == 2: p.rect(18, 37, 92, 48, '#8c8478', a=.75); p.rect(18, 83, 92, 3, '#5d574e')
def lamp_room(p, wall, k=1.0):
    p.rect(X0, Y0, GW, GH, ((0, Y0, 0, Y0 + GH), [mix(wall, '#ffffff', .1), wall, dim(wall, .74)]), ((0, Y0, 0, Y0 + GH), [dim(wall, .92 * k), dim(wall, .80 * k), dim(wall, .46 * k)]))
def curtains(p, c, open_=.5):
    for side in (0, 1):
        for f in range(5):
            w = 46 * (1 - open_) / 5; x = X0 + f * w if not side else X0 + GW - (f + 1) * w; t = dim(c, .9 if f % 2 else .68)
            p.poly([(x, Y0), (x + w + .6, Y0), (x + (w * .8 if not side else w), Y0 + GH), (x + (0 if not side else w * .2), Y0 + GH)], t, dim(t, .52))
def person(p, x, base, s, c='#171318'):
    p.disc(x, base - 62 * s, 10 * s, c); p.rect(x - 4 * s, base - 54 * s, 8 * s, 8 * s, c)
    p.poly([(x - 17 * s, base), (x - 16 * s, base - 38 * s), (x - 7 * s, base - 48 * s), (x + 7 * s, base - 48 * s), (x + 16 * s, base - 38 * s), (x + 17 * s, base)], c)
def plant(p, x, y):
    p.poly([(x - 8, y - 11), (x + 8, y - 11), (x + 6, y), (x - 6, y)], '#5b2c1e', '#1a0b06')
    for a in range(-3, 4): p.poly([(x - 1.5, y - 10), (x + 1.5, y - 10), (x + a * 6, y - 34 + abs(a) * 5)], '#1f3a22', '#081208')
def window(i):
    x, y, f = (i % 16) * 128, (i // 16) * 192, FRAMES[i % 5]
    with Pen(x, y, 128, 192) as p:
        surround(p, f, i)
        if i < 10: dark(p, i)
        elif i < 30:
            wall = ['#ffcf86', '#ffdf9f', '#f7b76a', '#ffe7bd', '#f2c890'][i % 5]; k = i - 10; lamp_room(p, wall)
            if k in (0, 7, 13): p.rect(62, 37, 1.5, 26, '#3a2c20'); p.disc(63, 70, 8, '#fff6dc', '#fff6dc'); p.disc(63, 70, 16, '#fff0c4', '#fff0c4', a=.25)
            if k in (1, 8, 14): curtains(p, ['#b7685a', '#6f8a86', '#c9a25c'][k % 3], .45)
            if k in (2, 9, 15): p.rect(X0, Y0, GW, 58 + k * 2, '#e6cf9c', '#a88a52'); p.rect(X0, Y0 + 56 + k * 2, GW, 3, '#8d7448', '#3a2d18'); p.disc(64, Y0 + 66 + k * 2, 3, '#8d7448')
            if k in (3, 10, 16): person(p, 48 + k * 2, 170, 1.05); curtains(p, '#d8c7a4', .8)
            if k in (4, 11): plant(p, 40, 168); plant(p, 88, 168); curtains(p, '#e9dcc0', .72)
            if k in (5, 12, 17):
                for b in range(15): p.rect(X0, Y0 + 3 + b * 8.8, GW, 4.6, '#d9cba9', '#8b7a55')
            if k in (6, 18): p.poly([(70, 112), (98, 112), (104, 134), (64, 134)], '#fff2cf', '#fff2cf'); p.rect(83, 134, 2.5, 30, '#4a3728'); p.rect(56, 164, 54, 6, '#4a3728', '#120c08'); p.rect(28, 60, 26, 34, '#7a5638', '#2b1d10'); p.rect(31, 63, 20, 28, '#8fa08a', '#39443a')
            if k == 19: person(p, 44, 170, .95); person(p, 84, 172, .7); p.rect(62, 37, 1.5, 20, '#3a2c20'); p.poly([(52, 66), (74, 66), (68, 56), (58, 56)], '#c9553a', '#8a3520')
        else: # a television in a dark room
            p.rect(X0, Y0, GW, GH, ((0, Y0, 0, Y0 + GH), ['#3d5588', '#5c7fc4', '#26365c']), ((0, Y0, 0, Y0 + GH), ['#1a2a4e', '#4a6cb4', '#101a34']))
            if i == 31: curtains(p, '#4c5d86', .35)
        glazing(p, f, 0 if i in (12, 19, 25) else 1 + (i % 4 == 0))
def door():
    """Takes the place of window 9: the street door beside the shops."""
    with Pen(9 * 128, 0, 128, 192) as p:
        p.rect(0, 0, 128, 192, ((0, 0, 0, 192), ['#a3937f', '#8d7d6b'])); p.rect(14, 12, 100, 180, '#2a211d'); p.rect(20, 18, 88, 30, '#ffd793', '#d9a65a'); p.rect(62, 18, 4, 30, '#2a211d')
        p.rect(20, 54, 88, 138, ((20, 0, 108, 0), ['#5b2f26', '#6d3a2e', '#4a261f']))
        for y, h in ((64, 58), (136, 44)):
            for x in (28, 68): p.rect(x, y, 32, h, '#2f1712'); p.rect(x + 3, y + 3, 28, h - 5, '#6b382c' if y > 100 else '#1b2032', BLACK if y > 100 else '#3a2a16')
        p.disc(101, 128, 3.4, '#d7b25a'); p.rect(14, 186, 100, 6, '#b7a792')

# ------------------------------------------------------------------ shops: 512 by 288, four across
def shop(i, name, face, trim, sign, ink, inkglow, inside, size=44, wide=1.0, light=1.0, door_left=False):
    x, y = (i % 4) * 512, 384 + (i // 4) * 288
    with Pen(x, y, 512, 288) as p:
        p.rect(0, 0, 512, 288, trim); p.rect(0, 0, 512, 6, mix(trim, '#ffffff', .3)); p.rect(0, 6, 512, 3, dim(trim, .4))
        p.rect(20, 12, 472, 58, sign, dim(sign, .16 * light)); p.rect(20, 12, 472, 2, dim(sign, .5)); p.rect(20, 68, 472, 4, dim(trim, .35))
        gx, gw = (128, 364) if door_left else (20, 364); dx = 22 if door_left else 394; gy, gh = 82, 160
        p.rect(gx, gy, gw, gh, '#141318'); p.o2 = (gx, gy)
        for k in (A, L): k.save(); k.rectangle(gx, gy, gw, gh); k.clip(); k.translate(gx, gy)
        inside(p, gw, gh)
        for k in (A, L): k.restore()
        # The way in, set back, with its own lit pane.
        p.rect(dx, gy - 4, 96, 288 - gy + 4, dim(trim, .45)); p.rect(dx + 8, gy + 4, 80, 202, dim(trim, .8)); pane = '#ffe2ae' if light > .3 else '#1b2030'; p.rect(dx + 18, gy + 14, 60, 134, ((0, gy + 14, 0, gy + 148), [pane, dim(pane, .7)]), dim(pane, .62 * light)); p.rect(dx + 18, gy + 90, 60, 5, dim(trim, .7)); p.rect(dx + 26, gy + 100, 34, 15, '#efe6d0', dim('#efe6d0', .3 * light)); p.rect(dx + 72, gy + 96, 4, 26, '#c9b27a')
        # Glazing bars over the display, then the panelled riser under it.
        for q in (1, 2): p.rect(gx + gw * q / 3 - 2.5, gy, 5, gh, trim)
        p.rect(gx, gy + 24, gw, 4, trim); p.rect(gx, gy, gw, gh, '#93a4cc', a=.05); p.poly([(gx + 40, gy + gh), (gx + 150, gy), (gx + 190, gy), (gx + 80, gy + gh)], '#dfe8ff', a=.07)
        p.rect(gx - 4, gy + gh, gw + 8, 7, mix(trim, '#ffffff', .22))
        for q in range(4): w = gw / 4; p.rect(gx + q * w + 5, gy + gh + 13, w - 10, 26, dim(trim, .7)); p.rect(gx + q * w + 8, gy + gh + 16, w - 16, 20, mix(trim, '#ffffff', .06))
        for sx in (0, 494): p.rect(sx, 9, 18, 279, trim); p.rect(sx + 3, 9, 3, 279, mix(trim, '#ffffff', .2)); p.rect(sx + 14, 9, 3, 279, dim(trim, .5))
        if name: p.text(name, 256, 56 if size > 40 else 53, size, ink, inkglow, face, wide=wide, glow=1.0 if inkglow != BLACK else 0)
def room(p, w, h, top, low, k=.8): p.rect(0, 0, w, h, ((0, 0, 0, h), [top, top, low]), ((0, 0, 0, h), [dim(top, k), dim(top, k * .9), dim(low, k * .7)]))
def tubes(p, w, y=8):
    for x in range(30, int(w), 110): p.rect(x, y, 76, 5, '#ffffff', '#ffffff')
def laundry(p, w, h):
    room(p, w, h, '#dfeef0', '#9fb7bd', .82); tubes(p, w)
    for r, y in ((0, 52), (1, 104)):
        for k in range(8):
            x = 6 + k * 45; p.rect(x, y, 41, 48, '#e8ecec', '#8d9a9c'); p.rect(x, y, 41, 9, '#9fb0b6', '#5b696e'); p.disc(x + 20, y + 29, 16, '#8e9a9e', '#46525a'); p.disc(x + 20, y + 29, 12.5, '#26323c', '#101820')
            c = R.choice(['#c25b4a', '#4e79a6', '#d8c9a0', '#6d8f6a', None])
            if c: p.fill(lambda q: q.arc(x + 20, y + 29, 11, .2, math.pi - .3), c, dim(c, .45))
            p.poly([(x + 11, y + 24), (x + 17, y + 18), (x + 20, y + 20), (x + 13, y + 28)], '#ffffff', '#9fb0b8', a=.5)
    person(p, 232, 164, 1.1, '#39414f'); p.rect(20, 150, 90, 10, '#c98a3a', '#5a3a14')
def diner(p, w, h):
    room(p, w, h, '#ffd08a', '#a3552f', .84); p.rect(0, 40, w, 22, '#8c2d24', '#4a140e')
    for k in range(6): p.rect(30 + k * 62, 44, 44, 14, '#fff0cf', '#c9a468')
    for k in range(5): p.rect(40 + k * 72, 0, 1.5, 26, '#3a2418'); p.poly([(28 + k * 72, 38), (54 + k * 72, 38), (47 + k * 72, 26), (35 + k * 72, 26)], '#d9d2c2', '#fff3d0')
    p.rect(0, 108, w, 10, '#e9e2d2', '#a8977a'); p.rect(0, 118, w, 42, '#8f3b2c', '#3f150d')
    for k in range(7): p.rect(24 + k * 52, 126, 4, 34, '#b9bfc4', '#4c5054'); p.fill(lambda q, k=k: (q.save(), q.translate(26 + k * 52, 125), q.scale(15, 5), q.arc(0, 0, 1, 0, math.tau), q.restore()), '#b5352b', '#4a120e')
    for x, s in ((78, 1.0), (182, 1.05), (286, .98)): person(p, x, 126, s, '#2b1d1c')
    person(p, 236, 108, .8, '#d9d3c4')
def shelves(p, w, y0, rows, step, cols, cs, g=.5, bottle=False):
    for r in range(rows):
        y = y0 + r * step; p.rect(0, y + step - 5, w, 4, '#6b4a30', '#24160c')
        for k in range(cols):
            c = R.choice(cs); bw = w / cols; hh = (step - 9) * R.uniform(.62, .98); x = k * bw + 1; p.rect(x, y + step - 5 - hh * (.66 if bottle else 1), bw - 2, hh * (.66 if bottle else 1), c, dim(c, g))
            if bottle: p.rect(x + bw * .32, y + step - 5 - hh, bw * .3, hh * .4, c, dim(c, g))
            elif hh > 14: p.rect(x, y + step - 5 - hh * .62, bw - 2, hh * .26, '#f3ead2', dim('#f3ead2', g))
def grocery(p, w, h):
    room(p, w, h, '#ffe9b4', '#b98a4a', .8); tubes(p, w); shelves(p, w, 28, 3, 27, 30, ['#c23b2c', '#2f6f4a', '#d8a12c', '#3b5f9c', '#e4d9bd', '#8a4a86'])
    for k, c in enumerate(['#d96a1e', '#c22f2a', '#7fa032', '#e3b62c', '#d96a1e', '#8a2c3a']):
        x = 6 + k * 60; p.poly([(x, 118), (x + 54, 118), (x + 50, 156), (x + 4, 156)], '#9a7144', '#38260f')
        for a in range(5):
            for b in range(2): p.disc(x + 9 + a * 9.4, 117 - b * 7 + (a % 2) * 2, 5.6, c, dim(c, .6))
def pharmacy(p, w, h):
    room(p, w, h, '#e9f5e6', '#a9c4b0', .84); tubes(p, w); shelves(p, w, 44, 3, 26, 34, ['#ffffff', '#cfe3ee', '#e9b9b0', '#b9d4b0', '#efe3c0'], .62); p.rect(0, 126, w, 34, '#7fa38d', '#2f4236'); person(p, 262, 128, .95, '#eef2ee')
    for q, r in ((22, 9), ): p.rect(60 - r, 70 - q, r * 2, q * 2, '#39c46a', '#4dff8e'); p.rect(60 - q, 70 - r, q * 2, r * 2, '#39c46a', '#4dff8e')
def barber(p, w, h):
    room(p, w, h, '#f7dcae', '#8d6a4a', .82)
    for k in range(3): x = 24 + k * 118; p.rect(x, 34, 88, 58, '#7a5232', '#2e1b0c'); p.rect(x + 5, 39, 78, 48, ((x, 0, x + 80, 60), ['#cfe0e8', '#fff3d6', '#9fb4c0']), '#b9a888'); p.rect(x - 4, 96, 96, 6, '#e3d9c4', '#8a7a5a')
    for k in range(3): x = 68 + k * 118; p.rect(x - 15, 92, 30, 32, '#7a2420', '#2e0c0a'); p.rect(x - 20, 122, 40, 10, '#8f2e28', '#360f0c'); p.rect(x - 3, 132, 6, 20, '#c3c8cc', '#5c6064'); p.rect(x - 14, 152, 28, 6, '#8d9296', '#3a3d40')
    person(p, 186, 128, 1.0, '#e6e2d6'); person(p, 218, 164, 1.35, '#29303a')
def bottles(p, w, h):
    room(p, w, h, '#ffc873', '#7a3c1c', .8); shelves(p, w, 24, 4, 33, 32, ['#7a3412', '#2f5a34', '#c98a2c', '#d8c79a', '#5a1f1c', '#8f5a1e'], .72, True)
def closed(p, w, h):
    for y in range(0, h, 9): p.rect(0, y, w, 9, ((0, y, 0, y + 9), ['#8b8f94', '#6a6e74', '#4c5056']))
    for k in range(3):
        x, y = 40 + k * 110, 70 + (k % 2) * 24; c = ['#3f5f9a', '#a83f3a', '#d9d4c8'][k]
        for A_ in (A,):
            A_.set_source_rgba(*rgb(c), .8); A_.set_line_width(7); A_.set_line_cap(cairo.LINE_CAP_ROUND); A_.move_to(x, y)
            for q in range(5): A_.rel_curve_to(6, -34 + q * 4, 16, 30, 14 + q, -4)
            A_.stroke()
def dim_shop(p, w, h):
    room(p, w, h, '#4c4038', '#241d1c', .16); p.rect(0, 100, w, 8, '#6b5138', '#0c0805')
    for k in range(9): x = 12 + k * 40; p.poly([(x, 98), (x + 26, 98), (x + 26, 90), (x + 14, 86), (x + 10, 76), (x, 76)], ['#5c3a26', '#2b2422', '#7a5434'][k % 3])
    p.disc(330, 38, 9, '#ffcf80', '#ffb860'); p.disc(330, 38, 46, '#ffcf80', '#ff9a40', a=.12)
    p.rect(150, 40, 72, 30, '#e9dfc6', '#1c1812'); p.text('CLOSED', 186, 61, 16, '#8c2a22', '#150504')

# ------------------------------------------------------------------ strips: 512 by 64. Pale, so the wall's own tint colours them
def strips():
    y = 960
    with Pen(0, y, 512, 64) as p: # cornice on brackets
        p.rect(0, 0, 512, 64, '#d9d4cc'); p.rect(0, 0, 512, 12, ((0, 0, 0, 12), ['#ffffff', '#c9c3ba'])); p.rect(0, 12, 512, 4, '#6d6862'); p.rect(0, 16, 512, 48, ((0, 16, 0, 64), ['#8f8a84', '#cfc9c0', '#e2ddd4']))
        for k in range(8): x = k * 64; p.poly([(x + 6, 14), (x + 26, 14), (x + 26, 30), (x + 20, 52), (x + 12, 58), (x + 6, 58)], '#f2ede4'); p.rect(x + 26, 14, 5, 42, '#7f7a74'); p.rect(x + 36, 28, 24, 24, '#a8a29a'); p.rect(x + 38, 30, 22, 22, '#dcd6cc')
    with Pen(512, y, 512, 64) as p: # cornice with dentils
        p.rect(0, 0, 512, 64, '#d5d0c7'); p.rect(0, 0, 512, 14, ((0, 0, 0, 14), ['#ffffff', '#bdb7ae'])); p.rect(0, 14, 512, 5, '#625d58')
        for k in range(32): p.rect(k * 16 + 2, 19, 9, 13, '#f0ebe2'); p.rect(k * 16 + 11, 19, 5, 13, '#6f6a64')
        p.rect(0, 32, 512, 3, '#8b857e'); p.rect(0, 35, 512, 29, ((0, 35, 0, 64), ['#c9c3ba', '#ddd8cf']))
    with Pen(1024, y, 512, 64) as p: # rough stone at the foot of a house
        p.rect(0, 0, 512, 64, '#8d867e')
        for r in range(2):
            for k in range(9): x = k * 64 - (r % 2) * 32; t = R.uniform(.8, 1); p.rect(x + 1.5, r * 32 + 1.5, 61, 29, dim('#d6cfc4', t)); p.rect(x + 1.5, r * 32 + 1.5, 61, 3, dim('#f3eee5', t)); p.rect(x + 1.5, r * 32 + 27, 61, 3.5, dim('#a59d93', t))
    with Pen(1536, y, 512, 64) as p: # a string course
        p.rect(0, 0, 512, 64, '#d8d2c8'); p.rect(0, 0, 512, 16, '#f6f1e8'); p.rect(0, 16, 512, 6, '#77716a'); p.rect(0, 48, 512, 16, ((0, 48, 0, 64), ['#c2bcb2', '#827c74']))

for i in range(32): window(i)
door()
shop(0, 'LAUNDROMAT', 'Poppins', '#4f6f86', '#eef3f2', '#1f4f8a', '#2a62a8', laundry, 46)
shop(1, 'DINER', 'Gelasio', '#8f969c', '#231a1e', '#ff6a4a', '#ff5a3c', diner, 52, 1.5)
shop(2, 'GROCERY & FRUIT', 'Poppins', '#2f5a3e', '#264a34', '#ffd95e', '#b88f2e', grocery, 38, door_left=True)
shop(3, 'PHARMACY', 'Poppins', '#d8d4c6', '#2f7a55', '#ffffff', '#cfeeda', pharmacy, 46)
shop(4, 'BARBER', 'Gelasio', '#6d2f28', '#efe4cc', '#7a231e', '#5a1a16', barber, 50, 1.35, door_left=True)
shop(5, 'WINES & LIQUORS', 'Gelasio', '#3a2a26', '#1f1618', '#ff4f6a', '#ff3f5c', bottles, 38, 1.1)
shop(6, 'TAILOR', 'Gelasio', '#5a5248', '#8d8069', '#3a2f26', BLACK, closed, 46, 1.3, light=0)
shop(7, 'SHOE REPAIR', 'Poppins', '#4a4038', '#c9a04a', '#3a2010', BLACK, dim_shop, 40, light=.12, door_left=True)
strips()

def out(surface, name, size, quality):
    a = np.frombuffer(bytes(surface.get_data()), np.uint8).reshape(H, W, 4)[:, :, 2::-1]
    if name == 'front': # a winter's soot, uneven, and never a perfectly flat colour
        rng = np.random.default_rng(7); n = np.zeros((H, W), np.float32)
        for s, k in ((8, .05), (32, .05), (128, .04)): n += k * np.asarray(Image.fromarray((rng.random((H // s + 1, W // s + 1)) * 255).astype(np.uint8)).resize((W, H), Image.BICUBIC), np.float32) / 255
        a = np.clip(a * (.93 + n)[..., None] , 0, 255).astype(np.uint8)
    im = Image.fromarray(a); im = im if size == (W, H) else im.resize(size, Image.LANCZOS); im.save(f'apps/web/public/tex/{name}.webp', quality=quality, method=6); return im
out(alb, 'front', (W, H), 82).save('/tmp/front.png'); out(lit, 'front-l', (W // 2, H // 2), 80).resize((W, H)).save('/tmp/front-l.png')
