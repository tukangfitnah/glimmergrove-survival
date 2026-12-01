// Keyboard and mouse, read once a frame: movement keys, the mouse position
// in world coordinates, clicks, and one-shot action keys.
import { VIEW } from './config.js';

export const ACTION_EAT = 1;
export const ACTION_CRAFT_MEAL = 2;
export const ACTION_CRAFT_BANDAGE = 4;
export const ACTION_BUILD_CAMPFIRE = 8;
export const ACTION_BUILD_PALISADE = 16;
export const ACTION_BUILD_TORCH = 32;
export const ACTION_CANCEL_BUILD = 64;
export const ACTION_MUTE = 128;
export const ACTION_CONFIRM = 256;
export const ACTION_PAUSE = 512;

const KEY_ACTIONS = {
  KeyE: ACTION_EAT,
  Digit4: ACTION_CRAFT_MEAL,
  Digit5: ACTION_CRAFT_BANDAGE,
  Digit1: ACTION_BUILD_CAMPFIRE,
  Digit2: ACTION_BUILD_PALISADE,
  Digit3: ACTION_BUILD_TORCH,
  Escape: ACTION_CANCEL_BUILD,
  KeyM: ACTION_MUTE,
  Space: ACTION_CONFIRM,
  Enter: ACTION_CONFIRM,
  KeyP: ACTION_PAUSE,
};

export function createInput(canvas, camera) {
  const keys = new Set();
  let actions = 0;
  let mouseX = VIEW.width / 2;
  let mouseY = VIEW.height / 2;
  let mouseDown = false;
  let clicked = false;
  let clickWorld = null;

  function scale(e) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * VIEW.width,
      y: ((e.clientY - rect.top) / rect.height) * VIEW.height,
    };
  }

  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    keys.add(e.code);
    const action = KEY_ACTIONS[e.code];
    if (action) {
      actions |= action;
      e.preventDefault();
    }
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));
  window.addEventListener('blur', () => keys.clear());
  canvas.addEventListener('mousemove', (e) => {
    const p = scale(e);
    mouseX = p.x;
    mouseY = p.y;
  });
  canvas.addEventListener('mousedown', (e) => {
    const p = scale(e);
    mouseX = p.x;
    mouseY = p.y;
    mouseDown = true;
    clicked = true;
    clickWorld = { x: p.x + camera.x, y: p.y + camera.y };
  });
  window.addEventListener('mouseup', () => {
    mouseDown = false;
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  return {
    /** Normalised movement direction from WASD / arrows. */
    direction() {
      let x = 0;
      let y = 0;
      if (keys.has('KeyA') || keys.has('ArrowLeft')) x -= 1;
      if (keys.has('KeyD') || keys.has('ArrowRight')) x += 1;
      if (keys.has('KeyW') || keys.has('ArrowUp')) y -= 1;
      if (keys.has('KeyS') || keys.has('ArrowDown')) y += 1;
      if (x !== 0 && y !== 0) {
        x *= Math.SQRT1_2;
        y *= Math.SQRT1_2;
      }
      return { x, y };
    },
    mouse() {
      return { x: mouseX, y: mouseY, worldX: mouseX + camera.x, worldY: mouseY + camera.y };
    },
    get mouseDown() {
      return mouseDown;
    },
    /** One-shot actions pressed since the last read; reading clears them. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** A click since the last read, in world coordinates; reading clears it. */
    takeClick() {
      if (!clicked) return null;
      clicked = false;
      const c = clickWorld;
      clickWorld = null;
      return c;
    },
    /** Test hook: pretend a key is held. */
    __hold(code) {
      keys.add(code);
    },
    __release(code) {
      keys.delete(code);
    },
  };
}
