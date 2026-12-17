// SIDE QUESTS + ambient townsfolk. Owned by the side-quest agent.
// Owns no maps: everything is added with extendMap() onto region maps, and every
// placement is resolved at build time by `spot()`, which looks for a free, reachable,
// open tile near a landmark prop (so region layouts can keep changing underneath us).
//
// Flags: all prefixed `sq.`   Items: all prefixed `sq_`.
// Side quests never call g.objective() (that belongs to the main story); they toast instead.
import { extendMap, MAPS } from '../world/map.js';
import { T, TS, isSolidTerrain } from '../art/terrain.js';
import { PROP_NAMES } from '../art/props.js';
import { ENEMY_ART_IDS } from '../art/enemies.js';
import { ITEMS, SHOPS, PALS, register } from '../game/data/registry.js';
import { makeCanvas } from '../core/gfx.js';
let CRITTER_IDS = [];
try { CRITTER_IDS = (await import('../art/critters.js')).CRITTER_IDS || []; } catch (e) { /* ambient critters optional */ }

// ============================================================================ helpers
const hasProp = n => PROP_NAMES.includes(n);
const critter = (id, fb = 'pigeon') => ({ enemyArt: ENEMY_ART_IDS.includes(id) ? id : fb });
const done = (s, n) => !!s.flag(`ch${n}.done`);
// how far the story is: number of chapters finished (prologue = 0, epilogue = 9)
function prog(s) {
  if (s.flag('epilogue.done')) return 9;
  for (let n = 8; n >= 1; n--) if (done(s, n)) return n;
  return 0;
}
// pick the entry of {0:..., 3:..., 6:...} with the highest key <= prog
function staged(s, table) {
  const p = prog(s); let best = null, bk = -1;
  for (const k of Object.keys(table)) { const n = +k; if (n <= p && n > bk) { bk = n; best = table[k]; } }
  return best ?? table[Math.min(...Object.keys(table).map(Number))];
}
const sqToast = (g, t) => g.toast('Side Quest: ' + t);
// Carl the ficus: a real potted-plant prop (the enemy 'plant' sprite is a hostile on the Lumen floors)
const CARL = () => (hasProp('plant') ? { prop: 'plant', propOpts: { size: 1 } } : critter('bush', 'glowworm'));
// give a reward item; if the shared item doesn't exist (yet), pay coins instead
function* reward(g, id, n = 1, coinsIfMissing = 60) {
  if (ITEMS[id]) return yield g.give(id, n);
  g.coins(coinsIfMissing * n);
  yield g.say(null, `${g.name(g.state.party[0])} got ${coinsIfMissing * n} coins!`);
  return true;
}
function* pay(g, n) { g.coins(n); yield g.say(null, `${g.name(g.state.party[0])} got ${n} coins!`); }
const leadName = g => g.name(g.state.party[0]);
// trade one item for another; frees the old slot first, puts it back if the new one won't fit
function swap(g, oldId, newId) { g.take(oldId); if (g.state.give(newId)) return true; g.state.give(oldId); return false; }

// ---------------------------------------------------------------------------- placement
// Tile-level analysis of a map under construction (builder `m`), cached per build.
const AVOID = new Set([T.ROAD, T.CROSSWALK, T.WATER, T.DEEP, T.VOID, T.ROOTS]);
function analyse(m) {
  if (m._sq) return m._sq;
  const W = m.w, H = m.h, N = W * H;
  const blocked = new Uint8Array(N), taken = new Uint8Array(N);
  const idx = (x, y) => y * W + x;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (isSolidTerrain(m.get(x, y))) blocked[idx(x, y)] = 1;
  // mark tiles overlapped by a pixel box; min = required overlap fraction per axis
  const markPx = (arr, px, py, pw, ph, min = 0.3, pad = 0) => {
    const x0 = Math.floor(px / TS), y0 = Math.floor(py / TS), x1 = Math.floor((px + pw - 0.01) / TS), y1 = Math.floor((py + ph - 0.01) / TS);
    for (let y = y0 - pad; y <= y1 + pad; y++) for (let x = x0 - pad; x <= x1 + pad; x++) {
      if (x < 0 || y < 0 || x >= W || y >= H) continue;
      if (pad === 0 && min > 0) {
        const ox = Math.min(px + pw, (x + 1) * TS) - Math.max(px, x * TS), oy = Math.min(py + ph, (y + 1) * TS) - Math.max(py, y * TS);
        if (ox < TS * min || oy < TS * min) continue;
      }
      arr[idx(x, y)] = 1;
    }
  };
  for (const p of m.props) {
    const pp = p.p; if (!pp) continue;
    if (p.solid !== false && pp.col) { const [cx, cy, cw, chh] = pp.col; markPx(blocked, p.x + cx, p.y + cy, cw, chh); }
    const f = pp.frames && pp.frames[0];
    if (f) markPx(taken, p.x - pp.ax, p.y - pp.ay, f.width, f.height, 0.2);
    else markPx(taken, p.x - 8, p.y - 16, 16, 16, 0.2);
  }
  for (const [x, y, w, h] of m.solids) markPx(blocked, x, y, w, h);
  const npcTiles = [];
  for (const n of m.npcs) {
    const tx = Math.floor(n.x / TS), ty = Math.floor(n.y / TS);
    if (tx >= 0 && ty >= 0 && tx < W && ty < H) {
      for (let j = -2; j <= 1; j++) for (let k = -1; k <= 1; k++) { const xx = tx + k, yy = ty + j; if (xx >= 0 && yy >= 0 && xx < W && yy < H) taken[idx(xx, yy)] = 1; }
      if (n.solid !== false) blocked[idx(tx, ty)] = 1; npcTiles.push([tx, ty]);
    }
  }
  for (const c of m.checks) markPx(taken, c.x, c.y, c.w, c.h, 0.01);
  // map-wide triggers are scripted 'anywhere' beats, not places on the ground
  for (const t of m.triggers) if (t.w * t.h < N * TS * TS * 0.25) markPx(taken, t.x, t.y, t.w, t.h, 0.01);
  for (const w of m.warps) markPx(taken, w.x, w.y, w.w, w.h, 0, 2);
  for (const e of m.enemies) markPx(taken, e.x - 8, e.y - 8, 16, 8, 0, 1);
  const seeds = [...Object.values(m.spawnPoints), ...(m.startPos ? [m.startPos] : [])];
  for (const s of seeds) markPx(taken, s.x - 8, s.y - 8, 16, 8, 0, 1);
  // reachability flood from every spawn point
  const reach = new Uint8Array(N), q = [];
  const push = (x, y) => { if (x < 0 || y < 0 || x >= W || y >= H) return; const i = idx(x, y); if (reach[i] || blocked[i]) return; reach[i] = 1; q.push(i); };
  for (const s of seeds) { const tx = Math.floor(s.x / TS), ty = Math.floor(s.y / TS); push(tx, ty); push(tx, ty + 1); push(tx, ty - 1); push(tx + 1, ty); push(tx - 1, ty); }
  if (!q.length) push(Math.floor(W / 2), Math.floor(H / 2));
  while (q.length) { const i = q.pop(), x = i % W, y = (i / W) | 0; push(x + 1, y); push(x - 1, y); push(x, y + 1); push(x, y - 1); }
  let walk = 0; for (let i = 0; i < N; i++) walk += reach[i];
  return (m._sq = { W, H, blocked, taken, reach, idx, npcTiles, walk });
}
function propTiles(m, name) {
  return m.props.filter(p => p.name === name).map(p => [Math.floor(p.x / TS), Math.floor((p.y - 1) / TS)]);
}
function resolvePref(m, p) {
  if (Array.isArray(p)) return p;
  if (p.frac) return [Math.round(p.frac[0] * (m.w - 1)), Math.round(p.frac[1] * (m.h - 1))];
  if (p.near) {
    for (const name of [].concat(p.near)) {
      const ts = propTiles(m, name);
      if (ts.length) { const t = ts[(p.nth || 0) % ts.length]; return [t[0] + (p.dx || 0), t[1] + (p.dy || 0)]; }
    }
  }
  return null;
}
// Story set-pieces other agents script on maps we decorate: keep side content out entirely.
const STORY_ZONES = {
  park: [
    [53, 12, 27, 24],   // fountain court: Hazel's briefing, Ch3 velvet ropes, Honk Guards, Gerald's throne
    [57, 46, 19, 17],   // Pigeon Crew turf by the trash cans (Ch1)
    [43, 44, 14, 11],   // picnic family + siege geese (Ch3)
    [31, 60, 18, 12],   // south gate geese + Ranger Bev (Ch3)
    [3, 42, 15, 12],    // the Old Oak scene
    [41, 11, 10, 7],    // Ranger Bev's tutorial + noticeboard
    [21, 8, 16, 16],    // the reeds (feather), the dock, Quack's spot
    [13, 33, 5, 4],     // Shelly's mailbox
  ],
};
const inZones = (zones, x, y) => zones && zones.some(([zx, zy, zw, zh]) => x >= zx && x < zx + zw && y >= zy && y < zy + zh);
// find a free open reachable tile. o: {up: rows of headroom, r: search radius, spread: min tiles from other npcs, solid}
function spot(m, prefs, o = {}) {
  const A = analyse(m), { W, H, blocked, taken, reach, idx } = A;
  const up = o.up ?? 2, R = o.r ?? 10, spread = o.spread ?? 0, avoid = o.avoid ? new Set(o.avoid) : null;
  const zones = o.ignoreZones ? null : STORY_ZONES[m.def?.id];
  const ok = (x, y) => {
    if (x < 2 || y < 2 || x >= W - 2 || y >= H - 2) return false;
    const i = idx(x, y);
    if (!reach[i] || blocked[i] || taken[i] || AVOID.has(m.get(x, y)) || (avoid && avoid.has(m.get(x, y)))) return false;
    for (let j = -1; j <= 1; j++) for (let k = -1; k <= 1; k++) if (blocked[idx(x + k, y + j)] || !reach[idx(x + k, y + j)]) return false;
    for (let j = 1; j < up; j++) if (taken[idx(x, y - j)]) return false;
    if (spread) for (const [nx, ny] of A.npcTiles) if (Math.abs(nx - x) + Math.abs(ny - y) < spread) return false;
    if (inZones(zones, x, y)) return false;
    if (o.notIn) for (const [rx, ry, rw, rh] of o.notIn) if (x >= rx && x < rx + rw && y >= ry && y < ry + rh) return false;
    return true;
  };
  const list = prefs.map(p => resolvePref(m, p)).filter(Boolean);
  for (const [px, py] of list) {
    for (let r = 0; r <= R; r++) {
      for (let j = -r; j <= r; j++) for (let k = -r; k <= r; k++) {
        if (Math.max(Math.abs(j), Math.abs(k)) !== r) continue;
        if (ok(px + k, py + j)) return claim(A, px + k, py + j, up, o.solid !== false);
      }
    }
  }
  if (o.strict) return null;
  // anywhere at all, scanning outward from the centre
  const cx = W >> 1, cy = H >> 1;
  for (let r = 0; r < Math.max(W, H); r++) for (let j = -r; j <= r; j++) for (let k = -r; k <= r; k++) {
    if (Math.max(Math.abs(j), Math.abs(k)) !== r) continue;
    if (ok(cx + k, cy + j)) return claim(A, cx + k, cy + j, up, o.solid !== false);
  }
  console.warn('sidequests: no free tile on', m.def?.name || '?');
  return null;
}
function claim(A, x, y, up, solid) {
  for (let j = 0; j < Math.max(1, up); j++) if (y - j >= 0) A.taken[A.idx(x, y - j)] = 1;
  if (solid) A.blocked[A.idx(x, y)] = 1;
  A.npcTiles.push([x, y]);
  return [x, y];
}
function addNpc(m, id, prefs, o = {}) {
  const t = spot(m, prefs, { up: 2, ...(o.place || {}) });
  if (!t) return null;
  const { place, ...rest } = o;
  return m.npc(id, t[0], t[1], rest);
}
const WALKWAYS = [T.PATH, T.SIDEWALK, T.PLAZA, T.PARADE, T.BRICK].filter(v => v !== undefined);
function addProp(m, name, prefs, o = {}, up = 3) {
  if (!hasProp(name)) return null;
  const t = spot(m, prefs, { up, avoid: WALKWAYS, ...(o.place || {}) });
  if (!t) return null;
  const { place, ...rest } = o;
  return { h: m.prop(name, t[0], t[1], rest), x: t[0], y: t[1] };
}

// ---------------------------------------------------------------------------- map discovery
// sidequests.js is imported after every region file, so MAPS already holds their maps.
const ids = () => Object.keys(MAPS);
const firstMap = (...cands) => {
  for (const c of cands) {
    if (typeof c === 'string' && MAPS[c]) return c;
    if (c instanceof RegExp) { const f = ids().find(i => c.test(i)); if (f) return f; }
  }
  return null;
};
// run fn on the first existing candidate map
function onMap(cands, fn) { const id = firstMap(...[].concat(cands)); if (id) extendMap(id, fn); return id; }

// ---------------------------------------------------------------------------- custom sprite: snail
let snailCanvas = null;
function snail() {
  if (snailCanvas) return snailCanvas;
  const c = makeCanvas(18, 13), g = c.getContext('2d');
  const px = (col, x, y, w = 1, h = 1) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
  const K = '#2b1d3a';
  // body
  px(K, 1, 9, 16, 4); px('#b8c8a0', 2, 10, 14, 2); px('#d8e4c0', 2, 10, 14, 1);
  px(K, 13, 4, 1, 6); px(K, 16, 4, 1, 6); px('#b8c8a0', 14, 6, 2, 4);
  px(K, 12, 1, 2, 4); px(K, 16, 1, 2, 4); px('#fff', 12, 1, 1, 1); px('#fff', 17, 1, 1, 1);
  // shell
  px(K, 3, 1, 9, 9); px(K, 2, 2, 11, 7);
  px('#d86a3a', 3, 2, 9, 7); px('#e8884a', 4, 2, 7, 2); px('#a84a2a', 3, 7, 9, 2);
  px('#f2d24a', 6, 4, 4, 1); px('#f2d24a', 9, 4, 1, 3); px('#f2d24a', 6, 6, 3, 1); px('#f2d24a', 6, 5, 1, 1);
  // racing stripe + number
  px('#ffffff', 3, 8, 9, 1);
  return (snailCanvas = c);
}

// ============================================================================ items
register(ITEMS, {
  // --- key items
  sq_cap:          { name: 'Bottle Cap', kind: 'key', price: 0, desc: 'A bottle cap. Cap\'n Murl at the pond collects these. He calls them "the currency of a better world."', useText: 'You flip the bottle cap. Heads. It\'s always heads. Both sides are heads.' },
  sq_frisbee:      { name: 'Old Frisbee', kind: 'key', price: 0, desc: 'Lost-and-found since 1994. Faded. Hopeful. Somebody, somewhere, wants a frisbee.' },
  sq_kite:         { name: 'Tangled Kite', kind: 'key', price: 0, desc: 'A kite with nine feet of string and forty feet of opinions.' },
  sq_mitten:       { name: 'Single Mitten', kind: 'key', price: 0, desc: 'One mitten. Left hand. Its partner has been missing since a winter nobody can name.' },
  sq_snowglobe:    { name: 'Old Snow Globe', kind: 'key', price: 0, desc: 'Dug up at the site. Inside is the park, but older, with a fountain nobody remembers.', useText: 'You shake it. It snows on a park that isn\'t there anymore.' },
  sq_postcard:     { name: 'Ocean Postcard', kind: 'key', price: 0, desc: 'A picture of the ocean. Fernsby the gnome has never seen the ocean.' },
  sq_seashell:     { name: 'Seashell', kind: 'key', price: 0, desc: 'Found in a fountain from 1893. Hold it to your ear and you can hear the ocean, a little nervously.' },
  sq_hotdog_order: { name: 'Hot Dog Order', kind: 'key', price: 0, desc: 'A hot dog in a paper sleeve labeled with a name. Frankie\'s delivery route. Not for you. Do not.', useText: 'You are not allowed to eat the order. You knew that. The hot dog knows you knew that.' },
  sq_dandelion:    { name: 'Dandelion', kind: 'key', price: 0, desc: 'For Mom\'s soup. "Pick one with ambition," she said.' },
  sq_river_stone:  { name: 'Smooth Stone', kind: 'key', price: 0, desc: 'For Mom\'s soup. For flavor. Do NOT eat the stone. (Mom\'s capitals.)' },
  sq_salt:         { name: 'City Salt', kind: 'key', price: 0, desc: 'One packet of salt from a hot dog cart. Mom says city salt "has seen things."' },
  sq_union_form:   { name: 'Membership Form', kind: 'key', price: 0, desc: 'Local 212 associate membership application. Needs three rank-and-file signatures: park, suburb, job site.' },
  sq_ficus:        { name: 'Carl (Ficus)', kind: 'key', price: 0, desc: 'An office ficus named Carl. Has never seen the sun. Has seen a lot of PowerPoint.', useText: 'Carl leans toward the nearest window. Carl leans toward everything, a little.' },
  sq_sticky:       { name: 'Sticky Note', kind: 'key', price: 0, desc: 'A note between Ingrid and Stuart, 7F breakroom. The pen went through. It\'s mostly hole and feelings.', useText: 'You read the note again. It hasn\'t gotten nicer. Notes don\'t, on their own.' },
  sq_cone:         { name: 'Runaway Cone', kind: 'key', price: 0, desc: 'The fortieth cone. Found at the top of the scaffold, looking at the city. It leans toward you a little.' },
  sq_word:         { name: 'Unclaimed Word', kind: 'key', price: 0, desc: '"Thanks." Still in its wrapper. Nobody ever came back for it.', useText: 'You almost say it. You save it. It\'s for someone.' },
  sq_balloon:      { name: 'Red Balloon', kind: 'key', price: 0, desc: 'Tilly\'s balloon. Red. Slightly deflated. The face drawn on it is worried. It has reasons now.' },
  sq_bus_cap:      { name: 'Driver\'s Cap', kind: 'key', price: 0, desc: 'ROUTE 41. Blew into the park lost & found in 2009. Wearing it makes you feel like you know where you\'re going.' },
  sq_spare_key:    { name: 'Spare Key', kind: 'key', price: 0, desc: 'The spare key to the Fenwicks\' Buick. It means "we\'re in the car." It has always meant "we\'re in the car."' },
  sq_krisps_bag:   { name: 'Empty Krisps Bag', kind: 'key', price: 0, desc: 'KORVAC KRISPS. "Just Go Along With It." Empty. Evidence. Ranger Bev wants every one of these.', useText: 'You sniff the bag. You feel like agreeing with something. You decide not to.' },
  sq_card:         { name: 'Retirement Card', kind: 'key', price: 0, desc: '"HAPPY RETIREMENT HAL!" Needs signatures: Frankie, Cap\'n Murl, Prof. Glimm, and Marcel the mime.' },
  // --- gear & charms
  sq_pell_hat:       { name: 'Brown Hat', kind: 'gear', price: 0, stats: { def: 6, luck: 4 }, desc: 'Mr. Pell\'s hat. Thirty years of patience, mostly in the brim.' },
  sq_found_charm:    { name: 'Charm of Being Found', kind: 'charm', price: 0, stats: { off: 6, def: 6, spd: 6, guts: 6, luck: 6 }, desc: 'Item #1 in the Lost & Found ledger, returned. Whoever carries it is never quite lost.' },
  sq_friendology_phd:{ name: 'Honorary Doctorate', kind: 'charm', price: 0, stats: { luck: 10, guts: 5 }, desc: 'Doctor of Friendology (Hon.). Laminated. Does not qualify you to do surgery. Ask anyway.' },
  sq_cap_crown:      { name: 'Bottle Cap Crown', kind: 'charm', price: 0, stats: { def: 8, luck: 8 }, desc: 'Twelve caps, one crown. The currency of a better world, worn on the head.' },
  sq_tiny_anchor:    { name: 'Tiny Anchor', kind: 'charm', price: 0, stats: { def: 7, guts: 4 }, desc: 'Fernsby carved it out of a garden stake. "So you always come back." It is very heavy for its size.' },
  sq_invisible_box:  { name: 'Invisible Box', kind: 'charm', price: 0, stats: { def: 5 }, desc: 'You can\'t see it. It\'s there. It\'s protecting you, emotionally.' },
  sq_relish_bracelet:{ name: 'Relish Bracelet', kind: 'charm', price: 0, stats: { spd: 4, luck: 3 }, desc: 'Frankie\'s employee-of-the-month bracelet. Frankie is the only employee. You are now also the employee of the month.' },
  sq_racing_stripe:  { name: 'Racing Stripe', kind: 'charm', price: 0, stats: { spd: 8 }, desc: 'Peeled off Marjorie\'s shell with ceremony. Makes anything 4% faster, including thoughts.' },
  sq_marble_laurel:  { name: 'Marble Laurel', kind: 'gear', price: 0, stats: { def: 4, guts: 6 }, desc: 'Chipped off the statue of Clement Bellwether with his blessing. He said "ow" but in a proud way.' },
  sq_recipe_card:    { name: 'Recipe Card', kind: 'charm', price: 0, stats: { guts: 6, def: 3 }, desc: 'Great-Grandma\'s Lettuce Soup, in Mom\'s handwriting. Somehow you can feel her being proud of you.' },
  sq_union_card:     { name: 'Union Card', kind: 'charm', price: 0, stats: { def: 5, guts: 5 }, desc: 'Local 212, Associate Member. Entitles the bearer to solidarity, breaks, and crumbs.' },
  sq_chlorophyll_pin:{ name: 'Sunlight Pin', kind: 'charm', price: 0, stats: { def: 4, luck: 5, spd: 2 }, desc: 'Carl the ficus grew a leaf just for you. You had it laminated. Carl understands.' },
  sq_headphones:     { name: 'IT Headphones', kind: 'gear', price: 0, stats: { def: 8, spd: 4, guts: 3 }, desc: 'Nigel wore these through four reorganizations and didn\'t hear a single one. Blocks noise, memos and most bad news.' },
  sq_note_vest:      { name: 'Sticky Note Vest', kind: 'gear', price: 0, stats: { def: 9, luck: 4 }, desc: 'Six years of fridge notes, laminated. The ones on the outside say "PER MY LAST NOTE." The ones on the inside say "sorry."' },
  sq_hivis:          { name: 'Hi-Vis Vest', kind: 'gear', price: 0, stats: { def: 7, luck: 6 }, desc: 'Wanda\'s spare. Thirty percent more visible. Great for being found. Terrible for hide-and-seek.' },
  sq_bookmark:       { name: 'Loyal Bookmark', kind: 'charm', price: 0, stats: { guts: 8, luck: 6 }, desc: 'Spent forty years on page one of "A Book." It does not give up its place. Neither will you.' },
  sq_echo_shell:     { name: 'Echo Shell', kind: 'charm', price: 0, stats: { spd: 7, luck: 7, def: 2 }, desc: 'Hold it to your ear and it says "thanks." Twice. Once for you, once for the walls.' },
  sq_balloon_string: { name: 'Balloon String', kind: 'charm', price: 0, stats: { spd: 6, luck: 8 }, desc: 'Tilly says you take turns being in charge of the worrying. Today it\'s the string\'s turn.' },
  sq_cat_cardigan:   { name: 'Cat-Hair Cardigan', kind: 'gear', price: 0, stats: { def: 9, guts: 4 }, desc: 'Knitted by a worried woman. Covered in the hair of one cat from four households. Very warm. Judges you a little.' },
  sq_bus_pass:       { name: 'Route 41 Transfer', kind: 'charm', price: 0, stats: { spd: 10, luck: 2 }, desc: 'Fifteen years old, never used, technically still valid. Rhoda honors it on any bus, forever.' },
  sq_lanyard:        { name: 'Info Desk Lanyard', kind: 'charm', price: 0, stats: { guts: 6, luck: 6, def: 2 }, desc: 'It opens nothing. It never opened anything. But people trust you when you wear it.' },
  sq_crystal_ball:   { name: 'Empty Crystal Ball', kind: 'charm', price: 0, stats: { luck: 12, spd: 2 }, desc: 'A snow globe with the snow taken out. There\'s nothing in it. That was always the trick. Still works.' },
  sq_ranger_whistle: { name: 'Bev\'s Whistle', kind: 'charm', price: 0, stats: { guts: 9, def: 4, luck: 3 }, desc: 'You blow it when something\'s wrong. Bev blew it once, down the hall, at her boss. Still warm from the moment.' },
  sq_hal_hardhat:    { name: 'Hal\'s Hard Hat', kind: 'gear', price: 0, stats: { def: 10 }, desc: '41 years on the job. Covered in stickers. One says "I SURVIVED THE 1998 CONE SHORTAGE."' },
});

// Frankie's cart (opens once his delivery route is done)
register(SHOPS, {
  sq_frankie: {
    name: "Frankie's Franks", greeting: 'For you? Route-buddy prices. Which is the same prices, but warmer.',
    items: [],
  },
});
// resolved lazily: shared items may register after this file
Object.defineProperty(SHOPS.sq_frankie, 'items', { get: () => ['hotdog', 'burrito', 'juice', 'coffee', 'pbj', 'crumbs'].filter(i => ITEMS[i]) });

// ============================================================================ shared talk bits
// Signing Hal's retirement card. Returns true if it handled the conversation.
function* signHal(g, key, who, lines) {
  if (!g.has('sq_card') || g.flag('sq.hal.sig.' + key)) return false;
  yield g.say(who, lines);
  g.set('sq.hal.sig.' + key);
  const n = ['frankie', 'murl', 'glimm', 'marcel'].filter(k => g.flag('sq.hal.sig.' + k)).length;
  yield g.say(null, `(Signatures on Hal's card: ${n} of 4.)`);
  if (n === 4) sqToast(g, 'Card complete! Bring it to Hal at the job site.');
  return true;
}
// Signing the union form (rank-and-file pigeons). Returns true if handled.
function* signUnion(g, key, who, lines) {
  if (!g.has('sq_union_form') || g.flag('sq.union.sig.' + key)) return false;
  yield g.say(who, lines);
  g.set('sq.union.sig.' + key);
  const n = ['park', 'suburb', 'site'].filter(k => g.flag('sq.union.sig.' + k)).length;
  yield g.say(null, `(Signatures on the membership form: ${n} of 3.)`);
  if (n === 3) sqToast(g, 'Form signed! Bring it to Delegate Doris downtown.');
  return true;
}
// Hot dog delivery. Returns true if handled.
function* deliver(g, key, who, lines) {
  if (!g.has('sq_hotdog_order') || g.flag('sq.hotdog.' + key)) return false;
  g.take('sq_hotdog_order');
  g.set('sq.hotdog.' + key);
  yield g.say(null, `${leadName(g)} handed over a Hot Dog Order.`);
  yield g.say(who, lines);
  const n = ['gus', 'pam', 'lou'].filter(k => g.flag('sq.hotdog.' + k)).length;
  if (n === 3) sqToast(g, 'All hot dogs delivered! Back to Frankie.');
  else yield g.say(null, `(Deliveries: ${n} of 3.)`);
  return true;
}

