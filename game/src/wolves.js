// Gloom wolves: they sleep by day, hunt by night, and keep their distance
// from firelight. One job: chase the player, bite, die, drop meat.
import { WOLF, WORLD } from './config.js';
import { BUILD } from './config.js';

export function spawnWolf(state, rng) {
  const angle = rng.range(0, Math.PI * 2);
  const dist = rng.range(560, 720);
  const x = Math.max(40, Math.min(WORLD.width - 40, state.player.x + Math.cos(angle) * dist));
  const y = Math.max(40, Math.min(WORLD.height - 40, state.player.y + Math.sin(angle) * dist));
  const wolf = {
    x,
    y,
    radius: WOLF.radius,
    health: WOLF.health,
    maxHealth: WOLF.health,
    biteTimer: 0,
    hurtFlash: 0,
    walkPhase: rng.range(0, Math.PI * 2),
    state: 'hunt',
  };
  state.wolves.push(wolf);
  return wolf;
}

/** How many wolves this night should hold, growing with the day. */
export function wolvesForNight(day) {
  return Math.min(1 + day, 5);
}

function fireAt(state, x, y) {
  for (const b of state.buildings) {
    const def = BUILD[b.kind];
    if (!def.lightRadius) continue;
    if (b.kind === 'campfire' && !b.lit) continue;
    const dx = b.x - x;
    const dy = b.y - y;
    if (dx * dx + dy * dy < (def.lightRadius * 0.75) ** 2) return b;
  }
  return null;
}

export function stepWolf(state, wolf, dt, rng) {
  const player = state.player;
  wolf.biteTimer -= dt;
  if (wolf.hurtFlash > 0) wolf.hurtFlash -= dt;
  wolf.walkPhase += dt * 9;
  const dx = player.x - wolf.x;
  const dy = player.y - wolf.y;
  const dist = Math.hypot(dx, dy) || 1;
  const speed = state.night ? WOLF.speedNight : WOLF.speed;
  const fire = fireAt(state, wolf.x, wolf.y);
  let vx = 0;
  let vy = 0;
  if (fire && dist > 130) {
    // Circle the firelight, waiting for an opening.
    const fx = fire.x - wolf.x;
    const fy = fire.y - wolf.y;
    const fd = Math.hypot(fx, fy) || 1;
    vx = (-fy / fd) * speed * 0.55;
    vy = (fx / fd) * speed * 0.55;
  } else if (dist > player.radius + wolf.radius - 2) {
    vx = (dx / dist) * speed;
    vy = (dy / dist) * speed;
  }
  wolf.x += vx * dt;
  wolf.y += vy * dt;
  wolf.x = Math.max(30, Math.min(WORLD.width - 30, wolf.x));
  wolf.y = Math.max(30, Math.min(WORLD.height - 30, wolf.y));
  // Bite when close enough.
  if (dist <= player.radius + wolf.radius + 4 && wolf.biteTimer <= 0) {
    wolf.biteTimer = WOLF.biteSeconds;
    return { bite: true, damage: WOLF.damage };
  }
  return { bite: false, damage: 0 };
}
