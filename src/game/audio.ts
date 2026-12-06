// Sound and music, made on the fly with the Web Audio API: no sound files to load or license.
//
// Everything runs through three buses (music, effects, and a shared cave reverb) into one master volume. The music is
// an ambient river (filtered brown noise), a slow modal drone and a wandering lyre; when Charon is called it turns into
// a drum pulse that quickens with each phase. Effects are short synthesised recipes, panned and softened by where they
// happen relative to the hero, and rate-limited so a crowd of hits never turns into noise.
//
// Browsers only allow audio after the player clicks or presses a key, so nothing starts until then.

import type { BranchId } from '../data/skills';

export type Sfx =
  | 'hit' | 'crit' | 'kill' | 'eliteKill' | 'hurt' | 'block' | 'absorb' | 'dodge' | 'draught' | 'coin' | 'pickup'
  | 'salvage' | 'equip' | 'buy' | 'reroll' | 'learn' | 'levelup' | 'death' | 'respawn' | 'denied' | 'click'
  | 'swing' | 'enemyFire' | 'burst' | 'wave' | 'mobility'
  | 'drop0' | 'drop1' | 'drop2' | 'drop3' | 'dropDraught'
  | 'charonCall' | 'charonPhase' | 'charonWindup' | 'charonSweep' | 'charonSurge' | 'charonGlide' | 'charonToll' | 'charonDefeat'
  | 'cerberusHowl' | 'cerberusBite' | 'cerberusLand' | 'cerberusBreath' | 'ferry';

export interface AudioSettings { master: number; music: number; sfx: number; muted: boolean }

const KEY = 'styx-audio';
const DEFAULTS: AudioSettings = { master: 0.8, music: 0.55, sfx: 0.8, muted: false };

/** Shortest gap between two plays of the same sound, in seconds. Keeps busy fights readable. */
const MIN_GAP: Partial<Record<Sfx, number>> = {
  hit: 0.045, crit: 0.06, kill: 0.05, coin: 0.05, swing: 0.08, enemyFire: 0.09, hurt: 0.08, block: 0.08, denied: 0.25,
  click: 0.04, drop0: 0.08, drop1: 0.1, burst: 0.08, absorb: 0.1, wave: 0.1,
};
/** Level trims, measured so each sound sits at a sensible loudness against the others. Filtered noise loses a lot. */
const TRIM: Record<string, number> = {
  kill: 2.2, dodge: 3, swing: 2.5, enemyFire: 2, mobility: 2.5, coin: 2, equip: 2, click: 1.5, drop0: 2, drop1: 1.5, absorb: 1.5,
  'cast:Dory': 3, 'cast:Fury of Ares': 2.5, 'cast:Sunfire': 3, 'cast:Fate': 2, 'cast:Shades': 3, 'cast:Asphodel': 2.5, 'cast:Night': 3.5,
  'cast:Styx': 1.8,
};
/** Most effect voices sounding at once. New quiet sounds are dropped past it; important ones always play. */
const MAX_VOICES = 28;
const ALWAYS: Set<Sfx> = new Set(['levelup', 'death', 'charonCall', 'charonPhase', 'charonDefeat', 'cerberusHowl', 'ferry', 'drop2', 'drop3', 'hurt']);
/** Sounds that ring on for more than a second, so their voices are held longer. */
const LONG: Set<string> = new Set(['levelup', 'death', 'respawn', 'eliteKill', 'drop2', 'drop3', 'charonCall', 'charonPhase', 'charonSurge', 'charonToll', 'charonDefeat', 'cerberusHowl', 'cerberusBreath', 'ferry']);

type Ctx = AudioContext;
type Out = AudioNode;

// ------------------------------------------------------------------ small building blocks

/** A gain envelope: silence, a quick rise to peak, then an exponential fall. */
function env(g: GainNode, t: number, attack: number, peak: number, decay: number) {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
}

function tone(ctx: Ctx, out: Out, t: number, o: {
  type?: OscillatorType; f: number; f1?: number; slide?: number; a?: number; d: number; peak: number; detune?: number;
}) {
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = o.type ?? 'sine';
  osc.frequency.setValueAtTime(o.f, t);
  if (o.f1) osc.frequency.exponentialRampToValueAtTime(o.f1, t + (o.slide ?? o.d));
  if (o.detune) osc.detune.value = o.detune;
  env(g, t, o.a ?? 0.005, o.peak, o.d);
  osc.connect(g).connect(out);
  osc.start(t);
  osc.stop(t + (o.a ?? 0.005) + o.d + 0.05);
}

/** Filtered white noise with an envelope; the filter can sweep. */
function noise(ctx: Ctx, out: Out, buf: AudioBuffer, t: number, o: {
  filter?: BiquadFilterType; f: number; f1?: number; q?: number; a?: number; d: number; peak: number;
}) {
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const filt = ctx.createBiquadFilter();
  filt.type = o.filter ?? 'bandpass';
  filt.frequency.setValueAtTime(o.f, t);
  if (o.f1) filt.frequency.exponentialRampToValueAtTime(o.f1, t + (o.a ?? 0.005) + o.d);
  filt.Q.value = o.q ?? 1;
  const g = ctx.createGain();
  env(g, t, o.a ?? 0.005, o.peak, o.d);
  src.connect(filt).connect(g).connect(out);
  const len = (o.a ?? 0.005) + o.d + 0.05;
  src.start(t, Math.random() * Math.max(0, buf.duration - len - 0.01));
  src.stop(t + len);
}

