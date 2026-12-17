import { Pix, tone, done, flipC, text, rgbaOf, canopy, pal, M, LEAF, BARK, INK, TS } from './props.js';
import { mix } from '../core/gfx.js';
import { RNG, hash2 } from '../core/rng.js';
export function install(BUILD) {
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
}
const V_HANDLE = tone('#5a5a70', 0.3, 0.45);
