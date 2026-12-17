// Lumen Site 1 (construction) — shared helpers, looks, items, shops, encounters.
// Imported by construction.js and construction_interiors.js.
import { T } from '../art/terrain.js';
import { PROP_NAMES } from '../art/props.js';
import { register, ITEMS, SHOPS, ENCOUNTERS } from '../game/data/registry.js';

// ------------------------------------------------------------------ prop helpers
export const hasProp = n => PROP_NAMES.includes(n);
// place the first prop name that exists; if none exist run fb() (or nothing)
export function P(m, names, x, y, o = {}, fb) {
  for (const n of [].concat(names)) if (hasProp(n)) return m.prop(n, x, y, o);
  if (fb) fb();
  return null;
}
// horizontal chain-link run (tiles x0..x1 on row y), always solid
export function hfence(m, x0, x1, y, o = {}) {
  for (let x = x0; x <= x1; x += 8) {
    const w = Math.min(8, x1 - x + 1);
    P(m, ['chainfence'], x, y, { w, dx: -8, ...o });
  }
  m.solid(x0, y, x1 - x0 + 1, 1);
}
// vertical chain-link run (tiles y0..y1 in column x), always solid
export function vfence(m, x, y0, y1, o = {}) {
  for (let y = y0; y <= y1; y += 6) {
    const yb = Math.min(y1, y + 5), h = yb - y + 1;
    if (hasProp('chainfenceV')) m.prop('chainfenceV', x, yb, { h, ...o });
    else P(m, ['fenceV'], x, yb, { h, color: '#b8b8cc', ...o });
  }
  m.solid(x, y0, 1, y1 - y0 + 1);
}
// a building/vehicle-sized thing: try props, else a solid block (so collision is right)
export function big(m, names, x, y, w, h, o = {}) {
  const hnd = P(m, names, x, y, o);
  if (!hnd) m.solid(x - Math.floor(w / 2), y - h + 1, w, h);
  return hnd;
}
// door warp: prop door if the prop has one, else a 1-tile warp at (dx,dy)
// (also a warp on the tile just in front, so the door is always reachable; gating applies to both)
export function doorTo(m, hnd, dx, dy, to, spawn) {
  const ws = [];
  if (hnd && hnd.p && hnd.p.door) ws.push(m.door(hnd, to, spawn));
  ws.push(m.warp(dx, dy, 1, 1, to, spawn));
  const h = ws[ws.length - 1];
  return new Proxy(h, { set(t, k, v) { for (const w of ws) w[k] = v; return true; } });
}
// interior shell: VOID outside, floor inside, wall rows on top; returns nothing
export function room(m, w, h, floor, { wallRows = 2, wall = '#d8d0c0', exitX = null } = {}) {
  m.fill(T.VOID);
  m.rect(floor, 1, 1, w - 2, h - 2);
  if (hasProp('wallface')) m.prop('wallface', 1, wallRows, { w: w - 2, h: wallRows, dx: -8, color: wall });
  else m.rect(T.CONCRETE, 1, 1, w - 2, wallRows);
  m.solid(0, 0, w, wallRows + 1);   // top wall
  m.solid(0, 0, 1, h); m.solid(w - 1, 0, 1, h);
  if (exitX == null) m.solid(0, h - 1, w, 1);
  else { m.set(floor, exitX, h - 1); m.solid(0, h - 1, exitX, 1); m.solid(exitX + 1, h - 1, w - exitX - 1, 1); }
}

// ------------------------------------------------------------------ script helpers
// a party member's line, only if they are in the party
export function* line(g, id, text) { if (g.inParty(id)) yield g.say(g.name(id), text); }
export const SHELLY = 'Shelly';

// story stage on site (for dialogue that changes with progress)
// 0 pre-ch6 | 1 ch6 before hats | 2 hats on | 3 Rex beaten | 4 ch6 done | 5 ch7 done | 6 ch8 done | 7 epilogue
export function stage(g) {
  if (g.flag('epilogue.done')) return 7;
  if (g.flag('ch8.done')) return 6;
  if (g.flag('ch7.done')) return 5;
  if (g.flag('ch6.done')) return 4;
  if (g.flag('ch6.rexBeaten')) return 3;
  if (g.flag('ch6.hardhats')) return 2;
  if (g.flag('ch6.started') || g.flag('ch5.done')) return 1;
  return 0;
}

