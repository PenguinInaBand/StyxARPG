import type { ClassId } from '../data/classes';
import {
  BASES, RARITY, STATS, UNIQUES, blessedName, heroicName,
  type ItemType, type Rarity, type Slot, type StatKey, type UniquePower,
} from '../data/items';

export interface Item {
  uid: number;
  name: string;
  type: ItemType;
  rarity: Rarity;
  level: number;
  slots: Slot[];
  implicit: Partial<Record<StatKey, number>>;
  affixes: { key: StatKey; value: number }[];
  unique?: UniquePower;
  power?: string;
  flavor?: string;
  /** How many times the merchant has rerolled one of its stats. Each reroll costs more than the last. */
  rerolls?: number;
}

let nextUid = 1;
const rand = Math.random;
const pick = <T>(arr: T[]) => arr[Math.floor(rand() * arr.length)];

/** Flat stats grow with item level; percentages don't. */
const levelScale = (level: number) => 1 + (level - 1) * 0.14;

function rollStat(key: StatKey, level: number): number {
  const s = STATS[key];
  const v = s.min + rand() * (s.max - s.min);
  return s.scales ? v * levelScale(level) : v;
}

/** The lowest and highest value a random stat can roll on an item of this level. */
export function statRange(key: StatKey, level: number): [number, number] {
  const s = STATS[key];
  const k = s.scales ? levelScale(level) : 1;
  return [s.min * k, s.max * k];
}

function rollRarity(bonus = 0): Rarity {
  const entries = Object.entries(RARITY) as [Rarity, (typeof RARITY)[Rarity]][];
  const weights = entries.map(([r, d]) => (r === 'common' ? Math.max(5, d.weight - bonus * 20) : d.weight * (1 + bonus)));
  let roll = rand() * weights.reduce((a, b) => a + b, 0);
  for (let i = 0; i < entries.length; i++) {
    roll -= weights[i];
    if (roll <= 0) return entries[i][0];
  }
  return 'common';
}

/** A random item for a class: weapons and uniques of other classes never drop. */
function uniqueAffixes(stats: Partial<Record<StatKey, number>>, level: number) {
  return Object.entries(stats).map(([k, v]) => ({
    key: k as StatKey, value: STATS[k as StatKey].scales ? (v as number) * levelScale(level) : (v as number),
  }));
}

/** Bring a saved unique up to date when its design changes, keeping its item level. */
export function refreshUnique(item: Item) {
  const u = item.unique && UNIQUES.find((x) => x.id === item.unique);
  if (!u) return;
  item.name = u.name;
  item.power = u.power;
  item.flavor = u.flavor;
  item.affixes = uniqueAffixes(u.stats, item.level);
}

/** `force` skips the rarity roll, for drops that are always at least heroic (Charon). */
export function generateItem(level: number, rarityBonus = 0, cls: ClassId = 'hoplite', force?: Rarity): Item {
  const rarity = force ?? rollRarity(rarityBonus);
  if (rarity === 'unique') {
    // A class's own uniques are twice as likely as the ones anyone can wear.
    const pool = UNIQUES.filter((x) => !x.cls || x.cls === cls);
    const weights = pool.map((x) => (x.cls ? 2 : 1));
    let roll = rand() * weights.reduce((a, b) => a + b, 0);
    const u = pool.find((_, i) => (roll -= weights[i]) <= 0) ?? pool[pool.length - 1];
    const base = BASES.find((b) => b.type === u.type)!;
    return {
      uid: nextUid++, name: u.name, type: u.type, rarity, level, slots: base.slots,
      implicit: scaleImplicit(base.implicit, level),
      affixes: uniqueAffixes(u.stats, level),
      unique: u.id, power: u.power, flavor: u.flavor,
    };
  }
  const base = pick(BASES.filter((b) => !b.cls || b.cls === cls));
  const [lo, hi] = RARITY[rarity].affixes;
  const count = lo + Math.floor(rand() * (hi - lo + 1));
  const pool = statPool(base.type);
  const affixes: { key: StatKey; value: number }[] = [];
  while (affixes.length < count && pool.length) {
    const key = pool.splice(Math.floor(rand() * pool.length), 1)[0];
    affixes.push({ key, value: rollStat(key, level) });
  }
  const name = rarity === 'heroic' ? heroicName(base.type, rand)
    : rarity === 'blessed' ? blessedName(base, affixes[0].key) : base.name;
  return { uid: nextUid++, name, type: base.type, rarity, level, slots: base.slots, implicit: scaleImplicit(base.implicit, level), affixes };
}

