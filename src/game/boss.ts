import Phaser from 'phaser';
import { ART_RES } from '../data/art';
import { log } from '../logger';
import { sound } from './audio';
import { generateItem } from './items';
import { hitAlly, psychoSlow } from './psychopomp';
import { huntSlow } from './huntress';
import { BANK_Y, DEPTH, type Enemy, type GameScene } from './GameScene';
import { drawCerberus, gateAway } from './cerberus';
import { ROMAN_TIERS } from '../data/zones';

// Charon, the ferryman, and his landing on the riverbank.
// Walk to the landing and press T to call him. The fight happens in a ring of river mist around the landing that
// neither you nor the shore's enemies can cross until it ends. He has three phases, and every attack is telegraphed in
// verdigris before it lands. GameScene runs the shared parts (damage, projectiles, hazards); this file holds the rest.

const VERDIGRIS = 0x7cc4ae;
const PALE = 0xe6efe9;

/** Where you stand to call the ferry. A getter, because GameScene (which defines BANK_Y) imports this file. */
export const landingSpot = () => ({ x: 1300, y: BANK_Y + 62 });
export const LANDING_R = 70;
/** The arena: a ring of river mist centred a little south of the landing. */
export const ARENA = { x: 1300, y: 650, r: 410 };
/** Seconds before the ferry comes back after you beat Charon. */
const RETURN_TIME = 90;
const PHASE_AT = [0.66, 0.33];

const SWEEP_R = 175;
const SWEEP_ARC = 200;
const SLAM_R = 85;
const SURGE_SPEED = 620;
const SURGE_LIFE = 1.25;
const GLIDE_SPEED = 1300;

const QUOTES = {
  call: 'No coin, no crossing.',
  phase2: 'The river remembers every soul it carried.',
  phase3: 'Then you will pay with yourself.',
  win: 'The ferryman lowers his oar.',
};

/** Charon's attacks, then Cerberus's (src/game/cerberus.ts). */
export type ActKind = 'sweep' | 'slam' | 'surge' | 'glide' | 'toll' | 'bite' | 'pounce' | 'breath' | 'inferno';
export interface Act {
  kind: ActKind;
  t: number;
  total: number;
  angle: number;
  /** Glide: how far he travels, and how far he has gone once moving. */
  dist?: number;
  moved?: number;
  hit?: boolean;
  /** Toll: rings still to fire. */
  rings?: number;
  /** Pounce: where he takes off and lands, and leaps still to come. */
  sx?: number;
  sy?: number;
  tx?: number;
  ty?: number;
  leaps?: number;
  /** Breath and inferno: seconds until the next gout of fire, and the stream's own clock. */
  emit?: number;
  run?: number;
}

export interface BossState {
  phase: 1 | 2 | 3;
  act: Act | null;
  last: ActKind | null;
  cd: number;
  /** Seconds he can't be hurt: his entrance and each change of phase. */
  immune: number;
  /** Seconds before he can be stunned again. */
  stunGuard: number;
  fireT: number;
  strafe: number;
  adds: Enemy[];
  lantern: Phaser.GameObjects.Image;
  /** The ring of mist the fight is held in. */
  arena: { x: number; y: number; r: number };
  /** For the boss bar. */
  title: string;
  phases: [string, string, string];
}

/** The fight and the landing. One per scene. */
export interface BossFight {
  /** The boss being fought, if any: Charon on the shore, Cerberus in the Asphodel Meadows. */
  charon: Enemy | null;
  /** Seconds until the ferry returns. */
  away: number;
  boat: Phaser.GameObjects.Image;
  boatGlow: Phaser.GameObjects.Image;
  label: Phaser.GameObjects.Text;
  prompt: Phaser.GameObjects.Text;
  kills: number;
  /** For the HUD: health that was just lost, shown as a pale chip that drains away. */
  lag: number;
}

const dist = (a: { x: number; y: number }, b: { x: number; y: number }) => Phaser.Math.Distance.Between(a.x, a.y, b.x, b.y);

// ------------------------------------------------------------------ the landing

