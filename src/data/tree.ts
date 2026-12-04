import type { ClassId } from './classes';
import { SKILLS, type BranchId, type SkillId } from './skills';
import { ASCENSION_PASSIVES, type ArchetypeId } from './ascensions';

// Each class's skill tree: three branches, each with a basic attack and 4 active skills (see skills.ts),
// 6 passives and 1 keystone. Tiers open as the hero levels up.

export type PassiveId =
  | 'drill' | 'bronzeSkin' | 'counterstroke' | 'resolve' | 'unbroken' | 'standFirm'
  | 'longShaft' | 'keenPoint' | 'measured' | 'findGap' | 'precision' | 'spearDancer'
  | 'rage' | 'hunger' | 'redMist' | 'feast' | 'wideSwings' | 'trance'
  | 'wallOfSparta' | 'returningSpear' | 'bloodied'
  // Oracle
  | 'sunlit' | 'kindling' | 'longDay' | 'pyre' | 'radiance' | 'heliotrope'
  | 'charged' | 'quickened' | 'conduction' | 'staticField' | 'thunderous' | 'galvanic'
  | 'warded' | 'readSigns' | 'fatedHour' | 'seersCalm' | 'manyThreads' | 'wideSight'
  | 'midday' | 'eyeOfStorm' | 'foretold'
  // Psychopomp
  | 'gravewarden' | 'coldHands' | 'pallbearer' | 'soulBond' | 'chorus' | 'deathless'
  | 'blackWater' | 'riverWisdom' | 'deepCurrent' | 'undertowP' | 'coldDepths' | 'lethe'
  | 'paleHarvest' | 'greyRoots' | 'deathsDoor' | 'witheringTouch' | 'quietEnd' | 'asphodelStride'
  | 'legion' | 'unbreakableOath' | 'tollTaker'
  // Huntress
  | 'steadyAim' | 'drawWeight' | 'fletcher' | 'longShot' | 'keenEye' | 'quickDraw'
  | 'trapper' | 'predator' | 'bloodScent' | 'ironJaws' | 'packLeader' | 'huntersHide'
  | 'fleetFoot' | 'evasion' | 'shadowstep' | 'nightBorn' | 'tumblingShot' | 'nocturne'
  | 'deadeye' | 'apexPredator' | 'windrunner'
  // Ascensions (see ascensions.ts)
  | 'swiftFooted' | 'undyingWrath' | 'shieldAchilles' | 'mortalWound' | 'heelAchilles'
  | 'drillmaster' | 'warBanner' | 'tactician' | 'aegisAthena' | 'athenaWisdom'
  | 'serpentBlood' | 'sibylsSight' | 'laurelCrown' | 'tripodSmoke' | 'pythonSlayer'
  | 'oakHeart' | 'deepRoots' | 'thunderOak' | 'zeusFavour' | 'kingOfGods'
  | 'scytheEdge' | 'sleepsBrother' | 'lastRites' | 'mortalCoil' | 'loneReaper'
  | 'torchlight' | 'moonlessNight' | 'witchfire' | 'triformis' | 'queenCrossroads'
  | 'pointBlank' | 'amazonHide' | 'bloodedBow' | 'queensFavor' | 'daughterAres'
  | 'silverLight' | 'selenesGrace' | 'lunarTide' | 'endymion' | 'eclipse';

export type NodeId = SkillId | PassiveId;

export interface PassiveDef {
  id: PassiveId;
  cls: ClassId;
  name: string;
  branch: BranchId;
  tier: 1 | 2 | 3 | 4;
  maxRank: number;
  keystone?: boolean;
  /** The archetype whose ascension branch holds this passive. */
  asc?: ArchetypeId;
  text: (rank: number) => string;
}

/** The hero level each tier opens at, by tier (0 is the basic attacks). Points spent no longer matter. */
export const TIER_LEVELS = [1, 1, 3, 6, 10] as const;
/** Two skill points per level: 2 at level 1, 40 at level 20. The tree holds far more ranks than that. */
export const pointsForLevel = (level: number) => level * 2;
/** Resetting the tree is free up to level 5, then costs obols. */
export const resetCost = (level: number) => (level <= 5 ? 0 : level * 12);
/**
 * Taking back a single point (a rank or an upgrade) costs obols too, free up to level 5 like the full reset. It is
 * priced so that taking back every point one at a time costs a little more than the Reset tree button: at level 20,
 * 40 points at 7 obols is 280 against the button's 240.
 */
