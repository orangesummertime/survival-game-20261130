// Emberfall: the game itself — one state object, one update step.
// sim.js owns the day/night clock, hunger, the wolf spawn at nightfall and the
// win/lose rules, and calls into player.js and wolves.js for the verbs.
// It never touches the canvas or the DOM, so a headless test can drive it.
import {
  DAY_LENGTH_S,
  HUNGER_DRAIN,
  NIGHTS_TO_WIN,
  NIGHT_END,
  NIGHT_START,
  STARVE_DAMAGE,
  TILE,
  WOLF_SPAWN_COUNT,
  WORLD_H,
  WORLD_PX_H,
  WORLD_PX_W,
  WORLD_W,
} from './config.js';
import { createPlayer, movePlayer, passiveHeal, tickPlayerTimers } from './player.js';
import { collectDeadWolves, spawnWolves, updateWolves } from './wolves.js';
import { createWorld, regrowBushes } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';
export const SCREEN_WIN = 'win';

/** A fresh game: morning of day 1, the survivor in the middle of the clearing. */
export function createGame(seed = 1) {
  const world = createWorld(seed);
  const player = createPlayer((WORLD_W / 2) * TILE, (WORLD_H / 2) * TILE);
  return {
    seed,
    world,
    player,
    wolves: [],
    screen: SCREEN_TITLE,
    time: 0.06, // just after dawn
    day: 1,
    nightSpawned: false,
    toasts: [],
    toastTime: 0,
    craftOpen: false,
    frozen: false,
    overReason: '',
    winReason: '',
    stats: {
      gathered: 0,
      built: 0,
      wolvesSlain: 0,
      nightsSurvived: 0,
      cooked: 0,
      eaten: 0,
    },
    // Seconds of wall-clock play, for the end screens.
    playSeconds: 0,
    // Monotonic clock the renderer reads for flame flicker and water shimmer.
    animTime: 0,
  };
}

/** True while the sun is down. */
export function isNight(game) {
  return game.time >= NIGHT_START && game.time < NIGHT_END;
}

/** 0 in full daylight, 1 in the deep of night — drives the darkness overlay. */
export function darkness(game) {
  const t = game.time;
  if (t < 0.45) return 0;
  if (t < NIGHT_START) return (t - 0.45) / (NIGHT_START - 0.45) * 0.55;
  if (t < NIGHT_END) return 0.55 + ((t - NIGHT_START) / (NIGHT_END - NIGHT_START)) * 0.45;
  return Math.max(0, 1 - (t - NIGHT_END) / 0.03);
}

/** A short label for the time of day, shown on the HUD dial. */
export function timeLabel(game) {
  const t = game.time;
  if (t < 0.06) return 'Dawn';
  if (t < 0.45) return 'Day';
  if (t < NIGHT_START) return 'Dusk';
  if (t < NIGHT_END) return 'Night';
  return 'Dawn';
}

/** Push a toast line; the renderer shows the newest one for a few seconds. */
export function toast(game, text) {
  if (!text) return;
  game.toasts.push(text);
  if (game.toasts.length > 4) game.toasts.shift();
  game.toastTime = 3.2;
}

/** Move the clock forward; returns true when a new day dawns. */
function advanceTime(game, dt) {
  const before = game.time;
  game.time += dt / DAY_LENGTH_S;
  if (game.time >= 1) {
    game.time -= 1;
    game.day += 1;
    regrowBushes(game.world);
    return true;
  }
  return false;
}

/**
 * One simulation step (dt seconds) while the game is playing.
 * `input` is { dx, dy } movement plus edge-triggered verbs the caller already
 * applied (gather/attack/build run through their own functions in main.js).
 */
export function updateGame(game, input, dt) {
  if (game.screen !== SCREEN_PLAY || game.frozen) return;
  game.playSeconds += dt;
  game.animTime += dt;
  tickPlayerTimers(game.player, dt);

  const wasNight = isNight(game);
  const dawned = advanceTime(game, dt);
  if (dawned && game.day > NIGHTS_TO_WIN && game.day - 1 >= NIGHTS_TO_WIN) {
    // Dawn after the last night: the survivor made it.
    game.screen = SCREEN_WIN;
    game.winReason = `You survived ${NIGHTS_TO_WIN} nights in the Emberfall wilds.`;
    return;
  }
  if (!wasNight && isNight(game) && !game.nightSpawned) {
    // Nightfall: the pack comes out.
    game.nightSpawned = true;
    const pack = spawnWolves(game.world, game.player, WOLF_SPAWN_COUNT(game.day), game.seed + game.day * 7);
    game.wolves.push(...pack);
    toast(game, `Night ${game.day} falls — ${pack.length} wolves are hunting!`);
  }
  if (!isNight(game)) game.nightSpawned = false;

  movePlayer(game.player, game.world, input.dx, input.dy, dt);

  // Hunger drains; an empty belly eats health.
  const player = game.player;
  player.hunger = Math.max(0, player.hunger - HUNGER_DRAIN * dt);
  if (player.hunger <= 0) {
    player.hp -= STARVE_DAMAGE * dt;
  }
  passiveHeal(player, game.world, dt);

  const damage = updateWolves(game.wolves, game.world, player, dt);
  if (damage > 0) {
    player.hp -= damage;
    player.hurtFlash = 0.35;
    toast(game, `A wolf bit you! -${damage} health`);
  }
  const kills = collectDeadWolves(game.wolves, player);
  if (kills > 0) {
    game.stats.wolvesSlain += kills;
    toast(game, kills === 1 ? 'Wolf down! +1 raw meat' : `${kills} wolves down! +${kills} raw meat`);
  }

  if (game.toastTime > 0) game.toastTime -= dt;
  if (game.toasts.length > 0 && game.toastTime <= 0) game.toasts.shift();

  if (player.hp <= 0) {
    player.hp = 0;
    game.screen = SCREEN_OVER;
    game.overReason = player.hunger <= 0
      ? 'Starved in the wilds — hunger is as deadly as teeth.'
      : 'The wolves of Emberfall got you.';
  }
}

/** Start a fresh run from the title screen. */
export function startGame(game) {
  const fresh = createGame(game.seed);
  fresh.screen = SCREEN_PLAY;
  return fresh;
}

/** Camera top-left so the player stays centred, clamped to the world. */
export function cameraFor(game, viewW, viewH) {
  const p = game.player;
  const x = Math.max(0, Math.min(WORLD_PX_W - viewW, p.x - viewW / 2));
  const y = Math.max(0, Math.min(WORLD_PX_H - viewH, p.y - viewH / 2));
  return { x, y };
}
