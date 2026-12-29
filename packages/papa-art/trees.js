import * as T from 'three';
import { look, patch } from '@engine/rendering/look';

// The trees of a Punjabi canal village. Every species shares one painted atlas and one
// material, so a whole grove is a handful of instanced draws. Shapes grow from branches,
// not from spheres: the gaps between the clumps are what make each one recognisable.
const TAU = Math.PI * 2;
const { sin, cos, sqrt, min, max, hypot } = Math;
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const UP = V(0, 1, 0);
const clamp = (x, a = 0, b = 1) => min(b, max(a, x));

export function seeded(n) {
  let s = n >>> 0;
  const f = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  f.range = (a, b) => a + (b - a) * f();
  f.pick = list => list[Math.floor(f() * list.length)];
  return f;
}

// ---------------------------------------------------------------- atlas
// Twelve cells, four across. Each holds one spray: the twig enters at the bottom centre and
// grows upward, so a card can be planted at the end of a branch and still make sense.
export const CELLS = { tahli: 0, neem: 1, kikar: 2, safeda: 3, bohr: 4, kachnar: 5, khajoor: 6, kanh: 7, genda: 8, sarson: 9, doob: 10, ghaa: 11 };
const COLS = 4, ROWS = 3, PAD = .012;
const cellUV = (id, u, v) => {
  const n = CELLS[id], x = n % COLS, y = Math.floor(n / COLS);
  return [(x + PAD + u * (1 - 2 * PAD)) / COLS, 1 - (y + 1 - PAD - v * (1 - 2 * PAD)) / ROWS];
};
// The lower corner of the leaf atlas is solid white. Give every side of a
// limb a small patch there. Sampling a single point across the whole limb
// can produce non-finite values with anisotropic filtering and HDR bloom.
// Keep u + v below the wood threshold in treeMaterial.
const woodUV = (u, v) => [.0018 + .0018 * u, .0018 + .0018 * v];

