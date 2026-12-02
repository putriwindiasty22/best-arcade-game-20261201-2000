// Ember Drift — keyboard and mouse input. The ship moves with WASD or the
// arrow keys, aims at the mouse pointer, and fires while the mouse button
// or Space is held. Every key the game cares about is tracked by code, so
// holding several at once just works.

import { KEYS } from './config.js';

export function createInput(canvas) {
  const held = new Set();
  const pressed = new Set();
  // Aim at the middle of the field until the mouse first moves, so the ship
  // points somewhere sensible on a keyboard-only start.
  const mouse = { x: 480, y: 300, down: false, inside: false };

  function codeOf(event) {
    return event.code;
  }

  function onKeyDown(event) {
    if (event.repeat) return;
    held.add(codeOf(event));
    pressed.add(codeOf(event));
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
      event.preventDefault();
    }
  }

  function onKeyUp(event) {
    held.delete(codeOf(event));
  }

  function updateMouse(event) {
    const rect = canvas.getBoundingClientRect();
    mouse.x = (event.clientX - rect.left) * (canvas.width / rect.width);
    mouse.y = (event.clientY - rect.top) * (canvas.height / rect.height);
    mouse.inside = true;
  }

  function onMouseMove(event) {
    updateMouse(event);
  }

  function onMouseDown(event) {
    updateMouse(event);
    mouse.down = true;
  }

  function onMouseUp() {
    mouse.down = false;
  }

  function onBlur() {
    held.clear();
    mouse.down = false;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);
  // A right-click should never open a menu over the game.
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  function axis(negatives, positives) {
    let value = 0;
    if (negatives.some((key) => held.has(key))) value -= 1;
    if (positives.some((key) => held.has(key))) value += 1;
    return value;
  }

  return {
    mouse,
    moveX() {
      return axis(KEYS.left, KEYS.right);
    },
    moveY() {
      return axis(KEYS.up, KEYS.down);
    },
    firing() {
      return mouse.down || held.has('Space');
    },
    wasPressed(code) {
      return pressed.has(code);
    },
    anyPressed(codes) {
      return codes.some((code) => pressed.has(code));
    },
    endFrame() {
      pressed.clear();
    },
  };
}
