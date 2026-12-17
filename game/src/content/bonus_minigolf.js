// BONUS 1 — PUTT-PUTT PURGATORY. An abandoned mini-golf course off the Green Shire suburb.
// Open after ch2.done. Maps:
//   bonus_minigolf_front      Front Nine + parking lot (outdoor hub)  spawns: entrance, fromClubhouse, fromBack
//   bonus_minigolf_clubhouse  Clubhouse / snack bar / prize counter  spawns: entrance
//   bonus_minigolf_back       Back Nine (bonus_minigolf_back.js)      spawns: fromFront, fromShip
//   bonus_minigolf_ship       Hole 18: the pirate ship (…_back.js)    spawns: entrance
// Flags: bonus.golf.*   Items/enemies/encounters: bonus_golf_*
import { defineMap, extendMap } from '../world/map.js';
import { T, isSolidTerrain } from '../art/terrain.js';
import { register, ITEMS, ENEMIES, ENCOUNTERS, SHOPS } from '../game/data/registry.js';
import { has, P, PA, PS, critter, gate, shell, wing, wall, wallArt, treeBorder, sign, look, partyLine, LOOKS } from './bonus_common.js';

const TS = 16;

// ===================================================================== data
register(ITEMS, {
  bonus_golf_ball: {
    name: 'Golf Ball', kind: 'key', price: 0,
    desc: 'A dimpled, faintly pink mini-golf ball. Every one of them has been in a water hazard at least once. It shows in their eyes.',
  },
  bonus_golf_fuse: {
    name: 'Big Fuse', kind: 'key', price: 0,
    desc: 'A 30-amp cartridge fuse wrapped in a scorecard that says "WINDMILL - DO NOT LEND TO DEREK."',
  },
  bonus_golf_nachos: {
    name: 'Stadium Nachos', kind: 'food', price: 14, heal: 45, target: 'ally',
    desc: 'Chips under a cheese that has achieved a state of matter. Restores 45 HP.',
  },
  bonus_golf_slushie: {
    name: 'Blue Slushie', kind: 'food', price: 12, pp: 10, target: 'ally',
    desc: 'Flavor: "Blue." Restores 10 PP and turns the tongue a color that does not occur in nature.',
  },
});

register(SHOPS, {
  bonus_golf_snackbar: {
    name: 'The 19th Hole Snack Bar',
    greeting: 'Welcome to the 19th Hole. We\'re closed. The fryer isn\'t. What can I get you.',
    items: ['bonus_golf_nachos', 'bonus_golf_slushie', 'hotdog', 'juice', 'cookie', 'bandaid', 'popper'],
  },
  bonus_golf_snackbar_dark: {
    name: 'The 19th Hole Snack Bar',
    greeting: 'Welcome to the 19th Hole. The slushie machine is down. It has been down since 2016. Everything else is up, emotionally.',
    items: ['bonus_golf_nachos', 'hotdog', 'juice', 'cookie', 'bandaid', 'popper'],
  },
});

const mv = (w, name, text, kind, o = {}) => ({ w, name, text, kind, ...o });
register(ENEMIES, {
  bonus_golf_scab: {
    name: 'Non-Union Gnome', art: 'gnome',
    lv: 8, hp: 78, pp: 0, off: 19, def: 15, spd: 8, guts: 7, luck: 6,
    exp: 92, coins: 14,
    moves: [
      mv(3, 'Crossed The Line', '{user} crossed a picket line that was not there and bonked {target}!', 'damage', { power: 1.1, target: 'one' }),
      mv(2, 'Work Through Lunch', '{user} worked through lunch. Nobody asked it to. Offense up.', 'buff', { stat: 'off', amount: 1, target: 'self' }),
      mv(1, 'Avoid Eye Contact', '{user} avoided eye contact with everyone. Things got awkward.', 'status', { status: 'embarrassed', chance: 0.3, target: 'one' }),
      mv(1, 'Smile Fixedly', '{user} smiled. It is painted on. That is not an excuse.', 'nothing'),
    ],
    drops: [{ item: 'cookie', chance: 0.15 }, { item: 'pep', chance: 0.05 }],
    pal: 'gnome', befriend: 0.3,
    flavor: 'Has guarded the Hole 6 lighthouse since 1994. Did not get the memo about the strike. Got the memo. Ignored the memo.',
    defeat: '{user} quietly applied for union membership on its way out.',
  },
  bonus_golf_flamingo: {
    name: 'Lawn Flamingo', art: 'goose',
    lv: 8, hp: 70, pp: 0, off: 21, def: 11, spd: 14, guts: 6, luck: 7,
    exp: 88, coins: 12,
    moves: [
      mv(3, 'One-Leg Point', '{user} balanced on one leg and pointed the other one at {target}, accusingly! It was very pointed.', 'damage', { power: 1.1, target: 'one' }),
      mv(2, 'Be Pink At You', '{user} was extremely pink at {target}. {target} felt underdressed.', 'status', { status: 'embarrassed', chance: 0.35, target: 'one' }),
      mv(1, 'Ironic Pose', '{user} posed ironically. Everyone\'s defense dropped a little.', 'debuff', { stat: 'def', amount: 1, target: 'all' }),
      mv(1, 'Fall Over', '{user} fell over in the wind. It got back up. It always gets back up.', 'nothing'),
    ],
    drops: [{ item: 'juice', chance: 0.12 }, { item: 'bonus_golf_slushie', chance: 0.1 }],
    flavor: 'Plastic. Hollow. Bought in a set of six. The other five are around here somewhere, and they talk.',
    defeat: '{user} stuck itself back into the turf at a jaunty angle and pretended to be decor.',
  },
  bonus_golf_crow: {
    name: 'Course Crow', art: 'pigeon',
    lv: 8, hp: 60, pp: 0, off: 20, def: 10, spd: 22, guts: 6, luck: 10,
    exp: 80, coins: 18,
    moves: [
      mv(3, 'Swoop', '{user} swooped at {target} on purpose!', 'damage', { power: 1, target: 'one' }),
      mv(2, 'Steal Something Shiny', '{user} tried to steal {target}\'s whole personality. It got a button.', 'damage', { power: 0.6, target: 'one', status: 'distracted', chance: 0.35 }),
      mv(1, 'Caw About It', '{user} cawed about it. It\'s still cawing about it.', 'status', { status: 'distracted', chance: 0.4, target: 'all' }),
      mv(1, 'Call The Flock', '{user} cawed for backup. One cousin showed up. He brought a bottle cap.', 'call', { call: 'bonus_golf_crow' }),
    ],
    drops: [{ item: 'crumbs', chance: 0.2 }, { item: 'lucky_dice', chance: 0.02 }],
    pal: 'pigeon', befriend: 0.3,
    flavor: 'Has stolen 4,118 golf balls. Has never once played golf. Says it is "collecting, not stealing." It is stealing.',
    defeat: '{user} flew off with a bottle cap. It counted as a win, for it.',
  },
  bonus_golf_mole: {
    name: 'Hole-In-One Mole', art: 'mole',
    lv: 9, hp: 92, pp: 0, off: 22, def: 17, spd: 10, guts: 7, luck: 8,
    exp: 104, coins: 15,
    moves: [
      mv(3, 'Pop Up', '{user} popped out of the cup right under {target}!', 'damage', { power: 1.15, target: 'one' }),
      mv(2, 'Return To Sender', '{user} spat a golf ball back out at {target}. Par for the course.', 'damage', { power: 0.9, target: 'one', status: 'embarrassed', chance: 0.2 }),
      mv(1, 'Dig In', '{user} dug in. Its defense went up.', 'buff', { stat: 'def', amount: 1, target: 'self' }),
      mv(1, 'Fore', '{user} yelled "FORE." Nobody knows why. There was no ball.', 'status', { status: 'distracted', chance: 0.3, target: 'all' }),
    ],
    drops: [{ item: 'trailmix', chance: 0.15 }, { item: 'bonus_golf_nachos', chance: 0.08 }],
    pal: 'mole', befriend: 0.3,
    flavor: 'Lives in the Hole 9 cup. Every ball that has ever gone in has been personally inspected and politely returned.',
    defeat: '{user} retreated into the cup and pulled the flag down after it.',
  },
  bonus_golf_scorecard: {
    name: 'Unfinished Scorecard', art: 'hoaflyer',
    lv: 9, hp: 74, pp: 6, off: 20, def: 13, spd: 18, guts: 7, luck: 6,
    exp: 98, coins: 16,
    moves: [
      mv(3, 'Stick Around', '{user} fluttered into {target}\'s face and stuck there like a parking ticket!', 'damage', { power: 1, target: 'one' }),
      mv(2, 'Add A Stroke', '{user} added a stroke to {target}\'s score with its little pencil. {target} felt worse at everything.', 'debuff', { stat: 'off', amount: 1, target: 'one' }),
      mv(1, 'Do The Math', '{user} started adding up everyone\'s scores out loud. Everyone got sleepy.', 'status', { status: 'dozing', chance: 0.35, target: 'all' }),
      mv(1, 'Blow Away', '{user} blew a few feet away in the breeze and came back, embarrassed.', 'nothing'),
    ],
    drops: [{ item: 'cookie', chance: 0.12 }],
    flavor: 'A scorecard from a family outing in August 2003. Nobody finished the round. Nobody wrote down a winner. It cannot rest.',
    defeat: '{user} filled in the last box: "EVERYBODY WINS." It drifted away, finally done.',
  },
  bonus_golf_mower: {
    name: 'Riding Mower (Unridden)', art: 'leafblower',
    lv: 10, hp: 110, pp: 0, off: 26, def: 18, spd: 12, guts: 8, luck: 4,
    exp: 130, coins: 20,
    moves: [
      mv(3, 'Mow', '{user} mowed a perfect stripe right up to {target}\'s toes and stopped. Rude, but precise!', 'damage', { power: 1.2, target: 'one' }),
      mv(2, 'Grass Clippings', '{user} sprayed grass clippings over everyone.', 'damage', { power: 0.7, target: 'all' }),
      mv(1, 'Backfire', '{user} backfired. Everyone jumped.', 'status', { status: 'distracted', chance: 0.35, target: 'all' }),
      mv(1, 'Run Out Of Gas', '{user} sputtered. It hasn\'t had gas since 2016. It runs on habit.', 'nothing'),
    ],
    drops: [{ item: 'energy', chance: 0.08 }, { item: 'sports_socks', chance: 0.04 }],
    flavor: 'Nobody has sat on it in eight years. It still mows the back nine every Tuesday. The grass is immaculate. The grass is the only thing that is.',
    defeat: '{user} rolled to a stop, mowed one last perfect stripe, and went quiet.',
  },
  bonus_golf_hazard: {
    name: 'Water Hazard', art: 'sprinkler',
    lv: 10, hp: 96, pp: 0, off: 23, def: 16, spd: 13, guts: 7, luck: 6,
    exp: 118, coins: 17,
    moves: [
      mv(3, 'Splash', '{user} splashed {target} with pond water that has a lot going on in it!', 'damage', { power: 1.1, target: 'one' }),
      mv(2, 'Swallow A Ball', '{user} swallowed an imaginary golf ball and looked smug about it.', 'buff', { stat: 'def', amount: 1, target: 'self' }),
      mv(1, 'Murky Thoughts', '{user} reflected {target} back at itself. It was not flattering.', 'status', { status: 'embarrassed', chance: 0.35, target: 'one' }),
      mv(1, 'Ripple', '{user} rippled for no reason.', 'nothing'),
    ],
    drops: [{ item: 'juice', chance: 0.15 }, { item: 'rain_boots', chance: 0.04 }],
    flavor: 'Contains approximately 3,000 golf balls, a retainer, and one (1) car key from 1999 that someone is still looking for.',
    defeat: '{user} went still and flat and pretended to be a puddle. It is a puddle. Everyone felt tricked anyway.',
  },
});

