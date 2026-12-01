// Glimmergrove's state and its one step: the day clock, hunger and health,
// wolves at night, regrowing bushes, weather, and the win and lose lines.
import {
  BUILD,
  CRAFT,
  DAY_LENGTH,
  DAY_PHASE,
  ITEMS,
  NODE,
  PLAYER,
  STEP,
  VIEW,
  WIN_DAY,
  WORLD,
} from './config.js';
import { createRandom } from './random.js';
import { growWildwood, allNodes } from './terrain.js';
import { createEffects } from './effects.js';
import { movePlayer, swingAt, usePack } from './player.js';
import { spawnWolf, stepWolf, wolvesForNight } from './wolves.js';
import { buildableAt, craft, craftable, litRadiusAt, nearFire, placeBuilding } from './build.js';
import {
  ACTION_BUILD_CAMPFIRE,
  ACTION_BUILD_PALISADE,
  ACTION_BUILD_TORCH,
  ACTION_CANCEL_BUILD,
  ACTION_CRAFT_BANDAGE,
  ACTION_CRAFT_MEAL,
  ACTION_EAT,
} from './input.js';

export const EVENT_BITE = 1;
export const EVENT_OVER = 2;
export const EVENT_WIN = 4;
export const EVENT_DAWN = 8;
export const EVENT_DUSK = 16;
export const EVENT_NIGHT = 32;

export function createWorld(rng) {
  const wood = growWildwood(rng);
  const state = {
    rng,
    wood,
    nodes: allNodes(wood),
    buildings: [],
    wolves: [],
    effects: createEffects(rng),
    player: freshPlayer(wood.home),
    day: 1,
    time: 8,
    rain: 0,
    rainTarget: 0,
    rainTimer: 40,
    camera: { x: 0, y: 0 },
    stats: { gathered: 0, built: 0, wolvesFended: 0, mealsCooked: 0 },
    toast: 'Gather wood and stone — build a campfire before dark.',
    toastTimer: 6,
    objective: 'Gather 5 wood and 3 stone',
    over: false,
    won: false,
    nightSpawned: false,
    phase: 'day',
    best: 0,
  };
  centreCamera(state);
  return state;
}

function freshPlayer(home) {
  const inventory = {};
  for (const item of ITEMS) inventory[item.id] = 0;
  return {
    x: home.x,
    y: home.y,
    face: -Math.PI / 2,
    walkPhase: 0,
    moving: false,
    swingTimer: 0,
    swingAngle: -Math.PI / 2,
    hurtFlash: 0,
    health: PLAYER.maxHealth,
    maxHealth: PLAYER.maxHealth,
    hunger: 92,
    maxHunger: PLAYER.maxHunger,
    inventory,
    buildSelected: null,
  };
}

export function resetWorld(state) {
  const wood = growWildwood(state.rng);
  const keepBest = state.best;
  Object.assign(state, createWorld(state.rng));
  state.best = keepBest;
}

function centreCamera(state) {
  state.camera.x = Math.max(
    0,
    Math.min(WORLD.width - VIEW.width, state.player.x - VIEW.width / 2),
  );
  state.camera.y = Math.max(
    0,
    Math.min(WORLD.height - VIEW.height, state.player.y - VIEW.height / 2),
  );
}

/** 1 by full day, 0.12 by full night; dusk and dawn blend between them. */
export function lightLevel(state) {
  const t = state.time;
  if (t < DAY_PHASE.day - 12) return 1;
  if (t < DAY_PHASE.day) return 1 - ((t - (DAY_PHASE.day - 12)) / 12) * 0.55;
  if (t < DAY_PHASE.dusk) return 0.45 - ((t - DAY_PHASE.day) / (DAY_PHASE.dusk - DAY_PHASE.day)) * 0.33;
  if (t < DAY_LENGTH - 8) return 0.12;
  return 0.12 + ((t - (DAY_LENGTH - 8)) / 8) * 0.88;
}

export function phaseOf(state) {
  if (state.time < DAY_PHASE.day) return 'day';
  if (state.time < DAY_PHASE.dusk) return 'dusk';
  return 'night';
}

export function isNight(state) {
  return phaseOf(state) === 'night';
}

function setToast(state, text, seconds) {
  state.toast = text;
  state.toastTimer = seconds || 5;
}