/** A struck bronze bell: a few inharmonic partials that ring and fade at different rates. */
function bell(ctx: Ctx, out: Out, t: number, f: number, peak: number, d: number) {
  const partials: [number, number, number][] = [[0.5, 0.5, 1.4], [1, 1, 1], [1.19, 0.45, 0.7], [1.56, 0.35, 0.55], [2.0, 0.3, 0.45], [2.74, 0.2, 0.3], [4.1, 0.1, 0.18]];
  for (const [m, amp, len] of partials) tone(ctx, out, t, { f: f * m, a: 0.003, d: d * len, peak: peak * amp });
}

/** A plucked lyre string: a bright attack that dulls as it fades. */
function pluck(ctx: Ctx, out: Out, t: number, f: number, peak: number, d = 1.6) {
  const osc = ctx.createOscillator();
  osc.type = 'triangle';
  osc.frequency.value = f;
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(f * 8, t);
  lp.frequency.exponentialRampToValueAtTime(f * 1.2, t + d * 0.6);
  const g = ctx.createGain();
  env(g, t, 0.004, peak, d);
  osc.connect(lp).connect(g).connect(out);
  osc.start(t);
  osc.stop(t + d + 0.1);
  tone(ctx, out, t, { f: f * 2, a: 0.002, d: d * 0.35, peak: peak * 0.25 });
}

// ------------------------------------------------------------------ the sounds

type Recipe = (ctx: Ctx, out: Out, t: number, n: AudioBuffer) => void;
const r = (a: number, b: number) => a + Math.random() * (b - a);