/** A single leaf: two halves of slightly different green and a pale midrib. */
function leaf(g, x, y, angle, length, width, tones, tip = .34) {
  g.save(); g.translate(x, y); g.rotate(angle);
  const half = side => {
    g.beginPath(); g.moveTo(0, 0);
    g.bezierCurveTo(side * width * .62, -length * .10, side * width * .60, -length * (1 - tip), 0, -length);
    g.quadraticCurveTo(side * width * .02, -length * .5, 0, 0);
    g.fill();
  };
  g.fillStyle = tones[0]; half(-1);
  g.fillStyle = tones[1]; half(1);
  if (tones[2]) { g.strokeStyle = tones[2]; g.lineWidth = max(1, width * .075); g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -length * .84); g.stroke(); }
  g.restore();
}
const stroke = (g, colour, width, points) => {
  g.strokeStyle = colour; g.lineWidth = width; g.lineCap = 'round'; g.lineJoin = 'round';
  g.beginPath(); g.moveTo(...points[0]);
  for (let i = 1; i < points.length; i++) {
    const [a, b] = [points[i], points[i + 1]];
    if (b) g.quadraticCurveTo(a[0], a[1], (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); else g.lineTo(...a);
  }
  g.stroke();
};

const PAINT = {
  // Shisham: round leaflets with a drawn-out tip, alternating along a zigzag twig.
  tahli(g, r, S) {
    const tones = [['#5d7a2c', '#7d9a3b', '#b3bf66'], ['#4b6a27', '#698834', '#9fb058'], ['#8a9a37', '#adb44a', '#d8d083'], ['#3f5c25', '#56762e', '#8ba04e']];
    for (let b = 0; b < 9; b++) {
      const lean = (b - 4) / 4, end = [S * (.5 + .43 * lean + r.range(-.03, .03)), S * (.07 + .28 * Math.abs(lean) + r.range(0, .09))];
      const start = [S * .5, S * .985], knee = [S * (.5 + .19 * lean), S * (.62 + .06 * r())], steps = 9;
      stroke(g, '#5b4a32', S * .008, [start, knee, end]);
      for (let i = 1; i <= steps; i++) {
        const t = i / steps, x = (1 - t) ** 2 * start[0] + 2 * t * (1 - t) * knee[0] + t * t * end[0], y = (1 - t) ** 2 * start[1] + 2 * t * (1 - t) * knee[1] + t * t * end[1];
        const side = i % 2 ? 1 : -1, out = lean * .9 + side * r.range(.55, 1.15);
        for (const k of i === steps ? [-.55, 0, .55] : [-.35, .35]) leaf(g, x, y, out + k + r.range(-.2, .2), S * r.range(.062, .084), S * r.range(.052, .068), r.pick(tones), .22);
      }
    }
  },
  // Neem: long pinnate leaves, each a row of narrow curved leaflets.
  neem(g, r, S) {
    const tones = [['#35581f', '#4d742a', '#89a052'], ['#42672a', '#5d8636', '#9cb163'], ['#2c4a1d', '#3f6325', '#738c44'], ['#6d8c35', '#88a544', '#bccb74']];
    for (let b = 0; b < 9; b++) {
      const a = (b - 4) * .30 + r.range(-.07, .07), L = S * r.range(.60, .84) * (1 - .10 * Math.abs(b - 4) / 4), n = 8;
      const at = t => [S * .5 + sin(a + .35 * t * Math.sign(a || 1)) * L * t, S * .97 - cos(a + .35 * t * Math.sign(a || 1)) * L * t];
      stroke(g, '#5c6a31', S * .0055, [at(0), at(.5), at(1)]);
      for (let i = 1; i <= n; i++) for (const side of [-1, 1]) {
        const [x, y] = at(.18 + .82 * i / n), dir = a + .35 * (i / n) * Math.sign(a || 1);
        leaf(g, x, y, dir + side * (1.02 - .055 * i), S * r.range(.095, .122) * (1 - .35 * (i / n) ** 3), S * .042, r.pick(tones), .5);
      }
    }
  },
  // Kikar: feathered fronds fine enough to let the sky through, with yellow puff flowers.
  kikar(g, r, S) {
    const greens = ['#5d7034', '#748641', '#48592a', '#8c9a50'];
    for (let b = 0; b < 11; b++) {
      const a = (b - 5) * .255 + r.range(-.08, .08), L = S * r.range(.50, .86), start = [S * .5, S * .98];
      const at = t => [start[0] + sin(a) * L * t + sin(t * 3 + b) * S * .012, start[1] - cos(a) * L * t];
      stroke(g, '#4b4030', S * .0065, [at(0), at(.5), at(1)]);
      for (let i = 2; i <= 9; i++) for (const side of [-1, 1]) {
        const [x, y] = at(i / 9), dir = a + side * r.range(.75, 1.15), l = S * r.range(.085, .125), c = r.pick(greens);
        g.strokeStyle = c; g.lineWidth = S * .0052; g.lineCap = 'round';
        for (let k = 1; k <= 8; k++) {
          const px = x + sin(dir) * l * k / 8, py = y - cos(dir) * l * k / 8, w = S * .021 * (1.05 - k / 12);
          g.beginPath(); g.moveTo(px - cos(dir) * w, py - sin(dir) * w); g.lineTo(px + cos(dir) * w, py + sin(dir) * w); g.stroke();
        }
      }
      if (b % 3 === 1) for (let k = 0; k < 3; k++) {
        const [x, y] = at(r.range(.45, .95));
        g.fillStyle = '#d99b16'; g.beginPath(); g.arc(x, y, S * .0165, 0, TAU); g.fill();
        g.fillStyle = '#f5c832'; g.beginPath(); g.arc(x - S * .003, y - S * .004, S * .0115, 0, TAU); g.fill();
      }
    }
  },
  // Safeda: sickle leaves hanging straight down from a thin ascending twig.
  safeda(g, r, S) {
    const tones = [['#6c8566', '#8aa07c', '#b8c4a0'], ['#59735a', '#75906c', '#a5b590'], ['#879c74', '#a6b588', '#cdd3ab'], ['#4a6350', '#627d62', '#8fa384']];
    for (let b = 0; b < 6; b++) {
      const lean = (b - 2.5) / 2.5, end = [S * (.5 + .36 * lean), S * r.range(.05, .26)], start = [S * .5, S * .98];
      const at = t => [start[0] + (end[0] - start[0]) * t ** 1.3, start[1] + (end[1] - start[1]) * t];
      stroke(g, '#80745c', S * .006, [at(0), at(.5), at(1)]);
      for (let i = 2; i <= 10; i++) {
        const [x, y] = at(i / 10);
        leaf(g, x, y, Math.PI + r.range(-.42, .42) - .16 * lean, S * r.range(.15, .23), S * r.range(.026, .036), r.pick(tones), .62);
      }
    }
  },
  // Bohr: broad leathery ovals in whorls, some catching a waxy light.
  bohr(g, r, S) {
    const tones = [['#2f5226', '#446b30', '#8fa055'], ['#3a5f2b', '#527b38', '#a0b060'], ['#264421', '#365a29', '#758a48'], ['#5a7f37', '#7a9b48', '#c3cc7e']];
    for (let b = 0; b < 8; b++) {
      const a = (b - 3.5) * .33 + r.range(-.09, .09), L = S * r.range(.40, .80), tip = [S * .5 + sin(a) * L, S * .97 - cos(a) * L];
      stroke(g, '#6a5a44', S * .0085, [[S * .5, S * .985], [S * .5 + sin(a) * L * .45, S * .97 - cos(a) * L * .5], tip]);
      for (let i = 0; i < 6; i++) {
        const k = i / 5, x = S * .5 + (tip[0] - S * .5) * (.45 + .55 * k), y = S * .97 + (tip[1] - S * .97) * (.45 + .55 * k);
        leaf(g, x, y, a + (i % 2 ? 1 : -1) * r.range(.35, 1.25) * (1.1 - k * .6), S * r.range(.115, .15), S * r.range(.072, .092), r.pick(tones), .16);
      }
    }
  },
  // Kachnar: mostly blossom in the cool months, with a few two-lobed leaves.
  kachnar(g, r, S) {
    const petals = ['#e9b6c6', '#d98daa', '#f3d3da', '#c97799'], greens = [['#6f8c45', '#8ba656', '#c3cf8d'], ['#5b783b', '#78944a', '#aabd77']];
    for (let b = 0; b < 8; b++) {
      const a = (b - 3.5) * .33 + r.range(-.08, .08), L = S * r.range(.45, .84);
      const at = t => [S * .5 + sin(a) * L * t, S * .98 - cos(a) * L * t];
      stroke(g, '#6b574b', S * .0075, [at(0), at(.5), at(1)]);
      for (let i = 3; i <= 9; i++) {
        const [x, y] = at(i / 9), d = a + (i % 2 ? 1 : -1) * r.range(.5, 1.3), cx = x + sin(d) * S * .035, cy = y - cos(d) * S * .035;
        if (r() < .20) { for (const s of [-1, 1]) leaf(g, cx, cy, d + s * .32, S * .075, S * .068, r.pick(greens), .12); continue; }
        const spin = r() * TAU, R = S * r.range(.040, .054);
        for (let k = 0; k < 5; k++) { g.fillStyle = petals[(k + i) % 4]; g.beginPath(); g.ellipse(cx + cos(spin + k * TAU / 5) * R * .62, cy + sin(spin + k * TAU / 5) * R * .62, R * .66, R * .36, spin + k * TAU / 5, 0, TAU); g.fill(); }
        g.fillStyle = '#a43f6c'; g.beginPath(); g.arc(cx, cy, R * .22, 0, TAU); g.fill();
      }
    }
  },
  // Khajoor: one whole frond, stem at the foot.
  khajoor(g, r, S) {
    const tones = ['#5f7a45', '#77905a', '#4b6437', '#8fa46c'];
    stroke(g, '#8b8350', S * .016, [[S * .5, S * .995], [S * .51, S * .5], [S * .5, S * .03]]);
    for (let i = 0; i < 40; i++) for (const side of [-1, 1]) {
      const t = i / 39, y = S * (.90 - .86 * t), l = S * (.36 * sin(Math.PI * (.12 + .80 * t)) + .07) * r.range(.86, 1.05), a = side * (1.10 - .72 * t);
      g.strokeStyle = tones[Math.floor(r() * 4)]; g.lineWidth = S * .0082; g.lineCap = 'round';
      g.beginPath(); g.moveTo(S * .5, y); g.quadraticCurveTo(S * .5 + sin(a) * l * .6, y - cos(a) * l * .55, S * .5 + sin(a) * l, y - cos(a) * l * .82 + l * .05); g.stroke();
    }
  },
  // Kanh (tall canal grass): a fan of blades with silk plumes above them.
  kanh(g, r, S) {
    const blades = ['#8a934d', '#a3a55f', '#6d7a3c', '#bdb574', '#7f8a45'];
    for (let i = 0; i < 46; i++) {
      const foot = S * r.range(.34, .66), lean = r.range(-1, 1), h = S * r.range(.34, .70), x = foot + lean * S * .30, y = S * .995 - h;
      g.fillStyle = blades[Math.floor(r() * 5)]; const w = S * r.range(.0055, .0095);
      g.beginPath(); g.moveTo(foot - w, S); g.quadraticCurveTo(foot + lean * S * .05, S - h * .7, x, y + (Math.abs(lean) > .7 ? h * .16 : 0)); g.quadraticCurveTo(foot + lean * S * .07 + w, S - h * .6, foot + w, S); g.fill();
    }
    for (let i = 0; i < 9; i++) {
      const foot = S * r.range(.40, .60), lean = (i - 4) / 4 + r.range(-.12, .12), x = foot + lean * S * .27, top = S * r.range(.04, .22);
      stroke(g, '#b0a062', S * .006, [[foot, S], [foot + lean * S * .07, S * .55], [x, top + S * .10]]);
      for (let k = 0; k < 34; k++) {
        const t = k / 33, w = S * .030 * sin(Math.PI * (.10 + .86 * t)), px = x + lean * S * .035 * (1 - t), py = top + S * .22 * t;
        g.strokeStyle = ['#efe2c4', '#dccaa6', '#fff6df', '#cdb68e'][k % 4]; g.lineWidth = S * .0042;
        g.beginPath(); g.moveTo(px, py); g.lineTo(px + (k % 2 ? w : -w), py + S * .030); g.stroke();
      }
    }
  },
  // Genda: the marigold of every doorway. Orange and gold in one cell, so a bed mixes without a second draw.
  genda(g, r, S) {
    for (let i = 0; i < 26; i++) { const x = S * r.range(.12, .88), y = S * r.range(.52, .95); for (let k = 0; k < 5; k++) leaf(g, x, y, r.range(-1.5, 1.5), S * r.range(.08, .13), S * .026, [['#4d6b2c', '#64853a', ''], ['#3c5824', '#547533', '']][k % 2], .5); }
    for (let i = 0; i < 9; i++) {
      const x = S * (.14 + .72 * (i + .5) / 9 + r.range(-.03, .03)), y = S * r.range(.14, .46), R = S * r.range(.060, .078);
      stroke(g, '#56743a', S * .011, [[x + S * r.range(-.05, .05), S], [x, S * .7], [x, y]]);
      for (let ring = 0; ring < 4; ring++) { const n = 13 - ring * 2, q = R * (1 - ring * .23); for (let k = 0; k < n; k++) { const a = k / n * TAU + ring; g.fillStyle = [['#c4500f', '#f28a1c', '#e06d12', '#ffa834'], ['#d98a10', '#ffc93a', '#f0ae1e', '#ffe07a']][i % 3 === 1 ? 1 : 0][(k + ring) % 4]; g.beginPath(); g.ellipse(x + cos(a) * q * .7, y + sin(a) * q * .62, q * .40, q * .22, a, 0, TAU); g.fill(); } }
    }
  },
  // Wild sarson along the bunds.
  sarson(g, r, S) {
    for (let i = 0; i < 11; i++) {
      const foot = S * r.range(.3, .7), x = foot + S * r.range(-.26, .26), y = S * r.range(.10, .34);
      stroke(g, ['#7b9138', '#94a548', '#64803a'][i % 3], S * .010, [[foot, S], [(foot + x) / 2 + S * .03, S * .6], [x, y]]);
      for (let k = 0; k < 4; k++) { const t = .15 + .17 * k; leaf(g, foot + (x - foot) * t, S - (S - y) * t, (k % 2 ? 1 : -1) * r.range(.6, 1.2), S * .13 * (1 - t * .6), S * .05, ['#5a7a2e', '#7a953c', '#a7b765'], .4); }
      for (let k = 0; k < 20; k++) { const a = r() * TAU, d = sqrt(r()) * S * .055, R = S * .0125; const u = x + cos(a) * d, v = y + sin(a) * d * 1.5; g.fillStyle = ['#ffe03a', '#f7c81c', '#fff07a', '#e9b212'][k % 4]; for (let q = 0; q < 4; q++) { g.beginPath(); g.arc(u + cos(q * 1.57 + a) * R * .8, v + sin(q * 1.57 + a) * R * .8, R * .72, 0, TAU); g.fill(); } }
    }
  },
  // Doob and broad weeds: a low tuft that breaks the line where wall or trunk meets soil.
  doob(g, r, S) {
    for (let i = 0; i < 60; i++) {
      const foot = S * r.range(.16, .84), lean = r.range(-1, 1), h = S * r.range(.24, .82) * (1 - .5 * Math.abs(foot / S - .5)), w = S * r.range(.008, .014);
      g.fillStyle = r.pick(['#6d8538', '#87994a', '#54702f', '#a5ab5e', '#7b8f3f', '#c0b873']);
      g.beginPath(); g.moveTo(foot - w, S); g.quadraticCurveTo(foot + lean * S * .04, S - h * .7, foot + lean * S * .20, S - h); g.quadraticCurveTo(foot + lean * S * .06 + w, S - h * .55, foot + w, S); g.fill();
    }
    for (let i = 0; i < 10; i++) leaf(g, S * r.range(.2, .8), S * r.range(.72, .98), r.range(-1.1, 1.1), S * r.range(.18, .30), S * r.range(.07, .10), r.pick([['#5b7a34', '#739243', '#a9b974'], ['#496729', '#628238', '#93a961']]), .3);
  },
  // Dry grass at the end of its season.
  ghaa(g, r, S) {
    for (let i = 0; i < 64; i++) {
      const foot = S * r.range(.22, .78), lean = r.range(-1, 1), h = S * r.range(.34, .94) * (1 - .45 * Math.abs(foot / S - .5)), w = S * r.range(.005, .009);
      g.fillStyle = r.pick(['#c3b06c', '#a99a58', '#d8c88c', '#8f8d4c', '#b7a45f']);
      g.beginPath(); g.moveTo(foot - w, S); g.quadraticCurveTo(foot + lean * S * .03, S - h * .7, foot + lean * S * .17, S - h); g.quadraticCurveTo(foot + lean * S * .05 + w, S - h * .5, foot + w, S); g.fill();
    }
  }
};

const FIT = { neem: .70, kikar: .73, bohr: .75, kachnar: .74, safeda: .90, khajoor: .97, kanh: .97, genda: .92, sarson: .92, doob: .94, ghaa: .94 };

/** Paint the shared atlas once. `size` is the width of one cell in pixels. */
export function leafAtlas(size = 384) {
  const canvas = document.createElement('canvas');
  canvas.width = size * COLS; canvas.height = size * ROWS;
  const g = canvas.getContext('2d');
  for (const [name, n] of Object.entries(CELLS)) {
    g.save(); g.beginPath();
    g.rect((n % COLS) * size, Math.floor(n / COLS) * size, size, size); g.clip();
    g.translate((n % COLS) * size, Math.floor(n / COLS) * size);
    // Draw slightly inside the cell. A leaf cut by a cell edge shows as a straight line.
    const inset = FIT[name] ?? .94;
    g.translate(size * (1 - inset) / 2, size * (1 - inset)); g.scale(inset, inset);
    PAINT[name](g, seeded(911 + n * 37), size);
    g.restore();
  }
  g.fillStyle = '#fff'; g.fillRect(0, canvas.height - size * .035, size * .035, size * .035);
  // Bleed leaf colour into the clear texels so minified edges never turn grey or black.
  const image = g.getImageData(0, 0, canvas.width, canvas.height), d = image.data, sum = Array.from({ length: COLS * ROWS }, () => [0, 0, 0, 0]);
  const cell = i => { const p = i >> 2, x = p % canvas.width, y = (p / canvas.width) | 0; return sum[((y / size) | 0) * COLS + ((x / size) | 0)]; };
  for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 200) { const s = cell(i); s[0] += d[i]; s[1] += d[i + 1]; s[2] += d[i + 2]; s[3]++; }
  for (let i = 0; i < d.length; i += 4) if (d[i + 3] < 24) { const s = cell(i); d[i] = s[0] / s[3]; d[i + 1] = s[1] / s[3]; d[i + 2] = s[2] / s[3]; }
  const texture = new T.DataTexture(d, canvas.width, canvas.height);
  texture.colorSpace = T.SRGBColorSpace; texture.flipY = true;
  texture.generateMipmaps = true; texture.minFilter = T.LinearMipmapLinearFilter; texture.magFilter = T.LinearFilter;
  texture.anisotropy = 2; texture.needsUpdate = true;
  return texture;
}

