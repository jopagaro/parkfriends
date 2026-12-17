import { Pix, tone, done, flipC, text, rgbaOf, canopy, pal, M, LEAF, BARK, INK, TS } from './props.js';
import { mix } from '../core/gfx.js';
import { RNG, hash2 } from '../core/rng.js';
export function install(BUILD) {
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
}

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
