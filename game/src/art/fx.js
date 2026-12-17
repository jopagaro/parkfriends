// Battle FX for Park Friends: silly, non-violent, crisp pixel effects.
// Pure Canvas2D, integer coordinates, flat colours, ink outlines. Stateless: every
// effect is a pure function of normalized time t (0..1), so it can be scrubbed.
//
//   import { FX, fxFor, drawFx, numberPop, shakeOffset } from '../art/fx.js';
//   const spec = fxFor(skill.anim, skill);          // -> { name, dur } or null (unknown -> draw nothing)
//   drawFx(g, spec.name, elapsed / spec.dur, x, y, { w, h });   // t normalized 0..1, x,y = target centre
//   drawFx(g, spec.name, elapsed, x, y, { dur: spec.dur });     // ...or t in seconds when opts.dur is given
//   fxName(anim, src) -> plain key string | null;  fxDur(name) -> seconds
//
// opts: { w, h (target box, default 48), color (tint), n (count), seed (variety),
//         scale (bigger projectile), from:{x,y} (projectile origin), text (label),
//         spread (width for area effects) }
import { drawText, textWidth, charWidth } from '../core/font.js';
import { mix } from '../core/gfx.js';

const TAU = Math.PI * 2;
const INK = '#2b1d3a';
const C = {
  ink: INK, ink2: '#45305a', white: '#fffdf4', cream: '#fbeec8', cream2: '#e8d4a0',
  y0: '#c89a28', y1: '#f2d24a', y2: '#fff09a',
  o0: '#b8582a', o1: '#e88838', o2: '#f8b860',
  r0: '#9c2c3c', r1: '#d84850', r2: '#f07a6a',
  p0: '#b84a7a', p1: '#ec7aa8', p2: '#ffb4cc',
  b0: '#2a3a8a', b1: '#4a64c8', b2: '#7a98ee', b3: '#b8ccff',
  w0: '#2c5aa8', w1: '#3f7ed0', w2: '#5aa4e8', w3: '#9ad0f4', foam: '#e6f6ff',
  g0: '#1f5a3a', g1: '#2f7a42', g2: '#46a04c', g3: '#72c65c', g4: '#a8e27a', g5: '#c4ef8c',
  t0: '#1e6a6a', t1: '#34a0a0', t2: '#6ad4c8',
  v0: '#4a2a6e', v1: '#7a4aa8', v2: '#a878d8',
  s0: '#5c5a78', s1: '#8a88a6', s2: '#b4b2c8', s3: '#dcdae6',
  d0: '#8a5a32', d1: '#b07a44', d2: '#d29c5c', d3: '#ecc485',
  k0: '#4a2c24', k1: '#6e4230', k2: '#94603e',
};
const CONF = [C.r2, C.y1, C.b2, C.g3, C.p1, C.o1, C.t2, C.v2];
const STINK = ['#9aae48', '#6e8432', '#c8d878'];

// ---------------------------------------------------------------- math
const clamp01 = v => (v < 0 ? 0 : v > 1 ? 1 : v);
const seg = (t, a, b) => clamp01((t - a) / (b - a));
const lerp = (a, b, u) => a + (b - a) * u;
const eOut = u => 1 - (1 - u) * (1 - u);
const eIn = u => u * u;
const eBack = u => { const c = 1.9, v = u - 1; return 1 + (c + 1) * v * v * v + c * v * v; };
const PI = Math.PI;
function hash(a, b = 0, c = 0) {
  let h = Math.imul((a | 0) ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul((b | 0) + 0x165667b1, 0xc2b2ae35) ^ Math.imul((c | 0) + 0x27d4eb2f, 0x2c1b3c6d);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d); h = Math.imul(h ^ (h >>> 12), 0x297a2d39); h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}
// frame-ish flicker driven by t: true on alternate ~1/20s slices once t > from
const blink = (t, dur, from) => t < from || ((t * dur * 24) | 0) % 2 === 0;
const dims = o => [o.w || 48, o.h || 48, o.seed || 0];

// ---------------------------------------------------------------- primitives
function rect(g, x, y, w, h, c) {
  x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h);
  if (w <= 0 || h <= 0) return;
  g.fillStyle = c; g.fillRect(x, y, w, h);
}
function line(g, x0, y0, x1, y1, c, th = 1) {
  x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
  const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
  let err = dx + dy, n = 0;
  const o = th >> 1;
  g.fillStyle = c;
  for (;;) {
    g.fillRect(x0 - o, y0 - o, th, th);
    if ((x0 === x1 && y0 === y1) || ++n > 3000) break;
    const e2 = 2 * err;
    if (e2 >= dy) { err += dy; x0 += sx; }
    if (e2 <= dx) { err += dx; y0 += sy; }
  }
}
// ink-outlined line (3px ink under a 1px colour line)
function oline(g, x0, y0, x1, y1, c) { line(g, x0, y0, x1, y1, INK, 3); line(g, x0, y0, x1, y1, c, 1); }
// filled ellipse (th=0) or ring of thickness th. c may be a colour or a CanvasPattern.
function ellipse(g, cx, cy, rx, ry, c, th = 0) {
  cx = Math.round(cx); cy = Math.round(cy);
  if (rx < 0.5 || ry < 0.5) { if (rx >= 0 && ry >= 0) { g.fillStyle = c; g.fillRect(cx, cy, 1, 1); } return; }
  g.fillStyle = c;
  const iry = Math.ceil(ry), rxi = rx - th, ryi = ry - th;
  for (let dy = -iry; dy <= iry; dy++) {
    const ny = dy / ry;
    if (ny < -1 || ny > 1) continue;
    const xo = Math.round(rx * Math.sqrt(1 - ny * ny));
    if (!th || ryi <= 0 || rxi <= 0 || Math.abs(dy) >= ryi) { g.fillRect(cx - xo, cy + dy, xo * 2 + 1, 1); continue; }
    const nyi = dy / ryi;
    const xi = Math.round(rxi * Math.sqrt(Math.max(0, 1 - nyi * nyi)));
    if (xi >= xo) { g.fillRect(cx - xo, cy + dy, 1, 1); g.fillRect(cx + xo, cy + dy, 1, 1); continue; }
    g.fillRect(cx - xo, cy + dy, xo - xi, 1);
    g.fillRect(cx + xi + 1, cy + dy, xo - xi, 1);
  }
}
function odisc(g, x, y, r, c) { ellipse(g, x, y, r + 1, r + 1, INK); ellipse(g, x, y, r, r, c); }
function arc(g, cx, cy, rx, ry, a0, a1, c, th = 1) {
  const r = Math.max(rx, ry), steps = Math.max(4, Math.ceil(r * Math.abs(a1 - a0) * 1.3));
  const o = th >> 1;
  g.fillStyle = c;
  let px = null, py = null;
  for (let i = 0; i <= steps; i++) {
    const a = a0 + (a1 - a0) * i / steps;
    const x = Math.round(cx + Math.cos(a) * rx), y = Math.round(cy + Math.sin(a) * ry);
    if (x === px && y === py) continue;
    g.fillRect(x - o, y - o, th, th); px = x; py = y;
  }
}
function dottedEllipse(g, cx, cy, rx, ry, c, gap = 1, phase = 0, shadow = true) {
  const n = Math.max(8, Math.ceil(rx * 4.6));
  for (let k = 0; k < n; k++) {
    if (gap > 1 && (k % gap)) continue;
    const a = k / n * TAU + phase;
    const x = Math.round(cx + Math.cos(a) * rx), y = Math.round(cy + Math.sin(a) * ry);
    if (shadow) rect(g, x, y + 1, 1, 1, INK);
    rect(g, x, y, 1, 1, c);
  }
}
function poly(g, pts, c) {
  let y0 = Infinity, y1 = -Infinity;
  for (const p of pts) { if (p[1] < y0) y0 = p[1]; if (p[1] > y1) y1 = p[1]; }
  g.fillStyle = c;
  const n = pts.length;
  for (let y = Math.floor(y0); y <= Math.ceil(y1); y++) {
    const sy = y + 0.5, xs = [];
    for (let i = 0, j = n - 1; i < n; j = i++) {
      const xa = pts[i][0], ya = pts[i][1], xb = pts[j][0], yb = pts[j][1];
      if ((ya <= sy) !== (yb <= sy)) xs.push(xa + (sy - ya) / (yb - ya) * (xb - xa));
    }
    xs.sort((a, b) => a - b);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      const a = Math.round(xs[k]), b = Math.round(xs[k + 1]);
      if (b > a) g.fillRect(a, y, b - a, 1);
    }
  }
}
const N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
function opoly(g, pts, c) {
  for (const [dx, dy] of N4) poly(g, pts.map(p => [p[0] + dx, p[1] + dy]), INK);
  poly(g, pts, c);
}
function burstPts(x, y, R, r, n, rot, seed = 0, jit = 0) {
  const pts = [];
  for (let i = 0; i < n * 2; i++) {
    const a = rot + i / (n * 2) * TAU;
    const rr = (i & 1 ? r : R) * (1 + (hash(i, 31, seed) - 0.5) * jit);
    pts.push([x + Math.cos(a) * rr, y + Math.sin(a) * rr]);
  }
  return pts;
}
// rounded rect with 1px ink outline
function rrect(g, x, y, w, h, c) {
  x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h);
  if (w < 4 || h < 4) return;
  rect(g, x + 1, y, w - 2, h, INK); rect(g, x, y + 1, w, h - 2, INK);
  rect(g, x + 2, y + 1, w - 4, h - 2, c); rect(g, x + 1, y + 2, w - 2, h - 4, c);
}
// puffy cloud from circles [[x,y,r],...]: ink rim, shade, body, highlight
function cloud(g, circles, body, shade) {
  for (const [x, y, r] of circles) if (r > 0.4) ellipse(g, x, y, r + 1, r + 1, INK);
  for (const [x, y, r] of circles) if (r > 0.4) ellipse(g, x, y, r, r, shade || body);
  for (const [x, y, r] of circles) if (r > 1.4) ellipse(g, x - 1, y - 1, r - 1, r - 1, body);
}
function wiggle(g, x, y, t, c, n = 8) {
  for (let i = 0; i < n; i++) {
    const px = x + Math.round(Math.sin(i * 0.9 + t * 20) * 2);
    rect(g, px, y + i + 1, 1, 1, INK); rect(g, px, y + i, 1, 1, c);
  }
}
function scribble(g, x, y, len, c, seed = 0) {
  for (let i = 0; i < len; i++) {
    if (hash(i >> 2, 77, seed) < 0.18 && (i & 3) === 3) continue; // word gaps
    rect(g, x + i, y + Math.round(Math.sin(i * 1.7 + seed) * 1), 1, 1, c);
  }
}
function patterns(g) { return g.__pfFxPat || (g.__pfFxPat = new Map()); }
// 50% (kind 0) or 25% (kind 1) checker pattern in colour c
function dither(g, c, kind = 0) {
  const m = patterns(g), key = c + '|' + kind;
  let p = m.get(key);
  if (p) return p;
  const cv = document.createElement('canvas');
  cv.width = cv.height = kind ? 4 : 2;
  const x2 = cv.getContext('2d');
  x2.fillStyle = c;
  if (kind) { x2.fillRect(0, 0, 1, 1); x2.fillRect(2, 2, 1, 1); } else { x2.fillRect(0, 0, 1, 1); x2.fillRect(1, 1, 1, 1); }
  p = g.createPattern(cv, 'repeat');
  m.set(key, p);
  return p;
}

// ---------------------------------------------------------------- sprites
// Char grids. '.' = transparent. o:1 = auto 1px ink outline. p = char -> colour.
const SPR = {
  acorn: { o: 1, p: { b: C.k0, C: C.k1, c: C.k2, N: C.d2, n: C.d1, h: C.d3, k: INK }, r: [
    '...b...',
    '.CcCcC.',
    'CcCcCcC',
    'CCCCCCC',
    '.nhNNn.',
    '.hkNkn.',
    '.nNNNn.',
    '..nNn..',
    '...n...',
  ] },
  shell: { o: 1, p: { G: C.g1, g: C.g0, Y: C.g3, y: C.cream2 }, r: [
    '...GGGGGG...',
    '.GGgYYgYYgG.',
    'GgYYgYYgYYgG',
    'GgYYgYYgYYgG',
    'GGggGggGggGG',
    'yyyyyyyyyyyy',
    '.yyyyyyyyyy.',
  ] },
  heart: { o: 1, p: { R: C.p1, w: C.white, r: C.p0 }, r: [
    '.RR.RR.',
    'RwRRRRR',
    'RRRRRRR',
    '.RRRRr.',
    '..RRr..',
    '...r...',
  ] },
  heart3: { o: 1, p: { R: C.p1 }, r: ['R.R', 'RRR', '.R.'] },
  note: { o: 1, p: { X: C.y1 }, r: [
    '...XX.',
    '...X.X',
    '...X..',
    '...X..',
    '.XXX..',
    'XXXX..',
    '.XX...',
  ] },
  note2: { o: 1, p: { X: C.y1 }, r: [
    '..XXXXX',
    '..X...X',
    '..X...X',
    '.XX..XX',
    'XXX.XXX',
    'XX..XX.',
  ] },
  z: { o: 1, p: { X: C.b3 }, r: ['XXXXX', '...X.', '..X..', '.X...', 'XXXXX'] },
  qmark: { o: 1, p: { X: C.y1 }, r: ['.XXX.', 'XX.XX', '...XX', '..XX.', '..X..', '.....', '..X..'] },
  bang: { o: 1, p: { X: C.y1 }, r: ['XX', 'XX', 'XX', 'XX', '..', 'XX'] },
  bird: { o: 1, p: { Y: C.y1, k: INK, O: C.o1, w: C.y2 }, r: [
    '..YY..',
    '.YYkYO',
    'wwYYY.',
    '.YYY..',
  ] },
  star: { o: 1, p: { X: C.y1, w: C.y2 }, r: ['..X..', '..X..', 'XXwXX', '.XXX.', '.X.X.'] },
  spark: { o: 0, p: { X: C.y2, w: C.white }, r: ['..X..', '..X..', 'XXwXX', '..X..', '..X..'] },
  spark3: { o: 0, p: { X: C.y2, w: C.white }, r: ['.X.', 'XwX', '.X.'] },
  sparkBig: { o: 0, p: { X: C.y2, w: C.white }, r: ['...X...', '...X...', '..XwX..', 'XXwwwXX', '..XwX..', '...X...', '...X...'] },
  plus: { o: 1, p: { X: C.g3, w: C.g5 }, r: ['..XX..', '..wX..', 'XwwXXX', 'XXXXXX', '..XX..', '..XX..'] },
  arrow: { o: 1, p: { X: C.g3, w: C.g5, d: C.g2 }, r: [
    '...X...',
    '..wXX..',
    '.wXXXX.',
    'wXXXXXd',
    '..wXd..',
    '..wXd..',
    '..wXd..',
  ] },
  coin: { o: 1, p: { Y: C.y1, y: C.y0, w: C.y2 }, r: ['.yyyy.', 'yYwYYy', 'yYwYYy', 'yYYYYy', 'yYYYyy', '.yyyy.'] },
  drop: { o: 1, p: { B: C.w2, b: C.w3 }, r: ['.B.', 'BbB', 'BBB', '.B.'] },
  sweat: { o: 1, p: { B: C.w2, b: C.foam, D: C.w1 }, r: ['..B..', '..B..', '.BbB.', 'BbBBB', 'BbBDB', 'BBBDB', '.BDB.'] },
  balloon: { o: 1, p: { B: C.w2, b: C.w3, w: C.white, k: INK }, r: [
    '..BBB..',
    '.BbwBB.',
    'BBwbBBB',
    'BBbBBBB',
    'BBBBBBB',
    '.BBBBB.',
    '..BBB..',
    '...k...',
  ] },
  feather: { o: 1, p: { w: C.white, s: C.s3, q: C.s1 }, r: ['..w', '.ww', '.ws', 'wws', 'wsq', 'ws.', 'sq.', 'q..'] },
  wasp: { o: 1, p: { Y: C.y1, k: INK, w: C.foam, s: C.s2 }, r: [
    '...ww....',
    '..wwww...',
    '.YYYkYkY.',
    'YkYYkYkYs',
    '.YY.kYkY.',
  ] },
  wasp2: { o: 1, p: { Y: C.y1, k: INK, w: C.foam, s: C.s2 }, r: [
    '.........',
    '..wwww...',
    '.YYYkYkY.',
    'YkYYkYkYs',
    '.YY.kYkY.',
  ] },
  dart: { o: 1, p: { Y: C.y1, s: C.white, r: C.r1 }, r: ['Y.........r', 'YYsssssssrr', 'Y.........r'] },
  leaf: { o: 1, p: { G: C.g3, g: C.g2 }, r: ['...GG', '.GGGg', 'GGgg.', 'g....'] },
  cookie: { o: 1, p: { C: C.d2, c: C.d1, k: C.k0 }, r: ['.CCC.', 'CkCCC', 'CCCkC', 'CkCCc', '.Ccc.'] },
  house: { o: 1, p: { R: C.r1, w: C.cream, b: C.w3, d: C.k2 }, r: [
    '...R...',
    '..RRR..',
    '.RRRRR.',
    'RRRRRRR',
    '.wbwdw.',
    '.wwwdw.',
  ] },
  whistle: { o: 1, p: { S: C.s2, s: C.s3, d: C.s1 }, r: [
    '..SSS.....',
    '.SssSSSSSS',
    'SSs.dSSSSS',
    'SSsddS....',
    '.SSSS.....',
  ] },
  // chaos junk
  duck: { o: 1, p: { Y: C.y1, k: INK, O: C.o1 }, r: ['..YYY..', '.YYkY..', '.YYYYOO', 'Y..YY..', 'YYYYYYY', 'YYYYYYY', '.YYYYY.'] },
  banana: { o: 1, p: { Y: C.y1, y: C.y0, k: C.k0 }, r: ['.....k', '....YY', '....YY', '...YYy', 'YYYYy.', '.yyy..'] },
  sock: { o: 1, p: { W: C.white, R: C.r1 }, r: ['..WWW', '..RRR', '..WWW', '..RRR', 'WWWWW', 'RRRRR', 'WWWW.'] },
  fish: { o: 1, p: { B: C.b2, b: C.b3, k: INK }, r: ['.BBBB..B', 'BkBBBBBB', 'BBBbbBB.', '.BBBB..B'] },
  cupcake: { o: 1, p: { P: C.p1, w: C.p2, r: C.r1, T: C.d2, t: C.d1 }, r: ['...r...', '.PPPPP.', 'PPwPPPP', 'PPPPPPP', '.TtTtT.', '.tTtTt.', '..TtT..'] },
  smiley: { o: 1, p: { Y: C.y1, k: INK }, r: ['.YYYY.', 'YkYYkY', 'YYYYYY', 'kYYYYk', 'YkkkkY', '.YYYY.'] },
  pizza: { o: 1, p: { O: C.o1, Y: C.y2, r: C.r1 }, r: ['OOOOOOO', 'YrYYYrY', '.YYYrY.', '..YrY..', '...Y...'] },
  dice: { o: 1, p: { W: C.white, k: INK, s: C.s3 }, r: ['WWWWW', 'WkWWW', 'WWkWW', 'WWWkW', 'sssss'] },
  boot: { o: 1, p: { B: C.k1, b: C.k2, s: C.d3 }, r: ['.BBB..', '.BbB..', '.BbB..', '.BBBBB', 'BBBBBB', 'ssssss'] },
  flower: { o: 1, p: { P: C.p1, Y: C.y1, G: C.g2 }, r: ['.P.P.', 'PPYPP', '.PPP.', '..G.G', '..GG.'] },
};
const CHAOS = ['duck', 'banana', 'sock', 'fish', 'cupcake', 'smiley', 'pizza', 'dice', 'boot', 'flower'];

