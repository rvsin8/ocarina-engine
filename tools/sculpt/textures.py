"""Bakes every tiling surface and foliage card from noise and hand-placed shapes. Nothing is sampled from photos or games.
Run: python textures.py   →  apps/web/public/tex/<name>.webp + <name>-n.webp (normal xy in RG, roughness in B)"""
import os, numpy as np
from concurrent.futures import ProcessPoolExecutor
from PIL import Image, ImageDraw, ImageFilter
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../apps/web/public/tex'); N = 512
y, x = np.mgrid[0:N, 0:N].astype(np.float32)/N
def h2(i, j, s): n = (i*374761393+j*668265263+s*974634777) & 0xffffffff; n = ((n ^ (n >> 13))*1274126177) & 0xffffffff; return ((n ^ (n >> 16)) & 0xffff)/65535.
def noise(fx, fy=None, s=0, u=None, w=None):
    """Periodic value noise with quintic fade; fx, fy whole numbers of cells across the tile."""
    fy = fy or fx; U = (x if u is None else u)*fx; V = (y if w is None else w)*fy; i = np.floor(U).astype(np.int64); j = np.floor(V).astype(np.int64); a = U-i; b = V-j; a = a*a*a*(a*(a*6-15)+10); b = b*b*b*(b*(b*6-15)+10)
    g = lambda p, q: h2(np.mod(p, fx), np.mod(q, fy), s); return (g(i, j)*(1-a)+g(i+1, j)*a)*(1-b)+(g(i, j+1)*(1-a)+g(i+1, j+1)*a)*b
def fbm(fx, fy=None, o=5, s=0, **k): fy = fy or fx; t = 0; a = .5; n = 0; 
def fbm(fx, fy=None, o=5, s=0, **k):
    fy = fy or fx; t = 0; a = 1.; n = 0
    for q in range(o): t = t+a*noise(fx << q, fy << q, s+q*7, **k); n += a; a *= .52
    return t/n
def ss(a, b, v): t = np.clip((v-a)/(b-a), 0, 1); return t*t*(3-2*t)
def voro(n, s=0, jit=.85, u=None, w=None):
    """Periodic cells: distance to border, id hash."""
    U = (x if u is None else u)*n; V = (y if w is None else w)*n; i = np.floor(U).astype(np.int64); j = np.floor(V).astype(np.int64); d1 = np.full(U.shape, 9.); d2 = d1.copy(); idv = np.zeros(U.shape)
    for a in (-1, 0, 1):
        for b in (-1, 0, 1):
            p, q = np.mod(i+a, n), np.mod(j+b, n); px = i+a+.5+(h2(p, q, s)-.5)*jit; py = j+b+.5+(h2(p, q, s+9)-.5)*jit; d = np.hypot(U-px, V-py); m = d < d1; d2 = np.where(m, d1, np.minimum(d2, d)); idv = np.where(m, h2(p, q, s+5), idv); d1 = np.where(m, d, d1)
    return d2-d1, idv
def rows(nx, ny, off=.5, s=0, jit=0.):
    """Running-bond blocks: edge distance (in tile units), id."""
    v = y*ny; r = np.floor(v).astype(np.int64); u = x*nx+(r % 2)*off+(h2(r, r*3, s)-.5)*jit; c = np.floor(u).astype(np.int64); fu, fv = u-c, v-r; return np.minimum(np.minimum(fu, 1-fu)/nx, np.minimum(fv, 1-fv)/ny), h2(np.mod(c, nx), r, s+3), fu, fv
hexc = lambda c: np.array([int(c[i:i+2], 16) for i in (1, 3, 5)], np.float32)/255
def ramp(t, *cs): cs = [hexc(c) for c in cs]; t = np.clip(t, 0, 1)*(len(cs)-1); i = np.minimum(t.astype(int), len(cs)-2); f = (t-i)[..., None]; C = np.stack(cs); return C[i]*(1-f)+C[i+1]*f
def out(name, col, H, rough, depth=1., alpha=None):
    gx = (np.roll(H, -1, 1)-np.roll(H, 1, 1))*N/2; gy = (np.roll(H, -1, 0)-np.roll(H, 1, 0))*N/2; nx, ny = -gx*depth, gy*depth; l = np.sqrt(nx*nx+ny*ny+1); col = np.clip(col, 0, 1)
    im = lambda a: (np.clip(a, 0, 1)*255+.5).astype(np.uint8)
    a = im(col) if alpha is None else np.dstack([im(col), im(alpha)]); Image.fromarray(a).save(f'{OUT}/{name}.webp', quality=86, method=5); Image.fromarray(im(np.dstack([nx/l*.5+.5, ny/l*.5+.5, np.broadcast_to(rough, H.shape)]))).save(f'{OUT}/{name}-n.webp', quality=90, method=5)
