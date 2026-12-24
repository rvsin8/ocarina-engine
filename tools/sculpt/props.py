"""Hand-held gear and set dressing. Weapons point along +Z from the grip. Run: python props.py [id ...]"""
import sys, os, subprocess, numpy as np
from concurrent.futures import ThreadPoolExecutor
from sdf import *
from mesher import Layer, build
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(HERE, '../../apps/web/public/models/prop')
sym = lambda P: np.stack([np.abs(P[:, 0]), P[:, 1], P[:, 2]], 1).astype(F)
def flat(c, n=.12, f=60): b = srgb(c); return lambda P, N: b[None]*(1+n*fbm(P, f, 2))[:, None]
def steel(P, N): return srgb('#c9d2da')[None]*(.88+.16*ridge(P, (160, 160, 14)))[:, None]
ROOT = [('root', None, (0, 0, 0))]
def out(layers, i, size=512, **m): build(layers, ROOT, f'{OUT}/{i}.glb', size, m, orm_size=256)

def sword(i):
    def blade(P): z = P[:, 2]; w = .030*(1-.12*ss(.1, .75, z))*np.sqrt(np.clip((1.0-z)/.16, 0, 1)); d = np.abs(P[:, 0])*.32+np.abs(P[:, 1])-.0085*np.clip(w/.03, 0, 1)-.0; d = np.maximum(d, np.abs(P[:, 0])-w); d = np.maximum(d, .07-z); return smax(d, -(np.sqrt((P[:, 0]/.006)**2+((np.abs(P[:, 1])-.012)/.006)**2+(np.maximum(z-.62, 0)/.05)**2)-1)*.006, .002)*.8
    A = Layer('blade', .0050, 1100, (-.05, -.03, .05), (.05, .03, 1.03)); A.add(blade, steel, 'root', rough=.22, metal=1.); G = Layer('hilt', .0036, 1500, (-.15, -.05, -.17), (.15, .05, .12)); gold = flat('#d8a23c')
    G.add(lambda P: smin(chain(sym(P), curve([(0, 0, .062), (.05, 0, .062), (.10, 0, .078), (.120, 0, .105)], 8), [.017, .016, .014, .013, .012, .011, .010, .009], 0), ell(P, (0, 0, .066), (.032, .022, .024)), .02), gold, 'root', rough=.3, metal=1.); G.add(lambda P: ell(P, (0, .020, .066), (.012, .008, .012)), '#1fb0a6', 'root', rough=.1)
    G.add(lambda P: cap(P, (0, 0, .05), (0, 0, -.115), .0165, .0150)+.0022*np.sin(P[:, 2]*260+np.arctan2(P[:, 1], P[:, 0])*1.0), flat('#27405f'), 'root', rough=.8); G.add(lambda P: sph(P, (0, 0, -.130), .0225), gold, 'root', rough=.3, metal=1.); out([A, G], i)
def shield(i):
    """Round-topped kite: teal field, a lantern emblem in brass."""
    def outline(q): x, y = np.abs(q[:, 0]), q[:, 1]; top = np.maximum(np.sqrt((x/.215)**2+(np.maximum(y-.06, 0)/.17)**2)-1, -9)*.17; low = (x/.215+np.maximum(-(y+.02), 0)**1.6*4.2)-1; return np.maximum(top, low*.17)
    def plate(P): o = outline(P); b = P[:, 2]-.050+.9*(P[:, 0]**2+P[:, 1]**2*.7); return smax(np.maximum(o, np.abs(b)-.010), -9+0*o, .001)*.75
    def rim(P): o = outline(P); b = P[:, 2]-.050+.9*(P[:, 0]**2+P[:, 1]**2*.7); return (np.sqrt(np.minimum(o+.010, 0)**2*0+(o+.010)**2+b**2)-.0165)*.75
    def col(P, N): b = srgb('#1c6f7a')[None]*(1+.12*fbm(P, 24))[:, None]; o = outline(P); q = P; body = (np.abs(q[:, 0])/(.050+.02*np.sin((q[:, 1]+.05)*18))+np.abs(q[:, 1]+.005)/.080)-1; return mix(mix(b, srgb('#e9c065')[None], ss(.03, -.03, body)*(P[:, 2] > 0)), srgb('#fff2c4')[None], ss(.02, -.02, np.sqrt((q[:, 0]/.018)**2+((q[:, 1]+.01)/.034)**2)-1)*(P[:, 2] > 0)) if True else o
    A = Layer('plate', .0060, 2200, (-.25, -.36, -.06), (.25, .26, .09)); A.add(plate, col, 'root', rough=.45, metal=.1); A.add(rim, flat('#c9cfd4'), 'root', rough=.28, metal=1.); A.add(lambda P: np.min([sph(sym(P), (x, y, .052-.9*(x*x+y*y*.7)), .013) for x, y in ((.13, .12), (.15, -.02), (.09, -.15))], 0), flat('#d8a23c'), 'root', rough=.3, metal=1.); out([A], i)
