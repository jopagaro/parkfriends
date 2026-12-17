// Bellwether Park — story beats: Prologue (Bev, first fight, first snack), Chapter 1 "The Lost Acorn",
// Chapter 3 "Long Live The Goose". Imported by park.js; exports build(m), onEnter(g), southGateBlocked(g).
import { T } from '../art/terrain.js';
import { P, ART, stage, ch3Active, pick, talk, chime } from './park_common.js';
import { LOOK } from './park_common.js';

const F = n => s => !!s.flag(n);
// player tile, clamped well inside the 100x72 park so scripted walks never leave the map
const tileOf = a => [Math.min(94, Math.max(6, Math.floor((a?.x || 0) / 16))), Math.min(66, Math.max(4, Math.floor((a?.y || 0) / 16)))];

// ============================================================ PROLOGUE: Ranger Bev, the tutorial pigeon
function* bevMeeting(g) {
  yield g.say(null, '*tap tap tap*  Ranger Bev is nailing a notice to the board with the side of a flashlight.');
  yield g.say('Ranger Bev', '...and... there. OFFICIAL NOTICE.');
  yield g.face('bev', 'down');
  yield g.emote('bev', '!');
  yield g.say('Ranger Bev', ["Oh! Shelly. Morning. You're up early.", "You're always up early. You're always up. Do turtles sleep? Don't tell me. I like the mystery."]);
  yield g.say('Shelly', 'Quack is gone.');
  yield g.say('Ranger Bev', "Gone gone? Or 'at the other pond' gone?");
  yield g.say('Shelly', 'There is no other pond.');
  yield g.say('Ranger Bev', ["...Right. Okay.", "(She writes on her hand.) 'Duck. Missing. Very missed.' There. It's official."]);
  yield g.say('Ranger Bev', ["Look, something's off with the park this week. The ground's humming. Green Shire's sprinklers have started writing tickets.",
    "And this morning a goose walked right past my station wearing a SASH.", "Hence the notice."]);
  yield g.say(null, '"OFFICIAL NOTICE: Geese are not permitted to wear clothing. This includes sashes. This includes hats. This includes \'just the one little hat.\' — Bev"');
  yield g.say('Ranger Bev', ["Here. Ranger issue."]);
  yield g.give('crumbs', 3);
  yield g.say('Ranger Bev', "And these. For emergencies. Or Tuesdays.");
  yield g.give('cookie', 2);
  yield g.say('Ranger Bev', ["Critters 'round here are wound up lately. If one gets in your face: be firm, be kind.",
    "When it's tuckered out, give it a snack from your Goods. Sometimes a critter just wants a friend. Sometimes it wants a cracker. Usually both. Friends go in your Friend Book.",
    "Friend Book's in your menu. (C.) I handed one out to everybody in 2009. You're the only one who kept it."]);
  yield g.say('Shelly', 'I keep things.');
  yield g.say('Ranger Bev', ["Also: benches. Sit on one and you feel better. I don't know why.",
    "I asked the city. They said 'the bench remembers you.' I said what does that mean. They hung up.",
    "And call your mother. Payphone by the fountain. She writes down everything you tell her. She rang here twice last week to ask if you're eating."]);
  yield g.wait(0.4);
  yield g.emote('bev', '💢');
  yield g.say('Ranger Bev', ["...Speaking of things that are alive.", "There is a pigeon. On my notice. AGAIN."]);
  yield g.say('Pigeon', 'Coo.');
  yield g.say('Ranger Bev', ["Shelly, would you mind? I'm not allowed to shoo them anymore.", "Union rules. Not my union. Theirs. I don't ask."]);
  yield g.toast('Battles: Bash to scuffle. Skills hit harder (they cost PP). When a critter is worn out, use Goods > a snack (like Bread Crumbs) to befriend it.');
  const hadPigeon = !!g.state.pals?.pigeon;
  const r = yield g.battle('park_tutorial', { canRun: true, canLose: true });
  const befriended = !hadPigeon && !!g.state.pals?.pigeon;
  if (r === 'lose') { g.heal(); yield g.say('Ranger Bev', "Whoa, whoa. You okay? Here — sit. ...That pigeon wins a lot, honestly. Let's call that a draw."); }
  g.set('park.firstFight');
  if (r === 'run') yield g.say('Ranger Bev', "Running's fine too. Honestly a solid strategy. I've been running from a budget meeting since 2014. They still email."); 
  else if (befriended) yield g.say('Ranger Bev', ["You made FRIENDS with it? The notice pigeon? He's never let me within ten feet.",
    "Check your Friend Book. He's in there now. Looking smug about it."]);
  else yield g.say('Ranger Bev', ["Nicely done. It's not hurt — it just got bored of us. That's how most of these go.",
    "Next one that's worn out, try those crumbs on it. You'd be surprised who wants to be friends."]);
  // the Bellwether Heights deal: Thorne's closure notices (park_deal.js) are already up next to Bev's board
  yield g.face('bev', 'right');
  yield g.say('Ranger Bev', ["...And those. The red-and-white ones. PARK CLOSED FOR SAFETY REVIEW.", "Not mine. They were up when I got in. Laminated."]);
  yield g.say('Shelly', 'Is the park closing?');
  yield g.say('Ranger Bev', ["Not that I've heard. And I'd hear. I'm the one who'd have to put out the cones.",
    "They're signed by the Chief. Chief Ranger Thorne. My boss.",
    "Twenty-two years, I've never heard of a safety review. The Chief hasn't looked at the actual park in years. He does it from the office."]);
  yield g.face('bev', 'down');
  yield g.say('Ranger Bev', ["Oh — and there's a squirrel at the fountain who's been holding a press conference since five a.m.",
    "Nobody's attending. She seems like she's having a day. Might want to check on her.",
    "I'll be inside if you need me. Gift counter's open. Don't ask about the moose."]);
  g.set('park.metBev');
  yield g.objective('Check on the squirrel shouting at the fountain plaza (east of the main path).');
}

