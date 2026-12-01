// STARFORGE SALVAGE — tuning constants. Every number the game balances on lives here,
// so a balance pass touches this file only.
export const VIEW_W = 960;
export const VIEW_H = 640;

export const PLAYER = {
  radius: 14,
  speed: 340,
  accel: 2600,
  friction: 6.5,
  fireInterval: 0.14,
  bulletSpeed: 620,
  bulletDamage: 1,
  dashSpeed: 900,
  dashTime: 0.16,
  dashCooldown: 1.1,
  dashInvuln: 0.35,
  respawnInvuln: 2.0,
  magnetRadius: 90,
};

export const MODES = {
  arcade: { id: 'arcade', name: 'ARCADE', tag: 'WAVE ASSAULT', lives: 3, desc: 'Clear waves. Difficulty climbs every wave.' },
  blitz: { id: 'blitz', name: 'BLITZ', tag: '90-SECOND RUSH', lives: 3, desc: '90 seconds. Score as much as you can.' },
  survival: { id: 'survival', name: 'SURVIVAL', tag: 'ONE LIFE. ENDLESS.', lives: 1, desc: 'One ship. Endless waves. How far?' },
};
export const MODE_ORDER = ['arcade', 'blitz', 'survival'];
export const BLITZ_SECONDS = 90;

// Enemy catalogue: kind -> base stats. Waves scale hp/speed/count on top.
export const ENEMIES = {
  asteroid: { hp: 4, speed: 55, radius: 26, score: 50, color: '#b8a88a', glow: '#8a7a5a' },
  drone: { hp: 2, speed: 150, radius: 15, score: 100, color: '#ff5d5d', glow: '#ff2222' },
  swarm: { hp: 1, speed: 190, radius: 10, score: 40, color: '#ffe14d', glow: '#ff9d00' },
  turret: { hp: 3, speed: 30, radius: 18, score: 150, color: '#c77dff', glow: '#9d4edd' },
  elite: { hp: 60, speed: 40, radius: 52, score: 2000, color: '#ff2e88', glow: '#ff006e' },
};

export const POWERUPS = {
  spread: { label: 'SPREAD', color: '#4de3ff', secs: 12 },
  shield: { label: 'SHIELD', color: '#7dff5e', secs: 0 },
  magnet: { label: 'MAGNET', color: '#ffe14d', secs: 12 },
  overdrive: { label: 'OVERDRIVE', color: '#ff9d00', secs: 8 },
};
export const POWERUP_DROP_CHANCE = 0.14;
export const POWERUP_KINDS = ['spread', 'shield', 'magnet', 'overdrive'];

export const SCORE = {
  graze: 25,
  pickup: 100,
  waveClear: 250,
  comboWindow: 2.5,
  maxMult: 8,
};

export const COLORS = {
  bg0: '#05010f',
  bg1: '#0d0221',
  nebula1: '#1b0f3a',
  nebula2: '#3a0f2e',
  hud: '#eaf6ff',
  hudDim: '#8fb8d8',
  accent: '#4de3ff',
  warn: '#ff5d5d',
  gold: '#ffe14d',
};
