// Emberfall Tactics — mouse and keyboard. Clicks select, move and attack;
// the keyboard mirrors every mouse action so the game plays either way.
// The enemy phase runs synchronously through ai.js; input is ignored while
// the game is not on the player's turn.
import { BOARD_X, BOARD_Y, GRID_H, GRID_W, TILE, UI } from './config.js';
import { runEnemyTurn } from './ai.js';
import {
  abilityTargetTiles, attackUnit, checkEnd, finishMission, logLine,
  playerUnits, reachableTiles, selectedUnit, tilesInRange, unitAt, useAbility,
} from './state.js';
import { sfxAttack, sfxClick, sfxEndTurn, sfxMiss, sfxMove } from './audio.js';

function inRect(x, y, r) {
  return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
}

function tileFromPoint(x, y) {
  const tx = Math.floor((x - BOARD_X) / TILE);
  const ty = Math.floor((y - BOARD_Y) / TILE);
  if (tx < 0 || ty < 0 || tx >= GRID_W || ty >= GRID_H) return null;
  return { x: tx, y: ty };
}

function selectNextUnit(state) {
  const ready = playerUnits(state).filter((u) => !(u.moved && u.attacked));
  if (ready.length === 0) return;
  const current = selectedUnit(state);
  const idx = current ? ready.findIndex((u) => u.id === current.id) : -1;
  const next = ready[(idx + 1) % ready.length];
  state.selectedId = next.id;
  state.cursor = { x: next.x, y: next.y };
  state.mode = 'select';
  sfxClick();
}

function endPlayerTurn(state) {
  if (state.phase !== 'player' || state.screen !== 'battle') return;
  state.selectedId = null;
  state.mode = 'select';
  sfxEndTurn();
  runEnemyTurn(state);
  afterAction(state);
}

function afterAction(state) {
  const end = checkEnd(state);
  if (end) finishMission(state, end);
}

// A tile click during the battle: select a Warden, move, attack, or fire an
// ability, depending on what is selected and what mode the player is in.
function clickTile(state, tile) {
  const sel = selectedUnit(state);
  if (state.mode === 'ability' && sel) {
    const targets = abilityTargetTiles(state, sel);
    const legal = targets.some((t) => t.x === tile.x && t.y === tile.y);
    if (legal && useAbility(state, sel, tile.x, tile.y)) {
      sfxAttack();
      state.mode = 'select';
      afterAction(state);
    } else {
      state.mode = 'select';
      logLine(state, 'Ability cancelled.');
    }
    return;
  }
  const clicked = unitAt(state, tile.x, tile.y);
  if (clicked && clicked.side === 'player' && !sel?.attacked) {
    state.selectedId = clicked.id;
    state.cursor = { x: tile.x, y: tile.y };
    state.mode = 'select';
    sfxClick();
    return;
  }
  if (sel && !sel.moved) {
    const reach = reachableTiles(state, sel);
    if (reach.has(`${tile.x},${tile.y}`)) {
      sel.x = tile.x;
      sel.y = tile.y;
      sel.moved = true;
      state.cursor = { x: tile.x, y: tile.y };
      sfxMove();
      return;
    }
  }
  if (sel && !sel.attacked && clicked && clicked.side === 'enemy') {
    const inRange = tilesInRange(state, sel).some((t) => t.x === tile.x && t.y === tile.y);
    if (inRange) {
      const result = attackUnit(state, sel, clicked);
      if (result.hit) sfxAttack();
      else sfxMiss();
      afterAction(state);
      return;
    }
  }
  if (clicked && clicked.side === 'enemy') {
    logLine(state, `${clicked.name} — ${clicked.hp}/${clicked.maxHp} HP. Move closer to strike it.`);
    return;
  }
  state.selectedId = null;
  state.mode = 'select';
}

export function handleBattleClick(state, x, y) {
  if (inRect(x, y, UI.endTurnBtn)) {
    endPlayerTurn(state);
    return;
  }
  if (inRect(x, y, UI.abilityBtn)) {
    const sel = selectedUnit(state);
    if (sel && sel.abilityCd === 0 && !sel.attacked) {
      if (sel.cls === 'knight') {
        useAbility(state, sel, sel.x, sel.y);
        sfxAttack();
        afterAction(state);
      } else {
        state.mode = state.mode === 'ability' ? 'select' : 'ability';
        sfxClick();
      }
    }
    return;
  }
  if (inRect(x, y, UI.waitBtn)) {
    const sel = selectedUnit(state);
    if (sel) {
      sel.moved = true;
      sel.attacked = true;
      state.selectedId = null;
      state.mode = 'select';
      logLine(state, `${sel.name} waits.`);
      sfxClick();
    }
    return;
  }
  const tile = tileFromPoint(x, y);
  if (tile) clickTile(state, tile);
}

export function handleKey(state, key) {
  if (state.screen === 'title') {
    if (key === 'Enter' || key === ' ') {
      state.screen = 'battle';
      sfxClick();
    }
    return;
  }
  if (state.screen === 'victory') {
    if (key === 'Enter' || key === ' ') {
      if (state.missionIndex >= 2) state.screen = 'campaign';
      else state.screen = 'battle';
      return 'next';
    }
    return;
  }
  if (state.screen === 'defeat') {
    if (key === 'Enter' || key === ' ' || key.toLowerCase() === 'r') return 'retry';
    return;
  }
  if (state.screen === 'campaign') return;
  if (state.screen !== 'battle') return;
  const k = key.toLowerCase();
  if (k === 'e') {
    endPlayerTurn(state);
    return;
  }
  if (k === 'r') return 'restart';
  if (k === 'tab') {
    selectNextUnit(state);
    return;
  }
  if (k === 'escape') {
    state.selectedId = null;
    state.mode = 'select';
    return;
  }
  if (k === 'q') {
    const sel = selectedUnit(state);
    if (sel && sel.abilityCd === 0 && !sel.attacked) {
      if (sel.cls === 'knight') {
        useAbility(state, sel, sel.x, sel.y);
        sfxAttack();
        afterAction(state);
      } else {
        state.mode = state.mode === 'ability' ? 'select' : 'ability';
        sfxClick();
      }
    }
    return;
  }
  const dirs = {
    arrowup: [0, -1], w: [0, -1],
    arrowdown: [0, 1], s: [0, 1],
    arrowleft: [-1, 0], a: [-1, 0],
    arrowright: [1, 0], d: [1, 0],
  };
  if (dirs[k]) {
    const [dx, dy] = dirs[k];
    state.cursor.x = Math.max(0, Math.min(GRID_W - 1, state.cursor.x + dx));
    state.cursor.y = Math.max(0, Math.min(GRID_H - 1, state.cursor.y + dy));
    state.hoverTile = { ...state.cursor };
    return;
  }
  if (key === 'Enter' || key === ' ') {
    clickTile(state, { ...state.cursor });
  }
}

// Mouse movement: the cursor follows the pointer and the hovered tile drives
// the damage preview.
export function handleMouseMove(state, x, y) {
  const tile = tileFromPoint(x, y);
  if (tile) {
    state.cursor = tile;
    state.hoverTile = tile;
  } else {
    state.hoverTile = null;
  }
}
