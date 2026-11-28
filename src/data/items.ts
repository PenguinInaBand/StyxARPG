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
  | 'bowArtemis' | 'quiverOrion' | 'veilNyx' | 'collarCerberus' | 'sandalsAtalanta'
  // Anyone
  | 'bracersHeracles' | 'ringGyges' | 'fleeceColchis' | 'greavesAchilles' | 'signetMidas' | 'helmHades'
  | 'eyeNemesis' | 'talaria' | 'ringPrometheus'
  // Hoplite
  | 'crestHector' | 'pelianAsh' | 'thoraxAjax' | 'bracersAres' | 'greavesPhalanx' | 'aegisMedusa'
  // Oracle
  | 'lyreApollo' | 'robePythia' | 'staffAsclepius' | 'sandalsIris' | 'ringCassandra'
  // Psychopomp
  | 'lanternFerryman' | 'ringOrpheus' | 'wreathLethe' | 'bracersErebus' | 'wandMorpheus'
  // Huntress
  | 'bowHeracles' | 'quiverApollo' | 'antlersHind' | 'bracersCallisto' | 'ringActaeon';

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
  // Anyone
  {
    id: 'bracersHeracles', name: 'Bracers of Heracles', type: 'bracers',
    stats: { damagePct: 0.1, armor: 6, attackSpeed: 0.05 },
    power: 'Every 10th hit you land shakes the ground around you for 250% weapon damage, knocking enemies back.',
    flavor: '"Twelve labours, and he never once sat down."',
  },
  {
    id: 'ringGyges', name: 'Ring of Gyges', type: 'ring',
    stats: { crit: 0.04, critDmg: 0.2, moveSpeed: 0.04 },
    power: 'Once you go 3 seconds without being hit, your next hit is critical and deals double damage.',
    flavor: '"Turn the bezel inward, and no one sees what you do."',
  },
  {
    id: 'fleeceColchis', name: 'Golden Fleece of Colchis', type: 'breastplate',
    stats: { armor: 12, maxHealth: 40, cdr: 0.04 },
    power: 'When a hit leaves you below 30% health, or would kill you, the Fleece heals you to 60% and makes you untouchable for 1.5 seconds. Once a minute.',
    flavor: '"Fifty heroes rowed to the edge of the world for it."',
  },
  {
    id: 'greavesAchilles', name: 'Greaves of Achilles', type: 'greaves',
    stats: { armor: 10, maxHealth: 20, damagePct: 0.06 },
    power: 'You take 30% less damage from every hit, but hits from behind you deal 50% more.',
    flavor: '"Dipped in the Styx, all but the heel."',
  },
  {
    id: 'signetMidas', name: 'Signet of Midas', type: 'ring',
    stats: { damagePct: 0.06, maxHealth: 15, valorPerHit: 1 },
    power: 'Every 100 obols you carry gives +1% damage, up to +40%. Enemies drop 30% more obols.',
    flavor: '"He was very rich for a very short time."',
  },
  {
    id: 'helmHades', name: 'Helm of Darkness', type: 'helmet',
    stats: { armor: 8, maxHealth: 20, crit: 0.03 },
    power: 'A dodge roll hides you in darkness: nothing can hit you for 1.5 seconds, and your next hit deals triple damage. Once every 8 seconds.',
    flavor: '"Forged by the Cyclopes for the lord of the dead."',
  },
  {
    id: 'eyeNemesis', name: 'Eye of Nemesis', type: 'amulet',
    stats: { damagePct: 0.08, armor: 8, maxHealth: 20 },
    power: 'An enemy that hits you is marked for vengeance for 6 seconds. You deal 50% more damage to it, and killing it heals you for 8% of your health.',
    flavor: '"Nothing is forgotten. Nothing goes unpaid."',
  },
  {
    id: 'talaria', name: 'Talaria', type: 'sandals',
    stats: { moveSpeed: 0.1, cdr: 0.04, armor: 4 },
    power: 'Your dodge roll carries you 60% farther, recharges 40% faster, and cuts every enemy you pass through for 120% weapon damage.',
    flavor: '"Winged sandals, and the god who wore them never walked."',
  },
  {
    id: 'ringPrometheus', name: 'Ring of Prometheus', type: 'ring',
    stats: { crit: 0.05, damagePct: 0.06, maxHealth: 12 },
    power: 'Your critical hits set enemies alight, burning them for 60% of the hit over 3 seconds.',
    flavor: '"A link of his chain, set with a stone of the Caucasus."',
  },
  // Hoplite
  {
    id: 'crestHector', cls: 'hoplite', name: 'Crest of Hector', type: 'helmet',
    stats: { armor: 10, block: 0.05, maxHealth: 20 },
    power: 'Each block charges the crest. At 5 charges, your next hit bursts in a ring of bronze around you for 400% weapon damage.',
    flavor: '"Breaker of horses, wall of Troy."',
  },
  {
    id: 'pelianAsh', cls: 'hoplite', name: 'Pelian Ash', type: 'spear',
    stats: { damage: 6, critDmg: 0.25, valorPerHit: 2 },
    power: 'You deal 80% more damage to enemies below 35% health, and every kill gives back 10 Valor.',
    flavor: '"Only Achilles could lift it."',
  },
  {
    id: 'thoraxAjax', cls: 'hoplite', name: 'Thorax of Ajax', type: 'breastplate',
    stats: { armor: 16, maxHealth: 35, block: 0.04 },
    power: 'While you stand still you take 30% less damage, and every block heals you for 3% of your health.',
    flavor: '"The bulwark of the Achaeans did not step back."',
  },
  {
    id: 'bracersAres', cls: 'hoplite', name: 'Bracers of Ares', type: 'bracers',
    stats: { damagePct: 0.1, attackSpeed: 0.06, maxHealth: 15 },
    power: 'Every 50 Valor you spend sends you into a frenzy: +30% damage and +30% attack speed for 5 seconds.',
    flavor: '"Hateful to the other gods, and he liked it that way."',
  },
  {
    id: 'greavesPhalanx', cls: 'hoplite', name: 'Greaves of the Phalanx', type: 'greaves',
    stats: { armor: 10, block: 0.04, maxHealth: 20 },
    power: 'Every enemy within reach of your shield adds 4% block chance, up to +24%, past the usual limit.',
    flavor: '"Shoulder to shoulder, shield over brother."',
  },
  {
    id: 'aegisMedusa', cls: 'hoplite', name: 'Aegis of Medusa', type: 'shield',
    stats: { block: 0.08, armor: 12, damagePct: 0.06 },
    power: 'Blocking a hit turns the attacker to stone for 2 seconds. You deal 40% more damage to enemies that are stunned.',
    flavor: '"Even dead, she is the last thing they see."',
  },
  // Oracle
  {
    id: 'lyreApollo', cls: 'oracle', name: 'Lyre of Apollo', type: 'censer',
    stats: { damagePct: 0.1, cdr: 0.06, crit: 0.03 },
    power: 'Every third skill you cast, other than your basic attack, plays again a moment later for free.',
    flavor: '"The god of prophecy keeps time."',
  },
  {
    id: 'robePythia', cls: 'oracle', name: 'Robe of the Pythia', type: 'breastplate',
    stats: { armor: 10, maxHealth: 30, cdr: 0.05 },
    power: 'Above 80 Insight you take 25% less damage and deal 20% more. Casting from above 80 Insight bursts in light around you for 200% weapon damage, at most every 3 seconds.',
    flavor: '"She breathed the vapours, and the god breathed through her."',
  },
  {
    id: 'staffAsclepius', cls: 'oracle', name: 'Staff of Asclepius', type: 'staff',
    stats: { damage: 6, maxHealth: 20, cdr: 0.05 },
    power: 'Your burns heal you for 20% of the damage they deal, and an enemy that dies burning passes its fire to every enemy near it.',
    flavor: '"One serpent, one staff. He raised the dead, and Zeus struck him for it."',
  },
  {
    id: 'sandalsIris', cls: 'oracle', name: 'Sandals of Iris', type: 'sandals',
    stats: { moveSpeed: 0.08, crit: 0.03, cdr: 0.04 },
    power: 'Every dodge roll throws lightning at up to 5 nearby enemies, each bolt dealing 100% weapon damage.',
    flavor: '"The rainbow is a road, and she runs it."',
  },
  {
    id: 'ringCassandra', cls: 'oracle', name: 'Ring of Cassandra', type: 'ring',
    stats: { critDmg: 0.2, damagePct: 0.06, maxHealth: 12 },
    power: 'Enemies you hit are doomed: 3 seconds after your first hit, they take 40% of everything you dealt them in that time again.',
    flavor: '"She told them. No one ever listens."',
  },
  // Psychopomp
  {
    id: 'lanternFerryman', cls: 'psychopomp', name: 'Lantern of the Ferryman', type: 'torch',
    stats: { damagePct: 0.1, maxHealth: 25, cdr: 0.04 },
    power: 'When one of your summons dies or fades, it bursts in soulfire for 180% weapon damage and lays 2 curses on everything nearby.',
    flavor: '"His light is the last the dead will need."',
  },
  {
    id: 'ringOrpheus', cls: 'psychopomp', name: 'Ring of Orpheus', type: 'ring',
    stats: { damagePct: 0.1, crit: 0.03, maxHealth: 15 },
    power: 'While you have no summons, every hit you land curses the enemy, and you drain 5% of the damage as health.',
    flavor: '"He walked out alone, and did not look back."',
  },
  {
    id: 'wreathLethe', cls: 'psychopomp', name: 'Wreath of Lethe', type: 'helmet',
    stats: { armor: 8, maxHealth: 20, damagePct: 0.06 },
    power: 'Curses stack to 10 instead of 5. An enemy that reaches 10 forgets everything: it takes 400% weapon damage and the curse is spent.',
    flavor: '"Drink, and remember nothing of the sun."',
  },
  {
    id: 'bracersErebus', cls: 'psychopomp', name: 'Bracers of Erebus', type: 'bracers',
    stats: { armor: 6, maxHealth: 20, attackSpeed: 0.05 },
    power: 'Your summons drain for you: you heal for 15% of the damage they deal. Your summons deal 20% more damage.',
    flavor: '"Darkness, firstborn of Chaos, feeds on what it touches."',
  },
  {
    id: 'wandMorpheus', cls: 'psychopomp', name: 'Wand of Morpheus', type: 'kerykeion',
    stats: { damage: 6, cdr: 0.05, maxHealth: 15 },
    power: 'Enemies near your summons grow drowsy: they move and attack 35% slower and take 20% more damage.',
    flavor: '"Poppy and black water, and then sleep."',
  },
  // Huntress
  {
    id: 'bowHeracles', cls: 'huntress', name: 'Bow of Heracles', type: 'bow',
    stats: { damage: 6, crit: 0.04, critDmg: 0.2 },
    power: 'Your critical hits poison with the Hydra\'s blood: 80% of the hit over 4 seconds, and the venom stacks.',
    flavor: '"Its arrows were dipped once, and killed for a thousand years."',
  },
  {
    id: 'quiverApollo', cls: 'huntress', name: 'Quiver of Apollo', type: 'quiver',
    stats: { damagePct: 0.08, crit: 0.04, critDmg: 0.15 },
    power: 'Your next hit deals 30% more for every second since your last one, up to +150%.',
    flavor: '"Far-shooter. He is never in a hurry."',
  },
  {
    id: 'antlersHind', cls: 'huntress', name: 'Antlers of the Ceryneian Hind', type: 'helmet',
    stats: { armor: 8, moveSpeed: 0.05, crit: 0.03 },
    power: 'While moving you slip 20% of hits. Every enemy close to you makes you 4% faster, up to +24%.',
    flavor: '"Heracles chased her for a whole year."',
  },
  {
    id: 'bracersCallisto', cls: 'huntress', name: 'Bracers of Callisto', type: 'bracers',
    stats: { damagePct: 0.08, attackSpeed: 0.05, armor: 5 },
    power: 'Your hits on enemies more than 350 paces away are always critical.',
    flavor: '"She hunts among the stars now, and never sets."',
  },
  {
    id: 'ringActaeon', cls: 'huntress', name: 'Ring of Actaeon', type: 'ring',
    stats: { maxHealth: 15, attackSpeed: 0.05, damagePct: 0.06 },
    power: 'Every 5th kill calls a hound of Artemis to your side for 12 seconds.',
    flavor: '"He saw what he should not have, and his own pack did the rest."',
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
