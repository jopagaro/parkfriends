// Green Shire Suburb — the Korvac TEST KITCHEN (Ch5 part 2), dug under Chief Thorne's house.
// Contract: docs/TEST_KITCHEN.md. Story: docs/STORY.md "How the drug gets into the chips".
//   suburb_korvac_lab     the Tasting Room   spawns 'ladder' (from Thorne's hatch), 'fromVats'
//   suburb_korvac_vats    the Vat Room       spawns 'fromLab', 'fromOffice', 'fromLift' (garage lift plate)
//   suburb_korvac_office  Dr. Brine's office spawn 'fromVats'; boss encounter 'brine'
// Exits up: the ladder (Tasting Room) and, after the boss, the goods lift (Vat Room) -> suburb_thorne.
// Flags set here: lab.entered, lab.log + conspiracy.lab (the batch log), lab.brineMet, boss.brine.
// Flags read: ch5.tip / ch5.done (objectives), ch8.done. Also here, run from suburb_thorne's onEnter: Grumble
//   collects Brine in Thorne's garage (grumbleCollectsBrine) and sets ch5.done + lab.grumble (step 7).
// Key item given: k7_jar.  The looks of the place:
//   RUNNING  before the boss: volunteers in paper hats ("Sounds good!"), lab techs, visible foes
//   CAUGHT   Brine beaten (boss.brine), Grumble not told yet: the office is a mess, the foes have fled,
//            everyone else is still in a paper-hat daze. NO police yet (they come with Grumble).
//   BUSTED   Grumble has Brine (lab.grumble), before Ch8: people waking up, police taking statements
//   SEALED   after Ch8: police tape, EXHIBIT stickers, the vats drained, one happy cleaner
// Text lists are [before the police, police here, sealed] (ls); the office's fight-damage lists go by
// boss.brine instead (ps), and their middle entry never mentions the police.
// "D." on the batch log stays a mystery here (Dale is Chapter 7's reveal).
import { defineMap } from '../world/map.js';
import { game } from '../main.js';
import { T } from '../art/terrain.js';
import { NAMED_LOOKS } from '../art/characters.js';
import { P, room, exitDoor, restScript, aside } from './suburb_kit.js';

const SH = 'Shelly';
const RUNNING = s => !s.flag('boss.brine') && !s.flag('ch8.done');                         // foes, Brine, lift locked
const CAUGHT = s => s.flag('boss.brine') && !s.flag('lab.grumble') && !s.flag('ch8.done');  // Brine waiting to be taken up
const PRE = s => !s.flag('lab.grumble') && !s.flag('ch8.done');                             // the dazed staff, before the police
const BUSTED = s => s.flag('lab.grumble') && !s.flag('ch8.done');                           // police downstairs
const AFTER = s => s.flag('boss.brine') && !s.flag('ch8.done');                             // the fight's mess, until Ch8
const SEALED = s => s.flag('ch8.done');
const ls = g => (g.flag('ch8.done') ? 2 : g.flag('lab.grumble') ? 1 : 0);
const ps = g => (g.flag('ch8.done') ? 2 : g.flag('boss.brine') ? 1 : 0);
// pick [before the police, police here, sealed] text (by / ex), or [before the fight, after it, sealed] (byP / exP)
const by = (g, list) => list[Math.min(ls(g), list.length - 1)];
const byP = (g, list) => list[Math.min(ps(g), list.length - 1)];
const ex = list => function* (g) { const t = by(g, list); if (t) yield g.say(null, t); };
const exP = list => function* (g) { const t = byP(g, list); if (t) yield g.say(null, t); };
// onEnter scripts start while the warp's fade is still black (a wait/say on top freezes the fade-in):
// wait for the transition to finish before the first line.
const settled = () => new Promise(res => { const t = () => ((game?.scenes || []).some(sc => sc.name === 'transition') ? setTimeout(t, 40) : res()); t(); });
const rug = (m, x, y, w, h, color, o = {}) => P(m, 'rug', x, y, { w, h, color, dx: -8, dy: -16, solid: false, ...o });
const left = (m, names, x, y, o = {}) => P(m, names, x, y, { dx: -8, ...o });
const sticker = (m, x, y) => P(m, 'sign', x, y, { color: '#3a3a4a', face: '#f2d24a', when: SEALED, solid: false });
const tape = (m, x, y) => P(m, 'barrier', x, y, { color: '#f2d24a', when: SEALED, solid: false });

// the objective line for Ch5 part 2 (also used by city_ch5.js objectiveText and suburb_thorne.js)
export function labObjective(g) {
  if (g.flag('ch5.done')) return null;
  if (g.flag('boss.brine')) return "Take Dr. Brine up to Thorne's garage. The goods lift in the Vat Room goes straight up.";
  if (g.flag('lab.entered')) return g.flag('lab.log') ? "Find whoever runs the Test Kitchen. Dr. Brine's office is the red door on the Vat Room's north wall." : "Search the Test Kitchen under Thorne's house. Who is making the orange powder?";
  if (g.flag('lab.hatchOpen')) return "Climb down the open hatch in Thorne's garage.";
  if (g.flag('lab.key')) return "Open the hatch in Thorne's garage floor with Meatloaf's Key.";
  if (g.flag('ch5.tip')) return "Go back to Thorne's house in Green Shire (north through the park, Hedgerow Court). Something is under the garage.";
  return null;
}
function* objective(g) { const o = labObjective(g); if (o) yield g.objective(o); }

// ------------------------------------------------------------------ looks
const PAPER = '#fbf8ee';
const vol = (o, awake) => ({ hat: 'cap', hatColor: PAPER, glassy: !awake, ...o });
const tech = o => ({ shirt: '#f4f4f8', coat: true, glasses: true, hat: 'beanie', hatColor: '#d8e8f2', accent: '#e8582a', accentStyle: 'badge', pants: '#4a4a5a', ...o });
const COP = { skin: 'c', hair: '#2a1a1a', hairStyle: 'short', shirt: '#3a5aa8', pants: '#2a3a6a', hat: 'police', hatColor: '#2a3a6a', accent: '#f2d24a', accentStyle: 'badge' };
export const BRINE_DUSTED = { ...NAMED_LOOKS.brine, hair: '#e8862a', shirt: '#f2a23a', pants: '#c8702a', shoes: '#a8581a', accent: '#f2d24a' };
const L = {
  marv: vol({ skin: 'a', hair: '#7a5a3a', shirt: '#6a8ac8', pants: '#4a4a5a' }),
  ann: vol({ skin: 'c', hair: '#2a1a1a', hairStyle: 'bun', shirt: '#e8a8c8', pants: '#5a4a6a' }),
  annAwake: vol({ skin: 'c', hair: '#2a1a1a', hairStyle: 'bun', shirt: '#e8a8c8', pants: '#5a4a6a' }, true),
  doreen: vol({ skin: 'a', hair: '#d8d8e0', hairStyle: 'curly', shirt: '#8ac88a', pants: '#5a5a6a', old: true }),
  doreenAwake: vol({ skin: 'a', hair: '#d8d8e0', hairStyle: 'curly', shirt: '#8ac88a', pants: '#5a5a6a', old: true }, true),
  teddy: vol({ skin: 'b', hair: '#c86a3a', hairStyle: 'wild', shirt: '#f2d24a', pants: '#3a4a7a', beard: 'full' }),
  teddyAwake: vol({ skin: 'b', hair: '#c86a3a', hairStyle: 'wild', shirt: '#f2d24a', pants: '#3a4a7a', beard: 'full' }, true),
  lois: vol({ skin: 'd', hair: '#5a3a2a', hairStyle: 'long', shirt: '#a87ad8', pants: '#3a3a4a' }),
  stan: vol({ skin: 'a', hair: '#3a2a1a', hairStyle: 'bald', shirt: '#e8e0c8', pants: '#6a5a4a', beard: 'full' }),
  june: vol({ skin: 'b', hair: '#e0b040', hairStyle: 'ponytail', shirt: '#6ab8a8', pants: '#4a4a6a' }),
  gladys: vol({ skin: 'a', hair: '#b0a0c0', hairStyle: 'bun', shirt: '#c84a6a', pants: '#4a3a4a', old: true, apron: '#f4f4f0' }),
  gladysAwake: vol({ skin: 'a', hair: '#b0a0c0', hairStyle: 'bun', shirt: '#c84a6a', pants: '#4a3a4a', old: true, apron: '#f4f4f0' }, true),
  kyle: tech({ skin: 'b', hair: '#6a4a2a', glasses: false, coat: false, shirt: '#e8582a', accent: '#f4f4f0' }),
  dana: tech({ skin: 'c', hair: '#1a1a1a', hairStyle: 'ponytail' }),
  priya: tech({ skin: 'c', hair: '#2a1a1a', hairStyle: 'long', glasses: 'sun' }),
  reggie: tech({ skin: 'a', hair: '#c8a060', hairStyle: 'swoop', beard: 'stache' }),
  hal: tech({ skin: 'd', hair: '#3a2a1a', hairStyle: 'buzz' }),
  gus: tech({ skin: 'a', hair: '#8a8a8a', hairStyle: 'short', old: true }),
  bert: tech({ skin: 'b', hair: '#4a3a2a', hairStyle: 'short', coat: false, shirt: '#8a9aa8', accentStyle: 'vest', accent: '#f2a23a' }),
  lonnie: { skin: 'a', hair: '#5a3a2a', hairStyle: 'mullet', shirt: '#e8582a', pants: '#2a2a3a', hat: 'cap', hatColor: '#e8582a', beard: 'stache' },
  wendell: tech({ skin: 'd', hair: '#1a1a1a', hairStyle: 'afro', glasses: false, hat: 'cap', hatColor: '#4a8a5a', shirt: '#6ab8a8', coat: false }),
  dunn: COP,
  reyes: { ...COP, skin: 'b', hair: '#5a3a2a', hairStyle: 'bun' },
};

// ------------------------------------------------------------------ the Tasting Room
function* enterLab(g) {
  if (g.flag('lab.entered')) return;
  g.set('lab.entered');
  if (!RUNNING(g.state)) return;
  yield settled();
  yield g.wait(0.3);
  yield g.say(null, [
    'The ladder ends in a bright, clean, humming room. It smells like a bag of chips left in a hot car.',
    'There are tasting booths. There are people in paper hats. Every one of them is smiling at nothing in particular.',
  ]);
  yield* aside(g, 'hazel', "Shelly. SHELLY. There's a whole SNACK LAB under the Chief's GARAGE.");
  yield g.say('Volunteer', 'Sounds good!');
  yield* aside(g, 'hazel', "I didn't ASK you anything!");
  yield g.say('Volunteer', 'Sounds good!');
  yield* aside(g, 'spike', "Korvac's test kitchen. Built underground, so the neighbours can't taste it.");
  yield* aside(g, 'pip', ["House rules. One: nobody eats anything. Two: if somebody offers you a free sample, you say no.", "Three: I'm serious. I've been the mop guy. You don't want to be the mop guy."]);
  yield g.say(SH, 'Quietly, then.');
  yield* objective(g);
}

