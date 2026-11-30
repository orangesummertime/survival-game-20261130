// Emberfall: the HUD and the screens — health and hunger bars, the day dial, the
// inventory slots, the craft buttons and panel, and the title / game-over / win
// screens, all in the same hand-drawn style as the world. The layout functions
// are exported so main.js can hit-test the same rectangles it draws.
import {
  BERRY_FOOD,
  COOKED_FOOD,
  NIGHTS_TO_WIN,
  RECIPE_CAMPFIRE,
  RECIPE_SHELTER,
  VIEW_H,
  VIEW_W,
} from './config.js';
import { canAfford } from './player.js';
import { roundRect } from './render.js';
import { isNight, timeLabel } from './sim.js';
import { nearestCampfire } from './world.js';

const FONT = 'system-ui, sans-serif';

/** The four quick buttons at the bottom right: id, rect, label, enabled. */
export function quickButtons(game) {
  const p = game.player;
  const nearFire = nearestCampfire(game.world, p.x, p.y, 90) !== null;
  const defs = [
    { id: 'campfire', label: 'Campfire', sub: `${RECIPE_CAMPFIRE.wood} wood · ${RECIPE_CAMPFIRE.stone} stone`, enabled: canAfford(p, RECIPE_CAMPFIRE) },
    { id: 'shelter', label: 'Shelter', sub: `${RECIPE_SHELTER.wood} wood · ${RECIPE_SHELTER.stone} stone`, enabled: canAfford(p, RECIPE_SHELTER) },
    { id: 'cook', label: 'Cook meat', sub: nearFire ? '1 raw meat' : 'needs campfire', enabled: p.inv.meat > 0 && nearFire },
    { id: 'eat', label: 'Eat berry', sub: `+${BERRY_FOOD} hunger`, enabled: p.inv.berry > 0 && p.hunger < p.maxHunger },
  ];
  const bw = 148;
  const bh = 46;
  const gap = 8;
  return defs.map((d, i) => ({
    ...d,
    x: VIEW_W - 16 - bw * 2 - gap + (i % 2) * (bw + gap),
    y: VIEW_H - 16 - bh * 2 - gap + Math.floor(i / 2) * (bh + gap),
    w: bw,
    h: bh,
  }));
}

/** The rows of the craft panel (opened with C): id, rect, label, enabled. */
export function panelButtons(game) {
  const p = game.player;
  const nearFire = nearestCampfire(game.world, p.x, p.y, 90) !== null;
  const rows = [
    { id: 'campfire', name: 'Campfire', desc: 'Light and warmth. Wolves will not step inside its ring.', cost: `${RECIPE_CAMPFIRE.wood} wood + ${RECIPE_CAMPFIRE.stone} stone`, enabled: canAfford(p, RECIPE_CAMPFIRE) },
    { id: 'shelter', name: 'Shelter', desc: 'Rest beside it to heal through the night.', cost: `${RECIPE_SHELTER.wood} wood + ${RECIPE_SHELTER.stone} stone`, enabled: canAfford(p, RECIPE_SHELTER) },
    { id: 'cook', name: 'Cook a haunch', desc: `Roast raw meat over a fire. +${COOKED_FOOD} hunger, heals a little.`, cost: nearFire ? '1 raw meat' : 'needs a campfire nearby', enabled: p.inv.meat > 0 && nearFire },
    { id: 'eat', name: 'Eat an emberberry', desc: `A quick snack on the move. +${BERRY_FOOD} hunger.`, cost: '1 emberberry', enabled: p.inv.berry > 0 && p.hunger < p.maxHunger },
    { id: 'eatCooked', name: 'Eat roast haunch', desc: `The best meal in the wilds. +${COOKED_FOOD} hunger, +10 health.`, cost: '1 roast haunch', enabled: p.inv.cooked > 0 },
  ];
  const px = 40;
  const py = 170;
  return rows.map((r, i) => ({
    ...r,
    x: px,
    y: py + 74 + i * 62,
    w: 560,
    h: 54,
  }));
}

/** Draw everything over the scene while playing: top bar, inventory, buttons. */
export function drawHud(ctx, game) {
  drawTopBar(ctx, game);
  drawInventory(ctx, game);
  drawQuickButtons(ctx, game);
  ctx.font = `13px ${FONT}`;
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.textAlign = 'center';
  ctx.fillText('WASD move · E gather · Space attack · Q eat · B campfire · N shelter · C craft', VIEW_W / 2, VIEW_H - 8);
  ctx.textAlign = 'left';
  if (game.craftOpen) drawCraftPanel(ctx, game);
}