// ============================================================================ 1. "BREAD" — the pigeon's name
// Mr. Pell (park, by the fountain) has fed the same pigeon for 30 years. What is its name?
// Walt (retired park pigeon) -> names are union records -> Delegate Doris (city, needs union card).
const PELL_LOOK = { skin: 'b', hair: '#d8d8d8', hairStyle: 'bald', hat: 'cap', hatColor: '#7a5a3a', shirt: '#8a7a5a', pants: '#4a4038', coat: true };
function* pellTalk(g) {
  if (g.flag('sq.pell.done')) {
    yield g.say('Mr. Pell', g.random([
      'Doug and I have a lot to catch up on. Thirty years of small talk. We\'re starting with the weather.',
      'He calls me Bread. I\'ve decided that\'s fine. I\'ve been called worse by people with hands.',
      'Doug, this is Shelly. Shelly, Doug. ...He knows. I just like saying it.',
      prog(g.state) >= 5
        ? 'They served me. At City Hall. Doug didn\'t believe it. He looked at me like I was bread that talked.'
        : 'Mornings, Doug. Then I go downtown and stand in a line. Since 1997. ...It\'s mostly standing.',
    ]));
    return;
  }
  if (g.flag('sq.pell.name')) {
    yield g.say('Mr. Pell', 'You\'re back. Your face has news on it.');
    yield g.say(null, `${leadName(g)} told him: the pigeon's name is Doug.`);
    yield g.emote('sq_pell', '...', 1.4);
    yield g.say('Mr. Pell', ['Doug.', '...Thirty years. I\'ve been saying "hey, buddy." He\'s been a Doug the whole time.']);
    yield g.emote('sq_doug', '♥');
    yield g.say('Mr. Pell', ['And what does Doug call me?', '...', 'Bread.', 'Ha! Well. That\'s fair. That\'s exactly fair.']);
    yield g.say('Mr. Pell', 'Here. I\'ve worn this hat every morning since 1994. Doug knows me by the hat. Now he knows me by the name, so you take it.');
    const ok = yield g.give('sq_pell_hat');
    if (!ok) return;
    if (ITEMS.birdseed) yield g.give('birdseed', 3);
    g.set('sq.pell.done');
    sqToast(g, '"Bread" complete!');
    return;
  }
  if (g.flag('sq.pell.start')) {
    yield g.say('Mr. Pell', staged(g.state, {
      0: 'Any luck with his name? Ask the other pigeons. They talk. Not to me, but they talk.',
      4: 'Any luck? A pigeon told me names are "union business." I didn\'t know there was a union. I\'ve never felt so on the outside of something.',
    }));
    return;
  }
  yield g.say('Mr. Pell', [
    'Morning. You see that pigeon? The gray one. With the one white toe.',
    'I\'ve fed him every morning for thirty years. Same bench, same bread, same pigeon.',
    'And I just realized this morning. I never asked his name.',
    'You\'re a turtle. I read that birds are dinosaurs. So you two are practically cousins. Would you ask him for me?',
  ]);
  g.set('sq.pell.start');
  sqToast(g, '"Bread": find out the name of Mr. Pell\'s pigeon.');
}
function* dougTalk(g) {
  yield g.say(g.flag('sq.pell.done') ? 'Doug' : 'Pigeon', g.flag('sq.pell.done')
    ? ['Coo. (Doug looks at Mr. Pell like he\'s the best bread in the world.)']
    : ['Coo.', '(The pigeon looks at you, then at Mr. Pell\'s bread, then back at you, in that order, forever.)']);
}
// Walt: retired park pigeon. Clue giver (Q1), union signer (Q11).
function* waltTalk(g) {
  if (yield* signUnion(g, 'park', 'Walt', ['An application? For a civilian? ...In my day we didn\'t let turtles in.', 'In my day we also didn\'t have the turtle who handled Gerald. (He signs with one foot. It\'s a beautiful signature. It\'s a footprint.)'])) return;
  if (g.flag('sq.union.done') && !g.flag('sq.union.break.park')) {
    g.set('sq.union.break.park');
    yield g.say('Walt', 'Union sibling! Take a break. Here. Crumbs. They\'re union crumbs. You can tell by the solidarity.');
    yield* reward(g, 'crumbs', 3, 10);
    return;
  }
  if (g.flag('sq.pell.start') && !g.flag('sq.pell.clue')) {
    yield g.say('Walt', [
      'You want the name of the fountain pigeon? The one the bread man feeds?',
      'Names are union business, pal. Rooftop Flock Local 212. Records office is downtown.',
      'And they don\'t open the records for civilians. You want a name, you get a card.',
    ]);
    g.set('sq.pell.clue');
    sqToast(g, '"Bread": the Pigeon Union downtown keeps the records. (Downtown opens later.)');
    return;
  }
  const wl = prog(g.state);
  yield g.say('Walt', staged(g.state, {
    0: ['I\'m retired. Thirty-one years on the trash-can beat. Now I just watch the young ones posting up.', 'They don\'t post up like we posted up.'],
    1: 'The Crew took the acorn? Course they did. That\'s the beat. Nothing personal. It\'s a little personal.',
    3: 'Goose stepped down, I hear. Good. Never trust management that honks.',
    5: 'Local 212 negotiated with a turtle and lost. My grandkids are calling it "the Shelly Accords."',
    8: 'Parade\'s coming. Union\'s marching in formation. I\'m marching in my own formation. It\'s a circle.',
  }));
  if (wl >= 1 && wl < 3 && g.inParty('hazel')) yield g.say('Hazel', 'STEVEN. His name is STEVEN. He\'s not "the acorn." He has a name and a -- he\'s very -- STEVEN.');
}

// ============================================================================ 11. LOCAL 212 associate membership
// Delegate Doris (city). After ch5: pay dues (3 crumbs or 30 coins), get form signed by
// Walt (park), Rosalie (suburb), Hank (job site). Reward: Union Card. Unlocks Q1 records.
function* dorisTalk(g) {
  const s = g.state;
  if (!done(s, 5)) {
    yield g.say('Delegate Doris', staged(s, {
      0: ['Delegate Doris, Local 212, Membership & Records.', 'We\'re in a dispute right now. Come back after the dispute.', '...You might be the dispute. Come back after you.'],
    }));
    if (g.flag('sq.pell.clue')) yield g.say('Delegate Doris', 'A name from the records? For a CIVILIAN? Ha. Coo. Ha.');
    return;
  }
  if (g.flag('sq.union.done')) {
    if (g.flag('sq.pell.start') && !g.flag('sq.pell.name') && !g.flag('sq.pell.done')) {
      yield g.say('Delegate Doris', ['A records request from a member in good standing. Normally that\'s a Form 27B/6. For you? A nod. (She nods.) Let\'s see.', 'Fountain pigeon. Gray. One white toe. Fed daily by man in brown hat, thirty years...']);
      yield g.wait(0.6);
      yield g.say('Delegate Doris', ['Here he is. Member since 1994. Perfect attendance at the bench.', 'His name is Doug.', 'There\'s a note in his file. Under "Preferred Human" he wrote: Bread.']);
      g.set('sq.pell.name');
      sqToast(g, '"Bread": the pigeon is named Doug! Tell Mr. Pell.');
      return;
    }
    if (!g.flag('sq.union.break.city')) {
      g.set('sq.union.break.city');
      yield g.say('Delegate Doris', 'Member! You\'re due a mandated break. I\'m mandating it. Here.');
      yield* reward(g, 'juice', 1, 20);
      return;
    }
    yield g.say('Delegate Doris', g.random([
      'Remember: a pigeon alone is a bird. A pigeon in a union is a lot of birds.',
      'Big Sal says hi. Big Sal says it with his whole chest.',
      'If anyone asks, you\'re management-adjacent. Don\'t let it go to your head. It went to Sal\'s head. Sal bought a tie. He wears it on his foot.',
      'Doris at Window One? No relation. We\'re both in records. It\'s a Doris thing.',
    ]));
    return;
  }
  if (g.flag('sq.union.applied')) {
    const n = ['park', 'suburb', 'site'].filter(k => g.flag('sq.union.sig.' + k)).length;
    if (n < 3) {
      yield g.say('Delegate Doris', [`${n} of 3 signatures. Rank-and-file only: one pigeon in the park, one in the suburb, one at the job site.`, 'Walt by the park fountain, Rosalie on a suburb rooftop, Hank on the site. They\'re easy to find. They want to be found. They want to be asked.']);
      return;
    }
    g.take('sq_union_form');
    yield g.say('Delegate Doris', ['Three signatures. One is a footprint. One is a footprint. One is... also a footprint. All valid.', 'By the power vested in me by me: welcome to Rooftop Flock Local 212, associate member.']);
    g.sfx('friend');
    const ok = yield g.give('sq_union_card');
    if (!ok) { g.state.give('sq_union_form'); return; }
    g.set('sq.union.done');
    sqToast(g, 'Joined Local 212! Union pigeons now give you breaks.');
    if (g.flag('sq.pell.start') && !g.flag('sq.pell.done')) yield g.say('Delegate Doris', 'And now that you\'re a member... you had a records request?');
    return;
  }
  yield g.say('Delegate Doris', [
    'You. The turtle who got Big Sal a quorum. Dot, Lou AND Frankie, in one room.',
    'Nobody makes quorum. Not even Sal.',
    'We\'d like to offer you associate membership. Benefits include solidarity, breaks, and access to the records office.',
  ]);
  const r = yield g.ask('Delegate Doris', 'Dues are 3 Crumbs. Or 30 coins. We\'re flexible. We\'re a union.', ['Pay 3 Crumbs', 'Pay 30 coins', 'Not now']);
  if (r === 0 && g.count('crumbs') >= 3) g.take('crumbs', 3);
  else if (r === 1 && s.coins >= 30) g.coins(-30);
  else {
    yield g.say('Delegate Doris', r === 2 ? 'Take your time. Solidarity is patient. Solidarity has a lot of meetings.' : 'Can\'t cover dues? Solidarity understands. Solidarity is also broke.');
    return;
  }
  const ok = yield g.give('sq_union_form');
  if (!ok) return;
  g.set('sq.union.applied');
  yield g.say('Delegate Doris', 'Get three rank-and-file signatures: park, suburb, job site. Walt, Rosalie, Hank. Go on. Organize.');
  sqToast(g, 'Local 212: get the form signed by pigeons in the park, suburb and job site.');
}
function* beverlyTalk(g) {
  if (yield* signUnion(g, 'suburb', 'Rosalie', ['Sign? For the turtle? Yes. Absolutely. I\'ve been waiting my whole life for somebody to ask me to sign something.', '(Rosalie signs with tremendous flourish. It is a footprint. It has a little curl on it.)'])) return;
  if (g.flag('sq.union.done') && !g.flag('sq.union.break.suburb')) {
    g.set('sq.union.break.suburb'); yield g.say('Rosalie', 'Union break! I saved you a cookie. I found it. Don\'t ask where. A lawn.');
    yield* reward(g, 'cookie', 2, 10); return;
  }
  yield g.say('Rosalie', staged(g.state, {
    0: 'I live on the satellite dish. I get all the channels. In my feet.',
    2: 'The sprinklers can\'t get me up here. The HOA has no jurisdiction over the sky. I checked. I read the bylaws. All of them. I have time.',
    5: 'Local 212 Suburban Chapter. Membership: me. Meetings: constant.',
  }));
}
function* hankTalk(g) {
  if (yield* signUnion(g, 'site', 'Hank', ['A union form? On a job site? You know where you are, right?', 'Good. Give it here. (Hank signs. Then he signs Hal\'s hard hat, out of habit. Then a cone.)'])) return;
  if (g.flag('sq.union.done') && !g.flag('sq.union.break.site')) {
    g.set('sq.union.break.site'); yield g.say('Hank', 'Mandatory break, sibling. Fifteen minutes. Here\'s a sandwich somebody left on a girder in 2019. Kidding. It\'s fresh. It\'s from today\'s girder.');
    yield* reward(g, 'pbj', 1, 15); return;
  }
  yield g.say('Hank', staged(g.state, {
    0: 'Hank. Local 212, Job Site Liaison. I liaise. Mostly with sandwiches. The sandwiches have been very receptive.',
    6: 'Rex keeps a clipboard nobody\'s allowed to read. I read it. Upside down. From a girder. It said DIG IT. I didn\'t like how it said it.',
    8: 'They\'re filling the hole back in. I\'m supervising. Nobody asked me to. That\'s leadership.',
  }));
}

// ============================================================================ 2. THE LONG WAY HOME — lost & found trade chain
// Ned (park) frisbee -> Mr. Pruitt (suburb) kite -> Desmond (city) mitten
// -> Lorraine (job site) snow globe -> the Clerk of Lost Things (underground). Reward: Charm of Being Found.
function* louTalk(g) {
  if (yield* deliver(g, 'lou', 'Lost & Found Ned', ['A hot dog. For me? Someone remembered me?', 'Thirty years of finding things for people. First time anything found me. ...It\'s got relish. I hate relish. I\'m going to treasure it.'])) return;
  if (yield* nedBusCap(g)) return;
  if (g.flag('sq.trade.done')) { yield g.say('Lost & Found Ned', 'The snow globe went home? To 1893? ...You know what, I\'m not going to ask. I\'m just going to feel good.'); return; }
  if (g.flag('sq.trade.1')) {
    yield g.say('Lost & Found Ned', [
      'How\'s the frisbee? Somebody needs it. I can feel it. Maybe a dog. Maybe a dad. Same thing, at a barbecue.',
      'Try the suburb, north of here. Somebody up there grills every day like it\'s a holiday nobody else knows about.',
    ]);
    return;
  }
  yield g.say('Lost & Found Ned', [
    'Retired lifeguard. Bev keeps the real lost & found, in the station. I run the pond one. It\'s a box. I sit next to the box.',
    'This frisbee\'s been in the box since 1994. Nobody came. Thirty years. I can\'t look at it anymore.',
    'Things want to be somewhere. Take it. Find it somebody who needs a frisbee.',
  ]);
  const ok = yield g.give('sq_frisbee');
  if (!ok) return;
  g.set('sq.trade.1');
  sqToast(g, '"The Long Way Home": find someone who wants an Old Frisbee.');
}
function* pruittTalk(g) {
  if (g.has('sq_frisbee')) {
    yield g.say('Mr. Pruitt', ['Is that a FRISBEE?', 'Commissioner! COMMISSIONER! ...My dog. He\'s asleep under the deck. He\'s been asleep since the sprinklers got deputized. A frisbee could bring him back.']);
    const r = yield g.ask('Mr. Pruitt', 'Trade you for this kite. The kite and my tree have a relationship I\'m not part of.', ['Trade', 'Keep the frisbee']);
    if (r !== 0) { yield g.say('Mr. Pruitt', 'Respect. A frisbee is a commitment. You throw it, and then you have to see it through.'); return; }
    if (!swap(g, 'sq_frisbee', 'sq_kite')) { yield g.say(null, 'The bag is too full to trade. (Make some room and come back.)'); return; }
    g.set('sq.trade.2');
    yield g.say(null, `${leadName(g)} traded the Old Frisbee for a Tangled Kite!`);
    yield g.say('Mr. Pruitt', ['COMMISSIONER! FETCH!', '...He\'s looking at it. That counts. That\'s a start.', 'Kite\'s yours. Downtown types love kites. They look up at \'em on lunch break and feel things.']);
    sqToast(g, '"The Long Way Home": someone downtown might want a kite.');
    return;
  }
  if (g.flag('sq.trade.2')) { yield g.say('Mr. Pruitt', 'Commissioner fetched the frisbee once. Once! Then lay down on it. It\'s his now. He\'s a dog with property.'); return; }
  yield g.say('Mr. Pruitt', staged(g.state, {
    0: ['I grill every day. Burgers, corn, feelings. The HOA says no open flames after 6. My wife Darlene IS the HOA. I say it\'s 5:59 somewhere. She lets it go. That\'s marriage.', 'My dog Commissioner hasn\'t played since the sprinklers started. If I had a frisbee... ah, never mind.'],
    2: ['Gnomes are back on their lawns. They wave now. I wave back. Nobody knows what we\'re waving about.', 'Commissioner still won\'t play. If only I had a frisbee.'],
  }));
}
function* desmondTalk(g) {
  if (g.has('sq_kite')) {
    yield g.say('Desmond', ['Is that a kite.', 'I haven\'t held a kite since I was nine. Then I got a job. Then I got a better job. Then I got this job.', 'I want to hold something that wants to leave.']);
    const r = yield g.ask('Desmond', 'I\'ll trade you. I have... a mitten. I\'ve had it in my briefcase for six years. I don\'t know whose.', ['Trade', 'Not yet']);
    if (r !== 0) { yield g.say('Desmond', 'I understand. I\'ll just keep looking at the sky. On my lunch. For fourteen minutes.'); return; }
    if (!swap(g, 'sq_kite', 'sq_mitten')) { yield g.say(null, 'The bag is too full to trade. (Make some room and come back.)'); return; }
    g.set('sq.trade.3');
    yield g.say(null, `${leadName(g)} traded the Tangled Kite for a Single Mitten!`);
    yield g.say('Desmond', ['I couldn\'t throw it away. Throwing it away would be admitting something.', 'Somebody\'s hands are cold. Somebody on a site, maybe. People who work outside have the coldest hands. And the warmest... no. Just the coldest hands.']);
    sqToast(g, '"The Long Way Home": someone with cold hands at the job site?');
    return;
  }
  if (g.flag('sq.trade.3')) { yield g.say('Desmond', 'I flew the kite on the roof. Security came up. I said "look." He looked. We both took a long lunch.'); return; }
  yield g.say('Desmond', staged(g.state, {
    0: ['Fourteen-minute lunch. I eat in nine. The other five I sit here and look at the sky.', 'You ever want to just... fly a kite? No. Sorry. Forget it. Back to the spreadsheets.'],
    5: 'My company got bought by a company that got bought by Lumen. I\'m in synergy now. I don\'t know what I do. I look at the sky more.',
    8: 'I quit. I make kites now. I\'ve sold one. To myself. It\'s a start.',
  }));
}
function* lorraineTalk(g) {
  if (g.has('sq_mitten')) {
    yield g.say('Lorraine', ['A mitten. A LEFT mitten.', 'Thirty-one winters on the crane. Right hand\'s fine, it\'s on the stick. Left hand just hangs out the window. Frozen. Every winter.']);
    const r = yield g.ask('Lorraine', 'Trade you. Found something in the dirt yesterday. It\'s weird. I don\'t like weird.', ['Trade', 'Not yet']);
    if (r !== 0) { yield g.say('Lorraine', 'Fine. My left hand will just keep being a popsicle. It\'s fine. It\'s character.'); return; }
    if (!swap(g, 'sq_mitten', 'sq_snowglobe')) { yield g.say(null, 'The bag is too full to trade. (Make some room and come back.)'); return; }
    g.set('sq.trade.4');
    yield g.say(null, `${leadName(g)} traded the Single Mitten for an Old Snow Globe!`);
    yield g.say('Lorraine', ['The drill brought it up. It\'s the park. But old. There\'s a fountain in it I\'ve never seen.', 'Shake it and it snows. In July. Down there.', 'Things like that belong somewhere. Deeper than here, I think. I don\'t know why I think that.']);
    sqToast(g, '"The Long Way Home": the snow globe belongs somewhere deep.');
    return;
  }
  if (g.flag('sq.trade.4')) { yield g.say('Lorraine', 'Left hand: warm. First time since \'93. I keep holding things just to feel it. I held a cone for an hour.'); return; }
  yield g.say('Lorraine', staged(g.state, {
    0: ['Lorraine. Crane. Thirty-one years. The crane and I don\'t talk. We don\'t need to.', 'My left hand\'s so cold. Hangs out the window all day. If I had a mitten... a left one... eh.'],
    7: 'Shaft\'s open. They want me to lower a cage down it. I said "after you." Nobody went first. We\'re all still standing here.',
  }));
}
function* clerkTalk(g) {
  if (g.has('sq_snowglobe')) {
    yield g.say('The Archivist', ['...', 'Is that...', 'ITEM NUMBER ONE.']);
    yield g.emote('sq_clerk', '!');
    yield g.say('The Archivist', [
      'Snow globe. Lost 1893. By a little girl named Clementine, at the opening of the very first fountain. She cried for a week.',
      'It was the first thing the park ever lost. The first thing the park ever KEPT. Everything else down here came after it.',
      'Every mitten. Every kite. Every frisbee. They\'re all waiting. But this one waited longest.',
    ]);
    g.take('sq_snowglobe');
    g.set('sq.trade.done');
    yield g.say('The Archivist', ['I can close the first page of the ledger now.', 'Take this. It belonged to nobody. That means it\'s been waiting for you.']);
    yield g.give('sq_found_charm');
    sqToast(g, '"The Long Way Home" complete!');
    return;
  }
  yield g.say('The Archivist', g.flag('sq.trade.done')
    ? ['Ledger page one: RETURNED.', 'Page two is a single sock from 1894. I have a good feeling about page two.']
    : ['The Archivist. Time capsule, 1957. Buried by the Bellwether Elementary class of \'57, who promised to come back. Nobody came back. So I keep the ledger.', 'Mitts handles the counter. I handle the past. The ledger goes back to 1891, and item number one is still missing.', 'A snow globe. If you ever see a snow globe... no. Nobody ever does.']);
}

// ============================================================================ 3. PROFESSOR OF FRIENDOLOGY (suburb)
// Rewards at 5 / 10 / 15 befriended pals (state.pals).
function* glimmTalk(g) {
  if (yield* signHal(g, 'glimm', 'Prof. Glimm', ['A retirement card! Retirement is the final frontier of friendship: being friends with time.', '(She signs "Dr. Ottoline Glimm, PhD (Friendology, pending)." It takes up half the card.)'])) return;
  const n = Object.keys(g.state.pals || {}).filter(k => g.state.pals[k]).length;
  const tiers = [[5, 'sq.friend.5'], [10, 'sq.friend.10'], [15, 'sq.friend.15']];
  if (!g.flag('sq.friend.met')) {
    g.set('sq.friend.met');
    yield g.say('Prof. Glimm', [
      'Ah! A field researcher! Dr. Ottoline Glimm, Chair of Friendology at Bellwether Community College. Online campus.',
      'Friendology is the rigorous study of making friends with things that initially want to fight you.',
      'I\'ve written eleven papers. Nobody has read them. That\'s fine. That\'s the field.',
      'Fill your Friend Book. Come show me at 5, 10 and 15 friends. I will reward you with things I have lying around and academic praise.',
    ]);
    sqToast(g, 'Friendology: show Prof. Glimm 5, 10 and 15 friends.');
  }
  let gave = false;
  for (const [need, f] of tiers) {
    if (g.flag(f) || n < need) continue;
    gave = true;
    if (need === 5) {
      yield g.say('Prof. Glimm', ['FIVE friends! Statistically, that\'s more than most adults. I\'m most adults.', 'Here: premium snacks. For research purposes. The research is "do they like snacks." They do.']);
      yield* reward(g, 'gourmet', 2, 40); yield* pay(g, 100);
    } else if (need === 10) {
      yield g.say('Prof. Glimm', ['TEN. My hypothesis was that you\'d get bored at seven. My hypothesis was rude.', 'Take this bracelet. I made it during a faculty meeting. I made forty.']);
      yield* reward(g, 'friendship_bracelet', 1, 150);
    } else {
      yield g.say('Prof. Glimm', ['Fifteen friends. FIFTEEN.', 'By the authority vested in me by a website, I hereby confer upon you...', 'An Honorary Doctorate in Friendology. You are now Doctor Shelly. Please do not perform any surgeries.']);
      if (g.inParty('spike')) yield g.say('Spike', 'Three Best In Shows and nobody ever once called me Doctor. ...Congratulations. I mean it. Don\'t look at me.');
      yield g.give('sq_friendology_phd');
    }
    g.set(f);
  }
  if (gave) { if (g.flag('sq.friend.15')) sqToast(g, 'Friendology complete! Dr. ' + leadName(g) + '.'); return; }
  const next = tiers.find(([need, f]) => !g.flag(f));
  if (!next) {
    yield g.say('Prof. Glimm', g.random([
      `${n} friends, Doctor. I\'m drafting paper twelve about you. It\'s mostly exclamation points.`,
      'A colleague asked me what Friendology is good for. I said "look around." He looked. He made a friend. It was me.',
    ]));
    return;
  }
  yield g.say('Prof. Glimm', [`Current count: ${n} friend${n === 1 ? '' : 's'}. Next milestone: ${next[0]}.`, g.random([
    'Remember: tire them out gently, then offer a snack. Friendship is mostly timing. And snacks.',
    'Every creature you scuffle with is a friend who hasn\'t had their snack yet.',
    'The pigeons are the easy ones. The geese are a monarchy. I tried to befriend one. He knighted me, then un-knighted me. I still don\'t know what I did.',
  ])]);
}

// ============================================================================ 4. BOTTLE CAPS (12 hidden, Cap'n Murl at the pond)
const CAP_REWARDS = [[3, 'sundae', 2], [6, 'lucky_dice', 1], [9, 'gold_bowtie', 1], [12, 'sq_cap_crown', 1]];
function capsFound(s) { let n = 0; for (let i = 1; i <= 12; i++) if (s.flag('sq.cap' + i)) n++; return n; }
let CAP_SITES = [];   // [{i, map, region}] filled at the bottom
function* murlTalk(g) {
  if (yield* signHal(g, 'murl', "Cap'n Murl", ['Retirement! Hal\'s got the right idea. I retired in 1988. Best decision. Been collecting caps ever since.', '(He signs with a bottle cap pressed in wax. Then he takes the cap back.)'])) return;
  if (!g.flag('sq.cap.met')) {
    g.set('sq.cap.met');
    yield g.say("Cap'n Murl", [
      'Ahoy. Cap\'n Murl. Bottle caps, not boats. I get seasick in the bath.',
      'Twelve rare caps have washed up all over Bellwether over the years. Park, suburb, downtown, deeper than that.',
      'Bring \'em to me. I don\'t keep them. I just like to hold them for a second. Then I give you something for your trouble.',
    ]);
    sqToast(g, 'Bottle Caps: find 12 caps hidden in presents around the world.');
  }
  const handed = Math.max(0, Math.min(12, Number(g.flag('sq.cap.handed')) || 0));
  const have = g.count('sq_cap');
  if (have > 0) {
    g.take('sq_cap', have);
    const total = handed + have;
    g.set('sq.cap.handed', total);
    yield g.say("Cap'n Murl", [`${have} cap${have > 1 ? 's' : ''}! Let me hold \'em.`, '...', `Okay. Done. That\'s ${total} of 12. I\'ve put them in the Cap Vault. The Cap Vault is this jar.`]);
    for (const [need, id, n] of CAP_REWARDS) {
      const f = 'sq.cap.r' + need;
      if (total >= need && !g.flag(f)) {
        g.set(f);
        yield g.say("Cap'n Murl", need === 12
          ? ['ALL TWELVE. In forty years of capping I never... I made you something.', 'A crown. Of caps. Don\'t wear it near the fountain. Gerald gets territorial about crowns.']
          : `${need} caps! That\'s a milestone. Milestones get prizes. That\'s capitalism. Cap-italism. I\'m sorry.`);
        yield* reward(g, id, n, 80);
      }
    }
    if (total >= 12) sqToast(g, 'Bottle Caps complete!');
    return;
  }
  if (handed >= 12) { yield g.say("Cap'n Murl", 'Twelve caps in the jar. I sleep next to the jar now. My doctor says that\'s "a lot." My doctor doesn\'t have a jar.'); return; }
  // hint: which regions still have caps
  const left = {};
  for (const c of CAP_SITES) if (!g.flag('sq.cap' + c.i)) left[c.region] = (left[c.region] || 0) + 1;
  const where = Object.entries(left).map(([r, n]) => `${n} ${REGION_NAME[r] || r}`).join(', ');
  yield g.say("Cap'n Murl", [`${handed} of 12 in the jar. My cap-sense is tingling...`, where ? `I\'m sensing: ${where}. Look in the out-of-the-way corners. Caps hate attention.` : 'You\'ve found them all! Bring \'em here, come on!']);
}
const REGION_NAME = { park: 'in the park', suburb: 'in the suburb', city: 'downtown', construction: 'at the job site', lumen: 'up in the Lumen tower', under: 'way, way down' };

