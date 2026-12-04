import Phaser from 'phaser';
import { ENEMIES } from '../data/enemies';
import { log } from '../logger';
import { sound } from './audio';
import { DEPTH, type Enemy, type GameScene } from './GameScene';

// Elite enemies: a stronger member of a pack with one or two modifiers, a name and better loot.
// GameScene spawns and kills them; this file holds what only elites do.

export type EliteMod = 'fast' | 'burning' | 'shielded' | 'vampiric' | 'wrathful' | 'mourning';

export const ELITE_MODS: Record<EliteMod, { name: string; color: number; text: string }> = {
  fast: { name: 'Swift', color: 0xe8e2c8, text: 'Moves 60% faster and attacks more often.' },
  burning: { name: 'Burning', color: 0x7cc4ae, text: 'Leaves Stygian fire where it walks.' },
  shielded: { name: 'Warded', color: 0x8fb8ff, text: 'A ward soaks damage, and comes back if you stop hitting it.' },
  vampiric: { name: 'Bloodthirsty', color: 0xc0392b, text: 'Heals when it hurts you.' },
  wrathful: { name: 'Wrathful', color: 0xff9a3c, text: 'Bursts when it dies. Step out of the ring.' },
  mourning: { name: 'Mourning', color: 0xb9a7d9, text: 'Calls shades to its side.' },
};
const MOD_IDS = Object.keys(ELITE_MODS) as EliteMod[];

/** Chance that a pack brings an elite with it. */
export const ELITE_CHANCE = 0.22;
/** How much tougher an elite is than its kind. */
const ELITE_HP = 3.5;
const ELITE_DMG = 1.35;
/** An elite's experience and gold, as a multiple of its kind's. */
export const ELITE_REWARD = 4;

export interface EliteState {
  mods: EliteMod[];
  name: string;
  shield: number;
  shieldMax: number;
  /** Seconds since the ward last took damage. */
  sinceHit: number;
  trail: number;
  summon: number;
  summons: Enemy[];
  aura: Phaser.GameObjects.Image;
  label: Phaser.GameObjects.Text;
}

/** Ground that hurts the hero: Stygian fire, or the ring of a Wrathful elite about to burst. */
export interface Hazard {
  kind: 'fire' | 'burst';
  x: number;
  y: number;
  r: number;
  life: number;
  total: number;
  dmg: number;
  tick: number;
}

/** One modifier until level 8, two after. */
export function rollMods(level: number): EliteMod[] {
  const n = level >= 8 ? 2 : 1;
  return Phaser.Utils.Array.Shuffle([...MOD_IDS]).slice(0, n);
}

export function makeElite(s: GameScene, e: Enemy, mods: EliteMod[]) {
  e.maxHp = Math.round(e.maxHp * ELITE_HP);
  e.hp = e.maxHp;
  e.damage *= ELITE_DMG;
  e.baseScale *= 1.3;
  e.sprite.setScale(e.baseScale);
  const color = ELITE_MODS[mods[0]].color;
  const aura = s.add.image(e.x, e.y, 'glow').setTint(color).setBlendMode(Phaser.BlendModes.ADD)
    .setDepth(DEPTH.enemies - 1).setDisplaySize(e.def.radius * 5.5, e.def.radius * 5.5).setAlpha(0.75);
  const name = `${mods.map((m) => ELITE_MODS[m].name).join(' ')} ${e.def.name}`;
  const label = s.add.text(e.x, e.y, name, {
    fontFamily: 'Cormorant Garamond, Georgia, serif', fontSize: '17px', fontStyle: 'bold', color: '#f0d189',
    stroke: '#120c08', strokeThickness: 4,
  }).setOrigin(0.5, 1).setDepth(DEPTH.text - 2);
  const shieldMax = mods.includes('shielded') ? Math.round(e.maxHp * 0.5) : 0;
  e.elite = { mods, name, shield: shieldMax, shieldMax, sinceHit: 0, trail: 0, summon: 3, summons: [], aura, label };
  if (mods.includes('fast')) e.speedMult = 1.6;
  log('ELITE', name);
}

export function has(e: Enemy, m: EliteMod) { return !!e.elite?.mods.includes(m); }

/** Attack cooldowns for Swift elites. */
export function cooldownMult(e: Enemy) { return has(e, 'fast') ? 0.6 : 1; }

/** The ward soaks damage first. Returns what gets through. */
export function absorb(s: GameScene, e: Enemy, dmg: number): number {
  const el = e.elite;
  if (!el || el.shield <= 0) return dmg;
  el.sinceHit = 0;
  const soak = Math.min(el.shield, dmg);
  el.shield -= soak;
  if (el.shield <= 0) s.floatText(e.x, e.y - 40, 'Ward broken', '#8fb8ff', 18);
  return dmg - soak;
}

/** A Bloodthirsty elite heals three times what it deals. */
export function onEliteHit(s: GameScene, e: Enemy, dealt: number) {
  if (!has(e, 'vampiric') || !e.alive) return;
  const h = Math.min(e.maxHp - e.hp, dealt * 3);
  if (h <= 0) return;
  e.hp += h;
  s.floatText(e.x, e.y - 34, `+${Math.round(h)}`, '#c0392b', 15);
}

