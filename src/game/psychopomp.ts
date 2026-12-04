import Phaser from 'phaser';
import { ART_RES } from '../data/art';
import { SKILL_BY_ID, rankScale, type SkillId } from '../data/skills';
import { DEPTH, type DamageOpts, type Enemy, type GameScene } from './GameScene';
import { curseCap, onCurseFull, onSummonGone, onSummonHit, summonDamageMult } from './uniques';

// The Psychopomp's skills: Shades (summoned dead), Styx (river curses) and Asphodel (draining life).
// GameScene handles the shared parts (projectiles, damage, enemies); this file holds what only the Psychopomp does.

const RIVER = 0x7cc4ae;
const PALE = 0xe6efe9;
const GREY = 0xb9b2a4;

/** Something of the Psychopomp's that fights on its own. Shades and the hoplite can be attacked; the Fury can't. */
export interface Ally {
  kind: 'shade' | 'hoplite' | 'fury' | 'risen';
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  /** Damage per strike, fixed when raised. */
  dmg: number;
  /** Seconds left. Infinity for Restless Dead. */
  life: number;
  atk: number;
  speed: number;
  radius: number;
  sprite: Phaser.GameObjects.Image;
  facing: number;
  fireT: number;
  /** Coin of Persephone brings each summon back once, as a flower. */
  reborn?: boolean;
  alive: boolean;
}

/** Ground the Psychopomp controls: a mire, an asphodel flower, the Field of Asphodel, or Hecate's fire. */
export interface PZone {
  kind: 'mire' | 'bloom' | 'field' | 'fire';
  x: number;
  y: number;
  r: number;
  life: number;
  total: number;
  tick: number;
  dmg: number;
  curseT?: number;
  follow?: boolean;
  burst?: boolean;
}

/** The river's curse: stacks up to 5, drowning the enemy every half second. */
export interface Curse { stacks: number; per: number; ticks: number; timer: number }
export interface Drain { per: number; ticks: number; timer: number }


const alive = (s: GameScene) => s.enemies.filter((e) => e.alive);
const dist = (a: { x: number; y: number }, b: { x: number; y: number }) => Phaser.Math.Distance.Between(a.x, a.y, b.x, b.y);

function nearestTo(s: GameScene, x: number, y: number, maxFromHero: number, exclude?: Set<Enemy>) {
  const p = s.player;
  let best: Enemy | null = null, bestD = Infinity;
  for (const e of alive(s)) {
    if (exclude?.has(e) || dist(e, p) > maxFromHero) continue;
    const d = Phaser.Math.Distance.Between(e.x, e.y, x, y);
    if (d < bestD) { bestD = d; best = e; }
  }
  return best;
}

// ------------------------------------------------------------------ curses and draining

/** Adds a curse to an enemy, refreshing the others. */
export function curse(s: GameScene, e: Enemy, n = 1) {
  if (!e.alive) return;
  const st = s.player.stats;
  const per = (st.weaponDamage * 0.4 / 8) * (s.up('styxTouch', 0) ? 1.7 : 1) * (1 + 0.15 * s.sr('blackWater')) * (s.sr('queenCrossroads') ? 0.75 : 1);
  if (!e.curse) e.curse = { stacks: 0, per, ticks: 8, timer: 0.5 };
  const cap = curseCap(s);
  const was = e.curse.stacks;
  e.curse.stacks = Math.min(cap, e.curse.stacks + n);
  e.curse.per = Math.max(e.curse.per, per);
  e.curse.ticks = 8;
  if (was < cap && e.curse.stacks >= cap) onCurseFull(s, e);
}

/** Healing from draining life: raised by Death's Door and Toll Taker. Past full, the Shroud of Asphodel keeps it as a ward. */
export function drainHeal(s: GameScene, amount: number) {
  const p = s.player;
  if (p.dead || amount <= 0) return;
  const n = amount * (1 + 0.2 * s.sr('deathsDoor')) * (s.sr('tollTaker') ? 2 : 1);
  const room = p.stats.maxHealth - p.health;
  p.health = Math.min(p.stats.maxHealth, p.health + n);
  if (n > room && p.hasUnique('shroudAsphodel')) p.drainWard = Math.min(p.stats.maxHealth * 0.3, p.drainWard + (n - room));
}

function applyWither(s: GameScene, e: Enemy, total: number) {
  const ticks = 6;
  e.wither = { per: total / ticks, ticks, timer: 0.5 };
}

// ------------------------------------------------------------------ allies

export function shadeLimit(s: GameScene) {
  return s.sr('legion') ? Infinity : 3 + s.sr('gravewarden');
}

