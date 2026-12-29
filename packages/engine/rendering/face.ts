import * as THREE from 'three';

/**
 * Expression without new assets. The sculptor put every face in the same proportions, so brows, mouth and jaw can be
 * found from the head joint and the eyelid joint alone and moved in the vertex shader, before skinning.
 */
export interface Face { uFaceM: { value: THREE.Matrix4 }; uFaceI: { value: THREE.Matrix3 }; uFaceP: { value: THREE.Vector4 }; uFace: { value: THREE.Vector4 } }
const LID = 0.0935; // eyelid height above the head joint in the sculptor's head units
export const FACE_VERTEX = `{ vec3 fq = ((uFaceM * vec4(position, 1.)).xyz - uFaceP.xyz) / uFaceP.w; float ax = abs(fq.x), sx = sign(fq.x);
 if (fq.z > .045 && fq.y > -.045 && fq.y < .15 && ax < .078) { vec3 o = vec3(0.);
  float bw = smoothstep(.0985, .1065, fq.y) * (1. - smoothstep(.126, .142, fq.y)) * (1. - smoothstep(.058, .072, ax)), inner = 1. - smoothstep(.008, .046, ax);
  o.y += bw * (uFace.x * .0056 + uFace.y * mix(-.0034, .0062, inner)); o.x -= bw * sx * max(-uFace.y, 0.) * .0036 * inner;
  float mw = smoothstep(.018, .031, fq.y) * (1. - smoothstep(.048, .062, fq.y)) * (1. - smoothstep(.030, .046, ax)), c = min(ax / .024, 1.3); o.y += mw * uFace.z * (c * c * .0054 - .0012); o.x += mw * sx * uFace.z * c * .0021;
  float below = (1. - smoothstep(.0345, .0392, fq.y)) * smoothstep(-.036, .002, fq.y) * (1. - smoothstep(.026, .056, ax)); o.y -= below * uFace.w * .0088; float above = smoothstep(.0385, .0415, fq.y) * (1. - smoothstep(.046, .056, fq.y)) * (1. - smoothstep(.018, .034, ax)); o.y += above * uFace.w * .0016;
  transformed += uFaceI * (o * uFaceP.w); } }`;
export const FACE_PARS = 'uniform mat4 uFaceM; uniform mat3 uFaceI; uniform vec4 uFaceP; uniform vec4 uFace;';
/** Reads the rest pose of a loaded model; null for anything without a face. */
export function findFace(scene: THREE.Object3D): Omit<Face, 'uFace'> | null {
  scene.updateMatrixWorld(true); const head = scene.getObjectByName('head'), lids = scene.getObjectByName('lids'); let mesh: THREE.SkinnedMesh | null = null; scene.traverse((o) => { if ((o as THREE.SkinnedMesh).isSkinnedMesh) mesh ??= o as THREE.SkinnedMesh; }); if (!head || !lids || !mesh) return null;
  const sk = (mesh as THREE.SkinnedMesh).skeleton, i = sk.bones.indexOf(head as THREE.Bone); if (i < 0) return null; const root = scene.matrixWorld.clone().invert(), M = root.clone().multiply(head.matrixWorld).multiply(sk.boneInverses[i]), p = new THREE.Vector3().setFromMatrixPosition(root.clone().multiply(head.matrixWorld)), l = new THREE.Vector3().setFromMatrixPosition(root.multiply(lids.matrixWorld)), s = (l.y - p.y) / LID; if (!(s > 0.3)) return null;
  return { uFaceM: { value: M }, uFaceI: { value: new THREE.Matrix3().setFromMatrix4(M).invert() }, uFaceP: { value: new THREE.Vector4(p.x, p.y, p.z, s) } };
}
/** Brow height, brow slant, mouth corners, and how far the lids rest shut. Order follows MOODS: calm, glad, sad, stern, shy, tired, awe. */
const LOOKS: [number, number, number, number][] = [[0, 0, 0.12, 0], [0.34, 0.08, 1, 0.16], [0.12, 1, -0.62, 0.16], [-0.4, -1, -0.34, 0.14], [0.3, 0.42, 0.36, 0.22], [-0.42, 0.3, -0.22, 0.42], [1, 0.3, 0.14, 0]];
export class Expression {
  readonly now = new THREE.Vector4(0, 0, 0.12, 0); lids = 0;
  update(mood: number, talk: number, t: number, dt: number, smile = 0, brow = 0) { const l = LOOKS[Math.round(mood)] ?? LOOKS[0], k = 1 - Math.exp(-dt * 7), n = this.now; n.x += (l[0] - n.x) * k; n.y += (l[1] + brow - n.y) * k; n.z += (l[2] + smile - n.z) * k; this.lids += (l[3] - this.lids) * k; const open = talk ? talk * Math.abs(Math.sin(t * 10.7) * Math.sin(t * 6.3 + 1)) * 1.15 : 0; n.w += (open - n.w) * (1 - Math.exp(-dt * 26)); }
}