export function updateElite(s: GameScene, e: Enemy, dt: number) {
  const el = e.elite;
  if (!el) return;
  el.aura.setPosition(e.x, e.y).setAlpha(0.6 + Math.sin(s.time.now / 260) * 0.15);
  el.label.setPosition(e.x, e.y - e.def.radius * 1.3 - 30);
  if (el.shieldMax) {
    el.sinceHit += dt;
    if (el.sinceHit > 5 && el.shield < el.shieldMax) el.shield = Math.min(el.shieldMax, el.shield + el.shieldMax * 0.25 * dt);
  }
  if (has(e, 'burning') && e.state !== 'idle') {
    el.trail -= dt;
    if (el.trail <= 0) {
      el.trail = 0.45;
      s.hazards.push({ kind: 'fire', x: e.x, y: e.y, r: 34, life: 3.5, total: 3.5, dmg: e.damage * 0.35, tick: 0 });
    }
  }
  if (has(e, 'mourning') && e.state !== 'idle') {
    el.summon -= dt;
    el.summons = el.summons.filter((x) => x.alive);
    if (el.summon <= 0 && el.summons.length < 4) {
      el.summon = 7;
      for (let i = 0; i < 2; i++) {
        const a = Math.random() * Math.PI * 2;
        const sh = s.spawnEnemy('shade', e.x + Math.cos(a) * 50, e.y + Math.sin(a) * 50, -1);
        sh.state = 'chase';
        sh.summoned = true;
        el.summons.push(sh);
      }
      s.floatText(e.x, e.y - 50, 'The dead answer', '#b9a7d9', 16);
    }
  }
}

/** Remove an elite's extras when it dies, and start a Wrathful burst. */
export function onEliteDeath(s: GameScene, e: Enemy) {
  const el = e.elite;
  if (!el) return;
  s.tweens.add({ targets: [el.aura, el.label], alpha: 0, duration: 260, onComplete: () => { el.aura.destroy(); el.label.destroy(); } });
  if (has(e, 'wrathful')) s.hazards.push({ kind: 'burst', x: e.x, y: e.y, r: 120, life: 1.1, total: 1.1, dmg: e.damage * 2.2, tick: 0 });
}

export function updateHazards(s: GameScene, dt: number) {
  const p = s.player;
  for (const h of s.hazards) {
    h.life -= dt;
    const inside = !p.dead && Phaser.Math.Distance.Between(h.x, h.y, p.x, p.y) < h.r + p.radius * 0.5;
    if (h.kind === 'fire') {
      h.tick -= dt;
      if (inside && h.tick <= 0) { h.tick = 0.5; s.damagePlayer(h.dmg); }
    } else if (h.life <= 0) {
      s.cameras.main.shake(160, 0.005);
      sound.play('burst', h);
      if (inside) s.damagePlayer(h.dmg);
    }
  }
  s.hazards = s.hazards.filter((h) => h.life > 0);
}

/** Hazards on the ground, wards and elite health bars. Danger is always verdigris. */
export function drawElites(s: GameScene, g: Phaser.GameObjects.Graphics) {
  for (const h of s.hazards) {
    const k = h.life / h.total;
    if (h.kind === 'fire') {
      g.fillStyle(0x7cc4ae, 0.28 * Math.min(1, k * 2));
      g.fillCircle(h.x, h.y, h.r * (0.8 + 0.2 * Math.sin(s.time.now / 120 + h.x)));
    } else {
      g.lineStyle(3, 0x7cc4ae, 0.9);
      g.strokeCircle(h.x, h.y, h.r);
      g.fillStyle(0x7cc4ae, 0.12 + 0.35 * (1 - k));
      g.fillCircle(h.x, h.y, h.r * (1 - k));
    }
  }
  for (const e of s.enemies) {
    if (!e.alive || !e.elite) continue;
    const el = e.elite;
    const w = e.def.radius * 3.2, x = e.x - w / 2, y = e.y - e.def.radius * 1.3 - 24;
    g.fillStyle(0x0f0b08, 0.9); g.fillRect(x - 2, y - 2, w + 4, 9);
    g.fillStyle(0xd6a24e, 1); g.fillRect(x, y, w * Math.max(0, e.hp / e.maxHp), 5);
    if (el.shieldMax && el.shield > 0) {
      g.fillStyle(0x8fb8ff, 1); g.fillRect(x, y + 5, w * (el.shield / el.shieldMax), 2);
      g.lineStyle(2, 0x8fb8ff, 0.35 + 0.4 * (el.shield / el.shieldMax));
      g.strokeCircle(e.x, e.y, e.def.radius * 1.9);
    }
  }
}

/** Pick which member of a pack becomes the elite: the toughest kind in it. */
export function eliteIndex(comp: (keyof typeof ENEMIES)[]): number {
  let best = 0;
  comp.forEach((id, i) => { if (ENEMIES[id].hp > ENEMIES[comp[best]].hp) best = i; });
  return best;
}
