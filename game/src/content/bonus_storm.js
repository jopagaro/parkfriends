// BONUS AREA 3 — "The Storm Drain Below The Storm Drain"
// Postgame-ish optional dungeon (opens after ch7.done). Lv 28-35 enemies, a valve puzzle,
// a very old goose cult, and the superboss THE ORIGINAL GOOSE (befriendable: pal 'bonus_ogoose').
//   bonus_storm_entry  (Storm Drain, Level B)      spawns: fromAbove, fromLocks, fromNest
//   bonus_storm_locks  (The Sluice Works)          spawns: fromEntry, fromDeep
//   bonus_storm_deep   (The Elder Sump)            spawns: fromLocks, fromNest, pew
//   bonus_storm_nest   (The First Nest)            spawns: fromDeep
// Flags: bonus.storm.* (valve = 0..4 progress, locksOpen, catechism, loaf, woke, done, p1..p6)
import { defineMap, extendMap, MAPS } from '../world/map.js';
import { T } from '../art/terrain.js';
import { register, ENEMIES, ENCOUNTERS, ITEMS, PALS, SHOPS } from '../game/data/registry.js';
import { has, P, PA, PS, critter, gate, sign, look, LOOKS } from './bonus_common.js';
import { ENEMY_ART_IDS } from '../art/enemies.js';

// art ids picked at load time (first that exists), so nothing renders as "?" while art lands
const firstArt = (...ids) => ids.find(id => ENEMY_ART_IDS.includes(id)) || ids[0];
const OGOOSE_ART = firstArt('ogoose', 'gerald', 'goose', 'unionpigeon', 'pigeon');
const DEACON_ART = firstArt('goose', 'gerald', 'unionpigeon', 'pigeon');

// ============================================================== helpers (local)
// Paint a map from ASCII rows. Legend chars map to terrain; walls also become solid.
const LEGEND = {
  '#': [T.VOID, true], 'B': [T.BRICK, true], 'R': [T.ROOTS, true],
  '.': [T.CONCRETE], 'c': [T.CAVE], 'b': [T.BRICK], 'm': [T.MUD], 's': [T.SOIL],
  '~': [T.WATER], '=': [T.DEEP], 'g': [T.GLOW], 'p': [T.PLAZA], 't': [T.TILE],
};
function paint(m, rows) {
  for (let y = 0; y < rows.length; y++) {
    let runStart = -1;
    for (let x = 0; x <= rows[y].length; x++) {
      const ch = rows[y][x];
      const L = ch !== undefined ? (LEGEND[ch] || LEGEND['#']) : null;
      if (L) m.set(L[0], x, y);
      const solid = L && L[1] && L[0] !== T.VOID && L[0] !== T.ROOTS; // VOID/ROOTS are solid terrain already
      if (solid && runStart < 0) runStart = x;
      if (!solid && runStart >= 0) { m.solid(runStart, y, x - runStart, 1); runStart = -1; }
    }
  }
}
const say = (who, text) => function* (g) { yield g.say(who, text); };
const geraldBeaten = g => g.flag('ch3.done');
const gooseIsPal = g => g.state.pal === 'goose';
const ogooseIsPal = g => g.state.pal === 'bonus_ogoose';
const done = g => g.flag('bonus.storm.done');
// darkness-friendly lamp: a light plus (if it exists) a lamp prop
function lamp(m, x, y, r = 56, color = '#a8d8ff') { m.light(x, y, r, color); }
// a prop (first existing of `names`) with examine text on the same tile
function thing(m, names, x, y, text, o = {}) {
  if (names) PA(m, names, x, y, o.prop || {});
  m.check(x, y, typeof text === 'function' ? text : say(o.speaker || null, text), { w: o.w || 1 });
}
// decorative props only (no examine)
function deco(m, list) { for (const [names, x, y, o] of list) PA(m, names, x, y, o || {}); }
// a north wall drawn as a proper wall face (falls back to the flat brick/root terrain)
function northWall(m, x, y, w, style = 'brick') { PA(m, ['wallface'], x, y, { w, style, dx: -8 }); }
// ambient critter NPC: critter art if it exists, else enemy art; talk = line, random line, or script
function critterNpc(m, id, art, x, y, lines, o = {}) {
  const spr = CR?.CRITTER_IDS?.includes(art) ? { critter: art } : ENEMY_ART_IDS.includes(art) ? { enemyArt: art } : { critter: art };
  const talk = typeof lines === 'function' ? lines
    : function* (g) { yield g.say(o.name || null, Array.isArray(lines) ? g.random(lines) : lines); };
  return m.npc(id, x, y, { ...spr, dir: o.dir || 'down', wander: o.wander ?? 0, when: o.when, talk });
}
// Phelps's postcards, one pinned to a pipe on each drain level
const POSTCARD = {
  1: function* (g) {
    yield g.say(null, 'A postcard, pinned to a pipe: "Dear Council. Found another room under this room. Weather: damp. Wish you were here to measure it. — Phelps"');
    yield g.say('Shelly', 'Uncle Morris sends these.');
  },
  2: say(null, 'A postcard: "Dear Council. Found a cult. They\'re nice. Not taxable. I checked twice. — P."'),
  3: say(null, 'A postcard: "Dear Council. Please send pencils. Crayon is not admissible. — P." (Someone has been borrowing the crayon. Probably Kyle.)'),
};

// ============================================================== items, shop
register(ITEMS, {
  bonus_storm_loaf: {
    name: 'Fossil Loaf', kind: 'key', price: 0,
    desc: 'A loaf of bread that turned to stone sometime before the invention of the sandwich. Still smells faintly of bread. Do not eat. Please.',
  },
  bonus_storm_down: {
    name: 'Ancient Down Vest', kind: 'gear', price: 1400, stats: { def: 22, guts: 6 },
    desc: 'Quilted from feathers shed by something very large, very long ago. Extremely warm. Faintly judgmental.',
  },
  bonus_storm_feather: {
    name: 'The First Feather', kind: 'charm', price: 0, stats: { off: 10, spd: 10, luck: 12 },
    desc: 'Every feather on every goose is a copy of this one. The copies got worse. This one is fine.',
  },
  bonus_storm_holybread: {
    name: 'Blessed Crouton', kind: 'food', price: 260, heal: 180, pp: 20, target: 'ally',
    desc: 'Blessed by a pigeon who is 41 years old. Restores 180 HP and 20 PP. Crunchy in a spiritual way.',
  },
});
register(SHOPS, {
  bonus_storm_gift: {
    name: 'Gift Shop of the First Honk',
    greeting: 'Welcome, pilgrim. All proceeds go to the Order. The Order needs a new roof. The Order lives underground. Please do not ask follow-up questions.',
    items: ['bonus_storm_holybread', 'feast', 'gourmet', 'sundae', 'energy', 'pep', 'momsoup'],
  },
});

