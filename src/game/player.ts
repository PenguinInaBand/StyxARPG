import Phaser from 'phaser';
import { ART_RES, HERO_TEMPLATE } from '../data/art';
import type { Slot, StatKey } from '../data/items';
import { BAR_SLOTS, SKILLS, SKILL_BY_ID, type BarSlot, type SkillId } from '../data/skills';
import { CLASSES, type ClassId, type ClassInfo } from '../data/classes';
import { NODE_BY_ID, TIER_LEVELS, pointsForLevel, type NodeId, type PassiveId } from '../data/tree';
import { itemStats, starterItem, type Item } from './items';
import { ARCHETYPE_BY_ID, ASCEND_LEVEL, CAPSTONE_LEVEL, ascensionPoints, type ArchetypeId } from '../data/ascensions';
import { levelGrowth } from '../data/enemies';

export const MAX_LEVEL = 20;
export const BAG_SIZE = 24;
export const MAX_DRAUGHTS = 4;

export interface Stats {
  weaponDamage: number;
  crit: number;
  critDmg: number;
  attackSpeed: number;
  armor: number;
  maxHealth: number;
  block: number;
  moveSpeed: number;
  valorPerHit: number;
  cdr: number;
}

export interface Dash {
  vx: number;
  vy: number;
  t: number;
  kind: 'dodge' | 'charge' | 'skewer' | 'leap' | 'vault' | 'hunt' | 'poleVault' | 'glide' | 'asc';
  /** Where a leap lands, and how long the whole jump takes. */
  land?: { x: number; y: number; total: number };
  hit: Set<unknown>;
  trailTimer: number;
}

/**
 * Experience for the next level grows exponentially, 30% per level, and enemy experience grows by the same factor
 * (see enemyXp), so the kills a level takes come down to PACE. Levels 1 to 9 take 20% fewer kills than they used to
 * (about 32 Shades) and levels 10 to 19 take 18% more (about 47), so the climb to level 20 takes the same number of
 * kills overall as it always has: 19 levels' worth at the old 40 Shades a level.
 */
export const XP_PER_LEVEL_BASE = 240;
export const XP_PACE_EARLY = 0.8;
export const XP_PACE_LATE = 1.18;
const pace = (level: number) => (level < 10 ? XP_PACE_EARLY : XP_PACE_LATE);
export const xpToNext = (level: number) => Math.round(XP_PER_LEVEL_BASE * levelGrowth(level) * pace(level));
/** Obol of the Ferryman: toll coins it holds at most. */
export const TOLL_MAX = 5;

export class Player {
  container: Phaser.GameObjects.Container;
  parts: Record<'spear' | 'cloak' | 'tunic' | 'shield' | 'helmet', Phaser.GameObjects.Image>;
  radius = 22;

  level = 1;
  xp = 0;
  health = 0;
  valor = 0;
  obols = 0;
  draughts = 3;
  equipped: Partial<Record<Slot, Item>> = {};
  bag: (Item | null)[] = Array(BAG_SIZE).fill(null);

  cooldowns = Object.fromEntries([...SKILLS.map((s) => [s.id, 0]), ['dodge', 0]]) as Record<SkillId | 'dodge', number>;

  readonly cls: ClassId;
  readonly info: ClassInfo;
  // Skill tree. The picked basic attack's first rank is free, so every hero can fight.
  /** The basic attack on left click. Only this one of the class's three has any ranks. */
  basic: SkillId;
  ranks: Partial<Record<NodeId, number>> = {};
  /** The upgrade chosen for each skill: 0 for the first option, 1 for the second. */
  upgrades: Partial<Record<SkillId, 0 | 1>> = {};
  loadout: Record<BarSlot, SkillId | null> = { RMB: null, 1: null, 2: null, 3: null, 4: null };
  /** The archetype chosen at level 12, or null before then. */
  ascension: ArchetypeId | null = null;
  // Ascension effects.
  /** Myrmidon: stacks of Wrath and the seconds before they fall away. */
  wrath = 0;
  wrathT = 0;
  /** Seconds since the hero was last hidden in Cloak of Night (Moon-Sworn). */
  sinceHidden = 99;
  /** War Cry of Themiscyra: seconds of extra attack speed. */
  amazonHaste = 0;

