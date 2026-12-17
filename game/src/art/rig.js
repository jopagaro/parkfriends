// Cel-shaded shape painter used by every character rig, critter and big prop.
// Shapes are lit from the upper-left and banded into a small color ramp
// (no gradients). When a shape is painted over a different part, its border
// is drawn as a seam line, so overlapping parts stay readable. A final
// outline() pass gives every sprite the same ink silhouette.
import { PixelCanvas, rgba, mix } from '../core/gfx.js';

const L = (() => { const v = [-0.52, -0.62, 0.58]; const m = Math.hypot(...v); return v.map(a => a / m); })();

// ramp helper: base color -> [shadow, mid, light, highlight]
export function ramp(base, opts = {}) {
  const { shadow = 0.32, light = 0.22, hi = 0.5, shadowTo = '#3a2050', lightTo = '#fff8e0' } = opts;
  return [mix(base, shadowTo, shadow), base, mix(base, lightTo, light), mix(base, lightTo, hi)];
}

function band(l, r, bands) {
  // l: lighting 0..1
  const n = r.length;
  if (bands === 2 || n === 2) return l < 0.35 ? r[0] : r[1];
  if (l < 0.3) return r[0];
  if (l < 0.78 || n < 3) return r[1];
  if (l < 0.95 || n < 4) return r[2];
  return r[3];
}

export class Rig extends PixelCanvas {
  constructor(w, h) { super(w, h); this.nextTag = 1; }

