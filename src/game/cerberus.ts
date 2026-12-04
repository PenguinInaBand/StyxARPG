import Phaser from 'phaser';
import { MAX_TIER, ROMAN_TIERS, TIER_LEVEL } from '../data/zones';
import { log } from '../logger';
import { generateItem } from './items';
import { sound } from './audio';
import { hitAlly, psychoSlow } from './psychopomp';
import { huntSlow } from './huntress';
import { lane, rotateToward, type ActKind, type BossState } from './boss';
import { BANK_Y, DEPTH, WORLD_H, type Enemy, type GameScene } from './GameScene';

// Cerberus, the hound at the Gate of Hades, at the south end of the Asphodel Meadows.
// Stand on the stone before the gate and press T to wake him. Like Charon he fights in a ring of mist you can't leave,
// he has three phases (one for each head that wakes), and every attack is telegraphed in verdigris first. A dodge roll
// passes through any of them. GameScene and boss.ts run the shared parts: damage, the arena, the boss bar.

const VERDIGRIS = 0x7cc4ae;
const PALE = 0xe6efe9;

/** The arena: a ring of mist in front of the gate. Its two gateposts are the zone's last two columns (src/data/zones.ts). */
export const GATE_ARENA = { x: 1300, y: 1240, r: 400 };
/** Top and bottom of the bronze doors, kept clear of the skill bar at the bottom of the screen. */
const DOOR_TOP = 1552, DOOR_BOTTOM = 1644;
/** Where you stand to wake him, and where he comes out. */
const gateSpot = () => ({ x: 1300, y: 1430 });
const DEN = { x: 1300, y: 1590 };
const GATE_R = 70;
/** Seconds before he comes back to the gate after you beat him. */
const RETURN_TIME = 60;
const PHASE_AT = [0.66, 0.33];

const BITE_R = 170;
const BITE_ARC = 38;
const BITE_SPREAD = 0.62;
const POUNCE_R = 105;
const POUNCE_TIME = 0.42;
const BREATH_RANGE = 360;
const BREATH_SPEED = 430;

const LINES = {
  wake: 'Three heads lift from the dark.',
  phase2: 'The second head wakes, and its breath is fire.',
  phase3: 'Three heads, one hunger.',
  win: 'The hound lies down before the gate.',
};

export interface Gate {
  kills: number;
  /** Seconds until he's back at the gate. */
  away: number;
  prompt: Phaser.GameObjects.Text;
  glow: Phaser.GameObjects.Image;
}

const dist = (a: { x: number; y: number }, b: { x: number; y: number }) => Phaser.Math.Distance.Between(a.x, a.y, b.x, b.y);

// ------------------------------------------------------------------ the gate

