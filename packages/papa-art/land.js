import { BRICK } from './masonry.js';
import { after, extend, glsl } from './shade.js';
import { canalZ } from './layout.js';

// Canal country is laid out by water: a service path on each bank, then strips of land cut square
// to the canal and parted by low bunds. The same function shades the soil, trims the grass and
// plants the mustard, so a field edge is one edge and a path is always a way through.
const STRIP = 236, SHIFT = 26, NEAR = 224, FAR = 588;
export const CROP = { pasture: 0, mustard: 1, wheat: 2, ploughed: 3, stubble: 4 };
//                 x: -1888                                      -62 is the bridge                       1652
const TABLE = {
  '-1': [0, 0, 0, 1, 1, 1, 1, 2, 0, 3, 2, 1, 4, 2, 0, 0],
  '1':  [0, 0, 4, 1, 1, 2, 1, 1, 2, 1, 1, 2, 4, 1, 0, 0]
};
export function cropAt(x, z) {
  const off = z - canalZ(x), side = off < 0 ? -1 : 1, d = Math.abs(off); if (d < NEAR || d > FAR) return null;
  const u = (x + SHIFT * side) / STRIP, k = Math.floor(u), f = u - k; return { crop: TABLE[side][k + 8] ?? 0, bund: Math.min(f, 1 - f) * STRIP, d, side, k };
}
/** Every strip planted with one crop, as corner coordinates in strip space. */
export function strips(crop) {
  const out = [];
  for (const side of [-1, 1]) TABLE[side].forEach((c, i) => { if (c === crop) out.push({ side, x0: (i - 8) * STRIP - SHIFT * side, x1: (i - 7) * STRIP - SHIFT * side, near: NEAR, far: FAR }); });
  return out;
}

const LAND = `
const int CROPS[32] = int[32](${[...TABLE['-1'], ...TABLE['1']].join(', ')});
float canalOff(vec2 p){ return p.y - (-500. + 130. * sin(p.x / 520. + .4)); }
/** x crop, y distance to the bund, z distance from the canal's centre line. */
vec3 landAt(vec2 p){
  float off = canalOff(p), side = off < 0. ? -1. : 1., d = abs(off), u = (p.x + ${SHIFT}. * side) / ${STRIP}., k = floor(u), f = u - k;
  int i = int(clamp(k + 8., 0., 15.)) + (side > 0. ? 16 : 0);
  float inside = step(${NEAR}., d) * step(d, ${FAR}.); return vec3(inside > .5 ? float(CROPS[i]) : 0., inside > .5 ? min(min(f, 1. - f) * ${STRIP}., min(d - ${NEAR}., ${FAR}. - d)) : 0., d);
}
float pathAt(float d){ return 1. - smoothstep(9., 15., abs(d - 206.)); }`;

const CLAY = [glsl('#8a5f3c'), glsl('#c29463'), glsl('#dcb887')];
const ROCK = 'vec3 cr = texture2D(tR, vWPos.zy / 260.).rgb * aw.x + texture2D(tR, vWPos.xz / 260.).rgb * aw.y + texture2D(tR, vWPos.xy / 260.).rgb * aw.z;';
// Village ground is nearly all bare earth. The stock shader reads grass, sand and rock for every pixel and then gives them no weight, so
// here each is read only where some of it shows. Slopes are taken outside the branches, which keeps every mip level right.
const READS = 'vec3 cg = two(tG, tu, .45), cd = two(tD, tu * 1.15, .3), cs = two(tS, tu, .3);', ROCK_N = 'vec3 nC = texture2D(nR, vWPos.xz / 260.).xyz * 2. - 1.;';
const read = (map, k, high) => high ? `mix(textureGrad(${map}, tu, gx_, gy_).rgb, textureGrad(${map}, tu * .23 + .37, gx_ * .23, gy_ * .23).rgb, ${k})` : `textureGrad(${map}, tu, gx_, gy_).rgb`;
const TWO = 'return mix(texture2D(t, u).rgb, texture2D(t, u * .23 + .37).rgb, k);';

