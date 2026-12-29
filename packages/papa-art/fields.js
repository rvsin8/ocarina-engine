import * as T from 'three';
import { BOUNDS, KILLA, FIELD_COT, crop } from '@world/karwal/village';
import { after, extend, glsl } from './shade.js';

// What grows where. One texel per killa, read by both the soil and the blades, so the edge of a crop is one edge.
// Karwal's holdings are consolidated squares lying true to north, 67.06 by 60.35 metres; the crop in each is invented.
const ID = { berseem: 0, mustard: 1, wheat: 2, plough: 3, cane: 4 }, M = 36;
// The green channel shares the tree mask but covers just the settlement.
// Project the *bottom* edge of each upright face onto the ground. This
// follows the actual walls, gaps, carts and troughs in each era, including
// diagonal ones. Never bake a direction of sunlight into the dirt.
const TOWN = 384*M;
export function contactShade(data, pixels, n) {
  const k = n / TOWN;
  function lay(x, z, endX, endZ, height) {
    const dx = endX - x, dz = endZ - z, length2 = dx*dx + dz*dz;
    if (length2 < 10) return;
    const radius = 19 + Math.min(height*.56, 84, Math.sqrt(length2)*.75);
    const weight = Math.min(1, .55 + height/125);
    const bound = v => Math.max(1, Math.min(n-1, Math.round(v*k + n*.5)));
    const right = bound(Math.max(x, endX) + radius), bottom = bound(Math.max(z, endZ) + radius);
    const left = bound(Math.min(x, endX) - radius), top = bound(Math.min(z, endZ) - radius);
    for (let j=top; j<bottom; j++) for (let i=left; i<right; i++) {
      const u = (i+.5-n*.5)/k-x, v = (j+.5-n*.5)/k-z;
      const t = Math.max(0, Math.min(1, (u*dx + v*dz)/length2));
      const d = Math.sqrt((u-t*dx)**2 + (v-t*dz)**2);
      if (d >= radius) continue;
      const value = weight*(.72*(1-d/radius)**2 + .28*Math.max(0,1-d/29)**2);
      const index = 2*(j*n+i)+1;
      pixels[index] = Math.max(pixels[index], Math.round(255*value));
    }
  }
  const edges = data.groundEdges;
  if (!edges) return;
  for (let i=0; i<edges.length; i+=5)
    lay(edges[i], edges[i+1], edges[i+2], edges[i+3], edges[i+4]);
}

// Occlusion under the windbreaks has to survive well beyond the last
// dynamic shadow cascade. One metre-scale mask, shared by soil and leaves.
// Keep the contact centred even as the sun moves across the holding.
function roots(data) {
  const n=1024, a=new Uint8Array(2*n*n);
  const sx=n/(BOUNDS.e-BOUNDS.w), sy=n/(BOUNDS.n-BOUNDS.s);
  function press(x,z,r,weight) {
    const cx=(x/M-BOUNDS.w)*sx,cy=(-z/M-BOUNDS.s)*sy;
    const rx=r*sx, ry=r*sy;
    for(let j=Math.max(0,Math.floor(cy-ry));j<Math.min(n,cy+ry);j++) {
      for(let i=Math.max(0,Math.floor(cx-rx));i<Math.min(n,cx+rx);i++) {
        const d=((i+.5-cx)/rx)**2+((j+.5-cy)/ry)**2;
        const index = 2*(j*n+i);
        if(d<1) a[index]=Math.min(255,a[index]+weight*(1-d)**2);
      }
    }
  }
  for(const [name,list] of data.instances) if(name.startsWith('tree-')) {
    for(const {x,z,s,species} of list) {
      press(x,z,s*(species==='safeda'?4.6:7.3),143);
      press(x,z,s*2.2,181);
    }
  }
  for(const {x,z} of data.repeats?.get('k-tubewell')?.list||[]) {
    press(x,z,7.3,200);
    press(x,z,4.8,226);
  }
  contactShade(data,a,n);
  const mask=new T.DataTexture(a,n,n,T.RGFormat);
  mask.magFilter=mask.minFilter=T.LinearFilter; mask.needsUpdate=true;
  return { uRoots:{value:mask},uHolding:{value:new T.Vector4(sx/n/M,-sy/n/M,-BOUNDS.w*sx/n,-BOUNDS.s*sy/n)} };
}
export const ROOTS=`uniform sampler2D uRoots;
uniform vec4 uHolding;
float rootsAt(vec2 p) { return texture2D(uRoots,p*uHolding.xy+uHolding.zw).r; }`;