const SFX: Record<Sfx, Recipe> = {
  hit: (c, o, t, n) => {
    noise(c, o, n, t, { f: r(700, 1100), q: 1.2, d: 0.09, peak: 0.35 });
    tone(c, o, t, { f: r(150, 180), f1: 55, d: 0.12, peak: 0.4 });
  },
  crit: (c, o, t, n) => {
    noise(c, o, n, t, { f: 1600, q: 0.9, d: 0.12, peak: 0.45 });
    tone(c, o, t, { f: 180, f1: 50, d: 0.16, peak: 0.5 });
    tone(c, o, t, { type: 'triangle', f: r(1250, 1400), d: 0.28, peak: 0.12 });
    tone(c, o, t, { f: 2650, d: 0.2, peak: 0.06 });
  },
  kill: (c, o, t, n) => {
    noise(c, o, n, t, { f: 1400, f1: 260, q: 2.5, a: 0.02, d: 0.45, peak: 0.28 });
    tone(c, o, t, { f: r(320, 380), f1: 140, a: 0.02, d: 0.4, peak: 0.07 });
  },
  eliteKill: (c, o, t, n) => {
    noise(c, o, n, t, { f: 1800, f1: 180, q: 2, a: 0.02, d: 0.8, peak: 0.35 });
    tone(c, o, t, { f: 90, f1: 40, d: 0.6, peak: 0.5 });
    bell(c, o, t + 0.05, 330, 0.12, 1.4);
  },
  hurt: (c, o, t, n) => {
    tone(c, o, t, { type: 'triangle', f: 110, f1: 45, d: 0.2, peak: 0.55 });
    noise(c, o, n, t, { filter: 'lowpass', f: 900, d: 0.14, peak: 0.4 });
  },
  block: (c, o, t, n) => {
    for (const [f, p] of [[520, 0.16], [1310, 0.1], [2150, 0.07], [3370, 0.04]]) tone(c, o, t, { f: f * r(0.97, 1.03), d: 0.35, peak: p });
    noise(c, o, n, t, { filter: 'highpass', f: 2500, d: 0.05, peak: 0.25 });
  },
  absorb: (c, o, t) => {
    tone(c, o, t, { f: 700, f1: 1000, a: 0.01, d: 0.25, peak: 0.08 });
    tone(c, o, t, { f: 1050, f1: 1500, a: 0.01, d: 0.25, peak: 0.05 });
  },
  dodge: (c, o, t, n) => noise(c, o, n, t, { f: 350, f1: 2200, q: 1.5, a: 0.06, d: 0.18, peak: 0.3 }),
  mobility: (c, o, t, n) => {
    noise(c, o, n, t, { f: 250, f1: 1800, q: 1.2, a: 0.08, d: 0.3, peak: 0.3 });
    tone(c, o, t, { f: 90, f1: 160, a: 0.05, d: 0.25, peak: 0.12 });
  },
  draught: (c, o, t) => {
    for (let i = 0; i < 3; i++) tone(c, o, t + i * 0.09, { f: r(260, 320), f1: r(560, 700), d: 0.07, peak: 0.22 });
    tone(c, o, t + 0.3, { f: 880, d: 0.4, peak: 0.05 });
  },
  coin: (c, o, t) => {
    const f = r(2400, 2800);
    tone(c, o, t, { f, d: 0.12, peak: 0.08 });
    tone(c, o, t + 0.045, { f: f * 1.34, d: 0.18, peak: 0.07 });
  },
  pickup: (c, o, t, n) => {
    noise(c, o, n, t, { f: 1800, q: 0.8, d: 0.05, peak: 0.15 });
    tone(c, o, t, { type: 'triangle', f: 660, f1: 990, d: 0.12, peak: 0.12 });
  },
  salvage: (c, o, t, n) => {
    noise(c, o, n, t, { filter: 'lowpass', f: 1200, d: 0.12, peak: 0.35 });
    tone(c, o, t + 0.08, { f: 2500, d: 0.1, peak: 0.07 });
    tone(c, o, t + 0.13, { f: 3200, d: 0.14, peak: 0.06 });
  },
  equip: (c, o, t, n) => {
    noise(c, o, n, t, { f: 700, q: 0.7, a: 0.01, d: 0.1, peak: 0.25 });
    tone(c, o, t + 0.04, { f: 740, d: 0.22, peak: 0.07 });
    tone(c, o, t + 0.04, { f: 1720, d: 0.15, peak: 0.04 });
  },
  buy: (c, o, t) => {
    for (let i = 0; i < 4; i++) tone(c, o, t + i * 0.05, { f: r(2300, 3200), d: 0.12, peak: 0.07 });
    pluck(c, o, t + 0.2, 587.33, 0.1, 0.6);
  },
  reroll: (c, o, t, n) => {
    noise(c, o, n, t, { f: 600, f1: 3000, q: 3, a: 0.1, d: 0.2, peak: 0.15 });
    pluck(c, o, t + 0.25, 440, 0.1, 0.6);
    pluck(c, o, t + 0.33, 659.25, 0.08, 0.7);
  },
  learn: (c, o, t) => {
    pluck(c, o, t, 587.33, 0.12, 0.8);
    pluck(c, o, t + 0.07, 880, 0.1, 0.9);
  },
  levelup: (c, o, t) => {
    [293.66, 440, 587.33, 739.99, 880].forEach((f, i) => pluck(c, o, t + i * 0.09, f, 0.18, 1.6));
    bell(c, o, t + 0.45, 587.33, 0.1, 2.2);
  },
  death: (c, o, t, n) => {
    tone(c, o, t, { type: 'sawtooth', f: 146.8, f1: 36.7, a: 0.05, slide: 2.2, d: 2.4, peak: 0.12 });
    tone(c, o, t, { type: 'sawtooth', f: 155.6, f1: 38.9, a: 0.05, slide: 2.2, d: 2.4, peak: 0.08 });
    noise(c, o, n, t, { filter: 'lowpass', f: 800, f1: 120, a: 0.1, d: 2, peak: 0.25 });
    bell(c, o, t + 0.1, 110, 0.18, 3);
  },
  respawn: (c, o, t, n) => {
    noise(c, o, n, t, { f: 300, f1: 2400, q: 2, a: 0.5, d: 0.6, peak: 0.12 });
    [293.66, 349.23, 440].forEach((f, i) => pluck(c, o, t + 0.3 + i * 0.12, f, 0.12, 1.2));
  },
  denied: (c, o, t) => tone(c, o, t, { type: 'square', f: 130, d: 0.08, peak: 0.05 }),
  click: (c, o, t, n) => {
    noise(c, o, n, t, { f: 2600, q: 1.5, d: 0.025, peak: 0.12 });
    tone(c, o, t, { f: 520, d: 0.04, peak: 0.04 });
  },
  swing: (c, o, t, n) => noise(c, o, n, t, { f: 500, f1: 1400, q: 1.2, a: 0.04, d: 0.12, peak: 0.16 }),
  enemyFire: (c, o, t, n) => {
    noise(c, o, n, t, { filter: 'lowpass', f: 400, f1: 2000, a: 0.05, d: 0.25, peak: 0.2 });
    tone(c, o, t, { f: 300, f1: 520, a: 0.04, d: 0.2, peak: 0.05 });
  },
  burst: (c, o, t, n) => {
    tone(c, o, t, { f: 85, f1: 32, d: 0.45, peak: 0.6 });
    noise(c, o, n, t, { filter: 'lowpass', f: 1600, f1: 200, d: 0.5, peak: 0.45 });
  },
  wave: (c, o, t, n) => {
    noise(c, o, n, t, { filter: 'lowpass', f: 300, f1: 1400, a: 0.12, d: 0.6, peak: 0.4 });
    noise(c, o, n, t + 0.05, { f: 2200, q: 0.6, a: 0.1, d: 0.5, peak: 0.12 });
  },
  drop0: (c, o, t) => tone(c, o, t, { type: 'triangle', f: 1180, d: 0.08, peak: 0.06 }),
  drop1: (c, o, t) => { pluck(c, o, t, 880, 0.1, 0.7); tone(c, o, t + 0.03, { f: 1760, d: 0.3, peak: 0.03 }); },
  drop2: (c, o, t) => {
    [587.33, 739.99, 880].forEach((f, i) => pluck(c, o, t + i * 0.07, f, 0.14, 1.1));
    bell(c, o, t + 0.2, 1174.66, 0.05, 1.4);
  },
  drop3: (c, o, t, n) => {
    // A unique: Zeus's own thunder. A deep strike and a rolling rumble, a harp sweeping up two octaves, then a
    // shimmering chord of high glass that hangs in the air. Nothing else in the game sounds like it.
    tone(c, o, t, { type: 'triangle', f: 92, f1: 34, d: 1.1, peak: 0.55 });
    noise(c, o, n, t, { filter: 'lowpass', f: 2400, f1: 120, a: 0.004, d: 1.6, peak: 0.42 });
    noise(c, o, n, t + 0.25, { filter: 'lowpass', f: 260, q: 0.7, a: 0.25, d: 1.4, peak: 0.22 });
    // The harp: D Lydian, quick and rising, each string a little brighter.
    const harp = [293.66, 329.63, 369.99, 415.3, 440, 493.88, 554.37, 587.33, 659.25, 739.99, 830.61, 880, 987.77, 1108.73, 1174.66];
    harp.forEach((f, i) => pluck(c, o, t + 0.12 + i * 0.034, f, 0.055 + i * 0.003, 1.2));
    // The glass chord: pure tones with a slow shimmer, swelling in as the harp lands.
    const top = t + 0.12 + harp.length * 0.034;
    for (const [f, peak] of [[1174.66, 0.05], [1479.98, 0.04], [1760, 0.035], [2349.32, 0.025]] as const) {
      for (const dt of [-9, 9]) tone(c, o, top, { f, a: 0.18, d: 2.6, peak: peak * 0.7, detune: dt });
    }
    bell(c, o, top, 587.33, 0.1, 2.8);
  },
  dropDraught: (c, o, t) => { tone(c, o, t, { f: 1500, d: 0.12, peak: 0.06 }); tone(c, o, t + 0.06, { f: 1900, d: 0.15, peak: 0.04 }); },

  charonCall: (c, o, t, n) => {
    // Three tolls of the ferry bell over a long low horn.
    for (let i = 0; i < 3; i++) bell(c, o, t + i * 0.95, 98, 0.3, 3.2);
    tone(c, o, t + 0.2, { type: 'sawtooth', f: 49, a: 0.6, d: 2.6, peak: 0.12 });
    tone(c, o, t + 0.2, { type: 'sawtooth', f: 73.4, a: 0.8, d: 2.4, peak: 0.07 });
    noise(c, o, n, t, { filter: 'lowpass', f: 250, f1: 900, a: 0.8, d: 1.8, peak: 0.25 });
  },
  charonPhase: (c, o, t, n) => {
    bell(c, o, t, 87.3, 0.35, 3.5);
    bell(c, o, t + 0.04, 92.5, 0.2, 3);
    tone(c, o, t, { f: 60, f1: 30, d: 1.4, peak: 0.6 });
    noise(c, o, n, t, { filter: 'lowpass', f: 400, f1: 80, d: 1.6, peak: 0.4 });
  },
  charonWindup: (c, o, t) => {
    // A rising verdigris whine, the sound version of the green telegraph.
    tone(c, o, t, { type: 'triangle', f: 220, f1: 330, a: 0.15, slide: 0.5, d: 0.45, peak: 0.07 });
    tone(c, o, t, { type: 'triangle', f: 233, f1: 350, a: 0.15, slide: 0.5, d: 0.45, peak: 0.05 });
  },
  charonSweep: (c, o, t, n) => {
    noise(c, o, n, t, { f: 200, f1: 1500, q: 0.9, a: 0.05, d: 0.35, peak: 0.55 });
    tone(c, o, t + 0.08, { f: 70, f1: 40, d: 0.3, peak: 0.45 });
  },
  charonSurge: (c, o, t, n) => {
    noise(c, o, n, t, { filter: 'lowpass', f: 200, f1: 1600, a: 0.2, d: 1.1, peak: 0.6 });
    noise(c, o, n, t + 0.1, { f: 3000, q: 0.5, a: 0.2, d: 0.9, peak: 0.12 });
    tone(c, o, t, { f: 55, a: 0.1, d: 1, peak: 0.3 });
  },
  charonGlide: (c, o, t, n) => {
    noise(c, o, n, t, { f: 400, f1: 900, q: 1, a: 0.1, d: 0.6, peak: 0.4 });
    tone(c, o, t, { type: 'sawtooth', f: 55, f1: 45, a: 0.08, d: 0.5, peak: 0.08 });
  },
  charonToll: (c, o, t) => { bell(c, o, t, 196, 0.22, 1.8); bell(c, o, t, 207.65, 0.1, 1.4); },
  cerberusHowl: (c, o, t, n) => {
    // Three throats howling a little apart, over a low growl.
    [[164.81, 0], [196, 0.12], [146.83, 0.24]].forEach(([f, d]) => {
      tone(c, o, t + d, { type: 'sawtooth', f: f * 0.8, f1: f, a: 0.25, slide: 0.4, d: 1.6, peak: 0.06 });
      tone(c, o, t + d, { type: 'triangle', f: f * 1.5, f1: f * 1.2, a: 0.3, d: 1.5, peak: 0.05 });
    });
    noise(c, o, n, t, { filter: 'lowpass', f: 180, f1: 90, a: 0.1, d: 1.8, peak: 0.35 });
  },
  cerberusBite: (c, o, t, n) => {
    // Three quick snaps of the jaws.
    for (let i = 0; i < 3; i++) noise(c, o, n, t + i * 0.05, { f: 900, f1: 300, q: 1.2, d: 0.09, peak: 0.45 });
    tone(c, o, t, { f: 90, f1: 50, d: 0.2, peak: 0.35 });
  },
  cerberusLand: (c, o, t, n) => {
    tone(c, o, t, { f: 70, f1: 32, d: 0.5, peak: 0.6 });
    noise(c, o, n, t, { filter: 'lowpass', f: 500, f1: 90, d: 0.6, peak: 0.45 });
  },
  cerberusBreath: (c, o, t, n) => {
    // A roaring rush of soulfire.
    noise(c, o, n, t, { filter: 'lowpass', f: 300, f1: 1400, a: 0.15, d: 1.3, peak: 0.45 });
    noise(c, o, n, t + 0.05, { f: 2200, q: 0.6, a: 0.2, d: 1.1, peak: 0.1 });
    tone(c, o, t, { type: 'sawtooth', f: 62, f1: 48, a: 0.1, d: 1.2, peak: 0.07 });
  },
  ferry: (c, o, t, n) => {
    // A single ferry bell, and the oar in the water.
    bell(c, o, t, 130.81, 0.22, 2.6);
    noise(c, o, n, t + 0.3, { filter: 'lowpass', f: 300, f1: 900, a: 0.3, d: 1.2, peak: 0.2 });
  },
  charonDefeat: (c, o, t, n) => {
    bell(c, o, t, 73.4, 0.4, 5);
    noise(c, o, n, t, { filter: 'lowpass', f: 1200, f1: 100, a: 0.05, d: 2.5, peak: 0.4 });
    [293.66, 369.99, 440, 587.33, 739.99, 880].forEach((f, i) => pluck(c, o, t + 1 + i * 0.13, f, 0.15, 2.2));
    bell(c, o, t + 1.9, 587.33, 0.12, 3);
  },
};

