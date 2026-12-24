"""Animals and original monsters. Run: python creatures.py [id ...]"""
import sys, os, subprocess, numpy as np
from concurrent.futures import ThreadPoolExecutor
from sdf import *
from mesher import Layer, build
from human import Person, A
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(HERE, '../../apps/web/public/models/creature')
sym = lambda P: np.stack([np.abs(P[:, 0]), P[:, 1], P[:, 2]], 1).astype(F)

def corgi(path, tri):
    """Pembroke corgi: long low body, deep chest, bat ears, fox muzzle."""
    J = dict(hips=(0, .27, -.16), spine=(0, .28, .01), chest=(0, .28, .17), neck=(0, .36, .23), head=(0, .46, .28), tail=(0, .32, -.26))
    par = dict(hips=None, spine='hips', chest='spine', neck='chest', head='neck', tail='hips'); order = ['hips', 'spine', 'chest', 'neck', 'head', 'tail']
    for n, x, z, p in (('FL', .065, .19, 'chest'), ('FR', -.065, .19, 'chest'), ('BL', .065, -.16, 'hips'), ('BR', -.065, -.16, 'hips')):
        J['leg'+n] = (x, J[p][1]-.06, z); J['paw'+n] = (x, J[p][1]-.17, z); par['leg'+n] = p; par['paw'+n] = 'leg'+n; order += ['leg'+n, 'paw'+n]
    bones = [(n, par[n], J[n]) for n in order]
    fur = lambda P, a=1.: -.0045*a*ridge(P, (70, 70, 26))-.0022*a*noise(P, (160, 160, 70))
    H = np.array([0, .475, .325], F)
    def body(P):
        q = sym(P); d = ell(P, (0, .285, -.13), (.098, .098, .125)); d = smin(d, ell(P, (0, .275, .02), (.095, .092, .18)), .06); d = smin(d, ell(P, (0, .285, .17), (.102, .115, .115)), .06)
        d = smin(d, chain(P, [(0, .30, .20), (0, .40, .255), (0, .45, .285)], [.088, .076, .064], .02), .05); d = smin(d, ell(P, (0, .265, .245), (.066, .085, .060)), .04)
        d = smin(d, sph(P, (0, .315, -.262), .034), .03)
        for z, k in ((.19, 0), (-.165, 1)):
            if k: d = smin(d, ell(q, (.066, .215, z+.004), (.047, .078, .070)), .03)
            else: d = smin(d, ell(q, (.070, .215, z), (.040, .070, .048)), .03)
            d = smin(d, chain(q, [(.066, .18, z), (.067, .09, z-(.012 if k else 0)), (.067, .028, z+.004)], [.032, .024, .023], .01), .02); d = smin(d, ell(q, (.067, .020, z+.018), (.027, .020, .036)), .012)
        return d+fur(P)*ss(.03, .12, P[:, 1])
    def head(P):
        q = sym(P)-H; d = ell(q, (0, .005, 0), (.068, .060, .066)); d = smin(d, ell(q, (.034, -.012, .022), (.036, .034, .038)), .02); d = smin(d, cap(q, (0, -.016, .045), (0, -.024, .108), .031, .019), .028); d = smin(d, cap(q, (0, -.040, .040), (0, -.043, .092), .018, .012), .012)
        ear = smax(ell(q, (.054, .083, -.012), (.031, .062, .014), rot(-8, 14, -17)), -ell(q, (.057, .080, .003), (.020, .046, .011), rot(-8, 14, -17)), .004); d = smin(d, ear, .014); d = smax(d, -ell(q, (.0310, .012, .0650), (.012, .010, .010)), .006)
        return d-.0015*ridge(P, (90, 90, 40))
    red, white, black, tan = srgb('#b9723a'), srgb('#f6efe4'), srgb('#1d1716'), srgb('#cf9455')
    def coat(P, N):
        q = sym(P); x, y, z = P.T; n = .012*fbm(P, 45, 2); o = np.repeat((black if tri else red)[None], len(P), 0)*(1+.14*noise(P, (190, 190, 60)))[:, None]
        h = P-H; ah = np.abs(h[:, 0])
        if tri: o = mix(o, tan[None], ss(.012, -.012, y-.245-n)*(z > -.27)*.9+0); o = mix(o, tan[None], ss(.0, .02, z-.30)*ss(.034, .044, ah+n)*(y > .43)*(y < .50)); o = mix(o, tan[None], np.exp(-(((ah-.026)/.010)**2+((h[:, 1]-.036)/.008)**2))*(h[:, 2] > .02))
        else: o = mix(o, (red*.55)[None], .55*ss(.05, .11, np.abs(h[:, 1]-.05)+.5*ah)*(h[:, 1] > .07))
        o = mix(o, white[None], ss(.012, -.012, y-.105-n)); o = mix(o, white[None], ss(.0, .035, z-.195-.25*np.abs(x)+n)*ss(.43, .40, y)*ss(.09, .06, np.abs(x)+n)); o = mix(o, white[None], ss(.012, -.012, y-.21-n)*(z > .10))
        o = mix(o, white[None], ss(.020, .030, h[:, 2]-.03)*ss(.034, .024, ah+n*.6)*ss(.012, -.004, h[:, 1])); o = mix(o, white[None], ss(.011, .006, ah+n*.35)*(h[:, 2] > .0)*(h[:, 1] > -.02)*(h[:, 1] < .066))
        o = mix(o, srgb('#c99a8c')[None], .8*ss(1.05, .7, np.sqrt(((ah-.057)/.018)**2+((h[:, 1]-.080)/.040)**2))*(h[:, 2] > -.012)*(N[:, 2] > .3)); return o
    def bB(P):
        q = P; z, y = P[:, 2], P[:, 1]; a, b = ss(-.10, -.01, z), ss(.06, .14, z); nk = ss(.33, .42, y-.5*(z-.23))*ss(.12, .2, z); w = {'hips': 1-a, 'spine': a*(1-b), 'chest': b*(1-nk), 'neck': nk}
        t = ss(-.225, -.245, z)*ss(.27, .30, y); w = {k: v_*(1-t) for k, v_ in w.items()}; w['tail'] = t; L = (P[:, 0] > 0).astype(F)
        for n, sd, z0 in (('FL', L, .19), ('FR', 1-L, .19), ('BL', L, -.16), ('BR', 1-L, -.16)):
            m = sd*ss(.235, .175, y)*(np.abs(z-z0) < .16)*((z > .0) if z0 > 0 else (z <= .0)); pw = ss(.125, .085, y)
            for k in list(w): w[k] = w[k]*(1-m)
            w['leg'+n] = w.get('leg'+n, 0)+m*(1-pw); w['paw'+n] = w.get('paw'+n, 0)+m*pw
        return w
    L1 = Layer('body', .0044, 5200, (-.16, -.004, -.34), (.16, .50, .34)); L1.add(body, coat, bB, rough=.95)
    L2 = Layer('head', .0028, 3000, H+np.array([-.12, -.11, -.10]), H+np.array([.12, .17, .15])); L2.add(head, coat, 'head', rough=.92)
    L2.add(lambda P: smin(ell(sym(P)-H, (0, -.012, .127), (.013, .010, .010)), ell(sym(P)-H, (.006, -.015, .128), (.007, .006, .007)), .004), '#120f10', 'head', rough=.25)
    L2.add(lambda P: sph(sym(P)-H, (.0305, .0120, .0555), .0105), lambda P, N: np.where((np.sqrt((np.abs(P[:, 0]-H[0])-.0290)**2+(P[:, 1]-H[1]-.0165)**2) < .0024)[:, None], 1., srgb('#1a0f0a')[None]), 'head', rough=.08)
    L2.add(lambda P: chain(sym(P)-H, curve([(0, -.034, .118), (.012, -.041, .098), (.027, -.034, .070), (.034, -.022, .052)], 8), .0016), '#1b1210', 'head')
    if not tri: L2.add(lambda P: smax(ell(P-H, (.004, -.053, .098), (.011, .0055, .024), rot(24, 0, 0)), -.5-P[:, 1], .001), '#d9707c', 'head', rough=.4)
    L3 = Layer('collar', .0028, 700, (-.12, .33, .12), (.12, .46, .36)); C = np.array([0, .385, .243], F); L3.add(lambda P: torus(P, C, .084, .0070, rot(38, 0, 0), 1.0), '#c3382f' if not tri else '#2f6fae', 'neck', rough=.6); L3.add(lambda P: ell(P, (0, .345, .318), (.012, .014, .004)), '#e0b04a', 'neck', rough=.25, metal=1.)
    build([L1, L2, L3], bones, path, 1024, {'height': .60, 'hipY': .27})

