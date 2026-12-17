// Park Friends content validator — analysis helpers (no DOM).
// Owned by the QA agent. Pure functions over built maps / registries / source text.
import { rebuildCollision, CELL } from '../src/world/map.js';

// ------------------------------------------------------------------ stack -> source file
export function stackChain(stack = '', n = 8) {
  const out = [];
  for (const line of String(stack).split('\n')) { const m = line.match(/\/src\/([^\s)?#]+?\.js)(?:\?[^\s):]*)?:(\d+):\d+/); if (m) out.push(`${m[1]}:${m[2]}`); if (out.length >= n) break; }
  return out.join(' ← ');
}
export function srcFromStack(stack = '', pref = null) {
  for (const line of String(stack).split('\n')) {
    const m = line.match(/\/src\/([^\s)?#]+?\.js)(?:\?[^\s):]*)?:(\d+):\d+/);
    if (!m) continue;
    const f = m[1];
    if (f === 'world/map.js' || f === 'game/data/registry.js') continue;
    if (pref && !pref.test(f)) continue;
    return `${f}:${m[2]}`;
  }
  return null;
}
export const fileOf = src => (src ? src.replace(/:\d+$/, '') : 'unknown');

// ------------------------------------------------------------------ collision variants
// optimistic: props with a `when` are treated as gone (they can be hidden by story state)
// pessimistic: every prop is solid (what rebuildCollision(map) without state does)
export function collisionVariant(map, optimistic) {
  const m2 = { pw: map.pw, ph: map.ph, w: map.w, h: map.h, grid: map.grid, solids: map.solids,
    props: optimistic ? map.props.filter(p => !p.when) : map.props };
  rebuildCollision(m2);
  return m2;
}

// Position lattice at 2px. A position (x,y) = (2i, 2j) is FREE when the player's box
// (hw 5, hh 5, feet at y) is not blocked — exactly matches boxBlocked() on the 4px grid.
export const STEP = 2;
export class Walk {
  constructor(map, colMap, npcBlocks = []) {
    this.map = map;
    const cw = colMap.cw, ch = colMap.ch, col = colMap.col;
    this.cw = cw; this.ch = ch;
    const S = new Int32Array((cw + 1) * (ch + 1));
    for (let j = 0; j < ch; j++) {
      let row = 0;
      for (let i = 0; i < cw; i++) { row += col[j * cw + i]; S[(j + 1) * (cw + 1) + i + 1] = S[j * (cw + 1) + i + 1] + row; }
    }
    const nx = Math.floor(map.pw / STEP) + 1, ny = Math.floor(map.ph / STEP) + 1;
    this.nx = nx; this.ny = ny;
    const free = new Uint8Array(nx * ny);
    for (let j = 0; j < ny; j++) {
      const y = j * STEP;
      const cy0 = Math.floor((y - 5) / CELL), cy1 = Math.floor(y / CELL);
      if (cy0 < 0 || cy1 >= ch) continue;
      for (let i = 0; i < nx; i++) {
        const x = i * STEP;
        const cx0 = Math.floor((x - 5) / CELL), cx1 = Math.floor((x + 5) / CELL);
        if (cx0 < 0 || cx1 >= cw) continue;
        const s = S[(cy1 + 1) * (cw + 1) + cx1 + 1] - S[cy0 * (cw + 1) + cx1 + 1] - S[(cy1 + 1) * (cw + 1) + cx0] + S[cy0 * (cw + 1) + cx0];
        if (s === 0) free[j * nx + i] = 1;
      }
    }
    // static NPCs block the player: |n.x-x|<11 && |n.y-y|<7
    for (const n of npcBlocks) {
      for (let j = Math.max(0, Math.ceil((n.y - 7) / STEP)); j <= Math.min(ny - 1, Math.floor((n.y + 7) / STEP)); j++)
        for (let i = Math.max(0, Math.ceil((n.x - 11) / STEP)); i <= Math.min(nx - 1, Math.floor((n.x + 11) / STEP)); i++)
          if (Math.abs(n.x - i * STEP) < 11 && Math.abs(n.y - j * STEP) < 7) free[j * nx + i] = 0;
    }
    this.free = free;
  }
  idx(x, y) { const i = Math.round(x / STEP), j = Math.round(y / STEP); if (i < 0 || j < 0 || i >= this.nx || j >= this.ny) return -1; return j * this.nx + i; }
  isFree(x, y) { const k = this.idx(x, y); return k >= 0 && this.free[k] === 1; }
  // nearest free lattice point to (x,y) within r px (spawns land on exact floats)
  snap(x, y, r = 2) {
    let best = -1, bd = 1e9;
    for (let j = Math.floor((y - r) / STEP); j <= Math.ceil((y + r) / STEP); j++)
      for (let i = Math.floor((x - r) / STEP); i <= Math.ceil((x + r) / STEP); i++) {
        if (i < 0 || j < 0 || i >= this.nx || j >= this.ny) continue;
        const k = j * this.nx + i; if (!this.free[k]) continue;
        const d = Math.hypot(i * STEP - x, j * STEP - y); if (d < bd) { bd = d; best = k; }
      }
    return best;
  }
  flood(seeds) {
    const { nx, ny, free } = this;
    const seen = new Uint8Array(nx * ny);
    const q = new Int32Array(nx * ny);
    let h = 0, t = 0;
    for (const s of seeds) if (s >= 0 && free[s] && !seen[s]) { seen[s] = 1; q[t++] = s; }
    while (h < t) {
      const k = q[h++], i = k % nx;
      if (i > 0 && free[k - 1] && !seen[k - 1]) { seen[k - 1] = 1; q[t++] = k - 1; }
      if (i < nx - 1 && free[k + 1] && !seen[k + 1]) { seen[k + 1] = 1; q[t++] = k + 1; }
      if (k >= nx && free[k - nx] && !seen[k - nx]) { seen[k - nx] = 1; q[t++] = k - nx; }
      if (k + nx < nx * ny && free[k + nx] && !seen[k + nx]) { seen[k + nx] = 1; q[t++] = k + nx; }
    }
    seen.count = t;
    return seen;
  }
  // any reached lattice point with predicate inside px rect
  anyIn(seen, x0, y0, x1, y1, pred) {
    for (let j = Math.max(0, Math.ceil(y0 / STEP)); j <= Math.min(this.ny - 1, Math.floor(y1 / STEP)); j++)
      for (let i = Math.max(0, Math.ceil(x0 / STEP)); i <= Math.min(this.nx - 1, Math.floor(x1 / STEP)); i++)
        if (seen[j * this.nx + i] && (!pred || pred(i * STEP, j * STEP))) return true;
    return false;
  }
  reachWarp(seen, w) { return this.anyIn(seen, w.x, w.y, w.x + w.w, w.y + w.h); }
  reachRect(seen, r) { return this.anyIn(seen, r.x, r.y, r.x + r.w, r.y + r.h); }
  // can the player stand somewhere and press A on npc n (overworld.interact geometry)
  reachTalk(seen, n) {
    const solid = n.solid !== false;
    for (const [fx, fy] of [[0, 1], [0, -1], [-1, 0], [1, 0]]) {
      const cx = n.x - 12 * fx, cy = n.y - 12 * fy;
      if (this.anyIn(seen, cx - 15, cy - 15, cx + 15, cy + 15, (x, y) =>
        Math.hypot(n.x - (x + 12 * fx), n.y - (y + 12 * fy)) < 15 && !(solid && Math.abs(n.x - x) < 11 && Math.abs(n.y - y) < 7))) return true;
    }
    return false;
  }
  reachCheck(seen, c) {
    for (const [fx, fy] of [[0, 1], [0, -1], [-1, 0], [1, 0]]) {
      if (this.anyIn(seen, c.x - 20, c.y - 20, c.x + c.w + 20, c.y + c.h + 20, (x, y) => {
        const px = x + fx * 12, py = y - 3 + fy * 12;
        return px >= c.x - 2 && px <= c.x + c.w + 2 && py >= c.y - 2 && py <= c.y + c.h + 2;
      })) return true;
    }
    return false;
  }
}

// ------------------------------------------------------------------ absorbing stub (never throws)
const absorbTarget = function () {};
export const ABSORB = new Proxy(absorbTarget, {
  get(t, k) {
    if (k === Symbol.toPrimitive) return () => 0;
    if (k === 'then') return undefined;
    if (k === Symbol.iterator) return function* () {};
    if (k === 'x' || k === 'y' || k === 'tx' || k === 'ty' || k === 'length') return 0;
    if (k === 'dir') return 'down';
    if (k === 'exists') return true;
    return ABSORB;
  },
  apply() { return ABSORB; },
  set() { return true; },
  has() { return true; },
});

// ------------------------------------------------------------------ text checks
export function badText(s) {
  if (typeof s !== 'string') return 'non-string text (' + (s === null ? 'null' : typeof s) + ')';
  if (/\bundefined\b|\bNaN\b|\[object Object\]|\bnull\b(?! *pointer)/.test(s)) {
    const m = s.match(/.{0,25}(undefined|NaN|\[object Object\]|\bnull\b).{0,25}/);
    return 'text contains "' + (m ? m[1] : '?') + '": "…' + (m ? m[0] : s.slice(0, 50)) + '…"';
  }
  if (!s.trim()) return 'empty text';
  return null;
}

// ------------------------------------------------------------------ static source scan
export function lineAt(text, idx) { let n = 1; for (let i = 0; i < idx && i < text.length; i++) if (text.charCodeAt(i) === 10) n++; return n; }

// strip // comments and /* */ comments while keeping string contents + line numbers
export function stripComments(src) {
  let out = '', i = 0, n = src.length, str = null;
  while (i < n) {
    const c = src[i], d = src[i + 1];
    if (str) {
      out += c;
      if (c === '\\') { out += d ?? ''; i += 2; continue; }
      if (c === str) str = null;
      i++; continue;
    }
    if (c === '"' || c === "'" || c === '`') { str = c; out += c; i++; continue; }
    if (c === '/' && d === '/') { while (i < n && src[i] !== '\n') i++; continue; }
    if (c === '/' && d === '*') { i += 2; while (i < n && !(src[i] === '*' && src[i + 1] === '/')) { if (src[i] === '\n') out += '\n'; i++; } i += 2; continue; }
    out += c; i++;
  }
  return out;
}

const Q = `['"\`]`;
const ID = `([^'"\`$\\n]+)`;
export function scanSource(file, rawText) {
  const text = stripComments(rawText);
  const uses = []; // {kind, id, id2?, line}
  const add = (kind, re, f) => { for (const m of text.matchAll(re)) { const r = f(m); if (r) uses.push({ kind, line: lineAt(text, m.index), file, ...r }); } };
  const P = `(?:\\bg|\\bapi|\\bG)`;
  const S = `(?:\\bg|\\bapi|\\bs|\\bst|\\bstate|game\\.state|\\bG)`;
  add('item', new RegExp(`${S}\\.(give|has|take|count)\\(\\s*${Q}${ID}${Q}`, 'g'), m => ({ id: m[2], verb: m[1] }));
  add('battle', new RegExp(`${P}\\.battle\\(\\s*${Q}${ID}${Q}`, 'g'), m => ({ id: m[1] }));
  add('battleArr', new RegExp(`${P}\\.battle\\(\\s*\\[([^\\]]*)\\]`, 'g'), m => ({ ids: [...m[1].matchAll(/['"`]([^'"`]+)['"`]/g)].map(x => x[1]) }));
  add('warp', new RegExp(`${P}\\.warp\\(\\s*${Q}${ID}${Q}\\s*(?:,\\s*(?:${Q}${ID}${Q}|(-?[\\d.]+)\\s*,\\s*(-?[\\d.]+)))?`, 'g'), m => ({ id: m[1], spawn: m[2], tx: m[3] !== undefined ? +m[3] : undefined, ty: m[4] !== undefined ? +m[4] : undefined }));
  add('shop', new RegExp(`${P}\\.shop\\(\\s*${Q}${ID}${Q}`, 'g'), m => ({ id: m[1] }));
  add('music', new RegExp(`${P}\\.music\\(\\s*${Q}${ID}${Q}`, 'g'), m => ({ id: m[1] }));
  add('mapMusic', new RegExp(`\\bmusic\\s*:\\s*${Q}([a-z][a-z0-9_]*)${Q}`, 'g'), m => ({ id: m[1] }));
  add('join', new RegExp(`${P}\\.join\\(\\s*${Q}${ID}${Q}`, 'g'), m => ({ id: m[1] }));
  add('learn', new RegExp(`${P}\\.learn\\(\\s*${Q}${ID}${Q}\\s*,\\s*${Q}${ID}${Q}`, 'g'), m => ({ id: m[1], id2: m[2] }));
  add('sfx', new RegExp(`${P}\\.sfx\\(\\s*${Q}${ID}${Q}`, 'g'), m => ({ id: m[1] }));
  add('set', new RegExp(`\\.set\\(\\s*${Q}${ID}${Q}(?!\\s*\\+)`, 'g'), m => ({ id: m[1] }));
  add('setPrefix', new RegExp(`\\.set\\(\\s*${Q}${ID}${Q}\\s*\\+`, 'g'), m => ({ id: m[1] }));
  add('set', new RegExp(`\\bonce\\s*:\\s*${Q}${ID}${Q}`, 'g'), m => ({ id: m[1] }));
  add('set', new RegExp(`flags\\[\\s*${Q}${ID}${Q}\\s*\\]\\s*=(?!=)`, 'g'), m => ({ id: m[1] }));
  add('setDyn', new RegExp(`\\.set\\(\\s*\`[^\`]*\\$\\{`, 'g'), m => ({ id: m[0] }));
  add('flag', new RegExp(`\\.flag\\(\\s*${Q}${ID}${Q}(?!\\s*\\+)`, 'g'), m => ({ id: m[1] }));
  add('flag', new RegExp(`flags\\[\\s*${Q}${ID}${Q}\\s*\\](?!\\s*=[^=])`, 'g'), m => ({ id: m[1] }));
  add('present', /\.present\(\s*[^,()]+,\s*[^,()]+,\s*['"`]([^'"`]+)['"`]\s*,\s*['"`]([^'"`]+)['"`]/g, m => ({ id: m[1], flag: m[2] }));
  add('enemyArt', new RegExp(`\\benemyArt\\s*:\\s*${Q}${ID}${Q}`, 'g'), m => ({ id: m[1] }));
  add('party', new RegExp(`\\bparty\\s*:\\s*${Q}${ID}${Q}`, 'g'), m => ({ id: m[1] }));
  add('mEnemy', new RegExp(`\\bm\\.enemy\\(\\s*${Q}${ID}${Q}`, 'g'), m => ({ id: m[1] }));
  add('prop', new RegExp(`\\bm\\.prop\\(\\s*${Q}${ID}${Q}`, 'g'), m => ({ id: m[1], guarded: false }));
  add('prop', new RegExp(`\\bP\\(\\s*m\\s*,\\s*${Q}${ID}${Q}`, 'g'), m => ({ id: m[1], guarded: true }));
  add('defineMap', new RegExp(`defineMap\\(\\s*${Q}${ID}${Q}`, 'g'), m => ({ id: m[1] }));
  add('extendMap', new RegExp(`extendMap\\(\\s*${Q}${ID}${Q}`, 'g'), m => ({ id: m[1] }));
  return uses;
}

// ------------------------------------------------------------------ misc
export function editDist(a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++)
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length][b.length];
}
export function suggest(id, pool, max = 3) {
  const out = [];
  for (const p of pool) { const d = editDist(id, p); if (d <= Math.max(2, Math.floor(id.length / 4)) || (p.endsWith('.' + id.split('.').pop()) && id.includes('.'))) out.push([d, p]); }
  return out.sort((a, b) => a[0] - b[0]).slice(0, max).map(x => x[1]);
}
export const isGen = f => typeof f === 'function' && f.constructor && f.constructor.name === 'GeneratorFunction';
export const tileOf = (px, py) => `(${Math.floor(px / 16)},${Math.floor(py / 16)})`;