function summonMult(s: GameScene, a: Ally) {
  const inField = s.pzones.some((z) => z.kind === 'field' && dist(z, a) < z.r);
  return (1 + 0.15 * s.sr('coldHands')) * (inField ? 1.3 : 1);
}

function addAlly(s: GameScene, kind: Ally['kind'], x: number, y: number, o: { hp: number; dmg: number; life: number; atk: number; speed: number }) {
  const art = kind === 'hoplite' ? 'bone-hoplite' : kind === 'fury' ? 'lampad' : 'shade';
  const scale = (kind === 'hoplite' ? 1.2 : kind === 'fury' ? 0.95 : 0.85) / ART_RES;
  const tint = kind === 'fury' ? 0xff8a7a : kind === 'hoplite' ? 0xbfe8dc : 0xd6f2ea;
  const sprite = s.add.image(x, y, art).setScale(scale).setDepth(DEPTH.enemies).setTint(tint).setAlpha(0);
  s.tweens.add({ targets: sprite, alpha: kind === 'fury' ? 0.95 : 0.8, duration: 300 });
  const hpMult = 1 + 0.25 * s.sr('pallbearer');
  const a: Ally = {
    kind, x, y, hp: o.hp * hpMult, maxHp: o.hp * hpMult, dmg: o.dmg, life: o.life, atk: Math.random() * 0.5, speed: o.speed,
    radius: kind === 'hoplite' ? 22 : 15, sprite, facing: -Math.PI / 2, fireT: 0, alive: true,
  };
  if (s.player.hasUnique('kerykeionHermes')) a.speed *= 1.4;
  s.allies.push(a);
  ring(s, x, y, 50, RIVER);
  return a;
}

export function raiseShades(s: GameScene, n: number, x: number, y: number, life?: number) {
  const st = s.player.stats;
  const r = s.sr('raiseShade') || 1;
  const legion = s.sr('legion') > 0;
  const lifeT = life ?? (legion ? 12 : s.up('raiseShade', 0) ? Infinity : 20);
  for (let i = 0; i < n; i++) {
    const shades = s.allies.filter((a) => a.alive && a.kind === 'shade');
    if (shades.length >= shadeLimit(s)) killAlly(s, shades[0], true);
    const ang = Math.random() * Math.PI * 2;
    addAlly(s, 'shade', x + Math.cos(ang) * 40, y + Math.sin(ang) * 40, {
      hp: st.maxHealth * 0.35, dmg: st.weaponDamage * SKILL_BY_ID.raiseShade.mult * rankScale(r), life: lifeT, atk: 1, speed: 190,
    });
  }
}

/** Remove a summon. Coin of Persephone brings it back once as a draining flower, unless it was simply replaced. */
function killAlly(s: GameScene, a: Ally, replaced = false) {
  if (!a.alive) return;
  a.alive = false;
  s.tweens.add({ targets: a.sprite, alpha: 0, scale: a.sprite.scale * 0.6, duration: 260, onComplete: () => a.sprite.destroy() });
  onSummonGone(s, a.x, a.y);
  if (!replaced && !a.reborn && a.kind !== 'fury' && s.player.hasUnique('coinPersephone')) {
    s.pzones.push({ kind: 'bloom', x: a.x, y: a.y, r: 110, life: 5, total: 5, tick: 0.3, dmg: s.player.stats.weaponDamage * 0.5 });
    s.floatText(a.x, a.y - 30, 'Persephone returns it', '#f4efe2', 15);
  }
}

/** Which ally a melee enemy goes for instead of the hero: the Shade Hoplite if it's near, otherwise the closest of them. */
export function enemyTarget(s: GameScene, e: Enemy): Ally | null {
  if (!s.allies.length) return null;
  const p = s.player;
  let best: Ally | null = null;
  let bestD = p.dead ? Infinity : dist(e, p);
  for (const a of s.allies) {
    if (!a.alive || a.kind === 'fury') continue;
    const d = dist(e, a);
    if (a.kind === 'hoplite' && d < 260) return a;
    if (d < bestD) { bestD = d; best = a; }
  }
  return best;
}

/** An enemy's blow lands on an ally. */
export function hitAlly(s: GameScene, a: Ally, amount: number, source?: Enemy) {
  let dmg = amount;
  if (a.kind === 'hoplite' && s.up('shadeHoplite', 0)) dmg *= 0.6;
  if (source && fieldSoothes(s, source)) dmg *= 0.75;
  a.hp -= dmg;
  a.sprite.setTintFill(0xffffff);
  s.time.delayedCall(70, () => { if (a.sprite.active) a.sprite.setTint(a.kind === 'hoplite' ? 0xbfe8dc : 0xd6f2ea); });
  if (a.hp <= 0) killAlly(s, a);
}

