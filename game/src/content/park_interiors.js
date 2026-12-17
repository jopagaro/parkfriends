// Bellwether Park — interiors: Ranger Bev's station, Shelly's home under the log,
// the Great Oak's root hollow, and Hector's toolshed.
// Owned by the park-interiors agent. Imported by park.js (which owns the outdoor map,
// the 'park_rangershop' shop and the spawns fromRanger / fromShellyHome / fromOak / fromShed).
// Flags set here: park.int.* only (presents, the one free coffee, Gran's acorn vault).
import { defineMap } from '../world/map.js';
import { T, TS } from '../art/terrain.js';
import { Pix, tone, done } from '../art/props.js';
import { SHOPS } from '../game/data/registry.js';
import { P, ART, stage, ch3Active, pick, talk, chime, phone, LOOK } from './park_common.js';

// ------------------------------------------------------------------ helpers
const WALL_ROW = 2;                                   // floor line of the back wall band
const bevHere = s => !!s.flag('park.metBev') && !ch3Active(s);
const quackFound = g => g.inParty('quack') || g.flag('ch6.done');
const look = table => talk(null, table);              // examine text from a stage table

// rotating remarks per NPC (not saved; just keeps repeat visits from repeating)
const ROT = {};
function cycle(key, list) { const i = (ROT[key] = (ROT[key] ?? -1) + 1) % list.length; return list[i]; }
// NPC chat: table entries are LISTS of remarks (each a string or a pages array), or function*(g)
function chat(name, key, table) {
  return function* (g) {
    const L = pick(g.state, table);
    if (!L) return;
    if (typeof L === 'function') { yield* L(g); return; }
    yield g.say(name, cycle(key + stage(g.state), L));
  };
}

// rug / doormat with its top-left corner on tile (tx, ty)
const rug = (m, tx, ty, w, h, color) => P(m, 'rug', tx, ty - 1, { w, h, color, dx: -8, solid: false });

// Interior shell: border everywhere, 2-row back wall band (wallface prop, or a plain
// terrain band if that prop is missing), floor, and a 2-wide exit in the bottom row.
function room(m, { w, h, floor, door, to, spawn, wall = 'plain', wallColor, border = T.VOID, band = T.BRICK }) {
  m.fill(border);
  m.rect(floor, 1, 3, w - 2, h - 4);
  m.rect(band, 1, 1, w - 2, 2);
  m.solid(1, 1, w - 2, 2);
  const o = { w: w - 2, style: wall, dx: -8, solid: false };
  if (wallColor) o.color = wallColor;
  P(m, 'wallface', 1, WALL_ROW, o);
  m.rect(floor, door, h - 1, 2, 1);
  m.warp(door, h - 1, 2, 1, to, spawn);
  // 'entrance' sits just inside the door, centred between the two door tiles
  m.spawn('entrance', door, h - 2, 'up');
  m.start(door, h - 2, 'up');
  if (m.spawnPoints?.entrance) m.spawnPoints.entrance.x += TS / 2;
  if (m.startPos) m.startPos.x += TS / 2;
}

