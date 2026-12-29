import type { SaveData } from './inventory/save';
import type { Play } from './context';

/** Story bits live beside the per-scene flags under one shared key, so any scene can read them. */
export const quest = {
  has: (s: SaveData, f: string) => s.flags.quest?.includes(f) ?? false,
  set: (s: SaveData, f: string) => { const l = (s.flags.quest ??= []); if (!l.includes(f)) l.push(f); },
};
const inScene = (s: SaveData, scene: string, f: string) => s.flags[scene]?.includes(f) ?? false;
/** Set by the campaign so this file need not know its chapters. */
export const told: { goal: ((s: SaveData) => string | null) | null } = { goal: null };
export function objective(s: SaveData): string {
  // A dynamic objective can be empty until the stage is ready. Keep the
  // prompt blank during that transition instead of sending players to the Cove.
  const goal = s.papa && told.goal?.(s);
  if (goal || (s.papa && s.scene.startsWith('k-'))) return goal ?? '';
  if (s.scene.startsWith('gate-')) return 'Who Held the Gate?   ·   C / R3 for checkpoint or return to portrait';
  if (s.won) return 'The ember is home. Enjoy the festival.';
  if (!quest.has(s, 'started')) return 'Ask the host beside the Great Lantern what went wrong.';
  const a = inScene(s, 'field', 'sunA'), b = inScene(s, 'field', 'sunB');
  if (!quest.has(s, 'field')) return 'Take the north gate out to Amber Downs.';
  if (!a || !b) return `Wake the two sun crystals on the Downs (${Number(a) + Number(b)} of 2).`;
  if (!quest.has(s, 'hollow')) return 'The stone door in the northern cliff is open. Enter the Hollow.';
  if (!s.items.includes('disc')) return 'Explore the Hollow. Something useful is locked away in the east.';
  if (!s.bossKey.hollow) return 'Cross the chasm and find the Sun Key.';
  return 'Open the sun door and face what took the ember.';
}
/** Award a heart fragment outside a chest. */
export function toast(p: Play, text: string, sub?: string, icon?: string) { p.events.push({ t: 'toast', text, sub, icon }); }
