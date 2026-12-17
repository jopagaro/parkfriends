// Pixel-art drawing toolkit. Everything is drawn into integer pixel buffers
// (no anti-aliasing) and turned into canvases once, then blitted.

const colorCache = new Map();
// '#rrggbb' or '#rrggbbaa' -> packed ABGR uint32 (little endian ImageData)
export function rgba(hex) {
  let v = colorCache.get(hex);
  if (v !== undefined) return v;
  let h = hex.replace('#', '');
  if (h.length === 3) h = h.split('').map(c => c + c).join('');
  const r = parseInt(h.slice(0, 2), 16), g = parseInt(h.slice(2, 4), 16), b = parseInt(h.slice(4, 6), 16);
  const a = h.length >= 8 ? parseInt(h.slice(6, 8), 16) : 255;
  v = ((a << 24) | (b << 16) | (g << 8) | r) >>> 0;
  colorCache.set(hex, v);
  return v;
}
export function unpack(c) { return [c & 255, (c >>> 8) & 255, (c >>> 16) & 255, c >>> 24]; }
export function pack(r, g, b, a = 255) { return ((a << 24) | (b << 16) | (g << 8) | r) >>> 0; }
export function hexOf(c) { const [r, g, b] = unpack(c); return '#' + [r, g, b].map(v => v.toString(16).padStart(2, '0')).join(''); }

// Mix two hex colors (t=0 -> a)
export function mix(a, b, t) {
  const A = unpack(rgba(a)), B = unpack(rgba(b));
  const r = Math.round(A[0] + (B[0] - A[0]) * t), g = Math.round(A[1] + (B[1] - A[1]) * t), bl = Math.round(A[2] + (B[2] - A[2]) * t);
  return '#' + [r, g, bl].map(v => v.toString(16).padStart(2, '0')).join('');
}
export const darken = (c, t) => mix(c, '#1a1030', t);
export const lighten = (c, t) => mix(c, '#fffbe8', t);

// 4x4 Bayer matrix for ordered dithering
export const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => (v + 0.5) / 16);
export const bayer = (x, y) => BAYER[(y & 3) * 4 + (x & 3)];

export function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, w); c.height = Math.max(1, h);
  const g = c.getContext('2d');
  g.imageSmoothingEnabled = false;
  return c;
}

// ---------------------------------------------------------------- PixelCanvas
export class PixelCanvas {
  constructor(w, h) {
    this.w = w; this.h = h;
    this.data = new Uint32Array(w * h);
    this.tag = new Uint8Array(w * h); // part ids, for internal edge lines
  }
  inb(x, y) { return x >= 0 && y >= 0 && x < this.w && y < this.h; }
  get(x, y) { return this.inb(x, y) ? this.data[y * this.w + x] : 0; }
  set(x, y, c, tag = 0) {
    x |= 0; y |= 0;
    if (!this.inb(x, y)) return;
    const v = typeof c === 'string' ? rgba(c) : c;
    if ((v >>> 24) === 0) return;
    this.data[y * this.w + x] = v;
    if (tag) this.tag[y * this.w + x] = tag;
  }
  clear(x, y) { if (this.inb(x, y)) { this.data[y * this.w + x] = 0; this.tag[y * this.w + x] = 0; } }
  opaque(x, y) { return this.inb(x, y) && (this.data[y * this.w + x] >>> 24) > 0; }

