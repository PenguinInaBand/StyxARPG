import { SKILLS, type BranchId, type SkillId } from './skills';

// The Hoplite's skill tree: three branches, each with 4 active skills (see skills.ts),
// 6 passives and 1 keystone. Tiers open as you spend points anywhere in the tree.

export type PassiveId =
  | 'drill' | 'bronzeSkin' | 'counterstroke' | 'resolve' | 'unbroken' | 'standFirm'
  | 'longShaft' | 'keenPoint' | 'measured' | 'findGap' | 'precision' | 'spearDancer'
  | 'rage' | 'hunger' | 'redMist' | 'feast' | 'wideSwings' | 'trance'
  | 'wallOfSparta' | 'returningSpear' | 'bloodied';

export type NodeId = SkillId | PassiveId;

export interface PassiveDef {
  id: PassiveId;
  name: string;
  branch: BranchId;
  tier: 1 | 2 | 3 | 4;
  maxRank: number;
  keystone?: boolean;
  text: (rank: number) => string;
}

/** Points that must already be spent in the tree before each tier opens. */
export const TIER_POINTS = [0, 5, 12, 20] as const;
/** Two skill points per level: 2 at level 1, 40 at level 20. The tree holds far more ranks than that. */
export const pointsForLevel = (level: number) => level * 2;
/** Resetting the tree is free up to level 5, then costs obols. */
export const resetCost = (level: number) => (level <= 5 ? 0 : level * 12);

export const BRANCHES: { id: BranchId; focus: string }[] = [
  { id: 'Phalanx', focus: 'Blocking and counterattacks' },
  { id: 'Dory', focus: 'Spear reach and precision' },
  { id: 'Fury of Ares', focus: 'Rage and area damage' },
];

const per = (n: number, unit = '%') => (r: number) => `${Math.round(n * Math.max(r, 1) * 10) / 10}${unit}`;

export const PASSIVES: PassiveDef[] = [
  // Phalanx
  { id: 'drill', name: 'Hoplon Drill', branch: 'Phalanx', tier: 1, maxRank: 3, text: (r) => `+${per(4)(r)} block chance.` },
  { id: 'bronzeSkin', name: 'Bronze Skin', branch: 'Phalanx', tier: 1, maxRank: 3, text: (r) => `+${per(10, '')(r)} armour.` },
  { id: 'counterstroke', name: 'Counterstroke', branch: 'Phalanx', tier: 2, maxRank: 3, text: (r) => `After you block, your next hit deals ${per(20)(r)} more damage.` },
  { id: 'resolve', name: "Bearer's Resolve", branch: 'Phalanx', tier: 2, maxRank: 2, text: (r) => `Every block gives you ${per(4, '')(r)} Valor.` },
  { id: 'unbroken', name: 'Unbroken Line', branch: 'Phalanx', tier: 3, maxRank: 3, text: (r) => `+${per(6)(r)} maximum health.` },
  { id: 'standFirm', name: 'Stand Firm', branch: 'Phalanx', tier: 3, maxRank: 2, text: (r) => `Take ${per(8)(r)} less damage while standing still.` },
  {
    id: 'wallOfSparta', name: 'Wall of Sparta', branch: 'Phalanx', tier: 4, maxRank: 1, keystone: true,
    text: () => '+10% block chance, and every blocked hit throws a spear back at the attacker for 150% weapon damage. You can no longer dodge.',
  },
  // Dory
  { id: 'longShaft', name: 'Long Shaft', branch: 'Dory', tier: 1, maxRank: 3, text: (r) => `Thrust and Sweeping Strike reach ${per(6)(r)} farther.` },
  { id: 'keenPoint', name: 'Keen Point', branch: 'Dory', tier: 1, maxRank: 3, text: (r) => `+${per(3)(r)} critical chance.` },
  { id: 'measured', name: 'Measured Strikes', branch: 'Dory', tier: 2, maxRank: 3, text: (r) => `+${per(5)(r)} attack speed.` },
  { id: 'findGap', name: 'Find the Gap', branch: 'Dory', tier: 2, maxRank: 2, text: (r) => `Hits on a Bone Hoplite's raised shield deal ${r >= 2 ? '75%' : '50%'} of their damage instead of 25%.` },
  { id: 'precision', name: 'Deadly Precision', branch: 'Dory', tier: 3, maxRank: 3, text: (r) => `+${per(15)(r)} critical damage.` },
  { id: 'spearDancer', name: 'Spear Dancer', branch: 'Dory', tier: 3, maxRank: 2, text: (r) => `+${per(5)(r)} movement speed.` },
  {
    id: 'returningSpear', name: 'Returning Spear', branch: 'Dory', tier: 4, maxRank: 1, keystone: true,
    text: () => 'Thrust becomes a thrown spear that flies out and back, hitting everything twice. Enemies right next to you take 20% less damage from it.',
  },
  // Fury of Ares
  { id: 'rage', name: 'Rage of Ares', branch: 'Fury of Ares', tier: 1, maxRank: 3, text: (r) => `+${per(5)(r)} damage.` },
  { id: 'hunger', name: 'Battle Hunger', branch: 'Fury of Ares', tier: 1, maxRank: 3, text: (r) => `Hits build ${per(2, '')(r)} more Valor.` },
  { id: 'redMist', name: 'Red Mist', branch: 'Fury of Ares', tier: 2, maxRank: 2, text: (r) => `War Cry and Bloodlust last ${per(25)(r)} longer.` },
  { id: 'feast', name: 'Feast of Ares', branch: 'Fury of Ares', tier: 2, maxRank: 3, text: (r) => `Each kill heals you for ${per(2)(r)} of your health.` },
  { id: 'wideSwings', name: 'Wide Swings', branch: 'Fury of Ares', tier: 3, maxRank: 3, text: (r) => `Sweeping Strike, Whirlwind of Bronze and Leap of Ares hit a ${per(8)(r)} larger area.` },
  { id: 'trance', name: 'Battle Trance', branch: 'Fury of Ares', tier: 3, maxRank: 2, text: (r) => `${per(6)(r)} shorter cooldowns.` },
  {
    id: 'bloodied', name: 'Bloodied', branch: 'Fury of Ares', tier: 4, maxRank: 1, keystone: true,
    text: () => 'Deal 40% more damage while below half health, but draughts heal half as much.',
  },
];

export const PASSIVE_BY_ID = Object.fromEntries(PASSIVES.map((p) => [p.id, p])) as Record<PassiveId, PassiveDef>;

export interface TreeNode { id: NodeId; branch: BranchId; tier: number; maxRank: number; kind: 'active' | 'passive' | 'keystone' }

export const NODES: TreeNode[] = [
  ...SKILLS.map((s) => ({ id: s.id as NodeId, branch: s.branch, tier: s.tier, maxRank: s.maxRank, kind: 'active' as const })),
  ...PASSIVES.map((p) => ({ id: p.id as NodeId, branch: p.branch, tier: p.tier, maxRank: p.maxRank, kind: p.keystone ? 'keystone' as const : 'passive' as const })),
];
export const NODE_BY_ID = Object.fromEntries(NODES.map((n) => [n.id, n])) as Record<NodeId, TreeNode>;