BARK, MOSS, BRASS = '#6d543c', '#6f8f3c', '#c08a3e'
def bark(base, moss=.5):
    b, m = srgb(base), srgb(MOSS)
    def c(P, N): r = ridge(P, (46, 9, 46), 3)*.6+ridge(P, (110, 22, 110), 5)*.4; o = b[None]*(.72+.42*ss(-.6, .8, r))[:, None]; return mix(o, m[None]*(1+.3*noise(P, 130))[:, None], moss*ss(.25, .8, N[:, 1]+.5*fbm(P, 16, 2)))
    return c
class Figure:
    """Shared humanoid rig with armour sculpted over it."""
    def __init__(s, **o): s.p = Person(H=1.75, skin='#4a3a2a', hairstyle='none', bottom=dict(kind='none'), shoes=dict(kind='sneaker'), **o); s.p.L = []; s.j = {k: np.array(v_, F) for k, v_ in s.p.j.items()}

def thornguard(path, elite=False):
    """Hollow wicker knight: woven bark plates over nothing, ember eyes in a thorned helm."""
    f = Figure(girth=1.0); p, j = f.p, f.j; S, E, W, hx, d, n = p.S.astype(F), p.E.astype(F), p.W.astype(F), p.hx, p.dir.astype(F), p.nrm.astype(F); plate = srgb('#7d4a33' if not elite else '#39475c'); trim = srgb(BRASS if not elite else '#c9d3dc'); dark = srgb('#1c1613'); leaf = '#5d7f35' if not elite else '#7d3b56'
    def metal(P, N): r = ridge(P, (30, 12, 30)); o = plate[None]*(.80+.30*ss(-.4, .9, r)+.10*noise(P, 90))[:, None]; return mix(o, (plate*2.2+.05)[None], .25*ss(.7, 1., ridge(P, (75, 75, 75), 9)))
    trimc = lambda P, N: trim[None]*(.85+.2*noise(P, 60))[:, None]
    B = Layer('body', .0060, 3400, (-.66, -.0, -.30), (.66, 1.56, .30)); q_ = sym
    vine = lambda P: .0040*np.sin(P[:, 1]*150+np.arctan2(P[:, 0], P[:, 2])*3)
    B.add(lambda P: loft(P, [[.84, .115, .095], [.98, .110, .088], [1.12, .115, .092], [1.30, .150, .110], [1.42, .10, .08], [1.52, .045, .045, -.01]], 0, .01)+vine(P), bark('#3a2c22', .1), lambda P: p.bTorso(P), rough=1.)
    B.add(lambda P: chain(sym(P), [S*np.array([.6, 1, 1], F), S, E, W, W+d*.06], [.050, .050, .036, .032, .040], .012)+.0032*np.sin((sym(P) @ d)*170), bark('#3a2c22', 0), p.bArm, rough=1.)
    B.add(lambda P: chain(sym(P), [(hx, .88, 0), (hx, .46, .003), (hx, .07, -.005)], [.066, .044, .038], .02)+.0032*np.sin(P[:, 1]*170), bark('#3a2c22', 0), p.bLeg, rough=1.)
    PL = Layer('plates', .0052, 5200, (-.66, .0, -.30), (.66, 1.62, .34))
    def cuirass(P): d0 = loft(P, [[1.03, .140, .118], [1.10, .150, .128], [1.24, .186, .150, .006], [1.37, .188, .140], [1.445, .115, .098, -.005], [1.47, .085, .080, -.008]], .25, .006); keel = .020*np.exp(-(P[:, 0]/.030)**2)*(P[:, 2] > 0); seg = .0045*np.cos(P[:, 1]*52)*ss(1.24, 1.15, P[:, 1]); return smax(d0-keel-seg, -loft(P, [[1.0, .125, .105], [1.24, .168, .132], [1.37, .165, .120], [1.50, .080, .075]], .2), .003)
    PL.add(cuirass, metal, lambda P: p.bTorso(P), rough=.55, metal=.35); PL.add(lambda P: torus(P, (0, 1.455, -.006), .098, .0105, rot(4, 0, 0), .86), trimc, 'chest', rough=.35, metal=.9)
    PL.add(lambda P: smin(ell(P, (0, 1.29, .176), (.030, .040, .014)), ell(sym(P), (.030, 1.315, .168), (.028, .018, .010), rot(0, 20, 35)), .01), trimc, 'chest', rough=.3, metal=.9)
    def paul(P):
        q = sym(P); d0 = 1.
        for i, (r, off) in enumerate(((.094, .0), (.082, .045), (.070, .085))): c = S+d*off-n*.010+np.array([0, .010, 0], F); e = smax(np.abs(ell(q, c, (r, r*.86, r*1.02)))-.0055, (q-c) @ d-.030, .004); d0 = np.minimum(d0, e)
        return d0
    PL.add(paul, metal, lambda P: {'armL': (P[:, 0] > 0)*.8, 'armR': (P[:, 0] <= 0)*.8, 'chest': .2+0*P[:, 0]}, rough=.55, metal=.35)
    PL.add(lambda P: cap(sym(P), S+np.array([.010, .085, 0], F), S+np.array([.045, .165, -.010], F), .018, .002), bark('#8b6b48', 0), lambda P: {'armL': 1.*(P[:, 0] > 0), 'armR': 1.*(P[:, 0] <= 0)}, rough=.8)
    PL.add(lambda P: smax(cap(sym(P), E+d*.045, W-d*.015, .056, .047), -(((sym(P)-E) @ d)-.030), .004), metal, p.bArm, rough=.55, metal=.35); PL.add(lambda P: smin(ell(sym(P), W+d*.050, (.036, .050, .044), np.stack([n, d, np.array([0, 0, 1], F)], 1)), chain(sym(P), [W+d*.085+n*.004, W+d*.110+n*.022], [.030, .024]), .015), metal, p.bArm, rough=.6, metal=.3)
    PL.add(lambda P: smax(cap(sym(P), (hx, .40, .010), (hx, .12, .004), .068, .052), -.0+.11-P[:, 1], .004), metal, p.bLeg, rough=.55, metal=.35); PL.add(lambda P: smin(ell(sym(P), (hx, .462, .036), (.052, .058, .040)), cap(sym(P), (hx, .475, .06), (hx, .53, .095), .014, .002), .012), trimc, p.bLeg, rough=.4, metal=.8); PL.add(lambda P: smax(smin(ell(sym(P), (hx, .030, .060), (.050, .052, .125)), cap(sym(P), (hx, .03, .15), (hx, .055, .215), .024, .004), .03), .002-P[:, 1], .003), metal, p.bLeg, rough=.55, metal=.35)
    def tass(P): # skirt of overlapping leaves
        a = np.arctan2(P[:, 0], P[:, 2]); r = np.sqrt((P[:, 0]/1.15)**2+P[:, 2]**2); o = 9.
        for k_, (y1, y0, ph, rr) in enumerate(((1.06, .80, 0, .150), (1.05, .70, .5, .138))): u = ((a/(2*np.pi)*11+ph) % 1)-.5; h = (P[:, 1]-y0)/(y1-y0); tip = np.abs(u)*1.0-.5*np.clip(h*2.2, 0, 1)**.7; R0 = rr+.055*(1-h)+.010*np.cos(u*6); o = np.minimum(o, np.maximum(np.maximum(np.abs(r-R0)-.0050, tip*.10), P[:, 1]-y1)*.75)
        return o
    CL = Layer('leaves', .0056, 2600, (-.34, .62, -.30), (.34, 1.12, .30)); lc = srgb(leaf)
    def leafc(P, N): a = np.arctan2(P[:, 0], P[:, 2])/(2*np.pi)*11; v0 = np.minimum(np.abs((a % 1)-.5), np.abs(((a+.5) % 1)-.5)); return mix(lc[None]*(.75+.35*ss(.70, 1.0, P[:, 1])+.12*noise(P, 40))[:, None], (lc*1.8)[None], .5*(v0 < .035))
    CL.add(tass, leafc, lambda P: p.bTorso(P, .22), rough=.8)
    H = j['head']; Q = lambda P: (P-H)/F(1.18)
    HD = Layer('helm', .0044, 3600, H+np.array([-.24, -.09, -.24]), H+np.array([.24, .42, .24]))
    def helm(P): q = Q(P); s_ = sym(q); d0 = smin(ell(q, (0, .125, -.004), (.096, .112, .116)), ell(q, (0, .045, .018), (.076, .070, .090)), .04); d0 = smin(d0, cap(q, (0, .13, .095), (0, .035, .128), .020, .010), .03); sl = np.maximum(np.abs(s_[:, 1]-.100-.35*(s_[:, 0]-.03))-.0125, np.maximum(.012-s_[:, 0], s_[:, 0]-.078)); d0 = smax(d0, -np.maximum(sl, .02-q[:, 2]), .004); br = np.min([np.maximum(np.abs(q[:, 1]-y)-.0042, np.abs(s_[:, 0]-.036)-.020) for y in (.050, .030, .010)], 0); d0 = smax(d0, -np.maximum(br, .02-q[:, 2]), .003); d0 = smax(d0, -ell(q, (0, .105, -.004), (.078, .095, .098)), .003); return d0*1.18
    HD.add(helm, metal, 'head', rough=.5, metal=.4); HD.add(lambda P: ell(Q(P), (0, .09, -.01), (.070, .085, .080))*1.18, '#070505', 'head', rough=1.)
    def crown(P):
        q = Q(P); s_ = sym(q); o = 9.
        for pts, r in (([(.050, .195, .045), (.085, .255, .030), (.110, .330, -.010)], .015), ([(.085, .150, .0), (.150, .195, -.02), (.175, .270, -.060)], .017), ([(.070, .190, -.055), (.095, .260, -.095), (.085, .330, -.150)], .014), ([(0, .225, .02), (0, .290, .0), (0, .345, -.045)], .015)): o = smin(o, chain(s_, curve(pts, 8), np.linspace(r, .0018, 8)), .01)
        return o*1.18
    HD.add(crown, bark('#8b6b48' if not elite else '#8f8a94', .15), 'head', rough=.85)
    HD.add(lambda P: smax(np.abs(ell(Q(P), (0, .128, -.004), (.103, .118, .123)))-.004, np.maximum(np.abs(Q(P)[:, 1]-.158-.12*Q(P)[:, 2])-.011, -9), .003)*1.18, trimc, 'head', rough=.35, metal=.9)
    EY = Layer('eyes', .0030, 300, H+np.array([-.12, .06, .0]), H+np.array([.12, .19, .17]), ao=0.); EY.add(lambda P: ell(sym(Q(P)), (.036, .102, .080), (.017, .0085, .012), rot(0, 0, 16))*1.18, '#ffb648' if not elite else '#ff5a78', 'head', rough=.3)
    build([B, PL, CL, HD, EY], p.bones, path, 1024, {'height': 1.75, 'hipY': .93, 'armBind': 42, 'glow': '#ff9a2e' if not elite else '#ff3a62'})

