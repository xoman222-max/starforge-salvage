// Entities: player ship, five enemy kinds, bullets, power-ups, particles, floating
// score text — and every collision. Pure functions over the game state object.
import { VIEW_W, VIEW_H, PLAYER, ENEMIES, POWERUPS, POWERUP_DROP_CHANCE, POWERUP_KINDS, SCORE } from './config.js';

export function makePlayer() {
  return {
    x: VIEW_W / 2, y: VIEW_H - 110, vx: 0, vy: 0,
    radius: PLAYER.radius, fireTimer: 0, dashTimer: 0, dashCd: 0,
    invuln: PLAYER.respawnInvuln, shield: 0, spreadUntil: 0, magnetUntil: 0,
    overdriveUntil: 0, alive: true, tilt: 0,
  };
}

export function spawnEnemy(state, kind, x, y, wave) {
  const base = ENEMIES[kind];
  const hpScale = 1 + (wave - 1) * 0.12 + (kind === 'elite' ? wave * 0.1 : 0);
  const e = {
    kind, x, y, vx: 0, vy: base.speed * state.rng.range(0.8, 1.2),
    hp: Math.round(base.hp * hpScale), maxHp: Math.round(base.hp * hpScale),
    radius: base.radius, score: base.score, color: base.color, glow: base.glow,
    t: 0, fireTimer: state.rng.range(0.8, 2.0), dashTimer: 0, dashState: 0,
    angle: 0, grazed: false, flash: 0, seed: state.rng.next() * Math.PI * 2,
  };
  if (kind === 'asteroid') { e.vx = state.rng.range(-30, 30); e.spin = state.rng.range(-1.2, 1.2); e.angle = state.rng.next() * Math.PI; }
  if (kind === 'turret') { e.y = state.rng.range(70, 150); e.vy = 12; }
  if (kind === 'swarm') { e.vy = base.speed * state.rng.range(1.0, 1.4); }
  if (kind === 'elite') { e.y = -70; e.vy = 46; e.fireTimer = 1.2; }
  state.enemies.push(e);
  return e;
}

export function spawnPowerup(state, x, y, forcedKind) {
  const kind = forcedKind ?? state.rng.pick(POWERUP_KINDS);
  state.powerups.push({ kind, x, y, vy: 70, t: 0, radius: 13 });
}

export function spawnExplosion(state, x, y, color, big) {
  const n = big ? 26 : 12;
  for (let i = 0; i < n; i++) {
    const a = state.rng.next() * Math.PI * 2;
    const sp = state.rng.range(40, big ? 320 : 200);
    state.particles.push({
      x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
      life: state.rng.range(0.35, big ? 0.9 : 0.6), maxLife: 0.9,
      size: state.rng.range(2, big ? 6 : 4), color: state.rng.chance(0.5) ? color : '#ffffff',
    });
  }
  state.shake = Math.min(14, state.shake + (big ? 10 : 4));
}

export function addFloater(state, x, y, text, color) {
  state.floaters.push({ x, y, text, color: color ?? '#eaf6ff', life: 0.9, maxLife: 0.9 });
}

export function addScore(state, base, x, y, silent) {
  const mult = 1 + Math.min(state.combo, SCORE.maxMult - 1) * 0.25;
  const pts = Math.round(base * mult);
  state.score += pts;
  if (x !== undefined) addFloater(state, x, y, `+${pts}`, mult > 1.5 ? '#ffe14d' : '#eaf6ff');
  return pts;
}

export function bumpCombo(state) {
  state.combo += 1;
  state.comboTimer = SCORE.comboWindow;
  if (state.combo > state.maxCombo) state.maxCombo = state.combo;
}

// --- player ---

