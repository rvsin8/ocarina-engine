#!/usr/bin/env python3
"""Turn map captures of Karwal into metric vectors. The captures are not in the repository (see docs/KARWAL_GEODATA.md).

  extract.py <folder with presence.png height.png> <out.json>

Local frame: metres east (+x) and north (+y) of ORIGIN. Web Mercator captures are north-up, so grid north is true north.
Only coloured data pixels of Google's Open Buildings 2.5D layer (CC BY 4.0) are read; the grey basemap under it is discarded.
"""
import json, math, sys
import cv2, numpy as np
from scipy import ndimage as nd
from skimage.feature import peak_local_max
from skimage.segmentation import watershed

ORIGIN = (32.0542, 75.4945)
SHOT = 1394 / 1600                                   # image pixels per CSS pixel
def scale(z): return 156543.03392 * math.cos(math.radians(ORIGIN[0])) / 2 ** z / SHOT
S18, S17 = scale(18), scale(17)
def local(lat, lon): return ((lon - ORIGIN[1]) * 111319.49 * math.cos(math.radians(ORIGIN[0])), (lat - ORIGIN[0]) * 110900.0)

# OpenStreetMap ways (ODbL), digitised from the published map at zoom 18 and 17. Pixels of the capture.
C18, C17 = (697, 456), (697, 456)
O17 = local(32.0502, 75.4970)
p18 = lambda q: [(round((x - C18[0]) * S18, 1), round(-(y - C18[1]) * S18, 1)) for x, y in q]
p17 = lambda q: [(round((x - C17[0]) * S17 + O17[0], 1), round(-(y - C17[1]) * S17 + O17[1], 1)) for x, y in q]
WAYS = {
  'main-road':   ('tertiary', 6.0, p17([(70, 858), (100, 845), (155, 824), (205, 801), (241, 777), (265, 751), (298, 681), (356, 535)]) + p18([(640, 864), (808, 480), (878, 382), (947, 311), (1096, 186), (1250, 48)])),
  'north-lane':  ('lane', 4.0, p18([(514, 180), (529, 311), (537, 321), (750, 325), (913, 333), (921, 334)])),
  'west-lane':   ('lane', 4.0, p18([(461, 341), (464, 411), (465, 492), (454, 605), (454, 637)])),
  'south-lane':  ('lane', 4.0, p18([(454, 637), (681, 647), (723, 558), (761, 492), (794, 497)])),
  'inner-galli': ('galli', 2.6, p18([(464, 412), (513, 412), (517, 403), (577, 425), (636, 447), (678, 475), (717, 493), (724, 487), (761, 493)])),
  'cross-galli': ('galli', 2.6, p18([(607, 324), (591, 386), (577, 425)])),
  'canal-lane':  ('lane', 3.6, p17([(532, 146), (632, 299), (835, 299), (904, 302), (944, 301)])),
  'canal-road':  ('lane', 4.0, p17([(1317, 319), (1238, 319), (1182, 324), (1126, 336), (940, 392), (858, 423), (842, 423), (745, 450), (663, 477), (629, 498), (595, 528), (543, 588), (490, 660), (451, 708), (376, 794), (354, 813), (270, 855)])),
  'north-path':  ('path', 1.4, p18([(514, 180), (511, 140), (503, 48)])),
  'talibpur-road': ('tertiary', 6.0, [(321, 237), (481, 381), (511, 390), (555, 472), (709, 637)]),   # zoom 16, so +-2.5 m
  'west-path':   ('path', 1.4, p18([(454, 608), (265, 602), (0, 600)])),
}
CANAL = p17([(1394, 309), (1264, 301), (1173, 311), (1000, 362), (872, 406), (720, 447), (655, 471), (594, 520), (550, 570), (487, 640), (407, 738), (345, 804), (316, 826), (254, 853), (200, 864)])
SCHOOL = local(32.05310249, 75.49344826)             # DIGIPIN C4M3MJ5CCP from the school's public record, +-1.9 m cell

