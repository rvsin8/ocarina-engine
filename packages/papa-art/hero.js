import * as T from 'three';
import { beard } from './beard.js';
import { clothMaterial, dastar } from './dastar.js';
import { papaSkin } from './skin.js';

// Papa's dressing: dastar, beard and shoulder cloth. Measured in metres from the joints of the
// orange-turban-elder sculpt in its bind pose, so the rig, the blink and the walk are untouched.
const { PI, abs, exp, hypot, max, min, sin, cos } = Math;

/** Phulkari: counted-thread lozenges in silk floss. The floss changes direction, so it catches light in halves. */
function phulkari(w) {
  const h = w * 4, d = new Uint8Array(w * h * 4), k = w / 128, C = { indigo: [22, 62, 74], deep: [15, 44, 58], madder: [150, 40, 30], mustard: [232, 172, 48], ivory: [240, 224, 190], leaf: [70, 104, 62] };
  for (let Y = 0; Y < h; Y++) for (let X = 0; X < w; X++) {
    const x = X / k, y = Y / k, H = 512, ex = min(x, 128 - x), ey = min(y, H - y), panel = ey < 74, edge = ex < 13 || panel, thread = .90 + .10 * ((X + Y) & 1);
    let c = C.indigo, sheen = thread;
    if (ey < 9) { const on = (x % 6.4) > 1.5; c = on ? C.mustard : C.madder; const o = (Y * w + X) * 4; d[o] = c[0] * .9; d[o + 1] = c[1] * .9; d[o + 2] = c[2] * .9; d[o + 3] = on ? 255 : 0; continue; }
    if (panel) { // The end panel: big nested lozenges, each quarter stitched the other way.
      const u = ((x + 64) % 32) - 16, v = ((ey - 12) % 31) - 15.5, m = abs(u) + abs(v) * 1.02, turn = (u > 0) !== (v > 0);
      c = m < 3 ? C.ivory : m < 7 ? C.madder : m < 11.5 ? C.mustard : m < 13.2 ? C.ivory : m < 15.8 ? C.leaf : C.madder; sheen = .80 + .28 * (((turn ? X : Y) / k % 2.6) > 1.1 ? 1 : 0) * (turn ? 1 : .72); if (ey < 12 || ey > 71) c = C.mustard;
    } else if (edge) { const u = ex - 6.8, v = (y % 12) - 6, m = abs(u) + abs(v), turn = (u > 0) !== (v > 0); c = ex < 1.5 || ex > 11.8 ? C.mustard : m < 1.7 ? C.ivory : m < 4.1 ? C.mustard : C.madder; sheen = .82 + .26 * (((turn ? X : Y) / k % 2.4) > 1 ? 1 : 0) * (turn ? 1 : .7); }
    else { const row = Math.floor(y / 26), u = ((x + (row % 2) * 16) % 32) - 16, v = (y % 26) - 13, m = abs(u) + abs(v); if (m < 1.8) c = C.ivory; else if (m < 4.6 && (abs(u) < 1.5 || abs(v) < 1.5)) c = C.mustard; else if (m > 4.6 && m < 6) c = C.deep; }
    const o = (Y * w + X) * 4; for (let q = 0; q < 3; q++) d[o + q] = min(255, c[q] * sheen); d[o + 3] = 255;
  }
  const map = new T.DataTexture(d, w, h); map.colorSpace = T.SRGBColorSpace; map.generateMipmaps = true; map.minFilter = T.LinearMipmapLinearFilter; map.magFilter = T.LinearFilter; map.anisotropy = 8; map.needsUpdate = true; return map;
}

/** From the front hem over the left shoulder to the longer end on his back, in chest space. */
function drape(crease, high,campaign) {
  const path = new T.CatmullRomCurve3([[.128, -.30, .172], [.116, -.10, .178], [.127, .067, .174], [.145, .195, .136], [.148, .264, .047], [.151, .27, -.032], [.142, .202, -.136], [.123, .086, -.166], [.102, -.072, -.164], [.115, -.228, -.17], [.13, -.407, -.182]].map(p => new T.Vector3(...p)));
  const cols = high ? 20 : 10, rows = high ? 40 : 22, p = [], uv = [], ix = [];
  for (let j = 0; j <= rows; j++) {
    const t = j / rows, q = path.getPointAt(t), g = path.getTangentAt(t), arc = 1 - exp(-((t - .45) ** 2) / .019);
    for (let i = 0; i <= cols; i++) {
      // Pleats gather on the shoulder and open toward the hems.
      const w = 2 * i / cols - 1, gather = 1 - arc, fold = (.0060 * sin(9.5 * w + 6 * t) + .0028 * sin(21 * w - 5 * t + 1)) * (.8 + .35 * gather) + .004 * sin(5 * w + 21 * t) * arc, off = fold - .049 * w * arc - .017 * w * w * arc;
      p.push(q.x + w * (.057 + .033 * arc), q.y - g.z * off - .007 * w, q.z + g.y * off); uv.push(i / cols, t);
      if (j && i < cols) { const a = (j - 1) * (cols + 1) + i, b = a + cols + 1; ix.push(a, a + 1, b, a + 1, b + 1, b); }
    }
  }
  const geometry = new T.BufferGeometry(); geometry.setAttribute('position', new T.Float32BufferAttribute(p, 3)); geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); geometry.setIndex(ix); geometry.computeVertexNormals();
  const map = phulkari(high ? 256 : 128), mesh = new T.Mesh(geometry, clothMaterial('drape', crease, { campaign,map, along: 5, across: 3.2, bump: .14, through: .10, fold: false, alphaTest: .5, albedo: 'diffuseColor.rgb *= .84 + .30 * cr1.b;' }));
  mesh.name = 'Papa | shoulder cloth'; mesh.castShadow = mesh.receiveShadow = true; return mesh;
}

/** Everything here is owned here. The shared model, its materials and its bones are never written to. */
export function dressPapa(root, { quality = 'high', crease, campaign=false }) {
  const head = root.getObjectByName('head'), chest = root.getObjectByName('chest'); if (!head || !chest) throw new Error('Expected the Papa humanoid rig');
  const high = quality === 'high', wrap = dastar(crease, high,campaign), silver = beard(high, high,campaign), cloth = drape(crease, high,campaign), undo = [];
  root.traverse(o => { if (o.isSkinnedMesh && !o.material.userData.family) undo.push(papaSkin(o, crease)); });
  head.add(wrap, silver); chest.add(cloth);
  return {
    update(seconds) { const breeze = sin(seconds * 1.73) * .018 + sin(seconds * 2.92) * .009; silver.rotation.x = .30 * breeze; cloth.rotation.x = breeze; },
    dispose() { undo.forEach(f => f()); for (const m of [wrap, silver, cloth]) { m.removeFromParent(); m.geometry.dispose(); m.material.map?.dispose(); m.material.dispose(); } }
  };
}
