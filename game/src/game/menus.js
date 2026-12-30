// Menus & UI screens: title + file select, pause menu (Goods / Equip / Status /
// Friends / Settings), shops, game over and chapter title cards.
//
// Everything here is an EarthBound-style stack of flavored windows. Windows pop
// in bluntly (no sliding), the cursor bobs, every move blips.
//
// Internals: each screen is a scene that owns a little panel Host. Flows are
// written as async functions ("open the list, wait for a pick, open the action
// menu, wait...") — the same shape as the game's script coroutines, so it ports
// to Swift async functions one-to-one.
import { screen } from '../core/screen.js';
import { drawText, wrapText, textWidth, charWidth, LINE_H } from '../core/font.js';
import { pressed, repeat, btn } from '../core/input.js';
import { sfx, playMusic, audio } from '../core/audio.js';
import { makeCanvas, rgba, tintCanvas } from '../core/gfx.js';
import { drawWindow, drawCursor, Menu, F, UI } from '../art/ui.js';
import * as chars from '../art/characters.js';
import { GameState, BAG_MAX } from './state.js';
import { ITEMS, MEMBERS, SKILLS, PALS, SHOPS } from './data/registry.js';

// Modules other people are still writing: load lazily, never hard-fail.
let MUSIC = null;
import('../core/music.js').then(m => { MUSIC = m.MUSIC || m.default || null; }).catch(() => {});
let enemyArt = null;
import('../art/enemies.js').then(m => { enemyArt = m; }).catch(() => {});
let critterArt = null;
import('../art/critters.js').then(m => { critterArt = m; }).catch(() => {});
function critter(id) { try { return critterArt?.critterSprite?.(id) || null; } catch { return null; } }
function enemyOw(id) { try { return enemyArt?.overworldSprite?.(id) || null; } catch { return null; } }

const PARTY_ORDER = ['shelly', 'hazel', 'spike', 'pip', 'quack'];
const WALK = ['a', 'pass', 'b', 'pass'];
const UP = '#2e8a3e', DOWN = '#c8383e';
const STATS = [['off', 'OFF'], ['def', 'DEF'], ['spd', 'SPD'], ['guts', 'GUTS'], ['luck', 'LUCK']];
const FLAVOR_LIST = ['plain', 'mint', 'strawberry', 'banana', 'peanut'];
const SPEED_NAMES = ['', 'Slow', 'Normal', 'Fast'];
const TYPE_CPS = [0, 32, 55, 110];

// ------------------------------------------------------------------ helpers
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const cap = s => s ? s[0].toUpperCase() + s.slice(1) : s;
function itemName(id) { return ITEMS[id]?.name || cap(String(id)); }
function memberName(id) { return MEMBERS[id]?.name || cap(String(id)); }
function canUse(it, m) { return !it?.who || it.who.includes(m.id); }

function ellipsize(s, maxW) {
  s = String(s);
  if (textWidth(s) <= maxW) return s;
  while (s.length > 1 && textWidth(s + '…') > maxW) s = s.slice(0, -1);
  return s.trimEnd() + '…';
}
function fmtTime(sec) {
  sec = Math.floor(sec || 0);
  const h = Math.floor(sec / 3600), m = Math.floor(sec / 60) % 60;
  return `${h}:${String(m).padStart(2, '0')}`;
}
function chapterLabel(n, title) {
  if (n === 0 || n == null) return title ? `Prologue · ${title}` : 'Prologue';
  if (typeof n === 'string') return title ? `${n} · ${title}` : n;
  return title ? `Ch.${n} ${title}` : `Chapter ${n}`;
}
function statLine(stats) {
  if (!stats) return '';
  return STATS.filter(([k]) => stats[k]).map(([k, l]) => `${l}${stats[k] > 0 ? '+' : ''}${stats[k]}`).join(' ');
}
function statusNames(m) {
  const s = m.status || {};
  return Object.keys(s).filter(k => s[k]).map(cap);
}
// party sprite frame, tolerant of the character module changing shape
function frameOf(id, dir = 'down', f = 'idle') {
  try {
    const s = chars.partySprite?.(id);
    const d = s?.[dir] || s?.down;
    return d?.[f] || d?.idle || d?.idle0 || null;
  } catch { return null; }
}
// Friend Book portrait: quest friends (pal.critter) use art/critters.js, everyone else enemy overworld art
function palSprite(pal, id) {
  const art = pal?.art || id;
  if (pal?.critter) return critter(art) || enemyOw(art);
  return enemyOw(art);
}
function textSpeed(game) { return TYPE_CPS[game?.state?.settings?.textSpeed ?? 2] || 55; }
function music(name) {
  const t = MUSIC?.[name];
  if (t) playMusic(t);
  return !!t;
}
// pixel-crisp filled circle
function disc(g, cx, cy, r, col) {
  g.fillStyle = col;
  for (let dy = -r; dy <= r; dy++) {
    const dx = Math.floor(Math.sqrt(r * r - dy * dy) + 0.35);
    g.fillRect(cx - dx, cy + dy, dx * 2 + 1, 1);
  }
}

// ------------------------------------------------------------------ big logo letters
// Renders text from the bitmap font scaled up s×, with a top highlight, a
// 3-band gradient, a thick ink outline and a drop shadow. Returns two layers
// (back = outline+shadow, front = fill) so neighbours can overlap cleanly.
const bigCache = new Map();
export function bigText(str, s, pal) {
  const key = str + '|' + s + '|' + JSON.stringify(pal);
  if (bigCache.has(key)) return bigCache.get(key);
  const gw = textWidth(str) + 2, GH = /[gjpqy,;]/.test(str) ? 9 : 7, CAP = 7 * s;
  const tmp = makeCanvas(gw, 9);
  drawText(tmp.getContext('2d'), str, 0, 0, '#000');
  const src = tmp.getContext('2d').getImageData(0, 0, gw, 9).data;
  const mask = new Uint8Array(gw * GH);
  for (let y = 0; y < GH; y++) for (let x = 0; x < gw; x++) mask[y * gw + x] = src[(y * gw + x) * 4 + 3] > 0 ? 1 : 0;
  const o = pal.outline ?? 2, sh = pal.depth ?? 3;
  const BW = gw * s, BH = GH * s, W = BW + o * 2, H = BH + o * 2 + sh;
  const M = (x, y) => (x < 0 || y < 0 || x >= BW || y >= BH) ? 0 : mask[((y / s) | 0) * gw + ((x / s) | 0)];
  const near = (x, y) => {
    for (let dy = -o; dy <= o; dy++) for (let dx = -o; dx <= o; dx++)
      if (dx * dx + dy * dy <= o * o + 1 && M(x + dx, y + dy)) return true;
    return false;
  };
  const mk = () => { const c = makeCanvas(W, H); const g = c.getContext('2d'); const im = g.createImageData(W, H); return { c, g, im, buf: new Uint32Array(im.data.buffer) }; };
  const back = mk(), front = mk();
  const C = k => rgba(pal[k]);
  const cTop = C('top'), cMid = C('mid'), cBot = C('bot'), cHi = C('hi'), cInk = C('ink'), cSh = C('shadow');
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const bx = x - o, by = y - o, i = y * W + x;
    if (M(bx, by)) {
      const f = Math.min(1, by / CAP);
      let col = f < 0.36 ? cTop : f < 0.7 ? cMid : cBot;
      if (by % s === 0 && !M(bx, by - s)) col = cHi;               // lit top edge
      front.buf[i] = col;
    } else if (near(bx, by)) back.buf[i] = cInk;
    else if (near(bx, by - sh)) back.buf[i] = cSh;
  }
  back.g.putImageData(back.im, 0, 0); front.g.putImageData(front.im, 0, 0);
  const res = { back: back.c, front: front.c, w: W, h: H, o };
  bigCache.set(key, res);
  return res;
}
const LOGO_SUN = { top: '#fff7c0', mid: '#f8d24a', bot: '#ee8a32', hi: '#ffffff', ink: '#2b1d3a', shadow: '#5a2a4a' };
const LOGO_LEAF = { top: '#d6f59a', mid: '#7ccc5c', bot: '#3f9a48', hi: '#ffffff', ink: '#2b1d3a', shadow: '#1e4a3a' };
const CARD_PAL = { top: '#ffffff', mid: '#fff0b0', bot: '#f2c04a', hi: '#ffffff', ink: '#2b1d3a', shadow: '#120a20', outline: 1, depth: 2 };

// A word laid out letter by letter (so letters can hop independently).
function wordLetters(str, s, pal) {
  const out = []; let x = 0;
  for (const ch of str) {
    if (ch !== ' ') out.push({ ch, x, img: bigText(ch, s, pal) });
    x += charWidth(ch) * s;
  }
  const last = out[out.length - 1];
  return { letters: out, w: last ? last.x + last.img.w : 0, h: bigText('A', s, pal).h };
}

// ------------------------------------------------------------------ panel host
// Panels stack inside a screen. host.wait(p) puts p on the stack (if absent)
// and resolves with whatever p passes to done(). Panels stay drawn until
// removed, so a list remains visible (with a grey cursor) under its submenu.
class Host {
  constructor() { this.panels = []; }
  add(p) { if (!this.panels.includes(p)) this.panels.push(p); return p; }
  remove(...ps) {
    for (const p of ps) {
      const i = this.panels.indexOf(p);
      if (i >= 0) this.panels.splice(i, 1);
      if (p?._res) { const r = p._res; p._res = null; p.waiting = false; r(undefined); }
    }
  }
  wait(p) { this.add(p); p.waiting = true; return new Promise(r => { p._res = r; }); }
  update(dt) {
    for (let i = this.panels.length - 1; i >= 0; i--) {
      const p = this.panels[i];
      if (p.waiting) { p.update(dt); return; }
    }
  }
  top() { return this.panels[this.panels.length - 1]; }
  draw(g) {
    const top = this.top();
    const from = screen.uiW < screen.W ? Math.max(0, this.panels.findIndex(p => p.fullPage)) : 0;   // see PauseScene.draw
    for (let i = from; i < this.panels.length; i++) this.panels[i].draw(g, this.panels[i] === top);
  }
  get busy() { return this.panels.some(p => p.waiting); }
}
function done(p, v) { p.waiting = false; const r = p._res; p._res = null; r?.(v); }

// Wraps a ui.js Menu. place(menu) positions it every frame (screens resize).
class MenuPanel {
  constructor(menu, o = {}) { this.menu = menu; this.o = o; }
  update() {
    this.o.place?.(this.menu);
    // guard = frames to ignore input after opening (shop lists: a Z mashed through the greeting can't pick an item)
    if (this.guard > 0) { this.guard--; return; }
    if (this.o.onKey?.(this)) return;
    if (this.o.closeOnMenu && pressed('menu')) { sfx.cancel(); done(this, -1); return; }
    const r = this.menu.update();
    if (r !== null) done(this, r);
  }
  draw(g, active) {
    this.o.place?.(this.menu);
    this.o.under?.(g, active, this.menu);
    this.menu.draw(g, active);
    this.o.over?.(g, active, this.menu);
  }
}

// A text window that types itself out, then waits for A.
class MessagePanel {
  constructor(text, game, o = {}) {
    this.text = text; this.o = o; this.shown = 0; this.age = 0; this.cps = textSpeed(game); this.blip = 0;
  }
  layout() {
    const W = screen.uiW, H = screen.H;
    const w = Math.min(this.o.w || W - 16, W - 16);
    const lines = [];
    for (const para of String(this.text).split('\n')) lines.push(...wrapText(para, w - 24));
    const h = lines.length * LINE_H + 14;
    const x = this.o.x ?? screen.uiX + Math.floor((W - w) / 2);
    const y = typeof this.o.y === 'function' ? this.o.y(h) : (this.o.y ?? H - h - 8);
    return { x, y, w, h, lines };
  }
  get total() { return this.layout().lines.reduce((a, l) => a + l.length, 0); }
  update(dt) {
    this.age += dt;
    const total = this.total;
    if (this.shown < total) {
      const before = Math.floor(this.shown);
      this.shown = Math.min(total, this.shown + dt * this.cps * (btn('a') && this.age > 0.12 ? 3 : 1));
      if (Math.floor(this.shown) > before && ++this.blip % 2 === 0) sfx.talk();
      if (pressed('b')) this.shown = total;
      return;
    }
    if (pressed('a') || pressed('b')) { sfx.cursor(); done(this); }
  }
  draw(g) {
    const { x, y, w, h, lines } = this.layout();
    const f = F();
    drawWindow(g, x, y, w, h);
    let left = Math.floor(this.shown);
    lines.forEach((l, i) => {
      const s = l.slice(0, Math.max(0, left)); left -= l.length;
      drawText(g, s, x + 12, y + 7 + i * LINE_H, f.text);
    });
    if (this.shown >= this.total && Math.floor(performance.now() / 300) % 2)
      drawText(g, '▼', x + w - 14, y + h - 11, f.hi);
  }
}

// Question + options in one window. Returns option index, or -1 on B.
class AskPanel {
  constructor(text, options, o = {}) {
    this.text = text; this.options = options; this.i = o.start || 0; this.o = o;
  }
  layout() {
    const X = screen.uiX, W = screen.uiW, H = screen.H;
    const optW = this.options.reduce((a, s) => a + textWidth(s) + 22, 0);
    const w = clamp(Math.max(optW + 20, Math.min(textWidth(this.text) + 26, 260)), 100, W - 16);
    const lines = wrapText(this.text, w - 24);
    const h = lines.length * LINE_H + LINE_H + 20;
    const x = Math.floor(this.o.cx != null ? this.o.cx - w / 2 : X + (W - w) / 2);
    const y = this.o.y != null ? (typeof this.o.y === 'function' ? this.o.y(h) : this.o.y) : Math.floor((H - h) / 2);
    return { x: clamp(x, X + 8, X + W - w - 8), y: clamp(y, 4, H - h - 4), w, h, lines };
  }
  update() {
    const n = this.options.length, prev = this.i;
    if (repeat('left') || repeat('up')) this.i = (this.i + n - 1) % n;
    if (repeat('right') || repeat('down')) this.i = (this.i + 1) % n;
    if (this.i !== prev) sfx.cursor();
    if (pressed('a')) { sfx.confirm(); done(this, this.i); }
    else if (pressed('b')) { sfx.cancel(); done(this, -1); }
  }
  draw(g, active) {
    const { x, y, w, h, lines } = this.layout();
    const f = F();
    drawWindow(g, x, y, w, h);
    lines.forEach((l, i) => drawText(g, l, x + 12, y + 7 + i * LINE_H, f.text));
    let ox = x + 22;
    const oy = y + 9 + lines.length * LINE_H;
    this.options.forEach((s, k) => {
      drawText(g, s, ox, oy, f.text);
      if (k === this.i) active ? drawCursor(g, ox - 10, oy) : drawText(g, '▶', ox - 10, oy, f.dim);
      ox += textWidth(s) + 22;
    });
  }
}