/** The Gate of Hades: bronze doors between two gateposts (the zone's last two columns), and the stone before them. */
export function createGate(s: GameScene, kills: number): Gate {
  const spot = gateSpot();
  const g = s.add.graphics().setDepth(DEPTH.floor + 3);
  const left = 1190, right = 1410, top = DOOR_TOP, bottom = DOOR_BOTTOM;
  // The dark beyond the gate, then a threshold, then the two leaves of the door.
  for (let i = 0; i < 6; i++) {
    g.fillStyle(0x000000, 0.12);
    g.fillEllipse(1300, WORLD_H - 40, 520 - i * 50, 360 - i * 30);
  }
  g.fillStyle(0x000000, 0.45); g.fillRect(left - 20, top - 14, right - left + 40, bottom - top + 28);
  for (const [x0, x1] of [[left, 1298], [1302, right]]) {
    g.fillStyle(0x4a3018, 1); g.fillRect(x0, top, x1 - x0, bottom - top);
    g.fillStyle(0x8a5e2a, 1); g.fillRect(x0 + 4, top + 4, x1 - x0 - 8, bottom - top - 8);
    g.lineStyle(2, 0xd6a24e, 0.75); g.strokeRect(x0 + 10, top + 10, x1 - x0 - 20, bottom - top - 20);
    g.fillStyle(0xd6a24e, 0.9);
    for (let y = top + 20; y < bottom - 8; y += 18) for (let x = x0 + 20; x < x1 - 12; x += 22) g.fillCircle(x, y, 2.2);
  }
  // Rings for knockers, and chains across the doors.
  g.lineStyle(3, 0xd6a24e, 0.9); g.strokeCircle(1280, top + 46, 8); g.strokeCircle(1320, top + 46, 8);
  g.lineStyle(3, 0x3b342b, 0.9);
  g.beginPath(); g.moveTo(left + 10, top + 30); g.lineTo(1300, top + 54); g.lineTo(right - 10, top + 30); g.strokePath();
  // The stone you stand on.
  g.lineStyle(2, 0xd6a24e, 0.55); g.strokeCircle(spot.x, spot.y, GATE_R * 0.62);
  g.fillStyle(0xd6a24e, 0.08); g.fillCircle(spot.x, spot.y, GATE_R * 0.62);
  // His eyes in the dark beyond the gate, while he's there.
  const glow = s.add.image(1300, top + 20, 'glow').setTint(VERDIGRIS).setBlendMode(Phaser.BlendModes.ADD)
    .setDisplaySize(150, 70).setAlpha(0.6).setDepth(DEPTH.floor + 4);
  s.tweens.add({ targets: glow, alpha: 0.35, duration: 1800, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
  const style = {
    fontFamily: '"Cormorant Garamond", Georgia, serif', fontStyle: '700', color: '#f0dcae', stroke: '#120c08', strokeThickness: 4, resolution: 2,
  };
  s.add.text(1300, top - 18, 'The Gate of Hades', { ...style, fontSize: '20px' }).setOrigin(0.5, 1).setDepth(DEPTH.text - 3);
  const prompt = s.add.text(spot.x, spot.y - 46, '', { ...style, fontSize: '17px', color: '#a9e3cf' })
    .setOrigin(0.5, 1).setDepth(DEPTH.text - 3).setVisible(false);
  return { kills, away: 0, prompt, glow };
}

export function gateAway(s: GameScene, seconds: number) {
  if (s.gate) s.gate.away = seconds;
}

export const nearGate = (s: GameScene) => !!s.gate && dist(s.player, gateSpot()) < GATE_R + 40;

export function updateGate(s: GameScene, dt: number) {
  const gate = s.gate;
  if (!gate) return;
  const p = s.player;
  if (gate.away > 0) {
    gate.away = Math.max(0, gate.away - dt);
    if (gate.away === 0) {
      s.tweens.add({ targets: gate.glow, alpha: 0.6, duration: 1200 });
      if (dist(p, gateSpot()) < 900) s.hud.toast('Something stirs behind the Gate of Hades again.', '#a9e3cf');
    }
  }
  const near = !s.bossFight.charon && !p.dead && nearGate(s);
  gate.prompt.setVisible(near);
  if (near) gate.prompt.setText(gate.away > 0 ? `Cerberus returns in ${Math.ceil(gate.away)}s` : 'Press T to wake Cerberus');
}

/** T at the gate: Cerberus bounds out and the fight begins. */
export function callCerberus(s: GameScene): boolean {
  const gate = s.gate;
  const f = s.bossFight;
  const p = s.player;
  if (!gate || !s.started || s.paused || p.dead || f.charon || !nearGate(s)) return false;
  if (gate.away > 0) { s.hud.toast(`The gate is quiet. Cerberus returns in ${Math.ceil(gate.away)}s.`); return false; }
  const A = GATE_ARENA;
  for (const e of s.enemies) if (e.alive && dist(e, A) < A.r + e.def.radius + 40) s.dismissEnemy(e);
  const e = s.spawnEnemy('cerberus', DEN.x, DEN.y, -1);
  e.facing = -Math.PI / 2;
  e.state = 'chase';
  const lantern = s.add.image(e.x, e.y, 'glow').setTint(VERDIGRIS).setBlendMode(Phaser.BlendModes.ADD)
    .setDepth(DEPTH.enemies + 1).setDisplaySize(60, 60);
  e.boss = {
    phase: 1, act: null, last: null, cd: 2.2, immune: 2, stunGuard: 0, fireT: 0, strafe: 1, adds: [], lantern,
    arena: A, title: 'Cerberus, Hound of Hades', phases: ['The Watchful Head', 'The Second Head Wakes', 'Three Heads, One Hunger'],
  };
  f.charon = e;
  f.lag = 1;
  s.cameras.main.shake(320, 0.008);
  s.floatText(e.x, e.y - 80, LINES.wake, '#e6efe9', 22);
  s.hud.toast('Cerberus, Hound of Hades', '#f0dcae');
  sound.play('cerberusHowl');
  sound.setBoss(1);
  log('BOSS', `Cerberus woken at level ${p.level}, tier ${s.tier}`);
  return true;
}

// ------------------------------------------------------------------ the fight

const recover = (b: BossState) => [0, 1.15, 0.9, 0.65][b.phase];
const windupMult = (b: BossState) => (b.phase === 3 ? 0.8 : 1);
/** The middle head's muzzle, where his fire comes from. */
const muzzle = (e: Enemy) => {
  const ly = -32 * e.def.scale;
  const r = e.facing + Math.PI / 2;
  return { x: e.x - ly * Math.sin(r), y: e.y + ly * Math.cos(r) };
};

export function updateCerberus(s: GameScene, e: Enemy, dt: number) {
  const b = e.boss!;
  const p = s.player;
  e.knock = null;
  e.state = 'chase';
  b.immune = Math.max(0, b.immune - dt);
  b.stunGuard = Math.max(0, b.stunGuard - dt);
  const mz = muzzle(e);
  b.lantern.setPosition(mz.x, mz.y).setAlpha(0.45 + 0.25 * Math.sin(s.time.now / 140) + (b.act?.kind === 'breath' || b.act?.kind === 'inferno' ? 0.3 : 0));
  b.adds = b.adds.filter((a) => a.alive);

  // A stun stops what he's winding up, briefly, and he shrugs off stuns for 4 seconds afterwards. Not mid-leap.
  if (e.stun > 0) {
    if (b.stunGuard > 0 || (b.act?.kind === 'pounce' && b.act.t <= 0)) e.stun = 0;
    else {
      e.stun = Math.min(e.stun, 0.6) - dt;
      b.act = null;
      e.sprite.setScale(e.baseScale);
      if (e.stun <= 0) { e.stun = 0; b.stunGuard = 4; s.floatText(e.x, e.y - 60, 'Unshaken', '#b9b2a4', 16); }
      return;
    }
  }

  const frac = e.hp / e.maxHp;
  if (b.phase === 1 && frac <= PHASE_AT[0] && !b.act) return enterPhase(s, e, 2);
  if (b.phase === 2 && frac <= PHASE_AT[1] && !b.act) return enterPhase(s, e, 3);
  if (p.dead) return;

  const t = dt * s.enemyTimeScale(e);
  const hidden = p.veil > 0;
  const toHero = hidden ? e.facing : Math.atan2(p.y - e.y, p.x - e.x);
  const d = dist(e, p);

  const a = b.act;
  if (!a) {
    e.facing = rotateToward(e.facing, toHero, 6 * t);
    const slow = (s.cls === 'psychopomp' ? psychoSlow(s, e) : 1) * (s.cls === 'huntress' ? huntSlow(s, e) : 1);
    const speed = e.def.speed * (b.phase === 3 ? 1.25 : 1) * slow * (hidden ? 0.35 : 1);
    if (hidden) {
      const side = e.facing + (Math.PI / 2) * b.strafe;
      s.moveCircle(e, e.def.radius, Math.cos(side) * speed * t, Math.sin(side) * speed * t);
      return;
    }
    if (d > 130) s.moveCircle(e, e.def.radius, Math.cos(toHero) * speed * t, Math.sin(toHero) * speed * t);
    else {
      const side = toHero + (Math.PI / 2) * b.strafe;
      s.moveCircle(e, e.def.radius, Math.cos(side) * speed * 0.6 * t, Math.sin(side) * speed * 0.6 * t);
    }
    if (b.immune <= 0) b.cd -= t;
    if (b.cd <= 0) startAct(s, e, d, toHero);
    return;
  }

  a.t -= t;
  const prog = 1 - Math.max(0, a.t) / a.total;
  switch (a.kind) {
    case 'bite':
      // Three snapping jaws, one cone per head. Tracks you for the first part of the wind-up.
      if (prog < 0.4) a.angle = rotateToward(a.angle, toHero, 4.5 * t);
      e.facing = a.angle;
      e.sprite.setScale(e.baseScale * (1 + 0.07 * prog));
      if (a.t <= 0) {
        e.sprite.setScale(e.baseScale);
        const half = Phaser.Math.DegToRad(BITE_ARC / 2);
        let hit = false;
        for (const off of [-BITE_SPREAD, 0, BITE_SPREAD]) {
          s.arcFlash(e.x, e.y, a.angle + off, BITE_R, BITE_ARC, PALE);
          if (!hit && d < BITE_R + p.radius && Math.abs(Phaser.Math.Angle.Wrap(toHero - a.angle - off)) < half + 0.12) hit = true;
          for (const al of s.allies) {
            if (!al.alive || dist(al, e) > BITE_R + al.radius) continue;
            if (Math.abs(Phaser.Math.Angle.Wrap(Math.atan2(al.y - e.y, al.x - e.x) - a.angle - off)) < half) hitAlly(s, al, e.damage, e);
          }
        }
        sound.play('cerberusBite', e);
        if (hit) s.damagePlayer(e.damage, e);
        s.cameras.main.shake(110, 0.004);
        // In the last phase every bite leaves the ground burning where the middle head snapped.
        if (b.phase === 3) {
          s.hazards.push({ kind: 'fire', x: e.x + Math.cos(a.angle) * BITE_R * 0.7, y: e.y + Math.sin(a.angle) * BITE_R * 0.7, r: 46, life: 4, total: 4, dmg: e.damage * 0.3, tick: 0 });
        }
        finish(b);
      }
      break;
    case 'pounce': {
      if (a.t > 0) {
        // Crouches, eyes on the mark. From phase 2 he keeps adjusting the mark through the first part of the wind-up.
        if (b.phase >= 2 && prog < 0.35 && !hidden) { a.tx = p.x; a.ty = Math.max(BANK_Y + 40, p.y); }
        e.facing = rotateToward(e.facing, Math.atan2(a.ty! - e.y, a.tx! - e.x), 8 * t);
        e.sprite.setScale(e.baseScale * (1 - 0.06 * prog));
        break;
      }
      // In the air: he flies over everything and lands on the mark.
      if (a.sx === undefined) { a.sx = e.x; a.sy = e.y; a.run = 0; }
      a.run = (a.run ?? 0) + t;
      const k = Math.min(1, a.run / POUNCE_TIME);
      e.x = Phaser.Math.Linear(a.sx!, a.tx!, k);
      e.y = Phaser.Math.Linear(a.sy!, a.ty!, k);
      e.sprite.setScale(e.baseScale * (1 + 0.3 * Math.sin(k * Math.PI)));
      if (k >= 1) {
        e.sprite.setScale(e.baseScale);
        s.moveCircle(e, e.def.radius, 0, 0);
        s.cameras.main.shake(180, 0.007);
        sound.play('cerberusLand', e);
        const ring = s.add.circle(a.tx!, a.ty!, 20).setStrokeStyle(4, PALE, 0.9).setDepth(DEPTH.fx);
        s.tweens.add({ targets: ring, radius: POUNCE_R, alpha: 0, duration: 320, onComplete: () => ring.destroy() });
        if (dist(p, { x: a.tx!, y: a.ty! }) < POUNCE_R + p.radius * 0.5) s.damagePlayer(e.damage * 1.3, e);
        for (const al of s.allies) if (al.alive && dist(al, { x: a.tx!, y: a.ty! }) < POUNCE_R + al.radius) hitAlly(s, al, e.damage * 1.3, e);
        a.leaps = (a.leaps ?? 1) - 1;
        if (a.leaps > 0 && !hidden) {
          // The last phase chains pounces: a shorter crouch, then again.
          const total = 0.5;
          Object.assign(a, { t: total, total, tx: p.x, ty: Math.max(BANK_Y + 40, p.y), run: 0, sx: undefined, sy: undefined });
        } else finish(b);
      }
      break;
    }
    case 'breath': {
      if (a.t > 0) {
        if (prog < 0.5) a.angle = rotateToward(a.angle, toHero, 4 * t);
        e.facing = a.angle;
        break;
      }
      // A stream of fire that sweeps across the marked cone from one side to the other.
      const SWEEP = 1.25;
      if (!a.run) sound.play('cerberusBreath', e);
      a.run = (a.run ?? 0) + t;
      const k = Math.min(1, a.run / SWEEP);
      const ang = a.angle - 0.7 + 1.4 * k;
      e.facing = ang;
      a.emit = (a.emit ?? 0) - t;
      if (a.emit <= 0) {
        a.emit = 0.055;
        s.fireProjectile('soulfire', mz.x, mz.y, ang + (Math.random() - 0.5) * 0.08, BREATH_SPEED, BREATH_RANGE / BREATH_SPEED, 13, 'enemy', e.damage * 0.32, false, 0.85);
      }
      a.dist = (a.dist ?? 0) - t;
      if (a.dist <= 0) {
        a.dist = 0.22;
        const r = 160 + Math.random() * 170;
        s.hazards.push({ kind: 'fire', x: e.x + Math.cos(ang) * r, y: Math.max(BANK_Y + 20, e.y + Math.sin(ang) * r), r: 40, life: 3.5, total: 3.5, dmg: e.damage * 0.28, tick: 0 });
      }
      if (k >= 1) finish(b);
      break;
    }
    case 'inferno': {
      if (a.t > 0) {
        e.sprite.setScale(e.baseScale * (1 + 0.06 * prog));
        break;
      }
      // All three heads breathe at once, turning, so the fire spirals out from him.
      const SPIN = 1.7;
      if (!a.run) sound.play('cerberusBreath', e);
      a.run = (a.run ?? 0) + t;
      a.emit = (a.emit ?? 0) - t;
      if (a.emit <= 0) {
        a.emit = 0.09;
        for (let i = 0; i < 3; i++) {
          const ang = a.angle + (i * Math.PI * 2) / 3 + a.run * 2.1 * b.strafe;
          s.fireProjectile('soulfire', e.x, e.y, ang, 300, 2.2, 13, 'enemy', e.damage * 0.45, false, 0.9);
        }
      }
      if (a.run >= SPIN) { e.sprite.setScale(e.baseScale); finish(b); }
      break;
    }
    default:
      finish(b);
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
  if (d < 230) w.push(['bite', 4]);
  w.push(['pounce', d > 220 ? 3.5 : 1.2]);
  if (b.phase >= 2) w.push(['breath', d < 380 ? 2.5 : 1.2]);
  if (b.phase >= 3) w.push(['inferno', 1.6]);
  const weights = w.map(([k, n]) => (k === b.last ? n * 0.3 : n));
  let roll = Math.random() * weights.reduce((x, y) => x + y, 0);
  let kind: ActKind = w[0][0];
  for (let i = 0; i < w.length; i++) { roll -= weights[i]; if (roll <= 0) { kind = w[i][0]; break; } }
  const m = windupMult(b);
  const total = { bite: 0.7, pounce: 0.8, breath: 0.85, inferno: 1.0 }[kind as 'bite'] * m;
  sound.play('charonWindup', e);
  b.act = { kind, t: total, total, angle: toHero, tx: p.x, ty: Math.max(BANK_Y + 40, p.y), leaps: b.phase === 3 ? 3 : 1, emit: 0, run: 0, dist: 0 };
}

function enterPhase(s: GameScene, e: Enemy, phase: 2 | 3) {
  const b = e.boss!;
  b.phase = phase;
  b.act = null;
  b.immune = 1.6;
  b.cd = 1.6;
  e.stun = 0;
  e.sprite.setScale(e.baseScale);
  s.floatText(e.x, e.y - 84, phase === 2 ? LINES.phase2 : LINES.phase3, '#e6efe9', 22);
  s.cameras.main.shake(340, 0.008);
  sound.play('cerberusHowl');
  sound.setBoss(phase);
  const ring = s.add.circle(e.x, e.y, 30).setStrokeStyle(5, VERDIGRIS, 0.9).setDepth(DEPTH.fx);
  s.tweens.add({ targets: ring, radius: 280, alpha: 0, duration: 700, onComplete: () => ring.destroy() });
  // His howl calls up the dead of the meadows. They give experience but no loot.
  const kinds = phase === 2 ? ['shade', 'shade', 'shade', 'lampad'] as const : ['boneHoplite', 'boneHoplite', 'lampad', 'shade', 'shade'] as const;
  const A = b.arena;
  kinds.forEach((k, i) => {
    const ang = (i / kinds.length) * Math.PI * 2 + 0.4;
    const add = s.spawnEnemy(k, A.x + Math.cos(ang) * A.r * 0.7, A.y + Math.sin(ang) * A.r * 0.7, -1);
    add.state = 'chase';
    add.summoned = true;
    add.bossAdd = true;
    b.adds.push(add);
  });
  log('BOSS', `Cerberus phase ${phase}`);
}

/**
 * Cerberus is beaten: richer than Charon. A prize that's unique more often than not (always, the first time), three
 * good items, a big purse and draughts. Beating him at your highest toll tier opens the next one.
 */
export function onCerberusDeath(s: GameScene, e: Enemy) {
  const f = s.bossFight;
  const gate = s.gate!;
  const b = e.boss!;
  b.lantern.destroy();
  for (const a of b.adds) if (a.alive) s.dismissEnemy(a);
  f.charon = null;
  gate.away = RETURN_TIME;
  gate.kills++;
  s.tweens.add({ targets: gate.glow, alpha: 0, duration: 1500 });
  const lvl = s.player.level;
  const ilvl = s.itemLevel();
  const luck = s.lootLuck();
  const cls = s.cls;
  const first = gate.kills === 1;
  const prize = generateItem(ilvl, 0, cls, first || Math.random() < 0.65 ? 'unique' : 'heroic');
  s.dropLoot('item', e.x, e.y - 12, 1, prize);
  // Higher tiers add a second prize: from tier III, heroic or better.
  if (s.tier >= 3) s.dropLoot('item', e.x, e.y + 60, 1, generateItem(ilvl, 0, cls, Math.random() < 0.35 ? 'unique' : 'heroic'));
  for (const dx of [-46, 0, 46]) s.dropLoot('item', e.x + dx, e.y + 22, 1, generateItem(ilvl, 1.8 + luck, cls));
  s.dropLoot('obol', e.x, e.y + 38, Math.ceil(90 * (1 + lvl * 0.3)));
  s.dropLoot('draught', e.x - 24, e.y + 46, 1);
  s.dropLoot('draught', e.x + 24, e.y + 46, 1);
  s.cameras.main.shake(420, 0.009);
  sound.play('charonDefeat');
  sound.setBoss(0);
  s.floatText(e.x, e.y - 84, LINES.win, '#f0dcae', 26);
  let note = `Cerberus is defeated. He returns to the gate in ${RETURN_TIME}s.`;
  if (s.player.level >= TIER_LEVEL && s.tier >= s.maxTier && s.maxTier < MAX_TIER) {
    s.maxTier = Math.max(1, s.tier + 1);
    note = `Cerberus is defeated. The ferryman will now take you across at Toll ${ROMAN_TIERS[s.maxTier]}.`;
  }
  s.hud.toast(note, '#f0d189');
  log('BOSS', `Cerberus defeated (${gate.kills} total) at tier ${s.tier}, prize ${prize.rarity} ${prize.name}`);
  s.saveProgress();
}

// ------------------------------------------------------------------ drawing

export function drawCerberus(s: GameScene, g: Phaser.GameObjects.Graphics, e: Enemy) {
  const b = e.boss!;
  const a = b.act;
  if (!a) return;
  const prog = 1 - Math.max(0, a.t) / a.total;
  g.fillStyle(VERDIGRIS, 0.1 + prog * 0.25);
  switch (a.kind) {
    case 'bite': {
      const half = Phaser.Math.DegToRad(BITE_ARC / 2);
      for (const off of [-BITE_SPREAD, 0, BITE_SPREAD]) {
        g.fillStyle(VERDIGRIS, 0.1 + prog * 0.25);
        g.slice(e.x, e.y, BITE_R, a.angle + off - half, a.angle + off + half, false);
        g.fillPath();
        g.lineStyle(2, VERDIGRIS, 0.7);
        g.beginPath(); g.arc(e.x, e.y, BITE_R, a.angle + off - half, a.angle + off + half); g.strokePath();
      }
      break;
    }
    case 'pounce': {
      // The mark he'll land on, filling as he crouches and while he's in the air.
      const k = a.t > 0 ? prog * 0.7 : 0.7 + 0.3 * Math.min(1, (a.run ?? 0) / POUNCE_TIME);
      g.lineStyle(3, VERDIGRIS, 0.9);
      g.strokeCircle(a.tx!, a.ty!, POUNCE_R);
      g.fillStyle(VERDIGRIS, 0.12 + 0.3 * k);
      g.fillCircle(a.tx!, a.ty!, POUNCE_R * k);
      break;
    }
    case 'breath': {
      if (a.t <= 0) break;
      const spread = 0.7;
      g.slice(e.x, e.y, BREATH_RANGE, a.angle - spread, a.angle + spread, false);
      g.fillPath();
      g.lineStyle(2, VERDIGRIS, 0.6);
      g.beginPath(); g.arc(e.x, e.y, BREATH_RANGE, a.angle - spread, a.angle + spread); g.strokePath();
      lane(g, e.x, e.y, a.angle - spread, BREATH_RANGE, 18, prog);
      break;
    }
    case 'inferno':
      if (a.t > 0) {
        g.lineStyle(3, VERDIGRIS, 0.4 + prog * 0.5);
        g.strokeCircle(e.x, e.y, 40 + 90 * prog);
        for (let i = 0; i < 3; i++) lane(g, e.x, e.y, a.angle + (i * Math.PI * 2) / 3, 260, 26, prog);
      }
      break;
  }
}
