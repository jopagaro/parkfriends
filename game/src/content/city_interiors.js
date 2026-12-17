// Downtown Bellwether — interiors (city interiors agent).
//   city_cafe        The Daily Grind (café, shop city_cafe)              exit -> city:fromCafe
//   city_store       Gus's Corner Store (shop city_store)                exit -> city:fromStore
//   city_hospital    Bellwether General (paid healing, gift shop)        exit -> city:fromHospital
//   city_thrift      Second Chances Thrift (gear shop city_thrift)       exit -> city:fromThrift
//   city_apt         The Margot (lobby + units 2A / 2B)                  exit -> city:fromApt
//   city_laundromat  Suds & Duds                                         exit -> city:fromLaundromat
// Every map gets spawn 'entrance' from room(). city.js imports this file.
// Dialogue follows the city story stage (stage() in city_common.js):
//   3 just arrived · 4 raccoons sorted · 5 permit / site open · 6 Quack found · 7 Lumen exposed · 8 parade day
import { defineMap } from '../world/map.js';
import { T } from '../art/terrain.js';
import { BUILD, PROP_NAMES, Pix, tone, done, M, INK, TS } from '../art/props.js';
import { RNG } from '../core/rng.js';
import { register, SHOPS, ITEMS } from '../game/data/registry.js';
import { P, critter, stage, pick, chime, room, LOOK } from './city_common.js';

// =====================================================================================
// Custom furniture. Registered into the shared prop table under city_* names only if
// nobody has drawn them, so they are placed with P() like any other prop.
// =====================================================================================
const LIFT = { counter: 19, table: 13 };          // px: art that sits on a counter / table top
const lift = o => LIFT[o.on] || 0;
const WH = '#fffbe8';

function disc(pc, cx, cy, r, col) {
  for (let y = Math.floor(cy - r - 1); y <= Math.ceil(cy + r); y++)
    for (let x = Math.floor(cx - r - 1); x <= Math.ceil(cx + r); x++) {
      const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
      if (d > r) continue;
      const c = typeof col === 'function' ? col(x, y, d) : col;
      if (c) pc.set(x, y, c);
    }
}
function oval(pc, cx, cy, rx, ry, col) {
  for (let y = Math.floor(cy - ry - 1); y <= Math.ceil(cy + ry); y++)
    for (let x = Math.floor(cx - rx - 1); x <= Math.ceil(cx + rx); x++) {
      const nx = (x + 0.5 - cx) / rx, ny = (y + 0.5 - cy) / ry;
      if (nx * nx + ny * ny <= 1) pc.set(x, y, col);
    }
}
// a 4px treat sitting on shelf line yb (pastry case)
function pastry(pc, x, yb, k) {
  if (k === 0) { pc.hline(x, x + 3, yb - 1, '#d89a48'); pc.hline(x + 1, x + 2, yb - 2, '#ecbc6c'); pc.set(x, yb - 2, '#c8843a'); pc.set(x + 3, yb - 2, '#c8843a'); }
  else if (k === 1) { pc.rect(x, yb - 3, 4, 3, '#f08ab0'); pc.set(x + 1, yb - 2, '#d4ecf2'); pc.set(x + 2, yb - 2, '#d4ecf2'); pc.set(x + 1, yb - 3, '#ffd8e8'); }
  else if (k === 2) { pc.rect(x, yb - 2, 4, 2, '#c87a4a'); pc.rect(x, yb - 4, 4, 2, '#8a4a2a'); pc.set(x + 1, yb - 4, '#b07050'); }
  else if (k === 3) { pc.hline(x, x + 3, yb - 1, '#e0b070'); pc.hline(x + 1, x + 2, yb - 2, '#e0b070'); pc.set(x + 2, yb - 1, '#5a2a3a'); }
  else if (k === 4) { pc.rect(x, yb - 2, 4, 2, '#c89050'); pc.set(x + 1, yb - 2, '#4a2a1a'); pc.set(x + 3, yb - 1, '#4a2a1a'); }
  else { pc.rect(x, yb - 3, 4, 3, '#d8a868'); pc.set(x + 1, yb - 2, '#d4ecf2'); pc.set(x + 2, yb - 2, '#d4ecf2'); }
}

