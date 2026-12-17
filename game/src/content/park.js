// Bellwether Park — the central park (home base), Prologue, Chapter 1 and Chapter 3.
// Map: `park` (100 x 72). Interiors live in park_interiors.js; townsfolk in park_folk.js.
import { defineMap } from '../world/map.js';
import { T, TS } from '../art/terrain.js';
import { register, ITEMS, SHOPS, ENCOUNTERS, ENEMIES } from '../game/data/registry.js';
import { P, hasProp, ART, stage, ch3Active, pick, talk, chime, phone, LOOK } from './park_common.js';

// optional sibling modules (never let a missing/broken file kill the park)
let FOLK = null;
try { await import('./park_interiors.js'); } catch (e) { console.error('park_interiors failed', e); }
try { FOLK = await import('./park_folk.js'); } catch (e) { console.warn('park_folk not loaded', e?.message || e); }
let STORY = null;
try { STORY = await import('./park_story.js'); } catch (e) { console.warn('park_story not loaded', e?.message || e); }
let DEAL = null;   // the Bellwether Heights deal: closure notices, Korvac Krisps, Thorne's cameo, Bev's tip-off
try { DEAL = await import('./park_deal.js'); } catch (e) { console.warn('park_deal not loaded', e?.message || e); }

export const W = 100, H = 72;

// ============================================================ registry: items, shops, enemies, encounters
register(ITEMS, {
  park_baguette: { name: 'Good Baguette', kind: 'key', price: 0,
    desc: 'Artisanal sourdough. The paper bag says "artisanal" in three different fonts. Royal tribute grade.' },
  park_balloon: { name: 'Red Balloon', kind: 'charm', price: 8, stats: { luck: 2, spd: 1 },
    desc: 'Makes you feel about 3% lighter. Tied to your wrist so it can\'t leave. It is trying to leave.' },
});
const known = ids => ids.filter(id => !Object.keys(ITEMS).length || ITEMS[id]);
register(SHOPS, {
  park_snackcart: { name: "Peggy's Snack Cart", greeting: 'Snacks for creatures of all sizes! Exact change appreciated. Inexact change also appreciated.',
    items: known(['cookie', 'pbj', 'hotdog', 'juice', 'coffee', 'crumbs', 'birdseed', 'crackers', 'lettuce', 'bandaid']) },
  park_rangershop: { name: 'Ranger Station Gift Counter', greeting: 'Everything here is either useful or has a moose on it. Sometimes both.',
    items: known(['bandaid', 'trailmix', 'waterballoon', 'whistle', 'slingshot', 'bucket_hat', 'sweatband', 'rain_boots', 'crumbs', 'birdseed']) },
});
const goose = ENEMIES.goose || {};
register(ENEMIES, {
  park_honkguard: { ...goose, id: 'park_honkguard', name: 'Royal Honk Guard', art: 'goose',
    lv: 8, hp: 78, pp: 0, off: 22, def: 14, spd: 13, guts: 6, luck: 4, exp: 70, coins: 12, pal: 'goose', befriend: 0.35,
    flavor: 'Sworn to the Crown. The Crown is a bottle cap. It has not occurred to him to check.',
    defeat: '{user} saluted nobody in particular and waddled off to file a report.' },
  park_goosecaptain: { ...goose, id: 'park_goosecaptain', name: 'Goose Captain', art: 'goose',
    lv: 10, hp: 98, pp: 0, off: 25, def: 17, spd: 15, guts: 8, luck: 5, exp: 96, coins: 16, pal: 'goose', befriend: 0.3,
    flavor: 'Wears a bottle-cap epaulette. Has never been promoted. Promoted himself.',
    defeat: '{user} decided this was beneath his rank and left with enormous dignity.' },
});
register(ENCOUNTERS, {
  park_royalguard: { enemies: ['park_honkguard', 'park_honkguard'], bg: 'park' },
  park_siege: { enemies: ['park_honkguard', 'park_goosecaptain'], bg: 'park' },
  park_tutorial: { enemies: ['pigeon'], bg: 'park', canRun: true },
});

// ============================================================ flags shorthand
const F = (n) => (s) => !!s.flag(n);
const NOT = (n) => (s) => !s.flag(n);