function* kyle(g) {
  const s = ls(g);
  if (s === 0) {
    yield g.say('Kyle (Intern)', [
      "Oh! Hi! Welcome to Korvac Tasting Room A! Are you the animal trial? You're early. Or late. Nobody tells the intern.",
      'Please take a paper hat and sign in. Everybody signs in. Nobody reads the form. That is sort of the whole idea, I think.',
    ]);
    yield* aside(g, 'pip', "Kid. How much are they paying you?");
    yield g.say('Kyle (Intern)', "Paying? ...It's an internship. I get exposure. And all the samples I want. I don't want any. I've seen the vats.");
  } else if (s === 1) {
    yield g.say('Kyle (Intern)', [
      "Nobody told me to leave, so I stayed. The officer asked if I'd answer some questions, and I almost said 'sounds good.'",
      "Then I said 'yes.' Just yes. It felt INCREDIBLE. I'm going to say yes on purpose all week.",
    ]);
  } else {
    yield g.say('Kyle (Intern)', "I come back on Saturdays to water the plant. Korvac forgot to fire me. I'm the last employee. I've promoted myself to Head of Plant.");
  }
}
function* signIn(g) {
  yield g.say(null, by(g, [
    ['A clipboard on the check-in counter: VOLUNTEER SIGN-IN. FREE LUNCH! (TERMS APPLY.)', 'Sixty names. In the column marked "Any concerns?" every single volunteer has written: "Sounds good!"'],
    'The sign-in clipboard. Someone has added a new column, in police ballpoint: "Concerns NOW?" It is filling up fast.',
    'The sign-in clipboard, in an evidence bag, still on the counter. EXHIBIT 9. It looks proud of itself.',
  ]));
  if (ls(g) === 0) yield* aside(g, 'spike', 'One man wrote "Sounds good!" under NAME. They let him in anyway.');
}

function* marv(g) {
  yield g.say('Volunteer (Marv)', ["I came in for the free lunch. Back in March. I think it was March. It's hard to tell down here.", 'Was there lunch? ...Sounds good!']);
  yield* aside(g, 'hazel', "Marv. Marv, blink twice if you want to go home. Marv. MARV.");
  yield g.say('Volunteer (Marv)', 'Sounds good!');
  yield g.say(null, 'He blinked three times. Nobody knew what that meant. Possibly Marv.');
}
function* ann(g) {
  if (ls(g) === 1) {
    yield g.say('Ann', ['Why am I wearing a paper hat.', "Why is my hat paper? Why is there a cup of orange powder in my hand? Why did I agree to a 'flavor career'?"]);
    yield* aside(g, 'hazel', "Welcome back! You were gone for a while. You said 'sounds good' to a turtle.");
    yield g.say('Ann', "...I'm so sorry. You seem like a lovely turtle. I'm going to go find my car. I hope I drove.");
    return;
  }
  const r = yield g.ask('Volunteer (Ann)', 'Hi! Welcome to Tasting Room A! Ask me anything!', ['Are you all right?', 'Do you know where you are?', 'Can we have your hat?', 'Is the moon made of cheese?']);
  yield g.say('Volunteer (Ann)', 'Sounds good!');
  if (r === 2) yield* aside(g, 'pip', "She said yes to the hat. I'm not taking the hat. ...I'm a little tempted to take the hat.");
  else if (r === 3) yield* aside(g, 'spike', 'Astronomers have been asking that for centuries. They should have just come here.');
  else yield* aside(g, 'hazel', "That's not an ANSWER! That's two words! They're the WRONG two words!");
}
function* doreen(g) {
  if (ls(g) === 1) {
    yield g.say('Doreen', ["Young man in the blue uniform asked me if I'd been here against my will. I said, 'Dear, I came for the cookies.'", "There were no cookies. There were never any cookies. I've been tasting crisps for nine days for NO COOKIES."]);
    return;
  }
  yield g.say('Volunteer (Doreen)', ["I'm knitting a scarf. Well. I WAS knitting a scarf. The young man said, 'Wouldn't you rather taste chips?'", 'And I said: sounds good! ...I think the scarf is in my handbag. I think the handbag is in 1998.']);
  yield* aside(g, 'shelly', 'I will help you find it. Later.');
  yield g.say('Volunteer (Doreen)', 'Sounds good, dear!');
}
function* teddy(g) {
  if (ls(g) === 1) {
    yield g.say('Teddy', ["I'm a vegan. I've been a vegan for eleven years.", "There is cheese powder in my BEARD. In my BEARD. Did I agree to the cheese? Don't answer. I know I agreed to the cheese."]);
    return;
  }
  yield g.say('Volunteer (Teddy)', ["I'm a professional taste tester. I've tasted everything. Bugs. Rocks. A tire, once, on a bet.", 'These are the best chips I have ever tasted, and I will never say anything else about them. Ever. Sounds good!']);
  yield* aside(g, 'pip', "That's the scariest review I've ever heard. Five stars. Zero thoughts.");
}
function* lois(g) {
  yield g.say('Volunteer (Lois)', ["My husband asked me to pick up milk on Tuesday.", 'I said sounds good. Then a nice man in a hairnet said, "Wouldn\'t you rather taste chips?" And I said sounds good again.', "I'm sure the milk is fine. Sounds good!"]);
  yield* aside(g, 'hazel', "Somebody needs to tell her husband! Somebody needs to tell the MILK!");
}
function* stan(g) {
  yield g.say('Volunteer (Stan)', ['Focus Group B. Question one: Do you like it? I said yes.', 'Question two: Do you like it MORE? I said sounds good.', 'Question three was just a picture of a chip. I cried a little. Sounds good!']);
}
function* june(g) {
  yield g.say('Volunteer (June)', ["I wanted to protest the park closing. I had a sign and everything. SAVE BELLWETHER PARK.", "Then somebody handed me a free bag, and I thought, eh. What's a park.", '...Sounds good!']);
  yield* aside(g, 'hazel', "WHAT'S A PARK?! It's where I LIVE! Steven lives there! Steven is an ACORN, June! He has nowhere else to GO!");
  yield* aside(g, 'spike', "That's how they do it. Nobody protests if nobody minds.");
}
function* dana(g) {
  const s = ls(g);
  if (s === 0) {
    yield g.say('Dana (Lab Tech)', ['Booth Four. Batch 41, blind tasting. Agreement rate: ninety-one percent.', "Doctor Brine wants a hundred. He says ninety-one is 'basically a riot.'"]);
    yield* aside(g, 'spike', "Ninety-one percent of people agreeing on anything. In my day we called that a miracle. Or a goose.");
    yield g.say('Dana (Lab Tech)', "Who are you, again? ...You know what, don't tell me. If I don't know, I can't write it down. If I don't write it down, nobody gets in trouble. That's science.");
  } else {
    yield g.say('Officer Dunn', by(g, [null,
      ["Bellwether Police. I'm taking statements. So far I have forty-one statements, and they're all 'Sounds good.'", "Officer Grumble said bring a second notebook. I'm going to need a third."],
      ["EXHIBIT 212: one paper hat. EXHIBIT 213: one paper hat. EXHIBIT 214 through 400: also paper hats.", "Grumble says to log every single one. He says it's the principle. I think he just likes the word EXHIBIT."],
    ]));
  }
}
function* priya(g) {
  yield g.say('Priya (Lab Tech)', ["Observation post. I watch the Agreement Index. If it dips under ninety, I ring a little bell and somebody brings round more samples.", "I've rung it twice. Both times it was the same man, disagreeing with the weather."]);
  yield* aside(g, 'pip', 'A bell that brings free stuff. That is genius. That is evil. Why are the evil ones always the good business ideas?');
}
function* reggie(g) {
  yield g.say('Reggie (Lab Tech)', ['Focus Group B! Welcome! Question one: do you like it?', '...Oh. You\'re animals. Hm. Well. Do animals like it? We\'ve only got pigeon data. The pigeons liked it a LOT. They formed a union.']);
  yield* aside(g, 'hazel', "The Pigeon Union! That's why they followed Big Sal without asking anything! They ate your CHIPS!");
  yield g.say('Reggie (Lab Tech)', "We call that 'brand loyalty.' Have a seat. There's a hat for you.");
}
function* mouse(g) {
  yield g.say('Lab Mouse', by(g, [
    ['Squeak! (I live behind the fridge. I eat what they drop.)', "Squeak. (I ate a dropped chip once and agreed with a cheese grater for a whole afternoon. It was not a good grater. It was not a good afternoon.)"],
    "Squeak! (The people with the paper hats keep asking where their cars are. Up, I tell them. Everything good is up.)",
    "Squeak. (It's quiet now. They took the vats away. I've got the whole fridge to myself. I'm thinking of subletting.)",
  ]));
}

// ------------------------------------------------------------------ the Vat Room
function* gladys(g) {
  if (ls(g) === 1) {
    yield g.say('Gladys', ['Why am I holding a paddle?', "...I've been stirring a vat since Tuesday. My arms are enormous. I'm going to arm-wrestle my grandson and I'm going to WIN."]);
    return;
  }
  yield g.say('Volunteer (Gladys)', ['They said, "Gladys, stir the vat." I said sounds good.', 'That was Tuesday. I am very good at stirring now. Sounds good!']);
  yield* aside(g, 'spike', 'Stirring for four days. The arms on her. She could have been a show hedgehog.');
}
function* hal(g) {
  yield g.say('Hal (Lab Tech)', ['Vat Three is reading eighty-eight on the zest gauge. Optimal is ninety. Above ninety-five, people start agreeing with furniture.', 'We had a man agree to be a coat rack once. He was a very good coat rack. He went home Thursday.']);
  yield* aside(g, 'pip', 'Agreeing with furniture. Agreeing with... a MOP? Is that a thing? Has that happened here? ...Asking for a hamster.');
}
function* bert(g) {
  yield g.say('Bert (Logistics)', ["Drums. I count drums. Forty drums a night go up the lift to the garage. At two a.m., the van comes.", "Where do they go? Says on the log. I don't read the log. I write the log. Reading it's a different department."]);
  if (!g.flag('lab.log')) yield* aside(g, 'hazel', "THE LOG! Shelly, there's a LOG! On the DESK! Logs are where it SAYS things!");
}
function* lonnie(g) {
  const s = ls(g);
  if (s === 0) {
    yield g.say('Lonnie (Driver)', ['I drive the 2 a.m. run. Garage to Site One, out on the west side. In heavy, out heavy.', "Don't ask me what's in the drums. I'm paid not to know. Pretty good money, too, not knowing."]);
    yield* aside(g, 'spike', 'In heavy, out heavy. That is precisely what the officer said.');
    yield g.say('Lonnie (Driver)', "Officer? What officer? ...Is there an officer? Is it the big sad one at the gate? He always waves me through. He always looks like he's writing a poem about it.");
  } else {
    yield g.say('Lonnie (Driver)', ["I'm not driving tonight. Grumble said, 'Lonnie. Don't.' I said 'sounds good.'", "That one, I meant. First time in weeks I meant it."]);
  }
}
function* gus(g) {
  yield g.say('Gus (Quality)', ['Quality control. I taste every batch to make sure it tastes like nothing in particular.', "I don't swallow. Forty years in snacks. Never swallow at work. Write that on my gravestone. Not soon, I hope."]);
  yield* aside(g, 'pip', "Forty years and he never swallows. That man's a professional. I respect it. I hate it, but I respect it.");
}
function* reyes(g) {
  yield g.say('Officer Reyes', ["Bellwether Police. Nobody touches the vats. Nobody tastes the vats. Nobody even LOOKS at the vats in a tasting way.", 'Grumble wants every drum counted. I counted them. Then a man in a vest counted them again, for fun. His name is Bert. He seems happier now.']);
}
function* wendell(g) {
  yield g.say('Wendell (Lab Tech)', [
    "Oh, hi! Everybody else went home. I stayed to clean up. Nobody asked me. I just love a clean vat.",
    "Look at that. You can see your face in it. Forty days of orange, gone. It's the best job I've ever had, and it's the same job I had, minus the evil.",
  ]);
  yield* aside(g, 'pip', "He's happy. Not agreeable-happy. Actual happy. Shelly, I think this is what it looks like when somebody likes their job.");
  yield g.say(SH, 'It looks nice.');
}
function* raccoon(g) {
  yield g.say('Raccoon (Auditor)', ["Raccoon Municipal Government, Department of Leftovers. We're auditing the crime scene.", "Finding so far: forty drums, zero snacks. This is the saddest crime scene in the city. We're writing a strongly worded report."]);
}

