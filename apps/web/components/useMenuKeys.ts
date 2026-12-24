import { useEffect } from 'react';
import { useUI } from '@web/lib/store';
/** Arrow keys and a gamepad move focus between buttons whenever a menu is up. */
export function useMenuKeys() {
  useEffect(() => {
    const menu = () => !['play', 'boot', 'error'].includes(useUI.getState().screen);
    const move = (dx: number, dy: number) => { const list = [...document.querySelectorAll<HTMLElement>('.app button:not(:disabled), .app input')].filter((e) => e.offsetParent), cur = document.activeElement as HTMLElement; if (!list.includes(cur)) { (document.querySelector<HTMLElement>('.app button.go') ?? list[0])?.focus(); return; } const a = cur.getBoundingClientRect(), cx = a.x + a.width / 2, cy = a.y + a.height / 2; let best: HTMLElement | null = null, score = 1e9; for (const e of list) { if (e === cur) continue; const r = e.getBoundingClientRect(), x = r.x + r.width / 2 - cx, y = r.y + r.height / 2 - cy, along = x * dx + y * dy, off = Math.abs(x * dy) + Math.abs(y * dx); if (along < 4) continue; const s = along + off * 2.2; if (s < score) { score = s; best = e; } } best?.focus(); best?.scrollIntoView({ block: 'nearest' }); };
    const key = (e: KeyboardEvent) => { const d = ({ ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] } as Record<string, [number, number]>)[e.key]; if (!d || !menu() || (document.activeElement?.tagName === 'INPUT' && d[0])) return; e.preventDefault(); move(...d); };
    let was = 0, raf = 0; const pad = () => { raf = requestAnimationFrame(pad); const p = navigator.getGamepads?.().find((x) => x?.connected && x.mapping === 'standard'); if (!p) return; let b = 0; [0, 1, 9, 12, 13, 14, 15].forEach((i, k) => { if (p.buttons[i]?.pressed) b |= 1 << k; }); if (p.axes[1] < -0.6) b |= 8; if (p.axes[1] > 0.6) b |= 16; if (p.axes[0] < -0.6) b |= 32; if (p.axes[0] > 0.6) b |= 64; const n = b & ~was; was = b; if (n & 4) window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape' })); if (!menu()) return; if (n & 8) move(0, -1); if (n & 16) move(0, 1); if (n & 32) move(-1, 0); if (n & 64) move(1, 0); if (n & 1) (document.activeElement as HTMLElement | null)?.click(); }; raf = requestAnimationFrame(pad);
    window.addEventListener('keydown', key); return () => { window.removeEventListener('keydown', key); cancelAnimationFrame(raf); };
  }, []);
}