function updateObjective(state) {
  const p = state.player;
  const inv = p.inventory;
  const hasFire = state.buildings.some((b) => b.kind === 'campfire' && b.lit);
  if (!hasFire) {
    state.objective =
      inv.wood >= 5 && inv.stone >= 3
        ? 'Press 1, then click the ground to build a campfire'
        : `Gather wood and stone for a campfire (${Math.min(inv.wood, 5)}/5 wood, ${Math.min(inv.stone, 3)}/3 stone)`;
    return;
  }
  if (isNight(state)) {
    state.objective = state.wolves.length > 0 ? 'Wolves! Stay in the firelight — click to swing' : 'Hold the fire until dawn';
    return;
  }
  if (p.hunger < 45) {
    state.objective = 'You are hungry — eat berries (E) or cook a meal (4) at the fire';
    return;
  }
  state.objective = `Day ${state.day}: gather, build, and be ready for night ${state.day + 1}`;
}

/**
 * Advance the world one fixed step. `input` carries the frame's movement,
 * mouse and click; `actions` carries its one-shot keys. Returns event flags.
 */
export function stepWorld(state, input, actions, audio) {
  if (state.over || state.won) {
    state.effects.step(STEP, isNight(state), state.rain, state.camera, WORLD.width, WORLD.height);
    return 0;
  }
  let events = 0;
  const p = state.player;
  const prevPhase = state.phase;

  // --- the clock ---
  state.time += STEP;
  if (state.time >= DAY_LENGTH) {
    state.time -= DAY_LENGTH;
    state.day += 1;
    state.nightSpawned = false;
    if (state.day >= WIN_DAY) {
      state.won = true;
      audio.win();
      return EVENT_WIN;
    }
  }
  state.phase = phaseOf(state);
  if (state.phase !== prevPhase) {
    if (state.phase === 'dusk') {
      events |= EVENT_DUSK;
      audio.dusk();
      setToast(state, 'Dusk falls. The wolves will come — get to your fire.', 5);
    } else if (state.phase === 'night') {
      events |= EVENT_NIGHT;
      const count = wolvesForNight(state.day);
      for (let i = 0; i < count; i += 1) spawnWolf(state, state.rng);
      state.nightSpawned = true;
      audio.growl();
      setToast(state, `Night ${state.day} — ${count} gloom ${count === 1 ? 'wolf' : 'wolves'} on the hunt.`, 5);
    } else if (state.phase === 'day') {
      events |= EVENT_DAWN;
      audio.dawn();
      state.wolves.length = 0;
      setToast(state, `Dawn of day ${state.day}. You survived the night.`, 5);
    }
  }

  // --- weather: rain comes and goes from day 2 on ---
  state.rainTimer -= STEP;
  if (state.rainTimer <= 0) {
    state.rainTimer = state.rng.range(25, 60);
    state.rainTarget = state.day >= 2 && state.rng.chance(0.45) ? state.rng.range(0.4, 1) : 0;
  }
  state.rain += (state.rainTarget - state.rain) * STEP * 0.5;

  // --- hunger, cold, and the fire's warmth ---
  p.hunger = Math.max(0, p.hunger - PLAYER.hungerDrain * STEP);
  if (p.hunger <= 0) p.health -= PLAYER.starveDrain * STEP;
  // A well-fed forager mends slowly, anywhere; the fire mends faster.
  if (p.hunger > 50) p.health = Math.min(p.maxHealth, p.health + 0.6 * STEP);
  const nearLitFire = nearFire(state, p.x, p.y, 200);
  if (isNight(state) && !nearLitFire && litRadiusAt(state, p.x, p.y) <= 0) {
    p.health -= PLAYER.coldDrain * STEP;
  }
  if (nearLitFire) p.health = Math.min(p.maxHealth, p.health + PLAYER.firesideHeal * STEP);
  if (p.health <= 0) {
    p.health = 0;
    state.over = true;
    return events | EVENT_OVER;
  }

  // --- bushes regrow ---
  for (const node of state.nodes) {
    if (node.kind === 'bush' && !node.grown && node.regrow > 0) {
      node.regrow -= STEP;
      if (node.regrow <= 0) {
        node.grown = true;
        node.hits = node.maxHits;
      }
    }
  }

  // --- wolves hunt ---
  for (let i = state.wolves.length - 1; i >= 0; i -= 1) {
    const wolf = state.wolves[i];
    const result = stepWolf(state, wolf, STEP, state.rng);
    if (result.bite) {
      p.health -= result.damage;
      p.hurtFlash = 0.25;
      state.effects.addShake(7, 0.25);
      state.effects.burst(p.x, p.y - 10, '#e5534b', 8, 150);
      audio.hurt();
      events |= EVENT_BITE;
      if (p.health <= 0) {
        p.health = 0;
        state.over = true;
        return events | EVENT_OVER;
      }
    }
  }

  // --- the player's own timers ---
  if (p.swingTimer > 0) p.swingTimer -= STEP;
  if (p.hurtFlash > 0) p.hurtFlash -= STEP;
  p.moving = false;

  // --- movement ---
  movePlayer(state, input.direction(), STEP);

  // --- one-shot keys: eat, craft, choose a building ---
  if (actions & ACTION_EAT) {
    const msg = usePack(state, audio);
    if (msg) setToast(state, msg, 3);
  }
  if (actions & ACTION_CRAFT_MEAL) {
    if (craftable(state, 'meal')) {
      setToast(state, craft(state, 'meal'), 3);
      audio.craft();
    } else {
      setToast(state, 'Cook a meal: 1 meat + 1 mushroom, beside a lit campfire.', 3);
    }
  }
  if (actions & ACTION_CRAFT_BANDAGE) {
    if (craftable(state, 'bandage')) {
      setToast(state, craft(state, 'bandage'), 3);
      audio.craft();
    } else {
      setToast(state, 'Bandage: 2 herbs.', 3);
    }
  }
  if (actions & ACTION_BUILD_CAMPFIRE) p.buildSelected = p.buildSelected === 'campfire' ? null : 'campfire';
  if (actions & ACTION_BUILD_PALISADE) p.buildSelected = p.buildSelected === 'palisade' ? null : 'palisade';
  if (actions & ACTION_BUILD_TORCH) p.buildSelected = p.buildSelected === 'torchpost' ? null : 'torchpost';
  if (actions & ACTION_CANCEL_BUILD) p.buildSelected = null;

  // --- the click: build where the ghost stands, else swing the hatchet ---
  const click = input.takeClick();
  if (click) {
    if (p.buildSelected) {
      const placed = placeBuilding(state, p.buildSelected, click.x, click.y);
      if (placed) {
        audio.build();
        state.effects.burst(click.x, click.y, '#d8c08a', 12, 140);
        setToast(state, `${BUILD[p.buildSelected].name} built.`, 3);
        if (placed.kind === 'campfire') state.objective = 'The fire is lit. Gather food before dark.';
        p.buildSelected = null;
      } else {
        setToast(state, 'Cannot build there — need room and the materials.', 3);
      }
    } else {
      swingAt(state, click.x, click.y, state.effects, audio);
    }
  }
  // Holding the mouse keeps swinging.
  if (input.mouseDown && !p.buildSelected && p.swingTimer <= 0) {
    const m = input.mouse();
    swingAt(state, m.worldX, m.worldY, state.effects, audio);
  }

  // --- campfire flames flicker; rain dims them a little ---
  for (const b of state.buildings) {
    if (b.kind === 'campfire' && b.lit) b.flame = 0.7 + Math.sin(state.time * 9 + b.x) * 0.15 + state.rng.next() * 0.1;
    if (b.kind === 'torchpost') b.flame = 0.7 + Math.sin(state.time * 11 + b.y) * 0.15;
  }

  // --- fire ambience when close to a lit fire ---
  audio.fireAmbience(!!nearLitFire, STEP);

  if (state.toastTimer > 0) state.toastTimer -= STEP;
  updateObjective(state);
  centreCamera(state);
  state.effects.step(STEP, isNight(state), state.rain, state.camera, WORLD.width, WORLD.height);
  return events;
}

/** A compact snapshot for the screenshot scenes and the HUD. */
export function snapshot(state) {
  return {
    day: state.day,
    time: state.time,
    phase: state.phase,
    health: Math.ceil(state.player.health),
    hunger: Math.ceil(state.player.hunger),
    inventory: { ...state.player.inventory },
    wolves: state.wolves.length,
    buildings: state.buildings.length,
    gathered: state.stats.gathered,
  };
}
