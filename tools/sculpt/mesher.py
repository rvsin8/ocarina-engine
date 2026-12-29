"""SDF layers → decimated, unwrapped, baked, skinned GLB."""
import io, json, struct, time
import numpy as np, xatlas, fast_simplification
from numba import njit
from skimage.measure import marching_cubes
from PIL import Image
from sdf import F, srgb

class Part:
    """sdf(P)->d ; color: hex/rgb or fn(P,N)->rgb ; bind: fn(P)->(N,nb) weights or bone name."""
    def __init__(s, sdf, color, bind, rough=.8, metal=0., k=0., name=''): s.sdf, s.color, s.bind, s.rough, s.metal, s.k, s.name = sdf, color, bind, rough, metal, k, name
class Layer:
    def __init__(s, name, voxel, tris, lo, hi, parts=None, ao=1.0): s.name, s.voxel, s.tris, s.lo, s.hi, s.parts, s.ao = name, voxel, tris, np.asarray(lo, F), np.asarray(hi, F), parts or [], ao
    def add(s, sdf, color, bind, **kw): s.parts.append(Part(sdf, color, bind, **kw)); return s.parts[-1]
    def d(s, P):
        o = None
        for q in s.parts:
            e = q.sdf(P)
            if o is None: o = e
            elif q.k > 0: h = np.maximum(q.k-np.abs(o-e), 0)/q.k; o = np.minimum(o, e)-h*h*q.k*F(.25)
            else: o = np.minimum(o, e)
        return o
    def ids(s, P):
        if len(s.parts) == 1: return np.zeros(len(P), int)
        return np.argmin(np.stack([q.sdf(P) for q in s.parts]), 0)

def grad(f, P, e):
    k = np.array([[1, -1, -1], [-1, -1, 1], [-1, 1, -1], [1, 1, 1]], F); g = 0
    for q in k: g = g+q[None]*f(P+q*F(e))[:, None]
    return g/np.maximum(np.linalg.norm(g, axis=1, keepdims=True), 1e-9)

def extract(L):
    # Fitted patches (lids and lips) need a regular edge loop for expression.
    if hasattr(L, 'mesh'): return L.mesh[:3]
    """Block-sparse evaluation: only bricks near the surface are sampled at full resolution."""
    h, B = L.voxel, 8; n = np.ceil((L.hi-L.lo)/(h*B)).astype(int)
    c = np.stack(np.meshgrid(*[np.arange(m) for m in n], indexing='ij'), -1).reshape(-1, 3); ctr = (L.lo+(c+.5)*h*B).astype(F)
    d = L.d(ctr); near = np.abs(d) < h*B*1.35
    vol = np.full(n*B+1, 1.0, F); s = np.sign(d.reshape(n)); vol[:-1, :-1, :-1] = np.repeat(np.repeat(np.repeat(s, B, 0), B, 1), B, 2)
    g = np.stack(np.meshgrid(*[np.arange(B+1)]*3, indexing='ij'), -1).reshape(-1, 3); idx = c[near]
    for k in range(0, len(idx), 700):
        q = (idx[k:k+700, None]*B+g[None]).reshape(-1, 3); val = L.d((L.lo+q*h).astype(F)); vol[q[:, 0], q[:, 1], q[:, 2]] = val
    if vol.min() > 0: raise ValueError('empty layer '+L.name)
    V, T, _, _ = marching_cubes(vol, 0.0, spacing=(h,)*3); V = V+L.lo; T = T[:, ::-1]
    # drop specks
    import scipy.sparse as sp; from scipy.sparse.csgraph import connected_components
    A = sp.coo_matrix((np.ones(len(T)*2), (np.r_[T[:, 0], T[:, 1]], np.r_[T[:, 1], T[:, 2]])), shape=(len(V),)*2); nc, lab = connected_components(A, False)
    cnt = np.bincount(lab[T[:, 0]], minlength=nc); keep = cnt[lab[T[:, 0]]] > 60; T = T[keep]
    u, inv = np.unique(T, return_inverse=True); V, T = V[u], inv.reshape(-1, 3)
    if len(T) > L.tris: V, T = fast_simplification.simplify(V.astype(F), T.astype(np.int32), target_reduction=1-L.tris/len(T), agg=3)
    for _ in range(2): N = grad(L.d, V.astype(F), h*.5); V = V-N*np.clip(L.d(V.astype(F)), -h, h)[:, None]*.9
    a, b, c_ = V[T[:, 0]], V[T[:, 1]], V[T[:, 2]]; nn = np.cross(b-a, c_-a); T = T[np.linalg.norm(nn, axis=1) > 1e-10]
    nn = np.cross(V[T[:, 1]]-V[T[:, 0]], V[T[:, 2]]-V[T[:, 0]]); N = grad(L.d, V.astype(F), h*.7)
    if (nn*N[T].mean(1)).sum() < 0: T = T[:, ::-1]
    return V.astype(F), T.astype(np.int64), N.astype(F)

