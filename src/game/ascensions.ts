import Phaser from 'phaser';
import { ART_RES } from '../data/art';
import { rankScale, type SkillId } from '../data/skills';
import { DEPTH, type DamageOpts, type Enemy, type GameScene } from './GameScene';
import { lightning } from './oracle';
import { curse, raiseShades } from './psychopomp';
import { markQuarry } from './huntress';

// What the ascension archetypes do in play (their data is in src/data/ascensions.ts). GameScene calls the hooks at
// the bottom of this file; everything here does nothing unless the hero has taken up the matching archetype.

const BRONZE = 0xc89344;
const PHANTOM = 0x8fb4ff;
const SERPENT = 0x9fd36a;
const OAK = 0x6d8a4a;
const BOLT = 0xbfe3ff;
const TORCH = 0xff9a4a;
const MOON = 0xe6eeff;

interface Phantom { x: number; y: number; life: number; atk: number; sprite: Phaser.GameObjects.Image }
interface Oak { x: number; y: number; life: number; t: number }
interface Torch { x: number; y: number; life: number; t: number; follow: boolean }
interface Moonbeam { x: number; y: number; r: number; t: number; dmg: number }

interface AscState {
  g: Phaser.GameObjects.Graphics;
  phantoms: Phantom[];
  oaks: Oak[];
  torches: Torch[];
  beams: Moonbeam[];
  /** Venom stacks on each enemy (Python-Slayer lets them reach 3). */
  venom: WeakMap<Enemy, number>;
  /** Which charge is running, for the hits along its path and what happens when it ends. */
  dash: { id: SkillId; dmg: number; killed: boolean } | null;
  /** Restless Dead: seconds before another cursed death can rise. */
  riseCd: number;
  /** Set while a phantom strikes, so Athena's Wisdom only lowers the hero's own hits. */
  phantomHit: boolean;
}

const states = new WeakMap<GameScene, AscState>();

function state(s: GameScene): AscState {
  let st = states.get(s);
  if (!st) {
    st = {
      g: s.add.graphics().setDepth(DEPTH.pools + 1), phantoms: [], oaks: [], torches: [], beams: [],
      venom: new WeakMap(), dash: null, riseCd: 0, phantomHit: false,
    };
    states.set(s, st);
  }
  return st;
}

const asc = (s: GameScene) => s.player.ascension;
const dist = (a: { x: number; y: number }, b: { x: number; y: number }) => Phaser.Math.Distance.Between(a.x, a.y, b.x, b.y);
const alive = (s: GameScene) => s.enemies.filter((e) => e.alive);

function nearest(s: GameScene, x: number, y: number, reach: number, exclude?: Set<Enemy>) {
  let best: Enemy | null = null, bestD = reach;
  for (const e of alive(s)) {
    if (exclude?.has(e)) continue;
    const d = Phaser.Math.Distance.Between(x, y, e.x, e.y) - e.def.radius;
    if (d < bestD) { bestD = d; best = e; }
  }
  return best;
}

/** The cursor, kept within reach of the hero. */
function aimPoint(s: GameScene, reach: number) {
  const p = s.player;
  const w = s.worldPointer();
  const d = Math.hypot(w.x - p.x, w.y - p.y);
  if (d <= reach) return { x: w.x, y: w.y };
  return { x: p.x + ((w.x - p.x) / d) * reach, y: p.y + ((w.y - p.y) / d) * reach };
}

function ring(s: GameScene, x: number, y: number, r: number, color: number, width = 3) {
  const c = s.add.circle(x, y, r * 0.3).setStrokeStyle(width, color, 0.9).setDepth(DEPTH.fx);
  s.tweens.add({ targets: c, radius: r, alpha: 0, duration: 380, onComplete: () => c.destroy() });
}

// ------------------------------------------------------------------ Myrmidon

export function wrathMax(s: GameScene) { return 10 + 3 * s.sr('undyingWrath'); }

function addWrath(s: GameScene, n = 1) {
  const p = s.player;
  if (asc(s) !== 'myrmidon') return;
  const before = p.wrath;
  p.wrath = Math.min(wrathMax(s), p.wrath + n);
  p.wrathT = 6 + 2 * s.sr('undyingWrath');
  if (before < wrathMax(s) && p.wrath >= wrathMax(s)) s.floatText(p.x, p.y - 64, 'Full Wrath', '#ff9a80', 18);
}

// ------------------------------------------------------------------ Pythia