  // Timed effects from skills.
  aspis = 0;
  whirl = 0;
  whirlTick = 0;
  bloodlust = 0;
  lustHealed = 0;
  lustWindow = 0;
  countered = false;
  /** Guarded Strike: seconds of reduced damage after a Rim Strike lands. */
  rimGuard = 0;
  moving = false;
  // Oracle effects.
  corona = 0;
  coronaTick = 0;
  aegisHp = 0;
  aegisT = 0;
  aegisTick = 0;
  // Psychopomp effects.
  /** Shroud of Asphodel: overhealing kept as a ward. */
  drainWard = 0;
  // Huntress effects.
  /** Cloak of Night: seconds left hidden. */
  veil = 0;
  /** The next attack out of the dark gets the Cloak of Night bonus. */
  veilStrike = false;
  /** Silver Moon: seconds left. */
  moon = 0;
  /** Light Feet: seconds of extra speed after a Vault. */
  lightFeet = 0;
  /** Bow of Artemis counts Loose Arrows; every fifth is silver. */
  arrowCount = 0;
  facing = -Math.PI / 2;
  lockFacing = 0;
  dash: Dash | null = null;
  invuln = 0;
  warcry = 0;
  combatTimer = 99;
  tollCoins = 0;
  empoweredThrust = false;
  dead = false;

  private cached: Stats | null = null;

  constructor(scene: Phaser.Scene, x: number, y: number, cls: ClassId = 'hoplite') {
    this.cls = cls;
    this.info = CLASSES[cls];
    this.basic = this.info.primary;
    this.ranks = { [this.basic]: 1 };
    const part = (key: string) =>
      scene.add.image(0, 0, key).setOrigin(HERO_TEMPLATE.originX, HERO_TEMPLATE.originY).setScale(1 / ART_RES);
    const shadow = scene.add.image(5, 9, 'shadow').setDisplaySize(84, 72);
    // The part names come from the Hoplite; for other classes they hold the matching piece (staff, censer, laurel...).
    const art = this.info.art;
    this.parts = {
      spear: part(art.weapon),
      cloak: part(art.cloak),
      tunic: part(art.body),
      shield: part(art.offhand),
      helmet: part(art.head),
    };
    const p = this.parts;
    this.container = scene.add.container(x, y, [shadow, p.spear, p.cloak, p.tunic, p.shield, p.helmet]).setDepth(11);
    this.equipped.mainHand = starterItem(this.info.starter.mainHand);
    this.equipped.offHand = starterItem(this.info.starter.offHand);
    this.health = this.stats.maxHealth;
  }

  get x() { return this.container.x; }
  get y() { return this.container.y; }

  invalidate() { this.cached = null; }

