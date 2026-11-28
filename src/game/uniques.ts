import Phaser from 'phaser';
import { DEPTH, type DamageOpts, type Enemy, type GameScene } from './GameScene';
import { ignite, lightning } from './oracle';
import { curse, drainHeal } from './psychopomp';
import { addHound } from './huntress';

/**
 * The powers of the unique items added after the first set. Each hooks into a mechanic that every build has
 * (hits, critical hits, kills, blocks, dodge rolls, resource spent, summons, curses, burns) rather than into a
 * named skill, so they keep working when the skill trees change.
 *
 * GameScene calls these hooks; each one is cheap when the hero wears none of these uniques.
 */

const dist = (a: { x: number; y: number }, b: { x: number; y: number }) => Phaser.Math.Distance.Between(a.x, a.y, b.x, b.y);
const alive = (s: GameScene) => s.enemies.filter((e) => e.alive);

/** Per-hero state for the uniques that keep count of something. Reset on a new scene. */
export class UniqueState {
  /** Bracers of Heracles: hits landed toward the next quake. */
  hits = 0;
  /** Ring of Gyges: last time the hero was hit, and when the ring last fired. */
  lastHurt = 0;
  lastGyges = -99999;
  /** Golden Fleece: when it can save the hero again. */
  fleeceReady = 0;
  /** Helm of Darkness: when it can fire again, and whether the next hit is tripled. */
  hadesReady = 0;
  hadesStrike = false;
  /** Eye of Nemesis: when each marked enemy's mark runs out. */
  nemesis = new WeakMap<Enemy, number>();
  /** Crest of Hector: blocks stored. */
  crest = 0;
  /** Bracers of Ares: Valor spent toward the next frenzy, and seconds of frenzy left. */
  aresSpent = 0;
  frenzy = 0;
  /** Lyre of Apollo: skills cast toward the next echo. */
  lyre = 0;
  /** Robe of the Pythia: when the light can burst again. */
  pythiaReady = 0;
  /** Ring of Cassandra: damage stored on each doomed enemy. */
  doom: { e: Enemy; sum: number; t: number }[] = [];
  doomOf = new WeakMap<Enemy, { e: Enemy; sum: number; t: number }>();
  /** Quiver of Apollo: when the hero last landed a hit. */
  lastHit = 0;
  /** Ring of Actaeon: kills toward the next hound. */
  kills = 0;
}

function proc(s: GameScene, e: Enemy, dmg: number, from: { x: number; y: number }, extra: DamageOpts = {}) {
  s.damageEnemy(e, dmg, Math.atan2(e.y - from.y, e.x - from.x), { proc: true, ...extra });
}

function burst(s: GameScene, x: number, y: number, r: number, color: number) {
  const c = s.add.circle(x, y, r * 0.3).setStrokeStyle(4, color, 0.9).setDepth(DEPTH.fx);
  s.tweens.add({ targets: c, radius: r, alpha: 0, duration: 380, onComplete: () => c.destroy() });
}

/** Damage around a point, from a unique's power. Never sets off other on-hit powers. */
function nova(s: GameScene, x: number, y: number, r: number, dmg: number, color: number, extra: DamageOpts = {}, knock = 0) {
  burst(s, x, y, r, color);
  for (const e of alive(s)) {
    if (dist(e, { x, y }) > r + e.def.radius) continue;
    const a = Math.atan2(e.y - y, e.x - x);
    proc(s, e, dmg, { x, y }, { ...extra, knock: knock ? { x: Math.cos(a) * knock, y: Math.sin(a) * knock } : undefined });
  }
}

// ------------------------------------------------------------------ dealing damage