function applyVenom(s: GameScene, e: Enemy, strength = 1) {
  if (!e.alive) return;
  const st = state(s);
  const cap = s.sr('pythonSlayer') ? 3 : 1;
  const stacks = e.bleed && st.venom.has(e) ? Math.min(cap, (st.venom.get(e) ?? 1) + 1) : 1;
  st.venom.set(e, stacks);
  const total = s.player.stats.weaponDamage * 0.3 * strength * (1 + 0.2 * s.sr('serpentBlood')) * stacks;
  const per = total / 6;
  // Venom rides on the bleed timer: each hit starts it over at the current stack count.
  e.bleed = { dmg: per, ticks: 6, timer: 0.5 };
}

function poisoned(s: GameScene, e: Enemy) { return !!e.bleed && state(s).venom.has(e); }

// ------------------------------------------------------------------ casting

/** The signature skills. `dmg` is weapon damage times the skill's multiplier at its rank. */
export function castAscension(s: GameScene, id: SkillId, angle: number, dmg: number, rank: number) {
  const p = s.player;
  const st = state(s);
  switch (id) {
    case 'achillesCharge':
    case 'penthesileaCharge': {
      const range = id === 'achillesCharge' ? 280 : 240;
      const t = 0.26;
      p.dash = { vx: Math.cos(angle) * (range / t), vy: Math.sin(angle) * (range / t), t, kind: 'asc', hit: new Set(), trailTimer: 0 };
      p.invuln = Math.max(p.invuln, t);
      st.dash = { id, dmg, killed: false };
      s.clearOrders();
      break;
    }
    case 'formPhalanx': {
      for (const ph of st.phantoms) fadePhantom(s, ph);
      st.phantoms = [];
      const n = s.sr('athenaWisdom') ? 4 : 3;
      const life = s.sr('athenaWisdom') ? Infinity : 12 + (rank - 1);
      const cx = p.x + Math.cos(angle) * 80, cy = p.y + Math.sin(angle) * 80;
      const side = angle + Math.PI / 2;
      for (let i = 0; i < n; i++) {
        const off = (i - (n - 1) / 2) * 56;
        const x = cx + Math.cos(side) * off, y = cy + Math.sin(side) * off;
        const sprite = s.add.image(x, y, 'bone-hoplite').setScale(1.1 / ART_RES).setDepth(DEPTH.enemies).setTintFill(PHANTOM).setAlpha(0)
          .setRotation(angle + Math.PI / 2);
        s.tweens.add({ targets: sprite, alpha: 0.55, duration: 300 });
        st.phantoms.push({ x, y, life, atk: 0.3 + i * 0.15, sprite });
        ring(s, x, y, 46, PHANTOM);
      }
      s.floatText(p.x, p.y - 64, 'Form the line!', '#bfd4ff', 18);
      break;
    }
    case 'pythonCoil': {
      const r = 230;
      ring(s, p.x, p.y, r, SERPENT, 6);
      s.time.delayedCall(90, () => ring(s, p.x, p.y, r * 0.8, TORCH, 4));
      for (const e of alive(s)) {
        if (dist(e, p) > r + e.def.radius) continue;
        const a = Math.atan2(e.y - p.y, e.x - p.x);
        s.damageEnemy(e, dmg, a, { stun: s.up('pythonCoil', 0) ? 1.5 : undefined });
        applyVenom(s, e, 3);
      }
      if (s.up('pythonCoil', 1)) s.heal(p.stats.maxHealth * 0.1);
      break;
    }
    case 'oakDodona': {
      const at = aimPoint(s, 420);
      const max = s.up('oakDodona', 0) ? 2 : 1;
      while (st.oaks.length >= max) st.oaks.shift();
      st.oaks.push({ x: at.x, y: at.y, life: 10 + 3 * s.sr('deepRoots'), t: 0.3 });
      ring(s, at.x, at.y, 90, OAK, 5);
      lightning(s, at.x, at.y - 260, at.x, at.y - 30, BOLT);
      break;
    }
    case 'gentleDeath': {
      const arc = s.up('gentleDeath', 1) ? 360 : 200;
      const threshold = 0.15 + 0.03 * s.sr('sleepsBrother');
      s.arcFlash(p.x, p.y, angle, 150, arc, 0xd8d2c4);
      let killed = 0;
      s.hitArc(p.x, p.y, angle, 150, arc, dmg, {
        mult: (e) => (e.boss ? 3 : 1),
        onHit: (e) => {
          s.heal(p.stats.maxHealth * 0.03);
          if (!e.alive) { killed++; return; }
          if (!e.boss && e.hp / e.maxHp < threshold) {
            s.floatText(e.x, e.y - 40, 'Reaped', '#d8d2c4', 18);
            s.killEnemy(e);
            killed++;
          }
        },
      });
      if (killed && s.up('gentleDeath', 0)) p.cooldowns.gentleDeath = 0;
      break;
    }
    case 'crossroads': {
      const follow = s.up('crossroads', 1);
      const at = follow ? { x: p.x, y: p.y } : aimPoint(s, 420);
      st.torches = [{ x: at.x, y: at.y, life: 8, t: 0.2, follow }];
      ring(s, at.x, at.y, 170, TORCH, 4);
      break;
    }
    case 'moonfall': {
      const at = aimPoint(s, 520);
      const r = 140 * (s.up('moonfall', 0) ? 1.5 : 1);
      st.beams.push({ x: at.x, y: at.y, r, t: 0.6, dmg: dmg * (1 + 0.2 * s.sr('endymion')) });
      break;
    }
  }
}