  get stats(): Stats {
    if (this.cached) return this.cached;
    const sum: Partial<Record<StatKey, number>> = {};
    for (const item of Object.values(this.equipped)) {
      if (!item) continue;
      for (const [k, v] of Object.entries(itemStats(item))) sum[k as StatKey] = (sum[k as StatKey] ?? 0) + (v as number);
    }
    const g = (k: StatKey) => sum[k] ?? 0;
    const unarmed = this.equipped.mainHand ? 0 : 4;
    const lv = this.level - 1;
    const r = (id: PassiveId) => this.rank(id);
    const ci = this.info;
    const asc = this.ascension;
    // Passives from different classes that give the same stat are added together; a hero only ever has one class's.
    this.cached = {
      weaponDamage: (g('damage') + unarmed + lv * 1.3) * (1 + g('damagePct') + 0.05 * (r('rage') + r('sunlit') + r('paleHarvest') + r('drawWeight') + r('scytheEdge')) + 0.06 * this.tollCoins),
      // Deadeye doubles the Huntress's critical chance.
      crit: Math.min(0.75, (0.05 + g('crit') + 0.03 * (r('keenPoint') + r('charged') + r('deepCurrent') + r('steadyAim')) + 0.04 * (r('mortalWound') + r('laurelCrown'))) * (r('deadeye') ? 2 : 1)),
      critDmg: Math.max(0.2, 0.5 + g('critDmg') + 0.15 * (r('precision') + r('thunderous') + r('keenEye') + r('silverLight')) - 0.3 * r('foretold')),
      attackSpeed: g('attackSpeed') + 0.05 * (r('measured') + r('quickened') + r('quickDraw')) + 0.04 * r('swiftFooted'),
      armor: g('armor') + lv * ci.armorPerLevel + 10 * (r('bronzeSkin') + r('warded') + r('greyRoots') + r('huntersHide') + r('amazonHide')) + (asc === 'amazon' ? 15 : 0),
      maxHealth: Math.round((ci.baseHealth + lv * ci.healthPerLevel + g('maxHealth')) * (1 + 0.06 * (r('unbroken') + r('radiance') + r('deathless') + r('nightBorn')))),
      block: Math.min(0.6, (this.cls === 'hoplite' ? 0.04 : 0) + g('block') + 0.04 * r('drill') + 0.1 * r('wallOfSparta') + (asc === 'strategos' ? 0.06 : 0) + 0.04 * r('aegisAthena')),
      moveSpeed: 210 * (1 + g('moveSpeed') + 0.05 * (r('spearDancer') + r('heliotrope') + r('asphodelStride') + r('fleetFoot') + r('swiftFooted') + r('selenesGrace'))),
      valorPerHit: this.cls === 'hoplite'
        ? 8 + g('valorPerHit') + 2 * r('hunger') + (this.upgrade('thrust') === 1 ? 4 : 0)
        : this.cls === 'psychopomp' ? 2 + g('valorPerHit') + r('riverWisdom')
        : this.cls === 'huntress' ? 3 + g('valorPerHit') + r('fletcher')
        : 3 + g('valorPerHit'),
      cdr: Math.min(0.5, g('cdr') + 0.06 * (r('trance') + r('galvanic') + r('lethe') + r('nocturne'))),
    };
    return this.cached;
  }

  // ---------------------------------------------------------------- skill tree

  rank(id: NodeId) { return this.ranks[id] ?? 0; }
  upgrade(id: SkillId) { return this.upgrades[id]; }
  knows(id: SkillId) { return this.rank(id) > 0; }

  get pointsTotal() { return pointsForLevel(this.level); }
  /** Points spent so far. The basic attack's free first rank doesn't count. */
  get pointsSpent() {
    let n = Object.entries(this.ranks).reduce((a, [k, b]) => a + (NODE_BY_ID[k as NodeId]?.asc ? 0 : b ?? 0), 0) - 1;
    n += Object.keys(this.upgrades).filter((k) => !SKILL_BY_ID[k as SkillId].asc).length;
    return n;
  }
  get pointsFree() { return Math.max(0, this.pointsTotal - this.pointsSpent); }

  // Ascension points are kept apart from skill points: one a level from 12, once an archetype is chosen.
  get ascPointsTotal() { return this.ascension ? ascensionPoints(this.level) : 0; }
  get ascPointsSpent() {
    return Object.entries(this.ranks).reduce((a, [k, b]) => a + (NODE_BY_ID[k as NodeId]?.asc ? b ?? 0 : 0), 0)
      + Object.keys(this.upgrades).filter((k) => SKILL_BY_ID[k as SkillId].asc).length;
  }
  get ascPointsFree() { return Math.max(0, this.ascPointsTotal - this.ascPointsSpent); }
  canAscend() { return this.level >= ASCEND_LEVEL; }

  /** Why an ascension node can't take another rank, or null if it can. Only for nodes with `asc`. */
  private ascBlockReason(id: NodeId): string | null {
    const node = NODE_BY_ID[id];
    if (node.asc !== this.ascension) return this.ascension ? 'Belongs to the other archetype' : `Choose an archetype first (from level ${ASCEND_LEVEL})`;
    if (this.rank(id) >= node.maxRank) return 'Fully ranked';
    if (node.kind === 'keystone' && this.level < CAPSTONE_LEVEL) return `The capstone opens at level ${CAPSTONE_LEVEL}`;
    if (this.ascPointsFree <= 0) return 'No Ascension points left. You get 1 more each level.';
    return null;
  }

