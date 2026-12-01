// Painting Glimmergrove: the wildwood, its day and night light, the weather,
// Wren, the wolves, and a HUD drawn in the same wood-and-parchment art.
import { BUILD, DAY_LENGTH, DAY_PHASE, FONT, ITEMS, PALETTE, VIEW, WORLD } from './config.js';
import { lightLevel, phaseOf } from './world.js';
import { buildableAt } from './build.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';
export const SCREEN_WIN = 'win';

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const lightCanvas = document.createElement('canvas');
  lightCanvas.width = VIEW.width;
  lightCanvas.height = VIEW.height;
  const lightCtx = lightCanvas.getContext('2d');

// Inventory icons are drawn shapes, never emoji: headless browsers may have
// no colour-emoji font, and a tofu box in the hotbar would read as broken.
function drawItemIcon(id, x, y) {
  ctx.save();
  ctx.translate(x, y);
  if (id === 'wood') {
    ctx.fillStyle = '#a9713f';
    ctx.fillRect(-11, -5, 22, 10);
    ctx.fillStyle = '#d8b078';
    ctx.beginPath();
    ctx.arc(11, 0, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#6b4a2f';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(11, 0, 5, 0, Math.PI * 2);
    ctx.stroke();
  } else if (id === 'stone') {
    ctx.fillStyle = '#9aa3ad';
    ctx.beginPath();
    ctx.moveTo(-11, 6);
    ctx.lineTo(-7, -8);
    ctx.lineTo(6, -9);
    ctx.lineTo(11, 4);
    ctx.lineTo(4, 9);
    ctx.closePath();
    ctx.fill();
  } else if (id === 'berry') {
    ctx.fillStyle = '#d94f6a';
    ctx.beginPath();
    ctx.arc(-5, -2, 6, 0, Math.PI * 2);
    ctx.arc(5, 2, 6, 0, Math.PI * 2);
    ctx.arc(1, -7, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#7bc96f';
    ctx.fillRect(-1, -13, 3, 5);
  } else if (id === 'herb') {
    ctx.strokeStyle = '#7bc96f';
    ctx.lineWidth = 3;
    for (const dx of [-7, 0, 7]) {
      ctx.beginPath();
      ctx.moveTo(dx, 9);
      ctx.quadraticCurveTo(dx + 3, -4, dx + 5, -9);
      ctx.stroke();
    }
  } else if (id === 'mushroom') {
    ctx.fillStyle = '#efe3c8';
    ctx.fillRect(-3, -2, 6, 11);
    ctx.fillStyle = '#d94f4f';
    ctx.beginPath();
    ctx.arc(0, -2, 11, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(-4, -6, 2, 0, Math.PI * 2);
    ctx.arc(4, -8, 2, 0, Math.PI * 2);
    ctx.fill();
  } else if (id === 'meat') {
    ctx.fillStyle = '#c96a4a';
    ctx.beginPath();
    ctx.ellipse(0, -1, 10, 7, -0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#efe3c8';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(9, 5);
    ctx.lineTo(14, 10);
    ctx.stroke();
  } else if (id === 'meal') {
    ctx.fillStyle = '#b35a1e';
    ctx.beginPath();
    ctx.arc(0, 2, 11, 0, Math.PI);
    ctx.fill();
    ctx.fillStyle = '#f2a541';
    ctx.beginPath();
    ctx.arc(0, 2, 9, 0, Math.PI);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.7)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-4, -4);
    ctx.quadraticCurveTo(-6, -9, -3, -12);
    ctx.moveTo(3, -4);
    ctx.quadraticCurveTo(5, -9, 2, -12);
    ctx.stroke();
  } else if (id === 'bandage') {
    ctx.fillStyle = '#f0e6d2';
    ctx.save();
    ctx.rotate(-0.5);
    ctx.fillRect(-12, -5, 24, 10);
    ctx.fillStyle = '#c94f4f';
    ctx.beginPath();
    ctx.arc(-5, 0, 1.6, 0, Math.PI * 2);
    ctx.arc(0, 0, 1.6, 0, Math.PI * 2);
    ctx.arc(5, 0, 1.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}


  function skyColor(state) {
    const t = state.time;
    if (t < DAY_PHASE.day - 12) return PALETTE.skyDay;
    if (t < DAY_PHASE.day) return mix(PALETTE.skyDay, PALETTE.skyDusk, (t - (DAY_PHASE.day - 12)) / 12);
    if (t < DAY_PHASE.dusk) return mix(PALETTE.skyDusk, PALETTE.skyNight, (t - DAY_PHASE.day) / (DAY_PHASE.dusk - DAY_PHASE.day));
    if (t < DAY_LENGTH - 8) return PALETTE.skyNight;
    return mix(PALETTE.skyNight, PALETTE.skyDay, (t - (DAY_LENGTH - 8)) / 8);
  }

  function mix(a, b, f) {
    const pa = parse(a);
    const pb = parse(b);
    const c = pa.map((v, i) => Math.round(v + (pb[i] - v) * f));
    return `rgb(${c[0]},${c[1]},${c[2]})`;
  }
  function parse(hex) {
    return [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
  }

  function drawGround(state) {
    const light = lightLevel(state);
    const grass = mix(PALETTE.grassNight, PALETTE.grassDay, light);
    ctx.fillStyle = grass;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    // Mown patches and dry grass, fixed by the seed's tufts.
    for (const tuft of state.wood.tufts) {
      const sx = tuft.x - state.camera.x;
      const sy = tuft.y - state.camera.y;
      if (sx < -20 || sx > VIEW.width + 20 || sy < -20 || sy > VIEW.height + 20) continue;
      ctx.strokeStyle = light > 0.5 ? 'rgba(60,110,40,0.7)' : 'rgba(30,60,35,0.7)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(sx - 4, sy);
      ctx.lineTo(sx - 6, sy - 9);
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx, sy - 11);
      ctx.moveTo(sx + 4, sy);
      ctx.lineTo(sx + 6, sy - 8);
      ctx.stroke();
      if (tuft.flower) {
        ctx.fillStyle = tuft.hue;
        ctx.beginPath();
        ctx.arc(sx, sy - 12, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // The pond, ringed with reeds.
    const pond = state.wood.pond;
    ctx.fillStyle = light > 0.5 ? PALETTE.pond : PALETTE.pondNight;
    ctx.beginPath();
    ctx.ellipse(pond.x - state.camera.x, pond.y - state.camera.y, pond.rx, pond.ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(220,235,240,0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(pond.x - state.camera.x, pond.y - state.camera.y, pond.rx - 12, pond.ry - 9, 0, 0.3, Math.PI * 1.4);
    ctx.stroke();
    // The home clearing: a stone fire-ring waits, unlit, where Wren woke.
    const home = state.wood.home;
    ctx.fillStyle = 'rgba(138,107,72,0.55)';
    ctx.beginPath();
    ctx.ellipse(home.x - state.camera.x, home.y - state.camera.y, 120, 70, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#6e6e6e';
    ctx.lineWidth = 3;
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(home.x - state.camera.x + Math.cos(a) * 26, home.y - state.camera.y + Math.sin(a) * 26, 5, 0, Math.PI * 2);
      ctx.fillStyle = '#8d949c';
      ctx.fill();
      ctx.stroke();
    }
  }

  function drawNode(state, node) {
    const sx = node.x - state.camera.x;
    const sy = node.y - state.camera.y;
    if (sx < -80 || sx > VIEW.width + 80 || sy < -80 || sy > VIEW.height + 80) return;
    const sway = Math.sin(state.time * 1.4 + node.sway || 0) * 2;
    if (node.kind === 'tree') {
      const h = node.radius * 2.6;
      ctx.fillStyle = PALETTE.trunk;
      ctx.fillRect(sx - 5, sy - 8, 10, 22);
      ctx.fillStyle = node.pine ? PALETTE.pine : PALETTE.oak;
      if (node.pine) {
        for (let i = 0; i < 3; i += 1) {
          const w = node.radius * (1.5 - i * 0.38);
          const y = sy - 10 - i * (h / 3.4);
          ctx.beginPath();
          ctx.moveTo(sx - w + sway, y + 18);
          ctx.lineTo(sx + sway, y - 16);
          ctx.lineTo(sx + w + sway, y + 18);
          ctx.closePath();
          ctx.fill();
        }
      } else {
        ctx.beginPath();
        ctx.arc(sx + sway, sy - h * 0.42, node.radius * 1.15, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(sx - node.radius * 0.6 + sway, sy - h * 0.3, node.radius * 0.7, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(sx + node.radius * 0.6 + sway, sy - h * 0.3, node.radius * 0.7, 0, Math.PI * 2);
        ctx.fill();
      }
      drawHits(node, sx, sy - h - 6);
    } else if (node.kind === 'rock') {
      ctx.fillStyle = PALETTE.rock;
      ctx.beginPath();
      ctx.moveTo(sx - node.radius, sy + 6);
      ctx.lineTo(sx - node.radius * 0.6, sy - node.radius * 0.8);
      ctx.lineTo(sx + node.radius * 0.5, sy - node.radius);
      ctx.lineTo(sx + node.radius, sy + 2);
      ctx.lineTo(sx + node.radius * 0.6, sy + 10);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = PALETTE.rockDark;
      ctx.beginPath();
      ctx.moveTo(sx - node.radius * 0.4, sy - node.radius * 0.5);
      ctx.lineTo(sx + node.radius * 0.3, sy - node.radius * 0.7);
      ctx.lineTo(sx + node.radius * 0.5, sy - node.radius * 0.1);
      ctx.closePath();
      ctx.fill();
      drawHits(node, sx, sy - node.radius - 16);
    } else if (node.kind === 'bush') {
      ctx.fillStyle = '#3f7a2e';
      ctx.beginPath();
      ctx.arc(sx - 10, sy - 4, 12, 0, Math.PI * 2);
      ctx.arc(sx + 10, sy - 4, 12, 0, Math.PI * 2);
      ctx.arc(sx, sy - 12, 14, 0, Math.PI * 2);
      ctx.fill();
      if (node.hits > 0) {
        ctx.fillStyle = PALETTE.berry;
        const spots = [[-8, -8], [6, -14], [10, -2], [-2, -16]];
        for (let i = 0; i < node.hits; i += 1) {
          ctx.beginPath();
          ctx.arc(sx + spots[i][0], sy + spots[i][1], 4, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      drawHits(node, sx, sy - 34);
    } else if (node.kind === 'herbPatch') {
      ctx.strokeStyle = '#5da24e';
      ctx.lineWidth = 3;
      for (let i = -1; i <= 1; i += 1) {
        ctx.beginPath();
        ctx.moveTo(sx + i * 7, sy);
        ctx.quadraticCurveTo(sx + i * 7 + 4, sy - 12, sx + i * 7 + (i === 0 ? 0 : 6), sy - 18);
        ctx.stroke();
      }
      drawHits(node, sx, sy - 30);
    } else if (node.kind === 'mushroom') {
      ctx.fillStyle = '#efe3c8';
      ctx.fillRect(sx - 3, sy - 10, 6, 12);
      ctx.fillStyle = '#d94f4f';
      ctx.beginPath();
      ctx.arc(sx, sy - 10, 11, Math.PI, 0);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(sx - 4, sy - 14, 2, 0, Math.PI * 2);
      ctx.arc(sx + 4, sy - 16, 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawHits(node, sx, sy) {
    if (node.hits >= node.maxHits || node.hits <= 0) return;
    ctx.fillStyle = 'rgba(20,20,16,0.75)';
    ctx.fillRect(sx - 16, sy, 32, 6);
    ctx.fillStyle = '#ffd27a';
    ctx.fillRect(sx - 15, sy + 1, 30 * (node.hits / node.maxHits), 4);
  }

  function drawBuilding(state, b) {
    const sx = b.x - state.camera.x;
    const sy = b.y - state.camera.y;
    if (sx < -120 || sx > VIEW.width + 120 || sy < -120 || sy > VIEW.height + 120) return;
    if (b.kind === 'campfire') {
      ctx.fillStyle = '#6e6e6e';
      for (let i = 0; i < 7; i += 1) {
        const a = (i / 7) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(sx + Math.cos(a) * 20, sy + Math.sin(a) * 14, 6, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.strokeStyle = '#5a3a22';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(sx - 12, sy - 4);
      ctx.lineTo(sx + 12, sy + 4);
      ctx.moveTo(sx + 12, sy - 4);
      ctx.lineTo(sx - 12, sy + 4);
      ctx.stroke();
      if (b.lit) drawFlame(sx, sy - 8, 26 * (b.flame || 1));
    } else if (b.kind === 'palisade') {
      ctx.fillStyle = '#8a6b48';
      for (let i = -2; i <= 2; i += 1) {
        const lx = sx + i * 13;
        ctx.beginPath();
        ctx.moveTo(lx - 6, sy + 16);
        ctx.lineTo(lx - 6, sy - 22);
        ctx.lineTo(lx, sy - 30);
        ctx.lineTo(lx + 6, sy - 22);
        ctx.lineTo(lx + 6, sy + 16);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#5f4526';
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    } else if (b.kind === 'torchpost') {
      ctx.fillStyle = '#5a3a22';
      ctx.fillRect(sx - 4, sy - 34, 8, 40);
      ctx.fillStyle = '#3a2a18';
      ctx.fillRect(sx - 8, sy - 38, 16, 8);
      drawFlame(sx, sy - 42, 15 * (b.flame || 1));
    }
  }

  function drawFlame(x, y, size) {
    ctx.fillStyle = 'rgba(255,154,42,0.35)';
    ctx.beginPath();
    ctx.arc(x, y, size * 1.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.ember;
    ctx.beginPath();
    ctx.moveTo(x - size * 0.55, y + size * 0.4);
    ctx.quadraticCurveTo(x - size * 0.7, y - size * 0.5, x, y - size);
    ctx.quadraticCurveTo(x + size * 0.7, y - size * 0.5, x + size * 0.55, y + size * 0.4);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffd23f';
    ctx.beginPath();
    ctx.moveTo(x - size * 0.28, y + size * 0.3);
    ctx.quadraticCurveTo(x - size * 0.3, y - size * 0.3, x, y - size * 0.55);
    ctx.quadraticCurveTo(x + size * 0.3, y - size * 0.3, x + size * 0.28, y + size * 0.3);
    ctx.closePath();
    ctx.fill();
  }

  function drawPlayer(state) {
    const p = state.player;
    const sx = p.x - state.camera.x;
    const sy = p.y - state.camera.y;
    const bob = p.moving ? Math.sin(p.walkPhase) * 2 : 0;
    ctx.save();
    ctx.translate(sx, sy + bob * 0.3);
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(0, 12, 16, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    // Body: blue shirt, satchel, straw hat.
    ctx.fillStyle = PALETTE.playerShirt;
    ctx.beginPath();
    ctx.arc(0, 0, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#8a6b48';
    ctx.fillRect(-14, -2, 7, 12);
    ctx.fillStyle = '#e8b34b';
    ctx.beginPath();
    ctx.arc(0, -18, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#c98f2e';
    ctx.beginPath();
    ctx.ellipse(0, -20, 16, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    // Eyes look toward the facing.
    ctx.fillStyle = '#222';
    ctx.beginPath();
    ctx.arc(Math.cos(p.face) * 4 - 3, -19, 1.6, 0, Math.PI * 2);
    ctx.arc(Math.cos(p.face) * 4 + 3, -19, 1.6, 0, Math.PI * 2);
    ctx.fill();
    // Hatchet, swinging.
    const swing = p.swingTimer > 0 ? Math.sin((1 - p.swingTimer / 0.38) * Math.PI) : 0;
    const armAngle = p.swingAngle + swing * 1.2 - 0.4;
    ctx.strokeStyle = '#5a3a22';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(armAngle) * 22, Math.sin(armAngle) * 22);
    ctx.stroke();
    ctx.fillStyle = '#c8ccd2';
    ctx.beginPath();
    ctx.arc(Math.cos(armAngle) * 24, Math.sin(armAngle) * 24, 6, 0, Math.PI * 2);
    ctx.fill();
    if (swing > 0.3) {
      ctx.strokeStyle = 'rgba(255,255,255,0.55)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, 30, p.swingAngle - 1.1, p.swingAngle + 0.9);
      ctx.stroke();
    }
    if (p.hurtFlash > 0) {
      ctx.fillStyle = 'rgba(229,83,75,0.45)';
      ctx.beginPath();
      ctx.arc(0, -6, 22, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawWolf(state, w) {
    const sx = w.x - state.camera.x;
    const sy = w.y - state.camera.y;
    const leg = Math.sin(w.walkPhase) * 4;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(0, 12, 18, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    const angle = Math.atan2(state.player.y - w.y, state.player.x - w.x);
    ctx.rotate(angle);
    ctx.fillStyle = w.hurtFlash > 0 ? '#7a4a52' : PALETTE.wolf;
    // Tail, body, head, ears, legs.
    ctx.beginPath();
    ctx.moveTo(-20, 0);
    ctx.lineTo(-32, -6 - leg * 0.4);
    ctx.lineTo(-30, 4);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(0, 0, 20, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(20, -2, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(14, -10);
    ctx.lineTo(17, -18);
    ctx.lineTo(21, -10);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = PALETTE.wolfEye;
    ctx.beginPath();
    ctx.arc(24, -5, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#22242c';
    ctx.fillRect(14 + leg, 8, 4, 8);
    ctx.fillRect(-2 - leg, 8, 4, 8);
    ctx.fillRect(-14 + leg, 8, 4, 8);
    ctx.restore();
    if (w.health < w.maxHealth) {
      ctx.fillStyle = 'rgba(20,20,16,0.75)';
      ctx.fillRect(sx - 18, sy - 30, 36, 5);
      ctx.fillStyle = '#e5534b';
      ctx.fillRect(sx - 17, sy - 29, 34 * (w.health / w.maxHealth), 3);
    }
  }

  function drawNight(state) {
    const light = lightLevel(state);
    if (light > 0.92) return;
    lightCtx.clearRect(0, 0, VIEW.width, VIEW.height);
    const darkness = 1 - light;
    lightCtx.fillStyle = `rgba(6,10,24,${(darkness * 0.88).toFixed(3)})`;
    lightCtx.fillRect(0, 0, VIEW.width, VIEW.height);
    lightCtx.globalCompositeOperation = 'destination-out';
    const holes = [];
    const p = state.player;
    holes.push({ x: p.x - state.camera.x, y: p.y - state.camera.y, r: 110 + 40 * light });
    for (const b of state.buildings) {
      const def = BUILD[b.kind];
      if (!def.lightRadius) continue;
      if (b.kind === 'campfire' && !b.lit) continue;
      const rainDim = state.rain > 0 ? 0.85 : 1;
      holes.push({
        x: b.x - state.camera.x,
        y: b.y - state.camera.y,
        r: def.lightRadius * rainDim * (b.kind === 'campfire' ? (b.flame || 1) : 1),
      });
    }
    for (const h of holes) {
      const g = lightCtx.createRadialGradient(h.x, h.y, h.r * 0.15, h.x, h.y, h.r);
      g.addColorStop(0, 'rgba(0,0,0,1)');
      g.addColorStop(0.7, 'rgba(0,0,0,0.75)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      lightCtx.fillStyle = g;
      lightCtx.beginPath();
      lightCtx.arc(h.x, h.y, h.r, 0, Math.PI * 2);
      lightCtx.fill();
    }
    lightCtx.globalCompositeOperation = 'source-over';
    ctx.drawImage(lightCanvas, 0, 0);
    // Stars and the moon when it is truly dark.
    if (light < 0.4) {
      const starAlpha = (0.4 - light) * 2.2;
      ctx.fillStyle = `rgba(255,255,255,${starAlpha.toFixed(2)})`;
      for (let i = 0; i < 40; i += 1) {
        const x = (i * 173 + 60) % VIEW.width;
        const y = ((i * 97 + 30) % 260) + 20;
        ctx.fillRect(x, y, 2, 2);
      }
      const mx = VIEW.width - 130;
      const my = 84;
      ctx.fillStyle = '#f4ead2';
      ctx.beginPath();
      ctx.arc(mx, my, 26, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#d8cdb2';
      ctx.beginPath();
      ctx.arc(mx - 8, my - 6, 6, 0, Math.PI * 2);
      ctx.arc(mx + 9, my + 8, 4, 0, Math.PI * 2);
      ctx.fill();
    }
    // Fireflies drift through the dark.
    for (const f of state.effects.fireflies) {
      const glow = 0.4 + 0.6 * Math.abs(Math.sin(f.phase * 2));
      ctx.fillStyle = `rgba(220,255,120,${(glow * 0.9).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(f.x - state.camera.x, f.y - state.camera.y, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawRain(state) {
    if (state.rain <= 0.05) return;
    ctx.strokeStyle = `rgba(180,200,220,${(state.rain * 0.5).toFixed(2)})`;
    ctx.lineWidth = 1;
    for (const r of state.effects.rain) {
      ctx.beginPath();
      ctx.moveTo(r.x - state.camera.x, r.y - state.camera.y);
      ctx.lineTo(r.x - state.camera.x - 6, r.y - state.camera.y + 16);
      ctx.stroke();
    }
  }

  function drawParticles(state) {
    for (const pt of state.effects.particles) {
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.fillRect(pt.x - state.camera.x - pt.size / 2, pt.y - state.camera.y - pt.size / 2, pt.size, pt.size);
    }
    ctx.globalAlpha = 1;
    for (const f of state.effects.floaters) {
      ctx.globalAlpha = Math.max(0, f.life / f.maxLife);
      ctx.font = 'bold 15px ' + FONT;
      ctx.fillStyle = f.color;
      ctx.strokeStyle = 'rgba(0,0,0,0.6)';
      ctx.lineWidth = 3;
      const tx = f.x - state.camera.x;
      const ty = f.y - state.camera.y;
      ctx.strokeText(f.text, tx, ty);
      ctx.fillText(f.text, tx, ty);
    }
    ctx.globalAlpha = 1;
  }

  function drawBuildGhost(state, mouse) {
    const p = state.player;
    if (!p.buildSelected) return;
    const def = BUILD[p.buildSelected];
    const ok = buildableAt(state, mouse.worldX, mouse.worldY, def.radius) && (() => {
      let afford = true;
      for (const [item, n] of Object.entries(def.cost)) if ((p.inventory[item] || 0) < n) afford = false;
      return afford;
    })();
    const gx = mouse.worldX - state.camera.x;
    const gy = mouse.worldY - state.camera.y;
    ctx.globalAlpha = 0.55;
    ctx.fillStyle = ok ? '#7bc96f' : '#e5534b';
    ctx.beginPath();
    ctx.arc(gx, gy, def.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    if (def.lightRadius) {
      ctx.strokeStyle = ok ? 'rgba(255,210,122,0.5)' : 'rgba(229,83,75,0.4)';
      ctx.lineWidth = 2;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.arc(gx, gy, def.lightRadius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.font = 'bold 14px ' + FONT;
    ctx.fillStyle = PALETTE.text;
    ctx.strokeStyle = 'rgba(0,0,0,0.7)';
    ctx.lineWidth = 3;
    const label = `${def.name} — ${Object.entries(def.cost).map(([k, v]) => `${v} ${k}`).join(' + ')}`;
    ctx.strokeText(label, gx + 18, gy - 18);
    ctx.fillText(label, gx + 18, gy - 18);
  }

  function panel(x, y, w, h) {
    ctx.fillStyle = PALETTE.panel;
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 2;
    roundRect(x, y, w, h, 10);
    ctx.fill();
    ctx.stroke();
  }

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function bar(x, y, w, h, frac, color, label) {
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    roundRect(x, y, w, h, h / 2);
    ctx.fill();
    ctx.fillStyle = color;
    if (frac > 0) {
      roundRect(x + 2, y + 2, Math.max(6, (w - 4) * frac), h - 4, (h - 4) / 2);
      ctx.fill();
    }
    ctx.font = `bold ${h - 4}px ` + FONT;
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'center';
    ctx.fillText(label, x + w / 2, y + h - 5);
    ctx.textAlign = 'left';
  }

  function drawHUD(state, screen) {
    const p = state.player;
    // Top-left: day dial and clock.
    panel(12, 12, 250, 64);
    const cx = 44;
    const cy = 44;
    ctx.fillStyle = '#1b2430';
    ctx.beginPath();
    ctx.arc(cx, cy, 22, 0, Math.PI * 2);
    ctx.fill();
    const frac = state.time / DAY_LENGTH;
    const sunAngle = -Math.PI / 2 + frac * Math.PI * 2;
    const sunX = cx + Math.cos(sunAngle) * 15;
    const sunY = cy + Math.sin(sunAngle) * 15;
    ctx.fillStyle = phaseOf(state) === 'night' ? '#f4ead2' : '#ffd23f';
    ctx.beginPath();
    ctx.arc(sunX, sunY, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, 22, 0, Math.PI * 2);
    ctx.stroke();
    ctx.font = 'bold 19px ' + FONT;
    ctx.fillStyle = PALETTE.text;
    ctx.fillText(`Day ${state.day} of 5`, 76, 36);
    ctx.font = '15px ' + FONT;
    ctx.fillStyle = PALETTE.muted;
    const phaseName = phaseOf(state) === 'day' ? 'Daylight' : phaseOf(state) === 'dusk' ? 'Dusk — night soon' : 'Night — stay by the fire';
    ctx.fillText(phaseName, 76, 58);
    // Top-right: health and hunger.
    panel(VIEW.width - 272, 12, 260, 64);
    ctx.font = 'bold 13px ' + FONT;
    ctx.fillStyle = PALETTE.text;
    ctx.fillText('Health', VIEW.width - 260, 32);
    bar(VIEW.width - 178, 20, 154, 16, p.health / p.maxHealth, PALETTE.hp, `${Math.ceil(p.health)}`);
    ctx.fillText('Hunger', VIEW.width - 260, 58);
    bar(VIEW.width - 178, 46, 154, 16, p.hunger / p.maxHunger, PALETTE.hunger, `${Math.ceil(p.hunger)}`);
    // Objective line, under the day dial.
    if (state.objective) {
      ctx.font = '15px ' + FONT;
      const w = ctx.measureText(state.objective).width + 24;
      panel(12, 84, Math.min(w, 560), 30);
      ctx.fillStyle = '#ffe9a8';
      ctx.fillText('> ' + state.objective, 24, 104);
    }
    // Toast.
    if (state.toastTimer > 0 && state.toast) {
      ctx.font = '16px ' + FONT;
      const w = ctx.measureText(state.toast).width + 28;
      panel((VIEW.width - w) / 2, 84, w, 32);
      ctx.fillStyle = PALETTE.text;
      ctx.textAlign = 'center';
      ctx.fillText(state.toast, VIEW.width / 2, 105);
      ctx.textAlign = 'left';
    }
    // Bottom: inventory hotbar.
    const slot = 62;
    const barW = ITEMS.length * slot + 10;
    const bx = (VIEW.width - barW) / 2;
    const by = VIEW.height - 74;
    panel(bx, by, barW, 62);
    ITEMS.forEach((item, i) => {
      const x = bx + 5 + i * slot;
      drawItemIcon(item.id, x + 28, by + 24);
      ctx.font = 'bold 15px ' + FONT;
      ctx.textAlign = 'center';
      ctx.fillStyle = PALETTE.text;
      ctx.fillText(String(p.inventory[item.id] || 0), x + 28, by + 52);
      ctx.textAlign = 'left';
    });
    // Bottom-left: build and craft keys.
    panel(12, VIEW.height - 116, 300, 104);
    ctx.font = 'bold 14px ' + FONT;
    ctx.fillStyle = PALETTE.text;
    ctx.fillText('Build  [1] Campfire  [2] Palisade  [3] Torch', 24, VIEW.height - 94);
    ctx.fillText('Craft  [4] Meal  [5] Bandage    [E] Eat / Use', 24, VIEW.height - 70);
    ctx.font = '13px ' + FONT;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('Click: chop · mine · pick · swing    M: mute', 24, VIEW.height - 46);
    ctx.fillText('WASD / arrows: walk    P: pause', 24, VIEW.height - 26);
    // Build menu hint when a building is selected.
    if (p.buildSelected) {
      const def = BUILD[p.buildSelected];
      ctx.font = 'bold 16px ' + FONT;
      const label = `Placing ${def.name} — click the ground (Esc to cancel)`;
      const w = ctx.measureText(label).width + 28;
      panel((VIEW.width - w) / 2, VIEW.height - 122, w, 32);
      ctx.fillStyle = '#ffe9a8';
      ctx.textAlign = 'center';
      ctx.fillText(label, VIEW.width / 2, VIEW.height - 100);
      ctx.textAlign = 'left';
    }
    // Rain note.
    if (state.rain > 0.4) {
      ctx.font = 'bold 14px ' + FONT;
      ctx.fillStyle = '#bcd6e8';
      ctx.fillText('Rain — the fire burns a little lower', VIEW.width - 268, 104);
    }
    if (screen === SCREEN_PAUSED) {
      ctx.fillStyle = 'rgba(10,14,10,0.6)';
      ctx.fillRect(0, 0, VIEW.width, VIEW.height);
      ctx.font = 'bold 44px ' + FONT;
      ctx.fillStyle = PALETTE.text;
      ctx.textAlign = 'center';
      ctx.fillText('Paused', VIEW.width / 2, VIEW.height / 2 - 10);
      ctx.font = '18px ' + FONT;
      ctx.fillText('Press P or Space to keep playing', VIEW.width / 2, VIEW.height / 2 + 26);
      ctx.textAlign = 'left';
    }
  }

  function drawTitle(state, best) {
    ctx.fillStyle = '#0d1526';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    // A painted glade behind the title: reuse the world at dawn light.
    ctx.save();
    ctx.globalAlpha = 0.9;
    drawGround(state);
    for (const node of state.nodes) drawNode(state, node);
    ctx.restore();
    ctx.fillStyle = 'rgba(10,16,12,0.55)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    ctx.font = 'bold 72px ' + FONT;
    ctx.fillStyle = '#ffd23f';
    ctx.strokeStyle = 'rgba(0,0,0,0.6)';
    ctx.lineWidth = 6;
    ctx.strokeText('GLIMMERGROVE', VIEW.width / 2, 190);
    ctx.fillText('GLIMMERGROVE', VIEW.width / 2, 190);
    ctx.font = '26px ' + FONT;
    ctx.fillStyle = PALETTE.text;
    ctx.fillText('Survive the Wildwood — five days, five nights', VIEW.width / 2, 240);
    ctx.font = '18px ' + FONT;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('Gather wood, stone and food. Build a campfire before dark.', VIEW.width / 2, 280);
    ctx.fillText('When the gloom wolves come, stay in the firelight.', VIEW.width / 2, 308);
    ctx.font = 'bold 22px ' + FONT;
    ctx.fillStyle = '#ffe9a8';
    ctx.fillText('Press Space or click to wake up in the grove', VIEW.width / 2, 400);
    ctx.font = '16px ' + FONT;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('WASD / arrows to walk · Click to chop, mine and swing · 1–3 build · 4–5 craft · E eat', VIEW.width / 2, 450);
    if (best > 0) {
      ctx.fillStyle = PALETTE.text;
      ctx.fillText(`Best run: survived to day ${best}`, VIEW.width / 2, 490);
    }
    ctx.textAlign = 'left';
  }

  function drawEnd(state, best, won) {
    ctx.fillStyle = won ? 'rgba(20,40,22,0.82)' : 'rgba(30,10,10,0.82)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    ctx.font = 'bold 56px ' + FONT;
    ctx.fillStyle = won ? '#ffd23f' : '#ff8a7a';
    ctx.fillText(won ? 'You survived the Wildwood!' : 'The grove claims another…', VIEW.width / 2, 220);
    ctx.font = '22px ' + FONT;
    ctx.fillStyle = PALETTE.text;
    const s = state.stats;
    ctx.fillText(
      won
        ? `Five dawns seen. ${s.gathered} things gathered, ${s.built} built, ${s.wolvesFended} wolves fended.`
        : `You lasted until day ${state.day}. ${s.gathered} things gathered, ${s.built} built, ${s.wolvesFended} wolves fended.`,
      VIEW.width / 2,
      280,
    );
    ctx.fillText(`Best run: day ${Math.max(best, state.day)}`, VIEW.width / 2, 320);
    ctx.font = 'bold 20px ' + FONT;
    ctx.fillStyle = '#ffe9a8';
    ctx.fillText('Press Space or click to try again', VIEW.width / 2, 400);
    ctx.textAlign = 'left';
  }

  function draw(state, screen, best, mouse) {
    ctx.clearRect(0, 0, VIEW.width, VIEW.height);
    if (screen === SCREEN_TITLE) {
      drawTitle(state, best);
      return;
    }
    if (screen === SCREEN_OVER || screen === SCREEN_WIN) {
      draw(state, SCREEN_PLAY, best, mouse);
      drawEnd(state, best, screen === SCREEN_WIN);
      return;
    }
    ctx.save();
    const shake = state.effects.shake;
    if (shake > 0) ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
    drawGround(state);
    // Paint everything that stands in the world, nearest last.
    const drawables = [];
    for (const node of state.nodes) if (node.grown) drawables.push({ y: node.y, fn: () => drawNode(state, node) });
    for (const b of state.buildings) drawables.push({ y: b.y, fn: () => drawBuilding(state, b) });
    for (const w of state.wolves) drawables.push({ y: w.y, fn: () => drawWolf(state, w) });
    drawables.push({ y: state.player.y, fn: () => drawPlayer(state) });
    drawables.sort((a, b) => a.y - b.y);
    for (const d of drawables) d.fn();
    drawParticles(state);
    drawNight(state);
    drawRain(state);
    ctx.restore();
    if (screen === SCREEN_PLAY) drawBuildGhost(state, mouse);
    drawHUD(state, screen);
  }

  return { draw };
}
