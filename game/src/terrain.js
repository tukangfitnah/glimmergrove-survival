// Growing the wildwood: where the pond, the clearing, the trees, rocks,
// berry bushes, herb patches and mushrooms land, from one seed. Nodes are
// plain objects the world steps and the renderer paints.
import { WORLD } from './config.js';

const MARGIN = 70;

function scatter(rng, count, minX, maxX, minY, maxY, keepOut) {
  const spots = [];
  let guard = 0;
  while (spots.length < count && guard < count * 40) {
    guard += 1;
    const x = rng.range(minX, maxX);
    const y = rng.range(minY, maxY);
    if (keepOut && keepOut(x, y)) continue;
    if (spots.some((s) => (s.x - x) ** 2 + (s.y - y) ** 2 < 2600)) continue;
    spots.push({ x, y });
  }
  return spots;
}

/**
 * Build a fresh wildwood. `home` is the clearing the player wakes in:
 * a campfire ring is already there, unlit, waiting for wood and stone.
 */
export function growWildwood(rng) {
  const pond = { x: WORLD.width * 0.78, y: WORLD.height * 0.24, rx: 220, ry: 130 };
  const home = { x: WORLD.width * 0.5, y: WORLD.height * 0.55 };
  const keepOut = (x, y) =>
    (x - home.x) ** 2 + (y - home.y) ** 2 < 200 * 200 ||
    ((x - pond.x) / pond.rx) ** 2 + ((y - pond.y) / pond.ry) ** 2 < 1.44;

  const trees = scatter(rng, 96, MARGIN, WORLD.width - MARGIN, MARGIN, WORLD.height - MARGIN, keepOut).map(
    (s) => ({
      kind: 'tree',
      x: s.x,
      y: s.y,
      radius: rng.range(22, 30),
      hits: 3,
      maxHits: 3,
      pine: rng.chance(0.6),
      sway: rng.range(0, Math.PI * 2),
      grown: true,
    }),
  );
  const rocks = scatter(rng, 34, MARGIN, WORLD.width - MARGIN, MARGIN, WORLD.height - MARGIN, keepOut).map(
    (s) => ({ kind: 'rock', x: s.x, y: s.y, radius: rng.range(20, 28), hits: 3, maxHits: 3, grown: true }),
  );
  const bushes = scatter(rng, 26, MARGIN, WORLD.width - MARGIN, MARGIN, WORLD.height - MARGIN, keepOut).map(
    (s) => ({ kind: 'bush', x: s.x, y: s.y, radius: 20, hits: 3, maxHits: 3, regrow: 0, grown: true }),
  );
  const herbs = scatter(rng, 30, MARGIN, WORLD.width - MARGIN, MARGIN, WORLD.height - MARGIN, keepOut).map(
    (s) => ({ kind: 'herbPatch', x: s.x, y: s.y, radius: 16, hits: 2, maxHits: 2, grown: true }),
  );
  const mushrooms = scatter(rng, 22, MARGIN, WORLD.width - MARGIN, MARGIN, WORLD.height - MARGIN, keepOut).map(
    (s) => ({ kind: 'mushroom', x: s.x, y: s.y, radius: 14, hits: 1, maxHits: 1, grown: true }),
  );
  // Grass tufts and flowers are decoration only: no collision, no yield.
  const tufts = scatter(rng, 260, MARGIN, WORLD.width - MARGIN, MARGIN, WORLD.height - MARGIN, null).map(
    (s) => ({ x: s.x, y: s.y, flower: rng.chance(0.22), hue: rng.pick(['#e8d44d', '#e87ab0', '#f2f2f2', '#c98ae8']) }),
  );
  return { pond, home, trees, rocks, bushes, herbs, mushrooms, tufts };
}

/** Every gatherable node in one list, in a stable order. */
export function allNodes(wood) {
  return [...wood.trees, ...wood.rocks, ...wood.bushes, ...wood.herbs, ...wood.mushrooms];
}
