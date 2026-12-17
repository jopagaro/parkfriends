// Bellwether Park — the Bellwether Heights deal (STORY.md, "the user's original villains").
// Chief Ranger Thorne's PARK CLOSED FOR SAFETY REVIEW notices, free Korvac Krisps by the benches,
// three townsfolk who agree with everything, Thorne's one Ch1 cameo, and Bev's end-of-Ch1 tip-off
// (Thorne took a hamster home to Green Shire "as evidence" -> suburb_thorne.js, Pip's rescue).
// Everything here goes away at the recall (ch8.done) except the people, who get better.
// Imported by park.js; exports build(m). Flags: park.ch1.thorneSeen, park.ch1.tipoff.
import { P, stage, talk, chime, pick, LOOK, DEAL_ON } from './park_common.js';

const THORNE_OBJ = "Rescue the hamster from Chief Ranger Thorne's house in Green Shire (Hedgerow Court, west end). Then find Professor Plumb's house.";
const tileOf = a => [Math.min(41, Math.max(39, Math.round(((a?.x || 0) - 8) / 16))), Math.min(12, Math.max(3, Math.floor((a?.y || 0) / 16)))];   // nearest tile (the leader can stand between two)
// the end-of-Ch1 beat: after the feather, before Green Shire (suburb intro sets ch2.started)
const TIP_WINDOW = s => !!s.flag('ch1.done') && !s.flag('ch2.started') && !s.flag('ch2.done') && !s.flag('pip.rescued');

// ============================================================ examine text
const CLOSED = {
  0: ['PARK CLOSED FOR SAFETY REVIEW (PENDING).',
    '"This park is unsafe for public use, pending a review that will find it unsafe. Please continue to enjoy the park until it is closed." — Chief Ranger Thorne, Bellwether Park Rangers',
    "(It's laminated. Bev's notices are never laminated. Bev's notices are written on the backs of other notices.)"],
  2: ['PARK CLOSED FOR SAFETY REVIEW (PENDING).', "A goose has stamped one muddy footprint under the Chief's signature. The Crown approves of anything that closes things."],
  3: ['PARK CLOSED FOR SAFETY REVIEW (PENDING).', 'Under it, in pencil, in Bev\'s handwriting: "pending WHAT?"'],
  5: ['PARK CLOSED FOR SAFETY REVIEW (PENDING).', 'A new sticker in the corner: COMING SOON: BELLWETHER HEIGHTS. "Luxury living, steps from nature."', 'Someone has circled the word "nature" and drawn an arrow to the park.'],
};
function* closedNotice(g) {
  yield g.say(null, pick(g.state, CLOSED));
  if (stage(g.state) >= 2) yield* chime(g, 'pip', "That's HIS signature. I watched him sign stuff all Tuesday night. He signs like he's winning something.");
  else if (stage(g.state) >= 1 || g.flag('park.hazelJoined')) yield* chime(g, 'hazel', "'Safety review.' The only unsafe thing in this park is the pigeons, and they're UNIONIZING.");
}
function* korvacBag(g) {
  yield g.say(null, ['A free bag of Korvac Krisps, left by the bench. Unopened.',
    'KORVAC KRISPS: Just Go Along With It. (The slogan is printed very large. The ingredients are printed very small. One of them is just the word "additive.")']);
  if (stage(g.state) >= 2 && g.inParty('pip')) yield g.say('Pip', ["Don't! Those were all over my vending machine.", "One lick. ONE. I agreed with a mop for an hour. Great idea, terrible idea, both at once. That's the chips."]);
  else if (g.inParty('hazel')) yield g.say('Hazel', "Free chips. Nobody gives away free chips. Squirrels don't even give away chips, and we LOVE giving things away. We just forget where.");
  yield g.say(null, 'Shelly leaves it where it is. She does not eat things that tell her what to do.');
}
function* korvacStand(g) {
  yield g.say(null, ['A folding table under an orange umbrella: FREE SAMPLES! KORVAC KRISPS. TAKE ONE. TAKE SEVERAL.', 'Nobody is staffing it. Nobody has ever been seen staffing it. Every morning it is full again.']);
  if (ch3(g.state)) yield g.say(null, 'A goose is standing in the bowl of samples, eating its way down. It looks at you and nods. It agrees with you. You have not said anything.');
  else yield* chime(g, 'spike', "In show business, when something is free, YOU are the snack.");
}
const ch3 = s => !!s.flag('ch2.done') && !s.flag('ch3.done');

