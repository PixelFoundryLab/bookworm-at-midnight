// The bookworm: a head and a tail of segments crawling the grid, one cell a
// move. It never dies on a bump: a blocked step is simply waited out, so the
// game stays about the words, not about the walls.
import { WORM_START } from './grid.js';

/** A fresh worm: three segments at the bottom of the grid, heading up. */
export function createWorm() {
  const segments = [];
  for (let i = 0; i < WORM_START.length; i += 1) {
    segments.push({ x: WORM_START.x, y: WORM_START.y + i });
  }
  return { segments, dir: { x: 0, y: -1 }, pending: null, grow: 0 };
}

/** The head cell. */
export function head(worm) {
  return worm.segments[0];
}

/** Whether the worm's body (head included) sits on a cell. */
export function occupies(worm, x, y) {
  return worm.segments.some((segment) => segment.x === x && segment.y === y);
}

/**
 * Queue a new direction: it takes effect at the next move. A bookworm can turn
 * straight back the way it came — doubling back is how it escapes a dead end —
 * so no direction is ever refused.
 */
export function steer(worm, dir) {
  if (dir.x === worm.dir.x && dir.y === worm.dir.y) return;
  worm.pending = dir;
}

/**
 * Move one cell in the pending direction (or the current one). Returns 'moved'
 * or 'blocked' (wall, ink blot or its own body in the way).
 */
export function advance(worm, blockedAt) {
  if (worm.pending) {
    worm.dir = worm.pending;
    worm.pending = null;
  }
  const next = { x: head(worm).x + worm.dir.x, y: head(worm).y + worm.dir.y };
  if (blockedAt(next.x, next.y)) return 'blocked';
  worm.segments.unshift(next);
  if (worm.grow > 0) worm.grow -= 1;
  else worm.segments.pop();
  return 'moved';
}

/** Grow by one segment at the next move. */
export function grow(worm) {
  worm.grow += 1;
}

/** Shrink back to a short worm after a bad bite. */
export function shrink(worm) {
  worm.segments.length = Math.min(worm.segments.length, WORM_START.length);
  worm.grow = 0;
}