const NOTICES = {
  0: ['"NOTICE: Geese are not permitted to wear clothing. This includes sashes. — Bev"', '"MISSING: One (1) duck. White, blue wingtips. Says good morning. If found, tell Shelly. Slowly."', '"LOST: Acorn. Answers to Steven. Does not answer. Is an acorn." (In very urgent handwriting.)'],
  1: ['"NOTICE: Geese are not permitted to wear clothing. This includes sashes. — Bev"', '"FOUND: Steven. Thank you to the turtle. — H." (Drawn with a little heart. And a little acorn. And a little turtle. And a slightly bigger acorn.)', '"NOTICE FROM GREEN SHIRE HOA: The park\'s trees are \'visually non-compliant.\'" (Someone has written underneath: "THEY\'RE TREES. — Bev")'],
  2: ['"NOTICE: This includes CROWNS. And sashes. Gerald." — Bev', '"ROYAL DECREE: While The Ground Is Upset, Nobody Leaves. By Order of His Feathered Majesty." (It is nailed over Bev\'s notice. Bev has nailed a new notice over it. A goose has nailed a new decree over that.)', '"PICNIC NOTICE: Please do not bring bread into the park until further notice. — Bev and also, reluctantly, the Crown"'],
  3: ['"NOTICE: Gerald may keep the sash. (Under protest.) — Bev"', '"SOUTH GATE: OPEN. Try not to make it weird. — Bev"', '"HAVE YOU SEEN THIS HAMSTER? Answers to Pip. Last seen running a business. — Room 4B"'],
  4: ['"NOTICE: Gerald may keep the sash. (Under protest.) — Bev"', '"CITY NOTICE: The park requires a permit to \'continue existing.\' Form pending." (Bev has drawn a very small, very angry face next to it.)', '"ROOFTOP FLOCK LOCAL 212: General meeting Thursday. Bring bread. Not for us. For morale."'],
  5: ['"STILL MISSING: One (1) duck. White, blue wingtips. Last seen flying south. — Bev" (The letters get bigger every day.)', '"LUMEN DEVELOPMENT CORP cordially invites you to the Groundbreaking of BELLWETHER HEIGHTS, tomorrow, during the Parade." (Someone has drawn a mustache on the architect\'s rendering. The rendering has no trees.)'],
  6: ['"FOUND: ONE DUCK!!! ALIVE!!! — Bev" (She used the sheet of big letters she\'s been saving.)', '"NOTICE: If you see a man in a nice suit measuring the Old Oak with a tape measure, please stand next to him and sigh. — Bev"'],
  7: ['"NOTICE: The ground has stopped humming. Please do not panic. — Bev" (Underneath, smaller: "I am panicking a little.")'],
  8: ['"NOTICE: Thank you for a nice parade. This is not a rule. — Bev"', '"NOTICE: Geese are not permitted to wear clothing. (Except Gerald. Just Gerald. I gave up. — Bev)"', '"FOUND: Everyone. — Bev"', '"PARK OPEN. NO REVIEW PENDING. — Acting Chief Bev" (She wrote "Acting Chief" very small and "Bev" very big.)'],
};
function* noticeboard(g) {
  const list = pick(g.state, NOTICES) || NOTICES[0];
  yield g.say(null, 'Ranger Bev\'s noticeboard. A few notices are pinned up:');
  for (const n of list) yield g.say(null, n);
}

// gentle story-boss loss: everyone sits down, heals up, and the fight stays re-armed (talk to the boss again)
function* regroup(g, who, taunt) {
  yield g.say(who, taunt);
  yield g.fade('out', 0.4);
  g.heal();
  yield g.fade('in', 0.4);
  yield g.say(null, 'The party sat down on the nearest bench for a while and ate some feelings. (HP and PP restored.)');
  if (g.inParty('hazel')) yield g.say('Hazel', "Strategic retreat! Eighty percent of being a squirrel! Snack, bench, and this time we use our SKILLS. Shell Slam! Acorn! They hit WAY harder. Then we go back in there.");
}

// ============================================================ CHAPTER 1: The Lost Acorn
function* hazelBriefing(g) {
  g.set('ch1.started'); g.set('prologue.done');
  if (!g.flag('park.metBev')) g.set('park.metBev');
  yield g.chapter(1, 'The Lost Acorn');
  yield g.camera(66, 27, { speed: 140 });
  yield g.say('Hazel', ["—so to SUMMARIZE.", "At oh-four-hundred hours, Steven was secured in the primary stash.",
    "At oh-four-TWELVE hours, the Pigeon Crew conducted a raid. A RAID. On a STASH.",
    "Steven is now being held by the trash cans past the picnic tables, where the Crew 'posts up' like they pay rent.",
    "They do NOT pay rent."]);
  yield g.wait(0.6);
  yield g.say('Hazel', ['Questions?', '...', 'No questions. Great. Great briefing, everybody.']);
  yield g.emote('hazel', '!');
  yield g.face('hazel', 'left');
  yield g.say('Hazel', '...How long have you been standing there.');
  yield g.say('Shelly', "Since 'to summarize.'");
  yield g.say('Hazel', ["Okay. Okay okay okay. You're a turtle. Turtles are sturdy. A turtle is basically a backpack with a person in it.",
    "I need sturdy. I need someone who can walk up to a pigeon and not blink."]);
  yield g.say('Shelly', 'I blink slowly.');
  yield g.say('Hazel', ["PERFECT.", "I'm Hazel. Steven is my reserve acorn. You're going to think this is weird: I name my acorns.",
    "There's Doris. Big Tom. Little Tom. Pastor Mike. The Twins. ...And Steven.",
    "Steven is the reserve. Steven is for emergencies. Steven is for WINTER.", "They took Steven."]);
  const r = yield g.ask('Shelly', '(Help Hazel?)', ['I will help.', 'I am looking for a duck.']);
  if (r === 0) {
    yield g.say('Hazel', 'YES. Excellent. Mutual aid. I love mutual aid.');
    yield g.say('Shelly', 'I am also looking for a duck.');
    yield g.say('Hazel', "Then we'll find your duck too! Squirrels see everything. We're up high. It's basically our whole thing.");
  } else {
    yield g.say('Hazel', ["A duck? The white one? Blue wingtips? Says good morning to literally everything, including a trash can once?",
      "...Help me get Steven back and I'll help you find her. Squirrels see everything. We're up high."]);
    yield g.say('Shelly', '...Okay.');
  }
  yield g.say('Hazel', ["Trash cans. South-east of the picnic tables. Go! I'm right behind you.", "I'm doing one lap first. For morale."]);
  yield g.cameraFollow();
  yield g.objective('Get Steven back from the Pigeon Crew (trash cans past the picnic tables, south of the fountain).');
}

function* hazelTalk(g) {
  if (!g.flag('park.metBev') && !g.flag('prologue.done')) {
    yield g.say('Hazel', ["—and ANOTHER thing—", "Not now! I'm mid-briefing! There's a whole agenda!"]);
    return;
  }
  if (!g.flag('ch1.started')) { yield* hazelBriefing(g); return; }
  yield g.say('Hazel', g.random([
    ["Trash cans! South-east of the picnic tables! Go go go!", "I'm right behind you. Spiritually. Physically in a minute."],
    ["Steven is about yay big. Brown. Has a little hat. All acorns have a little hat, but his is SPECIAL. It's slightly crooked. Like he's about to tell you something."],
    ["I'm doing a lap for morale. It's a morale lap. Laps are how squirrels think."],
  ]));
}