export function cropMap(era,data) {
  const i0 = Math.floor(BOUNDS.w / KILLA[0]) - 1, j0 = Math.floor(BOUNDS.s / KILLA[1]) - 1, w = Math.ceil(BOUNDS.e / KILLA[0]) - i0 + 2, h = Math.ceil(BOUNDS.n / KILLA[1]) - j0 + 2, d = new Uint8Array(w * h);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) d[j * w + i] = 20 + 50 * ID[crop((i0 + i + .5) * KILLA[0], (j0 + j + .5) * KILLA[1], era)];
  const t = new T.DataTexture(d, w, h, T.RedFormat); t.minFilter = t.magFilter = T.NearestFilter; t.unpackAlignment = 1; t.needsUpdate = true;
  const shade=roots(data);
  return { shade, dispose(){ t.dispose(); shade.uRoots.value.dispose(); }, uniforms: { ...shade, uCrops: { value: t }, uCropAt: { value: new T.Vector4(i0, j0, w, h) } } };
}
const READ = `uniform sampler2D uCrops; uniform vec4 uCropAt;
/** x crop (0 berseem, 1 mustard, 2 wheat, 3 ploughed, 4 cane), y metres to the nearest bund, zw metres inside the killa. */
vec4 cropAt(vec2 p){ vec2 m = vec2(p.x, -p.y) / ${M}. / vec2(${KILLA[0]}, ${KILLA[1]}), k = floor(m), f = (m - k) * vec2(${KILLA[0]}, ${KILLA[1]}), e = min(f, vec2(${KILLA[0]}, ${KILLA[1]}) - f); float c = texture2D(uCrops, (k - uCropAt.xy + .5) / uCropAt.zw).r * 255.; return vec4(floor((c - 20.) / 50. + .5), min(e.x, e.y), f); }`;

