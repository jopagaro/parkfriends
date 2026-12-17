// Lumen Development Corp HQ — shared helpers, looks, items, shop, encounters, elevator.
// Chapter 7 "Synergy". Imported by lumen.js (the module content/index.js loads).
import { T } from '../art/terrain.js';
import { PROP_NAMES } from '../art/props.js';
import { ENEMY_ART_IDS } from '../art/enemies.js';
import { register, ITEMS, SHOPS, ENCOUNTERS } from '../game/data/registry.js';

// ---------------------------------------------------------------- prop guards
// A missing prop never crashes: returns null and the caller's m.solid still blocks.
export const has = n => PROP_NAMES.includes(n);
export const P = (m, n, x, y, o) => has(n) ? m.prop(n, x, y, o) : null;
// first available of several candidate prop names
export const PA = (m, names, x, y, o) => {
  for (const n of [].concat(names)) if (has(n)) return m.prop(n, x, y, o);
  return null;
};
// critter NPC art with a human fallback
export const critter = (id, fallback) => ENEMY_ART_IDS.includes(id) ? { enemyArt: id } : { look: fallback };

// ---------------------------------------------------------------- shells
// Interior props (src/art/_props_interior.js): wallface/counter/cubicle/shelf are
// LEFT-anchored (dx:-8 puts them on the tile's left edge); rug is anchored top-left
// (dx:-8, dy:-16); 2-tile furniture (desk, sofa, elevator) centres on x+1 with dx:8.
//
// A room: everything VOID, a 2-row wall band on top (wallface prop), floor below.
export function shell(m, x, y, w, h, floor, style = 'office') {
  m.fill(T.VOID);
  m.rect(T.CONCRETE, x, y, w, 2);
  m.solid(x, y, w, 2);
  m.rect(floor, x, y + 2, w, h - 2);
  P(m, 'wallface', x, y + 1, { w, style, dx: -8, solid: false });
}
// horizontal interior wall whose face sits on row y (solid rows y-1..y)
export function hwall(m, x, y, w, style = 'office') {
  m.rect(T.CONCRETE, x, y, w, 1);
  m.solid(x, y - 1, w, 2);
  if (!P(m, 'wallface', x, y, { w, style, dx: -8, solid: false })) m.rect(T.CONCRETE, x, y - 1, w, 2);
}
// vertical interior wall: a crisp dark strip seen from above
export function vwall(m, x, y, h) {
  m.rect(T.VOID, x, y, 1, h);
  m.solid(x, y, 1, h);
}
// low cubicle-panel run on row y (glass-office walls, cubicle backs)
export function panel(m, x, y, w, o = {}) {
  m.solid(x, y, w, 1);
  if (!P(m, 'cubicle', x, y, { w, dx: -8, solid: false, ...o })) m.rect(T.CONCRETE, x, y, w, 1);
}
export function rug(m, x, y, w, h, color) {
  if (!P(m, 'rug', x, y, { w, h, color, dx: -8, dy: -16, solid: false })) m.rect(T.CARPET, x, y, w, h);
}
// legacy name
export function partition(m, x, y, w, h) {
  if (h === 1) return panel(m, x, y, w);
  vwall(m, x, y, h);
  if (w > 1) m.solid(x, y, w, h);
}
// a couch that heals like a bench (sofa spans tiles x..x+1)
export function couch(m, x, y, o = {}) {
  if (PA(m, ['sofa', 'couch'], x, y, { dx: 8, ...o })) {
    m.solid(x, y, 2, 1);
    m.check(x, y, null, { w: 2 });
    m.checks[m.checks.length - 1].kind = 'bench';
    return;
  }
  m.bench(x, y);
}
export function plant(m, x, y, o = {}) {
  if (!PA(m, ['plant', 'planter'], x, y, o)) P(m, 'bush', x, y, o);
  m.solid(x, y, 1, 1);
}
export function window_(m, x, y, o = {}) { return P(m, 'window', x, y, { solid: false, curtain: '#8a9ab8', ...o }); }