// ============================================================================ 5. FERNSBY WANTS TO SEE THE OCEAN (suburb gnome)
// Two Ocean Postcards (Mom via any phone; Frankie's postcard rack) + a Seashell (buried fountain).
function* fernsbyTalk(g) {
  const s = g.state;
  if (!done(s, 2)) {
    yield g.say('Gnome', staged(s, { 0: ['(The gnome is holding a tiny picket sign: "EQUAL DIRT FOR EQUAL WORK.")', 'Not now. Solidarity. Ask me after the strike.'] }));
    return;
  }
  if (g.flag('sq.gnome.done')) {
    yield g.say('Fernsby', g.random([
      'I hold the shell up every night. The ocean says "ohhh." I say "I know." We understand each other.',
      'I\'ve put the postcards on my lawn. Facing outward. So the other gnomes can see where I\'ve been. Which is here.',
    ]));
    return;
  }
  if (!g.flag('sq.gnome.start')) {
    yield g.say('Fernsby', [
      'Fernsby. Lawn 14. Forty-four years facing the same birdbath.',
      'Since the strike, I\'ve been thinking. About the big things. And the biggest thing is the ocean.',
      'I\'ve never seen it. I\'ve never been past the curb. Could you... bring me the ocean? A bit of it? Pictures? A sound?',
    ]);
    g.set('sq.gnome.start');
    sqToast(g, 'Fernsby: bring ocean postcards and something that sounds like the sea.');
    return;
  }
  const pc = g.count('sq_postcard'), shell = g.has('sq_seashell');
  if (pc >= 2 && shell) {
    g.take('sq_postcard', pc); g.take('sq_seashell');
    yield g.say(null, `${leadName(g)} showed Fernsby the postcards.`);
    yield g.say('Fernsby', ['It\'s so... BLUE. I thought it would be blue. I didn\'t think it would be THIS blue.', 'And this one has a pelican. I didn\'t know about pelicans. I\'ve been sitting here not knowing about pelicans.']);
    yield g.say(null, `${leadName(g)} held the seashell up to Fernsby's ear.`);
    yield g.wait(1.2);
    yield g.say('Fernsby', ['...', 'It\'s saying "ow." No. Wait.', 'It\'s saying "ohhh."', 'That\'s the ocean. That\'s the ocean, isn\'t it.']);
    if (g.inParty('quack')) yield g.say(null, '(Quack has seen the real ocean. Quack decides not to mention how much bigger it is.)');
    yield g.emote('sq_fernsby', '♥');
    yield g.say('Fernsby', 'Take this. I carved it from a garden stake during the strike. An anchor. So you always come back. It\'s heavy for its size. So am I.');
    yield g.give('sq_tiny_anchor');
    yield* pay(g, 150);
    g.set('sq.gnome.done');
    sqToast(g, '"Fernsby Sees the Ocean" complete!');
    return;
  }
  const need = [];
  if (pc < 2) need.push(`${2 - pc} more postcard${2 - pc > 1 ? 's' : ''} (Shelly\'s mom lives by the ocean... and city carts sell postcards)`);
  if (!shell) need.push('something that sounds like the ocean (something very old and deep might have a shell)');
  yield g.say('Fernsby', ['Any ocean yet? I\'ve been practicing my face for when I see it. This is it. (No change.)', 'Still need: ' + need.join('; and ') + '.']);
}

// ============================================================================ 6. MARCEL THE MIME (city) — the invisible box
function* marcelTalk(g) {
  if (yield* signHal(g, 'marcel', null, ['(Marcel mimes taking the card. He mimes a pen. He mimes signing it with enormous feeling.)', '(He hands it back. It looks exactly the same.)', '(He nods. It\'s signed. You believe him.)'])) return;
  if (g.flag('sq.mime.done')) {
    yield g.say(null, g.random([
      '(Marcel mimes leaning on the invisible box. He mimes it collapsing. He looks at you, betrayed. You didn\'t do anything. Or did you.)',
      '(Marcel mimes a phone call. It\'s for you. You take it. It\'s silence. It\'s the nicest call you\'ve had all day.)',
      '(Marcel mimes a wall. Then a door in the wall. Then he walks through the door and waves from the other side. It\'s the same side.)',
      '(Marcel points at the mime in the square, then mimes a very small violin. The feud continues. Silently.)',
    ]));
    return;
  }
  if (!g.flag('sq.mime.start')) {
    yield g.say(null, [
      '(A second mime. Not the one in the square. This one glances over at the other mime and makes a tiny, bitter gesture. Mime beef. Nobody will ever know what it\'s about.)',
      '(He is struggling with a large, invisible box. It is clearly very heavy. It is clearly not there.)',
      '(He sees you. He points at the box. He points at you. He points at the other end of the box.)',
    ]);
    const r = yield g.ask('(Help the mime?)', ['Grab the other end', 'Point out there is no box']);
    if (r === 1) { yield g.say(null, ['(You gesture at the empty air.)', '(The mime gasps silently. He covers the box\'s ears. You have hurt the box.)']); return; }
    g.set('sq.mime.start');
    sqToast(g, 'Help Marcel the mime move his invisible box.');
  }
  // three silent steps; each needs the right call
  const steps = [
    ['(You both lift. The mime\'s face says this is very heavy. How do you lift?)', ['With your back', 'With your knees', 'With your mind'], 1,
      '(You lift with your knees. The mime nods, deeply impressed by your workplace safety.)', '(The mime mimes a sharp pain in his lower back. He glares at you. He mimes reading you a pamphlet.)'],
    ['(You reach an invisible doorway. It is narrow. The box is wide.)', ['Pivot', 'Push harder', 'Go around'], 0,
      '(PIVOT. PIVOT. The mime mimes shouting PIVOT. You pivot. The box fits.)', '(You push. The box gets stuck in the invisible doorframe. The mime mimes calling a contractor.)'],
    ['(You arrive. Where should the box go?)', ['Right here', 'On top of the other invisible boxes', 'Back where it started'], 1,
      '(You stack it on the invisible pile. It wobbles. It holds. The mime mimes wiping a single tear.)', '(The mime points at the floor. There\'s already an invisible box there. You\'ve stacked it on his invisible cat.)'],
  ];
  for (const [q, ch, right, yes, no] of steps) {
    const r = yield g.ask(q, ch);
    if (r !== right) { yield g.say(null, [no, '(He mimes resetting the box to the start. Try again any time.)']); return; }
    yield g.say(null, yes);
  }
  yield g.say(null, ['(The mime shakes your hand. He hands you something. You look at your hand. There is nothing in it.)', '(He mimes that it\'s a box. A small invisible box. For you.)']);
  const ok = yield g.give('sq_invisible_box');
  if (!ok) return;
  yield g.say(null, '(It\'s in the bag. Probably. You can\'t check. Checking would be rude.)');
  yield* pay(g, 60);
  g.set('sq.mime.done');
  sqToast(g, '"The Invisible Box" complete!');
}

// ============================================================================ 7. FRANKIE'S HOT DOG ROUTE (city)
// Deliver 3 orders: Otis (city bus stop), Patrice (suburb hedge), Ned (park lost & found).
// Also: postcard rack (Q5), city salt (Q10), Hal's card signature (Q13), and his shop afterwards.
function* frankieTalk(g) {
  const s = g.state;
  if (yield* signHal(g, 'frankie', 'Frankie', ['Hal! Hal\'s retiring? Hal bought a dog from me every day for nineteen years. Mustard, no bun. Mustard, no dog, the last few years.', '(Frankie signs in mustard. It\'s legible. He\'s been practicing.)'])) return;
  // Mom's salt
  if (g.flag('sq.mom.start') && !g.flag('sq.mom.done') && !g.has('sq_salt') && !g.flag('sq.mom.gotSalt')) {
    yield g.say('Frankie', 'Salt? For your MOTHER? For SOUP? Take it. Take two. No, take one, that\'s the rule, one packet per mother.');
    if (yield g.give('sq_salt')) g.set('sq.mom.gotSalt');
    return;
  }
  // postcards
  if (g.flag('sq.gnome.start') && !g.flag('sq.gnome.done') && !g.flag('sq.gnome.frankie')) {
    yield g.say('Frankie', 'Postcards? I got a rack. "Greetings From Bellwether Bay." There\'s no bay. It\'s a picture of a real ocean. I don\'t know which one. Nobody\'s complained.');
    if (g.flag('sq.hotdog.done')) yield g.say('Frankie', 'For you, route-buddy? Free.');
    else {
      const r = yield g.ask('Frankie', 'Ten coins.', ['Buy (10 coins)', 'No thanks']);
      if (r !== 0) return;
      if (s.coins < 10) { yield g.say('Frankie', 'You\'re short. I respect that. I\'m also short.'); return; }
      g.coins(-10);
    }
    if (yield g.give('sq_postcard')) g.set('sq.gnome.frankie');
    return;
  }
  if (g.flag('sq.hotdog.done')) {
    const r = yield g.ask('Frankie', g.random(['Route-buddy! What\'ll it be?', 'My best courier! The dogs are hot. The prices are warm.']), ['Shop', 'Chat', 'Bye']);
    if (r === 0) { yield g.shop('sq_frankie'); return; }
    if (r === 1) yield g.say('Frankie', staged(s, {
      0: 'Thirty years at this corner. I\'ve seen the city change. I\'ve seen the pigeons unionize. I\'ve seen a raccoon run for office and win.',
      5: 'There\'s a union pigeon on the roof named Frankie. No relation. We had a meeting about it. He brought a gavel.',
      6: 'Lumen tried to buy my corner. I said the corner\'s not for sale. They said everything is for sale. I gave \'em a hot dog. They left confused. That\'s a win.',
      8: 'Parade route goes right past the cart! Best day of the year. I bought extra mustard. I bought ALL the mustard.',
    }));
    return;
  }
  if (g.flag('sq.hotdog.start')) {
    const n = ['gus', 'pam', 'lou'].filter(k => g.flag('sq.hotdog.' + k)).length;
    if (n < 3) {
      if (!g.has('sq_hotdog_order')) {
        yield g.say('Frankie', 'You lost the orders? ...You ATE the orders? Okay. Okay. Breathe, Frankie. Here. New ones. This is coming out of your heart, not your wallet.');
        g.state.give('sq_hotdog_order', 3 - n);
      }
      yield g.say('Frankie', `${n} of 3 delivered. Otis at the bus stop here downtown, Patrice in the suburb (she\'s hiding in a hedge, don\'t ask), and Ned at the park lost & found.`);
      return;
    }
    yield g.say('Frankie', ['All three?! Otis? Patrice? NED? Ned never gets anything!', 'You\'re a natural. You\'ve got courier legs. Short ones. But reliable.']);
    yield g.give('sq_relish_bracelet');
    yield* pay(g, 120);
    g.set('sq.hotdog.done');
    yield g.say('Frankie', 'And from now on, you shop at my cart, you get route-buddy treatment. Which is the same prices but I say your name like I mean it.');
    sqToast(g, '"Frankie\'s Route" complete! Frankie\'s cart is now a shop.');
    return;
  }
  yield g.say('Frankie', [
    'Frankie. Frankie\'s Franks. Since 1994. The cart is older than the corner. Long story.',
    'I got three standing orders and no legs to run \'em. Well, I got legs. They don\'t leave the cart. Legal reasons.',
  ]);
  const r = yield g.ask('Frankie', 'You deliver three dogs for me? Otis downtown, Patrice in the suburb, Ned at the park?', ['Sure', 'Not now']);
  if (r !== 0) { yield g.say('Frankie', 'No problem. The dogs will wait. That\'s the thing about hot dogs. They wait.'); return; }
  const ok = yield g.give('sq_hotdog_order', 3);
  if (!ok) return;
  g.set('sq.hotdog.start');
  sqToast(g, '"Frankie\'s Route": deliver hot dogs to Otis (downtown), Patrice (suburb) and Ned (park).');
}
function* gusTalk(g) {
  if (yield* deliver(g, 'gus', 'Otis', ['Frankie\'s! Thank you. I\'ve been waiting for the 41 since Tuesday.', 'Not this Tuesday. A Tuesday.'])) return;
  if (g.flag('sq.bus.done')) {
    yield g.say('Otis', g.random([
      'I ride the 41 every day now. Around the block, past the park, and back. Best commute of my life. Never late. Neither is the bus. Since Tuesday.',
      'Rhoda lets me ring the bell. I ring it at every stop. Nobody gets off. We just like the bell.',
    ]));
    return;
  }
  if (g.flag('sq.bus.capped')) { yield* busPayoff(g); return; }
  if (g.flag('sq.bus.start')) { yield* busOffer(g); return; }
  yield g.say('Otis', staged(g.state, {
    0: 'Waiting for the 41. It\'ll come. Some people have faith. I have a bus schedule from 2009. Same thing, but laminated.',
    5: 'Still waiting for the 41. The 14 keeps going by, full of turtles. A guy said the 41 was "re-imagined." I\'m re-imagining it coming.',
    8: 'They\'re running a special bus for the parade. The 41! The 41 is coming! ...It\'s a float. I\'ll take it.',
  }));
  yield* busOffer(g);
}
function* pamTalk(g) {
  if (yield* deliver(g, 'pam', 'Patrice', ['A hot dog? In THIS economy? In THIS hedge?', 'Thank you. Please don\'t tell the HOA where I am. I\'m the treasurer. They want an audit. I want a hedge.'])) return;
  yield g.say('Patrice', staged(g.state, {
    0: ['Shh. I\'m the HOA treasurer. I\'m hiding.', 'The sprinklers want a quarterly report. The sprinklers can\'t READ. That\'s what scares me.'],
    2: 'The sprinklers calmed down. I\'m still in the hedge. I\'ve gotten comfortable. I have a little shelf now.',
    8: 'I\'m coming out for the parade. Then I\'m going right back in. It\'s a good hedge. It\'s MY hedge.',
  }));
}

// ============================================================================ 8. MARJORIE QUICKLY, RACING SNAIL (park)
const RACE_TIERS = [
  { need: 0, speed: 2, title: 'the Fountain Cup', prize: 'tiny_skates' },
  { need: 3, speed: 3, title: 'the Duck Pond Derby', prize: 'sports_socks' },
  { need: 6, speed: 4, title: 'the Bellwether Grand Prix', prize: 'sq_racing_stripe' },
];
function* marjorieTalk(g) {
  const s = g.state;
  const won = Math.max(0, Math.min(RACE_TIERS.length, Number(g.flag('sq.snail.won')) || 0));
  if (won >= 3) {
    yield g.say('Marjorie', g.random([
      'Champion. You\'re the champion. I\'ve accepted it. I\'m training for nothing now. It\'s very freeing.',
      'I\'m taking up gardening. Very slow. Very satisfying. I\'m the fastest gardener I know.',
    ]));
    return;
  }
  const tier = RACE_TIERS[won];
  if (prog(s) < tier.need) {
    yield g.say('Marjorie', ['I\'m training. You\'ll see. Next time I\'ll be faster.', '(She is doing slow lunges. Each lunge takes a full minute.)']);
    return;
  }
  if (!g.flag('sq.snail.met')) {
    g.set('sq.snail.met');
    yield g.say('Marjorie', [
      'Marjorie Quickly. Fastest snail in Bellwether. I\'ve never lost a race. I\'ve never been in a race. Nobody would race me.',
      'Then I saw you. A turtle. A worthy opponent. Finally.',
    ]);
  }
  const r = yield g.ask('Marjorie', won ? `Rematch. This time it\'s ${tier.title}. Three legs. Ready?` : `Race me. ${tier.title[0].toUpperCase() + tier.title.slice(1)}. Three legs. You and me.`, ['Race!', 'Not now']);
  if (r !== 0) { yield g.say('Marjorie', 'Afraid? Understandable. I\'m very fast. Watch. (She moves an inch.) Terrifying, right?'); return; }
  if (won === 2) yield g.say('Marjorie', '(Marjorie has put her shell on a tiny skateboard. "It\'s allowed. I checked. I wrote the rules.")');
  if (g.inParty('spike')) yield g.say('Spike', 'In my show days we had a word for a pace like this. "Dignified." Take your time, darling.');
  let me = 0, her = 0;
  const legs = ['Leg one: the long grass.', 'Leg two: around the bench.', 'Leg three: the home stretch!'];
  for (let i = 0; i < 3; i++) {
    const c = yield g.ask(legs[i] + ' How does ' + leadName(g) + ' run it?', ['Slow and steady', 'Sprint!', 'Take a nap']);
    if (c === 0) { const d = 3 + (Math.random() < 0.5 ? 1 : 0); me += d; yield g.say(null, `${leadName(g)} went slow and steady. Very slow. Extremely steady.`); }
    else if (c === 1) {
      if (Math.random() < 0.55) { me += 6; yield g.say(null, `${leadName(g)} SPRINTED! It looked like walking, but with intent!`); }
      else { me += 1; yield g.say(null, `${leadName(g)} tried to sprint and got distracted by a nice rock.`); }
    } else { her -= 1; yield g.say(null, [`${leadName(g)} took a nap.`, 'Marjorie stopped to make sure you were okay. Sportsmanship.']); }
    her += tier.speed + (Math.random() < 0.5 ? 1 : 0);
    if (g.inParty('hazel') && i === 1) yield g.say('Hazel', 'GO GO GO GO GO! ...Is anyone moving? I can\'t tell if anyone is moving!');
  }
  yield g.say(null, 'The finish line! It\'s close!');
  if (me === her) { yield g.say(null, ['Photo finish!', 'The photo is just a picture of a leaf. Nobody knows who won. Marjorie demands a rematch.']); return; }
  if (me < her) {
    yield g.say('Marjorie', ['YES! YES! Fastest snail in Bellwether! Fastest ANYTHING in Bellwether!', 'Rematch any time. I\'ll be here. Being fast.']);
    return;
  }
  yield g.say('Marjorie', won === 2
    ? ['...You beat me. On a skateboard. You beat a snail on a SKATEBOARD.', 'Take it. My racing stripe. I peeled it off. It was the only fast part of me.']
    : ['You... won. I\'d storm off, but it would take until Thursday.', 'Here. A trophy. It\'s not a trophy. It\'s something I found. That\'s a trophy, to a snail.']);
  yield* reward(g, tier.prize, 1, 80 + 60 * won);
  g.set('sq.snail.won', won + 1);
  if (won + 1 === 3) sqToast(g, '"Marjorie Quickly" complete!');
  else sqToast(g, 'Marjorie wants a rematch later in your journey.');
}

// ============================================================================ 9. THE STATUE OF CLEMENT BELLWETHER (suburb) — trivia
const TRIVIA = [
  { need: 2, prize: 'r1', qs: [
    ['What is the name of Hazel\'s reserve acorn?', ['Kevin', 'Steven', 'Acorn'], 1],
    ['How old is Shelly\'s mom?', ['62', '99', '140'], 2],
    ['What did the park say through the Rootphone, for nine days?', ['"Help"', '"Ow"', '"Hello"'], 1],
  ] },
  { need: 5, prize: 'r2', qs: [
    ['What is the Pigeon Union\'s local number?', ['212', '911', '27B'], 0],
    ['Which room did Pip escape from?', ['Room 4B', 'Room 101', 'The gym'], 0],
    ['What did the raccoons hand over at Drain Hall?', ['A crown', 'Quack\'s ID tag', 'A tax refund'], 1],
  ] },
  { need: 7, prize: 'r3', qs: [
    ['What form did Officer Grumble want?', ['Form 1040', 'Form 27B/6', 'Form W-2'], 1],
    ['What was Victor Lumen, thirty years ago?', ['The park\'s landscape architect', 'A mime', 'A goose'], 0],
    ['Who saw the drill hit the Heartroot?', ['Gerald', 'Quack', 'Big Sal'], 1],
  ] },
];
function* statueTalk(g) {
  const s = g.state;
  const r = Math.max(0, Math.min(TRIVIA.length, Number(g.flag('sq.statue.round')) || 0));
  if (!g.flag('sq.statue.met')) {
    g.set('sq.statue.met');
    yield g.say(null, '"CLEMENT BELLWETHER. FOUNDER OF THE SUBURB. BROTHER OF THE FOUNDER OF THE PARK." Someone has added, in marker: "THE OTHER ONE."');
    yield g.say('Statue', [
      'Ahem. Yes. Hello. I talk. Everything around here talks lately. The ground started it.',
      'My brother got the park, the fountain AND the parade. I got a cul-de-sac.',
      'I pass the time with trivia. One hundred and thirty years of trivia. Nobody ever plays. Will you play?',
    ]);
  }
  if (r >= TRIVIA.length) {
    yield g.say('Statue', g.random([
      'You\'ve answered everything. I\'ve run out of questions. I\'m writing new ones. Slowly. I\'m marble.',
      'Bonus question: what is the loneliest number? ...It\'s one statue. It WAS. Now it\'s one statue and a friend.',
      'A pigeon sat on my head for an hour today. He said it was a union break. I said "take all the time you need."',
      'Everybody in this town started something in 1994. Frankie, Pell, the frisbee. Nobody told me. Nobody tells marble anything.',
    ]));
    return;
  }
  const round = TRIVIA[r];
  if (prog(s) < round.need) {
    yield g.say('Statue', r === 0 ? 'Come back when you\'ve seen a bit more of the world. My questions are about the world. Specifically, you.' : 'I\'m writing more questions. About things you haven\'t done yet. I\'m psychic. I\'m also marble. Come back later.');
    return;
  }
  const go = yield g.ask('Statue', `Trivia round ${r + 1}! Three questions. Get them all and I\'ll give you something. Ready?`, ['Ready', 'Not now']);
  if (go !== 0) { yield g.say('Statue', 'I\'ll be here. I\'m always here. That\'s my whole thing.'); return; }
  for (const [q, ch, ans] of round.qs) {
    const a = yield g.ask('Statue', q, ch);
    if (a !== ans) { yield g.say('Statue', ['Ooh. No. Ooh.', 'That\'s alright. My brother got one wrong once. In 1893. He never recovered. You\'ll be fine. Try again any time.']); return; }
    yield g.say('Statue', g.random(['Correct!', 'Correct! I\'d clap, but.', 'YES. Correct. I felt that in my plinth.']));
  }
  g.set('sq.statue.round', r + 1);
  if (r === 0) { yield g.say('Statue', 'A perfect round! Take these. People throw things at my feet. I think they\'re offerings. They\'re mostly coins.'); yield* pay(g, 80); yield* reward(g, 'juice', 2, 15); }
  if (r === 1) { yield g.say('Statue', ['Perfect again! Here. Take a piece of my laurel. Go on, chip it off. ...', 'Ow. Proud ow. Wear it well.']); yield g.give('sq_marble_laurel'); }
  if (r === 2) { yield g.say('Statue', ['Perfect! You know everything that\'s happened. You\'re practically a historian. You\'re practically a STATUE.', 'Take my savings. And a feast. I\'ve been saving it since 1894. Statues don\'t eat. I just liked having plans.']); yield* pay(g, 300); yield* reward(g, 'feast', 1, 60); sqToast(g, '"The Other Bellwether" complete!'); }
}

// ============================================================================ 10. MOM'S RECIPE (via any phone)
// After ch1: Mom asks for Great-Grandma's Lettuce Soup ingredients.
// 2 Lettuce (suburb community garden gives them) + Dandelion (park) + Smooth Stone (suburb) + City Salt (Frankie).
// Call Mom from any phone when done.
const needLettuce = () => !!ITEMS.lettuce;
function momReady(g) { return g.has('sq_dandelion') && g.has('sq_river_stone') && g.has('sq_salt') && (!needLettuce() || g.count('lettuce') >= 2); }
function momMissing(g) {
  const m = [];
  if (needLettuce() && g.count('lettuce') < 2) m.push('two heads of lettuce (the community garden in the suburb)');
  if (!g.has('sq_dandelion')) m.push('a dandelion with ambition (the park)');
  if (!g.has('sq_river_stone')) m.push('a smooth stone (the suburb creek)');
  if (!g.has('sq_salt')) m.push('city salt (a hot dog cart downtown)');
  return m;
}
function* momHook(g) {
  const s = g.state;
  // only take the line over if there is side-quest business
  const recipeIntro = done(s, 1) && !g.flag('sq.mom.start');
  const recipeDone = g.flag('sq.mom.start') && !g.flag('sq.mom.done') && momReady(g);
  const gnome = g.flag('sq.gnome.start') && !g.flag('sq.gnome.mom');
  if (recipeIntro || recipeDone || gnome) {
    if (recipeIntro) {
      yield g.say('Mom', [
        '—and that\'s why you never trust a heron. Oh! Shelly! Perfect timing!',
        'I want you to make Great-Grandma\'s Lettuce Soup. You\'re old enough. You\'re sixty-two. That\'s old enough for soup.',
        needLettuce() ? 'You need: two heads of lettuce, one dandelion with ambition, one smooth stone for flavor, and city salt. DON\'T eat the stone.' : 'You need: one dandelion with ambition, one smooth stone for flavor, and city salt. DON\'T eat the stone.',
        'Call me when you have it all and I\'ll walk you through it. Any phone. I\'m always by the phone. I\'m a tortoise. Where would I go.',
      ]);
      g.set('sq.mom.start');
      sqToast(g, '"Mom\'s Recipe": gather the soup ingredients, then call Mom.');
    } else if (recipeDone) {
      yield g.say('Mom', ['You got everything? The stone too? Did you eat the stone? Don\'t lie. I can hear stone.', 'Okay. Lettuce in. Dandelion in. Salt — a pinch, a PINCH — and the stone goes in for flavor and comes OUT for dignity.', 'Now stir. Stir like you mean it. Stir like you\'re telling the soup a secret.']);
      g.take('sq_dandelion'); g.take('sq_river_stone'); g.take('sq_salt'); if (needLettuce()) g.take('lettuce', 2);
      yield g.wait(0.8);
      yield g.say('Mom', ['...There. Smell that? That\'s 1884. That\'s Great-Grandma. That\'s you, now.', 'I wrote it down for you. On a card. I mailed it. It\'s already in your bag. Don\'t ask how. Mothers.']);
      yield* reward(g, 'momsoup', 3, 40);
      yield g.give('sq_recipe_card');
      g.set('sq.mom.done');
      sqToast(g, '"Mom\'s Recipe" complete!');
    }
    if (gnome) {
      yield g.say('Mom', [
        recipeIntro || recipeDone ? 'Oh, and one more thing—' : 'Shelly! I was just going to call you.',
        'Wait, a gnome wants to see the ocean? Sweetheart, I\'m LOOKING at the ocean. It\'s right there. It\'s very big. It\'s doing its thing.',
        'I\'ll send him a postcard. I already did. Check your bag. ...I don\'t know how either, sweetheart. I stopped asking in 1960. Tell him the ocean says hello.',
      ].filter(Boolean));
      if (yield g.give('sq_postcard')) g.set('sq.gnome.mom');
    }
    yield g.say('Mom', 'Anyway. Where was I? Oh, right. The book.');   // leads into the save question; she has already said hello
  } else if (g.flag('sq.mom.start') && !g.flag('sq.mom.done') && g.chance(0.5)) {
    yield g.say('Mom', ['How\'s the soup coming? You still need: ' + momMissing(g).join(', ') + '.', g.random(['Anyway. Hello! Hi!', 'Your Uncle Morris made this soup once with two stones. We don\'t talk about the second stone. Anyway! Hi!'])]);
  }
}
// fallback for an engine without PHONE_HOOKS: the phone NPC runs this instead
function* momPhone(g) { yield* momHook(g); yield g.callMom(); }

