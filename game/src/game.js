// The game itself: rounds, the word being spelled, the combo, the flames, the
// timer, the golden letter and the hint. One fixed step at a time; it never
// touches the screen, so the screenshot scenes can drive it headlessly.
import {
  BANNER_SECONDS, FLAMES, GOLD_EVERY, GOLD_LASTS, GOLD_POINTS, GOLD_SECONDS,
  GRACE_SECONDS, HINT_COST, HINT_SECONDS, STEP, letterPoints, moveInterval,
  starsFor, wordBonus,
} from './config.js';
import { findPath, inside, placeBlots } from './grid.js';
import { advance, createWorm, grow, head, occupies, shrink, steer } from './worm.js';
import { goldenCell, goldenLetter, respawnTile, rounds, scatterTiles } from './words.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_ROUNDCLEAR = 'roundclear';
export const SCREEN_OVER = 'over';

export const EVENT_EAT = 1;
export const EVENT_WRONG = 2;
export const EVENT_WORD = 4;
export const EVENT_GOLD = 8;
export const EVENT_OVER = 16;
export const EVENT_WIN = 32;

/** A fresh game: round one staged behind the title screen, nothing scored yet. */
export function createGame(random) {
  const game = {
    random,
    screen: SCREEN_TITLE,
    roundIndex: 0,
    round: rounds()[0],
    tiles: [],
    blots: [],
    worm: createWorm(),
    nextIndex: 0,
    score: 0,
    combo: 0,
    bestCombo: 0,
    flames: FLAMES,
    timeLeft: rounds()[0].seconds,
    golden: null,
    goldTimer: GOLD_EVERY,
    hintPath: null,
    hintLeft: 0,
    shake: 0,
    notice: null,
    banner: null,
    bannerLeft: 0,
    wordsDone: [],
    win: false,
    stars: 0,
    moveAcc: 0,
    elapsed: 0,
  };
  stageRound(game, 0);
  return game;
}

/** Lay out a round: blots, scattered letters, a fresh worm, full flames. */
export function stageRound(game, index) {
  game.roundIndex = index;
  game.round = rounds()[index];
  game.worm = createWorm();
  game.blots = placeBlots(game.random, game.round.blots);
  game.tiles = scatterTiles(game.random, game.round, game.blots, game.worm);
  game.nextIndex = 0;
  game.flames = FLAMES;
  game.timeLeft = game.round.seconds;
  game.golden = null;
  game.goldTimer = GOLD_EVERY;
  game.hintPath = null;
  game.hintLeft = 0;
  game.moveAcc = 0;
  game.banner = null;
}

/** Start from the title screen: score back to zero, round one. */
export function startGame(game) {
  game.score = 0;
  game.combo = 0;
  game.bestCombo = 0;
  game.wordsDone = [];
  game.win = false;
  game.stars = 0;
  game.notice = null;
  stageRound(game, 0);
  game.screen = SCREEN_PLAY;
}

/** The tile the worm must eat next: the word's next letter, still on the board. */
export function nextTile(game) {
  const letter = game.round.word[game.nextIndex];
  return game.tiles.find((tile) => tile.word && !tile.taken && tile.ch === letter) ?? null;
}

/** A hint: the shortest safe path to the next letter, shown for a few seconds. */
export function useHint(game) {
  if (game.screen !== SCREEN_PLAY || game.score < HINT_COST || game.hintPath) return false;
  const target = nextTile(game);
  if (!target) return false;
  game.score -= HINT_COST;
  game.hintPath = findPath(head(game.worm), target, game.blots, wrongTiles(game, target));
  game.hintLeft = HINT_SECONDS;
  return true;
}

/** The cells of every letter tile except the one the worm must eat next. */
export function wrongTiles(game, target) {
  const avoid = new Set();
  for (const tile of game.tiles) {
    if (!tile.taken && tile !== target) avoid.add(`${tile.x},${tile.y}`);
  }
  return avoid;
}

function blockedAt(game, x, y) {
  // Only the shelf walls and the ink blots block the worm: its own body never
  // does, so the worm can never tie itself into a knot it cannot escape.
  if (!inside(x, y)) return true;
  return game.blots.some((blot) => blot.x === x && blot.y === y);
}

/** Whether the worm's head has any cell it can move into at all: inside, and no ink blot. */
function hasEscape(game) {
  const at = head(game.worm);
  return (
    !blockedAt(game, at.x, at.y - 1) ||
    !blockedAt(game, at.x, at.y + 1) ||
    !blockedAt(game, at.x - 1, at.y) ||
    !blockedAt(game, at.x + 1, at.y)
  );
}

/** The worm is boxed in by walls and blots: it wriggles free, at a flame's cost. */
function wriggleFree(game) {
  game.worm = createWorm();
  for (const tile of game.tiles) {
    if (!tile.taken && occupies(game.worm, tile.x, tile.y)) {
      respawnTile(game.random, tile, game.blots, game.worm, game.tiles);
    }
  }
  game.notice = { text: 'Boxed in! The worm wriggles free — a flame goes out.', left: 3 };
  return loseFlame(game);
}

