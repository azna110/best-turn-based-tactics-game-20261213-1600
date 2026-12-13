// Emberfall Tactics — the enemy brain. Each Hollow unit, in speed order, either
// strikes a Warden already in reach or walks toward the nearest one and strikes
// if the walk brings it into reach. No randomness except the hit rolls in state.js.
import { attackUnit, enemyUnits, logLine, manhattan, playerUnits, reachableTiles, resetTurnFlags, tilesInRange } from './state.js';

function nearestPlayer(state, unit) {
  let best = null;
  let bestDist = Infinity;
  for (const p of playerUnits(state)) {
    const d = manhattan(unit.x, unit.y, p.x, p.y);
    if (d < bestDist) {
      bestDist = d;
      best = p;
    }
  }
  return best;
}

// The reachable tile that gets this unit closest to its prey. Ties break toward
// the tile the breadth-first walk found first, so the walk is stable.
function bestApproachTile(state, unit, prey) {
  const reach = reachableTiles(state, unit);
  let best = null;
  let bestDist = manhattan(unit.x, unit.y, prey.x, prey.y);
  for (const key of reach.keys()) {
    const [x, y] = key.split(',').map(Number);
    const d = manhattan(x, y, prey.x, prey.y);
    if (d < bestDist) {
      bestDist = d;
      best = { x, y };
    }
  }
  return best;
}

function actOneEnemy(state, unit) {
  const prey = nearestPlayer(state, unit);
  if (!prey) return;
  const inRange = tilesInRange(state, unit).some((t) => t.x === prey.x && t.y === prey.y);
  if (!inRange) {
    const step = bestApproachTile(state, unit, prey);
    if (step) {
      unit.x = step.x;
      unit.y = step.y;
      unit.moved = true;
    }
  }
  // After moving (or if already in reach), strike the weakest Warden in range.
  const targets = playerUnits(state).filter((p) => tilesInRange(state, unit).some((t) => t.x === p.x && t.y === p.y));
  if (targets.length > 0) {
    targets.sort((a, b) => a.hp - b.hp);
    attackUnit(state, unit, targets[0]);
  }
  unit.attacked = true;
}

// Run the whole enemy phase, then hand the turn back to the player.
export function runEnemyTurn(state) {
  logLine(state, `— Round ${state.round}: the Hollow stirs —`);
  const foes = [...enemyUnits(state)].sort((a, b) => b.speed - a.speed);
  for (const foe of foes) {
    if (!foe.alive) continue;
    if (playerUnits(state).length === 0) break;
    actOneEnemy(state, foe);
  }
  state.round += 1;
  state.phase = 'player';
  resetTurnFlags(state);
  logLine(state, `Round ${state.round} — your move, Warden.`);
  return state;
}