@njit(cache=True)
def raster(uv, T, S):
    tri = np.full((S, S), -1, np.int32); bc = np.zeros((S, S, 3), np.float32)
    for f in range(T.shape[0]):
        x0, y0 = uv[T[f, 0]]; x1, y1 = uv[T[f, 1]]; x2, y2 = uv[T[f, 2]]; D = (x1-x0)*(y2-y0)-(x2-x0)*(y1-y0)
        if abs(D) < 1e-12: continue
        for py in range(max(int(min(y0, y1, y2)-1), 0), min(int(max(y0, y1, y2)+2), S)):
            for px in range(max(int(min(x0, x1, x2)-1), 0), min(int(max(x0, x1, x2)+2), S)):
                X = px+.5; Y = py+.5; b1 = ((X-x0)*(y2-y0)-(x2-x0)*(Y-y0))/D; b2 = ((x1-x0)*(Y-y0)-(X-x0)*(y1-y0))/D; b0 = 1-b1-b2; m = min(b0, b1, b2)
                if m >= -0.02 or (tri[py, px] < 0 and m > -0.6 and max(b0, b1, b2) < 1.6):
                    if tri[py, px] >= 0 and m < -0.02: continue
                    tri[py, px] = f; bc[py, px, 0] = b0; bc[py, px, 1] = b1; bc[py, px, 2] = b2
    return tri, bc

def dilate(img, mask, n=6):
    m = mask.copy()
    for _ in range(n):
        acc = np.zeros_like(img, dtype=F); w = np.zeros(m.shape, F)
        for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0)): s = np.roll(m, (dy, dx), (0, 1)); acc += np.roll(img, (dy, dx), (0, 1))*s[..., None]; w += s
        f = (~m) & (w > 0); img[f] = acc[f]/w[f][:, None]; m |= f
    return img
def enc(c): c = np.clip(c, 0, 1); return np.where(c <= .0031308, c*12.92, 1.055*c**(1/2.4)-.055)
def webp(a, q): b = io.BytesIO(); Image.fromarray((np.clip(a, 0, 1)*255+.5).astype(np.uint8)).save(b, 'WEBP', quality=q, method=5); return b.getvalue()

