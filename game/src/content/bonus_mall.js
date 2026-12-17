// BONUS AREA 2 — "Bellwether Galleria", a dying mall reachable from the city (after ch5.done).
//   bonus_mall_court  — entrance atrium + food court hub (phone, bench, massage chair, shop)
//   bonus_mall_wing   — East Wing escalator maze (AM/PM direction panel puzzle)
//   bonus_mall_upper  — Concourse 2: the kiosk guy, the mall-walker gang (race or fight)
//   bonus_mall_santa  — Santa's Village (Seasonal Storage): Mall Santa, off-season. Friendly fight.
// City entrance: the Galleria Courtesy Shuttle stop, placed via extendMap('city') on a free sidewalk tile.
import { defineMap, extendMap, buildMap } from '../world/map.js';
import { T, isSolidTerrain } from '../art/terrain.js';
import { register, ITEMS, ENEMIES, ENCOUNTERS, SHOPS } from '../game/data/registry.js';
import { has, P, PA, PS, critter, LOOKS } from './bonus_common.js';

const TS = 16;

// ===================================================================== data
register(ITEMS, {
  bonus_mall_charm: {
    name: 'Off-Season Bell', kind: 'charm', price: 0,
    stats: { luck: 12, def: 6, spd: 4, guts: 4 },
    desc: 'Mall Santa\'s sleigh bell. Rings softly whenever something nice is about to happen. Rings a lot, actually. More than you\'d think.',
  },
  bonus_mall_pretzel: {
    name: 'Pretzel Bites', kind: 'food', price: 22, heal: 70, target: 'ally',
    desc: 'A paper boat of pretzel bites. Salted at a level the Pretzel Partition calls "Brave." Restores 70 HP.',
  },
  bonus_mall_smoothie: {
    name: 'Orange Whip Smoothie', kind: 'food', price: 34, pp: 25, target: 'ally',
    desc: 'Orange in color, orange in name, orange-adjacent in flavor. Restores 25 PP.',
  },
  bonus_mall_corndog: {
    name: 'Monarch Corn Dog', kind: 'food', price: 40, heal: 120, target: 'ally',
    desc: 'Dipped by hand by Gene, the last Corn Dog Monarch. Restores 120 HP and some dignity.',
  },
});

register(SHOPS, {
  bonus_mall_foodcourt: {
    name: 'Pretzel Partition',
    greeting: 'Welcome to Pretzel Partition, where every pretzel is the same pretzel. What can I get started for you.',
    items: ['bonus_mall_pretzel', 'bonus_mall_smoothie', 'hotdog', 'burrito', 'sundae', 'coffee', 'energy', 'bandaid'],
  },
  bonus_mall_corndogs: {
    name: 'Corn Dog Monarchy',
    greeting: 'Long live the Corn Dog. That\'s just what we say. There\'s no actual monarch. It\'s me. I\'m Gene.',
    items: ['bonus_mall_corndog', 'juice', 'cookie', 'pep'],
  },
});

const M = (o) => o;
register(ENEMIES, {
  bonus_mall_walker: M({
    name: 'Mall Walker', art: 'stern',
    lv: 16, hp: 145, pp: 0, off: 34, def: 26, spd: 32, guts: 11, luck: 6,
    exp: 280, coins: 26,
    moves: [
      { w: 3, name: 'Power Walk', text: '{user} power-walked directly through {target}\'s personal space!', kind: 'damage', power: 1, target: 'one' },
      { w: 2, name: 'Pump Arms', text: '{user} pumped its arms with real purpose. Twice!', kind: 'damage', power: 0.55, hits: 2, target: 'one' },
      { w: 1, name: 'Small Talk', text: '{user} started telling {target} about its knee. It was a long story about a knee.', kind: 'status', status: 'dozing', chance: 0.35, target: 'one' },
      { w: 1, name: 'Hydrate', text: '{user} took a sip from a water bottle the size of a toddler.', kind: 'heal', power: 0.15, target: 'self' },
      { w: 1, name: 'Check Pedometer', text: '{user} checked its pedometer and nodded, privately pleased.', kind: 'nothing' },
    ],
    drops: [{ item: 'juice', chance: 0.15 }, { item: 'sports_socks', chance: 0.05 }],
    flavor: 'Has walked the Galleria every morning since 1994. Has never bought anything. Considers the mall a gym with a fountain.',
    defeat: '{user} checked its watch and power-walked toward the exit, which was also the entrance.',
  }),
  bonus_mall_mannequin: M({
    name: 'Mannequin (Last Season)', art: 'manager',
    lv: 17, hp: 175, pp: 0, off: 36, def: 36, spd: 12, guts: 12, luck: 5,
    exp: 310, coins: 30,
    moves: [
      { w: 3, name: 'Stiff Arm', text: '{user} swung a stiff, perfectly posed arm at {target}!', kind: 'damage', power: 1.1, target: 'one' },
      { w: 2, name: 'Strike A Pose', text: '{user} struck a pose. Everyone felt underdressed.', kind: 'status', status: 'embarrassed', chance: 0.3, target: 'all' },
      { w: 1, name: 'Model Last Season', text: '{user} modeled a pair of cargo shorts from 2008. Everyone slowed down, out of respect.', kind: 'debuff', stat: 'spd', amount: 1, target: 'all' },
      { w: 1, name: 'Stand There', text: '{user} stood there. It is very good at it. It is a professional.', kind: 'nothing' },
    ],
    drops: [{ item: 'bucket_hat', chance: 0.06 }, { item: 'cookie', chance: 0.15 }],
    flavor: 'Wearing a "SUMMER BLOWOUT" sash in December, or possibly July. Has no face and still somehow looks disappointed.',
    defeat: '{user} froze in a new pose. It\'s calling it "Clearance."',
  }),
  bonus_mall_teen: M({
    name: 'Bored Food Court Teen', art: 'skater',
    lv: 16, hp: 135, pp: 0, off: 36, def: 22, spd: 30, guts: 10, luck: 8,
    exp: 270, coins: 28,
    moves: [
      { w: 3, name: 'Lean On', text: '{user} leaned on {target} like {target} was a wall.', kind: 'damage', power: 1, target: 'one' },
      { w: 2, name: '"Whatever"', text: '{user} said "whatever." Everyone\'s offense felt kind of pointless.', kind: 'debuff', stat: 'off', amount: 1, target: 'all' },
      { w: 1, name: 'Show You A Video', text: '{user} showed {target} a video. It was eleven minutes long. There was no payoff.', kind: 'status', status: 'distracted', chance: 0.45, target: 'one' },
      { w: 1, name: 'On Break', text: '{user} is on break. {user} has been on break since 2 o\'clock.', kind: 'nothing' },
    ],
    drops: [{ item: 'bonus_mall_pretzel', chance: 0.2 }, { item: 'energy', chance: 0.1 }],
    flavor: 'Technically works at three different stores. Has been seen working at none of them.',
    defeat: '{user} remembered its shift started twenty minutes ago, and decided to remember it a little longer.',
  }),
  bonus_mall_pretzel_foe: M({
    name: 'Day-Old Pretzel', art: 'dustbunny',
    lv: 15, hp: 125, pp: 0, off: 32, def: 32, spd: 20, guts: 10, luck: 6,
    exp: 250, coins: 22,
    moves: [
      { w: 3, name: 'Twist', text: '{user} twisted itself around {target} in a way pretzels are not meant to!', kind: 'damage', power: 1, target: 'one' },
      { w: 2, name: 'Salt Shower', text: '{user} shook loose a shower of big salt. Everyone felt a little weird about their sodium.', kind: 'status', status: 'weird', chance: 0.3, target: 'all' },
      { w: 1, name: 'Go Stale', text: '{user} went a little more stale. It was harder now. Defense up!', kind: 'buff', stat: 'def', amount: 1, target: 'self' },
      { w: 1, name: 'Sit Under The Heat Lamp', text: '{user} remembered the heat lamp fondly.', kind: 'nothing' },
    ],
    drops: [{ item: 'bonus_mall_pretzel', chance: 0.25 }],
    flavor: 'Made at 10:02 this morning. Or yesterday morning. It honestly isn\'t sure, and that\'s the problem.',
    defeat: '{user} rolled under a food court table and decided to be crumbs about it.',
  }),
  bonus_mall_sample: M({
    name: 'Free Sample Tray', art: 'vending',
    lv: 17, hp: 150, pp: 0, off: 30, def: 28, spd: 26, guts: 10, luck: 10,
    exp: 300, coins: 34,
    moves: [
      { w: 3, name: 'Insistent Toothpick', text: '{user} held out a toothpick to {target} with tremendous insistence!', kind: 'damage', power: 1, target: 'one' },
      { w: 2, name: '"You Have To Try This"', text: '{user} insisted {target} try the teriyaki. {target} felt obligated in a deep, structural way.', kind: 'status', status: 'weird', chance: 0.4, target: 'one' },
      { w: 1, name: 'Restock', text: '{user} restocked itself from somewhere nobody could see.', kind: 'heal', power: 0.2, target: 'self' },
      { w: 1, name: 'Just One', text: '{user} said it was "just one per customer" and watched everyone carefully.', kind: 'nothing' },
    ],
    drops: [{ item: 'crackers', chance: 0.2 }, { item: 'gourmet', chance: 0.05 }],
    flavor: 'A tray of teriyaki chicken on toothpicks, abandoned by Wok & Roll in 2014. It never stopped offering.',
    defeat: '{user} offered one last sample to nobody, then rested.',
  }),
  bonus_mall_balloon: M({
    name: 'Escaped Balloon', art: 'kite',
    lv: 18, hp: 130, pp: 0, off: 38, def: 20, spd: 44, guts: 11, luck: 12,
    exp: 330, coins: 30,
    moves: [
      { w: 3, name: 'Bonk', text: '{user} drifted into {target}\'s face and bonked it, gently but on purpose!', kind: 'damage', power: 1, target: 'one' },
      { w: 2, name: 'Squeak', text: '{user} rubbed against the skylight. Everyone\'s teeth hurt.', kind: 'status', status: 'distracted', chance: 0.35, target: 'all' },
      { w: 1, name: 'Ribbon Swat', text: '{user} trailed its ribbon across everyone.', kind: 'damage', power: 0.6, target: 'all' },
      { w: 1, name: 'Drift', text: '{user} drifted up toward the skylight and thought about the sky.', kind: 'nothing' },
    ],
    drops: [{ item: 'popper', chance: 0.15 }, { item: 'pep', chance: 0.05 }],
    flavor: 'Says "HAPPY 7TH BIRTHDAY KAYDEN." Kayden is 19 now. The balloon has been up near the skylight for twelve years.',
    defeat: '{user} sank slowly to the floor, the way balloons finally do.',
  }),
  bonus_mall_doris: M({
    name: 'Dolores, Strider Captain', the: false, art: 'stern',
    lv: 19, hp: 560, pp: 10, off: 40, def: 32, spd: 38, guts: 14, luck: 8,
    exp: 1100, coins: 95,
    moves: [
      { w: 3, name: 'Formation Walk', text: '{user} led the Striders in tight formation. Everyone got briskly bumped!', kind: 'damage', power: 0.9, target: 'all' },
      { w: 2, name: 'Elbows Up', text: '{user} put her elbows up and walked straight at {target}!', kind: 'damage', power: 1.3, target: 'one' },
      { w: 1, name: 'Rally the Striders', text: '{user} blew a whistle. A Strider arrived in a matching tracksuit.', kind: 'call', call: 'bonus_mall_walker' },
      { w: 1, name: 'Hydration Break', text: '{user} called a mandatory hydration break, but only for herself.', kind: 'heal', power: 0.15, target: 'self' },
      { w: 1, name: 'Pace Check', text: '{user} checked her pace. She sped up. She is 81.', kind: 'buff', stat: 'spd', amount: 1, target: 'self' },
    ],
    drops: [{ item: 'sports_socks', chance: 1.0 }, { item: 'sweatband', chance: 0.4 }],
    flavor: 'Captain of the Bellwether Striders since 1994. Has walked the circumference of the Earth inside this mall. Twice.',
    intro: 'Dolores tightened her visor. "Striders. Formation."',
    defeat: '{user} conceded the corridor. "You\'ve got a good stride," she said. "Lazy arms, though."',
  }),
  bonus_mall_elf: M({
    name: 'Seasonal Elf (Off-Season)', art: 'intern',
    lv: 17, hp: 160, pp: 0, off: 34, def: 28, spd: 34, guts: 11, luck: 9,
    exp: 320, coins: 30,
    moves: [
      { w: 3, name: 'Gift Wrap', text: '{user} wrapped {target} in a little gift wrap. Badly. There was a lot of tape.', kind: 'damage', power: 1, target: 'one' },
      { w: 2, name: 'Jingle Halfheartedly', text: '{user} jingled halfheartedly. Everyone got a little sleepy.', kind: 'status', status: 'dozing', chance: 0.3, target: 'all' },
      { w: 1, name: 'Mandatory Cheer', text: '{user} performed Mandatory Cheer. Santa\'s offense went up, technically.', kind: 'buff', stat: 'off', amount: 1, target: 'allies' },
      { w: 1, name: 'Check Phone', text: '{user} checked their phone under the hat.', kind: 'nothing' },
    ],
    drops: [{ item: 'cookie', chance: 0.3 }],
    flavor: 'Seasonal employee. It is not the season. Is being paid for this, somehow, and would like that to continue.',
    defeat: '{user} clocked out with visible relief.',
  }),
  bonus_mall_santa: M({
    name: 'Mall Santa', the: false, art: 'manager',
    lv: 21, hp: 1650, pp: 30, off: 47, def: 38, spd: 24, guts: 18, luck: 16,
    exp: 2800, coins: 320,
    moves: [
      { w: 3, name: 'Belly Laugh', text: '{user} laughed a real, from-the-belly laugh. It knocked {target} back a step!', kind: 'damage', power: 1.35, target: 'one' },
      { w: 2, name: 'The List', text: '{user} checked his list. Then he checked it again. Everyone felt seen, in a lot of detail.', kind: 'status', status: 'embarrassed', chance: 0.35, target: 'all' },
      { w: 2, name: 'Sack Swing', text: '{user} swung a sack of returned gifts around in a wide, jolly arc!', kind: 'damage', power: 0.95, target: 'all' },
      { w: 1, name: 'Story From 1987', text: '{user} told a story about the 1987 Galleria grand opening. Everyone got a little homesick for a mall they never went to.', kind: 'status', status: 'homesick', chance: 0.35, target: 'all' },
      { w: 1, name: 'Hot Cocoa', text: '{user} took a sip of cocoa from a thermos that says WORLD\'S OKAYEST SANTA.', kind: 'heal', power: 0.12, target: 'self' },
      { w: 1, name: 'Ho Ho Hold On', text: '{user} said "Ho ho, hold on," and fixed his beard. Defense up!', kind: 'buff', stat: 'def', amount: 1, target: 'self' },
    ],
    drops: [{ item: 'feast', chance: 1.0 }, { item: 'gold_bowtie', chance: 0.25 }],
    flavor: 'Mall Santa at the Galleria for 31 years. In July he lives in Seasonal Storage and eats egg salad sandwiches. Beard: real. Belly: real. Rent: very real.',
    intro: 'Mall Santa cracked his knuckles. "The Annual Assessment of Niceness. Ho ho. Don\'t hold back, now."',
    defeat: '{user} sat back down on his throne, laughing. "Ho ho. Okay. That\'s my lunch break. That\'s my whole lunch break."',
    boss: true, bg: 'city', music: 'boss',
  }),
});

register(ENCOUNTERS, {
  bonus_mall_food: { enemies: ['bonus_mall_pretzel_foe', 'bonus_mall_sample', 'bonus_mall_pretzel_foe'], bg: 'city' },
  bonus_mall_walkers: { enemies: ['bonus_mall_walker', 'bonus_mall_walker', 'bonus_mall_walker'], bg: 'city' },
  bonus_mall_stores: { enemies: ['bonus_mall_mannequin', 'bonus_mall_teen'], bg: 'city' },
  bonus_mall_lost: { enemies: ['bonus_mall_balloon', 'bonus_mall_balloon'], bg: 'city' },
  bonus_mall_gang: { enemies: ['bonus_mall_walker', 'bonus_mall_doris', 'bonus_mall_walker'], bg: 'city', music: 'boss', canRun: false },
  bonus_mall_santa: { enemies: ['bonus_mall_elf', 'bonus_mall_santa'], bg: 'city', music: 'boss', boss: true, canRun: false },
});

// ===================================================================== helpers (local)
const F = (s, k) => s.flag(k);
const done = s => s.flag('bonus.mall.done');
// mall interior band: brick terrain (solid), wallface props across (w tiles at a time)
// stores = [[x0, x1, color], ...] recolors the wall over a storefront
function band(m, x, y, w, style = 'wallpaper', gaps = [], stores = []) {
  for (let i = x; i < x + w; i++) {
    if (gaps.includes(i)) continue;
    m.set(T.BRICK, i, y); m.set(T.BRICK, i, y + 1); m.solid(i, y, 1, 2);
  }
  if (has('wallface')) {
    const colorAt = i => { for (const [a, b, c] of stores) if (i >= a && i <= b) return c; return null; };
    let i = x;
    while (i < x + w) {
      if (gaps.includes(i)) { i++; continue; }
      const c = colorAt(i);
      let n = 0; while (i + n < x + w && n < 4 && !gaps.includes(i + n) && colorAt(i + n) === c) n++;
      m.prop('wallface', i, y + 1, c ? { w: n, style, color: c, dx: -8, solid: false } : { w: n, style, dx: -8, solid: false });
      i += n;
    }
  }
}
// decorative prop that never blocks
const D = (m, n, x, y, o = {}) => P(m, n, x, y, { ...o, solid: false });
// rug: its art is anchored top-left at the tile's bottom-centre, so shift to cover tiles (x..x+w-1, y..y+h-1)
const rug = (m, x, y, w, h, color) => P(m, 'rug', x, y - 1, { w, h, color, dx: -8, solid: false });
// a shopper/critter NPC with a rotating line list
const folk = (m, id, x, y, who, look, list, o = {}) => m.npc(id, x, y, { ...look, ...o, talk: rot(who, id, list) });
// a counter that is solid even if the prop is missing; with a check that runs `talk`
function counter(m, x, y, w, talk, o = {}) {
  PA(m, ['counter'], x, y, { w, dx: -8, ...o });
  m.solid(x, y, w, 1);
  if (talk) m.check(x, y, talk, { w });
}
const say = (who, t) => function* (g) { yield g.say(who, t); };
const sayc = (m, x, y, t, o) => m.check(x, y, say(null, t), o);
const signc = (m, x, y, t, prop = 'sign', po = {}) => { PS(m, [prop, 'sign'], x, y, po); m.check(x, y, say(null, t)); };
// rotate through a list on repeat talks (counter flag)
function rot(name, key, list) {
  return function* (g) {
    const k = 'bonus.mall.rot.' + key;
    const i = (g.flag(k) || 0) % list.length;
    g.state.set(k, i + 1);
    const t = list[i];
    if (typeof t === 'function' && t.constructor.name === 'GeneratorFunction') { yield* t(g); return; }
    yield g.say(name, typeof t === 'function' ? t(g) : t);
  };
}
// party member chime if present
function* chime(g, id, text) { if (g.inParty(id)) yield g.say(g.name(id), text); }

