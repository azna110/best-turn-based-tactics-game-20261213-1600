// Emberfall Tactics — drawing only: the state and the current screen in,
// pixels out. The 1280x720 playfield is drawn at fixed logical size and scaled
// to the window by CSS, so no rule here depends on the screen size.
import {
  BOARD_X, BOARD_Y, CANVAS_H, CANVAS_W, GAME_SUBTITLE, GAME_TITLE,
  GRID_H, GRID_W, MISSIONS, TERRAIN, TILE, UI,
} from './config.js';
import {
  abilityTargetTiles, effectiveDefense, enemyUnits, expectedDamage,
  hitChance, playerUnits, reachableTiles, selectedUnit, terrainAt,
  tilesInRange, unitAt,
} from './state.js';

const INK = '#e8e2d4';
const MUTED = '#9a93a8';
const GOLD = '#e8b23a';
const PANEL = '#1d1826';
const PANEL_EDGE = '#3a3247';

function roundRectPath(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = PANEL;
  roundRectPath(ctx, x, y, w, h, 8);
  ctx.fill();
  ctx.strokeStyle = PANEL_EDGE;
  ctx.lineWidth = 1;
  ctx.stroke();
}

function text(ctx, str, x, y, size, color, align = 'left', weight = 'normal') {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px Georgia, 'Times New Roman', serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(str, x, y);
}

function tileCenter(tx, ty) {
  return { x: BOARD_X + tx * TILE + TILE / 2, y: BOARD_Y + ty * TILE + TILE / 2 };
}

