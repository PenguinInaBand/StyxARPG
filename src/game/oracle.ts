import Phaser from 'phaser';
import { SKILL_BY_ID, rankScale, type SkillId } from '../data/skills';
import { log } from '../logger';
import { DEPTH, type DamageOpts, type Enemy, type GameScene } from './GameScene';

// The Oracle's skills: Sunfire (burning light), Storm (lightning) and Fate (marks, threads and time).
// GameScene handles the shared parts (projectiles, damage, enemies); this file holds what only the Oracle does.

/** A patch of ground with an effect: Corona around the Oracle, a storm cloud, slowed time or burning ground. */
export interface Zone {
  kind: 'thunder' | 'slow' | 'fire';
  x: number;
  y: number;
  r: number;
  life: number;
  tick: number;
  dmg?: number;
  every?: number;
  /** Thunderhead with Following Storm stays over the Oracle. */
  follow?: boolean;
  total?: number;
}

/** Enemies bound by Thread of Fate. */
export interface Tether { members: Enemy[]; t: number; share: number }

const SUN = 0xffc861;
const BOLT = 0xbfe3ff;
const FATE = 0xd9d4ff;

const alive = (s: GameScene) => s.enemies.filter((e) => e.alive);
const dist = (a: { x: number; y: number }, b: { x: number; y: number }) => Phaser.Math.Distance.Between(a.x, a.y, b.x, b.y);
/** Area bonus from Wide Sight. */
const sight = (s: GameScene) => 1 + 0.1 * s.sr('wideSight');

function nearestTo(s: GameScene, x: number, y: number, maxFromHero: number, exclude?: Set<Enemy>) {
  const p = s.player;
  let best: Enemy | null = null, bestD = Infinity;
  for (const e of alive(s)) {
    if (exclude?.has(e)) continue;
    if (dist(e, p) > maxFromHero) continue;
    const d = Phaser.Math.Distance.Between(e.x, e.y, x, y);
    if (d < bestD) { bestD = d; best = e; }
  }
  return best;
}

/** Sets an enemy burning, or refreshes a burn already on it. */
export function ignite(s: GameScene, e: Enemy, totalDmg: number, seconds = 3) {
  const ticks = Math.round(seconds * 2);
  const per = (totalDmg / ticks) * (1 + 0.15 * s.sr('kindling'));
  if (!e.burn || e.burn.dmg <= per) e.burn = { dmg: per, ticks, timer: 0.5 };
  else e.burn.ticks = Math.max(e.burn.ticks, ticks);
}

// ------------------------------------------------------------------ casting

