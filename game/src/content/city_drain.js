// Downtown Bellwether — Chapter 4 underground: the Storm Drains + Drain Hall.
//   city_drain      The Storm Drains (dungeon, 50x36)   spawns: entrance (ladder, top), fromHall (outside the Hall doors),
//                                                       pipeIn / pipeOut (secret crawl pipe)
//                   ladder -> city:fromDrain ; Hall doors -> city_drainhall:entrance
//   city_drainhall  Drain Hall, Raccoon Municipal Government (30x24)  spawn: entrance ; exit -> city_drain:fromHall
// Pip is already in the party (Ch2). The raccoons took him on the street (ch4.pipTaken); the party finds him in the
// Waiting Room (ch4.pipFound, he hands over a Mystery Bag for the toll) and he rejoins at the hearing (ch4.pipBack,
// rejoinPip keeps his record). Their hoard holds Korvac crates addressed to Chief Thorne (conspiracy.slips).
// Flags read: ch4.pipTaken, ch4.done, ch5.started/ch5.done, stage(). Old-story saves (Pip held but in the party) migrate on enter.
// Flags set:  ch4.pipFound, ch4.pipBack, conspiracy.slips, ch4.tollPaid, ch4.trashleyBeaten, ch4.done, city.p.drain_* presents,
//             city.drain.arrived, city.rot.* (rotating remarks).
// city.js imports this file.
import { defineMap } from '../world/map.js';
import { T } from '../art/terrain.js';
import { register, SHOPS } from '../game/data/registry.js';
import { P, critter, stage, pick, lines, rotate, chime, room, pipHeld, ensurePip, rejoinPip } from './city_common.js';

// ============================================================== helpers
const RAC = () => critter('raccoon');
const RAT = () => critter('rat');
const TRASH = () => critter('trashley');
const C = T.CONCRETE;
// examine spot: text may be a string, an array of pages, a stage table {3:..,4:..} or a script
const ex = (m, x, y, t, o = {}) => m.check(x, y, typeof t === 'function' ? t : lines(null, t), o);
// a prop + something to say about it
function thing(m, name, x, y, po, t, o) { P(m, name, x, y, po || {}); if (t) ex(m, x, y, t, o); }
// an NPC with stage-aware lines
function npc(m, id, x, y, look, name, table, o = {}) {
  return m.npc(id, x, y, { ...look, dir: o.dir || 'down', wander: o.wander || 0, when: o.when, talk: typeof table === 'function' ? table : lines(name, table) });
}
// a brick wall row (solid, draws a wall face over walkable floor) with floor gaps
function wall(m, x0, x1, y, gaps = [], floor = C) {
  let run = -1;
  for (let x = x0; x <= x1 + 1; x++) {
    const gap = x > x1 || gaps.includes(x);
    if (x <= x1) m.set(gap ? floor : T.BRICK, x, y);
    if (!gap && run < 0) run = x;
    if (gap && run >= 0) { m.solid(run, y, x - run, 1); run = -1; }
  }
}
const lamp = (m, x, y, r = 56, color = '#ffd890') => { P(m, 'lamp', x, y, { lit: true }); m.light(x, y, r, color); };
const preDone = s => !s.flag('ch4.done');
const postDone = s => s.flag('ch4.done');
// party asides layered onto NPC talk: { npcId: [memberId, text | stage table | (g)=>text] }.
// The NPC speaks first; the aside only plays if that member is in the party.
function asides(m, table) {
  for (const n of m.npcs) {
    const a = table[n.id];
    if (!a || !n.talk) continue;
    const base = n.talk, [who, text] = a;
    n.talk = function* (g) {
      yield* base(g);
      let t = typeof text === 'function' ? text(g) : pick(g.state, text);
      if (t) yield* chime(g, who, t);
    };
  }
}

register(SHOPS, {
  city_drainshop: {
    name: 'The Rat Bodega',
    greeting: 'Everything here fell through a grate. Up top they call that "locally sourced" and charge double.',
    items: ['pizza', 'hotdog', 'juice', 'coffee', 'bandaid', 'mint', 'waterballoon', 'stinkbomb', 'crackers'],
  },
});

// ============================================================== scripts: Pip
function* pipScene(g) {
  if (g.flag('ch4.pipFound') || !pipHeld(g.state)) return;
  yield g.emote('d_pip', '!');
  yield g.say(null, 'A hamster is standing on top of three stacked waiting-room chairs, reaching for a ceiling grate. He is one chair short. He has been one chair short for a while.');
  yield g.say('Pip', ['SHELLY! Hazel! Spike! You came down a storm drain. For ME?', 'Hold this chair.']);
  yield* chime(g, 'spike', 'No.');
  yield g.say('Pip', ['They gave me a number. Number nine. Then they went to lunch. That was forty minutes ago.', "I've never waited for anything in my life. I didn't even wait to be born. I was early. All eleven of us were."]);
  yield* chime(g, 'hazel', ['Forty MINUTES? I can\'t wait forty SECONDS.', 'I once waited forty seconds for an acorn to fall and then I just climbed up and GOT it. Her name was Bernadette. She\'s doing great.']);
  yield g.say('Shelly', ['Pip.', 'Come down.', 'We are leaving.']);
  yield g.emote('d_reception', '!');
  yield g.say('Receptionist', ['(The receptionist speaks without waking up.)', 'The defendant will remain in the Waiting Room until his case is called. His case will be called at the hearing. The hearing is in Drain Hall. Bottom of the drains. Past the toll.']);
  yield g.say('Pip', ['Okay. New plan. You go to Drain Hall. You get my case called. I make an entrance. Under escort. Dramatically.', "And listen: everything that falls through a grate in this city ends up in Drain Hall. The raccoons keep ALL of it. If Quack dropped anything, it's down there."]);
  yield g.say('Pip', ['The toll raccoon only takes shiny things. Here.', "Give him this. Don't open it. Don't let him open it in front of you, either. It's more powerful that way."]);
  yield g.say(null, 'Pip produces a small paper bag from his cheek. It is folded at the top. Written on it, in crayon: MYSTERY.');
  yield* chime(g, 'spike', "What's in it?");
  yield g.say('Pip', "That's the product.");
  g.set('ch4.pipFound');
  yield g.say(null, 'A raccoon in a reflective vest appears, takes Pip gently by the paw, and leads him through a side door marked DEFENDANTS (AND SNACKS).');
  yield g.objective("Pay the raccoon toll with Pip's Mystery Bag, then get to Drain Hall, at the bottom of the storm drains.");
}

// ============================================================== scripts: the toll
function* tollBlock(g) {
  yield g.say('Toll Raccoon', ['Halt. Municipal toll.', 'The toll is one shiny thing.']);
  if (!g.flag('ch4.pipFound')) {
    yield g.say('Shelly', 'We have coins.');
    yield g.say('Toll Raccoon', ['Coins are MONEY. The toll is SHINY. That is a completely different department.', 'The Department of Shiny Things. Very hard to get into. You need something shiny.']);
    yield* chime(g, 'hazel', 'I have Steven. I\'m not GIVING you Steven. I\'m just letting you know he exists.');
    if (g.inParty('hazel')) yield g.say('Toll Raccoon', ['(The raccoon examines Steven from a respectful distance.)', 'Steven is matte. I\'m sorry. He\'s a lovely acorn. He\'s matte.']);
    yield g.say('Toll Raccoon', 'There\'s a hamster up in the Waiting Room, northwest. Hamsters are very shiny-adjacent. Just a tip. I\'m not supposed to give tips. Tips are a different department too.');
    return;
  }
  yield g.say('Shelly', ['Hm.', 'This is from Pip.']);
  yield g.say(null, 'Shelly sets down a small paper bag. It is folded at the top. Written on it, in crayon: MYSTERY.');
  yield g.say('Toll Raccoon', "...What's in it?");
  yield g.say('Shelly', "That's the product.");
  yield g.say(null, 'The toll raccoon opens the bag with extreme care. Inside is a smaller bag.');
  yield g.wait(0.6);
  yield g.emote('d_toll', '!');
  yield g.say('Toll Raccoon', [
    '...',
    'It\'s the most beautiful thing I\'ve ever seen.',
    'A bag. Inside a bag. Where does it END?',
  ]);
  yield* chime(g, 'hazel', "That's the MYSTERY.");
  yield g.say('Toll Raccoon', 'Toll paid. Paid in FULL. Go. Go before I cry on government property.');
  g.set('ch4.tollPaid');
  yield* chime(g, 'spike', 'A raccoon just wept over a bag inside a bag. The hamster is a genius. Never tell him I said that.');
  yield g.objective('Get to Drain Hall, at the bottom of the storm drains.');
}

