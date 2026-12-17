// Game controller support (Gamepad API). Xbox / PlayStation / Switch Pro over Bluetooth or USB,
// in Safari/WKWebView (macOS GameController framework) and Chromium.
//
// Feeds the SAME logical buttons the keyboard does (input.js merges our output into `held`), so every
// scene, edge detection and menu key-repeat work unchanged. Mapping ("standard" layout, by POSITION):
//   d-pad / left stick ........ up down left right   (radial deadzone + hysteresis: no drift, no flicker)
//   bottom face  (A / Cross) .. a     = Z  confirm / talk
//   right face   (B / Circle) . b     = X  cancel
//   top face (Y / Triangle), Start/Options ............ menu = C
//   left face (X / Square), Back/Select/Share/View .... map  = M
//   any shoulder or trigger, or the left stick pushed to its rim ... run = Shift
// Nintendo pads follow the same POSITIONS (bottom face confirms; on a Switch Pro that button is labelled B).
//
// Cost: nothing at all until a pad connects (browsers only expose a pad after one of its buttons is
// pressed, then fire `gamepadconnected`). While one is connected, getGamepads() runs at most once per frame.
//
// Public API (also for UI that wants controller glyphs):
//   pollGamepads(out) -> bool    input.js only: sets out[button]=true for held buttons; true = a new press this poll
//   padStyle()        -> 'xbox' | 'playstation' | 'nintendo' | 'generic' | null (null = no pad connected)
//   padGlyphs()       -> {move, a, b, menu, map, run} labels for the connected pad, or null
//   padCount()        -> number of connected pads
//   lastDevice()      -> 'keyboard' | 'pad' | 'touch' | null  (most recently used input)
//   onPadChange(fn)   -> fn({connected, style, id}) on connect/disconnect;  returns an unsubscribe function
//   onDeviceChange(fn)-> fn(device) when lastDevice() changes;               returns an unsubscribe function
//   noteDevice(kind)  -> record input use (touch.js calls this)

const STICK_ON = 0.5, STICK_OFF = 0.32;      // radial deadzone with hysteresis (stick magnitude 0..1)
const AXIS_ON = 0.42, AXIS_OFF = 0.3;        // per-axis share of the push needed for that direction (8-way)
const RUN_ON = 0.92, RUN_OFF = 0.82;         // "stick held far" = run
const TRIGGER = 0.4;                         // analog trigger threshold
const POLL_GAP_MS = 5;                       // updateInput can run twice in one rAF; read the pad once

const pads = new Map();                      // gamepad.index -> { id, style, stick: {on, h, v, far}, prev: {} }
let focused = true;
let lastPoll = -1e9, cache = {};
let device = null;
const padListeners = new Set(), deviceListeners = new Set();

const hasApi = typeof navigator !== 'undefined' && typeof navigator.getGamepads === 'function';

export function styleOf(id = '') {
  const s = String(id).toLowerCase();
  if (/xbox|xinput|microsoft|vendor: ?045e|\b045e-/.test(s)) return 'xbox';
  if (/playstation|dualshock|dualsense|sony|vendor: ?054c|\b054c-|^wireless controller/.test(s)) return 'playstation';
  if (/nintendo|switch|pro controller|joy-?con|vendor: ?057e|\b057e-/.test(s)) return 'nintendo';
  return 'generic';
}

const GLYPHS = {
  xbox:        { move: 'D-pad', a: 'A', b: 'B', menu: 'Y', map: 'X', run: 'LB' },
  // the bitmap font has '×' but (as of writing) no ○ △ □; UI may substitute 'O' / '^' / '#'
  playstation: { move: 'D-pad', a: '×', b: '○', menu: '△', map: '□', run: 'L1' },
  // Switch Pro by position: bottom face (labelled B) confirms, right face (labelled A) cancels
  nintendo:    { move: 'D-pad', a: 'B', b: 'A', menu: 'X', map: 'Y', run: 'L' },
  generic:     { move: 'D-pad', a: 'A', b: 'B', menu: 'Y', map: 'X', run: 'LB' },
};

function emitPad(id) {
  const info = { connected: pads.size > 0, style: padStyle(), id: id || null };
  for (const fn of padListeners) { try { fn(info); } catch (e) { console.error('onPadChange listener failed', e); } }
}

export function noteDevice(kind) {
  if (device === kind) return;
  device = kind;
  for (const fn of deviceListeners) { try { fn(kind); } catch (e) { console.error('onDeviceChange listener failed', e); } }
}