function drawTerrainTile(ctx, state, tx, ty) {
  const x = BOARD_X + tx * TILE;
  const y = BOARD_Y + ty * TILE;
  const kind = terrainAt(state, tx, ty);
  const checker = (tx + ty) % 2 === 0;
  if (kind === 'plain') ctx.fillStyle = checker ? '#2b2539' : '#272133';
  else if (kind === 'forest') ctx.fillStyle = checker ? '#22482c' : '#1e4028';
  else if (kind === 'rock') ctx.fillStyle = '#453f4d';
  else if (kind === 'water') ctx.fillStyle = '#1c3a5c';
  else ctx.fillStyle = checker ? '#4d2a18' : '#452616';
  ctx.fillRect(x, y, TILE, TILE);
  ctx.strokeStyle = '#17121f';
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, TILE, TILE);
  if (kind === 'forest') {
    ctx.fillStyle = '#2f6b3c';
    ctx.beginPath();
    ctx.moveTo(x + 32, y + 12);
    ctx.lineTo(x + 48, y + 40);
    ctx.lineTo(x + 16, y + 40);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#3d8a4d';
    ctx.beginPath();
    ctx.moveTo(x + 32, y + 22);
    ctx.lineTo(x + 44, y + 44);
    ctx.lineTo(x + 20, y + 44);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#5a3d22';
    ctx.fillRect(x + 29, y + 44, 6, 10);
  } else if (kind === 'rock') {
    ctx.fillStyle = '#5c5566';
    ctx.beginPath();
    ctx.moveTo(x + 14, y + 48);
    ctx.lineTo(x + 26, y + 18);
    ctx.lineTo(x + 44, y + 26);
    ctx.lineTo(x + 50, y + 48);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#6d6678';
    ctx.beginPath();
    ctx.moveTo(x + 26, y + 18);
    ctx.lineTo(x + 36, y + 30);
    ctx.lineTo(x + 30, y + 40);
    ctx.closePath();
    ctx.fill();
  } else if (kind === 'water') {
    ctx.strokeStyle = '#4d7fb5';
    ctx.lineWidth = 2;
    for (const wy of [22, 38]) {
      ctx.beginPath();
      ctx.moveTo(x + 12, y + wy);
      ctx.quadraticCurveTo(x + 24, y + wy - 6, x + 36, y + wy);
      ctx.quadraticCurveTo(x + 48, y + wy + 6, x + 52, y + wy);
      ctx.stroke();
    }
  } else if (kind === 'ember') {
    ctx.fillStyle = '#ff9a3d';
    for (const [dx, dy, r] of [[20, 20, 4], [42, 30, 5], [28, 44, 3], [46, 48, 3]]) {
      ctx.beginPath();
      ctx.arc(x + dx, y + dy, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#ffd76a';
    ctx.beginPath();
    ctx.arc(x + 42, y + 30, 2, 0, Math.PI * 2);
    ctx.fill();
  }
}

// A unit's silhouette: every class reads at a glance, even when the shot is
// shrunk to a contact sheet.
function drawUnitToken(ctx, unit, now) {
  const c = tileCenter(unit.x, unit.y);
  const r = 24;
  const dimmed = unit.side === 'player' && (unit.moved && unit.attacked);
  ctx.save();
  if (dimmed) ctx.globalAlpha = 0.55;
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(c.x, c.y + 20, 22, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  const bob = unit.side === 'enemy' ? Math.sin(now / 450 + unit.id) * 2 : 0;
  const cy = c.y + bob;
  ctx.fillStyle = unit.side === 'player' ? '#2c4a7a' : '#4a1e2e';
  ctx.beginPath();
  ctx.arc(c.x, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = unit.color;
  ctx.stroke();
  // Class silhouette, drawn behind the letter.
  ctx.fillStyle = unit.color;
  if (unit.cls === 'knight') {
    ctx.beginPath();
    ctx.moveTo(c.x, cy - 14);
    ctx.lineTo(c.x + 11, cy - 8);
    ctx.lineTo(c.x + 9, cy + 6);
    ctx.lineTo(c.x, cy + 13);
    ctx.lineTo(c.x - 9, cy + 6);
    ctx.lineTo(c.x - 11, cy - 8);
    ctx.closePath();
    ctx.globalAlpha = 0.35;
    ctx.fill();
    ctx.globalAlpha = 1;
  } else if (unit.cls === 'archer') {
    ctx.beginPath();
    ctx.arc(c.x, cy, 15, -Math.PI * 0.75, Math.PI * 0.75);
    ctx.lineWidth = 3;
    ctx.globalAlpha = 0.5;
    ctx.stroke();
    ctx.globalAlpha = 1;
  } else if (unit.cls === 'mage') {
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const ang = (i * Math.PI) / 4;
      const rad = i % 2 === 0 ? 15 : 6;
      const px = c.x + Math.cos(ang) * rad;
      const py = cy + Math.sin(ang) * rad;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.globalAlpha = 0.35;
    ctx.fill();
    ctx.globalAlpha = 1;
  } else if (unit.cls === 'healer') {
    ctx.strokeStyle = unit.color;
    ctx.lineWidth = 2;
    ctx.globalAlpha = 0.6;
    ctx.beginPath();
    ctx.arc(c.x, cy - 12, 6, Math.PI, 0);
    ctx.stroke();
    ctx.globalAlpha = 1;
  } else if (unit.cls === 'husk') {
    ctx.beginPath();
    ctx.moveTo(c.x - 14, cy + 10);
    ctx.lineTo(c.x - 8, cy - 12);
    ctx.lineTo(c.x - 2, cy - 4);
    ctx.lineTo(c.x + 4, cy - 13);
    ctx.lineTo(c.x + 10, cy - 3);
    ctx.lineTo(c.x + 14, cy + 10);
    ctx.closePath();
    ctx.globalAlpha = 0.4;
    ctx.fill();
    ctx.globalAlpha = 1;
  } else if (unit.cls === 'spitter') {
    for (const dx of [-12, -4, 4, 12]) {
      ctx.beginPath();
      ctx.moveTo(c.x + dx - 4, cy - 6);
      ctx.lineTo(c.x + dx, cy - 16);
      ctx.lineTo(c.x + dx + 4, cy - 6);
      ctx.closePath();
      ctx.globalAlpha = 0.45;
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  } else if (unit.cls === 'brute') {
    ctx.globalAlpha = 0.4;
    ctx.fillRect(c.x - 13, cy - 13, 26, 26);
    ctx.globalAlpha = 1;
  } else if (unit.cls === 'king') {
    ctx.beginPath();
    ctx.moveTo(c.x - 13, cy - 4);
    ctx.lineTo(c.x - 13, cy - 16);
    ctx.lineTo(c.x - 6, cy - 8);
    ctx.lineTo(c.x, cy - 18);
    ctx.lineTo(c.x + 6, cy - 8);
    ctx.lineTo(c.x + 13, cy - 16);
    ctx.lineTo(c.x + 13, cy - 4);
    ctx.closePath();
    ctx.globalAlpha = 0.5;
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  text(ctx, unit.letter, c.x, cy + 7, 22, '#ffffff', 'center', 'bold');
  // HP bar.
  const bw = 44;
  const bx = c.x - bw / 2;
  const by = c.y - 34 + bob;
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  ctx.fillRect(bx, by, bw, 6);
  ctx.fillStyle = unit.hp / unit.maxHp > 0.5 ? '#7ec850' : unit.hp / unit.maxHp > 0.25 ? '#e8b23a' : '#e84a4a';
  ctx.fillRect(bx, by, bw * Math.max(0, unit.hp / unit.maxHp), 6);
  if (unit.shielded) {
    // A small blue shield badge: the unit's Shield Wall is up.
    ctx.fillStyle = '#9ecbff';
    ctx.beginPath();
    ctx.moveTo(c.x + 20, c.y - 30);
    ctx.lineTo(c.x + 27, c.y - 26);
    ctx.lineTo(c.x + 25, c.y - 17);
    ctx.lineTo(c.x + 20, c.y - 14);
    ctx.lineTo(c.x + 15, c.y - 17);
    ctx.lineTo(c.x + 13, c.y - 26);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawOverlays(ctx, state) {
  const sel = selectedUnit(state);
  if (!sel || state.screen !== 'battle') return;
  if (state.mode === 'ability') {
    for (const t of abilityTargetTiles(state, sel)) {
      ctx.fillStyle = 'rgba(232,178,58,0.35)';
      ctx.fillRect(BOARD_X + t.x * TILE + 2, BOARD_Y + t.y * TILE + 2, TILE - 4, TILE - 4);
    }
    if (sel.cls === 'mage' && state.hoverTile) {
      ctx.strokeStyle = 'rgba(232,178,58,0.9)';
      ctx.lineWidth = 2;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const nx = state.hoverTile.x + dx;
          const ny = state.hoverTile.y + dy;
          if (nx < 0 || ny < 0 || nx >= GRID_W || ny >= GRID_H) continue;
          ctx.strokeRect(BOARD_X + nx * TILE + 2, BOARD_Y + ny * TILE + 2, TILE - 4, TILE - 4);
        }
      }
    }
    return;
  }
  if (!sel.moved) {
    for (const key of reachableTiles(state, sel).keys()) {
      const [x, y] = key.split(',').map(Number);
      ctx.fillStyle = 'rgba(90,150,255,0.28)';
      ctx.fillRect(BOARD_X + x * TILE + 2, BOARD_Y + y * TILE + 2, TILE - 4, TILE - 4);
      ctx.fillStyle = 'rgba(160,195,255,0.7)';
      ctx.beginPath();
      ctx.arc(BOARD_X + x * TILE + TILE / 2, BOARD_Y + y * TILE + TILE / 2, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (!sel.attacked) {
    for (const t of tilesInRange(state, sel)) {
      const foe = unitAt(state, t.x, t.y);
      if (foe && foe.side === 'enemy') {
        ctx.fillStyle = 'rgba(255,70,60,0.35)';
        ctx.fillRect(BOARD_X + t.x * TILE + 2, BOARD_Y + t.y * TILE + 2, TILE - 4, TILE - 4);
        ctx.strokeStyle = '#ff4a3d';
        ctx.lineWidth = 2;
        ctx.strokeRect(BOARD_X + t.x * TILE + 3, BOARD_Y + t.y * TILE + 3, TILE - 6, TILE - 6);
      }
    }
  }
  // Damage preview line from the selected unit to the hovered foe.
  if (state.hoverTile) {
    const foe = unitAt(state, state.hoverTile.x, state.hoverTile.y);
    if (foe && foe.side === 'enemy' && !sel.attacked) {
      const a = tileCenter(sel.x, sel.y);
      const b = tileCenter(foe.x, foe.y);
      ctx.strokeStyle = 'rgba(255,210,90,0.9)';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 5]);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
      ctx.setLineDash([]);
      const dmg = expectedDamage(state, sel, foe);
      const chance = hitChance(state, sel, foe);
      const label = `DMG ${dmg} · HIT ${chance}%`;
      ctx.font = 'bold 15px Georgia, serif';
      const w = ctx.measureText(label).width + 18;
      const lx = Math.min(Math.max(b.x - w / 2, BOARD_X), BOARD_X + GRID_W * TILE - w);
      const ly = b.y - 52;
      ctx.fillStyle = 'rgba(20,14,26,0.92)';
      roundRectPath(ctx, lx, ly, w, 26, 6);
      ctx.fill();
      ctx.strokeStyle = GOLD;
      ctx.lineWidth = 1;
      ctx.stroke();
      text(ctx, label, lx + w / 2, ly + 18, 15, '#ffd76a', 'center', 'bold');
    }
  }
}

function drawCursor(ctx, state, now) {
  const cur = state.cursor;
  if (!cur) return;
  const pulse = 0.6 + 0.4 * Math.sin(now / 300);
  ctx.strokeStyle = `rgba(255,215,106,${pulse})`;
  ctx.lineWidth = 3;
  ctx.strokeRect(BOARD_X + cur.x * TILE + 2, BOARD_Y + cur.y * TILE + 2, TILE - 4, TILE - 4);
}

function drawFloats(ctx, state) {
  for (const f of state.floats) {
    const c = tileCenter(f.x, f.y);
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - f.t / 1.2);
    text(ctx, f.text, c.x, c.y - 28 - f.t * 34, 18, f.color, 'center', 'bold');
    ctx.restore();
  }
}

function drawButton(ctx, rect, label, enabled, accent = false) {
  ctx.fillStyle = enabled ? (accent ? '#3d2f10' : '#2c2539') : '#211c29';
  roundRectPath(ctx, rect.x, rect.y, rect.w, rect.h, 8);
  ctx.fill();
  ctx.strokeStyle = enabled ? (accent ? GOLD : PANEL_EDGE) : '#332c3f';
  ctx.lineWidth = 1;
  ctx.stroke();
  text(ctx, label, rect.x + rect.w / 2, rect.y + rect.h / 2 + 6, 16, enabled ? (accent ? '#ffd76a' : INK) : MUTED, 'center', 'bold');
}

function drawSidebar(ctx, state) {
  text(ctx, 'EMBERFALL', 16, 36, 26, GOLD, 'left', 'bold');
  text(ctx, 'TACTICS', 16, 56, 13, MUTED);
  text(ctx, state.missionName, 16, 84, 13, INK, 'left', 'bold');
  text(ctx, `Round ${state.round}  ·  ${state.phase === 'player' ? 'Your turn' : 'Enemy turn'}`, 16, 106, 13, MUTED);
  text(ctx, 'TURN ORDER', 16, 134, 12, MUTED, 'left', 'bold');
  const players = [...playerUnits(state)].sort((a, b) => b.speed - a.speed);
  players.forEach((u, i) => {
    const y = 156 + i * 24;
    const done = u.moved && u.attacked;
    ctx.fillStyle = u.color;
    ctx.beginPath();
    ctx.arc(24, y - 4, 5, 0, Math.PI * 2);
    ctx.fill();
    text(ctx, `${u.name} · ${u.title}`, 36, y, 13, done ? MUTED : INK);
    text(ctx, `${u.hp}/${u.maxHp} HP${done ? '  ✓' : ''}`, 268, y, 13, done ? MUTED : '#8be28b', 'right');
  });
  text(ctx, `Foes left: ${enemyUnits(state).length}`, 16, 262, 13, '#ff9a9a', 'left', 'bold');
  const sel = selectedUnit(state);
  panel(ctx, 12, 276, 260, 178);
  if (sel) {
    text(ctx, `${sel.name} — ${sel.title}`, 24, 300, 15, sel.color, 'left', 'bold');
    const bw = 236;
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(24, 310, bw, 8);
    ctx.fillStyle = sel.hp / sel.maxHp > 0.5 ? '#7ec850' : '#e8b23a';
    ctx.fillRect(24, 310, bw * Math.max(0, sel.hp / sel.maxHp), 8);
    text(ctx, `HP ${sel.hp}/${sel.maxHp}`, 24, 336, 13, INK);
    text(ctx, `Move ${sel.move}   Atk ${sel.atk}   Range ${sel.range}   Def ${effectiveDefense(state, sel)}`, 24, 358, 13, INK);
    text(ctx, `${sel.abilityName}${sel.abilityCd > 0 ? ` — ready in ${sel.abilityCd}` : ' — ready (Q)'}`, 24, 382, 13, sel.abilityCd > 0 ? MUTED : '#ffd76a');
    text(ctx, sel.moved ? 'Moved ✓' : 'Click a blue tile to move', 24, 404, 12, MUTED);
    text(ctx, sel.attacked ? 'Attacked ✓' : 'Click a red foe to attack', 24, 424, 12, MUTED);
  } else {
    text(ctx, 'No unit selected', 24, 300, 15, INK, 'left', 'bold');
    text(ctx, 'Click one of your Wardens,', 24, 330, 13, MUTED);
    text(ctx, 'or press Tab to cycle them.', 24, 350, 13, MUTED);
    text(ctx, 'Blue tiles: where it can move.', 24, 382, 12, MUTED);
    text(ctx, 'Red tiles: foes it can strike.', 24, 402, 12, MUTED);
  }
  const abilityReady = sel && sel.abilityCd === 0 && !sel.attacked;
  drawButton(ctx, UI.abilityBtn, sel ? `Ability: ${sel.abilityName}` : 'Ability', !!abilityReady, true);
  drawButton(ctx, UI.endTurnBtn, 'End Turn  (E)', state.phase === 'player', false);
  drawButton(ctx, UI.waitBtn, 'Wait — skip this unit', !!sel && state.phase === 'player', false);
  // Damage preview box, shown while a foe is hovered in attack range.
  if (sel && state.mode === 'select' && state.hoverTile && !sel.attacked) {
    const foe = unitAt(state, state.hoverTile.x, state.hoverTile.y);
    if (foe && foe.side === 'enemy') {
      const dmg = expectedDamage(state, sel, foe);
      const chance = hitChance(state, sel, foe);
      panel(ctx, 12, 620, 260, 56);
      text(ctx, `TARGET: ${foe.name}`, 24, 642, 13, '#ff9a9a', 'left', 'bold');
      text(ctx, `DMG ${dmg}  ·  HIT ${chance}%  ·  HP ${foe.hp}/${foe.maxHp}`, 24, 664, 13, INK);
    }
  }
}

function drawRightPanel(ctx, state) {
  panel(ctx, 1084, 24, 180, 150);
  text(ctx, 'OBJECTIVE', 1096, 48, 12, MUTED, 'left', 'bold');
  text(ctx, 'Defeat every foe', 1096, 70, 13, INK, 'left', 'bold');
  text(ctx, 'on the map.', 1096, 88, 13, INK);
  text(ctx, `Foes: ${enemyUnits(state).length}`, 1096, 112, 13, '#ff9a9a', 'left', 'bold');
  text(ctx, `Wardens: ${playerUnits(state).length}`, 1096, 132, 13, '#8be28b', 'left', 'bold');
  text(ctx, `Kills: ${state.kills}`, 1096, 154, 13, INK);
  panel(ctx, 1084, 190, 180, 132);
  text(ctx, 'TERRAIN', 1096, 214, 12, MUTED, 'left', 'bold');
  text(ctx, 'Emberwood +1 DEF', 1096, 236, 12, INK);
  text(ctx, 'Ember vent +2 ATK', 1096, 256, 12, INK);
  text(ctx, 'Ashwater costs 2 move', 1096, 276, 12, INK);
  text(ctx, 'Stone blocks the way', 1096, 296, 12, INK);
  panel(ctx, 1084, 338, 180, 200);
  text(ctx, 'CONTROLS', 1096, 362, 12, MUTED, 'left', 'bold');
  const lines = [
    'Click: select / move / attack',
    'Arrows / WASD: move cursor',
    'Enter: confirm tile',
    'Q: ability   Tab: next unit',
    'E: end turn   Esc: cancel',
    'R: restart mission',
  ];
  lines.forEach((line, i) => text(ctx, line, 1096, 386 + i * 20, 12, INK));
  panel(ctx, 1084, 554, 180, 46);
  text(ctx, 'A complete tactics game:', 1096, 574, 11, MUTED);
  text(ctx, 'grid · range · turn order', 1096, 592, 11, INK);
}

function drawLog(ctx, state) {
  text(ctx, 'BATTLE LOG', 300, 632, 11, MUTED, 'left', 'bold');
  const lines = state.log.slice(-3);
  lines.forEach((line, i) => text(ctx, line, 300, 654 + i * 20, 13, i === lines.length - 1 ? INK : MUTED));
}

function drawBattlefield(ctx, state, now) {
  ctx.fillStyle = '#14101c';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  for (let y = 0; y < GRID_H; y++) {
    for (let x = 0; x < GRID_W; x++) drawTerrainTile(ctx, state, x, y);
  }
  drawOverlays(ctx, state);
  for (const u of state.units) {
    if (u.alive) drawUnitToken(ctx, u, now);
  }
  drawFloats(ctx, state);
  drawCursor(ctx, state, now);
  drawSidebar(ctx, state);
  drawRightPanel(ctx, state);
  drawLog(ctx, state);
}

function drawTitle(ctx, state, now) {
  ctx.fillStyle = '#14101c';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  // A lantern glow behind the title.
  const glow = ctx.createRadialGradient(640, 250, 20, 640, 250, 420);
  glow.addColorStop(0, 'rgba(232,178,58,0.22)');
  glow.addColorStop(1, 'rgba(232,178,58,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  text(ctx, GAME_TITLE, 640, 210, 64, GOLD, 'center', 'bold');
  text(ctx, GAME_SUBTITLE, 640, 250, 22, INK, 'center');
  text(ctx, 'A turn-based tactics game — four Wardens, one lantern, three missions.', 640, 300, 16, MUTED, 'center');
  const missions = MISSIONS.map((m) => m.name);
  missions.forEach((name, i) => text(ctx, name, 640, 350 + i * 28, 16, INK, 'center'));
  const blink = 0.55 + 0.45 * Math.sin(now / 400);
  ctx.save();
  ctx.globalAlpha = blink;
  drawButton(ctx, UI.startBtn, 'BEGIN THE CAMPAIGN  (Enter)', true, true);
  ctx.restore();
  const controls = 'Mouse + keyboard · Click a Warden, move on blue tiles, strike red foes · Q ability · E end turn';
  text(ctx, controls, 640, 620, 14, MUTED, 'center');
  text(ctx, 'Defeat every foe on the map to win. If all four Wardens fall, the lantern gutters out.', 640, 646, 14, MUTED, 'center');
}

function drawEndScreen(ctx, state, now) {
  const victory = state.screen === 'victory';
  const stats = state.endStats ?? { rounds: 0, kills: 0, damageDealt: 0, missionIndex: 0, campaign: { kills: 0, damageDealt: 0, rounds: 0 } };
  ctx.fillStyle = 'rgba(10,7,14,0.72)';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  panel(ctx, 360, 150, 560, 380);
  text(ctx, victory ? 'MISSION COMPLETE' : 'THE LANTERN GUTTERS', 640, 220, 34, victory ? GOLD : '#ff6a5e', 'center', 'bold');
  const line = victory
    ? (state.missionIndex >= 2
      ? 'The Hollow King is broken. The lantern stays lit.'
      : 'Every foe on the map has fallen. The Wardens march on.')
    : 'All four Wardens have fallen. Press R or Retry to try again.';
  text(ctx, line, 640, 258, 15, INK, 'center');
  text(ctx, `Rounds: ${stats.rounds}    Foes slain: ${stats.kills}    Damage dealt: ${stats.damageDealt}`, 640, 310, 15, INK, 'center');
  text(ctx, `Campaign so far — kills ${stats.campaign.kills}, damage ${stats.campaign.damageDealt}, rounds ${stats.campaign.rounds}`, 640, 340, 13, MUTED, 'center');
  const blink = 0.55 + 0.45 * Math.sin(now / 400);
  ctx.save();
  ctx.globalAlpha = blink;
  if (victory) drawButton(ctx, UI.nextBtn, state.missionIndex >= 2 ? 'FINISH THE CAMPAIGN  (Enter)' : 'NEXT MISSION  (Enter)', true, true);
  else drawButton(ctx, UI.retryBtn, 'TRY AGAIN  (Enter)', true, true);
  ctx.restore();
}

// The single entry point. `state` is the live game state; `now` is a timestamp
// for pulsing highlights.
export function draw(ctx, state, now) {
  if (state.screen === 'title') {
    drawTitle(ctx, state, now);
    return;
  }
  if (state.screen === 'campaign') {
    drawCampaign(ctx, state, now);
    return;
  }
  drawBattlefield(ctx, state, now);
  if (state.screen === 'victory' || state.screen === 'defeat') drawEndScreen(ctx, state, now);
}

function drawCampaign(ctx, state, now) {
  ctx.fillStyle = '#14101c';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  const glow = ctx.createRadialGradient(640, 250, 20, 640, 250, 420);
  glow.addColorStop(0, 'rgba(232,178,58,0.22)');
  glow.addColorStop(1, 'rgba(232,178,58,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  text(ctx, 'THE LANTERN ENDURES', 640, 260, 44, GOLD, 'center', 'bold');
  text(ctx, 'All three missions are won. The Hollow is broken, and the last lantern stays lit.', 640, 310, 17, INK, 'center');
  const c = state.campaign;
  text(ctx, `Campaign — foes slain ${c.kills} · damage dealt ${c.damageDealt} · rounds ${c.rounds}`, 640, 360, 16, MUTED, 'center');
  text(ctx, 'Thank you for playing Emberfall Tactics.', 640, 410, 16, INK, 'center');
}
