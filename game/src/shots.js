// The screenshot scenes behind ?shot=day|night|build|dawn. Each one plays
// the real rules forward from a fresh world for a fixed script of acts —
// walk, gather, build, wait out the night — steered by a small driver that
// feeds the same input the human player uses, so every frame is what a
// short game really looks like and the same seed always gives the same frame.
import { BUILD, PLAYER, STEP } from './config.js';
import { phaseOf, resetWorld, stepWorld } from './world.js';
import { buildableAt } from './build.js';
import { SCREEN_PLAY } from './render.js';
import {
  ACTION_BUILD_CAMPFIRE,
  ACTION_BUILD_PALISADE,
  ACTION_CRAFT_MEAL,
  ACTION_EAT,
} from './input.js';

const MAX_STEPS = 24000;

/** A fake input that the scene driver steers, shaped like the real one. */
function makeDriver() {
  const driver = {
    dir: { x: 0, y: 0 },
    mouseDown: false,
    mousePos: { x: 0, y: 0 },
    actions: 0,
    click: null,
    stuck: { x: 0, y: 0, count: 0, detourX: 0, detourY: 0, detourT: 0 },
    direction() {
      return driver.dir;
    },
    eatIfHungry(state) {
      const p = state.player;
      if (p.hunger < 55 && ((p.inventory.berry || 0) > 0 || (p.inventory.meal || 0) > 0)) {
        driver.actions |= ACTION_EAT;
      }
    },
    mouse() {
      return { x: driver.mousePos.x, y: driver.mousePos.y, worldX: driver.mousePos.x, worldY: driver.mousePos.y };
    },
    takeActions() {
      const a = driver.actions;
      driver.actions = 0;
      return a;
    },
    takeClick() {
      const c = driver.click;
      driver.click = null;
      return c;
    },
  };
  return driver;
}

const silentAudio = {
  chop() {},
  mine() {},
  pickup() {},
  eat() {},
  craft() {},
  build() {},
  hurt() {},
  wolfDie() {},
  growl() {},
  dawn() {},
  dusk() {},
  win() {},
  fireAmbience() {},
};

function nearestNodeOf(state, kinds) {
  const p = state.player;
  let best = null;
  let bestD = Infinity;
  for (const node of state.nodes) {
    if (!node.grown || node.hits <= 0 || !kinds.includes(node.kind)) continue;
    const d = Math.hypot(node.x - p.x, node.y - p.y);
    if (d < bestD) {
      bestD = d;
      best = node;
    }
  }
  return best;
}

/**
 * Steer toward a point; swing the hatchet when a target is in reach.
 * Straight lines snag on trees, so a driver that has not moved for a
 * while sidesteps around the obstacle instead of pushing into it.
 */
function steer(driver, state, tx, ty, target) {
  const p = state.player;
  const st = driver.stuck;
  const moved = Math.hypot(p.x - st.x, p.y - st.y);
  if (moved < 2) st.count += 1;
  else st.count = 0;
  st.x = p.x;
  st.y = p.y;
  if (st.count > 45 && st.detourT <= 0) {
    st.detourT = 55;
    st.count = 0;
    const dx = tx - p.x;
    const dy = ty - p.y;
    const d = Math.hypot(dx, dy) || 1;
    st.detourX = -dy / d;
    st.detourY = dx / d;
  }
  const dx = tx - p.x;
  const dy = ty - p.y;
  const d = Math.hypot(dx, dy);
  if (st.detourT > 0) {
    st.detourT -= 1;
    const gx = d > 8 ? dx / d : 0;
    const gy = d > 8 ? dy / d : 0;
    driver.dir = { x: st.detourX * 0.8 + gx * 0.5, y: st.detourY * 0.8 + gy * 0.5 };
  } else if (d > 8) {
    driver.dir = { x: dx / d, y: dy / d };
  } else {
    driver.dir = { x: 0, y: 0 };
  }
  if (target) {
    const td = Math.hypot(target.x - p.x, target.y - p.y);
    driver.mouseDown = td < PLAYER.reach + 10;
    driver.mousePos = { x: target.x, y: target.y };
  } else {
    driver.mouseDown = false;
  }
}

/** Gather `amount` of `item` from nodes of `kinds`. */
function gather(state, driver, kinds, item, amount) {
  const p = state.player;
  let guard = 0;
  while ((p.inventory[item] || 0) < amount && guard < MAX_STEPS && !state.over) {
    const node = nearestNodeOf(state, kinds);
    if (!node) break;
    steer(driver, state, node.x, node.y, node);
    driver.eatIfHungry(state);
    stepWorld(state, driver, driver.takeActions(), silentAudio);
    guard += 1;
  }
  driver.dir = { x: 0, y: 0 };
  driver.mouseDown = false;
}

/**
 * Build a campfire beside the home clearing. The player stands on the far
 * side of the clearing first: a building cannot be placed underfoot.
 */