export function castOracle(s: GameScene, id: SkillId, angle: number, dmg: number, rank: number) {
  const p = s.player;
  const st = p.stats;
  const def = SKILL_BY_ID[id];
  const w = s.worldPointer();

  switch (id) {
    case 'sunbolt': {
      const shots = s.up('sunbolt', 1) ? [-1, 1] : [0];
      for (const side of shots) {
        const ox = -Math.sin(angle) * 9 * side, oy = Math.cos(angle) * 9 * side;
        fireSunbolt(s, p.x + ox, p.y + oy, angle, dmg, true);
      }
      s.tweens.add({ targets: p.parts.spear, y: -10, duration: 70, yoyo: true });
      if (p.empoweredThrust) s.payToll(angle); // Obol of the Ferryman works for the Oracle too.
      break;
    }
    case 'staticArc': {
      const first = nearestTo(s, w.x, w.y, def.range);
      if (!first) {
        lightning(s, p.x, p.y - 10, p.x + Math.cos(angle) * 140, p.y + Math.sin(angle) * 140);
        break;
      }
      const jumps = 1 + (s.up('staticArc', 0) ? 2 : 0);
      const hit = new Set<Enemy>();
      let from = { x: p.x, y: p.y - 10 };
      let target: Enemy | null = first;
      for (let i = 0; i <= jumps && target; i++) {
        hit.add(target);
        lightning(s, from.x, from.y, target.x, target.y);
        const shock = s.up('staticArc', 1) && Math.random() < 0.15 ? 0.5 : undefined;
        s.damageEnemy(target, dmg, Math.atan2(target.y - from.y, target.x - from.x), { lightning: true, stun: shock });
        s.gainValor(st.valorPerHit);
        from = { x: target.x, y: target.y };
        const last: Enemy = target;
        target = null;
        let bestD = 200;
        for (const e of alive(s)) {
          if (hit.has(e)) continue;
          const d = dist(e, last);
          if (d < bestD) { bestD = d; target = e; }
        }
      }
      s.tweens.add({ targets: p.parts.spear, y: -10, duration: 70, yoyo: true });
      if (p.empoweredThrust) s.payToll(angle);
      break;
    }
    case 'fateNeedle': {
      const markT = s.up('fateNeedle', 1) ? 6 : 2;
      const spr = s.fireProjectile('arrow', p.x, p.y, angle, 900, def.range / 900, 10, 'player', dmg, s.up('fateNeedle', 0), 0.75, {
        valorOnHit: st.valorPerHit,
        onHit: (e) => { e.mark = Math.max(e.mark, markT); },
      });
      spr.setTint(FATE);
      s.tweens.add({ targets: p.parts.spear, y: -10, duration: 70, yoyo: true });
      if (p.empoweredThrust) s.payToll(angle);
      break;
    }
    case 'sunstep': {
      const d = Math.max(60, Math.min(def.range, dist(p, w)));
      const fromX = p.x, fromY = p.y;
      ring(s, fromX, fromY, 46, SUN);
      s.moveCircle(p.container, p.radius, Math.cos(angle) * d, Math.sin(angle) * d);
      p.invuln = Math.max(p.invuln, 0.25);
      s.clearOrders();
      beam(s, fromX, fromY, p.x, p.y, 10, SUN);
      const r = 110 * sight(s);
      ring(s, p.x, p.y, r, SUN);
      s.hitArc(p.x, p.y, 0, r, 360, dmg, {
        stun: s.up('sunstep', 0) ? 1 : undefined,
        onHit: (e) => ignite(s, e, st.weaponDamage * 0.6),
      });
      s.cameras.main.shake(80, 0.002);
      break;
    }
    case 'lance': {
      const long = s.up('lance', 1);
      const len = def.range * (long ? 1.5 : 1);
      const width = long ? 56 : 28;
      const x2 = p.x + Math.cos(angle) * len, y2 = p.y + Math.sin(angle) * len;
      beam(s, p.x, p.y, x2, y2, width, SUN);
      for (const e of alive(s)) {
        const d = Phaser.Math.Distance.BetweenPoints(e, nearestOnSegment(e, p, { x: x2, y: y2 }));
        if (d > width / 2 + e.def.radius) continue;
        const bonus = e.burn && s.up('lance', 0) ? 1.5 : 1;
        s.damageEnemy(e, dmg * bonus, angle);
      }
      break;
    }
    case 'corona': {
      p.corona = 6 * (p.hasUnique('mantleHelios') ? 2 : 1);
      p.coronaTick = 0;
      s.floatText(p.x, p.y - 60, 'Corona', '#ffd27a', 22);
      break;
    }
    case 'chariot': {
      const angles = s.up('chariot', 0) ? [angle - 0.28, angle, angle + 0.28] : [angle];
      const trail = s.up('chariot', 1) ? { every: 0.16, t: 0, dmg: st.weaponDamage * 0.4 } : undefined;
      for (const a of angles) {
        s.fireProjectile('chariot', p.x, p.y, a, 560, def.range / 560, 46, 'player', dmg, true, 1.1, {
          onHit: (e) => ignite(s, e, st.weaponDamage * 0.6),
          trail: trail ? { ...trail } : undefined,
        });
      }
      s.cameras.main.shake(140, 0.003);
      break;
    }
    case 'spark': {
      const pierce = s.up('spark', 1);
      const refund = s.up('spark', 0) ? 2 : 0;
      // A tight fan centred on the cursor, so the sparks go where you point rather than scattering around it.
      for (let i = 0; i < 3; i++) {
        const a = angle + (i - 1) * 0.15 + (Math.random() - 0.5) * 0.08;
        const speed = 600 + Math.random() * 100;
        s.fireProjectile('spark', p.x, p.y, a, speed, def.range / speed, 9, 'player', dmg, pierce, 1, {
          lightning: true,
          valorOnHit: refund + s.sr('staticField') || undefined,
        });
      }
      break;
    }
    case 'chain': {
      castChain(s, w.x, w.y, dmg);
      break;
    }
    case 'thunderhead': {
      const follow = s.up('thunderhead', 1);
      s.zones.push({
        kind: 'thunder', x: follow ? p.x : w.x, y: follow ? p.y : w.y, r: def.range * sight(s), life: 5, tick: 0.2,
        every: s.up('thunderhead', 0) ? 0.3 : 0.6, dmg, follow,
      });
      break;
    }
    case 'aegisStorm': {
      p.aegisHp = st.maxHealth * (0.25 + 0.05 * (rank - 1)) * (s.up('aegisStorm', 1) ? 1.5 : 1);
      p.aegisT = 6;
      p.aegisTick = 0;
      s.floatText(p.x, p.y - 60, 'Aegis of Storms', '#bfe3ff', 22);
      break;
    }
    case 'foretell': {
      const r = def.range * sight(s);
      const dur = 8 * (s.up('foretell', 1) ? 2 : 1);
      let n = 0;
      for (const e of alive(s)) if (Phaser.Math.Distance.Between(e.x, e.y, w.x, w.y) < r + e.def.radius) { e.mark = dur; n++; }
      ring(s, w.x, w.y, r, FATE);
      if (n) s.floatText(w.x, w.y - 30, n > 1 ? `${n} fates foretold` : 'Fate foretold', '#d9d4ff', 18);
      break;
    }
    case 'thread': {
      const spindle = p.hasUnique('spindleClotho');
      const max = (4 + s.sr('manyThreads')) * (spindle ? 2 : 1);
      const near = alive(s)
        .filter((e) => Phaser.Math.Distance.Between(e.x, e.y, w.x, w.y) < def.range)
        .sort((a, b) => Phaser.Math.Distance.Between(a.x, a.y, w.x, w.y) - Phaser.Math.Distance.Between(b.x, b.y, w.x, w.y))
        .slice(0, max);
      if (near.length < 2) { s.floatText(w.x, w.y - 20, 'Too few to bind', '#d9d4ff', 16); break; }
      const t: Tether = { members: near, t: 6 + (rank - 1), share: spindle ? 0.7 : 0.4 };
      for (const e of near) { if (e.tether) e.tether.members = e.tether.members.filter((m) => m !== e); e.tether = t; }
      s.tethers.push(t);
      ring(s, w.x, w.y, def.range, FATE);
      break;
    }
    case 'slowtime': {
      s.zones.push({ kind: 'slow', x: w.x, y: w.y, r: def.range * sight(s), life: 5 + 0.5 * (rank - 1), tick: 0, total: 5 + 0.5 * (rank - 1) });
      log('SKILL', 'Slow Time zone');
      break;
    }
    case 'moirai': {
      const target = nearestTo(s, w.x, w.y, def.range);
      if (!target) { s.floatText(p.x, p.y - 50, 'No thread to cut', '#d9d4ff', 16); p.cooldowns.moirai = 0.5; break; }
      const targets = [target];
      if (s.up('moirai', 1)) {
        const extra = alive(s).filter((e) => e !== target && dist(e, target) < 240).sort((a, b) => dist(a, target) - dist(b, target)).slice(0, 2);
        targets.push(...extra);
      }
      targets.forEach((e, i) => {
        const low = e.hp < e.maxHp * 0.3;
        const amount = dmg * (low ? 2 : 1) * (i === 0 ? 1 : 0.5);
        slash(s, e.x, e.y);
        if (s.up('moirai', 0) && e.hp < e.maxHp * 0.2) {
          s.floatText(e.x, e.y - 40, 'Cut', '#ffffff', 26);
          s.damageEnemy(e, e.hp * 10 + 999, angle, { forceCrit: true });
        } else {
          s.damageEnemy(e, amount, angle);
        }
      });
      if (!target.alive) { p.cooldowns.moirai = 0; s.floatText(p.x, p.y - 56, 'The thread is cut', '#d9d4ff', 18); }
      s.cameras.main.shake(100, 0.003);
      break;
    }
  }
}

