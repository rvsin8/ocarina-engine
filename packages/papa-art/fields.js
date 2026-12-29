import * as T from 'three';
import { BOUNDS, KILLA, crop } from '@world/karwal/village';
import { after, extend, glsl } from './shade.js';

// What grows where. One texel per killa, read by both the soil and the blades, so the edge of a crop is one edge.
// Karwal's holdings are consolidated squares lying true to north, 67.06 by 60.35 metres; the crop in each is invented.
const ID = { berseem: 0, mustard: 1, wheat: 2, plough: 3, cane: 4 }, M = 36;
export function cropMap(era) {
  const i0 = Math.floor(BOUNDS.w / KILLA[0]) - 1, j0 = Math.floor(BOUNDS.s / KILLA[1]) - 1, w = Math.ceil(BOUNDS.e / KILLA[0]) - i0 + 2, h = Math.ceil(BOUNDS.n / KILLA[1]) - j0 + 2, d = new Uint8Array(w * h);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) d[j * w + i] = 20 + 50 * ID[crop((i0 + i + .5) * KILLA[0], (j0 + j + .5) * KILLA[1], era)];
  const t = new T.DataTexture(d, w, h, T.RedFormat); t.minFilter = t.magFilter = T.NearestFilter; t.unpackAlignment = 1; t.needsUpdate = true;
  return { t, uniforms: { uCrops: { value: t }, uCropAt: { value: new T.Vector4(i0, j0, w, h) } } };
}
const READ = `uniform sampler2D uCrops; uniform vec4 uCropAt;
/** x crop (0 berseem, 1 mustard, 2 wheat, 3 ploughed, 4 cane), y metres to the nearest bund, zw metres inside the killa. */
vec4 cropAt(vec2 p){ vec2 m = vec2(p.x, -p.y) / ${M}. / vec2(${KILLA[0]}, ${KILLA[1]}), k = floor(m), f = (m - k) * vec2(${KILLA[0]}, ${KILLA[1]}), e = min(f, vec2(${KILLA[0]}, ${KILLA[1]}) - f); float c = texture2D(uCrops, (k - uCropAt.xy + .5) / uCropAt.zw).r * 255.; return vec4(floor((c - 20.) / 50. + .5), min(e.x, e.y), f); }`;