// ===================================================================== CITY ENTRANCE
// The city map is owned by the city agent. We find a free sidewalk/plaza spot (3x3 clear,
// nothing overlapping) toward the east-middle of the map and put the Galleria Courtesy Shuttle
// stop there: a stop sign + an examine that offers a ride. Spawn 'fromMall' is right below it.
function occupancy(m) {
  // tile grid: 1 = something is there (terrain wall, prop, solid, warp, check, trigger, actor, spawn)
  const W = m.w, H = m.h, bad = new Uint8Array(W * H);
  const mark = (px, py, pw, ph, pad = 0) => {
    const x0 = Math.max(0, Math.floor(px / TS) - pad), y0 = Math.max(0, Math.floor(py / TS) - pad);
    const x1 = Math.min(W - 1, Math.floor((px + pw - 1) / TS) + pad), y1 = Math.min(H - 1, Math.floor((py + ph - 1) / TS) + pad);
    for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) bad[j * W + i] = 1;
  };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const t = m.get(x, y);
    if (isSolidTerrain(t) || t === T.VOID || t === T.ROAD || t === T.CROSSWALK) bad[y * W + x] = 1;
  }
  for (const p of m.props) {
    const c = p.p.col;
    if (c) mark(p.x + c[0], p.y + c[1], c[2], c[3]);
    mark(p.x - 8, p.y - 16, 16, 16);
  }
  for (const s of m.solids) mark(...s);
  for (const w of m.warps) mark(w.x, w.y, w.w, w.h, 1);
  for (const c of m.checks) mark(c.x, c.y, c.w, c.h);
  for (const t of m.triggers) mark(t.x, t.y, t.w, t.h);
  for (const n of m.npcs) mark(n.x - 8, n.y - 14, 16, 16, 2);
  for (const e of m.enemies) mark(e.x - 8, e.y - 14, 16, 16, 1);
  for (const sp of Object.values(m.spawnPoints)) mark(sp.x - 8, sp.y - 14, 16, 16, 2);
  return bad;
}
const WALKABLE = t => t === T.SIDEWALK || t === T.PLAZA || t === T.TILE || t === T.CONCRETE || t === T.PATH;
// Staged search, so the mall is never unreachable:
//   1) a clear 5x4 box  2) a clear 3x3 box  3) any free walkable tile with a free tile below it
//   4) last resort: the nearest non-solid tile to (72,46), or (72,46) itself
function findShuttleSpot(m) {
  const bad = occupancy(m), W = m.w, H = m.h;
  const free = (x, y) => x >= 0 && y >= 0 && x < W && y < H && !bad[y * W + x];
  const pref = [[0.8, 0.45], [0.75, 0.6], [0.6, 0.5], [0.85, 0.3], [0.5, 0.7]];
  const score = (x, y) => { let sc = Infinity; for (const [px, py] of pref) sc = Math.min(sc, Math.hypot(x - px * W, y - py * H)); return sc; };
  const boxes = [[-2, 2, -1, 2], [-1, 1, -1, 1]];
  for (let stage = 0; stage < boxes.length; stage++) {
    const [i0, i1, j0, j1] = boxes[stage];
    let best = null, bs = Infinity;
    for (let y = 1 - j0; y < H - j1 - 1; y++) for (let x = 1 - i0; x < W - i1 - 1; x++) {
      if (!WALKABLE(m.get(x, y))) continue;
      let ok = true;
      for (let j = j0; j <= j1 && ok; j++) for (let i = i0; i <= i1 && ok; i++) if (!free(x + i, y + j)) ok = false;
      if (!ok) continue;
      const sc = score(x, y);
      if (sc < bs) { bs = sc; best = [x, y, stage + 1]; }
    }
    if (best) return best;
  }
  let best = null, bs = Infinity;
  for (let y = 1; y < H - 2; y++) for (let x = 1; x < W - 1; x++) {
    if (!WALKABLE(m.get(x, y)) || !free(x, y) || !free(x, y + 1) || isSolidTerrain(m.get(x, y + 1))) continue;
    const sc = score(x, y);
    if (sc < bs) { bs = sc; best = [x, y, 3]; }
  }
  if (best) return best;
  const fx = Math.max(1, Math.min(W - 2, 72)), fy = Math.max(1, Math.min(H - 3, 46));
  for (let r = 0; r < Math.max(W, H); r++) for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) {
    if (Math.max(Math.abs(i), Math.abs(j)) !== r) continue;
    const x = fx + i, y = fy + j;
    if (x < 1 || y < 1 || x >= W - 1 || y >= H - 2) continue;
    if (!isSolidTerrain(m.get(x, y)) && !isSolidTerrain(m.get(x, y + 1))) return [x, y, 4];
  }
  return [fx, fy, 4];
}
const SHUTTLE = {
  closed: [
    'GALLERIA COURTESY SHUTTLE. A laminated notice is zip-tied to the pole:',
    '"SHUTTLE SERVICE SUSPENDED DURING REMODELING. THANK YOU FOR YOUR PATIENCE." It is dated 2009.',
    'A second, smaller notice underneath: "REMODELING IS GOING GREAT."',
  ],
};
function* shuttleRide(g) {
  if (!g.flag('ch5.done')) {
    yield g.say(null, SHUTTLE.closed);
    yield* chime(g, 'pip', 'A mall. A whole mall. Closed. Do you know how many business opportunities die in a closed mall, Shelly? I do. I\'m counting them.');
    return;
  }
  if (!g.flag('bonus.mall.visited')) {
    yield g.say(null, ['GALLERIA COURTESY SHUTTLE. Someone has crossed out "SUSPENDED" with a marker and written "BACK BABY" underneath.',
      'A golf cart with a cardboard sign that says SHUTTLE pulls up. The driver is an old man in a Galleria polo.']);
    yield g.say('Merle', ['Galleria? Hop on. I\'ve driven this route nineteen years. Last eleven, mostly empty. I don\'t mind. The cart and I talk.',
      'Fair warning: it\'s not what it was. Nothing is. But the pretzels are still there. The pretzels will outlive us all.']);
  }
  const r = yield g.ask('Merle', 'Galleria?', ['Yes', 'Not now']);
  if (r !== 0) { yield g.say('Merle', 'Take your time. Mall\'s not going anywhere. That\'s kind of the whole problem with it.'); return; }
  yield g.fade('out', 0.4);
  yield g.say(null, 'The shuttle putters across six lanes and an empty parking lot the size of a small county...');
  const cart = ['The cart says you\'re carrying a lot. Emotionally. Also the hedgehog.',
    'Cart\'s quiet today. That means it likes you. It only talks when it\'s nervous.',
    'The cart was a golf cart first. It still dreams about the back nine.'];
  if (g.state.pal === 'bonus_ogoose') cart.push('Cart says the goose is heavy. I told the cart we don\'t say that about guests.');
  yield g.say('Merle', g.state.pal === 'bonus_ogoose' && g.chance(0.5) ? cart[3] : g.random(cart));
  yield g.warp('bonus_mall_court', 'entrance');
  yield g.fade('in', 0.4);
}
extendMap('city', m => {
  const [x, y, stage] = findShuttleSpot(m);
  if (stage > 2) console.warn(`bonus_mall: Galleria shuttle placed by fallback ${stage} at city (${x},${y})`);
  // roomy spots get the solid stop + Merle beside it; tight spots get a walk-through stop and Merle only if there's room
  if (stage <= 2) PS(m, ['busstop', 'sign'], x, y, {}); else P(m, 'busstop', x, y, { solid: false }) || P(m, 'sign', x, y, { solid: false });
  m.check(x, y, shuttleRide);
  if (stage <= 2) m.check(x + 1, y, shuttleRide);
  m.spawn('fromMall', x, y + 1, 'down');
  if (stage <= 2 || !isSolidTerrain(m.get(x - 1, y))) m.npc('bonus_mall_lou', x - 1, y, {
    look: { skin: 'a', hair: '#d8d8d8', hairStyle: 'bald', shirt: '#3a8ac8', pants: '#c8b890', hat: 'cap', hatColor: '#3a5aa8' },
    when: s => s.flag('ch5.done'), talk: shuttleRide,
  });
  // ---- discoverability (after ch5.done): Merle's flyer by the park gate + a Strider on her Outdoor Day
  STOP_WHERE = describeStop(m, x, y, stage <= 2 && has('busstop'));
  cityHints(m, STOP_WHERE);
});

// ---- "where is the shuttle?" in words, from the stop's real tile: nearest city landmark + side of town
let STOP_WHERE = null;
const CITY_MARKS = [['fromSubway', 'the subway stairs'], ['fromCityHall', 'City Hall'], ['fromPolice', 'the police station'],
  ['fromThrift', 'the thrift store'], ['fromHospital', 'the hospital'], ['fromLaundromat', 'the laundromat'], ['fromCafe', 'the café'],
  ['fromStore', 'the corner store'], ['fromLumen', 'the Lumen tower'], ['fromPark', 'the park gate']];
function describeStop(m, x, y, shelter) {
  let best = null, bd = Infinity;
  for (const [sp, label] of CITY_MARKS) {
    const p = m.spawnPoints[sp]; if (!p) continue;
    const d = Math.hypot(p.x / TS - x, p.y / TS - y);
    if (d < bd) { bd = d; best = label; }
  }
  const ns = y < m.h * 0.38 ? 'north' : y > m.h * 0.62 ? 'south' : '', ew = x < m.w * 0.3 ? 'west' : x > m.w * 0.7 ? 'east' : '';
  const side = ns || ew ? `the ${ns}${ns && ew ? '-' : ''}${ew} side of downtown` : 'the middle of downtown';
  return `${shelter ? 'the blue bus shelter' : 'the shuttle sign'} on ${side}${best && bd < 22 ? `, by ${best}` : ''}`;
}
// lazily, from other maps (the park flyer): build the city once so the hook computes the real spot
function stopWhere() {
  if (!STOP_WHERE) { try { buildMap('city'); } catch (e) { /* fall through */ } }
  return STOP_WHERE || 'the blue bus shelter downtown';
}
// a lighter occupancy for small hint signs: solid collision, actors, checks, warps and spawns (non-solid decor is ignored)
function occLight(m) {
  const W = m.w, H = m.h, bad = new Uint8Array(W * H);
  const mark = (px, py, pw, ph, pad = 0) => {
    const x0 = Math.max(0, Math.floor(px / TS) - pad), y0 = Math.max(0, Math.floor(py / TS) - pad);
    const x1 = Math.min(W - 1, Math.floor((px + pw - 1) / TS) + pad), y1 = Math.min(H - 1, Math.floor((py + ph - 1) / TS) + pad);
    for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) bad[j * W + i] = 1;
  };
  for (const p of m.props) { const c = p.p.col; if (c && p.solid !== false) mark(p.x + c[0], p.y + c[1], c[2], c[3]); }
  for (const s of m.solids) mark(...s);
  for (const w of m.warps) mark(w.x, w.y, w.w, w.h, 1);
  for (const c of m.checks) mark(c.x, c.y, c.w, c.h);
  for (const t of m.triggers) mark(t.x, t.y, t.w, t.h);
  for (const n of m.npcs) mark(n.x - 8, n.y - 14, 16, 16, 1);
  for (const e of m.enemies) mark(e.x - 8, e.y - 14, 16, 16, 1);
  for (const sp of Object.values(m.spawnPoints)) mark(sp.x - 8, sp.y - 14, 16, 16, 1);
  return bad;
}
// nearest good tile to (tx,ty) for a hint. Never pinches a path: either the whole 3x3 around it is clear,
// or it sits against a wall (the row above is solid) with the 3x2 below-and-beside clear. Wall spots win ties.
function freeNear(m, tx, ty, r, okTerrain, pole = false) {
  const bad = occLight(m), W = m.w, H = m.h;
  const free = (i, j) => i > 0 && j > 0 && i < W - 1 && j < H - 1 && !bad[j * W + i] && okTerrain(m.get(i, j));
  const wall = (i, j) => j < 0 || isSolidTerrain(m.get(i, j)) || m.get(i, j) === T.VOID;
  let best = null, bs = Infinity;
  for (let y = Math.max(1, ty - r); y <= Math.min(H - 3, ty + r); y++) for (let x = Math.max(1, tx - r); x <= Math.min(W - 2, tx + r); x++) {
    // a thin pole (streetsign) can't pinch anything: it only needs its own tile and a reading spot below
    if (pole) { if (free(x, y) && free(x, y + 1)) { const sc = Math.hypot(x - tx, y - ty); if (sc < bs) { bs = sc; best = [x, y]; } } continue; }
    let ok = true;
    for (let j = 0; j <= 1 && ok; j++) for (let i = -1; i <= 1 && ok; i++) if (!free(x + i, y + j)) ok = false;
    if (!ok) continue;
    const against = wall(x - 1, y - 1) && wall(x, y - 1) && wall(x + 1, y - 1);
    if (!against && !(free(x - 1, y - 1) && free(x, y - 1) && free(x + 1, y - 1))) continue;
    const sc = Math.hypot(x - tx, y - ty) - (against ? 2 : 0);
    if (sc < bs) { bs = sc; best = [x, y]; }
  }
  return best;
}
const open5 = s => s.flag('ch5.done');
const softGround = t => !isSolidTerrain(t) && t !== T.VOID && t !== T.ROAD && t !== T.CROSSWALK && t !== T.WATER && t !== T.DEEP;
function flyer(where) {
  return function* (g) {
    yield g.say(null, ['A flyer, photocopied so many times the mall in the picture is mostly a rumor: "THE BELLWETHER GALLERIA — STILL OPEN! (MOSTLY!)"',
      `"FREE COURTESY SHUTTLE from ${typeof where === 'function' ? where() : where}. Ask for Merle." Underneath, in pen: "THERE IS ONLY MERLE."`,
      'Tear-off tabs along the bottom list the shuttle times. Every tab says "WHENEVER." None have been torn off. Shelly takes one. It comes away very easily, like it had been hoping.']);
  };
}
function cityHints(m, where) {
  // 1) a GALLERIA SHUTTLE street sign with Merle's flyer taped to the pole, just inside the park gate
  //    (the gate plaza is crowded, so it's a thin pole, not a board: it can't block anybody)
  const pk = m.spawnPoints.fromPark;
  const fp = pk && freeNear(m, Math.floor(pk.x / TS) + 3, Math.floor(pk.y / TS) + 1, 9, WALKABLE, true);
  if (fp) {
    P(m, 'streetsign', fp[0], fp[1], { text: 'GALLERIA', when: open5 }) || P(m, 'sign', fp[0], fp[1], { when: open5 });
    m.check(fp[0], fp[1], flyer(where), { when: open5 });
  }
  // 2) Philippa, a Strider on her mandatory Outdoor Day, loitering in the City Hall forecourt (the main plaza)
  const ch = m.spawnPoints.fromCityHall;
  const np = ch && freeNear(m, Math.floor(ch.x / TS) - 6, Math.floor(ch.y / TS) + 2, 10, WALKABLE);
  if (np) m.npc('bonus_mall_philippa', np[0], np[1], {
    look: { ...LOOKS.mallwalker2, shirt: '#e8c040', pants: '#4a5a8a', hat: 'cap', hatColor: '#f6f0e2' }, dir: 'down', when: open5,
    talk: rot('Philippa (Strider, Outdoor Day)', 'philippa', [
      ['Outdoor Day. Dolores makes every Strider take one a year, "for perspective." There\'s no carpet out here. No soft rock. Just weather, and nobody in charge of it.',
        `If you want a real walk, the Galleria\'s running the courtesy shuttle again. It leaves from ${where}. Ask for Merle. There is only Merle.`],
      'Out here people just walk wherever they want. No lanes. No formation. A man passed me on the LEFT. Before ten! I said nothing. I\'m saving it for Dolores.',
      'Four more hours of Outdoor Day. Then I\'m on that shuttle, and it\'s twelve laps of the Grand Court to get the sky out of my system.',
    ]),
  });
}
// the park's south gate gets a copy of the flyer too (it's where you head when you're heading downtown)
extendMap('park', m => {
  const c = m.spawnPoints.fromCity; if (!c) return;
  const fp = freeNear(m, Math.floor(c.x / TS) + 6, Math.floor(c.y / TS) - 2, 9, softGround);
  if (!fp) return;
  P(m, 'noticeboard', fp[0], fp[1], { when: open5 }) || P(m, 'sign', fp[0], fp[1], { when: open5 });
  m.check(fp[0], fp[1], flyer(stopWhere), { when: open5 });
});

// ===================================================================== MAP 1 — COURT
const ANNOUNCE = [
  'PA: "Attention Galleria shoppers. Would the parents of a Barnaby, age 34, please come to Customer Service. Barnaby is fine. Barnaby is just here."',
  'PA: "Attention shoppers: the Galleria will be closing in fifteen minutes." (The PA has said this every fifteen minutes since 2011.)',
  'PA: "Reminder: the fountain is not a wishing well. Please stop wishing in the fountain. The fountain cannot help you."',
  'PA: "Mall walkers, the Striders have the left lane until 10 a.m. This is not a request. This is Dolores."',
  'PA: (soft rock instrumental version of a song that was already soft rock)',
  'PA: "A blue sedan in Lot F has its lights on. Lot F has not existed since 2016. We don\'t know what to tell you."',
];