// ---------------------------------------------------------------- geometry
class Shape {
  constructor() { this.p = []; this.n = []; this.u = []; this.c = []; this.s = []; this.i = []; }
  vertex(p, n, u, c, sway, flutter) { this.p.push(p.x, p.y, p.z); this.n.push(n.x, n.y, n.z); this.u.push(...u); this.c.push(...c); this.s.push(sway, flutter); }
  /** Tapering limb through a list of points. Radii are per point. */
  limb(points, radii, sides, colour, height) {
    const base = this.p.length / 3, right = V(1, 0, .3);
    points.forEach((p, k) => {
      const t = (points[k + 1] ?? p).clone().sub(points[k - 1] ?? p).normalize(), x = right.clone().cross(t).normalize(), y = t.clone().cross(x);
      for (let j = 0; j <= sides; j++) {
        const a = j / sides * TAU, n = x.clone().multiplyScalar(cos(a)).addScaledVector(y, sin(a));
        const q = p.clone().addScaledVector(n, radii[k] * (1 + .09 * sin(a * 3 + k * 1.7)));
        const shade = .62 + .38 * clamp(q.y / 60);
        this.vertex(q, n, woodUV(j / sides, k / (points.length - 1)), colour.map(v => v * shade), clamp(q.y / height), 0);
      }
    });
    for (let k = 0; k + 1 < points.length; k++) for (let j = 0; j < sides; j++) {
      const a = base + k * (sides + 1) + j, c = a + sides + 1;
      this.i.push(a, a + 1, c, c, a + 1, c + 1);
    }
  }
  /** One leaf spray planted at `foot` and growing along `up`. */
  spray(foot, up, right, w, h, cell, flip, normal, shade, height, flutter = 1) {
    const k = this.p.length / 3;
    for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
      const p = foot.clone().addScaledVector(right, (u - .5) * w).addScaledVector(up, v * h);
      this.vertex(p, normal(p), cellUV(cell, flip ? 1 - u : u, v), shade(p), clamp(p.y / height), flutter * (.35 + .65 * v));
    }
    this.i.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  build() {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(this.u, 2));
    g.setAttribute('color', new T.Float32BufferAttribute(this.c, 3));
    g.setAttribute('sway', new T.Float32BufferAttribute(this.s, 2));
    g.setIndex(this.i); g.computeBoundingSphere(); g.computeBoundingBox();
    return g;
  }
}

