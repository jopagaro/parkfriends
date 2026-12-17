// Per-pixel ground renderer. A map is a grid of terrain ids; the renderer
// domain-warps the boundaries between "soft" terrains (grass/dirt/water) so they
// come out organic, keeps "hard" terrains (roads, floors) crisp, and adds edge
// shading (path borders, shorelines, curbs). One canvas per map, built once.
import { rgba, makeCanvas } from '../core/gfx.js';
import { hash2, vnoise } from '../core/rng.js';
import { P } from './palette.js';

export const T = {
  GRASS: 0, FOREST: 1, PATH: 2, PLAZA: 3, WATER: 4, SAND: 5, ROAD: 6, SIDEWALK: 7,
  WOOD: 8, TILE: 9, CARPET: 10, MUD: 11, CAVE: 12, VOID: 13, PARADE: 14, BRICK: 15,
  OFFICE: 16, SOIL: 17, CONCRETE: 18, ROOTS: 19, LAWN: 20, DEEP: 21, CROSSWALK: 22, GLOW: 23,
  CAVEWATER: 24, CAVEDEEP: 25,   // still, dark underground water (WATER/DEEP also render this way on dark maps)
};

// ---- noise tables (fast lookups) -----------------------------------------
const N = 128;
function table(scale, seed) {
  const t = new Float32Array(N * N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    // tileable: blend 4 samples
    const u = x / N, v = y / N;
    const s = (a, b) => vnoise(a * N / scale, b * N / scale, seed);
    const n = s(x, y) * (1 - u) * (1 - v) + s(x - N, y) * u * (1 - v) + s(x, y - N) * (1 - u) * v + s(x - N, y - N) * u * v;
    t[y * N + x] = n;
  }
  return t;
}
let WX, WY, PATCH, PATCH2;
function initTables() {
  if (WX) return;
  WX = table(9, 11); WY = table(9, 23); PATCH = table(24, 5); PATCH2 = table(13, 77);
}
const lk = (t, x, y) => t[((y & (N - 1)) * N) + (x & (N - 1))];

// ---- terrain descriptors ---------------------------------------------------
const C = s => rgba(s);
const DEF = {};
function def(id, o) { DEF[id] = { soft: false, ...o }; }

def(T.GRASS, { soft: true, prio: 1,
  color(x, y) {
    const p = lk(PATCH, x, y) * 0.7 + lk(PATCH2, x + 31, y + 7) * 0.3;
    const h = hash2(x, y, 3);
    let c = p > 0.62 ? '#7ccb60' : p < 0.36 ? '#68b752' : '#72c25a';
    if (h < 0.035) c = '#93d870';
    else if (h > 0.975) c = '#5aa64c';
    // little "v" grass tufts on a sparse lattice
    const tx = x & 15, ty = y & 15, th = hash2(x >> 4, y >> 4, 9);
    const ox = 3 + Math.floor(th * 9), oy = 4 + Math.floor(hash2(x >> 4, y >> 4, 10) * 8);
    if (th < 0.55) {
      if ((ty === oy && (tx === ox || tx === ox + 2)) || (ty === oy + 1 && tx === ox + 1)) c = '#4f9c46';
      if (ty === oy - 1 && tx === ox) c = '#9ade74';
    }
    return C(c);
  } });
def(T.LAWN, { soft: true, prio: 1,
  color(x, y) {
    const stripe = ((x + y * 0) >> 3) & 1;
    const h = hash2(x, y, 4);
    let c = stripe ? '#7ccf62' : '#70c058';
    if (h < 0.02) c = '#98dc74';
    return C(c);
  } });
def(T.FOREST, { soft: true, prio: 2,
  color(x, y) {
    const p = lk(PATCH, x, y);
    const h = hash2(x, y, 5);
    let c = p > 0.55 ? '#4e9a48' : '#44903f';
    if (h < 0.04) c = '#62ae52'; else if (h > 0.97) c = '#36783a';
    return C(c);
  } });
