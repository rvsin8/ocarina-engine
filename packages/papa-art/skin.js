import * as T from 'three';
import { after, extend, glsl } from './shade.js';

// The people keep their sculpts, textures and rigs. These edits only change how the same surface takes
// light: skin that scatters, hair and cloth that are never metal, and on Papa a drawn eye.
const EYE = 'vec3(sign(vHead.x) * .0399, .11849, .09314)';

const WEIGHT = 'float wt(float k){ return dot(skinWeight, 1. - step(.5, abs(skinIndex - k))); }';

/**
 * Everyone else. The sculptor gives skin, hair, cloth and eyes their own roughness, so one texture read tells them apart.
 * Skin lets a little light through, hair and cloth have no plastic shine, and eyes stay wet.
 */
export function people(mesh) {
  const names = mesh.skeleton.bones.map(b => b.name), at = n => names.indexOf(n), sum = list => list.map(at).filter(i => i >= 0).map(i => `wt(${i}.)`).join(' + ') || '0.', hair = sum(['head', 'hairB', 'lids']), flesh = sum(['neck', 'handL', 'handR', 'fingL', 'fingR']);
  const head = at('head'), toHead = head < 0 ? new T.Matrix4() : new T.Matrix4().multiplyMatrices(mesh.skeleton.boneInverses[head], mesh.bindMatrix);
  return extend(mesh.material, 'papa-people-2:' + hair + flesh, s => {
    Object.assign(s.uniforms, { uToHead: { value: toHead } });
    s.vertexShader = after(after(s.vertexShader, 'common', 'uniform mat4 uToHead; varying float vCrown, vFlesh; varying vec3 vHead; ' + WEIGHT), 'begin_vertex', `vCrown = ${hair}; vFlesh = min(1., vCrown + ${flesh}); vHead = (uToHead * vec4(position, 1.)).xyz;`);
    let f = after(s.fragmentShader, 'common', 'varying float vCrown, vFlesh; varying vec3 vHead; float pSkin = 0., pHair = 0., pEye = 0., pCloth = 1.;');
    f = after(f, 'map_fragment', `#if defined(USE_MAP) && defined(USE_ROUGHNESSMAP)
      { vec3 c = diffuseColor.rgb; float top = max(c.r, max(c.g, c.b)), sat = (top - min(c.r, min(c.g, c.b))) / max(top, .001), dull = texture2D(roughnessMap, vRoughnessMapUv).g;
        pEye = step(.5, vCrown) * (1. - smoothstep(.20, .36, dull)); pHair = smoothstep(.4, .7, vCrown) * smoothstep(.69, .75, dull); pSkin = smoothstep(.30, .50, sat) * step(c.b, c.r) * smoothstep(.35, .75, vFlesh) * smoothstep(.36, .46, dull) * (1. - smoothstep(.67, .73, dull)); pCloth = (1. - pSkin) * (1. - pEye) * (1. - smoothstep(.4, .7, vCrown));
        // Dark hair has gold glints painted into its texture. Where all the hair around is dark, let them go. Only hair: a face can lie
        // beside black hair on the same sheet, and was being smudged by it.
        if (pHair > .5) { vec3 low = c; float dark = 0., lum = dot(c, vec3(.3333)); vec2 px = 12. / vec2(textureSize(map, 0));
          for (int i = 0; i < 8; i++) { float a = float(i) * .7854; vec3 t = texture2D(map, vMapUv + vec2(cos(a), sin(a)) * px * (i % 2 == 0 ? 1. : 2.4)).rgb; dark += step(dot(t, vec3(.3333)), .022); low = min(low, t); }
          diffuseColor.rgb = mix(c, low * 1.4 + c * .10, smoothstep(1.6, 3.6, dark) * smoothstep(.012, .05, lum)); }
        // Skin is never one colour.
        if (pSkin > .02) diffuseColor.rgb *= mix(vec3(1.), vec3(1.02, .99, .97) * (.92 + .16 * (vn3(vHead * 70.) * .6 + vn3(vHead * 190.) * .4)), pSkin);
        // A plain weave, seen only from close by.
        vec3 w = vHead * 2600.; float fine = 1. - smoothstep(.7, 2.2, max(fwidth(w.x), fwidth(w.y))); if (fine > 0.) diffuseColor.rgb *= 1. + .10 * fine * pCloth * sin(w.x + w.z) * sin(w.y); }
      #endif`);
    f = after(f, 'roughnessmap_fragment', 'roughnessFactor = mix(max(roughnessFactor, .60), .17, pEye); roughnessFactor = mix(roughnessFactor, max(roughnessFactor, .84), max(pHair, pCloth * .7)); roughnessFactor = mix(roughnessFactor, .57, pSkin);');
    f = after(f, 'metalnessmap_fragment', 'metalnessFactor *= .08;');
    f = after(f, 'lights_physical_fragment', 'material.specularColor *= 1. - .66 * pHair - .40 * pCloth; material.specularColorBlended *= 1. - .66 * pHair - .40 * pCloth; material.specularF90 *= 1. - .6 * pHair - .3 * pCloth;');
    f = after(f, 'emissivemap_fragment', 'float nap = 1. - saturate(abs(dot(normal, normalize(vViewPosition)))); totalEmissiveRadiance += diffuseColor.rgb * uRim * nap * nap * .10;');
    // The bright edge follows the shape of the head, not each painted strand: strand by strand it reads as wet plastic.
    f = f.replace('float rimK = pow(1. - saturate(dot(normal,', 'vec3 rimN = normalize(mix(normal, nonPerturbedNormal, max(pHair, .5 * pCloth))); float rimK = (1. - .55 * pHair) * pow(1. - saturate(dot(rimN,');
    f = after(f, 'normal_fragment_maps', 'normal = normalize(mix(normal, nonPerturbedNormal, .50 * pHair));');
    // Light carried sideways through skin: the edge of a shadow on a cheek goes warm instead of grey.
    f = after(f, 'lights_fragment_end', `if (pSkin > .02) { float nl_ = dot(normal, normalize((viewMatrix * vec4(uSunDir, 0.)).xyz)); reflectedLight.directDiffuse += diffuseColor.rgb * pSkin * vec3(1., .28, .12) * .26 * smoothstep(-.42, .04, nl_) * (1. - smoothstep(.06, .55, nl_)); }`);
    s.fragmentShader = f;
  });
}