  // Core: paint all pixels inside `inside(x,y)` with shading from `normal(x,y)`
  shape(x0, y0, x1, y1, inside, normal, r, o = {}) {
    const tag = o.tag || this.nextTag++;
    const seam = o.seam === undefined ? mix(r[0], '#20102c', 0.55) : o.seam;
    const sv = seam ? rgba(seam) : 0;
    const rv = r.map(c => rgba(c));
    x0 = Math.floor(x0) - 1; y0 = Math.floor(y0) - 1; x1 = Math.ceil(x1) + 1; y1 = Math.ceil(y1) + 1;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      if (!inside(x, y)) continue;
      if (!this.inb(x, y)) continue;
      const border = !inside(x - 1, y) || !inside(x + 1, y) || !inside(x, y - 1) || !inside(x, y + 1);
      const i = y * this.w + x;
      if (border && sv && (this.data[i] >>> 24) && this.tag[i] !== tag && !o.noSeam) {
        this.data[i] = sv; this.tag[i] = tag; continue;
      }
      let c;
      if (o.flat) c = rv[1];
      else {
        const n = normal(x, y);
        let l = n[0] * L[0] + n[1] * L[1] + n[2] * L[2];
        l = Math.max(0, Math.min(1, (l + 0.15) / 1.1 + (o.bias || 0)));
        c = rv[r.indexOf(band(l, r, o.bands))] ?? rv[1];
      }
      this.data[i] = c; this.tag[i] = tag;
    }
    return tag;
  }

  ell(cx, cy, rx, ry, r, o = {}) {
    const inside = (x, y) => { const nx = (x + 0.5 - cx) / rx, ny = (y + 0.5 - cy) / ry; return nx * nx + ny * ny <= 1; };
    const normal = (x, y) => {
      const nx = (x + 0.5 - cx) / rx, ny = (y + 0.5 - cy) / ry;
      return [nx, ny, Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny))];
    };
    return this.shape(cx - rx, cy - ry, cx + rx, cy + ry, inside, normal, r, o);
  }

  // tube from (ax,ay) to (bx,by), radius ra..rb
  cap(ax, ay, bx, by, ra, r, o = {}) {
    const rb = o.rb ?? ra;
    const dx = bx - ax, dy = by - ay, len2 = dx * dx + dy * dy || 1;
    const info = (x, y) => {
      const px = x + 0.5 - ax, py = y + 0.5 - ay;
      let t = (px * dx + py * dy) / len2; t = Math.max(0, Math.min(1, t));
      const qx = px - t * dx, qy = py - t * dy;
      const rad = ra + (rb - ra) * t;
      return [qx, qy, rad];
    };
    const inside = (x, y) => { const [qx, qy, rad] = info(x, y); return qx * qx + qy * qy <= rad * rad; };
    const normal = (x, y) => {
      const [qx, qy, rad] = info(x, y);
      const nx = qx / rad, ny = qy / rad;
      return [nx, ny, Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny))];
    };
    const m = Math.max(ra, rb);
    return this.shape(Math.min(ax, bx) - m, Math.min(ay, by) - m, Math.max(ax, bx) + m, Math.max(ay, by) + m, inside, normal, r, o);
  }

  // polygon with a simple pillow shading (based on distance to centroid)
  pol(pts, r, o = {}) {
    let cx = 0, cy = 0, minx = 1e9, miny = 1e9, maxx = -1e9, maxy = -1e9;
    for (const [x, y] of pts) { cx += x; cy += y; minx = Math.min(minx, x); miny = Math.min(miny, y); maxx = Math.max(maxx, x); maxy = Math.max(maxy, y); }
    cx /= pts.length; cy /= pts.length;
    const rx = Math.max(1, (maxx - minx) / 2), ry = Math.max(1, (maxy - miny) / 2);
    const inside = (x, y) => {
      const xc = x + 0.5, yc = y + 0.5; let c = false;
      for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
        const [xi, yi] = pts[i], [xj, yj] = pts[j];
        if ((yi > yc) !== (yj > yc) && xc < (xj - xi) * (yc - yi) / (yj - yi) + xi) c = !c;
      }
      return c;
    };
    const normal = (x, y) => {
      const nx = (x + 0.5 - cx) / rx * 0.8, ny = (y + 0.5 - cy) / ry * 0.8;
      return [nx, ny, Math.sqrt(Math.max(0.05, 1 - nx * nx - ny * ny))];
    };
    return this.shape(minx, miny, maxx, maxy, inside, normal, r, o);
  }

  // flat-colored rectangle with shading by face (top lighter)
  box(x, y, w, h, r, o = {}) {
    const inside = (px, py) => px >= x && py >= y && px < x + w && py < y + h;
    const normal = (px, py) => [(px - x) / w - 0.5, (py - y) / h - 0.5, 0.8];
    return this.shape(x, y, x + w, y + h, inside, normal, r, o);
  }

  // Freeform shape from control points (Catmull-Rom closed curve) shaded with a
  // distance field, so any silhouette gets believable form lighting.
  // o.depth: how far the rounding reaches in (px). o.rim: light fringe color.
  form(ctrl, r, o = {}) {
    const pts = o.raw ? ctrl : spline(ctrl, o.tension ?? 0.5);
    let minx = 1e9, miny = 1e9, maxx = -1e9, maxy = -1e9;
    for (const [x, y] of pts) { minx = Math.min(minx, x); miny = Math.min(miny, y); maxx = Math.max(maxx, x); maxy = Math.max(maxy, y); }
    const ox = Math.floor(minx) - 2, oy = Math.floor(miny) - 2;
    const bw = Math.ceil(maxx) - ox + 3, bh = Math.ceil(maxy) - oy + 3;
    const mask = new Uint8Array(bw * bh);
    for (let y = 0; y < bh; y++) {
      const yc = oy + y + 0.5, xs = [];
      for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
        const [xi, yi] = pts[i], [xj, yj] = pts[j];
        if ((yi > yc) !== (yj > yc)) xs.push(xi + (yc - yi) / (yj - yi) * (xj - xi));
      }
      xs.sort((a, b) => a - b);
      for (let k = 0; k + 1 < xs.length; k += 2) {
        const a = Math.max(0, Math.round(xs[k] - ox)), b = Math.min(bw, Math.round(xs[k + 1] - ox));
        for (let x = a; x < b; x++) mask[y * bw + x] = 1;
      }
    }
    const D = o.depth ?? 4;
    const dist = chamfer(mask, bw, bh, D + 1);
    const tag = o.tag || this.nextTag++;
    const seam = o.seam === undefined ? mix(r[0], '#20102c', 0.5) : o.seam;
    const sv = seam ? rgba(seam) : 0;
    const rv = r.map(c => rgba(c));
    const rim = o.rim ? rgba(o.rim) : 0;
    const dget = (x, y) => (x < 0 || y < 0 || x >= bw || y >= bh) ? 0 : dist[y * bw + x];
    for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) {
      if (!mask[y * bw + x]) continue;
      const X = ox + x, Y = oy + y;
      if (!this.inb(X, Y)) continue;
      const i = Y * this.w + X;
      const d = dist[y * bw + x];
      if (d === 1 && sv && (this.data[i] >>> 24) && this.tag[i] !== tag && !o.noSeam) {
        this.data[i] = sv; this.tag[i] = tag; continue;
      }
      let gx = dget(x + 1, y) - dget(x - 1, y), gy = dget(x, y + 1) - dget(x, y - 1);
      const gl = Math.hypot(gx, gy);
      const e = 1 - Math.min(d - 0.5, D) / D; // 1 at edge, 0 deep inside
      let nx = 0, ny = 0;
      if (gl > 0) { nx = -gx / gl * e; ny = -gy / gl * e; }
      if (o.bulge) { const cx = ox + bw / 2, cy = oy + bh / 2; nx = nx * 0.6 + (X - cx) / bw * o.bulge; ny = ny * 0.6 + (Y - cy) / bh * o.bulge; }
      const nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
      let l = nx * L[0] + ny * L[1] + nz * L[2];
      l = Math.max(0, Math.min(1, (l + 0.15) / 1.1 + (o.bias || 0)));
      let c = o.flat ? rv[1] : rv[r.indexOf(band(l, r, o.bands))] ?? rv[1];
      if (rim && d <= 1.01 && nx * L[0] + ny * L[1] > 0.15) c = rim;
      this.data[i] = c; this.tag[i] = tag;
    }
    return tag;
  }

  // Polyline stroke (hair strands, whiskers, folds)
  stroke(ctrl, c, o = {}) {
    const pts = o.raw ? ctrl : spline(ctrl, 0.5, false);
    for (let k = 0; k + 1 < pts.length; k++) this.line(Math.round(pts[k][0]), Math.round(pts[k][1]), Math.round(pts[k + 1][0]), Math.round(pts[k + 1][1]), c);
  }

  // Selective outline: tinted by the shape it borders; dark ink on the
  // shadowed (bottom/right) sides, lighter on lit sides.
  selout(ink = '#2b1d3a', amt = 0.55) {
    const w = this.w, h = this.h, src = this.data.slice();
    const inkv = rgba(ink);
    const op = (x, y) => x >= 0 && y >= 0 && x < w && y < h && (src[y * w + x] >>> 24) > 0 && (src[y * w + x] >>> 24) === 255;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (op(x, y)) continue;
      let nb = -1, dark = false;
      if (op(x, y - 1)) { nb = (y - 1) * w + x; dark = true; }
      else if (op(x - 1, y)) { nb = y * w + x - 1; dark = true; }
      else if (op(x + 1, y)) nb = y * w + x + 1;
      else if (op(x, y + 1)) nb = (y + 1) * w + x;
      if (nb < 0) continue;
      const c = src[nb];
      this.data[y * w + x] = dark ? mixv(c, inkv, 0.82) : mixv(c, inkv, amt);
    }
  }

  dot(x, y, c) { this.set(Math.round(x), Math.round(y), c); }
  px(x, y, c) { this.set(Math.round(x), Math.round(y), c); }
  hl(x0, x1, y, c) { for (let x = Math.round(x0); x <= Math.round(x1); x++) this.set(x, Math.round(y), c); }

  // standard cute eye: w x h dark with a 1px shine
  eye(x, y, o = {}) {
    const { h = 3, w = 2, ink = '#2b1d3a', shine = '#ffffff', closed = false, lid = null } = o;
    x = Math.round(x); y = Math.round(y);
    if (closed) { for (let i = 0; i < w + 1; i++) this.set(x - (i === 0 ? 0 : 0) + i - (w > 1 ? 0 : 0), y + h - 1, ink); return; }
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, ink);
    this.set(x, y, shine);
    if (lid) for (let i = 0; i < w; i++) this.set(x + i, y, lid);
  }
}