// ------------------------------------------------------------------ looks
const VEST = { accent: '#ff8a1e', accentStyle: 'vest' };
export const LOOK = {
  rex:      { skin: 'c', hair: '#3a2418', hairStyle: 'short', hat: 'hardhat', hatColor: '#f4f4f0', shirt: '#4a6ab0', pants: '#3a3a48', shoes: '#5a3a22', ...VEST },
  marisol:  { skin: 'b', hair: '#2a1a14', hairStyle: 'bun', hat: 'cap', hatColor: '#2a3a6a', shirt: '#3a4a7a', pants: '#2a2a3a', accent: '#e8c040', accentStyle: 'badge' },
  bernie:   { skin: 'd', hair: '#c86a3a', hairStyle: 'bun', hat: 'hardhat', hatColor: '#4ab84a', shirt: '#f2e84a', pants: '#3a4a6a', ...VEST },
  phil:     { skin: 'a', hair: '#7a5a3a', hairStyle: 'short', hat: 'hardhat', hatColor: '#f2c230', shirt: '#e86a3a', pants: '#4a4a6a', ...VEST },
  deb:      { skin: 'c', hair: '#1a1a22', hairStyle: 'long', hat: 'hardhat', hatColor: '#3a7ae0', shirt: '#7a4a9a', pants: '#3a3a4a', ...VEST },
  vonda:    { skin: 'd', hair: '#5a3a2a', hairStyle: 'ponytail', hat: 'hardhat', hatColor: '#e86a3a', shirt: '#8a9aa8', pants: '#3a4a6a', ...VEST },
  iggy:     { skin: 'a', hair: '#3a2418', hairStyle: 'wild', hat: 'hardhat', hatColor: '#3a7ae0', shirt: '#4a8a5a', pants: '#3a4a6a', ...VEST },
  rosa:     { skin: 'b', hair: '#3a2418', hairStyle: 'long', hat: 'hardhat', hatColor: '#f2c230', shirt: '#4a8a5a', pants: '#3a3a4a', ...VEST },
  pat:      { skin: 'd', hair: '#d8d0c0', hairStyle: 'short', hat: 'ranger', hatColor: '#c8a86a', shirt: '#c8b890', pants: '#6a5a4a', ...VEST },
  brayden:  { skin: 'a', hair: '#e8c868', hairStyle: 'short', shirt: '#f4f4f4', pants: '#4a4a5a', accent: '#5aa0e0', accentStyle: 'tie' },
  kev:      { skin: 'c', hair: '#2a1a14', hairStyle: 'bald', hat: 'chef', hatColor: '#ffffff', shirt: '#e84a52', pants: '#3a3a4a' },
  lou:      { skin: 'a', hair: '#9a9a9a', hairStyle: 'short', hat: 'hardhat', hatColor: '#e84a3a', shirt: '#5a6a8a', pants: '#3a3a4a', ...VEST },
  pam:      { skin: 'b', hair: '#6a3a2a', hairStyle: 'bun', shirt: '#c86a9a', pants: '#3a3a4a', accent: '#f4f4f4', accentStyle: 'badge' },
  dennis:   { skin: 'a', hair: '#5a4a3a', hairStyle: 'short', hat: 'hardhat', hatColor: '#f2c230', shirt: '#6a8ab0', pants: '#4a4a6a', ...VEST },
  hector:   { skin: 'b', hair: '#1a1a1a', hairStyle: 'short', hat: 'hardhat', hatColor: '#f2f2f2', shirt: '#a85a3a', pants: '#3a3a4a', ...VEST },
  walt:     { skin: 'c', hair: '#c8c8c8', hairStyle: 'bald', hat: 'beanie', hatColor: '#e8762a', shirt: '#3a5a3a', pants: '#4a3a2a', coat: true, ...VEST },
  june:     { skin: 'd', hair: '#e8d8a8', hairStyle: 'long', hat: 'hardhat', hatColor: '#f2c230', shirt: '#5a9ad0', pants: '#3a3a4a', ...VEST },
  victor:   { skin: 'a', hair: '#e8e8e8', hairStyle: 'short', shirt: '#2a2a3a', pants: '#2a2a3a', coat: true, accent: '#c8a040', accentStyle: 'tie' },
};

// ------------------------------------------------------------------ items
register(ITEMS, {
  construction_hardhat: { name: 'Site Hard Hat', kind: 'charm', price: 0, stats: { def: 8, guts: 2 },
    desc: 'Lumen Site 1 issue. Inside, it says ONE SIZE FITS ALL in a font that sounds unsure.' },
  construction_safetyvest: { name: 'Hi-Vis Vest', kind: 'charm', price: 0, stats: { def: 5, luck: 8 },
    desc: 'Visible from space, which is the point. Awarded for reading every sign. Every one.' },
  construction_steeltoes: { name: 'Steel Toes', kind: 'charm', price: 300, stats: { def: 12, spd: -2 },
    desc: 'Boots with a little bit of bridge in them. Heavy. Reassuring. Heavy.' },
  construction_spiritlevel: { name: 'Spirit Level', kind: 'charm', price: 180, stats: { luck: 10, guts: 2 },
    desc: 'The bubble is never quite in the middle. Neither is anyone. Raises luck.' },
  construction_earmuffs: { name: 'Ear Muffs', kind: 'charm', price: 150, stats: { def: 4, guts: 5 },
    desc: 'Blocks out jackhammers, sirens and most criticism.' },
  construction_lunchpail: { name: 'Lunch Pail', kind: 'food', price: 60, heal: 140, target: 'ally',
    desc: 'A sandwich, an apple, and a note that says "be careful up there." Restores a lot of HP.' },
  construction_thermos: { name: 'Union Coffee', kind: 'food', price: 50, pp: 30, target: 'ally',
    desc: 'Contractually hot. Restores 30 PP.' },
  construction_calzone: { name: 'Concrete Calzone', kind: 'food', price: 34, heal: 95, target: 'ally',
    desc: 'It is not made of concrete. It is just that dense. Restores HP.' },
  construction_donut: { name: 'Site Donut', kind: 'food', price: 14, heal: 45, target: 'ally',
    desc: 'From a box someone brought on Monday. It is Thursday somewhere. Restores a little HP.' },
  construction_rexclipboard: { name: 'Foreman\'s Clipboard', kind: 'key', price: 0,
    desc: 'Three lines, three handwritings: CLOSE IT. — Thorne / REZONE IT. — Johnson / DIG IT. — Rex. One handshake.' },
  construction_warehousekey: { name: 'Warehouse Key', kind: 'key', price: 0,
    desc: 'Rex\'s key. The tag says WAREHOUSE B (THE ONE WITH THE DUCK).' },
});