register(ENCOUNTERS, {
  bonus_golf_gnomes:   { enemies: ['bonus_golf_scab', 'bonus_golf_scab'], bg: 'suburb', music: 'battle' },
  bonus_golf_lawn:     { enemies: ['bonus_golf_flamingo', 'bonus_golf_crow'], bg: 'suburb' },
  bonus_golf_paper:    { enemies: ['bonus_golf_scorecard', 'bonus_golf_mole'], bg: 'suburb' },
  bonus_golf_mowing:   { enemies: ['bonus_golf_mower', 'bonus_golf_hazard'], bg: 'suburb' },
  bonus_golf_flock:    { enemies: ['bonus_golf_flamingo', 'bonus_golf_flamingo', 'bonus_golf_crow'], bg: 'suburb' },
  bonus_golf_mixed:    { enemies: ['bonus_golf_scab', 'bonus_golf_scorecard', 'bonus_golf_mole'], bg: 'suburb' },
});

// the rest of the course lives in its own file
try { await import('./bonus_minigolf_back.js'); }
catch (e) { if (!String(e).includes('Failed to fetch')) console.error('bonus_minigolf_back failed', e); else console.warn('bonus: minigolf back nine not present yet'); }

// ===================================================================== helpers
function* chime(g, id, text) { if (g.inParty(id)) yield g.say(g.name(id), text); }
const scatter = (m, names, pts) => pts.forEach(([x, y], i) => P(m, names[i % names.length], x, y, { solid: false, seed: x * 13 + y }));
const OPEN = s => s.flag('ch2.done');
const POWER = s => s.flag('bonus.golf.power');
const DONE = s => s.flag('bonus.golf.done');
const tix = g => g.flag('bonus.golf.tix') || 0;
const addTix = (g, n) => g.set('bonus.golf.tix', Math.max(0, tix(g) + n));
// a tee box: hole-number sign with a joke, plus the cup (a check) somewhere on the green
function hole(m, n, name, par, tx, ty, cx, cy, joke, cup) {
  P(m, 'sign', tx, ty, { color: '#3a8a5a' });
  m.check(tx, ty, function* (g) { yield g.say(null, [`HOLE ${n} — ${name.toUpperCase()}. PAR ${par}.`, joke]); });
  P(m, 'chalk', cx, cy, { digits: String(n), seed: n * 7 });
  m.check(cx, cy, cup || function* (g) { yield g.say(null, `The Hole ${n} cup. There is a leaf in it. The leaf is under par.`); });
}

// ===================================================================== suburb entrance (extendMap)
function occupancy(m) {
  const W = m.w, H = m.h, bad = new Uint8Array(W * H);
  const mark = (px, py, pw, ph, pad = 0) => {
    const x0 = Math.max(0, Math.floor(px / TS) - pad), y0 = Math.max(0, Math.floor(py / TS) - pad);
    const x1 = Math.min(W - 1, Math.floor((px + pw - 1) / TS) + pad), y1 = Math.min(H - 1, Math.floor((py + ph - 1) / TS) + pad);
    for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) bad[j * W + i] = 1;
  };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const t = m.get(x, y);
    if (isSolidTerrain(t) || t === T.VOID || t === T.ROAD || t === T.CROSSWALK || t === T.SIDEWALK) bad[y * W + x] = 1;
  }
  for (const p of m.props) { const c = p.p.col; if (c) mark(p.x + c[0], p.y + c[1], c[2], c[3]); mark(p.x - 8, p.y - 16, 16, 16); }
  for (const s of m.solids) mark(...s);
  for (const w of m.warps) mark(w.x, w.y, w.w, w.h, 1);
  for (const c of m.checks) mark(c.x, c.y, c.w, c.h);
  for (const t of m.triggers) mark(t.x, t.y, t.w, t.h);
  for (const n of m.npcs) mark(n.x - 8, n.y - 14, 16, 16, 2);
  for (const e of m.enemies) mark(e.x - 8, e.y - 14, 16, 16, 1);
  for (const sp of Object.values(m.spawnPoints)) mark(sp.x - 8, sp.y - 14, 16, 16, 2);
  return bad;
}
let GOLF_AT = null;   // where the gate landed on suburb (for the hint NPC)
function findGolfSpot(m) {
  const bad = occupancy(m);
  const pref = [[0.93, 0.88], [0.88, 0.9], [0.92, 0.8], [0.8, 0.9], [0.9, 0.65]];
  const grass = t => t === T.GRASS || t === T.LAWN;
  for (const strict of [true, false]) {
    let best = null, bs = Infinity;
    for (let y = 3; y < m.h - 4; y++) for (let x = 3; x < m.w - 4; x++) {
      let ok = true;
      for (let j = -2; j <= 2 && ok; j++) for (let i = -3; i <= 3 && ok; i++) if (bad[(y + j) * m.w + x + i]) ok = false;
      if (ok && strict) for (let j = -1; j <= 2 && ok; j++) for (let i = -2; i <= 2 && ok; i++) if (!grass(m.get(x + i, y + j))) ok = false;
      if (!ok) continue;
      let sc = Infinity;
      for (const [px, py] of pref) sc = Math.min(sc, Math.hypot(x - px * m.w, y - py * m.h));
      if (sc < bs) { bs = sc; best = [x, y]; }
    }
    if (best) return best;
  }
  // last resort: any free grass tile with a free tile below it
  for (let y = m.h - 5; y > 3; y--) for (let x = m.w - 5; x > 3; x--)
    if (!bad[y * m.w + x] && !bad[(y + 1) * m.w + x] && !bad[(y + 2) * m.w + x] && m.get(x, y) === T.GRASS) return [x, y];
  return null;
}
function* golfGate(g) {
  if (!g.flag('ch2.done')) {
    yield g.say(null, ['A chain-link gate under a faded arch: PUTT-PUTT PURGATORY — 18 HOLES OF FAMILY FUN.',
      'A lawn gnome sits in front of the padlock holding a tiny sign: "THIS GATE IS ALSO ON STRIKE."',
      'Under that, smaller: "IN SOLIDARITY WITH GNOME LOCAL 9. NO SCABS. (EXCEPT THE HOLE 2 GUY. WE DON\'T TALK ABOUT THE HOLE 2 GUY.)"']);
    yield* chime(g, 'hazel', 'The GATE is on strike? Gates can strike now? Steven, don\'t get ideas. We are not getting past this gnome today.');
    return;
  }
  if (!g.flag('bonus.golf.visited')) {
    yield g.say(null, ['PUTT-PUTT PURGATORY — 18 HOLES OF FAMILY FUN. The "FAMILY FUN" has been sun-bleached down to "FAM  FU."',
      'The strike is over. The padlock is gone. Someone has left the gate open about a turtle\'s width.']);
    yield* chime(g, 'pip', 'An abandoned mini golf course. Shelly. Shelly. There are SO many golf balls in there. Each one is a business.');
  }
  const r = yield g.ask('Go in?', ['Yes', 'No']);
  if (r !== 0) return;
  yield g.warp('bonus_minigolf_front', 'entrance');
}
extendMap('suburb', m => {
  const spot = findGolfSpot(m);
  if (!spot) { console.warn('bonus_minigolf: no free spot for the golf gate on suburb'); return; }
  const [x, y] = spot;
  GOLF_AT = spot;
  // the gate: two flag posts, a taped chain-link panel, string lights sagging between
  PA(m, ['flagpole'], x - 2, y, { colors: ['#e84a52', '#f6f0e2', '#e84a52'] });
  PA(m, ['flagpole'], x + 2, y, { colors: ['#4a7ae8', '#f6f0e2', '#4a7ae8'] });
  m.prop('chainfence', x - 1, y, { w: 3, dx: -8, tape: true });
  PA(m, ['stringlights'], x - 1, y - 1, { w: 3, dx: -8, solid: false, colors: ['#e84a52', '#f2d24a', '#4ac87a', '#4a7ae8'] });
  P(m, 'sign', x + 3, y + 1, { color: '#3a8a5a' });
  m.check(x + 3, y + 1, function* (g) {
    yield g.say(null, ['"PUTT-PUTT PURGATORY. 18 HOLES. ONE WINDMILL. ZERO REFUNDS."',
      'A newer sticker: "CLOSED FOR THE SEASON." The sticker has been through nine seasons.']);
  });
  for (let i = -1; i <= 1; i++) { m.check(x + i, y, golfGate); m.check(x + i, y + 1, golfGate); }
  m.npc('bonus_golf_gategnome', x, y + 1, { enemyArt: 'gnome', dir: 'down', when: s => !s.flag('ch2.done'), talk: golfGate });
  P(m, 'balloons', x - 3, y + 1, { color: '#c8a8c8', solid: false });
  P(m, 'flamingo', x + 4, y - 1, {});
  m.check(x + 4, y - 1, function* (g) { yield g.say(null, 'A plastic lawn flamingo has escaped the course and made it eleven feet. It is not going back. It is also not going any further.'); });
  m.spawn('fromGolf', x, y + 2, 'down');
});

