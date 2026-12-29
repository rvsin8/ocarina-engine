import * as T from 'three';
import { patch } from '@engine/rendering/look';
import { glsl } from './shade.js';

// Papa's dastar, built the way the cloth goes on. Each wrap passes low over one ear and high over the
// other, and the next one does the opposite, so the two families cross at the brow and again at the
// nape. Only the part of a wrap that can be seen is modelled. Metres in head space, +z is his face,
// +x his left; the crown fits just outside the turban already sculpted on the model.
const { PI, sin, cos, sqrt, min, max, hypot } = Math, TAU = PI * 2;
const MID = .221, BACK = -.015, TOP = .138;

/** The lower edge: high over the brow, over the ears, low at the nape. */
const rim = a => .187 - .098 * sqrt(sin(a / 2) ** 2 + .0030);
const girth = a => 1 / hypot(sin(a) / .1315, cos(a) / (cos(a) > 0 ? .1500 : .1515));

/** Surface point: a around the head, m metres of cloth up from the lower edge, out metres of layers beneath. */
function crown(a, m, out) {
  const y0 = rim(a), R = girth(a), low = MID - y0; let y, r, lean;
  if (m < low) { const q = (low - m) / .1; y = y0 + m; r = R * (1 - .165 * q * q); lean = -.12 * q; }
  else { lean = min((m - low) / ((R + TOP) / 2), PI / 2); y = MID + TOP * sin(lean); r = R * cos(lean) ** (cos(a) > 0 ? 1 - .16 * cos(a) : 1); }
  const back = BACK - .016 * max(0, sin(lean)) ** 2, c = cos(lean);
  return [(r + out * c) * sin(a) - .006 * max(0, sin(lean)) ** 3, y + out * sin(lean), (r + out * c) * cos(a) + back];
}

/** Smooth curve through (x, y) knots. */
function through(X, Y, x) {
  let i = 0; while (i < X.length - 2 && x > X[i + 1]) i++;
  const h = X[i + 1] - X[i], t = min(1.2, max(-.2, (x - X[i]) / h)), d = k => k <= 0 ? (Y[1] - Y[0]) / (X[1] - X[0]) : k >= X.length - 1 ? (Y[k] - Y[k - 1]) / (X[k] - X[k - 1]) : (Y[k + 1] - Y[k - 1]) / (X[k + 1] - X[k - 1]);
  const a = t * t * (3 - 2 * t), b = t * (1 - t) ** 2, c = t * t * (t - 1);
  return Y[i] * (1 - a) + Y[i + 1] * a + h * (d(i) * b + d(i + 1) * c);
}

const WRAPS = 7, jitter = i => .0022 * sin(i * 2.4 + 1), around = [-.62, 0, PI / 2, PI - .7, PI, PI + .75];
/** Lower edge of wrap i, measured from the brow toward the ear it passes low over. */
const edge = (i, s) => { const k = i >> 1, brow = .005 + .0172 * i + jitter(i), ear = .002 + .0290 * k + jitter(i + 3), nape = .002 + .0150 * i + jitter(i + 5); return through(around, [brow + .046, brow, ear, nape - .009, nape, nape + .056], s) + .0007 * sin(11 * s + 2 * i); };
/** The last wrap goes all the way round and is spread over the crown. */
const last = a => { const s = (a % TAU + TAU) % TAU; return through([-PI / 2, 0, PI / 2, PI, 1.5 * PI, TAU, 2.5 * PI], [.146, .124, .098, .108, .146, .124, .098], s); };