export function createLanding(s: GameScene, kills: number): BossFight {
  const LANDING = landingSpot();
  const g = s.add.graphics().setDepth(DEPTH.floor + 3);
  // A stone jetty running out into the river.
  const jx = LANDING.x - 46, jw = 92, top = BANK_Y - 120, bottom = BANK_Y + 30;
  g.fillStyle(0x000000, 0.3); g.fillRect(jx + 6, top + 8, jw, bottom - top);
  g.fillStyle(0x8f8472, 1); g.fillRect(jx, top, jw, bottom - top);
  g.fillStyle(0xb9ad97, 1); g.fillRect(jx + 4, top + 4, jw - 8, bottom - top - 8);
  g.lineStyle(1.4, 0x6e6252, 0.8);
  for (let y = top + 22; y < bottom; y += 22) g.lineBetween(jx + 4, y, jx + jw - 4, y);
  for (let y = top + 4, row = 0; y < bottom - 8; y += 22, row++) {
    const off = row % 2 ? 0 : 23;
    for (let x = jx + 4 + off; x < jx + jw - 4; x += 46) g.lineBetween(x, y, x, Math.min(y + 22, bottom - 4));
  }
  // Mooring posts.
  for (const [px, py] of [[jx - 2, top + 10], [jx + jw + 2, top + 10]]) {
    g.fillStyle(0x3d2614, 1); g.fillCircle(px, py, 7);
    g.lineStyle(2, 0xd6a24e, 0.8); g.strokeCircle(px, py, 7);
  }
  // The calling stone where you stand.
  g.lineStyle(2, 0xd6a24e, 0.55); g.strokeCircle(LANDING.x, LANDING.y, LANDING_R * 0.62);
  g.fillStyle(0xd6a24e, 0.08); g.fillCircle(LANDING.x, LANDING.y, LANDING_R * 0.62);

  const boat = s.add.image(LANDING.x - 150, BANK_Y - 95, 'ferry').setScale(1 / ART_RES).setDepth(DEPTH.props);
  const boatGlow = s.add.image(boat.x + 96, boat.y, 'glow').setTint(VERDIGRIS).setBlendMode(Phaser.BlendModes.ADD)
    .setDisplaySize(90, 90).setAlpha(0.7).setDepth(DEPTH.props + 1);
  s.tweens.add({ targets: [boat, boatGlow], y: '+=5', duration: 2200, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
  const style = {
    fontFamily: '"Cormorant Garamond", Georgia, serif', fontStyle: '700', color: '#f0dcae', stroke: '#120c08', strokeThickness: 4, resolution: 2,
  };
  const label = s.add.text(LANDING.x, BANK_Y - 132, "Charon's Landing", { ...style, fontSize: '20px' }).setOrigin(0.5, 1).setDepth(DEPTH.text - 3);
  const prompt = s.add.text(LANDING.x, LANDING.y + 46, '', { ...style, fontSize: '17px', color: '#a9e3cf' })
    .setOrigin(0.5, 0).setDepth(DEPTH.text - 3).setVisible(false);
  return { charon: null, away: 0, boat, boatGlow, label, prompt, kills, lag: 1 };
}

/** The prompt at the landing, and the ferry coming back after a victory. */
export function updateLanding(s: GameScene, dt: number) {
  const LANDING = landingSpot();
  const f = s.bossFight;
  const p = s.player;
  if (f.away > 0) {
    f.away = Math.max(0, f.away - dt);
    if (f.away === 0) {
      s.tweens.add({ targets: f.boat, alpha: 1, duration: 1200 });
      s.tweens.add({ targets: f.boatGlow, alpha: 0.7, duration: 1200 });
      if (dist(p, LANDING) < 900) s.hud.toast('The ferry has returned to its landing.', '#a9e3cf');
    }
  }
  const near = !f.charon && !p.dead && dist(p, LANDING) < LANDING_R + 40;
  f.prompt.setVisible(near);
  if (near) f.prompt.setText('Press T to speak with the ferryman');
}

/** T at the landing: Charon steps off his ferry and the fight begins. */
export function callFerryman(s: GameScene): boolean {
  const LANDING = landingSpot();
  const f = s.bossFight;
  const p = s.player;
  if (!s.started || s.paused || p.dead || f.charon) return false;
  if (dist(p, LANDING) > LANDING_R + 40) return false;
  if (f.away > 0) { s.hud.toast(`The ferry is out on the river. It returns in ${Math.ceil(f.away)}s.`); return false; }
  // Clear the shore inside the ring: the dead scatter when the ferryman lands.
  for (const e of s.enemies) if (e.alive && dist(e, ARENA) < ARENA.r + e.def.radius + 40) s.dismissEnemy(e);
  const e = s.spawnEnemy('charon', LANDING.x, LANDING.y - 50, -1);
  e.facing = Math.PI / 2;
  e.state = 'chase';
  const lantern = s.add.image(e.x, e.y, 'glow').setTint(VERDIGRIS).setBlendMode(Phaser.BlendModes.ADD)
    .setDepth(DEPTH.enemies + 1).setDisplaySize(70, 70);
  e.boss = {
    phase: 1, act: null, last: null, cd: 2.2, immune: 2, stunGuard: 0, fireT: 0, strafe: 1, adds: [], lantern,
    arena: ARENA, title: 'Charon, Ferryman of the Dead', phases: ['The Toll', 'The Crossing', 'No Coin, No Crossing'],
  };
  f.charon = e;
  f.lag = 1;
  s.tweens.add({ targets: f.boatGlow, alpha: 1, duration: 300, yoyo: true });
  s.cameras.main.shake(260, 0.006);
  s.floatText(e.x, e.y - 70, `“${QUOTES.call}”`, '#e6efe9', 22);
  s.hud.toast('Charon, Ferryman of the Dead', '#f0dcae');
  sound.play('charonCall');
  sound.setBoss(1);
  log('BOSS', `Charon called at level ${p.level}`);
  return true;
}

// ------------------------------------------------------------------ the fight

/** Whether something at (x, y) with radius r may move there while the fight is on. Keeps the hero in and the shore out. */
export function confine(s: GameScene, obj: { x: number; y: number }, r: number) {
  if (!s.bossFight?.charon) return;
  const isHero = obj === s.player.container;
  const e = obj as Partial<Enemy>;
  const isEnemy = !!e.def;
  if (!isHero && !isEnemy) return;
  if (isEnemy && (e.boss || e.bossAdd)) return;
  const A = s.bossFight.charon.boss!.arena;
  const dx = obj.x - A.x, dy = obj.y - A.y;
  const d = Math.hypot(dx, dy) || 0.001;
  if (isHero && d > A.r - r) { obj.x = A.x + (dx / d) * (A.r - r); obj.y = A.y + (dy / d) * (A.r - r); }
  if (!isHero && d < A.r + r) { obj.x = A.x + (dx / d) * (A.r + r); obj.y = A.y + (dy / d) * (A.r + r); }
}

/** No pack may spawn on the arena while the fight is on. */
export function spawnBlocked(s: GameScene, x: number, y: number) {
  const A = s.bossFight?.charon?.boss?.arena;
  return !!A && dist({ x, y }, A) < A.r + 220;
}

/** Charon can't be knocked about, and a stun lasts at most 0.6s, then he shrugs them off for 4s. Returns damage after immunity. */
export function bossTakeHit(s: GameScene, e: Enemy, dmg: number): number {
  const b = e.boss!;
  if (b.immune > 0) {
    if (Math.random() < 0.3) s.floatText(e.x, e.y - 50, 'Immune', '#b9b2a4', 16);
    return 0;
  }
  return dmg;
}

const recover = (b: BossState) => [0, 1.3, 1.0, 0.75][b.phase];
const windupMult = (b: BossState) => (b.phase === 3 ? 0.8 : 1);
const lanternPoint = (e: Enemy) => {
  const lx = -20 * e.def.scale, ly = -12 * e.def.scale;
  const r = e.facing + Math.PI / 2;
  return { x: e.x + lx * Math.cos(r) - ly * Math.sin(r), y: e.y + lx * Math.sin(r) + ly * Math.cos(r) };
};

export function updateCharon(s: GameScene, e: Enemy, dt: number) {
  const b = e.boss!;
  const p = s.player;
  e.knock = null;
  e.state = 'chase';
  b.immune = Math.max(0, b.immune - dt);
  b.stunGuard = Math.max(0, b.stunGuard - dt);
  const lp = lanternPoint(e);
  b.lantern.setPosition(lp.x, lp.y).setAlpha(0.65 + 0.2 * Math.sin(s.time.now / 180));
  b.adds = b.adds.filter((a) => a.alive);

  // Stuns interrupt whatever he's winding up, but only briefly, and not again for a while.
  if (e.stun > 0) {
    if (b.stunGuard > 0) e.stun = 0;
    else {
      e.stun = Math.min(e.stun, 0.6) - dt;
      if (b.act && b.act.kind !== 'glide') b.act = null;
      if (e.stun <= 0) { e.stun = 0; b.stunGuard = 4; s.floatText(e.x, e.y - 60, 'Unshaken', '#b9b2a4', 16); }
      return;
    }
  }

  const frac = e.hp / e.maxHp;
  if (b.phase === 1 && frac <= PHASE_AT[0]) return enterPhase(s, e, 2);
  if (b.phase === 2 && frac <= PHASE_AT[1]) return enterPhase(s, e, 3);
  if (p.dead) return;

  const t = dt * s.enemyTimeScale(e);
  // The Huntress's Cloak of Night: he loses track of her. What he's already swinging still lands where he aimed,
  // but he starts nothing new and wanders until she shows herself.
  const hidden = p.veil > 0;
  const toHero = hidden ? e.facing : Math.atan2(p.y - e.y, p.x - e.x);
  const d = dist(e, p);

  // From the last phase on, his lantern drips Stygian fire where he walks.
  if (b.phase === 3) {
    b.fireT -= t;
    if (b.fireT <= 0) {
      b.fireT = 1.1;
      s.hazards.push({ kind: 'fire', x: e.x, y: e.y, r: 40, life: 4, total: 4, dmg: e.damage * 0.3, tick: 0 });
    }
  }

  const a = b.act;
  if (!a) {
    e.facing = rotateToward(e.facing, toHero, 5 * t);
    const slow = (s.cls === 'psychopomp' ? psychoSlow(s, e) : 1) * (s.cls === 'huntress' ? huntSlow(s, e) : 1);
    const speed = e.def.speed * (b.phase === 3 ? 1.2 : 1) * slow * (hidden ? 0.35 : 1);
    if (hidden) {
      const side = e.facing + (Math.PI / 2) * b.strafe;
      s.moveCircle(e, e.def.radius, Math.cos(side) * speed * t, Math.sin(side) * speed * t);
      return;
    }
    if (d > 140) s.moveCircle(e, e.def.radius, Math.cos(toHero) * speed * t, Math.sin(toHero) * speed * t);
    else {
      const side = toHero + (Math.PI / 2) * b.strafe;
      s.moveCircle(e, e.def.radius, Math.cos(side) * speed * 0.5 * t, Math.sin(side) * speed * 0.5 * t);
    }
    if (b.immune <= 0) b.cd -= t;
    if (b.cd <= 0) startAct(s, e, d, toHero);
    return;
  }

  a.t -= t;
  const prog = 1 - Math.max(0, a.t) / a.total;
  switch (a.kind) {
    case 'sweep':
      // Tracks you for the first part of the wind-up, then commits.
      if (prog < 0.45) a.angle = rotateToward(a.angle, toHero, 4 * t);
      e.facing = a.angle;
      e.sprite.setScale(e.baseScale * (1 + 0.08 * prog));
      if (a.t <= 0) {
        e.sprite.setScale(e.baseScale);
        s.arcFlash(e.x, e.y, a.angle, SWEEP_R, SWEEP_ARC, PALE);
        sound.play('charonSweep', e);
        s.cameras.main.shake(120, 0.004);
        const half = Phaser.Math.DegToRad(SWEEP_ARC / 2);
        if (d < SWEEP_R + p.radius && Math.abs(Phaser.Math.Angle.Wrap(toHero - a.angle)) < half + 0.15) s.damagePlayer(e.damage, e);
        for (const al of s.allies) {
          if (!al.alive || dist(al, e) > SWEEP_R + al.radius) continue;
          if (Math.abs(Phaser.Math.Angle.Wrap(Math.atan2(al.y - e.y, al.x - e.x) - a.angle)) < half) hitAlly(s, al, e.damage, e);
        }
        finish(b);
      }
      break;
    case 'slam':
      e.facing = rotateToward(e.facing, toHero, 4 * t);
      if (a.t <= 0) finish(b);
      break;
    case 'surge':
      e.facing = a.angle;
      if (a.t <= 0) {
        const lanes = b.phase === 3 ? [-0.5, -0.25, 0, 0.25, 0.5] : [-0.38, 0, 0.38];
        for (const off of lanes) {
          s.fireProjectile('wave', e.x, e.y, a.angle + off, SURGE_SPEED, SURGE_LIFE, 26, 'enemy', e.damage * 0.9, false, 1.15);
        }
        s.cameras.main.shake(100, 0.003);
        sound.play('charonSurge', e);
        finish(b);
      }
      break;
    case 'glide': {
      if (a.t > 0) {
        // Aim during the first half of the wind-up, then the line is fixed.
        if (prog < 0.5) { a.angle = rotateToward(a.angle, toHero, 5 * t); a.dist = Math.min(560, d + 120); }
        e.facing = a.angle;
        break;
      }
      if (a.moved === undefined) sound.play('charonGlide', e);
      const step = GLIDE_SPEED * t;
      const bx = e.x, by = e.y;
      s.moveCircle(e, e.def.radius, Math.cos(a.angle) * step, Math.sin(a.angle) * step);
      const moved = Math.hypot(e.x - bx, e.y - by);
      a.moved = (a.moved ?? 0) + step;
      if (!a.hit && dist(e, p) < e.def.radius + p.radius + 10) {
        a.hit = true;
        s.damagePlayer(e.damage * 1.15, e);
      }
      // Stop at the end of the line, or if a column or the river stops him.
      if (a.moved >= (a.dist ?? 400) || moved < step * 0.3) {
        s.cameras.main.shake(90, 0.003);
        finish(b);
      }
      break;
    }
    case 'toll':
      e.sprite.setScale(e.baseScale * (1 + 0.06 * Math.sin(prog * Math.PI)));
      if (a.t <= 0) {
        const n = 12;
        const off = (a.rings ?? 1) % 2 ? 0 : Math.PI / n;
        for (let i = 0; i < n; i++) {
          s.fireProjectile('soulfire', lp.x, lp.y, off + (i / n) * Math.PI * 2, 280, 2.6, 12, 'enemy', e.damage * 0.6, false, 0.9);
        }
        sound.play('charonToll', e);
        a.rings = (a.rings ?? 1) - 1;
        if (a.rings > 0) { a.t = 0.45; a.total = 0.45; }
        else { e.sprite.setScale(e.baseScale); finish(b); }
      }
      break;
  }
}

function finish(b: BossState) {
  b.last = b.act?.kind ?? null;
  b.act = null;
  b.cd = recover(b);
  if (Math.random() < 0.35) b.strafe *= -1;
}

function startAct(s: GameScene, e: Enemy, d: number, toHero: number) {
  const b = e.boss!;
  const p = s.player;
  const w: [ActKind, number][] = [];
  if (d < 240) w.push(['sweep', 4]);
  w.push(['slam', d > 200 ? 3 : 1.5]);
  if (b.phase >= 2) { w.push(['surge', 2.5]); w.push(['glide', d > 260 ? 3 : 1]); }
  if (b.phase >= 3) w.push(['toll', 2]);
  const weights = w.map(([k, n]) => (k === b.last ? n * 0.3 : n));
  let roll = Math.random() * weights.reduce((x, y) => x + y, 0);
  let kind: ActKind = w[0][0];
  for (let i = 0; i < w.length; i++) { roll -= weights[i]; if (roll <= 0) { kind = w[i][0]; break; } }
  const m = windupMult(b);
  const total = { sweep: 0.85, slam: 0.55, surge: 1.1, glide: 0.9, toll: 0.9 }[kind as 'sweep'] * m;
  sound.play('charonWindup', e);
  b.act = { kind, t: total, total, angle: toHero, rings: b.phase === 3 ? 2 : 1, dist: Math.min(560, d + 120) };
  if (kind === 'slam') {
    // The pole comes down where you stand, and from phase 2 also where you're heading.
    const spots = [{ x: p.x, y: p.y }];
    if (b.phase >= 2) {
      const a = Math.random() * Math.PI * 2;
      spots.push({ x: p.x + Math.cos(a) * 140, y: p.y + Math.sin(a) * 140 }, { x: p.x + Math.cos(a + 2.2) * 150, y: p.y + Math.sin(a + 2.2) * 150 });
    }
    for (const sp of spots) {
      s.hazards.push({ kind: 'burst', x: sp.x, y: Math.max(BANK_Y + 20, sp.y), r: SLAM_R, life: 1.15 * m, total: 1.15 * m, dmg: e.damage * 1.25, tick: 0 });
    }
  }
}

function enterPhase(s: GameScene, e: Enemy, phase: 2 | 3) {
  const b = e.boss!;
  b.phase = phase;
  b.act = null;
  b.immune = 1.6;
  b.cd = 1.8;
  e.stun = 0;
  e.sprite.setScale(e.baseScale);
  s.floatText(e.x, e.y - 74, `“${phase === 2 ? QUOTES.phase2 : QUOTES.phase3}”`, '#e6efe9', 22);
  s.cameras.main.shake(300, 0.007);
  const ring = s.add.circle(e.x, e.y, 30).setStrokeStyle(5, VERDIGRIS, 0.9).setDepth(DEPTH.fx);
  s.tweens.add({ targets: ring, radius: 260, alpha: 0, duration: 700, onComplete: () => ring.destroy() });
  // He calls up the souls he ferried. They give experience but no loot.
  const kinds = phase === 2 ? ['shade', 'shade', 'shade', 'shade'] as const : ['boneHoplite', 'boneHoplite', 'shade', 'shade', 'shade'] as const;
  kinds.forEach((k, i) => {
    const a = (i / kinds.length) * Math.PI * 2;
    const r = ARENA.r * 0.7;
    const add = s.spawnEnemy(k, ARENA.x + Math.cos(a) * r, Math.max(BANK_Y + 60, ARENA.y + Math.sin(a) * r), -1);
    add.state = 'chase';
    add.summoned = true;
    add.bossAdd = true;
    b.adds.push(add);
  });
  log('BOSS', `Charon phase ${phase}`);
  sound.play('charonPhase');
  sound.setBoss(phase);
}

/** Charon is beaten: a big purse, an item that is always heroic or unique, two more good items and draughts. */
export function onCharonDeath(s: GameScene, e: Enemy) {
  const f = s.bossFight;
  const b = e.boss!;
  b.lantern.destroy();
  for (const a of b.adds) if (a.alive) s.dismissEnemy(a);
  f.charon = null;
  f.away = RETURN_TIME;
  f.kills++;
  s.tweens.add({ targets: [f.boat, f.boatGlow], alpha: 0.18, duration: 1500 });
  const lvl = s.player.level;
  const ilvl = s.itemLevel();
  const luck = s.lootLuck();
  const cls = s.cls;
  // The first win always gives a unique; after that it's an even chance, otherwise heroic.
  const first = f.kills === 1;
  const prize = generateItem(ilvl, 0, cls, first || Math.random() < 0.5 ? 'unique' : 'heroic');
  s.dropLoot('item', e.x, e.y - 10, 1, prize);
  s.dropLoot('item', e.x - 40, e.y + 18, 1, generateItem(ilvl, 1.6 + luck, cls));
  s.dropLoot('item', e.x + 40, e.y + 18, 1, generateItem(ilvl, 1.6 + luck, cls));
  s.dropLoot('obol', e.x, e.y + 34, Math.ceil(60 * (1 + lvl * 0.3)));
  s.dropLoot('draught', e.x - 22, e.y + 42, 1);
  s.dropLoot('draught', e.x + 22, e.y + 42, 1);
  s.cameras.main.shake(400, 0.008);
  sound.play('charonDefeat');
  sound.setBoss(0);
  s.floatText(e.x, e.y - 80, QUOTES.win, '#f0dcae', 26);
  s.hud.toast(f.kills === 1
    ? 'Charon is defeated. He will ferry you across the Styx now: speak with him at the landing.'
    : `Charon is defeated. He'll take up his oar again in ${RETURN_TIME}s.`, '#f0d189');
  log('BOSS', `Charon defeated (${f.kills} total), prize ${prize.rarity} ${prize.name}`);
  s.saveProgress();
}

/** You fell: the boss goes back to his ferry or his gate with his summons, and the fight resets. */
export function endFightOnDeath(s: GameScene) {
  const f = s.bossFight;
  const e = f.charon;
  if (!e) return;
  e.boss!.lantern.destroy();
  for (const a of e.boss!.adds) if (a.alive) s.dismissEnemy(a);
  s.dismissEnemy(e);
  f.charon = null;
  sound.setBoss(0);
  if (e.def.id === 'cerberus') { gateAway(s, 5); log('BOSS', 'Cerberus went back to his gate'); return; }
  f.away = 5;
  log('BOSS', 'Charon returned to the river');
}

// ------------------------------------------------------------------ drawing and the HUD

export function drawBoss(s: GameScene, g: Phaser.GameObjects.Graphics) {
  const e = s.bossFight?.charon;
  if (!e?.alive) return;
  const b = e.boss!;
  // The ring of river mist.
  const A = b.arena;
  const pulse = 0.35 + 0.1 * Math.sin(s.time.now / 400);
  g.lineStyle(3, VERDIGRIS, pulse);
  g.strokeCircle(A.x, A.y, A.r);
  g.lineStyle(10, VERDIGRIS, pulse * 0.25);
  g.strokeCircle(A.x, A.y, A.r + 6);
  if (b.immune > 0) {
    g.lineStyle(2, PALE, 0.5);
    g.strokeCircle(e.x, e.y, e.def.radius * 1.5);
  }
  if (e.def.id === 'cerberus') { drawCerberus(s, g, e); return; }
  const a = b.act;
  if (!a) return;
  const prog = 1 - Math.max(0, a.t) / a.total;
  g.fillStyle(VERDIGRIS, 0.1 + prog * 0.25);
  switch (a.kind) {
    case 'sweep': {
      const half = Phaser.Math.DegToRad(SWEEP_ARC / 2);
      g.slice(e.x, e.y, SWEEP_R, a.angle - half, a.angle + half, false);
      g.fillPath();
      g.lineStyle(2, VERDIGRIS, 0.7);
      g.beginPath(); g.arc(e.x, e.y, SWEEP_R, a.angle - half, a.angle + half); g.strokePath();
      break;
    }
    case 'surge': {
      const lanes = b.phase === 3 ? [-0.5, -0.25, 0, 0.25, 0.5] : [-0.38, 0, 0.38];
      for (const off of lanes) lane(g, e.x, e.y, a.angle + off, SURGE_SPEED * SURGE_LIFE, 48, prog);
      break;
    }
    case 'glide':
      if (a.t > 0) lane(g, e.x, e.y, a.angle, a.dist ?? 400, (e.def.radius + 10) * 2, prog);
      break;
    case 'toll':
      g.lineStyle(3, VERDIGRIS, 0.4 + prog * 0.5);
      g.strokeCircle(e.x, e.y, 30 + 60 * prog);
      break;
  }
}

export function lane(g: Phaser.GameObjects.Graphics, x: number, y: number, ang: number, len: number, w: number, prog: number) {
  const c = Math.cos(ang), s = Math.sin(ang), px = -s * (w / 2), py = c * (w / 2);
  const outer = [{ x: x + px, y: y + py }, { x: x + c * len + px, y: y + s * len + py }, { x: x + c * len - px, y: y + s * len - py }, { x: x - px, y: y - py }];
  g.fillStyle(VERDIGRIS, 0.14 + prog * 0.2);
  g.fillPoints(outer, true);
  g.lineStyle(1.5, VERDIGRIS, 0.55);
  g.strokePoints(outer, true);
  // A brighter core that fills toward the end of the lane as the attack comes.
  g.fillStyle(VERDIGRIS, 0.25);
  g.fillPoints([{ x: x + px * 0.3, y: y + py * 0.3 }, { x: x + c * len * prog + px * 0.3, y: y + s * len * prog + py * 0.3 },
    { x: x + c * len * prog - px * 0.3, y: y + s * len * prog - py * 0.3 }, { x: x - px * 0.3, y: y - py * 0.3 }], true);
}

/** What the boss bar at the top of the screen shows, or null when there's no fight. */
export function bossHud(s: GameScene) {
  const f = s.bossFight;
  const e = f?.charon;
  if (!e?.alive) return null;
  const frac = Math.max(0, e.hp / e.maxHp);
  f.lag = Math.max(frac, f.lag - 0.004);
  const b = e.boss!;
  const tier = s.tier > 0 ? ` · Toll ${ROMAN_TIERS[s.tier]}` : '';
  return { name: b.title, phase: `Phase ${b.phase} of 3 · ${b.phases[b.phase - 1]}${tier}`, frac, lag: f.lag, immune: b.immune > 0 };
}

export function rotateToward(from: number, to: number, maxStep: number) {
  const diff = Phaser.Math.Angle.Wrap(to - from);
  return from + Phaser.Math.Clamp(diff, -maxStep, maxStep);
}
