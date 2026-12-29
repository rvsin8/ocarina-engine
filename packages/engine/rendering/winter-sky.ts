import { GRADE } from './look';

/**
 * The sky over the plain and the city. Two banks of clouds move at different
 * speeds, projected on horizontal planes so the wind stays put when we turn.
 * Colours in an authored palette are display values on both render paths.
 */
export const WINTER_SKY = /* glsl */ `
varying vec3 vD;
uniform float uTime, stars, uCloud, uLow, uNight;
uniform vec3 uSun, zen, mid, hor, glow, cl, cs, fogc, uFogSun;
${GRADE}
float hashSky(vec2 p) {
  vec3 h = fract(p.xyx * vec3(.1031, .1030, .0973));
  h += dot(h, h.yzx + 33.33);
  return fract((h.x + h.y) * h.z);
}
float skyNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  return mix(mix(hashSky(i), hashSky(i+vec2(1,0)), f.x),
             mix(hashSky(i+vec2(0,1)), hashSky(i+1.), f.x), f.y);
}
// Successively shorter strokes. A shared offset in sun space lights their lower edges.
float bank(vec2 p) {
  mat2 turn = mat2(1.82, .87, -.87, 1.82);
  float a = .51, sum = 0.;
  for (int i = 0; i < 5; i++) {
    sum += a * skyNoise(p);
    p = turn * p + vec2(8.3, 1.2);
    a *= .51;
  }
  return sum;
}
void main() {
  vec3 ray = normalize(vD);
  float y = max(ray.y, 0.);
  float alignment = clamp(dot(ray, uSun), 0., 1.);
  float angle = length(ray - uSun);
  float nearSun = pow(alignment, 6.);
  float dusk = stars * (1. - uNight);
  vec3 light = mix(glow, vec3(.73,.81,1.), uNight);
  vec3 sky = mix(hor, mid, smoothstep(.025, .34, y));
  sky = mix(sky, zen, smoothstep(.18, .86, y));
  float soft = exp(-angle * 3.1), flare = exp(-angle * 12.);
  sky += light * (soft * .24 + flare * .42) * (1. - .72 * uNight);
  sky = mix(sky, vec3(1., .56, .24), dusk * (.41 * nearSun + .24 * soft));
  float covered = 0.;
  if (ray.y > .012) {
    vec2 p = ray.xz / (y + .17);
    vec2 wind = vec2(.0035, -.0012) * uTime;
    float curl = skyNoise(.76 * p + wind) - .5;
    vec2 brush = p * 1.38 + vec2(curl * 1.1, curl * .44) + wind;
    float w = bank(brush);
    float edge = bank(brush - uSun.xz * .13);
    float high = skyNoise(p * vec2(4., 1.9) + wind * 2.2 + w * 3.);
    float veil = smoothstep(.025, .145, y) * uCloud;
    float ink = smoothstep(.35, .78, w + .09 * (high - .5));
    float rim = smoothstep(-.06, .13, w - edge);
    vec3 cloud = mix(cs, cl, clamp(.24 + .72 * rim + .15 * high - .28 * ink, 0., 1.));
    cloud += light * nearSun * (.19 + .45 * rim) * (1. - .82 * uNight);
    cloud += dusk * vec3(.38, .12, .024) * (1. - smoothstep(.07, .45, y));
    // Broken stratus over a veil of much finer, high cirrus.
    sky = mix(sky, cl, .33 * veil * smoothstep(.27, .92, high + curl * .25));
    covered = clamp(ink * veil * 1.33, 0., .96);
    sky = mix(sky, cloud, covered);
    if (stars > .5) {
      vec2 g = ray.xz / (y + .35) * 112.;
      float id = hashSky(floor(g));
      float star = 1. - smoothstep(.035, .32, length(fract(g) - .5));
      sky += vec3(.74,.80,1.) * star * smoothstep(.983, 1., id) * (.76 + .24 * sin(uTime * 1.4 + id * 640.))
             * smoothstep(.14, .61, y) * (1. - covered) * (.38 + .52 * uNight);
    }
  }
  float radius = mix(.017 + dusk * .011, .014, uNight);
  float disc = (1. - smoothstep(radius - .00085, radius + .00085, angle)) * (1. - uLow);
  float shine = (1. - .68 * covered) * (1. - .56 * uNight);
  sky += light * shine * (.29 * soft + .29 * flare + .5 * exp(-angle * 35.));
  sky += (light + vec3(.2,.25,.3)) * disc * shine * 1.5 * (1. - dusk);
  sky = mix(sky, vec3(1.15, .50, .11), dusk * .42 * exp(-max(angle - radius, 0.) * 22.));
  sky = mix(sky, vec3(1.66, .86, .46), dusk * disc * (.98 - .52 * covered));
  sky = mix(mix(fogc, uFogSun, .8 * pow(alignment, 5.)), sky, smoothstep(-.008, .106, ray.y));
  // Subtle, fixed dither keeps the long winter gradients from banding on a phone.
  sky += (hashSky(gl_FragCoord.xy) - .5) * .009;
  gl_FragColor = vec4(uHdr > .5 ? dIn(sky) + max(sky - 1., 0.) * 1.3 : sky, 1.);
}`;
