// Emberfall Tactics — the rules: state, movement, combat, abilities, victory.
// No drawing and no browser in here: pure rules over a plain state object, so the
// same file can be reasoned about, tested and screenshotted without a canvas.
import { ENEMY_TYPES, GRID_H, GRID_W, MISSIONS, PLAYER_CLASSES, TERRAIN, terrainFromGlyph } from './config.js';

// A small seeded generator (mulberry32) so a mission plays the same way every
// time it is loaded, and a screenshot scene is reproducible.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function nextRandom() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

let nextUnitId = 1;

function makePlayerUnit(classKey, x, y) {
  const cls = PLAYER_CLASSES[classKey];
  return {
    id: nextUnitId++, side: 'player', cls: classKey,
    name: cls.name, title: cls.title, letter: cls.letter, color: cls.color,
    x, y, hp: cls.hp, maxHp: cls.hp, move: cls.move, atk: cls.atk,
    range: cls.range, def: cls.def, speed: cls.speed,
    ability: cls.ability.id, abilityName: cls.ability.name, abilityCd: 0, abilityCdMax: cls.ability.cd,
    moved: false, attacked: false, shielded: false, alive: true,
  };
}

function makeEnemyUnit(type, x, y) {
  const t = ENEMY_TYPES[type];
  return {
    id: nextUnitId++, side: 'enemy', cls: type,
    name: t.name, title: '', letter: t.letter, color: t.color,
    x, y, hp: t.hp, maxHp: t.hp, move: t.move, atk: t.atk,
    range: t.range, def: t.def, speed: t.speed,
    ability: null, abilityName: '', abilityCd: 0, abilityCdMax: 0,
    moved: false, attacked: false, shielded: false, alive: true,
  };
}

// Build the state for one mission. `campaign` carries the running totals across
// missions so the victory screen can report the whole campaign.
export function createMissionState(missionIndex, campaign) {
  const mission = MISSIONS[missionIndex];
  const terrain = mission.map.map((row) => {
    const cells = [];
    for (let x = 0; x < GRID_W; x++) cells.push(terrainFromGlyph(row[x] ?? '.'));
    return cells;
  });
  const classKeys = ['knight', 'archer', 'mage', 'healer'];
  const units = classKeys.map((key, i) => makePlayerUnit(key, mission.spawns[i][0], mission.spawns[i][1]));
  for (const e of mission.enemies) units.push(makeEnemyUnit(e.type, e.x, e.y));
  return {
    screen: 'battle',
    missionIndex,
    missionName: mission.name,
    missionBrief: mission.brief,
    terrain,
    units,
    round: 1,
    phase: 'player',
    selectedId: null,
    cursor: { x: 5, y: 7 },
    mode: 'select', // 'select' | 'ability'
    hoverTile: null,
    rng: mulberry32(mission.seed),
    log: [`${mission.name} — defeat every foe.`],
    floats: [],
    kills: 0,
    damageDealt: 0,
    campaign: campaign ?? { kills: 0, damageDealt: 0, rounds: 0 },
    endStats: null,
  };
}

export function terrainAt(state, x, y) {
  if (x < 0 || y < 0 || x >= GRID_W || y >= GRID_H) return 'rock';
  return state.terrain[y][x];
}

export function terrainDef(state, x, y) {
  return TERRAIN[terrainAt(state, x, y)];
}

export function unitAt(state, x, y) {
  return state.units.find((u) => u.alive && u.x === x && u.y === y) ?? null;
}

export function playerUnits(state) {
  return state.units.filter((u) => u.alive && u.side === 'player');
}

export function enemyUnits(state) {
  return state.units.filter((u) => u.alive && u.side === 'enemy');
}

export function selectedUnit(state) {
  return state.units.find((u) => u.id === state.selectedId && u.alive) ?? null;
}

export function manhattan(ax, ay, bx, by) {
  return Math.abs(ax - bx) + Math.abs(ay - by);
}