export function updatePlayer(state, dt, input, audio) {
  const p = state.player;
  if (!p.alive) return;
  const now = state.time;
  p.fireTimer -= dt;
  p.dashCd -= dt;
  p.invuln = Math.max(0, p.invuln - dt);
  if (p.dashTimer > 0) p.dashTimer -= dt;

  // Movement: keyboard vector, or mouse steer (ship chases the cursor).
  let ax = 0, ay = 0;
  const mv = input.moveAxis();
  if (mv.x !== 0 || mv.y !== 0) { ax = mv.x; ay = mv.y; }
  else if (input.usingMouse && input.mouseDown) {
    const dx = input.mouseX - p.x, dy = input.mouseY - p.y;
    const d = Math.hypot(dx, dy);
    if (d > 6) { ax = dx / d; ay = dy / d; }
  }
  const len = Math.hypot(ax, ay) || 1;
  const dashing = p.dashTimer > 0;
  const speed = dashing ? PLAYER.dashSpeed : PLAYER.speed;
  p.vx += (ax / len) * PLAYER.accel * dt;
  p.vy += (ay / len) * PLAYER.accel * dt;
  // Friction + clamp
  p.vx -= p.vx * PLAYER.friction * dt;
  p.vy -= p.vy * PLAYER.friction * dt;
  const sp = Math.hypot(p.vx, p.vy);
  const maxSp = dashing ? PLAYER.dashSpeed : PLAYER.speed;
  if (sp > maxSp) { p.vx = (p.vx / sp) * maxSp; p.vy = (p.vy / sp) * maxSp; }
  p.x = Math.max(20, Math.min(VIEW_W - 20, p.x + p.vx * dt));
  p.y = Math.max(90, Math.min(VIEW_H - 20, p.y + p.vy * dt));
  p.tilt = Math.max(-0.35, Math.min(0.35, p.vx / 900));

  // Dash: Shift, short burst + brief invulnerability.
  if ((input.wasPressed('ShiftLeft') || input.wasPressed('ShiftRight')) && p.dashCd <= 0 && (ax !== 0 || ay !== 0 || sp > 40)) {
    p.dashTimer = PLAYER.dashTime;
    p.dashCd = PLAYER.dashCooldown;
    p.invuln = Math.max(p.invuln, PLAYER.dashInvuln);
    const d = Math.max(sp, 200);
    p.vx = (p.vx / d) * PLAYER.dashSpeed;
    p.vy = (p.vy / d) * PLAYER.dashSpeed;
    audio.dash();
    for (let i = 0; i < 8; i++) state.particles.push({ x: p.x, y: p.y, vx: -p.vx * 0.2 + state.rng.range(-40, 40), vy: -p.vy * 0.2 + state.rng.range(-40, 40), life: 0.3, maxLife: 0.3, size: 3, color: '#4de3ff' });
  }

  // Fire: hold to auto-fire. SPREAD adds side shots, OVERDRIVE doubles rate.
  const interval = PLAYER.fireInterval * (now < p.overdriveUntil ? 0.5 : 1);
  if (input.firing() && p.fireTimer <= 0) {
    p.fireTimer = interval;
    firePlayerBullets(state);
    audio.shoot();
  }

  // Magnet pulls pickups in.
  const magnetR = now < p.magnetUntil ? 260 : PLAYER.magnetRadius;
  for (const pu of state.powerups) {
    const dx = p.x - pu.x, dy = p.y - pu.y, d = Math.hypot(dx, dy);
    if (d < magnetR && d > 1) { pu.x += (dx / d) * 320 * dt; pu.y += (dy / d) * 320 * dt; }
  }
}

export function firePlayerBullets(state) {
  const p = state.player;
  const spread = state.time < p.spreadUntil;
  const mk = (dx, dy) => state.pbullets.push({ x: p.x + dx * 10, y: p.y - 14, vx: dx * 160, vy: -PLAYER.bulletSpeed, radius: 4, damage: PLAYER.bulletDamage });
  mk(0, -1);
  if (spread) { mk(-1, -1); mk(1, -1); }
}

// --- enemies ---

