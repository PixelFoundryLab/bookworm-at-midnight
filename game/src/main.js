// Boot and the one loop: input is read every frame, the game advances in fixed
// 1/60 s steps (several in a slow frame, none in a fast one), and the renderer
// paints what is there. The game moves between five screens: title, play,
// paused, round clear and game over.
//
// ?seed=N fixes the word scatter. ?shot=cover|word|blots|dawn (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import {
  EVENT_EAT, EVENT_GOLD, EVENT_OVER, EVENT_WIN, EVENT_WORD, EVENT_WRONG,
  SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_ROUNDCLEAR, SCREEN_TITLE,
  createGame, startGame, step, useHint,
} from './game.js';
import { createAudio } from './audio.js';
import { ACTION_CONFIRM, ACTION_HINT, ACTION_MUTE, ACTION_PAUSE, createInput } from './input.js';
import { createRenderer } from './render.js';
import { stageShot } from './shots.js';
import { head } from './worm.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const game = createGame(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function playEvents(events) {
  if (events & EVENT_EAT) audio.eat(game.combo);
  if (events & EVENT_WRONG) audio.wrong();
  if (events & EVENT_WORD) audio.word();
  if (events & EVENT_GOLD) audio.gold();
  if (events & EVENT_WIN) audio.win();
  if (events & EVENT_OVER) audio.lose();
}

function runShot(name) {
  const scene = stageShot(name, game);
  let painted = 0;
  function paint() {
    renderer.draw(game, scene.screen, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  // Steer by clicking the cell next to the worm's head.
  const input = createInput(canvas, (cellX, cellY) => {
    audio.unlock();
    const at = head(game.worm);
    const dx = cellX - at.x;
    const dy = cellY - at.y;
    if (Math.abs(dx) + Math.abs(dy) === 1) {
      game.moveAcc = 0;
      step(game, STEP, { x: dx, y: dy });
    }
  });

  // Screen readers (and anyone watching the page's text) hear the screen changes and each bite.
  function announce(message) {
    status.textContent = message;
  }

  function begin() {
    startGame(game);
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce(`Playing round 1. Spell ${game.round.word.length} letters: ${game.round.clue}`);
  }

  function endGame() {
    screen = SCREEN_OVER;
    if (game.score > best) {
      best = game.score;
      saveBest(best);
    }
    announce(game.win ? `Dawn breaks. Final score ${game.score}.` : `Game over. Score ${game.score}. Best ${best}.`);
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      audio.toggleMute();
      return;
    }
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) {
      audio.unlock();
      begin();
    } else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    } else if (actions & ACTION_HINT && screen === SCREEN_PLAY) {
      if (useHint(game)) announce('Hint: follow the gold trail.');
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_PLAY || screen === SCREEN_ROUNDCLEAR) {
      while (accumulator >= STEP && (screen === SCREEN_PLAY || screen === SCREEN_ROUNDCLEAR)) {
        const events = step(game, STEP, input.direction());
        playEvents(events);
        if (events & (EVENT_OVER | EVENT_WIN)) endGame();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(game, screen, best);
  }

  // Leaving the tab pauses a running game rather than letting the timer run unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Bookworm at Midnight. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
