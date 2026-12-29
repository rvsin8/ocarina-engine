import { HUMAN } from '@engine/animation/library/humanoid';
import { distXZ } from '@engine/core/math';
import { Door, FloorSwitch, PushBlock } from '@gameplay/puzzles/devices';
import { HERO } from '@gameplay/inventory/save';
import { quest, toast } from '@gameplay/quest';
import { SceneBuilder } from '../builder';
import { garland, house, lamp, tree, bench } from '../kit';
import { at, Beam, cast, checkpoint, Direction, dusk, knock, leave, told, walk } from './common';

const gate = -185;
const frame = at(145, -113, 70);
const plate = at(0, 0);
const home = -1740;

function courtyard(b: SceneBuilder, festival: boolean) {
  b.box(0, -46, -820, 4200, 43, 4800, { mat: 'dirt', solid: false, tint: '#ad8e65', bevel: 0 });
  b.box(0, -20, -800, 620, 20, 2350, { mat: 'cobble' });
  b.box(0, 0.1, -800, 170, 0.4, 2200, { mat: 'tile', solid: false, tint: '#edbd87' });
  for (const s of [-1, 1]) {
    b.fence(s * 222, 310, s * 222, -1820, -10, 240);
    b.box(s * 305, 0, 50, 19, 77, 530, { mat: 'brick', solid: false });
    b.box(s * 305, 77, 50, 27, 6, 530, { mat: 'tile', solid: false });
    b.box(s * 166, 0, gate, 132, 108, 24, { mat: 'brick' });
    b.box(s * 105, 0, gate, 14, 132, 28, { mat: 'timber' });
    b.put('lantern', s * 105, 132, gate, 0, 1.6);
    lamp(b, s * 195, 95);
    tree(b, 'blossom', s * 270, 35, 1.2);
    bench(b, s * 205, 45, (-s * Math.PI) / 2);
    for (let i = 0; i < 5; i++) {
      const z = -390 - i * 284;
      house(b, s * 345, z, (-s * Math.PI) / 2, { w: 240, d: 175, h: 130, vernacular: true, roof: i % 2 ? '#884234' : '#3b6475' });
      tree(b, i % 2 ? 'oak' : 'blossom', s * 214, z - 130, 0.7);
      lamp(b, s * 164, z);
      if (festival) cast(b, i % 2 ? 'coral-gown' : 'cream-kurta', s * 163, z + 50, -s * 1.5, 'wave');
    }
  }
  house(b, 0, -1920, 0, { w: 400, d: 260, h: 184, vernacular: true });
  garland(b, [-200, 169, 0], [200, 169, 0], festival ? 'bulbs' : 'flags');
  for (let z = -350; z > home; z -= 330) garland(b, [-215, 188, z], [215, 188, z], 'bulbs');
  b.fence(-240, 300, 240, 300, -10, 240);
  b.fence(-240, -1780, 240, -1780, -10, 240);
  b.box(145, 0, -126, 100, 112, 12, { mat: 'gold' });
  b.at(145, 27, frame.z, 0, () =>
    b.poly(
      'photo',
      [at(-44, 0), at(44, 0), at(44, 0, 76), at(-44, 0, 76)],
      [
        [0, 1, 2],
        [0, 2, 3],
      ],
      {
        nrm: Array(4).fill(at(0, 1)),
        uvs: [
          [0, 0],
          [1, 0],
          [1, 1],
          [0, 1],
        ],
        solid: false,
      },
    ),
  );
  b.light(145, 98, -74, '#ffbc73', 1.5, 200);
}