/** Each branch's casting sound, so skills from one school share a voice. */
const CAST: Record<BranchId, Recipe> = {
  Phalanx: (c, o, t, n) => { tone(c, o, t, { f: 120, f1: 60, d: 0.15, peak: 0.4 }); tone(c, o, t, { f: 610, d: 0.25, peak: 0.08 }); noise(c, o, n, t, { filter: 'lowpass', f: 700, d: 0.1, peak: 0.25 }); },
  Dory: (c, o, t, n) => noise(c, o, n, t, { f: 900, f1: 2600, q: 2, a: 0.02, d: 0.1, peak: 0.25 }),
  'Fury of Ares': (c, o, t, n) => { noise(c, o, n, t, { f: 300, f1: 1500, q: 1, a: 0.04, d: 0.2, peak: 0.35 }); tone(c, o, t, { type: 'sawtooth', f: 82, f1: 60, d: 0.25, peak: 0.08 }); },
  Sunfire: (c, o, t, n) => { noise(c, o, n, t, { filter: 'lowpass', f: 500, f1: 3000, a: 0.05, d: 0.25, peak: 0.25 }); tone(c, o, t, { f: 880, f1: 1320, a: 0.02, d: 0.25, peak: 0.05 }); },
  Storm: (c, o, t, n) => {
    for (let i = 0; i < 3; i++) tone(c, o, t + i * 0.025, { type: 'sawtooth', f: r(900, 2400), f1: r(150, 400), d: 0.06, peak: 0.07 });
    noise(c, o, n, t, { filter: 'highpass', f: 3000, d: 0.15, peak: 0.25 });
  },
  Fate: (c, o, t) => { for (const f of [1318.5, 1975.5]) tone(c, o, t, { f: f * r(0.995, 1.005), a: 0.01, d: 0.45, peak: 0.06 }); },
  Shades: (c, o, t) => {
    const osc = c.createOscillator(), g = c.createGain(), lfo = c.createOscillator(), lg = c.createGain();
    osc.frequency.setValueAtTime(r(520, 600), t); osc.frequency.exponentialRampToValueAtTime(380, t + 0.5);
    lfo.frequency.value = 7; lg.gain.value = 12; lfo.connect(lg).connect(osc.frequency);
    env(g, t, 0.08, 0.07, 0.45);
    osc.connect(g).connect(o); osc.start(t); lfo.start(t); osc.stop(t + 0.6); lfo.stop(t + 0.6);
  },
  Styx: (c, o, t, n) => {
    noise(c, o, n, t, { filter: 'lowpass', f: 300, f1: 900, a: 0.05, d: 0.3, peak: 0.3 });
    for (let i = 0; i < 2; i++) tone(c, o, t + 0.05 + i * 0.08, { f: r(200, 260), f1: r(400, 520), d: 0.06, peak: 0.1 });
  },
  Asphodel: (c, o, t) => { tone(c, o, t, { type: 'sawtooth', f: 260, f1: 110, a: 0.05, d: 0.35, peak: 0.05 }); tone(c, o, t, { f: 520, f1: 220, a: 0.05, d: 0.35, peak: 0.05 }); },
  Bow: (c, o, t, n) => { pluck(c, o, t, r(98, 110), 0.25, 0.3); noise(c, o, n, t + 0.02, { f: 2500, f1: 1000, q: 2, d: 0.1, peak: 0.12 }); },
  Snares: (c, o, t, n) => { noise(c, o, n, t, { filter: 'highpass', f: 2000, d: 0.03, peak: 0.3 }); tone(c, o, t, { f: 1450, d: 0.18, peak: 0.06 }); tone(c, o, t, { f: 3100, d: 0.1, peak: 0.03 }); },
  Night: (c, o, t, n) => { noise(c, o, n, t, { f: 700, f1: 300, q: 1.5, a: 0.03, d: 0.18, peak: 0.22 }); tone(c, o, t, { f: 740, d: 0.3, peak: 0.025 }); },
  // Ascension archetypes: each starts from its class's nearest branch voice, with a touch of its own.
  Myrmidon: (c, o, t, n) => { noise(c, o, n, t, { f: 400, f1: 2200, q: 1, a: 0.02, d: 0.22, peak: 0.4 }); tone(c, o, t, { type: 'sawtooth', f: 110, f1: 70, d: 0.2, peak: 0.1 }); },
  Strategos: (c, o, t) => { tone(c, o, t, { f: 120, f1: 80, d: 0.2, peak: 0.35 }); bell(c, o, t + 0.05, 392, 0.08, 0.9); bell(c, o, t + 0.05, 587.33, 0.05, 0.8); },
  'Pythia of Delphi': (c, o, t, n) => { noise(c, o, n, t, { filter: 'highpass', f: 2500, f1: 5000, a: 0.08, d: 0.45, peak: 0.18 }); tone(c, o, t, { f: 880, f1: 660, a: 0.03, d: 0.35, peak: 0.05 }); },
  'Voice of Dodona': (c, o, t, n) => { noise(c, o, n, t, { filter: 'lowpass', f: 600, f1: 2000, a: 0.1, d: 0.5, peak: 0.25 }); noise(c, o, n, t + 0.15, { filter: 'highpass', f: 3000, d: 0.15, peak: 0.25 }); },
  'Reaper of Thanatos': (c, o, t, n) => { noise(c, o, n, t, { f: 1800, f1: 600, q: 2, a: 0.02, d: 0.25, peak: 0.3 }); tone(c, o, t, { f: 220, f1: 110, a: 0.03, d: 0.4, peak: 0.06 }); },
  'Torchbearer of Hecate': (c, o, t, n) => { noise(c, o, n, t, { filter: 'lowpass', f: 300, f1: 1800, a: 0.06, d: 0.6, peak: 0.35 }); tone(c, o, t, { type: 'sawtooth', f: 146.8, f1: 138.6, a: 0.1, d: 0.5, peak: 0.04 }); },
  Amazon: (c, o, t, n) => { pluck(c, o, t, r(110, 123), 0.25, 0.3); noise(c, o, n, t, { f: 500, f1: 2000, q: 1, a: 0.02, d: 0.18, peak: 0.3 }); },
  'Moon-Sworn of Selene': (c, o, t) => { for (const f of [987.77, 1318.5, 1760]) tone(c, o, t + r(0, 0.06), { f, a: 0.05, d: 0.7, peak: 0.04 }); },
};