/** Deep Rest: enemies in the Field of Asphodel deal less damage. */
export function fieldSoothes(s: GameScene, e: Enemy) {
  return s.up('fieldAsphodel', 1) && s.pzones.some((z) => z.kind === 'field' && dist(z, e) < z.r);
}

function allyStrike(s: GameScene, a: Ally, e: Enemy) {
  const ang = Math.atan2(e.y - a.y, e.x - a.x);
  const opts: DamageOpts = {};
  if (a.kind === 'hoplite' && s.up('shadeHoplite', 1)) opts.stun = 1;
  let dmg = a.dmg * summonMult(s, a) * summonDamageMult(s);
  if (a.kind === 'fury' && s.up('boundFury', 0) && e.hp < e.maxHp / 2) dmg *= 2;
  s.damageEnemy(e, dmg, ang, opts);
  onSummonHit(s, dmg);
  if ((a.kind === 'shade' || a.kind === 'risen') && s.up('raiseShade', 1)) e.chill = 2;
  if (s.sr('soulBond')) s.gainValor(s.sr('soulBond'));
}

function updateAllies(s: GameScene, dt: number) {
  const p = s.player;
  const ally = s.allies;
  ally.forEach((a, idx) => {
    if (!a.alive) return;
    a.life -= dt;
    if (a.life <= 0 || p.dead) { killAlly(s, a, p.dead); return; }
    // Fight what's near the hero; otherwise keep close.
    const range = a.kind === 'fury' ? 180 : a.kind === 'hoplite' ? 44 : 30;
    let target: Enemy | null = null, bestD = Infinity;
    for (const e of alive(s)) {
      if (dist(e, p) > 460) continue;
      const d = dist(e, a);
      if (d < bestD) { bestD = d; target = e; }
    }
    let mx = 0, my = 0;
    if (target) {
      const d = dist(a, target);
      if (d > range + target.def.radius) { mx = (target.x - a.x) / d; my = (target.y - a.y) / d; }
      a.facing = Math.atan2(target.y - a.y, target.x - a.x);
    } else {
      const slot = (idx / Math.max(1, ally.length)) * Math.PI * 2 + s.time.now / 4000;
      const hx = p.x + Math.cos(slot) * 70, hy = p.y + Math.sin(slot) * 70;
      const d = Math.hypot(hx - a.x, hy - a.y);
      if (d > 12) { mx = (hx - a.x) / d; my = (hy - a.y) / d; a.facing = Math.atan2(my, mx); }
    }
    a.x += mx * a.speed * dt;
    a.y += my * a.speed * dt;
    // Hecate's fire under walking shades.
    if ((mx || my) && a.kind !== 'fury' && p.hasUnique('torchHecate')) {
      a.fireT -= dt;
      if (a.fireT <= 0) {
        a.fireT = 0.4;
        s.pzones.push({ kind: 'fire', x: a.x, y: a.y, r: 30, life: 2.5, total: 2.5, tick: 0, dmg: p.stats.weaponDamage * 0.3 });
      }
    }
    a.atk -= dt * (1 + p.stats.attackSpeed);
    if (target && a.atk <= 0 && dist(a, target) <= range + target.def.radius + 6) {
      if (a.kind === 'fury') {
        // The Fury lashes up to three enemies around her.
        a.atk = 1;
        const near = alive(s).filter((e) => dist(e, a) < 200).sort((x, y) => dist(x, a) - dist(y, a)).slice(0, 3);
        for (const e of near) { lash(s, a.x, a.y, e.x, e.y); allyStrike(s, a, e); }
      } else {
        a.atk = a.kind === 'hoplite' ? 1.3 : 0.9;
        s.tweens.add({ targets: a.sprite, scale: a.sprite.scale * 1.12, duration: 70, yoyo: true });
        allyStrike(s, a, target);
      }
    }
    a.sprite.setPosition(a.x, a.y).setRotation(a.facing + Math.PI / 2);
  });
  s.allies = ally.filter((a) => a.alive);
}

// ------------------------------------------------------------------ casting

