import { ENEMY_UNLOCK, packsFor, type EnemyId } from './enemies';

// The three zones and the endgame toll tiers.
//
// Beating Charon earns passage across the Styx to the Asphodel Meadows, a tougher zone with better loot and Cerberus
// at the Gate of Hades. Beating Cerberus earns passage downriver to the Banks of Phlegethon, the river of fire, where
// the ground itself erupts. From level 20 the ferryman also takes a higher toll for a harder crossing: each toll tier makes
// every enemy (bosses included) tougher, the shores denser and the loot richer. Beating Cerberus at your highest tier
// opens the next one.

export type ZoneId = 'shore' | 'asphodel' | 'phlegethon';

/** The order the ferry panel lists the zones in. */
export const ZONE_IDS: ZoneId[] = ['shore', 'asphodel', 'phlegethon'];

export interface ZoneDef {
  id: ZoneId;
  name: string;
  /** Enemies fight as if they were this many levels above the hero (health and damage only). */
  levelBonus: number;
  /** Items drop this many levels above the hero. */
  itemBonus: number;
  xpMult: number;
  obolMult: number;
  /** Added to every drop's rarity bonus. */
  luck: number;
  /** Added to the chance a pack brings an elite. */
  eliteBonus: number;
  /** The packs that can spawn here at a hero level. Newer enemy types join as they unlock (ENEMY_UNLOCK). */
  packs: (level: number) => EnemyId[][];
  /** Where the hero arrives, and rises again after falling. */
  spawn: { x: number; y: number };
  /** Columns: where they stand, so heroes, enemies and missiles bump into them. */
  columns: readonly (readonly [number, number])[];
  /** Tint over the flagstones. 0xffffff leaves them as they are. */
  floorTint: number;
  /** The river along the top of the map: its deep, middle and shallow colours, and the ripples on it. */
  river: { deep: number; mid: number; shallow: number; ripple: number };
  /** One line on the zone, for the ferry panel. */
  blurb: string;
  /** How a hero earns passage there, for the ferry panel. */
  lockedBlurb?: string;
}

const STYX = { deep: 0x0b1715, mid: 0x1d3d37, shallow: 0x10201d, ripple: 0xa9dcc9 };

/** Packs on the far bank lean on the tougher dead: more Bone Hoplites, Lampads, Bronze Bulls and Keres, fewer lone shades. */
export const ASPHODEL_PACKS: EnemyId[][] = [
  ['boneHoplite', 'boneHoplite', 'boneHoplite', 'shade', 'shade'],
  ['lampad', 'lampad', 'lampad', 'shade', 'shade'],
  ['boneHoplite', 'lampad', 'lampad', 'shade', 'shade', 'shade'],
  ['shade', 'shade', 'shade', 'shade', 'shade', 'shade', 'shade'],
  ['boneHoplite', 'boneHoplite', 'lampad', 'lampad'],
  ['harpy', 'harpy', 'harpy', 'harpy', 'lampad'],
  ['bronzeBull', 'bronzeBull', 'shade', 'shade', 'shade'],
  ['bronzeBull', 'boneHoplite', 'lampad', 'harpy', 'harpy'],
  ['ker', 'ker', 'ker', 'shade', 'shade'],
  ['ker', 'bronzeBull', 'lampad', 'lampad'],
];
const asphodelPacks = (level: number) => ASPHODEL_PACKS.filter((pack) => pack.every((id) => (ENEMY_UNLOCK[id] ?? 1) <= level));

/** Phlegethon's packs are the fiercest: charging Bulls, diving Harpies and Keres, few shades and no lone stragglers. */
export const PHLEGETHON_PACKS: EnemyId[][] = [
  ['boneHoplite', 'boneHoplite', 'lampad', 'lampad', 'lampad'],
  ['lampad', 'lampad', 'lampad', 'lampad', 'shade', 'shade'],
  ['boneHoplite', 'boneHoplite', 'boneHoplite', 'lampad', 'shade', 'shade'],
  ['harpy', 'harpy', 'harpy', 'harpy', 'harpy', 'lampad'],
  ['bronzeBull', 'bronzeBull', 'bronzeBull', 'lampad'],
  ['bronzeBull', 'bronzeBull', 'harpy', 'harpy', 'boneHoplite'],
  ['ker', 'ker', 'ker', 'lampad', 'lampad'],
  ['ker', 'ker', 'bronzeBull', 'harpy', 'harpy'],
  ['ker', 'bronzeBull', 'boneHoplite', 'boneHoplite', 'lampad'],
];
const phlegethonPacks = (level: number) => PHLEGETHON_PACKS.filter((pack) => pack.every((id) => (ENEMY_UNLOCK[id] ?? 1) <= level));

