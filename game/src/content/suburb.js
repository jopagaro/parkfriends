// Green Shire Suburb (Chapter 2: "Gnome Rights") — the outdoor map.
// Interiors live in suburb_rooms.js; shared helpers/items/shops in suburb_kit.js.
//
// Layout (tiles, 112 x 78), after the pixel map:
//   top-left  : Professor Plumb's lab plot (purple house + shed), fenced, gate at x7-8
//   top row   : 7 houses on Green Shire Drive (N1 Nguyen-Hollis .. N7), vacant Lumen lot
//   x41-43    : HOA roadblock (tree wall + temporary fence across the road)
//   road      : Green Shire Drive y23-27, sidewalks y22 / y28
//   lower row : Hedgerow Court (y47-50) with a cul-de-sac at the west end:
//               2 houses, community garden (+ shed -> Gnome Local 9), HOA clubhouse,
//               Doug's house, Spike's house, Pam's garage sale, the tot lot
//   Lilac Lane: x104-107 joins the drive and the court
//   south     : lemonade stand, picnic grounds, kite tree, creek + bridge, pond with the
//               bird man; exit x46-49 at the bottom -> park:fromSuburb
import { defineMap } from '../world/map.js';
import { T } from '../art/terrain.js';
import {
  P, hasProp, house, houseDoor, lockedDoor, doorCol, picket, picketV, restScript,
  stage, st, aside, LOOK,
} from './suburb_kit.js';
import './suburb_rooms.js';
import './suburb_thorne.js';
import './suburb_korvac.js';

// ------------------------------------------------------------------ small helpers
let OCC = new Set();
const key = (x, y) => x + ',' + y;
function mark(x, y, w = 1, h = 1) { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) OCC.add(key(i, j)); }
const free = (x, y) => !OCC.has(key(x, y));
// prop + occupancy
function put(m, names, x, y, o = {}, w = 1, h = 1) { mark(x - (w >> 1), y - h + 1, w, h); return P(m, names, x, y, o); }
// npc + occupancy
function npc(m, id, x, y, o) { mark(x, y); return m.npc(id, x, y, o); }
function check(m, x, y, fn, o) { mark(x, y, o?.w || 1, o?.h || 1); m.check(x, y, fn, o); }
// tree wall that never makes a single giant canvas
function wall(m, x, y, w, h, o = {}) {
  m.rect(T.FOREST, x, y, w, h);
  for (let j = 0; j < h; j += 6) for (let i = 0; i < w; i += 8) {
    const ww = Math.min(8, w - i), hh = Math.min(6, h - j);
    P(m, 'treeline', x + i, y + j + hh - 1, { w: ww, h: hh, dx: -8, seed: (x + i) * 7 + (y + j) * 13, ...o });
  }
  m.solid(x, y, w, h); mark(x, y, w, h);
}
// tiny deterministic rng for scatter
function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
const SOFT = new Set([T.GRASS, T.LAWN]);
// sprinkle small details over free grass in a zone. solid items keep a 1-tile clear margin.
function scatter(m, zone, items, count, seed, solidItems = false) {
  const r = rng(seed);
  let placed = 0;
  for (let tries = 0; tries < count * 12 && placed < count; tries++) {
    const x = zone.x + Math.floor(r() * zone.w), y = zone.y + Math.floor(r() * zone.h);
    if (!free(x, y) || !SOFT.has(m.get(x, y))) continue;
    if (solidItems) {
      let ok = true;
      for (let j = -1; j <= 1 && ok; j++) for (let i = -1; i <= 1; i++) if (!free(x + i, y + j) || !SOFT.has(m.get(x + i, y + j))) { ok = false; break; }
      if (!ok) continue;
    }
    const [name, opts] = items[Math.floor(r() * items.length)];
    P(m, name, x, y, { seed: Math.floor(r() * 99), ...opts });
    mark(x, y);
    placed++;
  }
}

// staged dialogue: table = [[minStage, lines|fn], ...] -> picks the last entry whose stage <= current
function* staged(g, who, table) {
  const s = st(g);
  let pick = table[0][1];
  for (const [k, v] of table) if (s >= k) pick = v;
  if (typeof pick === 'function') yield* pick(g);
  else yield g.say(who, pick);
}
const S = s => stage(s);
const FENCE_UP = s => !s.flag('suburb.guestPass') && S(s) < 3;
const STRIKE = s => S(s) < 2;            // gnomes picketing
const GUARDING = s => S(s) === 2;        // strike settled, still guarding Plumb
const RETURNED = s => S(s) >= 3;         // gnomes back on their lawns
const SPRAYING = s => !s.flag('suburb.valveOff') && S(s) < 3;
// Ch2 opens with Pip's rescue at Chief Thorne's house (S2 on Hedgerow Court); the HOA/picket path waits for it
const PIP_FIRST = s => !s.flag('pip.rescued') && S(s) < 2;
const THORNE_OBJ = "Rescue the hamster from Chief Ranger Thorne's house (Hedgerow Court, west end).";

// ------------------------------------------------------------------ story scripts
function* intro(g) {
  g.set('ch2.started');
  yield g.wait(0.5);
  yield g.chapter(2, 'Gnome Rights');
  yield g.emote('player', '...');
  yield g.say('Hazel', ["Okay. OKAY. Lavender. It's faint, but it's here. Same as the feather.", "Professor Plumb lives somewhere in this neighborhood. North and west. My nose is never wrong. My nose was wrong once. That was a pinecone."]);
  yield g.say('Shelly', ['Green Shire.', 'I came here once. In 1987.', 'A child put me in a shoebox.', 'It was a nice shoebox.']);
  yield g.say('Hazel', "Everything here is so... even. The grass is all the same height. I don't trust grass that agrees with itself.");
  g.sfx('hiss');
  yield g.shake(0.3, 1);
  yield g.say(null, 'Somewhere nearby, a sprinkler hissed with intent.');
  if (!g.flag('pip.rescued')) {
    if (g.flag('park.ch1.tipoff')) yield g.say('Hazel', ["And the hamster! Chief Thorne carried a hamster home in a shoebox. 'As evidence.' His house is on Hedgerow Court. West end.", "Lavender second. Hamster first. Nobody should be evidence."]);
    else yield g.say('Hazel', ["Also -- the squirrel network just pinged me. Chief Thorne carried a hamster home in a shoebox. 'As evidence.' His house is on Hedgerow Court. West end.", "Lavender second. Hamster first. Nobody should be evidence."]);
    yield g.say('Shelly', 'A shoebox.');
    yield g.objective(THORNE_OBJ);
    return;
  }
  yield g.objective('Follow the lavender smell into Green Shire. (Hazel says: north, then west.)');
}

function* ambush(g) {
  yield g.emote('ambush_spr', '!');
  yield g.say('HOA Sprinkler', ['HSSSSSST.', 'RESIDENT ID, PLEASE.']);
  yield g.say('Shelly', 'I live in a pond.');
  yield g.say('HOA Sprinkler', ['VIOLATION 14-C: UNREGISTERED TURTLE.', 'VIOLATION 3-A: SQUIRREL, GENERAL.', 'PREPARE TO BE MOISTENED.']);
  const res = yield g.battle('suburb_ambush', { canLose: true });
  if (res === 'lose') {
    g.heal();
    yield g.say(null, 'The party was thoroughly moistened. The sprinkler, satisfied, issued a receipt and sank back into the lawn.');
  }
  g.set('suburb.ambush');
  g.npc('ambush_spr').hide();
  yield g.say('Hazel', "Since when do SPRINKLERS write TICKETS? Since when do they TALK? Is everything talking now? Shelly, is the grass going to talk?");
  yield g.say('Shelly', 'Let it. Someone should listen.');
  yield g.objective(g.flag('pip.rescued') ? 'Find out who is in charge of these sprinklers. (Try Green Shire Drive, to the north.)' : THORNE_OBJ);
}

function* darleneTalk(g) {
  const s = st(g);
  if (s >= 3) {
    yield* staged(g, 'Darlene', [
      [3, ["Oh, it's the contractors. The gnomes are back on their lawns. Every one of them is facing a direction of its choosing.", "The Board has drafted a bylaw about it. Then the Board read the bylaw out loud and felt embarrassed. We're tabling it. Possibly forever. Tabling is my favorite thing."]],
      [4, ["I hear there was a goose. With a crown. In a PUBLIC park.", "Who approved the crown? Who approved the SASH? ...Nobody? Nobody approved anything?", "...Must be nice."]],
      [5, ["Raccoons have a municipal government now. I read it in the paper. They have a tax code.", "I sent them a letter of congratulations and a copy of our bylaws. They sent back a copy of THEIR bylaws. Theirs are better. I'm not well."]],
      [6, ["Did you know you can get a permit for anything if you have three stamps? I didn't. I've been doing this for thirty-one years with zero stamps.", "I've ordered a stamp. It says APPROVED. I'm going to stamp everything. I'm going to stamp the gnomes."]],
      [7, ["The duck man's duck is back? Percival must be beside himself.", "I'm sending a card. The HOA has a card for every occasion. This is the first time we've used 'Congratulations On The Duck.'"]],
      [8, ["Victor Lumen used to come to our meetings. In the nineties. He always brought a site plan. Every meeting. Even the holiday party.", "He wanted to make the hedges 'more intentional.' I said, 'Victor, they're hedges.' He looked at me like I'd said something sad."]],
      [9, ["Bellwether Day's this week. I've asked the gnomes to march in the parade. They've asked for a float. I said yes before I could stop myself.", "This job used to be about lawns. I think it was always about people. Don't tell the Board."]],
    ]);
    return;
  }
  if (g.flag('suburb.guestPass')) {
    yield* staged(g, 'Darlene', [
      [1, ["Pass is valid until the Situation is resolved or the laminate peels, whichever comes first.", "The purple house is at the west end. Mind the gnomes. They have signs. Some of the signs have very strong opinions about dental."]],
      [2, ["I heard you talked to Gnorman. Nobody talks to Gnorman. Gnorman talks AT people. Usually about overtime.", "He's not wrong about the dental. I'll deny that in writing. Laminated."]],
    ]);
    return;
  }
  if (g.flag('suburb.valveOff')) {
    yield g.say('Darlene', ["You shut off the master valve? The sprinklers have stopped ticketing people?", "They ticketed ME, you know. For standing. I was standing in a compliant manner."]);
    yield g.emote('darlene', '♪');
    yield g.say('Darlene', ["Fine. FINE. The Board -- that's me -- hereby issues you a Guest Pass. Laminated. Don't bend it. If you bend it, it's a different pass."]);
    yield g.give('suburb_guestpass');
    g.set('suburb.guestPass');
    g.refresh();
    yield g.say(null, 'Darlene moved the temporary fence about eleven inches. That was enough.');
    yield g.say('Darlene', "The purple house is at the far west end of the Drive. Percival Plumb. Lovely man. Hasn't come out in nine days. Hasn't paid his dues in nine YEARS, but that's a separate binder.");
    yield* aside(g, 'hazel', 'Purple house. PURPLE HOUSE, Shelly. That is a lavender-adjacent color. I am vibrating.');
    yield g.objective('Head west on Green Shire Drive to the purple house at the far end.');
    return;
  }
  if (g.flag('suburb.metPresident')) {
    yield g.say('Darlene', ["Master valve. Clubhouse. Back room. On Hedgerow Court, south of here -- take the footpath by the Clubhouse sign.", "If the sprinklers in the back room give you any trouble, tell them you're with the Board. They won't care. But it'll feel nice to say."]);
    return;
  }
  if (PIP_FIRST(g.state)) {
    if (!g.flag('suburb.darleneEarly')) {
      g.set('suburb.darleneEarly');
      yield g.emote('darlene', '!');
      yield g.say('Darlene', ["Stop right there. This section of Green Shire Drive is closed due to a Situation.", "Darlene Pruitt, HOA President. Thirty-one years. Undefeated. You have the look of someone about to ask me for something."]);
      yield g.say('Hazel', "We are! Later! Hamster first. Shelly -- Chief Thorne's house. Hedgerow Court.");
      yield g.say('Darlene', "Chief Thorne? Lovely man. Very tidy hedges. He gave himself an award for them. I was there. He clapped.");
    } else yield g.say('Darlene', "The Situation will still be here. Situations are very patient. Go do your hamster business.");
    yield g.objective(THORNE_OBJ);
    return;
  }
  // first meeting
  yield g.emote('darlene', '!');
  if (g.flag('suburb.darleneEarly')) yield g.say('Darlene', ["Oh, you're back. And you've acquired a hamster. That's still not a clipboard.", "Darlene Pruitt, HOA President. Thirty-one years. Undefeated."]);
  else yield g.say('Darlene', ["Stop right there. This section of Green Shire Drive is closed due to a Situation.", "Darlene Pruitt, HOA President. Thirty-one years. Undefeated."]);
  yield* aside(g, 'pip', "(whispering) I like her. She's got a system. Systems can be beaten.");
  yield g.say('Hazel', "We need to get to the purple house! It's an emergency! A duck-related, lavender-adjacent emergency!");
  yield g.say('Darlene', ["The purple house is the Situation. The gnomes walked off their lawns nine days ago. Every gnome on the street. They're picketing it.", "And the sprinklers -- OUR sprinklers -- started enforcing bylaws on their own. Tickets. Fines. They ticketed the mail. The MAIL, Hazel. Is it Hazel? You look like a Hazel."]);
  yield g.say('Hazel', "...It IS Hazel. How did--");
  yield g.say('Darlene', "Non-residents are not permitted past this fence during a Situation. Unless you're contractors.");
  const r = yield g.ask('Darlene', 'Are you contractors?', ['Yes.', 'We are a turtle and a squirrel.']);
  if (r === 0) {
    yield g.say('Shelly', 'Yes.');
    yield g.say('Darlene', ["Contractors have clipboards. Where's your clipboard?", "...", "That was a test. I respect the attempt. I'm writing down that you lied. In a nice pen."]);
  } else {
    yield g.say('Shelly', 'We are a turtle and a squirrel.');
    yield g.say('Darlene', ["Honest. I respect honesty. We tried to put it in the bylaws in 1994.", "It didn't pass. Too many people would have had to move."]);
  }
  yield g.say('Darlene', ["Here's what I'll do. The master sprinkler valve is in the back room of the Clubhouse, on Hedgerow Court.", "The sprinklers won't let anybody near it. That's why I'm out here holding a clipboard in the sun instead of in there holding a clipboard in the shade.", "Shut off that valve and I'll issue you a Guest Pass. Officially. With lamination."]);
  g.set('suburb.metPresident');
  yield g.objective('Shut off the master sprinkler valve in the HOA Clubhouse (Hedgerow Court, south of the Drive).');
}

