// Every class's active skills. Each one sits in a branch and tier of its class's skill tree,
// takes 1 to 5 ranks, and offers a choice of two upgrades once it reaches rank 2.
// Each class also has three basic attacks (tier 0), one per branch. They cost nothing, go on left click,
// and only one can be picked at a time.

import type { ClassId } from './classes';
import { ASCENSION_SKILLS, type ArchetypeId } from './ascensions';

export type SkillId =
  // Hoplite
  | 'thrust' | 'sweep' | 'javelin' | 'skewer'
  | 'bash' | 'aspis' | 'charge' | 'wall'
  | 'warcry' | 'whirl' | 'leap' | 'bloodlust'
  | 'shieldRim' | 'cleave' | 'poleVault'
  // Oracle
  | 'sunbolt' | 'lance' | 'corona' | 'chariot'
  | 'spark' | 'chain' | 'thunderhead' | 'aegisStorm'
  | 'foretell' | 'thread' | 'slowtime' | 'moirai'
  | 'staticArc' | 'fateNeedle' | 'sunstep'
  // Psychopomp
  | 'raiseShade' | 'shadeHoplite' | 'boundFury' | 'procession'
  | 'styxTouch' | 'mire' | 'blackCurrent' | 'oath'
  | 'wither' | 'greyBloom' | 'harvest' | 'fieldAsphodel'
  | 'soulLash' | 'siphon' | 'riverGlide'
  // Huntress
  | 'looseArrow' | 'volley' | 'heartseeker' | 'silverMoon'
  | 'markQuarry' | 'snare' | 'thornbriar' | 'hounds'
  | 'vault' | 'shadowCloak' | 'arrowWheel' | 'nightHunt'
  | 'barbedShot' | 'moonKnives' | 'aimedShot'
  // Ascension signature skills (see ascensions.ts)
  | 'achillesCharge' | 'formPhalanx' | 'pythonCoil' | 'oakDodona' | 'gentleDeath' | 'crossroads' | 'penthesileaCharge' | 'moonfall';

export type BranchId = 'Phalanx' | 'Dory' | 'Fury of Ares' | 'Sunfire' | 'Storm' | 'Fate' | 'Shades' | 'Styx' | 'Asphodel' | 'Bow' | 'Snares' | 'Night'
  // Ascension branches, one per archetype
  | 'Myrmidon' | 'Strategos' | 'Pythia of Delphi' | 'Voice of Dodona' | 'Reaper of Thanatos' | 'Torchbearer of Hecate' | 'Amazon' | 'Moon-Sworn of Selene';
/** Skill bar slots. Left click is always the chosen basic attack; the rest are chosen in the skill tree. */
export type BarSlot = 'RMB' | '1' | '2' | '3' | '4';
export const BAR_SLOTS: BarSlot[] = ['RMB', '1', '2', '3', '4'];
/** The key each slot is cast with. Slots keep their old ids ('1' to '4') so saves carry over. */
export const SLOT_KEY: Record<'LMB' | BarSlot, string> = { LMB: 'LMB', RMB: 'RMB', 1: 'Q', 2: 'E', 3: 'R', 4: 'F' };

export interface UpgradeDef { name: string; text: string }