function* batchLog(g) {
  if (ls(g) === 2) {
    yield g.say(null, 'The desk where the batch log was chained. Just the chain now, and a yellow card: LOG REMOVED AS EVIDENCE — EXHIBIT A-1. — GRUMBLE.');
    return;
  }
  yield g.say(null, [
    'A fat binder, chained to the desk: KORVAC TEST KITCHEN — BATCH LOG.',
    'BATCH 39: 40 DRUMS, ZESTY (K). DRUMS → WAREHOUSE B. Approved. — D.',
    'BATCH 40: 40 DRUMS → WAREHOUSE B. Approved. — D.   BATCH 41: 40 DRUMS → WAREHOUSE B. Approved. — D.',
    'Every page back to the first one. Every batch. Every signature, the same tidy little "D."',
  ]);
  if (g.flag('lab.log')) { yield* aside(g, 'hazel', 'Still D. Still every page. Still NOBODY I KNOW.'); return; }
  g.set('lab.log');
  g.set('conspiracy.lab');
  yield* aside(g, 'spike', "Warehouse B. That's at the construction site. Behind Grumble's gate.");
  yield* aside(g, 'pip', [
    "So they MAKE the powder here, under Thorne's garage. They drive it to Warehouse B at two in the morning. And something happens to it there.",
    "Shelly, this is a supply chain. This is a BUSINESS. I hate how good a business it is.",
  ]);
  yield* aside(g, 'hazel', "And who is D?! I don't know any D's! I named an acorn Dennis once! He's not INVOLVED!");
  yield g.say(SH, 'Someone who signs things without tasting them.');
  yield* objective(g);
}

function* goodsLift(g) {
  if (RUNNING(g.state)) {
    yield g.say(null, ['The goods lift: a steel platform in a cage, wide enough for four drums. A sign: UP — GARAGE (THORNE). 2 A.M. ONLY.', 'The control box has a keyhole and a label: KEY — DR. L. BRINE. There is no key in it.']);
    yield* aside(g, 'pip', "Of course the boss has the only key. The boss ALWAYS has the only key. Business tip: never be the guy without the key.");
    return;
  }
  const r = yield g.ask('The goods lift. The key is in the box now, with a sticky note: "PLEASE USE ME! — L.B." Ride it up to Thorne\'s garage?', ['Ride up', 'Not yet']);
  if (r !== 0) return;
  g.sfx('elevator');
  yield g.say(null, 'The lift clanked, groaned, and rose through the ceiling like a very slow, very guilty magic trick.');
  yield g.warp('suburb_thorne', 'fromLift');
}

// ------------------------------------------------------------------ Dr. Brine's office
function* brineBoss(g) {
  if (!RUNNING(g.state)) return;
  if (!g.flag('lab.brineMet')) {
    g.set('lab.brineMet');
    yield g.say(null, 'A man in a lab coat stands with his back to the door, tasting orange powder off a very small spoon and writing down what it tastes like.');
    yield g.say('???', ['Ninety-one percent agreement. Ninety-ONE.', 'Somebody in Tasting Room A is still forming opinions. I can feel it in my teeth.']);
    yield g.face('brine', 'down');
    yield g.emote('brine', '!');
    yield g.say('Dr. Brine', "Oh! Animals. In my office. ...Are you the rodent trial? Nobody tells me anything. I'm only the Head of Flavor Science.");
    yield* aside(g, 'pip', 'Hamster. One hamster. I licked one of your chips in a vending machine and spent an hour agreeing with a mop.');
    yield g.say('Dr. Brine', "An hour? Only an hour? Hm. That'll be the old blend.");
    yield g.say(null, 'He wrote it down.');
    yield* aside(g, 'hazel', "You're putting DRUGS in the FREE CHIPS! People eat those! SQUIRRELS eat those! Steven was NEAR one!");
    yield g.say('Dr. Brine', [
      "Drugs. What an ugly word. I'm a SEASONER. Additive K-7 is a flavor. It just happens to be the flavor of going along with things.",
      "It isn't mind control. It's palate alignment.",
    ]);
    yield* aside(g, 'spike', "It's a crime with a garnish.");
    yield g.say('Dr. Brine', 'Twenty years I made chips nobody remembered. Then I made one nobody argues with. Do you know how hard it is to get a whole town to agree on anything?');
    yield g.say(SH, 'We would like you to stop.');
    yield g.say('Dr. Brine', "And I'd like you to try a sample. Let's see which one of us gets what they want.");
  } else {
    yield g.say('Dr. Brine', 'Back for seconds? Everybody comes back for seconds. That is the entire business model.');
  }
  const r = yield g.battle('brine', { canLose: true });
  if (r !== 'win') {
    g.heal();
    yield g.say('Dr. Brine', ['Rest. Have a think. Have a snack, if you like.', "You'll agree with me eventually. Everyone does. It's in the fine print."]);
    yield* aside(g, 'hazel', 'We are NOT having a snack! Regroup! Nobody eat anything orange!');
    yield g.walk('player', [[10, 12]]);   // back out of the trigger strip: walking up again is the rematch
    return;
  }
  // ---- the tumbler
  yield g.shake(0.6, 2);
  g.sfx('smash');
  yield g.flash('#f2a23a');
  yield g.say(null, ["The tumbler's hopper came loose with a deep, final FWUMP.", "A cloud of orange powder came down on Dr. Brine like the world's most specific snowfall."]);
  yield g.wait(0.6);
  yield g.say(null, 'Dr. Brine stood very still. He was orange from his hair to his shoes. He blinked. A little powder fell off his eyelashes.');
  yield g.say('Dr. Brine', '...Hm. Zesty.');
  yield g.say(SH, 'Dr. Brine. Will you come quietly?');
  yield g.wait(0.9);
  yield g.say('Dr. Brine', '...Sounds good.');
  g.set('boss.brine');
  g.refresh();
  yield* aside(g, 'hazel', 'IT WORKS ON HIM TOO! He MADE it and it works on HIM!');
  yield* aside(g, 'spike', 'Hoist by his own seasoning.');
  yield* aside(g, 'pip', [
    'Wait. Wait wait wait. That mop. Leaning on the tumbler. It has a sticker on the handle: KORVAC TEST KITCHEN.',
    "The ranger station gets its vending chips from HERE. And the mop in the closet next to the vending machine...",
    'This is where my mop came from.',
  ]);
  yield* aside(g, 'pip', "We had an understanding, me and that mop. It was chemical. It wasn't REAL. ...I need a minute. Don't look at the mop.");
  yield g.say(null, 'On the shelf by the tumbler: a row of sealed jars, each one labelled ZESTY (K). Shelly took one. Evidence.');
  yield g.give('k7_jar');
  yield g.say('Dr. Brine', [
    "Shall I come along? I'd love to come along. Coming along sounds good.",
    "Oh -- the goods lift in the Vat Room goes straight up to the garage. I'll leave the key in it. I trust everyone. Now more than ever.",
  ]);
  yield g.say(SH, 'Quietly.');
  yield g.say('Dr. Brine', '(quietly) Sounds good.');
  yield* objective(g);
}
function* brineAfter(g) {
  yield g.say('Dr. Brine', ["I'll be right behind you. Quietly. Very, very quietly.", 'You lead. I follow. That sounds... (he thinks about it, which takes a while) ...good.']);
}
function* brineDesk(g) {
  yield g.say(null, byP(g, [
    ["Dr. Brine's desk. A red telephone with one speed-dial button. The label just says: D.", 'Under the blotter, a memo: "BATCH 41 — PROCEED. AGREEMENT TARGET: 100%. — D." Neat handwriting. Expensive pen.'],
    ['The red telephone is ringing. The label on the speed dial says D. Nobody picks up.', 'After a while it stops. It does not ring again.'],
    'The desk. The red telephone has been taken away. An EXHIBIT sticker sits where it was, in exactly its shape, like a chalk outline for a phone.',
  ]));
  if (ps(g) === 1) yield* aside(g, 'spike', 'Whoever D is, they just learned something. And they learned it from a phone nobody answered.');
}
function* tumbler(g) {
  yield g.say(null, byP(g, [
    ['THE SEASONING TUMBLER (PROTOTYPE). A big steel drum on a stand, turning slowly. A hopper on top is full of orange powder.', 'A plaque: "Plain chips in. Agreeable chips out. — L.B." A second plaque: "Production model: Warehouse B."'],
    ['The tumbler, burst at the seams and stopped dead, like it is embarrassed. Everything within six feet is orange.', 'The plaque still says "Production model: Warehouse B."'],
    'The tumbler, switched off, tagged EXHIBIT B and wrapped in police tape like a very large present nobody wants.',
  ]));
  if (ps(g) < 2) yield* aside(g, 'pip', 'Warehouse B. Again. Every road in this basement goes to Warehouse B.');
}
function* jarShelf(g) {
  if (ps(g) === 0) {
    yield g.say(null, 'A shelf of sealed sample jars. ZESTY (K) — ADDITIVE K-7 — DO NOT LICK. Somebody has added, in pen: "SERIOUSLY, BERT."');
  } else if (ps(g) === 1) {
    yield g.say(null, 'The jar shelf, one jar short. A clean ring in the dust where Shelly took it.');
    if (g.has('k7_jar') && !g.flag('plumb.k7')) yield* aside(g, 'spike', "Professor Plumb would want to see that jar. He likes anything with a lid and a mystery in it.");
  } else {
    yield g.say(null, 'An empty shelf with a yellow card: ALL JARS TAKEN INTO EVIDENCE. ONE (1) JAR WAS ALREADY TAKEN INTO EVIDENCE, BY A TURTLE.');
  }
}

