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

export function generateItem(level: number, rarityBonus = 0): Item {
  const rarity = rollRarity(rarityBonus);
  if (rarity === 'unique') {
    const u = pick(UNIQUES);
    const base = BASES.find((b) => b.type === u.type)!;
    return {
      uid: nextUid++, name: u.name, type: u.type, rarity, level, slots: base.slots,
      implicit: scaleImplicit(base.implicit, level),
      affixes: Object.entries(u.stats).map(([k, v]) => ({
        key: k as StatKey, value: STATS[k as StatKey].scales ? (v as number) * levelScale(level) : (v as number),
      })),
      unique: u.id, power: u.power, flavor: u.flavor,
    };
  }
  const base = pick(BASES);
  const [lo, hi] = RARITY[rarity].affixes;
  const count = lo + Math.floor(rand() * (hi - lo + 1));
  const pool = (Object.keys(STATS) as StatKey[]).filter((k) => !(base.type !== 'spear' && k === 'damage' && rand() < 0.5));
  const affixes: { key: StatKey; value: number }[] = [];
  while (affixes.length < count && pool.length) {
    const key = pool.splice(Math.floor(rand() * pool.length), 1)[0];
    affixes.push({ key, value: rollStat(key, level) });
  }
  const name = rarity === 'heroic' ? heroicName(base.type, rand)
    : rarity === 'blessed' ? blessedName(base, affixes[0].key) : base.name;
  return { uid: nextUid++, name, type: base.type, rarity, level, slots: base.slots, implicit: scaleImplicit(base.implicit, level), affixes };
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

/** A plain starting kit so the hero has a spear and shield from the first second. */
export function starterItem(type: 'spear' | 'shield'): Item {
  const base = BASES.find((b) => b.type === type)!;
  return { uid: nextUid++, name: base.name, type, rarity: 'common', level: 1, slots: base.slots, implicit: { ...base.implicit }, affixes: [] };
}