export function court(festival: boolean) {
  const b = new SceneBuilder();
  courtyard(b, festival);
  b.spawn('start', 0, 0, 173, Math.PI);
  b.spawn('together', 0, 0, -40, Math.PI);
  const child = cast(b, 'kid-blocks', -70, 50, 0, 'idle', festival);
  const beam = new Beam(at(-70, 50, 28));
  if (festival) b.actor(() => beam);
  const stone = new FloorSwitch(plate, 'weight', { hold: true });
  b.actor(() => stone);
  let phase: 'try' | 'child' | 'run' | 'portrait' | 'cross' | 'push' | 'back' | 'home' = festival ? 'cross' : 'try';
  let time = 0,
    age = 0,
    stood = false,
    wedged = false,
    ageOnStone = 0;
  // The child pushes along the right jamb, leaving the path clear.
  const block = new PushBlock(at(66, gate - 84), 42, 84);
  if (festival) b.actor(() => block);
  const door = new Door(at(0, gate), 0, 'gate', {
    id: 'court',
    w: 202,
    h: 122,
    when: (p) => {
      if (wedged) return true;
      switch (phase) {
        case 'child':
          return distXZ(child.pos, plate) < 26;
        case 'run':
          return time < 12;
        case 'portrait':
          return false;
        // Keep the leaf clear of the child and the moving wedge on early release.
        case 'cross':
          return p.flag('weight') || Math.abs(child.pos.z - gate) < 35;
        case 'push':
          return p.flag('weight') || block.pos.z > gate - 84;
        default:
          return p.flag('weight');
      }
    },
  });
  b.actor(() => door);
  b.actor((p) => {
    if (p.save.spawn === 'together') {
      phase = 'home';
      wedged = true;
      block.teleport(at(66, gate));
      child.teleport(at(-42, -40));
    }
    return new Direction(p, HERO, 40, (q) =>
      phase === 'portrait' && distXZ(q.player.pos, frame) < 90
        ? { label: 'Remember', priority: 8, run: () => q.goTo('gate-light') }
        : null,
    );
  });
  b.onTick = (p) => {
    const pl = p.player.pos;
    if (!age++ && !festival) p.dialogue.start([{
      text: 'Papa, if you carried the lantern, who held the gate?',
      ...(told(p) ? { pa: 'ਪਾਪਾ, ਜੇ ਲਾਲਟੈਣ ਤੁਸੀਂ ਚੁੱਕੀ ਸੀ, ਤਾਂ ਬੂਹਾ ਕਿਹਨੇ ਫੜਿਆ ਸੀ?', face: 'kid-blocks' } : {}),
    }], child);
    if (p.dialogue.open) {
      if (age === 120 && p.dialogue.speaker === child) p.dialogue.close();
      return;
    }
    time++;
    const held = p.flag('weight');
    const z = Math.min(pl.z, 175);
    p.camera.setShot(at(pl.x * 0.5, z + 290, 222), at(pl.x * 0.5, z - 100, 28), 55);
    door.view!.hidden = pl.z < gate - 12;
    if (!festival) {
      if (phase === 'try') {
        if (time === 165 && !stood) toast(p, 'Show me how you ran through.', 'C / R3   ·   Restart or leave');
        if (held) stood = true;
        if (!stood && time % 100 === 40) p.fx('ring', at(0, 0, 7));
        if (stood && !held) {
          phase = 'child';
          time = 0;
          p.dialogue.start([
            { who: 'Papa', text: 'My knees. They used to be quicker.',
              ...(told(p) ? { pa: 'ਮੇਰੇ ਗੋਡਿਆਂ ਨੇ। ਪਹਿਲਾਂ ਬੜੇ ਤੇਜ਼ ਹੁੰਦੇ ਸਨ।', face: 'orange-turban-elder' } : {}) },
            { text: 'My turn.', ...(told(p) ? { pa: 'ਹੁਣ ਮੇਰੀ ਵਾਰੀ।', face: 'kid-blocks' } : {}) },
          ], null);
        }
      } else if (phase === 'child') {
        if (walk(child, plate) && ++ageOnStone > 36) {
          phase = 'run';
          time = 0;
        }
      } else if (phase === 'run') {
        walk(child, at(0, gate + 29), 3.3);
        if (time === 58) {
          phase = 'portrait';
          time = 0;
          child.yaw = 1.4;
        }
      } else {
        if (time % 130 === 8 || time % 130 === 20) knock(p, frame);
        if (time === 168 && distXZ(pl, frame) > 90) toast(p, 'The sound came from the frame.');
      }
      return;
    }
    // The stone hides the child's hands from Papa's side. Move to the
    // far bank for the shove, then return to Papa as the child comes back.
    if ((phase === 'push' && (held || block.pos.z > gate - 84)) || (phase === 'back' && time <= 35)) {
      p.camera.setShot(at(-136, gate - 117, 102), at(52, gate - 66, 26), 47);
    }
    beam.point(at(child.pos.x, child.pos.z, 30), at(child.pos.x, child.pos.z + (phase === 'back' ? 130 : -130), 2));
    if (phase === 'push' && block.pos.z > gate - 84) {
      child.pos.z = block.pos.z - 41;
      child.an.play(HUMAN.push);
      if (block.pos.z >= gate - 0.01) {
        wedged = true;
        phase = 'back';
        time = 0;
        p.sfx('switch.down', block.pos);
        p.fx('sparkle', block.pos);
      }
    } else if (phase === 'cross' || phase === 'push') {
      if (!held && (time % 110 === 14 || time % 110 === 26)) knock(p, at(child.pos.x, child.pos.z, 36));
      if (!held || door.view!.ch.open < 0.95) {
        child.an.play(HUMAN.idle);
        return;
      }
      if (phase === 'cross') {
        if (walk(child, at(0, gate - 125), 2.35)) phase = 'push';
      } else if (walk(child, at(66, gate - 125), 2)) {
        block.shove(0, p);
        child.yaw = 0;
      }
    } else if (phase === 'back') {
      if (time <= 35) walk(child, at(0, gate - 41), 2);
      else if (walk(child, at(-38, Math.max(-115, pl.z)), 3.2)) {
        phase = 'home';
        time = 0;
        checkpoint(p, 'together');
      }
    } else {
      const x = Math.max(-170, Math.min(pl.z > gate - 60 ? 12 : 170, pl.x - 41));
      walk(child, at(x, pl.z - 9), 3.8);
      if (pl.z < home && distXZ(child.pos, pl) < 95) {
        quest.set(p.save, 'who-held-the-gate');
        leave(p, true);
      }
    }
  };
  return b.build(
    festival ? 'gate-home' : 'gate-court',
    festival ? 'Reunion night' : 'Karwal · The reunion courtyard',
    festival ? dusk : { ...dusk, sky: 'gold', sun: { ...dusk.sun, power: 1.8 } },
    false,
  );
}