// ------------------------------------------------------------------ Ch5 end (TEST_KITCHEN.md step 7)
// Back up in Thorne's garage (suburb_thorne onEnter). Dr. Brine came up behind the party: on the goods lift (they
// arrive on the lift plate) or up the ladder (he climbs out of the hatch). Grumble knocks, Brine invites him in,
// Grumble takes him and radios Site One. Sets ch5.done (unless an old save already had it: then no radio call) and
// lab.grumble. hatch = [x, y] of the garage hatch tile.
const GRUMBLE = { skin: 'a', hair: '#6a4a3a', shirt: '#3a5aa8', pants: '#2a3a6a', hat: 'police', hatColor: '#2a3a6a', accent: '#f2d24a', accentStyle: 'badge' };
export function* grumbleCollectsBrine(g, hatch = [5, 10]) {
  if (!g.flag('boss.brine') || g.flag('lab.grumble') || g.flag('ch8.done')) return;
  const late = g.flag('ch5.done');   // an old save: Grumble opened the site gate back in Ch5, so no radio call
  const [hx, hy] = hatch;
  const l = g.player();
  const lift = !!l && l.y < (hy - 3) * 16;   // arrived on the lift plate (north-west corner), not at the hatch
  yield settled();
  yield g.wait(0.3);
  let out;   // Brine's walk out to the front door
  if (lift) {
    g.spawnNpc('brine_up', 3, 4, { look: BRINE_DUSTED, dir: 'down' });
    yield g.face('player', 'up');
    yield g.emote('player', '!');
    yield g.say(null, 'The lift settles with a clunk. Dr. Brine is standing at the back of it, orange from head to toe. He rode up with you. He stood very still. Nobody counted him.');
    yield g.walk('brine_up', [[4, 4], [4, 5]]);
    yield g.face('brine_up', 'left');
    yield g.face('player', 'right');
    out = [[4, 8], [8, 8], [15, 8], [15, 11]];
  } else {
    yield g.say(null, 'Clank. Clank. Clank. Something is coming up the ladder behind them, one polite rung at a time.');
    g.spawnNpc('brine_up', hx, hy, { look: BRINE_DUSTED, dir: 'down' });
    yield g.walk('brine_up', [[hx - 1, hy]]);
    if (l) yield g.face('player', l.y < (hy - 1) * 16 ? 'down' : l.x < hx * 16 ? 'right' : 'left');
    yield g.emote('player', '!');
    yield g.say(null, 'Dr. Brine climbs out of the hatch, orange from head to toe. He was asked to come quietly. He came very quietly. All the way up.');
    out = [[8, 8], [15, 8], [15, 11]];
  }
  yield* aside(g, 'hazel', 'HOW LONG HAS HE BEEN BEHIND US?!');
  yield g.say('Dr. Brine', 'The whole way. You said quietly. I was quiet. It sounded good.');
  if (!lift) yield* aside(g, 'pip', "I heard breathing on the ladder. I assumed it was me. I'm going to start counting my own breathing.");
  g.sfx('bump'); yield g.wait(0.35); g.sfx('bump'); yield g.wait(0.35); g.sfx('bump');
  yield g.say(null, 'Knock. Knock. Knock. Slow, official knocks, from the front door.');
  yield g.say('Officer Grumble', "Bellwether Police. Off duty. I don't have a warrant, so I'm not coming in. I'm just a man, standing on a driveway, for no reason at all.");
  yield g.say('Dr. Brine', 'Oh! A guest! Come in!');
  yield g.wait(0.7);
  g.sfx('door');
  g.spawnNpc('grumble_up', 15, 11, { look: GRUMBLE, dir: 'up' });
  yield g.walk('grumble_up', [[15, 8], [10, 8]]);
  yield g.face('grumble_up', 'left');
  yield g.say('Officer Grumble', "...He invited me in. No warrant needed. He said 'Sounds good.'");
  yield g.say(null, 'Grumble looks at the open hatch, then at Dr. Brine, who is orange. He writes in his small notebook for a long time and underlines something three times.');
  if (g.flag('lab.log')) {
    yield g.say(SH, 'There is a book downstairs. The drums go to Warehouse B. Every batch is signed "D."');
    yield g.say('Officer Grumble', [
      "Warehouse B. Site One. My gate. Two nights a week I've been waving that van through. Lonnie always waves back.",
      "...And 'D.' I know a lot of D's. I'll get to all of them. I've got a notebook.",
    ]);
  } else {
    yield g.say(SH, 'The orange powder goes in the chips.');
    yield g.say('Officer Grumble', ["And the chips go everywhere.", "There'll be a ledger down there. There's always a ledger. My people will find it. My people love a ledger."]);
  }
  yield g.say('Officer Grumble', 'Dr. Lyle Brine, you are coming with me. You have the right to remain silent. Do you understand?');
  yield g.say('Dr. Brine', 'Sounds good.');
  yield g.say('Officer Grumble', "...I'm going to need a different form for this.");
  if (!late) {
    yield g.say('Officer Grumble', "(into his radio) Site One, Grumble. Open the west gate. Four visitors. Same four. ...Yes. Them. I'm starting to respect it. Grumble out.");
    g.set('ch5.done');
    yield g.say('Officer Grumble', "Gate's open. Go find your duck. ...And turtle. Thanks for filling out a basement correctly. Nobody ever does.");
  } else {
    yield g.say('Officer Grumble', "The site gate's already open for you. I keep forgetting I did that. It was a weird day. They're all weird days.");
  }
  g.set('lab.grumble');
  yield g.walk('grumble_up', [[15, 8], [15, 11]]);
  g.removeNpc('grumble_up');
  yield g.walk('brine_up', out);
  yield g.say('Dr. Brine', 'Goodbye! This was lovely! ...Was it? Sounds good.');
  g.removeNpc('brine_up');
  g.sfx('door');
  if (g.has('k7_jar') && !g.flag('plumb.k7')) yield* aside(g, 'spike', 'That jar we took. Professor Plumb would want a look. He likes anything with a lid and a mystery in it. He lives at the far end of the Drive.');
  if (!late) {
    yield* aside(g, 'hazel', 'The GATE! The gate is OPEN! Quack, we are COMING! Everybody walk fast! Shelly, walk medium!');
    yield g.say(SH, 'West, then. Through the park, through the city.');
    yield g.objective('Grumble opened the site gate. Head back through the park and the city, west to the Lumen construction site.');
  }
}