export function fields(material,map,seat=false,calm,frames) {
  const wind={value:1};
  if(frames) frames.push(()=>{wind.value=calm()?0:1;});
  return extend(material, 'karwal-fields'+seat, s => {
    s.uniforms.uFieldWind=wind;
    Object.assign(s.uniforms, map.uniforms); let f = after(s.fragmentShader, 'common', READ+ROOTS+'\nuniform float uFieldWind;');
    // Sown ground is told from village ground by the splat map: worn earth never carries a crop.
    f = f.replace('al *= 1. - .42 * wet; diffuseColor.rgb = al;', `
      vec4 plot = cropAt(vWPos.xz + (br - .5) * 14.); float open_ = (1. - smoothstep(.30, .62, vS.x * (1. - step(2.5, plot.x) * step(plot.x, 3.5) * smoothstep(.333, .532, vS.w+.14*(br-.5))))) * (1. - smoothstep(.2, .6, vS.z)), sown = open_ * smoothstep(.45, .9, plot.y), wide = fwidth(vWPos.x) + fwidth(vWPos.z), crisp = 1. - smoothstep(2.4, 9., wide);
      float row = plot.x < 2.5 ? vWPos.x : vWPos.z, line_ = sin(row * .72 + br * .9) * .5 + .5, patch_ = vn3(vec3(vWPos.xz * .0032, 4.)), fine = vn3(vWPos * .23);
      vec3 soil_ = mix(${glsl('#6d4c33')}, ${glsl('#a37c55')}, br) * (.82 + .3 * fine), grown = soil_;
      if (plot.x < .5) grown = mix(${glsl('#4d8a35')}, ${glsl('#7fb04a')}, br) * (.80 + .3 * fine);
      else if (plot.x < 1.5) { float bloom = smoothstep(.34, .62, fine * .6 + br * .4 + .12 * patch_); grown = mix(${glsl('#6e8a34')}, ${glsl('#deb42a')}, mix(bloom * .62, .35+.19*patch_, 1. - crisp)) * (.88 + .2 * br); }
      else if (plot.x < 2.5) grown = mix(soil_ * .8, mix(${glsl('#4f8a45')}, ${glsl('#87b35a')}, br), mix(.62 + .38 * line_, .86, 1. - crisp)) * (.86 + .24 * patch_);
      else if (plot.x < 3.5) {
        // Let disturbed earth run out into the dust of the lanes. Rough
        // furrows stay legible without cutting a square out of the road.
        float furrow = .5+.5*sin(row*.27+br*3.1+.72*patch_);
        grown = mix(al,soil_ * (1.04+.27*furrow)*mix(1.,.78+.44*line_,crisp),.6);
      }
      else grown = mix(${glsl('#7f8f45')}, ${glsl('#b3b56a')}, br) * (.7 + .3 * line_);
      // Alternating rows remain visible after the last drawn leaf. A broad
      // breeze passes along the field before it reaches the planted stems.
      float farRow = .5+.5*cos(row*.086+br*.7);
      float track = .5+.5*sin(row*.021+vn3(vWPos*.006)*.39);
      float drift = .5+.5*sin(dot(vWPos.xz,vec2(.012,.006))+patch_*3.-uTime*.81*uFieldWind);
      float ridge = (1.-smoothstep(.7,1.,track))*.036;
      float seam = 1.-smoothstep(.19,.8,plot.y);
      float taper = 1.-smoothstep(10.,92.,length(fwidth(vWPos.xz)));
      grown = mix(grown,soil_,.30*smoothstep(.943,.991,track)*taper);
      grown *= .64+.20*farRow*taper+.20*patch_+.16*drift+ridge;
      // Interrupted trails between adjacent planted rows.
      float channel = smoothstep(.936,.984,track)*smoothstep(.31,.57,patch_);
      grown = mix(grown,grown*vec3(.45,.55,.49),channel*taper);
      grown = mix(grown,grown*vec3(.62,.73,.5),seam);
      al = mix(al, grown, sown); al = mix(al, ${glsl('#a98f5e')} * (.8 + .35 * br), open_ * (1. - smoothstep(.35, .85, plot.y)) * .72);
      ${seat ? `
        vec2 aroundSeat=(vWPos.xz - vec2(${(36*FIELD_COT[0]).toFixed(1)},${(-36*FIELD_COT[1]).toFixed(1)}))*vec2(.82,1.);
        float wear=1.-smoothstep(71.,130.,length(aroundSeat)+(br-.5)*32.);
        al=mix(al,soil_*(.69+.26*br),wear);
      ` : ''}
      float roots_ = rootsAt(vWPos.xz);
      float wall_ = texture2D(uRoots,vWPos.xz/${TOWN}. + .5).g;
      al *= 1. - vec3(.74,.65,.53)*max(roots_,wall_)*(.78+.38*br);
      al *= 1. - .42 * wet; diffuseColor.rgb = al;`);
    s.fragmentShader = f;
  });
}
/** Blades take the height and colour of whatever is sown under them. */
export function blades(material, map) {
  return extend(material, 'karwal-blades', s => {
    Object.assign(s.uniforms, map.uniforms); s.vertexShader = after(s.vertexShader, 'common', READ + ' varying float vCrop;').replace('transformed += iPos.xyz;', `
      vec4 plot = cropAt(iPos.xz); vCrop = plot.x; float edge_ = smoothstep(.5, 1.1, plot.y), tall = plot.x < .5 ? .42 : plot.x < 1.5 ? 1.12 : plot.x < 2.5 ? .66 : plot.x < 3.5 ? .22 : 2.5, thin = plot.x < 1.5 ? .85 : plot.x < 3.5 ? .60 : 1.1;
      tall = mix(.45, tall, edge_); transformed = vec3(transformed.x * thin, transformed.y * tall, transformed.z * thin) + iPos.xyz;`);
    s.fragmentShader = after(s.fragmentShader, 'common', 'varying float vCrop;').replace('diffuseColor.rgb = gc * (.86 + .30 * vn3(vWPos * .02));', `
      float fleck = vn3(vWPos * .16); vec3 bl = vCrop < .5 ? mix(${glsl('#3f7a2c')}, ${glsl('#8ab850')}, vG.x) : vCrop < 1.5 ? mix(${glsl('#4f7a2e')}, ${glsl('#8a9c3a')}, vG.x) : vCrop < 2.5 ? mix(${glsl('#35713a')}, ${glsl('#8fbd66')}, vG.x) : vCrop < 3.5 ? mix(${glsl('#7d6440')}, ${glsl('#b59a62')}, vG.x) : mix(${glsl('#6c8038')}, ${glsl('#c9c67c')}, vG.x);
      if (vCrop > .5 && vCrop < 1.5) bl = mix(bl, ${glsl('#f2cf2e')}, smoothstep(.42, .66, vG.x) * smoothstep(.25, .5, fleck)); diffuseColor.rgb = bl * (.84 + .32 * vn3(vWPos * .02));`);
  });
}
/** Lanes, bunds and the wrestling pit: packed river silt with cart ruts, never gravel. */
export function silt(material, tone = '#c9a274', mela=false) {
  return extend(material, 'karwal-silt' + tone, s => { s.fragmentShader = after(s.fragmentShader, 'map_fragment', `float s1 = vn3(vWPos * .045), s2 = vn3(vWPos * .24), s3 = vn3(vWPos * 1.3); diffuseColor.rgb = ${glsl(tone)} * (.70 + .34 * s1 + .16 * s2 + .10 * s3);`).replace('#include <color_fragment>', 'diffuseColor.rgb *= mix(vec3(1.), vColor.rgb * 1.55, .55);');
    if (mela) s.fragmentShader=after(s.fragmentShader,'roughnessmap_fragment',`
      float r=length(vWPos.xz);
      float rub=.35*vn3(vWPos*.13)+.65*vn3(vec3(vWPos.x*.016,vWPos.z*.031,4.));
      float drag=sin(r*.77+14.*rub);
      float beaten=vn3(vWPos*.36);
      float print_=vn3(vWPos*vec3(.098,.02,.054));
      float scuff_=smoothstep(.53,.89,print_)*(.7+.5*vn3(vWPos*.024));
      vec3 clay=mix(${glsl('#793823')},${glsl('#c37c48')},rub*.89+.081*drag*(1.-scuff_)+.104*(beaten-.45));
      clay*=.92+.12*beaten-.24*scuff_;
      float chalk=1.-smoothstep(.3,1.3,abs(r-143.+1.8*(rub-.5)));
      diffuseColor.rgb=mix(diffuseColor.rgb,clay,1.-smoothstep(180.,218.,r));
      diffuseColor.rgb=mix(diffuseColor.rgb,${glsl('#ead69f')},chalk*.59);
    `);
    s.fragmentShader = after(s.fragmentShader, 'normal_fragment_maps', 'normal = normalize(mix(nonPerturbedNormal, normal, .28));'); });
}
/** Sodium pools, salt at the edges and two red lamps reflected in the
 * road itself. World-locked noise breaks up the streaks as the car moves.
 * Intersect the sightline to each virtual lamp with the road, then spread
 * the lobe towards the viewer. Kerbs and zebra paint occlude it normally. */
