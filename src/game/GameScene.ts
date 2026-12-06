import Phaser from 'phaser';
import { ART, ART_RES } from '../data/art';
import { ENEMIES, bossHealth, enemyDamage, enemyHealth, enemyXp, extraShades, packsAlive, aggroScale, type EnemyDef, type EnemyId } from '../data/enemies';
import { RARITY, type Slot } from '../data/items';
import { SKILL_BY_ID, SLOT_KEY, SPEED_SCALED, rankScale, type BarSlot, type SkillId } from '../data/skills';
import { TIER_LEVELS, refundCost, resetCost, type NodeId } from '../data/tree';
import { currentClass, type ClassId } from '../data/classes';
import { castOracle, drawOracle, oracleDamageMult, oracleOnKill, updateOracle, type Zone, type Tether } from './oracle';
import type { Hud } from '../ui/hud';
import { buyPrice, canReroll, generateItem, rerollAffix, rerollCost, refreshUnique, reserveUids, salvageValue, sortItems, type Item, type SortMode } from './items';
import { clearSave, loadSave, writeSave, type AutoSalvage } from './save';
import { BAG_SIZE, MAX_DRAUGHTS, MAX_LEVEL, Player, TOLL_MAX, xpToNext } from './player';
import { makeTextures } from './textures';
import { castPsychopomp, drawPsychopomp, enemyTarget, fieldSoothes, glideEnd, glideHit, hitAlly, psychoDamageMult, psychoOnKill, psychoSlow, updatePsychopomp, type Ally, type Curse, type Drain, type PZone } from './psychopomp';
import { ascAttackSpeed, ascCooldownMult, ascCritBonus, ascDamageMult, ascDashEnd, ascDashHit, ascForbids, ascOnHit, ascOnKill, ascRegenMult, ascSlow, ascTakenMult, castAscension, updateAscension } from './ascensions';
import { ARCHETYPE_BY_ID, ASCEND_LEVEL, CAPSTONE_LEVEL, switchCost, type ArchetypeId } from '../data/ascensions';
import { castHuntress, drawHuntress, huntDamageMult, huntDodgeMult, huntEvades, huntOnDodge, huntOnKill, huntSlow, updateHuntress, type HZone, type Hound, type Trap } from './huntress';
import { drawFoes, initFoe, interruptFoe, updateFoe, type FoeState } from './foes';
import { ELITE_CHANCE, ELITE_REWARD, absorb, cooldownMult, drawElites, eliteIndex, makeElite, onEliteDeath, onEliteHit, rollMods, updateElite, updateHazards, type EliteState, type Hazard } from './elites';
import { log } from '../logger';
import { sound } from './audio';
import {
  UniqueState, dodgeDistance, dodgeRecharge, drawUniques, obolMult, uniqueAttackSpeed, uniqueBlockBonus, uniqueDamageMult,
  uniqueEnemyTimeScale, uniqueEvades, uniqueMoveMult, uniqueOnBlock, uniqueOnCast, uniqueOnDodge, uniqueOnHit, uniqueOnHurt,
  uniqueOnKill, uniqueTakenMult, updateUniques,
} from './uniques';
import { bossTakeHit, confine, createLanding, drawBoss, endFightOnDeath, onCharonDeath, spawnBlocked, updateCharon, updateLanding, type BossFight, type BossState } from './boss';
import { createGate, onCerberusDeath, updateCerberus, updateGate, type Gate } from './cerberus';
import { ZONES, tierMods, type ZoneId } from '../data/zones';
import { drawZone, extraMod, interact, showZone, updateZone } from './zones';

export const WORLD_W = 2600;
export const WORLD_H = 1800;
export const BANK_Y = 290;
export const SHOP_SIZE = 8;
const BUYBACK_SIZE = 8;
/** How far the camera is zoomed in. Art is loaded at 2x, so it stays sharp up to about 2. */
export const CAMERA_ZOOM = 1.35;

// Columns stand in different places in each zone: see src/data/zones.ts.
const COLUMN_R = 24;

export const DEPTH = { floor: 0, pools: 2, props: 6, loot: 8, enemies: 10, player: 11, projectiles: 12, fx: 14, text: 20, overlay: 100 };
const VERDIGRIS = 0x7cc4ae;
export const GOLD = 0xf0d189;

export interface Enemy {
  def: EnemyDef;
  sprite: Phaser.GameObjects.Image;
  glow?: Phaser.GameObjects.Image;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  damage: number;
  state: 'idle' | 'chase' | 'windup' | 'recover';
  timer: number;
  facing: number;
  stun: number;
  /** The hero's level when it spawned. Sets its health, damage and experience. */
  level: number;
  elite?: EliteState;
  /** Only Charon has this. */
  boss?: BossState;
  /** Harpies, Bronze Bulls and Keres: their dives, charges and blinks. */
  foe?: FoeState;
  /** Called up by Charon: may cross into his arena. */
  bossAdd?: boolean;
  // Psychopomp effects on enemies.
  curse: Curse | null;
  wither: Drain | null;
  sworn: { t: number; bonus: number } | null;
  chill: number;
  /** Huntress: seconds left as her quarry. */
  quarry: number;
  /** Swift elites move faster. */
  speedMult?: number;
  /** Called up by a Mourning elite: gives experience but no loot. */
  summoned?: boolean;
  knock: { vx: number; vy: number; t: number } | null;
  alive: boolean;
  pack: number;
  baseScale: number;
  bleed: { dmg: number; ticks: number; timer: number } | null;
  wallTick: number;
  // Oracle effects on enemies.
  burn: { dmg: number; ticks: number; timer: number } | null;
  mark: number;
  tether: Tether | null;
  /** Whether Foretold's guaranteed first critical has been used on this enemy. */
  foretoldHit: boolean;
  /** Slow Time zones this enemy has already been frozen by (Stopped Hour). */
  frozenBy: Set<Zone> | null;
}

export interface DamageOpts {
  knock?: { x: number; y: number };
  stun?: number;
  /** Damage over time: never critical, never heals. */
  dot?: boolean;
  critBonus?: number;
  forceCrit?: boolean;
  /** Already shared through Thread of Fate, so it isn't shared again. */
  shared?: boolean;
  lightning?: boolean;
  burn?: boolean;
  /** Extra damage multiplier from the skill itself, such as Zenith. */
  bonus?: number;
  /** Comes from a unique item's power, so it doesn't set off other on-hit powers. */
  proc?: boolean;
}

export interface Projectile {
  sprite: Phaser.GameObjects.Image;
  vx: number;
  vy: number;
  life: number;
  radius: number;
  owner: 'player' | 'enemy';
  damage: number;
  hit: Set<Enemy>;
  pierce: boolean;
  /** The enemy that fired it, so a block can strike back. */
  source?: Enemy;
  /** Valor given the first time it hits. */
  valorOnHit?: number;
  /** A thrown spear (Returning Spear) that turns around halfway and flies back to the hero. */
  returning?: { half: number; back: boolean };
  /** Extra effects when it hits an enemy. */
  onHit?: (e: Enemy) => void;
  lightning?: boolean;
  critBonus?: number;
  forceCrit?: boolean;
  /** Seconds between patches of burning ground it leaves (Trail of Fire). */
  trail?: { every: number; t: number; dmg: number };
}

interface Wall { x: number; y: number; life: number; tick: number; spots: { x: number; y: number }[] }
const WALL_R = 22;

interface Loot {
  kind: 'obol' | 'draught' | 'item' | 'toll';
  x: number;
  y: number;
  sprite: Phaser.GameObjects.Image;
  extra: Phaser.GameObjects.GameObject[];
  amount: number;
  item?: Item;
  /** Seconds on the ground. Draughts sink into the sand after DRAUGHT_LIFE. */
  age: number;
  /** Obols being drawn toward the hero. */
  magnet?: boolean;
}

/** Draughts left on the ground vanish after this many seconds, blinking for the last few. */
const DRAUGHT_LIFE = 30;
const DRAUGHT_BLINK = 5;
/** Obols fly to the hero from this far away (five times the old pickup reach). */
const OBOL_MAGNET = 96 * 5;

interface Pool { x: number; y: number; r: number; life: number; img: Phaser.GameObjects.Image }

export class GameScene extends Phaser.Scene {
  player!: Player;
  /** Counters and timers for unique item powers. */
  uq = new UniqueState();
  enemies: Enemy[] = [];
  projectiles: Projectile[] = [];
  loot: Loot[] = [];
  pools: Pool[] = [];
  hazards: Hazard[] = [];
  allies: Ally[] = [];
  pzones: PZone[] = [];
  traps: Trap[] = [];
  hounds: Hound[] = [];
  hzones: HZone[] = [];
  walls: Wall[] = [];
  zones: Zone[] = [];
  tethers: Tether[] = [];
  bossFight!: BossFight;
  /** The Gate of Hades and Cerberus's return timer, in the Asphodel Meadows only. */
  gate: Gate | null = null;
  /** Which side of the Styx the hero is on, and the toll tier they paid to cross at (0 is the ordinary crossing). */
  zone: ZoneId = 'shore';
  tier = 0;
  /** The highest toll tier the ferryman offers this hero. Opens at level 20; beating Cerberus at it opens the next. */
  maxTier = 0;
  columns: readonly (readonly [number, number])[] = ZONES.shore.columns;
  readonly cls: ClassId = currentClass();
  fx!: Phaser.GameObjects.Graphics;
  hud!: Hud;
  started = false;
  paused = false;
  shopStock: (Item | null)[] = [];
  shopLevel = 0;
  /** Items salvaged recently, newest first, so they can be bought back for what they sold for. */
  buyback: Item[] = [];
  freeRestocks = 0;
  /** Rarities that are salvaged as soon as you pick them up. Uniques never are. */
  autoSalvage: AutoSalvage = { common: false, blessed: false, heroic: false };

  private vignette!: Phaser.GameObjects.Image;
  private grain!: Phaser.GameObjects.TileSprite;
  private keys!: Record<string, Phaser.Input.Keyboard.Key>;
  private leftHeld = false;
  private rightHeld = false;
  private attackTarget: Enemy | null = null;
  private moveTarget: { x: number; y: number } | null = null;
  private packCounts = new Map<number, number>();
  private nextPackId = 1;
  private respawnTimers: number[] = [];
  private bagFullNotice = 0;

  constructor() { super('game'); }

  init(data: { hud: Hud }) { this.hud = data.hud; }

  preload() {
    const base = import.meta.env.BASE_URL;
    for (const a of ART) {
      const url = `${base}assets/${a.file}`;
      if (a.file.endsWith('.svg')) this.load.svg(a.key, url, { width: a.w * ART_RES, height: a.h * ART_RES });
      else this.load.image(a.key, url);
    }
  }

  /** The zone's definition: its packs, columns and rewards. */
  get zoneDef() { return ZONES[this.zone]; }

  create() {
    makeTextures(this);
    this.cameras.main.setBounds(0, 0, WORLD_W, WORLD_H);
    this.cameras.main.setBackgroundColor('#1b1410');
    // The zone decides how the ground looks and where the columns stand, so read it before drawing anything.
    const saved = loadSave(this.cls);
    this.zone = saved?.zone && ZONES[saved.zone] ? saved.zone : 'shore';
    this.columns = this.zoneDef.columns;

    const tint = this.zoneDef.floorTint;
    this.add.tileSprite(0, 0, WORLD_W, WORLD_H, 'flags').setOrigin(0).setDepth(DEPTH.floor).setTint(tint);
    // A second, larger pattern of light and dark patches breaks up the repetition of the stones.
    this.add.tileSprite(0, 0, WORLD_W, WORLD_H, 'stains').setOrigin(0).setDepth(DEPTH.floor).setTileScale(3.1).setTint(tint);
    for (let i = 0; i < 26; i++) {
      const x = Math.random() * WORLD_W, y = BANK_Y + 60 + Math.random() * (WORLD_H - BANK_Y - 60);
      this.add.image(x, y, 'shadow').setDepth(DEPTH.floor).setDisplaySize(120 + Math.random() * 260, 90 + Math.random() * 180)
        .setRotation(Math.random() * Math.PI).setAlpha(0.25 + Math.random() * 0.25);
    }
    this.drawRiver();
    drawZone(this);
    for (const [x, y] of this.columns) {
      this.add.image(x + 6, y + 8, 'shadow').setDisplaySize(76, 76).setDepth(DEPTH.props - 1);
      this.add.image(x, y, 'column').setScale(1 / ART_RES).setDepth(DEPTH.props);
    }

    const spawn = this.zoneDef.spawn;
    this.player = new Player(this, spawn.x, spawn.y, this.cls);
    this.bossFight = createLanding(this, 0);
    if (this.zone === 'asphodel') this.gate = createGate(this, 0);
    this.loadProgress();
    sound.listener = () => this.player;
    this.time.addEvent({ delay: 10000, loop: true, callback: () => this.saveProgress() });
    window.addEventListener('pagehide', () => this.saveProgress());
    this.cameras.main.startFollow(this.player.container, true, 0.12, 0.12);
    this.cameras.main.setZoom(CAMERA_ZOOM);
    // Keep the hero a little above the middle of the screen, so more of the ground below shows above the skill bar.
    this.cameras.main.setFollowOffset(0, -50);
    this.fx = this.add.graphics().setDepth(DEPTH.fx);

    this.vignette = this.add.image(0, 0, 'vignette').setOrigin(0).setScrollFactor(0).setDepth(DEPTH.overlay);
    this.grain = this.add.tileSprite(0, 0, 10, 10, 'grain').setOrigin(0).setScrollFactor(0).setDepth(DEPTH.overlay + 1).setAlpha(0.45);
    this.resize();
    this.scale.on('resize', () => this.resize());

    this.setupInput();
    for (let i = 0; i < this.packTarget(); i++) this.spawnPack();
    this.hud.bind(this);
    showZone(this);
  }

  /** Screen overlays are scaled by the camera zoom too, so place them to exactly cover the screen. */
  private resize() {
    const { width, height } = this.scale;
    const z = this.cameras.main.zoom;
    const x = (width / 2) * (1 - 1 / z), y = (height / 2) * (1 - 1 / z);
    this.vignette.setPosition(x, y).setDisplaySize(width / z, height / z);
    this.grain.setPosition(x, y).setSize(width / z, height / z).setTileScale(1 / z);
  }

