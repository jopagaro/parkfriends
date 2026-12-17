// Keyboard + gamepad input with edge detection and key-repeat for menus.
// Logical buttons: up down left right a b menu run
import { pollGamepads } from './gamepad.js';
import { pollTouch } from './touch.js';

const KEYMAP = {
  ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
  KeyZ: 'a', Space: 'a', Enter: 'a', KeyE: 'a',
  KeyX: 'b', Escape: 'b', Backspace: 'b', KeyQ: 'b',
  KeyC: 'menu', Tab: 'menu', KeyM: 'map',
  ShiftLeft: 'run', ShiftRight: 'run',
  Backquote: 'debug', F2: 'debug',
};
const BUTTONS = ['up', 'down', 'left', 'right', 'a', 'b', 'menu', 'map', 'run', 'debug'];

const held = {}, prev = {}, keyDown = {};
let padHeld = {};
const repeatT = {};
export const input = {
  anyPressed: false,
  lastKey: null,
  typed: [], // raw key events for debug console
};

window.addEventListener('keydown', e => {
  const b = KEYMAP[e.code];
  if (b) { keyDown[b] = true; e.preventDefault(); }
  input.typed.push(e.key);
  input.firstGesture?.();
});
window.addEventListener('keyup', e => {
  const b = KEYMAP[e.code];
  if (b) { keyDown[b] = false; e.preventDefault(); }
});
window.addEventListener('blur', () => { for (const k in keyDown) keyDown[k] = false; });
window.addEventListener('pointerdown', () => input.firstGesture?.());

// Controller (src/core/gamepad.js) and on-screen touch buttons (src/core/touch.js) feed the same logical
// buttons as the keyboard. Both cost nothing while no pad is connected / the touch overlay is hidden.
function pollPad() {
  padHeld = {};
  if (pollGamepads(padHeld)) input.firstGesture?.();   // a pad press starts audio too (the Mac app allows it)
  pollTouch(padHeld);
}

export function updateInput(dt) {
  pollPad();
  input.anyPressed = false;
  for (const b of BUTTONS) {
    prev[b] = held[b];
    held[b] = !!(keyDown[b] || padHeld[b]);
    if (held[b] && !prev[b]) { input.anyPressed = true; repeatT[b] = 0; }
    if (held[b]) repeatT[b] = (repeatT[b] || 0) + dt;
  }
}

export const btn = b => !!held[b];
export const pressed = b => !!held[b] && !prev[b];
export const released = b => !held[b] && !!prev[b];
// pressed, or auto-repeating while held (menus)
export function repeat(b) {
  if (pressed(b)) return true;
  if (!held[b]) return false;
  const t = repeatT[b];
  if (t < 0.32) return false;
  const step = 0.075;
  return Math.floor((t - 0.32) / step) !== Math.floor((t - 0.32 - 1 / 60) / step);
}
export function dirVector() {
  let x = 0, y = 0;
  if (held.left) x -= 1; if (held.right) x += 1;
  if (held.up) y -= 1; if (held.down) y += 1;
  return { x, y };
}
export function clearInput() {
  for (const b of BUTTONS) { prev[b] = true; held[b] = held[b]; }
}
