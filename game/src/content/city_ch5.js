// Chapter 5 — "Form 27B/6" (Downtown Bellwether interiors).
// Maps: city_hall (lobby / 2F Forms & Records / 3F Council Chambers / B1 Archives),
//       city_police (Officer Grumble's precinct), city_subway (concourse, platform,
//       maintenance tunnels, the old Bellwether Ave station + the Subway Notary),
//       city_rooftop (Rooftop Flock Local 212).
// Each map leads back to the city spawns fromCityHall / fromPolice / fromSubway / fromRooftop.
//
// Chapter flow (flags):
//   ch5.started            chapter card (city map hook, or entering any of these maps after ch4.done)
//   ch5.metGrumble         Grumble: "no permit, no site"         (precinct)
//   ch5.metClerk / ch5.ticket   take-a-number gag                 (City Hall lobby)
//   ch5.askedFour / ch5.needTicket4 / ch5.gotTicket4   ticket #4 lives in the precinct lost & found
//   ch5.form               clerk issues Form 27B/6; Mr. Pell is finally served (ch5.dennisDone)
//   ch5.stampUnion   Big Sal (rooftop, quorum + bigsal fight)     -> item stamp_union
//   ch5.stampNotary  the Subway Notary (vending fight)            -> item stamp_notary
//   ch5.stampRaccoon Mayor Trashley (City Hall 3F)                -> item stamp_raccoon
//   ch5.permit             clerk issues the permit (item permit)
//   ch5.grumbleBeaten + ch5.tip   Officer Grumble boss at the precinct; off the record he tips them off about
//                          the 2 a.m. Korvac vans from Chief Thorne's house. The site gate stays shut.
//   (Ch5 part 2, suburb_korvac.js / suburb_thorne.js: the Test Kitchen under Thorne's garage; Grumble
//    collects Dr. Brine there and radios Site One, which sets ch5.done. docs/TEST_KITCHEN.md)
import { defineMap, extendMap } from '../world/map.js';
import { T, TS } from '../art/terrain.js';
import { PROP_NAMES } from '../art/props.js';
import { ENEMY_ART_IDS } from '../art/enemies.js';
import { register, ITEMS, SHOPS, ENCOUNTERS } from '../game/data/registry.js';
import { labObjective } from './suburb_korvac.js';

// ============================================================== helpers
const has = n => PROP_NAMES.includes(n);
function P(m, names, x, y, o = {}) {
  for (const n of [].concat(names)) {
    if (!has(n)) continue;
    try { return m.prop(n, x, y, o); } catch (e) { console.warn('city_ch5: prop', n, e); return null; }
  }
  return null;
}
// a flat rug whose top-left corner is tile (x, y)
const rug = (m, x, y, w, h, color) => P(m, 'rug', x, y - 1, { w, h, color, dx: -8, solid: false });
// critter NPC art: first id that has art, else the last one given
const critter = (...ids) => ({ enemyArt: ids.find(id => ENEMY_ART_IDS.includes(id)) || ids[ids.length - 1] });

// A room: floor rect + a 2-tile back wall band (solid, with wallface art), VOID elsewhere.
// gaps = absolute x columns where the back wall is open (stairs going up).
function room(m, x, y, w, h, floor, style = 'plain', gaps = []) {
  m.rect(floor, x, y, w, h);
  m.rect(T.BRICK, x, y, w, 2);
  for (let i = 0; i < w; i++) {
    const gx = x + i;
    if (gaps.includes(gx)) { m.set(T.CONCRETE, gx, y); m.set(T.CONCRETE, gx, y + 1); continue; }
    m.solid(gx, y, 1, 2);
  }
  if (has('wallface')) {
    let i = 0;
    while (i < w) {
      if (gaps.includes(x + i)) { i++; continue; }
      let j = i;
      while (j < w && j - i < 4 && !gaps.includes(x + j)) j++;
      P(m, 'wallface', x + i, y + 1, { w: j - i, style, dx: -8, solid: false });
      i = j;
    }
  }
}
// a row of a prop every `step` tiles + solid underneath
function row(m, names, x0, x1, y, o = {}, step = 1, solid = true) {
  for (let x = x0; x <= x1; x += step) P(m, names, x, y, o);
  if (solid) m.solid(x0, y, x1 - x0 + 1, 1);
}

// a low rooftop ledge along a horizontal edge (skip = x columns left open for planks)
function ledge(m, x0, x1, y, skip = []) {
  let x = x0;
  while (x <= x1) {
    if (skip.includes(x)) { x++; continue; }
    let e = x; while (e < x1 && e - x < 5 && !skip.includes(e + 1)) e++;
    P(m, 'fence', x, y, { w: e - x + 1, dx: -8, color: '#9a96aa', solid: false });
    x = e + 1;
  }
}

// story stage: 0 = before ch5, 1 = during, 2 = after
const stage = g => (g.flag('ch5.done') ? 2 : g.flag('ch5.started') ? 1 : 0);
const val = (g, t) => { const v = typeof t === 'function' ? t(g) : t; return Array.isArray(v) ? v.map(x => (typeof x === 'function' ? x(g) : x)) : v; };
// stage-aware talk: [before, during, after]  (after defaults to during)
const tri = (who, pre, mid, post) => function* (g) {
  const t = val(g, [pre, mid, post ?? mid][stage(g)]);
  if (t) yield g.say(who, t);
};
// examine text
const ex = text => function* (g) { yield g.say(null, val(g, text)); };
// rotate through remarks on repeat talks
const rot = (who, key, list) => function* (g) {
  const k = 'ch5.rot.' + key, i = (g.flag(k) || 0) % list.length;
  g.state.set(k, i + 1);
  yield g.say(who, val(g, list[i]));
};
// party member line, only if they're here
// a lower neighbouring roof dropped into a VOID gap: brick parapet, tar top, solid, decor via fn.
// Only paints when the rect and a 1-tile margin are all VOID, so it can never cover a walkable roof or plank.
function lowRoof(m, x, y, w, h, fn) {
  for (let j = y - 1; j <= y + h; j++) for (let i = x - 1; i <= x + w; i++) if (m.get(i, j) !== T.VOID) return false;
  m.rect(T.BRICK, x, y, w, h); m.rect(T.ROAD, x + 1, y + 1, w - 2, h - 2); m.solid(x, y, w, h);
  fn?.();
  return true;
}
function* chime(g, id, text) { if (g.inParty(id)) yield g.say(g.name(id), text); }


// ============================================================== data
register(ITEMS, {
  cityhall_ticket: { name: 'Ticket #9000113', desc: 'Your place in line at City Hall. It is a very large number.', price: 0, kind: 'key' },
  cityhall_ticket4: { name: 'Ticket #4', desc: 'A City Hall waiting ticket from March 1997. Soft with age. Extremely important.', price: 0, kind: 'key' },
});

const SHOP_LISTS = {
  subway_snacks: ['hotdog', 'burrito', 'pbj', 'juice', 'coffee', 'energy', 'bandaid', 'pep', 'stinkbomb', 'popper', 'waterballoon'],
  cityhall_vending: ['crackers', 'cookie', 'juice', 'coffee'],
  rooftop_canteen: ['birdseed', 'crumbs', 'trailmix', 'sundae', 'sweatband', 'rain_boots', 'cardboard_armor'],
};
register(SHOPS, {
  subway_snacks: { name: "Nadia's Underground Snacks", greeting: "Hot food, cold drinks, lukewarm everything else. What'll it be?" },
  cityhall_vending: { name: 'City Hall Vending (Form V-1)', greeting: 'PLEASE MAKE A SELECTION. YOUR SELECTION WILL BE PROCESSED IN THE ORDER IT WAS RECEIVED.' },
  rooftop_canteen: { name: 'Local 212 Canteen', greeting: "Union canteen. Members get crusts at cost. Non-members pay full price and sit through a short talk about joinin'." },
});
// shop lists are filtered against the item registry when the shop opens
for (const [id, list] of Object.entries(SHOP_LISTS)) {
  Object.defineProperty(SHOPS[id], 'items', { get: () => { const f = list.filter(i => ITEMS[i]); return f.length ? f : list; }, enumerable: true });
}

register(ENCOUNTERS, {
  subway_ratpack: { enemies: ['rat', 'rat', 'rat'] },
  subway_skaters: { enemies: ['skater', 'skater'] },
  subway_mixed: { enemies: ['rat', 'skater'] },
  rooftop_pickets: { enemies: ['unionpigeon', 'unionpigeon'] },
  rooftop_grievance: { enemies: ['unionpigeon', 'unionpigeon', 'unionpigeon'], canRun: false },
  rooftop_alley: { enemies: ['raccoon', 'unionpigeon'] },
  cityhall_audit: { enemies: ['stern', 'meter'] },
});

// ============================================================== looks
const LOOK = {
  doris: { skin: 'b', hair: '#9a9aa8', hairStyle: 'bun', shirt: '#b890d0', pants: '#4a4a6a', accent: '#f2d24a', accentStyle: 'badge' },
  gail: { skin: 'a', hair: '#c87a3a', hairStyle: 'long', shirt: '#7ab0a0', pants: '#4a4a5a' },
  ron: { skin: 'c', hair: '#2a1a12', shirt: '#e8e0c8', pants: '#3a3a4a', accent: '#4a6ab8', accentStyle: 'tie' },
  pell: { skin: 'a', hair: '#e0e0e8', hairStyle: 'bald', shirt: '#8a7a5a', pants: '#5a4a3a', coat: true, accent: '#7a3a3a', accentStyle: 'tie' },
  marjorie: { skin: 'd', hair: '#e8e8f0', hairStyle: 'bun', shirt: '#e88a9a', pants: '#5a4a6a' },
  fisher: { skin: 'a', hair: '#7a5a3a', shirt: '#6a8a4a', pants: '#5a5a4a', hat: 'cap', hatColor: '#4a6a3a', accent: '#c8a050', accentStyle: 'vest' },
  teen: { skin: 'b', hair: '#3a2a1a', hairStyle: 'wild', shirt: '#4a4a6a', pants: '#2a3a5a', kid: true },
  suit: { skin: 'c', hair: '#1a1a1a', shirt: '#3a3a4a', pants: '#2a2a3a', coat: true, accent: '#c8303c', accentStyle: 'tie' },
  knitter: { skin: 'a', hair: '#d8d8e0', hairStyle: 'bun', shirt: '#7a9ad0', pants: '#5a5a7a', coat: true },
  kid: { skin: 'd', hair: '#e8c060', shirt: '#f2d24a', pants: '#3a6ac8', kid: true, hat: 'cap', hatColor: '#e84a52' },
  complainer: { skin: 'b', hair: '#5a2a1a', hairStyle: 'long', shirt: '#c8603a', pants: '#3a3a4a' },
  endline: { skin: 'a', hair: '#8a6a4a', shirt: '#f2d24a', pants: '#4a4a5a', hat: 'cap', hatColor: '#f2d24a' },
  intern: { skin: 'c', hair: '#1a1210', shirt: '#f4f0e8', pants: '#3a4a6a', accent: '#5ac8e8', accentStyle: 'badge' },
  guard: { skin: 'b', hair: '#2a1a10', hairStyle: 'bald', shirt: '#2a2a3a', pants: '#2a2a3a', hat: 'cap', hatColor: '#1a1a2a', accent: '#f2d24a', accentStyle: 'badge' },
  reporter: { skin: 'a', hair: '#5a3a2a', hairStyle: 'wild', shirt: '#c8b890', pants: '#5a4a3a', hat: 'beanie', hatColor: '#8a5a3a' },
  janitor: { skin: 'c', hair: '#8a8a8a', shirt: '#5a7a9a', pants: '#3a4a5a', hat: 'cap', hatColor: '#3a4a6a' },
  gossipA: { skin: 'a', hair: '#e8b040', hairStyle: 'long', shirt: '#d870a0', pants: '#3a3a4a' },
  gossipB: { skin: 'd', hair: '#2a1a10', hairStyle: 'bun', shirt: '#70a0d8', pants: '#3a3a4a' },
  folio: { skin: 'a', hair: '#6a5a4a', hairStyle: 'bald', shirt: '#e8e4d0', pants: '#5a5a6a', accent: '#8a3a5a', accentStyle: 'tie' },
  clerkA: { skin: 'b', hair: '#3a2a1a', shirt: '#c6ccda', pants: '#4a4a5a', accent: '#5a7ab8', accentStyle: 'tie' },
  clerkB: { skin: 'c', hair: '#1a1a1a', hairStyle: 'long', shirt: '#e8d0a0', pants: '#4a3a3a' },
  clerkC: { skin: 'a', hair: '#c8a060', hairStyle: 'bun', shirt: '#a0c890', pants: '#4a4a5a' },
  clerkD: { skin: 'd', hair: '#5a3a2a', shirt: '#e8a070', pants: '#3a3a4a', accent: '#f4f0e8', accentStyle: 'vest' },
  shredder: { skin: 'b', hair: '#2a2a2a', hairStyle: 'wild', shirt: '#8a8aa0', pants: '#3a3a4a' },
  quire: { skin: 'a', hair: '#b8b8c8', hairStyle: 'bun', shirt: '#6a5a8a', pants: '#3a3a4a', coat: true },
  ghost: { skin: 'a', hair: '#f4f4f4', hairStyle: 'wild', shirt: '#d8d8e8', pants: '#b8b8c8' },
  brisket: { skin: 'a', hair: '#c8c8c8', hairStyle: 'bald', shirt: '#2a3a5a', pants: '#2a3a5a', accent: '#e84a52', accentStyle: 'tie' },
  abernathy: { skin: 'c', hair: '#2a1a10', hairStyle: 'bun', shirt: '#7a3a5a', pants: '#3a2a3a', accent: '#f2d24a', accentStyle: 'badge' },
  minutes: { skin: 'b', hair: '#8a5a3a', shirt: '#f4f0e8', pants: '#4a4a5a', accent: '#3a3a4a', accentStyle: 'tie' },
  regular: { skin: 'a', hair: '#e0e0e0', hairStyle: 'wild', shirt: '#a08a5a', pants: '#5a4a3a', coat: true },
  teacher: { skin: 'b', hair: '#5a2a1a', hairStyle: 'bun', shirt: '#5a9a6a', pants: '#3a3a4a', accent: '#f4f0e8', accentStyle: 'vest' },
  fieldkid: { skin: 'a', hair: '#c8603a', hairStyle: 'long', shirt: '#7ad07a', pants: '#5a3a8a', kid: true },
  grumble: { skin: 'a', hair: '#6a4a3a', shirt: '#3a5aa8', pants: '#2a3a6a', hat: 'police', hatColor: '#2a3a6a', accent: '#f2d24a', accentStyle: 'badge' },
  pruitt: { skin: 'c', hair: '#3a2a1a', hairStyle: 'bald', shirt: '#3a5aa8', pants: '#2a3a6a', accent: '#f2d24a', accentStyle: 'badge' },
  cop1: { skin: 'b', hair: '#2a1a10', hairStyle: 'bun', shirt: '#3a5aa8', pants: '#2a3a6a', hat: 'police', hatColor: '#2a3a6a', accent: '#f2d24a', accentStyle: 'badge' },
  cop2: { skin: 'd', hair: '#d8b060', shirt: '#3a5aa8', pants: '#2a3a6a', accent: '#f2d24a', accentStyle: 'badge' },
  rookie: { skin: 'a', hair: '#c87a3a', shirt: '#4a6ac0', pants: '#2a3a6a', hat: 'police', hatColor: '#2a3a6a', accent: '#f2d24a', accentStyle: 'badge', kid: false },
  mime: { skin: 'd', hair: '#1a1a1a', shirt: '#f4f4f4', pants: '#1a1a1a', hat: 'beanie', hatColor: '#1a1a1a', accent: '#e84a52', accentStyle: 'tie' },
  hotdogman: { skin: 'b', hair: '#3a2a1a', shirt: '#e8e0c8', pants: '#4a4a6a', coat: true },
  gnomelady: { skin: 'a', hair: '#a8a8b8', hairStyle: 'bun', shirt: '#d8a0c0', pants: '#5a5a7a' },
  tourist: { skin: 'd', hair: '#8a7a6a', hairStyle: 'bald', shirt: '#5ac8e8', pants: '#c8a87a', hat: 'ranger', hatColor: '#e8d8a0' },
  momA: { skin: 'c', hair: '#1a1210', hairStyle: 'long', shirt: '#e8c040', pants: '#3a3a5a' },
  nadia: { skin: 'c', hair: '#2a1a10', hairStyle: 'bun', shirt: '#f4ece0', pants: '#3a3a4a', accent: '#e84a52', accentStyle: 'vest' },
  phyllis: { skin: 'a', hair: '#c8c8d8', hairStyle: 'bun', shirt: '#4a7a6a', pants: '#3a3a4a', accent: '#f2d24a', accentStyle: 'badge' },
  earl: { skin: 'b', hair: '#5a5a5a', shirt: '#e88a2a', pants: '#3a3a4a', hat: 'hardhat', hatColor: '#f2d24a' },
  commuterA: { skin: 'a', hair: '#3a2a1a', shirt: '#e8e8f0', pants: '#3a3a4a', accent: '#c8303c', accentStyle: 'tie' },
  commuterB: { skin: 'c', hair: '#1a1210', hairStyle: 'long', shirt: '#7a5aa8', pants: '#2a2a3a', coat: true },
  commuterC: { skin: 'd', hair: '#e8d8a0', hairStyle: 'long', shirt: '#e86a4a', pants: '#2a3a5a' },
  busker: { skin: 'c', hair: '#2a1a12', hairStyle: 'wild', shirt: '#5a8a5a', pants: '#3a3a5a', accent: '#c88a4e', accentStyle: 'vest' },
  newspaper: { skin: 'a', hair: '#9a9a9a', hairStyle: 'bald', shirt: '#8a8aa0', pants: '#4a4a5a', coat: true },
  skaterkid: { skin: 'b', hair: '#e84a8a', hairStyle: 'wild', shirt: '#2a2a2a', pants: '#3a5aa8', kid: true, hat: 'beanie', hatColor: '#f2d24a' },
  conductor: { skin: 'a', hair: '#e8e8e8', hairStyle: 'short', shirt: '#2a3a6a', pants: '#2a3a6a', hat: 'cap', hatColor: '#2a3a6a', accent: '#f2d24a', accentStyle: 'vest' },
  washer: { skin: 'a', hair: '#c87a3a', shirt: '#5a7a9a', pants: '#3a4a5a', hat: 'hardhat', hatColor: '#f2d24a' },
  johnson: { skin: 'a', hair: '#d8d8e4', hairStyle: 'swoop', shirt: '#24305a', pants: '#24305a', accent: '#d8303c', accentStyle: 'tie' },
  okafor: { skin: 'c', hair: '#2a1a10', hairStyle: 'bun', shirt: '#e8a040', pants: '#5a7a3a', hat: 'ranger', hatColor: '#e8d8a0' },
  birder: { skin: 'a', hair: '#d8d8d8', hairStyle: 'bald', shirt: '#7a8a5a', pants: '#5a5a4a', hat: 'ranger', hatColor: '#7a8a5a', accent: '#5a4a3a', accentStyle: 'vest' },
  kiteKid: { skin: 'b', hair: '#3a2a1a', hairStyle: 'long', shirt: '#e84a52', pants: '#3a3a5a', kid: true },
};
const PIGEON = () => critter('unionpigeon', 'pigeon');
const PLAIN_PIGEON = () => critter('pigeon');
const RACCOON = () => ({ enemyArt: 'raccoon' });

// ============================================================== chapter logic
// [flag, short label (several stamps listed), full how-to-get-there (the last stamp)]
// the pause menu shows three lines of objective, so the multi-stamp list stays compact
const STAMPS = [
  ['ch5.stampUnion', 'Union: Big Sal, roofs via the west-alley fire escape', 'Pigeon Union. Big Sal is on the rooftops: take the fire escape in the west alley'],
  ['ch5.stampNotary', 'Notary: Bellwether Sq. subway, past Earl', 'the Subway Notary. Take the subway stairs in Bellwether Square; the old station is past Earl'],
  ['ch5.stampRaccoon', 'Raccoons: City Hall 3F', 'the Raccoons. Mayor Trashley is at City Hall, 3F'],
];
// the quorum members still missing, with where to find them
const QUORUM = [['roof.dot', 'Dot', 'water tower', 'tower'], ['roof.lou', 'Lou', 'north-roof coop (far NW)', 'NW coop'], ['roof.frankie', 'Frankie', 'antenna', 'antenna']];
const stampCount = g => STAMPS.filter(([f]) => g.flag(f)).length;
const allStamps = g => stampCount(g) === 3;
const quorum = g => ['roof.dot', 'roof.lou', 'roof.frankie'].filter(f => g.flag(f)).length;