function loseFlame(game) {
  game.flames -= 1;
  game.combo = 0;
  game.shake = 1;
  if (game.flames <= 0) {
    game.screen = SCREEN_OVER;
    game.win = false;
    return EVENT_OVER;
  }
  return 0;
}

function finishWord(game) {
  const bonus = wordBonus(game.round.word, game.timeLeft);
  game.score += bonus;
  game.wordsDone.push({ word: game.round.word, bonus });
  game.banner = { title: `${game.round.word} — LIT!`, sub: `Word bonus +${bonus}` };
  game.bannerLeft = BANNER_SECONDS;
  game.screen = SCREEN_ROUNDCLEAR;
  return EVENT_WORD;
}

function eatAt(game, x, y) {
  let events = 0;
  if (game.golden && game.golden.x === x && game.golden.y === y) {
    game.score += GOLD_POINTS;
    game.timeLeft += GOLD_SECONDS;
    game.golden = null;
    game.goldTimer = GOLD_EVERY;
    return EVENT_GOLD;
  }
  const tile = game.tiles.find((candidate) => !candidate.taken && candidate.x === x && candidate.y === y);
  if (!tile) return 0;
  // Ask which tile is wanted BEFORE marking this one taken: the wanted tile
  // is found among the tiles still on the board.
  const wanted = nextTile(game);
  tile.taken = true;
  if (wanted === tile) {
    game.combo += 1;
    game.bestCombo = Math.max(game.bestCombo, game.combo);
    game.score += letterPoints(game.combo);
    grow(game.worm);
    game.nextIndex += 1;
    events |= EVENT_EAT;
    if (game.nextIndex >= game.round.word.length) events |= finishWord(game);
  } else {
    shrink(game.worm);
    respawnTile(game.random, tile, game.blots, game.worm, game.tiles);
    events |= EVENT_WRONG | loseFlame(game);
  }
  return events;
}

/**
 * One fixed step. `dir` is the steering the player asked for this frame (or
 * null). Returns the events the step raised, for sound and announcements.
 */
export function step(game, dt, dir) {
  let events = 0;
  game.elapsed += dt;
  if (game.shake > 0) game.shake = Math.max(0, game.shake - dt * 2.5);
  if (game.notice) {
    game.notice.left -= dt;
    if (game.notice.left <= 0) game.notice = null;
  }
  if (game.screen === SCREEN_ROUNDCLEAR) {
    game.bannerLeft -= dt;
    if (game.bannerLeft <= 0) {
      if (game.roundIndex + 1 >= rounds().length) {
        game.win = true;
        game.stars = starsFor(game.score);
        game.screen = SCREEN_OVER;
        events |= EVENT_WIN;
      } else {
        stageRound(game, game.roundIndex + 1);
        game.screen = SCREEN_PLAY;
      }
    }
    return events;
  }
  if (game.screen !== SCREEN_PLAY) return events;

  game.timeLeft -= dt;
  if (game.timeLeft <= 0) {
    events |= loseFlame(game);
    if (game.screen === SCREEN_PLAY) {
      game.timeLeft = GRACE_SECONDS;
      game.notice = { text: 'Time! A flame goes out — 30 seconds of grace.', left: 3 };
    }
    if (game.screen !== SCREEN_PLAY) return events;
  }

  if (game.hintLeft > 0) {
    game.hintLeft -= dt;
    if (game.hintLeft <= 0) game.hintPath = null;
  }

  game.goldTimer -= dt;
  if (!game.golden && game.goldTimer <= 0) {
    const cell = goldenCell(game.random, game.blots, game.worm.segments, game.tiles);
    if (cell) game.golden = { ch: goldenLetter(game.random), x: cell.x, y: cell.y, left: GOLD_LASTS };
    game.goldTimer = GOLD_EVERY;
  }
  if (game.golden) {
    game.golden.left -= dt;
    if (game.golden.left <= 0) {
      game.golden = null;
      game.goldTimer = GOLD_EVERY;
    }
  }

  if (dir) steer(game.worm, dir);
  game.moveAcc += dt;
  const interval = moveInterval(game.roundIndex);
  while (game.moveAcc >= interval && game.screen === SCREEN_PLAY) {
    game.moveAcc -= interval;
    if (!hasEscape(game)) {
      events |= wriggleFree(game);
      if (game.screen !== SCREEN_PLAY) return events;
      continue;
    }
    if (advance(game.worm, (x, y) => blockedAt(game, x, y)) === 'moved') {
      const at = head(game.worm);
      events |= eatAt(game, at.x, at.y);
    }
  }
  return events;
}

/** Whether the worm is sitting on the golden letter's cell (for the renderer). */
export function wormOnGolden(game) {
  return game.golden && occupies(game.worm, game.golden.x, game.golden.y);
}