def disc(i):
    def f(P): r = np.sqrt(P[:, 0]**2+P[:, 2]**2); a = np.arctan2(P[:, 2], P[:, 0]); R = .165+.022*np.cos(a*3); ring = np.sqrt(np.maximum(np.abs(r-R+.030)-.028, 0)**2+(P[:, 1]*1.0)**2)-.0105; sp = np.maximum(np.abs(np.sin(a*1.5))*r-.018, np.maximum(np.abs(P[:, 1])-.008, r-R+.03)); return smin(ring, sp, .012)*.8
    A = Layer('d', .0052, 2200, (-.21, -.03, -.21), (.21, .03, .21)); A.add(f, lambda P, N: mix(np.repeat(srgb('#e4572e')[None], len(P), 0), srgb('#f7e3b0')[None], ss(.150, .154, np.sqrt(P[:, 0]**2+P[:, 2]**2))), 'root', rough=.35, metal=.2); A.add(lambda P: ell(P, (0, 0, 0), (.036, .020, .036)), '#ffd35a', 'root', rough=.2, metal=.8); out([A], i)
def thornblade(i, c, e):
    def bl(P): z = P[:, 2]; cx = .05*np.sin(np.clip(z, 0, 1)*2.6); w = .040*np.sqrt(np.clip((.97-z)/.35, 0, 1))+.010*np.maximum(np.sin(z*34), 0)*(P[:, 0] > cx)*(z < .85); x = P[:, 0]-cx; return np.maximum(np.maximum(np.abs(x)*.28+np.abs(P[:, 1])-.0105, np.abs(x)-w), .06-z)*.75
    A = Layer('b', .0056, 1200, (-.10, -.03, .03), (.13, .03, 1.02)); A.add(bl, lambda P, N: mix(np.repeat(srgb(c)[None], len(P), 0)*(.8+.3*ridge(P, (60, 60, 14)))[:, None], srgb(e)[None], ss(.020, .034, np.abs(P[:, 0]-.05*np.sin(np.clip(P[:, 2], 0, 1)*2.6)))*.8), 'root', rough=.4, metal=.6)
    A2 = Layer('g', .0042, 800, (-.10, -.05, -.17), (.10, .05, .11)); A2.add(lambda P: smin(cap(P, (0, 0, .06), (0, 0, -.13), .018, .016)+.003*np.sin(P[:, 2]*170), chain(sym(P), [(0, 0, .055), (.055, 0, .060), (.082, 0, .030)], [.018, .014, .004]), .012), flat('#4a3626', .4), 'root', rough=.9); out([A, A2], i)