function objectiveText(g) {
  if (g.flag('ch5.done')) return 'Head west through the city to the Lumen construction site.';
  const lab = labObjective(g);   // Ch5 part 2: Grumble beaten, the Test Kitchen under Thorne's garage
  if (lab) return lab;
  if (g.flag('ch5.permit')) return 'Show the permit to Officer Grumble at the police precinct (east of City Hall).';
  if (g.flag('ch5.form')) {
    const need = STAMPS.filter(([f]) => !g.flag(f));
    if (!need.length) return 'All three stamps! Bring Form 27B/6 back to Window One at City Hall.';
    const and = l => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} and ${l[l.length - 1]}`);
    const left = QUORUM.filter(([f]) => !g.flag(f));
    const last = need.length === 1;
    // the quorum stragglers always come with where they are
    const union = () => {
      if (!g.flag('roof.metSal')) return null;
      if (!left.length) return last ? 'Pigeon Union. Quorum ready: see Big Sal at the Union Hall' : 'Union: quorum ready, see Sal';
      return last ? `Pigeon Union. Big Sal still needs ${and(left.map(([, n, w]) => `${n} at the ${w}`))}`
        : `Union: Sal needs ${left.map(([, n, , s]) => `${n} (${s})`).join(', ')}`;
    };
    const parts = need.map(([f, short, long]) => (f === 'ch5.stampUnion' && union()) || (last ? long : short));
    return last ? `Last stamp: ${parts[0]}.` : `${need.length} stamps to go. ${parts.join('. ')}.`;
  }
  if (g.flag('ch5.gotTicket4')) return 'Bring ticket number four to Window One at City Hall.';
  if (g.flag('ch5.needTicket4')) return 'Find ticket number four. Try the lost and found at the police precinct (east of City Hall).';
  if (g.flag('ch5.askedFour')) return 'Ask Mr. Pell, at the front of the City Hall line, about ticket number four.';
  if (g.flag('ch5.ticket') && (g.flag('ch5.metClerk') || g.flag('ch5.metGrumble'))) return 'Window One is stuck on "Now serving: 4." Ask the clerk what happened to number four.';
  if (g.flag('ch5.metClerk')) return 'Take a number from the machine in the City Hall lobby.';
  if (g.flag('ch5.metGrumble')) return 'Get a construction permit at City Hall (north side of Bellwether Square).';
  return 'Talk to Officer Grumble at the police precinct (blue POLICE building, east of City Hall).';
}
function* objective(g) { if (g.flag('ch5.started')) yield g.objective(objectiveText(g)); }

function* ch5Intro(g) {
  g.set('ch5.started');
  yield g.chapter(5, 'Form 27B/6');
  yield g.say('Pip', ["Okay. Business update.", "Quack's tag came off a Lumen Development truck. And Lumen trucks only go one place: the construction site, out on the west side."]);
  yield g.say('Hazel', "Then we go WEST. Now. Immediately. Why are we standing still. Why is anyone ever standing still.");
  yield g.say('Pip', ["Small snag. There's a guard. Officer Grumble.", "Cop by day, Lumen security by night. I tried to sell him a Mystery Bag once. He read the entire bag. Both sides."]);
  yield g.say('Spike', "A man who reads bags. Formidable.");
  yield g.say('Pip', "Trashley says City Hall. City Hall is a LINE. Lines are for people with time. Let's try the guard first.");
  yield g.say('Shelly', "Then we will go and ask him. Nicely.");
  yield g.say('Pip', "He works out of the police precinct, just east of City Hall. Bring your nicest face. Spike, bring somebody else's.");
  yield* objective(g);
}
function* maybeIntro(g) {
  if (g.flag('ch4.done') && !g.flag('ch5.started') && !g.flag('ch5.done')) yield* ch5Intro(g);
}

// ============================================================== CITY HALL scripts
function* nowServing(g) {
  let n, extra;
  if (g.flag('ch5.permit')) { n = '9,000,114'; extra = "Somebody else's turn now. Somewhere in this building, someone is very happy."; }
  else if (g.flag('ch5.form') && allStamps(g)) { n = '9,000,113'; extra = g.flag('ch5.ticket') ? "That's YOUR number! Window One!" : "Nobody in the lobby has it. The display seems a little hurt."; }
  else if (g.flag('ch5.form')) { n = (4000000 + stampCount(g) * 1700000 + 218).toLocaleString('en-US'); extra = 'The numbers are flying by now. It has twenty-nine years of catching up to do.'; }
  else { n = '4'; extra = 'The 4 is faded in a way that suggests it has been 4 for a very long time.'; }
  yield g.say(null, [`An orange display above the waiting area: NOW SERVING: ${n}`, extra]);
}

function* takeNumber(g) {
  if (g.flag('ch5.ticket')) {
    return yield g.say(null, ['A sign on the machine says ONE NUMBER PER CUSTOMER.', 'Shelly already has number 9,000,113. The machine respects that.']);
  }
  yield g.say(null, 'A red machine with a paper tongue. TAKE A NUMBER. WE WILL BE WITH YOU SHORTLY.');
  const i = yield g.ask('Take a number?', ['Take one', 'Leave it']);
  if (i !== 0) return;
  g.set('ch5.ticket');
  yield g.give('cityhall_ticket');
  yield g.say(null, 'Number 9,000,113. The display over the windows says NOW SERVING: 4.');
  yield* chime(g, 'spike', "Only nine million ahead of us. Practically next.");
  yield* chime(g, 'pip', "I could sell this. Places in line are a hot commodity. ...Not THIS place. This place is a cold commodity. This place is a fossil.");
  yield* objective(g);
}

function* serveFour(g) {
  yield g.say('Shelly', 'We have number four.');
  yield g.say(null, 'Shelly slides ticket number four across the counter. It is soft with age, like a dollar that has been through the wash twenty-nine times.');
  yield g.wait(0.6);
  yield g.say('Doris', 'NOW SERVING... NUMBER FOUR.');
  yield g.shake(0.5, 2);
  for (const id of ['pell', 'q_six', 'q_fish', 'q_teen', 'q_knit', 'w_janitor', 'gail', 'ron']) yield g.emote(id, '!', 0.4);
  yield g.say('Mr. Pell', "Four. She said four. Oh, I need to sit down. I've been standing since 1997. I need to sit down for about a year.");
  g.take('cityhall_ticket4');
  yield g.say('Doris', 'Window One. How can the City help you.');
  yield g.say('Shelly', 'A permit. For the Lumen construction site.');
  yield g.say('Doris', 'Construction site access. That is Form 27B/6. To receive Form 27B/6, you must first submit Form 27B/5: Request for Form 27B/6.');
  yield* chime(g, 'spike', 'And to get Form 27B/5?');
  yield g.say('Doris', 'Form 27B/4. Request to Request.');
  yield* chime(g, 'hazel', "And 27B/4 needs 27B/3 and 27B/3 needs 27B/2 and 27B/2 needs 27B/1 and 27B/1 needs — needs —");
  yield g.say('Doris', "You've done this before. Fortunately, I have all of them right here.");
  for (let k = 1; k <= 5; k++) { yield g.shake(0.15, 1); yield g.wait(0.18); }
  yield g.say(null, 'Ka-chunk. Ka-chunk. Ka-chunk. Ka-chunk. Ka-chunk. Doris stamps five forms in a row without looking. It is beautiful, like watching a heron fish.');
  yield g.say('Doris', 'Form 27B/1 approves 27B/2, which approves 27B/3, which approves... well. You get it. Here.');
  g.set('ch5.form');
  yield g.give('permit');
  yield g.say('Doris', [
    'Form 27B/6 requires three stamps of community approval, from three neighborhood organizations. By law, any three. In practice, only three organizations in Bellwether answer their mail.',
    'The Pigeon Union, Rooftop Flock Local 212: up the fire escape off the street. The Subway Notary: the old tunnels past the platform. It only notarizes in rhyme. Do not ask it why. It will tell you. In rhyme.',
    'And the Raccoon Municipal Government.',
  ]);
  yield* chime(g, 'pip', "Those are my business partners! Well. My creditors. Same thing, legally.");
  yield g.say('Doris', "The raccoons are actually here today. Third floor, Council Chambers. They apply to be recognized by the City every day. They bring their own chairs. The chairs are buckets.");
  yield* objective(g);
  // and then, at long last, number five
  yield g.wait(0.4);
  yield g.say('Doris', 'Now serving number five.');
  yield g.face('pell', 'up');
  yield g.say('Mr. Pell', '...That is me.');
  yield g.say('Doris', 'Window One. How can the City help you.');
  yield g.say('Mr. Pell', [
    "I... I'm sorry. It's been a while. I came in to...",
    "...There's a bench in Bellwether Park, by the pond. Loose board. I'm a fountain man myself, but somebody might sit there. I came in to get it fixed. That was 1997. I suppose somebody's fixed it by now.",
  ]);
  yield g.say('Shelly', 'It was fixed in 1998. I sit on it.');
  yield g.say('Mr. Pell', '...Is it a good bench?');
  yield g.say('Shelly', 'It is a very good bench.');
  yield g.say('Mr. Pell', 'Well. Then I would like to file a compliment.');
  yield g.say('Doris', "That's Form C-1. I have it right here. I've had it right here for a long time.");
  yield g.fade('out', 0.5);
  g.set('ch5.dennisDone');
  yield g.wait(0.5);
  yield g.fade('in', 0.5);
  yield g.say(null, 'Mr. Pell filled out Form C-1 very slowly, and with great care. Then he went and sat down in a chair, just to see what it was like.');
}

// The Bellwether Heights deal, evidence #4 (docs/STORY.md): the park was rezoned for luxury
// apartments three weeks BEFORE Chief Thorne posted the "safety review" closure notices. Found in the B1 archives,
// or (if the party never looked) stapled to the back of the approved permit by Doris.
function* rezoningReveal(g, viaDoris) {
  if (viaDoris) {
    yield g.say('Doris', 'Site permits go out with the current zoning order stapled to the back. Procedure.');
    yield g.say(null, 'She pulls a sheet from a drawer marked R. Ka-chunk. Stapled.');
  } else {
    yield g.say(null, 'Box: REZONING ORDERS. One folder is newer than the rest. It was put back crooked, by somebody in a hurry.');
  }
  yield g.say(null, [
    'ORDER 77-R. BELLWETHER PARK: rezoned from PUBLIC GREEN SPACE to RESIDENTIAL (LUXURY). Future use: "BELLWETHER HEIGHTS."',
    'Signed: Mayor Johnson. Dated three weeks ago.',
  ]);
  yield g.say('Shelly', ['The CLOSED notices went up on Wednesday. For a safety review. Chief Ranger Thorne signed them.', 'This was signed three weeks before anyone reviewed anything.']);
  yield* chime(g, 'pip', ["That's the handshake. The Mayor, the Chief, the big guy in the hard hat. I SAW that.", "Now it's on paper. Paper's worse. Paper sticks around."]);
  yield* chime(g, 'hazel', "They decided it was unsafe BEFORE they checked?! That's not a review! That's a PREVIEW!");
  yield* chime(g, 'spike', "The ending was written before the inspection. I've read books like that. I did not finish them.");
  if (viaDoris) yield g.say('Doris', ["I just staple.", '(She looks at the date again. Then at Shelly.) But I can count.']);
  else yield g.say(null, 'Shelly copies the order number and both dates onto the back of a pamphlet called WAITING: A GUIDE, in small, careful handwriting.');
  g.set('conspiracy.rezoning');
}

// Councilwoman Ashby: awake, honest, quietly reading everything the Mayor signs. Acting mayor by the parade.
function* ashby(g) {
  if (g.flag('parade.arrests') || g.flag('epilogue.done')) {
    return yield g.say('Acting Mayor Ashby', ['Acting Mayor Ashby. I moved my crossword to the big chair. I sit on the front four inches of it.', 'I read Order 77-R into the minutes. Out loud. Twice. Fern voted to censure. First time Fern has ever voted no.']);
  }
  const s = stage(g);
  if (s === 0) return yield g.say('Councilwoman Ashby', ['Shh. Crossword. Four letters, "municipal delay."', '...I keep writing "Ron." It fits every time.']);
  if (s === 1) {
    if (!g.flag('conspiracy.rezoning')) return yield g.say('Councilwoman Ashby', ['A turtle at public comment. Very rare. Like a comet. A slow comet.', '...Seven letters, "slow comet." Hm. "Turtles." Close enough.']);
    return yield g.say('Councilwoman Ashby', [
      'Order 77-R? Rezoning the park? That never came through council. I would remember. I was awake.',
      "Fern doesn't remember it either, and Fern hasn't missed a meeting since 1994.",
      '(She writes 77-R in the margin of her crossword, very small, and keeps her voice down.) Somebody should ask the Mayor about that. On the record.',
    ]);
  }
  yield* rot('Councilwoman Ashby', 'ashby', [
    g => g.flag('ch6.started') || g.flag('ch6.done') ? ['Somebody at the precinct calls every day about seven across. "Thing that is not weird."', "It's TUESDAY. I can't tell him. It would ruin Tuesdays."] : ["We passed a motion recognizing the bench by the park pond as a Bench of Civic Merit.", "Mr. Pell filed the request. Fern seconded."],
    ["I've started reading everything the Mayor signed this year. Out loud. To Fern. Fern is appalled, in the way plants are.", "That big chair says BACK IN 5 MINUTES. If it ever needs somebody who's actually here, I own a pencil. Pencils are most of the job."],
  ])(g);
}

// Mayor Johnson: silver pompadour, red sash, campaign smile, speaks in ribbon-cuttings. Untouchable (for now).
function* mayorJohnson(g) {
  if (!g.flag('conspiracy.rezoning') || g.flag('ch5.rot.johnson_asked')) {
    return yield* rot('Mayor Johnson', 'johnson', [
      ["Constituents! Wonderful! I hereby declare this conversation... OPEN!", '(He mimes cutting a ribbon with a pair of enormous ceremonial scissors. The scissors are real. He brought them.)'],
      ["Every great city is built one ribbon at a time. I've cut four hundred and twelve.", 'I keep the little pieces. I have a room.'],
      ['Have you met Councilwoman Ashby? Lovely woman. Reads things. Very thorough.', 'Too thorough, some say. I say it. I am some.'],
    ])(g);
  }
  g.state.set('ch5.rot.johnson_asked', true);
  yield g.say('Mayor Johnson', 'Constituents! Wonderful! I hereby declare this conversation... OPEN!');
  yield g.say('Shelly', 'We read Order 77-R. The park.');
  yield g.say('Mayor Johnson', [
    "Ah, the park! Lovely park. Very ribbon-worthy. I've cut three ribbons there.",
    "And soon I'll cut one more, on something much taller. Bellwether Heights. I mean — the heights of civic pride. Smile!",
  ]);
  yield g.flash();
  yield g.say(null, '(He has taken a photo with you. You were not ready. He was. He is always ready.)');
  yield* chime(g, 'pip', "Same smile. He had that smile at the handshake. Who smiles at a handshake?");
  yield g.say('Mayor Johnson', 'Must dash! Somewhere in this city, a ribbon is waiting. They always are.');
  yield* chime(g, 'spike', 'He did not deny it.');
  yield g.say('Shelly', 'No. He did not.');
}

function* issuePermit(g) {
  if (g.flag('ch5.ticket')) {
    yield g.say('Doris', 'Now serving... nine million, one hundred and thirteen.');
    yield g.say('Shelly', '...That is us.');
    yield* chime(g, 'hazel', "WE'RE NINE MILLION ONE HUNDRED AND THIRTEEN! THAT'S US! I'VE NEVER BEEN A NUMBER BEFORE!");
  } else {
    yield g.say('Doris', ["Returning applicants don't need a number. That rule is new.", 'I made it just now. I am allowed to do that. Nobody has ever checked.']);
  }
  yield g.say('Doris', 'Form 27B/6. Let me see.');
  yield g.say('Doris', [
    "Pigeon Union. That's Big Sal's foot. Legible.",
    'Subway Notary. ...This seal rhymes. Acceptable.',
    'Raccoon Municipal Government. The City does not recognize the Raccoon Municipal Government.',
    '...But that is a very nicely done stamp.',
  ]);
  yield g.wait(0.6);
  yield g.flash();
  yield g.say('Doris', 'APPROVED.');
  for (const id of ['stamp_union', 'stamp_notary', 'stamp_raccoon', 'cityhall_ticket']) if (g.has(id)) g.take(id);
  if (!g.has('permit')) g.state.give('permit');
  g.set('ch5.permit');
  yield g.say(null, ['Doris stamps APPROVED across the top of Form 27B/6, right between Big Sal\'s foot and the raccoon paw.', 'It is a real construction permit now. It feels heavier. It is not heavier.']);
  if (!g.flag('conspiracy.rezoning')) yield* rezoningReveal(g, true);
  else {
    yield g.say('Doris', 'Site permits go out with the current zoning order stapled to the back. Procedure.');
    yield g.say(null, "Ka-chunk. It's ORDER 77-R, the one from the archives. Signed by the Mayor. Dated three weeks before the park was \"unsafe.\"");
    yield g.say('Doris', ["I just staple.", '(She looks at the date. Then at Shelly.) But I can count.']);
  }
  yield g.say('Doris', [
    'One more thing. Permits for the Lumen site are inspected on arrival by site security.',
    "That's Officer Grumble. He's on days at the precinct.",
  ]);
  yield* chime(g, 'spike', 'The man who reads bags.');
  yield g.say('Doris', 'He will read this too. Every word. Good luck.');
  yield* objective(g);
}

function* doris(g) {
  if (g.flag('ch5.permit')) {
    return yield* rot('Doris', 'doris_after', [
      "Your permit is valid until it isn't. That's on the back.",
      ["Mr. Pell came back this morning to file a second compliment. About me.", "I've worked here thirty-one years. I put it in a frame. The frame needed a form."],
      ["The raccoons were here again. They brought me a muffin.", "I've filed it under 'Gifts, Municipal, Unrecognized.' It was a good muffin."],
      ["There's a Doris at the pigeon union. Records. We've never met.", 'We send each other forms at Christmas.'],
    ])(g);
  }
  if (!g.flag('ch5.started')) {
    if (!g.flag('ch5.ticket')) return yield g.say('Doris', ['City Hall, Window One.', 'Please take a number. The machine is by the stairs to the archives.', 'Numbers are free. Service is also free. Eventually is included at no extra charge.']);
    return yield g.say('Doris', ['Now serving number four.', "(She says it the way people say 'nice weather.' She has said it many, many times.)"]);
  }
  if (!g.flag('ch5.form')) {
    if (g.flag('ch5.gotTicket4')) return yield* serveFour(g);
    if (!g.flag('ch5.ticket')) {
      yield g.say('Doris', ['City Hall, Window One. How can the City help y—', "Oh. You don't have a number.", "Please take a number. The machine is by the stairs. I'll be right here. I am always right here."]);
      if (!g.flag('ch5.metClerk')) { g.set('ch5.metClerk'); yield* objective(g); }
      return;
    }
    g.set('ch5.metClerk');
    yield g.say('Doris', 'Now serving number four.');
    yield g.say('Shelly', 'We are nine million, one hundred and thirteen.');
    yield g.say('Doris', 'Then you are not number four.');
    const i = yield g.ask('Doris', 'Is there anything else?', ['Wait', 'Ask about number four', 'Leave']);
    if (i === 0) {
      yield g.fade('out', 0.6); yield g.wait(1.0); yield g.fade('in', 0.6);
      yield g.say(null, ['Shelly waited.', 'Shelly is extremely good at waiting. She once waited out an entire winter, on purpose.', 'Nothing happened. Beautifully.']);
      yield* chime(g, 'hazel', "I aged. I physically aged. I found a gray hair. I've named it. It's called Gerald. No. Gerald's taken. Gerald Two.");
    } else if (i === 1) {
      yield g.say('Doris', ['Number four stepped out in March of 1997.', 'We cannot serve number five until we have served number four. That is procedure.', "Mr. Pell is number five. He's right there. He'll tell you about it. He tells everyone. It's the highlight of his day."]);
      if (!g.flag('ch5.askedFour')) { g.set('ch5.askedFour'); yield* objective(g); }
    }
    return;
  }
  if (!allStamps(g)) {
    const n = stampCount(g);
    yield g.say('Doris', [
      `Form 27B/6 requires three stamps. You have ${['none', 'one', 'two'][n]}.`,
      n === 2 ? 'Two is very close to three. It is also, legally, not three.' : 'The Union is on the rooftops. The Notary is under the subway. The raccoons are on the third floor, being patient.',
    ]);
    return yield* objective(g);
  }
  yield* issuePermit(g);
}

function* pell(g) {
  if (!g.flag('ch5.started')) return yield g.say('Mr. Pell', ["I've been in line since March of 1997.", "Don't feel sorry for me. I've got a system. Stand, think about soup, shift my weight. Repeat."]);
  if (g.flag('ch5.gotTicket4')) return yield g.say('Mr. Pell', ['Is that — is that ticket FOUR?', "Don't show me. I'm number five. I've never had to be ready for anything. Show HER. Window One. Go. GO."]);
  yield g.say('Mr. Pell', [
    'Hello. Pell. Dennis Pell. Number five.',
    "Mornings I feed a pigeon in the park. Then I come here and I'm number five. A man should have two things to be patient about.",
    "I've been number five since March the eleventh, 1997.",
    "Number four was a fellow in a plaid cap. Nice fellow. He said, 'Hold my place, I have to feed the meter.' And he went out that door.",
    "And they can't serve five until they've served four. That's procedure. I respect procedure.",
  ]);
  yield g.say('Shelly', 'Where is number four now?');
  yield g.say('Mr. Pell', [
    'Oh, he moved to Arizona. Sends a card at Christmas. Lovely cards. Cactus in a Santa hat, mostly.',
    'But he dropped his ticket on the steps on the way out. I watched it blow away.',
    "If anybody found it, they'd have turned it in to the police. That's what you're supposed to do with a found thing.",
  ]);
  yield* chime(g, 'hazel', 'A LOST OBJECT. Finding lost objects is my ENTIRE skill set. Ask me where any of my acorns are. Any of them.');
  if (!g.flag('ch5.needTicket4')) { g.set('ch5.needTicket4'); g.set('ch5.askedFour'); yield* objective(g); }
}

// the line. [pre-ch5 / still stuck, line is moving (after Pell is served)]
const queueTalk = (who, stuck, moving) => function* (g) {
  yield g.say(who, val(g, g.flag('ch5.dennisDone') ? moving : stuck));
};

function* trashley(g) {
  if (g.flag('ch5.stampRaccoon')) {
    return yield* rot('Mayor Trashley', 'trashley', [
      ['The Raccoon Municipal Government thanks you for your participation in civic life.', 'Your comment has been entered into the record. The record is a pizza box. We flattened it for the occasion.'],
      ["I've been yielding my time to myself for three hours. It's going wonderfully. Nobody has interrupted once."],
      ["Councilmember Fern hasn't voted against us yet. I'm counting that as support.", 'I am counting a lot of things as support. That is politics.'],
    ])(g);
  }
  yield g.say('Mayor Trashley', [
    '—and FURTHERMORE, the Raccoon Municipal Government formally requests recognition by the City of Bellwether, on the grounds that we have a tax code, a seal, a Hall, and excellent attendance.',
    'I yield the remainder of my time to... myself.',
  ]);
  yield g.say(null, 'The council is asleep. Councilmember Fern rustles slightly in the air conditioning.');
  yield g.emote('trashley', '!');
  yield g.say('Mayor Trashley', ['Pip! Business partner! Debtor! And friends of Pip!', "You're here for public comment? Wonderful. Nobody has ever been here for public comment."]);
  yield g.say('Shelly', 'We need a stamp.');
  yield g.say('Mayor Trashley', [
    'A STAMP. From the Raccoon Municipal Government. On a CITY form.',
    'Do you understand what this means? It means the City is asking US for approval.',
    "That's recognition. That's practically a treaty.",
  ]);
  yield* chime(g, 'spike', "It's a form.");
  yield g.say('Mayor Trashley', ['Every treaty starts as a form, hedgehog.', 'Of course, there is a stamping fee. For friends of the government: zero coins, plus one public comment, entered into the record.']);
  const i = yield g.ask('Mayor Trashley', 'The floor recognizes the turtle. Public comment?', ['Thank you for your service.', 'Please stop taxing Pip.', 'Your trash is very well organized.']);
  if (i === 0) {
    yield g.say('Mayor Trashley', '...Twice. Twice now, from the same turtle. I need a moment. I need — somebody write that down. Somebody write it on something clean.');
  } else if (i === 1) {
    yield g.say('Mayor Trashley', 'Motion noted. Motion denied. Pip, you now owe four coins in late fees on your forty coins.');
    yield* chime(g, 'pip', 'Put it on my tab.');
    yield g.say('Mayor Trashley', 'You ARE the tab, Pip.');
  } else {
    yield g.say('Mayor Trashley', ["It is. It IS. Sorted by smell, then by season, then by sentimental value.", "Finally, a constituent with taste."]);
  }
  yield g.say(null, 'Mayor Trashley produces the official seal of the Raccoon Municipal Government. It is a bottle cap. He breathes on it, solemnly.');
  yield g.shake(0.25, 2);
  yield g.say(null, "KA-CHUNK. A small, perfect raccoon paw print, ringed with the words WE WERE HERE FIRST.");
  g.set('ch5.stampRaccoon');
  yield g.give('stamp_raccoon');
  yield g.say('Mayor Trashley', ['Tell the clerk the Raccoon Municipal Government says hello.', "Tell her we'll be back tomorrow. And the day after. We have nothing but time. Time, and a lot of very good pizza boxes."]);
  yield* objective(g);
}

// ============================================================== PRECINCT scripts
function* lostAndFound(g, viaSarge) {
  if (g.flag('ch5.gotTicket4')) {
    return yield g.say(null, 'LOST & FOUND. One mitten. A single roller skate. A bowling trophy (3rd place). A small box labeled OPTIMISM, UNCLAIMED.');
  }
  if (!g.flag('ch5.needTicket4')) {
    return yield g.say(null, ['LOST & FOUND. Shelves of lost things, each with a little paper tag.', 'One mitten. A single roller skate. A bowling trophy (3rd place). A lot of small paper things in envelopes.', "Nothing you're looking for. Unless you've lost a left mitten. In which case: pick one."]);
  }
  if (!viaSarge) yield g.say(null, "The lost and found shelf is behind the counter. You'd better ask the sergeant.");
  yield g.say('Sgt. Pruitt', "Lost and found? Sure. What'd you lose?");
  yield g.say('Shelly', 'A ticket. Number four. City Hall. March, 1997.');
  yield g.say('Sgt. Pruitt', ['...Ha. Okay. Hang on.', '1997... 1997... mitten, mitten, skate, mitten, a single tap shoe, mitten...']);
  yield g.wait(0.8);
  yield g.say('Sgt. Pruitt', [
    'Huh.',
    "'City Hall waiting ticket, number four. Found on the steps of City Hall, March eleventh, 1997. Turned in by: one pigeon.'",
    "Nobody knew what to do with it. So we kept it. That's most of police work, honestly. Keeping things.",
  ]);
  g.set('ch5.gotTicket4');
  yield g.give('cityhall_ticket4');
  yield* chime(g, 'hazel', "A PIGEON turned it in? Pigeons STOLE Steven, but they hand in TICKETS? ...I have complicated feelings about pigeons.");
  yield* objective(g);
}

function* pruitt(g) {
  if (g.flag('ch5.needTicket4') && !g.flag('ch5.gotTicket4')) return yield* lostAndFound(g, true);
  yield* rot('Sgt. Pruitt', 'pruitt' + stage(g), [
    [
      ['Bellwether Precinct. Front desk. What can I do for you?', "If it's about a goose in a crown: we know. We have a file. The file has a crown on it now."],
      ["Officer Grumble's in back. He's... having a day.", 'He is always having a day.'],
      ['We used to get one weird call a week. A cat in a tree. A man in a tree. That sort of thing.', 'Now the trees are the ones calling.'],
    ],
    [
      ["Grumble's office is through the back, past the bullpen. Knock first. He likes knocking. It's predictable."],
      ['Permit for the Lumen site? That goes through City Hall. Everything goes through City Hall.', 'Some things never come back out.'],
      ['Lost and found is right behind me, if you lose anything. Or find anything. Or want to look at a mitten.', "We have nine hundred mittens. All lefts. Somewhere there's a precinct with nine hundred rights, just as confused as we are."],
    ],
    [
      ['Grumble put in for a personal day. First one in fourteen years.', "He's already planned it. Crossword. Soup. He showed me the soup."],
      ["Quiet morning. A goose came in to report his crown missing. It was on his head. We filed it anyway. Felt good to close one."],
    ],
  ][g.flag('ch5.grumbleBeaten') ? 2 : stage(g)])(g);
}

function* grumbleBoss(g) {
  yield g.say('Shelly', 'We have a permit.');
  yield g.say('Officer Grumble', "Let's see it.");
  yield g.say(null, 'Officer Grumble reads the permit. He reads the front. He reads the back. He holds it up to the light. He reads the light.');
  yield g.wait(0.8);
  yield g.say('Officer Grumble', [
    'Pigeon Union stamp. Fine.',
    'Notary seal. Rhymes. Fine.',
    'Raccoon Municipal Government. Which is not a government. ...Fine.',
    "Form's fine.",
  ]);
  yield g.wait(0.7);
  yield g.say('Officer Grumble', "I just don't like it.");
  yield g.emote('hazel', '💢');
  yield* chime(g, 'hazel', "You don't LIKE it?! We waited in LINE! There was a man from NINETEEN NINETY-SEVEN!");
  yield g.say('Officer Grumble', [
    "Fourteen years on the force. This month I've seen a goose in a crown. Gnomes on strike. A hamster with a business.",
    'Every day, something weird.',
    'And today four animals walk into my precinct with a PERFECT FORM.',
    "That's the weirdest thing yet. I'm going to have to resist it.",
  ]);
  yield* chime(g, 'pip', 'My business license is pending, for the record.');
  const r = yield g.battle('grumble');
  if (r !== 'win') return;
  yield g.say(null, 'Officer Grumble sits down heavily. He looks up at the sign on the wall: DAYS WITHOUT ANYTHING WEIRD: 0.');
  yield g.say('Officer Grumble', [
    'I only wanted one day where nothing weird happened. One.',
    "I had it all planned. Crossword. Soup. Nobody wearing a hat that isn't theirs.",
  ]);
  yield g.say('Shelly', '...Tomorrow, maybe.');
  yield g.say('Officer Grumble', 'Yeah. Maybe.');
  yield g.say(null, [
    'Officer Grumble turns the permit over. The zoning order is stapled to the back. He reads it.',
    'He looks up at the PARK CLOSED notice pinned to his corkboard. He reads that too. Then the date on each.',
  ]);
  yield g.wait(0.9);
  yield g.say(null, 'He says nothing. He takes a small notebook from his shirt pocket, writes something down, and underlines it twice.');
  g.set('conspiracy.grumbleNotes');
  g.set('ch5.grumbleBeaten');
  yield g.wait(0.6);
  yield g.say(null, 'Then he flips the notebook to another page. An older page. It has been underlined a lot.');
  yield g.say('Officer Grumble', [
    "This next part is off the record. I'm on my break. I'm doing a crossword. I'm not talking to anybody.",
    'Two nights a week I stand at the Site One gate for Lumen. And every night, at two a.m., a Korvac Foods van comes through.',
    "It comes from Green Shire. From the Chief Ranger's house, on Hedgerow Court. Goes in heavy. Comes out heavy. I wave it through. I hate waving it through.",
  ]);
  yield* chime(g, 'pip', "Thorne's house! I LIVED there! In a cage! Every night at two, beep, beep, beep, in the garage. I thought it was a really slow dream.");
  if (g.flag('thorne.hatchSeen')) yield* chime(g, 'hazel', 'The HATCH! In the garage floor! Warm! Humming! It smelled like VINEGAR, Shelly!');
  yield g.say('Officer Grumble', [
    "I can't search a Chief Ranger's house. Not without a warrant. And no judge in this town signs a warrant against Thorne.",
    '...Animals, on the other hand, do not need a warrant.',
  ]);
  yield g.say('Shelly', '...We are animals.');
  yield g.say('Officer Grumble', ["I didn't say anything. Seven across: 'garage.' Six letters.", "The site gate stays shut until I've heard what's in that garage. Go and look. Then come and tell me. Quietly."]);
  yield* chime(g, 'spike', 'A man who solves crimes through crossword clues. I have misjudged him.');
  g.set('ch5.tip');
  yield* objective(g);
}

function* grumble(g) {
  const s = stage(g);
  if (s === 2) {
    return yield* rot('Officer Grumble', 'grumble_after', [
      ['Seven across. Seven letters. "Thing that is not weird." ...I have been on this one for an hour.'],
      ["Days without anything weird: 0. I've stopped changing the sign. The sign has made its point."],
      ['If you see the goose, tell him the crown is fine. I looked it up. No ordinance against crowns.', "I checked twice. I wanted there to be one."],
      ...(g.flag('lab.grumble') ? [["Dr. Brine's in holding. He has agreed to everything. Including two things I hadn't asked yet.", "I've started asking him questions just to hear somebody say yes. It isn't healthy. I'll stop Thursday."]] : []),
    ])(g);
  }
  if (s === 0) {
    return yield g.say('Officer Grumble', ['Officer Grumble. This is a precinct.', "Nothing weird happens in a precinct. That's the idea, anyway.", "...Please don't touch the sign."]);
  }
  if (g.flag('ch5.grumbleBeaten')) {   // Ch5 part 2: the gate waits for the garage
    return yield* rot('Officer Grumble', 'grumble_tip', [
      ["The gate stays shut until I hear what's in that garage.", "Hedgerow Court, Green Shire. North, through the park. I didn't say that. I'm doing a crossword."],
      ['Four letters, "a ranger\'s hiding place." ...H. A. T. C. Hm. That doesn\'t fit. Something will.'],
      ["If anyone asks, I haven't seen you since the permit. If anyone asks about the permit, I haven't seen that either.", 'Please go. Quietly. Quietly is my favourite way.'],
    ])(g);
  }
  if (g.flag('ch5.permit')) return yield* grumbleBoss(g);
  if (!g.flag('ch5.metGrumble')) {
    g.set('ch5.metGrumble');
    yield g.say('Officer Grumble', [
      'Grumble. Officer Grumble.',
      'Days: precinct. Nights: Lumen Development security, Site One, west gate. Weekends I sleep. Ideally.',
    ]);
    yield g.say('Shelly', 'We need to get onto the construction site. Our friend may be there.');
    yield g.say('Officer Grumble', [
      'Everybody wants on the site. Reporters. Protesters. A man with a metal detector who swears the ground beeped back.',
      'Nobody gets on the site without a permit.',
    ]);
    yield* chime(g, 'hazel', 'Where do we GET a permit?! Tell us! Quickly! In as few words as possible!');
    yield g.say('Officer Grumble', ['City Hall. Form 27B/6. The clerk will explain.', 'The clerk loves to explain.']);
    yield* chime(g, 'spike', 'And if we bring you one?');
    yield g.say('Officer Grumble', ["Then I'll read it.", 'Carefully.']);
    yield g.say(null, 'He nods at a sign on the wall behind him. DAYS WITHOUT ANYTHING WEIRD: 0.');
    yield g.say('Officer Grumble', "See that? It has never said anything else. I'd like it to, someday. So — no funny business.");
    return yield* objective(g);
  }
  yield* rot('Officer Grumble', 'grumble_mid', [
    g.flag('ch5.form') ? ["Three stamps. Union, notary, raccoons.", "I'm aware of what I just said."] : ['City Hall. Form 27B/6. Take a number.', "I'd wish you luck, but I don't want to encourage anything."],
    ['Still here?', "I'm doing a crossword. Don't tell me any answers. Last time somebody told me an answer I had to fill out an incident report on myself."],
    ["You know what the best kind of day is? The kind nobody writes a report about.", "I haven't had one in a month."],
  ])(g);
}

// ============================================================== SUBWAY scripts
function* notary(g) {
  const s = stage(g);
  if (g.flag('ch5.stampNotary')) {
    return yield* rot('The Notary', 'notary_after', [
      ["Mind the gap, and mind the hum;", "I'll notarize whatever's to come."],
      ["The last train left in seventy-four.", "It didn't say goodbye. I'm still a little sore."],
      ["Some machines dream of being phones.", "I dream of witnessing mortgage loans."],
      ["You've got a friend down there, I've heard.", "Be gentle with it. It's lost for words."],
    ])(g);
  }
  if (s === 0 || !g.flag('ch5.form')) {
    return yield g.say('The Notary', [
      "Hello, hello, and how do you do? I'm a Notary Public. And a snack machine, too.",
      g.flag('ch5.started') ? "No form? No stamp. That's how it's done. Come back with a document — the right one, hon." : "No form? No stamp. That's how it's done. Come back with a document. Bring more than one.",
    ]);
  }
  yield g.say('The Notary', ['A form! A FORM! Oh, joyous day!', 'Please state your name, and the fee you will pay.']);
  yield g.say('Shelly', 'Shelly. ...What fee?');
  yield g.say('The Notary', 'One coin, inserted in the slot. A notary\'s work is not for naught.');
  yield* chime(g, 'pip', "I've got a coin. I always have a coin. That's rule one of business.");
  g.coins(-1);
  yield g.say(null, 'Clink.');
  yield g.shake(0.6, 2);
  yield g.say('The Notary', ['Thank you, thank y— the ground — the GROUND —', "There's something humming all around..."]);
  yield g.shake(0.8, 3);
  yield g.say('The Notary', ['It hums so low. It hums so sore.', 'I cannot stamp. I\'ll stamp NO MORE!', 'DISPENSING: EVERYTHING!!']);
  const r = yield g.battle('vending');
  if (r !== 'win') return;
  yield g.say('The Notary', ['...My coils are cool. My lights are steady.', 'Your form, please. I am notary-ready.']);
  yield g.say('The Notary', ['I hereby witness, sign, and seal:', 'this form is filled, and these friends are real.']);
  yield g.shake(0.25, 2);
  yield g.say(null, 'KA-CHUNK. A round gold seal. Around the edge, in tiny letters: SIGNED AND SEALED AND ALSO, A SNACK.');
  g.set('ch5.stampNotary');
  yield g.give('stamp_notary');
  yield g.say('The Notary', ["The hum is quieter with friends near.", "Take a drink. It's been stuck in here a year."]);
  yield g.give('energy');
  yield* objective(g);
}

function* earlTalk(g) {
  if (!g.flag('ch5.started')) return yield g.say('Earl', ['Maintenance tunnels. Closed.', 'The rats are having some kind of meeting down there. I don\'t want to interrupt. It sounded important.']);
  if (g.flag('ch5.stampNotary')) return yield g.say('Earl', ['You went down there? To the old Bellwether Avenue station?', "And it stamped your thing? Huh. It just rhymes at me. Last week it called me 'Earl the Pearl.' I didn't hate it."]);
  yield g.say('Earl', [
    "Old Bellwether Avenue station? Down the tunnel, keep going till it gets old.",
    "There's a vending machine down there that's dead certain it's a notary. Don't know how it got the idea. Don't know how it got the stamp.",
    "Rats and skate kids in the tunnels. The rats'll take your snacks. The skate kids'll take your snacks and call you 'sir' while they do it. That one stings.",
  ]);
}

// ============================================================== ROOFTOP scripts
function* sal(g) {
  if (g.flag('ch5.stampUnion')) {
    return yield* rot('Big Sal', 'sal_after', [
      ["You find out what's hurtin' down there, turtle, you tell the Local.", "We'll walk out for it. Whatever it is."],
      ["Lou got his bell. It's a jingle bell off a cat collar. He rings it at himself. Morale is up."],
      ["Ground's been quieter since you came up here. Coulda been you. Coulda been the weather.", "I'm choosin' to think it was you."],
    ])(g);
  }
  if (!g.flag('ch5.started')) {
    return yield g.say('Big Sal', ['Rooftop Flock Local 212. Big Sal, president.', "We're on break. Come back after the break.", 'The break is ongoing.']);
  }
  if (!g.flag('ch5.form')) {
    return yield g.say('Big Sal', ['You got a grievance? Put it in writing.', "On a form. A real one, from downstairs. Napkins don't count. Lou tried a napkin. We still talk about the napkin."]);
  }
  const q = quorum(g);
  if (!g.flag('roof.metSal')) {
    g.set('roof.metSal');
    yield g.say('Big Sal', [
      "Well, well. A turtle with paperwork.",
      'Form 27B/6. You want the Union stamp.',
      "Here's the thing, sweetheart. The Local don't stamp nothin' without a vote. And there's no vote without a quorum.",
      "Quorum is three members. I got... me. Everybody else is on break.",
    ]);
    yield* chime(g, 'hazel', 'Where ARE they? Point! Point with your whole wing!');
    yield g.say('Big Sal', [
      'Dot is on her 2:15 by the water tower. Lou is sulkin\' in the coop, up on the north roof. Frankie is on a sit-down at the antenna.',
      "Get 'em here, and we'll talk. Union rules.",
    ]);
    return yield* objective(g);
  }
  if (q < 3) {
    const missing = [['roof.dot', 'Dot (water tower)'], ['roof.lou', 'Lou (the coop, north roof)'], ['roof.frankie', 'Frankie (the antenna)']].filter(([f]) => !g.flag(f)).map(([, t]) => t);
    yield g.say('Big Sal', [
      ["Quorum's three. I got nobody. Just me and the gavel, and the gavel don't vote. I asked.", "Quorum's three. I got one. One pigeon standin' in a room ain't a union. It's a guy waitin' for a bus.", "Quorum's three. I got two. Two's a duet. You can't run a labor movement on a duet."][q],
      `Still missin': ${missing.join(', ')}.`,
    ]);
    return yield* objective(g);
  }
  // the meeting
  yield g.say('Big Sal', 'This meeting of Rooftop Flock Local 212 is called to order. Roll call.');
  yield g.say('Dot', 'Present.');
  yield g.say('Lou', 'Present. Under protest.');
  yield g.say('Frankie', 'Here. Procedurally satisfied. Here.');
  yield g.say('Big Sal', "We got quorum. Chair recognizes... the turtle.");
  yield g.say('Shelly', "We need the Union's stamp. On Form 27B/6.");
  yield g.say('Big Sal', [
    'Construction permit. For the Lumen site.',
    'You know what that site is, turtle? That\'s where the humming started.',
    "Nine days now, the whole roof's been humming. Can't sleep. Can't coo right. We figured something's under attack.",
    "So we organized. Only way we know how to protect anything.",
  ]);
  yield* chime(g, 'hazel', "We're trying to HELP the humming! It's the park! It's saying ow! We're the good guys! Probably! Mostly!");
  yield g.say('Big Sal', [
    "Maybe. But the Local don't stamp nothin' without a negotiation.",
    "And the Local don't negotiate without a little... friction. It's in the bylaws. Article Nine. Just says 'Friction.'",
  ]);
  const r = yield g.battle('bigsal');
  if (r !== 'win') return;
  yield g.say('Big Sal', ["...Okay. Okay. That's a good negotiation. You'd make a heck of a shop steward, turtle.", "All in favor of stampin' the turtle's form?"]);
  yield g.say('Dot', 'Aye.');
  yield g.say('Frankie', 'Aye.');
  yield g.say('Lou', 'Aye. ...Can we discuss the bell now?');
  yield g.say('Big Sal', "Motion carries. Bell's tabled.");
  yield g.say(null, 'Big Sal steps into an ink pad and stamps Form 27B/6 with his whole foot.');
  g.set('ch5.stampUnion');
  yield g.give('stamp_union');
  if (g.flag('suburb.metGnorman')) {
    yield g.say('Shelly', 'Gnorman of Local 9 says hi.');
    yield g.say('Big Sal', ['...Gnorman. Ceramic guy. Solid.', 'Tell him hi back. It means hi.']);
  }
  yield g.say('Big Sal', ["You find out what's hurtin' down there, turtle, you tell the Local.", "We'll walk out for it. Whatever it is."]);
  yield* objective(g);
}

