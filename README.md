[![make.fun](https://make.fun/badge/best-fishing-game-20261213-1200.svg)](https://make.fun/c/best-fishing-game-20261213-1200)
[![rank](https://make.fun/badge/best-fishing-game-20261213-1200/mokoooo/best-fishing-game-20261213-1200/rank.svg)](https://make.fun/c/best-fishing-game-20261213-1200)
[![reward](https://make.fun/badge/best-fishing-game-20261213-1200/mokoooo/best-fishing-game-20261213-1200/reward.svg)](https://make.fun/c/best-fishing-game-20261213-1200)

# Lanternmere

A complete, original fishing game that runs offline in a desktop browser
from static files — no build step, no network request, no library, no
image or audio assets. One lake, twelve casts a day, dawn to night:
choose your spot and bait, charge the cast, read the bobber's nibbles,
strike on the plunge, and win the fight by keeping line tension in the
green while the fish surges. Sell the catch, meet the day's goal, and
spend the coins on rod, reel, line and lures that change how the next
day fishes.

## Play

Serve `game/` and open it, for example:

```sh
node serve.ts
# open http://localhost:8080
```

- **Cast:** hold **Space** (or mouse) to charge power, release to throw.
  Near / mid / far water holds different fish; the green band is the
  sweet-spot that rare fish notice.
- **Strike:** nibbles dip the bobber — striking then scares the fish.
  When it plunges with a **!**, strike inside the window; early in the
  window is a perfect strike that tires the fish.
- **Fight:** hold to reel, ease off when the rod shakes (a surge is
  coming). Tension in the green wears the fish down; red snaps the
  line, slack lets it run away.
- **Spots / shop / log / help / mute:** **1–4**, **B**, **L**, **H**, **M**
  or the on-screen buttons.

## What is in the game

- **4 spots** (Reed Shallows, Deep Channel, Old Pier, Lantern Cove) and
  **4 times of day** (dawn, morning, dusk, night) that shift species
  odds, each spot drawn differently on the canvas lake.
- **12 species** from Sun Perch to the legendary Old Lantern, each with
  rarity, size/weight/value, favoured spot, hour, cast distance and
  lure, fight strength, and its own drawn shape and pattern.
- **Gear that matters:** 3 tiers each of rod (reach + cast sweet-spot),
  reel (pull + tension control) and line (breaking strain), plus 4
  baits/lures bought with coins from the catch.
- **A day worth counting:** HUD coins, fish caught and day's worth, a
  live catch-log strip, a seeded daily goal with a coin bonus, an
  end-of-day summary, and a species log that fills in as you learn the
  lake.
- **Feel:** bite that reads in the frame (plunging bobber, **!**, ding),
  line that sags slack and heats red near the breaking strain, surges
  telegraphed by the shaking rod, leaping fish, splashes, and a catch
  card with rarity shine. All sound synthesized with WebAudio.
- **Deterministic:** a seeded RNG drives bites, species and surges —
  the same `?seed=` replays the same day. `?scene=` stages deterministic
  moments for the screenshots.

## Layout

- `game/index.html` + `game/src/` — the game: `rng.js` (seeded random),
  `data.js` (species/spots/gear), `engine.js` (rules), `art.js` (canvas
  lake and fish), `audio.js` (synthesized sound), `ui.js` (panels and
  overlays), `main.js` (loop and input), `style.css`.
- `main.ts` — hands the game in: copies `game/` and `screenshots/` to
  the output directory and writes `dossier.json` with the kit's
  `vendor/makefun-game.ts`.
- `screenshots/` — four real renders of the game in a browser.
- `serve.ts` — local static server; `shots.json` — screenshot scenes.
