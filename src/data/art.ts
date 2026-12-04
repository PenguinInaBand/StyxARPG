// Every piece of art the game loads. To swap in your own drawing, replace the
// file in public/assets with one of the same name. A .png works too: change
// the extension here. Templates and sizes are described in ART.md.

export interface ArtEntry {
  key: string;
  file: string;
  /** Size of the source drawing in its own units (the SVG viewBox). */
  w: number;
  h: number;
}

export const HERO_TEMPLATE = { w: 128, h: 176, originX: 64 / 128, originY: 112 / 176 };

export const ART: ArtEntry[] = [
  { key: 'hoplite-spear', file: 'hero/hoplite-spear.svg', w: 128, h: 176 },
  { key: 'hoplite-cloak', file: 'hero/hoplite-cloak.svg', w: 128, h: 176 },
  { key: 'hoplite-tunic', file: 'hero/hoplite-tunic.svg', w: 128, h: 176 },
  { key: 'hoplite-shield', file: 'hero/hoplite-shield.svg', w: 128, h: 176 },
  { key: 'hoplite-helmet', file: 'hero/hoplite-helmet.svg', w: 128, h: 176 },
  { key: 'oracle-staff', file: 'hero/oracle-staff.svg', w: 128, h: 176 },
  { key: 'oracle-robe', file: 'hero/oracle-robe.svg', w: 128, h: 176 },
  { key: 'oracle-tunic', file: 'hero/oracle-tunic.svg', w: 128, h: 176 },
  { key: 'oracle-censer', file: 'hero/oracle-censer.svg', w: 128, h: 176 },
  { key: 'oracle-laurel', file: 'hero/oracle-laurel.svg', w: 128, h: 176 },
  { key: 'psychopomp-wand', file: 'hero/psychopomp-wand.svg', w: 128, h: 176 },
  { key: 'psychopomp-shroud', file: 'hero/psychopomp-shroud.svg', w: 128, h: 176 },
  { key: 'psychopomp-tunic', file: 'hero/psychopomp-tunic.svg', w: 128, h: 176 },
  { key: 'psychopomp-torch', file: 'hero/psychopomp-torch.svg', w: 128, h: 176 },
  { key: 'psychopomp-hood', file: 'hero/psychopomp-hood.svg', w: 128, h: 176 },
  { key: 'huntress-bow', file: 'hero/huntress-bow.svg', w: 128, h: 176 },
  { key: 'huntress-cloak', file: 'hero/huntress-cloak.svg', w: 128, h: 176 },
  { key: 'huntress-tunic', file: 'hero/huntress-tunic.svg', w: 128, h: 176 },
  { key: 'huntress-quiver', file: 'hero/huntress-quiver.svg', w: 128, h: 176 },
  { key: 'huntress-hair', file: 'hero/huntress-hair.svg', w: 128, h: 176 },
  { key: 'shade', file: 'enemies/shade.svg', w: 80, h: 80 },
  { key: 'bone-hoplite', file: 'enemies/bone-hoplite.svg', w: 80, h: 80 },
  { key: 'lampad', file: 'enemies/lampad.svg', w: 80, h: 80 },
  { key: 'harpy', file: 'enemies/harpy.svg', w: 80, h: 80 },
  { key: 'bronze-bull', file: 'enemies/bronze-bull.svg', w: 80, h: 80 },
  { key: 'ker', file: 'enemies/ker.svg', w: 80, h: 80 },
  { key: 'charon', file: 'enemies/charon.svg', w: 80, h: 80 },
  { key: 'cerberus', file: 'enemies/cerberus.svg', w: 80, h: 80 },
  { key: 'hound', file: 'allies/hound.svg', w: 80, h: 80 },
  { key: 'column', file: 'props/column.svg', w: 64, h: 64 },
  { key: 'ferry', file: 'props/ferry.svg', w: 240, h: 80 },
];

/** Art is loaded at this multiple of its source size, then drawn at half, so it stays sharp. */
export const ART_RES = 2;