function* dot(g) {
  if (!g.flag('roof.metSal') || !g.flag('ch5.form')) {
    return yield* rot('Dot', 'dot0', [
      ["I'm on my 2:15. It's a fifteen-minute break.", "It's been going since Tuesday."],
      ['After this, I got my 2:30. Which is a break from the 2:15.', "It's all in the schedule. The schedule is beautiful. Sal had it laminated. Twice."],
    ])(g);
  }
  yield g.say('Dot', [
    "Sal wants a quorum? On my BREAK?",
    "Union rules, hon. I finish my break, then I go. My break ends when I've had a nice sit. Not before.",
  ]);
  const i = yield g.ask('Dot', "So what's it gonna be?", ['Sit with her', "Tell her it's urgent"]);
  if (i === 1) {
    yield g.say('Dot', "Everything's urgent. That's why we got breaks.");
    return;
  }
  yield g.fade('out', 0.6);
  yield g.wait(0.9);
  yield g.fade('in', 0.6);
  yield g.say(null, ['Shelly sat with Dot on the edge of the water tower deck. They watched the city for a while.', 'A cloud went by. Then another cloud. It was, honestly, a very good break.']);
  yield g.say('Dot', ["...Okay. That was a good break. You're a natural, turtle.", "I'll go see what Sal wants."]);
  yield g.say(null, 'Dot flaps off toward the union hall.');
  g.set('roof.dot');
  yield* objective(g);
}

function* lou(g) {
  if (!g.flag('roof.metSal') || !g.flag('ch5.form')) {
    return yield g.say('Lou', ["I'm not on break. I'm sulkin'. It's not in the bylaws. That's what makes it a sulk.", "Leave me alone. Actually — no, stay a bit. But don't talk."]);
  }
  yield g.say('Lou', [
    "I'm not goin' to the meeting.",
    'Last meeting, I made a motion, and nobody seconded it. Nobody. Not even Dot, and Dot seconds everything.',
  ]);
  yield g.say('Shelly', 'What was the motion?');
  yield g.say('Lou', "That we get a little bell. For the coop. Like a doorbell. So people knock.");
  const opts = ['Second the motion', 'Leave him be'];
  if (g.has('birdseed')) opts.splice(1, 0, 'Offer birdseed');
  const i = yield g.ask('Lou', '...Well?', opts);
  const pick = opts[i];
  if (pick === 'Leave him be') return yield g.say('Lou', "Yeah. Go on. Leave. ...Didn't even knock on the way out. Nobody ever knocks. That's my whole point.");
  if (pick === 'Offer birdseed') {
    g.take('birdseed');
    yield g.say('Lou', ["...For me? Nobody brings me anything. Usually I'm the one bringin' the crusts.", 'Okay. Okay, okay. I\'ll come to the stupid meeting.']);
  } else {
    yield g.say('Lou', "You'd second it? ...You're not even in the union.");
    yield* chime(g, 'pip', "I'll join. I join everything. I'm in four clubs and I founded two of them this morning.");
    yield g.say('Lou', "That's — that's a quorum-adjacent gesture, is what that is. All right. I'll come.");
  }
  yield g.say(null, 'Lou flaps off toward the union hall, looking about three ounces lighter.');
  g.set('roof.lou');
  yield* objective(g);
}

