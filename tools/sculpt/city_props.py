"""Cars for the winter chapter: a long New York saloon of the eighties, no real make, and the man driving it.
   python city_props.py            writes cab-*.glb and sedan-*.glb, then `node tools/pack-models.mjs apps/web/public/models/prop`
Paint is its own piece so one sculpt can be any colour; the game tints it. Metres, nose toward +Z, wheels are separate."""
import os, sys
import numpy as np
from sdf import *
from mesher import Layer
import fine
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(HERE, '../../apps/web/public/models/prop'); ROOT = [('root', None, (0, 0, 0))]
sym = lambda P: np.stack([np.abs(P[:, 0]), P[:, 1], P[:, 2]], 1).astype(F)
AXLES, BELT, MID = (1.61, -1.556), .965, -.27

def poly(z, y, pts):
    """Signed distance to a convex outline in the side view, given anticlockwise."""
    d = np.full(len(z), -9., F); p = np.asarray(pts, float)
    for (az, ay), (bz, by) in zip(p, np.roll(p, -1, 0)): e = np.array([bz-az, by-ay]); n = np.array([e[1], -e[0]])/np.linalg.norm(e); d = np.maximum(d, (z-az)*n[0]+(y-ay)*n[1])
    return d.astype(F)
CABIN = [(1.06, .90), (.44, 1.555), (.16, 1.615), (-.84, 1.620), (-1.12, 1.560), (-1.66, .90)]
half = lambda y: .815-.165*np.clip((y-BELT)/.62, -.2, 1.05)-.018*np.clip((y-1.3)/.3, 0, 1)**2
def lower(P):
    q = sym(P); x, y, z = q.T; w = .900-.050*ss(1.75, 2.6, np.abs(z))-.030*((y-.66)/.32)**2+.006*np.exp(-((y-.80)/.03)**2); top = np.interp(z, [-2.62, -2.35, -1.6, 1.0, 1.9, 2.45, 2.62], [.86, .945, .972, .975, .930, .865, .80]).astype(F)+.012*np.cos(np.clip(x/.8, 0, 1)*np.pi/2); bow = 2.50-.10*(x/.9)**2
    d = smax(smax(x-w, y-top, .075), np.maximum(.25-y+.10*np.clip((np.abs(z)-2.0)/.5, 0, 1), np.abs(z)-bow), .045)
    return smin(d, smax(smax(np.abs(x-.46)-.10, y-top-.010, .03), np.abs(z-1.75)-.72, .03), .05)  # two soft ribs along the bonnet
def cabin(P, inset=0.): x, y, z = sym(P).T; return smax(poly(z, y, CABIN)+inset, x-half(y)+inset, .055)
def openings(P):
    x, y, z = sym(P).T; side = np.maximum.reduce([poly(z, y, CABIN)+.080, BELT+.030-y, .030-np.abs(z-MID), .40-x]); ends = np.maximum.reduce([x-half(y)+.085, BELT+.020-y, y-1.532, .50-np.abs(z+.30)]); return np.minimum(side, ends)
def arches(P): x, y, z = sym(P).T; return np.min([np.maximum(np.sqrt((y-.345)**2+(z-a)**2)-.405, .60-x) for a in AXLES], 0)
def shell(P): return smin(lower(P), cabin(P), .035)

def paint(P):
    d = smax(shell(P), -cabin(P, .050), .004); d = smax(d, -openings(P), .010); x, y, z = sym(P).T; d = smax(d, -arches(P), .012)
    for a in AXLES: r = np.sqrt((y-.345)**2+(z-a)**2); d = np.minimum(d, np.maximum(np.sqrt((r-.412)**2+(x-.885)**2)-.013, .30-y))
    d = smax(d, -np.maximum.reduce([np.abs(y-.735)-.075, x-.80, 2.445-z]), .008); d = smax(d, -np.maximum.reduce([np.abs(y-.760)-.100, x-.82, z+2.475]), .008); return d
def gaps(P):
    """Where doors, bonnet and boot meet the body."""
    x, y, z = sym(P).T; g = lambda v, w=.0055: np.exp(-(v/w)**2); door = (y > .36)*(y < BELT+.01)*(x > .7); s = np.maximum.reduce([g(z-.86)*door, g(z-MID)*door, g(z+1.13)*door*(y > .62), g(np.sqrt((z+1.556)**2+(y-.345)**2)-.48)*(z > -1.40)*(z < -1.05)*(y < .66)*(x > .7), g(y-.355)*(z < .86)*(z > -1.05)*(x > .7), g(x-.745)*(y > .80)*(z > 1.12)*(z < 2.4), g(z-1.12)*(y > .9)*(x < .75), g(x-.74)*(y > .84)*(z < -1.70), g(z+1.70)*(y > .9)*(x < .74)]); return s
