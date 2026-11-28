import Phaser from 'phaser';
import { ART_RES } from '../data/art';
import { SKILL_BY_ID, type SkillId } from '../data/skills';
import { DEPTH, type Enemy, type GameScene } from './GameScene';

// The Huntress's skills: Bow (archery and criticals), Snares (marks, traps and hounds) and Night (agility and ambush).
// GameScene handles the shared parts (projectiles, damage, enemies); this file holds what only the Huntress does.

const SILVER = 0xd8e2ec;
const MOON = 0x8b9bc2;
const BRONZE = 0xc89344;
const RIVER = 0x7cc4ae;
const NIGHT = 0x2a2438;

const ARROW_SPEED = 950;
const QUARRY_TIME = 10;

/** A bronze snare waiting on the ground. It arms a moment after it is set. */
export interface Trap { x: number; y: number; arm: number; dmg: number }

/** A hound of Hecate. Enemies can't target it. */
export interface Hound {
  x: number;
  y: number;
  life: number;
  dmg: number;
  atk: number;
  speed: number;
  facing: number;
  sprite: Phaser.GameObjects.Image;
  alive: boolean;
}

/** Ground the Huntress controls: falling arrows from Volley, or Thornbriar. */
export interface HZone { kind: 'volley' | 'thorns'; x: number; y: number; r: number; life: number; total: number; tick: number; dmg: number }

/** Skills that end Cloak of Night (unless Deep Night). */
const ATTACKS: SkillId[] = ['looseArrow', 'volley', 'heartseeker', 'thornbriar', 'hounds', 'arrowWheel', 'nightHunt', 'barbedShot', 'moonKnives', 'aimedShot'];
/** Skills that take the Cloak of Night bonus for the next attack out of the dark. */
const AMBUSH: SkillId[] = ['looseArrow', 'heartseeker', 'vault', 'arrowWheel', 'nightHunt', 'barbedShot', 'moonKnives', 'aimedShot'];

const alive = (s: GameScene) => s.enemies.filter((e) => e.alive);
const dist = (a: { x: number; y: number }, b: { x: number; y: number }) => Phaser.Math.Distance.Between(a.x, a.y, b.x, b.y);

function nearestTo(s: GameScene, x: number, y: number, maxFromHero: number) {
  const p = s.player;
  let best: Enemy | null = null, bestD = Infinity;
  for (const e of alive(s)) {
    if (dist(e, p) > maxFromHero) continue;
    const d = Phaser.Math.Distance.Between(e.x, e.y, x, y);
    if (d < bestD) { bestD = d; best = e; }
  }
  return best;
}

/** Keep a point within reach of the hero. */
function clampReach(s: GameScene, x: number, y: number, reach: number) {
  const p = s.player;
  const d = Math.hypot(x - p.x, y - p.y);
  if (d <= reach) return { x, y };
  return { x: p.x + ((x - p.x) / d) * reach, y: p.y + ((y - p.y) / d) * reach };
}

function arrow(s: GameScene, x: number, y: number, angle: number, dmg: number, range: number,
  o: { pierce?: boolean; scale?: number; radius?: number; speed?: number; tint?: number; valor?: number; critBonus?: number; forceCrit?: boolean; onHit?: (e: Enemy) => void } = {}) {
  const speed = o.speed ?? ARROW_SPEED;
  const spr = s.fireProjectile('arrow', x, y, angle, speed, range / speed, o.radius ?? 10, 'player', dmg, o.pierce ?? false, o.scale ?? 1, {
    valorOnHit: o.valor, onHit: o.onHit, critBonus: o.critBonus, forceCrit: o.forceCrit,
  });
  if (o.tint !== undefined) spr.setTint(o.tint);
  return spr;
}

// ------------------------------------------------------------------ the quarry

