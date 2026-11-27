import type { Slot } from '../data/items';
import type { BarSlot, SkillId } from '../data/skills';
import type { NodeId } from '../data/tree';
import type { Item } from './items';

// Progress is saved in this browser's localStorage. It survives closing the tab,
// but not clearing site data or switching browser.

const KEY = 'styx-save';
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
  /** Missing in saves made before the skill tree. */
  tree?: { ranks: Partial<Record<NodeId, number>>; upgrades: Partial<Record<SkillId, 0 | 1>>; loadout: Record<BarSlot, SkillId | null> };
}

export function loadSave(): SaveData | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const data = JSON.parse(raw) as SaveData;
    return data.v === VERSION ? data : null;
  } catch {
    return null;
  }
}

export function writeSave(data: Omit<SaveData, 'v' | 'savedAt'>): boolean {
  try {
    localStorage.setItem(KEY, JSON.stringify({ v: VERSION, savedAt: new Date().toISOString(), ...data }));
    return true;
  } catch {
    return false;
  }
}

export function clearSave() {
  try { localStorage.removeItem(KEY); } catch { /* storage blocked */ }
}