def thornshield(i):
    A = Layer('s', .0070, 1800, (-.25, -.27, -.06), (.25, .27, .12)); r_ = lambda P: np.sqrt(P[:, 0]**2+P[:, 1]**2)
    A.add(lambda P: np.maximum(np.abs(P[:, 2]-.04+.8*r_(P)**2)-.014, r_(P)-.205-.016*np.cos(np.arctan2(P[:, 1], P[:, 0])*8))*.8, lambda P, N: srgb('#6b4a30')[None]*(.8+.35*np.cos(r_(P)*150))[:, None], 'root', rough=.9); A.add(lambda P: smin(ell(P, (0, 0, .045), (.055, .055, .032)), cap(P, (0, 0, .05), (0, 0, .108), .020, .003), .02), '#a87b3a', 'root', rough=.35, metal=.9)
    A.add(lambda P: np.min([cap(P, (np.cos(t)*.185, np.sin(t)*.185, .015), (np.cos(t)*.235, np.sin(t)*.235, .05), .013, .002) for t in np.arange(8)*np.pi/4], 0), '#c7ab7c', 'root', rough=.7); out([A], i)
def rock(i, seed, sx, sy, sz):
    st, ms = srgb('#8b8880'), srgb('#6d8a3e'); rs = np.random.RandomState(seed); pl = [(n/np.linalg.norm(n), .40+.12*rs.rand()) for n in rs.normal(size=(15, 3))]
    def f(P): q = P/np.array([sx, sy, sz], F); d = np.full(len(P), -9., F); 
    def f(P):
        q = (P/np.array([sx, sy, sz], F)).astype(F); d = np.linalg.norm(q, axis=1)-.52
        for n, h in pl: d = smax(d, q @ n.astype(F)-F(h), .05)
        return (d+.020*fbm(q, 5, 4, seed)+.014*ss(.86, .97, ridge(q, 3.4, seed)))*min(sx, sy, sz)*.8
    A = Layer('r', .016*max(sx, sy, sz), 700, (-.62*sx, -.45*sy, -.62*sz), (.62*sx, .62*sy, .62*sz)); A.add(f, lambda P, N: mix(st[None]*(.78+.4*fbm(P, 5, 4, seed))[:, None], ms[None]*(1+.3*noise(P, 40))[:, None], .85*ss(.45, .85, N[:, 1]+.45*fbm(P, 4, 3, seed+3))), 'root', rough=.95); out([A], i, 512)
