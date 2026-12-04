// Every tuning number, colour and word in one place. The playfield is a fixed
// 1280x720 logical area; the renderer scales it to the window, so no rule below
// depends on the screen size.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second. */
export const STEP = 1 / 60;

/** The grid the bookworm crawls: 13 columns by 7 rows of 66 px cells. */
export const GRID = { cols: 13, rows: 7, cell: 66, x: 211, y: 186 };

/** Flames (lives) per round; a wrong letter or a run-out timer costs one. */
export const FLAMES = 3;

/** Seconds a round lasts before the timer costs a flame and resets to grace time. */
export const GRACE_SECONDS = 30;

/** How long the round-clear banner shows, in seconds. */
export const BANNER_SECONDS = 2.4;

/** Seconds a hint path stays visible. */
export const HINT_SECONDS = 2.5;

/** Points a hint costs. */
export const HINT_COST = 10;

/** A golden letter is worth this many points and adds this many seconds. */
export const GOLD_POINTS = 50;
export const GOLD_SECONDS = 5;

/** How often a golden letter appears, and how long it stays. */
export const GOLD_EVERY = 18;
export const GOLD_LASTS = 12;

/** The rounds: one whispered word each, longer and busier as dawn nears. */
export const ROUNDS = [
  { word: 'BOOK', clue: 'You open me to begin every story.', decoys: 6, blots: 0, seconds: 85 },
  { word: 'QUILL', clue: 'A feather that writes by candlelight.', decoys: 8, blots: 0, seconds: 80 },
  { word: 'CANDLE', clue: 'My flame keeps the dark away.', decoys: 10, blots: 2, seconds: 75 },
  { word: 'LANTERN', clue: 'I carry a light through the fog.', decoys: 12, blots: 3, seconds: 70 },
  { word: 'WHISPER', clue: 'The library’s quietest sound.', decoys: 13, blots: 4, seconds: 65 },
  { word: 'MIDNIGHT', clue: 'The hour the bookworm wakes.', decoys: 14, blots: 5, seconds: 60 },
];

/** Seconds between worm moves, by round: the worm hurries as dawn nears. */
export function moveInterval(roundIndex) {
  return Math.max(0.15, 0.23 - roundIndex * 0.012);
}

/** Points for eating the next letter: 10 times the combo (capped at x5). */
export function letterPoints(combo) {
  return 10 * Math.min(combo, 5);
}

/** Bonus for finishing a word: base + length + time left. */
export function wordBonus(word, secondsLeft) {
  return 50 + 20 * word.length + 2 * Math.floor(secondsLeft);
}

/** Stars at dawn: 3 for a rich haul, 2 for a steady one, 1 for getting there. */
export function starsFor(score) {
  if (score >= 2800) return 3;
  if (score >= 1800) return 2;
  return 1;
}

export const PALETTE = {
  backdrop: '#141824',
  night: '#1b2033',
  shelf: '#2c2118',
  shelfEdge: '#4a3524',
  bookA: '#8a4b3a',
  bookB: '#3f6b4f',
  bookC: '#4a5a8a',
  bookD: '#8a6d3b',
  bookE: '#6b3f5e',
  frame: '#3a2c1e',
  cellA: '#20263c',
  cellB: '#1c2133',
  parchment: '#f2e3c0',
  parchmentEdge: '#c9a86a',
  ink: '#eef1f5',
  muted: '#9aa3b8',
  gold: '#f2c94c',
  goldDeep: '#c9922e',
  worm: '#7ec850',
  wormDark: '#4e8f2e',
  blot: '#4b3a6e',
  blotEdge: '#6e56a0',
  danger: '#e5534b',
  panel: '#232a3d',
  panelEdge: '#3a4358',
  text: '#f2ead8',
  dim: '#8b93a3',
};

export const FONT = 'Georgia, "Times New Roman", serif';
export const UI_FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'bookworm-midnight.best';
