import { useEffect } from 'react';
import { useUI } from '@web/lib/store';

/** Keep navigation inside the foremost menu, including an enlarged album print. */
export function useMenuKeys() {
  useEffect(() => {
    const menu = () => !['play', 'boot'].includes(useUI.getState().screen);
    const area = () => document.querySelector<HTMLElement>('dialog[open], .photographs, .papa-fail') ?? document.querySelector<HTMLElement>('.app');
    const primary = () => area()?.querySelector<HTMLElement>('button.go:not(:disabled)') ?? area()?.querySelector<HTMLElement>('button:not(:disabled)');
    const back = () => area()?.querySelector<HTMLElement>('[data-back]');
    const move = (dx: number, dy: number) => {
      const root = area();
      if (!root) return;
      const list = [...root.querySelectorAll<HTMLElement>('button:not(:disabled), input, summary')].filter((e) => e.offsetParent);
      const cur = document.activeElement as HTMLElement;
      if (!list.includes(cur)) { primary()?.focus(); return; }
      const a = cur.getBoundingClientRect(), cx = a.x + a.width / 2, cy = a.y + a.height / 2;
      let best: HTMLElement | null = null, score = Infinity;
      for (const e of list) {
        if (e === cur) continue;
        const r = e.getBoundingClientRect(), x = r.x + r.width / 2 - cx, y = r.y + r.height / 2 - cy;
        const along = x * dx + y * dy, off = Math.abs(x * dy) + Math.abs(y * dx);
        if (along < 4) continue;
        const s = along + off * 2.2;
        if (s < score) { score = s; best = e; }
      }
      best?.focus();
      best?.scrollIntoView({ block: 'nearest' });
    };
    const key = (e: KeyboardEvent) => {
      if (!menu() || e.defaultPrevented) return;
      if (e.key === 'Escape' && back()) { e.preventDefault(); back()?.click(); return; }
      const d = ({ ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] } as Record<string, [number, number]>)[e.key];
      if (!d || (document.activeElement?.tagName === 'INPUT' && d[0])) return;
      e.preventDefault();
      move(d[0], d[1]);
    };
    let was = 0, raf = 0;
    const pad = () => {
      raf = requestAnimationFrame(pad);
      const p = navigator.getGamepads?.().find((x) => x?.connected && x.mapping === 'standard');
      if (!p) { was = 0; return; }
      let b = 0;
      [0, 1, 9, 12, 13, 14, 15].forEach((i, k) => { if (p.buttons[i]?.pressed) b |= 1 << k; });
      if (p.axes[1] < -0.6) b |= 8;
      if (p.axes[1] > 0.6) b |= 16;
      if (p.axes[0] < -0.6) b |= 32;
      if (p.axes[0] > 0.6) b |= 64;
      const n = b & ~was;
      was = b;
      if (!n) return;
      if (n & 4 || (n & 2 && menu())) {
        if (back()) back()?.click();
        else window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape', key: 'Escape' }));
        return;
      }
      if (!menu()) return;
      if (n & 8) move(0, -1);
      if (n & 16) move(0, 1);
      if (n & 32) move(-1, 0);
      if (n & 64) move(1, 0);
      if (n & 1) {
        const active = document.activeElement;
        if (active instanceof HTMLElement && active.matches('button, summary') && area()?.contains(active)) active.click();
        else if (active === document.body) primary()?.click();
      }
    };
    raf = requestAnimationFrame(pad);
    window.addEventListener('keydown', key);
    return () => { window.removeEventListener('keydown', key); cancelAnimationFrame(raf); };
  }, []);
}
