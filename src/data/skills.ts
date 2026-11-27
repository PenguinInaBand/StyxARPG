// The Hoplite's active skills. Each one sits in a branch and tier of the skill tree,
// takes 1 to 5 ranks, and offers a choice of two upgrades once it reaches rank 2.

export type SkillId =
  | 'thrust' | 'sweep' | 'javelin' | 'skewer'
  | 'bash' | 'aspis' | 'charge' | 'wall'
  | 'warcry' | 'whirl' | 'leap' | 'bloodlust';

export type BranchId = 'Phalanx' | 'Dory' | 'Fury of Ares';
/** Skill bar slots. Left click is always Thrust; the rest are chosen in the skill tree. */
export type BarSlot = 'RMB' | '1' | '2' | '3' | '4';
export const BAR_SLOTS: BarSlot[] = ['RMB', '1', '2', '3', '4'];

export interface UpgradeDef { name: string; text: string }

export interface SkillDef {
  id: SkillId;
  name: string;
  branch: BranchId;
  tier: 1 | 2 | 3 | 4;
  maxRank: number;
  /** Seconds. Thrust, Sweeping Strike and Javelin Volley scale with attack speed instead of cooldown reduction. */
  cooldown: number;
  /** Valor spent. */
  cost: number;
  /** Damage as a multiple of weapon damage at rank 1. */
  mult: number;
  range: number;
  /** Width of the hit cone in degrees. */
  arc: number;
  /** What the skill does at a given rank. */
  text: (rank: number) => string;
  upgrades: [UpgradeDef, UpgradeDef];
}

const pct = (n: number) => `${Math.round(n * 100)}%`;
/** Damage multiplier at a rank: +15% for every rank after the first. */
export const rankScale = (rank: number) => 1 + 0.15 * Math.max(0, rank - 1);

