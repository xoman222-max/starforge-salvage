// STARFORGE SALVAGE — main loop, state machine, scoring, modes.
// Scenes: title -> playing <-> paused -> gameover. Modes: arcade / blitz / survival.
import { VIEW_W, VIEW_H, MODES, MODE_ORDER, BLITZ_SECONDS } from './config.js';
import { makeRng } from './random.js';
import { AudioSys } from './audio.js';
import { Input } from './input.js';
import { makePlayer, updatePlayer, updateEnemies, updateBullets, updatePowerups, updateParticles, resolveCollisions } from './entities.js';
import { makeDirector, startWave, updateDirector } from './waves.js';
import { render } from './render.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW_W;
canvas.height = VIEW_H;

const params = new URLSearchParams(location.search);
const shotKind = params.get('shot');
const seed = Number(params.get('seed') ?? '7') || 7;

const input = new Input(canvas);
const audio = new AudioSys();

function loadHi() {
  try { return Number(localStorage.getItem('starforge-hi') ?? '0') || 0; } catch { return 0; }
}
function saveHi(v) {
  try { localStorage.setItem('starforge-hi', String(v)); } catch { /* offline-safe */ }
}

function makeState() {
  const rng = makeRng(seed);
  const stars = [];
  for (let i = 0; i < 130; i++) {
    stars.push({
      x: rng.range(0, VIEW_W), y: rng.range(0, VIEW_H),
      size: rng.pick([1, 1, 2, 2, 3]), speed: rng.pick([6, 14, 30]),
      color: rng.pick(['#ffffff', '#bfe9ff', '#ffe9a8', '#ffc9e8']),
      tw: rng.chance(0.4), ph: rng.next() * Math.PI * 2,
    });
  }
  const nebulas = [
    { x: 180, y: 120, r: 260, speed: 4, color: 'rgba(27,15,58,0.55)' },
    { x: 780, y: 420, r: 300, speed: 3, color: 'rgba(58,15,46,0.5)' },
    { x: 500, y: 80, r: 200, speed: 5, color: 'rgba(10,40,60,0.45)' },
  ];
  return {
    scene: 'title', mode: 'arcade', time: 0, rng,
    score: 0, hi: loadHi(), combo: 0, comboTimer: 0, maxCombo: 0,
    lives: 3, credits: 9, wave: 0, shards: 0, timeLeft: BLITZ_SECONDS,
    player: makePlayer(), enemies: [], pbullets: [], ebullets: [],
    powerups: [], particles: [], floaters: [],
    stars, nebulas, shake: 0,
    waveBanner: '', waveBannerTimer: 0,
    director: makeDirector(),
  };
}

let state = makeState();

// Reset the state object in place (same identity) so staged autopilot runs and
// the render loop always share one object.
function resetState(keepHi) {
  const hi = keepHi ?? state.hi;
  const fresh = makeState();
  fresh.hi = hi;
  Object.assign(state, fresh);
}

function startGame(mode) {
  resetState(state.hi);
  state.mode = mode;
  state.scene = 'playing';
  state.lives = MODES[mode].lives;
  state.timeLeft = BLITZ_SECONDS;
  state.player = makePlayer();
  startWave(state, 1);
  audio.ensure();
  audio.startMusic();
}

function endGame() {
  state.scene = 'gameover';
  if (state.score > state.hi) { state.hi = state.score; saveHi(state.hi); }
  audio.gameOver();
}

function update(dt) {
  state.time += dt;
  if (state.scene === 'title') {
    // Menu starfield drift only.
    if (input.wasPressed('ArrowUp') || input.wasPressed('KeyW')) {
      const i = MODE_ORDER.indexOf(state.mode);
      state.mode = MODE_ORDER[(i + MODE_ORDER.length - 1) % MODE_ORDER.length];
    }
    if (input.wasPressed('ArrowDown') || input.wasPressed('KeyS')) {
      const i = MODE_ORDER.indexOf(state.mode);
      state.mode = MODE_ORDER[(i + 1) % MODE_ORDER.length];
    }
    if (input.mouseClicked) {
      MODE_ORDER.forEach((id, i) => {
        const y = 310 + i * 52;
        if (Math.abs(input.mouseY - y) < 26 && Math.abs(input.mouseX - VIEW_W / 2) < 230) state.mode = id;
      });
    }
    if (input.wasPressed('Enter') || input.wasPressed('Space')) startGame(state.mode);
    return;
  }
  if (state.scene === 'paused') {
    if (input.wasPressed('KeyP')) state.scene = 'playing';
    if (input.wasPressed('Enter')) startGame(state.mode);
    if (input.wasPressed('Escape')) resetState();
    return;
  }
  if (state.scene === 'gameover') {
    if (input.wasPressed('Enter') || input.wasPressed('Space')) startGame(state.mode);
    if (input.wasPressed('Escape')) resetState();
    return;
  }
  // Playing.
  if (state.mode === 'blitz') {
    state.timeLeft -= dt;
    if (state.timeLeft <= 0) { state.timeLeft = 0; endGame(); return; }
  }
  if (state.comboTimer > 0) {
    state.comboTimer -= dt;
    if (state.comboTimer <= 0) state.combo = 0;
  }
  if (state.waveBannerTimer > 0) state.waveBannerTimer -= dt;
  updatePlayer(state, dt, input, audio);
  updateEnemies(state, dt, audio);
  updateBullets(state, dt);
  updatePowerups(state, dt);
  updateParticles(state, dt);
  resolveCollisions(state, audio);
  updateDirector(state, dt, audio);
  if (!state.player.alive && state.lives <= 0) { endGame(); return; }
  if (input.wasPressed('KeyP')) state.scene = 'paused';
  if (input.wasPressed('KeyM')) audio.setMuted(!audio.muted);
  if (input.wasPressed('Enter')) startGame(state.mode);
}

function fitCanvas() {
  const scale = Math.min(window.innerWidth / VIEW_W, window.innerHeight / VIEW_H);
  canvas.style.width = `${Math.floor(VIEW_W * scale)}px`;
  canvas.style.height = `${Math.floor(VIEW_H * scale)}px`;
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

// First gesture unlocks audio (browsers require it).
window.addEventListener('pointerdown', () => audio.ensure(), { once: true });
window.addEventListener('keydown', () => audio.ensure(), { once: true });

if (shotKind) {
  // Screenshot staging: synchronous, deterministic, then one frozen frame.
  stageShot(state, shotKind, audio, startGame);
  render(ctx, state);
  window.__shotReady = true;
} else {
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    update(dt);
    render(ctx, state);
    input.endFrame();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
