import Phaser from 'phaser';
import { cooldownMult } from './elites';
import { hitAlly, type Ally } from './psychopomp';
import type { Enemy, GameScene } from './GameScene';

// Enemies with moves of their own: the Harpy dives, the Bronze Bull charges and the Ker blinks and lays curses.
// GameScene runs the parts every enemy shares (damage over time, stuns, knockback, slows, elites) and hands the rest
// of their turn to updateFoe. Every attack is telegraphed in verdigris, and a dodge roll passes through all of them.

const VERDIGRIS = 0x7cc4ae;

/** Harpy: how far and how fast she dives, and how wide the lane is. */
const DIVE = { speed: 820, overshoot: 140, maxLen: 480, width: 34, orbit: 210 };
/** Bronze Bull: when he charges, how far and how fast, and how long running into something stuns him. */
const CHARGE = { min: 150, max: 430, speed: 560, len: 540, windup: 0.9, cooldown: 5, wallStun: 1.8, mult: 1.6 };
/** Ker: the curse ring under the hero, and her blink. */
const KER = { ring: 72, fuse: 1.0, mult: 1.4, blinkCd: 6, panic: 130, fade: 0.25, appear: 0.4 };

export interface FoeState {
  /** What the enemy is doing right now, finer than its state. */
  phase: 'move' | 'aim' | 'rush' | 'rest' | 'cast' | 'vanish';
  /** Locked direction of a dive or charge. */
  angle: number;
  /** Distance left in a dive or charge. */
  left: number;
  /** Length of the telegraphed lane. */
  len: number;
  /** Seconds until the second move (charge or blink) is ready. */
  cd: number;
  /** Seconds left in the current phase. */
  t: number;
  /** Whether this dive or charge has already struck. */
  struck: boolean;
  /** Which way a harpy circles. */
  spin: 1 | -1;
  /** Where a blinking Ker will appear. */
  to: { x: number; y: number } | null;
}

export interface FoeCtx {
  /** A Psychopomp's summon this enemy is going for instead of the hero. */
  foe: Ally | null;
  tx: number;
  ty: number;
  /** Radius of what it's going for. */
  tr: number;
  dist: number;
  /** Angle to what it's going for. */
  ang: number;
  /** Its walking speed this frame, with slows and elite speed. */
  speed: number;
  aggro: number;
  hidden: boolean;
  ts: number;
}

export function initFoe(e: Enemy) {
  e.foe = { phase: 'move', angle: 0, left: 0, len: 0, cd: 1.5 + Math.random() * 2, t: 0, struck: false, spin: Math.random() < 0.5 ? 1 : -1, to: null };
  e.timer = 0.8 + Math.random() * 1.2;
}

/** A stun, knockback or the hero vanishing cuts a dive, charge or blink short. */
export function interruptFoe(e: Enemy) {
  const f = e.foe;
  if (!f) return;
  if (f.phase === 'vanish' && f.to) { e.x = f.to.x; e.y = f.to.y; }
  if (f.phase === 'vanish') e.sprite.scene.tweens.killTweensOf(e.sprite);
  if (f.phase !== 'move') {
    f.phase = 'move'; f.to = null; e.sprite.setAlpha(1).setScale(e.baseScale);
  }
}

const rotateToward = (from: number, to: number, step: number) => from + Phaser.Math.Clamp(Phaser.Math.Angle.Wrap(to - from), -step, step);

function strike(s: GameScene, e: Enemy, c: FoeCtx, dmg: number) {
  if (c.foe) hitAlly(s, c.foe, dmg, e);
  else s.damagePlayer(dmg, e);
}

export function updateFoe(s: GameScene, e: Enemy, dt: number, c: FoeCtx) {
  const f = e.foe!;
  const def = e.def;
  f.cd -= dt * c.ts;
  if (c.hidden && !c.foe) { interruptFoe(e); e.state = 'idle'; return; }
  if (e.state === 'idle') {
    if (c.dist < c.aggro) e.state = 'chase';
    return;
  }
  if (f.phase === 'move' && c.dist > c.aggro * 1.8) { e.state = 'idle'; return; }
  if (def.special === 'dive') harpy(s, e, dt, c);
  else if (def.special === 'charge') bull(s, e, dt, c);
  else ker(s, e, dt, c);
}

function walk(s: GameScene, e: Enemy, ang: number, speed: number, dt: number) {
  s.moveCircle(e, e.def.radius, Math.cos(ang) * speed * dt, Math.sin(ang) * speed * dt);
}

// ---------------------------------------------------------------- Harpy