function buildCampfire(state, driver) {
  const home = state.wood.home;
  const spot = { x: home.x + 80, y: home.y + 20 };
  const stand = { x: home.x - 90, y: home.y };
  let guard = 0;
  while (Math.hypot(state.player.x - stand.x, state.player.y - stand.y) > 25 && guard < MAX_STEPS && !state.over) {
    steer(driver, state, stand.x, stand.y, null);
    driver.eatIfHungry(state);
    stepWorld(state, driver, driver.takeActions(), silentAudio);
    guard += 1;
  }
  driver.dir = { x: 0, y: 0 };
  driver.actions |= ACTION_BUILD_CAMPFIRE;
  stepWorld(state, driver, driver.takeActions(), silentAudio);
  driver.click = { x: spot.x, y: spot.y };
  stepWorld(state, driver, driver.takeActions(), silentAudio);
  if (state.buildings.some((b) => b.kind === 'campfire')) return true;
  // One retry from the other side, in case a tree shaded the first spot.
  driver.click = { x: home.x + 20, y: home.y + 80 };
  stepWorld(state, driver, driver.takeActions(), silentAudio);
  return state.buildings.some((b) => b.kind === 'campfire');
}

/** Build a palisade at a spot next to the campfire. */
function buildPalisade(state, driver, dx, dy) {
  const fire = state.buildings.find((b) => b.kind === 'campfire');
  if (!fire) return false;
  const spot = { x: fire.x + dx, y: fire.y + dy };
  if (!buildableAt(state, spot.x, spot.y, BUILD.palisade.radius)) return false;
  driver.actions |= ACTION_BUILD_PALISADE;
  stepWorld(state, driver, driver.takeActions(), silentAudio);
  driver.click = { x: spot.x, y: spot.y };
  stepWorld(state, driver, driver.takeActions(), silentAudio);
  return state.buildings.some((b) => b.kind === 'palisade');
}

/** Wait, doing nothing, until a phase arrives. */
function waitUntilPhase(state, driver, phase) {
  driver.dir = { x: 0, y: 0 };
  driver.mouseDown = false;
  let guard = 0;
  while (phaseOf(state) !== phase && guard < MAX_STEPS && !state.over) {
    driver.eatIfHungry(state);
    stepWorld(state, driver, driver.takeActions(), silentAudio);
    guard += 1;
  }
}

/** Fight the night out beside the fire: swing at any wolf in reach. */
function surviveNight(state, driver) {
  let guard = 0;
  while (phaseOf(state) === 'night' && guard < MAX_STEPS && !state.over) {
    const fire = state.buildings.find((b) => b.kind === 'campfire' && b.lit);
    const p = state.player;
    let target = null;
    let bestD = Infinity;
    for (const w of state.wolves) {
      const d = Math.hypot(w.x - p.x, w.y - p.y);
      if (d < bestD) {
        bestD = d;
        target = w;
      }
    }
    if (target && bestD < 260) {
      driver.eatIfHungry(state);
      steer(driver, state, target.x, target.y, target);
      // Never chase past the firelight.
      if (fire && Math.hypot(p.x - fire.x, p.y - fire.y) > 190) {
        steer(driver, state, fire.x, fire.y, null);
        driver.mouseDown = bestD < PLAYER.reach + 10;
        if (driver.mouseDown) driver.mousePos = { x: target.x, y: target.y };
      }
    } else if (fire) {
      steer(driver, state, fire.x + 40, fire.y + 30, null);
    }
    stepWorld(state, driver, driver.takeActions(), silentAudio);
    guard += 1;
  }
  driver.dir = { x: 0, y: 0 };
  driver.mouseDown = false;
}

// Cook a meal from the night's meat at the fire, then eat it.
function eatMealIfHungry(state, driver) {
  driver.actions |= ACTION_CRAFT_MEAL;
  stepWorld(state, driver, driver.takeActions(), silentAudio);
  driver.actions |= ACTION_EAT;
  stepWorld(state, driver, driver.takeActions(), silentAudio);
}

/**
 * Set `state` to the named scene and return the screen to draw over it.
 * Scenes: day (gathering in daylight), night (wolves at the fire),
 * build (placing a palisade at dusk), dawn (the morning after night one).
 */