/** Mark an enemy as the Huntress's quarry. Apex Predator allows only one. */
export function markQuarry(s: GameScene, e: Enemy) {
  if (!e.alive) return;
  if (s.sr('apexPredator')) for (const o of s.enemies) if (o !== e) o.quarry = 0;
  const fresh = e.quarry <= 0;
  e.quarry = QUARRY_TIME;
  if (s.up('markQuarry', 1)) e.bleed = { dmg: (s.player.stats.weaponDamage * 0.5) / 6, ticks: 6, timer: 0.5 };
  if (fresh) ring(s, e.x, e.y, e.def.radius + 26, SILVER);
}

function quarryBonus(s: GameScene) {
  const r = Math.max(1, s.sr('markQuarry'));
  return (0.2 + 0.05 * (r - 1) + 0.05 * s.sr('predator')) * (s.sr('apexPredator') ? 2 : 1);
}

// ------------------------------------------------------------------ Cloak of Night

/** The bonus for the first attack out of the dark, used up as it is read. Breaks the cloak unless Deep Night. */
function fromTheDark(s: GameScene, id: SkillId) {
  const p = s.player;
  let mult = 1, crit = false, hold = 0;
  if (p.veilStrike && AMBUSH.includes(id)) {
    p.veilStrike = false;
    mult = 2.5;
    crit = true;
    if (s.up('shadowCloak', 1)) hold = 1.5;
    s.floatText(p.x, p.y - 60, 'From the dark', '#c9d2ea', 18);
  }
  if (p.veil > 0 && ATTACKS.includes(id) && !s.up('shadowCloak', 0)) endVeil(s);
  return { mult, crit, hold };
}

function veil(s: GameScene, t: number) {
  const p = s.player;
  p.veil = Math.max(p.veil, t);
  p.veilStrike = true;
}

function endVeil(s: GameScene) {
  const p = s.player;
  p.veil = 0;
  p.veilStrike = false;
}

// ------------------------------------------------------------------ casting