const CITY_PROPS = {
  // front-loading washer (o.dryer) or a stack of two dryers (o.stack); 1 tile
  city_washer(o) {
    const stack = !!o.stack, dryer = !!o.dryer || stack, U = stack ? 19 : 22, n = stack ? 2 : 1;
    const H = U * n + 3, ay = H - 2, body = tone(o.color || (dryer ? '#e8e6e0' : '#f2f2ee'), 0.2, 0.3), frames = [];
    for (let f = 0; f < 2; f++) {
      const pc = new Pix(16, H);
      for (let i = 0; i < n; i++) {
        const y0 = 1 + i * U, r = U > 20 ? 5 : 4.4, cx = 8, cy = y0 + 4 + (U - 5) / 2;
        pc.box(1, y0, 14, U, body);
        pc.rect(2, y0 + 1, 12, 3, '#c9ccd8'); pc.hline(2, 13, y0 + 3, '#9a9eb4');
        pc.set(3, y0 + 2, '#5a5a70'); pc.set(4, y0 + 2, '#5a5a70');
        pc.rect(7, y0 + 2, 3, 1, '#3a3850');
        pc.set(12, y0 + 2, (f + i) % 2 ? (dryer ? '#ffa040' : '#5ae07a') : '#6a6a7a');
        disc(pc, cx, cy, r + 1.3, M.METAL.d); disc(pc, cx, cy, r + 0.7, M.METAL.l);
        disc(pc, cx, cy, r, (x, y) => dryer ? '#2e2c44' : (y + 0.5 > cy + (f ? 0.4 : -0.6) ? '#4a86e0' : '#a8d4f4'));
        if (dryer) {
          const cs = ['#e84a52', '#f2c43a', '#4ac87a', '#f4f4f4'], a0 = f * 2.2 + i * 1.3 + (o.seed || 0);
          for (let k = 0; k < 3; k++) { const a = a0 + k * 2.1; pc.rect(Math.round(cx - 1 + Math.cos(a) * 2), Math.round(cy - 1 + Math.sin(a) * 2), 2, 2, cs[(k + i + (o.seed || 0)) % 4]); }
        } else {
          pc.set(Math.round(cx - 2 + f * 2), Math.round(cy + 1), '#e8f4ff'); pc.set(Math.round(cx + 1 - f), Math.round(cy + 2), WH);
          pc.set(Math.round(cx + 2), Math.round(cy - f), '#d8ecff');
        }
        pc.set(cx - 3, Math.round(cy - 3), '#f4fbff'); pc.set(cx - 2, Math.round(cy - 3), '#f4fbff'); pc.set(cx - 3, Math.round(cy - 2), '#f4fbff');
        pc.hline(2, 13, y0 + U - 2, body.d);
      }
      frames.push(done(pc, [8, ay, 7, 1.5]));
    }
    return { frames, fps: 3, ax: 8, ay, col: [-7, -8, 14, 8] };
  },

  // clothes rack, w tiles (left-anchored)
  city_rack(o) {
    const w = o.w || 3, W = w * TS, H = 31, ay = H - 1, pc = new Pix(W, H), mt = M.METAL;
    const rnd = new RNG(o.seed || w * 31 + 7);
    const cols = o.colors || ['#e84a52', '#4a7ae8', '#f2c43a', '#50b060', '#f08ab0', '#8a5ab0', '#e88838', '#3a8a8a', '#f4eee0', '#6a4a3a'];
    for (let x = 4; x <= W - 10; x += rnd.int(3, 4)) {
      const c = tone(rnd.pick(cols), 0.3, 0.3), len = rnd.int(13, 21), kind = rnd.int(0, 2), bw = kind === 2 ? 7 : 6;
      pc.set(x + 2, 3, mt.d);
      pc.rect(x, 4, bw, len, c.b); pc.vline(x, 5, 3 + len, c.l); pc.vline(x + bw - 1, 5, 3 + len, c.d);
      pc.hline(x + 1, x + bw - 2, 4, c.l);
      if (kind === 0) { pc.set(x + 2, 5, c.d); pc.set(x + 3, 5, c.d); pc.set(x + 3, 6, c.d); }
      if (kind === 1) { pc.hline(x, x + bw - 1, 3 + len, c.d); pc.vline(x + 3, 6, 3 + len, c.d); }
      if (kind === 2) { pc.set(x - 1, 3 + len, c.b); pc.set(x + bw, 3 + len, c.d); pc.hline(x + 1, x + bw - 2, 9, c.d); }
    }
    pc.hline(1, W - 2, 2, mt.l); pc.hline(1, W - 2, 3, mt.b);
    pc.vline(2, 2, H - 3, mt.b); pc.vline(W - 3, 2, H - 3, mt.d);
    pc.hline(0, 5, H - 2, mt.d); pc.hline(W - 6, W - 1, H - 2, mt.d);
    return { frames: [done(pc, [W / 2, ay, W / 2 - 2, 1.5])], ax: 0, ay, col: [0, -6, W, 6] };
  },

  // dress-form mannequin: o.shirt, o.pants, o.skirt, o.hat, o.tie
  city_mannequin(o) {
    const pc = new Pix(16, 37), ay = 36, cx = 8;
    const skin = tone(o.skin || '#ecdcc4', 0.2, 0.3), sh = tone(o.shirt || '#e84a52', 0.3, 0.3), pa = tone(o.pants || '#3a3a5a', 0.3, 0.3);
    pc.box(7, 28, 2, 7, M.DARK, { top: false }); pc.box(4, 34, 8, 2, M.DARK);
    if (o.skirt) pc.pgon([[4, 20], [12, 20], [14, 29], [2, 29]], pa, { sd: [1, 0] });
    else { pc.box(4, 20, 4, 9, pa); pc.box(8, 20, 4, 9, pa); pc.vline(8, 21, 28, pa.dd); }
    pc.pgon([[2, 12], [14, 12], [12, 21], [4, 21]], sh, { sd: [1, 1] });
    pc.hline(3, 13, 12, sh.l);
    if (o.tie) { pc.vline(8, 13, 18, o.tie); pc.set(7, 13, o.tie); pc.set(9, 13, o.tie); }
    pc.rect(7, 10, 2, 2, skin.d);
    pc.blob(cx, 7, 3.5, 3.5, skin, { hi: true });
    if (o.hat) { const h = tone(o.hat, 0.3, 0.3); pc.rect(3, 4, 10, 2, h.b); pc.hline(3, 12, 4, h.l); pc.box(5, 1, 6, 4, h); }
    return { frames: [done(pc, [cx, ay, 6, 1.5])], ax: cx, ay, col: [-5, -4, 10, 4] };
  },

  // wall poster (place on the wall row): o.kind, o.big, o.frame
  city_poster(o) {
    const k = o.kind || 'notice', w = o.big ? 24 : 16, h = 18, pc = new Pix(w, h), mx = w >> 1;
    const BG = { cafe: '#7a4a32', film: '#2a2a4a', cat: '#bfe0f8', notice: '#fbf6e8', chart: '#fbf8f0', heart: '#f8d0d8', lotto: '#f2d24a',
      photo: '#d8c0a0', concert: '#5a3a8a', sale: '#e84a52', cross: '#f4f4f0', sock: '#d8f0e8', sign: '#2a5a8a', soap: '#8ad0e8', train: '#e8e0c8' };
    const paper = BG[k] || '#fbf6e8';
    if (k === 'notice') { pc.rect(2, 2, w - 4, h - 4, paper); pc.hline(2, w - 3, h - 3, '#d8d0c0'); pc.vline(w - 3, 2, h - 3, '#e4dccc'); }
    else { const fr = tone(o.frame || '#5a3a2a', 0.3, 0.3); pc.rect(1, 1, w - 2, h - 2, fr.b); pc.hline(1, w - 2, 1, fr.l); pc.rect(2, 2, w - 4, h - 4, paper); }
    switch (k) {
      case 'cafe':
        pc.rect(mx - 3, 8, 6, 5, WH); pc.set(mx + 3, 9, WH); pc.set(mx + 4, 10, WH); pc.set(mx + 3, 11, WH);
        pc.hline(mx - 4, mx + 3, 13, '#c8b8a0'); pc.set(mx - 1, 6, '#e8d8c8'); pc.set(mx, 5, '#e8d8c8'); pc.set(mx + 1, 4, '#e8d8c8'); break;
      case 'film':
        for (let y = 3; y < 14; y++) pc.hline(mx - ((y - 3) >> 1), mx + ((y - 3) >> 1), y, '#f2d24a');
        pc.set(mx, 3, WH); pc.hline(3, w - 4, 14, '#e84a52'); break;
      case 'cat':
        pc.hline(3, w - 4, 4, '#7a5a3a'); pc.rect(mx - 2, 5, 5, 3, '#f0a040'); pc.rect(mx - 1, 8, 3, 4, '#f0a040');
        pc.set(mx - 1, 6, INK); pc.set(mx + 1, 6, INK); pc.hline(3, w - 4, 13, '#e84a52'); break;
      case 'notice':
        pc.set(mx, 2, '#e84a52'); pc.set(mx, 3, '#a83040');
        for (let y = 5; y < h - 4; y += 2) pc.hline(4, 4 + ((y * 7) % (w - 10)) + 3, y, '#8a8a9a'); break;
      case 'chart':
        pc.rect(mx - 2, 4, 4, 1, INK); pc.rect(mx - 2, 4, 1, 4, INK); pc.rect(mx - 2, 6, 3, 1, INK); pc.rect(mx - 2, 7, 4, 1, INK);
        for (const [y, n] of [[10, 3], [12, 4], [14, 5]]) for (let i = 0; i < n; i++) pc.set(mx - n + i * 2 + 1, y, INK); break;
      case 'heart':
        pc.rect(mx - 4, 5, 3, 3, '#e04a50'); pc.rect(mx + 1, 5, 3, 3, '#e04a50'); pc.rect(mx - 4, 7, 8, 2, '#e04a50');
        pc.rect(mx - 3, 9, 6, 1, '#e04a50'); pc.rect(mx - 2, 10, 4, 1, '#e04a50'); pc.rect(mx - 1, 11, 2, 1, '#e04a50'); pc.set(mx - 3, 6, '#ff9a9a'); break;
      case 'lotto':
        disc(pc, mx, 9, 4.6, '#e84a52'); pc.hline(mx - 2, mx + 1, 7, WH); pc.vline(mx + 1, 8, 11, WH); pc.set(mx, 9, WH);
        pc.set(3, 3, '#e84a52'); pc.set(w - 4, 3, '#e84a52'); pc.set(3, h - 4, '#e84a52'); pc.set(w - 4, h - 4, '#e84a52'); break;
      case 'photo':
        pc.rect(3, 3, w - 6, h - 6, '#c8a880'); pc.rect(3, 11, w - 6, 4, '#a88a60');
        pc.rect(mx - 4, 6, 2, 5, '#5a3a2a'); pc.set(mx - 4, 5, '#e8c8a0'); pc.rect(mx - 1, 6, 2, 5, '#7a4a5a'); pc.set(mx - 1, 5, '#e8c8a0');
        pc.rect(mx + 3, 9, 3, 3, '#e8e0d0'); pc.set(mx + 4, 8, '#e8e0d0'); break;
      case 'concert':
        disc(pc, mx + 1, 8, 3.6, '#f2c43a'); disc(pc, mx + 1, 8, 1.8, '#a87a1a'); pc.vline(mx - 3, 6, 13, '#f2c43a'); pc.hline(mx - 3, mx + 1, 13, '#f2c43a');
        pc.set(3, 4, WH); pc.set(w - 5, 13, WH); pc.set(4, 13, '#f08ab0'); break;
      case 'sale':
        pc.rect(mx - 4, 5, 2, 2, WH); pc.rect(mx + 2, 10, 2, 2, WH); pc.line(mx + 3, 4, mx - 3, 12, WH); pc.hline(3, w - 4, 14, '#f2d24a'); break;
      case 'cross': pc.rect(mx - 1, 4, 3, 9, '#e84a52'); pc.rect(mx - 4, 7, 9, 3, '#e84a52'); break;
      case 'sock':
        pc.rect(mx - 3, 4, 3, 7, '#f08ab0'); pc.rect(mx - 3, 10, 6, 3, '#f08ab0'); pc.hline(mx - 3, mx - 1, 6, WH); pc.hline(mx - 3, mx - 1, 8, WH);
        pc.rect(mx + 3, 4, 2, 1, '#4a7ae8'); pc.set(mx + 4, 5, '#4a7ae8'); pc.set(mx + 3, 6, '#4a7ae8'); pc.set(mx + 3, 8, '#4a7ae8'); break;
      case 'sign':
        for (const y of [5, 8, 11]) pc.hline(4, w - 5 - (y === 8 ? 3 : 0), y, WH);
        pc.set(w - 5, 13, '#f2d24a'); pc.set(w - 6, 12, '#f2d24a'); break;
      case 'soap':
        for (const [x, y, r] of [[mx - 2, 7, 3], [mx + 3, 10, 2.2], [mx - 3, 12, 1.6]]) { disc(pc, x, y, r, '#d8f0ff'); disc(pc, x, y, r - 1, paper); pc.set(Math.round(x - r / 2), Math.round(y - r / 2), WH); }
        break;
      case 'train':
        pc.rect(mx - 5, 8, 7, 4, '#3a3850'); pc.rect(mx + 2, 6, 3, 6, '#e84a52'); pc.rect(mx - 4, 5, 2, 3, '#3a3850');
        pc.set(mx - 3, 12, INK); pc.set(mx + 3, 12, INK); pc.hline(3, w - 4, 13, '#8a6a4a'); pc.set(mx - 4, 3, '#c8c8d8'); break;
    }
    return { frames: [done(pc)], ax: mx, ay: h + 12, col: null, zb: 1 };
  },

  // chalkboard menu on the wall, w tiles (left-anchored)
  city_menuboard(o) {
    const w = o.w || 4, W = w * TS, H = 22, pc = new Pix(W, H), fr = tone('#8a5a3c', 0.3, 0.3);
    pc.box(1, 1, W - 2, H - 2, fr); pc.rect(3, 3, W - 6, H - 6, '#2e3c36');
    const chalk = ['#f4f0e8', '#f2d24a', '#f0a0c0', '#9ad8f0', '#a8e890'], rnd = new RNG(o.seed || W + 3), mx = W >> 1;
    pc.hline(mx - 8, mx + 7, 5, chalk[0]); pc.hline(mx - 6, mx + 5, 6, chalk[0]);
    for (let y = 9, i = 0; y < H - 4; y += 3, i++) {
      pc.hline(5, 5 + rnd.int(8, Math.max(9, mx - 4)), y, chalk[1 + (i % 4)]);
      pc.hline(W - 11, W - 8, y, chalk[0]);
    }
    pc.rect(W - 9, 4, 3, 2, chalk[0]); pc.set(W - 6, 4, chalk[0]); pc.set(W - 8, 3, chalk[3]);
    return { frames: [done(pc)], ax: 0, ay: H + 12, col: null, zb: 1 };
  },

  // bakery display case, w tiles (left-anchored, same footprint as a counter)
  city_case(o) {
    const w = o.w || 3, W = w * TS, pc = new Pix(W, 27), ay = 26;
    const top = tone('#e4e0d8', 0.25, 0.35), F = tone(o.color || '#6a4a3a', 0.3, 0.28);
    pc.rect(1, 1, W - 2, 4, top.b); pc.hline(1, W - 2, 1, top.l); pc.hline(1, W - 2, 4, top.d);
    pc.rect(1, 5, W - 2, 13, '#d4ecf2'); pc.hline(1, W - 2, 11, '#a8c8d4'); pc.hline(1, W - 2, 17, '#a8c8d4');
    let i = o.seed || 0;
    for (const yb of [11, 17]) for (let x = 3; x + 4 < W - 2; x += 5) pastry(pc, x, yb, (i++) % 6);
    for (let x = 4; x < W - 6; x += 15) { pc.set(x, 14, '#f4fbff'); pc.set(x + 1, 13, '#f4fbff'); pc.set(x + 2, 12, '#f4fbff'); }
    pc.vline(W - 2, 5, 17, '#a8c8d4');
    pc.rect(1, 18, W - 2, 7, F.b); pc.hline(1, W - 2, 18, F.dd); pc.hline(1, W - 2, 24, F.d);
    for (let x = 1; x < W - 2; x += TS) pc.frame(x + 2, 19, Math.min(TS, W - 1 - x) - 4, 5, F.d);
    return { frames: [done(pc)], ax: 0, ay, col: [0, -18, W, 18] };
  },

  // espresso machine, sits on a counter
  city_espresso(o) {
    const frames = [];
    for (let f = 0; f < 2; f++) {
      const pc = new Pix(22, 20), mt = tone('#c8ccd8', 0.28, 0.35), rd = tone(o.color || '#c8443a', 0.3, 0.3);
      pc.rect(5, 3, 3, 2, '#f4f0e8'); pc.rect(9, 3, 3, 2, '#f4f0e8'); pc.rect(13, 3, 3, 2, '#e8e0d0');
      pc.box(2, 5, 17, 12, mt);
      pc.rect(3, 6, 15, 3, rd.b); pc.hline(3, 17, 6, rd.l);
      pc.set(5, 7, '#ffd870'); pc.set(15, 7, f ? '#50e070' : '#2a6a3a');
      for (const gx of [6, 13]) { pc.rect(gx - 1, 9, 4, 2, mt.d); pc.hline(gx - 3, gx + 3, 11, '#3a3850'); }
      pc.rect(5, 13, 3, 3, '#f4f0e8'); pc.set(5, 13, '#6a3a2a'); pc.set(6, 13, '#6a3a2a');
      pc.hline(3, 17, 16, mt.dd);
      pc.vline(19, 9, 14, mt.d);
      pc.outline(INK);
      if (f) { pc.set(20, 7, WH); pc.set(19, 5, WH); pc.set(20, 3, WH); } else { pc.set(19, 7, WH); pc.set(20, 5, WH); pc.set(19, 3, WH); }
      frames.push(pc.toCanvas());
    }
    return { frames, fps: 2, ax: 11, ay: 18 + LIFT.counter, col: null, zb: 1 };
  },

  // small things on counters / tables / floors: o.kind, o.on ('counter' | 'table')
  city_trinket(o) {
    const k = o.kind || 'tipjar', pc = new Pix(16, 13), cx = 8, b = 11;
    switch (k) {
      case 'tipjar':
        pc.rect(5, 3, 6, 8, '#cfe8f0'); pc.hline(5, 10, 3, '#e8f6fa'); pc.vline(10, 4, 10, '#a8c8d4');
        pc.rect(6, 8, 4, 3, '#f2c43a'); pc.set(7, 8, '#ffe48a'); pc.set(9, 9, '#c89a2a'); pc.rect(6, 5, 4, 2, WH); pc.set(7, 6, '#e84a52'); break;
      case 'cups':
        for (const [x, c] of [[2, '#f4f0e8'], [7, '#e8e0d0'], [12, '#f4f0e8']]) { pc.rect(x, 5, 3, 6, c); pc.hline(x, x + 2, 7, '#c88a5a'); pc.rect(x, 4, 3, 1, '#4a3a3a'); } break;
      case 'bell':
        disc(pc, 8, 9, 4, '#f2c43a'); pc.hline(3, 12, 10, '#c89a2a'); pc.rect(3, 10, 10, 1, '#a87a1a'); pc.set(8, 4, '#c89a2a'); pc.set(6, 7, '#fff0a8'); break;
      case 'dish':
        oval(pc, 8, 9, 5.5, 2.2, '#e8e0d0'); oval(pc, 8, 9, 4, 1.4, '#c8c0b0'); pc.set(6, 9, '#c88a4a'); pc.set(9, 8, '#f2c43a'); pc.set(10, 9, '#c88a4a'); break;
      case 'vase':
        pc.rect(6, 6, 4, 5, '#5a8ac8'); pc.hline(6, 9, 6, '#8ab0e8'); pc.vline(8, 2, 5, '#4a8a3a');
        disc(pc, 8, 2.5, 1.6, '#e84a6a'); pc.set(8, 2, '#ffd0d8'); break;
      case 'laptop':
        pc.rect(3, 2, 10, 6, '#b8bcc8'); pc.rect(4, 3, 8, 4, '#9ad0f4'); pc.hline(5, 9, 4, WH); pc.hline(5, 7, 5, WH);
        pc.rect(2, 8, 12, 2, '#d8dce4'); pc.hline(2, 13, 10, '#8a8ea0'); break;
      case 'book':
        pc.rect(3, 6, 5, 4, '#fbf6e8'); pc.rect(8, 6, 5, 4, '#f4eedc'); pc.vline(8, 6, 9, '#c8c0b0');
        for (const y of [7, 8]) { pc.hline(4, 6, y, '#9a9aaa'); pc.hline(9, 11, y, '#9a9aaa'); } pc.hline(3, 12, 10, '#4a7ae8'); break;
      case 'note':
        pc.rect(4, 7, 8, 5, '#fbf6e8'); pc.hline(5, 10, 8, '#8a8a9a'); pc.hline(5, 9, 10, '#8a8a9a'); pc.set(11, 7, '#e84a52'); break;
      case 'numbers':
        pc.rect(5, 3, 6, 8, '#e84a52'); pc.hline(5, 10, 3, '#ff8a8a'); pc.rect(6, 5, 4, 2, WH); pc.rect(10, 7, 3, 2, WH); break;
      case 'clipboard':
        pc.rect(4, 3, 8, 9, '#b8844a'); pc.rect(5, 5, 6, 6, '#fbf6e8'); pc.rect(6, 2, 4, 2, '#c8ccd8');
        for (const y of [6, 8, 10]) pc.hline(6, 9, y, '#8a8a9a'); break;
      case 'flowers':
        pc.rect(6, 7, 4, 4, '#f4f0e8'); pc.vline(7, 3, 6, '#4a8a3a'); pc.vline(9, 4, 6, '#4a8a3a');
        disc(pc, 6.5, 3, 1.6, '#f2c43a'); disc(pc, 9.5, 3.5, 1.6, '#e84a6a'); disc(pc, 8, 1.8, 1.3, '#8ab0f0'); break;
      case 'tubacase':
        oval(pc, 8, 8, 6.5, 3.5, '#3a3850'); oval(pc, 8, 7.5, 5, 2.2, '#4a4860'); pc.hline(6, 10, 4, '#c8a050'); break;
    }
    const L = lift(o);
    return { frames: [done(pc, L ? null : [cx, b + 1, 5, 1.2])], ax: cx, ay: b + 1 + L, col: null, zb: 1 };
  },

  // a sitting cat; o.color, o.hat (party hat), o.on
  city_cat(o) {
    const c = tone(o.color || '#f0a040', 0.3, 0.3), frames = [];
    for (let f = 0; f < 2; f++) {
      const pc = new Pix(15, 15), y0 = 2;
      if (f) { pc.vline(11, y0 + 4, y0 + 9, c.d); pc.set(12, y0 + 3, c.d); pc.set(12, y0 + 4, c.d); }
      else { pc.hline(10, 12, y0 + 9, c.d); pc.vline(13, y0 + 6, y0 + 9, c.d); pc.set(13, y0 + 5, c.d); }
      pc.rect(3, y0 + 5, 8, 5, c.b); pc.hline(3, 10, y0 + 5, c.l); pc.vline(10, y0 + 6, y0 + 9, c.d);
      pc.vline(6, y0 + 6, y0 + 8, c.d); pc.vline(8, y0 + 6, y0 + 8, c.d);
      pc.rect(2, y0 + 1, 6, 5, c.b); pc.hline(2, 7, y0 + 1, c.l);
      pc.set(2, y0, c.b); pc.set(7, y0, c.b);
      pc.set(3, y0 + 3, f && o.blink ? c.d : INK); pc.set(6, y0 + 3, f && o.blink ? c.d : INK);
      pc.set(4, y0 + 4, '#e87a8a'); pc.set(5, y0 + 4, '#e87a8a');
      pc.set(3, y0 + 10, c.l); pc.set(5, y0 + 10, c.l);
      if (o.hat) { pc.set(4, y0 - 2, '#f2c43a'); pc.hline(3, 5, y0 - 1, '#e84a8a'); pc.hline(3, 5, y0, '#4a7ae8'); }
      frames.push(done(pc, o.on ? null : [7, y0 + 11, 5, 1.2]));
    }
    const L = lift(o);
    return { frames, fps: 1.2, ax: 7, ay: 13 + L, col: o.on ? null : [-4, -3, 8, 3], zb: 1 };
  },

  // brass mailbox bank on a wall, w tiles (left-anchored)
  city_mailboxes(o) {
    const w = o.w || 3, W = w * TS, H = 20, pc = new Pix(W, H), b = tone('#c8a050', 0.3, 0.35);
    pc.box(1, 1, W - 2, H - 2, b);
    for (let y = 3; y + 4 < H - 2; y += 5) for (let x = 3; x + 5 < W - 1; x += 6) {
      pc.rect(x, y, 5, 4, b.l); pc.frame(x, y, 5, 4, b.dd); pc.set(x + 3, y + 2, '#3a2a1a'); pc.hline(x + 1, x + 2, y + 1, WH);
    }
    return { frames: [done(pc)], ax: 0, ay: H + 10, col: null, zb: 1 };
  },

  // model railway of the whole city on a table, w x h tiles (left-anchored); train runs the loop
  city_train(o) {
    const w = o.w || 5, h = o.h || 2, W = w * TS, D = h * TS - 4, H = D + 10, frames = [];
    const x0 = 4, y0 = 3, x1 = W - 5, y1 = D - 2, loop = [];
    for (let x = x0 + 2; x <= x1 - 2; x++) loop.push([x, y0]);
    loop.push([x1 - 1, y0 + 1]);
    for (let y = y0 + 2; y <= y1 - 2; y++) loop.push([x1, y]);
    loop.push([x1 - 1, y1 - 1]);
    for (let x = x1 - 2; x >= x0 + 2; x--) loop.push([x, y1]);
    loop.push([x0 + 1, y1 - 1]);
    for (let y = y1 - 2; y >= y0 + 2; y--) loop.push([x0, y]);
    loop.push([x0 + 1, y0 + 1]);
    const NF = 24, wd = tone('#8a5a3c', 0.3, 0.28), felt = tone('#6aa84c', 0.25, 0.25), my = (D >> 1) + 1;
    const rnd = new RNG(7);
    const blocks = [];
    for (let x = 22; x < W - 22; x += 5) for (const yy of [6, my + 3]) if (rnd.chance(0.8)) blocks.push([x, yy, rnd.pick(['#e8a070', '#d8d0c0', '#c86a5a', '#8ab0d0', '#e8d870', '#b8a0d0'])]);
    for (let f = 0; f < NF; f++) {
      const pc = new Pix(W, H);
      pc.rect(1, 1, W - 2, D, wd.b); pc.rect(2, 2, W - 4, D - 2, felt.b);
      pc.hline(8, W - 9, my, '#a8a6b4'); pc.vline(W >> 1, 6, D - 5, '#a8a6b4');
      oval(pc, 12, my, 4.5, 3, '#5a9ae8'); pc.set(11, my - 1, '#bfe0f8');                // pond
      pc.rect(16, my - 4, 3, 3, '#3f9447'); pc.set(17, my - 5, '#5cb04c');               // the Old Oak
      pc.set(14, my + 3, WH); pc.set(15, my + 3, '#c8c0b0');                            // fountain
      for (const [bx, by, c] of blocks) { const t = tone(c, 0.3, 0.3); pc.rect(bx, by, 3, 3, t.b); pc.hline(bx, bx + 2, by, t.l); pc.set(bx + 2, by + 2, t.d); }
      pc.rect(W - 18, 5, 4, D - 11, '#8ac8e8'); pc.vline(W - 18, 5, D - 7, '#c8ecff'); pc.hline(W - 18, W - 15, 5, WH);   // glass tower
      pc.vline(W - 11, 6, 11, '#f2c43a'); pc.hline(W - 13, W - 9, 6, '#f2c43a');             // tiny crane
      for (let i = 0; i < loop.length; i++) { const [x, y] = loop[i]; pc.set(x, y, i % 3 ? '#6a4a3a' : '#a88a6a'); }
      const step = loop.length / NF;
      for (let c = 0; c < 4; c++) {
        const [tx, ty] = loop[(Math.floor(f * step) + loop.length * 4 - c * 3) % loop.length];
        pc.rect(tx - 1, ty - 1, 2, 2, c === 0 ? '#e84a52' : ['#3a3850', '#f2c43a', '#4a7ae8'][c - 1]);
        if (c === 0) pc.set(tx - 1, ty - 2, '#d8d8e8');
      }
      pc.rect(1, D + 1, W - 2, 3, wd.d); pc.hline(1, W - 2, D + 1, wd.dd);
      pc.rect(2, D + 4, 2, 4, wd.d); pc.rect(W - 4, D + 4, 2, 4, wd.d); pc.rect((W >> 1) - 1, D + 4, 2, 4, wd.d);
      frames.push(done(pc, [W / 2, H - 1, W / 2 - 2, 1.5]));
    }
    return { frames, fps: 6, ax: 0, ay: H - 1, col: [0, -(h * TS) + 2, W, h * TS - 2] };
  },

  // X-ray lightbox on a wall; o.film = 'shell' | 'cheek'
  city_lightbox(o) {
    const pc = new Pix(28, 18), fr = tone('#c8ccd8', 0.25, 0.35), film = '#24304a', bone = '#dfe8f0';
    pc.box(1, 1, 26, 16, fr); pc.rect(3, 3, 22, 12, '#eaf6ff');
    pc.rect(4, 4, 9, 10, film); pc.rect(15, 4, 9, 10, film);
    pc.vline(8, 5, 12, bone); for (let y = 6; y < 12; y += 2) { pc.hline(5, 7, y, bone); pc.hline(9, 11, y, bone); }
    if (o.film === 'shell') {
      oval(pc, 19.5, 9, 3.8, 3.4, bone);
      pc.hline(17, 22, 9, film); pc.vline(19, 6, 12, film); pc.set(17, 7, film); pc.set(22, 11, film);
    } else { disc(pc, 19.5, 9, 3.6, '#8a9ab8'); disc(pc, 19.5, 9, 2.6, film); disc(pc, 20.5, 10, 1.6, WH); pc.set(20, 8, '#c8d0e0'); }
    return { frames: [done(pc)], ax: 14, ay: 18 + 12, col: null, zb: 1, glow: true };
  },

  // wall clock
  city_clock(o) {
    const pc = new Pix(14, 14);
    disc(pc, 7, 7, 6, o.color || '#5a3a2a'); disc(pc, 7, 7, 4.8, '#fbf8f0');
    for (const [x, y] of [[6, 2], [11, 6], [6, 11], [2, 6]]) pc.set(x, y, '#9a9aaa');
    pc.vline(6, 3, 6, INK); pc.hline(6, 9, 7, INK);
    return { frames: [done(pc)], ax: 7, ay: 14 + 16, col: null, zb: 1 };
  },

  // curtain on a rail (changing room / hospital privacy), w tiles (left-anchored); o.feet
  city_curtain(o) {
    const w = o.w || 2, W = w * TS, H = 36, ay = H - 1, pc = new Pix(W + 2, H), c = tone(o.color || '#c84a6a', 0.3, 0.3);
    pc.rect(1, 1, W, 2, M.METAL.b); pc.hline(1, W, 1, M.METAL.l);
    for (let x = 2; x < W; x++) { const k = x % 4; pc.vline(x, 3, H - 7, k === 0 ? c.d : k === 1 ? c.l : c.b); }
    pc.hline(2, W - 1, H - 7, c.dd); for (let x = 2; x < W; x += 2) pc.set(x, H - 6, c.d);
    if (o.feet) { pc.rect((W >> 1) - 3, H - 4, 3, 2, '#3a2a3a'); pc.rect((W >> 1) + 2, H - 4, 3, 2, '#c84a3a'); }
    pc.vline(1, 1, H - 2, M.METAL.d); pc.vline(W, 1, H - 2, M.METAL.d);
    return { frames: [done(pc)], ax: 1, ay, col: [0, -6, W, 6] };
  },

  // laundry basket (o.empty) or a stack of shopping baskets (o.shop); o.on
  city_basket(o) {
    const pc = new Pix(16, 13), b = tone(o.color || (o.shop ? '#e84a52' : '#5ab0e0'), 0.3, 0.3);
    if (!o.empty && !o.shop) { pc.blob(5, 5, 3, 2.5, tone('#f08ab0', 0.3, 0.3)); pc.blob(10.5, 5, 3.5, 2.5, tone('#f4eee0', 0.2, 0.3)); pc.blob(8, 4, 2, 2, tone('#f2c43a', 0.3, 0.3)); }
    if (o.shop) for (let i = 0; i < 3; i++) pc.hline(3, 12, 3 + i, i === 1 ? b.d : b.b);
    if (o.shop) { pc.vline(4, 0, 3, M.METAL.d); pc.vline(11, 0, 3, M.METAL.d); pc.hline(4, 11, 0, M.METAL.d); }
    pc.box(2, 6, 12, 6, b); for (let x = 4; x < 13; x += 3) pc.vline(x, 7, 10, b.d); pc.hline(2, 13, 6, b.l);
    const L = lift(o);
    return { frames: [done(pc, L ? null : [8, 12, 7, 1.2])], ax: 8, ay: 12 + L, col: L ? null : [-6, -4, 12, 4], zb: 1 };
  },

  // hat stand with hats
  city_hatstand(o) {
    const pc = new Pix(16, 36), ay = 35, wd = tone('#8a5a3c', 0.3, 0.3);
    pc.box(7, 7, 2, 26, wd, { top: false }); pc.box(3, 33, 10, 2, wd);
    pc.hline(3, 12, 9, wd.d);
    pc.box(5, 1, 6, 5, tone('#3a3850', 0.3, 0.3)); pc.rect(4, 5, 8, 1, '#3a3850'); pc.hline(5, 10, 4, '#c84a3a');
    oval(pc, 3.5, 12, 3, 2, '#c84a3a'); pc.hline(1, 6, 13, '#8a2a30');
    oval(pc, 12.5, 12, 3, 2, '#4a7ae8'); pc.hline(10, 15, 13, '#3a5ab8');
    pc.rect(5, 16, 6, 3, '#f2d24a'); pc.hline(4, 11, 18, '#c8a030');
    return { frames: [done(pc, [8, ay, 6, 1.5])], ax: 8, ay, col: [-4, -3, 8, 3] };
  },

  // change machine
  city_changer(o) {
    const frames = [];
    for (let f = 0; f < 2; f++) {
      const pc = new Pix(18, 31), ay = 30, b = tone('#8a90a8', 0.28, 0.35);
      pc.box(1, 1, 16, 28, b);
      pc.rect(3, 3, 12, 5, '#f2d24a'); pc.hline(4, 13, 5, '#c84a3a'); pc.hline(3, 14, 3, '#fff09a');
      pc.rect(4, 10, 10, 2, '#2a2a3a'); pc.set(13, 10, f ? '#5ae07a' : '#2a5a3a');
      pc.rect(5, 14, 8, 5, b.d); for (let x = 6; x < 12; x += 2) pc.set(x, 16, '#e8e4dc');
      pc.rect(5, 22, 8, 4, '#3a3850'); pc.hline(6, 11, 23, '#f2c43a'); pc.set(8, 24, '#c89a2a');
      frames.push(done(pc, [9, ay, 8, 1.5]));
    }
    return { frames, fps: 0.8, ax: 9, ay: 30, col: [-8, -7, 16, 7] };
  },

  // old cast-iron radiator
  city_radiator(o) {
    const pc = new Pix(24, 17), m2 = tone(o.color || '#c8c0b0', 0.28, 0.35);
    for (let x = 2; x < 22; x += 3) pc.box(x, 2, 2, 11, m2);
    pc.hline(1, 22, 3, m2.l); pc.hline(1, 22, 12, m2.d); pc.rect(2, 13, 2, 2, m2.d); pc.rect(20, 13, 2, 2, m2.d);
    pc.rect(22, 5, 1, 2, '#c84a3a');
    return { frames: [done(pc, [12, 15, 11, 1.2])], ax: 12, ay: 15, col: [-11, -5, 22, 5] };
  },

  city_musicstand(o) {
    const pc = new Pix(14, 26), dk = M.DARK;
    pc.vline(7, 9, 22, dk.b); pc.line(7, 22, 3, 24, dk.b); pc.line(7, 22, 11, 24, dk.b);
    pc.pgon([[1, 3], [13, 3], [12, 10], [2, 10]], tone('#3a3850', 0.3, 0.3), { sd: [1, 1] });
    pc.rect(3, 1, 8, 7, '#fbf6e8'); pc.hline(4, 9, 3, '#8a8a9a'); pc.hline(4, 9, 5, '#8a8a9a'); pc.set(5, 2, INK); pc.set(8, 4, INK); pc.set(6, 6, INK);
    return { frames: [done(pc, [7, 24, 4, 1.2])], ax: 7, ay: 24, col: [-2, -2, 4, 2] };
  },

  city_ivstand(o) {
    const pc = new Pix(12, 34);
    pc.vline(6, 3, 30, M.METAL.b); pc.hline(3, 9, 3, M.METAL.d);
    pc.rect(2, 4, 4, 7, '#cfe8f4'); pc.rect(2, 8, 4, 3, '#a8d0e8'); pc.vline(4, 11, 18, '#e8f4f8');
    pc.hline(2, 10, 31, M.DARK.b); pc.set(2, 32, M.DARK.d); pc.set(10, 32, M.DARK.d);
    return { frames: [done(pc, [6, 32, 4, 1.2])], ax: 6, ay: 32, col: [-3, -2, 6, 2] };
  },

  // oval wall mirror
  city_mirror(o) {
    const pc = new Pix(16, 26);
    oval(pc, 8, 13, 6.5, 11.5, '#d8a838'); oval(pc, 8, 13, 5, 10, '#bfe0f0');
    pc.vline(5, 6, 10, '#f4fbff'); pc.vline(6, 5, 7, '#f4fbff'); pc.set(10, 18, '#f4fbff'); pc.set(5, 1, '#f2d24a');
    return { frames: [done(pc)], ax: 8, ay: 26 + 8, col: null, zb: 1 };
  },

  // crate of records
  city_records(o) {
    const pc = new Pix(16, 16), wd = tone('#b8844a', 0.3, 0.3), cs = ['#e84a52', '#2a2a3a', '#f2d24a', '#4a7ae8', '#f08ab0', '#50b060'];
    for (let x = 3, i = (o.seed || 0); x < 13; x += 2, i++) pc.rect(x, 2 + (i % 3), 2, 8, cs[i % cs.length]);
    pc.box(1, 7, 14, 8, wd); pc.hline(2, 13, 10, wd.d); pc.hline(2, 13, 7, wd.l);
    return { frames: [done(pc, [8, 15, 7, 1.2])], ax: 8, ay: 15, col: [-7, -5, 14, 5] };
  },

  // a bed someone is IN: the bed sorts early (zb) so an NPC can lie on the pillow, then
  // city_blanket (same tile, same colours) draws the covers back over them
  city_sickbed(o) { return { ...BUILD.bed(o), zb: -40 }; },
  city_blanket(o) {
    const pc = new Pix(24, 19), wd = tone(o.wood || '#a8683c', 0.3, 0.28);
    const bl = tone(o.color || '#4a7ae8', 0.3, 0.3), sh = tone('#f6f2ea', 0.18, 0.3);
    // rows here = bed rows 15..33 (bed ay 33 -> this ay 18)
    pc.rect(2, 0, 20, 2, sh.l); pc.hline(2, 21, 1, sh.d);
    pc.rect(2, 2, 20, 12, bl.b);
    for (let x = 7; x < 22; x += 5) pc.vline(x, 2, 13, bl.d);
    pc.hline(2, 21, 7, bl.d); pc.vline(21, 2, 13, bl.d);
    for (let y = 3; y < 13; y += 5) for (let x = 4; x < 21; x += 5) pc.set(x, y + 1, bl.l);
    pc.rect(5, 3, 14, 3, bl.l); pc.hline(5, 18, 6, bl.d);   // the lump that is Mr. Fennimore
    pc.box(1, 14, 22, 4, wd);
    return { frames: [done(pc)], ax: 12, ay: 18, col: null };
  },
};
for (const [k, fn] of Object.entries(CITY_PROPS)) if (!BUILD[k]) { BUILD[k] = fn; if (!PROP_NAMES.includes(k)) PROP_NAMES.push(k); }