// "Union break": with the union card, a bench sit sometimes comes with a pigeon and a snack (once per map visit)
let lastBreak = null;
function* unionBench(g) {
  if (!g.has('sq_union_card')) return;
  if (lastBreak === g.state.map) return;
  lastBreak = g.state.map;
  yield g.say(null, g.random([
    'A union pigeon lands on the other end of the bench. "Mandated break," it says. It leaves you a little something.',
    'A pigeon in a tiny hard hat checks your Union Card, nods, and sets down a snack. "Fifteen minutes. Not a second less."',
    'Doug lands on the bench, looks at your card, and gives you a crumb with tremendous dignity. Solidarity.',
  ].slice(0, g.flag('sq.pell.done') ? 3 : 2)));
  yield* reward(g, 'crumbs', 1, 5);
}

let OW = null;
try { OW = await import('../world/overworld.js'); } catch (e) { /* engine hooks optional */ }
const HOOKED = !!(OW && Array.isArray(OW.PHONE_HOOKS));
if (HOOKED) OW.PHONE_HOOKS.push(momHook);
if (OW && Array.isArray(OW.BENCH_HOOKS)) OW.BENCH_HOOKS.push(unionBench);

// ============================================================================ 12. CARL THE FICUS (Lumen office -> sunlight)
function* carlTalk(g) {
  if (g.flag('sq.ficus.taken')) return;
  yield g.say('Office Plant', [
    'Psst. Hey. Down here. The ficus. Carl.',
    'I\'ve been in this corner since the company was a startup. I have never seen the sun. I\'ve seen a lot of slides about "sunsetting" things.',
    'They say there\'s a park out there. With a big old tree. Could you... take me? Just to look?',
  ]);
  const r = yield g.ask('Carl', 'I\'m light. I\'m mostly planter.', ['Take Carl', 'Not now']);
  if (r !== 0) { yield g.say('Carl', 'I get it. I\'ll be here. Photosynthesizing the fluorescent lights. It\'s like living on rice cakes that hum.'); return; }
  const ok = yield g.give('sq_ficus');
  if (!ok) return;
  g.set('sq.ficus.taken');
  g.npc('sq_carl')?.hide();
  sqToast(g, '"Carl Sees the Sun": take Carl to the Old Oak in the park (or any sunny city planter).');
}
function* plantCarl(g, where) {
  yield g.say(null, `${leadName(g)} set Carl down in the sunlight.`);
  yield g.wait(0.8);
  yield g.say('Carl', where === 'oak'
    ? ['Oh.', 'OH.', 'That\'s the sun? That\'s been there the whole time? Behind the drop ceiling?', prog(g.state) >= 8 ? 'And this tree. This is the oldest thing I\'ve ever met. It\'s humming. It says... it says "welcome." It says it in roots.' : 'And this tree. This is the oldest thing I\'ve ever met. It\'s humming. Something way down is hurting. ...It still said "welcome." It says it in roots.']
    : ['Oh. Oh, that\'s the sun.', 'It\'s warm. Nobody told me it was warm. The slides never said it was warm.', 'I\'m going to live here now. In this planter. Tell the office I\'ve been reassigned. To the sun.']);
  g.take('sq_ficus');
  g.set('sq.ficus.done'); g.set('sq.ficus.at', where);
  yield g.say('Carl', 'Here. I grew this for you just now. Very fast. For a plant. Took four seconds. Exhausting.');
  yield g.give('sq_chlorophyll_pin');
  sqToast(g, '"Carl Sees the Sun" complete!');
}

// ============================================================================ 13. HAPPY RETIREMENT, HAL (job site)
function* halTalk(g) {
  if (g.flag('sq.hal.done')) {
    yield g.say('Hal', g.random([
      'Retired! I still come by to watch. Then I go sit on my bench. Same bench every day. A pigeon comes by. I think his name is Doug.',
      'I put the card on my fridge. Then on my other fridge. I got a second fridge just for the card.',
      'Ranger Bev says the bench remembers you. I sat on it all week. Today it saved my spot.',
      ...(g.flag('sq.pell.done') ? ['Fella named Pell sits on the other end of my bench. We don\'t talk. We feed Doug in shifts. Best job I ever had.'] : []),
    ]));
    return;
  }
  const sigs = ['frankie', 'murl', 'glimm', 'marcel'].filter(k => g.flag('sq.hal.sig.' + k)).length;
  if (g.has('sq_card') && sigs === 4) {
    yield g.say(null, `${leadName(g)} handed Hal the card.`);
    yield g.say('Hal', [
      '"Happy Retirement Hal." ...Frankie. Murl, from the pond. A doctor? And this one\'s... blank. But it feels signed.',
      'Forty-one years and nobody here had time for a card. Overtime, they said. Every day was overtime.',
      'You got time. A turtle got time. Ha. Of course a turtle got time.',
    ]);
    yield g.say('Shelly', '...We do.');
    g.take('sq_card');
    yield g.say('Hal', 'Take my hat. I won\'t need it on a bench. Wear it in good health. And in bad health. It\'s a hard hat. That\'s what it\'s for.');
    yield g.give('sq_hal_hardhat');
    yield* reward(g, 'feast', 1, 60);
    g.set('sq.hal.done');
    sqToast(g, '"Happy Retirement, Hal" complete!');
    return;
  }
  if (g.flag('sq.hal.start')) {
    yield g.say('Hal', [`${sigs} of 4 signatures, huh?`, 'Frankie\'s cart downtown. Cap\'n Murl at the park pond. Prof. Glimm in the suburb. And the mime. Downtown. Good luck getting a mime to write.']);
    return;
  }
  yield g.say('Hal', [
    'Hal. Forty-one years. Last week on the job. Nobody\'s noticed. Everybody\'s on their third shift.',
    'I bought myself a card. "Happy Retirement Hal." I was going to get people to sign it, but... I\'m not going to ask people to sign my own card. That\'s sad.',
  ]);
  const r = yield g.ask('Hal', '...Unless you\'d do it? There\'s some folks I\'d like on there. Old friends. From around.', ['I\'ll get signatures', 'Not now']);
  if (r !== 0) { yield g.say('Hal', 'Sure. Sure. I\'ll just keep it in my lunchbox. With my lunch. It\'s a sad lunch.'); return; }
  const ok = yield g.give('sq_card');
  if (!ok) return;
  g.set('sq.hal.start');
  sqToast(g, '"Happy Retirement, Hal": get 4 signatures (Frankie, Cap\'n Murl, Prof. Glimm, the mime).');
}

// ============================================================================ pals as rewards
// Puts an existing Friend Book pal in the book (no battle). Returns false if it's already there.
function* givePal(g, id, line) {
  const pal = PALS[id];
  if (!pal || g.state.pals[id]) return false;
  if (line) yield g.say(null, line);
  g.state.pals[id] = true;
  if (!g.state.pal) g.state.pal = id;
  yield g.say(null, `${pal.name} was added to the Friend Book!${g.state.pal === id ? ` ${pal.name} is now your Pal.` : ''}`);
  return true;
}
// Put a quest check on an existing prop, ahead of any check its owner put there (active only while `when`).
// Prefers a copy of the prop with open floor in front of it. Returns its tile, or null.
function propCheck(m, names, when, script) {
  const A = analyse(m);
  for (const name of [].concat(names)) {
    const ps = m.props.filter(p => p.name === name && !p.when);
    if (!ps.length) continue;
    const box = p => {
      const pp = p.p, f = pp && pp.frames && pp.frames[0];
      const x0 = Math.floor((f ? p.x - pp.ax : p.x - 8) / TS), x1 = Math.floor(((f ? p.x - pp.ax + f.width : p.x + 8) - 0.01) / TS);
      return { x0, x1, y: Math.floor((p.y - 1) / TS) };
    };
    const open = b => { for (let x = b.x0; x <= b.x1; x++) { const i = A.idx(x, b.y + 1); if (b.y + 1 < A.H && A.reach[i] && !A.blocked[i]) return true; } return false; };
    const p = ps.find(q => open(box(q))) || ps[0], b = box(p);
    m.checks.unshift({ x: b.x0 * TS, y: b.y * TS, w: (b.x1 - b.x0 + 1) * TS, h: TS, script, when });
    return [b.x0, b.y];
  }
  return null;
}

// ============================================================================ 14. PLEASE REMOVE ME FROM THIS THREAD (Lumen)
// Nigel from IT: every appliance in the building has an email account, and they are all replying-all.
const THREAD = [
  { key: 'vend', map: 'lumen_lobby', props: ['vending'], where: 'the vending machine in the Lobby',
    before: ['(The vending machine\'s little screen says: "RE: RE: RE: RE: RE: RE: ok." 4,118 unread.)', '(Under that, it has typed: "Please remove me from this thread. Sent from my Vending Machine.")'],
    after: '(The machine shudders with relief and drops a free cookie. It has wanted to do that for years. Policy never let it.)', gift: 'cookie' },
  { key: 'fridge', map: 'lumen_breakroom', props: ['fridge'], where: 'the smart fridge on 7F Wellness',
    before: ['(The fridge\'s door screen reads: "Per my last email, the oat milk has expired."', '(It has been replying-all about the oat milk since March. The oat milk is fine. The oat milk is thriving. The oat milk has a LinkedIn.)'],
    after: '(The fridge hums a whole octave lower. It sounds like a fridge that just closed its laptop on a Friday.)' },
  { key: 'printer', map: 'lumen_lab', props: ['printer'], where: 'the printer in the 12F Synergy Lab',
    before: ['(The printer is printing every reply in the thread. It ran out of paper on Tuesday. It has been printing onto nothing since.)', '(The stack of nothing is three feet high. Somebody has stapled it.)'],
    after: '(The printer stops. It thinks about it. It prints one last page, on paper it did not have: "ok".)' },
];
const threadLive = () => THREAD.filter(d => MAPS[d.map]);
const threadLeft = g => threadLive().filter(d => !g.flag('sq.thread.' + d.key));
function* threadDevice(g, d) {
  yield g.say(null, d.before);
  yield g.say(null, `${leadName(g)} found a button marked UNSUBSCRIBE, about the size of a lentil, and pressed it with conviction.`);
  yield g.say(null, d.after);
  g.set('sq.thread.' + d.key);
  if (d.gift) yield* reward(g, d.gift, 1, 10);
  const left = threadLeft(g).length;
  sqToast(g, left ? `unsubscribed! ${left === 1 ? 'One more' : left + ' more'} to go.` : 'all three unsubscribed. Tell Nigel on 4F.');
}
function* nigelTalk(g) {
  if (g.flag('sq.thread.done')) {
    yield g.say('Nigel', g.random([
      'Inbox zero. Day four. I keep refreshing it just to watch nothing happen. It\'s like a fireplace.',
      'The printer emails me every morning now. Just me. Subject line: "hi." I print them out. On paper. Together we have become very bad for the environment.',
      'Someone replied-all yesterday. Out of habit. Nothing happened. No one replied. It just sat there. It was the most peaceful thing I\'ve ever seen.',
      'I put in for a vacation. HR said "per your last email." I didn\'t send a last email. I\'ve decided to take that as a yes.',
    ]));
    return;
  }
  const left = threadLeft(g);
  if (g.flag('sq.thread.start') && !left.length) {
    yield g.say(null, '(Nigel is staring at his monitor. It is very white.)');
    yield g.say('Nigel', [
      'Inbox zero. I\'ve never seen it. Fourteen years. I thought it was a myth, like the Loch Ness Monster or a meeting that could have been an email and WAS.',
      'Is this what heaven looks like? A blank screen and a little picture of a beach?',
      '...Oh no. A new email. It\'s from the printer. Subject: "thanks." It\'s not a reply-all. It\'s just to me.',
      '(He wipes his eyes with a mouse pad.)',
    ]);
    yield g.say('Nigel', 'Here. IT issued me these in 2011 so I could "focus." I wore them through four reorganizations and didn\'t hear a single one. Best years of my life.');
    yield g.give('sq_headphones');
    yield* reward(g, 'lumen_coldbrew', 2, 30);
    g.set('sq.thread.done');
    sqToast(g, '"Please Remove Me From This Thread" complete!');
    return;
  }
  if (g.flag('sq.thread.start')) {
    yield g.say('Nigel', [`Still replying-all: ${left.map(d => d.where).join('; ')}.`, 'Look for UNSUBSCRIBE. It\'s tiny. They made it tiny on purpose. That\'s a design choice. Somebody got promoted for it.']);
    return;
  }
  yield g.say('Nigel', [
    'Nigel. IT. Interim. Since 2011.',
    'Somebody replied-all "ok" to the entire company. Then four thousand people replied-all "please remove me from this thread." Then four thousand people replied-all "STOP REPLYING ALL."',
    'The email server is now just the word "stop," screaming, in a room.',
    'I can\'t fix it from here. Every appliance in this building has an email account. Don\'t ask me why. It was a synergy initiative. The vending machine has a LinkedIn. It has more connections than me.',
  ]);
  const r = yield g.ask('Nigel', `Three of them are still going: ${threadLive().map(d => d.where).join(', ')}. Each one has an UNSUBSCRIBE button. Press it like you mean it.`, ['On it', 'Not now']);
  if (r !== 0) { yield g.say('Nigel', 'Sure. I\'ll be here. Watching the unread count go up. It\'s like a clock, but for despair.'); return; }
  g.set('sq.thread.start');
  yield g.say('Nigel', 'Use the elevator. Don\'t email the elevator. The elevator is also on the thread, but it only ever says "going up," which honestly is the most positive voice we have.');
  sqToast(g, `"Please Remove Me From This Thread": unsubscribe ${threadLive().map(d => d.where).join(', ')}.`);
}

// ============================================================================ 15. THE YOGURT INCIDENT (Lumen 7F breakroom)
// Ingrid and Stuart haven't spoken in six years. Carry the notes. You may edit them on the way.
const NOTE_NAME = { ingrid: 'Ingrid', stuart: 'Stuart' };
const NOTE_MEAN = {   // what each one writes back when the note arrives unedited
  stuart: [
    '(Stuart reads it without moving his head. He writes back: "INGRID. It is called SHARING. Look it up. In a dictionary. Which I will NOT be borrowing. -S.")',
    '(Stuart writes: "Per my last note." That\'s the whole note. He underlined it until the pen gave up.)',
    '(Stuart writes back: "NOTED." It\'s in a font. He doesn\'t have a printer. He did the font by hand. It took eleven minutes.)',
  ],
  ingrid: [
    '(Ingrid reads it and writes: "STUART. Sharing is when someone OFFERS. You did not offer. You ATE. -I.")',
    '(Ingrid writes: "As previously discussed." Nothing was previously discussed. That\'s the point. That\'s the knife.)',
    '(Ingrid writes "Kind regards." It is the least kind thing you have ever seen in writing.)',
  ],
};
const NOTE_AFTER = {
  ingrid: ['Stuart and I have lunch together now. Out loud. With our mouths. HR has asked us to keep it down.', 'We took all the notes off the fridge. Underneath, it\'s a perfectly nice fridge. It was there the whole time. Like Stuart.'],
  stuart: ['I still buy her a yogurt every Monday. Now she knows. Now she buys me one Tuesdays. We have more yogurt than we can eat. We are thriving.', 'Six years of notes. We\'re having them bound. Volume one is called "Per My Last Note." Volume two is called "Sorry."'],
};
function* notesResolve(g) {
  yield g.say(null, '(Ingrid and Stuart look at the note. Then at each other. Then, for the first time in six years, out loud:)');
  yield g.say('Ingrid', '...Stuart.');
  yield g.say('Stuart', 'Ingrid.');
  yield g.say('Ingrid', 'It was strawberry. The yogurt.');
  yield g.say('Stuart', [
    'I know. I\'ve known for six years.',
    'I ate it by accident, the first time. Then I felt so bad I bought you a new one every Monday. You kept labeling it "INGRID\'S" and I kept thinking, yes. Yes it is.',
  ]);
  yield g.say('Ingrid', '...You\'ve been buying my yogurt. For six years.');
  yield g.say('Stuart', 'It comes to about nine hundred dollars. I have the receipts. I\'m in Accounts.');
  yield g.say('Ingrid', 'That\'s the nicest thing anyone has ever done in this breakroom. Including the time somebody cleaned the microwave.');
  yield g.say(null, '(They peel every note off the fridge. Underneath, it\'s a perfectly nice fridge.)');
  g.take('sq_sticky');
  yield g.say('Stuart', 'We laminated the notes into a vest. Don\'t ask why. We\'re in Accounts. We laminate when we\'re emotional.');
  yield g.give('sq_note_vest');
  yield* reward(g, 'sundae', 1, 80);
  g.set('sq.notes.done');
  sqToast(g, '"The Yogurt Incident" complete!');
}
function* notesTalk(g, me) {
  const Me = NOTE_NAME[me], other = me === 'ingrid' ? 'stuart' : 'ingrid', Other = NOTE_NAME[other];
  if (g.flag('sq.notes.done')) { yield g.say(Me, g.random(NOTE_AFTER[me])); return; }
  if (!g.flag('sq.notes.start')) {
    if (me === 'stuart') {
      yield g.say('Stuart', ['Stuart. Accounts. I don\'t want to talk about Ingrid.', '(He is looking directly at Ingrid. Ingrid is three tables away. Ingrid is writing a sticky note with enough force to dent the table.)']);
      return;
    }
    yield g.say('Ingrid', [
      'Ingrid. Accounts. Could you give this to Stuart? He\'s right there. Third table.',
      'We don\'t speak. We haven\'t spoken since the Yogurt Incident of 2019.',
      'We communicate through notes on the fridge. It\'s very efficient. It\'s been six years. The fridge is mostly notes now. The notes are load-bearing.',
    ]);
    const r = yield g.ask('Ingrid', '(She holds out a sticky note. It has been underlined so hard it\'s mostly hole.)', ['Deliver it', 'Not now']);
    if (r !== 0) { yield g.say('Ingrid', 'Fine. I\'ll put it on the fridge. On top of the other ones. The fridge door doesn\'t close anymore. That\'s on Stuart.'); return; }
    yield g.give('sq_sticky');
    g.set('sq.notes.start'); g.set('sq.notes.to', 'stuart');
    yield g.say(null, '(The note says: "STUART. Some of us LABEL our yogurt. Some of us are THIEVES. -I." Nobody said you couldn\'t make some edits on the way.)');
    sqToast(g, '"The Yogurt Incident": carry notes between Ingrid and Stuart in the 7F breakroom. Editing is allowed.');
    return;
  }
  if (g.flag('sq.notes.to') !== me) {
    yield g.say(Me, g.random([`Did you give ${Other} the note? ${other === 'stuart' ? 'He\'s' : 'She\'s'} RIGHT there.`, `I'm waiting for ${Other} to respond. Through the proper channels. The proper channel is you.`]));
    return;
  }
  if (!g.has('sq_sticky')) g.state.give('sq_sticky');
  const r = yield g.ask(null, `(Hand ${Me} the note as written, or make it a little nicer on the way?)`, ['As written', 'Make it nicer']);
  if (r === 0) {
    const n = Number(g.flag('sq.notes.mean')) || 0;
    yield g.say(null, NOTE_MEAN[me][n % NOTE_MEAN[me].length]);
    g.set('sq.notes.mean', n + 1);
    g.set('sq.notes.to', other);
    if (n >= 1) yield g.say(null, '(This could go on for another six years. The notes might need an editor.)');
    return;
  }
  const nice = (Number(g.flag('sq.notes.nice')) || 0) + 1;
  g.set('sq.notes.nice', nice);
  if (nice >= 2) {
    yield g.say(null, `(${leadName(g)} crosses out everything except "${Me.toUpperCase()}" and writes, underneath: "I miss talking to you." Technically that's forgery. It's the nice kind.)`);
    yield* notesResolve(g);
    return;
  }
  yield g.say(null, `(${leadName(g)} adds "please" in three places and draws a small cat at the bottom. The cat is doing its best.)`);
  yield g.say(null, `(${Me} reads it. Reads it again. Writes back, slowly: "${Other}. I liked the cat. -${Me[0]}." There's a cat on this one too. It's worse. It's trying.)`);
  g.set('sq.notes.to', other);
}

// ============================================================================ 16. THE FORTIETH CONE (job site + Scaffold & Crane)
function* wandaTalk(g) {
  if (g.flag('sq.cone.done')) {
    yield g.say('Wanda', g.random([
      'Forty cones on the insurance form. Thirty-nine cones and one bucket on the site. Nobody reads the insurance form. I wrote the insurance form.',
      'I added a page to the safety manual. Page two: "Cones don\'t climb. Except the one. The one can do what it wants."',
      'How\'s the cone? Is it eating? Do cones eat? Don\'t tell me. Tell me.',
    ]));
    return;
  }
  if (g.has('sq_cone')) {
    yield g.say('Wanda', 'FORTY. Forty cones! (She counts it four times. Then once more, for luck.) ...Hold on. It\'s warm. Cones aren\'t warm. Why is it leaning toward you like that?');
    yield g.say(null, `(The cone is leaning toward ${leadName(g)}. Just slightly. The way a plant leans toward a window.)`);
    yield g.say('Wanda', 'Oh no. It\'s imprinted on you. Like a duckling. A forty-dollar, injection-molded duckling.');
    if (g.inParty('quack')) yield g.say('Quack', '...Ducklings are a lot more work than that. (Quietly.) Worth it, though.');
    yield g.say('Wanda', 'Take it. The form says forty cones on site. It doesn\'t say they have to be cones. (She turns a bucket upside down.) There. Forty. Don\'t tell insurance.');
    g.take('sq_cone');
    const got = yield* givePal(g, 'cone', '(The cone hops into your Friend Book like it\'s been waiting its whole life to be asked.)');
    if (!got) yield g.say(null, '(You already have a cone in the Friend Book. This one goes back on the stack. It keeps facing you, though. It will always face you.)');
    yield g.say('Wanda', 'And take this. Hi-vis. Makes you thirty percent more visible, which is great for being found and terrible for hide-and-seek.');
    yield g.give('sq_hivis');
    g.set('sq.cone.done');
    sqToast(g, '"The Fortieth Cone" complete!');
    return;
  }
  if (g.flag('sq.cone.start')) {
    yield g.say('Wanda', ['Scaffold & Crane, top level. If it\'s up there directing traffic for birds, I don\'t want to know.', '...I do want to know. Tell me everything.']);
    return;
  }
  yield g.say('Wanda', [
    'Wanda. Site Safety. Insurance says this site has forty cones. I count thirty-nine.',
    'I\'ve counted nine times. Once I counted myself, just to get to forty. It didn\'t feel honest.',
    'Somebody saw it heading up the scaffold. Cones don\'t climb. It\'s on page one of the safety manual. I wrote the safety manual. Page one is just "Cones don\'t climb."',
  ]);
  const r = yield g.ask('Wanda', 'Would you go look? Scaffold & Crane, up the ladders, top level. Hard hats required. Shells count.', ['I\'ll look', 'Not now']);
  if (r !== 0) { yield g.say('Wanda', 'Okay. I\'ll keep counting. Maybe it\'ll come back on its own. They say if you love a cone, set it free.'); return; }
  g.set('sq.cone.start');
  sqToast(g, '"The Fortieth Cone": find the runaway cone at the top of the Scaffold & Crane and bring it back to Wanda.');
}
function* coneTalk(g) {
  if (!g.flag('sq.cone.start')) {
    yield g.say(null, ['(A traffic cone, alone at the top of the scaffold, looking out at the city. It is being very orange about it.)', '(Somebody down at the site is probably missing this.)']);
    return;
  }
  yield g.say(null, '(It\'s the fortieth cone. It\'s looking out over the whole city. It has never seen anything that wasn\'t a road.)');
  const r = yield g.ask(null, '(Carry it back down to Wanda?)', ['Carry it down', 'Give it a minute']);
  if (r !== 0) { yield g.say(null, '(You both look at the city for a minute. It\'s a good minute. The cone seems to agree.)'); return; }
  yield g.give('sq_cone');
  g.set('sq.cone.got');
  g.npc('sq_cone40')?.hide();
}

// ============================================================================ 17. THE GLOW CLUB (Root Tunnels)
// Glowworms can glow, which is great for reading. They can't turn pages, which is not.
// Turn a page, leave the tunnels, come back: they read slowly.
function* glendaTalk(g) {
  const p = Number(g.flag('sq.book.p')) || 0, waiting = !!g.flag('sq.book.wait');
  if (g.flag('sq.book.done')) {
    yield g.say('Glenda', g.random([
      'We\'ve picked our next book. It\'s a phone book. Forty years of reading, at least. We\'re so excited. Somebody named Aardvark is on page one.',
      'Still no idea what Doris did. We have a theory board now. It\'s mostly string. We can\'t pin string. We are worms.',
      'Shh. We\'re re-reading the copyright page. It holds up.',
    ]));
    return;
  }
  if (p > 0 && waiting) {
    yield g.say('Glenda', p === 1
      ? ['Shh. Reading. We\'re on the second word. It\'s "rights."', 'Go for a walk. Leave the tunnels and come back. We\'ll be ready.']
      : ['Shh. We\'re on "Doris." There\'s a lot in "Doris."', 'Take a walk. Come back. Out of the tunnels and in again.']);
    return;
  }
  if (p === 0) {
    yield g.say('Glenda', [
      'Shh. Book club. ...Oh. You have hands. Or flippers. Paws? Something with a grip?',
      'We\'re glowworms. We can glow, which is wonderful for reading. We cannot turn a page, which is less wonderful for reading.',
      'We\'ve been on page one for forty years. It\'s the title page. It says "A Book." We\'ve discussed it a great deal. We have theories.',
    ]);
    const r = yield g.ask('Glenda', 'Would you turn the page? Gently. This is a big moment for us.', ['Turn the page', 'Not now']);
    if (r !== 0) { yield g.say('Glenda', 'Of course. Forty years. What\'s forty-one.'); return; }
    yield g.say(null, `(${leadName(g)} turns the page. Forty years of tension leaves the tunnel all at once.)`);
    yield g.say('Glenda', ['Page two. Oh, it\'s the copyright page. "All rights reserved."', '...Chilling.', 'Okay. Shh. We read slowly. Go for a walk. Leave the tunnels and come back, and we\'ll be ready for the next page.']);
    g.set('sq.book.p', 1); g.set('sq.book.wait');
    sqToast(g, '"The Glow Club": leave the Root Tunnels and come back, then turn the next page.');
    return;
  }
  if (p === 1) {
    yield g.say('Glenda', ['We finished the copyright page. Pim cried.', '(A very small worm at the back is still crying.)']);
    const r = yield g.ask('Glenda', 'Next page?', ['Turn the page', 'Not yet']);
    if (r !== 0) { yield g.say('Glenda', 'Yes. Let it breathe.'); return; }
    yield g.say(null, `(${leadName(g)} turns the page.)`);
    yield g.say('Glenda', ['The dedication. It says: "For Doris. You know what you did."', '...WHAT DID DORIS DO?', 'Shh. Shh. Go. Walk. Come back. We need to sit with Doris.']);
    g.set('sq.book.p', 2); g.set('sq.book.wait');
    return;
  }
  yield g.say('Glenda', 'We have twelve theories about Doris. Three of them are good. One is about a canoe.');
  const r = yield g.ask('Glenda', 'Last page. I can feel it. Turn it?', ['Turn the page', 'Not yet']);
  if (r !== 0) { yield g.say('Glenda', 'Good call. Make it last.'); return; }
  yield g.say(null, `(${leadName(g)} turns the last page. It says: "The End.")`);
  yield g.wait(0.8);
  yield g.say('Glenda', [
    '...That\'s it? A title, a copyright page, a dedication and "The End"?',
    '...',
    'It\'s perfect. Nobody died. Nobody left. Doris is never explained. Ten out of ten.',
    'Forty years. Here. Take my bookmark. It\'s been on page one so long it doesn\'t know how to be anywhere else. Very loyal. Like us.',
  ]);
  yield g.give('sq_bookmark');
  const got = yield* givePal(g, 'glowworm', '(Pim wiggles out of the club. He wants to see what happens next. In general. In life.)');
  if (got) { g.set('sq.book.pim'); g.npc('sq_pim')?.hide(); }
  if (!got) yield g.say('Glenda', 'Pim wanted to go with you, but he says he\'s already in your Friend Book. He\'s re-read his own entry eleven times. He says it\'s a page-turner.');
  g.unset('sq.book.wait');
  g.set('sq.book.done');
  sqToast(g, '"The Glow Club" complete!');
}

