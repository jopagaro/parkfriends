// On-screen touch controls for phones/tablets: a translucent d-pad plus A / B / MENU buttons in a DOM
// overlay above the canvas (the game's drawing cost is unchanged). Multi-touch via Pointer Events.
//
// Shown only on a touch device (pointer: coarse + touch points) after the player actually touches the
// screen; hidden again as soon as a keyboard or game controller is used, and back on the next touch.
// Never built on desktop or in the Mac app (ParkFriendsMac user agent). URL override: ?touch=1 forces the
// overlay on (testing / odd devices), ?touch=0 disables it.
//
// Buttons feed the same logical buttons as the keyboard (input.js merges pollTouch() into `held`):
//   d-pad -> up/down/left/right (8-way; drag past the rim = run),  A -> a (Z),  B -> b (X),  MENU -> menu (C).
// The world map is reachable from MENU > Map.
//
// Placement: upright, the buttons sit in the empty space below the picture. Sideways they lie on top of the
// picture, so place() lifts them into the band between the windows along the top (coins, battle messages)
// and those along the bottom (text boxes, party cards), and tells screen.js how much of each edge they
// cover (screen.uiX / uiW), so full-page menus fit in between.
//
// Public API:  pollTouch(out)  (input.js only)   touchActive() -> bool (overlay currently shown)

import { noteDevice, onDeviceChange } from './gamepad.js';
import { screen, onResize, setUiInsets } from './screen.js';

const DEAD = 0.22;                 // d-pad centre deadzone (fraction of its radius)
const RUN_ON = 1.08, RUN_OFF = 0.96;
// Internal pixels at the bottom of the picture that stay clear: the text box with its name tab
// (dialogue.js) is the tallest thing there, then the battle cards and the HP/PP boxes.
const BOTTOM_UI = 62;

const down = {};                   // logical button -> number of pointers holding it
let latch = {};                    // pressed since the last poll (so a sub-frame tap still registers once)
const ptrs = new Map();            // pointerId -> { ctl: 'dpad' | button, dirs: [], run }
let root = null, dpadEl = null, arms = {}, btnEls = {};
let shown = false;

function mq(q) { try { return matchMedia(q).matches; } catch { return false; } }
const force = (() => { try { return new URLSearchParams(location.search).get('touch'); } catch { return null; } })();
const isMacApp = typeof navigator !== 'undefined' && /ParkFriendsMac/.test(navigator.userAgent);
const capable = typeof window !== 'undefined' && (force === '1' || (force !== '0' && !isMacApp &&
  (mq('(pointer: coarse)') || mq('(any-pointer: coarse)')) &&
  (navigator.maxTouchPoints > 0 || 'ontouchstart' in window)));