// ------------------------------------------------------------------ music

// D Phrygian: dark, with a flat second that suits the river of the dead.
const LYRE = [293.66, 311.13, 349.23, 392, 440, 466.16, 523.25, 587.33, 622.25, 698.46];
// The drone's chords: roots and fifths, each held for a while.
const CHORDS = [73.42, 58.27, 65.41, 55.0];

class Music {
  private nextNote = 0;
  private beat = 0;
  private nextBeat = 0;
  private chord = 0;
  private nextChord = 0;
  private melody = 4;
  private drones: OscillatorNode[] = [];
  private tension: OscillatorNode;
  private tensionGain: GainNode;
  private calmGain: GainNode;
  private bossGain: GainNode;
  private riverFilter: BiquadFilterNode;
  /** 0 for the open shore, 1 to 3 for Charon's phases. */
  boss = 0;

  constructor(private ctx: Ctx, out: Out, private verb: Out, private noiseBuf: AudioBuffer, brown: AudioBuffer) {
    const t = ctx.currentTime;
    this.calmGain = ctx.createGain(); this.calmGain.gain.value = 1; this.calmGain.connect(out);
    this.bossGain = ctx.createGain(); this.bossGain.gain.value = 0; this.bossGain.connect(out);

    // The river: brown noise under a slowly breathing low-pass filter, with a little hiss on top.
    const river = ctx.createBufferSource(); river.buffer = brown; river.loop = true;
    this.riverFilter = ctx.createBiquadFilter(); this.riverFilter.type = 'lowpass'; this.riverFilter.frequency.value = 420;
    const lfo = ctx.createOscillator(); lfo.frequency.value = 0.07;
    const lfoAmt = ctx.createGain(); lfoAmt.gain.value = 160;
    lfo.connect(lfoAmt).connect(this.riverFilter.frequency);
    const rg = ctx.createGain(); rg.gain.value = 0.55;
    river.connect(this.riverFilter).connect(rg).connect(out);
    const hiss = ctx.createBufferSource(); hiss.buffer = noiseBuf; hiss.loop = true;
    const hf = ctx.createBiquadFilter(); hf.type = 'bandpass'; hf.frequency.value = 2400; hf.Q.value = 0.6;
    const hg = ctx.createGain(); hg.gain.value = 0.012;
    const lfo2 = ctx.createOscillator(); lfo2.frequency.value = 0.11;
    const lfo2Amt = ctx.createGain(); lfo2Amt.gain.value = 0.008;
    lfo2.connect(lfo2Amt).connect(hg.gain);
    hiss.connect(hf).connect(hg).connect(out);
    river.start(t); hiss.start(t); lfo.start(t); lfo2.start(t);

    // The drone: root, fifth and octave through a dark filter, fading in.
    const dl = ctx.createBiquadFilter(); dl.type = 'lowpass'; dl.frequency.value = 340; dl.Q.value = 0.8;
    const dlfo = ctx.createOscillator(); dlfo.frequency.value = 0.045;
    const dlfoAmt = ctx.createGain(); dlfoAmt.gain.value = 110;
    dlfo.connect(dlfoAmt).connect(dl.frequency); dlfo.start(t);
    const dg = ctx.createGain(); dg.gain.setValueAtTime(0.0001, t); dg.gain.exponentialRampToValueAtTime(0.07, t + 6);
    dl.connect(dg); dg.connect(out); dg.connect(verb);
    for (const [m, det] of [[1, -4], [1.5, 3], [2, 5], [1, 6]] as const) {
      const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = CHORDS[0] * m; o.detune.value = det;
      o.connect(dl); o.start(t); this.drones.push(o);
    }
    // A minor second above the root, only heard during the fight.
    this.tension = ctx.createOscillator(); this.tension.type = 'sawtooth'; this.tension.frequency.value = CHORDS[0] * 1.0595;
    this.tensionGain = ctx.createGain(); this.tensionGain.gain.value = 0;
    this.tension.connect(this.tensionGain).connect(dl); this.tension.start(t);

    this.nextNote = t + 2.5;
    this.nextChord = t + 14;
    this.nextBeat = t + 0.1;
  }