export function newRig(w, h) { return new Rig(w, h); }

function mixv(a, b, t) {
  const r = (a & 255) + (((b & 255) - (a & 255)) * t);
  const g = ((a >>> 8) & 255) + ((((b >>> 8) & 255) - ((a >>> 8) & 255)) * t);
  const bl = ((a >>> 16) & 255) + ((((b >>> 16) & 255) - ((a >>> 16) & 255)) * t);
  return ((255 << 24) | (Math.round(bl) << 16) | (Math.round(g) << 8) | Math.round(r)) >>> 0;
}

// Catmull-Rom spline through control points -> dense polyline
export function spline(P, tension = 0.5, closed = true) {
  const out = [];
  const n = P.length;
  if (n < 3) return P.slice();
  const get = i => closed ? P[(i + n) % n] : P[Math.max(0, Math.min(n - 1, i))];
  const segs = closed ? n : n - 1;
  for (let i = 0; i < segs; i++) {
    const p0 = get(i - 1), p1 = get(i), p2 = get(i + 1), p3 = get(i + 2);
    const len = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]);
    const steps = Math.max(2, Math.ceil(len * 1.5));
    for (let s = 0; s < steps; s++) {
      const t = s / steps, t2 = t * t, t3 = t2 * t;
      const k = tension;
      const m1x = k * (p2[0] - p0[0]), m1y = k * (p2[1] - p0[1]);
      const m2x = k * (p3[0] - p1[0]), m2y = k * (p3[1] - p1[1]);
      const h00 = 2 * t3 - 3 * t2 + 1, h10 = t3 - 2 * t2 + t, h01 = -2 * t3 + 3 * t2, h11 = t3 - t2;
      out.push([h00 * p1[0] + h10 * m1x + h01 * p2[0] + h11 * m2x, h00 * p1[1] + h10 * m1y + h01 * p2[1] + h11 * m2y]);
    }
  }
  if (!closed) out.push(P[n - 1]);
  return out;
}