// ===================================================================== discoverability: a neighbour by the park gate
// Placed after the gate hook (same file, registered later), near where the player enters Green Shire from the park.
function golfDir(fx, fy) {
  if (!GOLF_AT) return 'somewhere in the neighborhood';
  const dx = GOLF_AT[0] - fx, dy = GOLF_AT[1] - fy;
  const ew = dx > 6 ? 'east' : dx < -6 ? 'west' : '';
  const ns = dy > 6 ? 'south' : dy < -6 ? 'north' : '';
  return ns || ew ? `${ns ? ns + (ew ? '-' : '') : ''}${ew} of here, at the end of the lawns` : 'right around here';
}
extendMap('suburb', m => {
  const bad = occupancy(m);
  const sp = m.spawnPoints.fromPark;
  const ox = sp ? Math.floor(sp.x / TS) : Math.floor(m.w / 2), oy = sp ? Math.floor(sp.y / TS) : m.h - 6;
  const walk = t => !isSolidTerrain(t) && t !== T.VOID && t !== T.ROAD;
  let best = null, bs = Infinity;
  for (let y = 2; y < m.h - 2; y++) for (let x = 2; x < m.w - 2; x++) {
    const d = Math.hypot(x - ox, y - oy);
    if (d < 4 || d > 18 || d >= bs) continue;
    let ok = walk(m.get(x, y)) && walk(m.get(x, y + 1));
    // the NPC tile and a ring around it must be clear so nothing gets boxed in
    for (let j = -1; j <= 1 && ok; j++) for (let i = -1; i <= 1 && ok; i++) if (bad[(y + j) * m.w + x + i]) ok = false;
    if (ok) { bs = d; best = [x, y]; }
  }
  if (!best) { console.warn('bonus_minigolf: no spot for the golf hint NPC'); return; }
  const [hx, hy] = best, where = golfDir(hx, hy);
  m.npc('bonus_golf_hintdad', hx, hy, {
    look: { skin: 'c', hair: '#6a4a2a', hairStyle: 'short', shirt: '#e8e0c8', pants: '#4a6a8a', hat: 'visor', hatColor: '#e84a52', beard: 'stache', accent: '#3a8a5a', accentStyle: 'vest' },
    dir: 'down', wander: 1,
    talk: function* (g) {
      if (g.flag('bonus.golf.done')) {
        yield g.say('Neighbor With Putter', ['You went to Putt-Putt Purgatory? And the pirate finished the SHOW?',
          'I waited twenty-two years for that ending. I\'m going to go stand on my lawn and feel it.']);
        return;
      }
      if (!g.flag('ch2.done')) {
        yield g.say('Neighbor With Putter', [`See this putter? Putt-Putt Purgatory. The old mini golf, ${where}. Closed since 2016.`,
          'The gnomes are on strike. Something about dental. They have painted-on teeth. I pointed that out at an HOA meeting and nobody\'s spoken to me since.']);
        return;
      }
      yield g.say('Neighbor With Putter', g.random([
        [`Heard the gnome strike ended. Putt-Putt Purgatory, ${where}. Gate\'s unlocked. Nobody\'s inside except a girl named Dakota, a windmill, and my dignity, from 1998.`],
        [`You kids should try Putt-Putt Purgatory, ${where}. There\'s a pirate ship on Hole 18. I never got past the windmill. I got as far as the windmill eleven times.`],
      ]));
      yield* chime(g, 'pip', 'A windmill that beat a grown man eleven times. Shelly, that windmill is undefeated. I want to manage it.');
    },
  });
});

// ===================================================================== MAP — THE FRONT NINE
function* bunnyTalk(g) {
  if (DONE(g.state)) {
    yield g.say('Bunny Fairway', ['I heard it. Over the speakers. The whole show, start to finish. "And THAT, me hearties, is the end of the show."',
      'I did that voice, you know. Earl built him. Earl did the beard. I did the voice. Thirty years of "yarr" and I never heard him get to the end.',
      '...Thank you for sitting through it. He waited a long time for somebody to.']);
    yield* chime(g, 'shelly', 'It was. A good show.');
    yield g.say('Bunny Fairway', 'It was a GREAT show. Four minutes. Every one of them earned.');
    return;
  }
  if (!g.flag('bonus.golf.metBunny')) {
    g.set('bonus.golf.metBunny');
    yield g.say('Bunny Fairway', ['Oh! Customers. We\'re closed, dear. We\'ve been closed since 2016. I still come Tuesdays to oil the windmill and feel things.',
      'I\'m Bunny. Earl and I opened Putt-Putt Purgatory in 1991. Earl named it. He thought it was funny. It was funny for a while. Then it was just accurate.',
      'Feel free to play. There are no balls, no putters and no staff. Except Dakota. Dakota never left. We\'ve discussed it.']);
    yield* chime(g, 'spike', 'No product, no tools, and one employee who won\'t go home. That\'s not a business. That\'s a dog show after the judges leave.');
    return;
  }
  if (POWER(g.state)) {
    yield g.say('Bunny Fairway', ['The windmill\'s turning. I heard it from in here. Whump. Whump. Earl used to say that sound meant "open for business."',
      'The back nine is past the windmill. Hole 18 is the ship. The Captain\'s out there. ...I don\'t go back there anymore. You go. Tell him hello.']);
    return;
  }
  yield g.say('Bunny Fairway', g.random([
    ['The windmill hasn\'t turned since the fuse went missing. It\'s in the box in back. Well. It\'s supposed to be in the box in back.',
      'Dakota says Derek has it. Derek is a boy who lives somewhere and is always here. I don\'t ask.'],
    ['Earl used to say mini golf is real golf with the courage removed. He said it lovingly. I think.'],
    ['Earl built the windmill so you can only get through on the gap. He said it taught children patience. It taught them to cry, then patience. In that order. Every time.'],
  ]));
}

function* dakotaTalk(g) {
  if (!g.flag('bonus.golf.metDakota')) {
    g.set('bonus.golf.metDakota');
    yield g.say('Dakota', ['Welcome to the 19th Hole Snack Bar. I\'ve worked here since I was sixteen. The course closed when I was seventeen. I\'m twenty-six.',
      'Nobody told me to clock out. I asked once. Bunny said "oh, honey." That was it. That was the whole conversation.',
      'Anyway the nachos are still good. The cheese is the same cheese. It\'s always been the same cheese. We don\'t ask about the cheese.']);
  } else if (g.flag('bonus.golf.fryer') && !g.flag('bonus.golf.fryerThanks')) {
    g.set('bonus.golf.fryerThanks');
    yield g.say('Dakota', ['You flipped the breaker that says WINDMILL? That\'s the snack bar. Everyone knows that. Nobody knows that. Thank you.',
      'The slushie machine is ALIVE. Look at it go. Here. On the house. The house is me. I\'m the house.']);
    yield g.give('bonus_golf_slushie');
  }
  const r = yield g.ask('Dakota', 'What can I get you.', ['Buy something', 'Prize counter', 'Just talking']);
  if (r === 0) { yield g.shop(g.flag('bonus.golf.fryer') ? 'bonus_golf_snackbar' : 'bonus_golf_snackbar_dark'); return; }
  if (r === 1) { yield* prizeCounter(g); return; }
  if (DONE(g.state)) yield g.say('Dakota', 'The Captain finished his show? I heard it over the speakers. I clapped. Alone. In the snack bar. It still counts.');
  else yield g.say('Dakota', g.random([
    'If you see Derek, tell him the fuse is not a lightsaber. He knows. He just doesn\'t accept it.',
    'The breakers in back are labeled wrong. WINDMILL is the snack bar. WINDMILL (REAL) is the windmill. DO NOT is... do not.',
    'People ask why I stay. Honestly? The commute is great. I live in the walk-in freezer. Kidding. It\'s the supply closet.',
    'Skee-ball\'s still on. The prize counter is me, too. I\'m a lot of the business, structurally.',
    g.flag('epilogue.done') ? 'Korvac sent a recall notice for those free chips. Bogey had already recalled them. Into the dumpster. One bag at a time. It took him a week.' : 'A guy in a Korvac polo dropped off a case of free chips. Korvac Krisps: "Just Go Along With It." Bogey sat on the box all day and hissed at it. I don\'t trust a chip with a slogan. I trust Bogey.',
  ]));
}

const PRIZES = [
  { name: 'Plastic Spider Ring', cost: 30, item: null, flag: 'bonus.golf.ring', text: 'A plastic spider ring. It fits nobody. Pip is wearing it as a belt.' },
  { name: 'Pop-Pop Popper', cost: 60, item: 'popper' },
  { name: 'Sports Socks', cost: 140, item: 'sports_socks', flag: 'bonus.golf.prizeSocks' },
  { name: 'Lucky Dice', cost: 260, item: 'lucky_dice', flag: 'bonus.golf.prizeDice' },
];
function* prizeCounter(g) {
  yield g.say('Dakota', `You have ${tix(g)} tickets. The prizes are behind the glass. The glass is also a prize. Kidding. It\'s load-bearing.`);
  const opts = PRIZES.map(p => (p.flag && g.flag(p.flag) && p.item !== null) ? `${p.name} (gone)` : `${p.name} — ${p.cost}`);
  opts.push('Never mind');
  const r = yield g.ask('Dakota', 'Pick a prize. Choose carefully. People have built entire personalities around the spider ring.', opts);
  const p = PRIZES[r];
  if (!p) return;
  if (p.flag && g.flag(p.flag) && p.item !== null) { yield g.say('Dakota', 'That one\'s gone. There was one. There\'s always been one. Now there\'s none. Business.'); return; }
  if (tix(g) < p.cost) { yield g.say('Dakota', 'Not enough tickets. Skee-ball\'s right there. It believes in you. I don\'t, but it does.'); return; }
  addTix(g, -p.cost);
  if (p.item) { const ok = yield g.give(p.item); if (!ok) { addTix(g, p.cost); return; } }
  else yield g.say(null, p.text);
  if (p.flag) g.set(p.flag);
  yield g.say('Dakota', 'Congratulations. You are a winner. I\'d blow the prize horn, but somebody won the prize horn in 2011.');
}
function* skeeball(g) {
  yield g.say(null, 'SKEE-BALL. 5 COINS. The machine plays a tinny fanfare from 1993 when you look at it.');
  const r = yield g.ask('Play a round? (5 coins)', ['Play', 'No']);
  if (r !== 0) return;
  if (g.state.coins < 5) { yield g.say(null, 'Not enough coins. The machine plays the sad trombone. It has been waiting nine years to play the sad trombone.'); return; }
  g.coins(-5);
  const lead = g.name(g.state.party[0]);
  const rolls = [g.random([10, 10, 20, 20, 30, 40, 50, 100]), g.random([10, 20, 20, 30, 40, 50]), g.random([10, 10, 20, 30, 100])];
  const total = rolls.reduce((a, b) => a + b, 0);
  const n = Math.max(1, Math.round(total / 10));
  yield g.say(null, [`${lead} rolled three balls. ${rolls.join('... ')}.`, `Total: ${total}. The machine spat out ${n} tickets. It did it slowly, for drama.`]);
  addTix(g, n);
  if (rolls.includes(100)) yield* chime(g, 'spike', 'The hundred hole. On a ramp. I was Best In Show three years running and I have never been prouder of anyone.');
}