// ============================================================================ 18. ECHO, ECHO (The Cut + the Lost & Found)
// A bat who has never said a word of his own. The Lost & Found keeps everything nobody came back for.
function* echoTalk(g) {
  const lf = ((MAPS[lostMap] && MAPS[lostMap].name) || 'the Lost & Found').replace(/^The /, 'the ');
  if (g.flag('sq.echo.done')) {
    yield g.say('Echo', g.random(['Thanks!', 'Thanks! ...Thanks.', 'Thanks!!']));
    yield g.say(null, g.random([
      '(He says it first now. To everyone. A mole walked past earlier and got thanked four times. The mole is having a great day.)',
      '(The walls say it back to him. He waits for them to finish every time. He\'s very polite about it.)',
    ]));
    return;
  }
  if (g.has('sq_word')) {
    yield g.say(null, `(${leadName(g)} holds out the word.)`);
    yield g.say(null, '(Echo looks at it for a long time. Then, very quietly, before anyone has said anything at all:)');
    yield g.say('Echo', '...Thanks.');
    yield g.say(null, '(Nobody said it first. He did.)');
    yield g.say('Echo', ['Thanks. THANKS. Thanks!']);
    yield g.say(null, '(It bounces all the way down the tunnel. For the first time in his life, the walls are repeating HIM.)');
    g.take('sq_word');
    yield g.say(null, '(Echo drops something from the roots. A little shell, worn smooth. Hold it to your ear and it says "thanks." Twice.)');
    yield g.give('sq_echo_shell');
    g.set('sq.echo.done');
    sqToast(g, '"Echo, Echo" complete!');
    return;
  }
  if (g.flag('sq.echo.met')) {
    yield g.say('Echo', g.random(['...found? found.', '...word? word. word.', '...own? own.']));
    yield g.say(null, `(He's waiting. The box of unclaimed words is in ${lf}, on a shelf.)`);
    return;
  }
  const r = yield g.ask('Echo', '...ello? ...ello?', ['Hello!', 'Who are you?']);
  yield g.say('Echo', r === 0 ? 'Hello! hello. ...ello.' : '...you? you. you.');
  yield g.say(null, [
    '(A small bat hangs from a root, repeating the last thing anyone said. He looks a little embarrassed about it.)',
    '(Someone has carved into the root: "ECHO. Has never said a word of his own. Be nice." Under it, newer: "The Lost & Found keeps everything nobody came back for. Maybe even a word?")',
  ]);
  g.set('sq.echo.met');
  sqToast(g, `"Echo, Echo": find Echo a word of his own. Try the unclaimed words in ${lf}.`);
}
function* wordBox(g) {
  yield g.say(null, [
    '(On the shelf: a shoebox labeled UNCLAIMED WORDS. It\'s mostly "um." A lot of "actually." One "fetch" a dog never came back for.)',
    '(At the very bottom, still in its wrapper: "thanks." Nobody ever came back for it.)',
  ]);
  yield g.give('sq_word');
}

// first Friend Book id from a wish list that exists (battle/data may add some later)
const pickPal = ids => ids.find(id => PALS[id]);

// ============================================================================ 19. UP, UP AND AWAY (park Ch1 -> suburb -> downtown -> job site -> parade)
// Tilly's red balloon (worried face, drawn by Tilly) got away. It keeps getting away.
const BALLOON_STOPS = [
  { map: 'suburb', next: 'downtown', where: 'the suburb' },
  { map: 'city', next: 'the job site west of downtown', where: 'downtown' },
  { map: 'construction', next: 'somewhere with a parade. Someday.', where: 'the job site' },
];
const balloonN = s => Math.max(0, Math.min(BALLOON_STOPS.length, Number(s.flag('sq.balloon.n')) || 0));
function* tillyTalk(g) {
  const n = balloonN(g.state);
  if (g.flag('sq.balloon.done')) {
    yield g.say('Tilly', g.random([
      'He\'s on my bedpost. He\'s a little smaller every day. Mom says that\'s normal. I say he\'s just tired from traveling.',
      'I kept the worried face. He earned it. He saw a construction site.',
    ]));
    return;
  }
  if (g.has('sq_balloon')) { yield* tillyPayoff(g); return; }
  if (g.flag('sq.balloon.start')) {
    yield g.say('Tilly', n === 0
      ? ['Did you see him? He went toward the suburb. He\'s red. He\'s worried. I drew the worried part.']
      : n < BALLOON_STOPS.length
        ? [`You SAW him? In ${BALLOON_STOPS[n - 1].where}? Was he okay?`, `He's heading for ${BALLOON_STOPS[n - 1].next} now? ...He's having a bigger year than me.`]
        : ['He was going to a PARADE? Balloons love parades. It\'s like a family reunion.', 'When there\'s a parade, I\'ll be there. Maybe he will too.']);
    return;
  }
  yield g.say('Tilly', [
    'My balloon got away. He\'s red. I drew a face on him.',
    'The face is worried. I didn\'t mean to draw it worried. That\'s just how it came out. And then he floated away, worried.',
    'Mom says balloons go somewhere nice. She didn\'t say where. That\'s suspicious.',
  ]);
  const r = yield g.ask('Tilly', 'If you ever see him, could you... say hi? And maybe catch him?', ['I\'ll keep an eye out', 'Not now']);
  if (r !== 0) { yield g.say('Tilly', 'Okay. I\'ll keep looking up. My neck hurts. It\'s fine. It\'s for him.'); return; }
  g.set('sq.balloon.start');
  sqToast(g, '"Up, Up and Away": Tilly\'s red balloon (worried face) floated toward the suburb. Keep an eye out.');
}
function* balloonSighting(g, i) {
  const stop = BALLOON_STOPS[i];
  yield g.say(null, '(It\'s Tilly\'s balloon! Red, slightly deflated, with a worried little face drawn on in marker.)');
  yield g.say(null, i === 0
    ? '(It\'s snagged on a mailbox flag. The mail carrier is pretending not to see it. You reach for the string--)'
    : i === 1
      ? '(It\'s caught on a lamppost, bobbing at commuters. Nobody has looked up in years. You reach for the string--)'
      : '(It\'s tangled in a safety fence, wearing a little sticker that says VISITOR. You reach for the string--)');
  yield g.say(null, `(A gust. It\'s gone again, worried as ever, toward ${stop.next})`);
  if (g.inParty('hazel') && i === 1) yield g.say('Hazel', 'It looked right at me! It looked SO worried! ...I relate to that balloon.');
  g.set('sq.balloon.n', i + 1);
  sqToast(g, i + 1 < BALLOON_STOPS.length ? `"Up, Up and Away": the balloon blew toward ${stop.next}.` : '"Up, Up and Away": the balloon is heading for a parade. Someday.');
}
function* balloonParade(g) {
  yield g.say(null, balloonN(g.state) >= BALLOON_STOPS.length
    ? ['(Tilly\'s balloon! Somebody has tied it to the parade barrier for safekeeping.)', '(The worried face looks... a little less worried. It has been to the suburb, downtown and a construction site. It has seen things.)']
    : ['(A red balloon with a worried little face, tied to the parade barrier for safekeeping.)', '(It looks like it has been everywhere. On the string, in kid handwriting: TILLY.)']);
  yield g.give('sq_balloon');
  g.set('sq.balloon.got');
  g.npc('sq_par_balloon')?.hide();
  sqToast(g, '"Up, Up and Away": you caught it! Tilly\'s here somewhere.');
}
// Tilly at the parade: the quest can always be finished here, even if it was never started in the park
function* tillyParade(g) {
  if (g.flag('sq.balloon.done')) { yield g.say('Tilly', 'Best parade ever. He\'s bobbing. That\'s his happy bob. His face is still worried. That\'s just his face.'); return; }
  if (g.has('sq_balloon')) { yield* tillyPayoff(g); return; }
  yield g.say('Tilly', g.flag('sq.balloon.start')
    ? ['He\'s HERE! My balloon! He\'s tied to the barrier somewhere along the route! I can\'t reach the knot. I have small hands. They\'re mostly for pointing.']
    : ['My balloon got away in the park, ages ago. Red. Worried face. I drew it.', 'And he\'s HERE. Tied to the barrier somewhere along the route! Can you get him? I can\'t reach the knot.']);
  if (!g.flag('sq.balloon.start')) { g.set('sq.balloon.start'); sqToast(g, '"Up, Up and Away": find Tilly\'s balloon tied along the parade route.'); }
}
function* tillyPayoff(g) {
  const far = balloonN(g.state) >= BALLOON_STOPS.length;
  yield g.say('Tilly', far
    ? ['MY BALLOON!', '...You went to the SUBURB? And DOWNTOWN? And a construction site?', 'He\'s had a bigger year than me. I went to the dentist.']
    : ['MY BALLOON!', 'Look at him. He\'s been gone so long. He\'s seen things. I can tell. He\'s got that look. The worried one. Well, he always had that one.']);
  g.take('sq_balloon');
  yield g.say('Tilly', ['I was going to draw him a new face. A happy one.', '...No. I\'m keeping the worried one. He earned it.', 'Here. You hold the string sometimes too. That\'s what friends do. They take turns being in charge of the worrying.']);
  yield g.give('sq_balloon_string');
  const pal = pickPal(['balloon', 'red_balloon']);
  if (pal) yield* givePal(g, pal, '(The balloon bobs toward you. It wants to keep traveling. Tilly says that\'s fine. "Send postcards.")');
  g.set('sq.balloon.done');
  sqToast(g, '"Up, Up and Away" complete!');
}

// ============================================================================ 20. FOUR NAMES, ONE CAT (suburb)
const CAT_HOMES = [
  { key: 'ida', who: 'Ida', name: 'Pancake', line: ['Oh, PANCAKE? He\'s ours. Tuesdays and Thursdays.', 'He does a little dance at the fridge. We bought him a bed. He doesn\'t use the bed. He uses the box the bed came in. We kept the box. We live for the box now.'] },
  { key: 'wallace', who: 'Wallace', name: 'Cosmo', line: ['That\'s COSMO. Weekends. He watches the game with me.', 'He\'s a fan of the other team. We\'re working through it. It\'s been hard on both of us.'] },
  { key: 'augusta', who: 'Augusta', name: 'Lorenzo', line: ['Lorenzo comes for dinner Mondays and Wednesdays. He has a standing reservation.', 'I light a little candle. He likes ambiance. And tuna. Mostly tuna. The candle is for me.'] },
];
const catSeen = s => CAT_HOMES.filter(h => s.flag('sq.cat.' + h.key)).length;
function* halvorsenTalk(g) {
  if (g.flag('sq.cat.done')) {
    yield g.say('Mrs. Halvorsen', g.random([
      'We have a shared calendar now. Ida made it a spreadsheet. Wallace made it a group chat. Augusta lit a candle. Mr. Fluffington ignores all of it.',
      'He came home Sunday. Sat on my foot for an hour. Then left for Wallace\'s. It\'s the weekend. I understand. I don\'t, but I understand.',
    ]));
    return;
  }
  const n = catSeen(g.state);
  if (g.flag('sq.cat.start') && n >= CAT_HOMES.length) {
    yield g.say(null, `(${leadName(g)} explains: Pancake, Cosmo, Lorenzo. Three more families. Three more names.)`);
    yield g.say('Mrs. Halvorsen', ['Four families. Four NAMES.', '...He has a WEEKEND family?']);
    yield g.say(null, '(An orange cat strolls up, looks at Mrs. Halvorsen, and sits on her foot like he\'s never left.)');
    yield g.say('Mrs. Halvorsen', [
      'Well. If you love something, you let it go to Wallace\'s on the weekends.',
      'We\'re doing a calendar. Shared custody. Ida\'s making a spreadsheet. She seems very excited about the spreadsheet.',
      'Here. I knitted this while I was worried. Then I kept knitting. Four households\' worth of cat hair. It\'s very warm. It judges you a little.',
    ]);
    yield g.give('sq_cat_cardigan');
    const pal = pickPal(['cat', 'housecat', 'cat_orange']);
    if (pal) yield* givePal(g, pal, '(Mr. Fluffington looks at you. Then sits on YOUR foot. That\'s a fifth family. He\'s very busy.)');
    else yield* reward(g, 'sundae', 1, 60);
    g.set('sq.cat.done');
    sqToast(g, '"Four Names, One Cat" complete!');
    return;
  }
  if (g.flag('sq.cat.start')) {
    const left = CAT_HOMES.filter(h => !g.flag('sq.cat.' + h.key)).map(h => h.who);
    yield g.say('Mrs. Halvorsen', [`Any sign of him? Try ${left.join(', ').replace(/, ([^,]*)$/, ' and $1')}. They have the best windowsills on the street.`, 'Orange. Dignified. Answers to nothing.']);
    return;
  }
  yield g.say('Mrs. Halvorsen', [
    'Have you seen my cat? Mr. Fluffington. Orange. Dignified. Answers to nothing.',
    'He hasn\'t been home in three days. Sometimes four. Sometimes he comes home looking very well fed and I haven\'t fed him. I don\'t like to think about it.',
  ]);
  const r = yield g.ask('Mrs. Halvorsen', 'Could you ask the neighbors? Ida, Wallace and Augusta. They all have good windowsills. And weak wills.', ['I\'ll ask around', 'Not now']);
  if (r !== 0) { yield g.say('Mrs. Halvorsen', 'Of course. I\'ll make more posters. I\'ve made forty. He\'s on every pole. He\'d hate it. He\'d love it.'); return; }
  g.set('sq.cat.start');
  sqToast(g, '"Four Names, One Cat": ask Ida, Wallace and Augusta on the street about Mr. Fluffington.');
}
function* catNeighborTalk(g, h) {
  const name = h.who;
  if (g.flag('sq.cat.done')) { yield g.say(name, `${h.name}'s on the calendar now. Officially. I've never felt so organized about loving something.`); return; }
  if (!g.flag('sq.cat.start')) { yield g.say(name, `Have you seen ${h.name}? Orange. Very handsome. Comes and goes. Mostly comes. Mostly for tuna.`); return; }
  yield g.say(null, `(${leadName(g)} describes Mr. Fluffington. Orange. Dignified. Answers to nothing.)`);
  yield g.say(name, h.line);
  yield g.say(name, `...Wait. "Mr. Fluffington"? He has another NAME?`);
  if (!g.flag('sq.cat.' + h.key)) {
    g.set('sq.cat.' + h.key);
    const n = catSeen(g.state);
    sqToast(g, n >= CAT_HOMES.length ? '"Four Names, One Cat": that\'s all three. Back to Mrs. Halvorsen.' : `"Four Names, One Cat": ${n} of ${CAT_HOMES.length} neighbors.`);
  }
}

// ============================================================================ 21. WAITING FOR THE 41 (downtown <-> park)
// Otis has waited for the 41 since 2009. Its driver, Rhoda, went on lunch in 2009 and never came back.
function* busOffer(g) {
  if (g.flag('sq.bus.start')) {
    yield g.say('Otis', g.flag('sq.bus.cap')
      ? 'You found her CAP? Go! Give it to Rhoda! I\'ll be here. I\'m always here. That\'s the problem and the solution.'
      : g.flag('sq.bus.asked')
        ? 'Her cap? She lost it at the park? ...Everything ends up at the park lost and found. Ned has a box. Ned is the box, spiritually.'
        : 'Rhoda. Downtown. On lunch. Since 2009. You can\'t miss her. She has a sandwich that has seen things.');
    return;
  }
  const r = yield g.ask('Otis', 'Unless... you\'d look for the driver? Rhoda. She went on lunch in 2009. The 41 went with her. I think she\'s still downtown somewhere. Eating.', ['I\'ll look', 'Not now']);
  if (r !== 0) { yield g.say('Otis', 'That\'s okay. I\'ll wait. I\'m very good at it. I should put it on a resume.'); return; }
  g.set('sq.bus.start');
  sqToast(g, '"Waiting for the 41": find Rhoda, the driver of the 41, somewhere downtown.');
}
function* rhodaTalk(g) {
  if (g.flag('sq.bus.done')) {
    yield g.say('Rhoda', g.random([
      'Back on the route. Lunch is thirty minutes now. It feels like nothing. It feels like a sneeze.',
      'The 41 goes around the block, past the park, and back. Otis rides it every time. He waves at the bus stop. Nobody\'s there. He says it\'s for old times\' sake.',
    ]));
    return;
  }
  if (g.has('sq_bus_cap')) {
    yield g.say(null, '(Rhoda puts on the cap. She stands up. Fifteen years of lunch fall off her at once.)');
    yield g.say('Rhoda', ['Route 41. ...I remember everything. Left on Elm. Right on Bellwether. Wave at the man by the bakery.', 'Who\'s waiting? Otis? OTIS? He\'s still at the stop? ...Of course he is. Otis was always on time. I was always on lunch.']);
    g.take('sq_bus_cap');
    g.set('sq.bus.capped');
    sqToast(g, '"Waiting for the 41": Rhoda\'s back on the route. Go tell Otis.');
    return;
  }
  if (!g.flag('sq.bus.start')) {
    yield g.say('Rhoda', ['On lunch. Don\'t mind me.', '(She has been on lunch for a while. Her sandwich has a calendar next to it. The calendar says 2009.)']);
    return;
  }
  if (!g.flag('sq.bus.asked')) {
    yield g.say('Rhoda', [
      'Otis? From the 41 stop? ...He\'s still WAITING?',
      'I went on lunch in 2009. Nobody told me to come back. Nobody tells you to stop eating lunch. You just keep going. It\'s been a very long sandwich.',
      'I\'d drive the 41 again. I would. But I can\'t drive without my cap. Regulations. I wrote the regulations. Page one: the cap.',
      'Lost it on a windy day at the park. Blew right off my head. Probably ended up in a lost and found. Things do.',
    ]);
    g.set('sq.bus.asked');
    sqToast(g, '"Waiting for the 41": Rhoda\'s cap blew away in the park in 2009. Try Ned\'s lost & found box by the pond.');
    return;
  }
  yield g.say('Rhoda', 'Still on lunch. Find my cap and I\'ll drive. The park lost and found, probably. Things go there to be found by somebody else.');
}
function* nedBusCap(g) {
  if (!g.flag('sq.bus.asked') || g.flag('sq.bus.cap')) return false;
  yield g.say('Lost & Found Ned', ['A bus driver\'s cap? Route 41? ...It blew in here in 2009. Landed right in the box. Like it wanted to be found.', 'I tried it on once. I felt like I knew where I was going. Scary. Take it.']);
  yield g.give('sq_bus_cap');
  g.set('sq.bus.cap');
  return true;
}
function* busPayoff(g) {
  yield g.say(null, '(A bus pulls up to the stop. The sign says 41. The driver is wearing a cap.)');
  yield g.say('Otis', '...Is that...');
  yield g.say('Rhoda', 'Route 41. Sorry I\'m late, Otis.');
  yield g.say('Otis', ['Fifteen years. I KNEW it. Everybody said "Otis, it\'s not coming." I said "it\'s on the schedule." The schedule was RIGHT.', '...Where are we going?']);
  yield g.say('Rhoda', 'Wherever the 41 goes.');
  yield g.say('Otis', 'Where does the 41 go?');
  yield g.say('Rhoda', 'I don\'t know. I never finished the route. Let\'s find out.');
  yield g.say('Otis', 'Here. My transfer. Fifteen years old, never used. Technically still valid. Rhoda says she\'ll honor it. On any bus. Forever. That\'s union.');
  yield g.give('sq_bus_pass');
  yield* pay(g, 150);
  g.set('sq.bus.done');
  sqToast(g, '"Waiting for the 41" complete!');
}

// ============================================================================ 22. WILL THE PARENTS OF DUNCAN FENWICK... (Galleria <-> suburb)
function* duncanTalk(g) {
  if (g.flag('sq.lost.done')) {
    yield g.say('Duncan', g.random([
      'Sunday lunch at the food court with Mom and Dad. Mom still says "meet at Sears." We meet at the information desk. It\'s tradition now.',
      'I took my break. My first break. Twenty-six years of unused breaks. I\'m going to take them all. I\'ll be back in 2051.',
    ]));
    return;
  }
  if (g.has('sq_spare_key')) {
    yield g.say(null, `(${leadName(g)} hands Duncan the spare key.)`);
    yield g.say('Duncan', ['The spare key. To the Buick.', '...They kept the Buick.']);
    yield g.say(null, '(Duncan picks up the microphone. In a voice that has made the same announcement every hour for twenty-six years, he says:)');
    yield g.say('Duncan', '"Will Duncan Fenwick please... go to the parking lot. Your parents are in the car. They have been in the car."');
    yield g.say('Duncan', ['I\'m going. I\'m finally going. I\'m taking my break.', 'Here. My lanyard. It opens nothing. It never opened anything. But people trust you when you wear it. Use that power wisely.']);
    g.take('sq_spare_key');
    yield g.give('sq_lanyard');
    yield* reward(g, 'feast', 1, 90);
    g.set('sq.lost.done');
    sqToast(g, '"Will the Parents of Duncan Fenwick..." complete!');
    return;
  }
  if (g.flag('sq.lost.start')) {
    yield g.say('Duncan', g.flag('sq.lost.found')
      ? 'You FOUND them? ...Do they have something for me? They always had something for me. Usually a granola bar.'
      : ['They lived in the Green Shire suburbs. Look for a couple who seem like they\'re waiting for someone.', 'Mom wears a visor. Dad looks like a man who has been patient for a very long time.']);
    return;
  }
  yield g.say(null, '(The PA crackles: "Will the parents of a Duncan Fenwick please come to the information desk.")');
  yield g.say('Duncan', [
    'That\'s me. I\'m Duncan. I\'m thirty-four.',
    'Mom said meet at Sears. In 1998. Sears closed. I waited at the place that used to be Sears. Then at the information desk.',
    'Then I got a job at the information desk, so I could wait professionally. I make the announcement myself. Every hour.',
  ]);
  const r = yield g.ask('Duncan', 'They lived in the Green Shire suburbs. If you\'re out that way... look for a couple who seem like they\'re waiting for someone?', ['I\'ll look', 'Not now']);
  if (r !== 0) { yield g.say('Duncan', 'That\'s fine. I\'ll make the announcement again in an hour. I have a really good announcement voice. It\'s the only thing I\'ve practiced.'); return; }
  g.set('sq.lost.start');
  sqToast(g, '"Will the Parents of Duncan Fenwick...": find Duncan\'s parents in the suburb. They\'re waiting for someone.');
}
function* fenwickTalk(g, who) {
  if (g.flag('sq.lost.done')) {
    yield g.say(who, who === 'Mrs. Fenwick'
      ? 'He took a BREAK! Our Duncan! He\'s never taken a break! We\'re so proud. We had the Buick detailed.'
      : 'Twenty-six years in the parking lot and he was inside the whole time. We could\'ve gotten a pretzel.');
    return;
  }
  if (!g.flag('sq.lost.start')) {
    yield g.say(who, who === 'Mrs. Fenwick'
      ? ['We\'re waiting for our son. He said meet at the car.', 'In 1998. We\'re very patient people. We\'ve had the car washed nine hundred times.']
      : ['(Mr. Fenwick is sitting very still, holding car keys, looking at the horizon like it owes him a son.)']);
    return;
  }
  if (g.flag('sq.lost.found')) {
    yield g.say(who, 'Give Duncan the key! He\'ll know what it means. It means "we\'re in the car." It has always meant "we\'re in the car."');
    if (!g.has('sq_spare_key')) yield g.give('sq_spare_key');
    return;
  }
  yield g.say('Mrs. Fenwick', ['Duncan? Our Duncan? At the INFORMATION DESK?', 'We were at the CAR! He said the car! ...Did he say the car? Ron, did he say the car?']);
  yield g.say('Mr. Fenwick', ['...', 'I said Sears, Linda. In 1998. I said Sears.']);
  yield g.say('Mrs. Fenwick', ['Oh, we are NOT doing this again. Twenty-six years.', 'Here. Give him the spare key to the Buick. He\'ll know what it means.']);
  yield g.give('sq_spare_key');
  g.set('sq.lost.found');
  sqToast(g, '"Will the Parents of Duncan Fenwick...": bring the spare key to Duncan at the Galleria information desk.');
}