// =====================================================================================
// Items & shops
// =====================================================================================
register(ITEMS, {
  // café
  city_scone: { name: 'Raisin Scone', kind: 'food', price: 16, heal: 50, target: 'ally',
    desc: 'Restores 50 HP. Contains raisins, against its will.' },
  city_croissant: { name: 'Croissant', kind: 'food', price: 28, heal: 80, target: 'ally',
    desc: 'Restores 80 HP. Flaky. Leaves evidence on everyone.' },
  city_bagel: { name: 'Everything Bagel', kind: 'food', price: 50, heal: 130, target: 'ally',
    desc: 'Restores 130 HP. It has everything. It wants for nothing.' },
  city_latte: { name: 'Leaf Latte', kind: 'food', price: 75, pp: 30, target: 'ally',
    desc: 'Restores 30 PP. Juniper drew a leaf in the foam. Or a face. She won\'t say.' },
  // hospital gift shop
  city_getwell: { name: 'Get Well Card', kind: 'food', price: 120, heal: 60, target: 'allAllies',
    desc: 'Restores 60 HP to everyone. Signed by the whole ward. One signature just says "ow."' },
  city_teddy: { name: 'Gift Shop Bear', kind: 'charm', price: 150, stats: { def: 4, guts: 3 },
    desc: 'DEF +4, GUTS +3. Tiny T-shirt: I LOVE BELLWETHER GENERAL. It means it.' },
  // thrift
  city_reading_glasses: { name: 'Reading Glasses', kind: 'gear', price: 220, stats: { off: 10, def: 3 }, who: ['shelly'],
    desc: 'OFF +10, DEF +3. Shelly only. She can finally read the fine print. It\'s worse than she thought.' },
  city_slinky: { name: 'Vintage Stair Spring', kind: 'gear', price: 230, stats: { off: 10, luck: 4 }, who: ['pip'],
    desc: 'OFF +10, LUCK +4. Pip only. Goes down stairs. Pip goes with it.' },
  city_cardigan: { name: 'Grandpa Cardigan', kind: 'charm', price: 140, stats: { def: 7, luck: 2 },
    desc: 'DEF +7, LUCK +2. Embroidered "LOU." Still warm, somehow.' },
  city_bowling_shoes: { name: 'Bowling Shoes', kind: 'charm', price: 180, stats: { spd: 8, def: 2 },
    desc: 'SPD +8, DEF +2. Rented in 1994. Never returned. The alley has stopped calling.' },
  city_feather_boa: { name: 'Feather Boa', kind: 'charm', price: 190, stats: { guts: 5, luck: 3 },
    desc: 'GUTS +5, LUCK +3. Sheds. Spike says it\'s "a look."' },
  // laundromat
  city_dryer_sheet: { name: 'Lucky Dryer Sheet', kind: 'charm', price: 60, stats: { luck: 4, def: 1 },
    desc: 'LUCK +4, DEF +1. Static cling, harnessed. Good things just... stick to you.' },
});

register(SHOPS, {
  city_cafe: {
    name: 'The Daily Grind',
    greeting: 'What can I get you. Don\'t say "surprise me." I will.',
    again: 'Anything else. Take your time. Tad is.',
    farewell: 'Have a day. Any kind. Your call.',
    items: ['coffee', 'city_latte', 'juice', 'cookie', 'city_scone', 'city_croissant', 'city_bagel', 'sundae'],
  },
  city_store: {
    name: 'Gus\'s Corner Store',
    greeting: 'Pick something with a name on it. That\'s my one rule. That and don\'t touch the hot dog roller. That\'s my other one rule.',
    again: 'What else. Batteries? Everybody forgets batteries.',
    farewell: 'Come back. Not with bags. With money.',
    items: ['hotdog', 'burrito', 'energy', 'bandaid', 'mint', 'postcard', 'pep', 'waterballoon', 'stinkbomb', 'popper', 'crumbs', 'birdseed', 'crackers'],
  },
  city_thrift: {
    name: 'Second Chances Thrift',
    greeting: 'Have a look, hon. If something speaks to you, buy it. If something actually speaks, that\'s the floral sofa. Just say hi back.',
    again: 'Anything else catch your eye? Something always catches your eye. That\'s the business model.',
    farewell: 'Wear it like you mean it! Or like you found it. Both work.',
    items: ['oven_mitt', 'bucket_hat', 'rain_boots', 'sports_socks', 'city_cardigan', 'cardboard_armor', 'city_bowling_shoes', 'city_feather_boa',
      'lucky_dice', 'city_reading_glasses', 'city_slinky', 'gold_bowtie', 'tiny_skates', 'pro_slingshot', 'friendship_bracelet'],
  },
  city_giftshop: {
    name: 'Bellwether General Gift Shop',
    greeting: 'Take your time, dear. A hospital is mostly waiting. You may as well wait near something nice.',
    again: 'Anything else? We have cards for every occasion, as long as the occasion is "unwell."',
    farewell: 'Get well! Or stay well. Either way, come visit.',
    items: ['city_getwell', 'city_teddy', 'bandaid', 'postcard', 'mint', 'pep', 'cookie'],
  },
  city_vending: {
    name: 'Vending Machine',
    greeting: '*BZZZT.* SELECT. ITEM. THANK. YOU. FOR. YOUR. PATIENCE.',
    again: '*BZZT.* ANOTHER. SELECTION. Y/N.',
    farewell: '*CLUNK.* (Something falls. It was not for you. It never is.)',
    items: ['cookie', 'juice', 'coffee', 'energy', 'mint'],
  },
  city_suds: {
    name: 'Snacks & Soap',
    greeting: '(A vending machine that sells detergent next to cookies. The cookies smell faintly of lavender.)',
    again: '(It hums. It has more.)',
    farewell: '(It goes back to humming at the dryers.)',
    items: ['juice', 'cookie', 'crackers', 'mint', 'city_dryer_sheet'],
  },
});

// =====================================================================================
// Builder helpers
// =====================================================================================
const pickT = (g, table) => { let t = typeof table === 'function' ? table(g) : pick(g.state, table); if (typeof t === 'function') t = t(g); return t; };
// examine spot: text may be a string, pages, a stage table {3:..,5:..} or (g)=>text
function ex(m, x, y, table, o = {}) { m.check(x, y, function* (g) { const t = pickT(g, table); if (t) yield g.say(null, t); }, o); }
// wall decoration (on the wall row y = 2 unless o.y) + examine
function wall(m, name, x, opts, table, w = 1) {
  const y = opts.y ?? 2; const { y: _y, ...rest } = opts;
  P(m, name, x, y, { solid: false, ...rest });
  if (table) ex(m, x, y, table, { w });
}
// left-anchored prop at the left edge of tile x
const L = (m, name, x, y, o = {}) => P(m, name, x, y, { dx: -8, ...o });
// flat rug covering tiles x..x+w-1, y..y+h-1
const rug = (m, x, y, w, h, color) => P(m, 'rug', x, y - 1, { w, h, color, dx: -8, solid: false });
// a chair under a seated NPC (drawn behind them)
const seat = (m, x, y, color) => P(m, 'chair', x, y, { dy: -5, color, solid: false });
// staged talk: speaker says the stage's lines, then after(g, st) can add chimes
function talk(name, table, after) {
  return function* (g) {
    const t = pickT(g, table);
    if (t) yield g.say(name, t);
    if (after) yield* after(g, stage(g.state));
  };
}
const person = (m, id, x, y, look, dir, script, o = {}) => m.npc('ci_' + id, x, y, { look, dir, talk: script, ...o });
const lead = g => g.name(g.state.party[0]);

// NPC looks not in LOOK
const LK = {
  tad: { skin: 'd', hair: '#c87a3a', hairStyle: 'wild', shirt: '#3a3a3a', pants: '#2a2a2a', accent: '#5a8a4a', accentStyle: 'vest' },
  marv: { skin: 'c', hair: '#8a8a8a', hairStyle: 'bald', shirt: '#6a5a4a', pants: '#3a3a3a', coat: true },
  dot: { skin: 'b', hair: '#e8e8f0', hairStyle: 'bun', shirt: '#e8a0c0', pants: '#4a4a6a' },
  bea: { skin: 'a', hair: '#3a2a1a', hairStyle: 'long', shirt: '#4a7ae8', pants: '#3a3a4a', hat: 'beanie', hatColor: '#f2d24a' },
  lou: { skin: 'b', hair: '#9a9a9a', shirt: '#c8a060', pants: '#4a4a3a', hat: 'cap', hatColor: '#3a7a4a' },
  walt: { skin: 'a', hair: '#e8e8e8', hairStyle: 'bald', shirt: '#8a9ab8', pants: '#5a5a6a', coat: true },
  kevin: { skin: 'c', hair: '#2a1a10', shirt: '#e86a4a', pants: '#3a3a5a' },
  penny: { skin: 'd', hair: '#c87a3a', hairStyle: 'long', shirt: '#f070a0', pants: '#5a8ac8', kid: true, accent: '#ffffff', accentStyle: 'badge' },
  fenn: { skin: 'a', hair: '#c8c8c8', hairStyle: 'wild', shirt: '#cfe8f4', pants: '#cfe8f4' },
  digger: { skin: 'b', hair: '#1a1a1a', hairStyle: 'wild', shirt: '#3a3a3a', pants: '#2a2a4a', accent: '#c8443a', accentStyle: 'vest' },
  kat: { skin: 'b', hair: '#5a2a5a', hairStyle: 'bun', shirt: '#5ac8b0', pants: '#2a2a3a' },
  odalys: { skin: 'c', hair: '#3a2a1a', hairStyle: 'bun', shirt: '#c84a6a', pants: '#3a3a5a', coat: true },
  gloria: { skin: 'a', hair: '#d8a0c8', hairStyle: 'bun', shirt: '#7ad0c0', pants: '#5a5a7a' },
  phil: { skin: 'b', hair: '#5a3a2a', hairStyle: 'bald', shirt: '#c8a060', pants: '#4a4a5a', accent: '#8a4a8a', accentStyle: 'tie' },
  dana: { skin: 'd', hair: '#e8c060', shirt: '#5a8ae8', pants: '#3a3a4a' },
  benji: { skin: 'c', hair: '#2a1a10', shirt: '#e84a52', pants: '#3a5a8a', kid: true },
  earl: { skin: 'a', hair: '#8a6a4a', shirt: '#7a8a5a', pants: '#4a4a3a', hat: 'cap', hatColor: '#c8443a' },
  sol: { skin: 'c', hair: '#d8d8d8', hairStyle: 'short', shirt: '#7a8aa8', pants: '#4a5a6a', hat: 'cap', hatColor: '#4a5a6a', accent: '#f2d24a', accentStyle: 'badge' },
};
const hatLady = (hat, hatColor) => ({ skin: 'c', hair: '#1a1210', hairStyle: 'long', shirt: '#e8a040', pants: '#3a5a8a', hat, hatColor });

// =====================================================================================
// 1. THE DAILY GRIND — café
// =====================================================================================
const NEWS = {
  3: ['Channel 4 News, on a TV bolted to a shelf:', '"...raccoons have established what they are calling a municipal government in the storm drains. City Hall declined to comment, citing jurisdiction, and raccoons."',
    '"In other news, Lumen Development Corp says Bellwether Heights is \'on schedule, on budget, and on top of the park.\' Weather: humid, with a chance of humming."'],
  4: ['"...the raccoon government has passed its first budget. It is balanced. City Hall has formally asked how."', '"Also: a hamster was briefly detained by the raccoon government over unpaid trash taxes. He was released on his own recognizance. He has none. They took a Mystery Bag."'],
  5: ['"...a permit dispute at Lumen Site 1 has ended. It involved a security officer, a pigeon union, and a vending machine that is now licensed to notarize."', '"Officer Grumble could not be reached for comment. He has taken a personal day. Sources say he looks great."'],
  6: ['"...Lumen\'s groundbreaking ceremony is set for tomorrow, timed to the Bellwether Day Parade. A spokesperson called it \'synergy.\' A float-builder called it something else. We bleeped it."', '"And a white duck has been sighted downtown traveling with a turtle. Our ornithologist says: \'good for her.\'"'],
  7: ['"BREAKING: Lumen CEO Victor Lumen reportedly took a private elevator \'down\' last night. Down where? Our reporter is asking \'down where?\' right now. On camera. Repeatedly."', '"Residents also report the ground humming citywide. Our geologist listened for an hour and said, quietly: \'ow?\'"'],
  8: ['"The Bellwether Day Parade goes on! A sprout has been spotted by the Old Oak. Lumen Development announces the Bellwether Heights Community Garden."', '"And our weatherman reports a duck said good morning to him. He\'s been crying since 6 AM. Back to you."'],
};
const JUNIPER = {
  3: ['Welcome to The Daily Grind. I\'m Juniper.', 'A turtle. Downtown. In my café. On a weekday.', 'I\'ve seen weirder. I worked the night shift during the Great Pigeon Walkout of \'09. I\'ve seen things. I don\'t talk about the things.'],
  4: ['A raccoon came in this morning. Ordered a "council latte." Twelve shots, split twelve ways. Very democratic. Very jittery.', 'He paid in bottle caps. I took them. I\'ve seen things.'],
  5: ['Officer Grumble came in at opening. Decaf. Sat by the window an hour. Didn\'t look at his phone once.', 'Whatever you did to him, he looked rested. I\'ve never seen that. And I\'ve seen things.'],
  6: ['You have a duck now.', 'I have no policy on ducks. I\'m writing one. It says "yes."'],
  7: ['Half my regulars work at Lumen. They all came in at once, ordered nothing, and sat very still.', 'One of them whispered "ow." I gave him a cookie. On the house. Don\'t tell Tad. He\'ll want one too.'],
  8: ['Parade day. Every order is iced and to go. A man dressed as a giant acorn wanted a straw that reaches through the costume. I taped four together. That\'s hospitality.', 'I made a cup for the park. Don\'t know why. I put it on the windowsill. It\'s getting sun.'],
};
function* juniperTalk(g) {
  const st = stage(g.state), k = 'city.cafe.jun' + st;
  if (!g.flag(k)) {
    g.set(k);
    yield* talk('Juniper', JUNIPER)(g);
    if (st === 3) {
      yield* chime(g, 'hazel', 'Do you sell acorns? Not to eat. To meet. I\'m always looking to meet new acorns.');
      if (g.inParty('hazel')) yield g.say('Juniper', 'No. But I respect the networking.');
    }
    if (st === 6) yield* chime(g, 'quack', '(very quietly) ...thank you for the policy.');
  } else {
    yield g.say('Juniper', g.random([
      'Back again. Good. The espresso machine missed you. It hissed when you left.',
      'You want the usual? You don\'t have a usual. Marv has a usual. Nobody knows what it is. Including me.',
      'Tad says hi. Tad\'s been trying to say hi for ten minutes. I\'m saying it for him.',
      'Order up. Or don\'t. I\'m not your mom. I\'m your barista. It\'s a bigger responsibility.',
    ]));
  }
  yield g.shop('city_cafe');
}
const TAD = {
  3: g => g.flag('city.cafe.tipped')
    ? ['Someone put a coin in my confidence jar! I\'m SO confident now! ...For about a minute. It\'s wearing off. Next! N-next?']
    : ['Oh! Hi! Are you... next? Nobody told me who\'s next. Is there a list? There should be a list.', 'Juniper says "just say next." But what if I say it and nobody comes? What if TWO people come?'],
  4: ['I said "next" today! One person came! Exactly one! Juniper gave me a thumbs up. Or a thumb. It was sideways. I\'m counting it.'],
  5: ['I\'m doing the register AND the lids now. Juniper calls it a promotion. It pays the same, but she drew a little crown on my name tag.'],
  6: ['Is that a duck? Can ducks order? Is there a duck menu? I\'m going to say "next" and see what happens.', '...Next?'],
  7: ['Juniper says if the floor starts humming again, we keep serving. "People need coffee most when the ground is talking."', 'I wrote it on my arm. In pen. It\'s permanent. Like her wisdom.'],
  8: ['I\'m in the parade! The café float is a giant cup! I\'m the steam!', 'I said "next" to the parade and it came. It just kept coming. I\'ve never been so powerful.'],
};
const Q1 = {
  3: ['I\'m first in line. I\'ve been first in line for eleven minutes.', 'He hasn\'t said "next." I\'m not going up until he says it. That\'s the system. I respect the system. The system is killing me.'],
  4: ['Still first. Tad said "next" once, but he was on the phone with his mom at the time.', 'I didn\'t go. You can\'t answer a phone "next." That\'s not a real next. There are rules.'],
  5: ['Tad said "next" today, but he was looking at the lady behind me. I went anyway. It felt like a crime. I\'d do it again.'],
  6: ['I heard there\'s a duck. Is the duck ahead of me? I need to know where I stand. Ethically.'],
  7: ['I work at Lumen. Worked? I\'m on a "pause." I\'m spending it in this line. It\'s the only thing I\'m sure of.'],
  8: ['I got my coffee forty minutes ago. I\'m still standing here. Out of respect.', '(He offers you a hand.) Howard. Nobody in this line has ever asked. The app guy back there calls me Doug. I\'ve decided to let him have that.'],
};
const Q2 = {
  3: ['The man in front of me is going to order a "medium drip." That\'s it. That\'s the whole order.', 'I\'ve been building mine since 7 AM. Nine parts. Oat, half-caf, extra hot, one pump of something sad. I\'m ready. I was born ready.'],
  5: ['I simplified my order. Five parts. My therapist says that\'s growth. My barista says that\'s still five parts.'],
  6: ['Two parts now. "Coffee." "Please." Juniper looked at me like I\'d finally arrived.'],
  8: ['Now I just say "surprise me." Today Juniper handed me a pastry shaped like a turtle.', '...Hm. Hm! It\'s you. You\'re a pastry.'],
};
const Q3 = {
  3: ['I\'m in a queue. I\'m building an app to fix queues.', 'You open the app and it tells you you\'re in a line. Seed round closes Friday.'],
  4: ['Pivoted. Now the app tells you who\'s ahead of you. It\'s the man in the tie. It\'s always the man in the tie.'],
  6: ['Lumen wanted to buy my app. They want to "queue the park." I said no. Not on principle. They offered stock.'],
  7: ['Lumen pulled my funding. They\'re "pausing all queues." I\'m standing in a physical line now. Like an animal. It\'s... nice?'],
  8: ['Deleted the app. I just stand in lines now. You meet people. That man\'s name is Doug! Doug!', '(The man in the tie does not turn around. He has never been named Doug.)'],
};
const WRITER = {
  3: ['I\'m writing a screenplay. It\'s about a city. And the city is... also a character.', 'Nobody has ever done this. Please don\'t look that up.'],
  4: ['Second act problems. My villain is a raccoon who runs a government. My producer says it\'s "not believable."', 'My producer lives in Green Shire. His lawn gnomes are on strike.'],
  5: ['Rewrite. Now it\'s about a cop who just wants one normal day. It\'s a tragedy. It\'s also a comedy. It\'s a Tuesday.'],
  6: ['New draft. A duck sees something terrible and doesn\'t tell anyone for a week because she\'s scared.', 'It was too sad, so I gave her friends. Is that cheating? Friends feel like cheating.'],
  7: ['The twist: the developer loved the place all along. Too much. The wrong way.', 'Nobody will believe it. People love things the wrong way all the time. That\'s exactly why nobody will believe it.'],
  8: ['FADE IN: a park. A sprout. A duck says "good morning." FADE OUT.', 'That\'s the whole movie. I cried typing it. Juniper cried reading it. Tad cried because we were crying.'],
};
const ROSA = {
  3: ['First date! He\'s nice. He\'s been telling me about his sourdough starter for forty minutes.', 'Its name is Gerald. Like the goose king? He says it\'s a coincidence. He said it fast.'],
  4: ['Second date. Same table. He brought a photo of Gerald. The bread. And then, separately, the goose. For comparison.'],
  5: ['Third date. I told him I work at the DMV. He asked me my favorite form. NOBODY asks me my favorite form.', '(whispering) It\'s the change-of-address. It\'s so hopeful.'],
  6: ['He wants me to meet Gerald. The bread. In person. I said yes. I\'m nervous. What if Gerald doesn\'t like me?'],
  7: ['Gerald rose.'],
  8: ['We\'re marching in the parade together. With Gerald. In a little wagon.', 'The goose saluted us at the fountain. Theo cried. Gerald rose a little more.'],
};
const THEO = {
  3: ['It\'s going great, I think. She hasn\'t asked about my starter, so I\'m covering it thoroughly. Preemptively.', '(whispering) Is it weird that I named it Gerald? I named it BEFORE the goose. Before.'],
  4: ['She laughed at the goose photo. A real laugh. I\'m going to frame the photo. And the laugh, somehow.'],
  5: ['She knows every form number by heart. She said "27B/6" and I felt my heart get stamped.'],
  6: ['She\'s meeting Gerald tomorrow. If Gerald doesn\'t rise, I don\'t know what I\'ll do. Probably also not rise.'],
  7: ['Gerald rose.'],
  8: ['Rosa says she\'s naming our next starter "Steven." I don\'t know why. She says a squirrel told her it\'s a good name.'],
};
const MARV = {
  3: ['"The usual."', '...That\'s all I say. Every morning, six years. She hands me something. I drink it.', 'I don\'t know what the usual is. I don\'t think she does either. It\'s the most honest relationship I have.'],
  4: ['Today the usual was a hot chocolate with one ice cube in it. One. I\'ve never felt so seen.'],
  5: ['Today the usual was a glass of water with a lemon beside it. Not in it. Beside it. She said, "You\'ll understand later."'],
  6: ['Today the usual came in a mug shaped like a duck. I asked if that meant something. She said, "The usual always means something."'],
  7: ['Today I asked for "the unusual." She looked at me for a long time. I went home. I came back. I said "the usual." Things are fine now.'],
  8: ['Today she handed me an empty cup and said "go to the parade." So I\'m going.', 'It\'s the usual.'],
};
const DOT = {
  3: ['I came in for the WiFi in 2017. I don\'t own a computer. I just like knowing it\'s there.', 'Raccoons with a government, now. In MY day raccoons had a dumpster and a dream.'],
  4: ['Raccoon budget\'s balanced. Mine isn\'t. I\'m not saying I want them running things. I\'m saying I want their accountant.'],
  5: ['They had Officer Grumble on. Well, a photo of him. Sitting on a bench. Smiling. I didn\'t know his face did that.'],
  6: ['Parade and a groundbreaking on the same day? That\'s like a wedding and a funeral in one church. Somebody\'s gonna cry in the wrong pew.'],
  7: ['"Down where?" Ha! That reporter\'s been saying it for an hour. Chet Vance, Channel 4. Hair like a helmet. Questions like a toddler.', 'I\'ve written him eleven letters. I\'ve mailed zero. That\'s called restraint.'],
  8: ['A duck said good morning to the weatherman. He\'s still crying. On air. Best TV I\'ve seen since 1985.', 'Chet Vance is covering the parade. I\'m bringing all eleven letters. I\'m going to hand him one. Maybe two. Let\'s not get crazy.'],
};
const BEA = {
  3: ['Zzz...', '(She\'s asleep on a textbook called URBAN PLANNING: WHY.)'],
  4: ['Zzz... ...motion to adjourn... seconded... zzz...'],
  5: ['...needs three stamps... zzz... the pigeon wants a dental plan... zzz...'],
  6: ['...good morning... zzz... quack...'],
  7: ['...it was down there before any of us... zzz...', '(She frowns in her sleep. Then she relaxes, as if someone patted her head.)'],
  8: ['Hm? Wha? Is it over? I slept through the whole thing, didn\'t I.', '...Was it good? It feels like it was good.'],
};