function addPad(gp) {
  if (!gp || pads.has(gp.index)) return;
  pads.set(gp.index, { id: gp.id || '', style: styleOf(gp.id), stick: { on: false, h: 0, v: 0, far: false }, prev: {} });
  focused = true;               // a connect event only reaches the focused page
  lastPoll = -1e9;
  emitPad(gp.id);
}
function removePad(gp) {
  if (!gp || !pads.has(gp.index)) return;
  pads.delete(gp.index);
  cache = {}; lastPoll = -1e9;
  if (!pads.size && device === 'pad') noteDevice(null);
  emitPad(gp.id);
}

if (hasApi) {
  window.addEventListener('gamepadconnected', e => addPad(e.gamepad));
  window.addEventListener('gamepaddisconnected', e => removePad(e.gamepad));
  // Pads frozen while the window is in the background must not keep walking the hero.
  window.addEventListener('blur', () => { focused = false; cache = {}; });
  window.addEventListener('focus', () => { focused = true; lastPoll = -1e9; });
  // A pad the page could already see before this module loaded (e.g. a hot reload): one call, not per frame.
  try { for (const gp of navigator.getGamepads() || []) if (gp && gp.connected !== false) addPad(gp); } catch {}
}
if (typeof window !== 'undefined') {
  window.addEventListener('keydown', () => noteDevice('keyboard'), { capture: true, passive: true });
}

// Left stick -> 8-way direction. Radial deadzone (on/off hysteresis) kills drift; per-axis hysteresis
// keeps a diagonal-ish push from flickering between "right" and "up-right".
function readStick(st, x, y) {
  x = Number.isFinite(x) ? x : 0; y = Number.isFinite(y) ? y : 0;
  const m = Math.min(1, Math.hypot(x, y));
  st.on = st.on ? m > STICK_OFF : m > STICK_ON;
  if (!st.on) { st.h = 0; st.v = 0; st.far = false; return; }
  const nx = x / (m || 1), ny = y / (m || 1);
  const h = Math.abs(nx) > (st.h ? AXIS_OFF : AXIS_ON) ? Math.sign(nx) : 0;
  const v = Math.abs(ny) > (st.v ? AXIS_OFF : AXIS_ON) ? Math.sign(ny) : 0;
  // never let both components drop out while the stick is clearly pushed
  if (!h && !v) { if (Math.abs(nx) >= Math.abs(ny)) st.h = Math.sign(nx); else st.v = Math.sign(ny); }
  else { st.h = h; st.v = v; }
  st.far = st.far ? m > RUN_OFF : m > RUN_ON;
}

function readPad(gp, p, out) {
  const B = gp.buttons || [], ax = gp.axes || [];
  const on = i => { const b = B[i]; return !!b && (b.pressed || b.value > 0.5); };
  const trig = i => { const b = B[i]; return !!b && (b.pressed || b.value > TRIGGER); };
  readStick(p.stick, ax[0], ax[1]);
  const st = p.stick;
  const now = {
    up: on(12) || st.v < 0, down: on(13) || st.v > 0,
    left: on(14) || st.h < 0, right: on(15) || st.h > 0,
    a: on(0), b: on(1),
    menu: on(3) || on(9),
    map: on(2) || on(8),
    run: trig(4) || trig(5) || trig(6) || trig(7) || st.far,
  };
  let fresh = false;
  for (const k in now) {
    if (now[k]) { out[k] = true; if (!p.prev[k]) fresh = true; }
    p.prev[k] = now[k];
  }
  return fresh;
}

export function pollGamepads(out) {
  if (!pads.size) return false;                       // the common case: no pad -> no work at all
  if (!focused) {                                     // backgrounded: ignore the (possibly frozen) pad until
    if (!document.hasFocus?.()) return false;         // the window has focus again, even if no 'focus' event came
    focused = true;
  }
  const t = performance.now();
  if (t - lastPoll < POLL_GAP_MS) { Object.assign(out, cache); return false; }
  lastPoll = t;
  let list;
  try { list = navigator.getGamepads() || []; } catch { list = []; }
  const next = {};
  let fresh = false;
  for (const gp of list) {
    if (!gp || gp.connected === false) continue;
    let p = pads.get(gp.index);
    if (!p) { addPad(gp); p = pads.get(gp.index); }   // Safari can list a pad before its connect event
    if (readPad(gp, p, next)) fresh = true;
  }
  cache = next;
  Object.assign(out, next);
  if (fresh) noteDevice('pad');
  return fresh;
}

export function padCount() { return pads.size; }
export function padStyle() {
  if (!pads.size) return null;
  let best = null;
  for (const p of pads.values()) if (!best || (best === 'generic' && p.style !== 'generic')) best = p.style;
  return best;
}
export function padGlyphs() { const s = padStyle(); return s ? { ...GLYPHS[s] } : null; }
export function lastDevice() { return device; }
export function onPadChange(fn) { padListeners.add(fn); return () => padListeners.delete(fn); }
export function onDeviceChange(fn) { deviceListeners.add(fn); return () => deviceListeners.delete(fn); }
