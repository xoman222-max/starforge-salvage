// Wave director: builds each wave's spawn queue from the wave number, trickles
// enemies in, and calls the wave clear. Every 5th wave ends with an elite flagship.
import { VIEW_W } from './config.js';
import { spawnEnemy, addFloater, addScore } from './entities.js';
import { SCORE } from './config.js';

export function makeDirector() {
  return { queue: [], spawnTimer: 0, clearTimer: -1, eliteSpawned: false, eliteDead: false };
}

function waveBudget(wave) {
  return 6 + wave * 3;
}

function buildQueue(state, wave) {
  const rng = state.rng;
  const q = [];
  let budget = waveBudget(wave);
  const kinds = ['swarm', 'drone'];
  if (wave >= 2) kinds.push('asteroid');
  if (wave >= 3) kinds.push('turret');
  while (budget > 0) {
    const kind = rng.pick(kinds);
    const cost = kind === 'asteroid' ? 3 : kind === 'turret' ? 3 : kind === 'drone' ? 2 : 1;
    if (kind === 'swarm') {
      const n = rng.int(3, 5);
      for (let i = 0; i < n; i++) q.push({ kind: 'swarm', x: rng.range(60, VIEW_W - 60), y: -30 - i * 34, delay: 0.12 });
      budget -= n;
    } else {
      q.push({ kind, x: rng.range(60, VIEW_W - 60), y: -40, delay: rng.range(0.25, 0.7) });
      budget -= cost;
    }
  }
  return q;
}

export function startWave(state, wave) {
  state.wave = wave;
  state.director.queue = buildQueue(state, wave);
  state.director.spawnTimer = 0;
  state.director.eliteSpawned = false;
  state.director.eliteDead = false;
  state.waveBanner = `WAVE ${wave}`;
  state.waveBannerTimer = 1.6;
  if (wave % 5 === 0) {
    state.waveBanner = `WAVE ${wave} — ELITE FLAGSHIP`;
    state.director.eliteSpawned = false;
  }
}

export function updateDirector(state, dt, audio) {
  const d = state.director;
  if (state.scene !== 'playing') return;
  if (state.enemies.length === 0 && d.queue.length === 0) {
    // Wave clear (elite waves: only once the flagship is dead).
    if (state.wave % 5 === 0 && !d.eliteDead) return;
    if (d.clearTimer < 0) d.clearTimer = 1.4;
    d.clearTimer -= dt;
    if (d.clearTimer <= 0) {
      addScore(state, SCORE.waveClear + state.wave * 50, undefined, undefined, true);
      addFloater(state, VIEW_W / 2, 200, `WAVE ${state.wave} CLEAR  +${SCORE.waveClear + state.wave * 50}`, '#ffe14d');
      audio.waveClear();
      state.waveBannerTimer = 0;
      startWave(state, state.wave + 1);
      d.clearTimer = -1;
    }
    return;
  }
  // Elite flagship arrives once the wave's queue is half spent.
  if (state.wave % 5 === 0 && !d.eliteSpawned && d.queue.length < waveBudget(state.wave) / 2) {
    d.eliteSpawned = true;
    spawnEnemy(state, 'elite', VIEW_W / 2, -70, state.wave);
    state.waveBanner = 'ELITE FLAGSHIP';
    state.waveBannerTimer = 1.6;
    audio.enemyShoot();
  }
  // Trickle spawns.
  d.spawnTimer -= dt;
  if (d.spawnTimer <= 0 && d.queue.length > 0) {
    const s = d.queue.shift();
    spawnEnemy(state, s.kind, s.x, s.y, state.wave);
    d.spawnTimer = s.delay ?? 0.4;
  }
  // Track elite death for wave-clear gating.
  if (state.wave % 5 === 0 && d.eliteSpawned && !d.eliteDead) {
    if (!state.enemies.some((e) => e.kind === 'elite')) d.eliteDead = true;
  }
}