defineMap('bonus_mall_court', {
  name: 'Bellwether Galleria — Grand Court', w: 46, h: 33, music: 'mall', ground: T.TILE,
  build(m) {
    m.fill(T.VOID);
    // main hall
    band(m, 2, 2, 40, 'wallpaper', [], [[2, 6, '#f0b060'], [7, 11, '#e07060'], [12, 16, '#f2d060'], [17, 21, '#a8d8b0'], [25, 29, '#c8a0d8'], [30, 36, '#a8a8b8'], [37, 38, '#8a8a9a'], [39, 41, '#8ac0e8']]);
    m.rect(T.TILE, 2, 4, 40, 26);
    // food court seating: plaza tiles; carpet strip by the stores
    m.rect(T.PLAZA, 3, 9, 14, 9);
    m.rect(T.CARPET, 26, 4, 15, 3);
    // atrium floor ring
    m.ellipse(T.PLAZA, 22, 14, 6, 4.5);
    // entrance vestibule (south) and east wing opening
    m.rect(T.TILE, 21, 30, 3, 2);
    m.rect(T.TILE, 42, 14, 4, 4);
    m.warp(21, 31, 3, 1, 'city', 'fromMall');
    m.spawn('entrance', 22, 28, 'up');
    m.start(22, 28, 'up');
    m.warp(45, 14, 1, 4, 'bonus_mall_wing', 'fromCourt');
    m.spawn('fromWing', 43, 15, 'left');
    rug(m, 21, 29, 3, 1, '#5a5a7a');
    signc(m, 20, 29, 'GALLERIA EXIT → COURTESY SHUTTLE. (Ask for Merle. There is only Merle.)');
    signc(m, 41, 18, 'EAST WING → ESCALATORS, CONCOURSE 2, SANTA\'S VILLAGE (SEASONAL). Beneath it, smaller: "ESCALATORS MAY BE GOING THE OTHER WAY."');

    // ---------- FOOD COURT (west) ----------
    // stall 1: Pretzel Partition (shop)
    const pretzel = function* (g) {
      if (!g.flag('bonus.mall.metKayleigh')) {
        g.set('bonus.mall.metKayleigh');
        yield g.say('Kayleigh', ['Hi welcome to Pretzel Partition. Can I get you started on a pretzel.',
          'We have the pretzel. We also have the pretzel bites, which are the pretzel, cut up, for people who are afraid of commitment.']);
      } else if (done(g.state)) {
        yield g.say('Kayleigh', 'You beat Santa? Like, physically? He\'s been in a really good mood since. He tipped me a candy cane. It was from last year but still.');
      }
      yield g.shop('bonus_mall_foodcourt');
    };
    counter(m, 3, 6, 4, pretzel, { color: '#e8a040' });
    (m.npc('bonus_mall_kayleigh', 4, 5, { look: { ...LOOKS.teen, kid: false, hairStyle: 'bun', shirt: '#e8a040' }, dir: 'down', talk: pretzel })).y -= 4;
    m.solid(2, 6, 1, 1);
    signc(m, 7, 6, 'PRETZEL PARTITION — "Twisted. Like The Rest Of Us." (Corporate made them stop using the slogan. They did not stop.)', 'sign');
    // stall 2: Wok & Roll (closed)
    counter(m, 8, 6, 3, say(null, 'WOK & ROLL. The security grate is down. A sign: "BACK IN 15 MIN!" The sign is sun-bleached. There is no sun in here.'), { color: '#c83a3a' });
    // stall 3: Corn Dog Monarchy (Gene)
    const gene = function* (g) {
      const n = g.flag('bonus.mall.gene') || 0;
      g.state.set('bonus.mall.gene', n + 1);
      if (n === 0) yield g.say('Gene', ['Welcome to Corn Dog Monarchy. Long live the corn dog. Sorry. We have to say that. I mean, I don\'t have to. There\'s nobody to make me.',
        'Thirty-one years. I\'ve outlasted the Orange Julius, the Sbarro, the place that sold only socks. I\'ll outlast the roof. The roof is leaking. It\'s a race.']);
      else if (done(g.state)) yield g.say('Gene', 'Santa came by. Bought two corn dogs. Told me I was on the Nice list. I said "I know, Frank." His name is Frank.');
      else yield g.say('Gene', g.random(['Corn dog? Hand-dipped. Every one. My hand. Look at it. That\'s a corn dog hand.',
        'Kayleigh at the pretzel place is the only other one left on this side. We nod at each other. It\'s like the end of a war movie.',
        'You going up to Concourse 2? Watch out for the Striders. They walk in a V, like geese. They took that from the geese, and the geese know.']));
      yield g.shop('bonus_mall_corndogs');
    };
    counter(m, 12, 6, 4, gene, { color: '#f2c43a' });
    (m.npc('bonus_mall_gene', 13, 5, { look: LOOKS.chef, dir: 'down', talk: gene })).y -= 4;
    signc(m, 16, 6, 'CORN DOG MONARCHY — EST. 1987 — "LONG LIVE THE CORN DOG." The crown on the sign is a corn dog.');
    // seating
    for (const [x, y] of [[5, 11], [10, 11], [14, 11], [5, 15], [10, 15], [14, 15]]) {
      if (!PA(m, ['cafetable', 'picnic'], x, y, {})) m.solid(x, y, 1, 1);
    }
    PA(m, ['bin', 'trashcan'], 3, 17, {}); m.check(3, 17, say(null, 'A trash can stuffed with pretzel boats. On top, a receipt for one (1) pretzel, $11.'));
    PA(m, ['bin', 'trashcan'], 16, 17, {}); m.check(16, 17, say(null, 'The trash can is full of tiny paper cups from a teriyaki sample tray. The tray is nowhere to be seen. The tray is out there.'));
    // food court regulars
    m.npc('bonus_mall_dad', 7, 13, { look: LOOKS.dad, dir: 'right', talk: rot('Food Court Dad', 'dad', [
      'I\'m waiting for my wife and daughter. They\'re in Claire\'s. Claire\'s closed in 2017. I\'m giving them a few more minutes.',
      'They said "ten minutes." In mall time that\'s a fiscal quarter. Gene and I have a system now. I point. He nods. Corn dog.',
      g => done(g.state) ? 'Santa came through here, laughing. He gave me a coupon for a free photo with Santa. It expires in December. I\'ll be here.' : 'This chair has a dip in it shaped exactly like me. I didn\'t put it there. Somebody before me did. I think about him a lot.',
    ]) });
    m.npc('bonus_mall_pigeon', 12, 13, { ...critter('pigeon'), dir: 'left', wander: 2, talk: function* (g) {
      yield g.say('Food Court Pigeon', 'coo. (Got in through the loading dock in 2015. Never left. Calls the pretzel girl "Bread." Don\'t tell the Union.)');
      yield* chime(g, 'hazel', 'A pigeon. Indoors. On purpose. That is the most unhinged thing I\'ve seen all year and I had an acorn stolen by a gang.');
    } });
    // food-court pests (wild): pretzels + sample trays
    m.spawns([{ x: 3, y: 9, w: 14, h: 9 }], [['bonus_mall_pretzel_foe', 3], ['bonus_mall_sample', 2]], 2);

    // ---------- ATRIUM ----------
    if (!PA(m, ['fountain'], 22, 16, {})) m.solid(19, 13, 6, 4);
    m.check(19, 12, function* (g) {
      if (!g.flag('bonus.mall.pennies')) {
        g.set('bonus.mall.pennies');
        yield g.say(null, ['The fountain still runs. Nobody knows who pays the water bill. The bottom is carpeted in coins and wishes.',
          'Shelly fished out a handful. Mostly pennies. One arcade token. One Canadian quarter. A note: "I wish this mall would never close." Dated 2008.']);
        g.coins(57);
        yield g.say(null, 'Shelly got 57 coins. The park\'s economy runs on other people\'s wishes. So does this one, apparently.');
        yield* chime(g, 'spike', 'Fifty-seven coins of other people\'s wishes. At last, a fountain with a return policy.');
      } else {
        yield g.say(null, g.random(['The fountain burbles on for nobody. Somebody has thrown a wish in since you were here. It\'s a button.',
          '"PLEASE DO NOT WISH IN THE FOUNTAIN." — Galleria Management. The sign is covered in pennies. People wished on the sign.']));
      }
    }, { w: 6, h: 1 });
    m.present(26, 13, 'sundae', 'bonus.mall.present_fountain');
    for (const [x, y] of [[16, 10], [28, 10], [16, 19], [28, 19]]) { if (!PA(m, ['planter', 'plant'], x, y, {})) P(m, 'bush', x, y, { small: true }); m.solid(x, y, 1, 1); }
    sayc(m, 28, 10, 'A planter. The fern in it is plastic. The plastic fern has died somehow.');
    // directory
    signc(m, 18, 22, 'GALLERIA DIRECTORY. A red dot: "YOU ARE HERE." Someone has added in pen: "(STILL)." Half the stores have a strip of tape over them. The tape has its own store listing now.', 'noticeboard');
    sayc(m, 19, 22, 'DIRECTORY, cont.: "EAST WING: Escalators to Concourse 2. Escalators run TOWARD the Grand Court in the A.M. and AWAY from it in the P.M." Somebody has written: "TOWARD IT FROM WHERE."');

    // ---------- STORES (east) ----------
    // anchor store: Bellwether Mercantile & Sons (closed)
    m.prop('chainfence', 30, 6, { w: 7, dx: -8 });
    m.solid(30, 5, 7, 2);
    m.check(30, 6, function* (g) {
      yield g.say(null, ['BELLWETHER MERCANTILE & SONS — ANCHOR STORE — STORE CLOSING — EVERYTHING MUST GO.',
        'Through the grate: an empty department store. A single mannequin in the middle of the floor, facing the wall, as if in trouble.',
        'Everything went.']);
      yield* chime(g, 'pip', 'Everything must go. Everything went. It worked. That\'s a successful business, Shelly. That\'s the saddest successful business I\'ve ever seen.');
    }, { w: 7 });
    sayc(m, 37, 4, 'A taped-up storefront. The ghost of the letters reads "RADIO SHED." The ghost of a price tag: "$40 — CORD."');
    // candle store with clerk
    counter(m, 26, 5, 3, null, { color: '#b878c8' });
    m.npc('bonus_mall_marguerite', 27, 7, { look: { skin: 'c', hair: '#5a2a3a', hairStyle: 'long', shirt: '#b878c8', pants: '#3a2a4a', accent: '#f2c43a', accentStyle: 'badge' }, dir: 'down',
      talk: rot('Marguerite', 'marguerite', [
        function* (g) {
          yield g.say('Marguerite', 'Welcome to Scents of Place. Every candle smells like a place. "Lighthouse." "Grandma\'s Den." "Airport Hilton, 6 A.M." That one is our bestseller.');
          yield g.say('Shelly', 'My Uncle Morris was a lighthouse. Six years.');
          yield g.say('Marguerite', '...Did you want the candle?');
          yield g.say('Shelly', 'No. I have the memories.');
        },
        'We have a candle called "Galleria, 1994." It smells like Cinnabon and carpet glue and being eleven. It comes with a complimentary tissue. Corporate made us start charging for the tissue.',
        'I don\'t sell candles to the mall walkers. They light them in the corridor and walk through the smoke to "open the lungs." Dolores made that up.',
        g => done(g.state) ? 'You fought Santa? Did he smell like peppermint and diesel? He always smells like peppermint and diesel. I\'ve been trying to make that candle for years.' : 'Santa\'s up in Seasonal Storage. All year. He comes down for Gene\'s corn dogs and to sit on the massage chair. We all pretend not to notice. It\'s a mall thing.',
      ]) });
    signc(m, 25, 5, 'SCENTS OF PLACE — CANDLES THAT SMELL LIKE WHERE YOU WISH YOU WERE.');
    // photo booth
    PS(m, ['arcade', 'vending'], 39, 6, { color: '#3a8ac8' });
    m.check(39, 6, function* (g) {
      const r = yield g.ask('PHOTO BOOTH — 4 POSES — 3 COINS. Take a photo?', ['Yes', 'No']);
      if (r !== 0) return;
      if (g.state.coins < 3) { yield g.say(null, 'Not enough coins. The photo booth blinks "LATER, THEN" in a way that feels personal.'); return; }
      g.coins(-3);
      yield g.flash();
      const n = g.flag('bonus.mall.photos') || 0; g.state.set('bonus.mall.photos', n + 1);
      yield g.say(null, [
        ['The booth prints a strip of four photos. In all four, a mall walker is visible behind the party, mid-stride. It is the same mall walker.',
          'Four photos. Your party looks great. In the corner of the last one: Santa, eating a sandwich, giving a thumbs up.',
          'Four photos. In every one, Shelly is mid-blink. Shelly is not blinking in real life. Shelly does not know how this happened.',
          'The booth prints four blank photos and the words "TRY BEING MORE YOURSELF."'][n % 4],
      ]);
    });
    // massage chair: costs a coin, heals
    PA(m, ['sofa'], 34, 23, { color: '#5a5a6a' }); m.solid(34, 23, 1, 1);
    m.check(34, 23, function* (g) {
      const r = yield g.ask('MASSAGE CHAIR — 2 COINS — "THE THRONE OF RELAXATION." Sit?', ['Sit', 'Don\'t']);
      if (r !== 0) return;
      if (g.state.coins < 2) { yield g.say(null, 'Not enough coins. The chair vibrates once, disappointed.'); return; }
      g.coins(-2);
      yield g.shake(0.6, 1);
      g.heal();
      yield g.say(null, 'The chair massaged one specific vertebra with incredible focus for three minutes. The chair will remember you. HP and PP are full.');
    });
    // bench, phone
    m.bench(31, 23);
    m.phone(37, 23);
    sayc(m, 38, 23, 'A courtesy phone. A sticker: "FOR MALL BUSINESS ONLY." Shelly considers calling Mom mall business.');
    // customer service
    counter(m, 6, 23, 4, say('Customer Service', 'Customer Service. The desk is unstaffed. There is a bell. The bell has a little sign that says "PLEASE DON\'T."'), { color: '#8a8aa0' });
    signc(m, 10, 22, 'CUSTOMER SERVICE — LOST & FOUND — GIFT WRAP (SEASONAL) — LOST CHILDREN.');
    m.npc('bonus_mall_tyler', 8, 25, { look: { skin: 'a', hair: '#8a5a3a', shirt: '#f2c43a', pants: '#4a6aa0', hat: 'cap', hatColor: '#e84a52' }, dir: 'down', talk: rot('Barnaby', 'tyler', [
      'Hi. I\'m Barnaby. I\'m 34. I\'m not lost. I just came to Customer Service because it\'s the only place in here with good lighting, and they keep announcing me.',
      'My parents dropped me off here in 1998 while they went to Sears. Not like that. They came back. I just always come back here, too. To wait.',
      function* (g) {
        if (done(g.state)) { yield g.say('Barnaby', 'Santa asked me what I wanted for Christmas. Nobody\'s asked me that since 1998. I panicked and said "good lighting." He wrote it down.'); return; }
        yield g.say('Barnaby', 'If you see my parents, tell them I\'m at Customer Service. They\'re in Florida. They\'re fine.');
        yield g.say('Shelly', 'My mother\'s in Florida.');
        yield g.say('Barnaby', 'Does she know Carol and Dennis?');
        yield g.say('Shelly', '...Florida is big.');
        yield g.say('Barnaby', 'That\'s what everybody keeps telling me.');
      },
    ]) });
    // security guard by the doors
    m.npc('bonus_mall_ron', 25, 27, { look: LOOKS.guard, dir: 'left', talk: function* (g) {
      if (!g.flag('bonus.mall.visited')) {
        g.set('bonus.mall.visited');
        yield g.say('Clint (Mall Security)', ['Whoa. Customers. Live ones. Hang on. (He tucks in his shirt. Untucks it. Tucks it back in.) Welcome to the Bellwether Galleria.',
          'Food court\'s to your left. Stores are to your right, the ones that are still stores. East Wing\'s through there. Escalators are... look, just read the directory.',
          'I\'m legally required to tell you: the Mall Walkers have right of way. I\'m not legally required. Dolores told me to tell you.']);
        yield g.toast('★ ' + 'Explore the Galleria. Something seasonal is up on Concourse 2.');
      } else if (done(g.state)) {
        yield g.say('Clint (Mall Security)', g.flag('bonus.mall.askedSanta') ? 'You went a round with Santa and he LIKED it? Man. Thirty-one years he\'s been up there. You\'re the first people to ask him how his year was.' : 'You went a round with Santa and he LIKED it? Man. Thirty-one years he\'s been up there. Nobody\'s made him laugh like that since the Orange Julius closed.');
      } else {
        yield g.say('Clint (Mall Security)', g.random(['Anything weird, you come find me. I\'ll be here. Writing it down. In the incident binder. It\'s a big binder.',
          'Do I chase shoplifters? There\'s nothing to lift. I chase the balloons, mostly. They get up by the skylight and I just watch them, for hours.',
          ['My cousin Grumble\'s a cop. Officer Grumble. Downtown. He hates it. I love it. Quiet. Nothing happens here, ever. Except all of this.',
            'He keeps asking for one day where nothing weird happens. I told him, come to the mall. Nothing happens here so hard it gets weird.']]));
      }
    } });
    m.npc('bonus_mall_lorraine', 33, 15, { look: LOOKS.mallwalker2, wander: 5, talk: rot('Rosalind (Strider, Probationary)', 'lorraine', [
      'Can\'t stop. Walking. Probationary Strider. Dolores is watching. Dolores is always watching. She\'s on Concourse 2 and she\'s watching.',
      'The Striders walk Concourse 2 from opening to close. They block the hall to Seasonal Storage so nobody bothers Santa. Dolores says it\'s "a courtesy." It\'s a turf thing.',
      g => g.flag('epilogue.done') ? 'Korvac recalled the free chips. Dolores framed the recall notice. She says it\'s the first time a company ever went along with HER.' : 'A man was handing out free chips at the entrance. Korvac Krisps. "Just Go Along With It." Dolores threw the whole box in the fountain. She has never gone along with anything in her life, and she was not starting with a chip.',
      g => g.flag('bonus.mall.walkers') ? 'You beat Dolores? You... beat Dolores? She\'s going to talk about you for years. In a good way. Mostly. It\'ll sound bad. It\'s good.' : 'If you want past the Striders, you have to beat Dolores. Either at walking or at, you know. The other thing. Brisk confrontation.',
    ]) });


    // ================= DENSITY PASS (court) =================
    // food court kitchens behind the counters
    D(m, 'fridge', 6, 5); D(m, 'stove', 3, 4); D(m, 'stove', 9, 5); D(m, 'fridge', 11, 5); D(m, 'stove', 15, 5);
    D(m, 'register', 4, 6, { dy: -10 }); D(m, 'register', 14, 6, { dy: -10 });
    // chairs around the tables, litter
    for (const [x, y] of [[5, 11], [10, 11], [14, 11], [5, 15], [10, 15], [14, 15]]) {
      if (!(x === 5 && y === 15)) P(m, 'chair', x - 1, y, {});
      P(m, 'chair', x + 1, y, {});
    }
    D(m, 'papers', 8, 9); D(m, 'trash', 12, 17); D(m, 'trash', 4, 9);
    sayc(m, 8, 9, 'A food court tray, abandoned mid-meal in what looks like 2013. A single fry stands upright in the ketchup like a flag.');
    m.npc('bonus_mall_cat', 4, 15, { critter: 'cat_orange', dir: 'right', talk: function* (g) {
      yield g.say(null, 'An orange cat is asleep on a food court chair. Its collar tag says "PRETZEL." It opens one eye, establishes that you are not Kayleigh, and closes it.');
      yield* chime(g, 'hazel', g.has('steven') ? 'That cat has a NAME TAG. Steven doesn\'t have a name tag. Steven\'s been through more than that cat.' : 'That cat has a NAME TAG. Steven should have a name tag. I\'m making him one. For his trunk.');
    } });
    m.npc('bonus_mall_wokmouse', 9, 7, { critter: 'mouse', dir: 'left', wander: 1, talk: say(null,
      'A mouse is sitting in front of Wok & Roll, looking at the grate. It has been waiting for the teriyaki since 2014. It is the most loyal customer the Wok ever had.') });
    m.npc('bonus_mall_fcrat', 2, 16, { enemyArt: 'rat', dir: 'right', talk: say(null,
      'A rat is eating a pretzel bite larger than its head. It looks up at you like, "What." You leave it be. It\'s been a long day for everyone.') });
    folk(m, 'bonus_mall_walt', 12, 9, 'Cornelius', { look: { skin: 'c', hair: '#d8d8d8', hairStyle: 'bald', shirt: '#7a6a4a', pants: '#4a4a3a', accent: '#c8443a', accentStyle: 'tie' }, dir: 'down' }, [
      'I read the Galleria Gazette here every morning. Last issue was 2011. I\'ve got it about memorized. Big news: the Galleria is "Better Than Ever?" With a question mark.',
      'Food court used to have nine places. I ate at every one, in order, every week. Now I eat at Gene\'s Monday through Sunday. Gene thinks it\'s loyalty. It\'s math.',
      g => done(g.state) ? 'Santa sat right there and ate two corn dogs. Didn\'t say a word. Then he did a little dance. Just a small one. I\'ve been here twenty years. Never seen that.' : 'If you see a sample tray wandering around, do not make eye contact. It doesn\'t take no. It doesn\'t have ears.',
    ]);
    folk(m, 'bonus_mall_teens1', 19, 19, 'Mall Rat (Jayden)', { look: LOOKS.teen, dir: 'right' }, [
      'We\'re not loitering. Loitering is when you stay somewhere with no reason. We have a reason. The reason is the fountain.',
      'My dad says the mall was the place to be in 1994. He says it like it\'s my fault.',
    ]);
    folk(m, 'bonus_mall_teens2', 20, 19, 'Mall Rat (Brooke)', { look: { skin: 'd', hair: '#e8c060', hairStyle: 'long', shirt: '#7a5ae8', pants: '#2a2a3a', kid: true }, dir: 'left' }, [
      'We come here because it\'s the only place nobody asks us to leave. Clint tried once. He said "please" so many times we felt bad and stayed to keep him company.',
      'Jayden threw his whole allowance in the fountain. He wished for a car. He\'s fourteen. The fountain\'s not stupid.',
    ]);
    D(m, 'skateboard', 21, 19);
    D(m, 'balloons', 17, 13, { colors: ['#e84a52', '#f2d24a', '#4a7ae8'] });
    sayc(m, 17, 13, 'Three helium balloons tied to a planter. One says "GRAND RE-OPENING!" It\'s mostly lost its helium. It is hovering at about knee height, trying its best.');
    folk(m, 'bonus_mall_pennykid', 26, 17, 'Kid', { look: LOOKS.kid, dir: 'up' }, [
      'I wished for the mall to get busy again. Then I wished it wouldn\'t, because then Clint would have to work. I took the first one back. Can you do that?',
      'My grandma met my grandpa at this fountain. They threw a penny in at the same time and both reached for it. That\'s their story. It\'s a lot about a penny.',
    ]);
    // card store, elevator
    P(m, 'shelf', 17, 4, { w: 2, dx: -8, seed: 4 }); P(m, 'shelf', 19, 4, { w: 2, dx: -8, seed: 9 });
    sayc(m, 17, 5, 'SENTIMENTS & SUCH — CARDS FOR EVERY FEELING. A whole rack labeled "SORRY YOUR STORE CLOSED." It is sold out.', { w: 2 });
    sayc(m, 19, 5, 'Greeting cards: "Happy Retirement," "Congrats On The New Mall," "Thinking Of You (The Mall)," and "Get Well Soon (The Mall)."', { w: 2 });
    folk(m, 'bonus_mall_phyllis', 21, 6, 'Odette (Sentiments & Such)', { look: { skin: 'a', hair: '#c8b8a8', hairStyle: 'bun', shirt: '#a8d8b0', pants: '#4a5a4a', accent: '#e84a52', accentStyle: 'badge' }, dir: 'down' }, [
      'We have a card for everything. Last week a man bought "Sorry For Your Loss" and "Congratulations" and gave them both to the same person. He said she\'d understand. She was the mall.',
      'I write the insides of the cards myself now. Corporate stopped sending them. My best one says "Hang in there." It\'s just a cat on a branch. It\'s me. I\'m the cat.',
      g => done(g.state) ? 'Santa bought a card. "Thank You." He didn\'t say who for. He wrote in it at the counter for twenty minutes. Then he winked at me. I\'m going to think about that wink for years.' : 'Sorry, we\'re out of Christmas cards. It\'s July. We\'re always out in July. Santa buys them all.',
    ]);
    P(m, 'elevator', 23, 3, { solid: false });
    m.check(22, 3, say(null, 'An elevator. A sign: "OUT OF ORDER. USE ESCALATORS." A smaller sign under it: "(GOOD LUCK)." Someone has drawn a little skull. Someone else has given the skull a bow.'), { w: 2 });
    // candle store, anchor store interior, photo booth corner
    P(m, 'shelf', 26, 4, { w: 3, dx: -8, seed: 22, goods: true });
    D(m, 'register', 28, 5, { dy: -10 });
    rug(m, 26, 7, 3, 1, '#b878c8');
    m.solid(30, 4, 7, 1);
    P(m, 'shelf', 31, 4, { w: 2, dx: -8, goods: false }); P(m, 'shelf', 34, 4, { w: 2, dx: -8, goods: false });
    m.npc('bonus_mall_anchor_mannequin', 33, 5, { look: { skin: 'a', hair: '#f6f0e2', hairStyle: 'bald', shirt: '#f6f0e2', pants: '#c8c8d8' }, dir: 'up', face: false });
    P(m, 'crate', 38, 5, {});
    sayc(m, 38, 5, 'A cardboard box outside the old RadioShed, labeled "CORDS (MISC)." There are no cords in it. There is a single sock in it. Someone has relabeled it "SOCK (MISC)."');
    D(m, 'balloons', 41, 7, { colors: ['#4a7ae8', '#f2d24a'] });
    PS(m, ['vending'], 41, 12, { color: '#3a8ac8' });
    m.check(41, 12, function* (g) {
      const r = yield g.ask('GALLERIA SPRING WATER — 4 COINS. "From a spring. Inside the mall. Don\'t ask." Buy one?', ['Buy', 'Don\'t']);
      if (r !== 0) return;
      if (g.state.coins < 4) { yield g.say(null, 'Not enough coins. The machine hums judgmentally.'); return; }
      const ok = yield g.give('juice', 1, { silent: true });
      if (!ok) { yield g.say(null, 'The bag is full. The machine keeps your coins anyway. That\'s just its policy.'); g.coins(-4); return; }
      g.coins(-4);
      yield g.say(null, 'A bottle drops. It\'s not water. It\'s juice. The label says "WATER (JUICE)." Shelly got the Juice.');
    });
    // hallway: closed ear-piercing kiosk, the cart named Reginald, lamps
    counter(m, 33, 11, 2, say(null, 'EAR PIERCING & MORE. A sign on the glass: "BACK AFTER LUNCH." The sign is laminated. Laminated signs are a commitment. Nobody is coming back.'), { color: '#e8a0c0' });
    D(m, 'flowerpot', 32, 11); D(m, 'flowerpot', 35, 11);
    P(m, 'cart', 37, 13, {});
    sayc(m, 37, 13, 'A shopping cart. Malls don\'t have shopping carts. Nobody knows how it got in. It\'s been here since 2015. Clint has named it Reginald, and logs it in the incident binder every morning: "REGINALD — PRESENT."');
    for (const [x, y] of [[17, 20], [27, 20], [31, 13], [39, 9], [12, 20], [31, 27]]) P(m, 'lamp', x, y, {});
    // customer service waiting area + lost & found
    P(m, 'sofa', 4, 20, { color: '#6a7a9a' }); P(m, 'sofa', 8, 20, { color: '#6a7a9a' });
    sayc(m, 4, 20, 'A waiting-area couch, sat in for so many years it has taken the exact shape of somebody waiting. You sit down and immediately feel like you\'re expecting news.');
    D(m, 'plant', 2, 20); D(m, 'plant', 13, 20);
    P(m, 'watercooler', 11, 23, {});
    sayc(m, 11, 23, 'A water cooler. Every eleven minutes it goes "glorp." Barnaby says it\'s the closest thing he has to a coworker.');
    P(m, 'crate', 4, 24, {}); D(m, 'mitten', 4, 24, { dy: -8 });
    m.check(4, 24, function* (g) {
      yield g.say(null, ['LOST & FOUND. Contents: one mitten, eleven umbrellas, a single roller skate, and a 1998 virtual pet that is somehow still alive and very hungry.',
        'Shelly pressed the feed button. The pet is full now. It looks at Shelly with tremendous gratitude, in about nine pixels.']);
    });
    folk(m, 'bonus_mall_stroller', 12, 27, 'Renata', { look: { skin: 'b', hair: '#3a2a1a', hairStyle: 'bun', shirt: '#4a9a9a', pants: '#3a3a5a' }, dir: 'left', wander: 2 }, [
      'My son walks now. I still bring the stroller. It holds the bags, the coats, and my last nerve. It\'s a very good stroller.',
      'We come here because it\'s air-conditioned and nobody looks at you. My therapist calls that "avoidance." I call it "the Galleria." We\'re both right. Mine has pretzels.',
    ]);
    P(m, 'bench', 6, 28, {}); P(m, 'bin', 8, 28, {});
    sayc(m, 6, 28, 'A bench with a brass plaque: "IN MEMORY OF THE ORANGE JULIUS. 1987–2016. IT WAS GOOD." Someone has left a straw on it, like a flower.');
    // south-east lounge
    P(m, 'newsbox', 40, 23, {});
    sayc(m, 40, 23, 'A newspaper box: THE GALLERIA GAZETTE. Final issue, 2011. Headline: "GALLERIA: BETTER THAN EVER?" The question mark is doing a lot of work.');
    D(m, 'planter', 29, 26); D(m, 'planter', 40, 27);
    P(m, 'umbrellatable', 36, 27, { color: '#e8a040' }); P(m, 'chair', 35, 27, {}); P(m, 'chair', 37, 27, {});
    folk(m, 'bonus_mall_hal', 33, 25, 'Augie', { look: { skin: 'a', hair: '#8a7a6a', hairStyle: 'bald', shirt: '#e8d8a0', pants: '#6a5a4a' }, dir: 'up' }, [
      'I\'m in line for the massage chair. There\'s no line. I\'m the line. I\'ve been the line since two o\'clock. I\'m working up to it.',
      'Two coins for the whole back. Some places charge forty. This is the last affordable luxury in the city. It does one vertebra. But it does it like it means it.',
      g => done(g.state) ? 'Santa used the massage chair for an hour. He tipped the chair. Put a whole dollar in the little slot. I respect that man enormously.' : 'Sometimes Santa comes down and uses it. I let him go first. You let Santa go first. That\'s just manners.',
    ]);
    m.npc('bonus_mall_sparrow', 35, 20, { critter: 'sparrow', wander: 3, talk: say(null,
      'A house sparrow. It was born in the Galleria and has never been outside. It thinks the skylight is the sky. Honestly, from in here, that\'s fair.') });
    folk(m, 'bonus_mall_deb', 24, 22, 'Trish', { look: { skin: 'a', hair: '#e8a050', hairStyle: 'long', shirt: '#f070a0', pants: '#f4ece0' }, dir: 'down', wander: 2 }, [
      'Fourteen bags. All from Scents of Place. I\'m not a candle person. I\'m a supporting-Marguerite person. She\'s going to make it. I\'ve decided.',
      'My husband says I can\'t keep buying candles. I said, then where will I put my feelings, Reginald. His name is also Reginald. Like the cart. I\'ve noticed.',
    ]);
    // entrance planters
    D(m, 'planter', 18, 29); D(m, 'planter', 26, 29);

    // ================= ART PASS (court lower half + east hall) =================
    // south wall with storefronts (entrance gap 21..23)
    band(m, 2, 30, 19, 'wallpaper', [], [[2, 7, '#e8a0c0'], [8, 13, '#8ac0e8'], [14, 20, '#a8a8b8']]);
    band(m, 24, 30, 18, 'wallpaper', [], [[24, 31, '#c8b8e8'], [32, 41, '#a8d8b0']]);
    const front = (wins, doors, curtain, x0, w, text) => {
      for (const x of wins) P(m, 'window', x, 31, { curtain });
      for (const x of doors) PA(m, ['door_in'], x, 31, { color: '#8a8aa0', solid: false });
      m.check(x0, 30, say(null, text), { w });
    };
    front([3, 6], [], '#e870a0', 2, 6, 'CLAIRE\'S. Closed 2017. Through the glass, a single earring stand is still turning, slowly. Nobody is turning it. It is the last employee.');
    front([12], [10], '#5a7ae8', 8, 6, 'SPENSER\'S NOVELTIES — "EVERYTHING MUST GLOW." The lava lamps in the window are still on. Still lava-ing. They will be lava-ing long after the rest of us.');
    front([15, 19], [17], '#6a6a7a', 14, 7, 'GALLERIA CINEMA 2. (Cinema 1 became a Spirit of the Season.) NOW SHOWING: the same movie from 2009. The projectionist says it\'s "getting better."');
    front([25, 28], [30], '#a888d8', 24, 8, 'MATTRESS KINGDOM. A man is asleep on the display bed in the window. He has a name tag. He works here. He has been Employee of the Month since 2014.');
    front([34, 37], [40], '#50a060', 32, 10, 'STEEP THOUGHTS — LOOSE-LEAF TEA. Tins labeled "CALM," "CALMER," and "GALLERIA BLEND." The Galleria Blend is warm water. It\'s their bestseller.');
    // bench island with a seated shopper
    P(m, 'planter', 13, 25, {}); P(m, 'bench', 15, 25, {}); P(m, 'bench', 17, 25, {}); P(m, 'planter', 19, 25, {});
    (folk(m, 'bonus_mall_benchsitter', 15, 25, 'Marvella', { look: { skin: 'd', hair: '#d8d8d8', hairStyle: 'bun', shirt: '#c85a8a', pants: '#3a3a5a' }, dir: 'down' }, [
      'I\'m not shopping. I\'m sitting. The Galleria has the best benches in the city. I\'ve tried them all. This one is the champion. Don\'t tell the others.',
      'Forty years on this bench. I\'ve watched the Striders go by maybe two hundred thousand times. I have never once seen them arrive anywhere.',
      g => done(g.state) ? 'Santa sat with me this morning. Didn\'t say a word. Shared his egg salad sandwich. Best bench day I\'ve had since 1991.' : 'You look like you need to sit down. Not here. This is my bench. But somewhere. You should sit somewhere.',
    ])).y += 2;
    // coin ride: Rudy the Reindeer
    PS(m, ['reindeer', 'arcade'], 16, 28, {});
    m.check(16, 28, function* (g) {
      const r = yield g.ask('RUDY THE REINDEER RIDE — 1 COIN — "FOR KIDS 2-7." Ride anyway?', ['Ride', 'Don\'t']);
      if (r !== 0) return;
      if (g.state.coins < 1) { yield g.say(null, 'Not enough coins. Rudy stares into the middle distance. Rudy has seen a lot of empty pockets.'); return; }
      g.coins(-1);
      yield g.shake(0.8, 1);
      yield g.say(null, 'Rudy rocks back and forth for ninety seconds, playing "Jingle Bells" at half speed. Shelly is too big for Rudy. Rudy does not judge.');
      yield* chime(g, 'pip', 'One coin, ninety seconds of joy. That\'s the best value in this building, Shelly. I\'ve done the math. I did it on Rudy.');
    });
    // vending pair by the phone corner
    PS(m, ['vending'], 38, 20, { color: '#e84a52' }); PS(m, ['vending'], 40, 20, { color: '#f2c43a' });
    m.check(38, 20, say(null, 'A soda machine with one flavor left: "CREAM SODA (DIET) (CAFFEINE-FREE) (CLEAR)." It\'s basically a cold idea of a soda.'));
    m.check(40, 20, say(null, 'A snack machine. Every slot holds the same sleeve of crackers, priced anywhere from 75¢ to $4. Cornelius says the $4 ones are "the good batch."'));
    // east hall: bench row under the anchor store, events board, second vending machine
    P(m, 'planter', 32, 8, {}); P(m, 'bench', 34, 8, {}); P(m, 'bench', 36, 8, {}); P(m, 'planter', 38, 8, {});
    sayc(m, 34, 8, 'Two benches facing the old anchor store, like an audience. The show ended in 2016. Nobody told the benches.', { w: 3 });
    signc(m, 37, 17, 'GALLERIA EVENTS BOARD. "THIS WEEK: Mall Walking (daily, 6 A.M.). Santa (daily, all day). Fountain (always)." Someone has added: "BARNABY (CUSTOMER SERVICE, ALSO ALWAYS)."', 'noticeboard');
    PS(m, ['vending'], 39, 12, { color: '#4ac87a' });
    m.check(39, 12, say(null, 'A gumball machine the size of a vending machine, holding one gumball. Sticky notes on the glass: "DIBS — JAYDEN." "NO — BROOKE." Under those, in Clint\'s handwriting: "PLEASE."'));
    // janitor + bucket
    P(m, 'bucket', 31, 17, {}); P(m, 'cone', 29, 17, {});
    folk(m, 'bonus_mall_janitor2', 30, 16, 'Delphine (Custodial)', { look: LOOKS.janitor, dir: 'left', wander: 1 }, [
      'Dwayne does the East Wing. I do the Grand Court. We meet at the fountain at noon and agree it\'s clean. It\'s always clean. Nobody\'s here to make it dirty.',
      'I mop the same tile every morning. Tile 4,112. It\'s my favorite tile. Don\'t look at it. Don\'t step on it. It\'s drying.',
      g => done(g.state) ? 'Santa came through and thanked me for the floors. Nobody\'s ever thanked me for the floors. I\'m going to mop extra slow today. To make it last.' : 'If you see a cone, there\'s a reason. If you don\'t see the reason, the cone is the reason.',
    ]);
    // mall walkers doing laps of the Grand Court
    folk(m, 'bonus_mall_cwalker1', 36, 14, 'Mall Walker', { look: LOOKS.mallwalker, wander: 5 }, [
      'Can\'t stop. Lap nine. The Grand Court is the minor leagues. Concourse 2 is the show. I\'ve been about to get called up since 2004.',
      'Pump the arms! Dolores says it. Now I say it. Now you\'re going to say it. That\'s how it spreads.',
    ]);
    folk(m, 'bonus_mall_cwalker2', 20, 25, 'Mall Walker', { look: LOOKS.mallwalker3, wander: 5 }, [
      'Morning. Afternoon. Whatever it is. In here it\'s always about 2:15.',
      'I walked here from Lot F. Lot F doesn\'t exist anymore. I still park in it. In my heart.',
    ]);
    P(m, 'planter', 30, 20, {}); D(m, 'plant', 41, 23);
    // ---- polish wave 2: east hall + south strip were thin
    m.npc('bonus_mall_snail', 37, 10, { critter: 'snail', dir: 'left', talk: say(null,
      'A snail is crossing the Grand Court. It set out from the fountain in March. Clint has put a tiny cone beside it. For a snail, in a mall, it is making excellent time.') });
    D(m, 'flowerpot', 41, 25); D(m, 'plant', 41, 29);
    folk(m, 'bonus_mall_rudykid', 13, 29, 'Kid Waiting For Rudy', { look: { skin: 'c', hair: '#3a2a1a', shirt: '#4ac87a', pants: '#3a5aa8', kid: true }, dir: 'right' }, [
      'I\'m waiting for Rudy. I don\'t have a coin. I\'m waiting for Rudy to make the first move.',
      'Grown-ups ride Rudy after closing. I\'ve seen the security tapes. Clint showed me. Clint is on the security tapes.',
    ]);
    m.onEnter(function* (g) {
      if (!g.flag('bonus.mall.firstEnter')) {
        g.set('bonus.mall.firstEnter');
        yield g.say(null, ['Bellwether Galleria. Three stories of skylights, one story of stores, and the smell of a pretzel that has been baking since 1987.',
          'Somewhere, soft rock is playing. It is coming from everywhere and nowhere. It is coming from the ceiling.']);
        yield* chime(g, 'quack', 'Professor Plumb bought a sweater here. The last one. ...Everyone clapped.');
        yield g.toast('★ Explore the Galleria. Talk to Clint by the doors.');
      } else {
        yield g.toast(g.random(ANNOUNCE));
      }
    });
  },
});

