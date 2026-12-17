// Psychedelic battle backgrounds (EarthBound-style).
// Each background = two layers. A layer is a small procedurally generated tile of
// palette INDICES; palette cycling is free because we pre-render one tile canvas per
// cycle step. Every frame a layer is pattern-filled (scrolling) into an offscreen
// canvas and then copied to the screen row by row with per-scanline sine offsets:
// horizontal wave, interlaced odd/even rows (opposite directions) and vertical wobble.
// Intensity (0..1) scales amplitude/speed: gentle for trash mobs, strobing for bosses.
//
//   const bg = makeBattleBG('park', { intensity: 0.3 });
//   bg.update(dt); bg.draw(g, 0, 0, W, H);
import { makeCanvas } from '../core/gfx.js';

const TAU = Math.PI * 2;
const hex = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];

// ---------------------------------------------------------------- tile generators
// gen(x, y, S) -> integer (taken modulo the palette length). Tiles must wrap seamlessly.
const torus = (a, c, S) => { const d = Math.abs(a - c); return Math.min(d, S - d); };
const GEN = {
  rings: (k = 4) => (x, y, S) => Math.floor(Math.hypot(torus(x, S / 2, S), torus(y, S / 2, S)) / k),
  diamonds: (k = 4) => (x, y, S) => Math.floor((torus(x, S / 2, S) + torus(y, S / 2, S)) / k),
  diag: (k = 4) => (x, y, S) => Math.floor(((x + y) % S) / k),
  antidiag: (k = 4) => (x, y, S) => Math.floor(((x - y + S) % S) / k),
  checker: (k = 8) => (x, y) => (Math.floor(x / k) + Math.floor(y / k)) % 2 * 2 + (Math.floor(x / k / 2) + Math.floor(y / k / 2)) % 2,
  plaid: (k = 8) => (x, y) => Math.floor(x / k) + Math.floor(y / k) * 3,
  waves: (k = 4, a = 5) => (x, y, S) => Math.floor(((y + Math.sin(x / S * TAU * 2) * a + S * 4) % S) / k),
  spiral: (arms = 3, k = 5) => (x, y, S) => {
    const dx = x - S / 2 + 0.5, dy = y - S / 2 + 0.5;
    const a = (Math.atan2(dy, dx) / TAU + 1) * arms;
    return Math.floor(a * 2 + Math.hypot(dx, dy) / k);
  },
  dots: (k = 8) => (x, y) => {
    const cx = x % k - k / 2 + 0.5, cy = y % k - k / 2 + 0.5;
    const r = Math.hypot(cx, cy);
    return r < k * 0.28 ? 3 : r < k * 0.4 ? 2 : (Math.floor(x / k) + Math.floor(y / k)) % 2;
  },
  bricks: (k = 8) => (x, y) => {
    const row = Math.floor(y / k), off = row % 2 ? k : 0;
    const bx = Math.floor((x + off) / (k * 2));
    const edge = y % k === 0 || (x + off) % (k * 2) === 0;
    return edge ? 0 : 1 + (bx + row) % 3;
  },
  roots: () => (x, y, S) => {
    const v = Math.sin(x / S * TAU * 2 + Math.sin(y / S * TAU) * 2) + Math.sin(y / S * TAU * 3 + Math.cos(x / S * TAU) * 1.5);
    return Math.floor((v + 2) * 2.2);
  },
  grid: (k = 8) => (x, y) => (x % k === 0 || y % k === 0) ? 0 : 1 + Math.floor((x % k + y % k) / (k * 0.7)),
  zigzag: (k = 4) => (x, y, S) => Math.floor(((y + Math.abs((x % 16) - 8) + S) % S) / k),
};