function build(high) {
  const p = [], uv = [], fold = [], ix = [];
  const grid = (cols, rows, sample, flip = false) => {
    const k = p.length / 3, W = cols + 1;
    for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) { const [q, u, v, f] = sample(i / cols, j); p.push(...q); uv.push(u, v); fold.push(f); }
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) { const a = k + j * W + i; flip ? ix.push(a, a + W, a + 1, a + 1, a + W, a + W + 1) : ix.push(a, a + 1, a + W, a + 1, a + W + 1, a + W); }
  };
  // What shows between the crossing edges: the under-turban, kept dark.
  grid(high ? 40 : 24, 1, (u, j) => { const a = u * TAU; return [crown(a, j ? .055 : .001, .0012), a * .14, j * .05, .001]; });
  const rows = [[0, .004, -.0062], [0, 0, 0], [.10, 0, .0013], [.45, 0, .0020], [.80, 0, .0010], [1.18, 0, -.0022]];
  for (let i = 0; i < WRAPS; i++) {
    const side = i % 2 ? -1 : 1, layer = .0032 + .0016 * i;
    grid(high ? 26 : 15, rows.length - 1, (u, j) => {
      const s = -.58 + u * (PI + 1.13), a = s * side, lo = edge(i, s), hi = max(lo + .012, i + 2 < WRAPS ? edge(i + 2, s) : last(a)), [w, up, lift] = rows[j], m = lo + (hi - lo) * w + up;
      const covers = min(hi, i + 1 < WRAPS ? edge(i + 1, -s) : 9, last(a));
      return [crown(a, max(m, -.004), layer + lift), s * .14 + i * .37, m + i * .21, j ? covers - m : -.004];
    }, side < 0);
  }
  const R = high ? 11 : 7, layer = .0050 + .0016 * WRAPS;
  grid(high ? 44 : 26, R + 1, (u, j) => {
    const a = u * TAU, lo = last(a), span = MID - rim(a) + PI / 2 * (girth(a) + TOP) / 2 - lo, t = j < 1 ? 0 : [0, .035][j - 1] ?? .035 + .965 * ((j - 2) / (R - 1)) ** .9, m = lo + span * t + (j ? 0 : .004);
    // The spread cloth keeps a few long pleats, running from over one brow to the back.
    const [x, , z] = crown(a, m, 0), run = x * .55 + z * .83, cross = x * .83 - z * .55, pleat = sin(cross * 104 + 1.6 * sin(run * 15)) * .45 + sin(cross * 57 + 1.3) * .55;
    return [crown(a, m, layer + (j ? .0014 + .0022 * pleat * min(1, t * 6) * min(1, (1 - t) * 3) : -.0062)), run + .8, cross + 2.3, j ? 1 + .1 * t : -.004];
  });
  // The loose end, pulled through at the back and left hanging a little.
  grid(3, 5, (u, j) => {
    const t = j / 5, w = u * 2 - 1, wide = .011 + .015 * t, a = PI + .30 - w * wide / .15 - .10 * t, [x, y, z] = crown(a, .122 - .078 * t, layer + .0008 - .0062 * t + .0030 * sin(t * PI) + .0014 * cos(w * 7));
    return [[x, y - .004 * w * w - .005 * w * t, z], t * .11, w * .02 + 1.4, .003 + .03 * min(1, t * 3)];
  });
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setAttribute('aFold', new T.Float32BufferAttribute(fold, 1)); g.setIndex(ix); g.computeVertexNormals();
  return g;
}