// ===================================================================== MAP 2 — EAST WING (escalator maze)
// Three tiers on one map, separated by the dark atrium drop; every escalator runs up/down the screen.
//   top:    E stockroom (x2-13)            D upper landing (x18-46, exit north to Concourse 2)
//   middle: B mezzanine (x4-30)
//   bottom: A ground floor (x1-16, entry west)    C East Landing (x24-46)
// Escalators: E1 A<->B (x10), E2 B<->C (x26), E3 C<->D "The Long Escalator" (x40), E4 B<->E (x6).
// Panel modes (flag bonus.mall.esc): 0 "A.M.": E1 up, E2 down, E3 down, E4 down.  1 "P.M.": all reversed.
//   2 "Sunday": everything off      3 "Black Friday": everything too fast to board
// Route: A (A.M.) -> E1 up -> B -> E2 down -> C -> set P.M. -> E3 up -> D -> Concourse 2.
// Panels on A, C and D. No soft-locks: B always has a way out; E has staff stairs down to A.
const ESC = s => s.flag('bonus.mall.esc') || 0;
const MODE_NAMES = ['WEEKDAY A.M.', 'WEEKDAY P.M.', 'SUNDAY HOURS', 'BLACK FRIDAY'];
// x = left column of the 2-wide escalator; topY / botY = the mouth rows on the upper / lower island
function escalator(m, name, x, topY, botY, amUp) {
  const h = botY - topY + 1;
  if (!P(m, 'escalator', x, botY, { h, dx: 8, solid: false })) {
    for (let y = topY + 1; y < botY; y++) { m.set(T.CROSSWALK, x, y); m.set(T.CROSSWALK, x + 1, y); m.solid(x, y, 2, 1); }
  }
  const up = s => { const md = ESC(s); if (md > 1) return false; return md === 0 ? amUp : !amUp; };
  const down = s => { const md = ESC(s); if (md > 1) return false; return md === 0 ? !amUp : amUp; };
  const blocked = function* (g) {
    const md = ESC(g.state);
    if (md === 2) yield g.say(null, `${name} is switched off. A sign says "CLOSED SUNDAYS." It is not Sunday. The panel thinks it is.`);
    else if (md === 3) {
      yield g.shake(0.4, 2);
      yield g.say(null, `${name} is running at BLACK FRIDAY SPEED. Shelly put one foot on it and was immediately returned, with a coupon for 10% off a toaster that no longer exists.`);
    } else yield g.say(null, g.random([
      `${name} is coming toward you. Shelly walked up the down-escalator for a while. Shelly is exactly where she started. Escalators do not respect effort.`,
      `${name} is going the wrong way. Shelly stood on it and was gently, firmly returned, like a library book.`,
      `${name} is moving toward you. The handrail is going slightly faster than the steps. Nobody knows why. Nobody has ever known why.`,
    ]));
  };
  const wb = m.warp(x, botY, 2, 1, 'bonus_mall_wing', x, topY - 1, 'up');
  wb.when = up; wb.blocked = blocked;
  const wt = m.warp(x, topY, 2, 1, 'bonus_mall_wing', x, botY + 1, 'down');
  wt.when = down; wt.blocked = blocked;
}
function* panel(g) {
  const md = ESC(g.state);
  yield g.say(null, [`ESCALATOR SCHEDULE PANEL. A dial with four settings. It is currently set to: ${MODE_NAMES[md]}.`,
    'A strip of masking tape below it reads: "DO NOT TOUCH — GARY."']);
  const r = yield g.ask('Turn the dial?', ['Weekday A.M.', 'Weekday P.M.', 'Sunday Hours', 'Black Friday', 'Leave it'], { cancelIndex: 4 });
  if (r === 4 || r === md) {
    if (r === md) {
      yield g.say(null, 'Shelly turned the dial all the way around, back to where it was. Somewhere, Gary felt it.');
      yield* chime(g, 'hazel', 'Gary? ...Different Gary. Okay. There are a lot of Garys. I\'m fine.');
    }
    return;
  }
  g.set('bonus.mall.esc', r);
  yield g.shake(0.3, 1);
  yield g.say(null, [
    'CLUNK. Every escalator in the East Wing stopped, thought about it, and started going the A.M. way.',
    'CLUNK. Every escalator in the East Wing stopped, sighed, and started going the P.M. way.',
    'CLUNK. Every escalator in the East Wing stopped and stayed stopped. It feels like a Sunday in here now. A long one.',
    'CLUNK. The escalators began running at a speed nobody should experience. Somewhere, a shopping bag achieved escape velocity.',
  ][r]);
  if (r >= 2) yield* chime(g, 'pip', 'Black Friday. I was born for Black Friday. Room 4B did a bake sale once and I ran the cash box from inside my wheel. Leave it on. No? Okay. Okay.');
}
const panelProp = (m, x, y) => { PS(m, ['vending'], x, y, { color: '#7a7a92' }); m.check(x, y, panel); };