export const refundCost = (level: number) => (level <= 5 ? 0 : Math.ceil((resetCost(level) * 1.1) / pointsForLevel(level)));

export const BRANCHES: { id: BranchId; cls: ClassId; focus: string }[] = [
  { id: 'Phalanx', cls: 'hoplite', focus: 'Blocking and counterattacks' },
  { id: 'Dory', cls: 'hoplite', focus: 'Spear reach and precision' },
  { id: 'Fury of Ares', cls: 'hoplite', focus: 'Rage and area damage' },
  { id: 'Sunfire', cls: 'oracle', focus: "Apollo's light and burning" },
  { id: 'Storm', cls: 'oracle', focus: "Zeus's lightning and chains" },
  { id: 'Fate', cls: 'oracle', focus: 'Curses, foresight and time' },
  { id: 'Shades', cls: 'psychopomp', focus: 'Summoned dead' },
  { id: 'Styx', cls: 'psychopomp', focus: 'River curses and damage over time' },
  { id: 'Asphodel', cls: 'psychopomp', focus: 'Draining life' },
  { id: 'Bow', cls: 'huntress', focus: 'Archery and critical hits' },
  { id: 'Snares', cls: 'huntress', focus: 'Marks, traps and hounds' },
  { id: 'Night', cls: 'huntress', focus: 'Agility and ambush' },
];

const per = (n: number, unit = '%') => (r: number) => `${Math.round(n * Math.max(r, 1) * 10) / 10}${unit}`;

