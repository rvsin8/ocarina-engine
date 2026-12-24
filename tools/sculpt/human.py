"""Parametric stylised person. Bind pose: standing, arms 42° out, facing +Z, metres. +X is the figure's left."""
import numpy as np
from sdf import *
from mesher import Layer, build
A = np.radians(42.0)
SIDES = ((1, 'L'), (-1, 'R'))
sym = lambda P: np.stack([np.abs(P[:, 0]), P[:, 1], P[:, 2]], 1).astype(F)
def interp(x, xs, ys): return np.interp(x, xs, ys).astype(F)

class Person:
    def __init__(s, **o):
        d = dict(H=1.76, girth=1.0, sw=.19, belly=0., fem=False, head=1.0, legr=1.0, arm=1.0, skin='#b98160', hair='#17110e', hairstyle='short', beard=None, beardcol=None, brow=1.0, bust=0.,
                 fw=1., jaw=1., chin=0., cheek=0., nw=1., nl=0., nb=0., lip=1., lipcol=None, eye=1., lidopen=1., young=0., iris='#3a2214', lash=.4, age=0., smile=.35, headgear=None, glasses=None, ears=None,
                 top=None, jacket=None, bottom=None, shoes=None, neckwear=None, wrist=None, extra=None)
        d.update(o); s.__dict__.update(d); s.L = []
        k = s.k = s.H/1.75; s.hipY = .93*k*s.legr; up = .93*k+(.93*k-s.hipY)*0
        t = s.t = (s.H-s.hipY)/(1.75-.93)  # torso scale
        s.y = lambda y: s.hipY+(y-.93)*t if y >= .93 else y*s.hipY/.93
        s.g = s.girth*(.55+.45*k); s.hs = s.head*(1.27 if not s.fem else 1.25)*(.62+.38*k)
        Y = s.y; j = s.j = {}; j['hips'] = (0, s.hipY, 0); j['spine'] = (0, Y(1.05), 0); j['chest'] = (0, Y(1.22), 0); j['neck'] = (0, Y(1.45), -.01*k); j['head'] = (0, Y(1.54), 0)
        dirv = np.array([np.sin(A), -np.cos(A), 0]); L1, L2 = .27*k*s.arm, .25*k*s.arm; sw = s.sw*(.4+.6*k); s.dir = dirv; s.nrm = np.array([-np.cos(A), -np.sin(A), 0])
        for q, n in SIDES:
            m = np.array([q, 1, 1]); S = np.array([sw, Y(1.378), 0]); E = S+dirv*L1; W = E+dirv*L2; Fg = W+dirv*.085*k; hx = (.098 if not s.fem else .092)*(.4+.6*s.g)
            for nm, p in (('arm', S), ('fore', E), ('hand', W), ('fing', Fg), ('leg', np.array([hx, Y(.88), 0])), ('shin', np.array([hx, Y(.46), 0])), ('foot', np.array([hx, Y(.07), 0])), ('toe', np.array([hx, Y(.02), .13*k]))): j[nm+n] = tuple(p*m)
        s.S, s.E, s.W, s.hx = S, E, W, hx
        s.hp = np.array(j['head'])
        j['lids'] = tuple(s.hp+np.array([0, .0935, .0735])*s.hs); j['hairB'] = tuple(s.hp+np.array([0, .06, -.07])*s.hs)
        for n, x, z in (('skirtF', 0, .06), ('skirtB', 0, -.06), ('skirtL', .08, 0), ('skirtR', -.08, 0)): j[n] = (x, Y(.90), z)
        par = dict(hips=None, spine='hips', chest='spine', neck='chest', head='neck', lids='head', hairB='head', skirtF='hips', skirtB='hips', skirtL='hips', skirtR='hips')
        for _, n in SIDES: par.update({'arm'+n: 'chest', 'fore'+n: 'arm'+n, 'hand'+n: 'fore'+n, 'fing'+n: 'hand'+n, 'leg'+n: 'hips', 'shin'+n: 'leg'+n, 'foot'+n: 'shin'+n, 'toe'+n: 'foot'+n})
        order = ['hips', 'spine', 'chest', 'neck', 'head', 'armL', 'foreL', 'handL', 'fingL', 'armR', 'foreR', 'handR', 'fingR', 'legL', 'shinL', 'footL', 'toeL', 'legR', 'shinR', 'footR', 'toeR', 'lids', 'hairB', 'skirtF', 'skirtB', 'skirtL', 'skirtR']
        s.bones = [(n, par[n], j[n]) for n in order]
        s.make()

    # ------------------------------------------------------------- skinning
    def bTorso(s, P, skirt=0.):
        y, Y = P[:, 1], s.y; a = ss(Y(1.0), Y(1.10), y); b = ss(Y(1.16), Y(1.29), y); c = ss(Y(1.43), Y(1.50), y)
        w = {'hips': (1-a), 'spine': a*(1-b), 'chest': b*(1-c), 'neck': c}
        if skirt:
            q = ss(Y(.93), Y(.93)-skirt, y); ang = np.arctan2(P[:, 0], P[:, 2]); base = w['hips'].copy(); w['hips'] = base*(1-q); f = {n: np.maximum(np.cos(ang-t), 0)**2 for n, t in (('skirtF', 0), ('skirtL', np.pi/2), ('skirtB', np.pi), ('skirtR', -np.pi/2))}; S = sum(f.values())+1e-6
            for n in f: w[n] = base*q*f[n]/S
        q = sym(P); da = chain(q, [s.S, s.E, s.W, s.W+s.dir*.2], .046*s.g**.8*s.k); dt = loft(P, s.rows(.004, .30), .35); m = ss(.035*s.k, -.045*s.k, da-dt)*(P[:, 1] < Y(1.47)); arm = s.bArm(P)
        w = {n: v_*(1-m) for n, v_ in w.items()}
        for n, v_ in arm.items(): w[n] = w.get(n, 0)+v_*m
        return w
    def bArm(s, P):
        w = {}; left = P[:, 0] >= 0
        for sd, n in SIDES:
            m = (left if sd > 0 else ~left).astype(F); t = ((P-np.array(s.j['arm'+n], F))*np.array([sd*np.sin(A), -np.cos(A), 0], F)).sum(1); L1 = np.linalg.norm(s.E-s.S); L2 = np.linalg.norm(s.W-s.E); k = s.k
            c = 1-ss(-.05*k, .055*k, t); e = ss(L1-.045*k, L1+.045*k, t); h = ss(L1+L2-.02*k, L1+L2+.02*k, t); f = ss(L1+L2+.075*k, L1+L2+.10*k, t)
            w['chest'] = w.get('chest', 0)+m*c; w['arm'+n] = m*(1-c)*(1-e); w['fore'+n] = m*e*(1-h); w['hand'+n] = m*h*(1-f); w['fing'+n] = m*f
        return w
    def bLeg(s, P):
        y, Y = P[:, 1], s.y; r = ss(-.03, .03, P[:, 0]); h = ss(Y(.80), Y(.95), y); k = 1-ss(Y(.46)-.05*s.k, Y(.46)+.05*s.k, y); a = 1-ss(Y(.055), Y(.115), y); t = ss(.10*s.k, .15*s.k, P[:, 2])*(y < Y(.12)); w = {'hips': h}
        for m, n in ((r, 'L'), (1-r, 'R')): w['leg'+n] = m*(1-h)*(1-k); w['shin'+n] = m*(1-h)*k*(1-a); w['foot'+n] = m*(1-h)*k*a*(1-t); w['toe'+n] = m*(1-h)*k*a*t
        return w
    def bNeck(s, P): q = ss(s.y(1.44), s.y(1.53), P[:, 1]); c = 1-ss(s.y(1.38), s.y(1.45), P[:, 1]); return {'head': q, 'neck': (1-q)*(1-c), 'chest': (1-q)*c}
    def bHair(s, P): q = ss(.06, -.12, (P[:, 1]-s.hp[1])/s.hs); return {'head': 1-q*.85, 'hairB': q*.85}

    # ------------------------------------------------------------- head
    def Q(s, P):
        q = ((P-s.hp.astype(F))/F(s.hs)).astype(F)
        if s.young: q[:, 1] = np.where(q[:, 1] < .09, .09-(.09-q[:, 1])*(1+.24*s.young), q[:, 1])
        return q
    def face(s, Q, detail=True):
        q = sym(Q); f = s.fem; W = s.fw; J = s.jaw*(.90 if f else 1.); c = s.chin
        d = ell(q, (0, .125, -.004), (.077*W, .090, .094))
        d = smin(d, ell(q, (0, .058, .024), (.060*J*W, .060, .062)), .035); d = smin(d, sph(q, (0, .014-c, .066), .0205 if f else .025), .032)
        d = smin(d, cap(q, (.050*J*W, .040, .012), (.020*J, .014-c*.8, .058), .017), .03)
        d = smin(d, ell(q, (0, .043, .056), (.037*J, .034, .031)), .028)
        d = smin(d, sph(q, (.036*W, .064, .055), .027+.005*s.cheek+(.002 if f else 0)), .025)
        d = smin(d, cap(q, (0, .114, .079), (.036*W, .1135, .069), .0105 if not f else .008), .020)
        d = smax(d, -ell(q, (.0315*W, .0935, .101), (.0225, .0135, .020)), .012)
        er_ = .0168*s.eye+.0008; dl = sph(q, (.0315*W, .0935, .0735), er_); mm = np.maximum(1-((q[:, 0]-.0315*W)/er_)**2, 0)**.8; low = q[:, 1]-(.0935-(.0060 if not f else .0064)*s.lidopen*mm+(q[:, 0]-.0315*W)*(.10 if f else .04))
        d = smin(d, smax(np.abs(dl)-.0010, np.maximum(low, .072-q[:, 2]), .0008), .0045)
        nz = .1085+.004*(s.nw-1)
        d = smin(d, cap(q, (0, .104, .0815+s.nb*.004), (0, .068-s.nl, nz), .0065, .0105*(.6+.4*s.nw)), .010); d = smin(d, sph(q, (.0118*s.nw, .0635-s.nl, .0955), .0080), .006)
        d = smax(d, -sph(q, (.0062*s.nw, .0565-s.nl, .1005), .0036), .003)
        m = -.0042*s.smile*(1-np.minimum(q[:, 0]/.024, 1.15)**2)  # mouth corners lift
        my = .0385+m-.0*q[:, 0]; l = s.lip; zz = .0905-(q[:, 0]**2)*9
        def lp(y0, r, wd): e = np.sqrt((q[:, 0]/wd)**2+((q[:, 1]-my-y0)/r)**2+((q[:, 2]-zz)/.0085)**2); return (e-1)*r*.9
        d = smin(d, lp(.0045*l, .0052*l, .0245), .004); d = smin(d, lp(-.0052*l, .0062*l, .021), .004)
        d = d+.0016*np.exp(-((q[:, 1]-my)/.0017)**2)*ss(.0245, .019, q[:, 0])*(q[:, 2] > .07)
        e = ell(q, (.0790*W, .088, -.004), (.0085, .031, .0195), rot(0, 24, 8)); e = smax(e, -ell(q, (.0865*W, .091, .003), (.006, .020, .0115), rot(0, 24, 8)), .004); d = smin(d, e, .006)
        if s.age and detail: x = q[:, 0]; d = d+s.age*(.0011*np.exp(-((x-.030-(.062-q[:, 1])*.42)/.0028)**2)*(q[:, 1] < .070)*(q[:, 1] > .030)+.0007*np.sin(q[:, 1]*900)*ss(.128, .134, q[:, 1])*(q[:, 2] > .05)*(x < .045))
        return d
    def neck(s, Q): r = .047 if s.fem else .057*(.75+.25*s.girth); return smin(cap(Q, (0, .045, -.014), (0, -.20, -.020), r*(.55+.45*s.k**.3), r*1.05), 1e3+Q[:, 0]*0, 0)
    def skull(s, Q): return ell(Q, (0, .125, -.004), (.077*s.fw, .090, .094))
    def skinc(s, tone=None):
        base = srgb(tone or s.skin); lum = base.mean(); base = base*(1+1.25*np.clip((.115-lum)/.115, 0, 1)); lum = base.mean(); warm = np.array([1.25, .82, .76], F)
        lipc = srgb(s.lipcol) if s.lipcol else base*np.array([.92, .62, .60], F)*(1.0 if lum > .12 else 1.15)
        def c(P, N):
            Q = s.Q(P); q = sym(Q); o = np.repeat(base[None], len(P), 0)*(1+.05*fbm(Q, 60, 2)[:, None])
            r = .45*gauss(q, (.040, .066, .07), (.026, .020, .04))+.45*gauss(q, (0, .064, .11), (.014, .014, .02))+.5*gauss(q, (.085, .085, 0), (.015, .035, .03)); o = o*(1+np.clip(r, 0, 1)[:, None]*(warm-1)*.8)
            o = o*(1-.24*gauss(q, (.031, .083, .085), (.021, .010, .03)))[:, None]; o = o*(1-.10*ss(.0, -.05, Q[:, 1]))[:, None]
            my = .0385-.0042*s.smile*(1-np.minimum(q[:, 0]/.024, 1.15)**2); lm = ss(1.25, .85, np.sqrt((q[:, 0]/.0255)**2+((q[:, 1]-my+.0006)/(.0098*s.lip))**2))*(Q[:, 2] > .07); o = mix(o, lipc[None], lm*(.85 if s.lipcol else .6)); o = o*(1-.75*np.exp(-((q[:, 1]-my)/.0012)**2)*(q[:, 0] < .0235)*(Q[:, 2] > .078))[:, None]
            if s.brow: # painted under-colour for the sculpted brow
                by = s.browline(q[:, 0]); o = mix(o, srgb(s.browcol())[None], .75*np.exp(-((q[:, 1]-by)/((.0026 if s.__dict__.get('hd') else .0042)*s.brow))**2)*ss(.008, .013, q[:, 0])*ss(.060, .050, q[:, 0])*(Q[:, 2] > .03))
            hc = srgb(s.hair)
            if s.hairstyle in ('shaved', 'bald'): sh = ss(-.002, .006, Q[:, 1]-s.hairline(Q))*(Q[:, 1] > .02); o = mix(o, (hc*.6+base*.4)[None], sh*(.42 if s.hairstyle == 'shaved' else .10))
            elif s.hairstyle != 'none': o = mix(o, hc[None], .8*ss(.0, .008, Q[:, 1]-s.hairline(Q)))
            if s.beard: o = mix(o, srgb(s.beardcol or s.hair)[None], (.55 if s.beard == 'stubble' else .85)*ss(.005, -.004, s.beardzone(Q))*(ss(-.022, .0, Q[:, 1])*ss(.080, .072, np.abs(Q[:, 0])) if s.beard == 'elder' else 1))
            return o
        return c
    def browcol(s): return s.beardcol if s.age > .7 and s.beardcol else s.hair
    def browline(s, x): return .1125+(.0045 if s.fem else .002)+.0065*np.sin(np.clip((x-.010)/.045, 0, 1)*np.pi*.72)-.0015
    def hairline(s, Q):
        a = np.arctan2(np.abs(Q[:, 0]), Q[:, 2]); fh = .008 if s.fem else 0; hi = {'receding': .02, 'bald': .045}.get(s.hairstyle, 0)
        return interp(a, [0, .45, .80, 1.02, 1.12, 1.42, 1.62, 1.85, 2.3, 3.15], [.160+hi+fh, .159+hi*1.4+fh, .146+hi+fh*.6, .118+hi*.5, .088, .074, .100, .092, .040, .018])
    def beardzone(s, Q):
        """<0 inside the beard area."""
        x = np.abs(Q[:, 0]); top = interp(x, [0, .022, .030, .044, .054, .062, .070, .08], [.0555, .0545, .049, .046, .054, .074, .100, .11]); full = s.beard in ('full', 'long', 'elder')
        d = np.maximum(Q[:, 1]-top, -.030-Q[:, 1]-(.0 if not full else .012)); d = np.maximum(d, .004-Q[:, 2]-(.0 if not full else .004)); mouth = (np.sqrt((x/.0235)**2+((Q[:, 1]-.0385)/.0100)**2)-1)*.008; d = np.maximum(d, np.where(Q[:, 2] > .05, -mouth, -1.) if s.beard == 'elder' else -mouth*(Q[:, 2] > .05))
        if s.beard == 'moustache': d = np.maximum(d, np.maximum(.0445-Q[:, 1]-np.maximum(x-.02, 0)*.6, x-.036))
        if s.beard == 'goatee': d = np.maximum(d, x-.036)
        return d
    def make_head(s):
        hs = s.hs; Q, hp = s.Q, s.hp; hd = s.__dict__.get('hd', 0); sc = s.skinc(); R = lambda P, N: .52+.16*(1-gauss(sym(Q(P)), (0, .07, .10), (.03, .05, .04)))
        L = Layer('head', (.0022 if hd else .0030)*hs, 7000 if hd else 3400, hp+np.array([-.105, -.17, -.12])*hs, hp+np.array([.105, .235, .135])*hs); s.L.append(L)
        L.add(lambda P: smin(s.face(Q(P)), s.neck(Q(P)), .03)*hs/(1+.24*s.young), sc, s.bNeck, rough=R)
        # eyes; the lower lid is fused into the face so it reads as one surface
        er = .0168*s.eye; ec = (.0315*s.fw, .0935, .0735); E = Layer('eyes', (.0014 if hd else .0021)*hs, 900 if hd else 420, hp+np.array([-.06, .06, .04])*hs, hp+np.array([.06, .125, .105])*hs, ao=.5); s.L.append(E)
        def eyec(P, N):
            q = sym(Q(P)); dx, dy = q[:, 0]-ec[0]+.0006, q[:, 1]-ec[1]+.0002; r = np.sqrt(dx**2+dy**2)/s.eye*.80; o = np.repeat(srgb('#e4dcd3')[None], len(P), 0); o = o*(1-.45*ss(.007, .015, np.abs(dx)))[:, None]; ir = srgb(s.iris); an = np.arctan2(dy, dx)
            o = mix(o, (ir*.35)[None], ss(.0091, .0083, r)); o = mix(o, ir[None]*(1.15+.5*np.sin(an*23)[:, None]*.4+1.3*ss(.002, -.006, dy)[:, None]), ss(.0080, .0070, r)); o = mix(o, srgb('#060404')[None], ss(.0042, .0036, r)); g = np.exp(-(((Q(P)[:, 0]-np.sign(Q(P)[:, 0])*ec[0]-.0030)/.0017)**2+((q[:, 1]-ec[1]-.0034)/.0019)**2)); return mix(o, np.ones((1, 3), F)*1.0, g)
        E.add(lambda P: sph(sym(Q(P)), ec, er)*hs, eyec, 'head', rough=.12)
        hU, hL = (.0066, .0060) if not s.fem else (.0076, .0064); hU, hL = hU*s.lidopen, hL*s.lidopen
        def edge(q, lo): dx = (q[:, 0]-ec[0])/(er*(1.0 if s.fem else .97)); m = np.maximum(1-dx*dx, 0)**.8; tilt_ = (q[:, 0]-ec[0])*(.10 if s.fem else .04); return ec[1]+tilt_+(-hL if lo else hU)*m
        def lid(P, lo): # shell wedge around the eyeball whose rim follows an almond outline
            q = sym(Q(P)); d = np.abs(sph(q, ec, er+.0011))-.0012; e = (q[:, 1]-edge(q, lo))*(-1 if lo else 1); return smax(d, np.where(q[:, 2] > ec[2]-.002, -e, -np.sign(q[:, 1]-ec[1])*(-1 if lo else 1)*(np.abs(q[:, 1]-ec[1])+.002)), .0008)*hs
        lashc = srgb('#0c0807')
        def lidc(P, N):
            q = sym(Q(P)); e = q[:, 1]-edge(q, False); o = sc(P, N)*.90; return mix(o, lashc[None], ss(.0024*(.6+s.lash), .0008, e)*min(1, .45+.6*s.lash))
        D = Layer('lids', (.0013 if hd else .0021)*hs, 1300 if hd else 500, hp+np.array([-.062, .06, .04])*hs, hp+np.array([.062, .13, .106])*hs, ao=.6); s.L.append(D); D.add(lambda P: lid(P, False), lidc, 'lids', rough=.6); pass

    def make_hair(s):
        hs, Q, hp, st = s.hs, s.Q, s.hp, s.hairstyle; hc = srgb(s.hair); bc = srgb(s.beardcol or s.hair); parts = []
        def strand(col, f=(150, 22, 150), amt=.35, grey=0.):
            def c(P, N): q = Q(P); n = fbm(q, f, 3); o = np.repeat(col[None], len(P), 0)*(1+amt*n[:, None]*1.6)+.012*np.clip(n, 0, 1)[:, None]; return mix(o, np.array([[.55, .53, .5]], F), np.clip(grey*(.5+noise(q, (260, 30, 260), 5)), 0, 1)) if grey else o
            return c
        def cut(q, d, t, soft=.003): t = t*(.12+.88*ss(-.002, .030, q[:, 1]-s.hairline(q))); return smax(d-t, (s.hairline(q)-q[:, 1])*.72, soft)
        top = lambda q, a, b: ss(a, b, q[:, 1]); covered = s.headgear in ('turban', 'turban_round', 'turban_soft', 'scarf', 'hood')
        if st in ('buzz', 'short', 'fade', 'curlyshort', 'slick', 'tied', 'quiff', 'curly', 'long', 'wavy', 'mantied', 'receding', 'bob', 'crop') and not covered:
            def hair(P):
                q = Q(P); d = s.skull(q); d = smin(d, s.face(q, False), .01)
                if st == 'buzz': t = .0022+.0012*noise(q, 260)
                elif st == 'fade': t = .0012+top(q, .105, .165)*.009+.0014*noise(q, 230)
                elif st == 'short': t = .003+top(q, .10, .17)*.013+.0022*ridge(q, (150, 40, 60))+ss(.03, .09, q[:, 2])*top(q, .14, .18)*.007
                elif st == 'crop': t = .004+top(q, .10, .17)*.015+.004*ridge(q, (95, 50, 95))
                elif st == 'curlyshort': t = .002+top(q, .10, .160)*.017+.0045*fbm(q, 105, 2)
                elif st == 'curly': t = .008+top(q, .07, .165)*.018+.0065*fbm(q, 82, 2)
                elif st == 'receding': t = .003+.0015*noise(q, 200)
                elif st == 'quiff': t = .003+top(q, .11, .17)*.014+ss(.0, .08, q[:, 2])*top(q, .145, .185)*.022+.003*ridge(q, (120, 30, 30))
                elif st in ('slick', 'tied', 'mantied'): t = .005+top(q, .1, .17)*.006+.0018*ridge(q, (170, 60, 14))
                else: t = .009+top(q, .1, .17)*.010+.0025*ridge(q, (130, 20, 40))
                if s.headgear in ('cap', 'capback', 'gradcap'): t = t*ss(.150, .105, q[:, 1])-.012*ss(.120, .150, q[:, 1])
                d = cut(q, d, t)
                if st == 'tied': d = smin(d, ell(q, (0, .085, -.112), (.033, .034, .030))+.0025*ridge(q, (90, 90, 90)), .010)
                if st == 'mantied': d = smin(d, chain(q, curve([(0, .10, -.095), (0, .06, -.122), (0, .0, -.118), (.004, -.07, -.10)], 9), np.linspace(.024, .010, 9), .01)+.002*ridge(q, (110, 14, 110)), .012)
                if st in ('long', 'wavy', 'bob'):
                    qq = sym(q); end = {'long': -.27, 'wavy': -.115, 'bob': -.05}[st]; wv = .012 if st != 'long' else .006; w = wv*np.sin(q[:, 1]*(60 if st == 'wavy' else 34)+q[:, 2]*20)
                    pts = [(.030, .195, .030), (.074, .150, .030), (.088, .085, .012), (.090, .01, .012), (.084, end*.55, .020 if st == 'long' else .0), (.066, end, .030 if st == 'long' else -.004)]; k = chain((qq+np.stack([w, w*0, w*.6], 1).astype(F)), curve(pts, 12), np.r_[np.linspace(.018, .026, 7), np.linspace(.026, .010, 5)], .006)
                    pb = [(.0, .185, -.03), (.03, .14, -.095), (.036, .06, -.108), (.040, -.03, -.098), (.040, end*.8, -.080), (.026, end-.02, -.066)]; k2 = chain((qq+np.stack([w*.7, w*0, w], 1).astype(F)), curve(pb, 12), np.r_[np.full(8, .040), np.linspace(.036, .014, 4)], .01)
                    k = smin(k, k2, .025)+.0032*ridge(q, (120, 9, 120)); k = smax(k, -(s.face(q, False)-.001)*(1), .003); d = smin(d, k, .010)
                return d*hs
            parts.append((hair, strand(hc, grey=.5 if st == 'receding' and s.age else 0), s.bHair if st in ('long', 'wavy', 'mantied') else 'head', .72 if st in ('slick', 'long', 'tied') else .88))
        if s.brow: # brows
            def brow(P): q = sym(Q(P)); x = np.linspace(.0115, .0555, 7); r = np.array([.0030, .0040, .0042, .0040, .0034, .0026, .0014])*s.brow; y = s.browline(x); z = .0875-(x-.01)**2*9.5+(.001 if s.fem else .0035); return (chain(q, np.stack([x*s.fw, y, z-.002], 1), r)+.0006*noise(q, (420, 120, 200))+(.0016*s.age*ridge(q+q[:, 1:2]*np.array([[.9, 0, 0]], F), (300, 60, 120)) if s.age > .8 else 0))*hs
            parts.append((brow, strand(srgb(s.browcol())), 'head', .8))
        if s.beard and s.beard != 'stubble':
            def beard(P):
                q = Q(P); n = .0016*ridge(q, (190, 30, 190)); T = {'short': .0042, 'goatee': .0055, 'moustache': .0060, 'full': .0125, 'long': .013, 'elder': .015}[s.beard]; low = ss(.07, .01, q[:, 1]); t = .0016+T*(.06+.94*low); d = smax(s.face(q, False)-t-n, s.beardzone(q)*.75, .004)
                if s.beard == 'full': d = smin(d, smax(ell(q, (0, .000-s.chin, .060), (.038*s.jaw, .030, .032))+n*1.6, s.beardzone(q)*.75, .004), .010)
                if s.beard == 'long': d = smin(d, chain(sym(q), [(.012, .012, .060), (.012, -.0325, .066), (.004, -.065, .058)], [.034, .028, .010], .01)+.004*ridge(q, (100, 16, 100)), .012); d = smax(d, -((np.sqrt((q[:, 0]/.020)**2+((q[:, 1]-.0385)/.0082)**2)-1)*.008)-(q[:, 2] < .05), .003)
                if s.beard == 'elder':
                    w = q+np.stack([.0022*noise(q, (60, 30, 60), 3), 0*q[:, 0], .0022*noise(q, (60, 30, 60), 5)], 1).astype(F); d = smin(d, chain(sym(w), [(.020, .012, .052), (.014, -.018, .062), (.003, -.038, .060)], [.030, .027, .017], .014)+.0034*ridge(w, (120, 13, 120))+.0016*ridge(w, (260, 22, 260)), .014)
                    d = smax(d, .0-q[:, 2]+.25*(q[:, 1]-.05)*(q[:, 1] > .05), .004); d = smax(d, -((np.sqrt((q[:, 0]/.0215)**2+((q[:, 1]-.0372)/.0062)**2)-1)*.0062)-(q[:, 2] < .05), .0016)
                if s.beard == 'elder': x = np.abs(q[:, 0]); mid = interp(x, [0, .012, .026, .036, .044], [.0510, .0500, .0445, .034, .022]); m = smax(s.face(q, False)-.0078-n*1.2-.0012*ridge(q, (260, 60, 260)), np.maximum(np.abs(q[:, 1]-mid)-interp(x, [0, .010, .030, .046], [.0062, .0070, .0070, .0030]), np.maximum(x-.044, .05-q[:, 2]))*.8, .004); d = smin(d, m, .004)
                return d*hs
            def aged(P, N): q = Q(P); o = strand(bc, (170, 30, 170), .4)(P, N); x = np.abs(q[:, 0]); k = np.clip(.10+.75*gauss(np.stack([x, q[:, 1], q[:, 2]], 1), (.0, .020, .085), (.040, .030, .05))+.35*gauss(np.stack([x, q[:, 1], q[:, 2]], 1), (.02, .05, .085), (.03, .012, .05)), 0, 1)*np.clip(.5+1.3*noise(q, (230, 26, 230), 11), 0, 1); return mix(o, srgb('#6d6762')[None], .75*k)
            if s.beard == 'elder':
                my = lambda q: .0372-.0030*s.smile*(1-np.minimum(np.abs(q[:, 0])/.020, 1.15)**2); lipc = srgb(s.lipcol or s.skin)*np.array([.86, .60, .56], F)
                def lips(P): q = Q(P); dy = q[:, 1]-my(q); return smax(s.face(q, False)-.0088-.0024*np.exp(-((dy+.0036)/.0030)**2)+.0016*np.exp(-(dy/.0012)**2), np.maximum((np.sqrt((q[:, 0]/.0225)**2+((dy+.0008)/.0088)**2)-1)*.007, .05-q[:, 2]), .002)*hs
                parts.append((lips, lambda P, N: np.repeat(lipc[None], len(P), 0)*(1-.8*np.exp(-((Q(P)[:, 1]-my(Q(P)))/.0011)**2))[:, None], 'head', .6))
            parts.append((beard, aged if s.beard == 'elder' else strand(bc, (170, 30, 170), .4), 'head', .92))
        if parts:
            lo, hi = np.array([-.135, -.33 if st in ('long', 'wavy') else -.11, -.175])*hs, np.array([.135, .245, .125])*hs; el = s.beard == 'elder' and covered; L = Layer('hair', (.0025 if el else .0037)*hs, 8200 if el else 4400 if st in ('long', 'wavy') else 3400, hp+lo, hp+(np.array([.135, .15, .150])*hs if el else hi)); s.L.append(L)
            for f, c, b, r in parts: L.add(f, c, b, rough=r)

    # ------------------------------------------------------------- headwear and jewellery
    def make_headgear(s):
        h, hs, Q, hp = s.headgear, s.hs, s.Q, s.hp; gc = s.__dict__.get('gearcol', '#e9e2d4'); A_ = Layer('gear', .0036*hs, 3800, hp+np.array([-.18, -.16, -.19])*hs, hp+np.array([.18, .36, .24])*hs)
        def rim(q, ys): return interp(np.arctan2(np.abs(q[:, 0]), q[:, 2]), [0, .5, 1.0, 1.5, 2.1, 3.15], ys)
        if h in ('turban', 'turban_round'):
            rd = h == 'turban_round'; m = .62 if not rd else .22; base = srgb(gc); C, Rr = ((0, .178, -.010), (.112, .104, .121)) if not rd else ((0, .182, -.008), (.112, .100, .118))
            def u(q): sw = q[:, 0]*(.18 if not rd else .35); return (q[:, 1]+m*np.abs(q[:, 0]+.004)+sw-.10*np.maximum(-q[:, 2], 0))/(.0150 if not rd else .0165)
            def tb(P):
                q = Q(P); d = ell(q, C, Rr); d = smin(d, ell(q, (0, .235, -.012), (.062, .042, .070)), .05); f = u(q); fr = f-np.floor(f); d = d-.0040*(1-fr)*ss(0, .22, fr)*ss(-.01, .03, q[:, 1]-.10)-.0010*noise(q, (40, 60, 40)); return smax(d, (rim(q, [.156 if not rd else .148, .137, .108, .088, .060, .048])-q[:, 1])*.8, .010)*hs
            def tc(P, N): q = Q(P); f = u(q); fr = f-np.floor(f); return np.repeat(base[None], len(P), 0)*((.80+.26*(1-fr)**.7)*(1+.05*noise(q, (300, 300, 300))))[:, None]*(1-.55*np.exp(-((fr-.985)/.035)**2)[:, None])
            A_.add(tb, tc, 'head', rough=.9); s.L.append(A_)
            uc = s.__dict__.get('undercol', '#0d0c10'); A_.add(lambda P: smax(s.skull(Q(P))-.006, np.maximum(.1415+np.abs(Q(P)[:, 0])*.05-Q(P)[:, 1], np.abs(Q(P)[:, 0])-.060), .003)*hs, uc, 'head', rough=.9)
        elif h == 'turban_soft':
            base = srgb(gc); lo_ = lambda q: rim(q, [.1475, .143, .118, .090, .062, .048])+.05*q[:, 0]
            def wrap(q): return (q[:, 1]+q[:, 0]*.42+.16*q[:, 2]+.008*fbm(q, 13, 2))/.0158
            def tb(P):
                q = Q(P); d = ell(q, (0, .166, -.012), (.099, .092, .114)); d = smin(d, ell(q, (-.020, .236, -.030), (.052, .030, .060), rot(0, 0, 14)), .035); f = wrap(q); fr = f-np.floor(f); amp = .55+.6*np.clip(noise(q, 22, 7), -.6, .8)
                d = d-.0034*amp*np.sin(np.pi*np.clip(fr, 0, 1))**.7-.0012*ridge(q+q[:, :1]*np.array([[0, .4, 0]], F), (18, 260, 18)); return smax(d, (lo_(q)-q[:, 1])*.85, .012)*hs
            def tc(P, N): q = Q(P); f = wrap(q); fr = f-np.floor(f); return np.repeat(base[None], len(P), 0)*(.86+.20*np.sin(np.pi*fr)**.6+.05*noise(q, (300, 300, 300)))[:, None]*(1-.30*np.exp(-(np.minimum(fr, 1-fr)/.05)**2)[:, None])
            A_.add(tb, tc, 'head', rough=.95); s.L.append(A_)
        elif h in ('cap', 'capback'):
            z = 1 if h == 'cap' else -1; base = srgb(gc); bc = srgb(s.__dict__.get('brimcol', gc)); lc = s.__dict__.get('logocol')
            def dome(P): q = Q(P); d = ell(q, (0, .142, -.006), (.087, .092, .104)); an = np.arctan2(q[:, 0], q[:, 2]+.006); d = d+.0010*np.exp(-(np.abs(np.sin(an*3))/.06)**2); d = smin(d, sph(q, (0, .236, -.006), .007), .003); d = smax(d, .135-.018*(z*q[:, 2]/.1)*(-1)-q[:, 1] if z < 0 else .142-.012*(q[:, 2] < 0)-q[:, 1], .003); return d*hs
            def bill(P): q = Q(P); zz = q[:, 2]*z; y0 = .142-9*np.maximum(np.abs(q[:, 0])-.0, 0)**2*.55-np.maximum(zz-.09, 0)*.18; pl = np.sqrt((q[:, 0]/.078)**2+(np.maximum(zz-.055, 0)/.108)**2); return np.maximum(np.maximum((pl-1)*.075, np.abs(q[:, 1]-y0)-.0030), .055-zz)*.8*hs
            def dc(P, N):
                q = Q(P); o = np.repeat(base[None], len(P), 0)*(1+.05*noise(q, 380))[:, None]
                if lc: d = np.sqrt((q[:, 0]/.020)**2+((q[:, 1]-.180)/.019)**2); o = mix(o, srgb(lc)[None], ss(1.05, .95, d)*ss(.50, .60, d)*(q[:, 2]*z > .04)+ss(.42, .34, d)*(q[:, 2]*z > .04)*.7)
                return o
            A_.add(dome, dc, 'head', rough=.85); A_.add(bill, lambda P, N: np.repeat(bc[None], len(P), 0), 'head', rough=.8); s.L.append(A_)
        elif h == 'gradcap':
            base = srgb(gc)
            A_.add(lambda P: smax(ell(Q(P), (0, .145, -.006), (.086, .080, .101)), .128-Q(P)[:, 1]-.012*(Q(P)[:, 2] < 0), .003)*hs, base, 'head', rough=.85); R_ = rot(-6, 45, 0); A_.add(lambda P: box(Q(P), (0, .232, -.004), (.118, .0035, .118), .002, rot(-6, 0, 0) @ rot(0, 45, 0))*hs, base, 'head', rough=.8); A_.add(lambda P: sph(Q(P), (0, .238, -.004), .007)*hs, '#d9d3c4', 'head')
            A_.add(lambda P: np.minimum(chain(Q(P), curve([(0, .240, -.004), (.06, .243, .03), (.118, .236, .050), (.128, .205, .054), (.128, .160, .054)], 12), .0022), smax(cap(Q(P), (.128, .165, .054), (.128, .105, .054), .006, .010)+.0015*ridge(Q(P), (400, 10, 400)), .108-Q(P)[:, 1], .001))*hs, '#1d2c56', 'head', rough=.6); s.L.append(A_)
        elif h == 'party':
            def cone(P): q = Q(P); y = (q[:, 1]-.205)/.150; return smax((np.sqrt((q[:, 0]-.02)**2+(q[:, 2]+.01)**2)-.056*(1-y))*.9, np.maximum(-y, y-1)*.15, .002)*hs
            def pc(P, N): q = Q(P); u = (np.arctan2(q[:, 0]-.02, q[:, 2]+.01)*2+q[:, 1]*60) % 2.1; o = np.where((u < .7)[:, None], srgb('#e8486a')[None], np.where((u < 1.4)[:, None], srgb('#f6efe2')[None], srgb('#3f7fd0')[None])); return o
            A_.add(cone, pc, 'head', rough=.5); A_.add(lambda P: (sph(Q(P), (.02, .357, -.01), .014)+.004*noise(Q(P), 150))*hs, '#f4cf4a', 'head'); s.L.append(A_)
        elif h == 'hood':
            base = srgb(gc)
            def hood(P): q = Q(P); d = ell(q, (0, .118, -.020), (.108, .132, .125)); d = smin(d, ell(q, (0, .0, -.035), (.105, .075, .095)), .05); d = d+.003*fbm(q, (30, 14, 30)); o = ell(q, (0, .088, .110), (.068, .088, .105)); d = smax(d, -o, .010); return smax(d, -(np.minimum(s.skull(q), s.face(q, False))-.008), .004)*hs
            A_.add(hood, lambda P, N: np.repeat(base[None], len(P), 0)*(1+.10*fbm(Q(P), 90))[:, None], s.bNeck, rough=.95); s.L.append(A_)
        elif h == 'scarf':
            base = srgb(gc); A_.lo = (hp+np.array([-.26, -.42, -.24])*hs).astype(F); A_.hi = (hp+np.array([.26, .26, .20])*hs).astype(F); A_.voxel = .0046*hs; A_.tris = 4200
            def sc(P):
                q = Q(P); d = ell(q, (0, .125, -.012), (.094, .108, .116)); d = smin(d, ell(q, (0, .02, -.035), (.092, .10, .092)), .05); d = smin(d, chain(sym(q), curve([(.055, .0, -.02), (.095, -.09, -.02), (.110, -.16, .01), (.105, -.22, .04)], 10), np.linspace(.060, .034, 10), .03, (.5, .6, .6, .6)), .05); d = smin(d, ell(q, (0, -.075, .045), (.100, .050, .062)), .05)
                f = np.sin((q[:, 1]*1.0+np.abs(q[:, 0])*1.1-q[:, 2]*.5)*95+3*fbm(q, 14, 2)); d = d-.0026*f*ss(.18, .02, q[:, 1]); d = smax(d, -ell(q, (0, .088, .105), (.067, .080, .10)), .008); return smax(d, -(np.minimum(s.skull(q), s.face(q, False))-.007), .004)*hs
            def cc(P, N): q = Q(P); o = np.repeat(base[None], len(P), 0)*(1+.07*fbm(q, 40))[:, None]; g = (np.sin(q[:, 0]*130)*np.sin(q[:, 1]*130)) > .90; return mix(o, (base*.72)[None], g*.8)
            A_.add(sc, cc, lambda P: s.bNeck(P), rough=.9); s.L.append(A_)
        if h == 'headband' or s.glasses or s.ears or s.neckwear in ('chain', 'cross', 'lanyard', 'headphones', 'beads'): s.make_jewels(h)
    def make_jewels(s, h):
        hs, Q, hp, Y = s.hs, s.Q, s.hp, s.y; J = Layer('jewel', .0026*hs, 1700, hp+np.array([-.12, -.50, -.15])*hs, hp+np.array([.12, .235, .15])*hs, ao=.5); g = s.glasses
        if h == 'headband': J.add(lambda P: (chain(sym(Q(P)), curve([(0, .230, .035), (.055, .212, .030), (.094, .150, .012), (.104, .10, .0)], 12), .0050)+.0012*noise(Q(P), 420))*hs, lambda P, N: srgb('#e9ecf2')[None]*(1+.8*np.clip(noise(Q(P), 600), 0, 1))[:, None], 'head', rough=.2, metal=1.)
        if g in ('round', 'square', 'thin'):
            r = {'round': (.0230, .0215), 'square': (.0245, .0175), 'thin': (.0225, .0160)}[g]; th = .0021 if g != 'thin' else .0015; col = '#1a1512' if g != 'thin' else '#3b3430'
            def fr(P): q = sym(Q(P)); p = 2.0 if g == 'round' else 3.4; e = (np.abs((q[:, 0]-.0325)/r[0])**p+np.abs((q[:, 1]-.0915)/r[1])**p)**(1/p); rad = (e-1)*r[1]; zc = .0985-(q[:, 0])**2*4.0; d = np.sqrt(rad**2+(q[:, 2]-zc)**2)-th; d = np.minimum(d, chain(q, [(0, .0965, .1005), (.0100, .0950, .0985)], th*.95)); return np.minimum(d, chain(q, [(.0555, .0955, .087), (.080, .0950, .055), (.084, .094, -.002), (.082, .080, -.014)], th*.9))*hs
            J.add(fr, col, 'head', rough=.3)
        if g == 'sun':
            def lens(P): q = sym(Q(P)); e = (np.abs((q[:, 0]-.0335)/.0300)**3.5+np.abs((q[:, 1]-.0925)/.0195)**3.5)**(1/3.5); zc = .1000-(q[:, 0])**2*5.2; return np.maximum((e-1)*.0195, np.abs(q[:, 2]-zc)-.0022)*.9*hs
            J.add(lens, '#0b0a0c', 'head', rough=.08); J.add(lambda P: np.minimum(chain(sym(Q(P)), [(0, .1045, .1015), (.030, .1085, .097), (.0600, .1040, .083)], .0032), chain(sym(Q(P)), [(.0605, .1005, .083), (.082, .0965, .050), (.0855, .094, -.004), (.083, .080, -.015)], .0030))*hs, '#15120f', 'head', rough=.2)
        if s.ears == 'stud': J.add(lambda P: sph(sym(Q(P)), (.0815*s.fw, .062, .004), .0042)*hs, '#f2f4fa', 'head', rough=.08, metal=1.)
        if s.ears == 'gold': J.add(lambda P: ell(sym(Q(P)), (.0820*s.fw, .058, .004), (.0045, .0085, .0060))*hs, '#e2a63a', 'head', rough=.25, metal=1.)
        if s.ears == 'drop': J.add(lambda P: np.minimum(sph(sym(Q(P)), (.0815*s.fw, .061, .004), .0036), chain(sym(Q(P)), [(.083*s.fw, .058, .004), (.084*s.fw, .036, .005)], [.0014, .0050]))*hs, '#f0e2c8', 'head', rough=.12, metal=1.)
        nw = s.neckwear
        if nw in ('chain', 'cross', 'lanyard', 'beads'):
            lo = {'chain': 1.27, 'cross': 1.35, 'lanyard': 1.12, 'beads': 1.385}[nw]; zf = lambda y: s.surf_z(Y(y))+.0055; col = s.__dict__.get('chaincol', '#d9a33c'); r = {'chain': .0030, 'cross': .0014, 'lanyard': .0042, 'beads': .0055}[nw]; wmax = {'chain': .062, 'cross': .045, 'lanyard': .062, 'beads': .062}[nw]
            pts = curve([(0, Y(1.475), -.062*s.g), (.050, Y(1.468), -.022), (wmax, Y(1.435), .040*s.g), (wmax*.62, Y((1.40+lo)/2), zf((1.40+lo)/2)), (0, Y(lo), zf(lo))], 22)
            def ch(P): q = sym(P); d, t = chain(q, pts, r, want_t=True); return d+(r*.45*np.cos(t*(150 if nw == 'chain' else 70)) if nw in ('chain', 'beads') else 0)
            if nw == 'beads': J.add(ch, lambda P, N: np.where((np.sin(P[:, 0]*420+P[:, 1]*260) > 0)[:, None], srgb('#efe8dc')[None], srgb('#3a2a22')[None]), 'chest', rough=.4)
            elif nw == 'lanyard': J.add(ch, '#c3262c', 'chest', rough=.6); J.add(lambda P: np.minimum(box(P, (0, Y(lo)-.022, zf(lo)), (.009, .018, .005), .003), sph(P, (0, Y(lo)-.046, zf(lo)), .010)), '#6c6f75', 'chest', rough=.3, metal=1.)
            else: J.add(ch, col, 'chest', rough=.25, metal=1.)
            if nw == 'cross': c = np.array([0, Y(lo)-.012, zf(lo)+.001]); J.add(lambda P: np.minimum(box(P, c, (.0022, .0120, .0018), .001), box(P, c+np.array([0, .004, 0]), (.0075, .0022, .0018), .001)), col, 'chest', rough=.25, metal=1.)
            J.lo = np.minimum(J.lo, np.array([-.14, Y(lo)-.07, -.13], F)); J.hi = np.maximum(J.hi, np.array([.14, 0, .24], F))
        if nw == 'headphones':
            c = np.array([0, Y(1.465), .010]); R_ = rot(24, 0, 0); J.add(lambda P: smax(torus(P, c, .088, .0085, R_, 1.0), P[:, 2]-.075, .004), '#4a2fb8', 'chest', rough=.25); J.add(lambda P: ell(sym(P), c+np.array([.066, -.026, .070]), (.017, .033, .033), rot(0, 30, 0)), '#5a37d6', 'chest', rough=.2); J.hi = np.maximum(J.hi, np.array([.15, 0, .2], F)); J.lo = np.minimum(J.lo, np.array([-.15, 9, -.15], F))
        if J.parts: s.L.append(J)

    # ------------------------------------------------------------- torso
    def rows(s, ease=0., hem=None, flare=0., waist=0.):
        Y, g, k = s.y, s.g, s.k; ease = ease*(.3+.7*k); B = s.belly
        r = [(.86, .165, .118, 0), (.93, .171, .124, 0), (1.02, .156+.02*B, .112+.035*B, .020*B), (1.12, .155+.028*B, .114+.050*B, .032*B), (1.22, .168+.012*B, .121+.028*B, .016*B), (1.32, .180, .124, .004), (1.40, .160, .104, -.004), (1.445, .100, .082, -.010), (1.485, .064, .064, -.012)] if not s.fem else \
            [(.86, .170, .122, -.004), (.93, .176, .128, -.006), (1.02, .140+.03*B, .104+.03*B, .010*B), (1.10, .124+.04*B, .096+.04*B, .018*B), (1.20, .138+.02*B, .108+.02*B, .010), (1.28, .150, .122+.018*s.bust, .014+.012*s.bust), (1.36, .146, .104, .004), (1.42, .110, .082, -.006), (1.455, .070, .066, -.010), (1.49, .054, .056, -.012)]
        o = []
        for y, a, b, z in r:
            w = waist*np.exp(-((y-1.06)/.07)**2); nk = 1 if y < 1.42 else .55; o.append([Y(y), a*g+ease*nk-w, b*g+ease*nk-w, z*k])
        if hem is not None:
            o = [q for q in o if q[0] > Y(hem)+.02]
            if hem < .86 and s.__dict__.get('mermaid'):
                a, b = o[0][1], o[0][2]
                for y, m, zz in ((.76, 1.0, 0), (.62, .90, 0), (.48, .80, 0), (.38, .82, -.01), (.26, 1.12, -.04), (.14, 1.55, -.09), (.04, 1.95, -.13), (hem, 2.02, -.14)): o.append([Y(y), a*m, b*m*(1+max(m-1, 0)*.45), zz])
            elif hem < .86:
                a, b = o[0][1], o[0][2]; H = [y for y in (.76, .62, .48, .34, .20, .08) if y > hem+.03]+[hem]
                for y in H: t = (.88-y)/.4; o.append([Y(y), a*(1+.06*t)+flare*t, b*(1+.10*t)+flare*t, 0])
            else: q = np.interp(Y(hem), [z[0] for z in sorted(o+[[Y(.86), .165*g+ease, .118*g+ease, 0]])], [z[1] for z in sorted(o+[[Y(.86), .165*g+ease, .118*g+ease, 0]])]); o.append([Y(hem), q, q*.74 if not s.fem else q*.76, 0])
        return sorted(o)
    def surf_z(s, y): r = s.rows(s.__dict__.get('topease', .016)); return float(np.interp(y, [q[0] for q in r], [q[2]+q[3] for q in r]))
    def torso(s, P, ease=.014, hem=.88, sleeve=1.0, sr=.020, cuff=0., flare=0., waist=0., fold=1., puff=0., scoop=None, sq=.35):
        k, g = s.k, s.g; d = loft(P, s.rows(ease, hem, flare, waist), sq, .008); q = sym(P); a = .0455*g**.8*(.86 if s.fem else 1)*(.35+.65*k); sr = sr*(.3+.7*k)
        if sleeve > 0:
            L1 = s.S+(s.E-s.S)*min(sleeve*2, 1); pts = [s.S*np.array([.38, 1, 1])+np.array([0, .034*k, -.004]), s.S+np.array([-.012*k, .004, 0]), s.S+(s.E-s.S)*min(sleeve*1.05, .5)]; rad = [a+.018, a+.010+sr*.55, a+sr*.85+puff]
            if sleeve > .55: pts += [s.E, s.E+(s.W-s.E)*.5, s.S*0+s.E+(s.W-s.E)*(min(1.0, (sleeve-.5)*2)+(.05 if sleeve >= 1 else 0))]; rad += [a*.86+sr*.8+puff, a*.78+sr*.75+puff, a*.62+sr*.55+cuff]
            else: pts += [L1]; rad += [a*.9+sr+puff]
            c = chain(q, pts, rad, .02)
            if sleeve <= .55: c = smax(c, ((q-L1.astype(F)) @ s.dir.astype(F)), .004)
            else: e = pts[-1]; c = smax(c, ((q-np.asarray(e, F)) @ s.dir.astype(F))-.004, .004)
            d = smin(d, c, .045)
        elif sleeve == 0: d = smin(d, chain(q, [s.S*np.array([.4, 1, 1]), s.S*np.array([.80, 1, 1])+np.array([0, .0, 0])], [a+.02, a+.006], .02), .03)
        if fold: # cloth breaks at elbows, waist and hem
            el = np.exp(-(np.linalg.norm(q-s.E.astype(F), axis=1)/(.09*k))**2)*(sleeve > .5); wa = np.exp(-((P[:, 1]-s.y(.98))/(.10*k))**2); f1 = np.sin((q @ s.dir.astype(F))*95/k+2.4*noise(P, 16)); f2 = np.sin((P[:, 1]*70+q[:, 0]*38+q[:, 2]*20)/k+3*noise(P, 9, 3)); d = d-fold*(.0032*el*f1+.0024*wa*f2+.0030*fbm(P, (13, 7, 13), 2))
        if scoop: d = smax(d, -scoop(P), .004)
        return d
    def band(s, P, y0, y1, ease, t=.0045, gap=0., flare=.35, tips=0., tipA=.55, tilt=.22):
        """Collar: a flared band around the neck. gap = front opening half-angle; tips drop the lower edge into points."""
        Y = s.y; c = np.array([0, 0, -.012*s.k], F); x, z = P[:, 0]-c[0], P[:, 2]-c[2]; y = P[:, 1]+tilt*z*0+tilt*np.maximum(z, -.05); r = np.sqrt(x*x+(z/1.02)**2); a = np.abs(np.arctan2(x, z)); R0 = (.060 if s.fem else .066*(.75+.25*s.girth))*(.45+.55*s.k)+ease; yb = Y(y0)-tips*np.exp(-((a-tipA)/.22)**2); h = y-Y(y0); R1 = R0+flare*np.maximum(Y(y1)-y, 0); d = np.maximum(np.abs(r-R1)-t, np.maximum(yb-y, y-Y(y1)))
        if gap: d = np.maximum(d, (gap*(1+1.2*np.clip((Y(y1)-y)/.05, 0, 1.5))-a)*r)
        return d*.8
    def fabric(s, col, kind='plain', **o):
        base = srgb(col); Y = s.y; c2 = srgb(o.get('c2', '#ffffff'))
        def c(P, N):
            n = fbm(P, 28, 2); q = np.repeat(base[None], len(P), 0)*(1+.07*n+.04*noise(P, (420, 420, 420)))[:, None]; a = np.arctan2(P[:, 0], P[:, 2]); x, y, z = P.T
            if kind == 'stripes': p = o.get('p', .030); w = o.get('w', .5); q = mix(q, c2[None], (ss(.06, -.06, np.abs(((y+.012*np.abs(x))/p) % 1-.5)-w/2)))
            elif kind == 'vstripes': q = mix(q, c2[None], .7*(np.sin(a*46) > .35)); q = mix(q, srgb(o.get('c3', '#6b4a3a'))[None], .7*(np.sin(a*46+2.2) > .75))
            elif kind == 'check': p = o.get('p', .016); sx = (np.sin((x+z)*2*np.pi/p) > .25); sy = np.sin(y*2*np.pi/p) > .25; q = mix(q, c2[None], .42*sx+.42*sy)
            elif kind == 'plaid': # fine pale lines over a two-tone ground
                p = o.get('p', .026); u, v = (np.where(np.abs(N[:, 0]) > .8, z, x)/p) % 1, (y/p) % 1; g = lambda w, c0, hw: ss(hw+.05, hw-.02, np.abs(w-c0)); q = q*(1-.20*(u < .5)-.20*(v < .5))[:, None]; q = mix(q, c2[None], np.clip(.60*g(u, .25, .05)+.60*g(v, .25, .05)+.26*g(u, .75, .03)+.26*g(v, .75, .03), 0, .85))
            elif kind == 'lace': u = np.sin(x*260+3*np.sin(y*120))*np.sin(y*240+3*np.sin(x*120))+.5*np.sin((x+z)*420)*np.sin((y-z)*420); q = q*(1+.22*np.clip(u, -1, 1))[:, None]
            elif kind == 'camo': u = fbm(P, (17, 24, 17), 3, 4); q = mix(q, c2[None], ss(.10, .14, u)); q = mix(q, srgb(o.get('c3', '#8b8f96'))[None], ss(-.24, -.28, fbm(P, (15, 22, 15), 3, 9)))
            elif kind == 'embroid':
                u = np.sin(a*17+1.6*np.sin(y*52))*np.sin(y*62+1.3*np.sin(a*13)); v_ = np.sin(a*40+2*np.sin(y*140))*np.sin(y*150); m = ss(.55, .72, np.abs(u))*(1-.7*ss(.86, .93, np.abs(u)))+.35*ss(.6, .8, np.abs(v_))*(np.abs(u) < .3); ed = (z > 0)*(np.abs(x) < .045)*ss(.2, .5, np.abs(v_)); q = mix(q, c2[None], np.clip(.75*m*o.get('amt', 1.)+.8*ed*o.get('edge', 1.), 0, 1))
            elif kind == 'heather': q = q*(1+.16*noise(P, (300, 60, 300)))[:, None]
            elif kind == 'denim':
                fade = np.exp(-((y-Y(.66))/.13)**2)*ss(.02, .10, z)+.6*np.exp(-((y-Y(.46))/.06)**2)*ss(.02, .07, z); q = q*(1+.10*np.sin((y*1.0+x*.6)*2600)*.3)[:, None]; q = mix(q, (base*2.0+.06)[None], np.clip(fade*o.get('fade', .5), 0, 1)); sm = np.exp(-((np.abs(np.abs(x)-s.hx-.066))/.0025)**2)*(np.abs(z) < .02); q = q*(1-.35*sm)[:, None]
            elif kind == 'mirror': cx, cy = (a*9) % 1-.5, (y/.030) % 1-.5; r_ = np.sqrt((cx*1.15)**2+cy**2); q = mix(q, c2[None], ss(.36, .30, r_)*ss(.0, .1, r_+.1)); q = mix(q, srgb('#f3f6fa')[None], .8*ss(.22, .10, np.sqrt((cx+.08)**2+(cy-.10)**2)))
            elif kind == 'graphic':
                q = mix(q, srgb('#8d8a5e')[None], .55*(z > 0)*ss(.02, .08, fbm(P, (26, 26, 26), 3, 2))*np.exp(-((x/.10)**4+((y-Y(1.20))/.12)**4))); q = mix(q, srgb('#5d7f8c')[None], .5*(z > 0)*ss(.10, .16, fbm(P, (30, 34, 30), 3, 11))*np.exp(-((x/.10)**4+((y-Y(1.18))/.11)**4)))
            if 'logo' in o: q = o['logo'](P, q)
            if o.get('placket'): # stitched line and buttons
                pc = srgb(o.get('btn', '#e9e4da')); w = o.get('pw', .016); lo, hi = o.get('prange', (.95, 1.44)); m = (z > 0)*(y > Y(lo))*(y < Y(hi)); q = q*(1-.30*m*np.exp(-((np.abs(x)-w)/.0014)**2))[:, None]; dy = ((y-Y(lo))/(o.get('bp', .085)*s.t)) % 1-.5; q = mix(q, pc[None], m*(np.sqrt(x**2+(dy*o.get('bp', .085)*s.t)**2) < .0062))
            return np.clip(q, 0, 1.2)
        return c
    def arms_skin(s, L):
        k, g = s.k, s.g; a = .0400*g**.75*(.80 if s.fem else 1)*(.35+.65*k); mus = (.004 if not s.fem else 0)*g
        def f(P):
            q = sym(P); S, E, W, d_, n_ = s.S, s.E, s.W, s.dir, s.nrm; d = chain(q, [S*np.array([.7, 1, 1]), S, S+(E-S)*.4, E, E+(W-E)*.3, W], [a*1.05, a*1.08, a+mus, a*.76, a*.80+mus*.5, a*.56], .012); h = s.hand(q); t = (q-S.astype(F)) @ d_.astype(F); L_ = np.linalg.norm(E-S)+np.linalg.norm(W-E); d = smax(d, s.skin_from*L_-t, .004) if s.skin_from > 0 else d; return smin(d, h, .012)
        sc = s.skinc()
        def c(P, N): o = sc(P, N); q = sym(P); t = (q-s.W.astype(F)) @ s.dir.astype(F); kn = np.exp(-((t-.085*k)/.010)**2)+np.exp(-((t-.155*k)/.010)**2); o = o*(1+.10*kn[:, None]*np.array([.6, -.7, -.7], F)); return o
        L.add(f, c, s.bArm, rough=.6)
    def hand(s, q):
        k = s.k*(1.06 if not s.fem else .96); W, d, n = s.W, s.dir, s.nrm; z = np.array([0, 0, 1.]); p = lambda a, b, c=0.: W+(d*a+z*b+n*c)*k; R_ = np.stack([n, d, z], 1).astype(F)
        o = box(q, p(.050, .000, .004), (.0125*k, .046*k, .036*k), .012*k, R_); o = smin(o, ell(q, p(.022, .024, .006), (.014*k, .030*k, .018*k), R_), .012*k)
        for zz, l, a in ((.0275, .066, .10), (.0095, .075, .03), (-.0085, .070, -.03), (-.0260, .056, -.11)):
            o = smin(o, chain(q, [p(.084, zz, .003), p(.084+l*.45, zz*(1+a), .008), p(.084+l*.80, zz*(1.04+a), .021), p(.084+l, zz*(1.04+a), .034)], np.array([.0096, .0090, .0083, .0070])*k), .006*k)
        return smin(o, chain(q, [p(.020, .030, .006), p(.052, .054, .014), p(.082, .062, .024)], np.array([.0130, .0105, .0085])*k, .004), .010*k)

    # ------------------------------------------------------------- lower body
    def legs(s, P, ease=.012, cuff=.0, end=.085, rise=1.0, taper=0.):
        ease = ease*(.3+.7*s.k); g, k, Y, q = s.g, s.k, s.y, sym(P); hx = s.hx; f = .9 if s.fem else 1; bk = (.45+.55*k); th, kn, an = .083*g*f+ease, (.057*g**.8*f)*bk+ease*1.0-taper*.3, (.040*g**.6*f)*bk+ease*1.2-taper+cuff
        d = chain(q, [(hx*.92, Y(.86), -.006), (hx, Y(.66), .002), (hx, Y(.46), .002), (hx, Y(.30), -.010), (hx, Y(end), -.006)], [th, th*.88, kn, kn*.98 if ease < .018 else kn, an], .03); pe = min(ease, s.__dict__.get('pelvis', ease)); p = loft(P, [r for r in [[Y(.80), .125*g+ease, .098*g+ease, -.004], [Y(.88), .163*g*(1.03 if s.fem else 1)+ease, .118*g+ease, -.004], [Y(.96), .165*g+pe, .118*g+pe+.015*s.belly, .004*s.belly], [Y(rise), .150*g+pe+.018*s.belly, .108*g+pe+.028*s.belly, .014*s.belly]]], .3, .006); d = smin(d, p, .04); d = smax(d, Y(end)-P[:, 1], .003)
        if s.__dict__.get('cutoff'): d = smax(d, P[:, 1]-Y(s.cutoff), .01)
        kf = np.exp(-((P[:, 1]-Y(.47))/(.07*k))**2)+np.exp(-((P[:, 1]-Y(.13))/(.05*k))**2)*1.3+.5*np.exp(-((P[:, 1]-Y(.80))/(.06*k))**2); return d-.0030*kf*np.sin((P[:, 1]*95+q[:, 2]*45+q[:, 0]*30)/k+2.6*noise(P, 14))-.0022*fbm(P, (15, 6, 15), 2)
    def make_shoes(s, L):
        S, k = s.shoes or {}, s.k*(.94 if s.fem else 1.0); st = S.get('kind', 'sneaker'); col = srgb(S.get('col', '#f0eeea')); sole = srgb(S.get('sole', '#f2f1ee')); acc = srgb(S.get('acc', S.get('col', '#f0eeea'))); lace = srgb(S.get('lace', '#f4f2ee')); hx, Y = s.hx, s.y
        T = lambda P: (np.stack([np.abs(P[:, 0])-hx, P[:, 1], P[:, 2]], 1)/k).astype(F)
        bf = lambda P: {('foot' if 1 else 0)+n: m*(1-ss(.10*k, .15*k, P[:, 2])) for n, m in (('L', (P[:, 0] > 0).astype(F)), ('R', (P[:, 0] <= 0).astype(F)))} | {'toe'+n: m*ss(.10*k, .15*k, P[:, 2]) for n, m in (('L', (P[:, 0] > 0).astype(F)), ('R', (P[:, 0] <= 0).astype(F)))}
        outline = lambda q, w: (np.sqrt((np.abs(q[:, 0]-.004*np.sin(q[:, 2]*14))/(.043+w+.006*np.sin((q[:, 2]+.02)*11)))**3+(np.abs(q[:, 2]-.062)/(.137+w))**3+1e-9)**(2/3)-1)*.040
        if st in ('sneaker', 'high', 'dress'):
            hi = st == 'high'; dr = st == 'dress'; sh = .022 if not dr else .012
            L.add(lambda P: (smax(outline(T(P), 0 if not dr else -.004), np.maximum(T(P)[:, 1]-sh-.006*(T(P)[:, 2] < -.0)*(dr), .001-T(P)[:, 1]), .003))*k, sole if not dr else '#0a0909', bf, rough=.7)
            def up(P):
                q = T(P); a = ell(q, (0, .022, .128), (.042, .044, .068)); d = smin(a, ell(q, (0, .040, .035), (.041, .052, .085)), .035); d = smin(d, ell(q, (0, .055, -.030), (.037, .062, .045)), .02); d = smin(d, chain(q, [(0, .05, -.012), (0, .135 if hi else .098, -.012)], [.043, .041]), .02); d = smax(d, .012-q[:, 1], .002); d = smax(d, q[:, 1]-(.150 if hi else .092-.10*np.clip(q[:, 2], 0, .1)), .004)
                if not dr: tz = q[:, 2]; d = d-.0025*(np.abs(q[:, 0]) < .017)*(tz > .02)*(tz < .115)*(np.sin(tz*330) > 0)
                return d*k
            def uc(P, N):
                q = T(P); o = np.repeat(col[None], len(P), 0)*(1+.05*noise(P, 200))[:, None]
                if dr: return o
                o = mix(o, acc[None], ss(.004, -.004, np.abs(q[:, 1]-.045-.25*(q[:, 2]-.03))-.009)*(np.abs(q[:, 0]) > .026)*(q[:, 2] < .10)*(q[:, 2] > -.045)); o = mix(o, acc[None], .9*(q[:, 2] > .165)*(S.get('toe', 0))); m = (np.abs(q[:, 0]) < .017)*(q[:, 2] > .02)*(q[:, 2] < .115)*(q[:, 1] > .035); return mix(o, lace[None], m*(np.sin(q[:, 2]*330) > -.2))
            L.add(up, uc, bf, rough=.6 if not dr else .16)
        else: # bare foot in sandal / heel
            y0 = lambda q: (.018 if st == 'sandal' else .018+.052*ss(.10, -.03, q[:, 2])); sc = s.skinc()
            def foot(P): q = T(P); q2 = np.stack([q[:, 0], q[:, 1]-y0(q)+.004, q[:, 2]], 1).astype(F); d = smin(ell(q2, (0, .016, .120), (.036, .017, .055)), ell(q2, (0, .030, .045), (.030, .034, .070)), .03); d = smin(d, ell(q2, (0, .028, -.022), (.026, .032, .030)), .02); d = smin(d, chain(q, [(0, .05+(.03 if st != 'sandal' else 0), -.01), (0, .112 if s.__dict__.get('hd') else .16, -.008)], [.030, .034 if not s.__dict__.get('hd') else .028]), .025); t = np.minimum.reduce([ell(q2, (x, .010, z), (r, .009, .016)) for x, z, r in ((.020, .172, .011), (.005, .176, .008), (-.008, .172, .0075), (-.019, .164, .007), (-.028, .153, .007))]); return smin(d, t, .008)*k
            L.add(foot, sc, bf, rough=.6)
            def base(P):
                q = T(P); yy = y0(q); d = np.maximum(outline(q, -.006), np.abs(q[:, 1]-yy+.010)-(.009 if st == 'sandal' else .004)); d = np.minimum(d, chain(q, [(.0, .030, .150), (.030, .044, .085), (.034, .020, .045)], .0045)); d = np.minimum(d, chain(q, [(.0, .030, .150), (-.030, .044, .085), (-.032, .020, .045)], .0045))
                if st == 'heel': d = np.minimum(d, cap(q, (0, .056, -.040), (0, .003, -.046), .010, .005))
                return d*k
            L.add(base, col, bf, rough=.4)

    def make(s):
        s.make_head(); s.make_hair(); s.make_headgear(); Y, k = s.y, s.k; W = s.sw+.60*k
        T = lambda n, tris, v=.0055, lo=.80: Layer(n, v*(.4+.6*k), tris, (-.62*k, Y(lo), -.27*s.g), (.62*k, Y(1.56), .30*s.g))
        t = dict(s.top or {}); long = [o.get('hem', .88) for o in (s.top, s.jacket) if o]
        if t and s.jacket and s.jacket.get('sleeve', 1.) >= 1 and t.get('sleeve', 1.) >= 1: t['sleeve'] = -1
        s.pelvis = max(o.get('ease', .014) for o in (s.top, s.jacket) if o)*(.3+.7*k)-.008
        if min(long) < .80: s.cutoff = max(min(long)+.10, .82)
        slv = max([o.get('sleeve', 1.) for o in (t, s.jacket) if o] or [0]); s.skin_from = .86 if slv >= 1 else slv*.62 if slv > .4 else 0; H = Layer('hands', .0040*(.4+.6*k), 2000, (-.70*k, Y(.62), -.13*k), (.70*k, Y(1.50), .15*k)); s.arms_skin(H); s.L.append(H); s.topease = t.get('ease', .014)
        bt = lambda P: s.bTorso(P)
        def garment(o, layer):
            hem = o.get('hem', .88); lng = hem < .80; slit = o.get('slit', 0); L = T(layer, o.get('tris', 2600 if not lng else 3400), .0055 if not lng else .0062, max(hem-.06, 0) if lng else hem-.06); ease = o.get('ease', .014); op = o.get('open'); kw = {q: o[q] for q in ('sleeve', 'sr', 'cuff', 'flare', 'waist', 'fold', 'puff', 'sq') if q in o}
            neckcut = o.get('neck'); ncut = {'crew': lambda P: ell(P, (0, Y(1.505), .030*k), (.070*k, .055*k, .070*k)), 'v': lambda P: np.maximum(np.maximum(np.abs(P[:, 0])*1.0-(P[:, 1]-Y(o.get('vy', 1.30)))*.42, -P[:, 2]), -ell(P, (0, Y(1.45), .0), (9, 9, 9))*0-1), 'scoop': lambda P: ell(P, (0, Y(1.47), .060*k), (.092*k, .085*k, .10*k)), 'strap': lambda P: np.minimum(ell(P, (0, Y(1.47), .06*k), (.100*k, .150*k, .15*k)), ell(P, (0, Y(1.46), -.08*k), (.100*k, .17*k, .12*k))), 'openback': lambda P: np.minimum(ell(P, (0, Y(1.505), .030*k), (.080*k, .062*k, .075*k)), ell(P, (0, Y(1.27), -.13*k), (.080*k, .20*k, .10*k)))}.get(neckcut)
            def f(P):
                d = s.torso(P, ease, hem, scoop=ncut, **kw)
                if op: # front opening half-width by height
                    y = (P[:, 1]-Y(.93))/s.t+.93; w = interp(y, *op)*k; ln = o.get('lapel', 0); x = np.abs(P[:, 0])
                    if ln: lw = interp(y, [1.10, 1.13, 1.33, 1.345, 1.36, 1.44, 1.49], [0, .020, .062, .064, .050, .052, .040])*k; d = d-.0045*ss(.003, -.002, x-w-lw)*(P[:, 2] > 0)*(y > 1.10)*(1-.85*np.exp(-((y-1.352-.35*(x-w))/.0045)**2)*(x > w+lw*.45))
                    d = smax(d, np.where(P[:, 2] > -.0, w-x, -1.), .003)
                if slit: d = smax(d, np.where(P[:, 1] < Y(slit), .010+(Y(slit)-P[:, 1])*.10-np.abs(P[:, 2]), -1.), .004)
                if 'bump' in o: d = d+o['bump'](P)
                return d
            col = o['c'] if callable(o['c']) else s.fabric(o['c'], o.get('pat', 'plain'), **o.get('po', {})); L.add(f, col, (lambda P: s.bTorso(P, .20*k)) if lng else bt, rough=o.get('rough', .85)); cl = o.get('collar'); cc = o.get('collarcol', o['c'] if isinstance(o['c'], str) else '#ffffff')
            if cl == 'shirt': L.add(lambda P: s.band(P, 1.462, 1.497, ease*.4+.006, .0042, gap=o.get('gap', .16), flare=.55, tips=.042*k, tipA=o.get('tipA', .62)), cc, 'neck' if 0 else s.bNeckC, rough=.8)
            elif cl == 'polo': L.add(lambda P: s.band(P, 1.455, 1.490, ease*.4+.008, .0045, gap=.24, flare=.7, tips=.030*k, tipA=.62), cc, s.bNeckC, rough=.85)
            elif cl == 'stand': L.add(lambda P: s.band(P, 1.440, 1.488, ease*.4+.006, .0045, gap=.05, flare=.16), cc, s.bNeckC, rough=.8)
            elif cl == 'crew': L.add(lambda P: s.band(P, 1.436, 1.458, ease*.4+.010, .0050, flare=.5), cc, s.bNeckC, rough=.9)
            elif cl == 'turtle': L.add(lambda P: s.band(P, 1.440, 1.512, ease*.4+.007, .0070, flare=.12)-.0012*np.sin(np.arctan2(P[:, 0], P[:, 2])*60), cc, s.bNeckC, rough=.95)
            elif cl == 'hood':
                R_ = rot(-16, 0, 0)
                def hd(P): q = P-np.array([0, Y(1.462), -.022*k], F); d = torus(q, (0, 0, 0), .098*k, .026*k, R_, .95); d = smin(d, ell(q, (0, -.035*k, -.090*k), (.088*k, .058*k, .040*k)), .03*k); d = smax(d, q[:, 2]-.088*k, .02); return d+.0025*fbm(P, 22, 2)
                L.add(hd, cc if callable(o['c']) is False else o['collarcol'], bt, rough=.95)
                if o.get('strings'): L.add(lambda P: chain(sym(P), curve([(.034*k, Y(1.432), .082*k), (.040*k, Y(1.37), s.surf_z(Y(1.37))+ease*.5+.006), (.042*k, Y(1.25), s.surf_z(Y(1.25))+ease*.5+.007)], 10), .0036), o['strings'], bt, rough=.8)
            for e in o.get('add', []): L.add(e[0], e[1], e[2] if len(e) > 2 else bt, rough=e[3] if len(e) > 3 else .7, metal=e[4] if len(e) > 4 else 0)
            s.L.append(L)
        s.bNeckC = lambda P: {'neck': .55*np.ones(len(P), F), 'chest': .45*np.ones(len(P), F)}
        if t.get('neck') in ('scoop', 'strap', 'v', 'crew', 'openback'): sk = s.skinc(); BL = T('bodyskin', 900, .0060, 1.06); BL.add(lambda P: smax(smin(loft(P, s.rows(-.002, .60), .25), chain(sym(P), [s.S*np.array([.35, 1, 1])+np.array([0, .025*k, 0]), s.S], [.040*s.g, .036*s.g*(.8 if s.fem else 1)], .01), .03), Y(1.10)-P[:, 1], .005), lambda P, N: sk(P, N), bt, rough=.6); s.L.append(BL)
        if t: garment(t, 'top')
        if s.jacket: garment(s.jacket, 'jacket')
        for i, e in enumerate(s.extra or []): garment(e, f'extra{i}')
        b = s.bottom or {}
        if b.get('kind', 'pants') == 'pants' and b:
            L = Layer('legs', .0058*(.4+.6*k), 1700, (-.27*s.g, Y(b.get('end', .085))-.02, -.19*s.g), (.27*s.g, Y(1.06), .22*s.g)); kw = {q: b[q] for q in ('ease', 'cuff', 'end', 'taper', 'rise') if q in b}; col = b['c'] if callable(b['c']) else s.fabric(b['c'], b.get('pat', 'plain'), **b.get('po', {})); L.add(lambda P: s.legs(P, **kw), col, s.bLeg, rough=.9)
            if b.get('belt'): r = [q for q in s.rows(.016, .90)]; L.add(lambda P: np.maximum(np.abs(loft(P, s.rows(.018, .88), .35)) - .004, np.abs(P[:, 1]-Y(.965))-.017), b['belt'], 'hips', rough=.4)
            s.L.append(L)
        if b.get('kind') == 'bare' or b.get('end', 0) > .12 or (s.shoes or {}).get('kind') in ('sandal', 'heel'):
            L = Layer('shins', .0050*(.4+.6*k), 1500, (-.2*s.g, Y(.05), -.12*s.g), (.2*s.g, Y(.74), .14*s.g)); sc = s.skinc(); g = s.g*(.84 if s.fem else .95); L.add(lambda P: smax(chain(sym(P), [(s.hx, Y(.72), 0), (s.hx, Y(.52), .004), (s.hx, Y(.46), .006), (s.hx, Y(.33), -.012), (s.hx, Y(.09), -.008)], [.066*g, .052*g, .050*g, .050*g, .031*g], .02), P[:, 1]-Y(.70), .01), lambda P, N: sc(P, N), s.bLeg, rough=.6); s.L.append(L)
        if b.get('socks'): L = Layer('socks', .0045, 500, (-.2, Y(.05), -.1), (.2, Y(.24), .1)); L.add(lambda P: smax(cap(sym(P), (s.hx, Y(.05), -.006), (s.hx, Y(.20), -.006), .047), P[:, 1]-Y(.20), .003), b['socks'], s.bLeg, rough=.95); s.L.append(L)
        Fq = Layer('feet', .0044*(.4+.6*k), 1500, (-.24*s.g-.02, -.004, -.12), (.24*s.g+.02, .21*k, .25*k)); s.make_shoes(Fq); s.L.append(Fq)
        if s.wrist: # watch or bracelet on the left wrist
            wr = s.W-s.dir*.028*k; Rw = np.stack([np.cross(s.dir, [0, 0, 1]), s.dir, np.array([0, 0, 1.])], 1).astype(F); wc, rr = s.wrist[1], s.g**.6*.0315*k+s.wrist[2]; Lw = Layer('wrist', .0026, 700, wr-.06, wr+.06); Lw.add(lambda P: torus(P, wr, rr, .0050, Rw), wc, 'foreL', rough=.25, metal=1.)
            if s.wrist[0] == 'watch': fc = wr-s.nrm*rr; Lw.add(lambda P: smax(np.linalg.norm((P-fc.astype(F))-np.outer((P-fc.astype(F)) @ s.nrm.astype(F), s.nrm.astype(F)), axis=1).astype(F)-.017*k, np.abs((P-fc.astype(F)) @ s.nrm.astype(F))-.006, .002), lambda P, N: np.where((((P-fc.astype(F)) @ s.nrm.astype(F)) < -.004)[:, None]*(np.linalg.norm(P-fc.astype(F), axis=1) < .0145*k)[:, None], srgb('#f4f1e8')[None], srgb(wc)[None]), 'foreL', rough=.2, metal=.8)
            s.L.append(Lw)
    def save(s, path, size=1024): build(s.L, s.bones, path, size, {'height': round(s.H, 3), 'hipY': round(s.hipY, 4), 'armBind': 42})