export function castHuntress(s: GameScene, id: SkillId, angle: number, dmg: number, rank: number) {
  const p = s.player;
  const st = p.stats;
  const def = SKILL_BY_ID[id];
  const w = s.worldPointer();
  const dark = fromTheDark(s, id);
  const hit = dark.hold ? (e: Enemy) => { e.stun = Math.max(e.stun, dark.hold); e.state = 'recover'; e.timer = 0.2; e.glow?.setVisible(false); } : undefined;
  dmg *= dark.mult;
  // Sandals of Atalanta: arrows loosed on the run hit harder.
  const running = p.moving && p.hasUnique('sandalsAtalanta') ? 1.3 : 1;

  switch (id) {
    case 'looseArrow': {
      const twin = s.up('looseArrow', 0);
      const pierce = s.up('looseArrow', 1);
      let d = dmg * running * (twin ? 0.7 : 1);
      p.arrowCount++;
      const silver = p.hasUnique('bowArtemis') && p.arrowCount % 5 === 0;
      if (silver) d *= 3;
      const offsets: { a: number; side: number }[] = twin ? [{ a: 0, side: -7 }, { a: 0, side: 7 }] : [{ a: 0, side: 0 }];
      if (p.moon > 0) offsets.push({ a: -0.2, side: 0 }, { a: 0.2, side: 0 });
      for (const o of offsets) {
        const a = angle + o.a;
        const x = p.x - Math.sin(angle) * o.side, y = p.y + Math.cos(angle) * o.side;
        arrow(s, x, y, a, d, def.range, {
          pierce: pierce || silver, valor: st.valorPerHit, forceCrit: dark.crit, onHit: hit,
          tint: silver || p.moon > 0 ? SILVER : undefined, scale: silver ? 1.3 : 1,
        });
      }
      s.tweens.add({ targets: p.parts.spear, y: 8, duration: 60, yoyo: true });
      if (p.empoweredThrust) s.payToll(angle); // Obol of the Ferryman works for every class.
      break;
    }
    case 'barbedShot': {
      const bleed = (st.weaponDamage * 0.5 * (s.up('barbedShot', 0) ? 2 : 1)) / 6;
      arrow(s, p.x, p.y, angle, dmg * running, def.range, {
        valor: st.valorPerHit, forceCrit: dark.crit, tint: BRONZE,
        onHit: (e) => {
          hit?.(e);
          if (!e.alive) return;
          e.bleed = { dmg: Math.max(bleed, e.bleed?.dmg ?? 0), ticks: 6, timer: 0.5 };
          if (s.up('barbedShot', 1) && Math.random() < 0.15) { e.stun = Math.max(e.stun, 1); e.state = 'recover'; e.timer = 0.2; e.glow?.setVisible(false); }
        },
      });
      s.tweens.add({ targets: p.parts.spear, y: 8, duration: 60, yoyo: true });
      if (p.empoweredThrust) s.payToll(angle);
      break;
    }
    case 'moonKnives': {
      const n = s.up('moonKnives', 0) ? 5 : 3;
      const spread = s.up('moonKnives', 0) ? 0.16 : 0.1;
      for (let i = 0; i < n; i++) {
        arrow(s, p.x, p.y, angle + (i - (n - 1) / 2) * spread, dmg * running, def.range, {
          speed: 820, scale: 0.7, radius: 9, tint: SILVER, valor: st.valorPerHit * 0.5, forceCrit: dark.crit, onHit: hit,
        });
      }
      if (p.empoweredThrust) s.payToll(angle);
      break;
    }
    case 'aimedShot': {
      arrow(s, p.x, p.y, angle, dmg * running, def.range, {
        speed: 1100, scale: 1.25, radius: 12, critBonus: 0.25, forceCrit: dark.crit, tint: 0xf4e3c0,
        onHit: (e) => {
          hit?.(e);
          if (!e.alive) return;
          if (s.up('aimedShot', 0)) { e.stun = Math.max(e.stun, 1); e.state = 'recover'; e.timer = 0.2; e.glow?.setVisible(false); }
          if (s.up('aimedShot', 1)) e.bleed = { dmg: st.weaponDamage / 6, ticks: 6, timer: 0.5 };
        },
      });
      s.tweens.add({ targets: p.parts.spear, y: 10, duration: 90, yoyo: true });
      break;
    }
    case 'volley': {
      const big = s.up('volley', 1);
      const t = 2 * (big ? 2 : 1);
      s.hzones.push({ kind: 'volley', x: w.x, y: w.y, r: def.range * (big ? 1.3 : 1), life: t, total: t, tick: 0.15, dmg });
      s.tweens.add({ targets: p.parts.spear, y: 8, duration: 80, yoyo: true });
      break;
    }
    case 'heartseeker': {
      const wide = s.up('heartseeker', 1);
      let refunded = false;
      const angles = p.hasUnique('quiverOrion') ? [angle - 0.12, angle, angle + 0.12] : [angle];
      for (const a of angles) {
        arrow(s, p.x, p.y, a, dmg * running, def.range, {
          pierce: true, speed: 1150, radius: wide ? 30 : 12, scale: wide ? 2 : 1.4, critBonus: 0.4, forceCrit: dark.crit, tint: 0xf4e3c0,
          onHit: (e) => {
            hit?.(e);
            if (wide && e.alive) e.knock = { vx: Math.cos(a) * 340, vy: Math.sin(a) * 340, t: 0.2 };
            if (!e.alive && s.up('heartseeker', 0) && !refunded) {
              refunded = true;
              p.cooldowns.heartseeker = 0;
              s.gainValor(s.skillCost('heartseeker'));
              s.floatText(p.x, p.y - 56, 'Heartseeker ready', '#f4e3c0', 16);
            }
          },
        });
      }
      s.cameras.main.shake(80, 0.002);
      break;
    }
    case 'silverMoon': {
      p.moon = 8 + (rank - 1) + (s.up('silverMoon', 0) ? 4 : 0);
      ring(s, p.x, p.y, 170, SILVER);
      s.floatText(p.x, p.y - 60, 'Silver Moon', '#d8e2ec', 24);
      break;
    }
    case 'markQuarry': {
      const first = nearestTo(s, w.x, w.y, def.range);
      if (!first) { s.floatText(p.x, p.y - 50, 'No quarry in sight', '#b9b2a4', 15); p.cooldowns.markQuarry = 0.3; s.gainValor(s.skillCost(id)); break; }
      markQuarry(s, first);
      if (s.up('markQuarry', 0) && !s.sr('apexPredator')) {
        for (const e of alive(s).filter((o) => o !== first && dist(o, first) < 260).sort((a, b) => dist(a, first) - dist(b, first)).slice(0, 2)) markQuarry(s, e);
      }
      s.floatText(first.x, first.y - first.def.radius - 30, 'Quarry', '#d8e2ec', 16);
      break;
    }
    case 'snare': {
      const at = clampReach(s, w.x, w.y, def.range);
      const limit = 3 + s.sr('trapper');
      while (s.traps.length >= limit) s.traps.shift();
      s.traps.push({ x: at.x, y: at.y, arm: 0.4, dmg: dmg * (1 + 0.15 * s.sr('ironJaws')) });
      break;
    }
    case 'thornbriar': {
      const wide = s.up('thornbriar', 1);
      const t = 6 + (wide ? 3 : 0);
      s.hzones.push({ kind: 'thorns', x: w.x, y: w.y, r: def.range * (wide ? 1.4 : 1), life: t, total: t, tick: 0, dmg: dmg * (1 + 0.15 * s.sr('ironJaws')) });
      break;
    }
    case 'hounds': {
      for (const h of s.hounds) killHound(s, h);
      const n = s.up('hounds', 0) ? 3 : 2;
      for (let i = 0; i < n; i++) {
        const a = angle + (i - (n - 1) / 2) * 0.9;
        addHound(s, p.x + Math.cos(a) * 40, p.y + Math.sin(a) * 40, dmg * (1 + 0.15 * s.sr('packLeader')));
      }
      s.floatText(p.x, p.y - 60, 'Hounds of Hecate', '#9fd9c6', 20);
      break;
    }
    case 'vault': {
      const away = angle + Math.PI;
      const speed = def.range / 0.24;
      p.dash = { vx: Math.cos(away) * speed, vy: Math.sin(away) * speed, t: 0.24, kind: 'vault', hit: new Set(), trailTimer: 0 };
      p.invuln = Math.max(p.invuln, 0.3);
      p.lockFacing = 0.4;
      s.tweens.add({ targets: p.container, scale: 1.12, duration: 120, yoyo: true });
      const fan = s.up('vault', 0) ? [-0.2, 0, 0.2] : [0];
      const d = dmg;
      s.time.delayedCall(90, () => {
        if (p.dead) return;
        const target = Math.atan2(w.y - p.y, w.x - p.x);
        for (const off of fan) arrow(s, p.x, p.y, target + off, d, 620, { forceCrit: dark.crit, onHit: hit });
      });
      if (s.up('vault', 1)) p.lightFeet = 3.24;
      s.clearOrders();
      break;
    }
    case 'shadowCloak': {
      veil(s, 4 + 0.5 * (rank - 1));
      ring(s, p.x, p.y, 90, MOON);
      s.floatText(p.x, p.y - 60, 'Cloak of Night', '#c9d2ea', 20);
      for (const e of alive(s)) { if (e.state !== 'idle') { e.state = 'idle'; e.glow?.setVisible(false); } }
      break;
    }
    case 'arrowWheel': {
      const barbed = s.up('arrowWheel', 1);
      const spin = (offset: number) => {
        if (p.dead) return;
        for (let i = 0; i < 12; i++) {
          const a = offset + (i / 12) * Math.PI * 2;
          arrow(s, p.x, p.y, a, dmg, def.range, {
            pierce: barbed, forceCrit: dark.crit,
            onHit: (e) => { hit?.(e); if (barbed) e.bleed = { dmg: (st.weaponDamage * 0.3) / 6, ticks: 6, timer: 0.5 }; },
          });
        }
        s.tweens.add({ targets: p.container, angle: p.container.angle + 360, duration: 220 });
      };
      spin(angle);
      if (s.up('arrowWheel', 0)) s.time.delayedCall(280, () => spin(angle + Math.PI / 12));
      break;
    }
    case 'nightHunt': {
      const n = s.up('nightHunt', 1) ? 8 : 5;
      const targets = alive(s).filter((e) => dist(e, w) < def.range + e.def.radius && dist(e, p) < 760)
        .sort((a, b) => dist(a, w) - dist(b, w)).slice(0, n);
      if (!targets.length) {
        s.floatText(p.x, p.y - 50, 'Nothing to hunt', '#b9b2a4', 15);
        p.cooldowns.nightHunt = 0.3;
        s.gainValor(s.skillCost(id));
        break;
      }
      const step = 0.13;
      const total = targets.length * step + 0.12;
      p.dash = { vx: 0, vy: 0, t: total, kind: 'hunt', hit: new Set(), trailTimer: 0 };
      p.invuln = Math.max(p.invuln, total + 0.15);
      p.container.setAlpha(0.3);
      s.clearOrders();
      const eclipse = s.up('nightHunt', 0) || dark.crit;
      targets.forEach((e, i) => {
        s.time.delayedCall(i * step * 1000, () => {
          if (p.dead || !e.alive) return;
          const fromX = p.x, fromY = p.y;
          const a = Math.atan2(e.y - fromY, e.x - fromX);
          p.container.setPosition(e.x - Math.cos(a) * (e.def.radius + 26), e.y - Math.sin(a) * (e.def.radius + 26));
          s.moveCircle(p.container, p.radius, 0, 0);
          p.setFacing(a);
          streak(s, fromX, fromY, p.x, p.y);
          slash(s, e.x, e.y, a);
          s.damageEnemy(e, dmg, a, { forceCrit: eclipse });
          hit?.(e);
        });
      });
      s.time.delayedCall(total * 1000, () => {
        if (p.dead) return;
        p.container.setAlpha(1);
        if (s.up('nightHunt', 1)) veil(s, 2);
      });
      break;
    }
  }
}

