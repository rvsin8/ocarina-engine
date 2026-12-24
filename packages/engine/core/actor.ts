import { Vec3, clone, copy, v3 } from './math';
import type { Animator } from '../animation/animator';

/** Update order, and the granularity at which cutscenes and dialogue can freeze the world. */
export const Cat = { Mover: 0, Switch: 1, Player: 2, Npc: 3, Enemy: 4, Prop: 5, Pickup: 6, Projectile: 7, Boss: 8, Door: 9, Chest: 10, Trigger: 11 } as const;
export type Category = (typeof Cat)[keyof typeof Cat];

/** How far an actor can be noticed from, and the distance at which an existing lock snaps. */
export const FocusRange = { near: [90, 170], talk: [180, 260], mid: [300, 480], foe: [380, 620], boss: [1000, 1500] } as const;
export interface Focus { range: keyof typeof FocusRange; hostile: boolean; /** Height of the reticle above pos. */ height: number }

/** Something the action button can do right now. Actors volunteer offers; the player takes the best one. */
export interface Offer { label: string; priority: number; run: () => void }

/** What a renderer needs. The simulation never references a mesh. */
export interface View {
  model: string;
  animator?: Animator;
  scale?: number;
  /** Named numeric channels a view may read (open amount, glow, tint…). */
  ch: Record<string, number>;
  prevCh: Record<string, number>;
  tag?: Record<string, string>;
  hidden?: boolean;
}

let nextId = 1;
export abstract class Actor<Ctx = unknown> {
  readonly id = nextId++;
  abstract readonly type: string;
  abstract readonly cat: Category;
  pos: Vec3; prevPos: Vec3; home: Vec3;
  yaw = 0; prevYaw = 0;
  speed = 0; moveYaw = 0; vy = 0;
  grounded = true;
  dead = false;
  /** Distance to the player, refreshed every tick. */
  toPlayer = Infinity;
  focus: Focus | null = null;
  view: View | null = null;
  /** Head tracking, radians relative to the body. */
  look = { yaw: 0, pitch: 0 }; prevLook = { yaw: 0, pitch: 0 };
  /** Updates even when far from the player. */
  always = false;
  constructor(pos: Vec3, yaw = 0) { this.pos = clone(pos); this.prevPos = clone(pos); this.home = clone(pos); this.yaw = this.prevYaw = this.moveYaw = yaw; }
  beginTick() { copy(this.prevPos, this.pos); this.prevYaw = this.yaw; this.prevLook.yaw = this.look.yaw; this.prevLook.pitch = this.look.pitch; if (this.view) Object.assign(this.view.prevCh, this.view.ch); }
  /** Jump without interpolation smear. */
  teleport(p: Vec3, yaw = this.yaw) { copy(this.pos, p); copy(this.prevPos, p); this.yaw = this.prevYaw = this.moveYaw = yaw; }
  abstract update(ctx: Ctx): void;
  /** Called while the category is frozen, for idle animation only. */
  frozen?(ctx: Ctx): void;
  offer?(ctx: Ctx): Offer | null;
  get focusPoint(): Vec3 { return { x: this.pos.x, y: this.pos.y + (this.focus?.height ?? 40), z: this.pos.z }; }
  dispose?(ctx: Ctx): void;
  /** Short state label for the debug overlay. */
  get debug(): string { return ''; }
}
export const makeView = (model: string, o: Partial<View> = {}): View => ({ model, ch: {}, prevCh: {}, ...o, ...(o.ch ? { prevCh: { ...o.ch } } : {}) });

export class ActorManager<Ctx> {
  private lists: Actor<Ctx>[][] = Array.from({ length: 12 }, () => []);
  private incoming: Actor<Ctx>[] = [];
  frozen = new Set<Category>();
  /** Actors farther than this sleep (unless `always`). */
  activeRadius = 1900;
  add<T extends Actor<Ctx>>(a: T): T { this.incoming.push(a); return a; }
  private flush() { for (const a of this.incoming) this.lists[a.cat].push(a); this.incoming = []; }
  *all(): Iterable<Actor<Ctx>> { for (const l of this.lists) yield* l; yield* this.incoming; }
  in(cat: Category): readonly Actor<Ctx>[] { return this.lists[cat]; }
  find(pred: (a: Actor<Ctx>) => boolean) { for (const a of this.all()) if (!a.dead && pred(a)) return a; return null; }
  update(ctx: Ctx, focus: Vec3 = v3()) {
    this.flush();
    for (let c = 0; c < this.lists.length; c++) {
      for (const a of this.lists[c]) {
        a.beginTick();
        a.toPlayer = Math.hypot(a.pos.x - focus.x, a.pos.y - focus.y, a.pos.z - focus.z);
        if (a.dead) continue;
        if (this.frozen.has(c as Category)) { a.frozen?.(ctx); continue; }
        if (a.always || a.toPlayer < this.activeRadius) a.update(ctx);
      }
      if (this.lists[c].some((a) => a.dead)) this.lists[c] = this.lists[c].filter((a) => { if (a.dead) a.dispose?.(ctx); return !a.dead; });
    }
    this.flush();
  }
  clear(ctx: Ctx) { for (const a of this.all()) a.dispose?.(ctx); this.lists = this.lists.map(() => []); this.incoming = []; this.frozen.clear(); }
}
