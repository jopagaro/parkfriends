// Friend Book entries + Pal assists. Pure data; the battle engine reads PALS.
import { PALS, register } from './registry.js';

register(PALS, {
  pigeon: {
    name: 'Pigeon', art: 'pigeon',
    desc: 'Former Pigeon Crew. Left the trash-can beat for "personal reasons" (you have snacks). Still walks like it owns the sidewalk.',
    assist: { name: 'Peck Flurry', text: '{pal} pecked {target} several times, politely!', kind: 'damage', power: 25, target: 'enemy' },
  },
  goose: {
    name: 'Goose', art: 'goose',
    desc: 'Defected from the Royal Guard. Still salutes Gerald out of habit. Honks at anything that seems too sure of itself.',
    assist: { name: 'Honk of Authority', text: '{pal} honked at {target}. {target} questioned everything. Defense down!', kind: 'debuff', stat: 'def', amount: 2, target: 'enemy' },
  },
  wasp: {
    name: 'Wasp', art: 'wasp',
    desc: 'Has agreed to sting only people who deserve it. Has a long list. You are not on it. Yet.',
    assist: { name: 'Polite Sting', text: '{pal} said "excuse me" and stung {target}.', kind: 'status', status: 'stung', chance: 0.75, target: 'enemy' },
  },
  bush: {
    name: 'Bush', art: 'bush',
    desc: 'A hedge that got up and decided to follow you. Prefers not to discuss where it was planted. Excellent at standing in front of things.',
    assist: { name: 'Hedge Formation', text: '{pal} planted itself in front of the party. Everyone felt well-hedged. Defense up!', kind: 'buff', stat: 'def', amount: 1, target: 'allAllies' },
  },
  frisbee: {
    name: 'Frisbee', art: 'frisbee',
    desc: 'Finally caught, after fifteen years. Does not want to talk about the fifteen years. Wants to be thrown again. Not too far.',
    assist: { name: 'Errant Throw', text: '{pal} got thrown and went absolutely everywhere!', kind: 'damage', power: 18, target: 'allEnemies' },
  },
  chihuahua: {
    name: 'Chihuahua', art: 'chihuahua',
    desc: 'Four pounds. All bark. Some bite. Has claimed your party as its personal property and will defend it from the mailman.',
    assist: { name: 'Yap Barrage', text: '{pal} yapped at all the enemies at once. Nobody could concentrate.', kind: 'status', status: 'distracted', chance: 0.5, target: 'allEnemies' },
  },
  mole: {
    name: 'Mole', art: 'mole',
    desc: 'Owes HOA dues to three properties. Paid none. Has aerated all three lawns for free and considers that a payment plan.',
    assist: { name: 'Undermine', text: '{pal} dug a tunnel right under {target}. {target} slowed way down!', kind: 'debuff', stat: 'spd', amount: 2, target: 'enemy' },
  },
  gnome: {
    name: 'Gnome', art: 'gnome',
    desc: 'Gnome Local 9, retired. Negotiated a pension of one (1) cookie a week. Can stand still longer than anything alive.',
    assist: { name: 'Collective Bargaining', text: '{pal} negotiated {target} down to a more reasonable offense.', kind: 'debuff', stat: 'off', amount: 2, target: 'enemy' },
  },
  raccoon: {
    name: 'Raccoon', art: 'raccoon',
    desc: 'On loan from the Raccoon Municipal Government, Department of Trash Revenue. Keeps receipts. Washes them first.',
    assist: { name: 'Petty Cash', text: '{pal} found some spare PP in the municipal budget and handed it out.', kind: 'pp', power: 8, target: 'allAllies' },
  },
  rat: {
    name: 'Rat', art: 'rat',
    desc: 'Knows every shortcut under the city. Has strong feelings about the Line 4 delays. Will share pizza. Will not share the crust.',
    assist: { name: 'Pizza Rush', text: '{pal} dragged a whole pizza slice straight into {target}!', kind: 'damage', power: 35, target: 'enemy' },
  },
  cone: {
    name: 'Traffic Cone', art: 'cone',
    desc: 'Was "temporarily" placed for six years. Now temporarily placed with you. Very good at telling things to go somewhere else.',
    assist: { name: 'Detour', text: '{pal} redirected {target}. {target} is no longer sure what\'s happening.', kind: 'status', status: 'weird', chance: 0.6, target: 'enemy' },
  },
  dustbunny: {
    name: 'Dust Bunny', art: 'dustbunny',
    desc: 'Not a rabbit. Drywall dust and one sock. Gets a little bigger every time you go under a couch. Extremely cozy.',
    assist: { name: 'Cozy Fluff', text: '{pal} puffed up into a big soft cloud. The enemies got very sleepy.', kind: 'status', status: 'dozing', chance: 0.4, target: 'allEnemies' },
  },
  plant: {
    name: 'Office Plant', art: 'plant',
    desc: 'Rescued from Floor 14. First time near a real window in four years. Has already grown two new leaves out of gratitude. Keeps the HANG IN THERE poster next to its pot. They understand each other.',
    assist: { name: 'Photosynthesize', text: '{pal} photosynthesized for everyone. The whole party felt greener.', kind: 'heal', power: 25, target: 'allAllies' },
  },
  mitten: {
    name: 'Mitten', art: 'mitten',
    desc: 'Left hand, lost February 1996. Still looking for its pair. Has decided, in the meantime, that you will do.',
    assist: { name: 'Warm Hug', text: '{pal} held {target}\'s hand for a while. It felt like a snow day.', kind: 'heal', power: 45, target: 'ally' },
  },
  glowworm: {
    name: 'Glowworm', art: 'glowworm',
    desc: 'Used to light the root tunnels for free. Now lights your way for free. Still asking about benefits.',
    assist: { name: 'Gentle Glow', text: '{pal} glowed like a nightlight. Everyone\'s mind felt clearer.', kind: 'pp', power: 10, target: 'allAllies' },
  },
  worm: {
    name: 'Earthworm', art: 'worm',
    desc: 'Forty feet long. Two hundred years old. Kept the Heartroot\'s soil soft the whole time and never once asked for thanks. Says thanks anyway.',
    assist: { name: 'Soft Soil', text: '{pal} loosened the ground. The enemies sank to their ankles!', kind: 'debuff', stat: 'spd', amount: 1, target: 'allEnemies' },
  },
  kite: {
    name: 'Kite', art: 'kite',
    desc: 'A dragon kite lost on a very good day in 1983. Back above ground at last. Remembers exactly where the wind is.',
    assist: { name: 'Updraft', text: '{pal} caught a breeze from somewhere. Everyone felt lighter. Speed up!', kind: 'buff', stat: 'spd', amount: 1, target: 'allAllies' },
  },
  unionpigeon: {
    name: 'Union Pigeon', art: 'unionpigeon',
    desc: 'Rooftop Flock Local 212, on approved leave. Dues current. Will remind you, often, that it is on its fifteen.',
    assist: { name: 'Solidarity', text: '{pal} cooed "Solidarity forever." The party felt stronger. Offense up!', kind: 'buff', stat: 'off', amount: 1, target: 'allAllies' },
  },
  // ---- wave 3: suburb onward ----
  // quest friends (content/sidequests.js grants them; no enemy). critter: true = portrait from art/critters.js
  cat: {
    name: 'Orange Cat', art: 'cat_orange', critter: true,
    desc: 'Has four families and four names. Answers to none of them. Chose you anyway, which is the highest honor a cat can give.',
    assist: { name: 'Zoomies', text: '{pal} got the zoomies and ran straight through {target}. Twice. For no reason.', kind: 'damage', power: 45, target: 'enemy' },
  },
  balloon: {
    name: 'Red Balloon', art: 'balloon', critter: true,
    desc: 'Got away from a birthday party and saw half the city before you caught up. Still a little worried-looking. That is just its face.',
    assist: { name: 'Drift By', text: '{pal} drifted slowly past. Every enemy turned to watch. Nobody can ignore a balloon.', kind: 'status', status: 'distracted', chance: 0.65, target: 'allEnemies' },
  },
  hoaflyer: {
    name: 'HOA Flyer', art: 'hoaflyer',
    desc: 'Was a Homeowners Association notice. Now a free agent. Still has opinions about your lawn. Laminated, so the opinions are permanent.',
    assist: { name: 'Strongly Worded Notice', text: '{pal} slid a strongly worded notice under every enemy\'s door. They all felt judged. Offense down!', kind: 'status', status: 'embarrassed', chance: 0.55, target: 'allEnemies' },
  },
  sprinkler: {
    name: 'HOA Sprinkler', art: 'sprinkler',
    desc: 'Retired from the lawn program. Comes on at 5:40 a.m. on a schedule nobody set. Means well. Is always a little damp.',
    assist: { name: 'Cool Mist', text: '{pal} sprayed a fine, refreshing mist over the party. Everyone felt like a well-kept lawn.', kind: 'heal', power: 22, target: 'allAllies' },
  },
  leafblower: {
    name: 'Leaf Blower', art: 'leafblower',
    desc: 'Finally attended. Blows leaves, crumbs, and the occasional bad mood away. Loud about it. So loud.',
    assist: { name: 'Leaf Storm', text: '{pal} roared to life and blew a whole autumn at the enemies!', kind: 'damage', power: 22, target: 'allEnemies' },
  },
  meter: {
    name: 'Parking Meter', art: 'meter',
    desc: 'Expired, but not finished. Gives exact change to people it likes. You are people it likes. It has told you this. Twice.',
    assist: { name: 'Spare Change', text: '{pal} jingled and paid out a little something to everyone. Time added!', kind: 'pp', power: 9, target: 'allAllies' },
  },
  skater: {
    name: 'Skater Teen', art: 'skater',
    desc: 'Thinks you are "lowkey cool." Will deny this in public. Knows a guy. The guy is also a teen.',
    assist: { name: 'Kickflip', text: '{pal} kickflipped right into {target}. Nailed it. Mostly.', kind: 'damage', power: 40, target: 'enemy' },
  },
  tape: {
    name: 'Caution Tape', art: 'tape',
    desc: 'Used to keep people out. Now keeps an eye on you instead. In emergencies it gives very long, very yellow hugs.',
    assist: { name: 'Safety Perimeter', text: '{pal} roped off the whole party. Nobody was getting through that. Defense up!', kind: 'buff', stat: 'def', amount: 1, target: 'allAllies' },
  },
  jackhammer: {
    name: 'Jackhammer', art: 'jackhammer',
    desc: 'No longer runaway. Now just enthusiastic. Please hold it with two hands. Please.',
    assist: { name: 'Break Ground', text: '{pal} broke ground right under {target}. {target} lost its footing completely!', kind: 'damage', power: 55, target: 'enemy' },
  },
  poster: {
    name: 'Motivational Poster', art: 'poster',
    desc: 'HANG IN THERE. It says this to you every morning. Unlike at the office, it actually means it now.',
    assist: { name: 'Believe In Yourself', text: '{pal} unrolled itself over the party. A kitten. A branch. Everyone believed. Offense up!', kind: 'buff', stat: 'off', amount: 1, target: 'allAllies' },
  },
  printer: {
    name: 'Printer', art: 'printer',
    desc: 'Was possessed. Now it is just a printer, which is honestly worse. Has agreed to jam only for enemies.',
    assist: { name: 'PC LOAD LETTER', text: '{pal} printed four hundred pages of nothing. The enemies stopped to read them.', kind: 'status', status: 'distracted', chance: 0.55, target: 'allEnemies' },
  },
  capsule: {
    name: 'Time Capsule', art: 'capsule',
    desc: 'Buried in 1987 by Ms. Ortega\'s fifth grade. Contains a slap bracelet, a cassette, and a letter addressed to "The Future." Hi!',
    assist: { name: 'Mixtape', text: '{pal} played a cassette from 1987. Everyone felt young and fine.', kind: 'heal', power: 50, target: 'allAllies' },
  },
  tendril: {
    name: 'Root Tendril', art: 'tendril',
    desc: 'A little piece of the Heartroot that wanted to see the world. So far it has mostly seen shoes. It loves shoes.',
    assist: { name: 'Shoelace Knot', text: '{pal} quietly tied all the enemies\' shoelaces together. Nobody could swing properly. Offense down!', kind: 'debuff', stat: 'off', amount: 1, target: 'allEnemies' },
  },
});

