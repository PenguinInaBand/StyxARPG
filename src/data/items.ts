export type Slot =
  | 'helmet' | 'breastplate' | 'bracers' | 'greaves' | 'sandals'
  | 'amulet' | 'ring1' | 'ring2' | 'mainHand' | 'offHand';

export type ItemType =
  | 'helmet' | 'breastplate' | 'bracers' | 'greaves' | 'sandals'
  | 'amulet' | 'ring' | 'spear' | 'shield';

export type Rarity = 'common' | 'blessed' | 'heroic' | 'unique';

export type StatKey =
  | 'damage' | 'damagePct' | 'crit' | 'critDmg' | 'attackSpeed' | 'armor'
  | 'maxHealth' | 'block' | 'moveSpeed' | 'valorPerHit' | 'cdr';

export interface StatInfo {
  label: (v: number) => string;
  /** Rolled range at item power 1; scaled by item level. */
  min: number;
  max: number;
  scales: boolean;
  percent: boolean;
}

const pct = (v: number) => `${Math.round(v * 100)}%`;

export const STATS: Record<StatKey, StatInfo> = {
  damage: { label: (v) => `+${Math.round(v)} Damage`, min: 2, max: 4, scales: true, percent: false },
  damagePct: { label: (v) => `+${pct(v)} Damage`, min: 0.06, max: 0.12, scales: false, percent: true },
  crit: { label: (v) => `+${pct(v)} Critical chance`, min: 0.02, max: 0.05, scales: false, percent: true },
  critDmg: { label: (v) => `+${pct(v)} Critical damage`, min: 0.1, max: 0.25, scales: false, percent: true },
  attackSpeed: { label: (v) => `+${pct(v)} Attack speed`, min: 0.04, max: 0.1, scales: false, percent: true },
  armor: { label: (v) => `+${Math.round(v)} Armour`, min: 4, max: 9, scales: true, percent: false },
  maxHealth: { label: (v) => `+${Math.round(v)} Health`, min: 10, max: 22, scales: true, percent: false },
  block: { label: (v) => `+${pct(v)} Block chance`, min: 0.03, max: 0.07, scales: false, percent: true },
  moveSpeed: { label: (v) => `+${pct(v)} Movement speed`, min: 0.04, max: 0.08, scales: false, percent: true },
  valorPerHit: { label: (v) => `+${Math.round(v)} Valor per hit`, min: 1, max: 3, scales: false, percent: false },
  cdr: { label: (v) => `−${pct(v)} Cooldowns`, min: 0.04, max: 0.09, scales: false, percent: true },
};

export interface BaseItem {
  type: ItemType;
  name: string;
  slots: Slot[];
  implicit: Partial<Record<StatKey, number>>;
}

export const BASES: BaseItem[] = [
  { type: 'helmet', name: 'Bronze Helmet', slots: ['helmet'], implicit: { armor: 6 } },
  { type: 'breastplate', name: 'Bronze Breastplate', slots: ['breastplate'], implicit: { armor: 10, maxHealth: 12 } },
  { type: 'bracers', name: 'Leather Bracers', slots: ['bracers'], implicit: { armor: 3 } },
  { type: 'greaves', name: 'Bronze Greaves', slots: ['greaves'], implicit: { armor: 6 } },
  { type: 'sandals', name: 'Hoplite Sandals', slots: ['sandals'], implicit: { armor: 2, moveSpeed: 0.04 } },
  { type: 'amulet', name: 'Gold Amulet', slots: ['amulet'], implicit: { damagePct: 0.04 } },
  { type: 'ring', name: 'Signet Ring', slots: ['ring1', 'ring2'], implicit: { maxHealth: 8 } },
  { type: 'spear', name: 'Ash Spear', slots: ['mainHand'], implicit: { damage: 8 } },
  { type: 'shield', name: 'Bronze Aspis', slots: ['offHand'], implicit: { block: 0.08, armor: 4 } },
];