  /**
   * Takes up an archetype. Changing from another one drops every rank and upgrade put into the old branch, so its
   * Ascension points come back. The caller charges for the change.
   */
  ascend(id: ArchetypeId) {
    const def = ARCHETYPE_BY_ID[id];
    if (!def || def.cls !== this.cls || !this.canAscend() || this.ascension === id) return false;
    this.clearAscensionNodes();
    this.ascension = id;
    this.invalidate();
    return true;
  }

  private clearAscensionNodes() {
    for (const k of Object.keys(this.ranks) as NodeId[]) if (NODE_BY_ID[k]?.asc) delete this.ranks[k];
    for (const k of Object.keys(this.upgrades) as SkillId[]) if (SKILL_BY_ID[k].asc) delete this.upgrades[k];
    for (const s of BAR_SLOTS) { const id = this.loadout[s]; if (id && SKILL_BY_ID[id].asc) this.loadout[s] = null; }
    this.wrath = 0;
  }

  /** Tiers open by hero level alone. */
  tierOpen(tier: number) { return this.level >= TIER_LEVELS[tier]; }

  /** Why a node can't take another rank, or null if it can. */
  blockReason(id: NodeId): string | null {
    const node = NODE_BY_ID[id];
    if (node.cls !== this.cls) return 'Belongs to another class';
    if (node.asc) return this.ascBlockReason(id);
    if (node.basic && id !== this.basic) return 'Pick it as your basic attack first';
    if (this.rank(id) >= node.maxRank) return 'Fully ranked';
    if (!this.tierOpen(node.tier)) return `Tier ${['I', 'II', 'III', 'IV'][node.tier - 1]} opens at level ${TIER_LEVELS[node.tier]}`;
    if (this.pointsFree <= 0) return 'No skill points left. You get 2 more each level.';
    return null;
  }

  learn(id: NodeId) {
    if (this.blockReason(id)) return false;
    this.ranks[id] = this.rank(id) + 1;
    // A newly learned active skill goes to the first empty slot on the bar.
    const skill = SKILL_BY_ID[id as SkillId];
    if (skill && !skill.basic && this.ranks[id] === 1 && !Object.values(this.loadout).includes(skill.id)) {
      const slot = BAR_SLOTS.find((s) => !this.loadout[s]);
      if (slot) this.loadout[slot] = skill.id;
    }
    this.invalidate();
    return true;
  }

  /** Why a node can't give back a rank, or null if it can. */
  refundBlockReason(id: NodeId): string | null {
    const rank = this.rank(id);
    if (rank <= 0) return 'Not learned';
    if (id === this.basic && rank <= 1) return "Your basic attack's first rank is free and can't be taken back";
    // An upgrade needs rank 2 in its skill, so the upgrade has to go first.
    const skill = SKILL_BY_ID[id as SkillId];
    if (skill && rank <= 2 && this.upgrades[skill.id] !== undefined) return `Unselect the ${skill.upgrades[this.upgrades[skill.id]!].name} upgrade first`;
    return null;
  }

  /** Takes back one rank. A skill that drops to nothing leaves the skill bar. */
  unlearn(id: NodeId) {
    if (this.refundBlockReason(id)) return false;
    const rank = this.rank(id) - 1;
    if (rank > 0) this.ranks[id] = rank;
    else {
      delete this.ranks[id];
      for (const s of BAR_SLOTS) if (this.loadout[s] === id) this.loadout[s] = null;
    }
    this.invalidate();
    return true;
  }

  /** Takes back a chosen upgrade, freeing its point and the choice. */
  unchooseUpgrade(id: SkillId) {
    if (this.upgrades[id] === undefined) return false;
    delete this.upgrades[id];
    this.invalidate();
    return true;
  }

  upgradeBlockReason(id: SkillId): string | null {
    if (SKILL_BY_ID[id].basic && id !== this.basic) return 'Pick it as your basic attack first';
    if (this.upgrades[id] !== undefined) return 'Already chosen';
    if (this.rank(id) < 2) return 'Needs rank 2 in the skill';
    if (SKILL_BY_ID[id].asc) return this.ascPointsFree <= 0 ? 'No Ascension points left' : null;
    if (this.pointsFree <= 0) return 'No skill points left';
    return null;
  }

