// Where the authored land runs. The scene keeps its river and road curves private, so these copies
// are checked against the real height field before anything is drawn from them.
export const WATER = -30;
export const canalZ = x => -500 + 130 * Math.sin(x / 520 + .4);
/** The road bridge: centre, heading, length and the arc of its deck. */
export const BRIDGE = { x: -62, z: canalZ(-62), yaw: -.25, length: 330, deck: t => -6 + 44 * Math.sin(Math.PI * t) };

/** True while the drawn canal still matches the ground the player walks on. */
export function canalAgrees(data) {
  for (const x of [-1500, -900, -300, 300, 900]) if (data.height(x, canalZ(x)) > -80) return false;
  return true;
}

// Footprints of the six stock homes, facing the lantern as the scene places them.
const face = (x, z) => Math.atan2(-x, -z);
export const HOUSES = [[470, -330, 250, 190], [-500, 250, 330, 220], [330, 460, 230, 180], [-330, 540, 250, 180], [640, 90, 260, 200, .2], [-470, -250, 240, 190]]
  .map(([x, z, w, d, extra = 0]) => { const yaw = face(x, z) + extra; return { x, z, w, d, yaw, c: Math.cos(yaw), s: Math.sin(yaw) }; });
/** Is a point inside a home's walls, allowing `out` units beyond the face? */
export function inHouse(x, z, out = 0) {
  for (const h of HOUSES) { const dx = x - h.x, dz = z - h.z, u = dx * h.c - dz * h.s, v = dx * h.s + dz * h.c; if (Math.abs(u) <= h.w / 2 + out && Math.abs(v) <= h.d / 2 + out) return true; }
  return false;
}
/** Bridge-local position: along its length, across its width. */
export function bridgeLocal(x, z) { const c = Math.cos(BRIDGE.yaw), s = Math.sin(BRIDGE.yaw), dx = x - BRIDGE.x, dz = z - BRIDGE.z; return [dx * s + dz * c, dx * c - dz * s]; }
export const onBridge = (x, y, z) => { const [l, w] = bridgeLocal(x, z); return Math.abs(l) < 190 && Math.abs(w) < 90; };