/** Multiplier on a hit before the critical roll, and whether a power makes it critical. */
export function uniqueDamageMult(s: GameScene, e: Enemy, opts: DamageOpts): { mult: number; crit: boolean } {
  const p = s.player;
  const u = s.uq;
  const now = s.time.now;
  let mult = 1, crit = false;
  const direct = !opts.dot && !opts.proc;
  if (p.hasUnique('signetMidas')) mult *= 1 + Math.min(0.4, Math.floor(p.obols / 100) * 0.01);
  if ((u.nemesis.get(e) ?? 0) > now) mult *= 1.5;
  if (p.hasUnique('pelianAsh') && e.hp < e.maxHp * 0.35) mult *= 1.8;
  if (u.frenzy > 0) mult *= 1.3;
  if (p.hasUnique('aegisMedusa') && e.stun > 0) mult *= 1.4;
  if (p.hasUnique('robePythia') && p.valor > 80) mult *= 1.2;
  if (p.hasUnique('wandMorpheus') && drowsy(s, e)) mult *= 1.2;
  if (direct) {
    if (p.hasUnique('ringGyges') && now - u.lastHurt >= 3000 && now - u.lastGyges >= 3000) {
      u.lastGyges = now;
      mult *= 2;
      crit = true;
      s.floatText(p.x, p.y - 56, 'Unseen', '#d6cfe8', 15);
    }
    if (u.hadesStrike) { u.hadesStrike = false; mult *= 3; }
    if (p.hasUnique('quiverApollo')) {
      const secs = (now - u.lastHit) / 1000;
      mult *= 1 + Math.min(1.5, Math.floor(secs) * 0.3);
    }
    if (p.hasUnique('bracersCallisto') && dist(e, p) > 350) crit = true;
  }
  return { mult, crit };
}

/** After a hit has landed (its damage already taken off). */
export function uniqueOnHit(s: GameScene, e: Enemy, dmg: number, crit: boolean, opts: DamageOpts) {
  const p = s.player;
  const u = s.uq;
  if (opts.burn && p.hasUnique('staffAsclepius')) s.heal(dmg * 0.2);
  if (opts.dot || opts.proc) return;
  u.lastHit = s.time.now;
  if (crit && p.hasUnique('ringPrometheus') && e.alive) ignite(s, e, dmg * 0.6, 3);
  if (crit && p.hasUnique('bowHeracles') && e.alive) {
    // Hydra venom: each critical adds its own dose to whatever is already in the wound.
    const per = (dmg * 0.8) / 8;
    e.bleed = e.bleed ? { dmg: e.bleed.dmg + per, ticks: 8, timer: e.bleed.timer } : { dmg: per, ticks: 8, timer: 0.5 };
  }
  if (p.hasUnique('ringCassandra') && e.alive) {
    let d = u.doomOf.get(e);
    if (!d) { d = { e, sum: 0, t: 3 }; u.doomOf.set(e, d); u.doom.push(d); }
    d.sum += dmg;
  }
  if (p.hasUnique('ringOrpheus') && !s.allies.some((a) => a.alive)) {
    if (e.alive) curse(s, e, 1);
    drainHeal(s, dmg * 0.05);
  }
  if (p.hasUnique('bracersHeracles') && ++u.hits >= 10) {
    u.hits = 0;
    s.cameras.main.shake(120, 0.004);
    nova(s, p.x, p.y, 150, p.stats.weaponDamage * 2.5, 0xe0b454, {}, 280);
  }
  if (p.hasUnique('crestHector') && u.crest >= 5) {
    u.crest = 0;
    s.floatText(p.x, p.y - 60, 'Hector stands', '#d6a24e', 18);
    nova(s, p.x, p.y, 170, p.stats.weaponDamage * 4, 0xd6a24e, {}, 220);
  }
}

/** Wreath of Lethe: curses stack this high. */
export function curseCap(s: GameScene) {
  return s.player.hasUnique('wreathLethe') ? 10 : 5;
}