def warden(path):
    """Boss. A walking ruin: masonry shoulders, root limbs, a caged ember for a heart."""
    f = Figure(girth=1.5, sw=.27, arm=1.12); p, j = f.p, f.j; S, E, W, hx, d, n = p.S.astype(F), p.E.astype(F), p.W.astype(F), p.hx, p.dir.astype(F), p.nrm.astype(F); st = srgb('#8c8a80'); ms = srgb(MOSS); gold = srgb('#d8a548')
    def stone(P, N): r = fbm(P, 22, 3); ck = ridge(P, (14, 14, 14), 6); o = st[None]*(.80+.35*r)[:, None]*(1-.55*ss(.93, .99, ck))[:, None]; return mix(o, ms[None]*(1+.3*noise(P, 120))[:, None], .9*ss(.35, .8, N[:, 1]+.6*fbm(P, 11, 2, 4)))
    rough_ = lambda P: -.010*fbm(P, 16, 3)+.009*ss(.93, .99, ridge(P, (14, 14, 14), 6)); rootw = lambda P, a: .010*np.sin(P @ a*95+3*noise(P, 9))
    R = Layer('roots', .0070, 4600, (-.85, .0, -.42), (.85, 1.62, .42))
    R.add(lambda P: loft(P, [[.80, .16, .13], [.95, .17, .14], [1.10, .15, .125], [1.30, .20, .15], [1.46, .11, .10]], 0, .02)+.010*np.sin(np.arctan2(P[:, 0], P[:, 2])*9+P[:, 1]*18), bark('#4e3b2c', .35), lambda P: p.bTorso(P), rough=1.)
    R.add(lambda P: chain(sym(P), [S*np.array([.55, 1, 1], F), S, E, W, W+d*.06], [.095, .100, .075, .080, .070], .03)+rootw(sym(P), n), bark('#4e3b2c', .3), p.bArm, rough=1.)
    R.add(lambda P: chain(sym(P), [(hx, .90, 0), (hx, .46, .005), (hx, .10, -.005)], [.115, .085, .080], .03)+.010*np.sin(np.arctan2(sym(P)[:, 0]-hx, P[:, 2])*6+P[:, 1]*22), bark('#4e3b2c', .3), p.bLeg, rough=1.)
    Sx = Layer('stone', .0072, 7600, (-.92, -.0, -.46), (.92, 1.86, .48))
    def chest(P): q = P; d0 = box(q, (0, 1.30, -.01), (.235, .185, .175), .045, rot(-4, 0, 0)); d0 = smin(d0, box(sym(q), (.12, 1.475, -.05), (.12, .05, .12), .03, rot(0, 0, 14)), .02); d0 = smax(d0, -ell(q, (0, 1.27, .15), (.108, .118, .12)), .012); return d0+rough_(P)+.006*(np.abs((q[:, 1]*9) % 1-.5) < .035)
    Sx.add(chest, stone, 'chest', rough=.95); Sx.add(lambda P: box(sym(P), (0, .93, 0), (.20, .075, .165), .03)+rough_(P), stone, 'hips', rough=.95)
    def sh(P): q = sym(P); c = S+np.array([.055, .070, 0], F); d0 = box(q, c, (.150, .105, .155), .035, rot(0, 0, -20)); d0 = smin(d0, box(q, c+np.array([-.02, .11, -.01], F), (.080, .050, .085), .02, rot(0, 12, -14)), .01); return d0+rough_(P)
    Sx.add(sh, stone, lambda P: {'armL': .75*(P[:, 0] > 0), 'armR': .75*(P[:, 0] <= 0), 'chest': .25+0*P[:, 0]}, rough=.95)
    RR = np.stack([n, d, np.array([0, 0, 1], F)], 1)
    Sx.add(lambda P: box(sym(P), (E+W)/2+d*.02, (.092, .098, .100), .030, RR)+rough_(P), stone, p.bArm, rough=.95); Sx.add(lambda P: smin(box(sym(P), W+d*.075, (.068, .072, .088), .028, RR), box(sym(P), W+d*.155+n*.030, (.050, .040, .084), .022, RR), .012)+rough_(P)*.7+.006*(np.abs(np.sin(P[:, 2]*75)) < .12), stone, p.bArm, rough=.95)
    Sx.add(lambda P: box(sym(P), (hx, .29, .012), (.105, .125, .105), .032)+rough_(P), stone, p.bLeg, rough=.95); Sx.add(lambda P: smax(box(sym(P), (hx, .055, .055), (.110, .062, .165), .030)+rough_(P), .001-P[:, 1], .004), stone, p.bLeg, rough=.95)
    H = j['head']; Sx.add(lambda P: smax(smax(box(P, H+np.array([0, .115, .015], F), (.112, .120, .118), .035), -box(sym(P), H+np.array([.046, .125, .125], F), (.030, .013, .05), .006, rot(0, 0, 10)), .006), -box(P, H+np.array([0, .035, .135], F), (.052, .008, .03), .003), .004)+rough_(P)*.6, stone, 'head', rough=.95)
    def crown(P):
        q = sym(P)-H; o = 9.
        for pts, r in (([(.06, .20, .0), (.13, .30, -.02), (.12, .42, -.05), (.17, .50, -.06)], .026), ([(.10, .33, -.03), (.20, .36, .0), (.25, .44, .02)], .017), ([(.09, .16, -.05), (.20, .20, -.08), (.27, .29, -.10)], .021)): o = smin(o, chain(q, curve(pts, 9), np.linspace(r, .003, 9)), .012)
        return o+.003*ridge(P, (60, 20, 60))
    Sx.add(crown, bark('#7a5d42', .3), 'head', rough=.9)
    Sx.add(lambda P: np.min([chain(P, curve([(x, 1.125, .165), (x*1.12, 1.20, .205), (x*1.12, 1.33, .205), (x, 1.415, .165)], 9), .0105) for x in (-.075, -.026, .026, .075)], 0), lambda P, N: gold[None]*(.8+.3*noise(P, 40))[:, None], 'chest', rough=.35, metal=.9)
    G = Layer('glow', .0056, 900, (-.16, 1.12, -.05), (.16, 1.82, .24), ao=0.); G.add(lambda P: ell(P, (0, 1.27, .105), (.078, .088, .070))+.007*fbm(P, 34, 2), lambda P, N: mix(np.repeat(srgb('#ff8a1e')[None], len(P), 0), srgb('#ffe39a')[None], ss(-.1, .6, fbm(P, 30, 2))), 'chest', rough=.4); G.add(lambda P: box(sym(P), H+np.array([.046, .125, .098], F), (.030, .014, .012), .006), '#ffb03a', 'head', rough=.4)
    build([R, Sx, G], p.bones, path, 1024, {'height': 1.75, 'hipY': .93, 'armBind': 42, 'glow': '#ff9a2e'})