function bar(ctx, x, y, w, h, frac, fill, label, valueText) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  roundRect(ctx, x, y, w, h, 7);
  ctx.fill();
  ctx.fillStyle = fill;
  if (frac > 0) {
    roundRect(ctx, x + 2, y + 2, Math.max(8, (w - 4) * frac), h - 4, 5);
    ctx.fill();
  }
  ctx.fillStyle = '#fff';
  ctx.font = `bold 13px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + 8, y + h / 2 + 0.5);
  ctx.textAlign = 'right';
  ctx.fillText(valueText, x + w - 8, y + h / 2 + 0.5);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
}

function drawTopBar(ctx, game) {
  const p = game.player;
  ctx.fillStyle = 'rgba(12,16,12,0.72)';
  roundRect(ctx, 10, 10, VIEW_W - 20, 52, 10);
  ctx.fill();
  bar(ctx, 24, 24, 230, 24, p.hp / p.maxHp, p.hp > 30 ? '#d94f3d' : '#ff2e1f', 'HEALTH', `${Math.ceil(p.hp)}`);
  bar(ctx, 268, 24, 230, 24, p.hunger / p.maxHunger, '#e8912d', 'HUNGER', `${Math.ceil(p.hunger)}`);
  // Day counter and the sun/moon dial.
  ctx.fillStyle = '#ffe9a8';
  ctx.font = `bold 20px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText(`Day ${game.day} — ${timeLabel(game)}`, 640, 34);
  ctx.font = `13px ${FONT}`;
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ctx.fillText(`Survive ${NIGHTS_TO_WIN} nights`, 640, 52);
  drawDial(ctx, 528, 36, game);
  // Wolves on the prowl, shown at night.
  if (game.wolves.length > 0) {
    ctx.fillStyle = '#ff9a8a';
    ctx.font = `bold 16px ${FONT}`;
    ctx.textAlign = 'right';
    ctx.fillText(`${game.wolves.length} wolf${game.wolves.length === 1 ? '' : 'ves'} hunting`, VIEW_W - 24, 40);
    ctx.textAlign = 'left';
  }
  ctx.textAlign = 'left';
}

/** A small dial: a sun arc by day, a moon by night, a hand for the hour. */
function drawDial(ctx, x, y, game) {
  const night = isNight(game);
  ctx.fillStyle = night ? '#1c2447' : '#f5d76e';
  ctx.beginPath();
  ctx.arc(x, y, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.6)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x, y, 13, 0, Math.PI * 2);
  ctx.stroke();
  if (night) {
    ctx.fillStyle = '#1c2447';
    ctx.beginPath();
    ctx.arc(x + 5, y - 3, 10, 0, Math.PI * 2);
    ctx.fill();
  }
  const angle = -Math.PI / 2 + game.time * Math.PI * 2;
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + Math.cos(angle) * 10, y + Math.sin(angle) * 10);
  ctx.stroke();
}

const SLOT_DEFS = [
  { key: 'wood', label: 'Wood' },
  { key: 'stone', label: 'Stone' },
  { key: 'berry', label: 'Berries' },
  { key: 'meat', label: 'Raw meat' },
  { key: 'cooked', label: 'Roast' },
];