const sprCache = new Map();
function sprite(name, rot = 0, pal = null) {
  const key = name + '|' + (rot & 3) + '|' + (pal ? JSON.stringify(pal) : '');
  let cv = sprCache.get(key);
  if (cv) return cv;
  const def = SPR[name];
  if (!def) return null;
  let rows = def.r.map(r => r.split(''));
  for (let i = 0; i < (rot & 3); i++) {
    const h = rows.length, w = Math.max(...rows.map(r => r.length)), nr = [];
    for (let x = 0; x < w; x++) { const row = []; for (let y = h - 1; y >= 0; y--) row.push(rows[y][x] ?? '.'); nr.push(row); }
    rows = nr;
  }
  const h = rows.length, w = Math.max(...rows.map(r => r.length)), o = def.o ? 1 : 0;
  cv = document.createElement('canvas');
  cv.width = w + o * 2; cv.height = h + o * 2;
  const x2 = cv.getContext('2d');
  const cols = { ...def.p, ...(pal || {}) };
  const solid = (x, y) => y >= 0 && y < h && x >= 0 && x < w && rows[y][x] && rows[y][x] !== '.';
  if (o) {
    x2.fillStyle = INK;
    for (let y = -1; y <= h; y++) for (let x = -1; x <= w; x++)
      if (!solid(x, y) && (solid(x - 1, y) || solid(x + 1, y) || solid(x, y - 1) || solid(x, y + 1))) x2.fillRect(x + o, y + o, 1, 1);
  }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (solid(x, y)) {
    x2.fillStyle = cols[rows[y][x]] || '#ff00ff'; x2.fillRect(x + o, y + o, 1, 1);
  }
  sprCache.set(key, cv);
  return cv;
}
// draw sprite centred (ax/ay anchors) at x,y. o: {s (int scale), sx/sy (squash), flip, rot (90° steps), pal}
function spr(g, name, x, y, o = {}) {
  const cv = sprite(name, o.rot || 0, o.pal);
  if (!cv) return;
  const s = o.s || 1, sx = o.sx ?? 1, sy = o.sy ?? 1;
  const w = Math.max(1, Math.round(cv.width * s * Math.abs(sx))), h = Math.round(cv.height * s * Math.abs(sy));
  if (h <= 0) return;
  const dx = Math.round(x - w * (o.ax ?? 0.5)), dy = Math.round(y - h * (o.ay ?? 0.5));
  if ((sx < 0) !== !!o.flip) { g.save(); g.translate(dx + w, dy); g.scale(-1, 1); g.drawImage(cv, 0, 0, w, h); g.restore(); }
  else g.drawImage(cv, dx, dy, w, h);
}

// ---------------------------------------------------------------- text
const txtCache = new Map();
function textCanvas(s, color, outline) {
  const key = s + '|' + color + '|' + outline;
  let cv = txtCache.get(key);
  if (cv) return cv;
  cv = document.createElement('canvas');
  cv.width = textWidth(s) + 4; cv.height = 13;
  drawText(cv.getContext('2d'), s, 2, 2, color, outline ? { outline } : {});
  txtCache.set(key, cv);
  return cv;
}
// Effect words are lifted by wordDY when drawn over the party cards (set per drawFx call)
// so they clear the card's HP/damage numbers. o.fixed = text attached to an object, never lifted.
let wordDY = 0;
// centred outlined text; o.s = integer scale
function text(g, s, x, y, color = C.white, o = {}) {
  if (s === false || s == null || s === '') return;
  if (!o.fixed) y += wordDY;
  const cv = textCanvas(String(s), color, o.outline === undefined ? INK : o.outline);
  const sc = o.s || 1, w = cv.width * sc, h = cv.height * sc;
  g.drawImage(cv, Math.round(x - w / 2), Math.round(y - h / 2), w, h);
}
// per-letter bouncing text
function wavyText(g, s, x, y, color, t, amp = 2, sc = 1) {
  if (s === false || s == null || s === '') return;
  s = String(s);
  let cx = x - (textWidth(s) * sc) / 2;
  let i = 0;
  for (const ch of s) {
    const cw = charWidth(ch) * sc;
    if (ch !== ' ') text(g, ch, cx + cw / 2, y + Math.round(Math.sin(t * 18 + i * 0.9) * amp), color, { s: sc });
    cx += cw; i++;
  }
}

// ---------------------------------------------------------------- composite pieces
// star-burst impact with "bonk" lines; u = local progress 0..1
function impact(g, x, y, u, R, sd = 0, c1 = C.y1, c2 = C.white) {
  if (u <= 0 || u >= 1) return;
  const grow = eBack(seg(u, 0, 0.3)), fade = 1 - eIn(seg(u, 0.5, 1));
  const r = R * grow * fade, rot = hash(sd, 7) * TAU;
  if (r >= 2) {
    opoly(g, burstPts(x, y, r, r * 0.5, 7, rot, sd, 0.35), c1);
    if (r >= 5) poly(g, burstPts(x, y, r * 0.5, r * 0.26, 7, rot + 0.2, sd + 1, 0.3), c2);
  }
  const lu = seg(u, 0.05, 0.6);
  if (lu > 0 && lu < 1) for (let i = 0; i < 5; i++) {
    const a = rot + (i + 0.5) / 5 * TAU;
    const r0 = R * (0.85 + lu * 0.8), r1 = r0 + Math.max(2, R * 0.5 * (1 - lu));
    oline(g, x + Math.cos(a) * r0, y + Math.sin(a) * r0, x + Math.cos(a) * r1, y + Math.sin(a) * r1, C.white);
  }
}
const BONKS = ['BONK!', 'BOINK!', 'BOP!', 'THWUMP!', 'BOING!', 'PLONK!'];
// layered comic explosion (red/orange/yellow/white) + speed lines + word
function comicBurst(g, t, x, y, R, sd, c1 = C.r1, word = null, dur = 0.55) {
  if (t <= 0 || t >= 1) return;
  const grow = eBack(seg(t, 0, 0.25)), fade = 1 - eIn(seg(t, 0.6, 1));
  const r = R * grow * fade, rot = hash(sd, 9) * TAU + t * 0.6;
  const lu = seg(t, 0, 0.5);
  if (lu < 1) for (let i = 0; i < 10; i++) {
    const a = rot + i / 10 * TAU + hash(i, 4, sd) * 0.3;
    const r0 = R * (0.75 + lu * 1.0), r1 = r0 + R * 0.55 * (1 - lu) + 2;
    oline(g, x + Math.cos(a) * r0, y + Math.sin(a) * r0, x + Math.cos(a) * r1, y + Math.sin(a) * r1, C.white);
  }
  if (r >= 2) {
    opoly(g, burstPts(x, y, r, r * 0.62, 9, rot, sd, 0.45), c1);
    poly(g, burstPts(x, y, r * 0.78, r * 0.48, 9, rot + 0.15, sd + 1, 0.4), C.o1);
    poly(g, burstPts(x, y, r * 0.55, r * 0.32, 9, rot + 0.3, sd + 2, 0.35), C.y1);
    if (r > 8) ellipse(g, x, y, r * 0.2, r * 0.2, C.white);
  }
  if (word !== false && word !== '') {
    const wd = word || BONKS[Math.floor(hash(sd, 5) * BONKS.length)];
    const tu = seg(t, 0.06, 0.92);
    if (tu > 0 && tu < 1 && blink(t, dur, 0.8)) {
      const jx = ((t * dur * 30) | 0) % 2 ? 1 : -1;
      text(g, wd, x + jx, y - R * 0.6 - eOut(tu) * 6, C.white, { s: tu < 0.1 ? 1 : 2 });
    }
  }
}
// outlined heart shape of radius ~s (implicit curve), row spans cached per size
const heartSpanCache = new Map();
function heartSpans(s) {
  const key = Math.round(s * 2) / 2;
  let sp = heartSpanCache.get(key);
  if (sp) return sp;
  sp = [];
  const S = key, R = Math.ceil(S * 1.3);
  for (let dy = -R; dy <= R; dy++) {
    let run = null;
    for (let dx = -R; dx <= R + 1; dx++) {
      const X = (dx + 0.5) / S, Y = -(dy + 0.5) / S + 0.15;
      const a = X * X + Y * Y - 1;
      const inside = dx <= R && a * a * a - X * X * Y * Y * Y <= 0;
      if (inside && run === null) run = dx;
      if (!inside && run !== null) { sp.push([dy, run, dx - run]); run = null; }
    }
  }
  heartSpanCache.set(key, sp);
  return sp;
}
function bigHeart(g, cx, cy, s, c = C.p1) {
  if (s < 1) return;
  cx = Math.round(cx); cy = Math.round(cy);
  const sp = heartSpans(s);
  g.fillStyle = INK;
  for (const [ox, oy] of N4) for (const [dy, x0, w] of sp) g.fillRect(cx + x0 + ox, cy + dy + oy, w, 1);
  g.fillStyle = mix(c, INK, 0.25);
  for (const [dy, x0, w] of sp) g.fillRect(cx + x0, cy + dy, w, 1);
  const inner = heartSpans(Math.max(1, s - 2));
  g.fillStyle = c;
  for (const [dy, x0, w] of inner) g.fillRect(cx + x0 - 1, cy + dy - 1, w, 1);
  if (s >= 5) { ellipse(g, cx - s * 0.5, cy - s * 0.5, Math.max(1, s * 0.16), Math.max(1, s * 0.12), C.white); }
}
function orb(g, x, y, c, r = 2) { odisc(g, x, y, r, c); rect(g, x - 1, y - 1, 1, 1, C.white); }
function bubble(g, x, y, r, c) {
  ellipse(g, x, y, r + 1, r + 1, INK, 3);
  ellipse(g, x, y, r, r, c, 1);
  rect(g, x - Math.max(1, r * 0.5), y - Math.max(1, r * 0.5), 1, 1, C.white);
}
function popDots(g, x, y, r, c) {
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [0.7, 0.7], [-0.7, -0.7], [0.7, -0.7], [-0.7, 0.7]])
    rect(g, x + dx * (r + 2), y + dy * (r + 2), 1, 1, c);
}
function confettiPiece(g, x, y, c, phase) {
  const f = phase & 3;
  const [w, h] = f === 0 ? [3, 2] : f === 1 ? [2, 3] : f === 2 ? [1, 3] : [3, 1];
  rect(g, x + 1, y + 1, w, h, INK);
  rect(g, x, y, w, h, c);
}
function speech(g, x, y, s, k = 1, tail = 1) {
  const tw = textWidth(s) + 6, th = 11;
  const w = Math.max(6, Math.round(tw * k)), h = Math.max(5, Math.round(th * k));
  const x0 = Math.round(x - w / 2), y0 = Math.round(y - h / 2);
  if (tail) {
    const tx = x0 + (tail > 0 ? 3 : w - 6);
    rect(g, tx - 1, y0 + h - 1, 5, 4, INK); rect(g, tx, y0 + h - 1, 3, 2, C.white); rect(g, tx + (tail > 0 ? 0 : 2), y0 + h + 1, 1, 1, C.white);
  }
  rrect(g, x0, y0, w, h, C.white);
  if (k > 0.85) drawText(g, s, x0 + Math.round((w - textWidth(s)) / 2), y0 + 2, INK);
}
function pompom(g, x, y, c, k = 1) {
  const cs = [];
  for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; cs.push([x + Math.cos(a) * 4 * k, y + Math.sin(a) * 4 * k, 3 * k]); }
  cs.push([x, y, 3.5 * k]);
  cloud(g, cs, c, mix(c, INK, 0.25));
  for (let i = 0; i < 4; i++) rect(g, x + Math.cos(i * 1.6) * 3 * k, y + Math.sin(i * 1.6) * 3 * k, 1, 1, C.white);
}
function calendarPage(g, cx, cy, sx = 1) {
  const W = Math.max(2, Math.round(28 * sx)), H = 28;
  const x0 = Math.round(cx - W / 2), y0 = Math.round(cy - H / 2);
  rect(g, x0 - 1, y0 - 1, W + 2, H + 2, INK);
  rect(g, x0, y0, W, H, C.white);
  rect(g, x0, y0, W, 7, C.r1);
  if (W > 10) {
    rect(g, x0 + 4, y0 - 2, 2, 4, INK); rect(g, x0 + W - 6, y0 - 2, 2, 4, INK);
    if (sx > 0.7) drawText(g, '1974', cx - (textWidth('1974') >> 1), y0 + 10, INK);
    for (let i = 0; i < 3; i++) for (let j = 0; j < Math.floor(W / 5); j++) rect(g, x0 + 2 + j * 5, y0 + 19 + i * 2, 3, 1, C.s2);
  }
}
function rod(g, cx, y, len) {
  const x0 = Math.round(cx - len / 2);
  rect(g, x0, y - 2, len, 4, INK);
  rect(g, x0 + 1, y - 1, len - 2, 2, C.y0); rect(g, x0 + 1, y - 1, len - 2, 1, C.y1);
  for (const kx of [x0 - 3, x0 + len - 1]) { rect(g, kx, y - 3, 4, 6, INK); rect(g, kx + 1, y - 2, 2, 4, C.y1); }
}
function checkmark(g, x, y, c) {
  line(g, x, y + 2, x + 2, y + 4, INK, 3); line(g, x + 2, y + 4, x + 7, y - 2, INK, 3);
  line(g, x, y + 2, x + 2, y + 4, c, 1); line(g, x + 2, y + 4, x + 7, y - 2, c, 1);
}
function cone(g, x, y) {
  // party popper, held at bottom-left, mouth pointing up-right
  const A = [x - 7, y + 7], M1 = [x + 8, y - 2], M2 = [x + 2, y - 8];
  opoly(g, [A, M1, M2], C.r1);
  poly(g, [[x - 2, y + 2], [x + 4, y + 1], [x + 1, y - 2]], C.y1);
  poly(g, [[x + 3, y - 2], [x + 7, y - 2], [x + 2, y - 7]], C.y2);
}

