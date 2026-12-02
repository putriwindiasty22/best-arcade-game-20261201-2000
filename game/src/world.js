// Ember Drift — the game's rules and state, with no drawing and no browser
// in it: the lantern-ship, its bullets, the ember motes that hunt it in
// waves, the shards they drop, and the combo that pays for risk. step()
// advances one frame and returns what happened as bit flags, so the caller
// can play sounds and announce without the world knowing about screens.

import { COLORS, ENEMY, PLAYER, POWERUP, SHARD, VIEW, WAVE } from './config.js';
import { angleTo, clamp, distanceSquared, pick, range } from './random.js';

export const EVENT_HIT = 1;
export const EVENT_KILL = 2;
export const EVENT_SHARD = 4;
export const EVENT_OVER = 8;
export const EVENT_WAVE_CLEAR = 16;
export const EVENT_POWERUP = 32;
export const EVENT_SHOOT = 64;

const TWO_PI = Math.PI * 2;

function makeStars(rng) {
  const stars = [];
  for (let i = 0; i < 110; i += 1) {
    stars.push({
      x: rng() * VIEW.width,
      y: rng() * VIEW.height,
      r: 0.5 + rng() * 1.4,
      phase: rng() * TWO_PI,
      speed: 0.5 + rng() * 1.5,
    });
  }
  return stars;
}

function spawnPoint(rng, margin) {
  const side = Math.floor(rng() * 4);
  if (side === 0) return { x: range(rng, 0, VIEW.width), y: -margin };
  if (side === 1) return { x: VIEW.width + margin, y: range(rng, 0, VIEW.height) };
  if (side === 2) return { x: range(rng, 0, VIEW.width), y: VIEW.height + margin };
  return { x: -margin, y: range(rng, 0, VIEW.height) };
}

