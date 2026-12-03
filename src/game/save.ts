import type { Slot } from '../data/items';
import type { ClassId } from '../data/classes';
import type { BarSlot, SkillId } from '../data/skills';
import type { NodeId } from '../data/tree';
import type { ArchetypeId } from '../data/ascensions';
import type { Item } from './items';

// Progress is saved in this browser's localStorage. It survives closing the tab,
// but not clearing site data or switching browser.

// One save per class. The Hoplite keeps the original key so older saves still load.
const keyFor = (cls: ClassId) => (cls === 'hoplite' ? 'styx-save' : `styx-save-${cls}`);
const VERSION = 1;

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
  settings?: { autoSalvage?: { common: boolean; blessed: boolean } };
  /** Bosses this hero has beaten. Missing in saves from before Charon. */
  bosses?: { charon?: number };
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