export function castPsychopomp(s: GameScene, id: SkillId, angle: number, dmg: number, rank: number) {
  const p = s.player;
  const st = p.stats;
  const def = SKILL_BY_ID[id];
  const w = s.worldPointer();

  switch (id) {
    case 'styxTouch': {
      const angles = s.up('styxTouch', 1) ? [angle - 0.22, angle, angle + 0.22] : [angle];
      for (const a of angles) {
        const spr = s.fireProjectile('styxbolt', p.x, p.y, a, 640, def.range / 640, 12, 'player', dmg, false, 1, {
          valorOnHit: st.valorPerHit,
          onHit: (e) => curse(s, e),
        });
        spr.setAlpha(0.95);
      }
      s.tweens.add({ targets: p.parts.spear, y: -10, duration: 70, yoyo: true });
      if (p.empoweredThrust) s.payToll(angle); // Obol of the Ferryman works for every class.
      break;
    }
    case 'soulLash': {
      const range = def.range;
      s.arcFlash(p.x, p.y, angle, range, def.arc, RIVER);
      s.tweens.add({ targets: p.parts.spear, y: -16, duration: 70, yoyo: true });
      const chill = s.up('soulLash', 0), shepherd = s.up('soulLash', 1);
      s.time.delayedCall(60, () => {
        const n = s.hitArc(p.x, p.y, angle, range, def.arc, dmg, {
          knockback: 90,
          onHit: (e) => {
            if (chill && e.alive) e.chill = 2;
            if (shepherd && !e.alive && !e.summoned) raiseShades(s, 1, e.x, e.y, 10);
          },
        });
        if (n > 0) s.gainValor(st.valorPerHit * Math.min(n, 3));
      });
      if (p.empoweredThrust) s.payToll(angle);
      break;
    }
    case 'siphon': {
      const heal = s.up('siphon', 0) ? 0.3 : 0.15;
      const spr = s.fireProjectile('styxbolt', p.x, p.y, angle, 700, def.range / 700, 12, 'player', dmg, false, 0.9, {
        valorOnHit: st.valorPerHit,
        onHit: (e) => {
          drainHeal(s, dmg * heal);
          if (s.up('siphon', 1) && !e.wither && e.alive) applyWither(s, e, st.weaponDamage * 0.4);
        },
      });
      spr.setTint(PALE);
      s.tweens.add({ targets: p.parts.spear, y: -10, duration: 70, yoyo: true });
      if (p.empoweredThrust) s.payToll(angle);
      break;
    }
    case 'riverGlide': {
      const d = Math.max(80, Math.min(def.range, dist(p, w)));
      const t = 0.3;
      const speed = d / t;
      p.dash = { vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, t, kind: 'glide', hit: new Set(), trailTimer: 0 };
      p.invuln = Math.max(p.invuln, t + 0.1);
      p.container.setAlpha(0.45);
      ring(s, p.x, p.y, 50, RIVER);
      s.clearOrders();
      break;
    }
    case 'raiseShade': {
      raiseShades(s, p.hasUnique('kerykeionHermes') ? 2 : 1, p.x + Math.cos(angle) * 50, p.y + Math.sin(angle) * 50);
      break;
    }
    case 'shadeHoplite': {
      for (const a of s.allies) if (a.kind === 'hoplite') killAlly(s, a, true);
      addAlly(s, 'hoplite', p.x + Math.cos(angle) * 60, p.y + Math.sin(angle) * 60, {
        hp: st.maxHealth * (1 + 0.2 * (rank - 1)), dmg, life: 25, atk: 1.3, speed: 150,
      });
      s.floatText(p.x, p.y - 60, 'Shade Hoplite', '#bfe8dc', 20);
      break;
    }
    case 'boundFury': {
      for (const a of s.allies) if (a.kind === 'fury') killAlly(s, a, true);
      addAlly(s, 'fury', p.x, p.y - 40, { hp: 1, dmg, life: 10 + (s.up('boundFury', 1) ? 5 : 0), atk: 1, speed: 360 });
      s.floatText(p.x, p.y - 60, 'Bound Fury', '#ff8a7a', 20);
      break;
    }
    case 'procession': {
      const n = s.up('procession', 1) ? 12 : 6;
      const width = s.up('procession', 1) ? 34 : 22;
      const speed = 420, life = def.range / speed;
      for (let i = 0; i < n; i++) {
        const side = (i % 2 ? 1 : -1) * width * (s.up('procession', 1) ? (i % 4 < 2 ? 1 : 2) : 1);
        const ox = -Math.sin(angle) * side, oy = Math.cos(angle) * side;
        const delay = Math.floor(i / 2) * 150;
        const sx = p.x + ox, sy = p.y + oy;
        s.time.delayedCall(delay, () => {
          const spr = s.fireProjectile('shade', sx, sy, angle, speed, life, 22, 'player', dmg, true, 0.85 / ART_RES, { onHit: (e) => curse(s, e) });
          spr.setTint(0xd6f2ea).setAlpha(0.75);
        });
        if (s.up('procession', 0) && i < 3) {
          const ex = sx + Math.cos(angle) * def.range * 0.9, ey = sy + Math.sin(angle) * def.range * 0.9;
          s.time.delayedCall(delay + life * 1000, () => { if (!s.player.dead) raiseShades(s, 1, ex, ey); });
        }
      }
      s.cameras.main.shake(120, 0.002);
      break;
    }
    case 'mire': {
      const wide = s.up('mire', 1);
      s.pzones.push({ kind: 'mire', x: w.x, y: w.y, r: def.range * (wide ? 1.4 : 1), life: 6 + (wide ? 3 : 0), total: 6 + (wide ? 3 : 0), tick: 0, curseT: 0, dmg });
      break;
    }
    case 'blackCurrent': {
      const angles = s.up('blackCurrent', 1) ? [angle - 0.35, angle, angle + 0.35] : [angle];
      const pull = s.up('blackCurrent', 0);
      for (const a of angles) {
        s.fireProjectile('wave', p.x, p.y, a, 560, def.range / 560, 48, 'player', dmg, true, 1.4, {
          onHit: (e) => {
            curse(s, e, 2);
            const k = pull ? -1 : 1;
            const ang = pull ? Math.atan2(e.y - p.y, e.x - p.x) : a;
            e.knock = { vx: Math.cos(ang) * 380 * k, vy: Math.sin(ang) * 380 * k, t: 0.25 };
          },
        });
      }
      break;
    }
    case 'oath': {
      const bonus = 0.25 + 0.05 * (rank - 1);
      let n = 0;
      for (const e of alive(s)) {
        if (Phaser.Math.Distance.Between(e.x, e.y, w.x, w.y) > def.range + e.def.radius) continue;
        e.sworn = { t: 10, bonus };
        if (s.up('oath', 0)) { e.stun = Math.max(e.stun, 2); e.state = 'recover'; e.timer = 0.2; e.glow?.setVisible(false); }
        n++;
      }
      ring(s, w.x, w.y, def.range, RIVER);
      if (n) s.floatText(w.x, w.y - 30, n > 1 ? `${n} sworn to the river` : 'Sworn to the river', '#9fd9c6', 18);
      break;
    }
    case 'wither': {
      const first = nearestTo(s, w.x, w.y, def.range);
      if (!first) { s.floatText(p.x, p.y - 50, 'No target', '#b9b2a4', 15); p.cooldowns.wither = 0.3; break; }
      const targets = [first];
      if (s.up('wither', 1)) targets.push(...alive(s).filter((e) => e !== first && dist(e, first) < 220).sort((a, b) => dist(a, first) - dist(b, first)).slice(0, 2));
      for (const e of targets) { drainLine(s, e.x, e.y, p.x, p.y); applyWither(s, e, dmg); }
      break;
    }
    case 'greyBloom': {
      const spots = s.up('greyBloom', 0) ? [0, 1, 2].map((i) => ({ x: w.x + Math.cos(i * 2.094) * 90, y: w.y + Math.sin(i * 2.094) * 90 })) : [w];
      for (const pt of spots) s.pzones.push({ kind: 'bloom', x: pt.x, y: pt.y, r: def.range, life: 5, total: 5, tick: 0.3, dmg, burst: s.up('greyBloom', 1) });
      break;
    }
    case 'harvest': {
      const cash = 1.3 + 0.1 * (rank - 1);
      let total = 0;
      ring(s, w.x, w.y, def.range, GREY);
      for (const e of alive(s)) {
        if (Phaser.Math.Distance.Between(e.x, e.y, w.x, w.y) > def.range + e.def.radius) continue;
        const ang = Math.atan2(e.y - p.y, e.x - p.x);
        let left = 0;
        if (e.curse) { left += e.curse.per * e.curse.stacks * e.curse.ticks; e.curse = null; }
        if (e.wither) { left += e.wither.per * e.wither.ticks; e.wither = null; }
        s.damageEnemy(e, dmg, ang);
        if (left > 0 && e.alive) { s.damageEnemy(e, left * cash, ang, { dot: true }); scythe(s, e.x, e.y); }
        total += dmg + left * cash;
        if (!e.alive && s.up('harvest', 0)) s.gainValor(8);
        if (e.alive && s.up('harvest', 1)) curse(s, e, 2);
      }
      drainHeal(s, total * 0.1);
      break;
    }
    case 'fieldAsphodel': {
      s.pzones = s.pzones.filter((z) => z.kind !== 'field');
      s.pzones.push({ kind: 'field', x: p.x, y: p.y, r: def.range, life: 8, total: 8, tick: 0, dmg, follow: s.up('fieldAsphodel', 0) });
      s.floatText(p.x, p.y - 60, 'Field of Asphodel', '#f4efe2', 22);
      break;
    }
  }
}