// ============================================================ terrain
function terrain(m) {
  m.fill(T.GRASS);
  // forest bands under the border treelines + wooded corners
  m.rect(T.FOREST, 0, 0, W, 3); m.rect(T.FOREST, 0, H - 3, W, 3);
  m.rect(T.FOREST, 0, 0, 3, H); m.rect(T.FOREST, W - 3, 0, 3, H);
  m.ellipse(T.FOREST, 12, 60, 11, 9);       // south-west woods
  m.ellipse(T.FOREST, 88, 14, 9, 6);        // north-east woods
  m.ellipse(T.FOREST, 93, 62, 6, 8);        // south-east thicket
  m.ellipse(T.FOREST, 5, 10, 4, 7);         // west of the pond
  // lawns
  m.rect(T.LAWN, 45, 45, 14, 11);           // picnic lawn
  m.ellipse(T.LAWN, 30, 50, 6, 5);          // west meadow (dog walkers)
  m.ellipse(T.LAWN, 84, 41, 8, 4);          // east meadow (goose country)
  // dirt patches & mud
  m.ellipse(T.PATH, 13, 37, 3, 1.2);        // Shelly's front yard
  m.ellipse(T.PATH, 10, 49, 3, 1.2);        // worn ground at the Great Oak's roots
  // paths (soft dirt)
  m.path(T.PATH, [[40, 0], [40, H - 1]], 3);                         // main north-south
  m.path(T.PATH, [[39, 15], [31, 15]], 2);                           // to the dock
  m.path(T.PATH, [[40, 17], [50, 17]], 2);                           // ranger station
  m.path(T.PATH, [[40, 24], [58, 24]], 3);                           // fountain (west)
  m.path(T.PATH, [[74, 24], [84, 26], [88, 29]], 2);                 // fountain (east) -> playground
  m.path(T.PATH, [[66, 31], [66, 38], [58, 46]], 2);                 // fountain (south) -> picnic
  m.path(T.PATH, [[14, 37], [22, 38], [30, 44], [39, 50]], 2);       // pond south shore -> main
  m.path(T.PATH, [[20, 38], [14, 44], [10, 49]], 2);                 // -> Great Oak
  m.path(T.PATH, [[40, 62], [76, 62], [82, 57]], 2);                 // bottom -> statue
  m.path(T.PATH, [[39, 58], [27, 61]], 2);                           // -> toolshed
  m.path(T.PATH, [[66, 17], [72, 12], [82, 11]], 2);                 // fountain north -> NE woods
  m.path(T.PATH, [[87, 47], [88, 38], [88, 36]], 2);                 // statue north -> playground
  // plazas
  octagon(m, 58, 17, 17, 15, 3);           // fountain plaza
  octagon(m, 77, 47, 11, 11, 2);           // statue plaza
  m.rect(T.PLAZA, 35, 65, 11, 4);          // south gate apron
  m.rect(T.PLAZA, 38, 69, 5, 3);
  m.rect(T.SAND, 81, 28, 13, 9);           // playground
  m.rect(T.CONCRETE, 63, 53, 7, 5);        // the Pigeon Crew's dumpster pad
  // water: pond (kidney) + creek
  m.ellipse(T.WATER, 22, 15, 9, 6);
  m.ellipse(T.WATER, 19, 21, 7, 5);
  m.ellipse(T.WATER, 15, 25, 8, 6);
  m.ellipse(T.DEEP, 19.5, 16, 3.5, 2);
  m.ellipse(T.DEEP, 15, 24.5, 3, 2.5);
  m.path(T.WATER, [[87, 0], [87, 7], [76, 8], [62, 8], [50, 8], [42, 8], [34, 10], [30, 12]], 2);
  m.ellipse(T.WATER, 70, 40, 2, 1);        // puddle-pond by the fountain path (not really)
  // bridges & dock (hard wood over water)
  for (let y = 5; y <= 12; y++) for (let x = 38; x <= 42; x++) if (isWater(m, x, y)) m.set(T.WOOD, x, y);
  for (let y = 2; y <= 6; y++) for (let x = 84; x <= 90; x++) if (isWater(m, x, y) && y >= 4 && y <= 5) m.set(T.WOOD, x, y);
  m.rect(T.WOOD, 25, 14, 7, 2);
}
const isWater = (m, x, y) => { const t = m.get(x, y); return t === T.WATER || t === T.DEEP; };
function octagon(m, x, y, w, h, c) {
  m.rect(T.PLAZA, x, y, w, h);
  for (let j = 0; j < c; j++) for (let i = 0; i < c - j; i++) {
    m.set(T.GRASS, x + i, y + j); m.set(T.GRASS, x + w - 1 - i, y + j);
    m.set(T.GRASS, x + i, y + h - 1 - j); m.set(T.GRASS, x + w - 1 - i, y + h - 1 - j);
  }
}

