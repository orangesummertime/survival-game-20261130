// Emberfall — Survive the Night: every tunable number in one place.
// The world is a tile grid; the camera shows a 1280x800 window of it.
export const TILE = 32;
export const WORLD_W = 48; // tiles
export const WORLD_H = 36; // tiles
export const WORLD_PX_W = WORLD_W * TILE;
export const WORLD_PX_H = WORLD_H * TILE;

export const VIEW_W = 1280;
export const VIEW_H = 800;

// One full day (dawn to dawn) in real seconds.
export const DAY_LENGTH_S = 120;
// Fractions of the day: night runs from NIGHT_START to NIGHT_END.
export const NIGHT_START = 0.58;
export const NIGHT_END = 0.97;
// Survive this many nights and dawn breaks on the win.
export const NIGHTS_TO_WIN = 3;

export const PLAYER_SPEED = 175; // px per second
export const PLAYER_RADIUS = 14;
export const GATHER_RANGE = 58;
export const ATTACK_RANGE = 78;
export const ATTACK_ARC = 1.9; // radians either side of facing
export const ATTACK_TIME = 0.28; // seconds a swing lasts
export const ATTACK_COOLDOWN = 0.38;
export const GATHER_COOLDOWN = 0.32;

export const WOLF_SPEED = 152;
export const WOLF_RADIUS = 15;
export const WOLF_HP = 3;
export const WOLF_BITE = 12;
export const WOLF_BITE_COOLDOWN = 1.0;
export const WOLF_SPAWN_COUNT = (day) => Math.min(2 + day, 6);
// Wolves will not step inside a campfire's warm ring.
export const CAMPFIRE_SAFE_RADIUS = 150;
export const CAMPFIRE_LIGHT_RADIUS = 210;
export const SHELTER_HEAL_RADIUS = 110;

export const HUNGER_DRAIN = 0.55; // per second
export const STARVE_DAMAGE = 3; // hp per second while hunger is 0
export const SHELTER_HEAL = 4; // hp per second resting by a shelter
export const CAMPFIRE_HEAL = 0.8; // hp per second warming by a fire

export const RECIPE_CAMPFIRE = { wood: 3, stone: 2 };
export const RECIPE_SHELTER = { wood: 6, stone: 4 };
export const BERRY_FOOD = 16;
export const MEAT_FOOD = 10;
export const MEAT_HARM = 5;
export const COOKED_FOOD = 45;
export const COOKED_HEAL = 10;

export const TREE_HP = 3;
export const ROCK_HP = 3;
export const BUSH_BERRIES = 3;

export const TILE_GRASS = 0;
export const TILE_GRASS_DARK = 1;
export const TILE_DIRT = 2;
export const TILE_WATER = 3;
export const TILE_FLOWER = 4;
