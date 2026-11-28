import type { ClassId } from './classes';
export type Slot =
  | 'helmet' | 'breastplate' | 'bracers' | 'greaves' | 'sandals'
  | 'amulet' | 'ring1' | 'ring2' | 'mainHand' | 'offHand';

export type ItemType =
  | 'helmet' | 'breastplate' | 'bracers' | 'greaves' | 'sandals'
  | 'amulet' | 'ring' | 'spear' | 'shield' | 'staff' | 'censer' | 'kerykeion' | 'torch' | 'bow' | 'quiver';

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
  valorPerHit: { label: (v) => `+${Math.round(v)} Valor, Insight, Souls or Focus per hit`, min: 1, max: 3, scales: false, percent: false },
  cdr: { label: (v) => `−${pct(v)} Cooldowns`, min: 0.04, max: 0.09, scales: false, percent: true },
};

export interface BaseItem {
  type: ItemType;
  /** Weapons belong to one class. Armour and jewellery suit everyone. */
  cls?: ClassId;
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
  { type: 'spear', cls: 'hoplite', name: 'Ash Spear', slots: ['mainHand'], implicit: { damage: 8 } },
  { type: 'shield', cls: 'hoplite', name: 'Bronze Aspis', slots: ['offHand'], implicit: { block: 0.08, armor: 4 } },
  { type: 'staff', cls: 'oracle', name: 'Laurel Staff', slots: ['mainHand'], implicit: { damage: 8 } },
  { type: 'censer', cls: 'oracle', name: 'Bronze Censer', slots: ['offHand'], implicit: { cdr: 0.04, damagePct: 0.04 } },
  { type: 'kerykeion', cls: 'psychopomp', name: "Herald's Wand", slots: ['mainHand'], implicit: { damage: 8 } },
  { type: 'torch', cls: 'psychopomp', name: 'Grave Torch', slots: ['offHand'], implicit: { maxHealth: 10, damagePct: 0.04 } },
  { type: 'bow', cls: 'huntress', name: 'Yew Bow', slots: ['mainHand'], implicit: { damage: 8 } },
  { type: 'quiver', cls: 'huntress', name: 'Leather Quiver', slots: ['offHand'], implicit: { crit: 0.03, attackSpeed: 0.04 } },
];

export const RARITY: Record<Rarity, { label: string; affixes: [number, number]; weight: number; color: string; rank: number }> = {
  common: { label: 'Common', affixes: [0, 0], weight: 50, color: '#d9d2c3', rank: 0 },
  blessed: { label: 'Blessed', affixes: [1, 2], weight: 36, color: '#5b8cff', rank: 1 },
  heroic: { label: 'Heroic', affixes: [3, 4], weight: 12, color: '#ff9a3c', rank: 2 },
  unique: { label: 'Unique', affixes: [3, 3], weight: 2, color: '#c56bff', rank: 3 },
};

export type UniquePower =
  | 'dory300' | 'ferrySandals' | 'ferrymanObol' | 'leonidasAspis'
  | 'laurelDelphi' | 'boltZeus' | 'spindleClotho' | 'mantleHelios' | 'eyeGraeae'
  | 'torchHecate' | 'coinPersephone' | 'kerykeionHermes' | 'maskThanatos' | 'shroudAsphodel'
  | 'bowArtemis' | 'quiverOrion' | 'veilNyx' | 'collarCerberus' | 'sandalsAtalanta';

export interface UniqueDef {
  id: UniquePower;
  /** Only drops for this class. Leave out for uniques anyone can use. */
  cls?: ClassId;
  name: string;
  type: ItemType;
  stats: Partial<Record<StatKey, number>>;
  power: string;
  flavor: string;
}

