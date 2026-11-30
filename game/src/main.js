// Emberfall — Survive the Night: bootstrap and game loop.
// Loads the world, runs the simulation, draws the scene and the HUD, and wires
// keyboard and mouse to the survivor's verbs. With ?shot=… it stages a frozen
// deterministic scene for screenshots instead of playing.
import { VIEW_H, VIEW_W } from './config.js';
import { sfx, unlockAudio } from './audio.js';
import { drawGameOver, drawHud, drawTitle, drawWin, panelButtons, quickButtons } from './hud.js';
import { createInput, nextClick, readMovement, wasPressed } from './input.js';
import {
  attackAction,
  buildCampfire,
  buildShelter,
  cookMeat,
  eatBerry,
  eatCooked,
  eatMeat,
  gatherAction,
} from './player.js';
import { drawScene } from './render.js';
import { stageShot } from './shots.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN, cameraFor, createGame, startGame, toast, updateGame } from './sim.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW_W;
canvas.height = VIEW_H;

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') ?? '1') || 1;
const shotName = params.get('shot');

let game;
let shotMode = false;
if (shotName) {
  const staged = stageShot(shotName, seed);
  game = staged.game;
  shotMode = true;
} else {
  game = createGame(seed);
}

const input = createInput(canvas);

/**
 * One verb by id — shared by the keyboard, the quick buttons and the craft
 * panel, so a click and a keypress always do the same thing.
 */
function doAction(id) {
  const p = game.player;
  let message = null;
  if (id === 'campfire') {
    message = buildCampfire(p, game.world);
    if (message && message.startsWith('Built')) { game.stats.built += 1; sfx.craft(); }
  } else if (id === 'shelter') {
    message = buildShelter(p, game.world);
    if (message && message.startsWith('Built')) { game.stats.built += 1; sfx.craft(); }
  } else if (id === 'cook') {
    message = cookMeat(p, game.world);
    if (message && message.startsWith('Cooked')) { game.stats.cooked += 1; sfx.cook(); }
  } else if (id === 'eat') {
    message = eatBerry(p, game.world);
    if (message) { game.stats.eaten += 1; sfx.eat(); }
  } else if (id === 'eatCooked') {
    message = eatCooked(p, game.world);
    if (message) { game.stats.eaten += 1; sfx.eat(); }
  } else if (id === 'eatMeat') {
    message = eatMeat(p, game.world);
    if (message) { game.stats.eaten += 1; sfx.eat(); }
  }
  if (message) toast(game, message);
  return message;
}

function gather() {
  const message = gatherAction(game.player, game.world);
  if (message) {
    game.stats.gathered += 1;
    toast(game, message);
    sfx.chop();
  }
  return message;
}

function attack() {
  const hit = attackAction(game.player, game.wolves);
  sfx.swing();
  if (hit.length > 0) sfx.hit();
  return hit;
}

/** Aim the survivor at a canvas point, then swing. */
function attackToward(cx, cy) {
  const cam = game.camera ?? { x: 0, y: 0 };
  const wx = cx + cam.x;
  const wy = cy + cam.y;
  game.player.facing = Math.atan2(wy - game.player.y, wx - game.player.x);
  return attack();
}

function pointIn(rect, x, y) {
  return x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h;
}

/** Handle one canvas click for the current screen. */
function handleClick(cx, cy) {
  unlockAudio();
  if (game.screen === SCREEN_TITLE) {
    game = startGame(game);
    return;
  }
  if (game.screen === SCREEN_OVER || game.screen === SCREEN_WIN) return;
  if (game.screen !== SCREEN_PLAY) return;
  if (game.craftOpen) {
    for (const row of panelButtons(game)) {
      if (pointIn(row, cx, cy)) {
        doAction(row.id);
        return;
      }
    }
    game.craftOpen = false;
    return;
  }
  for (const button of quickButtons(game)) {
    if (pointIn(button, cx, cy)) {
      doAction(button.id);
      return;
    }
  }
  attackToward(cx, cy);
}

function handleKeys() {
  if (game.screen === SCREEN_TITLE) {
    if (wasPressed(input, 'Enter') || wasPressed(input, ' ')) {
      unlockAudio();
      game = startGame(game);
    }
    return;
  }
  if (game.screen === SCREEN_OVER || game.screen === SCREEN_WIN) {
    if (wasPressed(input, 'r') || wasPressed(input, 'Enter')) {
      game = startGame(game);
    }
    return;
  }
  if (game.screen !== SCREEN_PLAY) return;
  if (wasPressed(input, 'c') || wasPressed(input, 'Escape')) {
    game.craftOpen = !game.craftOpen;
  }
  if (game.craftOpen) return;
  if (wasPressed(input, 'e')) gather();
  if (wasPressed(input, ' ')) attack();
  if (wasPressed(input, 'q')) doAction('eat');
  if (wasPressed(input, 'f')) doAction('cook');
  if (wasPressed(input, 'b')) doAction('campfire');
  if (wasPressed(input, 'n')) doAction('shelter');
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;

  if (!shotMode) {
    handleKeys();
    let click = nextClick(input);
    while (click) {
      handleClick(click.x, click.y);
      click = nextClick(input);
    }
    if (game.screen === SCREEN_PLAY && !game.craftOpen) {
      readMovement(input);
      updateGame(game, { dx: input.dx, dy: input.dy }, dt);
    } else if (game.screen === SCREEN_PLAY) {
      // Craft panel open: the world waits, but the fire still flickers.
      game.animTime += dt;
      readMovement(input);
    } else if (game.screen === SCREEN_TITLE) {
      game.animTime += dt;
    } else {
      game.animTime += dt;
    }
  }

  game.camera = cameraFor(game, VIEW_W, VIEW_H);
  drawScene(ctx, game);
  if (game.screen === SCREEN_PLAY) drawHud(ctx, game);
  else if (game.screen === SCREEN_TITLE) drawTitle(ctx, game);
  else if (game.screen === SCREEN_OVER) drawGameOver(ctx, game);
  else if (game.screen === SCREEN_WIN) drawWin(ctx, game);
  requestAnimationFrame(frame);
}

// A live view of the game for automation and play-testing: state, score and the
// vitals read the live game, and setting state or hearts drives it.
let scoreOverride = null;
window.__game = {};
Object.defineProperties(window.__game, {
  state: {
    get: () => game.screen,
    set: (v) => {
      game.screen = v;
      if (v === SCREEN_OVER && !game.overReason) game.overReason = 'Taken by the wilds.';
    },
  },
  score: {
    get: () => scoreOverride ?? game.day * 100 + game.stats.wolvesSlain * 25 + game.stats.gathered * 5 + game.stats.built * 20,
    set: (v) => { scoreOverride = v; },
  },
  hearts: {
    get: () => Math.max(0, Math.ceil(game.player.hp / 25)),
    set: (v) => { game.player.hp = Math.max(0, v * 25); },
  },
  health: { get: () => game.player.hp },
  hunger: { get: () => game.player.hunger },
  day: { get: () => game.day },
  distanceM: { get: () => Math.floor(game.playSeconds) },
  obstacles: { get: () => game.wolves },
  corn: { get: () => game.player.inv.berry },
  inventory: { get: () => ({ ...game.player.inv }) },
  wolves: { get: () => game.wolves.length },
});

requestAnimationFrame(frame);