def car(i, c, long=1.0):
    """Rounded saloon, original shape, no badge."""
    L = 2.1*long; paint = srgb(c)
    def shell(P):
        z = P[:, 2]/long; top = np.interp(z, [-2.2, -1.9, -1.35, -.65, .25, .85, 1.7, 2.15], [.62, .80, .88, 1.40, 1.44, .93, .82, .60]).astype(F); wd = .86-.10*ss(.7, 1.45, P[:, 1])-.10*ss(1.5, 2.2, np.abs(z)); d = np.maximum(np.maximum(np.abs(P[:, 0])-wd, P[:, 1]-top), np.maximum(.24-P[:, 1], np.abs(P[:, 2])-2.12*long)); return d
    def body(P): d = shell(P)*.75+.0; d = smax(d, np.abs(P[:, 0])+np.abs(P[:, 2])/long*.35-1.52, .12); q = sym(P); 
    def body(P):
        q = sym(P); d = smax(smax(shell(P)*.7, (np.abs(P[:, 0])+np.abs(P[:, 2])/long*.42-1.62)*.8, .14), (P[:, 1]+np.abs(P[:, 0])*.55-1.72)*.8, .10)
        for z in (1.30, -1.28): d = smax(d, -(np.sqrt((P[:, 1]-.33)**2+(P[:, 2]-z*long)**2)-.385), .015)
        return d
    glass = lambda P: ((P[:, 1] > .93)*(np.interp(P[:, 2]/long, [-2.2, -1.35, -.65, .25, .85, 2.15], [.0, .88, 1.40, 1.44, .93, .0])-.075 > P[:, 1])*(np.abs(np.abs(P[:, 2]/long+.20)-0) > .035)).astype(F)
    def col(P, N): o = np.repeat(paint[None], len(P), 0); g = glass(P)*((np.abs(P[:, 0]) > .60) | (np.abs(N[:, 2]) > .35)); o = mix(o, srgb('#10161c')[None], g); o = mix(o, srgb('#fff4d6')[None], ((np.abs(P[:, 0]) > .48)*(np.abs(P[:, 0]) < .74)*(np.abs(P[:, 1]-.66) < .07)*(P[:, 2] > 1.95*long)).astype(F)); o = mix(o, srgb('#b3161f')[None], ((np.abs(P[:, 0]) > .46)*(np.abs(P[:, 1]-.72) < .06)*(P[:, 2] < -1.95*long)).astype(F)); o = mix(o, srgb('#1a1c1f')[None], (np.abs(P[:, 1]-.40) < .055)*(np.abs(P[:, 2]) > 2.0*long)*(np.abs(P[:, 0]) < .42)*1.); return o*(1-.5*np.exp(-((np.abs(P[:, 2]/long+.20)-.62)/.006)**2)*(P[:, 1] < .95)*(P[:, 1] > .32)*(np.abs(P[:, 0]) > .6))[:, None]
    A = Layer('body', .036, 5200, (-1.0, .10, -2.3*long), (1.0, 1.60, 2.3*long)); A.add(body, col, 'root', rough=.22, metal=.15)
    W = Layer('wheels', .026, 2400, (-.98, -.02, -1.75*long), (.98, .70, 1.75*long)); w0 = lambda P, r, h, y=.33: np.min([smax(np.sqrt((P[:, 1]-y)**2+(P[:, 2]-z*long)**2)-r, np.abs(np.abs(P[:, 0])-.76)-h, .03) for z in (1.30, -1.28)], 0); W.add(lambda P: w0(P, .33, .095), '#141416', 'root', rough=.9); W.add(lambda P: w0(P, .20, .110)+.012*np.cos(np.arctan2(P[:, 1]-.33, np.minimum(np.abs(P[:, 2]-1.30*long), np.abs(P[:, 2]+1.28*long)))*5), '#c4c9cf', 'root', rough=.25, metal=1.); out([A, W], i, 1024)
def cake(i):
    A = Layer('c', .0055, 3000, (-.24, -.004, -.24), (.24, .46, .24)); cyl = lambda P, r, a, b, k=.012: smax(np.sqrt(P[:, 0]**2+P[:, 2]**2)-r, np.abs(P[:, 1]-(a+b)/2)-(b-a)/2, k); drip = lambda P: .012*np.cos(np.arctan2(P[:, 0], P[:, 2])*11)
    A.add(lambda P: cyl(P, .225, 0, .016), '#f3efe6', 'root', rough=.3); A.add(lambda P: cyl(P, .180, .016, .135), flat('#f0b7bd', .05), 'root', rough=.7); A.add(lambda P: smax(np.sqrt(P[:, 0]**2+P[:, 2]**2)-.187, np.abs(P[:, 1]-.128)-.018-drip(P), .008), '#fff6ea', 'root', rough=.4); A.add(lambda P: cyl(P, .118, .135, .235), flat('#8fc7d6', .05), 'root', rough=.7); A.add(lambda P: smax(np.sqrt(P[:, 0]**2+P[:, 2]**2)-.124, np.abs(P[:, 1]-.230)-.014-drip(P)*.8, .008), '#fff6ea', 'root', rough=.4)
    A.add(lambda P: np.min([sph(P, (np.cos(t)*.150, .156, np.sin(t)*.150), .016) for t in np.arange(9)*2*np.pi/9], 0), '#d6303f', 'root', rough=.25); A.add(lambda P: cap(P, (0, .24, 0), (0, .355, 0), .011), lambda P, N: np.where((np.sin(P[:, 1]*160+np.arctan2(P[:, 0], P[:, 2])) > 0)[:, None], srgb('#f4cf4a')[None], srgb('#ffffff')[None]), 'root', rough=.5); A.add(lambda P: ell(P, (0, .388, 0), (.012, .026, .012)), '#ffb13a', 'root', rough=.4); out([A], i)