  setBoss(phase: number) {
    if (phase === this.boss) return;
    const t = this.ctx.currentTime;
    const was = this.boss;
    this.boss = phase;
    this.calmGain.gain.setTargetAtTime(phase ? 0.25 : 1, t, 0.8);
    this.bossGain.gain.setTargetAtTime(phase ? 1 : 0, t, phase ? 0.3 : 1.5);
    this.tensionGain.gain.setTargetAtTime(phase >= 2 ? 0.6 : 0, t, 1);
    this.riverFilter.frequency.setTargetAtTime(phase ? 300 + phase * 120 : 420, t, 1);
    if (!was && phase) { this.nextBeat = t + 1.2; this.beat = 0; }
  }

  /** Schedules what falls in the next stretch of time. Called a few times a second. */
  schedule() {
    const ctx = this.ctx;
    const ahead = ctx.currentTime + 0.35;
    // Drone chord changes.
    while (this.nextChord < ahead) {
      const pool = this.boss ? [0, 1] : [0, 1, 2, 3];
      this.chord = pool[(pool.indexOf(this.chord) + 1 + Math.floor(Math.random() * (pool.length - 1))) % pool.length] ?? 0;
      const root = CHORDS[this.chord];
      [1, 1.5, 2, 1].forEach((m, i) => this.drones[i].frequency.setTargetAtTime(root * m, this.nextChord, 1.8));
      this.tension.frequency.setTargetAtTime(root * 1.0595, this.nextChord, 1.8);
      this.nextChord += this.boss ? 8 : r(12, 20);
    }
    // The lyre wanders the scale, a step or two at a time, with long rests. During the fight it falls quiet.
    while (this.nextNote < ahead) {
      if (!this.boss && Math.random() < 0.75) {
        this.melody = Math.max(0, Math.min(LYRE.length - 1, this.melody + [-2, -1, -1, 1, 1, 2][Math.floor(Math.random() * 6)]));
        const f = LYRE[this.melody];
        pluck(ctx, this.calmGain, this.nextNote, f, 0.045, 2.2);
        pluck(ctx, this.verb, this.nextNote, f, 0.04, 2.2);
        if (Math.random() < 0.2) pluck(ctx, this.verb, this.nextNote + 0.12, f / 2, 0.035, 2.4);
      }
      this.nextNote += this.boss ? 1 : [0.9, 1.4, 1.8, 2.6, 3.4][Math.floor(Math.random() * 5)];
    }
    // The fight's drum: a slow heartbeat in phase 1, quicker and fuller with each phase.
    if (!this.boss) { this.nextBeat = Math.max(this.nextBeat, ctx.currentTime); return; }
    const bpm = [0, 76, 92, 112][this.boss];
    while (this.nextBeat < ahead) {
      const t = this.nextBeat, step = this.beat % 8;
      const g = this.bossGain;
      if (step === 0 || step === 4 || (this.boss >= 2 && step === 6) || (this.boss >= 3 && step % 2 === 0)) {
        const strong = step === 0;
        tone(ctx, g, t, { f: strong ? 72 : 64, f1: 36, d: strong ? 0.5 : 0.35, peak: strong ? 0.5 : 0.32 });
        noise(ctx, g, this.noiseBuf, t, { filter: 'lowpass', f: 300, d: 0.12, peak: strong ? 0.18 : 0.1 });
      }
      if (this.boss >= 2 && step % 2 === 1) noise(ctx, g, this.noiseBuf, t, { filter: 'highpass', f: 5000, d: 0.04, peak: 0.03 });
      // A low string ostinato on the off beats.
      if (step === 2 || step === 7) {
        const root = CHORDS[this.chord] * 2;
        tone(ctx, g, t, { type: 'sawtooth', f: step === 2 ? root : root * 1.0595, a: 0.02, d: 0.35, peak: 0.035 });
      }
      // The ferry bell at the top of every fourth bar.
      if (this.beat % 32 === 0) bell(ctx, this.verb, t, 98, 0.06, 3);
      this.beat++;
      this.nextBeat += 60 / bpm / 2;
    }
  }
}

