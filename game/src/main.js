// Emberfall Tactics — boot and the one loop. The canvas is a fixed 1280x720
// playfield scaled to the window; each frame advances the floating damage
// numbers and repaints. Screens: title, battle, victory, defeat, campaign.
//
// ?shot=cover|magic|victory|title (with an optional &seed=N) stages one scene
// for a screenshot: the game sets the scene up deterministically instead of
// waiting for a player to play there. ?seed=N alone only reseeds the mission.
import { CANVAS_H, CANVAS_W, MISSIONS, UI } from './config.js';
import { createMissionState, checkEnd, finishMission, mulberry32, playerUnits } from './state.js';
import { draw } from './render.js';
import { handleBattleClick, handleKey, handleMouseMove } from './input.js';
import { sfxVictory } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

function scaleCanvas() {
  const scale = Math.min(window.innerWidth / CANVAS_W, window.innerHeight / CANVAS_H);
  canvas.style.width = `${Math.floor(CANVAS_W * scale)}px`;
  canvas.style.height = `${Math.floor(CANVAS_H * scale)}px`;
}

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedOverride = params.get('seed');

let state = createMissionState(0);
if (seedOverride !== null) {
  const seed = Number(seedOverride);
  if (Number.isFinite(seed)) state.rng = mulberry32(seed);
}
state.screen = 'title';
window.__state = state;

function announce() {
  if (!statusEl) return;
  const sel = state.units.find((u) => u.id === state.selectedId);
  statusEl.textContent = state.screen === 'title'
    ? 'Emberfall Tactics. Press Enter to begin.'
    : `${state.missionName}, round ${state.round}. ${playerUnits(state).length} Wardens, ${state.units.filter((u) => u.alive && u.side === 'enemy').length} foes.${sel ? ` Selected ${sel.name}, ${sel.hp} of ${sel.maxHp} HP.` : ''}`;
}

// Stage one deterministic scene for a screenshot. Each scene is a real game
// state — a unit selected with its overlays up, a spell aimed, a mission won —
// reached by playing the same moves the setup code performs here.
function setupShot(name) {
  if (name === 'title') {
    state.screen = 'title';
    return;
  }
  if (name === 'victory') {
    state.screen = 'battle';
    for (const foe of state.units) {
      if (foe.side === 'enemy') {
        foe.alive = false;
        foe.hp = 0;
      }
    }
    state.kills = 3;
    state.damageDealt = 34;
    state.round = 4;
    finishMission(state, 'victory');
    sfxVictory();
    return;
  }
  if (name === 'cover') {
    // Mission 1, mid-battle: Brenna selected, her move and attack overlays up,
    // a Husk in sword range with the damage preview showing.
    state.screen = 'battle';
    const knight = state.units.find((u) => u.cls === 'knight');
    const archer = state.units.find((u) => u.cls === 'archer');
    const husk = state.units.find((u) => u.cls === 'husk');
    knight.x = 5;
    knight.y = 4;
    archer.x = 3;
    archer.y = 6;
    husk.x = 6;
    husk.y = 4;
    husk.hp = 8;
    state.selectedId = knight.id;
    state.cursor = { x: 6, y: 4 };
    state.hoverTile = { x: 6, y: 4 };
    state.round = 2;
    state.log = [
      'Mission 1 — The Ashen Crossing — defeat every foe.',
      'Brenna holds the crossing. A Husk closes in.',
      'Round 2 — your move, Warden.',
    ];
    return;
  }
  if (name === 'magic') {
    // Mission 2: Mira the Embermage, her burst aimed at a cluster of foes.
    state = createMissionState(1, state.campaign);
    state.screen = 'battle';
    const mage = state.units.find((u) => u.cls === 'mage');
    const knight = state.units.find((u) => u.cls === 'knight');
    mage.x = 6;
    mage.y = 6;
    knight.x = 4;
    knight.y = 5;
    const spitter = state.units.find((u) => u.cls === 'spitter');
    const husk = state.units.find((u) => u.cls === 'husk');
    const brute = state.units.find((u) => u.cls === 'brute');
    spitter.x = 6;
    spitter.y = 3;
    husk.x = 7;
    husk.y = 3;
    brute.x = 6;
    brute.y = 2;
    state.selectedId = mage.id;
    state.mode = 'ability';
    state.cursor = { x: 6, y: 3 };
    state.hoverTile = { x: 6, y: 3 };
    state.round = 3;
    state.log = [
      'Mission 2 — Emberwood Ambush — defeat every foe.',
      'Mira sights the Ember Burst: three foes in the blast.',
      'Round 3 — your move, Warden.',
    ];
    window.__state = state;
  }
}

if (shot) setupShot(shot);
announce();

function toCanvasPoint(event) {
  const rect = canvas.getBoundingClientRect();
  const x = ((event.clientX - rect.left) / rect.width) * CANVAS_W;
  const y = ((event.clientY - rect.top) / rect.height) * CANVAS_H;
  return { x, y };
}

function nextMission() {
  const campaign = state.campaign;
  const nextIndex = state.missionIndex + 1;
  if (nextIndex >= MISSIONS.length) {
    state.screen = 'campaign';
    return;
  }
  state = createMissionState(nextIndex, campaign);
  state.screen = 'battle';
  window.__state = state;
  announce();
}

function restartMission() {
  state = createMissionState(state.missionIndex, state.campaign);
  state.screen = 'battle';
  window.__state = state;
  announce();
}

canvas.addEventListener('click', (event) => {
  const { x, y } = toCanvasPoint(event);
  if (state.screen === 'title') {
    state.screen = 'battle';
    announce();
    return;
  }
  if (state.screen === 'victory') {
    if (x >= UI.nextBtn.x && x <= UI.nextBtn.x + UI.nextBtn.w && y >= UI.nextBtn.y && y <= UI.nextBtn.y + UI.nextBtn.h) {
      nextMission();
    }
    return;
  }
  if (state.screen === 'defeat') {
    if (x >= UI.retryBtn.x && x <= UI.retryBtn.x + UI.retryBtn.w && y >= UI.retryBtn.y && y <= UI.retryBtn.y + UI.retryBtn.h) {
      restartMission();
    }
    return;
  }
  if (state.screen === 'campaign') return;
  handleBattleClick(state, x, y);
  if (checkEnd(state) && state.screen === 'battle') finishMission(state, checkEnd(state));
  announce();
});

canvas.addEventListener('mousemove', (event) => {
  if (state.screen !== 'battle') return;
  const { x, y } = toCanvasPoint(event);
  handleMouseMove(state, x, y);
});

window.addEventListener('keydown', (event) => {
  if (event.key === 'Tab') event.preventDefault();
  const action = handleKey(state, event.key);
  if (action === 'next') nextMission();
  else if (action === 'retry' || action === 'restart') restartMission();
  if (state.screen === 'battle' && checkEnd(state)) finishMission(state, checkEnd(state));
  announce();
});

window.addEventListener('resize', scaleCanvas);
scaleCanvas();

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  for (const f of state.floats) f.t += dt;
  state.floats = state.floats.filter((f) => f.t < 1.2);
  draw(ctx, state, now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