/** Ground: warm clay instead of grey crag, tilled strips, brick canal lining, soft worn paths. */
export function soil(material, { field, brick, high, night, silt = false, lived = false }) { // `lived`: close grain comes from ground.js, so none is worked out here
  return extend(material, `karwal-soil${field}${high}${night}${silt}${lived}`, s => {
    s.uniforms.uBrick = { value: brick };
    let f = after(s.fragmentShader, 'common', 'vec3 kTilt = vec3(0.);' + (field ? LAND : '')).replace('void main() {', `${BRICK}\nvoid main() {`);
    if (silt) f = f.replace(READS, 'vec2 gx_ = dFdx(tu), gy_ = dFdy(tu); vec3 cg = vec3(1.), cd = vec3(0.), cs = vec3(0.);').replace(ROCK_N, 'vec3 nC = vec3(0., 0., 1.); { vec2 ra_ = vWPos.xz / 260., rb_ = dFdx(ra_), rc_ = dFdy(ra_); if (wS.y > .004) nC = textureGrad(nR, ra_, rb_, rc_).xyz * 2. - 1.; }');
    if (!high) f = f.replace(TWO, 'return texture2D(t, u).rgb;');
    // Wind- and water-cut clay, banded by height. One noise read replaces three texture reads.
const CLAYS = `band = vn3(vec3(vWPos.xz * .010, vWPos.y * .085)); cr = mix(${CLAY[0]}, ${CLAY[1]}, smoothstep(.18, .62, band)); cr = mix(cr, ${CLAY[2]}, smoothstep(.66, .92, band) * .7) * (.74 + .36 * vn3(vWPos * .06));`;
    f = f.replace(ROCK, silt ? 'float band = 0.; vec3 cr = vec3(0.);' : 'float band; vec3 cr; ' + CLAYS);
    f = f.replace('diffuseColor.rgb = al;', `
      ${silt ? `if (wS.x < .996) cg *= ${read('tG', '.45', high)}; if (wS.z > .004) cs = ${read('tS', '.3', high)}; if (wS.y > .004) { ${CLAYS} } cd = texture2D(tD, tu * 1.15, 5.).rgb${lived ? '' : ' * (.80 + .22 * vn3(vWPos * .30) + .16 * vn3(vWPos * 1.1)) * (1. - .10 * smoothstep(.62, .70, vn3(vWPos * .085)))'};` : ''}
      float lum = dot(cd, vec3(.3, .55, .15)); cd = mix(cd, ${glsl('#b98a5c')} * (.55 + 1.15 * lum), .62);
      float dry = smoothstep(.42, .80, vn3(vec3(vWPos.xz * .0061, 3.)));
      cg = mix(cg, dot(cg, vec3(.35, .5, .15)) * ${glsl('#e2dd86')} * 1.55, ${field ? '.34' : '.30'} + .34 * dry);
      al = mix(cg, cd, wS.x); al = mix(al, cs, wS.z); al = mix(al, cr, wS.y);
      ${field ? STRIPS : ''}
      al *= 1. - .42 * wet; diffuseColor.rgb = al;`);
    if (silt) f = f.replace('texture2D(nD, nu * 1.15)', 'texture2D(nD, nu * 1.15, 3.2)');
    f = f.replace('vec3(nx.x, 0., -nx.y) * .55)', 'vec3(nx.x, 0., -nx.y) * .55 + kTilt)');
    s.fragmentShader = f;
  });
}