/** A charge runs into an enemy. */
export function ascDashHit(s: GameScene, e: Enemy, angle: number) {
  const st = state(s);
  if (!st.dash) return;
  s.damageEnemy(e, st.dash.dmg, angle, { knock: { x: Math.cos(angle) * 260, y: Math.sin(angle) * 260 } });
  if (st.dash.id === 'achillesCharge') addWrath(s);
  if (!e.alive) st.dash.killed = true;
}

export function ascDashEnd(s: GameScene, angle: number) {
  const st = state(s);
  const d = st.dash;
  st.dash = null;
  if (!d) return;
  const p = s.player;
  const wd = p.stats.weaponDamage;
  if (d.id === 'achillesCharge') {
    if (d.killed && s.up('achillesCharge', 0)) p.cooldowns.achillesCharge = 0;
    if (s.up('achillesCharge', 1)) {
      ring(s, p.x, p.y, 150, 0xff9a80, 5);
      s.hitArc(p.x, p.y, 0, 140, 360, wd * 1.2, { knockback: 320 });
    }
  } else if (d.id === 'penthesileaCharge') {
    const rank = s.sr('penthesileaCharge');
    for (let i = -2; i <= 2; i++) {
      s.fireProjectile('arrow', p.x, p.y, angle + i * 0.14, 900, 520 / 900, 10, 'player', wd * 0.7 * rankScale(rank), false, 1);
    }
    if (s.up('penthesileaCharge', 0)) {
      s.arcFlash(p.x, p.y, angle, 130, 360, BRONZE);
      s.hitArc(p.x, p.y, angle, 130, 360, wd * 1.5);
    }
    if (s.up('penthesileaCharge', 1)) { p.amazonHaste = 4; s.floatText(p.x, p.y - 64, 'Themiscyra!', '#f0d189', 18); }
  }
}

function fadePhantom(s: GameScene, ph: Phantom) {
  s.tweens.add({ targets: ph.sprite, alpha: 0, duration: 300, onComplete: () => ph.sprite.destroy() });
}

// ------------------------------------------------------------------ hooks from GameScene

/** Lone Reaper forbids summons. Returns a reason when a skill can't be cast. */
export function ascForbids(s: GameScene, id: SkillId): string | null {
  if (s.sr('loneReaper') && (id === 'raiseShade' || id === 'shadeHoplite' || id === 'boundFury')) return 'The Lone Reaper raises no one.';
  return null;
}

export function ascDamageMult(s: GameScene, e: Enemy, opts: DamageOpts) {
  const p = s.player;
  const a = asc(s);
  if (!a) return 1;
  const st = state(s);
  let m = 1;
  switch (a) {
    case 'myrmidon':
      m *= 1 + 0.02 * p.wrath;
      if (s.sr('heelAchilles') && p.wrath >= wrathMax(s)) m *= 1.3;
      break;
    case 'strategos':
      if (st.phantomHit) break;
      m *= 1 + 0.03 * s.sr('warBanner') * st.phantoms.length;
      if (s.sr('athenaWisdom')) m *= 0.85;
      break;
    case 'pythia':
      if (s.sr('sibylsSight') && poisoned(s, e)) m *= 1 + 0.06 * s.sr('sibylsSight');
      break;
    case 'dodona':
      if (opts.lightning) m *= 1 + 0.06 * s.sr('zeusFavour');
      break;
    case 'reaper':
      if (e.hp / e.maxHp < 0.3) m *= 1.2;
      if (s.sr('loneReaper')) m *= 1.3;
      break;
    case 'torchbearer':
      if (e.curse && e.curse.stacks > 0) m *= 1 + 0.05 * s.sr('moonlessNight');
      break;
    case 'amazon': {
      const d = dist(e, p);
      if (d < 220) m *= 1.1 * (1 + 0.06 * s.sr('pointBlank')) * (s.sr('daughterAres') ? 1.25 : 1);
      else if (d > 350 && s.sr('daughterAres')) m *= 0.75;
      break;
    }
    case 'moonsworn':
      if (s.sr('eclipse')) m *= p.sinceHidden < 1 ? 1.5 : 0.9;
      break;
  }
  return m;
}