def coat(check):
    def c(P, N):
        x, y, z = sym(P).T; o = np.full((len(P), 3), .86, F)*(1+.025*fbm(P, 3, 3))[:, None]; o = o*(1-.82*gaps(P))[:, None]
        if check: on = (np.abs(y-.660)-.036 < 0)*(x > .72)*(np.abs(z) < 2.42); sq = (np.floor(z/.036).astype(int)+(y > .660)) % 2; o = np.where(on[:, None], np.where(sq[:, None] == 0, .02, .95), o); o = o*(1-.7*(np.abs(np.abs(y-.660)-.040) < .004)*(x > .72))[:, None]
        grime = np.clip(ss(.62, .26, y)*.55+.35*ss(.56, .42, np.min([np.sqrt((y-.345)**2+(z-a)**2) for a in AXLES], 0))*(x > .7)+.12*fbm(P, (7, 22, 7), 3), 0, .7); o = mix(o, np.array([[.42, .43, .46]], F), grime); o = np.where((cabin(P, .040) < 0)[:, None], .05, o); return np.where((arches(P) < .004)[:, None], .03, o).astype(F)
    return c
gloss = lambda P, N: .20+.45*ss(.62, .26, P[:, 1])+.06*fbm(P, 9, 2)
CHROME = '#c9ced2'
def trim(solid):
    """Everything that is not painted: bumpers, grille, lamps, strips, handles, mirrors and, on other people's cars, the glass."""
    def bumper(P): q = sym(P); x, y, z = q.T; f = np.abs(z)-(2.575-.14*(x/.92)**3); return smax(smax(np.abs(y-.455)-.085, np.abs(f)-.050, .028), x-.915, .02)
    def under(P): x, y, z = sym(P).T; return np.maximum.reduce([x-.70, np.abs(y-.30)-.09, np.abs(z)-2.38])
    def grille(P): x, y, z = sym(P).T; return smax(np.maximum.reduce([np.abs(y-.735)-.070, x-.42, np.abs(z-2.452)-.020]), .010-np.abs((x+.011) % .044-.022)*1.0-(z < 2.455)*.03, .003)
    def frame(P): x, y, z = sym(P).T; o = np.maximum(np.abs(y-.735)-.082, x-.80); return np.maximum(np.maximum(o, -(np.maximum(np.abs(y-.735)-.070, x-.788))), np.abs(z-2.462)-.022)
    def lamp(P): x, y, z = sym(P).T; return smax(np.maximum(np.abs(x-.615)-.165, np.abs(y-.735)-.066), np.abs(z-2.440)-.022, .010)
    def strips(P): q = sym(P); x, y, z = q.T; body = lower(P); s = smax(np.abs(body-.003)-.007, np.maximum(np.abs(y-.795)-.011, np.maximum(np.abs(z)-2.38, .6-x)), .003); s = np.maximum(s, -(arches(P)-.03)); belt = smax(np.abs(shell(P)-.002)-.006, np.maximum(np.abs(y-BELT-.012)-.009, np.maximum(np.abs(z-(-.27))-1.10, .6-x)), .003); return np.minimum(s, belt)
    def handles(P): q = sym(P); return np.min([box(q, (.905, .885, z), (.016, .014, .062), .008) for z in (-.10, -.98)], 0)
    def mirror(P): q = sym(P); return np.minimum(smax(ell(q, (.985, 1.045, .78), (.085, .058, .050)), .755-q[:, 2], .006), cap(q, (.86, .985, .80), (.96, 1.03, .80), .016))
    def lens(P, N): x = np.abs(P[:, 0]); o = np.repeat(srgb('#fff1cf')[None], len(P), 0)*1.1; o = o*(.80+.20*np.sin(P[:, 0]*330))[:, None]; o = np.where((np.abs(x-.615) < .010)[:, None], .04, o); return np.where((x > .745)[:, None], srgb('#d98a2a')[None], o).astype(F)
    parts = [(under, '#0d0d10', .95, 0), (bumper, CHROME, .22, .95), (frame, CHROME, .20, 1.), (grille, '#9aa0a5', .30, .9), (lambda P: np.maximum.reduce([np.abs(sym(P)[:, 1]-.735)-.068, sym(P)[:, 0]-.42, np.abs(P[:, 2]-2.425)-.012]), '#08080a', .9, 0), (lamp, lens, .12, 0), (strips, CHROME, .24, .95), (handles, CHROME, .22, 1.), (mirror, CHROME, .22, .9),
             (lambda P: box(P, (0, .735, -2.485), (.165, .062, .012), .008), lambda P, N: np.where((np.abs(P[:, 1]-.735) < .026)[:, None]*(np.sin(P[:, 0]*150)[:, None] > -.1), srgb('#1d2c56')[None], srgb('#e8c14a')[None]).astype(F), .5, 0)]
    if solid: parts.append((panes, glass_c, .07, .1))
    return parts
