// Ember Drift — tuning constants. One place for every number the game
// balances on, so a wave or a weapon can be retuned without touching logic.

export const VIEW = {
  width: 960,
  height: 600,
};

export const PLAYER = {
  radius: 14,
  accel: 1900,
  maxSpeed: 300,
  drag: 0.86,
  fireInterval: 0.16,
  bulletSpeed: 560,
  bulletRadius: 4,
  lives: 3,
  invulnSeconds: 2.0,
  respawnSeconds: 1.2,
};

export const ENEMY = {
  drifter: { radius: 16, speed: 70, hp: 1, score: 50, color: '#ff5d73' },
  dasher: { radius: 14, speed: 55, hp: 1, score: 100, color: '#ffb347', lungeSpeed: 420, windupSeconds: 0.55 },
  splitter: { radius: 20, speed: 48, hp: 2, score: 80, color: '#b388ff' },
  mini: { radius: 9, speed: 130, hp: 1, score: 25, color: '#d9a7ff' },
};

export const WAVE = {
  baseBudget: 6,
  perWave: 4,
  spawnIntervalStart: 1.15,
  spawnIntervalMin: 0.35,
  speedScale: 0.07,
  clearBonus: 100,
};

export const SHARD = {
  value: 10,
  magnetRadius: 110,
  pickupRadius: 22,
  comboWindow: 3.0,
  comboStep: 8,
  maxMultiplier: 5,
  lifeSeconds: 9,
};

export const POWERUP = {
  dropChance: 0.09,
  duration: 8,
  radius: 13,
};

export const COLORS = {
  background: '#0a0d1f',
  star: '#cdd7ff',
  hud: '#f2f5ff',
  hudDim: '#8b93b8',
  accent: '#ffd166',
  danger: '#ff5d73',
};

export const KEYS = {
  up: ['ArrowUp', 'KeyW'],
  down: ['ArrowDown', 'KeyS'],
  left: ['ArrowLeft', 'KeyA'],
  right: ['ArrowRight', 'KeyD'],
};