function* crewTurf(g) {
  // Hazel runs in and joins, then the Crew Chief confrontation + boss
  yield g.camera(66, 53, { speed: 140 });
  yield g.say('Pigeon Crew Chief', ["Well, well. Look what waddled in."]);
  yield g.say('Shelly', ['I do not waddle.', '...', 'I do waddle a little.']);
  yield g.say('Pigeon Crew Chief', "You lost, shell? This is a private can.");
  const p = g.player();
  if (p) {
    const [tx, ty] = tileOf(p);
    const h = g.npc('hazel');
    h.setPos(tx - 5, ty); h.show();
    yield g.walk('hazel', [[tx - 1, ty]], { speed: 140 });
    yield g.face('hazel', 'right');
  }
  yield g.say('Hazel', ["STOP RIGHT THERE.", "...Hi. Sorry. I did the lap. It took longer than planned. There was a dog."]);
  yield g.say('Hazel', ["I'm coming with you. Not 'joining.' ACCOMPANYING. Strictly acorn-related."]);
  yield g.say('Hazel', "(whispering) Also: that Chief is big. If this goes badly, we sit on a bench, eat a snack, and come back. Squirrels retreat ALL the time. It's like eighty percent of being a squirrel.");
  g.set('park.hazelJoined');
  yield g.join('hazel', 3);
  yield* crewConfront(g);
}
function* crewConfront(g) {
  if (g.flag('park.crewFought')) { yield g.cameraFollow(); yield* crewBattle(g); return; }
  yield g.say('Hazel', 'Hand. Over. Steven.');
  yield g.say('Pigeon Crew Chief', ["Steven? Never heard of 'im.", "(He shifts. There is clearly an acorn under him.)", "...Oh, this acorn I'm sittin' on? Finders keepers. Crew rules."]);
  yield g.say('Hazel', "Crew rules aren't REAL rules!");
  yield g.say('Pigeon Crew Chief', ["They're real to the Crew.", "Look. Nothin' personal. Everybody's jumpy lately. The ground's makin' a noise. A fella's gotta sit on somethin'."]);
  yield g.say('Shelly', 'You can sit on something else.');
  yield g.say('Pigeon Crew Chief', "...I don't like your tone, turtle. BOYS!");
  g.set('park.crewFought');
  yield g.cameraFollow();
  yield* crewBattle(g);
}
function* crewBattle(g) {
  const r = yield g.battle('crewchief', { canLose: true });
  if (r !== 'win') { yield* regroup(g, 'Pigeon Crew Chief', "Heh. Take a breather, shell. We ain't goin' nowhere. We're sittin'."); return; }
  g.set('park.crewBeaten');
  yield g.say('Pigeon Crew Chief', ["Alright, alright! Take the acorn. It was never about the acorn."]);
  yield g.say('Hazel', 'Then what was it ABOUT?!');
  yield g.say('Pigeon Crew Chief', ["...I dunno. Holdin' somethin'. Everything feels like it's slidin' around lately.", "You hold onto what you can."]);
  yield g.give('steven', 1, { silent: true });
  yield g.say(null, 'Shelly got Steven back!');
  yield g.say('Hazel', ["STEVEN.", "Steven Steven Steven. Are you hurt? You're not hurt. You're an acorn. You're PERFECT."]);
  yield g.wait(0.5);
  yield g.emote('hazel', '?');
  yield g.say('Hazel', ["Wait. Sniff. Sniff sniff.", "That's not pigeon. Something on the wind from the pond smells like... motor oil.",
    "And lavender. Lavender HAND CREAM. The expensive kind with the little pump.",
    "Somebody's been at the pond who doesn't belong to the pond. The reeds by the dock — come on, turtle!"]);
  yield g.objective('Hazel smelled something odd by the reeds next to the dock (north-west, where the creek meets the pond).');
}

function* crewChiefTalk(g) {
  if (!g.flag('ch1.started')) {
    yield g.say('Pigeon Crew Chief', ["Move it along, shell. This is a private trash can.", "(Several pigeons nod in a way that suggests the trash can is, in fact, theirs.)"]);
    return;
  }
  if (!g.flag('park.hazelJoined')) { yield* crewTurf(g); return; }
  yield g.say('Pigeon Crew Chief', "Back for more? Fine. BOYS!");
  yield* crewConfront(g);
}

function* reedsCheck(g) {
  if (g.flag('park.crewBeaten') && !g.flag('ch1.done')) { yield* featherScene(g); return; }
  if (!g.flag('ch1.done')) yield g.say(null, "Reeds. Quack's favorite reeds. Every morning she'd say good morning from right about here. To Shelly. To the reeds. To a trash can, once.");
  else if (stage(g.state) >= 5 && g.inParty('quack')) yield g.say('Quack', "Good morning, reeds! ...Sorry. Habit. They don't mind.");
  else yield g.say(null, "Reeds. Where the feather was. They rustle like they're keeping a secret. They aren't. They told you everything the first time you asked. Reeds would make terrible spies."); 
}
function* featherScene(g) {
  yield g.say('Hazel', ["Here! Right here. Look!"]);
  yield g.say(null, 'Caught in the reeds: a long white feather with a blue tip.');
  yield g.say('Shelly', "...That's Quack's.");
  yield g.say('Hazel', ["(sniff) Motor oil. And lavender hand cream. Definitely the pump kind.", "Who wears lavender hand cream to a POND?"]);
  yield g.say('Shelly', ["The Duck Man.", "Professor Plumb. He comes every morning. He feeds Quack peas. He says ducks shouldn't have bread.", "Quack disagrees."]);
  yield g.wait(0.6);
  yield g.say('Shelly', "...He hasn't come in nine days.");
  yield g.say('Hazel', 'NINE DAYS?! And you\'re only noticing NOW?');
  yield g.say('Shelly', ['I noticed on the first day.', 'I am only now saying it.']);
  yield g.give('feather');
  yield g.say('Hazel', ["Okay. Okay okay okay. Where does the Duck Man live?"]);
  yield g.say('Shelly', ["North. Green Shire. The house with the purple roof.", "It makes noises."]);
  yield g.say('Hazel', ["Then that's where we're going. Steven — buckle up."]);
  yield g.say(null, 'Hazel put Steven in her cheek for safekeeping. It is not clear how she is still talking.');
  g.set('ch1.done');
  yield g.objective('Go north through the park\'s north exit to Green Shire and find Professor Plumb\'s house.');
  yield g.toast('The north exit is open.');
}

