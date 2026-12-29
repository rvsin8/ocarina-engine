import { create } from 'zustand';
import type { QualityId } from '@engine/rendering/quality';
import type { Panel } from '@gameplay/papa/panel';

export type Screen = 'boot' | 'title' | 'slots' | 'play' | 'pause' | 'dead' | 'victory' | 'error';
export interface Settings { quality: QualityId | 'auto'; sensitivity: number; invertY: boolean; lockMode: 'switch' | 'hold'; music: number; sfx: number; assist: 0 | 1 | 2; /** Which lines are written under what is said. */ subs: 'both' | 'en' | 'pa'; text: 'm' | 'l'; touch: 'auto' | 'on' | 'off'; calm: boolean }
export const DEFAULTS: Settings = { quality: 'auto', sensitivity: 1, invertY: false, lockMode: 'switch', music: 0.55, sfx: 0.8, assist: 1, subs: 'both', text: 'm', touch: 'auto', calm: false };
export interface Hud {
  health: number; maxHealth: number; coins: number; snacks: number; heartBits: number; keys: number; bossKey: boolean; item: string | null; items: string; prompt: string; armed: boolean; objective: string; scene: string; device: 'kbm' | 'pad'; boss: number; cinematic: boolean; /** The campaign, rather than the old tale. */ story: boolean; panel: Panel | null; riding: boolean; /** One line of help, only while it is needed. */ teach: import('./teach').Lesson;
}
export interface Talk { who: string; text: string; pa: string; face: string; shown: number; done: boolean; choices: { label: string; pa: string; shut: string }[]; choice: number }
export interface Toast { id: number; text: string; sub?: string; icon?: string }
interface UI {
  screen: Screen; hud: Hud; talk: Talk | null; toasts: Toast[]; banner: { id: number; text: string } | null; settings: Settings; debug: boolean; error: string; quality: QualityId; loading: number; loadStatus: string; slot: number; touch: boolean;
  set: (p: Partial<UI>) => void;
}
export const EMPTY_HUD: Hud = { health: 16, maxHealth: 16, coins: 0, snacks: 0, heartBits: 0, keys: 0, bossKey: false, item: null, items: '', prompt: '', armed: false, objective: '', scene: '', device: 'kbm', boss: -1, cinematic: false, story: false, panel: null, riding: false, teach: '' };
const KEY = 'ocarina-engine/settings';
// Restore known choices independently. A damaged volume must not disable audio or startup.
export function restoreSettings(raw: unknown, calm: boolean): Settings {
  const s = { ...DEFAULTS, calm };
  if (!raw || typeof raw !== 'object') return s;
  const fields = raw as Record<string, unknown>;
  const choices: Partial<Record<keyof Settings, readonly unknown[]>> = {
    quality: ['auto', 'low', 'medium', 'high', 'ultra'], lockMode: ['switch', 'hold'], assist: [0, 1, 2],
    subs: ['both', 'en', 'pa'], text: ['m', 'l'], touch: ['auto', 'on', 'off'],
    invertY: [true, false], calm: [true, false],
  };
  for (const [key, allowed] of Object.entries(choices)) {
    if (allowed.includes(fields[key])) Object.assign(s, { [key]: fields[key] });
  }
  for (const key of ['music', 'sfx', 'sensitivity'] as const) {
    const n = fields[key], [min, max] = key === 'sensitivity' ? [0.3, 2.5] : [0, 1];
    if (typeof n === 'number' && n >= min && n <= max) s[key] = n;
  }
  return s;
}
export function loadSettings(): Settings {
  const calm = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  try { return restoreSettings(JSON.parse(localStorage.getItem(KEY) ?? '{}'), calm); }
  catch { return { ...DEFAULTS, calm }; }
}
export const saveSettings = (s: Settings) => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* private mode: settings last for this visit */ } };
/** Mirror of what the interface shows. The simulation never reads it. */
export const useUI = create<UI>((set) => ({ screen: 'boot', hud: EMPTY_HUD, talk: null, toasts: [], banner: null, settings: DEFAULTS, debug: false, error: '', quality: 'high', loading: 0, loadStatus: 'Preparing the scene…', slot: 0, touch: false, set }));
