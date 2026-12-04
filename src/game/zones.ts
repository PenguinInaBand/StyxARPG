import Phaser from 'phaser';
import { ELITE_MODS, type EliteMod } from './elites';
import { LANDING_R, landingSpot } from './boss';
import { callCerberus, nearGate } from './cerberus';
import { MAX_DRAUGHTS } from './player';
import { ZONES, tierName, tierToll, type ZoneId } from '../data/zones';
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

/** Whether this hero may cross to a zone at a tier, and why not if they can't. */
export function crossingBlock(s: GameScene, zone: ZoneId, tier: number): string | null {
  if (s.bossFight.charon) return 'Not while a fight is on.';
  if (zone === 'asphodel' && s.bossFight.kills < 1 && s.zone !== 'asphodel') return 'Beat Charon first, and he will carry you across.';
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

// ------------------------------------------------------------------ how the zones look

/** Zone dressing over the flagstones. The shore needs none; the Asphodel Meadows get pale flowers and grey mist. */
export function drawZone(s: GameScene) {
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