const bezier = (a, b, c, t) => a.clone().multiplyScalar((1 - t) ** 2).addScaledVector(b, 2 * t * (1 - t)).addScaledVector(c, t * t);
const curve = (a, b, c, n) => Array.from({ length: n + 1 }, (_, i) => bezier(a, b, c, i / n));
const linear = hex => { const c = new T.Color(hex); return [c.r, c.g, c.b]; };

// What each tree is, in the units of the stock colliders (36 to the metre).
// fork: height of the first limb, kept above a tall head. limbs: how many. rise: how steeply
// they climb. reach: how far. droop: how much the tips hang. flat: clump squash.
const SPECIES = {
  tahli: { bark: '#8b7560', r: 12.5, fork: 84, trunk: 150, lean: 19, limbs: 8, rise: [.34, 1.02], reach: [84, 124], droop: .30, clumps: 3, size: 29, flat: .80, sprays: 8, card: 41, hue: ['#e6e39a', '#c6d98a'], ao: .40 },
  neem: { bark: '#75624f', r: 13, fork: 82, trunk: 146, lean: 8, limbs: 9, rise: [.26, 1.0], reach: [78, 108], droop: .10, clumps: 3, size: 33, flat: .84, sprays: 9, card: 43, hue: ['#d2dd8a', '#aecb7c'], ao: .34 },
  kikar: { bark: '#5a493b', r: 8.4, fork: 78, trunk: 116, lean: 24, limbs: 7, rise: [.30, .70], reach: [74, 122], droop: -.12, clumps: 3, size: 31, flat: .34, sprays: 8, card: 42, hue: ['#dfe0a0', '#c5cf90'], ao: .46, level: 172 },
  kachnar: { bark: '#87715f', r: 8.6, fork: 70, trunk: 112, lean: 11, limbs: 8, rise: [.62, 1.18], reach: [66, 100], droop: .04, clumps: 3, size: 25, flat: .9, sprays: 6, card: 35, hue: ['#fff3ef', '#ffe2e8'], ao: .55 },
  safeda: { bark: '#d6cab4', r: 9, fork: 92, trunk: 384, lean: 12, limbs: 17, rise: [.92, 1.20], reach: [58, 82], droop: .30, clumps: 2, size: 24, flat: 1.25, sprays: 5, card: 46, hue: ['#d3dcb4', '#b9cba6'], ao: .46, column: true },
  // A city plane in January, for the New York chapters: pale mottled bark, no leaves at all.
  plane: { bark: '#a49a86', r: 11, fork: 92, trunk: 176, lean: 9, limbs: 10, rise: [.52, 1.12], reach: [86, 132], droop: .02, hue: ['#ffffff', '#ffffff'], bare: true }
};