export function fields(material, map) {
  return extend(material, 'karwal-fields', s => {
    Object.assign(s.uniforms, map.uniforms); let f = after(s.fragmentShader, 'common', READ);
    // Sown ground is told from village ground by the splat map: worn earth never carries a crop.
    f = f.replace('al *= 1. - .42 * wet; diffuseColor.rgb = al;', `
      vec4 plot = cropAt(vWPos.xz + (br - .5) * 14.); float open_ = (1. - smoothstep(.30, .62, vS.x * (1. - step(2.5, plot.x) * step(plot.x, 3.5) * step(.42, vS.w)))) * (1. - smoothstep(.2, .6, vS.z)), sown = open_ * smoothstep(.45, .9, plot.y), wide = fwidth(vWPos.x) + fwidth(vWPos.z), crisp = 1. - smoothstep(2.4, 9., wide);
      float row = plot.x < 2.5 ? vWPos.x : vWPos.z, line_ = sin(row * .72 + br * .9) * .5 + .5, patch_ = vn3(vec3(vWPos.xz * .0032, 4.)), fine = vn3(vWPos * .23);
      vec3 soil_ = mix(${glsl('#6d4c33')}, ${glsl('#a37c55')}, br) * (.82 + .3 * fine), grown = soil_;
      if (plot.x < .5) grown = mix(${glsl('#4d8a35')}, ${glsl('#7fb04a')}, br) * (.80 + .3 * fine);
      else if (plot.x < 1.5) { float bloom = smoothstep(.34, .62, fine * .6 + br * .4 + .12 * patch_); grown = mix(${glsl('#6e8a34')}, ${glsl('#e8c52c')}, mix(bloom * .86, .74, 1. - crisp)) * (.88 + .2 * br); }
      else if (plot.x < 2.5) grown = mix(soil_ * .8, mix(${glsl('#4f8a45')}, ${glsl('#87b35a')}, br), mix(.62 + .38 * line_, .86, 1. - crisp)) * (.86 + .24 * patch_);
      else if (plot.x < 3.5) grown = soil_ * mix(1., .70 + .55 * line_, crisp);
      else grown = mix(${glsl('#7f8f45')}, ${glsl('#b3b56a')}, br) * (.7 + .3 * line_);
      al = mix(al, grown, sown); al = mix(al, ${glsl('#a98f5e')} * (.8 + .35 * br), open_ * (1. - smoothstep(.35, .85, plot.y)) * .72);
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
export function silt(material, lived = false, tone = '#c9a274') {
  return extend(material, 'karwal-silt' + tone + lived, s => { s.fragmentShader = after(s.fragmentShader, 'map_fragment', `float s1 = vn3(vWPos * .045), s2 = ${lived ? '.5' : 'vn3(vWPos * .24)'}, s3 = ${lived ? '.5' : 'vn3(vWPos * 1.3)'}; diffuseColor.rgb = ${glsl(tone)} * (.70 + .34 * s1 + .16 * s2 + .10 * s3);`).replace('#include <color_fragment>', 'diffuseColor.rgb *= mix(vec3(1.), vColor.rgb * 1.55, .55);');
    s.fragmentShader = after(s.fragmentShader, 'normal_fragment_maps', 'normal = normalize(mix(nonPerturbedNormal, normal, .28));'); });
}
/** The avenue after sleet: rolled stone, tar seams, squares dug up and laid again, and a dull shine where the tyres run. Flat, so it never reads as water. */
// Every street lamp in the grid lights the road under it here, by its distance to the nearest crossing, so sixty pools of light cost none of the scene's real lamps.
export function asphalt(material, { bx, bz, half }) {
  return extend(material, 'karwal-asphalt', s => {
    s.fragmentShader = after(s.fragmentShader, 'map_fragment', `
      vec2 en_ = vec2(vWPos.x, -vWPos.z) / ${M}.;
      vec2 grid_ = vec2(${bx.toFixed(1)}, ${bz.toFixed(1)}), at_ = en_ - floor(en_ / grid_ + .5) * grid_;
      float w1 = vn3(vec3(vWPos.xz * .0035, 2.)), w2 = vn3(vec3(vWPos.xz * .021, 5.));
      float near_ = 1. - smoothstep(260., 900., length(vWPos - cameraPosition));
      float stone_ = (vn3(vWPos * vec3(1.7, 0., 1.7) + 7.) - .5) * near_;

      // Leave a broken join just inside a repair. Keep the rest of the lane clear.
      vec2 laid_ = vWPos.xz / vec2(190., 150.) + .033 * w2 + .012 * stone_;
      float again = step(.85, h13(vec3(floor(laid_), 3.)));
      vec2 edge_ = abs(fract(laid_) - .5);
      float seam = again * smoothstep(.478, .498, max(edge_.x, edge_.y));

      // Two polished tracks in each lane lead into the lamp pools.
      vec2 street_ = abs(at_);
      float across_ = min(street_.x, street_.y);
      float groove_ = abs(abs(across_ - 3.4) - .86);
      float worn_ = (1. - smoothstep(.05, .51, groove_ + w2 * .1)) * smoothstep(3., 8., max(street_.x, street_.y));
      float wet = smoothstep(.47, .87, w1 * .55 + w2 * .45 + worn_ * .24 + stone_ * .10);
      diffuseColor.rgb = mix(${glsl('#50515d')}, ${glsl('#75747b')}, w1) * (.89 + .20 * w2) * (1. + .33 * stone_);
      diffuseColor.rgb *= (1. - .11 * again - .15 * seam) * (1. - .18 * wet - .055 * worn_);`).replace('#include <color_fragment>', '');
    s.fragmentShader = after(s.fragmentShader, 'roughnessmap_fragment', 'roughnessFactor = mix(.93, .41, wet);');
    s.fragmentShader = after(s.fragmentShader, 'emissivemap_fragment', `
      vec2 lamp_ = vec2(${(half - .69).toFixed(2)}, ${(half + .7).toFixed(2)});
      vec2 a_ = at_ - lamp_, b_ = at_ + lamp_;
      float d2_ = min(dot(a_, a_), dot(b_, b_));
      totalEmissiveRadiance += diffuseColor.rgb * vec3(1., .66, .36) * (1.7 * exp(-d2_ / 34.) + .55 * exp(-d2_ / 210.)) * (1. + .8 * wet);`);
    s.fragmentShader = after(s.fragmentShader, 'normal_fragment_maps', 'normal = normalize(mix(nonPerturbedNormal, normal, .05));');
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
