import * as T from 'three';

// Two box courses and three segmental brick arches dress the existing crossing.
// Local dimensions follow the original bridge deck in field.ts. The banks,
// collision deck and camera probes continue to belong to the authored scene.
export function brickCrossing(root) {
  const group = new T.Group();
  group.position.set(-62, 0, -500 + 130 * Math.sin(-62 / 520 + .4));
  group.rotation.y = -.25;
  const bricks = [];
  const clays = ['#ae7158', '#a66a50', '#bb8268', '#95634e', '#b77c59'];
  function brick(x, y, z, width, height, length, pitch, paint) {
    const block = new T.Object3D();
    block.position.set(x, y, z);
    block.rotation.x = pitch;
    block.scale.set(width, height, length);
    block.updateMatrix();
    bricks.push([block.matrix, paint]);
  }
  for (const side of [-1, 1]) {
    for (let j = 0; j < 24; j++) {
      const z = (j + .5) * 330 / 24 - 165;
      const t = z / 330 + .5;
      const deck = -6 + 44 * Math.sin(Math.PI * t);
      const pitch = -Math.atan(44 * Math.PI / 330 * Math.cos(Math.PI * t));
      brick(side * 60, deck + 28.2, z, 17.2, 3, 13.4, pitch, '#dbbd94');
      brick(side * 67.6, deck + 20.8, z, 2.8, 7.5, 13.2, pitch, clays[(j * 3) % 5]);
    }
    for (const mid of [-108, 0, 108]) {
      const radius = 51, spring = -51;
      const deckAt = z => -6 + 44 * Math.sin((z / 330 + .5) * Math.PI);
      const rise = deckAt(mid) - spring - 29;
      for (let j = 0; j < 19; j++) {
        const angle = (j + .5) * Math.PI / 19;
        brick(side * 52, spring + rise * Math.sin(angle), mid + radius * Math.cos(angle),
          12, 10, 8.1, Math.atan2(rise * Math.cos(angle), radius * Math.sin(angle)), clays[j % 5]);
      }
      // The brick ring springs from the piers. Fill the spandrel continuously
      // to the underside of the deck, including the narrowing end spans.
      for (let j = 0; j < 18; j++) {
        const localZ = (j + .5) * 108 / 18 - 54;
        const z = mid + localZ;
        const underside = spring + rise * Math.sqrt(Math.max(0, 1 - (localZ / radius) ** 2)) + 2;
        const top = deckAt(z) - 16;
        if (top > underside) brick(side * 49, (top + underside) / 2, z, 10,
          top - underside, 6.1, 0, '#98725b');
      }
    }
  }
  const geo = new T.BoxGeometry();
  const mat = new T.MeshStandardMaterial({ roughness: .96, metalness: 0 });
  const masonry = new T.InstancedMesh(geo, mat, bricks.length);
  const color = new T.Color();
  bricks.forEach(([matrix, tint], i) => {
    masonry.setMatrixAt(i, matrix);
    masonry.setColorAt(i, color.set(tint));
  });
  masonry.receiveShadow = true;
  masonry.computeBoundingSphere();
  group.add(masonry);
  root.add(group);
  return () => { group.removeFromParent(); masonry.dispose(); geo.dispose(); mat.dispose(); };
}

// Cut a small branch into negative space on each alpha card. The same mask is
// installed on the shadow pass, so its shadow follows the individual leaves.
function leafSpray() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const c = canvas.getContext('2d');
  c.lineWidth = 1.7;
  c.strokeStyle = '#80956a';
  c.beginPath(); c.moveTo(28, 124); c.quadraticCurveTo(61, 72, 88, 12); c.stroke();
  const colors = ['#acbb86', '#cad49d', '#98b17b', '#d2d6a0'];
  for (let i = 0; i < 7; i++) {
    const x = 34 + i * 8, y = 110 - i * 14;
    for (const side of [-1, 1]) {
      c.save(); c.translate(x, y + (side > 0 ? 3 : 0)); c.scale(side, 1);
      const length = 36 - 2.8 * i + 4 * Math.sin(i * 2.2 + side);
      c.fillStyle = colors[(i + side + 1) % colors.length];
      c.beginPath(); c.moveTo(0, 0);
      c.bezierCurveTo(3, -13, length * .57, -19, length, -17);
      c.bezierCurveTo(length * .7, -1, 10, 4, 0, 0); c.fill();
      c.restore();
    }
  }
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 2;
  return map;
}

export function orchard(world, quality) {
  const texture = leafSpray();
  const restore = [];
  const painted = new Set();
  const thinned = new Map();
  const matrix = new T.Matrix4(), scale = new T.Vector3();
  world.scene.traverse(mesh => {
    if (!mesh.isInstancedMesh || !mesh.material.isMeshStandardMaterial) return;
    const key = mesh.material.customProgramCacheKey();
    const url = mesh.material.map?.image?.src || '';
    const needles = url.includes('/c-pine.webp');
    const leaves = /\/c-leaf2?\.webp/.test(url);
    if (!leaves && !needles && !key.startsWith('look:bark:') && !key.startsWith('look:core:')) return;
    mesh.geometry.computeBoundingBox();
    if (mesh.geometry.boundingBox.max.y < 70) return;
    const original = mesh.instanceMatrix.array.slice();
    for (let i = 0; i < mesh.count; i++) {
      mesh.getMatrixAt(i, matrix);
      const [x, z] = [matrix.elements[12], matrix.elements[14]];
      const band = Math.sin(x * .019 + z * .007);
      matrix.scale(scale.set(1 + .11 * band, 1 - .14 * band, 1 + .06 * Math.sin(z * .037)));
      mesh.setMatrixAt(i, matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
    restore.push(() => {
      mesh.instanceMatrix.array.set(original);
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
    });
    if (!mesh.customDepthMaterial) return;
    if (quality === 'low') {
      const full = mesh.geometry;
      if (!thinned.has(full)) {
        const sparse = full.clone(), source = full.index.array, indices = [];
        // Cards have two triangles each. Thin the shells above the opaque
        // crown cores, retaining a deterministic spread around every bough.
        for (let k = 0; k < source.length; k += 6) {
          if ((k / 6) % 3 !== 1) indices.push(...source.subarray(k, k + 6));
        }
        sparse.setIndex(indices);
        thinned.set(full, sparse);
      }
      mesh.geometry = thinned.get(full);
      restore.push(() => { mesh.geometry = full; });
    }
    if (needles) return;
    for (const mat of [mesh.material, mesh.customDepthMaterial]) {
      if (painted.has(mat)) continue;
      painted.add(mat);
      const previous = mat.map;
      mat.map = texture; mat.needsUpdate = true;
      restore.push(() => { mat.map = previous; mat.needsUpdate = true; });
    }
  });
  return () => { restore.forEach(f => f()); thinned.forEach(g => g.dispose()); texture.dispose(); };
}
