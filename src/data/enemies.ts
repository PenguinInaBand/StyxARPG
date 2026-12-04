export type EnemyId = 'shade' | 'boneHoplite' | 'lampad' | 'harpy' | 'bronzeBull' | 'ker' | 'charon' | 'cerberus';

export interface EnemyDef {
  id: EnemyId;
  name: string;
  art: string;
  /** Display scale of the 80 x 80 enemy template. */
  scale: number;
  radius: number;
  hp: number;
  speed: number;
  damage: number;
  attackRange: number;
  attackCooldown: number;
  /** Seconds of warning before an attack lands. */
  windup: number;
  xp: number;
  aggro: number;
  kind: 'melee' | 'ranged';
  /** Damage taken from the front is multiplied by this (shield). */
  frontGuard?: number;
  keepDistance?: [number, number];
  projectileSpeed?: number;
  itemDropChance: number;
  /** An enemy with its own moves: the Harpy's dive, the Bronze Bull's charge, the Ker's blink and curse. See src/game/foes.ts. */
  special?: 'dive' | 'charge' | 'blink';
}

export const ENEMIES: Record<EnemyId, EnemyDef> = {
  shade: {
    id: 'shade', name: 'Shade', art: 'shade', scale: 0.85, radius: 15, hp: 18, speed: 125, damage: 5,
    attackRange: 30, attackCooldown: 1.1, windup: 0.35, xp: 6, aggro: 480, kind: 'melee', itemDropChance: 0.08,
  },
  boneHoplite: {
    id: 'boneHoplite', name: 'Bone Hoplite', art: 'bone-hoplite', scale: 1.15, radius: 22, hp: 65, speed: 80, damage: 12,
    attackRange: 46, attackCooldown: 1.7, windup: 0.55, xp: 18, aggro: 420, kind: 'melee', frontGuard: 0.25,
    itemDropChance: 0.3,
  },
  lampad: {
    id: 'lampad', name: 'Lampad', art: 'lampad', scale: 1, radius: 17, hp: 32, speed: 105, damage: 10,
    attackRange: 360, attackCooldown: 2.3, windup: 0.6, xp: 14, aggro: 520, kind: 'ranged', keepDistance: [240, 330],
    projectileSpeed: 330, itemDropChance: 0.25,
  },
  // Swoops around the hero at a distance, then dives through in a straight line. Step aside from the line.
  harpy: {
    id: 'harpy', name: 'Harpy', art: 'harpy', scale: 1, radius: 16, hp: 22, speed: 150, damage: 9,
    attackRange: 30, attackCooldown: 2.6, windup: 0.6, xp: 9, aggro: 540, kind: 'melee', itemDropChance: 0.12, special: 'dive',
  },
  // Slow and heavy. Paws the ground, then charges down a lane. If it runs into a column or a Bronze Wall it's stunned.
  bronzeBull: {
    id: 'bronzeBull', name: 'Bronze Bull', art: 'bronze-bull', scale: 1.35, radius: 26, hp: 120, speed: 62, damage: 15,
    attackRange: 40, attackCooldown: 1.8, windup: 0.6, xp: 30, aggro: 460, kind: 'melee', itemDropChance: 0.35, special: 'charge',
  },
  // A death spirit. Keeps away, lays curse rings under the hero, and blinks away when cornered.
  ker: {
    id: 'ker', name: 'Ker', art: 'ker', scale: 1, radius: 16, hp: 38, speed: 110, damage: 11,
    attackRange: 420, attackCooldown: 3.2, windup: 0.5, xp: 18, aggro: 560, kind: 'melee', keepDistance: [210, 320],
    itemDropChance: 0.25, special: 'blink',
  },
  // The boss. His attacks live in src/game/boss.ts; the numbers here are his base health, damage and experience,
  // which grow with the hero's level like every other enemy's. One kill is worth about one level of experience.
  charon: {
    id: 'charon', name: 'Charon', art: 'charon', scale: 2.2, radius: 38, hp: 850, speed: 92, damage: 17,
    attackRange: 180, attackCooldown: 1.3, windup: 0.85, xp: 320, aggro: 2000, kind: 'melee', itemDropChance: 1,
  },
  // The boss of the Asphodel Meadows, at the Gate of Hades. His attacks live in src/game/cerberus.ts.
  cerberus: {
    id: 'cerberus', name: 'Cerberus', art: 'cerberus', scale: 2.4, radius: 44, hp: 1250, speed: 118, damage: 21,
    attackRange: 170, attackCooldown: 1.1, windup: 0.7, xp: 480, aggro: 2000, kind: 'melee', itemDropChance: 1,
  },
};