function fireSunbolt(s: GameScene, x: number, y: number, angle: number, dmg: number, canSplit: boolean) {
  const p = s.player;
  const def = SKILL_BY_ID.sunbolt;
  s.fireProjectile('sunbolt', x, y, angle, 760, def.range / 760, 12, 'player', dmg, false, 1, {
    valorOnHit: p.stats.valorPerHit,
    onHit: (e) => {
      if (s.up('sunbolt', 0)) ignite(s, e, p.stats.weaponDamage * 0.4);
      // Laurel of Delphi: a bolt into a marked enemy splits into three.
      if (canSplit && e.mark > 0 && p.hasUnique('laurelDelphi')) {
        for (const off of [-0.5, 0, 0.5]) {
          const a = angle + off;
          s.time.delayedCall(0, () => fireSunbolt(s, e.x + Math.cos(a) * (e.def.radius + 14), e.y + Math.sin(a) * (e.def.radius + 14), a, dmg * 0.6, false));
        }
      }
    },
  });
}

function castChain(s: GameScene, cx: number, cy: number, dmg: number) {
  const p = s.player;
  const def = SKILL_BY_ID.chain;
  const first = nearestTo(s, cx, cy, def.range);
  if (!first) { s.floatText(p.x, p.y - 50, 'No target', '#bfe3ff', 15); return; }
  const zeus = p.hasUnique('boltZeus');
  const jumps = 4 + (s.up('chain', 0) ? 2 : 0) + (s.sr('eyeOfStorm') ? 3 : 0) + (zeus ? 3 : 0);
  const hit = new Set<Enemy>();
  let from = { x: p.x, y: p.y - 10 };
  let target: Enemy | null = first;
  let mult = 1;
  for (let i = 0; i <= jumps && target; i++) {
    hit.add(target);
    lightning(s, from.x, from.y, target.x, target.y);
    s.damageEnemy(target, dmg * mult, Math.atan2(target.y - from.y, target.x - from.x), { lightning: true });
    if (s.sr('staticField')) s.gainValor(s.sr('staticField'));
    // Eye of the Storm: the lightning sometimes arcs back into you.
    if (i > 0 && s.sr('eyeOfStorm') && Math.random() < 1 / 6) {
      lightning(s, target.x, target.y, p.x, p.y);
      s.damagePlayer(p.stats.maxHealth * 0.05);
    }
    from = { x: target.x, y: target.y };
    mult *= (s.up('chain', 1) ? 1.1 : 0.9) * (zeus ? 1.15 : 1);
    const last: Enemy = target;
    target = null;
    let bestD = 220;
    for (const e of alive(s)) {
      if (hit.has(e)) continue;
      const d = dist(e, last);
      if (d < bestD) { bestD = d; target = e; }
    }
  }
}