def(T.PATH, { soft: true, prio: 4, edge: '#b07a44',
  color(x, y) {
    const p = lk(PATCH2, x, y);
    const h = hash2(x, y, 6);
    let c = p > 0.55 ? '#e6be7c' : '#dcb272';
    if (h < 0.03) c = '#c4965a';
    else if (h > 0.985) c = '#f4d898';
    // pebbles
    const ph = hash2(x >> 2, y >> 2, 12);
    if (ph < 0.04 && (x & 3) < 2 && (y & 3) === 1) c = '#b8a088';
    return C(c);
  } });
def(T.SAND, { soft: true, prio: 4, edge: '#d8b878',
  color(x, y) { const h = hash2(x, y, 7); return C(h < 0.05 ? '#e2c890' : h > 0.97 ? '#fff0c4' : '#f2dca4'); } });
def(T.SOIL, { soft: true, prio: 5, edge: '#5a3a28',
  color(x, y) { const h = hash2(x, y, 8); return C(h < 0.1 ? '#6e4630' : ((y & 3) === 0 ? '#7a4e34' : '#8a5a3c')); } });
def(T.MUD, { soft: true, prio: 3, edge: '#7a5032',
  color(x, y) {
    const p = lk(PATCH, x, y), h = hash2(x, y, 13);
    let c = p > 0.55 ? '#b4844c' : '#a8784a';
    if (h < 0.04) c = '#8e6038'; else if (h > 0.98) c = '#cc9e64';
    // tire tracks
    if (((x >> 1) % 9 === 0) && lk(PATCH2, x, y) > 0.5 && (y & 1)) c = '#946438';
    return C(c);
  } });
def(T.WATER, { soft: true, prio: 6, solid: true, water: true,
  color(x, y) {
    const p = lk(PATCH2, x * 2, y);
    let c = p > 0.6 ? '#4e94dc' : '#4488d4';
    if (((x + (y >> 2) * 3) % 23 === 0) && (y & 3) === 0) c = '#6cb0ec';
    return C(c);
  } });
def(T.DEEP, { soft: true, prio: 7, solid: true, water: true,
  color(x, y) { return C(lk(PATCH2, x, y) > 0.6 ? '#3672c0' : '#306ab8'); } });
def(T.CAVEWATER, { soft: true, prio: 6, solid: true, water: true, dark: true,
  color(x, y) {
    const p = lk(PATCH2, x * 2, y);
    let c = p > 0.6 ? '#1e3448' : '#1a2e42';
    if (((x + (y >> 2) * 3) % 29 === 0) && (y & 3) === 0) c = '#34546e';
    return C(c);
  } });
def(T.CAVEDEEP, { soft: true, prio: 7, solid: true, water: true, dark: true,
  color(x, y) { return C(lk(PATCH2, x, y) > 0.6 ? '#142436' : '#111f2f'); } });
def(T.CAVE, { soft: true, prio: 2,
  color(x, y) {
    const p = lk(PATCH, x, y), h = hash2(x, y, 14);
    let c = p > 0.55 ? '#5a4060' : '#523a58';
    if (h < 0.04) c = '#6a4e70'; else if (h > 0.98) c = '#3e2c46';
    return C(c);
  } });
def(T.ROOTS, { soft: true, prio: 3, solid: true, edge: '#2e1e30',
  color(x, y) {
    const v = Math.sin((x * 0.35 + lk(PATCH2, x, y) * 9)) + Math.sin(y * 0.2 + lk(PATCH, x, y) * 6);
    return C(v > 0.6 ? '#8a5a48' : v > -0.2 ? '#6e4636' : '#583428');
  } });
def(T.GLOW, { soft: true, prio: 3,
  color(x, y) {
    const h = hash2(x, y, 15), p = lk(PATCH, x, y);
    let c = p > 0.5 ? '#3e5a78' : '#36506c';
    if (h < 0.02) c = '#8af0d8';
    return C(c);
  } });
def(T.VOID, { prio: 0, solid: true, color() { return C('#140e1c'); } });

// hard terrains
def(T.PLAZA, { prio: 8, edge: '#8a88a6',
  color(x, y) {
    // offset brick-ish stone pavers 8x8
    const row = (y >> 3), off = (row & 1) * 4;
    const bx = ((x + off) & 7), by = y & 7;
    const h = hash2((x + off) >> 3, row, 16);
    if (bx === 0 || by === 0) return C('#aeaac2');
    let c = h < 0.3 ? '#d6d2e2' : h < 0.6 ? '#cecade' : '#dcd8e6';
    if (bx === 1 && by === 1) c = '#e8e6f0';
    return C(c);
  } });