// ==================================================================== maps
defineMap('suburb_korvac_lab', {
  name: 'Test Kitchen — Tasting Room', area: 'korvac_test_kitchen', bannerText: 'The Test Kitchen',
  w: 34, h: 24, music: 'office', bg: 'office', ground: T.TILE, dark: 0,
  build(m) {
    room(m, 34, 24, T.TILE, { wall: 'lab' });
    m.rect(T.CARPET, 23, 14, 10, 9);   // break room

    // ---------------------------------------------------- entry: the ladder up to Thorne's garage
    P(m, ['ladder_wall', 'ladder'], 3, 2);
    m.warp(3, 2, 1, 1, 'suburb_thorne', 'fromLab');
    m.spawn('ladder', 3, 3, 'down');
    m.start(3, 3, 'down');
    rug(m, 2, 3, 3, 1, '#8a8aa0');
    P(m, 'sign', 5, 2, { color: '#8a8aa0', face: '#fff4e0' });
    m.check(5, 2, ex([
      ['STAFF ENTRANCE ↑ (CHIEF THORNE\'S GARAGE).', 'Below, in red: PLEASE DO NOT WAKE THE DOG. HE TAKES IT PERSONALLY.'],
      'STAFF ENTRANCE ↑. Somebody has crossed out STAFF and written EVERYBODY.',
      'STAFF ENTRANCE ↑. A police sticker: CRIME SCENE — EXIT ONLY. Somebody has drawn a tiny dog on it.',
    ]));
    P(m, ['paper_hat_rack', 'mannequin'], 7, 3);
    m.check(7, 3, function* (g) {
      yield g.say(null, by(g, [
        'A rack of paper hats. A sign: ONE HAT PER VOLUNTEER. HATS ARE MANDATORY. PLEASE DO NOT WONDER WHY.',
        'The hat rack, nearly empty. A pile of crumpled paper hats underneath it, thrown down by people who suddenly wondered why.',
        'An empty hat rack with an EXHIBIT sticker on it. Every hat has gone to the evidence room. The evidence room is mostly hats now.',
      ]));
      yield* aside(g, 'spike', "I wore a hat for a judge once. Best In Show, 2017. I have never once worn a hat for a snack.");
    });
    P(m, 'plant', 1, 3, { seed: 7 });
    m.check(1, 3, ex(['A plastic plant. A label on the pot: "REAL PLANT." Somebody asked it, and it agreed.', 'The plastic plant. Its label now says "PLASTIC PLANT," in a new, honest hand.', "The plastic plant, watered anyway. Kyle's work. It isn't growing. It isn't not growing."]));
    // check-in counter
    left(m, 'counter', 1, 7, { w: 3, color: '#e8582a', top: '#f4f4f0' });
    m.check(1, 7, signIn, { w: 3 });
    m.npc('kyle', 4, 7, { look: L.kyle, dir: 'down', talk: kyle });

    // ---------------------------------------------------- back wall
    P(m, 'noticeboard', 10, 2);
    m.check(9, 2, function* (g) {
      yield g.say(null, [
        'A whiteboard: SLOGAN IDEAS (REJECTED).',
        '"Korvac Krisps: Don\'t Think About It."   "Korvac Krisps: Resistance Is Unflavorful."   "Korvac: Taste The Agreement."   "Korvac Krisps: Shh."',
        'At the bottom, circled three times: "JUST GO ALONG WITH IT." Next to it: a gold star and the initials L.B.',
      ]);
      yield* aside(g, 'pip', '"Shh" is honestly not bad. Short. Memorable. Evil. I would have tested "Shh."');
    }, { w: 3 });
    P(m, 'sign', 13, 2, { color: '#e8582a', face: '#f2d24a' });
    m.check(13, 2, ex([
      ['A poster: KORVAC KRISPS — JUST GO ALONG WITH IT. A smiling chip gives a thumbs up. The chip has no thumbs. It has decided to anyway.'],
      'The Korvac poster. Somebody has drawn a speech bubble on the chip: "I WAS ALSO DRUGGED."',
      'The Korvac poster, stamped EXHIBIT F. The chip is still smiling. The chip has not been told.',
    ]));
    P(m, 'tv', 16, 2);
    m.check(16, 2, ex([
      ['A TV loops a Korvac commercial. A family eats Krisps on a couch. The dad says, "Should we read the terms and conditions?"', 'The mom says, "Sounds good!" Nobody reads them. Everybody smiles. The jingle is just the word YES, sung by a choir.'],
      'The TV now shows the local news. A reporter is standing outside Thorne\'s house. Behind her, Grumble is waving people away with a notebook.',
      'The TV is off. Taped to the screen: "EXHIBIT G. DO NOT WATCH." Nobody wants to. The jingle is still stuck in everyone\'s head.',
    ]));
    P(m, 'bookshelf', 19, 2, { seed: 11 });
    m.check(19, 2, ex([
      'Binders: "PALATE ALIGNMENT, VOL. 1–9." "WHY PEOPLE SAY NO (AND HOW TO STOP IT)." "SNACKING AND THE SOFT CONSENT." One cookbook: "SOUP, BUT AGREEABLE."',
      'The binders, all pulled half out, as if someone read the first page of every one and got angrier each time.',
      'Empty shelves. A yellow card: BINDERS → EVIDENCE. Under it, in Kyle\'s writing: "Please return SOUP, BUT AGREEABLE. It\'s actually a good soup book."',
    ]));
    P(m, 'labmachine', 22, 2, { seed: 3 });
    P(m, 'labmachine', 24, 2, { seed: 8 });
    m.check(21, 2, ex([
      ['THE AGREE-O-METER. A needle swings between NO and YES. It has worn a groove into YES.', 'The NO end has a cobweb on it.'],
      'The Agree-O-Meter. The needle is wobbling in the middle. It says MAYBE. Nobody built a MAYBE. It found it on its own.',
      'The Agree-O-Meter, unplugged, needle resting on NO. It looks relieved.',
    ]), { w: 2 });
    m.check(23, 2, ex([
      'A machine that prints little paper strips: "YOU AGREED. THANK YOU FOR AGREEING." It has printed nine thousand of them. They curl on the floor like orange-peel.',
      'The strip machine has jammed. The last strip says "YOU AGR". It just ran out of agree.',
      'A dead machine in police tape, EXHIBIT H. A last paper strip hangs out of it like a tongue.',
    ]), { w: 2 });
    P(m, 'watercooler', 26, 2);
    m.check(26, 2, ex([
      'A water cooler. A sign: STAFF ONLY. THIS IS JUST WATER. "Just" is underlined three times. The staff drink a lot of it.',
      'The staff water cooler, empty. Somebody drank all the just-water. Probably everybody.',
      'An empty water cooler. EXHIBIT J. Someone tested it. It really was just water. They seemed disappointed.',
    ]));
    P(m, 'sign', 28, 2, { color: '#8a8aa0', face: '#fff4e0' });
    m.check(28, 2, ex(['→ VAT ROOM. HAIRNETS PAST THIS POINT. HAIR NETS. NOT HARE NETS. (We had an incident.)', '→ VAT ROOM. A new sign under it: AUTHORIZED POLICE PAST THIS POINT, AND ALSO THE TURTLE.', '→ VAT ROOM. Police tape across the arrow. The tape is slack. Nobody has gone in except to clean.']));
    // door to the Vat Room
    P(m, 'door_in', 30, 1, { dx: 8, color: '#8a8aa0', solid: false });
    m.warp(30, 2, 2, 1, 'suburb_korvac_vats', 'fromLab');
    m.spawn('fromVats', 30, 4, 'down');
    left(m, 'filing_cabinet', 32, 3);
    m.check(32, 3, ex([
      ['A filing cabinet: CONSENT FORMS (SIGNED). It is completely full. Every form is signed "Sounds good!"', 'One form is signed "Marv." Then, underneath, "Sounds good!" Then, smaller, "Marv?"'],
      'The consent forms, scattered. A police officer has written on one, in big letters: NOT CONSENT.',
      'An empty filing cabinet, drawers open, EXHIBIT K. It held nine thousand forms. It never consented to that either.',
    ]));

    // ---------------------------------------------------- the tasting booths (Booths 1-6)
    const BOOTHS = [[10, 7], [15, 7], [20, 7], [10, 11], [15, 11], [20, 11]];
    const boothText = [
      ['Booth 1. A row of paper cups, each with a thimble of orange crumbs. The little cards say SAMPLE A, SAMPLE A, SAMPLE A.', 'All the samples are Sample A.'],
      ['Booth 2. A bowl of Korvac Krisps and a scorecard: TASTY? YES / YES. The "no" box has been covered with a smaller "yes" box.'],
      ['Booth 3. A tiny bell, a tiny spoon and a tiny sign: RING FOR MORE. Someone has rung it so often the clapper has fallen out.'],
      ['Booth 4. "BLIND TASTING." The blindfolds are on the table. Nobody wears them. Nobody needs to. Everybody agrees anyway.'],
      ['Booth 5. A scale, a stopwatch and a clipboard: "TIME TO FIRST \'SOUNDS GOOD\': 4.1 SECONDS. NEW RECORD."'],
      ['Booth 6. A sample bag, opened, eaten, folded into a perfect square. Whoever ate it had a lot of time and nothing to do with it.'],
    ];
    BOOTHS.forEach(([x, y], i) => {
      P(m, ['tasting_booth', 'table'], x, y, { cloth: '#f4f4f0', when: s => !SEALED(s) });
      P(m, 'table', x, y, { color: '#c8ccd8', mug: false, when: SEALED });   // post-game: booths cleared, bare tables
      m.check(x - 1, y, function* (g) {
        if (ls(g) === 0) yield g.say(null, boothText[i]);
        else if (ls(g) === 1) yield g.say(null, `Booth ${i + 1}, abandoned. Half a cup of orange crumbs. A paper hat on the chair, crumpled like a note nobody wants to read.`);
        else yield g.say(null, `Booth ${i + 1}, wiped clean and tagged EXHIBIT ${i + 21}. It's the cleanest thing in the room. Wendell has been through.`);
      }, { w: 3 });
    });
    rug(m, 8, 5, 15, 9, '#d8dce8');
    // volunteers and techs at the booths (running), and the ones waking up (busted)
    m.npc('vol_marv', 8, 7, { look: L.marv, dir: 'right', when: PRE, talk: marv });
    m.npc('vol_ann', 13, 7, { look: L.ann, dir: 'right', when: PRE, talk: ann });
    m.npc('ann_awake', 13, 7, { look: L.annAwake, dir: 'right', when: BUSTED, talk: ann });
    m.npc('vol_doreen', 18, 7, { look: L.doreen, dir: 'right', when: PRE, talk: doreen });
    m.npc('vol_teddy', 8, 11, { look: L.teddy, dir: 'right', when: PRE, talk: teddy });
    m.npc('teddy_awake', 8, 11, { look: L.teddyAwake, dir: 'right', when: BUSTED, talk: teddy });
    m.npc('tech_dana', 13, 11, { look: L.dana, dir: 'right', when: PRE, talk: dana });
    m.npc('cop_dunn', 13, 11, { look: L.dunn, dir: 'right', when: s => !PRE(s), talk: dana });
    m.npc('vol_lois', 18, 11, { look: L.lois, dir: 'right', when: PRE, talk: lois });

    // ---------------------------------------------------- observation post (east)
    P(m, 'desk', 26, 7, { color: '#8a8aa0' });
    P(m, 'chair', 26, 6, { color: '#3a3a4a' });
    m.check(25, 7, ex([
      ['The observation desk. Six monitors, all showing the booths. A note taped to one: "If anyone frowns, ring the bell."', 'A second note: "If YOU frown, also ring the bell."'],
      'The observation desk. The monitors show six empty booths. One shows Doreen, looking for her handbag. She is getting warm.',
      'The observation desk, cleared. One monitor left, switched off, with a sticky note: "WATCHING NOTHING NOW. FEELS GOOD."',
    ]), { w: 3 });
    m.npc('tech_priya', 28, 7, { look: L.priya, dir: 'left', when: PRE, talk: priya });
    P(m, 'printer', 30, 7);
    m.check(30, 7, ex(['A printer, printing consent forms. They come out already signed. The printer has really streamlined things.', 'The printer has a jam. Officer Dunn says the jam is "the first honest thing it\'s done."', 'The printer, unplugged, EXHIBIT L. It still smells faintly of toner and lies.']));
    left(m, 'filing_cabinet', 32, 9);
    left(m, 'filing_cabinet', 32, 11);
    m.check(32, 9, ex(['Filing cabinet: TASTE PANEL RESULTS. Every result reads 100% LIKED IT, except one from a Mr. Gerald, Grand Goose: "HONK." They filed it under "liked it."', 'The results drawer, pulled open, every file flagged in yellow: CHECK THIS. CHECK THIS. CHECK THIS ESPECIALLY.', 'Empty drawers, EXHIBIT M. A mouse has moved into the bottom one and is decorating.']), { h: 3 });

    // ---------------------------------------------------- sample storage (west)
    for (const y of [11, 15]) {
      P(m, ['palletrack', 'shelf'], 1, y, { w: 3, color: '#a8acb8', goods: false, dx: -8, when: s => !SEALED(s) });
      P(m, 'shelf', 1, y, { w: 3, color: '#a8acb8', goods: false, dx: -8, when: SEALED });   // post-game: emptied
      for (const x of [1, 2, 3]) P(m, ['korvac_crate', 'crate'], x, y, { w: 1, dy: 2, solid: false, stack: (x + y) % 2 ? 2 : 1, when: s => !SEALED(s) });
    }
    m.check(1, 11, ex([
      ['Racks of Korvac crates: FREE SAMPLE — NOT FOR RESALE. Stencilled under that: DOSED. Then someone has painted over DOSED and stencilled SEASONED.'],
      'The crates have red tags now: RECALLED. Under it, in ballpoint: "ALL OF THEM."',
      'Empty racks. The crates went to the dump, under police escort. The dump has been very agreeable lately.',
    ]), { w: 3, h: 2 });
    m.check(1, 15, ex([
      ['More crates. A delivery slip: KORVAC TEST KITCHEN → WAREHOUSE B → "THE BAGS." The word "bags" has been underlined like it means something.'],
      'A red tag on every crate: RECALLED. Somebody has drawn a frowny face on each tag, to be thorough.',
      'An empty rack. One forgotten bag of Krisps, tagged EXHIBIT N. It looks lonely. Nobody is going to comfort it.',
    ]), { w: 3, h: 2 });
    P(m, ['korvac_stand', 'counter'], 6, 13, { when: s => !SEALED(s) });
    m.check(5, 13, function* (g) {
      yield g.say(null, by(g, [
        'A sample stand: TRY ME! FREE! The bowl is full. The sign says "Take one!" A smaller sign says "Take two!" A third, smaller still: "Go on."',
        'The sample stand, turned to face the wall like it is in trouble. Which it is.',
        'Just the outline of a sample stand on the floor, in orange dust.',
      ]));
      if (ls(g) === 0) yield* aside(g, 'pip', "Nobody touch the bowl. I'm watching all of you. Especially me.");
    }, { w: 3 });
    P(m, ['korvac_crate', 'crate'], 6, 9, { stack: 2, when: s => !SEALED(s) });
    m.check(6, 9, ex(['Crates labelled TASTING ROOM A — RESTOCK. The restock is daily. The tasting never stops.', 'Restock crates with a note from Grumble: "DO NOT RESTOCK." Underlined, the way only Grumble underlines.', 'A clean square on the floor where restock crates used to be.']), { w: 2 });
    P(m, 'cart', 6, 18, { color: '#8a8aa0' });
    m.check(6, 18, ex(['A sample cart, loaded with bags. It squeaks. The squeak sounds a lot like "sure!"', 'The sample cart has been tipped on its side. It does not squeak "sure" any more. It just squeaks.', 'The sample cart, empty, EXHIBIT P. Someone oiled the wheel. It squeaks "no" now. Kyle swears it does.']));
    P(m, 'trashcan', 5, 21, { color: '#e8582a' });
    m.check(5, 21, ex(['A bin full of empty sample bags, all folded into perfect squares. Agreeable people are very tidy.', 'A bin full of paper hats.', 'An empty bin. Even the trash went to evidence.']));
    m.present(1, 21, 'pep', 'lab.p.storage');
    m.npc('lab_mouse', 3, 19, { critter: 'mouse', wander: 2, talk: mouse });

    // ---------------------------------------------------- Focus Group B (south)
    rug(m, 9, 16, 12, 5, '#b8483a');
    left(m, 'counter', 11, 18, { w: 6, color: '#f4f4f0', top: '#e8e8f0' });
    m.check(11, 18, ex([
      ['The Focus Group B table. Each place has a name card, a cup, and a pencil. The pencils have never been sharpened. Nobody has written a single opinion.'],
      'The Focus Group table. Somebody has finally used a pencil. They wrote: "I would like to go home." Then: "Actually, I hate cheese."',
      'The table, bare. A single pencil, sharpened at last, EXHIBIT Q.',
    ]), { w: 6 });
    for (const x of [12, 14, 16]) P(m, 'chair', x, 20, { color: '#e8582a' });
    m.check(12, 20, ex(['Three empty chairs with name cards: ANIMAL TRIAL 1, 2 AND 3. There are four of you. They did not plan for a hedgehog.', 'The animal trial chairs. Someone has written on the cards, "CANCELLED."', 'Three chairs, stacked. EXHIBIT R. Kyle sits on them sometimes, on Saturdays, to think.']), { w: 5 });
    P(m, 'noticeboard', 19, 17);
    m.check(18, 17, ex(['A flip chart: FOCUS GROUP B. "Q1: DO YOU LIKE IT?" — 12 YES. "Q2: DO YOU LIKE IT MORE?" — 12 SOUNDS GOOD. "Q3: (picture of a chip)" — 12 TEARS.', 'The flip chart, turned to a fresh page. Somebody has written "Q4: WHAT HAPPENED?" Nobody has answered yet. They\'re all thinking.', 'The flip chart, EXHIBIT S. The last page says "Q5: NEVER AGAIN?" and twelve people have signed YES.']), { w: 3 });
    m.npc('vol_stan', 10, 18, { look: L.stan, dir: 'right', when: PRE, talk: stan });
    m.npc('vol_june', 17, 18, { look: L.june, dir: 'left', when: PRE, talk: june });
    m.npc('doreen_awake', 17, 18, { look: L.doreenAwake, dir: 'left', when: BUSTED, talk: doreen });
    m.npc('tech_reggie', 19, 19, { look: L.reggie, dir: 'left', when: PRE, talk: reggie });

    // ---------------------------------------------------- the break room (south-east)
    P(m, 'cubicle', 23, 13, { w: 4, dx: -8, color: '#c8ccd8' });
    P(m, 'cubicle', 29, 13, { w: 4, dx: -8, color: '#c8ccd8' });
    m.check(23, 13, ex(['A cubicle wall with a sign: BREAK ROOM. "Breaks are a privilege. Agreeing is a lifestyle."', 'The BREAK ROOM sign. Someone has crossed out "privilege" and written "RIGHT."', 'BREAK ROOM. A new sign: "Breaks are free. Free samples are not."']), { w: 4 });
    left(m, 'counter', 23, 15, { w: 3, color: '#a87a5a', top: '#e8dcc8' });
    m.check(23, 15, ex([
      'The coffee machine. Two buttons: REGULAR and SOUNDS GOOD. They make the same coffee. Only one of them is ever pressed.',
      'The coffee machine. Someone has taped over SOUNDS GOOD with a new label: "NO THANKS, I\'LL HAVE TEA." There is no tea.',
      'The coffee machine, still plugged in. Officer Dunn has been using it. He says it is "evidence of good coffee."',
    ]), { w: 3 });
    P(m, 'vending', 29, 15);
    m.check(29, 15, ex([
      ['A Korvac vending machine. Every slot holds Krisps. Every price says FREE. There is no button for NO.'],
      'The Korvac vending machine has a police sticker: DO NOT FEED THIS MACHINE AND DO NOT LET IT FEED YOU.',
      'The vending machine, emptied. A small sign: OUT OF ORDER (MORALLY).',
    ]));
    P(m, 'fridge', 31, 15);
    m.check(31, 15, ex(['The staff fridge. Inside: forty yogurts, each labelled with a name, and one plain bag of SHOP-BOUGHT Korvac Krisps, labelled DR. BRINE — MINE.', 'The staff fridge. The yogurts have been claimed. Dr. Brine\'s shop-bought bag is still there. Nobody wants anything of his.', 'An empty fridge with the door propped open, humming to itself. A mouse is subletting the crisper.']));
    P(m, 'table', 27, 18, { color: '#a87a5a' });
    P(m, 'chair', 26, 18, { color: '#5a4a3a' }); P(m, 'chair', 28, 18, { color: '#5a4a3a' });
    m.check(26, 18, ex(['The break-room table. A jigsaw puzzle, finished: a field of nothing but orange. Someone found it relaxing.', 'The orange jigsaw has been broken up. Somebody started a new one. It\'s a park. Half a duck so far.', 'The park jigsaw, finished at last. A duck, a pond, an oak tree and a very small turtle. Kyle did it. He cried a bit.']), { w: 3 });
    P(m, 'sofa', 30, 21, { color: '#6a5a8a' });
    m.check(29, 21, function* (g) {
      yield* restScript(g, by(g, ['A break-room couch, saggy in exactly the shape of one long nap. Shelly sat down. The couch agreed.', 'The break-room couch. Shelly sat down. The couch, for the first time in weeks, did not have an opinion forced on it.', 'The break-room couch, tagged EXHIBIT T. Shelly sat on the evidence. Grumble would allow it.']));
    }, { w: 3 });
    m.phone(24, 18);
    P(m, 'sign', 32, 19, { color: '#e8582a', face: '#fff4e0' });
    m.check(32, 19, ex(['A sign: WEEKS WITHOUT A DISAGREEMENT: 9. The 9 is painted on. There are no other numbers.', 'WEEKS WITHOUT A DISAGREEMENT: 0. Someone changed it with a marker. They pressed very hard.', 'WEEKS WITHOUT A DISAGREEMENT: 0. And under that, a new line: "WEEKS WITHOUT A FREE SAMPLE: LOTS."']));
    P(m, 'trashcan', 32, 22, { color: '#5a5a6a' });
    P(m, 'plant', 23, 21, { seed: 3 });
    m.present(24, 22, 'coffee', 'lab.p.breakroom');

    // ---------------------------------------------------- the night of: the police, and the people waking up
    m.npc('cop_reyes_lab', 8, 21, { look: L.reyes, dir: 'up', when: BUSTED, talk: function* (g) {
      yield g.say('Officer Reyes', ["Grumble sent us down. He said, quote: 'Count everything, taste nothing.'", 'The volunteers keep asking if they can go home. I keep saying yes. They keep looking amazed. It\'s been a very moving shift.']);
    } });
    tape(m, 30, 5); sticker(m, 9, 13); sticker(m, 21, 13);
    m.check(9, 13, ex([null, null, 'An EXHIBIT sticker on a floor tile. Officer Dunn ran out of things to label. He labelled the floor.']), { when: SEALED });

    // ---------------------------------------------------- foes: tasters and techs on the floor
    for (const [id, x, y] of [['taste_tester', 8, 14], ['lab_tech', 23, 10], ['taste_tester', 6, 16], ['lab_tech', 21, 21]]) {
      m.enemy(id, x, y, { wander: 2, encounter: 'korvac_lab', when: RUNNING });
    }
    m.light(15, 9, 60, '#fff4d8');

    m.onEnter(enterLab);
  },
});

