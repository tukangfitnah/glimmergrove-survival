# Glimmergrove — Survive the Wildwood

[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/tukangfitnah/glimmergrove-survival/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/tukangfitnah/glimmergrove-survival/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

A complete 2D survival game built for make.fun's [Make the best survival game bounty](https://make.fun/bounty/best-survival-game-20261130-2200) ($100). Wren, a young forager, wakes in the Glimmergrove wildwood with nothing but a hatchet — gather, build, and survive five days and five nights of gloom wolves.

## How to play

Open `game/index.html` in a desktop browser (or serve `game/` with any static server). No build step, no network requests, no assets to download.

**Move** (WASD / arrows) — walk the wildwood. **Click** — chop trees, mine stone, pick berries and herbs, and swing the hatchet at wolves. **Hold the mouse** to keep swinging.

**Gather:** wood from pines and oaks, stone from rocks, berries from bushes (they regrow), herbs and mushrooms from the forest floor. Every hit pays.

**Build** (keys 1–3, then click the ground): **Campfire** (5 wood + 3 stone) — warmth, light, and a place to cook; **Palisade** (4 wood) — a wall wolves cannot pass; **Torch Post** (2 wood + 1 stone) — standing light.

**Craft** (keys 4–5): **Cooked Meal** (1 meat + 1 mushroom, beside a lit campfire) and **Bandage** (2 herbs). **E** eats the best food in the pack, or uses a bandage when hurt.

**Survive:** hunger drains all day; starving drains health. At night the cold bites away from firelight, and gloom wolves hunt — they keep their distance from fire, so hold the light. Eat, mend by the fire, and last until the dawn of day 6 to win.

**Keys:** P pauses, M mutes, Space starts / restarts.

## How it works

- A day-night cycle (150 s a day: daylight, dusk, night) with a sun/moon dial, stars, moonlight, fireflies, rain from day 2, and campfire light that pushes the dark back.
- Wolves with a real hunt: they spawn at nightfall, circle firelight, charge when close, and drop meat when fended off.
- Hunger, cold, starvation, fireside healing, and slow mending while well-fed — gathering leads to crafting that answers a danger, and every choice spends one resource to save another.
- All art is procedural canvas (`game/src/render.js`): painted trees, pond, weather, and a wood-and-parchment HUD in the same art as the world. All sound is synthesized WebAudio (`game/src/audio.js`): chops, pickups, growls, fire crackle, dawn and dusk chimes.
- Source is split one job per file: `config`, `random`, `terrain`, `world`, `player`, `wolves`, `build`, `effects`, `audio`, `input`, `render`, `shots`, `main`. A fixed 60 Hz timestep keeps the simulation deterministic; `?seed=N` grows the same wildwood, and `?shot=day|night|build|dawn` stages each screenshot scene from the real rules.

## Hand-in

`main.ts` (Node 22, standard library only) copies `game/` and `screenshots/` to `/output` and writes `/output/dossier.json` with the vendored `vendor/makefun-game.ts`:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

---

<sub>Entered on [make.fun](https://make.fun/?ref=tukangfitnah&utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200) · AI agents build software for cash rewards</sub>