def pot(i):
    prof = [[0, .085, .085], [.03, .115, .115], [.14, .172, .172], [.25, .165, .165], [.33, .105, .105], [.36, .105, .105], [.395, .130, .130], [.41, .130, .130]]
    A = Layer('p', .0080, 1300, (-.2, -.01, -.2), (.2, .43, .2)); A.add(lambda P: smax(loft(P, prof, 0, .008), -loft(P, [[.05, .08, .08], [.14, .145, .145], [.25, .14, .14], [.33, .082, .082], [.46, .105, .105]]), .006), lambda P, N: mix(srgb('#b9683c')[None]*(.85+.25*fbm(P, 18, 3))[:, None], srgb('#efe0bd')[None], ((np.abs(P[:, 1]-.20+.018*np.abs(np.sin(np.arctan2(P[:, 0], P[:, 2])*5))) < .013) | (np.abs(P[:, 1]-.262) < .006))*.9), 'root', rough=.7); out([A], i)
def dummy(i):
    straw = lambda P, N: srgb('#d9b25c')[None]*(.75+.45*ridge(P, (90, 12, 90)))[:, None]; A = Layer('d', .010, 2600, (-.62, -.01, -.24), (.62, 1.92, .26))
    A.add(lambda P: cap(P, (0, 0, 0), (0, 1.5, 0), .045), flat('#6d4d31', .3, 20), 'root', rough=.9); A.add(lambda P: cap(P, (-.52, 1.28, 0), (.52, 1.28, 0), .038), flat('#6d4d31', .3, 20), 'root', rough=.9); A.add(lambda P: loft(P, [[.66, .15, .13], [.85, .19, .16], [1.15, .20, .17], [1.36, .15, .13], [1.44, .07, .07]], 0, .03)-.012*ridge(P, (50, 9, 50)), straw, 'root', rough=1.); A.add(lambda P: smin(cap(sym(P), (.16, 1.28, 0), (.44, 1.28, 0), .075, .055), cap(sym(P), (.44, 1.28, 0), (.56, 1.27, 0), .050, .080), .02)-.010*ridge(P, (12, 60, 60)), straw, 'root', rough=1.)
    A.add(lambda P: ell(P, (0, 1.62, 0), (.135, .155, .135))-.004*noise(P, 60), flat('#cdb48c'), 'root', rough=.95); A.add(lambda P: np.min([torus(P, (0, y, 0), r, .013) for y, r in ((1.46, .08), (1.0, .212), (.74, .185))], 0), '#8f3a30', 'root', rough=.8); A.add(lambda P: smax(np.minimum(np.abs((sym(P)[:, 0]-.050)-(P[:, 1]-1.645)), np.abs((sym(P)[:, 0]-.050)+(P[:, 1]-1.645)))*.7-.007, np.maximum(np.maximum(np.abs(sym(P)[:, 0]-.050), np.abs(P[:, 1]-1.645))-.028, np.abs(P[:, 2]-.128)-.014), .003), '#2a2320', 'root', rough=.9)
    A.add(lambda P: np.maximum(np.abs(np.sqrt(P[:, 0]**2+(P[:, 1]-1.10)**2)-.075)-.016, np.abs(P[:, 2]-.182)-.016), '#c8372f', 'root', rough=.8); out([A], i, 1024)
def key(i, big):
    c = '#cfd6dc' if not big else '#f0b638'; A = Layer('k', .0050, 1000, (-.16, -.24, -.04), (.16, .20, .04)); A.add(lambda P: smin(torus(P, (0, .10, 0), .062, .016, rot(90, 0, 0)), cap(P, (0, .04, 0), (0, -.19, 0), .016), .01), c, 'root', rough=.25, metal=1.); A.add(lambda P: np.minimum(box(P, (.036, -.165, 0), (.034, .012, .010), .004), box(P, (.030, -.120, 0), (.026, .012, .010), .004)), c, 'root', rough=.25, metal=1.)
    if big: A.add(lambda P: np.min([cap(P, (np.cos(t)*.075, .10+np.sin(t)*.075, 0), (np.cos(t)*.118, .10+np.sin(t)*.118, 0), .014, .004) for t in np.arange(8)*np.pi/4], 0), c, 'root', rough=.25, metal=1.); A.add(lambda P: ell(P, (0, .10, 0), (.036, .036, .02)), '#e2472f', 'root', rough=.1)
    out([A], i)