export function asphalt(material, { bx, bz, half, cab, brake }) {
  return extend(material, 'karwal-asphalt', s => {
    Object.assign(s.uniforms, {uCab: cab, uBrake: brake});
    let f = after(s.fragmentShader, 'common', `
      uniform vec4 uCab;
      uniform float uBrake;
      float reflection(vec2 sampleAt, vec2 lamp, float height, vec2 ray, float width, float reach) {
        vec2 delta = cameraPosition.xz - lamp;
        vec2 footprint = lamp + delta * height / max(1., height + cameraPosition.y);
        vec2 d = sampleAt - footprint;
        float side = dot(d, vec2(ray.y,-ray.x));
        float dist = dot(d,ray);
        float across = side / max(1.,width + abs(dist)*.07);
        return exp(-across*across - dist*dist / (reach*reach));
      }
    `);
    f = after(f, 'map_fragment', `
      vec2 p_ = vWPos.xz;
      float w1 = vn3(vec3(p_ * .0035, 2.)), w2 = vn3(vec3(p_ * .021, 5.));
      float near_ = 1. - smoothstep(260., 900., length(vWPos - cameraPosition));
      float stone_ = vn3(vWPos * vec3(.53, 0., .53) + 7.);
      vec2 dug = floor(p_ / vec2(190., 150.) + .35 * w1);
      float again = step(.86, h13(vec3(dug, 3.)));
      float seam = 1. - smoothstep(.006, .022, abs(vn3(vec3(p_ * .012, 9.)) - .5));
      vec2 en_ = vec2(p_.x,-p_.y) / ${M}., grid_ = vec2(${bx.toFixed(1)}, ${bz.toFixed(1)});
      vec2 at_ = en_ - floor(en_ / grid_ + .5) * grid_;
      float edge_ = min(abs(at_.x),abs(at_.y));
      float sleet_ = smoothstep(${(half-1.65).toFixed(2)},${half.toFixed(1)},edge_ + (w2+stone_-1.)*.86);
      float tracks_ = 1.-smoothstep(.12,.48,abs(abs(edge_-3.38)-.8+(w2-.5)*.22));
      float wet = max(tracks_*.78, smoothstep(.34,.76,w1*.51+w2*.49))*(1.-sleet_);
      vec2 eye_ = normalize(cameraPosition.xz-p_+vec2(.0001));
      float flakes_ = vn3(vec3(p_*.12,6.));
      float broken_ = smoothstep(.25,.71, flakes_*.6 + stone_*.34 + .15*w2);
      diffuseColor.rgb = mix(${glsl('#454655')}, ${glsl('#6b6b79')}, w1) * (.88 + .20 * w2)
        * (1. + near_ * .32 * (stone_ - .5)) * mix(1., .82, again) * mix(1., .61, seam * (1. - again) * .8)
        * mix(1., .68, wet);
      diffuseColor.rgb = mix(diffuseColor.rgb, ${glsl('#b1b1ca')}*(.65+.5*flakes_), sleet_);
    `).replace('#include <color_fragment>', '');
    f = after(f, 'roughnessmap_fragment', 'roughnessFactor = mix(.90, .42, wet);');
    f = after(f, 'emissivemap_fragment', `
      vec2 corner_ = vec2(${(half - .69).toFixed(2)}, ${(half + .7).toFixed(2)});
      vec2 lamp_ = at_ - corner_ * sign(dot(at_,corner_));
      float d2_ = dot(lamp_,lamp_);
      totalEmissiveRadiance += diffuseColor.rgb * vec3(1., .69, .38)
        * (1.38*exp(-d2_/34.) + .5*exp(-d2_/210.)) * (1. + .68*wet);
      float ripple_ = (.12+wet*.88)*(.15+broken_*.85);
      vec2 source_ = p_ - lamp_*vec2(36.,-36.);
      totalEmissiveRadiance += vec3(.83,.53,.29)*ripple_*.30*reflection(p_,source_,181.,eye_,13.,144.);
      totalEmissiveRadiance += vec3(.083,.091,.15)*ripple_*(.2+.8*smoothstep(100.,690.,length(cameraPosition-vWPos)));
      vec2 car_ = p_-uCab.xy, fwd_ = uCab.zw, right_ = vec2(fwd_.y,-fwd_.x);
      float behind_ = -dot(car_,fwd_);
      if (behind_>78. && behind_<365. && abs(dot(car_,right_)) < 175.) {
        vec2 axle_ = uCab.xy-92.*fwd_;
        float lamps_ = reflection(p_,axle_+25.*right_,27.5,eye_,6.7,58.) +
                       reflection(p_,axle_-25.*right_,27.5,eye_,6.7,58.);
        totalEmissiveRadiance += vec3(1.,.038,.010)*(.45+1.45*uBrake)*(.1+ripple_)*lamps_
          * smoothstep(78.,93.,behind_)*smoothstep(.02,.52,dot(eye_,-fwd_));
      }
    `);
    s.fragmentShader = after(f, 'normal_fragment_maps', 'normal = normalize(mix(nonPerturbedNormal, normal, .064));');
  });
}

/**
 * The courtyard walls let the camera through, so a wall can stand between it and Papa. Where one does, a hole opens in it, wider toward him,
 * and only in faces that lie across the line of sight: a lane wall he is walking beside is left whole, and the wall's top stays to show it is there.
 */
export function cutaway(material) {
  return extend(material, 'karwal-cutaway', s => {
    s.fragmentShader = after(s.fragmentShader, 'common', 'uniform vec3 uFocus;').replace('#include <opaque_fragment>', `{ vec3 ax_ = uFocus + vec3(0., 38., 0.) - cameraPosition, to_ = vWPos - cameraPosition; float L_ = max(length(ax_), 1.); ax_ /= L_; float al_ = dot(to_, ax_), off_ = length(to_ - ax_ * al_), t_ = al_ / L_;
      if (t_ > .02 && t_ < .93 && L_ < 900.) { float R_ = 30. + 34. * t_, across_ = smoothstep(.30, .52, abs(dot(normalize(cross(dFdx(vWPos), dFdy(vWPos))), ax_))), keep_ = 1. - across_ * (1. - smoothstep(R_ * .62, R_, off_)); if (keep_ < fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))))) discard; } }
      #include <opaque_fragment>`);
  });
}
