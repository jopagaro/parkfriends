// Workbench: ?view=props[&z=3][&only=tree,pine][&bg=#hex][&sec=nature]
// Lays out every prop (animated) on grass with labels, plus characters for scale.
import { prop, BUILD } from '../src/art/props.js';
import { partySprite, humanSprite } from '../src/art/characters.js';
import { drawText } from '../src/core/font.js';

// [name, opts] samples; any registered prop not listed gets {} appended.
const SAMPLES = [
  '#nature',
  ['tree', {}], ['tree', { size: 1.2, seed: 4, fruit: '#e84a52' }], ['tree', { leaf: 'autumn', seed: 2, size: 0.85 }], ['tree', { leaf: 'pink', seed: 5 }],
  ['pine', {}], ['pine', { size: 0.8 }], ['bush', {}], ['bush', { flowers: '#f07a9a', seed: 6 }], ['bush', { size: 0.7, leaf: 'dark' }],
  ['treeline', { w: 6, h: 2 }], ['hedge', { w: 3 }], ['rock', {}], ['rock', { size: 1.5 }], ['stump', {}], ['log', {}],
  ['mushroom', {}], ['mushroom', { color: '#6ad4c8', glow: true }], ['flowers', {}], ['tuft', {}], ['lilypad', { flower: true }], ['reeds', {}],
  '#park',
  ['bench', {}], ['bench', { broken: true, color: '#8a6a9a' }], ['picnic', {}], ['lamp', { lit: true }], ['lamp', {}], ['trashcan', {}], ['trashcan', { tipped: true }],
  ['sign', {}], ['noticeboard', {}], ['phone', {}], ['mailbox', {}], ['hydrant', {}], ['fence', { w: 3 }], ['fenceV', { h: 2 }], ['chainfence', { w: 3, tape: true }],
  ['statue', { pigeon: true }], ['swings', {}], ['slide', {}], ['dock', { w: 3 }], ['fountain', {}], ['oak', {}],
  '#suburb',
  ['house', { w: 6 }], ['house', { w: 5, wall: '#c8e0f0', roof: '#4a64c8', door: '#e84a52', doorAt: 0.3, lab: true }], ['house', { w: 4, wall: '#f8d8e0', roof: '#7a5aa8', chimney: false, dormer: false }],
  ['car', {}], ['car', { color: '#4a7ae8', flip: true }], ['pickup', { logo: true }],
  '#city',
  ['building', { w: 6, floors: 3, sign: 'BURGER', awning: '#e84a52', store: true }], ['building', { w: 5, floors: 4, glass: true, color: '#7a8aa8', watertower: true }],
  ['building', { w: 4, floors: 2, color: '#e8c070', sign: 'BOOKS', signColor: '#2a6a5a', signText: '#fffbe8' }],
  ['cone', {}], ['barrier', {}], ['vending', {}], ['vending', { eyes: true, color: '#4a7ae8' }], ['bin', {}], ['dumpster', {}], ['manhole', {}], ['planter', {}],
  ['busstop', {}], ['newsbox', {}], ['streetsign', { text: 'ELM ST' }], ['trafficlight', {}], ['bikerack', {}], ['cafetable', {}],
  '#construction',
  ['excavator', {}], ['crane', {}], ['dirtpile', {}], ['pipes', {}], ['trailer', { sign: true }], ['drill', {}],
  '#parade',
  ['flagpole', {}], ['balloons', {}], ['tent', {}], ['float', {}], ['stringlights', { w: 6 }],
  '#interior',
  ['wallface', { w: 4, style: 'plain' }], ['wallface', { w: 4, style: 'wallpaper' }], ['wallface', { w: 4, style: 'brick' }], ['wallface', { w: 4, style: 'office' }],
  ['wallface', { w: 4, style: 'lab' }], ['wallface', { w: 4, style: 'wood' }], ['wallface', { w: 4, style: 'cave' }],
  ['window', {}], ['door_in', {}], ['counter', { w: 3 }], ['shelf', { w: 2, goods: true }], ['table', {}], ['chair', {}], ['bed', {}], ['sofa', {}], ['plant', {}],
  ['bookshelf', {}], ['desk', {}], ['labmachine', {}], ['fridge', {}], ['cubicle', { w: 2 }], ['printer', {}], ['watercooler', {}], ['elevator', {}],
  ['rug', { w: 3, h: 2 }], ['tv', {}], ['piano', {}], ['stove', {}], ['register', {}], ['arcade', {}],
  '#underground',
  ['root', { w: 4 }], ['glowshroom', {}], ['lostpile', {}], ['oldfountain', {}], ['heartroot', {}], ['stalagmite', {}], ['crystal', {}],
  '#decor',
  ['pebbles', {}], ['puddle', {}], ['puddle', { size: 2 }], ['leaves', {}], ['clover', {}], ['daisies', {}], ['picnicblanket', {}], ['leafpile', {}],
  ['sunflower', {}], ['cattails', {}], ['birdbath', {}], ['birdhouse', {}], ['flowerpot', {}], ['fern', {}], ['gnome', {}], ['flamingo', {}],
  ['sprinkler', {}], ['windchime', {}], ['kitetree', {}], ['gardenbed', { w: 2 }], ['laundryline', { w: 4 }],
  '#clutter',
  ['crate', {}], ['crate', { stack: 2 }], ['pallet', {}], ['barrel', {}], ['barrel', { color: '#4a7ae8' }], ['sandbags', {}], ['conestack', {}], ['umbrellatable', {}],
  ['cooler', {}], ['chalk', {}], ['hopscotch', {}], ['trash', {}], ['mitten', {}], ['papers', {}], ['skateboard', {}], ['bicycle', {}], ['cart', {}],
  ['bucket', {}], ['bucket', { kind: 'sand' }], ['toolbox', {}], ['ladder', {}], ['hose', {}],
];

