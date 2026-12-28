#!/usr/bin/env python3
"""figure.py <grid.bin> <compare.json> <out.png> [mask.npz]    Draws the probed game world with the survey laid over it."""
import json, math, sys
import cv2, numpy as np
raw = open(sys.argv[1], 'rb').read(); w, h = np.frombuffer(raw[:8], np.int32); grid = np.frombuffer(raw[8:], np.uint8).reshape(h, w); cmp_ = json.load(open(sys.argv[2])); d = json.load(open('packages/world/karwal/karwal.json'))
B, S = cmp_['bounds'], 6; step = cmp_['step']; px = int(S * step); H, W = h * px, w * px
g = cv2.resize(grid, (W, H), interpolation=cv2.INTER_NEAREST); im = np.zeros((H, W, 3), np.uint8); im[:] = (214, 228, 236)
tree = g == 255; t = g.astype(np.float32) / 20; low = (~tree) & (t <= 1.2) & (t > .3); hi = (~tree) & (t > 1.2)
shade = np.clip(1 - (t - 1.2) / 9, .35, 1)[..., None]; im[low] = (176, 196, 210); im[hi] = (np.array([96, 128, 176]) * shade)[hi].astype(np.uint8); im[tree] = (120, 170, 128)
P = lambda e, n: (int(round((e - B['W']) * S)), int(round((B['N'] - n) * S)))
src = 'none'
if len(sys.argv) > 4:
    z = np.load(sys.argv[4]); m, cx, cy, k = z['mask'], float(z['cx']), float(z['cy']), float(z['m']); A = np.float32([[S * k, 0, (-cx * k - B['W']) * S], [0, S * k, (B['N'] - cy * k) * S]]); big = cv2.warpAffine(m.astype(np.uint8) * 255, A, (W, H)); edge = cv2.findContours(cv2.threshold(big, 127, 255, 0)[1], cv2.RETR_LIST, cv2.CHAIN_APPROX_NONE)[0]; cv2.drawContours(im, edge, -1, (180, 60, 160), 1, cv2.LINE_AA)
for e, n, bw, bd, a, *_ in d['buildings']:
    c, s = math.cos(a), math.sin(a); q = [P(e + x * bw / 2 * c - y * bd / 2 * s, n + x * bw / 2 * s + y * bd / 2 * c) for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1))]; cv2.polylines(im, [np.array(q)], True, (30, 40, 60), 1, cv2.LINE_AA)
for k, v in d['ways'].items(): cv2.polylines(im, [np.array([P(*q) for q in v['pts']])], False, (30, 110, 230) if v['kind'] in ('tertiary', 'lane') else (40, 160, 220), 2, cv2.LINE_AA)
cv2.polylines(im, [np.array([P(*q) for q in d['edge']])], True, (150, 150, 150), 1, cv2.LINE_AA); x, y = P(*d['school']); cv2.circle(im, (x, y), 9, (40, 40, 220), 2, cv2.LINE_AA)
T = lambda s, p, k=.55, c=(30, 30, 40): cv2.putText(im, s, p, cv2.FONT_HERSHEY_SIMPLEX, k, c, 1, cv2.LINE_AA)
T('school (DIGIPIN)', (x + 14, y + 5)); cv2.line(im, (30, H - 36), (30 + 50 * S, H - 36), (30, 30, 40), 3); T('50 m', (30, H - 46)); cv2.arrowedLine(im, (W - 40, 90), (W - 40, 30), (30, 30, 40), 2, cv2.LINE_AA, tipLength=.25); T('true N', (W - 70, 112))
f = cmp_['footprints']; T(f"Filled: roofs met by probes dropped into the running game, every {step} m.  Dark outline: fitted footprint.  Purple: open building raster.  Orange: OpenStreetMap line.", (30, 26), .5); T(f"{f['standing']} of {f['surveyed']} footprints stand as houses, 1 is the family courtyard.  Built against fitted outlines: IoU {f['iou']}", (30, 48), .5)
cv2.imwrite(sys.argv[3], im)