// ------------------------------------------------------------------ shops
register(SHOPS, {
  construction_foodtruck: { name: 'The Lunch Box (Food Truck)',
    greeting: 'Welcome to the Lunch Box! Everything is wrapped in foil. Even the foil.',
    items: ['construction_calzone', 'burrito', 'hotdog', 'construction_lunchpail', 'construction_donut', 'coffee', 'construction_thermos', 'energy', 'juice'] },
  construction_supply: { name: 'Site Supply Container',
    greeting: 'Site Supply. If anybody from Lumen asks, you were never here, and neither were these earmuffs.',
    items: ['construction_steeltoes', 'construction_earmuffs', 'construction_spiritlevel', 'bandaid', 'pep', 'stinkbomb', 'popper', 'whistle'] },
  construction_vending: { name: 'SNAX-O-MATIC',
    greeting: 'SNAX-O-MATIC 3000. ALL SALES FINAL. NO STAMPS. NO SEALS. NO WITNESSING OF ANY KIND.',
    items: ['construction_donut', 'trailmix', 'crackers', 'juice', 'energy', 'coffee'] },
});

// ------------------------------------------------------------------ encounters
register(ENCOUNTERS, {
  construction_demo:    { enemies: ['jackhammer', 'hardhat', 'tape'], bg: 'construction' },
  construction_hardhats: { enemies: ['hardhat', 'hardhat', 'cone'], bg: 'construction' },
  construction_mix:     { enemies: ['mixer', 'tape'], bg: 'construction' },
  construction_garyhammer: { enemies: ['jackhammer', 'jackhammer'], bg: 'construction', canRun: false },
  // every overworld foe on the site carries an encounter id so its battle gets the site backdrop
  // (bare enemy ids have no bg and would fall back to the park one)
  construction_tapes:   { enemies: ['tape', 'tape'], bg: 'construction' },
  construction_bunnies: { enemies: ['dustbunny', 'dustbunny'], bg: 'construction' },
  construction_conehat: { enemies: ['cone', 'hardhat'], bg: 'construction' },
  construction_wh_dust: { enemies: ['dustbunny', 'dustbunny', 'tape'], bg: 'construction' },
  construction_wh_tape: { enemies: ['tape', 'dustbunny'], bg: 'construction' },
  construction_wh_hat:  { enemies: ['hardhat', 'dustbunny'], bg: 'construction' },
  construction_wh_cone: { enemies: ['cone', 'cone', 'tape'], bg: 'construction' },
});

// fixed foes: [enemyId, x, y, encounterId, wander]
export function siteFoes(m, list, o = {}) {
  for (const [id, x, y, encounter, wander = 3] of list) m.enemy(id, x, y, { encounter, wander, when: o.when });
}

export const SITE_TABLE = [['cone', 4], ['tape', 3], ['hardhat', 3], ['jackhammer', 2], ['mixer', 1], ['dustbunny', 2]];

// deterministic scatter of small NON-solid decor on soft ground (never blocks a path)
export function scatter(m, x0, y0, w, h, n, names, seed = 1, opts = {}) {
  let s = (seed * 7919) % 233280;
  const rnd = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  const okT = opts.on || [T.SOIL, T.MUD, T.GRASS, T.FOREST];
  let placed = 0, tries = 0;
  while (placed < n && tries < n * 25) {
    tries++;
    const x = x0 + Math.floor(rnd() * w), y = y0 + Math.floor(rnd() * h);
    if (!okT.includes(m.get(x, y))) continue;
    const pick = names[Math.floor(rnd() * names.length)];
    const [nm, o] = Array.isArray(pick) ? pick : [pick, {}];
    P(m, [nm], x, y, { solid: false, dx: Math.round(rnd() * 8 - 4), dy: Math.round(rnd() * 6 - 4), seed: 1 + Math.floor(rnd() * 97), ...o });
    placed++;
  }
}
// three-way dialogue by story stage: [before ch6 done, ch6/ch7 done, after ch8]
export function talkBy(S, pre, mid, post) {
  return function* (g) {
    const st = stage(g);
    const t = st >= 6 ? post : st >= 4 ? mid : pre;
    yield g.say(S, typeof t === 'function' ? t(g) : t);
  };
}
