// Ember Drift — the screenshot scenes behind ?shot=start|play|end. Each one
// plays the real rules forward from a fresh world for a fixed number of
// steps, steered by a simple autopilot (drift toward the nearest shard,
// keep a gap from the nearest mote, fire at the closest enemy), so the
// frame is what a short game really looks like and the same seed always
// gives the same frame.

import { VIEW } from './config.js';
import { EVENT_OVER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const STEP = 1 / 60;
const START_SECONDS = 4;
const PLAY_SECONDS = 24;
const END_LIMIT_SECONDS = 600;

/**
 * A stand-in for the player's input: it moves toward the nearest shard when
 * one is close, otherwise keeps its distance from the nearest mote, and
 * fires whenever an enemy is roughly ahead of the ship. With `careless`
 * set it never fires and wanders toward the middle, so the end scene's
 * pilot is caught out the way a hurried player is.
 */
function autopilotInput(state, careless) {
  const player = state.player;
  let mx = 0;
  let my = 0;
  let nearestShard = null;
  let nearestShardD2 = Infinity;
  for (const shard of state.shards) {
    const d2 = (shard.x - player.x) ** 2 + (shard.y - player.y) ** 2;
    if (d2 < nearestShardD2) {
      nearestShardD2 = d2;
      nearestShard = shard;
    }
  }
  let nearestEnemy = null;
  let nearestEnemyD2 = Infinity;
  for (const enemy of state.enemies) {
    const d2 = (enemy.x - player.x) ** 2 + (enemy.y - player.y) ** 2;
    if (d2 < nearestEnemyD2) {
      nearestEnemyD2 = d2;
      nearestEnemy = enemy;
    }
  }
  let target = null;
  if (careless) {
    target = { x: VIEW.width / 2, y: VIEW.height / 2 };
  } else if (nearestShard && nearestShardD2 < 200 * 200) target = nearestShard;
  else if (nearestEnemy && nearestEnemyD2 < 170 * 170) {
    // Back away from the closest mote instead of ramming it.
    target = {
      x: player.x - (nearestEnemy.x - player.x),
      y: player.y - (nearestEnemy.y - player.y),
    };
  } else {
    target = { x: VIEW.width / 2, y: VIEW.height / 2 };
  }
  if (target.x > player.x + 12) mx = 1;
  else if (target.x < player.x - 12) mx = -1;
  if (target.y > player.y + 12) my = 1;
  else if (target.y < player.y - 12) my = -1;
  const mouse = { x: player.x, y: player.y, down: false, inside: true };
  if (!careless && nearestEnemy) {
    mouse.x = nearestEnemy.x;
    mouse.y = nearestEnemy.y;
    mouse.down = true;
  }
  return {
    mouse,
    moveX: () => mx,
    moveY: () => my,
    firing: () => mouse.down,
    wasPressed: () => false,
    anyPressed: () => false,
    endFrame: () => {},
  };
}

/** Run the world forward for `seconds`, steered by the autopilot. */
function playFor(world, seconds, careless) {
  let events = 0;
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    events = world.step(STEP, autopilotInput(world.state, careless));
    if (events & EVENT_OVER) break;
  }
  return events;
}

/**
 * Set `world` to the named scene (start, play or end; any other name is
 * start) and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'end') {
    for (let i = 0; i < Math.floor(START_SECONDS / STEP); i += 1) {
      world.idleStep(STEP);
    }
    return { screen: SCREEN_TITLE, best: 0 };
  }
  const limit = name === 'end' ? END_LIMIT_SECONDS : PLAY_SECONDS;
  if (name === 'end') {
    // Play well first so the final score is a real one, then stop firing and
    // drift carelessly until the motes catch the ship three times.
    playFor(world, 18, false);
  }
  playFor(world, limit, name === 'end');
  const over = world.state.lives <= 0;
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
}