defineMap('city_cafe', {
  name: 'The Daily Grind', w: 22, h: 15, music: 'cafe', ground: T.WOOD,
  build(m) {
    room(m, { w: 22, h: 15, floor: T.WOOD, wall: 'brick', doorX: 10, to: 'city', spawn: 'fromCafe' });
    m.rect(T.TILE, 1, 3, 9, 2);

    // ---- back wall
    const MENU = {
      3: ['Above the counter, the chalkboard menu:', 'COFFEE. COFFEE (BIGGER). COFFEE (EMOTIONAL). LATTE (LEAF OR FACE, JUNIPER DECIDES).', 'THE USUAL — ask Juniper — price varies by mood.'],
      6: ['The chalkboard menu has a new line, in careful handwriting: "DUCKS: water, on the house. Bread NOT on the house (it\'s bad for them)."'],
      8: ['The chalkboard menu: PARADE SPECIAL — ICED ANYTHING, TO GO, GO GO GO.', 'In the corner, someone has drawn a tiny sprout.'],
    };
    wall(m, 'city_menuboard', 3, { w: 4, dx: -8 }, null);
    wall(m, 'city_clock', 8, {}, null);
    wall(m, 'city_poster', 12, { kind: 'cafe' }, ['A framed photo: "THE DAILY GRIND — EST. 1998." Juniper, unsmiling, holding a mug.', 'She looks exactly the same. Exactly. Not "hasn\'t aged a day." Exactly the same.']);
    wall(m, 'window', 13, { curtain: '#5a8a4a' }, {
      3: 'Downtown honks by. A pigeon on the sill looks at you, then at the pastry case, then back at you. He\'s doing math.',
      5: 'The pigeon on the sill now wears a tiny pin: LOCAL 212. He\'s on break. He wants you to know he\'s on break.',
      8: 'Out the window, a float shaped like a giant acorn rolls past. Somebody has written STEVEN on it.',
    });
    wall(m, 'city_poster', 15, { kind: 'film' }, {
      3: ['OPEN MIC THURSDAY!', 'Last week: one poem, two guitars, and a man who read his grocery list with great intensity. Standing ovation.'],
      8: 'OPEN MIC THURSDAY — CANCELLED FOR PARADE. RESCHEDULED: ALSO THE PARADE.',
    });
    wall(m, 'window', 18, { curtain: '#5a8a4a' }, {
      3: 'A view of the street. Somebody is parallel parking. It\'s been eleven minutes. The whole café is quietly rooting for her.',
      5: 'The parallel parker is still out there. She has gotten one wheel onto the curb and is reconsidering everything. Over by the sofa, Tamale lets out one small, supportive whine.',
      8: ['The parallel parker did it. Six inches from the curb. Perfectly straight. The whole café stood up and applauded.', 'She came in, untied one chihuahua, said "I\'m sorry, it was a very hard spot," and left for the parade in tears.'],
    });
    wall(m, 'city_poster', 20, { kind: 'notice' }, {
      3: 'LOST: SILVER KAZOO. Sentimental value. Answers to nothing. It\'s a kazoo.',
      6: ['LOST: SILVER KAZOO.', 'Someone has added: "a duck was looking at it in the window of the thrift store. very interested. just saying."'],
    });

    // ---- behind the counter
    L(m, 'shelf', 1, 3, { w: 2, seed: 4, color: '#c8a878' });
    L(m, 'counter', 3, 3, { w: 4, top: '#d8d0c4', color: '#5a3a2a' });
    P(m, 'city_espresso', 4, 3, {});
    P(m, 'city_trinket', 6, 3, { kind: 'cups', on: 'counter' });
    P(m, 'fridge', 8, 3, { color: '#dfe8ec' });
    L(m, 'counter', 9, 4, { w: 1, top: '#d8d0c4', color: '#5a3a2a' });
    P(m, 'plant', 9, 3, {});
    m.solid(9, 3, 1, 2);
    person(m, 'juniper', 7, 4, LOOK.barista, 'down', juniperTalk);
    person(m, 'tad', 3, 4, LK.tad, 'down', talk('Tad', TAD));

    // ---- front counter: register | pastry case | pick-up
    L(m, 'counter', 1, 5, { w: 3, top: '#d8d0c4', color: '#5a3a2a' });
    L(m, 'city_case', 4, 5, { w: 3 });
    L(m, 'counter', 7, 5, { w: 3, top: '#d8d0c4', color: '#5a3a2a' });
    m.solid(1, 5, 9, 1);
    P(m, 'register', 2, 5, {});
    ex(m, 2, 5, 'The register drawer is open a crack. Inside, a sticky note in Juniper\'s handwriting: "Tad — breathe."');
    ex(m, 1, 5, ['Behind the counter: bags of beans. "BLEND NO. 7 — notes of chocolate, smoke, and a long winter you don\'t talk about."',
      'The espresso machine is older than Tad. It hisses like it knows something. Juniper pats it sometimes. It purrs.',
      'The milk fridge holds milk, oat milk, almond milk, and a carton labeled just "MILK?" The clock above it is ten minutes fast. Everybody here knows. Everybody is still late.']);
    const CASE = {
      3: ['The pastry case: croissants, a donut with opinions, scones with raisins in them against their will.', 'And one muffin nobody has chosen in days. It\'s trying its best.'],
      5: 'The pastry case. The lonely muffin is gone. A note where it sat: "SOMEBODY CHOSE ME. — M."',
      8: 'The pastry case has turtle-shaped cookies today. The icing on their shells is very carefully done.',
    };
    ex(m, 4, 5, g => [].concat(pick(g.state, CASE), pick(g.state, MENU)), { w: 3 });
    P(m, 'city_trinket', 8, 5, { kind: 'tipjar', on: 'counter' });
    m.check(8, 5, function* (g) {
      yield g.say(null, 'A tip jar. The label says "TIPS FOR TAD\'S CONFIDENCE." Inside: four coins, a button, and a drawing of a thumbs-up.');
      if (g.state.coins < 1) return;
      const i = yield g.ask('Drop in a coin?', ['Yes', 'No']);
      if (i !== 0) return;
      g.coins(-1); g.set('city.cafe.tipped', (g.flag('city.cafe.tipped') || 0) + 1);
      yield g.say(null, '*clink.* Somewhere behind the counter, Tad stands a little straighter.');
      yield* chime(g, 'pip', 'Smart. Confidence is a growth market.');
    });
    P(m, 'city_trinket', 9, 5, { kind: 'cups', on: 'counter' });
    ex(m, 9, 5, {
      3: ['Cups waiting at PICK UP. Names in marker: "SHELBY." "HAZLE." "SPYKE."', 'None of these are for you. All of these are for you.'],
      4: 'Cups at PICK UP: "SHELBY." "HAZLE." "SPYKE." "PIPP." Tad is trying.',
      6: 'Cups at PICK UP: "SHELLY." "HAZEL." "SPIKE." "PIP." "QWACK." Tad is getting there.',
      8: 'One cup at PICK UP. It just says "THE PARK." Nobody has picked it up. Nobody is going to.',
    });

    // ---- the line
    P(m, 'sign', 1, 8, { face: '#fbf6e8' });
    ex(m, 1, 8, 'A little sign: "PLEASE WAIT HERE UNTIL CALLED." Someone added: "(he will call you eventually) (be strong)."');
    person(m, 'q1', 3, 7, LOOK.commuter1, 'up', function* (g) { yield* talk(stage(g.state) >= 8 ? 'Howard' : 'Man in Line', Q1)(g); });
    person(m, 'q2', 3, 8, LOOK.commuter3, 'up', talk('Woman in Line', Q2));
    person(m, 'q3', 3, 9, LOOK.techbro, 'up', talk('Founder', Q3, function* (g, st) {
      if (st === 3) yield* chime(g, 'spike', 'I\'ve been in a line. In 2015 I waited four hours to be judged by a man in a bow tie. I won. The line was still worse.');
      if (st === 4) yield* chime(g, 'pip', 'Love a pivot. I pivoted four times this morning. I\'m facing the exact way I started. That\'s called a full pivot.');
    }));
    person(m, 'marv', 10, 6, LK.marv, 'left', talk('Marv', MARV, function* (g, st) {
      if (st === 3) yield* chime(g, 'spike', 'I\'ll have whatever he\'s having.');
      if (st === 3 && g.inParty('spike')) yield g.say('Marv', 'Nobody knows what I\'m having. Good luck. Truly.');
    }));

    // ---- TV corner
    P(m, 'tv', 10, 3, {});
    ex(m, 10, 3, NEWS);
    person(m, 'dot', 10, 5, LK.dot, 'up', talk('Dot', DOT));

    // ---- window table + screenwriter
    P(m, 'table', 13, 4, { color: '#8a5a3c', mug: false });
    P(m, 'city_trinket', 13, 4, { kind: 'vase', on: 'table' });
    P(m, 'chair', 12, 4, { color: '#5a3a2a' }); P(m, 'chair', 14, 4, { color: '#5a3a2a' });
    ex(m, 13, 4, 'An empty window table with one flower in a jar. Somebody gets dumped at this table about once a week. Juniper has started bringing over a free scone before they sit down.');
    seat(m, 19, 3, '#5a3a2a');
    P(m, 'table', 19, 4, { color: '#8a5a3c' });
    P(m, 'city_trinket', 19, 4, { kind: 'laptop', on: 'table' });
    ex(m, 19, 4, {
      3: 'The writer\'s laptop: "INT. CAFÉ — DAY. A TURTLE walks in. She orders nothing. She sees everything." Hm.',
      5: 'The laptop: "DRAFT 14." The title is now just a question mark. Then a second, smaller question mark.',
      8: 'The laptop screen just says "FADE IN." There is a tear stain on the trackpad.',
    });
    person(m, 'writer', 19, 3, LOOK.writer, 'down', talk('Ezra', WRITER, function* (g, st) {
      if (st === 6) { yield* chime(g, 'quack', 'It\'s not cheating.'); }
      if (st === 3) yield* chime(g, 'shelly', 'I see some things.');
    }));

    // ---- first date
    rug(m, 11, 7, 5, 3, '#a84a5a');
    P(m, 'table', 13, 8, { cloth: '#f4ece0', mug: false });
    P(m, 'city_trinket', 13, 8, { kind: 'vase', on: 'table' });
    seat(m, 12, 8, '#7a4a3a'); seat(m, 14, 8, '#7a4a3a');
    ex(m, 13, 8, 'A candle and a basket of bread rolls. Theo keeps rotating the basket so the best roll faces Rosa.');
    person(m, 'rosa', 12, 8, LOOK.date1, 'right', talk('Rosa', ROSA));
    person(m, 'theo', 14, 8, LOOK.date2, 'left', talk('Theo', THEO, function* (g, st) {
      if (st === 8) yield* chime(g, 'hazel', 'I DID tell her. It\'s the best name. Feed it every day and tell it it\'s doing great. That\'s the whole secret. That\'s how you get a tree.');
    }));

    // ---- sleeping student
    seat(m, 16, 8, '#5a3a2a');
    P(m, 'table', 17, 8, { color: '#a87a4a' });
    P(m, 'city_trinket', 17, 8, { kind: 'book', on: 'table' });
    P(m, 'chair', 18, 8, { color: '#5a3a2a' });
    ex(m, 17, 8, 'URBAN PLANNING: WHY. Chapter 6, "Parks: Load-Bearing?", is highlighted so hard the page is see-through.');
    person(m, 'bea', 16, 8, LK.bea, 'right', talk('Bea', BEA), { face: false });

    // ---- reading nook
    P(m, 'bookshelf', 20, 6, { seed: 12 });
    ex(m, 20, 6, {
      3: 'TAKE A BOOK, LEAVE A BOOK. Somebody has taken every book except "So You Married A Raccoon (Revised Edition)."',
      4: 'TAKE A BOOK, LEAVE A BOOK. The raccoon book is gone. A note: "FOR RESEARCH. — The Council."',
      7: 'TAKE A BOOK, LEAVE A BOOK. Someone left forty copies of "SYNERGY: Aligning Your Heart With Your Roadmap." Nobody has taken one.',
    });
    P(m, 'plant', 20, 9, {});
    P(m, 'sofa', 19, 12, { color: '#6a8a5a', pillow: '#f2c43a' });
    ex(m, 18, 12, 'A squashy green sofa with a dent the exact shape of someone who has been sitting here since the 90s. They\'re just not in it right now.', { w: 3 });
    P(m, 'plant', 16, 3, {});
    // Tamale: a chihuahua leashed to the sofa while his person parallel parks (window, x18). Collected at stage 8.
    m.npc('ci_tamale', 17, 12, {
      ...critter('chihuahua'), dir: 'right', when: s => stage(s) < 8,
      talk: function* (g) {
        const st = stage(g.state);
        yield g.say(null, pick(g.state, {
          3: ['(A chihuahua in a cable-knit sweater, leashed to the sofa leg. His tag: "TAMALE. MY PERSON IS PARKING THE CAR. SHE WILL BE RIGHT BACK.")', '(Out the window, someone is still trying to parallel park. Tamale watches every attempt. He believes in her completely.)'],
          4: '(Tamale has been here for days. Juniper has opened a tab for him. It\'s all water. He tips in eye contact.)',
          5: '(Tamale is watching the window. His person has gotten one wheel onto the curb. His whole body is wagging, starting from the tail and working forward.)',
          6: g.inParty('quack') ? '(Tamale sees Quack and barks once, then looks horrified at himself. Quack nods. Tamale nods back. Something has been settled.)' : '(Tamale is asleep with one eye open, pointed at the window.)',
          7: '(Tamale is trembling, but not from cold. He has one ear pressed to the floorboards. Juniper has put a second, smaller sweater on over the first.)',
        }));
        if (st <= 4) yield* chime(g, 'spike', 'Toy Group. I beat three of his cousins at Regionals. He knows. Look at him. He knows.');
      },
    });

    // ---- left side: condiments, notices, bins
    L(m, 'counter', 5, 11, { w: 2, top: '#f4ece0', color: '#8a5a3c' });
    P(m, 'city_trinket', 5, 11, { kind: 'cups', on: 'counter' });
    ex(m, 5, 11, 'The milk & sugar station. Fourteen kinds of sweetener. One of them is just a sugar cube wearing a tiny paper tuxedo.', { w: 2 });
    P(m, 'noticeboard', 2, 12, {});
    ex(m, 1, 12, {
      3: ['COMMUNITY BOARD: "Guitar lessons. I know one song. By the end, so will you." "ROOM FOR RENT. It\'s a closet, but a confident closet."', '"FREE: Mystery Bag. Opened. Still a mystery."'],
      5: 'COMMUNITY BOARD: "PIGEON UNION LOCAL 212 — SOLIDARITY BAKE SALE. Bread crumbs only. We know what we like."',
      8: 'COMMUNITY BOARD: "PARADE VOLUNTEERS NEEDED." Every slot is filled. The last one just says "the park (+1)."',
    }, { w: 3 });
    P(m, 'trashcan', 8, 13, { color: '#5a5a70' });
    ex(m, 8, 13, ['Three bins: TRASH. RECYCLING. COMPOST. Taped above them, in Juniper\'s handwriting: "IF YOU HAVE TO ASK, IT\'S TRASH."', 'Underneath, in Tad\'s handwriting: "sorry"']);
    P(m, 'newsbox', 14, 13, { color: '#e84a52' });
    ex(m, 14, 13, {
      3: 'BELLWETHER BUGLE: "RACCOONS PASS TRASH TAX; CITY HALL \'LOOKING INTO IT\'"',
      4: 'BELLWETHER BUGLE: "RACCOON BUDGET BALANCED; MAYOR\'S OFFICE DEMANDS TO KNOW HOW"',
      5: 'BELLWETHER BUGLE: "PERMIT SHOWDOWN AT LUMEN SITE; VENDING MACHINE NOW A NOTARY"',
      6: 'BELLWETHER BUGLE: "LUMEN GROUNDBREAKING SET FOR PARADE DAY — \'SYNERGY,\' SAYS LUMEN"',
      7: 'BELLWETHER BUGLE: "LUMEN CEO \'WENT DOWN,\' SOURCES SAY. DOWN WHERE? (SEE P. 4)" — page 4 is blank except for "ow."',
      8: 'BELLWETHER BUGLE: "PARADE GOES ON. SPROUT SPOTTED. DUCK SAYS GOOD MORNING."',
    });
    P(m, 'plant', 12, 13, {});
    P(m, 'plant', 1, 10, {});
    m.present(1, 13, 'city_bagel', 'city.p.cafe_corner');
  },
});

// =====================================================================================
// 2. GUS'S CORNER STORE
// =====================================================================================
const GUS = {
  3: g => g.inParty('pip')
    ? ['Gus\'s Corner Store. I\'m Gus. That\'s the corner.', 'And you brought HIM in. The bag guy. In my store. Where things have names.']
    : ['Gus\'s Corner Store. I\'m Gus. That\'s the corner.', 'The raccoons took the bag guy? ...They\'ll be fair. They\'re very fair. That\'s what worries me.',
      'He had a stand out front, before he moved to the park. "Mystery Bags." I kept the rain off his cart. Don\'t tell him. He\'ll make it weird.'],
  4: ['The bag guy\'s back. Good. His cart\'s still out front. Sign still says "BACK IN 5." He put that up in the spring.',
    'I bought a Mystery Bag before he left. To support local business. It had a smaller Mystery Bag in it.', 'I haven\'t opened that one. I\'m not ready.'],
  5: ['Raccoons came in for string. "Official business." Paid in exact change. Bottle caps, but exact.', 'I gotta say, as customers? Better than most people.'],
  6: ['I opened the smaller Mystery Bag.', '...', 'It was a coupon for a Mystery Bag. I respect him so much and I hate it.'],
  7: ['Ground\'s been humming under the store. The cans on aisle two shuffle forward a little every night. I push \'em back in the morning.', 'We have an understanding, me and the cans.'],
  8: ['Parade day! Selling flags, sunscreen, and — don\'t tell anyone — Mystery Bags. He left me the franchise.', 'I don\'t know what\'s in them. That\'s the product.'],
};
function* gusTalk(g) {
  const st = stage(g.state), k = 'city.store.gus' + st;
  if (!g.flag(k)) {
    g.set(k);
    yield* talk('Gus', GUS)(g);
    if (g.inParty('pip')) {
      yield g.say('Pip', st >= 6 ? 'Gus! Buddy! Partner! How\'s my franchise?' : 'Gus! My biggest competitor!');
      yield g.say('Gus', st >= 6 ? 'It\'s not a franchise, it\'s a box of bags. ...It\'s doing great.' : 'I\'m not your competitor. I\'m a store.');
      if (st < 6) { yield g.say('Pip', '...Partners?'); yield g.say('Gus', 'Buy something.'); }
    }
  } else {
    yield g.say('Gus', g.random([
      'Back again. What do you need. Don\'t say "a mystery."',
      'Lou\'s been "due" since I opened this store. Don\'t buy him a ticket. It only encourages the numbers.',
      'Receipt likes you. I can tell. She\'s ignoring you specifically.',
      'Hot dogs have been rolling since Tuesday. Not this Tuesday. They\'re fine. The rolling keeps them honest.',
    ]));
  }
  yield g.shop('city_store');
}
const SODA = {
  3: ['These two sodas are the same brand, same flavor, same size, same price.', 'But one of them is on the left. I need to be sure.'],
  4: ['I bought the left one yesterday. Today I\'m giving the right one a chance. It\'s only fair.'],
  5: ['The right one was the same. Exactly the same. I don\'t know how to feel about that.'],
  6: ['I\'ve moved on to waters. One says "spring." One says "natural spring."', 'I\'ve been standing here since lunch. I think the second one is just bragging.'],
  7: ['The ground hummed and both sodas fizzed at the exact same time. I think they\'re connected. I think everything is connected.'],
  8: ['I bought both. I\'m drinking them at the same time at the parade.', 'I\'ve grown.'],
};
const LOU = {
  3: ['Scratch... nothing. Scratch... nothing. Scratch...', 'One more. My numbers are due. My numbers have been due since 1994.'],
  4: ['Won two dollars! Spent it on two more tickets. Economically, I\'m in a holding pattern.'],
  5: ['Asked the cat for numbers. She sat on 4, 7, and a coffee lid. So I\'m playing 4, 7, and lid.'],
  6: ['LID CAME UP. LID CAME UP!', '...It was a free coffee. I\'ll take it. I\'m a lottery guy. I take what comes.'],
  7: ['Haven\'t scratched a ticket in two days. The ground\'s hurting. Felt rude to be scratching at things.', 'Gus says it\'s the most sensible thing I\'ve said since 1994.'],
  8: ['Didn\'t buy a ticket today. The parade\'s free. Felt like winning anyway.', 'Don\'t tell Gus. He\'ll worry about me.'],
};
const KIDQ = {
  3: { q: 'If I buy Receipt, do I get a receipt?', c: ['Yes', 'No', '(Think about it)'], a: ['I KNEW it. I\'m saving up. I have nine coins and a button.', 'Then she\'s not for sale?? ...Good. Good. She shouldn\'t be.', 'You thought for a REALLY long time. I like that. Gus just yelled "NOBODY BUYS THE CAT."'] },
  4: { q: 'If the raccoons have a government and we have a government, is it two governments? Do they fight?', c: ['They argue', 'They share', '(Think about it)'], a: ['Like my mom and dad about the thermostat!', 'Like my brother and me with the good controller! ...Never mind. We fight.', 'You\'re really slow at answering. Is that a turtle thing? It\'s cool.'] },
  5: { q: 'If you need a permit to build a thing, do you need a permit to build the permit?', c: ['Yes', 'No', '(Think about it)'], a: ['Then who makes the FIRST permit?! I have to sit down.', 'Then permits are just... allowed? Anyone can make one? I\'m making one. For candy.', 'Same. I\'ve been thinking about it since lunch.'] },
  6: { q: 'Do ducks have teeth?', c: ['No', 'Yes', 'Ask the duck'], a: ['Then how do they eat bread!', 'WHAT. Where?!', 'Can I? ...Ms. Duck? Do you have teeth?'] },
  7: { q: 'If the ground is humming, is the ground happy? My grandpa hums when he\'s happy.', c: ['It\'s hurt', 'It\'s happy', '(Think about it)'], a: ['Oh. ...Is someone helping it?', 'I knew it! Grandpa\'s always right.', 'Me too. I put my ear on the floor in aisle two. It sounds sad. Like a cello.'] },
  8: { q: 'I saw the sprout by the Old Oak! Is it gonna be a tree? How long does it take?', c: ['Sixty years', 'Tomorrow', '(Think about it)'], a: ['Okay! I\'ll bring a snack.', 'I\'m staying up!!', 'Gus says "a while." That\'s also not an answer.'] },
};
function* kidTalk(g) {
  const st = stage(g.state), q = pick(g.state, KIDQ);
  yield g.say('Ollie', 'Excuse me! Excuse me! Can I ask a question? It\'s important. It\'s REALLY important.');
  const i = yield g.ask('Ollie', q.q, q.c);
  if (st === 6 && i === 2 && g.inParty('quack')) { yield g.say('Ollie', q.a[2]); yield g.say('Quack', 'No teeth. Just... determination.'); return yield g.say('Ollie', 'That\'s SO much cooler than teeth.'); }
  if (st === 7 && i === 0) { yield g.say('Ollie', q.a[0]); return yield* chime(g, 'shelly', 'Yes. We\'re listening.'); }
  yield g.say('Ollie', q.a[i] || q.a[0]);
}
const RUMMAGE = {
  4: ['Councilraccoon Rummage. Raccoon Municipal Government. Official business.', 'I am procuring string. For the ribbon-cutting of our new pothole. It is a very good pothole.'],
  5: ['Your permit needed our seal. Our seal is a bottle cap. The Mayor breathed on it. It\'s binding. Also slightly damp.'],
  6: ['The Council has voted to recognize the duck. Unanimously. Well, eleven to one. Doug abstained. Doug always abstains.'],
  7: ['The Council has moved to higher ground. A dumpster behind the bank. It\'s temporary. It\'s also very nice.'],
  8: ['The Council marches today. We have a float. It is a trash can. It is a very clean trash can. We are very proud.'],
};

