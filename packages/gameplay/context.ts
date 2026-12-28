import type { Actor, ActorManager } from '@engine/core/actor';
import type { EventQueue } from '@engine/core/events';
import type { Rng } from '@engine/core/rng';
import type { InputFrame } from '@engine/input/input';
import type { CollisionWorld } from '@engine/physics/collision-world';
import type { HitSystem } from '@engine/physics/hit';
import type { CameraController } from '@engine/camera/camera';
import type { Player } from './player/player';
import type { SaveData } from './inventory/save';
import type { DialogueRunner } from './interactions/dialogue';
import type { Panel } from './papa/panel';

export type PlayActor = Actor<Play>;
/** Everything an actor may touch during its update. */
export interface Play {
  tick: number;
  input: InputFrame;
  col: CollisionWorld;
  hits: HitSystem;
  events: EventQueue;
  rng: Rng;
  actors: ActorManager<Play>;
  player: Player;
  camera: CameraController;
  save: SaveData;
  dialogue: DialogueRunner;
  sceneId: string;
  /** Per-scene persistent bits: switches, chests, clears, pickups. */
  flag(name: string): boolean;
  setFlag(name: string, on?: boolean): void;
  /** Bits that reset when leaving the scene. */
  temp: Set<string>;
  goTo(scene: string, spawn?: string): void;
  saveQuiet?(): void;
  /** What a scene wants drawn over the picture: a bout, a clock, a page. */
  panel?: Panel | null; /** What the button does while something else has the controls. */ hint?: string | null;
  /** Change the tune inside a scene. */ music?(id: string): void;
  sfx(id: string, pos?: { x: number; y: number; z: number }, gain?: number, pitch?: number): void;
  fx(id: string, pos: { x: number; y: number; z: number }, o?: { yaw?: number; scale?: number; color?: string }): void;
}