// ------------------------------------------------------------------ party boxes
// EarthBound's row of HP/PP boxes along the bottom. Also the target picker.
const BOX_H = 38;
function boxLayout(state) {
  const n = Math.max(1, state.party.length);
  const W = screen.W, H = screen.H;
  const bw = Math.min(70, Math.floor((W - 16 - (n - 1) * 4) / n));
  const total = n * bw + (n - 1) * 4;
  const x0 = Math.floor((W - total) / 2);
  return { x0, bw, y: H - 8 - BOX_H, n };
}
function drawPartyBoxes(g, state, o = {}) {
  const { x0, bw, y } = boxLayout(state);
  const f = F();
  state.party.forEach((id, k) => {
    const m = state.members[id]; if (!m) return;
    const sel = o.sel === k;
    const bx = x0 + k * (bw + 4), by = y - (sel ? 4 : 0);
    const mark = o.mark?.(m);
    drawWindow(g, bx, by, bw, BOX_H, mark === false ? { fill: f.shade } : {});
    const out = m.hp <= 0;
    const nx = bx + (sel ? 14 : 8);
    drawText(g, ellipsize(m.name, bw - (nx - bx) - 6), nx, by + 6, out || mark === false ? f.dim : f.text);
    if (sel) drawCursor(g, bx + 4, by + 6);
    if (mark === true) drawText(g, '★', bx + bw - 11, by - 2, f.hi, { shadow: f.border });
    const row = (lbl, v, max, yy, low) => {
      drawText(g, lbl, bx + 7, yy, f.dim);
      drawText(g, String(v), bx + bw - 8, yy, low ? DOWN : f.text, { align: 'right' });
    };
    row('HP', m.hp, m.maxhp, by + 16, out || m.hp < m.maxhp / 4);
    row('PP', m.pp, m.maxpp, by + 25, false);
    if (out) drawText(g, 'zz', bx + bw - 14, by + 6, f.dim);
  });
}
// Pick a party member with the boxes. filter(m) -> bool marks who's eligible.
class TargetPanel {
  constructor(scene, prompt, o = {}) {
    this.scene = scene; this.prompt = prompt; this.o = o;
    const party = scene.state.party;
    const first = party.findIndex(id => !o.filter || o.filter(scene.state.members[id]));
    this.i = Math.max(0, o.start ?? first);
  }
  update() {
    const n = this.scene.state.party.length, prev = this.i;
    if (repeat('left') || repeat('up')) this.i = (this.i + n - 1) % n;
    if (repeat('right') || repeat('down')) this.i = (this.i + 1) % n;
    if (this.i !== prev) sfx.cursor();
    if (pressed('a')) {
      const m = this.scene.state.members[this.scene.state.party[this.i]];
      if (this.o.filter && !this.o.filter(m)) { sfx.buzz(); return; }
      sfx.confirm(); done(this, m);
    } else if (pressed('b')) { sfx.cancel(); done(this, null); }
  }
  draw(g, active) {
    this.scene.boxSel = active ? this.i : null;
    this.scene.boxMark = this.o.filter ? (m => this.o.filter(m)) : null;
    if (!active) return;
    const f = F();
    const { y } = boxLayout(this.scene.state);
    const w = textWidth(this.prompt) + 24;
    drawWindow(g, Math.floor((screen.W - w) / 2), y - 26, w, 21);
    drawText(g, this.prompt, Math.floor(screen.W / 2), y - 19, f.text, { align: 'center' });
  }
}

// ------------------------------------------------------------------ item logic (shared)
function useFood(state, it, m) {
  // returns {ok, text}
  const nm = m.name;
  const verb = it.kind === 'food' ? 'ate' : it.kind === 'snack' ? 'munched' : 'used';
  if (m.hp <= 0 && !it.revive) return { ok: false, text: `${nm} is too tuckered out to ${it.kind === 'food' ? 'eat' : 'use'} anything. A bench might help.` };
  const bits = [];
  if (it.revive && m.hp <= 0) {
    const r = it.revive === true ? 0.5 : it.revive;
    m.hp = clamp(r <= 1 ? Math.ceil(m.maxhp * r) : Math.floor(r), 1, m.maxhp);
    bits.push(`${nm} perked right back up!`);
  }
  if (it.heal) {
    const before = m.hp;
    m.hp = Math.min(m.maxhp, m.hp + (it.heal === 'full' ? m.maxhp : it.heal));
    if (m.hp > before) bits.push(m.hp === m.maxhp && it.heal >= m.maxhp ? 'HP fully restored!' : `Recovered ${m.hp - before} HP!`);
  }
  if (it.pp) {
    const before = m.pp;
    m.pp = Math.min(m.maxpp, m.pp + (it.pp === 'full' ? m.maxpp : it.pp));
    if (m.pp > before) bits.push(`Recovered ${m.pp - before} PP!`);
  }
  if (it.cure) {
    const st = m.status || (m.status = {});
    const list = it.cure === true ? Object.keys(st) : [].concat(it.cure);
    const had = list.filter(k => st[k]);
    for (const k of list) delete st[k];
    if (had.length) bits.push(`${nm} feels normal again.`);
  }
  if (!bits.length) {
    if (it.revive && m.hp > 0 && !it.heal) return { ok: false, text: `${nm} is already wide awake.` };
    return { ok: false, text: `${nm} is already feeling great. Save it for later.` };
  }
  return { ok: true, text: `${nm} ${verb} the ${it.name}. ` + bits.join(' ') };
}
// Equip id from the bag onto m's slot. Returns error text or null.
function equipItem(state, m, slot, id) {
  const old = m.equip[slot];
  if (old === id) return null;
  if (old && state.bag.length >= BAG_MAX && state.count(id) > 1 && !state.has(old)) return 'The bag is too full to swap.';
  state.take(id, 1);
  m.equip[slot] = id;
  if (old) state.give(old, 1);
  return null;
}
// "Shelly OFF+3 DEF-1 ↑" — what equipping id would change for m (EarthBound shop style)
function equipDelta(state, m, slot, id) {
  if (m.equip[slot] === id) return [`${m.name}: wearing it`, F().dim];
  const nw = ITEMS[id]?.stats || {}, old = ITEMS[m.equip[slot]]?.stats || {};
  let sum = 0;
  const parts = [];
  for (const [k, lbl] of STATS) {
    const d = (nw[k] || 0) - (old[k] || 0);
    if (d) { parts.push(`${lbl}${d > 0 ? '+' : ''}${d}`); sum += d; }
  }
  if (!parts.length) return [`${m.name}: no change`, F().dim];
  return [`${m.name} ${parts.join(' ')} ${sum > 0 ? '↑' : sum < 0 ? '↓' : ''}`.trim(), sum > 0 ? UP : sum < 0 ? DOWN : F().dim];
}
function unequipItem(state, m, slot) {
  const old = m.equip[slot];
  if (!old) return null;
  if (!state.give(old, 1)) return 'No room in the bag for that.';
  m.equip[slot] = null;
  return null;
}
function itemInfo(it) {
  if (!it) return '';
  let s = it.desc || '';
  const sl = statLine(it.stats);
  if (sl && !/\b(OFF|DEF|SPD|GUTS|LUCK)\b/.test(s)) s += (s ? '\n' : '') + sl;
  return s;
}

// ------------------------------------------------------------------ controls hint
// "[Z] OK  [X] Back  [C] Menu  [M] Map  [Shift] Run  [Arrows] Move" as little keycaps.
const CONTROLS = [['Arrows', 'Move'], ['Z', 'OK / Talk'], ['X', 'Back'], ['C', 'Menu'], ['M', 'Map'], ['Shift', 'Run']];
const TOUCH_CONTROLS = [['A', 'OK / Talk'], ['B', 'Back'], ['MENU', 'Menu / Map']];
// controller glyphs when a pad was the last thing used; touch labels while the on-screen buttons show
let padMod = null, touchMod = null;
import('../core/gamepad.js').then(m => { padMod = m; }).catch(() => {});
import('../core/touch.js').then(m => { touchMod = m; }).catch(() => {});
function controlsList() {
  try {
    if (touchMod?.touchActive?.()) return TOUCH_CONTROLS;
    const gl = padMod?.lastDevice?.() === 'pad' ? padMod.padGlyphs?.() : null;
    if (gl) return [[gl.move, 'Move'], [gl.a, 'OK / Talk'], [gl.b, 'Back'], [gl.menu, 'Menu'], [gl.map, 'Map'], [gl.run, 'Run']];
  } catch { /* fall through to keyboard */ }
  return CONTROLS;
}
// the confirm button for prompts: pad -> its confirm glyph, touch -> on-screen A, keyboard -> Z
function touchOn() { try { return !!touchMod?.touchActive?.(); } catch { return false; } }
function confirmKey() {
  if (touchOn()) return 'A';
  try { const gl = padMod?.lastDevice?.() === 'pad' ? padMod.padGlyphs?.() : null; if (gl?.a) return gl.a; } catch { /* keyboard */ }
  return 'Z';
}
function confirmPrompt() { return (touchOn() ? 'Tap ' : 'Press ') + confirmKey(); }
export function drawControls(g, y, o = {}) {
  const W = screen.W;
  const item = ([k, a], short) => textWidth(k) + 6 + 3 + textWidth(short ? a.split(' ')[0] : a);
  let list = o.list || controlsList(), short = false, gap = 8;
  const total = (l, sh, gp) => l.reduce((s, c) => s + item(c, sh), 0) + gp * (l.length - 1);
  if (total(list, short, gap) > W - 12) short = true;
  if (total(list, short, gap) > W - 12) gap = 5;
  if (total(list, short, gap) > W - 12) list = list.filter(([, a]) => a !== 'Map');
  if (o.bar !== false) { g.fillStyle = 'rgba(20,24,40,0.55)'; g.fillRect(0, y - 3, W, 14); }
  let x = Math.floor((W - total(list, short, gap)) / 2);
  for (const c of list) {
    const [k, a] = c, kw = textWidth(k) + 6;
    g.fillStyle = '#2b1d3a'; g.fillRect(x, y - 2, kw, 11);
    g.fillStyle = '#fbeec8'; g.fillRect(x + 1, y - 1, kw - 2, 8);
    g.fillStyle = '#d8c89a'; g.fillRect(x + 1, y + 7, kw - 2, 1);
    drawText(g, k, x + 3, y, '#2b1d3a');
    drawText(g, short ? a.split(' ')[0] : a, x + kw + 3, y, '#ffffff', { shadow: '#2b1d3a' });
    x += item(c, short) + gap;
  }
}

// =================================================================== TITLE
export class TitleScene {
  constructor(game = window.game) {
    this.game = game;
    this.name = 'title';
    this.t = 0;
    this.phase = 'intro';
    this.host = new Host();
    this.cam = 0;
    this.walkX = -40;
    this.bg = null;
    this.sparkle = null;
    this.musicOn = false;
    // ambient life: a pigeon on the path that flees the party, a rabbit behind
    // the fence, butterflies over the flowers, birds crossing the sky
    this.pigeon = { wx: 260, state: 'peck', t: 0, face: -1, fx: 0, fy: 0 };
    this.rabbit = { wx: 150, t: 0, hop: 0, face: 1, wait: 2 };
    this.flies = [{ x: 60, y: 0, ph: 0 }, { x: 250, y: 0, ph: 2.1 }];
    this.birds = [{ x: -20, y: 46, v: 11, ph: 0 }, { x: -34, y: 52, v: 11, ph: 0.4 }, { x: -48, y: 44, v: 11, ph: 0.9 }];
  }
  onEnter() { this.musicOn = music('title'); }
  onResume() { if (!this.musicOn) this.musicOn = music('title'); }

  buildLogo() {
    const s = screen.W >= 440 && screen.H >= 250 ? 6 : screen.W >= 400 && screen.H >= 225 ? 5 : 4;
    this.logo = { s, park: wordLetters('PARK', s - 1, LOGO_LEAF), friends: wordLetters('FRIENDS', s, LOGO_SUN) };
    this.logoW = screen.W; this.logoH = screen.H;
  }
  logoRect() {
    const L = this.logo, W = screen.W;
    const y0 = screen.H >= 250 ? 22 : screen.H >= 225 ? 14 : 8;
    const parkX = Math.floor((W - L.park.w) / 2), friendsX = Math.floor((W - L.friends.w) / 2);
    const fy = y0 + L.park.h - 3;
    return { y0, parkX, friendsX, fy, bottom: fy + L.friends.h };
  }