// ------------------------------------------------------------------ damage hooks

/** Psychopomp bonuses on every hit: Oath, curses, low health and the chorus of summons. */
/** River Glide: an enemy the Psychopomp passes through. */
export function glideHit(s: GameScene, e: Enemy, angle: number) {
  const st = s.player.stats;
  s.damageEnemy(e, st.weaponDamage * SKILL_BY_ID.riverGlide.mult * rankScale(s.sr('riverGlide')), angle);
  curse(s, e);
}

/** River Glide ends: surface, and leave a mire or heal with the upgrades. */
export function glideEnd(s: GameScene, passed: number) {
  const p = s.player;
  p.container.setAlpha(1);
  ring(s, p.x, p.y, 60, RIVER);
  if (s.up('riverGlide', 0)) {
    const dmg = p.stats.weaponDamage * SKILL_BY_ID.mire.mult * rankScale(Math.max(1, s.sr('mire')));
    s.pzones.push({ kind: 'mire', x: p.x, y: p.y, r: SKILL_BY_ID.mire.range, life: 3, total: 3, tick: 0, curseT: 0, dmg });
  }
  if (s.up('riverGlide', 1) && passed > 0) s.heal(p.stats.maxHealth * 0.03 * passed);
}

export function psychoDamageMult(s: GameScene, e: Enemy) {
  let mult = 1;
  if (e.sworn) mult *= 1 + e.sworn.bonus;
  if (s.sr('coldDepths') && e.curse) mult *= 1 + 0.04 * s.sr('coldDepths') * e.curse.stacks;
  if (s.sr('witheringTouch') && e.hp < e.maxHp / 2) mult *= 1 + 0.08 * s.sr('witheringTouch');
  if (s.sr('chorus')) mult *= 1 + 0.03 * s.sr('chorus') * s.allies.filter((a) => a.alive).length;
  return mult;
}