// ============================================================== enemies
const UG = 'underground';
register(ENEMIES, {
  bonus_storm_gator: {
    name: 'The Sewer Alligator', art: firstArt('sewergator', 'worm'),
    lv: 29, hp: 280, pp: 0, off: 60, def: 48, spd: 30, guts: 17, luck: 10,
    exp: 980, coins: 48, bg: UG,
    moves: [
      { w: 3, name: 'Chomp (Theoretical)', text: '{user} chomped at {target} with a mouth it is fairly sure it has!', kind: 'damage', power: 1.2, target: 'one' },
      { w: 2, name: 'Urban Legend', text: '{user} told everyone about itself. Everyone felt a little uneasy.', kind: 'status', status: 'weird', chance: 0.35, target: 'all' },
      { w: 1, name: 'Lurk', text: '{user} lurked. It has been lurking since 1997. It is thinking about moving up to skulking.', kind: 'buff', stat: 'def', amount: 1, target: 'self' },
      { w: 1, name: 'Little Hiss', text: '{user} did a little hiss it has been practicing. It is not a sound worms make. It is working on it.', kind: 'nothing' },
    ],
    drops: [{ item: 'momsoup', chance: 0.12 }, { item: 'pep', chance: 0.08 }],
    flavor: 'Everyone has heard about the alligator in the sewer. This is it. It is an earthworm, about nine feet long, that heard the rumor about itself in 1997 and has been trying to live up to it ever since. It made the costume itself. The googly eyes were a big day.',
    defeat: '{user} went back to being a worm. Honestly, it seemed relieved.',
  },
  bonus_storm_ratking: {
    name: 'Rat King (Regional)', art: 'rat',
    lv: 30, hp: 300, pp: 0, off: 63, def: 46, spd: 50, guts: 17, luck: 12,
    exp: 1050, coins: 60, bg: UG,
    moves: [
      { w: 3, name: 'Royal Nibble', text: '{user} nibbled {target} with the authority of a crown made from a bottle cap!', kind: 'damage', power: 1.15, target: 'one' },
      { w: 2, name: 'Issue Decree', text: '{user} decreed that everyone was slower now. It was not legally binding. It worked anyway.', kind: 'debuff', stat: 'spd', amount: 1, target: 'all' },
      { w: 1, name: 'Summon Subject', text: '{user} squeaked for a subject. A Rat King (Regional) arrived. They are all kings down here.', kind: 'call', call: 'bonus_storm_ratking' },
      { w: 1, name: 'Abdicate Briefly', text: '{user} abdicated in a moving speech, then took the crown back in a second, angrier speech.', kind: 'nothing' },
    ],
    drops: [{ item: 'gourmet', chance: 0.1 }, { item: 'energy', chance: 0.1 }],
    flavor: 'Rules over twelve rats and a tax dispute with the raccoons. The dispute is the more stable of the two.',
    defeat: '{user} remembered it had a kingdom to get back to. The kingdom is a shoebox.',
  },
  bonus_storm_glowworm: {
    name: 'Glowworm Emeritus', art: 'glowworm',
    lv: 31, hp: 290, pp: 20, off: 62, def: 48, spd: 52, guts: 18, luck: 14,
    exp: 1100, coins: 52, bg: UG,
    moves: [
      { w: 3, name: 'Lecture Beam', text: '{user} glowed directly at {target} while explaining something!', kind: 'damage', power: 1.1, target: 'one' },
      { w: 2, name: 'Office Hours', text: '{user} held office hours. Nobody came. {target} felt guilty and drowsy.', kind: 'status', status: 'dozing', chance: 0.4, target: 'one' },
      { w: 1, name: 'Dim Thoughtfully', text: '{user} dimmed thoughtfully. {target} lost PP trying to keep up.', kind: 'ppdrain', power: 8, target: 'one' },
      { w: 1, name: 'Tenure', text: '{user} has tenure. It does not have to do anything this turn.', kind: 'nothing' },
    ],
    drops: [{ item: 'pep', chance: 0.12 }],
    flavor: 'Has been glowing since 1902, mostly out of spite. Retired from the Underground. Came further underground. That is what retirement looks like down here.',
    defeat: '{user} switched itself off to save energy, which it called "a teachable moment."',
  },
  bonus_storm_tendril: {
    name: 'Root In The Pipes', art: 'tendril',
    lv: 31, hp: 340, pp: 0, off: 66, def: 56, spd: 32, guts: 18, luck: 6,
    exp: 1120, coins: 50, bg: UG,
    moves: [
      { w: 3, name: 'Clog', text: '{user} wrapped around {target} like it was a pipe it wanted to block!', kind: 'damage', power: 1.25, target: 'one' },
      { w: 2, name: 'Backflow', text: '{user} caused a backflow. Everyone got splashed with something historical.', kind: 'damage', power: 0.8, target: 'all' },
      { w: 1, name: 'Deepen', text: '{user} put down deeper roots and started calling this "the old neighborhood." It was here first. It will not let you forget it. Defense up!', kind: 'buff', stat: 'def', amount: 1, target: 'self' },
    ],
    drops: [{ item: 'trailmix', chance: 0.2 }],
    flavor: 'A root from the Heartroot that got into the city plumbing in 1958 and has been "figuring things out" ever since.',
    defeat: '{user} retreated into a pipe with the dignity of a plumber leaving a job half-finished.',
  },
  bonus_storm_kite: {
    name: 'Waterlogged Kite', art: 'kite',
    lv: 32, hp: 300, pp: 0, off: 68, def: 50, spd: 54, guts: 18, luck: 14,
    exp: 1180, coins: 54, bg: UG,
    moves: [
      { w: 3, name: 'Soggy Swoop', text: '{user} swooped at {target}, heavily, wetly!', kind: 'damage', power: 1.15, target: 'one' },
      { w: 2, name: 'Drip', text: '{user} dripped on everyone. It was cold. It was personal.', kind: 'status', status: 'embarrassed', chance: 0.3, target: 'all' },
      { w: 1, name: 'Wring Out', text: '{user} wrung itself out and felt lighter. Speed up!', kind: 'buff', stat: 'spd', amount: 1, target: 'self' },
      { w: 1, name: 'Wait For Wind', text: '{user} waited for wind. There is no wind down here. It knows. It waits anyway.', kind: 'nothing' },
    ],
    drops: [{ item: 'juice', chance: 0.15 }, { item: 'sundae', chance: 0.05 }],
    flavor: 'Flew into a storm drain during the Great Kite Day of 1997. Has been "just about to dry off" for twenty-nine years.',
    defeat: '{user} hung itself up on a pipe to dry. This could take a while.',
  },
  bonus_storm_auditor: {
    name: 'Raccoon Deep Auditor', art: 'raccoon',
    lv: 32, hp: 330, pp: 10, off: 64, def: 54, spd: 44, guts: 18, luck: 10,
    exp: 1200, coins: 90, bg: UG,
    moves: [
      { w: 3, name: 'Itemized Swipe', text: '{user} swiped at {target}, then itemized the swipe!', kind: 'damage', power: 1.2, target: 'one' },
      { w: 2, name: 'Retroactive Levy', text: '{user} applied a retroactive levy. {target} owes PP from 1994.', kind: 'ppdrain', power: 8, target: 'one' },
      { w: 1, name: 'Request Receipts', text: '{user} asked everyone for receipts. Nobody had receipts. Everyone felt embarrassed.', kind: 'status', status: 'embarrassed', chance: 0.35, target: 'all' },
      { w: 1, name: 'Second Opinion', text: '{user} called in a second auditor for a second opinion.', kind: 'call', call: 'bonus_storm_auditor' },
    ],
    drops: [{ item: 'gourmet', chance: 0.12 }, { item: 'lucky_dice', chance: 0.03 }],
    flavor: 'Sent down by the Raccoon Municipal Government to assess the property taxes of the drain below the drain. Has been down here for four years. The assessment is "ongoing."',
    defeat: '{user} closed its ledger and declared the matter "tabled pending review."',
  },
  bonus_storm_capsule: {
    name: 'Time Capsule (1953)', art: 'capsule',
    lv: 33, hp: 360, pp: 0, off: 70, def: 62, spd: 28, guts: 19, luck: 10,
    exp: 1300, coins: 70, bg: UG,
    moves: [
      { w: 3, name: 'Slide Rule', text: '{user} hit {target} with a slide rule. It calculated the damage first!', kind: 'damage', power: 1.25, target: 'one' },
      { w: 2, name: 'Newsreel', text: '{user} played a newsreel about the Atomic Future. Everyone got homesick for a future that never came.', kind: 'status', status: 'homesick', chance: 0.4, target: 'all' },
      { w: 1, name: 'Duck And Cover', text: '{user} ducked and covered, exactly as shown in a 1953 filmstrip narrated by a cartoon turtle. Shelly feels oddly responsible. Defense up!', kind: 'buff', stat: 'def', amount: 1, target: 'self' },
      { w: 1, name: 'Letter To 2003', text: '{user} read a letter addressed to the year 2003. It asked about flying cars. Nobody had the heart.', kind: 'nothing' },
    ],
    drops: [{ item: 'friendship_bracelet', chance: 0.08 }, { item: 'sundae', chance: 0.1 }],
    flavor: 'Buried by the Bellwether Rotary Club, 1953. Washed down here in the flood of 1974. Was supposed to be opened in 2003. Nobody came. It is fine. It is fine.',
    defeat: '{user} closed its lid and decided it would be opened when it was ready.',
  },
  bonus_storm_acolyte: {
    name: 'Acolyte of the First Honk', art: 'pigeon',
    lv: 33, hp: 320, pp: 20, off: 70, def: 52, spd: 50, guts: 19, luck: 12,
    exp: 1280, coins: 66, bg: UG,
    moves: [
      { w: 3, name: 'Devout Peck', text: '{user} pecked {target} with great reverence!', kind: 'damage', power: 1.15, target: 'one' },
      { w: 2, name: 'Chant', text: '{user} chanted "HONK" in a pigeon voice. It was close enough. Everyone got a bit weird.', kind: 'status', status: 'weird', chance: 0.35, target: 'all' },
      { w: 1, name: 'Pass The Plate', text: '{user} passed the collection plate. {target} gave PP out of social pressure.', kind: 'ppdrain', power: 8, target: 'one' },
      { w: 1, name: 'Fellowship', text: '{user} cooed for fellowship. Everyone in robes felt stronger.', kind: 'buff', stat: 'off', amount: 1, target: 'allies' },
    ],
    drops: [{ item: 'bonus_storm_holybread', chance: 0.15 }, { item: 'birdseed', chance: 0.2 }],
    flavor: 'A pigeon of the Order of the First Honk. Wears a robe made from a coffee filter. Cannot honk. Tries every day. That is the faith.',
    defeat: '{user} bowed and returned to its pew, still trying to honk under its breath.',
  },
  bonus_storm_deacon: {
    name: 'Goose Deacon', art: DEACON_ART,
    lv: 34, hp: 380, pp: 20, off: 74, def: 58, spd: 42, guts: 20, luck: 10,
    exp: 1400, coins: 80, bg: UG,
    moves: [
      { w: 3, name: 'Liturgical Slap', text: '{user} delivered a wing slap in Latin to {target}!', kind: 'damage', power: 1.3, target: 'one' },
      { w: 2, name: 'Sermon', text: '{user} delivered a sermon on patience. It went long. Everyone dozed.', kind: 'status', status: 'dozing', chance: 0.35, target: 'all' },
      { w: 2, name: 'Lesser Honk', text: '{user} honked a Lesser Honk, a respectful copy of the First. Defense down!', kind: 'debuff', stat: 'def', amount: 1, target: 'all' },
      { w: 1, name: 'Tithe', text: '{user} passed the collection plate to itself, gave generously, and thanked itself warmly from the pulpit. HP restored!', kind: 'heal', power: 0.12, target: 'self' },
    ],
    drops: [{ item: 'feast', chance: 0.08 }, { item: 'lettuce', chance: 0.25 }],
    flavor: 'Ordained by the Order. Considers Grand Goose Gerald "a regrettable denomination."',
    defeat: '{user} said "go in peace" and honked at you anyway, out of habit.',
  },
  bonus_storm_worm: {
    name: 'Very Giant Earthworm', art: 'worm',
    lv: 34, hp: 420, pp: 0, off: 70, def: 58, spd: 26, guts: 20, luck: 8,
    exp: 1420, coins: 60, bg: UG,
    moves: [
      { w: 3, name: 'Ponderous Wiggle', text: '{user} wiggled into {target}. It took a while. It got there.', kind: 'damage', power: 1.35, target: 'one' },
      { w: 2, name: 'Aerate', text: '{user} aerated the whole floor. Everyone lost their footing. Speed down!', kind: 'debuff', stat: 'spd', amount: 1, target: 'all' },
      { w: 1, name: 'Regenerate', text: '{user} regenerated a section it had been meaning to work on.', kind: 'heal', power: 0.15, target: 'self' },
    ],
    drops: [{ item: 'trailmix', chance: 0.2 }, { item: 'feast', chance: 0.05 }],
    flavor: 'The Giant Earthworm\'s older sibling. Does not visit. Sends a card.',
    defeat: '{user} burrowed off to finish a tunnel it started during the Carter administration.',
  },
  bonus_storm_local1: {
    name: 'Union Pigeon, Local 1 (Ret.)', art: 'unionpigeon',
    lv: 35, hp: 400, pp: 10, off: 76, def: 60, spd: 52, guts: 21, luck: 12,
    exp: 1500, coins: 100, bg: UG,
    moves: [
      { w: 3, name: 'Old-School Peck', text: '{user} pecked {target} the way they did it in 1886!', kind: 'damage', power: 1.3, target: 'one' },
      { w: 2, name: 'Tell You About The Strike', text: '{user} told everyone about the Great Breadcrumb Strike. All of it. Everyone dozed off.', kind: 'status', status: 'dozing', chance: 0.4, target: 'all' },
      { w: 1, name: 'Pension', text: '{user} drew on its pension, negotiated in 1911 and payable entirely in breadcrumbs. HP restored!', kind: 'heal', power: 0.15, target: 'self' },
      { w: 1, name: 'Solidarity (Original)', text: '{user} cooed "Solidarity" the way it was meant to be cooed. Allies\' offense up!', kind: 'buff', stat: 'off', amount: 1, target: 'allies' },
    ],
    drops: [{ item: 'gourmet', chance: 0.15 }, { item: 'sports_socks', chance: 0.05 }],
    flavor: 'Charter member of Local 1, the very first pigeon union. Won the eight-hour day for pigeons. Pigeons work about forty minutes a day. It is still proud.',
    defeat: '{user} said "you kids have it easy" and left for its afternoon nap, which is contractually guaranteed.',
  },
  bonus_storm_ogoose: {
    name: 'The Original Goose', the: false, art: OGOOSE_ART,
    lv: 42, hp: 4800, pp: 0, off: 92, def: 74, spd: 48, guts: 30, luck: 16,
    exp: 14000, coins: 999,
    moves: [
      { w: 3, name: 'The Wing', text: '{user} unfolded The Wing, the one all other wings are based on, and applied it to {target}!', kind: 'damage', power: 1.6, target: 'one' },
      { w: 3, name: 'Primordial Honk', text: '{user} honked a honk older than the park. It landed on everyone.', kind: 'damage', power: 1.05, target: 'all', status: 'embarrassed', chance: 0.25 },
      { w: 2, name: 'Ancient Stare', text: '{user} stared at the party with eyes that have seen four ice ages. Everyone felt a little smaller. Defense down!', kind: 'debuff', stat: 'def', amount: 1, target: 'all' },
      { w: 2, name: 'Remember The Pond', text: '{user} remembered a pond that isn\'t there anymore. Everyone got homesick for it.', kind: 'status', status: 'homesick', chance: 0.35, target: 'all' },
      { w: 1, name: 'Preen (Geological)', text: '{user} preened for a geologically brief moment. HP restored.', kind: 'heal', power: 0.08, target: 'self' },
      { w: 1, name: 'Sit On It', text: '{user} sat down on the nest to think about whether you were worth this. Offense up!', kind: 'buff', stat: 'off', amount: 1, target: 'self' },
      { w: 1, name: 'Wait', text: '{user} waited. Geologically.', kind: 'nothing' },
    ],
    drops: [{ item: 'feast', chance: 1.0 }],
    pal: 'bonus_ogoose', befriend: 0.05,
    flavor: 'It honked before there was a park, before there was a town, before there was a word for "honk." Every goose since has been a slightly worse copy. Gerald is a copy of a copy of a copy, with a sash.',
    intro: 'The Original Goose rose out of the nest. It took a while. There was a lot of goose.',
    defeat: '{user} sat back down on the nest. It looked at you for a long time. It decided you were worthy.',
    boss: true, bg: 'boss', music: 'boss',
  },
});

register(ENCOUNTERS, {
  bonus_storm_drain:  { enemies: ['bonus_storm_ratking', 'bonus_storm_gator'], bg: UG },
  bonus_storm_pipes:  { enemies: ['bonus_storm_tendril', 'bonus_storm_glowworm'], bg: UG },
  bonus_storm_flood:  { enemies: ['bonus_storm_kite', 'bonus_storm_gator', 'bonus_storm_kite'], bg: UG, canRun: false },
  bonus_storm_audit:  { enemies: ['bonus_storm_auditor', 'bonus_storm_auditor'], bg: UG },
  bonus_storm_cult:   { enemies: ['bonus_storm_acolyte', 'bonus_storm_deacon', 'bonus_storm_acolyte'], bg: UG, canRun: false },
  bonus_storm_old:    { enemies: ['bonus_storm_capsule', 'bonus_storm_worm'], bg: UG },
  bonus_storm_local1: { enemies: ['bonus_storm_local1', 'bonus_storm_acolyte'], bg: UG },
  bonus_storm_ogoose: { enemies: ['bonus_storm_ogoose'], bg: 'boss', music: 'boss', boss: true, canRun: false },
});

register(PALS, {
  bonus_ogoose: {
    name: 'The Original Goose', art: OGOOSE_ART,
    desc: 'It honked before there was a park. It has agreed to follow a turtle around for a while, "to see how things turned out." So far it has said that things turned out "fine." From it, that is a parade.',
    assist: { name: 'The First Honk', text: '{pal} honked the First Honk, the one all other honks are copies of. Every enemy heard it in their bones!', kind: 'damage', power: 60, target: 'allEnemies' },
  },
});

// ============================================================== NPC looks
const CR = await import('../art/critters.js').catch(() => null);
const HAS_DUCK = !!CR?.CRITTER_IDS?.includes('duck');
// the Order's ducks: real duck art if it exists, otherwise they borrow the goose art (and are touchy about it)
const OLD_DUCK = HAS_DUCK ? { critter: 'duck' } : critter('goose', LOOKS.janitor);
const PIGEON = critter('pigeon', LOOKS.janitor);
const RAT = critter('rat', LOOKS.janitor);
const RACCOON = critter('raccoon', LOOKS.guard);
const INTERN = { skin: 'a', hair: '#a87a4a', hairStyle: 'wild', shirt: '#bcd4f0', pants: '#3a4258', accent: '#58a8e8', accentStyle: 'badge' };

// ============================================================== ENTRANCE (host map)
// The drain below the raccoons' drain. Host is the city's Drain Hall when it exists;
// otherwise the city map. The hook finds a free tile at load time so it never lands on
// a prop, wall, warp or NPC of the (concurrently written) host map.
// Picked once at load time: bonus.js loads after every region file (see content/index.js),
// so the city's drain maps already exist if they exist at all.
const HOST_PREF = ['city_drain', 'drain_hall', 'city_drainhall', 'drainhall', 'city_drain_hall'];
function pickHost() {
  const ids = Object.keys(MAPS).filter(id => !id.startsWith('bonus_'));
  return HOST_PREF.find(id => MAPS[id]) || ids.find(id => /drain/.test(id)) || (MAPS.city ? 'city' : null) || 'city';
}
const HOST = pickHost();
const hostId = () => HOST;

