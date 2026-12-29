import * as THREE from 'three';
import { BloomEffect, BrightnessContrastEffect, Effect, EffectComposer, EffectPass, HueSaturationEffect, RenderPass, SMAAEffect, SMAAPreset, ToneMappingEffect, ToneMappingMode, VignetteEffect } from 'postprocessing';
// @ts-expect-error n8ao ships without types
import { N8AOPostPass } from 'n8ao';
import type { Quality } from './quality';
/** Strong reds leave the display range when saturation is raised; the next step then took a root of a negative and drew black. */
class InRange extends Effect { constructor() { super('InRange', 'void mainImage(const in vec4 c, const in vec2 uv, out vec4 o){ o = vec4(clamp(c.rgb, 0., 1.), c.a); }'); } }
/** HDR scene → ambient occlusion → restrained bloom → grade → antialias. */
export class Post {
  readonly composer: EffectComposer; private ao: { configuration: Record<string, unknown>; setSize(w: number, h: number): void } | null = null;
  constructor(gl: THREE.WebGLRenderer, private scene: THREE.Scene, private cam: THREE.Camera, q: Quality, indoor: boolean) {
    this.composer = new EffectComposer(gl, { frameBufferType: THREE.HalfFloatType, multisampling: 0 }); this.composer.addPass(new RenderPass(scene, cam)); const s = gl.getDrawingBufferSize(new THREE.Vector2());
    if (q.ao) { const ao = new N8AOPostPass(scene, cam, s.x, s.y); Object.assign(ao.configuration, { aoRadius: indoor ? 34 : 26, distanceFalloff: 0.6, intensity: indoor ? 2.6 : 2.1, color: new THREE.Color('#1a1420'), halfRes: q.ao < 2, gammaCorrection: false }); ao.setQualityMode(q.ao > 1 ? 'Medium' : 'Low'); this.ao = ao; this.composer.addPass(ao); }
    const bloom = new BloomEffect({ intensity: indoor ? 0.75 : 0.42, luminanceThreshold: indoor ? 0.95 : 1.15, luminanceSmoothing: 0.3, mipmapBlur: true, radius: 0.68 });
    // A non-finite sample in the half-float scene buffer can black out the
    // entire shot once it spreads through the blur pyramid. Discard its
    // contribution before the first downsample, keeping real highlights HDR.
    const light = bloom.luminanceMaterial;
    light.fragmentShader = `#define main extractHighlights
${light.fragmentShader}
#undef main
void main() {
  extractHighlights();
  if (any(isnan(gl_FragColor)) || any(isinf(gl_FragColor))) gl_FragColor = vec4(0.);
}`;
    this.composer.addPass(new EffectPass(cam, bloom, new ToneMappingEffect({ mode: ToneMappingMode.ACES_FILMIC }), new InRange(), new HueSaturationEffect({ saturation: 0.10 }), new InRange(), new BrightnessContrastEffect({ contrast: 0.05 }), new InRange(), new VignetteEffect({ offset: 0.32, darkness: 0.42 }))); this.composer.addPass(new EffectPass(cam, new SMAAEffect({ preset: q.ao > 1 ? SMAAPreset.HIGH : SMAAPreset.MEDIUM })));
  }
  setSize(w: number, h: number) { this.composer.setSize(w, h); }
  render(dt: number) { this.composer.render(dt); void this.scene; void this.cam; }
  dispose() { this.composer.dispose(); void this.ao; }
}