// ------------------------------------------------------------------ decals
// Small one-off pixel pictures for things no shared prop covers (framed photos, a calendar,
// a wall map, signs, mowers...). Same painter + outline as src/art/props.js. They are pushed
// as ordinary prop handles (non-solid; use m.solid where they should block).
const INKL = '#2b1d3a';
const frameBox = (pc, x, y, w, h, c) => pc.box(x, y, w, h, tone(c, 0.3, 0.3));
const DEC = {
  // ---------------- ranger station
  parkmap: { w: 34, h: 24, paint(pc) {
    frameBox(pc, 1, 1, 32, 22, '#8a5a3c');
    pc.rect(3, 3, 28, 18, '#8fd070'); pc.hline(3, 30, 3, '#a8e088');
    pc.hline(3, 30, 13, '#ecd8a0'); pc.vline(17, 3, 20, '#ecd8a0'); pc.line(17, 13, 26, 6, '#ecd8a0');
    pc.ellipse(9, 8, 4.5, 3, '#5aa0e0'); pc.set(8, 7, '#a8d8f8');
    pc.rect(15, 11, 5, 5, '#d8d4e4'); pc.set(17, 13, '#5aa0e0');
    pc.ellipse(26, 6, 2.5, 2.5, '#3e8e48'); pc.set(25, 5, '#6ac060');
    for (const [x, y] of [[5, 17], [8, 18], [24, 17], [28, 15], [29, 10], [12, 4], [4, 13]]) pc.set(x, y, '#3e8e48');
    pc.rect(21, 16, 2, 2, '#e8484e');
    pc.set(10, 5, '#f2d24a'); pc.set(10, 4, '#e8484e');
  } },
  photo_bev: { w: 18, h: 16, paint(pc) {
    frameBox(pc, 1, 1, 16, 14, '#e0b040');
    pc.rect(3, 3, 12, 10, '#bfe0f0'); pc.rect(3, 10, 12, 3, '#7cc860');
    pc.rect(4, 4, 4, 1, '#a8844a'); pc.rect(5, 3, 2, 1, '#a8844a');
    pc.rect(5, 5, 2, 2, '#f0c8a0');
    pc.rect(4, 7, 4, 4, '#7a9a52'); pc.rect(4, 11, 4, 2, '#6a5a3a');
    pc.rect(8, 8, 2, 1, '#f0c8a0');
    pc.rect(10, 6, 4, 3, '#8a8a98'); pc.rect(10, 7, 4, 1, '#3a3448'); pc.set(11, 7, '#ffffff'); pc.set(13, 7, '#ffffff');
    pc.set(10, 5, '#8a8a98'); pc.set(13, 5, '#8a8a98');
    pc.rect(10, 9, 4, 4, '#9a9aa8'); pc.set(14, 11, '#3a3448'); pc.set(14, 12, '#8a8a98');
  } },
  frisbee: { w: 14, h: 16, paint(pc) {
    frameBox(pc, 1, 1, 12, 14, '#7a4e30');
    pc.ellipse(7, 6.5, 4.5, 4.5, '#e8484e'); pc.ellipse(7, 6.5, 2.5, 2.5, '#f06a70'); pc.set(5, 4, '#ffb0b0');
    pc.rect(4, 12, 6, 2, '#e0b040');
  } },
  cert: { w: 12, h: 14, paint(pc) {
    frameBox(pc, 1, 1, 10, 12, '#4a6a9a');
    pc.rect(2, 2, 8, 10, '#fffbe8');
    pc.hline(3, 8, 4, '#7a9a52'); pc.hline(3, 7, 6, '#b0a8a0'); pc.hline(3, 8, 7, '#b0a8a0');
    pc.rect(6, 9, 3, 2, '#f2d24a'); pc.set(7, 11, '#e8484e');
  } },
  coffee: { w: 12, h: 17, paint(pc) {
    const b = tone('#3a3a4a', 0.3, 0.3);
    pc.box(2, 1, 8, 4, b); pc.box(7, 5, 3, 10, b); pc.box(1, 14, 10, 2, b);
    pc.rect(2, 7, 5, 7, '#cfe4f0'); pc.rect(2, 10, 5, 4, '#5a3020'); pc.set(3, 8, '#ffffff');
    pc.set(8, 12, '#e8484e');
  } },
  tipjar: { w: 8, h: 10, paint(pc) {
    pc.rect(1, 2, 6, 7, '#cfe4f0'); pc.hline(1, 6, 1, '#8a8aa0');
    pc.rect(2, 6, 2, 2, '#b07a48'); pc.set(4, 7, '#f2d24a'); pc.set(5, 5, '#ffffff');
  } },
  radio: { w: 16, h: 14, paint(pc) {
    pc.line(11, 1, 14, 5, '#9a9aa8');
    const b = tone('#8a5a3c', 0.3, 0.3);
    pc.box(1, 5, 14, 8, b);
    pc.rect(3, 7, 6, 4, '#3a2a2a'); for (let x = 3; x < 9; x += 2) pc.vline(x, 7, 10, '#6a4a3a');
    pc.rect(10, 7, 3, 2, '#f2d24a'); pc.set(11, 10, '#e8e0d0'); pc.set(13, 10, '#e8e0d0');
  } },
  lostbox: { w: 20, h: 21, shadow: [10, 19, 9, 1.5], paint(pc) {
    pc.rect(4, 2, 4, 5, '#e8484e'); pc.rect(3, 4, 1, 2, '#e8484e');
    pc.line(13, 1, 16, 6, '#f2d24a'); pc.line(14, 1, 17, 5, '#4a8ae8');
    pc.rect(9, 3, 3, 4, '#5ac8e8');
    const c = tone('#c89860', 0.3, 0.3);
    pc.box(1, 6, 18, 13, c); pc.hline(1, 18, 9, c.d);
    pc.pgon([[1, 6], [4, 3], [6, 6]], c); pc.pgon([[18, 6], [15, 3], [13, 6]], c);
    pc.rect(6, 11, 8, 4, '#fffbe8'); pc.hline(7, 12, 12, '#3a3a5a'); pc.hline(7, 11, 13, '#3a3a5a');
  } },
  note: { w: 9, h: 7, paint(pc) {
    pc.rect(1, 1, 7, 5, '#fff070'); pc.hline(2, 6, 2, '#5a5a7a'); pc.hline(2, 5, 4, '#5a5a7a');
  } },
  souvenirs: { w: 34, h: 15, paint(pc) {
    pc.vline(3, 2, 13, '#7a4e30'); pc.pgon([[4, 2], [14, 5], [4, 8]], tone('#3e8e48', 0.3, 0.3));
    pc.ellipse(20, 8, 4, 4, '#bfe4f8'); pc.rect(18, 9, 4, 2, '#d8d4e4'); pc.set(19, 6, '#ffffff');
    pc.box(16, 12, 9, 2, tone('#7a4e30', 0.3, 0.3));
    pc.box(27, 7, 5, 6, tone('#f4f0e8', 0.2, 0.2)); pc.set(32, 9, '#f4f0e8'); pc.set(32, 10, '#f4f0e8'); pc.hline(28, 30, 9, '#e8484e');
  } },
  hqsign: { w: 14, h: 10, paint(pc) {
    pc.pgon([[1, 8], [3, 1], [11, 1], [13, 8]], tone('#fffbe8', 0.15, 0.1));
    pc.hline(4, 6, 3, '#e8484e'); pc.hline(8, 10, 3, '#4a8ae8'); pc.hline(4, 10, 5, '#3e8e48'); pc.set(5, 6, '#f2a040');
  } },

  // ---------------- Shelly's home
  fount1: { w: 14, h: 14, paint(pc) {   // three stone tiers, very serious
    frameBox(pc, 1, 1, 12, 12, '#7a4e30'); pc.rect(3, 3, 8, 8, '#d8c8a0'); pc.rect(3, 9, 8, 2, '#a8a070');
    pc.rect(4, 8, 6, 2, '#8a8274'); pc.rect(5, 6, 4, 1, '#8a8274'); pc.rect(6, 4, 2, 1, '#8a8274'); pc.vline(7, 4, 8, '#6a6254');
    pc.set(6, 3, '#78a8c8'); pc.set(8, 3, '#78a8c8');
  } },
  fount2: { w: 14, h: 14, paint(pc) {   // the concrete cube that reinterpreted water
    frameBox(pc, 1, 1, 12, 12, '#c8703a'); pc.rect(3, 3, 8, 8, '#f2d8a0'); pc.rect(3, 9, 8, 2, '#b8b060');
    pc.rect(4, 5, 5, 5, '#a8a4b0'); pc.hline(4, 8, 5, '#c8c4d0'); pc.vline(8, 6, 9, '#8a86a0');
    pc.set(6, 4, '#78b8ea'); pc.rect(9, 10, 2, 1, '#78b8ea');
  } },
  fount3: { w: 14, h: 14, paint(pc) {   // a dolphin, in a landlocked park
    frameBox(pc, 1, 1, 12, 12, '#3aa0a0'); pc.rect(3, 3, 8, 8, '#c8f0ff'); pc.rect(3, 9, 8, 2, '#7cc860');
    pc.rect(4, 9, 6, 1, '#b0a8c0');
    pc.pgon([[4, 9], [5, 6], [7, 5], [9, 5], [10, 7], [8, 8]], tone('#8a9ab8', 0.3, 0.3));
    pc.set(10, 4, '#5aa0e0'); pc.set(10, 3, '#5aa0e0'); pc.set(9, 3, '#5aa0e0');
  } },
  fount4: { w: 14, h: 14, paint(pc) {   // the current one, with Quack on the rim
    frameBox(pc, 1, 1, 12, 12, '#e0b040'); pc.rect(3, 3, 8, 8, '#bfe0f0'); pc.rect(3, 9, 8, 2, '#7cc860');
    pc.rect(5, 8, 6, 2, '#d8d4e4'); pc.vline(8, 4, 7, '#78b8ea'); pc.set(7, 4, '#78b8ea'); pc.set(9, 4, '#78b8ea');
    pc.rect(3, 7, 2, 1, '#ffffff'); pc.set(4, 6, '#ffffff'); pc.set(5, 6, '#f2a040'); pc.set(3, 7, '#4a8ae8');
  } },
  emptyframe: { w: 14, h: 14, paint(pc) {
    frameBox(pc, 1, 1, 12, 12, '#9a7a5a'); pc.rect(3, 3, 8, 8, '#6a4a34'); pc.set(4, 4, '#7a5a40');
  } },
  calendar: { w: 12, h: 15, paint(pc) {
    pc.rect(1, 2, 10, 12, '#fffbe8'); pc.rect(1, 2, 10, 3, '#e8484e');
    pc.set(3, 1, '#8a8aa0'); pc.set(8, 1, '#8a8aa0');
    for (let y = 6; y < 13; y += 2) for (let x = 2; x < 10; x += 2) pc.set(x, y, '#9a9ab0');
    pc.set(6, 8, '#e8484e'); pc.set(5, 8, '#e8484e');
  } },
  postcards: { w: 18, h: 14, paint(pc) {
    const card = (x, y, w, h, c) => { pc.rect(x, y, w, h, c); pc.frame(x, y, w, h, INKL); };
    card(1, 1, 9, 7, '#f2a040'); pc.rect(2, 5, 7, 2, '#4a8ae8'); pc.set(5, 3, '#f2d24a'); pc.set(4, 4, '#f2d24a'); pc.set(5, 4, '#f2d24a');
    card(8, 4, 9, 7, '#8ad0f0'); pc.rect(9, 8, 7, 2, '#f2dca4'); pc.vline(12, 5, 8, '#8a5a3c'); pc.hline(11, 13, 5, '#3e8e48');
    card(3, 7, 7, 6, '#fffbe8'); pc.rect(5, 9, 2, 3, '#e8484e'); pc.set(5, 8, '#f2d24a'); pc.set(6, 8, '#f2d24a');
  } },
  polish: { w: 21, h: 11, paint(pc) {
    const cols = ['#e8484e', '#f2d24a', '#5ac8e8', '#a85ad8', '#5cb04c', '#f4a6c4'];
    cols.forEach((c, i) => { const x = 2 + i * 3; pc.rect(x, 3, 2, 4, c); pc.set(x, 2, '#3a3a4a'); pc.set(x, 4, '#ffffff'); });
    pc.box(1, 7, 19, 2, tone('#9a6038', 0.3, 0.3));
    pc.set(3, 9, '#7a4e30'); pc.set(17, 9, '#7a4e30');
  } },
  stitch: { w: 12, h: 12, paint(pc) {
    pc.ellipse(6, 6, 5, 5, '#b07a48'); pc.ellipse(6, 6, 4, 4, '#fffbe8');
    for (const [x, y] of [[4, 4], [5, 4], [7, 4], [8, 4], [3, 5], [6, 5], [9, 5], [4, 6], [8, 6], [5, 7], [7, 7], [6, 8]]) pc.set(x, y, '#e8484e');
  } },
  pebbles: { w: 26, h: 13, shadow: [13, 11, 12, 1.5], paint(pc) {
    const tr = tone('#9a6038', 0.3, 0.3);
    pc.box(1, 5, 24, 6, tr); pc.rect(2, 6, 22, 2, '#6a4a34');
    const C = ['#b0a8a0', '#c8c0b8', '#8a8a98', '#d8c8b0', '#a0a8b8'];
    for (let i = 0; i < 10; i++) pc.rect(3 + i * 2, 4 + (i % 2), 2, 2, C[i % 5]);
  } },
  cups: { w: 14, h: 7, paint(pc) {
    pc.ellipse(4, 4, 3, 1.6, '#5cb04c'); pc.set(4, 3, '#8ad468');
    pc.ellipse(10.5, 4.5, 1.8, 1, '#5cb04c');
  } },

  // ---------------- the Great Oak's root hollow
  carving: { w: 18, h: 17, ink: false, paint(pc) {
    const groove = '#3a2216', hi = '#c8966a';
    const ins = (x, y) => { const X = (x + 0.5 - 9) / 6.2, Y = -(y + 0.5 - 6.6) / 5.4; const a = X * X + Y * Y - 1; return a * a * a - X * X * Y * Y * Y <= 0; };
    const edge = [];
    for (let y = 0; y < 14; y++) for (let x = 0; x < 18; x++) if (ins(x, y) && (!ins(x - 1, y) || !ins(x + 1, y) || !ins(x, y - 1) || !ins(x, y + 1))) edge.push([x, y]);
    for (const [x, y] of edge) pc.set(x + 1, y + 1, hi);
    for (const [x, y] of edge) pc.set(x, y, groove);
    // V . L
    for (const [x, y] of [[5, 4], [5, 5], [5, 6], [6, 7], [7, 4], [7, 5], [7, 6], [9, 7], [10, 4], [10, 5], [10, 6], [10, 7], [11, 7], [12, 7]]) { pc.set(x + 1, y + 1, hi); pc.set(x, y, groove); }
    // "someday, finished"
    for (let x = 2; x <= 15; x++) if (x !== 8 && x !== 9) pc.set(x, 15, (x % 3) ? groove : hi);
  } },
  token: { w: 9, h: 9, paint(pc) {
    pc.ellipse(4.5, 4.5, 3.5, 3.5, '#c8a040'); pc.ellipse(4.5, 4.5, 2.2, 2.2, '#e8c860');
    pc.set(3, 3, '#fff0b0'); pc.set(5, 5, '#a07a28');
  } },
  vault: { w: 28, h: 24, shadow: [14, 22, 12, 1.5], paint(pc) {
    pc.blob(14, 15, 12.5, 7.5, tone('#7a5236', 0.32, 0.25));
    pc.ellipse(13, 14, 6, 6, '#4a2e1c');
    pc.ellipse(13, 14, 5, 5, '#b07a48');
    for (const x of [11, 13, 15]) pc.vline(x, 10, 18, '#8a5a3c');
    pc.rect(12, 12, 3, 1, '#5a3a24'); pc.rect(12, 13, 3, 3, '#e0a050'); pc.set(13, 11, '#5a3a24');
    pc.rect(16, 15, 3, 3, '#f2d24a'); pc.set(16, 14, '#9a9aa8'); pc.set(18, 14, '#9a9aa8'); pc.set(17, 13, '#9a9aa8');
    pc.vline(24, 6, 14, '#7a4e30'); pc.rect(21, 3, 6, 4, '#f6ead2'); pc.hline(22, 25, 4, '#8a5a3c'); pc.hline(22, 24, 5, '#8a5a3c');
  } },
  shells: { w: 18, h: 9, paint(pc) {
    const C = ['#8a5a3c', '#b07a48', '#6a4a34', '#c89060'];
    for (let i = 0; i < 16; i++) { const x = 2 + (i * 5) % 14, y = 2 + (i * 3) % 5; pc.rect(x, y, 2, 2, C[i % 4]); }
  } },
  puddle: { w: 26, h: 12, flat: true, paint(pc) {
    pc.ellipse(13, 6, 11.5, 4.5, '#3e78c0'); pc.ellipse(12, 5.5, 9, 3, '#4e8ad0');
    pc.hline(7, 10, 4, '#9ad0f4'); pc.hline(15, 16, 7, '#7ab4e8');
  } },

  // ---------------- toolshed
  pegboard: { w: 32, h: 22, paint(pc) {
    frameBox(pc, 1, 1, 30, 20, '#d8b888');
    for (let y = 3; y < 20; y += 3) for (let x = 3; x < 30; x += 3) pc.set(x, y, '#a88a60');
    pc.vline(5, 5, 14, '#8a5a3c'); pc.rect(3, 4, 5, 2, '#7a7a8a');                  // hammer
    pc.vline(10, 6, 15, '#9a9aa8'); pc.rect(9, 4, 3, 2, '#9a9aa8'); pc.set(10, 4, '#d8b888'); // wrench
    pc.pgon([[14, 5], [20, 5], [20, 9], [14, 13]], tone('#c8ccd6', 0.3, 0.3)); pc.rect(19, 4, 3, 5, '#8a5a3c'); // saw
    // the goose outline, in marker
    const gk = '#3a3a5a';
    pc.vline(25, 6, 11, gk); pc.set(26, 6, gk); pc.set(27, 7, '#e8484e');
    for (let a = 0; a < 6.28; a += 0.35) pc.set(Math.round(26 + Math.cos(a) * 3.2), Math.round(15 + Math.sin(a) * 2.4), gk);
  } },
  goosesign: { w: 34, h: 20, paint(pc) {
    pc.rect(1, 1, 32, 18, '#e8484e'); pc.rect(3, 3, 28, 14, '#fffbe8');
    pc.hline(5, 19, 5, '#3a3a5a'); pc.hline(5, 16, 8, '#3a3a5a'); pc.hline(5, 18, 11, '#3a3a5a'); pc.hline(5, 13, 14, '#3a3a5a');
    pc.rect(23, 5, 6, 10, '#2b1d3a'); pc.rect(25, 7, 2, 6, '#fffbe8');
  } },
  goosesign1: { w: 34, h: 20, paint(pc) {
    pc.rect(1, 1, 32, 18, '#e8484e'); pc.rect(3, 3, 28, 14, '#fffbe8');
    pc.hline(5, 19, 5, '#3a3a5a'); pc.hline(5, 16, 8, '#3a3a5a'); pc.hline(5, 18, 11, '#3a3a5a'); pc.hline(5, 13, 14, '#3a3a5a');
    pc.rect(22, 5, 8, 10, '#f4ecd8'); pc.rect(25, 5, 2, 10, '#3e8e48'); pc.set(24, 6, '#3e8e48'); pc.hline(23, 28, 14, '#3e8e48');
  } },
  rakes: { w: 26, h: 42, shadow: [13, 40, 11, 1.5], paint(pc) {
    for (const [x, top, c] of [[5, 2, '#9a9aa8'], [12, 5, '#5cb04c'], [19, 1, '#e8484e']]) {
      pc.line(x, top + 4, x + 2, 39, '#b07a48'); pc.line(x + 1, top + 4, x + 3, 39, '#8a5a3c');
      pc.rect(x - 3, top, 8, 2, c); for (let k = -3; k <= 4; k += 2) pc.vline(x + k, top + 2, top + 4, c);
    }
  } },
  mower: { w: 26, h: 22, shadow: [15, 20, 10, 1.5], paint(pc) {
    pc.line(4, 2, 12, 12, '#3a3a4a'); pc.line(5, 2, 13, 12, '#5a5a6a'); pc.hline(2, 7, 2, '#3a3a4a');
    pc.box(8, 11, 15, 6, tone('#e8484e', 0.3, 0.3)); pc.rect(12, 9, 6, 2, '#3a3a4a');
    pc.set(18, 12, '#f2d24a');
    pc.ellipse(10, 18, 2.5, 2.5, '#2b2b3a'); pc.ellipse(21, 18, 2.5, 2.5, '#2b2b3a'); pc.set(10, 18, '#9a9aa8'); pc.set(21, 18, '#9a9aa8');
  } },
  feather: { w: 14, h: 10, paint(pc) {
    pc.rect(6, 3, 7, 5, '#fffbe8'); pc.hline(7, 11, 5, '#5a5a7a');
    pc.line(1, 8, 6, 2, '#f4f4f4'); pc.line(2, 8, 6, 3, '#d8d8e8'); pc.set(1, 8, '#c8c8d8');
  } },
  ridemower: { w: 32, h: 26, shadow: [16, 24, 14, 1.5], paint(pc) {
    const g = tone('#4e9a4a', 0.3, 0.3);
    pc.box(3, 12, 26, 9, g); pc.hline(4, 27, 16, g.d);
    pc.box(5, 5, 8, 8, tone('#3a3a4a', 0.3, 0.3)); pc.rect(6, 11, 10, 2, '#2b2b3a');
    pc.vline(22, 5, 12, '#3a3a4a'); pc.hline(19, 25, 5, '#3a3a4a');
    pc.ellipse(8, 21, 3.5, 3.5, '#2b2b3a'); pc.ellipse(25, 21, 3.5, 3.5, '#2b2b3a'); pc.set(8, 21, '#9a9aa8'); pc.set(25, 21, '#9a9aa8');
    pc.rect(26, 13, 2, 2, '#f2d24a');
  } },
  sacks: { w: 28, h: 22, frames: 2, fps: 2, shadow: [14, 20, 12, 1.5], paint(pc, f) {
    pc.blob(8, 14, 6.5, 6.5, tone('#c8a870', 0.3, 0.3)); pc.rect(6, 12, 5, 3, '#fffbe8'); pc.hline(7, 9, 13, '#3e8e48');
    pc.blob(20, 14, 6.5, 6.5, tone('#b8986a', 0.3, 0.3)); pc.rect(18, 12, 4, 3, '#fffbe8'); pc.hline(19, 20, 13, '#8a8a98');
    pc.blob(14 + (f ? 1 : 0), 7, 5.5, 5, tone('#8a7a9a', 0.3, 0.3)); pc.rect(12 + (f ? 1 : 0), 6, 4, 2, '#fffbe8'); pc.set(13 + (f ? 1 : 0), 6, '#e8484e');
  } },
  sprouts: { w: 12, h: 8, ink: false, paint(pc) {
    for (const [x, c] of [[3, '#f4a6c4'], [6, '#f2d24a'], [9, '#ffffff']]) { pc.vline(x, 3, 7, '#5cb04c'); pc.set(x, 2, c); pc.set(x - 1, 3, c); pc.set(x + 1, 3, c); }
  } },
  barrow: { w: 30, h: 18, shadow: [15, 16, 12, 1.5], paint(pc) {
    pc.pgon([[2, 3], [22, 3], [19, 11], [6, 11]], tone('#5a8ac8', 0.3, 0.3));
    pc.line(21, 5, 28, 9, '#8a5a3c'); pc.line(20, 8, 28, 11, '#8a5a3c');
    pc.ellipse(6, 14, 3, 2, '#2b2b3a'); pc.set(6, 14, '#9a9aa8');
    pc.vline(18, 11, 15, '#5a5a6a');
  } },
  tub: { w: 22, h: 12, paint(pc) {
    const w = tone('#a8683c', 0.3, 0.28);
    pc.pgon([[1, 2], [20, 2], [18, 11], [3, 11]], w); pc.hline(2, 19, 2, w.l); pc.hline(3, 18, 6, w.d);
  } },
  timeout: { w: 16, h: 18, paint(pc) {
    pc.vline(8, 8, 16, '#8a5a3c'); pc.rect(1, 1, 14, 7, '#fffbe8');
    pc.hline(3, 6, 3, '#e8484e'); pc.hline(9, 12, 3, '#e8484e'); pc.hline(3, 12, 5, '#e8484e');
  } },
  rootcrack: { w: 34, h: 16, flat: true, paint(pc) {
    pc.line(1, 8, 10, 6, INKL); pc.line(10, 6, 19, 10, INKL); pc.line(19, 10, 32, 7, INKL);
    const r = tone('#7a5236', 0.32, 0.25);
    pc.tube(7, 7, 12, 3, 2, r); pc.tube(17, 9, 22, 4, 2.2, r); pc.tube(26, 8, 29, 12, 1.6, r);
  } },
};