// ---------------------------------------------------------------- people
// worker(m, id, x, y, {look|enemyArt, name, lines:[pages...], post7, post8, dir, wander, extra(g)})
// lines: array of alternatives (each a string or array of pages); a random one is said.
export function workerTalk(o) {
  return function* (g) {
    const s = g.state;
    let t;
    if (s.flag('ch8.done') && o.post8) t = o.post8;
    else if (s.flag('ch7.done') && o.post7) t = o.post7;
    else if (o.mid && o.mid.when(s)) t = o.mid.text;
    else t = o.lines;
    if (Array.isArray(t) && t.length && Array.isArray(t[0])) t = g.random(t);
    else if (Array.isArray(t) && o.pick) t = g.random(t);
    yield g.say(o.name || null, t);
    if (o.extra) yield* o.extra(g);
  };
}
export function worker(m, id, x, y, o) {
  const talk = o.talk || workerTalk(o);
  const art = o.enemyArt ? critter(o.enemyArt, o.look || LOOK.worker1) : { look: o.look || LOOK.worker1 };
  return m.npc(id, x, y, { ...art, dir: o.dir || 'down', wander: o.wander, when: o.when, talk });
}
// A cubicle pod, 4 tiles wide x 3 rows: panel run (y), two workers behind (y+1),
// two desks with CRTs (y+2). Talk across the desk (check) or from the side.
// people: [o|null, o|null] — null = empty desk (pass {empty:'text'} for a check)
export function pod(m, x, y, people = [], seed = 0) {
  panel(m, x, y, 4, { seed });
  m.solid(x, y, 4, 3);
  for (let k = 0; k < 2; k++) {
    const dx = x + k * 2, p = people[k];
    if (!PA(m, ['desk'], dx, y + 2, { dx: 8, solid: false })) m.rect(T.WOOD, dx, y + 2, 2, 1);
    if (!p) continue;
    if (p.empty) { m.check(dx, y + 2, function* (g) { yield g.say(null, p.empty); }, { w: 2 }); continue; }
    const talk = p.talk || workerTalk(p);
    worker(m, p.id || `lumen_w_${dx}_${y}`, dx + 0.5, y + 1, { ...p, talk, dir: p.dir || 'down' });
    m.check(dx, y + 2, talk, { w: 2 });
  }
}

// ---------------------------------------------------------------- looks
export const LOOK = {
  brenda:   { skin: 'b', hair: '#3a2418', hairStyle: 'bun', shirt: '#e6dcf0', pants: '#3a3a5a', accent: '#5a8ad8', accentStyle: 'badge' },
  doug:     { skin: 'a', hair: '#6a5040', hat: 'cap', hatColor: '#2a3550', shirt: '#2a3a5a', pants: '#22283a', accent: '#e8c040', accentStyle: 'badge' },
  marcus:   { skin: 'd', hair: '#1a1210', hairStyle: 'wild', shirt: '#e89a40', pants: '#4a4a6a', accent: '#2a2a2a', accentStyle: 'vest' },
  pat:      { skin: 'c', hair: '#3a2a20', hat: 'cap', hatColor: '#e8a020', shirt: '#6a4a2a', pants: '#4a3a2a' },
  todd:     { skin: 'a', hair: '#a87a4a', shirt: '#bcd4f0', pants: '#3a4258', accent: '#c83a3a', accentStyle: 'tie' },
  kendall:  { skin: 'c', hair: '#2a1a14', hairStyle: 'long', shirt: '#5aa86a', pants: '#3a3a4a', accent: '#f0e060', accentStyle: 'badge' },
  gary:     { skin: 'a', hair: '#8a8a8a', hairStyle: 'bald', shirt: '#c8b8a0', pants: '#5a5040', accent: '#5a6a3a', accentStyle: 'tie' },
  priya:    { skin: 'c', hair: '#1a1010', hairStyle: 'long', shirt: '#3a8a8a', pants: '#2a2a3a' },
  ron:      { skin: 'b', hair: '#6a4a2a', shirt: '#a84a3a', pants: '#4a4a5a' },
  desmond:  { skin: 'd', hair: '#1a1410', shirt: '#e8e8f0', pants: '#3a3a4a', accent: '#5a3a8a', accentStyle: 'tie' },
  brett:    { skin: 'a', hair: '#e0c060', hairStyle: 'wild', shirt: '#2a2a2a', pants: '#2a2a2a', accent: '#e8e8e8', accentStyle: 'vest' },
  skyler:   { skin: 'b', hair: '#f0c040', hairStyle: 'wild', shirt: '#f06aa0', pants: '#4a3a6a', accent: '#60d0e0', accentStyle: 'badge' },
  janet:    { skin: 'a', hair: '#b0a0a0', hairStyle: 'bun', shirt: '#8a6aa8', pants: '#3a3048', coat: true },
  chef:     { skin: 'c', hair: '#2a2020', hat: 'chef', hatColor: '#f4f4f4', shirt: '#f0f0f0', pants: '#3a3a3a' },
  nikhil:   { skin: 'c', hair: '#1a1210', hairStyle: 'wild', shirt: '#3a3a4a', pants: '#2a2a38' },
  dale:     { skin: 'a', hair: '#9a8a7a', hairStyle: 'bald', shirt: '#d8d8e0', pants: '#3a3a48', accent: '#3a5a9a', accentStyle: 'tie' },
  victor:   { skin: 'a', hair: '#e4e4ec', shirt: '#4a4a5a', pants: '#2e2e3a', coat: true, accent: '#3a7a4a', accentStyle: 'tie' },
  margaret: { skin: 'b', hair: '#c8c8d0', hairStyle: 'bun', shirt: '#6a2a3a', pants: '#2a2a32' },
  worker1:  { skin: 'b', hair: '#4a3020', shirt: '#9ab0d0', pants: '#3a3a4a', accent: '#8a3a3a', accentStyle: 'tie' },
  worker2:  { skin: 'd', hair: '#1a1210', hairStyle: 'bun', shirt: '#d89ab0', pants: '#3a3048' },
  worker3:  { skin: 'a', hair: '#c89048', hairStyle: 'long', shirt: '#a8c890', pants: '#4a4a5a' },
  worker4:  { skin: 'c', hair: '#2a2020', shirt: '#e0c070', pants: '#3a3a4a', accent: '#3a3a6a', accentStyle: 'tie' },
  janitor:  { skin: 'd', hair: '#d0d0d0', hat: 'cap', hatColor: '#5a6a4a', shirt: '#6a7a5a', pants: '#4a5040' },
};

