import Phaser from 'phaser';
import { ART_RES, HERO_TEMPLATE } from '../data/art';
import type { Slot, StatKey } from '../data/items';
import type { SkillId } from '../data/skills';
import { itemStats, starterItem, type Item } from './items';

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
  kind: 'dodge' | 'charge';
  hit: Set<unknown>;
  trailTimer: number;
}

export const xpToNext = (level: number) => Math.round(40 * Math.pow(level, 1.6));
/** Extra experience in the first levels so the early game moves quickly: x2.5 at level 1, easing to x1 at level 7. */
export const earlyXpBonus = (level: number) => Math.max(1, 2.5 - (level - 1) * 0.25);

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

  cooldowns: Record<SkillId | 'dodge', number> = { thrust: 0, sweep: 0, bash: 0, charge: 0, warcry: 0, javelin: 0, dodge: 0 };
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

  constructor(scene: Phaser.Scene, x: number, y: number) {
    const part = (key: string) =>
      scene.add.image(0, 0, key).setOrigin(HERO_TEMPLATE.originX, HERO_TEMPLATE.originY).setScale(1 / ART_RES);
    const shadow = scene.add.image(5, 9, 'shadow').setDisplaySize(84, 72);
    this.parts = {
      spear: part('hoplite-spear'),
      cloak: part('hoplite-cloak'),
      tunic: part('hoplite-tunic'),
      shield: part('hoplite-shield'),
      helmet: part('hoplite-helmet'),
    };
    const p = this.parts;
    this.container = scene.add.container(x, y, [shadow, p.spear, p.cloak, p.tunic, p.shield, p.helmet]).setDepth(11);
    this.equipped.mainHand = starterItem('spear');
    this.equipped.offHand = starterItem('shield');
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
    this.cached = {
      weaponDamage: (g('damage') + unarmed + lv * 1.3) * (1 + g('damagePct')),
      crit: Math.min(0.75, 0.05 + g('crit')),
      critDmg: 0.5 + g('critDmg'),
      attackSpeed: g('attackSpeed'),
      armor: g('armor') + lv * 1.5,
      maxHealth: Math.round(100 + lv * 12 + g('maxHealth')),
      block: Math.min(0.5, 0.04 + g('block')),
      moveSpeed: 210 * (1 + g('moveSpeed')),
      valorPerHit: 8 + g('valorPerHit'),
      cdr: Math.min(0.4, g('cdr')),
    };
    return this.cached;
  }

  hasUnique(id: string) {
    return Object.values(this.equipped).some((i) => i?.unique === id);
  }

  setFacing(angle: number) {
    this.facing = angle;
    this.container.rotation = angle + Math.PI / 2;
  }
}