// All tiles a unit can walk to this turn, with the move points each costs.
// Rocks block, water costs 2, occupied tiles cannot be entered.
export function reachableTiles(state, unit) {
  const startKey = `${unit.x},${unit.y}`;
  const cost = new Map([[startKey, 0]]);
  const queue = [{ x: unit.x, y: unit.y, left: unit.move }];
  const seen = new Set([startKey]);
  while (queue.length > 0) {
    const cur = queue.shift();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cur.x + dx;
      const ny = cur.y + dy;
      if (nx < 0 || ny < 0 || nx >= GRID_W || ny >= GRID_H) continue;
      const tile = terrainDef(state, nx, ny);
      if (!Number.isFinite(tile.moveCost)) continue;
      if (cur.left < tile.moveCost) continue;
      const other = unitAt(state, nx, ny);
      if (other) continue;
      const key = `${nx},${ny}`;
      const spent = unit.move - (cur.left - tile.moveCost);
      if (!cost.has(key) || spent < cost.get(key)) cost.set(key, spent);
      if (!seen.has(key)) {
        seen.add(key);
        queue.push({ x: nx, y: ny, left: cur.left - tile.moveCost });
      }
    }
  }
  cost.delete(startKey);
  return cost;
}

// Tiles a unit can strike from where it stands (Manhattan distance, in range).
export function tilesInRange(state, unit) {
  const out = [];
  for (let y = 0; y < GRID_H; y++) {
    for (let x = 0; x < GRID_W; x++) {
      const d = manhattan(unit.x, unit.y, x, y);
      if (d >= 1 && d <= unit.range) out.push({ x, y });
    }
  }
  return out;
}

export function effectiveDefense(state, unit) {
  let def = unit.def + terrainDef(state, unit.x, unit.y).defense;
  if (unit.shielded) def += 3;
  return def;
}

// Why a shot lands or misses, shown to the player before they commit.
export function hitChance(state, attacker, defender) {
  let chance = 90;
  if (terrainAt(state, attacker.x, attacker.y) === 'ember') chance += 10;
  if (terrainAt(state, defender.x, defender.y) === 'forest') chance -= 15;
  if (attacker.range > 1 && manhattan(attacker.x, attacker.y, defender.x, defender.y) > 1) chance -= 5;
  return Math.max(50, Math.min(95, chance));
}

export function expectedDamage(state, attacker, defender) {
  const bonus = terrainDef(state, attacker.x, attacker.y).attackBonus;
  return Math.max(1, attacker.atk + bonus - effectiveDefense(state, defender));
}

function addFloat(state, x, y, text, color) {
  state.floats.push({ x, y, text, color, t: 0 });
}

export function logLine(state, text) {
  state.log.push(text);
  if (state.log.length > 5) state.log.shift();
}

// One attack. Returns what happened so the renderer and the log can show it.
export function attackUnit(state, attacker, defender) {
  const chance = hitChance(state, attacker, defender);
  const roll = state.rng() * 100;
  if (roll >= chance) {
    addFloat(state, defender.x, defender.y, 'MISS', '#cfd6e4');
    logLine(state, `${attacker.name} missed ${defender.name} (${Math.round(chance)}% to hit).`);
    attacker.attacked = true;
    return { hit: false, damage: 0, killed: false, chance };
  }
  const damage = expectedDamage(state, attacker, defender);
  defender.hp -= damage;
  state.damageDealt += damage;
  addFloat(state, defender.x, defender.y, `-${damage}`, '#ff6a5e');
  logLine(state, `${attacker.name} hit ${defender.name} for ${damage}.`);
  attacker.attacked = true;
  let killed = false;
  if (defender.hp <= 0) {
    defender.hp = 0;
    defender.alive = false;
    killed = true;
    // Only fallen foes count toward the slain tally; a fallen Warden does not.
    if (defender.side === 'enemy') state.kills += 1;
    logLine(state, `${defender.name} falls.`);
  }
  return { hit: true, damage, killed, chance };
}