const DCACHE = new Map();
function decal(m, id, x, y, o = {}) {
  const d = DEC[id];
  if (!d || !Array.isArray(m.props)) return null;
  const lift = o.lift || 0, key = id + '|' + lift;
  let p = DCACHE.get(key);
  if (!p) {
    try {
      const frames = [];
      for (let f = 0; f < (d.frames || 1); f++) {
        const pc = new Pix(d.w, d.h);
        d.paint(pc, f);
        frames.push(d.ink === false ? pc.toCanvas() : done(pc, d.shadow || null));
      }
      p = d.flat ? { frames, fps: d.fps, ax: 0, ay: 0, col: null, flat: true }
        : { frames, fps: d.fps, ax: d.w >> 1, ay: d.h + lift, col: null };
      p.name = 'decal_' + id;
      DCACHE.set(key, p);
    } catch (e) { console.warn('park_interiors: decal failed', id, e); return null; }
  }
  const h = d.flat
    ? { name: p.name, p, x: x * TS + (o.dx || 0), y: y * TS + (o.dy || 0), when: o.when, solid: false, hidden: false, t: Math.random() * 10 }
    : { name: p.name, p, x: x * TS + TS / 2 + (o.dx || 0), y: y * TS + TS + (o.dy || 0), when: o.when, solid: false, hidden: false, t: Math.random() * 10 };
  m.props.push(h);
  return h;
}
// wall decor on the back wall band, `lift` px above the floor line; sorts in front of the wallface
const wall = (m, id, x, lift, o = {}) => decal(m, id, x, WALL_ROW, { ...o, lift, dy: 1 });

// ====================================================================== RANGER STATION
const BEV_LINES = {
  0: [
    ["Shelly. Come in. Wipe your feet.", "...You don't have the kind of feet that wipe. Wipe your shell, then. Spiritually."],
    ["Eleven notices today. Four about geese. One about a goose wearing a cardigan.", "The cardigan isn't the problem. The cardigan is a symptom."],
    ["Ground's humming. I put in a ticket with the city.", "They put me on hold. The hold music was also humming."],
  ],
  1: [
    ["Heading up to Green Shire? Their HOA fined a cloud last week. For loitering.", "Bring a permit for your shell. Bring two. They'll want one for the shine."],
    ["The pond's gone quiet. I don't like a quiet pond.", "It's like a quiet kid. Somewhere, something is being drawn on a wall."],
  ],
  3: [
    ["Gerald came by. Apologized. Then he asked me if the sash 'reads as royal or as pageant.'", "I said pageant. He seemed relieved."],
    ["South Gate's open. Watch yourselves in the city.", "Nobody stops for turtles out there. In here I made them a sign. TURTLE CROSSING. ALL OF IT."],
  ],
  4: [
    ["You need a permit? I love a permit. I've got a whole drawer of them.", "None of them are for anything. That's how you know they're real."],
    ["Officer Grumble used to walk this park on Sundays.", "Always looked like a man who'd lost an argument with a sandwich. Be gentle with him. The sandwich won."],
  ],
  5: function* (g) {
    if (quackFound(g)) {
      yield g.say('Ranger Bev', cycle('bev5q', [
        ["...Quack.", "I'm going to file a report. FOUND: one (1) duck. CONDITION: brave.", "Then I'm going to go stand in the supply closet for a minute. Don't follow me."],
        ["Groundbreaking's tomorrow. Lumen sent me an invitation. It's printed on a little shovel.", "I hate how much I like the little shovel."],
      ]));
    } else {
      yield g.say('Ranger Bev', cycle('bev5', [
        ["Groundbreaking's tomorrow. Lumen sent me an invitation. It's printed on a little shovel.", "I hate how much I like the little shovel."],
        ["Still no duck. I've got the pond on my rounds every hour.", "The pond's started waiting for me. It's that kind of week."],
      ]));
    }
  },
  6: [
    ["Lumen. ...There's a tube of old plans in the supply closet. Thirty years old. A fountain on every page.", "Fella used to sit under the oak and draw for hours. Never finished a single one."],
    ["If you're going into that tower, go in like a ranger.", "Polite. Prepared. Carrying a snack you're willing to give away."],
  ],
  7: [
    ["Under the park. I've had a key to the maintenance tunnels for nineteen years. Never used it.", "Didn't want to know. ...Bring me back a mitten. I lost one in 1998. Left hand. Green."],
    ["Whatever's down there has been hurting a long time. Hurt things bite.", "Be the kind of thing it doesn't need to bite."],
  ],
  8: [
    ["Park's quiet. Not a bad quiet. A 'just finished eating' quiet.", "I put in a ticket to say thanks. It came back approved."],
    ["Somebody left my mitten on the desk this morning. Left hand. Green. 1998.", "No note. Just a little dirt on it. ...I'm not going to cry in front of a turtle."],
  ],
};
const bevChat = chat('Ranger Bev', 'bev', BEV_LINES);
function* bevShop(g) {
  const r = yield g.ask('Ranger Bev', "Gift counter's open. Need anything?", ['Browse', 'Just visiting']);
  if (r === 0) {
    if (SHOPS.park_rangershop) yield g.shop('park_rangershop');
    else yield g.say('Ranger Bev', "Register's jammed. Kevin's been 'fixing' it. Come back later.");
  } else {
    yield g.say('Ranger Bev', g.random([
      "Stay hydrated. Stay out of the fountain. Those are the two rules. There used to be three. A goose ate the third one.",
      "Come back anytime. Wipe your shell.",
      "If you see a goose in a cardigan, don't engage. Just write down the color of the cardigan.",
    ]));
  }
}
function* bevTalk(g) { yield* bevChat(g); yield* bevShop(g); }

