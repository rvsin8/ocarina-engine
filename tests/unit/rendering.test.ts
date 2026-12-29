import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { Particles } from '@engine/rendering/fx';
import { leafDepth, look, patch } from '@engine/rendering/look';

describe('foliage shadows', () => {
  it('uses the same world-space wind for visible leaves and their shadows', () => {
    const leaf = patch(new THREE.MeshStandardMaterial(), { wind: 'leaf' });
    const depth = leafDepth(new THREE.Texture());
    const shader = () => ({ vertexShader: THREE.ShaderLib.depth.vertexShader, fragmentShader: THREE.ShaderLib.depth.fragmentShader, uniforms: {} });
    const visible = shader(), shadow = shader();
    leaf.onBeforeCompile(visible as Parameters<typeof leaf.onBeforeCompile>[0], null as never);
    depth.onBeforeCompile(shadow as Parameters<typeof depth.onBeforeCompile>[0], null as never);
    const wind = /float wk = uv\.y[^;]*; vec3 wq = [^;]*; wP\.xyz \+= [^;]*;/;
    expect(visible.vertexShader.match(wind)?.[0]).toBeTruthy();
    expect(shadow.vertexShader.match(wind)?.[0]).toBe(visible.vertexShader.match(wind)?.[0]);
    expect(shadow.uniforms).toMatchObject({ uTime: look.uTime, uWind: look.uWind });
  });

  it('keeps stationary ivy shadows free of wind deformation', () => {
    const depth = leafDepth(new THREE.Texture(), false);
    const shader = { vertexShader: THREE.ShaderLib.depth.vertexShader, fragmentShader: '', uniforms: {} };
    depth.onBeforeCompile(shader as Parameters<typeof depth.onBeforeCompile>[0], null as never);
    expect(shader.vertexShader).not.toContain('float wk = uv.y');
    expect(depth.customProgramCacheKey()).not.toBe(leafDepth(new THREE.Texture()).customProgramCacheKey());
  });
});

describe('ambient particles', () => {
  it('creates a mote and removes it after its lifetime', () => {
    const particles = new Particles(), geometry = particles.mesh.geometry as THREE.InstancedBufferGeometry;
    particles.emit('mote', { x: 1, y: 2, z: 3 });
    particles.update(0.1); expect(geometry.instanceCount).toBe(1);
    particles.update(4); expect(geometry.instanceCount).toBe(0);
    geometry.dispose(); (particles.mesh.material as THREE.Material).dispose();
  });
});

describe('Lohri fire', () => {
  it('sends up a burst of sparks and a puff that dissipate within the particle budget', () => {
    const particles = new Particles(), geometry = particles.mesh.geometry as THREE.InstancedBufferGeometry;
    particles.emit('updraft', { x: 0, y: 56, z: 0 });
    particles.update(.05);
    expect(geometry.instanceCount).toBe(5);
    particles.update(3.2);
    expect(geometry.instanceCount).toBe(0);
    geometry.dispose();
    (particles.mesh.material as THREE.Material).dispose();
  });
});