  // ---------------------------------------------------------- backdrop
  buildBackdrop() {
    const W = screen.W, H = screen.H, PW = 512;
    const ground = H - 52;      // top of the grass strip
    const bg = { W, H, PW, ground };
    // sky
    const sky = makeCanvas(W, ground);
    const sg = sky.getContext('2d');
    const bands = ['#5cb2ee', '#6ebcf0', '#82c6f2', '#96d0f2', '#acdaf2', '#c2e4f0', '#d8eeec', '#ecf4dc'];
    const bh = ground / bands.length;
    for (let y = 0; y < ground; y++) {
      const b = y / bh, k = Math.floor(b), frac = b - k;
      for (let x = 0; x < W; x += 1) {
        const next = frac > 0.75 && ((x + y) & 1) && k + 1 < bands.length;
        sg.fillStyle = bands[next ? k + 1 : k];
        sg.fillRect(x, y, 1, 1);
      }
    }
    // sun with a soft halo
    const sx = W - 54, sy = 30;
    disc(sg, sx, sy, 17, '#fff8d8'); disc(sg, sx, sy, 13, '#fff1a8'); disc(sg, sx, sy, 10, '#ffe46a');
    bg.sky = sky;
    // clouds (periodic strip)
    const clouds = makeCanvas(PW, 70); const cg = clouds.getContext('2d');
    const puff = (x, y, s) => {
      for (const dx of [0, PW, -PW]) {
        const parts = [[0, 4, 7], [8, 0, 9], [18, 3, 8], [26, 6, 6], [-7, 7, 5]];
        for (const [px, py, r] of parts) disc(cg, x + dx + px * s, y + py * s + 2, Math.round(r * s), '#c8e0f4');
        for (const [px, py, r] of parts) disc(cg, x + dx + px * s, y + py * s, Math.round(r * s), '#ffffff');
      }
    };
    puff(30, 14, 1); puff(170, 38, 0.8); puff(300, 10, 1.15); puff(430, 44, 0.7);
    bg.clouds = clouds;
    // far hills
    const hillStrip = (h, base, amps, fill, rim, dots) => {
      const c = makeCanvas(PW, h); const g = c.getContext('2d');
      for (let x = 0; x < PW; x++) {
        let top = base;
        amps.forEach(([a, f, ph]) => { top -= a * Math.sin(2 * Math.PI * f * x / PW + ph); });
        top = Math.round(top);
        g.fillStyle = fill; g.fillRect(x, top, 1, h - top);
        g.fillStyle = rim; g.fillRect(x, top, 1, 2);
        if (dots) for (let y = top + 5; y < h; y += 4) if (((x * 7 + y * 13) % 17) === 0) { g.fillStyle = dots; g.fillRect(x, y, 2, 1); }
      }
      return c;
    };
    bg.far = hillStrip(64, 34, [[9, 2, 0.5], [6, 5, 1.3], [3, 9, 0]], '#a4dc92', '#cdf2b0', '#8ccc80');
    const near = hillStrip(56, 30, [[8, 3, 2.1], [5, 7, 0.4]], '#74c25a', '#a2e07a', '#62b04e');
    const ng = near.getContext('2d');
    // lollipop trees on the near hills
    const tree = (x, r) => {
      for (const dx of [0, PW, -PW]) {
        const X = x + dx, top = 56 - 8 - r * 2;
        ng.fillStyle = '#2f5a3a'; ng.fillRect(X - 2, top + r, 5, 56 - top - r);
        ng.fillStyle = '#7a4a30'; ng.fillRect(X - 1, top + r, 3, 56 - top - r);
        disc(ng, X, top + 2, r + 1, '#2f5a3a');
        disc(ng, X, top + 2, r, '#3f9a48');
        disc(ng, X - 1, top + 1, r - 2, '#58b052');
        disc(ng, X - 3, top - 1, Math.max(1, r - 5), '#8ad46a');
      }
    };
    [[22, 8], [96, 10], [118, 7], [210, 9], [290, 11], [322, 7], [400, 9], [470, 8]].forEach(([x, r]) => tree(x, r));
    bg.near = near;
    // ground strip: fence, grass, the path, flowers
    const gh = H - ground;
    const gr = makeCanvas(PW, gh); const gg = gr.getContext('2d');
    gg.fillStyle = '#58a84a'; gg.fillRect(0, 0, PW, gh);
    gg.fillStyle = '#74c25a'; gg.fillRect(0, 0, PW, 3);
    for (let x = 0; x < PW; x += 3) if ((x * 37) % 11 < 4) { gg.fillStyle = '#9bdc6e'; gg.fillRect(x, 1, 1, 2); }
    const pathY = 12, pathH = 15;
    gg.fillStyle = '#d29c5c'; gg.fillRect(0, pathY - 1, PW, pathH + 2);
    gg.fillStyle = '#ecc485'; gg.fillRect(0, pathY, PW, pathH);
    gg.fillStyle = '#f6dca4'; gg.fillRect(0, pathY + 1, PW, 2);
    for (let x = 0; x < PW; x += 5) {
      const k = (x * 53) % 23;
      if (k < 5) { gg.fillStyle = '#b07a44'; gg.fillRect(x, pathY + 4 + (k % 9), 2, 1); }
    }
    // fence behind the path
    for (let x = 4; x < PW; x += 32) {
      gg.fillStyle = '#4a2c24'; gg.fillRect(x - 1, 0, 5, 11);
      gg.fillStyle = '#b07a44'; gg.fillRect(x, 1, 3, 9);
    }
    gg.fillStyle = '#4a2c24'; gg.fillRect(0, 3, PW, 4);
    gg.fillStyle = '#c8945a'; gg.fillRect(0, 4, PW, 2);
    // flowers in the front grass
    const fl = ['#ffffff', '#ffb4cc', '#f2d24a', '#b8ccff'];
    for (let x = 3; x < PW; x += 7) {
      const k = (x * 29) % 13;
      if (k > 6) continue;
      const y = pathY + pathH + 4 + (k % 4) * 3;
      if (y > gh - 3) continue;
      gg.fillStyle = '#3f8a3e'; gg.fillRect(x, y + 1, 1, 2);
      gg.fillStyle = fl[k % 4]; gg.fillRect(x - 1, y, 3, 1); gg.fillRect(x, y - 1, 1, 3);
      gg.fillStyle = '#f8b860'; gg.fillRect(x, y, 1, 1);
    }
    bg.groundImg = gr; bg.pathY = pathY; bg.pathH = pathH;
    this.bg = bg;
  }
  drawStrip(g, img, y, speed) {
    const PW = img.width;
    let x = -Math.floor(this.cam * speed) % PW;
    if (x > 0) x -= PW;
    for (; x < screen.W; x += PW) g.drawImage(img, x, y);
  }
  drawBackdrop(g) {
    const bg = this.bg;
    g.drawImage(bg.sky, 0, 0);
    this.drawStrip(g, bg.clouds, 4, 0.18);
    // birds: tiny flapping v's
    g.fillStyle = '#3a4a6a';
    for (const b of this.birds) {
      const x = Math.round(b.x), y = Math.round(b.y + Math.sin(b.ph * 1.3) * 2), up = Math.floor(b.ph * 5) % 2;
      g.fillRect(x - 2, y - up, 2, 1); g.fillRect(x + 1, y - up, 2, 1); g.fillRect(x, y, 1, 1);
    }
    this.drawStrip(g, bg.far, bg.ground - 64 - 10, 0.3);
    this.drawStrip(g, bg.near, bg.ground - 56, 0.55);
    // rabbit, behind the fence
    { const rb = this.rabbit, hopY = rb.hop > 0 ? Math.round(Math.abs(Math.sin(rb.hop * Math.PI * 3)) * 4) : 0;
      this.drawSprite(g, critter('rabbit'), rb.hop > 0 ? 1 : 0, rb.wx - this.cam, bg.ground + 3 - hopY, rb.face < 0); }
    this.drawStrip(g, bg.groundImg, bg.ground, 1);
    // pigeon on the path
    { const pg = this.pigeon, spr = enemyOw('pigeon') || critter('crow');
      if (pg.state === 'peck') this.drawSprite(g, spr, Math.floor(pg.t * 3) % 2 && pg.t > 0.5 ? 1 : 0, pg.wx - this.cam, bg.ground + bg.pathY + bg.pathH - 6, pg.face < 0);
      else if (pg.state === 'fly') this.drawSprite(g, spr, Math.floor(pg.t * 12) % 2, pg.fx, bg.ground + bg.pathY + bg.pathH - 6 + pg.fy, false); }
    // the party, out for a walk (leader in front, i.e. rightmost)
    const feet = bg.ground + bg.pathY + bg.pathH - 3;
    const ids = PARTY_ORDER;
    ids.forEach((id, k) => {
      const x = Math.floor(this.walkX - k * 22);
      if (x < -24 || x > screen.W + 4) return;
      const ph = (this.t * 7.5 + k * 0.7);
      let f = WALK[Math.floor(ph) % 4];
      const img = frameOf(id, 'right', f);
      if (!img) return;
      let hop = 0;
      if (id === 'hazel') { const c = (this.t * 1.3 + 0.4) % 3; if (c < 0.5) hop = Math.round(Math.sin(c / 0.5 * Math.PI) * 5); }
      if (id === 'pip') { const c = (this.t * 0.9 + 1.1) % 4; if (c < 0.35) hop = Math.round(Math.sin(c / 0.35 * Math.PI) * 3); }
      g.fillStyle = 'rgba(40,30,20,0.22)';
      g.fillRect(x + 3, feet - 1, img.width - 6, 2);
      g.drawImage(img, x, feet - img.height - hop);
    });
    // butterflies over the flowers
    const fly = critter('butterfly_big');
    for (const f of this.flies) {
      const y = bg.ground + 6 + Math.round(Math.sin(f.ph * 2.2) * 5) - Math.round(Math.abs(Math.sin(f.ph * 0.5)) * 14);
      if (fly) this.drawSprite(g, fly, Math.floor(f.ph * 8), f.x, y, false);
      else { g.fillStyle = '#ffb4cc'; g.fillRect(Math.round(f.x), y, 2, 2); }
    }
  }

  // ---------------------------------------------------------- ambient critters (cheap: a few blits)
  updateAmbient(dt) {
    const W = screen.W, cam = this.cam;
    // pigeon: pecks on the path; takes off when the party gets close
    const pg = this.pigeon;
    pg.t += dt;
    const psx = pg.wx - cam;
    if (pg.state === 'peck') {
      if (pg.t > 0.9 + (Math.floor(pg.wx) % 7) * 0.15) { pg.t = 0; pg.face = Math.random() < 0.5 ? -1 : 1; }
      const lead = this.walkX + 16;
      if (lead > psx - 30 && lead < psx + 6) { pg.state = 'fly'; pg.fx = psx; pg.fy = 0; pg.t = 0; pg.face = 1; sfx.blip?.(1.6); }
      if (psx < -30) { pg.wx = cam + W + 40 + Math.random() * 160; }
    } else if (pg.state === 'fly') {
      pg.fx += dt * 70; pg.fy -= dt * (46 - pg.t * 10);
      if (pg.fx > W + 30 || pg.fy < -200) { pg.state = 'gone'; pg.t = 0; }
    } else if (pg.t > 4) { pg.state = 'peck'; pg.t = 0; pg.wx = cam + W + 30 + Math.random() * 120; }
    // rabbit behind the fence: sits, then a few hops, sometimes turns around
    const rb = this.rabbit;
    rb.t += dt;
    if (rb.hop > 0) { rb.hop -= dt; rb.wx += rb.face * dt * 38; }
    else if (rb.t > rb.wait) { rb.t = 0; rb.wait = 1.5 + Math.random() * 2.5; rb.hop = 0.9; if (Math.random() < 0.35) rb.face = -rb.face; }
    if (rb.wx - cam < -40) rb.wx = cam + W + 30 + Math.random() * 80;
    // butterflies drift and bob
    for (const f of this.flies) { f.ph += dt; f.x += dt * (6 + Math.sin(f.ph * 0.7) * 10); if (f.x > W + 10) f.x = -10; }
    for (const b of this.birds) { b.x += dt * b.v; b.ph += dt; if (b.x > W + 60) b.x = -20 - Math.random() * 200; }
  }
  drawSprite(g, spr, frame, x, feetY, flip) {
    if (!spr) return;
    const img = (flip ? spr.flipped : spr.frames)[frame % spr.frames.length];
    g.drawImage(img, Math.round(x - img.width / 2), Math.round(feetY - img.height));
  }

  // ---------------------------------------------------------- update/draw
  update(dt) {
    this.t += dt;
    if (!this.musicOn && MUSIC) this.musicOn = music('title');
    this.cam += dt * 24;
    this.walkX += dt * 16;
    if (this.walkX - 4 * 22 > screen.W + 30) this.walkX = -30;
    this.updateAmbient(dt);
    if (this.phase === 'intro') {
      const n = this.logo ? this.logo.park.letters.length + this.logo.friends.letters.length : 11;
      const k = Math.floor(this.t / 0.075);
      if (k !== this.lastPop && k <= n) { this.lastPop = k; if (k > 0) sfx.blip(0.9 + k * 0.06); }
      if (pressed('a') || pressed('menu') || this.t > n * 0.075 + 0.5) {
        this.phase = 'press'; this.pressT = 0;
        if (this.t < n * 0.075) { this.t = n * 0.075; }
      }
      return;
    }
    if (this.phase === 'press') {
      this.pressT += dt;
      if (this.pressT > 0.1 && (pressed('a') || pressed('menu'))) {
        sfx.confirm();
        this.phase = 'menu';
        this.mainFlow().catch(e => { console.error(e); this.phase = 'press'; });
      }
      return;
    }
    if (this.phase === 'menu') this.host.update(dt);
  }

  draw(g) {
    if (!this.bg || this.bg.W !== screen.W || this.bg.H !== screen.H) this.buildBackdrop();
    if (!this.logo || this.logoW !== screen.W || this.logoH !== screen.H) this.buildLogo();
    this.drawBackdrop(g);
    // logo
    const R = this.logoRect();
    const all = [...this.logo.park.letters.map(l => ({ ...l, bx: R.parkX, by: R.y0 })),
      ...this.logo.friends.letters.map(l => ({ ...l, bx: R.friendsX, by: R.fy }))];
    const shown = this.phase === 'intro' ? Math.floor(this.t / 0.075) : all.length;
    const pos = all.map((l, i) => {
      const age = this.t - i * 0.075;
      let dy = Math.round(Math.sin(this.t * 2.4 - i * 0.55) * 1.2 + Math.sin(this.t * 1.1) * 1.5);
      if (age < 0.15) dy -= 3; // pop: one beat high, then land
      return [l.bx + l.x, l.by + dy];
    });
    for (let i = 0; i < Math.min(shown, all.length); i++) g.drawImage(all[i].img.back, pos[i][0], pos[i][1]);
    for (let i = 0; i < Math.min(shown, all.length); i++) g.drawImage(all[i].img.front, pos[i][0], pos[i][1]);
    // twinkle
    if (this.phase !== 'intro') {
      const c = Math.floor(this.t / 1.6);
      if (c !== this.sparkC) { this.sparkC = c; const L = all[(c * 5) % all.length]; this.sparkle = [L.bx + L.x + 4 + (c * 7) % Math.max(4, L.img.w - 8), L.by + 3]; }
      const ph = (this.t % 1.6) / 1.6;
      if (ph < 0.3 && this.sparkle) {
        const [sx, sy] = this.sparkle, r = ph < 0.1 || ph > 0.2 ? 1 : 2;
        g.fillStyle = '#ffffff';
        g.fillRect(sx - r, sy, r * 2 + 1, 1); g.fillRect(sx, sy - r, 1, r * 2 + 1);
      }
    }
    // tagline
    if (this.phase === 'press' && R.bottom + 12 < this.bg.ground - 40)
      drawText(g, 'the park has something to say', Math.floor(screen.W / 2), R.bottom + 1, '#ffffff', { align: 'center', outline: '#3a5a8a' });
    // press Z (or the pad's confirm button / Tap A)
    if (this.phase === 'press' && (this.pressT % 1.0) < 0.68) {
      const y = Math.min(this.bg.ground - 24, R.bottom + 26);
      drawText(g, confirmPrompt(), Math.floor(screen.W / 2), y, '#fff7c0', { align: 'center', outline: '#2b1d3a' });
    }
    // credit line + controls bar (new players see the keys before they press anything)
    drawText(g, 'A Bellwether Park Production', Math.floor(screen.W / 2), screen.H - 24, '#ffffff', { align: 'center', shadow: '#2f5a3a' });
    drawControls(g, screen.H - 11);
    if (this.phase === 'menu') this.host.draw(g);
  }