defineMap('city_store', {
  name: 'Gus\'s Corner Store', w: 18, h: 15, music: 'cafe', ground: T.TILE,
  build(m) {
    room(m, { w: 18, h: 15, floor: T.TILE, wall: 'plain', doorX: 8, to: 'city', spawn: 'fromStore' });
    m.rect(T.WOOD, 13, 3, 4, 2);

    // ---- back wall
    wall(m, 'city_poster', 2, { kind: 'lotto' }, null);
    wall(m, 'window', 5, { curtain: '#c8443a' }, {
      3: 'Out the back window: an alley, a dumpster, and a raccoon reading a clipboard with great seriousness.',
      5: 'Out the back window: the alley dumpster has a little sign on it now. "COUNCIL ANNEX — BY APPOINTMENT."',
      8: 'Out the back window: the alley is empty. Everyone\'s at the parade. Even the dumpster seems to be leaning that way.',
    });
    wall(m, 'city_poster', 9, { kind: 'notice' }, ['A sign: "NO SHIRT, NO SHOES, NO SERVICE."', 'Underneath, in a different pen: "shells ok — Gus"']);
    wall(m, 'city_clock', 11, {}, null);
    wall(m, 'city_poster', 15, { kind: 'cat' }, null);

    // ---- back wall stock
    L(m, 'shelf', 1, 3, { w: 4, seed: 11 });
    ex(m, 1, 3, ['Bread, peanut butter, and eleven kinds of crackers. One box says "CRACKERS (FANCY)." The box next to it says "CRACKERS (NORMAL, NOT JEALOUS)."'], { w: 4 });
    for (const x of [6, 7, 8]) P(m, 'fridge', x, 3, { color: '#d8eef4' });
    ex(m, 6, 3, {
      3: ['The drinks cooler. Sodas, juice boxes, energy drinks. A crayon drawing is taped to the glass: "GUS + RECEIPT," with a heart.', 'Receipt has been drawn twice the size of Gus. Accurate.'],
      7: 'The drinks cooler hums along with the floor. In harmony, actually. It\'s kind of beautiful.',
    }, { w: 3 });
    L(m, 'shelf', 10, 3, { w: 3, seed: 23 });
    ex(m, 10, 3, 'Soup, beans, and one dented can with no label. Gus calls it "the can." Nobody has bought the can. Gus would be sad if anyone did.', { w: 3 });
    P(m, 'city_basket', 12, 4, { shop: true });
    m.solid(12, 4, 1, 1);
    ex(m, 12, 4, 'A stack of red shopping baskets. The bottom one has been here since 1991 and has never held a single item. Gus says it holds the other baskets. Gus says that counts.');

    // ---- the counter
    L(m, 'shelf', 13, 3, { w: 4, seed: 37, color: '#e8d8c0' });
    person(m, 'gus', 15, 4, LOOK.gus, 'down', gusTalk);
    L(m, 'counter', 13, 5, { w: 4, top: '#e8e0d0', color: '#8a4a3a' });
    m.solid(13, 5, 4, 1);
    P(m, 'city_trinket', 13, 5, { kind: 'dish', on: 'counter' });
    ex(m, 13, 5, 'A penny dish: TAKE A PENNY, LEAVE A PENNY. Somebody once took the whole dish. It came back a week later with a note: "sorry. rough week."');
    P(m, 'register', 14, 5, {});
    ex(m, 14, 5, {
      3: 'The register. Taped to it: "IOU 40¢ — P." and, beneath that, "IOU 40¢ x 12 — THE COUNCIL (it\'s the same 40¢)."',
      6: 'The register. The IOUs are gone. Taped there instead: a Mystery Bag coupon, framed.',
    });
    P(m, 'city_cat', 16, 5, { on: 'counter', when: s => stage(s) < 8 });
    P(m, 'city_cat', 16, 5, { on: 'counter', hat: true, when: s => stage(s) >= 8 });
    m.check(16, 5, function* (g) {
      const st = stage(g.state);
      yield g.say(null, pick(g.state, {
        3: ['Receipt, the store cat, sits on the counter guarding the register from nothing.', 'She has never caught a mouse. She once caught a lottery ticket. It won four dollars. She\'s on salary now.'],
        4: 'Receipt is asleep on a stack of raccoon IOUs. She considers them hers now. Legally, Gus says, she may be right.',
        5: 'Receipt is sitting on the newspaper, exactly on top of the crossword. Lou needs one more answer. Lou will not be getting it.',
        6: g.inParty('quack') ? 'Receipt is staring at Quack. Quack is staring at Receipt. Nobody blinks. Respect is established.' : 'Receipt is staring at the door like she\'s expecting a duck.',
        7: 'Receipt\'s ears twitch at the humming floor. She puts one paw flat on the counter, firmly. Holding it still.',
        8: 'Receipt is wearing a tiny parade hat. She did not consent to the hat. She is enduring the hat with tremendous dignity.',
      }));
      const i = yield g.ask('Pet Receipt?', ['Pet', 'Leave her be']);
      if (i !== 0) return;
      if (!g.flag('city.store.petted')) { g.set('city.store.petted'); yield g.say(null, 'Receipt allows it. Once. Precisely once. She makes a note.'); }
      else yield g.say(null, 'Receipt looks at your hand, then at you, then at the "NO SERVICE" sign. Message received.');
      if (st >= 4) yield* chime(g, 'hazel', 'She looked at me like I owe her money. Do I owe her money? I owe a lot of people acorns. Not money.');
    });
    person(m, 'lou', 12, 6, LK.lou, 'right', talk('Lou', LOU, function* (g, st) {
      if (st === 4 || st === 5) yield* chime(g, 'pip', 'You know what has better odds than a scratch ticket? A Mystery Bag. Nobody knows the odds. That\'s what makes them such good odds.');
    }));

    // ---- aisles
    L(m, 'shelf', 1, 7, { w: 4, seed: 51 });
    ex(m, 1, 7, ['AISLE 1: Snacks. The chips are arranged by crunch. Gus did it with a stopwatch and a microphone.'], { w: 4 });
    L(m, 'shelf', 6, 7, { w: 4, seed: 63 });
    ex(m, 6, 7, {
      3: 'AISLE 2: Canned goods, every label facing out. Gus does it at 6 AM with a ruler and the radio on low. It is the only quiet part of his day. Do not touch the cans.',
      7: 'AISLE 2: The cans have all shuffled forward an inch, toward the park. Every single one.',
    }, { w: 4 });
    L(m, 'shelf', 1, 11, { w: 4, seed: 77, color: '#e8d8c8' });
    ex(m, 1, 11, 'AISLE 3: Party supplies. Balloons, poppers, stink bombs, and a single water balloon labeled "EMOTIONAL USE ONLY."', { w: 4 });
    L(m, 'shelf', 6, 11, { w: 4, seed: 89, color: '#e8d8c8' });
    ex(m, 6, 11, {
      3: 'AISLE 4: Bird seed, bread crumbs, fancy crackers. A sign: "FOR BEFRIENDING. NOT FOR PIGEONS. (FINE. ALSO FOR PIGEONS.)"',
      5: 'AISLE 4: A pigeon in a tiny union pin is reading the birdseed label with great concentration. He\'s comparing prices. He\'s organized.',
    }, { w: 4 });
    person(m, 'soda', 7, 4, LOOK.commuter2, 'up', talk('Mitch', SODA));
    person(m, 'ollie', 8, 8, LOOK.kid1, 'up', kidTalk);
    m.npc('ci_rummage', 3, 9, { ...critter('raccoon'), dir: 'left', wander: 1, when: s => stage(s) >= 4, talk: talk('Councilraccoon Rummage', RUMMAGE, function* (g, st) {
      if (st > 5 || !g.inParty('pip')) return;
      yield g.say('Councilraccoon Rummage', 'Also: Mr. Pip. The Council notes that your forty coins remain outstanding.');
      yield g.say('Pip', 'Outstanding! Thank you! I work very hard.');
    }) });

    // ---- front of store
    P(m, 'arcade', 16, 8, { color: '#e84a8a' });
    ex(m, 16, 8, {
      3: ['A claw machine. The only prize left: one rubber duck. White, with little blue wingtips.', 'It looks worried. It looks exactly like someone.'],
      6: ['The claw machine is empty. The rubber duck is gone.', 'A note on the glass: "WON. FINALLY. TOOK HER HOME." You choose to believe it.'],
    });
    L(m, 'counter', 11, 10, { w: 2, top: '#e0f4fa', color: '#eef2f2' });
    ex(m, 11, 10, 'The freezer: ice cream, ice pops, and one (1) frozen turkey. Nobody knows when it arrived. Gus says it\'s "for emergencies." He will not elaborate.', { w: 2 });
    P(m, 'newsbox', 16, 11, { color: '#4a7ae8' });
    ex(m, 16, 11, 'BELLWETHER BUGLE. The crossword on top has been finished in three different handwritings. One of them is a paw print.');
    P(m, 'plant', 16, 13, {});
    P(m, 'trashcan', 11, 13, { color: '#5a5a70' });
    ex(m, 11, 13, 'A trash can. Taped to it: "NOT A MYSTERY BAG RETURN." Underlined twice.');
    P(m, 'city_basket', 6, 13, { shop: true });
    ex(m, 6, 13, 'More shopping baskets. One has a hamster-sized handprint in it. A business card is wedged in the weave: "PIP — CEO, MYSTERY."');
    m.present(1, 13, 'crackers', 'city.p.store_aisle');
  },
});

// =====================================================================================
// 3. BELLWETHER GENERAL — hospital
// =====================================================================================
const HEAL_COST = 40;
const NURSE = {
  3: ['Welcome to Bellwether General. Do you have insurance?', '...You\'re a turtle. Do you have a shell? Close enough. Same principle.'],
  4: ['We had a raccoon in earlier. Paper cut. From a tax form. He was very brave about it. He asked for a receipt for the band-aid.'],
  5: ['Officer Grumble came in for "stress." I prescribed one quiet afternoon. He asked if it could be a form. So I made it a form.'],
  6: ['Is that a duck? Ma\'am. Our policy on ducks is the same as our policy on everyone. Take a number. Be patient. Be well.'],
  7: ['Half of Lumen\'s fourth floor came in today with "the hum." Diagnosis: they finally sat down. Treatment: keep sitting.'],
  8: ['Parade day is our busiest day. Sunburns, sprained kazoos, and one man who tried to high-five a moving float.', 'He got his high five. Worth it, he says.'],
};
function* nurseTalk(g) {
  yield* talk('Nurse Ines', NURSE)(g);
  const i = yield g.ask('Nurse Ines', `Full treatment for the whole party is ${HEAL_COST}¢. Shall I?`, ['Yes, please', 'No, thanks']);
  if (i !== 0) return yield g.say('Nurse Ines', 'All right. Try not to get scuffed. That\'s an order. Well, a strong suggestion. The doctors give the orders. When they agree.');
  if (g.state.coins < HEAL_COST) return yield g.say('Nurse Ines', [`That\'s ${HEAL_COST}¢, and you have ${g.state.coins}¢.`, 'I can offer a lollipop and a sincere look. The look is free. The lollipop is also free. Here.']);
  g.coins(-HEAL_COST);
  yield g.say('Nurse Ines', 'Right this way. Shell, quills, tail, the lot.');
  yield g.fade('out', 0.4);
  g.heal();
  yield g.wait(0.5);
  yield g.fade('in', 0.4);
  yield g.say(null, 'Everyone is patched, hydrated, and wearing a sticker. HP and PP fully restored!');
  yield g.say('Nurse Ines', 'Don\'t pick at the sticker.');
  if (g.inParty('spike')) yield g.say('Spike', 'I will be keeping the sticker. For my collection. Of honors.');
}
const PRATT = {
  3: ['We have a turtle in the building. Dr. Osei and I have a professional disagreement.', 'I say the shell is clothing.'],
  4: ['We X-rayed a raccoon. Inside: a folded tax return. Osei says it\'s a "filing system." I say it\'s lunch.'],
  5: ['Osei and I are writing a paper: "How Would A Hedgehog Take A Flu Shot?" We\'re stuck on the abstract. And the method. And the hedgehog.'],
  6: ['We have never treated a duck. Osei says a duck is "basically a pigeon." I said "say that to her face."'],
  7: ['Look at this X-ray. Somebody brought it in from the dig. It\'s the ground under the park.', 'There\'s something down there shaped like a heart.'],
  8: ['We\'re marching in the parade as a giant bandage. I am the gauze.', 'Osei insisted on being the sticky part. I didn\'t fight it. You can\'t fight Osei. She sticks.'],
};
const OSEI = {
  3: ['The shell is not clothing, Pratt. The shell is part of her.', 'Ma\'am. Is the shell... part of you? Legally?'],
  4: ['It was a filing system, Pratt. It had tabs.'],
  5: ['Carefully, Pratt. The answer is "carefully." That\'s the whole paper.'],
  6: ['I would never say that to her face. I said it to YOUR face. That\'s different. That\'s medicine.'],
  7: ['Shaped like a heart, Pratt. With a crack in it. We don\'t have a department for that.', '...We should. Someone should.'],
  8: ['I am the adhesive. It took us three weeks to agree. It was the best three weeks of my career.'],
};
const WALT = {
  3: ['I\'ve been waiting since 2019.', 'Came in for a splinter. It came out on its own in 2021. But by then I\'d invested so much.'],
  4: ['They called "Walter" yesterday. I didn\'t get up. There\'s a Walter who\'s been here since 2018. He deserved it.'],
  5: ['I\'m number 4,112. They\'re on 3,980. I can feel it. I can feel it coming.'],
  6: ['Nurse Ines brought me a cake for my waiting anniversary. Five candles. One for each year, and one for hope.'],
  7: ['The other Walter got called. He went in. He came back out and sat down again. Said he missed us.'],
  8: ['They called my number this morning.', 'I said, "Give it to the kid with the cast." Then I went and watched the parade. Best day of my life. Still have the splinter. In a locket.'],
};
const GORDON = {
  3: ['I asked him how long he\'s been waiting. He said "since 2019."', 'I\'ve been here twenty minutes and I already feel like I owe him something.'],
  4: ['He gave me a tip: bring a pillow, and a hobby. He\'s knitting a scarf. It\'s forty feet long. It\'s gorgeous.'],
  5: ['I\'m knitting now too. Walt\'s teaching me. I\'ve forgotten why I came in. I think I\'m fine. I think I was fine all along.'],
  6: ['Walt\'s scarf passed fifty feet. We measured it in the hallway. Doctors stepped over it. Respectfully.'],
  7: ['If the ground under the park is hurting, who does IT go to? ...Sorry. Waiting rooms make you think.'],
  8: ['Walt gave away his number. I\'ve never seen a braver thing. I wrapped the scarf around both of us and we went to the parade.'],
};
const KEVIN = {
  3: ['My hand is in a pickle jar. It is not stuck.', 'I am choosing to keep it in there until I am seen.'],
  4: ['Still not stuck. I want to be clear. The pickles and I have an arrangement.'],
  5: ['Day three. I\'ve named the pickles. The one by my thumb is Vernon. Vernon knows what he did.'],
  6: ['A nurse offered to help. I said no. This is between me and Vernon.'],
  7: ['The ground hummed and the lid loosened a little. Like the universe was saying, "you can let go now."', 'I didn\'t. But I heard it.'],
  8: ['It came off! On its own! At the exact moment the parade started!', 'I\'m keeping Vernon. Smaller jar, on a shelf, where he can see me and I can see him and we both think about what we\'ve learned.'],
};
const PENNY = {
  3: ['Everybody\'s signing my cast! It\'s the best cast in the whole hospital!'],
  4: ['A raccoon signed my cast! He used a stamp! It says "APPROVED."'],
  5: ['A pigeon signed my cast! It\'s just a footprint, but it\'s a UNION footprint.'],
  6: ['Can the duck sign my cast? With her foot? Please? Please please?'],
  7: ['My cast is almost full. There\'s one spot left. I\'m saving it for something really, really important.'],
  8: ['Mister Walt gave me his number and I got seen and my cast comes off tomorrow!', 'I\'m keeping it forever. Your name\'s on it. Right in the middle.'],
};
function* pennyTalk(g) {
  if (!g.flag('city.hosp.signed')) {
    yield g.say('Penny', ['I broke my arm falling UP the stairs. The doctor said that\'s "rare." I\'m rare!', 'Will you sign my cast?']);
    const i = yield g.ask('Sign Penny\'s cast?', ['Sign it', 'Not now']);
    if (i !== 0) return yield g.say('Penny', 'Okay. The offer stands. I\'ll be in this cast for six weeks. I\'m not going anywhere.');
    g.set('city.hosp.signed');
    yield g.say(null, `${lead(g)} signs the cast, one slow, careful letter at a time. Penny watches every single one.`);
    yield* chime(g, 'hazel', 'Can I sign too? I\'m signing for Steven. He can\'t hold a pen. He\'s an acorn.');
    yield* chime(g, 'spike', '(Spike signs with a flourish that takes up a third of the cast.) You\'re welcome.');
    return yield g.say('Penny', 'This is the best cast in the WHOLE hospital.');
  }
  if (stage(g.state) === 6 && g.inParty('quack') && !g.flag('city.hosp.quacksigned')) {
    g.set('city.hosp.quacksigned');
    yield g.say('Penny', PENNY[6]);
    yield g.say('Quack', '...Okay. Hold still.');
    return yield g.say(null, 'Quack presses one webbed foot to the cast, very gently. Penny makes a sound only dogs can hear.');
  }
  yield* talk('Penny', PENNY)(g);
}
const FENN = {
  3: g => ['I\'m in for observation. I\'ve been observing.', 'Ceiling tile fourteen has a water stain shaped like Florida.'],
  4: ['Ceiling tile fourteen\'s Florida has grown. It\'s reached Georgia. I\'ve informed the nurse. She\'s informed maintenance. Maintenance has informed a bucket.'],
  6: ['I observed a duck walk past my door. I wrote it down. It\'s the most exciting entry in eleven pages.'],
  7: ['The ceiling hums now. Florida ripples a little. I\'ve stopped observing and started worrying. Is that progress?'],
  8: ['They\'re discharging me! I\'ve observed everything there is to observe in this room.', 'I\'m going to go observe the parade. I\'ve heard there\'s a duck.'],
};
function* fennTalk(g) {
  yield* talk('Mr. Fennimore', FENN)(g);
  if (stage(g.state) === 3 && !g.flag('city.hosp.florida')) {
    g.set('city.hosp.florida');
    yield* chime(g, 'shelly', 'My mother lives in Florida.');
    if (g.inParty('shelly')) yield g.say('Mr. Fennimore', '...On the ceiling?');
  }
}
const ALBRIGHT = {
  3: ['Welcome to the gift shop, dear. I\'m Mrs. Whitcomb. I\'ve volunteered here forty-one years.', 'Everything here says "get well." The bear says it loudest.'],
  5: ['We have balloons that say GET WELL SOON. And one that says GET WELL EVENTUALLY. For the realists.'],
  6: ['A duck! Oh, I knew a duck once. Lovely girl. Terrible singer. Brave as anything. You remind me of her, dear.'],
  7: ['Everybody\'s buying blank cards today. Not for anyone in particular.', 'A young man from Lumen bought six and wrote "sorry" in every one before he\'d decided who they were for. I gave him a seventh. On the house.'],
  8: ['Parade day! I\'ve sold every balloon. Forty-one years and that\'s never happened.', 'I sold the last one to a tiny raccoon in a tie. He said it was "for the record." I didn\'t ask which record.'],
};
const SOL = {
  3: ['Mind the wet patch. It isn\'t wet. I just like people to slow down in here.', 'Those little notes around the building? "SOON." "Also hi." That\'s me. Nobody reads a hospital wall unless the wall talks back.'],
  4: ['A raccoon tracked in mud this morning. The footprints were shaped like a signature. I mopped around them. Felt legally binding.'],
  5: ['Dr. Pratt asked who keeps writing on the eye chart. I said, "The eye chart." He wrote that down. He\'s publishing it.'],
  6: ['Mopped a trail of little wet duck footprints just now. Left the last three. Some things you don\'t mop.'],
  7: ['The floor hums under the mop now. So I mop slower. Feels rude to rush a thing that\'s hurting.'],
  8: ['Last note of the day. Taped it to the front door: "CLOSED FOR PARADE. GET WELL. SEE YOU THERE."', 'Thirty years of notes. That one\'s my favorite. Nobody has to wait for it.'],
};
function* albrightTalk(g) {
  const k = 'city.hosp.alb' + stage(g.state);
  if (!g.flag(k)) {
    g.set(k); yield* talk('Mrs. Whitcomb', ALBRIGHT)(g);
    if (stage(g.state) === 6 && g.inParty('quack')) {
      yield g.say('Quack', '(very quietly) ...I\'m not brave. I just didn\'t have anywhere else to be.');
      yield g.say('Mrs. Whitcomb', 'Oh, dear. That\'s all brave ever is. Nobody tells you that part.');
    }
  }
  else yield g.say('Mrs. Whitcomb', 'Back again, dear? Something for someone? Something for you? Both is allowed.');
  yield g.shop('city_giftshop');
}