  private drawRiver() {
    const g = this.add.graphics().setDepth(DEPTH.floor + 1);
    const river = this.zoneDef.river;
    g.fillGradientStyle(river.deep, river.deep, river.mid, river.mid, 1);
    g.fillRect(0, 0, WORLD_W, BANK_Y * 0.6);
    g.fillGradientStyle(river.mid, river.mid, river.shallow, river.shallow, 1);
    g.fillRect(0, BANK_Y * 0.6 - 1, WORLD_W, BANK_Y * 0.4 + 1);
    const wave = (x: number) => Math.sin(x / 210) * 9 + Math.sin(x / 77) * 3;
    const bank = (offset: number, width: number, color: number, alpha: number) => {
      g.fillStyle(color, alpha);
      const pts: Phaser.Types.Math.Vector2Like[] = [];
      for (let x = 0; x <= WORLD_W; x += 20) pts.push({ x, y: BANK_Y + offset + wave(x) });
      for (let x = WORLD_W; x >= 0; x -= 20) pts.push({ x, y: BANK_Y + offset + width + wave(x) });
      g.fillPoints(pts, true);
    };
    bank(-10, 14, 0xd8ccb4, 1);
    bank(4, 4, 0x6e6252, 0.9);
    bank(-12, 3, 0xf3ead8, 0.6);
    for (let i = 0; i < 40; i++) {
      const x = Math.random() * WORLD_W, y = 30 + Math.random() * (BANK_Y - 80);
      const w = this.add.graphics().setDepth(DEPTH.floor + 2);
      w.lineStyle(1.6, river.ripple, 0.16);
      w.beginPath();
      w.arc(0, 8, 18, Math.PI * 1.2, Math.PI * 1.8);
      w.strokePath();
      w.setPosition(x, y);
      this.tweens.add({ targets: w, x: x + 40, duration: 4000 + Math.random() * 3000, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    }
  }

  // ---------------------------------------------------------------- input

  private setupInput() {
    this.input.mouse?.disableContextMenu();
    const kb = this.input.keyboard!;
    this.keys = kb.addKeys('W,A,S,D,SHIFT') as Record<string, Phaser.Input.Keyboard.Key>;
    // Skills sit around WASD: Q, E, R, F. T speaks with the ferryman at Charon's Landing, or wakes Cerberus at his gate.
    kb.on('keydown-Q', () => this.castSlot('1'));
    kb.on('keydown-E', () => this.castSlot('2'));
    kb.on('keydown-T', () => interact(this));
    kb.on('keydown-R', () => this.castSlot('3'));
    kb.on('keydown-F', () => this.castSlot('4'));
    kb.on('keydown-SPACE', () => this.dodge());
    kb.on('keydown-G', () => this.drinkDraught());
    kb.on('keydown-I', () => this.hud.toggleInventory());

    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      if (!this.started || this.paused || this.player.dead) return;
      const w = this.worldPointer();
      if (p.rightButtonDown()) {
        this.rightHeld = true;
        this.castSlot('RMB');
        return;
      }
      const lootHit = this.loot.find((l) => l.kind === 'item' && Phaser.Math.Distance.Between(l.x, l.y - 18, w.x, w.y) < 40);
      if (lootHit) { this.moveTarget = { x: lootHit.x, y: lootHit.y }; this.attackTarget = null; return; }
      this.leftHeld = true;
      this.attackTarget = this.enemyAt(w.x, w.y);
      this.moveTarget = null;
    });
    this.input.on('pointerup', (p: Phaser.Input.Pointer) => {
      if (!p.rightButtonDown()) this.rightHeld = false;
      if (!p.leftButtonDown()) this.leftHeld = false;
    });
    // A button released outside the window never sends pointerup, which left the hero walking or attacking forever.
    this.input.on('pointerupoutside', () => { this.leftHeld = false; this.rightHeld = false; });
    this.input.on('gameout', () => { if (!this.input.activePointer.isDown) { this.leftHeld = false; this.rightHeld = false; } });
    window.addEventListener('blur', () => { this.leftHeld = false; this.rightHeld = false; });
  }

  worldPointer() {
    const p = this.input.activePointer;
    return this.cameras.main.getWorldPoint(p.x, p.y);
  }

  private enemyAt(x: number, y: number): Enemy | null {
    let best: Enemy | null = null, bestD = Infinity;
    for (const e of this.enemies) {
      if (!e.alive) continue;
      const d = Phaser.Math.Distance.Between(e.x, e.y, x, y);
      if (d < e.def.radius + 16 && d < bestD) { best = e; bestD = d; }
    }
    return best;
  }

  private aimAngle() {
    const w = this.worldPointer();
    return Math.atan2(w.y - this.player.y, w.x - this.player.x);
  }

  private castAtPointer(id: SkillId) {
    if (!this.started || this.paused || this.player.dead) return;
    this.castSkill(id, this.aimAngle());
  }

  /** Casts whatever skill sits in a bar slot. Holding the button only repeats skills without a real cooldown. */
  private castSlot(slot: BarSlot, held = false) {
    const id = this.player.loadout[slot];
    if (!id) { if (!held) this.hud.toast(`Nothing on ${slot === 'RMB' ? 'right click' : `key ${SLOT_KEY[slot]}`}. Press K to learn and place skills.`); return; }
    if (held && this.cooldownTotal(id) >= 1.5) return;
    this.castAtPointer(id);
  }

  // ---------------------------------------------------------------- skill numbers

  /** Insight per second for the Oracle. */
  insightRegen() {
    const p = this.player;
    const corona = p.corona > 0 && p.hasUnique('mantleHelios') ? 1.5 : 1;
    return p.info.regen * (1 + 0.1 * this.sr('longDay')) * (this.sr('midday') ? 0.75 : 1) * corona * ascRegenMult(this);
  }

  /** How fast cooldowns recover: doubled inside your own Slow Time with Borrowed Time. */
  private cooldownRate() {
    const p = this.player;
    return this.up('slowtime', 1) && this.inSlowZone(p.x, p.y) ? 2 : 1;
  }

  inSlowZone(x: number, y: number) {
    return this.zones.some((z) => z.kind === 'slow' && Phaser.Math.Distance.Between(z.x, z.y, x, y) < z.r);
  }

  /** Slow Time and Tangled make enemies move and attack slower. */
  enemyTimeScale(e: Enemy) {
    let s = 1;
    if (this.inSlowZone(e.x, e.y)) s *= 0.4;
    if (e.tether && this.up('thread', 0)) s *= 0.6;
    return s * uniqueEnemyTimeScale(this, e);
  }

  sr(id: NodeId) { return this.player.rank(id); }
  up(id: SkillId, choice: 0 | 1) { return this.player.upgrade(id) === choice; }
  /** Area bonus from Wide Swings. */
  area() { return 1 + 0.08 * this.sr('wideSwings'); }
  /** The left-click skill: whichever basic attack the hero has picked in the skill tree. */
  get primary(): SkillId { return this.player.basic; }

  /** How close an enemy must be for the left-click skill to reach it. */
  thrustReach() {
    const id = this.primary;
    if (id === 'thrust') {
      if (this.sr('returningSpear')) return 300;
      return SKILL_BY_ID.thrust.range * (1 + 0.06 * this.sr('longShaft')) * (this.up('thrust', 0) ? 1.3 : 1);
    }
    const def = SKILL_BY_ID[id];
    // Melee basics (a cone) reach their full range; missiles are fired from a little closer than they fly.
    return def.arc ? def.range : def.range - 60;
  }
  private attackSpeedFor(id: SkillId) {
    const p = this.player;
    return p.stats.attackSpeed + uniqueAttackSpeed(this) + (p.bloodlust > 0 ? 0.3 : 0) + (id === 'thrust' && this.up('thrust', 1) ? 0.2 : 0)
      + (id === 'moonKnives' && this.up('moonKnives', 1) ? 0.25 : 0) + ascAttackSpeed(this);
  }
  /** Resource a skill costs: doubled by Unbreakable Oath, halved under the Huntress's Silver Moon. */
  skillCost(id: SkillId) {
    const moon = this.cls === 'huntress' && this.player.moon > 0 ? 0.5 : 1;
    return Math.ceil(SKILL_BY_ID[id].cost * (this.sr('unbreakableOath') ? 2 : 1) * moon);
  }

  /** The full cooldown of a skill after attack speed or cooldown reduction. */
  cooldownTotal(id: SkillId) {
    const def = SKILL_BY_ID[id];
    if (id === 'raiseShade' && this.sr('legion')) return 0.25;
    if (SPEED_SCALED.includes(id)) return def.cooldown / (1 + this.attackSpeedFor(id));
    const base = def.cooldown - (id === 'poleVault' && this.up('poleVault', 0) ? 2 : 0) - (id === 'sunstep' && this.up('sunstep', 1) ? 3 : 0);
    return base * (1 - this.player.stats.cdr) * ascCooldownMult(this, id);
  }

  // ---------------------------------------------------------------- update

  private statTimer = 0;
  private loggedErrors = new Set<string>();

  update(time: number, deltaMs: number) {
    try {
      this.tick(time, deltaMs);
    } catch (err) {
      // Log each distinct error once, keep the game running, and show it on screen.
      const e = err as Error;
      const key = e?.message ?? String(err);
      if (!this.loggedErrors.has(key)) {
        this.loggedErrors.add(key);
        log('ERROR', `in update: ${e?.stack ?? key}`);
        window.dispatchEvent(new CustomEvent('styx-error', { detail: `${key}\n${e?.stack ?? ''}` }));
      }
    }
  }

  private tick(_time: number, deltaMs: number) {
    if (deltaMs > 250) log('SLOW', `frame took ${Math.round(deltaMs)}ms`);
    if (!this.started || this.paused) return;
    const dt = Math.min(deltaMs / 1000, 0.05);
    this.statTimer -= dt;
    if (this.statTimer <= 0) { this.statTimer = 5; this.logState(); }
    const p = this.player;
    if (!p.dead) {
      this.updateTimers(dt);
      this.updatePlayerMovement(dt);
      if (this.rightHeld) this.castSlot('RMB', true);
    }
    this.updateEnemies(dt);
    this.updateProjectiles(dt);
    this.updatePools(dt);
    this.updateWalls(dt);
    updateOracle(this, dt);
    updateZone(this, dt);
    updateHazards(this, dt);
    updateLanding(this, dt);
    updateGate(this, dt);
    if (this.cls === 'psychopomp') updatePsychopomp(this, dt);
    if (this.cls === 'huntress') updateHuntress(this, dt);
    updateAscension(this, dt);
    if (!p.dead) updateUniques(this, dt);
    this.updateLoot(dt);
    this.updateRespawns(dt);
    this.drawFx();
    this.hud.update();
  }