const DMITRI_LINES = {
  0: function* (g) {
    yield g.say('Dmitri', bevHere(g.state) ? cycle('dm0b', [
      "I'm Junior Ranger Dmitri. I made my badge myself. It's a jar lid. It's a real jar lid, though.",
      ["Bev says I'm not allowed to arrest anybody. I'm allowed to 'make a note.'", "I've made forty notes. They're all about the geese."],
      ["Is your duck missing? I made a poster.", "It's mostly a drawing of a duck. And the word DUCK. Bev says it's 'very clear.'"],
    ]) : cycle('dm0a', [
      ["Bev's out posting notices, so I'm in charge.", "Please don't do anything. I don't know what I'd do."],
      "I'm Junior Ranger Dmitri. I made my badge myself. It's a jar lid. It's a real jar lid, though.",
      ["Bev says I'm not allowed to arrest anybody. I'm allowed to 'make a note.'", "I've made forty notes. They're all about the geese."],
    ]));
  },
  1: [
    ["Bev let me answer the radio. A man asked if the park was open.", "I said, 'Sir, the park is always open. It has no doors.' Bev said that was good but also not true."],
    "Is the squirrel a ranger? She looks like a ranger. She's very alert. She's looking at my granola bar right now.",
  ],
  2: [
    ["Bev's at the South Gate. The goose king sealed it. I made him a sign that says PLEASE.", "He ate it. I'm making a bigger one."],
    "I'm running the whole station by myself. I've had three juice boxes. That's the budget.",
    ["If you see the king, can you tell him I'm not scared of him?", "And also can you not tell him where I live?"],
  ],
  3: [
    ["You beat a KING? Can I put that in my notes?", "'Turtle beat king. King kept sash.' That's the whole note. It's my best note."],
    "Bev came back from the gate and said 'well' and sat down for an hour. I brought her a juice box. I'm a good ranger.",
  ],
  4: function* (g) {
    yield g.say('Dmitri', cycle('dm4', g.inParty('pip') ? [
      ["A hamster? In a ranger station?", "...I'm going to allow it. I'm writing down that I allowed it."],
      ["I'm learning about permits. You need a permit to have a permit.", "Bev says that's called 'the system.' I drew the system. It's a circle."],
    ] : [
      ["I'm learning about permits. You need a permit to have a permit.", "Bev says that's called 'the system.' I drew the system. It's a circle."],
    ]));
  },
  5: function* (g) {
    if (quackFound(g)) {
      yield g.emote('dmitri', '!');
      yield g.say('Dmitri', ["IS THAT QUACK? Hi Quack!", "I made you a badge! It says JUNIOR DUCK. It's a jar lid too. Everybody gets a jar lid."]);
      yield* chime(g, 'quack', "...I've never had a badge. I'm going to be very brave about it.");
    } else yield g.say('Dmitri', ["I check the pond every morning for Quack.", "I've written 'no duck' fifty times. I'd like to write something else."]);
  },
  6: [
    ["A whole TOWER? Is it a ranger tower?", "...No? Then I don't respect it."],
    "Bev went quiet when she heard the name Lumen. Then she went in the supply closet for a while. I don't think she was getting supplies.",
  ],
  7: [
    ["You're going UNDER the park? Bring me a rock from under the park.", "A normal rock is fine. But I'll know."],
    ["Bev gave me her ranger hat to hold. 'In case.'", "In case what, I asked. She said, 'In case you need a hat.' I don't need a hat. I'm holding it anyway."],
  ],
  8: [
    ["Bev says I'm a FULL Junior Ranger now. I asked her what I was before.", "She said, 'A kid in the station.' I was always in the station, though. I think this is better."],
    ["I'm marching in the parade. Ranger section. It's me and Bev.", "I made us sashes. Hers says RANGER. Mine says BOSS OF RANGER."],
  ],
};

const KEVIN_LINES = {
  0: [
    ["Evening. Kevin. Volunteer.", "I sort the lost and found into two piles: 'mine' and 'also mine.'"],
    ["Bev and me go way back. We signed the Accords. I got Tuesdays. She got every other day.", "It's a good deal. For Tuesdays."],
  ],
  1: [["The hum's getting into my teeth. Raccoons have very sensitive teeth.", "And opinions. Mostly opinions."]],
  2: [["Gerald sealed the gate? Ha.", "I've never used a gate in my life. Gates are for animals without hands."]],
  3: [["You're going to the city? My cousin's the mayor down there. Trashley.", "Tell him Kevin says hi. Actually, don't. He'll tax it."]],
  4: [["You need the raccoon stamp? Pfft. We stamp anything.", "We stamped a pizza once. It's in the archives. The archives are also the pizza."]],
  5: function* (g) {
    if (quackFound(g)) yield g.say('Kevin', ["Quack. Hey. While you were gone I put a rubber duck in the lost and found.", "So there'd be something duck-shaped in here. ...I'm taking it out now. You're found."]);
    else yield g.say('Kevin', ["I put a rubber duck in the lost and found. It's not him.", "I just wanted something duck-shaped in here. Don't tell Bev. She already knows."]);
  },
  6: [["Lumen Corp's got 'synergy.' We've got a raccoon who sorts mittens.", "I know which one I'd invest in."]],
  7: [["Stuff keeps disappearing out of the lost and found. Not stolen. I'd know. I'm the one who steals it.", "It's just... going home."]],
  8: [["Ground stopped humming. I kind of miss it. It was like a fridge in another room.", "Now it's just a room. A nice room."]],
};

const LOST_FOUND = {
  0: ["LOST & FOUND. Inside: a mitten (left), another mitten (left, different), a kite string with no kite, a retainer, and a sandwich with a name tag that says GARY.", "At the bottom, a note that just says 'sorry.' Nobody knows who it's from or what it's about."],
  1: ["LOST & FOUND. New arrivals: a lawn gnome's tiny hat (the gnome walked off without it), and a sprinkler head that is still, faintly, judging you."],
  2: ["LOST & FOUND. A crown made of bread crusts (a rough draft, presumably), fourteen feathers in a bag labeled EVIDENCE, and a goose-sized cardigan.", "Bev was right about the cardigan."],
  3: ["LOST & FOUND. A raccoon tax receipt for 'one (1) existing,' a bus transfer from 1987, and a sash that says SOVEREIGN OF THE FOUNTAIN (BACKUP)."],
  4: ["LOST & FOUND. A rubber stamp that only says NO, a pamphlet titled KNOW YOUR RIGHTS (TO BREAD), and a parking ticket made out to a bench."],
  5: function* (g) {
    if (quackFound(g)) yield g.say(null, "LOST & FOUND. A child-size hard hat, a Lumen Development tote bag, and a rubber duck with a sticky note on it: 'FOUND (THE REAL ONE IS).'");
    else yield g.say(null, "LOST & FOUND. A child-size hard hat, a Lumen Development tote bag, and a rubber duck. Someone has written 'NOT HIM' on the duck, very gently.");
  },
  6: ["LOST & FOUND. A Lumen Corp lanyard that says HELLO MY NAME IS [SYNERGY], and a stress ball shaped like a tree. Somebody squeezed it a lot."],
  7: ["LOST & FOUND. It's almost empty. Bev says things have been 'going back to where they were lost.' Then she refuses to elaborate."],
  8: ["LOST & FOUND. Overflowing again: mittens, kites, frisbees, a very old roller skate.", "On top, a note in handwriting nobody recognizes: 'Returned, with thanks. — the park.'"],
};

const RADIO = {
  0: "The radio crackles: '...unit two, there is a goose in the gazebo... wearing... repeat, the goose is wearing...' Static.",
  1: "The radio: '...Green Shire HOA reports a lawn gnome has been seen carrying a sign. The sign says ON STRIKE. Over.'",
  2: "The radio: '...this is His Majesty, the Grand Goose Gerald. HONK. Over.' Somebody with a beak is on the ranger channel.",
  3: "The radio: '...raccoon spotted downtown carrying a tiny briefcase. Do not engage. He is the mayor.'",
  4: "The radio: '...pigeons on the City Hall roof have formed a picket line. They aren't picketing anything. They just like the line.'",
  5: "The radio: '...Lumen groundbreaking ceremony tomorrow, nine a.m. Light refreshments. Heavy machinery.'",
  6: "Somebody at Lumen Corp has patched their lobby music into the ranger channel. It's been the same four bars of smooth jazz for an hour. Bev hasn't turned it off. She says she's 'building a case.'",
  7: "The radio picks up nothing but a low hum. Then, very faintly, underneath it: '...ow.'",
  8: "The radio: '...parade route is clear. Gerald is leading the waterfowl section. He has asked to be announced as Gerald.' Then, softly, from somewhere: '...thanks.'",
};