defineMap('city_hospital', {
  name: 'Bellwether General', w: 24, h: 16, music: 'city', ground: T.TILE,
  build(m) {
    room(m, { w: 24, h: 16, floor: T.TILE, wall: 'lab', doorX: 11, to: 'city', spawn: 'fromHospital' });
    m.rect(T.CARPET, 1, 6, 7, 6);
    m.rect(T.CARPET, 16, 10, 7, 4);

    // ---- waiting room
    wall(m, 'city_poster', 2, { kind: 'heart' }, 'A poster of a cartoon heart giving a thumbs up: "YOUR HEART: IT\'S DOING ITS BEST." A patient has given it a tiny Band-Aid. Nobody has had the heart to take it off.');
    wall(m, 'city_clock', 6, {}, 'The waiting room clock. Someone has taped a note over the numbers: "SOON."');
    m.phone(1, 3);
    P(m, 'tv', 4, 3, {});
    ex(m, 4, 3, {
      3: 'The waiting room TV plays a medical drama. A handsome doctor says "we\'re losing him!" Walt, from his chair: "He\'s fine. It\'s a splinter."',
      5: 'The medical drama has a raccoon guest star now. He\'s playing a surgeon. He\'s actually pretty good.',
      7: 'The TV shows the news: a hole in the ground near the park, very deep, very quiet. The whole waiting room goes quiet with it.',
      8: 'The TV shows the parade, live. Every patient in the waiting room is wearing a paper party hat.',
    });
    P(m, 'vending', 7, 3, { color: '#4a7ae8' });
    m.check(7, 3, function* (g) { yield g.say(null, 'A vending machine. A sign: "PLEASE DO NOT SHAKE. IT REMEMBERS."'); yield g.shop('city_vending'); });
    for (const x of [2, 3, 4, 5, 6]) {
      if (x === 3 || x === 4) seat(m, x, 7, '#5a8ac8'); else P(m, 'chair', x, 7, { color: '#5a8ac8' });
      if (x === 2 || x === 6) seat(m, x, 10, '#5a8ac8'); else P(m, 'chair', x, 10, { color: '#5a8ac8' });
    }
    ex(m, 5, 7, 'An empty chair with a cardigan draped over it. Walt is saving it "for whoever comes in after me." He has saved it every day since 2019. Everybody sits somewhere else, out of respect.');
    ex(m, 4, 10, 'A chair with a magazine on it: "MODERN WAITING — Issue 212: Waiting For The Next Issue."');
    person(m, 'walt', 3, 7, LK.walt, 'up', talk('Walt', WALT, function* (g, st) {
      if (st === 3) yield* chime(g, 'shelly', ['I have outlived four fountains.', 'Waiting is mostly just staying. You are very good at staying.']);
    }));
    person(m, 'gordon', 4, 7, LOOK.commuter4, 'up', talk('Gordon', GORDON));
    person(m, 'kevin', 2, 10, LK.kevin, 'up', talk('Kevin', KEVIN, function* (g, st) {
      if (st <= 4) yield* chime(g, 'hazel', 'Is there an acorn in there? ...No? Then I don\'t see the appeal. Respectfully. Good luck with your jar.');
    }));
    person(m, 'penny', 6, 10, LK.penny, 'up', pennyTalk);
    P(m, 'plant', 1, 13, {}); P(m, 'plant', 7, 13, {});
    P(m, 'bench', 4, 13, { color: '#5a8ac8' });
    ex(m, 4, 13, 'A bench for the overflow. A plaque: "IN MEMORY OF THE OLD WAITING ROOM, WHICH WE ALSO WAITED IN."');

    // ---- reception (U-shaped desk)
    wall(m, 'city_poster', 9, { kind: 'notice' }, null);
    P(m, 'door_in', 17, 2, { color: '#8ad0c8' });
    ex(m, 17, 2, 'STAFF ONLY. Under it, smaller: "SERIOUSLY." Under that, smaller still: "unless you\'re lost. then come in, it\'s fine."');
    wall(m, 'city_poster', 11, { kind: 'cross', big: true, frame: '#3a8a8a' }, null);
    wall(m, 'city_clock', 13, { color: '#3a8a8a' }, null);
    P(m, 'bookshelf', 10, 3, { color: '#8a9aa8', seed: 4 });
    P(m, 'printer', 12, 3, {});
    P(m, 'plant', 13, 3, {});
    L(m, 'counter', 8, 4, { w: 1, top: '#f4f4f0', color: '#5aa8a0' });
    L(m, 'counter', 8, 5, { w: 1, top: '#f4f4f0', color: '#5aa8a0' });
    L(m, 'counter', 14, 4, { w: 1, top: '#f4f4f0', color: '#5aa8a0' });
    L(m, 'counter', 14, 5, { w: 1, top: '#f4f4f0', color: '#5aa8a0' });
    L(m, 'counter', 8, 6, { w: 7, top: '#f4f4f0', color: '#5aa8a0' });
    m.solid(8, 3, 1, 4); m.solid(14, 3, 1, 4); m.solid(8, 6, 7, 1);
    P(m, 'city_trinket', 9, 6, { kind: 'clipboard', on: 'counter' });
    ex(m, 9, 6, ['A sign-in clipboard. NAME: ___ SPECIES: ___', 'The species line has clearly been added recently, in a different pen.']);
    P(m, 'city_trinket', 13, 6, { kind: 'numbers', on: 'counter' });
    m.check(13, 6, function* (g) {
      const st = stage(g.state);
      yield g.say(null, `TAKE A NUMBER. NOW SERVING: ${[3980, 3980, 3981, 3994, 4002, 4112][Math.max(0, st - 3)]}.`);
      if (!g.flag('city.hosp.number')) { g.set('city.hosp.number'); yield g.say(null, 'You take a number: 4,113. Walt, across the room, nods at you solemnly. Welcome to the club.'); }
    });
    person(m, 'nurse', 11, 5, LOOK.nurse, 'down', nurseTalk);

    // ---- exam area
    wall(m, 'city_poster', 15, { kind: 'chart' }, ['An eye chart. Line one: E. Line four: R U O K. Line seven, very small: "WALT, WE KNOW YOU\'VE MEMORIZED IT."','Under that, smaller still: "also hi."']);
    P(m, 'fridge', 16, 3, { color: '#eef4f4' });
    ex(m, 16, 3, 'A medicine fridge. Inside, between the insulin and the vaccines: one juice box, labeled "PENNY. FOR BEING BRAVE. (PRATT: NO.)"');
    wall(m, 'city_lightbox', 19, { film: 'shell' }, {
      3: ['The X-ray lightbox. Left film: a ribcage. Right film: a turtle shell, labeled "MYSTERY — Is it a house? (Pratt) Is it a body? (Osei)."',],
      4: 'The lightbox. A new film: a raccoon. Inside it, very clearly, a folded tax return. Dr. Pratt has circled it and written "lunch?"',
      6: 'The lightbox. A duck\'s wing, old fracture, long healed. The note: "Patient flew anyway."',
      7: 'The lightbox shows something strange: soil, roots, and in the middle, a knot of light with a crack running through it. The label just says "?"',
      8: 'The lightbox shows a sprout. Small, healthy, perfectly ordinary. Someone has drawn a smiley face next to it.',
    });
    person(m, 'pratt', 18, 4, LOOK.doctorA, 'right', talk('Dr. Pratt', PRATT, function* (g, st) {
      if (st === 5) yield* chime(g, 'spike', 'Through a heavily signed waiver.');
    }));
    person(m, 'osei', 20, 4, LOOK.doctorB, 'left', talk('Dr. Osei', OSEI, function* (g, st) {
      if (st === 3 && g.inParty('shelly')) {
        yield g.say('Shelly', ['Yes.', '...And legally, it is my house.']);
        yield g.say('Dr. Osei', 'Then you\'re a homeowner. Pratt! She\'s a homeowner!');
        yield g.say('Dr. Pratt', 'Oh. Well. That changes everything.');
      }
      if (st === 6) yield* chime(g, 'quack', '(very quietly) ...thank you, doctor.');
    }));
    wall(m, 'window', 22, { curtain: '#8ad0c8' }, 'A view of downtown. The window has been washed so many times it\'s a little thinner in the middle.');
    P(m, 'labmachine', 22, 4, { color: '#d8e4e8' });
    ex(m, 22, 4, 'A heart monitor, unplugged, beeping anyway. Very softly. Nobody can figure out how. The nurses have named it "Hope."');
    P(m, 'bed', 16, 7, { color: '#8ad0c8' });
    ex(m, 16, 7, 'BED 2. Freshly made, corners tucked so tight you could bounce a coin off them. Someone has. It\'s still there.');
    L(m, 'city_curtain', 18, 7, { w: 2, color: '#8ad0c8' });
    ex(m, 18, 7, 'A privacy curtain. On the other side, Mr. Fennimore is observing. You can hear him observing.', { w: 2 });
    P(m, 'city_ivstand', 20, 6, {});
    P(m, 'city_sickbed', 21, 7, { color: '#f0a0b0' });
    const fenn = person(m, 'fenn', 21, 6, LK.fenn, 'down', fennTalk, { face: false });
    fenn.y += 14;   // head on the pillow; the blanket below tucks him in
    P(m, 'city_blanket', 21, 7, { color: '#f0a0b0', solid: false });

    // ---- gift shop
    P(m, 'sign', 16, 10, { color: '#e88aa8', face: '#fff0f4' });
    ex(m, 16, 10, 'GIFT SHOP. "GET WELL SOON — OR WE\'LL SELL YOU ANOTHER CARD."');
    L(m, 'counter', 17, 11, { w: 3, top: '#f8e0e8', color: '#e88aa8' });
    m.solid(17, 11, 3, 1);
    P(m, 'city_trinket', 17, 11, { kind: 'flowers', on: 'counter' });
    P(m, 'city_trinket', 19, 11, { kind: 'flowers', on: 'counter' });
    person(m, 'albright', 18, 10, LOOK.oldlady, 'down', albrightTalk);
    P(m, 'balloons', 21, 11, {});
    ex(m, 21, 11, 'Balloons: GET WELL SOON. IT\'S A BOY. IT\'S A GIRL. IT\'S A TURTLE. That last one seems new.');
    L(m, 'shelf', 21, 13, { w: 2, seed: 5, color: '#f4e4ec' });
    ex(m, 21, 13, 'Stuffed bears in tiny T-shirts. One wears a sash. It looks exactly like a goose who once ruled a fountain.', { w: 2 });
    P(m, 'plant', 15, 13, {});
    m.present(17, 13, 'pep', 'city.p.hosp_gift');

    // ---- the middle of the floor: Sol the janitor (author of every handwritten note in the building) + the water cooler
    P(m, 'bucket', 10, 10, { kind: 'mop' });
    ex(m, 10, 10, 'A mop bucket. The water in it is the cleanest water in the building. Sol changes it every hour, "out of respect for the floor."');
    person(m, 'sol', 9, 10, LK.sol, 'right', talk('Sol', SOL, function* (g, st) {
      if (st === 3) yield* chime(g, 'hazel', 'You write notes? I write notes! To acorns. Mostly reminders. They never write back. It\'s a one-sided correspondence and I\'m at peace with it.');
      if (st === 6) yield* chime(g, 'quack', '(very quietly) ...those were mine. Sorry. Thank you.');
    }));
    P(m, 'watercooler', 14, 8, {});
    ex(m, 14, 8, {
      3: 'A water cooler. The paper cones are so small they hold exactly one sip. Walt takes one every hour, on the hour. It\'s how the waiting room tells time.',
      8: 'A water cooler. Nobody has taken a cone all morning. Without Walt, the waiting room has no idea what time it is. It\'s been 10:15 for hours.',
    });
  },
});

// =====================================================================================
// 4. SECOND CHANCES THRIFT
// =====================================================================================
const ROXANNE = {
  3: ['Second Chances Thrift! Everything in here had a first chance. It went fine. Mostly.', 'You\'re a turtle with no pockets, hon. I respect that. Let\'s get you a hat.'],
  4: ['Got a donation from the raccoon government. A whole bag of single gloves. They kept the left ones. "For the archives."'],
  5: ['Officer Grumble donated his old uniform. There was a note in the pocket: "Today will be normal."', 'It was not, I gather.'],
  6: ['Somebody from Lumen dropped off forty identical gray hoodies. They all say SYNERGY.', 'I sold six to the pigeon union. They cut the arms off. Now they\'re picket vests.'],
  7: ['People are donating Lumen stuff by the box. Mugs. Lanyards. A motivational poster of a rowboat.', 'I\'m going to need a bigger EVERYTHING MUST GO sign.'],
  8: ['Parade outfits, half off! Spike, honey, I have a cape with your name on it.', 'Literally. Someone embroidered "SPIKE" on it in 1986. It\'s fate.'],
};
function* roxanneTalk(g) {
  const st = stage(g.state), k = 'city.thrift.rox' + st;
  if (!g.flag(k)) {
    g.set(k);
    yield* talk('Roxanne', ROXANNE)(g);
    if (st === 3) yield* chime(g, 'spike', 'I once wore a bowtie to Best In Show that cost more than this building.', );
    if (st === 3 && g.inParty('spike')) yield g.say('Roxanne', 'And where\'s that bowtie now, sweetie?');
    if (st === 3 && g.inParty('spike')) yield g.say('Spike', '...Here. In the glass box by formalwear. Eleven dollars. I\'ll take the bucket hat.');
    if (st === 8) yield* chime(g, 'spike', 'I\'ll allow it.');
  } else {
    yield g.say('Roxanne', g.random([
      'Back for more, hon? Second chances are habit-forming.',
      'If it doesn\'t fit, it\'s vintage. If it fits, it\'s fate.',
      'Don\'t mind the changing room. They\'re deciding. We support them.',
      'Everything\'s priced to move. Except the piano. The piano is priced to stay.',
    ]));
  }
  yield g.shop('city_thrift');
}
const HATS = [
  [3, 'beanie', '#e84a8a', 'Does this hat say "confident" or "lost at a wedding"?', ['Confident', 'Lost at a wedding', 'Hat.'],
    ['Confident! I KNEW it. I\'m going to go be confident somewhere.', 'Ugh. You\'re right. I can hear the cake being cut.', 'Hat. Yes. That\'s exactly what it says. You get it.']],
  [4, 'cap', '#7a7a8a', 'This cap has a little raccoon tail on the back. Does it say "civil servant"?', ['Civil servant', 'Raccoon', 'Hat.'],
    ['Civil servant, but fun. That\'s my brand now.', 'I\'ll take it. They\'re running a tighter ship than City Hall.', 'Hat. Yes. Unelected, but a hat.']],
  [5, 'hardhat', '#f2c43a', 'A hard hat. Does it say "I build things" or "I\'m scared of falling things"?', ['Builder', 'Scared', 'Hat.'],
    ['I\'ve never built a thing in my life. Starting today. Starting with confidence.', 'Honestly? Both. That\'s just being a person.', 'Hat. Practical hat.']],
  [6, 'cap', '#f4f4f0', 'This one has a little duck bill on it. Too much?', ['Perfect', 'Too much', 'Hat.'],
    ['The duck in your party is nodding. I\'m buying it.', 'You\'re right. A duck should wear it. Not me. I\'m not ready.', 'Hat. Bill. Both.']],
  [7, 'beanie', '#c8ccd8', 'A beanie lined with tin foil. To keep the humming out. Is it working?', ['Yes', 'No', 'Hat.'],
    ['...You\'re lying, but kindly. Thank you.', 'No. It\'s amplifying it. I can hear the ground breathing. It sounds so tired.', 'Hat. Shiny hat. Humming hat.']],
  [8, 'crown', '#f2c43a', 'A cardboard crown. The goose has one. I want one. Equality. Yes?', ['Yes', 'Long live you', 'Hat.'],
    ['YES. I\'m marching right behind him. Crown to crown.', 'LONG LIVE ME. I\'m going to honk at the parade. Respectfully.', 'Hat. The best hat. The parade hat.']],
];
const DIGGER = {
  3: ['Looking for a rare pressing: "Sounds of the Park, 1974."', 'Birds. Wind. One guy coughing. Side B is just the fountain.'],
  4: ['Found "Raccoon Jazz, Vol. 2." There is no Vol. 1. There never was.', 'That\'s jazz.'],
  5: ['"Big Sal & The Rooftop Five — Live At Local 212." It\'s forty minutes of cooing and one long, beautiful speech about overtime.'],
  6: ['"Pond Songs (Morning Edition)." Nine tracks. Every one is just a duck saying "good morning." I\'ve listened to it eleven times.'],
  7: ['Found a record with no label. I put it on. It\'s a hum. Low. Old. Like something underneath everything, trying to be polite.', 'I can\'t stop listening.'],
  8: ['"Sounds of the Park, 1974." FOUND IT. Side B, the fountain... there\'s a turtle on it. You can hear her. Slow footsteps. Very slow.', '...Was that you?'],
};
const JEN = {
  3: ['It\'s giving grandma.', '(whispering) I want it so bad. Don\'t tell Kat. Kat thinks I\'m being mean about it. I\'m being jealous about it.'],
  4: ['It\'s giving grandma who joined a raccoon city council.', '(whispering) I tried it on while Kat was in the bathroom. It fit. It fit SO well. I had to sit down.'],
  5: ['It\'s giving grandma who has a permit for this.'],
  6: ['It\'s giving grandma who feeds the ducks. Respectfully. No bread.'],
  7: ['It\'s giving grandma who knew something was under the park the whole time and never said.', '(quietly) ...Kat\'s grandma taught me to knit. I never told Kat that. I should tell Kat that.'],
  8: ['It\'s giving grandma at the parade, front row, folding chair, since 6 AM. Iconic.'],
};
const KAT = {
  3: ['Grandma had TASTE. Grandma had a sequined cardigan and a secret.'],
  4: ['Grandma would have run that council. Grandma would have had them filing in triplicate.'],
  5: ['Grandma always had a permit. For everything. Nobody knows where she got them. We think she made them.'],
  6: ['Grandma would have adopted the duck. Grandma adopted everything. We had nine cats and a parrot named Lawrence.'],
  7: ['...Grandma did know. She used to put her ear on the grass in the park and say "it\'s fine, it\'s just thinking."'],
  8: ['We\'re both buying it. We\'re both wearing it. To the parade. Grandma would love that.'],
};