// ------------------------------------------------------------------ damage hooks

/** Oracle bonuses on every hit: marks, Fate passives, burning, lightning and the Foretold keystone. */
export function oracleDamageMult(s: GameScene, e: Enemy, opts: DamageOpts) {
  const p = s.player;
  let mult = opts.bonus ?? 1;
  let crit = false;
  if (e.mark > 0) mult *= 1 + 0.2 + 0.04 * (s.sr('foretell') - 1) + (s.up('foretell', 1) ? 0.1 : 0);
  const slowed = s.inSlowZone(e.x, e.y);
  if (s.sr('readSigns') && (e.mark > 0 || e.tether || slowed)) mult *= 1 + 0.08 * s.sr('readSigns');
  if (s.sr('fatedHour') && e.hp < e.maxHp * 0.3) mult *= 1 + 0.08 * s.sr('fatedHour');
  if (s.sr('pyre') && e.burn) mult *= 1 + 0.08 * s.sr('pyre');
  if (opts.lightning && s.sr('conduction')) mult *= 1 + 0.1 * s.sr('conduction');
  if (!opts.dot) {
    if (s.sr('foretold') && !e.foretoldHit) { e.foretoldHit = true; crit = true; }
    if (p.hasUnique('eyeGraeae') && s.inSlowZone(p.x, p.y)) crit = true;
  }
  return { mult, crit };
}