defineMap('park_ranger', {
  name: 'Ranger Station', w: 18, h: 11, music: 'interior', ambient: 'interior', ground: T.WOOD,
  build(m) {
    room(m, { w: 18, h: 11, floor: T.WOOD, door: 8, to: 'park', spawn: 'fromRanger', wall: 'wood', wallColor: '#a87a50' });

    // ---- back wall
    wall(m, 'cert', 2, 15, { dx: 2 });
    m.check(2, 2, look({
      0: "JUNIOR RANGER OF THE MONTH: DMITRI. It's been laminated eleven times, once for each month he's won. He is the only junior ranger. He is extremely proud.",
      8: "JUNIOR RANGER OF THE MONTH: DMITRI. A twelfth lamination: JUNIOR RANGER OF THE PARADE. Bev signed it in pen. Dmitri saw her use pen.",
    }));
    wall(m, 'parkmap', 5, 12, { dx: 8 });
    m.check(5, 2, look({
      0: ["A map of Bellwether Park under glass. YOU ARE HERE.", "Somebody has stuck a pin in the pond labeled QUACK'S SPOT. It's Bev's handwriting."],
      1: function* (g) {
        yield g.say(null, "A map of Bellwether Park. A new pin at the fountain: STEVEN (RECOVERED).");
        yield* chime(g, 'hazel', "I put that there. He deserves a pin. He's been through a lot.");
      },
      2: "A map of Bellwether Park. Someone has drawn a crown on the fountain in red marker. Underneath, in Bev's handwriting: 'NO.'",
      3: "A map of Bellwether Park. The red crown on the fountain has been crossed out. Next to it, in very careful penmanship: 'Sorry. — G.'",
      5: function* (g) {
        if (quackFound(g)) yield g.say(null, "A map of Bellwether Park. Taped to the wall off its edge, a new pin: QUACK (FOUND!!). The exclamation points are Dmitri's. Bev let him.");
        else yield g.say(null, "A map of Bellwether Park. A pin has been taped to the wall off the edge of the map, pointing toward the city: QUACK? Bev keeps moving it a little further.");
      },
      8: "A map of Bellwether Park. A brand-new pin by the Old Oak: SPROUT (NEW). Bev pushed it in very gently.",
    }), { w: 2 });
    P(m, 'window', 8, WALL_ROW, { dx: 8, dy: 1, curtain: '#6a9a4a' });
    m.check(8, 2, look({
      0: "Through the window: the park. A goose is looking back in. He's been there for some time. He is wearing a scarf. Bev has a notice about this.",
      2: "Through the window: a goose standing at attention with a tiny flag. He's 'surveilling the station on behalf of the crown.' He waves when he sees you. He's not good at this.",
      3: "Through the window: the park, looking a little relieved. The goose from before is just a goose now. He kept the scarf. It's a good scarf.",
      5: "Through the window: workers putting up orange fencing at the edge of the park. The nearest trees have leaned away from it. Slightly. On purpose.",
      7: "Through the window: nothing moves. Not a leaf. The whole park is holding its breath.",
      8: "Through the window: the park, extremely normal for the first time in weeks. A goose waves. You didn't know they could do that.",
    }), { w: 2 });
    P(m, 'door_in', 10, WALL_ROW, { dy: 1, color: '#7a5236' });
    m.check(10, 2, look({
      0: "A door marked SUPPLIES. It's locked. From the other side comes the sound of an enormous stack of brochures settling.",
      6: ["The SUPPLIES door is ajar. On top of the brochures: a cardboard tube of very old blueprints for Bellwether Park.", "Every page has a fountain on it. None of the fountains are finished. Each page is initialed in the corner: 'V.L.'"],
      8: ["The supply closet is open. The old blueprints are gone.", "Bev says somebody came by and asked to borrow them, 'to fix something.' She didn't say who. She smiled while she didn't say it."],
    }));
    wall(m, 'photo_bev', 13, 14);
    m.check(13, 2, function* (g) {
      yield g.say(null, "A framed photo of Ranger Bev shaking hands with a raccoon. The brass plate says TRASH CAN ACCORDS, 2015. Both of them look like they got a bad deal.");
      if (stage(g.state) >= 4) yield g.say(null, "Tucked into the corner of the frame: a smaller photo of Kevin shaking hands with Mayor Trashley. Neither is looking at the camera. Both are looking at the trash can behind it.");
      else yield g.say('Kevin', ["That's me. In the photo. I'm the one on the right.", "...The raccoon. I'm the raccoon."]);
    });
    wall(m, 'frisbee', 15, 15);
    m.check(15, 2, look({ 0: "A frisbee mounted like a prize fish. The plaque reads: THE ONE THAT GOT AWAY (INTO THE POND), 2009. It was fished out the same day. The plaque is about the feeling." }));

    // ---- along the back wall
    P(m, 'bookshelf', 1, 3, { seed: 7 });
    m.check(1, 3, look({
      0: ["A bookshelf. 'Field Guide to Birds.' 'Field Guide to Birds Who Are Up to Something.' 'Trees of Bellwether County (Abridged, Still Very Long).'", "Also a binder: GEESE: AN ONGOING SITUATION. It's four inches thick and has tabs."],
      2: "'Field Guide to Birds Who Are Up to Something' is lying open to page 211: GEESE (ROYAL). Someone has underlined 'do not make eye contact' three times.",
      3: "A new book on the shelf: 'So You've Been Deposed: A Goose's Guide to Healthy Hobbies.' It's signed. 'To Bev. Regards, Gerald.'",
      5: "Next to the bird guides: 'Field Guide to Ducks.' It's bookmarked at WHITE DUCK, BLUE WINGTIPS. The bookmark is a photo of the pond.",
      8: ["A new handwritten book on the shelf: FIELD GUIDE TO THE PARK, VOLUME 1, by Dmitri (age 9 and 3/4).", "Page one: 'The park is alive. It is nice. The end.' It's the most accurate book on the shelf."],
    }));
    const ct = P(m, 'counter', 3, 3, { w: 2, dx: -8, top: '#e8dcc0', color: '#9a6a40' });
    if (ct) { decal(m, 'coffee', 3, 3, { dy: 1, lift: 19, dx: -1 }); decal(m, 'tipjar', 4, 3, { dy: 1, lift: 19, dx: 3 }); }
    m.check(3, 3, function* (g) {
      yield g.say(null, "A coffee maker that has seen things. It makes one kind of coffee: Ranger Blend. Ranger Blend is the color of the pond in November and smells faintly of a decision.");
      if (g.flag('park.int.coffee')) { yield g.say(null, "The pot is on its fourteenth reheat. The little red light is asking you, politely, to let it rest."); return; }
      const r = yield g.ask('Pour a cup?', ['Pour one', 'Leave it']);
      if (r !== 0) return;
      yield* chime(g, 'hazel', "Shelly. SHELLY. If I drink that I will be able to see sounds.");
      const ok = yield g.give('coffee');
      if (ok) g.set('park.int.coffee');
    });
    m.check(4, 3, look({
      0: "A jar on the counter labeled TIPS. Inside: one acorn, a bottlecap, and an IOU written on a feather: 'IOU 1 (ONE) BREAD. — G.'",
      3: "The TIPS jar. The feather IOU has been replaced with an actual slice of bread and a note: 'PAID IN FULL. — G.' Nobody will eat it. It's a symbol now.",
    }));
    P(m, 'fridge', 7, 3);
    m.check(7, 3, look({
      0: "Inside the fridge: a yogurt labeled BEV, a yogurt labeled DMITRI, and a yogurt labeled BEV (DMITRI, DON'T). Also one pickle, in a jar big enough for forty.",
      2: "There's a fourth yogurt in the fridge, labeled GERALD. Nobody knows how it got in here. Nobody is touching it.",
      3: "The GERALD yogurt is gone. In its place, a thank-you card signed with a single webbed footprint.",
      8: "A cake! The icing says GOOD JOB PARK. One slice is missing. Kevin has frosting on his face and an extremely calm expression.",
    }));
    P(m, 'desk', 11, 3, { dx: 10, color: '#a8703e' });
    decal(m, 'radio', 12, 3, { dy: 1, lift: 15, dx: 3 });
    decal(m, 'note', 11, 3, { dy: 2, lift: 13, dx: 6, when: s => !bevHere(s) });
    m.check(11, 3, function* (g) {
      const s = g.state;
      if (ch3Active(s)) { yield g.say(null, "A note on Bev's desk: 'AT THE SOUTH GATE, NEGOTIATING WITH A GOOSE. IF YOU ARE THE GOOSE: NO. — BEV'"); return; }
      if (!bevHere(s)) { yield g.say(null, "A note on Bev's desk: 'OUT POSTING NOTICES. IF THIS IS AN EMERGENCY, IT CAN PROBABLY WAIT. — BEV'"); return; }
      yield g.say(null, "Bev's desk. Three trays: IN, OUT, and GEESE. The GEESE tray is the fullest. The computer is from 1994 and runs one program, Solitaire, which Bev has never lost.");
      if (stage(s) >= 4 && stage(s) < 8) yield g.say(null, "On top of the GEESE tray: a blank copy of Form 27B/6. Bev has stamped it NICE TRY.");
    });
    m.check(12, 3, look(RADIO));
    decal(m, 'lostbox', 14, 3);
    m.solid(14, 3);
    m.check(14, 3, look(LOST_FOUND));
    P(m, 'trashcan', 16, 3, { color: '#5a7a4a' });
    m.check(16, 3, look({
      0: "Bev's trash can. The only raccoon-proof can in the park. Kevin looks at it sometimes the way people look at the ocean.",
      8: "The raccoon-proof can has a sticky note on it: 'KEVIN — OPEN ON YOUR BIRTHDAY. — BEV.' Kevin's birthday is in four months. He's counting.",
    }));

    // ---- floor
    rug(m, 6, 5, 6, 3, '#4e7a4a');
    rug(m, 8, 9, 2, 1, '#8a5a3c');
    // Dmitri's corner
    P(m, 'chair', 2, 5, { color: '#c87a3a' });
    const tb = P(m, 'table', 2, 6, { color: '#c8a070', mug: false });
    if (tb) decal(m, 'hqsign', 2, 6, { dy: 1, lift: 16 });
    m.check(2, 6, look({
      0: ["JUNIOR RANGER HQ. NO ADULTS (EXCEPT BEV).", "On the table: crayons, a jar full of jar lids (future badges), and a clipboard titled NOTES (SECRET). The first note says: 'Goose.'"],
      2: "JUNIOR RANGER HQ. The newest note on the clipboard: 'Goose (king).' The one after that: 'Bev at gate. I am in charge. Uh oh.'",
      3: "JUNIOR RANGER HQ. The newest note: 'Turtle beat king. King kept sash.' It's underlined twice.",
      5: function* (g) { yield g.say(null, quackFound(g) ? "JUNIOR RANGER HQ. The newest note just says 'QUACK!!!!!!!' and takes up the whole page." : "JUNIOR RANGER HQ. The newest note: 'No duck.' The ones before it: 'No duck.' 'No duck.' 'No duck (checked twice).'"); },
      8: "JUNIOR RANGER HQ. The clipboard is full. The last note: 'Park: okay now.' There's a drawing of a sprout. The sprout has a badge.",
    }));
    P(m, 'shelf', 1, 7, { w: 1, dx: -8, color: '#c8b898', seed: 4 });
    m.check(1, 7, look({
      0: ["A brochure rack: 'So You've Met a Goose.' 'Is It a Stick or a Snake? (It's a Stick.)' 'Bellwether Park: 140 Years of Being a Park.'", "And: 'What To Do If the Ground Hums (Draft).' That one's blank inside."],
      8: ["The brochure rack. 'What To Do If the Ground Hums' has been filled in at last.", "One word, in Bev's handwriting: 'Listen.'"],
    }));
    m.present(1, 9, 'bandaid', 'park.int.p_ranger1');
    P(m, 'sofa', 3, 9, { dx: 8, color: '#7a8a5a', pillow: '#e8c860' });
    m.check(3, 9, look({
      0: ["A saggy waiting-room sofa. A sticky note on the cushion: THIS SOFA IS FOR WAITING ONLY. NO RELAXING.", "Shelly waits on it for a moment. It's extremely good for waiting."],
      2: "Dmitri has built a pillow fort on the sofa. A sign on it says: BUNKER. IN CASE OF KING.",
      3: ["A saggy waiting-room sofa. A sticky note on the cushion: THIS SOFA IS FOR WAITING ONLY. NO RELAXING.", "Shelly waits on it for a moment. It's extremely good for waiting."],
    }), { w: 2 });
    P(m, 'plant', 6, 9);
    m.check(6, 9, look({ 0: "A fern. Bev talks to it every morning. It's the only thing in the station that has never once needed a permit." }));
    P(m, 'plant', 11, 9, { pot: '#5a7aa8' });
    m.check(11, 9, look({
      0: "A rubber plant. All its leaves are turned toward the Old Oak, as if it's listening for something.",
      8: "A rubber plant. Its leaves point every which way now, like it finally put its shoulders down.",
    }));

    // ---- gift counter
    const gc = P(m, 'counter', 13, 6, { w: 3, dx: -8, top: '#f0e4c8', color: '#7a9a52' });
    if (gc) decal(m, 'souvenirs', 13, 6, { dy: 1, lift: 19, dx: 14 });
    P(m, 'register', 15, 6, { dy: 2 });
    m.check(13, 6, function* (g) {
      if (bevHere(g.state)) { yield* bevTalk(g); return; }
      yield g.say(null, "The gift counter. Snow globes of the fountain, pennants, and mugs that say WORLD'S OKAYEST PARK. A sign: BACK IN 5 MINUTES. The sign has been here since 2011.");
      if (ch3Active(g.state)) yield g.say(null, "A second sign, newer: GIFT COUNTER CLOSED BY ORDER OF NOBODY. (NOT THE GOOSE.)");
    }, { w: 3 });

    // ---- people
    m.npc('bev', 14, 5, { look: LOOK.bev, name: 'Ranger Bev', dir: 'down', when: bevHere, talk: bevTalk });
    m.npc('dmitri', 4, 6, { look: LOOK.dmitri, name: 'Dmitri', dir: 'left', wander: 1, talk: chat('Dmitri', 'dm', DMITRI_LINES) });
    m.npc('kevin', 15, 4, { enemyArt: ART('raccoon'), name: 'Kevin', dir: 'left', talk: chat('Kevin', 'kev', KEVIN_LINES) });
    phone(m, 16, 9, 'park_ranger_phone');
  },
});