// ============================================================== scripts: Trashley
function* bossScene(g) {
  if (g.flag('ch4.done')) return;   // (the trigger only fires once Pip has been found: ch4.pipFound)
  const pipOnTrial = g.flag('ch4.pipTaken') && !g.flag('ch4.pipBack');
  const L = g.player(), ltx = L ? Math.floor(L.x / 16) : 14;
  if (ltx < 13 || ltx > 16) yield g.walk('player', [[ltx, 9], [14, 9]]);
  else yield g.walk('player', [[14, 9]]);
  yield g.face('player', 'up');
  if (!g.flag('ch4.hearing')) {   // first time: the full session
    yield g.shake(0.2, 1);
    yield g.say(null, 'BANG. BANG. BANG.');
    yield g.say('Bailiff', 'ALL RISE for the Honorable Mayor of the Raccoon Municipal Government, the Mayor, Mayor Trashley, the Honorable!');
    yield g.camera(15, 5, { speed: 80 });
    yield g.emote('trashley', '!');
    yield g.say(null, '(The Mayor adjusts his tie. It is a bread bag. It is a very good bread bag.)');
    yield g.say('Mayor Trashley', 'This emergency session of the Raccoon Municipal Government is called to order. Clerk. Read the agenda.');
    yield g.say('Clerk', [
      'Item one. The hamster. Forty coins in unpaid trash taxes, on a business that sells bags. Of nothing. For money.',
      'Item two. The hamster\'s associates. A turtle, a squirrel and a hedgehog, who entered the drain without filling out a form.',
      'Item three. Snacks.',
    ]);
    yield* chime(g, 'hazel', 'Can we do item three first.');
    yield g.say('Mayor Trashley', 'We never get to item three. That is what makes it special.');
    yield g.say('Pip', 'I object!');
    yield g.say('Mayor Trashley', 'On what grounds?');
    yield g.say('Pip', 'On the grounds that I\'m here. Voluntarily. Mostly. I came to settle my account.');
    yield g.say('Mayor Trashley', 'Wonderful. Forty coins.');
    yield g.say('Pip', 'I meant emotionally.');
    const q = yield g.ask('Mayor Trashley', 'Does the turtle wish to address the council?', ['Why tax a hamster?', 'Nice tie.']);
    if (q === 1) {
      yield g.say('Mayor Trashley', '...Thank you. It is a bread bag. Nobody ever mentions the tie.');
      yield g.say('Shelly', 'Also. Why are you taxing a hamster.');
    } else yield g.say('Shelly', 'Why are you taxing a hamster.');
    yield g.say('Mayor Trashley', [
      '...A fair question. From the floor. Let the record show the turtle asked a fair question.',
      'Nine days ago, the ground started humming. All of it. Every pipe, every grate. And it said one thing to every raccoon in Bellwether. PROTECT.',
      'Protect what? Protect how? We are raccoons. We had never protected anything but a sandwich.',
      'So we looked up through the grates, at what humans do to keep something safe. Taxes. Forms. Sessions. A man in a hat who says no.',
      'We already had a council. It met about lids. So we made it a government. Taxes. Tolls. A tax code, written in one night, on a pizza box. Out of everything that fell in.',
    ]);
    yield* chime(g, 'spike', 'A government made of fear and bottle caps.');
    yield g.say('Mayor Trashley', 'And excellent attendance.');
    yield* chime(g, 'hazel', 'That\'s — that\'s actually kind of sad? I don\'t like it. I don\'t like how sad it is. Somebody say something mean so I can be mad instead.');
    yield g.say('Mayor Trashley', 'The Chair moves that the hamster and his associates be ASSESSED. All in favor?');
    yield g.say(null, 'Every raccoon in the room raises a tiny hand. Several rats in the gallery raise theirs too, to feel included.');
    yield g.say('Mayor Trashley', 'The motion carries. Bailiff! Council! ASSESS THEM!');
    g.set('ch4.hearing');
  } else {                          // rematch after a recess: straight back to the vote
    yield g.camera(15, 5, { speed: 80 });
    yield g.say('Mayor Trashley', 'The session resumes. Where were we. Ah, yes. ASSESS THEM!');
  }
  if (!g.flag('ch4.pipBack')) {   // Pip vaults the defendant's rail and rejoins (record intact) for the fight
    if (pipOnTrial) {
      yield g.say('Pip', "Assess THEM? Then assess ME. We're partners. That's how partnerships work. I read it on a napkin.");
      yield g.walk('h_pip', [[13, 9]]);
    }
    yield* rejoinPip(g, 'h_pip');
  }
  const r = yield g.battle('trashley', { canLose: true });
  if (r !== 'win') {   // like the other story bosses: heal, regroup, walk back up for the rematch
    g.heal();
    yield g.say('Mayor Trashley', ['The motion... is CONTINUED. To a later session.', 'Clerk, note that the turtle and associates have been granted a recess. Snacks will not be served.']);
    yield* chime(g, 'pip', 'Recess. I love a recess. Regroup, partners. Then we go back up there and get ASSESSED properly.');
    yield g.walk('player', [[14, 11]]);   // step back off the trigger row: walking up again is the rematch
    yield g.cameraFollow({ speed: 120 });
    return;
  }
  yield g.say(null, 'The scuffle winds down. One by one, the council lower their tiny hands. Their arms are tired. Historically, this is how most motions fail.');
  yield g.say(null, 'Mayor Trashley sits down on his bucket, very slowly, the way you sit down when the paperwork has turned against you.');
  yield g.say('Mayor Trashley', 'The motion... has failed. I\'ve never had a motion fail. We only make motions we know will pass. That is the secret of government.');
  yield g.say('Shelly', '...');
  yield g.say('Shelly', 'You run a very organized city.');
  yield g.wait(0.6);
  yield g.emote('trashley', '...', 1.2);
  yield g.say('Mayor Trashley', '...Say that again.');
  yield g.say('Shelly', 'Very organized.');
  yield g.say('Mayor Trashley', [
    'Nobody has ever... Clerk. CLERK. Enter that into the record. On the GOOD pizza box. The one with no grease.',
    'Recognition. We have been RECOGNIZED. By a turtle. That is practically being recognized by the City. Next stop: the actual City.',
  ]);
  yield* chime(g, 'spike', 'I was going to say "nice seal." She went with "organized." She\'s better at this.');
  yield g.say('Mayor Trashley', 'In recognition of the turtle\'s recognition, the Raccoon Municipal Government extends to you its friendship.');
  const acc = yield g.ask('Mayor Trashley', 'Does the turtle accept?', ['Accept', 'Accept, formally']);
  if (acc === 1) yield g.say('Mayor Trashley', 'FORMALLY. Clerk! The GOOD pizza box again! ...Now. The Bureau of Things That Fell In has something you should see. Archivist?');
  else yield g.say('Mayor Trashley', 'Then it is so. Now. The Bureau of Things That Fell In has something you should see. Archivist?');
  yield g.walk('h_archivist', [[24, 9], [16, 9]]);
  yield g.face('h_archivist', 'left');
  yield g.say('Archivist', 'Item four thousand one hundred and twelve. One ID tag. Fell through the grate on Fifth Street. Tuesday. It came off the back of a truck. A LUMEN DEVELOPMENT truck. Big one. Muddy tires.');
  yield g.give('quack_tag');
  yield g.say(null, 'A little round tag on a ribbon. In careful marker: "QUACK — IF FOUND, CALL POND."');
  yield g.say('Shelly', '...');
  yield g.say('Shelly', 'We are the pond.');
  yield* chime(g, 'hazel', 'That\'s HERS. Shelly, that\'s hers. She was HERE. Well — her tag was here. Her tag was in a truck. Why was her TAG in a TRUCK.');
  yield g.say('Archivist', [
    'The gallery has a witness. Gladys?',
  ]);
  yield g.say('Gladys (Gallery)', [
    'White duck. Blue on the wingtips. Tuesday, around dusk. I was up top for a pretzel.',
    'She was flying west. Low. Very determined. Straight toward the LUMEN construction site, out past the west side of downtown.',
  ]);
  yield g.say('Archivist', 'Also. Items four thousand one hundred and thirteen through four thousand one hundred and sixty. Crates. Same truck route. They fall in every night.');
  yield g.say(null, ['Behind the Bureau: a wall of crates. KORVAC KRISPS. "JUST GO ALONG WITH IT." Every crate has a shipping slip.', 'KORVAC FOODS → BELLWETHER PARK RANGER STATION. ATTN: CHIEF THORNE.']);
  g.set('conspiracy.slips');
  yield g.say('Pip', 'Told you. CRATES.');
  yield* chime(g, 'hazel', 'The HANDSHAKE crates! Chief Thorne is getting chips by the TRUCKLOAD! Who needs that many chips?!');
  yield g.say('Mayor Trashley', 'We tried one. Councilraccoon Peel agreed with everything for an entire afternoon. We had to table him.');
  yield g.say('Mayor Trashley', [
    'The Lumen site. Big fence, big hole, big trucks. Guarded by Officer Grumble. He won\'t let anyone in without a permit. Form 27B/6.',
    'Only City Hall issues a 27B/6. On the north side of Bellwether Square. We have applied to City Hall for recognition every day this year. They have a lovely lobby. You will be there a while.',
  ]);
  yield g.walk('h_archivist', [[24, 9], [24, 11]]);
  yield g.say('Pip', 'So. About my forty coins.');
  yield g.say('Mayor Trashley', [
    'Ah. Yes. The Chair rules that this matter is TABLED.',
    'Which means it is under a table. Where we keep the important things.',
  ]);
  yield g.shake(0.15, 1);
  yield g.say(null, 'BANG.');
  yield g.say('Pip', 'That\'s the nicest thing a government has ever done for me.');
  yield g.say('Mayor Trashley', 'It is still due.');
  yield g.say('Pip', 'Noted. Emotionally.');
  g.set('ch4.trashleyBeaten');
  g.set('ch4.done');
  yield g.objective('Climb back up to the street. The Council Express ladder, on the north wall of the Drain Hall plaza, goes straight to City Hall.');
  yield g.cameraFollow({ speed: 120 });
}