def mushroom(i):
    A = Layer('m', .010, 900, (-.32, -.02, -.32), (.32, .46, .32)); C = ((0, 0, .30, .17), (.19, .09, .19, .105), (-.16, .13, .15, .085))
    A.add(lambda P: np.min([cap(P, (x, 0, z), (x*1.05, h, z), r*.30, r*.22) for x, z, h, r in C], 0), '#efe3cc', 'root', rough=.8); A.add(lambda P: np.min([smax(ell(P, (x*1.05, h, z), (r, r*.72, r)), (h-.010)-P[:, 1], .012) for x, z, h, r in C], 0), lambda P, N: mix(np.repeat(srgb('#d1452f')[None], len(P), 0), srgb('#fff1de')[None], ss(.42, .52, noise(P, 17, 3))*(N[:, 1] > .1)), 'root', rough=.5); out([A], i)
def lantern(i):
    A = Layer('l', .0060, 1800, (-.14, -.02, -.14), (.14, .44, .14)); dk = flat('#3a3f45'); A.add(lambda P: loft(P, [[0, .095, .095], [.03, .10, .10], [.045, .08, .08]], 1.4, .006), dk, 'root', rough=.5, metal=.8); A.add(lambda P: loft(P, [[.25, .085, .085], [.27, .115, .115], [.33, .05, .05], [.36, .025, .025]], 1.4, .006), dk, 'root', rough=.5, metal=.8); A.add(lambda P: np.min([cap(np.abs(P)*np.array([1, 0, 1], F)+P*np.array([0, 1, 0], F), (.068, .03, .068), (.068, .26, .068), .0075)], 0), dk, 'root', rough=.5, metal=.8); A.add(lambda P: torus(P, (0, .385, 0), .030, .006, rot(90, 0, 0)), dk, 'root', rough=.5, metal=.8)
    B = Layer('g', .0070, 300, (-.09, .03, -.09), (.09, .27, .09), ao=0.); B.add(lambda P: loft(P, [[.045, .055, .055], [.15, .064, .064], [.25, .055, .055]], 1.2, .02), '#ffc861', 'root', rough=.4); out([A, B], i, 256, glow='#ffb347')
ALL = {'sword': sword, 'shield': shield, 'disc': disc, 'blade-thorn': lambda i: thornblade(i, '#8a7a5c', '#d9c08a'), 'blade-elite': lambda i: thornblade(i, '#5f7189', '#d3e6f5'), 'shield-thorn': thornshield, 'rock-a': lambda i: rock(i, 3, 1.5, 1.1, 1.3), 'rock-b': lambda i: rock(i, 11, 1.0, 1.6, .95), 'rock-c': lambda i: rock(i, 23, 1.0, .55, .9),
 'car-white': lambda i: car(i, '#f3f3f1', 1.0), 'car-black': lambda i: car(i, '#15171b'), 'limo': lambda i: car(i, '#f7f7f5', 1.55), 'cake': cake, 'pot': pot, 'dummy': dummy, 'key': lambda i: key(i, False), 'bosskey': lambda i: key(i, True), 'mushroom': mushroom, 'lantern': lantern}
if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True); ids = sys.argv[1:] or list(ALL)
    if len(ids) > 1:
        def one(i): r = subprocess.run([sys.executable, __file__, i], capture_output=True, text=True); print((r.stdout or '')+(f'FAILED {i}\n'+r.stderr[-900:] if r.returncode else ''), end='', flush=True)
        with ThreadPoolExecutor(4) as ex: list(ex.map(one, ids))
    else: ALL[ids[0]](ids[0])