// ============================================================ the people who agree with everything
const TRENT = {
  0: function* (g) {
    yield g.say('Trent', ['(crunch) Oh, hey! Free chips. There\'s a whole table of them. Korvac Krisps.', "Did you hear? The park's closing. For safety. Sounds good!"]);
    yield g.say('Shelly', 'You walk here every morning.');
    yield g.say('Trent', ['I do! (crunch)', 'Sounds good!']);
    yield* chime(g, 'hazel', "That's not an answer. That's not even answer-SHAPED.");
  },
  2: ['Gerald made me a Duke. Duke of the Second Bench. I don\'t know what I do. (crunch) Sounds good!'],
  3: ["South Gate's open! (crunch) Sounds good!", 'If they closed it again? (crunch) Also good!'],
  5: ['Lumen is building apartments where the pond is? (crunch) Sounds good!', '...I like the pond.', '(crunch) Sounds good.'],
  8: ["Korvac recalled the chips. I've had a headache for two days.", 'Yesterday I disagreed with four separate people. Out loud. It was incredible.',
    "...I don't actually walk here every morning. I've been saying I do for years. I'm going to start."],
};
const JUNE = {
  0: ['Forty years I protested everything in this town. The library hours. The parking meters. Fountain Number Two.', "(crunch) The park's closing? ...Sounds good!",
    "(She frowns, like she's trying to remember a word she used to say a lot.)"],
  3: ['My grandson says I\'m "very easy to talk to" lately. He\'s never said that before. (crunch) Sounds good!', "(She looks at the bag in her hand like she doesn't remember opening it.)"],
  6: ["A man from Lumen came by with a clipboard. I signed it. I don't know what it was. (crunch) Sounds good.", '...Sounds good. Sounds good. Why do I keep saying that?'],
  8: ['NO.', "That's the word. NO. It came back to me this morning. I've said it eleven times. I said it to a mailbox.", "Korvac recalled every bag. I'm writing them a letter anyway. Forty pages. Single-spaced."],
};
const NADIA = {
  0: ["'Closed for safety review (pending).' Pending WHAT, though?", '(crunch) ...Doesn\'t matter. Sounds good!'],
  2: ['The geese closed the gate? (crunch) Sounds good! I was going to go to work. Now I\'m not. Sounds good!'],
  3: ["The gate's open! (crunch) Sounds good!", "I still haven't gone to work. I've just been standing here. Reading. Sounds good."],
  5: ["They're going to dig up the park? (crunch) Sounds g—", '(She stops chewing. Just for a second. Then she keeps going.)', 'Sounds good!'],
  8: ["I read the notice again this morning. It's gone, so I read where it used to be.", "It was a really bad notice. I can't believe I agreed with it.", "I can't believe I agreed with EVERYTHING. I agreed to a timeshare."],
};
// each person is two NPCs: glassy-eyed (until the recall) and themselves (after)
function townsperson(m, id, x, y, look, name, table, o = {}) {
  m.npc(id, x, y, { look: { ...look, glassy: true }, name, dir: o.dir || 'down', when: DEAL_ON, talk: talk(name, table) });
  m.npc(id + '_ok', x, y, { look, name, dir: o.dir || 'down', wander: o.wander, when: s => !DEAL_ON(s), talk: talk(name, table) });
}

// ============================================================ end of Ch1: Thorne's cameo, then Bev's tip-off
function* thorneCameo(g) {
  if (!g.npc('thorne').exists) { g.set('park.ch1.thorneSeen'); return; }
  yield g.say(null, 'Across the creek, a man in a campaign hat is stapling up a notice. He staples it four times. He staples it like it owes him money.');
  yield g.face('thorne', 'down');
  yield g.emote('thorne', '...');
  yield g.say('Chief Ranger Thorne', ['Ah. Wildlife.', "(He writes something on his clipboard without looking down.)"]);
  yield* chime(g, 'hazel', 'Who are YOU?');
  yield g.say('Chief Ranger Thorne', ['Chief Ranger Thorne. Bellwether Park Rangers.', "Park's closed for a safety review. Pending."]);
  yield g.say('Shelly', 'Ranger Bev has never heard of a review.');
  yield g.say('Chief Ranger Thorne', ['Bev is a field ranger. Field rangers see the field.', 'I see the big picture. The big picture is the same field, with fewer problems in it.']);
  yield g.say(null, '(He taps the clipboard. Every page is stamped FAILED. None of them have been filled in.)');
  yield g.say('Chief Ranger Thorne', ['Have some chips. Korvac Krisps. Free.', 'Just go along with it.']);
  yield g.say(null, 'He sets a bag down on the bank, like a tip, and walks off the long way round, without looking at a single tree.');
  yield g.walk('thorne', [[50, 6], [56, 6]], { speed: 55 });
  g.npc('thorne').hide();
  g.set('park.ch1.thorneSeen');   // (set last: his `when` reads it every frame)
  yield* chime(g, 'hazel', "He didn't look at a single tree. Not ONE. Who walks through a park and doesn't look at a tree?");
  yield g.say('Shelly', 'Someone who is counting them.');
}
function* bevTip(g, walkIn) {
  const b = g.npc('bev_tip'), p = g.player();
  if (walkIn && p && b.exists) {
    const [tx, ty] = tileOf(p);
    const bx = Math.min(42, Math.ceil((p.x + 14 - 8) / 16));   // first tile centre >= 14px right of the leader (the tile below is Hazel's)
    b.setPos(bx, ty + 5); b.show();
    yield g.walk('bev_tip', [[bx, ty]], { speed: 120 });
    yield g.face('bev_tip', 'left');
  }
  yield g.say('Ranger Bev', ['Shelly! Hold up.', 'Was that the CHIEF? He just walked past me and said "Bev." Just "Bev." Like a diagnosis.']);
  yield g.say('Ranger Bev', ["Listen. Something's wrong at the station.",
    'I went to restock the vending machine this morning. Big dent in it. Hamster-sized. From the INSIDE.',
    "So I checked the night log. Tuesday, 11:40 p.m., in the Chief's handwriting: 'One (1) hamster. Apprehended in break room. Removed as evidence.'",
    'Kevin saw him carry it out to his car in a shoebox. With holes in the lid. Drove it home to Green Shire.']);
  yield* chime(g, 'hazel', 'A shoebox with HOLES. That is a hamster box. Every squirrel knows a hamster box.');
  yield g.say('Shelly', ['Evidence.', '...What could a hamster be evidence of?']);
  yield g.say('Ranger Bev', ["I don't know. I don't like that I don't know.",
    "The Chief never comes out here. He hasn't LOOKED at this park in years. He does it all from the office. Then Tuesday night he's in at midnight, catching hamsters?"]);
  const r = yield g.ask('Ranger Bev', "You're headed up to Green Shire anyway?", ['We are.', 'We are looking for a duck.']);
  if (r === 1) yield g.say('Ranger Bev', "I know. It's on the way. A duck and a hamster, both small, both gone the same night. I'm not saying it's connected. I'm saying I wrote it on my hand.");
  yield g.say('Ranger Bev', ["His house is on Hedgerow Court. West end. Big lawn. Bigger mailbox. He's in the office till six. He's always in the office till six.",
    "I didn't tell you that. Rangers don't... Just go get that hamster. And be polite to the dog."]);
  yield g.objective(THORNE_OBJ);
  if (walkIn && b.exists) { yield g.walk('bev_tip', [[40, 16]], { speed: 80 }); b.hide(); }
  g.set('park.ch1.tipoff');       // (set last: Bev's `when` reads it every frame)
}
function* northGate(g) {
  if (!g.flag('park.ch1.thorneSeen')) yield* thorneCameo(g);
  if (!g.flag('park.ch1.tipoff')) yield* bevTip(g, true);
}

