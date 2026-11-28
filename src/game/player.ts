import Phaser from 'phaser';
import { ART_RES, HERO_TEMPLATE } from '../data/art';
import type { Slot, StatKey } from '../data/items';
import { BAR_SLOTS, SKILLS, SKILL_BY_ID, type BarSlot, type SkillId } from '../data/skills';
import { CLASSES, type ClassId, type ClassInfo } from '../data/classes';
import { NODE_BY_ID, TIER_POINTS, pointsForLevel, type NodeId, type PassiveId } from '../data/tree';
import { itemStats, starterItem, type Item } from './items';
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
  kind: 'dodge' | 'charge' | 'skewer' | 'leap' | 'vault' | 'hunt';
  /** Where a leap lands, and how long the whole jump takes. */
  land?: { x: number; y: number; total: number };
  hit: Set<unknown>;
  trailTimer: number;
}

/**
 * Experience for the next level grows exponentially, 30% per level: 240 at level 1, about 2,500 at level 10 and
 * 27,000 at level 19. Enemy experience grows by the same factor (see enemyXp), so each level takes about the same
 * number of kills: 40 Shades, or about five mixed packs.
 */
export const XP_PER_LEVEL_BASE = 240;
export const xpToNext = (level: number) => Math.round(XP_PER_LEVEL_BASE * levelGrowth(level));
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
  // Skill tree. The left-click skill's first rank is free, so every hero can fight.
  ranks: Partial<Record<NodeId, number>> = {};
  /** The upgrade chosen for each skill: 0 for the first option, 1 for the second. */
  upgrades: Partial<Record<SkillId, 0 | 1>> = {};
  loadout: Record<BarSlot, SkillId | null> = { RMB: null, 1: null, 2: null, 3: null, 4: null };

  // Timed effects from skills.
  aspis = 0;
  whirl = 0;
  whirlTick = 0;
  bloodlust = 0;
  lustHealed = 0;
  lustWindow = 0;
  countered = false;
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
    this.ranks = { [this.info.primary]: 1 };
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
    // Passives from different classes that give the same stat are added together; a hero only ever has one class's.
    this.cached = {
      weaponDamage: (g('damage') + unarmed + lv * 1.3) * (1 + g('damagePct') + 0.05 * (r('rage') + r('sunlit') + r('paleHarvest') + r('drawWeight')) + 0.06 * this.tollCoins),
      // Deadeye doubles the Huntress's critical chance.
      crit: Math.min(0.75, (0.05 + g('crit') + 0.03 * (r('keenPoint') + r('charged') + r('deepCurrent') + r('steadyAim'))) * (r('deadeye') ? 2 : 1)),
      critDmg: Math.max(0.2, 0.5 + g('critDmg') + 0.15 * (r('precision') + r('thunderous') + r('keenEye')) - 0.3 * r('foretold')),
      attackSpeed: g('attackSpeed') + 0.05 * (r('measured') + r('quickened') + r('quickDraw')),
      armor: g('armor') + lv * ci.armorPerLevel + 10 * (r('bronzeSkin') + r('warded') + r('greyRoots') + r('huntersHide')),
      maxHealth: Math.round((ci.baseHealth + lv * ci.healthPerLevel + g('maxHealth')) * (1 + 0.06 * (r('unbroken') + r('radiance') + r('deathless') + r('nightBorn')))),
      block: Math.min(0.6, (this.cls === 'hoplite' ? 0.04 : 0) + g('block') + 0.04 * r('drill') + 0.1 * r('wallOfSparta')),
      moveSpeed: 210 * (1 + g('moveSpeed') + 0.05 * (r('spearDancer') + r('heliotrope') + r('asphodelStride') + r('fleetFoot'))),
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
  /** Points spent so far. Thrust's free first rank doesn't count. */
  get pointsSpent() {
    let n = Object.values(this.ranks).reduce((a, b) => a + (b ?? 0), 0) - 1;
    n += Object.keys(this.upgrades).length;
    return n;
  }
  get pointsFree() { return Math.max(0, this.pointsTotal - this.pointsSpent); }

  tierOpen(tier: number) { return this.pointsSpent >= TIER_POINTS[tier - 1]; }

  /** Why a node can't take another rank, or null if it can. */
  blockReason(id: NodeId): string | null {
    const node = NODE_BY_ID[id];
    if (node.cls !== this.cls) return 'Belongs to another class';
    if (this.rank(id) >= node.maxRank) return 'Fully ranked';
    if (!this.tierOpen(node.tier)) return `Spend ${TIER_POINTS[node.tier - 1]} points in the tree to open tier ${node.tier}`;
    if (this.pointsFree <= 0) return 'No skill points left. You get 2 more each level.';
    return null;
  }

  learn(id: NodeId) {
    if (this.blockReason(id)) return false;
    this.ranks[id] = this.rank(id) + 1;
    // A newly learned active skill goes to the first empty slot on the bar.
    const skill = SKILL_BY_ID[id as SkillId];
    if (skill && this.ranks[id] === 1 && !Object.values(this.loadout).includes(skill.id)) {
      const slot = BAR_SLOTS.find((s) => !this.loadout[s]);
      if (slot) this.loadout[slot] = skill.id;
    }
    this.invalidate();
    return true;
  }

  upgradeBlockReason(id: SkillId): string | null {
    if (this.upgrades[id] !== undefined) return 'Already chosen';
    if (this.rank(id) < 2) return 'Needs rank 2 in the skill';
    if (this.pointsFree <= 0) return 'No skill points left';
    return null;
  }

  chooseUpgrade(id: SkillId, choice: 0 | 1) {
    if (this.upgradeBlockReason(id)) return false;
    this.upgrades[id] = choice;
    this.invalidate();
    return true;
  }

  assign(slot: BarSlot, id: SkillId | null) {
    if (id && (!this.knows(id) || id === this.info.primary)) return;
    for (const s of BAR_SLOTS) if (id && this.loadout[s] === id) this.loadout[s] = null;
    this.loadout[slot] = id;
  }

  resetTree() {
    this.ranks = { [this.info.primary]: 1 };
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