export const SKILLS: SkillDef[] = [
  // ------------------------------------------------------------ Dory
  {
    id: 'thrust', name: 'Thrust', branch: 'Dory', tier: 1, maxRank: 5, cooldown: 0.55, cost: 0, mult: 1, range: 92, arc: 40,
    text: (r) => `Stab forward for ${pct(rankScale(r))} weapon damage. Each hit builds Valor.`,
    upgrades: [
      { name: 'Piercing Point', text: 'Thrust reaches 30% farther.' },
      { name: 'Rapid Thrusts', text: 'Thrust attacks 20% faster and each hit builds 4 more Valor.' },
    ],
  },
  {
    id: 'sweep', name: 'Sweeping Strike', branch: 'Dory', tier: 2, maxRank: 5, cooldown: 0.7, cost: 25, mult: 1.4, range: 110, arc: 160,
    text: (r) => `Swing in a wide arc for ${pct(1.4 * rankScale(r))} weapon damage, knocking enemies back.`,
    upgrades: [
      { name: 'Full Circle', text: 'The swing goes all the way around you.' },
      { name: 'Bleeding Edge', text: 'Enemies hit bleed for 60% weapon damage over 3 seconds.' },
    ],
  },
  {
    id: 'javelin', name: 'Javelin Volley', branch: 'Dory', tier: 3, maxRank: 5, cooldown: 0.9, cost: 35, mult: 1.2, range: 700, arc: 24,
    text: (r) => `Hurl three javelins that pierce every enemy for ${pct(1.2 * rankScale(r))} weapon damage.`,
    upgrades: [
      { name: 'Five Javelins', text: 'Throw five javelins in a wider fan.' },
      { name: "Hunter's Volley", text: 'Each javelin that hits gives back 4 Valor.' },
    ],
  },
  {
    id: 'skewer', name: 'Skewer', branch: 'Dory', tier: 4, maxRank: 5, cooldown: 3, cost: 20, mult: 2.2, range: 170, arc: 0,
    text: (r) => `Lunge forward, running through everything in your path for ${pct(2.2 * rankScale(r))} weapon damage with +30% critical chance.`,
    upgrades: [
      { name: 'Impale', text: 'Enemies you run through are stunned for 1 second.' },
      { name: 'Through and Through', text: 'Skewer always lands a critical hit.' },
    ],
  },
  // ------------------------------------------------------------ Phalanx
  {
    id: 'bash', name: 'Shield Bash', branch: 'Phalanx', tier: 1, maxRank: 5, cooldown: 5, cost: 0, mult: 1.5, range: 80, arc: 70,
    text: (r) => `Slam your shield forward for ${pct(1.5 * rankScale(r))} weapon damage and stun for 1.5 seconds. Stunned Bone Hoplites lose their guard.`,
    upgrades: [
      { name: 'Concussive Rim', text: 'The stun lasts 1 second longer, and stunned enemies take 20% more damage from you.' },
      { name: 'Ringing Blow', text: 'The bash hits everything around you, not just in front.' },
    ],
  },
  {
    id: 'aspis', name: 'Raise the Aspis', branch: 'Phalanx', tier: 2, maxRank: 5, cooldown: 12, cost: 0, mult: 0, range: 0, arc: 0,
    text: (r) => `Raise your shield for ${(3 + 0.5 * (r - 1)).toFixed(1)} seconds: +40% block chance, and every block gives 10 Valor.`,
    upgrades: [
      { name: 'Riposte', text: 'While raised, every block strikes the attacker back for 100% weapon damage.' },
      { name: 'Tortoise', text: 'While raised, hits you fail to block deal 30% less damage.' },
    ],
  },
  {
    id: 'charge', name: 'Phalanx Charge', branch: 'Phalanx', tier: 3, maxRank: 5, cooldown: 7, cost: 0, mult: 1.1, range: 270, arc: 0,
    text: (r) => `Charge toward the cursor, dealing ${pct(1.1 * rankScale(r))} weapon damage and throwing aside everything in your path.`,
    upgrades: [
      { name: 'Trampling', text: 'Enemies you run over are stunned for 1 second.' },
      { name: 'Shield Wall Charge', text: 'You take no damage while charging, and gain 15 Valor for each enemy hit.' },
    ],
  },
  {
    id: 'wall', name: 'Bronze Wall', branch: 'Phalanx', tier: 4, maxRank: 5, cooldown: 20, cost: 0, mult: 1, range: 120, arc: 0,
    text: (r) => `Plant a wall of bronze shields in front of you for ${5 + (r - 1)} seconds. Enemies and their fire can't pass it, but you can. Planting it hits for ${pct(rankScale(r))} weapon damage.`,
    upgrades: [
      { name: 'Spiked Wall', text: 'Enemies touching the wall take 50% weapon damage every half second.' },
      { name: 'Living Wall', text: 'The wall lasts twice as long.' },
    ],
  },
  // ------------------------------------------------------------ Fury of Ares
  {
    id: 'warcry', name: 'War Cry', branch: 'Fury of Ares', tier: 1, maxRank: 5, cooldown: 18, cost: 0, mult: 0, range: 0, arc: 0,
    text: (r) => `Gain 30 Valor and deal ${pct(0.3 + 0.05 * (r - 1))} more damage for 6 seconds.`,
    upgrades: [
      { name: 'Terrifying Cry', text: 'Enemies near you are stunned for 1.5 seconds.' },
      { name: 'Rallying Cry', text: 'Also heals you for 20% of your health.' },
    ],
  },
  {
    id: 'whirl', name: 'Whirlwind of Bronze', branch: 'Fury of Ares', tier: 2, maxRank: 5, cooldown: 6, cost: 30, mult: 0.45, range: 120, arc: 360,
    text: (r) => `Spin for 1.6 seconds, hitting everything around you for ${pct(0.45 * rankScale(r))} weapon damage four times a second. You can move while spinning.`,
    upgrades: [
      { name: 'Vortex', text: 'The spin drags nearby enemies toward you.' },
      { name: 'Bronze Gale', text: 'The spin lasts 50% longer.' },
    ],
  },
  {
    id: 'leap', name: 'Leap of Ares', branch: 'Fury of Ares', tier: 3, maxRank: 5, cooldown: 10, cost: 0, mult: 2, range: 320, arc: 0,
    text: (r) => `Leap toward the cursor and crash down for ${pct(2 * rankScale(r))} weapon damage around you. You can't be hit in the air.`,
    upgrades: [
      { name: 'Earthshaker', text: 'The landing stuns enemies for 1.5 seconds.' },
      { name: "War God's Fall", text: 'The landing hits a 50% wider area for 30% more damage.' },
    ],
  },
  {
    id: 'bloodlust', name: 'Bloodlust', branch: 'Fury of Ares', tier: 4, maxRank: 5, cooldown: 25, cost: 0, mult: 0, range: 0, arc: 0,
    text: (r) => `For ${8 + (r - 1)} seconds, attack 30% faster and every hit heals you for 1.5% of your health (up to 8% a second).`,
    upgrades: [
      { name: 'Frenzy', text: 'Each kill adds 1 second to Bloodlust.' },
      { name: 'Gorge', text: 'Bloodlust heals twice as much.' },
    ],
  },
];

export const SKILL_BY_ID = Object.fromEntries(SKILLS.map((s) => [s.id, s])) as Record<SkillId, SkillDef>;

/** Skills whose timer is an attack time that scales with attack speed. */
export const SPEED_SCALED: SkillId[] = ['thrust', 'sweep', 'javelin'];