def clear(b, gap=.35):
  """Cut a fitted rectangle back wherever it leans over a documented lane, losing as little of it as possible."""
  b = dict(b); c, s = math.cos(b['a']), math.sin(b['a'])
  for _ in range(24):
    worst = None
    for kind, w, pts in WAYS.values():
      if kind == 'path': continue
      r = w / 2 + gap
      for (ax, ay), (bx, by) in zip(pts, pts[1:]):
        n = max(1, int(math.dist((ax, ay), (bx, by)) / .5))
        for i in range(n + 1):
          x, y = ax + (bx - ax) * i / n - b['x'], ay + (by - ay) * i / n - b['y']; u, v = x * c + y * s, -x * s + y * c
          for cut, side, ax_ in ((b['w'] / 2 + r - abs(u), math.copysign(1, u), 'w'), (b['d'] / 2 + r - abs(v), math.copysign(1, v), 'd')):
            if abs(u) < b['w'] / 2 + r and abs(v) < b['d'] / 2 + r:
              loss = cut * (b['d'] if ax_ == 'w' else b['w'])
              other = (b['d'] / 2 + r - abs(v)) * b['w'] if ax_ == 'w' else (b['w'] / 2 + r - abs(u)) * b['d']
              if loss <= other and (worst is None or loss > worst[0]): worst = (loss, cut, side, ax_)
    if not worst: break
    _, cut, side, ax_ = worst; cut += .02; b[ax_] -= cut
    if ax_ == 'w': b['x'] -= side * cut / 2 * c; b['y'] -= side * cut / 2 * s
    else: b['x'] += side * cut / 2 * s; b['y'] -= side * cut / 2 * c
  return None if min(b['w'], b['d']) < 2.2 else {k: round(v, 3 if k == 'a' else 2) for k, v in b.items()}

