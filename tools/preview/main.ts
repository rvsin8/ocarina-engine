import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { Rig } from '@engine/rendering/rig';
import { HUMAN } from '@engine/animation/library/humanoid';
import { DOG } from '@engine/animation/library/quadruped';
import { sampleClip } from '@engine/animation/clip';
import { newPose } from '@engine/animation/pose';
import { CLOTH, dastarGeometry } from '../../packages/papa-art/dastar.js';
/** Contact-sheet renderer: window.sheet([{id, clip, f, yaw, zoom}], cols, w, h) → PNG data URL. */
const R = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); document.body.appendChild(R.domElement);
R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.15; R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap;
const L = new GLTFLoader(); L.setMeshoptDecoder(MeshoptDecoder); const cache = new Map<string, Promise<any>>();
const load = (u: string) => { if (!cache.has(u)) cache.set(u, L.loadAsync(u)); return cache.get(u)!; };
type Shot = { id: string; clip?: string; f?: number; yaw?: number; zoom?: 'body' | 'face' | 'bust'; bg?: string; kind?: string; h?: number };
(window as any).sheet = async (shots: Shot[], cols: number, w: number, h: number) => {
  const rows = Math.ceil(shots.length / cols); R.setSize(w * cols, h * rows); R.setScissorTest(true);
  for (let i = 0; i < shots.length; i++) {
    const s = shots[i], g = await load(`/models/${s.id.includes('/') ? s.id : 'cast/' + s.id}.glb`), sc = new THREE.Scene(); sc.background = new THREE.Color(s.bg ?? '#8fa9b8');
    const root = g.scene; root.traverse((o: any) => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; o.frustumCulled = false; } }); sc.add(root); root.rotation.y = s.yaw ?? 0;
    // The game winds a dastar over the sculpted one, so the portrait does too.
    const head = root.getObjectByName('head'), lids = root.getObjectByName('lids'); if (CLOTH[s.id] && head && lids && !head.getObjectByName('Dastar')) { const q = new THREE.Mesh(dastarGeometry(true), new THREE.MeshStandardMaterial({ color: CLOTH[s.id], roughness: 0.95, side: THREE.DoubleSide })); q.name = 'Dastar'; q.scale.setScalar((lids.position.y / 0.1187) * 1.012); q.castShadow = q.receiveShadow = true; head.add(q); }
    const dog = s.kind === 'dog', prop = s.kind === 'prop'; let H = s.h ?? 1.76;
    if (!prop) { const rig = (root.userData.rig ??= new Rig(root, dog ? 'quadruped' : 'humanoid')); const c = (dog ? DOG : HUMAN)[s.clip ?? (dog ? 'dogIdle' : 'idle')]; const p = sampleClip(c, s.f ?? 0, newPose(c.skel)); rig.apply(p, p, 0); H = s.h ?? g.parser.json.extras?.height ?? 1.76; }
    sc.add(new THREE.HemisphereLight('#f2f4ff', '#b79f88', soft ? 3.1 : 1.5)); const d = new THREE.DirectionalLight('#fff0d8', soft ? 2.6 : 3.2); d.position.set(1.6, 3.2, 2.6); d.castShadow = true; d.shadow.mapSize.set(1024, 1024); Object.assign(d.shadow.camera, { left: -1.4, right: 1.4, top: 2.2, bottom: -.4 }); d.shadow.normalBias = .01; sc.add(d); const rl = new THREE.DirectionalLight('#bcd4ff', 1.6); rl.position.set(-2, 2, -2.5); sc.add(rl);
    const fl = new THREE.Mesh(new THREE.CircleGeometry(1.4, 40), new THREE.MeshStandardMaterial({ color: '#b9b3a6' })); fl.rotation.x = -Math.PI / 2; fl.receiveShadow = true; sc.add(fl);
    const cam = new THREE.PerspectiveCamera(28, w / h, .05, 60), z = s.zoom ?? 'body', cy = z === 'body' ? H * .53 : z === 'face' ? H * .92 : H * .74, dist = z === 'body' ? H * 2.5 : z === 'face' ? .86 * (H / 1.76) ** .4 : H * 1.15;
    cam.position.set(dist * .12, cy + dist * .06, dist); cam.lookAt(0, cy, 0); const x = (i % cols) * w, y = (rows - 1 - Math.floor(i / cols)) * h; R.setViewport(x, y, w, h); R.setScissor(x, y, w, h); R.render(sc, cam);
  }
  return true;
};
/** Square face crops for menus and dialogue. */
let soft = false;
(window as any).portrait = async (id: string, size: number) => { soft = true; const tint = ['#5b6fb0', '#b5694f', '#4f8f86', '#8a5f9c', '#a98338'][[...id].reduce((a, c) => a + c.charCodeAt(0), 0) % 5]; await (window as any).sheet([{ id, clip: 'idle', f: 0, yaw: 0.28, zoom: 'face', bg: tint, h: undefined }], 1, size * 2, size * 2); const c = document.createElement('canvas'); c.width = c.height = size; const x = c.getContext('2d')!; x.imageSmoothingQuality = 'high'; x.drawImage(R.domElement, 0, 0, size, size); return c.toDataURL('image/webp', 0.86); };
(window as any).ready = true;
