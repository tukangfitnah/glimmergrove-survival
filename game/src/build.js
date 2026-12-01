// Building and crafting: what a campfire, a palisade and a torch post cost,
// where one may stand, and what the pack can be cooked into.
import { BUILD, CRAFT, WORLD } from './config.js';

/** The three buildings, in menu order. */
export const BUILD_ORDER = ['campfire', 'palisade', 'torchpost'];

export function canAfford(inventory, cost) {
  return Object.entries(cost).every(([item, n]) => (inventory[item] || 0) >= n);
}

export function pay(inventory, cost) {
  for (const [item, n] of Object.entries(cost)) inventory[item] -= n;
}

/** A spot is buildable when it is inside the wildwood, clear of nodes, buildings and the pond. */
export function buildableAt(state, x, y, radius) {
  if (x < 50 || x > WORLD.width - 50 || y < 50 || y > WORLD.height - 50) return false;
  const pond = state.wood.pond;
  if (((x - pond.x) / (pond.rx + 30)) ** 2 + ((y - pond.y) / (pond.ry + 30)) ** 2 < 1) return false;
  for (const node of state.nodes) {
    if (!node.grown) continue;
    const dx = node.x - x;
    const dy = node.y - y;
    if (dx * dx + dy * dy < (node.radius + radius + 6) ** 2) return false;
  }
  for (const b of state.buildings) {
    const dx = b.x - x;
    const dy = b.y - y;
    if (dx * dx + dy * dy < (b.radius + radius + 8) ** 2) return false;
  }
  const dx = state.player.x - x;
  const dy = state.player.y - y;
  if (dx * dx + dy * dy < (radius + 30) ** 2) return false;
  return true;
}

/** Place a building, paying its cost. Returns the building, or null. */
export function placeBuilding(state, kind, x, y) {
  const def = BUILD[kind];
  if (!def) return null;
  if (!canAfford(state.player.inventory, def.cost)) return null;
  if (!buildableAt(state, x, y, def.radius)) return null;
  pay(state.player.inventory, def.cost);
  const building = { kind, x, y, radius: def.radius, lit: kind === 'campfire', flame: 0 };
  state.buildings.push(building);
  state.stats.built += 1;
  return building;
}

/** Is a lit campfire within `range` of this point? */
export function nearFire(state, x, y, range) {
  for (const b of state.buildings) {
    if (b.kind !== 'campfire' || !b.lit) continue;
    const dx = b.x - x;
    const dy = b.y - y;
    if (dx * dx + dy * dy < range * range) return b;
  }
  return null;
}

/** Is any light (fire, torch post, lantern) warming this point? */
export function litRadiusAt(state, x, y) {
  let best = 0;
  for (const b of state.buildings) {
    const def = BUILD[b.kind];
    if (!def.lightRadius) continue;
    if (b.kind === 'campfire' && !b.lit) continue;
    const dx = b.x - x;
    const dy = b.y - y;
    const d = Math.sqrt(dx * dx + dy * dy);
    if (d < def.lightRadius) best = Math.max(best, def.lightRadius - d);
  }
  return best;
}

export function craftable(state, id) {
  const recipe = CRAFT[id];
  if (!recipe) return false;
  if (!canAfford(state.player.inventory, recipe.cost)) return false;
  if (recipe.needsFire && !nearFire(state, state.player.x, state.player.y, 220)) return false;
  return true;
}

/** Craft one item. Returns a message for the toast, or null when impossible. */
export function craft(state, id) {
  const recipe = CRAFT[id];
  if (!recipe) return null;
  if (recipe.needsFire && !nearFire(state, state.player.x, state.player.y, 220)) {
    return 'Need a lit campfire nearby to cook.';
  }
  if (!canAfford(state.player.inventory, recipe.cost)) return 'Not enough ingredients.';
  pay(state.player.inventory, recipe.cost);
  if (id === 'meal') {
    state.player.inventory.meal = (state.player.inventory.meal || 0) + 1;
    state.stats.mealsCooked += 1;
    return 'Cooked a warm meal (+52 hunger).';
  }
  if (id === 'bandage') {
    state.player.inventory.bandage = (state.player.inventory.bandage || 0) + 1;
    return 'Made a bandage. Press E to use it when hurt.';
  }
  return null;
}
