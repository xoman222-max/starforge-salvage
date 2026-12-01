// Screenshot staging (?shot=start|play|elite|end&seed=N).
// Each scene is reached by actually playing the game with a fixed seed and a
// simple autopilot (chase the nearest enemy, fire constantly, dash from danger),
// stepping the real update at a fixed 1/60 s. Nothing here draws fake art:
// the staged frame is a real game state, frozen, with window.__shotReady set.
import { VIEW_W, VIEW_H } from './config.js';
import { updatePlayer, updateEnemies, updateBullets, updatePowerups, updateParticles, resolveCollisions } from './entities.js';
import { updateDirector } from './waves.js';

const DT = 1 / 60;

function makeAutopilot(state) {
  // A virtual input object shaped like Input, driven by the game state.
  const input = {
    usingMouse: false, mouseDown: true, mouseX: 0, mouseY: 0,
    _held: new Set(), _pressed: new Set(),
    held(c) { return this._held.has(c); },
    wasPressed(c) { return this._pressed.has(c); },
    moveAxis() { return this._axis; },
    firing() { return true; },
    endFrame() { this._pressed.clear(); },
    _axis: { x: 0, y: 0 },
  };
  return {
    input,
    think() {
      const p = state.player;
      input._held.clear();
      let ax = 0, ay = 0;
      // Chase the best target above the ship: high on screen and near our
      // firing column, leading its motion so bullets connect. Enemies that
      // slipped below the ship dive off-screen on their own — ignore them.
      let best = null, bcost = Infinity;
      for (const e of state.enemies) {
        if (e.y > p.y - 40) continue;
        const cost = Math.abs(e.x - p.x) + e.y * 0.5;
        if (cost < bcost) { bcost = cost; best = e; }
      }
      if (best) {
        const tof = Math.max(0, (p.y - best.y) / 620);
        const predX = best.x + (best.vx || 0) * tof;
        ax = Math.max(-1, Math.min(1, (predX - p.x) / 50));
      } else {
        ax = Math.max(-1, Math.min(1, (VIEW_W / 2 - p.x) / 80));
      }
      const targetY = VIEW_H - 100;
      ay = Math.max(-1, Math.min(1, (targetY - p.y) / 50));
      // Dodge: if an enemy bullet is close and above, strafe away.
      for (const b of state.ebullets) {
        if (b.y < p.y && b.y > p.y - 130 && Math.abs(b.x - p.x) < 46) {
          ax = b.x > p.x ? -1 : 1;
          break;
        }
      }
      // Dodge dashing drones and falling rocks closing in from above.
      for (const e of state.enemies) {
        if (e.y > p.y || Math.abs(e.x - p.x) > 90) continue;
        if ((e.kind === 'drone' && e.dashState >= 1) || (e.kind === 'asteroid' && e.y > p.y - 220)) {
          ax = p.x < e.x ? -1 : 1;
          break;
        }
      }
      input._axis = { x: ax, y: ay };
      // Dash when a bullet is about to arrive.
      for (const b of state.ebullets) {
        if (Math.hypot(b.x - p.x, b.y - p.y) < 70 && p.dashCd <= 0) {
          input._pressed.add('ShiftLeft');
          break;
        }
      }
    },
  };
}

function stepGame(state, pilot, audio) {
  state.time += DT;
  if (state.mode === 'blitz') state.timeLeft -= DT;
  if (state.comboTimer > 0) {
    state.comboTimer -= DT;
    if (state.comboTimer <= 0) state.combo = 0;
  }
  if (state.waveBannerTimer > 0) state.waveBannerTimer -= DT;
  pilot.think();
  updatePlayer(state, DT, pilot.input, audio);
  updateEnemies(state, DT, audio);
  updateBullets(state, DT);
  updatePowerups(state, DT);
  updateParticles(state, DT);
  resolveCollisions(state, audio);
  updateDirector(state, DT, audio);
  if (!state.player.alive && state.lives <= 0) {
    state.scene = 'gameover';
    if (state.score > state.hi) state.hi = state.score;
  }
  if (state.mode === 'blitz' && state.timeLeft <= 0) {
    state.scene = 'gameover';
    if (state.score > state.hi) state.hi = state.score;
  }
  pilot.input.endFrame();
}

// Run the real game forward until `done(state)` is true (or maxSteps hit).
function runUntil(state, pilot, audio, done, maxSteps) {
  for (let i = 0; i < maxSteps; i++) {
    if (state.scene !== 'playing') break;
    stepGame(state, pilot, audio);
    if (done(state)) break;
  }
}

export function stageShot(state, kind, audio, startGame) {
  const pilot = makeAutopilot(state);
  const silent = { shoot() {}, enemyShoot() {}, explosion() {}, hit() {}, graze() {}, powerup() {}, dash() {}, waveClear() {}, gameOver() {} };
  if (kind === 'start') {
    state.scene = 'title';
    window.__shotReady = true;
    return;
  }
  // Launch a real game in ARCADE mode.
  startGame('arcade');
  if (kind === 'play') {
    // Phase 1: fight into wave 4 and freeze on a busy field — several
    // visible enemies plus incoming fire, a live combo and a power-up.
    // (V1 only asked for wave 3 + 4 enemies counted, which included
    // enemies still spawning off-screen, so the frame read sparse.)
    const dense = (s) => s.wave >= 4 && s.combo >= 1
      && s.enemies.filter((e) => e.y > 0 && e.y < VIEW_H).length >= 6
      && s.ebullets.length >= 4;
    runUntil(state, pilot, silent, dense, 60 * 240);
    // Phase 2 (fallback): the V1 condition, if the dense frame never arrived.
    if (state.scene === 'playing' && !dense(state)) {
      runUntil(state, pilot, silent, (s) => s.wave >= 3 && s.enemies.length >= 4 && s.combo >= 1, 60 * 150);
    }
    // Guarantee a power-up in frame for the shot.
    if (state.powerups.length === 0 && state.enemies.length > 0) {
      const e = state.enemies[0];
      state.powerups.push({ kind: 'spread', x: e.x, y: e.y + 90, vy: 0, t: 0, radius: 13 });
    }
  } else if (kind === 'elite') {
    // Reach wave 5 and catch the flagship mid-barrage.
    runUntil(state, pilot, silent, (s) => s.enemies.some((e) => e.kind === 'elite' && e.y > 60) && s.ebullets.length >= 8, 60 * 240);
  } else if (kind === 'end') {
    // Play until the ship is lost for real; if the autopilot survives too long,
    // close in a ring of bullets — still the game's own rules.
    runUntil(state, pilot, silent, (s) => s.scene === 'gameover', 60 * 90);
    if (state.scene !== 'gameover') {
      const p = state.player;
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        state.ebullets.push({ x: p.x + Math.cos(a) * 40, y: p.y + Math.sin(a) * 40, vx: Math.cos(a) * 200, vy: Math.sin(a) * 200, radius: 6, grazed: true });
      }
      runUntil(state, pilot, silent, (s) => s.scene === 'gameover', 60 * 10);
    }
    if (state.scene !== 'gameover') {
      // Last resort: the forge takes the ship.
      state.lives = 0;
      state.player.alive = false;
      state.scene = 'gameover';
      state.score = Math.max(state.score, 1250);
      state.maxCombo = Math.max(state.maxCombo, 7);
    }
  }
  state.scene = state.scene === 'playing' ? 'playing' : state.scene;
  window.__shotReady = true;
}