/** How much slower an enemy moves: mires, Grave Chill, Grasping Roots and Heavy Water. */
export function psychoSlow(s: GameScene, e: Enemy) {
  let m = 1;
  if (s.pzones.some((z) => z.kind === 'mire' && dist(z, e) < z.r)) m *= 0.5;
  if (e.chill > 0) m *= 0.7;
  if (e.wither && s.up('wither', 0)) m *= 0.6;
  if (e.curse && s.sr('undertowP')) m *= 1 - 0.1 * s.sr('undertowP');
  return m;
}

export function psychoOnKill(s: GameScene, e: Enemy) {
  const p = s.player;
  s.gainValor(6);
  if (e.sworn) {
    s.heal(p.stats.maxHealth * 0.04);
    s.gainValor(10);
    if (s.up('oath', 1)) {
      ring(s, e.x, e.y, 120, RIVER);
      for (const o of alive(s)) if (o !== e && dist(o, e) < 120 + o.def.radius) curse(s, o, 3);
    }
  }
  if (e.curse) {
    if (s.sr('unbreakableOath')) {
      const near = alive(s).filter((o) => o !== e && dist(o, e) < 220).sort((a, b) => dist(a, e) - dist(b, e)).slice(0, 2);
      for (const o of near) { lash(s, e.x, e.y, o.x, o.y, RIVER); curse(s, o, e.curse.stacks); }
    }
    if (p.hasUnique('maskThanatos') && !e.summoned) {
      const st = p.stats;
      addAlly(s, 'risen', e.x, e.y, { hp: st.maxHealth * 0.3, dmg: st.weaponDamage * 0.5, life: 8, atk: 1, speed: 190 });
    }
  }
}

// ------------------------------------------------------------------ per-frame

