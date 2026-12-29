import type * as THREE from 'three';
import { FACE_PARS, FACE_VERTEX, type Face } from './face';
import type { PatchOpt } from './look';

/**
 * UV1 is authored by tools/sculpt/family.py in the same primitive as the clothes.
 * x measures the width of an expression, y identifies the strip (eyes, lips,
 * brows). Off the face the coordinate is constant per material. No extra draws.
 */
const vertex = `
  vInk = uv1;
  if (vInk.y > .01) {
    vec3 p = ((uFaceM * vec4(position, 1.)).xyz - uFaceP.xyz) / uFaceP.w;
    vec3 d = vec3(0.);
    if (vInk.y < .35) {
      float x = (fract(vInk.x * 2.) - .5) / .46;
      float arc = pow(max(.001, 1.-x*x),.72);
      // The upper lid travels further. Contract the convex surface under
      // it so the blinking eye still meets the cheek when seen in profile.
      d.y = (.0935 + x*.0013 - .0022*arc - p.y) * uGaze.z * .97;
      d.z = -.0020 * arc * uGaze.z;
    } else if (vInk.y < .66) {
      float x = (vInk.x - .75)/.23, v = (vInk.y-.50)/.145;
      d.y -= (.0042-.0043*v)*max(0.,1.-x*x)*uFace.w;
      d.z += .0018*uFace.w;
    } else {
      d.z = abs(uFace.y)*.00055;
    }
    transformed += uFaceI * (d * uFaceP.w);
  }`;

const albedo = `
#include <map_fragment>
float region = floor(16.*vInk.x+.5);
float surface = 1.-step(.01,vInk.y);
float skin = surface * (1.-step(2.5,region))*step(.5,region);
float weave = surface * step(3.5,region) * (1.-step(5.5,region));
vec3 glint = vec3(0.);
if (vInk.y > .01 && vInk.y < .35) {
  float side = sign(vInk.x-.5);
  float u = (fract(vInk.x*2.)-.5)/.46, v = (vInk.y-.19)/.145;
  float rim = pow(max(.001,1.-u*u),.72);
  vec2 iris = vec2(side*u+.035*side, v*.40*rim+.065*u);
  iris.y = mix(iris.y,-.12*rim,uGaze.z);
  iris -= uGaze.xy;
  float r = length(iris), aa = clamp(fwidth(r),.015,.20);
  vec3 brown = mix(vec3(.17,.063,.018), vec3(.025,.009,.005),smoothstep(-.42,.23,iris.y));
  brown *= .90+.10*cos(26.*atan(iris.y,iris.x+.00001)+28.*r);
  brown = mix(vec3(.009,.004,.006),brown, smoothstep(.27-aa,.27+aa,r)*(1.-smoothstep(.42,.56,r)));
  vec3 ivory = mix(vec3(.78,.65,.48),vec3(.48,.23,.17),smoothstep(.56,1.,abs(u)));
  vec3 c = mix(brown,ivory,smoothstep(.54-aa,.54+aa,r));
  c *= 1.-.6*smoothstep(.06,.96,v);
  float lash = max(smoothstep(.51,.84,v), max(.67*smoothstep(.71,1.,-v), smoothstep(.48,.91,uGaze.z)));
  diffuseColor.rgb = mix(c,vec3(.021,.006,.004),lash);
  float top = 1.-smoothstep(.06,.142+aa*.3,length(iris-vec2(-.16,.115)));
  float bounce = 1.-smoothstep(.025,.063+aa*.2,length(iris-vec2(.14,-.19)));
  glint = (vec3(1.6,1.33,1.0)*top+vec3(.49,.61,.75)*bounce)*(1.-lash)*(1.-uGaze.z);
} else if (vInk.y>.35 && vInk.y<.66) {
  float x = abs((vInk.x-.75)/.23), v = (vInk.y-.50)/.145;
  vec3 inner = mix(vec3(.026,.004,.006),vec3(.21,.046,.04),smoothstep(.24,.96,-v)*.65);
  float teeth = smoothstep(.56,.96,uFace.w)*smoothstep(.04,.22,v)*(1.-smoothstep(.20,.75,x));
  diffuseColor.rgb = mix(inner,vec3(.62,.45,.32),teeth);
} else if (vInk.y>.66) {
  float hairs = .86+.14*sin(430.*vInk.x - 26.*vInk.y);
  diffuseColor.rgb *= hairs;
} else if (weave>.5) {
  vec2 thread = vMapUv * 1250.;
  float closeWeave = 1.-smoothstep(.8,3.,length(fwidth(thread)));
  diffuseColor.rgb *= 1.+.050*closeWeave*sin(thread.x*2.)*sin(thread.y*2.);
}
`;
const fill = `
vec3 V = normalize(vViewPosition);
vec3 sky = vec3(.14,.19,.27);
vec3 bounce = vec3(.37,.225,.13);
float up = dot(normal, mat3(viewMatrix)*vec3(0.,1.,0.));
float NW = max(0.,dot(normal,normalize(vec3(-.53,.42,.73))));
float nap = pow(1.-saturate(dot(normal,V)),2.4);
float human = mix(.68,.91,max(skin,1.-surface));
totalEmissiveRadiance += diffuseColor.rgb * human * (sky*(.75+.25*up) + bounce*(.36+NW*.74));
totalEmissiveRadiance += glint + (.09*weave+.045*skin)*nap*(.45+NW)*vec3(1.,.73,.48);
`;

export function portrait(face: Omit<Face, 'uFace'>, expression: THREE.Vector4, gaze: THREE.Vector3): PatchOpt {
  return {
    key: 'karwal-family', vpars: FACE_PARS + '\n#ifndef USE_UV1\nattribute vec2 uv1;\n#endif\nuniform vec3 uGaze; varying vec2 vInk;',
    pars: 'varying vec2 vInk; uniform vec3 uGaze; uniform vec4 uFace;',
    vertex: FACE_VERTEX + vertex, albedo, emissive: fill,
    extra: { ...face, uFace: { value: expression }, uGaze: { value: gaze } },
  };
}