// ============================================================ wishing fountain
const WISHES = [
  'Wished: a pony, or a bigger apartment. Either.',
  'Wished: that Doug likes me. — P.',
  'Wished: one normal day. — G.',
  'Wished: for the ducks to come back.',
  'Wished: LUMEN STOCK UP 4%.',
  "Wished: that the fountain stays. It's my favorite one. — V.",
  'Wished: nothing. Just liked the splash.',
  'Wished: that my son calls. He will. He\'s busy. He\'s a dentist.',
  'Wished: to be taller (by Thursday).',
  'Wished: for the humming to stop. It\'s keeping the baby up. The baby is a dog.',
  'Wished: Steven. (A very small coin. Possibly a button.)',
  'Wished: a goose-free life. (Crossed out.) A goose-REDUCED life.',
];
function* fountainCheck(g) {
  if (ch3Active(g.state) && !g.flag('park.geraldBeaten')) {
    yield g.say(null, ['A laminated card is floating in the fountain:', '"THE WISHING FOUNTAIN HAS BEEN NATIONALIZED BY THE CROWN. All wishes are now Royal Wishes. — Gerald"', "The coins are being guarded by a goose who is asleep on top of them. You decide to let him sleep."]);
    return;
  }
  const key = `park.wish.s${stage(g.state)}`;
  const n = g.flag(key) || 0;
  if (n >= 3) {
    yield g.say(null, ["The wishing fountain. You've fished out enough wishes for now.", "Let the rest of them have a chance to come true."]);
    return;
  }
  yield g.say(null, g.random(['The wishing fountain burbles. Shelly reaches in, very slowly, and feels around. The fish do not even bother moving. They know how fast she is.', 'The fountain is full of other people\'s wishes. The park\'s whole economy runs on them, like a tiny, damp central bank.', 'Shelly dips a foot in. It is cold. It is full of money. It is the best feeling in the world and the worst feeling in the world.']));
  const amt = 6 + Math.floor(Math.random() * 10) + stage(g.state) * 4;
  g.coins(amt);
  g.set(key, n + 1);
  yield g.say(null, [`Found ${amt} coins. Stuck to one of them is a little note:`, g.random(WISHES)]);
  if (n === 0) yield* chime(g, 'hazel', "Is this... stealing? It feels like stealing. It feels like a little stealing.");
}

// ============================================================ CHAPTER 3: Long Live The Goose
function* ch3Opener(g) {
  g.set('ch3.started');
  yield g.chapter(3, 'Long Live The Goose');
  yield g.say(null, ['Bellwether Park.', 'Something has changed while you were away.', 'It is the honking.']);
  yield g.shake(0.6, 1);
  const h = g.npc('herald');
  const p = g.player();
  if (p && h.exists) {
    const [tx, ty] = tileOf(p);
    h.setPos(tx, Math.min(ty + 4, 60));
    yield g.walk('herald', [[tx, ty + 2]], { speed: 60 });
    yield g.face('herald', 'up');
  }
  yield g.emote('herald', '!');
  yield g.say('Royal Herald', ["HEAR YE. HEAR YE. HONK.",
    "By Decree of His Feathered Majesty GRAND GOOSE GERALD, Sovereign of the Fountain, Warden of the Bread, First of His Name (there were no other Geralds):",
    "WHILE THE GROUND IS UPSET, NOBODY LEAVES.",
    "The South Gate is SEALED. The Fountain is the ROYAL COURT. Petitioners must bring TRIBUTE.",
    "This concludes the decree. HONK."]);
  yield* chime(g, 'spike', "I've been to the National. I've met actual royalty. I was nearly royalty. That goose is not royalty.");
  yield* chime(g, 'hazel', "Is it bad that I kind of respect it? It's a very good scroll.");
  yield* chime(g, 'pip', "A goose KINGDOM. Okay. Okay okay okay. I have a plan. Step one: we become geese.");
  yield g.say('Shelly', ["Professor Plumb saw Quack fly south.", "...We need that gate."]);
  if (h.exists) yield g.walk('herald', [[(p ? tileOf(p)[0] : 40) + 6, (p ? tileOf(p)[1] : 6) + 2], [60, 12]], { speed: 70 });
  g.set('park.ch3.heraldDone');
  yield g.objective('The geese sealed the South Gate. Petition Grand Goose Gerald at the fountain plaza (the "Royal Court"). Bring tribute.');
}

function* gateGeese(g) {
  if (g.flag('park.geraldBeaten')) return;
  yield g.say('Honk Guard', ["HALT. HONK.", "By order of the Crown, nobody leaves."]);
  yield* chime(g, 'hazel', "We're not leaving leaving. We're going on a... trip.");
  if (g.inParty('hazel')) yield g.say('Honk Guard', 'That is leaving.');
  yield* chime(g, 'spike', 'Who do we talk to about this.');
  yield* chime(g, 'pip', "I could fit under that gate. I fit under most things. It's not a brag. It's a lifestyle.");
  yield g.say('Honk Guard', ["Petitions are heard at the Royal Court. The Fountain.", "Bring tribute. The Sovereign likes the good bread. Not the sad bread. The GOOD bread."]);
  if (!g.flag('park.ch3.gateSeen')) {
    g.set('park.ch3.gateSeen');
    yield g.objective('Seek an audience with Grand Goose Gerald at the fountain plaza.');
  }
}
function* southGateBlocked(g) {
  if (ch3Active(g.state) && g.flag('park.geraldBeaten')) {
    yield g.say(null, "The geese have gone, but the Rootphone in Shelly's bag is buzzing so hard she can't walk straight.");
    yield* chime(g, 'hazel', "The oak first! Gerald said the oak! South-west, past the pond!");
    return;
  }
  if (ch3Active(g.state)) { yield* gateGeese(g); return; }
  yield g.say(null, 'The South Gate is chained shut. A laminated sign says CLOSED FOR ROADWORK — LUMEN DEVELOPMENT CORP.');
  yield g.say(null, 'There is no road here.');
  if (g.flag('ch1.done')) yield* chime(g, 'hazel', "Roadwork. In a PARK. Are they going to BRING a road? Can you just BRING a road?");
}

function* honkGuardTalk(g) {
  if (g.flag('park.ch3.tribute')) return;
  if (g.has('park_baguette')) {
    yield g.say('Honk Guard', ["Tribute?!", "...Is that... (sniff) ...sourdough?", "It's SOURDOUGH."]);
    g.take('park_baguette');
    g.set('park.ch3.tribute');
    yield g.say('Honk Guard', ["The Sovereign will see you now.", "Bow when he looks at you. He will not look at you."]);
    yield g.objective('Approach Grand Goose Gerald on his throne by the fountain.');
    return;
  }
  yield g.say('Honk Guard', ["HALT. The Royal Court is in session.", "Petitioners must present TRIBUTE.", "The good bread. Not the sad bread. The GOOD bread."]);
  if (!g.flag('park.ch3.toldTribute')) {
    g.set('park.ch3.toldTribute');
    yield* chime(g, 'hazel', "Good bread... good bread... the picnic family! The dad always has a baguette sticking out of his bag like a sword!");
    yield g.objective('Find "the good bread" for tribute. (The picnic family by the picnic tables usually has a baguette.)');
  }
}