def glass_c(P, N): x, y, z = sym(P).T; o = np.repeat(srgb('#141a26')[None], len(P), 0)*(1+1.4*ss(1.2, 1.55, y))[:, None]; seat = (np.abs(x-.36) < .17)*(y < 1.30)*(np.abs(N[:, 2]) > .4); return o*(1-.6*seat)[:, None]
def panes(P): return smax(cabin(P, .022), openings(P)-.014, .002)
def closed(P):
    """Other people's cars: the same body, but the windows are only a step deep."""
    d = smax(shell(P), -np.maximum(openings(P), -cabin(P, .034)), .010); x, y, z = sym(P).T; d = smax(d, -arches(P), .012)
    for a in AXLES: r = np.sqrt((y-.345)**2+(z-a)**2); d = np.minimum(d, np.maximum(np.sqrt((r-.412)**2+(x-.885)**2)-.016, .30-y))
    return smax(smax(d, -np.maximum.reduce([np.abs(y-.735)-.075, x-.80, 2.445-z]), .008), -np.maximum.reduce([np.abs(y-.760)-.100, x-.82, z+2.475]), .008)
def inside():
    """Seats, dash, wheel, and a man with his hands on it. He sits on the left; +X is left."""
    seat = lambda x, z, w: (lambda P: smin(box(P, (x, .66, z), (w, .11, .27), .07), box(P, (x, .95, z-.25), (w, .27, .085), .07, rot(-10, 0, 0)), .05)); s = 1.0; at = np.array([.36, .78, -.02]); h = at+np.array([0, .60, .02])
    def coat_(P): q = P-at.astype(F); m = sym(q); d = loft(q, [[-.02, .185, .135], [.18, .180, .130], [.34, .215, .125], [.44, .150, .100], [.50, .075, .075]], .3, .02); arm = chain(m, [(.195, .385, .0), (.265, .18, .13), (.155, .235, .40)], [.068, .060, .042], .03); return smin(d, arm, .05)-.006*np.sin((q @ np.array([.5, 1, .8], F))*60+3*noise(P, 9))*.6
    def head(P): q = P-h.astype(F); return smin(ell(q, (0, .0, .0), (.090, .125, .110)), cap(q, (0, -.05, -.02), (0, -.20, -.03), .058), .04)
    def beard(P): q = P-h.astype(F); return smax(ell(q, (0, -.050, .022), (.090, .095, .104))-.004*ridge(q, (120, 18, 120)), np.maximum(q[:, 1]+.002, -.045-q[:, 2]), .01)
    def wrap(q): return (q[:, 1]+.45*np.abs(q[:, 0])*np.sign(q[:, 2]+.02)+.10*q[:, 0])/.024
    def turban(P): q = P-(h+np.array([0, .095, -.012])).astype(F); f = wrap(q); fr = f-np.floor(f); d = smin(ell(q, (0, .0, 0), (.128, .098, .140)), ell(q, (0, .065, -.012), (.082, .052, .092)), .04); return smax(d-.0045*np.sin(np.pi*fr)**.7, -.080+.16*np.maximum(q[:, 2], -.1)-q[:, 1]*1.0, .010)
    def tc(P, N): q = P-(h+np.array([0, .095, -.012])).astype(F); f = wrap(q); fr = f-np.floor(f); return np.repeat(srgb('#2a3f78')[None], len(P), 0)*((.80+.30*np.sin(np.pi*fr)**.6)*(1-.4*np.exp(-(np.minimum(fr, 1-fr)/.06)**2)))[:, None]
    wheel = lambda P: torus(P, (.36, 1.02, .42), .185, .013, rot(62, 0, 0)); hands = lambda P: np.min([ell(P, (.36+s_*.155, 1.035, .395), (.036, .040, .048)) for s_ in (-1, 1)], 0)
    vinyl = lambda P, N: srgb('#5b2f2a')[None]*(1-.35*np.exp(-(((P[:, 0]*12) % 1-.5)/.07)**2))[:, None]; J = lambda P, N: np.repeat(srgb('#6b452e')[None], len(P), 0)*(1+.12*fbm(P, 16))[:, None]
    return [(seat(.36, -.12, .30), vinyl, .6, 0), (seat(-.36, -.12, .30), vinyl, .6, 0), (seat(0, -1.05, .68), vinyl, .6, 0), (lambda P: box(P, (0, .90, .78), (.70, .11, .16), .05), '#1c1a1c', .8, 0), (lambda P: box(P, (0, .50, -.2), (.74, .05, 1.2), .02), '#121114', .95, 0), (wheel, '#17161a', .5, 0),
            (coat_, J, .75, 0), (head, '#9e694a', .6, 0), (beard, '#1d1613', .95, 0), (turban, tc, .95, 0), (hands, '#9e694a', .6, 0), (lambda P: chain(P, curve([(.0, 1.50, .52), (.0, 1.40, .53)], 5), .004)*1.0, '#c9b48e', .8, 0), (lambda P: box(P, (0, 1.375, .53), (.022, .030, .006), .004), '#e0a63a', .6, 0)]