def(T.ROAD, { prio: 9,
  color(x, y) {
    const h = hash2(x, y, 17);
    return C(h < 0.06 ? '#56526a' : h > 0.96 ? '#46425a' : '#4e4a62');
  } });
def(T.CROSSWALK, { prio: 9,
  color(x, y) { return C(((x >> 2) & 1) ? '#ecebf2' : '#4e4a62'); } });
def(T.SIDEWALK, { prio: 10, edge: '#8e889c',
  color(x, y) {
    const bx = x & 15, by = y & 15;
    if (bx === 0 || by === 0) return C('#aea8ba');
    const h = hash2(x, y, 18);
    return C(h < 0.05 ? '#bcb6c8' : '#cac4d4');
  } });
def(T.CONCRETE, { prio: 9,
  color(x, y) { const h = hash2(x, y, 19); const p = lk(PATCH, x, y); return C(h < 0.04 ? '#9a96a6' : p > 0.6 ? '#b0acba' : '#aaa6b4'); } });
def(T.BRICK, { prio: 9,
  color(x, y) {
    const row = y >> 2, off = (row & 1) * 4;
    if ((y & 3) === 0 || ((x + off) & 7) === 0) return C('#9a5a4e');
    return C(hash2((x + off) >> 3, row, 20) < 0.5 ? '#c4745e' : '#ba6c58');
  } });
def(T.PARADE, { prio: 9,
  color(x, y) {
    const h = hash2(x, y, 21);
    if (h < 0.012) return C(['#f2d24a', '#7ad0f0', '#ffffff', '#7ae07a'][Math.floor(h * 333) % 4]); // confetti
    const bx = x & 15, by = y & 15;
    if (bx === 0 || by === 0) return C('#b45a8e');
    return C(h < 0.5 ? '#d878a8' : '#d070a0');
  } });
def(T.WOOD, { prio: 9,
  color(x, y) {
    const plank = y >> 2, off = hash2(plank, 0, 22) * 40 | 0;
    if ((y & 3) === 3) return C('#9a6038');
    if (((x + off) % 32) === 0) return C('#a86a40');
    const h = hash2(x, y, 23);
    return C(h < 0.08 ? '#c4844c' : (plank & 1) ? '#d29456' : '#cc8e50');
  } });
def(T.TILE, { prio: 9,
  color(x, y) { const c = ((x >> 3) + (y >> 3)) & 1; return C(c ? '#ecebf4' : '#cfd6ea'); } });
def(T.CARPET, { prio: 9,
  color(x, y) { const h = hash2(x, y, 24); return C(((x + y) % 6 === 0) ? '#b8546a' : h < 0.1 ? '#be5c70' : '#c86478'); } });
def(T.OFFICE, { prio: 9,
  color(x, y) {
    const h = hash2(x, y, 25);
    if ((x & 15) === 0 || (y & 15) === 0) return C('#7e8aa2');
    return C(h < 0.15 ? '#8e9ab2' : '#96a2ba');
  } });

export function terrainDef(id) { return DEF[id] || DEF[T.GRASS]; }
export function isSolidTerrain(id) { return !!(DEF[id] && DEF[id].solid); }