/**
 * Enemies spawn at the hero's level. Each level their experience grows by the same factor as the experience a level
 * needs, so a level always takes about the same number of kills (roughly five packs).
 */
export const levelGrowth = (level: number) => Math.pow(1.3, level - 1);
export const enemyXp = (def: EnemyDef, level: number) => Math.round(def.xp * levelGrowth(level));
export const enemyHealth = (def: EnemyDef, level: number) => Math.round(def.hp * (1 + (level - 1) * 0.3));
export const enemyDamage = (def: EnemyDef, level: number) => def.damage * (1 + (level - 1) * 0.17);
/**
 * Charon's health grows faster than a normal enemy's, because the hero's damage compounds with gear and passives.
 * On top of the usual 30% per level he gets another 12% per level, multiplied: about 2x the old health at level 10
 * and 3x at level 20.
 */
export const bossHealth = (def: EnemyDef, level: number) => Math.round(enemyHealth(def, level) * (1 + (level - 1) * 0.12));

/**
 * Mob density grows with the hero's level: one more pack on the shore every three levels (7 at level 1, 10 at
 * level 10), and one more shade in every pack every five levels (up to 2 more from level 11). Past level 10 the
 * shore holds twice as many packs: 20 at level 11, up to 24 from level 16.
 */
export const packsAlive = (level: number) => {
  const base = Math.min(12, 7 + Math.floor((level - 1) / 3));
  return level > 10 ? base * 2 : base;
};

/**
 * New heroes draw less attention: below level 5 enemies notice them from closer and give up the chase sooner.
 * 60% of the usual range at level 1, 10% more each level, the full range from level 5.
 */
export const aggroScale = (level: number) => (level >= 5 ? 1 : 0.6 + 0.1 * (level - 1));
export const extraShades = (level: number) => Math.min(2, Math.floor((level - 1) / 5));

/** Packs that spawn around the shore. */
export const PACKS: EnemyId[][] = [
  ['shade', 'shade', 'shade', 'shade', 'shade', 'shade'],
  ['boneHoplite', 'boneHoplite', 'shade', 'shade', 'shade'],
  ['lampad', 'lampad', 'shade', 'shade', 'boneHoplite'],
  ['shade', 'shade', 'shade', 'shade', 'lampad'],
  ['boneHoplite', 'lampad', 'shade', 'shade'],
  ['harpy', 'harpy', 'harpy', 'shade', 'shade'],
  ['harpy', 'harpy', 'lampad', 'shade', 'shade', 'shade'],
  ['bronzeBull', 'shade', 'shade', 'shade', 'shade'],
  ['bronzeBull', 'boneHoplite', 'harpy', 'harpy'],
  ['ker', 'shade', 'shade', 'shade', 'shade', 'shade'],
  ['ker', 'ker', 'boneHoplite', 'shade', 'shade'],
  ['ker', 'harpy', 'harpy', 'bronzeBull'],
];

/** The hero's level when each newer enemy starts to appear, so the first levels stay gentle. */
export const ENEMY_UNLOCK: Partial<Record<EnemyId, number>> = { harpy: 2, bronzeBull: 4, ker: 6 };

/** The packs that can spawn at this level: those whose every member has turned up by now. */
export const packsFor = (level: number) => PACKS.filter((pack) => pack.every((id) => (ENEMY_UNLOCK[id] ?? 1) <= level));