// ------------------------------------------------------------------ the engine

class AudioEngine {
  settings: AudioSettings = { ...DEFAULTS };
  private ctx: Ctx | null = null;
  private master!: GainNode;
  private musicBus!: GainNode;
  private sfxBus!: GainNode;
  private duck!: GainNode;
  private verb!: ConvolverNode;
  private sfxVerb!: GainNode;
  private noiseBuf!: AudioBuffer;
  private music: Music | null = null;
  private last = new Map<string, number>();
  private voices = 0;
  private bossPhase = 0;
  /** Where the hero is, for panning and distance. Set by the game scene. */
  listener: (() => { x: number; y: number }) | null = null;

  constructor() {
    try {
      const s = JSON.parse(localStorage.getItem(KEY) ?? 'null');
      if (s && typeof s === 'object') this.settings = { ...DEFAULTS, ...s };
    } catch { /* storage blocked or corrupt: use the defaults */ }
  }

  /** Starts audio on the first click or key press, as browsers require. Safe to call more than once. */
  unlockOnGesture() {
    const go = () => {
      this.start();
      if (this.ctx?.state === 'running') {
        window.removeEventListener('pointerdown', go, true);
        window.removeEventListener('keydown', go, true);
      }
    };
    window.addEventListener('pointerdown', go, true);
    window.addEventListener('keydown', go, true);
    // Save the CPU while the tab is hidden.
    document.addEventListener('visibilitychange', () => {
      if (!this.ctx) return;
      if (document.hidden) void this.ctx.suspend(); else void this.ctx.resume();
    });
  }

  private start() {
    if (this.ctx) { if (this.ctx.state === 'suspended' && !document.hidden) void this.ctx.resume(); return; }
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    const ctx = new AC();
    this.ctx = ctx;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14; comp.ratio.value = 4; comp.attack.value = 0.005; comp.release.value = 0.2;
    comp.connect(ctx.destination);
    this.master = ctx.createGain(); this.master.connect(comp);
    this.musicBus = ctx.createGain(); this.duck = ctx.createGain();
    this.musicBus.connect(this.duck).connect(this.master);
    this.sfxBus = ctx.createGain(); this.sfxBus.connect(this.master);

    const rate = ctx.sampleRate;
    this.noiseBuf = ctx.createBuffer(1, rate * 2, rate);
    const nd = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    const brown = ctx.createBuffer(1, rate * 6, rate);
    const bd = brown.getChannelData(0);
    let last = 0;
    for (let i = 0; i < bd.length; i++) { last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; bd[i] = last * 3.5; }
    // Blend the loop's ends so it repeats without a click.
    const fade = rate * 0.5;
    for (let i = 0; i < fade; i++) { const k = i / fade; bd[i] = bd[i] * k + bd[bd.length - fade + i] * (1 - k); }

    // A long, dark cave reverb shared by the music and, more lightly, the effects.
    this.verb = ctx.createConvolver();
    const len = rate * 3.2;
    const ir = ctx.createBuffer(2, len, rate);
    for (let ch = 0; ch < 2; ch++) {
      const d = ir.getChannelData(ch);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2) * (i < rate * 0.02 ? i / (rate * 0.02) : 1);
    }
    this.verb.buffer = ir;
    const verbOut = ctx.createGain(); verbOut.gain.value = 0.55;
    this.verb.connect(verbOut).connect(this.musicBus);
    this.sfxVerb = ctx.createGain(); this.sfxVerb.gain.value = 0.35;
    this.sfxBus.connect(this.sfxVerb).connect(this.verb);