def m(a, b, t): return a*(1-t[..., None])+b*t[..., None]
def plaster(): f = fbm(4, o=6); g = fbm(3, 9, 4, 3); c = ss(.62, .72, fbm(3, o=5, s=9)); out('plaster', ramp(.35*f+.65*g, '#d9ccb4', '#f1e8d6', '#fbf5e8')*(1-.10*c)[..., None], .5*f+.35*g-.12*c, .92-.08*g, .045)
def timber(): w = fbm(3, 2, 4, 5)*.12; g = fbm(26, 2, 4, 1, u=np.mod(x+w, 1)); k = noise(64, 3, 4, u=np.mod(x+w, 1)); out('timber', ramp(.65*g+.35*k, '#4a3220', '#7a5636', '#a57c52')*(.92+.14*fbm(3, o=3))[..., None], .7*g+.3*k, .82, .05)
def planks(): e, i, fu, fv = rows(1, 5, .5, 2, .8); g = fbm(3, 40, 4, 1, u=np.mod(x+i, 1)); k = ss(.0, .010, e); nail = np.exp(-(((fu-.03)/.008)**2+((np.abs(fv-.5)-.25)/.045)**2)); out('planks', ramp(.6*g+.4*i, '#7d5a3a', '#a67c50', '#c69d6c')*(.38+.62*k)[..., None]*(1-.6*nail)[..., None], .22*g+.8*k+.1*i, .8+.1*g, .03)
def stone(): e, i, *_ = rows(3, 5, .5, 4, .5); f = fbm(6, o=5); k = ss(.004, .022, e+.010*(f-.5)); out('stone', ramp(.55*f+.45*i, '#8c857a', '#aaa396', '#c9c2b3')*(.50+.50*k)[..., None], .85*k+.35*f+.18*i, .9, .035)
def brick(): e, i, *_ = rows(4, 10, .5, 6, .2); f = fbm(12, o=4); k = ss(.003, .010, e+.005*(f-.5)); out('brick', m(ramp(f, '#a89c8c', '#c7bba8'), ramp(.4*f+.6*i, '#8f4a36', '#b3654a', '#cf8a66'), k), .7*k+.25*f, .9, .022)
def cobble(): d, i = voro(7, 3, .75, np.mod(x+.02*fbm(6, s=8), 1), np.mod(y+.02*fbm(6, s=3), 1)); f = fbm(9, o=4); k = ss(.02, .32, d); out('cobble', m(ramp(f, '#7b6c55', '#968668'), ramp(.35*f+.65*i, '#9b9386', '#b9b0a0', '#d3c9b6'), ss(.05, .16, d))*(.72+.28*k)[..., None], np.sqrt(k)*.9+.12*f, .86-.1*k, .040)
def roof():
    ny, nx = 6, 6; v = y*ny; r = np.floor(v).astype(np.int64); fv = v-r; best = np.zeros((N, N)); idv = np.zeros((N, N)); H = np.zeros((N, N))
    for k in (0, 1): # each course overlaps the one below; round lower lip
        rr = r-k; u = x*nx+(np.mod(rr, 2))*.5; c = np.floor(u).astype(np.int64); fu = u-c-.5; low = (fv+k)+.0; edge = .42+np.sqrt(np.maximum(.25-fu*fu, 0))*1.16; ins = (low < edge+.12)*(best == 0) if k == 0 else (best == 0); idv = np.where(ins, h2(np.mod(c, nx), np.mod(rr, ny), 4), idv); H = np.where(ins, (1-k*.45)+low*.32-np.abs(fu)**4*1.2, H); best = np.where(ins, 1, best)
    f = fbm(10, o=4); g = ss(.25, .62, H); out('roof', ramp(.55*idv+.45*f, '#b9b3ac', '#dcd6cf', '#f6f2ec')*(.42+.58*g)[..., None], H*.8+.1*f, .82, .055)
