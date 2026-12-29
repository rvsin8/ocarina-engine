import * as T from 'three';
import { patch } from '@engine/rendering/look';
import { glsl } from './shade.js';

// A soft beard: overlapping cards of painted strands, laid along the sculpted one and lit as one volume.
const { sin, cos, PI, min, max, abs } = Math;

function strands(w, h) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d', { willReadFrequently: true }); let s = 9; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  x.lineCap = 'round';
  // Three passes from the shaded hair beneath to the few bright threads on top.
  for (const [count, wide, dark, light, reach] of [[46, 1.35, 132, 172, .90], [66, .80, 168, 222, 1], [40, .46, 220, 255, .94]]) for (let i = 0; i < count; i++) {
    const u = min(.97, max(.03, (i + .5 + (rnd() - .5) * 1.6) / count)), mid = 1 - abs(u * 2 - 1), from = (.10 * rnd() + .10 * (1 - mid) ** 2) * h, long = min(.985, (.36 + .34 * mid ** .55 + .32 * rnd()) * reach) * h, tone = dark + (light - dark) * rnd() | 0;
    // Hairs lean into their neighbours and part again: clumps, not a comb.
    const clump = (Math.floor(u * 5) + .5) / 5, lean = (clump - u) * .70 * w + (u - .5) * -.10 * w, curl = (rnd() - .5) * .07 * w, phase = rnd() * 6; let px = u * w, py = from;
    for (let k = 1; k <= 22; k++) { const t = k / 22, nx = u * w + lean * t ** 1.6 + curl * sin(t * 5 + phase) * t + .008 * w * sin(t * 8 + u * 9), ny = from + t * (long - from); x.strokeStyle = `rgb(${tone},${tone},${tone})`; x.lineWidth = max(.6, w / 40 * wide * min(1, .35 + t * 5) * (1.05 - .95 * t ** 1.5)); x.beginPath(); x.moveTo(px, py); x.lineTo(nx, ny); x.stroke(); px = nx; py = ny; }
  }
  const d = x.getImageData(0, 0, w, h).data, out = new Uint8Array(d.length);
  for (let k = 0; k < d.length; k += 4) { const v = d[k + 3] > 40 ? d[k] : 190; out[k] = out[k + 1] = out[k + 2] = v; out[k + 3] = d[k + 3]; }
  const t = new T.DataTexture(out, w, h); t.colorSpace = T.NoColorSpace; t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.anisotropy = 4; t.needsUpdate = true; return t;
}

/** Front of the sculpted beard at a point across and up the face. */
const face = (x, y) => .154 - 5.6 * x * x - 90 * x ** 4 - max(0, .02 - y) * .55 - max(0, y - .075) * .5;