  chooseUpgrade(id: SkillId, choice: 0 | 1) {
    if (this.upgradeBlockReason(id)) return false;
    this.upgrades[id] = choice;
    this.invalidate();
    return true;
  }

  /**
   * Makes another of the class's basic attacks the one on left click. Switching is free: the ranks and upgrade
   * put into the old one come back as points, and the new one starts at its free first rank.
   */
  selectBasic(id: SkillId) {
    const def = SKILL_BY_ID[id];
    if (!def?.basic || def.cls !== this.cls || id === this.basic) return false;
    delete this.ranks[this.basic];
    delete this.upgrades[this.basic];
    this.basic = id;
    this.ranks[id] = 1;
    this.invalidate();
    return true;
  }

  assign(slot: BarSlot, id: SkillId | null) {
    if (id && (!this.knows(id) || SKILL_BY_ID[id].basic)) return;
    for (const s of BAR_SLOTS) if (id && this.loadout[s] === id) this.loadout[s] = null;
    this.loadout[slot] = id;
  }

  /**
   * Loads a saved tree, tidying anything the current tree doesn't allow. Saves from before basic attacks
   * keep the class's original left-click skill as their basic attack, with its ranks and upgrade.
   */
  restoreTree(tree: { ranks: Partial<Record<NodeId, number>>; upgrades: Partial<Record<SkillId, 0 | 1>>; loadout: Partial<Record<BarSlot, SkillId | null>>; basic?: SkillId; ascension?: ArchetypeId | null }) {
    const asc = tree.ascension && ARCHETYPE_BY_ID[tree.ascension]?.cls === this.cls && this.canAscend() ? tree.ascension : null;
    this.ascension = asc;
    const savedBasic = tree.basic && SKILL_BY_ID[tree.basic];
    this.basic = savedBasic && savedBasic.basic && savedBasic.cls === this.cls ? savedBasic.id : this.info.primary;
    const ranks: Partial<Record<NodeId, number>> = {};
    for (const [k, v] of Object.entries(tree.ranks)) {
      const node = NODE_BY_ID[k as NodeId];
      if (!node || node.cls !== this.cls || !v || v <= 0) continue;
      if (node.basic && k !== this.basic) continue;
      if (node.asc && node.asc !== asc) continue;
      ranks[k as NodeId] = Math.min(node.maxRank, Math.floor(v));
    }
    ranks[this.basic] = Math.max(1, ranks[this.basic] ?? 1);
    const upgrades: Partial<Record<SkillId, 0 | 1>> = {};
    for (const [k, v] of Object.entries(tree.upgrades)) {
      const id = k as SkillId;
      if (SKILL_BY_ID[id]?.cls === this.cls && (ranks[id] ?? 0) >= 2 && (v === 0 || v === 1)) upgrades[id] = v;
    }
    this.ranks = ranks;
    this.upgrades = upgrades;
    this.loadout = { RMB: null, 1: null, 2: null, 3: null, 4: null };
    for (const slot of BAR_SLOTS) {
      const id = tree.loadout[slot];
      if (id && SKILL_BY_ID[id] && !SKILL_BY_ID[id].basic && this.knows(id)) this.loadout[slot] = id;
    }
    // A save that somehow holds more points than its level gives starts the tree over.
    if (this.pointsSpent > this.pointsTotal) this.resetTree();
    if (this.ascPointsSpent > this.ascPointsTotal) this.clearAscensionNodes();
    this.invalidate();
  }

  /** Returns every skill point and Ascension point. The chosen archetype stays. */
  resetTree() {
    this.wrath = 0;
    this.ranks = { [this.basic]: 1 };
    this.upgrades = {};
    this.loadout = { RMB: null, 1: null, 2: null, 3: null, 4: null };
    this.invalidate();
  }

  hasUnique(id: string) {
    return Object.values(this.equipped).some((i) => i?.unique === id);
  }

  setFacing(angle: number) {
    this.facing = angle;
    this.container.rotation = angle + Math.PI / 2;
  }
}
