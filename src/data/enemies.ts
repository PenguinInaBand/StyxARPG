export type EnemyId = 'shade' | 'boneHoplite' | 'lampad';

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
};

/** Packs that spawn around the shore. */
export const PACKS: EnemyId[][] = [
  ['shade', 'shade', 'shade', 'shade', 'shade', 'shade'],
  ['boneHoplite', 'boneHoplite', 'shade', 'shade', 'shade'],
  ['lampad', 'lampad', 'shade', 'shade', 'boneHoplite'],
  ['shade', 'shade', 'shade', 'shade', 'lampad'],
  ['boneHoplite', 'lampad', 'shade', 'shade'],
];
