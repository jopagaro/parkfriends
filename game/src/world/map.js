// Map definitions (builder API) -> runtime MapData.
// Coordinates passed to the builder are TILES; everything stored is PIXELS.
import { T, TS, isSolidTerrain, renderGround } from '../art/terrain.js';
import { prop as getProp } from '../art/props.js';

export const MAPS = {};
export const CELL = 4;                       // collision grid resolution (px)

// Other content files can add to a map without owning it: extendMap('park', m => { m.npc(...) })
export const MAP_HOOKS = {};
export function extendMap(id, fn) { (MAP_HOOKS[id] ||= []).push(fn); }

export function defineMap(id, def) {
  if (MAPS[id]) console.warn('defineMap: redefining', id);
  MAPS[id] = { id, ...def };
}

class Builder {
  constructor(def) {
    this.def = def;
    this.w = def.w; this.h = def.h;
    this.grid = new Uint8Array(def.w * def.h).fill(def.ground ?? T.GRASS);
    this.props = []; this.solids = []; this.npcs = []; this.checks = [];
    this.triggers = []; this.warps = []; this.enemies = []; this.spawnZones = [];
    this.spawnPoints = {}; this.enterScripts = []; this.startPos = null;
    this.lights = [];
  }
  // ---- terrain
  inb(x, y) { return x >= 0 && y >= 0 && x < this.w && y < this.h; }
  set(t, x, y) { if (this.inb(x, y)) this.grid[y * this.w + x] = t; }
  get(x, y) { return this.inb(x, y) ? this.grid[y * this.w + x] : -1; }
  fill(t) { this.grid.fill(t); }
  rect(t, x, y, w, h) { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) this.set(t, i, j); }
  ellipse(t, cx, cy, rx, ry) {
    for (let j = Math.floor(cy - ry); j <= Math.ceil(cy + ry); j++)
      for (let i = Math.floor(cx - rx); i <= Math.ceil(cx + rx); i++) {
        const dx = (i + 0.5 - cx) / rx, dy = (j + 0.5 - cy) / ry;
        if (dx * dx + dy * dy <= 1) this.set(t, i, j);
      }
  }
  path(t, pts, width = 2) {
    const r = width / 2;
    for (let k = 0; k < pts.length - 1; k++) {
      const [ax, ay] = pts[k], [bx, by] = pts[k + 1];
      const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) * 2));
      for (let s = 0; s <= n; s++) {
        const x = ax + (bx - ax) * s / n, y = ay + (by - ay) * s / n;
        for (let j = Math.floor(y - r); j <= Math.ceil(y + r); j++)
          for (let i = Math.floor(x - r); i <= Math.ceil(x + r); i++)
            if ((i + 0.5 - x - 0.5) ** 2 + (j + 0.5 - y - 0.5) ** 2 <= r * r + 0.25) this.set(t, i, j);
      }
    }
  }
  // ---- props: anchor = bottom-centre of tile (x,y); opts.dx/dy nudge in px
  prop(name, x, y, opts = {}) {
    const { dx = 0, dy = 0, when, solid = true, ...look } = opts;
    const p = getProp(name, look);
    const h = { name, p, x: x * TS + TS / 2 + dx, y: y * TS + TS + dy, when, solid, hidden: false, t: Math.random() * 10 };
    this.props.push(h);
    return h;
  }
  solid(x, y, w = 1, h = 1) { this.solids.push([x * TS, y * TS, w * TS, h * TS]); }
  solidPx(x, y, w, h) { this.solids.push([x, y, w, h]); }
  // ---- actors & interaction
  npc(id, x, y, o = {}) {
    const n = { id, x: x * TS + TS / 2, y: y * TS + TS - 2, dir: o.dir || 'down', ...o };
    this.npcs.push(n);
    return n;
  }
  check(x, y, script, o = {}) { this.checks.push({ x: x * TS, y: y * TS, w: (o.w || 1) * TS, h: (o.h || 1) * TS, script, when: o.when, hint: o.hint }); }
  trigger(x, y, w, h, script, o = {}) { this.triggers.push({ x: x * TS, y: y * TS, w: w * TS, h: h * TS, script, once: o.once, when: o.when }); }
  // warp(x,y,w,h, toMap, spawnName [, unused]) OR warp(x,y,w,h, toMap, toX, toY, dir)
  warp(x, y, w, h, to, a, b, dir) {
    this.warps.push({ x: x * TS, y: y * TS, w: w * TS, h: h * TS, to, spawn: typeof a === 'string' ? a : null, tx: a, ty: b, dir, when: null });
    return this.warps[this.warps.length - 1];
  }
  door(handle, to, a, b, dir) {
    let x, y, w;
    if (handle && handle.p) {
      const d = handle.p.door || { x: 0, w: 16 };
      x = handle.x + d.x - d.w / 2; y = handle.y - 4; w = d.w;   // rect reaches 8px below the anchor: feet stop ~5px below a collider that ends at it
    } else throw new Error('door() needs a prop handle');
    const wp = { x, y, w, h: 12, to, spawn: typeof a === 'string' ? a : null, tx: a, ty: b, dir, door: true };
    this.warps.push(wp);
    return wp;
  }
  spawn(name, x, y, dir = 'down') { this.spawnPoints[name] = { x: x * TS + TS / 2, y: y * TS + TS - 2, dir }; }
  start(x, y, dir = 'down') { this.startPos = { x: x * TS + TS / 2, y: y * TS + TS - 2, dir }; this.spawnPoints.start ??= this.startPos; }
  enemy(id, x, y, o = {}) { this.enemies.push({ id, x: x * TS + TS / 2, y: y * TS + TS - 2, wander: o.wander ?? 4, when: o.when, once: o.once, chase: o.chase !== false, encounter: o.encounter }); }
  spawns(zones, table, count = 3) { this.spawnZones.push({ zones: zones.map(z => ({ x: z.x * TS, y: z.y * TS, w: z.w * TS, h: z.h * TS })), table, count }); }
  phone(x, y) { return this.npc('_phone' + x + '_' + y, x, y, { prop: 'phone', kind: 'phone' }); }
  bench(x, y) { const h = this.prop('bench', x, y); this.check(x, y, null, { w: 1 }); this.checks[this.checks.length - 1].kind = 'bench'; return h; }
  present(x, y, item, flag) { return this.npc('_present_' + flag, x, y, { kind: 'present', item, flag }); }
  onEnter(script) { this.enterScripts.push(script); }
  light(x, y, r = 40, color = '#ffd890') { this.lights.push({ x: x * TS + TS / 2, y: y * TS + TS / 2, r, color }); }
}