function* derekTalk(g) {
  if (g.flag('bonus.golf.derek')) {
    yield g.say('Derek', g.random([
      'The slushie is SO blue. I can see through time.',
      'I\'m practicing my putting. With no ball. It\'s called visualization. My uncle does it with taxes.',
      'If the windmill bonks you, that\'s not a fail. That\'s the windmill saying hi.',
    ]));
    return;
  }
  if (!g.flag('bonus.golf.metDerek')) {
    g.set('bonus.golf.metDerek');
    yield g.say('Derek', ['Halt. This is Hole 3, The Mystic Pathway. I\'m the guardian. I\'m twelve.',
      'You want the fuse. Everybody wants the fuse. Bunny, Dakota, the windmill. I found it in the snack bar in, like, March.',
      'It\'s my lightsaber now. Look. (He waves a 30-amp cartridge fuse in a slow, serious arc.) Vrrrm.']);
    yield* chime(g, 'hazel', 'That is a fuse. That is clearly a fuse. I name acorns, Derek, and even I know that is a fuse.');
    yield g.say('Derek', 'It\'s a lightsaber to me. ...But I\'d trade it. For a Blue Slushie. The blue kind. The machine in the snack bar\'s been broken forever, though.');
  }
  if (g.has('bonus_golf_slushie')) {
    const r = yield g.ask('Derek', 'Is that... a Blue Slushie?', ['Trade it', 'No']);
    if (r !== 0) { yield g.say('Derek', 'The guardian respects your decision. The guardian is very thirsty.'); return; }
    g.take('bonus_golf_slushie');
    yield g.say('Derek', ['(He drinks the whole slushie in one breath. His tongue is now a color from space.)',
      'Okay. A deal\'s a deal. Take it. Take the lightsaber. Treat it with honor. It goes in the box in the clubhouse. Staff only. You\'re staff now. I said so.']);
    yield g.give('bonus_golf_fuse');
    g.set('bonus.golf.derek');
    yield g.toast('★ Put the fuse in the box in the clubhouse.');
    return;
  }
  yield g.say('Derek', g.random([
    'Blue Slushie. Then we talk. The flamingos sometimes have them. Don\'t ask me how. Flamingos have pockets, probably.',
    'Dakota sells Blue Slushies. Well. Dakota sells them when the slushie machine works. It\'s on the snack bar breaker. Which is in the box. Which needs the fuse. Hmm.',
    'Bunny keeps a spare slushie somewhere in the clubhouse. For emergencies. This is an emergency. For me.',
  ]));
  if (!g.flag('bonus.golf.derekHint')) {
    g.set('bonus.golf.derekHint');
    yield* chime(g, 'pip', 'We could buy him a slushie. Or a flamingo could drop one. Either way somebody\'s getting a slushie, Shelly. It\'s going to be beautiful.');
  }
}

function* moleTalk(g) {
  if (g.flag('bonus.golf.ball1')) {
    yield g.say('Mole', g.random(['(The mole pops out of the cup, checks that you are not a golf ball, and pops back in.)',
      '(The mole holds up a tiny scorecard. It has given you a 2. Generous.)']));
    return;
  }
  yield g.say(null, ['Something is living in the Hole 9 cup. A mole pops out, wearing a tiny visor.',
    'It is holding a golf ball very tightly. It looks at you. It looks at the ball. It holds the ball tighter.']);
  yield g.say('Mole', '(The mole squeaks something that is clearly "Every ball that comes down here gets inspected and returned. Not this one. This one is my favorite.")');
  yield* chime(g, 'spike', 'It wants a match for it. Fine. I came out of retirement for less. I came out of retirement for a cheese plate.');
  const r = yield g.ask('Challenge the mole for the ball?', ['Yes', 'No']);
  if (r !== 0) return;
  const res = yield g.battle('bonus_golf_paper', { canRun: true });
  if (res !== 'win') return;
  yield g.say(null, ['The mole climbs out, dusts itself off, and holds the ball up to the light one last time.',
    'It hands it over with both paws. Then it hands over a tiny scorecard. "BEST MATCH SINCE \'98."']);
  yield g.give('bonus_golf_ball');
  g.set('bonus.golf.ball1');
  yield* chime(g, 'hazel', 'A ball. A round thing. I\'m not going to name it. ...Gerald Junior. No. No. Stop it, Hazel.');
}

function* windmillBlocked(g) {
  if (!POWER(g.state)) {
    yield g.say(null, ['THE WINDMILL. Hole 7½. The big one. A painted Dutch windmill as tall as a house, with a tunnel through the bottom to the Back Nine.',
      'It isn\'t turning. One blade hangs straight down across the tunnel like a closed door.',
      'A sign: "WINDMILL TEMPORARILY OUT OF ORDER." Under it, in marker: "SINCE 2016." Under that: "ASK BUNNY." Under that: "DON\'T ASK DEREK."']);
    if (!g.flag('bonus.golf.millSeen')) {
      g.set('bonus.golf.millSeen');
      yield* chime(g, 'shelly', 'It needs. Power.');
      yield g.toast('★ Get the windmill turning. (Ask in the clubhouse.)');
    }
    return;
  }
  // timing: the blades go round; step in on a gap
  yield g.say(null, 'The windmill is turning. WHUMP... WHUMP... The blades sweep down across the tunnel mouth, one after another.');
  const tries = (g.flag('bonus.golf.millTries') || 0) + 1;
  g.set('bonus.golf.millTries', tries);
  const seq = ['blade', 'blade', 'gap', 'blade', 'gap', 'blade', 'blade', 'gap'];
  let i = Math.floor(Math.random() * seq.length);
  for (let k = 0; k < 6; k++) {
    const now = seq[i % seq.length];
    const txt = now === 'gap' ? 'A blade swings past... and there\'s a GAP!' : g.random(['A blade sweeps down across the door. WHUMP.', 'The red blade comes around. WHUMP.', 'A blade. A big one. WHUMP.']);
    const c = yield g.ask(txt, ['Go!', 'Wait']);
    if (c === 0) {
      if (now === 'gap') {
        g.set('bonus.golf.windmill');
        yield g.say(null, 'The party scurries through the tunnel between blades! It is very dark and smells like 1991.');
        if (tries === 1) yield* chime(g, 'spike', 'First try. Write that down. Somebody write that down.');
        else yield* chime(g, 'pip', 'See? Every bad idea eventually becomes a good idea if you keep doing it.');
        yield g.warp('bonus_minigolf_back', 'fromFront');
        return;
      }
      yield g.shake(0.3);
      yield g.say(null, ['BONK.', 'The blade gently but firmly pushes the whole party back out onto the green. It\'s a mini-golf windmill. It is designed for exactly this.']);
      if (tries === 2) yield* chime(g, 'hazel', 'It bonked me. It bonked me on the Steven. I keep Steven in my cheek. Okay. Okay okay okay. We go on the gap. The GAP.');
      return;
    }
    i++;
  }
  yield g.say(null, 'The party watched the windmill go around for a while without committing to anything.');
  yield* chime(g, 'spike', 'Reminds me of every show judge I ever stood in front of. Big. Slow. Goes around and around. Never lets you through when you\'re ready.');
}

