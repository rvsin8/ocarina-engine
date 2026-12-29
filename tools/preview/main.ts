import { prints } from './prints';
import { children } from './children';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { Assets } from '@engine/rendering/assets';
import { Performance } from '@engine/rendering/performance';
import { Expression, findFace } from '@engine/rendering/face';
import { dressPapa } from '../../packages/papa-art/hero.js';
import { rippleRelief } from '../../packages/papa-art/water.js';
import { CLOTH, dastarGeometry, colouredWrap } from '../../packages/papa-art/dastar.js';
import { Rig } from '@engine/rendering/rig';
import { HUMAN } from '@engine/animation/library/humanoid';
import { DOG } from '@engine/animation/library/quadruped';
import { sampleClip } from '@engine/animation/clip';
import { newPose } from '@engine/animation/pose';
/** Contact-sheet renderer: window.sheet([{id, clip, f, yaw, zoom}], cols, w, h) → PNG data URL. */
const R = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); document.body.appendChild(R.domElement);
R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.15; R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap;
const L = new GLTFLoader(); L.setMeshoptDecoder(MeshoptDecoder); const cache = new Map<string, Promise<any>>();
const load = (u: string) => { if (!cache.has(u)) cache.set(u, L.loadAsync(u)); return cache.get(u)!; };
const library = new Assets();
let cloth: THREE.Texture | null = null;
type Shot = { id: string; silhouette?: boolean; mood?: number; expression?: number[]; gaze?: number[]; clip?: string; f?: number; yaw?: number; zoom?: 'body' | 'face' | 'bust' | 'study'; bg?: string; kind?: string; h?: number };
(window as any).sheet = async (shots: Shot[], cols: number, w: number, h: number) => {
  const rows = Math.ceil(shots.length / cols); R.setSize(w * cols, h * rows); R.setScissorTest(true);
  for (let i = 0; i < shots.length; i++) {
    const s = shots[i], g = await load(`/models/${s.id.includes('/') ? s.id : 'cast/' + s.id}.glb`), sc = new THREE.Scene(); sc.background = new THREE.Color(s.bg ?? '#8fa9b8');
    const extras = g.parser.json.extras ?? {};
    // Keep campaign portraits consistent with the playable face and costume.
    const look = new Expression(), gaze = new THREE.Vector3(...(s.gaze ?? [0,0,0]));
    look.now.fromArray(s.expression ?? [0, .04, .25, 0]);
    const root = extras.family ? library.instance({
      scene: g.scene, height: extras.height, extras, face: findFace(g.scene)
    }, .18, look.now, gaze).root : g.scene;
    if (extras.family) {
      if (s.id === 'papa-elder') dressPapa(root, { campaign:true, crease: cloth ??= rippleRelief(256) });
      else if (CLOTH[s.id]) {
        const turban = new THREE.Mesh(dastarGeometry(true), colouredWrap(cloth ??= rippleRelief(256), CLOTH[s.id]));
        turban.scale.setScalar((root.getObjectByName('lids')!.position.y / .1187) * 1.012);
        root.getObjectByName('head')?.add(turban);
      }
    }
    root.traverse((o: any) => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; o.frustumCulled = false; } }); sc.add(root); root.rotation.y = s.yaw ?? 0;
    const dog = s.kind === 'dog', prop = s.kind === 'prop'; let H = s.h ?? 1.76;
    if (!prop) {
      const rig = (root.userData.rig ??= new Rig(root, dog ? 'quadruped' : 'humanoid', extras.armBind ?? 42));
      const c = (dog ? DOG : HUMAN)[s.clip ?? (dog ? 'dogIdle' : 'idle')];
      const p = sampleClip(c, s.f ?? 0, newPose(c.skel));
      rig.apply(p, p, 0);
      H = s.h ?? extras.height ?? 1.76;
      // Expressions use the same resting lids, head, gaze and shoulders as play.
      if (extras.family && s.mood !== undefined) {
        const performance = new Performance('cast/' + s.id);
        performance.play(rig, root, {
          actor:1, partner:2, yaw:s.yaw??0, pitch:0, seated:false, speaking:true,
          greeting:false, hands:false, cap:false, phone:false, mood:s.mood,
          age:.94, elapsed:.94, words:'',
        }, look, gaze, 19, .05, c.name, 0, s.mood, 0, 0);
      }
    }
    sc.add(new THREE.HemisphereLight('#f2f4ff', '#b79f88', soft ? 3.1 : 1.5)); const d = new THREE.DirectionalLight('#fff0d8', soft ? 2.6 : 3.2); d.position.set(1.6, 3.2, 2.6); d.castShadow = true; d.shadow.mapSize.set(1024, 1024); Object.assign(d.shadow.camera, { left: -1.4, right: 1.4, top: 2.2, bottom: -.4 }); d.shadow.normalBias = .01; sc.add(d); const rl = new THREE.DirectionalLight('#bcd4ff', 1.6); rl.position.set(-2, 2, -2.5); sc.add(rl);
    const fl = new THREE.Mesh(new THREE.CircleGeometry(1.4, 40), new THREE.MeshStandardMaterial({ color: '#b9b3a6' })); fl.rotation.x = -Math.PI / 2; fl.receiveShadow = true;
    if (s.silhouette) {
      sc.overrideMaterial = new THREE.MeshBasicMaterial({ color:'#151527', toneMapped:false, side:THREE.DoubleSide });
      d.castShadow = false;
    } else sc.add(fl);
    const cam = new THREE.PerspectiveCamera(28, w / h, .05, 60), z = s.zoom ?? 'body';
    const dist = z==='body' ? H*2.5 : z==='bust' ? H*1.15 :
      (z==='study' ? 1.42 : extras.family ? 1.06 : .86) * (H/1.76)**.4;
    let cy = z==='body' ? H*.53 : z==='face' ? H*(extras.family ? .935 : .92) : H*.74;
    if (z==='study') {
      // A patka knot or the final wrap can rise above the recorded body
      // height. Reserve room for the actual crown in all four profiles.
      root.updateMatrixWorld(true);
      const crown = new THREE.Box3().setFromObject(root,true).max.y;
      const half = Math.tan(THREE.MathUtils.degToRad(cam.fov*.5));
      cy = Math.max(H*.94, crown - half*(dist-.2) + .045);
    }
    cam.position.set(dist * .12, cy + dist * .06, dist); cam.lookAt(0, cy, 0); const x = (i % cols) * w, y = (rows - 1 - Math.floor(i / cols)) * h; R.setViewport(x, y, w, h); R.setScissor(x, y, w, h); R.render(sc, cam);
  }
  return true;
};
/** Square face crops for menus and dialogue. */
let soft = false;
(window as any).portrait = async (id: string, size: number) => { soft = true; const tint = ['#5b6fb0', '#b5694f', '#4f8f86', '#8a5f9c', '#a98338'][[...id].reduce((a, c) => a + c.charCodeAt(0), 0) % 5]; await (window as any).sheet([{ id, clip: 'idle', f: 0, yaw: 0.36, gaze: [-.16,0,.06], zoom: 'face', bg: /^papa-|^kid-|^sis-|^(son|bapu|bebe)$/.test(id) ? '#485265' : tint, h: undefined }], 1, size * 2, size * 2); const c = document.createElement('canvas'); c.width = c.height = size; const x = c.getContext('2d')!; x.imageSmoothingQuality = 'high'; x.drawImage(R.domElement, 0, 0, size, size); return c.toDataURL('image/webp', 0.86); };
(window as any).roofPrints = () => prints(library);
(window as any).childrenPrint = () => children(R,library);
(window as any).ready = true;