// ============================================================================ 23. MADAME ESMERALDA IS NEVER WRONG (park, all game, payoff at the parade)
const PREDICTIONS = [
  { need: 3, said: 'A bird will wear a crown. You will make him take it off. Gently.', paid: ['The GOOSE! The goose in the crown! I said that! I said that BEFORE!', 'Well. Around the same time. Psychics are allowed a little lag.'], prize: ['coffee', 2, 40] },
  { need: 4, said: 'A raccoon will hold public office. You will vote. Not for him.', paid: ['A raccoon. In OFFICE. With a gavel. I saw that in my crystal ball.', 'And in the newspaper. But first in the ball.'], prize: ['lucky_dice', 1, 80] },
  { need: 7, said: 'A man in a tall glass tower will say one word so often it stops being a word.', paid: ['"Synergy." I KNEW it. I had it written down. On a napkin. The napkin says "synergy" so many times it stopped being a napkin.'], prize: ['feast', 1, 120] },
];
function* esmeraldaTalk(g) {
  const p = prog(g.state);
  if (g.flag('sq.fortune.done')) { yield g.say('Madame Esmeralda', 'I predict you\'ll talk to me again. ...See? Never wrong.'); return; }
  if (!g.flag('sq.fortune.start')) {
    yield g.say('Madame Esmeralda', [
      'Madame Esmeralda. Psychic. First reading free. All readings free. I just want to be right.',
      '(She waves her hands over a crystal ball. It\'s a snow globe with the snow taken out.)',
      'I see... three things.',
    ]);
    yield g.say('Madame Esmeralda', PREDICTIONS.map((x, i) => `${i + 1}. ${x.said}`));
    yield g.say('Madame Esmeralda', ['Come back each time one comes true. You\'ll know. I\'ll know first.', 'And when all three have happened... find me at the parade. I\'ll tell you a secret.']);
    g.set('sq.fortune.start');
    sqToast(g, '"Madame Esmeralda Is Never Wrong": come back to her each time a prediction comes true.');
    if (!PREDICTIONS.some(x => p >= x.need)) return;
    yield g.say('Madame Esmeralda', '(She squints at you.) ...Wait. Some of these already happened? Hold on. Let me be right about those first.');
  }
  let paid = 0;
  for (let i = 0; i < PREDICTIONS.length; i++) {
    const x = PREDICTIONS[i];
    if (p < x.need || g.flag('sq.fortune.p' + (i + 1))) continue;
    g.set('sq.fortune.p' + (i + 1)); paid++;
    yield g.say('Madame Esmeralda', x.paid);
    yield* reward(g, x.prize[0], x.prize[1], x.prize[2]);
  }
  const left = PREDICTIONS.filter((x, i) => !g.flag('sq.fortune.p' + (i + 1)));
  if (!left.length) { yield g.say('Madame Esmeralda', 'All three! Never wrong. Now: the parade. Find me there. Secret. Big one.'); return; }
  if (!paid) yield g.say('Madame Esmeralda', [`Not yet. Still waiting on: "${left[0].said}"`, 'Patience. The future is slow. Like a snail. A fast snail, but a snail.']);
}
function* esmeraldaParade(g) {
  if (g.flag('sq.fortune.done')) { yield g.say('Madame Esmeralda', 'I predict a lovely afternoon. Low risk. I can see the sky from here.'); return; }
  if (!g.flag('sq.fortune.start')) {
    yield g.say('Madame Esmeralda', ['Madame Esmeralda. Psychic. I predicted you would walk past me today.', '...And you did. Never wrong. Have a lovely parade.']);
    return;
  }
  for (let i = 0; i < PREDICTIONS.length; i++) {   // everything has come true by now; settle up
    if (g.flag('sq.fortune.p' + (i + 1))) continue;
    g.set('sq.fortune.p' + (i + 1));
    yield g.say('Madame Esmeralda', PREDICTIONS[i].paid);
    yield* reward(g, PREDICTIONS[i].prize[0], PREDICTIONS[i].prize[1], PREDICTIONS[i].prize[2]);
  }
  yield g.say('Madame Esmeralda', [
    'You came! I predicted that. Okay, the secret.',
    '(She leans in.) I\'m not psychic.',
    'I read the park noticeboard very, very carefully. And I listen to pigeons. Pigeons know EVERYTHING. Doris has a newsletter.',
    'But I was never wrong. That\'s the important part. Here. My crystal ball. Don\'t shake it. There\'s nothing in it. That was always the trick.',
  ]);
  yield g.give('sq_crystal_ball');
  g.set('sq.fortune.done');
  sqToast(g, '"Madame Esmeralda Is Never Wrong" complete!');
}

// ============================================================================ 24. FREE SAMPLES (park + downtown -> Ranger Bev)
// Empty Korvac Krisps bags ("Just Go Along With It.") are everywhere. Bev is quietly building a case against her boss.
let bagCanvas = null;
function krispBag() {   // fallback sprite until the props owner's 'korvac_bag' exists
  if (bagCanvas) return bagCanvas;
  const c = makeCanvas(12, 12), g = c.getContext('2d');
  const px = (col, x, y, w = 1, h = 1) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
  const K = '#2b1d3a';
  px(K, 1, 3, 10, 8); px(K, 2, 2, 8, 1);
  px('#e8484e', 2, 3, 8, 7); px('#f27a6a', 2, 3, 8, 1);       // bag
  px('#f2d24a', 3, 5, 6, 3); px('#e8484e', 5, 6, 2, 1);       // label
  px('#c83a3a', 2, 9, 8, 1);
  return (bagCanvas = c);
}
const KRISP_SPOTS = [   // [map, frac x, frac y]
  ['park', 0.12, 0.3], ['park', 0.45, 0.62], ['park', 0.88, 0.25], ['park', 0.3, 0.88],
  ['city', 0.15, 0.55], ['city', 0.6, 0.15], ['city', 0.85, 0.75], ['city', 0.4, 0.92],
];
const KRISP_TIERS = [[4, 'sundae', 2], [8, 'sq_ranger_whistle', 1]];
const krispTotal = () => KRISP_SPOTS.filter(([id]) => MAPS[id]).length;
const krispRecalled = s => !!s.flag('ch8.done');   // Thorne arrested, Korvac recalls every bag (same switch as park_common's DEAL_ON)
const krispHanded = s => Math.max(0, Math.min(KRISP_SPOTS.length, Number(s.flag('sq.krisp.handed')) || 0));
function* krispPickup(g, i) {
  yield g.say(null, g.random([
    '(An empty bag of Korvac Krisps. "FREE SAMPLE! Just Go Along With It." The bag smells like agreeing.)',
    '(A Korvac Krisps bag, licked clean. On the back, in very small print: "May cause agreement.")',
    '(An empty Korvac Krisps bag, folded into a tiny neat square. Whoever ate these was VERY cooperative.)',
  ]));
  yield g.give('sq_krisps_bag', 1, { silent: true });
  g.set('sq.krisp.' + i);
  g.npc('sq_krisp_' + i)?.hide();
  const carried = g.count('sq_krisps_bag'), found = KRISP_SPOTS.filter((_, k) => g.flag('sq.krisp.' + k)).length;
  yield g.say(null, `(${leadName(g)} pocketed the bag. That's ${found} of ${krispTotal()}.)`);
  if (!g.flag('sq.krisp.start') && carried === 1) yield g.say(null, '(Somebody official should probably see this. Ranger Bev, maybe.)');
}
// Runs before Ranger Bev's own chat at the ranger station. Returns true if it took the conversation.
function* bevKrisps(g) {
  const carried = g.count('sq_krisps_bag'), handed = krispHanded(g.state), total = krispTotal();
  if (krispRecalled(g.state)) {   // after the arrests: no new errand; anyone mid-errand gets closure and the whistle
    if (g.flag('sq.krisp.done') || (!g.flag('sq.krisp.start') && !carried)) return false;
    if (carried) g.take('sq_krisps_bag', carried);
    g.set('sq.krisp.handed', total);
    yield g.say('Ranger Bev', [
      `${carried ? 'Oh, more bags. Thank you. ' : ''}Korvac recalled them. Every bag, every vending machine, every "free sample" table in town. A truck came. The driver looked very tired.`,
      'I\'m keeping the scrapbook anyway. Officer Grumble asked for a copy. He said it was "the best-organized evidence he\'s seen in thirty years." I\'m having that framed.',
    ]);
    if (!g.flag('sq.krisp.r4')) { g.set('sq.krisp.r4'); yield* reward(g, 'sundae', 2, 60); }
    g.set('sq.krisp.r8');
    yield g.say('Ranger Bev', 'And this. My ranger whistle. You blow it when something\'s wrong. I don\'t think I\'ll need it for a while. Take it. Keep it handy anyway.');
    yield g.give('sq_ranger_whistle', 1);
    g.set('sq.krisp.done');
    sqToast(g, '"Free Samples" complete!');
    return true;
  }
  if (!g.flag('sq.krisp.start')) {
    if (prog(g.state) < 1 && !carried) return false;
    yield g.say('Ranger Bev', [
      '(quietly) Can I ask you something off the record? Those free Korvac Krisps. They\'re by every bench.',
      'Nobody remembers taking one. Everybody who eats one says "sounds good!" to everything. I asked Chief Thorne about it.',
      'He said "Don\'t worry about it, Bev." That\'s four times this week. I\'ve started worrying about it on a schedule.',
      'If you find any empty bags, in the park or downtown, bring them to me. I\'m making a scrapbook. A very serious scrapbook. With dates.',
    ]);
    g.set('sq.krisp.start');
    sqToast(g, `"Free Samples": bring empty Korvac Krisps bags from the park and downtown to Ranger Bev (${handed}/${total}).`);
    if (!carried) return true;
  }
  if (!carried) return false;
  const now = Math.min(total, handed + carried);
  g.take('sq_krisps_bag', carried);
  g.set('sq.krisp.handed', now);
  yield g.say(null, `(${leadName(g)} hands over ${carried} empty bag${carried > 1 ? 's' : ''}. Bev puts on rubber gloves. Then a second pair.)`);
  yield g.say('Ranger Bev', now >= total
    ? [g.flag('conspiracy.slips') || prog(g.state) >= 4   // the raccoons' shipping slips (Ch4) are where the name first turns up
        ? 'That\'s all of them. Same lot number as those crates the raccoons had. "KORVAC FOODS, ATTN: CHIEF THORNE." The CHIEF. Of my RANGERS.'
        : 'That\'s all of them. Every lot number ships to the same address. Somebody rubbed the address off with a thumb. A big, official thumb.',
      'I\'m going to need a bigger corkboard. And more red string. And a sandwich I made myself.']
    : now < 2 ? [`${now} of ${total}. I put it under a magnifying glass. It said "Just Go Along With It." I said "no." Out loud. To a bag. It felt incredible.`]
    : g.random([
      [`${now} of ${total}. I\'m labeling them. EXHIBIT A, EXHIBIT B. Dmitri wanted this one to be EXHIBIT DMITRI. I said no. He made a note.`],
      [`${now} of ${total}. Same lot number on every bag. You know who orders snacks by the crate? Not rangers. Rangers bring a sandwich.`],
      [`${now} of ${total}. I put one under a magnifying glass. It said "Just Go Along With It." I said "no." Out loud. To a bag. It felt incredible.`],
    ]));
  for (const [need, id, n] of KRISP_TIERS) {
    const f = 'sq.krisp.r' + need;
    if (now < Math.min(need, total) || g.flag(f)) continue;
    g.set(f);
    if (id === 'sq_ranger_whistle') {
      yield g.say('Ranger Bev', 'Here. My ranger whistle. You blow it when something\'s wrong. I blew it at my boss yesterday. Just once. Down the hall. He didn\'t know where it came from. Best day of my career.');
      yield g.give(id, n);
      g.set('sq.krisp.done');
      sqToast(g, '"Free Samples" complete!');
    } else {
      yield g.say('Ranger Bev', 'That\'s enough to start a case file. Here. Real snacks. From a store. With a receipt. Eat them with your whole free will.');
      yield* reward(g, id, n, 60);
    }
  }
  return true;
}

// ============================================================================ looks
const L = {
  lou:      { skin: 'a', hair: '#c8a878', hairStyle: 'short', shirt: '#e8484e', pants: '#f2d24a', hat: 'cap', hatColor: '#f2f2f2' },
  murl:     { skin: 'c', hair: '#e8e8e8', hairStyle: 'wild', shirt: '#3a5a8a', pants: '#2a2a3a', hat: 'beanie', hatColor: '#2a3a5a', coat: true },
  pruitt:   { skin: 'a', hair: '#7a5a3a', hairStyle: 'short', shirt: '#e8e0c8', pants: '#6a7a8a', accent: '#e8484e', accentStyle: 'vest', hat: 'chef', hatColor: '#ffffff' },
  glimm:    { skin: 'd', hair: '#8a5a8a', hairStyle: 'bun', shirt: '#6a5a9a', pants: '#3a3050', coat: true, accent: '#f2d24a', accentStyle: 'badge' },
  pam:      { skin: 'b', hair: '#c87a3a', hairStyle: 'long', shirt: '#7aa060', pants: '#5a7a4a' },
  frankie:  { skin: 'a', hair: '#3a2a2a', hairStyle: 'short', shirt: '#ffffff', pants: '#3a3a4a', hat: 'cap', hatColor: '#e8484e', accent: '#f2d24a', accentStyle: 'vest' },
  gus:      { skin: 'c', hair: '#5a5a5a', hairStyle: 'bald', shirt: '#8a6a4a', pants: '#4a4a3a', coat: true },
  desmond:  { skin: 'b', hair: '#2a2a2a', hairStyle: 'short', shirt: '#dfe4ee', pants: '#3a4050', accent: '#3a5a9a', accentStyle: 'tie' },
  marcel:   { skin: 'd', hair: '#1a1a1a', hairStyle: 'short', shirt: '#f2f2f2', pants: '#1a1a1a', hat: 'beanie', hatColor: '#1a1a1a', accent: '#e8484e', accentStyle: 'badge' },
  lorraine: { skin: 'c', hair: '#5a3a2a', hairStyle: 'bun', shirt: '#e88a3a', pants: '#3a4a6a', hat: 'hardhat', hatColor: '#f2d24a', accent: '#c8f04a', accentStyle: 'vest' },
  nigel:    { skin: 'b', hair: '#5a4a3a', hairStyle: 'short', shirt: '#c8d0e0', pants: '#4a4a5a', hat: 'headphones', hatColor: '#2a2a3a', glasses: true, accent: '#3a7ae8', accentStyle: 'badge' },
  ingrid:   { skin: 'a', hair: '#d8b060', hairStyle: 'bun', shirt: '#e8e0f0', pants: '#4a4060', glasses: true, accent: '#e84a8a', accentStyle: 'badge' },
  stuart:   { skin: 'c', hair: '#3a2a20', hairStyle: 'short', shirt: '#e0ecf0', pants: '#3a4050', accent: '#4a6aa8', accentStyle: 'tie' },
  wanda:    { skin: 'd', hair: '#2a1a1a', hairStyle: 'ponytail', shirt: '#4a6a8a', pants: '#3a3a4a', hat: 'hardhat', hatColor: '#e8e8e8', accent: '#f0f04a', accentStyle: 'vest' },
  tilly:    { skin: 'c', hair: '#c8502a', hairStyle: 'pigtails', shirt: '#f2d24a', pants: '#3a6aaa', kid: true },
  esmeralda:{ skin: 'b', hair: '#2a1a3a', hairStyle: 'long', shirt: '#7a3a9a', pants: '#3a2a4a', scarf: '#e8b048', dress: '#5a2a7a' },
  halvorsen:{ skin: 'a', hair: '#e8e8e8', hairStyle: 'bun', shirt: '#e88aa8', pants: '#5a5a7a', old: true, glasses: true },
  ida:      { skin: 'd', hair: '#3a2a1a', hairStyle: 'curly', shirt: '#6ac0e0', pants: '#4a5a7a' },
  wallace:  { skin: 'b', hair: '#8a6a4a', hairStyle: 'buzz', shirt: '#3a6a3a', pants: '#3a3a4a', beard: 'stache', hat: 'cap', hatColor: '#2a3a6a' },
  augusta:  { skin: 'c', hair: '#d8d8d8', hairStyle: 'bun', shirt: '#a83a48', pants: '#3a2a3a', old: true, dress: '#7a2a3a' },
  rhoda:    { skin: 'd', hair: '#4a2a1a', hairStyle: 'short', shirt: '#4a6aa8', pants: '#2a2a3a', accent: '#f2d24a', accentStyle: 'badge' },
  duncan:   { skin: 'a', hair: '#a87a4a', hairStyle: 'swoop', shirt: '#e8484e', pants: '#3a3a4a', accent: '#3a7ae8', accentStyle: 'badge' },
  mrsfen:   { skin: 'a', hair: '#c8a878', hairStyle: 'short', shirt: '#7ac0a0', pants: '#5a5a6a', hat: 'visor', hatColor: '#e8e8e8', old: true },
  mrfen:    { skin: 'a', hair: '#c8c8c8', hairStyle: 'bald', shirt: '#b8a888', pants: '#4a4a3a', old: true, glasses: true },
  hal:      { skin: 'a', hair: '#d8d8d8', hairStyle: 'short', shirt: '#8a6a4a', pants: '#3a4a6a', hat: 'hardhat', hatColor: '#e8e8e8', accent: '#e88a3a', accentStyle: 'vest' },
};

// ============================================================================ hint boards
function* boardTalk(g, region) {
  const s = g.state, notes = [];
  const add = (cond, t) => { if (cond) notes.push(t); };
  if (region === 'park') {
    add(!g.flag('sq.pell.start'), '"LOST: the name of a pigeon. Old man by the fountain. Reward: gratitude."');
    add(!g.flag('sq.trade.1'), '"LOST & FOUND: ask Ned by the pond. Everything goes somewhere."');
    add(!g.flag('sq.cap.met'), '"BOTTLE CAPS WANTED. See Cap\'n Murl by the water. Not a real captain."');
    add((g.flag('sq.snail.won') || 0) < 3, '"CHALLENGER WANTED: fastest snail in Bellwether seeks opponent. Must be slow. -M.Q."');
    add(g.has('sq_ficus'), '"The Old Oak gets the best sun in the park." (Somebody drew a little plant smiling.)');
    add(prog(s) >= 1 && !krispRecalled(s) && !g.flag('sq.krisp.start'), '"FREE KORVAC KRISPS! Take one! Take two! Just Go Along With It!" Underneath, in ranger green: "PLEASE DON\'T. -B."');
    add(!g.flag('sq.balloon.start'), '"LOST: red balloon. Has a face. The face is worried. Please tell Tilly if seen. -Tilly (age 7)"');
    add(!g.flag('sq.fortune.start'), '"PSYCHIC READINGS by Madame Esmeralda. First one free. All of them free. She just wants to be right."');
  } else if (region === 'suburb') {
    add(!g.flag('sq.friend.met'), '"FRIENDOLOGY LECTURE SERIES: Prof. Glimm. Attendance so far: 0. Be the first!"');
    add(done(s, 2) && !g.flag('sq.gnome.start'), '"Gnome on Lawn 14 would like to talk about the ocean. He is very serious about it."');
    add(!g.flag('sq.statue.met'), '"Visit the statue of Clement Bellwether! (The other one.) He likes questions. He likes ASKING questions."');
    add(!g.flag('sq.trade.2'), '"FRISBEE WANTED for depressed dog. Contact the man who is always grilling."');
    add(!g.flag('sq.cat.start'), '"LOST CAT: Mr. Fluffington. Orange. Dignified. Answers to nothing. See Mrs. Halvorsen." (There are forty of these.)');
    add(g.flag('sq.mom.start') && !g.flag('sq.mom.done'), '"COMMUNITY GARDEN: take what you need. Lettuce is overproducing. Please. PLEASE take lettuce."');
  } else {
    add(!g.flag('sq.hotdog.start'), '"COURIER WANTED. Must have legs. Inquire at Frankie\'s Franks."');
    add(!g.flag('sq.mime.done'), '"Marcel the Mime — LIVE! Help needed with a box. (There is no box.)"');
    add(done(s, 5) && !g.flag('sq.union.applied'), '"LOCAL 212 IS RECRUITING. Ask for Delegate Doris. She is on a sign."');
    add(!g.flag('sq.trade.3'), '"Man on lunch break looking at the sky. Not a notice. Just an observation."');
    add(done(s, 5) && !g.flag('sq.hal.start'), '"Job site west of downtown: someone named Hal is retiring. Nobody has noticed."');
    add(done(s, 5) && !g.flag('sq.cone.start'), '"SAFETY NOTICE: one (1) traffic cone missing from Lumen Site 1. Answers to \'Cone.\' If found, see Wanda. -Site Safety"');
    add(done(s, 6) && !g.flag('sq.thread.start'), '"LUMEN HQ IT DESK, 4F: Is your appliance emailing you? See Nigel. Bring patience. Do NOT reply-all to this notice."');
  }
  if (prog(s) >= 4 && prog(s) < 6) notes.push('"LOST: one (1) normal day. Last seen before Tuesday. Return to Officer Grumble. No questions. PLEASE no questions."');
  yield g.say(null, '(A community bulletin board.)');
  if (!notes.length) { yield g.say(null, '"YARD SALE: everything must go. Except the yard." Nothing else you haven\'t already seen.'); return; }
  yield g.say(null, notes.slice(0, 3));
}