  // ---------------------------------------------------------- menus
  slots() { return [1, 2, 3].map(n => GameState.summary(n)); }

  async mainFlow() {
    const host = this.host;
    for (;;) {
      const any = this.slots().some(Boolean);
      const items = [
        { label: 'Continue', disabled: !any },
        { label: 'New Game' },
        { label: 'Erase Data', disabled: !any },
      ];
      const menu = new Menu(items, { start: any ? 0 : 1 });
      const panel = new MenuPanel(menu, { place: m => { const { w } = m.size(); m.x = Math.floor((screen.W - w) / 2); m.y = Math.min(this.logoRect().bottom + 12, screen.H - 70); } });
      const r = await host.wait(panel);
      host.remove(panel);
      if (r < 0) { this.phase = 'press'; this.pressT = 0; return; }
      const mode = ['continue', 'new', 'erase'][r];
      const res = await this.fileSelect(mode);
      if (res === 'started') return;
    }
  }

  async fileSelect(mode) {
    const host = this.host, game = this.game;
    const fp = new FilePanel(this, mode);
    for (;;) {
      fp.refresh();
      const slot = await host.wait(fp);
      if (slot == null) { host.remove(fp); return null; }
      const sum = GameState.summary(slot);
      if (mode === 'continue') {
        if (!sum) { sfx.buzz(); continue; }
        host.remove(fp);
        this.phase = 'leaving';
        sfx.save();
        if (game.loadGame) game.loadGame(slot); else console.warn('menus: game.loadGame missing');
        return 'started';
      }
      if (mode === 'new') {
        if (sum) {
          const ask = new AskPanel(`File ${slot} already has a game in it. Start over? The old file goes away.`, ['No', 'Yes'], { y: h => Math.min(screen.H - h - 6, fp.rect().y + fp.rect().h - 10) });
          const a = await host.wait(ask); host.remove(ask);
          if (a !== 1) continue;
          GameState.erase(slot);
        }
        host.remove(fp);
        this.phase = 'leaving';
        if (game.startNewGame) game.startNewGame(slot); else console.warn('menus: game.startNewGame missing');
        return 'started';
      }
      if (mode === 'erase') {
        if (!sum) { sfx.buzz(); continue; }
        const ask = new AskPanel(`Erase File ${slot}? This cannot be undone. Shelly's mom will not be told.`, ['No', 'Yes'], { y: h => Math.min(screen.H - h - 6, fp.rect().y + fp.rect().h - 10) });
        const a = await host.wait(ask); host.remove(ask);
        if (a === 1) {
          GameState.erase(slot); sfx.cancel();
          if (!this.slots().some(Boolean)) { host.remove(fp); return null; }
        }
      }
    }
  }
}

// The three save files. Resolves with a slot number or null (back).
class FilePanel {
  constructor(title, mode) {
    this.title = title; this.mode = mode;
    this.sums = [1, 2, 3].map(n => GameState.summary(n));
    const k = mode === 'new' ? this.sums.findIndex(x => !x) : this.sums.findIndex(Boolean);
    this.i = Math.max(0, k);
  }
  refresh() {
    this.sums = [1, 2, 3].map(n => GameState.summary(n));
    if (!this.usable(this.i)) { const k = [0, 1, 2].find(j => this.usable(j)); if (k != null) this.i = k; }
  }
  rect() {
    const w = Math.min(screen.uiW - 16, 300), rowH = 28, h = rowH * 3 + 12;
    const R = this.title.logoRect();
    const y = clamp(R.bottom + 6, 14, screen.H - h - 6);
    return { x: screen.uiX + Math.floor((screen.uiW - w) / 2), y, w, h, rowH };
  }
  usable(k) { return this.mode === 'new' || !!this.sums[k]; }
  update() {
    const prev = this.i;
    if (repeat('down')) this.i = (this.i + 1) % 3;
    if (repeat('up')) this.i = (this.i + 2) % 3;
    if (this.i !== prev) sfx.cursor();
    if (pressed('a')) {
      if (!this.usable(this.i)) { sfx.buzz(); return; }
      sfx.confirm(); done(this, this.i + 1);
    } else if (pressed('b')) { sfx.cancel(); done(this, null); }
  }
  draw(g, active) {
    const { x, y, w, h, rowH } = this.rect();
    const f = F();
    const title = this.mode === 'continue' ? 'Continue which file?' : this.mode === 'new' ? 'Start in which file?' : 'Erase which file?';
    drawWindow(g, x, y, w, h, { title });
    for (let k = 0; k < 3; k++) {
      const s = this.sums[k];
      const ry = y + 9 + k * rowH;
      const dim = !this.usable(k);
      if (k > 0) { g.fillStyle = f.shade; g.fillRect(x + 8, ry - 4, w - 16, 1); }
      drawText(g, String(k + 1), x + 18, ry + 6, dim ? f.dim : f.hi);
      if (k === this.i) active ? drawCursor(g, x + 8, ry + 6) : drawText(g, '▶', x + 8, ry + 6, f.dim);
      const tx = x + 30;
      if (!s) { drawText(g, '- empty file -', tx, ry + 6, f.dim); continue; }
      const spritesW = Math.min(5, s.party.length) * 14 + 6;
      drawText(g, ellipsize(chapterLabel(s.chapter, s.chapterTitle), w - (tx - x) - spritesW - 8), tx, ry + 1, dim ? f.dim : f.text);
      drawText(g, `Lv ${s.lv}`, tx, ry + 12, f.dim);
      drawText(g, fmtTime(s.time), tx + 36, ry + 12, f.dim);
      s.party.slice(0, 5).forEach((id, j) => {
        const img = frameOf(id, 'down', 'idle');
        if (!img) return;
        const sx = x + w - 10 - (s.party.slice(0, 5).length - j) * 14;
        g.drawImage(img, sx - 1, ry + rowH - 5 - img.height);
      });
    }
  }
}

// =================================================================== PAUSE MENU
const CMDS = ['Goods', 'Equip', 'Status', 'Friends', 'Errands', 'Map', 'Settings'];
// Errands = content/sidequests.js SQ_LOG. Loaded on first pause, never at module load: sidequests.js must
// evaluate after the region files (content/index.js order). No module / no export -> the command is hidden.
let sqMod = null, sqLoad = null;
function loadErrands() {
  if (!sqLoad) sqLoad = import('../content/sidequests.js').then(m => { sqMod = m; return m; }).catch(() => null);
  return sqLoad;
}
function errandLog() { const l = sqMod?.SQ_LOG; return Array.isArray(l) && l.length ? l : null; }
// test hook (tools/menutest.js): supply a log without importing sidequests.js (which pulls in main.js)
export function setErrandLog(list) { sqMod = { SQ_LOG: list }; sqLoad = Promise.resolve(sqMod); }
const pauseCmds = () => CMDS.filter(c => c !== 'Errands' || errandLog());

export function openPauseMenu(game) {
  return new Promise(resolve => {
    const sc = new PauseScene(game, () => { game.pop(sc); resolve(); });
    game.push(sc);
    sfx.open?.();
  });
}

class PauseScene {
  constructor(game, close) {
    this.game = game; this.state = game.state; this.close = close;
    this.name = 'pause'; this.drawBelow = true;
    this.host = new Host();
    this.boxSel = null; this.boxMark = null;
    this.cmds = pauseCmds();
    this.cmd = new Menu(this.cmds, { cols: 2 });
    this.cmdPanel = new MenuPanel(this.cmd, { closeOnMenu: true, place: m => { m.x = 8; m.y = 8; } });
    if (!sqMod) loadErrands().then(() => {   // first pause: add Errands once the log arrives
      const next = pauseCmds();
      if (next.length === this.cmds.length) return;
      const cur = this.cmds[this.cmd.i];
      this.cmds = next; this.cmd.items = next.map(label => ({ label }));
      this.cmd.i = Math.max(0, next.indexOf(cur));
    });
    this.run().catch(e => { console.error(e); }).finally(() => this.close());
  }
  // shared geometry
  L() {
    const cs = this.cmd.size();
    const top = 8 + cs.h + 4;
    const boxes = this.hideBoxes() ? screen.H - 4 : boxLayout(this.state).y - 4;
    return { cmdW: cs.w, cmdH: cs.h, top, bottom: boxes };
  }
  hideBoxes() { return this.host.panels.some(p => p.hideBoxes); }
  update(dt) { this.host.update(dt); }
  draw(g) {
    const L = this.L(), f = F(), st = this.state;
    // a full-page panel narrowed for the touch buttons no longer hides the windows behind it: leave them out
    if (screen.uiW < screen.W && this.host.panels.some(p => p.fullPage)) { this.host.draw(g); return; }
    // money + objective along the top
    const coins = `${st.coins}¢`;
    const mw = Math.max(textWidth(coins), 30) + 22;
    const mx = screen.W - 8 - mw;
    drawWindow(g, mx, 8, mw, L.cmdH);
    drawText(g, coins, mx + mw - 10, 15, f.text, { align: 'right' });
    drawText(g, st.chapter ? `Ch.${st.chapter}` : 'Prologue', mx + mw - 10, 26, f.dim, { align: 'right' });
    drawText(g, fmtTime(st.playTime), mx + mw - 10, 37, f.dim, { align: 'right' });
    const ox = 8 + L.cmdW + 4, ow = mx - 4 - ox;
    if (ow > 50) {
      drawWindow(g, ox, 8, ow, L.cmdH);
      const obj = st.objective || 'Enjoy the park. Something is off, though.';
      let lines = wrapText(obj, ow - 22);
      const maxL = Math.max(1, Math.floor((L.cmdH - 12) / LINE_H));
      if (lines.length > maxL) { lines = lines.slice(0, maxL); lines[maxL - 1] = ellipsize(lines[maxL - 1] + '…', ow - 22); }
      drawText(g, '★', ox + 8, 15, f.hi);
      lines.forEach((l, i) => drawText(g, l, ox + 17, 15 + i * LINE_H, st.objective ? f.text : f.dim));
    }
    this.boxSel = null; this.boxMark = null;
    // panels (the command menu is the first one)
    this.host.draw(g);
    if (!this.hideBoxes()) drawPartyBoxes(g, st, { sel: this.boxSel, mark: this.boxMark });
  }

  // ---------------------------------------------------------- helpers
  msg(text, o = {}) {
    const p = new MessagePanel(text, this.game, { y: h => this.L().bottom - h, ...o });
    return this.host.wait(p).then(() => this.host.remove(p));
  }
  async ask(text, options = ['Yes', 'No'], o = {}) {
    const p = new AskPanel(text, options, { y: h => this.L().bottom - h, ...o });
    const r = await this.host.wait(p); this.host.remove(p); return r;
  }
  async pick(labels, x, y) {
    const m = new Menu(labels);
    const p = new MenuPanel(m, { place: mm => { const { w, h } = mm.size(); mm.x = clamp(x, 4, screen.W - w - 4); mm.y = clamp(y, 4, this.L().bottom - h); } });
    const r = await this.host.wait(p); this.host.remove(p); return r;
  }
  async target(prompt, filter) {
    const st = this.state;
    if (st.party.length === 1) { const m = st.members[st.party[0]]; return !filter || filter(m) ? m : null; }
    const p = new TargetPanel(this, prompt, { filter });
    const r = await this.host.wait(p); this.host.remove(p); return r;
  }

  async run() {
    for (;;) {
      const i = await this.host.wait(this.cmdPanel);
      if (i == null || i < 0) break;
      const c = this.cmds[i];
      if (c === 'Goods') await this.goods();
      else if (c === 'Equip') await this.equip();
      else if (c === 'Status') await this.status();
      else if (c === 'Friends') await this.friends();
      else if (c === 'Errands') { const p = new ErrandsPanel(this); await this.host.wait(p); this.host.remove(p); }
      else if (c === 'Settings') await this.settings();
      else if (c === 'Map') { try { const wm = await import('./worldmap.js'); await wm.openWorldMap(this.game); } catch (e) { console.error(e); } }
    }
  }

