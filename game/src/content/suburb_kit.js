// Green Shire Suburb — shared helpers, looks, items, shops, encounters.
// Imported by suburb.js and suburb_rooms.js.
import { T } from '../art/terrain.js';
import { PROP_NAMES } from '../art/props.js';
import { register, ITEMS, SHOPS, ENCOUNTERS } from '../game/data/registry.js';

// ------------------------------------------------------------------ prop helpers
export const hasProp = n => PROP_NAMES.includes(n);
// place the first prop name that exists (never crashes on a missing prop)
export function P(m, names, x, y, o = {}) {
  for (const n of [].concat(names)) if (hasProp(n)) return m.prop(n, x, y, o);
  return null;
}
// house / building: prop if it exists, otherwise a solid block so collision stays right.
// (cx, by) = tile under the bottom-centre of the facade. w should be odd.
export function house(m, cx, by, w, o = {}) {
  const h = P(m, 'house', cx, by, { w, ...o });
  if (!h) { m.rect(T.BRICK, cx - (w >> 1), by - 2, w, 3); m.solid(cx - (w >> 1), by - 3, w, 4); }
  return h;
}
// tile column of a house's door (falls back to the centre)
export function doorCol(h, cx) {
  if (h && h.p && h.p.door) return Math.floor((h.x + h.p.door.x) / 16);
  return cx;
}
// door warp into an interior; also defines the outdoor spawn just in front of the door
export function houseDoor(m, h, cx, by, to, toSpawn, backSpawn) {
  const dc = doorCol(h, cx);
  let wp;
  if (h && h.p && h.p.door) wp = m.door(h, to, toSpawn);
  else wp = m.warp(dc, by, 1, 1, to, toSpawn);
  if (backSpawn) m.spawn(backSpawn, dc, by + 1, 'down');
  return wp;
}
// a locked front door with something to say
export function lockedDoor(m, h, cx, by, script) {
  m.check(doorCol(h, cx), by, script);
}
// horizontal picket fence tiles x0..x1 on row y, with optional gap columns
export function picket(m, x0, x1, y, gaps = [], o = {}) {
  let x = x0;
  while (x <= x1) {
    if (gaps.includes(x)) { x++; continue; }
    let e = x; while (e + 1 <= x1 && !gaps.includes(e + 1) && e - x < 6) e++;
    P(m, 'fence', x, y, { w: e - x + 1, dx: -8, ...o });
    m.solid(x, y, e - x + 1, 1);
    x = e + 1;
  }
}
// vertical picket fence in column x, rows y0..y1
export function picketV(m, x, y0, y1, o = {}) {
  for (let y = y0; y <= y1; y += 5) {
    const yb = Math.min(y1, y + 4);
    P(m, 'fenceV', x, yb, { h: yb - y + 1, ...o });
  }
  m.solid(x, y0, 1, y1 - y0 + 1);
}
// dense tree wall (block of w x h tiles, top-left at x,y)
export function trees(m, x, y, w, h, o = {}) {
  m.rect(T.FOREST, x, y, w, h);
  for (let i = 0; i < w; i += 8) {
    const ww = Math.min(8, w - i);
    P(m, 'treeline', x + i, y + h - 1, { w: ww, h, dx: -8, seed: x * 7 + y * 3 + i, ...o });
  }
  m.solid(x, y, w, h);
}
// interior shell: VOID outside, floor inside, wall band on top, door gap at the bottom.
export function room(m, w, h, floor, { wall = 'plain', color, exitX = null, exitW = 1, wallRows = 2 } = {}) {
  m.fill(T.VOID);
  m.rect(floor, 1, wallRows, w - 2, h - wallRows - 1);
  if (exitX != null) m.rect(floor, exitX, h - 1, exitW, 1);
  if (hasProp('wallface')) m.prop('wallface', 1, wallRows - 1, { w: w - 2, h: wallRows, style: wall, color, dx: -8 });
  else m.rect(T.CONCRETE, 1, 0, w - 2, wallRows);
  m.solid(0, 0, w, wallRows);
  m.solid(0, 0, 1, h); m.solid(w - 1, 0, 1, h);
  if (exitX == null) m.solid(0, h - 1, w, 1);
  else { m.solid(0, h - 1, exitX, 1); m.solid(exitX + exitW, h - 1, w - exitX - exitW, 1); }
}
// exit at the bottom of an interior: a mat, a warp out, and the arrival spawn just above it
export function exitDoor(m, x, h, to, spawn, inSpawn = 'door', w = 1) {
  P(m, ['doormat', 'rug'], x, h - 2, { w, h: 1, dx: -8, dy: -16, solid: false, color: '#b8584a' });
  m.warp(x, h - 1, w, 1, to, spawn);
  m.spawn(inSpawn, x, h - 2, 'up');
}
// a porch swing / armchair that heals like a bench
export function* restScript(g, text) {
  yield g.say(null, text);
  g.heal();
  yield g.say(null, "It isn't a bench. It doesn't remember you. But it's willing to learn. (HP and PP restored.)");
}