// ============================================================================ ambient townsfolk & critters
// Each: [id-suffix, sprite opts, name, staged lines table]. Added only where a map is sparse.
const A = (look) => ({ look });
const C = (id) => (CRITTER_IDS.includes(id) ? { critter: id } : ENEMY_ART_IDS.includes(id) ? { enemyArt: id } : null);   // skip if no art
// critter one-liners are narration (speaker null) unless the critter is a talker
const N = null;
const AMBIENT = {
  park: [
    ['duck', C('duck'), N, { 0: '(A duck. It looks at you like it wants to say something. Then it looks at the pond, where Quack used to be. Then it doesn\'t.)', 6: '(The duck sees Quack and quacks twice, which in duck is "good morning." Quack quacks twice back. The duck does a small, private lap of the pond.)' }],
    ['birdwatcher', A({ skin: 'a', hair: '#8a8a8a', hairStyle: 'short', shirt: '#7a8a4a', pants: '#5a4a3a', hat: 'ranger', hatColor: '#7a6a4a' }), 'Birdwatcher', { 0: 'Pigeon. Pigeon. Pigeon. Pigeon. Goose. GOOSE? No. Pigeon.', 1: 'The pigeons are wearing little hats now. I\'ve updated my guidebook. In pen. It\'s a commitment.', 3: 'A goose winked at me. Forty years of birding. No bird has ever winked at me. I don\'t know what it means and I\'m afraid to find out.' }],
    ['squirrel', C('squirrel'), N, { 0: '(The squirrel is burying something. It stops. It looks at you. It buries it faster.)', 1: '(The squirrel holds up an acorn, very seriously. You get the feeling it has a name, and that the name is private.)' }],
    ['picnicker', A({ skin: 'c', hair: '#5a2a1a', hairStyle: 'long', shirt: '#e88aa8', pants: '#5a5a8a' }), 'Picnicker', { 0: 'I brought a sandwich for me and a sandwich for the ants. It\'s about diplomacy.', 2: 'The ants returned my sandwich. Untouched. With a note: "We\'re fine. Are YOU fine?" I am not fine.', 6: 'Is the ground humming? I thought it was my sandwich. I\'ve been talking to my sandwich.' }],
    ['duckling', C('duckling'), N, { 0: '(A duckling is following you. It has decided you are its mother. You are a turtle. It does not care.)' }],
    ['kid', A({ skin: 'd', hair: '#e8c85a', hairStyle: 'wild', shirt: '#f2d24a', pants: '#3a6aaa', kid: true }), 'Kid', { 0: 'Are you a turtle? A REAL turtle? Can you do a flip? You can\'t do a flip. That\'s okay. I can\'t either.', 2: 'My class hamster ran away. Mrs. Okafor says he "went to live on a farm." There\'s no farm near here. I\'m onto her.', 8: 'I\'m in the parade! I\'m a tree! I have one line! It\'s "rustle"!' },
      function* (g) { const p = prog(g.state); if (p >= 2 && p < 8 && g.inParty('pip')) yield g.say('Pip', '(whispering) Tell Mrs. Okafor the farm is going GREAT.'); }],
    ['rabbit', C('rabbit'), N, { 0: '(A rabbit is eating one blade of grass with enormous concentration, like it\'s reading the terms and conditions.)' }],
    ['dogwalker', A({ skin: 'b', hair: '#3a2a1a', hairStyle: 'bun', shirt: '#9a6aca', pants: '#3a3a4a' }), 'Dog Walker', { 0: 'I walk six dogs. Today they\'re walking me. We\'re all fine with it.', 2: 'The dogs won\'t go near the fountain since the goose thing. Neither will I. We\'ve agreed.' }],
    ['dog', C('dog_small'), 'Small Dog', { 0: 'Arf! (Translation: "Have you seen a ball. Any ball. I\'ll take a theoretical ball.")', 3: 'Arf arf! (Translation: "The goose is nice now. I still don\'t trust him. I don\'t trust anyone taller than a bench.")' }],
    ['frog', C('frog'), N, { 0: '(A frog sits on a rock and ribbits once, slowly, like it\'s closing a meeting.)' }],
    ['butterfly', C('butterfly_big'), N, { 0: '(A butterfly lands on a dandelion, decides against it, and tries the next dandelion. It is a very particular butterfly.)' }],
    ['sparrow', C('sparrow'), N, { 0: '(A sparrow is taking a dust bath with the quiet dignity of someone at a very expensive spa.)' }],
    ['chipmunk', C('chipmunk'), 'Chipmunk', { 0: '(Cheeks full. It tries to say hello. It comes out "mmf." It nods, satisfied with the conversation.)' }],
  ],
  suburb: [
    ['mower', A({ skin: 'a', hair: '#a87a4a', hairStyle: 'short', shirt: '#e8e8e8', pants: '#5a6a4a', hat: 'cap', hatColor: '#4a8a4a' }), 'Neighbor', { 0: 'Lawn\'s exactly 2.75 inches. Bylaw says 2.75. I measured with a ruler. Then a second ruler. To check the first ruler.', 2: 'The sprinklers stopped enforcing. I still mow at 6 AM. Old habits. The neighbors hate it. I hate it. The lawn loves it.' }],
    ['cat', C('cat'), N, { 0: '(The cat stares at you. Slowly, deliberately, it knocks a pinecone off the curb. It holds eye contact the whole time.)', 4: '(The cat is wearing a tiny HOA badge. Nobody knows who gave it that. Nobody dares ask.)' }],
    ['kid2', A({ skin: 'b', hair: '#2a1a1a', hairStyle: 'short', shirt: '#e8484e', pants: '#3a3a6a', kid: true }), 'Kid', { 0: 'I\'m selling lemonade. It\'s a dollar. It\'s mostly water. That\'s the business model.', 2: 'A gnome bought my lemonade. He paid in a tiny shovel. I accepted. I\'m very flexible.' }],
    ['poodle', C('poodle'), 'Poodle', { 0: '(The poodle has a nicer haircut than anyone on this street and knows it.)', 2: 'Rrf. (The poodle won Best In Show in 2019. It recognizes Spike. They nod at each other, professionally.)' },
      function* (g) { if (prog(g.state) >= 2 && g.inParty('spike')) yield g.say('Spike', ['2019. A soft year.', '...She earned it. Do not repeat that.']); }],
    ['retiree', A({ skin: 'c', hair: '#e8e8e8', hairStyle: 'bun', shirt: '#c8a8e8', pants: '#5a4a6a' }), 'Retiree', { 0: 'Sixty years on this street. I\'ve seen it all. Except the gnomes walking. I hadn\'t seen THAT.', 2: 'The gnomes got dental. I don\'t have dental. I\'m thinking of becoming a gnome.' }],
    ['orange', C('cat_orange'), N, { 0: '(An orange cat is asleep in a flowerbed, in direct violation of Bylaw 12(c). Nobody is going to say anything.)' }],
    ['mailcarrier', A({ skin: 'd', hair: '#5a3a2a', hairStyle: 'short', shirt: '#6a8aca', pants: '#3a4a7a', hat: 'cap', hatColor: '#3a4a7a' }), 'Mail Carrier', { 0: 'Neither rain nor sleet nor bylaw-enforcing sprinklers. Okay. The sprinklers slowed me down.', 5: 'I delivered a letter to a gnome today. It was from another gnome. On the same lawn. They\'re pen pals.' }],
    ['rabbit_s', C('rabbit'), N, { 0: '(A rabbit is eating a lawn worth more than your log. It has no regrets.)' }],
    ['dog_s', C('dog_small'), 'Small Dog', { 0: 'ARF! (Translation: "MAIL. MAIL. MAIL." It is not looking at the mail. It just likes the word.)' }],
    ['squirrel_s', C('squirrel'), N, { 0: '(A suburban squirrel is sitting in a bird feeder like it signed a lease. The birds filed a complaint with the HOA. The HOA is also scared of it.)' }],
  ],
  city: [
    ['commuter', A({ skin: 'b', hair: '#2a2a2a', hairStyle: 'short', shirt: '#3a3a4a', pants: '#2a2a3a', accent: '#e8484e', accentStyle: 'tie' }), 'Commuter', { 0: 'Can\'t talk. Late. Always late. I was born late. My mom said I was "fashionably due."', 6: 'My building got "synergized." I don\'t know what floor I work on anymore. I just ride the elevator. It\'s nice in there.' }],
    ['crow', C('crow'), 'Crow', { 0: '(A crow is holding a shiny bottle cap. It sees you looking. It puts the cap behind its back, badly.)', 5: 'CAW. (The crow and the union pigeons have a non-aggression pact. It\'s mostly about french fries.)' }],
    ['tourist', A({ skin: 'a', hair: '#e8a85a', hairStyle: 'long', shirt: '#4ac86a', pants: '#e8d8a8', hat: 'cap', hatColor: '#e8484e' }), 'Tourist', { 0: 'Is this Downtown Bellwether? The brochure had a fountain. And a bay. There\'s no bay.', 4: 'A raccoon charged me a "sidewalk usage fee." I paid it. He gave me a receipt! It was a leaf! I\'m framing it!' }],
    ['seagull', C('seagull'), N, { 0: '(A seagull, very far from any sea, stares at a hot dog with the focus of a surgeon.)' }],
    ['barista', A({ skin: 'c', hair: '#3a1a1a', hairStyle: 'bun', shirt: '#5a3a2a', pants: '#2a2a2a', accent: '#e8e0c8', accentStyle: 'vest' }), 'Barista', { 0: 'On break. 400 lattes today. 400 little leaves in the foam. I dream about leaves now.', 6: 'A guy from Lumen ordered a "synergy latte." I gave him a regular latte and said "synergy." He tipped forty dollars.' }],
    ['rat', C('rat'), N, { 0: '(The rat is carrying an entire bagel. It nods at you. Professional courtesy.)', 4: '(The rat has a tiny clipboard now. He\'s with the raccoon council. He looks overwhelmed.)' }],
    ['busker', A({ skin: 'd', hair: '#5a2a1a', hairStyle: 'wild', shirt: '#c85a3a', pants: '#3a3a5a', hat: 'beanie', hatColor: '#3a8a6a' }), 'Busker', { 0: 'I only know one song. It\'s about a park. I wrote it before all this. Now people cry. I don\'t know what I did.', 8: 'They asked me to play the parade! The one song! Forty minutes! I\'ll add verses! So many verses!' }],
    ['bigdog', C('dog_big'), 'Big Dog', { 0: 'Woof. (Translation: "I am a very good boy and I am waiting for my person outside the café and I will wait forever.")' }],
    ['pigeon_c', C('unionpigeon'), 'Union Pigeon', { 0: 'Coo. (It\'s wearing a tiny hard hat. It glares at your snacks. Collective bargaining has begun.)', 5: 'Coo! (It salutes you with one wing. You\'re known here now.)' }],
    ['skater', C('skater'), 'Skater', { 0: 'Whoa. A turtle. That\'s a skateboard with feelings.' }],
    ['mouse', C('mouse'), N, { 0: '(A city mouse in a tiny hurry. It\'s late for something. Everyone here is late for something.)' }],
  ],
  construction: [
    ['worker', A({ skin: 'b', hair: '#3a2a1a', hairStyle: 'short', shirt: '#e88a3a', pants: '#3a4a6a', hat: 'hardhat', hatColor: '#f2d24a' }), 'Worker', { 0: 'Third shift. Or fourth. They stopped numbering them. Now they\'re just called "the shift."', 6: 'Rex finally went home. We all stood around not knowing what to do. Somebody suggested "lunch." Revolutionary.' }],
    ['crow_k', C('crow'), N, { 0: '(A crow sits on a girder, overseeing everything. It is the only one here not on overtime.)' }],
    ['surveyor', A({ skin: 'a', hair: '#7a5a3a', hairStyle: 'bun', shirt: '#c8f04a', pants: '#5a5a5a', hat: 'hardhat', hatColor: '#ffffff' }), 'Surveyor', { 0: 'The ground reads different every time I measure it. Like it\'s breathing. My equipment\'s broken. It has to be broken.', 7: 'I put my ear to the ground. It said "ow." I\'m taking a personal day. Maybe a personal year.' }],
    ['possum', C('possum'), N, { 0: '(A possum is lying very still on a pallet. It\'s not pretending. It\'s on break. It has a union too, probably.)' }],
    ['seagull_k', C('seagull'), N, { 0: '(A seagull has claimed a lunchbox. Three workers are negotiating. The seagull is winning.)' }],
  ],
  lumen: [
    ['accountant', A({ skin: 'c', hair: '#2a2a2a', hairStyle: 'short', shirt: '#e8e8f0', pants: '#3a3a4a', accent: '#5a7aca', accentStyle: 'tie' }), 'Accountant', { 0: 'Did you book a meeting? You have to book a meeting to talk to me. This counts as a meeting. Please rate it.' }],
    ['janitor', A({ skin: 'd', hair: '#8a8a8a', hairStyle: 'short', shirt: '#5a7a8a', pants: '#3a4a5a', hat: 'cap', hatColor: '#3a4a5a' }), 'Janitor', { 0: 'Thirty years cleaning this tower. Mr. Lumen used to say hi. Then he got an elevator that skips my floor. ...He still says hi. Through the elevator. I can hear it.' }],
    ['parrot', C('parrot'), 'Office Parrot', { 0: 'SQUAWK. "LET\'S CIRCLE BACK." SQUAWK. "LET\'S TAKE THIS OFFLINE." (It has been here too long.)' }],
    ['goldfish', C('goldfish'), N, { 0: '(A goldfish in a desk bowl. The sticky note on the bowl says "EMPLOYEE OF THE MONTH." It has been every month.)' }],
  ],
  under: [
    ['glowworm', C('glowworm'), N, { 0: '(It glows a little brighter when you get close. It\'s shy. It\'s happy. It\'s both.)' }],
    ['bat', C('bat'), N, { 0: '(A bat hangs upside down and watches you with polite concern, like you\'re the one who\'s upside down.)' }],
    ['worm_a', C('worm'), N, { 0: '(An earthworm surfaces, says nothing, and goes back down. It has heard the Heartroot its whole life. It\'s used to it.)' }],
    ['mitten_a', C('mitten'), 'Lost Mitten', { 0: '(A lost mitten, waiting. It waves. It has been waving since 1962.)' }],
    ['mole_mouse', C('mouse'), N, { 0: '(A mouse who took a wrong turn in 1998 and decided to just live here. It looks content. It has a little lamp.)' }],
    ['kite_a', C('kite'), 'Lost Kite', { 0: '(A kite, deep underground, still trying to catch a wind that isn\'t coming. It likes trying.)' }],
  ],
};
function regionOf(id) {
  for (const r of ['park', 'suburb', 'city', 'construction', 'lumen', 'under']) if (id === r || id.startsWith(r + '_') || id.startsWith(r)) return r;
  return null;
}
function addAmbient(m, mapId, region) {
  let pool = AMBIENT[region];
  if (!pool) return;
  // side maps of a region (rooftops, subways...) only get critters; townsfolk stay on the main streets
  if (mapId !== region && region !== 'under' && region !== 'lumen') pool = pool.filter(e => e[1] && !e[1].look);
  if (!pool.length) return;
  const A0 = analyse(m);
  if (A0.walk < 300) return;                    // interiors and tiny rooms: leave them to their owners
  const real = m.npcs.filter(n => !n.kind && !/^_/.test(n.id)).length;
  const target = Math.min(28, Math.max(6, Math.round(A0.walk / 140)));
  const want = Math.max(0, Math.min(pool.length, 10, target - real));
  if (!want) return;
  // spread around the map in a deterministic order
  let seed = 0; for (const c of mapId) seed = (seed * 31 + c.charCodeAt(0)) >>> 0;
  const fr = [[0.25, 0.3], [0.7, 0.65], [0.6, 0.25], [0.3, 0.7], [0.45, 0.5], [0.8, 0.4], [0.2, 0.5], [0.55, 0.8], [0.8, 0.8], [0.15, 0.15], [0.4, 0.15], [0.85, 0.2]];
  for (let i = 0; i < want; i++) {
    const [sfx, spr, name, table, extra] = pool[(i + seed) % pool.length];
    if (!spr) continue;
    const f = fr[(i + seed) % fr.length];
    addNpc(m, `sq_amb_${mapId}_${sfx}`, [{ frac: f }], {
      ...spr, wander: 2, place: { spread: 5, r: 14, strict: true },
      talk: function* (g) { const t = staged(g.state, table); if (name) yield g.say(name, t); else yield g.say(t); if (extra) yield* extra(g); },
    });
  }
}

// ============================================================================ placements
// Gary (the city's one Gary) is never seen. Morty is waiting for him.
const MORTY = { look: { skin: 'a', hair: '#7a6a5a', hairStyle: 'short', shirt: '#9a9a7a', pants: '#4a4a5a' }, talk: function* (g) {
  yield g.say('Morty', staged(g.state, {
    0: ['Has anyone seen Gary? He said meet him by the café.', 'He said it in 2016. I\'m a very loyal guy. I\'m a very loyal guy with a lot of free time.'],
    5: 'Still no Gary. Somebody said Gary works at Lumen now. Somebody else said Gary works at the mall. Somebody said Gary IS the mall. I don\'t think that\'s right.',
    8: 'Gary left me a voicemail! It\'s just "sorry," then fourteen seconds of a bus. I\'ve played it forty times.',
  }));
  if (prog(g.state) >= 8 && g.inParty('hazel')) yield g.say(null, '(At the name "Gary," Hazel goes quiet for a second, out of loyalty to a completely different Gary.)');
} };
// after "Bread": Doug the pigeon keeps turning up around town
function dougTour(m, id, prefs, line) {
  addNpc(m, id, prefs, { ...critter('pigeon'), when: s => !!s.flag('sq.pell.done'), wander: 1, place: { up: 1, r: 5 },
    talk: function* (g) { yield g.say('Doug', ['Coo.', line || '(It\'s Doug. One white toe. He\'s visiting. He has a little piece of bread for later.)']); } });
}

// --- park
onMap('park', m => {
  const pell = addNpc(m, 'sq_pell', [{ near: 'fountain', dx: -15, dy: 2 }, { near: 'fountain', dx: 0, dy: 13 }, { frac: [0.45, 0.4] }],
    { look: PELL_LOOK, dir: 'down', talk: pellTalk, when: s => !!s.flag('prologue.done') || done(s, 1) });
  const nearPell = pell ? [[Math.floor(pell.x / TS) + 1, Math.floor(pell.y / TS)]] : [];
  addNpc(m, 'sq_doug', [...nearPell, { near: 'fountain', dx: -2, dy: 3 }], { ...critter('pigeon'), talk: dougTalk, place: { up: 1, r: 4 } });
  addNpc(m, 'sq_walt', [{ near: 'fountain', dx: -14, dy: -3 }, { near: 'fountain', dx: -16, dy: 6 }], { ...critter('pigeon'), talk: waltTalk, wander: 1 });
  addNpc(m, 'sq_lou', [{ near: 'dock', dx: 4, dy: 12 }, { frac: [0.3, 0.38] }], { look: L.lou, talk: louTalk });
  addNpc(m, 'sq_murl', [{ near: 'dock', dx: -2, dy: 12 }, { frac: [0.22, 0.4] }], { look: L.murl, talk: murlTalk });
  addNpc(m, 'sq_marjorie', [{ near: ['flowers', 'oak'], dx: 3, dy: 2 }, { frac: [0.4, 0.6] }], { ...(CRITTER_IDS.includes('snail') ? { critter: 'snail' } : { canvas: snail() }), talk: marjorieTalk, place: { up: 1 } });
  // dandelion patch (Mom's recipe)
  const fl = addProp(m, 'flowers', [{ near: 'oak', dx: -4, dy: 3 }, { near: 'flowers', dx: 3, dy: 0 }, { frac: [0.35, 0.35] }], { solid: false, place: { solid: false } }, 1);
  if (fl) m.check(fl.x, fl.y, function* (g) {
    if (g.flag('sq.mom.start') && !g.flag('sq.mom.done') && !g.has('sq_dandelion')) {
      yield g.say(null, 'A patch of flowers. One dandelion is standing up very straight. It has ambition.');
      yield g.give('sq_dandelion');
    } else yield g.say(null, g.random(['A patch of flowers. A bee is doing paperwork in one of them.', 'Dandelions. One of them is clearly the leader.']));
  });
  // sunny spot by the Old Oak for Carl
  const oak = propTiles(m, 'oak')[0];
  if (oak) m.trigger(oak[0] - 3, oak[1] + 1, 7, 3, function* (g) { if (g.has('sq_ficus')) yield* plantCarl(g, 'oak'); }, { when: s => s.has('sq_ficus') });
  const pc = addNpc(m, 'sq_carl_oak', oak ? [[oak[0] + 2, oak[1] + 2], [oak[0] - 2, oak[1] + 2]] : [{ frac: [0.5, 0.4] }],
    { ...CARL(), when: s => s.flag('sq.ficus.at') === 'oak', talk: function* (g) { yield g.say('Carl', g.random(['I\'ve been photosynthesizing for nine hours straight. I feel incredible. I feel like a TREE.', 'The Old Oak tells me stories. Very slow stories. I\'m on chapter one. It\'s about a seed.'])); }, place: { up: 1, r: 8, ignoreZones: true, strict: true } });   // only after ch7; the oak scene is ch3
  board(m, 'park', [{ near: 'fountain', dx: -15, dy: -1 }, { frac: [0.45, 0.3] }]);
});

// --- suburb
onMap('suburb', m => {
  addNpc(m, 'sq_glimm', [{ near: 'mailbox', dx: 1, dy: 1 }, { near: 'house', dx: 2, dy: 1 }, { frac: [0.4, 0.4] }], { look: L.glimm, talk: glimmTalk });
  addNpc(m, 'sq_fernsby', [{ near: 'house', dx: -2, dy: 2, nth: 2 }, { near: 'flowers', dx: 1, dy: 1 }, { frac: [0.6, 0.4] }], { ...critter('gnome'), talk: fernsbyTalk, place: { up: 1 } });
  addNpc(m, 'sq_pruitt', [{ near: ['picnic', 'house'], dx: 2, dy: 2, nth: 1 }, { frac: [0.3, 0.6] }], { look: L.pruitt, talk: pruittTalk });
  addNpc(m, 'sq_pam', [{ near: 'hedge', dx: 0, dy: 1, nth: 1 }, { near: 'bush', dx: 1, dy: 1 }, { frac: [0.7, 0.7] }], { look: L.pam, talk: pamTalk });
  const bev = addNpc(m, 'sq_beverly', [{ near: ['lamp', 'mailbox'], dx: 1, dy: 1, nth: 2 }, { frac: [0.25, 0.3] }], { ...critter('pigeon'), talk: beverlyTalk, wander: 1 });
  if (bev) dougTour(m, 'sq_doug_suburb', [[Math.floor(bev.x / TS) + 2, Math.floor(bev.y / TS)]], '(It\'s Doug, next to Rosalie. They\'re watching a channel only feet can get.)');
  // Clement Bellwether
  const st = addProp(m, 'statue', [{ near: 'fountain', dx: 4, dy: 0 }, { near: 'flowers', dx: 3, dy: 3, nth: 1 }, { frac: [0.5, 0.45] }], {}, 4);
  if (st) { m.check(st.x, st.y, statueTalk); m.check(st.x - 1, st.y, statueTalk); m.check(st.x + 1, st.y, statueTalk); }
  else addNpc(m, 'sq_clement', [{ frac: [0.5, 0.45] }], { look: { skin: 'd', hair: '#d8d8d0', shirt: '#c8c8c0', pants: '#b8b8b0', hat: 'crown', hatColor: '#c8c8c0' }, talk: statueTalk, face: false });
  // creek stone + community garden lettuce (Mom's recipe)
  const rk = addProp(m, 'rock', [{ near: ['reeds', 'lilypad', 'rock'], dx: 2, dy: 1 }, { frac: [0.8, 0.5] }], { place: { avoid: WALKWAYS, notIn: [[44, 50, 8, 28]] } }, 1);
  if (rk) m.check(rk.x, rk.y, function* (g) {
    if (g.flag('sq.mom.start') && !g.flag('sq.mom.done') && !g.has('sq_river_stone')) {
      yield g.say(null, 'Among the rocks, one smooth stone. Perfectly soup-shaped. You can tell.'); yield g.give('sq_river_stone');
    } else yield g.say(null, 'Rocks. One of them has a tiny HOA violation sticker on it.');
  });
  const gd = addProp(m, 'flowers', [{ near: 'fence', dx: 1, dy: 2, nth: 1 }, { frac: [0.2, 0.6] }], { solid: false, place: { solid: false } }, 1);
  if (gd) m.check(gd.x, gd.y, function* (g) {
    yield g.say(null, '"GREEN SHIRE COMMUNITY GARDEN. Take what you need. PLEASE take lettuce. The lettuce is out of control."');
    if (ITEMS.lettuce && !g.flag('sq.mom.garden') && g.flag('sq.mom.start')) {
      if (yield g.give('lettuce', 2)) g.set('sq.mom.garden');
    } else if (g.flag('sq.mom.garden')) yield g.say(null, 'More lettuce has grown back. Aggressively. You decide to let it win.');
  });
  board(m, 'suburb', [{ near: 'mailbox', dx: -2, dy: 1 }, { frac: [0.5, 0.75] }]);
});

// --- city (accessible after ch3)
onMap('city', m => {
  addNpc(m, 'sq_frankie', [{ near: ['cafetable', 'hydrant'], dx: 2, dy: 1 }, { frac: [0.5, 0.35] }], { look: L.frankie, talk: frankieTalk });
  addNpc(m, 'sq_gus', [{ near: 'busstop', dx: 1, dy: 1 }, { near: 'bench', dx: 1, dy: 1 }, { frac: [0.3, 0.4] }], { look: L.gus, talk: gusTalk });
  addNpc(m, 'sq_desmond', [{ near: ['cafetable', 'bench'], dx: -1, dy: 1, nth: 1 }, { frac: [0.65, 0.55] }], { look: L.desmond, talk: desmondTalk, dir: 'up' });
  addNpc(m, 'sq_marcel', [{ near: ['planter', 'newsbox'], dx: 2, dy: 1 }, { frac: [0.4, 0.6] }], { look: L.marcel, talk: marcelTalk });
  addNpc(m, 'sq_doris', [{ near: ['streetsign', 'trafficlight', 'lamp'], dx: 1, dy: 1, nth: 1 }, { frac: [0.6, 0.3] }], { ...critter('unionpigeon'), talk: dorisTalk });
  // a sunny planter for Carl, if the city has one
  const pl = propTiles(m, 'planter')[0];
  const cp = pl ? [pl[0], pl[1] + 1] : null;
  if (cp) m.trigger(cp[0] - 1, cp[1], 3, 2, function* (g) {
    if (!g.has('sq_ficus')) return;
    const r = yield g.ask('Carl', 'Ooh. A planter. In the sun. Is this... is this the place?', ['Plant Carl here', 'Keep going (to the Old Oak)']);
    if (r === 0) yield* plantCarl(g, 'city');
  }, { when: s => s.has('sq_ficus') });
  if (pl) addNpc(m, 'sq_carl_city', [[pl[0] + 1, pl[1] + 1]], { ...CARL(), when: s => s.flag('sq.ficus.at') === 'city', talk: function* (g) { yield g.say('Carl', 'Pigeons sit on me now. I\'m part of the union. I didn\'t apply. They just decided.'); }, place: { up: 1, r: 3 } });
  dougTour(m, 'sq_doug_city', pl ? [[pl[0] - 1, pl[1] + 1]] : [{ near: 'bench', dx: 1, dy: 1 }], pl ? '(It\'s Doug, sitting on the planter. If Carl is in it, Carl says it\'s fine. Carl says it\'s the union.)' : null);
  addNpc(m, 'sq_morty', [{ near: ['cafetable', 'busstop', 'bench'], dx: 3, dy: 2, nth: 2 }, { frac: [0.55, 0.6] }], { ...MORTY, wander: 1 });
  board(m, 'city', [{ near: ['busstop', 'newsbox'], dx: -2, dy: 1 }, { frac: [0.45, 0.45] }]);
});

// --- construction (accessible after ch5)
onMap('construction', m => {
  addNpc(m, 'sq_lorraine', [{ near: 'crane', dx: 3, dy: 2 }, { near: 'trailer', dx: -3, dy: 2 }, { frac: [0.5, 0.5] }], { look: L.lorraine, talk: lorraineTalk });
  addNpc(m, 'sq_hal', [{ near: 'trailer', dx: 2, dy: 2 }, { near: 'cone', dx: 2, dy: 1 }, { frac: [0.7, 0.5] }], { look: L.hal, talk: halTalk });
  const hank = addNpc(m, 'sq_hank', [{ near: ['pipes', 'cone', 'barrier'], dx: 1, dy: 1, nth: 1 }, { frac: [0.3, 0.4] }], { ...critter('pigeon'), talk: hankTalk, wander: 1 });
  if (hank) dougTour(m, 'sq_doug_site', [[Math.floor(hank.x / TS) + 2, Math.floor(hank.y / TS)]], '(It\'s Doug. He\'s wearing Hank\'s spare hard hat. It covers his entire body. He refuses help.)');
});

// --- lumen: Carl lives on the first office-ish floor
onMap([/^lumen_.*(office|open|floor)/, /^lumen_(?!lobby)/, 'lumen_lobby'], m => {
  addNpc(m, 'sq_carl', [{ near: ['watercooler', 'cubicle', 'plant', 'desk'], dx: 1, dy: 1 }, { frac: [0.8, 0.3] }], {
    ...CARL(), talk: carlTalk, when: s => !s.flag('sq.ficus.taken'), place: { up: 1 }, emote: { kind: '...', t: 1e9 },   // a plant that wants to talk
  });
});

// --- underground: Clerk at the Lost & Found, seashell at the buried fountain
const lostMap = (() => {
  const c = ids().filter(i => /^under_/.test(i));
  return c.find(i => /lost|found/.test(i)) || c.find(i => /fountain|1890|old/.test(i)) || (MAPS.under_entry ? 'under_entry' : c[0]);
})();
const fountainMap = (() => {
  const c = ids().filter(i => /^under_/.test(i));
  return c.find(i => /fountain|1890|old|pond/.test(i)) || lostMap;
})();
if (lostMap) extendMap(lostMap, m => {
  addNpc(m, 'sq_clerk', [{ frac: [0.18, 0.72] }, { frac: [0.82, 0.7] }, { near: 'lostpile', dx: 2, dy: 1, nth: 2 }], { ...critter('capsule', 'mitten'), talk: clerkTalk });
});
if (fountainMap) extendMap(fountainMap, m => {
  const t = spot(m, [{ near: 'oldfountain', dx: 2, dy: 1 }, { near: 'oldfountain', dx: -2, dy: 1 }, { frac: [0.5, 0.6] }], { up: 1 });
  if (t) m.present(t[0], t[1], 'sq_seashell', 'sq.gnome.shell');
});

// --- Lumen: Nigel (IT, 4F), Ingrid & Stuart (7F), and three appliances that will not stop replying-all
onMap(['lumen_office', /^lumen_.*office/], m => {
  addNpc(m, 'sq_nigel', [{ near: ['printer', 'filing_cabinet', 'tv'], dx: 1, dy: 1 }, { frac: [0.25, 0.7] }], { look: L.nigel, talk: nigelTalk, place: { up: 1 } });
});
for (const d of THREAD) if (MAPS[d.map]) extendMap(d.map, m => {
  const when = s => !!s.flag('sq.thread.start') && !s.flag('sq.thread.' + d.key);
  const run = function* (g) { yield* threadDevice(g, d); };
  if (propCheck(m, d.props, when, run)) return;
  const b = addProp(m, d.props[0], [{ frac: [0.5, 0.6] }], {}, 2);   // no such appliance on this floor: bring one
  if (b) m.check(b.x, b.y, run, { when });
});
onMap(['lumen_breakroom', /^lumen_.*(break|wellness)/], m => {
  const notes = me => function* (g) { yield* notesTalk(g, me); };
  const a = addNpc(m, 'sq_ingrid', [{ near: 'fridge', dx: 1, dy: 3 }, { near: 'table', dx: 1, dy: 1 }, { frac: [0.3, 0.6] }], { look: L.ingrid, talk: notes('ingrid'), place: { up: 1 } });
  const ax = a ? Math.floor(a.x / TS) : Math.round(m.w * 0.3), ay = a ? Math.floor(a.y / TS) : Math.round(m.h * 0.6);
  addNpc(m, 'sq_stuart', [[ax + 5, ay], [ax - 5, ay], [ax, ay + 4], [ax, ay - 4], { frac: [0.6, 0.6] }], { look: L.stuart, dir: 'left', talk: notes('stuart'), place: { up: 1, r: 4 } });
});

// --- job site: Wanda counts cones; the fortieth is at the top of the scaffold
onMap('construction', m => {
  addNpc(m, 'sq_wanda', [{ near: 'conestack', dx: 1, dy: 1 }, { near: 'conestack', dx: -1, dy: 1, nth: 1 }, { near: 'cone', dx: 1, dy: 1 }, { frac: [0.4, 0.6] }], { look: L.wanda, talk: wandaTalk });
});
onMap(['construction_crane', /^construction_.*(crane|scaffold)/], m => {
  const top = Object.entries(m.spawnPoints).sort((a, b) => a[1].y - b[1].y)[0];   // the highest landing
  const prefs = top ? [[Math.floor(top[1].x / TS) + 2, Math.floor(top[1].y / TS)], [Math.floor(top[1].x / TS) - 2, Math.floor(top[1].y / TS)]] : [];
  addNpc(m, 'sq_cone40', [...prefs, { frac: [0.5, 0.15] }], {
    ...(hasProp('cone') ? { prop: 'cone' } : critter('cone')), name: 'Traffic Cone', when: s => !s.flag('sq.cone.got'), talk: coneTalk, place: { up: 1, r: 6 },
  });
});