defineMap('bonus_minigolf_front', {
  name: 'Putt-Putt Purgatory — Front Nine', w: 60, h: 46, music: 'minigolf', bg: 'suburb', ground: T.GRASS,
  build(m) {
    // ------------------------------------------------ terrain
    m.rect(T.FOREST, 1, 2, 6, 42); m.rect(T.FOREST, 53, 2, 6, 42);
    m.rect(T.GRASS, 6, 2, 48, 42);
    // parking lot + drive
    m.rect(T.CONCRETE, 21, 35, 18, 8);
    m.rect(T.ROAD, 27, 41, 6, 5);
    // clubhouse patio + walk
    m.rect(T.PLAZA, 8, 37, 13, 4);
    m.rect(T.PLAZA, 19, 38, 3, 2);
    // walkways: the spine, two loops
    m.path(T.PATH, [[29.5, 35], [29.5, 9]], 3);
    m.path(T.PATH, [[29, 31], [8, 31], [8, 10], [29, 10]], 2);
    m.path(T.PATH, [[30, 31], [51, 31], [51, 10], [30, 10]], 2);
    m.path(T.PATH, [[8, 31], [8, 36]], 2);
    m.rect(T.PLAZA, 26, 7, 8, 3);                         // windmill apron
    // greens (striped lawn)
    for (const [x, y, w, h] of [[10, 25, 8, 4], [20, 24, 7, 5], [10, 17, 8, 6], [20, 17, 7, 5], [10, 12, 8, 4], [20, 12, 7, 4],
      [34, 12, 8, 4], [44, 12, 6, 4], [34, 17, 8, 6], [44, 17, 6, 6]]) m.rect(T.LAWN, x, y, w, h);
    // party pavilion (SE) + duck pond (NW) + sand trap (NE)
    m.rect(T.PLAZA, 35, 24, 15, 5);
    m.ellipse(T.WATER, 14, 5.5, 5, 2.5);
    m.ellipse(T.SAND, 46, 6, 4, 2);
    m.ellipse(T.SAND, 23, 20, 1.5, 1);
    // ------------------------------------------------ borders
    treeBorder(m, [{ side: 's', from: 26, to: 33 }], 'dark');
    for (const [x, y] of [[2, 6], [4, 10], [2, 15], [4, 20], [2, 25], [4, 30], [2, 35], [4, 40], [55, 6], [57, 11], [55, 16], [57, 21], [55, 27], [57, 32], [55, 37], [57, 41]]) {
      P(m, 'tree', x, y, { seed: x * 7 + y }); m.solid(x, y, 1, 1);
    }
    m.solid(1, 2, 5, 42); m.solid(54, 2, 5, 42);
    for (const [x, y] of [[6, 8], [6, 22], [6, 33], [53, 9], [53, 24], [53, 35]]) P(m, 'bush', x, y, { seed: x + y });
    // exit: the drive out to Green Shire
    m.warp(26, 45, 8, 1, 'suburb', 'fromGolf');
    m.spawn('entrance', 29, 41, 'up');
    m.start(29, 41, 'up');

    // ------------------------------------------------ the gate arch + lot
    PA(m, ['flagpole'], 26, 42, { colors: ['#e84a52', '#f6f0e2', '#e84a52'] });
    PA(m, ['flagpole'], 33, 42, { colors: ['#4a7ae8', '#f6f0e2', '#4a7ae8'] });
    PA(m, ['stringlights'], 27, 41, { w: 6, dx: -8, solid: false, colors: ['#e84a52', '#f2d24a', '#4ac87a', '#4a7ae8'] });
    P(m, 'lamp', 21, 35); P(m, 'lamp', 38, 35); P(m, 'lamp', 21, 42); P(m, 'lamp', 38, 42);
    P(m, 'car', 24, 38, { color: '#7a9ac8' });
    m.check(24, 38, function* (g) { yield g.say(null, ['A minivan with a FOR SALE sign in the window dated 2016. Price: "OR BEST OFFER."', 'There have been no offers. The minivan has accepted this.']); }, { w: 2 });
    P(m, 'car', 35, 39, { color: '#c85a4a' });
    m.check(35, 39, function* (g) { yield g.say(null, 'A red hatchback with a bumper sticker: "MY OTHER CAR IS ALSO PARKED HERE." The other car is not here.'); }, { w: 2 });
    P(m, 'cart', 37, 37, { color: '#f6f0e2' });
    m.check(37, 37, function* (g) { yield g.say(null, 'A shopping cart in a parking lot: finally, a shopping cart exactly where it belongs. There is a head of lettuce in it. That part, nobody can explain.'); });
    for (const [x, y] of [[23, 36], [36, 36], [25, 41], [34, 41]]) P(m, 'cone', x, y);
    P(m, 'trashcan', 37, 42); P(m, 'trashcan', 38, 40);
    scatter(m, ['papers', 'leaves', 'trash', 'puddle'], [[27, 37], [32, 38], [29, 36], [31, 40], [26, 39], [33, 36]]);
    P(m, 'noticeboard', 33, 36, { color: '#3a8a5a' });
    m.check(33, 36, function* (g) {
      yield g.say(null, ['COURSE RULES: 1. One putter per golfer. 2. No running. 3. No climbing the windmill. 4. No asking the windmill how it feels.',
        '5. The pirate is not real. 6. Do not tell the pirate rule 5.', '7. Have fun!!! (This rule is enforced.)']);
    });
    P(m, 'balloons', 26, 40, { color: '#c8a8c8', solid: false });
    m.check(26, 40, function* (g) { yield g.say(null, 'A bunch of balloons tied to the flagpole. They\'re from a grand reopening that didn\'t happen. They\'ve deflated at different speeds, like a family.'); });

    // ------------------------------------------------ clubhouse + patio (hub)
    const club = m.prop('house', 14, 36, { w: 7, wall: '#f2e2c0', roof: '#3a8a5a', shutter: '#e84a52', door: '#e84a52' });
    m.door(club, 'bonus_minigolf_clubhouse', 'entrance');
    m.spawn('fromClubhouse', 14, 38, 'down');
    P(m, 'sign', 19, 36, { color: '#e84a52' });
    m.check(19, 36, function* (g) { yield g.say(null, ['CLUBHOUSE • 19TH HOLE SNACK BAR • PRIZES • RESTROOMS (OUT OF ORDER)', 'Someone added: "RESTROOMS: DON\'T." in a different, more experienced hand.']); });
    m.phone(9, 38);
    m.bench(11, 40);
    P(m, 'umbrellatable', 17, 40, { color: '#e84a52' });
    P(m, 'umbrellatable', 9, 40, { color: '#4ac87a' });
    P(m, 'planter', 11, 37); P(m, 'planter', 17, 37);
    P(m, 'cooler', 19, 41);
    m.check(19, 41, function* (g) { yield g.say(null, 'A cooler. Inside: one (1) juice box from 2016 and a note that says "DAKOTA\'S — DO NOT." You do not.'); });
    m.npc('bonus_golf_bunny_out', 13, 40, { look: { skin: 'a', hair: '#f0e8f0', hairStyle: 'bun', shirt: '#f28ab0', pants: '#6a5aa0', accent: '#f2d24a', accentStyle: 'badge' }, dir: 'down', talk: bunnyTalk, when: s => !POWER(s) });   // one Bunny: patio until the windmill turns, then inside
    m.npc('bonus_golf_cat', 21, 40, { critter: 'cat_orange', wander: 2, talk: function* (g) { yield g.say(null, 'An orange cat. It has been the clubhouse cat since 2009. Its name tag says "BOGEY." It has never once been on time for anything.'); } });

    // ------------------------------------------------ holes 1-6 (west)
    hole(m, 1, 'The Welcome Mat', 2, 10, 29, 16, 26, 'Straight shot. Can\'t miss. Somebody wrote under it: "I MISSED." Then, under that: "ME TOO." Then: "HOW."');
    hole(m, 2, 'Gnome Alone', 3, 20, 29, 25, 25, 'Putt between the gnomes. The gnomes have been told to stay still. They have opinions about being told.');
    hole(m, 3, 'The Mystic Pathway', 4, 10, 23, 12, 18, 'Follow the chalk arrows. The arrows were drawn by Derek. Derek does not believe in arrows.');
    hole(m, 4, 'The Wishing Well', 3, 20, 22, 25, 18, 'Putt the ball into the well. Make a wish. The well keeps the ball. That was the wish, apparently.');
    hole(m, 5, 'Flamingo Fiesta', 3, 10, 16, 16, 13, 'A festive hole. The flamingos are decor. The flamingos are not decor. Please be respectful of the flamingos.');
    hole(m, 6, 'The Lighthouse', 4, 20, 16, 25, 13, 'Bounce off the lighthouse into the cup. The light has been out since 1994. Ships are advised to use the windmill.');
    // hole 1 dressing
    P(m, 'flowers', 11, 25, { seed: 3 }); P(m, 'flowers', 17, 28, { seed: 4 });
    P(m, 'fence', 10, 24, { w: 8, dx: -8 });
    // hole 2: the gnome gauntlet (props), one real scab
    for (const [x, y] of [[21, 25], [23, 27], [22, 26], [24, 25]]) P(m, 'gnome', x, y, { color: '#e84a52' });
    m.check(22, 26, function* (g) { yield g.say(null, 'A garden gnome. Painted on smile. This one is NOT on strike. It wants you to know it has a mortgage.'); });
    m.npc('bonus_golf_scabgnome', 26, 27, {
      enemyArt: 'gnome', dir: 'left', talk: function* (g) {
        if (g.flag('ch2.done')) yield g.say('Hole 2 Gnome', ['Don\'t look at me like that. I heard about the strike. I heard about the dental.',
          'Somebody has to guard Hole 2. Gnorman says "solidarity." I say the Hole 2 cup doesn\'t guard itself. ...It does, actually. It\'s a hole. Leave me alone.']);
        yield* chime(g, 'spike', 'Crossing a picket line with a painted-on smile. In the show ring we called that "presentation."');
      },
    });
    // hole 3: chalk arrows + Derek
    for (const [x, y, d] of [[11, 21, '1'], [13, 20, '2'], [15, 21, '3'], [16, 19, '4']]) P(m, 'chalk', x, y, { digits: d, seed: x + y });
    m.npc('bonus_golf_derek', 14, 19, { look: { skin: 'c', hair: '#2a1a10', hairStyle: 'wild', shirt: '#4a7ae8', pants: '#3a3a5a', kid: true, hat: 'cap', hatColor: '#f2d24a' }, dir: 'down', wander: 1, talk: derekTalk });
    // hole 4: the wishing well (birdbath) — fish out coins once
    P(m, 'birdbath', 23, 19);
    m.check(23, 19, function* (g) {
      if (!g.flag('bonus.golf.well')) {
        g.set('bonus.golf.well');
        yield g.say(null, ['The Wishing Well. It is a birdbath with a sign that says WISHING WELL. The bottom is covered in coins.', 'Shelly fishes out 40 coins. The park\'s economy runs on other people\'s wishes. So does this one.']);
        g.coins(40);
        yield* chime(g, 'quack', '...Somebody wished for a pony. In 1997. It\'s on the coin. In pen. ...I hope they got the pony.');
      } else yield g.say(null, 'The Wishing Well. Empty now. A sparrow is taking a bath in it with tremendous dignity.');
    });
    m.npc('bonus_golf_sparrow1', 22, 21, { critter: 'sparrow', wander: 2, solid: false, talk: function* (g) { yield g.say(null, 'A sparrow. It has made a wish. It will not tell you what. It is a sparrow; it wished for seeds.'); } });
    // hole 5: the sixth flamingo
    for (const [x, y] of [[11, 13], [13, 14], [17, 14]]) P(m, 'flamingo', x, y);
    m.check(13, 14, function* (g) { yield g.say(null, 'A plastic flamingo. There were six. Five left for the back nine and started a book club. This one stayed. It does not read.'); });
    // hole 6: the lighthouse (narrow tall house prop)
    P(m, 'house', 22, 15, { w: 2, wall: '#f6f0e2', roof: '#e84a52', door: '#3a3850' });
    m.check(22, 15, function* (g) {
      yield g.say(null, 'A mini-golf lighthouse, four feet tall. The light went out in 1994. Not one ship has hit the course since, so technically it\'s still doing its job.');
      yield* chime(g, 'shelly', '...Uncle Morris did it better.');
    }, { w: 2 });
    P(m, 'rock', 20, 13, { size: 0.8 }); P(m, 'rock', 26, 15, { size: 0.7 });
    P(m, 'reeds', 21, 12); P(m, 'reeds', 26, 12);

    // ------------------------------------------------ holes 7-9 + 9½ (east)
    hole(m, 7, 'The Haunted Outhouse', 3, 34, 16, 39, 13, 'Putt through the outhouse. The outhouse is not haunted. The outhouse is an outhouse. That\'s scarier.');
    hole(m, 8, 'The Ramp Of Regret', 4, 44, 16, 48, 13, 'Putt up the ramp. Watch the ball roll back. Think about your choices. Repeat.');
    hole(m, 9, 'The Mole Hole', 3, 34, 23, 40, 19, 'Hole 9 has a resident. Please knock. He will not answer, but he will hear you, and he will tell the other moles.', moleTalk);
    m.check(44, 23, function* (g) { yield g.say(null, ['HOLE 9½ — REMOVED AFTER THE INCIDENT.', 'There is no further information about the incident. There is a lot of caution tape. The caution tape has its own caution tape.']); });
    P(m, 'sign', 44, 23, { color: '#f2d24a' });
    // outhouse
    P(m, 'house', 37, 15, { w: 2, wall: '#9a6a3a', roof: '#5a3a2a', door: '#5a3a2a' });
    m.check(37, 15, function* (g) {
      yield g.say(null, ['A tiny wooden outhouse with a crescent moon cut in the door. A sign: "HAUNTED."', 'Under it, a smaller sign: "NOT HAUNTED." Under that, smaller still: "STILL DON\'T."']);
      yield* chime(g, 'pip', 'I\'m going to check. ...Nope. Nope! I am not going to check. Good instinct, everybody.');
    }, { w: 2 });
    // ramp of regret
    P(m, 'pallet', 47, 14); P(m, 'pallets', 45, 13);
    m.check(47, 14, function* (g) { yield g.say(null, 'The Ramp of Regret. A plywood ramp painted green. A golf ball sits at the bottom. It has rolled back down so many times it has a little dent where it stops.'); });
    // hole 9: mole cup + dirt mounds
    P(m, 'dirtpile', 36, 18); P(m, 'dirtpile', 41, 21);
    m.npc('bonus_golf_mole9', 40, 20, { critter: 'mole', dir: 'left', talk: moleTalk });
    // 9½: taped off
    P(m, 'chainfence', 44, 17, { w: 6, dx: -8, tape: true });
    P(m, 'conestack', 45, 20); P(m, 'barrier', 48, 21); P(m, 'cone', 46, 22);
    P(m, 'crate', 49, 19);
    m.check(49, 19, function* (g) { yield g.say(null, 'A crate stenciled "HOLE 9½ PARTS — DO NOT REASSEMBLE." Something inside ticks once, sadly, like it wants to be reassembled.'); });

    // ------------------------------------------------ party pavilion (SE)
    P(m, 'tent', 42, 26, { color: '#e84a52' });
    P(m, 'picnic', 37, 25); P(m, 'picnic', 37, 28);
    P(m, 'balloons', 48, 25, { color: '#f2d24a' });
    PA(m, ['stringlights'], 35, 24, { w: 7, dx: -8, solid: false });
    m.check(42, 26, function* (g) {
      yield g.say(null, ['A party tent. A banner: "HAPPY 8TH BIRTHDAY KAYLA!" The cake box is still on the table. It is empty. The flies won. The flies had a lovely time.',
        'Somebody has added to the banner, years later, in a different marker: "HAPPY 17TH KAYLA. WE STILL THINK ABOUT THIS PARTY."']);
    }, { w: 2 });
    m.bench(46, 28);
    m.npc('bonus_golf_stan', 40, 27, {
      look: { skin: 'b', hair: '#3a2a20', hairStyle: 'short', shirt: '#3a3a4a', pants: '#4a5a3a', hat: 'beanie', hatColor: '#e84a52', accent: '#f2d24a', accentStyle: 'vest' }, dir: 'left', wander: 2,
      talk: function* (g) {
        if (DONE(g.state)) { yield g.say('Stan', ['Guys. GUYS. I got the pirate on camera. The whole show. My viewers went from three to four.', 'The fourth one is my mom. She says the pirate has "a lovely speaking voice." She\'s right. That\'s a REAL voice actor. You can tell.']); return; }
        if (!g.flag('bonus.golf.metStan')) {
          g.set('bonus.golf.metStan');
          yield g.say('Stan', ['Whoa. Locals. Hey. I\'m Stan. I do urban exploration. Abandoned places. "Stan Goes Places." Three subscribers. Very loyal.',
            'Today I\'m doing an abandoned mini golf course. Last week was an abandoned Blockbuster. Before that, an abandoned other mini golf course. It\'s a whole beat for me.',
            'Can you say something spooky for the stream? No? That\'s cool. A turtle not saying anything is honestly pretty spooky.']);
          yield* chime(g, 'spike', 'I don\'t do streams. I did television. Regional. Twice.');
          return;
        }
        yield g.say('Stan', g.random([
          'Rumor is there\'s a pirate on Hole 18 who still talks. Animatronic. I can\'t get past the windmill. The windmill bonked me. It\'s in the vod.',
          'Chat says "go home Stan." Chat is one guy. Chat is my cousin.',
          'I asked the gnome on Hole 2 for an interview. He asked if I was union. I panicked and said "kind of." He hasn\'t looked at me since.',
        ]));
      },
    });

    // ------------------------------------------------ the windmill (north) → Back Nine
    let mill;
    if (has('windmill')) {
      m.prop('windmill', 30, 7, { spin: false, when: s => !POWER(s) });
      mill = m.prop('windmill', 30, 7, { spin: true, when: POWER });
    } else mill = m.prop('house', 30, 7, { w: 5, wall: '#f2e2c0', roof: '#5a7ac8', shutter: '#e84a52', door: '#2a2838' });
    const mw = m.door(mill, 'bonus_minigolf_back', 'fromFront');
    mw.when = s => s.flag('bonus.golf.windmill');
    mw.blocked = windmillBlocked;
    m.spawn('fromBack', 30, 9, 'down');
    m.check(28, 7, windmillBlocked); m.check(32, 7, windmillBlocked);
    PA(m, ['windchime'], 27, 6, { solid: false });
    P(m, 'flowers', 27, 8, { seed: 11 }); P(m, 'flowers', 33, 8, { seed: 12 });
    P(m, 'sign', 34, 9, { color: '#5a7ac8' });
    m.check(34, 9, function* (g) {
      yield g.say(null, ['THE WINDMILL. Hand-built by Earl Fairway, 1991. 22 feet. 4 blades. 1 motor. 0 Dutch people consulted.',
        'Beyond the windmill: THE BACK NINE. "For Serious Putters Only." Then, smaller: "And Pirates."']);
    });
    // NW duck pond + NE sand trap
    for (const [x, y] of [[11, 5], [16, 6], [13, 6]]) P(m, 'lilypad', x, y, { solid: false });
    P(m, 'reeds', 9, 5); P(m, 'reeds', 19, 6); P(m, 'cattails', 10, 7);
    P(m, 'rock', 8, 3, { size: 0.8 }); P(m, 'log', 19, 3);
    m.npc('bonus_golf_duck', 14, 6, { critter: 'duck_swim', solid: false, wander: 0, talk: function* (g) { yield g.say(null, 'A duck. It has adopted the water hazard. It considers the golf balls at the bottom to be its eggs. It has 312 eggs.'); } });
    m.check(14, 8, function* (g) {
      yield g.say(null, 'The Duck Pond. Technically Hole 4\'s water hazard, which is not on Hole 4. A duck sits on a mound of 312 golf balls it believes are eggs.');
      yield* chime(g, 'quack', '...They\'re not eggs. ...I\'m not going to be the one to tell her.');
    }, { w: 2 });
    P(m, 'bucket', 44, 6); P(m, 'rock', 49, 5, { size: 0.7 });
    m.check(46, 6, function* (g) { yield g.say(null, 'A sand trap. Mini golf doesn\'t have sand traps. Earl added one anyway "for the ambience." A plastic bucket and shovel. Nobody has built a castle here in years. The sand is ready.'); });
    P(m, 'shed', 50, 4) || P(m, 'house', 50, 4, { w: 3, wall: '#9aa0b4', roof: '#4a4a5a', door: '#3a3850' });
    m.check(50, 4, function* (g) { yield g.say(null, 'GROUNDSKEEPING. Locked. Through the window: one riding mower, missing. A clean outline on the floor where it used to be. Somewhere, it is mowing.'); }, { w: 3 });
    P(m, 'barrel', 53, 7); P(m, 'toolbox', 47, 3); P(m, 'hose', 45, 3);

    // ------------------------------------------------ walkway dressing (benches, lamps, bins, critters)
    for (const [x, y] of [[27, 33], [32, 33], [27, 12], [32, 12], [7, 12], [52, 12], [7, 29], [52, 29]]) P(m, 'lamp', x, y);
    for (const [x, y] of [[27, 23], [32, 18], [10, 31], [49, 31]]) P(m, 'trashcan', x, y);
    m.bench(32, 25);
    scatter(m, ['tuft', 'daisies', 'clover', 'leaves', 'pebbles'], [[18, 30], [9, 15], [19, 9], [43, 9], [52, 18], [6, 18], [33, 30], [24, 33], [41, 33], [12, 33], [47, 34], [18, 33]]);
    scatter(m, ['flowers', 'mushroom', 'fern'], [[18, 26], [9, 22], [33, 16], [42, 23], [51, 23], [19, 22]]);
    m.check(27, 23, function* (g) { yield g.say(null, 'A trash can shaped like a clown. Its mouth is the opening. It has been eating trash, joylessly, since 1991.'); });
    m.npc('bonus_golf_rabbit', 46, 33, { critter: 'rabbit', wander: 3, talk: function* (g) { yield g.say(null, 'A rabbit. It has dug a very good hole near Hole 8. Par 1. It is the best hole on the course and nobody will ever play it.'); } });
    m.npc('bonus_golf_chip', 9, 34, { critter: 'chipmunk', wander: 2, talk: function* (g) {
      yield g.say(null, 'A chipmunk with both cheeks full of something round. It looks at Hazel. Hazel looks at it.');
      yield* chime(g, 'hazel', 'Those are golf balls. Those are golf balls in your cheeks. Respect. Absolute respect. You have to name them, though. That\'s the rule.');
    } });
    m.npc('bonus_golf_crowNPC', 47, 9, { critter: 'crow', wander: 2, talk: function* (g) { yield g.say(null, 'A crow, standing on a golf ball the way you would stand on a treasure chest. It is not the famous collector. It is the famous collector\'s cousin, and it is tired of hearing about him.'); } });
    m.npc('bonus_golf_butterfly', 17, 21, { critter: 'butterfly_big', wander: 3, solid: false, talk: function* (g) { yield g.say(null, 'A butterfly flutters through the Mystic Pathway the correct way on the first try. Derek is furious.'); } });
    m.npc('bonus_golf_ladybug', 41, 14, { critter: 'ladybug', wander: 1, solid: false, talk: function* (g) { yield g.say(null, 'A ladybug, walking the Hole 7 course on foot. It is on stroke 214. It is not giving up.'); } });
    m.npc('bonus_golf_couple', 13, 27, {
      look: { skin: 'd', hair: '#d8d8e0', hairStyle: 'short', shirt: '#4a8ac8', pants: '#c8b890', hat: 'cap', hatColor: '#f6f0e2' }, dir: 'right',
      talk: function* (g) {
        yield g.say('Mr. Okafor', ['Thirty years ago tonight I took Grace on our first date. Right here. Hole 1. I missed this putt fourteen times.',
          'She laughed so hard she cried. I thought, I am going to marry this person, and she is never going to let me forget Hole 1.', 'She didn\'t. She never did. ...She\'d have liked that the windmill\'s still standing.']);
        yield* chime(g, 'shelly', 'Hole 1. Fourteen. That is. A good number.');
        yield g.say('Mr. Okafor', 'It\'s a GREAT number. I\'m going for fifteen. For her.');
      },
    });

    // ------------------------------------------------ the bumper boats (SE corner by the lot, drained)
    m.rect(T.CONCRETE, 41, 36, 10, 6);
    m.rect(T.MUD, 42, 37, 8, 4);
    P(m, 'fence', 41, 35, { w: 10, dx: -8, color: '#5a9ad0' });
    for (const [x, y, c] of [[43, 38, '#e84a52'], [46, 39, '#f2d24a'], [48, 37, '#4ac87a'], [44, 40, '#4a7ae8']]) P(m, 'barrel', x, y, { color: c });
    m.check(46, 39, function* (g) {
      yield g.say(null, ['BUMPER BOATS. The pool was drained in 2016. The boats are still in it, sitting in the mud at slight angles, like they\'re waiting for a call back.',
        'Each boat has a name painted on the side: CAPTAIN FUN, LIL\' SPLASH, THE DESTROYER (CHILDREN\'S), and MR. BUBBLES (RETIRED).']);
      yield* chime(g, 'pip', 'If we fill this back up we could charge a dollar a boat. Two dollars for Mr. Bubbles. He\'s retired. That\'s a premium experience.');
    });
    P(m, 'sign', 40, 37, { color: '#5a9ad0' });
    m.check(40, 37, function* (g) { yield g.say(null, '"BUMPER BOATS: YOU MUST BE THIS TALL TO RIDE." There\'s a painted line. Nobody in the party is this tall. Stacked, the party is still not this tall. You checked.'); });
    P(m, 'puddle', 47, 40, { size: 1.2, solid: false });
    P(m, 'lifering', 51, 36) || P(m, 'tuft', 51, 36, { solid: false });
    P(m, 'pallet', 50, 41); P(m, 'hose', 42, 42);
    m.npc('bonus_golf_frogboat', 45, 38, { critter: 'frog', wander: 1, solid: false, talk: function* (g) { yield g.say(null, 'A frog sits in the captain\'s seat of LIL\' SPLASH. It has the wheel. It is not going anywhere. It is, however, in command.'); } });
    m.npc('bonus_golf_seagull', 49, 42, { critter: 'seagull', wander: 2, talk: function* (g) { yield g.say(null, 'A seagull, many miles from any sea. It heard "boats" in 2009 and came immediately. It is still processing.'); } });
    P(m, 'hedge', 39, 43, { w: 6, dx: -8 }); P(m, 'hedge', 46, 43, { w: 6, dx: -8 });
    P(m, 'lamp', 52, 38);

    // ------------------------------------------------ treasure
    m.present(8, 4, 'pbj', 'bonus.golf.p1');
    m.present(52, 16, 'bonus_golf_nachos', 'bonus.golf.p2');
    m.present(49, 28, 'sweatband', 'bonus.golf.p3');
    m.present(24, 2 + 1, 'energy', 'bonus.golf.p4');
    // ---- polish: east verge (x53) and south fence line (rows 42-43), off every route
    scatter(m, ['flowers', 'tuft', 'clover', 'daisies'], [[53, 12], [53, 18], [53, 24], [53, 31], [7, 42], [11, 43], [14, 42], [18, 43], [34, 43], [40, 42], [44, 42], [48, 42]]);
    PS(m, ['birdhouse', 'flowerpot'], 53, 15, {});
    look(m, 53, 15, 'A birdhouse painted like the clubhouse, down to the OUT OF ORDER sign on the tiny restroom. The birds respect it.');
    PS(m, ['gnome', 'flowerpot'], 53, 21, { seed: 4 });
    look(m, 53, 21, 'A garden gnome facing the fence, nose almost touching it. Either he is in trouble or he is counting to a hundred. Nobody has come to find him.');
    PS(m, ['flowerpot', 'planter'], 53, 28, {});
    PS(m, ['leafpile', 'bush'], 8, 43, { seed: 2 });
    PS(m, ['bucket', 'cooler'], 16, 43, {});
    look(m, 16, 43, 'A bucket of range balls, all orange. The label says DRIVING RANGE (COMING SOON). It said that in 1999 too. Optimism is a kind of storage.');
    PS(m, ['cattails', 'reeds'], 45, 43, {});
    look(m, 12, 42, 'A golf ball has rolled all the way to the fence and stopped one inch short of freedom. It could go under. It has decided this is close enough.');
    look(m, 53, 28, 'A flowerpot with a scorecard planted in it like a seed packet. Whoever did it was hoping for a better round next spring.');
    PS(m, ['birdbath', 'flowerpot'], 53, 33, {});
    look(m, 53, 33, 'A birdbath. A ladybug is doing laps in it. Stroke count unknown. Morale high.');
    PS(m, ['planter', 'flowerpot'], 53, 40, { seed: 5 });
    look(m, 53, 40, 'A planter of marigolds. A tag stuck in the dirt says "LIL\' SPLASH MEMORIAL GARDEN." LIL\' SPLASH is fine. It is right over there. It is sitting in mud.');
    look(m, 45, 43, 'Cattails, growing where the bumper boat pool leaks. The pool has been drained for years. The cattails did not get the memo, and they are not going to read it.');
    look(m, 35, 43, 'A sign on the fence: "PLEASE DO NOT FEED THE GNOMES." Under it, in marker: "THEY ARE ON STRIKE. FEED THEM." Under that: "THAT IS NOT HOW STRIKES WORK."');
    PS(m, ['sign'], 35, 43, {});
    PS(m, ['bush'], 20, 43, { seed: 8 });
    m.npc('bonus_golf_squirrel_ne', 52, 6, { critter: 'squirrel', wander: 1, solid: false, talk: function* (g) { yield g.say(null, 'A squirrel, burying a golf ball by the groundskeeping shed. It will forget where. Next spring, a golf ball will not grow there. Hope will.'); } });
    PS(m, ['flowerpot', 'planter'], 53, 43, { seed: 2 });
    look(m, 53, 43, 'A flowerpot holding one plastic tulip and a laminated card: "EMPLOYEE OF THE MONTH: THE TULIP." It has won every month since 2016. Dakota has filed a complaint. The complaint is also in the flowerpot.');
    P(m, 'tuft', 53, 3, { solid: false });
    P(m, 'flowers', 52, 3, { solid: false, seed: 7 });
    m.npc('bonus_golf_mole2', 31, 43, { critter: 'mole', wander: 1, solid: false, talk: function* (g) { yield g.say(null, ['A second mole, peeking out near the exit. It is not the Hole 9 mole. It is his brother-in-law.', 'It does not have a visor. It has been told it would get a visor. It is waiting on the visor.']); } });
    m.check(18, 15, function* (g) { yield g.say(null, 'Between the greens, a single golf club. A real one. A 7-iron. Someone brought a 7-iron to mini golf. It was clearly a cry for help.'); });

    // ------------------------------------------------ enemies
    m.enemy('bonus_golf_scab', 24, 30, { encounter: 'bonus_golf_gnomes', wander: 2 });
    m.enemy('bonus_golf_flamingo', 18, 11, { encounter: 'bonus_golf_lawn', wander: 3 });
    m.enemy('bonus_golf_scorecard', 43, 30, { encounter: 'bonus_golf_paper', wander: 3 });
    m.enemy('bonus_golf_crow', 41, 8, { encounter: 'bonus_golf_flock', wander: 3 });
    m.spawns([{ x: 34, y: 2, w: 16, h: 6 }, { x: 8, y: 2, w: 16, h: 2 }, { x: 44, y: 32, w: 8, h: 3 }],
      [['bonus_golf_flamingo', 3], ['bonus_golf_crow', 2], ['bonus_golf_scab', 2], ['bonus_golf_scorecard', 1]], 3);

    m.onEnter(function* (g) {
      if (!g.flag('bonus.golf.visited')) {
        g.set('bonus.golf.visited');
        yield g.say(null, ['PUTT-PUTT PURGATORY. The front nine stretches out under a sky that has seen better days, specifically the 1990s.',
          'A windmill stands still at the far end. Somewhere, very faintly, a speaker crackles: "...yarr..."']);
        yield g.toast('★ Explore Putt-Putt Purgatory.');
      }
    });
  },
});

