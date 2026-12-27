import { HUMAN } from '@engine/animation/library/humanoid';
import { Btn } from '@engine/input/input';
import { distXZ, yawTo } from '@engine/core/math';
import type { Play } from '@gameplay/context';
import { toast } from '@gameplay/quest';
import { SceneBuilder } from '../builder';
import { banks, gateZ, plateAt, rail, reaches, windowAt } from './banks';
import { at, Beam, cast, checkpoint, Direction, dusk, knock, young } from './common';
import { floats } from './lamps';
import { signal, strike, Tape } from './tape';

const sister = 'teal-salwar';
const memories = [
  ['The ferryman lifts his cap.', 'A wet handprint. Five thin fingers.'],
  ['They’re waving scraps of red silk.', 'Red thread, caught on a splinter.'],
  ['A boy beats time on a tin.', 'Flour in the grooves of the sill.'],
  ['Petals stick to my sleeves.', 'A blossom tucked into the latch.'],
  ['They’ve saved me a sweet.', 'Two paper wrappers, folded into boats.'],
  ['They’re calling my name.', 'The glass clouds over for a breath.'],
];

export function canal(wall: boolean) {
  const b = new SceneBuilder();
  const { doors, drums } = banks(b, wall);
  const lightFloats = floats(b);
  const ghost = wall ? cast(b, young, 0, 0, Math.PI, 'idle', true) : null;
  if (ghost) ghost.always = true;
  const beam = new Beam(at(0, 0, 40));
  b.actor(() => beam);
  let i = 0,
    tape = new Tape();
  let age = 0,
    wait = 0,
    fade = 0;
  let aim = 0,
    event = 0,
    first = -Infinity,
    reply = 0;
  let seen = 0;
  const controls = (p: Play) => {
    const pos = p.player.pos;
    if (wall) {
      for (const [j, drum] of drums[i].entries()) {
        const direction = reaches[i].winches[j];
        if (Math.abs(drum.pos.x - drum.home.x) < 39 && distXZ(pos, drum.pos) < 86)
          return { label: 'Slide', priority: 8, run: () => drum.shove((direction * Math.PI) / 2, p) };
      }
      return null;
    }
    if (p.input.lookX > 0.025 || p.input.held & Btn.Attack) aim = -1;
    if (p.input.lookX < -0.025 || p.input.held & Btn.Guard) aim = 1;
    if (distXZ(pos, rail(i)) > 103) return null;
    return {
      label: 'Knock',
      priority: 8,
      run: () => {
        knock(p, rail(i));
        event = strike;
        if (!reply && age - first <= 90) {
          event = signal;
          reply = 1;
        }
        first = age;
      },
    };
  };

  b.actor((p) => {
    i = Number(p.save.spawn) || 0;
    if (wall) {
      const track = p.save.gateWalks?.[i];
      if (track) tape = new Tape(track);
      ghost!.teleport(at(0, p.player.pos.z), Math.PI);
    } else (p.save.gateWalks ??= []).length = i;
    return new Direction(p, wall ? sister : young, wall ? 38 : 34, controls);
  });

  function advance(p: Play) {
    if (!wall) p.save.gateWalks!.push(tape.frames);
    if (i === reaches.length - 1) {
      if (wall) delete p.save.gateWalks;
      p.goTo(wall ? 'gate-home' : 'gate-wall');
      return;
    }
    i++;
    checkpoint(p, String(i));
    tape = new Tape(wall ? p.save.gateWalks![i] : []);
    wait = fade = reply = seen = age = aim = 0;
    first = -Infinity;
  }

  b.onTick = (p) => {
    if (p.dialogue.open) return;
    const pl = p.player.pos,
      g = gateZ(i),
      sill = windowAt(i),
      plank = rail(i);
    const carrier = ghost ?? p.player;
    const lifted = doors[i].view!.ch.open > 0.95;
    const foot = p.flag('foot' + i) && distXZ(pl, plateAt(i)) < 26;
    age++;
    if (!i && !wall && age === 180) toast(p, 'The blue floats catch the light.', 'J / X   ·   Left       K / RB   ·   Right');
    if (age === 35) {
      if (!i) {
        if (wall) toast(p, 'His sister', 'Behind the canal wall');
        else toast(p, 'Young Papa', 'Aim left  J / X     ·     Aim right  K / RB');
      } else toast(p, reaches[i].name, drums[i].length ? 'Slide the stones along their brass tracks.' : undefined);
    }
    if (ghost) {
      if (!tape.frames.length) {
        p.goTo('gate-light');
        return;
      }
      // Play up to the call even if she is late. From here through the
      // dying cheers, neither the tape nor its clock moves without her.
      const frame = tape.play(ghost, foot && lifted);
      if (frame) {
        aim = frame.aim;
        if (frame.event) knock(p, plank);
      }
      if (tape.waiting) {
        if (foot) {
          p.temp.add('lift' + i);
          p.player.yaw = yawTo(pl, ghost.pos);
          if (p.player.state === 'idle') p.player.anim.play(HUMAN.idle, { morph: 5 });
        } else {
          if (Math.abs(ghost.pos.z - g) > 35) p.temp.delete('lift' + i);
          if (++wait % 80 === 12) p.fx('ring', at(243, g + 70, 8), { color: '#ffcb80' });
        }
      }
      if (pl.z < g - 42 && !foot) {
        pl.z = g - 42;
        p.player.speed = 0;
      }
    } else {
      if (!reply && Math.abs(pl.z - plank.z) < 186) {
        wait++;
        if (wait % 100 === 5 || wait % 100 === 17) p.fx('ring', plank);
        if (wait === 120) toast(p, 'Two brass studs on the right rail.', 'E / A   ·   Tap each beat');
      }
      if (reply) {
        if (reply === 9 || reply === 21) {
          knock(p, at(190, sill.z, 59), true);
          p.fx('ripple', at(157, sill.z, -24), { scale: 2.8 });
        }
        if (reply === 21) p.temp.add('lift' + i);
        reply++;
      }
      tape.record(p, aim, event);
      event = 0;
      if (tape.full) {
        toast(p, 'The lantern sputters out.', 'Back to the last landing.');
        p.goTo(p.sceneId, p.save.spawn);
        return;
      }
    }
    const { x, z } = carrier.pos;
    lightFloats(p, i, z, aim, wall);
    const near = Math.abs(z - sill.z) < 250;
    let target = at(x, z - 205, 4);
    if (aim && !near) target = at(x + aim * 218, z - 65, 28);
    if (aim < 0 && near) target = at(-250, sill.z, 53);
    if (aim > 0 && near) target = wall ? sill : at(188, sill.z, 55);
    beam.point(at(x, z, 40), target);
    if (!wall && near && aim && !(seen & (aim < 0 ? 1 : 2))) {
      seen |= aim < 0 ? 1 : 2;
      toast(p, memories[i][aim < 0 ? 0 : 1]);
      p.fx('sparkle', target);
    }
    const cx = wall ? Math.max(170, pl.x - 120) : pl.x * 0.47;
    p.camera.setShot(at(cx, pl.z + 283, wall ? 284 : 209), at(cx, pl.z - 105, 26), wall ? 59 : 56);
    doors[i].view!.hidden = !wall && z < g - 10;
    if (!wall && z < g + 50 && z > g - 85 && age % 12 === 0) p.sfx('canal.cheer');
    if (ghost && foot && tape.waiting && !tape.done) {
      p.camera.setShot(at(136, g + 322, 169), at(136, g + 39, 37), 55, 0.08);
    }
    if (ghost && tape.done && foot && lifted) {
      fade++;
      if (fade % 12 === 1 && fade < 96) p.sfx('canal.cheer', undefined, 1 - fade / 96);
      if (fade > 20) p.camera.setShot(at(150, g - 17, 72), at(243, g + 70, 43), 46);
    }
    const quietTicks = i === reaches.length - 1 ? 150 : 96;
    if (ghost ? fade >= quietTicks : z < g - 120 && reply > 21) advance(p);
  };
  return b.build(wall ? 'gate-wall' : 'gate-light', wall ? 'Behind the wall' : 'The lantern crossing', dusk, false);
}
