import { Btn, InputFrame } from '@engine/input/input';
import type { Actor } from '@engine/core/actor';

export type Mood = 'calm' | 'glad' | 'sad' | 'stern' | 'shy' | 'tired' | 'awe';
export interface Choice { label: string; to?: Line[]; do?: () => void; /** Gurmukhi. */ pa?: string; /** Shown but closed, with the reason. */ shut?: string }
export interface Line {
  /** Optional stage directions, in world coordinates. Do not affect dialogue timing. */
  insert?: import('@engine/core/math').Vec3;
  cot?: import('@engine/core/math').Vec3;
  focus?: 'garland' | 'reading' | 'desk' | 'palms' | 'ticket' | 'parting' | 'cap' | 'phone' | 'together' | 'shore' | 'dawn';
  who?: string; text: string; choices?: Choice[]; do?: () => void; clip?: string; /** The same line in Gurmukhi, which is what is being spoken. */ pa?: string; /** Portrait id, when the name alone does not say. */ face?: string; mood?: Mood }
/** Message box state machine: reveal → wait → next / choose → close. UI only mirrors `view`. */
export class DialogueRunner {
  private lines: Line[] = []; private i = 0; private done: (() => void) | null = null;
  /** Local visual clock. It restarts even if a choice reuses a Line object. */
  lineTicks = 0;
  shown = 0; choice = 0; private stickHeld = false; speaker: Actor<any> | null = null; ticks = 0;
  get open() { return this.lines.length > 0; }
  get line(): Line | null { return this.lines[this.i] ?? null; }
  get complete() { return !!this.line && this.shown >= this.line.text.length; }
  start(lines: Line[], speaker: Actor<any> | null = null, done: (() => void) | null = null) { this.lines = lines; this.i = 0; this.lineTicks = this.shown = 0; this.choice = 0; this.speaker = speaker; this.done = done; this.ticks = 0; lines[0]?.do?.(); }
  tick(inp: InputFrame, sfx: (id: string) => void) {
    const l = this.line; if (!l) return; this.ticks++; this.lineTicks++;
    const go = inp.pressed & (Btn.Action | Btn.Attack);
    if (!this.complete) { if (go && this.ticks > 3) this.shown = l.text.length; else { this.shown = Math.min(l.text.length, this.shown + 2.4); if (this.ticks % 2 === 0) sfx('ui.text'); } return; }
    if (l.choices) { const y = Math.abs(inp.y) > 0.5 ? Math.sign(inp.y) : 0; if (y && !this.stickHeld) { this.choice = (this.choice - y + l.choices.length) % l.choices.length; sfx('ui.move'); } this.stickHeld = !!y; }
    if (!go) return; sfx('ui.ok');
    if (l.choices) { const c = l.choices[this.choice]; if (c.shut) { sfx('locked'); return; } this.choice = 0; c.do?.(); if (c.to?.length) { this.lines = c.to; this.i = 0; this.lineTicks = this.shown = 0; this.lines[0].do?.(); return; } this.close(); return; }
    if (this.i + 1 < this.lines.length) { this.i++; this.lineTicks = this.shown = 0; this.line!.do?.(); } else this.close();
  }
  pick(i: number) { if (this.line?.choices && this.complete) this.choice = i; }
  close() { const d = this.done; this.lines = []; this.done = null; this.speaker = null; d?.(); }
}
