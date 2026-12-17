// World prop library (16px tiles). Every prop is crisp, flat pixel art in the
// same style as the ASCII characters: one ink outline, flat fills and at most
// 3 tones per material (light rim / base / shade), light from the upper-left.
// No gradients, no dithering.
//
// prop(name, opts) -> cached { frames:[canvas], fps?, ax, ay, col, door?, flat?, overhead?, glow?, zb? }
//   ax, ay   anchor (ground contact point) inside the canvas
//   col      [x, y, w, h] collider relative to the anchor, or null
//   door     {x, w} door centre offset from the anchor (door sits on the anchor's y)
//   flat     ground decal, drawn under everything      overhead  drawn above everything
//   glow     emits light (lamps, mushrooms)            zb        y-sort bias (wall-mounted decor: +1
//                                                               so it sorts in front of the wallface)
// Multi-tile props take opts.w / opts.h in tiles (16px). Left-anchored props have ax === 0.
import { PixelCanvas, mix, makeCanvas } from '../core/gfx.js';
import { RNG, hash2 } from '../core/rng.js';
import { P } from './palette.js';
import { drawText, textWidth } from '../core/font.js';

export const TS = 16;
export const INK = P.ink;
const SHADE_TO = '#2a1846', LIGHT_TO = '#fff8e0';
const SHADOW = '#1e143c40';
const TAU = Math.PI * 2;

// 3-tone material: l (lit rim), b (base), d (shade), dd (deep line / crease)
export function tone(base, d = 0.3, l = 0.3) {
  return { l: mix(base, LIGHT_TO, l), b: base, d: mix(base, SHADE_TO, d), dd: mix(base, SHADE_TO, Math.min(0.75, d * 2.1)) };
}

// ------------------------------------------------------------------ painter
export class Pix extends PixelCanvas {
  // Generic flat-shaded shape: base fill, shade band on the lower-right edge,
  // optional 1px light rim on the upper-left edge.
  shape(x0, y0, x1, y1, inside, t, o = {}) {
    const [sx, sy] = o.sd || [2, 2];
    const rim = o.rim ?? false, flat = o.flat ?? false;
    x0 = Math.floor(x0) - 1; y0 = Math.floor(y0) - 1; x1 = Math.ceil(x1) + 1; y1 = Math.ceil(y1) + 1;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      if (!inside(x, y)) continue;
      let c = t.b;
      if (!flat) {
        if (!inside(x + sx, y + sy) || (o.sdown && !inside(x, y + o.sdown))) c = t.d;
        else if (rim && (!inside(x - 1, y - 1) || !inside(x, y - 1))) c = t.l;
      }
      this.set(x, y, c);
    }
  }
  // flat cel ellipse
  blob(cx, cy, rx, ry, t, o = {}) {
    const ins = (x, y) => { const nx = (x + 0.5 - cx) / rx, ny = (y + 0.5 - cy) / ry; return nx * nx + ny * ny <= 1; };
    this.shape(cx - rx, cy - ry, cx + rx, cy + ry, ins, t, { sd: o.sd || [Math.max(1, Math.round(rx * 0.22)), Math.max(1, Math.round(ry * 0.28))], ...o });
    if (o.hi) { // little specular glint, upper-left
      const hx = Math.round(cx - rx * 0.45), hy = Math.round(cy - ry * 0.5);
      this.set(hx, hy, t.l); this.set(hx + 1, hy, t.l); this.set(hx, hy + 1, t.l);
    }
  }
  // flat cel polygon
  pgon(pts, t, o = {}) {
    let minx = 1e9, miny = 1e9, maxx = -1e9, maxy = -1e9;
    for (const [x, y] of pts) { minx = Math.min(minx, x); miny = Math.min(miny, y); maxx = Math.max(maxx, x); maxy = Math.max(maxy, y); }
    const ins = (x, y) => {
      const xc = x + 0.5, yc = y + 0.5; let c = false;
      for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
        const [xi, yi] = pts[i], [xj, yj] = pts[j];
        if ((yi > yc) !== (yj > yc) && xc < (xj - xi) * (yc - yi) / (yj - yi) + xi) c = !c;
      }
      return c;
    };
    this.shape(minx, miny, maxx, maxy, ins, t, { sd: [1, 1], ...o });
  }
  // box: base, 1px lit top, 1px shaded right + bottom
  box(x, y, w, h, t, o = {}) {
    x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h);
    this.rect(x, y, w, h, t.b);
    if (o.top !== false && h > 2) this.hline(x, x + w - 1, y, t.l);
    if (o.side !== false && w > 2) this.vline(x + w - 1, y + (o.top !== false && h > 2 ? 1 : 0), y + h - 1, t.d);
    if (o.bottom !== false && h > 2) this.hline(x, x + w - 1, y + h - 1, t.d);
  }
  // ink frame (for internal panel lines)
  frame(x, y, w, h, c = INK) { this.hline(x, x + w - 1, y, c); this.hline(x, x + w - 1, y + h - 1, c); this.vline(x, y, y + h - 1, c); this.vline(x + w - 1, y, y + h - 1, c); }
  // thick line
  thick(x0, y0, x1, y1, r, c) {
    const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0)));
    for (let i = 0; i <= n; i++) {
      const x = x0 + (x1 - x0) * i / n, y = y0 + (y1 - y0) * i / n;
      this.ellipse(x, y, r, r, c);
    }
  }
  // rounded-end tube shaded across its width (trunks, pipes, poles)
  tube(x0, y0, x1, y1, r, t, o = {}) {
    const dx = x1 - x0, dy = y1 - y0, L2 = dx * dx + dy * dy || 1;
    const ins = (x, y) => {
      const px = x + 0.5 - x0, py = y + 0.5 - y0;
      let k = (px * dx + py * dy) / L2; k = Math.max(0, Math.min(1, k));
      const rr = r + ((o.r1 ?? r) - r) * k;
      const qx = px - k * dx, qy = py - k * dy;
      return qx * qx + qy * qy <= rr * rr;
    };
    const m = Math.max(r, o.r1 ?? r) + 1;
    this.shape(Math.min(x0, x1) - m, Math.min(y0, y1) - m, Math.max(x0, x1) + m, Math.max(y0, y1) + m, ins, t, { sd: o.sd || [Math.max(1, Math.round(r * 0.6)), 0], rim: o.rim ?? true, ...o });
  }
  // glass pane with a diagonal glint
  glass(x, y, w, h, c = '#9ad0f4', o = {}) {
    const t = tone(c, 0.25, 0.5);
    this.rect(x, y, w, h, t.b);
    this.hline(x, x + w - 1, y + h - 1, t.d); this.vline(x + w - 1, y, y + h - 1, t.d);
    if (o.glint !== false) for (let i = 0; i < Math.min(w, h) - 1; i++) {
      const gx = x + 1 + i, gy = y + Math.min(h - 2, 2) + Math.floor(h / 3) - i;
      if (gx < x + w - 1 && gy >= y && gy < y + h - 1) { this.set(gx, gy, t.l); if (gx + 1 < x + w - 1) this.set(gx + 1, gy, t.l); }
    }
  }
  // scatter little "v" leaf marks over pixels whose color is `onColor`
  leafMarks(x0, y0, x1, y1, onColor, markColor, seed, density = 0.06, hiColor = null) {
    const on = rgbaOf(onColor);
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      if (hash2(x, y, seed) > density) continue;
      if (this.get(x, y) !== on || this.get(x + 2, y) !== on || this.get(x + 1, y + 1) !== on) continue;
      this.set(x, y, markColor); this.set(x + 1, y + 1, markColor); this.set(x + 2, y, markColor);
      if (hiColor && this.get(x + 1, y - 1) === on) this.set(x + 1, y - 1, hiColor);
    }
  }
}
const _rgbaCache = new Map();
export function rgbaOf(hex) { let v = _rgbaCache.get(hex); if (v === undefined) { const t = new PixelCanvas(1, 1); t.set(0, 0, hex); v = t.data[0]; _rgbaCache.set(hex, v); } return v; }

// Outline, then a soft flat ground shadow under the prop (only on empty pixels)
export function done(pc, shadow = null, ink = INK) {
  pc.outline(ink);
  if (shadow) {
    const [cx, cy, rx, ry] = shadow;
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
      const nx = (x + 0.5 - cx) / rx, ny = (y + 0.5 - cy) / ry;
      if (nx * nx + ny * ny <= 1 && !pc.opaque(x, y)) pc.set(x, y, SHADOW);
    }
  }
  return pc.toCanvas();
}
// 1px flat shadow column (x, y0..y1) on a finished canvas, only over empty pixels
function vShadow(c, x, y0, y1) {
  const g = c.getContext('2d'), d = g.getImageData(x, y0, 1, y1 - y0);
  for (let i = 0; i < y1 - y0; i++) if (d.data[i * 4 + 3] === 0) { d.data[i * 4] = 30; d.data[i * 4 + 1] = 20; d.data[i * 4 + 2] = 60; d.data[i * 4 + 3] = 64; }
  g.putImageData(d, x, y0);
}
export function flipC(c) { const o = makeCanvas(c.width, c.height); const g = o.getContext('2d'); g.translate(c.width, 0); g.scale(-1, 1); g.drawImage(c, 0, 0); g.setTransform(1, 0, 0, 1, 0, 0); return o; }
export function text(c, s, x, y, color) { drawText(c.getContext('2d'), s, x, y, color); return c; }


// Normalise a colour-list option: accepts an array (any length >= 1) or a single
// colour string; result has at least `n` entries (cycled) so indexing never fails.
export function pal(v, def, n = def.length) {
  const a = Array.isArray(v) ? v.filter(c => typeof c === 'string') : typeof v === 'string' ? [v] : [];
  const src = a.length ? a : def;
  return Array.from({ length: Math.max(n, src.length) }, (_, i) => src[i % src.length]);
}

// ------------------------------------------------------------------ materials
export const LEAF = {
  green: tone('#5cb04c', 0.34, 0.32),
  dark: tone('#3f9447', 0.36, 0.28),
  autumn: tone('#e8963a', 0.3, 0.3),
  pink: tone('#f4a2c2', 0.25, 0.35),
  pine: tone('#3d8f5a', 0.36, 0.26),
  glow: tone('#58c8c0', 0.34, 0.4),
  blue: tone('#5a9ad0', 0.34, 0.32),
};
export const BARK = tone('#8a5a3c', 0.32, 0.22);
const WOOD = tone('#c98a50', 0.28, 0.28);
const IRON = tone('#4e4c66', 0.3, 0.3);
const STONE = tone('#b4b0c8', 0.28, 0.3);
const WHITE = tone('#f6f0e2', 0.2, 0.3);
const RED = tone('#e04a50', 0.3, 0.3);
const YEL = tone('#f2c43a', 0.28, 0.35);
const DARK = tone('#3a3850', 0.3, 0.2);
const METAL = tone('#a8acc0', 0.28, 0.35);
export const M = { WOOD, IRON, STONE, WHITE, RED, YEL, DARK, METAL, BARK };

// Leafy canopy: clumps drawn back-to-front, each with its own shade crescent,
// then little leaf marks. Returns nothing; paints into pc.
export function canopy(pc, cx, cy, rx, ry, leaf, seed, o = {}) {
  const rnd = new RNG(seed);
  const n = o.n ?? Math.round(6 + (rx + ry) / 6);
  const cl = [];
  // ring of clumps around the rim, plus a few inside
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + rnd.range(-0.25, 0.25);
    const k = rnd.range(0.62, 0.78);
    const r = rnd.range(0.36, 0.46) * Math.min(rx, ry) * (o.clump || 1);
    cl.push([cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k, r]);
  }
  for (let i = 0; i < 3; i++) cl.push([cx + rnd.range(-0.3, 0.3) * rx, cy + rnd.range(-0.35, 0.1) * ry, Math.min(rx, ry) * rnd.range(0.4, 0.5)]);
  // base mass
  pc.blob(cx, cy + ry * 0.05, rx * 0.88, ry * 0.86, leaf, { sd: [Math.round(rx * 0.25), Math.round(ry * 0.3)] });
  cl.sort((a, b) => (a[1] + a[0] * 0.2) - (b[1] + b[0] * 0.2));
  for (const [x, y, r] of cl) {
    const sw = (o.sway || 0) * (y < cy ? 1 : 0.5);
    pc.blob(x + sw, y, r * 1.08, r, leaf, { sd: [Math.max(1, Math.round(r * 0.3)), Math.max(1, Math.round(r * 0.42))] });
  }
  pc.leafMarks(Math.floor(cx - rx), Math.floor(cy - ry), Math.ceil(cx + rx), Math.ceil(cy + ry), leaf.b, leaf.d, seed * 7 + 1, o.marks ?? 0.05);
  // a few lit leaf marks on the upper-left
  pc.leafMarks(Math.floor(cx - rx), Math.floor(cy - ry), Math.ceil(cx), Math.ceil(cy), leaf.b, leaf.l, seed * 7 + 2, (o.marks ?? 0.05) * 0.6);
}


// ------------------------------------------------------------------ parade float figures
// Each paints a big figure standing on the float deck (deck top at y=40, centre x~48,
// headroom to y=0). f = bob frame (0/1).
const FLOAT_LABEL = { goose: 'PARADE', raccoon: 'COUNCIL', gnome: 'LOCAL 9', tree: 'GARDEN', pigeon: 'LOCAL 212' };
const FLOAT_FIG = {
  goose(pc, f, wh) {
    pc.pgon([[26, 27], [34, 23], [33, 31]], wh, { sd: [1, 1] }); // tail
    pc.blob(48, 32, 19, 9, wh, { sd: [2, 2], rim: true });
    pc.line(38, 31, 50, 35, wh.d); pc.line(50, 35, 58, 31, wh.d); pc.line(40, 29, 48, 33, wh.d);
    pc.tube(59, 30, 64, 15 + f, 3.6, wh, { sd: [1, 0] });
    pc.blob(66, 13 + f, 5.5, 4.6, wh, { sd: [1, 1] });
    pc.pgon([[70, 11 + f], [78, 13 + f], [70, 16 + f]], tone('#f8a838', 0.3, 0.3), { sd: [0, 1] });
    pc.set(67, 11 + f, INK); pc.set(67, 12 + f, INK); pc.set(66, 11 + f, '#ffffff');
    pc.set(65, 14 + f, '#f8a0b0');
    // bow tie + party hat
    pc.pgon([[57, 22], [61, 24], [57, 27]], tone('#e84a52'), { flat: true }); pc.pgon([[65, 22], [61, 24], [65, 27]], tone('#e84a52'), { flat: true }); pc.rect(60, 23, 2, 2, '#b8303c');
    pc.pgon([[62, 10 + f], [69, 9 + f], [64, 1 + f]], tone('#4a7ae8', 0.3, 0.3), { sd: [1, 0] });
    pc.hline(63, 67, 6 + f, '#f2d24a'); pc.set(64, 0 + f, '#f2d24a');
  },
  // a raccoon in a tiny mayor sash, brandishing a trash-can lid
  raccoon(pc, f) {
    const fur = tone('#9a96a8', 0.3, 0.3), dk = tone('#4a4658', 0.3, 0.25), lid = tone('#c0c4d4', 0.28, 0.4);
    // striped tail curling up behind
    const tail = [[34, 37], [30, 34], [27, 30], [26, 25], [28, 21]];
    tail.forEach(([x, y], i) => pc.blob(x, y, 4, 3.6, i & 1 ? dk : fur, { sd: [1, 1] }));
    pc.blob(47, 31, 12, 9.5, fur, { sd: [2, 2], rim: true });            // body
    pc.blob(47, 35, 7, 5, tone('#c8c4d4', 0.25, 0.3), { flat: true });    // belly
    pc.rect(39, 38, 5, 2, dk.b); pc.rect(51, 38, 5, 2, dk.b);             // feet
    // sash: red diagonal with gold trim + medal
    for (let i = 0; i < 16; i++) { const x = 38 + i, y = 23 + Math.round(i * 0.85); pc.set(x, y, '#d83a40'); pc.set(x, y + 1, '#d83a40'); pc.set(x, y + 2, '#f2d24a'); }
    pc.rect(47, 33, 3, 3, '#f2d24a'); pc.set(48, 34, '#c89a28');
    // head
    const hy = 14 + f;
    pc.pgon([[39, hy - 3], [42, hy - 9], [45, hy - 4]], fur, { sd: [1, 0] }); pc.pgon([[51, hy - 4], [54, hy - 9], [57, hy - 3]], fur, { sd: [1, 0] });
    pc.set(42, hy - 6, '#f0a0b0'); pc.set(54, hy - 6, '#f0a0b0');
    pc.blob(48, hy, 10, 7.5, fur, { sd: [1, 2], rim: true });
    pc.rect(40, hy - 2, 17, 4, dk.b); pc.hline(41, 55, hy - 2, dk.d);     // bandit mask
    pc.rect(43, hy - 1, 2, 2, '#ffffff'); pc.rect(51, hy - 1, 2, 2, '#ffffff'); pc.set(44, hy, INK); pc.set(52, hy, INK);
    pc.blob(48, hy + 4, 4.5, 2.6, tone('#e8e4ee', 0.2, 0.3), { flat: true }); pc.rect(47, hy + 3, 3, 1, INK);
    pc.hline(46, 50, hy + 6, fur.d);
    // arm raising the lid (bobs), other arm on hip
    pc.tube(56, 27, 62, 19 - f, 2.2, fur, { sd: [1, 0] });
    pc.blob(67, 15 - f, 7, 6.5, lid, { sd: [1, 1], rim: true });
    pc.blob(67, 15 - f, 4, 3.5, lid, { flat: true }); pc.hline(64, 70, 15 - f, lid.d); pc.rect(66, 14 - f, 3, 2, dk.b);
    pc.tube(38, 27, 35, 33, 2, fur, { sd: [1, 0] });
  },
  // a big friendly garden gnome, waving
  gnome(pc, f) {
    const red = tone('#e04a50', 0.3, 0.3), blue = tone('#4a64c8', 0.3, 0.3), skin = tone('#f0b88a', 0.25, 0.3), beard = tone('#f6f0e2', 0.2, 0.3);
    pc.box(38, 37, 8, 3, M.DARK); pc.box(50, 37, 8, 3, M.DARK);                       // boots
    pc.pgon([[37, 38], [59, 38], [56, 22], [40, 22]], blue, { sd: [2, 0], rim: true });  // tunic
    pc.rect(39, 31, 18, 2, '#5a3a2a'); pc.rect(46, 31, 4, 2, '#f2d24a');                 // belt
    pc.tube(40, 25, 34, 34, 2.4, blue, { sd: [1, 0] }); pc.blob(34, 35, 2.6, 2.4, skin, { sd: [1, 1] }); // resting arm
    // waving arm
    pc.tube(56, 25, 64, 15 - f * 2, 2.4, blue, { sd: [1, 0] }); pc.blob(65, 13 - f * 2, 3, 3, skin, { sd: [1, 1] });
    pc.blob(48, 19, 7, 5.5, skin, { sd: [1, 1] });                                      // face
    pc.pgon([[40, 20], [56, 20], [53, 30], [48, 34], [43, 30]], beard, { sd: [1, 1], rim: true }); // beard
    pc.line(45, 24, 47, 30, beard.d); pc.line(51, 24, 49, 30, beard.d);
    pc.blob(48, 20, 2.6, 2.2, tone('#f08a7a', 0.3, 0.3), { sd: [1, 1] });             // nose
    pc.set(45, 17, INK); pc.set(51, 17, INK); pc.set(45, 16, '#ffffff');
    // tall floppy hat
    pc.pgon([[38, 15], [58, 15], [55, 7], [49, 1], [43, 0 + f], [46, 6]], red, { sd: [2, 1], rim: true });
    pc.hline(38, 57, 15, red.d);
  },
  // the Lumen float turned community garden: a young oak in a big planter
  tree(pc, f) {
    const box = tone('#b87a48', 0.3, 0.28), soil = '#5a3a2a';
    pc.box(31, 29, 34, 11, box); pc.hline(32, 63, 30, soil); pc.hline(32, 63, 31, soil);
    for (let x = 34; x < 64; x += 7) pc.vline(x, 32, 38, box.d);
    pc.pgon([[46, 30], [50, 30], [49.5, 14], [46.5, 14]], BARK, { sd: [1, 0] });
    pc.line(48, 20, 42, 15, BARK.b); pc.line(48, 22, 55, 17, BARK.b);
    canopy(pc, 48, 11, 17, 11, LEAF.green, 21, { sway: f, n: 8 });
    // flowers along the planter rim + a watering can
    const fc = ['#f07a9a', '#f2d24a', '#fffbe8', '#a878d8'];
    for (let x = 33, i = 0; x < 63; x += 4, i++) { if (x > 43 && x < 53) continue; const t = tone(fc[i % 4], 0.25, 0.4); pc.rect(x, 26 + (i & 1), 2, 2, t.b); pc.set(x + 1, 27 + (i & 1), t.d); pc.vline(x, 28 + (i & 1), 29, '#3e8e48'); }
    const can = tone('#4ab0a0', 0.3, 0.3);
    pc.box(68, 32, 8, 8, can); pc.line(76, 34, 80, 30, can.b); pc.line(76, 35, 80, 31, can.d); pc.rect(70, 30, 4, 2, can.d);
  },
  // a pigeon in a hard hat (local union float)
  pigeon(pc, f) {
    const gr = tone('#9a9ab8', 0.3, 0.3), neck = tone('#58a890', 0.3, 0.3), pk = tone('#a878c8', 0.3, 0.3), hat = tone('#f2c43a', 0.28, 0.35);
    pc.pgon([[24, 30], [34, 26], [36, 34]], tone('#6e6a88', 0.3, 0.25), { sd: [1, 1] });     // tail
    pc.blob(46, 31, 17, 8.5, gr, { sd: [2, 2], rim: true });                                // body
    pc.line(36, 30, 48, 34, gr.d); pc.line(40, 27, 50, 31, gr.d);                            // wing bars
    pc.rect(41, 38, 2, 2, '#f08a3a'); pc.rect(51, 38, 2, 2, '#f08a3a');                      // feet
    pc.blob(58, 24, 6, 6, neck, { sd: [1, 1] }); pc.blob(57, 27, 5, 3, pk, { flat: true });  // iridescent neck
    const hy = 15 + f;
    pc.blob(61, hy, 6, 5, gr, { sd: [1, 1], rim: true });                                   // head
    pc.pgon([[66, hy], [71, hy + 1], [66, hy + 2]], tone('#4a4658', 0.3, 0.2), { flat: true }); pc.set(66, hy - 1, '#e8e4ee');
    pc.set(63, hy - 1, '#f08a3a'); pc.set(63, hy, INK); pc.set(64, hy - 1, '#f08a3a');
    pc.blob(60, hy - 5, 6.5, 3.5, hat, { sd: [1, 1], rim: true }); pc.hline(53, 68, hy - 3, hat.d); pc.rect(59, hy - 8, 2, 2, hat.l);
    // lunchbox under the wing
    pc.box(30, 33, 8, 6, tone('#e04a50', 0.3, 0.3)); pc.rect(32, 31, 4, 2, M.DARK.b);
  },
};

// ------------------------------------------------------------------ cache
const cache = new Map();
export function prop(name, opts = {}) {
  const key = name + JSON.stringify(opts);
  if (cache.has(key)) return cache.get(key);
  const fn = BUILD[name];
  if (!fn) { // never crash a map over a missing prop: warn once, return an empty, non-solid prop
    console.warn('unknown prop ' + name);
    const p = { frames: [makeCanvas(1, 1)], ax: 0, ay: 0, col: null, flat: true, name, missing: true };
    cache.set(key, p);
    return p;
  }
  let p;
  try { p = fn(opts); }
  catch (e) { // bad options must never break a map: fall back to defaults, then to an empty prop
    console.warn(`prop ${name}: build failed with ${JSON.stringify(opts)} (${e.message}); using defaults`);
    try { p = fn({ w: opts.w, h: opts.h }); } catch (e2) { p = { frames: [makeCanvas(1, 1)], ax: 0, ay: 0, col: null, flat: true, missing: true }; }
  }
  p.name = name;
  cache.set(key, p);
  return p;
}

const BUILD = {
  // ================================================================ nature
  tree(o) {
    const s = o.size || 1, leaf = LEAF[o.leaf || 'green'];
    const rx = Math.round(20 * s), ry = Math.round(17 * s);
    const W = rx * 2 + 6, trunkH = Math.round(12 * s), H = ry * 2 + trunkH + 6;
    const cx = W / 2, base = H - 3, cy = base - trunkH - ry + 2;
    const frames = [];
    for (const sway of [0, 1]) {
      const pc = new Pix(W, H);
      // trunk with root flare
      const tw = Math.max(4, Math.round(6 * s));
      pc.pgon([[cx - tw / 2, cy + 4], [cx + tw / 2, cy + 4], [cx + tw / 2, base - 2], [cx + tw / 2 + 2, base], [cx - tw / 2 - 2, base], [cx - tw / 2, base - 2]], BARK, { sd: [2, 0] });
      pc.vline(Math.round(cx - 1), base - trunkH + 4, base - 3, BARK.d);
      canopy(pc, cx, cy, rx, ry, leaf, o.seed || 1, { sway });
      if (o.fruit) {
        const rnd = new RNG((o.seed || 1) + 5), ft = tone(o.fruit, 0.3, 0.4);
        for (let i = 0; i < 7; i++) {
          const x = Math.round(cx + rnd.range(-rx * 0.7, rx * 0.7)), y = Math.round(cy + rnd.range(-ry * 0.55, ry * 0.5));
          if (pc.opaque(x, y) && pc.opaque(x + 1, y + 1)) { pc.rect(x, y, 2, 2, ft.b); pc.set(x + 1, y + 1, ft.d); pc.set(x, y, ft.l); }
        }
      }
      frames.push(done(pc, [cx, base - 1, rx * 0.7, 3]));
    }
    return { frames, fps: 0.7, ax: Math.round(cx), ay: base, col: [-5, -4, 10, 6] };
  },
  pine(o) {
    const s = o.size || 1, W = Math.round(30 * s) + 4, H = Math.round(56 * s) + 4;
    const pc = new Pix(W, H), cx = W / 2, base = H - 3, lf = LEAF.pine;
    pc.box(Math.round(cx - 2), base - Math.round(9 * s), 4, Math.round(9 * s), BARK, { top: false });
    const tiers = 4;
    for (let k = 0; k < tiers; k++) {
      const yb = base - Math.round((7 + k * 10.5) * s), w = (14 - k * 2.6) * s, h = 15 * s;
      const pts = [];
      // zig-zag bottom edge
      const teeth = Math.max(3, Math.round(w / 3.5));
      for (let i = 0; i <= teeth; i++) { const x = cx - w + (2 * w) * i / teeth; pts.push([x, yb - ((i & 1) ? 2.5 : 0)]); }
      pts.reverse();
      pts.unshift([cx, yb - h]);
      pc.pgon(pts.reverse(), lf, { sd: [Math.round(3 * s), 1] });
      // center-line split: right half shade
      for (let y = Math.round(yb - h + 3); y < yb; y++) for (let x = Math.round(cx + 1); x < cx + w; x++) {
        const v = pc.get(x, y); if (v === rgbaOf(lf.b) && ((x + y) & 3) === 0) pc.set(x, y, lf.d);
      }
      pc.set(Math.round(cx - 2), Math.round(yb - h + 5), lf.l); pc.set(Math.round(cx - 3), Math.round(yb - h + 7), lf.l);
    }
    return { frames: [done(pc, [cx, base - 1, 10 * s, 3])], ax: Math.round(cx), ay: base, col: [-4, -3, 8, 5] };
  },
  bush(o) {
    const s = o.size || 1, leaf = LEAF[o.leaf || 'green'];
    const rx = Math.round(11 * s), ry = Math.round(8 * s), W = rx * 2 + 6, H = ry * 2 + 6;
    const pc = new Pix(W, H), cx = W / 2, base = H - 3;
    canopy(pc, cx, base - ry, rx, ry, leaf, o.seed || 3, { n: Math.round(5 + s * 2), marks: 0.06 });
    if (o.flowers) {
      const rnd = new RNG((o.seed || 3) + 11);
      for (let i = 0; i < 6 * s; i++) {
        const x = Math.round(cx + rnd.range(-rx * 0.75, rx * 0.7)), y = Math.round(base - ry + rnd.range(-ry * 0.7, ry * 0.5));
        if (pc.opaque(x - 1, y) && pc.opaque(x + 1, y + 1)) { pc.set(x, y, o.flowers); pc.set(x + 1, y, o.flowers); pc.set(x, y + 1, o.flowers); pc.set(x + 1, y + 1, mix(o.flowers, SHADE_TO, 0.3)); pc.set(x, y, '#fffbe8'); }
      }
    }
    return { frames: [done(pc, [cx, base, rx * 0.95, 2.5])], ax: Math.round(cx), ay: base, col: [-Math.round(rx * 0.85), -Math.round(ry * 0.9), Math.round(rx * 1.7), Math.round(ry * 0.9) + 1] };
  },
  // dense block of trees filling w x h tiles. anchor = bottom-left of the block.
  treeline(o) {
    const w = o.w || 4, h = o.h || 2, W = w * TS, Hb = h * TS, top = 18, bot = 6;
    const pc = new Pix(W + 8, Hb + top + bot);
    const leaf = LEAF[o.leaf || 'dark'], rnd = new RNG(o.seed || 7);
    const ox = 4, base = top + Hb;
    // rows of trees, the last row lifted so its trunks show along the bottom edge
    const rows = [];
    for (let y = base - 13; y >= top + 2; y -= 11) rows.unshift(y);
    pc.rect(ox + 6, top + 6, W - 12, Math.max(2, base - 10 - (top + 6)), leaf.d);
    const pts = [];
    rows.forEach((y, ri) => {
      const off = (ri & 1) ? 6 : 0;
      for (let x = ox + 8 + off; x <= ox + W - 8; x += 13) pts.push([x + rnd.range(-2, 2), y + rnd.range(-1.5, 1.5), rnd.range(10, 12), ri === rows.length - 1]);
    });
    for (const [x, , , last] of pts) if (last) { pc.box(Math.round(x - 2), base - 7, 4, 8, BARK, { top: false }); pc.set(Math.round(x - 3), base, BARK.b); pc.set(Math.round(x + 2), base, BARK.d); }
    pts.sort((a, b) => a[1] - b[1] || a[0] - b[0]);
    for (const [x, y, r] of pts) {
      pc.blob(x, y, r, r * 0.86, leaf, { sd: [3, 4] });
      // two bumps on the crown of each tree for a scalloped skyline
      pc.blob(x - r * 0.45, y - r * 0.55, r * 0.5, r * 0.42, leaf, { sd: [1, 2] });
      pc.blob(x + r * 0.4, y - r * 0.6, r * 0.45, r * 0.4, leaf, { sd: [1, 2] });
    }
    pc.leafMarks(0, 0, pc.w, pc.h, leaf.b, leaf.d, (o.seed || 7) * 3, 0.05);
    pc.leafMarks(0, 0, pc.w, pc.h, leaf.b, leaf.l, (o.seed || 7) * 3 + 1, 0.025);
    return { frames: [done(pc, [ox + W / 2, base, W / 2, 2.5])], ax: ox, ay: base, col: [0, -Hb + 2, W, Hb - 2] };
  },
  hedge(o) {
    const w = o.w || 2, W = w * TS, pc = new Pix(W + 4, 22), leaf = LEAF.green, base = 19;
    pc.box(2, 6, W, 13, leaf, { top: false });
    pc.hline(2, W + 1, base - 1, leaf.d); pc.hline(2, W + 1, base - 2, leaf.d);
    const rnd = new RNG(o.seed || 9);
    for (let x = 5; x < W + 1; x += 6) pc.blob(x + rnd.range(-0.5, 0.5), 7 + rnd.range(-0.5, 0.5), 4.2, 3.4, leaf, { sd: [1, 2] });
    pc.leafMarks(0, 8, pc.w, base - 3, leaf.b, leaf.d, w * 13 + (o.seed || 9), 0.08);
    pc.leafMarks(0, 3, pc.w, 10, leaf.b, leaf.l, w * 17, 0.05);
    return { frames: [done(pc, [W / 2 + 2, base, W / 2 + 2, 2])], ax: 2, ay: base, col: [0, -10, W, 10] };
  },
  rock(o) {
    const s = o.size || 1, W = Math.round(18 * s) + 2, H = Math.round(13 * s) + 2, pc = new Pix(W, H);
    const cx = W / 2, base = H - 2;
    pc.pgon([[cx - 7 * s, base], [cx - 8 * s, base - 4 * s], [cx - 4 * s, base - 9 * s], [cx + 2 * s, base - 10 * s], [cx + 7 * s, base - 6 * s], [cx + 8 * s, base]], STONE, { sd: [2, 2], rim: true });
    pc.line(Math.round(cx - 1), Math.round(base - 9 * s), Math.round(cx + 1), Math.round(base - 5 * s), STONE.d);
    pc.rect(Math.round(cx - 5 * s), Math.round(base - 8 * s), 3, 1, '#7ab85a'); pc.set(Math.round(cx - 4 * s), Math.round(base - 9 * s), '#9ad870');
    return { frames: [done(pc, [cx, base, 8 * s, 2])], ax: Math.round(cx), ay: base, col: [-Math.round(7 * s), -Math.round(5 * s), Math.round(14 * s), Math.round(6 * s)] };
  },
  stump(o) {
    const pc = new Pix(18, 15), cx = 9, base = 13;
    pc.pgon([[3, 5], [15, 5], [15, 11], [17, 13], [1, 13], [3, 11]], BARK, { sd: [2, 0] });
    pc.vline(6, 7, 12, BARK.d); pc.vline(11, 8, 11, BARK.d);
    const ring = tone('#e6b87c', 0.25, 0.3);
    pc.blob(9, 5, 6, 2.5, ring, { flat: true });
    pc.hline(6, 12, 5, ring.d); pc.set(9, 5, ring.d); pc.hline(4, 14, 7, BARK.d);
    return { frames: [done(pc, [cx, base, 8, 2])], ax: cx, ay: base, col: [-6, -4, 12, 5] };
  },
  log(o) {
    const pc = new Pix(32, 13), base = 11;
    pc.box(4, 2, 24, 9, BARK, { top: true });
    pc.hline(6, 24, 5, BARK.d); pc.hline(9, 20, 8, BARK.d);
    const ring = tone('#e6b87c', 0.25, 0.3);
    pc.blob(27, 6.5, 3, 4.5, ring, { flat: true }); pc.set(27, 6, ring.d); pc.set(27, 7, ring.d);
    pc.blob(4, 6.5, 2.5, 4.5, BARK, { flat: true }); pc.rect(4, 4, 1, 5, BARK.d);
    pc.set(14, 1, LEAF.green.b); pc.set(15, 0, LEAF.green.l); pc.set(15, 1, LEAF.green.b);
    return { frames: [done(pc, [16, base, 14, 2])], ax: 16, ay: base, col: [-12, -5, 24, 6] };
  },
  mushroom(o) {
    const c = o.color || '#e84a52', glow = !!o.glow, pc = new Pix(12, 13), base = 11;
    const cap = tone(c, 0.3, glow ? 0.55 : 0.3);
    pc.box(4, 6, 4, 5, WHITE, { top: false });
    pc.pgon([[1, 6.5], [2, 3], [4, 1.5], [8, 1.5], [10, 3], [11, 6.5]], cap, { sd: [1, 1], rim: glow });
    pc.hline(2, 9, 6, cap.d);
    pc.set(4, 3, '#fffbe8'); pc.set(5, 3, '#fffbe8'); pc.set(8, 4, '#fffbe8');
    return { frames: [done(pc, [6, base, 4, 1.5])], ax: 6, ay: base, col: null, glow: glow || undefined };
  },
  flowers(o) {
    const cols = pal(o.colors, ['#f07a9a', '#f2d24a', '#ffffff']);
    const frames = [];
    for (const sway of [0, 1]) {
      const pc = new Pix(16, 12), rnd = new RNG(o.seed || 1);
      for (let i = 0; i < 4; i++) {
        const x = 2 + Math.round(rnd.range(0, 11)), y = 2 + Math.round(rnd.range(0, 5)), sw = sway && (i & 1) ? 1 : 0;
        pc.line(x, y + 2, x - sw, 11, '#3e8e48');
        pc.set(x - 1 - sw, 9, '#58a84a');
        const c = cols[i % cols.length], fx = x + sw;
        pc.set(fx, y, c); pc.set(fx - 1, y + 1, c); pc.set(fx + 1, y + 1, c); pc.set(fx, y + 2, c);
        pc.set(fx, y + 1, '#f8c838');
      }
      pc.outline('#2f6a3c');
      frames.push(pc.toCanvas());
    }
    return { frames, fps: 1.2, ax: 8, ay: 11, col: null, flat: true };
  },
  tuft(o) {
    const frames = [];
    for (const sway of [0, 1]) {
      const pc = new Pix(9, 7);
      const c = o.dark ? '#3e8e48' : '#4f9c46', c2 = '#8ad468';
      pc.line(1, 6, 1 + sway, 3, c); pc.line(3, 6, 3 + sway, 1, c); pc.line(4, 6, 4 + sway, 2, c2); pc.line(6, 6, 7 + sway, 3, c);
      frames.push(pc.toCanvas());
    }
    return { frames, fps: 1.1, ax: 4, ay: 6, col: null, flat: true };
  },
  lilypad(o) {
    const pc = new Pix(14, 9), lt = tone('#4ca850', 0.3, 0.3);
    pc.blob(7, 4.5, 6, 3.5, lt, { sd: [1, 1] });
    pc.line(7, 4, 12, 3, '#2e7a3e'); pc.set(12, 2, '#00000000');
    for (const [x, y] of [[12, 2], [13, 3], [11, 2]]) pc.clear(x, y);
    if (o.flower) { const f = tone('#f8b4cc', 0.25, 0.4); pc.rect(4, 2, 3, 2, f.b); pc.set(5, 1, f.l); pc.set(6, 3, f.d); pc.set(5, 2, '#f8e070'); }
    pc.outline('#1e5a5a');
    return { frames: [pc.toCanvas()], ax: 7, ay: 6, col: null, flat: true };
  },
  reeds(o) {
    const frames = [];
    for (const sway of [0, 1]) {
      const pc = new Pix(13, 19), base = 18;
      for (let i = 0; i < 5; i++) { const x = 2 + i * 2; pc.line(x, base, x + sway * ((i & 1) ? 1 : -1), 5 + (i % 3) * 3, i & 1 ? '#3e8a42' : '#5aa84c'); }
      const ct = tone('#8a5a3c', 0.3, 0.3);
      for (const [x, y] of [[4 + sway, 4], [9 - sway, 6]]) { pc.rect(x - 1, y, 2, 4, ct.b); pc.set(x, y + 3, ct.d); pc.set(x - 1, y, ct.l); pc.set(x - 1, y - 1, '#5aa84c'); }
      pc.outline('#1f3a30');
      frames.push(pc.toCanvas());
    }
    return { frames, fps: 0.9, ax: 6, ay: 18, col: [-4, -3, 8, 4] };
  },

  // ================================================================ park furniture
  bench(o) {
    const pc = new Pix(34, 23), wood = tone(o.color || '#c47a44', 0.3, 0.3), base = 21;
    pc.box(3, 13, 2, 8, IRON, { top: false }); pc.box(29, 13, 2, 8, IRON, { top: false });
    pc.box(4, 2, 2, 11, IRON, { top: false }); pc.box(28, 2, 2, 11, IRON, { top: false });
    pc.box(2, 3, 30, 3, wood); pc.box(2, 7, 30, 3, wood);
    if (o.broken) { for (let x = 12; x < 20; x++) for (let y = 3; y < 6; y++) pc.clear(x, y); pc.set(12, 5, wood.d); pc.set(19, 3, wood.d); }
    pc.box(1, 12, 32, 3, wood); pc.hline(1, 32, 15, wood.d);
    pc.rect(1, 15, 32, 1, wood.dd);
    return { frames: [done(pc, [17, base, 15, 2])], ax: 17, ay: base, col: [-14, -8, 28, 9] };
  },
  picnic(o) {
    const pc = new Pix(40, 28), wood = tone('#c88a4e', 0.3, 0.3), base = 26;
    pc.box(2, 18, 36, 4, wood); pc.box(5, 22, 2, 4, wood, { top: false }); pc.box(33, 22, 2, 4, wood, { top: false });
    pc.box(4, 6, 32, 10, wood); for (let x = 12; x < 36; x += 8) pc.vline(x, 7, 14, wood.d);
    pc.box(8, 16, 2, 4, wood, { top: false }); pc.box(30, 16, 2, 4, wood, { top: false });
    pc.box(6, 1, 28, 4, wood);
    // checked cloth
    for (let y = 7; y < 14; y++) for (let x = 14; x < 26; x++) pc.set(x, y, ((x >> 1) + (y >> 1)) & 1 ? '#e84a52' : '#fffbe8');
    pc.hline(14, 25, 14, '#b8303c');
    return { frames: [done(pc, [20, base, 19, 2])], ax: 20, ay: base, col: [-18, -18, 36, 19] };
  },
  lamp(o) {
    const pc = new Pix(14, 48), base = 46, lit = !!o.lit;
    const iron = tone('#4a4a68', 0.3, 0.3);
    pc.box(4, base - 4, 6, 4, iron);
    pc.box(6, 12, 2, base - 15, iron, { top: false });
    pc.hline(5, 8, 14, iron.l);
    const glassT = tone(lit ? '#fff2a0' : '#e8e4d0', 0.25, 0.5);
    pc.pgon([[2, 10], [12, 10], [10, 3], [4, 3]], iron, { sd: [1, 1] });
    pc.rect(4, 5, 6, 5, glassT.b); pc.rect(4, 5, 2, 1, glassT.l); pc.vline(9, 5, 9, glassT.d); pc.vline(7, 5, 9, iron.b);
    pc.rect(5, 1, 4, 2, iron.b); pc.set(6, 0, iron.b);
    pc.rect(3, 11, 8, 1, iron.d);
    return { frames: [done(pc, [7, base, 5, 1.5])], ax: 7, ay: base, col: [-3, -2, 6, 4], glow: lit || undefined };
  },
  trashcan(o) {
    const c = tone(o.color || '#4e8a5a', 0.3, 0.3), pc = new Pix(16, 19), base = 17;
    if (o.tipped) {
      const p2 = new Pix(22, 14), b2 = 12;
      p2.box(3, 3, 14, 9, c); for (let x = 6; x < 16; x += 3) p2.vline(x, 4, 10, c.d);
      p2.blob(17, 7.5, 2.5, 4.5, DARK, { flat: true });
      p2.rect(17, 5, 1, 5, '#2a2838');
      p2.rect(19, 9, 2, 2, '#e8e0c8'); p2.set(20, 8, '#c0b8a0'); p2.rect(1, 10, 2, 2, '#b8d8a0');
      return { frames: [done(p2, [11, b2, 10, 2])], ax: 11, ay: b2, col: [-8, -5, 16, 6] };
    }
    pc.box(3, 5, 10, 12, c); for (let x = 5; x < 12; x += 2) pc.vline(x, 7, 15, c.d);
    pc.box(2, 3, 12, 3, c); pc.rect(6, 1, 4, 2, c.d);
    return { frames: [done(pc, [8, base, 6, 1.5])], ax: 8, ay: base, col: [-6, -4, 12, 5] };
  },
  sign(o) {
    const pc = new Pix(22, 24), wood = tone(o.color || '#c88a4e', 0.3, 0.3), base = 22;
    pc.box(10, 12, 3, 10, wood, { top: false });
    pc.box(1, 2, 20, 12, wood);
    pc.rect(3, 4, 16, 8, o.face || '#f6ead2');
    pc.hline(5, 15, 6, '#8a7a6a'); pc.hline(5, 13, 9, '#8a7a6a');
    return { frames: [done(pc, [11, base, 5, 1.5])], ax: 11, ay: base, col: [-4, -3, 8, 4] };
  },
  noticeboard(o) {
    const pc = new Pix(30, 30), wood = tone('#a86a40', 0.3, 0.3), base = 28;
    pc.box(3, 16, 3, 12, wood, { top: false }); pc.box(24, 16, 3, 12, wood, { top: false });
    pc.pgon([[0, 4], [15, 0], [30, 4], [28, 5], [2, 5]], tone('#c85a48'), { sd: [0, 1] });
    pc.box(1, 5, 28, 15, wood);
    pc.rect(3, 7, 24, 11, '#d8b47c');
    const cs = ['#fffbe8', '#bfe0f8', '#f8c8d8', '#fff2b0'];
    [[4, 8, 7, 8], [12, 8, 6, 6], [19, 9, 7, 7], [12, 14, 6, 3]].forEach(([x, y, w, h], i) => {
      pc.rect(x, y, w, h, cs[i]); pc.hline(x + 1, x + w - 2, y + 2, '#9a8a8a'); pc.set(x + w / 2 | 0, y, '#e84a52');
    });
    return { frames: [done(pc, [15, base, 13, 1.5])], ax: 15, ay: base, col: [-13, -3, 26, 4] };
  },
  // payphone on a post - the save point; its light blinks
  phone(o) {
    const frames = [], body = tone(o.color || '#4a7ae8', 0.3, 0.3);
    for (const blink of [0, 1]) {
      const pc = new Pix(18, 36), base = 34;
      pc.box(7, 22, 4, 12, METAL, { top: false });
      pc.box(5, base - 2, 8, 2, METAL);
      pc.box(2, 4, 14, 20, body);
      pc.pgon([[1, 5], [17, 5], [15, 1], [3, 1]], tone(mix(o.color || '#4a7ae8', SHADE_TO, 0.25)), { sd: [1, 1] });
      // little phone icon on the hood
      pc.hline(7, 10, 2, '#fffbe8'); pc.set(6, 3, '#fffbe8'); pc.set(11, 3, '#fffbe8');
      pc.rect(4, 7, 10, 6, '#d8ecf8'); pc.hline(5, 12, 9, '#9ab8d0'); pc.hline(5, 10, 11, '#9ab8d0');
      // handset
      pc.rect(3, 14, 2, 8, DARK.b); pc.set(3, 14, DARK.l); pc.rect(2, 14, 1, 2, DARK.b); pc.rect(2, 20, 1, 2, DARK.b);
      // keypad
      for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) pc.set(8 + i * 2, 15 + j * 2, '#fffbe8');
      pc.rect(13, 15, 1, 3, DARK.b);
      // the light
      pc.rect(13, 1, 2, 2, blink ? '#ff5a5a' : '#7a2a3a'); if (blink) pc.set(13, 1, '#ffd0c0');
      frames.push(done(pc, [9, base, 6, 1.5]));
    }
    return { frames, fps: 1.5, ax: 9, ay: 34, col: [-7, -4, 14, 5] };
  },
  mailbox(o) {
    const pc = new Pix(14, 21), base = 19, c = tone(o.color || '#4a64c8', 0.3, 0.3);
    pc.box(5, 10, 3, 9, BARK, { top: false });
    pc.rect(1, 4, 11, 7, c.b); pc.hline(2, 10, 3, c.b); pc.hline(3, 9, 2, c.l); pc.hline(2, 10, 3, c.l);
    pc.hline(1, 11, 10, c.d); pc.vline(11, 4, 10, c.d);
    pc.vline(4, 4, 9, c.d);
    pc.rect(11, 1, 2, 5, RED.b); pc.set(11, 1, RED.l);
    return { frames: [done(pc, [6, base, 4, 1.5])], ax: 6, ay: base, col: [-3, -3, 7, 4] };
  },
  hydrant(o) {
    const pc = new Pix(12, 15), base = 13, r = RED;
    pc.box(3, 5, 6, 8, r); pc.vline(4, 6, 11, r.l);
    pc.box(1, 7, 10, 3, r);
    pc.pgon([[3, 5], [9, 5], [8, 2], [4, 2]], r, { sd: [1, 1] });
    pc.rect(5, 1, 2, 1, r.d);
    pc.box(2, 12, 8, 2, r, { top: false });
    pc.set(6, 8, YEL.b);
    return { frames: [done(pc, [6, base, 5, 1.5])], ax: 6, ay: base, col: [-4, -3, 8, 4] };
  },
  // wooden picket fence, horizontal run of w tiles (left anchored)
  fence(o) {
    const w = o.w || 2, W = w * TS, pc = new Pix(W + 2, 19), base = 17, wood = tone(o.color || '#f4ece0', 0.25, 0.25);
    pc.box(1, 6, W, 2, wood, { top: false }); pc.box(1, 12, W, 2, wood, { top: false });
    for (let x = 1; x < W; x += 4) pc.pgon([[x, base], [x + 3, base], [x + 3, 3], [x + 1.5, 1.5], [x, 3]], wood, { sd: [1, 0] });
    return { frames: [done(pc)], ax: 1, ay: base, col: [0, -4, W, 5] };
  },
  fenceV(o) {
    const h = Math.max(1, Math.round(o.h || 2)), Hh = h * TS, pc = new Pix(10, Hh + 16), wood = tone(o.color || '#f4ece0', 0.25, 0.25), base = Hh + 14;
    // two continuous rails with slats between them (a picket run seen from above)
    pc.rect(2, 4, 2, base - 5, wood.l); pc.rect(6, 4, 2, base - 5, wood.b);
    for (let y = 6; y < base - 2; y += 3) pc.hline(4, 5, y, wood.d);
    for (let y = 3; y < base - 4; y += TS) { pc.box(1, y, 8, 4, wood); pc.set(4, y, '#fffbe8'); }
    pc.box(1, base - 4, 8, 4, wood);
    const c = done(pc); vShadow(c, 9, 4, base);
    return { frames: [c], ax: 5, ay: base, col: [-3, -Hh, 6, Hh] };
  },
  chainfence(o) {
    const w = o.w || 2, W = w * TS, pc = new Pix(W + 2, 26), base = 24;
    for (let y = 4; y < base - 1; y++) for (let x = 1; x < W; x++) if (((x + y) % 4 === 0) || ((x - y + 400) % 4 === 0)) pc.set(x, y, '#b4b4c8');
    for (let x = 0; x <= W; x += TS) pc.box(Math.min(x, W - 2), 2, 2, base - 2, METAL, { top: true });
    pc.box(0, 2, W + 2, 2, METAL, { side: false });
    if (o.tape) { for (let x = 0; x < W + 2; x++) { pc.set(x, 11, ((x >> 2) & 1) ? '#2a2838' : '#f2d24a'); pc.set(x, 12, ((x >> 2) & 1) ? '#2a2838' : '#f2d24a'); pc.set(x, 13, ((x >> 2) & 1) ? '#1a1828' : '#c8a028'); } }
    return { frames: [done(pc)], ax: 0, ay: base, col: [0, -5, W + 2, 6] };
  },
  // big round 3-tier fountain (~6x4 tiles), animated water
  fountain(o) {
    const frames = [], W = 98, H = 82, cx = 49, base = 76;
    for (let f = 0; f < 6; f++) {
      const pc = new Pix(W, H);
      const st = tone('#cac6dc', 0.28, 0.3), wt = tone('#5aa4e8', 0.3, 0.4);
      // basin rim + front wall
      pc.blob(cx, 60, 46, 15, st, { sd: [2, 3] });
      pc.rect(3, 60, 92, 10, st.b); pc.blob(cx, 70, 46, 6, st, { sd: [2, 2] });
      for (let x = 3; x < 95; x++) { if (pc.get(x, 66) === rgbaOf(st.b)) pc.set(x, 66, st.d); }
      for (let x = 9; x < 92; x += 10) pc.vline(x, 62, 71, st.d);
      pc.blob(cx, 59, 42, 12, wt, { flat: true });
      pc.ellipseFn(cx, 59, 42, 12, (x, y, nx, ny) => ny < -0.75 ? wt.d : null);
      // ripples
      for (let k = 0; k < 3; k++) {
        const rr = (f / 6 + k / 3) % 1;
        for (let a = 0; a < TAU; a += 0.05) {
          const x = cx + Math.cos(a) * (12 + rr * 26), y = 60 + Math.sin(a) * (3.5 + rr * 7);
          if (Math.sin(a) > -0.2 && hash2(Math.round(a * 20), k, f) > 0.35) pc.set(Math.round(x), Math.round(y), wt.l);
        }
      }
      // pillar + middle bowl
      pc.box(cx - 4, 34, 8, 25, st, { top: false }); pc.vline(cx - 3, 36, 57, st.l);
      pc.blob(cx, 34, 17, 5, st, { sd: [1, 2] }); pc.blob(cx, 33, 14, 3, wt, { flat: true });
      pc.box(cx - 2, 20, 4, 13, st, { top: false });
      pc.blob(cx, 20, 8, 3, st, { sd: [1, 1] }); pc.blob(cx, 19.5, 6, 1.6, wt, { flat: true });
      // falling sheets from the middle bowl
      for (let x = cx - 15; x <= cx + 15; x += 2) {
        if (Math.abs(x - cx) < 5) continue;
        for (let y = 37; y < 56; y++) if (((y + f * 2 + x) % 6) < 3 && y > 37 + Math.abs(x - cx) * 0.2) pc.set(x, y, (y + f) % 6 === 0 ? '#ffffff' : wt.l);
      }
      // top spout
      for (let k = 0; k < 10; k++) {
        const a = (k / 10) * TAU, ph = (f / 6 + k * 0.17) % 1;
        for (let t = 0; t <= 1; t += 0.07) {
          const x = cx + Math.cos(a) * t * 10, y = 16 - Math.sin(t * Math.PI) * 8 + t * 14 + Math.sin(a) * t * 2;
          if (((t + ph) % 0.4) < 0.24) pc.set(Math.round(x), Math.round(y), (k & 1) ? '#ffffff' : '#cdeafa');
        }
      }
      pc.rect(cx - 1, 6 + (f % 2), 2, 6, '#e6f6ff'); pc.set(cx, 5 + (f % 2), '#ffffff');
      frames.push(done(pc, [cx, base - 2, 47, 5]));
    }
    return { frames, fps: 8, ax: cx, ay: base - 2, col: [-46, -26, 92, 28] };
  },
  // founder statue on a plinth (~2x4 tiles)
  statue(o) {
    const pc = new Pix(34, 66), base = 64, cx = 17;
    const st = tone('#b8b4cc', 0.28, 0.3), br = tone('#7aaa98', 0.34, 0.32);
    pc.box(4, 44, 26, 20, st); pc.box(2, 40, 30, 5, st); pc.box(3, base - 3, 28, 3, st);
    pc.rect(8, 49, 18, 8, '#d8d4e4'); pc.hline(10, 23, 51, st.d); pc.hline(11, 22, 54, st.d);
    // the founder: long coat, one arm raised with a pointing finger, scroll in the other
    pc.pgon([[10, 40], [24, 40], [22, 22], [12, 22]], br, { sd: [2, 0], rim: true }); // coat
    pc.vline(17, 26, 39, br.d); pc.hline(12, 22, 30, br.d);
    pc.rect(13, 38, 3, 2, br.d); pc.rect(19, 38, 3, 2, br.d);
    pc.pgon([[12, 23], [14, 22], [10, 10], [8, 11]], br, { sd: [1, 0] }); // raised arm
    pc.rect(8, 7, 2, 4, br.b); pc.set(8, 6, br.l);
    pc.pgon([[22, 23], [24, 24], [26, 31], [24, 32]], br, { sd: [1, 0] });
    pc.rect(23, 31, 6, 3, '#e8e0c4'); pc.set(28, 31, '#c8c0a4');
    pc.blob(17, 17, 4.5, 5, br, { sd: [1, 1] }); // head
    pc.rect(13, 12, 9, 2, br.d); pc.rect(14, 10, 7, 2, br.b); // hat
    pc.set(16, 17, br.dd); pc.set(19, 17, br.dd); pc.hline(16, 19, 20, br.d); // face
    if (o.pigeon) { const pg = tone('#9a9ab8', 0.3, 0.3); pc.rect(7, 3, 4, 3, pg.b); pc.set(7, 2, pg.b); pc.set(6, 2, pg.b); pc.set(5, 3, '#f8a838'); pc.set(6, 2, '#2a1d3a'); pc.hline(8, 10, 5, pg.d); pc.rect(10, 3, 2, 1, pg.d); }
    return { frames: [done(pc, [cx, base, 15, 2])], ax: cx, ay: base, col: [-14, -20, 28, 21] };
  },
  // The Old Oak: huge landmark tree (~7x8 tiles), gentle sway
  oak(o) {
    const frames = [], W = 126, H = 142, cx = 63, base = 136;
    const bark = tone('#7a4e36', 0.32, 0.22), leaf = LEAF.green;
    for (const sway of [0, 1]) {
      const pc = new Pix(W, H);
      // roots
      pc.pgon([[cx - 12, base - 14], [cx - 30, base + 1], [cx - 18, base + 1], [cx - 6, base - 6]], bark, { sd: [1, 1] });
      pc.pgon([[cx + 12, base - 14], [cx + 32, base + 2], [cx + 20, base + 2], [cx + 6, base - 6]], bark, { sd: [1, 1] });
      pc.pgon([[cx - 4, base - 6], [cx - 12, base + 3], [cx - 4, base + 3]], bark, { sd: [1, 0] });
      // trunk + two main limbs
      pc.pgon([[cx - 12, base], [cx + 12, base], [cx + 9, base - 50], [cx + 6, base - 58], [cx - 6, base - 58], [cx - 9, base - 50]], bark, { sd: [4, 0], rim: true });
      pc.thick(cx - 3, base - 52, cx - 28, base - 76, 3.2, bark.b); pc.thick(cx + 3, base - 52, cx + 30, base - 74, 3.2, bark.b);
      pc.line(cx - 26, base - 74, cx - 4, base - 54, bark.d); pc.line(cx + 28, base - 72, cx + 4, base - 54, bark.d);
      // bark grooves
      for (const [x0, y0, y1] of [[-6, -48, -8], [-1, -54, -18], [4, -46, -4], [7, -36, -12]]) pc.vline(cx + x0, base + y0, base + y1, bark.d);
      pc.vline(cx - 9, base - 46, base - 6, bark.l);
      // knothole (a little door-like hollow - this tree is important)
      pc.blob(cx + 2, base - 26, 4, 5.5, tone('#2a1820', 0.2, 0.2), { flat: true });
      pc.hline(cx - 2, cx + 6, base - 20, bark.l);
      // canopy: three big masses
      canopy(pc, cx - 28, base - 86, 28, 24, leaf, 31, { sway, n: 10 });
      canopy(pc, cx + 28, base - 84, 28, 24, leaf, 32, { sway, n: 10 });
      canopy(pc, cx, base - 98, 36, 26, leaf, 33, { sway, n: 12 });
      frames.push(done(pc, [cx, base - 1, 42, 5]));
    }
    return { frames, fps: 0.5, ax: cx, ay: base, col: [-14, -8, 28, 10] };
  },
  swings(o) {
    const frames = [], frameT = tone('#e84a52', 0.3, 0.3);
    for (let f = 0; f < 4; f++) {
      const pc = new Pix(42, 38), base = 36;
      pc.line(4, base, 9, 3, frameT.b); pc.line(5, base, 10, 3, frameT.d); pc.line(13, base, 9, 3, frameT.b);
      pc.line(38, base, 33, 3, frameT.b); pc.line(37, base, 32, 3, frameT.d); pc.line(29, base, 33, 3, frameT.b);
      pc.box(7, 2, 28, 3, frameT);
      const sw = Math.round(Math.sin(f / 4 * TAU) * 2);
      for (const x of [16, 26]) {
        pc.line(x - 2, 5, x - 2 + sw, 24, '#5a5a70'); pc.line(x + 2, 5, x + 2 + sw, 24, '#5a5a70');
        pc.box(x - 3 + sw, 24, 7, 2, DARK, { top: false });
      }
      frames.push(done(pc, [21, base, 19, 2]));
    }
    return { frames, fps: 3, ax: 21, ay: 36, col: [-19, -4, 38, 5] };
  },
  slide(o) {
    const pc = new Pix(40, 36), base = 34;
    pc.box(4, 10, 2, 24, METAL, { top: false }); pc.box(13, 10, 2, 24, METAL, { top: false });
    for (let y = 13; y < 33; y += 4) pc.hline(5, 13, y, METAL.d);
    pc.box(2, 7, 15, 4, tone('#4a7ae8'));
    const sl = tone('#f2c43a', 0.28, 0.35);
    pc.pgon([[15, 8], [20, 8], [38, 30], [38, 34], [33, 34]], sl, { sd: [0, 2], rim: true });
    pc.line(19, 9, 37, 31, sl.l);
    return { frames: [done(pc, [20, base, 18, 2])], ax: 20, ay: base, col: [-17, -6, 36, 7] };
  },
  dock(o) {
    const w = o.w || 3, W = w * TS, pc = new Pix(W, 16), wood = tone('#b47a48', 0.3, 0.25);
    for (let x = 0; x < W; x += 6) { pc.box(x, 0, 5, 12, wood, { side: true }); pc.set(x + 1, 3, wood.d); pc.set(x + 3, 9, wood.d); }
    const post = tone('#7a4e30', 0.3, 0.2);
    pc.box(1, 10, 3, 6, post); pc.box(W - 4, 10, 3, 6, post);
    pc.outline(INK);
    return { frames: [pc.toCanvas()], ax: 0, ay: 0, col: null, flat: true };
  },
};

// ================================================================== SUBURB + CITY
  Object.assign(BUILD, {
    // ============================================================== suburb
    // House of w tiles: siding facade (~2 tiles) under a hip roof (~2 tiles).
    // anchor = bottom-centre of the facade; door.x = door centre offset from anchor.
    house(o) {
      const w = o.w || 5, W = w * TS, wallH = 32, roofH = 30, pad = o.lab ? 16 : 10;
      const x0 = 4, roofTop = pad, wallTop = pad + roofH, base = wallTop + wallH;
      const pc = new Pix(W + 8, base + 3);
      const wall = tone(o.wall || '#f2e2c0', 0.22, 0.3), roof = tone(o.roof || '#d85a4a', 0.3, 0.25);
      const trim = M.WHITE, shut = tone(o.shutter || '#4a7a5a', 0.3, 0.25);
      // ---- facade
      pc.rect(x0, wallTop, W, wallH, wall.b);
      const sid = mix(wall.b, wall.d, 0.55);
      for (let y = wallTop + 5; y < base - 3; y += 4) pc.hline(x0 + 2, x0 + W - 3, y, sid);
      pc.rect(x0, wallTop, W, 2, wall.d); // shadow under the eaves
      pc.box(x0, wallTop + 2, 2, wallH - 2, trim, { top: false, bottom: false }); // corner boards
      pc.box(x0 + W - 2, wallTop + 2, 2, wallH - 2, trim, { top: false, bottom: false });
      pc.box(x0, base - 3, W, 3, M.STONE, { side: false }); // foundation
      // ---- door
      const dcx = x0 + Math.round(W * (o.doorAt ?? 0.5)), dw = 10, dh = 18;
      const dx = dcx - dw / 2, dy = base - 2 - dh;
      const dt = tone(o.door || '#8a4a3a', 0.3, 0.25);
      pc.rect(dx - 2, dy - 2, dw + 4, dh + 2, trim.b); pc.hline(dx - 2, dx + dw + 1, dy - 2, trim.l); pc.vline(dx + dw + 1, dy - 1, base - 3, trim.d);
      pc.pgon([[dx - 3, dy - 2], [dx + dw + 3, dy - 2], [dx + dw + 1, dy - 5], [dx - 1, dy - 5]], trim, { sd: [1, 1] }); // pediment
      pc.box(dx, dy, dw, dh, dt, { bottom: false });
      pc.rect(dx + 2, dy + 2, 2, 4, dt.d); pc.rect(dx + 6, dy + 2, 2, 4, dt.d); pc.rect(dx + 2, dy + 9, 2, 5, dt.d); pc.rect(dx + 6, dy + 9, 2, 5, dt.d);
      pc.set(dx + dw - 2, dy + 9, '#f2d24a');
      pc.box(dx - 3, base - 2, dw + 6, 2, M.STONE, { side: true }); // step
      // ---- windows with shutters + flower boxes
      const spots = [];
      for (const [a, b] of [[x0 + 2, dx - 4], [dx + dw + 4, x0 + W - 2]]) {
        const len = b - a, n = Math.floor(len / 19);
        if (n) for (let i = 0; i < n; i++) spots.push([Math.round(a + len * (i + 0.5) / n - 6), 12, true]);
        else if (len >= 10) spots.push([Math.round(a + len / 2 - 4), 8, false]);
      }
      const wy = wallTop + 6;
      for (const [wx, winW, sh] of spots) {
        if (sh) {
          pc.box(wx - 3, wy, 3, 13, shut, { top: false }); pc.box(wx + winW, wy, 3, 13, shut, { top: false });
          for (let y = wy + 2; y < wy + 12; y += 2) { pc.set(wx - 2, y, shut.d); pc.set(wx + winW + 1, y, shut.d); }
        }
        pc.rect(wx, wy, winW, 13, trim.b);
        pc.glass(wx + 1, wy + 1, winW - 2, 11, '#8ac4ec');
        pc.vline(wx + winW / 2, wy + 1, wy + 11, trim.b); pc.hline(wx + 1, wx + winW - 2, wy + 6, trim.b);
        pc.hline(wx - 1, wx + winW, wy + 13, trim.d);
        if (o.flowerbox !== false) {
          const fb = tone('#a86a40', 0.3, 0.25);
          pc.box(wx - 1, wy + 14, winW + 2, 3, fb);
          const fc = ['#f07a9a', '#f2d24a', '#ffffff', '#e84a52'];
          for (let k = 0; k < winW; k += 2) { pc.set(wx + k, wy + 13, '#4f9c46'); pc.set(wx + k + 1, wy + 13, fc[(k / 2 + wx) % 4]); }
        }
      }
      // ---- hip roof: front slope trapezoid + lit/shaded hip ends
      const ex0 = x0 - 3, ex1 = x0 + W + 2, eaveY = wallTop + 1;
      const inset = Math.min(roofH - 4, Math.round(W * 0.22));
      const rx0 = x0 + inset, rx1 = x0 + W - 1 - inset;
      pc.pgon([[ex0, eaveY + 1], [ex1 + 1, eaveY + 1], [rx1 + 1, roofTop], [rx0, roofTop]], roof, { flat: true });
      // hip side faces (left lit, right shade) between the trapezoid edge and a steeper hip line
      for (let y = roofTop; y <= eaveY; y++) {
        const t = (y - roofTop) / (eaveY - roofTop);
        const xl = Math.round(rx0 + (ex0 - rx0) * t), xr = Math.round(rx1 + (ex1 - rx1) * t);
        const hl = Math.round(rx0 + (ex0 + 7 - rx0) * t), hr = Math.round(rx1 + (ex1 - 7 - rx1) * t);
        for (let x = xl; x < hl; x++) pc.set(x, y, roof.l);
        for (let x = hr + 1; x <= xr; x++) pc.set(x, y, roof.d);
        if (y > roofTop) { pc.set(hl, y, roof.dd); pc.set(hr, y, roof.dd); }
      }
      // shingle courses: flat bands with staggered tab ticks
      let row = 0;
      for (let y = roofTop + 5; y < eaveY - 1; y += 5, row++) {
        const t = (y - roofTop) / (eaveY - roofTop);
        const hl = Math.round(rx0 + (ex0 + 7 - rx0) * t), hr = Math.round(rx1 + (ex1 - 7 - rx1) * t);
        pc.hline(hl + 1, hr - 1, y, roof.d);
        for (let x = hl + 3 + (row & 1) * 3; x < hr - 1; x += 6) { pc.set(x, y - 1, roof.d); pc.set(x, y - 2, roof.d); }
      }
      pc.hline(rx0 + 1, rx1, roofTop, roof.l); // ridge highlight
      pc.box(ex0, eaveY, ex1 - ex0 + 1, 3, tone(mix(roof.b, '#2a1846', 0.25), 0.3, 0.2), { top: false }); // fascia
      // ---- chimney
      if (o.chimney !== false) {
        const ccx = x0 + Math.round(W * 0.74), ch = tone('#b85a48', 0.3, 0.25);
        const t = Math.max(0, Math.min(1, (ccx - rx1) / (ex1 - 7 - rx1)));
        const ybot = rx1 < ccx ? Math.round(roofTop + t * (eaveY - roofTop)) + 2 : roofTop + 4;
        pc.box(ccx, roofTop - 7, 7, ybot - (roofTop - 7), ch, { top: false });
        for (let y = roofTop - 5; y < ybot; y += 3) pc.hline(ccx, ccx + 5, y, ch.d);
        for (let y = roofTop - 4; y < ybot; y += 6) { pc.set(ccx + 3, y, ch.d); pc.set(ccx + 3, y + 1, ch.d); }
        pc.box(ccx - 1, roofTop - 9, 9, 2, M.STONE);
      }
      // ---- gable dormer
      if (o.dormer !== false && W >= 64) {
        const gx = x0 + Math.round(W * (o.doorAt != null && Math.abs(o.doorAt - 0.5) > 0.1 ? 1 - o.doorAt : 0.5));
        const gb = eaveY - 3, pk = Math.max(roofTop, gb - 19);
        pc.rect(gx - 7, gb - 11, 14, 11, wall.b);
        pc.rect(gx - 4, gb - 9, 8, 8, trim.b); pc.glass(gx - 3, gb - 8, 6, 6, '#8ac4ec'); pc.vline(gx, gb - 8, gb - 3, trim.b);
        pc.hline(gx - 7, gx + 6, gb - 11, wall.d);
        pc.pgon([[gx - 10, gb - 10], [gx + 11, gb - 10], [gx + 0.5, pk]], roof, { flat: true });
        pc.line(gx - 10, gb - 11, gx, pk, roof.l); pc.line(gx - 9, gb - 11, gx, pk + 1, roof.l);
        pc.line(gx + 10, gb - 11, gx + 1, pk + 1, roof.dd);
        pc.hline(gx - 10, gx + 10, gb - 10, roof.dd);
        pc.hline(gx - 7, gx + 6, gb, wall.d);
      }
      // ---- the lab: antenna + satellite dish
      if (o.lab) {
        const ax = rx0 + 3;
        pc.vline(ax, roofTop - 14, roofTop, M.METAL.d); pc.vline(ax - 1, roofTop - 14, roofTop, M.METAL.b);
        pc.hline(ax - 4, ax + 3, roofTop - 10, M.METAL.b); pc.hline(ax - 3, ax + 2, roofTop - 7, M.METAL.b);
        pc.rect(ax - 2, roofTop - 16, 3, 2, '#ff4a4a'); pc.set(ax - 2, roofTop - 16, '#ffc0b0');
        const sx = rx0 + 14, sy = roofTop + 8;
        pc.vline(sx, sy, sy + 5, M.METAL.d);
        pc.blob(sx, sy - 1, 6, 4, M.WHITE, { sd: [1, 1] });
        pc.ellipse(sx + 1, sy - 2, 3.5, 2.2, M.WHITE.d); pc.set(sx + 1, sy - 2, M.DARK.b); pc.line(sx + 1, sy - 2, sx + 4, sy - 6, M.METAL.d);
      }
      const ax = Math.round(x0 + W / 2);
      return {
        frames: [done(pc)], ax, ay: base,
        col: [-W / 2, -(wallH + roofH - 10), W, wallH + roofH - 10],
        door: { x: dcx - ax, w: dw },
      };
    },
    car(o) {
      const pc = new Pix(46, 28), base = 26, body = tone(o.color || '#e84a52', 0.3, 0.35);
      // lower body
      pc.pgon([[2, 13], [8, 11], [38, 11], [44, 13], [44, 21], [2, 21]], body, { sd: [0, 2], rim: true });
      // cabin
      pc.pgon([[10, 11], [14, 3], [32, 3], [37, 11]], body, { sd: [1, 0] });
      pc.hline(14, 31, 3, body.l);
      pc.pgon([[13, 10], [16, 5], [23, 5], [23, 10]], tone('#9ad0f4', 0.25, 0.5), { flat: true });
      pc.pgon([[25, 10], [25, 5], [31, 5], [34, 10]], tone('#9ad0f4', 0.25, 0.5), { flat: true });
      pc.set(17, 6, '#e6f6ff'); pc.set(18, 6, '#e6f6ff'); pc.set(26, 6, '#e6f6ff');
      // door seam + handle, side stripe
      pc.vline(24, 11, 19, body.dd); pc.rect(20, 13, 2, 1, body.d); pc.rect(27, 13, 2, 1, body.d);
      pc.hline(3, 43, 16, body.d);
      // bumpers + lights
      pc.box(1, 18, 5, 3, M.METAL); pc.box(41, 18, 5, 3, M.METAL);
      pc.rect(42, 13, 2, 3, '#fff2a0'); pc.rect(2, 13, 2, 3, '#e84a52');
      // wheels
      for (const wx of [11, 35]) {
        pc.blob(wx, 21, 4.5, 4.5, M.DARK, { sd: [1, 1] });
        pc.rect(wx - 1, 20, 3, 3, M.METAL.b); pc.set(wx - 1, 20, M.METAL.l);
      }
      const c = done(pc, [23, base - 1, 21, 2]);
      return { frames: [o.flip ? flipC(c) : c], ax: 23, ay: base - 1, col: [-20, -9, 40, 10] };
    },
    pickup(o) {
      const pc = new Pix(56, 32), base = 30, body = tone(o.color || '#f2f0f4', 0.25, 0.3);
      // bed + cab lower
      pc.pgon([[2, 14], [52, 14], [54, 16], [54, 24], [2, 24]], body, { sd: [0, 2], rim: true });
      pc.rect(3, 12, 24, 2, body.d); pc.hline(3, 26, 12, body.b); // bed rail
      pc.vline(27, 14, 22, body.dd);
      // cab
      pc.pgon([[29, 14], [31, 4], [42, 4], [49, 14]], body, { sd: [1, 0] });
      pc.hline(31, 41, 4, body.l);
      pc.pgon([[32, 13], [33, 6], [41, 6], [46, 13]], tone('#9ad0f4', 0.25, 0.5), { flat: true });
      pc.set(35, 7, '#e6f6ff'); pc.set(36, 7, '#e6f6ff');
      pc.rect(36, 16, 2, 1, body.d);
      if (o.logo) {
        const lt = tone('#f2d24a', 0.3, 0.3);
        pc.box(6, 16, 18, 6, lt); pc.hline(8, 21, 18, lt.dd); pc.hline(8, 17, 20, lt.dd);
      }
      pc.box(1, 21, 4, 3, M.METAL); pc.box(51, 21, 5, 3, M.METAL);
      pc.rect(52, 16, 2, 3, '#fff2a0'); pc.rect(2, 16, 2, 3, '#e84a52');
      for (const wx of [13, 43]) {
        pc.blob(wx, 24, 5, 5, M.DARK, { sd: [1, 1] });
        pc.rect(wx - 1, 23, 3, 3, M.METAL.b); pc.set(wx - 1, 23, M.METAL.l);
      }
      const c = done(pc, [28, base - 1, 27, 2]);
      return { frames: [o.flip ? flipC(c) : c], ax: 28, ay: base - 1, col: [-26, -10, 52, 11] };
    },

    // ============================================================== city
    // City block building: roof slab (seen from above) + floors of 24px.
    building(o) {
      const w = o.w || 5, W = w * TS, floors = o.floors || 2, floorH = 24, roofD = 12;
      const facadeH = floors * floorH, pad = o.watertower ? 20 : 3;
      const x0 = 1, roofTop = pad, faceTop = roofTop + roofD, base = faceTop + facadeH;
      const pc = new Pix(W + 2, base + 1);
      const fc = o.color || '#c86a52', face = tone(fc, 0.25, 0.25);
      const rnd = new RNG(o.seed || (W * 7 + floors));
      // ---- roof slab
      const rf = tone(o.roof || '#a8a4b8', 0.25, 0.3);
      pc.rect(x0, roofTop, W, roofD, rf.b);
      pc.box(x0, roofTop, W, 2, tone(mix(fc, '#fff8e0', 0.2), 0.25, 0.3), { side: false, bottom: false }); // parapet lip
      pc.vline(x0, roofTop, faceTop - 1, mix(fc, '#fff8e0', 0.2)); pc.vline(x0 + W - 1, roofTop, faceTop - 1, face.d);
      for (let x = x0 + 4; x < x0 + W - 2; x += 8) pc.set(x, roofTop + 6, rf.d); // tar seams
      if (o.ac !== false) {
        const n = Math.max(1, Math.floor(w / 3));
        for (let i = 0; i < n; i++) {
          const ux = x0 + 4 + Math.round((W - 18) * (n === 1 ? 0.2 : i / (n - 1)) * 0.8) + rnd.int(0, 4);
          pc.box(ux, roofTop + 3, 10, 6, M.METAL);
          pc.rect(ux + 2, roofTop + 4, 5, 3, M.METAL.d); pc.hline(ux + 2, ux + 6, roofTop + 5, M.DARK.b);
        }
      }
      if (o.watertower) {
        const tx = x0 + W - 16, wt = tone('#a86a40', 0.3, 0.25);
        pc.vline(tx - 4, roofTop - 4, roofTop + 8, M.DARK.b); pc.vline(tx + 5, roofTop - 4, roofTop + 8, M.DARK.b);
        pc.line(tx - 4, roofTop + 1, tx + 5, roofTop + 6, M.DARK.b);
        pc.box(tx - 6, roofTop - 15, 13, 11, wt, { top: false });
        for (let x = tx - 4; x < tx + 6; x += 3) pc.vline(x, roofTop - 14, roofTop - 6, wt.d);
        pc.hline(tx - 6, tx + 6, roofTop - 11, M.DARK.b); pc.hline(tx - 6, tx + 6, roofTop - 7, M.DARK.b);
        pc.pgon([[tx - 7, roofTop - 15], [tx + 8, roofTop - 15], [tx, roofTop - 20]], tone('#7a4a2a', 0.3, 0.25), { sd: [1, 1], rim: true });
      }
      // ---- facade
      pc.rect(x0, faceTop, W, facadeH, face.b);
      if (o.brick !== false && !o.glass) {
        const mort = mix(face.b, face.d, 0.6);
        for (let y = faceTop + 4; y < base - 2; y += 3) {
          const off = ((y - faceTop) / 3 & 1) * 3;
          for (let x = x0 + 1 + off; x < x0 + W - 1; x += 6) pc.set(x, y, mort);
        }
      }
      pc.vline(x0 + W - 1, faceTop, base - 1, face.d); pc.vline(x0, faceTop, base - 1, face.l);
      // cornice
      pc.box(x0, faceTop, W, 3, tone(mix(fc, '#fff8e0', 0.35), 0.25, 0.3), { side: false });
      pc.hline(x0, x0 + W - 1, faceTop + 3, face.d);
      // floor bands
      for (let f = 1; f < floors; f++) pc.hline(x0 + 1, x0 + W - 2, faceTop + f * floorH, face.d);
      // ---- upper floors
      for (let f = 0; f < floors - 1; f++) {
        const fy = faceTop + f * floorH;
        if (o.glass) {
          for (let x = x0 + 2; x < x0 + W - 3; x += 8) {
            pc.glass(x, fy + 5, 7, 16, rnd.chance(0.2) ? '#f8e8a0' : '#7ab0e0');
          }
          continue;
        }
        for (let t = 0; t < w; t++) {
          const wx = x0 + t * TS + 3;
          if (wx + 10 > x0 + W - 1) continue;
          pc.hline(wx - 1, wx + 10, fy + 19, mix(fc, '#fff8e0', 0.4)); // sill
          pc.rect(wx, fy + 5, 10, 14, M.DARK.b);
          const hs = hash2(t * 3 + 1, f * 5 + 2, o.seed || W + floors), lit = hs < 0.13;
          pc.glass(wx + 1, fy + 6, 8, 12, lit ? '#f8e08a' : '#8ab8e8', { glint: !lit });
          pc.hline(wx + 1, wx + 8, fy + 11, M.DARK.b);
          if (hs > 0.8) { pc.rect(wx + 1, fy + 6, 8, 3, rnd.pick(['#f4f0e8', '#f0b0b8', '#c8e0b0'])); pc.hline(wx + 1, wx + 8, fy + 9, '#9a9ab0'); } // blind
        }
      }
      // ---- ground floor
      const gy = base - floorH;
      const dcx = x0 + Math.round(W * (o.doorAt ?? 0.5)), dw = 12, dh = 18;
      const dx = dcx - dw / 2, dy = base - dh;
      if (o.store) {
        pc.rect(x0 + 3, gy + 7, W - 6, floorH - 8, M.DARK.b);
        for (let x = x0 + 4; x < x0 + W - 4; x += 16) {
          const ww = Math.min(15, x0 + W - 4 - x);
          if (ww > 3) pc.glass(x, gy + 8, ww, floorH - 11, '#9ac8ec');
        }
        pc.box(x0 + 2, base - 3, W - 4, 3, M.STONE, { side: false });
      } else {
        for (let t = 0; t < w; t++) {
          const wx = x0 + t * TS + 3;
          if (wx + 10 > x0 + W - 1 || (wx + 12 > dx - 2 && wx - 2 < dx + dw + 2)) continue;
          pc.rect(wx, gy + 7, 10, 12, M.DARK.b); pc.glass(wx + 1, gy + 8, 8, 10, '#8ab8e8');
        }
      }
      const doorT = tone(o.doorColor || '#5a3a4a', 0.3, 0.25);
      pc.rect(dx - 1, dy - 1, dw + 2, dh + 1, M.DARK.b);
      pc.box(dx, dy, dw, dh, doorT, { bottom: false });
      pc.glass(dx + 2, dy + 2, dw - 4, 7, '#9ac8ec');
      pc.vline(dcx, dy, base - 1, doorT.dd);
      pc.set(dcx - 2, dy + 11, '#f2d24a'); pc.set(dcx + 1, dy + 11, '#f2d24a');
      pc.hline(dx - 2, dx + dw + 1, base - 1, M.STONE.d);
      // ---- awning
      let signY = gy - 5;
      if (o.awning) {
        const aw = tone(o.awning, 0.3, 0.3), wh = M.WHITE;
        const ay0 = gy + 2, ay1 = gy + 7;
        for (let x = x0 + 1; x < x0 + W - 1; x++) {
          const stripe = ((x - x0 - 1) >> 2) & 1;
          const t = stripe ? wh : aw;
          for (let y = ay0; y <= ay1; y++) pc.set(x, y, y === ay0 ? t.l : y === ay1 ? t.d : t.b);
          // scalloped hem
          const k = (x - x0 - 1) & 3;
          if (k === 1 || k === 2) pc.set(x, ay1 + 1, t.d);
        }
      }
      // ---- sign
      let sign = null;
      if (o.sign) {
        const tw = textWidth(o.sign), bw = tw + 8, bh = 11;
        const sx = x0 + Math.round(W / 2 - bw / 2);
        const sy = floors === 1 ? faceTop + 4 : gy - 6;
        const st = tone(o.signColor || '#fff4d0', 0.25, 0.3);
        pc.box(sx, sy, bw, bh, st);
        pc.set(sx + 1, sy + 1, st.d); pc.set(sx + bw - 2, sy + 1, st.d);
        sign = { s: o.sign, x: sx + 4, y: sy + 2, c: o.signText || INK };
        signY = sy;
      }
      const c = done(pc);
      if (sign) text(c, sign.s, sign.x + 1, sign.y, sign.c);
      const ax = Math.round(x0 + W / 2);
      return {
        frames: [c], ax, ay: base,
        col: [-W / 2, -(facadeH + roofD - 6), W, facadeH + roofD - 6],
        door: { x: dcx - ax, w: dw },
      };
    },
    cone(o) {
      const pc = new Pix(12, 15), base = 13, or = tone('#f07a2a', 0.3, 0.3);
      pc.box(1, 11, 10, 2, or);
      pc.pgon([[3, 11], [9, 11], [7, 1], [5, 1]], or, { sd: [1, 0], rim: true });
      pc.hline(4, 7, 4, '#fffbe8'); pc.hline(4, 8, 7, '#fffbe8'); pc.set(8, 4, '#d8d4c8'); pc.set(8, 7, '#d8d4c8');
      return { frames: [done(pc, [6, base, 5, 1.5])], ax: 6, ay: base, col: [-4, -3, 8, 4] };
    },
    barrier(o) {
      const pc = new Pix(32, 19), base = 17;
      pc.box(4, 9, 2, 8, M.WHITE, { top: false }); pc.box(26, 9, 2, 8, M.WHITE, { top: false });
      pc.line(3, base - 1, 5, 9, M.WHITE.d); pc.line(28, base - 1, 26, 9, M.WHITE.d);
      pc.box(1, 3, 30, 7, M.WHITE);
      for (let x = 2; x < 30; x++) for (let y = 4; y < 8; y++) if (((x + y) >> 2) & 1) pc.set(x, y, '#f07a2a');
      pc.hline(1, 30, 9, '#c85a1a');
      pc.rect(3, 1, 3, 2, '#f2d24a'); pc.rect(26, 1, 3, 2, '#f2d24a');
      return { frames: [done(pc, [16, base, 14, 1.5])], ax: 16, ay: base, col: [-14, -4, 28, 5] };
    },
    vending(o) {
      const frames = [], body = tone(o.color || '#e84a52', 0.3, 0.3);
      for (const blink of [0, 1]) {
        const pc = new Pix(22, 34), base = 32;
        pc.box(1, 2, 20, 30, body);
        pc.box(2, 0, 18, 3, body);
        // window with cans
        pc.rect(3, 4, 11, 17, M.DARK.d);
        const cs = ['#f2d24a', '#4ac87a', '#4a7ae8', '#f07a9a'];
        for (let r = 0; r < 4; r++) for (let k = 0; k < 3; k++) {
          const c = tone(cs[(r + k) % 4], 0.3, 0.3);
          pc.rect(4 + k * 3, 5 + r * 4, 2, 3, c.b); pc.set(4 + k * 3, 5 + r * 4, c.l);
        }
        pc.set(4, 5, '#ffffff'); pc.line(12, 5, 13, 4, '#c8d8f0');
        // buttons + coin slot
        pc.rect(16, 5, 3, 9, M.METAL.b); for (let y = 6; y < 13; y += 2) pc.set(17, y, blink ? '#8aff8a' : '#3a6a3a');
        pc.rect(17, 16, 1, 3, M.DARK.b);
        // dispenser
        pc.rect(4, 24, 13, 5, M.DARK.d); pc.hline(4, 16, 24, M.DARK.b);
        if (o.eyes) {
          pc.rect(3, 4, 11, 17, '#1a1830');
          for (const ex of [4, 9]) {
            if (blink) pc.hline(ex, ex + 3, 11, '#8affe8');
            else { pc.rect(ex, 8, 4, 5, '#e8fff8'); pc.rect(ex + 2, 9, 2, 3, INK); pc.set(ex + 2, 9, '#8affe8'); }
          }
          pc.hline(5, 11, 16, '#8affe8'); pc.set(4, 15, '#8affe8'); pc.set(12, 15, '#8affe8');
        }
        frames.push(done(pc, [11, base, 10, 1.5]));
      }
      return { frames, fps: 0.8, ax: 11, ay: 32, col: [-10, -8, 20, 9], glow: o.eyes || undefined };
    },
    bin(o) { return BUILD.trashcan({ color: '#5a5a70', ...o }); },
    dumpster(o) {
      const pc = new Pix(38, 25), base = 23, g = tone('#3a7a5a', 0.3, 0.25);
      pc.pgon([[3, 8], [35, 8], [34, 21], [4, 21]], g, { sd: [2, 1] });
      for (let x = 8; x < 33; x += 6) pc.vline(x, 10, 19, g.d);
      pc.pgon([[2, 8], [36, 8], [33, 2], [5, 2]], tone('#2e6a4e', 0.3, 0.25), { sd: [1, 1], rim: true });
      pc.hline(19, 19, 3, g.d); pc.vline(19, 3, 7, tone('#2e6a4e').d);
      pc.box(0, 10, 3, 3, M.METAL); pc.box(35, 10, 3, 3, M.METAL);
      pc.rect(6, 21, 3, 2, M.DARK.b); pc.rect(29, 21, 3, 2, M.DARK.b);
      pc.rect(12, 13, 8, 3, '#fffbe8'); pc.hline(13, 18, 14, '#7a8a8a');
      return { frames: [done(pc, [19, base, 18, 1.5])], ax: 19, ay: base, col: [-17, -10, 34, 11] };
    },
    manhole(o) {
      const pc = new Pix(16, 9), m = tone('#5a566e', 0.3, 0.25);
      pc.blob(8, 4.5, 7, 4, m, { sd: [1, 1] });
      pc.hline(4, 11, 4, m.d); pc.hline(5, 10, 2, m.d); pc.hline(5, 10, 6, m.d);
      pc.outline('#2e2a40');
      return { frames: [pc.toCanvas()], ax: 8, ay: 5, col: null, flat: true };
    },
    planter(o) {
      const pc = new Pix(22, 22), base = 20;
      pc.box(2, 12, 18, 8, M.STONE);
      pc.hline(2, 19, 15, M.STONE.d);
      pc.rect(3, 11, 16, 2, tone('#6a4a32').b);
      canopy(pc, 11, 8, 8, 6, LEAF.green, o.seed || 4, { n: 6, marks: 0.07 });
      return { frames: [done(pc, [11, base, 10, 1.5])], ax: 11, ay: base, col: [-9, -6, 18, 7] };
    },
    // ---- new city furniture
    busstop(o) {
      const pc = new Pix(42, 36), base = 34, frameT = tone('#4a7ae8', 0.3, 0.3);
      // back glass panel
      pc.rect(4, 8, 30, 18, '#b8dcf0'); pc.hline(4, 33, 25, '#8ab8d8');
      for (let k = 0; k < 4; k++) pc.set(8 + k, 15 - k, '#e6f6ff');
      pc.line(20, 18, 24, 14, '#e6f6ff');
      pc.hline(4, 33, 16, frameT.d);
      // posts
      pc.box(3, 6, 2, base - 6, frameT, { top: false }); pc.box(33, 6, 2, base - 6, frameT, { top: false });
      // roof
      pc.box(1, 3, 36, 4, frameT);
      pc.hline(2, 35, 7, frameT.dd);
      // bench
      const wood = M.WOOD;
      pc.box(7, 24, 24, 3, wood); pc.rect(9, 27, 2, 5, M.DARK.b); pc.rect(27, 27, 2, 5, M.DARK.b);
      // ad poster on the glass
      pc.box(22, 9, 9, 6, tone('#f2d24a', 0.3, 0.3)); pc.hline(24, 29, 11, '#c84a3a'); pc.hline(24, 27, 13, '#8a6a3a');
      // bus sign pole
      pc.box(38, 8, 2, base - 8, M.METAL, { top: false });
      pc.blob(39, 6, 3.5, 3.5, tone('#e84a52', 0.3, 0.3), { sd: [1, 1] });
      pc.rect(37, 5, 4, 2, '#fffbe8');
      return { frames: [done(pc, [20, base, 19, 2])], ax: 20, ay: base, col: [-18, -10, 38, 11] };
    },
    newsbox(o) {
      const pc = new Pix(14, 18), base = 16, b = tone(o.color || '#4a7ae8', 0.3, 0.3);
      pc.rect(3, 13, 2, 3, M.DARK.b); pc.rect(9, 13, 2, 3, M.DARK.b);
      pc.box(1, 2, 12, 12, b);
      pc.rect(3, 4, 8, 5, '#e6f2f8'); pc.hline(4, 9, 5, '#5a5a70'); pc.hline(4, 8, 7, '#9a9ab0');
      pc.rect(4, 11, 4, 1, b.dd); pc.set(10, 11, M.METAL.b);
      pc.hline(1, 12, 10, b.d);
      return { frames: [done(pc, [7, base, 6, 1.5])], ax: 7, ay: base, col: [-6, -3, 12, 4] };
    },
    streetsign(o) {
      const s = o.text ? String(o.text).toUpperCase() : null;
      const bw = s ? textWidth(s) + 8 : 18, W = Math.max(bw + 2, 12), pc = new Pix(W, 38), base = 36;
      const px = Math.floor(W / 2) - 1;
      pc.box(px, 12, 2, base - 12, M.METAL, { top: false });
      pc.box(px - 1, base - 2, 4, 2, M.METAL);
      const g = tone('#2a8a4a', 0.3, 0.3), bx = Math.floor((W - bw) / 2);
      pc.box(bx, 1, bw, 12, g);
      pc.frame(bx + 1, 2, bw - 2, 10, '#e8f4e8');
      pc.rect(bx + 2, 3, bw - 4, 8, g.b);
      if (!s) { pc.hline(bx + 4, bx + bw - 5, 5, '#e8f4e8'); pc.hline(bx + 4, bx + bw - 8, 8, '#e8f4e8'); }
      // cross-street blade seen end-on
      pc.box(px - 1, 14, 4, 4, g);
      const c = done(pc, [px + 1, base, 4, 1.5]);
      if (s) text(c, s, bx + 4, 4, '#ffffff');
      return { frames: [c], ax: px + 1, ay: base, col: [-2, -2, 4, 3] };
    },
    trafficlight(o) {
      const frames = [], hous = tone('#3a3850', 0.3, 0.3);
      const lamps = [['#ff5a4a', '#5a2a2a'], ['#ffd24a', '#5a4a2a'], ['#5aff7a', '#2a4a32']];
      for (const on of [2, 1, 0]) { // green, yellow, red
        const pc = new Pix(12, 42), base = 40;
        pc.box(5, 20, 2, base - 20, M.METAL, { top: false });
        pc.box(3, base - 2, 6, 2, M.METAL);
        pc.box(2, 1, 8, 21, hous);
        pc.rect(1, 2, 1, 4, hous.d); pc.rect(10, 2, 1, 4, hous.d);
        for (let i = 0; i < 3; i++) {
          const ly = 3 + i * 6, [hi, lo] = lamps[i];
          pc.hline(3, 8, ly - 1, hous.dd);
          pc.rect(4, ly, 4, 4, i === on ? hi : lo); pc.set(4, ly, i === on ? '#ffffff' : lo);
          pc.rect(3, ly + 1, 1, 2, i === on ? hi : lo); pc.rect(8, ly + 1, 1, 2, i === on ? hi : lo);
        }
        frames.push(done(pc, [6, base, 4, 1.5]));
      }
      return { frames, fps: 0.5, ax: 6, ay: 40, col: [-3, -2, 6, 3], glow: true };
    },
    bikerack(o) {
      const pc = new Pix(32, 22), base = 20, rack = M.METAL;
      for (let x = 3; x < 28; x += 8) { pc.vline(x, 13, base - 1, rack.b); pc.vline(x + 5, 13, base - 1, rack.d); pc.hline(x + 1, x + 4, 12, rack.b); pc.set(x, 13, rack.l); }
      pc.hline(1, 30, base - 1, rack.d);
      if (o.bike !== false) {
        const fr = tone(o.color || '#e84a52', 0.3, 0.3);
        for (const wx of [7, 21]) {
          for (let y = 9; y <= base; y++) for (let x = wx - 6; x <= wx + 6; x++) {
            const d = Math.hypot(x + 0.5 - (wx + 0.5), y + 0.5 - 14.5);
            if (d <= 5.2 && d > 3.6) pc.set(x, y, M.DARK.b); else if (d <= 3.6) pc.clear(x, y);
          }
          pc.set(wx, 14, M.METAL.l);
        }
        pc.line(7, 14, 13, 14, fr.b); pc.line(13, 14, 18, 9, fr.b); pc.line(10, 9, 18, 9, fr.b); pc.line(10, 9, 7, 14, fr.b); pc.line(10, 9, 13, 14, fr.d);
        pc.line(18, 9, 21, 14, fr.b); pc.line(18, 9, 17, 6, M.DARK.b); pc.hline(15, 18, 6, M.DARK.b);
        pc.rect(9, 7, 3, 1, M.DARK.b);
      }
      return { frames: [done(pc, [16, base, 15, 1.5])], ax: 16, ay: base, col: [-14, -4, 28, 5] };
    },
    cafetable(o) {
      const pc = new Pix(32, 36), base = 34, cx = 16;
      const um = tone(o.color || '#e84a52', 0.3, 0.3), wh = M.WHITE;
      // chairs on either side, facing the table
      const ch = tone('#3a7a6a', 0.3, 0.3);
      for (const [bx, sx] of [[2, 3], [29, 24]]) {
        pc.vline(bx, 17, base - 1, ch.b); pc.set(bx, 17, ch.l);
        pc.box(sx, 25, 5, 2, ch);
        pc.vline(sx === 3 ? 7 : 24, 27, base - 1, ch.d);
      }
      // pole
      pc.vline(cx, 8, base - 1, M.METAL.d); pc.vline(cx - 1, 8, base - 1, M.METAL.b);
      // table
      pc.blob(cx, 22, 9, 3, wh, { sd: [1, 1] });
      pc.vline(cx - 1, 25, base - 1, M.DARK.b); pc.hline(cx - 4, cx + 3, base - 1, M.DARK.b);
      // umbrella: striped canopy
      pc.pgon([[2, 10], [30, 10], [cx, 1]], um, { flat: true });
      for (let y = 1; y <= 10; y++) for (let x = 2; x <= 30; x++) {
        if (!pc.opaque(x, y) || pc.get(x, y) !== rgbaOf(um.b)) continue;
        const seg = Math.floor(((x - cx) / Math.max(1, (y - 0.5))) * 1.6 + 10);
        if (seg & 1) pc.set(x, y, wh.b);
      }
      for (let x = 2; x <= 30; x++) { const k = (x - 2) % 4; pc.set(x, 10, (Math.floor((x - 2) / 4) & 1) ? wh.d : um.d); if (k === 1 || k === 2) pc.set(x, 11, (Math.floor((x - 2) / 4) & 1) ? wh.d : um.d); }
      pc.set(cx, 0, M.METAL.b);
      return { frames: [done(pc, [cx, base, 13, 2])], ax: cx, ay: base, col: [-10, -4, 20, 5] };
    },
  });


// ================================================================== CONSTRUCTION + PARADE + UNDERGROUND
// Construction, parade and underground props (section file, merged into props.js).

const M_NOINK = '#00000000';
const M_ROOT = tone('#7a5236', 0.32, 0.25);
const M_ROOT2 = tone('#93653f', 0.3, 0.25);
const M_DIRT = tone('#b07a44', 0.3, 0.28);
const M_EARTH = tone('#6e4c34', 0.3, 0.22);
const M_OLDSTONE = tone('#b0a894', 0.3, 0.28);
const M_MOSS = ['#5a9a48', '#7ab85a', '#3e7a3e'];

  Object.assign(BUILD, {
    // ============================================================== construction
    excavator(o) {
      const W = 86, H = 64, base = 60, pc = new Pix(W, H);
      const yel = tone(o.color || '#f2c43a', 0.28, 0.35), trk = tone('#3a3850', 0.3, 0.25);
      // tracks
      pc.pgon([[6, 48], [50, 48], [55, 53], [50, 59], [6, 59], [1, 53]], trk, { sd: [0, 2] });
      for (let x = 4; x < 53; x += 3) pc.set(x, 48, trk.l);
      for (const x of [9, 19, 29, 39, 48]) { pc.blob(x, 53.5, 3.2, 3.2, M.METAL, { sd: [1, 1] }); pc.set(x, 53, M.DARK.b); }
      pc.rect(8, 45, 40, 3, trk.d);
      // turntable body + counterweight
      pc.pgon([[4, 36], [9, 31], [50, 31], [50, 46], [4, 46]], yel, { sd: [2, 2], rim: true });
      for (let x = 8; x < 20; x += 2) pc.vline(x, 36, 42, yel.d);
      for (let x = 5; x < 50; x++) pc.set(x, 44, ((x >> 2) & 1) ? '#2a2838' : yel.l);
      // exhaust
      pc.box(22, 25, 3, 7, M.DARK, { top: false }); pc.rect(22, 24, 3, 1, M.DARK.d);
      // cab
      pc.pgon([[31, 32], [31, 16], [35, 12], [50, 12], [50, 32]], yel, { sd: [2, 1], rim: true });
      pc.glass(35, 15, 12, 11);
      pc.vline(34, 16, 30, yel.d);
      // boom + stick + hydraulic rams
      pc.tube(42, 33, 62, 9, 3.6, yel, { sd: [1, 2] });
      pc.tube(62, 9, 72, 31, 2.6, yel, { sd: [1, 1] });
      pc.line(47, 26, 58, 12, M.METAL.l); pc.line(48, 27, 59, 13, M.METAL.d);
      pc.blob(62, 9, 2.2, 2.2, M.DARK, { flat: true });
      // bucket with teeth
      pc.pgon([[67, 29], [78, 31], [81, 40], [75, 45], [66, 41]], tone('#5a5870', 0.3, 0.3), { sd: [1, 1], rim: true });
      for (const x of [68, 71, 74]) pc.rect(x, 44 - (x === 74 ? 1 : 0), 2, 2, M.METAL.b);
      pc.blob(72, 31, 1.6, 1.6, M.DARK, { flat: true });
      return { frames: [done(pc, [32, base - 1, 34, 3])], ax: 30, ay: base, col: [-28, -15, 56, 16] };
    },
    crane(o) {
      const W = 78, H = 134, base = 130, pc = new Pix(W, H);
      const yel = tone(o.color || '#f2c43a', 0.28, 0.35), brace = yel.dd;
      // concrete footing
      pc.box(25, base - 10, 24, 10, M.STONE); pc.hline(27, 46, base - 6, M.STONE.d);
      // tower rails
      pc.box(31, 22, 2, base - 32, yel, { top: false, bottom: false }); pc.box(41, 22, 2, base - 32, yel, { top: false, bottom: false });
      // jib chords (counter-jib on the left)
      pc.box(1, 15, 76, 2, yel, { top: false, bottom: false }); pc.box(8, 21, 69, 2, yel, { top: false, bottom: false });
      // counterweights
      pc.box(2, 19, 12, 9, M.STONE); pc.hline(3, 12, 22, M.STONE.d); pc.hline(3, 12, 25, M.STONE.d);
      // mast top
      pc.pgon([[33, 15], [37, 1], [41, 15]], yel, { sd: [1, 0] });
      // operator cab
      pc.box(42, 22, 10, 9, M.WHITE); pc.glass(44, 24, 6, 4);
      // trolley + hook block
      pc.box(58, 22, 7, 3, M.DARK);
      pc.box(57, 62, 9, 6, yel); for (let x = 58; x < 65; x += 2) pc.set(x, 66, '#2a2838');
      pc.pgon([[60, 68], [63, 68], [63, 73], [62, 75], [58, 75], [57, 73], [59, 73], [60, 74], [61, 73]], M.METAL, { sd: [0, 1] });
      pc.outline(INK);
      // lattice braces (thin, un-inked)
      for (let y = 24; y < base - 12; y += 7) { pc.line(33, y, 40, y + 7, brace); pc.hline(33, 40, y, brace); }
      for (let x = 10; x < 76; x += 6) { pc.line(x, 17, x + 3, 20, brace); pc.line(x + 3, 20, x + 6, 17, brace); }
      pc.line(37, 2, 76, 14, '#5a5870'); pc.line(37, 2, 2, 14, '#5a5870');
      for (let y = 26; y < 62; y++) pc.set(61, y, '#3a3848');
      return { frames: [done(pc, [37, base - 1, 15, 2.5], M_NOINK)], ax: 37, ay: base, col: [-12, -8, 24, 9] };
    },
    dirtpile(o) {
      const W = 42, H = 28, base = 26, pc = new Pix(W, H);
      pc.pgon([[2, base], [5, 19], [11, 14], [16, 10], [21, 8], [27, 10], [32, 15], [37, 19], [40, base]], M_DIRT, { sd: [3, 2], rim: true });
      const rnd = new RNG(o.seed || 21);
      for (let i = 0; i < 26; i++) {
        const x = rnd.int(5, 37), y = rnd.int(12, base - 2);
        if (pc.get(x, y) === rgbaOf(M_DIRT.b)) pc.set(x, y, rnd.chance(0.5) ? M_DIRT.d : M_DIRT.l);
      }
      for (const [x, y] of [[12, 20], [28, 18], [20, 22]]) { pc.rect(x, y, 2, 2, M.STONE.b); pc.set(x + 1, y + 1, M.STONE.d); }
      // shovel stuck in the top
      pc.box(27, 1, 2, 10, M.WOOD, { top: false }); pc.rect(26, 0, 4, 1, M.WOOD.d);
      pc.pgon([[25, 10], [31, 10], [30, 13], [26, 13]], M.METAL, { sd: [1, 1] });
      return { frames: [done(pc, [21, base, 19, 2])], ax: 21, ay: base, col: [-17, -9, 34, 10] };
    },
    pipes(o) {
      const W = 44, H = 36, base = 33, pc = new Pix(W, H);
      const con = tone(o.color || '#b8b4c4', 0.3, 0.3);
      const P3 = [[12, 25], [29, 25], [20.5, 12]];
      // bodies receding up-back
      for (const [x, y] of P3) pc.box(x - 7, y - 5, 15, 5, con, { top: true, bottom: false });
      for (const [x, y] of P3) {
        pc.blob(x, y, 8, 7.5, con, { sd: [1, 1], rim: true });
        pc.blob(x + 0.5, y + 0.5, 5, 4.6, tone('#3a3448', 0.3, 0.2), { flat: true });
        pc.hline(x - 3, x + 3, y - 4, '#5a5468'); // inner top lip shadow
        pc.set(x - 5, y - 4, con.l); pc.set(x - 6, y - 3, con.l);
      }
      return { frames: [done(pc, [21, base, 20, 2])], ax: 21, ay: base, col: [-19, -14, 38, 15] };
    },
    trailer(o) {
      const W = 72, H = 46, base = 42, pc = new Pix(W, H);
      const wall = tone(o.color || '#e8e4ee', 0.22, 0.3);
      pc.box(4, 8, 64, 30, wall);
      for (let x = 8; x < 66; x += 4) pc.vline(x, 10, 36, mix(wall.b, wall.d, 0.6));
      pc.box(2, 5, 68, 4, M.METAL);
      // windows
      for (const x of [9, 52]) { pc.rect(x - 1, 13, 13, 11, '#5a5870'); pc.glass(x, 14, 11, 9); pc.vline(x + 5, 14, 22, '#5a5870'); }
      // door + light + steps
      const dx = 32;
      pc.rect(dx - 1, 15, 12, 23, '#5a5870'); pc.box(dx, 16, 10, 22, tone('#8a8aa8', 0.3, 0.25));
      pc.glass(dx + 2, 18, 6, 6); pc.set(dx + 8, 28, '#f2d24a');
      pc.rect(dx + 3, 12, 4, 2, '#fff2a0');
      pc.box(dx - 3, base - 4, 16, 2, M.METAL); pc.box(dx - 2, base - 2, 14, 2, M.METAL);
      // blocks under
      pc.box(7, base - 4, 6, 4, M.DARK); pc.box(58, base - 4, 6, 4, M.DARK);
      const body = done(pc, [36, base, 34, 2.5]);
      if (!o.sign) return { frames: [body], ax: 37, ay: base, col: [-33, -30, 66, 30], door: { x: 0, w: 10 } };
      // sign plate on the roof: auto-fits (splits onto two lines, overhangs the roof if needed) - never crops
      const s = String(typeof o.sign === 'string' ? o.sign : 'SITE OFFICE');
      let lines = [s];
      if (textWidth(s) > 62 && s.includes(' ')) {
        let best = null;
        for (let i = 0; i < s.length; i++) if (s[i] === ' ') { const a = s.slice(0, i), b = s.slice(i + 1), m = Math.max(textWidth(a), textWidth(b)); if (!best || m < best[0]) best = [m, a, b]; }
        lines = [best[1], best[2]];
      }
      const tw = Math.max(...lines.map(textWidth)), plW = tw + 6, plH = lines.length * 9 + 2;
      const CW = Math.max(W, plW + 2), ox = Math.round((CW - W) / 2), oy = Math.max(0, plH - 9);
      const c = makeCanvas(CW, H + oy), g = c.getContext('2d');
      g.drawImage(body, ox, oy);
      const sp = new Pix(plW, plH); sp.box(0, 0, plW, plH, M.YEL); sp.frame(0, 0, plW, plH, INK);
      const sx = Math.round(CW / 2 - plW / 2);
      g.drawImage(sp.toCanvas(), sx, 0);
      lines.forEach((l, i) => text(c, l, Math.round(CW / 2 - textWidth(l) / 2), 2 + i * 9, '#2b1d3a'));
      return { frames: [c], ax: 37 + ox, ay: base + oy, col: [-33, -30, 66, 30], door: { x: 0, w: 10 } };
    },
    drill(o) {
      const frames = [], W = 46, H = 74, base = 69;
      const org = tone('#e8782a', 0.3, 0.32), yel = tone('#f2c43a', 0.28, 0.35);
      for (let f = 0; f < 4; f++) {
        const pc = new Pix(W, H);
        // tracked base
        pc.pgon([[2, 59], [30, 59], [32, 63], [30, 68], [2, 68], [0, 63]], M.DARK, { sd: [0, 2] });
        for (let x = 3; x < 30; x += 3) pc.set(x, 59, M.DARK.l);
        for (const x of [6, 16, 26]) { pc.blob(x, 63.5, 2.5, 2.5, M.METAL, { sd: [1, 1] }); }
        // engine house + exhaust
        pc.box(2, 40, 15, 19, org); for (let y = 44; y < 56; y += 2) pc.hline(4, 12, y, org.d);
        pc.box(5, 32, 3, 8, M.DARK, { top: false });
        // control cab
        pc.box(17, 46, 12, 13, yel); pc.glass(19, 48, 7, 5);
        // auger into the ground
        pc.blob(36, base - 1, 6, 2, tone('#3a2a22', 0.2, 0.2), { flat: true });
        pc.rect(34, 54, 4, base - 55, M.METAL.b);
        for (let y = 56; y < base - 1; y++) {
          const k = (y + f * 2) % 5;
          if (k < 2) { pc.hline(32, 39, y, M.METAL.l); pc.set(39, y, M.METAL.d); }
          else if (k === 2) pc.hline(33, 38, y, M.METAL.d);
        }
        // mast
        pc.box(31, 6, 2, 48, yel, { top: false, bottom: false }); pc.box(39, 6, 2, 48, yel, { top: false, bottom: false });
        pc.rect(35, 7, 2, 45, M.METAL.b); pc.vline(36, 7, 51, M.METAL.d);
        pc.box(29, 2, 14, 5, org);
        pc.box(30, 50, 12, 5, org);
        pc.tube(24, 46, 32, 26, 1.6, yel, { sd: [1, 0] });
        pc.outline(INK);
        for (let y = 9; y < 48; y += 6) { pc.line(33, y, 34, y + 3, yel.dd); pc.line(38, y + 3, 37, y + 6, yel.dd); }
        // flying dirt
        const rnd = new RNG(f * 13 + 7);
        for (let i = 0; i < 7; i++) {
          const a = rnd.range(Math.PI * 1.05, Math.PI * 1.95), d = rnd.range(4, 9);
          pc.set(Math.round(36 + Math.cos(a) * d * 1.3), Math.round(base - 2 + Math.sin(a) * d * 0.7), i & 1 ? '#8a5a32' : '#b07a44');
        }
        // exhaust puff
        const pcol = '#e4e0ec';
        pc.blob(6 + f, 29 - f * 3, 1.8 + f * 0.5, 1.4 + f * 0.35, { l: pcol, b: pcol, d: '#bcb8c8' }, { flat: true });
        frames.push(done(pc, [22, base - 1, 22, 3], M_NOINK));
      }
      return { frames, fps: 10, ax: 22, ay: base - 1, col: [-21, -12, 42, 13] };
    },

    // ============================================================== parade
    flagpole(o) {
      const frames = [], cols = pal(o.colors, ['#3a6ad8', '#f2c230', '#3a6ad8']); // Bellwether town flag (blue/gold/blue)
      const W = 30, H = 46, base = 44, sh = cols.length > 4 ? 2 : 3;
      for (let f = 0; f < 4; f++) {
        const pc = new Pix(W, H);
        pc.box(3, 3, 2, base - 4, M.METAL, { top: false });
        pc.blob(4, 2.5, 2, 2, M.YEL, { sd: [1, 1] });
        pc.box(1, base - 3, 6, 3, M.STONE);
        for (let x = 0; x < 21; x++) {
          const ph = x * 0.42 - f * Math.PI / 2, amp = 1.6 * (x / 20);
          const dy = Math.round(Math.sin(ph) * amp), shade = Math.cos(ph) < -0.35 && x > 3;
          for (let i = 0; i < cols.length; i++) {
            const t = tone(cols[i], 0.25, 0.3), c = shade ? t.d : (Math.cos(ph) > 0.75 && x > 3 ? t.l : t.b);
            for (let k = 0; k < sh; k++) pc.set(6 + x, 6 + i * sh + k + dy, c);
          }
        }
        frames.push(done(pc, [4, base, 4, 1.5]));
      }
      return { frames, fps: 6, ax: 4, ay: base, col: [-3, -3, 6, 4] };
    },
    balloons(o) {
      const frames = [], cs = pal(o.colors, ['#e84a52', '#4a7ae8', '#f2d24a', '#4ac87a']);
      const W = 26, H = 42, base = 40, pos = [[7, 10], [18, 9], [12, 5], [13, 15], [6, 18]];
      for (let f = 0; f < 2; f++) {
        const pc = new Pix(W, H);
        const knots = [];
        cs.slice(0, 5).forEach((c, i) => {
          const [x, y0] = pos[i], y = y0 + ((i & 1) ? f : 1 - f);
          const t = tone(c, 0.3, 0.45);
          pc.blob(x, y, 4.5, 5.5, t, { sd: [1, 2], hi: true });
          pc.set(x, y + 6, t.d); pc.hline(x - 1, x + 1, y + 7, t.d);
          knots.push([x, y + 8]);
        });
        // little gift-box weight
        pc.box(9, base - 6, 8, 6, tone('#f07aa8', 0.3, 0.3)); pc.vline(12, base - 6, base - 1, '#fffbe8'); pc.hline(9, 16, base - 4, '#fffbe8');
        pc.outline(INK);
        for (const [x, y] of knots) pc.line(x, y, 12 + (x > 12 ? 1 : 0), base - 7, '#6a6880');
        frames.push(done(pc, [13, base, 6, 1.5], M_NOINK));
      }
      return { frames, fps: 1.5, ax: 13, ay: base, col: [-4, -3, 8, 4] };
    },
    tent(o) {
      const W = 50, H = 44, base = 41, cx = 25, pc = new Pix(W, H);
      const c = tone(o.color || '#e84a52', 0.3, 0.3);
      // poles + back + counter
      pc.box(4, 18, 2, base - 18, M.WOOD, { top: false }); pc.box(44, 18, 2, base - 18, M.WOOD, { top: false });
      pc.rect(6, 20, 38, 14, '#4a3448'); pc.hline(6, 43, 20, '#3a2638');
      // goods hanging inside
      for (const [x, col] of [[12, '#f2d24a'], [19, '#4ac87a'], [26, '#f07aa8'], [33, '#7ad0f0'], [39, '#f08a3a']]) { pc.vline(x, 21, 23, '#8a7a7a'); pc.blob(x, 26, 2, 2.5, tone(col, 0.3, 0.4), { sd: [1, 1] }); }
      pc.box(5, 32, 40, 4, M.WOOD); pc.rect(6, 36, 38, 5, M.WOOD.d);
      for (let x = 8; x < 43; x += 6) pc.rect(x, 36, 3, 5, c.b);
      // striped roof
      const n = 6;
      for (let i = 0; i < n; i++) {
        const xa = 1 + i * 48 / n, xb = 1 + (i + 1) * 48 / n;
        pc.pgon([[cx, 3], [xa, 19], [xb, 19]], (i & 1) ? M.WHITE : c, { sd: [1, 1] });
      }
      // scalloped valance
      for (let i = 0; i < 8; i++) pc.blob(4 + i * 6, 19.5, 3, 2.5, (i & 1) ? M.WHITE : c, { sd: [0, 1] });
      // pennant
      pc.vline(cx, 0, 3, M.DARK.b); pc.pgon([[cx + 1, 0], [cx + 6, 1.5], [cx + 1, 3]], M.YEL, { flat: true });
      return { frames: [done(pc, [cx, base, 22, 2])], ax: cx, ay: base, col: [-21, -12, 42, 13] };
    },
    float(o) {
      const frames = [], W = 90, H = 66, base = 62;
      const deck = tone(o.color || '#a868d8', 0.3, 0.3), wh = tone('#fbf6ea', 0.18, 0.3);
      const fl = ['#f2d24a', '#f07a9a', '#7ad0f0', '#fffbe8'];
      // figure: goose | raccoon | gnome | tree | pigeon (unknown -> goose); label auto-fits the deck
      const fig = FLOAT_FIG[o.figure] ? o.figure : 'goose';
      let label = String(o.label ?? FLOAT_LABEL[fig]).toUpperCase();
      while (label.length > 1 && textWidth(label) > 80) label = label.slice(0, -1);
      for (let f = 0; f < 2; f++) {
        const pc = new Pix(W, H);
        // wheels peeking
        for (const x of [16, 72]) { pc.blob(x, base - 3, 4, 3.5, M.DARK, { sd: [1, 1] }); pc.set(x, base - 4, M.METAL.b); }
        // platform + fringe skirt
        pc.box(3, 40, 84, 10, deck);
        for (let x = 3; x < 87; x += 3) { pc.vline(x, 50, 56 - ((x / 3) & 1), deck.d); pc.vline(x + 1, 50, 56 - ((x / 3) & 1), deck.b); pc.vline(x + 2, 50, 55, deck.d); }
        FLOAT_FIG[fig](pc, f, wh, o);
        // flower trim along the deck edge
        for (let x = 5; x < 86; x += 5) pc.blob(x, 40, 2.2, 2, tone(fl[(x / 5 | 0) % fl.length], 0.25, 0.4), { sd: [1, 1] });
        const c = done(pc, [45, base, 42, 3]);
        text(c, label, 45 - Math.round(textWidth(label) / 2), 42, '#fffbe8');
        frames.push(c);
      }
      return { frames, fps: 2, ax: 45, ay: base, col: [-42, -18, 84, 19] };
    },
    stringlights(o) {
      const w = o.w || 4, W = w * TS, frames = [];
      const cs = pal(o.colors, ['#ff6a6a', '#f2d24a', '#6ad4ff', '#8aee7a', '#ff9af0']);
      const wy = x => 2 + Math.round(Math.sin(Math.PI * x / W) * (o.sag ?? 9));
      for (let f = 0; f < 2; f++) {
        const pc = new Pix(W + 2, 20);
        for (let x = 4, i = 0; x < W; x += 8, i++) {
          const y = wy(x), on = ((i + f) & 1) === 0, t = tone(cs[i % cs.length], 0.35, 0.55);
          pc.rect(x, y + 1, 1, 1, '#4a4858');
          pc.rect(x - 1, y + 2, 3, 3, on ? t.b : t.d); pc.set(x, y + 5, on ? t.b : t.d);
          if (on) pc.set(x - 1, y + 2, '#ffffff');
        }
        pc.outline(INK);
        for (let x = 0; x <= W; x++) { const y = wy(x); if (!pc.opaque(x, y)) pc.set(x, y, '#3a3448'); }
        frames.push(pc.toCanvas());
      }
      return { frames, fps: 2, ax: 0, ay: 0, col: null, flat: true, overhead: true };
    },

    // ============================================================== underground
    root(o) {
      const w = o.w || 3, W = w * TS, H = 30, base = 27, pc = new Pix(W, H);
      const s = (o.seed || 1) * 1.7, k = 0.16;
      const dip = x => Math.max(0, 1 - x / 9) ** 2 * 9 + Math.max(0, 1 - (W - 1 - x) / 9) ** 2 * 9;
      const ya = x => 15 + Math.sin(x * k + s) * 3.4 + dip(x), ra = x => 5.4 + Math.sin(x * 0.23 + s) * 0.9;
      const yb = x => 14.5 - Math.sin(x * k + s) * 3.4 + dip(x), rb = x => 4.6 + Math.sin(x * 0.31 + s * 2) * 0.7;
      const inA = (x, y) => x >= 0 && x < W && y < base && Math.abs(y + 0.5 - ya(x)) <= ra(x);
      const inB = (x, y) => x >= 0 && x < W && y < base && Math.abs(y + 0.5 - yb(x)) <= rb(x);
      m_seam(pc, 0, 0, W - 1, H - 1, inA, M_ROOT, { sd: [0, 2], rim: true });
      m_seam(pc, 0, 0, W - 1, H - 1, inB, M_ROOT2, { sd: [0, 2], rim: true });
      const tmp = new Pix(W, H); tmp.data.set(pc.data);
      m_seam(tmp, 0, 0, W - 1, H - 1, inA, M_ROOT, { sd: [0, 2], rim: true });
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (inA(x, y) && Math.cos(x * k + s) > 0) pc.data[y * W + x] = tmp.data[y * W + x];
      // long bark grooves
      for (let x = 1; x < W - 1; x++) {
        const g1 = Math.round(ya(x) - ra(x) * 0.15 + 1), g2 = Math.round(yb(x) + 0.5);
        if (hash2(x >> 2, 1, s) > 0.3 && pc.get(x, g1) === rgbaOf(M_ROOT.b)) pc.set(x, g1, M_ROOT.d);
        if (hash2(x >> 2, 2, s) > 0.4 && pc.get(x, g2) === rgbaOf(M_ROOT2.b)) pc.set(x, g2, M_ROOT2.d);
      }
      // moss clumps on top
      for (let x = 0; x < W; x++) {
        if (m_vmoss(x, s) < 0.62) continue;
        for (let y = 0; y < H; y++) if (pc.opaque(x, y)) { pc.set(x, y, M_MOSS[1]); pc.set(x, y + 1, M_MOSS[(x & 1) ? 0 : 2]); if (hash2(x, 9, s) < 0.4) pc.set(x, y - 1, M_MOSS[0]); break; }
      }
      // rootlets digging into the floor
      for (let x = 10; x < W - 10; x += 9 + (hash2(x, 3, s) * 6 | 0)) { const y = Math.round(Math.max(ya(x) + ra(x), yb(x) + rb(x))) - 1; if (y < base - 1) pc.line(x, y, x + 1, base - 1, M_ROOT.d); }
      return { frames: [done(pc, [W / 2, base - 1, W / 2, 2.5])], ax: 0, ay: base, col: [0, -20, W, 20] };
    },
    // glowshroom + lostpile: see UNDERGROUND VARIANTS below
    oldfountain(o) {
      const frames = [], W = 70, H = 54, base = 50, cx = 35, st = M_OLDSTONE;
      for (let f = 0; f < 3; f++) {
        const pc = new Pix(W, H);
        // basin
        pc.blob(cx, 32, 31, 9, st, { sd: [2, 2] });
        pc.rect(4, 32, 62, 12, st.b);
        pc.blob(cx, 44, 31, 4, st, { sd: [1, 2] });
        for (let x = 4; x < 66; x++) if (pc.get(x, 37) === rgbaOf(st.b)) pc.set(x, 37, st.d);
        for (const x of [12, 22, 48, 58]) pc.vline(x, 33, 46, st.d);
        // dry basin floor with a little puddle
        pc.blob(cx, 31, 27, 6.5, tone('#5a5048', 0.25, 0.2), { flat: true });
        pc.ellipseFn(cx, 31, 27, 6.5, (x, y, nx, ny) => ny < -0.6 ? '#3e3630' : null);
        pc.blob(cx + 3, 33, 9, 2.2, tone('#4a8ab8', 0.25, 0.45), { flat: true });
        pc.set(cx - 2 + f * 3, 33, '#9ad0f4');
        // broken pedestal + half bowl
        pc.box(cx - 4, 14, 8, 18, st, { top: false }); pc.vline(cx - 2, 15, 30, st.d); pc.vline(cx + 1, 15, 30, st.d); pc.vline(cx - 3, 15, 30, st.l);
        pc.pgon([[cx - 12, 12], [cx + 8, 12], [cx + 10, 10], [cx + 6, 15], [cx - 8, 16]], st, { sd: [1, 1], rim: true });
        pc.pgon([[cx + 8, 12], [cx + 12, 8], [cx + 13, 10], [cx + 10, 12]], st, { flat: true });
        pc.line(cx - 1, 16, cx + 2, 22, st.dd); pc.line(cx + 2, 22, cx, 26, st.dd);
        // chipped rim + fallen chunk
        for (const [x, y] of [[56, 24], [57, 24], [58, 25], [57, 25], [59, 25], [58, 26]]) pc.clear(x, y);
        pc.pgon([[58, base - 4], [64, base - 5], [66, base - 1], [59, base - 1]], st, { sd: [1, 1], rim: true });
        // cracks
        pc.line(16, 34, 19, 39, st.dd); pc.line(19, 39, 17, 44, st.dd); pc.line(51, 33, 53, 37, st.dd);
        // plaque
        pc.rect(cx - 10, 38, 20, 8, '#a89a58'); pc.hline(cx - 10, cx + 9, 45, '#7a6e3a');
        // root growing over the left side
        pc.tube(2, 26, 14, 30, 3, M_ROOT, { sd: [0, 1] }); pc.tube(14, 30, 20, 40, 2.4, M_ROOT, { r1: 1.8, sd: [1, 0] });
        // moss
        for (let x = 6; x < 64; x++) { if (hash2(x, 5, 3) < 0.45) continue; for (let y = 18; y < 40; y++) if (pc.opaque(x, y)) { pc.set(x, y, M_MOSS[(x >> 1) % 3]); break; } }
        for (const [x, y] of [[cx - 4, 18], [cx - 3, 19], [cx - 4, 24], [cx + 3, 27], [cx + 2, 28]]) pc.set(x, y, M_MOSS[1]);
        // half-buried: earth mound over the left front
        pc.pgon([[-1, base], [-1, 38], [6, 35], [14, 39], [22, 46], [26, base]], M_EARTH, { sd: [2, 1], rim: true });
        for (const [x, y] of [[5, 42], [12, 45], [3, 47], [16, 48]]) pc.set(x, y, M_EARTH.d);
        pc.outline(INK);
        // trickle from the broken bowl lip
        for (let y = 15; y < 32; y++) if (((y + f * 3) % 5) < 3) pc.set(cx + 7, y, (y & 1) ? '#9ad0f4' : '#e6f6ff');
        const c = done(pc, [cx, base - 1, 32, 2.5], M_NOINK);
        text(c, '1891', cx - Math.round(textWidth('1891') / 2), 38, '#4a3e1e');
        frames.push(c);
      }
      return { frames, fps: 4, ax: cx, ay: base - 1, col: [-30, -18, 60, 19] };
    },
    heartroot(o) {
      const frames = [], W = 100, H = 84, base = 80, cx = 50, cy = 46;
      const vein = ['#2a8a86', '#3ec8bc', '#8af0e0', '#e8fff8'];
      const heartC = [['#c8506a', '#e86a84'], ['#e86a84', '#f898a8'], ['#f898a8', '#ffd0d8'], ['#e86a84', '#f898a8']];
      // strands: polyline [x,y] from the core outward, radius start->end
      const strands = [
        // ceiling column: three twisted roots coming down into the knot
        [[[cx - 14, 0], [cx - 4, 10], [cx - 12, 20], [cx - 6, cy - 14]], 6, 7.5],
        [[[cx + 14, 0], [cx + 4, 10], [cx + 12, 20], [cx + 6, cy - 14]], 6, 7.5],
        [[[cx, 0], [cx + 6, 8], [cx - 4, 18], [cx, cy - 16]], 5, 6.5],
        // side tendrils
        [[[cx - 18, cy - 4], [cx - 30, cy - 10], [cx - 42, cy - 6], [cx - 49, cy + 4]], 5, 2],
        [[[cx + 18, cy - 2], [cx + 30, cy - 8], [cx + 42, cy - 4], [cx + 49, cy + 6]], 5, 2],
        // floor flare
        [[[cx - 14, cy + 12], [cx - 30, cy + 20], [cx - 40, base - 6], [cx - 47, base]], 8, 3],
        [[[cx + 14, cy + 12], [cx + 30, cy + 20], [cx + 40, base - 6], [cx + 47, base]], 8, 3],
        [[[cx - 8, cy + 16], [cx - 16, cy + 26], [cx - 22, base]], 8, 4],
        [[[cx + 8, cy + 16], [cx + 16, cy + 26], [cx + 22, base]], 8, 4],
        [[[cx, cy + 18], [cx + 2, base]], 8, 5],
      ];
      const pts = strands.map(([p, r0, r1]) => m_polyline(p, r0, r1));
      for (let f = 0; f < 4; f++) {
        const pc = new Pix(W, H);
        // back strands first, then the knot, then front strands over it
        for (const k of [3, 4, 0, 1, 2]) m_strand(pc, pts[k], k & 1 ? M_ROOT2 : M_ROOT);
        m_seam(pc, cx - 26, cy - 22, cx + 26, cy + 22, (x, y) => { const nx = (x + 0.5 - cx) / 25, ny = (y + 0.5 - cy) / 21; return nx * nx + ny * ny <= 1; }, M_ROOT, { sd: [4, 4], rim: true });
        // twisting bands over the knot
        for (const [a, b, r] of [[-22, 8, 4], [22, 10, 4], [-16, -16, 3.5], [18, -14, 3]]) {
          const x0 = cx + a, y0 = cy + b, x1 = cx - a * 0.35, y1 = cy - b * 0.9;
          m_seam(pc, Math.min(x0, x1) - r - 1, Math.min(y0, y1) - r - 1, Math.max(x0, x1) + r + 1, Math.max(y0, y1) + r + 1, m_segIn(x0, y0, x1, y1, r), M_ROOT2, { sd: [1, 2], rim: true });
        }
        for (const k of [5, 6, 7, 8, 9]) m_strand(pc, pts[k], k & 1 ? M_ROOT2 : M_ROOT);
        // heart hollow
        const hs = 9, hx = cx, hy = cy - 1;
        const inHeart = (x, y, s) => { const u = (x + 0.5 - hx) / s, v = -(y + 0.5 - hy) / s + 0.25; const q = u * u + v * v - 1; return q * q * q - u * u * v * v * v <= 0; };
        pc.shape(hx - 14, hy - 14, hx + 14, hy + 14, (x, y) => inHeart(x, y, hs + 2), tone('#3a2420', 0.2, 0.2), { flat: true });
        const [hb, hl] = heartC[f];
        pc.shape(hx - 12, hy - 12, hx + 12, hy + 12, (x, y) => inHeart(x, y, hs), { l: hl, b: hb, d: mix(hb, '#5a1830', 0.35) }, { sd: [1, 2] });
        pc.shape(hx - 6, hy - 8, hx + 2, hy, (x, y) => inHeart(x + 3, y + 3, hs * 0.35), { l: '#fffbe8', b: hl, d: hl }, { flat: true });
        // moss tufts
        for (let x = 0; x < W; x++) { if (hash2(x, 7, 11) < 0.7) continue; for (let y = 0; y < H; y++) if (pc.opaque(x, y)) { pc.set(x, y, M_MOSS[x % 3]); break; } }
        // glowing veins pulse outward along every strand
        for (const p of pts) {
          for (let i = 0; i < p.length; i += 1) {
            const [x, y] = p[i], d = i / 3;
            const lvl = ((Math.floor(d / 4) - f) % 4 + 4) % 4;
            const px = Math.round(x + Math.sin(i * 0.5) * 0.8), py = Math.round(y);
            if (!pc.opaque(px, py)) continue;
            pc.set(px, py, vein[3 - lvl]);
          }
        }
        // ring of vein glow around the heart
        for (let a = 0; a < Math.PI * 2; a += 0.12) {
          const x = Math.round(hx + Math.cos(a) * 16), y = Math.round(hy + Math.sin(a) * 15);
          if ((Math.round(a * 8) + f) % 4 === 0 && pc.opaque(x, y)) pc.set(x, y, vein[2]);
        }
        frames.push(done(pc, [cx, base - 1, 44, 3]));
      }
      return { frames, fps: 2.5, ax: cx, ay: base, col: [-26, -40, 52, 40], glow: true };
    },
    stalagmite(o) {
      const W = 18, H = 32, base = 30, pc = new Pix(W, H);
      const st = tone(o.color || '#9a8a7a', 0.3, 0.28);
      pc.pgon([[1, base], [3, 25], [5, base]], st, { sd: [1, 0] });
      pc.pgon([[3, base], [5, 21], [7, 11], [9, 2], [11, 11], [13, 20], [15, base]], st, { sd: [2, 1], rim: true });
      for (const [y, a, b] of [[12, 7, 10], [18, 6, 11], [24, 5, 13]]) for (let x = a; x <= b; x++) if (hash2(x, y, 3) < 0.7 && pc.get(x, y) === rgbaOf(st.b)) pc.set(x, y, st.d);
      pc.set(8, 6, st.l); pc.set(8, 7, st.l); pc.set(7, 14, st.l);
      pc.pgon([[12, base], [14, 26], [17, base]], st, { sd: [1, 0] });
      return { frames: [done(pc, [9, base, 7, 1.5])], ax: 9, ay: base, col: [-6, -5, 12, 6] };
    },
    crystal(o) {
      const frames = [], W = 18, H = 24, base = 22, ct = tone(o.color || '#5ad8d0', 0.35, 0.5);
      for (let f = 0; f < 2; f++) {
        const pc = new Pix(W, H);
        pc.pgon([[2, base], [1, 14], [3, 11], [6, 15], [6, base]], ct, { sd: [1, 0] });
        pc.pgon([[11, base], [12, 13], [15, 10], [16, 14], [15, base]], ct, { sd: [1, 0] });
        pc.pgon([[6, base], [5, 9], [8.5, 2], [12, 9], [11, base]], ct, { sd: [1, 0] });
        // lit left faces
        for (let y = 3; y < base; y++) for (let x = 5; x < 9; x++) if (pc.get(x, y) === rgbaOf(ct.b)) pc.set(x, y, ct.l);
        for (let y = 12; y < base; y++) for (let x = 1; x < 4; x++) if (pc.get(x, y) === rgbaOf(ct.b)) pc.set(x, y, ct.l);
        pc.vline(8, 4, base - 1, ct.b);
        pc.pgon([[0, base + 1], [3, base - 2], [9, base - 3], [15, base - 2], [18, base + 1]], tone('#6e5a50', 0.3, 0.2), { sd: [1, 1] });
        if (f) { pc.set(6, 5, '#ffffff'); pc.set(5, 5, '#ffffff'); pc.set(6, 4, '#ffffff'); pc.set(6, 6, '#ffffff'); pc.set(7, 5, '#ffffff'); }
        else pc.set(13, 12, '#ffffff');
        frames.push(done(pc, [9, base, 8, 1.5]));
      }
      return { frames, fps: 1.2, ax: 9, ay: base, col: [-6, -4, 12, 5], glow: true };
    },
  });

// ---- helpers
function m_vmoss(x, s) { return (Math.sin(x * 0.37 + s) + Math.sin(x * 0.13 + s * 2)) * 0.5 + 0.5 * hash2(x, 0, s); }
// dense centreline samples with tapering radius: [[x,y,r], ...]
function m_polyline(p, r0, r1) {
  const out = []; let total = 0;
  for (let i = 1; i < p.length; i++) total += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]);
  let acc = 0;
  for (let i = 1; i < p.length; i++) {
    const [ax, ay] = p[i - 1], [bx, by] = p[i], L = Math.hypot(bx - ax, by - ay), n = Math.ceil(L);
    for (let k = 0; k < n; k++) { const t = k / n, d = acc + L * t; out.push([ax + (bx - ax) * t, ay + (by - ay) * t, r0 + (r1 - r0) * (d / total)]); }
    acc += L;
  }
  out.push([...p[p.length - 1], r1]);
  return out;
}
// shape with a dark seam where it overlaps things already painted
function m_seam(pc, x0, y0, x1, y1, ins, t, o = {}) {
  const before = pc.data.slice(), W = pc.w;
  pc.shape(x0, y0, x1, y1, ins, t, o);
  const sv = rgbaOf(t.dd);
  for (let y = Math.floor(y0) - 1; y <= Math.ceil(y1) + 1; y++) for (let x = Math.floor(x0) - 1; x <= Math.ceil(x1) + 1; x++) {
    if (!pc.inb(x, y) || !ins(x, y)) continue;
    for (const [dx, dy] of [[0, -1], [-1, 0], [1, 0], [0, 1]]) {
      const nx = x + dx, ny = y + dy;
      if (pc.inb(nx, ny) && !ins(nx, ny) && (before[ny * W + nx] >>> 24) > 0) { pc.data[y * W + x] = sv; break; }
    }
  }
}
function m_segIn(x0, y0, x1, y1, r) {
  const dx = x1 - x0, dy = y1 - y0, L2 = dx * dx + dy * dy || 1;
  return (x, y) => { const px = x + 0.5 - x0, py = y + 0.5 - y0; let k = (px * dx + py * dy) / L2; k = Math.max(0, Math.min(1, k)); const qx = px - k * dx, qy = py - k * dy; return qx * qx + qy * qy <= r * r; };
}
function m_strand(pc, s, t) {
  let minx = 1e9, miny = 1e9, maxx = -1e9, maxy = -1e9;
  for (const [x, y, r] of s) { minx = Math.min(minx, x - r); miny = Math.min(miny, y - r); maxx = Math.max(maxx, x + r); maxy = Math.max(maxy, y + r); }
  const ins = (x, y) => { for (const [sx, sy, r] of s) { const dx = x + 0.5 - sx, dy = y + 0.5 - sy; if (dx * dx + dy * dy <= r * r) return true; } return false; };
  m_seam(pc, minx, miny, maxx, maxy, ins, t, { sd: [2, 2], rim: true });
}


// ================================================================== INTERIORS
// Interior props (3/4 top-down like EarthBound: furniture shows a lit top
// surface plus a front face). Wall-mounted decor (window, door_in, elevator,
// register) carries zb:1 so it sorts in front of the wallface it sits on.
  Object.assign(BUILD, {
    // Front-facing interior wall band, w tiles wide, 40px tall. Left-anchored at
    // the floor line. Patterns repeat every 16px so segments tile seamlessly.
    wallface(o) {
      const w = o.w || 4, W = w * TS, H = 40, style = o.style || 'plain';
      const base = o.color || I_WALL[style] || I_WALL.plain;
      const t = tone(base, 0.22, 0.3);
      const pc = new Pix(W, H);
      const top = 4, bb = style === 'cave' ? 39 : 34;
      for (let y = top; y < bb; y++) for (let x = 0; x < W; x++) pc.set(x, y, i_wallPx(style, x, y - top, t, base));
      // top cap: thick dark band = the top of the wall seen from above
      const cap = tone(style === 'cave' ? mix(base, '#1a1030', 0.45) : mix(base, '#2a1846', 0.58), 0.3, 0.18);
      pc.hline(0, W - 1, 0, INK); pc.hline(0, W - 1, 1, cap.l); pc.hline(0, W - 1, 2, cap.b); pc.hline(0, W - 1, 3, INK);
      for (let x = 0; x < W; x++) if (hash2(x & 15, 0, 41) < 0.12) pc.set(x, 2, cap.d);
      if (style !== 'cave') {
        pc.hline(0, W - 1, top, t.d); // shadow under the cap
        const bt = tone(I_BASEBOARD[style] || '#8a5a3c', 0.3, 0.25);
        pc.hline(0, W - 1, bb, bt.l);
        for (let y = bb + 1; y < H - 2; y++) pc.hline(0, W - 1, y, bt.b);
        pc.hline(0, W - 1, H - 2, bt.d); pc.hline(0, W - 1, H - 1, INK);
      } else {
        pc.hline(0, W - 1, H - 1, INK);
        for (let x = 0; x < W; x++) if (hash2(x & 15, 1, 43) < 0.35) pc.set(x, H - 2, t.dd);
      }
      return { frames: [pc.toCanvas()], ax: 0, ay: H, col: [0, -H, W, H] };
    },

    // wall-mounted window (anchor = floor line, glass ~14px above it)
    window(o) {
      const pc = new Pix(26, 36), ay = 34, cx = 13;
      const fr = tone('#f4eee0', 0.22, 0.3), cur = tone(o.curtain || '#e07888', 0.3, 0.3);
      pc.box(3, 3, 20, 17, fr);
      // view outside: sky, cloud, hill
      pc.rect(5, 5, 16, 13, '#8ccaf2');
      pc.rect(5, 5, 16, 3, '#78b8ea');
      pc.rect(7, 9, 4, 1, '#ffffff'); pc.rect(8, 8, 2, 1, '#ffffff'); pc.rect(14, 7, 3, 1, '#ffffff');
      pc.rect(5, 15, 16, 3, '#7cc860'); pc.rect(12, 14, 6, 1, '#7cc860'); pc.hline(5, 20, 17, '#5aa84c');
      // mullions + glint
      pc.vline(cx, 5, 17, fr.b); pc.hline(5, 20, 11, fr.b);
      pc.set(6, 6, '#e6f6ff'); pc.set(7, 6, '#e6f6ff'); pc.set(6, 7, '#e6f6ff');
      // sill
      pc.box(2, 19, 22, 3, fr);
      // curtains + valance
      pc.pgon([[3, 4], [7, 4], [6, 12], [5, 19], [3, 19]], cur, { sd: [1, 0] });
      pc.pgon([[23, 4], [19, 4], [20, 12], [21, 19], [23, 19]], cur, { sd: [1, 0] });
      pc.box(2, 1, 22, 4, cur);
      for (let x = 3; x < 24; x += 3) pc.set(x, 5, cur.d);
      pc.set(5, 12, YELLOW); pc.set(20, 12, YELLOW);
      return { frames: [done(pc)], ax: cx, ay, col: null, zb: 1 };
    },

    // interior door on a wall (anchor = floor line at the threshold)
    door_in(o) {
      const pc = new Pix(20, 33), ay = 32, cx = 10;
      const trim = tone('#ece2cc', 0.22, 0.3), d = tone(o.color || '#a8683c', 0.3, 0.28);
      pc.box(2, 2, 16, 30, trim, { bottom: false });
      pc.rect(4, 4, 12, 28, d.b); pc.hline(4, 15, 4, d.l); pc.vline(15, 5, 31, d.d);
      for (const [y, h] of [[6, 10], [18, 11]]) {
        pc.frame(6, y, 8, h, d.d); pc.hline(7, 12, y + 1, d.l); pc.vline(7, y + 1, y + h - 2, d.l);
      }
      pc.rect(13, 17, 2, 2, YEL.b); pc.set(13, 17, YEL.l);
      pc.hline(4, 15, 31, d.dd);
      return { frames: [done(pc)], ax: cx, ay, col: null, zb: 1, door: { x: 0, w: 12 } };
    },

    elevator(o) {
      const frames = [];
      for (let f = 0; f < 2; f++) {
        const pc = new Pix(32, 37), ay = 36;
        const fr = tone('#9aa0b4', 0.28, 0.35), dr = tone('#c4cad8', 0.25, 0.35);
        pc.box(1, 6, 30, 30, fr, { bottom: false });
        pc.rect(4, 9, 24, 27, dr.b);
        pc.vline(4, 9, 35, dr.l); pc.vline(17, 9, 35, dr.l);
        pc.vline(15, 9, 35, dr.d); pc.vline(16, 9, 35, INK); pc.vline(27, 9, 35, dr.d);
        pc.hline(4, 27, 9, dr.d);
        for (const x of [9, 22]) pc.vline(x, 13, 31, dr.d);
        // floor indicator
        pc.box(9, 0, 14, 6, DARKT);
        const on = '#ffb848', off = '#6a4a3a';
        pc.set(13, 2, f ? on : off); pc.hline(12, 14, 3, f ? on : off); // up
        pc.set(19, 3, f ? off : on); pc.hline(18, 20, 2, f ? off : on); // down
        pc.rect(29, 20, 1, 3, '#ffd870');
        frames.push(done(pc));
      }
      return { frames, fps: 0.8, ax: 16, ay: 36, col: null, zb: 1, door: { x: 0, w: 16 } };
    },

    // shop / kitchen counter, w tiles (left-anchored)
    counter(o) {
      const w = o.w || 3, W = w * TS, pc = new Pix(W, 27), ay = 26;
      const T = tone(o.top || '#eadcbc', 0.25, 0.35), F = tone(o.color || '#b0703c', 0.3, 0.28);
      pc.rect(1, 1, W - 2, 9, T.b); pc.hline(1, W - 2, 1, T.l); pc.hline(1, W - 2, 9, T.d);
      pc.rect(1, 10, W - 2, 15, F.b); pc.hline(1, W - 2, 10, F.dd);
      for (let x0 = 1; x0 < W - 2; x0 += TS) {
        const pw = Math.min(TS, W - 1 - x0);
        pc.frame(x0 + 2, 12, pw - 4, 10, F.d); pc.hline(x0 + 3, x0 + pw - 4, 13, F.l); pc.vline(x0 + 3, 13, 20, F.l);
        if (x0 > 1) pc.vline(x0, 11, 24, F.d);
      }
      pc.hline(1, W - 2, 24, F.dd); pc.hline(1, W - 2, 23, F.d);
      return { frames: [done(pc)], ax: 0, ay, col: [0, -18, W, 18] };
    },

    // store shelving with goods, w tiles (left-anchored)
    shelf(o) {
      const w = o.w || 2, W = w * TS, pc = new Pix(W, 38), ay = 37;
      const fr = tone(o.color || '#dcd4c4', 0.25, 0.3), back = o.color ? mix(o.color, '#2a1846', 0.38) : '#8a7c70';
      pc.rect(1, 1, W - 2, 35, fr.b); pc.hline(1, W - 2, 1, fr.l); pc.hline(1, W - 2, 2, fr.l);
      pc.rect(3, 4, W - 6, 31, back);
      const rows = [[4, 12], [14, 22], [24, 32]];
      const rnd = new RNG(o.seed || W * 7 + 3);
      for (const [y0, y1] of rows) {
        pc.hline(3, W - 4, y0, mix(back, '#2a1846', 0.4));
        if (o.goods !== false) i_goods(pc, 4, W - 5, y0 + 1, y1, rnd);
        pc.hline(1, W - 2, y1 + 1, fr.l); pc.hline(1, W - 2, y1 + 2, fr.d);
      }
      if (o.goods === false) { const c = tone('#e04a50'); pc.rect(W - 9, 18, 3, 4, c.b); pc.set(W - 9, 18, c.l); pc.vline(W - 7, 19, 21, c.d); pc.hline(W - 9, W - 7, 20, '#fffbe8'); }
      pc.vline(W - 2, 3, 35, fr.d); pc.hline(1, W - 2, 35, fr.dd);
      return { frames: [done(pc)], ax: 0, ay, col: [0, -10, W, 10] };
    },

    table(o) {
      const pc = new Pix(30, 23), ay = 22, t = tone(o.color || '#c98a50', 0.3, 0.3);
      pc.rect(1, 1, 28, 12, t.b); pc.hline(1, 28, 1, t.l);
      pc.hline(4, 12, 5, t.d); pc.hline(16, 25, 9, t.d); pc.hline(18, 22, 4, t.d);
      if (o.cloth) {
        const c = tone(o.cloth, 0.3, 0.3);
        pc.rect(7, 1, 16, 12, c.b); pc.hline(7, 22, 1, c.l);
        for (let x = 7; x < 23; x += 2) pc.set(x, 15, c.d);
        pc.rect(7, 13, 16, 2, c.b);
      }
      pc.rect(1, 13, 28, 3, t.d); pc.hline(1, 28, 15, t.dd);
      pc.box(2, 16, 3, 5, t, { top: false }); pc.box(25, 16, 3, 5, t, { top: false });
      // a mug, because someone always leaves one
      if (o.mug !== false) { pc.rect(20, 3, 3, 4, '#f4f0e8'); pc.vline(22, 3, 6, '#c8c0b4'); pc.set(20, 3, '#6a3a2a'); pc.set(21, 3, '#6a3a2a'); pc.set(23, 4, '#f4f0e8'); pc.set(23, 5, '#c8c0b4'); }
      return { frames: [done(pc, [15, ay, 13, 1.5])], ax: 15, ay, col: [-13, -11, 26, 11] };
    },

    chair(o) {
      const pc = new Pix(14, 19), ay = 18, t = tone(o.color || '#b8743c', 0.3, 0.3);
      pc.box(2, 1, 10, 7, t);
      pc.rect(4, 3, 6, 3, t.d); pc.vline(6, 3, 5, t.b); pc.vline(8, 3, 5, t.b);
      pc.rect(2, 8, 10, 4, t.l); pc.hline(2, 11, 8, mix(t.l, '#fff8e0', 0.4)); pc.vline(11, 8, 11, t.b);
      pc.rect(2, 12, 10, 2, t.d);
      pc.rect(2, 14, 2, 3, t.d); pc.rect(10, 14, 2, 3, t.d);
      return { frames: [done(pc, [7, ay, 6, 1.5])], ax: 7, ay, col: [-5, -5, 10, 5] };
    },

    bed(o) {
      const pc = new Pix(24, 34), ay = 33, wd = tone(o.wood || '#a8683c', 0.3, 0.28);
      const bl = tone(o.color || '#4a7ae8', 0.3, 0.3), sh = tone('#f6f2ea', 0.18, 0.3);
      pc.box(1, 1, 22, 7, wd); pc.rect(1, 0, 3, 2, wd.b); pc.rect(20, 0, 3, 2, wd.b);
      pc.frame(5, 3, 14, 3, wd.d);
      pc.rect(2, 8, 20, 21, sh.b);
      // pillow
      pc.rect(5, 9, 14, 5, '#ffffff'); pc.hline(5, 18, 13, sh.d); pc.vline(18, 9, 13, sh.d); pc.set(11, 11, sh.d); pc.set(12, 11, sh.d);
      // blanket with folded-over sheet
      pc.rect(2, 15, 20, 2, sh.l); pc.hline(2, 21, 16, sh.d);
      pc.rect(2, 17, 20, 12, bl.b);
      for (let x = 7; x < 22; x += 5) pc.vline(x, 17, 28, bl.d);
      pc.hline(2, 21, 22, bl.d); pc.vline(21, 17, 28, bl.d);
      for (let y = 18; y < 28; y += 5) for (let x = 4; x < 21; x += 5) pc.set(x, y + 1, bl.l);
      pc.box(1, 29, 22, 4, wd);
      return { frames: [done(pc, [12, ay, 11, 1.5])], ax: 12, ay, col: [-11, -26, 22, 26] };
    },

    sofa(o) {
      const pc = new Pix(38, 24), ay = 23, c = tone(o.color || '#d86a5a', 0.3, 0.3);
      pc.box(3, 1, 32, 10, c); pc.hline(4, 33, 2, c.l);
      pc.vline(18, 3, 9, c.d);
      pc.rect(7, 10, 24, 6, c.l); pc.hline(7, 30, 15, c.b); pc.vline(18, 10, 15, c.b); pc.hline(7, 30, 10, mix(c.l, '#fff8e0', 0.35));
      pc.box(1, 6, 6, 15, c); pc.box(31, 6, 6, 15, c);
      pc.hline(1, 5, 7, c.l); pc.hline(31, 35, 7, c.l);
      pc.rect(7, 16, 24, 5, c.b); pc.hline(7, 30, 16, c.d); pc.hline(1, 36, 20, c.dd);
      pc.rect(3, 21, 2, 2, BARK.d); pc.rect(33, 21, 2, 2, BARK.d);
      // throw pillow
      const p = tone(o.pillow || '#f2c43a', 0.28, 0.35);
      pc.pgon([[8, 7], [15, 6], [15, 12], [8, 12]], p, { sd: [1, 1] }); pc.set(11, 9, p.d); pc.set(12, 9, p.d);
      return { frames: [done(pc, [19, ay, 18, 1.5])], ax: 19, ay, col: [-17, -12, 34, 12] };
    },

    plant(o) {
      const pc = new Pix(20, 28), ay = 27, cx = 10;
      const pot = tone(o.pot || '#c8643c', 0.3, 0.3);
      const leaves = [[-62, 9, 0], [-30, 12, 1], [5, 13, 0], [38, 11, 1], [68, 8, 0], [-8, 9, 1]];
      for (const [deg, len, k] of leaves) {
        const a = deg * Math.PI / 180, bx = cx, by = 17;
        const tx = bx + Math.sin(a) * len, ty = by - Math.cos(a) * len;
        const px = Math.cos(a) * 2.4, py = Math.sin(a) * 2.4;
        const mx = bx + (tx - bx) * 0.55, my = by + (ty - by) * 0.55;
        const lf = k ? LEAF.dark : LEAF.green;
        pc.pgon([[bx, by], [mx - px, my - py], [tx, ty], [mx + px, my + py]], lf, { sd: [1, 1] });
        pc.line(Math.round(bx), Math.round(by), Math.round(tx), Math.round(ty), lf.d);
        pc.set(Math.round(tx), Math.round(ty), lf.b);
      }
      pc.box(4, 17, 12, 3, pot);
      pc.pgon([[5, 20], [15, 20], [14, 26], [6, 26]], pot, { sd: [1, 0] });
      pc.hline(5, 14, 17, '#4a3024'); pc.hline(6, 13, 21, pot.d);
      return { frames: [done(pc, [cx, ay, 6, 1.5])], ax: cx, ay, col: [-5, -4, 10, 4] };
    },

    bookshelf(o) {
      const pc = new Pix(26, 37), ay = 36, wd = tone(o.color || '#9a6038', 0.3, 0.28);
      pc.box(1, 1, 24, 35, wd); pc.hline(1, 24, 2, wd.l);
      const rnd = new RNG(o.seed || 21);
      const comps = [[4, 12], [14, 22], [24, 33]];
      comps.forEach(([y0, y1], i) => {
        pc.rect(3, y0, 20, y1 - y0 + 1, wd.dd);
        let x = 3;
        if (i === 1) { // a trophy, someone was proud of something
          const g = tone('#f2c43a', 0.28, 0.4);
          pc.rect(17, y1 - 1, 4, 2, g.d); pc.rect(18, y1 - 3, 2, 2, g.b); pc.rect(16, y1 - 7, 6, 4, g.b); pc.set(16, y1 - 7, g.l); pc.vline(21, y1 - 7, y1 - 4, g.d);
        }
        const xmax = i === 1 ? 15 : i === 2 ? 18 : 22;
        while (x < xmax) {
          const bw = rnd.int(2, 3), bh = rnd.int(y1 - y0 - 3, y1 - y0);
          if (x + bw > xmax + 1) break;
          const bt = tone(I_BOOKS[rnd.int(0, I_BOOKS.length - 1)], 0.3, 0.3);
          pc.rect(x, y1 - bh + 1, bw, bh, bt.b); pc.hline(x, x + bw - 1, y1 - bh + 1, bt.l); pc.vline(x + bw - 1, y1 - bh + 2, y1, bt.d);
          if (bh > 5) pc.hline(x, x + bw - 2, y1 - 2, bt.l);
          x += bw;
        }
        if (i === 2) { const bt = tone('#4a7ae8'); pc.line(x, y1, x + 3, y1 - 6, bt.b); pc.line(x + 1, y1, x + 4, y1 - 6, bt.d); }
        pc.hline(1, 24, y1 + 1, wd.l); if (y1 + 2 < 35) pc.hline(1, 24, y1 + 2, wd.b);
      });
      pc.vline(24, 2, 35, wd.d); pc.hline(1, 24, 35, wd.d);
      return { frames: [done(pc, [13, ay, 12, 1.5])], ax: 13, ay, col: [-12, -8, 24, 8] };
    },

    // desk with a chunky CRT computer, keyboard and the obligatory mug
    desk(o) {
      const frames = [];
      for (let f = 0; f < 2; f++) {
        const pc = new Pix(32, 31), ay = 30, wd = tone(o.color || '#b87a48', 0.3, 0.28);
        pc.rect(1, 12, 30, 7, wd.b); pc.hline(1, 30, 12, wd.l); pc.hline(1, 30, 18, wd.d);
        pc.rect(1, 19, 30, 10, wd.b); pc.hline(1, 30, 19, wd.dd);
        pc.rect(5, 20, 12, 9, mix(wd.dd, '#1a1030', 0.3));
        pc.vline(30, 19, 28, wd.d);
        for (const y of [20, 24]) { pc.frame(19, y + 1, 10, 3, wd.d); pc.set(23, y + 2, YEL.b); pc.set(24, y + 2, YEL.b); }
        pc.hline(1, 30, 28, wd.d);
        // CRT
        const cr = tone('#e6dcc2', 0.25, 0.3);
        pc.rect(9, 11, 6, 3, cr.d);
        pc.box(4, 1, 16, 11, cr);
        pc.rect(6, 3, 11, 7, '#1e4a3e');
        for (let y = 4; y < 9; y += 2) { const len = [8, 5, 7][(y >> 1) % 3] - (f && y === 8 ? 3 : 0); pc.hline(7, 7 + len - 1, y, '#7ae8a0'); }
        if (f) pc.set(11, 8, '#c8ffd8'); else pc.set(14, 8, '#c8ffd8');
        pc.set(7, 3, '#3a7a6a');
        pc.set(18, 10, '#4ae070');
        // sticky note
        pc.rect(17, 1, 3, 3, '#fff070'); pc.set(18, 2, '#c8a830');
        // keyboard
        pc.rect(6, 15, 13, 3, cr.b); pc.hline(6, 18, 17, cr.d);
        for (let x = 7; x < 18; x += 2) pc.set(x, 16, cr.d);
        // mug
        pc.rect(24, 12, 3, 4, '#e04a50'); pc.vline(26, 12, 15, '#a83040'); pc.set(27, 13, '#e04a50'); pc.set(24, 12, '#5a2a20'); pc.set(25, 12, '#5a2a20');
        frames.push(done(pc, [16, ay, 15, 1.5]));
      }
      return { frames, fps: 1.5, ax: 16, ay: 30, col: [-15, -10, 30, 10] };
    },

    // mad-science cabinet: screen waveform, blinking lights, bubbling tube
    labmachine(o) {
      const frames = [];
      for (let f = 0; f < 4; f++) {
        const pc = new Pix(30, 39), ay = 38, mt = tone(o.color || '#c4cad8', 0.28, 0.35);
        // glass tube on top
        const gl = tone('#bfe8f0', 0.2, 0.35), fl = tone('#6ae07a', 0.3, 0.4);
        pc.rect(19, 1, 7, 9, gl.b); pc.vline(19, 2, 9, gl.l);
        pc.rect(20, 4, 5, 6, fl.b); pc.hline(20, 24, 4, fl.l);
        for (let k = 0; k < 3; k++) { const by = 9 - ((f + k * 2) % 5); if (by > 4) pc.set(21 + k, by, '#e8ffe8'); }
        pc.rect(18, 0, 9, 1, mt.d);
        // cabinet
        pc.box(1, 9, 28, 28, mt); pc.hline(1, 28, 9, mt.l); pc.hline(1, 28, 10, mt.l);
        // screen + waveform
        pc.rect(4, 13, 12, 9, '#14302a');
        for (let x = 0; x < 12; x++) { const y = 17 + Math.round(Math.sin((x + f * 3) * 0.9) * 2.4); pc.set(4 + x, y, '#7af0a0'); }
        pc.hline(4, 15, 13, '#24443a');
        // dials
        for (const dx of [20, 25]) { pc.blob(dx, 15, 2.5, 2.5, M.METAL, { flat: true }); pc.set(dx, 15, INK); pc.set(dx + ((f + dx) % 3) - 1, 14, INK); }
        // light panel
        const lc = ['#ff5050', '#50e070', '#ffd040', '#50b0ff'];
        for (let i = 0; i < 6; i++) {
          const lx = 18 + (i % 3) * 3, ly = 20 + Math.floor(i / 3) * 3;
          const on = hash2(i, f, 77) > 0.45;
          pc.rect(lx, ly, 2, 2, on ? lc[i % 4] : '#4a4a5a'); if (on) pc.set(lx, ly, '#ffffff');
        }
        // big friendly button + vents
        pc.rect(4, 24, 4, 3, '#e04a50'); pc.hline(4, 7, 24, '#ff9a8a'); pc.hline(4, 7, 27, '#8a2a30');
        pc.rect(10, 25, 5, 1, '#fff070'); pc.set(10, 25, INK);
        for (let y = 29; y < 35; y += 2) pc.hline(4, 25, y, mt.d);
        pc.hline(1, 28, 36, mt.dd);
        frames.push(done(pc, [15, ay, 14, 1.5]));
      }
      return { frames, fps: 3, ax: 15, ay: 38, col: [-14, -10, 28, 10] };
    },

    fridge(o) {
      const pc = new Pix(18, 35), ay = 34, t = tone(o.color || '#eceeee', 0.2, 0.3);
      pc.box(1, 1, 16, 32, t); pc.hline(1, 16, 2, t.l);
      pc.hline(1, 16, 11, t.d); pc.hline(1, 16, 12, INK);
      pc.vline(3, 5, 8, M.METAL.d); pc.vline(3, 15, 21, M.METAL.d);
      // a kid's drawing held by magnets
      pc.rect(7, 16, 7, 7, '#fffbe8'); pc.line(8, 21, 10, 18, '#4a7ae8'); pc.line(10, 18, 12, 21, '#4a7ae8'); pc.set(12, 17, '#f2c43a');
      pc.set(10, 16, '#e04a50'); pc.set(13, 22, '#50b060');
      pc.rect(9, 5, 2, 2, '#f2c43a'); pc.rect(12, 7, 2, 2, '#e07888');
      pc.rect(2, 32, 14, 1, DARKT.b);
      return { frames: [done(pc, [9, ay, 8, 1.5])], ax: 9, ay, col: [-8, -8, 16, 8] };
    },

    // office cubicle partition run, w tiles (left-anchored)
    cubicle(o) {
      const w = o.w || 2, W = w * TS, pc = new Pix(W, 27), ay = 26;
      const fb = tone(o.color || '#7c8aaa', 0.25, 0.25), mt = tone('#c8ccd6', 0.25, 0.3);
      pc.rect(1, 3, W - 2, 21, fb.b);
      for (let y = 4; y < 23; y++) for (let x = 1; x < W - 1; x++) if (hash2(x & 15, y, 51) < 0.08) pc.set(x, y, fb.d);
      pc.rect(1, 1, W - 2, 2, mt.b); pc.hline(1, W - 2, 1, mt.l);
      for (let x = TS; x < W - 1; x += TS) pc.vline(x, 1, 24, mt.d);
      pc.hline(1, W - 2, 23, fb.d); pc.rect(1, 24, W - 2, 1, mt.d);
      for (let k = 0; k < w; k++) {
        const x0 = k * TS + 3, kind = (k + (o.seed || 0)) % 3;
        if (kind === 0) { pc.rect(x0, 6, 6, 7, '#fffbe8'); for (let y = 8; y < 12; y += 2) pc.hline(x0 + 1, x0 + 4, y, '#9a9aaa'); pc.set(x0 + 2, 6, '#e04a50'); }
        else if (kind === 1) { // "hang in there" cat poster
          pc.rect(x0 + 1, 5, 8, 8, '#bfe0f8'); pc.hline(x0 + 2, x0 + 7, 6, '#7a5a3a');
          pc.rect(x0 + 4, 7, 2, 2, '#f0a040'); pc.set(x0 + 4, 7, '#2b1d3a'); pc.rect(x0 + 3, 9, 4, 2, '#f0a040'); pc.hline(x0 + 2, x0 + 7, 12, '#e04a50');
        } else { pc.rect(x0 + 2, 8, 3, 3, '#fff070'); pc.rect(x0 + 6, 10, 3, 3, '#ffa0c0'); }
      }
      return { frames: [done(pc)], ax: 0, ay, col: [0, -7, W, 7] };
    },

    // office photocopier with a blinking error light
    printer(o) {
      const frames = [];
      for (let f = 0; f < 2; f++) {
        const pc = new Pix(24, 23), ay = 22, t = tone('#dcd8ce', 0.25, 0.3);
        pc.rect(3, 2, 18, 6, t.l); pc.hline(3, 20, 2, mix(t.l, '#fff8e0', 0.4)); pc.rect(5, 4, 10, 2, '#4a4a5a');
        pc.rect(16, 3, 4, 3, '#8a8aa0'); pc.set(17, 4, '#50e070'); pc.set(19, 4, f ? '#ff4040' : '#6a3030');
        pc.box(3, 8, 18, 12, t, { top: false }); pc.hline(3, 20, 8, t.dd);
        pc.hline(4, 19, 12, t.d); pc.hline(4, 19, 16, t.d);
        pc.rect(10, 10, 4, 1, t.dd); pc.rect(10, 14, 4, 1, t.dd); pc.rect(10, 18, 4, 1, t.dd);
        // output tray + paper
        pc.rect(0, 10, 3, 3, t.d); pc.rect(0, 9, 3, 1, '#ffffff');
        // a jammed sheet sticking out
        pc.rect(20, 11, 3, 2, '#ffffff'); pc.set(22, 13, '#ffffff');
        pc.rect(4, 20, 2, 1, DARKT.b); pc.rect(18, 20, 2, 1, DARKT.b);
        frames.push(done(pc, [12, ay, 10, 1.5]));
      }
      return { frames, fps: 1.5, ax: 12, ay: 22, col: [-10, -8, 20, 8] };
    },

    watercooler(o) {
      const frames = [];
      for (let f = 0; f < 2; f++) {
        const pc = new Pix(14, 29), ay = 28, wt = tone('#f0eeea', 0.2, 0.3), jug = tone('#78bdf0', 0.25, 0.4);
        pc.rect(3, 1, 8, 9, jug.b); pc.hline(4, 9, 1, jug.l); pc.vline(3, 2, 8, jug.l); pc.vline(10, 2, 9, jug.d);
        pc.hline(3, 10, 3, jug.d); pc.rect(5, 10, 4, 2, jug.d);
        pc.set(5 + f, 7 - f * 2, '#e6f6ff'); pc.set(8 - f, 5 + f, '#e6f6ff');
        pc.box(2, 12, 10, 15, wt); pc.hline(2, 11, 12, wt.l);
        pc.rect(4, 16, 2, 2, '#4a7ae8'); pc.rect(8, 16, 2, 2, '#e04a50');
        pc.rect(3, 20, 8, 2, '#4a4a5a'); pc.hline(3, 10, 20, '#6a6a7a');
        pc.rect(3, 26, 8, 1, wt.dd);
        frames.push(done(pc, [7, ay, 6, 1.5]));
      }
      return { frames, fps: 1.2, ax: 7, ay: 28, col: [-5, -6, 10, 6] };
    },

    // flat rug, w x h tiles, anchored at its top-left
    rug(o) {
      const w = o.w || 3, h = o.h || 2, W = w * TS, H = h * TS;
      const c = tone(o.color || '#c8504a', 0.3, 0.35), pc = new Pix(W, H);
      const x0 = 2, x1 = W - 3;
      pc.rect(x0, 0, x1 - x0 + 1, H, c.d);
      pc.rect(x0 + 2, 2, x1 - x0 - 3, H - 4, c.b);
      pc.frame(x0 + 3, 3, x1 - x0 - 5, H - 6, c.l);
      // diamond motif in the field
      const mx = (x0 + x1) / 2, my = H / 2;
      for (let y = 5; y < H - 5; y++) for (let x = x0 + 5; x < x1 - 4; x++) {
        const d = Math.abs(x - mx) / Math.max(4, (x1 - x0) / 2 - 6) + Math.abs(y - my) / Math.max(3, H / 2 - 5);
        if (Math.abs(d - 0.75) < 0.09 || (d < 0.25 && ((x + y) & 1) === 0)) pc.set(x, y, c.l);
        else if (Math.abs(d - 0.45) < 0.07) pc.set(x, y, c.d);
      }
      for (let y = 1; y < H - 1; y += 2) { pc.set(0, y, '#f4ead0'); pc.set(1, y, '#f4ead0'); pc.set(W - 1, y, '#f4ead0'); pc.set(W - 2, y, '#f4ead0'); }
      pc.hline(x0, x1, 0, c.dd); pc.hline(x0, x1, H - 1, c.dd); pc.vline(x0, 0, H - 1, c.dd); pc.vline(x1, 0, H - 1, c.dd);
      return { frames: [pc.toCanvas()], ax: 0, ay: 0, col: null, flat: true };
    },

    // wood-grain CRT on a stand with a VCR blinking 12:00
    tv(o) {
      const frames = [];
      for (let f = 0; f < 2; f++) {
        const pc = new Pix(24, 33), ay = 32, wd = tone('#8a5a3c', 0.3, 0.25), st = tone('#6a4a3a', 0.3, 0.25);
        pc.line(11, 8, 6, 1, '#6a6a7a'); pc.line(13, 8, 18, 2, '#6a6a7a'); pc.set(6, 0, '#c8c8d8'); pc.set(18, 1, '#c8c8d8');
        pc.box(2, 18, 20, 13, st); pc.rect(4, 22, 16, 6, '#2a2030');
        pc.rect(5, 24, 14, 3, '#3a3a48'); pc.hline(5, 18, 24, '#4a4a5a');
        if (f) { pc.hline(7, 9, 25, '#50f070'); pc.set(11, 25, '#50f070'); pc.hline(13, 14, 25, '#50f070'); }
        pc.box(3, 8, 18, 11, wd);
        pc.rect(5, 10, 11, 8, '#4a8ad0'); pc.hline(5, 15, 17, '#3a70b0');
        pc.set(6, 11, '#d8f0ff'); pc.set(7, 11, '#d8f0ff'); pc.set(6, 12, '#d8f0ff');
        const sy = 13 + f; pc.rect(10, sy, 3, 3, '#f8d040'); pc.set(10, sy + 1, '#2b1d3a'); pc.set(12, sy + 1, '#2b1d3a');
        pc.rect(17, 10, 2, 2, '#c8c8d8'); pc.rect(17, 13, 2, 2, '#c8c8d8'); pc.set(17, 16, '#50f070');
        frames.push(done(pc, [12, ay, 11, 1.5]));
      }
      return { frames, fps: 2, ax: 12, ay: 32, col: [-10, -8, 20, 8] };
    },

    piano(o) {
      const pc = new Pix(38, 36), ay = 35, b = tone(o.color || '#5a3a2e', 0.3, 0.25);
      // metronome on top
      const mt = tone('#c98a50', 0.3, 0.3);
      pc.pgon([[29, 6], [34, 6], [32.5, 1], [30.5, 1]], mt, { sd: [1, 0] }); pc.line(31, 5, 33, 0, INK);
      pc.box(1, 5, 36, 29, b); pc.hline(1, 36, 6, b.l); pc.hline(1, 36, 7, b.l);
      // sheet music
      pc.rect(12, 8, 13, 7, '#fbf6e8'); for (const y of [10, 12]) pc.hline(13, 23, y, '#a8a098');
      pc.set(15, 9, INK); pc.set(19, 11, INK); pc.set(22, 9, INK); pc.vline(16, 7, 9, INK);
      // keyboard shelf
      pc.rect(1, 16, 36, 2, b.l); pc.rect(2, 18, 34, 5, '#fbf8f0');
      for (let x = 3; x < 36; x += 3) pc.vline(x, 18, 22, '#c8c0b4');
      const blk = [1, 1, 0, 1, 1, 1, 0];
      for (let k = 0; k < 11; k++) if (blk[k % 7]) pc.rect(4 + k * 3, 18, 2, 3, '#2a2030');
      pc.hline(1, 36, 23, b.dd);
      pc.frame(5, 25, 28, 6, b.d); pc.hline(6, 31, 26, b.l);
      pc.rect(16, 32, 2, 1, '#f2c43a'); pc.rect(20, 32, 2, 1, '#f2c43a');
      pc.rect(2, 33, 4, 1, b.d); pc.rect(32, 33, 4, 1, b.d);
      return { frames: [done(pc, [19, ay, 18, 1.5])], ax: 19, ay, col: [-17, -11, 34, 11] };
    },

    stove(o) {
      const frames = [];
      for (let f = 0; f < 2; f++) {
        const pc = new Pix(18, 28), ay = 27, t = tone(o.color || '#f2eee2', 0.22, 0.3);
        pc.box(1, 4, 16, 5, t); for (let x = 3; x < 16; x += 4) pc.set(x, 6, INK);
        pc.rect(1, 9, 16, 6, mix(t.b, '#2a1846', 0.08)); pc.hline(1, 16, 9, t.l);
        for (const [x, y] of [[3, 10], [10, 10], [3, 13], [10, 13]]) { pc.rect(x, y, 5, 2, '#3a3848'); pc.hline(x + 1, x + 3, y, '#5a5868'); }
        // pot of something on the back-right burner
        const pt = tone('#6a8ad0', 0.3, 0.35);
        pc.rect(10, 7, 6, 4, pt.b); pc.hline(10, 15, 7, pt.l); pc.vline(15, 8, 10, pt.d); pc.set(9, 8, pt.d); pc.set(16, 8, pt.d);
        for (const [x, y] of f ? [[12, 5], [13, 3], [12, 1]] : [[13, 5], [12, 3], [13, 1]]) pc.set(x, y, '#ffffff');
        pc.box(1, 15, 16, 12, t, { top: false }); pc.hline(1, 16, 15, t.dd);
        pc.hline(3, 14, 17, M.METAL.d);
        pc.rect(4, 19, 10, 5, '#2a2030'); pc.hline(5, 12, 23, f ? '#f8a838' : '#e88838'); pc.set(5, 20, '#5a5868');
        frames.push(done(pc, [9, ay, 8, 1.5]));
      }
      return { frames, fps: 2, ax: 9, ay: 27, col: [-8, -6, 16, 6] };
    },

    // cash register: place on the same tile row as a counter; it sits on the counter top
    register(o) {
      const pc = new Pix(16, 31), ay = 30, t = tone(o.color || '#7a7a92', 0.28, 0.3);
      pc.box(3, 1, 7, 4, DARKT); pc.rect(4, 2, 5, 2, '#2a4a30'); pc.set(5, 2, '#7af0a0'); pc.set(7, 2, '#7af0a0'); pc.set(8, 3, '#7af0a0');
      pc.pgon([[1, 6], [15, 6], [15, 9], [1, 9]], t, { sd: [0, 1] }); pc.hline(1, 14, 5, t.l);
      for (let y = 6; y < 9; y += 2) for (let x = 3; x < 13; x += 2) pc.set(x, y, '#e8e4dc');
      pc.box(1, 9, 14, 3, t); pc.hline(2, 13, 10, t.d); pc.set(8, 10, '#f2c43a');
      return { frames: [done(pc)], ax: 8, ay, col: null, zb: 1 };
    },

    // arcade cabinet with an animated attract-mode screen
    arcade(o) {
      const frames = [], c = tone(o.color || '#5a42a8', 0.3, 0.3);
      for (let f = 0; f < 4; f++) {
        const pc = new Pix(18, 37), ay = 36;
        pc.box(1, 1, 16, 34, c);
        pc.rect(2, 2, 14, 5, '#f2c43a'); pc.hline(2, 15, 2, '#fff09a');
        for (let x = 3; x < 15; x += 2) pc.set(x, 4, (x + f) % 4 < 2 ? '#e04a50' : '#4a64c8');
        pc.rect(3, 8, 12, 10, '#101020');
        // invader shuffles side to side; ship below
        const ix = 5 + [0, 1, 2, 1][f];
        pc.rect(ix, 10, 5, 2, '#7af0a0'); pc.set(ix, 12, '#7af0a0'); pc.set(ix + 4, 12, '#7af0a0'); pc.set(ix + 1, 10, '#101020'); pc.set(ix + 3, 10, '#101020');
        pc.set(8, 15, '#f8f8ff'); pc.hline(7, 9, 16, '#f8f8ff');
        if (f & 1) pc.set(8, 13, '#ffd040');
        pc.set(4, 9, '#5a5a8a'); pc.set(13, 14, '#5a5a8a');
        pc.rect(2, 19, 14, 4, c.l); pc.hline(2, 15, 22, c.d);
        pc.set(5, 19, '#6a6a7a'); pc.rect(4, 18, 3, 2, '#e04a50'); pc.set(4, 18, '#ff9a8a');
        pc.rect(10, 20, 2, 1, '#50b0ff'); pc.rect(13, 20, 2, 1, '#ffd040');
        pc.frame(5, 26, 8, 6, c.d); pc.rect(7, 27, 1, 2, f & 1 ? '#ffb040' : '#c87a30'); pc.rect(10, 27, 1, 2, f & 1 ? '#ffb040' : '#c87a30');
        pc.line(2, 33, 15, 24, c.l);
        frames.push(done(pc, [9, ay, 8, 1.5]));
      }
      return { frames, fps: 4, ax: 9, ay: 36, col: [-8, -6, 16, 6] };
    },
  });

const YELLOW = '#f2c43a';
const DARKT = M.DARK;
const I_WALL = { plain: '#efe0c2', wallpaper: '#e8b6bc', brick: '#b45a48', office: '#c6ccda', lab: '#e8eeee', wood: '#b07a48', cave: '#6e6078' };
const I_BASEBOARD = { plain: '#8a5a3c', wallpaper: '#7a4a5a', brick: '#8a8496', office: '#5a5a72', lab: '#8a94a4', wood: '#6a4030' };
const I_BOOKS = ['#e04a50', '#4a64c8', '#50a060', '#f2c43a', '#8a5ab0', '#e88838', '#3a8a8a', '#f4eee0'];

// one wall pixel (x: local x, y: rows below the cap)
function i_wallPx(style, x, y, t, base) {
  const lx = x & 15;
  switch (style) {
    case 'wallpaper': {
      const sx = x & 7;
      if (sx === 0) return t.d;
      const by = (y >> 3) & 1, mx = (x + by * 8) & 15, my = y & 7;
      if (mx === 4 && my === 4) return t.d;
      if ((mx === 3 || mx === 5) && my === 4 || mx === 4 && (my === 3 || my === 5)) return t.l;
      return t.b;
    }
    case 'brick': {
      const row = Math.floor(y / 5), ly = y % 5, off = (row & 1) * 4, bx = x + off, k = bx & 7;
      if (ly === 4 || k === 7) return mix(base, '#e8dcc8', 0.5);
      const alt = hash2((bx >> 3) & 1, row, 3) < 0.35;
      if (ly === 0) return t.l;
      if (ly === 3 || k === 6) return t.d;
      return alt ? mix(t.b, t.d, 0.45) : t.b;
    }
    case 'office': {
      if (y === 18) return '#f4f0e8';
      if (y === 19) return '#a8a4b0';
      if (y > 19) { const lo = mix(base, '#3a3a5a', 0.38); return (x & 3) === 0 ? mix(lo, '#2a1846', 0.25) : lo; }
      return t.b;
    }
    case 'lab': {
      if (y >= 16 && y <= 18) return y === 16 ? '#6ad4c8' : y === 17 ? '#34a0a0' : '#1e6a6a';
      if ((x & 7) === 7 || (y & 7) === 7) return t.d;
      if ((x & 7) === 0 && (y & 7) === 0) return '#ffffff';
      return t.b;
    }
    case 'wood': {
      const k = x & 7;
      if (k === 0) return t.dd;
      if (k === 1) return t.l;
      if (hash2(lx, y >> 2, 5) < 0.08) return t.d;
      return t.b;
    }
    case 'cave': {
      const H = [7, 6, 8, 6, 7, 6];
      let r = 0, yy = y;
      while (yy >= H[r % H.length]) { yy -= H[r % H.length]; r++; }
      const rh = H[r % H.length];
      const s1 = (r * 5 + 2) & 15, s2 = (s1 + 6 + (r % 3)) & 15;
      const d1 = (lx - s1 + 16) & 15, d2 = (lx - s2 + 16) & 15;
      if (yy === rh - 1 || d1 === 0 || d2 === 0) return t.dd;
      if ((yy === 0 || yy === rh - 2) && (d1 === 1 || d2 === 1 || d1 === 15 || d2 === 15)) return t.dd; // chipped corners
      if (yy === 0 || d1 === 1 || d2 === 1) return t.l;
      if (yy === rh - 2 || d1 === 15 || d2 === 15) return t.d;
      if (hash2(lx, y, 61) < 0.05) return t.d;
      return t.b;
    }
    default:
      return t.b;
  }
}

// colourful packaged goods on a store shelf between x0..x1, rows y0..y1
function i_goods(pc, x0, x1, y0, y1, rnd) {
  const cols = ['#e04a50', '#f2c43a', '#4a7ae8', '#50b060', '#f08ab0', '#e88838', '#f4eee0', '#8a5ab0'];
  let x = x0 + rnd.int(0, 1);
  while (x < x1) {
    const kind = rnd.int(0, 2), c = tone(cols[rnd.int(0, cols.length - 1)], 0.3, 0.35);
    if (kind === 0) { // can
      const w = 3, h = 5; if (x + w > x1 + 1) break;
      pc.rect(x, y1 - h + 1, w, h, c.b); pc.hline(x, x + w - 1, y1 - h + 1, '#c8ccd8'); pc.vline(x + w - 1, y1 - h + 2, y1, c.d); pc.hline(x, x + 1, y1 - 2, '#fffbe8');
      x += w;
    } else if (kind === 1) { // cereal box
      const w = 4, h = rnd.int(6, Math.min(8, y1 - y0)); if (x + w > x1 + 1) break;
      pc.rect(x, y1 - h + 1, w, h, c.b); pc.hline(x, x + w - 1, y1 - h + 1, c.l); pc.vline(x + w - 1, y1 - h + 2, y1, c.d);
      pc.rect(x + 1, y1 - h + 3, 2, 2, '#fffbe8');
      x += w;
    } else { // bottle
      const h = 7; if (x + 2 > x1 + 1) break;
      pc.rect(x, y1 - 4, 2, 5, c.b); pc.set(x + 1, y1 - 4, c.d); pc.vline(x + 1, y1 - 3, y1, c.d); pc.vline(x, y1 - h + 1, y1 - 5, c.b); pc.set(x, y1 - h + 1, '#c8ccd8');
      x += 2;
    }
    x += rnd.chance(0.35) ? 1 : 0;
  }
}


// ================================================================== GARDEN / NATURE DECOR
// Garden / nature decor (section file, merged into props.js). Small scatter
// props so the world never feels barren: flat ground decals + little upright bits.

const D1_NOINK = '#00000000';
const D1_GRASSINK = '#2f6a3c';
const D1_TERRA = tone('#d0703a', 0.3, 0.28);
const D1_STEM = '#3e8e48', D1_STEM2 = '#58a84a';

  Object.assign(BUILD, {
    // ------------------------------------------------------------ ground decals (flat)
    pebbles(o) {
      const seed = o.seed || 1, rnd = new RNG(seed * 31 + 5);
      const pc = new Pix(18, 10);
      const tones = [tone('#b4b0c8', 0.3, 0.35), tone('#c8b49a', 0.3, 0.3), tone('#a8a4b8', 0.3, 0.35)];
      const shapes = [['lbb', 'bdd'], ['lb', 'bd'], ['lbbb', 'bbdd'], ['lb'], ['.lb', 'lbd', 'bd.']];
      const cells = [[2, 2], [8, 1], [13, 3], [4, 6], [10, 6], [14, 7]];
      for (const [cx, cy] of cells) {
        if (rnd.chance(0.15)) continue;
        const sh = rnd.pick(shapes), t = rnd.pick(tones);
        pc.ascii(sh, { l: t.l, b: t.b, d: t.d }, cx + rnd.int(-1, 1), cy + rnd.int(0, 1));
      }
      pc.outline('#5e5a6e');
      return { frames: [pc.toCanvas()], ax: 9, ay: 9, col: null, flat: true };
    },
    puddle(o) {
      const s = o.size || 1, rx = 8 * s, ry = 3.6 * s;
      const W = Math.round(rx * 2 + rx * 0.5 + 4), H = Math.round(ry * 2 + 5), cx = Math.round(rx + 2), cy = Math.round(ry + 2);
      const pc = new Pix(W, H);
      const e = (x, y, ex, ey, ax, ay) => { const nx = (x + 0.5 - ex) / ax, ny = (y + 0.5 - ey) / ay; return nx * nx + ny * ny <= 1; };
      const ins = (x, y) => e(x, y, cx, cy, rx, ry) || e(x, y, cx + rx * 0.75, cy + ry * 0.45, rx * 0.45, ry * 0.6) || e(x, y, cx - rx * 0.5, cy - ry * 0.3, rx * 0.5, ry * 0.6);
      const wt = { l: '#e2f4ff', b: '#78b2e6', d: '#4f86c8' };
      pc.shape(0, 0, W, H, ins, wt, { sd: [0, -2] }); // bank shadow on the top edge
      // sky reflection: two short white streaks lower-left
      const gx = Math.round(cx - rx * 0.4), gy = Math.round(cy + ry * 0.2);
      pc.hline(gx, gx + Math.round(3 * s), gy, wt.l); pc.hline(gx + Math.round(4 * s), gx + Math.round(5 * s), gy, wt.l);
      pc.hline(gx + 2, gx + 2 + Math.round(2 * s), gy + 1 + Math.round(s - 1), '#a8d4f4');
      pc.set(Math.round(cx + rx * 0.5), cy, '#a8d4f4');
      pc.outline('#56708a');
      return { frames: [pc.toCanvas()], ax: cx, ay: H - 1, col: null, flat: true };
    },
    leaves(o) {
      const seed = o.seed || 1, rnd = new RNG(seed * 17 + 3);
      const base = o.color || '#e8963a';
      const cols = [tone(base, 0.3, 0.3), tone(mix(base, '#d03a3a', 0.55), 0.3, 0.3), tone(mix(base, '#f6d04a', 0.6), 0.3, 0.3)];
      const shapes = [['.lb', 'lbd', 'bd.'], ['bl.', 'dbl', '.db'], ['lbb.', '.bdd'], ['.l.', 'lbb', '.bd']];
      const pc = new Pix(28, 15);
      for (let gy = 0; gy < 2; gy++) for (let gx = 0; gx < 4; gx++) {
        if (rnd.chance(0.25)) continue;
        const t = rnd.pick(cols), sh = rnd.pick(shapes);
        const x = 2 + gx * 6 + rnd.int(0, 2) + (gy & 1) * 2, y = 2 + gy * 6 + rnd.int(0, 2);
        pc.ascii(sh, { l: t.l, b: t.b, d: t.d }, x, y);
        if (rnd.chance(0.5)) pc.set(x + sh[0].length, y + sh.length - 1, t.dd); // little stem
      }
      pc.outline(mix(base, '#4a2418', 0.55));
      return { frames: [pc.toCanvas()], ax: 14, ay: 14, col: null, flat: true };
    },
    clover(o) {
      const seed = o.seed || 1, rnd = new RNG(seed * 13 + 7);
      const map = { l: '#7ccc66', b: '#4aa04a', d: '#2f7a3a', w: '#fffbe8', p: '#f0c8d8' };
      const leaf = ['.lb.', '.bd.', 'lblb', 'bdbd'];
      const pc = new Pix(22, 13);
      const spots = [[2, 4], [7, 2], [12, 5], [16, 2], [5, 8], [10, 8], [16, 7]];
      for (const [x, y] of spots) if (!rnd.chance(0.25)) pc.ascii(leaf, map, x + rnd.int(0, 1), y + rnd.int(0, 1));
      // a white clover blossom or two
      for (let i = 0; i < 2; i++) {
        if (i && rnd.chance(0.5)) continue;
        const x = 3 + rnd.int(0, 14), y = 1 + rnd.int(0, 4);
        pc.ascii(['ww', 'wp'], map, x, y); pc.set(x + 1, y + 2, D1_STEM);
      }
      pc.outline(D1_GRASSINK);
      return { frames: [pc.toCanvas()], ax: 11, ay: 12, col: null, flat: true };
    },
    daisies(o) {
      const seed = o.seed || 1, frames = [];
      for (const sway of [0, 1]) {
        const rnd = new RNG(seed * 19 + 1), pc = new Pix(22, 13);
        const n = 5 + rnd.int(0, 1), heads = [];
        for (let i = 0; i < n; i++) {
          const x = 2 + Math.round((i + rnd.range(0, 0.6)) * (17 / n)), y = 1 + rnd.int(0, 5), sw = sway && (i & 1) ? 1 : 0;
          heads.push([x, y, sw, rnd.chance(0.6)]);
          const fx = x + sw;
          pc.set(fx, y, '#ffffff'); pc.set(fx - 1, y + 1, '#ffffff'); pc.set(fx + 1, y + 1, '#ffffff'); pc.set(fx, y + 2, '#d8d4e8');
          pc.set(fx, y + 1, '#f6c832');
        }
        pc.outline(D1_GRASSINK);
        for (const [x, y, sw, lf] of heads) {
          for (let yy = y + 3; yy <= 12; yy++) { const xx = Math.round(x + sw - sw * (yy - y - 3) / Math.max(1, 12 - y - 3)); if (!pc.opaque(xx, yy)) pc.set(xx, yy, D1_STEM); }
          if (lf) { pc.set(x - 1, 10, D1_STEM2); pc.set(x - 2, 9, D1_STEM2); pc.set(x + 1, 11, D1_STEM2); }
        }
        frames.push(pc.toCanvas());
      }
      return { frames, fps: 1.1, ax: 11, ay: 12, col: null, flat: true };
    },
    picnicblanket(o) {
      const c = o.color || '#e04a50', t = tone(c, 0.3, 0.3);
      const pc = new Pix(36, 25), x0 = 2, y0 = 8, w = 32, h = 15;
      const mid = mix(c, '#fffbe8', 0.45);
      for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) {
        const i = ((x - x0) >> 2) & 1, j = ((y - y0) / 3 | 0) & 1;
        pc.set(x, y, i && j ? t.b : (i || j) ? mid : '#fffbe8');
      }
      // front hem (thickness) + ruffled corners
      pc.hline(x0, x0 + w - 1, y0 + h, t.d); pc.hline(x0 + 1, x0 + w - 2, y0 + h + 1, t.dd);
      pc.clear(x0, y0); pc.clear(x0 + w - 1, y0);
      // folded corner, bottom-left
      pc.pgon([[x0, y0 + h - 4], [x0 + 5, y0 + h], [x0, y0 + h]], { l: '#fffbe8', b: mid, d: t.d }, { sd: [1, 1] });
      // wicker basket with handle
      const wk = tone('#c8964a', 0.3, 0.3);
      for (let a = 0; a <= Math.PI; a += 0.08) pc.set(Math.round(25 + Math.cos(a) * 4), Math.round(6 - Math.sin(a) * 5), wk.d);
      pc.box(20, 5, 10, 7, wk);
      for (let y = 6; y < 11; y++) for (let x = 20 + (y & 1); x < 29; x += 2) pc.set(x, y, wk.d);
      pc.hline(20, 29, 5, wk.l); pc.rect(22, 4, 3, 1, '#e04a50'); pc.set(26, 4, '#7ccc66'); // napkin + leaf peeking out
      // sandwich + apple
      const br = { l: '#f8e4a8', b: '#e8c47a', d: '#c89a58' };
      pc.pgon([[7, 12], [14, 12], [7, 17]], br, { sd: [1, 1] }); pc.line(8, 13, 12, 13, '#6ab84a');
      pc.rect(16, 15, 3, 3, '#e04a50'); pc.set(16, 15, '#f8a0a0'); pc.set(18, 17, '#a02838'); pc.set(17, 14, '#6a4028');
      pc.outline(mix(c, INK, 0.6));
      return { frames: [pc.toCanvas()], ax: 18, ay: 24, col: null, flat: true };
    },

    // ------------------------------------------------------------ small upright decor
    leafpile(o) {
      const c = o.color || '#e8963a', t = tone(c, 0.3, 0.3), seed = o.seed || 1;
      const pc = new Pix(24, 15), base = 13, cx = 12;
      pc.blob(12, 9.5, 9.5, 4, t, { sd: [2, 2] });
      pc.blob(8, 7.5, 4.5, 3, t, { sd: [1, 1] }); pc.blob(15, 7, 4.5, 3, t, { sd: [1, 1] }); pc.blob(11.5, 5.5, 3.8, 2.6, t, { sd: [1, 1] });
      const red = tone(mix(c, '#d03a3a', 0.6)), yel = tone(mix(c, '#f6d04a', 0.65));
      const rnd = new RNG(seed * 5 + 9), chips = [red, yel, t, red, yel];
      for (let i = 0; i < 26; i++) {
        const x = rnd.int(3, 20), y = rnd.int(4, 12), ch = chips[i % chips.length];
        if (!pc.opaque(x, y) || !pc.opaque(x + 1, y + 1) || !pc.opaque(x - 1, y)) continue;
        if (pc.get(x + 1, y + 1) === rgbaOf(t.d)) continue;
        pc.set(x, y, ch.l); pc.set(x + 1, y, ch.b); pc.set(x, y + 1, ch.b); pc.set(x + 1, y + 1, ch.d);
      }
      pc.set(9, 3, BARK.b); pc.set(10, 2, BARK.b); // a twig poking out
      // stragglers on the ground
      pc.ascii(['lb', 'bd'], { l: red.l, b: red.b, d: red.d }, 0, 11); pc.ascii(['lb'], { l: yel.l, b: yel.b }, 21, 12);
      return { frames: [done(pc, [cx, base, 10, 1.5])], ax: cx, ay: base, col: null };
    },
    sunflower(o) {
      const frames = [], leaf = tone('#4ca43e', 0.32, 0.3), pet = tone('#f6c832', 0.28, 0.35), disk = tone('#7a4a2a', 0.3, 0.25);
      for (const sway of [0, 1]) {
        const pc = new Pix(16, 31), base = 29, cx = 7;
        pc.vline(cx, 10, base, leaf.b); pc.vline(cx + 1, 11, base, leaf.d);
        pc.pgon([[cx, 20], [cx - 5, 16], [cx - 6, 18], [cx - 3, 21]], leaf, { sd: [1, 1] });
        pc.pgon([[cx + 1, 24], [cx + 6, 20], [cx + 7, 22], [cx + 3, 25]], leaf, { sd: [1, 1] });
        const hx = cx + 0.5 + sway, hy = 7.5;
        for (let k = 0; k < 10; k++) {
          const a = k / 10 * Math.PI * 2, px = hx + Math.cos(a) * 3.9, py = hy + Math.sin(a) * 3.9;
          const lowerRight = Math.cos(a - Math.PI / 4) > 0.35;
          pc.blob(px, py, 1.8, 1.8, pet, { flat: true });
          if (lowerRight) pc.ellipse(px + 0.3, py + 0.3, 1.2, 1.2, pet.d);
          else if (Math.cos(a + 3 * Math.PI / 4) > 0.5) pc.set(Math.round(px - 0.5), Math.round(py - 0.5), pet.l);
        }
        pc.blob(hx, hy, 2.9, 2.9, disk, { sd: [1, 1] });
        pc.set(Math.round(hx - 1), Math.round(hy - 1), disk.l);
        pc.set(Math.round(hx), Math.round(hy), disk.dd); pc.set(Math.round(hx + 1), Math.round(hy - 1), disk.dd); pc.set(Math.round(hx - 1), Math.round(hy + 1), disk.dd);
        frames.push(done(pc, [cx + 0.5, base, 4, 1.5]));
      }
      return { frames, fps: 0.8, ax: 7, ay: 29, col: [-2, -2, 5, 3] };
    },
    cattails(o) {
      const frames = [], head = tone('#7a4a2a', 0.3, 0.3);
      const blades = ['#4e9a48', '#3e8a42', '#6ab858'];
      for (const sway of [0, 1]) {
        const pc = new Pix(20, 28), base = 26, rnd = new RNG(o.seed || 5);
        for (let i = 0; i < 6; i++) {
          const x = 4 + i * 2.4 + rnd.range(-0.4, 0.4), top = 8 + rnd.int(0, 8), lean = Math.round((i - 2.5) * 1.3);
          pc.line(Math.round(x), base, Math.round(x + lean + sway * ((i & 1) ? 1 : 0)), top, blades[i % 3]);
        }
        for (const [x, top, len] of [[5, 3, 5], [9, 1, 6], [13, 4, 5], [16, 7, 4]]) {
          const hx = x + (x & 2 ? sway : -sway);
          pc.line(x, base, hx, top + len, '#5aa84c');
          pc.set(hx, top - 2, '#5aa84c'); pc.set(hx, top - 1, '#5aa84c');
          pc.rect(hx - 1, top, 2, len, head.b); pc.vline(hx - 1, top, top + 1, head.l); pc.vline(hx, top + 1, top + len - 1, head.d);
        }
        pc.outline('#1f3a30');
        frames.push(pc.toCanvas());
      }
      return { frames, fps: 0.9, ax: 10, ay: 26, col: [-5, -3, 10, 4] };
    },
    gardenbed(o) {
      const w = o.w || 2, W = w * TS, pc = new Pix(W, 26), base = 24, seed = o.seed || 3;
      const wood = tone(o.color || '#b8784a', 0.3, 0.28), soil = tone('#6e4a30', 0.3, 0.22);
      // back + side rails (seen from above), soil, front planks
      pc.box(1, 9, W - 2, 3, wood, { side: false });
      pc.rect(1, 9, 2, 9, wood.b); pc.rect(W - 3, 9, 2, 9, wood.d); pc.vline(1, 9, 17, wood.l);
      pc.rect(3, 12, W - 6, 6, soil.b);
      pc.hline(3, W - 4, 12, soil.d);
      for (let x = 4; x < W - 4; x++) if (hash2(x, 7, seed) < 0.3) pc.set(x, 14 + (x % 3), soil.l);
      pc.box(1, 17, W - 2, 7, wood); pc.hline(1, W - 2, 20, wood.d);
      pc.vline(2, 18, 23, wood.dd); pc.vline(W - 3, 18, 23, wood.dd);
      for (const x of [3, W - 4]) { pc.set(x, 18, '#8a8aa0'); pc.set(x, 21, '#8a8aa0'); }
      // veggies in a row
      const rnd = new RNG(seed * 7 + w);
      const lettuce = tone('#8ad65a', 0.32, 0.3), tom = tone('#e04a50', 0.3, 0.4), car = '#f08a2a';
      const kinds = ['lettuce', 'carrot', 'tomato', 'flower', 'lettuce', 'carrot'];
      let k = rnd.int(0, 5);
      for (let x = 7; x <= W - 6; x += 7) {
        const kind = kinds[k++ % kinds.length];
        if (kind === 'lettuce') {
          pc.blob(x, 13, 3.4, 2.8, lettuce, { sd: [1, 1] }); pc.set(x, 13, lettuce.d); pc.set(x - 1, 12, lettuce.l); pc.set(x + 1, 14, lettuce.d);
        } else if (kind === 'carrot') {
          for (const dx of [-2, 0, 2]) { pc.line(x, 14, x + dx, 9, '#5aa84c'); pc.set(x + dx, 9, '#7ccc66'); }
          pc.rect(x - 1, 14, 3, 2, car); pc.set(x - 1, 14, '#f8b060');
        } else if (kind === 'tomato') {
          pc.vline(x + 2, 4, 15, BARK.b); pc.set(x + 2, 4, BARK.l);
          pc.blob(x, 9, 3, 4, LEAF.green, { sd: [1, 1] });
          for (const [tx, ty] of [[x - 2, 7], [x, 10], [x - 1, 12]]) { pc.rect(tx, ty, 2, 2, tom.b); pc.set(tx, ty, tom.l); pc.set(tx + 1, ty + 1, tom.d); }
        } else {
          const fc = rnd.pick(['#f07a9a', '#a878d8', '#f6c832', '#ffffff']);
          pc.line(x, 14, x, 7, D1_STEM); pc.set(x - 1, 11, D1_STEM2); pc.set(x + 1, 12, D1_STEM2);
          pc.set(x, 5, fc); pc.set(x - 1, 6, fc); pc.set(x + 1, 6, fc); pc.set(x, 7, fc); pc.set(x, 6, '#f8c838');
        }
      }
      return { frames: [done(pc, [W / 2, base, W / 2 - 1, 1.5])], ax: 0, ay: base, col: [0, -10, W, 10] };
    },
    birdbath(o) {
      const pc = new Pix(20, 24), base = 22, cx = 10, st = tone('#bcb8cc', 0.28, 0.3);
      pc.box(5, 19, 10, 3, st);
      pc.box(8, 11, 4, 8, st, { top: false }); pc.vline(8, 12, 18, st.l);
      pc.pgon([[2, 9], [18, 9], [14, 13], [6, 13]], st, { sd: [1, 1] });
      pc.blob(10, 8.5, 8.5, 3.4, st, { sd: [1, 1], rim: true });
      const wt = tone('#78b2e6', 0.25, 0.5);
      pc.blob(10, 8.2, 6.5, 2.1, wt, { flat: true });
      pc.hline(6, 13, 7, wt.d); pc.hline(8, 10, 9, wt.l); pc.set(12, 9, wt.l);
      // a little sparrow perched on the rim
      const sp = { b: '#5a8ae0', d: '#3a5ab0', k: INK, o: '#f8a838', w: '#f0a060' };
      pc.ascii(['.bb..', 'okbbb', '.wwbd', '..wdd'], sp, 1, 2);
      return { frames: [done(pc, [cx, base, 6, 1.5])], ax: cx, ay: base, col: [-5, -3, 10, 4] };
    },
    birdhouse(o) {
      const frames = [], body = tone(o.color || '#6aa8d8', 0.3, 0.3), roof = tone(o.roof || '#e04a50', 0.3, 0.3);
      for (const peek of [0, 1]) {
        const pc = new Pix(18, 36), base = 34, cx = 9;
        pc.box(8, 16, 3, 18, M.WOOD, { top: false }); pc.vline(8, 17, 33, M.WOOD.l);
        pc.box(4, 9, 11, 9, body);
        pc.pgon([[2, 10.5], [9.5, 3], [17, 10.5]], roof, { sd: [0, 1] });
        for (let y = 5; y < 10; y++) for (let x = 10; x < 17; x++) if (pc.get(x, y) === rgbaOf(roof.b) && x - 10 > y - 5 - 1) pc.set(x, y, roof.d);
        pc.hline(3, 16, 10, roof.dd);
        pc.rect(8, 12, 3, 3, '#2a1d3a'); pc.set(8, 12, body.d);
        pc.hline(8, 10, 16, BARK.b); pc.set(11, 16, BARK.d); // perch
        if (peek) {
          const bird = { y: '#f6c832', Y: '#d8a02a', k: INK, o: '#f08a2a', w: '#fffbe8' };
          pc.ascii(['.yy.', 'ykwy', 'yyYoo'], bird, 7, 11);
        }
        frames.push(done(pc, [9, base, 4, 1.5]));
      }
      return { frames, fps: 0.6, ax: 9, ay: 34, col: [-2, -2, 5, 3] };
    },
    flowerpot(o) {
      const c = o.color || '#f07a9a', pc = new Pix(16, 18), base = 16, cx = 8;
      const fl = tone(c, 0.3, 0.35);
      pc.blob(8, 7, 5.5, 3.6, LEAF.green, { sd: [1, 1] });
      pc.leafMarks(2, 3, 14, 10, LEAF.green.b, LEAF.green.d, 41, 0.12);
      for (const [x, y] of [[5, 4], [9, 3], [11, 6], [6, 7]]) {
        pc.set(x, y - 1, fl.b); pc.set(x - 1, y, fl.b); pc.set(x + 1, y, fl.d); pc.set(x, y + 1, fl.d); pc.set(x, y, '#fff2a0'); pc.set(x - 1, y - 1, fl.l);
      }
      pc.pgon([[4, 11], [12, 11], [11, 16], [5, 16]], D1_TERRA, { sd: [1, 1] });
      pc.box(3, 9, 10, 3, D1_TERRA); pc.vline(5, 12, 15, D1_TERRA.l);
      return { frames: [done(pc, [cx, base, 5, 1.5])], ax: cx, ay: base, col: [-4, -3, 8, 4] };
    },
    fern(o) {
      const pc = new Pix(22, 22), base = 20, cx = 11;
      const f = tone('#4ca850', 0.34, 0.32), pot = tone(o.pot || '#5a8ac8', 0.3, 0.3);
      const frond = (dir, up, len, curve) => {
        for (let i = 0; i <= len; i++) {
          const x = Math.round(cx + dir * i), y = Math.round(12 - up * i + curve * i * i);
          pc.set(x, y, f.d);
          if (i > 1 && i < len) { pc.set(x, y - 1, i & 1 ? f.l : f.b); pc.set(x, y + 1, f.b); if (i < len - 2) pc.set(x + dir, y - 1, f.b); }
        }
      };
      frond(-1, 0.2, 9, 0.09); frond(1, 0.2, 9, 0.09);
      frond(-0.9, 0.6, 8, 0.08); frond(0.9, 0.6, 8, 0.08);
      frond(-0.5, 1, 8, 0.06); frond(0.5, 1, 8, 0.06); frond(-0.1, 1.15, 9, 0.03);
      pc.pgon([[7, 14], [15, 14], [14, 20], [8, 20]], pot, { sd: [1, 1] });
      pc.box(6, 12, 10, 3, pot); pc.vline(8, 15, 19, pot.l);
      return { frames: [done(pc, [cx, base, 5, 1.5])], ax: cx, ay: base, col: [-4, -3, 8, 4] };
    },
    gnome(o) {
      const pc = new Pix(12, 19), base = 17;
      const rows = [
        '....R.....',
        '....RR....',
        '...RRr....',
        '...RRRr...',
        '..RRRRRr..',
        '..RRRRRrr.',
        '.RRRRRRRr.',
        '..ssssss..',
        '..kgkkgk..',
        '..CsnnsC..',
        '.WWWnnWWw.',
        'sBWWWWWWBs',
        '.BBWWWWwB.',
        '.BBBWWwBb.',
        '.LLLLYLLL.',
        '..GG..GG..',
        '.OOO..OOO.',
      ];
      const r = M.RED, map = { R: r.b, r: r.d, s: '#f2b890', C: '#f4a0a0', n: '#f08a70', k: '#1a1224', g: '#8ab8e8',
        W: '#fffbe8', w: '#d8d0c8', B: '#4a6ad0', b: '#33489a', L: '#5a3a2a', Y: '#f2c43a', G: '#3a8a4a', O: '#6a4028' };
      if (o.color) { const t = tone(o.color); map.R = t.b; map.r = t.d; }
      pc.ascii(rows, map, 1, 0);
      return { frames: [done(pc, [6, base, 4, 1.5])], ax: 6, ay: base, col: [-3, -2, 6, 3] };
    },
    flamingo(o) {
      const pc = new Pix(14, 23), base = 21;
      const rows = [
        '.....ppp....',
        '....ppkpww..',
        '....pp...k..',
        '...pp.......',
        '...pp.......',
        '....pp......',
        '.....pp.....',
        '.....pp.....',
        '...ppppppp..',
        '.pplllllpPp.',
        'pplllllppPP.',
        '.PPppppppP..',
        '...PPPPPP...',
      ];
      const pk = tone(o.color || '#f27aa8', 0.3, 0.35);
      pc.ascii(rows, { p: pk.b, P: pk.d, l: pk.l, k: INK, w: '#fffbe8' }, 1, 0);
      pc.outline(INK);
      pc.vline(6, 14, base, '#3a3850'); pc.vline(8, 14, base - 1, '#3a3850'); pc.set(8, base, '#5a5870');
      return { frames: [done(pc, [7, base, 4, 1.5], D1_NOINK)], ax: 7, ay: base, col: null };
    },
    sprinkler(o) {
      const frames = [], body = tone('#f2c43a', 0.28, 0.35), noz = tone('#4a8ad0', 0.3, 0.3);
      for (let f = 0; f < 3; f++) {
        const pc = new Pix(34, 22), base = 20, cx = 17;
        pc.box(13, 17, 8, 3, body); pc.box(15, 14, 4, 3, noz);
        pc.outline(INK);
        // garden hose snaking away (no ink - it's thin)
        for (let x = 1; x < 13; x++) pc.set(x, 19 - Math.round(Math.sin(x * 0.6) * 0.8), x & 1 ? '#3e9a48' : '#4fb056');
        // fan of jets, swinging left -> centre -> right
        const lean = (f - 1) * 0.55;
        for (let j = -2; j <= 2; j++) {
          const a = lean + j * 0.28;
          for (let t = 0.08; t <= 1; t += 0.07) {
            const x = cx + Math.sin(a) * 15 * t, y = 13 - Math.sin(t * Math.PI * 0.85) * 12 + t * 4;
            const on = ((t * 14 + f + j) | 0) % 3 !== 0;
            if (on) pc.set(Math.round(x), Math.round(y), (j & 1) ? '#ffffff' : '#bfe6ff');
          }
        }
        // drips on the grass
        for (let k = 0; k < 3; k++) pc.set(cx - 12 + k * 11 + f * 2, base - (k + f) % 2, '#9ad0f4');
        frames.push(done(pc, [cx, base, 5, 1.2], D1_NOINK));
      }
      return { frames, fps: 4, ax: 17, ay: 20, col: null };
    },
    windchime(o) {
      const frames = [], iron = M.IRON;
      for (const sway of [0, 1]) {
        const pc = new Pix(18, 30), base = 28;
        pc.box(3, 4, 2, base - 4, iron, { top: false });
        // shepherd's hook
        for (const [x, y] of [[4, 3], [5, 2], [6, 1], [7, 1], [8, 1], [9, 1], [10, 2], [11, 3]]) { pc.set(x, y, iron.b); }
        pc.set(11, 4, iron.d);
        pc.box(7, 7, 9, 2, M.WOOD, { side: false });
        pc.outline(INK);
        pc.vline(11, 5, 6, '#e8e4d8');
        // tubes (no ink, thin) + clapper + sail
        const tubes = [[8, 6], [10, 9], [12, 7], [14, 5]];
        for (const [x, len] of tubes) {
          const sx = x + sway;
          pc.set(x, 10, '#e8e4d8');
          pc.vline(sx, 11, 11 + len, '#e8ecf6'); pc.vline(sx, 13, 11 + len, '#b8bccc'); pc.set(sx, 11 + len, '#6a6880');
        }
        pc.vline(11 + sway, 10, 19, '#e8e4d8');
        pc.rect(10 + sway, 16, 3, 2, M.WOOD.b); pc.set(10 + sway, 16, M.WOOD.l);
        pc.vline(11 + sway * 2, 20, 21, '#e8e4d8');
        pc.rect(10 + sway * 2, 22, 3, 4, '#e86a8a'); pc.set(10 + sway * 2, 22, '#f8a8c0'); pc.vline(12 + sway * 2, 23, 25, '#b84a6a');
        frames.push(done(pc, [4, base, 3, 1.2], D1_NOINK));
      }
      return { frames, fps: 1.2, ax: 4, ay: 28, col: [-2, -2, 4, 3] };
    },
    kitetree(o) {
      const s = o.size || 1, leaf = LEAF[o.leaf || 'green'], seed = o.seed || 2;
      const rx = Math.round(20 * s), ry = Math.round(17 * s);
      const W = rx * 2 + 8, trunkH = Math.round(12 * s), H = ry * 2 + trunkH + 12;
      const cx = rx + 3, base = H - 3, cy = base - trunkH - ry + 2;
      const frames = [];
      const kR = tone('#e04a50', 0.3, 0.35), kY = tone('#f6c832', 0.28, 0.35);
      for (const sway of [0, 1]) {
        const pc = new Pix(W, H);
        const tw = Math.max(4, Math.round(6 * s));
        pc.pgon([[cx - tw / 2, cy + 4], [cx + tw / 2, cy + 4], [cx + tw / 2, base - 2], [cx + tw / 2 + 2, base], [cx - tw / 2 - 2, base], [cx - tw / 2, base - 2]], BARK, { sd: [2, 0] });
        pc.vline(Math.round(cx - 1), base - trunkH + 4, base - 3, BARK.d);
        canopy(pc, cx, cy, rx, ry, leaf, seed, { sway });
        // the kite, poking out of the upper-right edge of the canopy (tilted)
        const kx = cx + rx * 0.6, ky = cy - ry * 0.82, ca = Math.cos(0.5), sa = Math.sin(0.5);
        for (let y = Math.floor(ky - 9); y <= ky + 10; y++) for (let x = Math.floor(kx - 9); x <= kx + 9; x++) {
          const dx = x + 0.5 - kx, dy = y + 0.5 - ky, u = dx * ca + dy * sa, v = -dx * sa + dy * ca;
          const r = Math.abs(u) / 5.6 + Math.abs(v) / (v < 0 ? 4.8 : 8);
          if (r > 1) continue;
          let c = (u < 0) === (v < 0) ? kR.b : kY.b;
          if (u > 0 && r > 0.72) c = (u < 0) === (v < 0) ? kR.d : kY.d;
          else if (u < 0 && v < 0 && r > 0.75) c = kY.l;
          if (Math.abs(u) < 0.5 && v > -3.5) c = '#7a4a2a';
          pc.set(x, y, c);
        }
        // a twig crossing the kite so it reads as snagged
        pc.line(Math.round(kx - 6), Math.round(ky + 3), Math.round(kx - 2), Math.round(ky + 1), BARK.b);
        pc.outline(INK);
        // tail string with bows, dangling below the canopy
        const tx0 = Math.round(kx - 8 * sa), ty0 = Math.round(ky + 8 * ca);
        const tailLen = Math.round(ry * 1.15);
        for (let i = 0; i < tailLen; i++) {
          const x = Math.round(tx0 + Math.sin(i * 0.35 + sway * 1.2) * 1.3 + i * 0.12), y = ty0 + i;
          pc.set(x, y, '#f6f0e2');
          if (i > 3 && i % 5 === 0) { const bc = (i / 5) & 1 ? kR.b : '#4a7ae8'; pc.set(x - 1, y, bc); pc.set(x + 1, y, bc); }
        }
        frames.push(done(pc, [cx, base - 1, rx * 0.7, 3], D1_NOINK));
      }
      return { frames, fps: 0.7, ax: Math.round(cx), ay: base, col: [-5, -4, 10, 6] };
    },
    laundryline(o) {
      const w = o.w || 4, W = w * TS, frames = [];
      const post = tone('#a8b0c0', 0.3, 0.3);
      for (const flap of [0, 1]) {
        const pc = new Pix(W, 34), base = 31, ly = 8;
        // T-posts
        for (const px of [2, W - 4]) { pc.box(px, ly - 1, 2, base - ly + 1, post, { top: false }); pc.box(px - 2, ly - 2, 6, 2, post, { side: false }); }
        const lineY = x => Math.round(ly + Math.sin(Math.PI * (x - 3) / (W - 6)) * 3);
        // clothes, hung from the line
        const items = ['socks', 'undies', 'shirt', 'cape', 'socks', 'undies'];
        let i = 0;
        const IW = { socks: 7, undies: 13, shirt: 12, cape: 12 };
        for (let x = 7; x + IW[items[i % items.length]] <= W - 5; i++) {
          const kind = items[i % items.length], y = lineY(x + 4) + 1;
          if (kind === 'socks') {
            const st = { r: '#e04a50', w: '#fffbe8', R: '#a83040', W: '#d8d0c8' };
            pc.ascii(['ww..ww.', 'rr..rr.', 'ww..ww.', 'rr..rr.', 'ww..ww.', 'rrR.rrR'], st, x, y);
            x += 9;
          } else if (kind === 'undies') {
            const u = tone('#fffbe8', 0.18, 0.2);
            pc.pgon([[x, y], [x + 12, y], [x + 12, y + 5], [x + 8 + flap, y + 8], [x + 4 + flap, y + 8], [x, y + 5]], u, { sd: [1, 1] });
            pc.hline(x, x + 11, y, '#a8b8e8'); pc.hline(x + 1, x + 10, y + 1, '#c8d4f4');
            for (const [hx, hy] of [[x + 2, y + 3], [x + 7, y + 4], [x + 5, y + 6]]) { pc.set(hx, hy, '#e04a50'); pc.set(hx + 1, hy, '#e04a50'); pc.set(hx, hy + 1, '#a83040'); }
            x += 15;
          } else if (kind === 'shirt') {
            const sh = tone('#5a9ad0', 0.3, 0.3);
            pc.pgon([[x, y], [x + 10, y], [x + 11, y + 3], [x + 9, y + 3], [x + 9, y + 10], [x + 1, y + 10], [x + 1, y + 3], [x - 1, y + 3]], sh, { sd: [1, 1] });
            pc.hline(x + 4, x + 6, y, sh.dd); pc.rect(x + 4, y + 4, 3, 2, '#f6c832');
            x += 14;
          } else {
            const cp = tone('#d83a4a', 0.3, 0.3);
            pc.pgon([[x + 1, y], [x + 9, y], [x + 11 + flap, y + 13], [x - 1 + flap, y + 13]], cp, { sd: [1, 1] });
            pc.pgon([[x + 5, y + 3], [x + 7.5, y + 5.5], [x + 5, y + 8], [x + 2.5, y + 5.5]], { l: '#fff2a0', b: '#f6c832', d: '#c89a28' }, { flat: true });
            pc.hline(x + 1, x + 8, y, cp.l);
            x += 14;
          }
        }
        pc.outline(INK);
        // the line itself + pegs (thin, no ink)
        for (let x = 2; x < W - 2; x++) if (!pc.opaque(x, lineY(x)) || pc.get(x, lineY(x)) === rgbaOf(INK)) pc.set(x, lineY(x), '#f0ece0');
        frames.push(done(pc, null, D1_NOINK));
      }
      // collide only with the two posts: col is null, `cols` lists both post rects (anchor-relative)
      return { frames, fps: 1, ax: 0, ay: 31, col: null, cols: [[1, -3, 4, 4], [W - 5, -3, 4, 4]] };
    },
  });


// ================================================================== URBAN CLUTTER DECOR
// Urban / clutter decor: small scatter props so streets, yards and lots never feel empty.
  Object.assign(BUILD, {
    // wooden crate; stack:2 puts a second (slightly askew) crate on top
    crate(o) {
      const two = (o.stack || 1) >= 2, H = two ? 25 : 15, t = D2_CRATE;
      const pc = new Pix(17, H), base = H - 2;
      d2_crate(pc, 1, H - 14, t);
      if (two) d2_part(pc, d2_rectIn(2, 1, 14, 13), () => d2_crate(pc, 2, 1, t), t.dd);
      return { frames: [done(pc, [8, base, 8, 1.5])], ax: 8, ay: base, col: [-7, -5, 14, 6] };
    },
    // low shipping pallet (walk-over, drawn flat)
    pallet(o) {
      const pc = new Pix(23, 10), t = tone('#b89870', 0.3, 0.28);
      pc.rect(1, 1, 21, 4, t.b); pc.hline(1, 21, 1, t.l);
      for (let x = 5; x < 22; x += 4) pc.vline(x, 1, 4, t.dd);
      pc.hline(1, 21, 5, t.d);
      pc.rect(1, 6, 21, 2, '#3a2830');
      for (const x of [1, 10, 19]) { pc.rect(x, 6, 3, 2, t.b); pc.set(x + 2, 7, t.d); }
      pc.hline(1, 21, 8, t.d);
      pc.outline(INK);
      return { frames: [pc.toCanvas()], ax: 11, ay: 8, col: null, flat: true };
    },
    // wooden barrel by default; color gives a painted steel drum
    barrel(o) {
      const pc = new Pix(13, 17), base = 15, steel = !!o.color;
      const t = steel ? tone(o.color, 0.3, 0.3) : tone('#b87a48', 0.3, 0.26);
      pc.pgon(steel ? [[1, 3], [12, 3], [12, 15], [1, 15]] : [[2, 3], [11, 3], [12, 7], [12, 11], [11, 15], [2, 15], [1, 11], [1, 7]], t, { sd: [2, 0], rim: true });
      if (steel) {
        for (const y of [7, 11]) { pc.hline(2, 10, y, t.l); pc.hline(1, 11, y + 1, t.d); }
      } else {
        pc.vline(5, 6, 13, t.d); pc.vline(8, 6, 13, t.d);
        for (const y of [5, 12]) { pc.hline(1, 11, y, M.IRON.b); pc.set(2, y, M.IRON.l); pc.set(11, y, M.IRON.d); }
      }
      const lid = steel ? tone(mix(o.color, '#c8ccd8', 0.45), 0.3, 0.3) : tone('#d8a66a', 0.3, 0.3);
      pc.blob(6.5, 3.5, 5.5, 2.2, lid, { flat: true });
      pc.hline(3, 9, 2, lid.l);
      if (steel) { pc.rect(8, 3, 2, 1, lid.d); } else { pc.hline(3, 10, 4, lid.d); pc.set(6, 3, lid.d); }
      return { frames: [done(pc, [6, base, 6, 1.5])], ax: 6, ay: base, col: [-5, -4, 11, 5] };
    },
    // little stacked sandbag wall (3 + 2)
    sandbags(o) {
      const pc = new Pix(28, 14), base = 12, t = tone(o.color || '#cfae6e', 0.3, 0.3);
      for (const x of [1, 9, 17]) d2_bag(pc, x, 7, t);
      for (const x of [5, 13]) d2_bag(pc, x, 3, t);
      return { frames: [done(pc, [14, base, 13, 1.5])], ax: 14, ay: base, col: [-13, -6, 26, 7] };
    },
    // three traffic cones nested in a stack (you see the three square bases)
    conestack(o) {
      const pc = new Pix(14, 22), base = 20, or = tone('#f07a2a', 0.3, 0.3), pl = tone('#d8601e', 0.3, 0.28);
      pc.pgon([[3.5, 20], [10.5, 20], [8, 2], [6, 2]], or, { sd: [1, 0], rim: true });
      pc.rect(6, 1, 2, 1, or.b);
      pc.hline(5, 8, 4, '#fffbe8'); pc.hline(5, 9, 7, '#fffbe8'); pc.set(8, 4, '#d8d4c8'); pc.set(9, 7, '#d8d4c8');
      for (const y of [10, 14, 18]) { pc.rect(1, y, 12, 1, pl.l); pc.rect(1, y + 1, 12, 1, pl.d); pc.set(12, y, pl.b); }
      return { frames: [done(pc, [7, base, 6, 1.5])], ax: 7, ay: base, col: [-5, -4, 10, 5] };
    },
    // square patio table with a tilted striped umbrella and a lemonade
    umbrellatable(o) {
      const pc = new Pix(34, 34), base = 32, ax = 17;
      const ct = tone(o.color || '#3aa070', 0.3, 0.3), wt = tone('#f6f0e2', 0.22, 0.3), tt = tone('#e8e2d4', 0.28, 0.3);
      pc.vline(9, 27, 31, tt.d); pc.vline(24, 27, 31, tt.d); pc.vline(10, 27, 30, tt.b);
      pc.box(8, 23, 18, 4, tt, { bottom: false }); pc.hline(8, 25, 26, tt.d); pc.hline(8, 25, 27, tt.dd);
      pc.line(17, 24, 14, 3, '#5a5870');
      // lemonade
      pc.rect(20, 20, 2, 3, '#f8e070'); pc.set(20, 20, '#fff8c0'); pc.set(21, 22, '#d8b040'); pc.line(21, 19, 22, 18, '#e04a50');
      // canopy panels from the apex down to a tilted, scalloped hem
      const apx = 14, apy = 1, n = 6, b = [];
      for (let i = 0; i <= n; i++) b.push([1 + i * 31 / n, 15 - i * 7 / n]);
      for (let i = 0; i < n; i++) {
        const [x0, y0] = b[i], [x1, y1] = b[i + 1];
        pc.pgon([[apx, apy], [x0, y0], [(x0 + x1) / 2, (y0 + y1) / 2 + 1.6], [x1, y1]], (i & 1) ? wt : ct, { sd: [1, 1] });
      }
      pc.set(apx, 0, '#5a5870');
      return { frames: [done(pc, [ax, base, 12, 2])], ax, ay: base, col: [-9, -5, 18, 6] };
    },
    // picnic cooler: colored body, white lid, carry handle
    cooler(o) {
      const pc = new Pix(18, 14), base = 12, c = tone(o.color || '#4a7ae8', 0.3, 0.3), w = M.WHITE;
      pc.rect(1, 8, 1, 2, c.d); pc.rect(16, 8, 1, 2, c.d);
      pc.box(2, 7, 14, 6, c, { top: false });
      pc.rect(5, 9, 8, 2, '#fff8e0'); pc.hline(6, 11, 9, '#e8e0cc'); pc.hline(6, 9, 10, c.l);
      pc.rect(2, 3, 14, 3, w.b); pc.hline(2, 15, 3, w.l); pc.hline(2, 15, 6, w.d); pc.vline(15, 4, 5, w.d);
      pc.hline(5, 12, 1, M.METAL.b); pc.set(5, 2, M.METAL.d); pc.set(12, 2, M.METAL.d); pc.hline(7, 10, 1, '#3a3850');
      return { frames: [done(pc, [9, base, 8, 1.5])], ax: 9, ay: base, col: [-7, -4, 14, 5] };
    },
    // sidewalk chalk doodles (flat): sun, stick figure, heart, flower
    chalk(o) {
      const rnd = new RNG(((o.seed || 1) * 7919 + 13) >>> 0), pc = new Pix(34, 14);
      const pool = [D2_CHALK.sun, D2_CHALK.kid, D2_CHALK.heart, D2_CHALK.flower];
      for (let i = pool.length - 1; i > 0; i--) { const j = rnd.int(0, i); [pool[i], pool[j]] = [pool[j], pool[i]]; }
      let x = 1;
      for (const d of pool.slice(0, 3)) {
        const h = d.rows.length, w = d.rows[0].length;
        pc.ascii(d.rows, { '#': d.c }, x, rnd.int(1, Math.max(1, 13 - h)), rnd.chance(0.5));
        x += w + 2 + rnd.int(0, 1);
      }
      return { frames: [pc.toCanvas()], ax: 17, ay: 13, col: null, flat: true };
    },
    // chalk hopscotch court (flat), 1-8 plus a dome, with a pebble on 4
    hopscotch(o) {
      const H = 54, pc = new Pix(19, H), yb = H - 2, c = '#fff6dce0', dg = o.digits || '#ffc8dce8';
      const row = k => yb - 7 * (k + 1);
      const cells = [[1], [2], [3], [4, 5], [6], [7, 8]];
      cells.forEach((nums, k) => {
        const y = row(k);
        if (nums.length === 1) { pc.frame(5, y, 9, 8, c); d2_digit(pc, nums[0], 8, y + 2, dg); }
        else { pc.frame(1, y, 9, 8, c); pc.frame(9, y, 9, 8, c); d2_digit(pc, nums[0], 4, y + 2, dg); d2_digit(pc, nums[1], 12, y + 2, dg); }
      });
      const top = row(5);
      for (let a = 0; a <= Math.PI; a += 0.05) pc.set(Math.round(9 + Math.cos(a) * 4.5), Math.round(top - Math.sin(a) * 5.5), c);
      pc.set(9, top - 3, '#ffe070e8'); pc.set(8, top - 2, '#ffe070e8'); pc.set(10, top - 2, '#ffe070e8'); pc.set(9, top - 2, '#ffe070e8');
      // the pebble marker, tossed just past the 6
      const py = row(4) + 2, px = 14;
      pc.rect(px + 1, py + 1, 3, 2, M.STONE.b); pc.set(px + 1, py + 1, M.STONE.l); pc.set(px + 3, py + 2, M.STONE.d);
      for (const [x, y] of [[1, 0], [2, 0], [3, 0], [0, 1], [0, 2], [4, 1], [4, 2], [1, 3], [2, 3], [3, 3]]) pc.set(px + x, py + y, INK);
      return { frames: [pc.toCanvas()], ax: 9, ay: yb, col: null, flat: true };
    },
    // scattered litter (flat): crushed can, candy wrapper, paper cup, banana peel
    trash(o) {
      const rnd = new RNG(((o.seed || 1) * 7919 + 29) >>> 0), pc = new Pix(24, 12);
      const pool = ['can', 'wrapper', 'cup', 'peel'];
      for (let i = pool.length - 1; i > 0; i--) { const j = rnd.int(0, i); [pool[i], pool[j]] = [pool[j], pool[i]]; }
      const slots = [[1, 5], [9, 1], [16, 6]];
      pool.slice(0, 3).forEach((k, i) => {
        const [sx, sy] = slots[i];
        pc.ascii(D2_TRASH[k], D2_TRASH_C, sx + rnd.int(0, 1), sy + rnd.int(0, 1), rnd.chance(0.5));
      });
      pc.outline(D2_SOFT);
      return { frames: [pc.toCanvas()], ax: 12, ay: 10, col: null, flat: true };
    },
    // one lost mitten (flat)
    mitten(o) {
      const t = tone(o.color || '#d83a50', 0.3, 0.3), pc = new Pix(12, 12);
      pc.ascii(D2_MITTEN, { L: t.l, c: t.b, C: t.d, w: '#f6f0e2', W: '#d8d0c0' }, 1, 1, !!o.flip);
      pc.set(4, 5, '#fff6e8'); pc.set(3, 6, '#fff6e8'); pc.set(5, 6, '#fff6e8'); pc.set(4, 7, '#fff6e8');
      pc.outline(D2_SOFT);
      return { frames: [pc.toCanvas()], ax: 6, ay: 10, col: null, flat: true };
    },
    // scattered sheets of paper (flat), maybe a crumpled ball
    papers(o) {
      const rnd = new RNG(((o.seed || 1) * 7919 + 47) >>> 0), pc = new Pix(26, 14);
      d2_sheet(pc, 1 + rnd.int(0, 2), 2 + rnd.int(0, 2), 8, 7, rnd.chance(0.5) ? 1 : -1);
      d2_sheet(pc, 10 + rnd.int(0, 3), 1 + rnd.int(0, 3), 7, 6, rnd.chance(0.5) ? 1 : -1);
      if (rnd.chance(0.6)) { const x = 19 + rnd.int(0, 2), y = 6 + rnd.int(0, 3); pc.rect(x, y, 4, 3, '#f8f4ea'); pc.set(x + 1, y + 1, '#c8c0b0'); pc.set(x + 3, y + 2, '#d8d0c0'); pc.set(x + 2, y, '#d8d0c0'); pc.set(x + 1, y - 1, '#f8f4ea'); }
      else d2_sheet(pc, 17 + rnd.int(0, 2), 5 + rnd.int(0, 2), 7, 6, 1);
      pc.outline(D2_SOFT);
      return { frames: [pc.toCanvas()], ax: 13, ay: 12, col: null, flat: true };
    },
    // skateboard left upside-down mid-wipeout (wheels up), walk-over
    skateboard(o) {
      const pc = new Pix(21, 11), d = tone(o.color || '#4a9ad8', 0.3, 0.3), wh = tone('#f2d24a', 0.3, 0.3);
      pc.hline(3, 17, 3, d.l); pc.rect(2, 4, 17, 3, d.b); pc.hline(3, 17, 7, d.d); pc.set(18, 6, d.d);
      pc.hline(6, 14, 5, '#fffbe8'); pc.set(10, 4, '#e04a50'); pc.set(10, 6, '#e04a50'); pc.set(9, 5, '#e04a50'); pc.set(11, 5, '#e04a50');
      for (const x of [5, 15]) {
        pc.vline(x, 2, 8, M.METAL.b); pc.set(x, 5, M.METAL.d);
        pc.rect(x - 1, 1, 3, 2, wh.b); pc.set(x - 1, 1, wh.l); pc.rect(x - 1, 8, 3, 2, wh.b); pc.set(x + 1, 9, wh.d);
      }
      pc.outline(INK);
      return { frames: [pc.toCanvas()], ax: 10, ay: 9, col: null, flat: true };
    },
    // bicycle on its kickstand, with a front basket (baguette included)
    bicycle(o) {
      const pc = new Pix(27, 19), base = 18, c = tone(o.color || '#e04a50', 0.3, 0.3);
      const RH = [6, 12], BB = [12, 13], ST = [10, 5], HT = [18, 5], HB = [18, 8], FH = [19, 12];
      const L = (a, b, col) => pc.line(a[0], a[1], b[0], b[1], col);
      L(RH, ST, c.b); L(RH, BB, c.d); L(BB, ST, c.b); L(ST, HT, c.l); L(BB, HB, c.b); L(HT, FH, c.d);
      pc.line(12, 14, 10, 17, M.METAL.d);
      pc.hline(8, 11, 3, '#4a3438'); pc.set(8, 3, '#6a5058'); pc.set(10, 4, M.METAL.d);
      pc.vline(18, 3, 4, M.METAL.d); pc.hline(16, 18, 2, M.METAL.b); pc.set(16, 2, '#3a3850');
      const bk = tone('#c8945a', 0.3, 0.3);
      pc.rect(19, 3, 5, 4, bk.b); pc.hline(19, 23, 3, bk.l); pc.hline(19, 23, 5, bk.d); pc.vline(21, 3, 6, bk.d);
      pc.line(20, 2, 23, 0, '#e8b060'); pc.set(21, 1, '#f8d090'); pc.set(23, 0, '#c88a40');
      pc.outline(INK);
      for (const [cx, cy] of [[6.5, 12.5], [19.5, 12.5]]) d2_wheel(pc, cx, cy);
      pc.rect(11, 13, 2, 2, '#6a687a'); pc.hline(12, 14, 15, '#3a3850');
      return { frames: [done(pc, [13, base, 11, 1.5], '#00000000')], ax: 13, ay: base, col: [-10, -3, 20, 4] };
    },
    // shopping cart, abandoned, with one sad cabbage
    // shopping cart: see-through wire basket (painted frame: o.color), red grip, a paper bag and a box inside
    cart(o) {
      const W = 25, H = 20, base = 18, fr = tone(g_col(o.color, '#a8acc0'), 0.28, 0.35), bag = tone('#d8b078', 0.3, 0.3);
      const B = [[5, 5], [23, 5], [21, 14], [8, 14]];            // basket: x 5..22, y 5..13
      const pc = new Pix(W, H), mask = new Pix(W, H);
      mask.pgon(B, fr, { flat: true });
      pc.pgon(B, fr, { flat: true });                              // solid for the outline, opened up below
      pc.line(5, 5, 2, 2, fr.b); pc.line(5, 6, 2, 3, fr.d);        // handle + grip
      pc.rect(0, 1, 3, 2, '#e04a50'); pc.set(0, 1, '#f07a6a');
      pc.line(9, 14, 8, 16, fr.d); pc.line(20, 14, 19, 16, fr.d); pc.hline(8, 19, 16, fr.b);   // chassis
      for (const x of [7, 18]) { pc.rect(x, 17, 2, 2, '#2a2838'); pc.set(x, 17, '#5a5870'); }
      const c = done(pc, [13, base, 10, 1.5]), g = c.getContext('2d');
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++)
        if (mask.opaque(x - 1, y) && mask.opaque(x + 1, y) && mask.opaque(x, y - 1) && mask.opaque(x, y + 1)) g.clearRect(x, y, 1, 1);
      // contents (inked), then the wire over them (no ink, so the gaps stay open)
      const top = new Pix(W, H);
      top.rect(14, 3, 5, 10, bag.b); top.vline(18, 4, 12, bag.d); for (const x of [14, 16, 18]) top.set(x, 3, bag.l);
      top.rect(9, 9, 4, 4, '#c89a5a'); top.hline(9, 12, 9, '#e0b878'); top.vline(12, 10, 12, '#a87a44');
      top.outline(INK);
      for (let y = 6; y < 13; y++) for (let x = 7; x < 22; x++) {
        if (!mask.opaque(x, y)) continue;
        if ((x - 7) % 3 === 0 || y === 9) top.set(x, y, y > 9 ? fr.d : fr.b);
        else if (top.get(x, y) === rgbaOf(INK)) top.clear(x, y);   // keep the contents' ink off the open mesh
      }
      top.hline(5, 22, 5, fr.l); top.hline(8, 20, 13, fr.d);
      g.drawImage(top.toCanvas(), 0, 0);
      return { frames: [c], ax: 13, ay: base, col: [-8, -3, 16, 4] };
    },
    // bucket: kind 'mop' (galvanized, soapy, mop in it) or 'sand' (red pail + shovel)
    bucket(o) {
      const sand = o.kind === 'sand', H = sand ? 18 : 26, pc = new Pix(14, H), base = H - 2;
      const t = sand ? tone(o.color || '#e04a50', 0.3, 0.3) : tone(o.color || '#a8acc0', 0.28, 0.35);
      const top = base - 8;
      if (sand) pc.line(8, top, 12, top - 6, '#f2c43a'), pc.rect(11, top - 7, 2, 2, '#f2c43a'), pc.set(12, top - 7, '#d8a020');
      else { pc.line(6, top, 10, 1, '#c98a50'); pc.line(7, top, 11, 1, '#a86a3a'); }
      pc.pgon([[2, top], [12, top], [11, base + 1], [3, base + 1]], t, { sd: [2, 0], rim: true });
      pc.hline(3, 10, top + 3, t.d);
      pc.blob(7, top, 5, 1.6, tone(sand ? '#ecc485' : '#7aa8d8', 0.3, 0.4), { flat: true });
      pc.hline(3, 10, top - 1, t.l);
      if (sand) { pc.set(5, top, '#d8a868'); pc.set(9, top, '#fff0c0'); }
      else {
        pc.set(5, top, '#ffffff'); pc.set(8, top - 1, '#ffffff'); pc.set(9, top, '#e6f6ff');
        for (const [x, y] of [[4, top + 1], [5, top + 2], [6, top + 1], [6, top + 3], [7, top + 1]]) pc.set(x, y, '#ece4cc');
      }
      pc.line(2, top, 4, top - 3, '#6a687a'); pc.line(4, top - 3, 9, top - 3, '#6a687a'); pc.line(9, top - 3, 12, top, '#6a687a');
      return { frames: [done(pc, [7, base, 5, 1.5])], ax: 7, ay: base, col: [-4, -3, 8, 4] };
    },
    // red toolbox with a wrench left lying beside it
    toolbox(o) {
      const pc = new Pix(27, 13), base = 11, c = tone(o.color || '#e04a50', 0.3, 0.3);
      pc.rect(2, 3, 13, 2, c.l); pc.hline(2, 14, 4, c.b);
      pc.box(2, 5, 13, 7, c, { top: false });
      pc.hline(2, 14, 6, c.dd); pc.rect(7, 6, 3, 2, M.METAL.b); pc.set(9, 7, M.METAL.d);
      pc.hline(5, 11, 1, M.METAL.b); pc.set(5, 2, M.METAL.d); pc.set(11, 2, M.METAL.d); pc.hline(6, 10, 1, '#3a3850');
      pc.ascii(['MM....MMM', '.MMMMMM.M', 'MM....MMM'], { M: M.METAL.b }, 17, 8);
      pc.hline(19, 22, 9, M.METAL.l); pc.set(25, 10, M.METAL.d);
      return { frames: [done(pc, [9, base, 8, 1.5])], ax: 9, ay: base, col: [-7, -4, 14, 5] };
    },
    // aluminium stepladder with a paint can on its tray
    ladder(o) {
      const pc = new Pix(18, 30), base = 28, mt = M.METAL, cap = tone('#f07a2a', 0.3, 0.3);
      pc.pgon([[2, 28], [4.5, 28], [7.5, 2], [5.5, 2]], mt, { sd: [1, 0] });
      pc.pgon([[13.5, 28], [16, 28], [12.5, 2], [10.5, 2]], mt, { sd: [1, 0] });
      for (const y of [8, 13, 18, 23]) { pc.hline(5, 13, y, mt.l); pc.hline(5, 13, y + 1, mt.d); }
      pc.box(4, 1, 10, 3, cap);
      pc.box(12, 13, 5, 2, cap, { top: false });
      const pt = tone(o.paint || '#4a7ae8', 0.3, 0.3);
      pc.rect(13, 9, 3, 4, M.METAL.b); pc.hline(13, 15, 9, pt.b); pc.set(13, 10, pt.b); pc.set(13, 11, pt.b);
      pc.set(15, 11, M.METAL.d); pc.set(15, 12, M.METAL.d);
      pc.rect(13, 27, 2, 1, pt.b); pc.set(12, 28, pt.d);
      return { frames: [done(pc, [9, base, 7, 1.5])], ax: 9, ay: base, col: [-6, -3, 12, 4] };
    },
    // coiled garden hose with a brass nozzle (flat)
    hose(o) {
      const pc = new Pix(27, 15), t = tone(o.color || '#58c04a', 0.32, 0.32), cx = 11, cy = 7;
      for (const [rx, ry] of [[10, 5.6], [6.6, 3.7]]) d2_coil(pc, cx, cy, rx, ry, t);
      pc.ellipseFn(cx, cy, 3.4, 1.8, (x, y) => { pc.clear(x, y); return null; });
      pc.thick(cx + 9, cy + 2, cx + 12, cy + 4, 0.9, t.b);
      pc.rect(cx + 12, cy + 3, 3, 2, '#e8b84a'); pc.set(cx + 12, cy + 3, '#fff0a0'); pc.rect(cx + 15, cy + 3, 1, 2, '#3a3850');
      pc.outline(D2_SOFT);
      return { frames: [pc.toCanvas()], ax: 12, ay: 13, col: null, flat: true };
    },
  });

// ------------------------------------------------------------------ decor2 helpers
const D2_SOFT = '#2b1d3aa0';
const D2_CRATE = tone('#d4a05a', 0.3, 0.3);

const d2_rectIn = (x, y, w, h) => (px, py) => px >= x && py >= y && px < x + w && py < y + h;
function d2_pin(pts) {
  return (x, y) => {
    const xc = x + 0.5, yc = y + 0.5; let c = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const [xi, yi] = pts[i], [xj, yj] = pts[j];
      if ((yi > yc) !== (yj > yc) && xc < (xj - xi) * (yc - yi) / (yj - yi) + xi) c = !c;
    }
    return c;
  };
}
// draw a part over existing pixels; where its border covers earlier paint, lay a seam line
function d2_part(pc, inside, draw, seam = INK) {
  const prev = [];
  for (let y = 0; y < pc.h; y++) for (let x = 0; x < pc.w; x++) if (inside(x, y) && pc.opaque(x, y)) prev.push(x, y);
  draw();
  for (let i = 0; i < prev.length; i += 2) {
    const x = prev[i], y = prev[i + 1];
    if (!inside(x - 1, y) || !inside(x + 1, y) || !inside(x, y - 1) || !inside(x, y + 1)) pc.set(x, y, seam);
  }
}
// 14x13 crate at top-left (x, y): planked lid seen from above + braced front
function d2_crate(pc, x, y, t) {
  pc.rect(x, y, 14, 3, t.l); pc.vline(x + 4, y, y + 2, t.b); pc.vline(x + 9, y, y + 2, t.b);
  pc.hline(x, x + 13, y + 3, t.d);
  pc.rect(x, y + 4, 14, 9, t.b);
  pc.rect(x + 2, y + 6, 10, 5, t.d);
  pc.hline(x + 2, x + 11, y + 8, t.dd);
  for (let i = 0; i < 10; i++) { const bx = x + 2 + i, by = y + 10 - Math.round(i * 4 / 9); pc.set(bx, by, t.b); pc.set(bx, by - 1, i < 9 ? t.l : t.b); }
  pc.vline(x + 13, y + 4, y + 12, t.d); pc.hline(x, x + 13, y + 12, t.d);
  for (const [nx, ny] of [[1, 5], [12, 5], [1, 11], [12, 11]]) pc.set(x + nx, y + ny, t.dd);
}
// 10x6 sandbag pillow with tied ends
function d2_bag(pc, x, y, t) {
  const pts = [[x + 2, y], [x + 8, y], [x + 10, y + 2], [x + 10, y + 4], [x + 8, y + 6], [x + 2, y + 6], [x, y + 4], [x, y + 2]];
  d2_part(pc, d2_pin(pts), () => pc.pgon(pts, t, { sd: [1, 1], rim: true }), t.dd);
  pc.set(x + 1, y + 3, t.dd); pc.set(x + 9, y + 3, t.dd); pc.hline(x + 3, x + 7, y + 3, t.d);
}
// 3x5 digits for the hopscotch court
const D2_DIG = {
  1: ['.#.', '##.', '.#.', '.#.', '###'], 2: ['##.', '..#', '.#.', '#..', '###'], 3: ['##.', '..#', '.#.', '..#', '##.'],
  4: ['#.#', '#.#', '###', '..#', '..#'], 5: ['###', '#..', '##.', '..#', '##.'], 6: ['.##', '#..', '###', '#.#', '###'],
  7: ['###', '..#', '.#.', '.#.', '.#.'], 8: ['###', '#.#', '###', '#.#', '###'],
};
function d2_digit(pc, n, x, y, c) { pc.ascii(D2_DIG[n], { '#': c }, x, y); }
const D2_CHALK = {
  sun: { c: '#ffd86ae0', rows: ['....#....', '.#.....#.', '...###...', '..#...#..', '#.#...#.#', '..#...#..', '...###...', '.#.....#.', '....#....'] },
  kid: { c: '#fff6dce8', rows: ['..###..', '.#...#.', '.#...#.', '..###..', '#..#..#', '.#####.', '...#...', '...#...', '..#.#..', '.#...#.'] },
  heart: { c: '#ff9ac0e8', rows: ['.##.##.', '#..#..#', '#.....#', '.#...#.', '..#.#..', '...#...'] },
  flower: { c: '#9ad0ffe8', rows: ['.#.#.', '#.#.#', '.#.#.', '..#..', '#.#..', '.##..', '..#..'] },
};
const D2_TRASH = {
  can: ['srrrs', 'srwrs', '.rrrs'],
  wrapper: ['y.YYY.y', 'yyYRYyy', 'y.YYY.y'],
  cup: ['wwRwW', 'wwRwW', 'wwRwW'],
  peel: ['..b..', '.yYy.', 'y.Y.y', 'Y...Y'],
};
const D2_TRASH_C = { s: '#c8ccd8', r: '#d83a40', w: '#f6f0e2', W: '#d8d0c0', y: '#f8e070', Y: '#f2c43a', R: '#e04a50', b: '#7a5a3a' };
const D2_MITTEN = [
  '..Lccc....',
  '.Lccccc...',
  '.Lccccc...',
  '.Lccccc.c.',
  '.Lccccc.cc',
  '.LcccccCcC',
  '.ccccccCC.',
  '..cccccC..',
  '..wWwWww..',
  '..wWwWww..',
];
// skewed sheet of paper with ruled lines
function d2_sheet(pc, x, y, w, h, dir) {
  for (let r = 0; r < h; r++) {
    const sx = x + Math.floor(r / 3) * dir;
    pc.hline(sx, sx + w - 1, y + r, r === h - 1 ? '#d8d0c0' : '#f8f4ea');
    pc.set(sx + w - 1, y + r, '#d8d0c0');
    if (r > 0 && r < h - 1 && (r & 1)) pc.hline(sx + 1, sx + w - 3 - (r === h - 2 ? 2 : 0), y + r, '#a8a8c0');
  }
}
// bicycle wheel: ink tire, gray rubber, spokes and hub, open between spokes
function d2_wheel(pc, cx, cy) {
  for (let y = Math.floor(cy - 6); y <= cy + 6; y++) for (let x = Math.floor(cx - 6); x <= cx + 6; x++) {
    const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
    if (d <= 5.6 && d > 4.6) pc.set(x, y, INK);
    else if (d <= 4.6 && d > 3.7) pc.set(x, y, '#5a5870');
  }
  const ix = Math.floor(cx), iy = Math.floor(cy);
  for (const [dx, dy] of [[1, 0], [0, 1], [1, 1], [1, -1]]) for (let k = -3; k <= 3; k++) if (k) pc.set(ix + dx * k, iy + dy * k, '#b8bccc');
  pc.set(ix, iy, '#e8e8f0');
}
// one coil of hose: filled ellipse band with a dark edge (inner coils paint over)
function d2_coil(pc, cx, cy, rx, ry, t) {
  const ins = (x, y) => { const nx = (x + 0.5 - cx) / rx, ny = (y + 0.5 - cy) / ry; return nx * nx + ny * ny <= 1; };
  for (let y = Math.floor(cy - ry) - 1; y <= cy + ry + 1; y++) for (let x = Math.floor(cx - rx) - 1; x <= cx + rx + 1; x++) {
    if (!ins(x, y)) continue;
    const ny = (y + 0.5 - cy) / ry, nx = (x + 0.5 - cx) / rx;
    let c = t.b;
    if (!ins(x - 1, y) || !ins(x + 1, y) || !ins(x, y - 1) || !ins(x, y + 1)) c = ny > 0 ? t.dd : t.d;
    else if (!ins(x, y + 2) || (ny > 0.55)) c = t.d;
    else if (!ins(x, y - 2) && ny < 0) c = t.l;
    pc.set(x, y, c);
  }
}


// ================================================================== CONTENT-REQUESTED EXTRAS
Object.assign(BUILD, {
  // stack of shipping pallets (solid, unlike the single flat pallet)
  pallets(o) {
    const n = Math.max(2, Math.min(5, o.n || 3)), pc = new Pix(25, 6 + n * 4), base = pc.h - 2, t = tone('#b89870', 0.3, 0.28);
    for (let k = 0; k < n; k++) {
      const y = base - (k + 1) * 4 + 1, sx = 1 + ((k * 7) % 3) - 1;
      pc.rect(sx + 1, y, 21, 2, t.b); pc.hline(sx + 1, sx + 21, y, t.l);
      pc.rect(sx + 1, y + 2, 21, 2, '#3a2830');
      for (const x of [1, 10, 19]) { pc.rect(sx + x, y + 2, 3, 2, t.b); pc.set(sx + x + 2, y + 3, t.d); }
    }
    return { frames: [done(pc, [12, base, 12, 2])], ax: 12, ay: base, col: [-11, -6, 22, 7] };
  },
  // steel scaffold tower with plank decks and a ladder up the middle (~2x3 tiles)
  scaffold(o) {
    const W = 36, H = 58, pc = new Pix(W, H), base = H - 2, st = tone(o.color || '#a8acc0', 0.28, 0.35), pl = tone('#c98a50', 0.3, 0.28);
    for (const x of [2, 16, 31]) pc.box(x, 4, 3, base - 4, st, { top: true });
    for (let y = 6; y < base - 2; y += 16) {
      pc.box(1, y, 34, 4, pl); for (let x = 7; x < 34; x += 6) pc.set(x, y + 1, pl.d);
      pc.line(4, y + 4, 16, y + 15, st.d); pc.line(19, y + 15, 31, y + 4, st.d);
    }
    // ladder
    pc.vline(22, 4, base, st.dd); pc.vline(27, 4, base, st.dd);
    for (let y = 8; y < base; y += 3) pc.hline(23, 26, y, st.b);
    // safety netting flag + hard hat left on a deck
    pc.rect(5, 2, 6, 3, YEL.b); pc.set(5, 2, YEL.l); pc.hline(4, 11, 4, YEL.d);
    pc.rect(31, 0, 1, 5, st.b); pc.rect(32, 0, 3, 2, '#e8603a');
    return { frames: [done(pc, [18, base, 17, 2])], ax: 18, ay: base, col: [-16, -10, 32, 11] };
  },
  // vertical chain-link run (h tiles), same placement rules as fenceV
  chainfenceV(o) {
    const h = Math.max(1, Math.round(o.h || 2)), Hh = h * TS, pc = new Pix(11, Hh + 16), base = Hh + 14;
    // mesh band (same diagonal crosshatch as the horizontal chainfence; gaps fill with ink)
    for (let y = 4; y < base - 1; y++) for (let x = 3; x <= 8; x++) if (((x + y) % 4 === 0) || ((x - y + 400) % 4 === 0)) pc.set(x, y, '#b4b4c8');
    pc.vline(8, 4, base - 1, '#8a8aa0');
    // continuous 2px top rail down the full length
    pc.rect(1, 2, 2, base - 2, METAL.l); pc.vline(2, 3, base - 1, METAL.b);
    // plain posts every 2 tiles (and at both ends)
    const posts = [2]; for (let y = 2 + 2 * TS; y < base - 8; y += 2 * TS) posts.push(y); posts.push(base - 5);
    for (const y of posts) { pc.rect(1, y, 3, 5, METAL.b); pc.hline(1, 3, y, METAL.l); pc.vline(3, y + 1, y + 4, METAL.d); }
    if (o.tape) for (let y = 6; y < base - 4; y++) pc.set(5, y, ((y >> 2) & 1) ? '#2a2838' : '#f2d24a'), pc.set(6, y, ((y >> 2) & 1) ? '#2a2838' : '#f2d24a');
    const c = done(pc); vShadow(c, 10, 4, base);
    return { frames: [c], ax: 5, ay: base, col: [-3, -Hh, 6, Hh] };
  },
  // a bench grown out of old roots (underground save/rest spot)
  rootbench(o) {
    const pc = new Pix(36, 24), base = 22, r = tone('#7a5236', 0.32, 0.25), r2 = tone('#93653f', 0.3, 0.25);
    // legs: roots diving into the floor
    pc.pgon([[3, base], [8, base], [9, 15], [6, 13]], r, { sd: [1, 0] });
    pc.pgon([[33, base], [28, base], [27, 15], [30, 13]], r, { sd: [1, 0] });
    // seat: a thick braided root
    pc.box(2, 12, 32, 4, r2); pc.hline(3, 32, 16, r.d);
    for (let x = 5; x < 32; x += 6) { pc.set(x, 13, r2.d); pc.set(x + 1, 14, r2.d); }
    // back: an arching root loop
    pc.thick(4, 11, 10, 3, 1.4, r.b); pc.thick(10, 3, 26, 3, 1.4, r.b); pc.thick(26, 3, 32, 11, 1.4, r.b);
    pc.hline(11, 25, 4, r.d); pc.thick(12, 7, 24, 7, 0.9, r2.b);
    // moss + glowing specks
    pc.hline(12, 17, 2, '#7ab85a'); pc.set(13, 1, '#9ad870'); pc.hline(26, 29, 12, '#5a9a48');
    pc.set(8, 6, '#6af0d0'); pc.set(29, 7, '#6af0d0'); pc.set(19, 1, '#c89aff');
    return { frames: [done(pc, [18, base, 16, 2])], ax: 18, ay: base, col: [-15, -7, 30, 8] };
  },
});


// ================================================================== UNDERGROUND VARIANTS (glowshroom, lostpile, rowboat)
  Object.assign(BUILD, {
    // Glowing mushroom cluster. variant: 0 cluster, 1 single tall, 2 pair, 3 sprouts,
    // 4 fairy ring (flat). variant defaults from seed; seed also picks which colour
    // gets the big cap. colors: 1+ colours (or one string).
    glowshroom(o) {
      const seed = o.seed | 0;
      const variant = o.variant !== undefined ? ((o.variant | 0) % 5 + 5) % 5 : seed % 5;
      const caps = pal(o.colors, ['#3ec8bc', '#a678e8']);
      const ci0 = seed % caps.length;
      const capC = ci => caps[(ci + ci0) % caps.length];
      const lv = [0, 0.22, 0.45, 0.22];
      // [x, y (cap underside), rx, ry, colour index, stemW, phase]
      let W = 24, H = 24, base = 21, ax = 12, shrooms, spores = [[6, 0], [13, 1], [18, 0], [10, 1]], flat = false;
      if (variant === 0) shrooms = [[9, 11, 7.5, 5.5, 0, 3, 0], [17.5, 14, 5, 3.8, 1, 2, 0], [3.5, 17, 3.4, 2.6, 1, 2, 0], [21, 18.5, 2.8, 2.2, 0, 2, 0]];
      else if (variant === 1) { shrooms = [[12, 9, 8, 6, 0, 4, 0], [4.5, 18, 2.6, 2, 1, 2, 2], [19.5, 18.5, 2.2, 1.8, 1, 2, 1]]; spores = [[7, 0], [12, 1], [17, 0]]; }
      else if (variant === 2) { shrooms = [[8.5, 11, 6.2, 4.8, 0, 3, 0], [16.5, 14.5, 4.6, 3.5, 1, 2, 1], [21.5, 18.5, 2.2, 1.8, 0, 2, 2]]; spores = [[6, 0], [12, 1], [17, 0]]; }
      else if (variant === 3) {
        shrooms = [[4, 16, 2.4, 1.9, 0, 1, 0], [10, 13.5, 3, 2.3, 1, 2, 1], [15.5, 16.5, 2.3, 1.8, 0, 1, 2], [20.5, 14.5, 2.6, 2, 0, 2, 3]];
        H = 24; spores = [[9, 2], [16, 3]];
      } else {
        // fairy ring: small caps on an ellipse, back ones first
        W = 38; H = 20; base = 16; ax = 19; flat = true;
        const n = 10, cx = 19, cy = 11, rx = 15, ry = 4.6;
        shrooms = [];
        for (let i = 0; i < n; i++) {
          const a = (i / n) * Math.PI * 2 + 0.3, s = 0.8 + 0.35 * hash2(i, seed, 7);
          shrooms.push([cx + Math.cos(a) * rx, cy + Math.sin(a) * ry - 2, 2.6 * s, 2 * s, i % 2, 1, i % 4]);
        }
        shrooms.sort((p, q) => p[1] - q[1]);
        spores = [[12, 0], [24, 1], [19, 2]];
      }
      const frames = [];
      for (let f = 0; f < 4; f++) {
        const pc = new Pix(W, H);
        for (const [x, y, rx, ry, ci, sw, ph] of shrooms) {
          const stem = tone('#d8eee6', 0.25, 0.3);
          const sb = variant === 4 ? Math.round(y + 5) : base;
          pc.box(Math.round(x - Math.floor(sw / 2)), Math.round(y), sw, Math.max(1, sb - Math.round(y)), stem, { top: false });
          if (variant === 1 && rx > 6) { pc.hline(Math.round(x - 3), Math.round(x + 2), Math.round(y + 5), stem.l); pc.hline(Math.round(x - 3), Math.round(x + 2), Math.round(y + 6), stem.d); }
          const cc = mix(capC(ci), '#f4fff8', lv[(f + ph) % 4]), t = tone(cc, 0.3, 0.45);
          if (rx < 3) { // tiny cap: a clean hand-placed 5x3 dome
            const X = Math.round(x), Y = Math.round(y);
            pc.hline(X - 1, X + 1, Y - 2, t.l); pc.hline(X - 2, X + 2, Y - 1, t.b); pc.hline(X - 2, X + 2, Y, t.d);
            pc.set(X - 1, Y - 1, '#ffffff');
            continue;
          }
          pc.pgon([[x - rx, y + 1], [x - rx * 0.7, y - ry * 0.7], [x, y - ry], [x + rx * 0.7, y - ry * 0.7], [x + rx, y + 1]], t, { sd: [1, 1], rim: true });
          pc.hline(Math.round(x - rx + 1), Math.round(x + rx - 1), Math.round(y + 1), t.d);
          if (rx > 4) {
            pc.set(Math.round(x - 2), Math.round(y - 2), '#ffffff'); pc.set(Math.round(x + 2), Math.round(y - 1), '#ffffff');
            if (rx > 6.5) { pc.set(Math.round(x - 4), Math.round(y - 1), '#ffffff'); pc.set(Math.round(x + 4), Math.round(y - 2), '#ffffff'); }
          } else pc.set(Math.round(x - 1), Math.round(y - 1), '#ffffff');
        }
        pc.outline(INK);
        // the fairy ring glows on the ground between the caps
        if (variant === 4) {
          const gc = mix(capC(0), '#ffffff', 0.2) + (f & 1 ? '50' : '38');
          for (let a = 0; a < Math.PI * 2; a += 0.04) {
            const gx = Math.round(19 + Math.cos(a) * 15), gy = Math.round(13.5 + Math.sin(a) * 4.6);
            if (!pc.opaque(gx, gy)) pc.set(gx, gy, gc);
          }
        }
        // drifting spores
        spores.forEach(([sx, so], i) => {
          const sy = (variant === 3 ? 11 : variant === 4 ? 4 : 6) - ((f + i * 2 + so) % 6);
          pc.set(sx + ((f + i) & 1), sy, i & 1 ? '#e0c8ff' : '#c8fff4');
        });
        frames.push(variant === 4 ? pc.toCanvas() : done(pc, [ax, base, variant === 3 ? 11 : 10, 1.5], U_NOINK));
      }
      const p = { frames, fps: 3, ax, ay: base, col: null, glow: true };
      if (flat) p.flat = true;
      return p;
    },

    // Heap of lost things. variant: 0 mixed (kite, sock, mitten, sneaker, duck),
    // 1 umbrella heap, 2 mitten mound, 3 frisbee stack, 4 mixed toys, 5 bike-and-balls.
    // variant defaults from seed.
    lostpile(o) {
      const seed = o.seed | 0;
      const variant = o.variant !== undefined ? ((o.variant | 0) % 6 + 6) % 6 : seed % 6;
      const W = 42, H = 30, base = 27, pc = new Pix(W, H);
      const mound = tone('#8a6a5a', 0.3, 0.25);
      const heap = (pts) => pc.pgon(pts, mound, { sd: [2, 2] });
      if (variant === 0) u_pileMixed(pc, base, heap);
      else if (variant === 1) u_pileUmbrellas(pc, base, heap, seed);
      else if (variant === 2) u_pileMittens(pc, base, seed);
      else if (variant === 3) u_pileFrisbees(pc, base, heap, seed);
      else if (variant === 4) u_pileToys(pc, base, heap, seed);
      else u_pileBike(pc, base, heap, seed);
      return { frames: [done(pc, [21, base, 20, 2])], ax: 21, ay: base, col: [-18, -9, 36, 10] };
    },

    // Small wooden rowboat beached on the ground: oars stowed inside, one lost rubber boot.
    rowboat(o) {
      const W = 46, H = 24, base = 21, pc = new Pix(W, H);
      const paint = tone(o.color || '#c85a48', 0.3, 0.3), trim = tone('#f4ece0', 0.2, 0.2);
      const floor = tone('#8a5a3c', 0.25, 0.25), wood = tone('#d4a060', 0.3, 0.28);
      // interior seen from above: a long lens, pointed at the bow (right)
      pc.pgon([[3, 3], [32, 2], [44, 5], [32, 10], [3, 10]], floor, { flat: true });
      // hull side (front face) under it, bow rising to a point
      pc.pgon([[2, 10], [33, 10], [45, 5], [41, 13], [35, 19], [8, 19], [3, 16]], paint, { sd: [1, 2] });
      pc.hline(4, 36, 14, paint.d); pc.hline(7, 35, 17, paint.d);
      // gunwale (rim) all the way round
      pc.hline(3, 32, 10, trim.b); pc.line(33, 10, 44, 5, trim.b);
      pc.hline(3, 31, 2, trim.d); pc.line(32, 2, 44, 5, trim.d); pc.vline(2, 2, 10, trim.b);
      pc.hline(4, 31, 3, floor.d);
      // floor planks
      pc.hline(5, 34, 6, floor.d);
      // seats (thwarts) across the boat
      for (const x of [11, 24]) { pc.rect(x, 3, 4, 7, wood.b); pc.vline(x, 3, 9, wood.l); pc.vline(x + 3, 3, 9, wood.d); }
      // two oars stowed lengthwise, blades toward the stern
      for (const y of [5, 8]) { pc.hline(8, 35, y, wood.b); pc.set(35, y, wood.d); pc.rect(4, y - 1, 5, 2, wood.l); pc.set(8, y, wood.d); }
      // a lost yellow rubber boot lying in the bow
      const boot = tone('#f2c43a', 0.28, 0.35);
      pc.rect(28, 5, 3, 4, boot.b); pc.rect(31, 7, 3, 2, boot.b); pc.vline(28, 5, 8, boot.l); pc.hline(28, 33, 8, boot.d); pc.hline(28, 30, 4, '#5a4a3a');
      // mooring rope trailing from the bow to a coil on the ground
      pc.line(44, 6, 45, 12, '#c8b088'); pc.line(45, 12, 44, 19, '#c8b088');
      const c = done(pc, [23, base - 1, 21, 2]);
      return { frames: [o.flip ? flipC(c) : c], ax: 23, ay: base, col: [-20, -9, 40, 10] };
    },
  });

const U_NOINK = '#00000000';

// ---- lostpile variants ------------------------------------------------------
function u_pileMixed(pc, base, heap) {
  // kite leaning at the back
  pc.pgon([[9, 1], [15, 8], [9, 17], [3, 8]], tone('#e84a52', 0.3, 0.3), { sd: [1, 1] });
  pc.pgon([[9, 1], [15, 8], [9, 8]], tone('#f2d24a', 0.25, 0.3), { flat: true });
  pc.pgon([[3, 8], [9, 8], [9, 17]], tone('#f2d24a', 0.25, 0.3), { flat: true });
  pc.vline(9, 2, 16, '#8a5a3c'); pc.hline(4, 14, 8, '#8a5a3c');
  // frisbee at the back right
  pc.blob(32, 13, 7, 2.6, tone('#f08a3a', 0.3, 0.35), { sd: [1, 1] }); pc.hline(28, 36, 13, '#c8602a');
  heap([[1, base], [5, 21], [12, 18], [22, 16], [32, 17], [38, 21], [41, base]]);
  // striped sock
  pc.pgon([[2, 21], [6, 20], [7, 25], [10, 25], [10, 27], [4, 27], [3, 24]], tone('#fffbe8', 0.2, 0.2), { flat: true });
  for (const y of [21, 23]) pc.hline(2, 6, y, '#4a7ae8');
  // red mitten
  u_mitten(pc, 11, 17, '#d83a48', false);
  // odd sneaker
  u_sneaker(pc, 22, 25, '#4a7ae8');
  // rubber duck, proudly on top
  u_duck(pc, 21, 14);
}

function u_pileUmbrellas(pc, base, heap, seed) {
  // one big striped umbrella standing open in the middle of the heap
  const a = tone(seed & 1 ? '#e84a52' : '#d83a90', 0.3, 0.3), w = tone('#fffbe8', 0.2, 0.2);
  const cx = 21, top = 2, rx = 13, ry = 8;
  pc.ellipseFn(cx, top + ry, rx, ry, (x, y, nx, ny) => {
    if (ny > 0) return null;
    const seg = Math.floor((nx + 1) * 2.5) & 1, sh = nx > 0.35 || ny > -0.25;
    return seg ? (sh ? w.d : w.b) : (sh ? a.d : a.b);
  });
  // scalloped hem
  for (let x = cx - rx + 1; x < cx + rx; x++) { const k = ((x - (cx - rx)) % 5); if (k === 2) pc.set(x, top + ry, ((Math.floor((x - cx + rx) / 5)) & 1) ? w.d : a.d); }
  pc.vline(cx, top - 2, top, '#5a4a3a');
  pc.vline(cx, top + ry, top + ry + 6, '#5a4a3a');
  // furled umbrellas stuck tip-down, J handles up
  const furled = [[6, 9, '#3a3850'], [35, 8, '#4a64c8'], [29, 11, '#50a060']];
  for (const [x, y, c] of furled) {
    const t = tone(c, 0.3, 0.3), lean = x < cx ? 1 : -1;
    pc.pgon([[x - 1.5, y], [x + 1.5, y], [x + 1 + lean * 3, y + 12], [x + lean * 3, y + 12]], t, { sd: [1, 0] });
    pc.vline(x, y - 3, y - 1, '#6a4030'); pc.set(x - lean, y - 4, '#6a4030'); pc.set(x - 2 * lean, y - 3, '#6a4030');
    pc.set(x, y + 2, t.l);
  }
  heap([[1, base], [5, 22], [13, 19], [27, 19], [36, 21], [41, base]]);
  // a cocktail umbrella, for scale, and a rain boot
  pc.hline(9, 13, 22, '#f2d24a'); pc.hline(10, 12, 21, '#f2d24a'); pc.vline(11, 23, 25, '#8a5a3c');
  const boot = tone('#f2c43a', 0.28, 0.35);
  pc.rect(29, 20, 4, 5, boot.b); pc.rect(29, 24, 7, 2, boot.b); pc.vline(29, 20, 25, boot.l); pc.hline(29, 35, 25, boot.d);
}

function u_pileMittens(pc, base, seed) {
  // a mound made entirely of single mittens, each a different colour
  pc.pgon([[2, base], [6, 20], [14, 15], [26, 15], [35, 19], [40, base]], tone('#8a6a5a', 0.3, 0.25), { sd: [2, 2] });
  const cols = ['#d83a48', '#4a64c8', '#50a060', '#f2c43a', '#a678e8', '#e8963a', '#3ec8bc', '#f07aa8'];
  const spots = [[3, 19], [12, 19], [21, 19], [30, 19], [8, 13], [17, 12], [26, 13], [13, 6], [21, 6]];
  spots.forEach(([x, y], i) => u_mitten(pc, x, y, cols[(i * 3 + seed) % cols.length], (i + seed) & 1));
  // one tiny lost-and-found tag on the top mitten
  pc.rect(19, 1, 5, 3, '#fffbe8'); pc.hline(20, 22, 2, '#8a7a6a'); pc.set(18, 2, '#8a7a6a');
}

function u_pileFrisbees(pc, base, heap, seed) {
  heap([[1, base], [6, 23], [18, 21], [30, 22], [41, base]]);
  const cols = ['#f08a3a', '#4a7ae8', '#e84a52', '#50a060', '#f2d24a', '#a678e8', '#3ec8bc', '#fffbe8'];
  // tall leaning tower
  for (let i = 0; i < 8; i++) {
    const t = tone(cols[(i + seed) % cols.length], 0.3, 0.35);
    const x = 16 + Math.round(i * 0.55), y = 22 - i * 2.6;
    pc.blob(x, y, 7, 2.4, t, { sd: [1, 1] });
    pc.hline(Math.round(x - 5), Math.round(x + 5), Math.round(y + 1), t.d);
  }
  // short stack
  for (let i = 0; i < 3; i++) {
    const t = tone(cols[(i + seed + 4) % cols.length], 0.3, 0.35), y = 23 - i * 2.6;
    pc.blob(32, y, 6, 2.2, t, { sd: [1, 1] }); pc.hline(28, 36, Math.round(y + 1), t.d);
  }
  // one rolling away on its edge
  const t = tone('#e84a52', 0.3, 0.35);
  pc.blob(5, 19, 2.4, 5, t, { sd: [1, 1] }); pc.vline(6, 16, 22, t.d);
  // and a dog-chewed one with a bite out of it on top
  pc.clear(21, 3); pc.clear(22, 3); pc.clear(22, 4);
}

function u_pileToys(pc, base, heap, seed) {
  // toy truck at the back
  const truck = tone('#e84a52', 0.3, 0.3);
  pc.box(26, 9, 12, 6, truck); pc.box(33, 5, 5, 5, truck); pc.rect(34, 6, 3, 2, '#9ad0f4');
  heap([[1, base], [5, 21], [14, 17], [26, 16], [36, 18], [41, base]]);
  pc.ellipse(29, 16, 2, 2, '#2a2838'); pc.ellipse(36, 16, 2, 2, '#2a2838'); pc.set(29, 16, '#a8acc0'); pc.set(36, 16, '#a8acc0');
  // building blocks
  const bl = [['#4a64c8', 3, 21], ['#f2c43a', 8, 22], ['#50a060', 5, 17]];
  for (const [c, x, y] of bl) { const t = tone(c, 0.3, 0.3); pc.box(x, y, 5, 5, t); pc.set(x + 2, y + 2, t.l); }
  // teddy bear sitting on top, a bit lopsided
  const bear = tone('#b8804a', 0.3, 0.3);
  pc.blob(19, 15, 5, 5, bear, { sd: [1, 1] });
  pc.blob(19, 8, 4, 3.6, bear, { sd: [1, 1] });
  pc.blob(15.5, 5, 1.6, 1.6, bear, { flat: true }); pc.blob(22.5, 5, 1.6, 1.6, bear, { flat: true });
  pc.rect(18, 9, 3, 2, '#e8c898'); pc.set(19, 9, INK);
  pc.set(17, 7, INK); pc.set(21, 7, INK);
  pc.rect(16, 13, 7, 1, '#d83a48'); // bow tie / ribbon
  pc.blob(19, 16, 2.4, 2.4, tone('#e8c898', 0.25, 0.25), { flat: true });
  pc.set(23, 12, bear.d); pc.set(24, 13, bear.b); // one arm waving
  // a ball and a yo-yo in front
  const ball = tone('#3ec8bc', 0.3, 0.35);
  pc.blob(28, 23, 3.4, 3.4, ball, { sd: [1, 1], hi: true });
  pc.blob(11, 25, 2, 2, tone('#a678e8', 0.3, 0.3), { flat: true }); pc.set(11, 24, '#fffbe8');
  pc.line(12, 24, 15, 20, '#fffbe8');
  pc.rect(34, 22, 4, 3, '#f2c43a'); pc.set(35, 21, '#f2c43a'); // rubber duck's cousin: a toy boat
  pc.set(36, 20, '#fffbe8'); pc.set(36, 21, '#fffbe8');
}

function u_pileBike(pc, base, heap, seed) {
  heap([[1, base], [5, 23], [16, 21], [30, 21], [41, base]]);
  // a kid's bike lying tipped over on the heap
  const frame = tone(seed & 1 ? '#4a7ae8' : '#e84a52', 0.3, 0.3);
  const wheel = (cx, cy) => {
    pc.ellipseFn(cx, cy, 6, 6, (x, y, nx, ny, d) => (d > 0.62 ? '#2a2838' : d > 0.5 ? '#a8acc0' : null));
    pc.set(Math.round(cx), Math.round(cy), '#a8acc0');
    pc.line(Math.round(cx - 3), Math.round(cy), Math.round(cx + 3), Math.round(cy), '#a8acc0');
    pc.line(Math.round(cx), Math.round(cy - 3), Math.round(cx), Math.round(cy + 3), '#a8acc0');
  };
  wheel(10, 15); wheel(28, 15);
  pc.line(10, 15, 18, 15, frame.b); pc.line(18, 15, 24, 8, frame.b); pc.line(10, 15, 15, 8, frame.b);
  pc.line(15, 8, 24, 8, frame.b); pc.line(24, 8, 28, 15, frame.b); pc.line(11, 16, 18, 16, frame.d);
  pc.line(24, 8, 26, 4, '#5a5a70'); pc.hline(24, 28, 4, '#5a5a70'); pc.set(28, 5, '#e84a52'); pc.set(24, 5, '#e84a52');
  pc.rect(13, 6, 4, 2, '#2a2838');
  // streamers on the handlebar
  pc.set(29, 6, '#f2c43a'); pc.set(30, 7, '#f07aa8'); pc.set(29, 7, '#3ec8bc');
  // balls: soccer, basket, beach
  const bb = tone('#e8763a', 0.3, 0.3);
  pc.blob(36, 22, 4, 4, bb, { sd: [1, 1] }); pc.vline(36, 18, 25, bb.dd); pc.hline(32, 39, 22, bb.dd);
  pc.blob(5, 23, 3.6, 3.6, tone('#fffbe8', 0.25, 0.2), { sd: [1, 1] });
  pc.rect(4, 22, 2, 2, '#2a2838'); pc.set(7, 21, '#2a2838'); pc.set(3, 25, '#2a2838');
  pc.ellipseFn(20, 23, 4.2, 4.2, (x, y, nx, ny) => ['#e84a52', '#fffbe8', '#4a7ae8', '#f2d24a'][Math.floor((Math.atan2(ny, nx) + Math.PI) / (Math.PI / 2)) % 4]);
  pc.set(20, 23, '#fffbe8');
}

// ---- small parts ------------------------------------------------------------
function u_mitten(pc, x, y, c, flip) {
  const t = tone(c, 0.3, 0.3), cuff = c === '#fffbe8' ? '#d83a48' : '#fffbe8';
  const fx = (dx) => (flip ? x + 6 - dx : x + dx);
  pc.pgon([[fx(0), y + 1], [fx(5), y], [fx(6), y + 6], [fx(1), y + 7]], t, { sd: [1, 1] });
  pc.pgon([[fx(5), y + 2], [fx(8), y + 1], [fx(9), y + 3], [fx(6), y + 5]], t, { sd: [0, 1] });
  pc.rect(Math.min(fx(1), fx(6)), y + 6, 6, 2, cuff); pc.hline(Math.min(fx(1), fx(6)), Math.min(fx(1), fx(6)) + 5, y + 7, mix(cuff, '#2a1846', 0.15));
}
function u_sneaker(pc, x, y, c) {
  pc.pgon([[x, y], [x, y - 5], [x + 4, y - 6], [x + 7, y - 3], [x + 13, y - 2], [x + 14, y]], tone(c, 0.3, 0.3), { sd: [1, 0] });
  pc.rect(x, y, 15, 2, '#fffbe8'); pc.hline(x, x + 14, y + 1, '#c8c4d0');
  pc.set(x + 3, y - 4, '#fffbe8'); pc.set(x + 4, y - 3, '#fffbe8'); pc.set(x + 5, y - 4, '#fffbe8');
}
function u_duck(pc, x, y) {
  const dk = tone('#f8d838', 0.25, 0.4);
  pc.blob(x, y, 5, 3.4, dk, { sd: [1, 1] });
  pc.blob(x + 2, y - 4.5, 2.8, 2.8, dk, { sd: [1, 1] });
  pc.rect(x + 5, y - 5, 3, 2, '#f08a2a'); pc.set(x + 7, y - 4, '#c86020');
  pc.set(x + 3, y - 6, INK); pc.pgon([[x - 5, y - 2], [x - 2, y - 1], [x - 5, y + 1]], dk, { flat: true });
  pc.set(x - 3, y - 1, dk.d);
}


// ================================================================== OFFICE / WAREHOUSE / MALL
  Object.assign(BUILD, {
    // ============================================================== office / warehouse / mall
    // grey filing cabinets, one per tile, w tiles (left-anchored, ax:0)
    filing_cabinet(o) {
      const w = Math.max(1, Math.min(12, Math.round(o.w || 1))), W = w * TS, pc = new Pix(W, 33), ay = 32;
      const t = tone(typeof o.color === 'string' ? o.color : '#a8aebc', 0.28, 0.32);
      const rnd = new RNG(o.seed || w * 31 + 5);
      const open = w > 1 ? rnd.int(0, w - 1) : -1;
      for (let k = 0; k < w; k++) {
        const x0 = k * TS + 1, cw = TS - 2;
        // top surface
        pc.rect(x0, 1, cw, 4, t.l); pc.hline(x0, x0 + cw - 1, 4, t.b);
        // front face + 3 drawers
        pc.rect(x0, 5, cw, 26, t.b);
        for (let d = 0; d < 3; d++) {
          const y = 6 + d * 8;
          pc.frame(x0 + 1, y, cw - 2, 8, t.d);
          pc.hline(x0 + 2, x0 + cw - 3, y + 1, t.l);
          pc.rect(x0 + 5, y + 2, 4, 2, '#f6f0e2'); pc.hline(x0 + 6, x0 + 7, y + 3, '#9a9aa8'); // label slot
          pc.hline(x0 + 5, x0 + 8, y + 5, V_HANDLE.d); pc.set(x0 + 5, y + 5, V_HANDLE.l);    // handle
        }
        // one drawer left ajar with a paper poking out (it's always one)
        if (k === open) {
          const y = 6 + 8;
          pc.rect(x0 + 1, y - 1, cw - 2, 1, t.l);
          pc.rect(x0 + 3, y - 3, 5, 3, '#fffbe8'); pc.hline(x0 + 4, x0 + 6, y - 2, '#b8b4c0');
        }
        pc.vline(x0 + cw - 1, 5, 30, t.d); pc.hline(x0, x0 + cw - 1, 30, t.dd);
        if (k > 0) pc.vline(x0 - 1, 1, 30, t.dd);
      }
      if (open === -1 && w === 1 && o.sticky !== false) { pc.rect(10, 8, 3, 3, '#f8e070'); pc.set(12, 10, '#d8c050'); }
      return { frames: [done(pc)], ax: 0, ay, col: [0, -10, W, 10] };
    },

    // warehouse pallet rack: blue uprights, orange beams, boxes + wrapped pallets (left-anchored)
    palletrack(o) {
      const w = Math.max(1, Math.min(12, Math.round(o.w || 3))), W = w * TS, H = 48, ay = 47;
      const pc = new Pix(W, H), up = tone('#4a64b8', 0.3, 0.3), bm = tone('#e8803a', 0.28, 0.32);
      const card = tone('#c89a5a', 0.3, 0.3), wrap = tone('#d8e4ee', 0.22, 0.35), plt = tone('#b89870', 0.3, 0.28);
      const rnd = new RNG(o.seed || w * 17 + 3);
      const levels = [16, 31, 46]; // beam/floor lines (top of each beam)
      // back shadow behind the rack
      pc.rect(2, 3, W - 4, ay - 4, '#5a4e5a');
      // goods on each level
      for (let li = 0; li < levels.length; li++) {
        const floor = levels[li] - (li === levels.length - 1 ? 1 : 0), top = li === 0 ? 3 : levels[li - 1] + 3;
        let x = 4;
        while (x < W - 5) {
          const kind = rnd.next();
          if (kind < 0.3 && W - 5 - x >= 12) { // shrink-wrapped pallet
            const pw = Math.min(W - 5 - x, rnd.int(12, 15)), ph = Math.min(floor - top - 1, rnd.int(8, 11));
            pc.rect(x, floor - 2, pw, 2, plt.b); pc.set(x + 2, floor - 1, '#3a2830'); pc.set(x + pw - 3, floor - 1, '#3a2830');
            pc.rect(x, floor - 2 - ph, pw, ph, wrap.b); pc.hline(x, x + pw - 1, floor - 2 - ph, wrap.l);
            pc.vline(x + pw - 1, floor - 1 - ph, floor - 3, wrap.d);
            for (let yy = floor - ph; yy < floor - 3; yy += 3) pc.hline(x + 1, x + pw - 3, yy, wrap.l);
            x += pw + 1;
          } else if (kind < 0.85) { // stacked cardboard boxes
            const bw = Math.min(W - 5 - x, rnd.int(6, 10));
            if (bw < 4) break;
            let y = floor;
            const n = rnd.int(1, 2);
            for (let s = 0; s < n; s++) {
              const bh = rnd.int(5, 8); if (y - bh < top) break;
              const sx = x + (s ? rnd.int(0, 1) : 0), sw = bw - (s ? rnd.int(0, 2) : 0);
              pc.rect(sx, y - bh, sw, bh, card.b); pc.hline(sx, sx + sw - 1, y - bh, card.l);
              pc.vline(sx + sw - 1, y - bh + 1, y - 1, card.d); pc.hline(sx, sx + sw - 1, y - 1, card.d);
              pc.vline(sx + (sw >> 1), y - bh, y - bh + 2, '#e8d8a8'); // tape
              if (rnd.chance(0.4)) { pc.set(sx + 1, y - 3, '#3a2830'); pc.set(sx + 2, y - 3, '#3a2830'); } // "THIS SIDE UP"
              y -= bh;
            }
            x += bw + 1;
          } else x += rnd.int(3, 5); // gap
        }
      }
      // beams (front), then uprights over them
      for (const y of levels.slice(0, 2)) { pc.rect(1, y, W - 2, 3, bm.b); pc.hline(1, W - 2, y, bm.l); pc.hline(1, W - 2, y + 2, bm.d); }
      const posts = [1];
      for (let x = 2 * TS - 2; x < W - 3; x += 2 * TS) posts.push(x);
      posts.push(W - 3);
      for (const x of posts) {
        pc.rect(x, 1, 2, ay, up.b); pc.vline(x, 1, ay - 1, up.l); pc.vline(x + 1, 1, ay - 1, up.d);
        for (let y = 4; y < ay - 2; y += 5) pc.set(x, y, up.dd); // punched holes
        pc.rect(x - 1, ay - 1, 4, 1, up.d); // foot plate
      }
      return { frames: [done(pc)], ax: 0, ay, col: [0, -10, W, 10] };
    },

    // a BIG wheel valve on a pipe stub coming out of the floor
    valve(o) {
      const pc = new Pix(26, 30), ay = 28, cx = 13;
      const wh = tone(typeof o.color === 'string' ? o.color : '#d8404a', 0.3, 0.3), pipe = tone('#8a94a8', 0.28, 0.32);
      // pipe stub + floor flange
      pc.box(cx - 4, 14, 8, ay - 14, pipe, { top: false }); pc.vline(cx - 3, 14, ay - 2, pipe.l);
      pc.box(cx - 6, ay - 3, 12, 3, pipe);
      for (const x of [cx - 5, cx + 3]) pc.set(x, ay - 2, pipe.dd);
      pc.box(cx - 5, 16, 10, 2, pipe); // collar under the bonnet
      // stem
      pc.rect(cx - 1, 9, 2, 7, pipe.d);
      // wheel rim (annulus), seen face-on
      const R = 10.5, r = 8;
      pc.ellipseFn(cx, 11, R, R * 0.92, (x, y, nx, ny) => {
        const d = Math.hypot(x + 0.5 - cx, (y + 0.5 - 11) / 0.92);
        if (d < r) return null;
        return (nx + ny > 0.55) ? wh.d : (nx + ny < -0.6 ? wh.l : wh.b);
      });
      // spokes + hub
      for (let k = 0; k < 6; k++) {
        const a = k / 6 * Math.PI * 2 + 0.26;
        pc.line(cx, 11, Math.round(cx + Math.cos(a) * (r + 0.5)), Math.round(11 + Math.sin(a) * (r + 0.5) * 0.92), k < 3 ? wh.d : wh.b);
      }
      const hub = M.YEL;
      pc.rect(cx - 2, 9, 4, 4, hub.b); pc.set(cx - 2, 9, hub.l); pc.set(cx + 1, 12, hub.d);
      // a tiny warning tag on a string
      pc.line(cx + 7, 16, cx + 8, 19, '#5a5a70'); pc.rect(cx + 7, 19, 4, 5, '#f2d24a'); pc.hline(cx + 8, cx + 9, 21, '#2a2838');
      return { frames: [done(pc, [cx, ay, 8, 1.5])], ax: cx, ay, col: [-6, -4, 12, 5] };
    },

    // mall escalator going UP the screen, h tiles long. Walk-on decal (flat:true): content
    // should m.solid() the two side columns if the rails must block.
    escalator(o) {
      const h = Math.max(1, Math.min(16, Math.round(o.h || 4))), W = 32, L = h * TS, H = L + 4;
      const frames = [], rail = tone('#3a3850', 0.3, 0.25), glass = tone('#a8d0e8', 0.2, 0.35), step = tone('#a8acc0', 0.28, 0.3);
      for (let f = 0; f < 4; f++) {
        const pc = new Pix(W, H), base = H - 1;
        // step band
        pc.rect(7, 1, 18, L + 1, step.b);
        for (let y = 1; y <= L + 1; y++) {
          const k = (y + f) % 4; // steps scroll upward
          if (k === 0) pc.hline(7, 24, y, step.dd);
          else if (k === 1) pc.hline(7, 24, y, step.l);
          else for (let x = 8; x < 24; x += 2) pc.set(x, y, step.d); // grooves
        }
        // yellow safety edges along the step band
        pc.vline(7, 1, L + 1, '#f2c43a'); pc.vline(24, 1, L + 1, '#f2c43a');
        // comb plates at both ends
        pc.rect(7, base - 2, 18, 3, M.METAL.b); pc.hline(7, 24, base - 2, M.METAL.l);
        for (let x = 8; x < 24; x += 2) pc.set(x, base - 3, M.METAL.d);
        pc.rect(7, 0, 18, 2, M.METAL.b); pc.hline(7, 24, 1, M.METAL.d);
        // side balustrades: glass panel + black rubber handrail on top
        for (const x0 of [1, 25]) {
          pc.rect(x0, 0, 6, H, glass.b);
          pc.vline(x0 + 5, 0, H - 1, glass.d);
          for (let y = 3; y < H - 2; y += 9) { pc.set(x0 + 1, y, glass.l); pc.set(x0 + 2, y + 1, glass.l); }
          pc.rect(x0 + (x0 === 1 ? 0 : 3), 0, 3, H, rail.b); pc.vline(x0 + (x0 === 1 ? 0 : 3), 0, H - 1, rail.l);
          // handrail moves too: a little white arrow mark that travels
          for (let y = (H - 1 - f * 2) % 8; y < H; y += 8) pc.set(x0 + (x0 === 1 ? 1 : 4), y, '#e8e8f0');
          pc.rect(x0, H - 2, 6, 2, rail.d);
        }
        pc.outline(INK);
        frames.push(pc.toCanvas());
      }
      return { frames, fps: 6, ax: 16, ay: H - 1, col: null, flat: true };
    },

    // plywood cutout reindeer on a stake, red nose. o.flip faces right.
    reindeer(o) {
      const pc = new Pix(24, 28), ay = 26;
      const b = tone('#b07a44', 0.3, 0.28), bl = '#e8c890', ant = tone('#7a5236', 0.3, 0.25);
      // legs
      for (const [x, sp] of [[7, -1], [11, 0], [15, 0], [19, 1]]) { pc.line(x, 18, x + sp, 24, x === 11 || x === 19 ? b.d : b.b); pc.set(x + sp, 24, '#3a2830'); }
      // body
      pc.pgon([[6, 12], [20, 11], [21, 14], [20, 19], [6, 19], [5, 15]], b, { sd: [0, 1], rim: true });
      pc.hline(8, 18, 18, bl); pc.hline(9, 17, 17, bl);
      pc.rect(20, 12, 2, 2, '#fffbe8'); // tail
      // neck + head (facing left)
      pc.pgon([[6, 13], [9, 12], [7, 6], [4, 7]], b, { sd: [1, 0] });
      pc.pgon([[1, 6], [3, 4], [8, 4], [9, 7], [6, 8], [2, 9]], b, { sd: [0, 1], rim: true });
      pc.rect(0, 6, 2, 2, '#e8303a'); pc.set(0, 6, '#ffb0a0'); // the nose
      pc.set(4, 5, INK); pc.set(5, 5, INK); // eye (closed, content)
      pc.set(7, 3, b.d); pc.set(8, 3, b.b); // ear
      // antlers
      pc.line(6, 3, 6, 0, ant.b); pc.line(6, 1, 4, 0, ant.b); pc.line(7, 3, 10, 0, ant.b); pc.line(9, 1, 11, 1, ant.b);
      // collar with a bell
      pc.line(5, 10, 8, 9, '#d8404a'); pc.set(7, 11, '#f2c43a'); pc.set(7, 12, '#c89a28');
      // stake + brace behind

      // plywood edge seen at the bottom of the body
      pc.hline(6, 19, 19, b.dd);
      let c = done(pc, [12, ay, 9, 1.5]);
      if (o.flip) c = flipC(c);
      return { frames: [c], ax: 12, ay, col: [-8, -3, 16, 4] };
    },

    // Santa's mall throne: red velvet, gold frame, very fancy for a mall
    throne(o) {
      const pc = new Pix(30, 36), ay = 34, cx = 15;
      const gold = tone('#e8b838', 0.3, 0.35), vel = tone(typeof o.color === 'string' ? o.color : '#c8283c', 0.32, 0.3);
      // back: arched gold frame + velvet panel
      pc.pgon([[4, 24], [4, 8], [7, 4], [11, 2], [15, 1], [19, 2], [23, 4], [26, 8], [26, 24]], gold, { sd: [1, 0], rim: true });
      pc.pgon([[7, 22], [7, 9], [9, 6], [12, 5], [15, 4], [18, 5], [21, 6], [23, 9], [23, 22]], vel, { sd: [1, 1] });
      for (let y = 9; y < 21; y += 4) for (let x = 10 + ((y >> 2) & 1) * 2; x < 22; x += 4) { pc.set(x, y, vel.d); pc.set(x, y - 1, vel.l); } // tufting
      // star finial
      pc.set(cx - 1, 0, gold.l); pc.set(cx, 0, gold.l); pc.hline(cx - 2, cx + 1, 1, gold.b);
      // seat cushion
      pc.rect(6, 22, 18, 4, vel.b); pc.hline(6, 23, 22, vel.l); pc.hline(6, 23, 25, vel.d);
      // armrests: gold scrolls with velvet pads
      for (const x of [1, 24]) {
        pc.box(x, 18, 5, 10, gold);
        pc.rect(x, 17, 5, 2, vel.b); pc.hline(x, x + 4, 17, vel.l);
        pc.set(x + 2, 21, gold.d); pc.set(x + 2, 24, gold.d);
      }
      // front apron + feet
      pc.rect(5, 26, 20, 4, gold.b); pc.hline(5, 24, 26, gold.l); pc.hline(5, 24, 29, gold.d);
      for (let x = 7; x < 24; x += 4) pc.set(x, 28, gold.dd);
      pc.box(5, 30, 3, 4, gold, { top: false }); pc.box(22, 30, 3, 4, gold, { top: false });
      // a forgotten candy cane on the seat
      pc.hline(17, 21, 23, '#fffbe8'); pc.set(18, 23, '#e8303a'); pc.set(20, 23, '#e8303a'); pc.set(21, 22, '#fffbe8'); pc.set(21, 21, '#e8303a');
      return { frames: [done(pc, [cx, ay, 13, 2])], ax: cx, ay, col: [-12, -8, 24, 9] };
    },

    // shop mannequin striking a pose: sunglasses, outfit in o.color, price tag
    mannequin(o) {
      const pc = new Pix(19, 30), ay = 29, cx = 9;
      const sk = tone('#e8dccc', 0.25, 0.3), sh = tone(typeof o.color === 'string' ? o.color : '#e04a50', 0.3, 0.3), pn = tone('#4a5a8a', 0.3, 0.3);
      // stand
      pc.rect(cx - 3, ay - 1, 7, 1, M.METAL.d); pc.hline(cx - 2, cx + 2, ay - 2, M.METAL.b);
      pc.vline(cx, 23, ay - 3, M.METAL.d);
      // legs (one hip popped)
      pc.rect(cx - 2, 16, 2, 7, pn.b); pc.rect(cx + 1, 16, 2, 7, pn.b); pc.vline(cx + 2, 16, 22, pn.d); pc.hline(cx - 2, cx + 2, 16, pn.d);
      pc.set(cx - 2, 23, sk.b); pc.set(cx + 2, 23, sk.b);
      // torso: shirt
      pc.pgon([[cx - 3, 9], [cx + 4, 9], [cx + 3, 16], [cx - 2, 16]], sh, { sd: [1, 0], rim: true });
      pc.hline(cx - 1, cx + 1, 9, sk.b); // collar / neck
      // arms: left hand on hip, right arm up in a jaunty wave
      pc.rect(cx - 4, 10, 1, 4, sh.b); pc.set(cx - 4, 14, sk.b); pc.set(cx - 3, 15, sk.b);
      pc.rect(cx + 4, 9, 2, 2, sh.b); pc.rect(cx + 5, 7, 2, 2, sh.d); // sleeve
      pc.rect(cx + 6, 4, 2, 3, sk.b); pc.rect(cx + 6, 2, 3, 2, sk.b); pc.set(cx + 6, 2, sk.l); pc.set(cx + 8, 3, sk.d); // forearm + open hand
      // head: blank egg + sunglasses
      pc.rect(cx - 2, 3, 5, 6, sk.b); pc.hline(cx - 1, cx + 1, 2, sk.b); pc.vline(cx - 2, 4, 7, sk.l); pc.vline(cx + 2, 4, 8, sk.d);
      pc.hline(cx - 2, cx + 2, 5, INK); pc.set(cx - 1, 6, INK); pc.set(cx + 1, 6, INK);
      pc.rect(cx - 1, 8, 3, 1, sk.d); // neck
      // price tag dangling from the waving arm
      pc.set(cx - 4, 15, '#8a8aa0'); pc.set(cx - 5, 16, '#8a8aa0'); pc.rect(cx - 7, 17, 3, 4, '#fffbe8'); pc.set(cx - 6, 19, '#e04a50');
      return { frames: [done(pc, [cx, ay, 5, 1.5])], ax: cx, ay, col: [-4, -3, 8, 4] };
    },

    // rolling clothes rack with hanging shirts, w tiles (left-anchored, ax:0)
    clothesrack(o) {
      const w = Math.max(1, Math.min(12, Math.round(o.w || 2))), W = w * TS, pc = new Pix(W, 30), ay = 28;
      const chrome = tone('#c8ccd8', 0.3, 0.35), rnd = new RNG(o.seed || w * 13 + 1);
      const cols = pal(o.colors, ['#e04a50', '#4a7ae8', '#f2c43a', '#50a060', '#a868d8', '#f4eee0', '#e88838', '#3a8a8a']);
      // frame: two uprights, top bar, base with wheels
      pc.rect(2, 3, 2, ay - 5, chrome.b); pc.vline(2, 3, ay - 3, chrome.l);
      pc.rect(W - 4, 3, 2, ay - 5, chrome.b); pc.vline(W - 3, 3, ay - 3, chrome.d);
      pc.rect(1, 3, W - 2, 2, chrome.b); pc.hline(1, W - 2, 3, chrome.l);
      pc.rect(1, ay - 3, W - 2, 1, chrome.d);
      for (const x of [2, W - 4]) { pc.rect(x - 1, ay - 2, 3, 2, '#2a2838'); pc.set(x, ay - 2, '#5a5a70'); }
      // shirts, back to front
      const n = Math.max(1, Math.floor((W - 12) / 6) + 1), step = n > 1 ? (W - 15) / (n - 1) : 0;
      const c0 = rnd.int(0, 7);
      for (let i = 0; i < n; i++) {
        const xs = Math.round(n > 1 ? 7 + i * step : W / 2), c = tone(cols[(c0 + i * 3) % cols.length], 0.3, 0.3);
        const len = rnd.int(11, 15), dress = rnd.chance(0.2);
        pc.set(xs, 5, '#5a5a70'); pc.set(xs, 6, '#5a5a70'); // hanger hook
        // shoulders + sleeves, then body (a dress flares at the hem)
        pc.pgon([[xs - 5, 9], [xs - 3, 7], [xs + 3, 7], [xs + 5, 9], [xs + 5, 12], [xs + 3, 12], [xs + 3 + (dress ? 2 : 0), 7 + len], [xs - 3 - (dress ? 2 : 0), 7 + len], [xs - 3, 12], [xs - 5, 12]], c, { sd: [1, 0] });
        pc.hline(xs - 3, xs + 3, 7, '#8a8aa0'); // hanger bar
        pc.vline(xs - 5, 9, 11, c.dd); pc.vline(xs - 3 - (dress ? 1 : 0), 13, 6 + len, c.dd); // seam against the one behind
        pc.set(xs - 1, 8, mix(c.b, '#fffbe8', 0.5)); pc.set(xs, 8, c.dd); pc.set(xs + 1, 8, mix(c.b, '#fffbe8', 0.5)); // collar
        if (rnd.chance(0.35)) for (let y = 11; y < 7 + len; y += 3) pc.hline(xs - 2, xs + 2, y, c.l); // stripes
        else if (rnd.chance(0.4)) { pc.set(xs + 1, 11, '#fffbe8'); pc.set(xs + 1, 12, c.l); } // a little logo
      }
      // the price tag nobody removed
      pc.rect(W - 8, 14, 3, 4, '#fffbe8'); pc.set(W - 7, 16, '#e04a50');
      return { frames: [done(pc)], ax: 0, ay, col: [0, -4, W, 5] };
    },
  });
const V_HANDLE = tone('#5a5a70', 0.3, 0.45);


// ================================================================== CONSTRUCTION VEHICLES (bulldozer, dumptruck, cementmixer, foodtruck)
  Object.assign(BUILD, {
    // ============================================================== heavy vehicles (side view, facing right; flip:true faces left)
    // bulldozer: same tracks/scale as the excavator, big front blade on push arms
    bulldozer(o) {
      const W = 74, H = 50, base = 46, pc = new Pix(W, H);
      const yel = tone(t_col(o.color, '#f2c43a'), 0.28, 0.35), trk = tone('#3a3850', 0.3, 0.25);
      // tracks (excavator style)
      pc.pgon([[6, 34], [46, 34], [51, 39], [46, 45], [6, 45], [1, 39]], trk, { sd: [0, 2] });
      for (let x = 4; x < 49; x += 3) pc.set(x, 34, trk.l);
      for (const x of [9, 19, 29, 39]) { pc.blob(x, 39.5, 3.2, 3.2, M.METAL, { sd: [1, 1] }); pc.set(x, 39, M.DARK.b); }
      pc.rect(8, 31, 36, 3, trk.d);
      // engine hood with grille + hazard stripe
      pc.pgon([[22, 31], [22, 20], [46, 20], [49, 23], [49, 31]], yel, { sd: [2, 2], rim: true });
      for (let x = 41; x <= 46; x += 2) pc.vline(x, 23, 28, yel.d);
      for (let x = 5; x < 49; x++) pc.set(x, 30, ((x >> 2) & 1) ? '#2a2838' : yel.l);
      // exhaust stack
      pc.box(36, 10, 3, 10, M.DARK, { top: false }); pc.rect(35, 9, 5, 1, M.DARK.d);
      // cab with roll cage roof
      pc.pgon([[6, 31], [6, 12], [9, 9], [24, 9], [24, 31]], yel, { sd: [2, 1], rim: true });
      pc.glass(9, 12, 12, 10);
      pc.vline(8, 12, 28, yel.d);
      pc.box(4, 6, 23, 3, M.DARK);
      // push arm + hydraulic ram
      pc.tube(28, 37, 57, 37, 2.2, yel, { sd: [1, 1] });
      pc.line(47, 24, 57, 26, M.METAL.l); pc.line(47, 25, 57, 27, M.METAL.d);
      pc.blob(28, 37, 1.6, 1.6, M.DARK, { flat: true });
      // blade: curved plate, steel cutting edge, dark inner face
      pc.pgon([[55, 19], [62, 17], [67, 21], [68, 44], [62, 46], [55, 46], [58, 33]], yel, { sd: [2, 1], rim: true });
      pc.line(60, 20, 60, 44, yel.d); pc.line(61, 20, 63, 43, yel.d);
      pc.rect(55, 44, 13, 2, M.METAL.b); pc.hline(55, 67, 44, M.METAL.l);
      return t_fin(o, done(pc, [35, base - 1, 34, 3]), W, 35, base, [-31, -12, 64, 13]);
    },
    // dump truck (~4x2 tiles); tipped:true raises the bed and spills the load
    dumptruck(o) {
      const tipped = !!o.tipped, ox = 8, W = 76, H = tipped ? 52 : 40, base = H - 4, pc = new Pix(W, H);
      const body = tone(t_col(o.color, '#e88838'), 0.3, 0.32), dirt = tone('#b07a44', 0.3, 0.28);
      const gy = base - 13; // chassis top
      // chassis rail
      pc.box(ox + 2, gy, 58, 4, M.DARK);
      // cab (front, right)
      pc.pgon([[ox + 46, gy + 1], [ox + 46, gy - 18], [ox + 56, gy - 18], [ox + 63, gy - 10], [ox + 65, gy - 9], [ox + 65, gy + 1]], body, { sd: [2, 1], rim: true });
      pc.pgon([[ox + 50, gy - 15], [ox + 55, gy - 15], [ox + 60, gy - 10], [ox + 50, gy - 10]], tone('#9ad0f4', 0.25, 0.5), { flat: true });
      pc.set(ox + 52, gy - 14, '#e6f6ff'); pc.set(ox + 53, gy - 14, '#e6f6ff');
      pc.vline(ox + 48, gy - 8, gy, body.dd); pc.rect(ox + 50, gy - 6, 2, 1, body.d);
      pc.rect(ox + 63, gy - 7, 2, 3, '#fff2a0');
      pc.box(ox + 62, gy - 1, 5, 3, M.METAL);
      pc.box(ox + 46, gy - 21, 3, 4, M.DARK, { top: false }); // exhaust
      // bed (+ load), rotated about the rear hinge when tipped
      const px = ox + 2, py = gy, a = tipped ? 0.42 : 0;
      const R = (x, y) => { const dx = x - px, dy = y - py; return [px + dx * Math.cos(a) + dy * Math.sin(a), py - dx * Math.sin(a) + dy * Math.cos(a)]; };
      if (tipped) { // hydraulic ram under the bed
        const [tx, ty] = R(ox + 26, gy - 2);
        pc.line(ox + 30, gy, Math.round(tx), Math.round(ty), M.METAL.l); pc.line(ox + 31, gy, Math.round(tx) + 1, Math.round(ty), M.METAL.d);
      }
      // load first (so the bed's rim sits on top of it)
      const load = [[ox + 3, gy - 15], [ox + 8, gy - 19], [ox + 14, gy - 21], [ox + 21, gy - 20], [ox + 28, gy - 22], [ox + 35, gy - 19], [ox + 41, gy - 17], [ox + 43, gy - 14], [ox + 3, gy - 14]];
      if (!tipped) pc.pgon(load.map(([x, y]) => R(x, y)), dirt, { sd: [1, 1], rim: true });
      else pc.pgon([[ox + 3, gy - 15], [ox + 10, gy - 18], [ox + 18, gy - 18], [ox + 24, gy - 15], [ox + 3, gy - 14]].map(([x, y]) => R(x, y)), dirt, { sd: [1, 1], rim: true });
      const bedPts = [[ox + 1, gy - 15], [ox + 44, gy - 15], [ox + 44, gy - 1], [ox + 4, gy - 1]].map(([x, y]) => R(x, y));
      pc.pgon(bedPts, body, { sd: [1, 2], rim: true });
      for (const k of [12, 22, 32]) { const [x0, y0] = R(ox + k, gy - 14), [x1, y1] = R(ox + k, gy - 3); pc.line(Math.round(x0), Math.round(y0), Math.round(x1), Math.round(y1), body.d); }
      { const [x0, y0] = R(ox + 2, gy - 12), [x1, y1] = R(ox + 43, gy - 12); pc.line(Math.round(x0), Math.round(y0), Math.round(x1), Math.round(y1), body.l); }
      // cab-protector lip over the cab
      { const [x0, y0] = R(ox + 43, gy - 16), [x1, y1] = R(ox + 50, gy - 16); pc.line(Math.round(x0), Math.round(y0), Math.round(x1), Math.round(y1), body.d); pc.line(Math.round(x0), Math.round(y0) - 1, Math.round(x1), Math.round(y1) - 1, body.b); }
      if (tipped) { // spill pouring out the back + heap on the ground
        pc.pgon([[ox - 1, gy - 12], [ox + 4, gy - 10], [ox + 3, base - 4], [ox - 3, base - 4]], dirt, { sd: [1, 0] });
        pc.pgon([[0, base], [3, base - 5], [ox + 1, base - 9], [ox + 6, base - 7], [ox + 12, base - 2], [ox + 14, base]], dirt, { sd: [1, 1], rim: true });
        for (const [x, y] of [[4, base - 3], [ox + 5, base - 4], [ox + 1, base - 7]]) pc.set(x, y, dirt.d);
      }
      // pebble specks in the load
      for (let i = 0; i < 40; i++) { const x = ox + (hash2(i, 1, 7) * 44 | 0), y = gy - 22 + (hash2(i, 2, 7) * 10 | 0); if (pc.get(x, y) === rgbaOf(dirt.b)) pc.set(x, y, hash2(i, 3, 7) < 0.5 ? dirt.d : '#c8c4d8'); }
      // wheels (rear tandem + front)
      for (const wx of [ox + 12, ox + 22, ox + 55]) t_wheel(pc, wx, gy + 5, 5);
      return t_fin(o, done(pc, [ox + 33, base - 1, 34, 2.5]), W, ox + 33, base, [-31, -10, 64, 11]);
    },
    // cement mixer truck; the striped drum turns (4 frames)
    cementmixer(o) {
      const W = 72, H = 44, base = 40, frames = [];
      const body = tone(t_col(o.color, '#e8603a'), 0.3, 0.32), drum = tone('#e8e4ee', 0.22, 0.3), gy = base - 13;
      // drum: two tapered tubes (rear end raised), param along the axis for the spiral stripes
      const segs = [[8, gy - 18, 26, gy - 13, 6, 10], [26, gy - 13, 44, gy - 7, 10, 6]];
      const drumIn = (x, y) => {
        let best = null;
        for (const [x0, y0, x1, y1, r0, r1] of segs) {
          const dx = x1 - x0, dy = y1 - y0, L2 = dx * dx + dy * dy;
          const px = x + 0.5 - x0, py = y + 0.5 - y0;
          let k = (px * dx + py * dy) / L2; k = Math.max(0, Math.min(1, k));
          const r = r0 + (r1 - r0) * k, qx = px - k * dx, qy = py - k * dy, d2 = qx * qx + qy * qy;
          if (d2 <= r * r) { const along = (x0 - 8) + k * Math.sqrt(L2), side = (qx * -dy + qy * dx) / Math.sqrt(L2) / r; if (!best || d2 < best.d2) best = { d2, along, side }; }
        }
        return best;
      };
      for (let f = 0; f < 4; f++) {
        const pc = new Pix(W, H);
        pc.box(4, gy, 58, 4, M.DARK);
        // drum supports
        pc.box(10, gy - 8, 4, 8, M.DARK, { top: false }); pc.box(38, gy - 6, 4, 6, M.DARK, { top: false });
        // drum body
        pc.shape(0, gy - 30, 50, gy + 2, (x, y) => !!drumIn(x, y), drum, { sd: [0, 3], rim: true });
        // spiral stripes, scrolling with the frame
        for (let y = gy - 30; y < gy + 2; y++) for (let x = 0; x < 50; x++) {
          const d = drumIn(x, y); if (!d) continue;
          if (((d.along + d.side * 6 + f * 2.5) % 10 + 10) % 10 >= 4) continue;
          const v = pc.get(x, y);
          pc.set(x, y, v === rgbaOf(drum.d) ? body.d : v === rgbaOf(drum.l) ? body.l : body.b);
        }
        // rear opening + chute + ladder
        pc.blob(8, gy - 18, 2.5, 5, tone('#4a4860', 0.3, 0.2), { flat: true });
        pc.thick(5, gy - 12, 1, gy - 4, 1, M.METAL.b); pc.line(5, gy - 12, 1, gy - 4, M.METAL.d);
        pc.line(16, gy - 1, 20, gy - 20, M.METAL.d); pc.line(18, gy - 1, 22, gy - 19, M.METAL.d);
        for (let y = gy - 4; y > gy - 19; y -= 3) { const t = (gy - y) / 19; pc.hline(Math.round(16 + t * 4), Math.round(18 + t * 4), y, M.METAL.b); }
        // cab (front, right)
        pc.pgon([[47, gy + 1], [47, gy - 18], [57, gy - 18], [64, gy - 10], [66, gy - 9], [66, gy + 1]], body, { sd: [2, 1], rim: true });
        pc.pgon([[51, gy - 15], [56, gy - 15], [61, gy - 10], [51, gy - 10]], tone('#9ad0f4', 0.25, 0.5), { flat: true });
        pc.set(53, gy - 14, '#e6f6ff'); pc.set(54, gy - 14, '#e6f6ff');
        pc.vline(49, gy - 8, gy, body.dd); pc.rect(51, gy - 6, 2, 1, body.d);
        pc.rect(64, gy - 7, 2, 3, '#fff2a0'); pc.box(63, gy - 1, 5, 3, M.METAL);
        pc.hline(48, 65, gy - 3, '#fffbe8');
        for (const wx of [14, 24, 56]) t_wheel(pc, wx, gy + 5, 5);
        frames.push(done(pc, [34, base - 1, 34, 2.5]));
      }
      return t_fin(o, frames, W, 34, base, [-31, -10, 64, 11], { fps: 4 });
    },
    // food truck (~4x2 tiles): serving hatch + awning, menu board, giant hot dog on the roof
    foodtruck(o) {
      const W = 70, H = 46, base = 42, pc = new Pix(W, H);
      const body = tone(t_col(o.color, '#4ab0a8'), 0.28, 0.32), gy = base - 9;
      // box body (rounded top corners) + cab
      pc.pgon([[3, gy], [3, 15], [5, 13], [52, 13], [54, 15], [54, gy]], body, { sd: [0, 2], rim: true });
      pc.pgon([[54, gy], [54, 20], [60, 20], [66, 27], [67, 28], [67, gy]], body, { sd: [1, 1], rim: true });
      pc.pgon([[56, 22], [59, 22], [63, 27], [56, 27]], tone('#9ad0f4', 0.25, 0.5), { flat: true });
      pc.set(57, 23, '#e6f6ff');
      pc.hline(4, 66, gy - 3, body.dd); pc.hline(4, 66, gy - 2, '#fffbe8');
      pc.rect(65, 29, 2, 2, '#fff2a0'); pc.box(63, gy - 1, 6, 3, M.METAL); pc.box(1, gy - 1, 5, 3, M.METAL);
      // serving window + counter + a cook
      pc.rect(17, 19, 28, 10, '#3a3048');
      pc.rect(28, 21, 5, 4, '#eeac80'); pc.rect(28, 20, 5, 1, '#ffffff'); pc.rect(27, 19, 7, 2, '#ffffff'); // chef hat
      pc.set(29, 22, INK); pc.set(31, 22, INK); pc.hline(29, 31, 24, '#c47a58');
      pc.rect(36, 23, 3, 3, '#f2c43a'); pc.set(37, 22, '#e04a50'); // a taco on the pass
      pc.box(15, 28, 32, 2, M.METAL);
      // hatch awning, propped open (striped)
      for (let i = 0; i < 6; i++) { const x0 = 15 + i * 5.5; pc.pgon([[x0, 18], [x0 + 5.5, 18], [x0 + 6.6, 12], [x0 + 1.1, 12]], (i & 1) ? M.WHITE : tone('#e04a50', 0.3, 0.3), { sd: [0, 1] }); }
      pc.line(16, 19, 14, 13, M.METAL.d); pc.line(46, 19, 48, 13, M.METAL.d);
      // menu board on the side
      pc.box(5, 17, 9, 11, tone('#2a3a34', 0.3, 0.25));
      for (let y = 19; y < 27; y += 2) pc.hline(6, 6 + ((y * 7) % 5) + 2, y, '#e8f0d8');
      pc.set(12, 19, '#f2c43a'); pc.set(12, 23, '#f2c43a');
      const s = o.text != null && o.text !== false && String(o.text).trim() ? String(o.text).toUpperCase() : null;
      const tw = s ? textWidth(s) : 0, side = s && tw <= 48;
      // giant hot dog on the roof (a long name gets a roof sign instead)
      if (!s || side) {
        const bun = tone('#e8b060', 0.3, 0.3), dog = tone('#c0503a', 0.3, 0.3);
        pc.box(25, 10, 2, 3, M.DARK, { top: false }); pc.box(37, 10, 2, 3, M.DARK, { top: false });
        pc.pgon([[17, 7], [19, 4], [45, 4], [47, 7], [45, 10], [19, 10]], dog, { sd: [1, 1], rim: true });
        pc.pgon([[19, 7], [45, 7], [44, 11], [20, 11]], bun, { sd: [0, 1], rim: true });
        for (let x = 21; x < 43; x += 3) { pc.set(x, 5, '#f8d838'); pc.set(x + 1, 6, '#f8d838'); pc.set(x + 2, 5, '#f8d838'); }
      } else { pc.box(14, 10, 2, 3, M.DARK, { top: false }); pc.box(42, 10, 2, 3, M.DARK, { top: false }); }
      // wheels
      for (const wx of [14, 56]) t_wheel(pc, wx, gy + 1, 4.5);
      let c = done(pc, [35, base - 1, 33, 2.5]), ax = 35;
      const col = [-31, -9, 64, 10];
      // mirror first, then letter (text must never be mirrored)
      const fx = x => o.flip ? W - x : x;
      if (o.flip) { c = flipC(c); c.getContext('2d').setTransform(1, 0, 0, 1, 0, 0); ax = W - ax; col[0] = -(col[0] + col[2]); } // flipC leaves its mirror transform on the context
      if (side) {
        const g = c.getContext('2d'), sx = Math.round(fx(31) - tw / 2);
        const sp = new Pix(tw + 4, 9); sp.box(0, 0, tw + 4, 9, tone('#fffbe8', 0.2, 0.2), { top: false });
        g.drawImage(sp.toCanvas(), sx - 2, 30); text(c, s, sx, 31, '#2b1d3a');
      } else if (s) { // roof sign sitting on two posts; canvas widens so it never crops
        const plW = tw + 6, plH = 11, CW = Math.max(W, plW + 2), ox = Math.round((CW - W) / 2);
        const c2 = makeCanvas(CW, H), g = c2.getContext('2d');
        g.drawImage(c, ox, 0);
        const sp = new Pix(plW, plH); sp.box(0, 0, plW, plH, M.YEL); sp.frame(0, 0, plW, plH, INK);
        const sx = Math.round(ox + fx(29) - plW / 2);
        g.drawImage(sp.toCanvas(), Math.max(0, Math.min(CW - plW, sx)), 0);
        text(c2, s, Math.max(0, Math.min(CW - plW, sx)) + 3, 2, '#2b1d3a');
        c = c2; ax += ox;
      }
      return { frames: [c], ax, ay: base, col };
    },
  });

// accept only colour strings; anything else falls back to the default
function t_col(v, def) { return typeof v === 'string' && /^#[0-9a-fA-F]{3,8}$/.test(v) ? v : def; }
function t_wheel(pc, x, y, r) {
  pc.blob(x, y, r, r, M.DARK, { sd: [1, 1] });
  pc.rect(x - 1, y - 1, 3, 3, M.METAL.b); pc.set(x - 1, y - 1, M.METAL.l);
}
// finish: frames (canvas or list), mirrored (anchor + collider too) when o.flip
function t_fin(o, cv, W, ax, ay, col, extra = {}) {
  let frames = Array.isArray(cv) ? cv : [cv];
  if (o.flip) {
    frames = frames.map(flipC);
    ax = W - ax; col = [-(col[0] + col[2]), col[1], col[2], col[3]];
  }
  return { frames, ax, ay, col, ...extra };
}


// ================================================================== YARD + RAIL (container, gatebooth, portapotty, rail)
  Object.assign(BUILD, {
    // ============================================================== yard / transit
    // shipping container, w tiles long (3-4 typical): ribbed long side, roof strip,
    // end doors with lock bars on the right (flip: on the left), stencilled ID
    container(o) {
      const w = Math.max(1, Math.min(12, Math.round(+o.w || 3))), L = w * TS;
      const body = tone(typeof o.color === 'string' ? o.color : '#c8543c', 0.3, 0.28);
      const W = L + 4, H = 37, base = 33, pc = new Pix(W, H);
      const x0 = 2, x1 = x0 + L - 1, roofY = 4, faceY = 11;
      const endW = Math.max(6, Math.min(14, Math.round(L * 0.26))), ex = x1 - endW + 1;
      // roof (seen from above), panel seams
      pc.rect(x0, roofY, L, faceY - roofY, body.l);
      pc.hline(x0, x1, roofY, mix(body.l, '#fff8e0', 0.45));
      for (let x = x0 + 5; x < x1 - 2; x += 7) pc.vline(x, roofY + 1, faceY - 2, mix(body.l, body.b, 0.55));
      // long side with corrugation
      pc.rect(x0, faceY, ex - x0, base - faceY, body.b);
      for (let x = x0 + 2; x < ex - 1; x += 3) pc.vline(x, faceY + 2, base - 4, body.d);
      pc.hline(x0, x1, faceY, body.dd);
      pc.hline(x0, ex - 1, faceY + 1, mix(body.b, body.l, 0.5));
      // end face (shaded) with two door leaves + lock bars
      pc.rect(ex, faceY + 1, endW, base - faceY - 1, body.d);
      pc.vline(ex, faceY + 1, base - 1, body.dd);
      const mid = ex + Math.floor(endW / 2);
      pc.vline(mid, faceY + 2, base - 4, body.dd);
      for (const lx of [ex + 2, mid + 2]) {
        if (lx >= x1) continue;
        pc.vline(lx, faceY + 2, base - 4, M.METAL.l);
        if (lx + 2 < (lx < mid ? mid : x1)) pc.vline(lx + 2, faceY + 2, base - 4, M.METAL.b);
        pc.hline(lx, Math.min(lx + 2, x1 - 1), faceY + 11, M.METAL.d); // handle
      }
      // bottom rail + corner castings
      pc.rect(x0, base - 3, L, 3, body.dd);
      for (const cx of [x0, ex - 2, x1 - 2]) pc.rect(cx, base - 3, 3, 3, '#2e2838');
      pc.rect(x0, faceY, 2, 2, '#2e2838'); pc.rect(x1 - 1, faceY, 2, 2, '#2e2838');
      // stencilled ID (tiny 3x5 letters) if there's room
      const rnd = new RNG((o.seed | 0) * 31 + w * 7 + 5);
      const id = 'PARK ' + rnd.int(0, 9) + rnd.int(0, 9) + rnd.int(0, 9);
      const ink = mix(body.b, '#fffbe8', 0.65);
      // flip: mirror the pixels (doors on the left) before the stencil so the ID still reads
      let ls = x0;
      if (o.flip) {
        for (let y = 0; y < H; y++) { const r = pc.data.subarray(y * W, y * W + W); r.reverse(); }
        ls = W - ex;
      }
      const idW = id.length * 4 - 1;
      if (ex - x0 - 6 >= idW) y_stencil(pc, id, ls + 4, faceY + 4, ink);
      else if (ex - x0 - 6 >= 11) y_stencil(pc, id.slice(5), ls + 3, faceY + 4, ink);
      const c = done(pc, [W / 2, base, L / 2 + 1, 2.5]);
      return { frames: [c], ax: W / 2, ay: base, col: [-L / 2, -10, L, 11] };
    },
    // guard booth (1x1 tile hut) with a striped boom arm to the right; roof light blinks
    gatebooth(o) {
      const wallT = tone(typeof o.color === 'string' ? o.color : '#e8e4d8', 0.25, 0.3);
      const roofT = tone('#5a5a70', 0.3, 0.3), frames = [];
      const W = 50, H = 36, base = 33, hx = 3, hw = 18;
      for (const blink of [0, 1]) {
        const pc = new Pix(W, H);
        // boom post + counterweight + arm (drawn first, the hut sits in front)
        const px = hx + hw + 2;
        pc.box(px, 17, 3, base - 17, M.METAL, { top: false });
        pc.box(px - 1, 14, 5, 5, M.DARK);
        for (let x = px + 4; x < W - 3; x++) {
          const red = ((x - px) >> 2) & 1;
          pc.set(x, 15, red ? '#e04a50' : '#fffbe8'); pc.set(x, 16, red ? '#b8303c' : '#d8d0c0');
        }
        pc.rect(W - 4, 14, 2, 4, M.DARK.b);
        // hut walls
        pc.box(hx, 12, hw, base - 12, wallT);
        // big front window with the guard silhouette (cap + shoulders)
        pc.rect(hx + 2, 14, hw - 4, 10, '#5a5870');
        pc.glass(hx + 3, 15, hw - 6, 8);
        const gx = hx + Math.floor(hw / 2) - 1;
        pc.rect(gx - 2, 20, 7, 3, '#3a3a5a'); pc.rect(gx, 17, 3, 3, '#c47a58'); pc.rect(gx - 1, 16, 5, 1, '#2a3a8a'); pc.rect(gx, 15, 3, 1, '#2a3a8a');
        pc.hline(hx + 1, hx + hw - 2, 24, wallT.d); pc.hline(hx + 1, hx + hw - 2, 25, wallT.l);
        // hazard stripe skirt
        for (let x = hx; x < hx + hw; x++) for (let y = base - 4; y < base - 1; y++) pc.set(x, y, ((x + y) >> 1) & 1 ? '#f2c43a' : '#2a2838');
        pc.hline(hx, hx + hw - 1, base - 1, wallT.d);
        // little sign plate
        pc.rect(hx + 5, 27, hw - 10, 2, '#4a64c8'); pc.hline(hx + 6, hx + hw - 7, 27, '#b8ccff');
        // flat roof slab + light
        pc.box(hx - 2, 8, hw + 4, 4, roofT);
        const lx = hx + Math.floor(hw / 2) - 1;
        pc.rect(lx, 5, 3, 3, blink ? '#ffb040' : '#8a5a2a'); if (blink) pc.set(lx, 5, '#fff2a0');
        frames.push(done(pc, [hx + hw / 2, base, hw / 2 + 2, 2]));
      }
      return { frames, fps: 1.2, ax: hx + hw / 2, ay: base, col: [-hw / 2, -8, hw, 9], glow: true };
    },
    // portable toilet: moulded roof, moon vent, occupied slider
    portapotty(o) {
      const c = tone(typeof o.color === 'string' ? o.color : '#3f7ed0', 0.3, 0.3);
      const roof = tone(mix(c.b, '#fffbe8', 0.55), 0.25, 0.3);
      const W = 18, H = 32, base = 29, pc = new Pix(W, H);
      // body + side ribs
      pc.box(2, 9, 14, base - 9, c);
      pc.vline(3, 10, base - 2, c.l); pc.vline(14, 10, base - 2, c.d);
      // door panel
      pc.rect(5, 11, 8, base - 12, c.b);
      pc.vline(4, 11, base - 2, c.dd); pc.vline(13, 11, base - 2, c.dd); pc.hline(4, 13, 10, c.dd);
      pc.hline(5, 12, 11, c.l);
      // moon vent
      const k = '#1e1830';
      for (const [x, y] of [[9, 12], [10, 12], [8, 13], [9, 13], [7, 14], [8, 14], [9, 14], [7, 15], [8, 15], [9, 15], [8, 16], [9, 16], [9, 17], [10, 17]]) pc.set(x, y, k);
      // occupied slider + handle
      pc.rect(10, 19, 3, 2, '#58a84a'); pc.set(10, 19, '#9ad870');
      pc.vline(11, 22, 24, M.METAL.l); pc.set(12, 23, M.METAL.d);
      // moulded roof + vent pipe
      pc.pgon([[1, 10], [17, 10], [15, 6], [3, 6]], roof, { sd: [1, 1] });
      pc.hline(4, 13, 6, roof.l);
      pc.rect(12, 2, 2, 4, '#8a8aa0'); pc.hline(11, 14, 2, '#6a6a80');
      // skid
      pc.rect(1, base - 1, 16, 2, '#5a5a70');
      return { frames: [done(pc, [9, base, 8, 2])], ax: 9, ay: base, col: [-6, -4, 12, 5] };
    },
    // rail track decal (one tile wide). Horizontal run of w tiles; with only h, a
    // vertical run. Ties every 4px line up across segments. ax:0, ay:0 (top-left),
    // flat, no outline. opts: ties (colour), concrete (grey ties), ballast (gravel bed)
    rail(o) {
      const vert = o.h !== undefined && o.w === undefined;
      const n = Math.max(1, Math.min(64, Math.round(+(vert ? o.h : o.w) || 4))), L = n * TS;
      const tie = tone(typeof o.ties === 'string' ? o.ties : (o.concrete ? '#c8c6d4' : '#7a5a44'), 0.34, 0.25);
      const sL = '#dcdce8', sD = '#62627a';
      const pc = vert ? new Pix(TS, L) : new Pix(L, TS);
      const P = (a, b, c) => vert ? pc.set(b, a, c) : pc.set(a, b, c); // a: along, b: across
      if (o.ballast) for (let a = 0; a < L; a++) for (let b = 1; b < 15; b++) P(a, b, hash2(a, b, 7) < 0.1 ? '#8a8496' : hash2(a, b, 9) < 0.06 ? '#4e4a5e' : '#6a6478');
      for (let a = 0; a < L; a += 4) for (let b = 2; b <= 13; b++) {
        P(a + 1, b, tie.b); P(a + 2, b, tie.d);
        if (b === 13) { P(a + 1, b, tie.d); P(a + 2, b, tie.dd); }
      }
      for (let a = 0; a < L; a++) { P(a, 4, sL); P(a, 5, sD); P(a, 10, sL); P(a, 11, sD); }
      return { frames: [pc.toCanvas()], ax: 0, ay: 0, col: null, flat: true };
    },
  });

// tiny 3x5 stencil font for container IDs
const Y_GLYPH = {
  P: ['111', '101', '111', '100', '100'], A: ['010', '101', '111', '101', '101'], R: ['110', '101', '110', '101', '101'],
  K: ['101', '101', '110', '101', '101'], 0: ['111', '101', '101', '101', '111'], 1: ['010', '110', '010', '010', '111'],
  2: ['111', '001', '111', '100', '111'], 3: ['111', '001', '011', '001', '111'], 4: ['101', '101', '111', '001', '001'],
  5: ['111', '100', '111', '001', '111'], 6: ['111', '100', '111', '101', '111'], 7: ['111', '001', '010', '010', '010'],
  8: ['111', '101', '111', '101', '111'], 9: ['111', '101', '111', '001', '111'],
};
function y_stencil(pc, s, x, y, c) {
  for (const ch of s) {
    const g = Y_GLYPH[ch];
    if (g) g.forEach((row, j) => { for (let i = 0; i < 3; i++) if (row[i] === '1') pc.set(x + i, y + j, c); });
    x += 4;
  }
}


Object.assign(BUILD, {
  // iron rung ladder fixed to a wall, h tiles tall, optional manhole opening at the top
  // (storm-drain exits). Wall decor: anchor = floor line, col:null, zb:1.
  ladder_wall(o) {
    const h = Math.max(1, Math.min(8, Math.round(o.h || 2))), mh = !!o.manhole;
    const top = mh ? 10 : 2, W = 22, H = top + h * TS + 2, base = H - 2, cx = 11;
    const pc = new Pix(W, H), iron = tone(o.color || '#7a7890', 0.3, 0.35), rust = '#a8583a';
    if (mh) { // round opening in the ceiling with daylight inside
      pc.blob(cx, 5, 10, 4.5, tone('#8a8698', 0.3, 0.3), { sd: [1, 1], rim: true });
      pc.blob(cx, 5, 7.5, 3, tone('#fff2b0', 0.25, 0.4), { flat: true });
      pc.hline(cx - 5, cx + 5, 3, '#fffbe8'); pc.hline(cx - 7, cx + 7, 7, '#c8b878');
    }
    for (const x of [cx - 6, cx + 4]) { pc.rect(x, top, 2, base - top, iron.b); pc.vline(x, top, base - 1, iron.l); pc.vline(x + 1, top, base - 1, iron.d); }
    for (let y = top + 3; y < base - 1; y += 4) { pc.hline(cx - 4, cx + 3, y, iron.b); pc.hline(cx - 4, cx + 3, y + 1, iron.dd); }
    // wall brackets + a few rust spots
    for (let y = top + 6; y < base - 4; y += 16) { pc.rect(cx - 8, y, 2, 2, iron.d); pc.rect(cx + 6, y, 2, 2, iron.d); }
    pc.set(cx - 6, top + 9, rust); pc.set(cx + 5, top + 14, rust); pc.set(cx - 2, top + 7, rust);
    const c = done(pc);
    return { frames: [c], ax: cx, ay: base, col: null, zb: 1, glow: mh || undefined };
  },
});


// ================================================================== MINIGOLF (pirateship, windmill)
  Object.assign(BUILD, {
    // Beached plywood mini-golf pirate ship (~7.5 tiles wide). Bow faces right
    // (flip:true faces left). Golf-ball skull on the sail; the ball tunnel is an
    // arched door at the bottom centre of the hull. Sail + pennant sway (3 frames).
    pirateship(o) {
      const W = 120, H = 102, base = 98, ax = 60, deck = base - 29;
      const hull = tone(g_col(o.color, '#8e5634'), 0.32, 0.25), cab = tone('#b87a48', 0.3, 0.28);
      const sail = tone('#f4ecd8', 0.2, 0.3), mast = tone('#7a4a2e', 0.3, 0.25), sand = tone('#e8cc8a', 0.25, 0.3);
      const gold = M.YEL, rope = '#4a3a3a', ball = tone('#fbfbf4', 0.18, 0.3);
      const frames = [];
      for (let f = 0; f < 3; f++) {
        const pc = new Pix(W, H), bul = [0, 1, 1][f];
        // --- mast + yard (behind the sail)
        pc.tube(70, deck, 70, 6, 1.6, mast, { sd: [1, 0] });
        // --- square sail, bellying gently
        pc.pgon([[51, 22], [89, 22], [90 + bul, 40], [89 + bul, 60], [51 - bul, 60], [50 - bul, 40]], sail, { sd: [2, 1], rim: true });
        for (const x of [60, 70, 80]) pc.vline(x, 24, 58, sail.d);
        pc.hline(52 - bul, 88 + bul, 59, sail.d);
        // crossed golf clubs behind the skull
        for (const [x0, y0, x1, y1] of [[60, 42, 80, 56], [80, 42, 60, 56]]) {
          pc.line(x0, y0, x1, y1, '#8a8aa0'); pc.line(x0, y0 + 1, x1, y1 + 1, '#6a6a80');
          pc.rect(x1 - (x1 < 70 ? 2 : 0), y1, 3, 2, '#3a3850');            // club head
          pc.rect(x0 - 1, y0 - 1, 2, 2, '#3a3850');                         // grip
        }
        // golf-ball skull
        pc.blob(70, 38, 8, 8, ball, { sd: [1, 1], rim: true });
        pc.ellipseFn(70, 38, 8, 8, (x, y, nx, ny, d) => d > 0.8 ? '#8a8478' : null);
        for (const [x, y] of [[66, 33], [70, 32], [74, 33], [64, 38], [76, 38], [67, 43], [73, 43]]) pc.set(x, y, '#d6d2c4');
        pc.rect(66, 36, 3, 3, INK); pc.rect(72, 36, 3, 3, INK); pc.set(66, 36, '#5a5060'); pc.set(72, 36, '#5a5060');
        pc.set(70, 40, INK); pc.set(69, 41, INK); pc.set(71, 41, INK);
        pc.hline(67, 73, 43, INK); for (let x = 68; x < 73; x += 2) pc.set(x, 44, INK);
        // yard spar + crow's nest
        pc.box(48, 20, 44, 3, mast);
        pc.box(64, 12, 13, 6, mast); pc.hline(64, 76, 12, mast.l); pc.vline(67, 13, 16, mast.d); pc.vline(73, 13, 16, mast.d);
        // --- hull (planked, gold stripe, curved bow on the right)
        const hp = [[14, base], [96, base], [106, base - 8], [113, base - 22], [117, deck - 6], [110, deck - 4], [100, deck], [12, deck], [8, base - 18]];
        pc.pgon(hp, hull, { sd: [2, 2], rim: true });
        const hullC = rgbaOf(hull.b);
        for (let y = deck + 6; y < base - 1; y += 5) for (let x = 8; x < 118; x++) if (pc.get(x, y) === hullC) pc.set(x, y, hull.d);
        for (let y = deck + 1, k = 0; y < base - 2; y += 5, k++) for (let x = 20 + (k & 1) * 9; x < 108; x += 18) for (let j = 0; j < 4; j++) if (pc.get(x, y + j) === hullC) pc.set(x, y + j, hull.d);
        for (let x = 10; x < 112; x++) { if (pc.opaque(x, deck + 2)) { pc.set(x, deck + 2, gold.b); pc.set(x, deck + 3, gold.d); } }
        // portholes
        for (const x of [36, 84, 98]) { pc.blob(x, base - 17, 3.5, 3.5, tone('#c0c4d4', 0.3, 0.35), { flat: true }); pc.blob(x, base - 17, 2.2, 2.2, tone('#3a4a6a', 0.2, 0.3), { flat: true }); pc.set(x - 1, base - 18, '#9ad0f4'); }
        // ball tunnel door: dark arch at the bottom centre
        pc.rect(ax - 8, base - 10, 16, 10, '#2a1d2a'); pc.ellipseFn(ax, base - 10, 8, 5, (x, y) => y < base - 10 ? '#2a1d2a' : null);
        pc.rect(ax - 6, base - 9, 12, 9, '#1a1220'); pc.ellipseFn(ax, base - 9, 6, 3.5, (x, y) => y < base - 9 ? '#1a1220' : null);
        pc.ellipseFn(ax, base - 10, 9, 6, (x, y, nx, ny, d) => d > 0.72 && y < base - 7 ? gold.b : null);
        pc.vline(ax - 9, base - 9, base - 1, gold.d); pc.vline(ax + 8, base - 9, base - 1, gold.d);
        // deck railing (bow side)
        pc.rect(42, deck - 5, 62, 5, hull.b);
        for (let x = 44; x <= 100; x += 6) { pc.vline(x, deck - 5, deck - 1, hull.l); pc.vline(x + 1, deck - 4, deck - 1, hull.d); }
        pc.hline(42, 103, deck - 6, hull.b); pc.hline(42, 103, deck - 5, hull.d);
        // --- raised stern cabin (left)
        pc.box(8, deck - 18, 32, 18, cab);
        pc.box(6, deck - 21, 36, 4, hull);
        for (let y = deck - 13; y < deck; y += 4) pc.hline(9, 38, y, cab.d);
        for (const x of [12, 26]) { pc.rect(x - 1, deck - 14, 10, 8, '#5a3a2a'); pc.rect(x, deck - 13, 8, 6, '#f8d860'); pc.vline(x + 4, deck - 13, deck - 8, '#5a3a2a'); pc.set(x, deck - 13, '#fffbe8'); }
        // stern lantern
        pc.rect(3, deck - 26, 4, 5, '#3a3850'); pc.rect(4, deck - 25, 2, 3, '#fff2a0');
        // --- gangplank leaning down in front of the hull
        const gp = tone('#c98a50', 0.3, 0.3);
        pc.pgon([[46, deck - 1], [51, deck - 1], [37, base + 1], [32, base + 1]], gp, { sd: [1, 0] });
        for (let k = 1; k < 7; k++) { const t = k / 7, x = Math.round(48.5 - 14 * t), y = Math.round(deck + (base - deck) * t); pc.hline(x - 2, x + 2, y, gp.d); }
        // sand the hull is beached in
        pc.blob(16, base - 1, 11, 3.5, sand, { sd: [1, 1] });
        pc.blob(103, base - 1, 13, 3.5, sand, { sd: [1, 1] });
        pc.set(12, base - 3, sand.l); pc.set(98, base - 3, sand.l); pc.set(108, base - 2, '#f4a0b0');
        // pennant at the masthead (waves)
        for (let x = 0; x < 13; x++) {
          const h = Math.max(1, Math.round(4 - x * 0.28)), y = 3 + Math.round(Math.sin(x * 0.6 - f * 2.1) * 1.1);
          for (let j = 0; j < h; j++) pc.set(72 + x, y + j - (h >> 1), j === 0 ? '#f07a7a' : '#e04a50');
        }
        pc.outline(INK);
        // rigging lines (no ink)
        pc.line(70, 8, 115, deck - 6, rope); pc.line(70, 8, 8, deck - 21, rope);
        pc.line(70, 12, 104, deck - 6, rope);
        frames.push(done(pc, [ax, base, 56, 3.5], G_NOINK));
      }
      const flip = !!o.flip;
      return {
        frames: flip ? frames.map(flipC) : frames, fps: 2,
        ax: flip ? W - ax : ax, ay: base, col: [-56, -16, 112, 17], door: { x: 0, w: 16 },
      };
    },
  });
const G_NOINK = '#00000000';
function g_col(c, def) { return typeof c === 'string' && /^#[0-9a-fA-F]{3,8}$/.test(c) ? c : def; }


Object.assign(BUILD, {
  // painted Dutch mini-golf windmill (~5x6 tiles): tapered tower, cap roof, 4 lattice
  // blades that spin (spin:false = still), dark ball tunnel at the bottom centre.
  windmill(o) {
    const W = 84, H = 100, base = 96, cx = 42, hx = 42, hy = 31;
    const body = tone(g_col(o.color, '#d85a4a'), 0.3, 0.3), trim = tone('#fbf2dc', 0.2, 0.3), roof = tone(g_col(o.roof, '#4a64c8'), 0.32, 0.3);
    const sail = tone('#fbf2dc', 0.22, 0.3), spar = tone('#8a5a3c', 0.3, 0.25), stone = tone('#b4b0c8', 0.28, 0.3);
    const spin = o.spin !== false, N = spin ? 8 : 1;
    const frames = [];
    for (let f = 0; f < N; f++) {
      const pc = new Pix(W, H);
      // stone foundation
      pc.box(16, base - 8, 52, 8, stone);
      for (let x = 20; x < 66; x += 8) pc.vline(x, base - 7, base - 2, stone.d);
      pc.hline(17, 66, base - 4, stone.d);
      // tapered tower with white corner trim and planks
      pc.pgon([[19, base - 8], [65, base - 8], [57, 36], [27, 36]], body, { sd: [2, 0], rim: true });
      for (let y = 42; y < base - 9; y += 6) for (let x = 20; x < 64; x++) if (pc.get(x, y) === rgbaOf(body.b)) pc.set(x, y, body.d);
      pc.line(27, 36, 19, base - 9, trim.b); pc.line(28, 36, 20, base - 9, trim.b);
      pc.line(57, 36, 65, base - 9, trim.d); pc.line(56, 36, 64, base - 9, trim.d);
      // windows with shutters
      for (const [x, y] of [[36, 46], [44, 46], [40, 62]]) { pc.rect(x - 1, y - 1, 6, 8, trim.b); pc.glass(x, y, 4, 6, '#9ad0f4', { glint: false }); pc.set(x, y, '#ffffff'); }
      // ball tunnel (door) at the bottom centre: dark arch with a trim rim
      pc.rect(33, base - 22, 18, 14, trim.b); pc.blob(42, base - 21, 9, 5, trim, { flat: true });
      pc.rect(35, base - 20, 14, 12, '#1e1428'); pc.blob(42, base - 20, 7, 3.5, tone('#1e1428', 0.1, 0.1), { flat: true });
      pc.hline(35, 48, base - 9, '#3a2a48');
      // flower boxes at the base
      for (const x of [22, 54]) { pc.box(x, base - 13, 9, 3, spar); for (let k = 0; k < 4; k++) pc.set(x + 1 + k * 2, base - 14, ['#f07a9a', '#f2d24a', '#ffffff', '#a878d8'][k]); }
      // cap roof
      pc.pgon([[22, 38], [62, 38], [54, 22], [30, 22]], roof, { sd: [2, 1], rim: true });
      pc.hline(22, 61, 38, roof.dd); pc.hline(26, 58, 30, roof.d);
      pc.pgon([[37, 23], [47, 23], [42, 16]], roof, { sd: [1, 0] }); pc.set(42, 15, '#f2d24a');
      // blades: 4 lattice sails around the hub, painted on a taller layer (they reach above the roof)
      const bodyC = done(pc, [cx, base, 30, 3]);
      const bl = new Pix(W, H + 12), hyB = hy + 12;
      const a0 = (f / N) * (Math.PI / 2) + (spin ? 0 : Math.PI / 4);
      for (let k = 0; k < 4; k++) {
        const a = a0 + k * Math.PI / 2, ux = Math.cos(a), uy = Math.sin(a), vx = -uy, vy = ux;
        const P = (u, v) => [hx + ux * u + vx * v, hyB + uy * u + vy * v];
        bl.thick(hx, hyB, ...P(38, 0), 0.8, spar.b);
        bl.pgon([P(9, 1), P(37, 1), P(37, 9), P(9, 9)], sail, { flat: true });
        for (let u = 9; u <= 37; u += 4) { const [x0, y0] = P(u, 1), [x1, y1] = P(u, 9); bl.line(Math.round(x0), Math.round(y0), Math.round(x1), Math.round(y1), spar.d); }
        for (const v of [1, 5, 9]) { const [x0, y0] = P(9, v), [x1, y1] = P(37, v); bl.line(Math.round(x0), Math.round(y0), Math.round(x1), Math.round(y1), v === 5 ? sail.d : spar.d); }
      }
      bl.blob(hx, hyB, 3.5, 3.5, spar, { sd: [1, 1], rim: true }); bl.set(hx, hyB, '#f2d24a');
      const c = makeCanvas(W, H + 12), g = c.getContext('2d');
      g.drawImage(bodyC, 0, 12); g.drawImage(done(bl), 0, 0);
      frames.push(c);
    }
    return { frames, fps: spin ? 6 : 0, ax: cx, ay: base + 12, col: [-26, -20, 52, 20], door: { x: 0, w: 16 } };
  },
});


// ================================================================== LUMEN "SYNERGY SIGNAL" (parade set piece)
// The Lumen logo: a round face with a far-too-wide grin (hand-drawn, two sizes).
const LUMEN_LOGO = {
  big: ['.....#####.....', '...##.....##...', '..#.........#..', '.#...##.##...#.', '.#...##.##...#.', '#.............#',
    '##...........##', '#.#.........#.#', '#..#########..#', '.#.#.#.#.#.#.#.', '.#..#######..#.', '..##.......##..', '....#######....'],
  small: ['..#####..', '.#.....#.', '#..#.#..#', '#.......#', '##.....##', '#.#####.#', '#.#.#.#.#', '.#.###.#.', '..#####..'],
};
function lumenLogo(pc, cx, cy, size = 'big', ring = '#d8f0ff') {
  const rows = LUMEN_LOGO[size];
  pc.ascii(rows, { '#': ring }, Math.round(cx - rows[0].length / 2), Math.round(cy - rows.length / 2));
}
function hex2(r, g, b) { return '#' + [r, g, b].map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join(''); }

Object.assign(BUILD, {
  // corporate banner on a flagpole (same anchor/collider as flagpole). {text, color}
  lumen_banner(o) {
    const word = String(o.text ?? 'SYNERGY').toUpperCase().slice(0, 10);
    const slate = g_col(o.color, '#3a3e52'), ink = '#d8f0ff';
    const bw = Math.max(22, textWidth(word) + 6), bh = 28;
    // flat banner art first (logo + text), then waved column by column
    const flat = new Pix(bw, bh);
    flat.rect(0, 0, bw, bh, slate); flat.hline(0, bw - 1, 0, mix(slate, '#ffffff', 0.25)); flat.hline(0, bw - 1, bh - 1, mix(slate, '#000000', 0.35));
    lumenLogo(flat, bw / 2, 8, 'big', ink);
    flat.hline(3, bw - 4, 16, mix(slate, '#6ae0ff', 0.35));
    for (let x = 1; x < bw; x += 3) flat.set(x, bh - 1, '#6ae0ff');
    const fc = flat.toCanvas(); drawText(fc.getContext('2d'), word, Math.round(bw / 2 - textWidth(word) / 2), 18, ink);
    const img = fc.getContext('2d').getImageData(0, 0, bw, bh).data;
    const W = bw + 10, H = 46, base = 44, frames = [];
    for (let f = 0; f < 4; f++) {
      const pc = new Pix(W, H);
      pc.box(3, 3, 2, base - 4, M.METAL, { top: false });
      pc.blob(4, 2.5, 2, 2, tone('#6ae0ff', 0.3, 0.4), { sd: [1, 1] });
      pc.box(1, base - 3, 6, 3, M.STONE);
      for (let x = 0; x < bw; x++) {
        const ph = x * 0.3 - f * Math.PI / 2, dy = Math.round(Math.sin(ph) * 1.1 * (x / bw));
        const k = Math.cos(ph) < -0.4 && x > 3 ? 0.78 : Math.cos(ph) > 0.8 && x > 3 ? 1.12 : 1;
        for (let y = 0; y < bh; y++) {
          const i = (y * bw + x) * 4; if (!img[i + 3]) continue;
          pc.set(6 + x, 4 + y + dy, hex2(img[i] * k, img[i + 1] * k, img[i + 2] * k));
        }
      }
      frames.push(done(pc, [4, base, 4, 1.5]));
    }
    return { frames, fps: 5, ax: 4, ay: base, col: [-3, -3, 6, 4] };
  },
  // parade float carrying a broadcast tower: blinking light + pulsing signal rings.
  // Same deck footprint/collider as float; only the base collides. {color, label}
  signal_tower(o) {
    const oy = 54, W = 90, H = 66 + oy, base = 62 + oy, cx = 45;
    const deck = tone(g_col(o.color, '#3a3e52'), 0.3, 0.3), steel = tone('#9aa0b8', 0.3, 0.35);
    let label = String(o.label ?? 'LUMEN').toUpperCase();
    while (label.length > 1 && textWidth(label) > 64) label = label.slice(0, -1);
    const frames = [], N = 6;
    for (let f = 0; f < N; f++) {
      const pc = new Pix(W, H);
      for (const x of [16, 72]) { pc.blob(x, base - 3, 4, 3.5, M.DARK, { sd: [1, 1] }); pc.set(x, base - 4, M.METAL.b); }
      pc.box(3, 40 + oy, 84, 10, deck);
      for (let x = 3; x < 87; x += 3) { pc.vline(x, 50 + oy, 56 + oy - ((x / 3) & 1), deck.d); pc.vline(x + 1, 50 + oy, 56 + oy - ((x / 3) & 1), deck.b); pc.vline(x + 2, 50 + oy, 55 + oy, deck.d); }
      // equipment rack + cables on the deck
      pc.box(10, 30 + oy, 14, 10, M.DARK); for (let k = 0; k < 3; k++) pc.set(13 + k * 3, 33 + oy, (k + f) % 3 === 0 ? '#6ae0ff' : '#2a6a7a');
      pc.box(66, 32 + oy, 12, 8, M.DARK); pc.rect(68, 34 + oy, 8, 3, (f & 1) ? '#6ae0ff' : '#2a6a7a');
      // lattice tower
      const ty = 12, by = 40 + oy;
      pc.pgon([[cx - 12, by], [cx - 10, by], [cx, ty], [cx - 1, ty]], steel, { flat: true });
      pc.pgon([[cx + 10, by], [cx + 12, by], [cx + 1, ty], [cx, ty]], steel, { flat: true });
      for (let y = ty + 6, i = 0; y < by - 2; y += 7, i++) {
        const hw = (y - ty) / (by - ty) * 11;
        pc.hline(Math.round(cx - hw), Math.round(cx + hw), y, steel.b);
        const y2 = Math.min(by - 1, y + 7), hw2 = (y2 - ty) / (by - ty) * 11;
        pc.line(Math.round(cx - hw), y, Math.round(cx + hw2), y2, steel.d); pc.line(Math.round(cx + hw), y, Math.round(cx - hw2), y2, steel.d);
      }
      // dishes + antenna mast + blinking light
      pc.blob(cx - 7, 44, 4, 5, tone('#e8eaf2', 0.25, 0.3), { sd: [1, 1] }); pc.set(cx - 7, 44, steel.d);
      pc.blob(cx + 7, 60, 4, 5, tone('#e8eaf2', 0.25, 0.3), { sd: [1, 1] }); pc.set(cx + 7, 60, steel.d);
      pc.vline(cx, 4, ty + 2, steel.b);
      const on = f % 3 !== 2;
      pc.rect(cx - 1, 2, 3, 3, on ? '#ff4a4a' : '#7a2a3a'); if (on) pc.set(cx - 1, 2, '#ffd0c0');
      // cyan trim lights along the deck edge (instead of flowers)
      for (let x = 6; x < 86; x += 5) pc.rect(x, 39 + oy, 2, 2, ((x / 5 | 0) + f) % 2 ? '#6ae0ff' : '#2a6a7a');
      lumenLogo(pc, 22, 45 + oy, 'small', '#d8f0ff');
      const body = done(pc, [cx, base, 42, 3]);
      text(body, label, 52 - Math.round(textWidth(label) / 2), 42 + oy, '#d8f0ff');
      // signal rings pulsing outward from the light (thin, no outline)
      const HR = 22, rings = new Pix(W, H + HR), ry0 = 3 + HR;
      for (let k = 0; k < 3; k++) {
        const r = 5 + ((f / N + k / 3) % 1) * 36;
        for (let a = 0; a < TAU; a += 0.5 / r) {
          if (Math.sin(a) > 0.2) continue; // upper arcs only, so rings never cover the tower
          const x = Math.round(cx + Math.cos(a) * r), y = Math.round(ry0 + Math.sin(a) * r * 0.6);
          if (Math.floor(a * r / 3) % 3 !== 2) rings.set(x, y, r < 26 ? '#6ae0ff' : '#3a9ab0');
        }
      }
      const c = makeCanvas(W, H + HR), g = c.getContext('2d');
      g.drawImage(body, 0, HR); g.drawImage(rings.toCanvas(), 0, 0);
      frames.push(c);
    }
    return { frames, fps: 6, ax: cx, ay: base + 22, col: [-42, -18, 84, 19], glow: true };
  },
});


// ================================================================== KORVAC CONSPIRACY (snack brand, park closure, Pip's cage)
// tiny 3x5 caps font for stamps and small signage
const T3 = {
  A: '010101111101101', B: '110101110101110', C: '011100100100011', D: '110101101101110', E: '111100110100111', F: '111100110100100',
  G: '011100101101011', H: '101101111101101', I: '111010010010111', J: '001001001101010', K: '101101110101101', L: '100100100100111',
  M: '1000111011101011000110001', N: '110101101101101', O: '010101101101010', P: '110101110100100', Q: '010101101110011', R: '110101110101101',
  S: '011100010001110', T: '111010010010010', U: '101101101101111', V: '101101101101010', W: '1000110001101011010101010', X: '101101010101101',
  Y: '101101010010010', Z: '111001010100111', '!': '010010010000010', '.': '000000000000010', '-': '000000111000000',
};
const t3cw = ch => ch === ' ' ? 3 : (T3[ch] ? T3[ch].length / 5 : 3) + 1;
function t3w(s) { let w = 0; for (const ch of String(s).toUpperCase()) w += t3cw(ch); return Math.max(0, w - 1); }
function t3(pc, s, x, y, c) {
  for (const ch of String(s).toUpperCase()) {
    const g = T3[ch];
    const gw = g ? g.length / 5 : 0;
    if (g) for (let j = 0; j < 5; j++) for (let i = 0; i < gw; i++) if (g[j * gw + i] === '1') pc.set(x + i, y + j, c);
    x += t3cw(ch);
  }
}
const KV = { red: tone('#e8582a', 0.3, 0.3), yel: tone('#f6c838', 0.28, 0.35), cream: '#fff6d8' };
// Korvac's mascot logo: a too-happy little face (5x5)
function korvacLogo(pc, x, y, face = KV.yel.b, ink = '#b8301c') {
  pc.ascii(['.fff.', 'fkfkf', 'fffff', 'fkkkf', '.fff.'], { f: face, k: ink }, x, y);
}

Object.assign(BUILD, {
  // dropped bag of Korvac Krisps (flat litter)
  korvac_bag(o) {
    const pc = new Pix(17, 11), r = KV.red;
    pc.rect(3, 2, 10, 7, r.b); pc.hline(3, 12, 2, r.l); pc.hline(3, 12, 8, r.d);
    for (let y = 2; y < 9; y++) { pc.set(2, y, (y & 1) ? r.l : r.d); pc.set(13, y, (y & 1) ? r.d : r.l); } // crimped ends
    pc.hline(3, 12, 5, KV.yel.b);
    korvacLogo(pc, 6, 3);
    pc.set(12, 3, '#ffffff'); pc.set(11, 3, '#ffd0b8');
    for (const [x, y] of [[15, 7], [14, 9], [16, 9], [15, 10]]) pc.set(x, y, '#e8b04a'); // spilled krisps
    pc.outline('#2b1d3aa0');
    const c = pc.toCanvas();
    return { frames: [o.flip ? flipC(c) : c], ax: 8, ay: 9, col: null, flat: true };
  },
  // stack of shipping crates stamped KORVAC {stack:1|2}
  // w:1 is a single-tile crate (face stamp instead of the KORVAC word) for rows placed one per tile;
  // the default is 2 tiles wide, so crates placed 1 tile apart overlap and clip each other's labels.
  korvac_crate(o) {
    const two = (o.stack ?? 2) !== 1, one = Math.round(+o.w || 2) === 1;
    const W = one ? 18 : 36, H = one ? (two ? 29 : 17) : (two ? 32 : 19), base = H - 2, pc = new Pix(W, H);
    const wood = tone('#c89a5a', 0.3, 0.28), stamp = '#b8301c', cream = mix(wood.b, '#fff6d8', 0.4);
    const crate = (x, y, w, h) => {
      pc.box(x, y, w, h, wood); pc.frame(x, y, w, h, wood.dd);
      for (let yy = y + 4; yy < y + h - 1; yy += 4) pc.hline(x + 1, x + w - 2, yy, wood.d);
      pc.vline(x + 2, y + 1, y + h - 2, wood.d); pc.vline(x + w - 3, y + 1, y + h - 2, wood.d);
    };
    if (one) {
      crate(2, base - 13, 14, 13);
      pc.rect(4, base - 10, 11, 7, cream);
      korvacLogo(pc, 5, base - 9, KV.yel.b, stamp); t3(pc, 'K', 11, base - 9, stamp);
      if (two) {
        crate(3, base - 25, 12, 12);
        pc.vline(9, base - 22, base - 18, stamp); pc.set(8, base - 21, stamp); pc.set(10, base - 21, stamp); pc.set(7, base - 20, stamp); pc.set(11, base - 20, stamp); // this side up
      }
      return { frames: [done(pc, [9, base, 8, 1.5])], ax: 9, ay: base, col: [-7, -5, 14, 6] };
    }
    crate(2, base - 14, 32, 14);
    pc.rect(6, base - 11, 24, 7, mix(wood.b, '#fff6d8', 0.35));
    t3(pc, 'KORVAC', 7, base - 10, stamp);
    if (two) {
      crate(8, base - 27, 20, 13);
      korvacLogo(pc, 12, base - 23, cream, stamp);
      pc.hline(19, 25, base - 22, stamp); pc.hline(19, 24, base - 20, stamp); // "this side up" scrawl
      pc.set(25, base - 23, stamp); pc.set(26, base - 22, stamp); pc.set(25, base - 21, stamp);
    }
    return { frames: [done(pc, [18, base, 17, 2])], ax: 18, ay: base, col: [-16, -9, 32, 10] };
  },
  // official red/white closure sign on two posts (distinct from the wooden park signs)
  closed_notice(o) {
    const W = 52, H = 40, base = 38, pc = new Pix(W, H), red = tone('#d83a3a', 0.3, 0.3);
    for (const x of [9, 41]) pc.box(x, 24, 2, base - 24, M.METAL, { top: false });
    pc.rect(2, 2, 48, 24, '#fbf8f0'); pc.frame(2, 2, 48, 24, red.d);
    pc.rect(3, 3, 46, 9, red.b); pc.hline(3, 48, 3, red.l);
    t3(pc, 'PARK CLOSED', 26 - Math.round(t3w('PARK CLOSED') / 2), 5, '#ffffff');
    t3(pc, 'FOR SAFETY', 26 - Math.round(t3w('FOR SAFETY') / 2), 14, '#3a2a3a');
    t3(pc, 'REVIEW', 26 - Math.round(t3w('REVIEW') / 2), 20, '#3a2a3a');
    // official seal + hazard corners
    pc.ellipse(44.5, 21.5, 2.6, 2.6, '#e8b830'); pc.set(44, 21, '#a87818');
    // caution tape tied between the posts
    for (let x = 9; x <= 42; x++) { const y = 31 + Math.round(Math.sin((x - 9) / 33 * Math.PI) * 1.5); pc.set(x, y, ((x >> 2) & 1) ? '#2a2838' : '#f2d24a'); pc.set(x, y + 1, ((x >> 2) & 1) ? '#1a1828' : '#c8a028'); }
    return { frames: [done(pc, [26, base, 20, 2])], ax: 26, ay: base, col: [-18, -3, 36, 4] };
  },
  // Pip's cage: tray + wire bars (gaps stay see-through so an NPC inside shows), wheel, bottle
  hamster_cage(o) { return hamsterCage(o, false); },
  hamster_cage_empty(o) { return hamsterCage(o, true); },
  // free-sample promo table with a branded umbrella
  korvac_stand(o) {
    const W = 44, H = 48, base = 45, pc = new Pix(W, H), r = KV.red, y = KV.yel;
    // umbrella pole + canopy (alternating red/yellow panels) with scalloped valance
    pc.box(21, 12, 2, 22, M.METAL, { top: false });
    const panels = 6;
    for (let k = 0; k < panels; k++) {
      const x0 = 2 + k * 40 / panels, x1 = 2 + (k + 1) * 40 / panels;
      pc.pgon([[x0, 14], [x1, 14], [22 + (x1 - 22) * 0.12, 3], [22 + (x0 - 22) * 0.12, 3]], k & 1 ? y : r, { sd: [0, 1] });
    }
    for (let x = 2; x < 42; x += 4) pc.blob(x + 2, 14.5, 2.2, 1.8, ((x / 4) & 1) ? y : r, { flat: true });
    pc.rect(21, 1, 2, 2, KV.yel.l);
    korvacLogo(pc, 14, 7, KV.cream, '#b8301c'); korvacLogo(pc, 25, 7, KV.cream, '#b8301c');
    // table with branded skirt
    pc.box(4, 27, 36, 4, tone('#f6f0e2', 0.2, 0.3));
    pc.rect(5, 31, 34, 13, r.b); pc.hline(5, 38, 31, r.d); pc.vline(38, 31, 43, r.d);
    for (let x = 6; x < 38; x += 4) pc.set(x, 43, r.d);
    korvacLogo(pc, 8, 34, y.b, '#8a2414');
    t3(pc, 'FREE', 16, 33, KV.cream); t3(pc, 'KRISPS', 15, 38, y.b);
    // sample cups + a bowl of krisps on the table
    for (const x of [8, 12, 30, 34]) { pc.rect(x, 25, 3, 3, '#ffffff'); pc.set(x + 1, 25, '#e8b04a'); pc.set(x + 2, 27, '#d8d0c0'); }
    pc.blob(21.5, 26, 4.5, 2, tone('#e8582a', 0.3, 0.3), { flat: true }); pc.hline(19, 24, 25, '#f6c838');
    return { frames: [done(pc, [22, base, 19, 2])], ax: 22, ay: base, col: [-18, -6, 36, 7] };
  },
});
function hamsterCage(o, empty) {
  const W = 42, H = 30, base = 27, R = 34, pc = new Pix(W, H); // R = right wall x
  const tray = tone(g_col(o.color, '#4ab0a0'), 0.3, 0.3), wire = '#c8ccd8', wireD = '#8a8ea4';
  // tray with bedding visible on the floor
  pc.box(2, 20, R - 1, 7, tray); pc.hline(3, R - 2, 22, tray.d);
  pc.rect(3, 18, R - 3, 2, '#e8d098'); for (let x = 4; x < R - 1; x += 3) pc.set(x, 18, '#c8a868');
  // corner posts + arched roof rail (these get the ink outline)
  pc.vline(3, 5, 19, wireD); pc.vline(R, 5, 19, wireD);
  pc.hline(5, R - 2, 2, wireD); pc.set(4, 3, wireD); pc.set(R - 1, 3, wireD); pc.set(3, 4, wireD); pc.set(R, 4, wireD);
  // water bottle clipped on the right
  pc.rect(R + 1, 6, 3, 8, '#7ac0f0'); pc.set(R + 1, 6, '#c8ecff'); pc.vline(R + 3, 7, 13, '#4a90c8'); pc.rect(R + 1, 5, 3, 1, '#4a64c8');
  pc.set(R + 1, 14, wireD); pc.set(R, 15, wireD);
  // food bowl + (empty only) scattered seeds
  pc.rect(R - 6, 17, 5, 2, '#e8603a'); pc.hline(R - 5, R - 3, 17, '#f6c838');
  if (empty) { pc.set(18, 19, '#c8a868'); pc.set(22, 18, '#7a5a3a'); pc.set(15, 19, '#7a5a3a'); }
  pc.outline(INK);
  // exercise wheel (inside, far left)
  const wx = 8.5, wy = 13;
  for (let a = 0; a < TAU; a += 0.06) pc.set(Math.round(wx + Math.cos(a) * 3.8), Math.round(wy + Math.sin(a) * 4.3), '#e8603a');
  for (let a = 0; a < TAU; a += TAU / 6) pc.line(Math.round(wx), Math.round(wy), Math.round(wx + Math.cos(a) * 3), Math.round(wy + Math.sin(a) * 3.4), '#c84a2a');
  pc.line(Math.round(wx), Math.round(wy), 6, 18, wireD); pc.line(Math.round(wx), Math.round(wy), 11, 18, wireD);
  // bars: thin, no ink, gaps stay transparent so Pip (an NPC inside) shows through
  const dx0 = 24, dx1 = 30; // door span (right side, away from the wheel)
  for (let x = 6; x < R; x += 4) {
    if (empty && x > dx0 && x < dx1) continue;
    for (let y = 4; y < 18; y++) if (!(Math.hypot(x - wx, y - wy) < 4.4)) pc.set(x, y, (y & 3) === 0 ? wireD : wire);
  }
  pc.hline(4, R - 1, 4, wire); pc.hline(4, R - 1, 11, wireD);
  if (!empty) { // closed door frame + latch
    pc.frame(dx0, 8, dx1 - dx0 + 1, 10, wireD); pc.rect(dx1 + 1, 12, 2, 2, '#f2d24a');
  } else { // door swung open off its hinge, hanging outside the right wall
    pc.line(dx1, 8, dx1 + 6, 10, wireD); pc.line(dx1, 17, dx1 + 6, 19, wireD); pc.line(dx1 + 6, 10, dx1 + 6, 19, wireD);
    for (let k = 2; k < 6; k += 2) pc.line(dx1 + k, 9 + Math.round(k / 3), dx1 + k, 18 + Math.round(k / 3), wire);
  }
  const c = done(pc, [19, base, 18, 2], '#00000000');
  return { frames: [c], ax: 19, ay: base, col: [-17, -6, 34, 7] };
}


// ================================================================== KORVAC TEST KITCHEN (Ch5 part 2: the lab under Thorne's garage; Warehouse B)
// Clean, slightly sinister food science: brushed steel, white enamel, K-7 orange.
Object.assign(T3, { '(': '0110101001', ')': '1001010110', 7: '111001010010010' });
const K7 = tone('#f5922a', 0.3, 0.35), K7_FOAM = '#ffd27a';
const STEEL = tone('#b4bac8', 0.28, 0.4);
const HAZ_Y = '#f2c230', HAZ_K = '#2a2838', SHAFT = ['#5a5068', '#3e3650', '#2a2238', '#16101e'];
const K_WOOD = tone('#b07a48', 0.3, 0.3), K_BRASS = tone('#e0b040', 0.3, 0.35), K_LAB = tone('#eef0f4', 0.2, 0.3);
// steel frame (26x16) sunk in the floor around the hatch opening (22x12 inside)
function k_hatchFrame(pc, ox, oy) {
  const s = STEEL;
  pc.rect(ox, oy, 26, 16, s.b);
  pc.hline(ox, ox + 25, oy, s.l); pc.vline(ox, oy, oy + 15, s.l);
  pc.hline(ox, ox + 25, oy + 15, s.d); pc.vline(ox + 25, oy, oy + 15, s.d);
  for (const [x, y] of [[1, 1], [24, 1], [1, 14], [24, 14]]) pc.set(ox + x, oy + y, s.dd);
}
// brass padlock hanging from the hasp staple on the frame's front edge (x = left of the body)
function k_padlock(pc, x, y, open) {
  const b = K_BRASS, s = STEEL;
  if (open) { pc.vline(x, y - 3, y - 1, s.l); pc.set(x + 1, y - 4, s.l); pc.set(x + 2, y - 4, s.b); } // shackle swung free
  else { pc.vline(x + 1, y - 2, y - 1, s.l); pc.vline(x + 3, y - 2, y - 1, s.d); pc.hline(x + 1, x + 3, y - 3, s.b); }
  pc.rect(x, y, 5, 4, b.b); pc.hline(x, x + 4, y, b.l); pc.vline(x + 4, y + 1, y + 3, b.d);
  pc.set(x + 2, y + 2, '#5a3a1a');
}

Object.assign(BUILD, {
  // padlocked hatch in Thorne's garage floor: steel frame, plank lid, strap hinges, a
  // Korvac sticker, and a warm orange glow leaking up through the gap. Flat, walk-over.
  // Centred on its tile (anchor = bottom-centre of the tile it covers).
  floor_hatch(o) {
    const W = 28, H = 23, pc = new Pix(W, H), w = K_WOOD, s = STEEL;
    k_hatchFrame(pc, 1, 1);
    pc.frame(3, 3, 22, 12, '#2e2236');                           // the gap round the lid
    for (const [x, y] of [[3, 8], [3, 9], [8, 14], [9, 14], [19, 14], [24, 6]]) pc.set(x, y, '#d8762a');
    pc.rect(4, 4, 20, 10, w.b); pc.hline(4, 23, 4, w.l); pc.hline(4, 23, 13, w.d);
    for (const x of [8, 13, 18]) pc.vline(x, 5, 12, w.d);       // planks
    for (const x of [6, 20]) {                                   // strap hinges from the back edge
      pc.rect(x, 2, 2, 5, s.l); pc.vline(x + 1, 3, 6, s.b); pc.set(x, 5, s.d);
    }
    // the sticker (round, red-rimmed Korvac face) with one corner peeling
    pc.ellipse(16.5, 9, 3.6, 3.6, KV.red.b); korvacLogo(pc, 14, 6, KV.yel.b, '#8a2414'); pc.set(19, 6, '#fff6d8');
    // hasp across the gap + the padlock
    pc.rect(13, 12, 2, 5, s.l); pc.vline(14, 13, 16, s.d);
    k_padlock(pc, 11, 18, false);
    pc.outline('#2e2a40');
    return { frames: [pc.toCanvas()], ax: 14, ay: 17, col: null, flat: true };
  },
  // the same hatch, open: lid stood up at the back (underside showing), ladder down into the dark.
  // Same anchor as floor_hatch; the lid rises 10px into the tile behind it.
  floor_hatch_open(o) {
    const oy = 10, W = 28, H = 23 + oy, pc = new Pix(W, H), w = K_WOOD, s = STEEL;
    // lid, upright: planks, a top and bottom batten; the hasp tongue now points up
    pc.rect(4, 2, 20, 10, w.b); pc.hline(4, 23, 2, w.l); pc.vline(23, 3, 11, w.d);
    for (const x of [8, 13, 18]) pc.vline(x, 3, 11, w.d);
    for (const y of [3, 9]) { pc.hline(4, 23, y, w.l); pc.hline(4, 23, y + 1, w.d); }
    pc.rect(13, 0, 2, 3, s.l); pc.set(14, 1, s.d);
    for (const x of [6, 20]) { pc.rect(x, 8, 2, 4, s.l); pc.set(x + 1, 10, s.b); }
    // frame + the hole: a lit lip on the far wall, then dark; ladder rungs fading out
    k_hatchFrame(pc, 1, 1 + oy);
    pc.rect(3, 3 + oy, 22, 12, SHAFT[3]); pc.hline(3, 24, 3 + oy, SHAFT[0]); pc.hline(3, 24, 4 + oy, SHAFT[1]);
    const rung = [s.l, s.b, s.d, SHAFT[1]];
    for (let k = 0; k < 4; k++) {
      const y = 5 + oy + k * 3;
      pc.vline(9, y - 1, y + 1, rung[k]); pc.vline(18, y - 1, y + 1, rung[k]);
      pc.hline(10, 17, y, rung[k]);
    }
    for (const x of [6, 20]) pc.rect(x, 1 + oy, 2, 2, s.l);       // hinge knuckles on the back edge
    pc.rect(13, 13 + oy, 2, 4, s.d);                               // hasp staple on the front edge
    k_padlock(pc, 12, 18 + oy, true);
    pc.outline('#2e2a40');
    return { frames: [pc.toCanvas()], ax: 14, ay: 17 + oy, col: null, flat: true };
  },

  // big steel vat of K-7, bubbling (2x2 tiles; collider = the base, walk behind it).
  // drained: empty and still, a dried orange crust ring where the liquid stood.
  k7_vat(o) {
    const dry = !!o.drained;
    const W = 36, H = 44, cx = 18, base = 41, rx = 15, rimY = 9, bot = 31, N = dry ? 1 : 6, frames = [], s = STEEL;
    const bubbles = [[-7, 1, 0], [1, 0, 2], [7, 2, 4], [-2, 2, 3]];   // dx, dy, phase
    const inside = (x, y) => {
      const nx = (x + 0.5 - cx) / rx;
      return Math.abs(nx) <= 1 && y >= rimY && y <= bot + 4.5 * Math.sqrt(1 - nx * nx);
    };
    for (let f = 0; f < N; f++) {
      const pc = new Pix(W, H);
      for (const x of [5, 28]) { pc.rect(x, bot, 3, base - bot, s.d); pc.vline(x, bot, base - 1, s.b); pc.hline(x - 1, x + 3, base - 1, s.dd); }
      pc.shape(cx - rx, rimY, cx + rx, bot + 5, inside, s, { sd: [3, 0], rim: true, sdown: 2 });
      for (const hy of [16, 27]) for (let x = cx - rx; x < cx + rx; x++) {   // hoops, curved round the body
        const nx = (x + 0.5 - cx) / rx, y = hy + Math.round(4.5 * Math.sqrt(Math.max(0, 1 - nx * nx)));
        pc.set(x, y - 1, nx > 0.75 ? s.b : s.l); pc.set(x, y, nx > 0.75 ? s.dd : s.d);
      }
      // rim, dark inside wall, then the liquid a step lower
      pc.ellipse(cx, rimY, rx + 0.5, 5, s.l);
      pc.ellipse(cx, rimY, rx - 1.5, 3.6, s.dd);
      if (dry) { // empty steel floor inside a ring of dried crust
        pc.ellipseFn(cx, rimY + 1, rx - 2.5, 2.8, (x, y, nx, ny, d) => d > 0.55 ? (ny < 0 ? '#c8742e' : '#a85a26') : s.d);
        for (const [x, y] of [[cx - 4, rimY + 1], [cx + 5, rimY + 2], [cx + 1, rimY]]) pc.set(x, y, '#a85a26');
      } else pc.ellipseFn(cx, rimY + 1, rx - 2.5, 2.8, (x, y, nx, ny) => ny < -0.45 ? K7.l : nx > 0.6 ? K7.d : K7.b);
      if (!dry) for (const [dx, dy, ph] of bubbles) {
        const x = cx + dx, y = rimY + dy, st = (f + ph) % N;
        if (st === 0) pc.set(x, y, K7.l);
        else if (st === 1) { pc.hline(x, x + 1, y - 1, K7_FOAM); pc.hline(x, x + 1, y, K7.l); }
        else if (st === 2) { pc.hline(x - 1, x + 1, y - 1, K7_FOAM); pc.set(x, y - 2, K7_FOAM); pc.set(x - 1, y, K7.l); pc.set(x + 1, y, K7.l); pc.set(x, y, K7.b); }
        else if (st === 3) { pc.set(x - 2, y - 1, K7_FOAM); pc.set(x + 2, y - 1, K7_FOAM); pc.set(x, y - 2, K7_FOAM); pc.set(x - 1, y, K7.l); pc.set(x + 1, y, K7.l); }
        else if (st === 4) { pc.set(x - 2, y, K7.l); pc.set(x + 2, y, K7.l); }
      }
      // an orange drip down the side, the K-7 plate, a gauge, and the drain valve
      if (!dry) { pc.vline(8, 13, 19, K7.b); pc.vline(9, 13, 15, K7.b); pc.set(8, 20, K7.l); pc.set(8, 13, K7.l); }
      pc.rect(12, 18, 13, 7, '#f6f4ee'); pc.hline(12, 24, 24, '#c8c6d0'); pc.vline(24, 18, 24, '#c8c6d0');
      t3(pc, 'K-7', 13, 19, '#d8621a');
      pc.ellipse(28.5, 20.5, 3, 3, s.dd); pc.ellipse(28.5, 20.5, 2, 2, '#f6f4ee'); pc.set(28, 20, '#d84a3a'); pc.set(29, 19, '#d84a3a');
      pc.rect(17, 31, 3, 4, s.b); pc.vline(19, 31, 34, s.d);
      pc.hline(15, 21, 30, '#d84a3a'); pc.set(18, 29, '#d84a3a'); pc.set(18, 31, '#a8302a');
      frames.push(done(pc, [cx, base, 16, 2.5]));
    }
    return { frames, fps: dry ? 0 : 6, ax: cx, ay: base, col: [-15, -12, 30, 13] };
  },

  // steel drum of ZESTY (K): orange label stencilled (K) (1x1)
  k7_drum(o) {
    const W = 17, H = 21, cx = 8, base = 19, pc = new Pix(W, H), s = tone('#8e98ae', 0.3, 0.35);
    pc.pgon([[1, 4], [16, 4], [16, 19], [1, 19]], s, { sd: [2, 0], rim: true });
    for (const y of [7, 17]) { pc.hline(2, 14, y, s.l); pc.hline(1, 15, y + 1, s.d); }
    // label band
    pc.rect(1, 10, 15, 6, K7.b); pc.hline(1, 15, 10, K7.l); pc.vline(14, 11, 15, K7.d); pc.vline(15, 10, 15, K7.dd);
    t3(pc, '(K)', 4, 11, '#3a1e14');
    const lid = tone(mix('#8e98ae', '#c8ccd8', 0.45), 0.3, 0.3);
    pc.blob(8.5, 4.5, 7.5, 2.4, lid, { flat: true });
    pc.hline(3, 13, 2, lid.l); pc.rect(4, 4, 2, 1, lid.d); pc.rect(11, 3, 2, 1, lid.d);
    pc.set(13, 5, K7.b);                                           // a little orange spill on the rim
    return { frames: [done(pc, [cx, base, 7, 1.5])], ax: cx, ay: base, col: [-7, -5, 15, 6] };
  },

  // big seasoning tumbler: a drum on two steel posts, a hopper of K-7 on top, dusted
  // krisps dribbling out of a chute into a tray. Animated (drum turns, dust puffs). 3x2 tiles.
  // burst: stopped, the drum split along a seam, K-7 splattered over it and the floor.
  seasoning_tumbler(o) {
    const bust = !!o.burst;
    const HR = 6, W = 54, H = 46 + HR, cx = 27, base = 43 + HR, N = bust ? 1 : 8, frames = [], s = STEEL;
    const dx0 = 10, dx1 = 43, cy = 26 + HR, ry = 8;
    for (let f = 0; f < N; f++) {
      const pc = new Pix(W, H);
      // two steel posts carry the axle; a rail joins their feet
      for (const ax of [7, 46]) {
        pc.rect(ax - 2, cy, 4, base - 2 - cy, s.b); pc.vline(ax - 2, cy, base - 3, s.l); pc.vline(ax + 1, cy, base - 3, s.d);
        pc.rect(ax - 5, base - 3, 10, 2, s.d); pc.hline(ax - 5, ax + 4, base - 3, s.b);
      }
      pc.hline(12, 41, base - 6, s.d); pc.hline(12, 41, base - 7, s.b);
      // the drum: lit top, shaded belly, end flanges
      for (let y = cy - ry; y <= cy + ry; y++) {
        const k = (y + 0.5 - cy) / ry;
        pc.hline(dx0, dx1, y, k < -0.55 ? s.l : k > 0.55 ? s.d : s.b);
      }
      pc.clear(dx0, cy - ry); pc.clear(dx1, cy - ry); pc.clear(dx0, cy + ry); pc.clear(dx1, cy + ry);
      // ribs turning (8 ribs, the loop turns 45 degrees)
      for (let r = 0; r < 8; r++) {
        const a = (r + f / N) * TAU / 8, c = Math.cos(a);
        if (c < 0.25) continue;
        const y = Math.round(cy - ry * Math.sin(a));
        if (y <= cy - ry + 1 || y >= cy + ry - 1) continue;
        pc.hline(dx0 + 3, dx1 - 3, y, s.dd); pc.hline(dx0 + 3, dx1 - 3, y + 1, y < cy ? s.l : s.b);
      }
      for (const x of [dx0, dx0 + 1, dx1 - 1, dx1]) pc.vline(x, cy - ry, cy + ry, x === dx0 ? s.l : s.d);
      pc.vline(dx0 + 2, cy - ry + 1, cy + ry - 1, s.dd); pc.vline(dx1 - 2, cy - ry + 1, cy + ry - 1, s.dd);
      for (const ax of [7, 46]) { pc.ellipse(ax - 0.5, cy + 0.5, 3, 3, s.d); pc.ellipse(ax - 0.5, cy + 0.5, 2, 2, s.l); pc.set(ax - 1, cy, s.dd); }
      // orange dust caked on the lower drum (static specks)
      for (const [x, y] of [[16, 5], [24, 6], [31, 5], [37, 6], [20, 7], [34, 7]]) pc.set(x, cy + y - 1, K7.b);
      // hopper with a heap of K-7 in the mouth
      const ht = HR + 2;
      pc.pgon([[9, ht + 2], [27, ht + 2], [21, ht + 11], [15, ht + 11]], s, { sd: [1, 1], rim: true });
      pc.rect(15, ht + 11, 6, cy - ry - ht - 11, s.b); pc.vline(20, ht + 11, cy - ry - 1, s.d);
      pc.ellipse(18, ht + 2, 9, 2.2, s.dd);
      pc.ellipseFn(18, ht + 2.4, 7.5, 1.6, (x, y, nx, ny) => ny < 0 ? K7.l : K7.b);
      pc.hline(13, 23, ht + 5, K7.b); pc.hline(14, 22, ht + 6, K7.d);
      korvacLogo(pc, 16, ht + 7, KV.yel.b, '#b8301c');
      // outlet chute + tray of dusted krisps at the front
      pc.pgon([[30, cy + ry], [37, cy + ry], [36, cy + ry + 4], [31, cy + ry + 4]], s, { sd: [1, 0] });
      pc.box(27, base - 5, 14, 5, s, { top: false }); pc.hline(27, 40, base - 5, s.l);
      for (let x = 28; x < 40; x++) { const hgt = 2 - Math.round(Math.abs(x - 33.5) / 4); for (let y = 0; y < hgt; y++) pc.set(x, base - 6 - y, (x + y) % 3 ? '#e8b04a' : K7.b); }
      if (bust) {
        // split seam: widest in the middle, ragged lips peeled out, K-7 heaped in the gap
        for (let x = 13; x <= 40; x++) {
          const k = Math.sin(Math.PI * (x - 12) / 29), up = Math.round(1.6 * k + (hash2(x, 1, 91) < 0.35 ? 1 : 0)), dn = Math.round(1.2 * k);
          const y0 = cy - 1 - up, y1 = cy + dn;
          pc.set(x, y0 - 1, s.l); pc.vline(x, y0, y1, '#2a2236'); pc.set(x, y1 + 1, s.dd);
          if (y1 - y0 >= 2) pc.vline(x, y1 - Math.min(2, y1 - y0 - 1), y1, (x + y1) % 3 ? K7.b : K7.l);
        }
        for (const [x, n] of [[19, 4], [26, 6], [33, 3]]) { pc.vline(x, cy + 2, cy + 1 + n, K7.b); pc.set(x, cy + 2 + n, K7.l); } // powder pouring out
        // splats over the drum, hopper and posts
        for (const [x, y] of [[15, cy - 6], [31, cy - 6], [22, cy - 4], [37, cy - 3], [14, cy + 4], [39, cy + 5], [6, cy + 5], [46, cy + 7], [12, ht + 6]]) {
          pc.rect(x, y, 2, 2, K7.b); pc.set(x, y, K7.l);
        }
      } else pc.set(33 + (f & 1), cy + ry + 5 + (f % 4 < 2 ? 0 : 1), '#e8b04a');   // one krisp mid-drop
      const body = done(pc, [cx, base, 25, 2]);
      if (bust) { // powder on the floor round the base, under the machine (no outline)
        const fl = new Pix(W, H);
        for (const [x, y, rx2, ry2] of [[10, base, 5, 1.6], [24, base + 1, 4, 1.2], [44, base, 5.5, 1.7], [33, base + 1.5, 3, 1], [3, base - 1, 2, 1]]) {
          fl.ellipse(x, y, rx2, ry2, K7.b); fl.hline(Math.round(x - rx2 / 2), Math.round(x), Math.round(y - ry2 / 2), K7.l);
        }
        for (const [x, y] of [[17, base + 2], [37, base + 2], [50, base - 1], [1, base + 1]]) fl.set(x, y, K7.b);
        const c = makeCanvas(W, H), g = c.getContext('2d');
        g.drawImage(fl.toCanvas(), 0, 0); g.drawImage(body, 0, 0);
        frames.push(c);
        continue;
      }
      // dust puffs (no outline): off the hopper mouth and the drum's end seams
      const dust = new Pix(W, H);
      for (let i = 0; i < 6; i++) {
        const st = (f + i * 3) % N, x0 = [11, 15, 19, 23, 26, 13][i], y0 = ht + 1;
        if (st < 5) dust.set(x0 + (i & 1 ? -(st >> 1) : st >> 1), y0 - st, st < 3 ? K7.l : K7_FOAM);
      }
      for (const [x, dir] of [[dx0 - 1, -1], [dx1 + 1, 1]]) {
        const st = (f + (dir > 0 ? 4 : 0)) % N;
        if (st < 3) { dust.set(x + dir * st, cy + 3 - st, K7.l); if (st) dust.set(x + dir * (st - 1), cy + 5 - st, K7_FOAM); }
      }
      const c = makeCanvas(W, H), g = c.getContext('2d');
      g.drawImage(body, 0, 0); g.drawImage(dust.toCanvas(), 0, 0);
      frames.push(c);
    }
    return { frames, fps: bust ? 0 : 8, ax: cx, ay: base, col: [-24, -10, 48, 11] };
  },

  // freight lift: tread-plate platform with a hazard-striped edge, mesh cage at the back,
  // folding gate pulled aside, call box on the post. Flat (walk on), 2x2 tiles.
  goods_lift(o) {
    const W = 34, H = 35, ay = 34, frames = [], s = STEEL;
    for (let f = 0; f < 2; f++) {
      const pc = new Pix(W, H);
      // back cage: posts, top rail, mesh over the dark shaft
      pc.rect(3, 4, 28, 11, SHAFT[2]);
      for (let y = 4; y <= 14; y++) for (let x = 3; x <= 30; x++) if (((x + y) & 3) === 0 || ((x - y) & 3) === 0) pc.set(x, y, (x + y) & 4 ? s.b : s.d);
      pc.rect(1, 2, 32, 2, s.l); pc.hline(1, 32, 3, s.b);
      for (const x of [1, 31]) { pc.rect(x, 2, 2, 14, s.b); pc.vline(x, 2, 15, s.l); }
      pc.rect(3, 13, 28, 2, s.b); pc.hline(3, 30, 14, s.d);
      // platform: tread plate inside a hazard-striped edge
      pc.rect(1, 16, 32, 17, s.b);
      for (let y = 17; y < 31; y += 2) for (let x = 4 + ((y >> 1) & 1) * 2; x < 30; x += 4) { pc.set(x, y, s.l); pc.set(x + 1, y, s.d); }
      for (let y = 16; y <= 32; y++) for (let x = 1; x <= 32; x++) {
        if (x > 3 && x < 30 && y < 30) continue;
        pc.set(x, y, ((x + y) >> 2) & 1 ? HAZ_K : HAZ_Y);
      }
      pc.hline(1, 32, 16, s.d);
      // folding gate, pulled open and bunched against the left post
      pc.rect(1, 16, 6, 17, s.dd);
      for (const x of [1, 3, 5]) { pc.vline(x, 17, 31, s.l); pc.vline(x + 1, 17, 31, s.d); }
      pc.rect(1, 16, 6, 1, s.b); pc.rect(1, 32, 6, 1, s.d);
      // call box on the right post
      pc.rect(26, 5, 5, 7, HAZ_Y); pc.hline(26, 30, 5, '#fff0a8'); pc.vline(30, 6, 11, '#c89a20');
      pc.set(28, 7, f ? '#ff6a4a' : '#8a2a2a'); pc.set(28, 9, '#4ac06a');
      pc.outline(INK);
      frames.push(pc.toCanvas());
    }
    return { frames, fps: 1.5, ax: 17, ay, col: null, flat: true };
  },

  // tasting booth: little lab table with a TASTE header, paper cups, opened sample bags (2x1)
  tasting_booth(o) {
    const W = 38, H = 33, cx = 19, base = 31, pc = new Pix(W, H), wt = K_LAB, r = KV.red, s = STEEL;
    // back partition with the header
    for (const x of [2, 34]) { pc.rect(x, 1, 2, 22, s.b); pc.vline(x, 1, 22, s.l); }
    pc.rect(4, 2, 30, 13, wt.b); pc.vline(33, 2, 14, wt.d);
    pc.rect(4, 2, 30, 7, r.b); pc.hline(4, 33, 2, r.l); pc.hline(4, 33, 8, r.d);
    t3(pc, 'TASTE', 19 - Math.round(t3w('TASTE') / 2), 3, KV.cream);
    korvacLogo(pc, 6, 9, KV.yel.b, '#b8301c');
    // table: white top, steel edge and legs
    pc.rect(1, 15, 36, 6, wt.b); pc.hline(1, 36, 15, wt.l); pc.hline(1, 36, 20, wt.d);
    pc.rect(1, 21, 36, 2, s.b); pc.hline(1, 36, 22, s.d);
    for (const x of [3, 33]) { pc.rect(x, 23, 2, base - 23, s.d); pc.vline(x, 23, base - 1, s.b); }
    pc.hline(5, 32, 27, s.d);
    // paper cups with K-7-orange samples
    for (const [x, y] of [[5, 14], [9, 16], [30, 15]]) { pc.rect(x, y, 3, 4, '#ffffff'); pc.hline(x, x + 2, y, K7.b); pc.vline(x + 2, y + 1, y + 3, '#d0d0dc'); }
    // an opened bag standing up, one tipped over with krisps spilling
    pc.rect(15, 11, 6, 8, r.b); pc.hline(15, 20, 15, KV.yel.b); pc.vline(20, 11, 18, r.d);
    pc.set(15, 10, r.l); pc.set(17, 10, r.l); pc.set(19, 10, r.l); pc.hline(16, 19, 11, '#e8b04a'); pc.set(17, 11, K7.b);
    pc.rect(22, 16, 6, 4, r.b); pc.vline(22, 16, 19, KV.yel.b); pc.hline(23, 27, 19, r.d);
    for (const [x, y] of [[28, 17], [29, 19], [31, 18], [33, 19]]) pc.set(x, y, '#e8b04a');
    pc.set(30, 18, K7.b);
    return { frames: [done(pc, [cx, base, 18, 2])], ax: cx, ay: base, col: [-17, -9, 34, 10] };
  },

  // steel coat rack hung with white paper hats (the volunteers' uniform). 1x2 tiles.
  paper_hat_rack(o) {
    const W = 26, H = 40, cx = 13, base = 38, pc = new Pix(W, H), s = STEEL;
    // folded paper hat (same as the taste testers wear), centred on x, cuff bottom on row y
    const hat = (x, y) => pc.ascii([
      '...AAa...',
      '..AAkAa..',
      '.AAAAAAa.',
      'cccccccCC',
      'cccccccCC',
    ], { A: '#fffdf4', a: '#d8d4e4', k: KV.red.b, c: '#e4e0ec', C: '#b8b4c8' }, x - 4, y - 4);
    // foot, pole, peg arms angled up
    pc.hline(cx - 6, cx + 5, base - 1, s.d); pc.hline(cx - 5, cx + 4, base - 2, s.b); pc.set(cx - 6, base - 2, s.l); pc.set(cx + 5, base - 2, s.l);
    pc.rect(cx - 1, 6, 2, base - 8, s.b); pc.vline(cx - 1, 6, base - 3, s.l);
    for (const [y, d] of [[13, -1], [15, 1], [23, 1]]) pc.line(cx + (d < 0 ? -2 : 1), y, cx + d * 7, y - 3, s.b);
    // a white lab coat on the lower-left hook
    pc.pgon([[cx - 6, 18], [cx - 2, 18], [cx - 1, 33], [cx - 9, 33], [cx - 8, 21]], K_LAB, { sd: [1, 0] });
    pc.vline(cx - 4, 20, 32, K_LAB.d); pc.set(cx - 5, 19, '#b8b4c8'); pc.set(cx - 3, 19, '#b8b4c8'); pc.set(cx - 3, 24, KV.red.b);
    hat(cx, 6);                                       // one on top of the pole
    hat(cx - 7, 11); hat(cx + 7, 13);
    hat(cx + 7, 21);
    return { frames: [done(pc, [cx, base, 7, 1.5])], ax: cx, ay: base, col: [-5, -4, 10, 5] };
  },
});

BUILD.cattail = BUILD.reeds;
BUILD.streetlight = () => BUILD.lamp({ lit: true });

export const PROP_NAMES = Object.keys(BUILD);
export { BUILD };