export function updateEnemies(state, dt, audio) {
  const p = state.player;
  for (const e of state.enemies) {
    e.t += dt;
    e.flash = Math.max(0, e.flash - dt);
    switch (e.kind) {
      case 'asteroid':
        e.x += e.vx * dt; e.y += e.vy * dt; e.angle += e.spin * dt;
        if (e.x < 30) { e.x = 30; e.vx = Math.abs(e.vx); }
        if (e.x > VIEW_W - 30) { e.x = VIEW_W - 30; e.vx = -Math.abs(e.vx); }
        break;
      case 'drone': {
        // Drift down, then telegraph and dash at the player — but only while
        // still above the ship: a drone that slips past keeps diving and exits,
        // instead of hovering at the player's height forever.
        if (e.dashState === 0) {
          e.y += e.vy * dt;
          if (e.y > 120 && p.alive && e.y < p.y - 40) { e.dashState = 1; e.dashTimer = 0.5; }
        } else if (e.dashState === 1) {
          e.dashTimer -= dt;
          e.x += Math.sin(e.t * 6) * 20 * dt;
          if (e.dashTimer <= 0 && p.alive) {
            const dx = p.x - e.x, dy = p.y - e.y, d = Math.hypot(dx, dy) || 1;
            e.vx = (dx / d) * 420; e.vy = (dy / d) * 420;
            e.dashState = 2; e.dashTimer = 0.7;
          }
        } else {
          e.x += e.vx * dt; e.y += e.vy * dt; e.dashTimer -= dt;
          if (e.dashTimer <= 0) { e.dashState = 0; e.vy = ENEMIES.drone.speed; e.vx = 0; }
        }
        break;
      }
      case 'swarm': {
        // Sine-weave descent in loose formation.
        e.y += e.vy * dt;
        e.x += Math.sin(e.t * 3 + e.seed) * 90 * dt;
        break;
      }
      case 'turret': {
        e.y += e.vy * dt;
        if (e.y > 150) e.vy = 0;
        e.fireTimer -= dt;
        if (e.fireTimer <= 0 && p.alive && e.y > 40) {
          e.fireTimer = state.rng.range(1.4, 2.2);
          const dx = p.x - e.x, dy = p.y - e.y, d = Math.hypot(dx, dy) || 1;
          state.ebullets.push({ x: e.x, y: e.y + 10, vx: (dx / d) * 230, vy: (dy / d) * 230, radius: 6, grazed: false });
          audio.enemyShoot();
        }
        break;
      }
      case 'elite': {
        // Sinks to y=130, strafes, fires aimed 3-spreads and radial bursts.
        if (e.y < 130) e.y += e.vy * dt;
        else {
          e.x += Math.sin(e.t * 0.7) * 110 * dt;
          e.fireTimer -= dt;
          if (e.fireTimer <= 0 && p.alive) {
            e.fireTimer = 0.9;
            const dx = p.x - e.x, dy = p.y - e.y, d = Math.hypot(dx, dy) || 1;
            for (const off of [-0.22, 0, 0.22]) {
              const a = Math.atan2(dy, dx) + off;
              state.ebullets.push({ x: e.x, y: e.y + 30, vx: Math.cos(a) * 250, vy: Math.sin(a) * 250, radius: 6, grazed: false });
            }
            if (Math.floor(e.t * 2) % 3 === 0) {
              for (let i = 0; i < 10; i++) {
                const a = (i / 10) * Math.PI * 2 + e.t;
                state.ebullets.push({ x: e.x, y: e.y, vx: Math.cos(a) * 150, vy: Math.sin(a) * 150, radius: 5, grazed: false });
              }
            }
            audio.enemyShoot();
          }
        }
        break;
      }
    }
  }
  state.enemies = state.enemies.filter((e) => e.y < VIEW_H + 80 && e.y > -160 && e.x > -80 && e.x < VIEW_W + 80);
}

export function updateBullets(state, dt) {
  for (const b of state.pbullets) { b.x += b.vx * dt; b.y += b.vy * dt; }
  state.pbullets = state.pbullets.filter((b) => b.y > -20 && b.x > -20 && b.x < VIEW_W + 20);
  for (const b of state.ebullets) { b.x += b.vx * dt; b.y += b.vy * dt; }
  state.ebullets = state.ebullets.filter((b) => b.y > -30 && b.y < VIEW_H + 30 && b.x > -30 && b.x < VIEW_W + 30);
}

export function updatePowerups(state, dt) {
  for (const pu of state.powerups) { pu.t += dt; pu.y += pu.vy * dt; }
  state.powerups = state.powerups.filter((pu) => pu.y < VIEW_H + 20);
}

export function updateParticles(state, dt) {
  for (const pt of state.particles) {
    pt.life -= dt;
    pt.x += pt.vx * dt; pt.y += pt.vy * dt;
    pt.vx *= (1 - 2 * dt); pt.vy *= (1 - 2 * dt);
  }
  state.particles = state.particles.filter((pt) => pt.life > 0);
  for (const f of state.floaters) { f.life -= dt; f.y -= 34 * dt; }
  state.floaters = state.floaters.filter((f) => f.life > 0);
  state.shake = Math.max(0, state.shake - 40 * dt);
}

// --- collisions, graze, pickups ---