// ------------------------------------------------------------------ hounds

export function addHound(s: GameScene, x: number, y: number, dmg: number) {
  const sprite = s.add.image(x, y, 'hound').setScale(0.9 / ART_RES).setDepth(DEPTH.enemies).setAlpha(0);
  s.tweens.add({ targets: sprite, alpha: 1, duration: 250 });
  s.hounds.push({ x, y, life: 12, dmg, atk: Math.random() * 0.3, speed: 330 * (1 + 0.1 * s.sr('packLeader')), facing: -Math.PI / 2, sprite, alive: true });
  ring(s, x, y, 40, RIVER);
}

function killHound(s: GameScene, h: Hound) {
  if (!h.alive) return;
  h.alive = false;
  s.tweens.add({ targets: h.sprite, alpha: 0, duration: 260, onComplete: () => h.sprite.destroy() });
}

function bite(s: GameScene, h: Hound, e: Enemy) {
  const ang = Math.atan2(e.y - h.y, e.x - h.x);
  s.damageEnemy(e, h.dmg, ang, { knock: { x: Math.cos(ang) * 120, y: Math.sin(ang) * 120 } });
  if (s.up('hounds', 1)) markQuarry(s, e);
  if (s.player.hasUnique('collarCerberus')) {
    const near = alive(s).filter((o) => o !== e && dist(o, e) < 140).sort((a, b) => dist(a, e) - dist(b, e)).slice(0, 2);
    for (const o of near) s.damageEnemy(o, h.dmg, Math.atan2(o.y - h.y, o.x - h.x));
  }
  s.tweens.add({ targets: h.sprite, scale: h.sprite.scale * 1.15, duration: 70, yoyo: true });
}