// ============================================================ build
export function build(m) {
  // ---- the closure notices (next to Bev's board, at the north gate, at the South Gate)
  for (const [x, y] of [[48, 15], [46, 6], [48, 66]]) {
    P(m, ['closed_notice', 'sign'], x, y, { when: DEAL_ON });
    m.check(x - 1, y, closedNotice, { w: 3, when: DEAL_ON });
  }
  m.check(47, 15, function* (g) {
    yield g.say(null, ['Four little staple holes where the CLOSED notice used to be.', 'Somebody has drawn a smiley face around each one. The handwriting is Dmitri\'s. The smiley faces are Bev\'s.']);
  }, { w: 3, when: s => !DEAL_ON(s) });

  // ---- free Korvac Krisps by the benches, and the unstaffed sample table in the fountain plaza
  for (const [x, y, flip] of [[71, 22, 0], [74, 27, 1], [81, 56, 0], [91, 36, 1], [35, 64, 0], [16, 38, 1]]) {
    P(m, 'korvac_bag', x, y, { flip, when: DEAL_ON, solid: false });
    m.check(x, y, korvacBag, { when: DEAL_ON });
  }
  P(m, 'korvac_stand', 74, 23, { when: DEAL_ON });
  m.check(73, 23, korvacStand, { w: 3, when: DEAL_ON });

  // ---- the people eating them
  townsperson(m, 'kk_trent', 71, 24, LOOK.trent, 'Trent', TRENT, { dir: 'left' });
  townsperson(m, 'kk_june', 82, 57, LOOK.june, 'June', JUNE, { dir: 'left' });
  townsperson(m, 'kk_nadia', 48, 67, LOOK.nadia, 'Nadia', NADIA, { dir: 'up' });

  // ---- end of Ch1: Chief Thorne posting the north-gate notice, then Bev catches up on the bridge
  m.npc('thorne', 44, 6, { look: 'thorne', name: 'Chief Ranger Thorne', dir: 'right', when: s => TIP_WINDOW(s) && !s.flag('park.ch1.thorneSeen'),
    talk: function* (g) { yield* thorneCameo(g); } });
  m.npc('bev_tip', 46, 17, { look: LOOK.bev, name: 'Ranger Bev', dir: 'down', when: TIP_WINDOW,
    talk: function* (g) {
      if (!g.flag('park.ch1.tipoff')) { yield* bevTip(g, false); return; }
      yield g.say('Ranger Bev', ['Hedgerow Court. West end. Be polite to the dog.', "And Shelly? If the Chief asks, you were never here. If anybody else asks, you were ALWAYS here. That's just true."]);
    } });
  m.trigger(37, 7, 7, 5, northGate, { when: s => TIP_WINDOW(s) && !s.flag('park.ch1.tipoff') });   // the bridge
  m.trigger(36, 1, 9, 3, northGate, { when: s => TIP_WINDOW(s) && !s.flag('park.ch1.tipoff') });   // the last rows before the exit (north lawn route)
}