  private logState() {
    const p = this.player;
    const mem = (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory;
    log('STATE', [
      `fps ${Math.round(this.game.loop.actualFps)}`,
      `lvl ${p.level}`, `hp ${Math.round(p.health)}/${p.stats.maxHealth}`, `valor ${Math.round(p.valor)}`,
      `pos ${Math.round(p.x)},${Math.round(p.y)}`, `dead ${p.dead}`,
      `enemies ${this.enemies.filter((e) => e.alive).length}/${this.enemies.length}`, `packs ${this.packCounts.size}+${this.respawnTimers.length}`,
      `loot ${this.loot.length}`, `proj ${this.projectiles.length}`, `pools ${this.pools.length}`,
      `objects ${this.children.list.length}`, `tweens ${this.tweens.getTweens().length}`,
      mem ? `heap ${Math.round(mem.usedJSHeapSize / 1e6)}MB` : '',
    ].join(' · '));
  }

  private updateTimers(dt: number) {
    const p = this.player;
    const cdDt = dt * this.cooldownRate();
    for (const k of Object.keys(p.cooldowns) as (keyof typeof p.cooldowns)[]) p.cooldowns[k] = Math.max(0, p.cooldowns[k] - cdDt);
    p.invuln = Math.max(0, p.invuln - dt);
    p.warcry = Math.max(0, p.warcry - dt);
    p.lockFacing = Math.max(0, p.lockFacing - dt);
    p.aspis = Math.max(0, p.aspis - dt);
    p.rimGuard = Math.max(0, p.rimGuard - dt);
    p.bloodlust = Math.max(0, p.bloodlust - dt);
    p.lustWindow -= dt;
    if (p.lustWindow <= 0) { p.lustWindow = 1; p.lustHealed = 0; }
    if (p.whirl > 0) this.updateWhirl(dt);
    p.combatTimer += dt;
    if (this.cls === 'hoplite') {
      if (p.combatTimer > 4) p.valor = Math.max(0, p.valor - 4 * dt);
    } else {
      this.gainValor(this.insightRegen() * dt);
    }
    // Toll Taker: the Psychopomp heals only by draining.
    if (!this.sr('tollTaker')) p.health = Math.min(p.stats.maxHealth, p.health + p.stats.maxHealth * 0.006 * dt);
  }

  private updatePlayerMovement(dt: number) {
    const p = this.player;
    const st = p.stats;

    if (p.dash) {
      const d = p.dash;
      this.moveCircle(p.container, p.radius, d.vx * dt, d.vy * dt);
      if (d.kind === 'glide') {
        for (const e of this.enemies) {
          if (!e.alive || d.hit.has(e)) continue;
          if (Phaser.Math.Distance.Between(e.x, e.y, p.x, p.y) < e.def.radius + p.radius + 14) { d.hit.add(e); glideHit(this, e, Math.atan2(d.vy, d.vx)); }
        }
      } else if (d.kind === 'charge' || d.kind === 'skewer') {
        for (const e of this.enemies) {
          if (!e.alive || d.hit.has(e)) continue;
          if (Phaser.Math.Distance.Between(e.x, e.y, p.x, p.y) < e.def.radius + p.radius + 12) {
            d.hit.add(e);
            const ang = Math.atan2(d.vy, d.vx);
            if (d.kind === 'charge') {
              const side = Math.sign((e.x - p.x) * -d.vy + (e.y - p.y) * d.vx) || 1;
              const len = Math.hypot(d.vx, d.vy);
              this.damageEnemy(e, st.weaponDamage * SKILL_BY_ID.charge.mult * rankScale(this.sr('charge')), ang, {
                knock: { x: (-d.vy / len) * side * 420, y: (d.vx / len) * side * 420 },
                stun: this.up('charge', 0) ? 1 : undefined,
              });
              if (this.up('charge', 1)) this.gainValor(15);
            } else {
              this.damageEnemy(e, st.weaponDamage * SKILL_BY_ID.skewer.mult * rankScale(this.sr('skewer')), ang, {
                critBonus: 0.3, forceCrit: this.up('skewer', 1), stun: this.up('skewer', 0) ? 1 : undefined,
              });
            }
          }
        }
      } else if (d.kind === 'asc') {
        for (const e of this.enemies) {
          if (!e.alive || d.hit.has(e)) continue;
          if (Phaser.Math.Distance.Between(e.x, e.y, p.x, p.y) < e.def.radius + p.radius + 14) { d.hit.add(e); ascDashHit(this, e, Math.atan2(d.vy, d.vx)); }
        }
      } else if ((d.kind === 'leap' || d.kind === 'poleVault') && d.land) {
        // Rise and fall over the jump.
        const prog = 1 - d.t / d.land.total;
        p.container.setScale(1 + Math.sin(prog * Math.PI) * 0.28);
      } else if ((d.kind === 'dodge' || d.kind === 'vault') && p.hasUnique('ferrySandals')) {
        d.trailTimer -= dt;
        if (d.trailTimer <= 0) { d.trailTimer = 0.045; this.addPool(p.x, p.y); }
      }
      d.t -= dt;
      if (d.t <= 0) {
        p.dash = null;
        if (d.kind === 'leap') this.leapLanding();
        if (d.kind === 'asc') ascDashEnd(this, Math.atan2(d.vy, d.vx));
        if (d.kind === 'poleVault') this.poleVaultLanding(Math.atan2(d.vy, d.vx));
        if (d.kind === 'glide') glideEnd(this, d.hit.size);
      }
      return;
    }

    // Keyboard movement wins over click-to-move.
    let vx = 0, vy = 0;
    if (this.keys.A.isDown) vx -= 1;
    if (this.keys.D.isDown) vx += 1;
    if (this.keys.W.isDown) vy -= 1;
    if (this.keys.S.isDown) vy += 1;

    const keyboardMove = !!(vx || vy);
    if (keyboardMove) this.moveTarget = null;
    p.moving = false;

    if (this.leftHeld) {
      // Holding the left button: walk toward the cursor and Thrust at whatever is in reach.
      const w = this.worldPointer();
      const target = this.autoTarget(w.x, w.y);
      if (target) this.castSkill(this.primary, Math.atan2(target.y - p.y, target.x - p.x));
      else if (this.keys.SHIFT.isDown) this.castSkill(this.primary, Math.atan2(w.y - p.y, w.x - p.x));
      if (!keyboardMove && !this.keys.SHIFT.isDown) {
        const hovered = this.enemyAt(w.x, w.y);
        const inReach = hovered && Phaser.Math.Distance.Between(p.x, p.y, hovered.x, hovered.y) - hovered.def.radius <= this.thrustReach() - 12;
        const d = Phaser.Math.Distance.Between(p.x, p.y, w.x, w.y);
        if (!inReach && d > 14) { vx = (w.x - p.x) / d; vy = (w.y - p.y) / d; }
      }
    } else if (this.attackTarget && !keyboardMove) {
      // A single click on an enemy: walk up to it and strike once.
      const e = this.attackTarget;
      if (!e.alive) {
        this.attackTarget = null;
      } else {
        const dist = Phaser.Math.Distance.Between(p.x, p.y, e.x, e.y) - e.def.radius;
        const ang = Math.atan2(e.y - p.y, e.x - p.x);
        if (dist > this.thrustReach() - 14) { vx = Math.cos(ang); vy = Math.sin(ang); }
        else { this.castSkill(this.primary, ang); if (p.cooldowns[this.primary] > 0) this.attackTarget = null; }
      }
    } else if (this.moveTarget && !keyboardMove) {
      const dx = this.moveTarget.x - p.x, dy = this.moveTarget.y - p.y;
      const d = Math.hypot(dx, dy);
      if (d < 6) this.moveTarget = null;
      else { vx = dx / d; vy = dy / d; }
    }

    p.moving = !!(vx || vy);
    if (vx || vy) {
      const len = Math.hypot(vx, vy);
      vx /= len; vy /= len;
      let speed = st.moveSpeed * uniqueMoveMult(this);
      if (p.cooldowns.thrust > 0.3 || p.cooldowns.sweep > 0.45 || p.whirl > 0) speed *= 0.75;
      if (p.lightFeet > 0) speed *= 1.3;
      this.moveCircle(p.container, p.radius, vx * speed * dt, vy * speed * dt);
      if (p.lockFacing <= 0 && p.whirl <= 0) p.setFacing(Math.atan2(vy, vx));
    }
  }

  /** The enemy Thrust should hit: the one under the cursor if it's in reach, otherwise the nearest in reach, favouring the cursor's direction. */
  private autoTarget(cx: number, cy: number): Enemy | null {
    const p = this.player;
    const reach = this.thrustReach();
    const aim = Math.atan2(cy - p.y, cx - p.x);
    let best: Enemy | null = null, bestScore = Infinity;
    for (const e of this.enemies) {
      if (!e.alive) continue;
      const d = Phaser.Math.Distance.Between(p.x, p.y, e.x, e.y) - e.def.radius;
      if (d > reach - 6) continue;
      const hovered = Phaser.Math.Distance.Between(e.x, e.y, cx, cy) < e.def.radius + 16;
      const diff = Math.abs(Phaser.Math.Angle.Wrap(Math.atan2(e.y - p.y, e.x - p.x) - aim));
      const score = (hovered ? -1000 : 0) + d + diff * 45;
      if (score < bestScore) { bestScore = score; best = e; }
    }
    return best;
  }

  /** Moves a circle, keeping it on land, inside the world and out of columns. */
  moveCircle(obj: { x: number; y: number }, r: number, dx: number, dy: number) {
    obj.x = Phaser.Math.Clamp(obj.x + dx, r, WORLD_W - r);
    obj.y = Phaser.Math.Clamp(obj.y + dy, BANK_Y + r, WORLD_H - r);
    for (const [cx, cy] of this.columns) {
      const ddx = obj.x - cx, ddy = obj.y - cy;
      const d = Math.hypot(ddx, ddy), min = r + COLUMN_R;
      if (d < min && d > 0.001) { obj.x = cx + (ddx / d) * min; obj.y = cy + (ddy / d) * min; }
    }
    confine(this, obj, r);
    // Bronze Wall stops enemies but lets the hero through.
    if (obj === this.player?.container) return;
    for (const w of this.walls) {
      for (const sp of w.spots) {
        const ddx = obj.x - sp.x, ddy = obj.y - sp.y;
        const d = Math.hypot(ddx, ddy), min = r + WALL_R;
        if (d < min && d > 0.001) { obj.x = sp.x + (ddx / d) * min; obj.y = sp.y + (ddy / d) * min; }
      }
    }
  }

  /** Drop any walk or attack order, for skills that move the hero. */
  clearOrders() {
    this.moveTarget = null;
    this.attackTarget = null;
  }

  // ---------------------------------------------------------------- skills

  /** Any of the class's basic attacks: free, on left click. Unique powers that skip basics use this. */
  isBasicAttack(id: SkillId) { return !!SKILL_BY_ID[id].basic; }

  /** `echo` is a free repeat from the Lyre of Apollo: no cost, no cooldown. */
  castSkill(id: SkillId, angle: number, echo = false) {
    const p = this.player;
    if (p.dead || p.dash || p.whirl > 0) return;
    if (!p.knows(id) || SKILL_BY_ID[id].cls !== this.cls) return;
    const def = SKILL_BY_ID[id];
    if (p.cooldowns[id] > 0 && !echo) return;
    const forbidden = ascForbids(this, id);
    if (forbidden) { if (!echo) this.hud.toast(forbidden); return; }
    const cost = echo ? 0 : this.skillCost(id);
    if (cost > p.valor) { this.hud.flashSkill(id); sound.play('denied'); return; }
    const st = p.stats;
    p.valor -= cost;
    sound.cast(def.branch, { basic: def.basic, mobility: def.mobility, echo });
    if (!def.basic) log('SKILL', echo ? `${def.name} (echo)` : def.name);
    if (!echo) p.cooldowns[id] = this.cooldownTotal(id);
    if (uniqueOnCast(this, cost, this.isBasicAttack(id), echo)) {
      this.time.delayedCall(320, () => {
        if (!this.player.dead) { this.floatText(p.x, p.y - 60, 'The lyre echoes', '#fff0b0', 15); this.castSkill(id, angle, true); }
      });
    }
    p.setFacing(angle);
    p.lockFacing = def.basic ? 0.2 : 0.3;
    const rank = this.sr(id);
    const dmg = st.weaponDamage * def.mult * rankScale(rank);
    if (this.sr('midday')) {
      // Midday: casting keeps every burn alight.
      for (const e of this.enemies) if (e.alive && e.burn) e.burn.ticks = Math.max(e.burn.ticks, 6);
    }
    if (def.asc) {
      castAscension(this, id, angle, dmg, rank);
      p.combatTimer = 0;
      return;
    }
    if (def.cls === 'oracle') {
      castOracle(this, id, angle, dmg, rank);
      p.combatTimer = 0;
      return;
    }
    if (def.cls === 'psychopomp') {
      castPsychopomp(this, id, angle, dmg, rank);
      p.combatTimer = 0;
      return;
    }
    if (def.cls === 'huntress') {
      castHuntress(this, id, angle, dmg, rank);
      p.combatTimer = 0;
      return;
    }

    switch (id) {
      case 'thrust': {
        if (this.sr('returningSpear')) {
          this.animSpear();
          this.fireProjectile('javelin', p.x, p.y, angle, 700, 0.9, 14, 'player', dmg, true, 1.25,
            { returning: { half: 0.45, back: false }, valorOnHit: st.valorPerHit });
        } else {
          const hits = p.hasUnique('dory300') ? [1, 0.6, 0.35] : [1];
          const reach = this.thrustReach();
          hits.forEach((m, i) => {
            this.time.delayedCall(i * 110, () => {
              this.animSpear();
              this.time.delayedCall(60, () => {
                const n = this.hitArc(p.x, p.y, angle, reach, def.arc, dmg * m);
                if (n > 0) this.gainValor(st.valorPerHit);
              });
            });
          });
        }
        if (p.empoweredThrust) this.payToll(angle);
        break;
      }
      case 'shieldRim': {
        const range = def.range * this.area();
        this.tweens.add({ targets: p.parts.shield, y: -14, duration: 70, yoyo: true });
        this.arcFlash(p.x, p.y, angle, range, def.arc, 0xd6a24e);
        const daze = this.up('shieldRim', 0);
        this.time.delayedCall(60, () => {
          const n = this.hitArc(p.x, p.y, angle, range, def.arc, dmg, {
            knockback: 160,
            onHit: daze ? (e) => { if (e.alive && Math.random() < 0.2) { e.stun = Math.max(e.stun, 1); e.state = 'recover'; e.timer = 0.2; e.glow?.setVisible(false); } } : undefined,
          });
          if (n > 0) { this.gainValor(st.valorPerHit); if (this.up('shieldRim', 1)) p.rimGuard = 1.5; }
        });
        if (p.empoweredThrust) this.payToll(angle);
        break;
      }
      case 'cleave': {
        const spear = p.parts.spear;
        spear.angle = -60;
        this.tweens.add({ targets: spear, angle: 60, duration: 170, onComplete: () => { spear.angle = 0; } });
        const range = def.range * this.area();
        this.arcFlash(p.x, p.y, angle, range, def.arc, 0xe0a07a);
        const rend = this.up('cleave', 0), butcher = this.up('cleave', 1);
        this.time.delayedCall(80, () => {
          const n = this.hitArc(p.x, p.y, angle, range, def.arc, dmg, {
            mult: butcher ? (e) => (e.hp < e.maxHp / 2 ? 1.3 : 1) : undefined,
            onHit: rend ? (e) => { e.bleed = { dmg: (st.weaponDamage * 0.5) / 6, ticks: 6, timer: 0.5 }; } : undefined,
          });
          if (n > 0) this.gainValor(st.valorPerHit);
        });
        if (p.empoweredThrust) this.payToll(angle);
        break;
      }
      case 'poleVault': {
        const w = this.worldPointer();
        const dist = Math.max(60, Math.min(def.range, Phaser.Math.Distance.Between(p.x, p.y, w.x, w.y)));
        const total = 0.36;
        const speed = dist / total;
        p.dash = {
          vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, t: total, kind: 'poleVault', hit: new Set(), trailTimer: 0,
          land: { x: p.x + Math.cos(angle) * dist, y: p.y + Math.sin(angle) * dist, total },
        };
        p.invuln = Math.max(p.invuln, total + 0.05);
        this.animSpear();
        this.clearOrders();
        break;
      }
      case 'sweep': {
        const spear = this.player.parts.spear;
        spear.angle = -70;
        this.tweens.add({ targets: spear, angle: 70, duration: 150, onComplete: () => { spear.angle = 0; } });
        const range = def.range * (1 + 0.06 * this.sr('longShaft')) * this.area();
        const arc = this.up('sweep', 0) ? 360 : def.arc;
        this.arcFlash(p.x, p.y, angle, range, arc, 0xf3ead8);
        const bleed = this.up('sweep', 1);
        this.time.delayedCall(70, () => this.hitArc(p.x, p.y, angle, range, arc, dmg, {
          knockback: 260,
          onHit: bleed ? (e) => { e.bleed = { dmg: (st.weaponDamage * 0.6) / 6, ticks: 6, timer: 0.5 }; } : undefined,
        }));
        break;
      }
      case 'javelin': {
        const fan = this.up('javelin', 0) ? [-0.4, -0.2, 0, 0.2, 0.4] : [-0.2, 0, 0.2];
        const refund = this.up('javelin', 1) ? 4 : undefined;
        for (const off of fan) {
          this.fireProjectile('javelin', p.x, p.y, angle + off, 780, def.range / 780, 10, 'player', dmg, true, 1, { valorOnHit: refund });
        }
        break;
      }
      case 'skewer': {
        const speed = def.range / 0.16;
        p.dash = { vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, t: 0.16, kind: 'skewer', hit: new Set(), trailTimer: 0 };
        this.animSpear();
        this.attackTarget = null;
        this.moveTarget = null;
        break;
      }
      case 'bash': {
        const arc = this.up('bash', 1) ? 360 : def.arc;
        const range = this.up('bash', 1) ? def.range + 20 : def.range;
        this.tweens.add({ targets: p.parts.shield, y: -18, duration: 80, yoyo: true });
        this.arcFlash(p.x, p.y, angle, range, arc, 0xd6a24e);
        const stun = this.up('bash', 0) ? 2.5 : 1.5;
        this.time.delayedCall(60, () => this.hitArc(p.x, p.y, angle, range, arc, dmg, { stun, knockback: 140 }));
        this.cameras.main.shake(90, 0.003);
        break;
      }
      case 'aspis': {
        p.aspis = 3 + 0.5 * (rank - 1);
        this.tweens.add({ targets: p.parts.shield, y: -12, duration: 120 });
        this.time.delayedCall(p.aspis * 1000, () => { p.parts.shield.y = 0; });
        this.floatText(p.x, p.y - 60, 'Aspis raised', '#d6a24e', 20);
        if (p.hasUnique('leonidasAspis')) {
          // Aspis of Leonidas: haul nearby enemies in against the shield.
          for (const e of this.enemies) {
            if (!e.alive) continue;
            const d = Phaser.Math.Distance.Between(e.x, e.y, p.x, p.y);
            if (d > 300 || d < e.def.radius + p.radius + 20) continue;
            const a = Math.atan2(p.y - e.y, p.x - e.x);
            const pull = (d - e.def.radius - p.radius - 16) / 0.2;
            e.knock = { vx: Math.cos(a) * pull, vy: Math.sin(a) * pull, t: 0.2 };
          }
          const ring = this.add.circle(p.x, p.y, 300).setStrokeStyle(3, 0xc56bff, 0.7).setDepth(DEPTH.fx);
          this.tweens.add({ targets: ring, radius: 30, alpha: 0, duration: 260, onComplete: () => ring.destroy() });
        }
        break;
      }
      case 'charge': {
        const speed = def.range / 0.26;
        p.dash = { vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, t: 0.26, kind: 'charge', hit: new Set(), trailTimer: 0 };
        if (this.up('charge', 1)) p.invuln = Math.max(p.invuln, 0.3);
        this.tweens.add({ targets: p.parts.shield, y: -10, duration: 120, yoyo: true });
        this.attackTarget = null;
        this.moveTarget = null;
        break;
      }
      case 'wall': {
        this.raiseWall(angle, 5 + (rank - 1), dmg);
        break;
      }
      case 'warcry': {
        p.warcry = 6 * (1 + 0.25 * this.sr('redMist'));
        this.gainValor(30);
        if (this.up('warcry', 0)) {
          for (const e of this.enemies) {
            if (e.alive && Phaser.Math.Distance.Between(e.x, e.y, p.x, p.y) < 220) { e.stun = 1.5; e.state = 'recover'; e.timer = 0.2; e.glow?.setVisible(false); }
          }
        }
        if (this.up('warcry', 1)) this.heal(st.maxHealth * 0.2);
        const ring = this.add.circle(p.x, p.y, 20).setStrokeStyle(4, GOLD, 0.9).setDepth(DEPTH.fx);
        this.tweens.add({ targets: ring, radius: 160, alpha: 0, duration: 450, onComplete: () => ring.destroy() });
        this.floatText(p.x, p.y - 60, 'War Cry', '#f0d189', 24);
        this.cameras.main.shake(120, 0.002);
        break;
      }
      case 'whirl': {
        p.whirl = 1.6 * (this.up('whirl', 1) ? 1.5 : 1);
        p.whirlTick = 0;
        this.attackTarget = null;
        break;
      }
      case 'leap': {
        const w = this.worldPointer();
        const dist = Math.min(def.range, Phaser.Math.Distance.Between(p.x, p.y, w.x, w.y));
        const total = 0.45;
        const speed = dist / total;
        p.dash = {
          vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, t: total, kind: 'leap', hit: new Set(), trailTimer: 0,
          land: { x: p.x + Math.cos(angle) * dist, y: p.y + Math.sin(angle) * dist, total },
        };
        p.invuln = Math.max(p.invuln, total + 0.05);
        this.attackTarget = null;
        this.moveTarget = null;
        break;
      }
      case 'bloodlust': {
        p.bloodlust = (8 + (rank - 1)) * (1 + 0.25 * this.sr('redMist'));
        this.floatText(p.x, p.y - 60, 'Bloodlust', '#e0573a', 24);
        const ring = this.add.circle(p.x, p.y, 20).setStrokeStyle(4, 0xb2442a, 0.9).setDepth(DEPTH.fx);
        this.tweens.add({ targets: ring, radius: 130, alpha: 0, duration: 450, onComplete: () => ring.destroy() });
        break;
      }
    }
    p.combatTimer = 0;
  }

  private updateWhirl(dt: number) {
    const p = this.player;
    const def = SKILL_BY_ID.whirl;
    p.whirl = Math.max(0, p.whirl - dt);
    p.container.rotation += dt * 18;
    p.lockFacing = 0.05;
    const radius = def.range * this.area();
    if (this.up('whirl', 0)) {
      for (const e of this.enemies) {
        if (!e.alive || e.stun > 0) continue;
        const d = Phaser.Math.Distance.Between(e.x, e.y, p.x, p.y);
        if (d < radius + 140 && d > e.def.radius + p.radius) {
          const a = Math.atan2(p.y - e.y, p.x - e.x);
          this.moveCircle(e, e.def.radius, Math.cos(a) * 150 * dt, Math.sin(a) * 150 * dt);
        }
      }
    }
    p.whirlTick -= dt;
    if (p.whirlTick <= 0) {
      p.whirlTick = 0.25;
      const n = this.hitArc(p.x, p.y, 0, radius, 360, p.stats.weaponDamage * def.mult * rankScale(this.sr('whirl')));
      if (n > 0) this.gainValor(2);
    }
    if (p.whirl <= 0) p.setFacing(p.facing);
  }

  private leapLanding() {
    const p = this.player;
    const def = SKILL_BY_ID.leap;
    p.container.setScale(1);
    const fall = this.up('leap', 1);
    const radius = 130 * this.area() * (fall ? 1.5 : 1);
    const dmg = p.stats.weaponDamage * def.mult * rankScale(this.sr('leap')) * (fall ? 1.3 : 1);
    this.hitArc(p.x, p.y, 0, radius, 360, dmg, { knockback: 220, stun: this.up('leap', 0) ? 1.5 : undefined });
    const ring = this.add.circle(p.x, p.y, 20).setStrokeStyle(5, 0xd6a24e, 0.9).setDepth(DEPTH.fx);
    this.tweens.add({ targets: ring, radius, alpha: 0, duration: 380, onComplete: () => ring.destroy() });
    this.cameras.main.shake(160, 0.006);
  }

  private poleVaultLanding(angle: number) {
    const p = this.player;
    const def = SKILL_BY_ID.poleVault;
    p.container.setScale(1);
    const dmg = p.stats.weaponDamage * def.mult * rankScale(this.sr('poleVault'));
    this.animSpear();
    this.arcFlash(p.x, p.y, angle, 110, def.arc, 0xf3ead8);
    const n = this.hitArc(p.x, p.y, angle, 110, def.arc, dmg, { knockback: 180, stun: this.up('poleVault', 1) ? 1 : undefined });
    if (n > 0) this.gainValor(p.stats.valorPerHit);
    this.cameras.main.shake(90, 0.003);
  }

  private raiseWall(angle: number, duration: number, dmg: number) {
    const p = this.player;
    const dur = duration * (this.up('wall', 1) ? 2 : 1);
    const cx = p.x + Math.cos(angle) * 90, cy = p.y + Math.sin(angle) * 90;
    const px = -Math.sin(angle), py = Math.cos(angle);
    const spots: { x: number; y: number }[] = [];
    for (let i = -2; i <= 2; i++) {
      const x = cx + px * i * 40, y = cy + py * i * 40;
      if (y >= BANK_Y + WALL_R) spots.push({ x, y });
    }
    this.walls.push({ x: cx, y: cy, life: dur, tick: 0.5, spots });
    this.hitArc(p.x, p.y, angle, 140, 110, dmg, { knockback: 320 });
    this.cameras.main.shake(110, 0.003);
  }

  private updateWalls(dt: number) {
    const spiked = this.up('wall', 0);
    const dmg = this.player.stats.weaponDamage * 0.5;
    for (const w of this.walls) {
      w.life -= dt;
      if (spiked) {
        w.tick -= dt;
        if (w.tick <= 0) {
          w.tick = 0.5;
          for (const e of this.enemies) {
            if (!e.alive) continue;
            if (w.spots.some((sp) => Phaser.Math.Distance.Between(sp.x, sp.y, e.x, e.y) < WALL_R + e.def.radius + 8)) {
              this.damageEnemy(e, dmg, Math.atan2(e.y - w.y, e.x - w.x), { dot: true });
            }
          }
        }
      }
    }
    this.walls = this.walls.filter((w) => w.life > 0);
  }

  heal(n: number) {
    const p = this.player;
    if (n <= 0 || p.dead) return;
    const before = p.health;
    p.health = Math.min(p.stats.maxHealth, p.health + n);
    const got = Math.round(p.health - before);
    if (got >= 3) this.floatText(p.x + 18, p.y - 44, `+${got}`, '#e07a55', 15);
  }

  private dodge() {
    const p = this.player;
    if (!this.started || this.paused || p.dead || p.dash || p.cooldowns.dodge > 0) return;
    if (this.sr('wallOfSparta')) { this.floatText(p.x, p.y - 50, 'A Spartan stands his ground', '#d6a24e', 16); p.cooldowns.dodge = 1; return; }
    let vx = 0, vy = 0;
    if (this.keys.A.isDown) vx -= 1;
    if (this.keys.D.isDown) vx += 1;
    if (this.keys.W.isDown) vy -= 1;
    if (this.keys.S.isDown) vy += 1;
    let angle = vx || vy ? Math.atan2(vy, vx) : this.aimAngle();
    const speed = (175 * dodgeDistance(this)) / 0.22;
    p.dash = { vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, t: 0.22, kind: 'dodge', hit: new Set(), trailTimer: 0 };
    log('SKILL', 'Dodge');
    sound.play('dodge');
    p.invuln = 0.3;
    p.cooldowns.dodge = 1.3 * (1 - p.stats.cdr) * (this.cls === 'huntress' ? huntDodgeMult(this) : 1) * dodgeRecharge(this);
    if (this.cls === 'huntress') huntOnDodge(this);
    uniqueOnDodge(this);
    p.setFacing(angle);
    this.tweens.add({ targets: p.container, scale: 0.88, duration: 110, yoyo: true });
    this.moveTarget = null;
    this.attackTarget = null;
  }

  private drinkDraught() {
    const p = this.player;
    if (!this.started || this.paused || p.dead || p.draughts <= 0 || p.health >= p.stats.maxHealth) return;
    if (this.sr('tollTaker')) { this.floatText(p.x, p.y - 50, 'The Toll Taker drinks only life', '#b9b2a4', 16); return; }
    p.draughts--;
    this.healFromDraught();
  }

  /** What a draught does when drunk, from the belt or straight off the ground. */
  private healFromDraught() {
    const p = this.player;
    const heal = Math.round(p.stats.maxHealth * 0.45 * (this.sr('bloodied') ? 0.5 : 1));
    p.health = Math.min(p.stats.maxHealth, p.health + heal);
    sound.play('draught');
    this.floatText(p.x, p.y - 50, `+${heal}`, '#e07a55', 22);
  }

  gainValor(n: number) {
    this.player.valor = Math.min(100, this.player.valor + n);
  }

  private animSpear() {
    const s = this.player.parts.spear;
    this.tweens.killTweensOf(s);
    s.y = 0;
    this.tweens.add({ targets: s, y: -24, duration: 60, yoyo: true, ease: 'Quad.out' });
  }

  arcFlash(x: number, y: number, angle: number, range: number, arcDeg: number, color: number) {
    const g = this.add.graphics().setDepth(DEPTH.fx);
    const half = Phaser.Math.DegToRad(arcDeg / 2);
    g.fillStyle(color, 0.22);
    g.slice(x, y, range, angle - half, angle + half, false);
    g.fillPath();
    this.tweens.add({ targets: g, alpha: 0, duration: 180, onComplete: () => g.destroy() });
  }

  /** Hits every living enemy inside a cone. Returns how many were hit. */
  hitArc(x: number, y: number, angle: number, range: number, arcDeg: number, damage: number,
    opts: { stun?: number; knockback?: number; onHit?: (e: Enemy) => void; mult?: (e: Enemy) => number } = {}) {
    let n = 0;
    const half = Phaser.Math.DegToRad(arcDeg / 2);
    for (const e of this.enemies) {
      if (!e.alive) continue;
      const d = Phaser.Math.Distance.Between(x, y, e.x, e.y);
      if (d > range + e.def.radius) continue;
      const a = Math.atan2(e.y - y, e.x - x);
      const diff = Math.abs(Phaser.Math.Angle.Wrap(a - angle));
      const slack = Math.atan2(e.def.radius, Math.max(d, 1));
      if (diff > half + slack && d > e.def.radius + 10) continue;
      n++;
      const kb = opts.knockback ? { x: Math.cos(a) * opts.knockback, y: Math.sin(a) * opts.knockback } : undefined;
      this.damageEnemy(e, damage * (opts.mult?.(e) ?? 1), a, { knock: kb, stun: opts.stun });
      opts.onHit?.(e);
    }
    return n;
  }

  /** Obol of the Ferryman: kills and blocks pay a toll coin. Each coin held adds damage; a full purse empowers the next primary attack. */
  gainToll() {
    const p = this.player;
    if (!p.hasUnique('ferrymanObol') || p.tollCoins >= TOLL_MAX) return;
    p.tollCoins++;
    p.invalidate();
    this.floatText(p.x + 18, p.y - 40, `Toll ${p.tollCoins}/${TOLL_MAX}`, '#a9e3cf', 13);
    if (p.tollCoins >= TOLL_MAX && !p.empoweredThrust) {
      p.empoweredThrust = true;
      this.floatText(p.x, p.y - 60, `Your next ${SKILL_BY_ID[this.primary].name} parts the Styx`, '#a9e3cf', 18);
    }
  }

  /** Spend a full purse: three piercing waves of Styx water that stun what they touch. */
  payToll(angle: number) {
    const p = this.player;
    const dmg = p.stats.weaponDamage * 4; // the full purse's damage bonus counts for the waves
    p.empoweredThrust = false;
    p.tollCoins = 0;
    p.invalidate();
    for (const off of [-0.3, 0, 0.3]) {
      this.fireProjectile('wave', p.x, p.y, angle + off, 640, 1.3, 56, 'player', dmg, true, 1.6,
        { onHit: (e) => { e.stun = Math.max(e.stun, 0.8); } });
    }
    this.cameras.main.shake(140, 0.004);
    this.floatText(p.x, p.y - 50, 'The toll is paid', '#a9e3cf', 20);
    sound.play('wave');
  }

  fireProjectile(tex: string, x: number, y: number, angle: number, speed: number, life: number, radius: number,
    owner: 'player' | 'enemy', damage: number, pierce: boolean, scale: number,
    extra: Pick<Projectile, 'source' | 'valorOnHit' | 'returning' | 'onHit' | 'lightning' | 'trail' | 'critBonus' | 'forceCrit'> = {}) {
    const sprite = this.add.image(x + Math.cos(angle) * 20, y + Math.sin(angle) * 20, tex)
      .setDepth(DEPTH.projectiles).setRotation(angle + Math.PI / 2).setScale(scale);
    if (tex === 'soulfire' || tex === 'sunbolt' || tex === 'spark' || tex === 'chariot') sprite.setBlendMode(Phaser.BlendModes.ADD);
    this.projectiles.push({ sprite, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, life, radius, owner, damage, hit: new Set(), pierce, ...extra });
    return sprite;
  }

  // ---------------------------------------------------------------- damage

  damageEnemy(e: Enemy, amount: number, fromAngle: number,
    opts: DamageOpts = {}) {
    if (!e.alive) return;
    const p = this.player;
    let dmg = amount * (0.9 + Math.random() * 0.2);
    if (this.cls === 'oracle') {
      const o = oracleDamageMult(this, e, opts);
      dmg *= o.mult;
      if (o.crit) opts = { ...opts, forceCrit: true };
    }
    if (this.cls === 'psychopomp') dmg *= psychoDamageMult(this, e);
    if (this.cls === 'huntress') dmg *= huntDamageMult(this, e);
    dmg *= ascDamageMult(this, e, opts);
    {
      const u = uniqueDamageMult(this, e, opts);
      dmg *= u.mult;
      if (u.crit) opts = { ...opts, forceCrit: true };
    }
    if (p.warcry > 0) dmg *= 1.3 + 0.05 * (this.sr('warcry') - 1);
    if (this.sr('bloodied') && p.health < p.stats.maxHealth / 2) dmg *= 1.4;
    if (e.stun > 0 && this.up('bash', 0)) dmg *= 1.2;
    if (p.countered && !opts.dot) { dmg *= 1 + 0.2 * this.sr('counterstroke'); p.countered = false; }
    // Bone Hoplites block hits that land on their shield, unless stunned.
    if (e.def.frontGuard && e.stun <= 0) {
      const toAttacker = fromAngle + Math.PI;
      if (Math.abs(Phaser.Math.Angle.Wrap(toAttacker - e.facing)) < Phaser.Math.DegToRad(65)) {
        dmg *= [e.def.frontGuard, 0.5, 0.75][this.sr('findGap')];
        if (Math.random() < 0.5) this.floatText(e.x, e.y - 30, 'Guarded', '#a9c9b0', 15);
      }
    }
    if (p.bloodlust > 0 && !opts.dot) {
      const gorge = this.up('bloodlust', 1) ? 2 : 1;
      const cap = p.stats.maxHealth * 0.08 * gorge;
      const h = Math.min(p.stats.maxHealth * 0.015 * gorge, cap - p.lustHealed);
      if (h > 0) { p.lustHealed += h; p.health = Math.min(p.stats.maxHealth, p.health + h); }
    }
    const crit = !opts.dot && (opts.forceCrit || Math.random() < p.stats.crit + (opts.critBonus ?? 0) + ascCritBonus(this, e));
    if (crit) dmg *= 1 + p.stats.critDmg;
    dmg = Math.max(1, Math.round(dmg));
    if (e.elite) dmg = Math.round(absorb(this, e, dmg));
    if (e.boss) { dmg = bossTakeHit(this, e, dmg); if (dmg <= 0) return; }
    e.hp -= dmg;
    uniqueOnHit(this, e, dmg, crit, opts);
    ascOnHit(this, e, dmg, opts);
    // Thread of Fate: share the hit with every other bound enemy.
    if (e.tether && !opts.shared) {
      const share = dmg * e.tether.share;
      for (const o of e.tether.members) if (o !== e && o.alive) this.damageEnemy(o, share, fromAngle, { dot: true, shared: true });
    }
    p.combatTimer = 0;
    this.floatText(e.x + (Math.random() - 0.5) * 20, e.y - 24, `${dmg}`, crit ? '#f0d189' : opts.dot ? '#d9826a' : '#ece3d2', crit ? 26 : opts.dot ? 14 : 18);
    if (!opts.dot) sound.play(crit ? 'crit' : 'hit', e);
    e.sprite.setTintFill(0xfff4dc);
    this.time.delayedCall(70, () => { if (e.alive && e.sprite.active) e.sprite.clearTint(); });
    if (opts.knock && !e.boss) e.knock = { vx: opts.knock.x, vy: opts.knock.y, t: 0.18 };
    if (opts.stun) {
      e.stun = opts.stun;
      e.state = 'recover';
      e.timer = 0.2;
      e.glow?.setVisible(false);
    }
    if (e.state === 'idle') e.state = 'chase';
    if (e.hp <= 0) this.killEnemy(e);
  }

  damagePlayer(amount: number, source?: Enemy) {
    const p = this.player;
    if (p.dead || p.invuln > 0) return;
    p.combatTimer = 0;
    if (this.cls === 'huntress' && huntEvades(this)) return;
    if (uniqueEvades(this)) return;
    const block = Math.min(0.85, p.stats.block + (p.aspis > 0 ? 0.4 : 0) + uniqueBlockBonus(this));
    if (Math.random() < block) {
      this.floatText(p.x, p.y - 44, 'Blocked', '#d6a24e', 18);
      sound.play('block');
      this.tweens.add({ targets: p.parts.shield, scale: 0.6, duration: 70, yoyo: true });
      this.onBlock(source);
      this.gainToll();
      return;
    }
    let taken = amount * (100 / (100 + p.stats.armor));
    if (p.aspis > 0 && this.up('aspis', 1)) taken *= 0.7;
    if (p.rimGuard > 0) taken *= 0.8;
    if (!p.moving) taken *= 1 - 0.08 * this.sr('standFirm');
    taken *= 1 - 0.06 * this.sr('seersCalm');
    taken *= 1 - 0.05 * this.sr('quietEnd');
    if (this.sr('windrunner')) taken *= 1.25;
    if (source && fieldSoothes(this, source)) taken *= 0.75;
    taken *= uniqueTakenMult(this, source);
    taken *= ascTakenMult(this);
    if (p.drainWard > 0) {
      const soak = Math.min(p.drainWard, taken);
      p.drainWard -= soak;
      taken -= soak;
      if (taken <= 0.5) { this.floatText(p.x, p.y - 44, 'Absorbed', '#d8d2c4', 16); sound.play('absorb'); return; }
    }
    if (p.aegisHp > 0) {
      const soak = Math.min(p.aegisHp, taken);
      p.aegisHp -= soak;
      taken -= soak;
      if (taken <= 0.5) { this.floatText(p.x, p.y - 44, 'Absorbed', '#bfe3ff', 16); sound.play('absorb'); return; }
    }
    const dmg = Math.max(1, Math.round(taken));
    p.health -= dmg;
    if (source?.elite) onEliteHit(this, source, dmg);
    uniqueOnHurt(this, source);
    this.floatText(p.x + (Math.random() - 0.5) * 16, p.y - 40, `${dmg}`, '#e0573a', 18);
    sound.play('hurt');
    this.cameras.main.shake(70, 0.0025);
    for (const part of Object.values(p.parts)) part.setTint(0xff9a80);
    this.time.delayedCall(90, () => Object.values(p.parts).forEach((x) => x.clearTint()));
    if (p.health <= 0) this.playerDied();
  }

  /** Everything that happens when the hero blocks a hit. */
  private onBlock(source?: Enemy) {
    const p = this.player;
    if (this.sr('counterstroke')) p.countered = true;
    if (this.sr('resolve')) this.gainValor(4 * this.sr('resolve'));
    if (p.aspis > 0) this.gainValor(10);
    uniqueOnBlock(this, source);
    if (!source?.alive) return;
    const ang = Math.atan2(source.y - p.y, source.x - p.x);
    if (p.aspis > 0 && this.up('aspis', 0) && Phaser.Math.Distance.Between(p.x, p.y, source.x, source.y) < 160) {
      this.arcFlash(p.x, p.y, ang, 80, 50, 0xd6a24e);
      this.damageEnemy(source, p.stats.weaponDamage, ang);
    }
    if (this.sr('wallOfSparta') && source.alive) {
      this.fireProjectile('javelin', p.x, p.y, ang, 900, 1, 12, 'player', p.stats.weaponDamage * 1.5, false, 1);
    }
  }

  /** Removes an enemy without a kill: no experience or loot. Its pack still counts down, so the shore refills. */
  dismissEnemy(e: Enemy) {
    if (!e.alive) return;
    e.alive = false;
    e.glow?.destroy();
    if (e.elite) { e.elite.aura.destroy(); e.elite.label.destroy(); }
    this.tweens.add({ targets: e.sprite, alpha: 0, duration: 400, onComplete: () => e.sprite.destroy() });
    const count = this.packCounts.get(e.pack);
    if (count !== undefined) {
      if (count <= 1) { this.packCounts.delete(e.pack); this.respawnTimers.push(8); }
      else this.packCounts.set(e.pack, count - 1);
    }
  }

  killEnemy(e: Enemy) {
    if (!e.alive) return;
    e.alive = false;
    log('KILL', `${e.def.name} (pack ${e.pack})`);
    if (!e.boss) sound.play(e.elite ? 'eliteKill' : 'kill', e);
    e.glow?.destroy();
    onEliteDeath(this, e);
    this.tweens.add({ targets: e.sprite, alpha: 0, scale: e.baseScale * 0.6, duration: 260, onComplete: () => e.sprite.destroy() });
    const count = this.packCounts.get(e.pack);
    if (count !== undefined) {
      if (count <= 1) { this.packCounts.delete(e.pack); this.respawnTimers.push(8); }
      else this.packCounts.set(e.pack, count - 1);
    }
    const reward = e.elite ? ELITE_REWARD : 1;
    this.gainXp(enemyXp(e.def, e.level) * reward * this.zoneDef.xpMult);
    this.gainToll();
    oracleOnKill(this, e);
    if (this.cls === 'psychopomp') psychoOnKill(this, e);
    if (this.cls === 'huntress') huntOnKill(this, e);
    uniqueOnKill(this, e);
    ascOnKill(this, e);
    if (this.sr('feast')) this.heal(this.player.stats.maxHealth * 0.02 * this.sr('feast'));
    if (this.player.bloodlust > 0 && this.up('bloodlust', 0)) this.player.bloodlust += 1;

    if (e.boss) { (e.def.id === 'cerberus' ? onCerberusDeath : onCharonDeath)(this, e); return; }
    if (e.summoned) return;
    const lvl = this.player.level;
    const ilvl = this.itemLevel();
    const luck = this.lootLuck();
    if (e.elite) {
      // Elites always drop an item with much better odds, often a second, and a big purse.
      this.dropLoot('obol', e.x, e.y, Math.ceil((2 + Math.random() * 6) * (1 + lvl * 0.3) * 1.4 * reward));
      this.dropLoot('item', e.x - 14, e.y - 4, 1, generateItem(ilvl, 1.6 + luck, this.cls));
      if (Math.random() < 0.5) this.dropLoot('item', e.x + 16, e.y + 8, 1, generateItem(ilvl, 1.6 + luck, this.cls));
      if (Math.random() < 0.35) this.dropLoot('draught', e.x + 4, e.y + 18, 1);
      return;
    }
    // About 2.5x the old gold: drops more often, and tougher foes carry more.
    const purse = e.def.id === 'shade' ? 1 : 1.4;
    if (Math.random() < 0.75) this.dropLoot('obol', e.x, e.y, Math.ceil((2 + Math.random() * 6) * (1 + lvl * 0.3) * purse));
    if (Math.random() < 0.07) this.dropLoot('draught', e.x + 14, e.y + 6, 1);
    if (Math.random() < e.def.itemDropChance * (1 + 0.08 * this.tier)) {
      this.dropLoot('item', e.x - 10, e.y - 4, 1, generateItem(ilvl, (e.def.id === 'shade' ? 0 : 0.3) + luck, this.cls));
    }
  }

  // ---------------------------------------------------------------- zones and toll tiers

  /** Level of the items that drop here: higher across the Styx, and higher again at each toll tier. */
  itemLevel() { return this.player.level + this.zoneDef.itemBonus + tierMods(this.tier).itemLevels; }
  /** Added to the rarity bonus of every drop. */
  lootLuck() { return this.zoneDef.luck + tierMods(this.tier).luck; }
  /** How many packs the shore holds: denser at each toll tier. */
  packTarget() { return Math.round(packsAlive(this.player.level) * (1 + tierMods(this.tier).density)); }
  /** The highest toll tier the ferryman will take you across at. */
  get tierOpen() { return this.player.level >= MAX_LEVEL ? Math.max(1, this.maxTier) : 0; }

  private gainXp(n: number) {
    const p = this.player;
    if (p.level >= MAX_LEVEL) return;
    const startLevel = p.level;
    p.xp += n;
    while (p.level < MAX_LEVEL && p.xp >= xpToNext(p.level)) {
      p.xp -= xpToNext(p.level);
      p.level++;
      p.invalidate();
      p.health = p.stats.maxHealth;
      this.floatText(p.x, p.y - 70, `Level ${p.level}`, '#f0d189', 30);
      sound.play('levelup');
      const ring = this.add.circle(p.x, p.y, 10).setStrokeStyle(3, GOLD, 1).setDepth(DEPTH.fx);
      this.tweens.add({ targets: ring, radius: 120, alpha: 0, duration: 700, onComplete: () => ring.destroy() });
      this.freeRestocks++;
      const tier = TIER_LEVELS.indexOf(p.level as (typeof TIER_LEVELS)[number]);
      let opened = tier > 1 ? ` Tier ${['I', 'II', 'III', 'IV'][tier - 1]} of the skill tree is open.` : '';
      if (p.level === ASCEND_LEVEL) opened += ' You can ascend: choose an archetype at the bottom of the skill tree.';
      else if (p.level > ASCEND_LEVEL && p.ascension) opened += p.level === CAPSTONE_LEVEL ? ' Your capstone is open, and you have an Ascension point.' : ' You have an Ascension point to spend.';
      this.hud.toast(`Level ${p.level}: 2 skill points to spend (press K), and a free restock at the merchant.${opened}`);
      log('LEVEL', `${p.level}`);
    }
    if (p.level >= MAX_LEVEL) p.xp = 0;
    if (p.level !== startLevel) this.saveProgress();
  }

  private playerDied() {
    const p = this.player;
    p.dead = true;
    p.health = 0;
    p.whirl = 0;
    p.dash = null;
    p.container.setScale(1);
    this.leftHeld = this.rightHeld = false;
    this.tweens.add({ targets: p.container, alpha: 0.35, duration: 400 });
    log('DEATH', `at ${Math.round(p.x)},${Math.round(p.y)}`);
    sound.play('death');
    endFightOnDeath(this);
    const lost = Math.floor(p.obols * 0.1);
    p.obols -= lost;
    this.hud.showDeath(lost);
    this.saveProgress();
  }

  respawn() {
    const PLAYER_SPAWN = this.zoneDef.spawn;
    log('RESPAWN');
    sound.play('respawn');
    const p = this.player;
    p.dead = false;
    p.health = p.stats.maxHealth;
    p.valor = 0;
    p.dash = null;
    p.whirl = p.aspis = p.bloodlust = p.corona = p.aegisHp = p.aegisT = p.drainWard = p.veil = p.moon = p.lightFeet = 0;
    p.veilStrike = false;
    p.parts.shield.y = 0;
    p.container.setAlpha(1).setPosition(PLAYER_SPAWN.x, PLAYER_SPAWN.y);
    p.invuln = 2;
    for (const e of this.enemies) if (e.alive && Phaser.Math.Distance.Between(e.x, e.y, p.x, p.y) < 500) { e.state = 'idle'; }
    this.moveTarget = null;
    this.attackTarget = null;
  }

  // ---------------------------------------------------------------- enemies

  private spawnPack() {
    const packs = this.zoneDef.packs(this.player.level);
    const comp: EnemyId[] = [...packs[Math.floor(Math.random() * packs.length)]];
    for (let i = extraShades(this.player.level); i > 0; i--) comp.push('shade');
    let cx = 0, cy = 0;
    let fallback: [number, number] | null = null;
    let placed = false;
    for (let tries = 0; tries < 40 && !placed; tries++) {
      cx = 120 + Math.random() * (WORLD_W - 240);
      cy = BANK_Y + 140 + Math.random() * (WORLD_H - BANK_Y - 220);
      const farFromPlayer = Phaser.Math.Distance.Between(cx, cy, this.player.x, this.player.y) > 650;
      if (!farFromPlayer || spawnBlocked(this, cx, cy)) continue;
      fallback = [cx, cy];
      // A dense shore can run out of room 300 apart, so later tries accept packs closer together, never closer to the hero.
      const gap = tries < 20 ? 300 : tries < 32 ? 200 : 120;
      placed = this.enemies.every((e) => !e.alive || Phaser.Math.Distance.Between(cx, cy, e.x, e.y) > gap);
    }
    if (!placed && fallback) [cx, cy] = fallback;
    const id = this.nextPackId++;
    log('SPAWN', `pack ${id}: ${comp.join(', ')} at ${Math.round(cx)},${Math.round(cy)}`);
    this.packCounts.set(id, comp.length);
    const tm = tierMods(this.tier);
    const elite = Math.random() < ELITE_CHANCE + this.zoneDef.eliteBonus + tm.elite ? eliteIndex(comp) : -1;
    comp.forEach((eid, i) => {
      const a = (i / comp.length) * Math.PI * 2;
      const e = this.spawnEnemy(eid, cx + Math.cos(a) * 60, cy + Math.sin(a) * 60, id);
      if (i === elite) {
        const mods = rollMods(this.player.level + this.zoneDef.levelBonus);
        makeElite(this, e, tm.thirdMod ? extraMod(mods) : mods);
      }
    });
  }

  spawnEnemy(id: EnemyId, x: number, y: number, pack: number): Enemy {
    const def = ENEMIES[id];
    const lvl = this.player.level;
    const baseScale = def.scale / ART_RES;
    const sprite = this.add.image(x, y, def.art).setScale(baseScale).setDepth(DEPTH.enemies).setAlpha(0);
    this.tweens.add({ targets: sprite, alpha: 1, duration: 500 });
    // Across the Styx and at each toll tier, enemies fight as if they were higher level, without giving more experience.
    const tm = tierMods(this.tier);
    const power = lvl + this.zoneDef.levelBonus + tm.levels;
    const maxHp = Math.round((id === 'charon' || id === 'cerberus' ? bossHealth(def, power) : enemyHealth(def, power)) * tm.health);
    const e: Enemy = {
      def, level: lvl, sprite, x, y, hp: maxHp, maxHp, damage: enemyDamage(def, power),
      state: 'idle', timer: Math.random(), facing: Math.random() * Math.PI * 2, stun: 0, knock: null, alive: true, pack, baseScale,
      bleed: null, wallTick: 0, burn: null, mark: 0, tether: null, foretoldHit: false, frozenBy: null,
      curse: null, wither: null, sworn: null, chill: 0, quarry: 0,
    };
    if (def.kind === 'ranged') {
      e.glow = this.add.image(x, y, 'soulfire').setDepth(DEPTH.projectiles).setBlendMode(Phaser.BlendModes.ADD).setVisible(false);
    }
    if (def.special) initFoe(e);
    this.moveCircle(e, def.radius, 0, 0);
    this.enemies.push(e);
    return e;
  }

  private updateEnemies(dt: number) {
    const p = this.player;
    for (const e of this.enemies) {
      if (!e.alive) continue;
      const def = e.def;
      // Melee enemies may go for the Psychopomp's summons instead of the hero.
      const foe = def.kind === 'melee' && this.allies.length ? enemyTarget(this, e) : null;
      const tr = foe ? foe.radius : p.radius;
      const dx = (foe ? foe.x : p.x) - e.x, dy = (foe ? foe.y : p.y) - e.y;
      const dist = Math.hypot(dx, dy);
      const toPlayer = Math.atan2(dy, dx);
      const ts = this.enemyTimeScale(e);
      e.timer -= dt * ts;
      updateElite(this, e, dt);
      if (e.mark > 0) e.mark = Math.max(0, e.mark - dt);
      if (e.burn) {
        e.burn.timer -= dt;
        if (e.burn.timer <= 0) {
          e.burn.timer = 0.5;
          e.burn.ticks--;
          const b = e.burn;
          if (b.ticks <= 0) e.burn = null;
          this.damageEnemy(e, b.dmg, toPlayer + Math.PI, { dot: true, burn: true });
          if (!e.alive) continue;
        }
      }
      if (e.bleed) {
        e.bleed.timer -= dt;
        if (e.bleed.timer <= 0) {
          e.bleed.timer = 0.5;
          e.bleed.ticks--;
          const b = e.bleed;
          if (b.ticks <= 0) e.bleed = null;
          this.damageEnemy(e, b.dmg, toPlayer + Math.PI, { dot: true });
          if (!e.alive) continue;
        }
      }
      if (e.boss) { (def.id === 'cerberus' ? updateCerberus : updateCharon)(this, e, dt); this.syncEnemy(e); continue; }

      if (e.knock) {
        this.moveCircle(e, def.radius, e.knock.vx * dt, e.knock.vy * dt);
        e.knock.t -= dt;
        if (e.knock.t <= 0) e.knock = null;
      }
      if (e.stun > 0) {
        e.stun -= dt;
        interruptFoe(e);
        e.sprite.setScale(e.baseScale);
        this.syncEnemy(e);
        continue;
      }

      const slowed = this.pools.some((pl) => Phaser.Math.Distance.Between(pl.x, pl.y, e.x, e.y) < pl.r);
      const speed = def.speed * (e.speedMult ?? 1) * (slowed ? 0.5 : 1) * ts * (this.cls === 'psychopomp' ? psychoSlow(this, e) : 1) * (this.cls === 'huntress' ? huntSlow(this, e) : 1) * ascSlow(this, e);

      // Cloak of Night: enemies lose sight of the Huntress.
      const hidden = p.dead || p.veil > 0;
      const aggro = def.aggro * aggroScale(p.level);
      if (hidden && !foe && e.state !== 'idle') { e.state = 'idle'; e.glow?.setVisible(false); e.sprite.setScale(e.baseScale); }
      if (e.foe) {
        updateFoe(this, e, dt, { foe, tx: foe ? foe.x : p.x, ty: foe ? foe.y : p.y, tr, dist, ang: toPlayer, speed, aggro, hidden, ts });
        this.syncEnemy(e);
        continue;
      }
      switch (e.state) {
        case 'idle':
          if ((!hidden || foe) && dist < aggro) e.state = 'chase';
          break;
        case 'chase': {
          e.facing = rotateToward(e.facing, toPlayer, 6 * dt);
          if (def.kind === 'melee') {
            if (dist - tr > def.attackRange) this.moveCircle(e, def.radius, Math.cos(toPlayer) * speed * dt, Math.sin(toPlayer) * speed * dt);
            else if (e.timer <= 0) { e.state = 'windup'; e.timer = def.windup; }
          } else {
            const [near, far] = def.keepDistance!;
            if (dist < near) this.moveCircle(e, def.radius, -Math.cos(toPlayer) * speed * 0.8 * dt, -Math.sin(toPlayer) * speed * 0.8 * dt);
            else if (dist > far) this.moveCircle(e, def.radius, Math.cos(toPlayer) * speed * dt, Math.sin(toPlayer) * speed * dt);
            if (dist < def.attackRange && e.timer <= 0) { e.state = 'windup'; e.timer = def.windup; e.glow?.setVisible(true); }
          }
          if (dist > aggro * 1.8) e.state = 'idle';
          break;
        }
        case 'windup': {
          e.facing = rotateToward(e.facing, toPlayer, 2.5 * dt);
          const prog = 1 - e.timer / def.windup;
          if (def.kind === 'melee') e.sprite.setScale(e.baseScale * (1 + 0.14 * prog));
          if (e.glow) e.glow.setScale(0.4 + prog * 0.9).setAlpha(0.5 + prog * 0.5);
          if (e.timer <= 0) {
            e.sprite.setScale(e.baseScale);
            if (def.kind === 'melee') {
              const lunge = 14;
              sound.play('swing', e, 0.8);
              this.moveCircle(e, def.radius, Math.cos(e.facing) * lunge, Math.sin(e.facing) * lunge);
              const facingDiff = Math.abs(Phaser.Math.Angle.Wrap(toPlayer - e.facing));
              if (dist - tr <= def.attackRange + 18 && facingDiff < 1.1) {
                if (foe) hitAlly(this, foe, e.damage, e);
                else this.damagePlayer(e.damage, e);
              }
            } else {
              const t = this.torchPoint(e);
              const ang = Math.atan2(p.y - t.y, p.x - t.x);
              this.fireProjectile('soulfire', t.x, t.y, ang, def.projectileSpeed!, 2.2, 12, 'enemy', e.damage, false, 0.8, { source: e });
              sound.play('enemyFire', e);
              e.glow?.setVisible(false);
            }
            e.state = 'recover';
            e.timer = def.attackCooldown * cooldownMult(e);
          }
          break;
        }
        case 'recover':
          if (def.kind === 'melee' && dist - tr > def.attackRange + 10) {
            this.moveCircle(e, def.radius, Math.cos(toPlayer) * speed * 0.5 * dt, Math.sin(toPlayer) * speed * 0.5 * dt);
          }
          e.facing = rotateToward(e.facing, toPlayer, 3 * dt);
          if (e.timer <= 0) { e.state = 'chase'; e.timer = 0; }
          break;
      }
      this.syncEnemy(e);
    }

    // Separation: enemies push apart and away from the hero.
    const alive = this.enemies.filter((e) => e.alive);
    for (let i = 0; i < alive.length; i++) {
      const a = alive[i];
      for (let j = i + 1; j < alive.length; j++) {
        const b = alive[j];
        const dx = b.x - a.x, dy = b.y - a.y;
        const d = Math.hypot(dx, dy), min = a.def.radius + b.def.radius;
        if (d < min && d > 0.01) {
          const push = (min - d) / 2;
          this.moveCircle(a, a.def.radius, (-dx / d) * push, (-dy / d) * push);
          this.moveCircle(b, b.def.radius, (dx / d) * push, (dy / d) * push);
        }
      }
      if (!p.dead && !p.dash) {
        const dx = a.x - p.x, dy = a.y - p.y;
        const d = Math.hypot(dx, dy), min = a.def.radius + p.radius - 4;
        if (d < min && d > 0.01) this.moveCircle(a, a.def.radius, (dx / d) * (min - d), (dy / d) * (min - d));
      }
      this.syncEnemy(a);
    }
    if (this.enemies.length > alive.length + 20) this.enemies = alive;
  }

  private torchPoint(e: Enemy) {
    const lx = 16 * e.def.scale, ly = -30 * e.def.scale;
    const r = e.facing + Math.PI / 2;
    return { x: e.x + lx * Math.cos(r) - ly * Math.sin(r), y: e.y + lx * Math.sin(r) + ly * Math.cos(r) };
  }

  private syncEnemy(e: Enemy) {
    e.sprite.setPosition(e.x, e.y).setRotation(e.facing + Math.PI / 2);
    if (e.glow) { const t = this.torchPoint(e); e.glow.setPosition(t.x, t.y); }
  }

  private updateRespawns(dt: number) {
    for (let i = this.respawnTimers.length - 1; i >= 0; i--) {
      this.respawnTimers[i] -= dt;
      if (this.respawnTimers[i] <= 0) { this.respawnTimers.splice(i, 1); this.spawnPack(); }
    }
    // When the hero levels into a denser shore, the new packs arrive a couple of seconds apart rather than all at once.
    if (this.packCounts.size + this.respawnTimers.length < this.packTarget()) {
      this.respawnTimers.push(2 + 2 * this.respawnTimers.length);
    }
  }

  // ---------------------------------------------------------------- projectiles, pools

  private updateProjectiles(dt: number) {
    const p = this.player;
    for (const pr of this.projectiles) {
      if (pr.returning && !pr.returning.back && pr.life <= pr.returning.half) {
        pr.returning.back = true;
        pr.hit.clear();
        pr.valorOnHit = undefined;
      }
      if (pr.returning?.back) {
        // Fly back to the hero's hand.
        const speed = Math.hypot(pr.vx, pr.vy);
        const a = Math.atan2(p.y - pr.sprite.y, p.x - pr.sprite.x);
        pr.vx = Math.cos(a) * speed; pr.vy = Math.sin(a) * speed;
        pr.sprite.setRotation(a + Math.PI / 2);
        pr.life = p.dead ? 0 : Math.max(pr.life, 0.1);
        if (Phaser.Math.Distance.Between(p.x, p.y, pr.sprite.x, pr.sprite.y) < Math.max(28, speed * dt + 6)) pr.life = 0;
      }
      // Enemy missiles crawl through Slow Time.
      const pdt = pr.owner === 'enemy' && this.inSlowZone(pr.sprite.x, pr.sprite.y) ? dt * 0.3 : dt;
      pr.sprite.x += pr.vx * pdt;
      pr.sprite.y += pr.vy * pdt;
      pr.life -= pdt;
      if (pr.trail) {
        pr.trail.t -= dt;
        if (pr.trail.t <= 0) {
          pr.trail.t = pr.trail.every;
          this.zones.push({ kind: 'fire', x: pr.sprite.x, y: pr.sprite.y, r: 42, life: 4, tick: 0.5, dmg: pr.trail.dmg });
        }
      }
      if (pr.sprite.y < BANK_Y - 30 && pr.owner === 'player') pr.life = Math.min(pr.life, 0.05);
      if (pr.owner === 'player') {
        for (const e of this.enemies) {
          if (!e.alive || pr.hit.has(e)) continue;
          if (Phaser.Math.Distance.Between(e.x, e.y, pr.sprite.x, pr.sprite.y) < e.def.radius + pr.radius) {
            pr.hit.add(e);
            const close = pr.returning && Phaser.Math.Distance.Between(p.x, p.y, e.x, e.y) - e.def.radius < 110;
            this.damageEnemy(e, pr.damage * (close ? 0.8 : 1), Math.atan2(pr.vy, pr.vx), { lightning: pr.lightning, critBonus: pr.critBonus, forceCrit: pr.forceCrit });
            pr.onHit?.(e);
            if (pr.valorOnHit) { this.gainValor(pr.valorOnHit); pr.valorOnHit = undefined; }
            if (!pr.pierce) { pr.life = 0; break; }
          }
        }
      } else if (!p.dead && Phaser.Math.Distance.Between(p.x, p.y, pr.sprite.x, pr.sprite.y) < p.radius + pr.radius) {
        this.damagePlayer(pr.damage);
        pr.life = 0;
      }
      for (const [cx, cy] of this.columns) {
        if (pr.owner === 'enemy' && Phaser.Math.Distance.Between(cx, cy, pr.sprite.x, pr.sprite.y) < COLUMN_R + 4) pr.life = 0;
      }
      if (pr.owner === 'enemy') {
        for (const w of this.walls) {
          if (w.spots.some((sp) => Phaser.Math.Distance.Between(sp.x, sp.y, pr.sprite.x, pr.sprite.y) < WALL_R + pr.radius)) pr.life = 0;
        }
      }
      if (pr.life <= 0) pr.sprite.destroy();
    }
    this.projectiles = this.projectiles.filter((pr) => pr.life > 0);
  }

  private addPool(x: number, y: number) {
    const img = this.add.image(x, y, 'soulfire').setDepth(DEPTH.pools).setDisplaySize(70, 70).setAlpha(0.45).setTint(0x3a8f80);
    this.pools.push({ x, y, r: 34, life: 3, img });
  }

  private updatePools(dt: number) {
    for (const pl of this.pools) {
      pl.life -= dt;
      pl.img.setAlpha(Math.min(0.45, pl.life * 0.4));
      if (pl.life <= 0) pl.img.destroy();
    }
    this.pools = this.pools.filter((pl) => pl.life > 0);
  }

  // ---------------------------------------------------------------- loot

  dropLoot(kind: Loot['kind'], x: number, y: number, amount: number, item?: Item) {
    if (kind === 'obol') amount = Math.ceil(amount * obolMult(this) * this.zoneDef.obolMult * tierMods(this.tier).obols);
    const extra: Phaser.GameObjects.GameObject[] = [];
    let sprite: Phaser.GameObjects.Image;
    if (kind === 'item' && item) {
      const hex = RARITY[item.rarity].color;
      const color = Phaser.Display.Color.HexStringToColor(hex).color;
      const rank = RARITY[item.rarity].rank;
      const glowSize = [34, 72, 104, 136][rank];
      const glow = this.add.image(x, y, 'glow').setTint(color).setDepth(DEPTH.loot).setBlendMode(Phaser.BlendModes.ADD)
        .setDisplaySize(glowSize, glowSize * 0.75).setAlpha(rank === 0 ? 0.5 : 0.85);
      extra.push(glow);
      if (rank >= 2) {
        // Heroic and unique items send up a beam of light you can spot from across the shore.
        const beam = this.add.image(x, y + 4, 'beam').setOrigin(0.5, 1).setTint(color).setDepth(DEPTH.loot)
          .setBlendMode(Phaser.BlendModes.ADD).setDisplaySize(rank === 3 ? 30 : 22, rank === 3 ? 260 : 180).setAlpha(0.9);
        extra.push(beam);
        this.tweens.add({ targets: [glow, beam], alpha: 0.45, duration: 650, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
        const ring = this.add.circle(x, y, 12).setStrokeStyle(3, color, 1).setDepth(DEPTH.fx);
        this.tweens.add({ targets: ring, radius: 110, alpha: 0, duration: 650, onComplete: () => ring.destroy() });
        this.hud.toast(`${RARITY[item.rarity].label} item: ${item.name}`, hex);
      }
      // A unique's thunder is heard at full strength wherever it lands.
      sound.play(`drop${rank as 0 | 1 | 2 | 3}`, rank === 3 ? undefined : { x, y });
      sprite = this.add.image(x, y, 'gem').setTint(color).setDepth(DEPTH.loot).setScale(1 + rank * 0.2);
      const label = this.add.text(x, y - 20, item.name, {
        fontFamily: '"Cormorant Garamond", Georgia, serif', fontStyle: rank >= 2 ? '700' : '600',
        fontSize: `${[15, 17, 19, 21][rank]}px`, color: hex,
        backgroundColor: 'rgba(16,11,8,0.9)', padding: { x: 7, y: 2 }, resolution: 2,
      }).setOrigin(0.5, 1).setDepth(DEPTH.text - 1);
      extra.push(label);
      if (rank >= 1) {
        const frame = this.add.rectangle(x, y - 20 - label.height / 2, label.width + 2, label.height + 2)
          .setStrokeStyle(rank >= 2 ? 2 : 1, color, 1).setDepth(DEPTH.text - 1);
        extra.push(frame);
      }
    } else {
      sprite = this.add.image(x, y, kind === 'draught' ? 'draught' : kind).setDepth(DEPTH.loot);
      if (kind === 'draught') sound.play('dropDraught', { x, y });
      if (kind === 'toll') {
        const glow = this.add.image(x, y, 'glow').setTint(VERDIGRIS).setDepth(DEPTH.loot).setBlendMode(Phaser.BlendModes.ADD).setDisplaySize(40, 40);
        extra.push(glow);
      }
    }
    sprite.setScale(0.2);
    this.tweens.add({ targets: sprite, scale: 1, y: y - 6, duration: 180, ease: 'Back.out', yoyo: false });
    this.loot.push({ kind, x, y, sprite, extra, amount, item, age: 0 });
  }

  private updateLoot(dt: number) {
    const p = this.player;
    for (const l of this.loot) {
      if (l.kind !== 'draught') continue;
      l.age += dt;
      const left = DRAUGHT_LIFE - l.age;
      if (left <= 0) { this.removeLoot(l); continue; }
      if (left < DRAUGHT_BLINK) l.sprite.setAlpha(Math.sin(l.age * (left < 2 ? 22 : 12)) > 0 ? 1 : 0.25);
    }
    if (p.dead) { this.loot = this.loot.filter((l) => l.amount !== -1); return; }
    for (const l of this.loot) {
      if (l.amount === -1) continue;
      let d = Phaser.Math.Distance.Between(l.x, l.y, p.x, p.y);
      if (l.kind === 'obol' && (l.magnet || d <= OBOL_MAGNET)) {
        // Drawn in, speeding up as it closes, so it never trails behind a running hero.
        if (!l.magnet) { l.magnet = true; this.tweens.killTweensOf(l.sprite); l.sprite.setScale(1); }
        const step = Math.min(d, (520 + (OBOL_MAGNET - Math.min(d, OBOL_MAGNET)) * 2.2) * dt);
        const a = Math.atan2(p.y - l.y, p.x - l.x);
        l.x += Math.cos(a) * step; l.y += Math.sin(a) * step;
        l.sprite.setPosition(l.x, l.y - 6);
        d -= step;
      }
      const reach = l.kind === 'item' ? 68 : l.kind === 'obol' ? 24 : 96;
      if (d > reach) continue;
      if (l.kind === 'obol') { p.obols += l.amount; sound.play('coin'); this.floatText(l.x, l.y - 10, `+${l.amount} obols`, '#e0b454', 14); }
      else if (l.kind === 'draught') {
        if (p.draughts < MAX_DRAUGHTS) { p.draughts++; sound.play('pickup'); }
        // A full belt drinks the draught on the spot if the hero is hurt; otherwise it stays on the ground.
        else if (p.health < p.stats.maxHealth && !this.sr('tollTaker')) { this.healFromDraught(); log('LOOT', 'draught drunk on pickup'); }
        else continue;
      } else if (l.kind === 'toll') {
        this.gainToll();
      } else if (l.item && this.autoSalvages(l.item)) {
        const v = this.salvageItem(l.item);
        this.floatText(l.x, l.y - 14, `Salvaged +${v} obols`, RARITY[l.item.rarity].color, 14);
        sound.play('salvage');
        this.hud.refreshInventory();
      } else if (l.item) {
        const slot = p.bag.findIndex((b) => b === null);
        if (slot < 0) {
          if (this.time.now > this.bagFullNotice) { this.hud.toast('Your bag is full. Salvage items with right-click.'); this.bagFullNotice = this.time.now + 3000; }
          continue;
        }
        p.bag[slot] = l.item;
        log('LOOT', `${l.item.rarity} ${l.item.name}`);
        sound.play('pickup');
        this.hud.toast(`Picked up ${l.item.name}`, RARITY[l.item.rarity].color);
        this.hud.refreshInventory();
      }
      this.removeLoot(l);
    }
    this.loot = this.loot.filter((l) => l.amount !== -1);
  }

  /** Takes a piece of loot off the ground. It leaves the list on the next filter. */
  private removeLoot(l: Loot) {
    l.amount = -1;
    this.tweens.killTweensOf([l.sprite, ...l.extra]);
    l.sprite.destroy();
    l.extra.forEach((o) => o.destroy());
  }

  // ---------------------------------------------------------------- inventory actions (called by the HUD)

  equipFromBag(index: number) {
    const p = this.player;
    const item = p.bag[index];
    if (!item) return;
    let slot: Slot = item.slots[0];
    if (item.slots.length > 1) slot = item.slots.find((s) => !p.equipped[s]) ?? item.slots[0];
    const prev = p.equipped[slot] ?? null;
    p.equipped[slot] = item;
    p.bag[index] = prev;
    log('EQUIP', `${item.name} -> ${slot}`);
    sound.play('equip');
    this.afterGearChange();
  }

  unequip(slot: Slot) {
    const p = this.player;
    const item = p.equipped[slot];
    if (!item) return;
    const free = p.bag.findIndex((b) => b === null);
    if (free < 0) { this.hud.toast('Your bag is full.'); return; }
    p.bag[free] = item;
    delete p.equipped[slot];
    sound.play('equip');
    this.afterGearChange();
  }

  salvage(index: number) {
    const p = this.player;
    const item = p.bag[index];
    if (!item) return;
    p.bag[index] = null;
    const v = this.salvageItem(item);
    sound.play('salvage');
    this.hud.toast(`Salvaged ${item.name} for ${v} obols. You can buy it back from the merchant.`);
    this.hud.refreshInventory();
    this.saveProgress();
  }

  /** Whether an item is salvaged as soon as it's picked up, by the rarities ticked under the bag. */
  autoSalvages(item: Item) {
    return item.rarity !== 'unique' && !!this.autoSalvage[item.rarity];
  }

  /** Turns an item into obols and keeps it in the merchant's buyback list. Returns the obols gained. */
  salvageItem(item: Item) {
    const v = salvageValue(item);
    this.player.obols += v;
    this.buyback.unshift(item);
    if (this.buyback.length > BUYBACK_SIZE) this.buyback.length = BUYBACK_SIZE;
    log('SALVAGE', `${item.rarity} ${item.name} for ${v}`);
    return v;
  }

  setAutoSalvage(rarity: keyof AutoSalvage, on: boolean) {
    this.autoSalvage[rarity] = on;
    log('SETTING', `auto-salvage ${rarity} ${on}`);
    this.saveProgress();
  }

  private afterGearChange() {
    const p = this.player;
    const before = p.stats.maxHealth;
    p.invalidate();
    const ratio = p.health / before;
    p.health = Math.min(p.stats.maxHealth, Math.max(1, ratio * p.stats.maxHealth));
    if (!p.hasUnique('ferrymanObol')) { p.tollCoins = 0; p.empoweredThrust = false; }
    this.hud.refreshInventory();
    this.saveProgress();
  }

  get bagSize() { return BAG_SIZE; }

  sortBag(mode: SortMode) {
    const p = this.player;
    const items = sortItems(p.bag.filter((i): i is Item => !!i), mode);
    p.bag = [...items, ...Array(BAG_SIZE - items.length).fill(null)];
    this.hud.refreshInventory();
  }

  // ---------------------------------------------------------------- shop

  restockShop() {
    const lvl = this.player.level;
    this.shopStock = Array.from({ length: SHOP_SIZE }, () => generateItem(lvl, 0.8, this.cls));
    this.shopLevel = lvl;
    this.hud.refreshInventory();
  }

  restockCost() { return 20 + this.player.level * 15; }

  paidRestock() {
    const p = this.player;
    if (this.freeRestocks > 0) {
      this.freeRestocks--;
      log('SHOP', `free restock, ${this.freeRestocks} left`);
      this.restockShop();
      this.saveProgress();
      return;
    }
    const cost = this.restockCost();
    if (p.obols < cost) { this.hud.toast(`Restocking costs ${cost} obols.`); return; }
    p.obols -= cost;
    log('SHOP', `restocked for ${cost}`);
    sound.play('buy');
    this.restockShop();
    this.saveProgress();
  }

  buy(index: number) {
    const p = this.player;
    const item = this.shopStock[index];
    if (!item) return;
    const price = buyPrice(item);
    if (p.obols < price) { this.hud.toast(`You need ${price - p.obols} more obols.`); return; }
    const free = p.bag.findIndex((b) => b === null);
    if (free < 0) { this.hud.toast('Your bag is full.'); return; }
    p.obols -= price;
    p.bag[free] = item;
    this.shopStock[index] = null;
    log('SHOP', `bought ${item.rarity} ${item.name} for ${price}`);
    sound.play('buy');
    this.hud.toast(`Bought ${item.name}`, RARITY[item.rarity].color);
    this.hud.refreshInventory();
    this.saveProgress();
  }

  /** Rerolls one stat on an item the hero carries or wears, for obols. Returns whether it went through. */
  rerollStat(uid: number, index: number) {
    const p = this.player;
    const item = [...Object.values(p.equipped), ...p.bag].find((i) => i?.uid === uid);
    if (!item || !canReroll(item) || !item.affixes[index]) return false;
    const cost = rerollCost(item);
    if (p.obols < cost) { this.hud.toast(`You need ${cost - p.obols} more obols.`); return false; }
    p.obols -= cost;
    const before = item.affixes[index].key;
    rerollAffix(item, index);
    sound.play('reroll');
    log('SHOP', `rerolled ${before} -> ${item.affixes[index].key} on ${item.name} for ${cost}`);
    const worn = Object.values(p.equipped).some((i) => i?.uid === uid);
    if (worn) this.afterGearChange();
    else { this.hud.refreshInventory(); this.saveProgress(); }
    return true;
  }

  buyBack(index: number) {
    const p = this.player;
    const item = this.buyback[index];
    if (!item) return;
    const price = salvageValue(item);
    if (p.obols < price) { this.hud.toast(`You need ${price - p.obols} more obols.`); return; }
    const free = p.bag.findIndex((b) => b === null);
    if (free < 0) { this.hud.toast('Your bag is full.'); return; }
    p.obols -= price;
    p.bag[free] = item;
    this.buyback.splice(index, 1);
    sound.play('buy');
    log('SHOP', `bought back ${item.name} for ${price}`);
    this.hud.toast(`Bought back ${item.name}`, RARITY[item.rarity].color);
    this.hud.refreshInventory();
    this.saveProgress();
  }

  // ---------------------------------------------------------------- skill tree

  learnNode(id: NodeId) {
    const p = this.player;
    // Clicking another basic attack picks it instead of ranking it.
    const skill = SKILL_BY_ID[id as SkillId];
    if (skill?.basic && skill.cls === this.cls && id !== p.basic) {
      const refunded = p.rank(p.basic) - 1 + (p.upgrade(p.basic) !== undefined ? 1 : 0);
      const old = SKILL_BY_ID[p.basic].name;
      p.selectBasic(skill.id);
      p.cooldowns[skill.id] = 0;
      log('TREE', `basic attack ${skill.id}`);
      this.hud.toast(`${skill.name} is now your basic attack.${refunded ? ` ${refunded} point${refunded > 1 ? 's' : ''} from ${old} returned.` : ''}`);
      this.afterTreeChange();
      return;
    }
    const why = p.blockReason(id);
    if (why) { this.hud.toast(why); return; }
    p.learn(id);
    sound.play('learn');
    log('TREE', `${id} rank ${p.rank(id)}`);
    this.afterTreeChange();
  }

  chooseUpgrade(id: SkillId, choice: 0 | 1) {
    const p = this.player;
    const why = p.upgradeBlockReason(id);
    if (why) { this.hud.toast(why); return; }
    p.chooseUpgrade(id, choice);
    log('TREE', `${id} upgrade ${choice}`);
    this.afterTreeChange();
  }

  /** Right-click in the tree: give back one rank of a skill or passive, for obols. */
  refundNode(id: NodeId) {
    const p = this.player;
    const why = p.refundBlockReason(id);
    if (why) { this.hud.toast(`${why}.`); return; }
    if (!this.payRefund()) return;
    p.unlearn(id);
    log('TREE', `${id} refunded to rank ${p.rank(id)}`);
    this.afterTreeChange();
  }

  /** Right-click on a chosen upgrade: give it back, for obols. */
  refundUpgrade(id: SkillId) {
    const p = this.player;
    if (p.upgrade(id) === undefined) return;
    if (!this.payRefund()) return;
    p.unchooseUpgrade(id);
    log('TREE', `${id} upgrade refunded`);
    this.afterTreeChange();
  }

  private payRefund() {
    const p = this.player;
    const cost = refundCost(p.level);
    if (p.obols < cost) { this.hud.toast(`Taking back a point costs ${cost} obols. You need ${cost - p.obols} more.`); return false; }
    p.obols -= cost;
    if (cost) this.hud.toast(`Point returned for ${cost} obols.`);
    return true;
  }

  /** Takes up an archetype: free the first time, then obols to switch. */
  ascend(id: ArchetypeId) {
    const p = this.player;
    const def = ARCHETYPE_BY_ID[id];
    if (!def || def.cls !== this.cls || p.ascension === id) return;
    if (!p.canAscend()) { this.hud.toast(`You can ascend from level ${ASCEND_LEVEL}.`); return; }
    const cost = p.ascension ? switchCost(p.level) : 0;
    if (p.obols < cost) { this.hud.toast(`Switching archetype costs ${cost} obols. You need ${cost - p.obols} more.`); return; }
    p.obols -= cost;
    p.ascend(id);
    log('TREE', `ascended as ${id}${cost ? ` for ${cost}` : ''}`);
    this.floatText(p.x, p.y - 80, def.name, '#f0d189', 28);
    const ring = this.add.circle(p.x, p.y, 10).setStrokeStyle(4, GOLD, 1).setDepth(DEPTH.fx);
    this.tweens.add({ targets: ring, radius: 160, alpha: 0, duration: 900, onComplete: () => ring.destroy() });
    this.hud.toast(`You ascend as ${def.name}. ${def.gift.name} is yours, and ${p.ascPointsFree} Ascension point${p.ascPointsFree === 1 ? '' : 's'} wait in its branch.`);
    this.afterTreeChange();
  }

  assignSlot(slot: BarSlot, id: SkillId | null) {
    this.player.assign(slot, id);
    this.afterTreeChange();
  }

  resetTree() {
    const p = this.player;
    const cost = resetCost(p.level);
    if (p.obols < cost) { this.hud.toast(`Resetting the tree costs ${cost} obols.`); return; }
    p.obols -= cost;
    p.resetTree();
    log('TREE', `reset for ${cost}`);
    this.hud.toast(cost ? `Tree reset for ${cost} obols. All points returned.` : 'Tree reset. All points returned.');
    this.afterTreeChange();
  }

  private afterTreeChange() {
    const p = this.player;
    const before = p.stats.maxHealth;
    p.invalidate();
    p.health = Math.min(p.stats.maxHealth, p.health * (p.stats.maxHealth / before));
    this.hud.refreshTree();
    this.hud.refreshInventory();
    this.saveProgress();
  }

  // ---------------------------------------------------------------- pause

  setPaused(paused: boolean) {
    if (this.paused === paused) return;
    this.paused = paused;
    sound.setPaused(paused);
    this.leftHeld = this.rightHeld = false;
    if (paused) { this.tweens.pauseAll(); this.time.paused = true; this.saveProgress(); }
    else { this.tweens.resumeAll(); this.time.paused = false; }
  }

  // ---------------------------------------------------------------- saving

  private noSave = false;

  /** Set once the player has entered the game, so merely opening the title screen never writes a save. */
  played = false;

  saveProgress() {
    const p = this.player;
    if (!p || this.noSave || !(this.played ||= this.started)) return;
    writeSave(this.cls, {
      level: p.level, xp: p.xp, obols: p.obols, draughts: p.draughts,
      equipped: p.equipped, bag: p.bag, shop: { stock: this.shopStock, level: this.shopLevel, buyback: this.buyback, freeRestocks: this.freeRestocks },
      tree: { ranks: p.ranks, upgrades: p.upgrades, loadout: p.loadout, basic: p.basic, ascension: p.ascension },
      settings: { autoSalvage: this.autoSalvage },
      bosses: { charon: this.bossFight.kills, cerberus: this.gate?.kills ?? this.cerberusKills },
      zone: this.zone, tier: this.tier, maxTier: this.maxTier,
    });
  }

  /** Cerberus kills, kept here too so they survive a visit to the shore, where there's no gate. */
  private cerberusKills = 0;

  /** Whether this hero has ever beaten Cerberus, which earns passage to the Banks of Phlegethon. */
  get cerberusBeaten() { return (this.gate?.kills ?? this.cerberusKills) > 0; }

  private loadProgress() {
    const data = loadSave(this.cls);
    const p = this.player;
    if (data) {
      p.level = data.level;
      // Experience needs changed with level scaling, so an old save can hold more than its level needs.
      p.xp = Math.min(data.xp, xpToNext(p.level) - 1);
      p.obols = data.obols;
      p.draughts = data.draughts;
      p.equipped = data.equipped;
      p.bag = [...data.bag, ...Array(Math.max(0, BAG_SIZE - data.bag.length)).fill(null)].slice(0, BAG_SIZE);
      this.shopStock = data.shop.stock;
      this.shopLevel = data.shop.level;
      this.buyback = data.shop.buyback ?? [];
      this.freeRestocks = data.shop.freeRestocks ?? 0;
      this.bossFight.kills = data.bosses?.charon ?? 0;
      this.cerberusKills = data.bosses?.cerberus ?? 0;
      if (this.gate) this.gate.kills = this.cerberusKills;
      this.tier = Math.max(0, data.tier ?? 0);
      this.maxTier = Math.max(0, data.maxTier ?? 0);
      if (data.settings?.autoSalvage) this.autoSalvage = { ...this.autoSalvage, ...data.settings.autoSalvage };
      // Saves from before the skill tree start with every point unspent.
      if (data.tree) p.restoreTree(data.tree);
      const all = [...Object.values(p.equipped), ...p.bag, ...this.shopStock, ...this.buyback].filter((i): i is Item => !!i);
      reserveUids(all);
      all.forEach(refreshUnique);
      p.invalidate();
      p.health = p.stats.maxHealth;
      log('LOAD', `level ${p.level}, ${p.obols} obols, saved ${data.savedAt}`);
    }
    if (!this.shopStock.length) this.restockShop();
  }

  newGame() {
    this.noSave = true;
    clearSave(this.cls);
    location.reload();
  }

  // ---------------------------------------------------------------- drawing

  private drawFx() {
    const g = this.fx;
    g.clear();
    const p = this.player;
    // Danger telegraphs are always verdigris.
    for (const e of this.enemies) {
      if (!e.alive) continue;
      if (e.state === 'windup' && e.def.kind === 'melee' && !e.def.special) {
        const prog = 1 - e.timer / e.def.windup;
        g.fillStyle(VERDIGRIS, 0.1 + prog * 0.2);
        g.slice(e.x, e.y, e.def.attackRange + e.def.radius + 10, e.facing - 0.7, e.facing + 0.7, false);
        g.fillPath();
      }
      if (e.hp < e.maxHp && !e.elite && !e.boss) {
        const w = e.def.radius * 2.2, x = e.x - w / 2, y = e.y - e.def.radius - 16;
        g.fillStyle(0x0f0b08, 0.85); g.fillRect(x - 1, y - 1, w + 2, 6);
        g.fillStyle(0xb2442a, 1); g.fillRect(x, y, w * Math.max(0, e.hp / e.maxHp), 4);
      }
      if (e.stun > 0) {
        g.lineStyle(2, 0xd6a24e, 0.9);
        const t = this.time.now / 200;
        for (let i = 0; i < 3; i++) {
          const a = t + (i * Math.PI * 2) / 3;
          g.strokeCircle(e.x + Math.cos(a) * 14, e.y - e.def.radius - 4 + Math.sin(a) * 5, 2.5);
        }
      }
    }
    drawOracle(this, g);
    drawFoes(this, g);
    drawElites(this, g);
    drawBoss(this, g);
    if (this.cls === 'psychopomp') drawPsychopomp(this, g);
    if (this.cls === 'huntress') drawHuntress(this, g);
    drawUniques(this, g);
    // Bronze Wall: a row of round shields, drawn in code until there is art for it.
    for (const w of this.walls) {
      const a = Math.min(1, w.life * 2);
      for (const sp of w.spots) {
        g.fillStyle(0x000000, 0.35 * a); g.fillCircle(sp.x + 4, sp.y + 6, WALL_R);
        g.fillStyle(0x7a5428, a); g.fillCircle(sp.x, sp.y, WALL_R);
        g.lineStyle(3, 0xd6a24e, a); g.strokeCircle(sp.x, sp.y, WALL_R - 1.5);
        g.fillStyle(0xb08840, a); g.fillCircle(sp.x, sp.y, 7);
        g.lineStyle(1.5, 0xf0d189, 0.6 * a); g.strokeCircle(sp.x, sp.y, WALL_R - 6);
      }
    }
    if (p.aspis > 0 && !p.dead) {
      g.lineStyle(3, 0xd6a24e, 0.55 + 0.2 * Math.sin(this.time.now / 90));
      g.beginPath();
      g.arc(p.x, p.y, 38, p.facing - 1.1, p.facing + 1.1);
      g.strokePath();
    }
    if (p.whirl > 0 && !p.dead) {
      const r = SKILL_BY_ID.whirl.range * this.area();
      g.fillStyle(0xf3ead8, 0.07);
      g.fillCircle(p.x, p.y, r);
      g.lineStyle(2, 0xf3ead8, 0.35);
      g.strokeCircle(p.x, p.y, r);
    }
    if (p.bloodlust > 0 && !p.dead) {
      g.lineStyle(2, 0xb2442a, 0.3 + 0.15 * Math.sin(this.time.now / 100));
      g.strokeCircle(p.x, p.y, 50);
    }
    if (p.warcry > 0 && !p.dead) {
      g.lineStyle(2, GOLD, 0.25 + 0.15 * Math.sin(this.time.now / 120));
      g.strokeCircle(p.x, p.y, 44);
    }
    if (this.attackTarget?.alive) {
      const e = this.attackTarget;
      g.lineStyle(1.5, 0xe0573a, 0.7);
      g.strokeEllipse(e.x, e.y + 4, e.def.radius * 2.6, e.def.radius * 1.6);
    }
  }

  /** Where living enemies are on the screen, in CSS pixels, so the HUD can fade when one is behind it. */
  enemyScreenPoints() {
    const cam = this.cameras.main;
    const v = cam.worldView;
    const out: { x: number; y: number; r: number }[] = [];
    for (const e of this.enemies) {
      if (!e.alive) continue;
      const x = (e.x - v.x) * cam.zoom, y = (e.y - v.y) * cam.zoom;
      if (x < -40 || y < -40 || x > cam.width + 40 || y > cam.height + 40) continue;
      out.push({ x, y, r: e.def.radius * cam.zoom });
    }
    return out;
  }

  floatText(x: number, y: number, text: string, color: string, size: number) {
    const t = this.add.text(x, y, text, {
      fontFamily: '"Cormorant Garamond", Georgia, serif', fontStyle: '700', fontSize: `${size}px`, color,
      stroke: '#120c08', strokeThickness: 4, resolution: 2,
    }).setOrigin(0.5).setDepth(DEPTH.text);
    this.tweens.add({ targets: t, y: y - 36, alpha: 0, duration: 900, ease: 'Quad.out', onComplete: () => t.destroy() });
  }
}

function rotateToward(from: number, to: number, maxStep: number) {
  const diff = Phaser.Math.Angle.Wrap(to - from);
  return from + Phaser.Math.Clamp(diff, -maxStep, maxStep);
}