// Signature abilities. Each costs the unit's action for the turn, except Mend,
// which a Lanternkeeper can use and still move. Returns true when it fired.
export function useAbility(state, unit, tx, ty) {
  if (unit.abilityCd > 0) return false;
  if (unit.cls === 'knight') {
    unit.shielded = true;
    unit.abilityCd = unit.abilityCdMax;
    unit.attacked = true;
    unit.moved = true;
    addFloat(state, unit.x, unit.y, 'SHIELD +3', '#9ecbff');
    logLine(state, `${unit.name} raises a Shield Wall (+3 defense).`);
    return true;
  }
  if (unit.cls === 'archer') {
    const target = unitAt(state, tx, ty);
    if (!target || target.side !== 'enemy') return false;
    if (manhattan(unit.x, unit.y, tx, ty) > unit.range) return false;
    const damage = Math.max(1, unit.atk + 2);
    target.hp -= damage;
    state.damageDealt += damage;
    addFloat(state, tx, ty, `-${damage}`, '#ff6a5e');
    logLine(state, `${unit.name}'s Piercing Shot hits ${target.name} for ${damage} (defense ignored).`);
    unit.abilityCd = unit.abilityCdMax;
    unit.attacked = true;
    if (target.hp <= 0) {
      target.hp = 0;
      target.alive = false;
      state.kills += 1;
      logLine(state, `${target.name} falls.`);
    }
    return true;
  }
  if (unit.cls === 'mage') {
    if (manhattan(unit.x, unit.y, tx, ty) > 3) return false;
    let struck = 0;
    for (const foe of enemyUnits(state)) {
      if (Math.max(Math.abs(foe.x - tx), Math.abs(foe.y - ty)) <= 1) {
        foe.hp -= 5;
        state.damageDealt += 5;
        addFloat(state, foe.x, foe.y, '-5', '#ff9a3d');
        struck += 1;
        if (foe.hp <= 0) {
          foe.hp = 0;
          foe.alive = false;
          state.kills += 1;
          logLine(state, `${foe.name} is consumed by embers.`);
        }
      }
    }
    if (struck === 0) {
      logLine(state, `${unit.name}'s Ember Burst scorches empty ground.`);
    } else {
      logLine(state, `${unit.name}'s Ember Burst strikes ${struck} foe${struck > 1 ? 's' : ''} for 5 each.`);
    }
    unit.abilityCd = unit.abilityCdMax;
    unit.attacked = true;
    return true;
  }
  if (unit.cls === 'healer') {
    const ally = unitAt(state, tx, ty);
    if (!ally || ally.side !== 'player' || ally.hp >= ally.maxHp) return false;
    if (manhattan(unit.x, unit.y, tx, ty) > 3) return false;
    const healed = Math.min(8, ally.maxHp - ally.hp);
    ally.hp += healed;
    addFloat(state, tx, ty, `+${healed}`, '#8be28b');
    logLine(state, `${unit.name} mends ${ally.name} for ${healed} HP.`);
    unit.abilityCd = unit.abilityCdMax;
    unit.attacked = true;
    return true;
  }
  return false;
}

// Tiles an ability may legally target, for the highlight overlay.
export function abilityTargetTiles(state, unit) {
  if (unit.cls === 'knight') return [{ x: unit.x, y: unit.y }];
  if (unit.cls === 'archer') {
    return tilesInRange(state, unit).filter((t) => {
      const u = unitAt(state, t.x, t.y);
      return u && u.side === 'enemy';
    });
  }
  if (unit.cls === 'mage') {
    const out = [];
    for (let y = 0; y < GRID_H; y++) {
      for (let x = 0; x < GRID_W; x++) {
        if (manhattan(unit.x, unit.y, x, y) <= 3) out.push({ x, y });
      }
    }
    return out;
  }
  if (unit.cls === 'healer') {
    const out = [];
    for (const ally of playerUnits(state)) {
      if (ally.hp < ally.maxHp && manhattan(unit.x, unit.y, ally.x, ally.y) <= 3) {
        out.push({ x: ally.x, y: ally.y });
      }
    }
    return out;
  }
  return [];
}

export function resetTurnFlags(state) {
  for (const u of state.units) {
    u.moved = false;
    u.attacked = false;
    if (u.side === 'player') {
      u.shielded = false;
      if (u.abilityCd > 0) u.abilityCd -= 1;
    }
  }
}

// 'victory' | 'defeat' | null — checked after every action.
export function checkEnd(state) {
  if (enemyUnits(state).length === 0) return 'victory';
  if (playerUnits(state).length === 0) return 'defeat';
  return null;
}

export function finishMission(state, result) {
  const campaign = {
    kills: state.campaign.kills + state.kills,
    damageDealt: state.campaign.damageDealt + state.damageDealt,
    rounds: state.campaign.rounds + state.round,
  };
  state.campaign = campaign;
  state.endStats = {
    result,
    missionIndex: state.missionIndex,
    rounds: state.round,
    kills: state.kills,
    damageDealt: state.damageDealt,
    campaign,
  };
  state.screen = result === 'victory' ? 'victory' : 'defeat';
  state.selectedId = null;
  state.mode = 'select';
  if (result === 'victory') {
    logLine(state, state.missionIndex >= 2 ? 'The Hollow King is broken. The lantern stays lit.' : 'Mission complete.');
  } else {
    logLine(state, 'The Wardens have fallen. The lantern gutters…');
  }
}