defineMap('bonus_mall_wing', {
  name: 'Galleria — East Wing (Escalators)', w: 48, h: 36, music: 'mall', ground: T.VOID,
  build(m) {
    m.fill(T.VOID);
    // ---------------- islands
    band(m, 2, 2, 12, 'plain');
    m.rect(T.CARPET, 2, 4, 12, 8);                                   // E stockroom      rows 4-11
    band(m, 18, 2, 29, 'wallpaper', [32, 33], [[18, 23, '#f4b8d0'], [24, 31, '#c8a070'], [34, 39, '#9ab8e8'], [40, 46, '#f2d060']]);
    m.rect(T.TILE, 18, 4, 29, 8);                                    // D upper landing  rows 4-11
    m.rect(T.TILE, 32, 0, 2, 4);
    m.rect(T.PLAZA, 4, 15, 27, 7);                                   // B mezzanine      rows 15-21
    m.rect(T.TILE, 1, 26, 16, 8);                                    // A ground floor   rows 26-33
    m.rect(T.TILE, 24, 26, 23, 8);                                   // C East Landing   rows 26-33

    // ---------------- exits
    m.rect(T.TILE, 0, 29, 1, 3);
    m.warp(0, 29, 1, 3, 'bonus_mall_court', 'fromWing');
    m.spawn('fromCourt', 2, 30, 'right');
    m.start(2, 30, 'right');
    m.warp(32, 0, 2, 1, 'bonus_mall_upper', 'fromWing');
    m.spawn('fromUpper', 32, 5, 'down');
    signc(m, 31, 4, 'CONCOURSE 2 ↑. "You made it. Most people don\'t. Most people give up and buy a pretzel." — Galleria Management');

    // ---------------- escalators + signs
    escalator(m, 'Escalator 1', 10, 21, 26, true);
    escalator(m, 'Escalator 2', 26, 21, 26, false);
    escalator(m, 'The Long Escalator', 40, 11, 26, false);
    escalator(m, 'The Stockroom Escalator', 6, 11, 15, false);
    signc(m, 12, 26, 'ESCALATOR 1 — MEZZANINE. A.M.: UP. P.M.: DOWN. "Hold the handrail. The handrail will not hold you."');
    signc(m, 28, 26, 'ESCALATOR 2 — EAST LANDING. A.M.: DOWN. P.M.: UP. Someone has drawn a sad face next to "DOWN."');
    signc(m, 42, 26, 'THE LONG ESCALATOR — UPPER LANDING. A.M.: DOWN. P.M.: UP. Ride time: 1 min 40 sec. Marriage proposals on it: 3. Accepted: 2. In pen: "SO JUST GO UP IN THE AFTERNOON?? — a customer."');
    signc(m, 42, 11, 'THE LONG ESCALATOR. "PLEASE DO NOT SIT ON THE STEPS." Somebody has sat on the steps. It was Bernice. She had a sandwich. Nobody said anything.');
    signc(m, 8, 15, 'STOCKROOM ESCALATOR. Employees only. P.M.: UP. A.M.: DOWN. "If you are on this escalator and you are not an employee, you are now an employee."');

    // ---------------- panels (A, C, D) and the staff stairs (E -> A, always works)
    panelProp(m, 6, 27); panelProp(m, 32, 27); panelProp(m, 45, 8);
    PA(m, ['door_in'], 3, 3, { color: '#8a8aa0' });
    m.warp(3, 4, 1, 1, 'bonus_mall_wing', 2, 27, 'down');
    sayc(m, 4, 4, 'STAIRS (STAFF). Somebody has written on the door: "they\'re just stairs, Kip."');

    // ================= A — ground floor =================
    signc(m, 13, 30, 'EAST WING DIRECTORY. "YOU ARE HERE." The dot is on an escalator. You are not on an escalator. You suspect the directory knows something.', 'noticeboard');
    counter(m, 8, 32, 2, say(null, 'PHONE CASE KIOSK (ABANDONED). Forty phone cases for phones that no longer exist. One is shaped like a hamburger. You almost want it.'), { color: '#3ab8a8' });
    D(m, 'flowerpot', 7, 32); D(m, 'flowerpot', 10, 32);
    PS(m, ['vending'], 14, 27, { color: '#e84a52' }); PS(m, ['vending'], 16, 27, { color: '#3a8ac8' });
    m.check(14, 27, say(null, 'A soda machine. Every button says "SOLD OUT" except one, which says "SURPRISE." It has said "SURPRISE" since 2012. Nobody has been brave enough.'));
    m.check(16, 27, say(null, 'A snack machine. Row C is all one bag of pretzels, stuck at a 45° angle since the Clinton administration. People have tried. Row C stands.'));
    m.bench(3, 33); P(m, 'bin', 5, 33, {});
    D(m, 'balloons', 1, 26, { colors: ['#e84a52', '#4ac87a'] });
    sayc(m, 1, 26, 'Two balloons tied to a light post, from somebody\'s party in 2009. Their strings have fused to the post. They are part of the building now.');
    for (const [x, y] of [[5, 28], [12, 33]]) P(m, 'lamp', x, y, {});
    D(m, 'plant', 1, 33); D(m, 'plant', 16, 33);
    m.npc('bonus_mall_mannequin_npc', 15, 32, { look: { skin: 'a', hair: '#f6f0e2', hairStyle: 'bald', shirt: '#f2c43a', pants: '#3ab8a8' }, dir: 'up', face: false, talk: say(null,
      'A mannequin in a "SUMMER BLOWOUT" sash, pointing at the escalators with total confidence. It is pointing the wrong way. It has been pointing the wrong way since 2006.') });

    // ================= B — mezzanine =================
    m.npc('bonus_mall_dwayne', 14, 17, { look: LOOKS.janitor, wander: 2, talk: function* (g) {
      const n = g.flag('bonus.mall.dwayne') || 0; g.state.set('bonus.mall.dwayne', n + 1);
      if (n === 0) yield g.say('Dwayne (Custodial)', ['Lost? Everybody\'s lost on the mezzanine. That\'s what a mezzanine is for. It\'s a floor for being lost on.',
        'Here\'s the trick. Mornings, the escalators run one way. Afternoons, the other. Gary set it up so the crowds would flow. There are no crowds. The escalators flow anyway.',
        'There\'s a panel on the ground floor, one on the East Landing, and one up top. Turn the dial. Ride. Turn it again. You\'ll get it.']);
      else yield g.say('Dwayne (Custodial)', g.random([
        'You can\'t get to Concourse 2 in the morning. The Long Escalator only goes up in the afternoon. That\'s just life. That\'s just this mall.',
        'If you get stuck in the stockroom, there\'s stairs. They\'re just stairs. Kip is afraid of them. I don\'t know what to tell Kip.',
        'Don\'t set it to Black Friday. I\'m serious. I found a man in 2009 who\'d been going around since Thanksgiving. Nice guy. Very fit.',
        g.flag('bonus.mall.done') ? 'Santa came down the Long Escalator laughing. He never laughs on the escalator. Something you did. Good job, whatever it was.' : 'Santa\'s up there. Year-round. He tips. People don\'t know that about Santa. Great tipper.',
      ]));
    } });
    P(m, 'bucket', 16, 16, {}); P(m, 'cone', 17, 16, {});
    sayc(m, 17, 16, 'A "CAUTION: WET FLOOR" cone. The floor is completely dry. The cone has been here since 2017. At this point it is warning you about the past.');
    // KidZone
    signc(m, 20, 15, 'GALLERIA KIDZONE — "WHERE KIDS ARE KIDS!" Below: "PARENTS, PLEASE STAY WITH YOUR KIDS." Below that, in Dwayne\'s handwriting: "OR WITH ME, I GUESS."');
    P(m, 'slide', 22, 17, {}); D(m, 'hopscotch', 25, 17);
    sayc(m, 22, 17, 'The KidZone slide. A sign: "SOCKS ONLY. NO SHOES. NO RUNNING. NO FUN AFTER 6." The last one has been crossed out by a child.');
    folk(m, 'bonus_mall_brayden', 24, 16, 'Jaxon', { look: LOOKS.kid, dir: 'left', wander: 1 }, [
      'I\'ve gone down the slide four hundred times. I\'m going for five hundred. My mom is at the candle store. She\'s been at the candle store for a while.',
      'Did you know the escalators change direction? I know. I\'ve known for years. Nobody asks me anything.',
    ]);
    // planter island
    P(m, 'planter', 15, 19, {}); P(m, 'fern', 16, 19, {}); P(m, 'fern', 17, 19, {}); P(m, 'planter', 18, 19, {});
    P(m, 'bench', 16, 21, {}); P(m, 'bench', 18, 21, {});
    sayc(m, 16, 19, 'A planter island. The plants are real. Dwayne waters them every morning and tells each one it\'s doing great. They are doing great.', { w: 2 });
    // pop-up clothing stall
    P(m, 'clothesrack', 21, 20, { w: 3, dx: -8, colors: ['#e84a52', '#f2c43a', '#4a7ae8', '#50a060'] });
    PS(m, ['mannequin'], 25, 20, { color: '#a868d8' });
    sayc(m, 21, 20, 'POP-UP SHOP: "EVERYTHING $5." It popped up in 2014. Nothing has been sold. Everything is still $5. That\'s integrity.', { w: 3 });
    sayc(m, 25, 20, 'A mannequin in a purple tracksuit, mid-stride. The Striders have tried to recruit it twice.');
    folk(m, 'bonus_mall_lostdad', 28, 17, 'Lost Dad', { look: LOOKS.dad, dir: 'down', wander: 1 }, [
      'My wife said "meet us at the escalator." I\'ve been at all four. Twice. I\'m on the mezzanine now. I think I live on the mezzanine now.',
      'If you see a woman with fourteen candle bags, tell her I\'m on the mezzanine. She\'ll know what that means. It means I\'m lost.',
    ]);
    D(m, 'plant', 4, 21); D(m, 'plant', 30, 15);

    // ================= C — East Landing =================
    D(m, 'picnicblanket', 37, 31);
    P(m, 'sofa', 35, 29, { color: '#8a6a4a' }); P(m, 'tv', 38, 29, {}); P(m, 'cooler', 40, 31, {});
    P(m, 'stringlights', 34, 28, { w: 6, dx: -8, dy: -6, solid: false });
    sayc(m, 38, 29, 'Kip\'s TV. It is playing a video of an escalator, on a loop. "It\'s calming," says Kip. It is not calming.');
    sayc(m, 40, 31, 'Kip\'s cooler. Fourteen juice boxes, a sandwich, and a note: "KIP — PLEASE TAKE THE STAIRS — LOVE, MOM."');
    signc(m, 33, 30, 'A hand-lettered sign over Kip\'s camp: "DAYS WITHOUT TAKING THE STAIRS: 1,412. RECORD: ALL OF THEM."');
    m.npc('bonus_mall_kevin', 36, 32, { look: { skin: 'b', hair: '#2a1a10', shirt: '#4a8a8a', pants: '#3a3a4a', hat: 'beanie', hatColor: '#c83a3a' }, dir: 'up', talk: function* (g) {
      if (done(g.state) && !g.flag('bonus.mall.kevinSanta')) { g.set('bonus.mall.kevinSanta'); yield g.say('Kip (Stock)', 'Santa took the stairs today. Right in front of me. He waved. ...Maybe tomorrow.'); return; }
      yield* rot('Kip (Stock)', 'kevin', [
        'Hi. Kip. Stock. I work in the stockroom upstairs but I won\'t take the stairs and the stockroom escalator only goes up in the P.M. and down in the A.M. So I live here now. On the East Landing. It\'s fine.',
        'Stairs aren\'t safe. They don\'t MOVE. What are they waiting for? What do they know?',
        'If you go in the stockroom, there\'s a present back there that nobody claimed. Merry Christmas, I guess. Or happy July. What month is it.',
        g => done(g.state) ? 'Santa took the stairs. I keep thinking about it. He made it look so easy. He made it look like stairs.' : 'Dwayne says stairs are "just stairs." That\'s exactly what stairs would want you to think.',
      ])(g);
    } });
    PS(m, ['arcade'], 44, 27, { color: '#e84a52' }); PS(m, ['arcade'], 46, 27, { color: '#4ac87a' });
    m.check(44, 27, say(null, 'FUN DIMENSION ANNEX: "WHACK-A-MALL." You whack little stores as they pop up. They pop up slower every year. Eventually they don\'t.'));
    m.check(46, 27, say(null, 'A fortune-teller machine: "MADAME ZELDA KNOWS." Zelda\'s card reads: "YOU WILL TAKE AN ESCALATOR." Zelda is right. Zelda is always right.'));
    P(m, 'clothesrack', 28, 31, { w: 3, dx: -8, colors: ['#f4eee0', '#e88838', '#3a8a8a'] });
    sayc(m, 28, 31, 'A CLEARANCE rack. Everything is marked down, then marked down again, then marked "PLEASE." Shelly declines, politely.', { w: 3 });
    P(m, 'bin', 43, 30, {}); D(m, 'plant', 24, 33); D(m, 'plant', 46, 33); P(m, 'planter', 31, 33, {});
    m.present(45, 32, 'lucky_dice', 'bonus.mall.present_landing');

    // ================= D — upper landing =================
    // Bath & Body Words
    P(m, 'shelf', 18, 4, { w: 2, dx: -8, seed: 31 }); P(m, 'shelf', 20, 4, { w: 2, dx: -8, seed: 37 });
    sayc(m, 18, 5, 'BATH & BODY WORDS. Lotions named after feelings. "Cucumber Melon Regret." "Vanilla Closure." "Sea Breeze (Bittersweet)." The testers are empty. You smell them anyway.', { w: 4 });
    folk(m, 'bonus_mall_jasmine', 22, 6, 'Jasmine (Bath & Body Words)', { look: { skin: 'c', hair: '#2a1a12', hairStyle: 'long', shirt: '#f4b8d0', pants: '#3a3a5a', accent: '#f6f0e2', accentStyle: 'badge' }, dir: 'down' }, [
      'Hi! Would you like to smell "Cucumber Melon Regret"? It\'s our bestseller. It smells like a cucumber that wishes it had called its mother.',
      'We used to have a line out the door for the semi-annual sale. Now the sale is annual. Next year it\'ll be semi-never.',
      g => g.inParty('quack') ? 'Is that a duck? We have a scent called "Pond, Early Morning." I think she should smell it. Actually no. It might be too much for her.' : 'You\'re welcome to sample. Everything is a sample now. The whole store is a sample of a store.',
    ]);
    // Chapter 11 Books
    for (const x of [25, 27, 29]) P(m, 'bookshelf', x, 4, {});
    sayc(m, 25, 5, 'CHAPTER 11 BOOKS. Sections: "Self-Help," "Self-Help (Used)," "Business," and "Business (Lessons Learned)." The last one is the biggest.', { w: 5 });
    counter(m, 26, 8, 2, function* (g) {
      const n = g.npc('bonus_mall_bookclerk');
      if (n.exists && n.actor.talk) yield* n.actor.talk(g);
      else yield g.say(null, 'The bookstore counter. A bowl of free bookmarks that say "CHAPTER 11 BOOKS — WE\'RE STILL HERE!" with the "STILL" added in marker.');
    }, { color: '#8a5a3c' });
    D(m, 'register', 27, 8, { dy: -10 });
    (folk(m, 'bonus_mall_bookclerk', 26, 7, 'Wilhelmina (Chapter 11 Books)', { look: { skin: 'd', hair: '#5a3a2a', hairStyle: 'bun', shirt: '#6a8a5a', pants: '#3a3a4a', accent: '#f2c43a', accentStyle: 'badge' }, dir: 'down' }, [
      'Welcome to Chapter 11 Books. The name was a joke when we opened. Then it was a plan. Now it\'s just the name.',
      'Our bestseller is "Who Moved My Mall?" It\'s a hardcover. Nobody has finished it. Nobody wants to know how it ends.',
      g => g.inParty('spike') ? 'Is that a hedgehog? We have a book about dog shows. Chapter 9 is about a hedgehog who won three times. It\'s mostly about how he was robbed of a fourth.' : 'Kip comes up on the Long Escalator to read in the afternoons. He reads books about stairs. He says it\'s "exposure therapy."',
    ])).y -= 4;
    // Hat Trick
    P(m, 'shelf', 34, 4, { w: 2, dx: -8, seed: 51 });
    PS(m, ['mannequin'], 37, 5, { color: '#5a8ac8' }); PS(m, ['mannequin'], 39, 5, { color: '#e88838' });
    sayc(m, 34, 5, 'HAT TRICK — HATS FOR EVERY HEAD. Rows of caps. One says "I SURVIVED THE GALLERIA." The "SURVIVED" has been crossed out and replaced with "AM STILL AT."', { w: 2 });
    sayc(m, 37, 5, 'Two mannequins modeling bucket hats. Their poses suggest they are in the middle of an argument about bucket hats.', { w: 3 });
    // Toy Box Office
    P(m, 'shelf', 41, 4, { w: 2, dx: -8, seed: 71 }); P(m, 'shelf', 43, 4, { w: 2, dx: -8, seed: 77 });
    D(m, 'balloons', 46, 5, { colors: ['#e84a52', '#f2d24a', '#4a7ae8'] });
    sayc(m, 41, 5, 'TOY BOX OFFICE. A shelf of action figures still in their boxes, posed heroically, waiting to be opened by a child who is now 30 and lives in Ohio.', { w: 4 });
    folk(m, 'bonus_mall_toykid', 43, 7, 'Kid With Yo-Yo', { look: { skin: 'a', hair: '#e8c060', shirt: '#e84a52', pants: '#3a5aa8', kid: true }, dir: 'left', wander: 1 }, [
      'I\'m practicing "Walk The Dog." My yo-yo doesn\'t walk. It sleeps. That\'s a different trick. I invented it.',
      'The toy store guy lets me test everything. He says I\'m "quality control." He\'s never given me a paycheck. I\'m starting to think about that.',
    ]);
    // landing furniture
    P(m, 'planter', 19, 10, {}); P(m, 'planter', 24, 10, {}); P(m, 'bench', 21, 11, {});
    counter(m, 28, 10, 2, say(null, 'SHADE STATION — a sunglasses kiosk, indoors. Its banner says "IT\'S ALWAYS SUNNY AT THE GALLERIA!" The skylight above it has been tarped since 2015.'), { color: '#f2c43a' });
    P(m, 'lamp', 30, 10, {}); P(m, 'lamp', 36, 10, {});
    P(m, 'bench', 37, 11, {}); P(m, 'planter', 44, 10, {}); D(m, 'plant', 46, 11);
    folk(m, 'bonus_mall_guard2', 34, 7, 'Thelonious (Security, Upper Level)', { look: LOOKS.guard, dir: 'down' }, [
      'Upper Level Security. I watch the top of the Long Escalator. Clint watches the bottom of the whole mall. Between us, nothing gets past. Nothing tries.',
      'If you came up the Long Escalator, congratulations. Most people turn around halfway. It\'s a lot of escalator. You start thinking about your life.',
      g => g.flag('bonus.mall.walkers') ? 'You got past the Striders? I\'ve never gotten past the Striders. I don\'t try. I just let them lap me. Forty times a day.' : 'The Striders are up on Concourse 2. If you want to see Santa, you go through them. Walk briskly. They respect brisk.',
    ]);
    m.npc('bonus_mall_couple', 38, 8, { look: LOOKS.mallwalker3, dir: 'down', talk: rot('Bernice', 'bernice', [
      'Walter and I met on this landing in 1988. He was going up. I was going down. It was an A.M. thing. We\'ve been riding together ever since.',
      'Walter passed in 2019. I still come up every afternoon. The escalator still goes up in the afternoon. You can count on an escalator. That\'s more than most things.',
      'Don\'t be sad, dear. I\'m not. Well. A little. That\'s just the right amount, I think.',
    ]) });

    // ================= E — stockroom =================
    P(m, 'shelf', 8, 5, { w: 3, dx: -8 }); m.solid(8, 5, 3, 1);
    sayc(m, 8, 5, 'Stockroom shelves. Boxes labeled "XMAS," "XMAS 2," "XMAS (DO NOT OPEN UNTIL XMAS)," and one labeled "STEVE."', { w: 3 });
    P(m, 'shelf', 9, 8, { w: 3, dx: -8 }); m.solid(9, 8, 3, 1);
    sayc(m, 9, 8, 'A box of Galleria-branded snow globes. Inside each one, a tiny Galleria, with tiny snow, and a tiny sign that says STORE CLOSING.', { w: 3 });
    for (const [x, y] of [[2, 6], [2, 8], [3, 8], [9, 10], [10, 10], [12, 10], [12, 11]]) P(m, 'crate', x, y, {});
    sayc(m, 9, 10, 'A box labeled "MANNEQUIN PARTS (LEFT)." Next to it, a box labeled "MANNEQUIN PARTS (RIGHT)." They have been kept apart for a reason.', { w: 2 });
    P(m, 'pallets', 4, 11, {}); P(m, 'barrel', 13, 7, {}); P(m, 'ladder', 11, 4, {});
    m.npc('bonus_mall_stockmouse', 10, 6, { critter: 'mouse', wander: 2, talk: say(null,
      'A stockroom mouse. It has built a home inside a box of Galleria snow globes. Every morning it shakes one. Every morning it snows on it. It seems happy.') });
    m.present(3, 10, 'tiny_skates', 'bonus.mall.present_skates');
    m.present(12, 6, 'energy', 'bonus.mall.present_stock');

    // ---------------- wild things
    m.spawns([{ x: 2, y: 28, w: 13, h: 4 }], [['bonus_mall_walker', 3], ['bonus_mall_mannequin', 2]], 2);
    m.spawns([{ x: 8, y: 16, w: 20, h: 4 }], [['bonus_mall_teen', 2], ['bonus_mall_balloon', 2], ['bonus_mall_walker', 1]], 3);
    m.spawns([{ x: 25, y: 28, w: 8, h: 5 }, { x: 41, y: 28, w: 5, h: 5 }], [['bonus_mall_mannequin', 2], ['bonus_mall_balloon', 2], ['bonus_mall_sample', 1]], 3);
    m.spawns([{ x: 19, y: 7, w: 12, h: 3 }], [['bonus_mall_balloon', 2], ['bonus_mall_walker', 2]], 2);

    // ---- polish wave 2: top of the Long Escalator + Kip's end of the East Landing
    rug(m, 39, 10, 4, 1, '#5a5a7a');
    D(m, 'flowerpot', 46, 7); D(m, 'balloons', 36, 8, { colors: ['#f2d24a', '#4a7ae8'] });
    P(m, 'crate', 46, 30, {});
    sayc(m, 46, 30, 'A crate stenciled "KIP — PERSONAL EFFECTS." Underneath, in marker: "DO NOT ESCALATE."');
    D(m, 'flowerpot', 42, 33); P(m, 'lamp', 44, 29, {});

    m.onEnter(function* (g) {
      if (!g.flag('bonus.mall.wingSeen')) {
        g.set('bonus.mall.wingSeen');
        yield g.say(null, ['The East Wing. Four escalators climb and fall across a dark atrium, humming, carrying nobody anywhere.',
          'A placard: "ESCALATOR DIRECTIONS CHANGE BY TIME OF DAY TO OPTIMIZE CUSTOMER FLOW." The panel controlling the time of day is right there.']);
        yield* chime(g, 'hazel', 'Okay. Okay okay okay. Up. We need to go up. Why is going up a puzzle. Trees are just up. Trees are honest.');
        yield g.toast('★ Ride the East Wing escalators up to Concourse 2. (Try the schedule panel.)');
      }
    });
  },
});

