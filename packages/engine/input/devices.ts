import { Btn, InputLatch } from './input';

export interface DeviceSettings { mouseSensitivity: number; invertY: boolean; padLook: number }

const KEYS: Record<string, number> = {
  Space: Btn.Action, KeyE: Btn.Action, KeyJ: Btn.Attack, KeyK: Btn.Guard, KeyQ: Btn.Target, KeyL: Btn.Target,
  KeyF: Btn.Item, KeyR: Btn.NextItem, KeyC: Btn.Recenter, KeyH: Btn.Snack,
};
const MOUSE: Record<number, number> = { 0: Btn.Attack, 1: Btn.Target, 2: Btn.Guard };
/** W3C "standard" gamepad layout. */
const PAD: [number, number][] = [[0, Btn.Action], [2, Btn.Attack], [3, Btn.Item], [5, Btn.Guard], [7, Btn.Guard], [4, Btn.Target], [6, Btn.Target], [12, Btn.NextItem], [11, Btn.Recenter], [13, Btn.Snack]];

/** Keyboard + mouse + gamepad → InputLatch. Adding a touch layer only means another writer to the latch. */
export class DeviceInput {
  private keys = new Set<string>();
  private padDown = 0;
  private off: (() => void)[] = [];
  /** Which prompt glyphs the HUD should show. */
  lastDevice: 'kbm' | 'pad' = 'kbm';
  constructor(readonly latch: InputLatch, private el: HTMLElement, public settings: DeviceSettings, private enabled: () => boolean) {
    const on = <K extends keyof WindowEventMap>(t: EventTarget, k: K, f: (e: WindowEventMap[K]) => void, o?: AddEventListenerOptions) => {
      t.addEventListener(k, f as EventListener, o); this.off.push(() => t.removeEventListener(k, f as EventListener, o));
    };
    on(window, 'keydown', (e) => {
      if (!this.enabled() || e.repeat || e.metaKey) return;
      this.keys.add(e.code); this.lastDevice = 'kbm';
      if (KEYS[e.code]) { latch.setButton(KEYS[e.code], true); e.preventDefault(); }
      this.stick();
    });
    on(window, 'keyup', (e) => { this.keys.delete(e.code); if (KEYS[e.code]) latch.setButton(KEYS[e.code], false); this.stick(); });
    on(window, 'blur', () => this.release());
    on(el, 'mousedown', (e) => {
      if (!this.enabled()) return;
      this.lastDevice = 'kbm';
      if (document.pointerLockElement !== el) { try { void Promise.resolve(el.requestPointerLock()).catch(() => {}); } catch { /* embedded pages may forbid it */ } }
      if (MOUSE[e.button]) { latch.setButton(MOUSE[e.button], true); e.preventDefault(); }
    });
    on(window, 'mouseup', (e) => { if (MOUSE[e.button]) latch.setButton(MOUSE[e.button], false); });
    on(el, 'contextmenu', (e) => e.preventDefault());
    on(window, 'mousemove', (e) => {
      if (!this.enabled() || (document.pointerLockElement !== el && !(e.buttons & 7))) return;
      const s = 0.0022 * this.settings.mouseSensitivity;
      latch.look(-e.movementX * s, e.movementY * s * (this.settings.invertY ? -1 : 1));
    });
  }
  private stick() {
    const k = this.keys, a = (c: string[]) => (c.some((x) => k.has(x)) ? 1 : 0);
    let x = a(['KeyD', 'ArrowRight']) - a(['KeyA', 'ArrowLeft']), y = a(['KeyW', 'ArrowUp']) - a(['KeyS', 'ArrowDown']);
    const m = Math.hypot(x, y);
    if (m > 0) { const g = (k.has('ShiftLeft') || k.has('ShiftRight') ? 0.62 : 1) / m; x *= g; y *= g; }
    this.latch.stickX = x; this.latch.stickY = y;
  }
  /** Poll once per rendered frame. */
  poll(dt: number) {
    const pad = typeof navigator !== 'undefined' && navigator.getGamepads ? [...navigator.getGamepads()].find((p) => p && p.connected && p.mapping === 'standard') : null;
    if (!pad) return;
    const [lx = 0, ly = 0, rx = 0, ry = 0] = pad.axes;
    const dz = (a: number, b: number) => { const m = Math.hypot(a, b); return m < 0.18 ? [0, 0] : [a / m * Math.min(1, (m - 0.18) / 0.74), b / m * Math.min(1, (m - 0.18) / 0.74)]; };
    const [sx, sy] = dz(lx, ly), [cx, cy] = dz(rx, ry);
    let bits = 0;
    for (const [i, b] of PAD) if (pad.buttons[i]?.pressed) bits |= b;
    if (sx || sy || cx || cy || bits) this.lastDevice = 'pad';
    if (this.lastDevice !== 'pad' || !this.enabled()) return;
    this.latch.stickX = sx; this.latch.stickY = -sy;
    for (const [, b] of PAD) { const now = !!(bits & b), was = !!(this.padDown & b); if (now !== was) this.latch.setButton(b, now); }
    this.padDown = bits;
    const s = this.settings.padLook * dt;
    this.latch.look(-cx * s * 3, cy * s * 2 * (this.settings.invertY ? -1 : 1));
  }
  release() { this.keys.clear(); this.latch.clear(); this.padDown = 0; }
  dispose() { this.off.forEach((f) => f()); this.off = []; }
}
