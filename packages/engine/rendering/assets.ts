import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import { FACE_PARS, FACE_VERTEX, findFace, type Face } from './face';
import { portrait } from './family';
import { patch } from './look'; import { readCoarse } from './coarse';

export interface Model { face?: Omit<Face, 'uFace'> | null; scene: THREE.Object3D; height: number; extras: Record<string, unknown> }
/** Loads and caches models and textures. Everything resolves against one base path so the build can live anywhere. */
export class Assets {
  private gltf = new GLTFLoader(); private tex = new THREE.TextureLoader(); private models = new Map<string, Promise<Model>>(); private done = new Map<string, Model>(); private textures = new Map<string, THREE.Texture>();
  pending = 0; loaded = 0; failed: string[] = [];
  constructor(readonly base = '', private aniso = 8, private resolve: (path: string) => string = (p) => `${base}/${p}`) { this.gltf.setMeshoptDecoder(MeshoptDecoder); }
  texture(name: string, o: { srgb?: boolean; repeat?: boolean } = {}): THREE.Texture {
    const k = name + (o.srgb === false ? ':l' : ''); let t = this.textures.get(k); if (t) return t; this.pending++;
    t = this.tex.load(this.resolve(`tex/${name}.webp`), () => { this.loaded++; }, undefined, () => { this.loaded++; this.failed.push(name); }); t.colorSpace = o.srgb === false ? THREE.NoColorSpace : THREE.SRGBColorSpace; if (o.repeat !== false) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = this.aniso; this.textures.set(k, t); return t;
  }
  model(id: string): Promise<Model> {
    let p = this.models.get(id); if (p) return p; this.pending++;
    p = Promise.all([this.gltf.loadAsync(this.resolve(`models/${id}.glb`)), this.far(id)]).then(([g, far]) => {
      const shapes: THREE.BufferGeometry[] = []; g.scene.traverse((o) => { if ((o as THREE.Mesh).isMesh) shapes.push((o as THREE.Mesh).geometry); }); if (far && shapes.length === 1 && shapes[0]!.index) { const s = shapes[0]!; s.userData.coarse = readCoarse(far, s.index!, s.attributes.position!.count, MeshoptDecoder); }
      const people = id.startsWith('cast/');
      const e = (g.parser.json.extras ?? g.parser.json.asset?.extras ?? {}) as Record<string, unknown>;
      g.scene.traverse((o) => {
        const m = o as THREE.Mesh;
        if (!m.isMesh) return;
        const s = m.material as THREE.MeshStandardMaterial;
        // Narrow strips on the family's atlas can collapse to a single UV
        // in profile. Keep trilinear mipmaps here. Anisotropic sampling of
        // the collapsed gradient returns NaN on some drivers (fair portrait).
        const aniso = e.family === true ? 1 : this.aniso;
        for (const t of [s.map, s.normalMap, s.roughnessMap, s.metalnessMap]) if (t) t.anisotropy = aniso;
        s.envMapIntensity = people ? 0.55 : 0.9;
        m.castShadow = m.receiveShadow = true;
      });
      const out = { scene: g.scene, height: (e.height as number) ?? 1.7, extras: e, face: people ? findFace(g.scene) : null }; this.loaded++; this.done.set(id, out); return out;
    }).catch((cause: unknown) => {
      this.loaded++; this.failed.push(id); throw new Error(`Model ${id}: ${cause instanceof Error ? cause.message : String(cause)}`, { cause });
    }); this.models.set(id, p); return p;
  }
  /** Coarser versions for use at a distance, worked out ahead of time. Without them the game works them out itself, so a missing file is no failure. */
  private async far(id: string): Promise<Uint8Array | null> {
    if (!/^(cast|creature)\//.test(id)) return null; try { const r = await fetch(this.resolve(`models/far/${id}.bin`)); return r.ok ? new Uint8Array(await r.arrayBuffer()) : null; } catch { return null; }
  }
  ready(id: string) { return this.done.get(id) ?? null; }
  /** Independent copy with its own skeleton and its own effect uniforms. */
  instance(m: Model, rim = 0.2, face?: THREE.Vector4, gaze = new THREE.Vector3()): { root: THREE.Object3D; mats: THREE.MeshStandardMaterial[] } {
    const root = SkeletonUtils.clone(m.scene), mats: THREE.MeshStandardMaterial[] = []; root.traverse((o) => { const x = o as THREE.Mesh; if (!x.isMesh) return; const s = x.material as THREE.MeshStandardMaterial;
      const family = m.extras.family === true && !!x.geometry.attributes.uv1;
      const features = face && m.face && (o as THREE.SkinnedMesh).isSkinnedMesh
        ? family ? portrait(m.face, face, gaze) : { vpars: FACE_PARS, vertex: FACE_VERTEX, extra: { ...m.face, uFace: { value: face } } }
        : {};
      const c = patch(s.clone(), { fx: true, rim, wrap: 0.3, key: 'actor', ...features });
      if (family) {
        c.userData.family = true;
        c.normalScale.setScalar(.52);
        c.metalness *= .12;
        c.roughness = .98;
      }
      x.material = c; mats.push(c); });
    return { root, mats };
  }
}