// ============================================================ border (treelines; gaps at the two exits)
function borders(m) {
  const row = (x0, x1, y, h) => { for (let x = x0; x <= x1;) { const w = Math.min(7, x1 - x + 1); P(m, 'treeline', x, y, { w, h, dx: -8, seed: x * 13 + y, leaf: (x & 8) ? 'dark' : 'green' }); x += w; } };
  const col = (x, y0, y1, w) => { for (let y = y0; y <= y1;) { const h = Math.min(7, y1 - y + 1); P(m, 'treeline', x, y + h - 1, { w, h, dx: -8, seed: x * 7 + y * 3, leaf: (y & 8) ? 'dark' : 'green' }); y += h; } };
  row(0, 37, 2, 3); row(43, W - 1, 2, 3);
  row(0, 37, H - 1, 3); row(43, W - 1, H - 1, 3);
  col(0, 3, H - 4, 3); col(W - 3, 3, H - 4, 3);
  // invisible backup walls (in case the treeline prop is missing)
  m.solid(0, 0, 38, 3); m.solid(43, 0, W - 43, 3);
  m.solid(0, H - 3, 38, 3); m.solid(43, H - 3, W - 43, 3);
  m.solid(0, 3, 3, H - 6); m.solid(W - 3, 3, 3, H - 6);
  // gate posts: pines + lamps flank both exits
  for (const [x, y] of [[37, 3], [43, 3], [37, 68], [43, 68]]) P(m, 'pine', x, y, { size: 1.1 });
}