// one-frame "impact frame": white disc with ink rim (the classic hit-flash beat)
function impactFrame(g, x, y, r) { ellipse(g, x, y, r + 1, r + 1, INK); ellipse(g, x, y, r, r, C.white); }
// brief full-screen flash (checker dither, so it reads as a flash without blinding)
function screenFlash(g, o, c = C.white) {
  const W = o.W || g.canvas.width, H = o.H || g.canvas.height;
  g.fillStyle = dither(g, c); g.fillRect(0, 0, W, H);
}
// anime focus lines converging on x,y from off-screen; u = 0..1 (they retract as u grows)
function focusLines(g, x, y, u, o, n = 14, sd = 0) {
  if (u <= 0 || u >= 1) return;
  // a ring of short streaks around the target (kept off the party cards below: no downward lines)
  for (let i = 0; i < n; i++) {
    const a = i / n * TAU + hash(i, 61, sd) * 0.35;
    if (Math.sin(a) > 0.3) continue;
    const r0 = 42 + hash(i, 62, sd) * 10 + eIn(u) * 50, r1 = r0 + 34 * (1 - u) + 4;
    oline(g, x + Math.cos(a) * r0, y + Math.sin(a) * r0 * 0.7, x + Math.cos(a) * r1, y + Math.sin(a) * r1 * 0.7, C.white);
  }
}

// ---------------------------------------------------------------- shared effect bodies
function acornThrow(g, t, x, y, o, s = 1) {
  const [, h, sd] = dims(o);
  const fx = o.from ? o.from.x : x - 70, fy = o.from ? o.from.y : y + 70;
  const tx = x, ty = y - h * 0.15;
  const hitT = 0.42;
  if (t < hitT) {
    const u = t / hitT;
    const px = lerp(fx, tx, u), py = lerp(fy, ty, u) - Math.sin(u * PI) * 36;
    for (let k = 1; k <= 3; k++) {
      const v = Math.max(0, u - k * 0.06);
      rect(g, lerp(fx, tx, v), lerp(fy, ty, v) - Math.sin(v * PI) * 36, 1, 1, C.white);
    }
    spr(g, 'acorn', px, py, { s, rot: (u * 10 | 0) & 3 });
    return;
  }
  impact(g, tx, ty, seg(t, hitT, hitT + 0.4), 10 * s, sd);
  const v = seg(t, hitT, 1);
  if (v < 0.65 && blink(t, 0.85, 0.85)) text(g, 'bonk', tx - 14 * s, ty - 14 * s - v * 10, C.y2);
  spr(g, 'acorn', tx + v * 50, ty - 44 * v + 100 * v * v, { s, rot: (2 + v * 14 | 0) & 3 });
}
function rollAttack(g, t, x, y, o, body, word) {
  const [w, h, sd] = dims(o);
  const gy = y + h * 0.15, hitT = 0.38;
  if (t < hitT) {
    const u = eIn(t / hitT);
    const px = x - 100 + u * (100 - w * 0.25);
    const py = gy - Math.abs(Math.sin(u * 9)) * 4;
    for (let i = 0; i < 3; i++) oline(g, px - 16 - i * 4 - 16 * u, gy - 5 + i * 5, px - 11 - i * 2, gy - 5 + i * 5, C.white);
    for (let i = 0; i < 3; i++) {
      const du = seg(u, i * 0.25, i * 0.25 + 0.5);
      if (du > 0 && du < 1) odisc(g, x - 100 + i * 25 * (1 - w * 0.0025) - du * 8, gy + 8 - du * 5, 3 * (1 - du) + 1, C.s3);
    }
    body(g, px, py, t * 40);
    return;
  }
  comicBurst(g, seg(t, hitT, hitT + 0.5), x - w * 0.1, gy - 2, 22, sd, C.r1, word, 0.8);
  const v = seg(t, hitT, 1);
  body(g, x - w * 0.25 - v * 60, gy - 50 * v + 80 * v * v, 15 + v * 30);
}
function shellBody(g, x, y, ph) {
  let sx = Math.cos(ph);
  if (Math.abs(sx) < 0.2) sx = sx < 0 ? -0.2 : 0.2;
  spr(g, 'shell', x, y, { sx, s: 2 });
}
function spikeBody(g, x, y, ph) {
  const n = 14, r = 9;
  for (let i = 0; i < n; i++) {
    const a = i / n * TAU + ph * 0.35;
    line(g, x + Math.cos(a) * 5, y + Math.sin(a) * 5, x + Math.cos(a) * (r + 4), y + Math.sin(a) * (r + 4), INK, 3);
  }
  for (let i = 0; i < n; i++) {
    const a = i / n * TAU + ph * 0.35;
    line(g, x + Math.cos(a) * 5, y + Math.sin(a) * 5, x + Math.cos(a) * (r + 3), y + Math.sin(a) * (r + 3), C.k1, 1);
    rect(g, x + Math.cos(a) * (r + 3), y + Math.sin(a) * (r + 3), 1, 1, C.cream);
  }
  odisc(g, x, y, r, C.k2);
  ellipse(g, x - 2, y - 2, 2, 2, C.d2);
  const fa = ph * 0.35;
  if (Math.cos(fa) > -0.2) { rect(g, x + Math.cos(fa) * 3, y - 1, 1, 2, INK); rect(g, x + Math.cos(fa) * 3 + 3, y - 1, 1, 2, INK); }
}
function wheelBody(g, x, y, ph) {
  ellipse(g, x, y, 11, 11, INK, 4);
  ellipse(g, x, y, 10, 10, C.s2, 2);
  for (let i = 0; i < 4; i++) { const a = ph * 0.5 + i / 4 * PI; line(g, x - Math.cos(a) * 8, y - Math.sin(a) * 8, x + Math.cos(a) * 8, y + Math.sin(a) * 8, C.s1); }
  // Pip, running flat out
  const bob = ((ph * 2) | 0) % 2;
  odisc(g, x, y + 5 - bob, 3, C.o2);
  rect(g, x + 2, y + 3 - bob, 1, 1, INK); rect(g, x - 2, y + 1 - bob, 2, 1, C.o1);
}
function soundBurst(g, t, x, y, o, word, ringC, big) {
  const [w, h] = dims(o);
  for (let i = 0; i < 3; i++) {
    const u = seg(t, i * 0.12, 0.5 + i * 0.12);
    if (u <= 0 || u >= 1) continue;
    const r = 8 + u * (w * 0.6 + 14);
    for (const s of [0, PI]) {
      arc(g, x, y, r, r * 0.9, s - 0.7, s + 0.7, INK, big ? 4 : 3);
      arc(g, x, y, r, r * 0.9, s - 0.7, s + 0.7, ringC, big ? 2 : 1);
    }
  }
  const tu = seg(t, 0.04, 0.92);
  if (tu > 0 && tu < 1 && blink(t, 0.9, 0.82)) {
    const jx = big ? (((t * 40) | 0) % 2) * 2 - 1 : 0;
    const sc = tu < 0.08 ? 1 : 2;
    wavyText(g, word, x + jx, y - h * 0.5 - 8 - eOut(tu) * 6, C.white, t, big ? 1 : 2, sc);
  }
}
function risers(g, t, x, y, o, kinds, n, spreadX, rise, t0max = 0.4, life = 0.55) {
  const [, , sd] = dims(o);
  for (let i = 0; i < n; i++) {
    const t0 = hash(i, 1, sd) * t0max, u = (t - t0) / life;
    if (u < 0 || u > 1) continue;
    if (u > 0.8 && (((t * 40) | 0) + i) % 2) continue;
    const px = x + (hash(i, 2, sd) - 0.5) * spreadX + Math.sin(u * 6 + i) * 3;
    const py = y - eOut(u) * rise * (0.7 + hash(i, 3, sd) * 0.6);
    const k = kinds[i % kinds.length];
    if (k === 'spark') spr(g, ((u * 8) | 0) % 2 ? 'spark' : 'spark3', px, py);
    else spr(g, k, px, py);
  }
}

