"""Signed-distance sculpting primitives. Points are (N,3) float32 in metres; everything returns float32 (N,)."""
import numpy as np
from numba import njit, prange
F = np.float32
opt = dict(fastmath=True, cache=True)

def v(*a): return np.array(a, dtype=F)
def rot(rx=0, ry=0, rz=0):
    """Rotation matrix from degrees, applied Z then X then Y."""
    x, y, z = np.radians([rx, ry, rz]); cx, sx, cy, sy, cz, sz = np.cos(x), np.sin(x), np.cos(y), np.sin(y), np.cos(z), np.sin(z)
    Rx = np.array([[1, 0, 0], [0, cx, -sx], [0, sx, cx]]); Ry = np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]]); Rz = np.array([[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]])
    return (Ry @ Rx @ Rz).astype(F)
I3 = np.eye(3, dtype=F)

@njit(**opt)
def _ell(P, c, r, R):
    n = P.shape[0]; o = np.empty(n, np.float32); m = min(r[0], r[1], r[2])
    for i in range(n):
        x = P[i, 0] - c[0]; y = P[i, 1] - c[1]; z = P[i, 2] - c[2]
        a = (R[0, 0]*x + R[1, 0]*y + R[2, 0]*z); b = (R[0, 1]*x + R[1, 1]*y + R[2, 1]*z); d = (R[0, 2]*x + R[1, 2]*y + R[2, 2]*z)
        k0 = np.sqrt((a/r[0])**2 + (b/r[1])**2 + (d/r[2])**2); k1 = np.sqrt((a/r[0]**2)**2 + (b/r[1]**2)**2 + (d/r[2]**2)**2)
        o[i] = k0*(k0-1.0)/k1 if k1 > 1e-9 else -m
    return o
def ell(P, c, r, R=I3): return _ell(P, np.asarray(c, F), np.asarray(r, F), R)
def sph(P, c, r): d = P - np.asarray(c, F); return np.sqrt((d*d).sum(1)) - F(r)

@njit(**opt)
def _cap(P, a, b, r1, r2):
    n = P.shape[0]; o = np.empty(n, np.float32); bx = b[0]-a[0]; by = b[1]-a[1]; bz = b[2]-a[2]; L = bx*bx+by*by+bz*bz
    for i in range(n):
        x = P[i, 0]-a[0]; y = P[i, 1]-a[1]; z = P[i, 2]-a[2]; t = (x*bx+y*by+z*bz)/L if L > 0 else 0.0
        t = 0.0 if t < 0 else (1.0 if t > 1 else t); x -= bx*t; y -= by*t; z -= bz*t; o[i] = np.sqrt(x*x+y*y+z*z) - (r1+(r2-r1)*t)
    return o
def cap(P, a, b, r1, r2=None): return _cap(P, np.asarray(a, F), np.asarray(b, F), F(r1), F(r1 if r2 is None else r2))

@njit(**opt)
def _chain(P, pts, rad, k, flat):
    """Smooth chain of round cones; `flat` squashes the profile along a normal axis (nx,ny,nz,scale)."""
    n = P.shape[0]; o = np.empty(n, np.float32); T = np.empty(n, np.float32); m = pts.shape[0]
    for i in range(n):
        best = 1e9; bt = 0.0
        for j in range(m-1):
            bx = pts[j+1, 0]-pts[j, 0]; by = pts[j+1, 1]-pts[j, 1]; bz = pts[j+1, 2]-pts[j, 2]; L = bx*bx+by*by+bz*bz
            x = P[i, 0]-pts[j, 0]; y = P[i, 1]-pts[j, 1]; z = P[i, 2]-pts[j, 2]; t = (x*bx+y*by+z*bz)/L
            t = 0.0 if t < 0 else (1.0 if t > 1 else t); x -= bx*t; y -= by*t; z -= bz*t
            if flat[3] != 1.0:
                h = x*flat[0]+y*flat[1]+z*flat[2]; s = 1.0/flat[3]-1.0; x += flat[0]*h*s; y += flat[1]*h*s; z += flat[2]*h*s
            d = np.sqrt(x*x+y*y+z*z) - (rad[j]+(rad[j+1]-rad[j])*t)
            if flat[3] != 1.0: d *= flat[3] if flat[3] > 0.5 else 0.5
            if d < best: bt = (j+t)/(m-1)
            if k > 0:
                h2 = max(k-abs(best-d), 0.0)/k; best = min(best, d)-h2*h2*k*0.25
            elif d < best: best = d
        o[i] = best; T[i] = bt
    return o, T