/** Called once a curse reaches its cap. */
export function onCurseFull(s: GameScene, e: Enemy) {
  if (!s.player.hasUnique('wreathLethe') || !e.curse) return;
  e.curse = null;
  s.floatText(e.x, e.y - 36, 'Forgotten', '#9fd8cf', 17);
  burst(s, e.x, e.y, 70, 0x7cc4ae);
  proc(s, e, s.player.stats.weaponDamage * 4, s.player);
}

export function uniqueOnKill(s: GameScene, e: Enemy) {
  const p = s.player;
  const u = s.uq;
  if ((u.nemesis.get(e) ?? 0) > s.time.now) { s.heal(p.stats.maxHealth * 0.08); u.nemesis.delete(e); }
  if (p.hasUnique('pelianAsh')) s.gainValor(10);
  if (p.hasUnique('staffAsclepius') && e.burn) {
    const b = e.burn;
    for (const o of alive(s)) {
      if (o === e || dist(o, e) > 160) continue;
      if (!o.burn || o.burn.dmg < b.dmg) o.burn = { dmg: b.dmg, ticks: Math.max(4, b.ticks), timer: 0.5 };
    }
    burst(s, e.x, e.y, 160, 0xff8a3c);
  }
  if (p.hasUnique('ringActaeon') && ++u.kills >= 5) {
    u.kills = 0;
    addHound(s, p.x + 30, p.y + 20, p.stats.weaponDamage * 1.1);
    s.floatText(p.x, p.y - 56, 'A hound of Artemis', '#c9d2ea', 15);
  }
}

/** Signet of Midas: more obols from every purse. */
export function obolMult(s: GameScene) {
  return s.player.hasUnique('signetMidas') ? 1.3 : 1;
}

// ------------------------------------------------------------------ taking damage

/** Extra block chance on top of the usual cap. */
export function uniqueBlockBonus(s: GameScene) {
  const p = s.player;
  if (!p.hasUnique('greavesPhalanx')) return 0;
  const near = alive(s).filter((e) => dist(e, p) < 200).length;
  return Math.min(0.24, near * 0.04);
}

/** A chance to slip a hit entirely. */
export function uniqueEvades(s: GameScene) {
  const p = s.player;
  if (!p.hasUnique('antlersHind') || !p.moving || Math.random() >= 0.2) return false;
  s.floatText(p.x, p.y - 44, 'Slipped', '#c9d2ea', 16);
  return true;
}

/** Multiplier on damage the hero takes after armour. */
export function uniqueTakenMult(s: GameScene, source?: Enemy) {
  const p = s.player;
  let m = 1;
  if (p.hasUnique('greavesAchilles')) {
    m *= 0.7;
    if (source) {
      const toSource = Math.atan2(source.y - p.y, source.x - p.x);
      if (Math.abs(Phaser.Math.Angle.Wrap(toSource - p.facing)) > Phaser.Math.DegToRad(120)) {
        m *= 1.5;
        s.floatText(p.x, p.y - 56, 'The heel', '#e0573a', 14);
      }
    }
  }
  if (p.hasUnique('thoraxAjax') && !p.moving) m *= 0.7;
  if (p.hasUnique('robePythia') && p.valor > 80) m *= 0.75;
  return m;
}

/** After the hero loses health to a hit. */
export function uniqueOnHurt(s: GameScene, source?: Enemy) {
  const p = s.player;
  const u = s.uq;
  u.lastHurt = s.time.now;
  if (source?.alive && p.hasUnique('eyeNemesis')) {
    if ((u.nemesis.get(source) ?? 0) < s.time.now) s.floatText(source.x, source.y - 40, 'Marked', '#e07a55', 14);
    u.nemesis.set(source, s.time.now + 6000);
  }
  if (p.hasUnique('fleeceColchis') && p.health < p.stats.maxHealth * 0.3 && s.time.now >= u.fleeceReady) {
    u.fleeceReady = s.time.now + 60000;
    p.health = Math.max(p.health, p.stats.maxHealth * 0.6);
    p.invuln = Math.max(p.invuln, 1.5);
    burst(s, p.x, p.y, 120, 0xf0d189);
    s.floatText(p.x, p.y - 64, 'The Fleece shelters you', '#f0d189', 18);
  }
}