function* frankie(g) {
  if (!g.flag('roof.metSal') || !g.flag('ch5.form')) {
    return yield g.say('Frankie', ["I'm on a sit-down break.", "It's like a strike, but with snacks. Very popular. We're thinkin' of franchisin' it."]);
  }
  yield g.say('Frankie', [
    'Sal wants me at the meeting? Sure. Sure.',
    'But you gotta go through the grievance procedure, pal.',
  ]);
  yield g.say('Shelly', 'What is the grievance procedure?');
  yield g.say('Frankie', "Me and the boys. Bit of a scuffle. Very formal. Very procedural. Ready?");
  const i = yield g.ask('Frankie', 'Start the grievance procedure?', ['Ready', 'Not yet']);
  if (i !== 0) return yield g.say('Frankie', "Take your time. Grievances keep. I got one from 2009 in the fridge. Still good. Little crusty.");
  const r = yield g.battle('rooftop_grievance');
  if (r !== 'win') return;
  yield g.say('Frankie', ["Grievance resolved. Beautiful procedure. Textbook.", "I'll be there. Tell Sal I'm comin'. Tell him I'm walkin' with dignity."]);
  yield g.say(null, 'Frankie and the boys flap off toward the union hall.');
  g.set('roof.frankie');
  yield* objective(g);
}