// 2-pass chamfer distance inside a mask (capped)
function chamfer(mask, w, h, cap) {
  const d = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) d[i] = mask[i] ? cap : 0;
  const g = (x, y) => (x < 0 || y < 0 || x >= w || y >= h) ? 0 : d[y * w + x];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x; if (!mask[i]) continue;
    d[i] = Math.min(d[i], g(x - 1, y) + 1, g(x, y - 1) + 1, g(x - 1, y - 1) + 1.41, g(x + 1, y - 1) + 1.41);
  }
  for (let y = h - 1; y >= 0; y--) for (let x = w - 1; x >= 0; x--) {
    const i = y * w + x; if (!mask[i]) continue;
    d[i] = Math.min(d[i], g(x + 1, y) + 1, g(x, y + 1) + 1, g(x + 1, y + 1) + 1.41, g(x - 1, y + 1) + 1.41);
  }
  return d;
}

// Mirror control points around x = cx (for symmetric front views)
export function mirrorPts(pts, cx) { return pts.map(([x, y]) => [2 * cx - x, y]); }
// Symmetric closed outline from the right half (top -> bottom); returns full loop
export function symShape(half, cx) {
  const left = half.slice().reverse().map(([x, y]) => [2 * cx - x, y]);
  return half.concat(left);
}