function blockedPx(m, px, py) {
  const tx = Math.floor(px / 16), ty = Math.floor(py / 16);
  if (!m.inb(tx, ty)) return true;
  const t = m.get(tx, ty);
  if ([T.VOID, T.WATER, T.DEEP, T.ROOTS].includes(t)) return true;
  return false;
}
function tileFree(m, tx, ty) {
  if (!m.inb(tx, ty) || tx < 1 || ty < 1 || tx >= m.w - 1 || ty >= m.h - 1) return false;
  const x0 = tx * 16, y0 = ty * 16;
  if (blockedPx(m, x0 + 8, y0 + 8)) return false;
  const hit = (x, y, w, h) => !(x + w <= x0 - 4 || x >= x0 + 20 || y + h <= y0 - 4 || y >= y0 + 20);
  for (const s of m.solids) if (hit(...s)) return false;
  for (const p of m.props) {
    const c = p.p?.col; if (c && p.solid !== false && hit(p.x + c[0], p.y + c[1], c[2], c[3])) return false;
    // keep clear of the prop's visual footprint too (don't sit inside a building)
    if (p.p && hit(p.x - 12, p.y - 20, 24, 20)) return false;
  }
  for (const w of m.warps) if (hit(w.x - 8, w.y - 8, w.w + 16, w.h + 16)) return false;
  for (const n of m.npcs) if (hit(n.x - 10, n.y - 14, 20, 16)) return false;
  for (const c of m.checks) if (hit(c.x, c.y, c.w, c.h)) return false;
  for (const t of m.triggers) if (hit(t.x, t.y, t.w, t.h)) return false;
  // need a walkable tile below to arrive on
  if (blockedPx(m, x0 + 8, y0 + 24)) return false;
  return true;
}
// coarse walkability of a tile (centre point vs. terrain, solids and prop collision)
function walkable(m, tx, ty) {
  if (!m.inb(tx, ty)) return false;
  const cx = tx * 16 + 8, cy = ty * 16 + 12;
  if (blockedPx(m, cx, cy)) return false;
  const inR = (x, y, w, h) => cx >= x && cx < x + w && cy >= y && cy < y + h;
  for (const s of m.solids) if (inR(...s)) return false;
  for (const p of m.props) { const c = p.p?.col; if (c && p.solid !== false && !p.when && inR(p.x + c[0], p.y + c[1], c[2], c[3])) return false; }
  return true;
}
// tiles reachable from the host's spawn points (so the grate never lands in a sealed pocket)
function reachable(m) {
  const seen = new Uint8Array(m.w * m.h), q = [];
  const starts = Object.values(m.spawnPoints || {});
  if (m.startPos) starts.push(m.startPos);
  for (const p of starts) { const tx = Math.floor(p.x / 16), ty = Math.floor(p.y / 16); if (walkable(m, tx, ty) && !seen[ty * m.w + tx]) { seen[ty * m.w + tx] = 1; q.push([tx, ty]); } }
  while (q.length) {
    const [x, y] = q.shift();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (!m.inb(nx, ny) || seen[ny * m.w + nx] || !walkable(m, nx, ny)) continue;
      seen[ny * m.w + nx] = 1; q.push([nx, ny]);
    }
  }
  return q.length === 0 && starts.length ? seen : null;
}
function findFree(m, px, py) {
  const R = reachable(m);
  const ok = (x, y) => !R || (R[y * m.w + x] && R[(y + 1) * m.w + x]);
  for (let r = 0; r < Math.max(m.w, m.h); r++)
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
      const x = px + dx, y = py + dy;
      if (tileFree(m, x, y) && tileFree(m, x, y + 1) && ok(x, y)) return [x, y];
    }
  return null;
}
const stormBlocked = function* (g) {
  yield g.say(null, 'A rusted grate, set into the floor of the drain. It is labeled "DRAIN." It is a drain in a drain.');
  yield g.say('Raccoon Clerk (Passing)', [
    'Ah. No. That drain is below our drain. It is not in our jurisdiction.',
    'It is not in anybody\'s jurisdiction. We sent an auditor down in 2022. We get postcards.',
    'Come back when you are stronger. Or have a permit. Or both. Mostly stronger.',
  ]);
  if (g.inParty('pip')) yield g.say('Pip', 'I could fit through there. I\'m not going to. But I want it on the record that I could.');
};
extendMap(HOST, m => {
  // off-path: search outward from the bottom-left corner area of the host map
  const spot = findFree(m, 4, m.h - 5);
  if (!spot) { console.warn('bonus_storm: no free tile on', HOST); return; }
  const [x, y] = spot;
  PA(m, ['manhole', 'grate'], x, y, { solid: false });
  const w = m.warp(x, y, 1, 1, 'bonus_storm_entry', 'fromAbove');
  w.when = s => s.flag('ch7.done');
  w.blocked = stormBlocked;
  m.spawn('fromStorm', x, y + 1, 'down');
  m.check(x, y, function* (g) {
    if (!g.flag('ch7.done')) { yield* stormBlocked(g); return; }
    if (done(g)) yield g.say(null, 'The grate to the drain below the drain. Faintly, from very far down, a honk. A polite one.');
    else yield g.say(null, 'The grate to the drain below the drain. The raccoon padlock has been removed. Someone has taped a note to it: "GOOD LUCK. — Accounts Receivable."');
  });
  bonusStormSpot = [HOST, x, y];
  drainHints(m, x, y);
});
export let bonusStormSpot = null;   // [mapId, x, y] once the host has been built (debug aid)

// ============================================================== DISCOVERABILITY (hints on other owners' maps)
// Everything is occupancy-scanned at build time: a hint only lands on a free, reachable tile,
// and only where blocking that tile leaves every other reachable tile reachable.
function reachFrom(m, block = -1) {
  const seen = new Uint8Array(m.w * m.h), q = [];
  const starts = Object.values(m.spawnPoints || {});
  if (m.startPos) starts.push(m.startPos);
  for (const p of starts) {
    const tx = Math.floor(p.x / 16), ty = Math.floor(p.y / 16), i = ty * m.w + tx;
    if (m.inb(tx, ty) && i !== block && !seen[i] && walkable(m, tx, ty)) { seen[i] = 1; q.push(i); }
  }
  for (let h = 0; h < q.length; h++) {
    const x = q[h] % m.w, y = (q[h] / m.w) | 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy, i = ny * m.w + nx;
      if (!m.inb(nx, ny) || seen[i] || i === block || !walkable(m, nx, ny)) continue;
      seen[i] = 1; q.push(i);
    }
  }
  return { seen, n: q.length };
}
// a free, reachable tile near (px,py), talkable from below, that cuts no path when occupied
function hintSpot(m, px, py, avoid = () => false, maxR = 12) {
  const base = reachFrom(m);
  if (!base.n) return null;
  for (let r = 0; r <= maxR; r++)
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
      const x = px + dx, y = py + dy, i = y * m.w + x;
      if (!m.inb(x, y + 1) || avoid(x, y) || !base.seen[i] || !base.seen[i + m.w] || !tileFree(m, x, y)) continue;
      if (reachFrom(m, i).n !== base.n - 1) continue;
      return [x, y];
    }
  return null;
}
// a wall tile sitting directly above reachable floor near (px,py), with nothing to examine on it yet
function wallSpot(m, px, py, maxR = 6) {
  const base = reachFrom(m);
  if (!base.n) return null;
  const over = (a, x0, y0, pad) => !(a.x + a.w <= x0 - pad || a.x >= x0 + 16 + pad || a.y + a.h <= y0 - pad || a.y >= y0 + 16 + pad);
  for (let r = 0; r <= maxR; r++)
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
      const x = px + dx, y = py + dy;
      if (!m.inb(x, y) || !m.inb(x, y + 1) || walkable(m, x, y) || !base.seen[(y + 1) * m.w + x]) continue;
      const x0 = x * 16, y0 = y * 16;
      if (m.checks.some(c => over(c, x0, y0, 0)) || m.warps.some(w => over(w, x0, y0, 16))) continue;
      return [x, y];
    }
  return null;
}
const ch7 = g => g.flag('ch7.done');

// The city's storm drain (the grate's host): a rumor rat and some council graffiti by the grate.
function drainHints(m, gx, gy) {
  const wall = wallSpot(m, gx, gy - 1, 6);
  if (wall) m.check(wall[0], wall[1], function* (g) {
    if (!ch7(g)) yield g.say(null, 'Graffiti, in neat raccoon claw: "WEST GRATE CLOSED UNTIL THE LUMEN BUSINESS IS SETTLED. — the Council." Under it, in pen: "what\'s down there". Under that, very small and very old: "HONK."');
    else yield g.say(null, 'Council graffiti: "WEST GRATE CLOSED UNTIL THE LUMEN BUSINESS IS SETTLED." Someone has crossed out CLOSED and written NOT OUR JURISDICTION. Under it, very small: "HONK." It looks bigger than it used to.');
  });
  const spot = hintSpot(m, gx + 2, gy + 1, (x, y) => Math.abs(x - gx) + Math.abs(y - gy) < 2, 6);
  if (!spot) return;
  m.npc('storm_hint_marrow', spot[0], spot[1], {
    ...RAT, dir: 'left',
    talk: function* (g) {
      if (done(g)) {
        yield g.say('Marrow', 'Gristle sent word up. Says you woke the Original. Says Mom can have her flashlight back, it\'s "brighter down there now." I don\'t know what that means. I\'m choosing to find it lovely.');
        return;
      }
      if (!ch7(g)) {
        yield g.say('Marrow', [
          'That grate goes to the drain below the drain. My cousin Gristle went down there to be a guide. Nobody hired him. He just started guiding, and nobody stopped him. That\'s how most jobs work, honestly.',
          'Raccoons won\'t open it till the Lumen business is settled. Say it isn\'t in their jurisdiction. They say that about everything they\'re scared of.',
        ]);
        return;
      }
      yield g.say('Marrow', [
        'Raccoons took the padlock off. Council says with the Lumen tower dealt with, nobody\'s left to object. So the drain below the drain is open for business. Its business is mostly being a drain.',
        'Gristle\'s down there. Tell him Mom wants her flashlight back. He knows the one.',
      ]);
    },
  });
}

// Drain Hall: a records clerk who will not stop being asked about the grate, plus the notice.
if (MAPS.city_drainhall) extendMap('city_drainhall', m => {
  const spot = hintSpot(m, 24, 4, () => false, 10);
  if (!spot) return;
  const [x, y] = spot;
  m.npc('storm_hint_clerk', x, y, {
    ...RACCOON, dir: 'down',
    talk: function* (g) {
      if (done(g)) {
        yield g.say('Deputy Clerk (Records)', 'You went under the grate. Phelps sent a postcard. It just says "THEY WOKE IT." Three words. Phelps has never used fewer than four hundred. We had it framed.');
        return;
      }
      if (!ch7(g)) {
        yield g.say('Deputy Clerk (Records)', [
          'Deputy Clerk, Records. I keep the records. Most of the records are about the grate.',
          'There\'s a grate in the west end of the storm drains that nobody is allowed to open. Not until the Lumen business is settled. Council vote, eleven to nothing. The fork abstained.',
          'What\'s under it is not in our jurisdiction. We know, because we sent an auditor down to check. He sends postcards. He sounds happy. That\'s the scary part.',
        ]);
        return;
      }
      yield g.say('Deputy Clerk (Records)', [
        'The grate in the west end of the storm drains? The Lumen tower has been dealt with. Close enough for the Council. So: go ahead. It\'s not in our jurisdiction.',
        'It isn\'t in anybody\'s jurisdiction. That\'s the whole problem with it. And, if I\'m honest, the whole appeal.',
        'If you see a raccoon named Phelps down there, tell him his parking spot has been reassigned. To the ceremonial spoon.',
      ]);
    },
  });
  const note = hintSpot(m, x + 1, y, (tx, ty) => Math.abs(tx - x) + Math.abs(ty - y) < 1, 3);
  if (!note) return;
  P(m, 'sign', note[0], note[1], {});
  m.check(note[0], note[1], function* (g) {
    if (!ch7(g)) yield g.say(null, '"NOTICE: The west grate of the storm drains is CLOSED by order of the Council, pending the Lumen business. Please do not ask the Records Clerk about the grate." Underneath, in the Records Clerk\'s handwriting: "please ask me about the grate"');
    else yield g.say(null, '"NOTICE (AMENDED): The west grate is OPEN. The Lumen tower has been dealt with. Close enough. What lies below the grate is not in our jurisdiction. Proceed with caution, or with snacks." Someone has drawn a tiny goose in the corner. Nobody will admit to it.');
  });
});

// The park: an old goose near the fountain who remembers the stories (after Ch7 only).
if (MAPS.park) extendMap('park', m => {
  const inR = (x, y, r) => x >= r[0] && y >= r[1] && x <= r[2] && y <= r[3];
  const keepOut = [[55, 14, 77, 34], [44, 13, 47, 17], [46, 9, 54, 16]];   // fountain ring + ranger (park owner's story areas)
  const avoid = (x, y) => keepOut.some(r => inR(x, y, r)) || m.get(x, y) === T.PATH || m.get(x, y + 1) === T.PATH;
  const spot = hintSpot(m, 52, 22, avoid, 8);
  if (!spot) return;
  m.npc('storm_hint_oldgoose', spot[0], spot[1], {
    ...critter('goose', LOOKS.janitor), dir: 'right',
    when: s => !!s.flags['ch7.done'],
    talk: function* (g) {
      if (done(g)) {
        yield g.say('Old Goose', [
          'You found it. The First Honk. I felt it come up through the fountain. Every goose in this park stood up straight at the same moment.',
          'Even Gerald. Especially Gerald. He has been telling everyone it was his idea.',
        ]);
        return;
      }
      yield g.say('Old Goose', [
        '...Hm? A turtle. Fine. Sit. My grandmother used to talk about the First Honk. The one all the other honks are copies of.',
        'She said it\'s still down there. Below the drains. Below the drains below the drains. She said every goose in this park is just quoting it.',
        'Somebody ought to go and look. Not me. I am at the age where "down" is a direction I take very seriously.',
      ]);
    },
  });
});