    this.apply();
    this.music = new Music(ctx, this.musicBus, this.verb, this.noiseBuf, brown);
    this.music.setBoss(this.bossPhase);
    setInterval(() => { if (ctx.state === 'running') this.music?.schedule(); }, 100);
  }

  /** Applies the volume settings, and saves them. */
  apply() {
    try { localStorage.setItem(KEY, JSON.stringify(this.settings)); } catch { /* storage blocked */ }
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const s = this.settings;
    // Volume sliders feel more even on a squared curve.
    this.master.gain.setTargetAtTime(s.muted ? 0 : s.master * s.master, t, 0.03);
    this.musicBus.gain.setTargetAtTime(s.music * s.music, t, 0.03);
    this.sfxBus.gain.setTargetAtTime(s.sfx * s.sfx, t, 0.03);
  }

  set(patch: Partial<AudioSettings>) { this.settings = { ...this.settings, ...patch }; this.apply(); }
  toggleMute() { this.set({ muted: !this.settings.muted }); return this.settings.muted; }

  /** Plays an effect. Give a world position to pan it and soften it with distance from the hero. */
  play(name: Sfx, at?: { x: number; y: number }, volume = 1) {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running' || this.settings.muted) return;
    const recipe = SFX[name];
    this.voice(name, recipe, at, volume);
  }

  /** The sound of casting a skill, by its branch. Mobility skills add a rush of air. */
  cast(branch: BranchId, opts: { basic?: boolean; mobility?: boolean; echo?: boolean } = {}) {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running' || this.settings.muted) return;
    this.voice(`cast:${branch}`, CAST[branch], undefined, opts.basic ? 0.55 : opts.echo ? 0.6 : 0.9, 0.05);
    if (opts.mobility) this.play('mobility');
  }

  private voice(key: string, recipe: Recipe, at: { x: number; y: number } | undefined, volume: number, gap?: number) {
    const ctx = this.ctx!;
    const now = ctx.currentTime;
    const minGap = gap ?? MIN_GAP[key as Sfx] ?? 0.02;
    if (now - (this.last.get(key) ?? -1) < minGap) return;
    if (this.voices >= MAX_VOICES && !ALWAYS.has(key as Sfx)) return;
    this.last.set(key, now);
    let pan = 0;
    if (at && this.listener) {
      const l = this.listener();
      const dx = at.x - l.x, dy = at.y - l.y;
      const d = Math.hypot(dx, dy);
      pan = Math.max(-0.7, Math.min(0.7, dx / 600));
      volume *= Math.max(0.12, Math.min(1, 1 - (d - 350) / 900));
    }
    const g = ctx.createGain();
    g.gain.value = volume * (TRIM[key] ?? 1);
    let node: AudioNode = g;
    if (pan && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = pan; g.connect(p); node = p; }
    node.connect(this.sfxBus);
    recipe(ctx, g, now + 0.005, this.noiseBuf);
    this.voices++;
    setTimeout(() => { this.voices--; try { node.disconnect(); g.disconnect(); } catch { /* already gone */ } }, LONG.has(key) ? 6000 : 1500);
  }

  /** 0 for the open shore; 1 to 3 while Charon fights, by phase. */
  setBoss(phase: number) {
    this.bossPhase = phase;
    this.music?.setBoss(phase);
  }

  /** Softens the music while the game is paused or a panel is open. */
  setPaused(paused: boolean) {
    if (!this.ctx) return;
    this.duck.gain.setTargetAtTime(paused ? 0.4 : 1, this.ctx.currentTime, 0.25);
  }
}

export const sound = new AudioEngine();

/** Wires the Sound section of the pause menu, the M key, and click sounds on the HUD's buttons. */
export function bindSoundSettings(onMuteKey: (muted: boolean) => void) {
  sound.unlockOnGesture();
  const s = sound.settings;
  for (const k of ['master', 'music', 'sfx'] as const) {
    const input = document.getElementById(`vol-${k}`) as HTMLInputElement | null;
    const out = document.getElementById(`vol-${k}-val`);
    if (!input) continue;
    input.value = String(Math.round(s[k] * 100));
    if (out) out.textContent = `${input.value}%`;
    input.addEventListener('input', () => {
      sound.set({ [k]: Number(input.value) / 100 });
      if (out) out.textContent = `${input.value}%`;
    });
    if (k === 'sfx') input.addEventListener('change', () => sound.play('coin'));
  }
  const mute = document.getElementById('vol-mute') as HTMLInputElement | null;
  if (mute) {
    mute.checked = s.muted;
    mute.addEventListener('change', () => sound.set({ muted: mute.checked }));
  }
  window.addEventListener('keydown', (ev) => {
    if (ev.repeat || (ev.key !== 'm' && ev.key !== 'M')) return;
    if ((ev.target as HTMLElement | null)?.closest?.('textarea, input:not([type=range]):not([type=checkbox])')) return;
    const muted = sound.toggleMute();
    if (mute) mute.checked = muted;
    onMuteKey(muted);
  });
  // A soft click for every HUD button.
  document.getElementById('hud')?.addEventListener('click', (ev) => {
    if ((ev.target as HTMLElement | null)?.closest?.('button, .tab, summary, label')) sound.play('click');
  });
}