function* geraldThrone(g) {
  if (!g.flag('park.ch3.tribute')) {
    yield g.say('Grand Goose Gerald', ["(He does not look at you. He looks at you a little. He goes back to not looking at you.)", "The Sovereign is not receiving petitioners who have not been announced by the Guard.", "Also you smell like no bread at all. HONK."]);
    return;
  }
  if (g.flag('park.ch3.geraldFought')) {
    yield g.say('Grand Goose Gerald', ["You return. Less floppy. The baguette has been digested. The Crown is ready.", "ROYAL GUARD!"]);
    yield g.say('Royal Guard', '(crunch) HONK. SOUNDS GOOD AGAIN.');
    yield* geraldBattle(g);
    return;
  }
  yield g.say('Grand Goose Gerald', ["Approach.", "So. You are the ones who have been... walking around. Freely. In MY park."]);
  yield* chime(g, 'hazel', "It's not YOUR park!");
  yield g.say('Grand Goose Gerald', 'I am WEARING A SASH.');
  if (g.inParty('pip')) { yield g.say('Pip', 'Can I have the sash when you\'re done with it?'); yield g.say('Grand Goose Gerald', '...No.'); }
  yield g.say(null, 'Grand Goose Gerald accepts the baguette and eats the entire thing in one motion. It is upsetting to watch.');
  yield* chime(g, 'spike', "I have never seen anything do that. I've seen a Great Dane eat a birthday cake. This was worse.");
  yield g.say('Grand Goose Gerald', ["Now. You wish for the gate to open.", "Denied."]);
  yield g.say('Shelly', 'Why.');
  yield g.wait(0.8);
  yield g.say('Grand Goose Gerald', ["...Can you not feel it? The ground. It hums. It has hummed for nine days. A goose's feet are VERY sensitive.",
    "Something under this park is hurting, turtle. And when a thing is hurting, you protect it.",
    "So: nobody leaves. Nobody comes in. Nothing else gets hurt. That is how protecting works.",
    "I have watched the humans do it. They put up gates. They put on hats."]);
  yield g.say('Shelly', 'That is not how it works.');
  yield* chime(g, 'spike', "Unfortunately, that is exactly how it works. I live in Green Shire.");
  yield g.say('Grand Goose Gerald', ["...", "HONK. Then I shall protect you from YOURSELVES! ROYAL GUARD!"]);
  yield g.say('Royal Guard', '(crunch crunch) HONK. SOUNDS GOOD.');
  g.set('park.ch3.geraldFought');
  yield* geraldBattle(g);
}
function* geraldBattle(g) {
  const r = yield g.battle('gerald', { canLose: true });
  if (r !== 'win') { yield* regroup(g, 'Grand Goose Gerald', 'HONK. The Crown is merciful. Go sit on a bench. Return when you are less... floppy.'); return; }
  g.set('park.geraldBeaten');
  yield g.say(null, 'Grand Goose Gerald sits down on the edge of the fountain. The bottle-cap crown slides over one eye.');
  yield g.say('Grand Goose Gerald', ["...I don't know how to protect anything.", "I only know how to honk at it."]);
  yield g.say('Shelly', 'Honking is a start.');
  yield g.say('Grand Goose Gerald', ["...And my court. My court agrees with everything I say. EVERYTHING. I said 'the moon is bread' and they wrote it down.",
    "They have been eating from the crunchy bags. The free ones, by the benches. Since then they agree with whoever is loudest.", "I am the loudest."]);
  yield* chime(g, 'pip', "Korvac Krisps! Told you. One lick, one hour, one mop. I still think about that mop. It had some really good points.");
  yield g.say('Shelly', ['Somebody is leaving those out.', 'On purpose.']);
  yield* chime(g, 'hazel', "You could just... ask the ground what it wants?");
  yield g.say('Grand Goose Gerald', 'The ground does not TALK, squirrel.');
  yield g.shake(0.8, 1);
  yield g.say(null, 'In Shelly\'s bag, the Rootphone starts buzzing like an angry bee.');
  yield* chime(g, 'spike', "Is that the Rootphone? It's never done that. It's barely done anything.");
  yield g.say('Grand Goose Gerald', ["...You have a device that listens to the ground?", "(He stares at it for a long time.)", "It is louder by the old oak. My feet have been telling me for days. Go.",
    "My guard will stand down from the gate. Listen to the oak first. Then go.", "...I am keeping the sash."]);
  yield* chime(g, 'hazel', 'Nobody asked you to give back the sash.');
  yield g.say('Grand Goose Gerald', 'I was preparing for the conversation.');
  yield g.objective('The Rootphone is going wild. Listen at the Old Oak (south-west, past the pond).');
}
function* geraldAfter(g) {
  yield g.say('Grand Goose Gerald', pick(g.state, {
    3: ["I have abdicated. Mostly. I still accept small tributes. Crackers. Compliments.", "I am keeping the sash."],
    4: ["A pigeon from the union came by to 'organize the geese.' I honked at him. He honked back. We are in negotiations."],
    6: ["The duck lives? HONK. ...I mean. Good. That is good. Tell her the Crown says hello. The former Crown."],
    5: ["A man in a suit asked me to 'step aside for the groundbreaking.' I am a goose. I do not step aside. I step ON."],
    7: ["My feet say the ground has gone quiet. A goose does not like quiet. Quiet is when things are about to happen."],
    8: ["I marched in the parade yesterday. At the front. In the sash. It had been arranged. (It had not been arranged. Nobody stopped me.)"],
  }) || ['HONK.']);
}