// ============================================================== MAP: the Storm Drains
defineMap('city_drain', {
  name: 'The Storm Drains', w: 50, h: 36, music: 'drain', bg: 'city', dark: 0.35, ground: T.VOID, ambient: 'underground',
  build(m) {
    // ---------------------------------------------------------- terrain
    m.fill(T.VOID);
    // waiting room (NW)
    wall(m, 2, 13, 1, [], T.TILE); m.rect(T.TILE, 2, 2, 12, 7);
    // landing (top centre) + ladder
    wall(m, 18, 31, 1, [24]); m.rect(C, 18, 2, 14, 7);
    m.set(T.CROSSWALK, 24, 0); m.set(T.CROSSWALK, 24, 1);
    m.rect(C, 14, 5, 4, 2);                       // waiting room <-> landing
    // annex: Department of Pipes (NE)
    wall(m, 35, 46, 1); m.rect(C, 35, 2, 12, 6);
    m.rect(C, 32, 4, 3, 2);                       // landing <-> annex
    m.rect(C, 43, 8, 2, 2);                       // annex -> north bank
    m.rect(C, 22, 9, 6, 1);                       // landing -> north bank
    // the big channel + banks
    wall(m, 4, 46, 9, [22, 23, 24, 25, 26, 27, 43, 44]);
    m.rect(C, 4, 10, 43, 2);
    m.rect(T.WATER, 3, 12, 45, 3); m.rect(T.DEEP, 3, 13, 45, 1);
    m.rect(T.WOOD, 24, 12, 2, 3); m.rect(T.WOOD, 8, 12, 2, 3);   // bridges
    m.rect(C, 4, 15, 43, 2);
    m.rect(T.MUD, 30, 15, 3, 2); m.rect(T.MUD, 12, 10, 2, 2);
    wall(m, 2, 46, 17, [4, 5, 22, 23, 24, 25, 26, 27, 40, 41]);
    // SW nook (dead end), west hall (toll queue), rat platform, sorting room
    m.rect(C, 2, 18, 6, 6); m.rect(T.MUD, 2, 21, 3, 3);
    m.rect(C, 9, 18, 6, 6);
    m.rect(C, 15, 20, 1, 2);
    m.rect(C, 16, 18, 17, 6); m.rect(T.WATER, 17, 23, 15, 1);    // Line 4 runs along the platform edge
    m.rect(C, 33, 20, 2, 2);
    m.rect(C, 35, 18, 12, 6);
    // the toll wall (one-tile gate at x 11) and the civic plaza
    wall(m, 8, 40, 24, [11]);
    m.rect(T.PLAZA, 8, 25, 33, 10);
    // secret alcove (only reachable by crawl pipe)
    wall(m, 43, 47, 26); m.rect(C, 43, 27, 5, 5);

    // ---------------------------------------------------------- spawns & links
    m.spawn('entrance', 24, 3, 'down');
    m.start(24, 3, 'down');
    m.spawn('fromHall', 24, 32, 'down');
    m.spawn('pipeIn', 45, 28, 'down');
    m.spawn('pipeOut', 44, 22, 'up');
    m.warp(24, 1, 1, 1, 'city', 'fromDrain');
    // Council Express: one-way ladder from the plaza to the City Hall forecourt (after Ch4)
    P(m, 'ladder_wall', 32, 24, { h: 1, solid: false });
    const xw = m.warp(32, 25, 1, 1, 'city', 'fromExpress');
    xw.when = postDone;
    xw.blocked = function* (g) { yield g.say('Express Attendant', ['Council Express. Council members only.', 'You are not council. I can tell. You have the posture of someone who has never seconded anything.']); };
    npc(m, 'd_express', 33, 26, RAC(), 'Express Attendant', {
      3: ['This ladder goes straight up to City Hall. Council members only. It is the only perk. The dental plan is a raccoon named Phil who looks at your teeth.'],
      4: ['You\'re basically council now. Go on up. Mind the rung near the top. It\'s a fork.', 'It comes out right in front of City Hall. The humans think it\'s a manhole. It is. It is ALSO an express.'],
      8: ['Parade day. Everyone is taking the Express. I have never been so busy. I have also never been so needed. I am going to cry on the ladder.'],
    });
    ex(m, 23, 2, 'A ladder up to the street. Somewhere above, a bus goes by and the whole drain says "hm."');
    const hall = P(m, 'building', 24, 30, { w: 8, floors: 2, color: '#7a6a5a', roof: '#5a566e', sign: 'DRAIN HALL', awning: '#3a7a5a', ac: false, seed: 41 });
    if (hall && hall.p.door) m.door(hall, 'city_drainhall', 'entrance');
    else { m.rect(T.BRICK, 20, 27, 8, 3); m.solid(20, 27, 8, 3); m.warp(24, 30, 1, 1, 'city_drainhall', 'entrance'); }

    m.onEnter(function* (g) {
      if (pipHeld(g.state) && g.inParty('pip')) { g.set('ch4.pipFound'); g.set('ch4.pipBack'); }   // old-story saves: Pip already rejoined in the drain
      ensurePip(g);
      if (g.flag('ch4.done')) {   // raccoons are friends now: no more raccoon assessors in the tunnels
        const ow = g.game.overworld;
        if (ow) ow.foes = ow.foes.filter(f => f.id !== 'raccoon');
      }
      if (!g.flag('city.drain.arrived')) {
        g.set('city.drain.arrived');
        yield g.say(null, 'The storm drains under downtown. It smells like rain that has had a long day.');
        if (pipHeld(g.state) && !g.flag('ch4.pipFound')) {
          yield* chime(g, 'hazel', 'Hamster. I smell hamster. Fresh hamster. Northwest. And raccoon. Everywhere. In layers.');
          yield g.objective('Find Pip somewhere in the storm drains.');
        }
      }
    });

    // ---------------------------------------------------------- LANDING
    lamp(m, 19, 3); lamp(m, 30, 3);
    m.light(24, 6, 70, '#ffe0a0');
    thing(m, 'pipes', 20, 3, {}, ['A cluster of big pipes. A sign is taped to the middle one:', '"THIS PIPE IS A MUNICIPAL BUILDING. PLEASE KNOCK."', 'You knock. A voice inside says "Come in!" You cannot come in. It is a pipe.']);
    thing(m, 'noticeboard', 28, 3, {}, {
      2: ['NOTICE OF TRASH TAX. Payable in trash.', 'Fine print: "Trash must be sorted. Trash must be dry. Trash must be YOURS. — Dept. of Trash Revenue"'],
      4: ['NOTICE OF TRASH TAX (AMENDED). Payable in trash, or in compliments, at the Mayor\'s discretion.', 'Pinned beneath it, new: "THE GOVERNMENT HAS BEEN RECOGNIZED (BY A TURTLE). WELL DONE, EVERYONE."'],
      5: ['NOTICE OF TRASH TAX (AMENDED, AGAIN). Now also payable in stamps. Not the postal kind. The official kind. Ours.', 'New: "CITY HALL HAS ACCEPTED OUR STAMP. THEY DID NOT ACCEPT OUR STAMP COLLECTION. ONE THING AT A TIME."'],
      8: ['NOTICE: PARADE DAY. All municipal offices closed.', '(Municipal offices were also closed yesterday. Today it is on purpose.)'],
    });
    thing(m, 'sign', 26, 2, { color: '#5a566e', face: '#e8e0c8' }, ['A municipal sign: "WELCOME TO THE STORM DRAINS — MUNICIPAL DISTRICT. POPULATION: US."', 'Underneath, in smaller paint: "DRAIN HALL: KEEP GOING DOWN. EVERYTHING DOES."']);
    P(m, 'barrel', 19, 7); P(m, 'crate', 30, 7, { stack: 2 }); P(m, 'crate', 29, 8);
    P(m, 'puddle', 22, 5, { size: 1.2, color: '#5a7aa8' }); P(m, 'puddle', 27, 7, { color: '#5a7aa8' });
    P(m, 'trash', 21, 8, { seed: 2 }); P(m, 'papers', 28, 5, { seed: 3, color: '#d8d0b8' }); P(m, 'trash', 31, 5, { seed: 5, flip: true });
    P(m, 'bin', 18, 5); P(m, 'manhole', 26, 5, { solid: false });
    npc(m, 'd_greeter', 22, 3, RAC(), 'Welcome Raccoon', {
      2: ['Welcome to the Storm Drains! Municipal District!', 'Please keep to the walkways. The water is not municipal. We have tried. It will not fill out the forms.'],
      4: ['Welcome back, friends of the government!', 'I have been told to say "friends of the government" now. Last week it was "persons of interest." This one comes with snacks.'],
      5: ['The Mayor is up at City Hall a lot these days. Getting recognized. He comes home and lies on the floor and says "they stamped it" over and over.'],
      6: ['You found your duck! We\'re having a potluck about it. Everybody brought something they found.', 'So it\'s the same thing we do every day. But with intent.'],
      8: ['Parade day! Everyone\'s going up the ladder! It\'s the most raccoons that have used a ladder at once. Engineering says it\'s fine. Engineering is a rat named Kenneth.'],
    }, { dir: 'down' });
    npc(m, 'd_rat_a', 25, 6, RAT(), 'Commuter Rat', {
      2: ['Line 4 is delayed again. Line 4 is a current. You can\'t really delay a current, but it finds a way.', '(He nods at the rat next to him.) Barry says it\'s the leaves. It\'s always the leaves with Barry.'],
      4: ['The raccoons waived the commuter toll for a week. Celebrating something. Barry thinks it\'s a trick.', 'Barry thought his own birthday party was a trick. In fairness, it was a surprise party. It was a little bit a trick.'],
      6: ['Line 4 was on time today. Barry cried. Don\'t tell Barry I told you.'],
    }, { dir: 'right', wander: 1 });
    npc(m, 'd_rat_b', 27, 6, RAT(), 'Barry (Rat)', {
      2: ['It\'s the leaves. I keep telling him. Every autumn. The leaves.', 'Also it\'s spring.'],
      4: ['A toll waiver. From raccoons. Mark my words, there\'s a form at the end of this.'],
      6: ['Line 4 was on time. Do you understand what that means?', 'It means it CAN be on time. It means every other day, it\'s been choosing.'],
    }, { dir: 'left', wander: 1 });

    // ---------------------------------------------------------- WAITING ROOM (Pip)
    lamp(m, 3, 3, 48); m.light(8, 5, 60, '#ffe8b0');
    for (const x of [4, 5, 6]) P(m, 'chair', x, 7, { color: '#5a7a9a' });
    for (const x of [9, 10, 11]) P(m, 'chair', x, 7, { color: '#5a7a9a' });
    P(m, 'chair', 7, 4, { color: '#5a7a9a' }); P(m, 'chair', 6, 4, { color: '#8a5a4a' });
    thing(m, 'desk', 11, 3, { dx: -8 }, null);   // nudged left so the receptionist (12,2) isn't hidden behind the monitor
    P(m, 'plant', 2, 8); P(m, 'plant', 13, 8);
    thing(m, 'tv', 5, 2, {}, ['A television, mounted at an angle nobody can see from any chair. It is playing a video called "WAITING: KNOW YOUR RIGHTS."', 'The video is four hours long. Nobody has seen the end. Rumor says the ending is "you may now proceed."']);
    thing(m, 'table', 7, 8, { color: '#8a6a4a' }, ['A low table with magazines. "TRASH QUARTERLY." "BOTTLE CAP COLLECTOR." "RECEIPTS & YOU."', 'Every one of them is from 2009. That is how you know it is a real waiting room.']);
    thing(m, 'sign', 3, 5, {}, {
      2: ['A paper sign: "NOW SERVING: 3". Somebody has drawn a tiny clock next to it, crying.'],
      4: ['"NOW SERVING: 4". The tiny crying clock has been redrawn. It is now just sniffling. Progress.'],
      8: ['"NOW SERVING: 9". Underneath: "PIP, IF YOU SEE THIS, YOU\'RE UP. (THE RECEPTIONIST SAYS HI.)"'],
    });
    P(m, 'papers', 10, 5, { seed: 7, color: '#e8e0c8' }); P(m, 'trash', 4, 3, { seed: 8 });
    m.npc('d_pip', 7, 5, {
      party: 'pip', dir: 'down', when: s => pipHeld(s) && !s.flag('ch4.pipFound'), talk: pipScene,
    });
    m.trigger(12, 2, 2, 7, pipScene, { when: s => pipHeld(s) && !s.flag('ch4.pipFound') });
    npc(m, 'd_reception', 12, 2, RAC(), 'Receptionist', {
      2: g => g.flag('ch4.pipFound')
        ? ['Zzz... number nine... number nine... zzz.', '(On the desk: a stack of waiting-room tickets and a half-eaten bagel, filed under B.)']
        : ['Zzz... please take a number... zzz.', '(The receptionist is asleep sitting up, like a professional.)'],
      4: ['Oh! Hello. You\'re the turtle. You\'re the one who recognized us.', 'Please have a seat. Not for any reason. Waiting is just nice when it\'s optional.'],
      6: ['I took a number myself today. Just to see how it feels. I\'m number ten. I\'m in no hurry. I\'ve never been happier.'],
    }, { dir: 'down' });
    npc(m, 'd_waiter', 4, 6, RAT(), 'Waiting Rat', {
      2: ['I\'m number seven. I came in about a parking ticket. I don\'t have a car. I don\'t know who gave me a ticket. That\'s what I\'m waiting to find out.'],
      4: ['Still number seven. I\'ve made friends with number six. Number six left in March. We still write.'],
      8: ['I was served! The ticket was for a bicycle. I don\'t have one of those either. They gave me a bicycle. I\'m learning.'],
    }, { dir: 'right' });

    // ---------------------------------------------------------- ANNEX: Department of Pipes (NE)
    lamp(m, 36, 3, 48, '#a8d8ff'); m.light(42, 5, 56, '#a8d8ff');
    thing(m, 'valve', 37, 4, {}, ['A big red valve labeled "DO NOT TURN". Below that: "SERIOUSLY". Below that, very small: "ok maybe a little".', 'You do not turn it. Spike looks a little disappointed.']);
    thing(m, 'pipes', 40, 3, { color: '#a89a8a' }, ['Three pipes, labeled: "HOT", "COLD", and "GERALDINE".', 'You knock on Geraldine. Geraldine knocks back. You both agree not to do that again.']);
    thing(m, 'valve', 44, 4, { color: '#4a7ae8' }, ['A blue valve. A sticky note: "DEPT. OF PIPES — BACK IN 5 MINUTES."', 'Under it, an older sticky note: "BACK IN 5 MINUTES." Under that, another. There are eleven layers. It is a geological record of lunch.']);
    P(m, 'pipes', 45, 7); P(m, 'toolbox', 39, 6); P(m, 'ladder', 42, 3); P(m, 'bucket', 36, 7); P(m, 'puddle', 41, 6, { color: '#5a7aa8' });
    P(m, 'barrel', 46, 6); P(m, 'crate', 35, 6);
    m.present(46, 3, 'crackers', 'city.p.drain_46');
    npc(m, 'd_plumber', 41, 5, RAT(), 'Plumber Rat', {
      2: ['Department of Pipes. I\'m the department.', 'The raccoons hired me. I said I\'m a rat. They said "can you hold a wrench." I said I can hold a fry. They said "close enough."'],
      4: ['Pipes are calmer since you came through. The humming\'s still there. Under everything. Like a fridge you can\'t find.'],
      6: ['The hum changed. It\'s not a hum anymore. It\'s more like... a word. I don\'t know which word. I\'m a plumber.'],
      8: ['Took the day off for the parade. Turned every valve to "festive." There is no festive. I added one.'],
    }, { dir: 'left', wander: 1 });

    // ---------------------------------------------------------- NORTH BANK + CHANNEL
    lamp(m, 6, 10); lamp(m, 19, 10); lamp(m, 31, 10); lamp(m, 41, 10);
    m.light(24, 13, 50, '#ffd890'); m.light(8, 13, 40, '#ffd890');
    thing(m, 'pipes', 4, 10, { color: '#8a8a9a' }, 'The outflow pipe. Everything that rains on downtown ends up coming out of here, eventually, looking a bit embarrassed.');
    thing(m, 'sign', 23, 11, {}, ['"BRIDGE. MUNICIPAL. PLEASE DO NOT BOUNCE."', 'Hazel bounces once, very slightly, out of principle.']);
    thing(m, 'sign', 10, 11, {}, ['Spray-painted on a board: "WEST BRIDGE — SCENIC ROUTE."', 'The scenery is the east bridge. It is a very nice bridge. You can see it from here.']);
    ex(m, 16, 9, ['Graffiti on the brick: "ROOFTOP FLOCK LOCAL 212 WAS HERE."', 'Under it, in neater handwriting: "AND WAS TAXED. — RMG"']);
    ex(m, 36, 9, ['Graffiti, very large, very proud: "TRASH IS JUST TREASURE THAT GOT TIRED."', 'It has been signed by eleven different raccoons, like a petition.']);
    P(m, 'crate', 14, 10); P(m, 'barrel', 15, 10); P(m, 'trash', 18, 11, { seed: 11 }); P(m, 'papers', 33, 11, { seed: 12, color: '#e8e0c8' });
    P(m, 'bucket', 29, 10); P(m, 'trash', 38, 11, { seed: 14, flip: true }); P(m, 'puddle', 45, 11, { color: '#5a7aa8' });
    P(m, 'puddle', 7, 11, { color: '#5a7aa8', size: 0.8 }); P(m, 'crate', 46, 10);
    npc(m, 'd_fisher', 20, 11, RAT(), 'Fishing Rat', {
      2: ['Shh. I\'m fishing.', 'Not for fish. For stuff. Yesterday I caught a whole sandwich. Today I caught a slightly smaller whole sandwich.'],
      4: ['Caught a bottle cap with a little crown on it. Gave it to the Mayor. He wept. He weeps a lot now. It\'s nice.'],
      6: ['Caught a feather. White. Blue tip. Thought you\'d want to know. ...It\'s yours if you want it. No? Keeping it then. It\'s lucky.'],
      8: ['Parade day. Nobody up there\'s dropping anything into the drains today. Too busy holding flags. Worst fishing of the year. Best day, though.'],
    }, { dir: 'down' });
    npc(m, 'd_raccoon_bank', 34, 10, RAC(), 'Raccoon Inspector', {
      2: ['Inspector of Puddles, Third Class.', 'That one\'s a 6. That one\'s a 4. That one\'s a 9 but it knows it, so it\'s really a 7.'],
      4: ['Second Class now! The Mayor promoted everyone after the session. Everyone is Second Class. There is no First Class. Nobody wanted to go first.'],
      6: ['There\'s a new puddle near the platform. It\'s a 10. I don\'t give 10s. I gave it a 10. I don\'t know who I am anymore.'],
    }, { dir: 'left', wander: 2 });

    // ---------------------------------------------------------- SOUTH BANK
    lamp(m, 15, 15); lamp(m, 36, 15);
    ex(m, 40, 16, 'A broken little bridge stub. A sign hangs from it: "CLOSED FOR REPAIRS (1994)". The repairs have not been rushed.');
    P(m, 'barrel', 40, 15); P(m, 'crate', 6, 15, { stack: 2 }); P(m, 'trash', 11, 16, { seed: 21 }); P(m, 'puddle', 19, 16, { color: '#5a7aa8' });
    P(m, 'papers', 28, 15, { seed: 23, color: '#d8d0b8' }); P(m, 'bucket', 44, 15); P(m, 'trash', 33, 16, { seed: 24, flip: true });
    thing(m, 'rowboat', 34, 14, { dy: -3 }, ['A municipal rowboat, tied to a pipe. There is a parking ticket under the oar.', 'The offense: "FLOATING IN A NO-FLOATING ZONE." The whole channel is a no-floating zone. The rowboat has never stood a chance.']);
    ex(m, 29, 17, ['Painted on the brick in careful council lettering: "PUBLIC MEETING TONIGHT RE: TOO MANY PUBLIC MEETINGS."', 'Under it, in pen: "can we just do this by memo". Under that: "A MEMO IS A MEETING ON PAPER, DENISE."']);
    npc(m, 'd_jogger', 38, 16, RAT(), 'Jogging Rat', {
      2: ['Morning jog. Same loop every day. Bank, bridge, other bank, other bridge.', 'Six years. Never once arrived anywhere. That\'s how you know it\'s exercise.'],
      4: ['The raccoons made the jogging loop an official municipal route. Now I need a permit to go in a circle. I applied. I\'m jogging while I wait.'],
      8: ['Parade route\'s up top. One straight line. No loop. I\'m nervous. What if I just keep going? What if I end up somewhere?'],
    }, { dir: 'left', wander: 2 });

    // ---------------------------------------------------------- SW NOOK (dead end)
    m.light(4, 20, 44, '#ffe0a0');
    thing(m, 'lostpile', 4, 19, { variant: 0, seed: 3 }, ['A heap labeled "OVERFLOW — BUREAU OF THINGS THAT FELL IN".', 'An umbrella. A single roller skate. A tiny trophy that says WORLD\'S OKAYEST DAD. Somebody misses that.']);
    m.present(3, 22, 'superballoon', 'city.p.drain_3');
    P(m, 'crate', 7, 18); P(m, 'trash', 6, 22, { seed: 31 }); P(m, 'mitten', 2, 19);
    npc(m, 'd_hermit', 6, 20, RAT(), 'Old Rat', {
      2: ['I came down here in 1971 to get away from it all.', 'It all followed me down. It\'s mostly umbrellas.'],
      4: ['The raccoons came by and gave me a tax refund. I didn\'t pay any taxes. They said it was a "goodwill refund." I said I didn\'t want it. They left it anyway. It\'s a button.'],
      8: ['Parade? No. I\'ll hear it from here. Sound travels in the drains. I\'ve heard every parade since 1971. They\'ve all been great.'],
    }, { dir: 'left' });

    // ---------------------------------------------------------- WEST HALL: the toll queue
    lamp(m, 9, 18, 48); m.light(11, 22, 50, '#ffd890');
    thing(m, 'sign', 10, 23, { color: '#e8b838', face: '#fff4d0' }, ['"MUNICIPAL TOLL — ONE (1) SHINY THING."', '"NO COINS. COINS ARE MONEY. THIS IS NOT ABOUT MONEY. THIS IS ABOUT SHINE."']);
    P(m, 'counter', 12, 23, { w: 2, color: '#5a7a5a', top: '#c8c0a8' });
    P(m, 'barrel', 14, 18); P(m, 'crate', 9, 18); P(m, 'papers', 12, 20, { seed: 41, color: '#e8e0c8' });
    m.npc('d_toll', 11, 24, { ...RAC(), dir: 'up', when: s => !s.flag('ch4.tollPaid'), talk: tollBlock });
    npc(m, 'd_toll2', 14, 23, RAC(), 'Toll Raccoon', function* (g) { yield* rotate('Toll Raccoon', 'd_toll2', stage(g.state) >= 4 ? [
      ['Friends of the government pass free. Well. Not free. Deferred. Forever.', '(He is still holding the smaller bag up to the light.)'],
      ['I haven\'t opened the smaller bag. If I open it and there\'s an even smaller bag, I don\'t think my heart can take it.'],
      ['The Department of Shiny Things wants the bag for the collection. I said no. I said this one is personal.'],
    ] : [
      ['Go on through. I\'m not on break. I\'m looking at the bag. If you look at something professionally, it counts as work.', '(He is holding the smaller bag up to the light.)'],
      ['A bag. In a bag. I keep thinking about it.'],
    ])(g); }, { dir: 'left', when: s => s.flag('ch4.tollPaid') });
    npc(m, 'd_queue', 10, 20, RAT(), 'Rat in Line', {
      2: g => g.flag('ch4.tollPaid')
        ? ['You got through with a BAG? I offered a spoon. A SPOON. They said it was "more of a matte spoon."']
        : ['I\'ve been trying to pay the toll for an hour. I offered a spoon. He said it was "more of a matte spoon."'],
      4: ['Toll\'s waived for everybody this week. I got through. I didn\'t need to go anywhere. I just wanted to know I could.'],
      8: ['I\'m going up to the parade! I\'m bringing the spoon. It\'s shinier than they said.'],
    }, { dir: 'down', wander: 1 });

    // ---------------------------------------------------------- RAT PLATFORM (Line 4)
    lamp(m, 17, 18); lamp(m, 31, 18); m.light(24, 21, 64, '#ffe0a0');
    thing(m, 'busstop', 20, 21, {}, ['"LINE 4 — THE CURRENT. EVERY 9 MINUTES OR SO. MOSTLY SO."', 'A timetable has been drawn on a napkin. It lists one departure: "ONGOING."']);
    thing(m, 'newsbox', 29, 19, { color: '#3a6ac8' }, {
      2: ['THE DRAIN DAILY. Headline: "GROUND STILL HUMMING; MAYOR SAYS HUMMING \'UNDER REVIEW\'."'],
      4: ['THE DRAIN DAILY. Headline: "MAYOR RECOGNIZED BY TURTLE. NATION (DRAIN) REJOICES."'],
      5: ['THE DRAIN DAILY. Headline: "OUR STAMP ON A CITY FORM. HISTORIC. WE PUT IT IN A FRAME. THE FRAME IS A LID."'],
      6: ['THE DRAIN DAILY. Headline: "DUCK FOUND. EVERYBODY CALM DOWN. (WE ARE NOT CALM.)"'],
      8: ['THE DRAIN DAILY. Headline: "PARADE TODAY. TRASH TAX SUSPENDED. FOR ONE DAY. DON\'T GET USED TO IT."'],
    });
    thing(m, 'vending', 32, 19, {}, ['A vending machine that fell down a grate in one piece. It still works. It only sells one thing: B4. Nobody knows what B4 is. Nobody has the right change.']);
    ex(m, 24, 23, ['Line 4: a slow, polite current. A pizza box floats by, carrying two rats. They are reading the same newspaper.', 'One of them waves. It is the kind of wave that means "this is my stop," and then they do not get off.'], { w: 2 });
    P(m, 'bench', 23, 19); P(m, 'trash', 18, 20, { seed: 51 }); P(m, 'papers', 27, 22, { seed: 52, color: '#e8e0c8' });
    P(m, 'puddle', 22, 22, { color: '#5a7aa8' }); P(m, 'bin', 26, 19); P(m, 'crate', 16, 18, { stack: 2 }); P(m, 'trash', 30, 22, { seed: 54, flip: true });
    npc(m, 'd_conductor', 25, 21, RAT(), 'Conductor Rat', {
      2: ['Line 4, now boarding! Line 4 is a river. Boarding is jumping on a pizza box. Please jump responsibly.'],
      4: ['The Mayor rode Line 4 last night. Whole way. Waved at everybody. Said "my city" about forty times. Lovely man. Wet.'],
      6: ['Line 4 is extending service! Same stops, same current, but now I say "thank you for riding" at the end. Ridership is up forty percent.'],
      8: ['No service today. Line 4 is in the parade. You can\'t get a river up a ladder, so we\'re sending a bucket of it.', 'It\'s symbolic. It\'s also leaking. Engineering says the leaking is also symbolic.'],
    }, { dir: 'down' });
    npc(m, 'd_plat_rat1', 19, 22, RAT(), 'Platform Rat', {
      2: ['(She is reading a soggy paperback called "The Rat Who Waited.") It\'s about me. It\'s not about me. It feels about me.'],
      4: ['I finished the book. The rat gets on the train. That\'s it. That\'s the ending. I cried for an hour.'],
    }, { dir: 'right', wander: 1 });
    npc(m, 'd_plat_rat2', 21, 19, RAT(), 'Platform Rat', {
      2: ['She\'s reading MY book. I lent it to her in 2019. I\'m waiting to get it back. I\'m good at waiting. I live on a platform.'],
      4: ['She finished it! She cried! I\'m getting the book back Tuesday. She\'s lending it to Barry first. I\'ll never see it again.'],
    }, { dir: 'left' });
    npc(m, 'd_plat_raccoon', 28, 21, RAC(), 'Raccoon Commuter', {
      2: ['Commuting to the office. The office is a pipe. I\'m Assistant Deputy of Lids. It\'s more important than it sounds. It is not more important than it sounds.'],
      4: ['Promoted! Deputy of Lids! It\'s exactly as important as it sounds now. That\'s growth.'],
      6: ['I put a lid on a jar today. The jar was nervous. Now it\'s fine. That\'s the job.'],
    }, { dir: 'left', wander: 1 });

    // ---------------------------------------------------------- SORTING ROOM: Shiny Things field office (E)
    lamp(m, 36, 18, 52, '#ffe8a0'); m.light(41, 21, 64, '#ffe8a0');
    thing(m, 'table', 39, 20, { color: '#8a6a4a', mug: false }, ['A sorting table covered in bottle caps, divided into piles: "SHINY", "VERY SHINY", and "SIR".', 'The "SIR" pile is one bottle cap. It has a tiny crown printed on it.']);
    thing(m, 'shelf', 43, 18, { w: 2, color: '#8a7a6a' }, 'Jars of buttons, sorted by how much they look like eyes. The top jar is labeled "WATCHING."');
    thing(m, 'filing_cabinet', 35, 19, { w: 1, color: '#7a8a7a' }, '"DEPT. OF SHINY THINGS — FIELD OFFICE — FORMS A THROUGH SPARKLY".');
    thing(m, 'pipes', 45, 23, { color: '#6a6a7a' }, function* (g) {
      yield g.say(null, 'A big pipe in the corner. A cardboard sign: "MAINTENANCE CRAWLWAY. RAT-SIZED. (TURTLES: AT OWN RISK.)"');
      yield* chime(g, 'pip', 'I fit. I\'m just saying. I always fit.');
      const i = yield g.ask('Crawl into the pipe?', ['Crawl in', 'Not today']);
      if (i !== 0) return;
      yield g.say(null, 'Shelly tucks in her legs and scoots. It takes a while. Everybody waits politely.');
      yield g.warp('city_drain', 'pipeIn');
    });
    P(m, 'crate', 46, 18); P(m, 'barrel', 46, 21); P(m, 'papers', 37, 22, { seed: 61, color: '#e8e0c8' }); P(m, 'trash', 42, 22, { seed: 62 });
    P(m, 'bucket', 36, 22); P(m, 'puddle', 40, 23, { color: '#5a7aa8' });
    m.present(44, 20, 'lucky_dice', 'city.p.drain_44');
    npc(m, 'd_sorter1', 38, 21, RAC(), 'Sorter (Shiny)', {
      2: ['This one is shiny. (Holds up a bottle cap.) This one is VERY shiny. (Holds up the same bottle cap, but closer.)'],
      4: ['The Mayor wants a shiny thing for the turtle. As thanks. We have narrowed it down to six thousand bottle caps.'],
      6: ['Still narrowing. Five thousand, nine hundred and ninety-nine. We eliminated one. There was a vote. There was crying. It was a very shiny bottle cap.'],
      8: ['We decided on all of them. You can pick them up whenever. Bring a truck. Not a Lumen truck.'],
    }, { dir: 'right' });
    npc(m, 'd_sorter2', 40, 21, RAC(), 'Sorter (Very Shiny)', {
      2: ['She\'s wrong. That one\'s just shiny. VERY shiny is a whole different feeling. You know it in your chest.'],
      4: ['She keeps saying the turtle deserves a crown cap. I say the turtle deserves the SIR cap. We may never agree. It\'s the best part of my day.'],
    }, { dir: 'left' });

    // ---------------------------------------------------------- SECRET ALCOVE (crawl pipe)
    m.light(45, 29, 50, '#80f0d0');
    thing(m, 'pipes', 45, 27, { color: '#6a6a7a' }, function* (g) {
      const i = yield g.ask('Crawl back through the pipe?', ['Crawl back', 'Stay a bit']);
      if (i !== 0) return;
      yield g.warp('city_drain', 'pipeOut');
    });
    m.present(47, 30, 'friendship_bracelet', 'city.p.drain_47');
    P(m, 'glowshroom', 43, 31); P(m, 'trash', 44, 30, { seed: 71 }); P(m, 'crate', 47, 28);
    npc(m, 'd_landlord', 44, 29, RAT(), 'Rat Landlord', {
      2: ['Oh! A visitor. You found my apartment.', 'It\'s rent-controlled. By me. I control the rent. The rent is zero. I\'m a fantastic landlord.'],
      4: ['The raccoons tried to tax my apartment. I said "you\'d have to crawl through the pipe." They said "we\'ll come back." That was last week. A week is a long time in government.'],
      8: ['I\'m going to the parade. First time out of the apartment in eleven years. I\'m told they\'ve added weather. Wish me luck.'],
    }, { dir: 'right' });

    // ---------------------------------------------------------- CIVIC PLAZA (outside Drain Hall)
    lamp(m, 19, 29); lamp(m, 29, 29); lamp(m, 9, 26); lamp(m, 39, 26);
    m.light(24, 32, 70, '#ffe0a0'); m.light(14, 30, 50, '#ffd890'); m.light(35, 30, 50, '#ffd890');
    m.phone(18, 31);
    m.bench(30, 32);
    P(m, 'flagpole', 19, 30, { colors: ['#7a8a8a', '#c8c0a8', '#3a7a5a'] }); P(m, 'flagpole', 29, 30, { colors: ['#7a8a8a', '#c8c0a8', '#3a7a5a'] });
    thing(m, 'sign', 22, 32, { color: '#3a7a5a', face: '#e8e0c8' }, {
      2: ['"DRAIN HALL. SEAT OF THE RACCOON MUNICIPAL GOVERNMENT."', '"COUNCIL IN SESSION. COUNCIL IS ALWAYS IN SESSION. THAT IS THE POINT."'],
      4: ['"DRAIN HALL. SEAT OF THE RACCOON MUNICIPAL GOVERNMENT."', 'A new plaque: "RECOGNIZED BY: ONE TURTLE." It has been polished to a mirror shine.'],
    });
    thing(m, 'sandbags', 13, 33, {}, 'Sandbags, stacked neatly. In case of flooding. In a storm drain. It is a very optimistic stack.');
    P(m, 'statue', 15, 31);
    ex(m, 14, 31, ['A bronze statue of a man in a long coat, pointing heroically at a wall. He is far too big to have fallen through any grate. Nobody knows how he got down here.', 'The plaque has been replaced: "OUR FOUNDER." Under it, smaller: "BY A VOTE OF 11 TO 0, HE IS A RACCOON. HE HAS NOT OBJECTED."'], { w: 3 });   // the statue is ~2 tiles wide: examinable from either side
    P(m, 'planter', 26, 33); P(m, 'trash', 11, 28, { seed: 81 }); P(m, 'papers', 33, 33, { seed: 82, color: '#e8e0c8' });
    P(m, 'barrel', 9, 33); P(m, 'crate', 10, 33); P(m, 'puddle', 16, 27, { color: '#5a7aa8' }); P(m, 'bin', 38, 33);
    P(m, 'manhole', 35, 27, { solid: false }); P(m, 'trash', 31, 26, { seed: 84, flip: true }); P(m, 'bucket', 40, 30);
    // the Rat Bodega (east)
    P(m, 'counter', 34, 29, { w: 3, color: '#8a5a3a', top: '#d8c8a8' });
    P(m, 'shelf', 34, 27, { w: 2, color: '#8a7a6a', dy: -4 });
    P(m, 'crate', 38, 28, { stack: 2 });
    thing(m, 'cart', 38, 30, {}, ['A shopping cart: the Rat Bodega\'s entire delivery fleet.', 'One wheel only turns left. The Bodega has redrawn its delivery zone to match. Business is about adapting.']);
    const bodega = npc(m, 'd_shopkeep', 35, 28, RAT(), 'Bodega Rat', function* (g) {
      yield g.say('Bodega Rat', pickLine(g, {
        2: 'The Rat Bodega. Open twenty-five hours. We found an extra one down a grate.',
        4: 'Friends of the government! Same prices. I respect the government. I don\'t discount for it.',
        8: 'Parade day special: everything is the same price, but I\'m wearing a hat.',
      }));
      yield g.shop('city_drainshop');
    }, { dir: 'down' });
    bodega.y -= 10;  // stand between shelf and counter (outside both colliders) so he shows over the counter, not behind it
    m.check(34, 29, function* (g) { yield* bodega.talk(g); }, { w: 3 }); // talk across the counter
    // the Hall door guards (ceremonial)
    npc(m, 'd_guard1', 22, 31, RAC(), 'Hall Guard', {
      2: g => g.flag('ch4.pipFound')
        ? ['The council is in session. You\'re on the agenda. Nobody has ever been on the agenda AND in the room before.', 'They\'re very nervous. They\'ve been practicing their faces.']
        : ['The council is in session. Public seating is in the back. Please be very quiet. The Mayor is speaking to himself and it is going well.'],
      4: ['Go on in. Anyone who recognized the Mayor has clearance for every room in the building.', 'There is one room in the building. But you have clearance for it. That\'s not nothing.'],
      6: ['The Mayor gave a speech about you this morning. It was mostly about him. But you were in it.'],
    }, { dir: 'down' });
    npc(m, 'd_guard2', 26, 31, RAC(), 'Hall Guard', {
      2: ['(He is standing at attention, holding a fork like a spear.) It is a ceremonial fork.'],
      4: ['Ceremonial spoon now. The fork was found "too pointy for a friendly government." Eleven to nothing. The fork abstained.'],
      8: ['Ceremonial flag! For the parade! It\'s a napkin on a fork. Full circle.'],
    }, { dir: 'down' });
    npc(m, 'd_plaza_rat1', 13, 28, RAT(), 'Gallery Regular', {
      2: ['I go to every council session. Every one. It\'s better than television. The Mayor once filibustered for nine hours about a lid.'],
      4: ['Did you SEE it? The motion FAILED. In thirty years I\'ve never seen a motion fail. I\'m going to tell my grandchildren. I have four hundred.'],
      8: ['The council is marching in the parade! I\'ve been saving a spot on the curb since Tuesday. With a sock. The sock has had a very big week.'],
    }, { dir: 'right', wander: 2 });
    npc(m, 'd_plaza_raccoon', 15, 28, RAC(), 'Junior Assessor', {
      2: g => g.flag('ch4.pipFound')
        ? ['You\'re with the hamster? I\'m the one who gave him number nine. I\'m so sorry. Lunch ran long. There was a whole sandwich.']
        : ['I\'m on my lunch. I was escorting a hamster. Then lunch happened. Lunch always happens.'],
      4: ['The hamster\'s debt is tabled. Under the table. I\'ve seen the table. There\'s a lot under it.'],
    }, { dir: 'left' });
    npc(m, 'd_plaza_rat2', 37, 32, RAT(), 'Rat With Briefcase', {
      2: ['Lobbyist. For Big Cheese. It\'s exactly what it sounds like. The council never sees me. I wait out here with my cheese.'],
      4: ['The Mayor took a meeting! He said "this is excellent cheese." He said "no." But he SAID it. Progress.'],
      8: ['Cheese float in the parade. My idea. It\'s just a cheese. On a box. People are going to love it.'],
    }, { dir: 'left', wander: 1 });

    // ---------------------------------------------------------- party asides
    asides(m, {
      d_rat_b: ['spike', 'Barry has held one opinion his entire life, and he has never once let it down. I respect that in a rat.'],
      d_waiter: ['pip', { 2: 'I could get that ticket dismissed. I know a guy. I\'m the guy. Five coins.', 8: 'A free bicycle. From a government. ...I need to get into tickets.' }],
      d_plumber: ['hazel', 'Can I name one of the pipes? I\'m naming the cold one Mabel. She seems like a Mabel. Hi, Mabel.'],
      d_fisher: ['quack', g => (stage(g.state) >= 6 && stage(g.state) < 8) ? ['...That\'s mine. From the night with the truck.', 'Keep it. It should be lucky for somebody.'] : null],
      d_raccoon_bank: ['spike', 'That is exactly how a Best In Show judge scores. Harsh. Arbitrary. Correct. I would have lost to that puddle.'],
      d_sorter1: ['hazel', 'For the record, Steven is NOT shiny. I need everyone in this room to know Steven is not shiny. So nobody gets ideas.'],
      d_plaza_rat2: ['pip', { 2: 'A lobbyist. Do you take hamster clients? I have a bag. I need it to be legal in more places.', 8: 'A cheese float. ...I should have done a bag float. A float, in a bag. Next year.' }],
    });

    // ---------------------------------------------------------- enemies (off the chokepoints)
    m.enemy('rat', 9, 11, { wander: 3 });
    m.enemy('raccoon', 39, 5, { wander: 2, when: preDone });
    m.enemy('rat', 37, 16, { wander: 3, encounter: 'city_rats' });
    m.enemy('raccoon', 43, 21, { wander: 2, when: preDone, encounter: 'city_raccoons' });
    m.enemy('rat', 5, 22, { wander: 1 });
    m.spawns([{ x: 4, y: 10, w: 10, h: 2 }, { x: 30, y: 10, w: 10, h: 2 }, { x: 31, y: 15, w: 12, h: 2 }, { x: 36, y: 18, w: 8, h: 4 }],
      [['rat', 3], ['raccoon', 2], ['sprinkler', 1], ['mole', 1]], 4); // sprinklers that followed the water main; moles that tunnelled too far
  },
});