function harpy(s: GameScene, e: Enemy, dt: number, c: FoeCtx) {
  const f = e.foe!;
  switch (f.phase) {
    case 'move': {
      e.state = 'chase';
      // Circle the hero, drifting in or out to keep her distance.
      const radial = c.dist > DIVE.orbit + 60 ? 1 : c.dist < DIVE.orbit - 50 ? -0.8 : 0;
      const tang = c.ang + f.spin * Math.PI / 2;
      const vx = Math.cos(tang) * (1 - Math.abs(radial) * 0.5) + Math.cos(c.ang) * radial;
      const vy = Math.sin(tang) * (1 - Math.abs(radial) * 0.5) + Math.sin(c.ang) * radial;
      const n = Math.hypot(vx, vy) || 1;
      walk(s, e, Math.atan2(vy, vx), c.speed * Math.min(1, n), dt);
      e.facing = rotateToward(e.facing, Math.atan2(vy, vx), 7 * dt);
      if (Math.random() < dt * 0.15) f.spin = f.spin === 1 ? -1 : 1;
      if (e.timer <= 0 && c.dist < DIVE.orbit + 140) {
        f.phase = 'aim'; e.state = 'windup'; f.t = e.def.windup; f.angle = c.ang;
      }
      break;
    }
    case 'aim': {
      // She tracks the hero for most of the wind-up, then the lane locks so it can be dodged.
      f.t -= dt * c.ts;
      const prog = 1 - f.t / e.def.windup;
      if (prog < 0.65) { f.angle = c.ang; f.len = Math.min(DIVE.maxLen, c.dist + DIVE.overshoot); }
      e.facing = rotateToward(e.facing, f.angle, 10 * dt);
      e.sprite.setScale(e.baseScale * (1 + 0.18 * prog));
      if (f.t <= 0) { f.phase = 'rush'; e.state = 'chase'; f.left = f.len; f.struck = false; e.facing = f.angle; e.sprite.setScale(e.baseScale); }
      break;
    }
    case 'rush': {
      const step = Math.min(f.left, DIVE.speed * (c.speed / e.def.speed || 0) * dt);
      walk(s, e, f.angle, step / Math.max(dt, 1e-6), dt);
      f.left -= step;
      if (!f.struck && Phaser.Math.Distance.Between(e.x, e.y, c.tx, c.ty) < e.def.radius + c.tr + 6) {
        f.struck = true;
        strike(s, e, c, e.damage);
      }
      if (f.left <= 0.5 || step <= 0) { f.phase = 'rest'; e.state = 'recover'; f.t = 0.5; }
      break;
    }
    case 'rest':
      f.t -= dt * c.ts;
      if (f.t <= 0) { f.phase = 'move'; e.timer = e.def.attackCooldown * cooldownMult(e) * (0.8 + Math.random() * 0.4); }
      break;
  }
}

// ---------------------------------------------------------------- Bronze Bull