// ============================================================== MAP 1: ENTRY
defineMap('bonus_storm_entry', {
  name: 'Storm Drain, Level B', w: 34, h: 24, music: 'mystery', bg: UG, dark: 0.55, ground: T.VOID,
  build(m) {
    paint(m, [
      '##################################',
      '#BBBBBBBBB####BBBBBBBBBBBBBBBBBBB#',
      '#B.......B####B.......~~........B#',
      '#B.......B####B.......~~........B#',
      '#B.......BBBBBB.......~~........B#',
      '#B....................~~........B#',
      '#B....................~~........B#',
      '#B.......BBBBBB.......~~........B#',
      '#BBBBBBBBB####B.......~~........B#',
      '##############B.................B#',
      '##############B.................B#',
      '##############B.......~~........B#',
      '##############B.......~~........B#',
      '##############BBBBBBBBBBBBB..BBBB#',
      '###########################..#####',
      '###########################..#####',
      '#BBBBBBBBB##BBBBBBBBBBBBBBB..BBBB#',
      '#B.......B##B...................B#',
      '#B.......B##B..............~~...B#',
      '#B..............................B#',
      '#B..............................B#',
      '#B.......B##B..................B##',
      '#BBBBBBBBB##BBBBBBBBB..BBBBBBBBB##',
      '#####################..###########',
    ]);
    // ---- landing (arrival from the grate above)
    m.spawn('fromAbove', 5, 4, 'down');
    m.spawn('fromLocks', 21, 21, 'up');
    m.spawn('fromNest', 4, 5, 'right');
    m.start(5, 4, 'down');
    m.warp(5, 2, 1, 1, hostId(), 'fromStorm');
    m.check(5, 2, say(null, 'A ladder. It goes up to the drain you came from, which is itself under a street, which is itself under a sky. Everything is under something.'));
    m.phone(8, 3);
    m.bench(2, 7);
    lamp(m, 5, 4, 64, '#ffd890');
    sign(m, 3, 2, '"STORM DRAIN — LEVEL B." Underneath, smaller: "There is no Level A. Level A was a rumor started by Level B to seem humble."');
    thing(m, ['puddle'], 7, 7, 'A puddle with a single, perfect reflection of a light that isn\'t there. You decide not to think about it.', { prop: { size: 1.2 } });
    thing(m, ['pipes'], 7, 2, POSTCARD[1], { prop: { solid: false } });
    if (has('ladder_wall')) PA(m, ['ladder_wall'], 5, 2, { h: 3, manhole: true, solid: false });
    else { PA(m, ['ladder', 'manhole'], 5, 2, { solid: false }); PA(m, ['ladder'], 5, 1, { solid: false, dy: 2 }); }
    m.light(5, 2, 34, '#fff0c0');
    m.npc('storm_gristle', 6, 6, {
      ...RAT, dir: 'left', wander: 1,
      talk: function* (g) {
        if (done(g)) {
          yield g.say('Gristle', [
            'You woke it up. The Original. I heard. Whole drain heard. Pipes rang for an hour.',
            ogooseIsPal(g) ? 'And it\'s... following you. Up there. Into the daylight. Huh. Tell it Gristle says the bread\'s gone stale since it left. It\'ll know what I mean.'
              : 'Didn\'t follow you up, eh? It\'s a homebody. Two thousand years in one nest. You don\'t just pack that up.',
          ]);
          return;
        }
        if (!g.flag('bonus.storm.metGristle')) {
          g.set('bonus.storm.metGristle');
          yield g.say('Gristle', [
            'Whoa. Surface-dwellers. Haven\'t seen surface-dwellers since the raccoons sent that auditor. He\'s still down here. Still auditing.',
            'Name\'s Gristle. I\'m a rat. I\'m the guide. Certified by me. I set a very hard exam. I nearly failed.',
            'This is the drain below the storm drain. Below this is the Sluice Works, then the Elder Sump, then...',
            '...then the Nest. Where it sleeps. The Original Goose.',
          ]);
          if (geraldBeaten(g)) yield g.say('Gristle', 'You met Gerald up top? The sash guy? Yeah. Don\'t mention him downstairs. They\'re embarrassed about him. Like a cousin who sells knives at parties.');
          if (gooseIsPal(g)) yield g.say('Gristle', 'And you brought a goose. Bold. Keep it close. The cult down there gets very weird about geese. In a nice way. Mostly.');
          yield g.toast('★ ' + ('Explore the drain below the storm drain.'));
          return;
        }
        const tips = [
          'The Sluice Works has four wheels. Turn \'em wrong and the water comes back with friends. Old Harold left the order on a plaque somewhere. In the corner, west side. He wrote it down. He wasn\'t supposed to.',
          'Things get old down here. Old and big. I saw a glowworm with a PhD. Wouldn\'t stop explaining bioluminescence.',
          'The cult\'s harmless. Pigeons and ducks, mostly. They worship a honk. I\'ve heard worse ideas. I\'ve HAD worse ideas.',
          'Bench back there. It\'ll remember you. Phone over there. Use \'em. Everything below this point hits like rent.',
        ];
        yield g.say('Gristle', g.random(tips));
      },
    });

    // ---- the cistern (east)
    lamp(m, 18, 5, 60); lamp(m, 28, 10, 60);
    m.check(22, 12, say(null, 'The channel disappears down a grate. Everything here goes down. That\'s sort of the whole theme of the place.'), { w: 2 });
    sign(m, 16, 2, '"NOTICE: The City of Bellwether is not responsible for items lost in the storm drain." Below it, scratched in: "WE ARE THOUGH. — the Lost & Found"');
    look(m, 25, 2, 'Graffiti, very old: "THE FIRST HONK IS COMING." Under it, newer: "it\'s been coming since 1890, relax." Under that: "HONK."');
    m.present(30, 2, 'energy', 'bonus.storm.p1');
    m.npc('storm_auditor', 28, 6, {
      ...RACCOON, dir: 'left',
      talk: function* (g) {
        if (done(g)) {
          yield g.say('Deep Auditor Phelps', 'You assessed the Original Goose? Unbelievable. What did you value it at? ...Priceless? You can\'t put "priceless" on a form. I\'ve tried. They send it back. I tried it on a 27B/6 once. It came back stamped \'CUTE.\'');
          return;
        }
        yield g.say('Deep Auditor Phelps', [
          'Phelps. Raccoon Municipal Government, Department of Assessments, Sub-Basement Division. I am the Sub-Basement Division.',
          'I was sent down here four years ago to assess this drain for property taxes. Assessment status: ongoing.',
          'Problem is, every time I finish measuring a room, I find another room under it. I have assessed eleven rooms. There are, by my estimate, "more."',
        ]);
        if (g.flag('ch4.done')) yield g.say('Deep Auditor Phelps', 'Mayor Trashley still in office? ...Of course he is. Tell him the Sub-Basement Division sends its regards and its overtime request. He\'ll know which one.');
        const r = yield g.ask('Deep Auditor Phelps', 'Anyway. Would you like a pre-audit? It\'s a battle. It\'s always a battle with me.', ['Get audited', 'No thanks']);
        if (r === 0) {
          const res = yield g.battle('bonus_storm_audit');
          if (res === 'win') yield g.say('Deep Auditor Phelps', 'Clean books. Disgustingly clean. I\'ll have to find something else to do with my afternoon. Like measure that wall again.');
        } else yield g.say('Deep Auditor Phelps', 'Suit yourself. The audit will find you. Audits always do.');
      },
    });

    // ---- lower hall + west alcove
    lamp(m, 20, 19, 64); lamp(m, 5, 19, 52, '#ffd890');
    m.check(5, 16, function* (g) {
      g.set('bonus.storm.readPlaque');
      yield g.say(null, [
        'A brass plaque, green with age. "SLUICE SEQUENCE. By Order of the City Engineer, 1931. MEMORIZE. DO NOT WRITE DOWN."',
        '"Turn the wheels in the order of a goose\'s life."',
        'Scratched underneath, in a different hand: "egg, feather, bread, moon. sorry. I have a bad memory. — Harold"',
      ]);
    });
    m.present(3, 17, 'gourmet', 'bonus.storm.p2');
    look(m, 8, 20, 'A pile of 31 tennis balls, all of them flat, all of them arranged by size. Someone down here is very lonely and very organized.');
    sign(m, 19, 21, '"SLUICE WORKS ↓"  "CITY ENGINEER\'S OFFICE ↓ (CLOSED 1931)"  "NEST ↓ (DO NOT)"');
    m.npc('storm_intern', 25, 17, {
      look: INTERN, dir: 'down', wander: 2,
      talk: function* (g) {
        if (done(g)) { yield g.say('Kyle (Unpaid Intern)', 'Did you hear that honk? That was... spiritual. I think I quit. Can you quit something that doesn\'t pay you? I\'m going to quit anyway. Feels great.'); return; }
        yield g.say('Kyle (Unpaid Intern)', [
          'Oh thank goodness. People. Is this the break room? Dale said the break room was "down the hall and then down."',
          'I\'ve been going down for three weeks. Dale called it a \'synergy descent.\' I\'m pretty sure this is not the break room.',
          g.flag('ch7.done') ? 'Wait — you got past Dale? Nobody gets past Dale. ...Does that mean I don\'t have to fill out my timesheet? I\'ve been filling it out down here. In the dark. With a crayon.'
            : 'Please don\'t tell Dale I\'m behind on my timesheet. I don\'t know what to put. Is "descending" billable? Dale would say descending is a mindset.',
        ]);
      },
    });

    // ---- dressing: walls, junk, critters, things to poke at
    northWall(m, 1, 1, 9); northWall(m, 14, 1, 19);
    northWall(m, 1, 16, 9); northWall(m, 12, 16, 15); northWall(m, 29, 16, 4);
    // landing
    thing(m, ['bucket'], 8, 7, 'A bucket catching a drip. It is seven-eighths full. It has been seven-eighths full since 1988. The drip is being very considerate.');
    thing(m, ['mitten'], 3, 5, 'A single red mitten, drying on a pipe that is not warm. It has been "drying" for eleven winters. It is in no hurry.', { prop: { color: '#d83a50' } });
    deco(m, [[['trash'], 4, 7, { seed: 3 }], [['pebbles'], 2, 4, { seed: 2 }]]);
    // corridor: roots coming through the brick
    PA(m, ['root'], 10, 4, { w: 3, seed: 4, solid: false, dx: -8 });
    look(m, 12, 4, 'Roots have pushed right through the brickwork here. They are warm, like a hand that has been holding something for a long time. The Heartroot reaches a long way.');
    look(m, 9, 7, 'Someone has chalked an arrow on the wall pointing back the way you came, labeled "UP (BORING)."');
    // cistern
    thing(m, ['desk'], 30, 4, 'Phelps\'s desk. In-tray: four years of forms. Out-tray: one form, labeled "OUT." A mug that says WORLD\'S MOST THOROUGH AUDITOR. He bought it himself. It was itemized.');
    deco(m, [[['chair'], 29, 5], [['papers'], 27, 4, { seed: 5 }], [['papers'], 26, 8, { seed: 9 }], [['puddle'], 17, 8, { size: 0.9 }], [['puddle'], 26, 11, { size: 1.3 }],
      [['barrel'], 31, 8], [['crate'], 31, 10, { stack: 2 }], [['crate'], 30, 11], [['leaves'], 16, 11, { seed: 7, color: '#8a6a3a' }]]);
    thing(m, ['lostpile'], 19, 12, 'A heap of things the rain brought down: an umbrella, one roller skate, eleven tennis balls, an unsent love letter that rhymes "heart" with "start" four times, and a 1991 parking ticket. Phelps has flagged the ticket.', { prop: { variant: 1 } });
    look(m, 31, 1, 'A tally chart on the wall headed "ROOMS ASSESSED." There are eleven marks. Underneath: "ROOMS REMAINING: ?" The question mark has been traced over many, many times.');
    critterNpc(m, 'storm_frog1', 'frog', 21, 11, [
      'A frog sits at the edge of the channel. It came down here on purpose. You can tell. It has the posture of a frog who made a choice.',
      'The frog looks at you. It does not ribbit. Down here, it has decided, ribbiting is for the surface.',
    ]);
    critterNpc(m, 'storm_goldfish', 'goldfish', 22, 5, [
      'A goldfish in the channel. Flushed in 2009. It has grown to roughly the size of a loaf of bread. It looks at you like you owe it an apology. Somebody does.',
      'The goldfish swims a slow, judgmental lap. It has had seventeen years to think about the toilet. It has conclusions.',
    ]);
    critterNpc(m, 'storm_mouse1', 'mouse', 31, 9, 'A mouse is asleep on top of the barrels, curled around a single cheerio like it is a dragon\'s hoard.');
    // lower hall + alcove
    thing(m, ['crate'], 23, 17, 'Kyle\'s workstation: a crate, a flashlight, and a timesheet filled out in crayon. Under "Supervisor Signature" he has drawn a very sad Dale.');
    deco(m, [[['leafpile'], 17, 11, { seed: 4, color: '#8a6a3a' }], [['puddle'], 16, 18, { size: 1.3 }], [['trash'], 15, 17, { seed: 2 }], [['leafpile'], 20, 21, { seed: 6, color: '#7a6a4a' }]]);
    deco(m, [[['papers'], 24, 18, { seed: 12 }], [['chair'], 22, 18], [['trash'], 15, 20, { seed: 8 }], [['puddle'], 29, 20, { size: 1.1 }],
      [['pebbles'], 7, 21, { seed: 4 }], [['crate'], 7, 17], [['leaves'], 18, 18, { seed: 3, color: '#7a6a4a' }], [['barrel'], 31, 17]]);
    PA(m, ['pebbles'], 8, 20, { seed: 9 });
    // lower hall, east end (a dead-end nook: dressed along the edges, middle rows left open)
    thing(m, ['pipes'], 28, 17, 'A pipe with a brass plate: "OVERFLOW — TO LEVEL A." There is no Level A. The pipe goes somewhere anyway. It does not want to talk about it.', { prop: { solid: false } });
    thing(m, ['toolbox'], 31, 20, 'A toolbox stenciled CITY ENGINEER\'S OFFICE. Inside: a wrench, a pencil stub, and a 1931 union card for "Lou." Lou\'s listed hobbies: "pipes." Some people just know.');
    thing(m, ['lostpile'], 26, 21, 'A heap of single gloves, single socks and single mittens. Down here everything arrives alone, and then, slowly, finds the others. It is honestly very moving, for a pile.', { prop: { variant: 4 } });
    deco(m, [[['bucket'], 30, 18], [['pebbles'], 24, 21, { seed: 7 }], [['glowshroom'], 29, 21, { variant: 2 }], [['papers'], 30, 20, { seed: 16 }]]);
    look(m, 31, 10, 'Crates stamped "PROPERTY OF LEVEL A — DO NOT OPEN." Phelps has opened them. They contain smaller crates, also stamped "LEVEL A." He has stopped opening crates.');
    critterNpc(m, 'storm_novice', 'pigeon', 4, 20, function* (g) {
      if (done(g)) { yield g.say('Novice Gil', 'Zzz... (He mumbles in his sleep: "...it woke... and I was on BREAK...")'); return; }
      yield g.say(null, 'A pigeon, fast asleep, wearing a tiny robe made from a coffee filter. A novice of the Order of the First Honk, on a break. A long break. The robe has a name tag: "GIL. NOVICE. DO NOT WAKE (MEDITATING)."');
    }, { dir: 'right' });
    critterNpc(m, 'storm_bat', 'bat', 16, 17, 'A bat, hanging upside-down from the floor, which it has decided is the ceiling. Nobody has corrected it. Nobody wants to be the one.');
    critterNpc(m, 'storm_snail', 'snail', 30, 21, 'A snail, heading for the Sluice Works. It set out in 2019. By snail standards it is making excellent time and would like you to stop looking at it.', { dir: 'left' });
    look(m, 13, 21, 'A storm grate in the floor. Through it, far below, you can hear water... and very faintly, something that might be chanting. It might also be pipes. Pipes don\'t usually harmonize.');

    // ---- exit to the Sluice Works
    m.warp(21, 23, 2, 1, 'bonus_storm_locks', 'fromEntry');

    // ---- wandering trouble
    m.spawns([{ x: 15, y: 2, w: 7, h: 11 }, { x: 24, y: 3, w: 8, h: 9 }], [['bonus_storm_ratking', 3], ['bonus_storm_gator', 3], ['bonus_storm_glowworm', 1]], 4);
    m.spawns([{ x: 13, y: 17, w: 18, h: 4 }], [['bonus_storm_gator', 2], ['bonus_storm_tendril', 2], ['bonus_storm_kite', 1]], 3);

    m.onEnter(function* (g) {
      if (!g.flag('bonus.storm.entered')) {
        g.set('bonus.storm.entered');
        yield g.wait(0.3);
        yield g.say(null, 'The drain below the storm drain. It is quieter than the drain above. It is the kind of quiet that has been waiting for someone to say something.');
        if (g.inParty('quack')) yield g.say('Quack', '...It smells like the pond. From when I was an egg.');
        yield g.toast('★ ' + ('Explore the drain below the storm drain.'));
      }
    });
  },
});