export const ZONES: Record<ZoneId, ZoneDef> = {
  shore: {
    id: 'shore', name: 'The Styx shore', levelBonus: 0, itemBonus: 0, xpMult: 1, obolMult: 1, luck: 0, eliteBonus: 0,
    packs: packsFor, spawn: { x: 1300, y: 1450 }, floorTint: 0xffffff, river: STYX,
    blurb: 'Where you washed up, among the restless dead. Charon waits at his landing.',
    columns: [
      [420, 520], [900, 640], [1700, 560], [2200, 700], [300, 1100], [760, 1300], [1250, 980],
      [1900, 1150], [2380, 1400], [1550, 1550], [600, 1650], [2050, 1700],
    ],
  },
  asphodel: {
    id: 'asphodel', name: 'Asphodel Meadows', levelBonus: 2, itemBonus: 1, xpMult: 1.35, obolMult: 1.35, luck: 0.3, eliteBonus: 0.06,
    packs: asphodelPacks, spawn: { x: 1300, y: 480 }, floorTint: 0xb6bcaa, river: STYX,
    blurb: 'Across the Styx: grey fields of asphodel, tougher dead, better loot. Cerberus guards the Gate of Hades to the south.',
    lockedBlurb: 'Beat Charon to earn passage.',
    // Kept clear of Cerberus's ring at the Gate of Hades, except the two gateposts.
    columns: [
      [380, 560], [1000, 700], [1720, 640], [2280, 560], [240, 1080], [660, 1250], [2060, 1080],
      [2420, 1380], [520, 1640], [2120, 1640], [1170, 1598], [1430, 1598],
    ],
  },
  phlegethon: {
    id: 'phlegethon', name: 'Banks of Phlegethon', levelBonus: 4, itemBonus: 2, xpMult: 1.7, obolMult: 1.7, luck: 0.6, eliteBonus: 0.1,
    packs: phlegethonPacks, spawn: { x: 1300, y: 500 }, floorTint: 0xa88a80,
    river: { deep: 0x2a0c04, mid: 0x7a2a0c, shallow: 0x3c1206, ripple: 0xffb070 },
    blurb: 'Downriver, where the Styx meets the river of fire: cracked basalt, the fiercest dead, the richest loot. Vents in the ground erupt under your feet.',
    lockedBlurb: 'Beat Cerberus to earn passage.',
    // Broken pillars of basalt, kept off the landing and the arrival point.
    columns: [
      [360, 620], [880, 760], [1760, 720], [2260, 600], [420, 1180], [1000, 1220], [1640, 1120],
      [2200, 1240], [700, 1620], [1300, 1500], [1900, 1640], [2460, 1020],
    ],
  },
};

/** Tiers are paid for at the ferry from level 20. Tier 0 is the ordinary crossing. */
export const MAX_TIER = 10;
export const TIER_LEVEL = 20;
export const ROMAN_TIERS = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];

export interface TierMods {
  /** Enemies fight this many levels higher (health and damage). */
  levels: number;
  /** Extra health on top of the higher level. */
  health: number;
  itemLevels: number;
  luck: number;
  obols: number;
  elite: number;
  /** Extra packs on the shore, as a fraction. */
  density: number;
  /** Elites get a third modifier. */
  thirdMod: boolean;
}

export function tierMods(t: number): TierMods {
  return {
    levels: 3 * t,
    health: 1 + 0.1 * t,
    itemLevels: 2 * t,
    luck: 0.12 * t,
    obols: 1 + 0.25 * t,
    elite: 0.025 * t,
    density: 0.05 * t,
    thirdMod: t >= 5,
  };
}

/** Obols the ferryman asks to cross at a tier. The ordinary crossing is free once you've beaten him. */
export const tierToll = (t: number) => (t <= 0 ? 0 : Math.round(100 * t * (1 + 0.2 * t)));

export const tierName = (t: number) => (t > 0 ? `Toll ${ROMAN_TIERS[t]}` : 'Ordinary');

/** One line describing what a tier changes, for the ferry panel. */
export function tierSummary(t: number, zone: ZoneId): string {
  const z = ZONES[zone];
  if (t <= 0 && zone === 'shore') return 'Enemies at your level. The usual loot.';
  const m = tierMods(t);
  const lv = z.levelBonus + m.levels;
  const parts = [
    `Enemies fight ${lv} level${lv === 1 ? '' : 's'} above you${t > 0 ? ` with ${Math.round((m.health - 1) * 100)}% more health` : ''}`,
    `items drop ${z.itemBonus + m.itemLevels} level${z.itemBonus + m.itemLevels === 1 ? '' : 's'} higher`,
    `+${Math.round((z.luck + m.luck) * 100)}% rarity`,
    `${Math.round((z.obolMult * m.obols - 1) * 100)}% more obols`,
  ];
  if (t > 0) parts.push(`${Math.round(m.density * 100)}% more packs`);
  if (m.thirdMod) parts.push('elites carry a third modifier');
  return `${parts.join(', ')}.`;
}