const HOPLITE_PASSIVES: Omit<PassiveDef, 'cls'>[] = [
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

const ORACLE_PASSIVES: Omit<PassiveDef, 'cls'>[] = [
  // Sunfire
  { id: 'sunlit', name: 'Sunlit', branch: 'Sunfire', tier: 1, maxRank: 3, text: (r) => `+${per(5)(r)} damage.` },
  { id: 'kindling', name: 'Kindling', branch: 'Sunfire', tier: 1, maxRank: 3, text: (r) => `Burns deal ${per(15)(r)} more damage.` },
  { id: 'longDay', name: 'Long Day', branch: 'Sunfire', tier: 2, maxRank: 3, text: (r) => `Insight refills ${per(10)(r)} faster.` },
  { id: 'pyre', name: 'Pyre', branch: 'Sunfire', tier: 2, maxRank: 2, text: (r) => `Burning enemies take ${per(8)(r)} more damage from you.` },
  { id: 'radiance', name: 'Radiance', branch: 'Sunfire', tier: 3, maxRank: 3, text: (r) => `+${per(6)(r)} maximum health.` },
  { id: 'heliotrope', name: 'Heliotrope', branch: 'Sunfire', tier: 3, maxRank: 2, text: (r) => `+${per(5)(r)} movement speed.` },
  {
    id: 'midday', name: 'Midday', branch: 'Sunfire', tier: 4, maxRank: 1, keystone: true,
    text: () => 'Burns never run out while you keep casting, but Insight refills 25% slower.',
  },
  // Storm
  { id: 'charged', name: 'Charged', branch: 'Storm', tier: 1, maxRank: 3, text: (r) => `+${per(3)(r)} critical chance.` },
  { id: 'quickened', name: 'Quickened', branch: 'Storm', tier: 1, maxRank: 3, text: (r) => `+${per(5)(r)} attack speed.` },
  { id: 'conduction', name: 'Conduction', branch: 'Storm', tier: 2, maxRank: 3, text: (r) => `Lightning skills deal ${per(10)(r)} more damage.` },
  { id: 'staticField', name: 'Static Field', branch: 'Storm', tier: 2, maxRank: 2, text: (r) => `Lightning hits give ${per(1, '')(r)} Insight.` },
  { id: 'thunderous', name: 'Thunderous', branch: 'Storm', tier: 3, maxRank: 3, text: (r) => `+${per(15)(r)} critical damage.` },
  { id: 'galvanic', name: 'Galvanic', branch: 'Storm', tier: 3, maxRank: 2, text: (r) => `${per(6)(r)} shorter cooldowns.` },
  {
    id: 'eyeOfStorm', name: 'Eye of the Storm', branch: 'Storm', tier: 4, maxRank: 1, keystone: true,
    text: () => 'Chain Lightning jumps 3 extra times, but each jump has a 1 in 6 chance to strike you for 5% of your health.',
  },
  // Fate
  { id: 'warded', name: 'Warded', branch: 'Fate', tier: 1, maxRank: 3, text: (r) => `+${per(10, '')(r)} armour.` },
  { id: 'readSigns', name: 'Read the Signs', branch: 'Fate', tier: 1, maxRank: 3, text: (r) => `Deal ${per(8)(r)} more damage to enemies that are marked, bound or slowed.` },
  { id: 'fatedHour', name: 'Fated Hour', branch: 'Fate', tier: 2, maxRank: 3, text: (r) => `Deal ${per(8)(r)} more damage to enemies below 30% health.` },
  { id: 'seersCalm', name: "Seer's Calm", branch: 'Fate', tier: 2, maxRank: 2, text: (r) => `Take ${per(6)(r)} less damage.` },
  { id: 'manyThreads', name: 'Many Threads', branch: 'Fate', tier: 3, maxRank: 2, text: (r) => `Thread of Fate binds ${per(1, '')(r)} more enem${r > 1 ? 'ies' : 'y'}.` },
  { id: 'wideSight', name: 'Wide Sight', branch: 'Fate', tier: 3, maxRank: 3, text: (r) => `Corona, Thunderhead, Foretell and Slow Time cover a ${per(10)(r)} larger area.` },
  {
    id: 'foretold', name: 'Foretold', branch: 'Fate', tier: 4, maxRank: 1, keystone: true,
    text: () => 'Your first hit on each enemy is always critical, but critical hits deal 30% less bonus damage.',
  },
];

const PSYCHOPOMP_PASSIVES: Omit<PassiveDef, 'cls'>[] = [
  // Shades
  { id: 'gravewarden', name: 'Gravewarden', branch: 'Shades', tier: 1, maxRank: 2, text: (r) => `Keep ${per(1, '')(r)} more shade${r > 1 ? 's' : ''} at once.` },
  { id: 'coldHands', name: 'Cold Hands', branch: 'Shades', tier: 1, maxRank: 3, text: (r) => `Your summons deal ${per(15)(r)} more damage.` },
  { id: 'pallbearer', name: 'Pallbearer', branch: 'Shades', tier: 2, maxRank: 3, text: (r) => `Your summons have ${per(25)(r)} more health.` },
  { id: 'soulBond', name: 'Soul Bond', branch: 'Shades', tier: 2, maxRank: 2, text: (r) => `When a summon strikes, you gain ${per(1, '')(r)} Soul${r > 1 ? 's' : ''}.` },
  { id: 'chorus', name: 'Chorus of the Dead', branch: 'Shades', tier: 3, maxRank: 2, text: (r) => `You deal ${per(3)(r)} more damage for each summon you have.` },
  { id: 'deathless', name: 'Deathless', branch: 'Shades', tier: 3, maxRank: 3, text: (r) => `+${per(6)(r)} maximum health.` },
  {
    id: 'legion', name: 'Legion', branch: 'Shades', tier: 4, maxRank: 1, keystone: true,
    text: () => 'No limit on shades, and Raise Shade has no cooldown, but every shade fades after 12 seconds whatever its upgrade.',
  },
  // Styx
  { id: 'blackWater', name: 'Black Water', branch: 'Styx', tier: 1, maxRank: 3, text: (r) => `Curses drown for ${per(15)(r)} more damage.` },
  { id: 'riverWisdom', name: 'River Wisdom', branch: 'Styx', tier: 1, maxRank: 3, text: (r) => `Hits give ${per(1, '')(r)} more Soul${r > 1 ? 's' : ''}.` },
  { id: 'deepCurrent', name: 'Deep Current', branch: 'Styx', tier: 2, maxRank: 3, text: (r) => `+${per(3)(r)} critical chance.` },
  { id: 'undertowP', name: 'Heavy Water', branch: 'Styx', tier: 2, maxRank: 2, text: (r) => `Cursed enemies move ${per(10)(r)} slower.` },
  { id: 'coldDepths', name: 'Cold Depths', branch: 'Styx', tier: 3, maxRank: 3, text: (r) => `Deal ${per(4)(r)} more damage to an enemy for each curse on it.` },
  { id: 'lethe', name: 'Waters of Lethe', branch: 'Styx', tier: 3, maxRank: 2, text: (r) => `${per(6)(r)} shorter cooldowns.` },
  {
    id: 'unbreakableOath', name: 'Unbreakable Oath', branch: 'Styx', tier: 4, maxRank: 1, keystone: true,
    text: () => 'When a cursed enemy dies, its curses pass to the two enemies nearest it, but every skill costs twice as many Souls.',
  },
  // Asphodel
  { id: 'paleHarvest', name: 'Pale Harvest', branch: 'Asphodel', tier: 1, maxRank: 3, text: (r) => `+${per(5)(r)} damage.` },
  { id: 'greyRoots', name: 'Grey Roots', branch: 'Asphodel', tier: 1, maxRank: 3, text: (r) => `+${per(10, '')(r)} armour.` },
  { id: 'deathsDoor', name: "Death's Door", branch: 'Asphodel', tier: 2, maxRank: 3, text: (r) => `Draining heals you ${per(20)(r)} more.` },
  { id: 'witheringTouch', name: 'Withering Touch', branch: 'Asphodel', tier: 2, maxRank: 2, text: (r) => `Deal ${per(8)(r)} more damage to enemies below half health.` },
  { id: 'quietEnd', name: 'Quiet End', branch: 'Asphodel', tier: 3, maxRank: 3, text: (r) => `Take ${per(5)(r)} less damage.` },
  { id: 'asphodelStride', name: 'Asphodel Stride', branch: 'Asphodel', tier: 3, maxRank: 2, text: (r) => `+${per(5)(r)} movement speed.` },
  {
    id: 'tollTaker', name: 'Toll Taker', branch: 'Asphodel', tier: 4, maxRank: 1, keystone: true,
    text: () => "Draining heals you twice as much, but you can't drink draughts and your health no longer refills on its own.",
  },
];

const HUNTRESS_PASSIVES: Omit<PassiveDef, 'cls'>[] = [
  // Bow
  { id: 'steadyAim', name: 'Steady Aim', branch: 'Bow', tier: 1, maxRank: 3, text: (r) => `+${per(3)(r)} critical chance.` },
  { id: 'drawWeight', name: 'Heavy Draw', branch: 'Bow', tier: 1, maxRank: 3, text: (r) => `+${per(5)(r)} damage.` },
  { id: 'fletcher', name: 'Fletcher', branch: 'Bow', tier: 2, maxRank: 2, text: (r) => `Hits give ${per(1, '')(r)} more Focus.` },
  { id: 'longShot', name: 'Long Shot', branch: 'Bow', tier: 2, maxRank: 3, text: (r) => `Deal ${per(6)(r)} more damage to enemies more than 300 away from you.` },
  { id: 'keenEye', name: 'Keen Eye', branch: 'Bow', tier: 3, maxRank: 3, text: (r) => `+${per(15)(r)} critical damage.` },
  { id: 'quickDraw', name: 'Quick Draw', branch: 'Bow', tier: 3, maxRank: 3, text: (r) => `+${per(5)(r)} attack speed.` },
  {
    id: 'deadeye', name: 'Deadeye', branch: 'Bow', tier: 4, maxRank: 1, keystone: true,
    text: () => 'Your critical chance is doubled, but enemies within 180 of you take 40% less damage from you.',
  },
  // Snares
  { id: 'trapper', name: 'Trapper', branch: 'Snares', tier: 1, maxRank: 2, text: (r) => `Keep ${per(1, '')(r)} more snare${r > 1 ? 's' : ''} set at once.` },
  { id: 'predator', name: 'Predator', branch: 'Snares', tier: 1, maxRank: 3, text: (r) => `Your quarry takes a further ${per(5)(r)} more damage from you.` },
  { id: 'bloodScent', name: 'Blood Scent', branch: 'Snares', tier: 2, maxRank: 2, text: (r) => `Kills give ${per(3, '')(r)} Focus.` },
  { id: 'ironJaws', name: 'Iron Jaws', branch: 'Snares', tier: 2, maxRank: 3, text: (r) => `Snares and thorns deal ${per(15)(r)} more damage.` },
  { id: 'packLeader', name: 'Pack Leader', branch: 'Snares', tier: 3, maxRank: 3, text: (r) => `Hounds bite ${per(15)(r)} harder and run ${per(10)(r)} faster.` },
  { id: 'huntersHide', name: "Hunter's Hide", branch: 'Snares', tier: 3, maxRank: 3, text: (r) => `+${per(10, '')(r)} armour.` },
  {
    id: 'apexPredator', name: 'Apex Predator', branch: 'Snares', tier: 4, maxRank: 1, keystone: true,
    text: () => 'Only one enemy can be your quarry, but it takes twice the bonus damage. Every other enemy takes 15% less from you.',
  },
  // Night
  { id: 'fleetFoot', name: 'Fleet Foot', branch: 'Night', tier: 1, maxRank: 3, text: (r) => `+${per(5)(r)} movement speed.` },
  { id: 'evasion', name: 'Evasion', branch: 'Night', tier: 1, maxRank: 3, text: (r) => `${per(4)(r)} chance to evade a hit entirely.` },
  { id: 'shadowstep', name: 'Shadowstep', branch: 'Night', tier: 2, maxRank: 2, text: (r) => `Your dodge roll recharges ${per(15)(r)} faster.` },
  { id: 'nightBorn', name: 'Night-Born', branch: 'Night', tier: 2, maxRank: 3, text: (r) => `+${per(6)(r)} maximum health.` },
  { id: 'tumblingShot', name: 'Tumbling Shot', branch: 'Night', tier: 3, maxRank: 2, text: (r) => `Dodging looses ${r > 1 ? 'two arrows' : 'an arrow'} at the nearest enemy for 80% weapon damage.` },
  { id: 'nocturne', name: 'Nocturne', branch: 'Night', tier: 3, maxRank: 2, text: (r) => `${per(6)(r)} shorter cooldowns.` },
  {
    id: 'windrunner', name: 'Windrunner', branch: 'Night', tier: 4, maxRank: 1, keystone: true,
    text: () => 'Your dodge roll recharges twice as fast and gives 15 Focus, but you take 25% more damage.',
  },
];

export const PASSIVES: PassiveDef[] = [
  ...HOPLITE_PASSIVES.map((p) => ({ ...p, cls: 'hoplite' as const })),
  ...ORACLE_PASSIVES.map((p) => ({ ...p, cls: 'oracle' as const })),
  ...PSYCHOPOMP_PASSIVES.map((p) => ({ ...p, cls: 'psychopomp' as const })),
  ...HUNTRESS_PASSIVES.map((p) => ({ ...p, cls: 'huntress' as const })),
  ...ASCENSION_PASSIVES,
];

export const PASSIVE_BY_ID = Object.fromEntries(PASSIVES.map((p) => [p.id, p])) as Record<PassiveId, PassiveDef>;

export interface TreeNode { id: NodeId; cls: ClassId; branch: BranchId; tier: number; maxRank: number; kind: 'active' | 'passive' | 'keystone'; basic?: boolean; asc?: ArchetypeId }

export const NODES: TreeNode[] = [
  ...SKILLS.map((s) => ({ id: s.id as NodeId, cls: s.cls, branch: s.branch, tier: s.tier, maxRank: s.maxRank, kind: 'active' as const, basic: !!s.basic, asc: s.asc })),
  ...PASSIVES.map((p) => ({ id: p.id as NodeId, cls: p.cls, branch: p.branch, tier: p.tier, maxRank: p.maxRank, kind: p.keystone ? 'keystone' as const : 'passive' as const, asc: p.asc })),
];
export const NODE_BY_ID = Object.fromEntries(NODES.map((n) => [n.id, n])) as Record<NodeId, TreeNode>;
