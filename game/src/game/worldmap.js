// World map (press M): a hand-drawn-looking overview of Bellwether on paper,
// plus a legend window with the chapter, objective, where you are and a
// landmark key. Regions you haven't reached yet are greyed out with a "?".
//
// Layout follows parkfriendsmappixel.png (portrait): Green Shire Suburb on top,
// Bellwether Park in the middle, Downtown below with the construction site to
// its west, the parade route along the bottom. The Park Under The Park shows
// up (as glowing roots under the park) only after ch7.done.
import { screen } from '../core/screen.js';
import { drawText, wrapText, textWidth, LINE_H } from '../core/font.js';
import { pressed } from '../core/input.js';
import { sfx } from '../core/audio.js';
import { makeCanvas, rgba } from '../core/gfx.js';
import { drawWindow, F } from '../art/ui.js';
import * as chars from '../art/characters.js';

const INK = '#2b1d3a';
const PAPER = '#f6ecd0', PAPER_LINE = '#ece0bf', PAPER_SHADOW = '#d9c69a';

// ------------------------------------------------------------------ regions (normalized 0..1 map coords)
const REGIONS = {
  suburb: { name: 'Green Shire Suburb', tag: 'Green Shire', rects: [[0, 0, 1, 0.395]], fill: '#a6dc80', edge: '#2f7a42', label: [0.73, 0.075] },
  park: { name: 'Bellwether Park', tag: 'Bellwether Park', rects: [[0.165, 0.405, 0.63, 0.265]], fill: '#7cc860', edge: '#2f7a42', label: [0.5, 0.415] },
  construction: { name: 'Lumen Site 1', tag: 'Lumen Site 1', rects: [[0, 0.68, 0.385, 0.13]], fill: '#d8a868', edge: '#7a4a30', label: [0.19, 0.795] },
  city: { name: 'Downtown', tag: 'Downtown', rects: [[0.395, 0.68, 0.605, 0.24], [0, 0.82, 0.395, 0.1]], fill: '#bcb8cc', edge: '#4e4a62', label: [0.7, 0.76] },
  parade: { name: 'Parade Route', tag: 'Parade Route', rects: [[0, 0.93, 1, 0.07]], fill: '#f2a6c8', edge: '#b84a7a', label: [0.5, 0.95] },
};
const LOCKED = { fill: '#d8d2de', dither: '#cbc3d4', edge: '#9a92a8' };

// Where things are (normalized)
const SPOTS = {
  lab: [0.21, 0.085], pond: [0.29, 0.49], oak: [0.22, 0.6], fountain: [0.57, 0.51], statue: [0.69, 0.6],
  cityhall: [0.66, 0.84], hospital: [0.93, 0.72], crane: [0.12, 0.725], tower: [0.92, 0.835],
  heart: [0.46, 0.6], cafe: [0.48, 0.715], store: [0.63, 0.715],
};

// Which region a map id belongs to + a spot for the party head.
function locate(mapId = '') {
  const m = String(mapId || '');
  const p = (region, spot) => ({ region, at: spot });
  if (m.startsWith('under')) return p('under', SPOTS.heart);
  if (m.startsWith('lumen')) return p('lumen', SPOTS.tower);
  if (m.startsWith('construction')) return p('construction', [0.22, 0.75]);
  if (m.startsWith('parade')) return p('parade', [0.5, 0.965]);
  if (m.startsWith('bonus_minigolf')) return p('suburb', [0.86, 0.33]);
  if (m.startsWith('bonus_mall')) return p('city', [0.5, 0.86]);
  if (m.startsWith('bonus_storm')) return p('city', [0.72, 0.9]);
  if (m.startsWith('bonus')) return p('city', [0.6, 0.8]);
  if (m.startsWith('suburb')) return p('suburb', /lab/.test(m) && !/korvac/.test(m) ? SPOTS.lab : [0.55, 0.24]);
  if (m.startsWith('city')) return p('city', /hall/.test(m) ? SPOTS.cityhall : /hospital/.test(m) ? SPOTS.hospital : [0.66, 0.74]);
  if (m.startsWith('park')) return p('park', /oak/.test(m) ? SPOTS.oak : /pond/.test(m) ? SPOTS.pond : [0.45, 0.52]);
  return p(null, null);
}

