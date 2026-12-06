# Styx

A top-down action RPG set on the shores of the river Styx, styled like a Renaissance painting. It runs in the browser.

This is the **playable core**: four classes (the Hoplite, the Oracle, the Psychopomp and the Huntress), each with a full skill tree, six enemy types plus elites, three zones (the Styx shore with Charon, the Asphodel Meadows with Cerberus, and the fiery Banks of Phlegethon), toll tiers for the endgame past level 20, loot with random stats, unique items, an inventory and a merchant. The design doc covers the full plan.

## Classes

Pick a class on the title screen. Each class has its own save, so you can keep one of each side by side.

- **Hoplite:** spear and shield. Builds Valor by landing hits. Branches: Phalanx, Dory, Fury of Ares.
- **Oracle:** fights from range. Insight refills on its own. Branches: Sunfire (burning light), Storm (lightning) and Fate (marks, threads and slowed time).
- **Psychopomp:** a guide of the dead. Souls come from hits and kills (and trickle in slowly). Branches: Shades (summons that fight for you and draw enemies off you), Styx (curses that stack up to 5 and drown enemies over time) and Asphodel (draining life to heal).
- **Huntress:** a night hunter of Artemis with a bow. Focus refills on its own, and hits and dodge rolls add more. Branches: Bow (arrows and critical hits), Snares (marking a quarry, bronze snares, thorns and the Hounds of Hecate) and Night (vaulting, hiding in Cloak of Night and striking from the dark).

## Skill trees

Press **K** to open your class's tree. The game pauses while it's open.

