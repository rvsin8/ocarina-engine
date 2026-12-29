"""A finer finish for the people of Karwal, on top of human.py. The original cast is still made by cast.py and never changes.

What differs, and why:
- Texture goes where people look. A face had about 100 texels across while hems nobody sees had 200.
- Skin and trousers that clothing hides for good are left out, so they cannot push through when a knee bends.
- Cloth hangs, gathers and creases, and every crease is shaded in the texture as well as in the surface.
- Eyes end at the lids. A scarf has no ears coming through it. Trousers stay inside the kurta.
"""
import time
import numpy as np, xatlas
import mesher
from sdf import *
from mesher import Layer, extract, grad, raster, dilate, enc, webp, write_glb
from human import Person, sym, interp

# How much of the sheet each part gets for its size, next to a shirt at 1.
DENSE = dict(head=2.35, eyes=2.3, lids=1.8, hair=1.35, gear=1.05, jewel=1.6, hands=1.25, feet=.85, legs=.9, shins=.8, bodyskin=1.1, wrist=1.2)
VOXEL = dict(top=.0043, jacket=.0043, legs=.0050, gear=.0031, hair=.0029, hands=.0034)
TRIS = dict(head=5600, eyes=560, lids=900, hair=4600, top=3600, jacket=3400, legs=2100, hands=2400, gear=4000)
HEADWARD = ('head', 'eyes', 'lids', 'hair', 'gear', 'jewel')

