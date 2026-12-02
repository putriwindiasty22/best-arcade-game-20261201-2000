// Ember Drift — boot and the one loop: input is read every frame, the world
// advances in real-time steps, and the renderer paints what is there. The
// game moves between four screens: title, play, paused and game over.
//
// ?seed=N fixes the random stream. ?shot=start|play|end (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { PLAYER } from './config.js';
import { makeRng } from './random.js';
import { createWorld, EVENT_HIT, EVENT_KILL, EVENT_OVER, EVENT_POWERUP, EVENT_SHARD, EVENT_SHOOT, EVENT_WAVE_CLEAR } from './world.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;
const BEST_KEY = 'ember-drift.best';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(makeRng(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let last = performance.now();

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    audio.unlock();
    audio.start();
    world.reset();
    screen = SCREEN_PLAY;
    announce(`Playing. ${PLAYER.lives} lives. Wave 1.`);
  }

  function endGame() {
    screen = SCREEN_OVER;
    audio.gameOver();
    if (world.state.score > best) {
      best = world.state.score;
      saveBest(best);
    }
    announce(`Game over. Final score ${world.state.score}. Best ${best}.`);
  }

  function handleKeys() {
    if (input.wasPressed('KeyM')) {
      const muted = audio.toggleMute();
      announce(muted ? 'Sound off.' : 'Sound on.');
    }
    if (screen === SCREEN_TITLE || screen === SCREEN_OVER) {
      if (input.anyPressed(['Enter', 'Space']) || input.mouse.down) startGame();
    } else if (screen === SCREEN_PLAY) {
      if (input.anyPressed(['KeyP', 'Escape'])) {
        screen = SCREEN_PAUSED;
        announce('Paused.');
      }
    } else if (screen === SCREEN_PAUSED) {
      if (input.anyPressed(['KeyP', 'Escape', 'Enter', 'Space'])) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
    }
  }

  function playSounds(events) {
    if (events & EVENT_SHOOT) audio.shoot();
    if (events & EVENT_KILL) audio.explosion();
    if (events & EVENT_SHARD) audio.shard();
    if (events & EVENT_POWERUP) audio.powerup();
    if (events & EVENT_WAVE_CLEAR) audio.waveClear();
    if (events & EVENT_HIT) audio.hurt();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleKeys();
    if (screen === SCREEN_TITLE) {
      world.idleStep(dt);
    } else if (screen === SCREEN_PLAY) {
      const events = world.step(dt, input);
      playSounds(events);
      if (events & EVENT_OVER) endGame();
      else if (events & EVENT_HIT) {
        announce(world.state.lives === 1 ? 'Hit. 1 life left.' : `Hit. ${world.state.lives} lives left.`);
      }
    }
    renderer.draw(world.state, screen, best);
    input.endFrame();
  }

  // Leaving the tab pauses a running game rather than letting motes hunt unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Ember Drift. Press Enter or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
