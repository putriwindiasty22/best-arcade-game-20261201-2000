// Ember Drift — drawing only: the world's state and the current screen in,
// pixels out. The 960x600 playfield is scaled to fit the window and
// centred, the margin filled with the backdrop colour. Canvas-drawn art:
// a glowing lantern-ship, ember motes, shards and starfield — no images.

import { COLORS, PLAYER, VIEW } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
const TWO_PI = Math.PI * 2;

function panelLines(title, lines, prompt) {
  return { title, lines, prompt };
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const fonts = new Map();

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / VIEW.width, height / VIEW.height);
    view.x = (width - VIEW.width * view.scale) / 2;
    view.y = (height - VIEW.height * view.scale) / 2;
  }

  function text(value, x, y, size, color, align, baseline) {
    const key = `${size}`;
    if (!fonts.has(key)) fonts.set(key, `bold ${size}px ${FONT}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align;
    context.textBaseline = baseline || 'alphabetic';
    context.fillText(value, x, y);
  }

  function circle(x, y, radius, color) {
    context.fillStyle = color;
    context.beginPath();
    context.arc(x, y, radius, 0, TWO_PI);
    context.fill();
  }

  function drawStars(state) {
    for (const star of state.stars) {
      const twinkle = 0.45 + 0.55 * Math.abs(Math.sin(state.time * star.speed + star.phase));
      context.globalAlpha = twinkle * 0.8;
      circle(star.x, star.y, star.r, COLORS.star);
    }
    context.globalAlpha = 1;
  }

  function drawPlayer(state) {
    const player = state.player;
    if (!player.alive) return;
    if (player.invuln > 0 && Math.floor(player.invuln * 12) % 2 === 0) return;
    const x = player.x;
    const y = player.y;
    const angle = player.angle;
    // Engine flame, flickering behind the ship.
    const flame = 10 + Math.sin(state.time * 31) * 4;
    context.save();
    context.translate(x, y);
    context.rotate(angle);
    context.fillStyle = '#ff9f43';
    context.beginPath();
    context.moveTo(-PLAYER.radius, 5);
    context.lineTo(-PLAYER.radius - flame, 0);
    context.lineTo(-PLAYER.radius, -5);
    context.closePath();
    context.fill();
    // Lantern hull: a dart with a warm glowing core.
    context.fillStyle = '#ffd166';
    context.beginPath();
    context.moveTo(PLAYER.radius + 4, 0);
    context.lineTo(-PLAYER.radius, 10);
    context.lineTo(-PLAYER.radius + 5, 0);
    context.lineTo(-PLAYER.radius, -10);
    context.closePath();
    context.fill();
    context.fillStyle = '#fff3c4';
    circle(2, 0, 5, '#fff3c4');
    context.restore();
    if (player.shield) {
      context.strokeStyle = 'rgba(127, 212, 255, 0.8)';
      context.lineWidth = 2;
      context.beginPath();
      context.arc(x, y, PLAYER.radius + 8, 0, TWO_PI);
      context.stroke();
    }
  }

  function drawEnemy(enemy) {
    context.save();
    context.translate(enemy.x, enemy.y);
    if (enemy.flash > 0) {
      context.fillStyle = '#ffffff';
    } else {
      context.fillStyle = enemy.color;
    }
    if (enemy.kind === 'drifter') {
      // Spiked ember: a circle with eight thorns.
      context.beginPath();
      for (let i = 0; i < 8; i += 1) {
        const a = (i / 8) * TWO_PI;
        const r = i % 2 === 0 ? enemy.radius + 5 : enemy.radius - 2;
        const px = Math.cos(a) * r;
        const py = Math.sin(a) * r;
        if (i === 0) context.moveTo(px, py);
        else context.lineTo(px, py);
      }
      context.closePath();
      context.fill();
      circle(0, 0, enemy.radius * 0.45, 'rgba(0,0,0,0.35)');
    } else if (enemy.kind === 'dasher') {
      // Arrowhead that telegraphs its lunge by flashing white while winding up.
      context.rotate(enemy.angle);
      if (enemy.windup > 0) {
        context.fillStyle = '#ffffff';
        context.globalAlpha = 0.35 + 0.65 * Math.abs(Math.sin(enemy.windup * 20));
      }
      context.beginPath();
      context.moveTo(enemy.radius + 6, 0);
      context.lineTo(-enemy.radius, enemy.radius * 0.8);
      context.lineTo(-enemy.radius * 0.4, 0);
      context.lineTo(-enemy.radius, -enemy.radius * 0.8);
      context.closePath();
      context.fill();
      context.globalAlpha = 1;
    } else {
      // Splitter and mini: rotating hexagons, the splitter with a hollow core.
      context.rotate(enemy.angle);
      context.beginPath();
      for (let i = 0; i < 6; i += 1) {
        const a = (i / 6) * TWO_PI;
        const px = Math.cos(a) * enemy.radius;
        const py = Math.sin(a) * enemy.radius;
        if (i === 0) context.moveTo(px, py);
        else context.lineTo(px, py);
      }
      context.closePath();
      context.fill();
      if (enemy.kind === 'splitter') {
        context.fillStyle = 'rgba(10, 13, 31, 0.8)';
        context.beginPath();
        context.arc(0, 0, enemy.radius * 0.45, 0, TWO_PI);
        context.fill();
      }
    }
    context.restore();
  }

  function drawShard(shard) {
    const bob = Math.sin(shard.phase) * 2;
    const size = 6 + Math.sin(shard.phase * 0.5) * 1;
    context.save();
    context.translate(shard.x, shard.y + bob);
    context.rotate(shard.phase * 0.4);
    context.fillStyle = COLORS.accent;
    context.beginPath();
    context.moveTo(0, -size);
    context.lineTo(size * 0.7, 0);
    context.lineTo(0, size);
    context.lineTo(-size * 0.7, 0);
    context.closePath();
    context.fill();
    context.restore();
  }

  function drawPowerup(power) {
    const bob = Math.sin(power.phase) * 2;
    const label = power.kind === 'rapid' ? 'R' : power.kind === 'spread' ? 'S' : 'H';
    context.save();
    context.translate(power.x, power.y + bob);
    context.fillStyle = '#7fd4ff';
    context.beginPath();
    context.arc(0, 0, 13, 0, TWO_PI);
    context.fill();
    context.fillStyle = '#0a0d1f';
    text(label, 0, 5, 15, '#0a0d1f', 'center', 'middle');
    context.restore();
  }

  function drawField(state) {
    context.fillStyle = COLORS.background;
    context.fillRect(0, 0, VIEW.width, VIEW.height);
    drawStars(state);
    for (const shard of state.shards) drawShard(shard);
    for (const power of state.powerups) drawPowerup(power);
    for (const enemy of state.enemies) drawEnemy(enemy);
    for (const bullet of state.bullets) {
      circle(bullet.x, bullet.y, bullet.radius + 2, 'rgba(255, 209, 102, 0.35)');
      circle(bullet.x, bullet.y, bullet.radius, '#ffe9a8');
    }
    drawPlayer(state);
    for (const p of state.particles) {
      context.globalAlpha = Math.max(0, p.life / p.maxLife);
      circle(p.x, p.y, p.radius, p.color);
    }
    context.globalAlpha = 1;
    for (const f of state.floaters) {
      context.globalAlpha = Math.max(0, f.life);
      text(f.text, f.x, f.y, 15, f.color, 'center', 'middle');
    }
    context.globalAlpha = 1;
  }

  function drawHud(state) {
    // Score at the top centre, lives in the top-left corner, wave top-right.
    text(`SCORE ${state.score}`, VIEW.width / 2, 34, 26, COLORS.hud, 'center', 'top');
    // Lives in the top-left corner: one heart each, lost lives dimmed.
    text('LIVES', 18, 34, 16, COLORS.hudDim, 'left', 'top');
    for (let life = 0; life < PLAYER.lives; life += 1) {
      const color = life < state.lives ? COLORS.danger : 'rgba(139, 147, 184, 0.35)';
      text('♥', 18 + life * 26, 56, 22, color, 'left', 'top');
    }
    text(`WAVE ${state.wave}`, VIEW.width - 18, 34, 22, COLORS.hud, 'right', 'top');
    if (state.multiplier > 1) {
      text(`COMBO x${state.multiplier}`, VIEW.width / 2, 64, 17, COLORS.accent, 'center', 'top');
      const width = 120 * (state.comboTimer / 3);
      context.fillStyle = 'rgba(255, 209, 102, 0.35)';
      context.fillRect(VIEW.width / 2 - 60, 88, 120, 4);
      context.fillStyle = COLORS.accent;
      context.fillRect(VIEW.width / 2 - 60, 88, Math.max(0, width), 4);
    }
    const player = state.player;
    if (player.rapidTimer > 0) text('RAPID', 18, VIEW.height - 44, 15, '#7fd4ff', 'left', 'top');
    if (player.spreadTimer > 0) text('SPREAD', 18, VIEW.height - 22, 15, '#7fd4ff', 'left', 'top');
    if (player.shield) text('SHIELD', VIEW.width - 18, VIEW.height - 22, 15, '#7fd4ff', 'right', 'top');
  }

  function drawPanel(panel) {
    const width = 560;
    const height = 120 + panel.lines.length * 34;
    const x = (VIEW.width - width) / 2;
    const y = (VIEW.height - height) / 2;
    context.fillStyle = 'rgba(16, 20, 42, 0.92)';
    context.fillRect(x, y, width, height);
    context.strokeStyle = COLORS.accent;
    context.lineWidth = 2;
    context.strokeRect(x, y, width, height);
    text(panel.title, VIEW.width / 2, y + 62, 44, COLORS.hud, 'center', 'middle');
    for (let i = 0; i < panel.lines.length; i += 1) {
      text(panel.lines[i], VIEW.width / 2, y + 108 + i * 34, 20, COLORS.hudDim, 'center', 'middle');
    }
    text(panel.prompt, VIEW.width / 2, y + height - 26, 19, COLORS.accent, 'center', 'middle');
  }

  function draw(state, screen, best) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = COLORS.background;
    context.fillRect(0, 0, canvas.width, canvas.height);
    const shakeX = state.shake > 0 ? (Math.random() - 0.5) * state.shake : 0;
    const shakeY = state.shake > 0 ? (Math.random() - 0.5) * state.shake : 0;
    context.setTransform(view.scale, 0, 0, view.scale, view.x + shakeX * view.scale, view.y + shakeY * view.scale);
    drawField(state);
    if (screen === SCREEN_TITLE) {
      drawPanel(panelLines('EMBER DRIFT', [
        'Blast the ember motes. Gather their shards.',
        'Shards in a row raise your combo — up to x5.',
        'Move: WASD or arrows · Aim: mouse',
        'Fire: hold click or Space · Pause: P · Mute: M',
        `Best score: ${best}`,
      ], 'Click or press Enter to launch'));
      return;
    }
    drawHud(state);
    if (state.bannerTimer > 0 && screen === SCREEN_PLAY) {
      context.globalAlpha = Math.min(1, state.bannerTimer);
      text(state.banner, VIEW.width / 2, VIEW.height / 2 - 60, 46, COLORS.accent, 'center', 'middle');
      context.globalAlpha = 1;
    }
    if (screen === SCREEN_PAUSED) {
      drawPanel(panelLines('PAUSED', ['The motes will wait for you.'], 'Press P to resume'));
    } else if (screen === SCREEN_OVER) {
      drawPanel(panelLines('GAME OVER', [
        `Final score: ${state.score}`,
        `Best score: ${Math.max(best, state.score)}`,
        `You reached wave ${state.wave}`,
      ], 'Press Enter or click to drift again'));
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}
