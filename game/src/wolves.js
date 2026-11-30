// Emberfall: the wolves — the night's threat. They spawn at the world's edge after
// dark, stalk the survivor, circle a campfire's warm ring instead of entering it,
// and bite when they get close. An axe swing sends them off with a yelp.
import {
  CAMPFIRE_SAFE_RADIUS,
  PLAYER_RADIUS,
  WOLF_BITE,
  WOLF_BITE_COOLDOWN,
  WOLF_HP,
  WOLF_RADIUS,
  WOLF_SPEED,
  WORLD_PX_H,
  WORLD_PX_W,
} from './config.js';
import { makeRng } from './random.js';
import { isWalkable, nearCampfire } from './world.js';

export function createWolf(x, y) {
  return {
    x,
    y,
    hp: WOLF_HP,
    maxHp: WOLF_HP,
    biteCd: 0,
    flash: 0,
    howl: 0,
    phase: Math.random() * Math.PI * 2,
    // A slow stalk that becomes a chase once the wolf is close.
    mode: 'stalk',
  };
}

/** Spawn `count` wolves at the world's edge, away from the player. */
export function spawnWolves(world, player, count, seed) {
  const rng = makeRng(`${seed}-wolves-${count}`);
  const pack = [];
  let guard = 0;
  while (pack.length < count && guard < 200) {
    guard += 1;
    const edge = rng.int(0, 3);
    let x;
    let y;
    if (edge === 0) { x = rng.range(40, WORLD_PX_W - 40); y = 40; }
    else if (edge === 1) { x = rng.range(40, WORLD_PX_W - 40); y = WORLD_PX_H - 40; }
    else if (edge === 2) { x = 40; y = rng.range(40, WORLD_PX_H - 40); }
    else { x = WORLD_PX_W - 40; y = rng.range(40, WORLD_PX_H - 40); }
    if (Math.hypot(x - player.x, y - player.y) < 320) continue;
    if (!isWalkable(world, x, y)) continue;
    pack.push(createWolf(x, y));
  }
  return pack;
}

/**
 * Step every wolf for dt seconds. Returns the total bite damage dealt this step
 * (the caller applies it to the player once, with the hurt flash and sound).
 */
export function updateWolves(wolves, world, player, dt) {
  let damage = 0;
  for (const wolf of wolves) {
    wolf.biteCd = Math.max(0, wolf.biteCd - dt);
    wolf.flash = Math.max(0, wolf.flash - dt);
    wolf.phase += dt * 6;
    const dx = player.x - wolf.x;
    const dy = player.y - wolf.y;
    const dist = Math.hypot(dx, dy) || 1;
    const inFireRing = nearCampfire(world, wolf.x, wolf.y, CAMPFIRE_SAFE_RADIUS);
    const playerInFireRing = nearCampfire(world, player.x, player.y, CAMPFIRE_SAFE_RADIUS);

    let speed = 0;
    let tx = 0;
    let ty = 0;
    if (inFireRing && !playerInFireRing) {
      // Circle the fire's edge, looking for a way in.
      wolf.mode = 'circle';
      const fire = nearestFire(world, wolf.x, wolf.y);
      const fx = wolf.x - fire.x;
      const fy = wolf.y - fire.y;
      const fd = Math.hypot(fx, fy) || 1;
      // Tangent drift plus a gentle push back out to the ring.
      tx = -fy / fd + (fx / fd) * 0.4;
      ty = fx / fd + (fy / fd) * 0.4;
      speed = WOLF_SPEED * 0.45;
    } else if (dist < 260) {
      wolf.mode = 'chase';
      tx = dx / dist;
      ty = dy / dist;
      speed = WOLF_SPEED;
    } else {
      wolf.mode = 'stalk';
      tx = dx / dist;
      ty = dy / dist;
      speed = WOLF_SPEED * 0.45;
    }
    const stepX = tx * speed * dt;
    const stepY = ty * speed * dt;
    if (isWalkable(world, wolf.x + stepX, wolf.y)) wolf.x += stepX;
    if (isWalkable(world, wolf.x, wolf.y + stepY)) wolf.y += stepY;
    wolf.x = Math.max(WOLF_RADIUS, Math.min(WORLD_PX_W - WOLF_RADIUS, wolf.x));
    wolf.y = Math.max(WOLF_RADIUS, Math.min(WORLD_PX_H - WOLF_RADIUS, wolf.y));

    // Bite when close enough, with a cooldown between bites.
    if (dist < PLAYER_RADIUS + WOLF_RADIUS + 8 && wolf.biteCd <= 0) {
      wolf.biteCd = WOLF_BITE_COOLDOWN;
      wolf.howl = 0.4;
      damage += WOLF_BITE;
      const push = 46;
      player.x += (dx / dist) * push * 0.2;
      player.y += (dy / dist) * push * 0.2;
    }
  }
  return damage;
}

/** The campfire nearest a point (wolves only ever circle a real fire). */
function nearestFire(world, x, y) {
  let best = world.structures.find((s) => s.kind === 'campfire');
  let bestD = Infinity;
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

/** Drop the dead wolves; each one leaves a haunch of meat behind. Returns kills. */
export function collectDeadWolves(wolves, player) {
  let kills = 0;
  for (let i = wolves.length - 1; i >= 0; i -= 1) {
    if (wolves[i].hp <= 0) {
      wolves.splice(i, 1);
      player.inv.meat += 1;
      kills += 1;
    }
  }
  return kills;
}