// ---------------------------------------------------------------- themes
// Layer: { gen, S, pal:[hex], cycle (steps/sec), scroll:[px/s x, y], amp, freq, speed,
//          interlace, vamp, vfreq, vspeed, alpha }
const THEMES = {
  park: [
    { gen: GEN.rings(4), S: 64, pal: ['#2f7a42', '#46a04c', '#72c65c', '#a8e27a', '#e6f28a', '#a8e27a', '#72c65c', '#46a04c'], cycle: 5, scroll: [6, 3], amp: 6, freq: 0.06, speed: 1.6, vamp: 2, vfreq: 0.05, vspeed: 1.1 },
    { gen: GEN.diag(4), S: 32, pal: ['#1e6a6a', '#34a0a0', '#6ad4c8', '#fff09a'], cycle: 3, scroll: [-10, 0], amp: 10, freq: 0.04, speed: 2.2, interlace: true, alpha: 0.42 },
  ],
  suburb: [
    { gen: GEN.diamonds(3), S: 48, pal: ['#ec7aa8', '#ffb4cc', '#fde0e6', '#fbeec8', '#f8b860', '#ffb4cc'], cycle: 4, scroll: [0, 8], amp: 7, freq: 0.05, speed: 1.4, vamp: 3, vfreq: 0.04, vspeed: 1.3 },
    { gen: GEN.waves(4, 6), S: 64, pal: ['#a878d8', '#7a98ee', '#b8ccff', '#dcf6e4'], cycle: 3, scroll: [12, 0], amp: 8, freq: 0.07, speed: 2, interlace: true, alpha: 0.4 },
  ],
  city: [
    { gen: GEN.plaid(8), S: 48, pal: ['#4a2a6e', '#7a4aa8', '#e88838', '#a878d8', '#2a3a8a', '#f8b860', '#7a4aa8', '#b8582a', '#4a64c8'], cycle: 3, scroll: [10, -6], amp: 8, freq: 0.045, speed: 1.8, vamp: 2, vfreq: 0.06, vspeed: 1.6 },
    { gen: GEN.zigzag(4), S: 32, pal: ['#2a2848', '#f2d24a', '#e8484e', '#4a64c8'], cycle: 4, scroll: [0, 14], amp: 12, freq: 0.03, speed: 2.4, interlace: true, alpha: 0.35 },
  ],
  construction: [
    { gen: GEN.diag(6), S: 48, pal: ['#f2d24a', '#f2d24a', '#3a2e10', '#3a2e10', '#e88838', '#3a2e10'], cycle: 4, scroll: [16, 0], amp: 5, freq: 0.05, speed: 1.6, vamp: 3, vfreq: 0.05, vspeed: 2 },
    { gen: GEN.diamonds(4), S: 64, pal: ['#b8582a', '#e88838', '#f8b860', '#fff09a', '#f8b860', '#e88838'], cycle: 5, scroll: [-6, 6], amp: 9, freq: 0.06, speed: 2.4, interlace: true, alpha: 0.45 },
  ],
  office: [
    { gen: GEN.grid(8), S: 32, pal: ['#5c5a78', '#8a88a6', '#b4b2c8', '#dcdae6', '#b8ccff'], cycle: 2, scroll: [8, 4], amp: 5, freq: 0.05, speed: 1.2, vamp: 2, vfreq: 0.05, vspeed: 0.9 },
    { gen: GEN.waves(3, 4), S: 48, pal: ['#1e6a6a', '#34a0a0', '#6ad4c8', '#e6f6ff', '#6ad4c8', '#34a0a0'], cycle: 4, scroll: [0, -10], amp: 10, freq: 0.05, speed: 2, interlace: true, alpha: 0.4 },
  ],
  underground: [
    { gen: GEN.roots(), S: 64, pal: ['#0c1a1e', '#12323a', '#1e6a6a', '#34a0a0', '#6ad4c8', '#c4ffd8', '#6ad4c8', '#1e6a6a', '#12323a'], cycle: 4, scroll: [3, 5], amp: 7, freq: 0.04, speed: 1.2, vamp: 4, vfreq: 0.03, vspeed: 0.9 },
    { gen: GEN.dots(8), S: 32, pal: ['#0e0c1c', '#1c1a34', '#9adc6e', '#f2ffb0'], cycle: 2, scroll: [-5, -8], amp: 9, freq: 0.06, speed: 1.6, interlace: true, alpha: 0.35 },
  ],
  // Lumen's Synergy Signal: corporate teal/blue broadcast rings with a cold strobe
  synergy: [
    { gen: GEN.rings(3), S: 64, pal: ['#0e2a4a', '#1a4a7a', '#2a7ab8', '#6ad4e8', '#e6f6ff', '#6ad4e8', '#2a7ab8', '#1a4a7a'], cycle: 7, scroll: [0, 0], amp: 8, freq: 0.05, speed: 2.4, vamp: 3, vfreq: 0.06, vspeed: 2 },
    { gen: GEN.grid(8), S: 32, pal: ['#0e0c1c', '#2a3a8a', '#b8ccff', '#2a3a8a'], cycle: 4, scroll: [14, 6], amp: 12, freq: 0.04, speed: 3, interlace: true, alpha: 0.35 },
  ],
  boss: [
    { gen: GEN.spiral(3, 4), S: 64, pal: ['#4a0a2a', '#9c2c3c', '#d84850', '#f07a6a', '#f8b860', '#d84850', '#9c2c3c', '#4a2a6e'], cycle: 8, scroll: [0, 0], amp: 10, freq: 0.05, speed: 3, vamp: 4, vfreq: 0.07, vspeed: 2.4 },
    { gen: GEN.checker(8), S: 32, pal: ['#1a1030', '#7a4aa8', '#ec7aa8', '#2a1a4a'], cycle: 5, scroll: [20, 10], amp: 14, freq: 0.05, speed: 3.4, interlace: true, alpha: 0.38 },
  ],
  final: [
    { gen: GEN.rings(3), S: 64, pal: ['#e8484e', '#f8b860', '#f2d24a', '#9bdc6e', '#6ad4c8', '#7a98ee', '#a878d8', '#ec7aa8', '#fffdf4', '#1a1224'], cycle: 9, scroll: [0, 0], amp: 12, freq: 0.04, speed: 2.6, vamp: 5, vfreq: 0.05, vspeed: 1.8 },
    { gen: GEN.spiral(5, 6), S: 64, pal: ['#0e0c1c', '#2a2848', '#fffdf4', '#6ad4c8', '#2a2848'], cycle: 6, scroll: [0, 0], amp: 16, freq: 0.035, speed: 3.6, interlace: true, alpha: 0.4 },
  ],
};
export const BG_THEMES = Object.keys(THEMES);