function updateHounds(s: GameScene, dt: number) {
  const p = s.player;
  s.hounds.forEach((h, idx) => {
    if (!h.alive) return;
    h.life -= dt;
    if (h.life <= 0 || p.dead) { killHound(s, h); return; }
    // Quarry first, then whatever is nearest the hero.
    const near = alive(s).filter((e) => dist(e, p) < 520);
    const quarry = near.filter((e) => e.quarry > 0);
    const pool = quarry.length ? quarry : near;
    let target: Enemy | null = null, bestD = Infinity;
    for (const e of pool) { const d = dist(e, h); if (d < bestD) { bestD = d; target = e; } }
    let mx = 0, my = 0;
    if (target) {
      const d = dist(h, target);
      if (d > target.def.radius + 16) { mx = (target.x - h.x) / d; my = (target.y - h.y) / d; }
      h.facing = Math.atan2(target.y - h.y, target.x - h.x);
    } else {
      const slot = (idx / Math.max(1, s.hounds.length)) * Math.PI * 2 + s.time.now / 3000;
      const hx = p.x + Math.cos(slot) * 60, hy = p.y + Math.sin(slot) * 60;
      const d = Math.hypot(hx - h.x, hy - h.y);
      if (d > 10) { mx = (hx - h.x) / d; my = (hy - h.y) / d; h.facing = Math.atan2(my, mx); }
    }
    h.x += mx * h.speed * dt;
    h.y += my * h.speed * dt;
    h.atk -= dt * (1 + p.stats.attackSpeed);
    if (target && h.atk <= 0 && dist(h, target) <= target.def.radius + 24) {
      h.atk = 0.8;
      bite(s, h, target);
    }
    h.sprite.setPosition(h.x, h.y).setRotation(h.facing + Math.PI / 2);
  });
  s.hounds = s.hounds.filter((h) => h.alive);
}