def chain(P, pts, rad, k=0.0, flat=(0, 0, 1, 1), want_t=False):
    pts = np.asarray(pts, F); rad = np.full(len(pts), rad, F) if np.isscalar(rad) else np.asarray(rad, F)
    d, t = _chain(P, pts, rad, F(k), np.asarray(flat, F)); return (d, t) if want_t else d

def curve(pts, n=16):
    """Catmull-Rom resample of a control polyline."""
    p = np.asarray(pts, float); p = np.vstack([2*p[0]-p[1], p, 2*p[-1]-p[-2]]); out = []
    for t in np.linspace(0, len(p)-3-1e-6, n):
        i = int(t); f = t-i; a, b, c, d = p[i:i+4]; out.append(0.5*((2*b)+(c-a)*f+(2*a-5*b+4*c-d)*f*f+(3*b-a-3*c+d)*f**3))
    return np.array(out, F)

@njit(**opt)
def _box(P, c, h, r, R):
    n = P.shape[0]; o = np.empty(n, np.float32)
    for i in range(n):
        x = P[i, 0]-c[0]; y = P[i, 1]-c[1]; z = P[i, 2]-c[2]
        a = abs(R[0, 0]*x+R[1, 0]*y+R[2, 0]*z)-h[0]+r; b = abs(R[0, 1]*x+R[1, 1]*y+R[2, 1]*z)-h[1]+r; d = abs(R[0, 2]*x+R[1, 2]*y+R[2, 2]*z)-h[2]+r
        o[i] = np.sqrt(max(a, 0)**2+max(b, 0)**2+max(d, 0)**2)+min(max(a, max(b, d)), 0.0)-r
    return o
def box(P, c, h, r=0.0, R=I3): return _box(P, np.asarray(c, F), np.asarray(h, F), F(r), R)
def torus(P, c, R0, r, R=I3, sy=1.0):
    q = (P-np.asarray(c, F)) @ R; return np.sqrt((np.sqrt(q[:, 0]**2+(q[:, 2]/sy)**2)-R0)**2+q[:, 1]**2).astype(F)-F(r)

@njit(**opt)
def _loft(P, ys, rx, rz, cx, cz, sq, cap_r):
    """Vertical tube with interpolated elliptical sections. sq > 0 squares the section off."""
    n = P.shape[0]; o = np.empty(n, np.float32); m = ys.shape[0]
    for i in range(n):
        y = P[i, 1]; yc = min(max(y, ys[0]), ys[m-1]); j = 0
        while j < m-2 and yc > ys[j+1]: j += 1
        t = (yc-ys[j])/(ys[j+1]-ys[j]); a0 = max(j-1, 0); a3 = min(j+2, m-1)
        def_ = np.zeros(4)
        for q in range(4):
            A = rx if q == 0 else (rz if q == 1 else (cx if q == 2 else cz))
            h = ys[j+1]-ys[j]; s = (A[j+1]-A[j])/h
            m0 = s if j == 0 else (A[j+1]-A[a0])/(ys[j+1]-ys[a0]); m1 = s if j == m-2 else (A[a3]-A[j])/(ys[a3]-ys[j])
            t2 = t*t; t3 = t2*t; def_[q] = (2*t3-3*t2+1)*A[j]+(t3-2*t2+t)*h*m0+(-2*t3+3*t2)*A[j+1]+(t3-t2)*h*m1
        x = P[i, 0]-def_[2]; z = P[i, 2]-def_[3]; ex = max(def_[0], 1e-4); ez = max(def_[1], 1e-4)
        if sq > 0:
            u = abs(x)/ex; w = abs(z)/ez; p = 2.0+sq; k0 = (u**p+w**p)**(1/p); lat = (k0-1)*min(ex, ez)
        else:
            k0 = np.sqrt((x/ex)**2+(z/ez)**2); k1 = np.sqrt((x/ex**2)**2+(z/ez**2)**2); lat = k0*(k0-1)/k1 if k1 > 1e-9 else -min(ex, ez)
        dy = max(y-ys[m-1], ys[0]-y)
        a = lat+cap_r; b = dy+cap_r
        o[i] = 0.9*(np.sqrt(max(a, 0.0)**2+max(b, 0.0)**2)+min(max(a, b), 0.0)-cap_r)
    return o
