// The screenshot scenes behind ?shot=cover|word|blots|dawn. Each one plays the
// real rules forward from a fresh game for a fixed number of steps, steered by
// an autopilot that pathfinds to the glowing letter, so the frame is what a
// short game really looks like and the same seed always gives the same frame.
import { STEP } from './config.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_ROUNDCLEAR, startGame, step, wrongTiles } from './game.js';
import { findPath, inside } from './grid.js';
import { head } from './worm.js';
import { nextTile } from './game.js';
import { goldenCell } from './words.js';

const MAX_STEPS = 60 * 600;

/**
 * The autopilot's move for this step: the first step of the shortest safe path
 * to the glowing letter, steering around every other tile so it never bites a
 * wrong letter on the way; when no path exists, the safest step toward it.
 */
function autopilot(game) {
  const target = nextTile(game);
  if (!target) return null;
  const from = head(game.worm);
  const path = findPath(from, target, game.blots, wrongTiles(game, target));
  if (path.length > 0) {
    return { x: path[0].x - from.x, y: path[0].y - from.y };
  }
  return breakout(game, target);
}

/**
 * No clean path (the worm is pocketed by tiles): break out toward the target
 * through the nearest tile, even at a flame's cost — standing still while the
 * timer runs out is worse than one wrong bite.
 */
function breakout(game, target) {
  const from = head(game.worm);
  const options = [
    { x: 0, y: -1 },
    { x: 0, y: 1 },
    { x: -1, y: 0 },
    { x: 1, y: 0 },
  ]
    .map((dir) => ({ dir, x: from.x + dir.x, y: from.y + dir.y }))
    .filter((step) => inside(step.x, step.y))
    .filter((step) => !game.blots.some((blot) => blot.x === step.x && blot.y === step.y))
    .sort((a, b) => Math.abs(a.x - target.x) + Math.abs(a.y - target.y) - (Math.abs(b.x - target.x) + Math.abs(b.y - target.y)));
  return options.length > 0 ? options[0].dir : null;
}

/** Play forward until `done(game)` is true or the step cap is hit. */
function playUntil(game, done) {
  let steps = 0;
  while (!done(game) && steps < MAX_STEPS) {
    step(game, STEP, autopilot(game));
    steps += 1;
  }
  return steps;
}

/**
 * Set `game` to the named scene and return the screen to draw over it and the
 * best score to show. Scenes: cover (round 4, four letters eaten, a golden
 * letter on the board), word (a word just finished), blots (round 5, threading
 * the ink), dawn (all six words spelled, dawn breaks).
 */
export function stageShot(name, game) {
  startGame(game);
  if (name === 'cover') {
    // Play to round 4, then eat four of LANTERN's letters.
    playUntil(game, (state) => state.roundIndex === 3);
    playUntil(game, (state) => state.nextIndex >= 4);
    if (!game.golden) {
      const cell = goldenCell(game.random, game.blots, game.worm.segments, game.tiles);
      if (cell) game.golden = { ch: 'Z', x: cell.x, y: cell.y, left: 12 };
      game.goldTimer = 18;
    }
    return { screen: SCREEN_PLAY, best: 1240 };
  }
  if (name === 'word') {
    playUntil(game, (state) => state.roundIndex === 3);
    playUntil(game, (state) => state.screen === SCREEN_ROUNDCLEAR);
    return { screen: SCREEN_ROUNDCLEAR, best: 1240 };
  }
  if (name === 'blots') {
    playUntil(game, (state) => state.roundIndex === 4);
    playUntil(game, (state) => state.nextIndex >= 3);
    return { screen: SCREEN_PLAY, best: 1560 };
  }
  // dawn: play every round to the end.
  playUntil(game, (state) => state.screen === SCREEN_OVER);
  return { screen: SCREEN_OVER, best: game.score };
}