function unlockState(st) {
  const ch = st.chapter || 0, f = k => !!st.flags?.[k];
  const u = {
    park: true,
    suburb: ch >= 2 || f('ch1.done'),
    city: ch >= 4 || f('ch3.done'),
    construction: ch >= 5 || f('ch4.done'),
    lumen: ch >= 7 || f('ch6.done'),
    under: f('ch7.done') || ch >= 8,
    parade: f('ch8.done') || ch >= 9,
  };
  const here = locate(st.map).region;
  if (here) u[here] = true;
  if (here === 'lumen') u.city = true;
  return u;
}

// ------------------------------------------------------------------ pixel icons
// ASCII icons, auto-outlined in ink. One char per pixel; '.' = clear.
const ICONS = {
  pond: { rows: ['..bbbbb..', '.bBBBBBb.', 'bBwwBBBBb', 'bBBBBBBBb', '.bBBBBBb.', '..bbbbb..'], c: { b: '#2c5aa8', B: '#5aa4e8', w: '#e6f6ff' } },
  fountain: { rows: ['...w.w...', '....B....', '...wBw...', '....G....', '.gGBBBGg.', 'gGGGGGGGg', '.ggggggg.'], c: { g: '#5c5a78', G: '#b4b2c8', B: '#5aa4e8', w: '#e6f6ff' } },
  oak: { rows: ['..lllll..', '.lLLLLLl.', 'lLhhLLLLl', 'lLhLLLLLl', 'lLLLLLLLl', '.lLLLLLl.', '..lltll..', '....t....', '...ttt...'], c: { l: '#1f5a3a', L: '#46a04c', h: '#8ad46a', t: '#6e4230' } },
  lab: { rows: ['....r....', '...rRr...', '..rRRRr..', '.rRRRRRr.', '.wwwwwww.', '.wywwwyw.', '.wwwdwww.', '.wwwdwww.'], c: { r: '#4a2a6e', R: '#7a4aa8', w: '#e8d4a0', d: '#6e4230', y: '#f2d24a' } },
  cityhall: { rows: ['....d....', '...dDd...', '..ddddd..', 'ccccccccc', '.w.w.w.w.', '.w.w.w.w.', '.w.w.w.w.', 'ccccccccc'], c: { d: '#8a88a6', D: '#dcdae6', w: '#fffdf4', c: '#dcdae6' } },
  hospital: { rows: ['wwwwwww', 'wwwrwww', 'wwwrwww', 'wrrrrrw', 'wwwrwww', 'wwwrwww', 'wwwwwww'], c: { w: '#fffdf4', r: '#d84850' } },
  crane: { rows: ['yyyyyyyyy', '.yy....k.', '.yy....k.', '.yy...kkk', '.yy......', '.yy......', '.yy......', 'yyyy.....'], c: { y: '#f2d24a', k: '#5c5a78' } },
  tower: { rows: ['..aa..', '.bBBb.', '.bwBb.', '.bBBb.', '.bwBb.', '.bBBb.', '.bwBb.', '.bBBb.', '.bwBb.', 'bbbbbb'], c: { a: '#d84850', b: '#2a3a8a', B: '#4a64c8', w: '#b8ccff' } },
  house: { rows: ['.rrr.', 'rrrrr', 'wwwww', 'wdwyw'], c: { r: '#d84850', w: '#fbeec8', d: '#6e4230', y: '#9ad0f4' } },
  tree: { rows: ['.L.', 'LhL', '.t.'], c: { L: '#2f7a42', h: '#58b052', t: '#6e4230' } },
  statue: { rows: ['.s.', 'sSs', '.s.', 'ggg'], c: { s: '#8a88a6', S: '#b4b2c8', g: '#5c5a78' } },
};
const iconCache = new Map();
function icon(name, recolor) {
  const key = name + (recolor ? JSON.stringify(recolor) : '');
  if (iconCache.has(key)) return iconCache.get(key);
  const d = ICONS[name], cols = { ...d.c, ...(recolor || {}) };
  const w = Math.max(...d.rows.map(r => r.length)), h = d.rows.length;
  const W = w + 2, H = h + 2;
  const c = makeCanvas(W, H), g = c.getContext('2d');
  const im = g.createImageData(W, H), buf = new Uint32Array(im.data.buffer);
  const op = (x, y) => x >= 0 && y >= 0 && x < w && y < h && d.rows[y][x] && d.rows[y][x] !== '.';
  for (let y = -1; y <= h; y++) for (let x = -1; x <= w; x++) {
    const i = (y + 1) * W + (x + 1);
    if (op(x, y)) buf[i] = rgba(cols[d.rows[y][x]] || '#ff00ff');
    else if (op(x - 1, y) || op(x + 1, y) || op(x, y - 1) || op(x, y + 1)) buf[i] = rgba(INK);
  }
  g.putImageData(im, 0, 0);
  iconCache.set(key, c);
  return c;
}
const GREY = { r: '#9a92a8', R: '#b4aec0', w: '#d8d2de', d: '#8a8098', y: '#c8c2d0', b: '#8a8098', B: '#b4aec0', a: '#9a92a8' };

