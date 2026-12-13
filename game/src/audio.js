// Emberfall Tactics — tiny synthesized sound effects. No audio files: every
// blip is an oscillator through the Web Audio API, created on first use so a
// browser's autoplay rules never block the game. Any failure is silent.
let audioContext = null;

function context() {
  if (audioContext) return audioContext;
  try {
    const Ctor = window.AudioContext ?? window.webkitAudioContext;
    if (!Ctor) return null;
    audioContext = new Ctor();
    return audioContext;
  } catch {
    return null;
  }
}

function tone(freq, duration, type, volume) {
  try {
    const ctx = context();
    if (!ctx) return;
    if (ctx.state === 'suspended') void ctx.resume();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(volume, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + duration);
  } catch {
    // Sound is garnish; a silent game is still a game.
  }
}

export function sfxClick() { tone(660, 0.06, 'sine', 0.08); }
export function sfxMove() { tone(440, 0.08, 'triangle', 0.08); }
export function sfxAttack() { tone(180, 0.14, 'sawtooth', 0.1); tone(320, 0.1, 'square', 0.05); }
export function sfxMiss() { tone(220, 0.12, 'sine', 0.07); }
export function sfxEndTurn() { tone(330, 0.1, 'triangle', 0.08); tone(262, 0.14, 'triangle', 0.08); }
export function sfxVictory() { tone(523, 0.16, 'sine', 0.1); tone(659, 0.16, 'sine', 0.1); tone(784, 0.3, 'sine', 0.1); }