function* fenceTrigger(g) {
  if (PIP_FIRST(g.state)) { if (!g.flag('suburb.darleneEarly')) yield* darleneTalk(g); return; }
  if (!g.flag('suburb.metPresident')) { yield* darleneTalk(g); return; }
  if (g.flag('suburb.valveOff')) { yield g.say('Darlene', "Oh! Come here! I have paperwork, and it's GOOD paperwork. Do you know how rarely I get to hand someone paperwork they'll be happy about? Twice. In thirty-one years."); yield* darleneTalk(g); return; }
  yield g.say('Darlene', g.random([
    "Fence is closed. The fence has been closed for nine days. The fence is very good at its job. I envy the fence.",
    "Valve first, pass second. I'd make it a bylaw, but the sprinklers would enforce it.",
    "Please don't lean on the temporary fence. It's temporary. It knows.",
  ]));
}

function* picketScene(g) {
  g.set('suburb.sawPicket');
  yield g.say(null, 'A picket line of lawn gnomes stood in front of the purple house. They had signs. They had chants.');
  yield g.say('Gnomes', ['WHAT DO WE WANT?', 'DENTAL!', 'WHEN DO WE WANT IT?', 'AT A REASONABLE INTERVAL!']);
  yield g.emote('pk_cap', '!');
  yield g.say('Gnorbert', "Hold it, friend. That's a picket line. Gnome Local 9 is on strike.");
  const r = yield g.ask('Gnorbert', "You wouldn't cross a picket line. Would you?", ['Of course not.', 'What are you striking for?']);
  if (r === 0) {
    yield g.say('Shelly', 'Of course not.');
    yield g.say('Gnorbert', "Good turtle. Good. I can tell you've got working-class shell.");
  } else {
    yield g.say('Gnorbert', ['Dental. Recognition as garden staff, not decor. The right to face a direction of our choosing.', "And number four, which is not negotiable: nobody touches the purple house."]);
  }
  yield* aside(g, 'pip', "Dental's a good ask. I'd strike for dental. My teeth never stop growing. Nobody talks about it. I'm talking about it.");
  yield g.say('Hazel', "But we NEED to get into the purple house! Professor Plumb is in there! Probably! He smells like he's in there!");
  yield g.say('Gnorbert', ["Then you'll want to talk to the Shop Steward. Gnorman. He's at the Local.", "Community garden. Side gate's just east of here, through the hedge. The shed. Knock twice. Then once. Then say 'solidarity.'"]);
  yield g.say('Gnorbert', "Don't say 'gnome-ownership.' He'll talk for an hour. He'll talk for an hour anyway, but don't make it two.");
  g.set('suburb.knowKnock');
  yield g.objective('Find Gnome Local 9: knock on the shed in the community garden (side gate in the hedge on the Drive).');
}

function* shedBlocked(g) {
  if (!g.flag('suburb.knowKnock')) {
    yield g.say(null, ['A hand-painted sign on the shed door: LOCAL 9 -- MEMBERS ONLY. NO SOLICITORS. NO GNOMEOWNERS.', 'You knock politely.', 'A very small voice from somewhere below says: "Wrong knock."']);
    return;
  }
  const r = yield g.ask(null, 'How do you knock?', ['Twice, then once.', 'Once, then twice.', 'Shave and a haircut.']);
  if (r === 1) { yield g.say(null, ['Knock. Knock-knock.', 'A very small voice: "That\'s backwards. That\'s the management knock."']); return; }
  if (r === 2) { yield g.say(null, ['Knock knock-knock knock knock...', 'A very small voice: "...Two bits. Very funny. No."']); return; }
  yield g.say(null, 'Knock-knock. ...Knock.');
  yield g.say('Small Voice', '...Password?');
  yield g.say('Shelly', 'Solidarity.');
  yield g.say('Small Voice', "...Come in. Wipe your feet. We just had the floor redone. By ourselves. Which is the point.");
  g.set('suburb.shedOpen');
  yield g.objective('Talk to Gnorman, Shop Steward of Local 9.');
  yield g.warp('suburb_gnome_hq', 'door');
}

function* showCard(g) {
  yield g.emote('pk_cap', '!');
  yield g.say('Gnorbert', 'Halt. Picket line. Nobody crosses. Not even very slow turtles.');
  yield g.say(null, 'Shelly held up the Local 9 Card. Slowly. With great ceremony. There was no other speed available.');
  yield g.emote('pk_cap', '...');
  yield g.say('Gnorbert', ['"Honorary member. The turtle\'s okay. -- Gnorman."', '...He signed it in cursive. He never does cursive. He must really mean it.']);
  yield g.say('Gnomeo', "Sister! Brother! ...Turtle! Welcome to the Local! Dues are one kind word a month. You're already paid up through June.");
  yield g.say('Gnorbert', ['LINE -- PART!', '...Slowly. Watch the azalea. Gnorma, mind the azalea.']);
  yield g.walk('pk_cap', [[6, 21], [5, 22]]);
  yield g.walk('pk_2', [[9, 21], [13, 21], [13, 22]]);
  yield g.face('pk_cap', 'right'); yield g.face('pk_2', 'left');
  yield g.say('Gnorbert', 'Solidarity, turtle. If the white truck comes back, we all face it. At once. It\'s very unsettling. We practiced.');
  g.set('suburb.picketParted');
  yield g.objective('The picket line parted. Go through the gate to the purple house.');
}

function* gateTrigger(g) {
  yield g.emote('spike_gate', '!');
  yield g.say('Spike', 'Halt.');
  yield g.walk('spike_gate', [[8, 19]]);
  yield g.face('spike_gate', 'down');
  yield g.say('Spike', 'This is a secured perimeter. I am the security.');
  while (true) {
    const r = yield g.ask('Spike', 'Password?', ['...Please?', 'Lavender?', 'Steven?', 'Solidarity?']);
    if (r === 0) {
      yield g.say('Shelly', '...Please?');
      yield g.say('Spike', 'Correct.');
      break;
    }
    if (r === 1) yield g.say('Spike', "That's what it smells like. Not what it's called.");
    else if (r === 2) {
      yield g.say('Hazel', 'HOW DO YOU KNOW ABOUT STEVEN.');
      yield g.say('Spike', "I don't. Who's Steven? Wrong, anyway.");
    } else yield g.say('Spike', "That's the gnomes' password. Everybody's got a password this week. I'm the only one with a good one.");
  }
  yield g.say('Spike', ["Nine days. Gnomes. Sprinklers. A man selling gutters. Nobody said please."]);
  yield g.say('Spike', ['Spike. Retired. Three-time Best In Show, Greater Bellwether Small Mammal Exhibition.', "Don't ask about 2016."]);
  yield g.say('Hazel', 'What happened in 2016?');
  yield g.say('Spike', 'I said don\'t ask. I said it with my whole body.');
  if (g.inParty('pip')) {
    yield g.say('Spike', '...You brought a hamster.');
    yield g.say('Pip', "They rescued me. I'm a witness. I've got a whole story. It's got a handshake in it.");
    yield g.say('Spike', 'Everyone has a story this week. Yours can be second.');
  }
  yield g.say('Spike', ["The Professor hasn't come out in nine days. Except last night. He went out with a bag of peas and came back running. He does not run. I live on Hedgerow Court. My human thinks I'm napping. I am, in a sense, always napping.", "I've been keeping the gnomes on the right side of the fence. And the truck."]);
  yield g.say('Shelly', 'Truck.');
  yield g.say('Spike', ["White pickup. Comes at night. Idles. Leaves. I bristle at it.", "It's all I can do. I weigh about as much as a sandwich. But I bristle with conviction."]);
  yield g.say('Spike', "Go on in. Mind the cables. He'll pretend he isn't happy to see you. Let him. It's how he shows it.");
  g.set('suburb.spikePassword');
  g.npc('spike_gate').hide();
  yield g.objective("Go inside Professor Plumb's purple house.");
}

function* backTooEarly(g) {
  yield g.say('Shelly', ['...Not yet.', 'Something in the park first.']);
  yield g.warp('park', 'fromSuburb');
}