// ---------------------------------------------------------------- effects
export const FX = {
  // ---------- hits ----------
  hit: { dur: 0.35, draw(g, t, x, y, o) {
    const [w, h, sd] = dims(o);
    const R = Math.max(8, Math.min(15, Math.min(w, h) * 0.3));
    if (t < 0.1) impactFrame(g, x, y, R * 0.7);
    impact(g, x, y, t, R, sd, o.color || C.y1);
    const u = seg(t, 0.15, 1);
    if (u > 0 && u < 1) for (let i = 0; i < 2; i++) {
      const a = -PI / 2 + (i ? 0.9 : -0.9) + (hash(i, 3, sd) - 0.5) * 0.5, d = R * 0.8 + u * R * 1.4;
      spr(g, 'star', x + Math.cos(a) * d, y + Math.sin(a) * d + u * u * 10, { rot: (u * 8 | 0) & 3 });
    }
  } },
  bigHit: { dur: 0.6, draw(g, t, x, y, o) {
    const [w, h, sd] = dims(o);
    const R = Math.max(18, Math.min(30, Math.max(w, h) * 0.5)) * (o.scale || 1);
    if (t < 0.07) { impactFrame(g, x, y, R * 0.9); return; }
    focusLines(g, x, y, seg(t, 0.07, 0.4), o, 10, sd);
    comicBurst(g, t, x, y, R, sd, o.color || C.r1, o.text ?? null, 0.6);
  } },
  smash: { dur: 0.9, draw(g, t, x, y, o) {
    const [w, h, sd] = dims(o);
    const cyc = [C.r1, C.p1, C.b1, C.v1, C.o1];
    const c1 = cyc[((t * 0.9 * 15) | 0) % cyc.length];
    if (t < 0.06) { screenFlash(g, o); impactFrame(g, x, y, Math.max(w, h) * 0.6); return; }
    focusLines(g, x, y, seg(t, 0.06, 0.45), o, 16, sd);
    if (t < 0.12) { const r = 20 + t * 500; ellipse(g, x, y, r + 2, r * 0.7 + 2, INK, 4); ellipse(g, x, y, r, r * 0.7, C.white, 2); }
    comicBurst(g, seg(t, 0, 0.85), x, y, Math.max(26, Math.max(w, h) * 0.65), sd, c1, false, 0.9);
    const tu = seg(t, 0.08, 0.95);
    if (tu > 0 && tu < 1 && blink(t, 0.9, 0.85)) {
      const sc = tu < 0.06 ? 1 : 2;
      const tc = [C.y2, C.white, C.p2][((t * 30) | 0) % 3];
      wavyText(g, o.text ?? 'SMAAAASH!!', x, y - Math.max(18, h * 0.55) - eOut(tu) * 4, tc, t, 2, sc);
    }
  } },
  multiHit: { dur: 0.8, draw(g, t, x, y, o) {
    const [w, h, sd] = dims(o), n = o.n || 4;
    for (let i = 0; i < n; i++) {
      const t0 = i / n * 0.7, u = seg(t, t0, t0 + 0.3);
      if (u <= 0 || u >= 1) continue;
      impact(g, x + (hash(i, 1, sd) - 0.5) * w * 0.6, y + (hash(i, 2, sd) - 0.5) * h * 0.6, u, 9, sd + i * 13, i % 2 ? C.y1 : C.o2);
    }
  } },
  miss: { dur: 0.6, draw(g, t, x, y, o) {
    const [w, h, sd] = dims(o);
    const u = eOut(seg(t, 0, 0.45)), hx = x - w * 0.9 + u * w * 1.9;
    if (t < 0.6) for (let i = 0; i < 3; i++) {
      const yy = y - 7 + i * 7 + Math.round(Math.sin(u * 3 + i) * 2);
      const len = (24 - i * 5) * (1 - seg(t, 0.35, 0.6));
      oline(g, hx - i * 4 - len, yy, hx - i * 4, yy, C.white);
    }
    const du = seg(t, 0.25, 1);
    if (du > 0 && du < 1) {
      const cs = [];
      for (let i = 0; i < 4; i++) cs.push([x - w * 0.3 + i * w * 0.18 + du * (6 + i * 3), y + h * 0.45 - (i % 2) * 3 - du * 8 * hash(i, 1, sd), 5 * (1 - du) + 0.6]);
      cloud(g, cs, C.s3, C.s2);
    }
    const tu = seg(t, 0.25, 1);
    if (tu > 0 && tu < 1 && blink(t, 0.6, 0.8)) text(g, 'whiff!', x, y - h * 0.5 - tu * 8, C.s3);
  } },
  acorn: { dur: 0.85, draw(g, t, x, y, o) { acornThrow(g, t, x, y, o, o.scale || 1); } },
  bigAcorn: { dur: 0.95, draw(g, t, x, y, o) { acornThrow(g, t, x, y, o, o.scale || 2); } },
  acornStorm: { dur: 1.4, draw(g, t, x, y, o) {
    const [w, h, sd] = dims(o), n = o.n || 10, spread = o.spread || w * 1.6;
    for (let i = 0; i < n; i++) {
      const t0 = hash(i, 1, sd) * 0.55, fall = 0.18;
      const ax = x + (hash(i, 2, sd) - 0.5) * spread, ay = y - h * 0.2 + (hash(i, 3, sd) - 0.5) * h * 0.4;
      const u = (t - t0) / fall;
      if (u < 0) continue;
      if (u < 1) { spr(g, 'acorn', ax - (1 - u) * 14, ay - (1 - u) * 120, { rot: (u * 6 + i | 0) & 3 }); continue; }
      const v = (t - t0 - fall) / 0.26;
      if (v >= 1) continue;
      impact(g, ax, ay, v, 7, sd + i * 7);
      const dir = hash(i, 4, sd) < 0.5 ? -1 : 1;
      spr(g, 'acorn', ax + dir * v * 26, ay - 30 * v + 70 * v * v, { rot: (v * 10 + i | 0) & 3 });
    }
  } },
  shell: { dur: 0.85, draw(g, t, x, y, o) { rollAttack(g, t, x, y, o, shellBody, o.text ?? 'THUNK!'); } },
  spikeball: { dur: 0.85, draw(g, t, x, y, o) { rollAttack(g, t, x, y, o, spikeBody, o.text ?? 'BOING!'); } },
  dash: { dur: 0.7, draw(g, t, x, y, o) { rollAttack(g, t, x, y, o, wheelBody, o.text ?? 'ZOOM!'); } },
  grudge: { dur: 1.15, draw(g, t, x, y, o) {
    const [w, h, sd] = dims(o);
    const u = seg(t, 0, 0.45);
    if (t < 0.62) {
      const py = lerp(y - h * 0.5 - 70, y - h * 0.15, eOut(u)) - (t > 0.45 ? 0 : 0);
      const px = x + Math.sin(u * 7) * 14 * (1 - u);
      const sx = t < 0.45 ? Math.abs(Math.cos(u * 6)) * 0.5 + 0.5 : 1;
      calendarPage(g, px, py, sx);
      if (t < 0.45) for (let i = 0; i < 2; i++) wiggle(g, px - 18 + i * 34, py - 10, t, C.s3, 5);
    }
    comicBurst(g, seg(t, 0.45, 1), x, y, Math.max(22, Math.max(w, h) * 0.55), sd, C.v1, o.text ?? 'GRR!', 0.7);
  } },
  needles: { dur: 1.0, draw(g, t, x, y, o) {
    const [w, h, sd] = dims(o), n = o.n || 5;
    for (let i = 0; i < n; i++) {
      const t0 = i * 0.09, fly = 0.14;
      const tx = x + (hash(i, 1, sd) - 0.4) * w * 0.55, ty = y + (hash(i, 2, sd) - 0.5) * h * 0.6;
      const u = (t - t0) / fly;
      if (u < 0) continue;
      const fx = x - 110, fy = ty + (hash(i, 3, sd) - 0.5) * 40;
      if (u < 1) {
        const px = lerp(fx, tx, u), py = lerp(fy, ty, u);
        line(g, px - 22, py, px - 14, py, C.white);
        spr(g, 'dart', px, py, { ax: 1 });
        continue;
      }
      const v = t - t0 - fly;
      const wob = Math.round(Math.sin(v * 90) * 2 * Math.max(0, 1 - v * 4));
      let px = tx, py = ty;
      const dropT = 0.8 + hash(i, 5, sd) * 0.1;
      if (t > dropT) { const d = (t - dropT) / 0.15; py += d * d * 40; px -= d * 6; }
      spr(g, 'dart', px, py + (t > dropT ? 0 : 0), { ax: 1, sy: 1 });
      if (wob && t <= dropT) { rect(g, px - 12, py - 3 + wob, 2, 1, C.white); rect(g, px - 12, py + 3 - wob, 2, 1, C.white); }
      if (v < 0.22 && v > 0.02) { arc(g, px - 8, py, 6, 6, -2.4, -0.8, C.white); }
    }
    const bu = seg(t, 0.15, 0.7);
    if (bu > 0 && bu < 1 && blink(t, 1, 0.6)) text(g, 'boing!', x + w * 0.35, y - h * 0.45 - bu * 6, C.y2);
  } },
  // ---------- support ----------
  heal: { dur: 0.9, draw(g, t, x, y, o) {
    const [w, h] = dims(o), gy = y + h * 0.42, ru = seg(t, 0, 0.6);
    if (ru < 1) { const rx = w * 0.3 + ru * w * 0.25; ellipse(g, x, gy, rx + 1, rx * 0.3 + 1, INK, 3); ellipse(g, x, gy, rx, rx * 0.3, ru < 0.5 ? C.g5 : C.g3, 1); }
    risers(g, t, x, gy - 6, o, ['heart', 'plus', 'spark'], o.n || 10, w * 0.8, h * 0.6 + 14);
  } },
  healAll: { dur: 1.1, draw(g, t, x, y, o) {
    const [w, h, sd] = dims(o), W = o.spread || Math.max(200, w), n = o.n || 26;
    for (let i = 0; i < n; i++) {
      const xi = (i + hash(i, 1, sd)) / n, t0 = xi * 0.35 + hash(i, 2, sd) * 0.1, u = (t - t0) / 0.5;
      if (u < 0 || u > 1) continue;
      if (u > 0.8 && (((t * 40) | 0) + i) % 2) continue;
      const px = x - W / 2 + xi * W + Math.sin(u * 6 + i) * 3, py = y + h * 0.3 - eOut(u) * (h * 0.7 + 10);
      const k = i % 4;
      spr(g, k === 0 ? 'heart' : k === 1 ? 'plus' : ((u * 8) | 0) % 2 ? 'spark' : 'spark3', px, py, { s: i % 7 === 0 ? 2 : 1 });
    }
    const wu = seg(t, 0, 0.6);
    if (wu > 0 && wu < 1) { const hx = x - W / 2 + wu * W; for (let k = 0; k < 18; k++) rect(g, hx - k * 2, y + h * 0.4 + Math.round(Math.sin((hx - k * 2) * 0.2) * 2), 2, 1, k < 9 ? C.g5 : C.g3); }
  } },
  ppRestore: { dur: 0.9, draw(g, t, x, y, o) {
    const [w, h, sd] = dims(o), n = o.n || 10;
    for (let i = 0; i < n; i++) {
      const t0 = hash(i, 1, sd) * 0.35, u = (t - t0) / 0.45;
      if (u < 0 || u > 1) continue;
      const a = i / n * TAU + eIn(u) * 2.4, r = (1 - eIn(u)) * (Math.max(w, h) * 0.55 + 8) + 2;
      orb(g, x + Math.cos(a) * r, y + Math.sin(a) * r * 0.8, i % 2 ? C.b2 : C.v2);
    }
    const fu = seg(t, 0.35, 0.85);
    if (fu > 0 && fu < 1) ellipse(g, x, y, 4 + fu * 16, (4 + fu * 16) * 0.8, fu < 0.5 ? C.b3 : C.b2, 1);
    const tu = seg(t, 0.45, 1);
    if (tu > 0 && tu < 1 && blink(t, 0.9, 0.85)) text(g, o.text ?? 'PP', x, y - h * 0.3 - tu * 10, C.b3);
  } },
  ppDrain: { dur: 0.9, draw(g, t, x, y, o) {
    const [w, h, sd] = dims(o), n = o.n || 8;
    for (let i = 0; i < n; i++) {
      const t0 = hash(i, 1, sd) * 0.3, u = (t - t0) / 0.55;
      if (u < 0 || u > 1) continue;
      const a = i / n * TAU + u * 2, r = 3 + eOut(u) * (Math.max(w, h) * 0.5 + 10);
      orb(g, x + Math.cos(a) * r + u * 30, y + Math.sin(a) * r * 0.8 - u * u * 50, i % 2 ? C.b2 : C.v2, u > 0.6 ? 1 : 2);
    }
    const tu = seg(t, 0.2, 1);
    if (tu > 0 && tu < 1 && blink(t, 0.9, 0.85)) text(g, o.text ?? '-PP', x, y - h * 0.3 + tu * 6, C.s3);
  } },
  revive: { dur: 1.2, draw(g, t, x, y, o) {
    const [w, h] = dims(o);
    const bw = Math.round(w * 0.35 * eOut(seg(t, 0, 0.3)) * (1 - eIn(seg(t, 0.7, 1))));
    const top = Math.max(0, y - 160), bot = Math.round(y + h * 0.45);
    if (bw > 0) {
      g.fillStyle = dither(g, C.y2); g.fillRect(Math.round(x - bw), top, bw * 2, bot - top);
      rect(g, x - bw - 1, top, 1, bot - top, C.y2); rect(g, x + bw, top, 1, bot - top, C.y2);
      ellipse(g, x, bot, bw + 2, (bw + 2) * 0.3, dither(g, C.y2)); ellipse(g, x, bot, bw + 2, (bw + 2) * 0.3, C.y2, 1);
    }
    risers(g, t, x, y + h * 0.4, o, ['spark', 'spark', 'feather'], 9, w * 0.6, h + 10, 0.5, 0.5);
    const hu = seg(t, 0.35, 1);
    if (hu > 0 && hu < 1 && blink(t, 1.2, 0.85)) {
      const hy = y - h * 0.5 - 6 + Math.sin(t * 12) * 1.5;
      ellipse(g, x, hy, 10, 4, INK, 3); ellipse(g, x, hy, 9, 3, C.y1, 1);
    }
    const tu = seg(t, 0.5, 1);
    if (tu > 0 && tu < 1 && blink(t, 1.2, 0.85)) text(g, o.text ?? 'get up!', x, y - h * 0.5 - 20 - tu * 4, C.y2);
  } },
  cure: { dur: 0.85, draw(g, t, x, y, o) {
    const [w, h, sd] = dims(o), n = o.n || 9;
    for (let i = 0; i < n; i++) {
      const t0 = hash(i, 1, sd) * 0.45, u = (t - t0) / 0.42;
      if (u < 0 || u > 1.15) continue;
      const px = x + (hash(i, 2, sd) - 0.5) * w * 0.8 + Math.sin(u * 7 + i) * 2, py = y + h * 0.3 - u * (h * 0.6 + 8);
      const r = 2 + Math.round(hash(i, 3, sd) * 2);
      if (u < 1) bubble(g, px, py, r, i % 2 ? C.t2 : C.foam); else popDots(g, px, py, r, C.foam);
    }
    for (let k = 0; k < 6; k++) {
      const a = t * 9 + k / 6 * TAU, u = seg(t, k * 0.05, 0.7 + k * 0.05);
      if (u <= 0 || u >= 1) continue;
      spr(g, ((t * 16 + k) | 0) % 2 ? 'spark' : 'spark3', x + Math.cos(a) * w * 0.45, y + h * 0.4 - u * h * 0.9 + Math.sin(a) * 4);
    }
  } },
  buffUp: { dur: 0.9, draw(g, t, x, y, o) {
    const [w, h] = dims(o), pal = o.color ? { X: o.color } : null;
    for (let c = 0; c < 3; c++) for (let k = 0; k < 2; k++) {
      const t0 = (c === 1 ? 0 : 0.07) + k * 0.22, u = (t - t0) / 0.5;
      if (u < 0 || u > 1) continue;
      if (u > 0.8 && (((t * 40) | 0) + c) % 2) continue;
      spr(g, 'arrow', x + (c - 1) * Math.max(12, w * 0.3), y + h * 0.35 - eOut(u) * (h * 0.7 + 6), { pal });
    }
    const tu = seg(t, 0.2, 1);
    if (tu > 0 && tu < 1 && blink(t, 0.9, 0.85)) text(g, o.text ? o.text + '↑' : 'UP!', x, y - h * 0.5 - 6 - eOut(tu) * 4, C.y2);
  } },
  debuffDown: { dur: 0.9, draw(g, t, x, y, o) {
    const [w, h] = dims(o), pal = { X: o.color || C.v2, w: C.b3, d: C.v1 };
    for (let c = 0; c < 3; c++) for (let k = 0; k < 2; k++) {
      const t0 = (c === 1 ? 0 : 0.07) + k * 0.22, u = (t - t0) / 0.5;
      if (u < 0 || u > 1) continue;
      if (u > 0.8 && (((t * 40) | 0) + c) % 2) continue;
      spr(g, 'arrow', x + (c - 1) * Math.max(12, w * 0.3), y - h * 0.5 + eIn(u) * (h * 0.8 + 6), { pal, rot: 2 });
    }
    const gu = seg(t, 0.15, 0.95);
    if (gu > 0 && gu < 1) for (let i = 0; i < 3; i++) {
      const gx = x + (i - 1) * 6, gy = y - h * 0.5 - 14;
      for (let j = 0; j < 8 * gu; j += 2) rect(g, gx + Math.round(Math.sin(j * 0.6 + t * 8 + i) * 1), gy + j, 1, 1, C.v1);
    }
    const tu = seg(t, 0.2, 1);
    if (tu > 0 && tu < 1 && blink(t, 0.9, 0.85)) text(g, o.text ? o.text + '↓' : 'down...', x, y - h * 0.5 - 20 + eOut(tu) * 4, C.b3);
  } },
  shield: { dur: 0.9, draw(g, t, x, y, o) {
    const [w, h] = dims(o);
    if (t > 0.86 && ((t * 40) | 0) % 2) return;
    const s = eBack(seg(t, 0, 0.3));
    const rx = (w * 0.55 + 4) * s, ry = (h * 0.55 + 4) * s;
    if (rx < 2) return;
    const c = o.color || C.b3, flash = t > 0.22 && t < 0.34;
    ellipse(g, x, y, rx, ry, dither(g, c, 1));
    ellipse(g, x, y, rx + 1, ry + 1, INK, 2);
    ellipse(g, x, y, rx, ry, flash ? C.white : c, 2);
    ellipse(g, x, y, rx - 2, ry - 2, INK, 1);
    arc(g, x, y, rx - 4, ry - 4, PI * 1.08, PI * 1.42, C.white, 2);
    rect(g, x - rx * 0.55, y - ry * 0.45, 2, 2, C.white);
    for (let k = 0; k < 3; k++) {
      const a = t * 5 + k / 3 * TAU;
      spr(g, ((t * 20 + k) | 0) % 2 ? 'spark' : 'spark3', x + Math.cos(a) * rx, y + Math.sin(a) * ry);
    }
    if (t > 0.25 && t < 0.6) text(g, o.text ?? 'ding!', x + rx * 0.6, y - ry - 4 - seg(t, 0.25, 0.6) * 6, C.white);
  } },
  // ---------- statuses ----------
  sleep: { dur: 1.3, draw(g, t, x, y, o) {
    const [w, h] = dims(o), hx = x + w * 0.22, hy = y - h * 0.3;
    for (let i = 0; i < 4; i++) {
      const u = (t - i * 0.18) / 0.55;
      if (u < 0 || u > 1) continue;
      if (u > 0.85 && ((t * 40) | 0) % 2) continue;
      spr(g, 'z', hx + u * 22 + Math.sin(u * 7 + i) * 4, hy - u * 30, { s: u > 0.45 ? 2 : 1 });
    }
    const bx = x + w * 0.06, by = y - h * 0.06;
    if (t < 0.88) {
      const r = 1 + seg(t, 0.05, 0.88) * 5 + Math.sin(t * 25) * 0.8;
      bubble(g, bx + r, by, r, C.foam);
    } else if (t < 0.98) {
      popDots(g, bx + 6, by, 5, C.white);
      text(g, 'pop', bx + 8, by - 10, C.white);
    }
  } },
  confuse: { dur: 1.3, draw(g, t, x, y, o) {
    const [w, h] = dims(o), cx = x, cy = y - h * 0.5 - 2;
    const k = eBack(seg(t, 0, 0.2)) * (1 - eIn(seg(t, 0.85, 1)));
    const rx = Math.max(12, w * 0.38) * k, ry = 5 * k;
    if (rx < 1) return;
    dottedEllipse(g, cx, cy, rx, ry, C.s3, 3, t * 4, false);
    const items = ['bird', 'qmark', 'bird', 'qmark', 'bird'];
    const list = items.map((s, i) => { const a = t * TAU * 1.6 + i / items.length * TAU; return { s, a, z: Math.sin(a) }; }).sort((p, q) => p.z - q.z);
    for (const it of list) {
      spr(g, it.s, cx + Math.cos(it.a) * rx, cy + Math.sin(it.a) * ry - (it.s === 'qmark' ? 4 : 0),
        { flip: it.s === 'bird' && Math.sin(it.a) > 0, pal: it.z < -0.3 ? (it.s === 'bird' ? { Y: C.y0, w: C.y1 } : { X: C.y0 }) : null });
    }
  } },
  embarrass: { dur: 1.1, draw(g, t, x, y, o) {
    const [w, h] = dims(o), k = seg(t, 0, 0.15), pulse = Math.sin(t * 30) > 0 ? 1 : 0, cy = y - h * 0.08;
    if (t < 0.92 || ((t * 40) | 0) % 2) for (const sgn of [-1, 1]) {
      const cx = x + sgn * w * 0.2, rx = Math.round((4 + pulse) * k), ry = Math.round(2 * k + 0.4);
      if (rx <= 0) continue;
      ellipse(g, cx, cy, rx, ry, C.p1);
      for (let j = -1; j <= 1; j++) line(g, cx + j * 3 - 1, cy + 1, cx + j * 3 + 1, cy - 1, C.r1);
    }
    const su = seg(t, 0.15, 0.95);
    if (su > 0 && su < 1) spr(g, 'sweat', x + w * 0.32, y - h * 0.42 + eIn(su) * 10, { s: 1 });
    if (t > 0.02 && t < 0.4) spr(g, 'bang', x - w * 0.3, y - h * 0.5 - 4 - eOut(seg(t, 0, 0.15)) * 4, { pal: { X: C.r2 } });
    for (let i = 0; i < 3; i++) {
      const u = seg(t, 0.1 + i * 0.05, 0.9);
      if (u <= 0 || u >= 1) continue;
      const lx = x - 6 + i * 6, ly = y - h * 0.5 - 6;
      line(g, lx, ly, lx, ly + 4 * Math.min(1, u * 3), C.b2);
    }
  } },
  distract: { dur: 1.3, draw(g, t, x, y, o) {
    const [w, h] = dims(o);
    const ax = x + w * 0.1, ay = Math.max(0, y - h * 0.5 - 46);
    const L = 30 * eOut(seg(t, 0, 0.2)) * (1 - eIn(seg(t, 0.85, 1)));
    if (L < 1) return;
    const ang = Math.sin(t * TAU * 1.4) * 0.6 * (1 - 0.3 * t);
    const ox = ax + Math.sin(ang) * L, oy = ay + Math.cos(ang) * L;
    line(g, ax, ay, ox, oy, C.s3);
    spr(g, 'coin', ox, oy + 7, { s: 2, sx: Math.abs(Math.cos(t * 9)) * 0.75 + 0.25 });
    for (let i = 0; i < 3; i++) {
      const ph = (t * 3 + i / 3) % 1, cyc = (t * 3 + i / 3) | 0;
      if (ph < 0.4) spr(g, ph < 0.15 || ph > 0.3 ? 'spark3' : 'spark', ox + (hash(i, 1, cyc) - 0.5) * 20, oy + 7 + (hash(i, 2, cyc) - 0.5) * 18);
    }
    const tu = seg(t, 0.25, 0.95);
    if (tu > 0 && tu < 1) text(g, 'ooh~', x - w * 0.35, y - h * 0.35 - Math.abs(Math.sin(t * 12)) * 2, C.y2);
  } },
  sting: { dur: 0.9, draw(g, t, x, y, o) {
    const [w, h, sd] = dims(o);
    const pos = u => {
      if (u < 0.45) { const v = u / 0.45; return [lerp(x + 80, x + w * 0.28, eOut(v)), lerp(y - 40, y - 4, v) + Math.sin(v * 28) * 6 * (1 - v)]; }
      const v = (u - 0.45) / 0.55;
      return [x + w * 0.28 + (v < 0.15 ? 0 : (v - 0.15) * 90), y - 4 - eIn(v) * 70 + Math.sin(v * 20) * 4];
    };
    for (let k = 2; k <= 10; k += 2) {
      const tt = t - k * 0.02;
      if (tt < 0) break;
      const [px, py] = pos(tt);
      rect(g, px + 1, py + 1, 1, 1, INK); rect(g, px, py, 1, 1, C.white);
    }
    impact(g, x + w * 0.16, y - 2, seg(t, 0.4, 0.72), 6, sd, C.r2);
    const [px, py] = pos(t);
    spr(g, ((t * 60) | 0) % 2 ? 'wasp' : 'wasp2', px, py, { flip: t > 0.5, s: 2 });
    if (t > 0.42 && t < 0.78) text(g, 'poke!', x + w * 0.1, y - h * 0.3 - seg(t, 0.42, 0.78) * 6, C.white);
  } },
  stung: { dur: 1.0, draw(g, t, x, y, o) {
    const [w, h, sd] = dims(o), n = o.n || 9;
    for (let i = 0; i < n; i++) {
      const t0 = hash(i, 1, sd) * 0.5, u = (t - t0) / 0.42;
      if (u < 0 || u > 1.15) continue;
      const px = x + (hash(i, 2, sd) - 0.5) * w * 0.7 + Math.sin(u * 8 + i) * 2, py = y + h * 0.1 - u * (16 + hash(i, 3, sd) * 14);
      const r = 1 + Math.round(u * 2 + hash(i, 4, sd));
      if (u < 1) { odisc(g, px, py, r, i % 2 ? C.g3 : C.g4); rect(g, px - r * 0.5, py - r * 0.5, 1, 1, C.white); }
      else popDots(g, px, py, r, C.g4);
    }
    const k = seg(t, 0.1, 0.9);
    if (k > 0 && k < 1) for (const sgn of [-1, 1]) wiggle(g, x + sgn * (w * 0.4 + 2), y - h * 0.35, t, C.g4);
  } },
  homesick: { dur: 1.4, draw(g, t, x, y, o) {
    const [w, h] = dims(o);
    const bx = x + w * 0.45 + 8, by = y - h * 0.5 - 20;
    const out = eIn(seg(t, 0.85, 1));
    for (let i = 0; i < 3; i++) {
      if (t < 0.05 + i * 0.07) continue;
      odisc(g, lerp(x + w * 0.15, bx - 8, i / 3), lerp(y - h * 0.3, by + 8, i / 3), (1 + i) * (1 - out), C.white);
    }
    const k = eBack(seg(t, 0.25, 0.4)) * (1 - out);
    if (k > 0.1) {
      const cs = [[bx - 8, by, 6], [bx, by - 4, 7], [bx + 8, by, 6], [bx, by + 3, 6]].map(([a, b, r]) => [a, b, r * k]);
      cloud(g, cs, C.white, C.s3);
      if (k > 0.8) spr(g, 'house', bx, by - 1 + Math.round(Math.sin(t * 8)));
    }
    const tu = seg(t, 0.3, 0.95);
    if (tu > 0 && tu < 1) spr(g, 'drop', x - w * 0.12, y - h * 0.12 + eIn(tu) * 12);
  } },
  // ---------- items & party tricks ----------
  confetti: { dur: 1.2, draw(g, t, x, y, o) {
    const [w, h, sd] = dims(o), n = o.n || 42, spread = o.spread || Math.max(80, w * 1.8);
    for (let i = 0; i < n; i++) {
      const t0 = hash(i, 1, sd) * 0.35, u = (t - t0) / 0.65;
      if (u < 0 || u > 1) continue;
      const px = x + (hash(i, 2, sd) - 0.5) * spread + Math.sin(u * 9 + i) * 5;
      const py = y - h * 0.5 - 40 - hash(i, 3, sd) * 20 + u * (h + 60);
      confettiPiece(g, px, py, CONF[i % CONF.length], (u * 14 + i) | 0);
    }
  } },
  cheer: { dur: 1.0, draw(g, t, x, y, o) {
    const [w, h, sd] = dims(o), n = o.n || 7;
    const NC = [C.y1, C.p1, C.b2, C.g3, C.o2];
    for (let i = 0; i < n; i++) {
      const u = (t - i / n * 0.5) / 0.5;
      if (u < 0 || u > 1) continue;
      if (u > 0.85 && ((t * 40) | 0) % 2) continue;
      const px = x + (hash(i, 2, sd) - 0.5) * w * 0.9 + Math.sin(u * 8) * 3, py = y - h * 0.2 - u * 34 - Math.abs(Math.sin(u * 9)) * 4;
      spr(g, i % 3 === 2 ? 'note2' : 'note', px, py, { pal: { X: NC[i % NC.length] } });
    }
    const k = eBack(seg(t, 0, 0.15)) * (1 - eIn(seg(t, 0.85, 1)));
    if (k > 0.2) for (const sgn of [-1, 1]) pompom(g, x + sgn * (w * 0.45 + 6) + Math.sin(t * 40 + sgn) * 3, y - h * 0.1 - Math.abs(Math.sin(t * 20)) * 4, sgn < 0 ? C.p1 : C.y1, k);
  } },
  song: { dur: 1.3, draw(g, t, x, y, o) {
    const [w, h] = dims(o), W = o.spread || Math.max(80, w * 1.8);
    const x0 = Math.round(x - W / 2), head = eOut(seg(t, 0, 0.5)) * W, tail = eIn(seg(t, 0.55, 1)) * W;
    const wy = xx => Math.round(y - h * 0.3 + Math.sin(xx * 0.08 - t * 10) * 7);
    for (let xx = Math.round(tail); xx < head; xx++) rect(g, x0 + xx, wy(xx) - 1, 1, 6, INK);
    for (let xx = Math.round(tail); xx < head; xx++) { rect(g, x0 + xx, wy(xx), 1, 1, C.cream); rect(g, x0 + xx, wy(xx) + 3, 1, 1, C.cream); }
    const NC = [C.y1, C.p1, C.t2, C.o2, C.b2];
    for (let i = 0; i < 6; i++) {
      const nx = head - 8 - i * 16 - ((t * 60) % 16);
      if (nx < tail || nx < 0) continue;
      spr(g, i % 2 ? 'note2' : 'note', x0 + nx, wy(nx) - 3, { pal: { X: NC[i % NC.length] } });
    }
  } },
  splash: { dur: 0.85, draw(g, t, x, y, o) {
    const [w, h, sd] = dims(o), s = o.scale || 1;
    const fx = o.from ? o.from.x : x - 50, fy = o.from ? o.from.y : y + 70, ty = y - h * 0.1, hitT = 0.32;
    if (t < hitT) {
      const u = t / hitT, wob = Math.sin(u * 20) * 0.15;
      spr(g, 'balloon', lerp(fx, x, u), lerp(fy, ty, u) - Math.sin(u * PI) * 40, { s, sx: 1 + wob, sy: 1 - wob });
      return;
    }
    const v = seg(t, hitT, 1);
    if (v < 0.45) {
      const k = 1 - eIn(v / 0.45), R = (w * 0.22 + 5) * s;
      const cs = [];
      for (let i = 0; i < 7; i++) { const a = i / 7 * TAU + hash(i, 9, sd); cs.push([x + Math.cos(a) * R * 0.7, ty + Math.sin(a) * R * 0.5, R * 0.45 * k + 1]); }
      cloud(g, cs, C.w3, C.w2);
    }
    const n = Math.round(14 * s);
    for (let i = 0; i < n; i++) {
      if (v > 0.9) break;
      const a = i / n * TAU + hash(i, 1, sd) * 0.4, sp = (30 + hash(i, 2, sd) * 30) * s;
      spr(g, 'drop', x + Math.cos(a) * sp * v, ty + Math.sin(a) * sp * v * 0.8 + 60 * v * v);
    }
    for (let i = 0; i < 5; i++) {
      const du = seg(v, 0.3 + i * 0.05, 1);
      if (du <= 0 || du >= 1) continue;
      const px = x + (hash(i, 6, sd) - 0.5) * w * 0.6, py = ty + h * 0.1 + du * 20;
      spr(g, 'drop', px, py, { sy: 1.5 });
    }
    const tu = seg(v, 0, 0.8);
    if (tu > 0 && tu < 1) text(g, o.text ?? 'SPLOOSH!', x, ty - h * 0.45 - tu * 6, C.foam, { s: tu < 0.08 ? 1 : 2 });
  } },
  stink: { dur: 1.3, draw(g, t, x, y, o) {
    const [w, h] = dims(o);
    const k = eOut(seg(t, 0, 0.3)) * (1 - eIn(seg(t, 0.75, 1)));
    if (k > 0.05) for (let i = 0; i < 7; i++) {
      const a = i / 7 * TAU + t * 1.5, rr = w * 0.3 * k;
      const r = (6 + hash(i, 1) * 4) * k;
      ellipse(g, x + Math.cos(a) * rr, y + Math.sin(a) * rr * 0.6 + h * 0.1, r, r * 0.85, dither(g, i % 2 ? STINK[0] : STINK[1]));
    }
    for (let i = 0; i < 3; i++) {
      const u = seg(t, 0.1 + i * 0.08, 0.9);
      if (u <= 0 || u >= 1) continue;
      const sx = x + (i - 1) * w * 0.25, sy = y - h * 0.4 - u * 10;
      for (let j = 0; j < 10; j++) {
        const px = Math.round(sx + Math.sin(j * 0.7 - t * 15) * 2);
        rect(g, px + 1, sy - j + 1, 1, 1, INK); rect(g, px, sy - j, 1, 1, STINK[2]);
      }
    }
    const fx = x + Math.cos(t * 15) * w * 0.45, fy = y - h * 0.3 + Math.sin(t * 22) * 8;
    if (k > 0.3) { rect(g, fx, fy, 2, 2, INK); rect(g, fx - 1, fy - 1 - (((t * 60) | 0) % 2), 2, 1, C.white); }
    const tu = seg(t, 0.25, 0.9);
    if (tu > 0 && tu < 1) wavyText(g, o.text ?? 'P.U.!', x, y - h * 0.5 - 18, STINK[2], t, 1);
  } },
  whistle: { dur: 0.9, draw(g, t, x, y, o) {
    const [w] = dims(o);
    const wx = x - w * 0.5 - 16, wy = y + 2, k = seg(t, 0, 0.12), sh = t < 0.8 ? ((t * 60) | 0) % 2 : 0;
    if (t < 0.92) spr(g, 'whistle', wx + sh - 6, wy - (1 - k) * 20, { s: 2 });
    for (let i = 0; i < 4; i++) {
      const u = seg(t, 0.1 + i * 0.1, 0.5 + i * 0.1);
      if (u <= 0 || u >= 1) continue;
      const r = 6 + u * (w * 0.7 + 10);
      arc(g, wx + 8, wy, r, r, -0.6, 0.6, INK, 3); arc(g, wx + 8, wy, r, r, -0.6, 0.6, C.white, 1);
    }
    const tu = seg(t, 0.12, 0.85);
    if (tu > 0 && tu < 1) text(g, o.text ?? 'TWEET!', wx + 4 + sh, wy - 16 - tu * 4, C.y2);
  } },
  popper: { dur: 1.0, draw(g, t, x, y, o) {
    const [w, h, sd] = dims(o);
    const cx = x - w * 0.35, cy = y + h * 0.4, k = eOut(seg(t, 0, 0.12));
    const mx = cx + 6, my = cy - 6;
    const u = seg(t, 0.12, 1);
    if (u > 0) {
      for (let j = 0; j < 4; j++) {
        const a = -PI / 3 + (j - 1.5) * 0.3, L = 46 * eOut(seg(u, 0, 0.4)), fall = u * u * 22;
        let px = mx, py = my;
        for (let s = 1; s <= L; s += 2) {
          const qx = mx + Math.cos(a) * s + Math.sin(s * 0.4 + j) * 3, qy = my + Math.sin(a) * s + fall * (s / 50);
          line(g, px, py, qx, qy, CONF[(j * 2) % CONF.length]); px = qx; py = qy;
        }
      }
      for (let i = 0; i < 18; i++) {
        const a = -PI / 3 + (hash(i, 1, sd) - 0.5) * 1.4, sp = 50 + hash(i, 2, sd) * 50;
        confettiPiece(g, mx + Math.cos(a) * sp * u + Math.sin(u * 9 + i) * 3, my + Math.sin(a) * sp * u + 75 * u * u, CONF[i % CONF.length], (u * 14 + i) | 0);
      }
    }
    if (t < 0.92) cone(g, cx, cy + (1 - k) * 14);
    impact(g, mx + 2, my - 2, seg(t, 0.12, 0.45), 9, sd, C.y1);
    const tu = seg(t, 0.12, 0.7);
    if (tu > 0 && tu < 1) text(g, o.text ?? 'POP!', mx + 14, my - 14 - tu * 6, C.white, { s: tu < 0.1 ? 1 : 2 });
  } },
  quack: { dur: 0.95, draw(g, t, x, y, o) {
    const [w, h] = dims(o);
    soundBurst(g, t, x, y, o, o.text ?? 'QUACK!', C.y2, false);
    for (let i = 0; i < 2; i++) {
      const u = seg(t, 0.1 + i * 0.15, 1);
      if (u <= 0 || u >= 1) continue;
      const sw = Math.sin(u * 9 + i * 2);
      spr(g, 'feather', x + (i ? 1 : -1) * w * 0.3 + sw * 8, y - h * 0.4 + u * 34, { flip: sw > 0 });
    }
  } },
  honk: { dur: 1.0, draw(g, t, x, y, o) {
    const [w, h] = dims(o);
    soundBurst(g, t, x, y, o, o.text ?? 'HONK!', C.white, true);
    for (let i = 0; i < 3; i++) {
      const u = seg(t, 0.05 + i * 0.12, 1);
      if (u <= 0 || u >= 1) continue;
      const sw = Math.sin(u * 8 + i * 2);
      spr(g, 'feather', x + (i - 1) * w * 0.35 + sw * 8, y - h * 0.3 + u * 30, { flip: sw > 0 });
    }
  } },
  chaos: { dur: 1.2, draw(g, t, x, y, o) {
    const [, , sd] = dims(o), n = o.n || 6;
    for (let i = 0; i < n; i++) {
      const u = seg(t, i * 0.05, i * 0.05 + 0.85);
      if (u <= 0 || u >= 1) continue;
      const icon = CHAOS[Math.floor(hash(i, 1, sd) * CHAOS.length)];
      const a = i / n * TAU + hash(i, 2, sd) * 0.8, d = (18 + hash(i, 3, sd) * 16) * eBack(seg(u, 0, 0.35));
      const fall = Math.max(0, u - 0.55);
      const px = x + Math.cos(a) * d * (1 + fall), py = y + Math.sin(a) * d * 0.7 + fall * fall * 200;
      if (u < 0.12) cloud(g, [[x + Math.cos(a) * d, y + Math.sin(a) * d * 0.7, 5 * (1 - u / 0.12) + 1]], C.white, C.s3);
      else spr(g, icon, px, py, { rot: u > 0.55 ? ((u * 12) | 0) & 3 : 0, s: o.scale || 2 });
    }
    const tu = seg(t, 0.03, 0.6);
    if (tu > 0 && tu < 1) text(g, '?!', x, y - eOut(tu) * 8, C.y2, { s: 2 });
  } },
  jackpot: { dur: 1.7, draw(g, t, x, y, o) {
    const [w, h, sd] = dims(o);
    const bx = Math.round(x), by = Math.round(Math.max(16, y - h * 0.5 - 22));
    const SYM = ['★', '¢', '♥', '?', '♪', '7'];
    const k = seg(t, 0, 0.1), out = seg(t, 0.88, 1);
    if (out < 1 && k > 0.5) {
      const fw = 42, fh = 18, fy = by + Math.round(eIn(out) * -40);
      rect(g, bx - fw / 2 - 1, fy - fh / 2 - 1, fw + 2, fh + 2, INK);
      rect(g, bx - fw / 2, fy - fh / 2, fw, fh, C.r1);
      for (let i = 0; i < 6; i++) rect(g, bx - fw / 2 + 2 + i * 7, fy - fh / 2 + 1, 2, 1, ((t * 30 | 0) + i) % 2 ? C.y2 : C.y0);
      for (let i = 0; i < 3; i++) {
        const rx = bx - 13 + i * 13, stop = 0.25 + i * 0.12;
        rect(g, rx - 5, fy - 5, 11, 11, INK); rect(g, rx - 4, fy - 4, 9, 9, C.white);
        const sym = t >= stop ? '7' : SYM[(((t * 40) | 0) + i * 2) % SYM.length];
        const yo = t >= stop ? -Math.round(Math.sin(seg(t, stop, stop + 0.1) * PI) * 2) : (((t * 80) | 0) % 3) - 1;
        g.save(); g.beginPath(); g.rect(rx - 4, fy - 4, 9, 9); g.clip();
        drawText(g, sym, rx - (textWidth(sym) >> 1), fy - 3 + yo, sym === '7' ? C.r1 : INK);
        g.restore();
      }
    }
    const jt = seg(t, 0.55, 0.95);
    if (jt > 0 && jt < 1) text(g, o.text ?? 'JACKPOT!', bx, by - 16, [C.y1, C.white, C.p2][((t * 30) | 0) % 3]);
    const n = o.n || 18, spread = o.spread || Math.max(80, w * 1.8), gy = y + h * 0.45;
    for (let i = 0; i < n; i++) {
      const t0 = 0.45 + hash(i, 1, sd) * 0.2, u = (t - t0) / 0.22;
      if (u < 0) continue;
      const gx = x + (hash(i, 2, sd) - 0.5) * spread;
      let py;
      if (u < 1) py = lerp(by - 10, gy, u * u);
      else { const v = (t - t0 - 0.22) / 0.15; if (v > 1) continue; py = gy - Math.sin(v * PI) * 8; }
      spr(g, 'coin', gx, py, { sx: Math.cos(t * 25 + i) || 0.2 });
    }
  } },
  befriendHeart: { dur: 1.5, draw(g, t, x, y, o) {
    const [w, h] = dims(o), base = Math.max(9, Math.min(w, h) * 0.3), cy = y - h * 0.1;
    if (t < 0.78) {
      const grow = eBack(seg(t, 0, 0.22)), beat = seg(t, 0.25, 0.75);
      const pulse = Math.pow(Math.max(0, Math.sin(beat * PI * 4)), 4) * 0.25;
      bigHeart(g, x, cy, base * grow * (1 + pulse), o.color || C.p1);
      for (let i = 0; i < 4; i++) {
        const ph = (t * 2.5 + i / 4) % 1;
        if (ph < 0.5) spr(g, ph < 0.25 ? 'spark' : 'spark3', x + Math.cos(i * 1.7) * base * 1.6, cy + Math.sin(i * 2.3) * base * 1.3);
      }
    } else {
      const v = seg(t, 0.78, 1);
      if (v < 0.12) impactFrame(g, x, cy, base * 1.2);
      else if (v < 0.25) bigHeart(g, x, cy, base * (1 - v * 4) * 1.1, o.color || C.p1);
      if (v < 0.7) { const r = base + eOut(v / 0.7) * 34; ellipse(g, x, cy, r + 1, r * 0.8 + 1, INK, 3); ellipse(g, x, cy, r, r * 0.8, v < 0.3 ? C.white : C.p2, 1); }
      for (let i = 0; i < 6; i++) {
        const a = i / 6 * TAU + 0.5, d = base * 0.4 + eOut(v) * 30;
        if (v < 0.75) spr(g, ((t * 30 + i) | 0) % 2 ? 'sparkBig' : 'spark', x + Math.cos(a) * d, cy + Math.sin(a) * d * 0.8);
      }
      if (v > 0.05) text(g, o.label ?? '+1 friend!', x, cy - base - 12 - eOut(v) * 8, C.p2);
      for (let i = 0; i < 10; i++) {
        if (v > 0.8 && ((t * 40 | 0) + i) % 2) continue;
        const a = i / 10 * TAU, d = base * 0.6 + v * 40;
        spr(g, i % 3 ? 'heart' : 'heart3', x + Math.cos(a) * d, cy + Math.sin(a) * d * 0.8 + v * v * 12);
      }
    }
  } },
  poof: { dur: 1.1, draw(g, t, x, y, o) {
    const [w, h, sd] = dims(o), u = seg(t, 0, 0.55);
    if (u < 1) {
      const R = 4 + eOut(u) * Math.max(w, h) * 0.42, cs = [];
      for (let i = 0; i < 9; i++) {
        const a = i / 9 * TAU + hash(i, 1, sd);
        cs.push([x + Math.cos(a) * R, y + Math.sin(a) * R * 0.8, Math.max(0, (7 + hash(i, 2, sd) * 3) * (1 - eIn(u)))]);
      }
      if (u < 0.35) cs.push([x, y, 12 * (1 - u / 0.35)]);
      cloud(g, cs, C.white, C.s3);
    }
    if (t < 0.18) { const r = 6 + t / 0.18 * Math.max(w, h) * 0.7; ellipse(g, x, y, r + 1, r * 0.8 + 1, INK, 3); ellipse(g, x, y, r, r * 0.8, C.white, 1); }
    risers(g, t, x, y, o, ['spark', 'spark', 'heart3'], 10, w * 0.8, h * 0.8, 0.55, 0.4);
    const nu = seg(t, 0.35, 1);
    if (nu > 0 && nu < 1 && blink(t, 1.1, 0.85)) spr(g, 'note', x + w * 0.3 + Math.sin(nu * 8) * 3, y - h * 0.2 - nu * 24, { pal: { X: C.p2 } });
    const tu = seg(t, 0.08, 0.6);
    if (tu > 0 && tu < 1) text(g, o.text ?? 'poof!', x, y - h * 0.5 - 4 - tu * 6, C.white);
  } },
  // gentle "calmed down" beat: pastel rings, hearts drifting up, a relieved sigh
  calm: { dur: 0.9, draw(g, t, x, y, o) {
    const [w, h] = dims(o), RC = [C.p2, C.cream, C.t2];
    for (let i = 0; i < 3; i++) {
      const u = seg(t, i * 0.12, i * 0.12 + 0.5);
      if (u <= 0 || u >= 1) continue;
      const r = 6 + eOut(u) * Math.max(w, h) * 0.55;
      dottedEllipse(g, x, y, r, r * 0.8, RC[i], u > 0.6 ? 2 : 1, i);
    }
    risers(g, t, x, y + h * 0.2, o, ['heart3', 'spark', 'heart'], 7, w * 0.7, h * 0.7, 0.35, 0.5);
    const tu = seg(t, 0.15, 0.95);
    if (tu > 0 && tu < 1 && blink(t, 0.9, 0.85)) text(g, o.text ?? 'phew~', x + w * 0.3, y - h * 0.45 - eOut(tu) * 6, C.p2);
  } },
  // level up on a party card: card flash, gold ring, star fountain, bouncy LEVEL UP!
  levelUp: { dur: 1.1, draw(g, t, x, y, o) {
    const [w, h, sd] = dims(o);
    if (t < 0.3 && ((t * 1.1 * 24) | 0) % 2 === 0) {
      const bw = Math.round(w + 6), bh = Math.round(h + 6), x0 = Math.round(x - bw / 2), y0 = Math.round(y - bh / 2);
      for (const [c, d] of [[INK, 0], [C.y2, 1]]) {
        rect(g, x0 + d, y0 + d, bw - 2 * d, 2, c); rect(g, x0 + d, y0 + bh - 2 - d, bw - 2 * d, 2, c);
        rect(g, x0 + d, y0 + d, 2, bh - 2 * d, c); rect(g, x0 + bw - 2 - d, y0 + d, 2, bh - 2 * d, c);
      }
    }
    const ru = seg(t, 0, 0.45);
    if (ru < 1) { const r = 6 + eOut(ru) * (w * 0.6 + 12); ellipse(g, x, y, r + 1, r * 0.55 + 1, INK, 3); ellipse(g, x, y, r, r * 0.55, ru < 0.5 ? C.y2 : C.y1, 1); }
    for (let i = 0; i < 10; i++) {
      const u = seg(t, i * 0.03, i * 0.03 + 0.6);
      if (u <= 0 || u >= 1 || (u > 0.8 && ((t * 40 | 0) + i) % 2)) continue;
      const a = -PI / 2 + (hash(i, 1, sd) - 0.5) * 2.2, sp = 34 + hash(i, 2, sd) * 30;
      spr(g, i % 3 ? 'star' : 'sparkBig', x + Math.cos(a) * sp * u, y + Math.sin(a) * sp * u + 50 * u * u, { pal: i % 2 ? null : { X: C.p2 } });
    }
    const tu = seg(t, 0.04, 0.95);
    if (tu > 0 && tu < 1 && blink(t, 1.1, 0.86)) {
      const tc = [C.y2, C.white, C.y1][((t * 20) | 0) % 3];
      wavyText(g, o.text ?? 'LEVEL UP!', x, y - h * 0.5 - 8 - eBack(Math.min(1, tu * 4)) * 6, tc, t, 2, tu < 0.05 ? 1 : 2);
    }
  } },
  listen: { dur: 2.6, draw(g, t, x, y, o) {
    const [w, h, sd] = dims(o), gy = y + h * 0.45;
    const RC = [C.cream, C.t2, C.g4, C.y2, C.t2];
    for (let i = 0; i < 5; i++) {
      const u = seg(t, i * 0.15, i * 0.15 + 0.6);
      if (u <= 0 || u >= 1) continue;
      const rx = 6 + eOut(u) * Math.max(w, 60) * 1.1;
      dottedEllipse(g, x, gy, rx, rx * 0.28, RC[i], u > 0.75 ? 3 : u > 0.5 ? 2 : 1, i * 0.3);
    }
    for (let i = 0; i < 12; i++) {
      const t0 = hash(i, 1, sd) * 0.6, v = (t - t0) / 0.4;
      if (v < 0 || v > 1) continue;
      if (((t * 30 | 0) + i) % 5 === 0) continue;
      const px = x + (hash(i, 2, sd) - 0.5) * w * 1.4 + Math.sin(v * 5 + i) * 3, py = gy - v * (h * 0.9 + 10);
      const big = i % 3 === 0;
      rect(g, px, py + 1, big ? 2 : 1, 1, INK);
      rect(g, px, py, big ? 2 : 1, big ? 2 : 1, i % 2 ? C.y2 : C.cream);
    }
  } },
  bossRoar: { dur: 1.3, draw(g, t, x, y, o) {
    const W = o.W || g.canvas.width, H = o.H || g.canvas.height;
    if (t < 0.85 && (t > 0.12 || ((t * 30) | 0) % 2)) { g.fillStyle = dither(g, INK, t < 0.12 ? 0 : 1); g.fillRect(0, 0, W, H); }
    const maxR = Math.hypot(Math.max(x, W - x), Math.max(y, H - y)) + 20;
    const RC = [C.white, C.r2, C.y1];
    for (let i = 0; i < 6; i++) {
      const u = seg(t, i * 0.1, i * 0.1 + 0.45);
      if (u <= 0 || u >= 1) continue;
      const r = 10 + eOut(u) * maxR;
      ellipse(g, x, y, r + 2, (r + 2) * 0.7, INK, 6);
      ellipse(g, x, y, r, r * 0.7, RC[i % 3], 2);
    }
    const lu = seg(t, 0, 0.7);
    if (lu > 0 && lu < 1) for (let i = 0; i < 10; i++) {
      const a = i / 10 * TAU + 0.3, r0 = 16 + lu * 60, r1 = r0 + 24 * (1 - lu) + 6;
      let px = x + Math.cos(a) * r0, py = y + Math.sin(a) * r0 * 0.7;
      for (let s = 1; s <= 4; s++) {
        const rr = lerp(r0, r1, s / 4), off = (s % 2 ? 3 : -3);
        const qx = x + Math.cos(a) * rr - Math.sin(a) * off, qy = y + (Math.sin(a) * rr + Math.cos(a) * off) * 0.7;
        oline(g, px, py, qx, qy, C.white); px = qx; py = qy;
      }
    }
    if (o.text) {
      const tu = seg(t, 0.05, 0.9);
      if (tu > 0 && tu < 1) text(g, o.text, x + (((t * 40) | 0) % 2 ? 2 : -2), y - (o.h || 48) * 0.6, C.white, { s: 2 });
    }
  } },
  royalDecree: { dur: 1.5, draw(g, t, x, y, o) {
    const [, h, sd] = dims(o);
    const PW = 48, PH = 52, cx = Math.round(x);
    const top = Math.round(Math.max(8, y - h * 0.5 - 34) - (1 - eOut(seg(t, 0, 0.12))) * 50);
    const open = eOut(seg(t, 0.1, 0.45)) * (1 - eIn(seg(t, 0.85, 1)));
    const ph = Math.round(PH * open);
    if (ph > 0) {
      const x0 = cx - PW / 2, y0 = top + 3;
      rect(g, x0 - 1, y0, PW + 2, ph, INK);
      rect(g, x0, y0, PW, ph, C.cream);
      rect(g, x0, y0, 2, ph, C.cream2); rect(g, x0 + PW - 2, y0, 2, ph, C.cream2);
      g.save(); g.beginPath(); g.rect(x0, y0, PW, ph); g.clip();
      const hdr = o.text || 'HEAR YE';
      drawText(g, hdr, cx - (textWidth(hdr) >> 1), y0 + 3, C.r0);
      for (let i = 0; i < 4; i++) {
        const len = Math.round((PW - 12) * (0.55 + hash(i, 1, sd) * 0.45) * seg(t, 0.35 + i * 0.08, 0.45 + i * 0.08));
        scribble(g, x0 + 6, y0 + 16 + i * 6, len, C.s0, i);
      }
      if (ph > 44) { odisc(g, cx + 14, y0 + 44, 4, C.r1); rect(g, cx + 13, y0 + 43, 2, 2, C.r2); }
      g.restore();
    }
    rod(g, cx, top + 1, PW + 6);
    rod(g, cx, top + 4 + ph, PW + 6);
    for (let i = 0; i < 2; i++) {
      const u = seg(t, 0.05 + i * 0.1, 0.5 + i * 0.1);
      if (u > 0 && u < 1) spr(g, 'note', cx + (i ? 1 : -1) * (PW / 2 + 10 + u * 6), top + 10 - u * 14, { pal: { X: C.y1 } });
    }
  } },
  citation: { dur: 1.3, draw(g, t, x, y, o) {
    const [w, h] = dims(o);
    const hdr = o.text || 'CITATION', TW = Math.max(34, textWidth(hdr) + 8), TH = 40;
    const cx = Math.round(x + w * 0.1), top = Math.round(y - TH / 2 - 4);
    const pr = eOut(seg(t, 0, 0.35)), ph = Math.round(TH * pr);
    const dy = eIn(seg(t, 0.82, 1)) * 70;
    if (t < 0.42) { rect(g, cx - TW / 2 - 4, top - 3, TW + 8, 4, INK); rect(g, cx - TW / 2 - 3, top - 2, TW + 6, 1, C.s1); }
    if (ph <= 0) return;
    const yy = Math.round(top + dy), x0 = Math.round(cx - TW / 2);
    rect(g, x0 - 1, yy - 1, TW + 2, ph + 2, INK);
    rect(g, x0, yy, TW, ph, C.white);
    g.save(); g.beginPath(); g.rect(x0, yy, TW, ph); g.clip();
    rect(g, x0, yy, TW, 10, C.r1);
    drawText(g, hdr, cx - (textWidth(hdr) >> 1), yy + 2, C.white);
    for (let i = 0; i < 4; i++) rect(g, x0 + 4, yy + 14 + i * 5, (TW - 8) * (i === 3 ? 0.5 : 1), 1, C.s2);
    drawText(g, '¢5', x0 + TW - 4 - textWidth('¢5'), yy + 29, INK);
    g.restore();
    for (let i = 0; i < TW; i += 2) rect(g, x0 + i, yy + ph, 1, 1, pr < 1 ? C.white : INK);
    const su = seg(t, 0.45, 0.58);
    if (su > 0 && ph >= TH) {
      const sc = su < 1 ? 2 : 1, sw = (textWidth('OOPS') + 6) * sc, sh = 11 * sc;
      const sx0 = Math.round(cx - sw / 2 + 3), sy0 = Math.round(yy + 16 - sh / 2 + 4);
      rect(g, sx0, sy0, sw, sh, C.r1); rect(g, sx0 + sc, sy0 + sc, sw - 2 * sc, sh - 2 * sc, C.white);
      text(g, 'OOPS', cx + 3, sy0 + sh / 2, C.r1, { s: sc, outline: null, fixed: true });
    }
  } },
  audit: { dur: 1.5, draw(g, t, x, y, o) {
    const [w] = dims(o);
    const BW = 34, BH = 44;
    const enter = eBack(seg(t, 0, 0.18)), exit = eIn(seg(t, 0.88, 1));
    const cx = Math.round(x + w * 0.05), cy = Math.round(y + (1 - enter) * 60 + exit * 80);
    const x0 = cx - BW / 2, y0 = cy - BH / 2;
    rect(g, x0 - 1, y0 - 1, BW + 2, BH + 2, INK);
    rect(g, x0, y0, BW, BH, C.d1); rect(g, x0, y0 + BH - 2, BW, 2, C.d0);
    rect(g, x0 + 3, y0 + 4, BW - 6, BH - 8, C.white);
    rect(g, cx - 7, y0 - 3, 14, 6, INK); rect(g, cx - 6, y0 - 2, 12, 4, C.s2); rect(g, cx - 6, y0 - 2, 12, 1, C.s3);
    const ttl = o.text || 'AUDIT';
    drawText(g, ttl, cx - (textWidth(ttl) >> 1), y0 + 6, C.r0);
    let cur = -1;
    for (let i = 0; i < 3; i++) {
      const ry = y0 + 17 + i * 8, tc = 0.3 + i * 0.17;
      rect(g, x0 + 6, ry, 5, 5, INK); rect(g, x0 + 7, ry + 1, 3, 3, C.white);
      scribble(g, x0 + 14, ry + 2, Math.round(14 * seg(t, tc - 0.12, tc)), C.s1, i);
      if (t > tc) {
        if (i < 2) checkmark(g, x0 + 6, ry, C.g2);
        else drawText(g, '?', x0 + 7, ry - 2, C.r1, { outline: C.white });
      } else if (cur < 0) cur = i;
    }
    if (cur >= 0 && t > 0.12) {
      const ry = y0 + 17 + cur * 8, jx = Math.sin(t * 60) * 3;
      const px = x0 + 22 + jx, py = ry + 2;
      line(g, px, py, px + 9, py - 9, INK, 4); line(g, px + 1, py - 1, px + 8, py - 8, C.y1, 2);
      rect(g, px, py, 1, 1, INK); rect(g, px + 8, py - 9, 2, 2, C.p1);
    }
  } },
  chatter: { dur: 1.0, draw(g, t, x, y, o) {
    const [w, h, sd] = dims(o), n = o.n || 7;
    const SY = ['blah', '!?', 'wait', 'ok so', '#!', 'also', '~♪', 'and', 'acorns', '?!?'];
    for (let i = 0; i < n; i++) {
      const u = (t - i * 0.1) / 0.32;
      if (u < 0 || u > 1) continue;
      const a = hash(i, 1, sd) * TAU;
      speech(g, x + Math.cos(a) * w * 0.45, y - h * 0.35 + Math.sin(a) * h * 0.3 - u * 4, SY[(hash(i, 2, sd) * SY.length) | 0], u < 0.12 ? 0.6 : 1, Math.cos(a) < 0 ? -1 : 1);
    }
  } },
  gust: { dur: 0.9, draw(g, t, x, y, o) {
    const [w, h, sd] = dims(o), W = o.spread || Math.max(w * 2, 90);
    for (let i = 0; i < 5; i++) {
      const u = seg(t, i * 0.08, i * 0.08 + 0.55);
      if (u <= 0 || u >= 1) continue;
      const yy = Math.round(y - h * 0.4 + i * h * 0.2 + (hash(i, 1, sd) - 0.5) * 6), hx = x - W / 2 + eOut(u) * W;
      for (let k = 0; k < 26; k++) {
        if (u > 0.6 && k % 7 === 6) continue;
        const px = hx - 26 + k, py = yy + Math.round(Math.sin(px * 0.15 + i) * 1.5);
        rect(g, px, py + 1, 1, 1, INK); rect(g, px, py, 1, 1, C.white);
      }
      arc(g, hx, yy - 4, 4, 4, PI / 2 - 1.6 * PI, PI / 2, INK, 3);
      arc(g, hx, yy - 4, 4, 4, PI / 2 - 1.6 * PI, PI / 2, C.white, 1);
    }
    for (let i = 0; i < 5; i++) {
      const u = seg(t, 0.05 + i * 0.08, 0.7 + i * 0.06);
      if (u <= 0 || u >= 1) continue;
      const px = x - W / 2 + u * W, py = y - h * 0.3 + i * h * 0.15 + Math.sin(u * 10 + i) * 6;
      if (i % 2) spr(g, 'feather', px, py, { flip: Math.sin(u * 10 + i) > 0 });
      else spr(g, 'leaf', px, py, { rot: ((u * 12) | 0) & 3 });
    }
  } },
  snack: { dur: 1.1, draw(g, t, x, y, o) {
    const [w, h, sd] = dims(o);
    const fx = o.from ? o.from.x : x - 60, fy = o.from ? o.from.y : y + 60, tx = x, ty = y - h * 0.05, hitT = 0.35;
    if (t < hitT) {
      const u = t / hitT;
      spr(g, 'cookie', lerp(fx, tx, u), lerp(fy, ty, u) - Math.sin(u * PI) * 30, { rot: (u * 8 | 0) & 3, s: o.scale || 2 });
      return;
    }
    const v = seg(t, hitT, 1);
    if (v < 0.3) spr(g, 'cookie', tx, ty, { s: o.scale || 2, sx: v < 0.15 ? 1 : 0.6 });
    for (let i = 0; i < 8; i++) {
      const cu = seg(v, 0.05, 0.7);
      if (cu <= 0 || cu >= 1) continue;
      const px = tx + (hash(i, 1, sd) - 0.5) * 18 * cu * 2, py = ty + 4 + cu * cu * 30;
      rect(g, px, py, 2, 1, i % 2 ? C.d2 : C.d1);
    }
    if (v > 0.02 && v < 0.4) text(g, 'nom', tx - w * 0.3, ty - h * 0.35 - v * 8, C.white);
    if (v > 0.25 && v < 0.65) text(g, 'nom!', tx + w * 0.3, ty - h * 0.4 - (v - 0.25) * 8, C.white);
    for (let i = 0; i < 3; i++) {
      const hu = seg(v, 0.45 + i * 0.1, 1);
      if (hu <= 0 || hu >= 1) continue;
      if (hu > 0.8 && ((t * 40 | 0) + i) % 2) continue;
      spr(g, 'heart', tx + (i - 1) * 12 + Math.sin(hu * 6 + i) * 2, ty - h * 0.3 - hu * 20);
    }
  } },
  spotlight: { dur: 1.3, draw(g, t, x, y, o) {
    const [w, h, sd] = dims(o);
    const k = eOut(seg(t, 0, 0.2)) * (1 - seg(t, 0.85, 1));
    const gy = Math.round(y + h * 0.48);
    if (k > 0.02) {
      const bw = (w * 0.6 + 6) * k;
      poly(g, [[x - 5 * k, 0], [x + 5 * k, 0], [x + bw, gy], [x - bw, gy]], dither(g, C.y2, 1));
      ellipse(g, x, gy, bw, Math.max(1, bw * 0.25), dither(g, C.y2));
      line(g, x - 5 * k, 0, x - bw, gy, C.y2); line(g, x + 5 * k, 0, x + bw, gy, C.y2);
    }
    for (let i = 0; i < 6; i++) {
      const ph = (t * 2 + i / 6) % 1;
      if (ph > 0.5 || t < 0.1) continue;
      spr(g, ph < 0.15 || ph > 0.35 ? 'spark3' : 'sparkBig', x + (hash(i, 1, sd) - 0.5) * w * 1.2, y + (hash(i, 2, sd) - 0.5) * h);
    }
    const bu = seg(t, 0.5, 0.95);
    if (bu > 0 && bu < 1) {
      for (let i = 0; i < 6; i++) {
        const a = i / 6 * TAU - PI / 2, d = 8 + eOut(bu) * 40;
        if (bu < 0.85 || ((t * 40 | 0) + i) % 2) spr(g, 'star', x + Math.cos(a) * d, y - h * 0.2 + Math.sin(a) * d * 0.8, { s: bu < 0.3 ? 2 : 1 });
      }
      text(g, o.text ?? 'TA-DA!', x, y - h * 0.5 - 10 - eBack(Math.min(1, bu * 3)) * 6, C.y2, { s: bu < 0.05 ? 1 : 2 });
    }
  } },
  sparkle: { dur: 0.8, draw(g, t, x, y, o) {
    const [w, h, sd] = dims(o), n = o.n || 9, pal = o.color ? { X: o.color } : null;
    for (let i = 0; i < n; i++) {
      const u = (t - i / n * 0.55) / 0.4;
      if (u < 0 || u > 1) continue;
      spr(g, u < 0.3 || u > 0.7 ? 'spark3' : 'sparkBig', x + (hash(i, 1, sd) - 0.5) * w * 1.1, y + (hash(i, 2, sd) - 0.5) * h * 1.1 - u * 4, { pal });
    }
  } },
  monologue: { dur: 1.4, draw(g, t, x, y, o) {
    const [w, h] = dims(o);
    const BW = 60, BH = 15, by = Math.round(Math.max(2, y - h * 0.5 - BH - 8));
    const k = eBack(seg(t, 0, 0.15)) * (1 - eIn(seg(t, 0.88, 1)));
    if (k > 0.1) {
      const bw = Math.round(BW * k), bh = Math.round(BH * k), x0 = Math.round(x - bw / 2), y0 = by + Math.round((BH - bh) / 2);
      rect(g, x0 + 4, y0 + bh - 1, 5, 5, INK); rect(g, x0 + 5, y0 + bh - 1, 3, 3, C.white);
      rrect(g, x0, y0, bw, bh, C.white);
      if (k > 0.9) {
        g.save(); g.beginPath(); g.rect(x0 + 2, y0 + 1, bw - 4, bh - 2); g.clip();
        const msg = o.text || 'and THAT was my third Best In Show, which brings me to my FOURTH...';
        drawText(g, msg, x0 + 6 + Math.round(BW - t * 260), y0 + 3, INK);
        g.restore();
      }
    }
    const yu = seg(t, 0.45, 0.95);
    if (yu > 0 && yu < 1) text(g, 'yawn~', x + w * 0.35, y - h * 0.1 - yu * 6, C.b3);
    if (t > 0.6) for (let i = 0; i < 2; i++) {
      const u = seg(t, 0.6 + i * 0.12, 0.95 + i * 0.05);
      if (u > 0 && u < 1) spr(g, 'z', x + w * 0.35 + u * 10, y - h * 0.3 - u * 14 - i * 4);
    }
  } },
  boop: { dur: 0.6, draw(g, t, x, y, o) {
    const [w, h] = dims(o), k = eBack(seg(t, 0, 0.25)) * (1 - eIn(seg(t, 0.6, 1)));
    if (k > 0.05) cloud(g, [[x - 4, y, 5 * k], [x + 4, y - 1, 5 * k], [x, y - 4, 5 * k], [x, y + 3, 4 * k]], C.p2, C.p1);
    const u = seg(t, 0.1, 1);
    if (u > 0 && u < 1) {
      text(g, o.text ?? 'boop', x, y - h * 0.4 - eOut(u) * 8, C.p2);
      spr(g, 'heart3', x + w * 0.25, y - h * 0.2 - u * 14);
    }
  } },
  paperStorm: { dur: 1.2, draw(g, t, x, y, o) {
    const [w, h, sd] = dims(o), n = o.n || 9, W = o.spread || Math.max(100, w * 2);
    for (let i = 0; i < n; i++) {
      const u = seg(t, hash(i, 1, sd) * 0.4, hash(i, 1, sd) * 0.4 + 0.55);
      if (u <= 0 || u >= 1) continue;
      const px = x - W / 2 + u * W + Math.sin(u * 8 + i) * 6, py = y - h * 0.5 + hash(i, 2, sd) * h + Math.sin(u * 5 + i * 2) * 8;
      const sx = Math.cos(u * 12 + i);
      const pw = Math.max(1, Math.round(Math.abs(sx) * 8)), ph = 10;
      rect(g, px - pw / 2 - 1, py - ph / 2 - 1, pw + 2, ph + 2, INK);
      rect(g, px - pw / 2, py - ph / 2, pw, ph, C.white);
      if (pw > 4) for (let j = 0; j < 3; j++) rect(g, px - pw / 2 + 1, py - 3 + j * 3, pw - 2, 1, C.s2);
    }
  } },
  shrug: { dur: 0.9, draw(g, t, x, y, o) {
    const [, h] = dims(o), u = seg(t, 0, 0.9);
    if (u <= 0 || u >= 1) return;
    const dots = '.'.repeat(1 + Math.min(2, (u * 4) | 0));
    speech(g, x + 10, y - h * 0.5 - 8, dots.padEnd(3, ' '), u < 0.08 ? 0.6 : 1, 1);
  } },
  nap: { dur: 1.3, draw(g, t, x, y, o) { FX.sleep.draw(g, t, x, y, o); FX.heal.draw(g, seg(t, 0.35, 1), x, y, o); } },
};