def burr(path):
    """Burrling: a hopping seed-beast, all shell and mouth. Squashes and stretches as one bone plus jaw."""
    bones = [('body', None, (0, .0, 0)), ('jaw', 'body', (0, .22, -.10)), ('footL', 'body', (.11, .06, .02)), ('footR', 'body', (-.11, .06, .02))]; g, dk = srgb('#7f9a3f'), srgb('#4a3a22')
    def shell(P): q = P-np.array([0, .30, 0], F); d0 = ell(q, (0, .0, 0), (.200, .185, .195)); sp = 0; a = np.arctan2(q[:, 0], q[:, 2]); e = np.arcsin(np.clip(q[:, 1]/(np.linalg.norm(q, axis=1)+1e-6), -1, 1)); u = np.sin(a*5+np.floor(e*4)*1.0)*np.sin(e*8+.4); return d0-.030*np.clip(u, 0, 1)**3*ss(-.02, .06, q[:, 1])
    mouth = lambda P: np.maximum(np.abs(P[:, 1]-.235-.55*np.maximum(P[:, 2], -.1)*.15-.9*P[:, 0]**2)-.018, .02-P[:, 2])
    def sc(P, N): a = fbm(P, 20, 2); r = np.linalg.norm(P-np.array([0, .30, 0], F), axis=1); o = mix(g[None]*(.8+.3*a)[:, None], srgb('#d9c25a')[None], ss(.200, .222, r)*.9); return mix(o, dk[None], .75*ss(.22, .15, P[:, 1]))
    B = Layer('shell', .0062, 3000, (-.27, .02, -.27), (.27, .58, .28)); B.add(lambda P: smax(smax(shell(P), .245-P[:, 1]-.25*(P[:, 0]**2)*4+0*P[:, 2], .01), -ell(P, (0, .235, .05), (.165, .075, .160)), .01), sc, 'body', rough=.7)
    B.add(lambda P: smax(smax(shell(P), P[:, 1]-.225+.0*P[:, 0], .01), -ell(P, (0, .235, .05), (.150, .060, .145)), .01), sc, 'jaw', rough=.8); B.add(lambda P: ell(P, (0, .235, .02), (.150, .050, .135)), '#5a1f24', 'body', rough=.5)
    def teeth(P, y, s_): o = 9.; q = sym(P); 
    def tee(up):
        def f(P):
            q = sym(P); o = np.full(len(P), 9., F)
            for x, z in ((.028, .180), (.080, .160), (.122, .118)): o = np.minimum(o, cap(q, (x, .262 if up else .212, z), (x*1.02, .222 if up else .250, z+.006), .015, .002))
            return o
        return f
    B.add(tee(True), '#f2e6c8', 'body', rough=.4); B.add(tee(False), '#f2e6c8', 'jaw', rough=.4)
    B.add(lambda P: smin(ell(sym(P), (.110, .045, .035), (.052, .042, .085)), cap(sym(P), (.105, .05, 0), (.085, .13, .0), .030), .02), '#6b5430', lambda P: {'footL': 1.*(P[:, 0] > 0), 'footR': 1.*(P[:, 0] <= 0)}, rough=.9)
    B.add(lambda P: chain(P, curve([(0, .47, -.02), (.01, .53, -.03), (.05, .57, -.05)], 6), [.014, .012, .010, .008, .007, .006]), '#6b5430', 'body', rough=.9); B.hi = np.array([.27, .66, .28], F); B.add(lambda P: ell(P, (.085, .580, -.055), (.050, .010, .026), rot(10, 20, 14)), '#8fbf45', 'body', rough=.7)
    E_ = Layer('eyes', .0036, 500, (-.16, .30, .08), (.16, .44, .22), ao=0.); E_.add(lambda P: ell(sym(P), (.074, .365, .150), (.036, .030, .028), rot(0, 0, 14)), lambda P, N: mix(np.repeat(srgb('#ffd45a')[None], len(P), 0), srgb('#1a0d08')[None], ss(.013, .010, np.abs(np.abs(P[:, 0])-.070))*(P[:, 2] > .15)), 'body', rough=.15)
    build([B, E_], bones, path, 512, {'height': .55, 'glow': '#ffcf4a'}, orm_size=256)

ALL = {'corgi-red': lambda o: corgi(o, False), 'corgi-tri': lambda o: corgi(o, True), 'thornguard': lambda o: thornguard(o), 'thornguard-elite': lambda o: thornguard(o, True), 'warden': warden, 'burr': burr}
if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True); ids = sys.argv[1:] or list(ALL)
    if len(ids) > 1:
        def one(i): r = subprocess.run([sys.executable, __file__, i], capture_output=True, text=True); print((r.stdout or '')+(f'FAILED {i}\n'+r.stderr[-1200:] if r.returncode else ''), end='', flush=True)
        with ThreadPoolExecutor(4) as ex: list(ex.map(one, ids))
    else: ALL[ids[0]](f'{OUT}/{ids[0]}.glb')
