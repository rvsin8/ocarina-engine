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
export class SaveStore {
  constructor(private kv: KV, readonly sessionOnly = false) {}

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
    const body = JSON.stringify(d), rec = checksum(body) + body;
    try { this.kv.setItem(KEY(slot, 'a'), rec); this.kv.setItem(KEY(slot, 'b'), rec); }
    catch { return false; }
    try {
      const list = this.recent();
      if (list[0] !== slot) this.kv.setItem(RECENT, JSON.stringify([slot, ...list.filter((i) => i !== slot)]));
    } catch { /* The checkpoint is durable even if there is no room for menu metadata. */ }
    return true;
  }
  read(slot: number): SaveData | null {
    for (const c of ['a', 'b'] as const) {
      let rec: string | null = null; try { rec = this.kv.getItem(KEY(slot, c)); } catch { return null; }
      if (!rec || rec.length < 10 || checksum(rec.slice(8)) !== rec.slice(0, 8)) continue;
      try { const d = JSON.parse(rec.slice(8)) as SaveData; if (d.v !== 3) continue; if (c === 'b') {
        // Reading every slot at the title must never promote an older backup to Continue.
        try { this.kv.setItem(KEY(slot, 'a'), rec); } catch { /* still playable */ }
      }
      const papa = repairPapa(d.papa), out: SaveData = { ...newSave(), ...d, hero: HERO }; if (papa) out.papa = papa; else delete out.papa; return out; } catch { /* try the backup */ }
    }
    return null;
  }
  erase(slot: number): boolean {
    try {
      this.kv.removeItem(KEY(slot, 'b'));
      this.kv.removeItem(KEY(slot, 'a'));
      return true;
    } catch { return false; }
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