// ---------------------------------------------------------------- lookups
// anim keys used by skills.js / enemies → effect
export const FX_ALIAS = {
  slam: 'bigHit', big: 'bigHit', bighit: 'bigHit', buff: 'buffUp', up: 'buffUp', debuff: 'debuffDown', down: 'debuffDown',
  zap: 'chatter', wave: 'gust', multi: 'multiHit', star: 'spotlight', poison: 'stung', guard: 'shield',
  dozing: 'sleep', weird: 'confuse', embarrassed: 'embarrass', distracted: 'distract', befriend: 'befriendHeart',
  friend: 'befriendHeart', calmed: 'calm', levelup: 'levelUp', lvup: 'levelUp', pp: 'ppRestore', item: 'sparkle', coins: 'jackpot', roar: 'bossRoar',
  decree: 'royalDecree', ticket: 'citation', paper: 'paperStorm', water: 'splash', stinkbomb: 'stink',
  bash: 'hit', attack: 'hit', damage: 'hit', counter: 'shield', crit: 'smash', heart: 'befriendHeart', status: 'chatter', defeat: 'poof',
};
// 'enemy_<kind>' keys (enemy moves have no anim field) when no move object is supplied
const ENEMY_KIND_FX = { damage: 'hit', status: 'chatter', debuff: 'debuffDown', buff: 'buffUp', heal: 'heal',
  call: 'chatter', nothing: 'shrug', ppdrain: 'ppDrain', pp: 'ppRestore' };