def build(layers, bones, out, size=1024, meta=None, gutter=2, orm_size=512, ao_dist=.09, verbose=True):
    """bones: list of (name, parent, xyz). Writes a single-primitive GLB."""
    t0 = time.time(); Vs, Ts, Ns, Ls = [], [], [], []; o = 0
    for li, L in enumerate(layers): V, T, N = extract(L); Vs.append(V); Ts.append(T+o); Ns.append(N); Ls.append(np.full(len(T), li)); o += len(V)
    V, T, N, FL = np.vstack(Vs), np.vstack(Ts), np.vstack(Ns), np.concatenate(Ls)
    at = xatlas.Atlas(); at.add_mesh(V, T.astype(np.uint32), N); co = xatlas.ChartOptions(); co.max_iterations = 2; co.max_cost = 4; po = xatlas.PackOptions(); po.resolution = size; po.padding = gutter; po.bilinear = True
    at.generate(co, po); vm, T2, uv = at[0]; W = max(at.width, at.height); uv = uv*np.array([at.width, at.height])/W
    features = None
    if any(hasattr(L, 'mesh') for L in layers):
        # UV1 carries the local coordinates of expressive patches. On the
        # rest of the body, y = 0 and x identifies the surface.
        fields = []
        for layer, vertices in zip(layers, Vs):
            if hasattr(layer, 'mesh'): fields.append(layer.mesh[3])
            else:
                tag = getattr(layer, 'region', 0)
                fields.append(np.tile([tag / 16, 0], (len(vertices), 1)))
        features = np.vstack(fields)[vm]
    V, N = V[vm], N[vm]; T = T2.astype(np.int64)
    tri, bc = raster((uv*size).astype(np.float64), T, size); my, mx = np.nonzero(tri >= 0); f = tri[my, mx]; b = bc[my, mx]; TT = T[f]
    P = (V[TT]*b[..., None]).sum(1).astype(F); Ng = (N[TT]*b[..., None]).sum(1); Ng /= np.linalg.norm(Ng, axis=1, keepdims=True)+1e-9
    lay = FL[f]; col = np.zeros((len(P), 3), F); nrm = Ng.copy().astype(F); orm = np.ones((len(P), 3), F)
    for li, L in enumerate(layers):
        s = np.nonzero(lay == li)[0]
        for k in range(0, len(s), 200000):
            q = s[k:k+200000]; p = P[q]; g = Ng[q].astype(F)
            if hasattr(L, 'mesh'):
                n = g
            else:
                for _ in range(2): p = p-g*np.clip(L.d(p), -L.voxel*2, L.voxel*2)[:, None]
                n = grad(L.d, p, .0009); bad = (n*g).sum(1) < .15; n[bad] = g[bad]; nrm[q] = n
            pid = L.ids(p); c = np.zeros((len(p), 3), F); r = np.zeros((len(p), 2), F)
            for i, part in enumerate(L.parts):
                m = pid == i
                if not m.any(): continue
                c[m] = part.color(p[m], n[m]) if callable(part.color) else srgb(part.color); rr = part.rough(p[m], n[m]) if callable(part.rough) else part.rough; r[m, 0] = rr; r[m, 1] = part.metal
            occ = np.zeros(len(p), F)
            for h, w in ((.012, .3), (.035, .35), (.08, .35)):
                pp = p+g*F(h); dd = np.minimum.reduce([X.d(pp) for X in layers if not hasattr(X, 'mesh') and (X.lo < pp.max(0)).all() and (X.hi > pp.min(0)).all()]); occ += w*np.clip(1-dd/h, 0, 1)
            a = 1-np.clip(occ, 0, 1)*.85*L.ao; tint = a[:, None]**np.array([.8, 1.0, 1.05], F); col[q] = c*tint; orm[q, 0] = a; orm[q, 1:] = r
    # tangent-space normals using the same derivative frame three.js reconstructs
    e1, e2 = V[T[:, 1]]-V[T[:, 0]], V[T[:, 2]]-V[T[:, 0]]; d1, d2 = uv[T[:, 1]]-uv[T[:, 0]], uv[T[:, 2]]-uv[T[:, 0]]; det = d1[:, 0]*d2[:, 1]-d2[:, 0]*d1[:, 1]; det = np.where(np.abs(det) < 1e-14, 1e-14, det)
    fn = np.cross(e1, e2); A2 = (fn**2).sum(1)[:, None]+1e-20; g0 = np.cross(e2, fn)/A2; g1 = np.cross(fn, e1)/A2
    gu = g0*d1[:, :1]+g1*d2[:, :1]; gv = g0*d1[:, 1:]+g1*d2[:, 1:]
    Tn, Bn = gu[f], gv[f]; Tn = Tn-Ng*(Tn*Ng).sum(1, keepdims=True); Bn = Bn-Ng*(Bn*Ng).sum(1, keepdims=True); sc = 1/np.sqrt(np.maximum((Tn**2).sum(1), (Bn**2).sum(1))+1e-20)[:, None]; Tn *= sc; Bn *= sc
    M = np.stack([Tn, Bn, Ng], -1); M[np.abs(np.linalg.det(M)) < .05] = np.eye(3); ts = np.linalg.solve(M, nrm[..., None].astype(float))[..., 0]; ts /= np.linalg.norm(ts, axis=1, keepdims=True)+1e-9; ts[:, 2] = np.maximum(ts[:, 2], .12)
    mask = tri >= 0
    def img(vals, bg): a = np.empty((size, size, 3), F); a[:] = bg; a[my, mx] = vals; return dilate(a, mask)
    base = webp(enc(img(col, col.mean(0))), 86); norm = webp(img(ts*.5+.5, (.5, .5, 1)), 84); oi = img(orm, (1, .8, 0)); k = size//orm_size; om = webp(oi.reshape(orm_size, k, orm_size, k, 3).mean((1, 3)), 72)
    # skin weights
    idx = {n: i for i, (n, _, _) in enumerate(bones)}; W4 = np.zeros((len(V), len(bones)), F); vl = np.zeros(len(V), int); vl[T.reshape(-1)] = np.repeat(FL, 3)
    for li, L in enumerate(layers):
        s = np.nonzero(vl == li)[0]; pid = L.ids(V[s])
        for i, part in enumerate(L.parts):
            m = s[pid == i]
            if not len(m): continue
            if isinstance(part.bind, str): W4[m, idx[part.bind]] = 1
            else:
                for n, w in part.bind(V[m]).items(): W4[m, idx[n]] += w
    J = np.argsort(-W4, 1)[:, :4]; Wt = np.take_along_axis(W4, J, 1); Wt = np.maximum(Wt, 0); Wt /= Wt.sum(1, keepdims=True)+1e-9; Wq = np.round(Wt*255).astype(int); Wq[:, 0] += 255-Wq.sum(1); J[Wq == 0] = 0
    write_glb(out, V, N, uv, T, J, Wq, bones, base, norm, om, meta or {}, features)
    if verbose: print(f'{out.split("/")[-1]:26s} {len(T):6d} tris {len(V):6d} verts  {(len(base)+len(norm)+len(om))//1024:4d} KB tex  {time.time()-t0:5.1f}s', flush=True)

