import { clamp, distXZ, yawTo } from '@engine/core/math';
import type { Game } from '@gameplay/game';
import type { Framing } from './conversation';

/** Give the player room to see the path ahead when the follow camera
 * meets the wall of a narrow lane. Only the view changes. The camera
 * controller still owns heading, the player's stick and the collision arm. */
export class LaneCamera {
  private slide = 0;

  reset() { this.slide = 0; }

  frame(g: Game, c: Framing, aspect: number, dt: number): Framing {
    if (g.camera.inShot || g.dialogue.open || (g.panel && g.panel.kind !== 'day') ||
        !['k-then','k-then-eve','k-leave','k-leave-eve','k-leave-dawn'].includes(g.sceneId)) {
      this.reset();
      return c;
    }
    const { eye, at } = c;
    const range = distXZ(eye, at);
    const yaw = yawTo(eye, at), dx = Math.cos(yaw), dz = -Math.sin(yaw);
    // On a long view a wall can run beside the lens without crossing
    // the centre ray. Ease towards the open side, staying under the roof.
    const span = g.camera.calm ? 0 : Math.min(75, Math.max(0, range - 130) * .59) * Math.min(1, aspect);
    let side = 0;
    if (span > 1) {
      const room = (d: number) => g.col.ray(eye, { x: eye.x + dx*d, y: eye.y, z: eye.z + dz*d }, undefined, true)?.dist ?? span;
      side = room(span) - room(-span);
    }
    this.slide += (side - this.slide) * (1 - Math.exp(-dt * 6));
    const shift = clamp(this.slide, -span, span);
    // A short arm points straight at the player's back. Look over the
    // shoulder, widening the lens only as the wall closes in.
    const t = clamp((110 - range) / 80, 0, 1);
    const near = t*t*(3 - 2*t);
    if (near === 0 && Math.abs(shift) < .1) return c;
    // Leave a sliver of skyline above a short arm. Move eye and aim
    // together to look just beside Papa without changing the stick yaw.
    const clearance = Math.min(28, 6 + range * .57);
    const up = near * clamp(at.y + clearance - eye.y, 0, 40) + Math.abs(shift) * .55;
    const shoulder = g.camera.calm ? 0 : -near * Math.min(10, range * .28) * clamp(2*(aspect-1), 0, 1);
    const eye2 = { x: eye.x + dx*(shift+shoulder), y: eye.y + up, z: eye.z + dz*(shift+shoulder) };
    const at2 = { x: at.x + dx*shoulder, y: at.y + near*13, z: at.z + dz*shoulder };
    const fov = c.fov + near * (aspect < 1 ? 5 : 10);
    const blocked = () => g.col.ray(eye, eye2, undefined, true) || g.col.ray(at2, eye2, undefined, true);
    if (blocked()) {
      if (!shoulder) return { ...c, fov };
      // A doorway may leave room to rise but no room to move sideways.
      eye2.x = eye.x; eye2.z = eye.z; at2.x = at.x; at2.z = at.z;
      if (blocked()) return { ...c, fov };
    }
    return { ...c, eye: eye2, at: at2, fov };
  }
}