// ============================================================== MAP 2: THE SLUICE WORKS (valve puzzle)
const ORDER = ['egg', 'feather', 'bread', 'moon'];
const WHEEL_TEXT = {
  egg: 'Stamped into the iron: EGG. Underneath, smaller: "Where it starts."',
  feather: 'Stamped into the iron: FEATHER. Underneath, smaller: "What it grows."',
  bread: 'Stamped into the iron: BREAD. Underneath, smaller: "What it is given."',
  moon: 'Stamped into the iron: MOON. Underneath, smaller: "What it honks at, when it is old."',
};
const VALVE_COLOR = { egg: '#e8d8b0', feather: '#8ab8e8', bread: '#d89a48', moon: '#a8acc8' };
function valve(m, x, y, key) {
  PS(m, ['valve', 'hydrant'], x, y, { color: VALVE_COLOR[key] });
  m.check(x, y, function* (g) {
    if (g.flag('bonus.storm.locksOpen')) {
      yield g.say(null, `The ${key.toUpperCase()} wheel is turned all the way. It seems proud of itself, as far as a wheel can.`);
      return;
    }
    const step = +(g.flag('bonus.storm.valve') || 0);
    yield g.say(null, `A big iron valve wheel. ${WHEEL_TEXT[key]}`);
    if (ORDER.indexOf(key) < step) { yield g.say(null, 'It\'s already been turned. It won\'t go any further. It has made its decision.'); return; }
    const r = yield g.ask('Turn the wheel?', ['Turn it', 'Leave it']);
    if (r !== 0) return;
    if (ORDER[step] === key) {
      g.set('bonus.storm.valve', step + 1);
      yield g.shake(0.3, 2);
      g.sfx('blip', 0.7);
      const msgs = [
        'CLUNK. Somewhere, a pipe changes its mind about something.',
        'CLUNK. The water in the channels drops an inch. A fish you did not know was there looks betrayed.',
        'CLUNK. Far above, every fountain in Bellwether hiccups at the same moment. A tourist gets it on video. Nobody believes them.',
      ];
      if (step + 1 < 4) { yield g.say(null, msgs[step]); return; }
      g.set('bonus.storm.locksOpen');
      yield g.shake(1.0, 3);
      yield g.say(null, [
        'CLUNK. Then a long, deep, satisfied GLUUUUUG from every pipe at once.',
        'To the south, the floodgate grinds open. Behind it, stairs. Very old stairs.',
      ]);
      yield g.toast('★ ' + ('The floodgate is open. Go down to the Elder Sump.'));
    } else {
      g.set('bonus.storm.valve', 0);
      yield g.flash('#8ac8ff');
      yield g.shake(0.6, 3);
      yield g.say(null, [
        'The wheel turns... and the pipes cough. GLORP.',
        'Every wheel in the room spins back to SHUT, and the water comes back in all at once. It brought friends.',
      ]);
      yield g.battle('bonus_storm_flood');
      yield g.say(null, 'The water settles. All four wheels are back where they started. The sluice is very patient. It is also petty.');
    }
  });
}

defineMap('bonus_storm_locks', {
  name: 'The Sluice Works', w: 36, h: 26, music: 'mystery', bg: UG, dark: 0.5, ground: T.VOID,
  build(m) {
    const quad = '#B...............~~...............B#';
    const land = '#B................................B#';
    const chan = '#B~~~~~~..~~~~~~~~~~~~~~~~..~~~~~~B#';
    paint(m, [
      '#################..#################',
      '#BBBBBBBBBBBBBBBB..BBBBBBBBBBBBBBBB#',
      land, land,
      quad, quad, quad, quad, quad, quad, quad,
      chan, chan,
      quad, quad, quad, quad, quad, quad, quad, quad, quad,
      land, land,
      '#BBBBBBBBBBBBBBBB..BBBBBBBBBBBBBBBB#',
      '#################..#################',
    ]);
    // texture: mud and pillars
    deco(m, [[['puddle'], 5, 8, { size: 1.5 }], [['leafpile'], 28, 16, { seed: 3, color: '#7a6a4a' }], [['trash'], 11, 20, { seed: 9 }]]);
    for (const [x, y] of [[12, 6], [23, 6], [12, 16], [23, 16]]) { m.rect(T.BRICK, x, y, 2, 2); m.solid(x, y, 2, 2); northWall(m, x, y + 1, 2); }
    // sandbags along the banks of the cross channel (bridges left clear)
    for (const x of [3, 13, 21, 31]) { PA(m, ['sandbags'], x, 10, {}); PA(m, ['sandbags'], x, 13, {}); }
    // bridges are planks over water: keep them plaza so they read as walkways
    m.rect(T.PLAZA, 8, 11, 2, 2); m.rect(T.PLAZA, 26, 11, 2, 2);

    m.spawn('fromEntry', 17, 2, 'down');
    m.spawn('fromDeep', 17, 23, 'up');
    m.start(17, 2, 'down');
    m.warp(17, 0, 2, 1, 'bonus_storm_entry', 'fromLocks');

    // lights over each wheel and the landings
    lamp(m, 17, 2, 64, '#ffd890'); lamp(m, 17, 22, 64, '#ffd890');
    lamp(m, 30, 5, 48); lamp(m, 4, 19, 48); lamp(m, 30, 19, 48); lamp(m, 4, 5, 48);

    // the four wheels: EGG (NE), FEATHER (SW), BREAD (SE), MOON (NW)
    valve(m, 30, 5, 'egg');
    valve(m, 4, 19, 'feather');
    valve(m, 30, 19, 'bread');
    valve(m, 4, 5, 'moon');

    // pressure gauge at the top landing
    PA(m, ['pipes', 'labmachine'], 14, 2, { solid: false });
    m.check(14, 2, function* (g) {
      if (g.flag('bonus.storm.locksOpen')) { yield g.say(null, 'The pressure gauge reads: "DONE." Someone painted that on in 1931. It has been waiting a long time to be right.'); return; }
      const n = +(g.flag('bonus.storm.valve') || 0);
      const bar = '■'.repeat(n) + '□'.repeat(4 - n);
      yield g.say(null, `A pressure gauge. SLUICE SEQUENCE: ${bar}. The needle quivers, like it is waiting to be told it did a good job.`);
    });
    sign(m, 20, 2, '"THE SLUICE WORKS. Est. 1931. Four wheels. One order. Do not improvise." Under it: "Harold improvised. We don\'t talk about Harold."');

    // floodgate to the south (closed until the sequence is done)
    gate(m, 'chain', 17, 24, 2, s => !s.flag('bonus.storm.locksOpen'));
    m.check(17, 23, function* (g) {
      if (g.flag('bonus.storm.locksOpen')) return;
      yield g.say(null, 'A floodgate, chained shut. A tag on the chain reads: "OPENS WHEN THE SEQUENCE IS RIGHT. IF THE SEQUENCE IS WRONG, YOU WILL KNOW."');
    }, { w: 2 });
    const down = m.warp(17, 25, 2, 1, 'bonus_storm_deep', 'fromLocks');
    down.when = s => s.flag('bonus.storm.locksOpen');
    down.blocked = say(null, 'The floodgate is shut.');

    // treasure
    m.present(2, 2, 'sundae', 'bonus.storm.p3');
    m.present(33, 23, 'lucky_dice', 'bonus.storm.p4');

    // Brother Wendell: a pilgrim pigeon who hints at the order
    m.npc('storm_wendell', 20, 3, {
      ...PIGEON, dir: 'down',
      talk: function* (g) {
        if (done(g)) { yield g.say('Brother Wendell', 'You have seen It. I can tell. You have the look. The look of someone who has been honked at by history.'); return; }
        if (g.flag('bonus.storm.locksOpen')) { yield g.say('Brother Wendell', 'The gate is open! Thirty-one years I have been on this pilgrimage. Thirty-one years, waiting for someone to turn the wheels right. I am forty-one. Pigeons usually live to six. Faith is a powerful thing.'); return; }
        yield g.say('Brother Wendell', [
          'Peace, travelers. I am Brother Wendell, of the Order of the First Honk. I am on a pilgrimage to the Elder Sump.',
          'I have been standing here thirty-one years. The gate is shut. I cannot turn the wheels. I have no hands. It is a pilgrimage of mostly waiting.',
        ]);
        const r = yield g.ask('Brother Wendell', 'Shall I recite the Life of the Goose? It may help with the wheels. It helps with most things.', ['Please', 'No, thank you']);
        if (r === 0) yield g.say('Brother Wendell', [
          'First, the Egg. Where everything starts.',
          'Then the Feather, which is grown, slowly, without anyone noticing.',
          'Then the Bread, which is given by others. Remember: the bread is always given. A goose who takes bread is a swan.',
          'Then the Moon. When the goose is old, it honks at the moon. The moon has never once honked back. The goose honks anyway. That is the whole lesson.',
        ]);
        else yield g.say('Brother Wendell', 'Of course. I will keep waiting. People tell me I\'m a natural.');
      },
    });
    // a raccoon trying to bill the water
    m.npc('storm_meter', 27, 22, {
      ...RACCOON, dir: 'left', wander: 2,
      talk: function* (g) {
        if (g.flag('bonus.storm.locksOpen')) yield g.say('Junior Assessor Bertram', 'You opened the sluice?? Do you know how much water that is? I have to bill someone for all of it. I am going to bill the moon. The moon never pays.');
        else yield g.say('Junior Assessor Bertram', [
          'I\'m metering the water. Every gallon that goes through here, the Raccoon Municipal Government is owed a gallon.',
          'Nobody has paid. Not one gallon. I am owed, personally, four hundred thousand gallons. Where would I even keep them.',
        ]);
      },
    });

    // ---- dressing
    northWall(m, 1, 1, 16); northWall(m, 19, 1, 16);
    thing(m, ['pipes'], 27, 2, POSTCARD[2]);
    look(m, 9, 1, 'A row of brass hooks. Each has a name tag: HAROLD, MARGE, TEDDY, LOU. Only Harold\'s hook has a coat. It is 1931\'s idea of a raincoat. It is mostly hope.');
    // NW: Harold's corner
    thing(m, ['chair'], 2, 9, 'A folding chair labeled HAROLD. On the seat, a cushion embroidered: "EGG FEATHER BREAD MOON."');
    thing(m, ['cooler'], 9, 4, 'Harold\'s lunch cooler. Inside: a sandwich so old it has become a historical sandwich. A note: "H — remember the order! Love, M."');
    deco(m, [[['barrel'], 15, 4], [['crate'], 15, 9, { stack: 2 }], [['puddle'], 8, 8, { size: 1.1 }], [['pebbles'], 3, 4, { seed: 6 }], [['papers'], 10, 9, { seed: 2 }]]);
    // NE: the control panel
    thing(m, ['labmachine'], 27, 9, 'A control panel from 1931. Every button says "NO." One small button, in the corner, says "maybe." You leave it alone. Some things are better as a maybe.');
    deco(m, [[['bucket'], 33, 4], [['papers'], 31, 8, { seed: 4 }], [['barrel'], 20, 9, { color: '#7a8aa0' }], [['puddle'], 21, 5], [['trash'], 32, 10, { seed: 5 }]]);
    look(m, 34, 8, 'A water-level mark painted on the wall: "FLOOD OF 1974 — HERE." Above it, much higher: "FLOOD OF 1931 — HERE (HAROLD)."');
    // channels: residents
    critterNpc(m, 'storm_floatduck', 'duck_swim', 6, 12, 'A duck floating in the channel with its eyes closed. A member of the Order, on a float-retreat. A small sign bobs next to it: "PLEASE DO NOT DISTURB THE FLOAT-RETREAT." You have disturbed the float-retreat.');
    critterNpc(m, 'storm_koi', 'koi', 17, 15, [
      'A koi. Very large, very orange, very unbothered. It used to live in the mall fountain. It left. It does not want to talk about the mall.',
      'The koi turns slowly, presenting its good side. All of its sides are its good side. It knows.',
    ]);
    // SW: storage
    deco(m, [[['crate'], 2, 14], [['crate'], 3, 14, { stack: 2 }], [['puddle'], 7, 16, { size: 1.2 }], [['trash'], 9, 21, { seed: 11 }], [['leaves'], 14, 21, { seed: 2, color: '#6a5a3a' }], [['barrel'], 15, 14]]);
    critterNpc(m, 'storm_mouse2', 'mouse', 5, 14, 'A mouse, carefully stacking cheerios into a little tower. It has reached eleven. It looks at you as if to say: do not breathe.');
    look(m, 1, 20, 'Scratched into the brick: "FEATHER IS THE SECOND ONE. NOT THE FIRST. — someone who found out the wet way."');
    // SE: the billing office
    thing(m, ['desk'], 25, 21, 'Junior Assessor Bertram\'s billing desk. A stack of invoices, all addressed to "THE WATER." All returned: "NO SUCH RECIPIENT." The top invoice: \'BELLWETHER GALLERIA — FOUNTAIN — RUNS FOR NOBODY — 11TH NOTICE.\'');
    deco(m, [[['papers'], 23, 22, { seed: 14 }], [['crate'], 33, 14], [['barrel'], 20, 14], [['puddle'], 31, 16], [['pebbles'], 21, 19, { seed: 8 }]]);
    critterNpc(m, 'storm_possum', 'possum', 21, 20, 'A possum, playing dead. It has been playing dead for so long it has started taking notes on its own performance. The notes say "more limp."', { dir: 'left' });
    // bottom landing
    deco(m, [[['sandbags'], 14, 23, { solid: false }], [['sandbags'], 21, 23, { solid: false }]]);
    // west landing: the shift clock and a lay member of indeterminate status
    thing(m, ['pipes'], 9, 23, 'A punch clock bolted to a pipe. Four time cards: HAROLD, MARGE, TEDDY, LOU. Three are punched OUT, 1931. Harold\'s card says "BACK IN 5." The clock has been very understanding about it.', { prop: { solid: false } });
    critterNpc(m, 'storm_rubberduck', 'rubberduck', 6, 23, 'A rubber duck, wedged against the wall. It washed down from a bathtub in 1986. The Order of the First Honk has spent forty years debating whether it counts as a member. It has never once disagreed with anyone, which makes it their best member.', { dir: 'right' });
    deco(m, [[['crate'], 2, 22], [['pebbles'], 12, 23, { seed: 3 }]]);
    // east bank: the sluice inspector, and Bertram's overflow filing
    critterNpc(m, 'storm_beaver', 'beaver', 32, 7, [
      'A beaver in a tiny hard hat, inspecting the sluice with a clipboard. Every note on the clipboard says "could be a dam." It has filled eleven clipboards.',
      'The beaver taps a valve wheel, sucks its teeth, and writes "could be a dam." It is not a dam. It is never a dam. It lives in hope.',
    ], { dir: 'left' });
    thing(m, ['filing_cabinet', 'shelf'], 27, 21, 'Bertram\'s filing cabinet. Three drawers: PAID, UNPAID, and THE MOON. PAID is empty. UNPAID is full. THE MOON is somehow fuller.');
    deco(m, [[['papers'], 30, 22, { seed: 19 }], [['bucket'], 33, 17], [['barrel'], 33, 21]]);

    m.spawns([{ x: 2, y: 4, w: 14, h: 6 }, { x: 19, y: 4, w: 14, h: 6 }], [['bonus_storm_tendril', 3], ['bonus_storm_kite', 2], ['bonus_storm_glowworm', 2]], 4);
    m.spawns([{ x: 2, y: 13, w: 14, h: 8 }, { x: 19, y: 13, w: 14, h: 8 }], [['bonus_storm_capsule', 2], ['bonus_storm_auditor', 2], ['bonus_storm_kite', 2]], 4);

    m.onEnter(function* (g) {
      if (!g.flag('bonus.storm.sawLocks')) {
        g.set('bonus.storm.sawLocks');
        yield g.say(null, 'Four huge valve wheels, one in each corner of the room. Water channels cut it into quarters. To the south, a floodgate, chained shut.');
        if (!g.flag('bonus.storm.readPlaque')) yield g.toast('★ ' + ('Figure out the order to turn the four valve wheels.'));
        else yield g.toast('★ ' + ('Turn the wheels in Harold\'s order: egg, feather, bread, moon.'));
      }
    });
  },
});