export function oracleOnKill(s: GameScene, e: Enemy) {
  const p = s.player;
  if (e.mark > 0 && s.up('foretell', 0)) {
    // Doom Foretold: the marked enemy bursts.
    ring(s, e.x, e.y, 110, FATE);
    for (const o of alive(s)) if (o !== e && dist(o, e) < 110 + o.def.radius) s.damageEnemy(o, p.stats.weaponDamage, Math.atan2(o.y - e.y, o.x - e.x));
  }
  if (e.tether) {
    const t = e.tether;
    t.members = t.members.filter((m) => m !== e);
    e.tether = null;
    if (s.up('thread', 1)) {
      for (const o of t.members) if (o.alive) { lightning(s, e.x, e.y, o.x, o.y, FATE); s.damageEnemy(o, p.stats.weaponDamage * 1.5, 0, { shared: true }); }
    }
  }
}

// ------------------------------------------------------------------ per-frame

export function updateOracle(s: GameScene, dt: number) {
  const p = s.player;
  const st = p.stats;

  // Corona burns around the Oracle.
  if (p.corona > 0 && !p.dead) {
    p.corona -= dt;
    p.coronaTick -= dt;
    const r = SKILL_BY_ID.corona.range * sight(s);
    if (p.coronaTick <= 0) {
      p.coronaTick = 0.5;
      const dmg = st.weaponDamage * SKILL_BY_ID.corona.mult * rankScale(s.sr('corona'));
      s.hitArc(p.x, p.y, 0, r, 360, dmg, { onHit: (e) => ignite(s, e, st.weaponDamage * 0.3, 1.5) });
      if (s.up('corona', 1)) s.heal(st.maxHealth * 0.0075);
    }
    if (p.corona <= 0 && s.up('corona', 0)) {
      ring(s, p.x, p.y, r * 1.4, SUN);
      s.hitArc(p.x, p.y, 0, r * 1.4, 360, st.weaponDamage * 2, { knockback: 200 });
      s.cameras.main.shake(150, 0.004);
    }
  }

  // Aegis of Storms.
  if (p.aegisT > 0) {
    p.aegisT -= dt;
    p.aegisTick -= dt;
    if (p.aegisTick <= 0 && p.aegisHp > 0) {
      p.aegisTick = 0.5;
      const near = alive(s).filter((e) => dist(e, p) < SKILL_BY_ID.aegisStorm.range).sort((a, b) => dist(a, p) - dist(b, p)).slice(0, 2);
      const dmg = st.weaponDamage * SKILL_BY_ID.aegisStorm.mult * rankScale(s.sr('aegisStorm'));
      for (const e of near) { lightning(s, p.x, p.y, e.x, e.y); s.damageEnemy(e, dmg, Math.atan2(e.y - p.y, e.x - p.x), { lightning: true }); }
    }
    if (p.aegisT <= 0 || p.aegisHp <= 0) {
      if (s.up('aegisStorm', 0)) {
        ring(s, p.x, p.y, 150, BOLT);
        s.hitArc(p.x, p.y, 0, 150, 360, st.weaponDamage * 2.5, { knockback: 220 });
      }
      p.aegisT = 0;
      p.aegisHp = 0;
    }
  }

  // Zones: storm clouds, slowed time and burning ground.
  for (const z of s.zones) {
    z.life -= dt;
    z.tick -= dt;
    if (z.follow) { z.x = p.x; z.y = p.y; }
    if (z.kind === 'thunder' && z.tick <= 0) {
      z.tick = z.every ?? 0.6;
      const inside = alive(s).filter((e) => Phaser.Math.Distance.Between(e.x, e.y, z.x, z.y) < z.r);
      if (inside.length) {
        const e = inside[Math.floor(Math.random() * inside.length)];
        lightning(s, e.x + (Math.random() - 0.5) * 30, e.y - 130, e.x, e.y);
        s.damageEnemy(e, z.dmg ?? 0, Math.PI / 2, { lightning: true });
        if (s.sr('staticField')) s.gainValor(s.sr('staticField'));
      }
    } else if (z.kind === 'fire' && z.tick <= 0) {
      z.tick = 0.5;
      for (const e of alive(s)) if (Phaser.Math.Distance.Between(e.x, e.y, z.x, z.y) < z.r + e.def.radius) s.damageEnemy(e, z.dmg ?? 0, 0, { dot: true, burn: true });
    } else if (z.kind === 'slow' && s.up('slowtime', 0)) {
      // Stopped Hour: freeze each enemy the first time it's inside.
      for (const e of alive(s)) {
        if (Phaser.Math.Distance.Between(e.x, e.y, z.x, z.y) > z.r) continue;
        e.frozenBy ??= new Set();
        if (e.frozenBy.has(z)) continue;
        e.frozenBy.add(z);
        e.stun = Math.max(e.stun, 1);
        e.state = 'recover';
        e.timer = 0.2;
        e.glow?.setVisible(false);
      }
    }
  }
  s.zones = s.zones.filter((z) => z.life > 0);

  // Threads of Fate wear out.
  for (const t of s.tethers) {
    t.t -= dt;
    t.members = t.members.filter((m) => m.alive);
    if (t.t <= 0 || t.members.length < 2) { for (const m of t.members) if (m.tether === t) m.tether = null; t.members = []; }
  }
  s.tethers = s.tethers.filter((t) => t.members.length > 0);
}

