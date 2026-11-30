// Emberfall: the survivor — movement, gathering, fighting, eating and building.
// The player owns health, hunger and an inventory of wood, stone, berries and meat;
// every action here is one verb the keyboard or the mouse can trigger.
import {
  ATTACK_ARC,
  ATTACK_COOLDOWN,
  ATTACK_RANGE,
  ATTACK_TIME,
  BERRY_FOOD,
  CAMPFIRE_HEAL,
  COOKED_FOOD,
  COOKED_HEAL,
  GATHER_COOLDOWN,
  GATHER_RANGE,
  MEAT_FOOD,
  MEAT_HARM,
  PLAYER_RADIUS,
  PLAYER_SPEED,
  RECIPE_CAMPFIRE,
  RECIPE_SHELTER,
  SHELTER_HEAL,
  SHELTER_HEAL_RADIUS,
  WORLD_PX_H,
  WORLD_PX_W,
} from './config.js';
import {
  KIND_BUSH,
  KIND_ROCK,
  KIND_TREE,
  addStructure,
  isWalkable,
  nearestCampfire,
  nearestGatherable,
  nearestShelter,
} from './world.js';

export function createPlayer(x, y) {
  return {
    x,
    y,
    facing: -Math.PI / 2, // up, toward the trees at spawn
    hp: 100,
    maxHp: 100,
    hunger: 100,
    maxHunger: 100,
    inv: { wood: 0, stone: 0, berry: 0, meat: 0, cooked: 0 },
    swing: 0, // seconds left of the axe swing animation
    swingCd: 0,
    gatherCd: 0,
    hurtFlash: 0,
    moving: false,
    stepPhase: 0,
  };
}

/** Move with a normalised (dx, dy) direction for dt seconds; water blocks the way. */
export function movePlayer(player, world, dx, dy, dt) {
  if (dx === 0 && dy === 0) {
    player.moving = false;
    return;
  }
  const len = Math.hypot(dx, dy);
  const nx = dx / len;
  const ny = dy / len;
  player.facing = Math.atan2(ny, nx);
  player.moving = true;
  player.stepPhase += dt * 9;
  const speed = PLAYER_SPEED * dt;
  const tryX = player.x + nx * speed;
  const tryY = player.y + ny * speed;
  if (isWalkable(world, tryX, player.y)) player.x = tryX;
  if (isWalkable(world, player.x, tryY)) player.y = tryY;
  player.x = Math.max(PLAYER_RADIUS, Math.min(WORLD_PX_W - PLAYER_RADIUS, player.x));
  player.y = Math.max(PLAYER_RADIUS, Math.min(WORLD_PX_H - PLAYER_RADIUS, player.y));
}

/**
 * Gather from the nearest tree, rock or berry bush in range.
 * Returns a short message for the toast log, or null when nothing is in reach.
 */
export function gatherAction(player, world) {
  if (player.gatherCd > 0) return null;
  const obj = nearestGatherable(world, player.x, player.y, GATHER_RANGE);
  if (!obj) return null;
  player.gatherCd = GATHER_COOLDOWN;
  player.facing = Math.atan2(obj.y - player.y, obj.x - player.x);
  if (obj.kind === KIND_BUSH) {
    const got = obj.berries;
    obj.berries = 0;
    player.inv.berry += got;
    return `Picked ${got} emberberries`;
  }
  obj.hp -= 1;
  if (obj.kind === KIND_TREE) {
    player.inv.wood += 1;
    if (obj.hp <= 0) {
      removeObject(world, obj);
      player.inv.wood += 2;
      return 'Felled a pine — +3 wood';
    }
    return 'Chopped wood +1';
  }
  // Rock.
  player.inv.stone += 1;
  if (obj.hp <= 0) {
    removeObject(world, obj);
    player.inv.stone += 2;
    return 'Broke a boulder — +3 stone';
  }
  return 'Mined stone +1';
}

function removeObject(world, obj) {
  const index = world.objects.indexOf(obj);
  if (index !== -1) world.objects.splice(index, 1);
}

/**
 * Swing the axe. Wolves inside the arc take 1 damage and are knocked back.
 * Returns the wolves hit, so the caller can count kills and play the sound.
 */