export function uniqueOnBlock(s: GameScene, source?: Enemy) {
  const p = s.player;
  const u = s.uq;
  if (p.hasUnique('crestHector') && u.crest < 5) {
    u.crest++;
    if (u.crest === 5) s.floatText(p.x, p.y - 60, 'The crest is charged', '#d6a24e', 15);
  }
  if (p.hasUnique('thoraxAjax')) s.heal(p.stats.maxHealth * 0.03);
  if (p.hasUnique('aegisMedusa') && source?.alive && !source.boss && dist(source, p) < 220) {
    source.stun = Math.max(source.stun, 2);
    source.state = 'recover';
    source.timer = 0.2;
    s.floatText(source.x, source.y - 36, 'Stone', '#b9b2a4', 15);
  }
}

// ------------------------------------------------------------------ dodging, casting, moving

/** Talaria: dodge roll distance and recharge multipliers. */
export function dodgeDistance(s: GameScene) { return s.player.hasUnique('talaria') ? 1.6 : 1; }
export function dodgeRecharge(s: GameScene) { return s.player.hasUnique('talaria') ? 0.6 : 1; }

export function uniqueOnDodge(s: GameScene) {
  const p = s.player;
  const u = s.uq;
  if (p.hasUnique('helmHades') && s.time.now >= u.hadesReady) {
    u.hadesReady = s.time.now + 8000;
    u.hadesStrike = true;
    p.invuln = Math.max(p.invuln, 1.5);
    p.container.setAlpha(0.35);
    s.time.delayedCall(1500, () => { if (!p.dead) p.container.setAlpha(1); });
    s.floatText(p.x, p.y - 56, 'Into darkness', '#bfb6d8', 15);
  }
  if (p.hasUnique('sandalsIris')) {
    const near = alive(s).filter((e) => dist(e, p) < 380).sort((a, b) => dist(a, p) - dist(b, p)).slice(0, 5);
    for (const e of near) {
      lightning(s, p.x, p.y, e.x, e.y);
      proc(s, e, p.stats.weaponDamage, p, { lightning: true });
    }
  }
}

/** Every skill cast, after its cost is paid. `basic` is the hero's basic attack; `echo` is a free repeat. */
export function uniqueOnCast(s: GameScene, cost: number, basic: boolean, echo: boolean): boolean {
  const p = s.player;
  const u = s.uq;
  const before = p.valor + cost;
  if (cost > 0 && p.hasUnique('bracersAres')) {
    u.aresSpent += cost;
    if (u.aresSpent >= 50) {
      u.aresSpent -= 50;
      if (u.frenzy <= 0) s.floatText(p.x, p.y - 60, 'Frenzy', '#e0573a', 18);
      u.frenzy = 5;
    }
  }
  if (p.hasUnique('robePythia') && before > 80 && s.time.now >= u.pythiaReady && !echo) {
    u.pythiaReady = s.time.now + 3000;
    nova(s, p.x, p.y, 150, p.stats.weaponDamage * 2, 0xfff0b0, { burn: false });
  }
  // Lyre of Apollo: say whether this cast should play again.
  if (!basic && !echo && p.hasUnique('lyreApollo') && ++u.lyre >= 3) {
    u.lyre = 0;
    return true;
  }
  return false;
}

/** Bracers of Ares: attack speed during a frenzy. */
export function uniqueAttackSpeed(s: GameScene) { return s.uq.frenzy > 0 ? 0.3 : 0; }

/** Antlers of the Ceryneian Hind: faster with enemies close. */
export function uniqueMoveMult(s: GameScene) {
  const p = s.player;
  if (!p.hasUnique('antlersHind')) return 1;
  return 1 + Math.min(0.24, alive(s).filter((e) => dist(e, p) < 260).length * 0.04);
}