const CSS = `
#pf-touch { position: fixed; inset: 0; z-index: 10; pointer-events: none; display: none;
  user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; -webkit-tap-highlight-color: transparent;
  font: 700 15px/1 ui-rounded, system-ui, -apple-system, sans-serif; color: rgba(255,255,255,0.88); }
#pf-touch.on { display: block; }
#pf-touch .c { position: absolute; pointer-events: auto; touch-action: none; box-sizing: border-box; }
#pf-touch .dpad { --s: clamp(112px, 31vmin, 160px); width: var(--s); height: var(--s); border-radius: 50%;
  left: calc(14px + env(safe-area-inset-left, 0px)); bottom: calc(14px + env(safe-area-inset-bottom, 0px));
  background: rgba(16,20,36,0.22); border: 2px solid rgba(255,255,255,0.28); }
#pf-touch .arm { position: absolute; background: rgba(255,255,255,0.20); border: 2px solid rgba(255,255,255,0.42);
  border-radius: 6px; box-sizing: border-box; }
#pf-touch .arm.u { left: 34%; top: 6%;  width: 32%; height: 34%; }
#pf-touch .arm.d { left: 34%; top: 60%; width: 32%; height: 34%; }
#pf-touch .arm.l { left: 6%;  top: 34%; width: 34%; height: 32%; }
#pf-touch .arm.r { left: 60%; top: 34%; width: 34%; height: 32%; }
#pf-touch .arm.on, #pf-touch .btn.on { background: rgba(255,255,255,0.55); }
#pf-touch .btn { --s: clamp(54px, 15.5vmin, 78px); width: var(--s); height: var(--s); border-radius: 50%;
  display: flex; align-items: center; justify-content: center; font-size: calc(var(--s) * 0.36);
  background: rgba(16,20,36,0.28); border: 2px solid rgba(255,255,255,0.48); }
#pf-touch .btn.a { right: calc(16px + env(safe-area-inset-right, 0px)); bottom: calc(16px + var(--s) * 0.62 + env(safe-area-inset-bottom, 0px)); }
#pf-touch .btn.b { right: calc(28px + var(--s) * 1.05 + env(safe-area-inset-right, 0px)); bottom: calc(14px + env(safe-area-inset-bottom, 0px)); }
#pf-touch .btn.menu { --s: auto; width: auto; height: auto; border-radius: 14px; padding: 7px 12px; font-size: 12px; letter-spacing: 1px;
  right: calc(12px + env(safe-area-inset-right, 0px)); top: calc(12px + env(safe-area-inset-top, 0px)); }
/* sideways, on top of the picture: a column at each edge, --lift above the bottom (see place()) */
#pf-touch.side { --b: clamp(54px, 15.5vmin, 78px); }
#pf-touch.side .dpad { left: calc(12px + env(safe-area-inset-left, 0px)); bottom: var(--lift); }
#pf-touch.side .btn.b { right: calc(14px + var(--b) * 0.5 + env(safe-area-inset-right, 0px)); bottom: var(--lift); }
#pf-touch.side .btn.a { right: calc(14px + env(safe-area-inset-right, 0px)); bottom: calc(var(--lift) + var(--b) * 0.95); }
#pf-touch.side .btn.menu { right: calc(14px + env(safe-area-inset-right, 0px)); top: auto; bottom: calc(var(--lift) + var(--b) * 1.95 + 8px); }
`;

function build() {
  if (root) return;
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.appendChild(style);
  root = document.createElement('div');
  root.id = 'pf-touch';
  root.setAttribute('aria-hidden', 'true');
  dpadEl = document.createElement('div');
  dpadEl.className = 'c dpad';
  dpadEl.dataset.ctl = 'dpad';
  for (const [k, cls] of [['up', 'u'], ['down', 'd'], ['left', 'l'], ['right', 'r']]) {
    const a = document.createElement('div'); a.className = 'arm ' + cls; dpadEl.appendChild(a); arms[k] = a;
  }
  root.appendChild(dpadEl);
  for (const [b, label] of [['a', 'A'], ['b', 'B'], ['menu', 'MENU']]) {
    const el = document.createElement('div');
    el.className = 'c btn ' + b; el.dataset.ctl = b; el.textContent = label;
    root.appendChild(el); btnEls[b] = el;
  }
  root.addEventListener('pointerdown', onDown);
  root.addEventListener('pointermove', onMove);
  root.addEventListener('pointerup', onUp);
  root.addEventListener('pointercancel', onUp);
  root.addEventListener('contextmenu', e => e.preventDefault());
  document.body.appendChild(root);
  if (typeof ResizeObserver !== 'undefined') new ResizeObserver(place).observe(root);   // see place()
}

// Upright or sideways layout, from where the picture actually is. Runs when the picture changes (onResize) and
// when the page's own layout does (ResizeObserver): iOS sends 'resize' first and lays out the page after it, so
// measuring on 'resize' alone would use the layout from before the phone was turned.
function place() {
  if (!shown || !screen.canvas) { setUiInsets(0, 0); return; }   // no canvas yet: resize() calls again
  root.classList.remove('side');
  const pic = screen.canvas.getBoundingClientRect(), k = pic.width / screen.W;   // k = CSS px per internal px
  if (!(k > 0) || dpadEl.getBoundingClientRect().top >= pic.bottom) { setUiInsets(0, 0); return; }
  root.classList.add('side');
  root.style.setProperty('--lift', '0px');
  const page = root.getBoundingClientRect();
  const over = page.bottom - btnEls.menu.getBoundingClientRect().top;             // height of the right-hand column
  const lift = Math.min(page.bottom - pic.bottom + BOTTOM_UI * k, page.height - over - 4);
  root.style.setProperty('--lift', Math.max(4, Math.round(lift)) + 'px');
  // Menus keep an 8 px margin of their own; 3 of those are enough next to a button.
  const left = (dpadEl.getBoundingClientRect().right - pic.left) / k - 5;
  const right = (pic.right - btnEls.b.getBoundingClientRect().left) / k - 5;
  setUiInsets(Math.max(0, left), Math.max(0, right));
}