/**
 * Grow one tree. `far` trades sprays for larger cards and thinner wood, keeping the skeleton
 * (and so the silhouette) of the near version, which is what stops the swap from showing.
 */
export function growTree(kind, seed = 1, far = false) {
  if (kind === 'bohr') return growBohr(seed, far);
  if (kind === 'khajoor') return growKhajoor(seed, far);
  const o = SPECIES[kind], r = seeded(seed * 7919 + kind.length * 131), shape = new Shape(), bark = linear(o.bark);
  const height = o.trunk + (o.column ? 40 : 96), lean = r() * TAU, sides = far ? 4 : 8;
  const top = V(cos(lean) * o.lean, o.trunk, sin(lean) * o.lean), knee = V(-cos(lean) * o.lean * .35, o.trunk * .48, -sin(lean) * o.lean * .35);
  const stem = curve(V(0, 0, 0), knee, top, far ? 3 : 5), trunkRadius = t => o.r * (1 - .56 * t);
  shape.limb([V(0, -12, 0), ...stem], [o.r * 1.45, ...stem.map((_, i) => trunkRadius(i / (stem.length - 1)) * (i ? 1 : 1.14))], sides, bark, height);

  // Winter wood: each limb splits into boughs and each bough into twigs, all of it turning up toward what light there is.
  const twigs = (from, dir, len, wide, depth) => {
    const tip = from.clone().addScaledVector(dir, len).add(V(0, len * .22, 0)), bow = from.clone().lerp(tip, .5).add(V(r.range(-.1, .1) * len, len * .05, r.range(-.1, .1) * len));
    const path = curve(from, bow, tip, depth && !far ? 2 : 1); shape.limb(path, path.map((_, i) => wide * (1 - .7 * i / (path.length - 1))), 3, bark.map(v => v * (.7 + .1 * depth)), height);
    if (!depth) return; const n = depth > 1 ? 4 : 3;
    for (let k = 0; k < n; k++) { const t = .30 + .70 * k / (n - 1), a = r() * TAU, d = dir.clone().add(V(cos(a), r.range(-.1, .55), sin(a)).multiplyScalar(.72)).normalize(); twigs(bezier(from, bow, tip, t), d, len * r.range(.46, .66), wide * .5, depth - 1); }
  };
  const clumps = [];
  for (let k = 0; k < o.limbs; k++) {
    const f = o.limbs > 1 ? k / (o.limbs - 1) : 1, t = (o.fork + (o.trunk - o.fork) * (o.column ? f : .35 + .65 * f)) / o.trunk;
    const from = bezier(V(0, 0, 0), knee, top, t), a = lean + k * 2.39996 + r.range(-.34, .34);
    const rise = r.range(...o.rise), reach = r.range(...o.reach) * (o.column ? (.62 + .52 * sin(Math.PI * (.08 + .80 * f))) * (1 - .52 * f * f) : 1);
    const tip = from.clone().add(V(cos(a) * reach * cos(rise * .9), reach * sin(rise), sin(a) * reach * cos(rise * .9)));
    if (o.level) tip.y += (o.level + r.range(-9, 12) - tip.y) * .72;
    const bow = from.clone().lerp(tip, .5).add(V(0, reach * (o.droop > 0 ? .16 : -.06), 0));
    const w0 = trunkRadius(t) * (o.column ? .34 : .58), path = curve(from, bow, tip, far ? 2 : 4);
    shape.limb(path, path.map((_, i) => w0 * (1 - .82 * i / (path.length - 1))), far ? 3 : 5, bark, height);
    if (o.bare) { for (const t of [.45, .72, .97]) { const a2 = r() * TAU, d = tip.clone().sub(from).normalize().add(V(cos(a2), r.range(0, .5), sin(a2)).multiplyScalar(.6)).normalize(); twigs(bezier(from, bow, tip, t), d, reach * r.range(.34, .50), w0 * (.62 - .42 * t), far ? 1 : 2); } continue; }
    for (let c = 0; c < o.clumps; c++) {
      const q = o.clumps > 1 ? c / (o.clumps - 1) : 1, at = bezier(from, bow, tip, .55 + .45 * q), side = a + (c % 2 ? 1 : -1) * r.range(.5, 1.2), out = q < 1 ? o.size * r.range(.7, 1.25) : 0;
      const center = at.clone().add(V(cos(side) * out, r.range(-.1, .45) * o.size - o.droop * o.size * .4, sin(side) * out));
      if (!far && q < 1) shape.limb([at, center], [w0 * .26, w0 * .09], 3, bark, height);
      clumps.push({ c: center, r: o.size * r.range(.82, 1.18) * (o.column ? r.range(.78, 1.12) : 1) });
    }
  }
  if (o.bare) return shape.build();
  clumps.push({ c: top.clone().add(V(r.range(-10, 10), o.level ? o.level - o.trunk : o.size * 1.25, r.range(-10, 10))), r: o.size * 1.12 });
  foliage(shape, r, clumps, kind, o, far, height);
  return shape.build();
}