  rect(x, y, w, h, c) {
    const v = rgba(c);
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) this.set(i, j, v);
  }
  hline(x0, x1, y, c) { const v = rgba(c); for (let i = Math.min(x0, x1); i <= Math.max(x0, x1); i++) this.set(i, y, v); }
  vline(x, y0, y1, c) { const v = rgba(c); for (let j = Math.min(y0, y1); j <= Math.max(y0, y1); j++) this.set(x, j, v); }
  line(x0, y0, x1, y1, c) {
    const v = rgba(c);
    x0 |= 0; y0 |= 0; x1 |= 0; y1 |= 0;
    const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
    let err = dx + dy;
    for (;;) {
      this.set(x0, y0, v);
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * err;
      if (e2 >= dy) { err += dy; x0 += sx; }
      if (e2 <= dx) { err += dx; y0 += sy; }
    }
  }
  // filled ellipse in pixel space; fn(x,y,nx,ny) returns color or null
  ellipseFn(cx, cy, rx, ry, fn) {
    const x0 = Math.floor(cx - rx - 1), x1 = Math.ceil(cx + rx + 1);
    const y0 = Math.floor(cy - ry - 1), y1 = Math.ceil(cy + ry + 1);
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const nx = (x + 0.5 - cx) / rx, ny = (y + 0.5 - cy) / ry;
      const d = nx * nx + ny * ny;
      if (d <= 1) { const c = fn(x, y, nx, ny, d); if (c) this.set(x, y, c); }
    }
  }
  ellipse(cx, cy, rx, ry, c) { const v = rgba(c); this.ellipseFn(cx, cy, rx, ry, () => v); }
  // polygon fill (even-odd scanline)
  poly(pts, c) {
    const v = typeof c === 'function' ? null : rgba(c);
    let minY = Infinity, maxY = -Infinity;
    for (const [, y] of pts) { minY = Math.min(minY, y); maxY = Math.max(maxY, y); }
    for (let y = Math.floor(minY); y <= Math.ceil(maxY); y++) {
      const yc = y + 0.5, xs = [];
      for (let i = 0; i < pts.length; i++) {
        const [ax, ay] = pts[i], [bx, by] = pts[(i + 1) % pts.length];
        if ((ay <= yc && by > yc) || (by <= yc && ay > yc)) xs.push(ax + (yc - ay) / (by - ay) * (bx - ax));
      }
      xs.sort((a, b) => a - b);
      for (let k = 0; k + 1 < xs.length; k += 2)
        for (let x = Math.round(xs[k]); x < Math.round(xs[k + 1]); x++) this.set(x, y, v ?? rgba(c(x, y)));
    }
  }

  // Shaded "clay" ellipsoid. ramp = [dark, mid, light, highlight?]. Light from upper-left.
  sphere(cx, cy, rx, ry, ramp, opts = {}) {
    const { dither = true, tag = 0, edge = null, lx = -0.55, ly = -0.65, gloss = true } = opts;
    const lz = Math.sqrt(Math.max(0, 1 - lx * lx - ly * ly));
    const ev = edge ? rgba(edge) : 0;
    const x0 = Math.floor(cx - rx - 1), x1 = Math.ceil(cx + rx + 1);
    const y0 = Math.floor(cy - ry - 1), y1 = Math.ceil(cy + ry + 1);
    const inside = (x, y) => { const nx = (x + 0.5 - cx) / rx, ny = (y + 0.5 - cy) / ry; return nx * nx + ny * ny <= 1; };
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const nx = (x + 0.5 - cx) / rx, ny = (y + 0.5 - cy) / ry;
      const d = nx * nx + ny * ny;
      if (d > 1) continue;
      if (edge && (!inside(x - 1, y) || !inside(x + 1, y) || !inside(x, y - 1) || !inside(x, y + 1))) {
        if (this.opaque(x, y) && this.tag[y * this.w + x] !== tag) { this.set(x, y, ev, tag); continue; }
      }
      const nz = Math.sqrt(1 - d);
      let l = nx * lx + ny * ly + nz * lz; // -1..1
      l = (l + 0.25) / 1.25;               // bias toward lit
      const n = ramp.length - (gloss && ramp.length > 3 ? 1 : 0);
      let f = l * n;
      if (dither) f += (bayer(x, y) - 0.5) * 0.9;
      let i = Math.max(0, Math.min(n - 1, Math.floor(f)));
      if (gloss && ramp.length > 3 && l > 0.93) i = ramp.length - 1;
      this.set(x, y, ramp[i], tag);
    }
  }

  // Add an outline around every opaque pixel (outside only).
  outline(c, diag = false) {
    const v = rgba(c), w = this.w, h = this.h, src = this.data.slice();
    const op = (x, y) => x >= 0 && y >= 0 && x < w && y < h && (src[y * w + x] >>> 24) > 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (op(x, y)) continue;
      if (op(x - 1, y) || op(x + 1, y) || op(x, y - 1) || op(x, y + 1) ||
        (diag && (op(x - 1, y - 1) || op(x + 1, y - 1) || op(x - 1, y + 1) || op(x + 1, y + 1))))
        this.data[y * w + x] = v;
    }
  }
  // Recolor the outermost opaque pixels (inside outline), keeping silhouette size.
  innerOutline(c) {
    const v = rgba(c), w = this.w, h = this.h, src = this.data.slice();
    const op = (x, y) => x >= 0 && y >= 0 && x < w && y < h && (src[y * w + x] >>> 24) > 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++)
      if (op(x, y) && (!op(x - 1, y) || !op(x + 1, y) || !op(x, y - 1) || !op(x, y + 1))) this.data[y * w + x] = v;
  }
  // Darken edges between different tagged parts (gives "parts" a seam line)
  seams(c, onlyTags = null) {
    const v = rgba(c), w = this.w, src = this.tag.slice();
    for (let y = 1; y < this.h; y++) for (let x = 1; x < w; x++) {
      const t = src[y * w + x]; if (!t) continue;
      if (onlyTags && !onlyTags.includes(t)) continue;
      const tu = src[(y - 1) * w + x], tl = src[y * w + x - 1];
      if ((tu && tu !== t && tu > t) || (tl && tl !== t && tl > t)) this.data[y * w + x] = v;
    }
  }
  blit(src, dx, dy, flip = false) {
    for (let y = 0; y < src.h; y++) for (let x = 0; x < src.w; x++) {
      const c = src.data[y * src.w + (flip ? src.w - 1 - x : x)];
      if ((c >>> 24) > 0) this.set(dx + x, dy + y, c);
    }
  }
  // Draw an ASCII art block. map: char -> color hex. '.' and ' ' transparent.
  ascii(rows, map, dx = 0, dy = 0, flip = false) {
    for (let y = 0; y < rows.length; y++) {
      const r = rows[y];
      for (let x = 0; x < r.length; x++) {
        const ch = r[flip ? r.length - 1 - x : x];
        if (ch === '.' || ch === ' ') continue;
        const c = map[ch];
        if (c) this.set(dx + x, dy + y, c);
      }
    }
  }
  toCanvas() {
    const c = makeCanvas(this.w, this.h);
    const g = c.getContext('2d');
    const img = g.createImageData(this.w, this.h);
    new Uint32Array(img.data.buffer).set(this.data);
    g.putImageData(img, 0, 0);
    return c;
  }
}

// Flip a canvas horizontally
export function flipCanvas(src) {
  const c = makeCanvas(src.width, src.height);
  const g = c.getContext('2d');
  g.translate(src.width, 0); g.scale(-1, 1); g.drawImage(src, 0, 0);
  return c;
}

// Make a solid-color silhouette of a canvas (for hit flashes)
export function tintCanvas(src, color) {
  const c = makeCanvas(src.width, src.height);
  const g = c.getContext('2d');
  g.drawImage(src, 0, 0);
  g.globalCompositeOperation = 'source-in';
  g.fillStyle = color; g.fillRect(0, 0, c.width, c.height);
  return c;
}

// Fast pixel-exact filled rectangle on a 2D ctx
export function fillRect(g, x, y, w, h, color) { g.fillStyle = color; g.fillRect(x | 0, y | 0, w | 0, h | 0); }
