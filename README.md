# Styx

A top-down action RPG set on the shores of the river Styx, styled like a Renaissance painting. It runs in the browser.

This is the **playable core**: one class (the Hoplite), six skills, three enemy types, loot with random stats, three unique items and an inventory. The design doc covers the full plan: four classes, skill trees, the Charon boss and more.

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
| Right click | Sweeping Strike (25 Valor) |
| 1 | Shield Bash: stuns, and breaks a Bone Hoplite's guard |
| 2 | Phalanx Charge |
| 3 | War Cry |
| 4 | Javelin Volley (35 Valor) |
| Space | Dodge roll |
| Q | Drink a healing draught |
| I | Inventory and the merchant. Double-click to equip, unequip or buy; right-click to salvage. The merchant keeps your last 8 salvaged items to buy back, and each level up earns a free restock. |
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
