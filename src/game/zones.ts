import Phaser from 'phaser';
import { ELITE_MODS, type EliteMod } from './elites';
import { LANDING_R, landingSpot } from './boss';
import { callCerberus, nearGate } from './cerberus';
import { MAX_DRAUGHTS } from './player';
import { ZONES, tierMods, tierName, tierToll, type ZoneId } from '../data/zones';
import { ENEMIES, enemyDamage } from '../data/enemies';
import { openFerry } from '../ui/ferry';
import { log } from '../logger';
import { sound } from './audio';
import { BANK_Y, DEPTH, WORLD_H, WORLD_W, type GameScene } from './GameScene';

// Crossing between the zones, and how each zone looks. The zones' numbers live in src/data/zones.ts.

/** The same key main.ts reads to skip the title screen after a reload. */
const AUTOSTART_KEY = 'styx-autostart';

/** T: speak with the ferryman at the landing, or wake Cerberus at the Gate of Hades. */
export function interact(s: GameScene) {
  const p = s.player;
  if (!s.started || s.paused || p.dead || s.bossFight.charon) return;
  if (Phaser.Math.Distance.Between(p.x, p.y, landingSpot().x, landingSpot().y) < LANDING_R + 40) { openFerry(s); return; }
  if (nearGate(s)) callCerberus(s);
}

/** Whether this hero has earned passage to a zone: Charon for the meadows, Cerberus for Phlegethon. */
export function zoneOpen(s: GameScene, zone: ZoneId): boolean {
  if (zone === s.zone || zone === 'shore') return true;
  if (zone === 'asphodel') return s.bossFight.kills > 0;
  return s.cerberusBeaten;
}

/** Whether this hero may cross to a zone at a tier, and why not if they can't. */
export function crossingBlock(s: GameScene, zone: ZoneId, tier: number): string | null {
  if (s.bossFight.charon) return 'Not while a fight is on.';
  if (!zoneOpen(s, zone)) return zone === 'asphodel' ? 'Beat Charon first, and he will carry you across.' : 'Beat Cerberus first, and the ferryman will take you downriver.';
  if (tier > s.tierOpen) return s.tierOpen === 0 ? 'Toll tiers open at level 20.' : `Beat Cerberus at Toll ${s.tierOpen} to open the next tier.`;
  if (zone === s.zone && tier === s.tier) return "You're already here.";
  if (s.player.obols < tierToll(tier)) return `The toll is ${tierToll(tier)} obols.`;
  return null;
}

/**
 * Pay the toll and cross. What's lying on the ground comes along: obols and draughts into your purse, items into your
 * bag while there's room. The game saves and reloads on the far side.
 */
export function cross(s: GameScene, zone: ZoneId, tier: number) {
  const why = crossingBlock(s, zone, tier);
  if (why) { s.hud.toast(why); return; }
  const p = s.player;
  p.obols -= tierToll(tier);
  for (const l of s.loot) {
    if (l.kind === 'obol') p.obols += l.amount;
    else if (l.kind === 'draught') p.draughts = Math.min(MAX_DRAUGHTS, p.draughts + 1);
    else if (l.kind === 'item' && l.item) {
      // Auto-salvage applies here too, so loot gathered up by the ferry (a boss's drops, say) never fills the bag
      // with rarities you've chosen to salvage.
      if (s.autoSalvages(l.item)) { s.salvageItem(l.item); continue; }
      const slot = p.bag.indexOf(null);
      if (slot >= 0) p.bag[slot] = l.item;
    }
  }
  const from = s.zone;
  s.zone = zone;
  s.tier = tier;
  s.saveProgress();
  log('ZONE', `crossing from ${from} to ${zone} at tier ${tier}`);
  s.setPaused(true);
  sound.play('ferry');
  s.hud.toast(`The ferry carries you to ${ZONES[zone].name}${tier ? ` · ${tierName(tier)}` : ''}…`, '#a9e3cf');
  try { sessionStorage.setItem(AUTOSTART_KEY, '1'); } catch { /* storage blocked */ }
  document.body.classList.add('crossing');
  window.setTimeout(() => location.reload(), 700);
}

/** The zone's name under the hero's level, and a word on arrival. */
export function showZone(s: GameScene) {
  const name = `${ZONES[s.zone].name}${s.tier ? ` · ${tierName(s.tier)}` : ''}`;
  const el = document.getElementById('zoneName');
  if (el) el.textContent = name;
  if (s.zone !== 'shore' || s.tier) s.hud.toast(name, '#a9e3cf');
}

/** Elites from Toll V carry a third modifier. */
export function extraMod(mods: EliteMod[]): EliteMod[] {
  const rest = (Object.keys(ELITE_MODS) as EliteMod[]).filter((m) => !mods.includes(m));
  return rest.length ? [...mods, rest[Math.floor(Math.random() * rest.length)]] : mods;
}

// ------------------------------------------------------------------ Phlegethon's fire vents

/** Vents that have been marked and will leave burning ground when they erupt. */
let vents: { x: number; y: number; t: number }[] = [];
let ventTimer = 3;
const VENT_FUSE = 1.3;
const VENT_R = 64;