- You get **2 skill points per level** (40 by level 20), and the tree holds about 120 ranks, so you have to choose.
- Every class has **three branches** (the Hoplite's are Phalanx, Dory and Fury of Ares). Each branch has a basic attack, 4 active skills, 6 passives and 1 keystone.
- **Tiers** open by level: tier I from the start, tier II at level 3, tier III at level 6 and tier IV at level 10. Keystones sit in the last tier.
- Each active skill has up to 5 ranks. At rank 2 you pick **one of two upgrades** that changes how it works.
- **Basic attacks** sit in their own row above tier I, one per branch. They cost no Valor or other resource, and they build it as they hit. Pick **one** for left click; it starts at rank 1 for free. Switching to another is free too: the ranks and upgrade you put into the old one come back as points. Basic attacks can't go on the skill bar.
- Every class has at least one **mobility skill** (marked with an arrow on its icon): the Hoplite's Pole Vault, Phalanx Charge, Leap of Ares and Skewer; the Oracle's Sunstep; the Psychopomp's River Glide; and the Huntress's Vault and Night Hunt.
- Drag any other learned skill onto right click or Q, E, R, F.

| Class | Basic attacks | New tier I skill |
| --- | --- | --- |
| Hoplite | Thrust (Dory), Rim Strike (Phalanx), Cleave (Fury of Ares) | Pole Vault (Dory, mobility) |
| Oracle | Sunbolt (Sunfire), Static Arc (Storm), Fate's Needle (Fate) | Sunstep (Sunfire, mobility) |
| Psychopomp | Styx Touch (Styx), Soul Lash (Shades), Siphon (Asphodel) | River Glide (Styx, mobility) |
| Huntress | Loose Arrow (Bow), Barbed Shot (Snares), Moon Knives (Night) | Aimed Shot (Bow) |

Saves from before basic attacks keep the class's original left-click skill as their basic attack, with its ranks and upgrade.
- **Reset tree** returns every point. It's free up to level 5, then costs obols.

Skills, passives and keystones live in `src/data/skills.ts` and `src/data/tree.ts`.

## Ascensions

At **level 12** every class chooses one of two archetypes at the bottom of the skill tree (press **K**). The first choice is free; switching to the other later costs 25 obols per level and gives back every Ascension point.

- Each archetype has a **gift** that needs no points, and its own branch: a **signature skill** (5 ranks and two upgrades, like any other skill), **four passives** and a **capstone** that opens at level 16.
- The branch runs on **Ascension points**, one a level from 12 (9 by level 20), kept apart from ordinary skill points. The branch holds 17 ranks, so you still choose.
- Reset tree returns Ascension points too, and keeps the archetype.

| Class | Archetype | Gift | Signature skill |
| --- | --- | --- | --- |
| Hoplite | Myrmidon | Wrath: kills stack damage and attack speed | Achilles' Charge (mobility) |
| Hoplite | Strategos | Athena's Shield: block, and less damage near your phantoms | Form the Phalanx: 3 phantom spearmen hold a line |
| Oracle | Pythia of Delphi | Python's Venom: hits poison | Python's Coil: a fiery serpent bursts around you |
| Oracle | Voice of Dodona | Echoing Thunder: lightning jumps to a second enemy | Oak of Dodona: a sacred oak throws lightning |
| Psychopomp | Reaper of Thanatos | Thanatos's Due: more damage to the weakened | Gentle Death: a scythe sweep that executes |
| Psychopomp | Torchbearer of Hecate | Restless Dead: the cursed dead rise as shades | Crossroads: a triple torch that curses and burns |
| Huntress | Amazon | Warrior-Born: armour, and more damage up close | Penthesilea's Charge (mobility): spear charge and a volley |
| Huntress | Moon-Sworn of Selene | Moonlit: critical hits on your quarry and from hiding | Moonfall: a moonbeam that marks and hides you |

Archetypes live in `src/data/ascensions.ts`, and what they do in play in `src/game/ascensions.ts`.

## Enemies and elites

Enemies spawn at your level. Levels 1 to 9 take about 32 Shades' worth of kills each and levels 10 to 19 about 47, so the climb to level 20 takes as long as it always has, front-loaded with faster early levels.

| Enemy | Appears from | What it does |
| --- | --- | --- |
| Shade | Level 1 | Small and quick. Comes in swarms. |
| Bone Hoplite | Level 1 | Slow, with a shield that blocks most damage from the front. |
| Lampad | Level 1 | Keeps its distance and throws soulfire. |
| Harpy | Level 2 | Circles you, then dives straight through. Its lane lights up before it locks: step out of it. |
| Bronze Bull | Level 4 | Heavy and slow. Paws the ground, then charges down a lane for big damage. If it runs into a column or a Bronze Wall it's dazed for a couple of seconds. Gores up close. |
| Ker | Level 6 | A death spirit that stays back and lays curse rings under you that burst a second later. Get close and she blinks away to a new angle. |

Newer enemies only join packs once you reach their level, so the first levels stay gentle. Enemies and packs are in `src/data/enemies.ts`; the Harpy's, Bull's and Ker's moves are in `src/game/foes.ts`.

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

## Charon

Charon waits at **Charon's Landing**, the stone jetty on the riverbank straight north of where you start. Stand on the calling stone and press **T** to speak with him, then choose **Challenge Charon**. He's scaled to your level like every other enemy, so you can fight him whenever you like, though level 5 or so with a few skills learned is a fair start.

When he lands, the shore's enemies scatter and a ring of river mist closes around the landing. You can't leave it, and nothing from outside comes in, until one of you falls. His health bar sits at the top of the screen. Every attack is telegraphed in verdigris before it lands, and a dodge roll passes through any of them.

| Phase | Health | What he adds |
| --- | --- | --- |
| 1, The Toll | 100% to 66% | **Oar sweep:** a wide arc in front of him. **Pole slam:** a ring under your feet that fills, then bursts. |
| 2, The Crossing | 66% to 33% | Calls four shades. Slams come down in three places. **River surge:** three waves of Styx water along marked lanes (columns block them). **Glide:** he pushes off and rushes down a marked line. |
| 3, No Coin, No Crossing | below 33% | Calls Bone Hoplites and shades. Faster wind-ups, five surge lanes, his lantern drips Stygian fire, and **Toll of souls:** two rings of soulfire bursting outward. |

He's immune for a moment as each phase starts (his bar turns grey). Stuns interrupt whatever he's winding up, but only for half a second, and he shrugs off stuns for 4 seconds afterwards. He can't be knocked back.

Beating him gives about a level of experience, a large purse, two draughts, two items with elite odds, and one prize item that's always heroic or unique: an even chance of unique, and your first victory with each hero always gives a unique. After that he can be challenged again in 90 seconds. Your first victory also earns passage across the Styx. If you fall, he goes back to his ferry, the fight resets, and you can call him again a few seconds later. His art is `public/assets/enemies/charon.svg` and the ferry is `public/assets/props/ferry.svg`; the fight is in `src/game/boss.ts`.

## Across the Styx: the Asphodel Meadows

Once a hero has beaten Charon, speak with him at the landing (**T**) and pick **Asphodel Meadows** to cross. The ferry panel also takes you back to the shore. Whatever is lying on the ground comes with you: obols and draughts into your purse, items into your bag while there's room. The game saves and reloads on the far side.

The meadows are grey fields of asphodel under drifting mist. Enemies there fight as if they were 2 levels above you (health and damage, not experience), and packs lean on the tougher dead: Bone Hoplites, Lampads, Bronze Bulls and Keres (the newer types join at the same levels as on the shore). In return, kills give 35% more experience and 35% more obols, items drop a level higher with better rarity odds, and elites turn up more often.

| | Styx shore | Asphodel Meadows |
| --- | --- | --- |
| Enemies fight at | your level | your level + 2 |
| Experience, obols | normal | +35% |
| Item level, rarity | your level | your level + 1, +30% rarity |
| Elite chance | 22% | 28% |
| Boss | Charon, at his landing | Cerberus, at the Gate of Hades |

## Cerberus

Cerberus waits behind the **Gate of Hades**, the bronze doors at the south end of the meadows. Stand on the stone before the gate and press **T** to wake him. Like Charon, he fights in a ring of mist you can't leave, every attack is telegraphed in verdigris, and a dodge roll passes through any of them. A head wakes with each phase.

| Phase | Health | What he adds |
| --- | --- | --- |
| 1, The Watchful Head | 100% to 66% | **Triple bite:** three narrow cones in front of him, one per head. **Pounce:** he crouches, marks a ring where you stand, then leaps onto it. |
| 2, The Second Head Wakes | 66% to 33% | Howls up shades and a Lampad. **Fire breath:** a stream of soulfire that sweeps across a marked cone and leaves burning ground. The pounce mark follows you for the first part of his crouch. |
| 3, Three Heads, One Hunger | below 33% | Howls up Bone Hoplites. Faster, with shorter wind-ups. Pounces three times in a row, bites leave fire, and **Inferno:** all three heads breathe at once and the fire spirals out from him. |

Stuns interrupt him only briefly (not mid-leap), and he shrugs them off for 4 seconds afterwards. Beating him gives a prize that is unique more often than not (always, the first time), three items with better than elite odds, a large purse and two draughts. From Toll III he drops a second heroic or unique prize. He's back at the gate 60 seconds later. His art is `public/assets/enemies/cerberus.svg`; the fight is in `src/game/cerberus.ts`.

## Downriver: the Banks of Phlegethon

Once a hero has beaten Cerberus, the ferry panel offers a third destination: the **Banks of Phlegethon**, where the Styx meets the river of fire. The ground is cracked basalt with fire showing through, and the river runs red.

- Enemies fight 4 levels above you, and packs are the fiercest yet: Bulls, Harpies and Keres, few shades.
- Kills give 70% more experience and obols, items drop 2 levels higher with +60% rarity, and elites turn up 10% more often.
- **Fire vents:** every few seconds the ground near you is marked with a verdigris ring. When it fills it erupts, and leaves burning ground for 3 seconds. Keep moving. Charon's Landing is safe ground.

There's no boss here yet. Toll tiers apply here too.

## Toll tiers (the endgame)

From level 20 the ferryman takes a **higher toll for a harder crossing**. In the ferry panel, pick a tier and a destination (it can be the zone you're on) and pay. Tier I is open at level 20; beating Cerberus at your highest tier opens the next, up to Toll X. The tier applies to everything on that side of the river, Charon and Cerberus included, and shows under your level.

Each tier:

- Enemies fight 3 more levels higher, with another 10% health.
- Items drop 2 levels higher, with +12% rarity odds and 8% more item drops.
- Obols +25%, elites +2.5% more often, and 5% more packs.
- From Toll V, elites carry a third modifier.

The toll is 120 obols at Tier I, rising to 3,000 at Tier X. The ordinary crossing is free. The numbers live in `src/data/zones.ts`.

## Unique items

Uniques (purple) carry a power that changes how a build plays. There are 49: 8 for the Hoplite, 10 each for the Oracle, the Psychopomp and the Huntress, and 11 anyone can wear. You only find your own class's uniques and the shared ones, and your class's are twice as likely as each shared one. Elites, Charon and the merchant give uniques far more often than ordinary enemies.

Most powers hook into mechanics every build has (hits, critical hits, kills, blocks, dodge rolls, Valor or other resource spent, summons, curses and burns) rather than one named skill. A few examples:

| Unique | Who | Power |
| --- | --- | --- |
| Golden Fleece of Colchis | Anyone | Saves you once a minute when a hit leaves you below 30% health |
| Talaria | Anyone | Longer, faster dodge rolls that cut through enemies |
| Signet of Midas | Anyone | Damage grows with the obols you carry |
| Crest of Hector | Hoplite | Five blocks charge a ring of bronze on your next hit |
| Bracers of Ares | Hoplite | Spending Valor sends you into a frenzy |
| Lyre of Apollo | Oracle | Every third skill plays again for free |
| Ring of Cassandra | Oracle | Enemies take part of your damage again 3 seconds later |
| Wreath of Lethe | Psychopomp | Curses stack to 10 and burst when full |
| Ring of Orpheus | Psychopomp | A build with no summons: every hit curses and drains |
| Bow of Heracles | Huntress | Critical hits stack Hydra venom |
| Quiver of Apollo | Huntress | Slow, patient shots hit far harder |

Every power is written on the item. The list lives in `src/data/items.ts`, and the newer powers are in `src/game/uniques.ts`.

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
| Left click | Move, or attack the enemy you click with your basic attack. Hold it to keep moving toward the cursor while auto-attacking anything in reach. |
| W A S D | Move with the keyboard |
| Shift + left click | Basic attack in place |
| Right click, Q, E, R, F | The skills you place on your bar in the skill tree |
| K | Skill tree |
| Space | Dodge roll |
| G | Drink a healing draught |
| T | At Charon's Landing: speak with the ferryman to fight him, cross the Styx or pick a toll tier. At the Gate of Hades: wake Cerberus. |
| I | Inventory and the merchant. Double-click to equip, unequip or buy; right-click to salvage. The merchant keeps your last 8 salvaged items to buy back (open **Buy back** under the merchant's stock), and each level up earns a free restock. Tick **Auto-salvage** under the bag to turn common, blessed or heroic items into obols as you pick them up (uniques never are). It also applies to loot the ferry gathers up when you cross. Under **Reroll a stat** the merchant rerolls one stat of an item you carry or wear for obols (uniques excepted); each reroll of the same item costs half again as much. |
| P or Esc | Pause, with the sound settings |
| M | Mute or unmute the sound |

## Sound and music

Every sound is made in the browser with the Web Audio API, so there are no audio files to load or license. It starts with your first click or key press (browsers require one).

- **Music:** the river Styx (slow, breathing water), a low drone in D Phrygian, and a lyre that wanders the scale. When you call Charon the lyre falls silent and a drum takes over, quickening with each phase, with a dissonant drone from phase 2 and the ferry bell every few bars. It returns to the river when the fight ends.
- **Charon:** three bell tolls when he lands, a bell and rumble at each phase, a rising whine as every attack winds up (the sound of the verdigris telegraph), and a sound for each attack: the oar sweep, the slam burst, the river surge, the glide and the toll of souls.
- **Combat:** hits and critical hits, kills, elite kills, blocks, taking damage, dodge rolls, enemy swings and Lampad fire. Each skill branch has its own casting sound (a clang for Phalanx, crackling lightning for Storm, a ghostly wail for Shades, a bowstring for Bow, and so on), and mobility skills add a rush of air. Sounds are panned and softened by distance from the hero.
- **Loot and the rest:** drops chime by rarity (a unique gets its own thunderclap, a rising harp and a shimmering chord, heard wherever it lands), coins clink, and draughts, equipping, buying, salvaging, rerolling, learning skills, levelling up, falling and rising again all have their own sound.

Pause (**P** or **Esc**) for **Master**, **Music** and **Effects** volume sliders and **Mute all**, or press **M** to mute from anywhere. The music softens while the game is paused, and settings are saved in your browser. It all lives in `src/game/audio.ts`.

## Loot on the ground

Obols fly to you from five times the old pickup distance. Draughts left on the ground blink for their last five seconds and vanish after 30.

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
| `src/game/boss.ts` | Charon: his landing, attacks, phases and rewards, and the boss arena and bar both bosses share. |
| `src/game/cerberus.ts` | Cerberus: the Gate of Hades, his attacks, phases and rewards. |
| `src/data/zones.ts`, `src/game/zones.ts` | The two zones and the toll tiers: their numbers, how each zone looks, and crossing between them. |
| `src/ui/ferry.ts` | The ferry panel. |
| `src/game/player.ts` | The hero's stats and gear. |
| `src/game/items.ts` | Random item generation. |
| `src/game/uniques.ts` | The powers of most unique items. |
| `src/game/audio.ts` | Sound effects and music, synthesised with the Web Audio API, and the volume settings. |
| `src/game/textures.ts` | Floor, lighting, grain and small effects drawn in code. |
| `src/ui/hud.ts`, `src/style.css` | The HTML interface over the game. |