// ---------------------------------------------------------------- layer
const tileCache = new Map();
function cycleTiles(L, key) {
  if (tileCache.has(key)) return tileCache.get(key);
  const S = L.S, n = L.pal.length, rgb = L.pal.map(hex);
  const idx = new Uint8Array(S * S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const v = L.gen(x, y, S);
    idx[y * S + x] = ((v % n) + n) % n;
  }
  const tiles = [];
  for (let c = 0; c < n; c++) {
    const cv = makeCanvas(S, S), g = cv.getContext('2d');
    const im = g.createImageData(S, S);
    for (let i = 0; i < S * S; i++) {
      const [r, gg, b] = rgb[(idx[i] + c) % n];
      im.data[i * 4] = r; im.data[i * 4 + 1] = gg; im.data[i * 4 + 2] = b; im.data[i * 4 + 3] = 255;
    }
    g.putImageData(im, 0, 0);
    tiles.push(cv);
  }
  tileCache.set(key, tiles);
  return tiles;
}

class Layer {
  constructor(def, key, I) {
    this.d = def; this.I = I;
    this.tiles = cycleTiles(def, key);
    this.patterns = null;
    this.buf = null; this.bg = null;
    this.margin = 0; this.vmargin = 0;
  }
  ensure(w, h) {
    const d = this.d, I = this.I;
    this.amp = (d.amp || 0) * (0.45 + I * 1.1);
    this.vamp = (d.vamp || 0) * (0.4 + I * 1.2);
    const M = Math.ceil(this.amp) + 2, V = Math.ceil(this.vamp) + 2;
    if (!this.buf || this.buf.width !== w + 2 * M || this.buf.height !== h + 2 * V) {
      this.margin = M; this.vmargin = V;
      this.buf = makeCanvas(w + 2 * M, h + 2 * V);
      this.bg = this.buf.getContext('2d');
      this.patterns = this.tiles.map(t => this.bg.createPattern(t, 'repeat'));
    }
  }
  draw(g, x0, y0, w, h, t) {
    this.ensure(w, h);
    const d = this.d, I = this.I, S = d.S;
    const bg = this.bg, M = this.margin, V = this.vmargin;
    const step = Math.floor(t * (d.cycle || 0) * (0.7 + I * 0.8)) % this.tiles.length;
    const sx = ((t * (d.scroll?.[0] || 0)) % S + S) % S, sy = ((t * (d.scroll?.[1] || 0)) % S + S) % S;
    bg.save();
    bg.translate(Math.round(sx) - S, Math.round(sy) - S);
    bg.fillStyle = this.patterns[step];
    bg.fillRect(0, 0, this.buf.width + S * 2, this.buf.height + S * 2);
    bg.restore();
    const sp = (d.speed || 1) * (0.6 + I * 1.4), vsp = (d.vspeed || 1) * (0.6 + I * 1.2);
    const fr = d.freq || 0.05, vfr = d.vfreq || 0.05;
    const prevA = g.globalAlpha;
    if (d.alpha) g.globalAlpha = prevA * d.alpha;
    for (let y = 0; y < h; y++) {
      let dx = Math.sin(y * fr + t * sp) * this.amp;
      if (d.interlace && (y & 1)) dx = -dx;
      const syy = Math.round(y + V + Math.sin(y * vfr + t * vsp) * this.vamp);
      g.drawImage(this.buf, Math.round(M - dx), syy, w, 1, x0, y0 + y, w, 1);
    }
    g.globalAlpha = prevA;
  }
}