// stage table -> string, for a single line inside a custom script
function pickLine(g, table) {
  let best = null, bk = -1; const st = stage(g.state);
  for (const k of Object.keys(table)) { const n = +k; if (n <= st && n > bk) { bk = n; best = table[k]; } }
  return best ?? table[Math.min(...Object.keys(table).map(Number))];
}

// ============================================================== MAP: Drain Hall
const trashleyHome = s => !s.flag('ch5.started') || s.flag('ch5.done');
defineMap('city_drainhall', {
  name: 'Drain Hall', w: 30, h: 24, music: 'cityhall', bg: 'city', ambient: 'interior',
  build(m) {
    room(m, { w: 30, h: 24, floor: T.WOOD, wall: 'brick', doorX: 14, to: 'city_drain', spawn: 'fromHall' });
    m.onEnter(function* (g) {
      if (pipHeld(g.state) && g.inParty('pip')) { g.set('ch4.pipFound'); g.set('ch4.pipBack'); }   // old-story saves: Pip already rejoined in the drain
      ensurePip(g);
    });
    // Pip at the defendant's spot, under escort, until he vaults the rail at the hearing
    m.npc('h_pip', 12, 9, { party: 'pip', dir: 'up', when: s => s.flag('ch4.pipFound') && pipHeld(s), talk: function* (g) {
      yield g.say('Pip', ["Shh. I'm being a defendant. It's a whole look.", 'Go stand in the middle. Look official. They love that. The Mayor starts when somebody looks official.']);
    } });
    // the hoard: Korvac crates (evidence 3 of the Bellwether Heights deal)
    P(m, 'korvac_crate', 27, 13, { stack: 2 }); P(m, 'korvac_crate', 25, 13, { stack: 1 });
    ex(m, 25, 13, function* (g) {
      if (!g.flag('ch4.done')) { yield g.say(null, ['Crates of KORVAC KRISPS. A sticky note on the top one, in raccoon handwriting:', '"DO NOT EAT. SEE COUNCILRACCOON PEEL. (DO NOT SEE PEEL. PEEL WILL AGREE WITH YOU.)"']); return; }
      g.set('conspiracy.slips');
      yield g.say(null, ['Crates of KORVAC KRISPS: "JUST GO ALONG WITH IT." The shipping slips are filed under K, in a pizza box marked EVIDENCE.', 'KORVAC FOODS → BELLWETHER PARK RANGER STATION. ATTN: CHIEF THORNE.']);
      yield* chime(g, 'pip', 'Same crates. Same night. Same handshake. I KNEW it. I knew it in my cheeks.');
    }, { w: 3 });
    m.rect(T.CARPET, 10, 3, 10, 4);          // the dais
    m.rect(T.CARPET, 14, 7, 2, 15);          // centre aisle

    // ---------------------------------------------------------- the dais
    thing(m, 'throne', 15, 4, {}, {
      2: ['The Mayor\'s Bucket Throne: a mall Santa\'s throne somebody threw out in January, set on an upturned bucket for height.', 'There is still a candy cane on the seat. Nobody has moved it. It may be load-bearing.'],
      4: ['The Bucket Throne. Someone has added a cushion. The cushion is a sandwich. The candy cane remains.'],
    });
    P(m, 'bucket', 13, 4); P(m, 'bucket', 17, 4, { color: '#c8c0a8' });
    ex(m, 17, 4, ['A bucket labeled "GAVEL (OFFICIAL)". Inside is a soup ladle.', 'A second label: "DO NOT USE FOR SOUP DURING SESSION." It has clearly been used for soup during session.']);
    P(m, 'flagpole', 11, 4, { colors: ['#7a8a8a', '#c8c0a8', '#3a7a5a'] }); P(m, 'flagpole', 19, 4, { colors: ['#7a8a8a', '#c8c0a8', '#3a7a5a'] });
    P(m, 'stringlights', 1, 3, { w: 13, colors: ['#f2d24a', '#c8c0a8', '#8ac8f0'] }); P(m, 'stringlights', 16, 3, { w: 13, colors: ['#f2d24a', '#c8c0a8', '#8ac8f0'] });
    thing(m, 'noticeboard', 2, 4, {}, {
      2: ['TODAY\'S AGENDA: 1. The hamster. 2. Snacks. 3. More snacks. 4. Recognition by the City (ongoing since 2011).'],
      4: ['TODAY\'S AGENDA: 1. Read the turtle\'s comment again. 2. Read it again. 3. Snacks. 4. Recognition by the City (in progress!!)'],
      5: ['TODAY\'S AGENDA: 1. WE STAMPED A CITY FORM. 2. That\'s it. That\'s the whole agenda. We\'re just going to sit with it.'],
      8: ['TODAY\'S AGENDA: PARADE. (Council will march in order of seniority. The Mayor is first. The Mayor is also last. He has a plan.)'],
    });
    m.npc('trashley', 15, 5, {
      ...TRASH(), dir: 'down', when: trashleyHome,
      talk: function* (g) {
        const st = stage(g.state);
        if (st < 4) {
          yield g.say('Mayor Trashley', g.flag('ch4.pipFound')
            ? ['The Chair recognizes... no one. The Chair does not recognize anyone. Approach the dais and be heard.']
            : ['The Chair does not recognize you. The Chair does not recognize anyone. That is sort of the whole problem, if I\'m honest.', 'Come back when you have business before the council. Or a hamster.']);
          return;
        }
        yield* rotate('Mayor Trashley', 'trashley_hall', st >= 8 ? [
          ['Parade day! I am marching first AND last. I go to the front, I wave, I run to the back. It\'s called leadership.', 'Pip, your forty coins are still under the table. I checked this morning. They\'re very comfortable.'],
        ] : st >= 6 ? [
          ['You found your duck. Excellent. The council voted to recognize her. Unanimously. She doesn\'t know yet. Don\'t tell her. It\'s a surprise recognition.'],
          ['The ground is still humming. But it hums different. Less "protect." More... "please." We don\'t have a department for "please." We\'re forming one.'],
        ] : st >= 5 ? [
          ['They STAMPED our stamp. The City. On their form. I keep the receipt under my pillow. My pillow is a receipt.'],
          ['Pip, your forty coins have accrued late fees. Four coins. They\'re under the table too. Everybody\'s together.'],
        ] : [
          ['"A very organized city." I\'ve had it embroidered. On a sock. I\'m wearing it. You can\'t see it. It\'s there.'],
          ['Form 27B/6. City Hall. Tell the clerk the Raccoon Municipal Government says hello. They will not know who we are. That is fine. That is how it starts.'],
          ['Cousin Kevin lives in the park. If you see him, don\'t tell him I lost a vote. He\'ll tax it.'],
        ])(g);
      },
    });
    // during Ch5 the Mayor is up at City Hall being recognized
    ex(m, 15, 5, ['A cardboard sign propped on the throne: "MAYOR AWAY ON DIPLOMATIC MISSION (CITY HALL, 3RD FLOOR). BEING RECOGNIZED. BACK SOON."', 'Underneath, smaller: "Please do not sit in the chair. It knows."'], { when: s => !trashleyHome(s) });
    npc(m, 'h_acting', 13, 5, RAC(), 'Acting Mayor', {
      5: ['I\'m the Acting Mayor while he\'s at City Hall. Mostly I act like I\'m not nervous.', 'He calls every hour from a pay phone to ask if anyone has recognized anything. I say no. He says "good. save it for me."'],
    }, { dir: 'down', when: s => s.flag('ch5.started') && !s.flag('ch5.done') });

    // ---------------------------------------------------------- the council
    P(m, 'desk', 5, 6, { color: '#7a5a3a' }); P(m, 'desk', 8, 6, { color: '#6a6a5a' });
    P(m, 'desk', 21, 6, { color: '#6a6a5a' }); P(m, 'desk', 24, 6, { color: '#7a5a3a' });
    npc(m, 'h_peel', 5, 7, RAC(), 'Councilraccoon Peel', {
      2: ['Councilraccoon Peel, Ward of Banana. Councilraccoon Lid sits next to me. We have disagreed about everything since 2014. It\'s the longest relationship either of us has had.'],
      4: ['I voted to assess you. Lid voted to assess you. For once we agreed. And we lost! Together! I\'ve never felt so close to him.'],
      5: ['City Hall has a council too. They\'re asleep most of the time. One of them is a fern. We sent the fern a card.'],
      6: ['Lid and I co-sponsored a motion. The Duck Recognition Act. It passed. We hugged. It was horrible. We\'re doing it again Tuesday.'],
      8: ['Lid and I are marching together. Side by side. Disagreeing the whole way. It\'s going to be beautiful.'],
    }, { dir: 'right' });
    npc(m, 'h_lid', 8, 7, RAC(), 'Councilraccoon Lid', {
      2: ['Councilraccoon Lid, Ward of Jar. Don\'t listen to Peel. Peel thinks a banana is a building material.', 'It is, though. That\'s what makes it so annoying.'],
      4: ['Peel and I agreed on something and we lost. I\'m not saying it\'s HER fault. I\'m saying it\'s her fault.'],
      5: ['I proposed renaming the Hall "Drain Hall, As Recognized By The City." Peel wants "Drain Hall (Real)." We\'re forming a committee. The committee is us.'],
      6: ['The Duck Recognition Act. My idea. Peel says her idea. Let\'s say it was the duck\'s idea. Everybody likes the duck.'],
      8: ['Parade! I made a float. It\'s a lid. On wheels. Peel says it\'s just a lid on wheels. Peel is RIGHT and I hate it.'],
    }, { dir: 'left' });
    npc(m, 'h_rind', 21, 7, RAC(), 'Councilraccoon Rind', {
      2: ['Councilraccoon Rind, Ward of Melon. I chair the Committee on Snacks. Item three. We never get to item three.'],
      4: ['We got to item three! After the session! For the first time in council history! There were crackers! I\'m still shaking.'],
      6: ['Item three is now item one. It was a landslide vote. It was my vote. I\'m the committee.'],
      8: ['Snack table for the parade. I\'ve been preparing since Thursday. Don\'t look under the cloth. It\'s a surprise. It\'s crackers.'],
    }, { dir: 'right' });
    npc(m, 'h_gutters', 24, 7, RAC(), 'Councilraccoon Gutters', {
      2: ['Councilraccoon Gutters, Ward of Rainspout. Forty constituents, all of whom live in a gutter.', 'Turnout is a hundred percent. The polling place is also the gutter. You can\'t not vote.'],
      4: ['The turtle said we were organized. My constituents have asked me to frame it. I said "on what." They said "the gutter." I said "fine."'],
      6: ['The hum\'s different in the gutters lately. Softer. Like the ground is waiting to be told something. We\'re all waiting. It\'s nice to wait together.'],
      8: ['Gutter float. It\'s a gutter. On a skateboard. It\'s going to rain a little. It\'s going to be perfect.'],
    }, { dir: 'left' });

    // ---------------------------------------------------------- clerk, bailiff, minutes
    P(m, 'papers', 10, 7, { seed: 91, color: '#e8e0c8' }); P(m, 'crate', 9, 7);
    npc(m, 'h_clerk', 11, 7, RAC(), 'Clerk', {
      2: ['Clerk of the Council. I read the agenda. I have read the same agenda every day since 2011. It ends with "recognition by the City (ongoing)."', 'It\'s ongoing. Very ongoing.'],
      4: ['"You run a very organized city." Entered into the record. On the good pizza box. I\'ve laminated it. With tape. A lot of tape.'],
      5: ['The City stamped our stamp! I\'ve updated the agenda. Item four now says "recognition by the City (partial!!)." Two exclamation points. I had to get a waiver.'],
      8: ['Parade order: Mayor, council, clerk, gallery, everyone else. I\'m reading it out loud at the ladder. It\'s my biggest agenda yet.'],
    }, { dir: 'down' });
    npc(m, 'h_bailiff', 18, 7, RAC(), 'Bailiff', {
      2: ['ALL RISE. ...Sorry. Habit. I say it at home, too. My family stands up every time I walk in.', 'It\'s nice. It\'s very tiring for them.'],
      4: ['I said "all rise" so loud during the session I lost my voice. Doctor said rest it. I said ALL RISE. Doctor rose.'],
      8: ['I\'m starting the parade. I just have to say "all rise" at the bottom of the ladder and everybody goes up. It\'s the most literal my job has ever been.'],
    }, { dir: 'down' });
    thing(m, 'papers', 23, 8, { seed: 93, color: '#c89050' }, ['The official minutes, written in marker on a pizza box. Today\'s entry so far: "Mayor arrived. Mayor sat. Mayor stood back up for emphasis."']);
    npc(m, 'h_minutes', 22, 8, RAC(), 'Recording Secretary', {
      2: ['I take the minutes. On pizza boxes. Grease-free boxes for important sessions. Greasy for everything else. You can tell how a council\'s going by the boxes.', 'Today is greasy. Very greasy. Something is coming.'],
      4: ['Your session went on the good box. The VERY good box. The one with no grease and only one corner bent. That box is going in the Archive.'],
      6: ['I\'ve started taking minutes of the minutes. In case the minutes forget something. The minutes never forget. I just like the boxes.'],
    }, { dir: 'left' });

    // ---------------------------------------------------------- Department of Shiny Things (west)
    P(m, 'shelf', 1, 11, { w: 2, color: '#8a7a6a', dx: -8 }); P(m, 'shelf', 3, 11, { w: 2, color: '#8a7a6a', dx: -8 });
    thing(m, 'sign', 6, 10, { color: '#e8b838', face: '#fff4d0' }, ['"DEPARTMENT OF SHINY THINGS."', '"All shiny things are the property of the Raccoon Municipal Government until proven otherwise. It cannot be proven otherwise."']);
    ex(m, 2, 11, ['Shelves of shiny things, labeled. "FOIL." "MORE FOIL." "A SPOON (CONTESTED)." "THE GOOD FOIL."', 'A glass case holds a single bottle cap on a velvet napkin. The card says "OFFICIAL SEAL. DO NOT BREATHE ON (UNLESS YOU ARE THE MAYOR)."'], { w: 4 });
    P(m, 'crate', 7, 12); P(m, 'trash', 4, 12, { seed: 95 });
    npc(m, 'h_shiny', 5, 11, RAC(), 'Director of Shiny Things', {
      2: ['Director of Shiny Things. Everything that glints comes through my office. Forty bottle caps a day. Two hundred on a Saturday. Saturday is very glinty.'],
      4: g => g.inParty('pip')
        ? ['The toll department forwarded me a report. A bag. Inside a bag. Hamster, we need to talk about licensing. I want ten thousand of them.']
        : ['The toll department forwarded me a report. A bag. Inside a bag. I can\'t stop thinking about it.'],
      5: ['City Hall has a lot of shiny things. Doorknobs. Badges. One very polished bald man. We were invited to look but not touch. We looked VERY hard.'],
      8: ['I\'m polishing the whole collection for the parade. It\'s going to be very glinty. Wear sunglasses. I\'m serious. Shiny is a responsibility.'],
    }, { dir: 'down' });

    // ---------------------------------------------------------- Bureau of Things That Fell In (east)
    thing(m, 'lostpile', 25, 12, { variant: 4, seed: 7 }, ['The Bureau of Things That Fell In. Every item has a paper tag on a string.', '"No. 3,011: a kite, still hopeful." "No. 3,840: a retainer (ew)." "No. 4,002: a key to something important (unknown)."']);
    P(m, 'filing_cabinet', 27, 11, { w: 2, color: '#7a8a7a', dx: -8 });
    thing(m, 'sign', 22, 10, { color: '#5a566e', face: '#e8e0c8' }, ['"BUREAU OF THINGS THAT FELL IN."', '"IF YOU DROPPED IT, WE HAVE IT. IF WE HAVE IT, IT IS OURS. IF YOU WANT IT BACK, FILL OUT A FORM. THE FORM FELL IN."']);
    ex(m, 27, 11, ['Filing drawers: "A — APPLES (HALF)". "B — BUTTONS". "C — CORRESPONDENCE (POSTCARDS FROM AUDITOR PHELPS, SUB-BASEMENT DIVISION)".', 'The most recent postcard just says: "STILL AUDITING. SEND SOCKS."'], { w: 2 });
    P(m, 'mitten', 21, 12); P(m, 'papers', 23, 12, { seed: 97, color: '#e8e0c8' });
    npc(m, 'h_archivist', 24, 11, RAC(), 'Archivist', {
      2: ['Bureau of Things That Fell In. I am the Archivist. I catalog everything that comes through the grates.', 'Four thousand items this year. That\'s a lot of things falling. Things have been falling more lately. Like the city is dropping them on purpose.'],
      4: ['Item 4,112 was the tag. I\'m glad it went home. Mostly things don\'t go home. They just get tagged. It was nice to see one go home.'],
      6: ['You found her! The duck! Item 4,112 is officially CLOSED. I\'ve never closed an item. I closed it so hard. I stamped it four times.'],
      8: ['I\'m bringing the Bureau to the parade. All of it. Everyone gets their stuff back. It took all night to sort. Item 1: a mitten. Good luck to the mitten.'],
    }, { dir: 'down' });

    // ---------------------------------------------------------- the public gallery (pews)
    // A gallery rat sits on six of the pews. Those pews swap their collider for two end caps, so the rat
    // can sit just in front of the backrest (drawn over the pew instead of hidden behind it) without
    // standing inside solid collision; the rat's own body blocks the middle of the pew.
    const seated = new Set(['10,14', '19,14', '4,17', '7,17', '25,17', '22,20']);
    for (const y of [14, 17, 20]) for (const x of [4, 7, 10, 19, 22, 25]) {
      const sit = seated.has(x + ',' + y);
      P(m, 'bench', x, y, { color: '#8a6a4a', solid: !sit });
      if (sit) { m.solidPx(x * 16 - 6, y * 16 + 8, 6, 9); m.solidPx(x * 16 + 16, y * 16 + 8, 6, 9); }
    }
    const gal = (id, x, y, name, table, dir = 'up') => { const n = npc(m, id, x, y, RAT(), name, table, { dir }); n.y += 3; return n; };
    gal('h_gladys', 10, 14, 'Gladys (Gallery)', {
      2: ['Front row, every session, six years. I\'ve understood two of them. Both were about pretzels.', 'I go up top for my pretzels. Don\'t tell the council. Leaving the drain without a form is technically emigrating.'],
      4: ['That duck I saw, flying west. I think about her a lot. She looked like she knew exactly where she was going and didn\'t want to go there.'],
      6: ['You found her! I knew you would. I said so. Out loud. To a pretzel.'],
    });
    gal('h_gal1', 19, 14, 'Gallery Rat', {
      2: ['I\'m here for item three. I\'ve been here for item three since 2016.'],
      4: ['WE GOT TO ITEM THREE. There were CRACKERS. I\'ve waited my whole life for this cracker. It was fine. It was a fine cracker.'],
    });
    gal('h_gal2', 4, 17, 'Gallery Rat', {
      2: ['Shh. The Mayor is about to say "furthermore." He always says "furthermore." I have a bet with my neighbor. Over or under twelve.'],
      4: ['Nineteen "furthermores" during your session. A record. I lost the bet. I\'ve never been happier to lose.'],
    });
    gal('h_gal3', 7, 17, 'Gallery Rat', {
      2: ['I come for the drama. Last week a councilraccoon accused another councilraccoon of being "a lid." It\'s the worst thing you can say down here.'],
      4: ['A motion FAILED. My aunt fainted. My uncle fainted on top of her. They\'re fine. They\'re still talking about it. They\'re still lying down.'],
    });
    gal('h_gal4', 25, 17, 'Gallery Rat', {
      2: ['I\'m a reporter. For the Drain Daily. My headline today is "SESSION CONTINUES." My headline every day is "SESSION CONTINUES."'],
      4: ['Finally, a new headline. "MAYOR RECOGNIZED BY TURTLE." Front page. Above the fold. We don\'t have a fold. I made one.'],
      8: ['Headline: "PARADE." Subheadline: "We\'re all going. Who\'s writing this? Me. Then I\'m going too."'],
    });
    gal('h_gal5', 22, 20, 'Gallery Rat', {
      2: ['(She is knitting a very small sweater.) It\'s for the Mayor. For when he loses a vote. He\'s never lost a vote. I\'ve been knitting since 2009.'],
      4: ['He lost a vote! I gave him the sweater! He wore it over the bread bag! Everyone cried! I\'m starting another one, just in case.'],
    });
    npc(m, 'h_usher', 12, 21, RAT(), 'Usher Rat', {
      2: g => g.flag('ch4.pipFound') && !g.flag('ch4.done')
        ? ['Welcome to Drain Hall. The council is waiting for you. They\'re very excited. They\'ve never had a hamster on the agenda in person.']
        : ['Welcome to Drain Hall. Public seating is in the pews. No gnawing on the pews, please.', 'They\'re a public asset. Gnaw on a public asset and it\'s a whole hearing. Nobody wants the hearing. The hearing is in here.'],
      4: ['Welcome back! You can sit anywhere! You\'re basically council now! You\'re not council. But basically.'],
      8: ['The Hall is closed for the parade. You can still come in. It\'s nice when it\'s quiet. I\'m staying. Somebody has to keep the pews company.'],
    }, { dir: 'up' });
    npc(m, 'h_janitor', 26, 21, RAC(), 'Custodian', {
      2: ['I keep the Hall tidy. Which means I move trash from one good spot to another good spot.', 'Down here, cleaning is just rearranging with confidence.'],
      4: ['After the session I found a tiny scrap of paper under the dais. It says "very organized." I gave it to the Mayor. He kept it. He keeps everything. That\'s why we\'re here.'],
    }, { dir: 'left', wander: 2 });

    // ---------------------------------------------------------- dressing
    lamp(m, 1, 21, 40); lamp(m, 28, 21, 40);
    P(m, 'plant', 1, 8); P(m, 'plant', 28, 8);
    P(m, 'barrel', 28, 15); P(m, 'crate', 1, 15); P(m, 'trash', 16, 18, { seed: 99 }); P(m, 'trash', 13, 12, { seed: 98, flip: true });
    ex(m, 1, 18, 'A framed photo: the entire Raccoon Municipal Government posing in a dumpster. Everyone is looking at a different camera. There was one camera.');
    asides(m, {
      h_peel: ['shelly', ['Two frogs on my pond argued like that.', 'Thirty years.', 'They are married now.']],
      h_rind: ['hazel', 'Is the Committee on Snacks taking members? I have SO much experience. I bury snacks professionally. Finding them again is a different committee.'],
      h_gal2: ['spike', { 2: 'Take the over. Always take the over on a politician.', 4: 'I would have taken the over. You always take the over on a politician.' }],
    });
    ex(m, 28, 18, ['A suggestion box. It is a shoebox. The slot has been chewed open. Inside: thirty suggestions.', 'Twenty-nine say "more snacks." One says "fewer meetings." It has been added to the agenda as item five, where it will never be reached.']);

    // ---------------------------------------------------------- the boss scene
    m.trigger(1, 8, 28, 1, bossScene, { when: s => s.flag('ch4.pipFound') && !s.flag('ch4.done') });
  },
});