// ------------------------------------------------------------------ the map
defineMap('suburb', {
  name: 'Green Shire', w: 112, h: 78, music: 'suburb', bg: 'suburb', ground: T.GRASS,
  build(m) {
    OCC = new Set();
    // ============================================================ terrain
    // yards: striped lawns
    m.rect(T.LAWN, 23, 10, 18, 10);            // N1, N2
    m.rect(T.LAWN, 44, 10, 49, 10);            // N3..N7
    m.rect(T.LAWN, 60, 31, 11, 15);            // Doug's lawn (front and back)
    m.rect(T.LAWN, 3, 31, 20, 14);             // S1, S2
    // Green Shire Drive
    m.rect(T.SIDEWALK, 3, 22, 106, 1);
    m.rect(T.ROAD, 3, 23, 106, 5);
    m.rect(T.SIDEWALK, 3, 28, 106, 1);
    for (const cx of [9, 60, 96]) m.rect(T.CROSSWALK, cx, 23, 2, 5);
    // Lilac Lane (east connector)
    m.rect(T.SIDEWALK, 103, 29, 1, 17);
    m.rect(T.ROAD, 104, 28, 4, 23);
    m.rect(T.SIDEWALK, 108, 29, 1, 23);
    // Hedgerow Court + west cul-de-sac
    m.ellipse(T.SIDEWALK, 12, 49, 8, 6);
    m.rect(T.SIDEWALK, 10, 46, 94, 1);
    m.rect(T.SIDEWALK, 10, 51, 98, 1);
    m.ellipse(T.ROAD, 12, 49, 6.5, 4.5);
    m.rect(T.ROAD, 12, 47, 96, 4);
    m.rect(T.CROSSWALK, 46, 47, 2, 4);
    // footpath from the court up to the Drive (between garden and clubhouse)
    m.rect(T.PATH, 45, 29, 2, 17);
    // HOA gravel lot
    m.rect(T.PATH, 38, 39, 6, 6);
    // community garden soil
    m.rect(T.SOIL, 24, 32, 13, 12);
    m.rect(T.PATH, 30, 36, 3, 9);
    m.rect(T.PATH, 30, 36, 5, 2);
    // tot lot sandbox
    m.rect(T.SAND, 92, 32, 6, 4);
    // lab plot: stone driveway
    m.rect(T.PLAZA, 11, 11, 2, 3);
    m.rect(T.PLAZA, 7, 13, 6, 2);
    m.rect(T.PLAZA, 7, 13, 2, 9);
    // front walks for the Drive houses
    for (const cx of [28, 36, 48, 58, 68, 78, 88]) m.rect(T.PLAZA, cx, 15, 1, 7);
    // south: path to the park, branches
    m.rect(T.PATH, 46, 52, 4, 26);
    m.path(T.PATH, [[48, 60], [36, 60], [24, 62], [16, 62]], 2);
    m.path(T.PATH, [[48, 56], [62, 56], [80, 56], [91, 54]], 2);
    // creek from the spring pond to the south edge
    m.ellipse(T.WATER, 101, 58, 5, 3.5);
    m.path(T.WATER, [[100, 59], [90, 62], [76, 64], [60, 66], [48, 67], [41, 69], [40, 72], [40, 77]], 2);
    m.rect(T.PATH, 46, 65, 4, 4);          // bridge deck
    m.rect(T.SAND, 92, 53, 5, 2);           // little beach at the pond
    m.rect(T.MUD, 106, 56, 2, 3);           // the spring
    mark(3, 22, 106, 7); mark(103, 28, 6, 24); mark(4, 43, 104, 10);
    mark(45, 29, 2, 17); mark(46, 52, 4, 26); mark(38, 39, 6, 6);

    // ============================================================ borders
    wall(m, 0, 0, 112, 3);
    wall(m, 0, 3, 3, 72);
    wall(m, 109, 3, 3, 72);
    wall(m, 0, 75, 39, 3);
    wall(m, 42, 75, 4, 3);
    wall(m, 50, 75, 62, 3);
    m.solid(39, 75, 3, 3); mark(39, 75, 3, 3);   // creek mouth (water + reeds)
    P(m, 'reeds', 41, 74); P(m, 'reeds', 38, 74);
    // the barrier between the closed west end and the rest of the suburb
    wall(m, 41, 3, 2, 19, { leaf: 'green' });
    wall(m, 3, 29, 28, 2, { leaf: 'green' });
    wall(m, 33, 29, 11, 2, { leaf: 'green' });
    // garden side gate (x31-32): sawhorsed shut until the Guest Pass, then a shortcut from the Drive into the garden
    m.rect(T.PATH, 31, 29, 2, 3); mark(31, 29, 2, 3);
    if (hasProp('barrier')) for (const x of [31, 32]) m.prop('barrier', x, 30, { when: FENCE_UP });
    else m.solid(31, 30, 2, 1);
    put(m, 'sign', 30, 28, { color: '#7aa858' });
    check(m, 30, 28, function* (g) {
      if (FENCE_UP(g.state)) yield g.say(null, ['"COMMUNITY GARDEN -- SIDE GATE."', 'Two HOA sawhorses are parked in it. A note taped to one: "CLOSED DURING SITUATION. USE HEDGEROW CT. -- D.P."']);
      else yield g.say(null, ['"COMMUNITY GARDEN -- SIDE GATE."', 'The sawhorses are gone. Someone has added, in marker: "PLEASE CLOSE THE GATE." There has never been a gate.']);
    });

    // ============================================================ the roadblock (until the Guest Pass)
    // a column of sawhorses with cones in the gaps (collision comes from the props themselves,
    // so it disappears with them when the Guest Pass is issued)
    if (hasProp('barrier') && hasProp('cone')) {
      for (let y = 22; y <= 28; y++) { m.prop('barrier', 43, y, { when: FENCE_UP }); m.prop('cone', 43, y, { when: FENCE_UP, dy: -8 }); }
    } else if (hasProp('fenceV')) m.prop('fenceV', 43, 28, { h: 7, when: FENCE_UP });
    mark(43, 22, 1, 7);
    put(m, 'conestack', 42, 22, { when: FENCE_UP });
    put(m, 'sprinkler', 42, 22, { when: FENCE_UP });
    put(m, 'sprinkler', 42, 28, { when: FENCE_UP });
    m.trigger(44, 22, 3, 7, fenceTrigger, { when: FENCE_UP });
    npc(m, 'darlene', 45, 25, { look: LOOK.darlene, dir: 'right', talk: darleneTalk });
    check(m, 44, 21, function* (g) {
      if (FENCE_UP(g.state)) yield g.say(null, ['ROAD CLOSED. GNOME SITUATION IN PROGRESS.', 'Underneath, smaller: "Situation" is a defined term. See Bylaw 1.1(a).']);
      else yield g.say(null, '"ROAD OPEN. SITUATION CONCLUDED." Somebody has drawn a tiny smiling gnome in the corner. It has excellent teeth.');
    });
    P(m, 'sign', 44, 21, { color: '#e8e0c8', face: '#fff2b0' });
    put(m, 'streetsign', 48, 28, { text: 'GREEN SHIRE DR' });

    // ============================================================ the lab plot (top-left)
    m.rect(T.LAWN, 3, 3, 19, 8);
    const lab = house(m, 12, 10, 7, { lab: true, wall: '#d8cce8', roof: '#6a4a9a', door: '#4a2a6a', shutter: '#9a7ac8' });
    mark(9, 6, 7, 5); mark(12, 11);
    const labWarp = houseDoor(m, lab, 12, 10, 'suburb_lab', 'door', 'fromLab');
    labWarp.when = s => s.flag('suburb.spikePassword') || S(s) >= 3;
    labWarp.blocked = function* (g) {
      yield g.say(null, ['The door is locked. A sticky note on it reads:', '"NOT NOW. BUSY. NOT THE HOA. NOT LUMEN. NOT THE GUTTER MAN. -- P."']);
    };
    const shed = house(m, 19, 8, 3, { wall: '#c8b8a0', roof: '#6a4a9a', chimney: false, dormer: false });
    mark(18, 5, 3, 4);
    lockedDoor(m, shed, 19, 8, function* (g) {
      yield g.say(null, ['The shed is padlocked. A label: "DUCK FEED. ALSO SOME REGULAR FEED. MOSTLY DUCK."', 'Through a crack: forty sacks of duck feed, stacked with love.']);
      yield* aside(g, 'quack', "...He bought all of this. For me. I only eat about a cup a day. ...Percival.");
    });
    picket(m, 3, 21, 20, [7, 8], { color: '#e8dcf0' });
    picketV(m, 22, 3, 20, { color: '#e8dcf0' }); mark(3, 20, 19, 1); mark(22, 3, 1, 18);
    // lavender, the lab's signature
    for (const [x, y] of [[4, 12], [5, 15], [4, 18], [15, 12], [17, 14], [19, 17], [14, 18], [10, 17]]) put(m, 'bush', x, y, { flowers: '#b48ad8', size: 0.8, seed: x + y });
    put(m, 'tree', 4, 5, { leaf: 'pink', seed: 3 }, 2, 1); put(m, 'tree', 20, 12, { seed: 8 }, 2, 1);
    put(m, 'birdbath', 16, 16); put(m, 'birdhouse', 5, 9, { roof: '#6a4a9a' });
    put(m, 'bucket', 9, 16); put(m, 'windchime', 15, 10);
    put(m, 'flowerpot', 10, 11, { color: '#b48ad8' }); put(m, 'flowerpot', 14, 11, { color: '#b48ad8' });
    put(m, 'puddle', 18, 19, { size: 1 });
    check(m, 9, 16, function* (g) { yield g.say(null, ['A bucket of duck pellets with a scoop in it. The scoop has a name written on it in marker:', '"QUACK\'S SCOOP. DO NOT USE FOR OTHER DUCKS. (SORRY, OTHER DUCKS.)"']); yield* aside(g, 'quack', "...I'm glad she didn't use it for other ducks."); });
    check(m, 16, 16, function* (g) { yield g.say(null, 'A birdbath. There is a single white feather in it. Shelly looks at it for a long, long time.'); });
    put(m, 'mailbox', 10, 21, { color: '#6a4a9a' });
    check(m, 10, 21, function* (g) {
      if (S(g.state) < 3) yield g.say(null, ['PLUMB. The mailbox is stuffed. Nine days of mail.', 'A catalog for lab coats. A catalog for other lab coats. A letter from Lumen Development: "AN EXCITING OFFER FOR YOUR PROPERTY." It has been returned to sender. Twice. With a duck sticker.']);
      else yield g.say(null, S(g.state) >= 7 ? 'PLUMB. The mailbox has been emptied. A tiny sign taped inside: "AT THE PARK. FEEDING SOMEONE."' : 'PLUMB. The mailbox has been emptied. A tiny sign taped inside: "MAIL RECEIVED. STILL NOT TALKING TO LUMEN. -- P."');
    });
    // Hazel's cousin
    npc(m, 'filbert', 5, 7, { critter: 'squirrel', wander: 2, talk: function* (g) {
      yield* staged(g, 'Filbert', [
        [0, "Squirrel business. Move along."],
        [1, ["Hazel? HAZEL! It's me, your cousin Filbert! From the cousin side!", "I've been guarding the lavender man's yard. Unofficially. I have buried eleven acorns here as a security measure."]],
        [3, "The lavender man gave me a peanut through the window. A whole peanut. Hazel, I've never been so seen."],
        [7, "The duck's back! The duck's back! I told everyone. I told a bird. The bird didn't care. I told it twice."],
      ]);
      yield* aside(g, 'hazel', "Filbert, you buried them in GRAVEL. You'll never find those. ...I love you. You're an idiot. Both.");
    } });
    // Spike at the gate
    npc(m, 'spike_gate', 9, 18, { party: 'spike', dir: 'down', when: s => !s.flag('suburb.spikePassword') && S(s) < 3, talk: function* (g) {
      if (STRIKE(g.state)) yield g.say('Spike', ["This gate is closed. I'm on this side of it. The gnomes are on that side of it. Everyone's very clear about sides.", "Come back when the gnomes let you through. They respect me. I once stared at Gnorman for six hours. He blinked first. Gnomes can't blink. That's how good I am."]);
      else yield g.say('Spike', "Step up to the gate. I have a security question. It's the only question I have. I've been saving it for nine days. Don't rush me.");
    } });
    m.trigger(7, 19, 2, 2, gateTrigger, { when: s => S(s) >= 2 && S(s) < 3 && s.flag('suburb.picketParted') && !s.flag('suburb.spikePassword') });
    // after Gnorman: the line still blocks the gate until Shelly shows the card
    const LINE_UP = s => STRIKE(s) || (S(s) === 2 && !s.flag('suburb.picketParted'));
    m.trigger(4, 21, 8, 2, showCard, { once: 'suburb.picketPartT', when: s => S(s) === 2 && !s.flag('suburb.picketParted') });
    // the picket line at the gate
    const pk = (id, x, y, name, sign, lines, when = LINE_UP) => {
      npc(m, id, x, y, { enemyArt: 'gnome', dir: 'down', when, talk: function* (g) {
        if (S(g.state) === 2 && !g.flag('suburb.picketParted')) { g.set('suburb.picketPartT'); yield* showCard(g); return; }
        yield g.say(name, lines(g));
      } });
    };
    pk('pk_cap', 7, 21, 'Gnorbert', 'LOCAL 9', g => ["Gnorbert, picket captain. You want through, you see Gnorman.", "Community garden shed. Twice, once, 'solidarity.' I'd walk you there, but I'm in the middle of standing here."]);
    pk('pk_2', 8, 21, 'Gnomeo', 'DENTAL', g => g.random(["DENTAL NOW. We have a lot of teeth. Look. ...Okay, they're painted on. They still count.", "I've been holding this sign for nine days. My arm's fine. It's ceramic. Everything about me is fine. Dental, though."]));
    pk('pk_3', 5, 21, 'Gnorma', 'NOT DECOR', g => g.random(["GNOMES ARE NOT DECOR. We are garden staff. I have tended that azalea since 1994. Has the azalea ever thanked me? No. Because it is an azalea.", "My sign says NOT DECOR. I made it pretty, though. Can't help it. Training."]), s => S(s) < 3);
    pk('pk_4', 11, 21, 'Gnicholas', 'FACE FORWARD', g => g.flag('ch2.gnormanBeaten') ? ["Strike's settled, but we're still guarding the man. Gnorman says. Card's good. Go on through.", "I finally got to choose a direction. I'm facing where the truck used to park. It's a very empty spot. I'm watching it anyway."] : g.random(["THE RIGHT TO FACE A DIRECTION OF OUR CHOOSING. I've faced the street for thirty years. I'd like to see the back of a house. Just once.", "You know what we want? We want to be asked. That's all. Just asked."]), s => S(s) < 3);
    pk('pk_cap_aside', 5, 22, 'Gnorbert', 'LOCAL 9', g => ["Line's parted for you, turtle. We'll stand here and guard the gap. Guarding a gap is still standing. We're very good at standing.", "Go on. He's in there. We can hear him humming. It's the same note as the ground."], s => S(s) === 2 && s.flag('suburb.picketParted'));
    pk('pk_2_aside', 13, 22, 'Gnomeo', 'DENTAL', g => "Welcome to the Local, turtle! Your first meeting is Thursday. There are snacks. The snacks are painted on.", s => S(s) === 2 && s.flag('suburb.picketParted'));
    for (const [x, y] of [[6, 21], [9, 21], [12, 21]]) put(m, 'sign', x, y, { color: '#c8a070', face: '#fff2b0', when: s => S(s) < 3 });
    check(m, 12, 21, function* (g) { yield g.say(null, g.random(['A picket sign: "GNOME LOCAL 9 ON STRIKE. HONK IF YOU SUPPORT GNOMES." Somewhere far away, a goose honks. Unrelated. Probably.', 'A picket sign: "WE ARE NOT DECOR." Below it, in smaller paint: "(but thank you for the compliments)"'])); }, { when: s => S(s) < 3 });
    m.trigger(3, 21, 12, 2, picketScene, { once: 'suburb.sawPicketT', when: s => s.flag('suburb.guestPass') && STRIKE(s) });

    // ============================================================ the top row of houses
    const N = [
      { cx: 28, wall: '#c8e0f0', roof: '#4a64c8', door: '#e84a52', to: 'suburb_nguyen', back: 'fromNguyen' },
      { cx: 36, wall: '#f2e2c0', roof: '#8a5a3a', door: '#3a6a4a' },
      { cx: 48, wall: '#e0f0d0', roof: '#3a8a4a', door: '#8a4a3a' },
      { cx: 58, wall: '#f8e0c8', roof: '#c84a3a', door: '#4a64c8', to: 'suburb_feldman', back: 'fromFeldman' },
      { cx: 68, wall: '#f0d8e0', roof: '#7a3a4a', door: '#f2c43a' },
      { cx: 78, wall: '#d8d8e0', roof: '#4a4a5a', door: '#e84a52' },
      { cx: 88, wall: '#f8f0c8', roof: '#b0804a', door: '#7a5aa8' },
    ];
    const LOCKED = {
      36: function* (g) { yield g.say(null, ['A note taped to the door: "WE ARE AT OUR TIMESHARE."', 'Under it, in different ink: "NO WE AREN\'T. GO AWAY. -- THE HENDERSONS."']); },
      48: function* (g) { yield g.say(null, 'Locked. Through the door you can hear a kettle that has been whistling for a very long time. Nobody is coming for it. Gil is outside.'); },
      68: function* (g) { yield g.say(null, ['A doormat: "NAMASTE (IN THE YARD)."', 'The door is locked. The yard, as promised, is where the namaste is.']); },
      78: function* (g) { yield g.say(null, ['Locked. A sticker on the door: "THIS HOUSEHOLD IS A PROUD SUPPORTER OF TYLER\'S BAND."', 'Below it, smaller: "(Tyler is the band.)"']); },
      88: function* (g) { yield g.say(null, ['Locked. A cat flap at the bottom of the door, recently sealed with tape.', 'A note on the tape: "MR. BUTTONS, IF YOU READ THIS, COME HOME. -- MOM"']); },
    };
    for (const h of N) {
      const hd = house(m, h.cx, 14, 7, { wall: h.wall, roof: h.roof, door: h.door });
      mark(h.cx - 3, 10, 7, 5); mark(h.cx, 15);
      if (h.to) houseDoor(m, hd, h.cx, 14, h.to, 'door', h.back);
      else lockedDoor(m, hd, h.cx, 14, LOCKED[h.cx]);
      picket(m, h.cx - 4, h.cx + 4, 20, [h.cx - 1, h.cx, h.cx + 1]); mark(h.cx - 4, 20, 9, 1);
      put(m, 'mailbox', h.cx + 2, 21, { color: h.roof });
      put(m, 'flowers', h.cx - 2, 16, { seed: h.cx }); put(m, 'flowers', h.cx + 2, 16, { seed: h.cx + 1 });
      put(m, 'bush', h.cx - 3, 18, { size: 0.7, flowers: h.cx % 20 ? '#f07a9a' : '#fff2b0', seed: h.cx });
      put(m, 'tree', h.cx - 3, 7, { seed: h.cx, size: 0.9 }, 2, 1);
      put(m, ['pine', 'tree'], h.cx + 3, 6, { size: 0.8, seed: h.cx + 3 }, 2, 1);
      // empty gnome spots during the strike, gnomes back afterwards
      put(m, 'gnome', h.cx + 2, 18, { when: RETURNED });
      check(m, h.cx + 2, 18, function* (g) {
        if (RETURNED(g.state)) yield g.say(null, g.random(['A garden gnome, back at work. He is facing slightly left. He chose that.', 'A garden gnome. There is a tiny dental appointment card tucked in his belt.', 'A garden gnome. He nods at you. You are almost sure.']));
        else yield g.say(null, 'An empty spot on the lawn where a gnome used to stand. The grass underneath is a paler green. It misses him.');
      });
      // HOA sprinklers on the lawns
      if (h.cx > 41) m.enemy('sprinkler', h.cx - 2, 18, { wander: 1, chase: false, when: SPRAYING });
    }
    // N1 details: the detective
    put(m, 'chalk', 26, 21, { seed: 4 }); put(m, 'bicycle', 31, 17, { color: '#e84a52' });
    check(m, 25, 17, function* (g) { yield g.say(null, ['A hand-lettered sign: "NORA NGUYEN-HOLLIS, DETECTIVE. NO CASE TOO SMALL. SOME CASES TOO BIG. ASK."']); });
    P(m, 'sign', 25, 17, { color: '#8a6a3a' }); mark(25, 17);
    check(m, 26, 21, function* (g) { yield g.say(null, 'Chalk on the sidewalk: a chalk outline of a gnome, and the words "CRIME SCENE??" The question marks are very confident.'); });
    // N2 laundry line, N3 bathrobe man, N4 Feldmans
    put(m, 'laundryline', 34, 8, { w: 4, dx: -8 }, 4, 1);
    check(m, 35, 8, function* (g) { yield g.say(null, 'A laundry line. Eleven identical beige shirts. Either the Hendersons are very consistent, or there is only one Henderson.'); });
    npc(m, 'gil', 50, 19, { look: LOOK.gil, dir: 'down', talk: function* (g) {
      yield* staged(g, 'Gil', [
        [1, ["Morning. I'm getting the paper.", "...I've been getting the paper for nine days. Every time I bend down, I hear the ground hum. So I stand back up. It's a lot.", "The paper's fine. The paper's been there the whole time. It's me who's changed."]],
        [2, "Heard the gnomes settled. I celebrated by bending down. Got halfway. Stayed there a while. Saw a beetle. Came back up. Big morning."],
        [3, "Got the paper. Read it. Headline: LOCAL GNOMES RETURN TO WORK. I've never felt so caught up."],
        [5, "Paper says raccoons have a mayor now. I'm going back inside. I'm going to stay inside until the paper is boring again."],
        [7, "I've started reading the paper on the lawn. Feels like the right thing. The ground seems... nervous. Like it's reading the business section over my shoulder."],
        [9, "Parade's coming through. I'm wearing a robe. It's my nicest robe. It's my only robe. It's a parade robe now."],
      ]);
    } });
    put(m, 'newsbox', 51, 21); mark(51, 21);
    put(m, 'birdbath', 61, 17); put(m, 'sign', 55, 17, { color: '#c88a4e' });
    check(m, 55, 17, function* (g) { yield g.say(null, '"THE FELDMANS. EST. 1971." Someone has added, in pencil: "STILL HERE."'); });
    // N5 yoga, N6 teen on the curb, N6/N7 neighbors at the property line, N7 cat mom
    put(m, 'picnicblanket', 66, 18, { color: '#9ad0f4' });
    npc(m, 'yoga', 66, 17, { look: LOOK.yoga, dir: 'down', talk: function* (g) {
      yield* staged(g, 'Kendra', [
        [1, ["Shh. Lawn yoga. The HOA allows it as long as every pose stays under 2.5 inches.", "...Lately the energy feels like a wince. Like someone stubbed a toe and is trying to be nice about it. I've switched to standing yoga."]],
        [3, "The grass is less tense today. I know because I'm less tense today, and I've decided we're connected. That's most of yoga, honestly. Deciding things are connected."],
        [7, "I put my hands on the ground and it felt... heard? Is that a feeling the ground can have? I'm putting it in my newsletter."],
        [9, "I'm leading Parade Yoga. It's yoga, but you walk. People keep telling me that's just walking. They're not wrong."],
      ]);
    } });
    npc(m, 'tyler', 79, 21, { look: LOOK.tyler, dir: 'down', talk: function* (g) {
      yield* staged(g, 'Tyler', [
        [1, ["Waiting for my ride.", "...My ride's my mom. She's inside. I can see her through the window. She can see me. We're both waiting to see who cracks first. It's about the band."]],
        [3, "Wrote a song about the gnomes. It's called 'Gnome Rights.' It's eleven minutes long. Seven of those minutes are me saying 'dental' in different voices."],
        [6, "My band got a permit to play in the park! I went to City Hall. They needed three stamps. I had none. I played them a song. They gave me a stamp to make me stop."],
        [9, "Playing the parade! On the gnome float! The gnomes asked for me specifically. They said I 'have the energy of a gnome.' Best review I've ever had."],
      ]);
    } });
    npc(m, 'ron', 82, 17, { look: { skin: 'a', hair: '#6a4a2a', shirt: '#e8a848', pants: '#4a5a3a' }, dir: 'right', talk: function* (g) {
      yield g.say('Ron', g.flag('ch2.done') ? "Don and I settled it. The line is the fence. The fence is the line. We hugged. It was awful. I'd do it again." : ["Don thinks this fence is on his property. It's on MY property. By four inches.", "Four inches, Don. FOUR. I measured with a ruler. A real ruler. Not your weird metric one."]);
    } });
    npc(m, 'don', 84, 17, { look: { skin: 'b', hair: '#2a2a2a', shirt: '#7ac8e8', pants: '#5a4a3a' }, dir: 'left', talk: function* (g) {
      yield g.say('Don', g.flag('ch2.done') ? "Ron and I made peace. We're getting matching mailboxes. Then we're going to argue about whose mailbox is better. That's how friendship works out here." : ["Ron thinks the fence is his. The fence is mine. The fence thinks nothing. It's a fence.", "We've been standing here since Tuesday. Neither of us wants to be the first to go inside. That would be conceding the fence."]);
    } });
    put(m, 'fenceV', 83, 19, { h: 4 }); mark(83, 16, 1, 4);
    npc(m, 'albright', 92, 21, { look: LOOK.albright, dir: 'down', talk: function* (g) {
      if (g.flag('suburb.buttonsReward')) {
        yield* staged(g, 'Mrs. Albright', [
          [1, "Mr. Buttons is home. He walked past me, ate dinner, and went to sleep on my coat. No hello. That's how I know he missed me."],
          [7, "Mr. Buttons has started sitting in the window and watching the park. Just watching. He's never cared about the park before. He watches it like he's reviewing it. So far: one slow blink. From him, that's a rave."],
        ]);
        return;
      }
      if (g.flag('suburb.foundButtons')) {
        yield g.emote('albright', '!');
        yield g.say('Mrs. Albright', ["He's at the FELDMANS'? In a LAUNDRY BASKET? For nine DAYS?", "...Of course he is. It's warm. They're quiet. They do a puzzle that never ends. It's his dream life. I can't compete with that.", "Thank you. Really. Take this. I made it for him, but he won't wear jewelry. He says it's 'a lot.'"]);
        yield g.give('friendship_bracelet');
        g.set('suburb.buttonsReward');
        return;
      }
      yield* staged(g, 'Mrs. Albright', [
        [1, ["Have you seen Mr. Buttons? Gray. Fluffy. Looks at you like you owe him money.", "He ran off nine days ago when the ground started humming. I've been walking his leash around the block in case he wants to get back in it. He does not, historically, want to get back in it."]],
        [3, "Still no Mr. Buttons. If you see a gray cat who looks like he's waiting for an apology, that's him. Apologize. You don't need to know what for."],
      ]);
    } });
    put(m, 'sign', 86, 21, { color: '#e8a8c8' });
    check(m, 86, 21, function* (g) { yield g.say(null, ['A poster: "LOST: MR. BUTTONS. Gray. Fluffy. Answers to nothing. Do not approach. Just tell him Mom misses him. He will pretend not to care."', 'There is a photo. Mr. Buttons is not looking at the camera on purpose.']); });
    npc(m, 'porch_cat', 92, 17, { critter: 'cat_orange', dir: 'left', talk: function* (g) { yield g.say('Orange Cat', '...Not Mr. Buttons. Different family. I get that a lot. I\'m Mrs. Pickles. I am thriving.'); } });

    // vacant lot: Bellwether Heights is coming (to a lawn near you)
    m.rect(T.PATH, 94, 12, 8, 6);
    put(m, 'sign', 97, 11, { color: '#f6f6fa', face: '#cfe0ff' });
    check(m, 97, 11, function* (g) {
      if (S(g.state) < 9) yield g.say(null, ['"FUTURE SITE OF BELLWETHER HEIGHTS. A LUMEN DEVELOPMENT. Luxury living where the park used to be."', 'The word "where" has been hastily painted over with the word "near."']);
      else yield g.say(null, ['"FUTURE SITE OF THE BELLWETHER COMMUNITY GARDEN (EAST)."', 'It\'s been repainted by hand. You can still see "LUXURY" underneath, very faintly, like a bad dream.']);
    });
    for (const [x, y] of [[95, 13], [100, 13], [95, 16], [100, 16]]) put(m, 'cone', x, y, { when: s => S(s) < 9 });
    put(m, 'dirtpile', 98, 15, { when: s => S(s) < 9 }); put(m, 'sunflower', 98, 15, { when: s => S(s) >= 9 });
    put(m, 'crate', 101, 17, {});
    npc(m, 'intern', 96, 15, { look: LOOK.intern, dir: 'down', when: s => S(s) >= 1 && S(s) < 3, wander: 1, talk: function* (g) {
      yield g.say('Lumen Intern', ["Hi! Just measuring. For no reason.", "Lumen Development Corp is committed to synergy between nature and luxury. Nature provides the location. We provide the luxury. And the parking.", "...Please don't tell my manager I talked to a turtle. It's my fourth day."]);
      yield* aside(g, 'hazel', "He smells like new carpet and fear. I don't like it. Shelly, I don't like it.");
    } });
    npc(m, 'intern2', 96, 15, { look: { ...LOOK.intern, hat: 'cap', hatColor: '#5aa85a' }, dir: 'down', when: s => S(s) >= 9, wander: 1, talk: function* (g) {
      yield g.say('Former Intern', ["Hi! Remember me? Lumen intern? I quit. I'm a volunteer gardener now. We're turning this lot into a community garden.", "Nobody here does synergy. We do tomatoes. I've never been happier. I've never been dirtier. These are connected."]);
    } });
    // the pickup truck
    put(m, 'pickup', 99, 24, { logo: true, when: s => S(s) < 3 }, 3, 1);
    check(m, 99, 24, function* (g) {
      if (S(g.state) >= 3) return;
      yield g.say(null, ['A white pickup truck, parked at the curb. LUMEN DEVELOPMENT on the door.', 'The engine is still warm. Nobody is in it. There is mud on the tires. Park mud. You know park mud.']);
      yield* aside(g, 'hazel', "...Shelly. That's a feather. Stuck in the wiper. White. With blue at the tip.");
      yield g.say('Shelly', '...');
    }, { w: 3 });

    // ============================================================ road dressing
    for (let x = 12; x <= 104; x += 11) {
      if (x > 40 && x < 46) continue;
      put(m, ['streetlight', 'lamp'], x, 22, {}); m.light(x, 22, 40);
      if (x + 5 < 104) put(m, ['streetlight', 'lamp'], x + 5, 28, {});
    }
    put(m, 'hydrant', 20, 22); put(m, 'hydrant', 74, 28); put(m, 'trashcan', 33, 28, { color: '#4e8a5a' });
    put(m, 'trashcan', 64, 22, {}); put(m, 'trashcan', 86, 28, { color: '#5a5a70' }); put(m, 'manhole', 70, 25, {});
    put(m, 'car', 30, 24, { color: '#4a7ae8' }, 3, 1); put(m, 'car', 75, 26, { color: '#e8e0c8', flip: true }, 3, 1);
    check(m, 75, 26, function* (g) { yield g.say(null, 'A beige sedan with a bumper sticker: "MY OTHER CAR IS ALSO BEIGE."'); }, { w: 2 });
    check(m, 30, 24, function* (g) { yield g.say(null, 'A blue car with a parking ticket under the wiper. Issued by: HOA SPRINKLER #7. Offense: "PARKED WHILE BLUE."'); }, { w: 2 });
    // street furniture worth examining
    check(m, 20, 22, function* (g) { yield g.say(null, 'A fire hydrant. The HOA requires all hydrants to be painted "Heritage Crimson." This one is regular red. Everyone has agreed not to bring it up.'); });
    check(m, 74, 28, function* (g) { yield g.say(null, 'A fire hydrant with an HOA ticket rubber-banded to it. Offense: "EXCESSIVE STUBBINESS." It has not appealed.'); });
    check(m, 60, 46, function* (g) { yield g.say(null, 'A fire hydrant. A dog has left it a message. The message is personal, and none of your business.'); });
    check(m, 33, 28, function* (g) { yield g.say(null, 'A recycling bin. Someone sorted the recycling, then sorted the sorting. There is a separate bag labeled "BAGS."'); });
    check(m, 64, 22, function* (g) { yield g.say(null, 'A trash can. Inside: one HOA ticket, crumpled into a perfect sphere. Somebody took their time with it. It was therapy.'); });
    check(m, 86, 28, function* (g) { yield g.say(null, 'A trash can with a brick on the lid. Taped to the brick: "NICE TRY." Taped under that, in tiny handwriting: "noted. -- r."'); });
    check(m, 80, 46, function* (g) { yield g.say(null, 'A trash can with a laminated sign: "GNOMES ARE NOT TRASH." Nobody said they were. Darlene laminated it pre-emptively.'); });
    check(m, 70, 25, function* (g) {
      yield g.say(null, 'A manhole cover stamped BELLWETHER WATER DEPT. 1931. If you stand very still, it hums the same note as the park, muffled, like a neighbor\'s TV through the wall.');
      if (g.has('rootphone')) yield g.say('The Ground', S(g.state) >= 9 ? '...still here. ...thank you for checking.' : S(g.state) >= 7 ? '...stop. please. ...(under the street, too.)' : '...ow. ...(under the street, too.)');
    });
    npc(m, 'jogger', 62, 22, { look: LOOK.jogger, dir: 'left', talk: function* (g) {
      yield* staged(g, 'Marcus', [
        [1, ["Jogging in place. Waiting for the crosswalk signal.", "...There's no signal. I know. I've been here nine days. At this point it's about principle. And cardio."]],
        [3, "Still waiting for the signal. I've lost nine pounds. I've made friends with a gnome. He also waits. We don't talk. We understand each other."],
        [9, "They're installing a real signal for the parade! It turns green in four days. I've waited nine. What's four. What's four, Marcus. Four is nothing. Breathe."],
      ]);
    } });
    npc(m, 'snail', 66, 28, { critter: 'snail', dir: 'left', talk: function* (g) { yield g.say('Snail', "I'm crossing the sidewalk. I started Tuesday. Don't rush me. I'm making excellent time."); yield* aside(g, 'shelly', 'Take your time.'); } });

    // ============================================================ lower row (Hedgerow Court)
    // S1: the bird man's house, S2: Chief Ranger Thorne's house (Pip's rescue, suburb_thorne.js)
    const s1 = house(m, 7, 41, 7, { wall: '#f2e2c0', roof: '#8a5a3a', door: '#5a7a4a' }); mark(4, 37, 7, 5);
    lockedDoor(m, s1, 7, 41, function* (g) { yield g.say(null, ['Locked. A note: "AT THE POND. BIRDS DON\'T NARRATE THEMSELVES. -- W. ABERNATHY"']); });
    const s2 = house(m, 17, 41, 7, { wall: '#f0e0c8', roof: '#c88a5a', door: '#4a64c8' }); mark(14, 37, 7, 5);
    houseDoor(m, s2, 17, 41, 'suburb_thorne', 'door', 'fromThorne');
    put(m, 'sign', 14, 43, { color: '#6a4a2a', face: '#f2e6c8' });
    check(m, 14, 43, function* (g) {
      if (S(g.state) >= 9) yield g.say(null, 'BEWARE OF DOG. Someone has crossed it out and written: "DOG HAS MOVED. DOG IS VERY HAPPY. -- B."');
      else yield g.say(null, ['BEWARE OF DOG.', 'Underneath, smaller: HE IS VERY LONG.']);
    });
    put(m, ['closed_notice', 'sign'], 19, 42, {});
    check(m, 19, 42, function* (g) {
      yield g.say(null, ['A PARK CLOSED FOR SAFETY REVIEW sign, leaning on the porch. Still in the plastic. Already signed: CHIEF RANGER THORNE.', 'There are nine more behind it.']);
      yield* aside(g, 'hazel', "Our park! He's closing OUR park! With a sign he signed at HOME!");
    });
    put(m, 'korvac_bag', 16, 43, { solid: false, when: s => S(s) < 9 });
    put(m, 'mailbox', 20, 44, { color: '#4a64c8' });
    check(m, 20, 44, function* (g) {
      if (S(g.state) >= 9) yield g.say(null, 'The tape measure is gone. The mailbox looks nervous without it.');
      else yield g.say(null, 'A mailbox: THORNE. Exactly 42 inches. Someone has taped a tape measure to the post so it can keep an eye on itself.');
    });
    put(m, 'mailbox', 4, 43, { color: '#8a5a3a' });
    put(m, 'tree', 4, 34, { seed: 21 }, 2, 1); put(m, 'tree', 21, 34, { seed: 22, leaf: 'autumn' }, 2, 1);
    put(m, 'birdhouse', 11, 43, {}); put(m, 'birdhouse', 3, 39, { roof: '#5a7a4a' });
    put(m, 'flowers', 9, 43, { seed: 5 }); put(m, 'flowers', 15, 43, { seed: 6 });
    put(m, 'flamingo', 13, 43, {});
    check(m, 13, 43, function* (g) { yield g.say(null, 'A plastic flamingo. It is not on strike. It was never asked. It has feelings about that.'); });
    // Community garden
    picket(m, 23, 37, 44, [30, 31, 32], { color: '#d8c8a0' });
    picketV(m, 23, 31, 43, { color: '#d8c8a0' }); picketV(m, 37, 31, 43, { color: '#d8c8a0' }); mark(23, 31, 1, 14); mark(37, 31, 1, 14); mark(23, 44, 15, 1);
    for (const [x, y] of [[24, 34], [24, 38], [24, 42], [27, 34], [27, 38], [27, 42]]) put(m, 'gardenbed', x, y, { w: 2, dx: -8, seed: x * y }, 0, 1), mark(x, y, 2, 1);
    const gshed = house(m, 34, 35, 3, { wall: '#b88a5a', roof: '#3a7a4a', door: '#6a4a2a', chimney: false, dormer: false });
    mark(33, 32, 3, 4); mark(34, 36);
    const shedWarp = houseDoor(m, gshed, 34, 35, 'suburb_gnome_hq', 'door', 'fromShed');
    shedWarp.when = s => s.flag('suburb.shedOpen') || S(s) >= 2;
    shedWarp.blocked = shedBlocked;
    for (let y = 38; y <= 43; y++) put(m, 'sunflower', 36, y, {});
    put(m, 'hose', 33, 43, {}); put(m, 'bucket', 29, 43, {}); put(m, 'flowerpot', 35, 38, {});
    put(m, 'bench', 33, 41, {}); m.check(33, 41, null); m.checks[m.checks.length - 1].kind = 'bench';
    check(m, 25, 34, function* (g) { yield g.say(null, g.random(['Tomatoes. Very red. Suspiciously red. The kind of red that has been talked to.', 'Zucchini. Seven of them. The sign said four. Nobody will look at you.', 'Carrots. One of them is shaped like a duck. Shelly decides that means something.'])); });
    check(m, 28, 38, function* (g) { yield g.say(null, ['Lettuce. A little card stuck in the soil: "PLOT 6 -- INES. PLEASE DO NOT TALK TO THE LETTUCE. IT\'S SHY."']); });
    P(m, 'sign', 33, 45, { color: '#7aa858' }); mark(33, 45);
    check(m, 33, 45, function* (g) { yield g.say(null, ['"GREEN SHIRE COMMUNITY GARDEN. Plot fees due. Zucchini limit: 4. We mean it this year."', 'Somebody has scratched out the 4 and written "ok fine 7."']); });
    npc(m, 'ines', 29, 39, { look: LOOK.ines, dir: 'left', wander: 1, talk: function* (g) {
      yield* staged(g, 'Ines', [
        [1, ["The soil's been humming for nine days. Put your ear to it -- go on.", "...It sounds like it's holding its breath. My tomatoes have never been better. I feel terrible about that.", "The gnomes rent the shed. Cash. Bottle caps. They're good tenants. They swept the roots."]],
        [3, "The humming's quieter since you went in Percival's house. Did you do something? You look like you did something. Turtles always look like that."],
        [5, "A raccoon came to the garden and filed a form. For one tomato. Very polite. I gave him two. He filed a thank-you form."],
        [7, "The soil sounds different now. Like someone's told it help is coming. I talk back to it. Don't tell Darlene. It's in the bylaws somewhere."],
        [9, "We're planting an acorn row along the fence. For luck. Squirrel-approved. Your friend told me which acorns. She named all of them."],
      ]);
    } });
    npc(m, 'garden_rabbit', 26, 40, { critter: 'rabbit', wander: 2, talk: function* (g) { yield g.say('Rabbit', ["I'm not in the garden. You didn't see me in the garden.", "...The lettuce invited me."]); } });
    npc(m, 'garden_mole', 35, 42, { enemyArt: 'mole', dir: 'left', talk: function* (g) {
      yield g.say('Mole', S(g.state) < 3 ? ["We're not with the gnomes. Moles are independent contractors.", "Also, the ground's been shaking our tunnels for nine days. We're thinking of unionizing. We need a name. 'Hole Local 1.' No. Workshopping."] : "We formed Hole Local 1. Membership: me. Meetings are short. Very short. I'm always in agreement.");
    } });
    npc(m, 'butterfly', 30, 33, { critter: 'butterfly_big', wander: 3, solid: false, talk: function* (g) { yield g.say(null, 'A butterfly. It lands on Shelly\'s shell for one second, then leaves. Shelly will think about this for weeks.'); } });
    // gnomes on break, a pair
    npc(m, 'gnome_break1', 28, 32, { enemyArt: 'gnome', dir: 'right', when: STRIKE, talk: function* (g) {
      yield g.say('Gnormie', ["On break. Union mandates one break per four hours of standing.", "Gnelson over there takes his break standing up. I keep telling him. That's just more standing, Gnelson."]);
    } });
    npc(m, 'gnome_break2', 29, 32, { enemyArt: 'gnome', dir: 'left', when: STRIKE, talk: function* (g) {
      yield g.say('Gnelson', ["Gnormie thinks I'm doing break wrong.", "I've been standing for forty years. I don't know how to do anything else. Sitting scares me. Look at me. I'm made for this."]);
    } });

    // HOA clubhouse + gravel lot + the 1931 bench
    const hoa = house(m, 53, 41, 11, { wall: '#ece6d8', roof: '#4a6a8a', door: '#2a3a5a', shutter: '#4a6a8a' });
    mark(48, 37, 11, 5); mark(53, 42);
    houseDoor(m, hoa, 53, 41, 'suburb_hoa', 'door', 'fromHOA');
    put(m, 'flagpole', 48, 44, { colors: ['#4a6a8a', '#f6f0e2', '#4a6a8a'] });
    put(m, 'noticeboard', 57, 44, {});
    check(m, 57, 44, function* (g) {
      yield g.say(null, ['GREEN SHIRE HOA -- NOTICES', '1. Lawns: 2.5 inches. 2. Mailboxes: 42 inches. 3. Gnomes: decorative. (Under review.) (Very much under review.)']);
      if (S(g.state) >= 3) yield g.say(null, 'Pinned on top, freshly: "3. Gnomes: STAFF. Dental: Tuesdays. -- D. Pruitt, who is fine with it."');
    });
    put(m, 'sign', 50, 44, { color: '#4a6a8a', face: '#f6f0e2' });
    check(m, 50, 44, function* (g) { yield g.say(null, ['"GREEN SHIRE HOMEOWNERS\' ASSOCIATION CLUBHOUSE. EST. 1987. COMPLIANCE IS COMMUNITY."', 'Underneath, smaller: "COMMUNITY IS COMPLIANCE." They are very proud that it works both ways.']); });
    put(m, ['bench'], 40, 40, { color: '#a8a4b8' });
    check(m, 40, 40, function* (g) {
      yield g.say(null, 'An old stone bench at the edge of the gravel lot. Carved into the seat, in beautiful, patient handwriting: "H + H. 1931."');
      yield g.say('Shelly', '...It was gravel.');
      g.heal();
      yield g.say(null, "The bench doesn't remember you. It remembers someone with your handwriting. (HP and PP restored.)");
    });
    m.phone(42, 44); mark(42, 44);
    put(m, 'bikerack', 39, 44, {}); put(m, 'trashcan', 41, 44, {});
    npc(m, 'hoa_possum', 48, 36, { critter: 'possum', dir: 'left', talk: function* (g) { yield g.say('Possum', ["Officially, there is no possum under the Clubhouse.", "I've been at every meeting since 2003. I've voted. Nobody counts it. I vote anyway. It's about the process."]); } });
    // gnomes picketing the HOA
    npc(m, 'hoa_gnome1', 51, 44, { enemyArt: 'gnome', dir: 'down', when: STRIKE, talk: function* (g) { yield g.say('Gnadine', ['GNOMES ARE NOT DECOR. I am picketing the HOA because the HOA classified us as "lawn ornaments, decorative" in 1987.', 'Thirty-seven years. I have been ornamental for thirty-seven years. I am TIRED of being ORNAMENTAL.']); } });
    npc(m, 'hoa_gnome2', 55, 44, { enemyArt: 'gnome', dir: 'down', when: STRIKE, talk: function* (g) { yield g.say('Gnathaniel', ['My sign says DENTAL NOW. My other sign says DENTAL LATER IS ALSO FINE. I\'m a moderate.']); } });
    // sprinkler squad in the HOA lot
    m.enemy('sprinkler', 41, 42, { wander: 1, encounter: 'suburb_hoa', when: SPRAYING });
    // Doug's house: the man who is always mowing
    const doug = house(m, 65, 41, 7, { wall: '#e8f0d8', roof: '#5a8a4a', door: '#8a4a3a' }); mark(62, 37, 7, 5); mark(65, 42);
    houseDoor(m, doug, 65, 41, 'suburb_doug', 'door', 'fromDoug');
    put(m, 'bench', 68, 42, { color: '#e8d8b0' });
    check(m, 68, 42, function* (g) { yield* restScript(g, "Doug's porch swing. It creaks in a friendly way. From here you can see Doug mowing. You can always see Doug mowing."); });
    npc(m, 'doug', 63, 44, { look: LOOK.doug, dir: 'right', wander: 3, talk: function* (g) {
      yield* staged(g, 'Doug', [
        [1, ["Can't talk. Lawn.", "...", "The ground's been humming. Lawn feels it. Lawn's nervous. When the lawn's nervous, it grows. So I mow. I mow so it knows somebody's there.", "Tell Linda I'm fine. I've been fine since March."]],
        [3, ["Lawn's calmer. I mow the same amount, but now it's a hobby instead of a calling.", "Linda says that's growth. I asked her not to say 'growth' near the lawn."]],
        [5, "Linda brought me a sandwich. On the lawn. We had a picnic. On my lawn. I didn't mow for twenty minutes. Twenty. I've never felt so free."],
        [7, "Something underneath is more scared this week. I can feel it in the handle. So I mow gentler. Mower's my instrument. I'm the lawn's drummer."],
        [9, "Mowing a message into the lawn for the parade. Big letters. Visible from the float. It says THANKS. I didn't say who to. The lawn knows."],
      ]);
    } });
    npc(m, 'doug_gnome', 69, 44, { enemyArt: 'gnome', dir: 'left', when: STRIKE, talk: function* (g) { yield g.say('Gnoel', ["I'm on strike from THIS lawn specifically. Doug mows around me 41 times a day.", "Forty-one. I counted. I'm dizzy. I'm ceramic and I'm dizzy."]); } });
    // Spike's house
    const spikeH = house(m, 75, 41, 7, { wall: '#f4e4f0', roof: '#a84a6a', door: '#f2c43a', shutter: '#a84a6a' }); mark(72, 37, 7, 5); mark(75, 42);
    houseDoor(m, spikeH, 75, 41, 'suburb_spike', 'door', 'fromSpike');
    P(m, 'sign', 73, 44, { color: '#a84a6a', face: '#fff2b0' }); mark(73, 44);
    check(m, 73, 44, function* (g) { yield g.say(null, '"BEWARE OF HEDGEHOG (RETIRED)."'); yield* aside(g, 'spike', "Retired from showing. Not from being bewared of."); });
    put(m, 'bush', 72, 43, { flowers: '#f2d24a', size: 0.7 }); put(m, 'bush', 78, 43, { flowers: '#f2d24a', size: 0.7 });
    npc(m, 'mrs_pickles2', 77, 44, { critter: 'cat', dir: 'left', talk: function* (g) { yield g.say(null, 'A gray cat sunning itself. It looks like it might be Mr. Buttons. It is not. Its name tag says "STEVE." Hazel goes very still, then decides it\'s fine.'); } });
    // Pam's garage sale (shop)
    const pam = house(m, 85, 41, 7, { wall: '#fce8d0', roof: '#d86a5a', door: '#4a7a8a' }); mark(82, 37, 7, 5);
    lockedDoor(m, pam, 85, 41, function* (g) { yield g.say(null, 'Locked. A sign: "SALE IS IN THE DRIVEWAY. EVERYTHING INSIDE IS ALSO FOR SALE BUT I\'M NOT READY TO TALK ABOUT IT."'); });
    put(m, ['table', 'picnic'], 83, 44, {}); put(m, ['table', 'picnic'], 87, 44, {});
    put(m, 'crate', 89, 43, { stack: 2 }); put(m, 'bicycle', 81, 44, { color: '#7a5aa8' }); put(m, 'cooler', 88, 45, {});
    check(m, 89, 43, function* (g) {
      yield g.say(null, ["A box marked FREE: GARY'S STUFF. (TAKE IT. PLEASE.)", 'It contains one shoe and a lot of feelings.']);
      yield* aside(g, 'hazel', '...Gary.');
      if (g.inParty('hazel')) { yield g.wait(0.6); yield g.say('Hazel', "Different Gary. ...Yeah. Different Gary. Steven, I'm fine."); }
    });
    npc(m, 'pam', 85, 44, { look: LOOK.pam, dir: 'down', talk: function* (g) {
      yield* staged(g, 'Pam', [
        [1, "Garage sale! Prices are firm. Prices are negotiable. Prices are a construct. Gary priced everything. Gary priced a single sock at forty dollars. Gary was going through something."],
        [3, "Garage sale's still on. It's been on since Tuesday. I keep finding more of Gary's stuff. He had a lot of stuff. He had nine slingshots. Why, Gary."],
        [9, "Last day of the sale! Everything's half off! Except the box of Gary's stuff. That's free. That has always been free. Please."],
      ]);
      yield g.shop('suburb_garagesale');
    } });
    // the tot lot
    put(m, 'swings', 96, 36, {}, 3, 1); put(m, 'slide', 101, 35, {}, 2, 1);
    put(m, 'hopscotch', 93, 41, { digits: true }); put(m, 'chalk', 99, 43, { seed: 9 }); put(m, 'skateboard', 92, 44, {});
    m.bench(101, 40); mark(101, 40);
    P(m, 'sign', 91, 31, { color: '#5aa85a' }); mark(91, 31);
    check(m, 91, 31, function* (g) { yield g.say(null, '"GREEN SHIRE TOT LOT. Children must be accompanied by an adult. Adults must be accompanied by patience."'); });
    npc(m, 'mason', 94, 38, { look: { kid: true, skin: 'a', hair: '#e0b040', shirt: '#7ac8e8', pants: '#4a4a6a' }, wander: 2, talk: function* (g) {
      yield* staged(g, 'Mason', [
        [1, ["I'm building a sandcastle for the gnomes. It has a dentist in it.", "The sandbox is humming. If you put your ear on it, it sounds like it bumped its knee. My mom says that's the wind. The wind doesn't have knees. I've asked the wind."]],
        [3, "The sandbox still hums, but softer. like my dad in the car when he doesn't know the words but refuses to turn it off."],
        [9, "I'm in the parade! I'm a gnome! My mom made my hat! It's not as pointy as a real gnome's hat. The gnomes said it's fine. They said 'solidarity.'"],
      ]);
    } });
    npc(m, 'priya', 98, 41, { look: { skin: 'c', hair: '#1a1a1a', hairStyle: 'long', shirt: '#f2c43a', pants: '#3a5a8a' }, dir: 'left', talk: function* (g) {
      yield g.say('Priya', S(g.state) < 3 ? ["Jen thinks the gnomes are right. I think the gnomes are right but they should've sent a memo first.", "Jen says you can't send a memo when you're a gnome. She's got a point. Where would they get the stamps?"] : ["Jen and I are on the gnome dental committee now. Jen does the teeth. I do the memos. Finally. Memos."]);
    } });
    npc(m, 'jen', 97, 41, { look: { skin: 'a', hair: '#c86a3a', hairStyle: 'bun', shirt: '#9ad08a', pants: '#5a4a6a' }, dir: 'right', talk: function* (g) {
      yield g.say('Jen', S(g.state) < 3 ? ["Priya thinks they should've sent a memo. A memo! They're GNOMES. They have DENTAL ISSUES.", "...Okay, they're painted teeth. Painted teeth still deserve a professional, Priya."] : ["Priya and I are on the gnome dental committee. Turns out a dentist will absolutely do ceramic. It's just polishing. Ceramic is the easiest patient they've ever had."]);
    } });
    // ============================================================ Korvac Krisps (free samples; the people who eat them agree with everything)
    const KRISPS = s => S(s) < 9;
    put(m, 'korvac_bag', 55, 19, { solid: false, when: KRISPS });
    npc(m, 'krisps_ted', 54, 19, { look: { skin: 'c', hair: '#3a2a1a', hairStyle: 'short', shirt: '#e8c84a', pants: '#4a5a7a' }, dir: 'down', talk: function* (g) {
      if (S(g.state) >= 9) { yield g.say('Ted', "I stopped eating those chips. Yesterday I disagreed with a man about mulch. Out loud. It felt AMAZING. I'm going to do it again today."); return; }
      yield g.say('Ted', "Want a Krisp? Free sample. A guy at the park was handing them out. Whatever you're about to say: sounds good!");
      yield g.say('Shelly', "They're closing the park.");
      yield g.say('Ted', 'Sounds good!');
      if (g.inParty('pip')) yield g.say('Pip', "(whispering) His eyes are doing a screensaver. That's the chips. I know that look. I had that look in the vending machine.");
      else yield* aside(g, 'hazel', 'Shelly. His eyes are doing a screensaver.');
    } });
    put(m, 'korvac_bag', 101, 44, { solid: false, flip: true, when: KRISPS });
    npc(m, 'krisps_corinne', 100, 43, { look: { skin: 'b', hair: '#c88a3a', hairStyle: 'long', shirt: '#7ab8d8', pants: '#3a3a5a' }, dir: 'left', talk: function* (g) {
      if (S(g.state) >= 9) { yield g.say('Corinne', "I've stopped eating those chips. Bodhi asked for a pony and I said no. He cried. It was beautiful. I'm back."); return; }
      yield g.say('Corinne', "Oh, hi! Are you selling something? Sounds good! Are you NOT selling something? Also sounds good!");
    } });
    npc(m, 'krisps_bodhi', 99, 43, { look: { kid: true, skin: 'a', hair: '#e0c070', shirt: '#d84a4a', pants: '#4a6ac8' }, dir: 'right', talk: function* (g) {
      if (S(g.state) >= 9) { yield g.say('Bodhi', "No ponies. Mom's back to normal. ...I missed her. Don't tell her. Actually, tell her."); return; }
      yield g.say('Bodhi', 'Mom, can I have a pony?');
      yield g.say('Corinne', 'Sounds good!');
      yield g.say('Bodhi', "(to you:) That's four ponies this week. None have arrived. But I have it in writing. ...She's been weird since the chips. I don't love it.");
    } });

    // Lilac Lane / east dressing
    put(m, 'streetsign', 103, 29, { text: 'LILAC LN' }); put(m, 'streetsign', 44, 45, { text: 'HEDGEROW CT' });
    for (let x = 20; x <= 100; x += 12) { if (Math.abs(x - 46) < 3) continue; put(m, ['streetlight', 'lamp'], x, 51, {}); m.light(x, 51, 40); }
    put(m, 'hydrant', 60, 46); put(m, 'trashcan', 80, 46, {});
    npc(m, 'rhonda', 70, 46, { look: LOOK.rhonda, dir: 'left', wander: 4, talk: function* (g) {
      yield* staged(g, 'Rhonda', [
        [1, ["Mail! Mail for everyone! Except the gnomes. Picket signs are not considered mail. I checked the regulations. I checked them twice. Gnorbert wanted to mail one to the HOA.", "The sprinklers have been ticketing my bag. My BAG. It's federal. You can't ticket federal."]],
        [3, ["The gnomes got a letter today! From a dentist! First letter they ever got! They all held it at once. It took nine of them. Nobody wanted to let go."]],
        [5, "Letter today for 'RACCOON MUNICIPAL GOVERNMENT, c/o STORM DRAIN 4, DOWNTOWN.' I don't go downtown. I stood at the edge of my route and threw it. Gently. With respect."],
        [7, "Package for Percival Plumb. It's from a duck sanctuary. It's 40 pounds. It's quacking. I think it's a thank-you."],
        [9, "Parade mail! Parade mail! Everyone's getting a little card that says 'COME TO THE PARADE.' Even the gnomes. Especially the gnomes. I hand-delivered theirs. On my knees. Respect."],
      ]);
    } });
    // mail-carrier's competition
    npc(m, 'crow', 88, 46, { critter: 'crow', dir: 'left', talk: function* (g) { yield g.say('Crow', ["Caw. I collect shiny things. I've collected 14 HOA tickets. Not shiny. But laminated. That's shiny's serious cousin."]); } });

    // ============================================================ south: the approach from the park
    // bridge over the creek
    for (const y of [65, 66, 67]) P(m, 'dock', 46, y, { w: 4, dx: -8, dy: -16 });
    put(m, 'reeds', 45, 64); put(m, 'reeds', 50, 68);
    // entrance
    P(m, 'sign', 51, 72, { color: '#5a8a4a', face: '#f6f0e2' }); mark(51, 72);
    check(m, 51, 72, function* (g) { yield g.say(null, ['"WELCOME TO GREEN SHIRE. A COMPLIANT COMMUNITY. EST. 1987."', '"Please enjoy responsibly. Please enjoy at a reasonable volume. Please enjoy between 8am and 8pm."']); });
    m.phone(44, 71); mark(44, 71);
    m.bench(51, 70); mark(51, 70);
    put(m, 'lamp', 45, 74, {}); put(m, 'lamp', 50, 74, {});
    P(m, 'sign', 44, 53, { color: '#c88a4e' }); mark(44, 53);
    check(m, 44, 53, function* (g) { yield g.say(null, ['"LAWN HEIGHT LIMIT: 2.5 INCHES. VIOLATORS WILL BE SPRINKLED."', 'Someone has added a sticker: "AND GNOMES? WHO SPRINKLES THE GNOMES?"']); });
    // ambush sprinkler
    npc(m, 'ambush_spr', 50, 53, { enemyArt: 'sprinkler', dir: 'left', when: s => !s.flag('suburb.ambush') && S(s) < 3, talk: ambush });
    m.trigger(46, 53, 4, 1, ambush, { once: 'suburb.ambushT', when: s => s.flag('ch2.started') && !s.flag('suburb.ambush') && S(s) < 3 });
    // Bix's lemonade stand
    npc(m, 'bix', 51, 57, { look: LOOK.bix, dir: 'left', talk: function* (g) {
      yield* staged(g, 'Bix', [
        [1, ["Lemonade! Ice cold! Ten coins! Or, during the gnome strike, eleven coins. Supply and demand. The demand is me.", "I'm donating one coin per cup to the gnome strike fund. I'm keeping the other ten. For the business."]],
        [3, "The strike's over! I'm donating to the gnome dental fund now. One coin per cup. A dentist charges a LOT for ceramic. I'm going to need to sell a lot of lemonade."],
        [5, "A raccoon bought six lemonades and paid with a check. A CHECK. From the 'Raccoon Municipal Treasury.' I'm putting it on my wall."],
        [9, "Parade special: lemonade with a little umbrella! The umbrella is a leaf. I'm calling it 'organic.'"],
      ]);
      yield g.shop('suburb_lemonade');
    } });
    put(m, ['umbrellatable', 'cafetable'], 53, 57, { color: '#f2d24a' }, 2, 1);
    P(m, 'sign', 54, 55, { color: '#f2d24a', face: '#fffbe8' }); mark(54, 55);
    check(m, 54, 55, function* (g) { yield g.say(null, '"LEMONADE 10c. PRICES SUBJECT TO MARKET FORCES. THE MARKET IS BIX. -- BIX"'); });
    put(m, 'cooler', 52, 58, {});
    // kite tree + kid
    put(m, 'kitetree', 38, 57, {}, 2, 1);
    npc(m, 'owen', 39, 59, { look: { kid: true, skin: 'd', hair: '#1a1a1a', shirt: '#e84a52', pants: '#3a3a5a' }, dir: 'up', talk: function* (g) {
      yield* staged(g, 'Owen', [
        [1, ["My kite's been in that tree for nine days. It's fine. It lives there now.", "Every morning I come say hi. It waves. It's the wind. I know it's the wind. Still."]],
        [3, "Hedgehog! You're the hedgehog from the dog show! My grandma has a picture of you! You were wearing a ribbon! You looked like a king!"],
        [7, "My kite came down by itself last night. Just let go and floated down to me. My dad says the wind changed. I think the tree finally decided I was ready."],
      ]);
      if (g.inParty('spike') && S(g.state) >= 3) yield g.say('Spike', "...Small Mammal Exhibition. Not a dog show. But: a king. Yes. Accurate. Tell your grandmother I said hello. With dignity.");
    } });
    // picnic grounds (west)
    put(m, 'picnic', 20, 58, {}, 3, 1); put(m, 'picnic', 26, 64, {}, 3, 1); put(m, 'picnic', 12, 63, {}, 3, 1);
    put(m, 'picnicblanket', 18, 68, { color: '#e84a52' }); put(m, 'trashcan', 23, 61, {});
    P(m, 'sign', 16, 60, { color: '#c88a4e' }); mark(16, 60);
    check(m, 16, 60, function* (g) { yield g.say(null, '"GREEN SHIRE COMMUNITY PICNIC GROUNDS. NO GLASS. NO GOOSE. (WE MEAN IT ABOUT THE GOOSE.)"'); });
    npc(m, 'grandpa_lou', 23, 57, { look: { skin: 'b', hair: '#e8e8e8', hairStyle: 'bald', shirt: '#e8a848', pants: '#6a5a4a', accentStyle: 'vest', accent: '#8a5a3a' }, dir: 'down', talk: function* (g) {
      yield* staged(g, 'Grandpa Lou', [
        [1, ["Picnic for one. My family's coming at noon. They said noon. Noon was a while ago. It was Tuesday.", "...I like the quiet. Have a deviled egg. You can't, you're a turtle. Have a look at a deviled egg."]],
        [3, ["My grandkids came! I offered them deviled eggs. They asked what was wrong with them.", "Nothing's wrong with them. They've been in the sun since Tuesday. They're seasoned. So am I."]],
        [9, "I've been to every Bellwether Day parade since 1958. This one's going to be the best one. I can feel it in my knees. My knees are never wrong. They're usually sore."],
      ]);
    } });
    npc(m, 'pic_dog', 24, 66, { critter: 'dog_small', wander: 2, talk: function* (g) { yield g.say('Biscuit', ['Bark! Bark! (I am a good dog.)', '(The ground is sad. I licked it. That didn\'t help. I tried.)']); } });
    // the croquet set nobody finished
    check(m, 8, 57, function* (g) { yield g.say(null, 'An abandoned croquet game. One ball is very close to the wicket. Someone walked away at the most dramatic moment possible.'); });
    put(m, 'pebbles', 8, 57, {}); put(m, 'stump', 30, 70, {}); put(m, 'log', 7, 70, {}, 2, 1);
    m.present(5, 73, 'lucky_dice', 'suburb.p_dice');
    mark(5, 73);
    // pond + creek (east)
    for (const [x, y] of [[97, 56], [105, 57], [99, 61], [104, 60]]) put(m, ['cattails', 'reeds'], x, y, {});
    for (const [x, y] of [[100, 57], [102, 58]]) P(m, 'lilypad', x, y, { flower: (x & 1) === 0 });
    npc(m, 'pond_duck1', 95, 55, { critter: 'duck', dir: 'right', talk: function* (g) {
      yield g.say('Duck', "Quack. (Not THAT Quack. Different duck. Common mistake.)");
      if (S(g.state) < 7) yield g.say('Shelly', '...Not Quack.');
    } });
    npc(m, 'pond_duck2', 94, 56, { critter: 'duckling', dir: 'right', talk: function* (g) { yield g.say('Duckling', "Peep. (I heard about the white duck. Everyone's looking for her. I'm looking too. I'm very small, so I'm looking at the bottom of things.)"); } });
    npc(m, 'abernathy', 93, 53, { look: LOOK.abernathy, dir: 'right', talk: function* (g) {
      yield* staged(g, 'Mr. Abernathy', [
        [1, () => (function* () {
          yield g.say('Mr. Abernathy', g.random([
            ["Shh. Here we observe the common sparrow, in its natural habitat: a birdbath purchased from a catalog in 2006, on sale.", "The sparrow bathes. It is unaware it is being narrated. It would be horrified."],
            ["And here... the crow. Proud. Intelligent. Currently eating a parking ticket.", "Nature is not always beautiful. Sometimes it is just a crow eating a parking ticket."],
            ["The ducks here are not the duck you seek. I can tell by your face. I've watched birds for forty years. I've watched faces for longer.", "...A white duck, you said? With blue tips? I saw one fly over. Tuesday night. South. Fast. Something with headlights behind her. No -- headlights OFF. The way you'd follow something you didn't want to scare. Or did."],
          ]));
        })()],
        [3, ["The hedgehog joins the turtle and the squirrel. An unlikely alliance.", "In the wild, such a group would not survive a single afternoon. In the suburbs, they may yet change everything. Narration ends. I'm getting a sandwich."]],
        [4, ["A goose with a crown. I have waited my whole life for that sentence. I missed it. I was at the dentist.", "...Same dentist as the gnomes, it turns out. Small world. Very small waiting room."]],
        [7, ["A white duck with blue wingtips. Back. Alive. I heard.", "I've written it down in my log. Forty years of logs. That's the best entry. I underlined it. I never underline."]],
        [9, ["And here... the parade. The rarest migration of all.", "Gnomes. A goose in a sash. Pigeons in formation. A turtle at the front, setting the pace. Nobody minds the pace.", "Narration ends. I'm going to watch this one without talking. I think I've earned it."]],
      ]);
    } });
    put(m, 'bench', 95, 53, {}); mark(95, 53);
    m.check(95, 53, null); m.checks[m.checks.length - 1].kind = 'bench';
    put(m, 'birdbath', 89, 52, {}); put(m, 'birdhouse', 87, 53, {});
    npc(m, 'sparrow', 90, 53, { critter: 'sparrow', solid: false, wander: 2, talk: function* (g) { yield g.say('Sparrow', "Tweet. (I am being narrated. I am horrified. I am taking my bath anyway.)"); } });
    npc(m, 'frog', 58, 64, { critter: 'frog', talk: function* (g) { yield g.say('Frog', ['Ribbit. The creek has been very quiet. The creek used to talk to me. Now it just winces when it hits a rock.', "I've started moving the rocks. Gently. Small frog. Big rocks. Long week."]); } });
    put(m, 'rock', 106, 55, { size: 1.3 }); put(m, 'rock', 107, 59, {}); put(m, 'mushroom', 105, 61, {});
    check(m, 106, 57, function* (g) {
      yield g.say(null, 'A little spring, bubbling up between the rocks. The water is cold. Underneath the bubbling there\'s a hum, like a held note.');
      if (g.has('rootphone')) {
        yield g.say(null, 'Shelly holds the Rootphone near the spring. It crackles.');
        yield g.say('The Ground', S(g.state) >= 9 ? '...better. thank you. ...better.' : S(g.state) >= 7 ? '...stop. please. ...they want to take out my heart.' : '...ow.');
      }
    });
    m.present(107, 73, 'rain_boots', 'suburb.p_boots'); mark(107, 73);
    // the garden-gnome rest stop on the bridge path
    put(m, 'gnome', 55, 70, { when: RETURNED });
    check(m, 55, 70, function* (g) {
      if (RETURNED(g.state)) yield g.say(null, 'A gnome at the edge of the lawn, facing the park. He chose this direction. He says nothing. He looks content.');
      else yield g.say(null, 'Just grass. A sign stuck in it, very small: "GONE TO PICKET. BACK SOON. -- GNOMEO"');
    });

    // ============================================================ hidden things
    m.present(24, 4, 'sports_socks', 'suburb.p_socks'); mark(24, 4);
    m.present(36, 32, 'birdseed', 'suburb.p_seed'); mark(36, 32);
    m.present(102, 4, 'sweatband', 'suburb.p_band'); mark(102, 4);
    check(m, 4, 4, function* (g) {
      yield g.say(null, 'Behind the purple house, half buried in the lavender: a hand-drawn map of the park. The Old Oak is circled three times. Next to it: "LISTEN HERE?"');
    });

    // ============================================================ wildlife + enemies
    m.spawns([{ x: 23, y: 3, w: 17, h: 6 }], [['gnome', 2], ['chihuahua', 2], ['hoaflyer', 1]], 2);
    m.spawns([{ x: 47, y: 23, w: 50, h: 5 }], [['hoaflyer', 3], ['leafblower', 1]], 2);
    m.spawns([{ x: 44, y: 3, w: 50, h: 6 }], [['mole', 2], ['chihuahua', 2], ['gnome', 1]], 2);
    m.spawns([{ x: 90, y: 31, w: 12, h: 14 }], [['leafblower', 2], ['chihuahua', 1], ['hoaflyer', 1]], 2);
    m.spawns([{ x: 4, y: 53, w: 34, h: 20 }], [['mole', 3], ['chihuahua', 2], ['gnome', 1]], 3);
    m.spawns([{ x: 58, y: 52, w: 34, h: 20 }], [['chihuahua', 2], ['mole', 2], ['leafblower', 1], ['sprinkler', 1]], 3);
    m.enemy('gnome', 40, 34, { encounter: 'suburb_gnomes', wander: 2, when: STRIKE });
    m.enemy('sprinkler', 75, 60, { encounter: 'suburb_saturday', wander: 2, when: SPRAYING });
    m.enemy('chihuahua', 84, 66, { encounter: 'suburb_yard', wander: 3 });
    m.enemy('gnome', 28, 6, { encounter: 'suburb_mixed', wander: 3, when: STRIKE });

    // ============================================================ ambient life (art-director fill pass)
    // parked cars along both streets
    for (const [x, y, c, f] of [[14, 23, '#e84a52', false], [52, 26, '#7ac88a', true], [88, 23, '#f2c43a', false], [22, 47, '#9a7ac8', true], [40, 50, '#e8e0c8', false], [70, 47, '#4a64c8', false], [96, 50, '#3a3a4a', true]])
      put(m, 'car', x, y, { color: c, flip: f }, 3, 1);
    check(m, 52, 26, function* (g) { yield g.say(null, 'A green hatchback. On the dashboard, a bobblehead gnome holding a tiny sign: "SOLIDARITY." It nods along with you.'); }, { w: 2 });
    check(m, 40, 50, function* (g) { yield g.say(null, 'A cream-colored car with a sunshade in the windshield. The sunshade says "COMPLIANT." Darlene\'s car. Obviously.'); }, { w: 2 });
    // ice-cream truck (stand-in) + vendor
    put(m, 'pickup', 82, 50, { color: '#fffbe8' }, 3, 1);
    npc(m, 'icecream', 84, 51, { look: { skin: 'b', hairStyle: 'curly', hair: '#5a3a2a', shirt: '#fffbe8', apron: '#f07a9a', hat: 'visor', hatColor: '#f07a9a' }, dir: 'down', talk: function* (g) {
      yield* staged(g, 'Dolores', [
        [1, ["Ice cream! ...I'm out of ice cream. The sprinklers ticketed my freezer for 'excessive chill.' It's been unplugged since Tuesday.", "I'm still playing the song, though. You can't stop the song. The song is the job."]],
        [3, "Freezer's back on! Flavor of the week: Lavender. A nice man in a lab coat asked for it. Through the mail slot. I don't know who else is going to buy it. I made forty gallons."],
        [9, "Parade flavor: Gnome Mint. It's mint. It's green. The gnomes said it 'captures the spirit.' I'm donating a scoop to every gnome. They can't eat it. They like to hold it."],
      ]);
    } });
    // kids on bikes, dog walker
    npc(m, 'bikekid1', 60, 28, { look: { kid: true, skin: 'c', hairStyle: 'short', hair: '#2a1a1a', shirt: '#4ab8e8', pants: '#3a3a5a', hat: 'bikehelmet', hatColor: '#e84a52' }, wander: 4, talk: function* (g) {
      yield g.say('Dev', S(g.state) < 3 ? ["I'm on patrol. Bike patrol. For the gnomes. If I see the white truck I ring my bell.", "I've rung my bell 200 times. Mostly at squirrels. Sorry, ma'am."] : "Bike patrol's over. I'm just riding now. I still ring the bell at squirrels. Sorry, ma'am. It's muscle memory.");
    } });
    npc(m, 'bikekid2', 36, 46, { look: { kid: true, skin: 'a', hairStyle: 'pigtails', hair: '#e8b048', shirt: '#f07a9a', dress: '#7a4aa8', hat: 'bikehelmet', hatColor: '#4ab8e8' }, wander: 3, talk: function* (g) {
      yield g.say('Maddie', ["My helmet has a sticker that says SAFETY FIRST. My second sticker says SAFETY SECOND. My mom didn't think that one was funny.", "Is your shell a helmet? Is it a helmet for your whole body? That's the best idea I've ever heard."]);
    } });
    npc(m, 'dogwalker', 58, 45, { look: { skin: 'd', hairStyle: 'ponytail', hair: '#2a1a1a', shirt: '#e8a848', pants: '#3a4a6a', glasses: 'sun' }, dir: 'right', talk: function* (g) {
      yield g.say('Keisha', S(g.state) < 3 ? ["Pretzel won't walk on the grass. Grass hums now. He's a sidewalk dog until further notice.", "I've been walking him up and down this sidewalk for nine days. He's very fit. I'm very bored."] : "Pretzel walked on the grass today! One paw. Then he looked at me like I'd tricked him. We'll get there.");
    } });
    npc(m, 'pretzel', 59, 45, { critter: 'dog_small', wander: 1, talk: function* (g) { yield g.say('Pretzel', ['Arf! (Sidewalk good. Grass loud.)', '(You are a turtle. You are allowed on grass. You are very brave.)']); } });
    // cul-de-sac play
    put(m, 'chalk', 9, 49, { seed: 3 }); put(m, 'hopscotch', 14, 48, {}); put(m, 'skateboard', 7, 51, { color: '#4ab8e8' });
    put(m, 'flagpole', 4, 46, { colors: ['#f07a2a', '#f6f0e2'] });
    check(m, 4, 46, function* (g) { yield g.say(null, 'A pole with a milk crate zip-tied to the top. A basketball hoop, technically. The net is a sock.'); });
    npc(m, 'hockey1', 10, 48, { look: { kid: true, skin: 'b', hairStyle: 'buzz', hair: '#3a2a1a', shirt: '#e84a52', pants: '#3a3a5a', hat: 'cap', hatColor: '#3a3a5a' }, dir: 'right', talk: function* (g) {
      yield g.say('Jordan', "We're playing street hockey. The puck is a gnome-shaped rock. Don't tell the gnomes. It's a rock. It's just shaped like a gnome. Theo, don't look at me like that.");
    } });
    npc(m, 'hockey2', 14, 50, { look: { kid: true, skin: 'd', hairStyle: 'afro', hair: '#1a1a1a', shirt: '#7ac88a', pants: '#3a4a6a' }, dir: 'left', talk: function* (g) {
      yield g.say('Theo', "Jordan says the puck is a rock shaped like a gnome. I say it's a gnome shaped like a rock. One of us is going to have to apologize to someone.");
    } });
    // backyards on the court side
    put(m, 'sprinkler', 52, 33, {});
    npc(m, 'sprinklerkid', 51, 34, { look: { kid: true, skin: 'a', hairStyle: 'curly', hair: '#c86a3a', shirt: '#f2d24a', pants: '#4a64c8' }, wander: 1, talk: function* (g) {
      yield g.say('Lucy', S(g.state) < 3 && !g.flag('suburb.valveOff') ? ["I'm running through the sprinkler! It keeps giving me tickets! I have nineteen! I'm going to frame them!"] : ["The sprinkler stopped giving tickets. Now it's just water. I miss the tickets a little. Water doesn't care about you."]);
    } });
    put(m, 'umbrellatable', 62, 32, { color: '#4ab8e8' }, 2, 1); put(m, 'cooler', 64, 33, {});
    npc(m, 'sunbather', 63, 34, { look: { skin: 'a', hairStyle: 'bald', hair: '#c8a080', shirt: '#f4f4f8', stripes: '#e84a52', pants: '#4ab8e8', glasses: 'sun' }, dir: 'down', talk: function* (g) {
      yield g.say('Ray', ["I'm Doug's brother. Ray. I'm visiting. I've been visiting since March. Same as Doug's been mowing since March. We're a March family.", "Doug mows around me. I don't move. It's the closest we've ever been."]);
    } });
    npc(m, 'bigdog', 70, 34, { critter: 'dog_big', wander: 2, talk: function* (g) { yield g.say('Moose', ['WOOF. (I am a big dog. I live with Doug. I protect the lawn.)', '(From what? I don\'t know. Lately something underneath. I lie on it so it feels less alone.)']); } });
    for (const [x, y] of [[74, 33], [76, 33], [78, 33]]) put(m, 'cone', x, y, { solid: false });
    put(m, 'papers', 76, 35, {});
    check(m, 76, 35, function* (g) {
      yield g.say(null, ['A tiny agility course in Gloria\'s backyard: three cones, a little ramp, and a hand-lettered card:', '"SPIKE: PERSONAL BEST 11.4 SEC (2015). CURRENT: DECLINES TO PARTICIPATE."']);
      yield* aside(g, 'spike', "I don't decline. I abstain. With dignity. There's a difference. The difference is how you hold your face.");
    });
    put(m, 'leafpile', 86, 33, { color: '#e8a848' }); put(m, 'leafpile', 88, 34, {});
    npc(m, 'raker', 87, 33, { look: { skin: 'c', old: true, hairStyle: 'bald', beard: 'full', hair: '#d0d0d0', shirt: '#8a5a3a', pants: '#4a4a3a', hat: 'cowboy', hatColor: '#8a6a3a' }, dir: 'left', talk: function* (g) {
      yield* staged(g, 'Earl', [
        [1, ["Raking. It's not fall. These leaves came down Tuesday. All of them. Every tree on the court let go at once.", "Trees don't do that unless something's wrong at the root. My granddad said that. He was a tree surgeon. Also a regular surgeon. Busy man."]],
        [3, "Leaves stopped falling. I'm still raking. My wife says I'm moving the same pile back and forth. I told her that's called 'maintenance.' She told me that's called 'Earl.'"],
        [7, "Something under the street feels... braced. Like before a shot at the doctor. My granddad would've known the word for it."],
      ]);
    } });
    // north backyards
    npc(m, 'laundry', 33, 7, { look: { skin: 'a', hairStyle: 'bun', hair: '#8a6a4a', shirt: '#d8c8a8', pants: '#8a7a5a', apron: '#e8e0c8' }, dir: 'right', talk: function* (g) {
      yield g.say('Mrs. Henderson', ["We're not home. We're at our timeshare. This is a hologram of me hanging laundry.", "...Eleven beige shirts. Yes. They're all his. He says beige is 'a commitment.' Forty years. He was right. Don't tell him."]);
    } });
    put(m, 'swings', 80, 5, {}, 3, 1);
    npc(m, 'swingkid', 81, 6, { look: { kid: true, skin: 'b', hairStyle: 'ponytail', hair: '#2a1a1a', shirt: '#9ad0f4', pants: '#7a4aa8' }, dir: 'down', talk: function* (g) {
      yield g.say('Ava', S(g.state) < 3 ? ["When I swing really high I can see the park. The trees there are all leaning a little. Like they're listening to something under them."] : ["When I swing really high I can see the park. The trees are standing up straight again. I don't know why that makes me so happy."]);
    } });
    npc(m, 'fencecat', 48, 8, { critter: 'cat_orange', dir: 'right', talk: function* (g) { yield g.say('Cat', "Mrrp. (I am on the fence. I am always on the fence. It's a lifestyle.)"); } });
    npc(m, 'sq_tree1', 72, 4, { critter: 'squirrel', wander: 2, talk: function* (g) { yield g.say('Squirrel', 'Chk chk! (Hazel! It\'s Hazel! The one who named an acorn Steven! You\'re famous up here!)'); yield* aside(g, 'hazel', "I'm FAMOUS? ...Steven's famous. I'm adjacent."); } });
    npc(m, 'sq_tree2', 90, 6, { critter: 'chipmunk', wander: 2, talk: function* (g) { yield g.say('Chipmunk', "I'm not a squirrel. Everyone thinks I'm a squirrel. I have STRIPES. No squirrel has ever earned a stripe."); } });
    // south meadow
    npc(m, 'angler', 66, 62, { look: { skin: 'a', old: true, hairStyle: 'short', hair: '#c8c8c8', shirt: '#6a8a5a', pants: '#5a5a4a', hat: 'sunhat', hatColor: '#d8c890', accentStyle: 'vest', accent: '#8a7a4a' }, dir: 'down', talk: function* (g) {
      yield* staged(g, 'Mel', [
        [1, ["Catch and release. Mostly release. Mostly I haven't caught anything since 1996.", "The creek's been running backwards a little, some nights. Just a little. Like it changed its mind."]],
        [3, "Caught a sprinkler head. Released it. It wrote me a ticket on the way down."],
        [9, "Caught a fish today! First one since '96. Let it go right away. Felt like the right week for letting things go."],
      ]);
    } });
    npc(m, 'creekduck', 82, 63, { critter: 'duck_swim', dir: 'left', talk: function* (g) { yield g.say('Duck', 'Quack. (Is it true about the white duck? She said good morning to me once, from all the way across the creek. I\'m saving one for her.)'); } });
    npc(m, 'pondturtle', 95, 58, { critter: 'turtle_small', dir: 'left', talk: function* (g) {
      yield g.say('Little Turtle', '...Hello. ...Are you... also... a turtle?');
      yield g.say('Shelly', 'Yes.');
      yield g.say('Little Turtle', '...Good. ...That was... a good... conversation.');
    } });
    npc(m, 'birder2', 98, 66, { look: { skin: 'c', hairStyle: 'long', hair: '#5a3a2a', shirt: '#7a9a6a', pants: '#6a5a4a', glasses: true, hat: 'sunhat', hatColor: '#c8b888', backpack: '#8a6a3a' }, dir: 'up', talk: function* (g) {
      yield g.say('Grace', ["I'm Mr. Abernathy's rival. He narrates. I just watch. Silently. Like a professional.", "...Mallard. Two o'clock. Did you see that? That was a GREAT mallard. Sorry. Sorry. Silently."]);
    } });
    npc(m, 'butterfly2', 75, 70, { critter: 'butterfly_big', wander: 3, solid: false, talk: function* (g) { yield g.say(null, 'A butterfly. It circles Hazel twice. Hazel holds perfectly still for the first time all day.'); } });
    npc(m, 'butterfly3', 60, 58, { critter: 'butterfly_big', wander: 3, solid: false, talk: function* (g) { yield g.say(null, 'A butterfly lands on the path, reads the lawn-height sign, and leaves without comment.'); } });
    npc(m, 'jogger2', 70, 56, { look: { skin: 'b', hairStyle: 'ponytail', hair: '#e8b048', shirt: '#7ac8e8', pants: '#2a2a3a', hat: 'headphones', hatColor: '#3a3a4a' }, wander: 4, talk: function* (g) {
      yield g.say('Sam', ["Can't stop. Training. For the Bellwether Day 5K.", "Marcus is training by waiting at a crosswalk. We have different philosophies."]);
    } });
    // picnic grove company
    npc(m, 'picnic_a', 10, 63, { look: { skin: 'a', old: true, hairStyle: 'bun', hair: '#e0e0e0', shirt: '#f4e8d0', dress: '#7a9ac8', glasses: true }, dir: 'right', talk: function* (g) {
      yield g.say('Edith', ["Harriet and I have had lunch at this table every Thursday since 1971. It's Tuesday. We got confused. We're staying.", "Harriet's turn to bring dessert. She brought nothing. She says that's dessert's way of saying 'next week.'"]);
    } });
    npc(m, 'picnic_b', 14, 63, { look: { skin: 'd', old: true, hairStyle: 'curly', hair: '#d8d8d8', shirt: '#e8a8c8', dress: '#5a8a6a' }, dir: 'left', talk: function* (g) {
      yield g.say('Harriet', ["Edith thinks it's Tuesday. It's Wednesday. I'm not going to tell her. She's happy. We're both happy.", "The ground's been humming under the table all week. We put a napkin down. It seemed polite."]);
    } });
    npc(m, 'family_dad', 19, 67, { look: { skin: 'c', hairStyle: 'short', hair: '#2a1a1a', beard: 'goatee', shirt: '#4a8ac8', pants: '#5a5a4a' }, dir: 'down', talk: function* (g) {
      yield g.say('Marcus Sr.', "Family picnic. My son Marcus is supposed to be here. He's at a crosswalk. He's been at a crosswalk for nine days. He says it's 'about principle.' I raised a principled boy. I regret it a little.");
    } });
    npc(m, 'family_kid', 17, 68, { look: { kid: true, skin: 'c', hairStyle: 'afro', hair: '#1a1a1a', shirt: '#f2d24a', pants: '#e84a52' }, wander: 1, talk: function* (g) { yield g.say('Kiara', "I'm eating the potato salad nobody else wants. I'm a hero. Nobody will remember me. That's what heroes are."); } });
    // a gutter salesman (Spike mentioned him)
    npc(m, 'gutters', 32, 22, { look: { skin: 'a', hairStyle: 'swoop', hair: '#8a6a3a', shirt: '#f4f4f8', pants: '#3a3a5a', accent: '#e84a52', accentStyle: 'tie' }, wander: 2, when: s => S(s) >= 1, talk: function* (g) {
      yield* staged(g, 'Gutter Man', [
        [1, ["Gutters! Do you have gutters? Everyone needs gutters. Rain is coming. Rain is ALWAYS coming.", "...Turtles don't need gutters. You're shaped like a roof. You're your own gutter. I've never been so jealous of a customer."]],
        [3, "Sold one gutter today. To the gnomes. For their shed. They paid in bottle caps. I said yes. I don't know what I'm doing anymore. I feel great."],
        [9, "I'm selling parade gutters! For the floats! They don't need gutters. Nobody needs gutters. I've realized that. I'm still selling them. It's who I am."],
      ]);
    } });

    // ============================================================ density pass (seeded detail scatter)
    const small = [['flowers', {}], ['tuft', {}], ['clover', {}], ['daisies', {}], ['pebbles', {}], ['tuft', {}], ['flowers', { colors: ['#b48ad8', '#fffbe8'] }]];
    const yard = [['flowers', {}], ['tuft', {}], ['daisies', {}], ['clover', {}]];
    scatter(m, { x: 3, y: 3, w: 19, h: 17 }, [['flowers', { colors: ['#b48ad8', '#d8b8f0', '#fffbe8'] }], ['tuft', {}]], 26, 11);
    scatter(m, { x: 23, y: 3, w: 86, h: 18 }, yard, 120, 12);
    scatter(m, { x: 3, y: 31, w: 105, h: 15 }, yard, 70, 13);
    scatter(m, { x: 3, y: 52, w: 106, h: 23 }, small, 170, 14);
    scatter(m, { x: 3, y: 52, w: 106, h: 23 }, [['leaves', {}], ['puddle', { size: 1 }], ['mushroom', {}]], 18, 15);
    // bigger stuff: trees, bushes, rocks in the open lawns (keeps a clear margin)
    const big = [['tree', {}], ['tree', { leaf: 'autumn' }], ['bush', {}], ['bush', { flowers: '#f07a9a' }], ['rock', {}], ['pine', { size: 0.9 }], ['tree', { size: 1.2 }], ['bush', { flowers: '#fff2b0' }]];
    scatter(m, { x: 4, y: 53, w: 38, h: 21 }, big, 22, 21, true);
    scatter(m, { x: 56, y: 60, w: 50, h: 14 }, big, 22, 22, true);
    scatter(m, { x: 23, y: 3, w: 86, h: 5 }, big.slice(0, 6), 14, 23, true);
    scatter(m, { x: 89, y: 30, w: 13, h: 15 }, [['tree', {}], ['bush', {}]], 3, 24, true);

    // ============================================================ links
    m.warp(46, 76, 4, 2, 'park', 'fromSuburb');
    m.spawn('fromPark', 47, 73, 'up');
    m.start(47, 73, 'up');

    // ============================================================ arrival / chapter start
    m.onEnter(function* (g) {
      if (!g.flag('ch1.done')) { yield* backTooEarly(g); return; }
      if (!g.flag('ch2.started') && !g.flag('ch2.done')) yield* intro(g);
    });
  },
});
