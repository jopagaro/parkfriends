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
  bonus_golf_tickets: {
    name: 'Prize Tickets', kind: 'key', price: 0,
    desc: 'A long ribbon of red prize tickets. Redeemable at the prize counter for things nobody needs, with joy.',
  },
});

register(SHOPS, {
  bonus_golf_snackbar: {
    name: 'The 19th Hole Snack Bar',
    greeting: 'Welcome to the 19th Hole. We\'re closed. The fryer isn\'t. What can I get you.',
    items: ['bonus_golf_nachos', 'bonus_golf_slushie', 'hotdog', 'juice', 'cookie', 'bandaid', 'popper'],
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