// ---------------------------------------------------------------- public
// opts: { intensity 0..1, strobe bool }
export function makeBattleBG(theme = 'park', opts = {}) {
  const defs = THEMES[theme] || THEMES.park;
  const I = Math.max(0, Math.min(1, opts.intensity ?? 0.3));
  const strobe = opts.strobe ?? (theme === 'boss' || theme === 'final' || theme === 'synergy');
  const layers = defs.map((d, i) => new Layer(d, theme + ':' + i, I));
  return {
    theme, t: 0, intensity: I,
    update(dt) { this.t += dt; },
    // change threat level on the fly (e.g. the final boss calming down)
    setIntensity(v) { this.intensity = Math.max(0, Math.min(1, v)); for (const L of layers) L.I = this.intensity; },
    draw(g, x = 0, y = 0, w, h) {
      g.save();
      g.globalAlpha = 1;
      for (const L of layers) L.draw(g, x, y, w, h, this.t);
      if (strobe) {
        const J = this.intensity;
        const p = Math.pow(Math.max(0, Math.sin(this.t * (2.2 + J * 2))), 10);
        if (p > 0.02 && J > 0.3) { g.globalAlpha = p * 0.22 * (0.5 + J); g.fillStyle = theme === 'final' ? '#fffdf4' : theme === 'synergy' ? '#b8f0ff' : '#ff90a0'; g.fillRect(x, y, w, h); }
      }
      // soft vignette band at top/bottom keeps UI readable
      g.globalAlpha = 0.18; g.fillStyle = '#0e0c1c';
      g.fillRect(x, y, w, 3); g.fillRect(x, y + h - 3, w, 3);
      g.restore();
    },
  };
}
