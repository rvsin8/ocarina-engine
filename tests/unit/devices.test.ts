import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DeviceInput } from '@engine/input/devices';
import { Btn, InputLatch } from '@engine/input/input';

describe('device input', () => {
  let win: EventTarget, canvas: EventTarget, latch: InputLatch, input: DeviceInput;
  let pads: { connected: boolean; mapping: string; axes: number[]; buttons: { pressed: boolean }[] }[];
  const fire = (target: EventTarget, type: string, props: Record<string, unknown> = {}) =>
    target.dispatchEvent(Object.assign(new Event(type, { cancelable: true }), props));
  const key = (type: string, code: string) => fire(win, type, { code, repeat: false, metaKey: false });
  const pad = () => ({ connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 14 }, () => ({ pressed: false })) });

  beforeEach(() => {
    win = new EventTarget(); canvas = new EventTarget(); pads = []; latch = new InputLatch();
    vi.stubGlobal('window', win);
    vi.stubGlobal('document', { pointerLockElement: canvas });
    vi.stubGlobal('navigator', { getGamepads: () => pads });
    input = new DeviceInput(latch, canvas as HTMLElement, { mouseSensitivity: 1, invertY: false, padLook: 1 }, () => true);
  });
  afterEach(() => { input.dispose(); vi.unstubAllGlobals(); });

  it('keeps an action held until every keyboard and mouse binding is released', () => {
    key('keydown', 'KeyJ'); fire(canvas, 'mousedown', { button: 0 }); latch.consume();
    key('keyup', 'KeyJ'); expect(latch.consume().held & Btn.Attack).toBeTruthy();
    fire(win, 'mouseup', { button: 0 }); expect(latch.consume().released & Btn.Attack).toBeTruthy();
    key('keydown', 'Space'); key('keydown', 'KeyE'); latch.consume();
    key('keyup', 'Space'); expect(latch.consume().held & Btn.Action).toBeTruthy();
    key('keyup', 'KeyE'); expect(latch.consume().released & Btn.Action).toBeTruthy();
  });

  it('releases disconnected controller input and restores held keyboard movement', () => {
    key('keydown', 'KeyW'); const p = pad(); p.axes[0] = 1; p.buttons[5].pressed = true; pads = [p];
    input.poll(0.016); expect(latch.consume()).toMatchObject({ x: 1, held: Btn.Guard });
    pads = []; input.poll(0.016);
    expect(latch.consume()).toMatchObject({ x: 0, y: 1, held: 0, released: Btn.Guard });
  });

  it('preserves shared actions across controller and keyboard changes', () => {
    const p = pad(); p.buttons[5].pressed = p.buttons[7].pressed = true; pads = [p];
    input.poll(0.016); latch.consume(); key('keydown', 'KeyK');
    p.buttons[5].pressed = p.buttons[7].pressed = false; input.poll(0.016);
    expect(latch.consume().held & Btn.Guard).toBeTruthy();
    key('keyup', 'KeyK'); expect(latch.consume().released & Btn.Guard).toBeTruthy();
  });

  it('clears all physical sources on blur', () => {
    key('keydown', 'KeyJ'); fire(canvas, 'mousedown', { button: 0 }); fire(win, 'blur');
    expect(latch.consume().held).toBe(0);
    key('keydown', 'KeyJ'); expect(latch.consume().pressed & Btn.Attack).toBeTruthy();
    key('keyup', 'KeyJ'); expect(latch.consume().released & Btn.Attack).toBeTruthy();
  });
});