// ===================================================================== MAP 3 — CONCOURSE 2 (upper)
let lap = null;    // runtime-only: { t0, cp }
const LAP_LIMIT = 18;
const KIOSK = [
  'Hey! Hey. Quick question. Do you have hands? Okay. Doesn\'t matter. Come here. Let me see your hands. This is SoftGlide. It\'s a hand cream from the Dead Sea.',
  'You\'re coming back! People don\'t come back! Okay. Okay. Forget the cream. I can see you\'re a phone person. Do you have a phone? Is it in a case? Is the case GOOD enough?',
  'Third time! You know what that means? Nothing. It means nothing. But between us — this mop. The WonderMop. It mops. Then it mops AGAIN. On the way back.',
  'Okay, I\'m going to be real with you. I don\'t own the kiosk. I rent the kiosk. From a man named Lyle. He comes by on the first of the month in a windbreaker and calls it "the unit." Lyle says he lives in Phoenix. Nobody has checked.',
  'You know what I really sell? Hope. In a little jar. It\'s also the hand cream. It\'s the same jar. But the hope is in there.',
  'I used to have a store. A whole store. "Brent\'s." Just Brent\'s. People asked "Brent\'s what?" and I\'d say "Exactly." That was the pitch. That was the whole pitch.',
  'Do you ever think a kiosk is just a store that lost its walls? I think about it a lot. I think the walls are out there. Doing fine. Without me.',
  'Okay. Here. Take a free sample. Please. It\'s the cream. Just — just put it on. Tell me it\'s nice. You don\'t have to mean it.',
  'You came back again. Nobody comes back nine times. I don\'t have a pitch for nine. I never needed one. ...Do you want to just stand here for a minute? That\'s free.',
  'This is the best day I\'ve had at the kiosk. I\'m not even going to pitch you. I\'m just going to say: hey. Good to see you. Hey.',
];
function* kiosk(g) {
  const n = g.flag('bonus.mall.kiosk') || 0;
  g.state.set('bonus.mall.kiosk', n + 1);
  const i = Math.min(n, KIOSK.length - 1);
  yield g.say('Brent (Kiosk)', KIOSK[i]);
  if (i === 7 && !g.flag('bonus.mall.kioskGift')) {
    const ok = yield g.give('shell_polish');
    if (ok) {
      g.set('bonus.mall.kioskGift');
      yield g.say('Brent (Kiosk)', 'That\'s not the cream. That\'s shell polish. I don\'t know why I have it. I think I ordered it for exactly this moment. I think I knew.');
      yield* chime(g, 'spike', 'He closed the sale by refusing to make it. That\'s showmanship. I once won a ribbon by refusing to look at the judge.');
    }
  }
  if (i === KIOSK.length - 1 && done(g.state)) yield g.say('Brent (Kiosk)', 'Santa bought a jar of SoftGlide. Said his hands get dry from all the waving. I cried a little. In a business way.');
}
// Dolores + gang
function* striders(g) {
  if (g.flag('bonus.mall.walkers')) {
    yield g.say('Dolores', g.random(['Corridor\'s yours. Earned it. Don\'t walk on the left before 10. That\'s still ours. That will always be ours.',
      'Arms! Pump the arms! There. Better. You walk like a turtle. That\'s not an insult. I\'ve seen turtles really go.']));
    return;
  }
  if (!g.flag('bonus.mall.metDoris')) {
    g.set('bonus.mall.metDoris');
    yield g.say('Dolores', ['Halt. That\'s a walking term. You\'re on Strider turf. This corridor leads to Seasonal Storage, and Seasonal Storage is where Frank eats lunch.',
      'Frank is Santa. Frank has had a hard year. Frank has had thirty-one hard years. The Striders protect his lunch.',
      'You want past, you prove yourself. One lap. West end and back. You touch the Cinnabunny sign, you come back here before I finish my cool-down. No running.',
      '..."No running" means don\'t let me catch you running. Brisk walking is anything you can get away with.']);
  }
  const r = yield g.ask('Dolores', 'So. Lap, or do we do this the other way? Brisk confrontation.', ['Walk a lap', 'Brisk confrontation', 'Not yet']);
  if (r === 0) {
    lap = { t0: Date.now(), cp: false };
    yield g.say('Dolores', `Touch the Cinnabunny sign at the west end and come back. You have until I finish stretching. That\'s ${LAP_LIMIT} seconds. Go. GO. Why are you still listening. GO.`);
    yield g.toast(`★ Lap! Touch the Cinnabunny sign (west end) and return to Dolores. ${LAP_LIMIT} seconds.`);
  } else if (r === 1) {
    yield g.say('Dolores', 'Striders. Formation.');
    const res = yield g.battle('bonus_mall_gang', { canRun: false });
    if (res === 'win') yield* walkersBeaten(g, 'fight');
  } else {
    yield g.say('Dolores', 'Then step aside. You\'re in the passing lane. Everywhere is the passing lane.');
  }
}
function* walkersBeaten(g, how) {
  lap = null;
  g.set('bonus.mall.walkers');
  if (how === 'lap') yield g.say('Dolores', ['...Huh. Well. Well well. You walked it. I saw you hustling there on the turn. I\'m not going to say anything about that.',
    'Striders! Make a hole. These ones can walk.']);
  else yield g.say('Dolores', ['Alright. Alright. You\'ve got heart. You\'ve got short legs, but you\'ve got heart.', 'Striders! Make a hole.']);
  yield g.say(null, 'The Bellwether Striders stepped aside in perfect formation, swinging their arms with real purpose.');
  yield g.say('Dolores', 'Go on. Seasonal Storage is at the end. Knock first. Be nice to Frank. ...Frank\'s going to want to fight you. It\'s a whole thing. It\'s good for him.');
  yield g.toast('★ ' + 'Visit Santa\'s Village (Seasonal Storage) at the east end of Concourse 2.');
}