def thatch(): g = fbm(70, 4, 3, 1); b = np.mod(y*4+.10*noise(16, s=3), 1); out('thatch', ramp(.75*g+.25*fbm(4), '#8a6a34', '#c39a52', '#e8c983')*(.62+.38*ss(0, .3, b))[..., None], .6*g+.6*ss(0, .35, b), .95, .035)
def metal(): f = fbm(5, o=5); g = noise(8, 200, 3); out('metal', ramp(.6*f+.4*g, '#7f868c', '#a3aab0', '#c3c9ce'), .2*f+.06*g, .42+.25*f, .02)
def gold(): d, i = voro(12, 5, .9); f = fbm(6); out('gold', ramp(.5*f+.3*i, '#b7842c', '#dcab4a', '#f5d589'), -.5*(1-ss(0, .9, d))+.1*f, .30+.18*f, .016)
def cloth(): a = np.sin(x*2*np.pi*96)*.5+.5; b = np.sin(y*2*np.pi*96)*.5+.5; w = np.where((np.floor(x*96)+np.floor(y*96)) % 2 == 0, a, b); f = fbm(4, o=4); out('cloth', ramp(.3*w+.5*f, '#c9c4bc', '#eeeae2', '#ffffff'), .25*w+.4*f, .95, .012)
def paint(): f = fbm(5, o=5); out('paint', ramp(f, '#e2ddd4', '#f8f4ec'), .3*f, .55+.15*f, .02)
def moss(): d, i = voro(22, 3); f = fbm(6, o=5); out('moss', ramp(.5*f+.35*i+.2*ss(0, .5, d), '#3f5a26', '#6a8a38', '#a2bb58'), .5*ss(0, .7, d)+.5*f, .98, .035)
def tile(): e, i, *_ = rows(2, 2, 0, 8); f = fbm(6, o=6); k = ss(.003, .010, e); cr = ss(.965, .995, 1-np.abs(fbm(3, o=4, s=12)-.5)*2); out('tile', ramp(.7*f+.3*i, '#948f86', '#b3ada2', '#cfc9bd')*(.55+.45*k)[..., None]*(1-.35*cr)[..., None], .7*k+.2*f-.25*cr, .78, .025)
def bark(): w = fbm(4, 3, 4, 5)*.16; d = np.abs(noise(14, 3, 2, u=np.mod(x+w, 1))-.5)*2; f = fbm(24, 8, 3, 7); k = ss(.02, .45, d); out('bark', ramp(.6*k+.4*f, '#33261b', '#655040', '#94806a'), .8*k+.25*f, .96, .06)
def grass():
    im = Image.new('L', (N, N), 90); d = ImageDraw.Draw(im); r = np.random.RandomState(4)
    for q in range(5200):
        a, b = r.rand(2)*N; t = r.normal(0, .5); L = r.uniform(10, 26); c = int(np.clip(70+q/5200*110+r.normal(0, 26), 20, 255))
        for ox in (-N, 0, N):
            for oy in (-N, 0, N): d.line([(a+ox, b+oy), (a+ox+np.sin(t)*L, b+oy-np.cos(t)*L)], fill=c, width=2)
    g = np.asarray(im, np.float32)/255; f = fbm(4, o=4); out('grass', ramp(.72*g+.28*f, '#3d5a22', '#668a34', '#93b04c', '#b9cc6c'), g*.8, .96, .02)
def dirt(): f = fbm(5, o=6); d, i = voro(18, 4); p = (i > .72)*ss(.12, .45, d); out('dirt', m(ramp(f, '#8a6b48', '#ad8b61', '#c9a97d'), ramp(i, '#a59a88', '#cfc4b0'), p), .4*f+.45*np.sqrt(p), .95-.1*p, .035)
def rock():
    a, b = np.mod(x+.16*(fbm(3, s=2)-.5), 1), np.mod(y+.20*(fbm(2, 3, 4, 6)-.5), 1); d, i = voro(3, 6, .95, a, np.mod(b*2, 2)); e, q = voro(7, 9, .95, a, np.mod(b*2, 2)); f = fbm(5, o=7); g = fbm(3, 14, 5, 4, w=b); k = ss(0, .10, d); c = ss(0, .07, e)
    out('rock', ramp(.36*f+.30*i+.16*q+.24*g, '#77716a', '#9a948a', '#b9b3a6', '#cfc8b8')*(.66+.34*k)[..., None]*(.90+.10*c)[..., None], .42*f+.34*k+.42*i+.13*c+.16*q+.24*g, .93, .055)