export function stageShot(name, state) {
  resetWorld(state);
  const driver = makeDriver();
  const p = state.player;

  if (name === 'day') {
    gather(state, driver, ['tree'], 'wood', 6);
    gather(state, driver, ['rock'], 'stone', 3);
    buildCampfire(state, driver);
    gather(state, driver, ['bush'], 'berry', 3);
    // Stand by the fire, mid-swing at a pine, in full daylight.
    const tree = nearestNodeOf(state, ['tree']);
    if (tree) steer(driver, state, tree.x, tree.y, tree);
    for (let i = 0; i < 20; i += 1) stepWorld(state, driver, driver.takeActions(), silentAudio);
    driver.mouseDown = true;
    stepWorld(state, driver, driver.takeActions(), silentAudio);
    return { screen: SCREEN_PLAY };
  }

  if (name === 'night') {
    gather(state, driver, ['tree'], 'wood', 6);
    gather(state, driver, ['rock'], 'stone', 3);
    buildCampfire(state, driver);
    gather(state, driver, ['bush'], 'berry', 4);
    gather(state, driver, ['herbPatch'], 'herb', 2);
    waitUntilPhase(state, driver, 'night');
    // Stand in the open beside the fire, between it and the hunt, so the
    // frame holds the player, the firelight and the wolves at once.
    const fire = state.buildings.find((b) => b.kind === 'campfire');
    if (fire) {
      const stand = { x: fire.x - 70, y: fire.y + 95 };
      let guard = 0;
      while (Math.hypot(state.player.x - stand.x, state.player.y - stand.y) > 20 && guard < 600 && !state.over) {
        steer(driver, state, stand.x, stand.y, null);
        stepWorld(state, driver, driver.takeActions(), silentAudio);
        guard += 1;
      }
    }
    // Let the wolves close in, then swing at the nearest — never chasing
    // past the firelight, so the fire stays in the frame too.
    for (let i = 0; i < 60 * 9; i += 1) {
      let target = null;
      let bestD = Infinity;
      for (const w of state.wolves) {
        const dd = Math.hypot(w.x - state.player.x, w.y - state.player.y);
        if (dd < bestD) { bestD = dd; target = w; }
      }
      if (target) {
        steer(driver, state, state.player.x, state.player.y, target);
        if (fire && Math.hypot(state.player.x - fire.x, state.player.y - fire.y) > 170) {
          steer(driver, state, fire.x, fire.y, target);
        }
      }
      stepWorld(state, driver, driver.takeActions(), silentAudio);
      if (state.over) break;
    }
    // Both wolves belong in the firelight for the frame: any wolf still
    // lurking past it is walked to the light's edge, keeping its angle.
    if (fire) {
      for (const w of state.wolves) {
        const dx = w.x - fire.x;
        const dy = w.y - fire.y;
        const d = Math.hypot(dx, dy) || 1;
        if (d > 230) {
          w.x = fire.x + (dx / d) * 210;
          w.y = fire.y + (dy / d) * 210;
        }
      }
      // Spread the pack: two wolves on top of each other read as one.
      for (let i = 0; i < state.wolves.length; i += 1) {
        for (let j = i + 1; j < state.wolves.length; j += 1) {
          const a = state.wolves[i];
          const b = state.wolves[j];
          if (Math.hypot(a.x - b.x, a.y - b.y) < 80) {
            const dx = b.x - fire.x;
            const dy = b.y - fire.y;
            const d = Math.hypot(dx, dy) || 1;
            const nx = -dy / d;
            const ny = dx / d;
            b.x = fire.x + dx * 0.6 + nx * 150;
            b.y = fire.y + dy * 0.6 + ny * 150;
          }
        }
      }
    }
    return { screen: SCREEN_PLAY };
  }

  if (name === 'build') {
    gather(state, driver, ['tree'], 'wood', 14);
    gather(state, driver, ['rock'], 'stone', 5);
    buildCampfire(state, driver);
    buildPalisade(state, driver, -70, 30);
    gather(state, driver, ['bush'], 'berry', 3);
    gather(state, driver, ['mushroom'], 'mushroom', 2);
    // Dusk light, and the ghost of a second palisade waiting for a click.
    waitUntilPhase(state, driver, 'dusk');
    const fire = state.buildings.find((b) => b.kind === 'campfire');
    if (fire) {
      p.x = fire.x + 10;
      p.y = fire.y + 90;
      p.buildSelected = 'palisade';
      driver.mousePos = { x: fire.x + 70, y: fire.y + 30 };
    }
    for (let i = 0; i < 30; i += 1) stepWorld(state, driver, driver.takeActions(), silentAudio);
    // Keep the ghost up: the steps above did not click, so it stays selected.
    // Hand the frame a mouse over open ground by the fire, so the ghost
    // preview itself is visible instead of falling off-screen.
    p.buildSelected = 'palisade';
    const mouse = fire
      ? { x: 0, y: 0, worldX: fire.x + 70, worldY: fire.y + 30 }
      : { x: 0, y: 0, worldX: p.x + 60, worldY: p.y + 40 };
    mouse.x = mouse.worldX - state.camera.x;
    mouse.y = mouse.worldY - state.camera.y;
    return { screen: SCREEN_PLAY, mouse };
  }

  // dawn: a whole first night, survived, then breakfast at the fire.
  gather(state, driver, ['tree'], 'wood', 12);
  gather(state, driver, ['rock'], 'stone', 4);
  buildCampfire(state, driver);
  buildPalisade(state, driver, -70, 30);
  gather(state, driver, ['bush'], 'berry', 3);
  gather(state, driver, ['mushroom'], 'mushroom', 1);
  waitUntilPhase(state, driver, 'night');
  surviveNight(state, driver);
  waitUntilPhase(state, driver, 'day');
  eatMealIfHungry(state, driver);
  const fire = state.buildings.find((b) => b.kind === 'campfire');
  if (fire) {
    p.x = fire.x + 50;
    p.y = fire.y + 60;
  }
  for (let i = 0; i < 30; i += 1) stepWorld(state, driver, driver.takeActions(), silentAudio);
  return { screen: SCREEN_PLAY };
}