/**
 * On the Banks of Phlegethon the ground erupts every few seconds near the hero. Each vent is marked in verdigris like
 * any other danger, bursts when the ring fills, and leaves fire behind for a few seconds. The landing is safe ground.
 */
export function updateZone(s: GameScene, dt: number) {
  if (s.zone !== 'phlegethon') return;
  const p = s.player;
  for (const v of vents) {
    v.t -= dt;
    if (v.t > 0) continue;
    s.hazards.push({ kind: 'fire', x: v.x, y: v.y, r: VENT_R * 0.7, life: 3, total: 3, dmg: ventDamage(s) * 0.25, tick: 0.25 });
    flame(s, v.x, v.y);
  }
  vents = vents.filter((v) => v.t > 0);
  if (p.dead || s.bossFight.charon) return;
  ventTimer -= dt;
  if (ventTimer > 0) return;
  ventTimer = 3.2 + Math.random() * 2.6;
  const land = landingSpot();
  if (Phaser.Math.Distance.Between(p.x, p.y, land.x, land.y) < 220) return;
  // Usually a step or two away, sometimes right underfoot, and a little ahead of a moving hero.
  const a = Math.random() * Math.PI * 2, d = Math.random() < 0.35 ? Math.random() * 30 : 40 + Math.random() * 120;
  const x = Phaser.Math.Clamp(p.x + Math.cos(a) * d, 40, WORLD_W - 40);
  const y = Phaser.Math.Clamp(p.y + Math.sin(a) * d, BANK_Y + 60, WORLD_H - 40);
  s.hazards.push({ kind: 'burst', x, y, r: VENT_R, life: VENT_FUSE, total: VENT_FUSE, dmg: ventDamage(s), tick: 0 });
  vents.push({ x, y, t: VENT_FUSE });
}

/** About a Bone Hoplite's blow at the zone's level, so it hurts at any tier without one-shotting. */
function ventDamage(s: GameScene) {
  return enemyDamage(ENEMIES.boneHoplite, s.player.level + s.zoneDef.levelBonus + tierMods(s.tier).levels) * 1.3;
}

/** A column of fire where a vent bursts. */
function flame(s: GameScene, x: number, y: number) {
  const col = s.add.image(x, y + 6, 'beam').setOrigin(0.5, 1).setTint(0xff7a2a).setDepth(DEPTH.fx - 1)
    .setBlendMode(Phaser.BlendModes.ADD).setDisplaySize(70, 40).setAlpha(0.95);
  s.tweens.add({ targets: col, displayHeight: 230, alpha: 0, duration: 750, ease: 'Cubic.out', onComplete: () => col.destroy() });
  const glow = s.add.image(x, y, 'glow').setTint(0xff5a1a).setDepth(DEPTH.floor + 3).setBlendMode(Phaser.BlendModes.ADD)
    .setDisplaySize(VENT_R * 2.6, VENT_R * 1.9).setAlpha(0.8);
  s.tweens.add({ targets: glow, alpha: 0, duration: 3000, ease: 'Sine.in', onComplete: () => glow.destroy() });
}

// ------------------------------------------------------------------ how the zones look

/** Zone dressing over the flagstones. The shore needs none; the meadows get flowers and mist, Phlegethon fire. */
export function drawZone(s: GameScene) {
  vents = [];
  ventTimer = 3;
  if (s.zone === 'phlegethon') { drawPhlegethon(s); return; }
  if (s.zone !== 'asphodel') return;
  makeFlowerTexture(s);
  // Clumps of asphodel, thicker in drifts.
  const drifts = Array.from({ length: 12 }, () => ({ x: Math.random() * WORLD_W, y: BANK_Y + 120 + Math.random() * (WORLD_H - BANK_Y - 200) }));
  for (let i = 0; i < 520; i++) {
    const d = drifts[i % drifts.length];
    const near = i % 3 !== 0;
    const x = near ? d.x + (Math.random() - 0.5) * 520 : Math.random() * WORLD_W;
    const y = near ? d.y + (Math.random() - 0.5) * 360 : BANK_Y + 60 + Math.random() * (WORLD_H - BANK_Y - 60);
    if (y < BANK_Y + 40 || y > WORLD_H - 10) continue;
    s.add.image(x, y, 'asphodel').setDepth(DEPTH.floor + 2).setScale(0.55 + Math.random() * 0.7)
      .setRotation(Math.random() * Math.PI * 2).setAlpha(0.55 + Math.random() * 0.4);
  }
  // Low grey mist drifting over the meadow.
  for (let i = 0; i < 14; i++) {
    const x = Math.random() * WORLD_W, y = BANK_Y + 100 + Math.random() * (WORLD_H - BANK_Y - 100);
    const m = s.add.image(x, y, 'glow').setTint(0xd8d4c4).setDepth(DEPTH.fx - 1).setAlpha(0.07 + Math.random() * 0.06)
      .setDisplaySize(380 + Math.random() * 420, 160 + Math.random() * 160);
    s.tweens.add({ targets: m, x: x + 60 + Math.random() * 60, duration: 9000 + Math.random() * 6000, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
  }
}

function makeFlowerTexture(s: GameScene) {
  if (s.textures.exists('asphodel')) return;
  const g = s.make.graphics({ x: 0, y: 0 }, false);
  const cx = 32, cy = 32;
  // Grey-green leaves, then pale six-petalled flowers with a faint ochre heart.
  g.lineStyle(2, 0x6d7a5c, 0.9);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.3;
    g.lineBetween(cx, cy, cx + Math.cos(a) * 20, cy + Math.sin(a) * 20);
  }
  const blooms = [[0, 0], [-11, -7], [10, -9], [-8, 10], [12, 8], [1, -17], [-17, 3]];
  for (const [bx, by] of blooms) {
    g.fillStyle(0xf3eee0, 0.95);
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2;
      g.fillEllipse(cx + bx + Math.cos(a) * 3, cy + by + Math.sin(a) * 3, 4.2, 4.2);
    }
    g.fillStyle(0xc89344, 0.9);
    g.fillCircle(cx + bx, cy + by, 1.4);
  }
  g.generateTexture('asphodel', 64, 64);
  g.destroy();
}