// --- underground: the Glow Club (Root Tunnels), Echo (The Cut), the box of unclaimed words (Lost & Found)
onMap(['under_roots', /^under_.*root/], m => {
  const g0 = addNpc(m, 'sq_glenda', [{ near: 'rootbench', dx: 2, dy: 1 }, { near: 'lamp', dx: 2, dy: 1 }, { frac: [0.4, 0.5] }], {
    ...(CRITTER_IDS.includes('worm') ? { critter: 'worm' } : critter('glowworm', 'worm')), name: 'Glenda', talk: glendaTalk, wander: 0, place: { up: 1 },
  });
  if (!g0) return;
  const gx = Math.floor(g0.x / TS), gy = Math.floor(g0.y / TS);
  m.light(gx, gy, 46, '#c8f07a');
  addNpc(m, 'sq_pim', [[gx + 2, gy], [gx - 2, gy], [gx, gy + 2]], {
    ...(CRITTER_IDS.includes('worm') ? { critter: 'worm' } : critter('glowworm', 'worm')), name: 'Pim', when: s => !s.flag('sq.book.pim'), place: { up: 1, r: 3 },
    talk: function* (g) { yield g.say('Pim', g.flag('sq.book.p') ? '(sniff) It\'s just... so good. Shh. Sorry. Shh.' : 'Shh. Book club. Talk to Glenda. She\'s the president. She has the bookmark.'); },
  });
  m.onEnter(function* (g) { if (g.flag('sq.book.wait')) g.unset('sq.book.wait'); });   // they've read the page while you were out
});
onMap(['under_cut', /^under_(?!lost|root|entry)/], m => {
  addNpc(m, 'sq_echo', [{ near: 'rootbench', dx: 2, dy: 0 }, { near: 'root', dx: 1, dy: 1 }, { frac: [0.5, 0.5] }], {
    ...(CRITTER_IDS.includes('bat') ? { critter: 'bat' } : critter('bat', 'pigeon')), name: 'Echo', talk: echoTalk, place: { up: 1 },
  });
});
if (lostMap) extendMap(lostMap, m => {
  const when = s => !!s.flag('sq.echo.met') && !s.flag('sq.echo.done') && !s.has('sq_word');
  if (propCheck(m, ['shelf', 'bookshelf', 'crate'], when, wordBox)) return;
  const b = addProp(m, 'crate', [{ frac: [0.5, 0.4] }], {}, 2);
  if (b) m.check(b.x, b.y, wordBox, { when });
});

// --- wave 3: Tilly + Madame Esmeralda (park), the cat street + the Fenwicks (suburb), Rhoda (downtown),
//     Duncan (Galleria), and the balloon's three sightings
onMap('park', m => {
  addNpc(m, 'sq_tilly', [{ near: 'lamp', dx: 2, dy: 1, nth: 2 }, { frac: [0.38, 0.42] }, { frac: [0.7, 0.85] }], { look: L.tilly, talk: tillyTalk, wander: 1, place: { up: 1 } });
  const e = addNpc(m, 'sq_esmeralda', [{ frac: [0.85, 0.45] }, { frac: [0.2, 0.3] }, { frac: [0.6, 0.9] }], { look: L.esmeralda, talk: esmeraldaTalk, place: { up: 2, spread: 4 } });
  if (e && hasProp('umbrellatable')) {
    const ex = Math.floor(e.x / TS), ey = Math.floor(e.y / TS);
    addProp(m, 'umbrellatable', [[ex + 2, ey], [ex - 2, ey]], { place: { r: 2, strict: true, avoid: WALKWAYS } }, 2);
  }
});
onMap('suburb', m => {
  addNpc(m, 'sq_halvorsen', [{ near: 'mailbox', dx: 1, dy: 1, nth: 3 }, { frac: [0.55, 0.3] }], { look: L.halvorsen, talk: halvorsenTalk, place: { up: 2 } });
  const h = m.npcs.find(n => n.id === 'sq_halvorsen');
  if (h) addNpc(m, 'sq_fluffington', [[Math.floor(h.x / TS) + 1, Math.floor(h.y / TS) + 1], [Math.floor(h.x / TS) - 1, Math.floor(h.y / TS) + 1]], {
    ...(CRITTER_IDS.includes('cat_orange') ? { critter: 'cat_orange' } : critter('cat', 'pigeon')), name: 'Mr. Fluffington', when: s => !!s.flag('sq.cat.done'), place: { up: 1, r: 3 },
    talk: function* (g) { yield g.say(null, g.random(['(Mr. Fluffington allows you to exist near him. Today, that\'s a lot.)', '(Mr. Fluffington checks the calendar on Mrs. Halvorsen\'s fridge with his eyes. It\'s her day. He\'s staying. For now.)'])); },
  });
  const homes = [[0.2, 0.55], [0.8, 0.3], [0.45, 0.85]];
  CAT_HOMES.forEach((home, i) => addNpc(m, 'sq_cat_' + home.key, [{ frac: homes[i] }, { frac: [homes[i][0], 1 - homes[i][1]] }], {
    look: L[home.key], name: home.who, talk: function* (g) { yield* catNeighborTalk(g, home); }, place: { up: 2, spread: 4 },
  }));
  const f = addNpc(m, 'sq_mrsfen', [{ near: 'bench', dx: 0, dy: 1, nth: 1 }, { frac: [0.7, 0.65] }], { look: L.mrsfen, name: 'Mrs. Fenwick', talk: function* (g) { yield* fenwickTalk(g, 'Mrs. Fenwick'); }, place: { up: 2 } });
  if (f) addNpc(m, 'sq_mrfen', [[Math.floor(f.x / TS) + 1, Math.floor(f.y / TS)], [Math.floor(f.x / TS) - 1, Math.floor(f.y / TS)], [Math.floor(f.x / TS), Math.floor(f.y / TS) + 2]], {
    look: L.mrfen, name: 'Mr. Fenwick', dir: 'left', talk: function* (g) { yield* fenwickTalk(g, 'Mr. Fenwick'); }, place: { up: 2, r: 3 },
  });
});
onMap('city', m => {
  addNpc(m, 'sq_rhoda', [{ near: ['bench', 'umbrellatable'], dx: 1, dy: 1, nth: 1 }, { frac: [0.7, 0.7] }], { look: L.rhoda, talk: rhodaTalk, place: { up: 2, avoid: [T.ROAD, T.CROSSWALK] } });
});
extendMap('bonus_mall_court', m => {   // bonus.js loads after this file, so hook by id
  addNpc(m, 'sq_duncan', [{ near: ['counter', 'register', 'kiosk'], dx: 1, dy: 2 }, { frac: [0.5, 0.65] }], { look: L.duncan, talk: duncanTalk, place: { up: 2 } });
});
BALLOON_STOPS.forEach((st, i) => onMap(st.map, m => {
  const prefs = [[{ near: 'mailbox', dx: 1, dy: 0, nth: 5 }, { frac: [0.62, 0.22] }], [{ near: ['streetlight', 'lamp'], dx: 1, dy: 0, nth: 6 }, { frac: [0.78, 0.3] }], [{ near: 'chainfence', dx: 0, dy: 2, nth: 3 }, { frac: [0.3, 0.25] }]][i];
  addNpc(m, 'sq_balloon_' + i, prefs, {
    ...(CRITTER_IDS.includes('balloon') ? { critter: 'balloon' } : critter('kite', 'pigeon')), name: 'Red Balloon', wander: 1, solid: false,
    when: s => !!s.flag('sq.balloon.start') && balloonN(s) === i && !s.flag('sq.balloon.got'),
    talk: function* (g) { yield* balloonSighting(g, i); g.npc('sq_balloon_' + i)?.hide(); }, place: { up: 1, avoid: [T.ROAD, T.CROSSWALK] },
  });
}));

// --- Free Samples: empty Korvac Krisps bags in the park and downtown; Ranger Bev takes them at the station
KRISP_SPOTS.forEach(([id, fx, fy], i) => { if (MAPS[id]) extendMap(id, m => {
  const k = KRISP_SPOTS.slice(0, i).filter(x => x[0] === id).length;
  addNpc(m, 'sq_krisp_' + i, [{ near: ['bench', 'bin'], dx: 1, dy: 0, nth: 2 + k * 3 }, { frac: [fx, fy] }], {
    ...(hasProp('korvac_bag') ? { prop: 'korvac_bag' } : { canvas: krispBag() }), name: 'Krisps Bag', solid: false,
    when: s => !s.flag('sq.krisp.' + i) && !krispRecalled(s), talk: function* (g) { yield* krispPickup(g, i); }, place: { up: 1, r: 8, avoid: [T.ROAD, T.CROSSWALK] },
  });
}); });
for (const [mapId, npcId] of [['park_ranger', 'bev'], ['park', 'bev_gate']]) if (MAPS[mapId]) extendMap(mapId, m => {
  const b = m.npcs.find(n => n.id === npcId);
  if (!b || !b.talk) return;
  const orig = b.talk;
  b.talk = function* (g) { if (yield* bevKrisps(g)) return; yield* orig(g); };
});

// --- parade: everyone you helped turns up for Bellwether Day
onMap('parade', m => {
  const say = (who, line) => function* (g) { yield g.say(who, line); };
  const cast = [
    ['pell', s => s.flag('sq.pell.done'), { look: PELL_LOOK }, say('Mr. Pell', 'Doug\'s marching on my head. He says it\'s a union float. I said "Doug, you\'re a pigeon." He said "Bread, you\'re a float." He has a point.')],
    ['fernsby', s => s.flag('sq.gnome.done'), critter('gnome'), say('Fernsby', 'Every float needs an ocean. I brought mine. (He holds up the seashell.) It\'s saying "ohhh." Everyone\'s saying "ohhh." It\'s a parade.')],
    ['marjorie', s => (s.flag('sq.snail.won') || 0) >= 1, CRITTER_IDS.includes('snail') ? { critter: 'snail' } : { canvas: snail() }, say('Marjorie', 'I\'m leading the parade. I started at dawn. I\'m nearly at the first flag. Tell the others to slow down. For me.')],
    ['frankie', s => s.flag('sq.hotdog.done'), { look: L.frankie }, function* (g) { const r = yield g.ask('Frankie', 'Parade special! I bought all the mustard. Turns out that\'s a lot of mustard. Everything comes with mustard now. Don\'t fight it.', ['Shop', 'Bye']); if (r === 0) yield g.shop('sq_frankie'); }],
    ['marcel', s => s.flag('sq.mime.done'), { look: L.marcel }, say(null, '(Marcel is pulling an invisible float. It is enormous. The crowd parts for it. Nobody knows why. Everybody is right to.)')],
    ['glimm', s => s.flag('sq.friend.met'), { look: L.glimm }, say('Prof. Glimm', 'I\'m conducting a census of friendships. Preliminary result: everyone has more friends than they thought. Margin of error: Gerald. He counts himself twice. He says a former king is still two people.')],
    ['murl', s => s.flag('sq.cap.met'), { look: L.murl }, say("Cap'n Murl", 'Throwing bottle caps instead of candy. The kids hate it. The crows have never been happier.')],
    ['hal', s => s.flag('sq.hal.done'), { look: L.hal }, say('Hal', 'First parade in forty-one years I\'m not working it. Don\'t know what to do with my hands. Waving, I guess. That\'s it? That\'s the whole job? Great job.')],
    ['lou', s => s.flag('sq.trade.1'), { look: L.lou }, say('Lost & Found Ned', 'I set up the lost & found booth. Nobody\'s lost anything today. Everybody\'s here. I\'m just sitting next to an empty box, feeling great.')],
    ['carl', s => s.flag('sq.ficus.done'), CARL(), say('Carl', 'They put me on a float! In the SUN! In front of a crowd! This is the best quarterly review of my life.')],
    ['doris', s => s.flag('sq.union.done'), critter('unionpigeon'), say('Delegate Doris', 'Local 212, marching! We negotiated the route. One snack break every forty feet. We are on break nine.')],
    ['tilly', () => true, { look: L.tilly }, tillyParade],
    ['balloon', s => !s.flag('sq.balloon.got'), CRITTER_IDS.includes('balloon') ? { critter: 'balloon' } : critter('kite', 'pigeon'), balloonParade],
    ['esmeralda', () => true, { look: L.esmeralda }, esmeraldaParade],
    ['nigel', s => s.flag('sq.thread.done'), { look: L.nigel }, say('Nigel', 'I took a day off. My first since 2011. My out-of-office reply says "ok." Nobody has replied-all to it. That\'s growth. That\'s the whole town growing.')],
    ['wanda', s => s.flag('sq.cone.done'), { look: L.wanda }, say('Wanda', 'Forty cones on the parade route. I counted. Then I counted the cone in your Friend Book. Forty-one. I\'m going to let it go. I\'m practicing.')],
    ['morty', () => true, { look: MORTY.look }, say('Morty', 'I saved Gary a spot on the curb. Gary\'s not in it. I\'m cheering for the spot. The spot is having a great parade.')],
  ];
  // the parade map scripts its own Mr. Pell & Doug on the bench: don't double him
  const has = id => m.npcs.some(n => n.id === id);
  const live = cast.filter(([id]) => !(id === 'pell' && has('p_pell')));
  // nobody shows up for side business until the Synergy Signal is switched off
  const hasSyn = m.npcs.some(n => n.synergy);
  live.forEach(([id, when, spr, talk], i) => {
    const x = 0.1 + 0.8 * (i / Math.max(1, live.length - 1)), y = i % 2 ? 0.2 : 0.8;
    const gate = hasSyn ? (s => !!s.flag('parade.synergy.cleared') && when(s)) : when;
    addNpc(m, 'sq_par_' + id, [{ frac: [x, y] }, { frac: [x, 1 - y] }], { ...spr, when: gate, talk, wander: 1, place: { up: 1, r: 6, spread: 3 } });
  });
});

function board(m, region, prefs) {
  const o = region === 'city' ? { place: { avoid: [T.ROAD, T.CROSSWALK] } } : {};   // downtown is mostly sidewalk
  const b = addProp(m, 'noticeboard', prefs, { ...o }, 3) || addProp(m, 'sign', prefs, { ...o }, 2);
  if (b) m.check(b.x, b.y, function* (g) { yield* boardTalk(g, region); });
}

// ---------------------------------------------------------------------------- bottle caps
// 12 caps spread over the regions; distribution adapts to which maps exist.
(() => {
  const under = ids().filter(i => /^under_/.test(i));
  const lumen = ids().filter(i => /^lumen_/.test(i) && i !== 'lumen_lobby');
  const plan = [
    ['park', 'park', [0.08, 0.12]], ['park', 'park', [0.93, 0.88]],
    ['suburb', 'suburb', [0.9, 0.1]], ['suburb', 'suburb', [0.08, 0.85]],
    ['city', 'city', [0.06, 0.1]], ['city', 'city', [0.94, 0.5]], ['city', 'city', [0.3, 0.93]],
    ['construction', 'construction', [0.1, 0.9]], ['construction', 'construction', [0.85, 0.12]],
    [lumen[0] || 'lumen_lobby', 'lumen', [0.9, 0.85]],
    [under[1] || under[0] || 'under_entry', 'under', [0.15, 0.2]], [under[2] || under[0] || 'under_entry', 'under', [0.85, 0.8]],
  ];
  const fallback = [['park', 'park', [0.5, 0.08]], ['city', 'city', [0.6, 0.08]], ['suburb', 'suburb', [0.5, 0.92]], ['park', 'park', [0.08, 0.6]], ['city', 'city', [0.94, 0.92]]];
  let fb = 0, i = 0;
  for (let [map, region, frac] of plan) {
    i++;
    if (!MAPS[map]) { const f = fallback[fb++ % fallback.length]; [map, region, frac] = f; if (!MAPS[map]) continue; }
    const n = i;
    CAP_SITES.push({ i: n, map, region });
    extendMap(map, m => {
      const t = spot(m, [{ frac }, { frac: [frac[0] * 0.7 + 0.15, frac[1] * 0.7 + 0.15] }], { up: 1, r: 16, avoid: region === 'city' ? [T.ROAD, T.CROSSWALK] : WALKWAYS });   // downtown is all sidewalk
      if (t) m.present(t[0], t[1], 'sq_cap', 'sq.cap' + n);
    });
  }
})();

// ---------------------------------------------------------------------------- phones + ambient on every map
for (const id of ids()) {
  const region = regionOf(id);
  extendMap(id, m => {
    // phones: same Mom, plus side-quest business when there is any
    if (!HOOKED) for (const n of m.npcs) {
      if (n.kind !== 'phone') continue;
      n.kind = undefined;
      n.talk = momPhone;
      const tx = Math.floor(n.x / TS), ty = Math.floor(n.y / TS);
      const propThere = m.props.some(p => p.name === 'phone' && Math.floor(p.x / TS) === tx && Math.abs(Math.floor((p.y - 1) / TS) - ty) <= 1);
      if (propThere) n.canvas = makeCanvas(1, 1);
      else if (hasProp('phone')) n.prop = 'phone';
      else n.canvas = makeCanvas(1, 1);
    }
    if (region) addAmbient(m, id, region);
  });
}

// ============================================================================ errands log (data hook for the pause menu)
// SQ_LOG: one entry per side quest, for an "Errands" list. Pure reads of game state:
//   started(state) -> bool, done(state) -> bool, hint(state) -> one short line saying what to do next.
const _n = (s, f) => Number(s.flag(f)) || 0;
const _list = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];
export const SQ_LOG = [
  { id: 'bread', title: 'Bread', region: 'park', started: s => !!s.flag('sq.pell.start'), done: s => !!s.flag('sq.pell.done'),
    hint: s => s.flag('sq.pell.name') ? 'Tell Mr. Pell by the park fountain: the pigeon\'s name is Doug.'
      : s.flag('sq.union.done') ? 'Ask Delegate Doris downtown to check the pigeon records.'
      : s.flag('sq.pell.clue') ? 'Pigeon names are union records. Join Local 212 (Delegate Doris, downtown).'
      : 'Ask the park pigeons for the fountain pigeon\'s name. Walt, the retired one, likes to talk.' },
  { id: 'union', title: 'Local 212', region: 'city', started: s => !!s.flag('sq.union.applied'), done: s => !!s.flag('sq.union.done'),
    hint: s => { const left = [['park', 'Walt (park)'], ['suburb', 'Rosalie (suburb)'], ['site', 'Hank (job site)']].filter(([k]) => !s.flag('sq.union.sig.' + k)).map(x => x[1]);
      return left.length ? `Get the union form signed by ${_list(left)}.` : 'Bring the signed form to Delegate Doris downtown.'; } },
  { id: 'trade', title: 'The Long Way Home', region: 'park', started: s => !!s.flag('sq.trade.1'), done: s => !!s.flag('sq.trade.done'),
    hint: s => s.has('sq_snowglobe') ? 'The snow globe belongs somewhere deep: the Lost & Found, underground.'
      : s.has('sq_mitten') ? 'Somebody with cold hands at the job site might want a left mitten.'
      : s.has('sq_kite') ? 'Somebody downtown on a lunch break might want a kite.'
      : 'Find somebody in the suburb who needs a frisbee. Try the man who is always grilling.' },
  { id: 'friend', title: 'Professor of Friendology', region: 'suburb', started: s => !!s.flag('sq.friend.met'), done: s => !!s.flag('sq.friend.15'),
    hint: s => `Show Prof. Glimm (suburb) your Friend Book at ${[5, 10, 15].filter(n => !s.flag('sq.friend.' + n)).join(', ')} friends.` },
  { id: 'caps', title: 'Bottle Caps', region: 'park', started: s => !!s.flag('sq.cap.met'), done: s => _n(s, 'sq.cap.handed') >= 12,
    hint: s => `Find bottle caps all over town and bring them to Cap'n Murl at the park pond (${Math.min(12, _n(s, 'sq.cap.handed'))}/12).` },
  { id: 'gnome', title: 'Fernsby Sees the Ocean', region: 'suburb', started: s => !!s.flag('sq.gnome.start'), done: s => !!s.flag('sq.gnome.done'),
    hint: () => 'Bring Fernsby (suburb lawn) two ocean postcards and a seashell. Try Mom, Frankie\'s cart, and an old fountain underground.' },
  { id: 'mime', title: 'The Invisible Box', region: 'city', started: s => !!s.flag('sq.mime.start'), done: s => !!s.flag('sq.mime.done'),
    hint: () => 'Help Marcel the mime downtown move his invisible box. Watch his hands.' },
  { id: 'hotdog', title: 'Frankie\'s Route', region: 'city', started: s => !!s.flag('sq.hotdog.start'), done: s => !!s.flag('sq.hotdog.done'),
    hint: s => { const left = [['gus', 'Otis (downtown bus stop)'], ['pam', 'Patrice (suburb hedge)'], ['lou', 'Ned (park lost & found)']].filter(([k]) => !s.flag('sq.hotdog.' + k)).map(x => x[1]);
      return left.length ? `Deliver hot dogs to ${_list(left)}.` : 'All delivered. Back to Frankie\'s cart downtown.'; } },
  { id: 'snail', title: 'Marjorie Quickly', region: 'park', started: s => !!s.flag('sq.snail.met'), done: s => _n(s, 'sq.snail.won') >= 3,
    hint: () => 'Race Marjorie the snail in the park. She trains between chapters.' },
  { id: 'statue', title: 'The Other Bellwether', region: 'suburb', started: s => !!s.flag('sq.statue.met'), done: s => _n(s, 'sq.statue.round') >= 3,
    hint: () => 'Answer the Clement Bellwether statue\'s trivia in the suburb. New rounds open as the story goes on.' },
  { id: 'mom', title: 'Mom\'s Recipe', region: 'anywhere', started: s => !!s.flag('sq.mom.start'), done: s => !!s.flag('sq.mom.done'),
    hint: () => 'Gather lettuce (suburb garden), a dandelion (park), a smooth stone (suburb creek) and city salt (Frankie), then call Mom from any phone.' },
  { id: 'ficus', title: 'Carl Sees the Sun', region: 'lumen', started: s => !!s.flag('sq.ficus.taken'), done: s => !!s.flag('sq.ficus.done'),
    hint: () => 'Take Carl the ficus to the Old Oak in the park, or a sunny planter downtown.' },
  { id: 'hal', title: 'Happy Retirement, Hal', region: 'construction', started: s => !!s.flag('sq.hal.start'), done: s => !!s.flag('sq.hal.done'),
    hint: s => { const left = [['frankie', 'Frankie'], ['murl', 'Cap\'n Murl'], ['glimm', 'Prof. Glimm'], ['marcel', 'the mime']].filter(([k]) => !s.flag('sq.hal.sig.' + k)).map(x => x[1]);
      return left.length ? `Get Hal's card signed by ${_list(left)}.` : 'Give Hal his card at the job site.'; } },
  { id: 'thread', title: 'Please Remove Me From This Thread', region: 'lumen', started: s => !!s.flag('sq.thread.start'), done: s => !!s.flag('sq.thread.done'),
    hint: s => { const left = threadLive().filter(d => !s.flag('sq.thread.' + d.key)).map(d => d.where);
      return left.length ? `Press UNSUBSCRIBE on ${_list(left)}.` : 'Tell Nigel (IT, Lumen 4F).'; } },
  { id: 'notes', title: 'The Yogurt Incident', region: 'lumen', started: s => !!s.flag('sq.notes.start'), done: s => !!s.flag('sq.notes.done'),
    hint: s => `Take the sticky note to ${NOTE_NAME[s.flag('sq.notes.to')] || 'Stuart'} in the Lumen 7F breakroom. You're allowed to edit it.` },
  { id: 'cone', title: 'The Fortieth Cone', region: 'construction', started: s => !!s.flag('sq.cone.start'), done: s => !!s.flag('sq.cone.done'),
    hint: s => s.has('sq_cone') ? 'Bring the cone back to Wanda at the job site.' : 'Find the runaway cone at the top of the Scaffold & Crane.' },
  { id: 'book', title: 'The Glow Club', region: 'under', started: s => _n(s, 'sq.book.p') > 0, done: s => !!s.flag('sq.book.done'),
    hint: s => s.flag('sq.book.wait') ? 'Leave the Root Tunnels and come back. Glowworms read slowly.' : 'Turn the next page for Glenda\'s book club in the Root Tunnels.' },
  { id: 'echo', title: 'Echo, Echo', region: 'under', started: s => !!s.flag('sq.echo.met'), done: s => !!s.flag('sq.echo.done'),
    hint: s => s.has('sq_word') ? 'Give the word to Echo the bat in the Cut.' : 'Find the box of unclaimed words on a Lost & Found shelf.' },
  { id: 'balloon', title: 'Up, Up and Away', region: 'park', started: s => !!s.flag('sq.balloon.start'), done: s => !!s.flag('sq.balloon.done'),
    hint: s => { const n = balloonN(s);
      if (s.has('sq_balloon')) return 'Give the balloon back to Tilly at the parade.';
      return n < BALLOON_STOPS.length ? `Tilly's red balloon floated toward ${BALLOON_STOPS[n].where}. Look up.` : 'The balloon is heading for the parade. Find it there, then find Tilly.'; } },
  { id: 'cat', title: 'Four Names, One Cat', region: 'suburb', started: s => !!s.flag('sq.cat.start'), done: s => !!s.flag('sq.cat.done'),
    hint: s => { const left = CAT_HOMES.filter(h => !s.flag('sq.cat.' + h.key)).map(h => h.who);
      return left.length ? `Ask ${_list(left)} (suburb) about Mr. Fluffington.` : 'Tell Mrs. Halvorsen (suburb) what you found out.'; } },
  { id: 'bus', title: 'Waiting for the 41', region: 'city', started: s => !!s.flag('sq.bus.start'), done: s => !!s.flag('sq.bus.done'),
    hint: s => s.flag('sq.bus.capped') ? 'Tell Otis at the downtown bus stop.'
      : s.has('sq_bus_cap') ? 'Give Rhoda her cap. She\'s on lunch downtown.'
      : s.flag('sq.bus.asked') ? 'Rhoda\'s cap blew away in the park. Ask Ned at the lost & found by the pond.'
      : 'Find Rhoda, the driver of the 41. She\'s on lunch somewhere downtown.' },
  { id: 'lost', title: 'Will the Parents of Duncan Fenwick...', region: 'bonus', started: s => !!s.flag('sq.lost.start'), done: s => !!s.flag('sq.lost.done'),
    hint: s => s.has('sq_spare_key') ? 'Bring the spare key to Duncan at the Galleria information desk.' : 'Find Duncan\'s parents in the suburb. They\'re waiting for someone.' },
  { id: 'krisps', title: 'Free Samples', region: 'park', started: s => !!s.flag('sq.krisp.start'), done: s => !!s.flag('sq.krisp.done'),
    hint: s => krispRecalled(s) ? 'Korvac recalled every bag. Ranger Bev still has something for you at the station.' : `Bring empty Korvac Krisps bags (park, downtown) to Ranger Bev at the station: ${krispHanded(s)}/${krispTotal()} handed in.` },
  { id: 'fortune', title: 'Madame Esmeralda Is Never Wrong', region: 'park', started: s => !!s.flag('sq.fortune.start'), done: s => !!s.flag('sq.fortune.done'),
    hint: s => { const p = prog(s), i = PREDICTIONS.findIndex((x, k) => !s.flag('sq.fortune.p' + (k + 1)));
      if (i < 0) return 'All three came true. Find Madame Esmeralda at the parade for her secret.';
      return p >= PREDICTIONS[i].need ? 'A prediction came true! Tell Madame Esmeralda in the park.' : `Wait for it: "${PREDICTIONS[i].said}"`; } },
];

// exposed for headless tests / the QA validator (no runtime use)
export const SQ_SCRIPTS = {
  pellTalk, dougTalk, waltTalk, dorisTalk, beverlyTalk, hankTalk, louTalk, pruittTalk, desmondTalk, lorraineTalk, clerkTalk,
  glimmTalk, murlTalk, fernsbyTalk, marcelTalk, frankieTalk, gusTalk, pamTalk, marjorieTalk, statueTalk, momPhone, carlTalk, halTalk,
  plantCarl, boardTalk, momHook, unionBench,
  nigelTalk, threadDevice, notesTalk, wandaTalk, coneTalk, glendaTalk, echoTalk, wordBox,
  krispPickup, bevKrisps,
  tillyTalk, tillyParade, balloonSighting, balloonParade, halvorsenTalk, catNeighborTalk, rhodaTalk, busOffer, duncanTalk, fenwickTalk, esmeraldaTalk, esmeraldaParade,
};
