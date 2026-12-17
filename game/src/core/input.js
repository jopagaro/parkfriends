// Keyboard + gamepad input with edge detection and key-repeat for menus.
// Logical buttons: up down left right a b menu run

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

function pollPad() {
  padHeld = {};
  const pads = navigator.getGamepads ? navigator.getGamepads() : [];
  for (const p of pads) {
    if (!p) continue;
    const bt = i => p.buttons[i] && p.buttons[i].pressed;
    const ax = p.axes || [];
    if (bt(12) || ax[1] < -0.5) padHeld.up = true;
    if (bt(13) || ax[1] > 0.5) padHeld.down = true;
    if (bt(14) || ax[0] < -0.5) padHeld.left = true;
    if (bt(15) || ax[0] > 0.5) padHeld.right = true;
    if (bt(0)) padHeld.a = true;
    if (bt(1)) padHeld.b = true;
    if (bt(3) || bt(9)) padHeld.menu = true;
    if (bt(2) || bt(5) || bt(7)) padHeld.run = true;
    if (bt(8)) padHeld.map = true;
  }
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