// ------------------------------------------------------------------ story stage
// 0: Ch1 not finished   1: Ch2, gnomes still striking   2: Gnorman settled
// 3: Ch2 done   4: Ch3 done (goose)   5: Ch4 done (raccoons)   6: Ch5 done (permit)
// 7: Ch6 done (Quack found)   8: Ch7 done (Lumen)   9: Ch8 / epilogue
export function stage(s) {
  if (s.flag('ch8.done') || s.flag('epilogue.done')) return 9;
  for (let i = 7; i >= 2; i--) if (s.flag(`ch${i}.done`)) return i + 1;
  if (s.flag('ch2.gnormanBeaten')) return 2;
  if (s.flag('ch1.done')) return 1;
  return 0;
}
export const st = g => stage(g.state);
// a party member's line, only if they are in the party
export function* aside(g, id, text) { if (g.inParty(id)) yield g.say(g.name(id), text); }

// ------------------------------------------------------------------ looks
export const LOOK = {
  darlene: { skin: 'b', hair: '#e0c890', hairStyle: 'bun', shirt: '#c84a6a', pants: '#3a3a5a', coat: true, accent: '#fffbe8', accentStyle: 'badge', shoes: '#2a1a2a' },
  doug: { skin: 'a', hair: '#8a6a4a', hat: 'cap', hatColor: '#3a8a4a', shirt: '#f0e8d0', pants: '#5a6a8a', shoes: '#6a4a2a' },
  linda: { skin: 'a', hair: '#d8a040', hairStyle: 'long', shirt: '#6ab8a8', pants: '#5a4a6a' },
  bix: { kid: true, skin: 'c', hair: '#2a1a1a', shirt: '#f2d24a', pants: '#4a6ac8', hat: 'cap', hatColor: '#e84a52' },
  abernathy: { skin: 'a', hair: '#e8e8e8', hairStyle: 'bald', shirt: '#8a9a6a', pants: '#6a5a4a', accent: '#6a5a3a', accentStyle: 'vest', hat: 'ranger', hatColor: '#c8b888' },
  rhonda: { skin: 'd', hair: '#2a1a1a', hairStyle: 'bun', shirt: '#6a8ac8', pants: '#3a4a7a', hat: 'cap', hatColor: '#2a3a6a', accent: '#e84a52', accentStyle: 'badge' },
  plumb: { skin: 'a', hair: '#c8b8e0', hairStyle: 'bun', shirt: '#f6f6fa', coat: true, pants: '#7a5aa8', accent: '#b48ad8', accentStyle: 'tie', shoes: '#4a3a5a' },
  gloria: { skin: 'c', hair: '#e8e0e8', hairStyle: 'bun', shirt: '#2a8a6a', pants: '#3a3a4a', accent: '#f2d24a', accentStyle: 'badge' },
  intern: { skin: 'b', hair: '#6a4a2a', shirt: '#ffffff', pants: '#3a3a4a', accent: '#3a6ad8', accentStyle: 'tie', hat: 'hardhat', hatColor: '#f2d24a' },
  marjorie: { skin: 'b', hair: '#b0a0c0', hairStyle: 'bun', shirt: '#a8c8e8', pants: '#4a4a6a', accent: '#ffffff', accentStyle: 'badge' },
  harold: { skin: 'a', hair: '#d0d0d0', hairStyle: 'bald', shirt: '#8a6a4a', coat: true, pants: '#5a5a5a' },
  ruth: { skin: 'a', hair: '#e8e8f0', hairStyle: 'bun', shirt: '#d87a9a', pants: '#6a5a7a' },
  nora: { kid: true, skin: 'b', hair: '#5a3a2a', hairStyle: 'long', shirt: '#a07a4a', coat: true, pants: '#4a3a2a', hat: 'cap', hatColor: '#8a6a3a' },
  nguyen: { skin: 'b', hair: '#1a1a1a', shirt: '#4a6aa8', pants: '#e0e0e8', accent: '#e84a52', accentStyle: 'tie' },
  ines: { skin: 'c', hair: '#3a2a1a', hairStyle: 'bun', shirt: '#5aa85a', pants: '#6a5a3a', hat: 'ranger', hatColor: '#e8d8a0' },
  jogger: { skin: 'd', hair: '#1a1a1a', hairStyle: 'wild', shirt: '#f07a2a', pants: '#2a2a3a', shoes: '#f6f6f6' },
  penelope: { skin: 'a', hair: '#7a4a8a', hairStyle: 'long', shirt: '#e8a8c8', pants: '#5a5a8a' },
  gil: { skin: 'a', hair: '#7a7a7a', hairStyle: 'wild', shirt: '#a8d8f0', coat: true, pants: '#a8d8f0', shoes: '#6a4a3a' },
  tyler: { skin: 'b', hair: '#2a2a2a', hairStyle: 'long', shirt: '#3a3a3a', pants: '#2a2a4a', hat: 'beanie', hatColor: '#4a4a6a' },
  pam: { skin: 'a', hair: '#c86a3a', hairStyle: 'wild', shirt: '#e87ab8', pants: '#4a8ac8' },
  yoga: { skin: 'c', hair: '#2a1a1a', hairStyle: 'bun', shirt: '#9ad0f4', pants: '#4a3a6a' },
  committee1: { skin: 'a', hair: '#e0e0e0', hairStyle: 'bald', shirt: '#7a8aa8', pants: '#4a4a5a', accent: '#c84a4a', accentStyle: 'tie' },
  committee2: { skin: 'd', hair: '#d8d8d8', hairStyle: 'bun', shirt: '#c8a8d8', pants: '#5a4a6a' },
  committee3: { skin: 'b', hair: '#c8c8c8', hairStyle: 'short', shirt: '#a8c890', pants: '#5a5a4a', accentStyle: 'vest', accent: '#6a7a5a' },
  teen2: { skin: 'a', hair: '#e0b040', hairStyle: 'long', shirt: '#7ad08a', pants: '#3a3a5a' },
  mover: { skin: 'c', hair: '#3a2a1a', shirt: '#e84a52', pants: '#3a3a4a', hat: 'cap', hatColor: '#3a3a4a' },
};

