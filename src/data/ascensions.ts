// Ascensions: at level 12 each class chooses one of two archetypes. The archetype gives a gift that needs no points,
// and opens a small branch of its own: a signature skill (5 ranks and two upgrades, like any other skill), four
// passives, and a capstone at level 16. The branch runs on Ascension points, one per level from 12 to 20, kept apart
// from the ordinary skill points. The gameplay lives in src/game/ascensions.ts.
//
// This file only imports types, so skills.ts and tree.ts can take their ascension entries from it.

import type { ClassId } from './classes';
import type { BranchId, SkillDef, SkillId } from './skills';
import type { PassiveDef, PassiveId } from './tree';

export type ArchetypeId = 'myrmidon' | 'strategos' | 'pythia' | 'dodona' | 'reaper' | 'torchbearer' | 'amazon' | 'moonsworn';

export interface ArchetypeDef {
  id: ArchetypeId;
  cls: ClassId;
  /** Also the name of its branch. */
  name: BranchId;
  /** Who they serve, for the chooser. */
  patron: string;
  blurb: string;
  gift: { name: string; text: string };
  signature: SkillId;
  passives: PassiveId[];
  capstone: PassiveId;
}

/** The level the choice opens at, and the level the capstone opens at. */
export const ASCEND_LEVEL = 12;
export const CAPSTONE_LEVEL = 16;
/** One Ascension point a level from 12: 9 at level 20. The branch holds 17 ranks, so you still choose. */
export const ascensionPoints = (level: number) => Math.max(0, level - ASCEND_LEVEL + 1);
/** The first choice is free. Switching to the other archetype costs obols and gives back every Ascension point. */
export const switchCost = (level: number) => level * 25;

export const ARCHETYPES: ArchetypeDef[] = [
  {
    id: 'myrmidon', cls: 'hoplite', name: 'Myrmidon', patron: "Achilles' warband",
    blurb: 'An all-out attacker who grows faster and deadlier with every kill.',
    gift: { name: 'Wrath', text: 'Each kill gives a stack of Wrath for 6 seconds, up to 10. Each stack gives +2% damage and +2% attack speed.' },
    signature: 'achillesCharge', passives: ['swiftFooted', 'undyingWrath', 'shieldAchilles', 'mortalWound'], capstone: 'heelAchilles',
  },
  {
    id: 'strategos', cls: 'hoplite', name: 'Strategos', patron: "Athena's general",
    blurb: 'Calls phantom bronze spearmen into a shield wall and holds the line behind them.',
    gift: { name: "Athena's Shield", text: '+6% block chance, and you take 10% less damage while one of your phantoms stands within 220 of you.' },
    signature: 'formPhalanx', passives: ['drillmaster', 'warBanner', 'tactician', 'aegisAthena'], capstone: 'athenaWisdom',
  },
  {
    id: 'pythia', cls: 'oracle', name: 'Pythia of Delphi', patron: "Apollo's prophetess",
    blurb: "Sun and serpent: every hit carries Python's venom.",
    gift: { name: "Python's Venom", text: 'Your hits poison enemies for 30% weapon damage over 3 seconds.' },
    signature: 'pythonCoil', passives: ['serpentBlood', 'sibylsSight', 'laurelCrown', 'tripodSmoke'], capstone: 'pythonSlayer',
  },
  {
    id: 'dodona', cls: 'oracle', name: 'Voice of Dodona', patron: "Zeus's oak oracle",
    blurb: 'Plants sacred oaks that throw lightning at anything that comes near.',
    gift: { name: 'Echoing Thunder', text: 'Your lightning hits have a 20% chance to strike another enemy nearby for 60% of the damage.' },
    signature: 'oakDodona', passives: ['oakHeart', 'deepRoots', 'thunderOak', 'zeusFavour'], capstone: 'kingOfGods',
  },
  {
    id: 'reaper', cls: 'psychopomp', name: 'Reaper of Thanatos', patron: 'the god of death',
    blurb: 'Drains life and cuts down the weakened. Works alone.',
    gift: { name: "Thanatos's Due", text: 'Deal 20% more damage to enemies below 30% health.' },
    signature: 'gentleDeath', passives: ['scytheEdge', 'sleepsBrother', 'lastRites', 'mortalCoil'], capstone: 'loneReaper',
  },
  {
    id: 'torchbearer', cls: 'psychopomp', name: 'Torchbearer of Hecate', patron: 'the queen of crossroads',
    blurb: 'A crossroads witch: curses spread, and the cursed dead rise to fight for you.',
    gift: { name: 'Restless Dead', text: 'A cursed enemy that dies rises as your shade for 8 seconds, at most once every 3 seconds.' },
    signature: 'crossroads', passives: ['torchlight', 'moonlessNight', 'witchfire', 'triformis'], capstone: 'queenCrossroads',
  },
  {
    id: 'amazon', cls: 'huntress', name: 'Amazon', patron: 'the daughters of Ares',
    blurb: 'A tough close-range warrior who fights with bow and spear together.',
    gift: { name: 'Warrior-Born', text: '+15 armour, and you deal 10% more damage to enemies within 220 of you.' },
    signature: 'penthesileaCharge', passives: ['pointBlank', 'amazonHide', 'bloodedBow', 'queensFavor'], capstone: 'daughterAres',
  },
  {
    id: 'moonsworn', cls: 'huntress', name: 'Moon-Sworn of Selene', patron: 'the moon',
    blurb: 'Strikes from hiding by moonlight, and marks whatever the light touches.',
    gift: { name: 'Moonlit', text: '+15% critical chance against your quarry, and while hidden or just out of hiding.' },
    signature: 'moonfall', passives: ['silverLight', 'selenesGrace', 'lunarTide', 'endymion'], capstone: 'eclipse',
  },
];