defineMap('bonus_mall_upper', {
  name: 'Galleria — Concourse 2', w: 54, h: 24, music: 'mall', ground: T.VOID,
  build(m) {
    m.fill(T.VOID);
    band(m, 1, 2, 52, 'wallpaper', [46, 47], [[1, 5, '#ecc890'], [6, 10, '#8ad0b0'], [11, 20, '#8a7ac0'], [21, 26, '#e07a70'], [27, 34, '#d8c8a8'], [39, 45, '#b0c8e0'], [48, 52, '#e0c8a8']]);
    m.rect(T.TILE, 1, 4, 52, 14);
    m.rect(T.CARPET, 1, 11, 52, 4);     // the walking lane
    // bottom: overlook down to the court (VOID drop), railing
    for (let x = 5; x < 53; x += 2) P(m, 'fence', x, 18, { w: 2, dx: -8, color: '#c8c8d8', solid: false });
    // arrival from the wing escalator (bottom-left)
    m.rect(T.CROSSWALK, 3, 18, 2, 3);
    P(m, 'escalator', 3, 20, { h: 3, dx: 8, solid: false });
    m.solid(3, 21, 2, 1);
    m.warp(3, 19, 2, 2, 'bonus_mall_wing', 'fromUpper');
    m.spawn('fromWing', 3, 16, 'up');
    m.start(3, 16, 'up');
    signc(m, 5, 17, 'ESCALATOR ↓ EAST WING. "THANK YOU FOR VISITING CONCOURSE 2. COME BACK. PLEASE. ANYONE."');
    // Santa door (top, east)
    m.rect(T.CARPET, 46, 2, 2, 2);
    PA(m, ['door_in'], 46, 3, { color: '#c83a3a', dx: 8 });
    const sd = m.warp(46, 2, 2, 1, 'bonus_mall_santa', 'entrance');
    sd.when = s => s.flag('bonus.mall.walkers');
    sd.blocked = function* (g) { yield g.say(null, 'The Striders are in the way. You never actually got here. You\'re not sure how you\'re standing at this door. Let\'s say you aren\'t.'); };
    m.spawn('fromSanta', 46, 5, 'down');
    signc(m, 45, 3, 'SANTA\'S VILLAGE — SEASONAL STORAGE — "SANTA IS FEEDING HIS REINDEER! (HE IS EATING A SANDWICH.) BACK SOON!"');

    // ---- storefronts (west -> east)
    signc(m, 2, 5, 'CINNABUNNY. The heavenly smell of cinnamon still hangs here. There have been no buns since 2016. It is a smell ghost.');
    m.check(1, 5, say(null, 'The Cinnabunny sign. The bunny mascot winks. The Striders high-five its paw every lap for luck and have worn it down to a smooth beige nub. The bunny keeps winking through the pain.'));
    m.trigger(1, 4, 3, 14, function* (g) {
      if (!lap || lap.cp) return;
      lap.cp = true;
      const el = (Date.now() - lap.t0) / 1000;
      yield g.toast(`★ Touched the Cinnabunny! ${Math.max(0, LAP_LIMIT - el).toFixed(1)}s left. Back to Dolores!`);
    });
    // pet store (closed) with one fish
    P(m, 'window', 7, 3, { curtain: '#5a9a7a' }); P(m, 'window', 10, 3, { curtain: '#5a9a7a' });
    PA(m, ['counter'], 7, 6, { w: 4, dx: -8, color: '#5a9ac8', goods: false }); m.solid(7, 5, 4, 2);
    m.check(7, 6, say(null, ['PETS & MORE (MOSTLY MORE). Behind the counter: rows of empty tanks. In the last tank, a single goldfish.',
      'A sticky note on the glass: "THIS IS BARTHOLOMEW. BARTHOLOMEW IS FED BY CLINT FROM SECURITY. BARTHOLOMEW IS DOING GREAT." Bartholomew is doing great.']), { w: 4 });
    // arcade
    m.rect(T.CARPET, 12, 4, 9, 6);
    for (const x of [13, 15, 17, 19]) PS(m, ['arcade', 'vending'], x, 5, { color: ['#e84a52', '#3a8ac8', '#5ac87a', '#f2c43a'][(x - 13) / 2] });
    m.check(13, 5, say(null, 'FUN DIMENSION ARCADE: "SKEE-BALL DELUXE." The ramp is missing. The prize counter offers one (1) plastic spider ring, for 40,000 tickets.'));
    m.check(15, 5, say(null, '"GALAXY DEFENDER II." The high score is "GNE — 9,999,990." Gene from the corn dog stand. Of course it\'s Gene.'));
    m.check(17, 5, say(null, 'A claw machine. Inside: one stuffed duck, wedged in the corner since 2003. It has seen many claws. It does not fear the claw.'));
    m.check(19, 5, say(null, 'DANCE MACHINE. A sign: "OUT OF ORDER." Under it, a second sign, in a mall walker\'s handwriting: "STILL GOOD FOR CARDIO."'));
    m.present(20, 8, 'lucky_dice', 'bonus.mall.present_arcade');
    m.npc('bonus_mall_arcadekid', 16, 8, { look: LOOKS.kid, dir: 'up', talk: rot('Kid', 'kid', [
      'Shh. I\'m going for the duck. I\'ve been going for the duck since I was six. I\'m nine now. Three years. The duck knows me.',
      'My mom used to work at the RadioShed. Now she works at the airport. She says it\'s the same job, but the cords are longer and everybody\'s leaving.',
      g => g.flag('bonus.golf.retainer') ? 'You found it?? It was at MINI GOLF? I\'ve never been to mini golf. ...Don\'t tell Mom that part either.' : 'Also I lost my retainer. It had a dinosaur sticker on it. Mom\'s going to be SO calm about it. That\'s the scary part.',
      g => done(g.state) ? 'Santa came through and said I\'m on the Nice list. I said "In JULY?" and he said "Especially in July." That\'s pretty cool of him.' : 'Santa sometimes comes out and plays Galaxy Defender with me. He\'s bad at it. He\'s SO bad at it. It\'s the best.',
    ]) });
    // radio shed (one clerk)
    counter(m, 23, 6, 3, null, { color: '#5a5a7a' });
    (m.npc('bonus_mall_phil', 24, 5, { look: { skin: 'a', hair: '#6a5040', shirt: '#c83a3a', pants: '#2a2a3a', accent: '#f6f0e2', accentStyle: 'badge' }, dir: 'down', talk: rot('Orville (RadioShed)', 'phil', [
      'Welcome to RadioShed. Today is our last day. It has been our last day for eleven years. Corporate forgot to close us. I didn\'t remind them.',
      'Can I interest you in a cord? We have every cord. We have cords for things that don\'t exist anymore. We have a cord for a thing that never existed. Nobody knows what it\'s for.',
      'I sold Professor Plumb a box of resistors last week. Said she was building a phone for talking to dirt. I said "Cool." She said "It\'s not cool, it\'s urgent." I liked her.',
      'See the bowl of batteries? "PROBABLY FINE." That\'s our whole quality policy now. Take one. Take two. They\'re probably fine.',
      g => done(g.state) ? 'Santa bought batteries. Double A. Forty-eight of them. He didn\'t say what for. He didn\'t have to. It\'s Santa.' : 'If you\'re going to see Santa, he likes when you ask him about his year. Nobody asks Santa about his year.',
    ]) })).y -= 4;
    // talking across the counter reaches Orville
    m.check(23, 6, function* (g) {
      const n = g.npc('bonus_mall_phil');
      if (n.exists && n.actor.talk) yield* n.actor.talk(g);
      else yield g.say(null, 'The counter has a bowl of loose batteries labeled "PROBABLY FINE."');
    }, { w: 3 });
    // Brent's kiosk in the middle of the lane
    counter(m, 29, 9, 2, kiosk, { color: '#3ab8a8' });
    m.npc('bonus_mall_brent', 30, 11, { look: LOOKS.kiosk, dir: 'down', talk: kiosk });
    // structural pillar (x 36..38, rows 4..9) = west wall of the Santa lobby (x 39..52, rows 4..8)
    m.rect(T.BRICK, 36, 4, 3, 5); m.solid(36, 4, 3, 6);
    if (has('wallface')) m.prop('wallface', 36, 9, { w: 3, style: 'wallpaper', color: '#d8c8a8', dx: -8, solid: false });
    m.check(36, 9, say(null, 'A pillar wrapped in a faded poster: "SPIRIT OF THE SEASON — NOW OPEN!" It popped up in 2013. Nobody has ever found the store. The poster is all that\'s left. The poster is the store now.'), { w: 3 });
    // the Striders' velvet rope closes the lobby until they're beaten (horizontal, so it seals the row)
    const gated = s => !s.flag('bonus.mall.walkers');
    for (let x = 39; x <= 51; x += 2) m.prop('fence', x, 9, { w: 2, dx: -8, color: '#b8283c', when: gated });
    m.check(39, 9, say(null, 'A velvet rope. A laminated sign hangs from it: "SEASONAL STORAGE — STRIDERS ONLY — NO EXCEPTIONS (EXCEPT FRANK)."'), { w: 14, when: gated });
    // the Striders: a V, like geese, pointed at Seasonal Storage
    const gang = [['bonus_mall_doris', 44, 10, LOOKS.mallwalker, 'Dolores'], ['bonus_mall_strider1', 43, 11, LOOKS.mallwalker2, 'Strider Opal'],
      ['bonus_mall_strider2', 45, 11, LOOKS.mallwalker3, 'Strider Vern'], ['bonus_mall_strider3', 42, 12, LOOKS.mallwalker2, 'Strider Inez'],
      ['bonus_mall_strider4', 46, 12, LOOKS.mallwalker, 'Strider Winifred']];
    const lines = {
      'Strider Opal': ['We walk in a V so the leader takes the headwind. There is no wind in a mall. Dolores takes it anyway. On principle.', 'Talk to Dolores. Dolores does the talking. I do the walking. Vern does the knee noises.'],
      'Strider Vern': ['Forty laps a day for thirty years. I had my pedometer professionally appraised. The man got very quiet and asked if I was okay.', 'I\'m the only man in the Striders. I was voted "Best Calves" eleven years running. There was no vote. Dolores just said it.'],
      'Strider Inez': ['Hydrate or die-drate. That\'s what we say. We say it a lot. It doesn\'t make sense. It\'s too late to stop.', 'I used to be an Olympic speed walker. Alternate. I was the alternate. I never walked. I\'m walking now, though.'],
      'Strider Winifred': ['I\'m the back of the V. The back of the V does the most work. Nobody thanks the back of the V. Geese know. Geese thank each other.', 'Pedometer says 31,000 steps today. It\'s 11 a.m. I\'m not bragging. I\'m warning you.'],
    };
    for (const [id, x, y, lk, nm] of gang) {
      m.npc(id, x, y, { look: lk, dir: 'left', when: gated,
        talk: nm === 'Dolores' ? striders : function* (g) { yield g.say(nm, g.random(lines[nm])); if (!g.flag('bonus.mall.walkers')) yield g.say(nm, '...Dolores is in charge. Talk to Dolores. She\'s the point of the V.'); } });
    }
    // after: stretching by the benches
    const after = [['bonus_mall_doris_b', 41, 14, LOOKS.mallwalker, 'Dolores'], ['bonus_mall_strider1_b', 44, 14, LOOKS.mallwalker2, 'Strider Opal'],
      ['bonus_mall_strider2_b', 47, 14, LOOKS.mallwalker3, 'Strider Vern']];
    for (const [id, x, y, lk, nm] of after) {
      m.npc(id, x, y, { look: lk, dir: 'down', when: s => s.flag('bonus.mall.walkers'),
        talk: nm === 'Dolores' ? striders : function* (g) { yield g.say(nm, done(g.state) ? 'You fought Frank? And he\'s HAPPY? Dolores, they made Frank happy. Dolores is crying. Dolores says she isn\'t.' : g.random(lines[nm])); } });
    }
    // finish line just west of the V
    m.trigger(38, 10, 3, 5, function* (g) {
      if (!lap || !lap.cp || g.flag('bonus.mall.walkers')) return;
      const el = (Date.now() - lap.t0) / 1000;
      if (el <= LAP_LIMIT) { yield g.say('Dolores', `Time! ${el.toFixed(1)} seconds.`); yield* walkersBeaten(g, 'lap'); }
      else {
        lap = null;
        yield g.say('Dolores', [`${el.toFixed(1)} seconds. I finished stretching ${(el - LAP_LIMIT).toFixed(1)} seconds ago. I did a second stretch, just to have something to do.`,
          'Talk to me when you want to try again. Pump the arms. Arms are half of walking. The other half is wanting it.']);
      }
    });
    // east end of the concourse (open before the fight): phone, benches, holiday pine
    m.phone(39, 16);
    sayc(m, 40, 16, 'A pay phone. Someone has scratched "CALL YOUR MOTHER" into the metal. Shelly feels this was written for her specifically.');
    m.bench(42, 16);
    m.bench(45, 16);
    P(m, 'pine', 50, 16, { leaf: 'pine' }); m.solid(50, 16, 1, 1);
    P(m, 'stringlights', 49, 15, { w: 3, dx: -8, dy: -22, solid: false, colors: ['#e84a52', '#4ac87a', '#f2d24a', '#4a7ae8'] });
    P(m, 'stringlights', 49, 16, { w: 3, dx: -8, dy: -8, solid: false, colors: ['#f2d24a', '#e84a52', '#4a7ae8', '#4ac87a'] });
    sayc(m, 50, 16, 'A holiday pine, fully lit. In July. A tag: "DO NOT UNPLUG — FRANK." Under it, a second tag: "WE KNOW, FRANK. — MGMT."');
    P(m, 'planter', 48, 17, {}); P(m, 'planter', 52, 17, {});
    // the lobby (behind the rope): Santa door, Sharper Idea, Things Engraved
    m.present(52, 8, 'friendship_bracelet', 'bonus.mall.present_upper');
    m.npc('bonus_mall_elf_npc', 47, 7, { look: { skin: 'b', hair: '#c83a3a', hairStyle: 'long', shirt: '#3a9a4a', pants: '#c83a3a', hat: 'beanie', hatColor: '#3a9a4a' }, dir: 'down',
      when: gated,
      talk: say('Tamsin (Elf)', 'Hi. I\'m Santa\'s elf. Seasonal. It\'s not the season. They still pay me, so I still come. I don\'t ask questions. Neither should you. ...How did you even get over here?') });

    // wild things on the west half only (the race lane gets busy otherwise)
    m.spawns([{ x: 8, y: 11, w: 20, h: 6 }], [['bonus_mall_walker', 3], ['bonus_mall_balloon', 2], ['bonus_mall_teen', 2], ['bonus_mall_mannequin', 1]], 3);


    // ================= DENSITY PASS (upper) =================
    // Cinnabunny
    counter(m, 3, 6, 3, null, { color: '#e8c890', goods: false });
    D(m, 'stove', 4, 4);
    m.npc('bonus_mall_cinnarat', 6, 8, { enemyArt: 'rat', dir: 'left', wander: 1, talk: say(null,
      'A rat is sniffing at the Cinnabunny counter. It has been doing this every day since 2016. Hope is a rat thing too.') });
    // pet store tanks + Bartholomew
    m.solid(7, 4, 4, 1);
    P(m, 'shelf', 7, 4, { w: 2, dx: -8, goods: false });
    m.npc('bonus_mall_gordon', 9, 5, { critter: 'goldfish', dir: 'left' });
    // arcade lights + prize counter
    P(m, 'stringlights', 12, 3, { w: 8, dx: -8, dy: -10, solid: false });
    counter(m, 12, 8, 2, say(null, 'FUN DIMENSION PRIZE COUNTER. Available prizes: one plastic spider ring (40,000 tickets), one finger trap (80,000), and "THE BIG BEAR" (sold, 1999, to Gene).'), { color: '#8a7ac0' });
    // RadioShed shelves + TV
    P(m, 'shelf', 22, 4, { w: 2, dx: -8, seed: 61 }); P(m, 'shelf', 25, 4, { w: 2, dx: -8, seed: 67 });
    P(m, 'tv', 26, 7, {});
    sayc(m, 26, 7, 'A display TV showing the RadioShed logo as a screensaver. It has been on so long the logo is burned into the glass. Orville counts this as advertising.');
    // closed shoe store between RadioShed and the kiosk
    P(m, 'shelf', 29, 4, { w: 2, dx: -8, goods: false });
    P(m, 'window', 29, 3, { curtain: '#a89878' }); P(m, 'window', 32, 3, { curtain: '#a89878' });
    PA(m, ['counter'], 28, 6, { w: 6, dx: -8, color: '#b89870', goods: false }); m.solid(28, 4, 6, 3);
    m.check(28, 6, say(null, 'SOLE PROPRIETOR — SHOES. CLOSED. Behind the counter, a single shoe remains on display: size 13, left. It has been waiting for a left foot for nine years. It will wait as long as it takes.'), { w: 6 });
    // lane furniture along the railing
    // runway furniture along the railing: planter + bench pairs, bins, lamps with pools of light
    for (const [px, bx] of [[10, 12], [20, 22], [30, 32]]) { P(m, 'planter', px, 17, {}); P(m, 'bench', bx, 17, {}); }
    sayc(m, 12, 17, 'A bench facing the railing, overlooking the Grand Court. From here you can see the fountain, the food court, and Clint, who waves. Clint waves at everyone. Clint is great.');
    P(m, 'bin', 14, 17, {}); P(m, 'bin', 34, 17, {});
    for (const x of [8, 18, 28]) { P(m, 'lamp', x, 10, { lit: true }); m.light(x, 12, 46, '#ffe2a8'); }
    m.light(40, 12, 46, '#ffe2a8'); m.light(50, 14, 40, '#ffd8c0');
    // FOREVER 41 sidewalk sale, right on the runway
    P(m, 'clothesrack', 16, 16, { w: 2, dx: -8, colors: ['#e84a52', '#f4eee0', '#3a8a8a', '#f2c43a'] });
    PS(m, ['mannequin'], 24, 16, { color: '#e84a52' }); PS(m, ['mannequin'], 26, 16, { color: '#4a7ae8' });
    sayc(m, 16, 16, 'FOREVER 41 — SIDEWALK SALE. A rack of tracksuits in Strider colors. The tags say "AS SEEN ON CONCOURSE 2." The Striders get a discount. The Striders ARE the discount.', { w: 2 });
    sayc(m, 24, 16, 'A mannequin in a red tracksuit, posed mid-stride. A sticky note on its back: "LAP 1 OF ∞."');
    sayc(m, 26, 16, 'A mannequin in a blue tracksuit, arms pumping. Its pedometer reads zero. It does not let that stop it.');
    m.npc('bonus_mall_railsparrow', 22, 16, { critter: 'sparrow', wander: 2, talk: say(null,
      'A sparrow on the railing, looking down at the Grand Court like a tiny security guard. It reports to Clint. Clint doesn\'t know.') });
    folk(m, 'bonus_mall_couple1', 26, 9, 'Henrietta', { look: { skin: 'a', hair: '#c8a080', hairStyle: 'bun', shirt: '#e86a4a', pants: '#3a3a5a' }, dir: 'right' }, [
      'Leonard and I come up here for our anniversary every year. We had our first date at the Fun Dimension. He won me a spider ring. Forty thousand tickets. It took him a year.',
      'We\'re just watching Brent. Brent is the best show in town. Don\'t tell him. If he knew we were watching he\'d pitch us the mop.',
    ]);
    folk(m, 'bonus_mall_couple2', 27, 10, 'Leonard', { look: { skin: 'a', hair: '#9a9a9a', hairStyle: 'bald', shirt: '#4a6ab8', pants: '#c8b890' }, dir: 'left' }, [
      'I still have the ticket stub from 1981. Henrietta doesn\'t know. Don\'t tell her. She\'d cry and then I\'d cry and then Brent would come over.',
      'Forty laps a day, those Striders. I did one once. Dolores said I had "a beautiful stride for a man who sits down that much."',
    ]);
    m.npc('bonus_mall_muffin', 50, 12, { critter: 'cat', dir: 'left', wander: 2, talk: function* (g) {
      yield g.say(null, 'A gray cat with a RadioShed name badge: "MUFFIN — CORD SPECIALIST." It sniffs Shelly, decides she is not a cord, and leaves.');
      yield* chime(g, 'pip', 'A cat with a job. That\'s the dream, Shelly. That\'s the dream right there.');
    } });
    // the Sharper Idea (east), Things Engraved counter
    P(m, 'sofa', 42, 4, { color: '#3a3a4a' }); P(m, 'sofa', 44, 4, { color: '#3a3a4a' });
    sayc(m, 42, 5, 'THE SHARPER IDEA. Display massage chairs: "DO NOT SIT." Someone has sat. The seat is still warm. It\'s always warm. Nobody knows who.', { w: 3 });
    D(m, 'flowerpot', 45, 6); D(m, 'plant', 52, 6); D(m, 'plant', 52, 12);
    counter(m, 49, 6, 3, say(null, 'THINGS ENGRAVED. Closed. Through the glass, a single sample bracelet engraved: "BEST FRIENDS FOREVER (OR UNTIL CLOSING)."'), { color: '#c8a070' });
    D(m, 'balloons', 52, 11, { colors: ['#f2d24a', '#e84a52'] });
    folk(m, 'bonus_mall_upperwalker', 20, 12, 'Strider (Lapping)', { look: LOOKS.mallwalker3, wander: 6 }, [
      'Can\'t talk. Lap thirty-one. Dolores is counting. Dolores is always counting.',
      'Passing on your left. ...And again. That was a lap. You have just been lapped by a woman with two titanium hips and a fanny pack full of almonds.',
    ]);
    // ---- polish wave 2: the lobby's east corner + the lane's east end
    D(m, 'flowerpot', 48, 4);
    PS(m, ['vending'], 52, 4, { color: '#c83a3a' });
    m.check(52, 4, say(null, 'HOT COCOA (SEASONAL). It\'s July, so somebody has filled it with iced tea. The cup still says "CAUTION: HOT." The cup is lying, and it knows it.'));
    sayc(m, 52, 11, 'Two balloons tied to a potted plant: "HAPPY RETIREMENT, GLORIA!" Gloria retired in 2018. The balloons did not. The balloons will never retire.');
    m.onEnter(function* (g) {
      lap = null;
      if (!g.flag('bonus.mall.upperSeen')) {
        g.set('bonus.mall.upperSeen');
        yield g.say(null, 'Concourse 2. Skylights. The soft rock is louder up here. Down the hall, a group of elderly people in matching tracksuits are standing in a V formation, stretching, watching you.');
        yield* chime(g, 'spike', 'They\'re stretching at us. That\'s a threat. I once watched a Pomeranian stretch like that before a final. I still have the dreams.');
        yield g.toast('★ ' + 'Get past the mall-walker gang at the east end of Concourse 2.');
      }
    });
  },
});