// ====================================================================== SHELLY'S HOME
const FOUNTAINS = [
  { 0: "FOUNTAIN ONE. Stone, three tiers, very serious. Young Shelly spent an entire summer climbing it. She reached the second tier in August. It's still her proudest moment that didn't involve a nap." },
  { 0: "FOUNTAIN TWO. A concrete cube that 'reinterpreted water.' Mostly it reinterpreted it onto the sidewalk. It lasted four years. Shelly misses it the way you miss a strange uncle." },
  { 0: "FOUNTAIN THREE. A bronze dolphin spitting water. The park is two hundred miles from the ocean. Nobody could explain the dolphin. The dolphin couldn't explain itself. Shelly sat with it every evening anyway." },
  {
    0: "FOUNTAIN FOUR. The current one. Quack is sitting on the rim with her eyes shut. It's the only photo on the wall with somebody else in it.",
    2: "FOUNTAIN FOUR. Quack on the rim, eyes shut. The fountain in the photo looks very peaceful. It doesn't know yet that it's going to be a castle.",
    3: "FOUNTAIN FOUR. Quack on the rim, eyes shut. The fountain is just a fountain again. Shelly straightened the frame when she got home.",
    8: ["FOUNTAIN FOUR. Quack on the rim, eyes shut.", "Somebody has tucked a new photo into the corner of the frame: everybody at the parade. Gerald is photobombing in his sash."],
  },
];

const RADIO_HOME = {
  0: "Shelly's radio. It gets one station: Pond Talk Radio. Today's topic: 'Is It Cold, or Is It Just Us?' Most callers are frogs. All of them say 'us.'",
  2: "Pond Talk Radio is interrupted by a royal decree: 'HONK. This frequency is now property of the crown. HONK.' Then the weather.",
  3: "Pond Talk Radio. Today's guest: a former king, here to talk about 'moving on.' He's very good. He cries a little at the end.",
  5: "Pond Talk Radio is running a missing-duck bulletin every half hour. The host keeps saying 'Come home, buddy' in a voice that isn't strictly professional.",
  8: "Pond Talk Radio. Today's caller is Quack. She's just saying good morning. She's been on for twenty minutes. Nobody's hung up.",
};

function* leafBed(g) {
  yield g.say(null, "Shelly's leaf bed. Oak leaves, maple leaves, and one leaf from a tree nobody has ever identified. That one's the softest.");
  const r = yield g.ask('Lie down for a while?', ['Rest', 'Not now']);
  if (r !== 0) return;
  yield g.say(null, 'Shelly lies down in her leaves. The leaves make the sound leaves make.');
  yield g.fade('out', 0.7);
  g.heal();
  yield g.wait(0.8);
  yield g.fade('in', 0.7);
  const L = [];
  if (g.inParty('hazel')) L.push('Hazel curled up on a pillow of moss and fell asleep in the middle of a sentence about acorns.');
  if (g.inParty('spike')) L.push("Spike slept sitting up, facing the door. 'Out of habit,' he says. He says it in his sleep.");
  if (g.inParty('pip')) L.push("Pip built a nest out of one of Shelly's socks. Shelly doesn't own socks. Nobody asks.");
  if (g.inParty('quack')) L.push("Quack tucked his head under his wing, then pulled it out to check Shelly was still there. Then tucked it back.");
  if (L.length) yield g.say(null, L);
  yield g.say(null, stage(g.state) >= 8
    ? 'Shelly wakes up to somebody outside saying good morning. (HP and PP restored.)'
    : 'Shelly sleeps for exactly as long as she needs to, which is a long time. (HP and PP restored.)');
}

defineMap('park_shelly_home', {
  name: "Shelly's Log", w: 13, h: 9, music: 'interior', ambient: 'interior', ground: T.SOIL, dark: 0.16, bgColor: '#1e1410',
  build(m) {
    room(m, { w: 13, h: 9, floor: T.SOIL, door: 6, to: 'park', spawn: 'fromShellyHome', wall: 'wood', wallColor: '#8a5a38', border: T.ROOTS, band: T.ROOTS });

    // ---- back wall: Mom's cross-stitch, the pond window, four fountains and a spare frame,
    // the all-Tuesday calendar, Mom's postcards, the shell polish shelf
    wall(m, 'stitch', 1, 16, { dx: -1 });
    m.check(1, 2, look({ 0: "A cross-stitch from Mom: HOME IS WHERE YOU ALREADY ARE. She thinks it's the funniest thing she's ever made. She has mailed it four times." }));
    P(m, 'window', 2, WALL_ROW, { dx: 8, dy: 1, curtain: '#9ac870' });
    m.light(2, 3, 46);
    m.check(2, 2, function* (g) {
      const st = stage(g.state);
      if (st >= 8) yield g.say(null, "Through the window: the pond. You can hear Quack from here. She's saying good morning to a frog. The frog is saying it back.");
      else if (quackFound(g)) yield g.say(null, "Through the window: the pond. Quack's lily pad is right where she left it. It looks like it's been saving her spot.");
      else yield g.say(null, "Through the window: the pond. It's very still. Every morning for nine years somebody out there said good morning. This morning, nobody did.");
    }, { w: 2 });
    [15, 17, 14, 16].forEach((lift, i) => {
      wall(m, 'fount' + (i + 1), 4 + i, lift);
      m.check(4 + i, 2, function* (g) {
        yield* look(FOUNTAINS[i])(g);
        if (i === 3) yield* chime(g, 'quack', "That's me! I had my eyes closed. You said 'smile' and I said 'I am,' and I wasn't.");
        if (i === 2) yield* chime(g, 'spike', 'A dolphin. In a park. ...I respect the commitment.');
      });
    });
    wall(m, 'emptyframe', 8, 16);
    m.check(8, 2, look({
      0: "An empty frame on a nail. It's for Fountain Five. Shelly is patient.",
      8: "Still empty. Shelly's decided it's for whatever comes next, which is a nicer thing to wait for than a fountain.",
    }));
    wall(m, 'calendar', 9, 13);
    m.check(9, 2, function* (g) {
      const st = stage(g.state);
      if (st >= 8) yield g.say(null, "A calendar where every day is labeled TUESDAY. One square is circled: 'Quack said good morning.' Shelly has circled tomorrow too. Just in case.");
      else if (quackFound(g)) yield g.say(null, 'Every day on the calendar: TUESDAY. Today\'s Tuesday is circled three times and has a little duck drawn in it.');
      else if (st >= 1) yield g.say(null, "Every day on the calendar: TUESDAY. Shelly has been crossing them off. There are a lot of crossed-off Tuesdays.");
      else yield g.say(null, ["A calendar where every day is labeled TUESDAY. Shelly finds this simplifies things.", "Today's square has a note in her slow, careful handwriting: 'Quack?'"]);
    });
    wall(m, 'postcards', 10, 15, { dx: -1 });
    m.check(10, 2, function* (g) {
      yield g.say(null, ["Postcards from Mom in Florida. Every one of them says WEATHER LOVELY. WEAR A SCARF.", "One has a lighthouse on it. On the back: 'This is your Uncle Morris. He's doing great.'"]);
      if (g.inParty('spike')) { yield g.say(g.name('spike'), 'Your mother writes entirely in capital letters.'); yield g.say('Shelly', "She's 140. Everything's capitals at 140."); }
    });
    wall(m, 'polish', 11, 17, { dx: -3 });
    m.check(11, 2, look({ 0: "A tiny shelf of shell polish in six finishes: Matte, Satin, Pond, Dignified, Sunday Best, and 'Mom Said This One.'" }));

    // ---- bed corner
    P(m, 'bed', 1, 5, { color: '#6aa84a', wood: '#7a5236' });
    m.check(1, 4, leafBed, { h: 2 });
    const st = P(m, 'stump', 2, 4);
    if (st) decal(m, 'radio', 2, 4, { dy: 1, lift: 7 });
    m.check(2, 4, look(RADIO_HOME));
    P(m, 'mushroom', 3, 4, { glow: true, color: '#f2d24a' });
    m.light(3, 4, 30);
    m.check(3, 4, look({ 0: "A glowing mushroom Shelly uses as a night-light. She asked its permission first. It said yes, in its way." }));

    // ---- middle
    rug(m, 4, 4, 5, 2, '#9aa04a');
    rug(m, 6, 7, 2, 1, '#5a9a48');

    // ---- breakfast nook: Shelly's rock, the stump table, Quack's chair
    P(m, 'rock', 9, 5, { size: 0.75 });
    m.check(9, 5, look({ 0: "Shelly's chair. It's a rock. She's had it since before rocks were in style." }));
    const tbl = P(m, 'stump', 10, 5);
    if (tbl) decal(m, 'cups', 10, 5, { dy: 1, lift: 7 });
    m.check(10, 5, function* (g) {
      if (quackFound(g)) yield g.say(null, 'A stump table set for two: a big leaf plate and a very small leaf plate. Both of them have crumbs on them. Good crumbs.');
      else yield g.say(null, 'A stump table set for two: a big leaf plate and a very small leaf plate. The small plate has been set every morning anyway.');
    });
    P(m, 'chair', 11, 5, { color: '#e0b860' });
    m.check(11, 5, function* (g) {
      const s = stage(g.state);
      if (s >= 8) { yield g.say(null, "Quack's chair has a cushion on it now. Shelly made it herself. It took her a week. She's very proud of the week."); return; }
      if (quackFound(g)) {
        yield g.say(null, "Quack's chair. Exactly duck-sized.");
        if (g.inParty('quack')) yield g.say(g.name('quack'), "I'm just going to sit in it for a second. ...Okay. It still fits. Okay. Good.");
        return;
      }
      if (s >= 4) { yield g.say(null, ["Quack's chair. You set his ID tag on the seat for a moment: QUACK — IF FOUND, CALL POND.", "Shelly is the pond. She's been waiting by the chair."]); return; }
      yield g.say(null, ["A tiny chair, exactly duck-sized. Quack sits in it every morning for breakfast.", "He hasn't sat in it for a while now. Shelly has dusted it every day anyway."]);
      yield* chime(g, 'hazel', "...We're going to find him, Shelly. I found Steven. I'm very good at finding.");
    });

    // ---- left: presents and the pebble collection
    m.present(1, 6, 'shell_polish', 'park.int.p_home2');
    decal(m, 'pebbles', 1, 7, { dx: 3 });
    m.solid(1, 7);
    m.check(1, 7, function* (g) {
      if (stage(g.state) >= 8) yield g.say(null, ["Shelly's pebble collection. Two hundred and thirteen pebbles.", "The newest sits apart from the others on a little leaf. It's from under the park. It's still a tiny bit warm."]);
      else yield g.say(null, "Shelly's pebble collection. Two hundred and twelve pebbles, sorted by feel: 'Smooth,' 'Smoother,' and 'Still Thinking About It.'");
      yield* chime(g, 'pip', "Can I hold one? Just to hold. Okay, two. I'll give them back. Okay, I'll give ONE back.");
    });

    // ---- right: cattails and a cookie
    P(m, 'reeds', 11, 6);
    m.check(11, 6, look({ 0: "Cattails in a jar of pond water. Shelly brought them in so they'd have somewhere warm to be." }));
    m.present(11, 7, 'cookie', 'park.int.p_home1');
  },
});