class Fine(Person):
    def __init__(s, **o):
        o = dict(o); s.wound = o.pop('wound', False); s.braid = o.pop('braid', None)
        # Black hair with no light in it has no shape. Lift it to a very dark brown.
        for c in ('hair', 'beardcol'):
            if isinstance(o.get(c), str) and srgb(o[c]).mean() < .02: o[c] = tuple(srgb(o[c])*2.1+np.array([.0052, .0032, .0022], F))
        super().__init__(**dict(o, hd=1))

    # ------------------------------------------------------------- face
    def face(s, Q, detail=True):
        d = super().face(Q, detail); q = sym(Q); W = s.fw; ec = (.0315*W, .0935, .0735); er = .0168*s.eye
        # Bone and flesh that catch the light: brow ridge, cheekbone, the fold beside the mouth, a groove under the nose.
        d = smin(d, cap(q, (.012, .1085, .0830), (.046*W, .1100, .0660), .0046 if s.fem else .0070, .0040), .013)
        d = smin(d, ell(q, (.0475*W, .0745, .0560), (.0170, .0100, .0190), rot(0, 28, -14)), .018)
        d = d+.0011*(.35+.65*s.age+.25*s.smile)*np.exp(-((q[:, 0]-.0165-(.0630-q[:, 1])*.50)/.0030)**2)*ss(.034, .044, q[:, 1])*ss(.068, .060, q[:, 1])*(q[:, 2] > .05)
        d = d+.0009*np.exp(-(q[:, 0]/.0026)**2)*ss(.044, .047, q[:, 1])*ss(.057, .053, q[:, 1])*(q[:, 2] > .07)
        # The corners of the eye close: without this the ball shows past the end of the lids.
        d = smin(d, sph(q, (ec[0]+er*.99, ec[1]+.0012, ec[2]+.0030), .0040), .0055); d = smin(d, sph(q, (ec[0]-er*1.02, ec[1]-.0010, ec[2]+.0085), .0030), .0045)
        # Wings of the nose, and a real ear.
        d = smin(d, ell(q, (.0128*s.nw, .0622-s.nl, .0958), (.0062, .0060, .0085), rot(0, 18, 0)), .0035)
        if s.headgear in ('scarf', 'hood'):  # nothing under a scarf comes through it
            d = smax(d, q[:, 0]-.0715*W, .005)
        else:
            R = rot(0, 24, 8); c = (.0838*W, .0905, .0010); r_ = np.sqrt(((q[:, 1]-c[1])/.026)**2+((q[:, 2]-c[2])/.0155)**2); rim_ = .0016*np.exp(-((r_-.92)/.16)**2)-.0020*np.exp(-((r_-.48)/.20)**2)*(q[:, 1] > .080)
            d = d-rim_*np.exp(-((q[:, 0]-c[0])/.012)**2); del R
        return d

    def skinc(s, tone=None):
        """Shaved scalps and beards fade in hair by hair; the plain finish stops at a line."""
        style, beard = s.hairstyle, s.beard; soft = beard if beard in ('short', 'full', 'stubble', 'goatee', 'moustache') else None; bald = style == 'shaved'
        if not soft and not bald: return super().skinc(tone)
        def plain(f):
            s.hairstyle, s.beard = ('none' if bald else style), (None if soft else beard)
            try: return f()
            finally: s.hairstyle, s.beard = style, beard
        bare = plain(lambda: super(Fine, s).skinc(tone)); hc, bc = srgb(s.hair), srgb(s.beardcol or s.hair)
        def c(P, N):
            Q = s.Q(P); o = plain(lambda: bare(P, N)); whisk = .5+.5*noise(Q, (520, 240, 520), 4)
            if bald: o = mix(o, hc[None], .20*ss(-.004, .030, Q[:, 1]-s.hairline(Q))*(Q[:, 1] > .02)*(.5+whisk))
            if soft: z = s.beardzone(Q); o = mix(o, bc[None], np.clip((.45 if soft == 'stubble' else .95)*ss(.005, -.009, z-.0045*(whisk-.5)*2)*ss(-.034, -.006, Q[:, 1]), 0, 1))
            return o
        return c

    def whiskers(s):
        """A beard that thins to nothing at its edge and lies in locks. For the short and full ones."""
        Q, hs = s.Q, s.hs; T = {'short': .0052, 'goatee': .0056, 'moustache': .0058, 'full': .0118}[s.beard]; col = srgb(s.beardcol or s.hair)
        def lie(q): w = q+np.stack([.0020*noise(q, (50, 26, 50), 3), 0*q[:, 0], .0020*noise(q, (50, 26, 50), 5)], 1).astype(F); return .60*ridge(w, (120, 15, 120))+.40*ridge(w, (270, 26, 270), 7)
        def f(P):
            q = Q(P); z = s.beardzone(q); lip = ss(.041, .046, q[:, 1])*ss(.040, .030, np.abs(q[:, 0]))*(q[:, 2] > .05); thick = np.maximum(ss(.0015, -.017, z), lip*.95*ss(.0008, -.0042, z)); low = ss(.075, .008, q[:, 1]); d = s.face(q, False)-(T*thick*(.42+.58*low)-.0013+.0015*thick*lie(q))
            if s.beard == 'full': d = smin(d, smax(ell(q, (0, .001-s.chin, .060), (.037*s.jaw, .029, .031))-.0022*lie(q), z*.75, .004), .012)
            return smax(d, z-.0005, .002)*hs
        def c(P, N): q = Q(P); g = lie(q); o = np.repeat(col[None], len(P), 0)*(1+.55*g)[:, None]+.010*np.clip(g, 0, 1)[:, None]; return mix(o, np.array([[.40, .37, .34]], F), np.clip((s.age-.15)*.9, 0, .6)*np.clip(noise(q, (300, 30, 300), 11)+.15, 0, 1))
        return f, c

    # ------------------------------------------------------------- cloth
    def drape(s, P, hem=.88, sleeve=1., amount=1.):
        """How far the cloth stands off here, in metres: pleats below the waist, pulls from the armpit, gathers at elbow and wrist."""
        k, Y = s.k, s.y; q = sym(P); x, y, z = P.T; a = np.arctan2(x, z); n1 = noise(P, (6, 2.2, 6), 3); n2 = noise(P, (9, 4, 9), 11); h = np.zeros(len(P), F); crisp = lambda w: np.sign(w)*np.abs(w)**.72
        t = (q-s.S.astype(F)) @ s.dir.astype(F); L1, L2 = np.linalg.norm(s.E-s.S), np.linalg.norm(s.W-s.E); arm = ss(-.01*k, .05*k, t)*(sleeve > 0)*ss(.085*k, .065*k, chain(q, [s.S, s.E, s.W], .0)); body = 1-arm
        if hem < .80:
            fall = ss(Y(1.04), Y(max(hem, .3)), y); side = .55+.45*np.abs(np.sin(a)); h = h+body*fall*side*(.0085*crisp(np.sin(a*6+2.6*n1+.6))+.0050*crisp(np.sin(a*11+3.0*n2+2.)))
        w = np.exp(-((y-Y(1.045))/(.075*k))**2); h = h+body*w*ss(.015, .085, np.abs(x)/s.g)*.0050*crisp(np.sin((y*64+np.abs(x)*30*np.sign(z+.01))/k+2.8*n2))
        if hem >= .80: r = np.exp(-((y-Y(hem+.05))/(.050*k))**2); h = h+body*r*.0030*crisp(np.sin((y*84+x*24+z*18)/k+3.2*n1))
        A_ = np.array([s.S[0]-.030*k, s.S[1]-.085*k, .02], F); u = q-A_; rd = np.linalg.norm(u, axis=1); an = np.arctan2(u[:, 1], -u[:, 0]); h = h+body*.0026*np.exp(-((rd-.105*k)/(.045*k))**2)*ss(.055*k, .100*k, rd)*crisp(np.sin(an*3.4+2.0*n2+1.1))*(y < Y(1.40))
        if sleeve > .5:
            e = np.exp(-((t-L1)/(.062*k))**2); m = np.exp(-((t-L1-L2*.86)/(.050*k))**2)*(sleeve > .9); r = np.arctan2((q-s.S.astype(F)) @ s.nrm.astype(F), z); h = h+arm*(.0060*e*crisp(np.sin((t*100+4*np.cos(r))/k+3*noise(P, 15, 5)))+.0046*m*crisp(np.sin(t*150/k+2.4*n2))+.0022*np.sin((t*46)/k+r*1.4+3*n1))
        elif sleeve > .2: h = h+arm*.0026*np.sin((t*80)/k+3*n1)
        return amount*(.45+.55*k)*(h+.0011*fbm(P, (34, 22, 34), 2, 5))

    def torso(s, P, ease=.014, hem=.88, sleeve=1.0, fold=1., **k):
        s.hang = lambda p: s.drape(p, hem, sleeve, .55+.45*fold)
        d = super().torso(P, ease=ease, hem=hem, sleeve=sleeve, fold=0, **k); return d-s.drape(P, hem, sleeve, .55+.45*fold) if fold > .35 else d-.5*s.drape(P, hem, sleeve, fold)

    def legs(s, P, **k):
        d = super().legs(P, **k); q = sym(P); y, Y, kk = P[:, 1], s.y, s.k; a = np.arctan2(q[:, 0]-s.hx, P[:, 2]); loose = min(1., .35+k.get('ease', .012)*22); n = noise(P, (8, 3, 8), 21)
        knee = np.exp(-((y-Y(.45))/(.060*kk))**2); hem = np.exp(-((y-Y(.12))/(.055*kk))**2)*(k.get('end', .085) < .2); long_ = ss(Y(.80), Y(.55), y)*ss(Y(.10), Y(.22), y)
        return d-(.45+.55*kk)*loose*(.0034*knee*np.sin((y*110+q[:, 0]*30)/kk+3*n)+.0040*hem*np.sin((y*150+P[:, 2]*30)/kk+3*n)+.0030*long_*np.sin(a*4+2.4*n+y*5))

    def fabric(s, col, kind='plain', **o):
        base = super().fabric(col, kind, **o); hang = s.__dict__.get('hang')
        def c(P, N):
            q = base(P, N); f = s.hang_for(P); q = q*np.clip(1+f*40, .62, 1.10)[:, None]
            # Seams, and a little of the lane on whatever hangs near the ground.
            t = (sym(P)-s.S.astype(F)) @ s.dir.astype(F); round_ = chain(sym(P), [s.S, s.E], .0) < .088*s.k*s.g**.6; q = q*(1-.20*np.exp(-((t-.012*s.k)/.0022)**2)*round_)[:, None]; dust = .22*ss(.34*s.k, .02, P[:, 1])*(.6+.6*noise(P, 26, 8)); return mix(q, np.array([[.36, .27, .18]], F), np.clip(dust, 0, .3))
        return c
    def hang_for(s, P): return s.drape(P, s.hem_, s.sleeve_, 1.)*(P[:, 1] > s.y(max(s.hem_-.02, 0)))

    def band(s, P, y0, y1, ease, *a, **k): return super().band(P, y0, y1+.010, ease+.003, *a, **k)

    # ------------------------------------------------------------- hair
    def make_hair(s):
        super().make_hair(); hs, Q, hp = s.hs, s.Q, s.hp
        if s.hairstyle == 'tied' and s.L[-1].name == 'hair':  # drawn back from a parting, in locks
            h = s.L[-1].parts[0]; f0, c0 = h.sdf, h.color
            def lock(q): u = np.abs(q[:, 0])*70+(q[:, 1]-.12)*42-np.maximum(q[:, 2], 0)*10+1.6*noise(q, (18, 18, 9)); return np.sin(u*2.1)*.6+np.sin(u*4.7+1)*.4
            def part(q): return np.exp(-(q[:, 0]/.0032)**2)*ss(-.05, .0, q[:, 2])*(q[:, 1] > .12)
            h.sdf = lambda P: f0(P)+(.0052*part(Q(P))-.0011*lock(Q(P)))*hs
            h.color = lambda P, N: mix(c0(P, N)*(1+.30*lock(Q(P)))[:, None], srgb(s.skin)[None]*.7, .8*np.exp(-(Q(P)[:, 0]/.0014)**2)*part(Q(P)))
        if s.beard in ('short', 'full', 'goatee', 'moustache') and s.L[-1].name == 'hair': b = s.L[-1].parts[-1]; b.sdf, b.color = s.whiskers()
        if not s.braid: return
        tint, tie = srgb(s.hair), srgb(s.braid); L = Layer('braid', .0032*hs, 1700, hp+np.array([-.06, -.40, -.20])*hs, hp+np.array([.06, .14, -.03])*hs); s.L.append(L)
        path = curve([(0, .088, -.108), (.002, .040, -.128), (.004, -.04, -.128), (.004, -.13, -.122), (.002, -.215, -.118), (0, -.29, -.112)], 18); rad = np.r_[np.linspace(.023, .0185, 9), np.linspace(.0178, .0105, 9)]
        def plait(P):
            q = Q(P); d, t = chain(q, path, rad, .004, want_t=True); turn = t*2*np.pi*6.5; return (d-.0046*(np.abs(np.sin(turn+np.sign(q[:, 0])*q[:, 0]*70))-.5)*ss(0, .06, t)+.0010*ridge(q, (170, 40, 170)))*hs
        def col(P, N): q = Q(P); d, t = chain(q, path, rad, .004, want_t=True); o = np.repeat(tint[None], len(P), 0)*(1+.5*fbm(q, (160, 40, 160), 2))[:, None]+.006; return mix(o, tie[None], ss(.74, .77, t)*(.75+.25*(np.sin(t*260) > 0)))
        L.add(plait, col, lambda P: (lambda q: {'head': 1-q, 'hairB': q})(.92*ss(.09, .02, (P[:, 1]-hp[1])/hs)), rough=.86)

    def make(s):
        g = s.jacket if s.jacket and s.jacket.get('hem', .88) < (s.top or {}).get('hem', .88) else s.top; s.hem_, s.sleeve_ = (g or {}).get('hem', .88), max((s.top or {}).get('sleeve', 1.), (s.jacket or {}).get('sleeve', 0))
        super().make(); by = {L.name: L for L in s.L}
        for L in s.L:
            L.tris = TRIS.get(L.name, L.tris); L.voxel = VOXEL.get(L.name, L.voxel)*((.45+.55*s.k) if L.name in ('top', 'jacket', 'legs', 'hands') else s.hs if L.name in ('gear', 'hair') else 1)
        if 'head' in by: by['head'].tris = TRIS['head']
        if 'eyes' in by:  # the ball ends where the lids do
            E = by['eyes']; ec, er, Q, hs = (.0315*s.fw, .0935, .0735), .0168*s.eye, s.Q, s.hs; ball = E.parts[0].sdf; E.parts[0].sdf = lambda P: smax(ball(P), np.abs(sym(Q(P))[:, 0]-ec[0])*hs-er*.93*hs, .0008)
        # Vests: laid over whatever is beneath, with a clean edge at neck and arm. Before, the shoulder came through in patches.
        for n, o in (('top', s.top), ('jacket', s.jacket)):
            if not o or n not in by or o.get('sleeve', 1.) != -1 or (n == 'top' and s.jacket): continue
            G = by[n]; own = G.parts[0].sdf; under = (lambda P: Person.torso(s, P, ease=s.top.get('ease', .014), hem=.9, sr=s.top.get('sr', .020), fold=0)) if n == 'jacket' else (lambda P: smin(loft(P, s.rows(-.002, .60), .25), chain(sym(P), [s.S*np.array([.35, 1, 1])+np.array([0, .025*s.k, 0]), s.S], [.040*s.g, .036*s.g], .01), .03) if s.fem else np.minimum(smin(loft(P, s.rows(-.002, .60), .25), chain(sym(P), [s.S*np.array([.35, 1, 1])+np.array([0, .025*s.k, 0]), s.S], [.040*s.g, .036*s.g], .01), .03), chain(sym(P), [s.S*np.array([.7, 1, 1]), s.S], .0432*s.g**.75*(.35+.65*s.k)))); op, vy, wide = o.get('open'), o.get('vy') if o.get('neck') == 'v' else None, .012 if n == 'jacket' else 0
            def vest(P, own=own, under=under, op=op, vy=vy, wide=wide):
                Y, k, x, y = s.y, s.k, np.abs(P[:, 0]), P[:, 1]; u = (y-Y(.93))/s.t+.93; d = smin(own(P), smax(under(P)-.0135, np.maximum(y-Y(1.480), Y(1.15)-y), .004), .010)
                if vy: d = smax(d, -np.maximum(x-(y-Y(vy))*.46, -P[:, 2]), .004); d = smax(d, -ell(P, (0, Y(1.49), .0), (.088*k, .070*k, .10*k)), .005)
                if op: d = smax(d, np.where(P[:, 2] > 0, interp(u, *op)*k-x, -1.), .003)
                return smax(d, x-(interp(u, [1.18, 1.27, 1.36, 1.46], [.215, .178, .146, .132])*s.g+wide), .006)
            G.parts[0].sdf = vest
        # What is worn underneath stays underneath.
        if s.top and s.jacket and 'top' in by and 'jacket' in by and s.jacket.get('sleeve', 1.) > 0:
            J = {q: s.jacket[q] for q in ('sleeve', 'sr', 'cuff', 'puff') if q in s.jacket}; shirt = by['top'].parts[0].sdf; ease, hem = s.jacket.get('ease', .014), s.jacket.get('hem', .88)
            by['top'].parts[0].sdf = lambda P: smax(shirt(P), np.where(P[:, 1] > s.y(hem), Person.torso(s, P, ease=ease, hem=hem-.03, fold=0, **J)+.0085, -1.), .005)
        # An open collar shows a throat, not a patch of bare back.
        if s.top and 'top' in by and s.top.get('neck') == 'v' and s.top.get('sleeve', 1.) > 0:
            G = by['top']; cloth, vy = G.parts[0].sdf, s.top.get('vy', 1.30)
            def yoke(P): Y, k, x, y = s.y, s.k, np.abs(P[:, 0]), P[:, 1]; skin = smin(loft(P, s.rows(-.002, .60), .25), chain(sym(P), [s.S*np.array([.35, 1, 1])+np.array([0, .025*k, 0]), s.S], [.040*s.g, .036*s.g], .01), .03); skin = smin(skin, s.neck(s.Q(P))*s.hs, .01); over = smax(skin-.008, np.maximum(np.maximum(y-Y(1.472), Y(1.28)-y), -np.maximum(x-(y-Y(vy))*.46, -P[:, 2])), .004); return smin(cloth(P), over, .010)
            G.parts[0].sdf = yoke
        if 'gear' in by and s.wound:  # a wound dastar goes over this in the game, so what is beneath stays well inside it
            G = by['gear']; G.tris = 1300; G.dense = .45; fs = [p.sdf for p in G.parts]
            for p, f in zip(G.parts, fs): p.sdf = (lambda f: lambda P: f((P-np.array([0, s.hp[1]+.165*s.hs, 0], F))/.93+np.array([0, s.hp[1]+.165*s.hs, 0], F))*.93)(f)
        if 'legs' in by and (s.top or s.jacket):
            fits = [(o.get('ease', .014), o.get('hem', .88)) for o in (s.top, s.jacket) if o]; ease, hem = max(fits, key=lambda e: (e[1] < .8, e[0])); L = by['legs']; bare = L.parts[0].sdf
            L.parts[0].sdf = lambda P: smax(bare(P), np.where(P[:, 1] > s.y(hem)-.004, Person.torso(s, P, ease=ease, hem=hem-.03, sleeve=-1, fold=0)+.0085+(.016*ss(s.y(hem), s.y(hem)+.16*s.k, P[:, 1]) if hem < .80 else 0), -1.), .006)

    def save(s, path, size=1024): build(s.L, s.bones, path, size, {'height': round(s.H, 3), 'hipY': round(s.hipY, 4), 'armBind': 42})