// ------------------------------------------------------------------ map painting
function hash(n) {
  n = (n ^ 61) ^ (n >>> 16); n = (n + (n << 3)) | 0; n ^= n >>> 4;
  n = Math.imul(n, 0x27d4eb2d); n ^= n >>> 15; return n >>> 0;
}

function paintMap(MW, MH, unlock) {
  const c = makeCanvas(MW, MH), g = c.getContext('2d');
  const P = (u, v) => [Math.round(u * MW), Math.round(v * MH)];
  // paper with a faint grid
  g.fillStyle = PAPER; g.fillRect(0, 0, MW, MH);
  g.fillStyle = PAPER_LINE;
  for (let x = 6; x < MW; x += 12) g.fillRect(x, 0, 1, MH);
  for (let y = 6; y < MH; y += 12) g.fillRect(0, y, MW, 1);
  // region masks with a wobbly hand-drawn edge
  const ids = Object.keys(REGIONS);
  const masks = {};
  ids.forEach((id, k) => {
    const seed = (k + 1) * 977;
    const rects = REGIONS[id].rects.map(([u, v, w, h]) => {
      const x = Math.round(u * MW) + 1, y = Math.round(v * MH) + 1;
      return [x, y, Math.round((u + w) * MW) - 1 - x, Math.round((v + h) * MH) - 1 - y];
    });
    const m = new Uint8Array(MW * MH);
    for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) {
      const jx = hash(((y / 5) | 0) + seed) & 1, jy = hash(((x / 5) | 0) + seed * 7 + 3) & 1;
      for (const [rx, ry, rw, rh] of rects) {
        if (x + jx >= rx && x + jx < rx + rw && y + jy >= ry && y + jy < ry + rh) { m[y * MW + x] = 1; break; }
      }
    }
    masks[id] = m;
  });
  const im = g.getImageData(0, 0, MW, MH), buf = new Uint32Array(im.data.buffer);
  const sh = rgba(PAPER_SHADOW);
  // pass 1: drop shadows on the paper
  for (const id of ids) {
    const m = masks[id];
    for (let y = 2; y < MH; y++) for (let x = 1; x < MW; x++) if (m[(y - 2) * MW + x - 1]) buf[y * MW + x] = sh;
  }
  // pass 2: fills + edges
  for (const id of ids) {
    const m = masks[id], R = REGIONS[id], open = unlock[id];
    const fill = rgba(open ? R.fill : LOCKED.fill), dith = rgba(LOCKED.dither), edge = rgba(open ? R.edge : LOCKED.edge);
    for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) {
      const i = y * MW + x;
      if (!m[i]) continue;
      const isEdge = x === 0 || y === 0 || x === MW - 1 || y === MH - 1 || !m[i - 1] || !m[i + 1] || !m[i - MW] || !m[i + MW];
      if (isEdge) buf[i] = edge;
      else if (!open && (((x >> 1) + (y >> 1)) & 1)) buf[i] = dith;
      else buf[i] = fill;
    }
  }
  g.putImageData(im, 0, 0);

  const put = (name, u, v, recolor) => {
    const img = icon(name, recolor); const [x, y] = P(u, v);
    g.drawImage(img, x - (img.width >> 1), y - (img.height >> 1));
  };
  const line = (pts, col, w = 2) => {
    g.fillStyle = col;
    for (let k = 0; k < pts.length - 1; k++) {
      const [x0, y0] = P(...pts[k]), [x1, y1] = P(...pts[k + 1]);
      g.fillRect(Math.min(x0, x1), Math.min(y0, y1), Math.abs(x1 - x0) + w, Math.abs(y1 - y0) + w);
    }
  };
  const ellipse = (u, v, rx, ry, col) => {
    const [cx, cy] = P(u, v); g.fillStyle = col;
    for (let dy = -ry; dy <= ry; dy++) { const dx = Math.round(rx * Math.sqrt(1 - (dy * dy) / (ry * ry))); g.fillRect(cx - dx, cy + dy, dx * 2 + 1, 1); }
  };
  const TAN = '#e8c07a', ROAD = '#6e6a80', LINE = '#f2d24a';

  // ---- Green Shire Suburb
  if (unlock.suburb) {
    line([[0.03, 0.215], [0.96, 0.215]], ROAD, Math.max(4, Math.round(MH * 0.035)));
    for (let u = 0.06; u < 0.94; u += 0.07) line([[u, 0.23], [u + 0.03, 0.23]], LINE, 1);
    line([[0.12, 0.215], [0.12, 0.06], [0.17, 0.06]], ROAD, 2);           // lab driveway
    const roofs = ['#4a64c8', '#b07a44', '#3f8a3e', '#d84850', '#5c5a78', '#b8582a'];
    [0.33, 0.45, 0.57, 0.69, 0.81, 0.92].forEach((u, k) => put('house', u, 0.165, { r: roofs[k] }));
    [0.12, 0.3].forEach((u, k) => put('house', u, 0.31, { r: roofs[(k + 1) % 6] }));
    for (const [u, v] of [[0.05, 0.04], [0.42, 0.05], [0.55, 0.07], [0.93, 0.06], [0.48, 0.32], [0.6, 0.3], [0.72, 0.33], [0.85, 0.3], [0.04, 0.33], [0.2, 0.36]]) put('tree', u, v);
    put('lab', ...SPOTS.lab);
  }
  // ---- Bellwether Park (always open)
  line([[0.42, 0.37], [0.42, 0.68]], TAN, 2);
  if (unlock.suburb) line([[0.42, 0.37], [0.91, 0.37], [0.91, 0.23]], TAN, 2);
  line([[0.42, 0.51], [0.53, 0.51]], TAN, 2);
  line([[0.3, 0.58], [0.42, 0.58]], TAN, 2);
  line([[0.42, 0.645], [0.68, 0.645], [0.68, 0.62]], TAN, 2);
  ellipse(0.29, 0.49, Math.round(MW * 0.085) + 1, Math.round(MH * 0.045) + 1, '#2c5aa8');
  ellipse(0.29, 0.49, Math.round(MW * 0.085), Math.round(MH * 0.045), '#5aa4e8');
  { const [x, y] = P(0.25, 0.48); g.fillStyle = '#e6f6ff'; g.fillRect(x, y, 3, 1); g.fillRect(x + 6, y + 3, 2, 1); }
  ellipse(0.57, 0.515, Math.round(MW * 0.06), Math.round(MH * 0.03), '#ecd4a4');
  for (const [u, v] of [[0.2, 0.43], [0.5, 0.44], [0.62, 0.43], [0.74, 0.45], [0.76, 0.53], [0.66, 0.48], [0.52, 0.6], [0.6, 0.59], [0.33, 0.65], [0.76, 0.64], [0.36, 0.42], [0.2, 0.66]]) put('tree', u, v);
  put('fountain', ...SPOTS.fountain);
  put('statue', ...SPOTS.statue);
  put('oak', ...SPOTS.oak);
  // ---- Lumen Site 1
  if (unlock.construction) {
    { const [x, y] = P(0.03, 0.77); g.fillStyle = '#a84e44'; g.fillRect(x, y, 9, 6); g.fillStyle = INK; g.fillRect(x, y + 6, 9, 1); }
    { const [x, y] = P(0.27, 0.745); g.fillStyle = INK; g.fillRect(x - 1, y - 1, 9, 6); g.fillStyle = '#f2d24a'; g.fillRect(x, y, 7, 4); }
    for (const u of [0.05, 0.15, 0.25, 0.35]) { const [x, y] = P(u, 0.695); g.fillStyle = '#8a5a32'; g.fillRect(x, y, 4, 2); }
    put('crane', ...SPOTS.crane);
  }
  // ---- Downtown
  if (unlock.city) {
    const st = Math.max(2, Math.round(MH * 0.012));
    line([[0.41, 0.755], [0.99, 0.755]], ROAD, st);
    line([[0.01, 0.9], [0.99, 0.9]], ROAD, st);
    for (const u of [0.41, 0.56, 0.85]) line([[u, 0.685], [u, 0.915]], ROAD, st);
    for (const u of [0.14, 0.28]) line([[u, 0.825], [u, 0.915]], ROAD, st);
    // little blocks of buildings
    const blocks = [[0.02, 0.83, '#a84e44'], [0.17, 0.83, '#7a6a8a'], [0.31, 0.83, '#a84e44'], [0.44, 0.78, '#a84e44'], [0.6, 0.78, '#7a98ee'],
      [0.45, 0.85, '#7a6a8a'], [0.75, 0.78, '#a84e44'], [0.88, 0.78, '#7a98ee'], [0.7, 0.69, '#a84e44']];
    for (const [u, v, col] of blocks) {
      const [x, y] = P(u, v); const bw = Math.max(6, Math.round(MW * 0.08)), bh = Math.max(5, Math.round(MH * 0.04));
      g.fillStyle = INK; g.fillRect(x - 1, y - 1, bw + 2, bh + 2);
      g.fillStyle = col; g.fillRect(x, y, bw, bh);
      g.fillStyle = '#fff09a'; for (let wx = x + 1; wx < x + bw - 1; wx += 3) g.fillRect(wx, y + 1, 1, 1);
    }
    // café awning + store sign
    { const [x, y] = P(...SPOTS.cafe); for (let k = 0; k < 8; k++) { g.fillStyle = k % 2 ? '#fffdf4' : '#d84850'; g.fillRect(x - 4 + k, y, 1, 3); } g.fillStyle = INK; g.fillRect(x - 5, y + 3, 10, 1); }
    { const [x, y] = P(...SPOTS.store); g.fillStyle = INK; g.fillRect(x - 5, y - 1, 11, 5); g.fillStyle = '#4a64c8'; g.fillRect(x - 4, y, 9, 3); }
    put('hospital', ...SPOTS.hospital);
    put('cityhall', ...SPOTS.cityhall);
  }
  if (unlock.city) put('tower', ...SPOTS.tower, unlock.lumen ? null : GREY);
  // ---- parade route
  if (unlock.parade) {
    const [x0, y0] = P(0.02, 0.935);
    const cols = ['#d84850', '#f2d24a', '#46a04c', '#4a64c8', '#a878d8'];
    for (let x = x0; x < MW - 3; x += 4) { g.fillStyle = cols[(x >> 2) % cols.length]; g.fillRect(x, y0 + (((x >> 2) & 1) ? 1 : 0), 2, 2); }
  }
  // ---- region tags + locked "?"
  for (const id of ids) {
    const R = REGIONS[id], open = unlock[id];
    const [u, v, w] = R.rects[0];
    const maxW = w * MW - 6;
    const [lx, ly] = P(...R.label);
    if (open) {
      const t = R.tag, tw = textWidth(t);
      if (tw + 4 > maxW || R.rects[0][3] * MH < 13) continue;
      let x = Math.round(lx - tw / 2) - 2;
      x = Math.max(Math.round(u * MW) + 3, Math.min(x, Math.round((u + w) * MW) - tw - 7));
      g.fillStyle = INK; g.fillRect(x, ly - 1, tw + 4, 10);
      drawText(g, t, x + 2, ly, '#fbeec8');
    } else {
      const [cx, cy] = P(u + w / 2, v + R.rects[0][3] / 2);
      bigMark(g, cx, cy);
    }
  }
  return c;
}