export function buildMap(id) {
  const def = MAPS[id];
  if (!def) throw new Error('unknown map ' + id);
  const b = new Builder(def);
  def.build?.(b);
  for (const h of MAP_HOOKS[id] || []) { try { h(b); } catch (e) { console.error('extendMap hook failed', id, e); } }
  const map = {
    id, def, name: def.name || id, w: b.w, h: b.h, pw: b.w * TS, ph: b.h * TS,
    grid: b.grid, props: b.props, solids: b.solids, npcs: b.npcs, checks: b.checks, triggers: b.triggers,
    warps: b.warps, enemies: b.enemies, spawnZones: b.spawnZones, spawnPoints: b.spawnPoints,
    enterScripts: b.enterScripts, start: b.startPos || { x: b.w * TS / 2, y: b.h * TS / 2, dir: 'down' },
    music: def.music, dark: def.dark || 0, lights: b.lights, tint: def.tint,
  };
  // ground render (cached per map def; keyed by a hash of the terrain grid so conditional builds re-render)
  // tiles whose centre is inside an m.solid() rect (the renderer draws wall faces on solid BRICK)
  const smask = new Uint8Array(b.w * b.h);
  for (const [sx, sy, sw, sh] of b.solids) {
    const x0 = Math.max(0, Math.ceil(sx / TS - 0.5)), y0 = Math.max(0, Math.ceil(sy / TS - 0.5));
    const x1 = Math.min(b.w, Math.ceil((sx + sw) / TS - 0.5)), y1 = Math.min(b.h, Math.ceil((sy + sh) / TS - 0.5));
    for (let j = y0; j < y1; j++) for (let i = x0; i < x1; i++) smask[j * b.w + i] = 1;
  }
  const gopts = { dark: def.dark || 0, solid: smask };
  const key = gridHash(b.grid) + '/' + gridHash(smask) + '/' + (gopts.dark >= 0.3 ? 'd' : 'l');
  if (!def._ground || def._groundKey !== key) {
    def._ground = buildGround(b.grid, b.w, b.h, gopts);
    def._groundKey = key;
  }
  map.ground = def._ground;
  indexProps(map);
  rebuildCollision(map);
  return map;
}

function gridHash(grid) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < grid.length; i++) h = Math.imul(h ^ grid[i], 16777619) >>> 0;
  return h + ':' + grid.length;
}

// Ground canvas. Browsers cap canvas AREA (Safari ~16.7M px), so huge maps are rendered as
// CHUNK x CHUNK-tile canvases. Each chunk renders with an 8-tile margin (128px = the terrain noise
// period, so patterns line up across seams) and keeps only its interior.
export const GROUND_MAX_PX = 16_000_000;
const CHUNK = 128, MARGIN = 8;
function buildGround(grid, w, h, opts = {}) {
  if (w * TS * h * TS <= GROUND_MAX_PX) return renderGround(grid, w, h, opts);
  const chunks = [];
  for (let cy = 0; cy < h; cy += CHUNK) for (let cx = 0; cx < w; cx += CHUNK) {
    const x0 = Math.max(0, cx - MARGIN), y0 = Math.max(0, cy - MARGIN);
    const x1 = Math.min(w, cx + CHUNK + MARGIN), y1 = Math.min(h, cy + CHUNK + MARGIN);
    const sw = x1 - x0, sh = y1 - y0, sub = new Uint8Array(sw * sh), subS = new Uint8Array(sw * sh);
    for (let j = 0; j < sh; j++) {
      sub.set(grid.subarray((y0 + j) * w + x0, (y0 + j) * w + x1), j * sw);
      if (opts.solid) subS.set(opts.solid.subarray((y0 + j) * w + x0, (y0 + j) * w + x1), j * sw);
    }
    const r = renderGround(sub, sw, sh, { ...opts, solid: subS });
    const cw = Math.min(CHUNK, w - cx), ch = Math.min(CHUNK, h - cy);
    const c = document.createElement('canvas'); c.width = cw * TS; c.height = ch * TS;
    c.getContext('2d').drawImage(r.canvas, (cx - x0) * TS, (cy - y0) * TS, cw * TS, ch * TS, 0, 0, cw * TS, ch * TS);
    chunks.push({ x: cx * TS, y: cy * TS, w: cw * TS, h: ch * TS, canvas: c });
  }
  return { canvas: null, chunks, W: w * TS, H: h * TS };
}

