import * as T from 'three';
import { after, extend, glsl, reliefTexture, tileNoise } from './shade.js';
import { inHouse } from './layout.js';

// Hand-made brick under lime plaster. One relief texture serves walls, bridge, canal lining and
// parapets, sampled in world space so courses stay level and never stretch over a stock box.
const COLS = 8, ROWS = 20; // a tile covers 128 units: thin bricks of 16 by 6.4, about 44 by 18 cm
export function brickRelief(size = 512) {
  const wob = tileNoise(32, 71), fine = tileNoise(128, 19), rnd = tileNoise(64, 5), f = Math.floor;
  return reliefTexture(size, (u, v) => {
    const row = f(v * ROWS), shift = (row % 2) * .5 + (rnd(row * 7.31, 3) - .5) * .10, a = u * COLS + shift, col = (f(a) % COLS + COLS) % COLS;
    const id = rnd(col * 5.17 + .5, row * 3.71 + .5), fx = a - f(a), fy = v * ROWS - row, w = (wob(u * 32, v * 32) - .5) * .8;
    const edge = Math.min(Math.min(fx, 1 - fx) * 16 - .50 - w * .5, Math.min(fy, 1 - fy) * 6.4 - .42 - w * .42);
    const face = Math.min(1, Math.max(0, edge / .85)), soft = face * face * (3 - 2 * face);
    const pit = fine(u * 128, v * 128) * .5 + fine(u * 256 + 9, v * 256) * .5, chip = Math.max(0, wob(u * 16 + 4, v * 32) - .74) * 1.6;
    return [soft * (.70 + .22 * id - chip) + .10 * pit, Math.min(1, id * .86 + pit * .16)];
  }, size / 512 * 3.4);
}

export const BRICK = `
uniform sampler2D uBrick;
vec3 faceN;
void findFace(){ faceN = normalize(cross(dFdx(vWPos), dFdy(vWPos))); }
vec2 faceUv(vec3 p){ if (abs(faceN.y) > .8) return p.xz; return vec2(dot(p.xz, normalize(vec2(-faceN.z, faceN.x))), p.y); }
vec4 bricks(vec2 uv){ return texture2D(uBrick, uv / 96.); }
vec3 fired(vec4 b, float wear){
  vec3 c = mix(${glsl('#6f3324')}, ${glsl('#a4553a')}, smoothstep(.06, .50, b.a)); c = mix(c, ${glsl('#c98d62')}, smoothstep(.66, .95, b.a) * .85);
  c = mix(c, ${glsl('#b98f6c')}, wear * .30);
  return mix(${glsl('#9c8462')} * (.52 + .30 * wear), c * (.66 + .42 * b.b), smoothstep(.16, .42, b.b));
}
vec3 relief(vec4 b, vec3 base, float k){
  vec2 g = (b.rg * 2. - 1.) * k; vec3 t = abs(faceN.y) > .8 ? vec3(1., 0., 0.) : normalize(vec3(-faceN.z, 0., faceN.x)), up = abs(faceN.y) > .8 ? vec3(0., 0., 1.) : vec3(0., 1., 0.);
  return normalize(base + t * g.x + up * g.y);
}`;
/** Turn a world-space normal back into the view space the lighting chunks expect. */
export const TO_VIEW = 'normal = normalize((viewMatrix * vec4(kN, 0.)).xyz);';

const vertexKind = s => { s.vertexShader = after(s.vertexShader, 'common', 'attribute float aKind; varying float vKind;'); s.vertexShader = after(s.vertexShader, 'begin_vertex', 'vKind = aKind;'); };
const program = (s, uniforms, pars, colour, normal) => {
  Object.assign(s.uniforms, uniforms);
  s.fragmentShader = after(s.fragmentShader, 'common', `varying float vKind;\n${pars}`).replace('void main() {', `${BRICK}\nvoid main() {`);
  s.fragmentShader = after(s.fragmentShader, 'roughnessmap_fragment', colour); if (normal) s.fragmentShader = after(s.fragmentShader, 'normal_fragment_maps', normal);
};

// The same three noise bands age every surface, so neighbouring materials weather together.
const AGE = 'float age = vn3(vWPos * .031) * .62 + vn3(vWPos * .118) * .38; float foot = max(0., vWPos.y - uFoot); float low = 1. - smoothstep(4., 58., foot);';