export function resolveCollisions(state, audio) {
  const p = state.player;
  // Player bullets vs enemies.
  for (const b of state.pbullets) {
    for (const e of state.enemies) {
      if (e.hp <= 0) continue;
      const d = Math.hypot(b.x - e.x, b.y - e.y);
      if (d < b.radius + e.radius) {
        b.y = -9999;
        e.hp -= b.damage;
        e.flash = 0.08;
        if (e.hp <= 0) killEnemy(state, e, audio);
        break;
      }
    }
  }
  state.pbullets = state.pbullets.filter((b) => b.y > -20);

  if (!p.alive) return;

  // Graze: enemy bullets that skim the ship pay out without killing.
  for (const b of state.ebullets) {
    if (b.grazed) continue;
    const d = Math.hypot(b.x - p.x, b.y - p.y);
    if (d < p.radius + 26 && d >= p.radius + b.radius) {
      b.grazed = true;
      addScore(state, SCORE.graze, p.x, p.y - 24);
      audio.graze();
      state.particles.push({ x: b.x, y: b.y, vx: 0, vy: -30, life: 0.25, maxLife: 0.25, size: 3, color: '#4de3ff' });
    }
  }

  // Enemy bullets vs player.
  if (p.invuln <= 0) {
    for (const b of state.ebullets) {
      if (Math.hypot(b.x - p.x, b.y - p.y) < b.radius + p.radius - 2) {
        b.y = VIEW_H + 999;
        damagePlayer(state, audio);
        break;
      }
    }
    if (p.invuln <= 0) {
      for (const e of state.enemies) {
        if (e.hp > 0 && Math.hypot(e.x - p.x, e.y - p.y) < e.radius + p.radius - 4) {
          e.hp = 0; killEnemy(state, e, audio, true);
          damagePlayer(state, audio);
          break;
        }
      }
    }
  }
  state.ebullets = state.ebullets.filter((b) => b.y < VIEW_H + 30);

  // Power-up pickups.
  for (const pu of state.powerups) {
    if (Math.hypot(pu.x - p.x, pu.y - p.y) < pu.radius + p.radius + 6) {
      pu.y = VIEW_H + 999;
      applyPowerup(state, pu.kind, audio);
    }
  }
  state.powerups = state.powerups.filter((pu) => pu.y < VIEW_H + 20);
}

export function killEnemy(state, e, audio, noScore) {
  spawnExplosion(state, e.x, e.y, e.color, e.kind === 'elite' || e.kind === 'asteroid');
  audio.explosion(e.kind === 'elite');
  if (!noScore) {
    bumpCombo(state);
    addScore(state, e.score, e.x, e.y);
    state.shards += 1;
    if (state.rng.chance(POWERUP_DROP_CHANCE)) spawnPowerup(state, e.x, e.y);
    if (e.kind === 'elite') {
      addScore(state, 500, e.x, e.y - 30);
      spawnPowerup(state, e.x - 30, e.y, 'shield');
      spawnPowerup(state, e.x + 30, e.y, 'spread');
    }
  }
}

export function applyPowerup(state, kind, audio) {
  const p = state.player;
  const now = state.time;
  if (kind === 'spread') p.spreadUntil = now + POWERUPS.spread.secs;
  if (kind === 'magnet') p.magnetUntil = now + POWERUPS.magnet.secs;
  if (kind === 'overdrive') p.overdriveUntil = now + POWERUPS.overdrive.secs;
  if (kind === 'shield') p.shield = Math.min(2, p.shield + 1);
  addScore(state, SCORE.pickup, p.x, p.y - 26);
  addFloater(state, p.x, p.y - 44, POWERUPS[kind].label, POWERUPS[kind].color);
  audio.powerup();
}

export function damagePlayer(state, audio) {
  const p = state.player;
  if (!p.alive || p.invuln > 0) return;
  if (p.shield > 0) {
    p.shield -= 1;
    p.invuln = 1.0;
    spawnExplosion(state, p.x, p.y, '#7dff5e', false);
    audio.hit();
    return;
  }
  state.lives -= 1;
  spawnExplosion(state, p.x, p.y, '#4de3ff', true);
  audio.explosion(true);
  state.combo = 0;
  state.comboTimer = 0;
  if (state.lives > 0) {
    p.x = VIEW_W / 2; p.y = VIEW_H - 110; p.vx = 0; p.vy = 0;
    p.invuln = PLAYER.respawnInvuln;
    p.spreadUntil = 0; p.magnetUntil = 0; p.overdriveUntil = 0;
  } else {
    p.alive = false;
  }
}