export const ARCHETYPE_BY_ID = Object.fromEntries(ARCHETYPES.map((a) => [a.id, a])) as Record<ArchetypeId, ArchetypeDef>;
export const archetypesFor = (cls: ClassId) => ARCHETYPES.filter((a) => a.cls === cls);

// ------------------------------------------------------------------ signature skills

const pct = (n: number) => `${Math.round(n * 100)}%`;
/** Same as rankScale in skills.ts, kept here so this file needs nothing from it at runtime. */
const scale = (rank: number) => 1 + 0.15 * Math.max(0, rank - 1);

/** Signature skills sit in tier 1 of their archetype's branch. Their `asc` field marks them as ascension skills. */
export const ASCENSION_SKILLS: SkillDef[] = [
  {
    id: 'achillesCharge', cls: 'hoplite', asc: 'myrmidon', name: "Achilles' Charge", branch: 'Myrmidon', tier: 1, mobility: true,
    maxRank: 5, cooldown: 6, cost: 20, mult: 2, range: 280, arc: 0,
    text: (r) => `Charge forward, running through everything in your path for ${pct(2 * scale(r))} weapon damage. Each enemy you hit gives a stack of Wrath.`,
    upgrades: [
      { name: 'Swift-Footed', text: 'A kill during the charge resets its cooldown.' },
      { name: 'Rage of Peleus', text: 'The charge ends in a burst around you for 120% weapon damage that knocks enemies back.' },
    ],
  },
  {
    id: 'formPhalanx', cls: 'hoplite', asc: 'strategos', name: 'Form the Phalanx', branch: 'Strategos', tier: 1,
    maxRank: 5, cooldown: 16, cost: 30, mult: 0.6, range: 0, arc: 0,
    text: (r) => `Call 3 phantom spearmen into a line in front of you for ${12 + (r - 1)} seconds. Each thrusts at the nearest enemy within 130 every second for ${pct(0.6 * scale(r))} weapon damage, and enemies near the line move 35% slower.`,
    upgrades: [
      { name: 'Sarissa', text: 'Phantoms reach 60% farther and strike 30% harder.' },
      { name: 'Testudo', text: 'While a phantom is within 220 of you, you take a further 20% less damage.' },
    ],
  },
  {
    id: 'pythonCoil', cls: 'oracle', asc: 'pythia', name: "Python's Coil", branch: 'Pythia of Delphi', tier: 1,
    maxRank: 5, cooldown: 8, cost: 30, mult: 1.6, range: 230, arc: 0,
    text: (r) => `A fiery serpent coils out around you, hitting everything within 230 for ${pct(1.6 * scale(r))} weapon damage and poisoning it three times as hard as your other hits.`,
    upgrades: [
      { name: 'Constrict', text: 'Enemies hit are held in place for 1.5 seconds.' },
      { name: 'Shed Skin', text: 'Casting it heals you for 10% of your health.' },
    ],
  },
  {
    id: 'oakDodona', cls: 'oracle', asc: 'dodona', name: 'Oak of Dodona', branch: 'Voice of Dodona', tier: 1,
    maxRank: 5, cooldown: 14, cost: 35, mult: 0.9, range: 420, arc: 0,
    text: (r) => `Plant a sacred oak at the cursor for 10 seconds. Every 0.8 seconds it strikes the nearest enemy within 320 with lightning for ${pct(0.9 * scale(r))} weapon damage.`,
    upgrades: [
      { name: 'Sacred Grove', text: 'Two oaks can stand at once.' },
      { name: 'Whispering Leaves', text: 'While you stand within 220 of an oak, Insight refills 50% faster.' },
    ],
  },
  {
    id: 'gentleDeath', cls: 'psychopomp', asc: 'reaper', name: 'Gentle Death', branch: 'Reaper of Thanatos', tier: 1,
    maxRank: 5, cooldown: 5, cost: 25, mult: 1.8, range: 150, arc: 200,
    text: (r) => `Reap in a wide arc for ${pct(1.8 * scale(r))} weapon damage. Enemies it leaves below 15% health die at once (Charon takes triple damage instead). Heals you for 3% of your health for each enemy hit.`,
    upgrades: [
      { name: 'Final Breath', text: 'If it kills anything, its cooldown resets.' },
      { name: 'Wide Reap', text: 'The scythe sweeps all the way around you.' },
    ],
  },
  {
    id: 'crossroads', cls: 'psychopomp', asc: 'torchbearer', name: 'Crossroads', branch: 'Torchbearer of Hecate', tier: 1,
    maxRank: 5, cooldown: 12, cost: 30, mult: 0.35, range: 420, arc: 0,
    text: (r) => `Set Hecate's triple torch at the cursor for 8 seconds. Every second it curses every enemy within 170 and burns them for ${pct(0.35 * scale(r))} weapon damage.`,
    upgrades: [
      { name: 'Three Ways', text: 'Enemies near the torch move 35% slower.' },
      { name: 'Key Bearer', text: 'The torch follows you instead of standing still.' },
    ],
  },
  {
    id: 'penthesileaCharge', cls: 'huntress', asc: 'amazon', name: "Penthesilea's Charge", branch: 'Amazon', tier: 1, mobility: true,
    maxRank: 5, cooldown: 7, cost: 25, mult: 1.8, range: 240, arc: 0,
    text: (r) => `Charge forward with your spear, hitting everything in your path for ${pct(1.8 * scale(r))} weapon damage, then loose 5 arrows in a fan for ${pct(0.7 * scale(r))} each.`,
    upgrades: [
      { name: 'Labrys', text: 'The charge ends in a double-axe cleave around you for 150% weapon damage.' },
      { name: 'War Cry of Themiscyra', text: 'For 4 seconds after, you attack 25% faster.' },
    ],
  },
  {
    id: 'moonfall', cls: 'huntress', asc: 'moonsworn', name: 'Moonfall', branch: 'Moon-Sworn of Selene', tier: 1,
    maxRank: 5, cooldown: 10, cost: 35, mult: 2.6, range: 520, arc: 0,
    text: (r) => `Call down a beam of moonlight at the cursor. After a moment it strikes everything within 140 for ${pct(2.6 * scale(r))} weapon damage, marks them as your quarry, and hides you in Cloak of Night for 1.5 seconds.`,
    upgrades: [
      { name: 'Full Moon', text: 'The beam covers a 50% larger area.' },
      { name: 'New Moon', text: 'You stay hidden for 4 seconds instead.' },
    ],
  },
];