/** Papa. `mesh` is his skinned body; its bind pose tells face, hands and cloth apart without new data. */
export function papaSkin(mesh, crease) {
  const names = mesh.skeleton.bones.map(b => b.name), at = n => names.indexOf(n), sum = list => list.map(at).filter(i => i >= 0).map(i => `wt(${i}.)`).join(' + ') || '0.';
  const toHead = new T.Matrix4().multiplyMatrices(mesh.skeleton.boneInverses[at('head')], mesh.bindMatrix);
  return extend(mesh.material, 'papa-skin', s => {
    Object.assign(s.uniforms, { uToHead: { value: toHead }, uCrease: { value: crease } });
    s.vertexShader = after(s.vertexShader, 'common', 'uniform mat4 uToHead; varying vec3 vHead; varying vec4 vPart; ' + WEIGHT);
    s.vertexShader = after(s.vertexShader, 'begin_vertex', `vHead = (uToHead * vec4(position, 1.)).xyz; vPart = vec4(${sum(['head', 'lids', 'hairB'])}, ${sum(['handL', 'fingL', 'handR', 'fingR'])}, ${sum(['lids'])}, ${sum(['neck'])});`);
    let f = after(s.fragmentShader, 'common', 'varying vec3 vHead; varying vec4 vPart; uniform sampler2D uCrease; float isSkin, isHair, isCloth, isEye, glint, wet;');
    f = after(f, 'map_fragment', `{
      vec3 c = diffuseColor.rgb; float top = max(c.r, max(c.g, c.b)), sat = (top - min(c.r, min(c.g, c.b))) / max(top, .001), flesh = clamp(vPart.x + vPart.y + vPart.w, 0., 1.);
      isSkin = smoothstep(.36, .58, sat) * step(c.b, c.r) * smoothstep(.3, .7, flesh); isHair = (1. - smoothstep(.20, .42, sat)) * smoothstep(.4, .8, vPart.x); isCloth = 1. - smoothstep(.2, .6, flesh); isEye = 0.; glint = 0.; wet = 0.;
      // Cloth: calm the baked check so it reads as khaddar rather than a grid.
      vec3 soft_ = texture2D(map, vMapUv, 2.6).rgb; diffuseColor.rgb = mix(c, soft_ * 1.04, .42 * isCloth);
      // Skin: warmer where blood runs close to the surface, uneven everywhere else.
      vec3 h = vHead; float side = abs(h.x); vec3 a = (vec3(side, h.y, h.z) - vec3(.054, .076, .118)) / vec3(.026, .020, .034), n = (h - vec3(0., .088, .150)) / vec3(.018, .018, .022);
      float warm = exp(-dot(a, a)) * .75 + exp(-dot(n, n)) * .8 + smoothstep(.098, .112, side) * smoothstep(.03, .06, h.y) * .8, mottle = vn3(h * 64.) * .6 + vn3(h * 170.) * .4;
      vec3 flesh_ = c * mix(vec3(1.), vec3(1.16, .88, .82), min(warm, 1.) * .55) * (.86 + .22 * mottle); diffuseColor.rgb = mix(diffuseColor.rgb, flesh_, isSkin * vPart.x + isSkin * vPart.y * .5);
      diffuseColor.rgb = mix(diffuseColor.rgb, mix(${glsl('#8d8a86')}, ${glsl('#efe9dd')}, smoothstep(.06, .62, dot(c, vec3(.33)))), .55 * isHair);
      // Eyes: dark brown, a soft grey ring that comes with age, shaded under the lid.
      vec3 e = h - ${EYE}; if (length(e) < .0224 && e.z > .002 && vPart.z < .5 && vPart.x > .5 && !(sat > .45 && top > .10)) {
        isEye = 1.; isSkin = isHair = 0.; vec2 q = (e.xy + vec2(sign(h.x) * .0008, .0010)) / .0112; float r = length(q), an = atan(q.y, q.x), px = fwidth(r) + .02;
        vec3 white = ${glsl('#cdbba8')} * mix(vec3(1.), vec3(1., .80, .74), smoothstep(1., 1.7, abs(q.x)));
        vec3 iris = mix(${glsl('#6b4324')}, ${glsl('#2c170d')}, smoothstep(.42, .98, r)) * (.86 + .22 * sin(an * 31. + 3. * sin(an * 7.))) * (1. + .8 * (1. - smoothstep(-.75, .25, q.y)));
        iris = mix(iris, ${glsl('#7b7f86')}, smoothstep(.80, .98, r) * .34); iris *= smoothstep(.36 - px, .36 + px, r) * .985 + .015;
        diffuseColor.rgb = mix(iris, white, smoothstep(1. - px, 1. + px * 2., r)) * (1. - .74 * smoothstep(-.35, .92, q.y)) * (1. - .30 * (1. - smoothstep(-1.2, -.7, q.y)));
      }
      wet = isEye;
    }`);
    f = after(f, 'roughnessmap_fragment', 'roughnessFactor = mix(mix(max(roughnessFactor, .82), .94, isCloth), .50 + .16 * vn3(vHead * 90.), isSkin); roughnessFactor = mix(roughnessFactor, .14, isEye);');
    f = after(f, 'metalnessmap_fragment', 'metalnessFactor = 0.;');
    f = after(f, 'normal_fragment_maps', `normal = normalize(mix(normal, nonPerturbedNormal, clamp(.75 * isHair + isEye + .30 * isCloth, 0., 1.)));
      if (isSkin > .1) { vec3 q = vHead * 34.; vec2 m = (texture2D(uCrease, q.xy).rg + texture2D(uCrease, q.zy + .4).rg) - 1.; normal = normalize(normal + vec3(m * .16 * isSkin, 0.)); }`);
    f = after(f, 'emissivemap_fragment', `vec3 view_ = normalize(vViewPosition); float nap = 1. - saturate(abs(dot(normal, view_)));
      totalEmissiveRadiance += diffuseColor.rgb * uRim * nap * nap * (.16 * isCloth + .10 * isHair);
      float backLight = pow(saturate(dot(normalize(vWPos - cameraPosition), uSunDir)), 4.);
      totalEmissiveRadiance += uFogSun * uFogSun * backLight * (.18 + diffuseColor.rgb) *
          (.012 + nap * nap * (.38 * isCloth + .75 * isHair));
      if (wet > .5) { float k = dot(reflect(-view_, normal), normalize(vec3(-.34, .52, .78))); totalEmissiveRadiance += uRim * (smoothstep(.955, .975, k) * .85 + smoothstep(.90, 1., dot(reflect(-view_, normal), normalize(vec3(.42, -.30, .86)))) * .07); }`);
    // Light carried sideways through skin: the shadow edge goes warm, and ears glow against the sun.
    f = after(f, 'lights_fragment_end', `float nl_ = dot(normal, normalize((viewMatrix * vec4(uSunDir, 0.)).xyz));
      reflectedLight.directDiffuse += diffuseColor.rgb * isSkin * (vec3(1., .26, .11) * .34 * smoothstep(-.42, .04, nl_) * (1. - smoothstep(.06, .55, nl_)) + vec3(1., .30, .14) * .9 * smoothstep(.100, .114, abs(vHead.x)) * vPart.x * pow(saturate(dot(normalize(vWPos - cameraPosition), uSunDir)), 2.));`);
    s.fragmentShader = f;
  });
}