// ------------------------------------------------------------------ hooks from GameScene

/** Huntress bonuses on every hit: the quarry, Long Shot and Deadeye. */
export function huntDamageMult(s: GameScene, e: Enemy) {
  const p = s.player;
  let mult = 1;
  if (e.quarry > 0) mult *= 1 + quarryBonus(s);
  else if (s.sr('apexPredator')) mult *= 0.85;
  const d = dist(e, p);
  if (s.sr('longShot') && d > 300) mult *= 1 + 0.06 * s.sr('longShot');
  if (s.sr('deadeye') && d < 180) mult *= 0.6;
  return mult;
}

/** How much slower an enemy moves: thorns, Pinning Rain and Blood Trail. */
export function huntSlow(s: GameScene, e: Enemy) {
  let m = 1;
  for (const z of s.hzones) {
    if (dist(z, e) > z.r) continue;
    if (z.kind === 'thorns') m = Math.min(m, 0.5);
    else if (z.kind === 'volley' && s.up('volley', 0)) m = Math.min(m, 0.6);
  }
  if (e.quarry > 0 && s.up('markQuarry', 1)) m *= 0.7;
  return m;
}

/** Evasion: a chance to slip a hit entirely. */
export function huntEvades(s: GameScene) {
  const r = s.sr('evasion');
  if (!r || Math.random() >= 0.04 * r) return false;
  const p = s.player;
  s.floatText(p.x, p.y - 44, 'Evaded', '#c9d2ea', 16);
  return true;
}

/** Windrunner and Shadowstep: how long the dodge roll takes to recharge, as a multiple. */
export function huntDodgeMult(s: GameScene) {
  return (1 - 0.15 * s.sr('shadowstep')) * (s.sr('windrunner') ? 0.5 : 1);
}

export function huntOnDodge(s: GameScene) {
  const p = s.player;
  s.gainValor(s.sr('windrunner') ? 15 : 8);
  if (p.hasUnique('veilNyx')) veil(s, 1.5);
  const r = s.sr('tumblingShot');
  if (r) {
    s.time.delayedCall(140, () => {
      if (p.dead) return;
      const e = nearestTo(s, p.x, p.y, 560);
      if (!e) return;
      const a = Math.atan2(e.y - p.y, e.x - p.x);
      for (let i = 0; i < r; i++) arrow(s, p.x, p.y, a + (i ? 0.08 : 0), p.stats.weaponDamage * 0.8, 600);
    });
  }
}