defineMap('city_thrift', {
  name: 'Second Chances Thrift', w: 20, h: 15, music: 'cafe', ground: T.WOOD,
  build(m) {
    room(m, { w: 20, h: 15, floor: T.WOOD, wall: 'wallpaper', doorX: 9, to: 'city', spawn: 'fromThrift' });
    m.rect(T.CARPET, 2, 4, 6, 2);

    // ---- changing room
    m.rect(T.TILE, 1, 3, 2, 2);
    L(m, 'city_curtain', 1, 4, { w: 2, color: '#8a4a9a', feet: true, when: s => stage(s) < 8 });
    L(m, 'city_curtain', 1, 4, { w: 2, color: '#8a4a9a', when: s => stage(s) >= 8 });
    m.solid(1, 3, 2, 2);
    ex(m, 1, 4, {
      3: 'A voice from the changing room: "Don\'t come in! I\'m... deciding."',
      4: '"Still deciding! It\'s a big decision! It\'s PANTS!"',
      5: '"I\'ve narrowed it down to the pants I came in with, and the pants I came in with, but inside out."',
      6: g => g.inParty('quack') ? '"Is that a duck out there? Can the duck tell me if these are good pants? Ducks don\'t wear pants. That\'s why I trust the duck."' : '"Still deciding. Nobody rush me. Nobody has ever rushed me. That\'s the problem."',
      7: '"I\'m staying in here until the humming stops. These are my pants now. I live here. Forward my mail."',
      8: ['The curtain is open. The changing room is empty except for a note.', '"I chose. Thank you all for your patience. — The Pants Person"'],
    }, { w: 2 });
    wall(m, 'city_poster', 3, { kind: 'notice' }, 'CHANGING ROOM RULES: 1. One item at a time. 2. Please decide. 3. (crossed out) Please decide today.');

    // ---- mirror + hats
    wall(m, 'city_mirror', 4, {}, 'You look great. The mirror has a slight bias toward everyone. Roxanne paid extra for that.');
    for (const [st, hat, col, q, ch, ans] of HATS) {
      const next = HATS.find(h => h[0] > st)?.[0] ?? 99;
      person(m, 'hat' + st, 4, 4, hatLady(hat, col), 'up', function* (g) {
        yield g.say('Lorraine', 'Oh! Hi. Quick question.');
        const i = yield g.ask('Lorraine', q, ch);
        yield g.say('Lorraine', ans[i] || ans[0]);
        if (st === 6 && i === 0) yield* chime(g, 'quack', '(nodding very hard)');
      }, { when: s => stage(s) >= st && stage(s) < next });
    }
    P(m, 'city_hatstand', 6, 4, {});
    ex(m, 6, 4, 'A hat stand wearing four hats at once. It looks like it\'s been through a lot. It looks like it would do it again.');
    P(m, 'city_mannequin', 7, 4, { shirt: '#f2c43a', pants: '#e84a52', skirt: true, hat: '#5a3a8a' });
    ex(m, 7, 4, 'A mannequin in a sequined vest and a purple hat. Price tag: "$12 OR BEST OFFER." Someone has written: "offer: be nice to it."');

    // ---- back wall
    wall(m, 'window', 8, { curtain: '#e8b6bc' }, 'Through the window, a pigeon studies the mannequin\'s hat with naked envy.');
    wall(m, 'city_poster', 10, { kind: 'sale', big: true }, 'EVERYTHING MUST GO! (EVENTUALLY.) (THERE\'S NO RUSH.) (STAY AS LONG AS YOU LIKE.)');
    wall(m, 'window', 12, { curtain: '#e8b6bc' }, 'Through the window: the city. Every third person walking by is wearing something from this store. Roxanne can tell. She waves.');
    P(m, 'city_mannequin', 12, 4, { shirt: '#f4f4f0', pants: '#2a2a3a', tie: '#2a2a3a', when: s => stage(s) < 6 });
    P(m, 'city_mannequin', 12, 4, { shirt: '#8a8a9a', pants: '#3a3a5a', when: s => stage(s) >= 6 });
    ex(m, 12, 4, {
      3: 'A mannequin in a tuxedo T-shirt, worn with total confidence. It has been to more weddings than Roxanne. It was invited to none of them.',
      6: 'A mannequin in a gray Lumen hoodie. Sign: "CORPORATE CASUAL, NOW EXTRA CASUAL."',
      8: 'The mannequin in the Lumen hoodie now also wears a flower crown. The sign says "REDEMPTION ARC."',
    });

    // ---- counter
    L(m, 'counter', 14, 4, { w: 1, top: '#f4ece0', color: '#8a5a8a' });
    L(m, 'counter', 14, 5, { w: 1, top: '#f4ece0', color: '#8a5a8a' });
    L(m, 'counter', 14, 6, { w: 5, top: '#f4ece0', color: '#8a5a8a' });
    m.solid(14, 3, 1, 4); m.solid(14, 6, 5, 1);
    L(m, 'shelf', 15, 3, { w: 3, seed: 91, color: '#c8a878' });
    P(m, 'plant', 18, 3, {});
    person(m, 'roxanne', 16, 5, LOOK.thrift, 'down', roxanneTalk);
    P(m, 'register', 17, 6, {});
    ex(m, 17, 6, ['An old brass register that rings like a church bell. Roxanne bought it in 1983 from a bank that was closing down.', '"Everything gets a second chance," she says. "Even the bank. It\'s a frozen yogurt place now. It\'s doing great."']);
    P(m, 'city_trinket', 15, 6, { kind: 'bell', on: 'counter' });
    ex(m, 15, 6, 'A bell: RING FOR SERVICE. You ring it. Roxanne, three feet away, says "Yes?"');
    P(m, 'city_trinket', 18, 6, { kind: 'dish', on: 'counter' });
    ex(m, 18, 6, 'A dish of loose buttons. Fifty cents each, or one free if you tell Roxanne a secret. The dish is very full.');

    // ---- racks
    L(m, 'city_rack', 2, 8, { w: 3, seed: 3 });
    ex(m, 2, 8, 'A rack of sweaters sorted by color, then by smell: Cedar. Mothball. Grandma. Mystery.', { w: 3 });
    L(m, 'city_rack', 6, 8, { w: 3, seed: 8, colors: ['#5ac8e8', '#f08ab0', '#f2c43a', '#50b060', '#e88838'] });
    m.check(6, 8, function* (g) {
      yield g.say(null, 'A rack of Hawaiian shirts. Every single one has a turtle on it. Coincidence? The price tags say "NO."');
      yield* chime(g, 'shelly', 'Hm.');
    }, { w: 3 });
    L(m, 'city_rack', 2, 11, { w: 3, seed: 14, colors: ['#3a3a5a', '#6a4a3a', '#2a2a3a', '#8a8a9a', '#5a6a3a'] });
    ex(m, 2, 11, 'A rack of jackets. Every pocket still has something in it: a ticket stub, a mint, a note that just says "YES, BUT ALSO NO." Roxanne leaves them in. "It comes with a past," she says. "No extra charge."', { w: 3 });
    L(m, 'city_rack', 11, 8, { w: 3, seed: 21, colors: ['#e84a52', '#f4f4f0', '#2a2a3a'] });
    ex(m, 11, 8, {
      3: 'Formalwear. Tuxedos, gowns, and one bowtie in a little glass box. The card says: "BEST IN SHOW, 2015. DONATED ANONYMOUSLY. (it was a hedgehog.)"',
      6: 'Formalwear. Forty gray hoodies have been squeezed in between the tuxedos. The tuxedos look uncomfortable about it.',
    }, { w: 3 });

    // ---- friends arguing over a mannequin
    person(m, 'jen', 6, 11, LOOK.commuter5, 'right', talk('Jen', JEN, function* (g, st) {
      if (st === 3) yield* chime(g, 'spike', 'It\'s giving runner-up.');
    }));
    P(m, 'city_mannequin', 7, 11, { shirt: '#c84a6a', pants: '#e8d8b0', skirt: true });
    ex(m, 7, 11, 'A mannequin in a sequined cardigan and a pleated skirt. It has started an argument. It seems pleased.');
    person(m, 'kat', 8, 11, LK.kat, 'left', talk('Kat', KAT));

    // ---- records + digger
    P(m, 'city_records', 15, 9, { seed: 0 });
    P(m, 'city_records', 16, 9, { seed: 3 });
    ex(m, 15, 9, 'Crates of records. "Polka for Pigeons." "Learn Spanish in Your Sleep (Disc 2 Only)." "Whale Sounds, Remixed."', { w: 2 });
    person(m, 'digger', 17, 9, LK.digger, 'left', talk('Vinnie', DIGGER));
    P(m, 'bookshelf', 18, 8, { seed: 30, color: '#7a5a3a' });
    ex(m, 18, 8, 'Used paperbacks: "Wind in the Willows" (annotated, angrily). "How to Win Friends" (unread). "Turtles: Are They Okay?" (well-thumbed).');

    // ---- big stuff for sale
    P(m, 'piano', 17, 12, { color: '#4a2a2a' });
    ex(m, 16, 12, ['FREE PIANO. YOU MOVE IT.', 'Eleven years. Four moving companies. One of the movers is technically still on the job. Roxanne sends him a fruit basket every Christmas.'], { w: 3 });
    P(m, 'sofa', 13, 12, { color: '#d8a0b0', pillow: '#5ac8b0' });
    ex(m, 12, 12, 'A floral sofa. Tag: "$40. SLIGHTLY HAUNTED (by a nice lady)." The cushion is warm. The nice lady says hi.', { w: 3 });
    P(m, 'lamp', 11, 13, { lit: true });
    ex(m, 11, 13, ['A streetlamp. An actual, full-size streetlamp. For sale. $30.', 'The tag says "CITY PROPERTY?" The question mark is doing a lot of work.'], {});
    // a bin of board games in the open floor between the racks and the records
    P(m, 'crate', 13, 10, {});
    ex(m, 13, 10, {
      3: ['A crate of board games, 50¢ each. Every single box is missing exactly one piece.', 'Roxanne keeps the missing pieces in a jar by the register, "in case they want to visit."'],
      7: 'A crate of board games. Someone has set up MONOPOLY on top and abandoned it mid-game. Every property is owned by the same player. The player is labeled "LUMEN?" in pencil.',
      8: 'A crate of board games. Somebody finally found all the pieces for one of them. It\'s a jigsaw of the park. It\'s been assembled on the crate lid and nobody is allowed to touch it.',
    });
    P(m, 'tv', 2, 13, {});
    ex(m, 2, 13, 'A TV playing a VHS: "AEROBICS WITH DONNA (1987)." Donna is still going. Donna has been going this whole time. Donna will outlast us all.');
    P(m, 'plant', 4, 13, {});
    m.present(1, 9, 'city_cardigan', 'city.p.thrift_rack');
  },
});

// =====================================================================================
// 5. THE MARGOT — apartments (lobby + units 2A and 2B)
// =====================================================================================
const RAMON = {
  3: ['I\'m the super. Ramon. Something breaks, I fix it. Something talks, I don\'t.', 'Mailbox 3C keeps eating letters. Not losing. Eating. I hear chewing.'],
  4: ['Mailbox 3C coughed up a raccoon tax notice. Addressed to the mailbox. They\'re thorough, I\'ll give \'em that.'],
  5: ['The tuba in 2A and the trains in 2B are in a war. Not a mean war. A sound war.', 'I\'m Switzerland. Switzerland has earplugs.'],
  6: ['Pipes are humming. Not water humming. Singing humming. I put in a work order. With who? The ground? The ground doesn\'t have a form.'],
  7: ['Bled the radiators this morning. Usually they hiss. Today one of \'em said "ow." Clear as day.', 'I said "sorry." I don\'t know why. Felt right.'],
  8: ['Whole building\'s going to the parade. I\'m staying. Somebody\'s gotta hold the door.', '...It\'s a door. It holds itself. I\'m going.'],
};
const ODALYS = {
  3: ['Ramon, my mailbox ate my magazine again. It was a cooking magazine. I think it\'s getting ideas.'],
  4: ['Ramon, I got a tax bill from the raccoons. For "Mailbox Usage." Should I pay it? It\'s only forty cents. They were so polite.'],
  5: ['Ramon, I support 2A. Put that on the record. The tuba is the heartbeat of this building. The trains are the... the other heartbeat.'],
  6: ['Ramon, why is the radiator humming the same note as the tuba? Is the building... harmonizing?'],
  7: ['Ramon, my mailbox gave back every letter it ever ate. All at once. Including a birthday card from my mother from 1998. She says hi, apparently.'],
  8: ['Ramon, I baked a cake for the parade. From the cooking magazine. The one the mailbox gave back. It\'s a little chewed, but so am I.'],
};
const BERNADETTE = {
  3: ['*BWAAAMP.*', 'Oh! Hello. Sorry. I\'m practicing for the Bellwether Day Parade. Low brass.', 'Somebody has to be the low end. Somebody has to be the ground everyone else stands on.'],
  4: ['The man in 2B slipped a note under my door. I thought it was a complaint.', 'It says "MORE, PLEASE." I cried into my tuba. It sounded incredible.'],
  5: ['I\'m learning a new piece. It\'s called "Paperwork." It\'s just one note, very long, very official.'],
  6: g => g.inParty('quack') ? ['Is that a duck? Could she... honk an A for me? I need to tune.'] : ['I need an A to tune to. The radiator keeps giving me B-flat. It\'s very insistent.'],
  7: ['The ground hums in B-flat. I\'ve been playing along with it, every night at four.', 'I think it\'s listening. I think it likes the low end. I think nobody ever played WITH it before.'],
  8: ['PARADE DAY.', '*BWAAAAAAAAMP.*', 'That one was for the park.'],
};
function* bernadetteTalk(g) {
  yield* talk('Bernadette', BERNADETTE)(g);
  if (stage(g.state) === 6 && g.inParty('quack')) {
    yield g.say('Quack', '...Quack?');
    yield g.say('Bernadette', 'A perfect A. Perfect. You have perfect pitch. Has anyone ever told you that?');
    yield g.say('Quack', '(Quack looks at her feet, extremely pleased.)');
  }
}
const WHITLOCK = {
  3: ['I built the whole city. Well. A small one. One to one-hundred-sixty scale.', 'Forty years. Every street, every bench. If you look close, you\'ll find yourself. Everybody does, eventually.'],
  4: ['I added a storm drain. With a tiny council inside it. They needed representation.', 'And 2A plays the tuba every day at four. I set my trains by it. Best neighbor I\'ve ever had.'],
  5: ['I put in the construction site. I didn\'t want to. But a model should be honest.'],
  6: ['I added a duck. Look by the pond. She\'s home now. In the model, at least. I wanted to see it.'],
  7: ['The real city has a hole in it now, doesn\'t it. Under the park.', 'I can\'t model that. I don\'t have a piece small enough for how big it is.'],
  8: ['I added a sprout by the Old Oak last night. Smallest thing I\'ve ever built. Took me until dawn.', 'Then I heard the tuba start up next door, and I went to the parade. First time in twenty years.'],
};
function* abernathyTalk(g) {
  yield* talk('Mr. Whitlock', WHITLOCK)(g);
  const st = stage(g.state);
  if (st === 6) yield* chime(g, 'quack', 'Oh. She looks... she looks like me.');
  if (st === 3) yield* chime(g, 'hazel', 'Is there a tiny Steven? Where\'s tiny Steven? Every acorn deserves representation!');
  if (st === 3 && g.inParty('hazel')) yield g.say('Mr. Whitlock', 'Under the oak. Third from the left. I put him in this morning. I had a feeling.');
}

defineMap('city_apt', {
  name: 'The Margot', w: 22, h: 19, music: 'home', ground: T.TILE,
  build(m) {
    room(m, { w: 22, h: 19, floor: T.TILE, wall: 'wallpaper', doorX: 10, to: 'city', spawn: 'fromApt' });
    // units: 2A (left, wood), 2B (right, carpet), divider between them
    m.rect(T.WOOD, 1, 3, 9, 6);
    m.rect(T.CARPET, 11, 3, 10, 6);
    m.rect(T.VOID, 10, 3, 1, 6);
    // internal wall between the units and the lobby (doorways at x=5 and x=15)
    m.rect(T.BRICK, 1, 9, 20, 2);
    m.set(T.WOOD, 5, 9); m.set(T.WOOD, 5, 10); m.set(T.CARPET, 15, 9); m.set(T.CARPET, 15, 10);
    m.solid(1, 9, 4, 2); m.solid(6, 9, 9, 2); m.solid(16, 9, 5, 2);
    m.solidPx(1 * TS, 8 * TS + 8, 4 * TS, 8); m.solidPx(6 * TS, 8 * TS + 8, 9 * TS, 8); m.solidPx(16 * TS, 8 * TS + 8, 5 * TS, 8);
    for (const [x, w] of [[1, 4], [6, 4], [10, 4], [14, 1], [16, 4], [20, 1]]) P(m, 'wallface', x, 10, { w, style: 'wallpaper', dx: -8, solid: false });
    rug(m, 5, 8, 1, 1, '#8a6a4a'); rug(m, 15, 8, 1, 1, '#5a6a9a');
    rug(m, 5, 11, 1, 1, '#c8504a'); rug(m, 15, 11, 1, 1, '#c8504a');

    // ---- LOBBY
    m.rect(T.CARPET, 7, 14, 7, 4);
    wall(m, 'city_poster', 4, { y: 10, kind: 'notice' }, 'A brass plate by the door: "2A — B. OKONJO (TUBA)." Someone has added "(TUBA)" in pen. Someone else has added "(GOOD)".');
    wall(m, 'city_poster', 16, { y: 10, kind: 'train' }, 'A brass plate by the door: "2B — W. WHITLOCK." Below it, a tiny steam engine sticker, applied perfectly level. A ruler was involved. Possibly two rulers, checking each other.');
    L(m, 'city_mailboxes', 7, 10, { w: 3, solid: false });
    ex(m, 7, 10, {
      3: ['The mailboxes. 1A: R. RUIZ (SUPER). 2A: B. OKONJO. 2B: W. WHITLOCK. 3C: ???', 'Mailbox 3C is quietly chewing something.'],
      4: 'The mailboxes. Every one has a little raccoon tax notice in it. Except 3C, which is eating its notice. Slowly. With relish.',
      7: 'The mailboxes. 3C is wide open and completely empty. It has given everything back. It seems lighter.',
      8: 'The mailboxes. Someone has tied a parade ribbon to each one. 3C has two ribbons. It earned them.',
    }, { w: 3 });
    P(m, 'elevator', 13, 10, { solid: false });
    ex(m, 13, 10, ['The elevator. A sign: "OUT OF ORDER SINCE 1987. PLEASE USE STAIRS."', 'There are no stairs. Everyone who lives here just sort of... gets home. Nobody asks how.']);
    wall(m, 'city_poster', 19, { y: 10, kind: 'notice' }, {
      3: ['BUILDING NOTICES: 1. Tuba hours 4-5 PM. 2. Train hours: always. 3. Whoever is feeding Mr. Biscuits seconds: he is on a diet.', '(He told us himself, by lying on the scale and looking sad.)'],
      8: 'BUILDING NOTICES: "PARADE DAY — LOBBY CLOSED. EVERYONE OUT. YES YOU, MR. BISCUITS."',
    });
    P(m, 'city_radiator', 18, 11, {});
    ex(m, 18, 11, {
      3: 'The radiator clanks in 4/4 time. It has been practicing with 2A.',
      6: 'The radiator hums a low B-flat. Not clanking. Humming. It sounds like it\'s holding something in.',
      7: 'The radiator hums the same note as the ground. You put a hand near it. It\'s warm, like a forehead.',
      8: 'The radiator is quiet. Comfortable quiet. Like after a long talk.',
    });
    m.phone(2, 11);
    P(m, 'plant', 1, 11, {}); P(m, 'plant', 20, 11, {});
    P(m, 'desk', 3, 14, { color: '#8a5a3c' });
    P(m, 'city_trinket', 4, 14, { kind: 'bell', on: 'table' });
    ex(m, 2, 14, ['The front desk. A logbook: "Visitors: a turtle (?), a squirrel (urgent), a hedgehog (judged the lobby, gave it a 6)."', 'The CRT is open to a solitaire game paused in 2011.'], { w: 3 });
    person(m, 'hector', 9, 12, LOOK.super, 'left', talk('Ramon', RAMON));
    person(m, 'odalys', 7, 12, LK.odalys, 'right', talk('Odalys', ODALYS, function* (g, st) {
      if (st === 4) yield* chime(g, 'pip', 'Forty? That\'s the standard rate. Trust me. I\'ve been not paying it for months.');
    }));
    P(m, 'sofa', 17, 14, { color: '#c8a060', pillow: '#c84a6a' });
    ex(m, 16, 14, 'The lobby sofa has been wrapped in plastic since 1971. If you sit exactly right, it squeaks the national anthem.', { w: 3 });
    P(m, 'table', 17, 16, { color: '#6a4a3a', mug: false });
    P(m, 'city_trinket', 17, 16, { kind: 'flowers', on: 'table' });
    ex(m, 17, 16, 'A lobby table with fresh flowers. A card: "FROM 2B, FOR THE BUILDING. FOR NO REASON." It\'s been there every week for twenty years.');
    P(m, 'plant', 1, 17, {}); P(m, 'plant', 20, 17, {});
    // packages for 3C, a unit nobody has ever seen (there is no third floor)
    P(m, 'crate', 3, 16, { stack: 2 });
    ex(m, 3, 16, {
      3: ['A stack of packages addressed to "3C." The Margot has no third floor. The packages keep coming anyway.', 'One is marked FRAGILE, THIS SIDE UP, and, in much smaller letters, "thank you Ramon."'],
      7: 'The packages for 3C have been opened. Neatly. From the inside. Each box has been folded flat and stacked for recycling, which is more than most tenants manage.',
      8: ['The packages for 3C are gone. In their place: a thank-you card addressed to the whole building, signed with a very small, very neat "3C."', 'Ramon has framed it. He won\'t say where 3C is. He has a look on his face like he\'s finally been told.'],
    });
    m.npc('ci_biscuits', 13, 15, {
      prop: 'city_cat', propOpts: { color: '#9a9aa8' }, wander: 2, dir: 'down',
      talk: function* (g) {
        yield g.say(null, pick(g.state, {
          3: 'Mr. Biscuits owns this building, according to Mr. Biscuits. He accepts rent in chin scratches.',
          4: 'Mr. Biscuits has a tiny raccoon tax notice stuck to his tail. He has decided it\'s a medal.',
          6: g.inParty('quack') ? 'Mr. Biscuits sees Quack. Mr. Biscuits considers it. Mr. Biscuits decides a duck is not his department.' : 'Mr. Biscuits yawns at you with his entire face.',
          7: 'Mr. Biscuits is lying flat on the lobby floor with his ear to the tile. Listening. He looks at you like you should be doing this too.',
          8: 'Mr. Biscuits is wearing a parade ribbon. He has accepted it as tribute.',
        }));
        yield* chime(g, 'hazel', 'He\'s judging me. I can feel it. Cats always know about the acorns.');
      },
    });

    // ---- UNIT 2A — the tuba
    wall(m, 'window', 3, { curtain: '#f2c43a' }, 'A sunny window. The sill has six dead plants and one thriving one. The thriving one is next to the tuba. It loves the low end.');
    wall(m, 'city_poster', 5, { kind: 'concert' }, 'A concert poster: "BELLWETHER BRASS BAND — 1998 — FEATURING B. OKONJO, TUBA." She\'s circled her own name. Twice. Good for her.');
    wall(m, 'window', 7, { curtain: '#f2c43a' }, 'Out the window, directly across the alley, someone has put a sign in their window: "MORE TUBA PLEASE."');
    P(m, 'bookshelf', 1, 3, { seed: 44 });
    ex(m, 1, 3, 'Music books: "Low Brass, High Hopes." "The Tuba: Misunderstood." "Breathing (Advanced)."');
    P(m, 'plant', 9, 3, {});
    rug(m, 2, 5, 6, 2, '#c87a3a');
    person(m, 'bernadette', 5, 5, LOOK.tuba, 'right', bernadetteTalk);
    P(m, 'city_musicstand', 6, 5, {});
    ex(m, 6, 5, {
      3: 'Sheet music: "PARADE MARCH — Low Brass." Measure 40 is circled: "YOU ARE THE GROUND. PLAY LIKE IT."',
      5: 'Sheet music: "PAPERWORK (for solo tuba)." It\'s one note. It\'s forty measures long. It\'s stamped.',
      7: 'Sheet music, handwritten: "DUET — tuba & the ground." The ground\'s part is just one long note. Bernadette\'s part answers it.',
    });
    P(m, 'city_trinket', 3, 5, { kind: 'tubacase' });
    ex(m, 3, 5, 'A tuba case. Inside, where the tuba goes, a photo of a much younger Bernadette holding a much larger tuba. Or the same tuba. Tubas don\'t change.');
    P(m, 'sofa', 3, 7, { color: '#5a6ab8', pillow: '#f2c43a' });
    ex(m, 2, 7, 'A sofa covered in sheet music. There\'s a dent in the middle shaped like someone who fell asleep mid-measure.', { w: 3 });
    P(m, 'city_trinket', 8, 7, { kind: 'note' });
    ex(m, 8, 7, {
      3: 'A note slipped under the door. It\'s from 2B. You don\'t read other people\'s mail. ...It\'s face-up, though. It says "MORE, PLEASE."',
      8: 'A note under the door, from 2B: "SEE YOU AT THE PARADE. SAVE ME A SPOT NEAR THE LOW END."',
    });
    m.present(1, 6, 'trailmix', 'city.p.apt_2a');

    // ---- UNIT 2B — the model city
    P(m, 'bookshelf', 12, 3, { seed: 55, color: '#6a4a3a' });
    ex(m, 12, 3, 'Forty years of MODEL RAILROADER magazine, in order, every issue. One is missing: March 1979. The month he met someone, presumably.');
    wall(m, 'window', 14, { curtain: '#5a6a9a' }, 'Through the window you can see the real downtown. It looks less detailed than the model, somehow.');
    wall(m, 'city_poster', 17, { kind: 'photo' }, ['A photo: young Mr. Whitlock and a woman by the park fountain, 1979.', 'On the back, in pencil: "Same time next year." There are forty more photos in an album on the shelf. Same bench. Same fountain. Then, after a while, just the bench.']);
    wall(m, 'window', 19, { curtain: '#5a6a9a' }, 'A window. A tiny model train runs along the sill on a single track. It goes nowhere, very happily.');
    P(m, 'tv', 20, 3, {});
    ex(m, 20, 3, 'A small TV showing a train documentary on mute. Mr. Whitlock narrates along from memory, quietly, without looking.');
    rug(m, 12, 4, 7, 4, '#5a6a9a');
    L(m, 'city_train', 13, 6, { w: 5, h: 2 });
    ex(m, 13, 6, {
      3: ['The model\'s tiny park: a pond, an oak, a fountain with a goose on it wearing a speck of red.', 'A turtle the size of a grain of rice sits on a log by the pond. Hm. Good likeness.'],
      4: 'The tiny park. There\'s a new storm drain by the gate, and if you squint, a dozen raccoons the size of rice grains holding a meeting.',
      6: 'The tiny park. On the pond, a white speck: a duck the size of a sesame seed. Home.',
      7: 'The tiny park. Mr. Whitlock has drawn a thin pencil line under the Old Oak, in the felt. He couldn\'t bring himself to cut it.',
      8: 'The tiny park. By the Old Oak, a green speck. A sprout. You need to hold your breath to see it.',
    }, { w: 2 });
    ex(m, 15, 6, {
      3: 'Tiny downtown: a café, a corner store with a hamster-sized stand out front labeled MYSTERY, and a pigeon on every single roof.',
      4: 'Tiny downtown. The tiny Mystery stand is empty. "BACK IN 5," written very, very small.',
      5: 'Tiny downtown. Tiny City Hall has a tiny line out the door. Everyone in it is holding a tiny form.',
      8: 'Tiny downtown. A tiny parade runs down Main Street. A tiny tuba leads it.',
    });
    ex(m, 16, 6, {
      3: 'A glass tower with a tiny sign: LUMEN. Next to it, a fenced lot: "SITE 1 — COMING SOON." The train slows down every time it passes.',
      5: 'The tiny construction site is open: tiny cranes, tiny cones, a tiny drill pointed at the ground. The train doesn\'t slow down here anymore. It hurries.',
      6: 'The tiny warehouse by the crane has a window. In it, a white speck that used to be there has been moved to the pond.',
      7: 'The tiny Lumen tower is dark. A note: "Lights off, out of respect." A second note: "For whom?" A third: "Yes."',
      8: 'The tiny Lumen tower has a tiny garden on its roof now. Very green. Very, very slightly overwatered.',
    }, { w: 2 });
    person(m, 'abernathy', 18, 5, LOOK.oldman, 'left', abernathyTalk);
    P(m, 'chair', 19, 7, { color: '#8a4a3a' });
    ex(m, 19, 7, 'A worn armchair facing the window. The armrest has a little worn spot exactly where a hand would rest while watching trains go round.');
    P(m, 'plant', 11, 7, {});
    m.present(20, 5, 'energy', 'city.p.apt_2b');
  },
});

