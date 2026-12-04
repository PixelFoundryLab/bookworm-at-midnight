// Drawing only: the game's state and the current screen in, pixels out. The
// 1280x720 playfield is scaled to fit the window and centred, the margin filled
// with the backdrop colour. All art is vector shapes drawn in code — books,
// candles, the worm, the tiles — never emoji, never an image file.
import { FIELD, FONT, GRID, PALETTE, UI_FONT } from './config.js';
import {
  SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_ROUNDCLEAR, SCREEN_TITLE, nextTile,
} from './game.js';
import { cellCentre } from './grid.js';
import { head } from './worm.js';

export { SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_ROUNDCLEAR, SCREEN_TITLE };

const SHELF_COLORS = [PALETTE.bookA, PALETTE.bookB, PALETTE.bookC, PALETTE.bookD, PALETTE.bookE];
const SLOT = 54;
const SLOT_GAP = 10;

function roundRect(context, x, y, width, height, radius) {
  context.beginPath();
  context.moveTo(x + radius, y);
  context.arcTo(x + width, y, x + width, y + height, radius);
  context.arcTo(x + width, y + height, x, y + height, radius);
  context.arcTo(x, y + height, x, y, radius);
  context.arcTo(x, y, x + width, y, radius);
  context.closePath();
}

function star(context, x, y, radius) {
  context.beginPath();
  for (let i = 0; i < 10; i += 1) {
    const angle = (Math.PI / 5) * i - Math.PI / 2;
    const r = i % 2 === 0 ? radius : radius * 0.45;
    const px = x + Math.cos(angle) * r;
    const py = y + Math.sin(angle) * r;
    if (i === 0) context.moveTo(px, py);
    else context.lineTo(px, py);
  }
  context.closePath();
}