defineMap('suburb_korvac_vats', {
  name: 'Test Kitchen — Vat Room', area: 'korvac_test_kitchen', bannerText: 'The Test Kitchen',
  w: 34, h: 24, music: 'mystery', bg: 'office', ground: T.CONCRETE, dark: 0.22,
  build(m) {
    room(m, 34, 24, T.CONCRETE, { wall: 'plain', color: '#9a9aae', exitX: 16 });
    exitDoor(m, 16, 24, 'suburb_korvac_lab', 'fromVats', 'fromLab');
    m.start(16, 22, 'up');
    m.rect(T.TILE, 1, 2, 32, 5);   // the vat deck

    // ---------------------------------------------------- the K-7 vats (north)
    const VATS = [3, 7, 11, 21, 25];
    const vatText = [
      ['VAT 1: ADDITIVE K-7, STAGE ONE. It bubbles slowly, like a pot that knows a secret. The gauge reads ZEST: 88.'],
      ['VAT 2: K-7, STAGE TWO. Orange, glossy, gently popping. Every pop smells of salt, vinegar and giving in.'],
      ['VAT 3. A label: DO NOT FALL IN. A second label: IF YOU FALL IN, YOU WILL NOT MIND. That one is worse.'],
      ['VAT 4. The surface has a skin on it like custard. Somebody has drawn a smiley face in the skin with a spoon. The smiley face has started to sink.'],
      ['VAT 5: FINISHING VAT. The orange here is brighter, nearly glowing. A clipboard hangs off the rail: BATCH 41 — 40 DRUMS — READY 2 A.M.'],
    ];
    VATS.forEach((x, i) => {
      P(m, ['k7_vat', 'pipes'], x, 5, { dx: 8, drained: false, when: s => !SEALED(s) });
      P(m, ['k7_vat', 'pipes'], x, 5, { dx: 8, drained: true, when: SEALED });
      m.solid(x, 4, 2, 2);
      m.check(x, 5, function* (g) {
        if (ls(g) === 0) yield g.say(null, vatText[i]);
        else if (ls(g) === 1) yield g.say(null, `Vat ${i + 1}, switched off. The bubbling has slowed to a sulky blip every few seconds. A police notice: DO NOT TASTE. Someone has underlined it twice.`);
        else yield g.say(null, `Vat ${i + 1}, drained and scrubbed. EXHIBIT V-${i + 1}. You can see your face in the bottom. Your face looks relieved.`);
      }, { w: 2 });
      m.light(x + 1, 4, 34, '#ffa040');
    });
    for (const x of [5, 9, 23]) P(m, 'valve', x, 5, { dx: 8, color: '#e8822a' });
    m.check(5, 5, ex(['A big orange valve. The tag says OPEN FOR AGREEMENT. Someone has written under it, "lefty-loosey, righty-yessy."', 'The valve, closed, with a padlock through it and a police tag: "NO."', 'The valve, tagged EXHIBIT W and cable-tied shut. Over-tied. Somebody was making a point.']), { w: 2 });
    m.check(9, 5, ex(['A pressure valve. The needle sits at "PLEASANT." The red zone is labelled "VERY PLEASANT."', 'The pressure needle has dropped to "MEH." That is the healthiest it has ever been.', 'A pressure gauge reading zero. Wendell has polished the glass.']), { w: 2 });
    m.check(23, 5, ex(['A valve with a long chain. A tag on the chain: PULL TO FLAVOR. Nobody has ever pulled it gently.', 'The chain has been looped up out of reach, with a note: "NOBODY PULL THIS. — GRUMBLE."', 'Just a valve. Wendell has tied a little bow on the chain.']), { w: 2 });
    // the door to Brine's office
    P(m, 'door_in', 17, 1, { dx: 8, color: '#8a3a2a', solid: false });
    m.warp(17, 2, 2, 1, 'suburb_korvac_office', 'fromVats');
    m.spawn('fromOffice', 17, 4, 'down');
    P(m, 'sign', 15, 2, { color: '#8a3a2a', face: '#f4e8d0' });
    m.check(15, 2, ex(['DR. L. BRINE — HEAD OF FLAVOR SCIENCE. Below it: "KNOCK." Below that, smaller: "DON\'T."', 'DR. L. BRINE — HEAD OF FLAVOR SCIENCE. Someone has added "(FORMER)" in police marker.', 'A brass nameplate with the name scraped off. All that is left is "HEAD OF," which is a strange thing to be.']));
    P(m, 'sign', 20, 2, { color: '#e8582a', face: '#f2d24a' });
    m.check(20, 2, ex(['A sign: THIS IS A HAPPY KITCHEN. Smaller: HAPPINESS IS MANDATORY. Smaller still: (AND DELICIOUS).', 'THIS IS A HAPPY KITCHEN. Someone has added: "NOW IT IS."', 'THIS IS A HAPPY KITCHEN. And it is, now. Wendell sees to that.']));

    // ---------------------------------------------------- the goods lift (north-east): up to Thorne's garage
    P(m, ['goods_lift', 'elevator'], 29, 4, { dx: 8 });
    m.check(29, 3, goodsLift, { w: 2, h: 2 });
    m.spawn('fromLift', 29, 4, 'down');
    P(m, 'sign', 32, 4, { color: '#8a8aa0', face: '#fff4e0' });
    m.check(32, 4, ex(['GOODS LIFT. MAX 40 DRUMS. UP: GARAGE (THORNE). DOWN: HERE. SIDEWAYS: PLEASE DO NOT.', 'GOODS LIFT. A police note: "USE IT. IT\'S FASTER THAN THE LADDER."', 'GOODS LIFT. A note from Kyle: "Now it only carries people who want to go up."']));

    // ---------------------------------------------------- outbound staging: tonight's 2 a.m. run
    for (const x of [25, 26, 27]) P(m, 'pallet', x, 8, { when: s => !SEALED(s) });
    for (const x of [25, 26, 27]) P(m, ['k7_drum', 'barrel'], x, 8, { color: '#f08a2a', when: s => !SEALED(s) });
    m.check(25, 8, ex([
      ['Drums on pallets, stencilled ZESTY (K) on orange labels. A shipping tag on each: OUTBOUND — 2 A.M. — SITE ONE (WAREHOUSE B).'],
      'The outbound drums, each with a police tag: NOT GOING ANYWHERE.',
      'A clean patch of floor where the outbound drums sat. Wendell mopped it into a little shine.',
    ]), { w: 3 });
    P(m, 'cart', 31, 9, { color: '#e8822a' });
    m.check(31, 9, ex(['A hand truck for drums, with a name on the handle: LONNIE. Also on the handle: a little air freshener shaped like a pine tree. It smells of vinegar now.', 'Lonnie\'s hand truck, parked. The air freshener has been replaced with a new one. It is shaped like a pine tree, and it smells like a pine tree. Lonnie is moved.', 'Lonnie\'s hand truck, gone. Lonnie took it home. He uses it to move his piano. He doesn\'t have a piano. He\'s thinking about one.']));

    // ---------------------------------------------------- drum storage + filling station (west)
    for (const y of [10, 11, 14]) for (const x of [2, 3, 4]) P(m, ['k7_drum', 'barrel'], x, y, { color: '#f08a2a', when: s => !SEALED(s) });
    for (const x of [2, 3, 4]) P(m, 'pallet', x, 14, { dy: -2 });
    m.check(2, 10, ex([
      ['Steel drums, stencilled ZESTY (K) on bright orange labels. A smaller label says: "Seasoning. Proprietary. Do not ask." Every drum has been asked by Hazel.'],
      'The ZESTY (K) drums, roped off. A police officer has stuck a label on each drum, under the Korvac one: "ASK."',
      'Empty floor. The drums have gone where drums go when they\'ve been very bad.',
    ]), { w: 3, h: 2 });
    m.check(2, 14, ex([
      ['More drums, waiting. One has a dent in it shaped like someone tripping over it. A sticky note: "SORRY DRUM. — BERT."'],
      'More drums, roped off. The dented one has a second sticky note now: "NOT SORRY. — THE DRUM." Officer Reyes says she did not write it.',
      'Just pallets. Wendell has stacked them neatly and is very proud of it.',
    ]), { w: 3 });
    P(m, 'valve', 7, 10, { color: '#e8822a' });
    P(m, 'hose', 7, 11, { color: '#e8822a' });
    m.check(7, 10, ex(['The drum filling station. A hose, a valve, a funnel the size of a tuba. A sign: FILL TO THE LINE. The line has been painted near the top, then higher, then over the top.', 'The filling station, hose coiled and tagged. Somebody wrote on the funnel, "NO MORE."', 'The filling station has been taken apart and laid out on a sheet like a very boring dinosaur skeleton. EXHIBIT X.']), { h: 2 });

    // ---------------------------------------------------- the spill (centre)
    for (const [x, y, k] of [[14, 11, 1], [15, 11, 2], [16, 12, 3], [14, 12, 4], [15, 12, 5]]) P(m, 'leaves', x, y, { color: '#f0902a', seed: k, solid: false, when: s => !SEALED(s) });
    for (const [x, y] of [[13, 11], [17, 12], [15, 13]]) P(m, 'cone', x, y, { when: s => !SEALED(s) });
    m.check(14, 11, ex([
      ['A spill of K-7 powder on the floor, ringed with traffic cones. The cones look very calm. The cones agree with everything.'],
      'The K-7 spill, still ringed with cones. One cone is turned on its side. It looks like it has been thinking about things.',
      'Where the spill used to be, the floor is cleaner than anywhere else in town. Wendell went over it nine times.',
    ]), { w: 3, h: 2 });
    P(m, 'conestack', 20, 10);
    m.check(20, 10, ex(['A stack of spare cones, ready for the next spill. There are a lot of spare cones. They expect a lot of spills.', 'The spare cones. Officer Reyes borrowed two for a roadblock outside. They have never been happier.', 'A stack of cones. Wendell has arranged them by height. Nobody asked. Everybody noticed.']));
    P(m, 'pipes', 11, 9, { color: '#a8a4b8' });
    m.check(10, 9, ex(['A tangle of pipes from the vats, running off along the floor towards the lift. They hum. They hum the same note as the ground in the park, but greasier.', 'The pipes have gone quiet. Without the hum, the room sounds very big.', 'The pipes, cold and labelled with yellow tape: EXHIBIT Y. A little sign: "PLEASE DO NOT HUM."']), { w: 3 });

    // ---------------------------------------------------- the label bench, the empties, the hat crates (south)
    left(m, 'counter', 12, 17, { w: 3, color: '#7a7a8a', top: '#c8ccd8' });
    m.check(12, 17, ex([
      ['The label bench. Rolls of orange stickers: ZESTY (K). Some older rolls say ZESTY (PROBABLY FINE). One prototype roll just says SHH.'],
      'The label bench. A new roll of stickers, police yellow: EVIDENCE. They are using the same label gun. It has never been so busy.',
      'The label bench, cleared. Wendell has labelled the bench: BENCH. He says it felt right.',
    ]), { w: 3 });
    P(m, 'printer', 16, 17, { color: '#c8ccd8' });
    m.check(16, 17, ex(['A label printer, printing ZESTY (K) labels one after another. It has a little smiley face sticker on it. The smiley face looks tired.', 'The label printer, switched off mid-label. The last label just says ZES.', 'A label printer, EXHIBIT AD. Kyle printed one last label before they took it: "THANK YOU."']));
    for (const [x, y] of [[19, 19], [20, 19], [21, 19], [19, 20], [20, 20]]) P(m, 'barrel', x, y, { color: '#9a9aae', when: s => !SEALED(s) });
    m.check(19, 19, ex(['Empty drums, rinsed and waiting: RETURN TO GARAGE. Each one has a chalk tally: how many times it has gone to Warehouse B and back. The record is 31.', 'The empty drums, roped off and tagged. Drum 31 has been given a little gold star by Officer Reyes. "For service," she says.', 'Nothing here now. Drum 31 went to the police museum. It is the only drum in a museum anywhere.']), { w: 3, h: 2 });
    P(m, 'crate', 11, 21, { color: '#e8e0c8' }); P(m, 'crate', 12, 21, { color: '#e8e0c8' }); P(m, 'crate', 11, 20, { color: '#e8e0c8', when: s => !SEALED(s) });
    m.check(11, 20, ex(['Crates: PAPER HATS — 10,000 — FOLDED. One crate is open. A hat on top has been folded into a little boat instead. Somebody in here still has a soul.', 'The paper hat crates. Someone has folded a hundred of them into little boats and lined them up along the floor. A fleet. A protest.', 'One crate left, labelled BOATS. Kyle\'s idea. The police let him keep it.']), { w: 2, h: 2 });
    P(m, 'hose', 22, 21, { color: '#e8822a' });
    m.check(22, 21, ex(['A hose reel for washing the drums. It is coiled very neatly, by someone who has coiled it a thousand times and will never stop.', 'The hose reel, uncoiled and tangled for the first time in its life. It looks thrilled.', 'The hose reel, recoiled. Wendell. Of course Wendell.']));
    m.light(16, 19, 44, '#fff4d8');

    // ---------------------------------------------------- the batch log (south-west)
    P(m, 'desk', 4, 18, { color: '#7a5a3a' });
    P(m, 'chair', 4, 17, { color: '#3a3a4a' });
    m.check(3, 18, batchLog, { w: 3 });
    left(m, 'filing_cabinet', 1, 17);
    left(m, 'filing_cabinet', 1, 19);
    m.check(1, 17, ex(['Filing cabinets: MANIFESTS, 2 A.M. RUNS. Every manifest is identical. Every destination is Warehouse B. Every one is initialled "D."', 'MANIFESTS, roped together with police tape and tagged: "FOR GRUMBLE. HE WILL WANT TO READ THESE IN THE BATH."', 'Empty filing cabinets, EXHIBIT Z. Grumble ran out of letters. He is on EXHIBIT AA next.']), { h: 3 });
    P(m, 'noticeboard', 8, 16);
    m.check(7, 16, ex(['A shift rota: "2 A.M. DRUM RUN — LONNIE. LIFT — BERT. GARAGE DOOR — LONNIE. DOG — DO NOT WAKE." The dog part is in red.', 'The shift rota, every name crossed out. At the bottom, in a new hand: "SHIFT: NONE. GO HOME. — GRUMBLE."', 'A bare corkboard with one drawing pinned to it: a crayon basset hound. Signed: MEATLOAF (WITH HELP).']), { w: 3 });
    P(m, 'trashcan', 1, 22, { color: '#5a5a6a' });
    m.present(9, 22, 'energy', 'lab.p.vats');

    // ---------------------------------------------------- quality control (south-east)
    left(m, 'counter', 23, 17, { w: 3, color: '#9a9aae', top: '#d8dce8' });
    m.check(23, 17, ex(['A sink. A sign: WASH HANDS. DO NOT LICK HANDS. DO NOT LICK SINK. The sign has clearly been added to over time.', 'The sink, scrubbed. The sign now says WASH HANDS. That\'s it. They took the rest down. They felt they\'d made their point.', 'The sink, so clean it squeaks when you look at it. Wendell.']), { w: 3 });
    P(m, 'labmachine', 28, 17, { seed: 5 });
    P(m, 'labmachine', 30, 17, { seed: 2 });
    m.check(27, 17, ex(['THE TASTE-O-METER. You put a chip on a little tray and it prints out what you think about it. It always prints "GREAT."', 'The Taste-O-Meter, given an honest chip from the shop. It thought for a long time and printed: "OK."', 'The Taste-O-Meter, unplugged. Its last printout is taped to the side: "I FEEL FREE."']), { w: 2 });
    m.check(29, 17, ex(['A centrifuge, spinning a little tube of orange. A label: K-7 (CONCENTRATE). Every time it spins, the room gets slightly friendlier.', 'The centrifuge, stopped. The orange tube has settled into two layers: orange, and more orange.', 'The centrifuge, stopped for good. A label: EXHIBIT AB. Nobody is sure what is spinning in it. Nobody is going to find out.']), { w: 2 });
    P(m, 'fridge', 32, 17);
    m.check(32, 17, ex(['SAMPLE COLD STORAGE. Inside: one hundred tiny jars of orange powder, and one sandwich, labelled GUS. The sandwich has been there longer than the powder.', 'Cold storage, sealed with police tape. Gus has asked for his sandwich back. The answer was no.', 'Cold storage, empty, door open, clean. The sandwich was the last to go. Gus was there. He said a few words.']));
    P(m, 'bucket', 26, 21, { kind: 'mop' });
    m.check(26, 21, function* (g) {
      yield g.say(null, by(g, ['A mop in a bucket of orange water. The handle has a sticker: KORVAC TEST KITCHEN — JANITORIAL.', 'A mop in a bucket. The water has been changed to plain water. The mop seems lighter somehow.', 'Wendell\'s mop. Clean water, clean mop, clean conscience.']));
      if (ls(g) === 0) yield* aside(g, 'pip', "...No. No, it can't be. All mops look like that. Don't look at me. I'm fine.");
    });
    P(m, 'trashcan', 32, 22, { color: '#e8582a' });

    // ---------------------------------------------------- people
    m.npc('vol_gladys', 9, 7, { look: L.gladys, dir: 'left', when: PRE, talk: gladys });
    m.npc('gladys_awake', 9, 7, { look: L.gladysAwake, dir: 'down', when: BUSTED, talk: gladys });
    m.npc('tech_hal', 23, 7, { look: L.hal, dir: 'up', when: PRE, talk: hal });
    m.npc('tech_bert', 7, 18, { look: L.bert, dir: 'left', when: s => !SEALED(s), talk: function* (g) {
      if (ls(g) === 0) return yield* bert(g);
      yield g.say('Bert (Logistics)', ["I counted the drums for the officer. Forty. Then I counted them again, for fun.", "Turns out I like counting when nobody's going to drive it away at two in the morning."]);
    } });
    m.npc('lonnie', 29, 9, { look: L.lonnie, dir: 'left', when: s => !SEALED(s), talk: lonnie });
    m.npc('tech_gus', 28, 19, { look: L.gus, dir: 'up', when: PRE, talk: gus });
    m.npc('cop_reyes', 17, 8, { look: L.reyes, dir: 'down', when: BUSTED, talk: reyes });
    m.npc('wendell', 14, 13, { look: L.wendell, dir: 'down', when: SEALED, talk: wendell });
    m.npc('raccoon_auditor', 3, 12, { enemyArt: 'raccoon', dir: 'right', when: SEALED, talk: raccoon });
    P(m, 'bucket', 15, 14, { kind: 'mop', when: SEALED });
    // police line (sealed)
    tape(m, 8, 7); tape(m, 24, 7); tape(m, 13, 9);
    sticker(m, 6, 13); sticker(m, 20, 15);
    m.check(6, 13, ex([null, null, 'An EXHIBIT sticker stuck to the floor, next to a smaller sticker in Kyle\'s handwriting: "EXHIBIT: MY FIRST JOB."']), { when: SEALED });

    // ---------------------------------------------------- foes
    for (const [id, x, y] of [['lab_tech', 12, 13], ['taste_tester', 20, 13], ['lab_tech', 9, 20], ['taste_tester', 24, 13]]) {
      m.enemy(id, x, y, { wander: 2, encounter: 'korvac_vats', when: RUNNING });
    }
    m.light(16, 14, 70, '#ffe0b0');
    m.light(4, 18, 40, '#fff4d8');
    m.light(28, 18, 40, '#fff4d8');
  },
});