  // ---------------------------------------------------------- Goods
  async goods() {
    const st = this.state, host = this.host;
    if (!st.bag.length) { await this.msg('The bag is empty. Not even a crumb.'); return; }
    const menu = new Menu([], { window: false }); // window + "Goods n/24" tab drawn in `under`
    const listW = () => clamp(Math.floor(screen.uiW * 0.46), 136, 190);
    const syncItems = () => {
      menu.items = st.bag.map(b => {
        const it = ITEMS[b.id];
        return { label: ellipsize(itemName(b.id), listW() - 40), right: b.n > 1 ? `x${b.n}` : '', color: it?.kind === 'key' ? F().hi : undefined };
      });
      menu.i = clamp(menu.i, 0, Math.max(0, menu.items.length - 1));
    };
    const panel = new MenuPanel(menu, {
      place: m => {
        const L = this.L();
        m.x = screen.uiX + 8; m.y = L.top + 10; m.w = listW();
        m.maxRows = Math.max(2, Math.floor((L.bottom - m.y - 12) / m.rowH));
        m.scroll = clamp(m.scroll, 0, Math.max(0, m.rows - m.maxRows));
      },
      under: (g, active, m) => {
        const { w, h } = m.size(), full = st.bag.length >= BAG_MAX;
        drawWindow(g, m.x, m.y - 6, w, h + 6, { title: `Goods ${st.bag.length}/${BAG_MAX}` });
        if (full) drawText(g, `${st.bag.length}/${BAG_MAX}`, m.x + 12 + textWidth('Goods '), m.y - 9, DOWN);
      },
      over: (g, active, m) => {
        const b = st.bag[m.i]; if (!b) return;
        const it = ITEMS[b.id];
        const L = this.L(), { h } = m.size();
        const x = m.x + m.w + 4, w = screen.uiX + screen.uiW - 8 - x;
        if (w < 60) return;
        const f = F();
        const lines = wrapText(itemInfo(it) || '...', w - 20);
        const who = (it?.kind === 'gear' || it?.kind === 'charm') && it.who ? 'For: ' + it.who.map(memberName).join(', ') : '';
        const extra = who ? wrapText(who, w - 20) : [];
        const wh = Math.min(h, (lines.length + extra.length) * LINE_H + 14);
        const top = m.y - 6;
        drawWindow(g, x, top, w, Math.max(wh, 25));
        lines.concat(extra).forEach((l, i) => { if (7 + i * LINE_H < wh - 8) drawText(g, l, x + 10, top + 7 + i * LINE_H, i >= lines.length ? f.dim : f.text); });
      },
    });
    syncItems();
    for (;;) {
      if (!st.bag.length) break;
      syncItems();
      const r = await host.wait(panel);
      if (r == null || r < 0) break;
      const id = st.bag[r]?.id; if (!id) continue;
      const it = ITEMS[id] || { name: itemName(id), kind: 'key' };
      const rowY = menu.y + 7 + (r - menu.scroll) * menu.rowH;
      const a = await this.pick(['Use', 'Drop', 'Info'], menu.x + menu.w - 30, rowY - 6);
      if (a === 0) await this.useItem(id, it);
      else if (a === 1) {
        if (it.kind === 'key') { await this.msg(it.dropText || 'Better hang on to that. It seems important.'); continue; }
        const y = await this.ask(`Leave the ${it.name} here for someone who needs it?`, ['Yes', 'No'], { start: 1 });
        if (y === 0) { st.take(id, 1); sfx.cancel(); await this.msg(`Left the ${it.name} on a bench. Someone will be thrilled.`); }
      } else if (a === 2) await this.msg(itemInfo(it) || 'It is what it is.');
    }
    host.remove(panel);
  }

  async useItem(id, it) {
    const st = this.state;
    const kind = it.kind;
    if (kind === 'key') { await this.msg(it.useText || "You can't use that here."); return; }
    if (kind === 'battle') { await this.msg(it.useText || `Save the ${it.name} for a scuffle.`); return; }
    if (kind === 'gear' || kind === 'charm') {
      const m = await this.target(`Who wears the ${it.name}?`, mm => canUse(it, mm));
      if (!m) return;
      const err = equipItem(st, m, kind, id);
      if (err) { sfx.buzz(); await this.msg(err); return; }
      sfx.item(); await this.msg(`${m.name} ${kind === 'gear' ? 'put on' : 'tucked away'} the ${it.name}. ${statLine(it.stats)}`.trim());
      return;
    }
    if (!(it.heal || it.pp || it.cure || it.revive)) {
      await this.msg(kind === 'snack' ? `Better save the ${it.name} for making a new friend.` : (it.useText || "You can't use that here."));
      return;
    }
    if (it.target === 'allAllies' || it.target === 'all') {
      const texts = [];
      let any = false;
      for (const mid of st.party) { const r = useFood(st, it, st.members[mid]); if (r.ok) { any = true; texts.push(r.text.replace(/^.*? the .*?\. /, '')); } }
      if (!any) { sfx.buzz(); await this.msg('Everyone is already feeling great.'); return; }
      st.take(id, 1); sfx.heal();
      await this.msg(`Everyone shared the ${it.name}. ${[...new Set(texts)].join(' ')}`);
      return;
    }
    const m = await this.target(`Who gets the ${it.name}?`, it.revive && !it.heal ? (mm => mm.hp <= 0) : null);
    if (!m) return;
    const r = useFood(st, it, m);
    if (r.ok) { st.take(id, 1); sfx.heal(); } else sfx.buzz();
    await this.msg(r.text);
  }

  // ---------------------------------------------------------- Equip
  async equip() {
    const st = this.state, host = this.host;
    let mi = 0;
    if (st.party.length > 1) {
      const m = await this.target('Whose gear?');
      if (!m) return;
      mi = st.party.indexOf(m.id);
    }
    const member = () => st.members[st.party[mi]];
    let preview = null; // {slot, id|null}
    const slotMenu = new Menu([{ label: '' }, { label: '' }], { window: false }); // window drawn in `under` (with name tab)
    const leftW = () => clamp(Math.floor(screen.uiW * 0.55), 170, 250);
    const sync = () => {
      const m = member();
      slotMenu.items = [
        { label: 'Gear   ' + (m.equip.gear ? ellipsize(itemName(m.equip.gear), leftW() - 64) : '-') },
        { label: 'Charm  ' + (m.equip.charm ? ellipsize(itemName(m.equip.charm), leftW() - 64) : '-') },
      ];
    };
    const drawStats = (g) => {
      const m = member(), L = this.L(), f = F();
      const x = screen.uiX + 8 + leftW() + 4, w = screen.uiX + screen.uiW - 8 - x;
      if (w < 70) return;
      const h = STATS.length * LINE_H + 14, top = L.top + 4;
      drawWindow(g, x, top, w, h);
      STATS.forEach(([k, lbl], i) => {
        const yy = top + 7 + i * LINE_H;
        const cur = st.stat(m, k);
        drawText(g, lbl, x + 10, yy, f.dim);
        drawText(g, String(cur), x + 56, yy, f.text, { align: 'right' });
        if (preview) {
          const old = ITEMS[m.equip[preview.slot]]?.stats?.[k] || 0;
          const nw = preview.id ? (ITEMS[preview.id]?.stats?.[k] || 0) : 0;
          const v = cur - old + nw;
          const col = v > cur ? UP : v < cur ? DOWN : f.dim;
          drawText(g, v > cur ? '↑' : v < cur ? '↓' : '=', x + 62, yy, col);
          drawText(g, String(v), x + 86, yy, col, { align: 'right' });
        }
      });
      // description of the hovered thing
      const id = preview ? preview.id : null;
      const it = id && ITEMS[id];
      if (it && top + h + 30 < L.bottom) {
        const lines = wrapText(it.desc || '', w - 20).slice(0, Math.floor((L.bottom - top - h - 18) / LINE_H));
        if (lines.length) {
          drawWindow(g, x, top + h + 4, w, lines.length * LINE_H + 14);
          lines.forEach((l, i) => drawText(g, l, x + 10, top + h + 11 + i * LINE_H, f.text));
        }
      }
    };
    const slotPanel = new MenuPanel(slotMenu, {
      place: m => { const L = this.L(); m.x = screen.uiX + 8; m.y = L.top + 10; m.w = leftW(); },
      onKey: () => {
        if (st.party.length > 1 && (repeat('left') || repeat('right'))) {
          mi = (mi + (btn('left') ? st.party.length - 1 : 1)) % st.party.length; sfx.cursor(); sync(); return true;
        }
        return false;
      },
      under: (g, active, m) => {
        const mem = member(), f = F();
        const { w, h } = m.size();
        drawWindow(g, m.x, m.y - 6, w, h + 6, { title: st.party.length > 1 ? `< ${mem.name} >` : mem.name });
        if (!preview) drawStats(g);
      },
    });
    slotPanel.hideBoxes = true;
    for (;;) {
      sync();
      const r = await host.wait(slotPanel);
      if (r == null || r < 0) break;
      const m = member(), slot = r === 0 ? 'gear' : 'charm';
      const cands = [...new Set(st.bag.filter(b => ITEMS[b.id]?.kind === slot && canUse(ITEMS[b.id], m)).map(b => b.id))];
      const items = cands.map(id => ({ label: ellipsize(itemName(id), leftW() - 40), right: st.count(id) > 1 ? `x${st.count(id)}` : '' }));
      if (m.equip[slot]) items.push({ label: '(Take it off)', color: F().dim });
      if (!items.length) { sfx.buzz(); await this.msg(`Nothing in the bag fits ${m.name}'s ${slot} slot.`, { y: h => this.L().bottom - h }); continue; }
      const cm = new Menu(items, {
        onMove: i => { preview = { slot, id: i < cands.length ? cands[i] : null }; },
      });
      preview = { slot, id: cands.length ? cands[0] : null };
      const cp = new MenuPanel(cm, {
        place: mm => {
          const L = this.L(), sh = slotMenu.size().h;
          mm.x = screen.uiX + 8; mm.y = L.top + 10 + sh + 4; mm.w = leftW();
          mm.maxRows = Math.max(2, Math.floor((L.bottom - mm.y - 12) / mm.rowH));
        },
        under: (g) => drawStats(g),
      });
      cp.hideBoxes = true;
      const c = await host.wait(cp); host.remove(cp);
      preview = null;
      if (c == null || c < 0) continue;
      const err = c < cands.length ? equipItem(st, m, slot, cands[c]) : unequipItem(st, m, slot);
      if (err) { sfx.buzz(); await this.msg(err); } else sfx.item();
    }
    host.remove(slotPanel);
  }

  // ---------------------------------------------------------- Status
  async status() {
    const p = new StatusPanel(this);
    await this.host.wait(p); this.host.remove(p);
  }
  // ---------------------------------------------------------- Friends
  async friends() {
    const st = this.state, host = this.host;
    const fp = new FriendsPanel(this);
    for (;;) {
      const r = await host.wait(fp);
      if (r == null || r < 0) break;
      const id = fp.ids[r], pal = PALS[id];
      if (!st.pals[id]) { sfx.buzz(); continue; }
      const isPal = st.pal === id;
      const a = await this.ask(isPal ? `Send ${pal.name} home for a nap?` : `Take ${pal.name} along as your Pal?`, ['Yes', 'No'], { y: h => screen.H - h - 12 });
      if (a !== 0) continue;
      st.pal = isPal ? null : id;
      if (!isPal) sfx.friend(); else sfx.cancel();
      try { const ow = this.game.overworld; if (ow?.syncPal) ow.syncPal(); else ow?.rebuildParty?.(); } catch (e) { console.warn(e); }
      fp.flash = isPal ? `${pal.name} waddled off home.` : `${pal.name} is your Pal now!`;
      fp.flashT = 2.2;
    }
    host.remove(fp);
  }
  // ---------------------------------------------------------- Settings
  async settings() {
    const p = new SettingsPanel(this);
    await this.host.wait(p); this.host.remove(p);
  }
}

// ------------------------------------------------------------------ Status panel
class StatusPanel {
  constructor(scene) { this.scene = scene; this.mi = 0; this.si = 0; this.hideBoxes = true; this.fullPage = true; }
  get st() { return this.scene.state; }
  update() {
    const n = this.st.party.length;
    const prev = this.mi;
    if (repeat('left')) this.mi = (this.mi + n - 1) % n;
    if (repeat('right')) this.mi = (this.mi + 1) % n;
    if (this.mi !== prev) { sfx.cursor(); this.si = 0; }
    const m = this.st.members[this.st.party[this.mi]];
    const ns = m.skills.length, ps = this.si;
    if (ns) {
      if (repeat('down')) this.si = (this.si + 1) % ns;
      if (repeat('up')) this.si = (this.si + ns - 1) % ns;
      if (this.si !== ps) sfx.cursor();
    }
    if (pressed('b') || pressed('menu')) { sfx.cancel(); done(this); }
  }
  draw(g) {
    const st = this.st, f = F();
    const m = st.members[st.party[this.mi]];
    const def = MEMBERS[m.id] || {};
    const x = screen.uiX + 8, y = 8, w = screen.uiW - 16, h = screen.H - 16;
    drawWindow(g, x, y, w, h);
    // header
    const img = frameOf(m.id, 'down', Math.floor(performance.now() / 2200) % 7 === 0 ? 'blink' : 'idle');
    if (img) g.drawImage(img, x + 10, y + 30 - img.height);
    drawText(g, m.name, x + 34, y + 8, f.text);
    drawText(g, `Lv ${m.lv}`, x + 34 + textWidth(m.name) + 8, y + 8, f.hi);
    if (def.species) drawText(g, def.species, x + 34, y + 19, f.dim);
    if (st.party.length > 1) drawText(g, `< ${this.mi + 1}/${st.party.length} >`, x + w - 10, y + 8, f.dim, { align: 'right' });
    const sts = statusNames(m);
    drawText(g, sts.length ? sts.join(', ') : (m.hp <= 0 ? 'Tuckered out' : 'Feeling fine'), x + w - 10, y + 19, sts.length || m.hp <= 0 ? DOWN : f.dim, { align: 'right' });
    g.fillStyle = f.shade; g.fillRect(x + 8, y + 32, w - 16, 1);
    // left column: vitals & stats
    let ly = y + 37;
    const col1 = x + 12, colW = Math.min(124, Math.floor(w * 0.42));
    const kv = (k, v, col, vc) => { drawText(g, k, col1, ly, f.dim); drawText(g, v, col1 + colW - 14, ly, vc || f.text, { align: 'right' }); ly += LINE_H - 1; };
    kv('HP', `${m.hp}/${m.maxhp}`, null, m.hp <= 0 ? DOWN : null);
    kv('PP', `${m.pp}/${m.maxpp}`);
    ly += 3;
    for (const [k, lbl] of STATS) {
      const v = st.stat(m, k), base = m[k] || 0;
      drawText(g, lbl, col1, ly, f.dim);
      drawText(g, String(v), col1 + colW - 14, ly, v > base ? UP : v < base ? DOWN : f.text, { align: 'right' });
      ly += LINE_H - 1;
    }
    ly += 3;
    kv('EXP', String(m.exp));
    kv('Next', String(st.expToNext(m)));
    const descTop = y + h - 8 - LINE_H * 2 - 4;
    const gearLeft = ly + LINE_H * 2 < descTop;
    if (gearLeft) {
      ly += 3;
      kv('Gear', ellipsize(m.equip.gear ? itemName(m.equip.gear) : '-', colW - 38));
      kv('Charm', ellipsize(m.equip.charm ? itemName(m.equip.charm) : '-', colW - 38));
    }
    // right column: skills (and gear, when the left column is full)
    const sx = col1 + colW + 6, sw = x + w - 10 - sx;
    g.fillStyle = f.shade; g.fillRect(sx - 6, y + 36, 1, descTop - y - 40);
    drawText(g, 'Skills', sx + 4, y + 37, f.hi);
    let skillBottom = descTop;
    if (!gearLeft) {
      skillBottom = descTop - 2 * (LINE_H - 1) - 4;
      [['Gear', m.equip.gear], ['Charm', m.equip.charm]].forEach(([lbl, id], k) => {
        const yy = skillBottom + 2 + k * (LINE_H - 1);
        drawText(g, lbl, sx + 4, yy, f.dim);
        drawText(g, ellipsize(id ? itemName(id) : '-', sw - 40), sx + 38, yy, f.text);
      });
    }
    const maxRows = Math.max(1, Math.floor((skillBottom - (y + 49)) / (LINE_H - 1)));
    const scroll = clamp(this.si - maxRows + 1, 0, Math.max(0, m.skills.length - maxRows));
    if (!m.skills.length) drawText(g, '(none yet)', sx + 12, y + 49, f.dim);
    m.skills.slice(scroll, scroll + maxRows).forEach((sid, k) => {
      const sk = SKILLS[sid] || { name: cap(sid) };
      const yy = y + 49 + k * (LINE_H - 1);
      const i = k + scroll;
      drawText(g, ellipsize(sk.name, sw - 40), sx + 12, yy, f.text);
      if (sk.pp != null) drawText(g, `${sk.pp}PP`, sx + sw, yy, f.dim, { align: 'right' });
      if (i === this.si) drawCursor(g, sx + 2, yy);
    });
    // description strip
    g.fillStyle = f.shade; g.fillRect(x + 8, descTop - 3, w - 16, 1);
    const sk = SKILLS[m.skills[this.si]];
    const desc = sk ? (sk.desc || sk.text || '') : (def.bio || '');
    wrapText(desc, w - 24).slice(0, 2).forEach((l, i) => drawText(g, l, x + 12, descTop + 1 + i * LINE_H, f.text));
  }
}