function foliage(shape, r, clumps, cell, o, far, height) {
  const mid = clumps.reduce((s, k) => s.add(k.c), V()).multiplyScalar(1 / clumps.length);
  let lo = 1e9, hi = -1e9, wide = 1; for (const k of clumps) { lo = min(lo, k.c.y - k.r); hi = max(hi, k.c.y + k.r); wide = max(wide, hypot(k.c.x - mid.x, k.c.z - mid.z) + k.r); }
  const count = far ? max(3, Math.round(o.sprays * .36)) : o.sprays, size = far ? o.card * 1.62 : o.card;
  for (const { c, r: radius } of clumps) {
    const warm = r.range(.90, 1.10), cool = r.range(.94, 1.06), start = r() * TAU;
    const normal = p => p.clone().sub(c).normalize().multiplyScalar(.62).add(p.clone().sub(mid).normalize().multiplyScalar(.58)).addScaledVector(UP, .28).normalize();
    const shade = p => {
      const h = clamp((p.y - lo) / (hi - lo)), edge = clamp(p.distanceTo(c) / radius), rim = clamp(hypot(p.x - mid.x, p.z - mid.z) / wide);
      const k = o.ao + (1.10 - o.ao) * clamp(.16 + .42 * h + .30 * edge + .22 * rim);
      return [k * warm, k, k * cool * (.92 + .10 * (1 - h))];
    };
    for (let i = 0; i < count; i++) {
      const y = 1 - 2 * (i + .5) / count, a = start + i * 2.39996, q = sqrt(1 - y * y), d = V(cos(a) * q, y * o.flat, sin(a) * q);
      const up = d.clone().add(V(0, .30 - o.droop * 1.5, 0)).normalize(), right = V(r.range(-1, 1), r.range(-1, 1), r.range(-1, 1)).cross(up).normalize();
      const s = size * r.range(.84, 1.16) * (radius / o.size) ** .5, foot = c.clone().addScaledVector(d, radius * r.range(.12, .42)).addScaledVector(up, -s * .16);
      shape.spray(foot, up, right, s, s * 1.06, cell, r() < .5, normal, shade, height);
    }
  }
}