// The wall lies thousands of units from the origin. Tiny errors in a
// derivative of its position get multiplied by that distance when the
// wall is projected onto its tangent. Use the authored face normal for
// the projection, before any bump mapping or wind changes it.
const WALL_FACE='faceN = inverseTransformDirection(normalize(vNormal), viewMatrix);';
const CLAY = ['uniform float uFoot;', `${WALL_FACE} ${AGE}
  vec2 wall = faceUv(vWPos);
  vec4 bk = bricks(wall);
  float kiln = vn3(vec3(wall*vec2(.024,.031),7.));
  float salt = smoothstep(.53,.89,age*.47+kiln*.53)*low;
  vec3 clay = fired(bk,.34+.6*age);
  clay *= vec3(.98,.93,.9)+vec3(.07,.17,.13)*kiln;
  clay = mix(clay, ${glsl('#bd9270')}, .3*salt);
  diffuseColor.rgb = clay*(.92+.115*age-.21*low);
  roughnessFactor = .95;`,
  'vec3 kN = relief(bk, faceN, .43); ' + TO_VIEW];

// Plaster brushed onto damp brick. The direction of water is vertical.
// Chips collect in runs along the base instead of dotting every blank wall.
const LIME = [`uniform float uFoot;`, `${WALL_FACE} ${AGE}
  vec2 wall = faceUv(vWPos);
  float stroke = vn3(vec3(wall*vec2(.14,.028),3.8));
  float wash = vn3(vec3(wall*vec2(.009,.013),11.));
  float courses = floor((wall.y+age*.82)/4.8);
  float patchy = vn3(vec3(wall.x*.04,courses*.26,14.));
  float high = smoothstep(.49,.73,wash*.44+patchy*.30+stroke*.10+age*.16);
  float flake = smoothstep(.28,.74,high*low*.91+max(0.,high-.89)*2.4+age*.09);
  vec4 bk = bricks(wall);
  vec3 lime = diffuseColor.rgb*mix(vec3(.86,.75,.62),vec3(1.11,1.08,1.0),wash);
  lime *= .93+.09*age+.05*stroke-.18*low;
  float border = 1.-smoothstep(0.,1.9,abs(foot-20.-.36*stroke));
  lime *= 1.-.10*border;
  diffuseColor.rgb = mix(lime,fired(bk,.73)*.87,flake);
  roughnessFactor = .93;`,
  'vec3 kN = mix(inverseTransformDirection(normal, viewMatrix), relief(bk, faceN, .54), flake); ' + TO_VIEW];

const RECIPES = {
  // Limewash over brick. It goes first where rain splashes and where hands and cots rub.
  plaster: [`uniform float uFoot;`, `findFace(); ${AGE}
    float lost = age - (.735 - .235 * low), peel = smoothstep(0., .035, lost); vec4 bk = bricks(faceUv(vWPos)); vec3 lime = diffuseColor.rgb;
    float stain = smoothstep(.36, .70, vn3(vec3(vWPos.xz * .11, vWPos.y * .017)));
    lime = mix(lime * vec3(1.03, 1., .95), lime * vec3(.70, .60, .47), low * .62 + stain * .20); lime *= .90 + .16 * age;
    diffuseColor.rgb = mix(lime, fired(bk, .55), peel) * (1. - .40 * smoothstep(-.045, 0., lost) * (1. - smoothstep(0., .05, lost)));
    roughnessFactor = .96;`, 'vec3 kN = mix(inverseTransformDirection(normal, viewMatrix), relief(bk, faceN, .9), peel); ' + TO_VIEW],
  // Kind 1 is anything belonging to a wall: plinths, corner posts, wall bands. The rest keeps its stock texture, warmed.
  stone: [`uniform float uFoot;`, `findFace(); ${AGE} vec4 bk = bricks(faceUv(vWPos)); float isWall = step(.5, vKind);
    vec3 sand = diffuseColor.rgb * vec3(1.10, .97, .78) * (.80 + .34 * age);
    diffuseColor.rgb = mix(sand, fired(bk, .30 + .5 * age) * (1. - .34 * low), isWall); roughnessFactor = .94;`,
    'vec3 kN = mix(inverseTransformDirection(normal, viewMatrix), relief(bk, faceN, .95), isWall); ' + TO_VIEW],
  timber: [`uniform float uFoot;`, `findFace(); ${AGE} vec4 bk = bricks(faceUv(vWPos)); float isWall = step(.5, vKind);
    vec3 wood = diffuseColor.rgb * mix(vec3(.62, .56, .50), vec3(1.10, 1.02, .92), age);
    diffuseColor.rgb = mix(wood, fired(bk, .35 + .4 * age) * (1. - .30 * low), isWall); roughnessFactor = .95;`,
    'vec3 kN = mix(inverseTransformDirection(normal, viewMatrix), relief(bk, faceN, .95), isWall); ' + TO_VIEW],
  brick: [`uniform float uFoot;`, `findFace(); ${AGE} vec4 bk = bricks(faceUv(vWPos)); diffuseColor.rgb = fired(bk, .35 + .6 * age); roughnessFactor = .95;`, 'vec3 kN = relief(bk, faceN, .95); ' + TO_VIEW],
  tile: [`uniform float uFoot;`, `${AGE} diffuseColor.rgb *= vec3(1.04, .97, .84) * (.76 + .36 * age); roughnessFactor = .90;`, '']
};

