// Emberfall Tactics — game configuration: board, terrain, unit classes and missions.
// Everything a designer would tune lives here; the rules live in state.js, the
// drawing in render.js, the enemy brain in ai.js.

export const TILE = 64;
export const GRID_W = 12;
export const GRID_H = 9;
export const BOARD_X = 300;
export const BOARD_Y = 24;
export const CANVAS_W = 1280;
export const CANVAS_H = 720;

// Terrain glyphs used in the mission maps below.
export const TERRAIN = {
  plain:  { glyph: '.', name: 'Open ground', moveCost: 1, defense: 0, attackBonus: 0 },
  forest: { glyph: 'F', name: 'Emberwood',   moveCost: 1, defense: 1, attackBonus: 0 },
  rock:   { glyph: '#', name: 'Stone',       moveCost: Infinity, defense: 0, attackBonus: 0 },
  water:  { glyph: '~', name: 'Ashwater',    moveCost: 2, defense: 0, attackBonus: 0 },
  ember:  { glyph: '*', name: 'Ember vent',  moveCost: 1, defense: 0, attackBonus: 2 },
};

export function terrainFromGlyph(glyph) {
  for (const key of Object.keys(TERRAIN)) {
    if (TERRAIN[key].glyph === glyph) return key;
  }
  return 'plain';
}

// The four Ember Wardens. Each class has one signature ability with a cooldown.
export const PLAYER_CLASSES = {
  knight: {
    name: 'Brenna', title: 'Swordwarden', letter: 'K', color: '#e8b23a',
    hp: 26, move: 4, atk: 7, range: 1, def: 2, speed: 5,
    ability: { id: 'shieldwall', name: 'Shield Wall', cd: 2, desc: '+3 defense until your next turn. Ends the unit\u2019s turn.' },
  },
  archer: {
    name: 'Ash', title: 'Longbow', letter: 'A', color: '#7ec850',
    hp: 17, move: 4, atk: 6, range: 3, def: 0, speed: 7,
    ability: { id: 'pierce', name: 'Piercing Shot', cd: 2, desc: 'Shoot a foe in range: ignores defense, +2 damage.' },
  },
  mage: {
    name: 'Mira', title: 'Embermage', letter: 'M', color: '#e86a4a',
    hp: 15, move: 3, atk: 8, range: 2, def: 0, speed: 6,
    ability: { id: 'emberburst', name: 'Ember Burst', cd: 3, desc: 'Blast a tile within 3: every foe beside it takes 5 damage, never misses.' },
  },
  healer: {
    name: 'Sol', title: 'Lanternkeeper', letter: 'H', color: '#ffd76a',
    hp: 16, move: 4, atk: 4, range: 2, def: 0, speed: 6,
    ability: { id: 'mend', name: 'Mend', cd: 2, desc: 'Restore 8 HP to an ally within 3.' },
  },
};

// The Hollow — the enemy force. The king only appears in the final mission.
export const ENEMY_TYPES = {
  husk:    { name: 'Hollow Husk',    letter: 'U', color: '#9a7bd1', hp: 12, move: 3, atk: 5, range: 1, def: 0, speed: 4 },
  spitter: { name: 'Ash Spitter',    letter: 'S', color: '#c96ad1', hp: 10, move: 3, atk: 5, range: 3, def: 0, speed: 5 },
  brute:   { name: 'Hollow Brute',   letter: 'B', color: '#d14a6a', hp: 20, move: 2, atk: 8, range: 1, def: 1, speed: 3 },
  king:    { name: 'The Hollow King', letter: 'K', color: '#ff3d5e', hp: 30, move: 2, atk: 8, range: 2, def: 1, speed: 6 },
};

// Three missions; one map each, finished before the next begins.
export const MISSIONS = [
  {
    name: 'Mission 1 — The Ashen Crossing',
    brief: 'The Hollow crossed the ash river at dawn. Hold the crossing: defeat every Husk and Spitter before they reach the lantern.',
    seed: 1337,
    map: [
      '............',
      '..F......F..',
      '....##......',
      '..F.##..F...',
      '....##..*...',
      '..F....F....',
      '......~~....',
      '..F...~~.F..',
      '............',
    ],
    spawns: [[2, 8], [4, 7], [6, 8], [8, 7]],
    enemies: [
      { type: 'husk', x: 4, y: 1 },
      { type: 'husk', x: 8, y: 2 },
      { type: 'spitter', x: 6, y: 1 },
    ],
  },
  {
    name: 'Mission 2 — Emberwood Ambush',
    brief: 'The wood is full of them. Use the trees for cover — a Warden in the Emberwood is hard to hit — and watch the Brute.',
    seed: 4242,
    map: [
      '.F....##....F',
      '....F.##.F...',
      '..*....##....',
      '.....F....F..',
      '.##.....F....',
      '.##..*.......',
      '....F...~~...',
      '..F....~~.F..',
      '.......~~...',
    ],
    spawns: [[2, 8], [4, 7], [6, 8], [9, 8]],
    enemies: [
      { type: 'husk', x: 3, y: 1 },
      { type: 'husk', x: 9, y: 1 },
      { type: 'spitter', x: 6, y: 2 },
      { type: 'spitter', x: 9, y: 3 },
      { type: 'brute', x: 6, y: 0 },
    ],
  },
  {
    name: 'Mission 3 — The Hollow King',
    brief: 'The King waits beyond the vents, and the vents themselves burn for whoever stands on them. End this, and the lantern stays lit.',
    seed: 9001,
    map: [
      '..F...##...F.',
      '.....##......',
      '.F..*##*..F..',
      '....F....F...',
      '.##....F.....',
      '.##..~~......',
      '....F~~..*...',
      '..F...~~..F..',
      '............',
    ],
    spawns: [[2, 8], [4, 7], [6, 8], [8, 8]],
    enemies: [
      { type: 'husk', x: 3, y: 1 },
      { type: 'husk', x: 9, y: 1 },
      { type: 'spitter', x: 5, y: 2 },
      { type: 'spitter', x: 8, y: 3 },
      { type: 'brute', x: 6, y: 1 },
      { type: 'king', x: 6, y: 0 },
    ],
  },
];

// Where the sidebar buttons sit (canvas coordinates). render.js draws them,
// input.js hit-tests them; both read these numbers, so they never drift apart.
export const UI = {
  endTurnBtn: { x: 16, y: 522, w: 252, h: 42 },
  abilityBtn: { x: 16, y: 470, w: 252, h: 42 },
  waitBtn: { x: 16, y: 574, w: 252, h: 42 },
  startBtn: { x: 440, y: 520, w: 400, h: 56 },
  nextBtn: { x: 440, y: 462, w: 400, h: 56 },
  retryBtn: { x: 440, y: 462, w: 400, h: 56 },
};

export const GAME_TITLE = 'EMBERFALL TACTICS';
export const GAME_SUBTITLE = 'Tactics of the Last Lantern';
