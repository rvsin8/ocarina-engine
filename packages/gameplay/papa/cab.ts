import { Vec3, angleDelta, clamp, fromYaw, yawTo } from '@engine/core/math';
import { Btn, InputFrame } from '@engine/input/input';
import type { Line } from '../interactions/dialogue';
import type { Mode, Stage } from './stage';
import type { Taxi } from './things';

/** How he is tonight. It decides which words he can find. */
export type State = 'fresh' | 'steady' | 'worn' | 'raw';
export interface Bark { at: number; pa: string; en: string }
export interface Fare {
  id: string; name: string; from: Vec3; to: Vec3; place: string; pay: number;
  /** Said as they get in. */ board: (d: Drive) => Line[]; /** Thought or said on the way, by how far along they are. */ barks: (d: Drive) => Bark[]; /** Said at the kerb. */ alight: (d: Drive) => Line[];
}
/** One shift. The wheel, the meter, and whoever gets in. */
export class Drive implements Mode {
  private i = 0; private riding = false; private wait = 0; private n = 0; private bark: Bark | null = null; private left = 0; clock: number; private look: number; private sway = 0; bumps0 = 0; tip = 0; private d0 = 1; private list: Bark[] = []; private honk = 0;
  /** Expenses and detours settle only when the passenger has left. */
  onDrop?: () => void;
  constructor(readonly s: Stage, readonly cab: Taxi, readonly fares: Fare[], readonly tea: Vec3 | null, readonly o: { from: number; hours: number }, readonly done: () => void) {
    this.clock = Math.max(o.from, s.num('shiftHour'));
    this.look = cab.yaw;
    s.p.player.script('drive', cab.yaw, 'scripted');
    s.p.player.view!.hidden = true;
    const fare = s.num('fare');
    this.i = Number.isInteger(fare) && fare >= 0 && fare < fares.length ? fare : 0;
    s.set('fare', this.i);
    this.bumps0 = cab.bumps;
  }
  get tired() { return this.s.num('tired'); }
  get mood(): State { const t = this.tired; return t < 0.28 ? 'fresh' : t < 0.55 ? 'steady' : t < 0.82 ? 'worn' : 'raw'; }
  tire(v: number) { this.s.set('tired', clamp(this.tired + v, 0, 1)); }
  /** Bumps since this passenger got in. */ get rough() { return this.cab.bumps - this.bumps0; }
  update(i: InputFrame, s: Stage) {
    const p = s.p, c = this.cab, f = this.fares[this.i], to = this.riding ? f.to : f.from; c.held = false; const drift = Math.max(0, this.tired - 0.7) * 0.9; this.sway += 0.021; c.wish = { ...i, x: clamp(i.x + Math.sin(this.sway) * drift, -1, 1) }; if (this.honk > 0) this.honk--; if (i.pressed & Btn.Attack && !this.honk) { this.honk = 14; p.sfx('horn', c.pos, 0.8); }
    // The view hangs a little behind the car, so a turn is felt before it is seen.
    this.look += angleDelta(this.look, c.yaw) * 0.13;
    // Leave a sliver of wet road beneath the brake lights, even at rest.
    const back = fromYaw(this.look, -264), fwd = fromYaw(this.look, 184);
    p.camera.setShot({ x: c.pos.x + back.x, y: c.pos.y + 114, z: c.pos.z + back.z },
      { x: c.pos.x + fwd.x, y: c.pos.y + 21, z: c.pos.z + fwd.z }, 56, s.t < 3 ? 1 : 0.32);
    const far = Math.hypot(to.x - c.pos.x, to.z - c.pos.z); this.clock += this.o.hours / (20 * 210); this.tire(1 / (20 * 520));
    if (s.t % 26 === 0) p.fx('ring', { ...to, y: to.y + 5 }, { scale: 2.2, color: this.riding ? '#ffd067' : '#8aeaff' });
    if (this.left > 0 && --this.left === 0) this.bark = null; if (this.riding && this.n < this.list.length && 1 - far / this.d0 >= this.list[this.n].at) { this.bark = this.list[this.n++]; this.left = 118; p.sfx('ui.move', undefined, 0.5, 1.2); }
    const tea = this.tea && !this.riding && this.tired > 0.3 && Math.hypot(this.tea.x - c.pos.x, this.tea.z - c.pos.z) < 210; this.hint = far < 210 && Math.abs(c.speed) >= 3 ? 'Slow down' : tea && Math.abs(c.speed) < 3 ? 'Tea, one dollar' : '';
    if (tea && Math.abs(c.speed) < 3 && i.pressed & Btn.Action) { this.tire(-0.34); s.add('cash', -1); s.add('teas', 1); this.clock += 0.25; p.sfx('coin'); s.note('Tea', 'Too much milk, not enough of anything else.'); }
    s.set('shiftHour', this.clock);
    this.wait = far < 210 && Math.abs(c.speed) < 2.6 ? this.wait + 1 : 0; if (this.wait > 7) { this.wait = 0; c.speed = 0; c.held = true; if (this.riding) this.drop(f); else this.pick(f); }
    p.panel = { kind: 'cab', rider: f.id, cash: s.num('cash'), tired: this.tired, mood: this.mood, clock: this.clock, fare: this.riding ? `${f.name} · ${f.place}` : 'Someone has a hand up', bearing: angleDelta(yawTo({ x: 0, y: 0, z: 0 }, fwd), yawTo(c.pos, to)), far: far / 36, bark: this.bark?.en ?? '', barkPa: this.bark?.pa ?? '', speed: Math.abs(c.speed) / 15 };
  }
  hint = '';
  private pick(f: Fare) { this.s.p.sfx('door', this.cab.pos); this.bumps0 = this.cab.bumps; this.s.p.dialogue.start(f.board(this), null, () => { this.riding = true; this.n = 0; this.list = f.barks(this); this.d0 = Math.hypot(f.to.x - this.cab.pos.x, f.to.z - this.cab.pos.z); }); }
  private drop(f: Fare) {
    const s = this.s;
    this.bark = null;
    this.tip = f.pay;
    s.p.dialogue.start(f.alight(this), null, () => {
      this.riding = false;
      this.onDrop?.();
      this.onDrop = undefined;
      if (this.tip > 0) { s.add('cash', this.tip); s.p.sfx('coin'); }
      s.add('fares', 1);
      s.set('fare', ++this.i);
      this.tire(0.09 + Math.min(0.08, this.rough * 0.02));
      // The stage saves the completed shift and its next beat in one transition.
      if (this.i >= this.fares.length) { this.end(s); s.mode = null; this.done(); }
      else s.p.saveQuiet?.();
    });
  }
  end(s: Stage) { this.cab.wish = null; s.p.player.view!.hidden = false; s.p.panel = null; s.p.camera.clearShot(); s.p.player.release(); }
}