function press(b) { down[b] = (down[b] || 0) + 1; latch[b] = true; }
function unpress(b) { if (down[b] > 0) down[b]--; }

function dpadDirs(p, e) {
  const r = dpadEl.getBoundingClientRect();
  const rad = r.width / 2 || 1;
  const dx = (e.clientX - (r.left + rad)) / rad, dy = (e.clientY - (r.top + rad)) / rad;
  const d = Math.hypot(dx, dy);
  p.run = p.run ? d > RUN_OFF : d > RUN_ON;
  if (d < DEAD) return [];
  const sector = ((Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) % 8) + 8) % 8;   // 0 = right, 2 = down
  return [['right'], ['right', 'down'], ['down'], ['down', 'left'], ['left'], ['left', 'up'], ['up'], ['up', 'right']][sector];
}
function setDirs(p, dirs) {
  for (const k of p.dirs) if (!dirs.includes(k)) unpress(k);
  for (const k of dirs) if (!p.dirs.includes(k)) press(k);
  p.dirs = dirs;
  paintDpad();
}
function paintDpad() {
  for (const k in arms) arms[k].classList.toggle('on', down[k] > 0);
}

function onDown(e) {
  const ctl = e.target.closest?.('[data-ctl]')?.dataset.ctl;
  if (!ctl || ptrs.has(e.pointerId)) return;
  try { e.target.closest('[data-ctl]').setPointerCapture(e.pointerId); } catch {}
  const p = { ctl, dirs: [], run: false };
  ptrs.set(e.pointerId, p);
  if (ctl === 'dpad') { setDirs(p, dpadDirs(p, e)); if (p.run) press('run'); }
  else { press(ctl); btnEls[ctl].classList.add('on'); }
}
function onMove(e) {
  const p = ptrs.get(e.pointerId);
  if (!p || p.ctl !== 'dpad') return;
  const wasRun = p.run;
  setDirs(p, dpadDirs(p, e));
  if (p.run && !wasRun) press('run'); else if (!p.run && wasRun) unpress('run');
}
function onUp(e) { release(e.pointerId); }
function release(id) {
  const p = ptrs.get(id);
  if (!p) return;
  ptrs.delete(id);
  if (p.ctl === 'dpad') { setDirs(p, []); if (p.run) unpress('run'); }
  else { unpress(p.ctl); if (!(down[p.ctl] > 0)) btnEls[p.ctl].classList.remove('on'); }
}
function releaseAll() { for (const id of [...ptrs.keys()]) release(id); }

function show(on) {
  if (on) build();
  if (!root || shown === on) return;
  shown = on;
  if (!on) releaseAll();
  root.classList.toggle('on', on);
  place();
}

if (capable) {
  onResize(place);
  // the first real touch anywhere reveals the controls; keyboard / pad use hides them again
  window.addEventListener('pointerdown', e => {
    if (e.pointerType !== 'touch') return;
    noteDevice('touch');
    show(true);
  }, { capture: true, passive: true });
  onDeviceChange(d => { if (d === 'keyboard' || d === 'pad') show(false); });
  window.addEventListener('blur', releaseAll);
  document.addEventListener('visibilitychange', () => { if (document.hidden) releaseAll(); });
  if (force === '1') show(true);
}

export function pollTouch(out) {
  if (!shown) return;                // desktop / Mac app: never built, no work
  for (const k in down) if (down[k] > 0) out[k] = true;
  for (const k in latch) out[k] = true;
  latch = {};
}
export function touchActive() { return shown; }
