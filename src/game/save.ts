import type { Slot } from '../data/items';
import type { ClassId } from '../data/classes';
import type { BarSlot, SkillId } from '../data/skills';
import type { NodeId } from '../data/tree';
import type { ArchetypeId } from '../data/ascensions';
import type { Item } from './items';
import type { ZoneId } from '../data/zones';

// Progress is saved in this browser's localStorage. It survives closing the tab,
// but not clearing site data or switching browser.

// One save per class. The Hoplite keeps the original key so older saves still load.
const keyFor = (cls: ClassId) => (cls === 'hoplite' ? 'styx-save' : `styx-save-${cls}`);
const VERSION = 1;

/** The rarities salvaged as soon as they're picked up. */
export interface AutoSalvage { common: boolean; blessed: boolean; heroic: boolean }

export interface SaveData {
  v: number;
  savedAt: string;
  level: number;
  xp: number;
  obols: number;
  draughts: number;
  equipped: Partial<Record<Slot, Item>>;
  bag: (Item | null)[];
  shop: { stock: (Item | null)[]; level: number; buyback?: Item[]; freeRestocks?: number };
  /** heroic is missing in saves from before heroic items could be auto-salvaged. */
  settings?: { autoSalvage?: Partial<AutoSalvage> };
  /** Bosses this hero has beaten. Missing in saves from before Charon. */
  bosses?: { charon?: number; cerberus?: number };
  /** Which side of the Styx the hero was on, and the toll tier they crossed at. Missing in saves from before the second zone. */
  zone?: ZoneId;
  tier?: number;
  /** The highest toll tier the ferryman offers this hero. */
  maxTier?: number;
  /** Missing in saves made before the skill tree. */
  /** basic is missing in saves from before basic attacks, which keep the class's original left-click skill. */
  tree?: { ranks: Partial<Record<NodeId, number>>; upgrades: Partial<Record<SkillId, 0 | 1>>; loadout: Record<BarSlot, SkillId | null>; basic?: SkillId; ascension?: ArchetypeId | null };
}

export function loadSave(cls: ClassId): SaveData | null {
  try {
    const raw = localStorage.getItem(keyFor(cls));
    if (!raw) return null;
    const data = JSON.parse(raw) as SaveData;
    return data.v === VERSION ? data : null;
  } catch {
    return null;
  }
}

export function writeSave(cls: ClassId, data: Omit<SaveData, 'v' | 'savedAt'>): boolean {
  try {
    localStorage.setItem(keyFor(cls), JSON.stringify({ v: VERSION, savedAt: new Date().toISOString(), ...data }));
    return true;
  } catch {
    return false;
  }
}

export function clearSave(cls: ClassId) {
  try { localStorage.removeItem(keyFor(cls)); } catch { /* storage blocked */ }
}