export function drawOracle(s: GameScene, g: Phaser.GameObjects.Graphics) {
  const p = s.player;
  const now = s.time.now;
  for (const z of s.zones) {
    const a = Math.min(1, z.life * 2);
    if (z.kind === 'slow') {
      g.fillStyle(FATE, 0.08 * a); g.fillCircle(z.x, z.y, z.r);
      g.lineStyle(2, FATE, 0.45 * a); g.strokeCircle(z.x, z.y, z.r);
      // A clock hand sweeping slowly round.
      const h = now / 1600;
      g.lineStyle(2, FATE, 0.35 * a);
      g.lineBetween(z.x, z.y, z.x + Math.cos(h) * z.r * 0.8, z.y + Math.sin(h) * z.r * 0.8);
    } else if (z.kind === 'thunder') {
      g.fillStyle(0x2a3550, 0.28 * a); g.fillCircle(z.x, z.y, z.r);
      g.lineStyle(2, BOLT, 0.3 * a); g.strokeCircle(z.x, z.y, z.r);
    } else if (z.kind === 'fire') {
      g.fillStyle(0xff8a3c, 0.18 * a); g.fillCircle(z.x, z.y, z.r);
    }
  }
  if (p.corona > 0 && !p.dead) {
    const r = SKILL_BY_ID.corona.range * sight(s);
    g.fillStyle(SUN, 0.1 + 0.04 * Math.sin(now / 90)); g.fillCircle(p.x, p.y, r);
    g.lineStyle(3, SUN, 0.55); g.strokeCircle(p.x, p.y, r);
  }
  if (p.aegisHp > 0 && !p.dead) {
    g.lineStyle(3, BOLT, 0.5 + 0.25 * Math.sin(now / 60)); g.strokeCircle(p.x, p.y, 40);
  }
  for (const t of s.tethers) {
    g.lineStyle(1.5, FATE, 0.6);
    for (let i = 1; i < t.members.length; i++) g.lineBetween(t.members[i - 1].x, t.members[i - 1].y, t.members[i].x, t.members[i].y);
  }
  for (const e of s.enemies) {
    if (!e.alive) continue;
    if (e.mark > 0) {
      // An eye over marked enemies.
      const y = e.y - e.def.radius - 24;
      g.lineStyle(1.5, FATE, 0.9); g.strokeEllipse(e.x, y, 16, 8);
      g.fillStyle(FATE, 0.9); g.fillCircle(e.x, y, 2.5);
    }
    if (e.burn) { g.fillStyle(0xff8a3c, 0.25 + 0.15 * Math.sin(now / 70 + e.x)); g.fillCircle(e.x, e.y, e.def.radius * 0.9); }
  }
}