export const RARITY: Record<Rarity, { label: string; affixes: [number, number]; weight: number; color: string; rank: number }> = {
  common: { label: 'Common', affixes: [0, 0], weight: 50, color: '#d9d2c3', rank: 0 },
  blessed: { label: 'Blessed', affixes: [1, 2], weight: 36, color: '#5b8cff', rank: 1 },
  heroic: { label: 'Heroic', affixes: [3, 4], weight: 12, color: '#ff9a3c', rank: 2 },
  unique: { label: 'Unique', affixes: [3, 3], weight: 2, color: '#c56bff', rank: 3 },
};

export type UniquePower = 'dory300' | 'ferrySandals' | 'ferrymanObol' | 'leonidasAspis';

export interface UniqueDef {
  id: UniquePower;
  name: string;
  type: ItemType;
  stats: Partial<Record<StatKey, number>>;
  power: string;
  flavor: string;
}

export const UNIQUES: UniqueDef[] = [
  {
    id: 'dory300', name: 'Dory of the Three Hundred', type: 'spear',
    stats: { damage: 6, attackSpeed: 0.08, critDmg: 0.2 },
    power: 'Thrust strikes 3 times, each weaker than the last.',
    flavor: '"Come and take it."',
  },
  {
    id: 'ferrySandals', name: 'Sandals of the Ferry Crossing', type: 'sandals',
    stats: { moveSpeed: 0.08, armor: 6, cdr: 0.05 },
    power: 'Dodging leaves a trail of Styx water that slows enemies by half.',
    flavor: '"The river remembers every step."',
  },
  {
    id: 'ferrymanObol', name: 'Obol of the Ferryman', type: 'amulet',
    stats: { block: 0.14, damagePct: 0.09, maxHealth: 20 },
    power: 'Blocking an attack drops a toll coin. Picking up 3 coins makes your next Thrust cross the field as a wave of Styx water.',
    flavor: '"Everyone pays. The only question is when."',
  },
  {
    id: 'leonidasAspis', name: 'Aspis of Leonidas', type: 'shield',
    stats: { block: 0.1, armor: 14, maxHealth: 25 },
    power: 'Raise the Aspis drags every enemy near you into your shield wall.',
    flavor: '"Then we will fight in the shade."',
  },
];

const PREFIX = ['Achaean', 'Myrmidon', 'Spartan', 'Theban', 'Argive', 'Corinthian', 'Olympian', 'Stygian', 'Elysian', 'Thracian'];
const NOUN: Record<ItemType, string[]> = {
  helmet: ['Crest', 'Visage', 'Helm'],
  breastplate: ['Cuirass', 'Breastplate', 'Thorax'],
  bracers: ['Bracers', 'Wraps', 'Vambraces'],
  greaves: ['Greaves', 'Knemides', 'Shinguards'],
  sandals: ['Sandals', 'Striders', 'Treads'],
  amulet: ['Pendant', 'Talisman', 'Charm'],
  ring: ['Band', 'Seal', 'Loop'],
  spear: ['Dory', 'Spear', 'Lance'],
  shield: ['Aspis', 'Bulwark', 'Hoplon'],
};
const SUFFIX: Record<StatKey, string> = {
  damage: 'of Ares', damagePct: 'of Might', crit: 'of Precision', critDmg: 'of Ruin', attackSpeed: 'of Haste',
  armor: 'of Bronze', maxHealth: 'of Vigour', block: 'of the Wall', moveSpeed: 'of Hermes', valorPerHit: 'of Valor',
  cdr: 'of the Moirai',
};

export function heroicName(type: ItemType, rnd: () => number): string {
  const p = PREFIX[Math.floor(rnd() * PREFIX.length)];
  const n = NOUN[type][Math.floor(rnd() * NOUN[type].length)];
  return `${p} ${n}`;
}
export function blessedName(base: BaseItem, firstAffix: StatKey): string {
  return `${base.name} ${SUFFIX[firstAffix]}`;
}