function drawInventory(ctx, game) {
  const p = game.player;
  const size = 58;
  const gap = 8;
  const x0 = 16;
  const y0 = VIEW_H - 16 - size - 18;
  ctx.font = `bold 12px ${FONT}`;
  SLOT_DEFS.forEach((slot, i) => {
    const x = x0 + i * (size + gap);
    ctx.fillStyle = 'rgba(12,16,12,0.72)';
    roundRect(ctx, x, y0, size, size, 8);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    drawItemIcon(ctx, slot.key, x + size / 2, y0 + size / 2 - 4);
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'right';
    ctx.font = `bold 17px ${FONT}`;
    ctx.fillText(String(p.inv[slot.key]), x + size - 6, y0 + size - 6);
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.font = `12px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(slot.label, x + size / 2, y0 + size + 14);
    ctx.textAlign = 'left';
  });
}

/** Little vector icons for the inventory slots, drawn, never loaded. */
export function drawItemIcon(ctx, key, x, y) {
  if (key === 'wood') {
    ctx.fillStyle = '#8a5a2b';
    ctx.fillRect(x - 10, y - 4, 20, 8);
    ctx.fillStyle = '#c89a5e';
    ctx.beginPath();
    ctx.arc(x + 10, y, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#6b4a2b';
    ctx.fillRect(x - 10, y - 4, 3, 8);
  } else if (key === 'stone') {
    ctx.fillStyle = '#9a9aa2';
    ctx.beginPath();
    ctx.moveTo(x - 9, y + 6);
    ctx.lineTo(x - 5, y - 8);
    ctx.lineTo(x + 7, y - 7);
    ctx.lineTo(x + 10, y + 4);
    ctx.lineTo(x + 4, y + 8);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#c9c9cf';
    ctx.beginPath();
    ctx.moveTo(x - 5, y - 8);
    ctx.lineTo(x + 7, y - 7);
    ctx.lineTo(x + 2, y + 1);
    ctx.closePath();
    ctx.fill();
  } else if (key === 'berry') {
    ctx.fillStyle = '#e23b3b';
    ctx.beginPath();
    ctx.arc(x - 5, y - 2, 5, 0, Math.PI * 2);
    ctx.arc(x + 5, y + 1, 5, 0, Math.PI * 2);
    ctx.arc(x, y - 7, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2e6b2f';
    ctx.fillRect(x - 1, y - 13, 2, 5);
  } else if (key === 'meat') {
    ctx.fillStyle = '#b0563c';
    ctx.beginPath();
    ctx.ellipse(x, y, 11, 7, 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#e8dcc8';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(x + 9, y - 4);
    ctx.lineTo(x + 14, y - 9);
    ctx.stroke();
    ctx.fillStyle = '#e8dcc8';
    ctx.beginPath();
    ctx.arc(x + 14, y - 9, 2.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (key === 'cooked') {
    ctx.fillStyle = '#7a3b1e';
    ctx.beginPath();
    ctx.ellipse(x, y, 11, 7, 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ff9a3c';
    ctx.beginPath();
    ctx.ellipse(x - 2, y - 2, 6, 3, 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#e8dcc8';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(x + 9, y - 4);
    ctx.lineTo(x + 14, y - 9);
    ctx.stroke();
  }
}

function drawQuickButtons(ctx, game) {
  for (const b of quickButtons(game)) {
    ctx.fillStyle = b.enabled ? 'rgba(46,125,107,0.92)' : 'rgba(40,44,40,0.75)';
    roundRect(ctx, b.x, b.y, b.w, b.h, 8);
    ctx.fill();
    ctx.strokeStyle = b.enabled ? '#7fd1b8' : 'rgba(255,255,255,0.2)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = b.enabled ? '#fff' : 'rgba(255,255,255,0.55)';
    ctx.font = `bold 15px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(b.label, b.x + b.w / 2, b.y + 19);
    ctx.font = `11px ${FONT}`;
    ctx.fillStyle = b.enabled ? 'rgba(255,255,255,0.85)' : 'rgba(255,255,255,0.4)';
    ctx.fillText(b.sub, b.x + b.w / 2, b.y + 36);
    ctx.textAlign = 'left';
  }
}

function drawCraftPanel(ctx, game) {
  ctx.fillStyle = 'rgba(5,8,6,0.55)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const px = 40;
  const pcx = px + 280; // panel centre
  ctx.fillStyle = '#1d2b1e';
  roundRect(ctx, px, 150, 560, 74 + 62 * 5 + 44, 14);
  ctx.fill();
  ctx.strokeStyle = '#7fd1b8';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#ffe9a8';
  ctx.font = `bold 26px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('Craft & Cook', pcx, 190);
  ctx.font = `14px ${FONT}`;
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.fillText('Click a recipe to make it · C or Esc to close', pcx, 212);
  for (const row of panelButtons(game)) {
    ctx.fillStyle = row.enabled ? 'rgba(46,125,107,0.9)' : 'rgba(50,54,50,0.8)';
    roundRect(ctx, row.x, row.y, row.w, row.h, 8);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = `bold 16px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText(row.name, row.x + 14, row.y + 20);
    ctx.font = `13px ${FONT}`;
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.fillText(row.desc, row.x + 14, row.y + 40);
    ctx.textAlign = 'right';
    ctx.font = `bold 13px ${FONT}`;
    ctx.fillStyle = row.enabled ? '#ffe9a8' : 'rgba(255,255,255,0.5)';
    ctx.fillText(row.cost, row.x + row.w - 14, row.y + 20);
    ctx.textAlign = 'left';
  }
  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  ctx.font = `13px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText(`Carrying: ${game.player.inv.wood} wood · ${game.player.inv.stone} stone · ${game.player.inv.berry} berries · ${game.player.inv.meat} raw meat · ${game.player.inv.cooked} roast`, pcx, 150 + 74 + 62 * 5 + 28);
  ctx.textAlign = 'left';
}

/** The title screen: name, story, controls, and how to begin. */
export function drawTitle(ctx, game) {
  ctx.fillStyle = 'rgba(6,10,8,0.62)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ff9a3c';
  ctx.font = `bold 84px ${FONT}`;
  ctx.fillText('EMBERFALL', VIEW_W / 2, 210);
  ctx.fillStyle = '#ffe9a8';
  ctx.font = `bold 34px ${FONT}`;
  ctx.fillText('Survive the Night', VIEW_W / 2, 262);
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.font = `19px ${FONT}`;
  ctx.fillText('Dropped in the wilds with only an axe. Gather wood and stone by day,', VIEW_W / 2, 320);
  ctx.fillText('build a campfire before dark — and do not let the wolves find you hungry.', VIEW_W / 2, 348);
  ctx.fillStyle = '#7fd1b8';
  ctx.font = `bold 20px ${FONT}`;
  ctx.fillText('Survive 3 nights to see the dawn.', VIEW_W / 2, 392);
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = `17px ${FONT}`;
  ctx.fillText('WASD / arrows — move      E — gather      Space / click — swing axe', VIEW_W / 2, 452);
  ctx.fillText('Q — eat berry      F — cook meat at a fire      B — campfire      N — shelter      C — craft', VIEW_W / 2, 482);
  const pulse = 0.65 + 0.35 * Math.sin(game.animTime * 3);
  ctx.globalAlpha = pulse;
  ctx.fillStyle = '#ffe9a8';
  ctx.font = `bold 26px ${FONT}`;
  ctx.fillText('Press ENTER or click to begin', VIEW_W / 2, 560);
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';
}

function endStats(ctx, game, y) {
  const s = game.stats;
  const p = game.player;
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.font = `18px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText(`Days lived: ${game.day} · Wood & stone gathered: ${s.gathered} · Built: ${s.built} · Wolves slain: ${s.wolvesSlain}`, VIEW_W / 2, y);
  ctx.fillText(`Meals cooked: ${s.cooked} · Berries eaten: ${s.eaten} · Final pack: ${p.inv.wood} wood, ${p.inv.stone} stone, ${p.inv.berry} berries`, VIEW_W / 2, y + 28);
  ctx.textAlign = 'left';
}