const STRIPS = `
  vec3 plot = landAt(vWPos.xz + (br - .5) * 11.); float level_ = smoothstep(.90, .965, vN2.y) * (1. - smoothstep(66., 96., vWPos.y)) * (1. - wS.x), far_ = fwidth(vWPos.x) + fwidth(vWPos.z);
  float grown = smoothstep(7., 12., plot.y) * level_, rows = sin(vWPos.x * .60 + br * 1.1), crisp = 1. - smoothstep(2.2, 7., far_);
  vec3 earth = mix(${glsl('#5b3d28')}, ${glsl('#8d6743')}, .5 + .5 * rows * crisp * .8) * (.80 + .36 * br);
  vec3 crop = al;
  if (plot.x > .5) {
    if (plot.x < 1.5) crop = mix(earth, ${glsl('#6f7a2a')}, .42 + .20 * br);
    else if (plot.x < 2.5) crop = mix(earth * .9, mix(${glsl('#6a8f3a')}, ${glsl('#9cb556')}, br), .74 + .20 * smoothstep(-.5, .5, rows) * crisp + .12 * (1. - crisp));
    else if (plot.x < 3.5) crop = earth;
    else crop = mix(${glsl('#b8964f')}, ${glsl('#dcc07a')}, .5 + .5 * rows * crisp) * (.80 + .30 * br);
    kTilt.x = cos(vWPos.x * .60 + br * 1.1) * crisp * grown * (plot.x > 2.5 ? .34 : .20);
  }
  al = mix(al, crop, grown);
  float walk = pathAt(plot.z + (br - .5) * 9.) * (1. - wS.y * .6); al = mix(al, ${glsl('#c49a6b')} * (.74 + .42 * br), walk * .86);
  // The bank itself: lined with brick where the water is worked, bare clay where it is not.
  float cut = 1. - smoothstep(176., 196., plot.z + (br - .5) * 10.);
  if (cut > 0.) {
    float lined = cut * smoothstep(.36, .46, vn3(vec3(vWPos.x * .0052, 9., 2.)) + .30 * (1. - smoothstep(200., 520., abs(vWPos.x + 62.)))) * smoothstep(.30, .42, vn3(vWPos * .021) + .22);
    vec4 bk = bricks(vec2(vWPos.x * 1.04, vWPos.y * .92 + plot.z * .46)); vec3 clay = mix(${CLAY[0]}, ${CLAY[1]}, br) * .94;
    vec3 wall = fired(bk, .55); wall = mix(wall, ${glsl('#6f7a3a')}, .55 * smoothstep(.56, .74, vn3(vWPos * .05)) );
    al = mix(al, mix(clay, wall, lined), cut); float line_ = (1. - smoothstep(-27., -10., vWPos.y)); al *= mix(vec3(1.), vec3(.50, .56, .48), line_);
    kTilt += vec3(bk.r * 2. - 1., 0., bk.g * 2. - 1.) * lined * .55;
    // Leaf litter under the self-sown mustard along the viewpoint.
    float verge = smoothstep(148., 158., plot.z) * step(canalOff(vWPos.xz), 0.) * smoothstep(-1230., -1160., vWPos.x) * (1. - smoothstep(-620., -540., vWPos.x)); al = mix(al, mix(${glsl('#5a5a24')}, ${glsl('#8c8a3a')}, br), verge * .72);
  }`;

