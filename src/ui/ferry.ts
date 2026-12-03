import { MAX_TIER, ROMAN_TIERS, ZONES, tierSummary, tierToll, type ZoneId } from '../data/zones';
import { callFerryman } from '../game/boss';
import { cross, crossingBlock } from '../game/zones';
import type { GameScene } from '../game/GameScene';

// The ferry panel, opened with T at Charon's Landing: challenge Charon, cross the Styx, and pick a toll tier.

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

let scene: GameScene | null = null;
let dest: ZoneId = 'shore';
let tier = 0;
let wired = false;

export function openFerry(s: GameScene) {
  scene = s;
  if (!wired) wire();
  // Default to the far bank if the hero may go there, at the tier they're on now.
  dest = s.zone === 'shore' && s.bossFight.kills > 0 ? 'asphodel' : s.zone === 'asphodel' ? 'shore' : 'shore';
  tier = Math.min(s.tier, s.tierOpen);
  s.setPaused(true);
  render();
  $('ferry').hidden = false;
}

export const ferryOpen = () => !$('ferry').hidden;

function close() {
  $('ferry').hidden = true;
  scene?.setPaused(false);
}

function wire() {
  wired = true;
  $('ferryClose').addEventListener('click', close);
  $('ferryGo').addEventListener('click', () => { if (scene) cross(scene, dest, tier); });
  $('ferryFight').addEventListener('click', () => {
    if (!scene) return;
    close();
    callFerryman(scene);
  });
  // Esc and P close the panel rather than opening the pause menu; Enter crosses.
  window.addEventListener('keydown', (ev) => {
    if (!ferryOpen()) return;
    if (ev.key === 'Escape' || ev.key === 'p' || ev.key === 'P' || ev.key === 't' || ev.key === 'T') { ev.stopImmediatePropagation(); ev.preventDefault(); close(); }
    else if (ev.key === 'Enter') { ev.stopImmediatePropagation(); ev.preventDefault(); $('ferryGo').click(); }
  }, true);
}

function render() {
  const s = scene!;
  const f = s.bossFight;
  const beaten = f.kills > 0;
  const onShore = s.zone === 'shore';
  $('ferryLine').textContent = !beaten && onShore
    ? '“No coin, no crossing. Best me on my own landing, and I will carry you over.”'
    : onShore ? '“The meadows are grey, and the dog at the gate is hungry. Where to?”' : '“Back to the shore, or a heavier toll for a harder crossing?”';

  // Challenging Charon only happens on his own landing.
  const fight = $<HTMLButtonElement>('ferryFight');
  fight.hidden = !onShore;
  fight.disabled = f.away > 0;
  fight.textContent = f.away > 0 ? `Charon is out on the river · back in ${Math.ceil(f.away)}s` : beaten ? 'Challenge Charon again' : 'Challenge Charon';

  const dests = $('ferryDest');
  dests.innerHTML = '';
  for (const id of ['shore', 'asphodel'] as ZoneId[]) {
    const locked = id === 'asphodel' && !beaten && s.zone !== 'asphodel';
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `destcard${dest === id ? ' on' : ''}${locked ? ' locked' : ''}`;
    b.setAttribute('role', 'radio');
    b.setAttribute('aria-checked', String(dest === id));
    b.disabled = locked;
    const here = s.zone === id ? '<span class="here">You are here</span>' : '';
    const blurb = id === 'shore'
      ? 'Where you washed up. Shades, Bone Hoplites and Lampads. Charon waits at his landing.'
      : locked ? 'Beat Charon to earn passage.' : 'Across the Styx: grey fields of asphodel, tougher dead, better loot. Cerberus guards the Gate of Hades to the south.';
    b.innerHTML = `<b>${ZONES[id].name}</b>${here}<span class="bl">${blurb}</span>`;
    b.addEventListener('click', () => { dest = id; render(); });
    dests.appendChild(b);
  }

  const open = s.tierOpen;
  const tiers = $('ferryTiers');
  tiers.innerHTML = '';
  for (let t = 0; t <= MAX_TIER; t++) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `tierbtn${tier === t ? ' on' : ''}`;
    b.disabled = t > open;
    b.textContent = t === 0 ? 'Ordinary' : ROMAN_TIERS[t];
    b.title = t > open ? (open === 0 ? 'Opens at level 20' : `Beat Cerberus at Toll ${ROMAN_TIERS[open]} to open`) : `${tierToll(t)} obols`;
    b.addEventListener('click', () => { tier = t; render(); });
    tiers.appendChild(b);
  }
  $('ferryTierHint').textContent = open === 0
    ? 'From level 20 the ferryman takes a higher toll for a harder crossing: tougher enemies, denser shores, better loot.'
    : open < MAX_TIER ? `Beat Cerberus at Toll ${ROMAN_TIERS[open]} to open Toll ${ROMAN_TIERS[open + 1]}.` : 'Every tier is open.';
  $('ferrySummary').textContent = tierSummary(tier, dest);

  const go = $<HTMLButtonElement>('ferryGo');
  const why = crossingBlock(s, dest, tier);
  const toll = tierToll(tier);
  const where = dest === s.zone ? 'Stay here' : `Cross to ${ZONES[dest].name}`;
  go.disabled = !!why;
  go.textContent = `${where}${tier ? ` at Toll ${ROMAN_TIERS[tier]}` : ''}${toll ? ` · ${toll} obols` : ''}`;
  if (dest === s.zone && tier !== s.tier) go.textContent = `Pay ${toll} obols · Toll ${tier ? ROMAN_TIERS[tier] : 'lifted'} here`;
  if (dest === s.zone && tier !== s.tier && !toll) go.textContent = 'Lift the toll here';
  $('ferryWhy').textContent = why && why !== "You're already here." ? why : '';
}