// ------------------------------------------------------------------ passives and capstones

const per = (n: number, unit = '%') => (r: number) => `${Math.round(n * Math.max(r, 1) * 10) / 10}${unit}`;

/** Passives sit in tier 1 of their branch; capstones (keystone) in tier 4, which opens at CAPSTONE_LEVEL. */
export const ASCENSION_PASSIVES: PassiveDef[] = [
  // Myrmidon
  { id: 'swiftFooted', cls: 'hoplite', asc: 'myrmidon', name: 'Swift-Footed', branch: 'Myrmidon', tier: 1, maxRank: 3, text: (r) => `+${per(4)(r)} movement speed and attack speed.` },
  { id: 'undyingWrath', cls: 'hoplite', asc: 'myrmidon', name: 'Undying Wrath', branch: 'Myrmidon', tier: 1, maxRank: 2, text: (r) => `Wrath lasts ${per(2, '')(r)} seconds longer, and you can hold ${per(3, '')(r)} more stacks.` },
  { id: 'shieldAchilles', cls: 'hoplite', asc: 'myrmidon', name: 'Shield of Achilles', branch: 'Myrmidon', tier: 1, maxRank: 2, text: (r) => `Take ${per(1)(r)} less damage for each stack of Wrath.` },
  { id: 'mortalWound', cls: 'hoplite', asc: 'myrmidon', name: 'Mortal Wound', branch: 'Myrmidon', tier: 1, maxRank: 3, text: (r) => `+${per(4)(r)} critical chance.` },
  {
    id: 'heelAchilles', cls: 'hoplite', asc: 'myrmidon', name: 'Heel of Achilles', branch: 'Myrmidon', tier: 4, maxRank: 1, keystone: true,
    text: () => 'At full Wrath you deal 30% more damage, but you always take 20% more damage.',
  },
  // Strategos
  { id: 'drillmaster', cls: 'hoplite', asc: 'strategos', name: 'Drillmaster', branch: 'Strategos', tier: 1, maxRank: 3, text: (r) => `Your phantoms strike ${per(20)(r)} harder.` },
  { id: 'warBanner', cls: 'hoplite', asc: 'strategos', name: 'War Banner', branch: 'Strategos', tier: 1, maxRank: 3, text: (r) => `You deal ${per(3)(r)} more damage for each phantom standing.` },
  { id: 'tactician', cls: 'hoplite', asc: 'strategos', name: 'Tactician', branch: 'Strategos', tier: 1, maxRank: 2, text: (r) => `Form the Phalanx cools down ${per(15)(r)} faster.` },
  { id: 'aegisAthena', cls: 'hoplite', asc: 'strategos', name: 'Aegis of Athena', branch: 'Strategos', tier: 1, maxRank: 2, text: (r) => `+${per(4)(r)} block chance.` },
  {
    id: 'athenaWisdom', cls: 'hoplite', asc: 'strategos', name: "Athena's Wisdom", branch: 'Strategos', tier: 4, maxRank: 1, keystone: true,
    text: () => 'Four phantoms form the line, and they stand until you call the next one, but your own hits deal 15% less damage.',
  },
  // Pythia
  { id: 'serpentBlood', cls: 'oracle', asc: 'pythia', name: 'Serpent Blood', branch: 'Pythia of Delphi', tier: 1, maxRank: 3, text: (r) => `Venom deals ${per(20)(r)} more damage.` },
  { id: 'sibylsSight', cls: 'oracle', asc: 'pythia', name: "Sibyl's Sight", branch: 'Pythia of Delphi', tier: 1, maxRank: 3, text: (r) => `Deal ${per(6)(r)} more damage to poisoned enemies.` },
  { id: 'laurelCrown', cls: 'oracle', asc: 'pythia', name: 'Laurel Crown', branch: 'Pythia of Delphi', tier: 1, maxRank: 2, text: (r) => `+${per(4)(r)} critical chance.` },
  { id: 'tripodSmoke', cls: 'oracle', asc: 'pythia', name: 'Tripod Smoke', branch: 'Pythia of Delphi', tier: 1, maxRank: 2, text: (r) => `Python's Coil cools down ${per(15)(r)} faster.` },
  {
    id: 'pythonSlayer', cls: 'oracle', asc: 'pythia', name: 'Python-Slayer', branch: 'Pythia of Delphi', tier: 4, maxRank: 1, keystone: true,
    text: () => 'Venom stacks up to 3 times on each enemy, but Insight refills 20% slower.',
  },
  // Dodona
  { id: 'oakHeart', cls: 'oracle', asc: 'dodona', name: 'Heart of Oak', branch: 'Voice of Dodona', tier: 1, maxRank: 3, text: (r) => `Your oaks strike ${per(15)(r)} harder.` },
  { id: 'deepRoots', cls: 'oracle', asc: 'dodona', name: 'Deep Roots', branch: 'Voice of Dodona', tier: 1, maxRank: 2, text: (r) => `Your oaks stand ${per(3, '')(r)} seconds longer.` },
  { id: 'thunderOak', cls: 'oracle', asc: 'dodona', name: 'Thunder-Struck Oak', branch: 'Voice of Dodona', tier: 1, maxRank: 2, text: (r) => `Your oaks strike ${per(15)(r)} more often.` },
  { id: 'zeusFavour', cls: 'oracle', asc: 'dodona', name: "Zeus's Favour", branch: 'Voice of Dodona', tier: 1, maxRank: 3, text: (r) => `Lightning hits deal ${per(6)(r)} more damage.` },
  {
    id: 'kingOfGods', cls: 'oracle', asc: 'dodona', name: 'King of the Gods', branch: 'Voice of Dodona', tier: 4, maxRank: 1, keystone: true,
    text: () => "Your oaks' bolts chain to 2 more enemies, but you take 15% more damage.",
  },
  // Reaper
  { id: 'scytheEdge', cls: 'psychopomp', asc: 'reaper', name: "Scythe's Edge", branch: 'Reaper of Thanatos', tier: 1, maxRank: 3, text: (r) => `+${per(5)(r)} damage.` },
  { id: 'sleepsBrother', cls: 'psychopomp', asc: 'reaper', name: "Sleep's Brother", branch: 'Reaper of Thanatos', tier: 1, maxRank: 2, text: (r) => `Gentle Death kills enemies below a further ${per(3)(r)} health.` },
  { id: 'lastRites', cls: 'psychopomp', asc: 'reaper', name: 'Last Rites', branch: 'Reaper of Thanatos', tier: 1, maxRank: 3, text: (r) => `Each kill heals you for ${per(2)(r)} of your health.` },
  { id: 'mortalCoil', cls: 'psychopomp', asc: 'reaper', name: 'Mortal Coil', branch: 'Reaper of Thanatos', tier: 1, maxRank: 2, text: (r) => `Take ${per(6)(r)} less damage.` },
  {
    id: 'loneReaper', cls: 'psychopomp', asc: 'reaper', name: 'Lone Reaper', branch: 'Reaper of Thanatos', tier: 4, maxRank: 1, keystone: true,
    text: () => "Deal 30% more damage, but you can't raise shades, the Shade Hoplite or the Bound Fury.",
  },
  // Torchbearer
  { id: 'torchlight', cls: 'psychopomp', asc: 'torchbearer', name: 'Torchlight', branch: 'Torchbearer of Hecate', tier: 1, maxRank: 3, text: (r) => `The torch burns ${per(20)(r)} hotter.` },
  { id: 'moonlessNight', cls: 'psychopomp', asc: 'torchbearer', name: 'Moonless Night', branch: 'Torchbearer of Hecate', tier: 1, maxRank: 3, text: (r) => `Cursed enemies take ${per(5)(r)} more damage from you.` },
  { id: 'witchfire', cls: 'psychopomp', asc: 'torchbearer', name: 'Witchfire', branch: 'Torchbearer of Hecate', tier: 1, maxRank: 2, text: (r) => `Shades risen by Restless Dead last ${per(4, '')(r)} seconds longer.` },
  { id: 'triformis', cls: 'psychopomp', asc: 'torchbearer', name: 'Triformis', branch: 'Torchbearer of Hecate', tier: 1, maxRank: 2, text: (r) => `Crossroads cools down ${per(15)(r)} faster.` },
  {
    id: 'queenCrossroads', cls: 'psychopomp', asc: 'torchbearer', name: 'Queen of the Crossroads', branch: 'Torchbearer of Hecate', tier: 4, maxRank: 1, keystone: true,
    text: () => 'Every cursed death raises a shade, with no wait between them, but curses deal 25% less damage.',
  },
  // Amazon
  { id: 'pointBlank', cls: 'huntress', asc: 'amazon', name: 'Point Blank', branch: 'Amazon', tier: 1, maxRank: 3, text: (r) => `Deal ${per(6)(r)} more damage to enemies within 220 of you.` },
  { id: 'amazonHide', cls: 'huntress', asc: 'amazon', name: 'Lion-Skin', branch: 'Amazon', tier: 1, maxRank: 3, text: (r) => `+${per(10, '')(r)} armour.` },
  { id: 'bloodedBow', cls: 'huntress', asc: 'amazon', name: 'Blooded', branch: 'Amazon', tier: 1, maxRank: 2, text: (r) => `Each kill heals you for ${per(2)(r)} of your health.` },
  { id: 'queensFavor', cls: 'huntress', asc: 'amazon', name: "Queen's Favour", branch: 'Amazon', tier: 1, maxRank: 2, text: (r) => `Penthesilea's Charge cools down ${per(15)(r)} faster.` },
  {
    id: 'daughterAres', cls: 'huntress', asc: 'amazon', name: 'Daughter of Ares', branch: 'Amazon', tier: 4, maxRank: 1, keystone: true,
    text: () => 'Deal 25% more damage to enemies within 220 of you, but 25% less to enemies farther than 350.',
  },
  // Moon-Sworn
  { id: 'silverLight', cls: 'huntress', asc: 'moonsworn', name: 'Silver Light', branch: 'Moon-Sworn of Selene', tier: 1, maxRank: 3, text: (r) => `+${per(15)(r)} critical damage.` },
  { id: 'selenesGrace', cls: 'huntress', asc: 'moonsworn', name: "Selene's Grace", branch: 'Moon-Sworn of Selene', tier: 1, maxRank: 3, text: (r) => `+${per(4)(r)} movement speed.` },
  { id: 'lunarTide', cls: 'huntress', asc: 'moonsworn', name: 'Lunar Tide', branch: 'Moon-Sworn of Selene', tier: 1, maxRank: 2, text: (r) => `Moonfall cools down ${per(15)(r)} faster.` },
  { id: 'endymion', cls: 'huntress', asc: 'moonsworn', name: "Endymion's Dream", branch: 'Moon-Sworn of Selene', tier: 1, maxRank: 2, text: (r) => `Moonfall hits ${per(20)(r)} harder.` },
  {
    id: 'eclipse', cls: 'huntress', asc: 'moonsworn', name: 'Eclipse', branch: 'Moon-Sworn of Selene', tier: 4, maxRank: 1, keystone: true,
    text: () => 'While hidden, and for a moment after, you deal 50% more damage, but 10% less at all other times.',
  },
];