// ------------------------------------------------------------------ Friend Book
class FriendsPanel {
  constructor(scene) {
    this.scene = scene; this.hideBoxes = true; this.fullPage = true;
    this.ids = Object.keys(PALS);
    this.i = 0; this.scroll = 0; this.flash = null; this.flashT = 0; this.t = 0;
  }
  get st() { return this.scene.state; }
  rect() {
    const x = screen.uiX + 8, y = 8, w = screen.uiW - 16, h = screen.H - 16;
    const lw = clamp(Math.floor(w * 0.4), 112, 150);
    const rows = Math.max(3, Math.floor((h - 32) / LINE_H));
    return { x, y, w, h, lw, rows };
  }
  update(dt) {
    this.t += dt;
    if (this.flashT > 0) this.flashT -= dt;
    const n = this.ids.length, prev = this.i;
    if (n) {
      if (repeat('down')) this.i = (this.i + 1) % n;
      if (repeat('up')) this.i = (this.i + n - 1) % n;
      if (repeat('right')) this.i = Math.min(n - 1, this.i + this.rect().rows);
      if (repeat('left')) this.i = Math.max(0, this.i - this.rect().rows);
      if (this.i !== prev) sfx.cursor();
    }
    if (pressed('a') && n) {
      if (!this.st.pals[this.ids[this.i]]) { sfx.buzz(); return; }
      sfx.confirm(); done(this, this.i);
    } else if (pressed('b') || pressed('menu')) { sfx.cancel(); done(this, -1); }
  }
  draw(g, active) {
    const st = this.st, f = F();
    const { x, y, w, h, lw, rows } = this.rect();
    const got = this.ids.filter(id => st.pals[id]).length;
    drawWindow(g, x, y, w, h, { title: 'Friend Book' });
    const ms = nextMilestone(st, got);
    let head = `${got}/${this.ids.length} friends`, hcol = f.dim;
    if (ms?.ready) {
      // auto tiers (battle.js grants them after the next win): the full book reads "complete", others "N reached"
      const auto = ms.auto || /friend book/i.test(ms.who || '');
      head += !auto ? ` · ${ms.count} reached! ${ms.who ? 'See ' + ms.who : 'Prize ready'}`
        : ms.count >= this.ids.length ? ' · complete! Prize soon' : ` · ${ms.count} reached! Prize soon`;
      hcol = f.hi;
    } else if (ms?.next) head += ` · next prize at ${ms.count}${ms.who && !/friend book/i.test(ms.who) ? ' (' + ms.who + ')' : ''}`;
    else if (ms?.all) { head += typeof st.flags?.['friends.title'] === 'string' ? ` · ${st.flags['friends.title']}` : ' · all prizes won!'; hcol = f.hi; }
    drawText(g, ellipsize(head, w - 100), x + w - 10, y + 5, hcol, { align: 'right' });
    if (!this.ids.length) { drawText(g, 'No friends to list yet.', x + 14, y + 22, f.dim); return; }
    // list
    this.scroll = clamp(this.scroll, this.i - rows + 1, this.i);
    this.scroll = clamp(this.scroll, 0, Math.max(0, this.ids.length - rows));
    for (let r = 0; r < rows && r + this.scroll < this.ids.length; r++) {
      const k = r + this.scroll, id = this.ids[k], pal = PALS[id];
      const yy = y + 18 + r * LINE_H;
      const known = st.pals[id], seen = known || st.friendsSeen?.[id];
      const num = String(k + 1).padStart(2, '0');
      drawText(g, num, x + 16, yy, f.dim);
      drawText(g, ellipsize(seen ? pal.name : '???', lw - 48), x + 32, yy, known ? f.text : f.dim);
      if (st.pal === id) drawText(g, '★', x + lw - 8, yy, f.hi);
      if (k === this.i) active ? drawCursor(g, x + 6, yy) : drawText(g, '▶', x + 6, yy, f.dim);
    }
    if (this.scroll > 0) drawText(g, '↑', x + lw - 8, y + 9, f.dim);
    if (this.scroll + rows < this.ids.length) drawText(g, '↓', x + lw - 8, y + h - 12, f.dim);
    g.fillStyle = f.shade; g.fillRect(x + lw, y + 10, 1, h - 18);
    // detail
    const id = this.ids[this.i], pal = PALS[id];
    const known = st.pals[id], seen = known || st.friendsSeen?.[id];
    const dx = x + lw + 8, dw = x + w - 10 - dx;
    const boxS = 40;
    drawWindow(g, dx, y + 14, boxS + 8, boxS + 8, { fill: f.inner });
    const spr = seen ? palSprite(pal, id) : null;
    if (spr) {
      let img = spr.frames[Math.floor(this.t * 3) % spr.frames.length];
      if (!known) img = tintCanvas(img, f.dim);
      const sc = Math.max(1, Math.min(2, Math.floor(boxS / Math.max(img.width, img.height))));
      const iw = img.width * sc, ih = img.height * sc;
      g.drawImage(img, dx + 4 + Math.floor((boxS - iw) / 2), y + 18 + boxS - ih, iw, ih);
    } else drawText(g, '?', dx + 4 + boxS / 2, y + 18 + boxS / 2 - 4, f.dim, { align: 'center' });
    const nx = dx + boxS + 14, nw = x + w - 10 - nx;
    drawText(g, ellipsize(seen ? pal.name : '???', nw), nx, y + 18, known ? f.text : f.dim);
    drawText(g, known ? (st.pal === id ? '★ Your Pal' : 'Friend') : seen ? 'Not friends yet' : 'Never met', nx, y + 29, known ? f.hi : f.dim);
    if (known && pal.assist) {
      drawText(g, 'Assist:', nx, y + 42, f.dim);
      drawText(g, ellipsize(pal.assist.name || '', nw - 36), nx + 34, y + 42, f.text);
    }
    let ty = y + 14 + boxS + 14;
    const maxY = y + h - 10 - (this.flashT > 0 ? LINE_H : 0);
    const para = (s, col) => { for (const l of wrapText(s, dw - 4)) { if (ty + 8 > maxY) return; drawText(g, l, dx + 2, ty, col); ty += LINE_H; } ty += 3; };
    if (known) {
      para(pal.desc || '', f.text);
      if (pal.assist?.text) para(fillAssist(pal.assist.text, pal.name), f.dim);
      if (ty + 8 <= maxY && active) para(`${confirmKey()}: ${st.pal === id ? 'send home' : 'make your Pal'}`, f.dim);
    } else if (seen) para(`You've met one. Wear it down in a scuffle, then offer a snack.`, f.dim);
    else para('Nobody has seen this one yet. It is out there somewhere, being a guy.', f.dim);
    if (this.flashT > 0) drawText(g, this.flash, dx + 2, y + h - 10 - LINE_H + 2, f.hi);
  }
}

function fillAssist(text, name) {
  return text.replace(/\{(\w+)\}/g, (_, k, off) => {
    if (k === 'pal') return name;
    const start = off === 0 || /[.!?]\s*$/.test(text.slice(0, off));
    return start ? 'The enemy' : 'the enemy';
  });
}

// ------------------------------------------------------------------ friend milestones
// Hook for collection rewards. data/pals.js may export
//   PAL_MILESTONES = [{ count: 5, label: 'Gourmet snacks', flag: 'sq.friend.5', who: 'Prof. Glimm' }, ...]
// (flag set = prize claimed). Without it we fall back to Prof. Glimm's 5/10/15 sidequest.
let palMod = null;
import('./data/pals.js').then(m => { palMod = m; }).catch(() => {});
export function friendMilestones() {
  const custom = palMod?.PAL_MILESTONES;
  if (Array.isArray(custom) && custom.length)
    return custom.map(m => ({ count: m.count ?? m.n, label: m.label || m.name || ITEMS[m.reward]?.name || 'a prize', flag: m.flag, who: m.who, auto: !!m.auto }));
  return [5, 10, 15].map(n => ({ count: n, label: 'a prize', flag: `sq.friend.${n}`, who: 'Prof. Glimm' }));
}
// -> {count, label, who, ready:true} (reached, unclaimed) | {count, ..., next:true} | {all:true} | null
export function nextMilestone(st, got) {
  const list = friendMilestones().filter(m => m.count > 0).sort((a, b) => a.count - b.count);
  if (!list.length) return null;
  const claimed = m => (m.flag ? !!st.flags?.[m.flag] : got >= m.count);
  const ready = list.find(m => got >= m.count && !claimed(m));
  if (ready) return { ...ready, ready: true };
  const next = list.find(m => !claimed(m));
  return next ? { ...next, next: true } : { all: true };
}

// ------------------------------------------------------------------ Errands (side quest log)
const REGION_NAME = { park: 'Bellwether Park', suburb: 'Green Shire', city: 'Downtown', construction: 'Lumen Site 1',
  lumen: 'Lumen HQ', under: 'Underground', bonus: 'Side trip', anywhere: 'Anywhere' };
function sqCall(fn, st, dflt) { try { return typeof fn === 'function' ? fn(st) : dflt; } catch { return dflt; } }
// tiny pixel check mark (the font has none)
function drawCheck(g, x, y, col) {
  g.fillStyle = col;
  g.fillRect(x + 5, y + 1, 1, 1); g.fillRect(x + 4, y + 2, 1, 1); g.fillRect(x + 3, y + 3, 1, 1);
  g.fillRect(x + 2, y + 4, 1, 1); g.fillRect(x + 1, y + 3, 1, 1); g.fillRect(x, y + 2, 1, 1);
}
class ErrandsPanel {
  constructor(scene) {
    this.scene = scene; this.hideBoxes = true; this.fullPage = true; this.i = 0; this.scroll = 0;
    // started & open first (SQ_LOG order), then done; never-started ones stay hidden (spoilers)
    const st = scene.state, open = [], done = [];
    for (const q of errandLog() || []) {
      if (!q || !sqCall(q.started, st, false)) continue;
      (sqCall(q.done, st, false) ? done : open).push(q);
    }
    this.nOpen = open.length; this.nDone = done.length;
    this.list = open.concat(done);
  }
  get st() { return this.scene.state; }
  rect() {
    const x = screen.uiX + 8, y = 8, w = screen.uiW - 16, h = screen.H - 16;
    const lw = clamp(Math.floor(w * 0.42), 118, 170);
    const rows = Math.max(3, Math.floor((h - 32) / LINE_H));
    return { x, y, w, h, lw, rows };
  }
  update() {
    const n = this.list.length, prev = this.i;
    if (n) {
      if (repeat('down')) this.i = (this.i + 1) % n;
      if (repeat('up')) this.i = (this.i + n - 1) % n;
      if (repeat('right')) this.i = Math.min(n - 1, this.i + this.rect().rows);
      if (repeat('left')) this.i = Math.max(0, this.i - this.rect().rows);
      if (this.i !== prev) sfx.cursor();
    }
    if (pressed('b') || pressed('menu')) { sfx.cancel(); done(this, -1); }
  }
  draw(g, active) {
    const st = this.st, f = F();
    const { x, y, w, h, lw, rows } = this.rect();
    drawWindow(g, x, y, w, h, { title: 'Errands' });
    const head = this.list.length ? `${this.nOpen} to do · ${this.nDone} done` : '';
    if (head) drawText(g, ellipsize(head, w - 100), x + w - 10, y + 5, this.nOpen ? f.dim : f.hi, { align: 'right' });
    if (!this.list.length) {
      wrapText('No errands yet. Bellwether is full of people who could use a hand: talk to everybody!', w - 32)
        .forEach((l, k) => drawText(g, l, x + 16, y + 22 + k * LINE_H, f.dim));
      return;
    }
    // list
    this.scroll = clamp(this.scroll, this.i - rows + 1, this.i);
    this.scroll = clamp(this.scroll, 0, Math.max(0, this.list.length - rows));
    for (let r = 0; r < rows && r + this.scroll < this.list.length; r++) {
      const k = r + this.scroll, q = this.list[k], isDone = k >= this.nOpen;
      const yy = y + 18 + r * LINE_H;
      drawText(g, '□', x + 16, yy, f.dim); if (isDone) drawCheck(g, x + 17, yy - 1, UP);
      drawText(g, ellipsize(q.title || q.id, lw - 36), x + 26, yy, isDone ? f.dim : f.text);
      if (k === this.i) active ? drawCursor(g, x + 6, yy) : drawText(g, '▶', x + 6, yy, f.dim);
    }
    if (this.scroll > 0) drawText(g, '↑', x + lw - 8, y + 9, f.dim);
    if (this.scroll + rows < this.list.length) drawText(g, '↓', x + lw - 8, y + h - 12, f.dim);
    g.fillStyle = f.shade; g.fillRect(x + lw, y + 10, 1, h - 18);
    // detail: title, where, status, then the hint (what to do next)
    const q = this.list[this.i], isDone = this.i >= this.nOpen;
    const dx = x + lw + 10, dw = x + w - 12 - dx, maxY = y + h - 12;
    let ty = y + 18;
    const para = (text, col) => { for (const l of wrapText(text, dw)) { if (ty + 8 > maxY) return; drawText(g, l, dx, ty, col); ty += LINE_H; } };
    para(q.title || q.id, f.text);
    drawText(g, REGION_NAME[q.region] || '', dx, ty, f.dim);
    if (isDone) { drawCheck(g, x + w - 21 - textWidth('Done'), ty, UP); drawText(g, 'Done', x + w - 12, ty, UP, { align: 'right' }); }
    ty += LINE_H + 2;
    g.fillStyle = f.shade; g.fillRect(dx, ty - 1, dw, 1); ty += 4;
    if (isDone) para('All wrapped up. Somebody out there is a little happier.', f.dim);
    else para(String(sqCall(q.hint, st, '') || 'Keep an eye out.'), f.text);
  }
}