/** The game-over screen. */
export function drawGameOver(ctx, game) {
  ctx.fillStyle = 'rgba(20,4,4,0.72)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ff6a5a';
  ctx.font = `bold 64px ${FONT}`;
  ctx.fillText('THE WILDS CLAIM YOU', VIEW_W / 2, 300);
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.font = `20px ${FONT}`;
  ctx.fillText(game.overReason, VIEW_W / 2, 350);
  endStats(ctx, game, 420);
  const pulse = 0.65 + 0.35 * Math.sin(game.animTime * 3);
  ctx.globalAlpha = pulse;
  ctx.fillStyle = '#ffe9a8';
  ctx.font = `bold 26px ${FONT}`;
  ctx.fillText('Press R to try again', VIEW_W / 2, 520);
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';
}

/** The win screen: dawn after the third night. */
export function drawWin(ctx, game) {
  ctx.fillStyle = 'rgba(30,26,6,0.6)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23c';
  ctx.font = `bold 64px ${FONT}`;
  ctx.fillText('DAWN BREAKS — YOU SURVIVED!', VIEW_W / 2, 300);
  ctx.fillStyle = 'rgba(255,255,255,0.95)';
  ctx.font = `20px ${FONT}`;
  ctx.fillText(game.winReason, VIEW_W / 2, 350);
  endStats(ctx, game, 420);
  const pulse = 0.65 + 0.35 * Math.sin(game.animTime * 3);
  ctx.globalAlpha = pulse;
  ctx.fillStyle = '#ffe9a8';
  ctx.font = `bold 26px ${FONT}`;
  ctx.fillText('Press R to play again', VIEW_W / 2, 520);
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';
}