// Bucketed spatial index for props (by ground anchor, 128px cells). Queries expand by the largest
// prop's extent so tall/wide props whose anchor is off-screen still draw.
const BUCKET = 128;
export function indexProps(map) {
  const bw = Math.ceil(map.pw / BUCKET) + 1, bh = Math.ceil(map.ph / BUCKET) + 1;
  const cells = new Array(bw * bh);
  let ext = 32;
  for (const p of map.props) {
    const f = p.p.frames[0];
    ext = Math.max(ext, f.width, f.height, Math.abs(p.p.ax || 0), Math.abs(p.p.ay || 0));
    const i = Math.max(0, Math.min(bw - 1, Math.floor(p.x / BUCKET))), j = Math.max(0, Math.min(bh - 1, Math.floor(p.y / BUCKET)));
    (cells[j * bw + i] ||= []).push(p);
  }
  map.propIndex = { bw, bh, cells, ext };
}
// visit every prop whose anchor bucket could overlap the view (cheap; caller does the exact cull)
export function propsInView(map, cx, cy, W, H, fn) {
  const ix = map.propIndex;
  if (!ix) { for (const p of map.props) fn(p); return; }
  const i0 = Math.max(0, Math.floor((cx - ix.ext) / BUCKET)), i1 = Math.min(ix.bw - 1, Math.floor((cx + W + ix.ext) / BUCKET));
  const j0 = Math.max(0, Math.floor((cy - 8) / BUCKET)), j1 = Math.min(ix.bh - 1, Math.floor((cy + H + ix.ext) / BUCKET));
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
    const c = ix.cells[j * ix.bw + i];
    if (c) for (let k = 0; k < c.length; k++) fn(c[k]);
  }
}

// static collision grid: 1 = solid. Rebuilt when props are hidden/shown.
export function rebuildCollision(map, state) {
  const cw = Math.ceil(map.pw / CELL), ch = Math.ceil(map.ph / CELL);
  const c = new Uint8Array(cw * ch);
  for (let ty = 0; ty < map.h; ty++) for (let tx = 0; tx < map.w; tx++) {
    if (!isSolidTerrain(map.grid[ty * map.w + tx])) continue;
    for (let j = 0; j < TS / CELL; j++) for (let i = 0; i < TS / CELL; i++) c[(ty * 4 + j) * cw + tx * 4 + i] = 1;
  }
  const mark = (x, y, w, h) => {
    const x0 = Math.max(0, Math.floor(x / CELL)), y0 = Math.max(0, Math.floor(y / CELL));
    const x1 = Math.min(cw, Math.ceil((x + w) / CELL)), y1 = Math.min(ch, Math.ceil((y + h) / CELL));
    for (let j = y0; j < y1; j++) for (let i = x0; i < x1; i++) c[j * cw + i] = 1;
  };
  for (const p of map.props) {
    if (p.hidden || !p.solid || (!p.p.col && !p.p.cols)) continue;
    if (p.when && state && !p.when(state)) continue;
    if (p.p.col) { const [x, y, w, h] = p.p.col; mark(p.x + x, p.y + y, w, h); }
    if (p.p.cols) for (const [x, y, w, h] of p.p.cols) mark(p.x + x, p.y + y, w, h);   // multi-collider props
  }
  for (const s of map.solids) mark(...s);
  map.col = c; map.cw = cw; map.ch = ch;
}

export function solidAt(map, px, py) {
  const i = Math.floor(px / CELL), j = Math.floor(py / CELL);
  if (i < 0 || j < 0 || i >= map.cw || j >= map.ch) return true;
  return map.col[j * map.cw + i] === 1;
}
// is the box (centre-x, feet-y, half-width, height) blocked?
export function boxBlocked(map, x, y, hw = 5, hh = 5) {
  for (let yy = y - hh; yy <= y; yy += 2) for (let xx = x - hw; xx <= x + hw; xx += 2) if (solidAt(map, xx, yy)) return true;
  return solidAt(map, x + hw, y) || solidAt(map, x - hw, y) || solidAt(map, x + hw, y - hh) || solidAt(map, x - hw, y - hh);
}