// ------------------------------------------------------------------ Settings
class SettingsPanel {
  constructor(scene) { this.scene = scene; this.i = 0; this.hideBoxes = true; }
  get s() { return this.scene.state.settings; }
  apply() {
    if (this.scene.game.applySettings) this.scene.game.applySettings();
    else UI.flavor = this.s.flavor;
  }
  update() {
    const n = 4, prev = this.i;
    if (repeat('down')) this.i = (this.i + 1) % n;
    if (repeat('up')) this.i = (this.i + n - 1) % n;
    if (this.i !== prev) sfx.cursor();
    const d = (repeat('right') ? 1 : 0) - (repeat('left') ? 1 : 0);
    if (d) {
      const s = this.s;
      if (this.i === 0) { const k = FLAVOR_LIST.indexOf(s.flavor); s.flavor = FLAVOR_LIST[(Math.max(0, k) + d + FLAVOR_LIST.length) % FLAVOR_LIST.length]; }
      if (this.i === 1) s.textSpeed = clamp((s.textSpeed || 2) + d, 1, 3);
      if (this.i === 2) s.music = Math.round(clamp(s.music + d * 0.1, 0, 1) * 10) / 10;
      if (this.i === 3) s.sfx = Math.round(clamp(s.sfx + d * 0.1, 0, 1) * 10) / 10;
      this.apply();
      sfx.cursor();
    }
    if (pressed('b') || pressed('a') || pressed('menu')) { (pressed('a') ? sfx.confirm : sfx.cancel)(); done(this); }
  }
  draw(g, active) {
    const s = this.s, f = F();
    const w = Math.min(240, screen.uiW - 16), rowH = 15, h = rowH * 4 + 40;
    const x = screen.uiX + Math.floor((screen.uiW - w) / 2), y = Math.max(this.scene.L().top + 4, Math.floor((screen.H - h) / 2));
    drawWindow(g, x, y, w, h, { title: 'Settings' });
    const vx = x + 92, vw = w - 92 - 14;
    const rows = [
      ['Window', cap(s.flavor)],
      ['Text speed', SPEED_NAMES[s.textSpeed] || 'Normal'],
      ['Music', s.music],
      ['Sounds', s.sfx],
    ];
    rows.forEach(([lbl, v], k) => {
      const yy = y + 12 + k * rowH;
      drawText(g, lbl, x + 22, yy, f.text);
      if (k === this.i && active) drawCursor(g, x + 10, yy);
      if (typeof v === 'number') {
        const seg = 10, sw = Math.floor((vw - 4) / seg);
        for (let j = 0; j < seg; j++) {
          const on = j < Math.round(v * seg);
          g.fillStyle = on ? f.hi : f.shade;
          g.fillRect(vx + j * sw, yy + 1 + (on ? 0 : 2), sw - 1, on ? 6 : 2);
        }
      } else {
        const sel = k === this.i;
        drawText(g, v, vx + Math.floor(vw / 2), yy, f.text, { align: 'center' });
        if (sel) { drawText(g, '<', vx, yy, f.dim); drawText(g, '>', vx + vw - 4, yy, f.dim); }
      }
    });
    drawText(g, 'Left/Right to change', x + w / 2, y + h - 16, f.dim, { align: 'center' });
  }
}

// =================================================================== SHOP
const THANKS = ['Thank you kindly!', 'Pleasure doing business!', 'Enjoy! No refunds, but enjoy!', 'A fine choice. A really fine choice.'];
const SOLD = ["Sold! I'll find a shelf for it somewhere.", "Ooh, I'll take it. Probably.", 'Done! Nice doing business.'];

export function openShop(game, shopId) {
  return new Promise(resolve => {
    const prev = audio.current;
    const sc = new ShopScene(game, shopId, () => {
      game.pop(sc);
      if (sc.changedMusic && prev) playMusic(prev);
      resolve();
    });
    sc.changedMusic = music('shop');
    game.push(sc);
  });
}

class ShopScene {
  constructor(game, shopId, close) {
    this.game = game; this.state = game.state; this.close = close;
    this.name = 'shop'; this.drawBelow = true;
    this.shop = SHOPS[shopId] || { name: 'Shop', greeting: '', items: [] };
    this.host = new Host();
    this.talkText = ''; this.talkShown = 0; this.blip = 0;
    this.boxSel = null; this.boxMark = null;
    this.cmd = new Menu(['Buy', 'Sell', 'Leave']);
    this.cmdPanel = new MenuPanel(this.cmd, { closeOnMenu: true, place: m => { m.x = screen.uiX + 8; m.y = this.L().top; } });
    this.run().catch(e => console.error(e)).finally(() => this.close());
  }
  L() {
    const W = screen.W;
    const coins = `${this.state.coins}¢`;
    const mw = Math.max(textWidth(coins), textWidth(`Bag ${BAG_MAX}/${BAG_MAX}`)) + 22;
    const tw = W - 16 - mw - 4;
    const lines = wrapText(this.talkText, tw - 24);
    const th = Math.max(2, Math.min(4, lines.length) + (this.choice ? 1 : 0)) * LINE_H + 18;
    const ty = 14;
    return { mw, tw, th, ty, lines, top: ty + th + 4, bottom: boxLayout(this.state).y - 4 };
  }
  // shopkeeper talk: set text and type it. wait=true waits for A afterwards.
  say(text, wait = false) {
    this.talkText = text; this.talkShown = 0;
    if (!wait) return Promise.resolve();
    const p = { update: () => {
      const total = this.talkText.length;
      if (pressed('a') || pressed('b')) {
        if (this.talkShown < total) this.talkShown = total;
        else { sfx.cursor(); done(p); }
      }
    }, draw: () => {} , waitArrow: true };
    return this.host.wait(p).then(() => this.host.remove(p));
  }
  update(dt) {
    const total = this.talkText.length;
    if (this.talkShown < total) {
      const before = Math.floor(this.talkShown);
      this.talkShown = Math.min(total, this.talkShown + dt * textSpeed(this.game) * (btn('a') ? 2 : 1));
      if (Math.floor(this.talkShown) > before && ++this.blip % 2 === 0) sfx.talk();
    }
    this.host.update(dt);
  }
  draw(g) {
    const L = this.L(), f = F(), st = this.state;
    // talk window with shop name tab
    drawWindow(g, 8, L.ty, L.tw, L.th, { title: this.shop.name });
    let left = Math.floor(this.talkShown);
    L.lines.slice(-4).forEach((l, i) => {
      drawText(g, l.slice(0, Math.max(0, left)), 20, L.ty + 11 + i * LINE_H, f.text); left -= l.length + 1;
    });
    if (this.choice) {
      // Yes/No lives inside the talk window, so it never covers the item info
      const cy = L.ty + 11 + Math.min(4, L.lines.length) * LINE_H;
      let cx = 30;
      const q = this.choice.qty;
      this.choice.options.forEach((o, k) => {
        const label = q && k === 0 ? `${o} < x${q.n} > ${q.n * q.price}¢` : o;
        drawText(g, label, cx, cy, f.text);
        if (q && k === 0 && q.n * q.price > st.coins) drawText(g, `${q.n * q.price}¢`, cx + textWidth(label) - textWidth(`${q.n * q.price}¢`), cy, DOWN);
        if (k === this.choice.i) drawCursor(g, cx - 10, cy);
        cx += textWidth(label) + 22;
      });
    }
    const waiting = this.host.top()?.waitArrow && this.talkShown >= this.talkText.length;
    if (waiting && Math.floor(performance.now() / 300) % 2) drawText(g, '▼', 8 + L.tw - 14, L.ty + L.th - 11, f.hi);
    // money
    const mx = screen.W - 8 - L.mw;
    drawWindow(g, mx, L.ty, L.mw, L.th);
    drawText(g, `${st.coins}¢`, mx + L.mw - 10, L.ty + 9, f.text, { align: 'right' });
    drawText(g, `Bag ${st.bag.length}/${BAG_MAX}`, mx + L.mw - 10, L.ty + 20, st.bag.length >= BAG_MAX ? DOWN : f.dim, { align: 'right' });
    this.boxSel = null; this.boxMark = null;
    this.host.draw(g);
    drawPartyBoxes(g, st, { sel: this.boxSel, mark: this.boxMark });
  }
  // qty (optional) = {n, max, price}: option 0 becomes "Buy < x3 > 18¢"; Left/Right set the count, Up/Down pick.
  // start = initial cursor (buy/sell confirms start on No so mashing Z never spends money)
  async ask(options = ['Yes', 'No'], qty = null, start = 0) {
    const ch = this.choice = { options, i: start, qty };
    const p = {
      update: () => {
        const n = options.length, prev = ch.i;
        if (qty && ch.i === 0 && (repeat('left') || repeat('right'))) {
          const before = qty.n;
          qty.n = clamp(qty.n + (repeat('right') ? 1 : -1), 1, qty.max);
          sfx[qty.n !== before ? 'cursor' : 'buzz']();
        } else if (qty) {
          if (repeat('up') || repeat('down') || repeat('left') || repeat('right')) ch.i = (ch.i + 1) % n;
        } else {
          if (repeat('left') || repeat('up')) ch.i = (ch.i + n - 1) % n;
          if (repeat('right') || repeat('down')) ch.i = (ch.i + 1) % n;
        }
        if (ch.i !== prev) sfx.cursor();
        if (pressed('a')) { if (this.talkShown < this.talkText.length) { this.talkShown = this.talkText.length; return; } sfx.confirm(); done(p, ch.i); }
        else if (pressed('b')) { sfx.cancel(); done(p, -1); }
      },
      draw: () => {},
    };
    const r = await this.host.wait(p); this.host.remove(p);
    this.choice = null;
    return r;
  }
  async target(prompt, filter) {
    const st = this.state;
    const ok = st.party.filter(id => !filter || filter(st.members[id]));
    if (ok.length === 1 && st.party.length === 1) return st.members[ok[0]];
    const p = new TargetPanel(this, prompt, { filter });
    const r = await this.host.wait(p); this.host.remove(p); return r;
  }

  async run() {
    const sh = this.shop;
    await this.say(sh.greeting || "Welcome in! Everything's priced to move. Mostly away from me.");
    for (;;) {
      const r = await this.host.wait(this.cmdPanel);
      if (r == null || r < 0 || r === 2) break;
      if (r === 0) await this.buy(); else await this.sell();
      this.say(sh.again || 'Anything else?');
    }
    this.host.remove(this.cmdPanel);
    await this.say(sh.farewell || 'Come back anytime! Seriously. It gets very quiet in here.', true);
  }

  listPanel(menu, infoFor) {
    const listW = () => clamp(Math.floor(screen.uiW * 0.5), 150, 210);
    return new MenuPanel(menu, {
      place: m => {
        const L = this.L();
        m.x = screen.uiX + 8; m.y = L.top; m.w = listW();
        m.maxRows = Math.max(2, Math.floor((L.bottom - L.top - 12) / m.rowH));
        m.scroll = clamp(m.scroll, 0, Math.max(0, m.rows - m.maxRows));
      },
      over: (g, active, m) => {
        const info = infoFor(m.i); if (!info) return;
        const L = this.L(), f = F();
        const x = m.x + m.w + 4, w = screen.uiX + screen.uiW - 8 - x;
        if (w < 60) return;
        const lines = [];
        for (const [t, col, low] of info.lines) for (const l of wrapText(t, w - 20)) lines.push([l, col || f.text, low]);
        const maxL = Math.floor((L.bottom - L.top - 14) / LINE_H);
        // too long: drop low-priority lines (description tail, "Have") first
        for (let k = lines.length - 1; lines.length > maxL && k >= 0; k--) if (lines[k][2]) lines.splice(k, 1);
        const shown = lines.slice(0, maxL);
        drawWindow(g, x, L.top, w, shown.length * LINE_H + 14);
        shown.forEach(([l, col], i) => drawText(g, l, x + 10, L.top + 7 + i * LINE_H, col));
        if (active) this.boxMark = info.mark || null;
      },
    });
  }