/** Soft cotton: long creases, a lit nap at grazing angles, and a little sun coming through it. */
export function clothMaterial(key, crease, { campaign=false, albedo, map = null, along = 3.4, across = 19, bump = .55, through: sheer = .16, fold = true, alphaTest = 0 }) {
  return patch(new T.MeshStandardMaterial({ roughness: .97, metalness: 0, envMapIntensity: .5, side: T.DoubleSide, map, alphaTest }), {
    key: 'papa-' + key + (campaign?'-lit':''), rim: .05, wrap: .34, extra: { uCrease: { value: crease } },
    vpars: 'attribute float aFold; varying float vFold; varying vec2 vCloth;', vertex: `vFold = ${fold ? 'aFold' : '.5'}; vCloth = uv;`,
    pars: `uniform sampler2D uCrease; varying float vFold; varying vec2 vCloth; vec4 cr1, cr2; float lapped = 0., hem = 1.;
      mat3 clothFrame(vec3 P, vec3 N, vec2 w){ vec3 a = dFdx(P), b = dFdy(P), p = cross(b, N), q = cross(N, a); vec2 s = dFdx(w), t = dFdy(w); vec3 X = p * s.x + q * t.x, Y = p * s.y + q * t.y; float m = inversesqrt(max(max(dot(X, X), dot(Y, Y)), 1e-14)); return mat3(X * m, Y * m, N); }`,
    albedo: `#include <map_fragment>
      cr1 = texture2D(uCrease, vCloth * vec2(${along.toFixed(2)}, ${across.toFixed(2)})); cr2 = texture2D(uCrease, vCloth * vec2(${(along * 2.9).toFixed(2)}, ${(across * 3.1).toFixed(2)}) + .37);
      ${albedo}
      diffuseColor.rgb *= mix(vec3(.50, .36, .32), vec3(1.), smoothstep(-.0012, .0075, vFold));
      // Over the crown the last length of cloth is laid in pleats, each lapping the one before.
      float lap = vCloth.y * 25. + .42 * sin(vCloth.x * 8.) + .22 * sin(vCloth.x * 19. + 2.), turn = fract(lap), px_ = fwidth(lap); lapped = step(.9, vFold) * (1. - smoothstep(.25, .6, px_)); hem = smoothstep(.0, .07 + px_, turn) * (1. - .55 * smoothstep(.93 - px_, 1., turn));
      diffuseColor.rgb *= mix(1., mix(.60, 1., hem) * (.93 + .10 * turn), lapped);`,
    normal: `normal = normalize(clothFrame(-vViewPosition, normal, vCloth) * vec3(vec2(0., lapped * (.30 * (1. - turn) - .10 + .9 * (1. - hem))) + (cr1.rg * 2. - 1.) * vec2(.22, 1.) * ${bump.toFixed(2)} + (cr2.rg * 2. - 1.) * vec2(.22, 1.) * ${(bump * .55).toFixed(2)}, 1.));`,
    emissive: `${campaign?'totalEmissiveRadiance += diffuseColor.rgb*(vec3(.19,.21,.28)+vec3(.34,.26,.18)*saturate(dot(normal,vec3(-.52,.49,.70))));':''} float nap = 1. - saturate(abs(dot(normal, normalize(vViewPosition)))); totalEmissiveRadiance += diffuseColor.rgb * uRim * (nap * nap * .20 + ${sheer.toFixed(2)} * pow(saturate(dot(normalize(vWPos - cameraPosition), uSunDir)), 3.) * nap);`
  });
}

/** The wrapped cloth alone, for anyone else who ties one. */
export const dastarGeometry = high => build(high);
export function dastar(crease, high, campaign=false) {
  const material = clothMaterial('dastar', crease, { campaign, albedo: `float cz = cr1.b * .45 + cr2.b * .55; diffuseColor.rgb = mix(${glsl('#d6641a')}, ${glsl('#e47c2b')}, smoothstep(.25, .75, cz)) * (.95 + .10 * cr1.a);` });
  const mesh = new T.Mesh(build(high), material); mesh.name = 'Papa | dastar'; mesh.castShadow = mesh.receiveShadow = true; return mesh;
}

// Use the same wrap, weave, colour and head measurements in the game and portraits.
export const CLOTH = { 'papa-young': '#9c2529', 'papa-cab': '#24386b', bapu: '#e9e0cb', farmer: '#c6b487', shopkeeper: '#cf9aa9', granthi: '#22336e', masterji: '#6b7986', pehlwan: '#d35f27', 'ivory-turban': '#ece2cd', 'fare-harpal': '#ece2cd', 'bittu-elder': '#ab6031' };
export function colouredWrap(crease, colour) {
  const m = clothMaterial('turban', crease, { campaign:true, albedo: 'float cz = cr1.b * .45 + cr2.b * .55; diffuseColor.rgb *= (.86 + .20 * smoothstep(.25, .75, cz)) * (.95 + .10 * cr1.a);' });
  m.color.set(colour);
  return m;
}