export function ascCritBonus(s: GameScene, e: Enemy) {
  if (asc(s) !== 'moonsworn') return 0;
  return e.quarry > 0 || s.player.sinceHidden < 1 ? 0.15 : 0;
}

/** After a hit lands: venom and echoing thunder. */
export function ascOnHit(s: GameScene, e: Enemy, dmg: number, opts: DamageOpts) {
  const a = asc(s);
  if (a === 'pythia' && !opts.dot && e.alive) applyVenom(s, e);
  if (a === 'dodona' && opts.lightning && !opts.proc && Math.random() < 0.2) {
    const o = nearest(s, e.x, e.y, 220, new Set([e]));
    if (o) {
      lightning(s, e.x, e.y, o.x, o.y, BOLT);
      s.damageEnemy(o, dmg * 0.6, Math.atan2(o.y - e.y, o.x - e.x), { proc: true, dot: true });
    }
  }
}

export function ascTakenMult(s: GameScene) {
  const p = s.player;
  const a = asc(s);
  if (!a) return 1;
  let m = 1;
  if (a === 'myrmidon') {
    m *= 1 - Math.min(0.4, 0.01 * s.sr('shieldAchilles') * p.wrath);
    if (s.sr('heelAchilles')) m *= 1.2;
  } else if (a === 'strategos') {
    if (state(s).phantoms.some((ph) => dist(ph, p) < 220)) m *= 0.9 * (s.up('formPhalanx', 1) ? 0.8 : 1);
  } else if (a === 'dodona') {
    if (s.sr('kingOfGods')) m *= 1.15;
  } else if (a === 'reaper') {
    m *= 1 - 0.06 * s.sr('mortalCoil');
  }
  return m;
}

export function ascOnKill(s: GameScene, e: Enemy) {
  const p = s.player;
  const a = asc(s);
  if (!a) return;
  if (a === 'myrmidon') addWrath(s);
  if (a === 'reaper' && s.sr('lastRites')) s.heal(p.stats.maxHealth * 0.02 * s.sr('lastRites'));
  if (a === 'amazon' && s.sr('bloodedBow')) s.heal(p.stats.maxHealth * 0.02 * s.sr('bloodedBow'));
  if (a === 'torchbearer' && e.curse && e.curse.stacks > 0 && !e.boss) {
    const st = state(s);
    if (st.riseCd <= 0 || s.sr('queenCrossroads')) {
      st.riseCd = 3;
      raiseShades(s, 1, e.x, e.y, 8 + 4 * s.sr('witchfire'));
      s.floatText(e.x, e.y - 34, 'Rises', '#ffb27a', 15);
    }
  }
}

/** Enemies near the phantom line or Hecate's torch (with Three Ways) move slower. */
export function ascSlow(s: GameScene, e: Enemy) {
  const a = asc(s);
  if (a === 'strategos' && state(s).phantoms.some((ph) => dist(ph, e) < 110 + e.def.radius)) return 0.65;
  if (a === 'torchbearer' && s.up('crossroads', 0) && state(s).torches.some((t) => dist(t, e) < 170)) return 0.65;
  return 1;
}

export function ascRegenMult(s: GameScene) {
  const p = s.player;
  let m = 1;
  if (s.sr('pythonSlayer')) m *= 0.8;
  if (asc(s) === 'dodona' && s.up('oakDodona', 1) && state(s).oaks.some((o) => dist(o, p) < 220)) m *= 1.5;
  return m;
}

export function ascAttackSpeed(s: GameScene) {
  const p = s.player;
  return (asc(s) === 'myrmidon' ? 0.02 * p.wrath : 0) + (p.amazonHaste > 0 ? 0.25 : 0);
}

