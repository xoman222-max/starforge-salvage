// Rendering: neon vector art on Canvas 2D — parallax starfield, ships, enemies,
// bullets, particles, and every screen (title / HUD / pause / game over).
// No images, no fonts from the network: system fonts only.
import { VIEW_W, VIEW_H, COLORS, MODES, MODE_ORDER, ENEMIES, POWERUPS, BLITZ_SECONDS } from './config.js';

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function drawBackground(ctx, state) {
  const g = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  g.addColorStop(0, COLORS.bg0);
  g.addColorStop(1, COLORS.bg1);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // Nebula blobs drift slowly downward.
  for (const n of state.nebulas) {
    const y = ((n.y + state.time * n.speed) % (VIEW_H + 400)) - 200;
    const rg = ctx.createRadialGradient(n.x, y, 0, n.x, y, n.r);
    rg.addColorStop(0, n.color);
    rg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = rg;
    ctx.fillRect(n.x - n.r, y - n.r, n.r * 2, n.r * 2);
  }
  // Parallax stars: three layers, faster = nearer.
  for (const s of state.stars) {
    const y = ((s.y + state.time * s.speed) % VIEW_H);
    ctx.globalAlpha = s.tw ? 0.5 + 0.5 * Math.sin(state.time * 3 + s.ph) : 0.9;
    ctx.fillStyle = s.color;
    ctx.fillRect(s.x, y, s.size, s.size);
  }
  ctx.globalAlpha = 1;
}