def make(name, parts, voxel, tris, size=512, orm=256, lo=(-1.08, .12, -2.70), hi=(1.08, 1.66, 2.70), dense=1.):
    L = Layer(name, voxel, tris, lo, hi, ao=.9); L.dense = dense
    for f, c, r, m in parts: L.add(f, c, 'root', rough=r, metal=m)
    fine.build([L], ROOT, f'{OUT}/{name}.glb', size, {}, orm_size=orm)
def wheel(name, tris):
    """Lies on its axle along X, centred. Whitewall, steel rim, dog-dish cap."""
    def tyre(P): r = np.sqrt(P[:, 1]**2+P[:, 2]**2); return smax(smax(r-.333+.004*(np.sin(np.arctan2(P[:, 1], P[:, 2])*40) > .6)*(np.abs(P[:, 0]) < .09), np.abs(P[:, 0])-.112, .035), .185-r, .01)
    def rim(P): r = np.sqrt(P[:, 1]**2+P[:, 2]**2); a = np.arctan2(P[:, 1], P[:, 2]); x = np.abs(P[:, 0]); dish = .070+.030*np.exp(-(r/.075)**2)+.012*np.exp(-((r-.175)/.014)**2)-.018*np.exp(-((r-.135)/.022)**2); return smax(r-.196, x-dish+.010*(np.cos(a*12) > .5)*(np.abs(r-.135) < .02), .004)
    tc = lambda P, N: np.where(((np.abs(np.sqrt(P[:, 1]**2+P[:, 2]**2)-.255) < .012)*(np.abs(P[:, 0]) > .09))[:, None], srgb('#cfcbc0')[None], srgb('#1a1a1d')[None]*(1+.3*noise(P, 40))[:, None]).astype(F)
    make(name, [(tyre, tc, .92, 0), (rim, lambda P, N: srgb('#b9bfc4')[None]*(1-.55*(np.abs(np.sqrt(P[:, 1]**2+P[:, 2]**2)-.152) < .006))[:, None], .26, .95)], .0105, tris, 256, 256, (-.13, -.345, -.345), (.13, .345, .345))
ALL = {'cab-paint': lambda: make('cab-paint', [(paint, coat(True), gloss, 0)], .0165, 6400, 1024, 512), 'cab-trim': lambda: make('cab-trim', trim(False), .0135, 3600, 512), 'cab-glass': lambda: make('cab-glass', [(panes, '#8fa6b8', .06, 0)], .020, 900, 256), 'cab-inside': lambda: make('cab-inside', inside(), .0135, 4200, 512, lo=(-.78, .42, -1.45), hi=(.78, 1.58, 1.0)),
       'sedan-paint': lambda: make('sedan-paint', [(closed, coat(False), gloss, 0)], .026, 1700, 512), 'sedan-trim': lambda: make('sedan-trim', trim(True), .022, 1500, 512), 'car-wheel': lambda: wheel('car-wheel', 700)}
if __name__ == '__main__':
    for n in sys.argv[1:] or ALL: ALL[n]()
