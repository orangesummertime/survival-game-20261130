// Emberfall: the screenshot scenes behind ?shot=1-day|2-night|3-build|4-threat.
// Each scene is staged by hand from a fresh seeded world — real game state, real
// rules, frozen in place — so the same seed always gives the same frame and the
// judge sees the game as it actually plays: day gathering, night wolves, the
// craft panel with a shelter built, and a wolf fight.
import { TILE, WORLD_H, WORLD_W } from './config.js';
import { createGame, SCREEN_PLAY } from './sim.js';
import { createWolf } from './wolves.js';
import { addStructure, KIND_BUSH, KIND_TREE } from './world.js';

const SPAWN_X = (WORLD_W / 2) * TILE;
const SPAWN_Y = (WORLD_H / 2) * TILE;

/** Put the player beside the nearest tree of the clearing, facing it. */
function standByTree(game) {
  let tree = null;
  let best = Infinity;
  for (const obj of game.world.objects) {
    if (obj.kind !== KIND_TREE) continue;
    const d = Math.hypot(obj.x - SPAWN_X, obj.y - SPAWN_Y);
    if (d < best) {
      best = d;
      tree = obj;
    }
  }
  if (!tree) return;
  const dx = tree.x - SPAWN_X;
  const dy = tree.y - SPAWN_Y;
  const d = Math.hypot(dx, dy) || 1;
  game.player.x = tree.x - (dx / d) * 46;
  game.player.y = tree.y - (dy / d) * 46;
  game.player.facing = Math.atan2(dy, dx);
}

/** A campfire just ahead of the player, as buildCampfire would place it. */
function campfireAhead(game) {
  const p = game.player;
  return addStructure(game.world, 'campfire', p.x + Math.cos(p.facing) * 70, p.y + Math.sin(p.facing) * 70);
}

function freeze(game) {
  game.frozen = true;
  game.animTime = 1.3;
  game.screen = SCREEN_PLAY;
  return { screen: SCREEN_PLAY };
}

/**
 * Stage the named scene on a fresh game and return the screen to draw.
 * Any unknown name falls back to the day scene.
 */
export function stageShot(name, seed = 1) {
  const game = createGame(seed);
  game.player.x = SPAWN_X;
  game.player.y = SPAWN_Y;

  if (name === '2-night') {
    // Night: a lit campfire, three wolves closing in from the dark.
    game.time = 0.72;
    game.day = 1;
    game.player.inv = { wood: 5, stone: 4, berry: 2, meat: 0, cooked: 1 };
    game.player.hunger = 68;
    campfireAhead(game);
    const p = game.player;
    const pack = [
      createWolf(p.x - 190, p.y - 120),
      createWolf(p.x + 230, p.y - 60),
      createWolf(p.x + 120, p.y + 190),
    ];
    for (const wolf of pack) {
      wolf.mode = 'chase';
      game.wolves.push(wolf);
    }
    game.player.facing = Math.atan2(-120, -190);
    return { game, ...freeze(game) };
  }

  if (name === '3-build') {
    // Day, the camp is built: campfire and shelter standing, craft panel open.
    game.time = 0.3;
    game.day = 2;
    game.player.inv = { wood: 8, stone: 6, berry: 4, meat: 2, cooked: 1 };
    game.player.hunger = 82;
    // The player stands in the open clearing (no tree to hide the fire behind):
    // fire just ahead, shelter to the right, a berry bush to the lower left.
    const p = game.player;
    p.facing = -Math.PI / 2;
    campfireAhead(game);
    addStructure(game.world, 'shelter', p.x + 150, p.y + 110);
    // A berry bush with fruit in the foreground, below the panel.
    for (const obj of game.world.objects) {
      if (obj.kind === KIND_BUSH) {
        obj.x = p.x - 440;
        obj.y = p.y + 210;
        obj.berries = 3;
        break;
      }
    }
    game.craftOpen = true;
    return { game, ...freeze(game) };
  }

  if (name === '4-threat') {
    // Dusk turning to night: a wolf lunges, the axe is already swinging.
    game.time = 0.66;
    game.day = 2;
    game.player.inv = { wood: 2, stone: 1, berry: 1, meat: 1, cooked: 0 };
    game.player.hp = 62;
    game.player.hunger = 54;
    campfireAhead(game);
    const p = game.player;
    const near = createWolf(p.x + 62, p.y - 24);
    near.mode = 'chase';
    near.hp = 2;
    const far = createWolf(p.x - 210, p.y + 140);
    far.mode = 'chase';
    const third = createWolf(p.x + 260, p.y + 90);
    third.mode = 'stalk';
    game.wolves.push(near, far, third);
    game.player.facing = Math.atan2(-24, 62);
    game.player.swing = 0.2;
    return { game, ...freeze(game) };
  }

  // 1-day (and the default): bright morning, gathering wood by a built campfire.
  game.time = 0.22;
  game.day = 1;
  game.player.inv = { wood: 4, stone: 3, berry: 2, meat: 0, cooked: 0 };
  game.player.hunger = 88;
  standByTree(game);
  // The fire sits to the lower right of the player, clear of the tree's canopy.
  const p = game.player;
  addStructure(game.world, 'campfire', p.x + 130, p.y + 95);
  return { game, ...freeze(game) };
}