// ====================================================================== THE GREAT OAK'S ROOT HOLLOW
function* hum(g) {
  const s = g.state, st = stage(s);
  if (st >= 8) {
    yield g.say(null, ["You lay a hand on the big root. It's warm. Not hot. Warm, like a mug somebody just put down.", "The hum hasn't gone. It's settled. Like a house at night, after everyone's home."]);
    if (g.has('rootphone')) yield g.say(null, "The Rootphone, held against the root, prints: 'thank you.' Then, after a while: 'zzz.'");
    return;
  }
  if (st === 7) { yield g.say(null, ["The root is cold and very still, like it's holding its breath.", "The hum is coming from far below now. From under everything."]); return; }
  if (st >= 5) {
    yield g.say(null, 'The hum has words in it now.');
    if (g.has('rootphone')) yield g.say(null, "With the splinter in the Rootphone, the readout scrolls slowly: 'still here. still holding on. please hurry.'");
    else yield g.say(null, "You can almost make them out. Almost.");
    return;
  }
  if (st >= 3) {
    yield g.say(null, "A low, steady ache of a hum.");
    if (g.has('rootphone')) yield g.say(null, "The Rootphone reads: '...ow.' Politely. It has been saying it politely for weeks.");
    return;
  }
  if (ch3Active(s)) {
    if (s.flag('park.geraldBeaten')) {
      yield g.shake(0.6, 2);
      yield g.say(null, ["The root is VIBRATING. Dust sifts down from the ceiling.", "The Rootphone's needle is pinned: '...ow... ow... OW...'"]);
    } else {
      yield g.shake(0.4, 1);
      yield g.say(null, ["The root is practically vibrating. Shelly's shell buzzes where it touches.", "In the bag, the Rootphone rattles: '...ow...'"]);
    }
    return;
  }
  if (st === 1) { yield g.say(null, 'The hum is a little louder than before. Like a fridge in another room trying to tell you something about the milk.'); return; }
  yield g.say(null, ["You press an ear to the big root. A faint hum, like a fridge in another room.", "Shelly has heard this fridge her whole life. It's never been this loud."]);
  yield g.say('Shelly', '...Hello?');
  yield g.say(null, "The hum doesn't answer. It does keep humming, which is a kind of answer.");
}

const OWL = {
  0: function* (g) { yield g.say(null, 'The owl is asleep. Without waking up, it says:'); yield g.say('Owl', 'Who.'); yield g.say(null, 'A long pause.'); yield g.say('Owl', '...ever. Whoever. Doesn\'t matter.'); },
  1: function* (g) { yield g.say('Owl', "...no, I SAID I'd be up at night... this IS night... it's the night of the day..."); yield g.say(null, 'The owl is still asleep. It sounds like it\'s losing an argument.'); },
  2: function* (g) { yield g.say(null, 'The owl opens one eye.'); yield g.say('Owl', 'Is that goose still king?'); yield g.say(null, 'It closes the eye.'); yield g.say('Owl', 'Wake me when he\'s a duke.'); },
  3: function* (g) { yield g.say('Owl', "...Gerald's not king anymore? Pity. I liked having someone to resent."); yield g.say(null, 'Asleep again. Instantly. Impressive, really.'); },
  4: function* (g) { yield g.say('Owl', 'Who.'); yield g.say(null, 'Shelly starts to answer. The owl is asleep.'); },
  5: function* (g) {
    if (quackFound(g)) { yield g.say('Owl', "...is the duck back? Good. She's very loud in the mornings. I missed it. Don't tell her."); yield* chime(g, 'quack', "I heard that!"); yield g.say(null, 'The owl is extremely asleep.'); }
    else { yield g.say('Owl', '...no duck... too quiet... can\'t sleep when it\'s this quiet...'); yield g.say(null, 'It is sleeping fine.'); }
  },
  6: function* (g) { yield g.say(null, 'The owl is asleep wearing a Lumen Corp lanyard: HELLO MY NAME IS. It has not filled in its name. You decide not to ask.'); },
  7: function* (g) { yield g.say(null, 'The owl opens both eyes. This has never happened.'); yield g.say('Owl', "It's down there. Under everything. Be polite to it."); yield g.say(null, "Then it's asleep again, immediately, like nothing happened."); },
  8: function* (g) { yield g.say(null, "The owl is snoring. It's a happy snore. You can tell."); },
};

defineMap('park_oak_hollow', {
  name: 'Great Oak Hollow', w: 14, h: 11, music: 'mystery', ambient: 'underground', ground: T.ROOTS, dark: 0.35, bgColor: '#1a1018',
  build(m) {
    // ---- an organic hollow carved out of solid roots
    m.fill(T.ROOTS);
    m.rect(T.SOIL, 2, 3, 10, 1);
    m.rect(T.SOIL, 1, 4, 12, 4);
    m.rect(T.SOIL, 2, 8, 10, 1);
    m.rect(T.SOIL, 4, 9, 6, 1);
    m.rect(T.SOIL, 6, 10, 2, 1);
    m.rect(T.GLOW, 5, 3, 4, 1);
    m.ellipse(T.GLOW, 2.6, 6.9, 1.6, 1.2);
    m.ellipse(T.GLOW, 11.2, 4.6, 1.3, 1.1);
    m.warp(6, 10, 2, 1, 'park', 'fromOak');
    m.spawn('entrance', 6, 9, 'up');
    m.start(6, 9, 'up');
    if (m.spawnPoints?.entrance) m.spawnPoints.entrance.x += TS / 2;
    if (m.startPos) m.startPos.x += TS / 2;

    // ---- the back wall: three great roots; the middle one hums
    P(m, 'root', 2, 2, { w: 3, dx: -8, seed: 2 });
    P(m, 'root', 5, 2, { w: 4, dx: -8, seed: 5 });
    P(m, 'root', 9, 2, { w: 3, dx: -8, seed: 3 });
    m.light(6, 3, 52, '#8af0d8'); m.light(7, 3, 52, '#8af0d8');
    decal(m, 'carving', 3, 2, { dy: 1, lift: 6 });
    m.check(2, 2, look({
      0: function* (g) {
        yield g.say(null, ["Carved into the root, old and long since healed over: a heart with V.L. inside it.", "Underneath, smaller: 'someday, finished.'", "Whoever carved it took their time. The letters are very careful. The heart is a little lopsided."]);
        yield* chime(g, 'hazel', "'Someday, finished'? It's a tree. It's not a sandwich.");
      },
      7: ["The old carving: V.L., a lopsided heart, 'someday, finished.' Thirty years old at least.", "Somebody loved this park so much they wanted it finished. The park never needed finishing. It needed somebody to sit with it."],
      8: ["The old carving: V.L., a lopsided heart, 'someday, finished.'", "Underneath it, freshly cut, in the same careful letters: 'never mind. it already is.'"],
    }), { w: 3 });
    m.check(5, 2, hum, { w: 4 });
    decal(m, 'token', 10, 2, { dy: 1, lift: 9, dx: 2 });
    m.check(9, 2, look({
      0: ["An old brass token pressed into the root: BELLWETHER PARK — 1891 — GOOD FOR ONE (1) RIDE.", "Ride on what, it doesn't say. The root has grown halfway around it, like it's holding on."],
      7: ["The 1891 token. Somewhere under the park, something from 1891 is waiting too.", "The root's grip on the token has loosened, just slightly, like it's ready to let you look."],
      8: "The 1891 token. The root has let go of it a little. It's still holding on, just not as hard. That seems right.",
    }), { w: 3 });

    // ---- Hazel's grandmother's acorn vault
    decal(m, 'vault', 2, 4, { dx: -6 });
    m.solid(1, 4, 2, 1);
    m.check(1, 4, function* (g) {
      yield g.say(null, ["A little round door in a mound of roots, with an acorn carved on it and a very serious padlock.", "A sign: HAZEL'S GRANDMOTHER'S ACORN VAULT. EST. BEFORE RECORDS. KEEP OUT. THIS MEANS YOU, HAZEL."]);
      if (!g.inParty('hazel')) { yield g.say(null, "You don't know the combination. You have a strong feeling it's an acorn."); return; }
      const hz = g.name('hazel');
      if (g.flag('park.int.vault')) { yield g.say(hz, "I'm not crying. Squirrels don't cry. We just have very damp eyes, for structural reasons."); return; }
      yield g.say(hz, ["Gran kept her life savings in there. Four hundred acorns. Every single one named.", "When she forgot a name, we had a little funeral."]);
      const r = yield g.ask(hz, 'I think I know the combination. ...Should I?', ['Open it', 'Leave it']);
      if (r !== 0) { yield g.say(hz, "Yeah. Gran would want it locked. Gran would want EVERYTHING locked."); return; }
      yield g.say(hz, "Steven's birthday.");
      g.sfx('blip', 1.6);
      yield g.say(null, ["Click.", "Inside: four hundred acorns in tidy rows, and a note in very tiny handwriting: 'HAZEL. EAT A VEGETABLE. LOVE, GRAN.'"]);
      yield g.say(hz, ["...She knew I'd come.", "There's an emergency bag in the back. Gran would want us to have it. She'd also want me to eat a vegetable. One thing at a time."]);
      const ok = yield g.give('trailmix');
      if (ok) g.set('park.int.vault');
    }, { w: 2 });

    // ---- glow
    P(m, ['glowshroom', 'mushroom'], 1, 7, { glow: true, color: '#6ad4c8' });
    P(m, ['glowshroom', 'mushroom'], 12, 4, { glow: true, color: '#a678e8', colors: ['#a678e8', '#3ec8bc'] });
    P(m, ['glowshroom', 'mushroom'], 9, 8, { glow: true, color: '#6ad4c8' });
    P(m, 'mushroom', 2, 3, { glow: true, color: '#6ad4c8' });
    P(m, 'mushroom', 11, 3, { glow: true, color: '#a678e8' });
    P(m, 'mushroom', 5, 8, { glow: true, color: '#6ad4c8' });
    P(m, 'mushroom', 4, 9, { glow: true, color: '#a678e8' });
    for (const [x, y, c] of [[1, 7, '#6ad4c8'], [12, 4, '#a678e8'], [9, 8, '#6ad4c8'], [2, 6, '#8af0d8'], [11, 5, '#8af0d8']]) m.light(x, y, 40, c);
    const shroom = look({
      0: 'Glowing mushrooms. They brighten a little when you lean close, like they\'re glad of the company.',
      2: 'The glowing mushrooms are pulsing, fast, in time with the hum. Like a heartbeat after running.',
      3: 'Glowing mushrooms. They brighten a little when you lean close, like they\'re glad of the company.',
      8: 'The glowing mushrooms are pulsing slowly now. Like breathing. Like somebody asleep and fine.',
    });
    m.check(1, 7, shroom); m.check(12, 4, shroom); m.check(9, 8, shroom);

    // ---- the owl, sleeping on the job
    m.npc('owl', 11, 5, { critter: 'owl', name: 'Owl', dir: 'left', talk: talk(null, OWL) });
    m.present(12, 6, 'friendship_bracelet', 'park.int.p_oak1');

    // ---- floor odds and ends
    decal(m, 'shells', 3, 8);
    m.check(3, 8, function* (g) {
      yield g.say(null, 'A heap of old acorn shells. Hundreds. Very neatly stacked.');
      if (g.inParty('hazel')) {
        yield g.say(g.name('hazel'), 'These are... the ancestors.');
        yield g.say('Shelly', "They're shells.");
        yield g.say(g.name('hazel'), 'The ANCESTORS, Shelly.');
      }
    });
    decal(m, 'puddle', 8, 7, { dx: 3, dy: 2 });
    m.check(8, 7, look({
      0: 'A puddle of very clear water. In it you can see the roots overhead and your own face. Both look like they\'ve been worried lately.',
      8: 'A puddle of very clear water. In it you can see the roots overhead and your own face. Both look like they finally got a good night\'s sleep.',
    }), { w: 2 });
    if (P(m, 'lostpile', 10, 8, { dx: 4 })) {
      m.check(10, 8, look({
        0: ['A little pile of lost things the roots have pulled down from the park above: a mitten, a kite, a single sneaker.', "They're lined up neatly. Like they're waiting their turn for something."],
        8: "The little pile of lost things is mostly gone. Returned, you'd guess. The roots kept one mitten. They seem attached to it.",
      }), { w: 2 });
    }
    P(m, 'rock', 12, 7, { size: 0.7 });
    P(m, 'rock', 2, 8, { size: 0.6 });
  },
});