// ---- renderer ---------------------------------------------------------------
export const TS = 16;
// opts (all optional): dark = map.dark (>= 0.3 renders WATER/DEEP as cave water);
// solid = Uint8Array(tw*th) of tiles covered by m.solid() (lets solid BRICK above a walkable tile draw a wall face).
export function renderGround(grid, tw, th, opts = {}) {
  initTables();
  const W = tw * TS, H = th * TS;
  const cls = new Uint8Array(W * H);
  const at = (tx, ty) => grid[Math.max(0, Math.min(th - 1, ty)) * tw + Math.max(0, Math.min(tw - 1, tx))];
  const darkWater = (opts.dark || 0) >= 0.3;
  const smask = opts.solid || null;
  // ---- per-tile context (computed once): VOID wall-top sides, BRICK wall faces, crosswalk orientation
  const vmask = new Uint8Array(tw * th), face = new Uint8Array(tw * th), xwalkY = new Uint8Array(tw * th);
  const inb = (tx, ty) => tx >= 0 && ty >= 0 && tx < tw && ty < th;
  const floorAt = (tx, ty) => inb(tx, ty) && grid[ty * tw + tx] !== T.VOID;
  const walkable = (tx, ty) => { if (!inb(tx, ty)) return false; const k = ty * tw + tx, id = grid[k]; return id !== T.VOID && !(DEF[id] && DEF[id].solid) && !(smask && smask[k]); };
  for (let ty = 0; ty < th; ty++) for (let tx = 0; tx < tw; tx++) {
    const k = ty * tw + tx, id = grid[k];
    if (id === T.VOID) {
      vmask[k] = (floorAt(tx, ty - 1) ? 1 : 0) | (floorAt(tx, ty + 1) ? 2 : 0) | (floorAt(tx - 1, ty) ? 4 : 0) | (floorAt(tx + 1, ty) ? 8 : 0)
        | (floorAt(tx - 1, ty - 1) ? 16 : 0) | (floorAt(tx + 1, ty - 1) ? 32 : 0) | (floorAt(tx - 1, ty + 1) ? 64 : 0) | (floorAt(tx + 1, ty + 1) ? 128 : 0);
    } else if (id === T.BRICK) {
      if (smask && smask[k] && walkable(tx, ty + 1)) face[k] = 1;
    } else if (id === T.CROSSWALK) {
      let rx = 1, ry = 1;
      for (let i = tx - 1; i >= 0 && grid[ty * tw + i] === T.CROSSWALK; i--) rx++;
      for (let i = tx + 1; i < tw && grid[ty * tw + i] === T.CROSSWALK; i++) rx++;
      for (let j = ty - 1; j >= 0 && grid[j * tw + tx] === T.CROSSWALK; j--) ry++;
      for (let j = ty + 1; j < th && grid[j * tw + tx] === T.CROSSWALK; j++) ry++;
      if (ry > rx) xwalkY[k] = 1;   // strip runs vertically: bars stack along y (a ladder, not a rail)
    }
  }
  const SLATE = C('#3a3450'), SLATE2 = C('#36304a'), SLATE3 = C('#403a58'), LIP = C('#8e88ac'), LIP2 = C('#625c80');
  const FACE_M = C('#6a3a34'), FACE_A = C('#a05a4a'), FACE_B = C('#94523f'), FACE_S = C('#4a2a2c'), FACE_S2 = C('#5c3434');
  const XW_W = C('#ecebf2'), XW_D = C('#4e4a62');
  const voidColor = (x, y, m) => {
    const lx = x & 15, ly = y & 15;
    let d = 99;
    if (m & 1) d = Math.min(d, ly); if (m & 2) d = Math.min(d, 15 - ly);
    if (m & 4) d = Math.min(d, lx); if (m & 8) d = Math.min(d, 15 - lx);
    if (m & 16) d = Math.min(d, Math.max(lx, ly)); if (m & 32) d = Math.min(d, Math.max(15 - lx, ly));
    if (m & 64) d = Math.min(d, Math.max(lx, 15 - ly)); if (m & 128) d = Math.min(d, Math.max(15 - lx, 15 - ly));
    if (d === 0) return LIP;
    if (d === 1) return LIP2;
    const h = hash2(x, y, 26);
    return h < 0.06 ? SLATE2 : h > 0.95 ? SLATE3 : SLATE;
  };
  // classification with domain warp on soft/soft borders
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const base = at(Math.floor(x / TS), Math.floor(y / TS));
    const d0 = DEF[base];
    let c = base;
    if (d0 && d0.soft) {
      const dx = (lk(WX, x, y) - 0.5) * 10, dy = (lk(WY, x, y) - 0.5) * 10;
      const w = at(Math.floor((x + dx) / TS), Math.floor((y + dy) / TS));
      if (DEF[w] && DEF[w].soft) c = w;
    }
    cls[y * W + x] = c;
  }
  const canvas = makeCanvas(W, H);
  const g = canvas.getContext('2d');
  const img = g.createImageData(W, H);
  const out = new Uint32Array(img.data.buffer);
  const get = (x, y) => (x < 0 || y < 0 || x >= W || y >= H) ? 255 : cls[y * W + x];
  const SHORE_DARK = C('#3a6f8e'), FOAM = C('#c8ecfa'), FOAM2 = C('#9ad0f4');
  const CSHORE = C('#0c1622'), CFOAM = C('#4a6a82'), CFOAM2 = C('#30506a');
  const BANK = C('#4c8a40'), CURB = C('#e6e2ec');
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const id = cls[y * W + x];
    const tk = (y >> 4) * tw + (x >> 4);
    if (id === T.VOID) { const m = vmask[tk]; out[y * W + x] = m ? voidColor(x, y, m) : DEF[T.VOID].color(x, y); continue; }
    if (id === T.BRICK && face[tk] && grid[tk] === T.BRICK) {
      const ly = y & 15, row = ly >> 2, off = (row & 1) * 4;
      out[y * W + x] = ly >= 14 ? (ly === 15 ? FACE_S : FACE_S2) : ((ly & 3) === 0 || ((x + off) & 7) === 0) ? FACE_M : (hash2((x + off) >> 3, y >> 2, 27) < 0.5 ? FACE_A : FACE_B);
      continue;
    }
    if (id === T.CROSSWALK && xwalkY[tk] && grid[tk] === T.CROSSWALK) { out[y * W + x] = ((y >> 2) & 1) ? XW_W : XW_D; continue; }
    const did = darkWater && id === T.WATER ? T.CAVEWATER : darkWater && id === T.DEEP ? T.CAVEDEEP : id;
    const d = DEF[did] || DEF[T.GRASS];
    let col = d.color(x, y);
    // neighbours
    const up = get(x, y - 1), dn = get(x, y + 1), lf = get(x - 1, y), rt = get(x + 1, y);
    const diff = (n) => n !== 255 && n !== id;
    if (d.water) {
      // foam where water meets land (top edge looks like a bank shadow)
      const up2 = get(x, y - 2), up3 = get(x, y - 3);
      const SD = d.dark ? CSHORE : SHORE_DARK, F1 = d.dark ? CFOAM : FOAM, F2 = d.dark ? CFOAM2 : FOAM2;
      if (diff(up) && !DEF[up]?.water) col = SD;
      else if ((diff(up2) && !DEF[up2]?.water) || (diff(up3) && !DEF[up3]?.water)) col = ((x + y) & 1) ? SD : col;
      else if ((diff(lf) && !DEF[lf]?.water) || (diff(rt) && !DEF[rt]?.water) || (diff(dn) && !DEF[dn]?.water)) col = F1;
      else if (((diff(get(x - 2, y)) && !DEF[get(x - 2, y)]?.water) || (diff(get(x + 2, y)) && !DEF[get(x + 2, y)]?.water) || (diff(get(x, y + 2)) && !DEF[get(x, y + 2)]?.water))) col = F2;
    } else if (d.soft) {
      // grass-like terrain bordering higher-priority soft terrain gets an edge
      for (const n of [up, dn, lf, rt]) {
        if (!diff(n)) continue;
        const nd = DEF[n];
        if (!nd) continue;
        if (nd.water && n !== 255) { if (n === dn) col = BANK; }
        else if (d.edge && nd.prio < d.prio) { col = C(d.edge); break; }
      }
    } else {
      // hard terrain: 1px edge line where it meets anything different
      if (d.edge && (diff(up) || diff(lf) || diff(rt))) col = C(d.edge);
      if (id === T.SIDEWALK && (DEF[dn] && dn === T.ROAD)) col = CURB;
      if (id === T.SIDEWALK && (DEF[up] && up === T.ROAD)) col = C('#8e889c');
    }
    // drop shadow under hard edges onto road/soft below
    if (up !== 255 && up !== id && (up === T.SIDEWALK) && id === T.ROAD) col = C('#3a364c');
    out[y * W + x] = col;
  }
  g.putImageData(img, 0, 0);
  return { canvas, cls, W, H };
}