// ------------------------------------------------------------------ effects

function nearestOnSegment(pt: { x: number; y: number }, a: { x: number; y: number }, b: { x: number; y: number }) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const t = Phaser.Math.Clamp(((pt.x - a.x) * dx + (pt.y - a.y) * dy) / (dx * dx + dy * dy), 0, 1);
  return { x: a.x + dx * t, y: a.y + dy * t };
}

function fade(s: GameScene, g: Phaser.GameObjects.Graphics, ms: number) {
  s.tweens.add({ targets: g, alpha: 0, duration: ms, onComplete: () => g.destroy() });
}

function beam(s: GameScene, x1: number, y1: number, x2: number, y2: number, width: number, color: number) {
  const g = s.add.graphics().setDepth(DEPTH.fx).setBlendMode(Phaser.BlendModes.ADD);
  g.lineStyle(width, color, 0.35); g.lineBetween(x1, y1, x2, y2);
  g.lineStyle(width * 0.35, 0xfffbe8, 0.9); g.lineBetween(x1, y1, x2, y2);
  fade(s, g, 220);
}

export function lightning(s: GameScene, x1: number, y1: number, x2: number, y2: number, color = BOLT) {
  const g = s.add.graphics().setDepth(DEPTH.fx).setBlendMode(Phaser.BlendModes.ADD);
  const pts: { x: number; y: number }[] = [{ x: x1, y: y1 }];
  const n = 6;
  const nx = -(y2 - y1), ny = x2 - x1;
  const len = Math.hypot(nx, ny) || 1;
  for (let i = 1; i < n; i++) {
    const t = i / n, j = (Math.random() - 0.5) * 22;
    pts.push({ x: x1 + (x2 - x1) * t + (nx / len) * j, y: y1 + (y2 - y1) * t + (ny / len) * j });
  }
  pts.push({ x: x2, y: y2 });
  g.lineStyle(5, color, 0.35); g.strokePoints(pts);
  g.lineStyle(2, 0xffffff, 0.95); g.strokePoints(pts);
  fade(s, g, 180);
}

function ring(s: GameScene, x: number, y: number, r: number, color: number) {
  const c = s.add.circle(x, y, r * 0.3).setStrokeStyle(3, color, 0.9).setDepth(DEPTH.fx);
  s.tweens.add({ targets: c, radius: r, alpha: 0, duration: 380, onComplete: () => c.destroy() });
}

function slash(s: GameScene, x: number, y: number) {
  const g = s.add.graphics().setDepth(DEPTH.fx).setBlendMode(Phaser.BlendModes.ADD);
  g.lineStyle(6, FATE, 0.5); g.lineBetween(x - 34, y - 40, x + 34, y + 40);
  g.lineStyle(2, 0xffffff, 1); g.lineBetween(x - 34, y - 40, x + 34, y + 40);
  fade(s, g, 320);
}