def sand(): f = fbm(7, o=6); r = np.sin((y+.05*fbm(3, s=4))*2*np.pi*14)*.5+.5; out('sand', ramp(.6*f+.3*r, '#cdb184', '#e4cd9f', '#f3e3bd'), .15*r+.2*f, .97, .018)
def rag(): f = fbm(4, 14, 5); d = np.abs(y-.5)*2; out('ember', ramp(.6*f+.5*noise(14, s=2), '#5e1405', '#d8471a', '#ffb13a', '#fff0b8'), f, .8, .04)
# ---- alpha cards
def card(name, draw, size=256, bleed=(90, 120, 50)):
    S = size*4; im = Image.new('RGBA', (S, S), (*bleed, 0)); d = ImageDraw.Draw(im); draw(d, S, np.random.RandomState(8)); a = np.asarray(im, np.float32); al = a[..., 3:]/255; b = im.copy()
    for rad in (4, 10, 24): # push colour under the transparent edge so mips don't fringe
        c = np.asarray(im.filter(ImageFilter.GaussianBlur(rad)), np.float32); w = c[..., 3:4]/255; pre = np.asarray(Image.fromarray((a[..., :3]*al).astype(np.uint8)).filter(ImageFilter.GaussianBlur(rad)), np.float32); a[..., :3] = np.where((al < .5) & (w > .02) & (np.abs(a[..., :3]-np.array(bleed)).sum(-1, keepdims=True) < 3), pre/np.maximum(w, .02), a[..., :3])
    Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)).resize((size, size), Image.LANCZOS).save(f'{OUT}/{name}.webp', quality=88, method=5)
def leafshape(d, cx, cy, a, L, W, col, vein, tip=1.5):
    t = np.linspace(0, 1, 14); w = W*np.sin(np.pi*t**(1/tip))*.5; X = np.concatenate([t*L, (t*L)[::-1]]); Y = np.concatenate([w, -w[::-1]]); c, s = np.cos(a), np.sin(a); d.polygon([(cx+px*c-py*s, cy+px*s+py*c) for px, py in zip(X, Y)], fill=col); d.line([(cx, cy), (cx+L*.92*c, cy+L*.92*s)], fill=vein, width=max(2, int(W*.05)))
def grey(v): v = int(np.clip(v, 0, 255)); return (v, v, int(v*.94), 255)
def leaves(d, S, r, n=62, L=.21, W=.115):
    for q in range(n): t = r.rand()*6.283; R = np.sqrt(r.rand())*S*.36*(1-q/n*.6); v = 120+q/n*110+r.normal(0, 10); leafshape(d, S/2+np.cos(t)*R-np.cos(t)*S*L*.3*(q/n), S/2+np.sin(t)*R-np.sin(t)*S*L*.3*(q/n), t+r.normal(0, .7+q/n*2), S*L*r.uniform(.7, 1.1), S*W, grey(v), grey(v*.82))
def needles(d, S, r):
    d.line([(S*.5, S*.98), (S*.5, S*.05)], fill=(110, 92, 70, 255), width=int(S*.018))
    for q in range(230): t = q/230; yy = S*(.96-.90*t); sgn = 1 if q % 2 else -1; L = S*.44*(1-t*.78)*r.uniform(.8, 1.05); v = 120+100*r.rand(); d.line([(S*.5, yy), (S*.5+sgn*L, yy-L*.55-r.rand()*S*.02)], fill=grey(v), width=int(S*.014))
def ivy(d, S, r):
    for q in range(30): t = r.rand()*6.283; R = np.sqrt(r.rand())*S*.36; v = 120+q*4; cx, cy = S/2+np.cos(t)*R, S/2+np.sin(t)*R; [leafshape(d, cx, cy, np.pi/2+a+r.normal(0, .15), S*L, S*.10, grey(v), grey(v*.8), 1.8) for a, L in ((-.95, .12), (.95, .12), (0, .17))]
def fern(d, S, r):
    for a0 in np.linspace(-1.15, 1.15, 7):
        px, py, a = S/2, S*.98, -np.pi/2+a0*.55
        for q in range(16): st = S*.055*(1-abs(a0)*.12); px += np.cos(a)*st; py += np.sin(a)*st; a += a0*.075; L = S*.15*np.sin(np.pi*(q+1.5)/18); v = 130+q*6; [leafshape(d, px, py, a+s*1.05, L, L*.34, grey(v), grey(v*.8)) for s in (-1, 1)]