/** Cracked basalt with fire showing through, embers drifting up, and a red haze off the river. */
function drawPhlegethon(s: GameScene) {
  // Glowing cracks: jagged lines that branch, drawn twice, a wide dim glow under a thin bright core.
  const glow = s.add.graphics().setDepth(DEPTH.floor + 2).setBlendMode(Phaser.BlendModes.ADD);
  const core = s.add.graphics().setDepth(DEPTH.floor + 2);
  const crack = (x: number, y: number, a: number, len: number, depth: number) => {
    const pts: [number, number][] = [[x, y]];
    for (let i = 0; i < len; i++) {
      a += (Math.random() - 0.5) * 0.9;
      x += Math.cos(a) * (14 + Math.random() * 16); y += Math.sin(a) * (14 + Math.random() * 16);
      pts.push([x, y]);
      if (depth < 2 && Math.random() < 0.12) crack(x, y, a + (Math.random() < 0.5 ? 1 : -1) * (0.6 + Math.random() * 0.6), Math.floor(len / 2), depth + 1);
    }
    for (const [g, w, c, al] of [[glow, 7 - depth * 2, 0xff5a1a, 0.18], [core, 2.2 - depth * 0.6, 0xffa04a, 0.75]] as const) {
      g.lineStyle(w, c, al);
      g.beginPath(); g.moveTo(pts[0][0], pts[0][1]);
      for (const [px, py] of pts.slice(1)) g.lineTo(px, py);
      g.strokePath();
    }
  };
  for (let i = 0; i < 34; i++) {
    const x = Math.random() * WORLD_W, y = BANK_Y + 80 + Math.random() * (WORLD_H - BANK_Y - 120);
    crack(x, y, Math.random() * Math.PI * 2, 5 + Math.floor(Math.random() * 7), 0);
  }
  // A slow pulse in the cracks, as if the fire below breathes.
  s.tweens.add({ targets: glow, alpha: 0.55, duration: 2200, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
  // Red haze along the river and low smoke over the ground.
  for (let i = 0; i < 10; i++) {
    const x = Math.random() * WORLD_W, y = BANK_Y + 20 + Math.random() * 120;
    s.add.image(x, y, 'glow').setTint(0xff4a10).setDepth(DEPTH.floor + 2).setBlendMode(Phaser.BlendModes.ADD)
      .setAlpha(0.12 + Math.random() * 0.08).setDisplaySize(500 + Math.random() * 300, 120 + Math.random() * 80);
  }
  for (let i = 0; i < 12; i++) {
    const x = Math.random() * WORLD_W, y = BANK_Y + 100 + Math.random() * (WORLD_H - BANK_Y - 100);
    const m = s.add.image(x, y, 'glow').setTint(0x3a2a24).setDepth(DEPTH.fx - 1).setAlpha(0.1 + Math.random() * 0.06)
      .setDisplaySize(380 + Math.random() * 420, 160 + Math.random() * 160);
    s.tweens.add({ targets: m, x: x + 60 + Math.random() * 60, duration: 9000 + Math.random() * 6000, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
  }
  // Embers rising from the cracks and the river, all over the map, each on its own loop.
  for (let i = 0; i < 70; i++) {
    const x = Math.random() * WORLD_W, y = BANK_Y + Math.random() * (WORLD_H - BANK_Y);
    const e = s.add.image(x, y, 'glow').setTint(Math.random() < 0.5 ? 0xffb050 : 0xff6a20).setDepth(DEPTH.fx - 1)
      .setBlendMode(Phaser.BlendModes.ADD).setDisplaySize(5, 5).setAlpha(0);
    s.tweens.add({
      targets: e, y: y - 80 - Math.random() * 120, x: x + (Math.random() - 0.5) * 60,
      alpha: { from: 0.9, to: 0 }, duration: 2400 + Math.random() * 2400, delay: Math.random() * 4000, repeat: -1,
    });
  }
}