def hidden(layers, li, V, T, N):
    """Triangles that other parts bury for good. Whatever moves with the head only has to be a little way in."""
    P = np.concatenate([V[T].reshape(-1, 3), V[T].mean(1)]).astype(F); d = np.full(len(P), 1., F); me = layers[li].name
    for i, L in enumerate(layers):
        if i == li or L.name in ('eyes', 'lids', 'jewel', 'wrist'): continue
        m = ((P > L.lo) & (P < L.hi)).all(1)
        if m.any(): e = L.d(P[m]); need = .0045 if me in HEADWARD and L.name in HEADWARD else .012; d[m] = np.minimum(d[m], e+need)
    n = len(T); return np.maximum(d[:3*n].reshape(-1, 3).max(1), d[3*n:]) < 0

def build(layers, bones, out, size=1024, meta=None, gutter=2, orm_size=512, verbose=True):
    t0 = time.time(); Vs, Ts, Ns, Ls, Sc = [], [], [], [], []; o = cut = 0
    for li, L in enumerate(layers):
        V, T, N = extract(L)
        if L.name not in ('eyes', 'lids'): h = hidden(layers, li, V, T, N); cut += int(h.sum()); T = T[~h]
        if not len(T): continue
        # Undersides of hems face the ground: a separate, much smaller piece of the sheet.
        fn = np.cross(V[T[:, 1]]-V[T[:, 0]], V[T[:, 2]]-V[T[:, 0]]); fn /= np.linalg.norm(fn, axis=1, keepdims=True)+1e-12; cap_ = (np.abs(fn[:, 1]) > .86) & (V[T][:, :, 1].mean(1) < V[:, 1].min()+.05) if L.name in ('top', 'jacket') else np.zeros(len(T), bool); dense = getattr(L, 'dense', DENSE.get(L.name, 1.))
        for part, k in ((~cap_, dense), (cap_, .3)):
            if not part.any(): continue
            u, inv = np.unique(T[part], return_inverse=True); Vs.append(V[u]); Ns.append(N[u]); Ts.append(inv.reshape(-1, 3)+o); Ls.append(np.full(int(part.sum()), li)); Sc.append(np.full(len(u), k, F)); o += len(u)
    V, T, N, FL, S = np.vstack(Vs), np.vstack(Ts), np.vstack(Ns), np.concatenate(Ls), np.concatenate(Sc)
    at = xatlas.Atlas(); at.add_mesh((V*S[:, None]).astype(F), T.astype(np.uint32), N); co = xatlas.ChartOptions(); co.max_iterations = 4; co.max_cost = 5; po = xatlas.PackOptions(); po.resolution = size; po.padding = gutter+1; po.bilinear = True
    at.generate(co, po); assert at.atlas_count == 1; vm, T2, uv = at[0]; W = max(at.width, at.height); uv = uv*np.array([at.width, at.height])/W; V, N = V[vm], N[vm]; T = T2.astype(np.int64)
    tri, bc = raster((uv*size).astype(np.float64), T, size); my, mx = np.nonzero(tri >= 0); f = tri[my, mx]; b = bc[my, mx]; TT = T[f]
    P = (V[TT]*b[..., None]).sum(1).astype(F); Ng = (N[TT]*b[..., None]).sum(1); Ng /= np.linalg.norm(Ng, axis=1, keepdims=True)+1e-9; lay = FL[f]; col = np.zeros((len(P), 3), F); nrm = Ng.copy().astype(F); orm = np.ones((len(P), 3), F)
    for li, L in enumerate(layers):
        s = np.nonzero(lay == li)[0]
        for k in range(0, len(s), 200000):
            q = s[k:k+200000]; p = P[q]; g = Ng[q].astype(F)
            for _ in range(2): p = p-g*np.clip(L.d(p), -L.voxel*2, L.voxel*2)[:, None]
            n = grad(L.d, p, .0007); bad = (n*g).sum(1) < .15; n[bad] = g[bad]; nrm[q] = n; pid = L.ids(p); c = np.zeros((len(p), 3), F); r = np.zeros((len(p), 2), F)
            for i, part in enumerate(L.parts):
                m = pid == i
                if m.any(): c[m] = part.color(p[m], n[m]) if callable(part.color) else srgb(part.color); r[m, 0] = part.rough(p[m], n[m]) if callable(part.rough) else part.rough; r[m, 1] = part.metal
            occ = np.zeros(len(p), F)
            for h, w in ((.004, .22), (.012, .26), (.035, .30), (.08, .30)): pp = p+g*F(h); near = [X.d(pp) for X in layers if (X.lo < pp.max(0)).all() and (X.hi > pp.min(0)).all()]; occ += w*np.clip(1-np.minimum.reduce(near)/h, 0, 1)
            a = 1-np.clip(occ, 0, 1)*.80*L.ao; col[q] = c*a[:, None]**np.array([.8, 1.0, 1.05], F); orm[q, 0] = a; orm[q, 1:] = r
    e1, e2 = V[T[:, 1]]-V[T[:, 0]], V[T[:, 2]]-V[T[:, 0]]; d1, d2 = uv[T[:, 1]]-uv[T[:, 0]], uv[T[:, 2]]-uv[T[:, 0]]; fn = np.cross(e1, e2); A2 = (fn**2).sum(1)[:, None]+1e-20; g0 = np.cross(e2, fn)/A2; g1 = np.cross(fn, e1)/A2; gu = g0*d1[:, :1]+g1*d2[:, :1]; gv = g0*d1[:, 1:]+g1*d2[:, 1:]
    Tn, Bn = gu[f], gv[f]; Tn = Tn-Ng*(Tn*Ng).sum(1, keepdims=True); Bn = Bn-Ng*(Bn*Ng).sum(1, keepdims=True); sc = 1/np.sqrt(np.maximum((Tn**2).sum(1), (Bn**2).sum(1))+1e-20)[:, None]; Tn *= sc; Bn *= sc; M = np.stack([Tn, Bn, Ng], -1); M[np.abs(np.linalg.det(M)) < .05] = np.eye(3); ts = np.linalg.solve(M, nrm[..., None].astype(float))[..., 0]; ts /= np.linalg.norm(ts, axis=1, keepdims=True)+1e-9; ts[:, 2] = np.maximum(ts[:, 2], .12); mask = tri >= 0
    def img(vals, bg): a = np.empty((size, size, 3), F); a[:] = bg; a[my, mx] = vals; return dilate(a, mask, 10)
    base = webp(enc(img(col, col.mean(0))), 86); norm = webp(img(ts*.5+.5, (.5, .5, 1)), 82); oi = img(orm, (1, .8, 0)); k = size//orm_size; om = webp(oi.reshape(orm_size, k, orm_size, k, 3).mean((1, 3)), 72)
    idx = {n: i for i, (n, _, _) in enumerate(bones)}; W4 = np.zeros((len(V), len(bones)), F); vl = np.zeros(len(V), int); vl[T.reshape(-1)] = np.repeat(FL, 3)
    for li, L in enumerate(layers):
        s = np.nonzero(vl == li)[0]
        if not len(s): continue
        pid = L.ids(V[s])
        for i, part in enumerate(L.parts):
            m = s[pid == i]
            if not len(m): continue
            if isinstance(part.bind, str): W4[m, idx[part.bind]] = 1
            else:
                for n, w in part.bind(V[m]).items(): W4[m, idx[n]] += w
    J = np.argsort(-W4, 1)[:, :4]; Wt = np.take_along_axis(W4, J, 1); Wt = np.maximum(Wt, 0); Wt /= Wt.sum(1, keepdims=True)+1e-9; Wq = np.round(Wt*255).astype(int); Wq[:, 0] += 255-Wq.sum(1); J[Wq == 0] = 0; write_glb(out, V, N, uv, T, J, Wq, bones, base, norm, om, meta or {})
    if verbose: print(f'{out.split("/")[-1]:26s} {len(T):6d} tris {len(V):6d} verts  {cut:5d} hidden left out  {(len(base)+len(norm)+len(om))//1024:4d} KB tex  {W}px {at.chart_count} charts  {time.time()-t0:5.1f}s', flush=True)