// ------------------------------------------------------------------ summons

function drowsy(s: GameScene, e: Enemy) {
  return s.allies.some((a) => a.alive && dist(a, e) < 130);
}

/** Wand of Morpheus: enemies near summons act slower. */
export function uniqueEnemyTimeScale(s: GameScene, e: Enemy) {
  return s.player.hasUnique('wandMorpheus') && drowsy(s, e) ? 0.65 : 1;
}

export function summonDamageMult(s: GameScene) {
  return s.player.hasUnique('bracersErebus') ? 1.2 : 1;
}

/** A summon struck an enemy for this much. */
export function onSummonHit(s: GameScene, dmg: number) {
  if (s.player.hasUnique('bracersErebus')) drainHeal(s, dmg * 0.15);
}

/** A summon died or faded at this spot. */
export function onSummonGone(s: GameScene, x: number, y: number) {
  const p = s.player;
  if (!p.hasUnique('lanternFerryman') || p.dead) return;
  const r = 110;
  burst(s, x, y, r, 0x7cc4ae);
  for (const e of alive(s)) {
    if (dist(e, { x, y }) > r + e.def.radius) continue;
    proc(s, e, p.stats.weaponDamage * 1.8, { x, y });
    if (e.alive) curse(s, e, 2);
  }
}

// ------------------------------------------------------------------ every frame

export function updateUniques(s: GameScene, dt: number) {
  const p = s.player;
  const u = s.uq;
  u.frenzy = Math.max(0, u.frenzy - dt);
  // Ring of Cassandra: doom falls 3 seconds after the first hit.
  if (u.doom.length) {
    for (const d of u.doom) {
      d.t -= dt;
      if (d.t > 0) continue;
      u.doomOf.delete(d.e);
      if (d.e.alive && d.sum > 0) {
        s.floatText(d.e.x, d.e.y - 40, 'Doom', '#bfa6ff', 15);
        proc(s, d.e, d.sum * 0.4, p, { dot: true });
      }
    }
    u.doom = u.doom.filter((d) => d.t > 0);
  }
  // Talaria: cut whatever the dodge roll passes through.
  const dash = p.dash;
  if (dash && dash.kind === 'dodge' && p.hasUnique('talaria')) {
    for (const e of alive(s)) {
      if (dash.hit.has(e) || dist(e, p) > e.def.radius + p.radius + 10) continue;
      dash.hit.add(e);
      proc(s, e, p.stats.weaponDamage * 1.2, p);
    }
  }
}

/** Drawn each frame: small reminders of what a unique has ready. */
export function drawUniques(s: GameScene, g: Phaser.GameObjects.Graphics) {
  const p = s.player;
  const u = s.uq;
  if (p.dead) return;
  if (u.frenzy > 0) { g.lineStyle(3, 0xe0573a, 0.6); g.strokeCircle(p.x, p.y, 34); }
  if (u.hadesStrike) { g.lineStyle(2, 0xbfb6d8, 0.7); g.strokeCircle(p.x, p.y, 30); }
  if (p.hasUnique('crestHector') && u.crest > 0) {
    for (let i = 0; i < u.crest; i++) {
      const a = -Math.PI / 2 + (i - 2) * 0.35;
      g.fillStyle(0xd6a24e, u.crest >= 5 ? 1 : 0.7);
      g.fillCircle(p.x + Math.cos(a) * 40, p.y + Math.sin(a) * 40, 4);
    }
  }
  const now = s.time.now;
  if (p.hasUnique('eyeNemesis')) {
    for (const e of s.enemies) {
      if (!e.alive || (u.nemesis.get(e) ?? 0) <= now) continue;
      g.lineStyle(2, 0xe07a55, 0.8);
      g.strokeCircle(e.x, e.y, e.def.radius + 10);
    }
  }
}