function flame(context, x, y, size, lit) {
  context.beginPath();
  context.moveTo(x, y - size);
  context.bezierCurveTo(x + size * 0.7, y - size * 0.2, x + size * 0.45, y + size * 0.6, x, y + size * 0.6);
  context.bezierCurveTo(x - size * 0.45, y + size * 0.6, x - size * 0.7, y - size * 0.2, x, y - size);
  context.closePath();
  context.fillStyle = lit ? PALETTE.gold : '#4a4f5e';
  context.fill();
  if (lit) {
    context.beginPath();
    context.arc(x, y + size * 0.1, size * 0.28, 0, Math.PI * 2);
    context.fillStyle = '#fff3c4';
    context.fill();
  }
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  const fonts = new Map();
  function font(size, serif) {
    const key = `${size}${serif ? 's' : 'u'}`;
    if (!fonts.has(key)) fonts.set(key, `${size}px ${serif ? FONT : UI_FONT}`);
    return fonts.get(key);
  }

  function text(value, x, y, size, color, align, serif) {
    context.font = font(size, serif);
    context.fillStyle = color;
    context.textAlign = align ?? 'left';
    context.textBaseline = 'alphabetic';
    context.fillText(value, x, y);
  }

  function drawShelves() {
    for (const side of [0, 1]) {
      const x0 = side === 0 ? 14 : FIELD.width - 194;
      for (let shelf = 0; shelf < 3; shelf += 1) {
        const y = 200 + shelf * 158;
        context.fillStyle = PALETTE.shelf;
        context.fillRect(x0, y, 180, 118);
        context.fillStyle = PALETTE.shelfEdge;
        context.fillRect(x0, y + 112, 180, 8);
        let bx = x0 + 8;
        let book = shelf * 5 + side * 2;
        while (bx < x0 + 172) {
          const width = 16 + ((book * 7) % 14);
          const height = 78 + ((book * 13) % 26);
          context.fillStyle = SHELF_COLORS[book % SHELF_COLORS.length];
          context.fillRect(bx, y + 112 - height, width, height);
          context.fillStyle = 'rgba(242, 227, 192, 0.35)';
          context.fillRect(bx + 3, y + 112 - height + 10, width - 6, 3);
          bx += width + 3;
          book += 1;
        }
      }
      // A candle on the top shelf, flame flickering with the clock.
      const candleX = side === 0 ? x0 + 90 : x0 + 90;
      context.fillStyle = PALETTE.parchment;
      context.fillRect(candleX - 7, 168, 14, 26);
      flame(context, candleX, 160, 9, true);
    }
  }

  function drawTopBar(game, best) {
    text('BOOKWORM AT MIDNIGHT', 24, 46, 30, PALETTE.gold, 'left', true);
    text(`ROUND ${game.roundIndex + 1} / 6`, 470, 44, 22, PALETTE.text, 'left', false);
    text(`SCORE ${game.score}`, 700, 44, 24, PALETTE.text, 'left', false);
    text(`BEST ${best}`, 880, 44, 22, PALETTE.muted, 'left', false);
    for (let i = 0; i < 3; i += 1) {
      flame(context, 1040 + i * 34, 38, 11, i < game.flames);
    }
    text(game.combo > 1 ? `COMBO x${Math.min(game.combo, 5)}` : '', FIELD.width - 24, 44, 22, PALETTE.gold, 'right', false);
    // The timer: a thin bar under the top bar, gold turning red as it runs out.
    const fraction = Math.max(0, game.timeLeft / game.round.seconds);
    context.fillStyle = PALETTE.panel;
    context.fillRect(24, 62, FIELD.width - 48, 8);
    context.fillStyle = fraction > 0.3 ? PALETTE.gold : PALETTE.danger;
    context.fillRect(24, 62, (FIELD.width - 48) * fraction, 8);
    text(`${Math.ceil(game.timeLeft)}s left`, FIELD.width - 24, 102, 20, fraction > 0.3 ? PALETTE.text : PALETTE.danger, 'right', false);
  }

  function drawWordPanel(game) {
    const word = game.round.word;
    const total = word.length * SLOT + (word.length - 1) * SLOT_GAP;
    const x0 = (FIELD.width - total) / 2;
    text(`The librarian whispers: “${game.round.clue}”`, FIELD.width / 2, 116, 23, PALETTE.parchment, 'center', true);
    for (let i = 0; i < word.length; i += 1) {
      const x = x0 + i * (SLOT + SLOT_GAP);
      const y = 128;
      const filled = i < game.nextIndex;
      const current = i === game.nextIndex;
      const pulse = 0.5 + 0.5 * Math.sin(game.elapsed * 4);
      context.beginPath();
      roundRect(context, x, y, SLOT, SLOT, 8);
      if (filled) {
        context.fillStyle = PALETTE.gold;
        context.fill();
        text(word[i], x + SLOT / 2, y + 40, 36, '#3a2c10', 'center', true);
      } else if (current) {
        context.fillStyle = PALETTE.panel;
        context.fill();
        context.lineWidth = 3 + pulse * 2;
        context.strokeStyle = PALETTE.gold;
        context.stroke();
      } else {
        context.fillStyle = PALETTE.panel;
        context.fill();
        context.lineWidth = 1;
        context.strokeStyle = PALETTE.panelEdge;
        context.stroke();
      }
    }
  }

  function drawGrid(game) {
    const shakeX = game.shake > 0 ? Math.sin(game.elapsed * 47) * game.shake * 7 : 0;
    const shakeY = game.shake > 0 ? Math.cos(game.elapsed * 39) * game.shake * 7 : 0;
    context.save();
    context.translate(shakeX, shakeY);
    context.fillStyle = PALETTE.frame;
    roundRect(context, GRID.x - 10, GRID.y - 10, GRID.cols * GRID.cell + 20, GRID.rows * GRID.cell + 20, 12);
    context.fill();
    for (let y = 0; y < GRID.rows; y += 1) {
      for (let x = 0; x < GRID.cols; x += 1) {
        context.fillStyle = (x + y) % 2 === 0 ? PALETTE.cellA : PALETTE.cellB;
        context.fillRect(GRID.x + x * GRID.cell + 1, GRID.y + y * GRID.cell + 1, GRID.cell - 2, GRID.cell - 2);
      }
    }
    // The hint path, when bought: a dashed gold trail to the next letter.
    if (game.hintPath && game.hintPath.length > 0) {
      context.strokeStyle = PALETTE.gold;
      context.lineWidth = 3;
      context.setLineDash([10, 8]);
      context.beginPath();
      const start = cellCentre(game.worm.segments[0].x, game.worm.segments[0].y);
      context.moveTo(start.x, start.y);
      for (const step of game.hintPath) {
        const centre = cellCentre(step.x, step.y);
        context.lineTo(centre.x, centre.y);
      }
      context.stroke();
      context.setLineDash([]);
    }
    // Ink blots: dark blobs that block the way.
    for (const blot of game.blots) {
      const centre = cellCentre(blot.x, blot.y);
      context.fillStyle = PALETTE.blot;
      context.beginPath();
      context.arc(centre.x - 12, centre.y + 6, 20, 0, Math.PI * 2);
      context.arc(centre.x + 12, centre.y - 4, 22, 0, Math.PI * 2);
      context.arc(centre.x, centre.y + 2, 24, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = PALETTE.blotEdge;
      context.lineWidth = 2;
      context.beginPath();
      context.arc(centre.x, centre.y + 2, 24, 0, Math.PI * 2);
      context.stroke();
    }
    // Letter tiles.
    const wanted = nextTile(game);
    for (const tile of game.tiles) {
      if (tile.taken) continue;
      const centre = cellCentre(tile.x, tile.y);
      const isNext = wanted === tile;
      const size = 56;
      const pulse = 0.5 + 0.5 * Math.sin(game.elapsed * 4);
      context.save();
      if (isNext) {
        context.shadowColor = PALETTE.gold;
        context.shadowBlur = 14 + pulse * 12;
      }
      context.beginPath();
      roundRect(context, centre.x - size / 2, centre.y - size / 2, size, size, 9);
      context.fillStyle = isNext ? '#ffe9a8' : PALETTE.parchment;
      context.fill();
      context.restore();
      context.lineWidth = isNext ? 3 : 1.5;
      context.strokeStyle = isNext ? PALETTE.goldDeep : PALETTE.parchmentEdge;
      context.beginPath();
      roundRect(context, centre.x - size / 2, centre.y - size / 2, size, size, 9);
      context.stroke();
      text(tile.ch, centre.x, centre.y + 13, 34, '#2c2118', 'center', true);
      if (isNext) {
        text('EAT ME', centre.x, centre.y - size / 2 - 6, 11, PALETTE.gold, 'center', false);
      }
    }
    // The golden letter: a bonus worth chasing.
    if (game.golden) {
      const centre = cellCentre(game.golden.x, game.golden.y);
      const blink = game.golden.left < 3 ? (Math.sin(game.elapsed * 10) > 0 ? 1 : 0.35) : 1;
      context.save();
      context.globalAlpha = blink;
      context.shadowColor = PALETTE.gold;
      context.shadowBlur = 16;
      context.beginPath();
      roundRect(context, centre.x - 28, centre.y - 28, 56, 56, 9);
      context.fillStyle = PALETTE.gold;
      context.fill();
      context.restore();
      context.fillStyle = '#3a2c10';
      star(context, centre.x, centre.y - 2, 13);
      context.fill();
      text(game.golden.ch, centre.x, centre.y + 24, 22, '#3a2c10', 'center', true);
    }
    drawWorm(game);
    context.restore();
  }

  function drawWorm(game) {
    const segments = game.worm.segments;
    for (let i = segments.length - 1; i >= 1; i -= 1) {
      const centre = cellCentre(segments[i].x, segments[i].y);
      context.beginPath();
      context.arc(centre.x, centre.y, 24 - Math.min(i, 6), 0, Math.PI * 2);
      context.fillStyle = i % 2 === 0 ? PALETTE.worm : PALETTE.wormDark;
      context.fill();
      context.lineWidth = 2;
      context.strokeStyle = '#2c4a18';
      context.stroke();
    }
    const at = head(game.worm);
    const centre = cellCentre(at.x, at.y);
    const dir = game.worm.dir;
    context.beginPath();
    context.arc(centre.x, centre.y, 27, 0, Math.PI * 2);
    context.fillStyle = PALETTE.worm;
    context.fill();
    context.lineWidth = 2;
    context.strokeStyle = '#2c4a18';
    context.stroke();
    // Eyes look where the worm is going; a smile for a bookworm that loves words.
    const ex = dir.x * 8;
    const ey = dir.y * 8;
    for (const side of [-1, 1]) {
      const px = centre.x + ex + (dir.x === 0 ? side * 10 : 0);
      const py = centre.y + ey + (dir.y === 0 ? side * 10 : 0);
      context.beginPath();
      context.arc(px, py, 6, 0, Math.PI * 2);
      context.fillStyle = '#ffffff';
      context.fill();
      context.beginPath();
      context.arc(px + dir.x * 2.5, py + dir.y * 2.5, 3, 0, Math.PI * 2);
      context.fillStyle = '#1a1a1a';
      context.fill();
    }
    context.beginPath();
    context.arc(centre.x + dir.x * 6, centre.y + dir.y * 6 + 8, 8, 0.15 * Math.PI, 0.85 * Math.PI);
    context.strokeStyle = '#2c4a18';
    context.lineWidth = 2.5;
    context.stroke();
  }

  function drawBottomStrip(game) {
    if (game.notice) {
      text(game.notice.text, FIELD.width / 2, 676, 20, PALETTE.gold, 'center', false);
    }
    text('ARROWS / WASD — move the worm   ·   Eat the GLOWING letter next   ·   Wrong letters cost a flame   ·   H — hint (−10)', FIELD.width / 2, 704, 17, PALETTE.dim, 'center', false);
  }

  function panel(width, height) {
    const x = (FIELD.width - width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = 'rgba(12, 15, 26, 0.78)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    context.beginPath();
    roundRect(context, x, y, width, height, 16);
    context.fillStyle = PALETTE.panel;
    context.fill();
    context.lineWidth = 2;
    context.strokeStyle = PALETTE.panelEdge;
    context.stroke();
    return { x, y };
  }

  function drawTitle(game, best) {
    const { x, y } = panel(820, 500);
    text('BOOKWORM AT MIDNIGHT', FIELD.width / 2, y + 74, 46, PALETTE.gold, 'center', true);
    text('A word game in the old library', FIELD.width / 2, y + 112, 22, PALETTE.parchment, 'center', true);
    const lines = [
      'The librarian whispers a word. Your bookworm must eat its letters —',
      'IN ORDER — crawling the shelves to the glowing tile.',
      'Wrong letters cost a candle flame. Ink blots block the way.',
      'Golden letters are worth +50 and +5 seconds. Spell all six words',
      'before dawn, and the library is yours.',
    ];
    lines.forEach((line, i) => text(line, FIELD.width / 2, y + 168 + i * 30, 20, PALETTE.text, 'center', false));
    text('ARROWS / WASD or CLICK a next-door cell — steer the worm   ·   H — hint   ·   P — pause', FIELD.width / 2, y + 348, 18, PALETTE.muted, 'center', false);
    const blink = 0.6 + 0.4 * Math.sin(game.elapsed * 3);
    context.save();
    context.globalAlpha = blink;
    text('PRESS SPACE OR CLICK TO START', FIELD.width / 2, y + 402, 24, PALETTE.gold, 'center', false);
    context.restore();
    if (best > 0) text(`Best score ${best}`, FIELD.width / 2, y + 446, 20, PALETTE.muted, 'center', false);
  }

  function drawPaused() {
    const { y } = panel(460, 200);
    text('PAUSED', FIELD.width / 2, y + 88, 40, PALETTE.text, 'center', true);
    text('Press P or SPACE to keep reading', FIELD.width / 2, y + 138, 20, PALETTE.muted, 'center', false);
  }

  function drawRoundClear(game) {
    context.fillStyle = 'rgba(12, 15, 26, 0.45)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    const { x, y } = panel(620, 240);
    text(game.banner.title, FIELD.width / 2, y + 92, 44, PALETTE.gold, 'center', true);
    text(game.banner.sub, FIELD.width / 2, y + 140, 24, PALETTE.text, 'center', false);
    text(`Round ${game.roundIndex + 1} of 6 complete — score ${game.score}`, FIELD.width / 2, y + 184, 20, PALETTE.muted, 'center', false);
  }

  function drawOver(game, best) {
    const { x, y } = panel(760, 500);
    if (game.win) {
      const glow = 0.5 + 0.5 * Math.sin(game.elapsed * 2);
      context.save();
      context.globalAlpha = 0.25 + glow * 0.2;
      context.fillStyle = PALETTE.gold;
      context.fillRect(x, y, 760, 120);
      context.restore();
      text('DAWN BREAKS', FIELD.width / 2, y + 78, 46, PALETTE.gold, 'center', true);
      text('Every word is spelled. The library is yours.', FIELD.width / 2, y + 116, 22, PALETTE.parchment, 'center', true);
      for (let i = 0; i < 3; i += 1) {
        const sx = FIELD.width / 2 + (i - 1) * 70;
        context.save();
        if (i < game.stars) {
          context.shadowColor = PALETTE.gold;
          context.shadowBlur = 12;
        }
        star(context, sx, y + 172, 26);
        context.fillStyle = i < game.stars ? PALETTE.gold : '#3a4358';
        context.fill();
        context.restore();
      }
    } else {
      text('THE DARK WINS', FIELD.width / 2, y + 78, 46, PALETTE.danger, 'center', true);
      text('The candles went out before the last word.', FIELD.width / 2, y + 116, 22, PALETTE.parchment, 'center', true);
    }
    game.wordsDone.forEach((done, i) => {
      text(`${i + 1}. ${done.word}   +${done.bonus}`, FIELD.width / 2, y + 224 + i * 30, 21, PALETTE.text, 'center', false);
    });
    const wordsY = y + 224 + game.wordsDone.length * 30;
    text(`FINAL SCORE ${game.score}   ·   BEST ${best}   ·   BEST COMBO x${game.bestCombo}`, FIELD.width / 2, wordsY + 30, 22, PALETTE.text, 'center', false);
    const blink = 0.6 + 0.4 * Math.sin(game.elapsed * 3);
    context.save();
    context.globalAlpha = blink;
    text('PRESS SPACE OR CLICK TO PLAY AGAIN', FIELD.width / 2, wordsY + 68, 24, PALETTE.gold, 'center', false);
    context.restore();
  }

  function draw(game, screen, best) {
    resize();
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(-view.x / view.scale, -view.y / view.scale, FIELD.width + (2 * view.x) / view.scale, FIELD.height + (2 * view.y) / view.scale);
    drawShelves();
    drawTopBar(game, best);
    drawWordPanel(game);
    drawGrid(game);
    drawBottomStrip(game);
    if (screen === SCREEN_TITLE) drawTitle(game, best);
    else if (screen === SCREEN_PAUSED) drawPaused();
    else if (screen === SCREEN_ROUNDCLEAR) drawRoundClear(game);
    else if (screen === SCREEN_OVER) drawOver(game, best);
  }

  return { draw };
}