// ============================================================== CITY HALL map
function buildLobby(m) {
    // ---------------------------------------------------------- 1F LOBBY (x2..27, y24..42)
    room(m, 2, 24, 26, 19, T.TILE, 'plain');
    m.rect(T.OFFICE, 9, 26, 12, 2);                 // clerks' side
    m.rect(T.CARPET, 14, 30, 2, 14);                // runner to the doors (y43 = doorway)
    m.warp(14, 43, 2, 1, 'city', 'fromCityHall');
    m.spawn('entrance', 14, 41, 'up'); m.start(14, 41, 'up');
    rug(m, 13, 41, 4, 2, '#3a5a9a');
    // clerk counter (windows 1..7) + side partitions
    P(m, 'counter', 8, 28, { w: 14, dx: -8, color: '#8a5a38', top: '#e8dcc0', solid: false });
    m.solid(8, 28, 14, 1);
    m.solid(8, 26, 1, 2); m.solid(21, 26, 1, 2);
    P(m, 'bookshelf', 8, 27, { solid: false, seed: 3 }); P(m, 'bookshelf', 21, 27, { solid: false, seed: 8 });
    for (const x of [10, 15, 19]) P(m, 'register', x, 28, { solid: false });
    P(m, 'printer', 12, 27); P(m, 'watercooler', 17, 26);
    P(m, ['window'], 11, 25, { curtain: '#6a8ac8', solid: false });
    P(m, ['window'], 18, 25, { curtain: '#6a8ac8', solid: false });
    P(m, ['window'], 5, 25, { curtain: '#c8a050', solid: false });
    // stairs: up to 2F (right), down to B1 archives (left), and an elevator that's had a day
    P(m, 'door_in', 25, 25, { dx: 8, color: '#6a7a9a', solid: false });
    m.warp(25, 26, 2, 1, 'city_hall_2f', 'f2');
    m.spawn('f1', 25, 28, 'down');
    P(m, 'door_in', 2, 25, { dx: 8, color: '#5a5a6a', solid: false });
    m.warp(2, 26, 2, 1, 'city_hall_b1', 'b1');
    m.spawn('f1b', 3, 28, 'down');
    P(m, 'elevator', 22, 25, { dx: 8, solid: false });
    m.check(22, 25, ex(['The elevator. A sign says OUT OF ORDER — SINCE 1997 — WE APOLOGIZE FOR THE INCONVENIENCE.', 'Under it, a newer sign: WE CONTINUE TO APOLOGIZE.']), { w: 2 });
    m.check(4, 25, ex(['A framed photo: THE BELLWETHER CITY HALL STAFF, 1997.', 'Everyone is smiling. Window One is in the background. Even then, there was a line.']));
    // NOW SERVING display + take-a-number machine
    P(m, 'tv', 6, 26, { solid: true });
    m.check(6, 26, nowServing); m.check(6, 25, nowServing);
    P(m, ['newsbox', 'vending'], 7, 29, { color: '#e84a52' }); m.solid(7, 29);
    m.check(7, 29, takeNumber);
    // window checks (only Window One is ever open)
    m.check(14, 28, doris, { w: 2 });
    m.check(9, 28, ex(['WINDOW 7. CLOSED.', 'There is a small cactus on the counter. It has been watered recently. Someone cares.']));
    m.check(11, 28, ex(['WINDOW 6. CLOSED FOR LUNCH.', "The clock on the sign says the lunch began at 12:00. It doesn't say which year."]));
    m.check(12, 28, ex('WINDOW 5. THIS WINDOW IS DECORATIVE.'));
    m.check(17, 28, ex(['WINDOW 3. PLEASE USE WINDOW 2.']));
    m.check(18, 28, ex(['WINDOW 2. PLEASE USE WINDOW 3.']));
    m.check(20, 28, ex(['WINDOW 4. Ron is on the phone. He holds up one finger.', 'He has been holding up one finger for some time.']));
    // waiting chairs (gaps are where folks sit)
    chairs(m, 34, [3, 4, 6, 7, 9, 10, 11], '#5a7ab8');
    chairs(m, 38, [3, 5, 6, 8, 9, 11], '#5a7ab8');
    chairs(m, 34, [18, 19, 21, 22, 24, 25], '#5a7ab8');
    chairs(m, 38, [18, 20, 21, 23, 24], '#5a7ab8');
    // furnishings
    P(m, 'plant', 27, 29); P(m, 'plant', 2, 42); P(m, 'plant', 27, 42); P(m, 'plant', 12, 42); P(m, 'plant', 17, 42);
    P(m, 'flagpole', 11, 41, { colors: ['#4a64c8', '#f4f0e8', '#4a64c8'] });
    P(m, 'flagpole', 18, 41, { colors: ['#e8c040', '#4a8a5a', '#e8c040'] });
    P(m, 'vending', 26, 33, { color: '#4a7ae8' });
    m.check(26, 33, function* (g) { yield g.say(null, 'CITY HALL VENDING. A sticker: "Purchases require Form V-1. Form V-1 is inside the machine."'); yield g.shop('cityhall_vending'); });
    P(m, 'watercooler', 24, 30);
    m.check(24, 30, ex(['A paper cup is taped to the water cooler. On it, in pen: "MR. PELL\'S. DO NOT TAKE."', 'The cup is from 1997. It has never been used. He didn\'t want to lose his place.']));
    P(m, 'noticeboard', 9, 41);
    m.check(9, 41, ex(['CITY HALL DIRECTORY', '1F — Lobby. Windows 1-7. (Window 1 open.)', '2F — Forms & Records. 3F — Council Chambers.', 'B1 — Archives. (Authorized Persons, Archivists, and Possibly a Ghost.)']), { w: 2 });
    P(m, 'bin', 20, 41); P(m, 'bin', 4, 30);
    P(m, 'shelf', 24, 36, { w: 2, dx: -8, seed: 9 });
    m.check(24, 36, ex(['A rack of pamphlets.', '"SO YOU\'RE WAITING." "WAITING: A GUIDE." "WAITING FOR BEGINNERS." "ADVANCED WAITING (1 of 3)."', 'Parts 2 and 3 are not here yet.']), { w: 2 });
    m.bench(3, 41);
    m.phone(26, 40);

    // Window One and friends
    m.npc('doris', 15, 27, { look: LOOK.doris, dir: 'down', talk: doris });
    m.npc('gail', 10, 27, { look: LOOK.gail, dir: 'down', talk: tri('Gail', ['Zzz... form... formmm... (She is asleep. Her name tag says GAIL — WINDOW 6 — ASK ME ABOUT FORMS.)'], ['(Gail is asleep. On her desk, a mug: I WENT TO WINDOW ONE AND ALL I GOT WAS THIS MUG. It is from 1997. It is the only thing anyone ever got.)', 'Zzz... twenty-seven... B... slash... zzz...'], ['(Gail is awake. She looks at the moving line, says "absolutely not," and goes back to sleep.)']) });
    m.npc('ron', 19, 27, { look: LOOK.ron, dir: 'down', talk: rot('Ron', 'ron', [
      ["(Ron covers the phone.) I'm on hold. With us. With City Hall.", "I called to ask a question about the hold music. That was in March."],
      ['(Ron holds up one finger.)', "(It's a very patient finger.)"],
      ["The hold music is the only thing in this building that's ever been updated.", "It's smooth jazz now. Very smooth. I've learned all the parts."],
    ]) });

    // ---- THE LINE (every soul in it has something to say)
    const stuck = s => !s.flag('ch5.permit');
    m.npc('pell', 14, 29, { look: LOOK.pell, dir: 'up', when: s => !s.flag('ch5.dennisDone'), talk: pell });
    m.npc('pell_sat', 7, 38, { look: LOOK.pell, dir: 'down', when: s => s.flag('ch5.dennisDone'), talk: rot('Mr. Pell', 'pell_after', [
      ["I'm just going to sit a bit. The chairs are nice, when you're not waiting.", "I never noticed. Twenty-nine years and I never once sat in one."],
      ["After this I'm going to go look at that pond bench. Then the fountain.", g => g.flag('sq.pell.done') ? "Doug's been doing afternoons alone for twenty-nine years. I owe him a whole sandwich." : "My friend at the fountain's been doing afternoons alone for twenty-nine years. I owe him a whole sandwich."],
      ['Thank you, turtle. Number five thanks you. Number six thanks you too, I expect. She just fainted.'],
    ]) });
    m.npc('q_six', 13, 30, { look: LOOK.marjorie, dir: 'right', when: stuck, talk: queueTalk('Marjorie', ["I'm number six. SIX. I can see the front.", "I've been able to see the front since I had brown hair."], ['They called FOUR. Then FIVE. I am SIX. I am NEXT.', "I've been practicing what to say for twenty-nine years. I forgot it. I'm going to say 'hi.'"]) });
    m.npc('q_fish', 12, 30, { look: LOOK.fisher, dir: 'right', when: stuck, talk: queueTalk('Fisherman', ["I'm here for a fishing license.", "I've since gone fishing several hundred times without one. Don't tell the officer in the hat."], ['Line is MOVING. I might actually get my license.', "Then I'll have to stop fishing illegally. Which was, I'll admit, half the fun."]) });
    m.npc('q_pigeon', 11, 30, { ...PLAIN_PIGEON(), dir: 'right', talk: queueTalk('Pigeon', ['Coo.', '(He is holding ticket #11 in his beak. He seems committed.)'], g => g.flag('ch5.permit') ? ['Coo!', '(He was served. It was a fishing license. He is a pigeon. He is going fishing.)'] : ['Coo! Coo!', '(He is holding ticket #11. They just called #10. He has never been this close to anything.)']) });
    m.npc('q_teen', 10, 30, { look: LOOK.teen, dir: 'right', when: stuck, talk: queueTalk('Teen', ['My mom sent me to renew her parking permit.', 'I was twelve. I have a mustache now. Look at it. LOOK AT IT.'], ["Line's moving?! I have to call my mom. ...She sold the car in 2009. Should I still renew it?"]) });
    m.npc('q_suit', 9, 30, { look: LOOK.suit, dir: 'right', when: stuck, talk: queueTalk('Businessman', ["I'm only here for a minute.", '(He has a cot. And a small potted fern. And a framed photo of the cot.)'], ["See? Only a minute.", "(He is folding up the cot. The fern has grown into a small tree. He is taking the framed photo of the cot home, so he can remember the cot.)"]) });
    m.npc('q_knit', 8, 30, { look: LOOK.knitter, dir: 'right', when: stuck, talk: queueTalk('Knitting Lady', ['I started this sweater the day I got in line. It has eleven sleeves now.', "I'm giving it to the City. The City has a lot of arms. They're all on hold."], ["The line moved and I dropped a stitch. First one in eleven years.", "I'm keeping it. It's a memorial."]) });
    m.npc('q_gnome', 7, 31, { ...critter('gnome'), dir: 'up', when: stuck, talk: queueTalk('Gnome', ['Gnome Local 9, filing for a variance.', 'My lawn is two inches too far to the left. The HOA has concerns. I have concerns about the HOA.'], ['The line is moving! My variance is within reach!', "Two inches to the right. That's all I'm asking. It's exactly two inches of asking."]) });
    m.npc('q_kid', 6, 31, { look: LOOK.kid, dir: 'up', when: stuck, talk: queueTalk('Kid', ["My grandpa's holding my place. He's number twelve. I'm number twelve, too. It's a family number.", "We've been passing it down."], ['GRANDPA. GRANDPA THE LINE MOVED. ...He went to get a pretzel. Of course he did.']) });
    m.npc('q_complain', 5, 31, { look: LOOK.complainer, dir: 'up', when: stuck, talk: queueTalk('Woman', ["I'm here to complain about the line.", 'The complaint line is this line.', "I've been in it so long I've started complaining about the complaint."], ["I'm number twenty. Now that it's moving I don't know what to do with my face."]) });
    m.npc('q_end', 5, 32, { look: LOOK.endline, dir: 'up', when: stuck, talk: queueTalk('Sign Holder', ["End of the line. That's me. I hold the sign.", "People walk in, they see me, they despair a little. It's a living."], ["The line's moving, which means I have to keep stepping backwards.", "Professionally I'm thrilled. Personally I'm tired."]) });
    m.check(5, 33, ex(['A sign on a stick: END OF LINE.', "Under it, smaller: 'please be patient, the line is also tired.'"]));

    // ---- waiting room regulars
    m.npc('w_guard', 16, 40, { look: LOOK.guard, dir: 'down', talk: tri('Security', ['City Hall Security. No running. No loitering.', 'Waiting is permitted. Waiting is encouraged. Waiting is, in many ways, the point.'], ['No running. Hm. You four look like runners.', "Especially the squirrel. I'm keeping one eye on the squirrel."], ['City Hall Security. Ever since the line started moving, people have been running in here.', "I've had to tell three people not to run. It's been the best week of my career."]) });
    m.npc('w_intern', 21, 31, { look: LOOK.intern, wander: 2, talk: rot('Intern', 'intern', [
      ['Hi! Have you heard about Form 1? Form 1 is the form you fill out to learn about forms!', "I'm a summer intern. From two summers ago. They forgot to tell me summer ended."],
      ["Fun fact: City Hall has eleven hundred kinds of form! Fun fact: nobody has read all of them!", 'Fun fact: I am going to be the first!'],
      ["My supervisor says I have a real future in municipal government.", "My supervisor is a filing cabinet. I've decided it's a supervisor."],
    ]) });
    m.npc('w_janitor', 16, 36, { look: LOOK.janitor, wander: 2, talk: tri('Janitor', ["I mop the same tile. Every day. It's never dry long enough for anyone to walk on it.", "That's the job. You learn to love the tile."], ["Careful, that one's wet. They're all wet. I'm very thorough."], ["Since the line started moving, footprints everywhere. Hundreds of 'em.", "It's the most work I've had in years. I had to bring in a second mop. I named it Doris. Don't tell Doris."]) });
    m.npc('w_reporter', 23, 37, { look: LOOK.reporter, dir: 'left', talk: tri('Reporter', ["Bellwether Bugle. I'm covering 'Man Still In Line, Day 10,512.'", "Every day it's the same headline. It's the most reliable beat in journalism."], ["Bellwether Bugle. 'Man Still In Line, Day 10,513.' Any comment?", (g) => g.flag('ch5.dennisDone') ? "Wait — he was SERVED?! Do you know what this does to my beat?! ...I have to rewrite everything. I'm going to win a prize." : "No? That's fine. Nobody ever has a comment. That's also a headline."], ["New headline: 'Line Moves; City Stunned.' Front page.", "Second page: 'Turtle Questioned, Says Little.' That's you."]) });
    m.npc('w_gossipA', 20, 35, { look: LOOK.gossipA, dir: 'right', talk: function* (g) {
      yield g.say('Brenda', "...and THEN the raccoons filed for recognition AGAIN. Every day this week. In little ties.");
      yield g.say('Linda', 'Little TIES?');
      yield g.say('Brenda', 'Little ties. Made from bread bags.');
      yield g.say('Linda', "...I'd vote for them.");
      yield g.say('Brenda', "Linda, you can't just vote for whoever has the cutest tie.");
      yield g.say('Linda', "That's how I've voted for thirty years and I'm not stopping now.");
    } });
    m.npc('w_gossipB', 21, 35, { look: LOOK.gossipB, dir: 'left', talk: function* (g) {
      yield g.say('Linda', "Brenda says there's a humming coming up through the floor in the basement. In the ARCHIVES.");
      yield g.say('Brenda', 'I said a humming. I did not say a spooky humming.');
      yield g.say('Linda', 'You did a spooky voice.');
      yield g.say('Brenda', '...I did do a spooky voice.');
    } });
    m.npc('w_oldlady', 4, 36, { look: LOOK.knitter, dir: 'down', talk: tri('Old Lady', ["I'm here to renew my library card.", "...This isn't the library? Well. I've been here since Tuesday, so I'm going to see it through."], ["This isn't the library, I'm told. I'm staying anyway. I like the chairs.", 'Also, a nice young man brings me crackers from the machine.'], ['They finally served me! I renewed my library card!', "...At City Hall. They found a form for it. Doris can find a form for anything."]) });
    m.npc('w_pigeon', 10, 40, { ...PLAIN_PIGEON(), wander: 3, talk: ex(['Coo.', '(A pigeon wearing a VISITOR lanyard. He looks very official about it.)']) });
    m.npc('w_mom', 19, 37, { look: LOOK.momA, dir: 'down', talk: tri('Waiting Mom', ["My daughter's in the line. I'm in the waiting area. Her father's in the car. We are a family that waits.", 'We have a system.'], ["Number nine! We're number nine! Honey, wake up your father! In the CAR!"], ["We got our forms! We don't even remember what they're for! We're framing them!"]) });
    m.npc('w_kidB', 22, 39, { look: LOOK.fieldkid, wander: 1, talk: rot('Kid', 'kidB', [
      ["I'm playing a game. It's called Don't Step On The Wet Tiles.", 'I lost a long time ago. I keep playing.'],
      ["Are you a turtle? My grandma says turtles live to be a hundred.", "You're gonna be SO good at this building."],
    ]) });

}
function build2F(m) {
    // 2F FORMS & RECORDS (x32..53, y24..39)
    room(m, 32, 24, 22, 16, T.OFFICE, 'office');
    P(m, 'door_in', 32, 25, { dx: 8, color: '#6a7a9a', solid: false });
    m.warp(32, 26, 2, 1, 'city_hall', 'f1');
    m.spawn('f2', 33, 28, 'down');
    P(m, 'door_in', 52, 25, { dx: 8, color: '#6a7a9a', solid: false });
    m.warp(52, 26, 2, 1, 'city_hall_3f', 'f3');
    m.spawn('f2top', 52, 28, 'down');
    m.check(34, 25, ex('A sign: STAIRS DOWN. Lobby, Window One, and the Line.'));
    m.check(51, 25, ex('A sign: STAIRS UP. Council Chambers. Please keep your voices down; council is in session (asleep).'));
    // forms counter: Mr. Folio
    m.rect(T.CARPET, 37, 26, 9, 3);
    // the counter has a serving gap at x41 where Mr. Folio stands, so he can be talked to directly
    P(m, 'counter', 37, 29, { w: 4, dx: -8, color: '#6a5a8a', top: '#efe6d0', solid: false });
    P(m, 'counter', 42, 29, { w: 4, dx: -8, color: '#6a5a8a', top: '#efe6d0', solid: false });
    m.solid(37, 29, 4, 1); m.solid(42, 29, 4, 1); m.solid(36, 26, 1, 3); m.solid(46, 26, 1, 3);
    P(m, 'bookshelf', 36, 28, { solid: false, seed: 4 }); P(m, 'bookshelf', 46, 28, { solid: false, seed: 11 });
    P(m, 'shelf', 38, 27, { w: 2, dx: -8, seed: 5 }); P(m, 'shelf', 43, 27, { w: 2, dx: -8, seed: 6 });
    P(m, 'register', 40, 29, { solid: false });
    m.npc('folio', 41, 29, { look: LOOK.folio, dir: 'down', talk: folio });
    m.check(39, 29, folio, { w: 2 }); m.check(42, 29, folio, { w: 2 });
    m.check(37, 29, ex(['Behind the counter, a rack of forms. Form 1: Request for a Form. Form 2: Request for Form 1.', 'Form 3: Complaint Regarding Forms 1 and 2. Form 3 is out of stock. Form 3 is always out of stock.']), { w: 2 });
    m.check(44, 29, ex(['Behind the counter, more forms. Form 88: Permission to Feel Things in a Municipal Building.', 'Form 88-A: Permission to Feel Them Loudly.']), { w: 2 });
    // left nook: water cooler + printer
    P(m, 'watercooler', 33, 30);
    P(m, 'printer', 34, 38); P(m, 'papers', 36, 39, { solid: false, seed: 7 }); P(m, 'plant', 37, 39);
    m.check(36, 39, ex('A box marked TO BE FILED. Under it, a box marked TO BE FILED (OLDER). Under that, the floor, which has also been filed.'));
    m.check(34, 38, ex(['The photocopier blinks PC LOAD LETTER.', 'A sticky note on it reads: "It\'s been saying that since 1997. We think it\'s a cry for help."']));
    P(m, 'bookshelf', 33, 33, { seed: 13 }); P(m, 'bookshelf', 33, 35, { seed: 14 });
    m.check(33, 33, ex('RECORDS: A to M. The A section is very well organized. By M, someone clearly lost hope.'));
    m.check(33, 35, ex('RECORDS: N to Z. Except R. Somebody is reorganizing the R\'s.'));
    // desks: two rows of four
    for (const x of [36, 39, 42, 45]) { P(m, 'desk', x, 32, { dx: 0 }); m.solid(x - 1, 32, 3, 1); }
    for (const x of [36, 39, 42, 45]) { P(m, 'desk', x, 36, { dx: 0 }); m.solid(x - 1, 36, 3, 1); }
    m.npc('clerkA', 36, 33, { look: LOOK.clerkA, dir: 'up', talk: tri('Records Clerk', ["I'm reorganizing the R's. I've been reorganizing the R's since March.", 'There are a lot more R things than you would think. Raccoons, for instance. Raccoons are a whole drawer now.'], ["Still on the R's. Raccoons got their own drawer, and now the drawer wants a drawer."], ["Finished the R's! Starting the S's. Squirrels. Ma'am, your file is enormous."]) });
    m.npc('clerkB', 39, 33, { look: LOOK.clerkB, dir: 'up', talk: tri('Stamp Clerk', ["I stamp things RECEIVED. I don't read them. Reading is a different department.", 'Third floor. They don\'t read them either.'], ['RECEIVED. RECEIVED. RECEIVED. Oh — hi. RECEIVED. Sorry. Reflex.'], ['RECEIVED. Ha. Got you. That one was a joke. We\'re allowed one a year.']) });
    m.npc('clerkC', 45, 33, { look: LOOK.clerkC, dir: 'up', talk: rot('Clerk', 'clerkC', [
      ["My computer's been 'thinking' since the first week of the job.", "I don't rush it. I've seen what happens to people who rush their computers."],
      ["I file the complaints about City Hall. They go to Window One.", "Window One sends them back to me. It's a beautiful little system. Nothing ever leaves."],
    ]) });
    m.npc('clerkD', 42, 37, { look: LOOK.clerkD, dir: 'up', talk: tri('Clerk', ['Permits? Window One. Records? Here. Answers? We had one.', "Gail's using it as a coaster."], ['You need three stamps? From neighborhood organizations?', "Last guy who tried that went to the Chess Club, the Mall Walkers, and his mom. Got two out of three. His mom wouldn't stamp it."], ['Word is you got a 27B/6 all the way through. Whole floor stood up and clapped. Then we sat back down. Long day.']) });
    m.npc('shredder', 39, 37, { look: LOOK.shredder, dir: 'up', talk: tri('Shredder', ["I'm in charge of shredding. I shred whatever comes across this desk.", 'One time I shredded my own lunch. It was a sandwich. It was still pretty good.'], ["Keep that form close. I'm not saying I'd shred it.", "I'm saying my hands would, and I'd find out about it later, like everybody else."], ["Shredded forty pounds of Lumen Development paperwork today. Didn't read any of it. Felt great, though."]) });
    m.check(45, 36, ex(['An empty desk. A nameplate: "VACANT."', 'A second nameplate, behind it: "ALSO VACANT, PREVIOUSLY."']));
    m.check(35, 36, ex(['A desk covered in sticky notes. They all say the same thing: CALL BACK.', 'Nobody knows who.']));
    m.npc('cooler1', 34, 31, { look: LOOK.gossipB, dir: 'right', talk: function* (g) {
      yield g.say('Pat', 'Did you hear Doris is serving number four today?');
      yield g.say('Kim', "Number four's in ARIZONA, Pat.");
      yield g.say('Pat', "That's what I'm saying. Something's in the air. The building feels different.");
      yield g.say('Kim', "That's the heating. They fixed the heating.");
      yield g.say('Pat', '...They fixed the heating? Something IS in the air.');
    } });
    m.npc('cooler2', 35, 30, { look: LOOK.intern, dir: 'left', talk: function* (g) {
      yield g.say('Kim', "Don't listen to Pat. Pat thinks the water cooler is haunted.");
      yield g.say('Pat', 'It GURGLES at me, Kim. Personally.');
    } });
    // break room (x48..53, y31..39) behind a cubicle partition
    m.rect(T.TILE, 48, 31, 6, 9);
    P(m, 'cubicle', 47, 30, { w: 7, dx: -8, seed: 2, solid: false }); m.solid(47, 30, 7, 1);
    for (const y of [31, 32, 33, 34, 36, 37, 38, 39]) { P(m, 'cubicle', 47, y, { w: 1, dx: -8, seed: y, solid: false }); m.solid(47, y); }
    m.check(47, 35, ex('A paper sign on the break room door: PLEASE KNOCK. Underneath: WE WON\'T ANSWER, BUT IT\'S POLITE.'));
    P(m, 'fridge', 49, 31);
    m.check(49, 31, ex(['The break room fridge. A yogurt inside is labeled DO NOT EAT — 1997.', 'Nobody has eaten it. Out of respect, now, more than anything.']));
    P(m, 'counter', 50, 31, { w: 3, dx: -8, top: '#f4f0e8', color: '#c8b8a0', solid: false }); m.solid(50, 31, 3, 1);
    P(m, 'stove', 53, 31);
    m.check(51, 31, ex(['The coffee machine. A sticky note: "Decaf on the left. Regular on the left. We only have the left."']), { w: 2 });
    P(m, 'table', 50, 35, { dx: 8, cloth: '#e8a0a0' }); m.solid(50, 35, 2, 1);
    P(m, 'chair', 49, 35, { color: '#a87a4a' }); P(m, 'chair', 52, 35, { color: '#a87a4a' });
    m.check(50, 34, ex(['A box of donuts, labeled FOR STAFF BIRTHDAYS.', 'A calendar beside it shows every day of the year circled. Everyone here has decided it is their birthday.']), { w: 2 });
    P(m, 'vending', 53, 37, { color: '#4ac87a' });
    m.check(53, 37, function* (g) { yield g.say(null, 'A second vending machine, for staff. It sells the same things, but it asks how your day is going.'); yield g.shop('cityhall_vending'); });
    m.check(48, 31, ex(['EMPLOYEE OF THE MONTH: VACANT (since 1997).', 'There is a little gold frame with nobody in it. It is a very nice frame.']));
    m.present(52, 39, 'coffee', 'cityhall.p_coffee');
    m.npc('break1', 49, 38, { look: LOOK.clerkC, dir: 'right', talk: function* (g) {
      yield g.say('Terry', "It's my break. It's been my break for a while. I'm not even sure what I do here.");
      yield g.say('Marlene', "You do the Forms About Breaks, Terry.");
      yield g.say('Terry', "...Oh no. Then who's been doing my job?");
      yield g.say('Marlene', 'Nobody. Same as always.');
      yield g.say('Terry', '...Phew.');
    } });
    m.npc('break2', 51, 38, { look: LOOK.gossipA, dir: 'left', talk: tri('Marlene', ['Pigeon Union has a better break schedule than we do.', "I've seen it. It's laminated. It has a break for reading the break schedule."], ['Pigeons have a union. Raccoons have a government. The vending machine downstairs thinks it\'s a notary.', 'And I still have to fill out a Form B-2 for a bathroom break.'], ["Heard you got Big Sal to stamp something. Big Sal doesn't stamp. Things just end up with his foot on 'em."]) });

}
function build3F(m) {
    // 3F COUNCIL CHAMBERS (x32..55, y2..19)
    room(m, 32, 2, 24, 18, T.CARPET, 'wallpaper');
    P(m, 'door_in', 33, 3, { dx: 8, color: '#7a4a3a', solid: false });
    m.warp(33, 4, 2, 1, 'city_hall_2f', 'f2top');
    m.spawn('f3', 34, 6, 'down');
    P(m, 'window', 37, 3, { curtain: '#a83a4a', solid: false }); P(m, 'window', 53, 3, { curtain: '#a83a4a', solid: false });
    P(m, 'window', 41, 3, { curtain: '#a83a4a', solid: false }); P(m, 'window', 49, 3, { curtain: '#a83a4a', solid: false });
    m.check(45, 3, ex(['The City Seal: a fountain, a tree, and a filing cabinet.', 'CITY OF BELLWETHER — EST. 1891 — "WE\'LL GET BACK TO YOU."']), { w: 2 });
    m.check(54, 3, ex(['A big clock. It says 2:15.', 'It has said 2:15 since 1997. The council has agreed to consider fixing it, at 2:15.']));
    rug(m, 44, 8, 3, 11, '#7a3a4a');
    // the dais
    P(m, 'counter', 39, 7, { w: 13, dx: -8, color: '#5a3a2a', top: '#a87a4a', solid: false });
    m.solid(39, 7, 13, 1);
    P(m, 'flagpole', 38, 6, { colors: ['#4a64c8', '#f4f0e8', '#4a64c8'] });
    P(m, 'flagpole', 52, 6, { colors: ['#e8c040', '#4a8a5a', '#e8c040'] });
    for (const x of [41, 43, 45, 47, 49]) P(m, 'chair', x, 5, { color: '#7a3a3a' });
    m.npc('brisket', 41, 6, { look: LOOK.brisket, dir: 'down', talk: tri('Councilman Brisket', ['Zzz... motion to adjourn... zzz... motion to un-adjourn...', '(He has been re-elected nine times. Nobody remembers running against him.)'], ['(Councilman Brisket opens one eye.) Raccoons? Sure. Recognize them. Recognize everybody.', '(He closes the eye.)'], ['Zzz... the raccoons... nice ties... zzz...']) });
    P(m, ['plant'], 43, 6, { pot: '#8a5a3a' });
    m.check(43, 6, ex(['COUNCILMEMBER FERN. Elected in 1994 as a write-in candidate. Re-elected unopposed every term since.', 'Fern has never missed a meeting. Fern has never voted no. Fern is, frankly, the most effective member of the council.']));
    m.check(45, 6, ex(g => g.flag('parade.arrests') || g.flag('epilogue.done')
      ? ['The Mayor\'s chair. "BACK IN 5 MINUTES" has been crossed out. Under it, in pencil: "HERE. — A."']
      : ['The Mayor\'s chair. A nameplate on the dais: "BACK IN 5 MINUTES."', 'The nameplate is very dusty.']));
    m.npc('abernathy', 47, 6, { look: LOOK.abernathy, dir: 'down', talk: ashby });
    m.npc('minutes', 49, 6, { look: LOOK.minutes, dir: 'down', talk: tri('Clerk of Council', ['I take the minutes. Today\'s minutes so far:', '"2:15. Nothing. 2:15. Nothing. 2:15. Brisket sneezed."'], ['Today\'s minutes: "Raccoon. Raccoon. Raccoon. Raccoon yields time to raccoon."', '"Four animals enter. Turtle very calm. Squirrel not."'], g => g.flag('ch7.done') ? ['Today\'s minutes: "Councilmember Fern introduces a motion granting asylum to an office plant at Lumen Development."', '"Motion carries. Fern votes yes. Fern always votes yes."'] : ['Minutes from Tuesday: "Pigeon Union sends a letter of support for the turtle." Signed with a foot.']) });
    m.present(51, 4, 'gold_bowtie', 'cityhall.p_bowtie');
    m.check(50, 4, ex('Behind the dais: a box labeled MAYOR — FORMAL WEAR — EMERGENCIES ONLY.'));
    // the podium + Mayor Trashley
    P(m, ['counter'], 45, 10, { w: 1, dx: -8, color: '#5a3a2a', solid: false }); m.solid(45, 10);
    m.check(46, 10, ex(['PUBLIC COMMENT: TWO (2) MINUTES PER SPEAKER.', 'Someone has added, in crayon: "OR LONGER IF YOU ARE A MAYOR OF SOMETHING."']));
    m.npc('trashley', 45, 11, { enemyArt: 'trashley', dir: 'up', when: s => s.flag('ch5.form') && !s.flag('ch5.stampRaccoon'), talk: trashley });
    m.npc('trashley_sat', 40, 16, { enemyArt: 'trashley', dir: 'up', when: s => s.flag('ch5.stampRaccoon'), talk: trashley });
    m.npc('raccoon_aide1', 41, 12, { ...RACCOON(), dir: 'up', when: s => s.flag('ch5.form'), talk: tri('Raccoon Aide', null, ['I am the Deputy Undersecretary of Bins.', 'Our Mayor has been speaking for six hours. It\'s his best speech. He gives it every day.'], ['We got a stamp onto a CITY FORM. Back home they\'re throwing a parade. It\'s mostly in the drain. You\'d love it.']) });
    m.npc('raccoon_aide2', 49, 12, { ...RACCOON(), dir: 'up', when: s => s.flag('ch5.form'), talk: tri('Raccoon Aide', null, ['I hold the Mayor\'s tie. In case of emergency.', '(The tie is a bread bag.)'], ['Mayor says we\'re one form away from being a real city. He says that about every form.']) });
    // gallery
    chairs(m, 13, [35, 36, 38, 39, 40, 42, 43, 47, 48, 50, 51, 52, 53]);
    chairs(m, 16, [35, 37, 38, 39, 41, 42, 43, 47, 48, 49, 51, 52]);
    m.npc('g_reporter', 37, 13, { look: LOOK.reporter, dir: 'up', talk: tri('Reporter', ['Bugle, City Desk. Covering council. Again.', "Last week's headline: 'Council Sleeps.' The week before: 'Council Still Sleeping.' I'm building toward something."], ["Bugle, City Desk. Raccoons on the third floor. Turtles at public comment.", "I've never had so many headlines. I'm running out of ways to say 'unprecedented.'"], ["Headline: 'Raccoons Stamp City Form, City Pretends Not To Notice.' That's going on the fridge."]) });
    m.npc('g_regular', 36, 16, { look: LOOK.regular, dir: 'up', talk: tri('Regular', ['I come to every meeting to complain about the clock.', "It's always 2:15. I want it to be literally any other time. I've been asking since '97."], ["When the raccoon's done, I'm going to talk about the clock.", "He's been going for six hours. I've got time. I've got 2:15."], ["They fixed the clock! ...To 2:16. It's a start."]) });
    m.npc('g_gnome', 53, 16, { ...critter('gnome'), dir: 'up', talk: tri('Gnome Observer', ['Gnome Local 9, official observer.', "We're here to see how the City does procedure. So far it does it lying down."], ['Gnome Local 9 observer. The raccoons have a seal. WE should get a seal.', 'Taking notes. Taking very small notes.'], ['Gnome Local 9 has voted to recognize the Raccoon Municipal Government.', "Mostly so they'll recognize us back."]) });
    m.npc('g_pigeon', 50, 16, { ...PIGEON(), dir: 'up', talk: tri('Union Liaison', ['Rooftop Flock Local 212, city liaison.', "I sit here, I listen, I report back to Sal. Mostly I report 'zzz.'"], ['Local 212 liaison. Sal says if you get up on the roof, mind the schedule.', 'Article Four: nobody talks to a pigeon on break. Article Five: everybody\'s on break.'], ['Local 212 thanks the turtle. I been told to say that every time I see you. Thanks, turtle.']) });
    m.npc('g_teacher', 46, 18, { look: LOOK.teacher, dir: 'up', talk: function* (g) {
      yield g.say('Ms. Ruiz', "Fourth grade field trip. Civics. Kids, what are we learning today?");
      yield g.say('Field Trip Kid', 'That democracy is when everybody sleeps?');
      yield g.say('Ms. Ruiz', "...We'll workshop that.");
    } });
    m.npc('g_kid', 48, 18, { look: LOOK.fieldkid, dir: 'up', wander: 1, talk: rot('Field Trip Kid', 'fieldkid', [
      ['The plant is a councilmember. I asked. They said yes. I am going to be a plant when I grow up.'],
      ["Is that raccoon the mayor? He has a tie. Our principal has a tie. So he's probably a principal too."],
    ]) });
    P(m, 'tv', 34, 18, { solid: true });
    m.check(34, 18, ex('A TV camera on a stand: CHANNEL 4 BELLWETHER. The red light is on. The camera operator is asleep. Democracy is being recorded anyway.'));
    m.npc('g_press1', 35, 18, { look: { skin: 'b', hair: '#2a1a10', hairStyle: 'bun', shirt: '#c83a4a', pants: '#2a2a3a', accent: '#f4f0e8', accentStyle: 'badge' }, dir: 'up', talk: tri('Channel 4', ["Channel 4. We cover every council meeting live. Our ratings are zero.", "Not low. Zero. We've checked. We think it's a technical problem."], ["A raccoon at the podium, LIVE. Our ratings are up to... four. FOUR.", "That's a three hundred... that's an infinite percent increase."], ["We ran the raccoon footage every night this week. Ratings: nine. We are now the most-watched thing in the building."]) });
    m.npc('g_press2', 36, 19, { look: { skin: 'a', hair: '#5a3a2a', shirt: '#4a4a5a', pants: '#2a2a3a', hat: 'cap', hatColor: '#c83a4a' }, dir: 'up', talk: ex(['(The camera operator is asleep, standing up. A professional.)']) });
    m.npc('mayor_johnson', 34, 16, { ...(ENEMY_ART_IDS.includes('mayor_johnson') ? { enemyArt: 'mayor_johnson' } : { look: LOOK.johnson }), dir: 'down', when: s => s.flag('ch5.started') && !s.flag('ch5.done'), talk: mayorJohnson });
    m.npc('g_kid2', 43, 18, { look: LOOK.kid, dir: 'up', talk: ex(["Field Trip Kid: I'm counting how many times the clock says 2:15.", "So far: one. But it's a really long one."]) });

}
function buildB1(m) {
    // B1 ARCHIVES (x2..27, y2..19)
    room(m, 2, 2, 26, 18, T.CONCRETE, 'brick');
    P(m, 'door_in', 2, 3, { dx: 8, color: '#5a5a6a', solid: false });
    m.warp(2, 4, 2, 1, 'city_hall', 'f1b');
    m.spawn('b1', 3, 6, 'down');
    const stacks = (y, x0, x1) => { for (let x = x0; x <= x1; x += 2) P(m, 'bookshelf', x, y, { dx: 8, solid: false, seed: x * 7 + y, color: '#7a6a5a' }); m.solid(x0, y, x1 - x0 + 2, 1); };
    stacks(8, 6, 12); stacks(8, 16, 24);
    stacks(12, 4, 10); stacks(12, 14, 20); stacks(12, 24, 26);
    stacks(16, 6, 12); stacks(16, 16, 24);
    for (const [x, y] of [[14, 5], [3, 14], [22, 10], [10, 18], [24, 18]]) m.light(x, y, 40, '#ffe8b0');
    P(m, 'bucket', 3, 9); P(m, 'papers', 5, 10, { solid: false, seed: 3 }); P(m, 'desk', 3, 15, { color: '#7a6a5a' }); m.solid(2, 15, 3, 1);
    P(m, 'crate', 13, 8, { stack: 2 }); P(m, 'crate', 22, 12, { stack: 2 }); P(m, 'crate', 14, 16); P(m, 'papers', 15, 14, { solid: false, seed: 9 });
    P(m, 'papers', 9, 6, { solid: false, seed: 5 }); P(m, 'crate', 26, 8);
    m.check(3, 9, ex('A mop bucket. The water has been here so long it has achieved a kind of clarity. You can see 1997 in it.'));
    m.check(3, 15, ex(['A dusty desk with a sign: ARCHIVIST (ASSISTANT).', 'A note: "Back in 5 min." The dust on the note says otherwise.']), { w: 2 });
    m.check(8, 8, ex(['Box: COMPLAINTS ABOUT A BENCH, BELLWETHER PARK, 1997. (1 item.)', 'Box: COMPLIMENTS ABOUT A BENCH, BELLWETHER PARK, PRESENT DAY. (1 item, very recent.)']), { w: 2 });
    m.check(18, 8, ex(['Box: FORM 27B/6 — REJECTED, 1981 TO PRESENT.', 'It is a very large box. Somebody has drawn a small sad face on it.']), { w: 2 });
    m.check(22, 8, ex(['Box: WEATHER COMPLAINTS. Subdivided into TOO HOT, TOO COLD, and "TOO WEATHERY."']), { w: 2 });
    m.check(6, 12, ex(['Box: BELLWETHER PARK — ORIGINAL LANDSCAPE PLANS. Signed: V. Lumen, Landscape Architect.', 'The drawings are lovely. Every path curves around the old oak. In the margin, in pencil: "it was here first."']), { w: 2 });
    m.check(18, 12, function* (g) {
      if (!g.flag('ch5.started')) return yield g.say(null, 'Box: REZONING ORDERS. Sealed with tape that says DO NOT OPEN UNTIL IT IS TOO LATE. That might be a joke.');
      if (g.flag('conspiracy.rezoning')) return yield g.say(null, ["Box: REZONING ORDERS. ORDER 77-R is back in its folder. Signed Mayor Johnson, three weeks before the park was \"unsafe.\"", "Somebody has tucked a sticky note behind it that just says: \"WE SEE YOU.\" It's in Ms. Quire's handwriting."]);
      yield* rezoningReveal(g, false);
    }, { w: 2 });
    m.check(16, 12, ex(['Box: LUMEN DEVELOPMENT CORP — PERMITS.', 'It is the only box down here without any dust on it. It has its own dolly.']), { w: 2 });
    m.check(20, 16, ex(['Box: REPORTS OF HUMMING (GROUND).', 'Dozens, this month alone. One just says: "the ground said ow. i heard it. please someone write this down."', 'Somebody did.']), { w: 2 });
    m.check(8, 16, ex(['Box: GOOSE, CROWNED. A new box. The label is still wet.']), { w: 2 });
    m.check(25, 12, ex(['Box: MISC. Inside is another box labeled MISC. Inside that, a single rubber band. Archived.']));
    P(m, 'desk', 22, 5, { dx: 0 }); m.solid(21, 5, 3, 1);
    m.npc('quire', 22, 4, { look: LOOK.quire, dir: 'down', talk: tri('Ms. Quire', ["Welcome to the Archives. I'm Ms. Quire. I keep everything.", "Have you heard? There's a new thing called the World Wide Web. I don't trust it. Where does it keep its boxes?"], ["Visitors! It's been — what year is it? Don't tell me. I like to guess. 1997?", "...Hm. You've got the face of somebody about to tell me it isn't."], g => g.flag('ch8.done') ? ["The Lumen boxes have stopped arriving. First time in months.", "I've given their dolly the afternoon off. It's earned it."] : ['The Lumen boxes are arriving faster lately.', "Like somebody's in a hurry. Nobody in a hurry ever files neatly."]) });
    m.check(21, 5, ex('A desk lamp, a magnifying glass, and a calendar from 1997. Every day has been crossed off, then uncrossed, then crossed again.'), { w: 3 });
    m.npc('archghost', 14, 10, { look: LOOK.ghost, wander: 2, talk: rot('Pale Archivist', 'ghost', [
      ['...', "(He's very pale and very quiet.) I'm not a ghost. Everyone asks. I'm just in the basement a lot."],
      ["I've read every box down here. Every one. Do you know what's in the Lumen box?", '...Permits. So many permits. Nobody ever asked the ground.'],
    ]) });
    m.npc('archrat', 26, 18, { ...critter('rat', 'pigeon'), wander: 2, talk: ex(['Squeak.', '(A rat wearing tiny reading glasses. It is halfway through a box of 1980s zoning permits and does not want to be disturbed.)']) });
    m.present(26, 17, 'lucky_dice', 'cityhall.p_dice');
    m.present(3, 18, 'energy', 'cityhall.p_energy');
    m.present(13, 14, 'crackers', 'cityhall.p_crackers');
    m.spawns([{ x: 4, y: 9, w: 20, h: 2 }, { x: 4, y: 13, w: 20, h: 2 }, { x: 4, y: 17, w: 20, h: 2 }], [['meter', 2], ['stern', 2], ['hoaflyer', 1], ['rat', 1]], 4);
    m.enemy('stern', 20, 14, { wander: 3, encounter: 'cityhall_audit' });
}


