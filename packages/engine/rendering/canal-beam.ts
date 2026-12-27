import * as THREE from 'three';

// The cone is a legibility aid in fog. Its pool also lights real surfaces,
// including the sister's animated head when aligned with the window.
export function canalBeam(value: (key: string, alpha: number) => number) {
  const root = new THREE.Group();
  const pool = new THREE.PointLight('#ffb549', 640, 135, 1.35);
  const wick = new THREE.PointLight('#ffae48', 355, 148, 1.35);
  const geo = new THREE.CylinderGeometry(31, 2, 1, 24, 1, true).translate(0, 0.5, 0);
  const mat = new THREE.MeshBasicMaterial({
    color: '#ffbf50',
    transparent: true,
    opacity: 0.13,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const cone = new THREE.Mesh(geo, mat);
  root.add(cone, pool, wick);
  const up = new THREE.Vector3(0, 1, 0),
    dir = new THREE.Vector3();
  return {
    root,
    update(_: unknown, c: { alpha: number }) {
      dir.set(value('x', c.alpha), value('y', c.alpha), value('z', c.alpha));
      cone.scale.y = dir.length();
      pool.position.copy(dir).multiplyScalar(0.89);
      cone.quaternion.setFromUnitVectors(up, dir.normalize());
    },
    dispose() {
      geo.dispose();
      mat.dispose();
    },
  };
}
