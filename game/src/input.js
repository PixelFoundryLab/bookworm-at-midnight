// Keyboard and pointer input. Arrow keys and WASD steer the worm; one-shot
// presses (start, pause, hint, mute) are queued as bit flags and taken once by
// the loop, so a press between two frames is never lost or counted twice.
// Clicking a cell next to the worm's head steers it that way.
import { GRID } from './config.js';

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_HINT = 4;
export const ACTION_MUTE = 8;

const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const HINT = new Set(['KeyH']);
const MUTE = new Set(['KeyM']);

const DIRS = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

export function createInput(canvas, onSteerCell) {
  let held = null;
  let actions = 0;

  function steer(dir) {
    held = dir;
  }

  window.addEventListener('keydown', (event) => {
    if (UP.has(event.code)) steer(DIRS.up);
    else if (DOWN.has(event.code)) steer(DIRS.down);
    else if (LEFT.has(event.code)) steer(DIRS.left);
    else if (RIGHT.has(event.code)) steer(DIRS.right);
    else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (HINT.has(event.code)) {
      if (!event.repeat) actions |= ACTION_HINT;
    } else if (MUTE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_MUTE;
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (UP.has(event.code) && held === DIRS.up) held = null;
    else if (DOWN.has(event.code) && held === DIRS.down) held = null;
    else if (LEFT.has(event.code) && held === DIRS.left) held = null;
    else if (RIGHT.has(event.code) && held === DIRS.right) held = null;
  });
  window.addEventListener('blur', () => {
    held = null;
  });

  canvas.addEventListener('pointerdown', (event) => {
    const rect = canvas.getBoundingClientRect();
    const scale = Math.min(rect.width / 1280, rect.height / 720);
    const originX = (rect.width - 1280 * scale) / 2;
    const originY = (rect.height - 720 * scale) / 2;
    const px = (event.clientX - rect.left - originX) / scale;
    const py = (event.clientY - rect.top - originY) / scale;
    const cellX = Math.floor((px - GRID.x) / GRID.cell);
    const cellY = Math.floor((py - GRID.y) / GRID.cell);
    if (cellX >= 0 && cellX < GRID.cols && cellY >= 0 && cellY < GRID.rows) {
      onSteerCell(cellX, cellY);
    } else {
      actions |= ACTION_CONFIRM;
    }
  });

  return {
    /** The direction the player is holding, or null. */
    direction() {
      return held;
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