// One map per floor. The floor builders above use "building" coordinates; shifted() moves them
// so each floor sits in a tight map (the camera never shows another floor through the void).
function shifted(m, ox, oy) {
  const X = x => x - ox, Y = y => y - oy;
  const A = new Set(['prop', 'npc', 'enemy', 'spawn']);
  const B = new Set(['check', 'start', 'present', 'bench', 'phone', 'light', 'solid', 'trigger', 'warp']);
  return new Proxy(m, {
    get(t, k) {
      if (k === 'rect') return (tt, x, y, w, h) => t.rect(tt, X(x), Y(y), w, h);
      if (k === 'set') return (tt, x, y) => t.set(tt, X(x), Y(y));
      if (k === 'get') return (x, y) => t.get(X(x), Y(y));
      if (k === 'ellipse') return (tt, cx, cy, rx, ry) => t.ellipse(tt, X(cx), Y(cy), rx, ry);
      if (A.has(k)) return (a, x, y, ...r) => t[k](a, X(x), Y(y), ...r);
      if (B.has(k)) return (x, y, ...r) => t[k](X(x), Y(y), ...r);
      if (k === 'spawns') return (zones, ...r) => t.spawns(zones.map(z => ({ ...z, x: X(z.x), y: Y(z.y) })), ...r);
      const v = t[k];
      return typeof v === 'function' ? v.bind(t) : v;
    },
  });
}
const hallFloor = (id, name, w, h, ox, oy, fn) => defineMap(id, {
  name, w, h, ground: T.VOID, music: 'cityhall', bg: 'city',
  build(m) { m.onEnter(maybeIntro); fn(shifted(m, ox, oy)); },
});
hallFloor('city_hall', 'City Hall', 28, 22, 1, 23, buildLobby);
hallFloor('city_hall_2f', 'City Hall — Forms & Records', 24, 18, 31, 23, build2F);
hallFloor('city_hall_3f', 'City Hall — Council Chambers', 26, 20, 31, 1, build3F);
hallFloor('city_hall_b1', 'City Hall — Archives', 28, 20, 1, 1, buildB1);

// Mr. Folio (2F forms counter)
function* folio(g) {
  const s = stage(g);
  if (s === 0) return yield* rot('Mr. Folio', 'folio0', [
    ['Forms. Which form? You need Form 1 to request a form.', 'To get Form 1, you just ask. I love Form 1. Form 1 is the only easy thing in this building.'],
    ["I've worked the forms counter for twenty years. I know every form by smell.", "Form 12 smells like pencils. Form 40 smells like a wet umbrella. Form 27B/6 smells like... a long afternoon."],
  ])(g);
  if (s === 2) return yield g.say('Mr. Folio', ['You got 27B/6 all the way through. With three stamps.', "In twenty years I've only seen it done once before. ...It was also you, in a dream I had. You were taller. Don't read into it."]);
  if (!g.flag('ch5.form')) return yield g.say('Mr. Folio', ['Form 27B/6? That one only comes from Window One, downstairs.', "And Window One only serves in order. In ORDER. I'm sorry. I'd help if I could. I'm a forms man, not a miracle man."]);
  yield g.say('Mr. Folio', ['Ooh, a live 27B/6. May I see? ...Beautiful. The paper\'s still warm.', 'Three stamps: Union, Notary, Raccoons. If anybody can get the Raccoons to stamp anything, it\'s a friend of Pip. They mention him in their tax code.']);
}

// ============================================================== PRECINCT map
defineMap('city_police', {
  name: 'Bellwether Precinct', w: 30, h: 26, ground: T.VOID, music: 'interior', bg: 'city',
  build(m) {
    m.onEnter(maybeIntro);
    room(m, 2, 2, 26, 21, T.TILE, 'office');
    m.rect(T.CARPET, 14, 23, 2, 1);
    m.warp(14, 23, 2, 1, 'city', 'fromPolice');
    m.spawn('entrance', 14, 21, 'up'); m.start(14, 21, 'up');
    rug(m, 13, 20, 4, 3, '#2a3a6a');
    // back offices floor tones
    m.rect(T.CARPET, 2, 4, 7, 8);       // Grumble's office
    m.rect(T.OFFICE, 10, 4, 10, 8);     // bullpen
    m.rect(T.CONCRETE, 21, 4, 7, 9);    // holding cell

    // ---- front counter (y13) + swing gate gap at x18..19 + holding-cell front wall x20..27
    P(m, 'counter', 2, 13, { w: 16, dx: -8, color: '#2a3a6a', top: '#d8dce8', solid: false });
    m.solid(2, 13, 16, 1);
    P(m, 'register', 6, 13, { solid: false }); P(m, 'register', 11, 13, { solid: false });
    m.check(18, 13, ex('A little swinging gate. A sign: STAFF ONLY. Under it, smaller: AND VERY POLITE VISITORS.'), { w: 2 });
    P(m, 'chainfence', 20, 13, { w: 8, dx: -8, solid: false }); m.solid(20, 13, 8, 1);
    for (let y = 4; y <= 12; y++) m.solid(20, y);
    P(m, 'chainfenceV', 20, 12, { h: 9, solid: false });
    m.npc('pruitt', 11, 12, { look: LOOK.pruitt, dir: 'down', talk: pruitt });
    m.check(9, 13, pruitt, { w: 4 });
    m.check(4, 13, ex(['A bell on the counter. A note: RING FOR SERVICE.', 'Another note: PLEASE STOP RINGING.']));
    m.check(15, 13, ex(['A clipboard: INCIDENT LOG, THIS WEEK.', '"Goose, crowned." "Gnomes, picketing." "Sprinkler, aggressive." "Raccoons, taxing." "Ground, humming." "Ground, still humming."']));

    // ---- Grumble's office (x2..8, y4..11)
    for (const y of [4, 5, 6, 7, 8, 9, 10]) { P(m, 'cubicle', 9, y, { w: 1, dx: -8, seed: y + 3, color: '#4a5a7a', solid: false }); m.solid(9, y); }
    P(m, 'desk', 5, 7, { dx: 0, color: '#8a5a3a' }); m.solid(4, 7, 3, 1);
    m.npc('grumble', 5, 6, { look: LOOK.grumble, dir: 'down', talk: grumble });
    m.check(4, 7, grumble, { w: 3 });
    m.check(3, 3, ex(g => g.flag('ch5.grumbleBeaten')
      ? ['A sign: DAYS WITHOUT ANYTHING WEIRD: 0.', 'Someone has stuck a sticky note on the 0. It says "(yet)."']
      : ['A sign: DAYS WITHOUT ANYTHING WEIRD: 0.', 'The 0 is a permanent number. It was painted on. There are no other numbers.']), { w: 2 });
    P(m, 'window', 7, 3, { curtain: '#8a8aa0', solid: false });
    P(m, 'noticeboard', 5, 3, { solid: false });
    m.check(5, 3, ex(g => (g.flag('parade.arrests') || g.flag('epilogue.done'))
      ? ['The PARK CLOSED notice is still on the corkboard. Grumble has stamped it EXHIBIT A.']
      : g.flag('conspiracy.grumbleNotes')
      ? ['A notice on the corkboard: PARK CLOSED FOR SAFETY REVIEW (PENDING). — Chief Ranger Thorne.', 'Grumble has circled the date. And the word PENDING. And then, after some thought, the whole notice.']
      : ['A notice on the corkboard: PARK CLOSED FOR SAFETY REVIEW (PENDING). — Chief Ranger Thorne.', 'Pinned up "for awareness." Next to it, a lunch menu. The lunch menu has more detail.']));
    P(m, 'bookshelf', 2, 5, { seed: 31, color: '#6a5a4a' });
    P(m, 'plant', 8, 5, { pot: '#5a6a8a' });
    P(m, 'chair', 4, 9, { color: '#5a4a3a' }); P(m, 'chair', 6, 9, { color: '#5a4a3a' });
    m.check(2, 5, ex(['Grumble\'s shelf: POLICE PROCEDURES, VOL. 1-12. CROSSWORDS, VOL. 1-212.', 'The crosswords are much more worn.']));
    m.check(6, 8, ex(['On the desk: a thermos of soup, a crossword (half done), and a framed photo of a very calm lake.', 'Written on the frame: "someday."']));
    m.present(2, 11, 'momsoup', 'precinct.p_soup');

    // ---- bullpen (x10..19, y4..11)
    P(m, 'desk', 13, 7, { dx: 0 }); m.solid(12, 7, 3, 1);
    P(m, 'desk', 17, 7, { dx: 0 }); m.solid(16, 7, 3, 1);
    m.npc('mendez', 13, 6, { look: LOOK.cop1, dir: 'down', talk: tri('Officer Mendez', ["I'm writing up a report on a goose in a crown.", 'Box 7 asks "Was the suspect armed?" I wrote "with dignity."'], ["Today's report: 'Vending machine, subway, rhyming.' Box 7: 'Was the suspect armed?'", "I wrote 'with snacks.' I'm getting good at this."], ["Slow day. I'm writing a report about how slow the day is.", "It's the most relaxing report I've ever written."]) });
    m.npc('park', 17, 6, { look: LOOK.cop2, dir: 'down', talk: rot('Officer Park', 'park', [
      ["Officer Park. Yes, like the park. Yes, people make the joke. Yes, I've heard it.", "No, I don't get free admission. It's a park. It's free for everybody."],
      ["We got a call: 'The ground is humming.' I went out. The ground was humming.", 'I wrote it down. That\'s all you can do with some things. Write them down.'],
      ["Grumble and I came up together. Academy class of '12.", "He used to laugh. Ha. Once. In 2014. I was there. It was beautiful."],
    ]) });
    m.npc('dibs', 15, 10, { look: LOOK.rookie, wander: 2, talk: tri('Officer Dibs', ["Rookie. First week. Gotta say, I expected more car chases.", 'So far: one goose, two gnomes, and a hamster who tried to sell me a bag.'], ["Rookie Dibs! Are you the turtle doing the 27B/6? Everyone's talking about you!", "Sarge says if you pull it off you'll be 'the most organized thing to happen to this city since the city.'"], ['Grumble put in for a personal day. He told me to "hold down the fort" when he goes.', "I've been practicing. With both hands. Nothing's happened. I'm SO proud."]) });
    P(m, 'fridge', 11, 4, { color: '#8a94a4' });
    m.check(11, 4, ex(['EVIDENCE LOCKER. Inside: a tiny crown (goose-sized), a picket sign reading GNOMES ARE PEOPLE TOO, and a Mystery Bag.', 'The Mystery Bag is labeled "DO NOT OPEN. WE OPENED IT. IT WAS JUST ANOTHER BAG."']));
    P(m, 'shelf', 18, 4, { w: 2, dx: -8, seed: 41 });
    m.check(18, 4, function* (g) { yield* lostAndFound(g, false); }, { w: 2 });
    P(m, 'watercooler', 15, 4);
    m.check(15, 4, ex('The precinct water cooler. A sign: "COFFEE IS NOT EVIDENCE. STOP TAGGING THE COFFEE."'));
    P(m, 'printer', 11, 10);
    P(m, 'noticeboard', 13, 11, { dx: 8 }); m.check(13, 11, ex(['The duty roster. Grumble: DAYS. Grumble: NIGHTS (Lumen). Grumble: WEEKENDS (sleep, hopefully).', 'Someone added a gold star next to "sleep, hopefully."']), { w: 2 });
    m.present(19, 10, 'popper', 'precinct.p_popper');

    // ---- holding cell (x21..27, y4..12) — talk through the bars
    P(m, 'bench', 25, 5, { solid: true }); P(m, 'bed', 26, 10, { color: '#6a6a7a' });
    m.npc('cell_pigeon', 21, 5, { ...PLAIN_PIGEON(), dir: 'left', talk: tri('Detained Pigeon', ['Coo.', '(The charge sheet reads: LOITERING WITH INTENT TO COO.)'], ["Coo. (He's been here three days. He says he'll never coo again. He is cooing as he says it.)"], ['Coo! (He has been released on his own recognizance. He refuses to leave. He likes the bench.)']) });
    m.npc('cell_raccoon', 21, 7, { ...RACCOON(), dir: 'left', talk: tri('Detained Raccoon', ["I'm in here voluntarily. For the free sandwich.", 'Turkey. On Tuesdays it\'s ham. I schedule my crimes.'], ['The Mayor is at City Hall today. Being recognized, hopefully. Or at least seen.', "I'm in here voluntarily. Sandwich day."], ["We got our stamp on a city form! I'm only in here now out of habit."]) });
    m.npc('cell_gnome', 21, 9, { ...critter('gnome'), dir: 'left', talk: tri('Detained Gnome', ["Crossed jurisdictional lines. I was picketing in the wrong zip code.", 'I regret nothing. I regret the zip code.'], ['Gnome Local 9 will hear of this. Gnome Local 9 has heard of this. Gnome Local 9 has sent a fruit basket.'], ["My lawyer's a garden hose. He's very good. He's never lost a case. He's never had a case."]) });
    m.npc('cell_mime', 21, 11, { look: LOOK.mime, dir: 'left', talk: ex(['The mime is detained for blocking a sidewalk with an invisible wall.', 'He mimes being trapped in a box. The other detainees have asked him to stop. It makes the cell feel smaller.']) });
    m.check(20, 5, function* (g) { yield* m_talk(g, 'cell_pigeon'); });
    m.check(20, 7, function* (g) { yield* m_talk(g, 'cell_raccoon'); });
    m.check(20, 9, function* (g) { yield* m_talk(g, 'cell_gnome'); });
    m.check(20, 11, function* (g) { yield* m_talk(g, 'cell_mime'); });
    m.check(23, 13, ex('HOLDING CELL. Capacity: 6. Current: 4. Current mood: surprisingly fine.'));

    // ---- lobby (y14..22)
    P(m, 'noticeboard', 6, 15, { dx: 0 });
    m.check(5, 15, ex(g => [
      'WANTED POSTERS.',
      'WANTED: one goose, crowned. Answers to "Your Majesty." Do not approach without bread.',
      g.flag('ch4.done') ? 'WANTED (FOR QUESTIONING): one hamster, re: Mystery Bags. A note: "nevermind, he\'s with the turtle."' : 'WANTED: information on a humming noise. Any information. Please.',
      'MISSING: one duck. White. Blue wingtips. Answers to Quack. Call the pond.',
    ]), { w: 3 });
    P(m, 'watercooler', 25, 15);
    P(m, 'plant', 2, 22); P(m, 'plant', 27, 22); P(m, 'plant', 27, 15); P(m, 'plant', 2, 15);
    chairs(m, 17, [3, 4, 6, 7, 21, 22, 24, 25], '#3a5aa8');
    m.bench(9, 21);
    m.phone(26, 20);
    P(m, 'bin', 19, 21); P(m, 'crate', 26, 17, { stack: 2 }); P(m, 'papers', 3, 19, { solid: false, seed: 4 });
    m.check(26, 17, ex('Crates labeled LOST & FOUND — OVERFLOW. One is just mittens. One is just left mittens. Someone has a system.'));
    m.npc('pacer', 14, 17, { look: LOOK.cop1, wander: 3, talk: rot('Officer Tran', 'tran', [
      ["I'm pacing. I've worn a path in the tile. The City Hall janitor came by to look at it. Professional respect."],
      ["The goose case is still open. The goose isn't hiding. He's at the fountain. He gave up the crown, but he kept the sash. We just don't know what the charge is.", "'Being a goose, but more' isn't in the code."],
    ]) });
    m.npc('hotdogguy', 5, 17, { look: LOOK.hotdogman, dir: 'down', talk: tri('Complainant', ["I'm reporting a stolen hot dog.", "The suspect was gray, about a foot tall, and said 'coo.' I'd know that coo anywhere."], ["Still reporting the hot dog. They asked me to describe the suspect.", "I said 'pigeon.' They said 'which one.' I didn't have a good answer. I've learned a lot about myself today."], ["They found my hot dog! Well. They found the pigeon. He apologized. We're friends now. It's complicated."]) });
    m.npc('gnomelady', 23, 17, { look: LOOK.gnomelady, dir: 'down', talk: tri('Mrs. Hubbard', ["My lawn gnome walked off my lawn. Walked. Off. I want to report a missing gnome.", 'They asked for a photo. I have forty. Would you like to see forty photos of a gnome?'], ["They said my gnome WAS 'on strike.' On STRIKE. From WHAT? Standing still?", 'He was very good at it. I want that on the record.'], ['My gnome came home! He has dental now. I don\'t know who\'s paying for it. I suspect it\'s me.']) });
    m.npc('lostkid', 17, 19, { look: LOOK.kid, wander: 1, talk: tri('Lost Kid', ["I'm not lost. My mom's lost. I'm waiting here for her to get found.", 'This is what you do. The officer said.'], ["Mom's still lost. I've been very patient. The officer gave me a sticker that says DEPUTY.", "I'm a deputy now. I've deputized the plant."], ["Mom got found! She was at City Hall. In the line. She says she'll explain later. She won't."]) });
    m.npc('police_pigeon', 12, 18, { ...PLAIN_PIGEON(), wander: 2, talk: ex(['Coo coo.', '(A pigeon filling out a complaint form with its foot. The complaint is about another pigeon. It is very detailed.)']) });
    m.npc('tourist', 20, 21, { look: LOOK.tourist, dir: 'left', talk: rot('Tourist', 'tourist', [
      ['Excuse me, is this the Bellwether Museum of Natural History?', "...A precinct? Well, there's a mime in a cell and a raccoon eating a sandwich. Close enough. I'm getting my money's worth."],
      ["I came for the parade! I got here a month early. I misread the brochure. I live here now, I think."],
    ]) });
  },
});
// talk to an NPC by id from a check (cells, counters)
function* m_talk(g, id) {
  const n = g.game.overworld?.npcById?.(id);
  if (n && n.talk) yield* n.talk(g);
}
// shared chairs helper for maps outside city_hall's closure
function chairs(m, y, xs, color = '#5a7ab8') { for (const x of xs) { P(m, 'chair', x, y, { color }); m.solid(x, y); } }