// Section files under development (merged into props.js when finished)
const SECTIONS = ['_props_v_trucks', '_props_v_yard']; // dev section files (merged into props.js when done; 404 = ignored)

export async function renderProps(c, params) {
  for (const s of SECTIONS) {
    try { (await import(`../src/art/${s}.js?v=${Date.now()}`)).install(BUILD); } catch (e) { if (!String(e.message).includes('Failed to fetch')) console.error(s, e); }
  }
  const PROP_NAMES = Object.keys(BUILD);
  const Z = +(params.get('z') || 3);
  const only = params.get('only') ? params.get('only').split(',') : null;
  const sec = params.get('sec');
  const W = +(params.get('w') || 640);
  const list = [];
  let section = '';
  const seen = new Set();
  // &samples=[["glowshroom",{"variant":1}],...] overrides the built-in sample list
  const custom = params.get('samples') ? JSON.parse(params.get('samples')) : null;
  for (const s of custom || SAMPLES) {
    if (typeof s === 'string') { section = s.slice(1); continue; }
    seen.add(s[0]);
    if (only && !only.includes(s[0])) continue;
    if (sec && sec !== section) continue;
    list.push({ name: s[0], opts: s[1], section });
  }
  if (!custom) for (const n of PROP_NAMES) if (!seen.has(n) && (!only || only.includes(n)) && !sec) list.push({ name: n, opts: {}, section: 'other' });

  // layout: flow rows, items aligned on a shared ground line per row
  const items = [];
  let x = 8, rowTop = 8, rowH = 0, row = [];
  const flush = () => {
    const up = Math.max(24, ...row.map(it => it.p.ay)), down = Math.max(...row.map(it => it.p.frames[0].height - it.p.ay));
    for (const it of row) it.y = rowTop + up - it.p.ay;
    rowTop += up + down + 14; x = 8; rowH = 0; row = [];
  };
  const errors = [];
  let lastSec = null;
  for (const it of list) {
    try { it.p = prop(it.name, it.opts); } catch (e) { errors.push(it.name + ': ' + e.message); console.error(e); continue; }
    const fw = it.p.frames[0].width, fh = it.p.frames[0].height;
    if (it.section !== lastSec) { if (row.length) flush(); x = 46; }
    lastSec = it.section;
    if (x + fw > W - 8 && row.length) flush();
    it.x = x; x += Math.max(fw, 30) + 8;
    rowH = Math.max(rowH, fh + 10);
    row.push(it); items.push(it);
  }
  flush();
  const H = Math.max(60, rowTop + 40);
  c.width = W * Z; c.height = H * Z;
  const fb = document.createElement('canvas'); fb.width = W; fb.height = H;
  const g = fb.getContext('2d');
  const ctx = c.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  const shelly = partySprite('shelly');
  const npc = humanSprite({ hairStyle: 'short', hair: '#5a3a2a', shirt: '#34a0a0', pants: '#5a5a7a' });
  const bg = params.get('bg') || '#72c25a';
  const t0 = performance.now();
  const draw = () => {
    const t = (performance.now() - t0) / 1000;
    g.fillStyle = bg; g.fillRect(0, 0, W, H);
    for (const it of items) {
      const p = it.p, fi = p.fps ? Math.floor(t * p.fps) % p.frames.length : 0;
      const fr = p.frames[fi] || p.frames[0];
      // anchor marker + collider
      if (params.get('col')) {
        g.fillStyle = 'rgba(255,0,0,0.35)';
        if (p.col) g.fillRect(it.x + p.ax + p.col[0], it.y + p.ay + p.col[1], p.col[2], p.col[3]);
      }
      g.drawImage(fr, it.x, it.y);
      if (params.get('col')) { g.fillStyle = '#ff00ff'; g.fillRect(it.x + p.ax, it.y + p.ay, 1, 1); }
      drawText(g, it.name, it.x, it.y + fr.height + 1, '#1a3a1a');
    }
    // characters for scale at the start of each section's first row
    const firsts = new Map();
    for (const it of items) if (!firsts.has(it.section)) firsts.set(it.section, it);
    for (const it of firsts.values()) {
      const gy = it.y + it.p.ay;
      g.drawImage(shelly.down.idle, 4, gy - shelly.h + 2);
      g.drawImage(npc.down.idle, 22, gy - npc.h + 2);
    }
    if (errors.length) errors.forEach((e, i) => drawText(g, e, 8, H - 30 + i * 10, '#a00'));
    ctx.drawImage(fb, 0, 0, W * Z, H * Z);
    requestAnimationFrame(draw);
  };
  draw();
}
