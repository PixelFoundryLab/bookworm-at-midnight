// The grid: cell geometry, ink-blot placement and the pathfinder the hint and
// the screenshot autopilot share. Everything here is pure grid math, no drawing.
import { GRID } from './config.js';
import { randomInt, shuffle } from './random.js';

/** The cell at the top-left of the worm's starting run, and the run's length. */
export const WORM_START = { x: 6, y: 4, length: 3 };

const DIRS = [
  { x: 0, y: -1 },
  { x: 0, y: 1 },
  { x: -1, y: 0 },
  { x: 1, y: 0 },
];

export function inside(x, y) {
  return x >= 0 && x < GRID.cols && y >= 0 && y < GRID.rows;
}

export function cellKey(x, y) {
  return `${x},${y}`;
}

/** Pixel centre of a cell, in playfield coordinates. */
export function cellCentre(x, y) {
  return {
    x: GRID.x + x * GRID.cell + GRID.cell / 2,
    y: GRID.y + y * GRID.cell + GRID.cell / 2,
  };
}

/** All cells of the grid, as {x, y} pairs. */
export function allCells() {
  const cells = [];
  for (let y = 0; y < GRID.rows; y += 1) {
    for (let x = 0; x < GRID.cols; x += 1) cells.push({ x, y });
  }
  return cells;
}

/**
 * Place `count` ink blots on cells the worm never starts on and no letter will
 * sit on: never in the worm's starting column, never touching its head.
 */
export function placeBlots(random, count) {
  const spots = shuffle(
    random,
    allCells().filter((cell) => cell.x !== WORM_START.x && Math.abs(cell.y - WORM_START.y) > 1),
  );
  return spots.slice(0, count).map((cell) => ({ x: cell.x, y: cell.y }));
}

/**
 * The shortest path from `from` to `to`, as a list of steps, avoiding ink blots
 * (the worm's own body never blocks it, and it may double back, so the path
 * never needs to mind either). `avoid` is a set of extra cell keys to stay
 * off — the letter tiles that are not the target, so the worm never bites a
 * wrong letter on its way. Empty when no path exists.
 */
export function findPath(from, to, blots, avoid) {
  const blocked = new Set(blots.map((cell) => cellKey(cell.x, cell.y)));
  for (const key of avoid ?? []) blocked.add(key);
  const start = cellKey(from.x, from.y);
  const goal = cellKey(to.x, to.y);
  const cameFrom = new Map([[start, null]]);
  const queue = [from];
  while (queue.length > 0) {
    const current = queue.shift();
    if (cellKey(current.x, current.y) === goal) {
      const path = [];
      let step = current;
      while (step && cellKey(step.x, step.y) !== start) {
        path.unshift(step);
        step = cameFrom.get(cellKey(step.x, step.y));
      }
      return path;
    }
    for (const dir of DIRS) {
      const next = { x: current.x + dir.x, y: current.y + dir.y };
      const key = cellKey(next.x, next.y);
      if (!inside(next.x, next.y) || blocked.has(key) || cameFrom.has(key)) continue;
      cameFrom.set(key, current);
      queue.push(next);
    }
  }
  return [];
}

/** A free cell for a tile: no blot, no letter, no worm segment on it. */
export function freeCell(random, taken) {
  const open = allCells().filter((cell) => !taken.has(cellKey(cell.x, cell.y)));
  if (open.length === 0) return null;
  return open[randomInt(random, open.length)];
}

const REACH_DIRS = [
  { x: 0, y: -1 },
  { x: 0, y: 1 },
  { x: -1, y: 0 },
  { x: 1, y: 0 },
];

/**
 * Whether every target cell can still be reached from the worm's head through
 * free cells alone (no blot, no tile in the way; the worm's body never blocks,
 * so it is not counted). A target counts as reachable when the head stands on
 * it or beside a free cell next to it. The scatterer and the respawner use
 * this to never seal a word letter inside a pocket of decoys.
 */
export function allTargetsReachable(headCell, targets, blots, obstacleKeys) {
  const blocked = new Set(obstacleKeys);
  for (const blot of blots) blocked.add(cellKey(blot.x, blot.y));
  const region = new Set([cellKey(headCell.x, headCell.y)]);
  const queue = [headCell];
  while (queue.length > 0) {
    const current = queue.shift();
    for (const dir of REACH_DIRS) {
      const next = { x: current.x + dir.x, y: current.y + dir.y };
      const key = cellKey(next.x, next.y);
      if (!inside(next.x, next.y) || blocked.has(key) || region.has(key)) continue;
      region.add(key);
      queue.push(next);
    }
  }
  return targets.every((target) => {
    if (region.has(cellKey(target.x, target.y))) return true;
    return REACH_DIRS.some((dir) => region.has(cellKey(target.x + dir.x, target.y + dir.y)));
  });
}
