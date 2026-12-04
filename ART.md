# Art guide

Every drawing in the game is a file in `public/assets/`. To use your own art, save over the file with the same name and reload the game. Nothing else needs to change.

The current files are stand-ins drawn as SVG. You can replace them with SVG or PNG. If you use PNG, change the file extension for that entry in `src/data/art.ts`.

## Rules for every drawing

- Seen from directly above.
- Facing **up** (north). The game rotates it to face the right way.
- Light falls from the top left. Shade with 2 or 3 soft tones, without heavy black outlines.
- Transparent background.
- Stick to the palette: umber, flagstone, marble, bronze ochre, cinnabar, lapis, verdigris and gold leaf. Verdigris is only for danger and Underworld magic, and gold is only for loot.

## Hero parts

The Hoplite is made of 5 separate parts, which the game moves to animate attacks. Every part uses the **same canvas**, so they line up when stacked.

- Canvas: **128 × 176** units (or 256 × 352 px for PNG).
- The character stands at the point **64 from the left, 112 from the top**. That point is the centre of the body.
- Draw each part where it sits on the finished character, and leave the rest of the canvas empty.

| File | Part | Notes |
| --- | --- | --- |
| `hero/hoplite-spear.svg` | Spear | In the right hand. The game slides it forward for Thrust and swings it for Sweeping Strike. |
| `hero/hoplite-cloak.svg` | Cloak | Behind the body. |
| `hero/hoplite-tunic.svg` | Tunic, shoulders and right hand | |
| `hero/hoplite-shield.svg` | Shield | On the left arm. The game pushes it forward for Shield Bash. |
| `hero/hoplite-helmet.svg` | Helmet and crest | Drawn on top of everything. |
| `hero/oracle-staff.svg` | Oracle's sun staff | In the right hand, like the spear. Nudged forward when she casts Sunbolt. |
| `hero/oracle-robe.svg` | Oracle's mantle | Behind the body. |
| `hero/oracle-tunic.svg` | Chiton, shoulders and both hands | |
| `hero/oracle-censer.svg` | Censer with sacred flame | In the left hand, where the shield goes. |
| `hero/oracle-laurel.svg` | Hair and laurel wreath | Drawn on top of everything. |
| `hero/psychopomp-wand.svg` | Herald's wand (kerykeion) with snakes and wings | In the right hand, like the spear. |
| `hero/psychopomp-shroud.svg` | Grey burial shroud | Behind the body. |
| `hero/psychopomp-tunic.svg` | Dark chiton, shoulders and both hands | |
| `hero/psychopomp-torch.svg` | Grave torch with a pale river flame | In the left hand, where the shield goes. |
| `hero/psychopomp-hood.svg` | Hood with an asphodel flower | Drawn on top of everything. |
| `hero/huntress-bow.svg` | Yew bow with a nocked arrow | Held out in front, where the spear goes. Nudged back when she looses Loose Arrow. |
| `hero/huntress-cloak.svg` | Short night-blue cloak | Behind the body. |
| `hero/huntress-tunic.svg` | Short chiton, both arms (left on the bow grip, right drawing the string) | |
| `hero/huntress-quiver.svg` | Quiver slung over the left shoulder | Where the shield goes. |
| `hero/huntress-hair.svg` | Braided hair with a silver crescent of Artemis | Drawn on top of everything. |

Stacking order, bottom to top: spear, cloak, tunic, shield, helmet.

## Psychopomp summons

The Psychopomp's summons reuse the enemy drawings for now, tinted pale: the Shade for shades and for Procession, the Bone Hoplite for the Shade Hoplite, and the Lampad tinted red for the Bound Fury. They'd look best with their own drawings on the same 80 × 80 canvas.

## Huntress hounds

| File | Canvas | Notes |
| --- | --- | --- |
| `allies/hound.svg` | 80 × 80, centred, facing up | A black hound of Hecate for Hounds of Hecate. A rough stand-in for now; it would look best redrawn. |

Her arrows, snares, thorns and falling Volley arrows are drawn in code (see below).

## Enemies

- Canvas: **80 × 80** units (or 160 × 160 px for PNG), centred, facing up.
- The game scales each enemy (see `scale` in `src/data/enemies.ts`).

| File | Enemy | Notes |
| --- | --- | --- |
| `enemies/shade.svg` | Shade | Small and ghostly. Comes in swarms. |
| `enemies/bone-hoplite.svg` | Bone Hoplite | The shield must be at the front (top), since it blocks hits from that side. |
| `enemies/lampad.svg` | Lampad | Keep the torch at the top right, about (16, -30) from the centre. The attack glow is placed there. |
| `enemies/harpy.svg` | Harpy | Wings spread wide. She dives head first, so the head and talons are at the front (top). |
| `enemies/bronze-bull.svg` | Bronze Bull | Drawn at 1.35 scale. Horns at the front (top), since he charges that way. |
| `enemies/ker.svg` | Ker | A death spirit in a ragged shroud. Her blink and curse glows are drawn in code. |
| `enemies/charon.svg` | Charon, the boss | Drawn on the same 80 × 80 canvas and scaled up 2.2 times. Keep his lantern at the left, about (-20, -12) from the centre: its glow and his soulfire rings come from there. |

## Props and items

| Files | Canvas | Notes |
| --- | --- | --- |
| `props/column.svg` | 64 × 64 | Column stump from above. |
| `props/ferry.svg` | 240 × 80 | Charon's ferry, bow to the right, moored in the river beside his landing. |
| `items/*.svg` | 64 × 64 | One icon per item type: helmet, breastplate, bracers, greaves, sandals, amulet, ring, spear, shield, staff, censer, kerykeion, torch, bow, quiver. The interface adds a coloured frame for rarity, so don't draw rarity into the icon. |

## Drawn in code (not art files)

The floor, the river, the torchlight and dark edges, the fresco grain, coins, draughts, javelins, arrows and spell effects are made in `src/game/textures.ts`. They can become art files later if you want to draw them.