function* picnicDad(g) {
  if (ch3Active(g.state) && !g.flag('park.ch3.picnicSaved')) {
    yield g.say('Raymond', ["Don't make any sudden movements.", "They took the potato salad. They took the coleslaw. They took the little flag from my sandwich.", "They're circling back for the BAGUETTE."]);
    yield g.say('Denise', 'Raymond, give them the baguette.');
    yield g.say('Raymond', 'I will NOT give them the baguette. I drove forty minutes for this baguette. There was a LINE.');
    const r = yield g.ask('(Shoo the geese away from the picnic?)', ['Shoo them!', 'Not yet']);
    if (r !== 0) { yield g.say('Raymond', 'Take your time. We\'ll just be here. Under siege. With our baguette.'); return; }
    const b = yield g.battle('park_siege', { canLose: true });
    if (b !== 'win') { yield* regroup(g, 'Raymond', "It's okay! It's okay. We'll hold the line. Come back when you've had a sandwich. Not this sandwich."); return; }
    g.set('park.ch3.picnicSaved');
    yield g.say('Raymond', ["You did it! They're gone! The baguette is SAFE!"]);
    yield g.say('Denise', 'Raymond.');
    yield g.say('Raymond', ["...", "Fine. FINE. Take the baguette. Go. Don't look back.", "...I'm going to look back. I'm going to look back the whole time."]);
    yield g.give('park_baguette');
    yield g.say('Milo', "Dad's crying. He does that at baguettes.");
    yield g.objective('Bring the baguette to the Honk Guard at the fountain plaza\'s west entrance.');
    return;
  }
  if (ch3Active(g.state) && g.has('park_baguette')) { yield g.say('Raymond', 'Take care of that baguette. Hold it like a baby. A long, crusty baby.'); return; }
  yield g.say('Raymond', pick(g.state, {
    0: ["Picnic! On a Wednesday! Why? Because I took a personal day. Because I am a MAN who takes PERSONAL DAYS."],
    1: ["The pigeons used to steal our chips. Now they file a request. In writing. I approved it. The handwriting was beautiful."],
    2: ["The geese are gone? Good. I've been holding this sandwich since Tuesday."],
    3: ["We're back! The geese send a 'royal taster' over now. He tastes everything. ALL of it. He's a big taster."],
    4: ["Brought extra sandwiches for the union pigeons. They have a strict lunch hour, and frankly, I respect that."],
    5: ["The construction downtown is so loud my potato salad has ripples in it. Like in that dinosaur movie."],
    6: ["Lumen sent us a flyer: 'Picnic in the Future!' The future has no grass. They drew it with no grass. Where do you SIT?"],
    7: ["Quiet day. Too quiet. I checked the binder. There's no tab for this."],
    8: ["We made the parade sandwiches. Four hundred of them. I have never been happier. I have also never been this tired. We are eating the leftovers. There are three hundred leftovers."],
  }));
}
function* picnicMom(g) {
  yield g.say('Denise', pick(g.state, {
    0: ["Raymond's been planning this picnic for three weeks. He made a binder. There's a tab for 'wind.'"],
    1: ["Raymond added a tab to the binder for 'pigeons.' It's longer than the tab for 'food.'"],
    2: ["Raymond, give them the baguette. ...He won't give them the baguette."],
    3: ["That was a very good baguette. We're getting over it as a family."],
    6: ["Milo's been drawing the duck you found. In every drawing she's wearing a cape. I didn't tell him that's not real. Is it real?"],
    8: ["Raymond made a binder for the parade. There's a tab for 'joy.' He filled it in yesterday. It's eleven pages. Mostly exclamation points."],
  }));
}
function* picnicKid(g) {
  yield g.say('Milo', pick(g.state, {
    0: ["My dad says don't feed the pigeons. My mom says don't feed the geese. WHO DO I FEED."],
    1: ["Is that squirrel your sidekick or are you HER sidekick? ...She says you're hers. She said it really fast."],
    2: ["A goose knighted me. I'm Sir Milo now. Dad says it doesn't count. The goose says it does."],
    3: ["Sir Milo, Knight of the Fountain, at your service. (Gerald signed my certificate with his foot.)"],
    6: ["You found the duck?! I KNEW it. I drew her with a cape. Did she have a cape?"],
    8: ["Sir Milo marched in the parade! I brought my sword. It was a breadstick. I ate it at the end. A knight has to eat."],
  }));
}

// ---- Great Oak: Rootphone scene (end of Ch3)
function* oakScene(g) {
  if (!g.has('rootphone')) g.give('rootphone', 1);
  yield g.say(null, 'The Rootphone is shaking so hard it buzzes along the ground by itself.');
  yield g.say(null, 'Shelly holds it to the roots of the Old Oak.');
  yield g.wait(1.0);
  yield g.say('The Ground', '...');
  yield g.wait(0.6);
  yield g.shake(0.8, 1);
  yield g.say('The Ground', '...ow.');
  yield* chime(g, 'hazel', "That's the 'ow'! Same 'ow' as at the Professor's! It's LOUDER here!");
  yield g.say('The Ground', ['ow.', '...ow.', '(A much louder ow.)']);
  yield* chime(g, 'spike', "Nine days and still only the one word. I respect the discipline.");
  yield* chime(g, 'pip', "Maybe it's saying 'WOW.' Really quietly. With the W's off. ...No. It's 'ow.'");
  yield g.say('Shelly', ["It has been saying that for nine days.", "Nobody has said anything back."]);
  yield g.say(null, ['Under the word there is something else. A pull, like a current.', 'South. Down. Under the city. Where the trucks go.']);
  yield* chime(g, 'hazel', "Quack went south. The trucks went south. The 'ow' goes south.");
  yield* chime(g, 'spike', "I hate it when clues agree with each other. It means we have to go somewhere.");
  yield g.say('Shelly', '...South.');
  g.set('ch3.done');
  yield g.objective('Go south through the South Gate into Downtown Bellwether.');
  yield g.toast('The South Gate is open.');
}
function* oakAmbient(g) {
  yield g.say(null, pick(g.state, {
    0: ["The Old Oak. Older than the park. Older than the city. Older than Shelly's mother, and she is 140.", "There's a gap between two roots, just about turtle-sized. It feels less like a hole and more like an invitation."],
    2: ["The Old Oak's leaves are trembling. There's no wind.", "A goose has nailed a decree to the trunk: THIS TREE IS NOW A ROYAL TREE. The tree does not appear to have been consulted."],
    3: ["The Old Oak. When you put your foot on the roots you could swear it... leans into it. A little."],
    8: ["The Old Oak. At its foot, right where Shelly held the Rootphone, there's a very small, very green sprout."],
  }));
}