export const UNIQUES: UniqueDef[] = [
  {
    id: 'dory300', cls: 'hoplite', name: 'Dory of the Three Hundred', type: 'spear',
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
    stats: { block: 0.12, damagePct: 0.15, maxHealth: 35 },
    power: 'Every kill and every block pays you a toll coin, and each coin you hold gives +6% damage, up to 5 coins. With 5, your next Thrust or Sunbolt looses three piercing waves of Styx water for 400% weapon damage each, stunning what they touch, and the coins are spent.',
    flavor: '"Everyone pays. The only question is when."',
  },
  {
    id: 'leonidasAspis', cls: 'hoplite', name: 'Aspis of Leonidas', type: 'shield',
    stats: { block: 0.1, armor: 14, maxHealth: 25 },
    power: 'Raise the Aspis drags every enemy near you into your shield wall.',
    flavor: '"Then we will fight in the shade."',
  },
  // Oracle
  {
    id: 'laurelDelphi', cls: 'oracle', name: 'Laurel of Delphi', type: 'helmet',
    stats: { crit: 0.05, cdr: 0.06, maxHealth: 18 },
    power: 'A Sunbolt that hits an enemy marked by Foretell splits into three more bolts.',
    flavor: '"Know thyself. Then know thy enemy."',
  },
  {
    id: 'boltZeus', cls: 'oracle', name: 'Bolt of Zeus', type: 'staff',
    stats: { damage: 6, critDmg: 0.2, attackSpeed: 0.06 },
    power: 'Chain Lightning jumps 3 more times, and every jump hits 15% harder than the last.',
    flavor: '"The sky does not ask permission."',
  },
  {
    id: 'spindleClotho', cls: 'oracle', name: 'Spindle of Clotho', type: 'censer',
    stats: { damagePct: 0.1, cdr: 0.06, maxHealth: 15 },
    power: 'Thread of Fate binds twice as many enemies and shares 70% of the damage instead of 40%.',
    flavor: '"She spins. Her sisters measure, and cut."',
  },
  {
    id: 'mantleHelios', cls: 'oracle', name: 'Mantle of Helios', type: 'breastplate',
    stats: { armor: 10, maxHealth: 30, damagePct: 0.06 },
    power: 'Corona lasts twice as long, and you refill Insight 50% faster while it burns.',
    flavor: '"Every dawn he drives the sun across the sky. Every dusk he is tired."',
  },
  {
    id: 'eyeGraeae', cls: 'oracle', name: 'Eye of the Graeae', type: 'amulet',
    stats: { crit: 0.04, moveSpeed: 0.06, damagePct: 0.08 },
    power: 'Inside your own Slow Time you move 30% faster and every hit you land is critical.',
    flavor: '"Three sisters, one eye, and they still saw you coming."',
  },
  // Psychopomp
  {
    id: 'torchHecate', cls: 'psychopomp', name: 'Torch of Hecate', type: 'torch',
    stats: { damagePct: 0.1, maxHealth: 25, cdr: 0.05 },
    power: 'Your shades burn the ground they walk on. The fire deals 30% weapon damage twice a second.',
    flavor: '"Where three roads meet, she holds the light."',
  },
  {
    id: 'coinPersephone', cls: 'psychopomp', name: 'Coin of Persephone', type: 'ring',
    stats: { maxHealth: 20, crit: 0.04, damagePct: 0.08 },
    power: 'When one of your summons is destroyed, it comes back once as an asphodel that drains everything near it for 5 seconds.',
    flavor: '"Six seeds. Half a year in the dark."',
  },
  {
    id: 'kerykeionHermes', cls: 'psychopomp', name: 'Kerykeion of Hermes', type: 'kerykeion',
    stats: { damage: 6, attackSpeed: 0.08, moveSpeed: 0.05 },
    power: 'Raise Shade calls two shades at once, and your summons move 40% faster.',
    flavor: '"Guide of souls, and quick about it."',
  },
  {
    id: 'maskThanatos', cls: 'psychopomp', name: 'Mask of Thanatos', type: 'helmet',
    stats: { armor: 8, maxHealth: 20, critDmg: 0.2 },
    power: 'Enemies that die while cursed rise as shades on your side for 8 seconds. They don\'t count toward your limit.',
    flavor: '"Gentle, they say. Never late."',
  },
  {
    id: 'shroudAsphodel', cls: 'psychopomp', name: 'Shroud of Asphodel', type: 'breastplate',
    stats: { armor: 10, maxHealth: 30, damagePct: 0.06 },
    power: 'Draining past full health becomes a ward that soaks damage, up to 30% of your health.',
    flavor: '"The meadow is grey, and very quiet."',
  },
  // Huntress
  {
    id: 'bowArtemis', cls: 'huntress', name: 'Bow of Artemis', type: 'bow',
    stats: { damage: 6, crit: 0.05, attackSpeed: 0.06 },
    power: 'Every fifth Loose Arrow is a silver arrow that flies through everything and deals triple damage.',
    flavor: '"The goddess hunts by moonlight, even here."',
  },
  {
    id: 'quiverOrion', cls: 'huntress', name: 'Quiver of Orion', type: 'quiver',
    stats: { damagePct: 0.1, crit: 0.03, cdr: 0.05 },
    power: 'Volley rains twice as hard, and Heartseeker looses two more arrows beside the first.',
    flavor: '"So proud a hunter that the earth sent a scorpion for him."',
  },
  {
    id: 'veilNyx', cls: 'huntress', name: 'Veil of Nyx', type: 'breastplate',
    stats: { armor: 10, maxHealth: 25, moveSpeed: 0.05 },
    power: 'Every dodge roll wraps you in Cloak of Night for 1.5 seconds, with its bonus for your next attack.',
    flavor: '"Even Zeus feared the Night."',
  },
  {
    id: 'collarCerberus', cls: 'huntress', name: 'Collar of Cerberus', type: 'amulet',
    stats: { maxHealth: 20, damagePct: 0.08, critDmg: 0.2 },
    power: 'Your hounds have three heads: every bite also hits the two enemies nearest the one bitten.',
    flavor: '"Three heads, and none of them sleeps."',
  },
  {
    id: 'sandalsAtalanta', cls: 'huntress', name: 'Sandals of Atalanta', type: 'sandals',
    stats: { moveSpeed: 0.08, attackSpeed: 0.05, armor: 5 },
    power: 'Arrows you loose while moving deal 30% more damage, and every kill makes your dodge roll ready again.',
    flavor: '"She lost one race, and only to gold."',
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
  staff: ['Staff', 'Sceptre', 'Rod'],
  censer: ['Censer', 'Brazier', 'Thurible'],
  kerykeion: ['Wand', 'Kerykeion', 'Rod'],
  torch: ['Torch', 'Brand', 'Lamp'],
  bow: ['Bow', 'Longbow', 'Toxon'],
  quiver: ['Quiver', 'Arrow Case', 'Pharetra'],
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