// Bricks on edge, laid in rings about the Great Lantern. Pale courses and eight ribs of sandstone
// draw the eye, and the feet, in from the four lanes.
const PAVING = `
  float rr = length(vWPos.xz), turn = atan(vWPos.z, vWPos.x) / 6.2831853 + .5, course = floor(rr / 8.2), inRow = fract(rr / 8.2);
  float many = max(6., floor(6.2831853 * (course + .5) * 8.2 / 17.5)), along = turn * many + fract(course * .5), brickId = floor(along), id = h13(vec3(brickId, course, 7.));
  float px = clamp(fwidth(rr) / 8.2, 0., 1.), fade = 1. - smoothstep(.16, .60, px), long_ = 17.5;
  float ex = min(fract(along), 1. - fract(along)) * long_, ey = min(inRow, 1. - inRow) * 8.2, seam = min(ex, ey), joint = smoothstep(.35, 1.25 + px * 9., seam);
  float age = vn3(vWPos * .024) * .6 + vn3(vWPos * .09) * .4;
  vec3 clay = mix(${glsl('#7a4532')}, ${glsl('#ad6a4a')}, id); clay = mix(clay, ${glsl('#c69a74')}, smoothstep(.70, 1., id) * .8);
  float eighth = abs(fract(turn * 8. + .5) - .5) / 8. * 6.2831853 * rr, rib = 1. - smoothstep(6.6, 7.6 + px * 6., eighth), band = step(.5, 1. - abs(mod(course, 11.) - 5.));
  vec3 sand = ${glsl('#cfae82')} * (.86 + .22 * id); float pale = max(rib, band);
  vec3 laid = mix(clay, sand, pale) * mix(.96, .52 + .48 * joint, fade); laid = mix(laid, ${glsl('#b3916a')}, .46 * smoothstep(.46, .74, age) * (1. - .5 * joint * fade));
  float damp = smoothstep(.60, .72, age) * .45; diffuseColor.rgb = laid * (.82 + .30 * age) * (1. - .36 * damp); roughnessFactor = mix(.93, .52, damp * joint);`;
const PAVING_N = `
  vec2 outward = vWPos.xz / max(rr, 1.), round_ = vec2(-outward.y, outward.x); float lip = (1. - smoothstep(.3, 2.2, seam)) * fade;
  vec2 tip = ex < ey ? round_ * sign(fract(along) - .5) : outward * sign(inRow - .5); vec3 kN = normalize(vec3(tip.x * lip * .62 + (id - .5) * .10 * fade, 1., tip.y * lip * .62 + (fract(id * 7.) - .5) * .10 * fade)); ` + TO_VIEW;

/**
 * Re-shade the scene's shared masonry. Geometry, UVs and colliders are untouched; one float per
 * vertex says which stock boxes belong to a wall.
 */