export function huntOnKill(s: GameScene, e: Enemy) {
  const p = s.player;
  if (e.quarry > 0) { s.gainValor(15); e.quarry = 0; }
  if (s.sr('bloodScent')) s.gainValor(3 * s.sr('bloodScent'));
  if (p.moon > 0 && s.up('silverMoon', 1)) s.heal(p.stats.maxHealth * 0.03);
  if (p.hasUnique('sandalsAtalanta')) p.cooldowns.dodge = 0;
}

// ------------------------------------------------------------------ per-frame

export function updateHuntress(s: GameScene, dt: number) {
  const p = s.player;
  p.veil = Math.max(0, p.veil - dt);
  if (p.veil <= 0) p.veilStrike = false;
  p.moon = Math.max(0, p.moon - dt);
  p.lightFeet = Math.max(0, p.lightFeet - dt);
  if (!p.dead && p.dash?.kind !== 'hunt') p.container.setAlpha(p.veil > 0 ? 0.4 : 1);

  for (const e of s.enemies) if (e.alive && e.quarry > 0) e.quarry = Math.max(0, e.quarry - dt);

  // Snares.
  for (const t of s.traps) {
    t.arm -= dt;
    if (t.arm > 0) continue;
    const caught = alive(s).find((e) => dist(e, t) < e.def.radius + 22);
    if (!caught) continue;
    const net = s.up('snare', 1);
    const victims = net ? alive(s).filter((e) => dist(e, t) < 110 + e.def.radius) : [caught];
    for (const e of victims) {
      s.damageEnemy(e, t.dmg, Math.atan2(e.y - t.y, e.x - t.x), { stun: 2 });
      if (s.up('snare', 0) && e.alive) e.bleed = { dmg: (p.stats.weaponDamage * 1) / 6, ticks: 6, timer: 0.5 };
    }
    ring(s, t.x, t.y, net ? 110 : 40, BRONZE);
    t.arm = -999; // sprung
  }
  s.traps = s.traps.filter((t) => t.arm > -999);

  // Zones.
  const orion = p.hasUnique('quiverOrion');
  for (const z of s.hzones) {
    z.life -= dt;
    z.tick -= dt;
    if (z.tick > 0) continue;
    const inside = alive(s).filter((e) => dist(e, z) < z.r + e.def.radius);
    if (z.kind === 'volley') {
      z.tick = orion ? 0.125 : 0.25;
      for (const e of inside) s.damageEnemy(e, z.dmg, Math.PI / 2);
    } else {
      z.tick = 0.5;
      const poison = s.up('thornbriar', 0);
      for (const e of inside) s.damageEnemy(e, z.dmg * (poison && e.quarry > 0 ? 2 : 1), 0, { dot: true });
    }
  }
  s.hzones = s.hzones.filter((z) => z.life > 0);

  updateHounds(s, dt);
}