const CD_PASSIVE: Partial<Record<SkillId, Parameters<GameScene['sr']>[0]>> = {
  formPhalanx: 'tactician', pythonCoil: 'tripodSmoke', crossroads: 'triformis', penthesileaCharge: 'queensFavor', moonfall: 'lunarTide',
};
export function ascCooldownMult(s: GameScene, id: SkillId) {
  const pass = CD_PASSIVE[id];
  return pass ? 1 - 0.15 * s.sr(pass) : 1;
}

/** Wrath decay, phantoms, oaks, torches and moonbeams. */
export function updateAscension(s: GameScene, dt: number) {
  const p = s.player;
  const a = asc(s);
  if (!a) return;
  const st = state(s);
  const wd = p.stats.weaponDamage;
  st.riseCd = Math.max(0, st.riseCd - dt);
  p.amazonHaste = Math.max(0, p.amazonHaste - dt);
  p.sinceHidden = p.veil > 0 ? 0 : p.sinceHidden + dt;
  if (p.wrath > 0) {
    p.wrathT -= dt;
    if (p.wrathT <= 0) { p.wrath = 0; p.invalidate(); }
  }

  // Phantom spearmen.
  for (const ph of st.phantoms) {
    ph.life -= dt;
    ph.atk -= dt;
    if (ph.atk > 0) continue;
    const reach = 130 * (s.up('formPhalanx', 0) ? 1.6 : 1);
    const e = nearest(s, ph.x, ph.y, reach);
    if (!e) { ph.atk = 0.2; continue; }
    ph.atk = 1;
    const ang = Math.atan2(e.y - ph.y, e.x - ph.x);
    ph.sprite.setRotation(ang + Math.PI / 2);
    s.tweens.add({ targets: ph.sprite, x: ph.x + Math.cos(ang) * 14, y: ph.y + Math.sin(ang) * 14, duration: 80, yoyo: true });
    s.arcFlash(ph.x, ph.y, ang, reach, 30, PHANTOM);
    const rank = Math.max(1, s.sr('formPhalanx'));
    st.phantomHit = true;
    s.damageEnemy(e, wd * 0.6 * rankScale(rank) * (1 + 0.2 * s.sr('drillmaster')) * (s.up('formPhalanx', 0) ? 1.3 : 1), ang);
    st.phantomHit = false;
  }
  for (const ph of st.phantoms) if (ph.life <= 0) fadePhantom(s, ph);
  st.phantoms = st.phantoms.filter((ph) => ph.life > 0);

  // Oaks of Dodona.
  for (const o of st.oaks) {
    o.life -= dt;
    o.t -= dt;
    if (o.t > 0) continue;
    const e = nearest(s, o.x, o.y, 320);
    if (!e) { o.t = 0.2; continue; }
    o.t = 0.8 / (1 + 0.15 * s.sr('thunderOak'));
    const dmg = wd * 0.9 * rankScale(Math.max(1, s.sr('oakDodona'))) * (1 + 0.15 * s.sr('oakHeart'));
    const hit = new Set<Enemy>([e]);
    let from = { x: o.x, y: o.y - 40 }, cur: Enemy | null = e;
    for (let jumps = s.sr('kingOfGods') ? 3 : 1; jumps > 0 && cur; jumps--) {
      lightning(s, from.x, from.y, cur.x, cur.y, BOLT);
      s.damageEnemy(cur, dmg, Math.atan2(cur.y - from.y, cur.x - from.x), { lightning: true });
      from = { x: cur.x, y: cur.y };
      cur = nearest(s, cur.x, cur.y, 220, hit);
      if (cur) hit.add(cur);
    }
  }
  st.oaks = st.oaks.filter((o) => o.life > 0);

  // Hecate's torch.
  for (const t of st.torches) {
    t.life -= dt;
    if (t.follow) { t.x = p.x; t.y = p.y; }
    t.t -= dt;
    if (t.t > 0) continue;
    t.t = 1;
    const dmg = wd * 0.35 * rankScale(Math.max(1, s.sr('crossroads'))) * (1 + 0.2 * s.sr('torchlight'));
    for (const e of alive(s)) {
      if (dist(e, t) > 170 + e.def.radius) continue;
      curse(s, e, 1);
      s.damageEnemy(e, dmg, Math.atan2(e.y - t.y, e.x - t.x), { dot: true, burn: true });
    }
    ring(s, t.x, t.y, 170, TORCH, 2);
  }
  st.torches = st.torches.filter((t) => t.life > 0);

  // Moonbeams waiting to fall.
  for (const b of st.beams) {
    b.t -= dt;
    if (b.t > 0) continue;
    ring(s, b.x, b.y, b.r, MOON, 6);
    const flash = s.add.rectangle(b.x, b.y - 300, 46, 600, MOON, 0.5).setDepth(DEPTH.fx).setBlendMode(Phaser.BlendModes.ADD);
    s.tweens.add({ targets: flash, alpha: 0, scaleX: 2.2, duration: 380, onComplete: () => flash.destroy() });
    for (const e of alive(s)) {
      if (dist(e, b) > b.r + e.def.radius) continue;
      s.damageEnemy(e, b.dmg, Math.atan2(e.y - b.y, e.x - b.x));
      if (e.alive) markQuarry(s, e);
    }
    p.veil = Math.max(p.veil, s.up('moonfall', 1) ? 4 : 1.5);
    p.veilStrike = true;
  }
  st.beams = st.beams.filter((b) => b.t > 0);

  draw(s, st);
}