function bull(s: GameScene, e: Enemy, dt: number, c: FoeCtx) {
  const f = e.foe!;
  switch (f.phase) {
    case 'move':
      e.state = 'chase';
      e.facing = rotateToward(e.facing, c.ang, 4 * dt);
      if (f.cd <= 0 && c.dist > CHARGE.min && c.dist < CHARGE.max) {
        f.phase = 'aim'; e.state = 'windup'; f.t = CHARGE.windup; f.angle = c.ang; f.len = CHARGE.len; f.struck = false;
        s.floatText(e.x, e.y - 46, 'Snorts', '#d6a24e', 15);
        break;
      }
      // Up close he gores like any melee enemy.
      if (c.dist - c.tr > e.def.attackRange) walk(s, e, c.ang, c.speed, dt);
      else if (e.timer <= 0) { f.phase = 'cast'; e.state = 'windup'; f.t = e.def.windup; }
      break;
    case 'aim': {
      f.t -= dt * c.ts;
      const prog = 1 - f.t / CHARGE.windup;
      if (prog < 0.55) f.angle = c.ang;
      e.facing = rotateToward(e.facing, f.angle, 6 * dt);
      // Pawing the ground: a little shudder before the charge.
      e.sprite.setScale(e.baseScale * (1 + 0.06 * prog + 0.02 * Math.sin(s.time.now / 30)));
      if (f.t <= 0) {
        f.phase = 'rush'; e.state = 'chase'; f.left = f.len; e.facing = f.angle; e.sprite.setScale(e.baseScale);
        f.cd = CHARGE.cooldown * cooldownMult(e);
      }
      break;
    }
    case 'rush': {
      const want = Math.min(f.left, CHARGE.speed * (c.speed / e.def.speed || 0) * dt);
      const x0 = e.x, y0 = e.y;
      walk(s, e, f.angle, want / Math.max(dt, 1e-6), dt);
      const moved = Math.hypot(e.x - x0, e.y - y0);
      f.left -= want;
      if (!f.struck && Phaser.Math.Distance.Between(e.x, e.y, c.tx, c.ty) < e.def.radius + c.tr + 10) {
        f.struck = true;
        strike(s, e, c, e.damage * CHARGE.mult);
        s.cameras.main.shake(120, 0.006);
      }
      // Ran into a column, a wall or the edge of the shore: dazed.
      if (want > 2 && moved < want * 0.35) {
        f.phase = 'move'; e.state = 'chase';
        e.stun = Math.max(e.stun, CHARGE.wallStun);
        s.cameras.main.shake(140, 0.005);
        s.floatText(e.x, e.y - 46, 'Dazed', '#d6a24e', 17);
        break;
      }
      if (f.left <= 0.5) { f.phase = 'rest'; e.state = 'recover'; f.t = 0.8; }
      break;
    }
    case 'cast': {
      f.t -= dt * c.ts;
      e.facing = rotateToward(e.facing, c.ang, 2.5 * dt);
      const prog = 1 - f.t / e.def.windup;
      e.sprite.setScale(e.baseScale * (1 + 0.12 * prog));
      if (f.t <= 0) {
        e.sprite.setScale(e.baseScale);
        walk(s, e, e.facing, 14 / Math.max(dt, 1e-6), dt);
        const off = Math.abs(Phaser.Math.Angle.Wrap(c.ang - e.facing));
        if (c.dist - c.tr <= e.def.attackRange + 18 && off < 1.1) strike(s, e, c, e.damage);
        f.phase = 'rest'; e.state = 'recover'; f.t = e.def.attackCooldown * cooldownMult(e);
      }
      break;
    }
    case 'rest':
      f.t -= dt * c.ts;
      e.facing = rotateToward(e.facing, c.ang, 2 * dt);
      if (f.t <= 0) { f.phase = 'move'; e.timer = 0; }
      break;
  }
}

// ---------------------------------------------------------------- Ker

function ker(s: GameScene, e: Enemy, dt: number, c: FoeCtx) {
  const f = e.foe!;
  const p = s.player;
  const toHero = Math.atan2(p.y - e.y, p.x - e.x);
  const dHero = Phaser.Math.Distance.Between(e.x, e.y, p.x, p.y);
  switch (f.phase) {
    case 'move': {
      e.state = 'chase';
      e.facing = rotateToward(e.facing, toHero, 6 * dt);
      const [near, far] = e.def.keepDistance!;
      if (dHero < KER.panic && f.cd <= 0) { startBlink(s, e); break; }
      if (dHero < near) walk(s, e, toHero + Math.PI, c.speed * 0.8, dt);
      else if (dHero > far) walk(s, e, toHero, c.speed, dt);
      if (e.timer <= 0 && dHero < e.def.attackRange && !p.dead) { f.phase = 'cast'; e.state = 'windup'; f.t = e.def.windup; }
      break;
    }
    case 'cast': {
      f.t -= dt * c.ts;
      const prog = 1 - f.t / e.def.windup;
      e.facing = rotateToward(e.facing, toHero, 4 * dt);
      e.sprite.setScale(e.baseScale * (1 + 0.12 * prog));
      if (f.t <= 0) {
        e.sprite.setScale(e.baseScale);
        // A curse ring closes under the hero. It bursts a second later: step out of it.
        s.hazards.push({ kind: 'burst', x: p.x, y: p.y, r: KER.ring, life: KER.fuse, total: KER.fuse, dmg: e.damage * KER.mult, tick: 0 });
        f.phase = 'move';
        e.timer = e.def.attackCooldown * cooldownMult(e) * (0.85 + Math.random() * 0.3);
        // Sometimes she blinks to a new angle straight after casting.
        if (f.cd <= 0 && Math.random() < 0.5) startBlink(s, e);
      }
      break;
    }
    case 'vanish': {
      f.t -= dt * c.ts;
      if (f.t <= KER.appear && f.to) {
        // Faded out: move now, and fade in at the marked spot.
        s.tweens.killTweensOf(e.sprite);
        e.sprite.setAlpha(0);
        e.x = f.to.x; e.y = f.to.y;
        f.to = null;
        s.moveCircle(e, e.def.radius, 0, 0);
        e.facing = Math.atan2(p.y - e.y, p.x - e.x);
        s.tweens.add({ targets: e.sprite, alpha: 1, duration: KER.appear * 1000 });
      }
      if (f.t <= 0) { f.phase = 'move'; f.to = null; e.sprite.setAlpha(1); e.timer = Math.min(e.timer, 0.6); }
      break;
    }
    default:
      f.phase = 'move';
  }
}

