// Particles, floating pick-up text, screen shake, rain and fireflies:
// every fleeting effect, kept in one place so the world stays readable.
import { createRandom } from './random.js';

export function createEffects(rng) {
  const particles = [];
  const floaters = [];
  const rain = [];
  const fireflies = [];
  let shake = 0;
  let shakeTime = 0;

  function burst(x, y, color, count, speed) {
    for (let i = 0; i < count; i += 1) {
      const a = rng.range(0, Math.PI * 2);
      const v = rng.range(speed * 0.3, speed);
      particles.push({
        x,
        y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v - 30,
        life: rng.range(0.3, 0.7),
        maxLife: 0.7,
        size: rng.range(2, 5),
        color,
        gravity: 260,
      });
    }
  }

  function floater(x, y, text, color) {
    floaters.push({ x, y, text, color, life: 1.1, maxLife: 1.1 });
  }

  function addShake(amount, seconds) {
    shake = Math.max(shake, amount);
    shakeTime = Math.max(shakeTime, seconds);
  }

  function step(dt, night, raining, camera, worldW, worldH) {
    for (let i = particles.length - 1; i >= 0; i -= 1) {
      const p = particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        particles.splice(i, 1);
        continue;
      }
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
    for (let i = floaters.length - 1; i >= 0; i -= 1) {
      const f = floaters[i];
      f.life -= dt;
      f.y -= 34 * dt;
      if (f.life <= 0) floaters.splice(i, 1);
    }
    if (shakeTime > 0) {
      shakeTime -= dt;
      if (shakeTime <= 0) shake = 0;
    }
    // Rain falls only while it rains, inside the camera's view.
    if (raining > 0 && rain.length < 90) {
      rain.push({
        x: camera.x + rng.range(-40, 1320),
        y: camera.y - 20,
        speed: rng.range(520, 720),
      });
    }
    for (let i = rain.length - 1; i >= 0; i -= 1) {
      const r = rain[i];
      r.y += r.speed * dt;
      r.x -= 60 * dt;
      if (r.y > camera.y + 740) rain.splice(i, 1);
    }
    // Fireflies drift at night, never by day.
    if (night && fireflies.length < 26) {
      fireflies.push({
        x: camera.x + rng.range(0, 1280),
        y: camera.y + rng.range(0, 720),
        phase: rng.range(0, Math.PI * 2),
        speed: rng.range(8, 26),
      });
    }
    for (let i = fireflies.length - 1; i >= 0; i -= 1) {
      const f = fireflies[i];
      f.phase += dt;
      f.x += Math.sin(f.phase * 0.7) * f.speed * dt;
      f.y += Math.cos(f.phase * 0.5) * f.speed * dt * 0.6;
      if (!night) fireflies.splice(i, 1);
    }
  }

  return {
    particles,
    floaters,
    rain,
    fireflies,
    burst,
    floater,
    addShake,
    step,
    get shake() {
      return shakeTime > 0 ? shake : 0;
    },
  };
}

export function seededEffects(seed) {
  return createEffects(createRandom(seed));
}