/** The old bohr on the hill: one tree, built at its real size so its leaves stay leaf-sized. */
function growBohr(seed, far) {
  const r = seeded(seed * 401 + 5), shape = new Shape(), bark = linear('#7d6c5c'), H = 470, sides = far ? 5 : 9, clumps = [];
  // A trunk of fused strands inside the original collider's radius.
  const strands = far ? 3 : 6;
  for (let i = 0; i < strands; i++) {
    const a = i / strands * TAU, d = 15, w = V(cos(a) * d, 0, sin(a) * d), twist = a + .5, up = V(cos(twist) * 6, 214, sin(twist) * 6);
    shape.limb([w.clone().setY(-16), w.clone().multiplyScalar(1.02), w.clone().multiplyScalar(.72).setY(90), up], [20, 15.5, 13.8, 5], sides, bark, H);
  }
  // Limbs leave high and run wide. The lower edge lifts toward the canal so it frames the
  // view instead of hanging in front of it.
  const limbs = 11;
  for (let k = 0; k < limbs; k++) {
    const a = k * TAU / limbs + r.range(-.14, .14), open = .5 + .5 * cos(a - 1.05), reach = r.range(190, 262) * (1 - .30 * open), from = V(cos(a) * 9, r.range(138, 176), sin(a) * 9);
    const tip = V(cos(a) * reach, 292 + 64 * open + r.range(-18, 34), sin(a) * reach), bow = V(cos(a) * reach * .46, tip.y + r.range(6, 34), sin(a) * reach * .46), path = curve(from, bow, tip, far ? 3 : 6);
    shape.limb(path, path.map((_, i) => 12.5 * (1 - .84 * (i / (path.length - 1)) ** .8)), far ? 3 : 6, bark, H);
    for (const q of [.44, .66, .86, 1.02]) for (const side of q < .5 ? [0] : [-1, 1]) {
      const at = bezier(from, bow, tip, min(1, q)), s = a + side * r.range(.9, 1.3), out = side ? r.range(26, 52) : 0;
      clumps.push({ c: at.clone().add(V(cos(s) * out, r.range(8, 40), sin(s) * out)), r: r.range(38, 50) });
    }
    // Air roots end well overhead, so nothing visible lacks a collider.
    if (!far && open < .62) for (let j = 0; j < 3; j++) {
      const p = bezier(from, bow, tip, r.range(.38, .82)), l = r.range(46, 104);
      shape.limb([p, p.clone().add(V(r.range(-3, 3), -l * .5, r.range(-3, 3))), p.clone().add(V(r.range(-5, 5), -l, r.range(-5, 5)))], [1.7, 1.2, .5], 3, bark, H);
    }
  }
  for (let i = 0; i < 12; i++) { const a = i * 2.39996, d = 30 + 34 * sqrt(i); clumps.push({ c: V(cos(a) * d, 402 - d * .26 + r.range(-8, 12), sin(a) * d), r: r.range(42, 54) }); }
  foliage(shape, r, clumps, 'bohr', { sprays: 13, card: 47, size: 44, flat: .72, droop: .08, ao: .33 }, far, H);
  return shape.build();
}

function growKhajoor(seed, far) {
  const r = seeded(seed * 613 + 9), shape = new Shape(), H = 300, lean = r() * TAU, top = V(cos(lean) * 16, 262, sin(lean) * 16), path = curve(V(), V(-cos(lean) * 5, 130, -sin(lean) * 5), top, far ? 2 : 7);
  shape.limb([V(0, -10, 0), ...path], [12, ...path.map((_, i) => 8.6 - 1.4 * i / path.length + (i % 2) * .8)], far ? 4 : 7, linear('#84725a'), H);
  const fronds = far ? 15 : 30;
  for (let k = 0; k < fronds; k++) {
    const a = k * 2.39996, lift = 1.18 - 1.86 * (k / fronds) + r.range(-.1, .1), L = r.range(98, 126), side = V(-sin(a), r.range(-.25, .25), cos(a)).normalize(), parts = far ? 2 : 4;
    let at = top.clone(), pitch = lift;
    for (let j = 0; j < parts; j++) {
      const up = V(cos(a) * cos(pitch), sin(pitch), sin(a) * cos(pitch)), n = up.clone().cross(side).normalize(); if (n.y < 0) n.negate();
      const next = at.clone().addScaledVector(up, L / parts), i0 = shape.p.length / 3, k0 = .62 + .40 * clamp(.5 + lift * .5);
      for (const [q, v] of [[at, j / parts], [next, (j + 1) / parts]]) for (const u of [0, 1]) shape.vertex(q.clone().addScaledVector(side, (u - .5) * 31), n.clone().addScaledVector(UP, .5).normalize(), cellUV('khajoor', u, v), [k0, k0, k0 * .96], .9, v);
      shape.i.push(i0, i0 + 1, i0 + 3, i0, i0 + 3, i0 + 2); at = next; pitch -= far ? .62 : .36;
    }
  }
  return shape.build();
}

// Low growth: crossed cards with a foot in the soil. Width and height in units.
const PLANTS = { kanh: [74, 94, 3], genda: [25, 25, 2], sarson: [27, 38, 2], doob: [32, 21, 2], ghaa: [30, 28, 2] };
export function growPlant(kind, far = false) {
  const r = seeded(kind.length * 71 + 3), shape = new Shape();
  if (kind === 'shrub') {
    const mid = V(0, 13, 0), n = far ? 4 : 9;
    for (let i = 0; i < n; i++) {
      const a = i * 2.39996, d = V(cos(a), .55 + .5 * (i % 3) / 2, sin(a)).normalize(), right = V(-sin(a), r.range(-.3, .3), cos(a)).normalize(), s = far ? 38 : 27;
      shape.spray(V(cos(a) * 5, 1, sin(a) * 5), d, right, s, s, i % 3 === 0 ? 'tahli' : 'neem', i % 2, p => p.clone().sub(mid).setY(p.y - 2).normalize().addScaledVector(UP, .4).normalize(), p => { const k = .42 + .60 * clamp(p.y / 32); return [k * 1.02, k, k * .9]; }, 70);
    }
    return shape.build();
  }
  const [w, h, cards] = PLANTS[kind], n = far ? 2 : cards;
  for (let i = 0; i < n; i++) {
    const a = i / n * Math.PI + .4;
    shape.spray(V(0, -h * .03, 0), V(r.range(-.1, .1), 1, r.range(-.1, .1)).normalize(), V(cos(a), 0, sin(a)), w, h, kind, i % 2, p => V(p.x * .02, 1, p.z * .02).normalize(), p => { const k = .50 + .56 * clamp(p.y / (h * .78)); return [k, k, k]; }, h * 1.05, .8);
  }
  return shape.build();
}