// ============================================================ landmarks
function landmarks(m) {
  // ---- the pond: dock, lilypads, reeds, rocks
  P(m, 'dock', 25, 13, { w: 7, dx: -8, solid: false });
  P(m, 'dock', 25, 14, { w: 7, dx: -8, solid: false });
  for (const [x, y, f] of [[17, 12, 0], [21, 11, 1], [27, 17, 0], [14, 19, 0], [23, 22, 1], [11, 24, 0], [18, 27, 1], [13, 28, 0], [20, 25, 0], [25, 19, 0], [16, 16, 1]])
    P(m, 'lilypad', x, y, { flower: !!f, solid: false });
  for (const [x, y] of [[30, 12], [32, 12], [31, 11], [12, 9], [8, 18], [7, 23], [9, 30], [24, 31], [27, 27], [29, 22], [13, 10], [6, 27], [22, 32]])
    P(m, ['cattails', 'reeds'], x, y, { seed: x + y });
  for (const [x, y, s] of [[8, 16, 1], [29, 9, 0.8], [14, 31, 0.9], [26, 29, 0.7], [6, 21, 1.1], [31, 18, 0.8]]) P(m, 'rock', x, y, { size: s });
  P(m, 'sign', 33, 14, {});
  // ---- Shelly's log + weeping willow
  P(m, 'tree', 10, 34, { size: 1.35, leaf: 'pine', seed: 5 });
  P(m, 'log', 12, 35, { solid: false });
  m.solid(11, 35, 2, 1);
  P(m, 'mailbox', 15, 35, { color: '#4a9a5a' });
  P(m, 'flowers', 16, 37, { seed: 3 });
  P(m, ['pebbles', 'rock'], 11, 37, {});
  m.warp(13, 35, 1, 1, 'park_shelly_home', 'entrance');
  // ---- the Great Oak (hollow between the roots)
  P(m, 'oak', 10, 47, { solid: false });
  m.solid(7, 46, 7, 1); m.solid(8, 47, 2, 1); m.solid(11, 47, 2, 1);
  m.warp(10, 47, 1, 1, 'park_oak_hollow', 'entrance');
  P(m, 'sign', 14, 50, {});
  // ---- ranger station + noticeboard
  const station = P(m, 'house', 50, 14, { w: 6, wall: '#c8a878', roof: '#5a8a4a', door: '#6a4a2a', shutter: '#5a7a3a', seed: 4 });
  if (station) m.door(station, 'park_ranger', 'entrance');
  else { m.rect(T.BRICK, 47, 11, 7, 4); m.solid(47, 11, 7, 3); m.solid(47, 14, 3, 1); m.solid(51, 14, 3, 1); m.warp(50, 14, 1, 1, 'park_ranger', 'entrance'); }
  P(m, 'noticeboard', 45, 15, {});
  P(m, 'sign', 54, 16, {});
  P(m, 'flagpole', 56, 13, {});
  // ---- fountain plaza
  P(m, 'fountain', 66, 25, {});
  for (const [x, y] of [[60, 19], [72, 19], [60, 29], [72, 29]]) P(m, 'lamp', x, y, { lit: true });
  for (const [x, y] of [[61, 20], [71, 20], [61, 30], [71, 30]]) P(m, 'flowers', x, y, { seed: x * y, colors: ['#f07a9a', '#f2d24a', '#9a7ae8'] });
  m.bench(62, 22); m.bench(70, 22);
  m.bench(59, 27); m.bench(73, 27);
  P(m, 'trashcan', 62, 31, {}); P(m, 'trashcan', 68, 18, {});
  // ---- statue plaza
  P(m, 'statue', 82, 51, { pigeon: true });
  for (const [x, y] of [[80, 49], [84, 49], [80, 53], [84, 53]]) P(m, 'flowers', x, y, { seed: x + y * 3 });
  m.bench(80, 56); m.bench(85, 56);
  P(m, 'lamp', 78, 48, { lit: true }); P(m, 'lamp', 86, 48, { lit: true });
  // ---- playground
  P(m, 'swings', 84, 31, {}); P(m, 'slide', 90, 31, {});
  P(m, ['hopscotch', 'chalk'], 86, 35, { solid: false });
  P(m, 'sign', 81, 27, {});
  m.bench(92, 36);
  // ---- picnic area
  for (const [x, y] of [[50, 49], [56, 49], [50, 54], [56, 54]]) P(m, 'picnic', x, y, {});
  P(m, ['umbrellatable', 'cafetable'], 47, 52, {});
  P(m, 'sign', 45, 45, {});
  // ---- the Pigeon Crew's dumpster pad
  P(m, 'dumpster', 66, 53, {});
  for (const [x, y, t] of [[63, 54, 0], [64, 54, 1], [69, 55, 0], [69, 57, 1], [63, 57, 0]]) P(m, 'trashcan', x, y, { tipped: !!t });
  P(m, ['trash', 'papers'], 65, 57, { solid: false });
  // ---- toolshed (south-west)
  const shed = P(m, 'house', 26, 59, { w: 3, wall: '#a87a4a', roof: '#7a5a4a', door: '#5a3a2a', flowerbox: false, seed: 9 });
  if (shed) m.door(shed, 'park_toolshed', 'entrance');
  else { m.rect(T.BRICK, 25, 57, 3, 3); m.solid(25, 57, 3, 2); m.solid(25, 59, 1, 1); m.solid(27, 59, 1, 1); m.warp(26, 59, 1, 1, 'park_toolshed', 'entrance'); }
  // ---- south gate
  P(m, 'lamp', 36, 66, { lit: true }); P(m, 'lamp', 44, 66, { lit: true });
  P(m, 'sign', 45, 67, {});
  P(m, 'chainfence', 38, 69, { w: 5, tape: true, solid: false, when: s => !s.flag('ch2.done') });
  P(m, ['barrier', 'cone'], 37, 68, { when: s => !s.flag('ch2.done') });
  // ---- north exit
  P(m, 'sign', 43, 4, {});
  // ---- main-path lamps & bins
  for (const [x, y] of [[37, 10], [43, 20], [37, 28], [43, 36], [37, 44], [43, 52], [37, 58], [43, 60]]) P(m, 'lamp', x, y, { lit: true });
  for (const [x, y] of [[43, 13], [37, 33], [43, 47], [37, 62]]) P(m, 'trashcan', x, y, {});
  // phones (save) by the fountain and the south gate
  phone(m, 55, 20, 'park_phone_fountain');
  phone(m, 34, 66, 'park_phone_gate');
  // more benches near hubs
  m.bench(44, 33);
  m.bench(17, 38);
  m.bench(36, 22);
  m.bench(70, 4);
  m.bench(34, 64);
}