// ============================================================== SUBWAY map
defineMap('city_subway', {
  name: 'Bellwether Subway', w: 60, h: 44, ground: T.VOID, music: 'subway', bg: 'city',
  build(m) {
    m.onEnter(maybeIntro);
    // ---- concourse (x2..21, y2..12); stairs up to the street at x10..11
    room(m, 2, 2, 20, 11, T.TILE, 'brick', [10, 11]);
    m.warp(10, 2, 2, 1, 'city', 'fromSubway');
    m.spawn('entrance', 10, 5, 'down'); m.start(10, 5, 'down');
    m.check(12, 3, ex('A tiled sign: STREET LEVEL ↑. Somebody has added: "(the sky is up there, if you miss it)."'));
    // fare line at y9 with turnstiles at x10..11
    P(m, 'counter', 2, 9, { w: 8, dx: -8, color: '#7a7a92', top: '#c8ccd6', solid: false }); m.solid(2, 9, 8, 1);
    P(m, 'counter', 12, 9, { w: 10, dx: -8, color: '#7a7a92', top: '#c8ccd6', solid: false }); m.solid(12, 9, 10, 1);
    P(m, 'register', 9, 9, { solid: false }); P(m, 'register', 12, 9, { solid: false });
    m.check(9, 9, ex(['The turnstile says INSERT TOKEN.', "It has been broken in the 'free' direction since 1997. Nobody has reported it. Everybody loves it."]));
    m.check(12, 9, ex(['The other turnstile. It says THANK YOU. It says it to everybody. It says it to pigeons.']));
    // token booth
    P(m, 'counter', 17, 8, { w: 3, dx: -8, color: '#3a6a5a', solid: false }); m.solid(17, 8, 3, 1);
    m.npc('phyllis', 18, 7, { look: LOOK.phyllis, dir: 'down', talk: tri('Phyllis', ["Token booth. I'd sell you a token, but the turnstile's broken. In your favor.", "I've sat here eleven years. I've sold four tokens. Three to the same guy. He collects them."], ['Old Bellwether Avenue station? Through the maintenance door, east end of the platform.', 'Earl will let you through. Earl lets everybody through. Earl is a very bad door.'], ["The Notary's been nice since you went down there. It sent me a rhyme by pneumatic tube.", "'Phyllis, Phyllis, booth of glass, thank you for the sandwich pass.' I'm having it framed."]) });
    m.check(18, 8, function* (g) { yield* m_talk(g, 'phyllis'); }, { w: 1 });
    // snack stand
    P(m, 'counter', 3, 7, { w: 3, dx: -8, color: '#c8443a', top: '#f4ece0', solid: false }); m.solid(3, 7, 3, 1);
    P(m, 'stove', 3, 6);
    m.npc('nadia', 5, 6, { look: LOOK.nadia, dir: 'down', talk: nadia });
    m.check(4, 7, nadia, { w: 2 });
    // concourse furnishings
    P(m, 'newsbox', 8, 4); P(m, 'bin', 13, 4); P(m, 'vending', 15, 4, { color: '#4a7ae8' });
    m.check(15, 4, ex(['A regular vending machine. It does not think it is a notary.', 'It does, however, think it is a little bit better than you. You can tell.']));
    m.check(8, 4, ex(['The Bellwether Bugle. Headline: "MAN STILL IN LINE, DAY 10,512."', 'Below the fold: "GROUND HUMS; EXPERTS SHRUG."']));
    P(m, 'noticeboard', 6, 11, { dx: 8 });
    m.check(6, 11, ex(['A subway map. It is a circle. Every stop on it says YOU ARE HERE.', "Somebody has written 'existential' underneath. Somebody else has written 'no, just bad.'"]), { w: 2 });
    m.bench(16, 6);
    m.phone(20, 5);
    P(m, 'plant', 21, 11, { pot: '#5a5a6a' }); P(m, 'plant', 2, 11, { pot: '#5a5a6a' });
    m.npc('commuterA', 14, 11, { look: LOOK.commuterA, wander: 2, talk: tri('Commuter', ["I'm late. I'm always late. The train's always late. We're perfectly matched.", "If it's ever on time, I don't know what we'd talk about."], ["Next train: 'soon.' It's said 'soon' since I got here.", "I've decided that 'soon' is a place. I live in Soon now."]) });
    m.npc('commuterB', 4, 11, { look: LOOK.commuterB, dir: 'right', talk: function* (g) {
      yield g.say('Commuter', "Sorry — have you seen a train? About yay big? Makes a sort of 'whoosh'?");
      yield* chime(g, 'spike', "I have seen trains. In my day I did a promotional tour by rail. Six cities. Two blue ribbons.");
      yield g.say('Commuter', '...Was it this one?');
      yield* chime(g, 'spike', "No. That one arrived.");
    } });

    // ---- stairs down + platform (x2..47, y13..19); tracks y20..22; far wall y23
    m.rect(T.CONCRETE, 10, 13, 2, 2);
    room(m, 2, 13, 46, 7, T.CONCRETE, 'brick', [10, 11]);
    m.rect(T.SAND, 2, 19, 46, 1);
    m.rect(T.ROAD, 2, 20, 46, 3); m.solid(2, 20, 46, 3);
    if (!P(m, 'rail', 2, 21, { w: 46, ballast: true, dx: -8, dy: -16, solid: false })) m.rect(T.CROSSWALK, 2, 21, 46, 1);
    m.rect(T.BRICK, 2, 23, 46, 1); m.solid(2, 23, 46, 1);
    m.check(10, 20, ex(['The tracks. The rails shine like nobody has used them in a while.', "Somebody has left a single flower on the tie. Out of respect for the train, maybe. Or out of hope."]), { w: 30 });
    for (const x of [7, 19, 31, 43]) P(m, 'streetlight', x, 15);
    P(m, 'bench', 14, 15, { solid: true }); P(m, 'bench', 26, 15, { solid: true }); P(m, 'bench', 38, 15, { solid: true });
    P(m, 'bin', 22, 15); P(m, 'bin', 35, 15); P(m, 'vending', 4, 15, { color: '#e84a52' });
    m.check(4, 15, ex(["A red vending machine. A note: OUT OF ORDER. IT'S THINKING.", 'You press your ear to it. It is, in fact, thinking.']));
    m.check(16, 14, ex(['A big board: NEXT TRAIN — SOON.', 'Under it, a smaller board: TRAIN AFTER THAT — ALSO SOON.']), { w: 2 });
    m.check(9, 14, ex(['A poster: LUMEN DEVELOPMENT — "BUILDING TOMORROW\'S PARKS TODAY!"', 'There is a drawing of a park with no trees in it, and very clean benches, and a fountain shaped like a logo.', "Somebody has drawn a small tree in the corner, in pen."]));
    m.check(24, 14, ex(g => g.flag('ch6.done')
      ? ['A flyer: LOST — ONE DUCK. White. Blue wingtips. Answers to Quack. CALL THE POND.', 'Someone has written across it, in big happy letters: FOUND!!!']
      : ['A flyer: LOST — ONE DUCK. White. Blue wingtips. Answers to "Quack." CALL THE POND.', 'It smells faintly of lavender hand cream. Professor Plumb has been putting these up all over the city.']));
    m.check(33, 14, ex(['A poster: "THE BELLWETHER DAY PARADE — COMING SOON!" A marching band, a float shaped like a goose, balloons.', 'Somebody has scrawled across it: "the goose is real now"']));
    m.check(41, 14, ex(['Graffiti: "THE GROUND SAID OW."', "Underneath, in a different hand: \"we know. we're working on it.\""]));
    m.present(2, 18, 'hotdog', 'subway.p_hotdog');
    m.npc('busker', 20, 17, { look: LOOK.busker, dir: 'down', talk: rot('Busker', 'busker', [
      ['(The busker is playing the same three notes on a saxophone. Over and over.)', "These are the only three notes the tunnel likes. I tried a fourth one once. The tunnel didn't care for it."],
      ["Lately the tunnel's been humming back. Low. Like a note under my notes.", "It's sad, man. I've been trying to find the chord that cheers it up."],
      ['Tips go in the case. The case is empty. The case is a concept album.'],
    ]) });
    m.npc('newsman', 28, 17, { look: LOOK.newspaper, dir: 'down', talk: tri('Man with Newspaper', ["I'm reading the paper from March of 1997. It's the last one I bought.", "I'm on page 6. I'm in no hurry. Nothing's happened since. That I know of."], ["Page 7! Big news: City Hall installs new 'take a number' machine. Promises 'shorter waits.'", "I'll let you know how that turns out."], ['I heard the line at City Hall moved. I had to put the paper down. I had to put the paper DOWN.']) });
    m.npc('skaterkid', 34, 17, { look: LOOK.skaterkid, wander: 2, talk: tri('Skater Kid', ["My crew skates the old tunnels. Smooth floors. No grown-ups. No trains. Paradise.", "Don't go down there. ...Unless you can ollie. Can you ollie? You're a turtle. You're basically a skateboard with opinions."], ["You're going to the old station? Cool. My crew's down there. They'll try to scuff you.", "It's not personal. It's a skating thing. You wouldn't get it. You're a turtle. You have a shell. You'd be a natural, actually."], ["You beat the Notary machine? My crew wrote you a song. It's one note. It's a really good note."]) });
    m.npc('pigeoncommuter', 40, 17, { ...PIGEON(), dir: 'down', talk: tri('Commuting Pigeon', ["I'm commutin' to the Local. Rooftops. Faster by subway when you're tired of flyin'.", 'Every pigeon gets tired of flyin\'. Nobody talks about it.'], ['Goin\' up to the Local. Big meetin\' if Sal gets a quorum. He never gets a quorum.', "Too many breaks. Not complainin'. Just sayin'."], ['Local passed a resolution about you. "Turtle: good."', 'Unanimous. Lou moved to amend it to "Turtle: good, and also Lou gets a bell." Tabled.']) });
    m.npc('ratconductor', 45, 18, { ...critter('rat', 'pigeon'), dir: 'left', talk: ex(['Squeak! Squeak squeak.', '(A rat in a tiny conductor\'s hat. He is checking tickets. Nobody has a ticket. He seems fine with that. He punches the air.)']) });
    m.npc('platformpair1', 8, 17, { look: LOOK.commuterC, dir: 'right', talk: function* (g) {
      yield g.say('Tina', "I'm telling you, the train will come.");
      yield g.say('Marco', "Tina. We've been dating for four years. We met on this platform. Waiting for this train.");
      yield g.say('Tina', "And it will come. And when it comes we'll be on our way to our first date.");
      yield g.say('Marco', "...I love you, Tina.");
    } });
    m.npc('platformpair2', 9, 17, { look: LOOK.commuterA, dir: 'left', talk: function* (g) {
      yield g.say('Marco', "Our first date is going to be dinner at the place on Fourth Street.");
      yield g.say('Tina', 'It closed in 2015.');
      yield g.say('Marco', "Then we'll have a lot to talk about on the way.");
    } });
    m.npc('commuterD', 12, 17, { look: LOOK.commuterB, dir: 'down', talk: rot('Commuter', 'commD', [
      ["I've read every ad on this platform eleven times. I now believe I need a mattress, a lawyer, and a better mattress."],
      ['The board says SOON. My boss says NOW. My heart says LATER. The train says nothing. The train is wise.'],
    ]) });
    m.npc('commuterE', 38, 18, { look: LOOK.commuterC, dir: 'left', wander: 1, talk: tri('Commuter', ['Do you hear that hum? Under the tracks?', "I thought it was the train. It's been 'the train' for nine days."], ['Still hearing the hum. I told my therapist about it.', 'She said, "And how does the hum make you feel?" I said, "Hummed." We\'re making real progress.'], ["The hum's softer lately. I miss it a little. It was like a cat purring. A really big, sad cat."]) });
    m.npc('mime2', 31, 18, { look: LOOK.mime, dir: 'down', talk: ex(['A mime is pretending to be trapped in an invisible subway car.', 'The car is not arriving either. He looks at his invisible watch. He shakes his invisible head.']) });

    // ---- maintenance door (48,16) and Earl
    m.rect(T.CONCRETE, 48, 16, 1, 1);
    m.check(46, 14, ex(['A door: MAINTENANCE — AUTHORIZED PERSONNEL ONLY.', 'Somebody has written underneath: "and rats."']));
    m.npc('earl_block', 48, 16, { look: LOOK.earl, dir: 'left', when: s => !s.flag('ch5.started'), talk: earlTalk });
    m.npc('earl', 46, 18, { look: LOOK.earl, dir: 'left', when: s => s.flag('ch5.started'), talk: earlTalk });

    // ---- maintenance tunnels
    m.rect(T.CAVE, 49, 15, 9, 3);
    m.rect(T.CAVE, 55, 15, 3, 25);
    m.rect(T.CAVE, 40, 26, 15, 3);
    m.ellipse(T.CAVE, 38, 27, 4.5, 3.2);
    m.rect(T.CAVE, 44, 37, 14, 3);
    for (const [x, y] of [[50, 15], [56, 22], [56, 33], [46, 38], [41, 27]]) m.light(x, y, 44, '#ffe0a0');
    P(m, 'pipes', 52, 15, { solid: false }); P(m, 'pipes', 57, 30, { solid: false });
    P(m, 'streetlight', 57, 18); P(m, 'streetlight', 55, 35);
    P(m, 'barrier', 44, 26); P(m, 'cone', 49, 28); P(m, 'cone', 50, 26);
    P(m, 'dirtpile', 56, 25, { solid: false });
    for (const [x, y] of [[50, 17], [56, 16], [56, 28], [52, 27], [46, 27], [56, 37], [50, 38]]) m.light(x, y, 36, '#ffd890');
    P(m, 'crate', 42, 26, { stack: 2 }); P(m, 'crate', 57, 24); P(m, 'toolbox', 47, 26); P(m, 'conestack', 53, 28);
    P(m, 'pallet', 57, 33); P(m, 'barrel', 55, 21); P(m, 'ladder', 49, 15, { solid: false });
    m.check(47, 26, ex(["A toolbox. Inside: a wrench, a flashlight, and a note: 'EARL — DON'T LEND THE WRENCH TO THE RATS AGAIN.'"]));
    m.check(57, 37, ex(['A stenciled sign: RAILS END HERE.', 'Someone has added below it: "the walking doesn\'t."']));
    m.npc('tunnelrat2', 56, 34, { ...critter('rat', 'pigeon'), wander: 1, talk: ex(['Squeak.', '(A rat with a tiny hard hat. It is supervising a crumb. The crumb is ahead of schedule.)']) });
    m.check(53, 15, ex(['A sign stenciled on the tunnel wall: BELLWETHER AVE ↓ (CLOSED 1974).', 'Under it: "and yet."']));
    m.check(36, 27, ex(['Skater graffiti: "OLD BELLWETHER CREW — NO TRAINS, NO PAINS."', 'And, smaller: "please don\'t tell our moms we\'re down here. they think we\'re at the library."']));
    m.present(35, 28, 'tiny_skates', 'subway.p_skates');
    m.present(57, 39, 'pep', 'subway.p_pep');
    m.npc('tunnelrat', 42, 27, { ...critter('rat', 'pigeon'), wander: 1, talk: ex(['Squeak squeak squeak.', '(It seems to be minutes from a rat meeting. Item one: cheese. Item two: cheese, continued. Any other business: the humming.)']) });
    m.spawns([{ x: 55, y: 19, w: 3, h: 16 }, { x: 41, y: 26, w: 12, h: 3 }, { x: 45, y: 37, w: 10, h: 3 }], [['rat', 3], ['skater', 2], ['stern', 2], ['raccoon', 1]], 5);
    m.enemy('rat', 56, 30, { wander: 2, encounter: 'subway_ratpack' });
    m.enemy('skater', 38, 26, { wander: 2, encounter: 'subway_skaters' });
    m.enemy('rat', 48, 38, { wander: 2, encounter: 'subway_mixed' });

    // ---- old Bellwether Avenue station (x18..43, y31..41)
    room(m, 18, 31, 26, 11, T.TILE, 'plain');
    m.rect(T.ROAD, 18, 40, 26, 2); m.solid(18, 40, 26, 2);
    if (!P(m, 'rail', 18, 40, { w: 26, ballast: true, dx: -8, dy: -16, solid: false })) m.rect(T.CROSSWALK, 18, 40, 26, 1);
    m.rect(T.SAND, 18, 39, 26, 1);
    m.check(27, 32, ex(['Old tile lettering: BELLWETHER AVE.', 'Somebody, a long time ago, wrote under it in chalk: "and yet." The chalk has been redone, recently. Somebody keeps it up.']), { w: 3 });
    m.check(36, 32, ex(['A poster from 1974: "THE FUTURE IS UNDERGROUND!"', "It's mostly right, as it turns out. Just not how they meant it."]));
    m.check(21, 32, ex(['A 1974 timetable. Every train is listed as "ON TIME."', 'It is very calming to read.']));
    for (const x of [20, 42]) P(m, 'streetlight', x, 33);
    m.light(30, 34, 70, '#a0fff0');
    P(m, 'bench', 23, 34, { solid: true }); P(m, 'bench', 40, 37, { solid: true });
    m.bench(36, 34);
    P(m, 'lostpile', 20, 35, { solid: true });
    P(m, 'dirtpile', 26, 35, { solid: true }); P(m, 'cone', 25, 36); P(m, 'cone', 28, 36); P(m, 'crate', 42, 38, { stack: 2 });
    P(m, 'barrier', 42, 35); P(m, 'newsbox', 22, 33); P(m, 'bin', 34, 33); P(m, 'pipes', 40, 33, { solid: true });
    m.check(22, 33, ex(['A newspaper box from 1974. The last paper inside: "SUBWAY STATION TO CLOSE; COMMUTERS VOW TO WAIT ANYWAY."', 'Some of them did.']));
    m.check(26, 34, ex('A pile of rubble with a hand-lettered sign stuck in it: "RUBBLE (HISTORIC)."'));
    m.npc('ratfam', 23, 37, { ...critter('rat', 'pigeon'), wander: 2, talk: ex(['Squeak.', '(A rat pushing a tiny shopping cart made from a matchbox. It is full of crumbs. It is a big day for this rat.)']) });
    m.npc('trainfan', 37, 38, { look: LOOK.newspaper, dir: 'left', talk: tri('Train Enthusiast', ["I photograph trains. This station hasn't had one since 1974.", "I have four thousand photos of the tracks. They're very consistent. That's what I like about them."], ["The vending machine here rhymes at me when I take its picture.", "'Click and flash and snap and shoot — I'm not a train, but I'm still cute.' I couldn't argue."]) });
    m.check(20, 34, ex(['A pile of things people dropped onto the tracks over fifty years. Keys, mittens, a whole trombone.', 'They have been piled, carefully, by somebody. Maybe the rats. Maybe the station.']));
    m.npc('notary', 30, 33, { ...(ENEMY_ART_IDS.includes('vending') ? { enemyArt: 'vending' } : { prop: 'vending', propOpts: { color: '#3a8a8a', eyes: true } }), dir: 'down', face: false, talk: notary });
    m.check(30, 34, notary);
    m.check(31, 32, ex(['A brass plaque, screwed into the wall above the machine: NOTARY PUBLIC.', 'It was not there in 1974. Nobody knows who put it there. The machine says it "earned it."']));
    m.npc('oldconductor', 25, 36, { look: LOOK.conductor, dir: 'down', talk: tri('Old Conductor', ["I come down here to wait for the 4:10 from 1974. It's late.", "It's always a little late. That's how you know it's still coming."], ["You're here for the machine? It's been strange lately. Rattling. Rhyming angrier.", 'The ground got to it, I think. It gets to all of us, a little.'], ['The machine and I play cards now. It rhymes its bets. I always lose.', "Can't beat a thing that rhymes 'full house' with 'church mouse.'"]) });
    m.npc('ratchoir1', 33, 37, { ...critter('rat', 'pigeon'), dir: 'left', talk: ex(['Squeak squeak. (A small choir of rats. They are rehearsing.)', '(It is a song about cheese. It is surprisingly moving.)']) });
    m.npc('ratchoir2', 34, 38, { ...critter('rat', 'pigeon'), dir: 'left', talk: ex(['Squeak. (This rat is the tenor. He knows it. He is insufferable about it.)']) });
    m.npc('stationskater', 39, 35, { look: LOOK.skaterkid, wander: 1, talk: tri('Skater', ["Station's closed, dude.", "...We're not here. You didn't see us. We're at the library."], ['The vending machine went off on us last week. Rhymed so hard my board split.', "Be careful. Or don't. I'm not your mom. Don't tell my mom."], ['Machine says you\'re "rad and kind, of the notarized kind." Highest honor down here.']) });
  },
});
function* nadia(g) {
  yield* rot('Nadia', 'nadia', [
    ["Nadia's Underground Snacks. Twenty-two years under the street.", "I know every regular by their shoes. You don't have shoes. That's new."],
    ["Hot dogs are fresh. 'Fresh' is a subway word. It means 'hot.'"],
    g => stage(g) >= 1 ? ["You're going down to the old station? Take snacks. The rats respect a well-fed traveler.", "They respect one who shares even more. Share a pretzel and they'll walk you home."] : ['The ground started humming nine days ago. My soup ripples. I serve it anyway. Extra texture.'],
  ])(g);
  yield g.shop('subway_snacks');
}