// ===================================================================== MAP — CLUBHOUSE
function* fuseBox(g) {
  if (!g.flag('bonus.golf.fuse')) {
    if (!g.has('bonus_golf_fuse')) {
      yield g.say(null, ['STAFF ONLY — FUSE BOX. The slot marked MAIN is empty.', 'Taped inside the door: "FUSE IS WITH DEREK. WHY IS IT WITH DEREK." Underneath, in a kid\'s writing: "BECAUSE."']);
      if (!g.flag('bonus.golf.fuseHint')) { g.set('bonus.golf.fuseHint'); yield g.toast('★ Get the fuse back from Derek on Hole 3.'); }
      return;
    }
    g.take('bonus_golf_fuse');
    g.set('bonus.golf.fuse');
    yield g.say(null, 'Shelly slots the Big Fuse into MAIN. It clicks. The building hums. A light comes on in the walk-in freezer, which is unrelated and slightly worrying.');
  }
  yield g.say(null, ['Three breakers. Labeled in marker: "WINDMILL". "WINDMILL (REAL)". "DO NOT".', 'A sticky note from Dakota: "the one that says windmill is the snack bar. dont ask. NEVER flip DO NOT."']);
  const opts = [g.flag('bonus.golf.fryer') ? 'WINDMILL (on)' : 'WINDMILL', POWER(g.state) ? 'WINDMILL (REAL) (on)' : 'WINDMILL (REAL)', g.flag('bonus.golf.donot') ? 'DO NOT (on, sadly)' : 'DO NOT', 'Leave it'];
  const r = yield g.ask('Flip which breaker?', opts);
  if (r === 0) {
    if (g.flag('bonus.golf.fryer')) { yield g.say(null, 'It\'s already on. The slushie machine purrs. You leave it alone. It deserves this.'); return; }
    g.set('bonus.golf.fryer');
    yield g.say(null, ['CLUNK. From the snack bar: a deep electric gurgle, then a churning. The slushie machine is alive.', 'Dakota, from the other room: "...oh my god."']);
  } else if (r === 1) {
    if (POWER(g.state)) { yield g.say(null, 'It\'s on. Outside, the windmill goes WHUMP. WHUMP. It sounds like a heartbeat, if a heart were a barn.'); return; }
    g.set('bonus.golf.power');
    yield g.shake(0.4);
    yield g.say(null, ['CLUNK. Far off, a long creak. Then a WHUMP. Then another WHUMP.', 'The windmill is turning for the first time since 2016.']);
    yield* chime(g, 'hazel', 'It\'s going! It\'s going! Okay! We go through on the gap! There will be a gap! I believe in the gap!');
    yield g.toast('★ The windmill is turning. Get through it to the Back Nine.');
  } else if (r === 2) {
    if (g.flag('bonus.golf.donot')) { yield g.say(null, 'You already flipped DO NOT. You can\'t un-flip DO NOT. That\'s the whole thing about DO NOT.'); return; }
    const c = yield g.ask('It says DO NOT.', ['Flip it anyway', 'Do not']);
    if (c !== 0) { yield g.say(null, 'You do not. The breaker seems relieved.'); return; }
    g.set('bonus.golf.donot');
    yield g.say(null, ['CLUNK. Every speaker on the course crackles on at once. A cheerful organ jingle plays, slightly too slow.',
      'Then a deep, warm, recorded voice: "YARR! Welcome, me hearties, to Hole 18! Ye\'ve found me treas— Ye\'ve found me treas— Ye\'ve found me—"',
      'Then: "...Is somebody there?"', 'Then nothing. The jingle stops. Somewhere in the clubhouse a teacup breaks.']);
    yield* chime(g, 'quack', '...He sounded lonely.');
    yield* chime(g, 'spike', 'He sounded like a professional. You can hear it. Somebody trained that voice.');
  }
}