/** Stats an item of this type can roll. Flat damage is half as common off weapons. */
function statPool(type: ItemType) {
  return (Object.keys(STATS) as StatKey[]).filter((k) => !(type !== 'spear' && type !== 'staff' && type !== 'bow' && k === 'damage' && rand() < 0.5));
}

/** Whether the merchant can reroll this item's stats: anything with stats except uniques, whose stats are fixed. */
export const canReroll = (item: Item) => item.rarity !== 'unique' && item.affixes.length > 0;

/** Obols to reroll one stat: by rarity and item level, and half again for every earlier reroll of the same item. */
export function rerollCost(item: Item): number {
  const m = { common: 8, blessed: 20, heroic: 50, unique: 0 }[item.rarity];
  return Math.round(m * (1 + item.level * 0.2) * Math.pow(1.5, item.rerolls ?? 0));
}

/**
 * Replaces one stat with a fresh roll at the item's level. It may come back as the same stat with a new value, or as
 * any stat the item doesn't already have. A blessed item is named after its first stat, so its name follows that one.
 */
export function rerollAffix(item: Item, index: number) {
  const old = item.affixes[index];
  if (!old) return;
  const taken = new Set(item.affixes.filter((_, i) => i !== index).map((a) => a.key));
  const pool = statPool(item.type).filter((k) => !taken.has(k));
  const key = pick(pool.length ? pool : [old.key]);
  item.affixes[index] = { key, value: rollStat(key, item.level) };
  item.rerolls = (item.rerolls ?? 0) + 1;
  if (item.rarity === 'blessed' && index === 0) {
    const base = BASES.find((b) => b.type === item.type && item.name.startsWith(b.name));
    if (base) item.name = blessedName(base, key);
  }
}

function scaleImplicit(imp: Partial<Record<StatKey, number>>, level: number) {
  const out: Partial<Record<StatKey, number>> = {};
  for (const [k, v] of Object.entries(imp)) {
    out[k as StatKey] = STATS[k as StatKey].scales ? (v as number) * levelScale(level) : (v as number);
  }
  return out;
}

export function itemStats(item: Item): Partial<Record<StatKey, number>> {
  const out: Partial<Record<StatKey, number>> = { ...item.implicit };
  for (const a of item.affixes) out[a.key] = (out[a.key] ?? 0) + a.value;
  return out;
}

export function salvageValue(item: Item): number {
  const m = { common: 2, blessed: 6, heroic: 18, unique: 60 }[item.rarity];
  return Math.round(m * (1 + item.level * 0.2));
}

/** A plain starting kit so the hero has a weapon and off hand from the first second. */
export function starterItem(type: ItemType): Item {
  const base = BASES.find((b) => b.type === type)!;
  return { uid: nextUid++, name: base.name, type, rarity: 'common', level: 1, slots: base.slots, implicit: { ...base.implicit }, affixes: [] };
}

/** Keeps new item ids above any loaded from a save. */
export function reserveUids(items: Item[]) {
  for (const i of items) nextUid = Math.max(nextUid, i.uid + 1);
}

export function buyPrice(item: Item): number {
  const m = { common: 15, blessed: 45, heroic: 140, unique: 480 }[item.rarity];
  return Math.round(m * (1 + item.level * 0.25));
}

const SLOT_ORDER: ItemType[] = ['spear', 'shield', 'helmet', 'breastplate', 'bracers', 'greaves', 'sandals', 'amulet', 'ring'];
export type SortMode = 'rarity' | 'slot' | 'level';

export function sortItems(items: Item[], mode: SortMode): Item[] {
  const rank = (i: Item) => ({ common: 0, blessed: 1, heroic: 2, unique: 3 })[i.rarity];
  const slot = (i: Item) => SLOT_ORDER.indexOf(i.type);
  const by: Record<SortMode, (a: Item, b: Item) => number> = {
    rarity: (a, b) => rank(b) - rank(a) || slot(a) - slot(b) || b.level - a.level,
    slot: (a, b) => slot(a) - slot(b) || rank(b) - rank(a) || b.level - a.level,
    level: (a, b) => b.level - a.level || rank(b) - rank(a) || slot(a) - slot(b),
  };
  return [...items].sort(by[mode]);
}
