import { Papa, freshPapa, repairPapa } from '../papa/state';
/**
 * Persistent progress. Like the reference: per-scene bit sets for what has been opened, cleared or
 * collected, plus a checksummed main copy and a backup that is only trusted when the main copy fails.
 */
export type ItemId = 'disc' | 'lantern';
export interface SaveData {
  /** Completed walks between canal gates, discarded on leaving the portrait. */
  gateWalks?: number[][];
  /** The Last Light of Karwal. Absent in journeys begun before it, which carry on exactly as they were. */
  papa?: Papa;
  v: 3; hero: string; scene: string; spawn: string;
  health: number; maxHealth: number; coins: number; heartBits: number;
  items: ItemId[]; equipped: ItemId | null; snacks: number;
  keys: Record<string, number>; bossKey: Record<string, boolean>;
  flags: Record<string, string[]>;
  met: string[]; ticks: number; won: boolean;
}
/** The one person you play as. */
export const HERO = 'orange-turban-elder';
export const newSave = (): SaveData => ({ v: 3, hero: HERO, scene: 'village', spawn: 'start', health: 16, maxHealth: 16, coins: 0, heartBits: 0, items: [], equipped: null, snacks: 1, keys: {}, bossKey: {}, flags: {}, met: [], ticks: 0, won: false });

/** A new journey starts in Karwal. The Hollow, the Cove and everything in them wait inside it as Papa's winter tale. */
export const newCampaign = (): SaveData => ({ ...newSave(), scene: 'k-lohri', spawn: 'arrive', papa: freshPapa() });

export interface KV { getItem(k: string): string | null; setItem(k: string, v: string): void; removeItem(k: string): void }
export class MemoryStore implements KV { m = new Map<string, string>(); getItem(k: string) { return this.m.get(k) ?? null; } setItem(k: string, v: string) { this.m.set(k, v); } removeItem(k: string) { this.m.delete(k); } }

export function checksum(s: string): string { let a = 0x811c9dc5; for (let i = 0; i < s.length; i++) { a ^= s.charCodeAt(i); a = Math.imul(a, 0x01000193); } return (a >>> 0).toString(16).padStart(8, '0'); }
const KEY = (slot: number, copy: 'a' | 'b') => `ocarina-engine/save/${slot}/${copy}`;

const RECENT = 'ocarina-engine/save/recent';
export type SlotState = 'empty' | 'ready' | 'damaged' | 'unavailable';
export type SaveProblem = 'changed' | 'storage' | 'backup';
type Pair = { a: string | null; b: string | null };

// A checksum only tells us that the bytes agree. A partial record from an
// older build must still be safe for the inventory, HUD and scene builder.
function decode(rec: string | null): SaveData | 'incompatible' | null {
  if (!rec || checksum(rec.slice(8)) !== rec.slice(0, 8)) return null;
  try {
    const d = JSON.parse(rec.slice(8)) as SaveData;
    if (d?.v > 3 || (d?.v === 3 && d.papa?.v && d.papa.v > 1)) return 'incompatible';
    if (d?.v !== 3 || typeof d.scene !== 'string' || (d.papa !== undefined &&
        (!d.papa || typeof d.papa !== 'object' || Array.isArray(d.papa)))) return null;
    const s = { ...newSave(), ...d, hero: HERO };
    const strings = (v: unknown) => Array.isArray(v) && v.every((item) => typeof item === 'string');
    const record = (v: unknown) => !!v && typeof v === 'object' && !Array.isArray(v);
    if (![s.scene, s.spawn].every((v) => typeof v === 'string' && !Object.hasOwn(Object.prototype, v))) return null;
    if (![s.ticks, s.health, s.maxHealth, s.coins, s.heartBits, s.snacks].every(Number.isFinite) ||
        s.maxHealth < 4 || s.maxHealth > 400 || !strings(s.items) || !strings(s.met) ||
        !record(s.flags) || !Object.values(s.flags).every(strings) || !record(s.keys) || !record(s.bossKey)) return null;
    if (s.gateWalks !== undefined && (!Array.isArray(s.gateWalks) ||
        !s.gateWalks.every((t) => Array.isArray(t) && t.length % 5 === 0 && t.every(Number.isFinite)))) return null;
    if ((s.scene === 'gate-wall' || s.scene === 'gate-light') && !/^(start|[0-5])$/.test(s.spawn)) return null;
    const papa = repairPapa(d.papa);
    if (papa) s.papa = papa;
    else delete s.papa;
    return s;
  } catch { return null; }
}

export class SaveStore {
  // Keep the exact copies we opened. Another tab can play or erase a slot
  // while this one is asleep. Its next pagehide must not undo that work.
  private opened = new Map<number, Pair>();
  private states = new Map<number, SlotState>();
  problem: SaveProblem | null = null;
  onProblem?: (problem: SaveProblem) => void;
  constructor(private kv: KV, readonly sessionOnly = false) {}