export const STATUS_FX = { stung: 'stung', weird: 'confuse', embarrassed: 'embarrass', distracted: 'distract', dozing: 'sleep', homesick: 'homesick' };
// skill / item ids → effect (more specific than their shared anim key)
export const FX_BY_ID = {
  shellslam: 'shell', shellslam_o: 'shell', withdraw: 'shield', nap: 'nap', slowwisdom: 'buffUp', grudge: 'grudge', listen: 'listen',
  acorn_a: 'acorn', acorn_b: 'bigAcorn', chitter: 'chatter', spotweakness: 'debuffDown', snackrun: 'snack', acornstorm: 'acornStorm', acornstorm_o: 'acornStorm',
  curlroll: 'spikeball', monologue: 'monologue', needles: 'needles', needles_o: 'needles', prickleguard: 'shield', showstopper: 'spotlight',
  chaostoss: 'chaos', wheeldash: 'dash', cheekpouch: 'sparkle', luckybreak: 'revive', jackpot: 'jackpot',
  quack: 'quack', quack_o: 'quack', pondsong: 'song', pondsong_o: 'song', wingbuffet: 'gust', paddle: 'buffUp', calmwaters: 'cure',
  // items
  cookie: 'heal', pbj: 'heal', hotdog: 'heal', burrito: 'heal', pizza: 'heal', lettuce: 'heal', sundae: 'heal', feast: 'healAll',
  trailmix: 'ppRestore', juice: 'ppRestore', coffee: 'ppRestore', energy: 'ppRestore',
  bandaid: 'cure', mint: 'cure', postcard: 'cure', pep: 'revive', momsoup: 'revive',
  waterballoon: 'splash', superballoon: 'splash', stinkbomb: 'stink', whistle: 'whistle', popper: 'popper',
  crumbs: 'snack', birdseed: 'snack', crackers: 'snack', gourmet: 'snack',
};
// enemy move names (no anim field) → effect, first match wins
const NAME_RULES = [
  [/honk/i, 'honk'], [/quack/i, 'quack'], [/sting/i, 'sting'],
  [/decree|veto|lockdown/i, 'royalDecree'],
  [/citation|ticket|violation|fine print|write it up|reprimand|notar/i, 'citation'],
  [/audit|clipboard|assess|itemi[sz]ed|review|blueprint|compliance|grievance|sign here|take notes/i, 'audit'],
  [/spew|pages|reply all|email|paper|memo\b/i, 'paperStorm'],
  [/spray|splash|water|pour|bucket|scoop/i, 'splash'],
  [/toner|smog|exhaust|achoo|stink/i, 'stink'],
  [/gust|\bwind\b|flap|swoop|throttle|leaf/i, 'gust'],
  [/chant|sing|song|mixtape|hum\b/i, 'song'],
  [/dispense everything|chaos/i, 'chaos'],
  [/coin|exact change|value capture/i, 'ppDrain'],
  [/hug|squeeze|nudge|gentle|warm|fluff tackle/i, 'boop'],
  [/glow|biolumin|bright spot|flashlight/i, 'sparkle'],
  [/\broar/i, 'bossRoar'],
  [/gavel|headbutt|tackle|ambush|tip over|wing of state|shake the ground/i, 'bigHit'],
];
const KIND_FX = {
  heal: s => (s.target === 'allAllies' || s.target === 'allies' ? 'healAll' : 'heal'),
  buff: 'buffUp', debuff: 'debuffDown', guard: 'shield', counter: 'shield', revive: 'revive', cure: 'cure',
  ppdrain: 'ppDrain', pp: 'ppRestore', call: 'chatter', nothing: 'shrug',
  food: s => (s.revive ? 'revive' : s.heal ? (s.target === 'allAllies' ? 'healAll' : 'heal') : s.pp ? 'ppRestore' : s.cure ? 'cure' : 'heal'),
  snack: 'snack',
  battle: s => (s.status ? STATUS_FX[s.status] || 'hit' : s.stat ? 'debuffDown' : 'splash'),
  status: s => STATUS_FX[s.status] || 'confuse',
};