// ============================================================== MAP 3: THE ELDER SUMP (the Order of the First Honk)
const CATECHISM = [
  { q: 'First question. What was here before the park?', opts: ['A lake', 'The Honk', 'A parking lot', 'Steven'], a: 1,
    wrongLine: { 0: 'A lake! Ha. The lake came after. The lake was a response.', 2: 'A parking lot came AFTER the park. Twice. Then it was a park again. It\'s complicated.', 3: 'Steven is an acorn. Steven is very young. Steven was not here before the park.' } },
  { q: 'Second question. What did the First Honk honk at?', opts: ['The moon', 'A man named Gerald', 'Everything', 'Bread'], a: 2,
    wrongLine: { 0: 'The moon is for LATER. Weren\'t you listening to Brother Wendell?', 1: 'We do not say that name in the Sump.', 3: 'Bread is GIVEN, not honked at. Blasphemy. Mild blasphemy.' } },
  { q: 'Third question. Why did the First Honk go below?', opts: ['It was banished', 'To keep the root company', 'Better parking', 'It lost a bet with a swan'], a: 1,
    wrongLine: { 0: 'Nobody banishes the First Honk. Nobody has the paperwork for it.', 2: 'There is no parking down here. Look around you.', 3: 'The swan bet is a myth. The swan started it. Swans start everything.' } },
];
function* catechism(g) {
  yield g.say('Elder Brother Coo', [
    'You wish to enter the Nest. To see It. Many have wished. Most were pigeons who got lost looking for a sandwich.',
    'Before the Stones of Waiting are moved, you must answer the Catechism. Three questions. The answers are written on the walls. They have always been written on the walls. Nobody ever reads the walls.',
  ]);
  for (const c of CATECHISM) {
    const r = yield g.ask('Elder Brother Coo', c.q, c.opts);
    if (r !== c.a) {
      yield g.say('Elder Brother Coo', c.wrongLine[r] || 'No.');
      yield g.say('Elder Brother Coo', 'The Order will now gently correct you. Gently. Mostly gently.');
      const res = yield g.battle('bonus_storm_cult');
      yield g.say('Elder Brother Coo', 'Go. Read the walls. Come back. We have all the time in the world. Literally. We have checked.');
      return false;
    }
    yield g.say('Elder Brother Coo', g.random(['Correct.', 'Correct. A sister in the back just fainted.', 'Correct. The walls are pleased.']));
  }
  return true;
}