// ====================================================================== TOOLSHED
const HECTOR = { skin: 'c', hair: '#3a2a1a', hairStyle: 'short', shirt: '#c8703a', pants: '#4a5a7a', shoes: '#4a3022', hat: 'cap', hatColor: '#4e8a5a', accent: '#8a9a5a', accentStyle: 'vest' };
const HECTOR_LINES = {
  0: [
    ["Hector. Groundskeeper. Thirty-one years.", "Never seen plants act like this. A hedge walked off the main path last night. Found it at the bus stop.", "It didn't have a ticket."],
    ["Roots are pushing up through the path by the oak. I smoothed it over.", "Came back an hour later, it'd pushed up again. In a sort of... shrug shape."],
  ],
  1: [
    ["Hedge tried to leave again. Got as far as the north gate.", "I asked it where it thought it was going. Hedges don't talk. But it LEANED. You know?"],
    "Tulips by the pond shut at noon and wouldn't open. I knocked. Polite. Nothing. That's not a tulip thing. That's a feelings thing.",
  ],
  2: [
    ["Geese took my mower. Didn't steal it. 'Requisitioned it for the crown.'", "They left a receipt. The receipt's a feather. I filed it under F."],
    "Every flower in the fountain beds turned to face the castle. The fountain. They're calling it a castle now. I'm not.",
  ],
  3: [
    ["Path by the oak cracked clean down the middle this morning. Like the ground took a deep breath.", "I put a cone on it. Cone fell in. Not far. Just far enough to make a point."],
    "Got my mower back. Gerald returned it himself. Said, 'The crown regrets.' There's a little crown sticker on the handle now. I'm leaving it.",
  ],
  4: [
    ["Flowerbeds by the south gate all turned to face the city. Every one.", "Like they're watching something they don't like."],
    "Pigeons on my shed roof have a union now. Filed a grievance about my radio. It's fair. It's mostly polka.",
  ],
  5: [
    ["Roots came up through the shed floor last night. See that?", "I didn't patch it. Felt rude. Like hanging up on somebody."],
    "Lumen put orange fencing up at the edge of the park. Every hedge on our side scooted back an inch. I measured.",
  ],
  6: [
    ["Lumen fella came by with a clipboard. Asked how long it'd take to 'clear the old oak.'", "I said, 'Longer than you.' He wrote that down."],
    ["Thirty years back, a young fella with a sketchbook used to follow me around asking the name of every plant in here.", "Wrote 'em all down. Wonder whatever happened to him."],
  ],
  7: [["Ground's gone still. Plants are holding their breath.", "Thirty-one years, I know a held breath when I see one. Whatever you're doing down there, go gentle."]],
  8: [
    ["Hedge came back on its own this morning. Planted itself right where it used to be. Little bit to the left.", "I let it have the left."],
    ["There's a sprout by the old oak. I put a little fence around it.", "Not to keep it in. To keep it company."],
  ],
};

defineMap('park_toolshed', {
  name: "Groundskeeper's Shed", w: 10, h: 8, music: 'interior', ambient: 'interior', ground: T.WOOD,
  build(m) {
    room(m, { w: 10, h: 8, floor: T.WOOD, door: 4, to: 'park', spawn: 'fromShed', wall: 'wood', wallColor: '#9a7a5a' });

    // ---- back wall
    const wb = P(m, 'counter', 1, 3, { w: 2, dx: -8, top: '#a8988a', color: '#7a5a3c' });
    wall(m, 'pegboard', 1, 12, { dx: 8 });
    m.check(1, 3, look({ 0: "Hector's workbench: a sharpening stone, a thermos, and a crossword where every single answer has been filled in as HEDGE. Six across is correct." }));
    m.check(2, 3, look({
      0: ["Above the workbench, a pegboard of tools, each one traced in marker so you know where it goes.", "One outline is shaped exactly like a goose. Hector says he's 'not ready to talk about the goose outline.'"],
      8: "Above the workbench, the pegboard. Hanging in the goose outline: a goose-shaped cookie cutter. Hector has made peace with something.",
    }));
    if (!wb) m.solid(1, 3, 2, 1);
    wall(m, 'goosesign', 3, 13, { dx: 8, when: s => stage(s) < 8 });
    wall(m, 'goosesign1', 3, 13, { dx: 8, when: s => stage(s) >= 8 });
    m.check(3, 2, function* (g) {
      const st = stage(g.state);
      if (st >= 8) { yield g.say(null, "DAYS SINCE LAST GOOSE INCIDENT: 1. Somebody painted the 1 over the 0, very carefully. It's the proudest thing in the shed."); return; }
      yield g.say(null, "DAYS SINCE LAST GOOSE INCIDENT: 0. It isn't a flip card. The 0 is painted on. Hector made his peace with that years ago.");
      if (st === 2) yield g.say(null, 'Outside the window, a goose is checking that it still says 0.');
      else if (st >= 3) yield g.say(null, "Somebody has chalked a tiny 1 next to the 0. Then erased it. Then written it again. Then erased it.");
      yield* chime(g, 'spike', 'Zero. ...Respect.');
    }, { w: 2 });
    P(m, 'window', 5, WALL_ROW, { dx: 8, dy: 1, curtain: '#e8c050' });
    m.check(5, 2, look({
      0: 'Through the little window: the hedge maze. One of the hedges is looking back at you. It moves when you blink.',
      8: 'Through the little window: the hedge maze, all hedges present and accounted for. One is slightly to the left. It looks very content.',
    }), { w: 2 });

    // ---- rakes, and the hedge in time-out
    decal(m, 'rakes', 7, 3, { dx: 8 });
    m.solid(7, 3, 2, 1);
    m.check(7, 3, look({ 0: "Three rakes on hooks: Monday, Wednesday and Friday. Tuesday and Thursday are 'out in the field.' Nobody talks about Saturday." }), { w: 2 });
    P(m, 'bush', 6, 3, { size: 0.6, seed: 4, when: s => stage(s) < 8, dy: -3 });
    decal(m, 'tub', 6, 3, { dy: 1 });
    decal(m, 'timeout', 6, 3, { dy: 2, dx: 7, when: s => stage(s) < 8 });
    m.solid(6, 3);
    m.check(6, 3, look({
      0: ["A small hedge in a tub, with a sign: TIME OUT.", "Hector caught it walking off the main path. It's been in here since Tuesday. It is not sorry."],
      2: "The hedge in time-out is leaning hard toward the door. Toward the fountain. Like it wants to go join something.",
      3: ["A small hedge in a tub, with a sign: TIME OUT.", "Hector caught it walking off the main path. It's been in here since Tuesday. It is not sorry."],
      5: "The hedge in time-out has put out one small white flower. Hector says it's 'a negotiation tactic.'",
      8: ["The tub is empty except for a little dirt and a note: 'THANKS FOR HAVING ME. — HEDGE.'", "Hector swears he didn't write it."],
    }));

    // ---- mowers, sacks, wheelbarrow
    decal(m, 'mower', 1, 5, { dx: 3, when: s => stage(s) !== 2 });
    decal(m, 'feather', 1, 5, { dx: 1, when: s => stage(s) === 2 });
    m.solid(1, 5);
    m.check(1, 5, look({
      0: "A push mower named OLD RELIABLE. It is not reliable. It is old.",
      2: ["Where the push mower usually lives: one white feather and a note in very formal handwriting.", "'REQUISITIONED BY THE CROWN. THE CROWN WILL MOW WHAT IT PLEASES.' Nothing has been mowed."],
      3: "OLD RELIABLE is back, with a tiny crown sticker on the handle. It starts on the first pull now. Nobody can explain this.",
    }));
    decal(m, 'sacks', 8, 4, { dx: -3 });
    decal(m, 'sprouts', 8, 4, { dx: -2, dy: 1, lift: 14, when: s => stage(s) >= 8 });
    m.solid(8, 4);
    m.check(8, 4, look({
      0: "Sacks of grass seed, bonemeal, and one sack labeled MYSTERY MULCH (DO NOT). It is moving slightly.",
      8: "Sacks of grass seed and bonemeal. MYSTERY MULCH has sprouted tiny flowers out of the top. Hector says it was 'a good kid the whole time.'",
    }));
    decal(m, 'ridemower', 7, 5, { dx: 8 });
    m.solid(7, 5, 2, 1);
    m.check(7, 5, look({
      0: "A riding mower named NEW RELIABLE. It has started twice. Both times it drove itself into the pond. It's sitting on a towel.",
      8: "NEW RELIABLE has a parade ribbon taped to it. It's going to be in the parade. Hector will be pushing it.",
    }), { w: 2 });
    decal(m, 'barrow', 1, 6, { dx: 8 });
    m.solid(1, 6, 2, 1);
    m.check(1, 6, function* (g) {
      yield g.say(null, 'A wheelbarrow with a flat tire. Hector keeps it for sentimental reasons. It hauled the first load of dirt for the fourth fountain.');
      yield* chime(g, 'shelly', '...I remember that dirt.');
    }, { w: 2 });

    // ---- the floor has opinions now
    decal(m, 'rootcrack', 3, 4, { when: s => stage(s) >= 5, dy: 1 });
    m.check(3, 4, look({
      5: 'Roots have pushed up through the floorboards. Gently. Like somebody lifting a blanket to check on you.',
      8: "The roots have settled back down. Hector left the gap in the floor. He's put a tiny doormat beside it. For the roots.",
    }), { w: 2, when: s => stage(s) >= 5 });

    rug(m, 4, 6, 2, 1, '#6a8a4a');
    m.present(8, 6, 'slingshot', 'park.int.p_shed1');
    m.npc('hector', 6, 4, { look: HECTOR, name: 'Hector', dir: 'down', talk: chat('Hector', 'hec', HECTOR_LINES) });
  },
});