// ===================================================================== MAP 4 — SANTA'S VILLAGE
function* santa(g) {
  if (g.flag('bonus.mall.done')) {
    yield g.say('Mall Santa', g.random([
      'Ho ho. Come back any time. I\'m here all year. That\'s not a joke. It\'s a lease.',
      'How\'s the bell? Ringing? Good. It rings when something nice is about to happen. It rang all through 1999. Weird year.',
      'You know, kids ask me for things, and most of the time I can\'t get them. But I always ask them how their year was. That part I can do.',
      'Ho ho. Tell your Mom hi. Yes, I know about your Mom. I know about everybody\'s Mom. It\'s the job.',
    ]));
    return;
  }
  if (!g.flag('bonus.mall.metSanta')) {
    g.set('bonus.mall.metSanta');
    yield g.say('Mall Santa', ['Ho ho... oh! Oh, goodness. Visitors. Hang on. Let me put the sandwich down. It\'s egg salad. I apologize for the egg salad.',
      'Welcome to Santa\'s Village. It\'s July, in here. It\'s always July, in here. I\'m Frank. I\'m Santa. Off-season, I\'m mostly Frank.',
      'Thirty-one years at the Galleria. I\'ve had ninety thousand kids on this knee. Then the kids stopped coming. Then the stores stopped. Then it was just me and the reindeer. The reindeer are plywood.']);
    yield* chime(g, 'pip', 'Ninety thousand kids. That\'s a market, Frank. You had a MARKET. ...Sorry. I\'m sorry. That\'s just how I process grief.');
    yield* chime(g, 'quack', 'Did any of them come back? When they grew up?');
    if (g.inParty('quack')) yield g.say('Mall Santa', 'Some. Barnaby comes back. Barnaby is at Customer Service. Every day. He\'s a good kid. He\'s 34.');
  }
  const r = yield g.ask('Mall Santa', 'Well. You made it past Dolores, so I owe you the Annual Assessment of Niceness. It\'s a tradition. It\'s a friendly scrap. Are you ready?',
    ['Ask how his year was', 'Ready', 'Not yet']);
  if (r === 2) { yield g.say('Mall Santa', 'Ho ho. Take your time. Have a corn dog. Tell Gene Frank sent you. He won\'t give you a discount. He\'ll just know.'); return; }
  if (r === 0) {
    yield g.say('Mall Santa', ['...How was my year?',
      '...Nobody\'s asked me that in a while. It was okay. Quiet. Dolores checks on me. Gene brings corn dogs. Tamsin plays her music for the reindeer.',
      'Honestly? It\'s been a little lonely. But you asked. And now it\'s better. Ho ho. Look at that. You can do it too, you know. It works on anybody.']);
    g.set('bonus.mall.askedSanta');
    yield* chime(g, 'shelly', '...It\'s good to be asked.');
    if (!g.inParty('shelly')) yield g.say(null, 'Shelly nodded slowly. It\'s good to be asked.');
    yield g.say('Mall Santa', 'Alright. Alright! I\'m all fired up now. Let\'s do the Assessment. Tamsin! Clock in!');
  }
  yield g.music('boss');
  const res = yield g.battle('bonus_mall_santa', { canLose: true, canRun: false });
  if (res !== 'win') {
    yield g.say('Mall Santa', 'Ho ho! Easy now. Sit, sit. Have a candy cane. It\'s from 2019. That\'s vintage. Come back when you\'re rested. I\'ll be here. I\'m always here.');
    g.heal();
    return;
  }
  yield g.say('Mall Santa', ['Ho ho ho! HO! Oh, that\'s the best I\'ve felt in years. My back. My back is ruined. Worth it.',
    'Okay. Okay. The Assessment is complete. You are, all of you, officially Nice. It\'s in the book. Look. Hazel\'s even got a little star.']);
  yield* chime(g, 'hazel', g.has('steven') ? 'I got a STAR? Steven, did you hear that? We got a star. Steven also has a star? Steven has a star. Okay. Okay, this is the best day.' : 'I got a STAR? I\'m telling Steven. He\'s a tree now, but he listens. Okay. Okay, this is the best day.');
  yield g.say('Mall Santa', 'Here. I want you to have this. My bell. From the sleigh. Well — the plywood sleigh. It rings softly when something nice is about to happen. I think you\'re going to need it more than me.');
  if (!g.flag('bonus.mall.reward')) {
    const ok = yield g.give('bonus_mall_charm');
    if (ok) g.set('bonus.mall.reward');
    else yield g.say('Mall Santa', 'Your bag\'s full! Ho ho. Make some room and come back. The bell will wait. Bells are patient.');
  }
  if (g.flag('bonus.mall.reward')) {
    g.set('bonus.mall.done');
    yield g.say('Mall Santa', 'Now. If you\'ll excuse me. That was my whole lunch break. I\'m going to go down and sit in the massage chair. Don\'t tell Dolores.');
    yield g.toast('★ ' + 'The Galleria is at peace. Santa is on his lunch break.');
  }
}

defineMap('bonus_mall_santa', {
  name: 'Santa\'s Village (Seasonal Storage)', w: 24, h: 18, music: 'mall', ground: T.VOID,
  build(m) {
    m.fill(T.VOID);
    band(m, 1, 1, 22, 'wallpaper');
    m.rect(T.CARPET, 1, 3, 22, 13);
    m.rect(T.CARPET, 11, 16, 2, 1);
    m.warp(11, 16, 2, 1, 'bonus_mall_upper', 'fromSanta');
    m.spawn('entrance', 11, 14, 'up');
    m.start(11, 14, 'up');
    // snow square (a white bedsheet) under the throne
    rug(m, 5, 5, 14, 8, '#f2f4fa');
    rug(m, 11, 13, 2, 2, '#c83a3a');
    // throne + santa
    PS(m, ['throne', 'sofa'], 12, 5, { color: '#c8283c' });
    sayc(m, 11, 5, 'Santa\'s throne. Gold paint over plywood over a dentist\'s chair from 1979. It reclines. Santa does not let anyone see it recline.');
    sayc(m, 13, 5, 'Santa\'s throne. A small brass plaque: "IN THIS CHAIR, 90,000 WISHES." Under it, scratched in: "+ 1 PONY (NOT DELIVERED)."');
    m.npc('bonus_mall_frank', 12, 6, { look: LOOKS.santa, dir: 'down', talk: santa });
    m.npc('bonus_mall_mackenzie', 15, 7, { look: { skin: 'b', hair: '#c83a3a', hairStyle: 'long', shirt: '#3a9a4a', pants: '#c83a3a', hat: 'beanie', hatColor: '#3a9a4a' }, dir: 'left',
      talk: function* (g) {
        if (!g.flag('bonus.mall.metMack')) {
          g.set('bonus.mall.metMack');
          yield g.say('Tamsin (Elf)', ['You got past Dolores? Okay. Wow. Okay. He\'s going to want to do the Assessment of Niceness.',
            'It\'s a fight. A friendly fight. He does it with everybody who makes it back here. He hasn\'t done one in four years. He\'s going to be SO excited.']);
          return;
        }
        yield g.say('Tamsin (Elf)', done(g.state)
          ? 'He gave you the bell? He\'s never given anybody the bell. He gave me a candy cane once. It was the best day of my seasonal employment.'
          : g.random(['Santa\'s on lunch. Santa\'s always on lunch in July. It\'s a long lunch. It\'s a lunch that lasts until November.',
            'The plywood reindeer are named after the Striders. That\'s Dolores. That\'s Opal. That\'s Vern. Vern is a man. Vern is fine with it.']));
      } });
    // the plywood reindeer
    for (const [x, y, nm, flip] of [[5, 9, 'DOLORES', false], [7, 10, 'OPAL', false], [5, 11, 'VERN', true]]) {
      PS(m, ['reindeer', 'sign'], x, y, { flip });
      m.check(x, y, say(null, `A plywood reindeer. A name tag on its collar says "${nm}." It has been lovingly repainted at least eleven times.`));
    }
    // back corners: pines with lights, presents underneath
    for (const x of [2, 21]) {
      PA(m, ['pine'], x, 7, { leaf: 'pine' }); m.solid(x, 7, 1, 1);
      P(m, 'stringlights', x - 1, 6, { w: 3, dx: -8, dy: -22, solid: false, colors: ['#e84a52', '#4ac87a', '#f2d24a', '#4a7ae8'] });
      P(m, 'stringlights', x - 1, 7, { w: 3, dx: -8, dy: -10, solid: false, colors: ['#f2d24a', '#e84a52', '#4a7ae8', '#4ac87a'] });
    }
    sayc(m, 2, 7, 'A plastic Christmas tree, fully decorated. A tag on the trunk: "DISPLAY TREE — 1989 — STILL GOOD." It is still good.');
    sayc(m, 21, 7, 'The other display tree. Its tag says "DISPLAY TREE — 1989 — ALSO STILL GOOD." The trees are in a quiet competition.');
    m.present(3, 8, 'cookie', 'bonus.mall.present_tree');
    m.present(20, 8, 'pep', 'bonus.mall.present_santa');
    PA(m, ['shelf'], 2, 4, { w: 3, dx: -8 }); m.solid(2, 4, 3, 1);
    sayc(m, 3, 4, 'Shelves of fake presents. Empty boxes, beautifully wrapped. A label: "FOR DISPLAY. PLEASE DO NOT OPEN. THERE\'S NOTHING IN THEM. IT\'S ABOUT THE THOUGHT."');
    // the velvet-rope queue (two ropes, a lane between them, a line that never moves)
    for (const y of [9, 11]) for (const x of [14, 16, 18]) P(m, 'fence', x, y, { w: 2, dx: -8, color: '#b8283c' });
    signc(m, 20, 10, 'A sign on a pole: "THE LINE STARTS HERE." Under it: "ESTIMATED WAIT: 5 MONTHS." It\'s July. That\'s accurate.');
    folk(m, 'bonus_mall_qkid1', 15, 10, 'Kid in Line', { look: LOOKS.kid, dir: 'left' }, [
      'I\'m first in line. I\'ve been first in line since ten o\'clock. Santa\'s eating a sandwich. I\'m being polite to the sandwich.',
      'I\'m asking for the reindeer ride downstairs. Not A reindeer ride. THE reindeer ride. Rudy. I want to own Rudy.',
    ]);
    folk(m, 'bonus_mall_qkid2', 17, 10, 'Kid in Line (Smaller)', { look: { skin: 'd', hair: '#2a1a10', shirt: '#f2c43a', pants: '#c83a3a', kid: true }, dir: 'left' }, [
      'Santa knows everything. He knows I put a pretzel in the fountain. I did it for science. He knows that too.',
      'My brother says there\'s no Santa in July. My brother is at home. I\'m in line. Think about that.',
    ]);
    folk(m, 'bonus_mall_qparent', 19, 10, 'Parent in Line', { look: LOOKS.dad, dir: 'left' }, [
      'It\'s July. They wanted to see Santa. I said Santa\'s at the North Pole. They said Santa\'s at the Galleria. They were right. I hate it when they\'re right.',
      'We\'ve been in line for two hours. The line is two kids long. Santa keeps saying "five more minutes." He\'s eating a sandwich. It\'s a very big sandwich.',
    ]);
    // the List
    PA(m, ['desk', 'table'], 20, 12, {}); m.solid(20, 12, 1, 1);
    m.check(20, 12, function* (g) {
      const party = g.state.party;
      const notes = { shelly: 'SHELLY — NICE. (Always has been. Has seen four fountains come and go.)', hazel: 'HAZEL — NICE. Steven — also nice.',
        spike: 'SPIKE — NICE (DISPUTED BY SPIKE).', pip: 'PIP — NAUGHTY → NICE. (See: Mystery Bags. See: growth.)', quack: 'QUACK — NICE. Very brave. Please tell her. She won\'t believe it.' };
      yield g.say(null, ['THE LIST. A spiral notebook. On the cover: "THE LIST (CHECK TWICE)."', ...party.map(p => notes[p] || `${g.name(p).toUpperCase()} — NICE.`),
        'At the bottom of the page: "FRANK — ?" with the question mark circled.']);
    });
    // photo corner: the elf photographer and the PHOTO WITH SANTA computer
    P(m, 'labmachine', 8, 7, {}) || P(m, 'tv', 8, 7, {});
    sayc(m, 8, 7, 'The PHOTO WITH SANTA computer. The last photo on it: Santa, alone, giving a thumbs up, on timer mode. It is a very good photo. It is the only photo from this year.');
    folk(m, 'bonus_mall_photoelf', 9, 8, 'Florence (Elf, Photography)', { look: { skin: 'a', hair: '#f2d060', hairStyle: 'bun', shirt: '#c83a3a', pants: '#3a9a4a', hat: 'beanie', hatColor: '#c83a3a' }, dir: 'right' }, [
      'Say "Galleria!" ...Nobody says "Galleria." They used to. Now I just say it to myself, quietly, before every photo.',
      'I\'ve taken eleven thousand photos with Santa. In about nine thousand of them, somebody is crying. That\'s a normal amount. That\'s the job.',
      g => done(g.state) ? 'I got one of you and Santa after the Assessment. He\'s laughing so hard he\'s blurry. It\'s going on the wall. It\'s the only thing going on the wall.' : 'Want a photo? The printer is out of ink. I can describe the photo to you. I\'m very good at it.',
    ]);
    PA(m, ['tv'], 7, 4, {});
    sayc(m, 7, 4, 'A tiny TV playing a Yule log. The Yule log is buffering.');
    m.bench(3, 13);
    // more decorations
    P(m, 'stringlights', 2, 2, { w: 10, dx: -8, dy: -16, solid: false, colors: ['#e84a52', '#4ac87a', '#f2d24a', '#4a7ae8'] });
    P(m, 'stringlights', 12, 2, { w: 10, dx: -8, dy: -16, solid: false, colors: ['#e84a52', '#4ac87a', '#f2d24a', '#4a7ae8'] });
    D(m, 'flowerpot', 10, 5, { color: '#d83a3a' }); D(m, 'flowerpot', 14, 5, { color: '#d83a3a' });
    sayc(m, 10, 5, 'A poinsettia. Plastic. A tag: "DO NOT WATER." Someone has been watering it anyway, every day, for years. That someone is Santa.');
    for (const [x, y] of [[15, 4], [16, 4], [17, 4]]) P(m, 'crate', x, y, {});
    sayc(m, 16, 4, 'Wrapped boxes stacked to the ceiling. Every tag says "TO: A GOOD KID. FROM: SANTA." They\'re empty. He wraps them anyway. "It\'s about the wrapping," he says.');
    P(m, 'fridge', 21, 4, {});
    sayc(m, 21, 4, 'Santa\'s mini-fridge. Inside: fourteen egg salad sandwiches, labeled by day of the week. Monday through Sunday. Twice. A note: "FRANK — PLEASE EAT A VEGETABLE — DOLORES."');
    P(m, 'table', 16, 13, {}); D(m, 'papers', 16, 13, { dy: -8 });
    sayc(m, 16, 13, 'Tamsin\'s gift-wrap station. Tape, scissors, a phone with 4% battery, and a stack of paper printed with tiny Santas holding tiny gift-wrap printed with tiny Santas.');
    D(m, 'balloons', 6, 4, { colors: ['#e84a52', '#f6f0e2'] });
    D(m, 'plant', 1, 15); D(m, 'plant', 22, 15);
    // ---- polish wave 2: the strip by the exit
    P(m, 'bin', 6, 15, {});
    sayc(m, 6, 15, 'A bin of candy canes. A sign: "TAKE ONE." They are from 2019. Nobody takes one. It would feel like taking it from a museum.');
    P(m, 'crate', 19, 15, {});
    sayc(m, 19, 15, 'SANTA\'S LOST & FOUND. Eleven mittens, a pacifier, and a letter that just says "you know what you did." It is not signed. Santa has kept it for nine years. He does know.');
    m.npc('bonus_mall_elfmouse', 21, 14, { critter: 'mouse', dir: 'left', talk: say(null,
      'A mouse wearing a tiny felt elf hat. Tamsin made it. The mouse did not agree to the hat, but it has come to accept the hat.') });
    D(m, 'flowerpot', 9, 15, { color: '#d83a3a' }); D(m, 'flowerpot', 14, 15, { color: '#d83a3a' });
    D(m, 'balloons', 17, 15, { colors: ['#e84a52', '#4ac87a'] }); D(m, 'papers', 20, 14);
    m.onEnter(function* (g) {
      if (!g.flag('bonus.mall.santaSeen')) {
        g.set('bonus.mall.santaSeen');
        yield g.say(null, ['Santa\'s Village. Fake snow (a bedsheet), plywood reindeer, a velvet throne, and the smell of an egg salad sandwich.',
          'On the throne, in full red suit, a large man is reading the newspaper. It is July. It is July in here, anyway.']);
        yield g.toast('★ ' + 'Talk to Mall Santa.');
      }
    });
  },
});