// =====================================================================================
// 6. SUDS & DUDS — laundromat
// =====================================================================================
const THADDEUS = {
  3: ['You think you are watching the dryer.', 'But the dryer... is also watching you.', 'Also, that\'s my dryer. Forty minutes. It\'s on its third quarter. As am I.'],
  4: ['Every sock goes in as a pair. Not every sock comes out as a pair.', 'Where do they go? Wrong question. Not "where." "Who."'],
  5: ['I went to City Hall to file a missing sock report. They gave me Form 27B/7.', 'It is the form for forms that do not exist. I filled it out. I felt seen.'],
  6: g => g.inParty('quack') ? ['A duck. Fascinating. Does a duck own socks?', 'No? Then the duck is free.', '...Am I the one in the dryer?'] : ['A sock is a pair that hasn\'t found out yet.'],
  7: ['The ground hums. The dryer hums. I hum.', 'We are all, in the end, on permanent press.'],
  8: ['My laundry finished. I took it out. I looked at it. Then I put it back in.', 'I wasn\'t done watching.'],
};
const ROSALIND = {
  3: ['Welcome to the Lost Sock Support Group. We meet every Tuesday, here, in the laundromat. Where it happens.', 'Phil, would you like to share?'],
  4: ['We have news, everyone. Phil has had a sighting.', 'A raccoon was seen wearing an argyle sock as a hat. Phil, how are we feeling?'],
  5: ['Dana filed an official report. With a permit. We\'re very proud of her. Benji made a card.'],
  6: g => g.inParty('quack') ? ['Today we welcome a duck. Ducks don\'t wear socks. She\'s here as an ally.', 'Thank you for being an ally.'] : ['Today\'s theme is "Acceptance." Phil is not ready for the theme.'],
  7: ['Something big is missing under the park, the TV says. Something important.', 'We know about missing things. Let\'s send it good thoughts. Hands in. Socks in.'],
  8: ['Everyone! Phil got a phone call this morning.', 'They found a whole Lost & Found under the park. Mittens. Kites. And one argyle sock.'],
};
const PHIL = {
  3: ['Hi. I\'m Phil. It\'s been eleven days since my argyle went missing.', 'The left one. The right one won\'t talk to me.'],
  4: ['He looked so happy in that hat. I can\'t be mad.', '...I\'m so mad.'],
  5: ['I\'ve started wearing the right one on its own. Just the one. People stare. Let them stare.'],
  6: ['A duck. Hi. Do you ever lose things? ...Feathers, sure. Do you miss them? ...Yeah. Yeah, me too.'],
  7: ['I feel it too. The humming. Like the whole city has a drawer with something missing from it.'],
  8: ['It came home. It came HOME.', '(Phil is holding the argyle sock in both hands. He hasn\'t put it on. He just holds it.)'],
};
const DANA = {
  3: ['I\'m Dana. I lost a whole pair. Together. They left together.', 'I think they were happy. I just wish they\'d said goodbye.'],
  4: ['Phil\'s sock is wearing a raccoon. I mean, a raccoon\'s wearing his sock. Sorry. It\'s been a week.'],
  5: ['I filed a report. Form 27B/7. The clerk cried a little. She lost a pair in 2003.'],
  6: ['I bought new socks. I haven\'t worn them. I don\'t want to get attached.'],
  7: ['I wore the new socks today. Both of them. It felt like a promise.'],
  8: ['My pair didn\'t turn up. But I got a postcard. No return address. Two little sock prints.', 'They\'re okay. They\'re together. That\'s all I wanted.'],
};
const BENJI = {
  3: ['I\'m Benji. My sock isn\'t lost. It\'s on my hand. It\'s a puppet.', 'Its name is Doug. Doug is here for support.'],
  4: ['Doug says the raccoon looked happy. Doug says that\'s what matters. Doug\'s really wise for a sock.'],
  5: ['Doug made Dana a card. I helped. Mostly with the glitter. Doug can\'t do glitter. No thumbs.'],
  6: ['Doug wants to meet the duck. Doug is shy. Doug is hiding in my sleeve.'],
  7: ['Doug\'s scared of the humming. I told him it\'s just the ground being sad. He said "oh." Then he said "me too sometimes."'],
  8: ['Doug is going to the parade! He\'s riding on my shoulder. He\'s never seen a float. He\'s going to lose his mind.'],
};
const EARL = {
  3: ['Zzz... (A man asleep in a plastic chair. A basket of clean, unfolded laundry sits beside him like a loyal dog.)'],
  5: ['Huh? Oh. I\'m waiting for my laundry to fold itself. Philosophically it should. Thaddeus says it could. Any day now.'],
  7: ['Can\'t sleep. Ground\'s humming. My laundry\'s still not folded. Everything\'s unresolved.'],
  8: ['I folded it! All of it! Took six years! Going to the parade in a perfectly folded shirt!', '...It\'s wrinkled now. From the hugging. Worth it.'],
};
const WASHERS = [
  'Washer #1: OUT OF ORDER. It\'s been "out of order" since 2016. It still works. It just doesn\'t want to.',
  'Washer #2: someone\'s whites and someone\'s one red sock. A tragedy in progress. Everything will be pink. Everything.',
  'Washer #3: empty, door propped open, airing out. Last week somebody washed an entire goose costume in it. It needs a minute.',
  'Washer #4: a single sneaker thumping against the glass. It sounds like a heartbeat. It sounds like it wants out.',
  'Washer #5: "RESERVED FOR ROSALIND, TUESDAYS." Rosalind is at group. The washer waits. It is very good at Tuesdays.',
  'Washer #6: a load of identical gray hoodies, all saying SYNERGY, all spinning in perfect alignment.',
  'Washer #7: someone left a sock puppet in here. It looks clean and very relieved.',
];
const DRYERS = [
  'Dryer: tumbling towels. Warm. The lint trap holds a lint ball shaped exactly like a cat.',
  'Dryer: tumbling something red. In the window: your reflection, going round. Thaddeus would have a lot to say about this.',
  g => ['THADDEUS\'S DRYER. He has been watching it for forty minutes.', pick(g.state, { 3: 'It is very ordinary laundry. That, he says, is the point.', 7: 'The dryer hums in B-flat. So does the floor. So, quietly, does Thaddeus.', 8: 'It finished an hour ago. He hasn\'t opened it. "Not yet," he says.' })],
  'Dryer: OUT OF ORDER. A sign: "IT ATE A WHOLE PAIR. TOGETHER. RESPECT THE GRIEF."',
  'Dryer: a single pair of socks, still together, tumbling around each other. Somebody in the support group should not see this.',
  'Dryer: tumbling tiny clothes. A hamster-sized business suit? It says PIP on the collar.',
  'Dryer: empty and warm. A cat would love it. A cat is not allowed. A note says so. A cat has signed it.',
];

defineMap('city_laundromat', {
  name: 'Suds & Duds', w: 20, h: 14, music: 'cafe', ground: T.TILE,
  build(m) {
    room(m, { w: 20, h: 14, floor: T.TILE, wall: 'office', doorX: 9, to: 'city', spawn: 'fromLaundromat' });

    // ---- machines along the back wall
    for (let i = 0; i < 7; i++) {
      P(m, 'city_washer', 1 + i, 3, {});
      ex(m, 1 + i, 3, WASHERS[i]);
    }
    for (let i = 0; i < 7; i++) {
      P(m, 'city_washer', 12 + i, 3, { stack: true, seed: i });
      const t = DRYERS[i];
      ex(m, 12 + i, 3, t);
    }
    wall(m, 'city_poster', 8, { kind: 'sock' }, ['LOST SOCK SUPPORT GROUP. TUESDAYS. "You are not alone. Neither, probably, is your sock."']);
    P(m, 'vending', 9, 3, { color: '#4a8ae8' });
    m.check(9, 3, function* (g) { yield g.say(null, 'A vending machine selling detergent, dryer sheets, and cookies, all on the same rack. The cookies smell like lavender.'); yield g.shop('city_suds'); });
    P(m, 'city_changer', 10, 3, {});
    m.check(10, 3, function* (g) {
      yield g.say(null, 'A change machine. Insert one coin, receive one coin. It does this with tremendous ceremony.');
      if (g.state.coins < 1) return;
      const i = yield g.ask('Insert a coin?', ['Insert', 'Leave it']);
      if (i !== 0) return;
      g.coins(-1);
      yield g.say(null, '*whirr... ka-CHUNK... clink.*');
      if (g.chance(0.12)) { g.coins(2); yield g.say(null, 'It gives you back TWO coins. Then it looks away, embarrassed. Neither of you mentions it.'); }
      else { g.coins(1); yield g.say(null, 'One coin returns. It\'s the same coin, but warmer. Somehow it feels like a better coin.'); }
    });
    wall(m, 'city_clock', 10, {}, null);
    wall(m, 'city_poster', 11, { kind: 'soap' }, ['"SUDS & DUDS — SINCE 1971."', 'In small print: "We don\'t know where they go either."']);

    // ---- the philosopher
    seat(m, 15, 5, '#c8c8d8');
    person(m, 'thaddeus', 15, 5, LOOK.preacher, 'up', talk('Thaddeus', THADDEUS, function* (g, st) {
      if (st === 3) yield* chime(g, 'shelly', ['I have watched the same pond for forty years.', 'It watches back. You get used to it.']);
    }));

    // ---- folding tables
    L(m, 'counter', 2, 7, { w: 4, top: '#f4f4f0', color: '#a8acc0' });
    P(m, 'city_basket', 3, 7, { on: 'counter' });
    P(m, 'city_basket', 5, 7, { on: 'counter', empty: true, color: '#f08ab0' });
    ex(m, 2, 7, ['A folding table. Someone once folded a fitted sheet here. Perfectly.', 'There\'s a small plaque now: "IT HAPPENED HERE."'], { w: 4 });
    L(m, 'counter', 13, 7, { w: 4, top: '#f4f4f0', color: '#a8acc0' });
    P(m, 'city_basket', 14, 7, { on: 'counter', color: '#f2c43a' });
    ex(m, 13, 7, {
      3: 'A folding table. Somebody\'s abandoned laundry, folded into perfect squares. The squares look smug.',
      6: 'A folding table. A gray SYNERGY hoodie folded into a swan. Very corporate. Very lonely.',
      8: 'A folding table covered in parade ribbons. Somebody is ironing a cape. It says SPIKE on it.',
    }, { w: 4 });

    // ---- lost sock support group (circle of chairs, empty basket in the middle)
    rug(m, 3, 9, 3, 3, '#5a8a9a');
    P(m, 'city_basket', 4, 10, { empty: true, color: '#c8c8d8' });
    // the circle of chairs hides the basket from every side, so it's read from the circle's open left edge
    m.check(2, 9, function* (g) {
      yield g.say(null, pick(g.state, {
        3: 'An empty laundry basket in the middle of the circle. A card in it: "FOR THE ONES WHO COULDN\'T BE HERE TODAY."',
        8: 'The basket in the middle of the circle has one argyle sock in it. Phil keeps checking it\'s still there.',
      }));
    }, { h: 3 });
    seat(m, 4, 9, '#e8a040'); seat(m, 3, 10, '#e8a040'); seat(m, 5, 10, '#e8a040'); seat(m, 4, 11, '#e8a040');
    person(m, 'gloria', 4, 9, LK.gloria, 'down', talk('Rosalind', ROSALIND, function* (g, st) {
      if (st === 6) yield* chime(g, 'quack', '(very quietly) ...I lost a few days once. I hid in a warehouse. It isn\'t a sock. But thank you for having me.');
    }));
    person(m, 'phil', 3, 10, LK.phil, 'right', talk('Phil', PHIL));
    person(m, 'dana', 5, 10, LK.dana, 'left', talk('Dana', DANA));
    person(m, 'benji', 4, 11, LK.benji, 'up', talk('Benji', BENJI, function* (g, st) {
      if (st === 3) yield* chime(g, 'hazel', 'Hi, Doug. I\'m Hazel. This is... (she produces an acorn) ...Steven. He\'s also here for support.');
    }));

    // ---- waiting corner
    P(m, 'tv', 17, 9, {});
    ex(m, 17, 9, {
      3: 'The laundromat TV plays "DAYS OF OUR LAUNDRY." Dr. Lint has amnesia. Again. Nobody in the laundromat is surprised.',
      5: '"DAYS OF OUR LAUNDRY": Dr. Lint has remembered everything. He wishes he hadn\'t. The theme music is a spin cycle.',
      7: '"DAYS OF OUR LAUNDRY" has been interrupted by the news. A hole near the park. The whole laundromat goes still. Only the dryers keep turning.',
      8: '"DAYS OF OUR LAUNDRY": the season finale. Everyone gets married. Even the socks. Phil is crying. Everyone is crying.',
    });
    P(m, 'chair', 13, 11, { color: '#c8c8d8' });
    seat(m, 14, 11, '#c8c8d8');
    P(m, 'chair', 15, 11, { color: '#c8c8d8' });
    person(m, 'earl', 14, 11, LK.earl, 'down', talk('Earl', EARL), { face: false });
    P(m, 'city_basket', 16, 11, {});
    ex(m, 16, 11, 'Earl\'s laundry basket. Clean, unfolded, and patient. It has seen a lot of Tuesdays.');
    P(m, 'noticeboard', 18, 12, {});
    ex(m, 17, 12, {
      3: ['NOTICES: "LOST: sock (left)." "LOST: sock (right)." "FOUND: sock (?)."', 'Nobody has tried matching them. Nobody dares.'],
      8: 'NOTICES: someone has finally pinned the "LOST (left)" and "FOUND (?)" notes together. Underneath: "ALL GOOD NOW."',
    }, { w: 2 });
    P(m, 'plant', 1, 12, {});
    P(m, 'trashcan', 7, 12, { color: '#5a7a9a' });
    ex(m, 7, 12, 'A trash can full of dryer lint. If you squint, the lint has formed a tiny, fluffy city. There\'s a tiny tower. You decide not to squint.');
    // ---- the middle of the floor (waiting for the spin cycle)
    P(m, 'bench', 7, 9, { color: '#8a9ab8' });
    ex(m, 7, 9, {
      3: ['A bench with a perfect view of the dryers. Someone carved "SPIN CYCLE 4EVER" into it.', 'Sitting here, you can hear the support group. You try not to. You fail.'],
      6: 'A bench facing the dryers. Somebody left a drawing of a duck on it. The duck is folding laundry. It\'s very good at it.',
    });
    P(m, 'cone', 11, 10, {});
    ex(m, 11, 10, {
      3: 'CAUTION: WET FLOOR. The floor has been dry since 2009. The cone stays. "Floors remember," says Thaddeus, without looking up.',
      8: 'CAUTION: WET FLOOR. Someone has stuck a little Bellwether Day pennant in the top. The cone is technically in the parade now. It has never been this dry or this proud.',
    });
    P(m, 'city_basket', 8, 5, { empty: true, color: '#8ad0c8' });
    ex(m, 8, 5, ['A laundry basket with exactly one sock in it.', 'It\'s just sitting there. Waiting. You know the feeling, probably.']);
    // ---- by the dryers: the lost & found box, and a dust bunny that escaped a lint trap
    P(m, 'crate', 18, 6, {});
    ex(m, 18, 6, {
      3: ['A box marked LOST & FOUND. Forty-one single socks, a retainer, a library book from 1996, and a note taped inside the lid:', '"Came back for my wedding ring. It was here. THANK YOU. THANK YOU. THANK YOU." The note is from 2015. Rosalind reads it to the group on bad days.'],
      8: 'The LOST & FOUND box is empty. Rosalind carried every sock down to the big Lost & Found under the park, "so they can be with their people."',
    });
    m.npc('ci_dustbunny', 11, 6, {
      ...critter('dustbunny'), dir: 'left', wander: 1,
      talk: function* (g) {
        const st = stage(g.state);
        yield g.say(null, pick(g.state, {
          3: '(A dust bunny the size of a dinner roll, escaped from a dryer\'s lint trap. It rolls toward you, thinks better of it, and rolls back.)',
          5: '(The dust bunny has grown. It has absorbed a sock, a receipt, and what looks like a raccoon tax notice. It seems proud of its paperwork.)',
          6: g.inParty('quack') ? '(The dust bunny is hiding behind Quack. It has never seen anything that soft that wasn\'t a towel.)' : '(The dust bunny is asleep in a patch of dryer-warm floor.)',
          7: '(The dust bunny is vibrating gently in time with the floor. It looks like it\'s trying to purr. It does not know how. It\'s trying anyway.)',
          8: '(The dust bunny is wearing a tiny parade ribbon. Benji says Doug adopted it. Doug is a sock. It\'s a modern family.)',
        }));
        if (st <= 5) yield* chime(g, 'spike', 'Don\'t. I can see all of you about to say it. We are not related.');
      },
    });
    m.present(1, 9, 'superballoon', 'city.p.laundro_corner');
  },
});