defineMap('bonus_storm_deep', {
  name: 'The Elder Sump', w: 36, h: 30, music: 'underground', bg: UG, dark: 0.6, ground: T.VOID,
  build(m) {
    const cav = '#Rcccccccccccccccccccccccccccccccc' + 'R#';
    const corr = '################RbbR################';
    paint(m, [
      '#################..#################',
      '###########RRRRRR..RRRRRR###########',
      '###########Rbbbbbbbbbbbb' + 'R###########',
      '###########Rbbbbbbbbbbbb' + 'R###########',
      '###########Rbbbbbbbbbbbb' + 'R###########',
      '###########Rbbbbbbbbbbbb' + 'R###########',
      '###########Rbbbbbbbbbbbb' + 'R###########',
      '###########RRRRRRbbRRRRRR###########',
      '###########RRRRRRccRRRRRR###########',
      '#RRRRRRRRRRRRRRRRccRRRRRRRRRRRRRRRR#',
      cav, cav, cav, cav, cav, cav, cav, cav, cav, cav, cav, cav,
      '#RRRRRRRRRRRRRRRRccRRRRRRRRRRRRRRRR#',
      corr, corr, corr, corr, corr, corr,
      '#################..#################',
    ].map(r => r.length > 36 ? r.slice(0, 36) : r));
    // the cavern: a glowing pool, a still pond, the shrine dais
    m.ellipse(T.GLOW, 8, 16, 4, 3);
    m.ellipse(T.WATER, 28, 17, 4, 2.6);
    m.rect(T.BRICK, 13, 11, 10, 4);       // dais
    PA(m, ['shelf'], 3, 20, { w: 3, dx: -8, color: '#8a6a4a' });
    m.rect(T.CAVE, 17, 8, 2, 1);
    m.light(17, 4, 64, '#ffd890'); m.light(17, 12, 80, '#ffe0a0'); m.light(8, 16, 70, '#80f0d0');
    m.light(28, 15, 50, '#a8d8ff'); m.light(17, 24, 48, '#ffd890'); m.light(4, 11, 44, '#ffd890'); m.light(31, 11, 44, '#ffd890');

    m.spawn('fromLocks', 17, 3, 'down');
    m.spawn('fromNest', 17, 27, 'up');
    m.spawn('pew', 20, 4, 'down');
    m.start(17, 3, 'down');
    m.warp(17, 0, 2, 1, 'bonus_storm_locks', 'fromDeep');

    // ---- entry hall: the Order's vestibule (phone, pew-bench, gift shop)
    m.phone(13, 2);
    m.bench(21, 3);
    sign(m, 15, 2, '"THE ELDER SUMP. Seat of the Order of the First Honk. Est. before \'established\' was a word. Please silence your honks."');
    look(m, 12, 2, 'A note taped to the wall by the phone: "THIS PHONE ONLY CALLS ONE NUMBER. NOBODY KNOWS WHOSE. SHE SEEMS NICE."');
    m.npc('storm_giftshop', 22, 6, {
      ...OLD_DUCK, dir: 'left',
      talk: function* (g) {
        yield g.say('Sister Pruett (Gift Shop)', done(g)
          ? 'You\'ve SEEN it? Oh, the gift shop is going to be so busy. We\'ll need a second gift shop. A gift shop for the gift shop.'
          : HAS_DUCK ? 'I am a duck. In a goose cult. I know. My mother has opinions. She has had them since 1987.'
            : 'I am a duck. I know what you are thinking. "That is a goose." I am a duck. We have the same art budget down here.');
        yield g.shop('bonus_storm_gift');
      },
    });

    // ---- the cave paintings (the answers to the Catechism, on the cavern's north wall)
    const paintings = [
      [4, 9, 'A cave painting in goose grease and charcoal. A huge goose stands on empty ground. Around it: nothing. Under it, scratched: "BEFORE THE TREES, BEFORE THE POND, BEFORE THE PARK, THERE WAS A HONK. AND THE HONK WAS GOOD AND LOUD."'],
      [10, 9, 'A painting of the huge goose honking at a tree, a rock, a cloud, a smaller goose, and a confused deer. Caption: "IT HONKED AT EVERYTHING. EVERYTHING HONKED BACK, EVENTUALLY."'],
      [24, 9, 'People arrive in the painting, carrying bread and lawns. The goose looks at them. Then it walks down into the ground, toward a knot of glowing roots. Caption: "IT WENT BELOW TO KEEP THE ROOT COMPANY. THE ROOT WAS SHY."'],
      [30, 9, 'The last painting. A goose with a tiny crown and a sash, honking at a fountain. Someone has scratched a big X through it, then, softer, written: "...he means well."'],
    ];
    for (const [x, y, t] of paintings) {
      m.check(x, y, function* (g) {
        g.set('bonus.storm.sawPainting' + x);
        yield g.say(null, t);
        if (x === 30 && geraldBeaten(g)) yield g.say(g.inParty('hazel') ? 'Hazel' : 'Shelly', g.inParty('hazel') ? 'That\'s Gerald. That\'s GERALD. They have GERALD on the WALL. Oh, he\'d be so happy. Never tell him.' : 'Gerald. On the wall. Somehow it suits him.');
        if (x === 30 && gooseIsPal(g)) yield g.say(null, 'Your goose pal looks at the painting for a long time, then quietly looks at the floor.');
      }, { w: 2 });
    }
    // fossil bread on the dais altar
    PS(m, ['stump'], 17, 11, {});
    m.check(17, 11, function* (g) {
      if (g.flag('bonus.storm.loaf')) { yield g.say(null, 'The altar where the Fossil Loaf sat. There is a loaf-shaped dust outline. Someone has drawn a little halo above it.'); return; }
      yield g.say(null, 'On a stone altar: a loaf of bread that turned to stone sometime before the invention of the sandwich. Carbon dating would describe it as "old." Carbon dating has a limited vocabulary.');
      if (!g.flag('bonus.storm.catechism')) yield g.say(null, 'Elder Brother Coo is watching you very closely. You do not touch the bread.');
    });
    look(m, 8, 19, 'The glowing pool. Things at the bottom: a lot of coins, a retainer, a 1962 bus pass, and what appears to be a smaller, much older pool. (It is not the kid\'s retainer. This one has a sticker of a goose.)');
    look(m, 28, 20, 'A still black pond. If you look long enough, your reflection honks. You stop looking.');
    look(m, 3, 20, 'A shelf of hymnals (every one contains a single hymn: "Honk") and a jar of Fossil Croutons labeled "FOR LATER." Later is a long time down here.', { w: 3 });

    // ---- the Order
    m.npc('storm_coo', 17, 13, {
      ...PIGEON, dir: 'down',
      talk: function* (g) {
        if (done(g)) {
          yield g.say('Elder Brother Coo', [
            'It woke. It honked. It found you worthy. I have waited my whole life for this. I had planned to wait longer. I had packed a lunch.',
            ogooseIsPal(g) ? 'And now It walks among the surface people. Behind a turtle. As prophesied. Nothing was prophesied. But it feels prophesied.'
              : 'It has returned to its nest. Of course it has. It is very old and it likes its nest. Same, honestly.',
          ]);
          return;
        }
        if (g.flag('bonus.storm.catechism')) {
          yield g.say('Elder Brother Coo', [
            'The Stones of Waiting are moved. The Nest is below. Bring It the Loaf, and It may wake.',
            'If It does wake... be polite. It has been asleep since roughly the Bronze Age. Nobody is at their best when they first wake up.',
          ]);
          return;
        }
        if (!g.flag('bonus.storm.metCoo')) {
          g.set('bonus.storm.metCoo');
          yield g.say('Elder Brother Coo', [
            'Welcome, pilgrims, to the Elder Sump. I am Elder Brother Coo, of the Order of the First Honk.',
            'We are pigeons and ducks. We worship a goose. We are aware this is unusual. We have had a long time to become aware of it.',
            'Before there was a park, there was a Honk. The First Honk. The Original Goose. It sleeps below us, in the Nest, and has slept there since before the trees.',
          ]);
          if (geraldBeaten(g)) yield g.say('Elder Brother Coo', [
            'You have met... the Gerald. Yes. We are aware of the Gerald. We have prayed about the Gerald.',
            'He is a descendant. A distant one. Very distant. A copy of a copy of a copy, with a sash. We do not discuss the Gerald.',
          ]);
          if (gooseIsPal(g)) yield g.say('Elder Brother Coo', 'And you travel with a goose! Little goose. Little one. You may enter the sanctum. Please do not touch anything. Please do not honk at the paintings.');
          if (g.inParty('quack')) yield g.say('Quack', 'Are you a cult?');
          if (g.inParty('quack')) yield g.say('Elder Brother Coo', 'We prefer "a registered nonprofit." Phelps checked.');
        }
        const ok = yield* catechism(g);
        if (ok) {
          g.set('bonus.storm.catechism');
          yield g.say('Elder Brother Coo', [
            'All three. Correct. You read the walls. Do you know how rare that is? We\'ve had pilgrims down here for two hundred years and they all just look at the walls and say "neat."',
            'The Stones of Waiting will be moved. And take this. The Fossil Loaf. It has been on this altar since before altars. Offer it at the Nest.',
          ]);
          g.set('bonus.storm.loaf');
          yield g.give('bonus_storm_loaf');
          yield g.shake(0.8, 3);
          yield g.say(null, 'Somewhere to the south, very heavy stones roll aside. They sound relieved.');
          yield g.toast('★ ' + ('Take the Fossil Loaf down to the Nest.'));
        }
      },
    });
    m.npc('storm_mallard', 14, 15, {
      ...OLD_DUCK, dir: 'right', wander: 1,
      talk: function* (g) {
        if (done(g)) { yield g.say('Sister Mallard', 'I felt It honk. In my feet. My feet have not felt anything since 1996. Bless you.'); return; }
        yield g.say('Sister Mallard', g.random([
          'I am the Order\'s historian. I have written down everything that has ever happened down here. It is one page. Most of it is "it slept."',
          'The answers to the Catechism are on the north wall. Brother Coo hates when I tell people that. He wants it to be a journey. The journey is about forty feet.',
          'The Original Goose is the reason the Heartroot is calm. Was calm. Until the drilling. It has been sleeping very badly, I think. It kicks.',
        ]));
      },
    });
    m.npc('storm_acolyte1', 21, 15, {
      ...PIGEON, dir: 'left',
      talk: function* (g) {
        yield g.say('Acolyte Dennis', done(g) ? 'HONK. ...Did you hear that? I honked! I finally— no. No, that was a coo. Again. Thirty years.' : 'I am practicing my honk. Coo. Coo. ...Coo. It\'s a process.');
      },
    });
    m.npc('storm_local1', 31, 13, {
      ...critter('unionpigeon', LOOKS.janitor), dir: 'left',
      talk: function* (g) {
        if (g.flag('bonus.storm.local1Beat')) { yield g.say('Retired Organizer Pidge', 'Good scrap. Back in my day we fought for the eight-hour day. Now kids just fight for fun. Good. That\'s what we fought for.'); return; }
        yield g.say('Retired Organizer Pidge', [
          'Local 1. The FIRST pigeon union. Heard the gnomes up in Green Shire got dental. Good. We fought for dental in 1911. Pigeons don\'t have teeth. It was the principle.',
          'I came down here to retire. Found religion. Didn\'t find a shuffleboard court. I\'m bored stiff.',
        ]);
        const r = yield g.ask('Retired Organizer Pidge', 'You look like you\'ve got a grievance in you. How about a friendly hearing? Robert\'s Rules. Wings only.', ['File a grievance', 'Not today']);
        if (r !== 0) { yield g.say('Retired Organizer Pidge', 'Hmph. Kids today. No grievances.'); return; }
        const res = yield g.battle('bonus_storm_local1');
        if (res === 'win') {
          g.set('bonus.storm.local1Beat');
          yield g.say('Retired Organizer Pidge', 'HA! Grievance upheld! Here — my old strike fund. Haven\'t needed it since 1904.');
          yield g.give('bonus_storm_down');
          g.set('bonus.storm.p6');
        }
      },
    });

    // treasure
    m.present(33, 10, 'feast', 'bonus.storm.p5');

    // ---- dressing: hall
    northWall(m, 11, 1, 6, 'cave'); northWall(m, 19, 1, 6, 'cave');
    northWall(m, 1, 9, 16, 'cave'); northWall(m, 19, 9, 16, 'cave');
    thing(m, ['pipes'], 23, 3, POSTCARD[3]);
    thing(m, ['shelf'], 23, 5, 'The gift shop shelf: HONK mugs, HONK keychains, a HONK tote bag, and a snow globe with a tiny goose in it. When you shake it, it snows bread.', { prop: { w: 1, dx: -8 } });
    thing(m, ['crate'], 12, 5, 'A crate of Order newsletters, "THE DAILY HONK." This issue\'s headline: "IT IS STILL ASLEEP." Last issue\'s headline: "IT IS STILL ASLEEP." The crossword is very good, though.', { prop: { stack: 2 } });
    deco(m, [[['rug'], 17, 4, { color: '#8a5a8a' }], [['stringlights'], 12, 3, { w: 11, sag: 6 }], [['papers'], 14, 6, { seed: 21 }]]);
    // cavern: stone, crystal, glowing things
    deco(m, [
      [['stalagmite'], 2, 11], [['stalagmite'], 33, 15], [['stalagmite'], 12, 20], [['stalagmite'], 23, 21], [['stalagmite'], 33, 21, { color: '#8a7a8a' }],
      [['crystal'], 3, 15], [['crystal'], 12, 15, { color: '#a678e8' }], [['crystal'], 5, 18],
      [['glowshroom'], 5, 11, { variant: 0 }], [['glowshroom'], 26, 12, { variant: 1 }], [['glowshroom'], 10, 12, { variant: 2 }], [['glowshroom'], 20, 20, { variant: 3 }], [['glowshroom'], 30, 21, { variant: 4 }],
      [['root'], 13, 9, { w: 3, seed: 7, solid: false, dx: -8 }], [['root'], 19, 9, { w: 3, seed: 9, solid: false, dx: -8 }],
    ]);
    // pews (carved from roots) either side of the aisle
    for (const x of [14, 21]) thing(m, ['rootbench', 'bench'], x, 18, 'A pew carved from a single root. On the back: "HONK IF YOU LOVE THE FIRST HONK." Someone has honked. In pencil.');
    for (const [x, y] of [[5, 11], [26, 12], [10, 12], [20, 20], [30, 21], [19, 25], [16, 28]]) m.light(x, y, 26, '#70e8d0');
    thing(m, ['lostpile'], 31, 20, 'Pilgrims\' offerings: bread bags, bread ties, a bread machine (1996, never used), and a framed photo of a swan with "NO" written across it.', { prop: { variant: 3 } });
    critterNpc(m, 'storm_ambrose', 'pigeon', 16, 19, function* (g) {
      if (done(g)) { yield g.say('Brother Ambrose', '...!! I MISSED IT? I was RIGHT HERE. I was praying. With my eyes closed. For eleven hours. ...Okay. That\'s on me.'); return; }
      yield g.say(null, 'Brother Ambrose, asleep in prayer. Or in prayer asleep. The Order considers these the same thing, which is very convenient for Brother Ambrose.');
    }, { dir: 'up' });
    critterNpc(m, 'storm_frog2', 'frog', 25, 20, [
      'A frog at the edge of the still pond. It has been sitting here so long that the Order has started a second, much smaller religion about it.',
      'The frog blinks. Three acolytes in the back gasp. This is apparently a big deal.',
    ]);
    critterNpc(m, 'storm_bat2', 'bat', 6, 11, 'A bat of the Order. It hangs upside-down during services. The Order considers this "very devout." The bat considers it "how I am."');
    critterNpc(m, 'storm_worm', 'worm', 10, 20, 'An ordinary earthworm. Not giant. Down here, that makes it the weird one. It is aware. It is coping.');
    look(m, 1, 14, 'A hymn board nailed to the roots: "TODAY\'S HONKS: 1, 1, 1." It has said that since the Order was founded. Nobody has ever wanted different honks.');
    look(m, 34, 17, 'Graffiti in goose grease: "GERALD WAS HERE." Underneath, in a very different hand: "no he wasn\'t. — the Order." Underneath that: "he wishes."');
    // east cavern: Pidge's retirement, and the pond's edge
    thing(m, ['chalk'], 28, 12, 'Chalk lines on the cave floor: a shuffleboard court, drawn by Pidge. The pucks are bottle caps. The scoreboard reads PIDGE 4,112 — EVERYONE ELSE 0. Nobody else has played.');
    deco(m, [
      [['glowshroom'], 28, 10, { variant: 3 }], [['root'], 27, 9, { w: 2, seed: 11, solid: false, dx: -8 }], [['mushroom'], 25, 11],
      [['pebbles'], 24, 13, { seed: 5 }], [['crystal'], 33, 13, { color: '#78c8e8' }], [['stalagmite'], 33, 11, { color: '#8a7a8a' }],
      [['cattails', 'reeds'], 25, 15], [['reeds', 'cattails'], 30, 18], [['lilypad'], 28, 17], [['rock'], 24, 21, { size: 0.8 }], [['glowshroom'], 33, 20, { variant: 0 }],
    ]);
    // the south corridor
    look(m, 16, 25, 'Scratched into the root wall: tally marks, and "ALMOST THERE," fourteen times. The handwriting gets more sarcastic as it goes down.');
    look(m, 19, 27, 'A tiny shrine in the wall: a single bread crumb under a glass dome. The label says "RELIC." The label is doing a lot of work.');
    deco(m, [[['glowshroom'], 19, 25, { variant: 1 }], [['glowshroom'], 16, 28, { variant: 2 }]]);

    // the Stones of Waiting (rock gate) and the way down
    gate(m, 'rock', 17, 23, 2, s => !s.flag('bonus.storm.catechism'));
    m.check(17, 22, function* (g) {
      if (g.flag('bonus.storm.catechism')) return;
      yield g.say(null, 'The Stones of Waiting. Two boulders, placed very deliberately. A small sign: "PLEASE SEE ELDER BROTHER COO. THE STONES ARE NOT A METAPHOR. THEY ARE ROCKS."');
    }, { w: 2 });
    m.warp(17, 29, 2, 1, 'bonus_storm_nest', 'fromDeep');

    m.spawns([{ x: 2, y: 16, w: 10, h: 5 }, { x: 23, y: 10, w: 10, h: 4 }], [['bonus_storm_acolyte', 2], ['bonus_storm_deacon', 2], ['bonus_storm_worm', 2], ['bonus_storm_capsule', 1]], 4);

    m.onEnter(function* (g) {
      if (!g.flag('bonus.storm.sawSump')) {
        g.set('bonus.storm.sawSump');
        yield g.say(null, 'The air changes. It smells like old stone, older water, and — very faintly — bread.');
        yield g.toast('★ ' + ('Find out who lives in the Elder Sump.'));
      }
    });
  },
});