// ---------------------------------------------------------------- items
register(ITEMS, {
  lumen_badge: { name: 'Visitor Badge', kind: 'key', price: 0,
    desc: 'HELLO MY NAME IS: NEW HIRE. The photo is of an elbow.' },
  lumen_grainbowl: { name: 'Grain Bowl', kind: 'food', price: 48, heal: 160, target: 'ally',
    desc: 'Farro, kale, a tahini drizzle and quiet judgment. Restores 160 HP.' },
  lumen_kombucha: { name: 'Office Kombucha', kind: 'food', price: 40, pp: 40, target: 'ally',
    desc: 'Fermented on Floor 7 by a guy named Jory. Restores 40 PP.' },
  lumen_sheetcake: { name: 'Sheet Cake Slice', kind: 'food', price: 30, heal: 110, target: 'ally',
    desc: '"HAPPY BIRTHDAY CA" — the rest was eaten. Restores 110 HP.' },
  lumen_coldbrew: { name: 'Cold Brew', kind: 'food', price: 60, heal: 60, pp: 25, target: 'ally',
    desc: 'Steeped for 20 hours, like a quarterly review. Restores 60 HP and 25 PP.' },
  lumen_catering: { name: 'Leftover Catering', kind: 'food', price: 120, heal: 140, target: 'allAllies',
    desc: 'Wraps from a meeting that ended. Feeds the whole party: 140 HP each.' },
  lumen_reply_all: { name: 'Reply-All Email', kind: 'battle', price: 70, dmg: 70, status: 'distracted', chance: 0.5, target: 'allEnemies',
    desc: 'Sends a message to everyone. Hits all foes, and may leave them distracted (re: re: re:).' },
  lumen_stress_ball: { name: 'Stress Ball', kind: 'charm', price: 0, stats: { luck: 6, guts: 4 },
    desc: 'Shaped like a globe. Squeezing it makes the world feel briefly manageable.' },
  lumen_lanyard: { name: 'Exec Lanyard', kind: 'charm', price: 0, stats: { def: 6, spd: 3 },
    desc: 'Woven navy. Makes people assume you are supposed to be here.' },
  lumen_ergo_cushion: { name: 'Lumbar Cushion', kind: 'gear', price: 0, stats: { def: 10 }, who: ['shelly'],
    desc: 'Ergonomic. Shelly has never had lumbar support before. She is moved.' },
});