function drawPlayerShip(ctx, p, time) {
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(p.tilt);
  const blink = p.invuln > 0 && Math.floor(time * 14) % 2 === 0;
  ctx.globalAlpha = blink ? 0.35 : 1;
  // Engine flame.
  const fl = 10 + Math.sin(time * 30) * 4;
  ctx.fillStyle = '#ff9d00';
  ctx.beginPath();
  ctx.moveTo(-5, 12); ctx.lineTo(0, 12 + fl); ctx.lineTo(5, 12);
  ctx.closePath(); ctx.fill();
  // Hull: salvage tug with a claw fork.
  ctx.fillStyle = '#4de3ff';
  ctx.strokeStyle = '#eaf6ff';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, -16); ctx.lineTo(9, 6); ctx.lineTo(14, 12); ctx.lineTo(6, 10);
  ctx.lineTo(0, 6); ctx.lineTo(-6, 10); ctx.lineTo(-14, 12); ctx.lineTo(-9, 6);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  // Cockpit.
  ctx.fillStyle = '#ffe14d';
  ctx.beginPath(); ctx.arc(0, -4, 3.5, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  // Shield ring.
  if (p.shield > 0) {
    ctx.save();
    ctx.strokeStyle = 'rgba(125,255,94,0.8)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(p.x, p.y, 26 + Math.sin(time * 5) * 2, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }
}

function drawEnemy(ctx, e, time) {
  ctx.save();
  ctx.translate(e.x, e.y);
  const flash = e.flash > 0;
  ctx.fillStyle = flash ? '#ffffff' : e.color;
  ctx.strokeStyle = e.glow;
  ctx.lineWidth = 2;
  ctx.shadowColor = e.glow;
  ctx.shadowBlur = e.kind === 'elite' ? 22 : 10;
  if (e.kind === 'asteroid') {
    ctx.rotate(e.angle);
    ctx.beginPath();
    const n = 8;
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * Math.PI * 2;
      const r = e.radius * (0.8 + 0.25 * Math.sin(i * 2.7 + e.seed));
      const px = Math.cos(a) * r, py = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath(); ctx.arc(-e.radius * 0.3, -e.radius * 0.2, e.radius * 0.25, 0, Math.PI * 2); ctx.fill();
  } else if (e.kind === 'drone') {
    // Darting sentinel: triangle with angry eye.
    ctx.rotate(e.dashState === 2 ? Math.atan2(e.vy, e.vx) + Math.PI / 2 : Math.PI);
    ctx.beginPath();
    ctx.moveTo(0, 16); ctx.lineTo(12, -10); ctx.lineTo(0, -4); ctx.lineTo(-12, -10);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(0, 2, 3, 0, Math.PI * 2); ctx.fill();
  } else if (e.kind === 'swarm') {
    // Tiny stinger.
    ctx.rotate(Math.PI);
    ctx.beginPath();
    ctx.moveTo(0, 10); ctx.lineTo(8, -8); ctx.lineTo(0, -3); ctx.lineTo(-8, -8);
    ctx.closePath(); ctx.fill(); ctx.stroke();
  } else if (e.kind === 'turret') {
    // Hex sniper with rotating barrel.
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + time * 0.5;
      const px = Math.cos(a) * e.radius, py = Math.sin(a) * e.radius;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#0d0221';
    ctx.beginPath(); ctx.arc(0, 0, 7, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ff5d5d';
    ctx.beginPath(); ctx.arc(0, 0, 3.5, 0, Math.PI * 2); ctx.fill();
  } else if (e.kind === 'elite') {
    // Flagship: big carrier hull, side pods, pulsing core.
    ctx.beginPath();
    ctx.moveTo(0, 34); ctx.lineTo(40, 10); ctx.lineTo(52, -14); ctx.lineTo(30, -30);
    ctx.lineTo(-30, -30); ctx.lineTo(-52, -14); ctx.lineTo(-40, 10);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#0d0221';
    ctx.beginPath(); ctx.arc(0, 0, 14 + Math.sin(time * 4) * 2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ff2e88';
    ctx.beginPath(); ctx.arc(0, 0, 8 + Math.sin(time * 4) * 1.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = flash ? '#fff' : '#ffe14d';
    ctx.fillRect(-44, -8, 8, 6); ctx.fillRect(36, -8, 8, 6);
  }
  ctx.restore();
  // HP bar for tough enemies.
  if ((e.kind === 'asteroid' || e.kind === 'turret' || e.kind === 'elite') && e.hp < e.maxHp) {
    const w = e.radius * 1.6;
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(e.x - w / 2, e.y - e.radius - 12, w, 4);
    ctx.fillStyle = '#ff5d5d';
    ctx.fillRect(e.x - w / 2, e.y - e.radius - 12, w * (e.hp / e.maxHp), 4);
  }
}

function drawPowerup(ctx, pu, time) {
  ctx.save();
  ctx.translate(pu.x, pu.y);
  const def = POWERUPS[pu.kind];
  ctx.shadowColor = def.color; ctx.shadowBlur = 12;
  ctx.fillStyle = 'rgba(5,1,15,0.9)';
  ctx.strokeStyle = def.color; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(0, 0, 13, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.fillStyle = def.color;
  ctx.font = 'bold 11px monospace';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const letter = { spread: 'S', shield: 'H', magnet: 'M', overdrive: 'O' }[pu.kind];
  ctx.fillText(letter, 0, 1);
  ctx.font = 'bold 8px monospace';
  ctx.fillText(def.label, 0, 24 + Math.sin(time * 4) * 2);
  ctx.restore();
}

function drawShipIcon(ctx, x, y, scale) {
  ctx.save();
  ctx.translate(x, y); ctx.scale(scale, scale);
  ctx.fillStyle = '#4de3ff';
  ctx.beginPath();
  ctx.moveTo(0, -10); ctx.lineTo(6, 5); ctx.lineTo(0, 2); ctx.lineTo(-6, 5);
  ctx.closePath(); ctx.fill();
  ctx.restore();
}

export function drawHUD(ctx, state) {
  const mode = MODES[state.mode];
  ctx.textBaseline = 'alphabetic';
  // Top bar.
  ctx.fillStyle = 'rgba(5,1,15,0.55)';
  ctx.fillRect(0, 0, VIEW_W, 52);
  // HI-SCORE top-left.
  ctx.textAlign = 'left';
  ctx.fillStyle = COLORS.hudDim;
  ctx.font = 'bold 11px monospace';
  ctx.fillText('HI-SCORE', 16, 18);
  ctx.fillStyle = COLORS.hud;
  ctx.font = 'bold 18px monospace';
  ctx.fillText(String(Math.max(state.hi, state.score)).padStart(6, '0'), 16, 40);
  // SCORE top-centre, big.
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.hudDim;
  ctx.font = 'bold 11px monospace';
  ctx.fillText('SCORE', VIEW_W / 2, 18);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 30px monospace';
  ctx.shadowColor = COLORS.accent; ctx.shadowBlur = 12;
  ctx.fillText(String(state.score).padStart(6, '0'), VIEW_W / 2, 44);
  ctx.shadowBlur = 0;
  // WAVE + timer top-right.
  ctx.textAlign = 'right';
  ctx.fillStyle = COLORS.hudDim;
  ctx.font = 'bold 11px monospace';
  ctx.fillText(state.mode === 'blitz' ? 'TIME' : 'WAVE', VIEW_W - 16, 18);
  ctx.fillStyle = COLORS.hud;
  ctx.font = 'bold 18px monospace';
  if (state.mode === 'blitz') {
    const t = Math.max(0, Math.ceil(state.timeLeft));
    ctx.fillStyle = t <= 10 ? COLORS.warn : COLORS.hud;
    ctx.fillText(`0:${String(t).padStart(2, '0')}`, VIEW_W - 16, 40);
  } else {
    ctx.fillText(`WAVE ${state.wave}`, VIEW_W - 16, 40);
  }
  // Bottom-left: lives as ship icons + credits.
  let lx = 16;
  ctx.textAlign = 'left';
  ctx.fillStyle = COLORS.hudDim;
  ctx.font = 'bold 11px monospace';
  ctx.fillText('LIVES', 16, VIEW_H - 34);
  for (let i = 0; i < state.lives; i++) { drawShipIcon(ctx, lx + 10 + i * 22, VIEW_H - 16, 1); }
  ctx.fillStyle = COLORS.hudDim;
  ctx.fillText('CREDITS', 16, VIEW_H - 52);
  ctx.fillStyle = COLORS.gold;
  ctx.font = 'bold 14px monospace';
  ctx.fillText(String(state.credits).padStart(2, '0'), 84, VIEW_H - 52);
  // Bottom-right: combo + active power-ups.
  ctx.textAlign = 'right';
  if (state.combo >= 2) {
    const mult = (1 + Math.min(state.combo, 7) * 0.25).toFixed(2).replace(/\.?0+$/, '');
    ctx.fillStyle = COLORS.gold;
    ctx.font = 'bold 20px monospace';
    ctx.fillText(`COMBO x${state.combo}  (${mult}x)`, VIEW_W - 16, VIEW_H - 16);
    ctx.fillStyle = COLORS.hudDim;
    ctx.font = 'bold 10px monospace';
    ctx.fillText('CHAIN KILLS TO RAISE THE MULTIPLIER', VIEW_W - 16, VIEW_H - 34);
  }
  const p = state.player;
  const buffs = [];
  if (state.time < p.spreadUntil) buffs.push(['SPREAD', '#4de3ff']);
  if (state.time < p.overdriveUntil) buffs.push(['OVERDRIVE', '#ff9d00']);
  if (state.time < p.magnetUntil) buffs.push(['MAGNET', '#ffe14d']);
  if (p.shield > 0) buffs.push([`SHIELD x${p.shield}`, '#7dff5e']);
  ctx.font = 'bold 11px monospace';
  buffs.forEach(([label, color], i) => {
    ctx.fillStyle = color;
    ctx.fillText(label, VIEW_W - 16, VIEW_H - 58 - i * 16);
  });
  // Wave banner.
  if (state.waveBannerTimer > 0) {
    ctx.textAlign = 'center';
    ctx.globalAlpha = Math.min(1, state.waveBannerTimer);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 34px monospace';
    ctx.shadowColor = COLORS.accent; ctx.shadowBlur = 18;
    ctx.fillText(state.waveBanner, VIEW_W / 2, 150);
    ctx.shadowBlur = 0;
    ctx.globalAlpha = 1;
  }
}

export function drawWorld(ctx, state) {
  drawBackground(ctx, state);
  ctx.save();
  if (state.shake > 0) ctx.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);
  for (const pu of state.powerups) drawPowerup(ctx, pu, state.time);
  for (const e of state.enemies) drawEnemy(ctx, e, state.time);
  // Enemy bullets: hot pink, brightest = nearest threat.
  for (const b of state.ebullets) {
    ctx.fillStyle = '#ff2e88';
    ctx.shadowColor = '#ff006e'; ctx.shadowBlur = 10;
    ctx.beginPath(); ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(b.x, b.y, b.radius * 0.45, 0, Math.PI * 2); ctx.fill();
  }
  ctx.shadowBlur = 0;
  // Player bullets.
  ctx.fillStyle = '#bff6ff';
  ctx.shadowColor = '#4de3ff'; ctx.shadowBlur = 8;
  for (const b of state.pbullets) {
    ctx.fillRect(b.x - 2, b.y - 8, 4, 14);
  }
  ctx.shadowBlur = 0;
  if (state.player.alive) drawPlayerShip(ctx, state.player, state.time);
  // Particles.
  for (const pt of state.particles) {
    ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
    ctx.fillStyle = pt.color;
    ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
  }
  ctx.globalAlpha = 1;
  // Floating score text.
  ctx.textAlign = 'center';
  ctx.font = 'bold 14px monospace';
  for (const f of state.floaters) {
    ctx.globalAlpha = Math.max(0, f.life / f.maxLife);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;
  ctx.restore();
}

export function drawTitle(ctx, state) {
  drawBackground(ctx, state);
  // A few drifting demo ships for flavour.
  ctx.save();
  ctx.globalAlpha = 0.9;
  drawShipIcon(ctx, 120, 300 + Math.sin(state.time) * 8, 2.2);
  drawShipIcon(ctx, 840, 320 + Math.cos(state.time * 0.8) * 8, 2.2);
  ctx.restore();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 58px monospace';
  ctx.shadowColor = COLORS.accent; ctx.shadowBlur = 26;
  ctx.fillText('STARFORGE', VIEW_W / 2, 150);
  ctx.fillStyle = COLORS.gold;
  ctx.fillText('SALVAGE', VIEW_W / 2, 212);
  ctx.shadowBlur = 0;
  ctx.fillStyle = COLORS.hudDim;
  ctx.font = 'bold 14px monospace';
  ctx.fillText('NEON SALVAGE ARCADE  —  COLLECT STAR SHARDS, DODGE THE DRONES', VIEW_W / 2, 244);
  // Mode select.
  ctx.font = 'bold 22px monospace';
  MODE_ORDER.forEach((id, i) => {
    const m = MODES[id];
    const y = 310 + i * 52;
    const sel = state.mode === id;
    if (sel) {
      ctx.fillStyle = 'rgba(77,227,255,0.15)';
      rr(ctx, VIEW_W / 2 - 230, y - 30, 460, 54, 6); ctx.fill();
      ctx.strokeStyle = COLORS.accent; ctx.lineWidth = 2;
      rr(ctx, VIEW_W / 2 - 230, y - 30, 460, 54, 6); ctx.stroke();
      ctx.fillStyle = COLORS.accent;
      ctx.fillText('▶', VIEW_W / 2 - 205, y);
    }
    ctx.fillStyle = sel ? '#ffffff' : COLORS.hudDim;
    ctx.fillText(`${m.name}  —  ${m.tag}`, VIEW_W / 2, y);
    ctx.font = '13px monospace';
    ctx.fillStyle = COLORS.hudDim;
    ctx.fillText(m.desc, VIEW_W / 2, y + 18);
    ctx.font = 'bold 22px monospace';
  });
  ctx.fillStyle = COLORS.hud;
  ctx.font = 'bold 15px monospace';
  ctx.fillText('UP / DOWN or CLICK to choose  •  ENTER to launch', VIEW_W / 2, 500);
  ctx.fillStyle = COLORS.hudDim;
  ctx.font = '13px monospace';
  ctx.fillText('WASD / ARROWS move  •  SPACE or hold CLICK to fire  •  SHIFT dash (brief invulnerability)', VIEW_W / 2, 526);
  ctx.fillText('Graze bullets for bonus  •  Chain kills for combo multiplier  •  P pause  •  M mute', VIEW_W / 2, 548);
  ctx.fillStyle = COLORS.gold;
  ctx.font = 'bold 14px monospace';
  ctx.fillText(`HI-SCORE  ${String(state.hi).padStart(6, '0')}`, VIEW_W / 2, 590);
}

export function drawPaused(ctx, state) {
  drawWorld(ctx, state);
  ctx.fillStyle = 'rgba(5,1,15,0.72)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 48px monospace';
  ctx.shadowColor = COLORS.accent; ctx.shadowBlur = 20;
  ctx.fillText('PAUSED', VIEW_W / 2, VIEW_H / 2 - 10);
  ctx.shadowBlur = 0;
  ctx.fillStyle = COLORS.hudDim;
  ctx.font = 'bold 16px monospace';
  ctx.fillText('P to resume  •  ENTER to restart  •  ESC for title', VIEW_W / 2, VIEW_H / 2 + 30);
}

export function drawGameOver(ctx, state) {
  drawBackground(ctx, state);
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.warn;
  ctx.font = 'bold 54px monospace';
  ctx.shadowColor = '#ff2222'; ctx.shadowBlur = 24;
  ctx.fillText('GAME OVER', VIEW_W / 2, 170);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 20px monospace';
  ctx.fillText('FINAL SCORE', VIEW_W / 2, 230);
  ctx.font = 'bold 56px monospace';
  ctx.shadowColor = COLORS.accent; ctx.shadowBlur = 18;
  ctx.fillText(String(state.score).padStart(6, '0'), VIEW_W / 2, 292);
  ctx.shadowBlur = 0;
  ctx.fillStyle = COLORS.hud;
  ctx.font = 'bold 18px monospace';
  ctx.fillText(`WAVE REACHED  ${state.wave}      MAX COMBO  x${state.maxCombo}      SHARDS  ${state.shards}`, VIEW_W / 2, 340);
  if (state.score >= state.hi && state.score > 0) {
    ctx.fillStyle = COLORS.gold;
    ctx.font = 'bold 22px monospace';
    ctx.fillText('★ NEW HI-SCORE ★', VIEW_W / 2, 380);
  }
  ctx.fillStyle = COLORS.hudDim;
  ctx.font = 'bold 15px monospace';
  ctx.fillText('ENTER to play again  •  ESC for title', VIEW_W / 2, 440);
  ctx.fillText('The forge keeps what it takes. Salvage it back.', VIEW_W / 2, 470);
}

export function render(ctx, state) {
  if (state.scene === 'title') drawTitle(ctx, state);
  else if (state.scene === 'playing') { drawWorld(ctx, state); drawHUD(ctx, state); }
  else if (state.scene === 'paused') { drawPaused(ctx, state); drawHUD(ctx, state); }
  else if (state.scene === 'gameover') drawGameOver(ctx, state);
}