// ============================================================== MAP 4: THE FIRST NEST (superboss)
function* wakeAndFight(g) {
  yield g.say(null, 'You hold up the Fossil Loaf.');
  yield g.wait(0.6);
  yield g.shake(1.2, 2);
  yield g.say(null, 'Nothing happens for a long time. Then one eye opens. It is the size of a hubcap and the color of a very old penny.');
  yield g.emote('storm_ogoose', '!');
  yield g.say('The Original Goose', [
    '...HONK.',
    '(You understand it perfectly. You don\'t know how.)',
    '"Bread. Someone brought bread. Nobody has brought bread since the Romans. And THEY were only passing through."',
  ]);
  if (geraldBeaten(g)) yield g.say('The Original Goose', '"You smell of my great-great-great-(the word \'great\' continues for some time)-grandson. The one with the sash. ...Is he well? Does he still do the thing with the fountain? ...Of course he does."');
  if (g.flag('epilogue.done') || g.flag('ch8.done')) yield g.say('The Original Goose', '"The root has stopped hurting. I felt it. Someone listened to it. ...That was you. Hm."');
  else yield g.say('The Original Goose', '"The root has been crying. I have been sitting on it, the way you sit on an egg. It is not enough. I am only a goose."');
  yield g.say('The Original Goose', '"Before I give a creature my company, I must know what it is made of. Stand up straight. This is going to be a lot of goose."');
  const r = yield g.ask('Fight The Original Goose?', ['Bring it on', 'Not yet']);
  if (r !== 0) { yield g.say('The Original Goose', '"Wise. I will be here. I have always been here. Take your time. I invented taking your time."'); yield g.say('Shelly', '...I\'ve made improvements.'); return; }
  g.set('bonus.storm.woke');
  const res = yield g.battle('bonus_storm_ogoose', { canLose: true, canRun: false });
  if (res === 'lose') {
    yield g.fade('out', 0.6);
    g.heal();
    yield g.warp('bonus_storm_deep', 'pew');
    yield g.fade('in', 0.6);
    yield g.say(null, 'You wake up on a pew in the Elder Sump. Sister Mallard is fanning you with a hymnal. From far below: one gentle, patient honk. It means "again."');
    return;
  }
  if (res !== 'win') return;
  yield* befriend(g);
}
function* befriend(g) {
  g.set('bonus.storm.done');
  g.take('bonus_storm_loaf');
  g.state.pals.bonus_ogoose = true;
  if (g.state.friendsSeen) g.state.friendsSeen.bonus_ogoose = true;
  yield g.say(null, 'The Original Goose sat back down in the nest. It looked at you for a very long time.');
  yield g.say('The Original Goose', [
    '"Hm. Turtle. Squirrel. Hedgehog. Hamster. Duck. None of you are geese. And yet."',
    '"I was the first. I have been alone at the bottom of everything for a very long time, keeping a shy root company."',
    (g.flag('ch8.done') || g.flag('epilogue.done')) ? '"The root has friends now. It told me. It said: \'they listened.\'"' : '"The root is still frightened. But it has friends now. I can hear you walking about up there."',
    '"I would like to see the surface again. I would like to see what all the honking turned into."',
  ]);
  if (g.inParty('quack')) yield g.say('Quack', '...Hi. I\'m a duck. Is that okay?');
  if (g.inParty('quack')) yield g.say('The Original Goose', '"Little duck. Everyone is something. Ducks are a perfectly respectable thing to be. Don\'t tell the Order I said that."');
  yield g.give('bonus_storm_feather');
  yield g.say(null, 'The Original Goose was added to the Friend Book!');
  g.sfx('friend');
  const r = yield g.ask('Make The Original Goose your Pal?', ['Yes', 'Not now']);
  if (r === 0) {
    g.state.pal = 'bonus_ogoose';
    g.game.overworld?.rebuildParty?.();
    g.npc('storm_ogoose').hide();
    yield g.say('The Original Goose', '"Lead the way, turtle. Slowly. I am two thousand years old and my knees are a rumor."');
  } else {
    yield g.say('The Original Goose', '"Then I will wait here. Call for me in your Friend Book when you need a honk. I will come. Eventually. I am very old. But I will come."');
  }
  yield g.toast('★ ' + ('Optional: you found the Original Goose. There\'s a ladder up to Level B behind the nest.'));
}

defineMap('bonus_storm_nest', {
  name: 'The First Nest', w: 30, h: 24, music: 'mystery', bg: UG, dark: 0.45, ground: T.VOID,
  build(m) {
    m.fill(T.VOID);
    m.ellipse(T.ROOTS, 15, 13, 14, 10.5);
    m.ellipse(T.CAVE, 15, 13, 12.5, 9);
    m.rect(T.CAVE, 14, 0, 2, 5);
    m.ellipse(T.GLOW, 15, 12, 6, 4);
    m.ellipse(T.SOIL, 15, 11, 3.5, 2.2);
    m.rect(T.CAVE, 24, 18, 3, 2);
    m.light(15, 11, 110, '#ffe8a8'); m.light(15, 2, 44, '#ffd890'); m.light(25, 18, 40, '#a8d8ff');

    m.spawn('fromDeep', 14, 3, 'down');
    m.start(14, 3, 'down');
    m.warp(14, 0, 2, 1, 'bonus_storm_deep', 'fromNest');

    // the nest: two thousand years of lost things
    // the rim: logs, straw drifts and reeds, woven round (collision is the m.solid ring below)
    const rim = [
      ['log', 12, 8], ['leafpile', 14, 8, { color: '#d8b868' }], ['stump', 15, 7], ['leafpile', 16, 8, { color: '#c8a858' }], ['log', 18, 8],
      ['reeds', 11, 9], ['leafpile', 11, 11, { color: '#d8b868' }], ['log', 11, 13], ['reeds', 12, 14],
      ['reeds', 19, 9], ['leafpile', 19, 11, { color: '#c8a858' }], ['log', 19, 13], ['reeds', 18, 14],
    ];
    rim.forEach(([n, x, y, o], i) => P(m, n, x, y, { seed: i * 5 + 3, solid: false, ...(o || {}) }));
    // shed feathers, each the length of a canoe paddle, drifted round the goose like a second nest
    deco(m, [[['leafpile'], 13, 11, { seed: 21, color: '#f4f0e6' }], [['leafpile'], 17, 11, { seed: 22, color: '#ece6d8' }],
      [['leafpile'], 14, 10, { seed: 23, color: '#f4f0e6' }], [['leafpile'], 16, 10, { seed: 24, color: '#e6e0d0' }],
      [['leafpile'], 21, 15, { seed: 25, color: '#f4f0e6' }], [['leafpile'], 8, 11, { seed: 26, color: '#ece6d8' }]]);
    look(m, 17, 12, 'A drift of shed feathers. Each one is about the length of a canoe paddle. If these are the feathers, you would rather not think about the goose. You are looking at the goose. It is fine.');
    look(m, 21, 15, 'A single loose feather, as long as Shelly. Hazel tries to pick it up and is briefly a feather.');
    // eggs (rocks). Probably rocks.
    deco(m, [[['rock'], 17, 10, { size: 0.9, solid: false }], [['rock'], 12, 12, { size: 0.8, solid: false }]]);
    m.solid(11, 8, 9, 1); m.solid(11, 9, 1, 5); m.solid(19, 9, 1, 5); m.solid(12, 14, 2, 1); m.solid(17, 14, 2, 1);
    look(m, 11, 14, 'The nest is made of: reeds, a Roman sandal, three hundred bread bags, a 1904 straw boater, a Walkman, and, carefully tucked in the middle, a single acorn. Hazel would like you to know it is not Steven.', { w: 1 });
    look(m, 20, 11, 'Tiny goose footprints in the stone, worn smooth. They go in a circle around the nest. Thousands of laps. Pacing, or keeping watch. Maybe both.');
    look(m, 6, 13, 'Old scratches on the wall: tally marks. Thousands of them. Then, at the end, very small: "bored."');
    // ---- dressing: a cathedral of stone, crystal and lost things
    deco(m, [
      [['stalagmite'], 5, 8], [['stalagmite'], 25, 8], [['stalagmite'], 4, 17], [['stalagmite'], 9, 20], [['stalagmite'], 21, 20], [['stalagmite'], 26, 14, { color: '#8a7a8a' }],
      [['crystal'], 7, 6], [['crystal'], 22, 6, { color: '#a678e8' }], [['crystal'], 23, 16],
      [['glowshroom'], 5, 12, { variant: 0 }], [['glowshroom'], 25, 11, { variant: 3 }], [['glowshroom'], 10, 18, { variant: 1 }], [['glowshroom'], 20, 18, { variant: 4 }], [['glowshroom'], 17, 5, { variant: 2 }],
      // the rest of the stalagmite ring
      [['stalagmite'], 15, 21], [['stalagmite'], 4, 13, { color: '#8a7a8a' }], [['stalagmite'], 26, 10], [['stalagmite'], 10, 6], [['stalagmite'], 20, 6, { color: '#8a7a8a' }],
      [['root'], 9, 5, { w: 3, seed: 3, solid: false, dx: -8 }], [['root'], 19, 5, { w: 3, seed: 5, solid: false, dx: -8 }],
      [['pebbles'], 13, 17, { seed: 3 }], [['leaves'], 18, 16, { seed: 4, color: '#c8a858' }],
      // straw, bread bags and old reeds worked into the nest itself
      [['leaves'], 13, 9, { seed: 11, color: '#d8b868' }], [['leaves'], 17, 9, { seed: 12, color: '#c8a858' }], [['leaves'], 13, 12, { seed: 13, color: '#d8b868' }],
      [['leaves'], 17, 12, { seed: 14, color: '#b89848' }], [['papers'], 16, 10, { seed: 31 }], [['reeds'], 14, 8, { seed: 2, solid: false }], [['reeds'], 18, 11, { seed: 8, solid: false }],
      [['tuft'], 12, 12, { seed: 4, solid: false }], [['tuft'], 18, 9, { seed: 6, solid: false }],
    ]);
    for (const [x, y] of [[5, 12], [25, 11], [10, 18], [20, 18], [17, 5]]) m.light(x, y, 30, '#70e8d0');
    thing(m, ['lostpile'], 7, 16, 'Things that fell all the way down: a Roman coin, a Viking comb, a pager still buzzing about a meeting in 1997, and a Lumen Development Corp hard hat, very new.', { prop: { variant: 5 } });
    thing(m, ['rock'], 13, 10, 'An egg-shaped stone, tucked against the goose. It has been keeping it warm for about six hundred years, just in case. Nobody has asked "in case of what." Nobody is going to.', { prop: { size: 0.7, solid: false } });
    look(m, 27, 13, 'Carved into the roots, very old: a goose, a turtle, and a squirrel, standing together. The carving is older than the park. You decide not to think about that.');
    critterNpc(m, 'storm_owl', 'owl', 23, 12, 'An owl. Nobody knows how it got down here, including the owl. It has decided to be calm about it, which is the most owl thing imaginable.', { dir: 'left' });
    critterNpc(m, 'storm_bat3', 'bat', 12, 19, 'A bat, asleep, upside-down, directly above the nest. It has the best seat in the house and has never once been awake for anything.');

    m.npc('storm_ogoose', 15, 11, {
      enemyArt: OGOOSE_ART, dir: 'down', solid: true, face: false,
      when: s => !(s.flags['bonus.storm.done'] && s.pal === 'bonus_ogoose'),
      talk: function* (g) {
        if (done(g)) {
          if (g.state.pal === 'bonus_ogoose') return;
          yield g.say('The Original Goose', '"Turtle. You came back. I am still here. I am very good at being still here."');
          yield g.say('Shelly', 'Me too.');
          const r = yield g.ask('Take The Original Goose along?', ['Yes', 'Not now']);
          if (r === 0) {
            g.state.pal = 'bonus_ogoose';
            g.game.overworld?.rebuildParty?.();
            g.npc('storm_ogoose').hide();
            yield g.say('The Original Goose', '"Good. I was getting bored of the walls."');
          }
          return;
        }
        if (!g.flag('bonus.storm.loaf') || !g.has('bonus_storm_loaf')) {
          yield g.say(null, [
            'An enormous goose is asleep in a nest built from two thousand years of lost things. It is breathing very slowly. Each breath takes about a minute.',
            'From the doorway it looks about goose-sized. Up close it is clearly the size of a car. From the doorway again: goose-sized. Your eyes are doing their best.',
            'It is older than the street the car would be on. The air smells like bread.',
          ]);
          if (geraldBeaten(g)) yield g.say(null, 'There is a family resemblance to Gerald. Around the eyes, mainly. Also the general sense of being in charge of you.');
          yield g.say(null, 'It does not wake up. You get the feeling it would need a very good reason. You have met geese. There is only ever one very good reason, and it is bread.');
          return;
        }
        const r = yield g.ask('The Original Goose is asleep. Offer the Fossil Loaf?', ['Offer it', 'Let it sleep']);
        if (r !== 0) { yield g.say(null, 'You let it sleep. It snores, once. Somewhere far above, a car alarm goes off in sympathy.'); return; }
        yield* wakeAndFight(g);
      },
    });

    // ladder shortcut back to Level B (after the superboss, or any time — it's just a long ladder)
    PA(m, ['ladder', 'pipes'], 25, 18, { solid: false });
    PA(m, ['ladder'], 25, 17, { solid: false, dy: 2 });
    look(m, 24, 18, 'A maintenance ladder, bolted into the roots. A sign: "LEVEL B (SHORTCUT). AUTHORIZED GEESE ONLY."');
    const lad = m.warp(25, 18, 1, 1, 'bonus_storm_entry', 'fromNest');
    lad.when = s => s.flag('bonus.storm.done');
    lad.blocked = say(null, 'A maintenance ladder, going straight up into the dark. "HONK" is carved into every rung. The bottom rung is too high to reach. It feels like the room is waiting for something first.');

    m.onEnter(function* (g) {
      if (!g.flag('bonus.storm.sawNest')) {
        g.set('bonus.storm.sawNest');
        yield g.wait(0.4);
        yield g.say(null, 'A round chamber at the very bottom of everything. In the middle, a nest. In the nest, something enormous, asleep.');
        if (g.inParty('hazel')) yield g.say('Hazel', 'Okay. Okay okay okay. That is a goose. That is the biggest goose. I\'m going to stand behind Shelly. That\'s not fear. That\'s strategy.');
        if (g.inParty('spike')) yield g.say('Spike', 'I once lost Best In Show to a goose. Different goose. Similar energy.');
        yield g.toast('★ ' + (g.flag('bonus.storm.loaf') ? 'Offer the Fossil Loaf to the sleeping goose.' : 'Something enormous is asleep in the nest.'));
      }
    });
  },
});
export { findFree as _stormFindFree };   // debug aid