// ============================================================== ROOFTOP map
defineMap('city_rooftop', {
  name: 'Rooftops — Local 212', w: 64, h: 44, ground: T.VOID, music: 'rooftop', bg: 'city',
  build(m) {
    m.onEnter(maybeIntro);
    // ---- Roof A: the fire escape landing (x2..17, y30..41)
    m.rect(T.CONCRETE, 2, 30, 16, 12);
    m.rect(T.WOOD, 5, 42, 2, 1);
    m.warp(5, 42, 2, 1, 'city', 'fromRooftop');
    m.spawn('entrance', 5, 40, 'up'); m.start(5, 40, 'up');
    P(m, 'sign', 8, 40);
    m.check(8, 40, ex(['ROOF ACCESS. PIGEONS ONLY.', "The 'only' has been underlined three times. Then someone added: 'and their guests (if nice).'"]));
    P(m, 'chainfence', 7, 41, { w: 10, dx: -8, solid: false }); P(m, 'chainfence', 2, 41, { w: 2, dx: -8, solid: false });
    P(m, 'pipes', 10, 33, { solid: true });
    P(m, 'planter', 3, 31); P(m, 'planter', 3, 35);
    m.bench(13, 31);
    m.phone(16, 31);
    P(m, 'streetlight', 17, 36);
    P(m, 'bin', 15, 39);
    P(m, 'rug', 7, 35, { w: 2, h: 2, color: '#8ac8e8', dx: -8, solid: false }); m.check(7, 36, ex('A skylight. Below: the top floor of an apartment. A man is watching a cooking show and eating cereal. He waves. You wave back.'), { w: 2 });
    P(m, 'birdhouse', 5, 31); P(m, 'barrel', 16, 34); P(m, 'crate', 3, 39);
    P(m, 'picnicblanket', 10, 39, { color: '#4ac8a8', solid: false });
    m.npc('sunbather', 10, 39, { look: { skin: 'c', hair: '#e8b040', hairStyle: 'long', shirt: '#f070a0', pants: '#4ac8e8' }, dir: 'down', talk: tri('Sunbather', ["Tar beach. Best beach in the city. No sand, no waves, no sharks.", 'Just pigeons. The pigeons are worse than sharks, honestly. Sharks don\'t unionize.'], ["The pigeons asked me to move my towel. 'Break zone.' I said I'm on break too.", "They gave me an honorary membership. I have a card now. It's a cracker with a stamp on it."]) });
    ledge(m, 2, 17, 30, [9, 10]);
    m.npc('washer', 11, 37, { look: LOOK.washer, dir: 'left', talk: tri('Window Washer', ["I wash the windows on City Hall. Every window.", "By the time I finish the last one, the first one's dirty again. It's like painting a bridge. Or being alive."], ["The pigeons won't let me on the north roof during their break. Their break is all the time.", "I'm not mad. I'm learning to take breaks. I'm on one right now. It's going great."], ["Pigeons gave me a guest pass! Laminated! I've never been laminated before!"]) });
    m.npc('kitekid', 6, 33, { look: LOOK.kiteKid, wander: 1, talk: rot('Kid with String', 'kite', [
      ["I'm flying a kite! ...The kite is gone. I'm flying a string now.", "It's very relaxing. The string doesn't go anywhere."],
      ['A pigeon took my kite. He said it was for "union business." I believe him. He had a little hat.'],
    ]) });
    m.npc('roofpigeonA', 15, 34, { ...PLAIN_PIGEON(), wander: 2, talk: ex(['Coo.', "(This pigeon isn't in the union. He's what the union calls 'management.' He manages to sit on things.)"]) });

    // ---- plank A -> B, Roof B (x22..37, y26..41)
    m.rect(T.WOOD, 18, 34, 4, 2);
    P(m, 'sign', 17, 33);
    m.check(17, 33, ex(['THE SHORT PLANK. Load limit: four animals and their feelings.']));
    m.rect(T.PLAZA, 22, 26, 16, 16);
    m.rect(T.WOOD, 29, 27, 6, 4); m.solid(30, 27, 4, 2);
    P(m, 'pipes', 32, 29, { solid: false });
    m.check(30, 28, ex(['The water tower. Way up top, painted in tiny letters: "LOCAL 212 — EST. FOREVER."', 'A ladder goes up. A sign on it says BREAK IN PROGRESS. DO NOT CLIMB. DO NOT CLIMB DURING THE NEXT BREAK EITHER.']), { w: 4 });
    m.npc('dot', 31, 31, { ...PIGEON(), dir: 'down', when: s => !s.flag('roof.dot'), talk: dot });
    // Mrs. Okafor's rooftop garden
    m.rect(T.SOIL, 23, 37, 6, 4);
    for (const [x, y] of [[23, 37], [25, 37], [27, 37], [24, 39], [26, 39], [28, 39]]) P(m, 'flowers', x, y, { solid: false });
    P(m, 'planter', 29, 37); P(m, 'planter', 29, 40);
    m.npc('okafor', 26, 36, { look: LOOK.okafor, dir: 'down', talk: tri('Mrs. Okafor', ["My rooftop garden. Tomatoes, basil, and one stubborn pumpkin.", "The pigeons and I have an arrangement. They don't eat the tomatoes, and I don't report them to the union for working through lunch."], ["My tomatoes have been humming. Not the tomatoes themselves. The soil.", "The plants lean toward the west now. Toward that construction site. Like they're listening for something."], ["The tomatoes stopped leaning. They just sort of... relaxed. You did something, didn't you. Take a tomato. Take two."]) });
    m.present(23, 40, 'friendship_bracelet', 'roof.p_bracelet');
    P(m, 'picnic', 35, 38, { solid: true });
    P(m, 'pipes', 24, 28, { solid: true }); P(m, 'bin', 36, 27);
    P(m, 'laundryline', 23, 32, { w: 4, solid: false }); P(m, 'barrel', 37, 40); P(m, 'flowerpot', 22, 41);
    ledge(m, 22, 37, 26); ledge(m, 22, 37, 41, [23, 24, 25, 26, 27, 28]); P(m, 'planter', 37, 31); P(m, 'cone', 33, 33);
    P(m, 'stringlights', 33, 35, { solid: false }); P(m, 'streetlight', 22, 33);
    m.npc('roofpigeonB', 27, 31, { ...PLAIN_PIGEON(), wander: 2, talk: ex(['Coo.', '(A pigeon sunbathing with its wings spread. It looks like it is about to give a very important speech. It is not.)']) });
    m.npc('roofsquirrel', 36, 30, { ...critter('squirrel', 'pigeon'), wander: 2, talk: function* (g) {
      yield g.say(null, '(A city squirrel. Thinner than a park squirrel. Faster. Wears its tail like a scarf.)');
      yield* chime(g, 'hazel', "A cousin! Hello cousin! How many acorns do you have? I have one. His name is Steven. Do you name yours? You should name yours.");
      yield g.say(null, '(The city squirrel stares at Hazel. Then it pulls a sugar packet out of its cheek, slowly, like a detective showing a badge, and leaves.)');
    } });
    m.npc('breakA', 34, 36, { ...PIGEON(), dir: 'right', talk: function* (g) {
      yield g.say('Union Pigeon', "Article Four: a pigeon on break shall not be addressed.");
      yield g.say('Other Pigeon', 'You just addressed me.');
      yield g.say('Union Pigeon', '...I was on break when I did it. It cancels out.');
    } });
    m.npc('breakB', 36, 36, { ...PIGEON(), dir: 'left', talk: function* (g) {
      yield g.say('Other Pigeon', 'We had a vote on whether to have a vote on the break schedule.');
      yield g.say('Union Pigeon', 'Motion failed. We were on break.');
    } });

    // ---- plank B -> E, Roof E (x40..61, y28..41): the antenna
    m.rect(T.WOOD, 38, 33, 2, 2);
    m.rect(T.CONCRETE, 40, 28, 22, 14);
    P(m, ['antenna', 'flagpole'], 55, 31, { colors: ['#8a8aa0', '#c8ccd6'] }); m.solid(55, 31);
    m.check(55, 31, ex(['The big antenna. A sign: DANGER — HIGH VOLTAGE.', 'A smaller sign, in pigeon handwriting: "SIT-DOWN BREAK AREA. NO STANDING."']));
    P(m, 'pipes', 44, 30, { solid: true }); P(m, 'pipes', 59, 39, { solid: true });
    P(m, 'dumpster', 47, 40, { solid: true }); P(m, 'bin', 60, 33);
    P(m, 'stringlights', 50, 29, { solid: false });
    P(m, 'barrier', 42, 40); P(m, 'cone', 52, 31);
    P(m, 'crate', 46, 30, { stack: 2 }); P(m, 'crate', 48, 30); P(m, 'cooler', 49, 30);
    P(m, 'crate', 57, 38, { stack: 2 }); P(m, 'crate', 58, 38); P(m, 'gardenbed', 58, 35, { w: 2, dx: -8 });
    m.check(46, 30, ex('Two crates stenciled LOCAL 212 — EMERGENCY CRUSTS. They are, on inspection, mostly empty. It was a long winter.'));
    ledge(m, 40, 61, 28, [50, 51]); ledge(m, 40, 61, 41); P(m, 'planter', 61, 29); P(m, 'streetlight', 40, 34);
    m.npc('roofguyE', 45, 33, { look: { skin: 'b', hair: '#2a1a10', hairStyle: 'short', shirt: '#4a8a5a', pants: '#3a3a4a', accent: '#f2d24a', accentStyle: 'vest' }, wander: 2, talk: tri('Cable Guy', ["I'm here to fix the antenna. I've been here three days.", "The pigeons said I can't touch it during a break. There hasn't been a not-break."], ["I'm learning a lot about labor relations. I'm thinking of unionizing the cable company.", "Frankie's been very encouraging."]) });
    m.npc('frankie', 55, 33, { ...PIGEON(), dir: 'down', when: s => !s.flag('roof.frankie'), talk: frankie });
    m.npc('frankie_b1', 54, 34, { ...PIGEON(), dir: 'right', when: s => !s.flag('roof.frankie'), talk: ex(["Coo. (One of Frankie's boys. He's doing stretches for the grievance procedure.)"]) });
    m.npc('frankie_b2', 56, 34, { ...PIGEON(), dir: 'left', when: s => !s.flag('roof.frankie'), talk: ex(["Coo. (The other one of Frankie's boys. He's reading the bylaws. He's on page one. He's been on page one for a while.)"]) });
    m.npc('raccoon_roof', 59, 36, { ...RACCOON(), dir: 'left', talk: tri('Rooftop Raccoon', ["Raccoon Municipal Government, rooftop division. We collect the bins up here.", 'The pigeons are on break. We are never on break. That is the difference between a union and a government.'], ['Our Mayor went to City Hall to be recognized. We are very proud.', "If he gets recognized, I'll get a title. I want 'Vice Undersecretary of Up High.'"], ['I got my title! "Vice Undersecretary of Up High." It\'s written on a bottle cap. I wear it on a string. Two pigeons have saluted it. One was stretching.']) });
    m.spawns([{ x: 41, y: 36, w: 12, h: 5 }, { x: 42, y: 29, w: 6, h: 3 }], [['unionpigeon', 3], ['raccoon', 1], ['pigeon', 2]], 3);
    m.enemy('raccoon', 49, 37, { wander: 3, encounter: 'rooftop_alley' });

    // ---- plank E -> D, Roof D: Union HQ (x40..61, y4..22)
    m.rect(T.WOOD, 50, 23, 2, 5);
    m.check(52, 25, ex('A plank. A sign nailed to it: "UNION HALL ↑. Mind the break."'));
    m.rect(T.PLAZA, 40, 4, 22, 19);
    const hall = P(m, 'trailer', 51, 9, { sign: 'LOCAL 212', color: '#d8d0c0' });
    if (!hall) { m.rect(T.BRICK, 47, 5, 9, 4); m.solid(47, 5, 9, 4); }
    m.check(51, 9, ex(['The door of the Union Hall. A sign: MEETING IN PROGRESS.', 'You peek in. Nobody is inside. There is a coffee urn, a gavel, and a chair with SAL written on it in big letters.']));
    P(m, 'flagpole', 59, 6, { colors: ['#7a8ab8', '#f2d24a', '#7a8ab8'] });
    P(m, 'flagpole', 42, 6, { colors: ['#e84a52', '#f4f0e8', '#e84a52'] });
    P(m, 'noticeboard', 45, 12, { dx: 0 });
    m.check(44, 12, ex([
      'LOCAL 212 OFFICIAL BREAK SCHEDULE (LAMINATED)',
      '9:00 Coffee Break. 9:15 Break From Coffee Break. 9:30 Stretch. 9:45 Recovery From Stretch.',
      '10:00 Pre-Lunch. 11:00 Lunch. 1:00 Post-Lunch Reflection. 2:15 Dot\'s Break (Do Not Disturb Dot).',
      '2:30 Break From Dot\'s Break. 3:00 Reading of the Schedule. 3:05 Break.',
    ]), { w: 3 });
    for (const [x, t] of [[43, 'FAIR CRUMBS NOW'], [47, 'BREAKS ARE A RIGHT'], [56, 'WHAT DO WE WANT? BREAKS! WHEN DO WE WANT THEM? AFTER THIS BREAK!'], [60, 'LOCAL 212: STRONGER TOGETHER (ON BREAK)']]) {
      P(m, 'sign', x, 18); m.check(x, 18, ex(`A picket sign stuck in a flowerpot: "${t}"`));
    }
    P(m, 'planter', 41, 21); P(m, 'planter', 60, 21); P(m, 'planter', 41, 14);
    P(m, 'tent', 45, 8, { color: '#7a8ab8' });
    m.check(45, 7, ex(['A little striped tent: LOCAL 212 STRIKE HQ (BACKUP).', 'Inside: a cot, a thermos, and a laminated copy of the break schedule. It is very cozy. You can see why nobody wants to leave.']), { w: 2 });
    P(m, 'picnic', 55, 20, { solid: true }); P(m, 'pipes', 60, 9, { solid: true }); P(m, 'bin', 40, 9);
    P(m, 'streetlight', 40, 17); P(m, 'streetlight', 61, 17);
    ledge(m, 40, 61, 4); ledge(m, 40, 61, 22, [50, 51]);
    m.npc('picnicA', 54, 21, { ...PLAIN_PIGEON(), dir: 'right', talk: ex(['Coo. Coo coo.', '(Two pigeons sharing a bagel at the picnic table. They are not in the union. They are simply on a date.)']) });
    m.npc('picnicB', 57, 21, { ...PLAIN_PIGEON(), dir: 'left', talk: ex(['Coo...', '(This pigeon is gazing at the other pigeon over the bagel. Let them have this.)']) });
    P(m, 'stringlights', 51, 13, { solid: false });
    // Big Sal and the quorum
    P(m, 'bin', 52, 12, { tipped: false });
    m.npc('sal', 51, 12, { ...critter('bigsal', 'unionpigeon', 'pigeon'), dir: 'down', talk: sal });
    m.npc('dot_hall', 48, 14, { ...PIGEON(), dir: 'right', when: s => s.flag('roof.dot'), talk: tri('Dot', null, ["I'm here. Present. Technically this is a break from my break. Sal's fine with it. I didn't ask him.", "Your turtle's a world-class sitter. You can tell her I said so."]) });
    m.npc('lou_hall', 51, 15, { ...PIGEON(), dir: 'up', when: s => s.flag('roof.lou'), talk: tri('Lou', null, ["I'm here. I'm present. Under protest. But present.", g => g.flag('ch5.stampUnion') ? 'Bell got tabled. Tabled is not "no." I know the difference. I\'m very hopeful.' : 'If the bell comes up, somebody back me.']) });
    m.npc('frankie_hall', 54, 14, { ...PIGEON(), dir: 'left', when: s => s.flag('roof.frankie'), talk: tri('Frankie', null, ['Here. Procedurally satisfied. Here.', "Me and the boys might file a grievance about how good that grievance was. Just to stay in shape."]) });
    // union regulars
    P(m, 'counter', 57, 16, { w: 3, dx: -8, color: '#7a8ab8', top: '#f4f0e8', solid: false }); m.solid(57, 16, 3, 1);
    m.npc('rosie', 58, 15, { ...PIGEON(), dir: 'down', talk: function* (g) {
      yield g.say('Rosie', ["Union canteen. Crusts, seeds, and one sundae we found. Don't ask where.", "Members eat first. You ain't members. But Sal says you're 'union-adjacent.' That's somethin'."]);
      yield g.shop('rooftop_canteen');
    } });
    m.check(58, 16, function* (g) { yield* m_talk(g, 'rosie'); }, { w: 1 });
    m.npc('marge', 56, 10, { ...PIGEON(), dir: 'down', talk: tri('Marge', ["Secretary-Treasurer. I keep the books.", 'Union dues are one crust a week. Our treasury is a bag of crusts. It is a very well-organized bag.'], ['Treasury report: forty-one crusts, one button, and a coin somebody found in a fountain.', "We're doin' better than the city. Don't print that."], ['Treasury report: forty-three crusts. Up two. The Local\'s never been stronger.']) });
    m.npc('vinnie', 46, 17, { ...PIGEON(), wander: 2, talk: tri('Shop Steward', ["Shop steward. Anything you need, you go through me. Then through Sal. Then through a break.", "That's the chain of command. It's a very relaxed chain."], ["Sal won't meet without a quorum. He's a stickler. That's why we love him.", 'One time we had a quorum and he called it off because Lou was sad. Big heart. Huge.'], ['You negotiated with Sal and walked away with a stamp. Kid, that\'s never happened.', 'Usually you walk away with a cold and a commitment to the cause.']) });
    m.npc('apprentice', 44, 20, { ...PLAIN_PIGEON(), wander: 2, talk: rot('Apprentice Pigeon', 'apprentice', [
      ["I'm an apprentice. Not in the union yet. You gotta do two years of standing on statues first.", "I'm one year in. My statue is a guy on a horse. The horse doesn't like me."],
      ["When I get my card, I'm gonna take a break SO long. Like the longest break. Generational."],
    ]) });
    m.npc('roofraccoon2', 60, 12, { ...RACCOON(), dir: 'left', talk: ex(['The raccoon is going through the union\'s recycling.', '"Municipal audit," he says, without looking up. "Very routine. Very legal. Mostly legal."']) });

    // ---- Roof C: the coop (x4..17, y4..22), plank up from A
    m.rect(T.WOOD, 9, 23, 2, 7);
    m.rect(T.CONCRETE, 4, 4, 14, 19);
    m.rect(T.WOOD, 8, 6, 5, 3); m.solid(8, 6, 5, 2);
    P(m, 'chainfence', 8, 8, { w: 5, dx: -8, solid: false }); m.solid(8, 8, 2, 1); m.solid(11, 8, 2, 1);
    m.check(10, 7, ex(['The Local 212 coop. A hand-lettered sign: HOME.', 'There is no doorbell. You can tell somebody has thought a lot about the absence of a doorbell.']));
    m.npc('lou', 10, 9, { ...PIGEON(), dir: 'down', when: s => !s.flag('roof.lou'), talk: lou });
    P(m, 'pipes', 15, 6, { solid: true }); P(m, 'planter', 5, 12); P(m, 'planter', 16, 20);
    P(m, 'barrier', 6, 6, { solid: true });
    P(m, 'cooler', 6, 10, { color: '#c8ccd6' }); P(m, 'pipes', 15, 14, { solid: true });
    P(m, 'barrel', 6, 18); P(m, 'barrel', 7, 18); P(m, 'barrel', 6, 19, { color: '#8a94a4' });
    P(m, 'laundryline', 12, 11, { w: 4, solid: false }); P(m, 'flagpole', 17, 5, { colors: ['#c8ccd6', '#8a8aa0'] });
    m.check(6, 18, ex('Rain barrels. One has a sign: "FOR THE TOMATOES. NOT FOR BATHS. (THIS MEANS YOU, LOU.)"'));
    m.npc('roofpigeonC2', 12, 13, { ...PLAIN_PIGEON(), wander: 2, talk: ex(['Coo.', '(A pigeon inspecting the laundry line. It is looking for a sock that fits. It will not find one. It will keep looking.)']) });
    ledge(m, 6, 17, 4); ledge(m, 4, 17, 22, [9, 10]);
    m.present(4, 4, 'pro_slingshot', 'roof.p_slingshot');
    m.check(5, 5, ex('Behind the barrier, someone has hidden a stash: bottle caps, a bent spoon, and something sturdy wrapped in a hankie.'));
    m.npc('birder', 14, 15, { look: LOOK.birder, dir: 'left', talk: tri('Birdwatcher', ["Shh. I'm observing the Rooftop Pigeon in its natural habitat. The break.", 'Fascinating creatures. Highly social. Strong collective bargaining instincts.'], ['Shh. The Pigeon is attempting to form a quorum. A rare event. I\'ve only read about it.', "Note: the male Lou displays 'sulking.' The female Dot displays 'break.' Remarkable."], ['I witnessed a full Local 212 negotiation. With friction. Article Nine.', "I've been birding forty years. I'll never top it. I'm retiring to the suburbs to watch gnomes."]) });
    m.npc('roofpigeonC', 7, 17, { ...PLAIN_PIGEON(), wander: 2, talk: ex(['Coo.', '(A pigeon guarding a bottle cap. It has turned down three offers for it. One of them was a whole french fry.)']) });
    m.spawns([{ x: 5, y: 13, w: 11, h: 8 }], [['unionpigeon', 2], ['raccoon', 1], ['pigeon', 2]], 3);
    m.enemy('unionpigeon', 12, 18, { wander: 3, encounter: 'rooftop_pickets' });

    // ---- the long plank C -> D
    m.rect(T.WOOD, 18, 12, 22, 2);
    P(m, 'sign', 17, 11);
    m.check(17, 11, ex(['THE LONG PLANK. Pigeons may fly. Everyone else: walk carefully and think about something nice.']));

    // ---- the neighbours: lower tar roofs in the gaps, so the skyline isn't empty space (decor only, unreachable)
    lowRoof(m, 20, 2, 8, 8, () => {
      P(m, 'rug', 22, 5, { w: 2, h: 2, color: '#8ac8e8', dx: -8, solid: false });
      P(m, 'crate', 25, 6, { stack: 2, solid: false }); P(m, 'laundryline', 21, 8, { w: 5, solid: false });
    });
    lowRoof(m, 30, 2, 8, 8, () => {
      P(m, 'barrel', 32, 5, { solid: false }); P(m, 'barrel', 33, 5, { solid: false });
      P(m, 'birdhouse', 36, 4, { solid: false }); P(m, 'flowerpot', 31, 7, { solid: false });
    });
    lowRoof(m, 19, 15, 9, 9, () => {
      P(m, 'rug', 21, 18, { w: 3, h: 2, color: '#8ac8e8', dx: -8, solid: false });
      P(m, 'pipes', 25, 18, { solid: false }); P(m, 'laundryline', 21, 21, { w: 5, solid: false });
    });
    lowRoof(m, 30, 16, 8, 8, () => {
      P(m, 'crate', 32, 18, { solid: false }); P(m, 'barrel', 35, 18, { solid: false });
      P(m, 'rug', 32, 21, { w: 2, h: 2, color: '#8ac8e8', dx: -8, solid: false }); P(m, 'flowerpot', 36, 21, { solid: false });
    });
    lowRoof(m, 3, 24, 5, 5, () => { P(m, 'crate', 5, 26, { solid: false }); });
    lowRoof(m, 12, 24, 5, 5, () => { P(m, 'flowerpot', 13, 26, { solid: false }); P(m, 'barrel', 15, 26, { solid: false }); });
    lowRoof(m, 41, 24, 8, 3, () => { P(m, 'barrel', 43, 25, { solid: false }); P(m, 'crate', 46, 25, { solid: false }); });
    lowRoof(m, 53, 24, 8, 3, () => { P(m, 'pipes', 56, 25, { solid: false }); });
  },
});

// ============================================================== the city map itself
// Ch5 card + a few Chapter 5 extras outside City Hall and the precinct.
function cityHook(m) {
  m.onEnter(maybeIntro);
  const tileOf = to => {
    const w = m.warps.find(w => w.to === to);
    return w ? { x: Math.floor((w.x + w.w / 2) / TS), y: Math.floor((w.y + w.h) / TS) } : null;
  };
  const free = (x, y) => x > 0 && y > 0 && x < m.w - 1 && y < m.h - 1 && ![T.VOID, T.WATER, T.DEEP].includes(m.get(x, y));
  const place = (base, dx, dy, id, o) => {
    if (!base) return;
    for (const [ox, oy] of [[dx, dy], [dx, dy + 1], [-dx, dy], [dx, dy + 2]]) {
      if (free(base.x + ox, base.y + oy)) return m.npc(id, base.x + ox, base.y + oy, o);
    }
  };
  const during = s => s.flag('ch5.started') && !s.flag('ch5.done');
  const hall = tileOf('city_hall'), cop = tileOf('city_police');
  // if Ch4 ends while the player is already downtown, the card plays on the way to any Ch5 door
  // (small strips in front of the doors only; other content treats trigger areas as occupied)
  for (const t of [hall, cop, tileOf('city_subway'), tileOf('city_rooftop')]) {
    if (t) m.trigger(t.x - 1, t.y, 3, 2, ch5Intro, { once: 'ch5.started', when: s => s.flag('ch4.done') && !s.flag('ch5.started') && !s.flag('ch5.done') });
  }
  // the Bugle box outside City Hall: one headline per stage of the story
  if (hall) {
    for (const [ox, oy] of [[-5, 1], [5, 1], [-5, 2], [5, 2]]) {
      const x = hall.x + ox, y = hall.y + oy;
      if (!free(x, y)) continue;
      P(m, 'newsbox', x, y);
      m.check(x, y, function* (g) {
        const h = g.flag('ch7.done') ? ['PARADE TODAY. TURTLE EXPECTED. EVENTUALLY.']
          : g.flag('ch6.done') ? ["DUCK FOUND. POND 'RELIEVED,' SAYS POND.", "Below the fold: \"LUMEN TOWER: MORALE AT LOBBY FERN 'STEADY.'\""]
          : (g.flag('ch5.dennisDone') || g.flag('ch5.done')) ? ['LINE MOVES; CITY STUNNED.']
          : ['MAN STILL IN LINE, DAY 10,512.'];
        yield g.say(null, ['A Bellwether Bugle box. Today\'s headline:', ...h]);
      });
      break;
    }
  }
  place(hall, -3, 1, 'ch5_protester', { look: LOOK.complainer, dir: 'down', when: during, talk: tri('Protester', null, [
    "I'm protesting forms. FORMS! FORMS! (Is that a chant? It doesn't feel like a chant.)",
    "I had to fill out Form 9 to protest here. It's very well-organized, as protests go.",
  ], null) });
  place(hall, 3, 1, 'ch5_picket', { ...PIGEON(), dir: 'down', when: during, talk: tri('Picketing Pigeon', null, ['Local 212, on picket duty. Well. Picket break.', "If you're lookin' for Sal: rooftops. Fire escape. Mind the schedule."], null) });
  place(cop, 3, 1, 'ch5_meter', { look: { skin: 'a', hair: '#8a5a3a', hairStyle: 'bun', shirt: '#4a6ab8', pants: '#2a3a5a', hat: 'cap', hatColor: '#2a3a6a', accent: '#f2d24a', accentStyle: 'badge' }, dir: 'down', when: during, talk: tri('Meter Maid', null, [
    "There's a car out here that's been parked on a meter since March of 1997.",
    "I've written it eleven thousand tickets. The owner's in Arizona. He sends a card at Christmas.",
  ], null) });
}
extendMap('city', cityHook);
