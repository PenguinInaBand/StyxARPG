# Styx

A top-down action RPG set on the shores of the river Styx, styled like a Renaissance painting. It runs in the browser.

This is the **playable core**: four classes (the Hoplite, the Oracle, the Psychopomp and the Huntress), each with a full skill tree, three enemy types plus elites, loot with random stats, unique items, an inventory and a merchant. The design doc covers the full plan, including the Charon boss.

## Classes

Pick a class on the title screen. Each class has its own save, so you can keep one of each side by side.

- **Hoplite:** spear and shield. Builds Valor by landing hits. Branches: Phalanx, Dory, Fury of Ares.
- **Oracle:** fights from range. Insight refills on its own. Branches: Sunfire (burning light), Storm (lightning) and Fate (marks, threads and slowed time).
- **Psychopomp:** a guide of the dead. Souls come from hits and kills (and trickle in slowly). Branches: Shades (summons that fight for you and draw enemies off you), Styx (curses that stack up to 5 and drown enemies over time) and Asphodel (draining life to heal).
- **Huntress:** a night hunter of Artemis with a bow. Focus refills on its own, and hits and dodge rolls add more. Branches: Bow (arrows and critical hits), Snares (marking a quarry, bronze snares, thorns and the Hounds of Hecate) and Night (vaulting, hiding in Cloak of Night and striking from the dark).

## Skill trees

Press **K** to open your class's tree. The game pauses while it's open.

- You get **2 skill points per level** (40 by level 20), and the tree holds about 120 ranks, so you have to choose.
- There are **three branches**: Phalanx (blocking and counterattacks), Dory (spear reach and precision) and Fury of Ares (rage and area damage). Each has 4 active skills, 6 passives and 1 keystone.
- **Tiers** open once you've spent 5, 12 and 20 points anywhere in the tree. Keystones sit in the last tier.
- Each active skill has up to 5 ranks. At rank 2 you pick **one of two upgrades** that changes how it works.
- Your basic attack (Thrust, Sunbolt, Styx Touch or Loose Arrow) is always on left click. Drag any other learned skill onto right click or 1 to 4.
- **Reset tree** returns every point. It's free up to level 5, then costs obols.

Skills, passives and keystones live in `src/data/skills.ts` and `src/data/tree.ts`.

## Enemies and elites

Enemies spawn at your level, and each level takes about the same number of kills.

About one pack in five brings an **elite**: its toughest member, larger, with a glowing aura, a gold health bar and a name that lists its modifiers. It has 3.5 times the health and hits harder. Elites get one modifier, and a second from level 8.

| Modifier | Effect |
| --- | --- |
| Swift | Moves 60% faster and attacks more often |
| Burning | Leaves Stygian fire where it walks |
| Warded | A ward soaks half its health in damage, and refills if you stop hitting it for 5 seconds |
| Bloodthirsty | Heals three times the damage it deals you |
| Wrathful | Bursts a second after it dies. Step out of the ring |
| Mourning | Calls shades to its side |

An elite gives 4 times the experience and gold, always drops an item with much better odds of heroic and unique, often drops a second, and sometimes a draught. Shades called by a Mourning elite drop nothing.

## Play it locally

You need [Node.js](https://nodejs.org/) 20 or newer.

```sh
npm install
npm run dev
```

Then open the address it prints, usually http://localhost:5173.

## Controls

| Input | Action |
| --- | --- |
| Left click | Move, or attack the enemy you click with Thrust. Hold it to keep moving toward the cursor while auto-attacking anything in reach. |
| W A S D | Move with the keyboard |
| Shift + left click | Thrust in place |
| Right click, 1, 2, 3, 4 | The skills you place on your bar in the skill tree |
| K | Skill tree |
| Space | Dodge roll |
| Q | Drink a healing draught |
| I | Inventory and the merchant. Double-click to equip, unequip or buy; right-click to salvage. The merchant keeps your last 8 salvaged items to buy back (open **Buy back** under the merchant's stock), and each level up earns a free restock. Tick **Auto-salvage** under the bag to turn common or blessed items into obols as you pick them up. |
| P or Esc | Pause |

## Saving

Progress saves automatically in your browser every 10 seconds, and whenever you level up, change gear, buy something or pause. It survives closing the tab. Clearing your browser's site data, or playing in a different browser, starts fresh. To start over on purpose, choose **Start a new game** on the title screen.

## If the game crashes

The game keeps a log of what happened, even if the tab freezes. Click **Log** in the top right to download it at any time. If a session ends unexpectedly, the next time you open the game it offers that session's log to copy or download.

## Publish it on GitHub Pages

The workflow in `.github/workflows/deploy.yml` builds and publishes the game every time `main` changes. Turn it on once: in the repository go to **Settings → Pages** and set **Source** to **GitHub Actions**. The game will then be at `https://<your-user>.github.io/StyxARPG/`.

## Where things live

| Path | What it holds |
| --- | --- |
| `public/assets/` | All the art. Replace these files with your own drawings. See [ART.md](ART.md). |
| `src/data/` | Plain data: skills, enemies, items, uniques and the art list. Tuning happens here. |
| `src/game/GameScene.ts` | The game itself: movement, combat, enemies, loot. |
| `src/game/player.ts` | The hero's stats and gear. |
| `src/game/items.ts` | Random item generation. |
| `src/game/textures.ts` | Floor, lighting, grain and small effects drawn in code. |
| `src/ui/hud.ts`, `src/style.css` | The HTML interface over the game. |
