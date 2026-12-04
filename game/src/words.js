// The words: the round's letters, scattered as tiles, and the golden bonus
// letter. A word's letters each sit on the grid exactly once; the decoys are
// letters the word never uses, so a tile is never ambiguous. Every tile is
// placed where it leaves every word letter reachable through free cells, so
// no letter is ever sealed inside a pocket of decoys.
import { ROUNDS } from './config.js';
import { allTargetsReachable, cellKey, freeCell } from './grid.js';
import { randomInt, shuffle } from './random.js';

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const PLACE_TRIES = 30;

/** The rounds, in order, as the librarian whispers them. */
export function rounds() {
  return ROUNDS;
}

/** The cells of every tile still on the board, as keys. */
function takenKeys(blots, worm, tiles) {
  const taken = new Set(blots.map((cell) => cellKey(cell.x, cell.y)));
  for (const segment of worm.segments) taken.add(cellKey(segment.x, segment.y));
  for (const tile of tiles) {
    if (!tile.taken) taken.add(cellKey(tile.x, tile.y));
  }
  return taken;
}

/** Whether every word letter still on the board stays reachable from the head. */
function keepsWordsReachable(blots, worm, tiles) {
  const targets = tiles.filter((tile) => tile.word && !tile.taken);
  if (targets.length === 0) return true;
  const obstacles = takenKeys(blots, worm, tiles);
  return allTargetsReachable(worm.segments[0], targets, blots, obstacles);
}

/** Put one tile on a free cell that keeps every word letter reachable. */
function placeTile(random, tile, blots, worm, tiles) {
  for (let attempt = 0; attempt < PLACE_TRIES; attempt += 1) {
    const cell = freeCell(random, takenKeys(blots, worm, tiles));
    if (!cell) return false;
    tile.x = cell.x;
    tile.y = cell.y;
    tile.taken = false;
    tiles.push(tile);
    if (keepsWordsReachable(blots, worm, tiles)) return true;
    tiles.pop();
  }
  return false;
}

/**
 * Scatter a round's word letters and its decoys over free cells. Returns the
 * tiles: each one a letter, a cell, and whether it is part of the word.
 */
export function scatterTiles(random, round, blots, worm) {
  const tiles = [];
  for (const letter of round.word) {
    const placed = placeTile(random, { ch: letter, x: -1, y: -1, word: true, taken: false }, blots, worm, tiles);
    if (!placed) {
      // A word letter must be on the board: any free cell as a last resort.
      const cell = freeCell(random, takenKeys(blots, worm, tiles));
      if (cell) tiles.push({ ch: letter, x: cell.x, y: cell.y, word: true, taken: false });
    }
  }
  const decoyLetters = shuffle(
    random,
    ALPHABET.split('').filter((letter) => !round.word.includes(letter)),
  );
  for (let i = 0; i < round.decoys; i += 1) {
    placeTile(random, { ch: decoyLetters[i % decoyLetters.length], x: -1, y: -1, word: false, taken: false }, blots, worm, tiles);
  }
  return tiles;
}

/**
 * A tile back on the board after a wrong bite: same letter, a fresh free cell
 * that keeps every word letter reachable; any free cell as a last resort.
 */
export function respawnTile(random, tile, blots, worm, tiles) {
  for (let attempt = 0; attempt < PLACE_TRIES; attempt += 1) {
    const cell = freeCell(random, takenKeys(blots, worm, tiles));
    if (!cell) return false;
    tile.x = cell.x;
    tile.y = cell.y;
    tile.taken = false;
    if (keepsWordsReachable(blots, worm, tiles)) return true;
  }
  const cell = freeCell(random, takenKeys(blots, worm, tiles));
  if (!cell) return false;
  tile.x = cell.x;
  tile.y = cell.y;
  tile.taken = false;
  return true;
}

/** Where a golden letter may land: any free cell. */
export function goldenCell(random, blots, wormCells, tiles) {
  const taken = new Set(blots.map((cell) => cellKey(cell.x, cell.y)));
  for (const cell of wormCells) taken.add(cellKey(cell.x, cell.y));
  for (const tile of tiles) {
    if (!tile.taken) taken.add(cellKey(tile.x, tile.y));
  }
  return freeCell(random, taken);
}

/** A spare letter for the golden tile, drawn from the whole alphabet. */
export function goldenLetter(random) {
  return ALPHABET[randomInt(random, ALPHABET.length)];
}
