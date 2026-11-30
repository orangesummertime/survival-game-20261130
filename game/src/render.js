// Emberfall: the canvas renderer — the world, its creatures and the night.
// Everything is drawn with canvas paths, no image assets: trees, rocks, bushes,
// campfires and shelters are vector shapes, and night is a darkness layer with
// warm light punched out around the survivor and their fires.
import {
  CAMPFIRE_LIGHT_RADIUS,
  TILE,
  VIEW_H,
  VIEW_W,
  WORLD_H,
  WORLD_W,
} from './config.js';
import { darkness, isNight } from './sim.js';
import { KIND_BUSH, KIND_ROCK, KIND_TREE, nearestGatherable } from './world.js';

// A deterministic per-tile shade so the grass never looks flat.
function tileHash(tx, ty) {
  let h = (tx * 374761393 + ty * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

const TILE_COLORS = {
  0: '#69a24b', // grass
  1: '#5c8f41', // dark grass
  2: '#9c7f52', // dirt
  3: '#3d7ea6', // water
  4: '#69a24b', // flower meadow
};

let darkCanvas = null;

/** Draw the whole scene: tiles, objects, structures, wolves, player, night. */
export function drawScene(ctx, game) {
  const cam = currentCamera(game);
  ctx.clearRect(0, 0, VIEW_W, VIEW_H);
  drawTiles(ctx, game, cam);
  drawEntities(ctx, game, cam);
  drawGatherPrompt(ctx, game, cam);
  if (darkness(game) > 0.02) drawNight(ctx, game, cam);
  drawToasts(ctx, game);
}

function currentCamera(game) {
  // Stored by main.js each frame (cameraFor in sim.js); fall back to centred.
  return game.camera ?? { x: 0, y: 0 };
}

function drawTiles(ctx, game, cam) {
  const x0 = Math.max(0, Math.floor(cam.x / TILE));
  const y0 = Math.max(0, Math.floor(cam.y / TILE));
  const x1 = Math.min(WORLD_W - 1, Math.ceil((cam.x + VIEW_W) / TILE));
  const y1 = Math.min(WORLD_H - 1, Math.ceil((cam.y + VIEW_H) / TILE));
  for (let ty = y0; ty <= y1; ty += 1) {
    for (let tx = x0; tx <= x1; tx += 1) {
      const type = game.world.tiles[ty * WORLD_W + tx];
      const px = tx * TILE - cam.x;
      const py = ty * TILE - cam.y;
      const shade = tileHash(tx, ty);
      ctx.fillStyle = TILE_COLORS[type];
      ctx.fillRect(px, py, TILE, TILE);
      if (type === 3) {
        // Water shimmer.
        ctx.fillStyle = `rgba(255,255,255,${0.05 + 0.05 * Math.sin(game.animTime * 1.4 + tx * 0.8 + ty)})`;
        ctx.fillRect(px + 4 + shade * 10, py + 8 + shade * 6, 14, 3);
        ctx.fillRect(px + 10, py + 20, 10, 2);
      } else {
        // Grass blades / dirt speckles.
        ctx.fillStyle = type === 2 ? 'rgba(0,0,0,0.10)' : 'rgba(255,255,255,0.06)';
        ctx.fillRect(px + 4 + shade * 20, py + 6 + shade * 16, 3, 3);
        ctx.fillRect(px + 18 - shade * 8, py + 20 - shade * 6, 2, 2);
        if (type === 4) {
          ctx.fillStyle = '#e86a8a';
          ctx.beginPath();
          ctx.arc(px + 10 + shade * 12, py + 12 + shade * 8, 2.5, 0, Math.PI * 2);
          ctx.arc(px + 20 - shade * 6, py + 22, 2.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#f5d76e';
          ctx.beginPath();
          ctx.arc(px + 10 + shade * 12, py + 12 + shade * 8, 1.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }
}

function drawEntities(ctx, game, cam) {
  const items = [];
  for (const obj of game.world.objects) items.push({ y: obj.y, draw: () => drawObject(ctx, game, obj, cam) });
  for (const s of game.world.structures) items.push({ y: s.y, draw: () => drawStructure(ctx, game, s, cam) });
  for (const wolf of game.wolves) items.push({ y: wolf.y, draw: () => drawWolf(ctx, game, wolf, cam) });
  items.push({ y: game.player.y, draw: () => drawPlayer(ctx, game, cam) });
  items.sort((a, b) => a.y - b.y);
  for (const item of items) item.draw();
}

function drawObject(ctx, game, obj, cam) {
  const x = obj.x - cam.x;
  const y = obj.y - cam.y;
  const sway = Math.sin(game.animTime * 1.1 + obj.sway) * 2;
  if (obj.kind === KIND_TREE) {
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.beginPath();
    ctx.ellipse(x, y + 12, 16, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#6b4a2b';
    ctx.fillRect(x - 4, y - 2, 8, 16);
    ctx.fillStyle = '#2f7a33';
    ctx.beginPath();
    ctx.arc(x + sway, y - 14, 17, 0, Math.PI * 2);
    ctx.arc(x - 11 + sway, y - 4, 12, 0, Math.PI * 2);
    ctx.arc(x + 11 + sway, y - 4, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#3f9a44';
    ctx.beginPath();
    ctx.arc(x - 4 + sway, y - 18, 10, 0, Math.PI * 2);
    ctx.fill();
    // Chop marks while the tree is being worked.
    if (obj.hp < obj.maxHp) {
      ctx.fillStyle = '#d8c49a';
      ctx.fillRect(x - 5, y + 2, 10, 3);
    }
  } else if (obj.kind === KIND_ROCK) {
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.beginPath();
    ctx.ellipse(x, y + 10, 15, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#8d8d94';
    ctx.beginPath();
    ctx.moveTo(x - 15, y + 8);
    ctx.lineTo(x - 9, y - 10);
    ctx.lineTo(x + 6, y - 13);
    ctx.lineTo(x + 15, y + 2);
    ctx.lineTo(x + 10, y + 10);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#b5b5bc';
    ctx.beginPath();
    ctx.moveTo(x - 9, y - 10);
    ctx.lineTo(x + 6, y - 13);
    ctx.lineTo(x + 2, y - 2);
    ctx.lineTo(x - 6, y - 2);
    ctx.closePath();
    ctx.fill();
  } else if (obj.kind === KIND_BUSH) {
    ctx.fillStyle = 'rgba(0,0,0,0.15)';
    ctx.beginPath();
    ctx.ellipse(x, y + 8, 14, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2e6b2f';
    ctx.beginPath();
    ctx.arc(x - 8, y, 9, 0, Math.PI * 2);
    ctx.arc(x + 8, y, 9, 0, Math.PI * 2);
    ctx.arc(x, y - 7, 10, 0, Math.PI * 2);
    ctx.fill();
    if (obj.berries > 0) {
      ctx.fillStyle = '#e23b3b';
      ctx.beginPath();
      ctx.arc(x - 7, y - 4, 3, 0, Math.PI * 2);
      ctx.arc(x + 6, y - 6, 3, 0, Math.PI * 2);
      ctx.arc(x + 1, y + 3, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ff8a8a';
      ctx.beginPath();
      ctx.arc(x - 8, y - 5, 1.2, 0, Math.PI * 2);
      ctx.arc(x + 5, y - 7, 1.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawStructure(ctx, game, s, cam) {
  const x = s.x - cam.x;
  const y = s.y - cam.y;
  if (s.kind === 'campfire') {
    ctx.fillStyle = 'rgba(0,0,0,0.2)';
    ctx.beginPath();
    ctx.ellipse(x, y + 10, 22, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    // Stone ring.
    ctx.fillStyle = '#8d8d94';
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(x + Math.cos(a) * 17, y + 4 + Math.sin(a) * 6, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
    // Crossed logs.
    ctx.strokeStyle = '#6b4a2b';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(x - 10, y + 2);
    ctx.lineTo(x + 10, y + 8);
    ctx.moveTo(x + 10, y + 2);
    ctx.lineTo(x - 10, y + 8);
    ctx.stroke();
    // Flame, flickering with the animation clock.
    const flick = 1 + 0.18 * Math.sin(game.animTime * 9 + s.x) + 0.08 * Math.sin(game.animTime * 15);
    flame(ctx, x, y - 2, 13 * flick, '#ff7b1c');
    flame(ctx, x, y + 1, 8 * flick, '#ffc93c');
    flame(ctx, x, y + 3, 4.5 * flick, '#fff3b0');
  } else if (s.kind === 'shelter') {
    ctx.fillStyle = 'rgba(0,0,0,0.2)';
    ctx.beginPath();
    ctx.ellipse(x, y + 12, 34, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    // A-frame tent.
    ctx.fillStyle = '#a8763e';
    ctx.beginPath();
    ctx.moveTo(x - 34, y + 12);
    ctx.lineTo(x, y - 30);
    ctx.lineTo(x + 34, y + 12);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#8a5f30';
    ctx.beginPath();
    ctx.moveTo(x, y - 30);
    ctx.lineTo(x + 34, y + 12);
    ctx.lineTo(x + 12, y + 12);
    ctx.closePath();
    ctx.fill();
    // Dark doorway.
    ctx.fillStyle = '#2c1d10';
    ctx.beginPath();
    ctx.moveTo(x - 10, y + 12);
    ctx.lineTo(x, y - 10);
    ctx.lineTo(x + 10, y + 12);
    ctx.closePath();
    ctx.fill();
    // Little ember banner on the peak.
    ctx.fillStyle = '#e23b3b';
    ctx.fillRect(x - 1, y - 40, 2, 10);
    ctx.beginPath();
    ctx.moveTo(x + 1, y - 40);
    ctx.lineTo(x + 12, y - 37);
    ctx.lineTo(x + 1, y - 34);
    ctx.closePath();
    ctx.fill();
  }
}

/** A teardrop flame centred at (x, y), pointing up. */
function flame(ctx, x, y, r, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x, y - r);
  ctx.quadraticCurveTo(x + r * 0.9, y - r * 0.1, x + r * 0.55, y + r * 0.5);
  ctx.quadraticCurveTo(x, y + r * 0.85, x - r * 0.55, y + r * 0.5);
  ctx.quadraticCurveTo(x - r * 0.9, y - r * 0.1, x, y - r);
  ctx.fill();
}

function drawPlayer(ctx, game, cam) {
  const p = game.player;
  const x = p.x - cam.x;
  const y = p.y - cam.y;
  const bob = p.moving ? Math.sin(p.stepPhase) * 2 : 0;
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(x, y + 14, 14, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  const by = y + bob;
  // Cloak.
  ctx.fillStyle = p.hurtFlash > 0 ? '#d95f4b' : '#2e7d6b';
  ctx.beginPath();
  ctx.moveTo(x - 12, by + 14);
  ctx.quadraticCurveTo(x - 14, by - 4, x, by - 8);
  ctx.quadraticCurveTo(x + 14, by - 4, x + 12, by + 14);
  ctx.closePath();
  ctx.fill();
  // Hood and face.
  ctx.fillStyle = '#245f53';
  ctx.beginPath();
  ctx.arc(x, by - 12, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f0c8a0';
  ctx.beginPath();
  ctx.arc(x + Math.cos(p.facing) * 3, by - 11, 6.5, 0, Math.PI * 2);
  ctx.fill();
  // Eyes look where the survivor faces.
  ctx.fillStyle = '#222';
  ctx.beginPath();
  ctx.arc(x + Math.cos(p.facing) * 4 - 2, by - 12, 1.3, 0, Math.PI * 2);
  ctx.arc(x + Math.cos(p.facing) * 4 + 2.5, by - 12, 1.3, 0, Math.PI * 2);
  ctx.fill();
  // Axe: held at the side, or sweeping through the swing arc.
  const swingT = p.swing > 0 ? 1 - p.swing / 0.28 : 0;
  const axeAngle = p.swing > 0
    ? p.facing - 1.2 + swingT * 2.4
    : p.facing + 0.9;
  const hx = x + Math.cos(axeAngle) * 16;
  const hy = by + Math.sin(axeAngle) * 16;
  ctx.strokeStyle = '#7a5230';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x + Math.cos(p.facing) * 6, by + 2);
  ctx.lineTo(hx, hy);
  ctx.stroke();
  ctx.fillStyle = '#c9ccd4';
  ctx.beginPath();
  ctx.arc(hx, hy, 5, 0, Math.PI * 2);
  ctx.fill();
  // Swing arc flash.
  if (p.swing > 0) {
    ctx.strokeStyle = `rgba(255,240,180,${0.7 * (p.swing / 0.28)})`;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(x, by, 44, p.facing - 1.1, p.facing + 1.1);
    ctx.stroke();
  }
}

function drawWolf(ctx, game, wolf, cam) {
  const x = wolf.x - cam.x;
  const y = wolf.y - cam.y;
  const bob = Math.sin(wolf.phase) * 1.5;
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(x, y + 10, 16, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  const dir = Math.atan2(game.player.y - wolf.y, game.player.x - wolf.x);
  const fx = Math.cos(dir);
  // Body and tail.
  ctx.fillStyle = wolf.flash > 0 ? '#e8e8e8' : '#6b6f78';
  ctx.beginPath();
  ctx.ellipse(x, y + bob, 18, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(x - fx * 16, y - 2 + bob);
  ctx.quadraticCurveTo(x - fx * 28, y - 8 + bob, x - fx * 26, y + 2 + bob);
  ctx.closePath();
  ctx.fill();
  // Head, ears, snout.
  const hx = x + fx * 16;
  const hy = y - 4 + bob;
  ctx.beginPath();
  ctx.arc(hx, hy, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(hx - 5, hy - 7);
  ctx.lineTo(hx - 8, hy - 14);
  ctx.lineTo(hx - 1, hy - 9);
  ctx.moveTo(hx + 5, hy - 7);
  ctx.lineTo(hx + 8, hy - 14);
  ctx.lineTo(hx + 1, hy - 9);
  ctx.fill();
  ctx.fillStyle = '#565a63';
  ctx.beginPath();
  ctx.ellipse(hx + fx * 8, hy + 3, 5, 3.5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Eyes glow at night.
  ctx.fillStyle = isNight(game) ? '#ff5a3c' : '#ffd23c';
  ctx.beginPath();
  ctx.arc(hx + fx * 3 - 2, hy - 2, 1.8, 0, Math.PI * 2);
  ctx.arc(hx + fx * 3 + 3, hy - 2, 1.8, 0, Math.PI * 2);
  ctx.fill();
  // Health pips while hurt.
  if (wolf.hp < wolf.maxHp) {
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(x - 14, y - 26, 28, 5);
    ctx.fillStyle = '#e23b3b';
    ctx.fillRect(x - 13, y - 25, 26 * (wolf.hp / wolf.maxHp), 3);
  }
}

/** A floating "E — Chop / Mine / Pick" hint over the nearest gatherable. */
function drawGatherPrompt(ctx, game, cam) {
  if (game.screen !== 'play') return;
  const obj = nearestGatherable(game.world, game.player.x, game.player.y, 58);
  if (!obj) return;
  const label = obj.kind === KIND_TREE ? 'E — Chop wood'
    : obj.kind === KIND_ROCK ? 'E — Mine stone' : 'E — Pick berries';
  const x = obj.x - cam.x;
  const y = obj.y - cam.y - 34;
  ctx.font = 'bold 15px system-ui, sans-serif';
  const w = ctx.measureText(label).width + 16;
  ctx.fillStyle = 'rgba(10,14,10,0.75)';
  roundRect(ctx, x - w / 2, y - 12, w, 22, 6);
  ctx.fill();
  ctx.fillStyle = '#ffe9a8';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x, y - 1);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
}

function drawNight(ctx, game, cam) {
  if (!darkCanvas) darkCanvas = document.createElement('canvas');
  darkCanvas.width = VIEW_W;
  darkCanvas.height = VIEW_H;
  const dctx = darkCanvas.getContext('2d');
  const dark = darkness(game);
  dctx.clearRect(0, 0, VIEW_W, VIEW_H);
  dctx.fillStyle = `rgba(6,10,34,${0.78 * dark})`;
  dctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // Punch warm light out of the darkness.
  dctx.globalCompositeOperation = 'destination-out';
  const punch = (wx, wy, radius, strength) => {
    const x = wx - cam.x;
    const y = wy - cam.y;
    const g = dctx.createRadialGradient(x, y, 0, x, y, radius);
    g.addColorStop(0, `rgba(0,0,0,${strength})`);
    g.addColorStop(0.7, `rgba(0,0,0,${strength * 0.55})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    dctx.fillStyle = g;
    dctx.beginPath();
    dctx.arc(x, y, radius, 0, Math.PI * 2);
    dctx.fill();
  };
  const flick = 1 + 0.06 * Math.sin(game.animTime * 7);
  punch(game.player.x, game.player.y, 150 * flick, 0.95);
  for (const s of game.world.structures) {
    if (s.kind === 'campfire') punch(s.x, s.y, CAMPFIRE_LIGHT_RADIUS * flick, 1);
    if (s.kind === 'shelter') punch(s.x, s.y, 90, 0.6);
  }
  dctx.globalCompositeOperation = 'source-over';
  ctx.drawImage(darkCanvas, 0, 0);
  // Stars, faint through the dark.
  if (dark > 0.4) {
    ctx.fillStyle = `rgba(255,255,255,${0.5 * dark})`;
    for (let i = 0; i < 70; i += 1) {
      const sx = ((i * 173.3) % VIEW_W);
      const sy = ((i * 97.7) % 260);
      const tw = 0.5 + 0.5 * Math.sin(game.animTime * 2 + i);
      ctx.fillRect(sx, sy, 2, 2 * tw);
    }
  }
  // Fireflies drifting around each campfire.
  ctx.fillStyle = 'rgba(255,230,120,0.9)';
  for (const s of game.world.structures) {
    if (s.kind !== 'campfire') continue;
    for (let i = 0; i < 5; i += 1) {
      const a = game.animTime * 0.7 + i * 1.7 + s.x;
      const fx = s.x - cam.x + Math.cos(a) * (40 + i * 8);
      const fy = s.y - cam.y + Math.sin(a * 1.3) * 26;
      ctx.beginPath();
      ctx.arc(fx, fy, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawToasts(ctx, game) {
  if (game.toasts.length === 0 || game.toastTime <= 0) return;
  const text = game.toasts[game.toasts.length - 1];
  ctx.font = 'bold 18px system-ui, sans-serif';
  const w = ctx.measureText(text).width + 24;
  const alpha = Math.min(1, game.toastTime);
  ctx.globalAlpha = alpha;
  ctx.fillStyle = 'rgba(10,14,10,0.78)';
  roundRect(ctx, (VIEW_W - w) / 2, 64, w, 30, 8);
  ctx.fill();
  ctx.fillStyle = '#ffe9a8';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, VIEW_W / 2, 80);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.globalAlpha = 1;
}

/** Rounded-rect path helper shared with hud.js. */
export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