// fxName(anim, src?) → FX key string, or null if nothing fits (caller then draws nothing).
// src may be a skill / item / enemy-move object (or an id string) for a more specific pick.
export function fxName(anim, src) {
  if (src && typeof src === 'object') {
    if (src.fx && FX[src.fx]) return src.fx;
    if (src.id && FX_BY_ID[src.id]) return FX_BY_ID[src.id];
  } else if (typeof src === 'string' && FX_BY_ID[src]) return FX_BY_ID[src];
  if (anim && typeof anim === 'object') return fxName(anim.anim, anim);
  if (anim && FX[anim]) return anim;
  if (anim && FX_ALIAS[anim]) return FX_ALIAS[anim];
  if (anim && STATUS_FX[anim]) return STATUS_FX[anim];
  if (anim && FX_BY_ID[anim]) return FX_BY_ID[anim];
  if (src && typeof src === 'object') {
    if (src.kind === 'nothing') return 'shrug';
    if (src.name) for (const [re, fx] of NAME_RULES) if (re.test(src.name)) return fx;
    const hits = Array.isArray(src.hits) ? src.hits[1] : src.hits;
    if (hits > 1) return 'multiHit';
    const k = KIND_FX[src.kind];
    if (k) { const r = typeof k === 'function' ? k(src) : k; if (r && FX[r]) return r; }
    if (src.kind === 'damage') return (src.power || 0) >= 1.6 ? 'bigHit' : 'hit';
  }
  if (typeof anim === 'string' && anim.startsWith('enemy_')) return ENEMY_KIND_FX[anim.slice(6)] || null;
  return null;
}
// fxFor(anim, src?) → { name, dur } (dur = suggested seconds), or null for unknown names.
export function fxFor(anim, src) {
  const name = fxName(anim, src);
  return name ? { name, dur: FX[name].dur } : null;
}
export const fxForStatus = status => STATUS_FX[status] || null;
export const fxDur = name => (FX[name] ? FX[name].dur : 0);
export const FX_NAMES = Object.keys(FX);