  async buy() {
    const st = this.state, host = this.host;
    const ids = (this.shop.items || []).filter(id => ITEMS[id]);
    if (!ids.length) { await this.say("Shelves are bare today. The pigeons got here first.", true); return; }
    const menu = new Menu(ids.map(id => ({ label: ellipsize(itemName(id), 120), right: `${ITEMS[id].price || 0}¢` })));
    const f = () => F();
    const panel = this.listPanel(menu, i => {
      const it = ITEMS[ids[i]]; if (!it) return null;
      const lines = [[it.desc || '', null, true]];
      const sl = statLine(it.stats); if (sl && !/\b(OFF|DEF|SPD|GUTS|LUCK)\b/.test(it.desc || '')) lines.push([sl, UP]);
      if (it.kind === 'gear' || it.kind === 'charm') {
        const users = st.party.map(pid => st.members[pid]).filter(m => m && canUse(it, m));
        if (!users.length) lines.push(['For: ' + (it.who || []).map(memberName).join(', '), f().dim]);
        for (const m of users) lines.push(equipDelta(st, m, it.kind, ids[i]));
      }
      lines.push([`Have: ${st.count(ids[i])}`, f().dim, true]);
      if (!st.has(ids[i]) && st.bag.length >= BAG_MAX) lines.splice(1, 0, ['Bag full: sell or use something first.', DOWN]);
      return { lines, mark: (it.kind === 'gear' || it.kind === 'charm') ? (m => canUse(it, m)) : null };
    });
    this.say(this.shop.buyText || 'Take a look! Everything is fresh, or at least nearby.');
    for (;;) {
      panel.guard = 8;
      const r = await host.wait(panel);
      if (r == null || r < 0) break;
      const id = ids[r], it = ITEMS[id], price = it.price || 0;
      const single = it.kind === 'gear' || it.kind === 'charm' || it.kind === 'key';
      let a, qty = 1;
      if (single) {
        this.say(`The ${it.name}? That'll be ${price}¢. Deal?`);
        a = await this.ask(['Yes', 'No'], null, 1);
      } else {
        const max = clamp(price ? Math.floor(st.coins / price) : 9, 1, 9);
        this.say(`${it.name}, ${price}¢ each. How many? (Left/Right)`);
        const q = { n: 1, max, price };
        a = await this.ask(['Buy', 'No'], q, 1);
        qty = q.n;
      }
      if (a !== 0) { this.say('No worries. Browsing is free. For now.'); continue; }
      const cost = price * qty;
      if (st.coins < cost) { sfx.buzz(); this.say("Ooh. You're a little short. I'd spot you, but I'm also a little short."); continue; }
      if (!st.give(id, qty)) { sfx.buzz(); this.say("Your bag's stuffed. Have you considered owning less?"); continue; }
      st.coins -= cost; sfx.coin();
      this.say(qty > 1 ? `${it.name} x${qty}! ${THANKS[Math.floor(Math.random() * THANKS.length)]}` : THANKS[Math.floor(Math.random() * THANKS.length)]);
      if ((it.kind === 'gear' || it.kind === 'charm') && st.party.some(pid => canUse(it, st.members[pid]))) {
        this.say(`${THANKS[0]} Want to wear it out of the store?`);
        const w = await this.ask(['Yes', 'No']);
        if (w === 0) {
          const m = await this.target(`Who wears the ${it.name}?`, mm => canUse(it, mm));
          if (m) {
            const err = equipItem(st, m, it.kind, id);
            if (err) { sfx.buzz(); this.say(err); } else { sfx.item(); this.say(`Looking sharp, ${m.name}!`); }
          }
        } else this.say('Fair enough. It will keep.');
      }
    }
    host.remove(panel);
  }

  async sell() {
    const st = this.state, host = this.host;
    if (!st.bag.length) { await this.say("You've got nothing to sell! A clean bag is a happy bag.", true); return; }
    const value = id => Math.floor((ITEMS[id]?.price || 0) / 2);
    const sellable = id => ITEMS[id] && ITEMS[id].kind !== 'key' && value(id) > 0;
    const menu = new Menu([]);
    const sync = () => {
      menu.items = st.bag.map(b => ({ label: ellipsize(itemName(b.id), 104) + (b.n > 1 ? ` x${b.n}` : ''), right: sellable(b.id) ? `${value(b.id)}¢` : '--', color: sellable(b.id) ? undefined : F().dim }));
      menu.i = clamp(menu.i, 0, Math.max(0, menu.items.length - 1));
    };
    const panel = this.listPanel(menu, i => {
      const b = st.bag[i]; if (!b) return null;
      const it = ITEMS[b.id];
      if (!sellable(b.id)) return { lines: [[it?.kind === 'key' ? "I couldn't take that. It looks important to you." : "I couldn't give you anything for that. Sorry."]] };
      return { lines: [[it.desc || ''], [`Sells for ${value(b.id)}¢`, F().dim]] };
    });
    this.say(this.shop.sellText || "Let's see what you've got.");
    for (;;) {
      if (!st.bag.length) break;
      sync();
      panel.guard = 8;
      const r = await host.wait(panel);
      if (r == null || r < 0) break;
      const id = st.bag[r]?.id; if (!id) continue;
      if (!sellable(id)) { sfx.buzz(); this.say(ITEMS[id]?.kind === 'key' ? "Oh, I couldn't take that. It looks important." : "That's worth more to you than to me, friend."); continue; }
      const it = ITEMS[id], v = value(id);
      this.say(`I'll give you ${v}¢ for the ${it.name}. Fair?`);
      const a = await this.ask(['Yes', 'No'], null, 1);
      if (a !== 0) { this.say('Suit yourself!'); continue; }
      st.take(id, 1); st.coins += v; sfx.coin();
      this.say(SOLD[Math.floor(Math.random() * SOLD.length)]);
    }
    host.remove(panel);
  }
}

// =================================================================== GAME OVER
export class GameOverScene {
  constructor(game = window.game) {
    this.game = game; this.name = 'gameover';
    this.t = 0; this.host = new Host(); this.started = false;
    this.text = 'The party got overwhelmed and had to sit down for a while.';
    this.zs = [];
  }
  onEnter() { if (!music('gameover')) { try { /* no track: silence is fine */ } catch {} } }
  update(dt) {
    this.t += dt;
    if (Math.random() < dt * 2.2) this.zs.push({ x: Math.random(), t: 0, s: Math.random() < 0.5 ? 'z' : 'Z' });
    for (const z of this.zs) z.t += dt;
    this.zs = this.zs.filter(z => z.t < 3);
    if (!this.started && this.t > 0.6) { this.started = true; this.flow().catch(e => console.error(e)); }
    this.host.update(dt);
  }
  async flow() {
    const host = this.host, game = this.game;
    const msg = new MessagePanel(this.text, game, { y: h => screen.H - h - 8 });
    await host.wait(msg);
    host.remove(msg);
    const ask = new AskPanel('Continue?', ['Yes', 'No'], { y: h => screen.H - h - 8 });
    const r = await host.wait(ask);
    host.remove(ask);
    if (r === 0) {
      sfx.save();
      if (game.respawn) game.respawn(); else console.warn('menus: game.respawn missing');
    } else {
      if (game.toTitle) game.toTitle(); else game.replace(new TitleScene(game));
    }
  }
  draw(g) {
    const W = screen.W, H = screen.H, t = this.t;
    // dusk sky bands, a few stars, a crescent moon
    const gy = Math.floor(H * 0.52);
    const bands = ['#1a1534', '#1e1838', '#241c44', '#2c2250', '#34285a', '#3e2e62'];
    const bh = Math.ceil(gy / bands.length);
    bands.forEach((c, i) => { g.fillStyle = c; g.fillRect(0, i * bh, W, bh); });
    for (let i = 0; i < 30; i++) {
      const sx = (i * 97 + 13) % W, sy = (i * 53 + 7) % Math.floor(gy * 0.8);
      if ((Math.floor(t * 1.5 + i * 0.7) % 6) !== 0) { g.fillStyle = i % 3 ? '#8a88b8' : '#f4f0ff'; g.fillRect(sx, sy, 1, 1); }
    }
    disc(g, W - 60, 30, 11, '#f4eec8'); disc(g, W - 55, 27, 9, bands[1]);
    // far hills + tree silhouettes
    for (let x = 0; x < W; x++) {
      const top = Math.round(gy - 10 - 6 * Math.sin(x / 37) - 4 * Math.sin(x / 13 + 1));
      g.fillStyle = '#2a2a4a'; g.fillRect(x, top, 1, gy - top);
    }
    for (const [tx, r] of [[30, 12], [W * 0.78, 15], [W - 24, 10]]) {
      const X = Math.floor(tx);
      g.fillStyle = '#1e2038'; g.fillRect(X - 2, gy - 14, 4, 14); disc(g, X, gy - 14 - r, r, '#1e2038');
    }
    g.fillStyle = '#1f3a2e'; g.fillRect(0, gy, W, H - gy);
    g.fillStyle = '#284a38'; g.fillRect(0, gy, W, 2);
    g.fillStyle = '#3a3448'; g.fillRect(0, gy + 30, W, 12); // path
    g.fillStyle = '#463e56'; g.fillRect(0, gy + 30, W, 1);
    // everything below is drawn 2x
    const S = 2;
    const ids = (this.game.state?.party?.length ? this.game.state.party : PARTY_ORDER);
    const n = ids.length, gap = 18;
    const bw = n * gap + 12;
    const bx = Math.floor(W / 2 - (bw * S) / 2), seat = gy + 34;
    // lamp post with a warm pool of light
    const lx = bx - 22, lampY = seat - 62;
    for (let r = 46; r > 6; r -= 8) { g.globalAlpha = 0.06; disc(g, lx, lampY + 6, r, '#ffe9a0'); }
    g.globalAlpha = 0.12; g.fillStyle = '#ffe9a0'; g.fillRect(lx - 34, seat + 2, 68, 6); g.globalAlpha = 1;
    g.fillStyle = '#14101e'; g.fillRect(lx - 2, lampY, 4, seat + 4 - lampY);
    g.fillStyle = '#14101e'; g.fillRect(lx - 6, lampY - 4, 12, 9);
    g.fillStyle = (Math.floor(t * 9) % 37) ? '#ffe9a0' : '#e8c870'; g.fillRect(lx - 4, lampY - 2, 8, 5);
    // bench
    const R = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(bx + x * S, seat + y * S, w * S, h * S); };
    R(-1, -12, bw + 2, 4, '#14101e'); R(0, -11, bw, 2, '#6e4230'); R(0, -11, bw, 1, '#94603e');   // backrest
    R(-1, -2, bw + 2, 4, '#14101e'); R(0, -1, bw, 2, '#7a4a30'); R(0, -1, bw, 1, '#a8704c');       // seat
    R(3, 1, 3, 6, '#14101e'); R(bw - 6, 1, 3, 6, '#14101e');
    // the party, sitting, very tired (2x)
    ids.forEach((id, k) => {
      const img = frameOf(id, 'down', Math.floor(t * 0.7 + k * 1.3) % 5 === 0 ? 'blink' : 'idle');
      if (!img) return;
      const x = bx + (6 + k * gap) * S + Math.floor((gap * S - img.width * S) / 2);
      const sag = (Math.floor(t * 0.8 + k * 0.5) % 2) * S;
      g.drawImage(img, x, seat - img.height * S + 4 + sag, img.width * S, img.height * S);
    });
    for (const z of this.zs) {
      const x = Math.floor(bx + z.x * bw * S + Math.sin(z.t * 2) * 4), y = Math.floor(seat - 50 - z.t * 14);
      g.globalAlpha = Math.max(0, 1 - z.t / 3);
      drawText(g, z.s, x, y, '#c8c4f0');
      g.globalAlpha = 1;
    }
    this.host.draw(g);
  }
}

// =================================================================== CHAPTER CARD
export function chapterCard(game, n, title) {
  return new Promise(resolve => {
    const head = n === 0 ? 'Prologue' : typeof n === 'string' ? n : `Chapter ${n}`;
    const s = textWidth(title || '') * 2 + 8 <= screen.W - 24 ? 2 : 1;
    const word = title ? wordLetters(title, s, CARD_PAL) : null;
    const LEN = 2.7;
    const sc = {
      name: 'chapter', drawBelow: true, t: 0, out: -1, lastPop: -1,
      update(dt) {
        this.t += dt;
        const k = Math.floor((this.t - 0.55) / 0.045);
        if (word && k >= 0 && k < word.letters.length && k !== this.lastPop) { this.lastPop = k; if (k % 2 === 0) sfx.blip(1.2); }
        if (this.t > 0.35 && this.out < 0 && (pressed('a') || pressed('b'))) this.out = this.t;
        if (this.t >= LEN && this.out < 0) this.out = this.t;
        if (this.out >= 0 && this.t - this.out > 0.35) { game.pop(this); resolve(); }
      },
      draw(g) {
        const W = screen.W, H = screen.H;
        let a = Math.min(1, this.t / 0.25);
        if (this.out >= 0) a = Math.max(0, 1 - (this.t - this.out) / 0.35);
        g.globalAlpha = a;
        g.fillStyle = '#1a1230'; g.fillRect(0, 0, W, H);
        // slow diagonal stripes
        g.fillStyle = '#211838';
        const off = Math.floor(this.t * 8) % 16;
        for (let x = -H; x < W + H; x += 16) for (let y = 0; y < H; y += 2) g.fillRect(x + y + off, y, 6, 2);
        const cy = Math.floor(H / 2);
        // ribbon grows out from the centre in chunky steps
        const steps = Math.min(8, Math.floor(this.t / 0.05));
        const rw = Math.floor((W - 40) * steps / 8);
        g.fillStyle = '#f2d24a'; g.fillRect(Math.floor((W - rw) / 2), cy - 1, rw, 2);
        g.fillStyle = '#c89a28'; g.fillRect(Math.floor((W - rw) / 2), cy + 1, rw, 1);
        if (steps >= 8) for (const ex of [Math.floor((W - rw) / 2) - 8, Math.floor((W + rw) / 2) + 2]) drawText(g, '♦', ex, cy - 3, '#f2d24a');
        if (this.t > 0.3) drawText(g, head, Math.floor(W / 2), cy - 17, '#f2d24a', { align: 'center', shadow: '#000' });
        if (word) {
          const shown = Math.floor((this.t - 0.55) / 0.045) + 1;
          const x0 = Math.floor((W - word.w) / 2), y0 = cy + 8;
          const ls = word.letters.slice(0, Math.max(0, shown));
          ls.forEach((l, i) => { const hop = this.t - 0.55 - i * 0.045 < 0.09 ? -2 : 0; g.drawImage(l.img.back, x0 + l.x, y0 + hop); });
          ls.forEach((l, i) => { const hop = this.t - 0.55 - i * 0.045 < 0.09 ? -2 : 0; g.drawImage(l.img.front, x0 + l.x, y0 + hop); });
        }
        // a leaf drifting across
        const lx = Math.floor(((this.t * 40) % (W + 40)) - 20), ly = Math.floor(cy - 40 + Math.sin(this.t * 3) * 6);
        g.fillStyle = '#74c25a'; g.fillRect(lx, ly, 3, 2); g.fillRect(lx + 1, ly - 1, 2, 1);
        g.fillStyle = '#3f8a3e'; g.fillRect(lx + 3, ly + 1, 1, 1);
        g.globalAlpha = 1;
      },
    };
    game.push(sc);
  });
}