/** Blades: finer, shorter, and only where nobody walks or ploughs. */
export function sward(material, { field, night }) {
  return extend(material, `karwal-sward${field}${night}`, s => {
    if (field) s.vertexShader = after(s.vertexShader, 'common', LAND + 'varying float vCrop;');
    s.vertexShader = s.vertexShader.replace('transformed += iPos.xyz;', `
      float tall = .58, thin = .70;
      ${field ? `vec3 plot = landAt(iPos.xz); vCrop = plot.y > 8. ? plot.x : 0.;
        if (vCrop > .5) { tall = vCrop < 1.5 ? .30 : vCrop < 2.5 ? .92 : vCrop < 3.5 ? 0. : .34; thin = vCrop < 2.5 ? .52 : .60; }
        float clear_ = smoothstep(11., 19., abs(plot.z - 206.)) * smoothstep(150., 200., plot.z); tall *= clear_; thin *= clear_;` : ''}
      transformed = vec3(transformed.x * thin, transformed.y * tall, transformed.z * thin);
      transformed += iPos.xyz;`);
    let f = field ? after(s.fragmentShader, 'common', 'varying float vCrop;') : s.fragmentShader;
    s.fragmentShader = f.replace('diffuseColor.rgb = gc * (.86 + .30 * vn3(vWPos * .02));', `
      float dry = smoothstep(.42, .80, vn3(vec3(vWPos.xz * .0061, 3.))); gc = mix(gc, dot(gc, vec3(.35, .5, .15)) * ${glsl('#e2dd86')} * 1.5, .36 + .30 * dry);
      ${field ? `if (vCrop > 1.5 && vCrop < 2.5) gc = mix(${glsl('#4c7430')}, ${glsl('#9dbb55')}, vG.x); else if (vCrop > 3.5) gc = mix(${glsl('#a98a4c')}, ${glsl('#e0c884')}, vG.x);` : ''}
      diffuseColor.rgb = gc * (.86 + .30 * vn3(vWPos * .02));`);
  });

}

/** Field stones: sun-warmed sandstone with lichen on the shaded crown, in place of a baked seam. */
export function stones(world, data) {
  const undo = [], seen = new Set(), shapes = new Set();
  for (const kind of data.instances.keys()) if (kind.startsWith('rock')) world.assets.ready('prop/' + kind)?.scene.traverse(o => { if (o.isMesh) shapes.add(o.geometry); });
  world.world.group.traverse(o => {
    const m = o.material; if (!o.isInstancedMesh || !shapes.has(o.geometry) || seen.has(m)) return; seen.add(m);
    undo.push(extend(m, 'karwal-stone', s => {
      s.fragmentShader = after(s.fragmentShader, 'roughnessmap_fragment', `
        float strata = vn3(vec3(vWPos.xz * .022, vWPos.y * .12)), grit = vn3(vWPos * .31) * .55 + vn3(vWPos * 1.25) * .45, broad = vn3(vWPos * .038); vec3 upW = inverseTransformDirection(normalize(vNormal), viewMatrix);
        vec3 st = mix(${glsl('#8b6f55')}, ${glsl('#c7a67c')}, smoothstep(.18, .78, strata * .55 + broad * .45)) * (.80 + .34 * grit);
        st = mix(st, ${glsl('#8d9254')} * (.7 + .5 * grit), smoothstep(.56, .82, upW.y * .55 + broad * .55) * .62);
        // Tilted beds, weathered back at each joint.
        float bed = dot(vWPos, vec3(.18, 1., .11)) * .052 + broad * 1.7 + strata * .35, joint = abs(fract(bed) - .5) * 2., crack = smoothstep(.86, .99, joint) * smoothstep(.30, .55, vn3(vWPos * .017 + 5.));
        st *= (.90 + .16 * fract(bed)) * (1. - .52 * crack); st = mix(st, ${glsl('#b7ad84')}, smoothstep(.60, .66, vn3(vWPos * .13 + 31.) * .6 + vn3(vWPos * .52) * .4) * .42);
        diffuseColor.rgb = st * mix(.62, 1., smoothstep(-.6, .35, upW.y)); roughnessFactor = .97;`);
      s.fragmentShader = after(s.fragmentShader, 'metalnessmap_fragment', 'metalnessFactor = 0.;');
      s.fragmentShader = after(s.fragmentShader, 'normal_fragment_maps', 'normal = normalize(nonPerturbedNormal + (vec3(grit, vn3(vWPos * .31 + 7.), vn3(vWPos * .31 + 19.)) - .5) * .30 + (viewMatrix * vec4(0., (fract(bed) - .5) * .34 - crack * .5, 0., 0.)).xyz);');
    }));
  });
  return () => undo.reverse().forEach(f => f());
}