export interface SkillDef {
  id: SkillId;
  cls: ClassId;
  name: string;
  branch: BranchId;
  /** 0 for basic attacks, which sit in their own row above tier I. */
  tier: 0 | 1 | 2 | 3 | 4;
  /** Basic attacks cost nothing and go on left click. A hero has exactly one picked at a time. */
  basic?: true;
  /** Skills that move the hero across the field. */
  mobility?: true;
  /** The archetype whose ascension branch holds this skill. */
  asc?: ArchetypeId;
  maxRank: number;
  /** Seconds. Thrust, Sweeping Strike and Javelin Volley scale with attack speed instead of cooldown reduction. */
  cooldown: number;
  /** Valor, Insight, Souls or Focus spent. */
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

const HOPLITE: Omit<SkillDef, 'cls'>[] = [
  // ------------------------------------------------------------ Dory
  {
    id: 'thrust', name: 'Thrust', branch: 'Dory', tier: 0, basic: true, maxRank: 5, cooldown: 0.55, cost: 0, mult: 1, range: 92, arc: 40,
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
    id: 'skewer', name: 'Skewer', branch: 'Dory', tier: 4, mobility: true, maxRank: 5, cooldown: 3, cost: 20, mult: 2.2, range: 170, arc: 0,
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
    id: 'charge', name: 'Phalanx Charge', branch: 'Phalanx', tier: 3, mobility: true, maxRank: 5, cooldown: 7, cost: 0, mult: 1.1, range: 270, arc: 0,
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
    id: 'leap', name: 'Leap of Ares', branch: 'Fury of Ares', tier: 3, mobility: true, maxRank: 5, cooldown: 10, cost: 0, mult: 2, range: 320, arc: 0,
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
  // ------------------------------------------------------------ added with the level-gated tree
  {
    id: 'shieldRim', name: 'Rim Strike', branch: 'Phalanx', tier: 0, basic: true, maxRank: 5, cooldown: 0.6, cost: 0, mult: 0.85, range: 86, arc: 120,
    text: (r) => `Strike with the rim of your shield in a wide arc for ${pct(0.85 * rankScale(r))} weapon damage, pushing enemies back. Each hit builds Valor.`,
    upgrades: [
      { name: 'Dazing Rim', text: 'Each enemy hit has a 20% chance to be stunned for 1 second.' },
      { name: 'Guarded Strike', text: 'For 1.5 seconds after a Rim Strike lands, you take 20% less damage.' },
    ],
  },
  {
    id: 'cleave', name: 'Cleave', branch: 'Fury of Ares', tier: 0, basic: true, maxRank: 5, cooldown: 0.85, cost: 0, mult: 1.2, range: 108, arc: 150,
    text: (r) => `Hack in a broad arc for ${pct(1.2 * rankScale(r))} weapon damage. Slower than Thrust, but it hits everything in front of you. Each hit builds Valor.`,
    upgrades: [
      { name: 'Rending Cleave', text: 'Enemies hit bleed for 50% weapon damage over 3 seconds.' },
      { name: 'Butcher', text: 'Cleave deals 30% more damage to enemies below half health.' },
    ],
  },
  {
    id: 'poleVault', name: 'Pole Vault', branch: 'Dory', tier: 1, mobility: true, maxRank: 5, cooldown: 6, cost: 0, mult: 1.3, range: 260, arc: 100,
    text: (r) => `Plant your spear and vault up to 260 toward the cursor, landing with a stab for ${pct(1.3 * rankScale(r))} weapon damage to everything in front of you. You can't be hit in the air.`,
    upgrades: [
      { name: 'Light Step', text: 'Pole Vault recharges 2 seconds faster.' },
      { name: 'Pinning Landing', text: 'The landing stab stuns enemies for 1 second.' },
    ],
  },
];

const ORACLE: Omit<SkillDef, 'cls'>[] = [
  // ------------------------------------------------------------ Sunfire
  {
    id: 'sunbolt', name: 'Sunbolt', branch: 'Sunfire', tier: 0, basic: true, maxRank: 5, cooldown: 0.5, cost: 0, mult: 1, range: 560, arc: 0,
    text: (r) => `Fire a bolt of sunlight for ${pct(rankScale(r))} weapon damage. Each hit gives back Insight.`,
    upgrades: [
      { name: 'Searing Bolt', text: 'Sunbolt sets enemies burning for 40% weapon damage over 3 seconds.' },
      { name: 'Twin Suns', text: 'Fire two bolts at once, side by side.' },
    ],
  },
  {
    id: 'lance', name: 'Solar Lance', branch: 'Sunfire', tier: 2, maxRank: 5, cooldown: 1.1, cost: 30, mult: 1.8, range: 460, arc: 0,
    text: (r) => `A beam of light pierces everything in a line for ${pct(1.8 * rankScale(r))} weapon damage.`,
    upgrades: [
      { name: 'Zenith', text: 'The beam deals 50% more damage to burning enemies.' },
      { name: 'Long Light', text: 'The beam reaches 50% farther and is twice as wide.' },
    ],
  },
  {
    id: 'corona', name: 'Corona', branch: 'Sunfire', tier: 3, maxRank: 5, cooldown: 12, cost: 0, mult: 0.5, range: 130, arc: 0,
    text: (r) => `Wreathe yourself in fire for 6 seconds, burning everything near you for ${pct(0.5 * rankScale(r))} weapon damage twice a second.`,
    upgrades: [
      { name: 'Solar Flare', text: 'When Corona ends it explodes for 200% weapon damage.' },
      { name: 'Warm Light', text: 'While Corona burns, you heal 1.5% of your health every second.' },
    ],
  },
  {
    id: 'chariot', name: 'Chariot of Helios', branch: 'Sunfire', tier: 4, maxRank: 5, cooldown: 16, cost: 40, mult: 3, range: 900, arc: 0,
    text: (r) => `The sun's chariot thunders across the shore toward the cursor, hitting everything it passes for ${pct(3 * rankScale(r))} weapon damage and setting it burning.`,
    upgrades: [
      { name: 'Twin Horses', text: 'Two chariots ride out, either side of the first.' },
      { name: 'Trail of Fire', text: 'The chariot leaves burning ground that deals 40% weapon damage twice a second.' },
    ],
  },
  // ------------------------------------------------------------ Storm
  {
    id: 'spark', name: 'Spark', branch: 'Storm', tier: 1, maxRank: 5, cooldown: 0.35, cost: 8, mult: 0.55, range: 260, arc: 0,
    text: (r) => `Throw three crackling sparks toward the cursor, each dealing ${pct(0.55 * rankScale(r))} weapon damage.`,
    upgrades: [
      { name: 'Static', text: 'Every spark that hits gives back 2 Insight.' },
      { name: 'Overcharge', text: 'Sparks pass through enemies and keep going.' },
    ],
  },
  {
    id: 'chain', name: 'Chain Lightning', branch: 'Storm', tier: 2, maxRank: 5, cooldown: 0.9, cost: 25, mult: 1.4, range: 460, arc: 0,
    text: (r) => `Lightning strikes the enemy nearest the cursor for ${pct(1.4 * rankScale(r))} weapon damage, then jumps to 4 more, losing 10% each jump.`,
    upgrades: [
      { name: 'Forked', text: 'The lightning jumps 2 more times.' },
      { name: 'Conductive', text: 'Each jump deals 10% more damage instead of less.' },
    ],
  },
  {
    id: 'thunderhead', name: 'Thunderhead', branch: 'Storm', tier: 3, maxRank: 5, cooldown: 14, cost: 30, mult: 1.6, range: 160, arc: 0,
    text: (r) => `Call a storm cloud at the cursor for 5 seconds. It strikes an enemy beneath it every 0.6 seconds for ${pct(1.6 * rankScale(r))} weapon damage.`,
    upgrades: [
      { name: 'Squall', text: 'The cloud strikes twice as often.' },
      { name: 'Following Storm', text: 'The cloud follows you instead of staying put.' },
    ],
  },
  {
    id: 'aegisStorm', name: 'Aegis of Storms', branch: 'Storm', tier: 4, maxRank: 5, cooldown: 20, cost: 0, mult: 0.6, range: 180, arc: 0,
    text: (r) => `For 6 seconds a storm shield soaks up damage equal to ${Math.round(25 + 5 * (r - 1))}% of your health, and shocks the two nearest enemies for ${pct(0.6 * rankScale(r))} weapon damage twice a second.`,
    upgrades: [
      { name: 'Thunder Ward', text: 'When the shield breaks or ends, it blasts everything around you for 250% weapon damage.' },
      { name: 'Storm Skin', text: 'The shield soaks up 50% more.' },
    ],
  },
  // ------------------------------------------------------------ Fate
  {
    id: 'foretell', name: 'Foretell', branch: 'Fate', tier: 1, maxRank: 5, cooldown: 6, cost: 15, mult: 0, range: 150, arc: 0,
    text: (r) => `Mark every enemy near the cursor for 8 seconds. Marked enemies take ${Math.round(20 + 4 * (r - 1))}% more damage from you.`,
    upgrades: [
      { name: 'Doom Foretold', text: 'Marked enemies explode when they die, dealing 100% weapon damage around them.' },
      { name: 'Clear Sight', text: 'Marks last twice as long and add another 10% damage.' },
    ],
  },
  {
    id: 'thread', name: 'Thread of Fate', branch: 'Fate', tier: 2, maxRank: 5, cooldown: 8, cost: 20, mult: 0, range: 200, arc: 0,
    text: (r) => `Bind up to 4 enemies near the cursor together for ${6 + (r - 1)} seconds. Damage you deal to one is shared at 40% with the others.`,
    upgrades: [
      { name: 'Tangled', text: 'Bound enemies move 40% slower.' },
      { name: 'Snapped Thread', text: 'When a bound enemy dies, the others take 150% weapon damage.' },
    ],
  },
  {
    id: 'slowtime', name: 'Slow Time', branch: 'Fate', tier: 3, maxRank: 5, cooldown: 16, cost: 25, mult: 0, range: 170, arc: 0,
    text: (r) => `Slow time in a circle at the cursor for ${5 + 0.5 * (r - 1)} seconds. Enemies and their missiles inside move 60% slower.`,
    upgrades: [
      { name: 'Stopped Hour', text: 'Enemies are frozen for 1 second the first time they enter.' },
      { name: 'Borrowed Time', text: 'Your cooldowns recover twice as fast while you stand inside.' },
    ],
  },
  {
    id: 'moirai', name: "Moirai's Cut", branch: 'Fate', tier: 4, maxRank: 5, cooldown: 12, cost: 40, mult: 4, range: 520, arc: 0,
    text: (r) => `Atropos cuts the thread of the enemy nearest the cursor for ${pct(4 * rankScale(r))} weapon damage, doubled below 30% health. If it dies, the cooldown resets.`,
    upgrades: [
      { name: 'Atropos', text: 'Enemies below 20% health are cut down outright.' },
      { name: 'Three Sisters', text: 'Two more enemies nearby are cut for half damage.' },
    ],
  },
  // ------------------------------------------------------------ added with the level-gated tree
  {
    id: 'staticArc', name: 'Static Arc', branch: 'Storm', tier: 0, basic: true, maxRank: 5, cooldown: 0.55, cost: 0, mult: 0.7, range: 420, arc: 0,
    text: (r) => `A crackling arc leaps to the enemy nearest the cursor for ${pct(0.7 * rankScale(r))} weapon damage, then jumps to one more enemy nearby. Each hit gives back Insight.`,
    upgrades: [
      { name: 'Branching Arc', text: 'The arc jumps 2 more times.' },
      { name: 'Shock', text: 'Each hit has a 15% chance to stun for half a second.' },
    ],
  },
  {
    id: 'fateNeedle', name: "Fate's Needle", branch: 'Fate', tier: 0, basic: true, maxRank: 5, cooldown: 0.5, cost: 0, mult: 0.85, range: 540, arc: 0,
    text: (r) => `Fire a silver needle for ${pct(0.85 * rankScale(r))} weapon damage that marks the enemy for 2 seconds, as Foretell does. Each hit gives back Insight.`,
    upgrades: [
      { name: 'Threaded Needle', text: 'Needles fly through every enemy in their path.' },
      { name: 'Long Omen', text: 'The mark lasts 6 seconds.' },
    ],
  },
  {
    id: 'sunstep', name: 'Sunstep', branch: 'Sunfire', tier: 1, mobility: true, maxRank: 5, cooldown: 7, cost: 15, mult: 1, range: 280, arc: 0,
    text: (r) => `Vanish in a flash and reappear up to 280 toward the cursor, scorching everything near where you land for ${pct(rankScale(r))} weapon damage and setting it burning.`,
    upgrades: [
      { name: 'Blinding Flash', text: 'Enemies near where you land are stunned for 1 second.' },
      { name: "Dawn's Haste", text: 'Sunstep recharges 3 seconds faster.' },
    ],
  },
];

const PSYCHOPOMP: Omit<SkillDef, 'cls'>[] = [
  // ------------------------------------------------------------ Shades
  {
    id: 'raiseShade', name: 'Raise Shade', branch: 'Shades', tier: 1, maxRank: 5, cooldown: 1, cost: 20, mult: 0.45, range: 0, arc: 0,
    text: (r) => `Call a shade from the river to fight beside you for 20 seconds. It strikes for ${pct(0.45 * rankScale(r))} weapon damage. You can keep 3 at once.`,
    upgrades: [
      { name: 'Restless Dead', text: 'Shades stay until they are destroyed.' },
      { name: 'Grave Chill', text: 'Shade hits slow enemies by 30% for 2 seconds.' },
    ],
  },
  {
    id: 'shadeHoplite', name: 'Shade Hoplite', branch: 'Shades', tier: 2, maxRank: 5, cooldown: 14, cost: 35, mult: 0.9, range: 0, arc: 0,
    text: (r) => `Raise a dead hoplite for 25 seconds. Enemies near it attack it instead of you. It strikes for ${pct(0.9 * rankScale(r))} weapon damage and has ${100 + 20 * (r - 1)}% of your health.`,
    upgrades: [
      { name: 'Bronze Dead', text: 'The hoplite takes 40% less damage.' },
      { name: 'Shield Bearer', text: 'Its blows stun enemies for 1 second.' },
    ],
  },
  {
    id: 'boundFury', name: 'Bound Fury', branch: 'Shades', tier: 3, maxRank: 5, cooldown: 16, cost: 30, mult: 0.8, range: 0, arc: 0,
    text: (r) => `Bind an Erinys to your will for 10 seconds. She flies between enemies, lashing three of them a second for ${pct(0.8 * rankScale(r))} weapon damage.`,
    upgrades: [
      { name: 'Vengeance', text: 'Her lashes deal twice as much to enemies below half health.' },
      { name: 'Unbound', text: 'She stays 5 seconds longer.' },
    ],
  },
  {
    id: 'procession', name: 'Procession', branch: 'Shades', tier: 4, maxRank: 5, cooldown: 18, cost: 45, mult: 2.4, range: 700, arc: 0,
    text: (r) => `Six of the dead march out toward the cursor, passing through everything for ${pct(2.4 * rankScale(r))} weapon damage.`,
    upgrades: [
      { name: 'Those Who Remain', text: 'Three of the marchers stay behind as shades.' },
      { name: 'Grand Procession', text: 'Twelve march instead of six, in a wider column.' },
    ],
  },
  // ------------------------------------------------------------ Styx
  {
    id: 'styxTouch', name: 'Styx Touch', branch: 'Styx', tier: 0, basic: true, maxRank: 5, cooldown: 0.55, cost: 0, mult: 0.8, range: 480, arc: 0,
    text: (r) => `Fling black river water for ${pct(0.8 * rankScale(r))} weapon damage. It curses the enemy, drowning it for 40% weapon damage over 4 seconds (up to 5 curses). Each hit gives Souls.`,
    upgrades: [
      { name: 'Deep Water', text: 'Each curse drowns for 70% more.' },
      { name: 'Split Stream', text: 'Fling three streams in a fan.' },
    ],
  },
  {
    id: 'mire', name: 'Drowning Mire', branch: 'Styx', tier: 2, maxRank: 5, cooldown: 9, cost: 25, mult: 0.35, range: 140, arc: 0,
    text: (r) => `Flood the ground at the cursor for 6 seconds. Enemies in it move 50% slower, take ${pct(0.35 * rankScale(r))} weapon damage twice a second and gain a curse every second.`,
    upgrades: [
      { name: 'Sucking Mud', text: 'The mire drags enemies toward its middle.' },
      { name: 'Black Spring', text: 'The mire is 40% wider and lasts 3 seconds longer.' },
    ],
  },
  {
    id: 'blackCurrent', name: 'Black Current', branch: 'Styx', tier: 3, maxRank: 5, cooldown: 7, cost: 30, mult: 1.6, range: 560, arc: 0,
    text: (r) => `A wave of the Styx rolls out, hitting everything for ${pct(1.6 * rankScale(r))} weapon damage, pushing it back and giving it 2 curses.`,
    upgrades: [
      { name: 'Undertow', text: 'The wave pulls enemies toward you instead of pushing them.' },
      { name: 'Flood', text: 'Three waves roll out in a fan.' },
    ],
  },
  {
    id: 'oath', name: 'Oath of the Styx', branch: 'Styx', tier: 4, maxRank: 5, cooldown: 20, cost: 40, mult: 0, range: 220, arc: 0,
    text: (r) => `Swear every enemy near the cursor to the river for 10 seconds: they take ${25 + 5 * (r - 1)}% more damage, and each one that dies heals you 4% and gives 10 Souls.`,
    upgrades: [
      { name: 'Binding Oath', text: 'Sworn enemies can\'t attack for the first 2 seconds.' },
      { name: 'Oathbreaker', text: 'Sworn enemies burst when they die, giving 3 curses to everything near them.' },
    ],
  },
  // ------------------------------------------------------------ Asphodel
  {
    id: 'wither', name: 'Wither', branch: 'Asphodel', tier: 1, maxRank: 5, cooldown: 4, cost: 15, mult: 1.6, range: 460, arc: 0,
    text: (r) => `Drain the enemy nearest the cursor for ${pct(1.6 * rankScale(r))} weapon damage over 3 seconds, healing you for 40% of it.`,
    upgrades: [
      { name: 'Grasping Roots', text: 'Withering enemies move 40% slower.' },
      { name: 'Spreading Blight', text: 'Wither also drains the two enemies nearest the target.' },
    ],
  },
  {
    id: 'greyBloom', name: 'Grey Bloom', branch: 'Asphodel', tier: 2, maxRank: 5, cooldown: 10, cost: 25, mult: 0.5, range: 120, arc: 0,
    text: (r) => `Grow an asphodel at the cursor. For 5 seconds it drains everything near it for ${pct(0.5 * rankScale(r))} weapon damage every second, and heals you for 25% of what it drains.`,
    upgrades: [
      { name: 'Pale Meadow', text: 'Three flowers grow in a ring.' },
      { name: 'Last Bloom', text: 'The flower bursts when it fades, for 200% weapon damage.' },
    ],
  },
  {
    id: 'harvest', name: 'Harvest', branch: 'Asphodel', tier: 3, maxRank: 5, cooldown: 8, cost: 20, mult: 0.6, range: 230, arc: 0,
    text: (r) => `Reap every enemy near the cursor for ${pct(0.6 * rankScale(r))} weapon damage, then cash in every curse and drain on them at once for ${130 + 10 * (r - 1)}% of what they had left. Heals you for 10% of it all.`,
    upgrades: [
      { name: 'Reaper', text: 'Enemies killed by Harvest give 8 Souls.' },
      { name: 'Second Sowing', text: 'Enemies harvested are cursed twice again.' },
    ],
  },
  {
    id: 'fieldAsphodel', name: 'Field of Asphodel', branch: 'Asphodel', tier: 4, maxRank: 5, cooldown: 24, cost: 40, mult: 0.4, range: 240, arc: 0,
    text: (r) => `Grey flowers cover the ground around you for 8 seconds. Enemies inside take ${pct(0.4 * rankScale(r))} weapon damage twice a second, you heal 1% for each one, and your shades inside deal 30% more.`,
    upgrades: [
      { name: 'Wandering Field', text: 'The field follows you.' },
      { name: 'Deep Rest', text: 'Enemies inside deal 25% less damage.' },
    ],
  },
  // ------------------------------------------------------------ added with the level-gated tree
  {
    id: 'soulLash', name: 'Soul Lash', branch: 'Shades', tier: 0, basic: true, maxRank: 5, cooldown: 0.6, cost: 0, mult: 1, range: 115, arc: 110,
    text: (r) => `Lash with the kerykeion in an arc in front of you for ${pct(rankScale(r))} weapon damage. Each hit gives Souls.`,
    upgrades: [
      { name: 'Chilling Lash', text: 'Enemies hit move 30% slower for 2 seconds.' },
      { name: "Shepherd's Call", text: 'Each enemy the lash kills rises as a shade that fights for you for 10 seconds.' },
    ],
  },
  {
    id: 'siphon', name: 'Siphon', branch: 'Asphodel', tier: 0, basic: true, maxRank: 5, cooldown: 0.6, cost: 0, mult: 0.75, range: 460, arc: 0,
    text: (r) => `Fling a pale bolt for ${pct(0.75 * rankScale(r))} weapon damage that heals you for 15% of its damage. Each hit gives Souls.`,
    upgrades: [
      { name: 'Deep Siphon', text: 'The bolt heals you for 30% of its damage instead.' },
      { name: 'Withering Bolt', text: 'Enemies that aren\'t already withering start to, losing 40% weapon damage over 3 seconds and healing you for 40% of it.' },
    ],
  },
  {
    id: 'riverGlide', name: 'River Glide', branch: 'Styx', tier: 1, mobility: true, maxRank: 5, cooldown: 6, cost: 10, mult: 0.8, range: 300, arc: 0,
    text: (r) => `Dissolve into black water and glide up to 300 toward the cursor. You can't be hit while gliding, and every enemy you pass through takes ${pct(0.8 * rankScale(r))} weapon damage and a curse.`,
    upgrades: [
      { name: 'Black Wake', text: 'A Drowning Mire spreads where you stop, for 3 seconds.' },
      { name: "Ferryman's Grace", text: 'Heals you for 3% of your health for each enemy you pass through.' },
    ],
  },
];

const HUNTRESS: Omit<SkillDef, 'cls'>[] = [
  // ------------------------------------------------------------ Bow
  {
    id: 'looseArrow', name: 'Loose Arrow', branch: 'Bow', tier: 0, basic: true, maxRank: 5, cooldown: 0.5, cost: 0, mult: 0.9, range: 560, arc: 0,
    text: (r) => `Loose an arrow for ${pct(0.9 * rankScale(r))} weapon damage. Each hit gives Focus.`,
    upgrades: [
      { name: 'Twin Shot', text: 'Loose two arrows side by side, each for 70% of the damage.' },
      { name: 'Broadhead', text: 'Arrows fly through every enemy in their path.' },
    ],
  },
  {
    id: 'volley', name: 'Volley', branch: 'Bow', tier: 2, maxRank: 5, cooldown: 7, cost: 25, mult: 0.45, range: 130, arc: 0,
    text: (r) => `Arrows rain on the ground at the cursor for 2 seconds, hitting everything there for ${pct(0.45 * rankScale(r))} weapon damage four times a second.`,
    upgrades: [
      { name: 'Pinning Rain', text: 'Enemies under the rain move 40% slower.' },
      { name: 'Storm of Arrows', text: 'The rain lasts twice as long and covers 30% more ground.' },
    ],
  },
  {
    id: 'heartseeker', name: 'Heartseeker', branch: 'Bow', tier: 3, maxRank: 5, cooldown: 5, cost: 30, mult: 2.6, range: 820, arc: 0,
    text: (r) => `A heavy arrow that flies through every enemy in a line for ${pct(2.6 * rankScale(r))} weapon damage, with +40% critical chance.`,
    upgrades: [
      { name: 'Heart Piercer', text: 'If it kills, its Focus and cooldown come back.' },
      { name: 'Wide Shaft', text: 'The arrow is three times as wide and knocks enemies back.' },
    ],
  },
  {
    id: 'silverMoon', name: 'Silver Moon', branch: 'Bow', tier: 4, maxRank: 5, cooldown: 22, cost: 40, mult: 0, range: 0, arc: 0,
    text: (r) => `The moon shines on you for ${8 + (r - 1)} seconds: Loose Arrow looses two more arrows in a fan, and your skills cost half as much Focus.`,
    upgrades: [
      { name: 'Full Moon', text: 'The moon shines 4 seconds longer.' },
      { name: "Moon's Blessing", text: 'Each kill under the moon heals you for 3% of your health.' },
    ],
  },
  // ------------------------------------------------------------ Snares
  {
    id: 'markQuarry', name: 'Mark the Quarry', branch: 'Snares', tier: 1, maxRank: 5, cooldown: 1.5, cost: 10, mult: 0, range: 600, arc: 0,
    text: (r) => `Mark the enemy nearest the cursor as your quarry for 10 seconds. It takes ${20 + 5 * (r - 1)}% more damage from you, and killing it gives back 15 Focus.`,
    upgrades: [
      { name: "Hunter's Eye", text: 'Also marks the two enemies nearest your quarry.' },
      { name: 'Blood Trail', text: 'Marked enemies move 30% slower and bleed for 50% weapon damage over 3 seconds.' },
    ],
  },
  {
    id: 'snare', name: 'Bronze Snare', branch: 'Snares', tier: 2, maxRank: 5, cooldown: 5, cost: 15, mult: 1.5, range: 450, arc: 0,
    text: (r) => `Set a bronze snare at the cursor. The first enemy to step on it takes ${pct(1.5 * rankScale(r))} weapon damage and is held fast for 2 seconds. You can keep 3 snares set.`,
    upgrades: [
      { name: 'Spiked Jaws', text: 'The snare also bleeds its catch for 100% weapon damage over 3 seconds.' },
      { name: 'Hunting Net', text: 'The snare throws a net that catches every enemy near it.' },
    ],
  },
  {
    id: 'thornbriar', name: 'Thornbriar', branch: 'Snares', tier: 3, maxRank: 5, cooldown: 9, cost: 25, mult: 0.35, range: 150, arc: 0,
    text: (r) => `Scatter black thorns at the cursor for 6 seconds. Enemies in them move 50% slower and take ${pct(0.35 * rankScale(r))} weapon damage twice a second.`,
    upgrades: [
      { name: 'Poisoned Thorns', text: 'The thorns deal twice as much to marked enemies.' },
      { name: 'Wide Scatter', text: 'The thorns cover 40% more ground and last 3 seconds longer.' },
    ],
  },
  {
    id: 'hounds', name: 'Hounds of Hecate', branch: 'Snares', tier: 4, maxRank: 5, cooldown: 24, cost: 45, mult: 1.1, range: 0, arc: 0,
    text: (r) => `Loose two black hounds of Hecate for 12 seconds. They run down your quarry first, then whatever is nearest, biting for ${pct(1.1 * rankScale(r))} weapon damage. Enemies can't hurt them.`,
    upgrades: [
      { name: 'Pack of Three', text: 'A third hound runs with them.' },
      { name: 'Hunting Howl', text: 'Every bite marks the enemy as your quarry.' },
    ],
  },
  // ------------------------------------------------------------ Night
  {
    id: 'vault', name: 'Vault', branch: 'Night', tier: 1, mobility: true, maxRank: 5, cooldown: 5, cost: 0, mult: 1.2, range: 230, arc: 0,
    text: (r) => `Spring back away from the cursor and loose an arrow at it in mid-air for ${pct(1.2 * rankScale(r))} weapon damage. You can't be hit while vaulting.`,
    upgrades: [
      { name: 'Parting Shot', text: 'Loose three arrows in a fan instead of one.' },
      { name: 'Light Feet', text: 'Move 30% faster for 3 seconds after you land.' },
    ],
  },
  {
    id: 'shadowCloak', name: 'Cloak of Night', branch: 'Night', tier: 2, maxRank: 5, cooldown: 14, cost: 20, mult: 0, range: 0, arc: 0,
    text: (r) => `Wrap yourself in night for ${(4 + 0.5 * (r - 1)).toFixed(1)} seconds. Enemies lose sight of you, and your next arrow or strike deals 150% more and is critical. Attacking ends it.`,
    upgrades: [
      { name: 'Deep Night', text: 'Attacking no longer ends it.' },
      { name: 'Ambush', text: 'The first attack out of the dark also holds its targets fast for 1.5 seconds.' },
    ],
  },
  {
    id: 'arrowWheel', name: 'Wheel of Arrows', branch: 'Night', tier: 3, maxRank: 5, cooldown: 8, cost: 30, mult: 0.8, range: 460, arc: 0,
    text: (r) => `Spin and loose 12 arrows in every direction, each for ${pct(0.8 * rankScale(r))} weapon damage.`,
    upgrades: [
      { name: 'Second Turn', text: 'Spin again a moment later.' },
      { name: 'Barbed Arrows', text: 'The arrows fly through enemies, and each one bleeds for 30% weapon damage.' },
    ],
  },
  {
    id: 'nightHunt', name: 'Night Hunt', branch: 'Night', tier: 4, mobility: true, maxRank: 5, cooldown: 22, cost: 40, mult: 1.8, range: 360, arc: 0,
    text: (r) => `Vanish and strike up to 5 enemies near the cursor in turn, appearing beside each for ${pct(1.8 * rankScale(r))} weapon damage. You can't be hit until it ends.`,
    upgrades: [
      { name: 'Eclipse', text: 'Every strike is critical.' },
      { name: 'Endless Night', text: 'Strike up to 8 enemies, then stay wrapped in Cloak of Night for 2 seconds.' },
    ],
  },
  // ------------------------------------------------------------ added with the level-gated tree
  {
    id: 'barbedShot', name: 'Barbed Shot', branch: 'Snares', tier: 0, basic: true, maxRank: 5, cooldown: 0.55, cost: 0, mult: 0.7, range: 520, arc: 0,
    text: (r) => `Loose a barbed arrow for ${pct(0.7 * rankScale(r))} weapon damage that bleeds the enemy for 50% weapon damage over 3 seconds. Each hit gives Focus.`,
    upgrades: [
      { name: 'Serrated Barbs', text: 'The bleed deals twice as much.' },
      { name: 'Snaring Barb', text: 'Each hit has a 15% chance to hold the enemy fast for 1 second.' },
    ],
  },
  {
    id: 'moonKnives', name: 'Moon Knives', branch: 'Night', tier: 0, basic: true, maxRank: 5, cooldown: 0.6, cost: 0, mult: 0.45, range: 320, arc: 0,
    text: (r) => `Fling three knives in a tight fan, each for ${pct(0.45 * rankScale(r))} weapon damage. Short reach, but up close all three land. Each hit gives a little Focus.`,
    upgrades: [
      { name: 'Fan of Knives', text: 'Fling five knives in a wider fan.' },
      { name: 'Quick Hands', text: 'Throw 25% faster.' },
    ],
  },
  {
    id: 'aimedShot', name: 'Aimed Shot', branch: 'Bow', tier: 1, maxRank: 5, cooldown: 4, cost: 15, mult: 2.2, range: 760, arc: 0,
    text: (r) => `Take aim and loose a heavy arrow for ${pct(2.2 * rankScale(r))} weapon damage, with +25% critical chance.`,
    upgrades: [
      { name: 'Pinning Shot', text: 'The arrow holds its target fast for 1 second.' },
      { name: 'Deep Wound', text: 'The target bleeds for 100% weapon damage over 3 seconds.' },
    ],
  },
];

export const SKILLS: SkillDef[] = [
  ...HOPLITE.map((s) => ({ ...s, cls: 'hoplite' as const })),
  ...ORACLE.map((s) => ({ ...s, cls: 'oracle' as const })),
  ...PSYCHOPOMP.map((s) => ({ ...s, cls: 'psychopomp' as const })),
  ...HUNTRESS.map((s) => ({ ...s, cls: 'huntress' as const })),
  ...ASCENSION_SKILLS,
];

export const SKILL_BY_ID = Object.fromEntries(SKILLS.map((s) => [s.id, s])) as Record<SkillId, SkillDef>;

/** Skills whose timer is an attack time that scales with attack speed. */
export const SPEED_SCALED: SkillId[] = ['thrust', 'sweep', 'javelin', 'sunbolt', 'spark', 'lance', 'chain', 'styxTouch', 'raiseShade', 'looseArrow',
  'shieldRim', 'cleave', 'staticArc', 'fateNeedle', 'soulLash', 'siphon', 'barbedShot', 'moonKnives'];

/** Skills that count as lightning, for Storm passives and Eye of the Storm. */
export const LIGHTNING: SkillId[] = ['spark', 'chain', 'thunderhead', 'aegisStorm', 'staticArc'];