defineMap('bonus_minigolf_clubhouse', {
  name: 'Putt-Putt Purgatory — Clubhouse', w: 22, h: 14, music: 'minigolf', bg: 'suburb', ground: T.WOOD,
  build(m) {
    shell(m, 0, 0, 22, 14, T.WOOD, T.BRICK, 'wood');
    m.rect(T.TILE, 1, 2, 7, 4);                        // snack bar floor
    m.rect(T.CARPET, 13, 6, 8, 6);                     // arcade carpet (the loud kind)
    m.solid(0, 13, 10, 1); m.solid(12, 13, 10, 1);
    m.solid(0, 2, 1, 12); m.solid(21, 2, 1, 12);
    m.warp(10, 13, 2, 1, 'bonus_minigolf_front', 'fromClubhouse');
    m.spawn('entrance', 10, 11, 'up');
    m.start(10, 11, 'up');
    PA(m, ['rug'], 10, 12, { w: 2, h: 1, color: '#3a8a5a', solid: false, dx: -8 });
    // snack bar (west): appliances along the back wall, counter on row 5, staff behind it
    PS(m, ['counter'], 1, 5, { w: 6, dx: -8, color: '#e84a52', goods: true }, 6, 1);
    m.solid(1, 5, 6, 1); m.solid(8, 2, 1, 4);
    m.check(2, 5, dakotaTalk, { w: 5 });
    m.npc('bonus_golf_dakota', 7, 5, { look: { skin: 'b', hair: '#c86a3a', hairStyle: 'long', shirt: '#e84a52', pants: '#3a3a4a', hat: 'cap', hatColor: '#3a8a5a' }, dir: 'down', talk: dakotaTalk });
    PA(m, ['stove'], 1, 2, {}); PA(m, ['fridge'], 6, 2, {});
    PA(m, ['vending'], 8, 3, { color: '#4a7ae8' });
    m.check(8, 6, function* (g) {
      yield g.say(null, g.flag('bonus.golf.fryer') ? 'The slushie machine, behind the counter. It churns a blue so blue it hums. A label: "FLAVOR: BLUE."' : 'The slushie machine, behind the counter. Dark. Inside, a single frozen blue wave, stopped mid-crest in 2016.');
    });
    PA(m, ['register'], 3, 5, { solid: false, dy: -10 });
    m.check(1, 6, function* (g) { yield g.say(null, 'Over the counter you can see the fryer. Its oil has been the same oil since 1991. It is less of an oil now and more of a decision.'); });
    // prize counter (east): glass case on row 5, prize shelf behind
    PS(m, ['counter'], 14, 5, { w: 6, dx: -8, color: '#f2d24a', goods: true }, 6, 1);
    m.solid(14, 5, 6, 1); m.solid(13, 2, 1, 4); m.solid(20, 2, 1, 4);
    PA(m, ['shelf'], 14, 2, { w: 6, dx: -8, goods: true, solid: false });
    m.check(15, 5, prizeCounter, { w: 4 });
    P(m, 'sign', 20, 6, { color: '#f2d24a' });
    m.check(20, 6, function* (g) { yield g.say(null, ['PRIZE COUNTER. A bell with a sign: "RING FOR SERVICE." You ring it.', 'From the snack bar, Dakota: "Coming." Dakota does not come. Talk to Dakota.']); });
    m.check(19, 5, function* (g) { yield g.say(null, 'Behind the glass: a rubber chicken, a slap bracelet, a tiny trophy that says "#1 PUTTER," and a plastic spider ring that has been staring at you this whole time.'); });
    // fuse box + staff door on the back wall (middle)
    P(m, 'noticeboard', 11, 1, { color: '#5a5a72', solid: false });
    m.check(11, 1, fuseBox);
    P(m, 'sign', 12, 1, { color: '#e84a52', solid: false });
    m.check(12, 1, function* (g) { yield g.say(null, 'STAFF ONLY. Under it: "DAKOTA THIS MEANS YOU." Under that: "I AM STAFF." Under that: "I KNOW. IT\'S A BIT."'); });
    PA(m, ['watercooler'], 9, 2, {});
    m.check(9, 2, function* (g) { yield g.say(null, 'A water cooler. The jug is half full. Or half empty. It has been exactly half since 2016, which is its own kind of answer.'); });
    m.check(10, 1, function* (g) { yield g.say(null, 'A framed photo: Earl and Bunny in front of the windmill, 1991, both in mop-head beards. Hers is better.'); });
    // arcade corner (east, on the loud carpet)
    for (const [x, y, c] of [[19, 7, '#e84a52'], [19, 9, '#4a7ae8'], [15, 11, '#4ac87a']]) { PA(m, ['arcade'], x, y, { color: c }); m.solid(x, y, 1, 1); }
    m.check(19, 7, skeeball); m.check(19, 9, skeeball); m.check(18, 7, skeeball); m.check(18, 9, skeeball);
    m.check(15, 11, function* (g) { yield g.say(null, ['WHACK-A-GOPHER. One gopher pops up, very slowly, then goes back down, very slowly.', 'The machine is tired. The gopher is tired. You decide not to whack anything today.']); });
    PA(m, ['balloons'], 17, 12, { color: '#f2d24a', solid: false });
    // party room tables (west)
    for (const [x, y] of [[3, 8], [7, 8], [3, 11]]) { PA(m, ['table'], x, y, { cloth: '#f6f0e2' }); m.solid(x, y, 1, 1); PA(m, ['chair'], x - 1, y, {}); PA(m, ['chair'], x + 1, y, {}); }
    m.check(7, 8, function* (g) { yield g.say(null, 'A party table. A paper placemat with a maze on it. Someone has solved the maze by drawing straight through the walls. Derek, probably. Derek doesn\'t believe in walls either.'); });
    m.check(3, 11, function* (g) { yield g.say(null, 'A party table set for eight. Eight party hats. Eight tiny forks. One candle in the shape of an 8. Kayla\'s party moved in here when it rained. Then everyone just... left the hats.'); });
    PA(m, ['sofa'], 7, 12, { color: '#3a8a5a' });
    m.check(7, 12, null, { w: 2 }); m.checks[m.checks.length - 1].kind = 'bench';
    PA(m, ['tv'], 1, 8, {}); m.solid(1, 8, 1, 1);
    m.check(1, 8, function* (g) { yield g.say(null, ['A TV with a VCR. The tape inside is labeled "GRAND OPENING 1991." It\'s paused on a young couple cutting a ribbon in front of the windmill.', 'The man has a mop-head beard on, for a joke. The woman is laughing so hard she\'s bent over.']); });
    PA(m, ['bookshelf'], 1, 12, {}); m.solid(1, 12, 1, 1);
    m.check(1, 12, function* (g) { yield g.say(null, 'Trophies. "BEST FAMILY FUN 1993." "BEST FAMILY FUN 1994." "HONORABLE MENTION — WINDMILL." The last one is from 2015. It just says "STILL HERE."'); });
    PA(m, ['plant'], 12, 12, {}); m.solid(12, 12, 1, 1);
    PA(m, ['window'], 4, 1, { color: '#9ad0f4', solid: false }); PA(m, ['window'], 17, 1, { color: '#9ad0f4', solid: false });
    m.npc('bonus_golf_bunny', 5, 11, { look: { skin: 'a', hair: '#f0e8f0', hairStyle: 'bun', shirt: '#f28ab0', pants: '#6a5aa0', accent: '#f2d24a', accentStyle: 'badge' }, dir: 'right', talk: bunnyTalk, when: POWER });
    // ---- polish: arcade corner
    PS(m, ['plant', 'flowerpot'], 13, 12, {});
    look(m, 13, 12, 'A plastic fern with a scorecard tucked in its pot. It shot a 41 on the front nine. It is the best golfer still on staff.');
    PS(m, ['plant', 'flowerpot'], 20, 12, { seed: 3 });
    P(m, 'rug', 16, 9, { solid: false, w: 3 });
    m.npc('bonus_golf_mouse', 16, 8, { critter: 'mouse', wander: 2, solid: false, talk: function* (g) { yield g.say(null, 'A mouse. It is sitting on the skee-ball ramp, waiting for a ball. It has been waiting a long time. It looks ready.'); } });
    m.present(20, 11, 'bonus_golf_slushie', 'bonus.golf.p5');
  },
});