register(SHOPS, {
  lumen_cafeteria: {
    name: 'Lumen Cafeteria',
    greeting: 'Welcome to Nourish™, the Lumen dining experience. Today\'s theme is "food."',
    items: ['lumen_grainbowl', 'lumen_kombucha', 'lumen_coldbrew', 'lumen_catering', 'lumen_sheetcake', 'feast', 'sundae', 'energy', 'gourmet', 'lumen_reply_all'].filter(Boolean),
  },
});

register(ENCOUNTERS, {
  lumen_cohort:    { enemies: ['intern', 'intern', 'intern'] },
  lumen_oneonone:  { enemies: ['manager', 'intern'] },
  lumen_paperjam:  { enemies: ['printer', 'printer'] },
  lumen_greenery:  { enemies: ['plant', 'plant'] },
  lumen_alignment: { enemies: ['synergy', 'poster'] },
  lumen_offsite:   { enemies: ['manager', 'synergy', 'poster'] },
  lumen_wall:      { enemies: ['poster', 'poster', 'poster'] },
});

// ---------------------------------------------------------------- flags
// Chapter flow (set in order):
//   ch7.started  lumen.onboarded  lumen.badge  lumen.orientation  lumen.fun
//   lumen.allhands  lumen.labAccess  lumen.daleBeaten (+ keycard)  ch7.done
export const F = (s, n) => s.flag(n);
export const post7 = s => s.flag('ch7.done');
export const post8 = s => s.flag('ch8.done');

// ---------------------------------------------------------------- elevator
// Arrival points are right in front of each floor's elevator doors.
export const FLOORS = [
  { key: 'L',  label: 'L  Lobby',    map: 'lumen_lobby',     x: 12, y: 4 },
  { key: '4',  label: '4  Office',   map: 'lumen_office',    x: 14, y: 4 },
  { key: '7',  label: '7  Wellness', map: 'lumen_breakroom', x: 13, y: 4 },
  { key: '12', label: '12 Synergy',  map: 'lumen_lab',       x: 4,  y: 4,
    need: s => s.flag('lumen.labAccess'),
    locked: ['The button for 12 is lit, then unlit. A small screen says: SYNERGY LAB — AUTHORIZED SYNERGISTS ONLY.',
             'Someone has written "interns: use your badge" on a sticky note under it.'] },
  { key: '30', label: '30 Executive', map: 'lumen_exec',     x: 4,  y: 4,
    need: s => s.flag('lumen.keycard'),
    locked: ['The 30 button is brass, and recessed, and smug. Next to it: a keycard slot.',
             'A plaque reads: EXECUTIVE FLOOR. IF YOU HAVE TO ASK, PLEASE DON\'T.'] },
];

const MUZAK = [
  'The elevator plays a smooth-jazz cover of the Bellwether Day Parade march.',
  'The elevator plays a pan-flute version of a song about a rainstorm. It is not raining.',
  'The elevator plays the hold music from Glenn\'s IT ticket. It has followed him here.',
  'The elevator plays nothing. The silence is branded.',
  'A screen in the elevator shows the weather (indoor: 71 degrees, always) and a quote: "Build tomorrow, today." — V. Lumen',
];

export function* elevator(g, here) {
  const s = g.state;
  const labels = FLOORS.map(f => f.label);
  labels.push('Cancel');
  yield g.say(null, g.random(MUZAK));
  const i = yield g.ask('Which floor?', labels, { cancelIndex: labels.length - 1 });
  if (i == null || i >= FLOORS.length) return;
  const f = FLOORS[i];
  if (f.map === here) {
    yield g.say(null, 'You press the button for the floor you are already on. The elevator dings anyway, supportively.');
    return;
  }
  if (f.need && !f.need(s)) { yield g.say(null, f.locked); return; }
  g.sfx('door');
  yield g.warp(f.map, f.x, f.y, 'down');
}
// helper: elevator doors on the wall row y (the wall's bottom row), spanning x..x+w-1
export function elevatorBank(m, here, x, y, w = 4) {
  if (has('elevator')) for (let i = x; i + 1 < x + w; i += 2) m.prop('elevator', i, y, { dx: 8, solid: false });
  else m.rect(T.CONCRETE, x, y, w, 1);
  m.check(x, y, function* (g) { yield* elevator(g, here); }, { w });
}