// ============================================================ spawns & exits
function links(m) {
  m.spawn('newgame', 14, 37, 'up');
  m.spawn('fromSuburb', 40, 3, 'down');
  m.spawn('fromCity', 40, 67, 'up');
  m.spawn('fromRanger', 50, 16, 'down');
  m.spawn('fromShellyHome', 14, 36, 'down');
  m.spawn('fromOak', 10, 49, 'down');
  m.spawn('fromShed', 26, 61, 'down');
  m.start(14, 37, 'up');
  const north = m.warp(38, 0, 5, 1, 'suburb', 'fromPark');
  north.when = s => !!s.flag('ch1.done');
  north.blocked = function* (g) {
    if (!g.flag('ch1.started')) yield g.say('Shelly', ["Quack never leaves the park.", "...Quack never leaves the pond, actually.", "Quack barely leaves the dock.", "I will start small."]);
    else if (!g.flag('park.crewBeaten')) yield g.say(g.inParty('hazel') ? 'Hazel' : 'Shelly', g.inParty('hazel') ? "We are NOT leaving while Steven is in enemy hands. Trash cans! South-east!" : "Hazel needs help. A squirrel without her acorn is a very loud squirrel.");
    else yield g.say('Hazel', "The reeds first! By the dock! My nose is never wrong. It was wrong once. We don't talk about the pinecone.");
  };
  const south = m.warp(38, 70, 5, 2, 'city', 'fromPark');
  south.when = s => !!s.flag('ch3.done');
  south.blocked = function* (g) {
    if (STORY?.southGateBlocked) { yield* STORY.southGateBlocked(g); return; }
    yield g.say(null, 'The South Gate is locked. Nobody has told you why. It feels personal.');
  };
}

// ============================================================ prologue opening (always available, even without park_story.js)
function* prologueOpening(g) {
  g.set('prologue.started');
  yield g.chapter(0, 'A Normal Wednesday');
  yield g.say(null, ['Bellwether Park. 6:14 in the morning.',
    'The pond is the color of weak tea. The fountain is on its fourth attempt. The ducks are asleep, mostly.',
    'Under a log by the water, a box turtle named Shelly is waking up. This takes a while.']);
  yield g.wait(0.8);
  yield g.emote('player', '...', 1.2);
  yield g.say('Shelly', '...Morning.');
  yield g.wait(0.6);
  yield g.say(null, 'Every morning for nine years, at 6:15, the duck next door has said good morning back.');
  yield g.face('player', 'up');
  yield g.wait(1.4);
  yield g.say('Shelly', '...No good morning.');
  yield g.wait(0.8);
  yield g.say('Shelly', '...Quack?');
  yield g.wait(1.0);
  yield g.shake(1.2, 1);
  yield g.say(null, 'The ground hums. Very quietly. Like a fridge in another room.');
  yield g.say('Shelly', ['The ground is humming.', 'It does not usually hum.', '...', 'I will look into it.', 'Slowly.']);
  yield g.toast('Arrows: walk   Z: talk / check   X: cancel   C: menu');
  yield g.objective('Quack is missing. Ask around the pond, then find Ranger Bev by the ranger station (north-east).');
}

// ============================================================ the map
defineMap('park', {
  name: 'Bellwether Park', w: W, h: H, music: 'park', bg: 'park', ground: T.GRASS,
  build(m) {
    terrain(m);
    borders(m);
    landmarks(m);
    links(m);
    try { STORY?.build?.(m); } catch (e) { console.error('park_story build failed', e); }
    try { FOLK?.build?.(m); } catch (e) { console.error('park_folk build failed', e); }
    try { DEAL?.build?.(m); } catch (e) { console.error('park_deal build failed', e); }
    m.onEnter(function* (g) {
      if (!g.flag('prologue.started')) { yield* prologueOpening(g); return; }
      if (STORY?.onEnter) yield* STORY.onEnter(g);
    });
  },
});