def reeds(d, S, r):
    for q in range(26): bx = S*(.5+r.normal(0, .10)); L = S*r.uniform(.55, .95); b = r.normal(0, .16); v = 120+q*4; pts = [(bx+b*S*t*t+w*S*.011*(1-t), S-L*t) for w, ts in ((1, np.linspace(0, 1, 9)), (-1, np.linspace(1, 0, 9))) for t in ts]; d.polygon(pts, fill=grey(v))
    for q in range(5): bx = S*(.5+r.normal(0, .12)); d.line([(S*.5+(bx-S*.5)*.4, S), (bx, S*.2)], fill=(150, 150, 120, 255), width=int(S*.01)); d.rounded_rectangle([bx-S*.018, S*.10, bx+S*.018, S*.27], S*.018, fill=(140, 88, 50, 255))
def flowers(d, S, r):
    for q in range(11):
        bx, by = S*(.5+r.normal(0, .17)), S*r.uniform(.14, .58); d.line([(S*.5+(bx-S*.5)*.5, S), (bx, by)], fill=(92, 128, 58, 255), width=int(S*.012)); leafshape(d, S*.5+(bx-S*.5)*.62, S*.80, -np.pi/2+r.normal(0, .8), S*.20, S*.05, (110, 150, 66, 255), (90, 124, 54, 255))
        for a in np.linspace(0, 6.283, 7)[:-1]+r.rand(): leafshape(d, bx, by, a, S*.075, S*.058, (255, 255, 255, 255), (228, 228, 236, 255), 1.1)
        d.ellipse([bx-S*.018, by-S*.018, bx+S*.018, by+S*.018], fill=(255, 206, 70, 255))
def photo(d, S, r): d.rectangle([0, 0, S, S], fill=(96, 92, 86, 255)); [d.ellipse(b, fill=c) for b, c in (((S*.12, S*.60, S*.58, S*1.3), (214, 208, 196, 255)), ((S*.44, S*.52, S*.98, S*1.3), (236, 232, 222, 255)), ((S*.21, S*.24, S*.50, S*.66), (206, 200, 188, 255)), ((S*.27, S*.32, S*.45, S*.58), (138, 126, 112, 255)), ((S*.56, S*.24, S*.84, S*.60), (146, 134, 120, 255)), ((S*.53, S*.10, S*.87, S*.40), (232, 228, 218, 255)), ((S*.60, S*.46, S*.80, S*.64), (58, 54, 50, 255)))]
CARDS = {'c-leaf': lambda: card('c-leaf', leaves, 256, (170, 170, 160)), 'c-leaf2': lambda: card('c-leaf2', lambda d, S, r: leaves(d, S, r, 120, .13, .085), 256, (170, 170, 160)), 'c-pine': lambda: card('c-pine', needles, 256, (150, 150, 140)), 'c-ivy': lambda: card('c-ivy', ivy, 256, (170, 170, 160)), 'c-fern': lambda: card('c-fern', fern, 256, (170, 170, 160)), 'c-reed': lambda: card('c-reed', reeds, 256, (170, 170, 160)), 'c-flower': lambda: card('c-flower', flowers, 256, (230, 230, 230)), 'photo': lambda: card('photo', photo, 256)}
ALL = {f.__name__: f for f in (plaster, timber, planks, stone, brick, cobble, roof, thatch, metal, gold, cloth, paint, moss, tile, bark, grass, dirt, rock, sand, rag)}
def one(k): (ALL.get(k) or CARDS[k])(); return k
if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    with ProcessPoolExecutor(4) as ex: print(len(list(ex.map(one, [*ALL, *CARDS]))), 'textures')
    im = Image.new('RGB', (14*180, 2*180+180), (120, 150, 170)); 
    for i, k in enumerate(['ember' if q == 'rag' else q for q in ALL]+list(CARDS)): t = Image.open(f'{OUT}/{k}.webp').convert('RGBA').resize((176, 176)); im.paste(t, ((i % 14)*180, (i//14)*180), t)
    im.save(os.environ.get('SHEET', '/dev/null') if os.environ.get('SHEET') else '/tmp/tex.png')