export function createWorld(rng) {
  const state = {
    score: 0,
    best: 0,
    wave: 1,
    lives: PLAYER.lives,
    combo: 0,
    comboTimer: 0,
    multiplier: 1,
    banner: '',
    bannerTimer: 0,
    shake: 0,
    time: 0,
    player: null,
    bullets: [],
    enemies: [],
    shards: [],
    powerups: [],
    particles: [],
    floaters: [],
    stars: makeStars(rng),
    spawnQueue: [],
    spawnTimer: 0,
    betweenWaves: 0,
  };

  function freshPlayer() {
    return {
      x: VIEW.width / 2,
      y: VIEW.height / 2,
      vx: 0,
      vy: 0,
      angle: -Math.PI / 2,
      radius: PLAYER.radius,
      alive: true,
      invuln: PLAYER.invulnSeconds,
      respawnTimer: 0,
      fireTimer: 0,
      rapidTimer: 0,
      spreadTimer: 0,
      shield: false,
    };
  }

  function reset() {
    state.score = 0;
    state.wave = 1;
    state.lives = PLAYER.lives;
    state.combo = 0;
    state.comboTimer = 0;
    state.multiplier = 1;
    state.banner = '';
    state.bannerTimer = 0;
    state.shake = 0;
    state.time = 0;
    state.player = freshPlayer();
    state.bullets = [];
    state.enemies = [];
    state.shards = [];
    state.powerups = [];
    state.particles = [];
    state.floaters = [];
    state.spawnQueue = [];
    state.spawnTimer = 0;
    state.betweenWaves = 0;
    startWave(1);
  }

  function waveSpeedScale() {
    return 1 + WAVE.speedScale * (state.wave - 1);
  }

  function pickEnemyKind() {
    const roll = rng();
    const wave = state.wave;
    if (wave >= 3 && roll < 0.22) return 'splitter';
    if (wave >= 2 && roll < 0.5) return 'dasher';
    return 'drifter';
  }

  function startWave(number) {
    state.wave = number;
    const budget = WAVE.baseBudget + WAVE.perWave * (number - 1);
    state.spawnQueue = [];
    for (let i = 0; i < budget; i += 1) state.spawnQueue.push(pickEnemyKind());
    state.spawnTimer = 0.6;
    state.banner = `WAVE ${number}`;
    state.bannerTimer = 2.0;
  }

  function spawnEnemy(kind) {
    const spec = ENEMY[kind];
    const point = spawnPoint(rng, spec.radius + 8);
    state.enemies.push({
      kind,
      x: point.x,
      y: point.y,
      vx: 0,
      vy: 0,
      radius: spec.radius,
      hp: spec.hp,
      speed: spec.speed * waveSpeedScale() * range(rng, 0.9, 1.15),
      score: spec.score,
      color: spec.color,
      angle: rng() * TWO_PI,
      spin: range(rng, -2.4, 2.4),
      windup: 0,
      lunging: 0,
      lungeX: 0,
      lungeY: 0,
      flash: 0,
      wobble: rng() * TWO_PI,
    });
  }

  function burst(x, y, color, count, speed) {
    for (let i = 0; i < count; i += 1) {
      const angle = rng() * TWO_PI;
      const velocity = range(rng, speed * 0.3, speed);
      state.particles.push({
        x, y,
        vx: Math.cos(angle) * velocity,
        vy: Math.sin(angle) * velocity,
        life: range(rng, 0.3, 0.7),
        maxLife: 0.7,
        radius: range(rng, 1.5, 3.5),
        color,
      });
    }
  }

  function floater(x, y, text, color) {
    state.floaters.push({ x, y, text, color, life: 1.0 });
  }

  function dropShard(x, y) {
    state.shards.push({
      x, y,
      vx: range(rng, -30, 30),
      vy: range(rng, -30, 30),
      life: SHARD.lifeSeconds,
      value: SHARD.value,
      phase: rng() * TWO_PI,
    });
  }

  function maybeDropPowerup(x, y) {
    if (rng() >= POWERUP.dropChance) return;
    state.powerups.push({
      x, y,
      kind: pick(rng, ['rapid', 'spread', 'shield']),
      life: 10,
      phase: rng() * TWO_PI,
    });
  }

  function killEnemy(enemy, index) {
    state.enemies.splice(index, 1);
    state.score += enemy.score;
    floater(enemy.x, enemy.y, `+${enemy.score}`, enemy.color);
    burst(enemy.x, enemy.y, enemy.color, enemy.kind === 'mini' ? 8 : 16, 180);
    const shardCount = enemy.kind === 'splitter' ? 3 : enemy.kind === 'mini' ? 1 : 2;
    for (let i = 0; i < shardCount; i += 1) dropShard(enemy.x, enemy.y);
    maybeDropPowerup(enemy.x, enemy.y);
    if (enemy.kind === 'splitter') {
      for (let i = 0; i < 2; i += 1) {
        state.enemies.push({
          kind: 'mini',
          x: enemy.x + (i === 0 ? -12 : 12),
          y: enemy.y,
          vx: 0, vy: 0,
          radius: ENEMY.mini.radius,
          hp: 1,
          speed: ENEMY.mini.speed * waveSpeedScale(),
          score: ENEMY.mini.score,
          color: ENEMY.mini.color,
          angle: rng() * TWO_PI,
          spin: range(rng, -3, 3),
          windup: 0, lunging: 0, lungeX: 0, lungeY: 0,
          flash: 0,
          wobble: rng() * TWO_PI,
        });
      }
    }
  }

  function hurtPlayer() {
    const player = state.player;
    if (player.shield) {
      player.shield = false;
      player.invuln = 1.2;
      burst(player.x, player.y, '#7fd4ff', 18, 220);
      floater(player.x, player.y - 24, 'SHIELD DOWN', '#7fd4ff');
      return EVENT_HIT;
    }
    state.lives -= 1;
    state.combo = 0;
    state.multiplier = 1;
    state.comboTimer = 0;
    state.shake = 10;
    burst(player.x, player.y, COLORS.accent, 26, 260);
    player.alive = false;
    player.respawnTimer = PLAYER.respawnSeconds;
    if (state.lives <= 0) return EVENT_HIT | EVENT_OVER;
    return EVENT_HIT;
  }

  function updatePlayer(dt, input) {
    const player = state.player;
    if (!player.alive) {
      player.respawnTimer -= dt;
      if (player.respawnTimer <= 0 && state.lives > 0) {
        const fresh = freshPlayer();
        fresh.x = VIEW.width / 2;
        fresh.y = VIEW.height / 2;
        state.player = fresh;
      }
      return 0;
    }
    let events = 0;
    const mx = input.moveX();
    const my = input.moveY();
    const moving = mx !== 0 || my !== 0;
    const length = Math.hypot(mx, my) || 1;
    if (moving) {
      player.vx += (mx / length) * PLAYER.accel * dt;
      player.vy += (my / length) * PLAYER.accel * dt;
    }
    player.vx *= Math.pow(PLAYER.drag, dt * 60);
    player.vy *= Math.pow(PLAYER.drag, dt * 60);
    const speed = Math.hypot(player.vx, player.vy);
    if (speed > PLAYER.maxSpeed) {
      player.vx = (player.vx / speed) * PLAYER.maxSpeed;
      player.vy = (player.vy / speed) * PLAYER.maxSpeed;
    }
    player.x = clamp(player.x + player.vx * dt, player.radius, VIEW.width - player.radius);
    player.y = clamp(player.y + player.vy * dt, player.radius, VIEW.height - player.radius);
    if (input.mouse.inside) player.angle = angleTo(player.x, player.y, input.mouse.x, input.mouse.y);
    if (player.invuln > 0) player.invuln -= dt;
    if (player.rapidTimer > 0) player.rapidTimer -= dt;
    if (player.spreadTimer > 0) player.spreadTimer -= dt;
    player.fireTimer -= dt;
    if (input.firing() && player.fireTimer <= 0) {
      const interval = player.rapidTimer > 0 ? PLAYER.fireInterval / 2 : PLAYER.fireInterval;
      player.fireTimer = interval;
      const angles = player.spreadTimer > 0
        ? [player.angle - 0.18, player.angle, player.angle + 0.18]
        : [player.angle];
      for (const a of angles) {
        state.bullets.push({
          x: player.x + Math.cos(a) * (player.radius + 6),
          y: player.y + Math.sin(a) * (player.radius + 6),
          vx: Math.cos(a) * PLAYER.bulletSpeed,
          vy: Math.sin(a) * PLAYER.bulletSpeed,
          radius: PLAYER.bulletRadius,
          life: 1.1,
        });
      }
      events |= EVENT_SHOOT;
    }
    return events;
  }

  function updateBullets(dt) {
    for (let i = state.bullets.length - 1; i >= 0; i -= 1) {
      const bullet = state.bullets[i];
      bullet.x += bullet.vx * dt;
      bullet.y += bullet.vy * dt;
      bullet.life -= dt;
      if (bullet.life <= 0 || bullet.x < -20 || bullet.x > VIEW.width + 20 || bullet.y < -20 || bullet.y > VIEW.height + 20) {
        state.bullets.splice(i, 1);
      }
    }
  }

  function updateEnemies(dt) {
    const player = state.player;
    let kills = 0;
    for (let i = state.enemies.length - 1; i >= 0; i -= 1) {
      const enemy = state.enemies[i];
      if (enemy.flash > 0) enemy.flash -= dt;
      enemy.wobble += dt * 3;
      const dx = player.x - enemy.x;
      const dy = player.y - enemy.y;
      const dist = Math.hypot(dx, dy) || 1;
      if (enemy.kind === 'dasher') {
        // Dashers face the ship the whole time, so the arrowhead telegraphs
        // where the lunge is going; they only spin while idle on the title screen.
        enemy.angle = angleTo(enemy.x, enemy.y, player.x, player.y);
        if (enemy.lunging > 0) {
          enemy.lunging -= dt;
          enemy.x += enemy.lungeX * dt;
          enemy.y += enemy.lungeY * dt;
        } else if (enemy.windup > 0) {
          enemy.windup -= dt;
          if (enemy.windup <= 0) {
            enemy.lunging = 0.45;
            enemy.lungeX = (dx / dist) * ENEMY.dasher.lungeSpeed;
            enemy.lungeY = (dy / dist) * ENEMY.dasher.lungeSpeed;
          }
        } else {
          enemy.x += (dx / dist) * enemy.speed * dt;
          enemy.y += (dy / dist) * enemy.speed * dt;
          if (dist < 190 && player.alive) enemy.windup = ENEMY.dasher.windupSeconds;
        }
      } else {
        const wobble = Math.sin(enemy.wobble) * 0.35;
        const nx = dx / dist;
        const ny = dy / dist;
        const px = -ny * wobble;
        const py = nx * wobble;
        enemy.x += (nx + px) * enemy.speed * dt;
        enemy.y += (ny + py) * enemy.speed * dt;
      }
      if (enemy.kind !== 'dasher') enemy.angle += enemy.spin * dt;
      // Bullets vs this enemy.
      let dead = false;
      for (let b = state.bullets.length - 1; b >= 0; b -= 1) {
        const bullet = state.bullets[b];
        const rr = enemy.radius + bullet.radius;
        if (distanceSquared(bullet.x, bullet.y, enemy.x, enemy.y) < rr * rr) {
          state.bullets.splice(b, 1);
          enemy.hp -= 1;
          enemy.flash = 0.08;
          if (enemy.hp <= 0) {
            killEnemy(enemy, i);
            kills += 1;
            dead = true;
          }
          break;
        }
      }
      if (dead) continue;
      // Enemy vs player.
      if (player.alive && player.invuln <= 0) {
        const rr = enemy.radius + player.radius - 2;
        if (distanceSquared(enemy.x, enemy.y, player.x, player.y) < rr * rr) {
          return { hit: true, kills };
        }
      }
    }
    return { hit: false, kills };
  }

  function updateShards(dt) {
    const player = state.player;
    for (let i = state.shards.length - 1; i >= 0; i -= 1) {
      const shard = state.shards[i];
      shard.life -= dt;
      shard.phase += dt * 4;
      if (shard.life <= 0) {
        state.shards.splice(i, 1);
        continue;
      }
      if (player.alive) {
        const d2 = distanceSquared(shard.x, shard.y, player.x, player.y);
        if (d2 < SHARD.magnetRadius * SHARD.magnetRadius) {
          const d = Math.sqrt(d2) || 1;
          const pull = 420 * dt;
          shard.x += ((player.x - shard.x) / d) * pull;
          shard.y += ((player.y - shard.y) / d) * pull;
        }
        if (d2 < SHARD.pickupRadius * SHARD.pickupRadius) {
          state.shards.splice(i, 1);
          state.combo += 1;
          state.comboTimer = SHARD.comboWindow;
          state.multiplier = Math.min(SHARD.maxMultiplier, 1 + Math.floor(state.combo / SHARD.comboStep));
          const gained = shard.value * state.multiplier;
          state.score += gained;
          floater(player.x, player.y - 26, `+${gained}`, COLORS.accent);
          return { shard: true };
        }
      }
    }
    return { shard: false };
  }

  function updatePowerups(dt) {
    const player = state.player;
    for (let i = state.powerups.length - 1; i >= 0; i -= 1) {
      const power = state.powerups[i];
      power.life -= dt;
      power.phase += dt * 3;
      if (power.life <= 0) {
        state.powerups.splice(i, 1);
        continue;
      }
      if (player.alive) {
        const rr = POWERUP.radius + player.radius;
        if (distanceSquared(power.x, power.y, player.x, player.y) < rr * rr) {
          state.powerups.splice(i, 1);
          if (power.kind === 'rapid') player.rapidTimer = POWERUP.duration;
          else if (power.kind === 'spread') player.spreadTimer = POWERUP.duration;
          else player.shield = true;
          floater(player.x, player.y - 26, power.kind.toUpperCase() + '!', '#7fd4ff');
          return true;
        }
      }
    }
    return false;
  }

  function updateParticles(dt) {
    for (let i = state.particles.length - 1; i >= 0; i -= 1) {
      const p = state.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.96;
      p.vy *= 0.96;
      p.life -= dt;
      if (p.life <= 0) state.particles.splice(i, 1);
    }
    for (let i = state.floaters.length - 1; i >= 0; i -= 1) {
      const f = state.floaters[i];
      f.y -= 34 * dt;
      f.life -= dt;
      if (f.life <= 0) state.floaters.splice(i, 1);
    }
  }

  function step(dt, input) {
    let events = 0;
    state.time += dt;
    if (state.bannerTimer > 0) state.bannerTimer -= dt;
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 30);
    if (state.comboTimer > 0) {
      state.comboTimer -= dt;
      if (state.comboTimer <= 0) {
        state.combo = 0;
        state.multiplier = 1;
      }
    }

    // Spawning for the current wave.
    if (state.spawnQueue.length > 0) {
      state.spawnTimer -= dt;
      if (state.spawnTimer <= 0) {
        const kind = state.spawnQueue.shift();
        spawnEnemy(kind);
        const interval = Math.max(
          WAVE.spawnIntervalMin,
          WAVE.spawnIntervalStart - 0.06 * (state.wave - 1),
        );
        state.spawnTimer = interval * range(rng, 0.8, 1.2);
      }
    } else if (state.enemies.length === 0) {
      // Wave cleared: bonus, then the next wave.
      if (state.betweenWaves === 0) {
        const bonus = WAVE.clearBonus * state.wave;
        state.score += bonus;
        floater(VIEW.width / 2, VIEW.height / 2 - 40, `WAVE CLEAR +${bonus}`, COLORS.accent);
        events |= EVENT_WAVE_CLEAR;
        state.betweenWaves = 2.2;
      }
      state.betweenWaves -= dt;
      if (state.betweenWaves <= 0) startWave(state.wave + 1);
    }

    events |= updatePlayer(dt, input);
    updateBullets(dt);
    const enemyResult = updateEnemies(dt);
    if (enemyResult.kills > 0) events |= EVENT_KILL;
    if (enemyResult.hit) {
      events |= hurtPlayer();
      if (events & EVENT_OVER) return events;
    }
    if (updateShards(dt).shard) events |= EVENT_SHARD;
    if (updatePowerups(dt)) events |= EVENT_POWERUP;
    updateParticles(dt);
    return events;
  }

  function idleStep(dt) {
    // Title-screen backdrop: motes drift across the field, nothing scores.
    state.time += dt;
    if (state.enemies.length < 7 && rng() < dt * 1.2) {
      spawnEnemy(pick(rng, ['drifter', 'dasher', 'splitter']));
    }
    for (const enemy of state.enemies) {
      enemy.x += Math.cos(enemy.angle) * 24 * dt;
      enemy.y += Math.sin(enemy.angle) * 24 * dt;
      enemy.angle += enemy.spin * dt * 0.4;
      if (enemy.x < -30) enemy.x = VIEW.width + 30;
      if (enemy.x > VIEW.width + 30) enemy.x = -30;
      if (enemy.y < -30) enemy.y = VIEW.height + 30;
      if (enemy.y > VIEW.height + 30) enemy.y = -30;
    }
    updateParticles(dt);
  }

  reset();
  return { state, reset, step, idleStep, startWave };
}