// Friend Book milestones, in the format menus.js reads (count/label|reward/flag/who).
// 5/10/15 are Prof. Glimm's Friendology sidequest (content/sidequests.js hands them out).
// Tiers with `auto: true` (20, 25 and the full book): battle.js grants it after the next won battle once every
// entry in PALS is a friend (count is a getter because content files register more PALS later).
export const PAL_MILESTONES = [
  { count: 5, label: 'Gourmet snacks', flag: 'sq.friend.5', who: 'Prof. Glimm' },
  { count: 10, reward: 'friendship_bracelet', flag: 'sq.friend.10', who: 'Prof. Glimm' },
  { count: 15, reward: 'sq_friendology_phd', flag: 'sq.friend.15', who: 'Prof. Glimm' },
  { count: 20, reward: 'friend_pin', flag: 'friends.20', who: 'the Friend Book', auto: true, title: 'Friend Collector',
    text: 'Twenty friends! The Friend Book made you a pin. It is shaped like a heart. It is a little crooked. Everything the Friend Book makes is.' },
  { count: 25, reward: 'potluck', qty: 3, label: '3 Potluck Casseroles', flag: 'friends.25', who: 'the Friend Book', auto: true, title: 'Neighborhood Legend',
    text: 'Twenty-five friends! Everyone in the Friend Book brought a dish. Nobody coordinated. It is all casserole. It is great casserole.' },
  { get count() { return Object.keys(PALS).length; }, reward: 'everybody_scarf', flag: 'friends.all', who: 'the Friend Book',
    auto: true, title: 'Friend to All',
    text: 'Every page of the Friend Book is full! Everyone in it knitted one row of a scarf. It is lumpy in places. It is the best scarf.' },
];
