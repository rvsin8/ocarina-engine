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
    // A child's head is below the usual aim point. Keep the far wall
    // in view until the lens is right up against an obstruction.
    const clearance = clamp(80 - range, 28, 50);
    const up = near * clamp(at.y + clearance - eye.y, 0, 56) + Math.abs(shift) * .55;
    const eye2 = { x: eye.x + dx*shift, y: eye.y + up, z: eye.z + dz*shift };
    const at2 = { ...at, y: at.y + near*4 };
    const fov = c.fov + near * (aspect < 1 ? 5 : 10);
    if (g.col.ray(eye, eye2, undefined, true) || g.col.ray(at2, eye2, undefined, true)) {
      return { ...c, fov };
    }
    return { ...c, eye: eye2, at: at2, fov };
  }
}