def write_glb(out, V, N, uv, T, J, Wq, bones, base, norm, om, meta, features=None):
    if bones and len(bones) == 1: bones = None  # rigid props need no skin
    bins, views, acc = [], [], []; off = 0
    def view(b, target=None):
        nonlocal off
        pad = (-len(b)) % 4; bins.append(b+b'\0'*pad); w = {'buffer': 0, 'byteOffset': off, 'byteLength': len(b)}; off += len(b)+pad
        if target: w['target'] = target
        views.append(w); return len(views)-1
    def accessor(a, ct, ty, target=None, norm_=False, mm=False):
        d = {'bufferView': view(a.tobytes(), target), 'componentType': ct, 'count': len(a), 'type': ty}
        if norm_: d['normalized'] = True
        if mm: d['min'] = a.min(0).tolist(); d['max'] = a.max(0).tolist()
        acc.append(d); return len(acc)-1
    N8 = np.zeros((len(N), 4), np.int8); N8[:, :3] = np.round(N/(np.linalg.norm(N, axis=1, keepdims=True)+1e-9)*127); prim = {'attributes': {}, 'material': 0}
    prim['attributes']['POSITION'] = accessor(V.astype('<f4'), 5126, 'VEC3', 34962, mm=True); prim['attributes']['NORMAL'] = accessor(N8, 5120, 'VEC3', 34962, True); views[-1]['byteStride'] = 4
    prim['attributes']['TEXCOORD_0'] = accessor(np.round(np.clip(uv, 0, 1)*65535).astype('<u2'), 5123, 'VEC2', 34962, True)
    if features is not None:
        prim['attributes']['TEXCOORD_1'] = accessor(np.round(features*65535).astype('<u2'), 5123, 'VEC2', 34962, True)
    if bones: prim['attributes']['JOINTS_0'] = accessor(J.astype(np.uint8), 5121, 'VEC4', 34962); prim['attributes']['WEIGHTS_0'] = accessor(Wq.astype(np.uint8), 5121, 'VEC4', 34962, True)
    small = len(V) < 65536; prim['indices'] = accessor(T.reshape(-1).astype('<u2' if small else '<u4'), 5123 if small else 5125, 'SCALAR', 34963)
    g = {'asset': {'version': '2.0', 'generator': 'ocarina-engine sculpt'}, 'extensionsUsed': ['KHR_mesh_quantization', 'EXT_texture_webp'], 'extensionsRequired': ['KHR_mesh_quantization', 'EXT_texture_webp'], 'scene': 0, 'scenes': [{'nodes': [0]}], 'meshes': [{'primitives': [prim]}],
         'materials': [{'pbrMetallicRoughness': {'baseColorTexture': {'index': 0}, 'metallicRoughnessTexture': {'index': 2}}, 'normalTexture': {'index': 1}, 'occlusionTexture': {'index': 2}}],
         'images': [{'bufferView': view(b), 'mimeType': 'image/webp'} for b in (base, norm, om)], 'textures': [{'extensions': {'EXT_texture_webp': {'source': i}}, 'sampler': 0} for i in range(3)], 'samplers': [{'magFilter': 9729, 'minFilter': 9987}]}
    nodes = [{'name': 'mesh', 'mesh': 0}]
    if bones:
        names = [b[0] for b in bones]; pos = {b[0]: np.asarray(b[2], float) for b in bones}
        for n, p, x in bones: q = np.asarray(x, float)-(pos[p] if p else 0); nodes.append({'name': n, 'translation': [round(float(c), 5) for c in q]})
        for i, (n, p, _) in enumerate(bones):
            if p: nodes[1+names.index(p)].setdefault('children', []).append(i+1)
        ib = np.tile(np.eye(4), (len(bones), 1, 1));
        for i, (n, p, x) in enumerate(bones): ib[i, 3, :3] = -np.asarray(x, float)
        nodes[0]['skin'] = 0; g['skins'] = [{'joints': list(range(1, len(bones)+1)), 'inverseBindMatrices': accessor(ib.reshape(-1, 16).astype('<f4'), 5126, 'MAT4')}]; g['scenes'][0]['nodes'] = [0]+[i+1 for i, b in enumerate(bones) if not b[1]]
    g['nodes'] = nodes; g['extras'] = meta; g['accessors'] = acc; g['bufferViews'] = views; g['buffers'] = [{'byteLength': off}]
    js = json.dumps(g, separators=(',', ':')).encode(); js += b' '*((-len(js)) % 4); bb = b''.join(bins)
    with open(out, 'wb') as fh: fh.write(struct.pack('<III', 0x46546C67, 2, 12+8+len(js)+8+len(bb))+struct.pack('<II', len(js), 0x4E4F534A)+js+struct.pack('<II', len(bb), 0x004E4942)+bb)