def loft(P, rows, sq=0.0, cap_r=0.01):
    """rows: [y, rx, rz, cz=0, cx=0] sorted by y."""
    r = np.array([(list(q)+[0, 0])[:5] for q in sorted(rows, key=lambda q: q[0])], dtype=F); return _loft(P, r[:, 0], r[:, 1], r[:, 2], r[:, 4], r[:, 3], F(sq), F(cap_r))

def smin(a, b, k):
    if k <= 0: return np.minimum(a, b)
    h = np.maximum(k-np.abs(a-b), 0)/k; return np.minimum(a, b)-h*h*k*F(0.25)
def smax(a, b, k): return -smin(-a, -b, k)
def plane(P, n, d): n = np.asarray(n, F); n = n/np.linalg.norm(n); return P @ n - F(d)
def ss(a, b, x): t = np.clip((x-a)/(b-a), 0, 1); return t*t*(3-2*t)
def gauss(P, c, r): d = (P-np.asarray(c, F))/np.asarray(r, F); return np.exp(-(d*d).sum(1))

@njit(**opt)
def _hash(x, y, z):
    h = (x*374761393+y*668265263+z*2147483647) & 0xffffffff; h = ((h ^ (h >> 13))*1274126177) & 0xffffffff; return ((h ^ (h >> 16)) & 0xffff)/65535.0
@njit(**opt)
def _noise(P, sx, sy, sz, off):
    n = P.shape[0]; o = np.empty(n, np.float32)
    for i in range(n):
        x = P[i, 0]*sx+off; y = P[i, 1]*sy+off*1.7; z = P[i, 2]*sz+off*0.3; ix = int(np.floor(x)); iy = int(np.floor(y)); iz = int(np.floor(z)); fx = x-ix; fy = y-iy; fz = z-iz
        fx = fx*fx*(3-2*fx); fy = fy*fy*(3-2*fy); fz = fz*fz*(3-2*fz); r = 0.0
        for a in range(2):
            for b in range(2):
                for c in range(2): r += (fx if a else 1-fx)*(fy if b else 1-fy)*(fz if c else 1-fz)*_hash(ix+a, iy+b, iz+c)
        o[i] = r*2-1
    return o
def noise(P, s, off=0.0): sx, sy, sz = (s, s, s) if np.isscalar(s) else s; return _noise(P, F(sx), F(sy), F(sz), F(off+100.5))
def fbm(P, s, oct=3, off=0.0):
    r = 0; a = 1.0; s = np.array([s]*3 if np.isscalar(s) else s, float)
    for i in range(oct): r = r+a*noise(P, tuple(s), off+i*7.3); a *= .5; s = s*2.03
    return r/(2-2**(1-oct))
def ridge(P, s, off=0.0): return 1-np.abs(noise(P, s, off))*2

def srgb(h):
    """#rrggbb → linear rgb."""
    if not isinstance(h, str): return np.asarray(h, F)
    c = np.array([int(h[i:i+2], 16)/255 for i in (1, 3, 5)]); return np.where(c <= .04045, c/12.92, ((c+.055)/1.055)**2.4).astype(F)
def mix(a, b, t): t = np.asarray(t, F); return a*(1-t[:, None])+b*t[:, None]