  private report(problem: SaveProblem | null) {
    if (this.problem === problem) return;
    this.problem = problem;
    if (problem) this.onProblem?.(problem);
  }
  state(slot: number): SlotState { return this.states.get(slot) ?? 'unavailable'; }
  private check(slot: number): 'changed' | 'storage' | null {
    if (this.states.get(slot) === 'unavailable') return 'storage';
    const old = this.opened.get(slot);
    try {
      if (old && (old.a !== this.kv.getItem(KEY(slot, 'a')) || old.b !== this.kv.getItem(KEY(slot, 'b')))) return 'changed';
    } catch { return 'storage'; }
    return null;
  }
  unchanged(slot: number) { return this.check(slot) === null; }

  // Keep menu order outside the v3 payload. Old saves still open without this key.
  private recent(): number[] {
    try {
      const list: unknown = JSON.parse(this.kv.getItem(RECENT) ?? '[]');
      return Array.isArray(list) ? list.filter((i) => Number.isSafeInteger(i) && i >= 0) : [];
    } catch { return []; }
  }
  latest(slots: (SaveData | null)[]): number {
    const recent = this.recent().find((i) => slots[i]);
    if (recent !== undefined) return recent;
    // Legacy saves have no write times. Preserve their former default until the first write.
    return slots.reduce((best, s, i) => s && (best < 0 || s.ticks > slots[best]!.ticks) ? i : best, -1);
  }
  write(slot: number, d: SaveData): boolean {
    const issue = this.check(slot);
    if (issue || this.states.get(slot) === 'damaged') { this.report(issue ?? 'changed'); return false; }
    const body = JSON.stringify(d), rec = checksum(body) + body;
    let backup: string | null;
    try {
      backup = this.kv.getItem(KEY(slot, 'b'));
      this.kv.setItem(KEY(slot, 'a'), rec);
    } catch { this.report('storage'); return false; }
    // The primary write is the commit point. If the second copy no longer
    // fits, retain the previous backup and tell the player what happened.
    try { this.kv.setItem(KEY(slot, 'b'), rec); backup = rec; }
    catch { /* still have a valid primary */ }
    this.opened.set(slot, { a: rec, b: backup });
    this.states.set(slot, 'ready');
    try {
      const list = this.recent();
      if (list[0] !== slot) this.kv.setItem(RECENT, JSON.stringify([slot, ...list.filter((i) => i !== slot)]));
    } catch { /* The checkpoint is durable even if there is no room for menu metadata. */ }
    this.report(backup === rec ? null : 'backup');
    return true;
  }
  read(slot: number): SaveData | null {
    this.opened.delete(slot);
    const pair: Pair = { a: null, b: null };
    let blocked = false;
    for (const c of ['a', 'b'] as const) {
      try { pair[c] = this.kv.getItem(KEY(slot, c)); }
      catch { blocked = true; }
    }
    const main = decode(pair.a), save = main ?? decode(pair.b);
    if (save === 'incompatible') {
      // A newer build may have moved on. Never repair it with an older copy.
      if (!blocked) this.opened.set(slot, pair);
      this.states.set(slot, blocked ? 'unavailable' : 'damaged');
      return null;
    }
    if (blocked) {
      // A readable copy is playable. Never repair over a copy we couldn't read.
      this.states.set(slot, 'unavailable');
      return save;
    }
    if (!main && save) {
      // Reading every slot at the title must never promote a backup to Continue.
      try { this.kv.setItem(KEY(slot, 'a'), pair.b!); pair.a = pair.b; }
      catch { /* still playable */ }
    }
    this.opened.set(slot, pair);
    this.states.set(slot, save ? 'ready' : pair.a === null && pair.b === null ? 'empty' : 'damaged');
    return save;
  }
  erase(slot: number): boolean {
    if (!this.unchanged(slot)) return false;
    try {
      this.kv.removeItem(KEY(slot, 'b'));
      this.kv.removeItem(KEY(slot, 'a'));
    } catch { return false; }
    this.opened.set(slot, { a: null, b: null });
    this.states.set(slot, 'empty');
    return true;
  }
}

/** Inventory rules, kept free of UI. */
export const Inventory = {
  give(d: SaveData, id: ItemId) { if (!d.items.includes(id)) d.items.push(id); d.equipped ??= id; },
  cycle(d: SaveData) { if (!d.items.length) return null; const i = d.equipped ? d.items.indexOf(d.equipped) : -1; d.equipped = d.items[(i + 1) % d.items.length]; return d.equipped; },
  addKey(d: SaveData, dungeon: string) { d.keys[dungeon] = (d.keys[dungeon] ?? 0) + 1; },
  useKey(d: SaveData, dungeon: string): boolean { if (!(d.keys[dungeon] > 0)) return false; d.keys[dungeon]--; return true; },
  /** Four fragments make one more heart. */
  addHeartBit(d: SaveData): boolean { d.heartBits++; if (d.heartBits < 4) return false; d.heartBits = 0; d.maxHealth += 4; d.health = d.maxHealth; return true; },
};