export function updatePsychopomp(s: GameScene, dt: number) {
  const p = s.player;
  // Curses, drains and chills on enemies.
  for (const e of alive(s)) {
    if (e.chill > 0) e.chill -= dt;
    if (e.sworn) { e.sworn.t -= dt; if (e.sworn.t <= 0) e.sworn = null; }
    if (e.curse) {
      const c = e.curse;
      c.timer -= dt;
      if (c.timer <= 0) {
        c.timer = 0.5;
        c.ticks--;
        if (c.ticks <= 0) e.curse = null;
        s.damageEnemy(e, c.per * c.stacks, Math.PI / 2, { dot: true });
        if (!e.alive) continue;
      }
    }
    if (e.wither) {
      const wd = e.wither;
      wd.timer -= dt;
      if (wd.timer <= 0) {
        wd.timer = 0.5;
        wd.ticks--;
        if (wd.ticks <= 0) e.wither = null;
        s.damageEnemy(e, wd.per, Math.PI / 2, { dot: true });
        drainHeal(s, wd.per * 0.4);
      }
    }
  }

  // Zones.
  for (const z of s.pzones) {
    z.life -= dt;
    z.tick -= dt;
    if (z.follow) { z.x = p.x; z.y = p.y; }
    const inside = alive(s).filter((e) => dist(e, z) < z.r + e.def.radius);
    if (z.kind === 'mire') {
      if (s.up('mire', 0)) for (const e of inside) { const d = dist(e, z) || 1; e.x += ((z.x - e.x) / d) * 60 * dt; e.y += ((z.y - e.y) / d) * 60 * dt; }
      if (z.tick <= 0) { z.tick = 0.5; for (const e of inside) s.damageEnemy(e, z.dmg, 0, { dot: true }); }
      z.curseT = (z.curseT ?? 0) - dt;
      if (z.curseT <= 0) { z.curseT = 1; for (const e of inside) curse(s, e); }
    } else if (z.kind === 'bloom') {
      if (z.tick <= 0) {
        z.tick = 1;
        let drained = 0;
        for (const e of inside) { drainLine(s, e.x, e.y, z.x, z.y); s.damageEnemy(e, z.dmg, 0, { dot: true }); drained += z.dmg; }
        drainHeal(s, drained * 0.25);
      }
      if (z.life <= 0 && z.burst) {
        ring(s, z.x, z.y, z.r * 1.2, PALE);
        for (const e of alive(s)) if (dist(e, z) < z.r * 1.2 + e.def.radius) s.damageEnemy(e, p.stats.weaponDamage * 2, Math.atan2(e.y - z.y, e.x - z.x));
      }
    } else if (z.kind === 'field') {
      if (z.tick <= 0) {
        z.tick = 0.5;
        for (const e of inside) s.damageEnemy(e, z.dmg, 0, { dot: true });
        if (inside.length) drainHeal(s, p.stats.maxHealth * 0.01 * inside.length * 0.5);
      }
    } else if (z.kind === 'fire' && z.tick <= 0) {
      z.tick = 0.5;
      for (const e of inside) s.damageEnemy(e, z.dmg, 0, { dot: true, burn: true });
    }
  }
  s.pzones = s.pzones.filter((z) => z.life > 0);

  updateAllies(s, dt);
}