// a 2x "?" stamp
const qCanvas = (() => { let c = null; return () => {
  if (c) return c;
  const t = makeCanvas(7, 9); drawText(t.getContext('2d'), '?', 1, 1, LOCKED.edge);
  c = makeCanvas(14, 18); const g = c.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(t, 0, 0, 14, 18);
  return c;
}; })();
function bigMark(g, cx, cy) { const q = qCanvas(); g.drawImage(q, cx - 6, cy - 9); }

// ------------------------------------------------------------------ scene
function headIcon() {
  try {
    const s = chars.partySprite?.('shelly');
    const img = s?.down?.idle;
    if (!img) return null;
    const h = Math.min(img.height, 13);
    const c = makeCanvas(img.width, h);
    c.getContext('2d').drawImage(img, 0, 0, img.width, h, 0, 0, img.width, h);
    return c;
  } catch { return null; }
}

const LEGEND = [
  ['pond', 'Pond', 'park'], ['fountain', 'Fountain', 'park'], ['oak', 'Old Oak', 'park'], ['lab', 'Lab House', 'suburb'],
  ['cityhall', 'City Hall', 'city'], ['hospital', 'Hospital', 'city'], ['crane', 'Crane', 'construction'], ['tower', 'Lumen HQ', 'lumen'],
];