export function drawHuntress(s: GameScene, g: Phaser.GameObjects.Graphics) {
  const now = s.time.now;
  for (const z of s.hzones) {
    const a = Math.min(1, z.life * 2);
    if (z.kind === 'volley') {
      g.fillStyle(MOON, 0.08 * a); g.fillCircle(z.x, z.y, z.r);
      g.lineStyle(1.5, MOON, 0.45 * a); g.strokeCircle(z.x, z.y, z.r);
      // Falling arrows: short streaks at shifting spots.
      for (let i = 0; i < 14; i++) {
        const seed = i * 12.9898 + Math.floor(now / 90) * 78.233;
        const rx = Math.sin(seed) * 43758.5453 % 1, ry = Math.sin(seed * 1.7) * 24634.6345 % 1;
        const rr = z.r * Math.sqrt(Math.abs(rx)), t = Math.abs(ry) * Math.PI * 2;
        const x = z.x + Math.cos(t) * rr, y = z.y + Math.sin(t) * rr;
        g.lineStyle(1.6, SILVER, 0.75 * a); g.lineBetween(x - 4, y - 14, x, y);
      }
    } else {
      g.fillStyle(NIGHT, 0.4 * a); g.fillCircle(z.x, z.y, z.r);
      g.lineStyle(1.5, 0x5a4a40, 0.6 * a); g.strokeCircle(z.x, z.y, z.r);
      for (let i = 0; i < 22; i++) {
        const t = i * 2.39996, rr = z.r * Math.sqrt((i + 0.5) / 22);
        const x = z.x + Math.cos(t) * rr, y = z.y + Math.sin(t) * rr;
        g.lineStyle(1.4, 0x1a1410, 0.85 * a);
        g.lineBetween(x - 5, y - 3, x + 5, y + 3); g.lineBetween(x - 3, y + 5, x + 3, y - 5);
      }
    }
  }
  for (const t of s.traps) {
    const armed = t.arm <= 0;
    g.lineStyle(2.5, BRONZE, armed ? 0.9 : 0.4); g.strokeCircle(t.x, t.y, 16);
    g.lineStyle(1.5, 0x6e4719, armed ? 0.9 : 0.4);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      g.lineBetween(t.x + Math.cos(a) * 16, t.y + Math.sin(a) * 16, t.x + Math.cos(a) * 9, t.y + Math.sin(a) * 9);
    }
    g.fillStyle(BRONZE, armed ? 0.9 : 0.4); g.fillCircle(t.x, t.y, 3);
  }
  for (const e of s.enemies) {
    if (!e.alive || e.quarry <= 0) continue;
    // A silver crescent over the quarry, and a thin ring at its feet.
    const y = e.y - e.def.radius - 22;
    const pulse = 0.7 + 0.3 * Math.sin(now / 160);
    g.fillStyle(SILVER, pulse); g.fillCircle(e.x, y, 7);
    g.fillStyle(0x1b1410, 1); g.fillCircle(e.x + 3.5, y - 1.5, 6);
    g.lineStyle(1.5, SILVER, 0.6 * pulse); g.strokeCircle(e.x, e.y, e.def.radius + 8);
  }
  const p = s.player;
  if (p.moon > 0) { g.lineStyle(2, SILVER, 0.35 + 0.15 * Math.sin(now / 200)); g.strokeCircle(p.x, p.y, 34); }
  if (p.veil > 0) { g.fillStyle(NIGHT, 0.35); g.fillCircle(p.x, p.y, 40); }
}

// ------------------------------------------------------------------ effects

function fade(s: GameScene, g: Phaser.GameObjects.Graphics, ms: number) {
  s.tweens.add({ targets: g, alpha: 0, duration: ms, onComplete: () => g.destroy() });
}

function ring(s: GameScene, x: number, y: number, r: number, color: number) {
  const c = s.add.circle(x, y, r * 0.3).setStrokeStyle(3, color, 0.9).setDepth(DEPTH.fx);
  s.tweens.add({ targets: c, radius: r, alpha: 0, duration: 380, onComplete: () => c.destroy() });
}

/** The trail left when the Huntress flits from one enemy to the next. */
function streak(s: GameScene, x1: number, y1: number, x2: number, y2: number) {
  const g = s.add.graphics().setDepth(DEPTH.fx);
  g.lineStyle(6, NIGHT, 0.5); g.lineBetween(x1, y1, x2, y2);
  g.lineStyle(1.5, SILVER, 0.8); g.lineBetween(x1, y1, x2, y2);
  fade(s, g, 240);
}

function slash(s: GameScene, x: number, y: number, a: number) {
  const g = s.add.graphics().setDepth(DEPTH.fx);
  g.lineStyle(3, SILVER, 0.95);
  g.beginPath(); g.arc(x, y, 28, a - 1.1, a + 1.1); g.strokePath();
  fade(s, g, 220);
}