// ============================================================ build (called from park.js inside defineMap build)
export function build(m) {
  const notJoined = s => !s.flag('park.hazelJoined') && !s.flag('ch1.done');
  // ---- prologue: Bev + the tutorial pigeon (on top of her noticeboard)
  m.npc('bev', 46, 16, { look: LOOK.bev, dir: 'up', when: s => !s.flag('park.metBev') && !s.flag('prologue.done'), talk: bevMeeting });
  m.npc('tut_pigeon', 45, 14, { enemyArt: 'pigeon', solid: false, when: s => !s.flag('park.firstFight') && !s.flag('prologue.done'),
    talk: function* (g) { yield g.say('Pigeon', 'Coo.'); yield g.say(null, 'The pigeon is sitting on the official notice like it wrote it, and like it disagrees with it.'); } });
  m.check(44, 15, noticeboard, { w: 2, h: 1 });
  // ---- Hazel at the fountain (until she joins)
  m.npc('hazel', 66, 29, { party: 'hazel', dir: 'down', when: notJoined, talk: hazelTalk });
  m.trigger(57, 16, 19, 17, hazelBriefing, { when: s => (s.flag('park.metBev') || s.flag('prologue.done')) && !s.flag('ch1.started') && !s.flag('ch1.done') });
  // ---- the Pigeon Crew
  const crewUp = s => !s.flag('park.crewBeaten') && !s.flag('ch1.done');
  m.npc('crewchief', 66, 55, { enemyArt: 'crewchief', dir: 'left', when: crewUp, talk: crewChiefTalk });
  for (const [i, x, y] of [[1, 64, 56], [2, 68, 56], [3, 67, 57]])
    m.npc('crew' + i, x, y, { enemyArt: 'pigeon', when: crewUp, talk: function* (g) { yield g.say('Crew Member', g.random(["Coo. (Translation: 'Talk to the Chief. I'm just here for the vibe.')", "We don't talk. The Chief talks. I'm in charge of looking at you sideways.", "Coo coo. (This can is members-only. The membership fee is one (1) french fry.)", "(It puffs up to look bigger. It now looks like a pigeon that has been inflated slightly.)"])); } });
  m.trigger(60, 50, 13, 11, crewTurf, { when: s => s.flag('ch1.started') && !s.flag('park.hazelJoined') && !s.flag('ch1.done') });
  m.enemy('pigeon', 60, 49, { encounter: 'park_pigeons', when: s => s.flag('ch1.started') && crewUp(s), once: 'park.lookout1', wander: 2 });
  m.enemy('pigeon', 72, 52, { encounter: 'park_pigeons', when: s => s.flag('ch1.started') && crewUp(s), once: 'park.lookout2', wander: 2 });
  m.npc('crewchief_after', 66, 55, { enemyArt: 'crewchief', dir: 'left', when: s => !crewUp(s), talk: talk('Pigeon Crew Chief', {
    0: ["Enjoy your acorn. I'm not bitter. I'm sittin' on a bottle cap now. It's fine. It's a worse acorn."],
    1: ["Some of the boys been talkin' to a guy from downtown. Big Sal. Says we oughta 'organize.' I says organize what. He says everything."],
    2: ["The geese tried to make us 'subjects of the Crown.' We're pigeons. We're subjects of the TRASH CAN."],
    3: ["We joined the union. Rooftop Flock Local 212. I got a card. Look at my card. (It's a bottle cap with a staple in it.)"],
    4: ["Big Sal's heard about you. Says if you come up to the roof, come up polite. Big Sal don't SAY stuff like that. I been around Big Sal eleven years."],
    6: ["Heard you found your duck. ...Good. Everybody oughta have somebody sayin' good morning to 'em."],
    7: ["The boys are all sittin' real still today. Even me. Somethin's listenin' under the ground and it don't feel right to make noise."],
    8: ["We flew over the parade in formation. We were bad at it. It was beautiful. One of the boys cried. It was me. I'm the boys."],
  }) });
  // ---- pond: reeds (feather), Quack's spot, Shelly's mailbox
  m.check(30, 11, reedsCheck, { w: 3, h: 3 });
  m.trigger(27, 10, 9, 6, featherScene, { when: s => s.flag('park.crewBeaten') && !s.flag('ch1.done') });
  m.check(25, 14, function* (g) {
    if (g.inParty('quack')) { yield g.say('Quack', ["My spot! I've said good morning from here three thousand, two hundred and eighty-five times.", "...Two hundred and eighty-SIX. Good morning, Shelly."]); return; }
    yield g.say(null, "The end of the dock. Quack's spot. There's a little worn patch in the wood where she stood every morning for nine years.");
    if (stage(g.state) >= 1) yield* chime(g, 'hazel', "We'll find her. Squirrel promise. That's like a pinky promise but faster.");
  }, { w: 2, h: 2 });
  m.check(15, 35, function* (g) {
    yield g.say(null, pick(g.state, {
      0: ["Shelly's mailbox. Inside: a postcard from Mom. It's a picture of a store. On the back: 'Your Uncle Morris says hello. — Mom'"],
      2: ["Shelly's mailbox. Inside: a ROYAL SUMMONS, which is a leaf with a footprint on it."],
      3: ["Shelly's mailbox. A postcard from Mom: 'Saw a goose on the news. Was that you? Not the goose. The other one.'"],
      5: ["Shelly's mailbox. Inside: a flyer. 'BELLWETHER HEIGHTS: Luxury Living Where the Pond Used To Be.' Shelly puts it back in the mailbox. Slowly. Very firmly."],
      8: ["Shelly's mailbox. A postcard from Mom, sent two weeks ago, arriving today: 'I knew you'd do it. — Mom'"],
    }));
  });
  // ---- fountain coins
  m.check(63, 22, fountainCheck, { w: 7, h: 5 });
  // ---- Great Oak
  m.check(9, 46, oakAmbient, { w: 3, h: 1 });
  m.trigger(5, 44, 11, 8, oakScene, { when: s => s.flag('park.geraldBeaten') && !s.flag('ch3.done') });

  // ---- Chapter 3: geese everywhere
  const c3 = s => ch3Active(s);
  m.npc('herald', 40, 8, { enemyArt: ART('goose'), when: s => c3(s) && !s.flag('park.ch3.heraldDone'), talk: function* (g) { yield g.say('Royal Herald', ['HONK. The decree has been read. Go and be decreed at.', '(He unrolls the scroll a little to check. It is a takeout menu. He rolls it back up, fast.)']); } });
  for (const [id, x] of [['gate_goose1', 39], ['gate_goose2', 41]])
    m.npc(id, x, 67, { enemyArt: ART('goose'), dir: 'up', when: s => c3(s) && !s.flag('park.geraldBeaten'), talk: gateGeese });
  m.trigger(35, 64, 11, 2, gateGeese, { when: s => c3(s) && !s.flag('park.ch3.gateSeen') });
  m.npc('bev_gate', 35, 68, { look: LOOK.bev, dir: 'right', when: c3, talk: talk('Ranger Bev', {
    2: function* (g) {
      if (g.flag('park.geraldBeaten')) { yield g.say('Ranger Bev', ["You did it. The geese stood down. Twenty-two years and I've never been so proud of a turtle. Don't tell the other turtles."]); return; }
      yield g.say('Ranger Bev', ["Twenty-two years a ranger. I once saw a raccoon drive a golf cart.", "I have never been checkpointed by a goose.",
        "They want tribute? Try the picnic family. Raymond always overpacks. He brought a baguette to a funeral once."]);
      yield g.say('Ranger Bev', ["And the Chief finally answered my radio call about the geese. He sent a memo.", "'Do nothing. The situation is helping.'", "...Helping WHAT, Chief?"]);
    },
  }) });
  // royal velvet ropes around the fountain court (until Gerald is beaten); the west gap opens with tribute
  const court = s => c3(s) && !s.flag('park.geraldBeaten');
  const rope = { color: '#c8384a', solid: true };
  for (const x of [56, 63, 70]) { P(m, 'fence', x, 15, { ...rope, w: 7, dx: -8, when: court }); P(m, 'fence', x, 33, { ...rope, w: 7, dx: -8, when: court }); }
  P(m, 'fenceV', 56, 22, { ...rope, h: 7, when: court }); P(m, 'fenceV', 56, 32, { ...rope, h: 7, when: court });
  P(m, 'fenceV', 76, 23, { ...rope, h: 8, when: court }); P(m, 'fenceV', 76, 32, { ...rope, h: 9, when: court });
  P(m, 'fenceV', 56, 25, { ...rope, h: 3, color: '#f2c43a', when: s => court(s) && !s.flag('park.ch3.tribute') });
  for (const [id, x, y] of [['honk1', 55, 24], ['honk2', 54, 22]])
    m.npc(id, x, y, { enemyArt: ART('goose'), dir: 'left', when: s => c3(s) && !s.flag('park.ch3.tribute'), talk: honkGuardTalk });
  m.npc('gerald', 66, 29, { enemyArt: ART('gerald', 'goose'), dir: 'down', when: c3, talk: function* (g) {
    if (g.flag('park.geraldBeaten')) { yield g.say('Grand Goose Gerald', ["Go to the oak, turtle. Listen to it. I would, but I am... busy. Being sat."]); return; }
    yield* geraldThrone(g);
  } });
  for (const [id, x] of [['royal1', 64], ['royal2', 68]])
    m.npc(id, x, 29, { enemyArt: ART('goose'), dir: 'down', when: s => c3(s) && !s.flag('park.geraldBeaten'),
      talk: function* (g) { yield g.say('Royal Guard', g.flag('park.ch3.tribute') ? 'Speak to the Sovereign. Directly. He is right there. In the sash. You cannot miss the sash.' : g.random(['HONK. (He is standing very still, in a way he clearly practiced in a puddle.)', 'HONK. Petitioners stand behind the velvet rope. The velvet rope is a jump rope. Do not mention it.', 'The Royal Guard does not speak to commoners. (Pause.) ...What kind of bread do you have, though. Just curious.', '(crunch) HONK. (It is eating Korvac Krisps out of the bag with its whole head. It nods at everything you say. You have not said anything.)'])); } });
  m.npc('gerald_after', 71, 25, { enemyArt: ART('gerald', 'goose'), dir: 'left', when: s => !!s.flag('ch3.done'), talk: geraldAfter });
  // siege geese at the picnic
  for (const [i, x, y] of [[1, 48, 47], [2, 53, 46], [3, 46, 51]])
    m.npc('siege' + i, x, y, { enemyArt: ART('goose'), dir: 'down', when: s => c3(s) && !s.flag('park.ch3.picnicSaved'),
      talk: function* (g) { yield g.say('Goose', g.random(['HONK. (It is looking at the baguette.)', 'HISSSS. (It is looking at the baguette.)', '(It is looking at the baguette. It does not look at you. You are not the baguette.)'])); } });
  // the picnic family (always here)
  m.npc('raymond', 48, 49, { look: LOOK.raymond, dir: 'right', talk: picnicDad });
  m.npc('denise', 53, 48, { look: LOOK.denise, dir: 'left', talk: picnicMom });
  m.npc('milo', 52, 51, { look: LOOK.milo, dir: 'up', wander: 1, talk: picnicKid });
  // Ch3 roaming Honk Guards (Lv 8-10)
  for (const [x, y] of [[86, 43], [90, 39], [88, 58], [61, 65], [72, 64], [47, 63], [76, 40], [52, 40]])
    m.enemy('park_honkguard', x, y, { encounter: g_enc(x), when: c3, wander: 3 });

  // ex-Royal Guard geese loiter after the abdication (the Goose pal is befriendable from here on)
  for (const [x, y] of [[84, 42], [79, 59], [56, 66], [30, 54]])
    m.enemy('goose', x, y, { encounter: 'park_goose', when: s => !!s.flag('ch3.done'), wander: 3 });
  // ---- wild critters (Lv 1-4)
  m.spawns([{ x: 4, y: 52, w: 16, h: 14 }], [['wasp', 2], ['bush', 3], ['frisbee', 1], ['pigeon', 1]], 4);
  m.spawns([{ x: 80, y: 9, w: 15, h: 9 }], [['wasp', 2], ['bush', 2], ['pigeon', 1]], 3);
  m.spawns([{ x: 45, y: 3, w: 38, h: 3 }], [['pigeon', 3], ['wasp', 1], ['bush', 1]], 3);
  m.spawns([{ x: 76, y: 37, w: 16, h: 8 }], [['frisbee', 2], ['pigeon', 2], ['bush', 1]], 2);
  m.spawns([{ x: 48, y: 63, w: 28, h: 4 }], [['pigeon', 2], ['frisbee', 1], ['wasp', 1]], 3);
  m.spawns([{ x: 22, y: 42, w: 12, h: 12 }], [['pigeon', 3], ['frisbee', 1]], 2);
}
const g_enc = x => (x % 3 === 0 ? 'park_siege' : 'park_royalguard');

// ============================================================ onEnter (called every time the park loads)
export function* onEnter(g) {
  // debug boots / old saves past the prologue: make sure the tutorial flags exist
  if (g.flag('prologue.done') && !g.flag('park.metBev')) g.set('park.metBev');
  if (g.flag('prologue.done') && !g.flag('park.firstFight')) g.set('park.firstFight');
  if (g.flag('ch1.done') && !g.flag('park.hazelJoined')) g.set('park.hazelJoined');
  if (g.flag('ch1.done') && !g.flag('park.crewBeaten')) g.set('park.crewBeaten');
  if ((g.flag('ch2.started') || g.flag('ch2.done') || g.flag('pip.rescued')) && !g.flag('park.ch1.tipoff')) { g.set('park.ch1.tipoff'); g.set('park.ch1.thorneSeen'); }
  if (g.flag('ch2.done') && !g.flag('ch3.started') && !g.flag('ch3.done')) { yield* ch3Opener(g); return; }
}
export { southGateBlocked };
