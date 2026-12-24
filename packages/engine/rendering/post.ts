import * as THREE from 'three';
import { BloomEffect, BrightnessContrastEffect, EffectComposer, EffectPass, HueSaturationEffect, RenderPass, SMAAEffect, SMAAPreset, ToneMappingEffect, ToneMappingMode, VignetteEffect } from 'postprocessing';
// @ts-expect-error n8ao ships without types
import { N8AOPostPass } from 'n8ao';
import type { Quality } from './quality';
/** HDR scene → ambient occlusion → restrained bloom → grade → antialias. */
export class Post {
  readonly composer: EffectComposer; private ao: { configuration: Record<string, unknown>; setSize(w: number, h: number): void } | null = null;
  constructor(gl: THREE.WebGLRenderer, private scene: THREE.Scene, private cam: THREE.Camera, q: Quality, indoor: boolean) {
    this.composer = new EffectComposer(gl, { frameBufferType: THREE.HalfFloatType, multisampling: 0 }); this.composer.addPass(new RenderPass(scene, cam)); const s = gl.getDrawingBufferSize(new THREE.Vector2());
    if (q.ao) { const ao = new N8AOPostPass(scene, cam, s.x, s.y); Object.assign(ao.configuration, { aoRadius: indoor ? 34 : 26, distanceFalloff: 0.6, intensity: indoor ? 2.6 : 2.1, color: new THREE.Color('#1a1420'), halfRes: q.ao < 2, gammaCorrection: false }); ao.setQualityMode(q.ao > 1 ? 'Medium' : 'Low'); this.ao = ao; this.composer.addPass(ao); }
    const bloom = new BloomEffect({ intensity: indoor ? 0.75 : 0.42, luminanceThreshold: indoor ? 0.95 : 1.15, luminanceSmoothing: 0.3, mipmapBlur: true, radius: 0.68 }); this.composer.addPass(new EffectPass(cam, bloom, new ToneMappingEffect({ mode: ToneMappingMode.ACES_FILMIC }), new HueSaturationEffect({ saturation: 0.10 }), new BrightnessContrastEffect({ contrast: 0.05 }), new VignetteEffect({ offset: 0.32, darkness: 0.42 }))); this.composer.addPass(new EffectPass(cam, new SMAAEffect({ preset: q.ao > 1 ? SMAAPreset.HIGH : SMAAPreset.MEDIUM })));
  }
  setSize(w: number, h: number) { this.composer.setSize(w, h); }
  render(dt: number) { this.composer.render(dt); void this.scene; void this.cam; }
  dispose() { this.composer.dispose(); void this.ao; }
}