export function masonry(world, { field, brick, night, bridge, campaign = false }) {
  const undo = [], uniforms = { uBrick: { value: brick }, uFoot: { value: 0 } }, seen = new Set();
  world.world.group.traverse(o => {
    const m = o.material; if (!m?.isMeshStandardMaterial || o.isInstancedMesh || !o.geometry.attributes.color) return;
    const name = m.userData.surface, g = o.geometry, isGlow = !m.map && m.emissiveIntensity > 1 && !m.transparent && !field;
    if (!isGlow && name !== 'cobble' && !(name === 'metal' && !field) && !Object.hasOwn(RECIPES, name)) return;
    const p = g.attributes.position, c = g.attributes.color, kind = new Float32Array(p.count);
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      if (field) { kind[i] = name === 'stone' && bridge(x, y, z) ? 1 : 0; continue; }
      if (name === 'stone') kind[i] = inHouse(x, z, 12) && y < 40 ? 1 : 0;
      // Untinted posts and rails are the half-timbering. Door and window joinery carries a tint.
      else if (name === 'timber') kind[i] = inHouse(x, z, 4.6) && c.getZ(i) / Math.max(c.getX(i), 1e-3) > .86 ? 1 : 0;
      else if (name === 'metal') kind[i] = Math.hypot(x, z) < 47 && y > 28 && y < 217.5 ? 1 : 0;
      else if (isGlow) kind[i] = inHouse(x, z, 9) && y > 40 && y < 130 ? 1 : 0;
    }
    g.setAttribute('aKind', new T.BufferAttribute(kind, 1));
    if (seen.has(m)) return; seen.add(m);
    if (name === 'cobble') {
      undo.push(extend(m, 'karwal-paving' + field, s => { vertexKind(s); program(s, uniforms, 'uniform float uFoot;', field ? DECK : PAVING, field ? 'vec3 kN = relief(bk, faceN, .9); ' + TO_VIEW : PAVING_N); s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', ''); }));
    } else if (name === 'metal' && !field) {
      undo.push(extend(m, 'karwal-column', s => { vertexKind(s); program(s, uniforms, 'uniform float uFoot;', COLUMN, ''); s.fragmentShader = after(after(s.fragmentShader, 'metalnessmap_fragment', 'metalnessFactor = mix(metalnessFactor * .55, 0., step(.5, vKind));'), 'normal_fragment_maps', 'normal = normalize(mix(normal, nonPerturbedNormal, mix(.6, 1., step(.5, vKind))));'); }));
    } else if (isGlow) {
      undo.push(extend(m, 'karwal-window' + night, s => { vertexKind(s); s.fragmentShader = after(after(s.fragmentShader, 'common', 'varying float vKind;'), 'emissivemap_fragment', night ? WINDOW_DUSK : WINDOW_DAY); }));
    } else if (RECIPES[name]) {
      const [pars, colour, normal] = campaign && name==='plaster' ? LIME
        : campaign && name==='brick' ? CLAY : RECIPES[name];
      undo.push(extend(m, 'karwal-' + name + (campaign?'story':''), s => { vertexKind(s); program(s, uniforms, pars, colour, normal); if (name === 'brick') s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', ''); }));
    }
  });
  return () => undo.reverse().forEach(f => f());
}

const DECK = `findFace(); vec4 bk = bricks(vWPos.zx * vec2(.82, .82)); float age = vn3(vWPos * .05); float worn = (1. - smoothstep(14., 52., abs(vKind))); diffuseColor.rgb = mix(fired(bk, .5 + .4 * age), ${glsl('#b39268')}, .30 + .28 * age); roughnessFactor = .95;`;
// The lamp tower: lime over masonry, with thin painted rings in the family's own colours.
const COLUMN = `
  float isShaft = step(.5, vKind), age = vn3(vWPos * .05) * .6 + vn3(vWPos * .19) * .4, y = vWPos.y;
  vec3 shaft = mix(${glsl('#b89c73')}, ${glsl('#e2cfa8')}, smoothstep(.25, .75, age)) * mix(.66, .94, smoothstep(34., 96., y));
  float around = atan(vWPos.z, vWPos.x) / 6.2831853 * 16., petal = abs(fract(around) - .5) * 2.;
  float ringA = (1. - smoothstep(.6, 1.2, abs(y - 100.))) + (1. - smoothstep(.6, 1.2, abs(y - 128.))), diamond = 1. - smoothstep(.80, .90, petal * .9 + abs(y - 114.) / 11.);
  shaft = mix(shaft, ${glsl('#1d5a5c')}, clamp(ringA, 0., 1.) * .92); shaft = mix(shaft, ${glsl('#a5402b')}, diamond * .90); shaft = mix(shaft, ${glsl('#e3b23f')}, (1. - smoothstep(.22, .32, petal * .9 + abs(y - 114.) / 11.)) * .95);
  shaft = mix(shaft, ${glsl('#1d5a5c')}, smoothstep(187., 189., y) * (1. - smoothstep(199., 201., y)) * .9);
  diffuseColor.rgb = mix(diffuseColor.rgb * .42, shaft, isShaft); roughnessFactor = mix(.74, .93, isShaft);`;
// By day a pane is a dark room with a pale curtain. After sunset the lamp behind it takes over.
const WINDOW_DAY = `if (vKind > .5) { float fold = .5 + .5 * sin(dot(vWPos.xz, vec2(1.35, 1.1))), drop = smoothstep(72., 104., vWPos.y); vec3 room = mix(${glsl('#2a2320')}, ${glsl('#8d7a60')}, drop * (.45 + .35 * fold)); diffuseColor.rgb = room; totalEmissiveRadiance = room * .10; }`;
const WINDOW_DUSK = `if (vKind > .5) { float fold = .5 + .5 * sin(dot(vWPos.xz, vec2(1.35, 1.1))), glow = .42 + .58 * smoothstep(58., 92., vWPos.y); totalEmissiveRadiance = ${glsl('#ff9d3f')} * glow * (.80 + .28 * fold) * 1.05; diffuseColor.rgb = ${glsl('#7a4a22')}; }`;