// ---------------------------------------------------------------- material
const SWAY = `
  float ph = dot(instanceMatrix[3].xz, vec2(.013, .017));
  float gust = sin(uTime * .72 + ph) * .62 + sin(uTime * 1.83 + ph * 2.3) * .38;
  transformed.xz += uWind * sway.x * sway.x * vec2(4.6, 2.7) * gust;
  transformed += uWind * sway.y * vec3(sin(uTime * 2.7 + position.x * .11 + ph * 5.), .6 * sin(uTime * 3.3 + position.z * .13 + ph), cos(uTime * 2.2 + position.y * .10)) * .85;`;
// Never let a leaf sit against the lens or between the lens and Papa. The screen-door pattern
// keeps depth writes and costs nothing on hardware without blending to spare.
const CLEARING = `
  float ign = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))));
  vec3 toLeaf = vWPos - cameraPosition, axis = uFocus + vec3(0., 38., 0.) - cameraPosition;
  float leafAt = length(toLeaf), span = max(length(axis), 1.); axis /= span;
  float along = dot(toLeaf, axis), aside = length(toLeaf - axis * along);
  float keep = smoothstep(uClear.x, uClear.y, leafAt);
  keep *= 1. - (1. - smoothstep(54., 118., aside)) * step(0., along) * (1. - smoothstep(span - 34., span + 26., along)) * step(span, 900.);`;

/** One Lambert material for wood, leaf and blossom. Cheap per pixel, lit as a volume. */
export function treeMaterial(map, { clear = [104, 178], msaa = true, treeLine = false } = {}) {
  const uClear = { value: new T.Vector2(...clear) }, uAtlas = { value: new T.Vector2(map.image.width, map.image.height) };
  const m = patch(new T.MeshLambertMaterial({ map, vertexColors: true, alphaTest: .40, side: T.DoubleSide, alphaToCoverage: msaa }), {
    key: 'karwal-tree', treeLine, rim: .06, vpars: 'attribute vec2 sway;', vertex: SWAY, extra: { uClear, uAtlas },
    pars: 'uniform vec2 uClear, uAtlas; uniform vec3 uFocus;',
    normal: '#ifdef DOUBLE_SIDED\nnormal *= faceDirection;\n#endif',
    albedo: `#include <map_fragment>
      vec2 texels = vMapUv * uAtlas, ddx = dFdx(texels), ddy = dFdy(texels);
      float level = max(0., .5 * log2(max(max(dot(ddx, ddx), dot(ddy, ddy)), 1e-6)));
      diffuseColor.a *= 1. + .28 * level;
      float wood = step(vMapUv.x + vMapUv.y, .0075);
      if (wood > .5) {
        float grain = vn3(vec3(vWPos.xz * .42, vWPos.y * .055)) * .65 + vn3(vec3(vWPos.xz * 1.1, vWPos.y * .16)) * .35;
        diffuseColor.rgb *= mix(.52, 1.22, smoothstep(.25, .78, grain));
        diffuseColor.a = 1.;
      }
      ${CLEARING}
      // A card seen edge-on is a dark needle. Let it go before it becomes one.
      float facing = abs(dot(normalize(cross(dFdx(vWPos), dFdy(vWPos))), toLeaf / max(leafAt, 1.)));
      if (wood < .5) keep *= smoothstep(.05, .24, facing);
      if (keep < ign) discard;`,
    // Low sun through a leaf is yellow-green, never white.
    emissive: `float through = pow(saturate(dot(normalize(vWPos - cameraPosition), uSunDir)), 4.) * (1. - wood);
      totalEmissiveRadiance += diffuseColor.rgb * vec3(1.15, 1.05, .42) * uFogSun * through * .38;`
  });
  const before = m.onBeforeCompile, key = m.customProgramCacheKey;
  const hard = 'float dotNL = saturate( dot( geometryNormal, directLight.direction ) );';
  m.onBeforeCompile = function (shader, renderer) {
    before.call(this, shader, renderer);
    const chunk = T.ShaderChunk.lights_lambert_pars_fragment;
    if (chunk.includes(hard)) shader.fragmentShader = shader.fragmentShader.replace('#include <lights_lambert_pars_fragment>', chunk.replace(hard, 'float dotNL = smoothstep(-.42, .98, dot(geometryNormal, directLight.direction));'));
  };
  m.customProgramCacheKey = () => key.call(m) + ':karwal-tree-2';
  // Coverage uses the alpha channel. Keep it out of the canvas, or the page shows through leaf edges.
  if (msaa) Object.assign(m, { blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.ZeroFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor });
  m.shadowSide = T.DoubleSide;
  return m;
}

/** Matching depth pass, so shadows lean with the crowns. */
export function treeDepth(map) {
  const d = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, map, alphaTest: .40, side: T.DoubleSide });
  d.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, { uTime: look.uTime, uWind: look.uWind });
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 sway; uniform float uTime; uniform float uWind;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n' + SWAY);
  };
  d.customProgramCacheKey = () => 'karwal-tree-depth';
  return d;
}

export const HUES = Object.fromEntries([...Object.entries(SPECIES).map(([k, o]) => [k, o.hue]), ['bohr', ['#d6e09a', '#bcd08a']], ['khajoor', ['#e6e6b4', '#d2d8a0']]].map(([k, h]) => [k, h.map(c => new T.Color(c))]));