defineMap('suburb_korvac_office', {
  name: "Test Kitchen — Dr. Brine's Office", area: 'korvac_test_kitchen', bannerText: 'The Test Kitchen',
  w: 20, h: 14, music: 'comedy', bg: 'office', ground: T.CARPET,
  build(m) {
    room(m, 20, 14, T.CARPET, { wall: 'wood', exitX: 10 });
    exitDoor(m, 10, 14, 'suburb_korvac_vats', 'fromOffice', 'fromVats');
    m.start(10, 12, 'up');
    rug(m, 5, 8, 10, 4, '#7a2a2a');

    // ---------------------------------------------------- back wall
    P(m, 'bookshelf', 2, 2, { seed: 5 });
    P(m, 'bookshelf', 4, 2, { seed: 9 });
    m.check(1, 2, exP([
      'Books: "THE FLAVOR OF YES" by Dr. L. Brine. "THE FLAVOR OF YES: SECOND HELPINGS" by Dr. L. Brine. "SALT: A LOVE STORY" by Dr. L. Brine. A copy of "HOW TO WIN FRIENDS," heavily annotated.',
      'The books, knocked about. The annotated "HOW TO WIN FRIENDS" lies open at a page where Brine has written "OR: SEASON THEM."',
      'Empty shelves. EXHIBIT BB. The police took the books. The police are reading them on breaks. The police are horrified.',
    ]), { w: 4 });
    P(m, 'noticeboard', 8, 2);
    m.check(7, 2, ex([
      ['A chalkboard covered in formulas. In the middle, boxed: SALT + VINEGAR + "K" = YES.', 'Under that, in smaller chalk: "What is K?" Under that: "Don\'t worry about K." Under that: "K is fine."'],
      'The chalkboard, smudged. Somebody has added: "K = KIDNAPPING YOUR OPINIONS." The handwriting is very angry and very small. Hazel.',
      'A blank chalkboard, wiped clean. Just a faint ghost of "K is fine." It was not fine.',
    ]), { w: 3 });
    P(m, 'sign', 11, 2, { color: '#d8b84a', face: '#f6ead2' });
    m.check(11, 2, ex(['A plaque: KORVAC EMPLOYEE OF THE MONTH — DR. L. BRINE. There are fourteen of them. The other employees never got a month.', 'The plaques have been turned to face the wall. Kyle did it. He feels great about it.', 'A pale rectangle where fourteen plaques hung. EXHIBIT CC through EXHIBIT CC-14.']));
    P(m, 'sign', 13, 2, { color: '#6a4a2a', face: '#e8e0f0' });
    m.check(13, 2, exP([
      ['A framed photo: Dr. Brine shaking hands with a man in a very good suit. The man\'s head is just out of the frame. Only his cufflinks show. They are shaped like a little D.'],
      'The framed photo, on the floor, glass cracked right across the cufflinks.',
      'The photo is gone to evidence. The nail it hung on has an EXHIBIT sticker. Grumble is nothing if not thorough.',
    ]));
    P(m, 'labmachine', 16, 2, { seed: 13 });
    m.check(15, 2, exP(['A flavor spectrometer. It reads a sample and says how agreeable it is on a scale from 1 to YES. It is currently reading "YES!!"', 'The spectrometer, reading the orange cloud still hanging in the air: "YES?" It has started to doubt.', 'The spectrometer, switched off. A sticky note on the screen: "NO." Just that. Satisfying.']), { w: 2 });
    P(m, 'fridge', 18, 2);
    m.check(18, 2, ex(['A mini fridge: CONTROL GROUP. Inside: plain Korvac Krisps, bought from a shop, with the receipt taped on. Dr. Brine never eats the free ones.', 'The control-group fridge. One shop-bought bag, a receipt, and a sticky note in Grumble\'s writing: "INTERESTING."', 'An empty fridge. The receipt went to evidence. It turns out it was the most important receipt in Bellwether.']));

    // ---------------------------------------------------- the tasting table, the test hob, the chaise
    P(m, 'table', 9, 5, { cloth: '#f4f4f0' });
    m.check(8, 5, exP([
      ['A small tasting table laid like a fancy dinner: twelve tiny spoons, each with a tiny label. YES. YES. YES (CRUNCHY). YES (SALT). YES (FINAL).'],
      'The tasting table, overturned. Twelve tiny spoons on the carpet, all pointing at the door, like they want to leave too.',
      'The tasting table, EXHIBIT DD. The twelve spoons are in twelve tiny evidence bags. Somebody did that by hand. Somebody had a long night.',
    ]), { w: 3 });
    P(m, 'stove', 2, 4);
    m.check(2, 4, ex(['A test hob with one small pot. A label: "SOUP, BUT AGREEABLE (DRAFT 9)." It smells like nothing in particular, very strongly.', 'The test hob, off. The pot of agreeable soup has gone cold and has formed a skin. The skin looks like it has opinions now.', 'A cold hob. A note: "SOUP TAKEN INTO EVIDENCE. IT WAS NOT GOOD SOUP."']));
    P(m, 'sofa', 14, 12, { color: '#5a2a2a' });
    m.check(13, 12, ex(['A red leather chaise. A brass plate on the arm: "FOR THINKING ABOUT FLAVOR." There is a dent shaped exactly like a man who has never once been argued with.', 'The chaise. The dent is slowly filling back in. Leather has a memory. It is choosing to forget.', 'The chaise, EXHIBIT EE. Officer Dunn sat on it for one minute, "to check." He has been thinking about flavor ever since.']), { w: 3 });

    // ---------------------------------------------------- desk, monitors, cabinet
    P(m, 'desk', 5, 6, { color: '#5a2a1a' });
    P(m, 'chair', 5, 5, { color: '#3a1a1a' });
    m.check(4, 6, brineDesk, { w: 3 });
    P(m, 'tv', 2, 7);
    m.check(2, 7, ex(['A security monitor: the Tasting Room. Volunteer Marv is nodding at a wall. The wall has not said anything.', 'The security monitor: the Tasting Room, where a police officer is gently taking a paper hat off Marv. Marv is weeping with relief.', 'The monitor is off. Taped to it: a photo of Marv, hatless, at the park. He is feeding a duck. He looks fantastic.']));
    left(m, 'filing_cabinet', 1, 10);
    m.check(1, 10, ex(['A locked cabinet: RECIPES — PROPRIETARY. The lock is shaped like a chip. Somebody has tried to open it with a chip. The chip broke.', 'The recipe cabinet, forced open. Empty except for one card: "K-7. You know what it is. — L.B."', 'Gone to evidence. A square of clean carpet where it stood, the shape of a secret.']), { h: 2 });

    // ---------------------------------------------------- the seasoning tumbler and the jars
    P(m, ['seasoning_tumbler', 'cementmixer'], 14, 7, { color: '#c8ccd8', burst: false, when: RUNNING });
    P(m, ['seasoning_tumbler', 'cementmixer'], 14, 7, { color: '#c8ccd8', burst: true, when: s => !RUNNING(s) });
    m.solid(13, 7, 3, 1);
    m.check(13, 7, tumbler, { w: 3 });
    for (const [x, y, k] of [[11, 8, 1], [13, 8, 2], [15, 8, 3], [12, 9, 4], [16, 9, 5], [17, 6, 6]]) P(m, 'leaves', x, y, { color: '#f0902a', seed: k, solid: false, when: AFTER });
    left(m, 'shelf', 16, 10, { w: 2, color: '#a87a5a' });
    m.check(16, 10, jarShelf, { w: 2 });
    P(m, 'bucket', 16, 7, { kind: 'mop' });
    m.check(16, 7, function* (g) {
      yield g.say(null, byP(g, ['A mop, leaning on the tumbler. A sticker on the handle: KORVAC TEST KITCHEN — JANITORIAL.', 'THE mop. Pip is not looking at it. Pip is very carefully not looking at it.', 'The mop, gone to evidence, which means somewhere in Bellwether there is a mop in a little bag, with a number.']));
      if (ps(g) === 0) yield* aside(g, 'pip', 'Something about that mop. Something familiar. ...Something about its HANDLE.');
      else if (ps(g) === 1) yield* aside(g, 'pip', "We're not talking about it. We had a thing. It's over. I've moved on. ...Has it moved on? Don't tell me.");
    });
    P(m, 'plant', 1, 12, { seed: 2 });
    P(m, 'plant', 18, 12, { seed: 6 });
    m.check(18, 12, ex(['A potted fern, pale and limp. A note: "FERN — EXPOSED TO K-7 SINCE MARCH." It is leaning towards whoever is talking.', 'The fern, standing a little straighter. It is still leaning towards whoever is talking, but now it is choosing to.', 'The fern, thriving. Kyle waters it on Saturdays. It leans towards Kyle. Kyle leans back.']));
    P(m, 'trashcan', 3, 12, { color: '#5a2a1a' });
    m.check(3, 12, ex(['A wastepaper basket: crumpled drafts of a letter. "Dear D., Batch 41 is my masterpiece." "Dear D., Please." "Dear D., Am I appreciated."', 'The drafts, smoothed flat by a police officer who wanted to see if any were finished. None were.', 'Empty. Even the drafts are evidence. Somewhere, a detective is reading "Am I appreciated" and sighing.']));

    // ---------------------------------------------------- Dr. Brine
    m.npc('brine', 12, 7, { look: 'brine', dir: 'right', when: RUNNING, talk: brineBoss });
    m.npc('brine_dusted', 12, 7, { look: BRINE_DUSTED, dir: 'down', when: CAUGHT, talk: brineAfter });
    m.trigger(4, 9, 13, 2, brineBoss, { when: RUNNING });
    m.npc('office_mouse', 8, 12, { critter: 'mouse', wander: 1, when: s => !RUNNING(s), talk: function* (g) {
      const t = byP(g, [null,
        "Squeak! (Orange snow! In an office! I'm going to tell my grandchildren, and they're going to agree with me, because it really happened.)",
        "Squeak. (I'm the office mouse now. It's a big office. I've put a crumb on every chair. It's called delegating.)",
      ]);
      if (t) yield g.say('Office Mouse', t);
    } });
    m.npc('cop_photo', 9, 10, { look: L.dunn, dir: 'right', when: BUSTED, talk: function* (g) {
      yield g.say('Officer Dunn', ["Photographing the scene. Tumbler: burst. Powder: everywhere. Suspect: agreeable.", "I asked him to say cheese. He said 'Sounds good.' That's going to be the mugshot."]);
    } });
    tape(m, 14, 9); sticker(m, 6, 9);
    m.check(6, 9, ex([null, null, 'An EXHIBIT sticker on the rug, marking the spot where Dr. Brine stood when he said "Sounds good." The most important two words ever said on a rug.']), { when: SEALED });
  },
});
