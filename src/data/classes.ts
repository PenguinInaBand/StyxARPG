// The playable classes. Each has its own resource, starting gear, art and skill tree.

export type ClassId = 'hoplite' | 'oracle' | 'psychopomp' | 'huntress';

export interface ClassInfo {
  id: ClassId;
  name: string;
  /** One line for the class picker. */
  blurb: string;
  /** What the resource bar is called. */
  resource: string;
  /** CSS colour of the resource bar. */
  resourceColor: string;
  /** Resource gained per second, all the time. The Hoplite builds Valor by hitting instead. */
  regen: number;
  /** The skill on left click. It is always known and can't be moved. */
  primary: 'thrust' | 'sunbolt' | 'styxTouch' | 'looseArrow';
  baseHealth: number;
  healthPerLevel: number;
  armorPerLevel: number;
  /** Art keys for the five hero parts, in drawing order. */
  art: { weapon: string; cloak: string; body: string; offhand: string; head: string };
  /** Item types the class starts with in its hands. */
  starter: { mainHand: 'spear' | 'staff' | 'kerykeion' | 'bow'; offHand: 'shield' | 'censer' | 'torch' | 'quiver' };
}

export const CLASSES: Record<ClassId, ClassInfo> = {
  hoplite: {
    id: 'hoplite', name: 'Hoplite', resource: 'Valor', resourceColor: '#3d5c9a', regen: 0, primary: 'thrust',
    blurb: 'A spear and shield fighter. Builds Valor by landing hits, and spends it on heavy strikes.',
    baseHealth: 100, healthPerLevel: 12, armorPerLevel: 1.5,
    art: { weapon: 'hoplite-spear', cloak: 'hoplite-cloak', body: 'hoplite-tunic', offhand: 'hoplite-shield', head: 'hoplite-helmet' },
    starter: { mainHand: 'spear', offHand: 'shield' },
  },
  oracle: {
    id: 'oracle', name: 'Oracle', resource: 'Insight', resourceColor: '#c98a2e', regen: 11, primary: 'sunbolt',
    blurb: "Apollo's seer. Casts sunfire, lightning and fate from range. Insight refills on its own.",
    baseHealth: 85, healthPerLevel: 10, armorPerLevel: 0.8,
    art: { weapon: 'oracle-staff', cloak: 'oracle-robe', body: 'oracle-tunic', offhand: 'oracle-censer', head: 'oracle-laurel' },
    starter: { mainHand: 'staff', offHand: 'censer' },
  },
  psychopomp: {
    id: 'psychopomp', name: 'Psychopomp', resource: 'Souls', resourceColor: '#5fa893', regen: 3, primary: 'styxTouch',
    blurb: 'A guide of the dead. Raises shades, curses with river water and drains life. Kills and hits give Souls.',
    baseHealth: 90, healthPerLevel: 11, armorPerLevel: 1,
    art: { weapon: 'psychopomp-wand', cloak: 'psychopomp-shroud', body: 'psychopomp-tunic', offhand: 'psychopomp-torch', head: 'psychopomp-hood' },
    starter: { mainHand: 'kerykeion', offHand: 'torch' },
  },
  huntress: {
    id: 'huntress', name: 'Huntress', resource: 'Focus', resourceColor: '#8b9bc2', regen: 5, primary: 'looseArrow',
    blurb: 'A night hunter of Artemis. Shoots, sets snares, looses hounds and vanishes into the dark. Hits and dodges give Focus.',
    baseHealth: 88, healthPerLevel: 10, armorPerLevel: 0.9,
    art: { weapon: 'huntress-bow', cloak: 'huntress-cloak', body: 'huntress-tunic', offhand: 'huntress-quiver', head: 'huntress-hair' },
    starter: { mainHand: 'bow', offHand: 'quiver' },
  },
};

export const CLASS_IDS: ClassId[] = ['hoplite', 'oracle', 'psychopomp', 'huntress'];

const CLASS_KEY = 'styx-class';

/** The class picked on the title screen. Older saves are all Hoplites. */
export function currentClass(): ClassId {
  try {
    const c = localStorage.getItem(CLASS_KEY);
    return c === 'oracle' || c === 'psychopomp' || c === 'huntress' ? c : 'hoplite';
  } catch {
    return 'hoplite';
  }
}

export function setCurrentClass(id: ClassId) {
  try { localStorage.setItem(CLASS_KEY, id); } catch { /* storage blocked */ }
}