function build(high, campaign) {
  const p = [], n = [], uv = [], tone = [], ix = [], rows = high ? 5 : 3, C = [0, .055, .020];
  /** One card along a curve a, b, c; `wide` metres across, pushed `off` from the face. */
  const card = (a, b, c, wide, off, shade, u0 = 0, u1 = 1, taper = .45) => {
    const k = p.length / 3, at = t => a.map((v, i) => v * (1 - t) ** 2 + 2 * b[i] * t * (1 - t) + c[i] * t * t);
    for (let j = 0; j <= rows; j++) {
      const t = j / rows, q = at(t), e = at(min(1, t + .06)), f = at(max(0, t - .06)), d = e.map((v, i) => v - f[i]), out = q.map((v, i) => v - C[i]), l = Math.hypot(...out); out.forEach((v, i) => { out[i] = v / l; });
      let s = [d[1] * out[2] - d[2] * out[1], d[2] * out[0] - d[0] * out[2], d[0] * out[1] - d[1] * out[0]]; const m = Math.hypot(...s) || 1; s = s.map(v => v / m);
      for (let i = 0; i <= 2; i++) { const w = (i - 1) * .5 * wide * min(1, .62 + 1.6 * t) * (1 - taper * t * t), bulge = off + (i === 1 ? wide * .13 : 0) * (1 - .5 * t); p.push(...q.map((v, g) => v + s[g] * w + out[g] * bulge)); const N = out.map((v, g) => v + s[g] * (i - 1) * .34 + (g === 1 ? -.10 * t : 0)), z = Math.hypot(...N); n.push(...N.map(v => v / z)); uv.push(u0 + (u1 - u0) * i / 2, t * .985 + .005); tone.push(shade * (.80 + .20 * min(1, t * 2.4))); }
    }
    for (let j = 0; j < rows; j++) for (let i = 0; i < 2; i++) { const q = k + j * 3 + i; ix.push(q, q + 3, q + 1, q + 1, q + 3, q + 4); }
  };
  // From the jaw outward: underneath first, then the fuller layers over it, then the moustache.
  const fan = (count, half, y0, drop, wide, off, shade, phase) => { for (let i = 0; i < count; i++) { const f = count > 1 ? i / (count - 1) * 2 - 1 : 0, j = sin(i * 5.1 + phase), k = cos(i * 3.3 + phase), x = half * f, y = y0 + .046 * f * f + .004 * k, z = face(x, y), end = y0 - drop * (1 - .22 * f * f) + .008 * j, x2 = x * .66 + .006 * k; card([x, y, z - .004], [x * 1.10 + .005 * j, (y + end) / 2 + .010, z + .008 - .02 * f * f], [x2, end, .118 - .026 * f * f + .006 * j], wide * (1 + .12 * k), off, shade + .05 * j, i % 2, 1 - i % 2); } };
  fan(7, .074, -.020, .072, .056, .000, .74, 1); fan(high ? 9 : 7, .086, .010, .090, .052, .0035, .88, 2.3); fan(high ? 8 : 6, .070, .034, .088, .046, .0060, .97, 4.1);
  for (const s of [-1, 1]) {
    if (campaign) {
      // The temples of the elder sculpt narrow towards the face. Bury
      // the root and follow the cheek all the way down to the jaw.
      for(let i=0;i<3;i++) {
        const y=.122-.01*i,z=.024+.02*i,x=.096-.0028*i;
        card([s*x,y,z],[s*(x+.006),y-.032,z+.006],[s*(x+.001),y-.074,z+.017],.035,.0025,.92);
      }
      for(let i=0;i<4;i++) {
        const y=.1-.022*i,x=s*(.097-.0038*i-.00135*i*i),z=.040+.019*i;
        card([x,y,z],[x*1.032,y-.04,z+.009],[s*(.075-.009*i),y-.087+.006*i,z+.026],
          .044,.0031,.86+.02*i);
      }
    } else {
      for (let i = 0; i < 3; i++) { const y = .124 - .010 * i, z = .024 + .020 * i; card([s * .1085, y, z], [s * .1125, y - .032, z + .006], [s * .1080, y - .070, z + .016], .034, .0030, .92); }
      for (let i = 0; i < 4; i++) { const t = i / 3, y = .100 - .022 * i, x = s * (.109 - .004 * i), z = .040 + .019 * i; card([x, y, z], [x * 1.01, y - .040, z + .012], [s * (.080 - .008 * i), y - .088 + .006 * i, z + .032], .038, .0035, .86 + .06 * t); }
    }
    // The moustache sweeps out from under the nose, down past the mouth and lifts a little at the tips.
    for (let i = 0; i < 4; i++) { const f = i / 3; card([s * (.002 + .010 * f), .0735 - .0025 * i, .1590 - .001 * i], [s * (.034 + .008 * f), .066 - .007 * i, .1555], [s * (.066 - .007 * f), .040 - .010 * i + .010 * (1 - f), .128 + .005 * f], .026 - .002 * i, .0045 + .0008 * i, .96 + .04 * (1 - f), .08, .92, .62); }
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setAttribute('aTone', new T.Float32BufferAttribute(tone, 1)); g.setIndex(ix); return g;
}

export function beard(high, msaa, campaign=false) {
  const map = strands(high ? 128 : 64, high ? 256 : 128);
  const material = patch(new T.MeshStandardMaterial({ roughness: .82, metalness: 0, envMapIntensity: .45, side: T.DoubleSide, map, alphaTest: .42 }), {
    key: campaign?'papa-beard-lit':'papa-beard', rim: .10, wrap: .45, vpars: 'attribute float aTone; varying float vTone;', vertex: 'vTone = aTone;', pars: 'varying float vTone;',
    albedo: `vec4 st = texture2D(map, vMapUv); vec2 tx = vMapUv * vec2(textureSize(map, 0)); float lod = max(0., .5 * log2(max(dot(dFdx(tx), dFdx(tx)), dot(dFdy(tx), dFdy(tx))))); st.a *= 1. + lod * .34;
      diffuseColor.rgb = mix(${glsl('#858280')}, ${glsl('#ebe5d9')}, smoothstep(.44, .92, st.r)) * vTone * mix(.72, 1.04, smoothstep(.02, .55, vMapUv.y)); diffuseColor.a = st.a;`,
    // Lit from both sides as part of one soft mass, not as separate leaves of paper.
    normal: 'normal = normalize(vNormal);',
    emissive: !campaign?undefined:'totalEmissiveRadiance += diffuseColor.rgb * (vec3(.21,.24,.33)+vec3(.46,.34,.21)*max(0.,dot(normal,vec3(-.55,.56,.62))));'
  });
  // Coverage softens the edge; the canvas keeps its own alpha, or the page would show through the beard.
  if (msaa) Object.assign(material, { alphaToCoverage: true, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.ZeroFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor });
  const mesh = new T.Mesh(build(high,campaign), material); mesh.name = 'Papa | beard'; mesh.receiveShadow = true; return mesh;
}
