// Emberfall: the tile world — generation, terrain queries and built structures.
// A world is a grid of grass/dirt/water tiles plus gatherable objects (trees, rocks,
// berry bushes) and the structures the player builds (campfires, shelters).
import {
  TILE,
  TILE_DIRT,
  TILE_FLOWER,
  TILE_GRASS,
  TILE_GRASS_DARK,
  TILE_WATER,
  WORLD_H,
  WORLD_W,
} from './config.js';
import { makeRng } from './random.js';

export const KIND_TREE = 'tree';
export const KIND_ROCK = 'rock';
export const KIND_BUSH = 'bush';

/** Build a fresh world from a seed. Objects never spawn inside the start clearing. */
export function createWorld(seed) {
  const rng = makeRng(seed);
  const tiles = new Uint8Array(WORLD_W * WORLD_H);
  for (let i = 0; i < tiles.length; i += 1) {
    const roll = rng.next();
    tiles[i] = roll < 0.62 ? TILE_GRASS : roll < 0.82 ? TILE_GRASS_DARK : roll < 0.88 ? TILE_FLOWER : TILE_DIRT;
  }
  // A small pond in the north-west, for looks and for a movement obstacle.
  carvePond(tiles, 9, 6, 5, 3, rng);
  carvePond(tiles, 38, 28, 4, 3, rng);
  // A dirt clearing around the spawn point so the start reads cleanly.
  const cx = Math.floor(WORLD_W / 2);
  const cy = Math.floor(WORLD_H / 2);
  for (let y = cy - 3; y <= cy + 3; y += 1) {
    for (let x = cx - 4; x <= cx + 4; x += 1) {
      tiles[y * WORLD_W + x] = TILE_DIRT;
    }
  }

  const objects = [];
  const farFromSpawn = (x, y) => Math.hypot(x - cx, y - cy) > 5;
  const scatter = (kind, count, hp) => {
    let placed = 0;
    let guard = 0;
    while (placed < count && guard < count * 40) {
      guard += 1;
      const x = rng.int(2, WORLD_W - 3);
      const y = rng.int(2, WORLD_H - 3);
      if (!farFromSpawn(x, y) && kind !== KIND_BUSH) continue;
      if (tiles[y * WORLD_W + x] === TILE_WATER) continue;
      if (objects.some((o) => o.tx === x && o.ty === y)) continue;
      objects.push({
        kind,
        tx: x,
        ty: y,
        x: (x + 0.5) * TILE + rng.range(-6, 6),
        y: (y + 0.5) * TILE + rng.range(-6, 6),
        hp,
        maxHp: hp,
        berries: kind === KIND_BUSH ? 3 : 0,
        sway: rng.range(0, Math.PI * 2),
      });
      placed += 1;
    }
  };
  scatter(KIND_TREE, 30, 3);
  scatter(KIND_ROCK, 16, 3);
  scatter(KIND_BUSH, 12, 1);

  return {
    seed,
    tiles,
    objects,
    structures: [],
    pondSparkle: rng.range(0, Math.PI * 2),
  };
}

/** Stamp an ellipse of water tiles onto the grid. */
function carvePond(tiles, cx, cy, rx, ry, rng) {
  for (let y = cy - ry; y <= cy + ry; y += 1) {
    for (let x = cx - rx; x <= cx + rx; x += 1) {
      const dx = (x - cx) / rx;
      const dy = (y - cy) / ry;
      if (dx * dx + dy * dy <= 1 && rng.chance(0.85)) tiles[y * WORLD_W + x] = TILE_WATER;
    }
  }
}

/** Tile type at tile coordinates; out of bounds reads as water (a wall). */
export function tileAt(world, tx, ty) {
  if (tx < 0 || ty < 0 || tx >= WORLD_W || ty >= WORLD_H) return TILE_WATER;
  return world.tiles[ty * WORLD_W + tx];
}

/** Tile type at pixel coordinates. */
export function tileAtPx(world, x, y) {
  return tileAt(world, Math.floor(x / TILE), Math.floor(y / TILE));
}

/** True when pixel (x, y) is walkable: inside the world and not water. */
export function isWalkable(world, x, y) {
  return tileAtPx(world, x, y) !== TILE_WATER;
}

/** The nearest gatherable object to (x, y) within range, or null. */
export function nearestGatherable(world, x, y, range) {
  let best = null;
  let bestD = range;
  for (const obj of world.objects) {
    if (obj.kind === KIND_BUSH && obj.berries === 0) continue;
    const d = Math.hypot(obj.x - x, obj.y - y);
    if (d < bestD) {
      bestD = d;
      best = obj;
    }
  }
  return best;
}

/** Add a built structure; returns it. */
export function addStructure(world, kind, x, y) {
  const structure = { kind, x, y, born: 0 };
  world.structures.push(structure);
  return structure;
}

/** The nearest campfire to (x, y) within range, or null. */
export function nearestCampfire(world, x, y, range) {
  let best = null;
  let bestD = range;
  for (const s of world.structures) {
    if (s.kind !== 'campfire') continue;
    const d = Math.hypot(s.x - x, s.y - y);
    if (d < bestD) {
      bestD = d;
      best = s;
    }
  }
  return best;
}

/** The nearest shelter to (x, y) within range, or null. */
export function nearestShelter(world, x, y, range) {
  let best = null;
  let bestD = range;
  for (const s of world.structures) {
    if (s.kind !== 'shelter') continue;
    const d = Math.hypot(s.x - x, s.y - y);
    if (d < bestD) {
      bestD = d;
      best = s;
    }
  }
  return best;
}

/** True when any campfire is within radius of (x, y). */
export function nearCampfire(world, x, y, radius) {
  return nearestCampfire(world, x, y, radius) !== null;
}

/** True when any shelter is within radius of (x, y). */
export function nearShelter(world, x, y, radius) {
  return nearestShelter(world, x, y, radius) !== null;
}

/** At dawn, berry bushes grow their berries back. */
export function regrowBushes(world) {
  for (const obj of world.objects) {
    if (obj.kind === KIND_BUSH) obj.berries = 3;
  }
}