const warned = new Set();
// Draw effect `name` centred on x,y. Never throws; unknown names draw nothing.
// t is normalized 0..1 — UNLESS opts.dur > 0, in which case t is elapsed seconds and
// is normalized as t / opts.dur (this is how battle.js calls it).
export function drawFx(g, name, t, x, y, opts = {}) {
  opts = opts || {};
  const key = FX[name] ? name : fxName(name);
  const fx = key && FX[key];
  if (!fx) return false;
  let u = +t || 0;
  if (opts.dur > 0) u /= opts.dur;
  const H = opts.H || (g.canvas && g.canvas.height) || 0;
  wordDY = opts.side === 'party' || (H && y > H * 2 / 3) ? -12 : 0;
  g.save();
  g.imageSmoothingEnabled = false;
  try { fx.draw(g, clamp01(u), Math.round(x), Math.round(y), opts); }
  catch (e) { if (!warned.has(name)) { warned.add(name); console.warn('[fx] ' + name + ' failed:', e); } }
  finally { g.restore(); wordDY = 0; }
  return true;
}

// ---------------------------------------------------------------- screen shake
// {x,y} integer offset that decays to 0 over t (0..1). cycles = back-and-forths over the whole run.
export function shakeOffset(t, amt = 3, cycles = 7) {
  t = clamp01(t);
  const a = amt * (1 - t) * (1 - t);
  return { x: Math.round(Math.sin(t * TAU * cycles) * a), y: Math.round(Math.cos(t * TAU * cycles * 1.3) * a * 0.5) };
}

// ---------------------------------------------------------------- sprite juice (for battle.js to apply)
// recoil(t01, amt): knockback jitter for a sprite that just got hit. { dx, dy, flash }:
// offset the sprite by dx,dy and, while flash is true (first ~2 frames), draw it as a white silhouette.
export function recoil(t, amt = 3) {
  t = clamp01(t);
  const a = amt * (1 - t) * (1 - t);
  return { dx: Math.round(Math.sin(t * TAU * 5) * a), dy: Math.round(-Math.abs(Math.sin(t * TAU * 2.5)) * a * 0.5), flash: t < 0.12 };
}
// hop(t01, height): happy cartoon hop (anticipation squash, stretch up, land squash, settle).
// { sx, sy, dy }: scale the sprite about its FEET by sx,sy and lift it by dy (negative = up).
export function hop(t, height = 10) {
  t = clamp01(t);
  if (t < 0.15) { const k = t / 0.15; return { sx: 1 + 0.14 * k, sy: 1 - 0.16 * k, dy: 0 }; }
  if (t < 0.6) { const p = (t - 0.15) / 0.45; return { sx: 1 - 0.08 * (1 - p), sy: 1 + 0.12 * (1 - p), dy: -Math.round(Math.sin(p * PI) * height) }; }
  if (t < 0.78) { const k = Math.sin((t - 0.6) / 0.18 * PI); return { sx: 1 + 0.12 * k, sy: 1 - 0.14 * k, dy: 0 }; }
  return { sx: 1, sy: 1, dy: 0 };
}

// ---------------------------------------------------------------- damage numbers
// Chunky 5x7 digits, ink outline, two-tone. Non-digit chars fall back to the UI font.
const DIG = {
  0: ['.###.', '##.##', '##.##', '##.##', '##.##', '##.##', '.###.'],
  1: ['.##..', '###..', '.##..', '.##..', '.##..', '.##..', '####.'],
  2: ['.###.', '##.##', '...##', '..##.', '.##..', '##...', '#####'],
  3: ['####.', '...##', '...##', '.###.', '...##', '...##', '####.'],
  4: ['##.##', '##.##', '##.##', '#####', '...##', '...##', '...##'],
  5: ['#####', '##...', '####.', '...##', '...##', '##.##', '.###.'],
  6: ['.###.', '##...', '####.', '##.##', '##.##', '##.##', '.###.'],
  7: ['#####', '...##', '..##.', '..##.', '.##..', '.##..', '.##..'],
  8: ['.###.', '##.##', '##.##', '.###.', '##.##', '##.##', '.###.'],
  9: ['.###.', '##.##', '##.##', '.####', '...##', '...##', '.###.'],
  '+': ['.....', '..#..', '..#..', '#####', '..#..', '..#..', '.....'],
  '-': ['.....', '.....', '.....', '#####', '#####', '.....', '.....'],
};
const digCache = new Map();
function digitCanvas(ch, color) {
  const key = ch + color;
  let cv = digCache.get(key);
  if (cv) return cv;
  const rows = DIG[ch];
  cv = document.createElement('canvas'); cv.width = 7; cv.height = 9;
  const x2 = cv.getContext('2d');
  const on = (x, y) => y >= 0 && y < 7 && x >= 0 && x < 5 && rows[y][x] === '#';
  x2.fillStyle = INK;
  for (let y = -1; y <= 7; y++) for (let x = -1; x <= 5; x++)
    if (!on(x, y) && (on(x - 1, y) || on(x + 1, y) || on(x, y - 1) || on(x, y + 1) || on(x - 1, y - 1) || on(x + 1, y + 1) || on(x - 1, y + 1) || on(x + 1, y - 1))) x2.fillRect(x + 1, y + 1, 1, 1);
  const lo = mix(color, INK, 0.28);
  for (let y = 0; y < 7; y++) for (let x = 0; x < 5; x++) if (on(x, y)) { x2.fillStyle = y >= 4 ? lo : color; x2.fillRect(x + 1, y + 1, 1, 1); }
  digCache.set(key, cv);
  return cv;
}
// EarthBound-ish popping number: digits hop up in a ripple, settle, then blink out.
// x,y = centre of the number; t = 0..1 over its lifetime (~0.9s feels right).
export function numberPop(g, text, x, y, t, color = C.white, opts = {}) {
  const s = String(text);
  if (!s) return;
  t = clamp01(t);
  if (t > 0.86 && ((t * 40) | 0) % 2) return;
  const gl = [];
  let total = 0;
  for (const ch of s) { const gw = DIG[ch] ? 5 : textWidth(ch); gl.push([ch, gw]); total += gw + 1; }
  total -= 1;
  let cx = Math.round(x - total / 2);
  g.save();
  g.imageSmoothingEnabled = false;
  const sc = opts && opts.big ? 2 : 1;
  cx = Math.round(x - (total * sc) / 2);
  if (sc > 1 && t < 0.5) for (let i = 0; i < 4; i++) {
    const a = i / 4 * TAU + 0.6, d = 6 + t * 40;
    spr(g, ((t * 30 + i) | 0) % 2 ? 'star' : 'spark', x + Math.cos(a) * d * 1.4, y + Math.sin(a) * d * 0.7);
  }
  gl.forEach(([ch, gw], i) => {
    const u = clamp01((t - i * 0.05) / 0.45);
    if (u > 0) {
      const hp = u < 0.5 ? Math.sin(u / 0.5 * PI) * 10 * sc : u < 0.8 ? Math.sin((u - 0.5) / 0.3 * PI) * 3 * sc : 0;
      const yy = Math.round(y - hp);
      if (DIG[ch]) g.drawImage(digitCanvas(ch, color), cx - sc, yy - 4 * sc, 7 * sc, 9 * sc);
      else if (sc > 1) text(g, ch, cx + gw, yy, color, { s: 2, fixed: true });
      else drawText(g, ch, cx, yy - 3, color, { outline: INK });
    }
    cx += (gw + 1) * sc;
  });
  g.restore();
}
