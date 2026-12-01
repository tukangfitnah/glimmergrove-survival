// Wren, the forager: walking, swinging the hatchet, gathering, eating,
// and using a bandage. Movement collides with nodes, buildings and wolves.
import { EAT, NODE, PLAYER, WORLD } from './config.js';
import { allNodes } from './terrain.js';

function collideCircle(state, x, y, radius) {
  // Nodes and buildings are solid; the pond is shallow water, walkable.
  for (const node of state.nodes) {
    if (!node.grown) continue;
    const dx = node.x - x;
    const dy = node.y - y;
    const min = node.radius * 0.8 + radius;
    if (dx * dx + dy * dy < min * min) return node;
  }
  for (const b of state.buildings) {
    const dx = b.x - x;
    const dy = b.y - y;
    const min = b.radius * 0.75 + radius;
    if (dx * dx + dy * dy < min * min) return b;
  }
  for (const w of state.wolves) {
    const dx = w.x - x;
    const dy = w.y - y;
    const min = w.radius + radius;
    if (dx * dx + dy * dy < min * min) return w;
  }
  return null;
}

export function movePlayer(state, dir, dt) {
  const p = state.player;
  if (dir.x === 0 && dir.y === 0) return;
  const nx = p.x + dir.x * PLAYER.speed * dt;
  const ny = p.y + dir.y * PLAYER.speed * dt;
  p.face = Math.atan2(dir.y, dir.x);
  p.moving = true;
  p.walkPhase += dt * 11;
  const cx = Math.max(PLAYER.radius, Math.min(WORLD.width - PLAYER.radius, nx));
  const cy = Math.max(PLAYER.radius, Math.min(WORLD.height - PLAYER.radius, ny));
  if (!collideCircle(state, cx, p.y, PLAYER.radius)) p.x = cx;
  if (!collideCircle(state, p.x, cy, PLAYER.radius)) p.y = cy;
}

function nearestNode(state, x, y, range) {
  let best = null;
  let bestD = range;
  for (const node of state.nodes) {
    if (!node.grown) continue;
    const d = Math.hypot(node.x - x, node.y - y) - node.radius;
    if (d < bestD) {
      bestD = d;
      best = node;
    }
  }
  return best;
}

function nearestWolf(state, x, y, range) {
  let best = null;
  let bestD = range;
  for (const w of state.wolves) {
    const d = Math.hypot(w.x - x, w.y - y) - w.radius;
    if (d < bestD) {
      bestD = d;
      best = w;
    }
  }
  return best;
}

/**
 * Swing the hatchet toward a point: hit a wolf first, else gather from the
 * nearest node in reach. Returns what happened, for sound and feedback.
 */
export function swingAt(state, wx, wy, effects, audio) {
  const p = state.player;
  if (p.swingTimer > 0) return null;
  p.swingTimer = PLAYER.swingSeconds;
  p.swingAngle = Math.atan2(wy - p.y, wx - p.x);
  const wolf = nearestWolf(state, p.x, p.y, PLAYER.reach + 10);
  const aimD = wolf ? Math.hypot(wolf.x - p.x, wolf.y - p.y) : Infinity;
  if (wolf && aimD < PLAYER.reach + wolf.radius) {
    wolf.health -= PLAYER.hatchetDamage;
    wolf.hurtFlash = 0.18;
    effects.burst(wolf.x, wolf.y, '#c94f4f', 10, 160);
    effects.floater(wolf.x, wolf.y - 24, `-${PLAYER.hatchetDamage}`, '#ff8a7a');
    audio.chop();
    if (wolf.health <= 0) {
      state.wolves.splice(state.wolves.indexOf(wolf), 1);
      state.player.inventory.meat = (state.player.inventory.meat || 0) + 2;
      state.stats.wolvesFended += 1;
      effects.burst(wolf.x, wolf.y, '#8a93a3', 16, 200);
      effects.floater(wolf.x, wolf.y - 30, '+2 Meat — wolf fended!', '#ffd27a');
      audio.wolfDie();
      return { kind: 'wolfKill' };
    }
    return { kind: 'wolfHit' };
  }
  const node = nearestNode(state, p.x, p.y, PLAYER.reach);
  if (node) {
    const def = NODE[node.kind];
    node.hits -= 1;
    if (node.kind === 'rock') audio.mine();
    else audio.chop();
    effects.burst(node.x, node.y - 10, node.kind === 'tree' ? '#7bc96f' : '#d8c08a', 8, 130);
    // Every hit pays: a tree gives its wood chop by chop, not only when it falls.
    state.player.inventory[def.yield] = (state.player.inventory[def.yield] || 0) + def.amount;
    state.stats.gathered += def.amount;
    effects.floater(node.x, node.y - 30, `+${def.amount} ${cap(def.yield)}`, '#ffe9a8');
    audio.pickup();
    if (node.hits <= 0) {
      node.grown = false;
      if (node.kind === 'bush') node.regrow = NODE.bush.regrowSeconds;
      return { kind: 'gathered', item: def.yield, node };
    }
    return { kind: 'hit', node };
  }
  audio.chop();
  return { kind: 'swing' };
}

function cap(s) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/**
 * E (use): a bandage first when hurt, else the best food in the pack.
 * Returns a message for the toast, or null when nothing was usable.
 */
export function usePack(state, audio) {
  const p = state.player;
  const inv = p.inventory;
  if (p.health < p.maxHealth - 5 && (inv.bandage || 0) > 0) {
    inv.bandage -= 1;
    p.health = Math.min(p.maxHealth, p.health + 30);
    audio.eat();
    return 'Bandage used. +30 health.';
  }
  if ((inv.meal || 0) > 0 && (p.hunger < 96 || p.health < p.maxHealth)) {
    inv.meal -= 1;
    p.hunger = Math.min(p.maxHunger, p.hunger + EAT.meal.hunger);
    p.health = Math.min(p.maxHealth, p.health + EAT.meal.health);
    audio.eat();
    return 'Ate a cooked meal. Warm and full.';
  }
  if ((inv.berry || 0) > 0 && p.hunger < 96) {
    inv.berry -= 1;
    p.hunger = Math.min(p.maxHunger, p.hunger + EAT.berry.hunger);
    audio.eat();
    return 'Ate berries. +16 hunger.';
  }
  if ((inv.mushroom || 0) > 0 && p.hunger < 96) {
    inv.mushroom -= 1;
    p.hunger = Math.min(p.maxHunger, p.hunger + EAT.mushroom.hunger);
    audio.eat();
    return 'Ate a mushroom. +10 hunger.';
  }
  return 'Nothing to eat or use right now.';
}

export { allNodes };