export function drawPsychopomp(s: GameScene, g: Phaser.GameObjects.Graphics) {
  const now = s.time.now;
  for (const z of s.pzones) {
    const a = Math.min(1, z.life * 2);
    if (z.kind === 'mire') {
      g.fillStyle(0x10201d, 0.45 * a); g.fillCircle(z.x, z.y, z.r);
      g.lineStyle(2, RIVER, 0.5 * a); g.strokeCircle(z.x, z.y, z.r);
      for (let i = 0; i < 4; i++) {
        const t = now / 700 + i * 1.7;
        g.lineStyle(1.2, RIVER, 0.35 * a); g.strokeCircle(z.x + Math.cos(t) * z.r * 0.5, z.y + Math.sin(t * 1.3) * z.r * 0.5, 6 + (t * 10 % 10));
      }
    } else if (z.kind === 'bloom') {
      g.fillStyle(PALE, 0.08 * a); g.fillCircle(z.x, z.y, z.r);
      g.lineStyle(1.5, GREY, 0.5 * a); g.strokeCircle(z.x, z.y, z.r);
      g.fillStyle(0xf4efe2, 0.95 * a);
      for (let i = 0; i < 5; i++) { const t = i * 1.2566; g.fillCircle(z.x + Math.cos(t) * 7, z.y + Math.sin(t) * 7, 5); }
      g.fillStyle(RIVER, a); g.fillCircle(z.x, z.y, 3.5);
    } else if (z.kind === 'field') {
      g.fillStyle(GREY, 0.1 * a); g.fillCircle(z.x, z.y, z.r);
      g.lineStyle(2, PALE, 0.35 * a); g.strokeCircle(z.x, z.y, z.r);
      g.fillStyle(0xf4efe2, 0.55 * a);
      for (let i = 0; i < 18; i++) { const t = i * 2.39996; const rr = z.r * Math.sqrt((i + 0.5) / 18); g.fillCircle(z.x + Math.cos(t) * rr, z.y + Math.sin(t) * rr, 2.5); }
    } else if (z.kind === 'fire') {
      g.fillStyle(0xb7f0dd, 0.22 * a); g.fillCircle(z.x, z.y, z.r * (0.85 + 0.15 * Math.sin(now / 90 + z.x)));
    }
  }
  for (const e of s.enemies) {
    if (!e.alive) continue;
    if (e.curse) {
      // A dark ring of river water with a pip per curse.
      g.lineStyle(2, RIVER, 0.8); g.strokeEllipse(e.x, e.y + e.def.radius * 0.6, e.def.radius * 2.2, e.def.radius * 0.9);
      for (let i = 0; i < e.curse.stacks; i++) { g.fillStyle(RIVER, 1); g.fillCircle(e.x - (e.curse.stacks - 1) * 4 + i * 8, e.y + e.def.radius + 10, 2.5); }
    }
    if (e.wither) { g.fillStyle(GREY, 0.28 + 0.1 * Math.sin(now / 80 + e.x)); g.fillCircle(e.x, e.y, e.def.radius * 0.85); }
    if (e.sworn) {
      const y = e.y - e.def.radius - 22;
      g.lineStyle(1.5, RIVER, 0.9); g.strokeCircle(e.x, y, 6);
      g.lineBetween(e.x - 4, y, e.x + 4, y); g.lineBetween(e.x, y - 4, e.x, y + 4);
    }
  }
  for (const a of s.allies) {
    if (!a.alive || a.kind === 'fury') continue;
    if (a.hp < a.maxHp) {
      const w = a.radius * 2.2, x = a.x - w / 2, y = a.y - a.radius - 14;
      g.fillStyle(0x0f0b08, 0.8); g.fillRect(x - 1, y - 1, w + 2, 5);
      g.fillStyle(RIVER, 1); g.fillRect(x, y, w * Math.max(0, a.hp / a.maxHp), 3);
    }
  }
  if (s.player.drainWard > 0) { g.lineStyle(2.5, GREY, 0.5 + 0.2 * Math.sin(now / 120)); g.strokeCircle(s.player.x, s.player.y, 38); }
}

// ------------------------------------------------------------------ effects

function fade(s: GameScene, g: Phaser.GameObjects.Graphics, ms: number) {
  s.tweens.add({ targets: g, alpha: 0, duration: ms, onComplete: () => g.destroy() });
}

function ring(s: GameScene, x: number, y: number, r: number, color: number) {
  const c = s.add.circle(x, y, r * 0.3).setStrokeStyle(3, color, 0.9).setDepth(DEPTH.fx);
  s.tweens.add({ targets: c, radius: r, alpha: 0, duration: 380, onComplete: () => c.destroy() });
}

function lash(s: GameScene, x1: number, y1: number, x2: number, y2: number, color = 0xff8a7a) {
  const g = s.add.graphics().setDepth(DEPTH.fx).setBlendMode(Phaser.BlendModes.ADD);
  const mx = (x1 + x2) / 2 + (Math.random() - 0.5) * 40, my = (y1 + y2) / 2 + (Math.random() - 0.5) * 40;
  const curve = new Phaser.Curves.QuadraticBezier(new Phaser.Math.Vector2(x1, y1), new Phaser.Math.Vector2(mx, my), new Phaser.Math.Vector2(x2, y2));
  g.lineStyle(2.5, color, 0.9);
  curve.draw(g, 16);
  fade(s, g, 160);
}

/** A thin grey thread from what is drained to whoever drinks it. */
function drainLine(s: GameScene, x1: number, y1: number, x2: number, y2: number) {
  const g = s.add.graphics().setDepth(DEPTH.fx);
  g.lineStyle(3, GREY, 0.35); g.lineBetween(x1, y1, x2, y2);
  g.lineStyle(1.2, PALE, 0.8); g.lineBetween(x1, y1, x2, y2);
  fade(s, g, 260);
}

function scythe(s: GameScene, x: number, y: number) {
  const g = s.add.graphics().setDepth(DEPTH.fx);
  g.lineStyle(3, PALE, 0.9);
  g.beginPath(); g.arc(x, y, 30, -2.4, -0.6); g.strokePath();
  fade(s, g, 260);
}

/** For tests and the HUD: how many shades and other summons are up. */
export function allyCount(s: GameScene) { return s.allies.filter((a) => a.alive).length; }