// ------------------------------------------------------------------ items
register(ITEMS, {
  suburb_lemonade: { name: 'Lemonade', kind: 'food', heal: 40, price: 10, target: 'ally',
    desc: "Bix's own recipe. Mostly lemons. Some ice. One (1) seed, for authenticity." },
  suburb_pinklemonade: { name: 'Pink Lemonade', kind: 'food', heal: 60, pp: 8, price: 18, target: 'ally',
    desc: "Like lemonade, but it made a decision. Restores a little PP too." },
  suburb_casserole: { name: 'Emergency Casserole', kind: 'food', heal: 140, price: 45, target: 'ally',
    desc: "Frozen. Labeled FOR EMERGENCIES ONLY (OR TUESDAY). It is always Tuesday somewhere." },
  suburb_gnomehat: { name: 'Pointy Red Hat', kind: 'gear', price: 55, stats: { def: 4, luck: 1 },
    desc: "A gnome's spare hat. Surprisingly protective. Mildly union." },
  suburb_guestpass: { name: 'HOA Guest Pass', kind: 'key', price: 0,
    desc: "Valid for one (1) non-resident during a Situation. Laminated. The lamination is the real authority." },
  suburb_localcard: { name: 'Local 9 Card', kind: 'key', price: 0,
    desc: "Honorary membership, Gnome Local 9. Signed by Gnorman, Shop Steward. Dues: one kind word per month." },
  suburb_handcream: { name: 'Lavender Hand Cream', kind: 'charm', price: 0, stats: { luck: 3, guts: 1 },
    desc: "From Professor Plumb. Smells like trust. It's not luck. It's moisturizer." },
  suburb_ribbon: { name: 'Best In Show Ribbon', kind: 'charm', price: 0, who: ['spike'], stats: { off: 3, guts: 3 },
    desc: "1st Place, Greater Bellwether Small Mammal Exhibition. Spike only. He gets very upright wearing it." },
  suburb_mrbuttons_note: { name: 'Reward Note', kind: 'key', price: 0,
    desc: "\"THANK YOU FOR FINDING MR. BUTTONS.\" Mr. Buttons has not acknowledged being found." },
});

// ------------------------------------------------------------------ encounters
register(ENCOUNTERS, {
  suburb_valve: { enemies: ['sprinkler', 'sprinkler', 'hoaflyer'], bg: 'suburb', boss: true, canRun: false },
  suburb_ambush: { enemies: ['sprinkler'], bg: 'suburb', canRun: false },
});

// ------------------------------------------------------------------ shops
function shop(id, def, list) {
  register(SHOPS, { [id]: def });
  // resolve lazily so items registered later (or missing ones) don't break the shop
  Object.defineProperty(SHOPS[id], 'items', { get: () => list.filter(i => ITEMS[i]), enumerable: true });
}
shop('suburb_lemonade', {
  name: "Bix's Lemonade Stand",
  greeting: "Welcome to Bix's Lemonade! Lemonade is a business. I'm a businessman. My bedtime is eight.",
}, ['suburb_lemonade', 'suburb_pinklemonade', 'cookie', 'pbj', 'juice', 'crackers', 'birdseed']);
shop('suburb_garagesale', {
  name: "Pam's Garage Sale",
  greeting: "Everything must go! Including Gary's stuff. ESPECIALLY Gary's stuff. Gary knows what he did.",
}, ['bandaid', 'pep', 'waterballoon', 'whistle', 'stinkbomb', 'slingshot', 'rain_boots', 'oven_mitt', 'sweatband', 'bucket_hat', 'cardboard_armor', 'suburb_gnomehat', 'suburb_casserole']);
