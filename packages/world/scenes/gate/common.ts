import { Actor, Cat, makeView, type Offer } from '@engine/core/actor';
import { Btn } from '@engine/input/input';
import { distXZ, yawTo, type Vec3 } from '@engine/core/math';
import { HUMAN } from '@engine/animation/library/humanoid';
import type { Play } from '@gameplay/context';
import { Npc } from '@gameplay/npcs/npc';
import { toast } from '@gameplay/quest';
import type { SceneBuilder, Env } from '../builder';

export const at = (x: number, z: number, y = 0) => ({ x, y, z });
export const young = 'peach-turban';
export const dusk: Env = {
  sky: 'dusk',
  sun: { az: 1, el: 0.45, color: '#ffbd81', power: 1.6 },
  ambient: { sky: '#c7d5ff', ground: '#95637a', power: 1.05 },
  fog: { color: '#625574', sun: '#e59168', near: 450, far: 1700 },
  music: '',
  exposure: 1.18,
  ambience: 'shore',
};

export function cast(b: SceneBuilder, who: string, x: number, z: number, yaw = 0, clip = 'idle', lamp = false) {
  // No talk offer or quest met-list entry for a remembered face.
  const actor = new Npc(who, at(x, z), yaw, { solid: false, face: false, clip, hold: lamp ? 'gateLamp' : undefined });
  actor.focus = null;
  b.actor(() => actor);
  return actor;
}

export function walk(a: Npc, goal: Vec3, pace = 2) {
  const d = distXZ(a.pos, goal);
  a.speed = Math.min(d, pace);
  a.an.play(d > 0.1 ? HUMAN.walk : HUMAN.idle, { morph: 4 });
  if (d > 0.1) {
    a.yaw = yawTo(a.pos, goal);
    a.pos.x += ((goal.x - a.pos.x) * a.speed) / d;
    a.pos.z += ((goal.z - a.pos.z) * a.speed) / d;
  }
  return d <= pace;
}

export function knock(p: Play, pos: Vec3, reply = false) {
  p.sfx('canal.knock', pos, 1.8, reply ? 0.73 : 1);
  p.fx('ring', pos, { color: reply ? '#8aeaff' : '#ffd067', scale: 1.45 });
  p.fx('sparkle', pos, { scale: 0.6 });
}

/** Inside the campaign this memory is Chapter 3; anywhere else it is the portrait in the longhouse. */
export const told = (p: Play) => p.save.papa?.ch === 3 && !p.save.papa.back;
export function leave(p: Play, done = false) {
  delete p.save.gateWalks;
  if (told(p)) {
    if (done) p.save.papa!.beat = 1;
    p.goTo(done ? 'k-then-eve' : 'gate-court', done ? 'truth' : 'start');
    return;
  }
  p.goTo('longhouse', 'portrait');
}

// Runs before Player. Keep the ordinary collision, movement and animation systems,
// but reserve combat and roll inputs for the lamp and rail inside the portrait.
export class Direction extends Actor<Play> {
  readonly cat = Cat.Switch;
  readonly type = 'gate-direction';
  always = true;
  action: Offer | null = null;
  constructor(
    p: Play,
    role: string,
    readonly pace: number,
    readonly controls?: (p: Play) => Offer | null,
  ) {
    super(at(0, 0));
    const v = p.player.view!;
    v.model = 'cast/' + role;
    v.tag = role === young ? { handR: 'gateLamp' } : {};
  }
  update(p: Play) {
    this.pos = { ...p.player.pos };
    if (p.dialogue.open) return;
    const i = p.input;
    if (i.pressed & Btn.Recenter) {
      p.dialogue.start(
        [
          {
            text: 'Who Held the Gate?',
            choices: [
              { label: 'Keep going' },
              { label: 'Restart this stretch', do: () => p.goTo(p.sceneId, p.save.spawn) },
              { label: told(p) ? 'Start the memory again' : 'Leave the memory', do: () => leave(p) },
            ],
          },
        ],
        null,
      );
    }
    this.action = this.controls?.(p) ?? null;
    const mask = this.action ? Btn.Action : 0;
    p.input = { ...i, mag: Math.min(this.pace, i.mag), pressed: i.pressed & mask, held: i.held & mask };
  }
  offer() {
    return this.action;
  }
  dispose(p: Play) {
    p.player.view!.model = 'player';
    p.player.view!.tag = {};
  }
}

export class Beam extends Actor<Play> {
  readonly cat = Cat.Prop;
  readonly type = 'canal-beam';
  view = makeView('canal-beam', { ch: { x: 0, y: 0, z: -200 } });
  update() {}
  point(source: Vec3, target: Vec3) {
    this.pos = { ...source };
    const c = this.view.ch;
    c.x = target.x - source.x;
    c.y = target.y - source.y;
    c.z = target.z - source.z;
  }
}

export function checkpoint(p: Play, spawn: string) {
  p.save.spawn = spawn;
  p.saveQuiet?.();
  p.fx('sparkle', p.player.pos);
  if (spawn === '1') toast(p, 'C / R3   ·   Restart or leave the memory');
}