export function attackAction(player, wolves) {
  if (player.swingCd > 0) return [];
  player.swing = ATTACK_TIME;
  player.swingCd = ATTACK_COOLDOWN;
  const hit = [];
  for (const wolf of wolves) {
    const dx = wolf.x - player.x;
    const dy = wolf.y - player.y;
    const dist = Math.hypot(dx, dy);
    if (dist > ATTACK_RANGE) continue;
    let angle = Math.atan2(dy, dx) - player.facing;
    while (angle > Math.PI) angle -= Math.PI * 2;
    while (angle < -Math.PI) angle += Math.PI * 2;
    if (Math.abs(angle) > ATTACK_ARC) continue;
    wolf.hp -= 1;
    wolf.flash = 0.18;
    const push = 34;
    wolf.x += (dx / (dist || 1)) * push;
    wolf.y += (dy / (dist || 1)) * push;
    hit.push(wolf);
  }
  return hit;
}

/** Eat one berry: restores hunger. Returns a toast message or null. */
export function eatBerry(player) {
  if (player.inv.berry <= 0) return null;
  if (player.hunger >= player.maxHunger) return null;
  player.inv.berry -= 1;
  player.hunger = Math.min(player.maxHunger, player.hunger + BERRY_FOOD);
  return 'Ate an emberberry (+hunger)';
}

/** Eat raw meat: a little food, a little hurt — better cooked. */
export function eatMeat(player) {
  if (player.inv.meat <= 0) return null;
  player.inv.meat -= 1;
  player.hunger = Math.min(player.maxHunger, player.hunger + MEAT_FOOD);
  player.hp = Math.max(1, player.hp - MEAT_HARM);
  return 'Ate raw meat… it bites back';
}

/** Eat cooked meat: the best meal in the game. Returns a toast or null. */
export function eatCooked(player) {
  if (player.inv.cooked <= 0) return null;
  if (player.hunger >= player.maxHunger && player.hp >= player.maxHp) return null;
  player.inv.cooked -= 1;
  player.hunger = Math.min(player.maxHunger, player.hunger + COOKED_FOOD);
  player.hp = Math.min(player.maxHp, player.hp + COOKED_HEAL);
  return 'Ate roast haunch — warm and filling';
}

/**
 * Cook one raw meat at the nearest campfire. Returns a toast or null
 * (null when there is no meat, or no fire in reach).
 */
export function cookMeat(player, world) {
  if (player.inv.meat <= 0) return null;
  if (!nearestCampfire(world, player.x, player.y, 90)) return 'Need a campfire to cook';
  player.inv.meat -= 1;
  player.inv.cooked += 1;
  return 'Cooked a haunch over the fire';
}

/** Can the player afford this recipe with what they carry? */
export function canAfford(player, recipe) {
  return player.inv.wood >= recipe.wood && player.inv.stone >= recipe.stone;
}

/** Pay for a recipe out of the inventory. */
function payRecipe(player, recipe) {
  player.inv.wood -= recipe.wood;
  player.inv.stone -= recipe.stone;
}

/** Build a campfire just ahead of the player. Returns a toast or null. */
export function buildCampfire(player, world) {
  if (!canAfford(player, RECIPE_CAMPFIRE)) return 'Campfire needs 3 wood + 2 stone';
  payRecipe(player, RECIPE_CAMPFIRE);
  const x = player.x + Math.cos(player.facing) * 44;
  const y = player.y + Math.sin(player.facing) * 44;
  addStructure(world, 'campfire', x, y);
  return 'Built a campfire — wolves keep their distance';
}

/** Build a shelter just ahead of the player. Returns a toast or null. */
export function buildShelter(player, world) {
  if (!canAfford(player, RECIPE_SHELTER)) return 'Shelter needs 6 wood + 4 stone';
  payRecipe(player, RECIPE_SHELTER);
  const x = player.x + Math.cos(player.facing) * 52;
  const y = player.y + Math.sin(player.facing) * 52;
  addStructure(world, 'shelter', x, y);
  return 'Built a shelter — rest here to heal';
}

/** Passive healing: warmth from a fire, rest beside a shelter. */
export function passiveHeal(player, world, dt) {
  if (nearestShelter(world, player.x, player.y, SHELTER_HEAL_RADIUS)) {
    player.hp = Math.min(player.maxHp, player.hp + SHELTER_HEAL * dt);
  } else if (nearestCampfire(world, player.x, player.y, 110)) {
    player.hp = Math.min(player.maxHp, player.hp + CAMPFIRE_HEAL * dt);
  }
}

/** Tick down the player's short timers. */
export function tickPlayerTimers(player, dt) {
  player.swing = Math.max(0, player.swing - dt);
  player.swingCd = Math.max(0, player.swingCd - dt);
  player.gatherCd = Math.max(0, player.gatherCd - dt);
  player.hurtFlash = Math.max(0, player.hurtFlash - dt);
}