def main(src, out):
  im = cv2.imread(src + '/presence.png'); hi = cv2.imread(src + '/height.png'); k = im.shape[1] / 1394
  cx, cy = 650 * SHOT * k, (70 + 992) / 2 * SHOT * k; m = S18 / k      # centre of the map panel
  hsv = cv2.cvtColor(im, cv2.COLOR_BGR2HSV); data = (hsv[..., 1] > 110) & (hsv[..., 2] > 60)
  ui = np.zeros(data.shape, bool); ui[: int(100 * k)] = True; ui[:, int(1131 * k):] = True; ui[int(800 * k):, int(320 * k): int(812 * k)] = True; ui[: int(180 * k), : int(36 * k)] = True; ui[int(845 * k):] = True; ui[: int(135 * k), int(1098 * k):] = True
  data &= ~ui
  ramp = cv2.applyColorMap(np.arange(256, dtype=np.uint8)[None], cv2.COLORMAP_VIRIDIS)[0].astype(int)
  px = im[data].astype(int); val = np.zeros(data.shape); val[data] = np.concatenate([np.abs(c[:, None] - ramp[None]).sum(-1).argmin(1) for c in np.array_split(px, 60)]) / 255
  mask = nd.binary_opening(val > 0.42, iterations=2)
  # Lanes that OSM documents stay open whatever the 4 m building raster smears over them.
  road = np.zeros(mask.shape, np.uint8); P = lambda e, n: (int(round(cx + e / m)), int(round(cy - n / m)))
  for kind, w, pts in WAYS.values():
    if kind != 'path': cv2.polylines(road, [np.array([P(*q) for q in pts])], False, 1, max(1, int(round((w + 0.8) / m))))
  open_ = mask & (road == 0)
  smooth = nd.gaussian_filter(np.where(open_, val, 0), 2.2); pk = peak_local_max(smooth, min_distance=int(4.6 / m), labels=open_.astype(int), exclude_border=False)
  mk = np.zeros(mask.shape, int); mk[tuple(pk.T)] = np.arange(1, len(pk) + 1); lab = watershed(-smooth, mk, mask=open_)
  leg = hi[int(808 * k), int(964 * k): int(1110 * k)].astype(int); B, got = [], np.zeros(mask.shape, np.uint8)
  for i in range(1, lab.max() + 1):
    q = lab == i; area = q.sum() * m * m
    if area < 14: continue
    ys, xs = np.nonzero(q); (rx, ry), (w, h), a = cv2.minAreaRect(np.stack([xs, ys], 1).astype(np.float32)); f = math.sqrt(min(1, q.sum() / max(1, w * h))); w, h = w * f, h * f
    hp = hi[ys, xs].astype(int); hp = hp[(hp.max(1) - hp.min(1)) > 40]
    tall = float(np.median(np.abs(hp[:, None] - leg[None]).sum(-1).argmin(1)) / len(leg) * 30) if len(hp) else 3.2
    box = cv2.boxPoints(((rx, ry), (w, h), a)); cv2.fillPoly(got, [np.round(box).astype(int)], 1)
    B.append(dict(x=round((rx - cx) * m, 1), y=round(-(ry - cy) * m, 1), w=round(w * m, 1), d=round(h * m, 1), a=round(-math.radians(a), 3), h=round(min(9.5, max(2.8, tall)), 1), c=round(float(val[q].mean()), 2)))
  raw = got.copy(); B = [q for q in (clear(b) for b in B) if q]; got[:] = 0
  for b in B: cv2.fillPoly(got, [np.round(cv2.boxPoints((P(b['x'], b['y']), (b['w'] / m, b['d'] / m), -math.degrees(b['a'])))).astype(int)], 1)
  hull = nd.binary_closing(np.pad(mask, 60), iterations=int(11 / m))[60:-60, 60:-60]; cs, _ = cv2.findContours(hull.astype(np.uint8), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE); big = max(cs, key=cv2.contourArea)
  edge = [(round((x - cx) * m, 1), round(-(y - cy) * m, 1)) for x, y in cv2.approxPolyDP(big, 3.5 / m, True)[:, 0]]; print('settled area ha', round(cv2.contourArea(big) * m * m / 1e4, 2), 'boundary points', len(edge), 'rect IoU before lane trim', round((raw & mask).sum() / (raw | mask).sum(), 3))
  I = (got & mask).sum(); U = (got | mask).sum(); print('buildings', len(B), 'mask m2', round(mask.sum() * m * m), 'rect m2', round(got.sum() * m * m), 'IoU', round(I / U, 3), 'heights', np.percentile([b['h'] for b in B], [5, 50, 95]))
  near = min(B, key=lambda b: math.hypot(b['x'] - SCHOOL[0], b['y'] - SCHOOL[1])); print('school DIGIPIN', SCHOOL, 'nearest building', near)
  f = open(out, 'w'); dump = lambda v: json.dumps(v, separators=(',', ':'))
  f.write('{"origin":%s,\n"ways":{\n%s},\n"canal":%s,\n"school":%s,\n"edge":%s,\n"buildings":[\n%s]}\n' % (dump(ORIGIN), ',\n'.join('"%s":%s' % (k, dump(dict(kind=v[0], w=v[1], pts=v[2]))) for k, v in WAYS.items()), dump(CANAL), dump([round(v, 1) for v in SCHOOL]), dump(edge), ',\n'.join(dump([b[k] for k in 'xywdahc']) for b in B))); f.close()
  np.savez_compressed(src + '/mask.npz', mask=mask, cx=cx, cy=cy, m=m)
  vis = np.zeros((*mask.shape, 3), np.uint8); vis[mask] = (70, 70, 70)
  for b in B:
    c = cv2.boxPoints((P(b['x'], b['y']), (b['w'] / m, b['d'] / m), -math.degrees(b['a']))); cv2.polylines(vis, [np.round(c).astype(int)], True, (80, 200, 255), 1)
  for kind, w, pts in WAYS.values(): cv2.polylines(vis, [np.array([P(*q) for q in pts])], False, (255, 160, 60) if kind != 'galli' else (120, 255, 120), 2)
  cv2.circle(vis, P(*SCHOOL), 7, (60, 60, 255), 2); cv2.imwrite(src + '/vis.png', vis[int(60 * k):int(864 * k), : int(1133 * k)])
if __name__ == '__main__': main(sys.argv[1], sys.argv[2])