function draw(s: GameScene, st: AscState) {
  const g = st.g;
  g.clear();
  const p = s.player;
  const now = s.time.now / 1000;
  for (const o of st.oaks) {
    const fade = Math.min(1, o.life);
    g.fillStyle(0x000000, 0.25 * fade); g.fillEllipse(o.x + 6, o.y + 10, 90, 40);
    g.fillStyle(0x5a3b22, fade); g.fillRect(o.x - 7, o.y - 34, 14, 40);
    g.fillStyle(OAK, 0.95 * fade);
    for (const [dx, dy, r] of [[0, -58, 30], [-24, -44, 22], [24, -44, 22], [-12, -74, 18], [14, -76, 18]]) g.fillCircle(o.x + dx, o.y + dy, r);
    g.lineStyle(1.5, BOLT, 0.25 + 0.15 * Math.sin(now * 6)); g.strokeCircle(o.x, o.y, 320);
  }
  for (const t of st.torches) {
    const fade = Math.min(1, t.life);
    g.fillStyle(TORCH, 0.06 * fade); g.fillCircle(t.x, t.y, 170);
    g.lineStyle(2, TORCH, 0.45 * fade); g.strokeCircle(t.x, t.y, 170);
    g.fillStyle(0x000000, 0.25 * fade); g.fillEllipse(t.x + 4, t.y + 6, 40, 16);
    g.fillStyle(0x3a2a1c, fade); g.fillRect(t.x - 4, t.y - 52, 8, 56);
    for (let i = 0; i < 3; i++) {
      // Three heads of the triple torch, turning slowly.
      const a = (i / 3) * Math.PI * 2 + now * 0.8;
      const fx = t.x + Math.cos(a) * 20, fy = t.y - 56 + Math.sin(a) * 8;
      g.lineStyle(3, 0x3a2a1c, fade); g.lineBetween(t.x, t.y - 50, fx, fy + 4);
      g.fillStyle(TORCH, 0.35 * fade); g.fillCircle(fx, fy - 4, 18);
      g.fillStyle(TORCH, 0.95 * fade); g.fillCircle(fx, fy - 4, 10 + Math.sin(now * 12 + i) * 2);
      g.fillStyle(0xfff0b0, fade); g.fillCircle(fx, fy - 2, 4.5);
    }
  }
  for (const ph of st.phantoms) {
    g.lineStyle(2, PHANTOM, 0.6); g.strokeCircle(ph.x, ph.y, 30);
    g.fillStyle(PHANTOM, 0.07); g.fillCircle(ph.x, ph.y, 110);
  }
  for (const b of st.beams) {
    g.lineStyle(2, MOON, 0.8); g.strokeCircle(b.x, b.y, b.r);
    g.fillStyle(MOON, 0.15 + 0.25 * (1 - b.t / 0.6)); g.fillCircle(b.x, b.y, b.r * (1 - b.t / 0.6));
  }
  if (asc(s) === 'myrmidon' && p.wrath > 0) {
    const full = p.wrath >= wrathMax(s);
    g.lineStyle(full ? 4 : 2, 0xff6a4a, full ? 0.8 : 0.35 + 0.04 * p.wrath);
    g.strokeCircle(p.x, p.y, 34 + Math.sin(now * 8) * 2);
  }
}