export function openWorldMap(game) {
  return new Promise(resolve => {
    const sc = new WorldMapScene(game, () => { game.pop(sc); resolve(); });
    game.push(sc);
    sfx.open?.();
  });
}

class WorldMapScene {
  constructor(game, close) {
    this.game = game; this.close = close;
    this.name = 'worldmap'; this.drawBelow = false;
    this.t = 0; this.cache = null; this.head = headIcon();
  }
  update(dt) {
    this.t += dt;
    if (this.t > 0.1 && (pressed('b') || pressed('map') || pressed('menu') || pressed('a'))) { sfx.cancel(); this.close(); }
  }
  layout() {
    const W = screen.W, H = screen.H;
    let MH = H - 28, MW = Math.round(MH * 0.72);
    const X = screen.uiX, uw = screen.uiW;   // between the touch buttons
    MW = Math.min(MW, uw - 16 - 12 - 4 - 140);
    return { W, H, MW, MH, mx: X + 14, my: 14, lx: X + 8 + MW + 12 + 4, lw: uw - 8 - (8 + MW + 12 + 4) };
  }
  // pixel position of the party on the map
  herePos(L) {
    const st = this.game.state;
    const loc = locate(st.map);
    if (!loc.at) return null;
    let [u, v] = loc.at;
    // the three big outdoor maps follow the reference layout, so place the head where the party actually is
    const om = this.game.overworld?.map;
    const R = REGIONS[loc.region];
    if (R && om && om.id === st.map && ['park', 'suburb', 'city'].includes(st.map) && om.w && om.h) {
      const [ru, rv, rw, rh] = R.rects[0];
      const lead = this.game.overworld?.leader;
      const px = lead?.x ?? st.x, py = lead?.y ?? st.y;
      u = ru + rw * Math.min(0.95, Math.max(0.05, px / (om.w * 16)));
      v = rv + rh * Math.min(0.92, Math.max(0.08, py / (om.h * 16)));
    }
    return [L.mx + Math.round(u * L.MW), L.my + Math.round(v * L.MH)];
  }
  regionName() {
    const st = this.game.state;
    const om = this.game.overworld?.map;
    if (om?.name && om.id === st.map) return om.name;
    const r = locate(st.map).region;
    return r === 'under' ? 'The Park Under The Park' : r === 'lumen' ? 'Lumen HQ' : REGIONS[r]?.name || 'Somewhere?';
  }
  draw(g) {
    const L = this.layout(), st = this.game.state, f = F();
    const unlock = unlockState(st);
    const key = `${L.MW}x${L.MH}|${JSON.stringify(unlock)}`;
    if (!this.cache || this.cache.key !== key) this.cache = { key, img: paintMap(L.MW, L.MH, unlock) };
    // backdrop
    g.fillStyle = '#3a6a4a'; g.fillRect(0, 0, L.W, L.H);
    g.fillStyle = '#34603f';
    for (let y = 0; y < L.H; y += 4) for (let x = (y >> 2) % 2 ? 0 : 2; x < L.W; x += 4) g.fillRect(x, y, 1, 1);
    // the map, on paper, in a window
    drawWindow(g, L.mx - 6, 8, L.MW + 12, L.MH + 12, { fill: PAPER });
    g.drawImage(this.cache.img, L.mx, L.my);
    // underground: dotted glowing roots beneath the park
    if (unlock.under) {
      const P = (u, v) => [L.mx + Math.round(u * L.MW), L.my + Math.round(v * L.MH)];
      const [hx, hy] = P(...SPOTS.heart);
      const glow = Math.floor(this.t * 4) % 2 ? '#6ad4c8' : '#a878d8';
      g.fillStyle = glow;
      for (const [u, v] of [[0.22, 0.62], [0.29, 0.52], [0.46, 0.67], [0.7, 0.56], [0.6, 0.44], [0.75, 0.66]]) {
        const [x1, y1] = P(u, v);
        const n = Math.max(Math.abs(x1 - hx), Math.abs(y1 - hy));
        for (let k = 0; k <= n; k += 2) g.fillRect(Math.round(hx + (x1 - hx) * k / n), Math.round(hy + (y1 - hy) * k / n), 1, 1);
      }
      g.fillStyle = INK; g.fillRect(hx - 3, hy - 2, 7, 5); g.fillRect(hx - 2, hy - 3, 5, 7);
      g.fillStyle = '#a878d8'; g.fillRect(hx - 2, hy - 1, 5, 3); g.fillRect(hx - 1, hy - 2, 3, 5);
      g.fillStyle = '#fffdf4'; g.fillRect(hx, hy, 1, 1);
    }
    // you are here
    const here = this.herePos(L);
    if (here) {
      const [x, y] = here;
      const ph = (this.t % 1.2) / 1.2;
      const r = 4 + Math.floor(ph * 8);
      g.fillStyle = ph < 0.5 ? '#ffffff' : f.hi;
      for (let a = 0; a < 16; a++) { const an = a / 16 * Math.PI * 2; g.fillRect(Math.round(x + Math.cos(an) * r), Math.round(y + Math.sin(an) * r), 1, 1); }
      if ((this.t % 0.8) < 0.56) {
        if (this.head) {
          const hw = this.head.width, hh = this.head.height;
          const bob = Math.floor(this.t * 3) % 2;
          g.drawImage(this.head, x - (hw >> 1), y - hh + 4 - bob);
        } else { g.fillStyle = f.hi; g.fillRect(x - 2, y - 2, 5, 5); }
      }
    }
    // legend
    this.drawLegend(g, L, unlock);
  }
  drawLegend(g, L, unlock) {
    const st = this.game.state, f = F();
    const x = L.lx, y = 14, w = L.lw, h = L.H - 22;
    drawWindow(g, x, y, w, h, { title: 'Bellwether' });
    const tx = x + 10, tw = w - 20;
    let yy = y + 11;
    const chap = st.chapter ? `Chapter ${st.chapter}` : 'Prologue';
    drawText(g, chap, tx, yy, f.hi);
    if (st.chapterTitle) {
      const lines = wrapText(st.chapterTitle, tw - textWidth(chap) - 8);
      if (lines.length === 1) drawText(g, lines[0], tx + textWidth(chap) + 6, yy, f.text);
      else { yy += LINE_H; drawText(g, ellipsizeTo(st.chapterTitle, tw), tx, yy, f.text); }
    }
    yy += LINE_H + 3;
    // where you are
    if (this.head) g.drawImage(this.head, tx - 2, yy - 4);
    drawText(g, ellipsizeTo(this.regionName(), tw - 18), tx + 16, yy, f.text);
    yy += LINE_H + 3;
    g.fillStyle = f.shade; g.fillRect(x + 8, yy - 2, w - 16, 1);
    yy += 2;
    // objective
    const bottomKeyH = Math.ceil(LEGEND.length / (tw >= 130 ? 2 : 1)) * 12 + 22;
    const objLines = wrapText(st.objective || 'Enjoy the park. Something is off, though.', tw - 10);
    const maxObj = Math.max(1, Math.floor((y + h - bottomKeyH - yy - 4) / LINE_H));
    const shown = objLines.slice(0, maxObj);
    if (objLines.length > maxObj) shown[maxObj - 1] = ellipsizeTo(shown[maxObj - 1] + '…', tw - 10);
    drawText(g, '★', tx, yy, f.hi);
    shown.forEach((l, i) => drawText(g, l, tx + 9, yy + i * LINE_H, st.objective ? f.text : f.dim));
    // landmark key
    const cols = tw >= 130 ? 2 : 1, cw = Math.floor(tw / cols);
    const ky = y + h - bottomKeyH + 6;
    g.fillStyle = f.shade; g.fillRect(x + 8, ky - 4, w - 16, 1);
    LEGEND.forEach(([ic, name, region], k) => {
      const cx = tx + (k % cols) * cw, cy = ky + Math.floor(k / cols) * 12;
      const open = unlock[region];
      const img = icon(ic, open ? null : (ic === 'hospital' ? { w: '#d8d2de', r: '#9a92a8' } : ic === 'crane' ? { y: '#b4aec0', k: '#8a8098' } : GREY));
      g.drawImage(img, cx + Math.floor((11 - img.width) / 2), cy + 4 - Math.floor(img.height / 2));
      drawText(g, open ? ellipsizeTo(name, cw - 16) : '???', cx + 14, cy, open ? f.text : f.dim);
    });
    drawText(g, 'M / X: close', x + w - 10, y + h - 12, f.dim, { align: 'right' });
  }
}

function ellipsizeTo(s, maxW) {
  s = String(s);
  if (textWidth(s) <= maxW) return s;
  while (s.length > 1 && textWidth(s + '…') > maxW) s = s.slice(0, -1);
  return s.trimEnd() + '…';
}