function startBlink(s: GameScene, e: Enemy) {
  const f = e.foe!;
  const p = s.player;
  const [near, far] = e.def.keepDistance!;
  let best: { x: number; y: number } | null = null;
  for (let i = 0; i < 12 && !best; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = near + Math.random() * (far - near);
    const pt = { x: p.x + Math.cos(a) * r, y: p.y + Math.sin(a) * r };
    const probe = { x: pt.x, y: pt.y, def: e.def };
    s.moveCircle(probe, e.def.radius, 0, 0);
    // Keep spots the shore and Charon's ring didn't push her out of.
    if (Phaser.Math.Distance.Between(probe.x, probe.y, pt.x, pt.y) < 8) best = probe;
  }
  if (!best) return;
  f.to = { x: best.x, y: best.y };
  f.phase = 'vanish';
  f.t = KER.fade + KER.appear;
  f.cd = KER.blinkCd * cooldownMult(e);
  e.state = 'recover';
  s.tweens.killTweensOf(e.sprite);
  s.tweens.add({ targets: e.sprite, alpha: 0, duration: KER.fade * 1000 });
}

// ---------------------------------------------------------------- drawing

/** Telegraphs: the harpy's dive lane, the bull's charge lane and gore, the Ker's arrival mark. Always verdigris. */
export function drawFoes(s: GameScene, g: Phaser.GameObjects.Graphics) {
  for (const e of s.enemies) {
    const f = e.foe;
    if (!e.alive || !f) continue;
    if (f.phase === 'aim') {
      const total = e.def.special === 'charge' ? CHARGE.windup : e.def.windup;
      const prog = 1 - f.t / total;
      const w = e.def.special === 'charge' ? e.def.radius * 2 + 8 : DIVE.width;
      lane(g, e.x, e.y, f.angle, f.len, w, 0.1 + prog * 0.22, prog);
    } else if (f.phase === 'cast' && e.def.special === 'charge') {
      const prog = 1 - f.t / e.def.windup;
      g.fillStyle(VERDIGRIS, 0.1 + prog * 0.2);
      g.slice(e.x, e.y, e.def.attackRange + e.def.radius + 10, e.facing - 0.7, e.facing + 0.7, false);
      g.fillPath();
    } else if (f.phase === 'cast' && e.def.special === 'blink') {
      const prog = 1 - f.t / e.def.windup;
      g.lineStyle(2, VERDIGRIS, 0.4 + prog * 0.5);
      g.strokeCircle(e.x, e.y, e.def.radius + 6 + 10 * (1 - prog));
    } else if (f.phase === 'vanish') {
      const at = f.to ?? e;
      const k = 1 - f.t / (KER.fade + KER.appear);
      g.lineStyle(2, VERDIGRIS, 0.35 + 0.5 * k);
      const r = e.def.radius * (1.8 - 0.8 * k);
      g.strokeCircle(at.x, at.y, r);
      for (let i = 0; i < 3; i++) {
        const a = s.time.now / 160 + (i * Math.PI * 2) / 3;
        g.fillStyle(VERDIGRIS, 0.6 * k + 0.2);
        g.fillCircle(at.x + Math.cos(a) * r, at.y + Math.sin(a) * r, 2.5);
      }
    }
  }
}

/** A lane from (x, y) along angle a: dim the full length, brighter as the wind-up fills it. */
function lane(g: Phaser.GameObjects.Graphics, x: number, y: number, a: number, len: number, w: number, alpha: number, prog: number) {
  const cx = Math.cos(a), cy = Math.sin(a), nx = -cy * w / 2, ny = cx * w / 2;
  const quad = (l: number) => [
    new Phaser.Math.Vector2(x + nx, y + ny), new Phaser.Math.Vector2(x + cx * l + nx, y + cy * l + ny),
    new Phaser.Math.Vector2(x + cx * l - nx, y + cy * l - ny), new Phaser.Math.Vector2(x - nx, y - ny),
  ];
  g.fillStyle(VERDIGRIS, alpha * 0.6);
  g.fillPoints(quad(len), true);
  g.fillStyle(VERDIGRIS, alpha);
  g.fillPoints(quad(len * Math.min(1, prog)), true);
  g.lineStyle(1.5, VERDIGRIS, 0.5 + 0.4 * prog);
  g.strokePoints(quad(len), true);
}
