// Lumen HQ — Floor 4 (Open Office, "The Hive") and Floor 7 (Wellness · Cafeteria · Town Hall · HR).
import { defineMap } from '../world/map.js';
import { T } from '../art/terrain.js';
import { P, PA, shell, partition, couch, plant, LOOK, elevatorBank, post7, post8, critter } from './lumen_common.js';

// a cubicle cluster: 4x2 solid block with desks/computers/chairs if the props exist
function cubicles(m, x, y) {
  m.rect(T.OFFICE, x, y, 4, 2);
  m.solid(x, y, 4, 2);
  const wall = ['cubicle', 'cubewall', 'partition'].find(n => P(m, n, x, y, { solid: false, dx: 0 }) !== null);
  if (!wall) m.rect(T.CONCRETE, x, y, 4, 1);
  for (const i of [0, 2]) {
    PA(m, ['desk', 'officedesk'], x + i, y + 1, { solid: false, dx: 8 });
    PA(m, ['computer', 'monitor'], x + i, y + 1, { solid: false, dx: 8, dy: -10 });
  }
}
function poster(m, x, y, lines) {
  PA(m, ['poster', 'motivational'], x, y, { solid: false, text: lines[0] });
  m.check(x, y, function* (g) { yield g.say(null, lines); });
}

// ======================================================================= FLOOR 4 — OPEN OFFICE
defineMap('lumen_office', {
  name: 'Lumen HQ — 4F Open Office', w: 30, h: 22, music: 'office', bg: 'office', ground: T.OFFICE,
  build(m) {
    shell(m, 1, 1, 28, 20, T.OFFICE);
    elevatorBank(m, 'lumen_office', 13, 2, 4);
    m.spawn('elevator', 14, 4, 'down');
    m.start(14, 4, 'down');
    // windows along the north wall (city skyline)
    for (const x of [3, 6, 9, 19, 22, 25]) PA(m, ['window', 'officewindow'], x, 2, { solid: false });
    // carpet "hub" in front of the elevators
    m.rect(T.CARPET, 12, 3, 6, 2);

    // ---- motivational posters (wall checks)
    poster(m, 2, 2, ['A poster: a lone rowboat on a misty lake. "SYNERGY: The whole is greater than the sum of its departments."',
      'Someone has drawn a second rowboat, very small, rowing away.']);
    poster(m, 11, 2, ['A poster: an eagle mid-flight. "INITIATIVE: Somebody should really do something."', 'Signed by eleven people who did not.']);
    poster(m, 18, 2, ['A poster: a mountain. "PERSEVERANCE: The meeting will end eventually."']);
    poster(m, 27, 2, ['A poster: a single dew drop on a blade of grass. "OWNERSHIP: If you touched it, it\'s on your roadmap."',
      'The grass in the photo is from a stock site. It is captioned "generic lawn (corporate use)."']);

    // ---- cubicle farm
    for (const [x, y] of [[3, 6], [9, 6], [18, 6], [24, 6], [3, 10], [9, 10], [18, 10], [24, 10], [9, 14], [18, 14]]) cubicles(m, x, y);

    // ---- watercooler + kitchenette in the central aisle
    PA(m, ['watercooler', 'cooler'], 15, 9, {});
    m.solid(15, 9, 1, 1);
    m.check(15, 9, function* (g) {
      yield g.say(null, ['The watercooler glugs. A sticky note: "PLEASE DO NOT DISCUSS THE WEEKEND HERE. — Mgmt."',
        'A second sticky note, below it: "this is where the weekend is discussed. — Ron"']);
    });
    plant(m, 13, 9); plant(m, 16, 13);

    // ---- printer alcove (bottom right) + Kendall's desk
    partition(m, 22, 15, 1, 3);
    m.rect(T.TILE, 23, 16, 5, 4);
    PA(m, ['printer', 'copier'], 27, 16, {});
    PA(m, ['printer', 'copier'], 25, 16, {});
    m.solid(24, 15, 4, 2);
    m.check(25, 16, function* (g) {
      const s = g.state;
      if (s.flag('lumen.printerFixed')) return yield g.say(null, 'The printer hums contentedly. A sign taped to it: "FIXED BY KENDALL. DO NOT THANK THE PRINTER."');
      yield g.say(null, ['PC LOAD LETTER.', 'The printer\'s display then reads: "I KNOW WHAT YOU DID." Then: "PAPER JAM IN TRAY 2."']);
    }, { w: 3 });
    PA(m, ['desk', 'officedesk'], 25, 19, { dx: 8 });
    m.solid(24, 19, 3, 1);
    PA(m, ['whiteboard', 'board'], 28, 19, {});
    m.check(28, 19, function* (g) {
      yield g.say(null, ['Kendall\'s whiteboard. A flowchart of the whole company. Every arrow eventually points to a small box labeled "KENDALL."',
        'In the corner: "ENV. REPORT — p. 212 — HEARTROOT = LOAD-BEARING?? who reads these. (me.)"']);
    });
    m.npc('lumen_kendall', 25, 18, { look: LOOK.kendall, dir: 'down', talk: kendallTalk });

    // ---- Todd's glass office (bottom left)
    partition(m, 1, 15, 4, 1); partition(m, 6, 15, 1, 6);
    m.rect(T.CARPET, 1, 16, 5, 5);
    PA(m, ['desk', 'officedesk'], 2, 18, { dx: 8 });
    m.solid(2, 18, 2, 1);
    m.check(2, 18, function* (g) {
      yield g.say(null, ['Todd\'s desk. A framed photo of Todd shaking hands with Todd (a cardboard cutout of Todd, from the 2021 offsite).',
        'A mug: "WORLD\'S OKAYEST MANAGER." A sticky note on the mug: "Not funny, Kendall." Another: "It\'s a little funny. —T"']);
    }, { w: 2 });
    plant(m, 5, 20);
    m.npc('lumen_todd', 14, 6, { look: LOOK.todd, dir: 'down', when: s => !s.flag('lumen.orientation'), talk: toddTalk });
    m.npc('lumen_todd2', 3, 17, { look: LOOK.todd, dir: 'down', when: s => s.flag('lumen.orientation'), talk: toddTalk });

    // ---- coworkers
    m.npc('lumen_gary', 4, 8, {
      look: LOOK.gary, dir: 'up', talk: function* (g) {
        const s = g.state;
        if (post8(s)) return yield g.say('Gary', ['IT picked up. After 23 days. A human voice. She said "thank you for your patience."',
          'I said "you\'re welcome." I don\'t know what came over me. I wept. My computer still doesn\'t work. I am so happy.']);
        if (post7(s)) return yield g.say('Gary', 'Day 22 on hold. The hold music changed key. I think it\'s a sign. Of what, I\'m afraid to ask.');
        yield g.say('Gary', ['Shh. I\'m on hold with IT. Day nineteen.',
          'Hold music\'s good, though. There\'s a part around hour six where the flute comes in. You haven\'t lived.',
          'If they pick up, tell them my mouse is "doing the thing again." They\'ll know. They know.']);
      },
    });
    m.npc('lumen_priya', 10, 8, {
      look: LOOK.priya, dir: 'up', talk: function* (g) {
        const s = g.state;
        if (post8(s)) return yield g.say('Priya', 'I sat down. For the first time in eleven months. In the park. On a bench. The bench remembered me, somehow. I can\'t explain it.');
        if (post7(s)) return yield g.say('Priya', 'Month eleven of the standing desk. My knees have formed a union. Their demands are reasonable.');
        yield g.say('Priya', ['Standing desk. Month ten. I don\'t sit anymore. I\'ve forgotten how. I tried in a restaurant and folded wrong.',
          'You\'re a turtle, right? You\'ve basically been standing at a desk for sixty years. Respect.']);
        if (s.party.includes('shelly')) yield g.say('Shelly', 'Sixty-two. And I lie down a lot. You should lie down.');
      },
    });
    m.npc('lumen_ron', 16, 10, {
      look: LOOK.ron, dir: 'left', wander: 1, talk: function* (g) {
        const s = g.state;
        if (post8(s)) return yield g.say('Ron', ['I didn\'t kayak this weekend. I went to the park. Sat by the pond.',
          'A duck said good morning to me. Like, actually said it. Nobody believes me. I don\'t need them to.']);
        yield g.say('Ron', g.random([
          ['How was my weekend? Thanks for asking. Kayaking. I went kayaking.', 'The river was... you know. It was a river. You had to be there. You won\'t be. Nobody comes.'],
          ['Kayak tip: the paddle has a front. I learned that on day four.'],
          ['You know what this watercooler needs? A current. Little rapids. Think about it.'],
        ]));
      },
    });
    m.npc('lumen_desmond', 20, 12, {
      look: LOOK.desmond, dir: 'up', talk: function* (g) {
        const s = g.state;
        if (post7(s)) return yield g.say('Desmond', ['I accidentally replied-all to "Root Remediation — CONFIDENTIAL" with "ow"', '...I didn\'t type that. I\'ve been staring at it for an hour. I didn\'t type that.']);
        yield g.say('Desmond', ['Do NOT reply-all. Somebody replied-all "please remove me from this list" and now four hundred people have replied-all "please remove me from this list."',
          'It\'s been three days. It\'s become a community. Someone\'s getting married to someone they met in the thread.']);
      },
    });
    m.npc('lumen_brett', 21, 8, {
      look: LOOK.brett, dir: 'down', wander: 2, talk: function* (g) {
        const s = g.state;
        if (post8(s)) return yield g.say('Brett', 'Pivoting my consultancy. "Synergy" is out. "Photosynthesis" is in. I\'m calling it Photosynergy. I have no notes.');
        yield g.say('Brett', ['Brett. External. Synergy consultant. I came in to audit their synergy.',
          'Terrible news: there\'s too much synergy. Everything is aligned with everything. Nothing can move. It\'s like a traffic jam made of handshakes.',
          'I\'ve billed them for it. Synergy has to go somewhere.']);
      },
    });
    m.npc('lumen_temp', 4, 12, {
      look: LOOK.worker2, dir: 'up', talk: function* (g) {
        const s = g.state;
        if (post7(s)) return yield g.say('Temp', 'They made me permanent. I wanted to stay a temp. Temps can leave. It\'s right there in the word.');
        yield g.say('Temp', ['I\'m a temp. They hired me for one afternoon in 2017.', 'Nobody ever told me to stop. I\'ve just been... temporarily here. I have a plant now.']);
      },
    });
    m.npc('lumen_pigeon', 7, 4, {
      ...critter('pigeon', LOOK.worker1), dir: 'down', when: s => s.flag('ch5.done'), talk: function* (g) {
        const s = g.state;
        if (post8(s)) return yield g.say('Pigeon', 'Contract ratified. Lumen recognizes Local 212 as a "bird-adjacent workforce." We get the ledges. All the ledges.');
        yield g.say('Pigeon', ['Coo. Local 212, organizing desk. Big Sal sent me.',
          'These people got no union. They got a "Culture Committee." The Culture Committee is one lady with a ukulele.',
          'I give it a week. Then: ledge rights for everybody.']);
      },
    });
    plant(m, 1 + 1, 13); plant(m, 27, 13);

    // ---- secrets
    m.present(28, 4, 'lumen_stress_ball', 'lumen.present.stressball');
    m.present(1 + 1, 4, 'lumen_coldbrew', 'lumen.present.coldbrew4');
    m.check(8, 2, function* (g) {
      yield g.say(null, 'Through the window: the city, then the trees of Bellwether Park, small and green. From up here it looks like a rug somebody forgot to roll up.');
    });

    // ---- enemies (Lv19-21 band)
    m.enemy('lumen_paperjam', 26, 18, { wander: 1, when: s => !s.flag('lumen.printerFixed') });
    m.enemy('plant', 13, 17, { wander: 2 });
    m.spawns([{ x: 7, y: 6, w: 2, h: 12 }, { x: 22, y: 5, w: 2, h: 9 }, { x: 1, y: 8, w: 28, h: 2 }, { x: 1, y: 12, w: 28, h: 2 }, { x: 8, y: 16, w: 13, h: 4 }],
      [['intern', 4], ['manager', 2], ['poster', 2], ['plant', 1], ['printer', 1], ['synergy', 1]], 4);

    // ---- orientation (first arrival)
    m.onEnter(function* (g) {
      const s = g.state;
      if (!s.flag('ch7.started') || s.flag('lumen.orientation') || !s.flag('lumen.badge')) return;
      yield g.wait(0.3);
      yield g.emote('lumen_todd', '!');
      yield g.say('Todd', ['There they are! The 9:30 cohort! At... 11:40. Love it. Love the flexibility.',
        'Todd. Middle Manager. Officially "Associate Director of Forward Motion." I\'ll be your onboarding buddy, your mentor, and, if needed, your friend.']);
      yield g.say('Todd', ['Quick orientation. Lumen has four values. Lean In. Lean Out. Leverage. And Lumen.',
        'People ask, "Todd, isn\'t the fourth value just the name of the company?" And I say: yes. That\'s how much we value it.']);
      const c = yield g.ask('Todd', 'Any questions so far?', ['What do you build?', 'Where\'s Victor Lumen?', 'No.']);
      if (c === 0) {
        yield g.say('Todd', ['What do we build? Great question. We build... tomorrow. Today. We build tomorrow today, so tomorrow doesn\'t have to.',
          'Specifically, right now: Bellwether Heights. Luxury living. Steps from the park. Well, above the park. On top of part of the park. Park-adjacent. Park-on-top-of.']);
        yield g.say('Hazel', '...on top of?');
      } else if (c === 1) {
        yield g.say('Todd', ['Mr. Lumen? Ha! Executive floor. Thirty. Keycard only. I\'ve been up there once, for a "visioning session." There was a small park on the floor.',
          'A model. A little model park. He told me not to touch it. I didn\'t. I think about it a lot.']);
      } else yield g.say('Todd', 'No questions! Love it. Total alignment. You\'re going to go far here. Or stay exactly where you are, which is also success.');
      yield g.say('Todd', ['Okay, that\'s orientation. Next: the quarterly All-Hands. Town Hall, Floor 7. Mandatory.',
        'Before that there\'s Mandatory Fun, also on 7. Skyler runs it. Skyler is... a lot. In a good way. Mostly.',
        'Find a desk, get settled, then head up. Oh—and if the printer talks to you? Do not engage.']);
      s.set('lumen.orientation');
      yield g.walk('lumen_todd', [[14, 8], [12, 8]]);
      g.npc('lumen_todd')?.hide();
      yield g.objective('Attend Mandatory Fun and the All-Hands meeting on Floor 7.');
    });
  },
});

// ---------------------------------------------------------------- Todd (after orientation)
function* toddTalk(g) {
  const s = g.state;
  if (post8(s)) return yield g.say('Todd', ['New quarterly values: Listen. Plant Something. Go Outside. And Lumen.',
    'We kept "Lumen." Some things you can\'t change all at once. But I took the cardboard me home. He\'s in my garden now. Scaring crows.']);
  if (post7(s)) return yield g.say('Todd', ['Victor\'s gone down to the site himself. Dale\'s "taking a personal day" in his car. Kendall\'s running the building.',
    'Honestly? Best day we\'ve ever had. Nobody\'s told me what to say in a while. I\'m saying this. Is this okay?']);
  if (s.flag('lumen.allhands')) return yield g.say('Todd', ['Rough All-Hands. Dale gets... intense about compliance.',
    'If you need something done around here, don\'t ask me. Ask Kendall. Everybody asks Kendall. I ask Kendall. Kendall asks nobody.']);
  yield g.say('Todd', g.random([
    ['Head up to 7 for the All-Hands! Let\'s circle back after. Let\'s circle back on everything. That\'s my whole job. I\'m a circle.'],
    ['My door is always open. It\'s glass. You can see me in here not doing anything. Transparency!'],
    ['Pro tip: if someone asks for a "quick sync," it will not be quick and you will not sync.'],
  ]));
}

// ---------------------------------------------------------------- Kendall, the intern (the only competent person)
function* kendallTalk(g) {
  const s = g.state;
  if (post8(s)) return yield g.say('Kendall', ['They made me Interim VP of Sustainability. They offered me a salary.',
    'I\'m reviewing it for compliance. Dale\'s helping. He\'s very good at it, actually, when it\'s pointed at the right thing.',
    'First initiative: the lobby fountain gets frogs. I\'ve put in the paperwork. Paperwork\'s fun when it\'s for frogs.']);
  if (post7(s)) return yield g.say('Kendall', ['Senior Intern now. Same pay. That\'s zero. But they gave me a chair with arms.',
    'Go. The drill shaft at the site goes straight down—it\'s on page 212. Whatever\'s down there, it\'s been holding up every tree in the neighborhood for a very long time.',
    'Be nicer to it than we were.']);
  if (s.flag('lumen.labAccess')) {
    if (s.flag('lumen.daleBeaten')) return yield g.say('Kendall', ['You beat Dale? In compliance? I\'ve never seen anybody out-comply Dale.',
      'Thirty is the executive floor. Victor will see you. He sees everybody, eventually. He just doesn\'t look up.']);
    return yield g.say('Kendall', ['Twelve. Synergy Lab, server room, then Compliance at the far end. Dale\'s office is the one with the second, smaller lock on the outside of the first lock.',
      'He has the executive keycard on his lanyard. He sleeps in the lanyard. I know because I schedule his naps.']);
  }
  if (s.flag('lumen.allhands')) {
    yield g.say('Kendall', ['Oh, good, you\'re the animals from the All-Hands. Sit. Not there, that chair reports to Todd.',
      'Kendall. Intern. Third year. Unpaid. I run payroll, the printer, the elevators, facilities, and Todd. Todd doesn\'t know.']);
    yield g.say('Kendall', ['I read the environmental report. All of it. Nobody else did. It\'s 400 pages and I read it on the bus.',
      'Page 212: the "root obstruction" under the site isn\'t an obstruction. It\'s connected to every tree, hedge and flowerbed for two miles. It\'s load-bearing. For the whole neighborhood.',
      'I flagged it. Flags go to Compliance. Compliance is Dale. Dale put it in a folder.']);
    if (s.party.includes('quack')) yield g.say('Quack', 'It\'s not an obstruction. I-it\'s the Heartroot. It\'s... it\'s hurt. It keeps saying so.');
    yield g.say('Kendall', ['Okay. Here\'s what you need. Dale\'s on 12, in Compliance. He has the executive keycard. Victor\'s on 30. Victor can stop this. Victor\'s the only one who can.',
      'Interns have access to every floor, because we restock the toner on every floor. Here—I\'ll add your elbow to the 12 access list.']);
    yield g.say(null, 'Kendall types for four seconds. Somewhere in the building, a lock decides it likes you.');
    s.set('lumen.labAccess');
    if (!s.flag('lumen.printerFixed')) {
      s.set('lumen.printerFixed');
      yield g.say('Kendall', 'Also I fixed the printer while I was talking. It was haunted. I un-haunted it. Tray 2 just needed to be heard.');
    }
    yield g.say('Kendall', 'Go. If anybody stops you, say you\'re "circling back." Nobody will ask from where.');
    return yield g.objective('Take the elevator to Floor 12 and find Dale in Compliance.');
  }
  yield g.say('Kendall', g.random([
    ['Hi. Kendall. Intern. Can\'t talk, I\'m doing six people\'s jobs and one of them is Todd\'s.', 'Go to the All-Hands on 7. Everybody important will be there. And Todd.'],
    ['You\'re the new cohort? You\'re animals. That\'s fine. Last cohort was three guys named Brandon. You\'re an upgrade.', 'All-Hands is on 7. Do the fun first. Skyler won\'t let you in otherwise.'],
  ]));
}

// ======================================================================= FLOOR 7 — WELLNESS / CAFETERIA / TOWN HALL / HR
defineMap('lumen_breakroom', {
  name: 'Lumen HQ — 7F Wellness', w: 28, h: 22, music: 'office', bg: 'office', ground: T.TILE,
  build(m) {
    shell(m, 1, 1, 26, 20, T.TILE);
    elevatorBank(m, 'lumen_breakroom', 12, 2, 4);
    m.spawn('elevator', 13, 4, 'down');
    m.start(13, 4, 'down');
    m.rect(T.CARPET, 11, 3, 6, 2);
    m.check(10, 2, function* (g) {
      yield g.say(null, ['A sign: "FLOOR 7 — WELLNESS. You are now entering a mandatory relaxation zone."',
        'Underneath: "Relaxation is tracked."']);
    });

    // ---- Nourish™ cafeteria (left): counter + chef + tables
    m.rect(T.WOOD, 1, 3, 9, 3);
    m.rect(T.CONCRETE, 1, 5, 8, 1);
    m.solid(1, 5, 8, 1);
    for (const x of [2, 4, 6]) PA(m, ['counter', 'reception', 'desk'], x, 5, { solid: false, dx: 8 });
    m.npc('lumen_chef', 4, 4, { look: LOOK.chef, dir: 'down', talk: chefTalk });
    m.check(1, 5, chefTalk, { w: 8 });
    PA(m, ['menuboard', 'sign'], 7, 2, { solid: false });
    m.check(7, 2, function* (g) {
      yield g.say(null, ['TODAY AT NOURISH™:', 'Grain Bowl (it\'s grains) · Kombucha (Jory\'s) · Cold Brew (20 hrs) · Leftover Catering (from a meeting that ended, we think)',
        'SOUP OF THE DAY: Soup of Yesterday.']);
    });
    for (const [x, y] of [[2, 9], [6, 9], [2, 13], [6, 13]]) {
      PA(m, ['cafetable', 'table', 'picnic'], x, y, { dx: 8 });
      m.solid(x, y, 2, 1);
    }
    PA(m, ['vending', 'vendingmachine'], 9, 3, {});
    m.solid(9, 3, 1, 1);
    m.check(9, 3, function* (g) {
      yield g.say(null, ['A vending machine. Everything costs "1 Lumen Credit." Nobody knows what a Lumen Credit is or how to get one.',
        'A granola bar has been hanging off the spiral for six years. It is now part of the building\'s structure.']);
    });
    m.npc('lumen_eater', 3, 10, {
      look: LOOK.worker4, dir: 'up', talk: function* (g) {
        const s = g.state;
        if (post8(s)) return yield g.say('Accountant', 'I ate lunch outside today. A squirrel took my chip. It was the best thing that\'s happened to me all fiscal year.');
        yield g.say('Accountant', ['I eat lunch at my desk. This isn\'t my desk. This is a table I\'m treating like my desk.',
          'Don\'t tell anybody. Wellness says we\'re supposed to "unplug." I unplugged my monitor and brought it here. It\'s on my lap.']);
        if (s.party.includes('hazel')) yield g.say('Hazel', 'Is that a chip. Is that one chip. I\'m not asking for it. I\'m just noting the chip.');
      },
    });
    m.npc('lumen_salad', 7, 13, {
      look: LOOK.worker3, dir: 'left', talk: function* (g) {
        yield g.say('Analyst', g.random([
          ['Do you know how hard it is to get a seat on Taco Tuesday? People camp. Literally. Someone brought a tent in from Outdoor Retail.'],
          ['I\'m doing a cleanse. It\'s just kombucha. I\'ve been cleansed for nine days. I can see through time.'],
        ]));
      },
    });

    // ---- lounge (middle/bottom): ping-pong, nap pod, Carol's cake, kombucha tap
    m.rect(T.WOOD, 9, 12, 11, 9);
    PA(m, ['pingpong', 'table'], 13, 15, { dx: 8 });
    m.solid(12, 14, 4, 2);
    m.check(12, 14, function* (g) {
      yield g.say(null, ['A ping-pong table. In the eight years since it was installed as a "culture investment," nobody has played it, because playing it would mean not working, and someone might see.',
        'The ball is still in its original packaging.']);
      if (g.state.party.includes('pip')) yield g.say('Pip', 'I could play ping-pong. I\'d be the ball, though. That\'s just my size. It\'s a size thing.');
    }, { w: 4, h: 2 });
    couch(m, 10, 19);
    m.check(11, 19, function* (g) {
      yield g.say(null, 'A NAP POD. "Sleep is a growth lever." Inside: a pillow, a fan, and a sticky note with a stopwatch drawn on it. 20 minutes max. Shelly considers it a personal challenge.');
    });
    PA(m, ['cake', 'table'], 17, 18, {});
    m.solid(17, 18, 1, 1);
    m.check(17, 18, function* (g) {
      const s = g.state;
      if (!s.flag('lumen.cake')) {
        s.set('lumen.cake');
        yield g.say(null, ['A half-eaten sheet cake. The frosting says "HAPPY BIRTHDAY CA" — the rest has been eaten by people who have never met Carol.',
          'A card next to it has forty signatures. Twenty say "Happy birthday!!" One says "Who is Carol?" One says "I\'m Carol, this isn\'t my birthday."']);
        yield g.give('lumen_sheetcake', 2);
      } else yield g.say(null, '"HAPPY BIRTHDAY C" — someone has had another slice. The cake grows smaller. Carol remains a mystery.');
    });
    PA(m, ['keg', 'tap', 'watercooler'], 19, 13, {});
    m.solid(19, 13, 1, 1);
    m.check(19, 13, function* (g) {
      yield g.say(null, 'The kombucha tap. Labeled "JORY\'S BATCH #44 — DO NOT TOUCH (ok you can touch)." It burbles to itself like it\'s thinking.');
    });
    m.npc('lumen_jory', 18, 15, {
      look: LOOK.nikhil, dir: 'left', wander: 1, talk: function* (g) {
        const s = g.state;
        if (post8(s)) return yield g.say('Jory', 'I took my SCOBY to the park. I set it free in the pond. Is that bad? The ducks seemed into it.');
        yield g.say('Jory', ['Jory. I brew the office kombucha. It\'s not my job. My job is "Data." But the kombucha needs me more.',
          'Batch forty-four is alive. Like, alive. It has preferences. It doesn\'t like Todd.']);
        if (s.party.includes('spike')) yield g.say('Spike', 'I respect anything that doesn\'t like Todd on instinct.');
      },
    });
    m.npc('lumen_ukulele', 15, 19, {
      look: LOOK.worker2, dir: 'up', talk: function* (g) {
        yield g.say('Culture Committee', ['I am the Culture Committee. All of it. I have a ukulele.',
          g.flag('ch5.done') ? 'A pigeon has been leaving me pamphlets. Strong arguments. Great penmanship, for a bird.' : 'Would you like to hear our company song? It\'s two chords. I\'m still looking for the third.']);
      },
    });
    plant(m, 9, 11); // (20,11) is the Town Hall doorway: keep it clear

    // ---- HR (bottom right)
    partition(m, 21, 15, 2, 1); partition(m, 24, 15, 3, 1); partition(m, 21, 16, 1, 5);
    m.rect(T.CARPET, 22, 16, 5, 5);
    PA(m, ['desk', 'officedesk'], 24, 18, { dx: 8 });
    m.solid(24, 18, 2, 1);
    PA(m, ['filing', 'cabinet', 'filecabinet'], 26, 16, {});
    m.solid(26, 16, 1, 1);
    m.check(26, 16, function* (g) {
      yield g.say(null, ['A filing cabinet labeled FORMS. Inside: Form 27B/6, Form 27B/7 ("Re: 27B/6"), and a form for requesting more forms.',
        'And, at the back: an empty folder labeled "CONCERNS (ROUTED TO COMPLIANCE)."']);
    });
    m.npc('lumen_janet', 25, 19, { look: LOOK.janet, dir: 'up', talk: janetTalk });
    m.check(24, 18, janetTalk, { w: 2 });

    // ---- Town Hall (top right): stage, screen, chairs
    partition(m, 17, 3, 1, 9);
    partition(m, 17, 11, 3, 1); partition(m, 21, 11, 6, 1);
    m.rect(T.CARPET, 18, 3, 9, 8);
    m.rect(T.WOOD, 18, 3, 9, 2);
    PA(m, ['screen', 'projector', 'whiteboard'], 22, 2, { solid: false, dx: 8 });
    PA(m, ['podium', 'lectern'], 22, 4, {});
    m.solid(22, 4, 1, 1);
    for (const y of [7, 9]) for (const x of [19, 20, 24, 25]) PA(m, ['chair', 'officechair'], x, y, { solid: false });
    m.solid(19, 7, 2, 1); m.solid(24, 7, 2, 1); m.solid(19, 9, 2, 1); m.solid(24, 9, 2, 1);
    m.check(22, 2, function* (g) {
      const s = g.state;
      yield g.say(null, post7(s)
        ? 'The projector still shows the last slide: "Q&A." Someone has added, in marker on the wall beneath it: "A: no."'
        : s.flag('lumen.allhands')
          ? 'The screen shows "ROOT REMEDIATION — PHASE 2." A small cartoon shovel gives a thumbs-up. Shovels do not have thumbs.'
          : 'The screen reads: "Q3 ALL-HANDS — Finishing What Nature Started." A countdown clock reads 00:00. It has read 00:00 for a while.');
    }, { w: 2 });
    // seated attendees (they stay; nobody told them they could leave)
    const seats = [[19, 8, 'worker1', 'Analyst'], [25, 8, 'worker3', 'Associate'], [24, 10, 'worker4', 'Coordinator'], [25, 10, 'worker2', 'Specialist']];
    for (const [x, y, lk, title] of seats) {
      m.npc('lumen_seat_' + x + '_' + y, x, y, {
        look: LOOK[lk], dir: 'up', talk: function* (g) {
          const s = g.state;
          if (post8(s)) return yield g.say(title, 'Someone finally told us we could leave. It was a duck. Through the window. It was very clear about it.');
          if (s.flag('lumen.allhands')) return yield g.say(title, g.random([
            ['The meeting ended forty minutes ago. Nobody has told us we can leave.', 'I\'ve missed two other meetings because I\'m in this one. It\'s fine. They\'re also about this one.'],
            ['Dale said "take it offline." I took it offline. It\'s in my car. I don\'t know what to do with it.'],
            ['Did the duck ask a question? I\'ve never seen anyone ask a question. I didn\'t know we could.'],
          ]));
          yield g.say(title, g.random([
            ['Got here early for a good seat. Every seat is the same seat. I got here early anyway.'],
            ['I brought a notepad. I always bring a notepad. I write "All-Hands" at the top and then I draw a horse.'],
            ['Is this the meeting about the meeting? Or the meeting? I can never tell until someone says "great question."'],
          ]));
        },
      });
    }
    m.npc('lumen_dale_ah', 22, 5, { look: LOOK.dale, dir: 'down', when: s => !s.flag('lumen.allhands'),
      talk: function* (g) { yield g.say('Dale', 'The All-Hands will begin when all hands are present. I am counting hands. You are... affecting my count.'); } });

    // ---- Skyler & Mandatory Fun at the Town Hall door (21,11)
    m.npc('lumen_skyler', 20, 12, { look: LOOK.skyler, dir: 'down', when: s => !s.flag('lumen.fun'), talk: skylerFun });
    m.npc('lumen_skyler2', 23, 13, { look: LOOK.skyler, dir: 'left', when: s => s.flag('lumen.fun'), talk: function* (g) {
      const s = g.state;
      if (post8(s)) return yield g.say('Skyler', ['We\'re replacing Mandatory Fun with Optional Fun. Attendance is down 90%. Fun is up 400%.',
        'I don\'t know what to do with this data. I\'m having so much fun not knowing.']);
      if (post7(s)) return yield g.say('Skyler', 'Mr. Lumen left without doing the exit survey! Do you think he\'s okay? He seemed... sad-fun. That\'s a fun I don\'t have a game for.');
      yield g.say('Skyler', g.random([
        ['Fun fact: this floor\'s carpet was chosen by a committee of nine over six months. The color is called "Neutral Excitement."'],
        ['You did SO well at fun. I\'m putting it in your file. Your file is mostly fun now.'],
        ['Trust fall rematch? No? That\'s okay! Declining is also a valid form of fun! (It isn\'t.)'],
      ]));
    } });
    // the door itself: blocked until Mandatory Fun is done
    m.trigger(21, 11, 3, 2, function* (g) {
      if (!g.flag('lumen.orientation')) {
        yield g.say(null, 'A sign on the Town Hall door: "ALL-HANDS IN PROGRESS SOON. ALL HANDS ONLY." Maybe find out where you\'re supposed to be first. (Floor 4 Orientation.)');
        yield g.walk('player', [[22, 14]]);
        return;
      }
      if (!g.flag('lumen.fun')) {
        yield g.say('Skyler', 'WAIT! Whoa whoa whoa. Nobody enters the All-Hands without completing Mandatory Fun! It\'s in the handbook! Page one! The handbook is one page!');
        yield g.walk('player', [[22, 14]]);
        yield* skylerFun(g);
      }
    }, { when: s => !s.flag('lumen.fun') });
    // the All-Hands itself
    m.trigger(18, 6, 9, 2, allHands, { once: 'lumen.allhands', when: s => s.flag('lumen.fun') && s.flag('ch7.started') });

    // ---- enemies: the wellness floor is tame-ish
    m.spawns([{ x: 9, y: 6, w: 7, h: 5 }, { x: 2, y: 15, w: 6, h: 5 }], [['synergy', 2], ['poster', 2], ['intern', 2], ['manager', 1]], 2);
    m.present(1 + 1, 19, 'lumen_catering', 'lumen.present.catering');
    m.present(26, 3, 'lumen_lanyard', 'lumen.present.lanyard');
  },
});

// ---------------------------------------------------------------- chef
function* chefTalk(g) {
  const s = g.state;
  if (post8(s)) yield g.say('Chef Ines', 'New menu! Everything\'s from the community garden. The garden doesn\'t exist yet. So today it\'s just a radish. It\'s a great radish.');
  else yield g.say('Chef Ines', g.random([
    ['Nourish™! I used to have a restaurant. It had a name. Now it has a ™.'],
    ['Corporate says the food has to "tell a story." The grain bowl\'s story is: it\'s a bowl. Of grain. Spoiler.'],
    ['Late lunch? Good. The early people take all the dressing. They hoard it. There\'s a guy on 4 with eleven ranches.'],
  ]));
  yield g.shop('lumen_cafeteria');
}

// ---------------------------------------------------------------- HR
function* janetTalk(g) {
  const s = g.state;
  if (post8(s)) return yield g.say('Janet', ['I\'ve opened a new file. "Things That Went Right."', 'It\'s very thin. I\'m so proud of it. I take it out and look at it.']);
  if (post7(s)) return yield g.say('Janet', ['Mr. Lumen came by before he left. He asked if there was a form for "changing your mind."',
    'There isn\'t. I\'ve worked here twenty-two years. I\'m drafting one now. It\'s mostly blank space.']);
  if (s.flag('lumen.allhands')) return yield g.say('Janet', ['HR. I saw the All-Hands. Asking a question in Q&A? Brave. Reckless. I have a form for it, but I\'m not going to file it.',
    'Between you and me: I\'ve been forwarding concerns about the dig to Compliance for months. Compliance is a folder. Folders don\'t have ears.']);
  yield g.say('Janet', g.random([
    ['Janet, HR. Is this about a complaint? A compliment? A complaint about a compliment? I have a form for that. It\'s 27B/9.'],
    ['Welcome to the team! Your benefits include: dental, vision, and a sense of belonging, which is provisional.'],
    ['Animals are permitted in the office under policy 4.12, "Emotional Support." Which of you is supporting whom? ...All of you. Each other. Good. That\'s the policy.'],
  ]));
}

// ---------------------------------------------------------------- Mandatory Fun
function* skylerFun(g) {
  const s = g.state;
  if (!s.flag('lumen.orientation')) {
    return yield g.say('Skyler', 'Hi!! Are you onboarding? You need to do Orientation on 4 first! Then FUN! Fun is second! Fun is always second!');
  }
  yield g.say('Skyler', ['HI. Skyler! Chief Culture Officer! I make the fun happen. Legally.',
    'Before the All-Hands, every new hire completes Mandatory Fun. It\'s three short activities and you will love them, and that\'s an instruction.']);
  // 1. Two truths and a lie
  yield g.say('Skyler', 'Activity one: TWO TRUTHS AND A LIE! You go first, turtle! Tell us two true things and one lie!');
  const a = yield g.ask('What does Shelly say?', ['I am 62. I like lettuce. I can run.', 'I have seen four fountains.', 'I don\'t want to play.']);
  if (a === 0) yield g.say('Skyler', 'Ooh. Ooh! The lie is... "I like lettuce"! ...No? The RUNNING? Oh my gosh. That\'s so sad. I love that for you.');
  else if (a === 1) {
    yield g.say('Shelly', 'I have seen four fountains come and go. I have seen four fountains come and go. I have seen four fountains come and go.');
    yield g.say('Skyler', '...Those are all the same. Which is the lie? ...They\'re all true? That\'s not the game! That\'s incredible! You broke the game! Fun!');
  } else {
    yield g.say('Shelly', 'I don\'t want to play.');
    yield g.say('Skyler', 'Is THAT the lie?? ...It\'s not? Okay! Okay. That\'s okay. I\'ll put you down as "playful."');
  }
  // 2. Icebreaker
  yield g.say('Skyler', 'Activity two: ICEBREAKER! Everyone say your name and one fun fact!');
  yield g.say('Hazel', 'Hazel. Fun fact: I have buried four hundred and twelve acorns this year and I remember where every one is. Their names are—');
  yield g.say('Skyler', 'Let\'s keep it moving!');
  yield g.say('Spike', 'Spike. Three-time Best In Show. Fun fact: I was robbed of a fourth.');
  yield g.say('Pip', 'Pip. Fun fact: I own a business. Fun fact two: I own a second business. That one\'s mostly in the first business.');
  if (s.party.includes('quack')) yield g.say('Quack', 'Q-Quack. Fun fact: I... I can fly. I don\'t like to. Lately.');
  yield g.say('Skyler', 'Wow. What a team. I\'m tearing up. I\'m allowed to, it\'s the wellness floor.');
  // 3. Trust fall
  yield g.say('Skyler', 'Activity three: TRUST FALL! Turtle! Fall backwards, and trust that your team will catch you!');
  const c = yield g.ask('Fall backwards?', ['Fall.', 'Fall, but slowly.']);
  yield g.say(null, c === 0
    ? 'Shelly falls backwards. Nobody catches her. She lands on her shell, which is what it\'s for. She spins gently for a while.'
    : 'Shelly falls backwards over the course of nine seconds. Everyone has time to get into position. Hazel catches her and immediately regrets it.');
  yield g.say('Shelly', '...That was fine. I trust the floor.');
  yield g.say('Skyler', ['TEAM! That\'s MANDATORY FUN COMPLETE! You are now cleared for the All-Hands!',
    'Go on in. Sit anywhere. Dale\'s presenting. Dale gets... intense. Fun intense! Not fun.']);
  s.set('lumen.fun');
  g.refresh();
  yield g.objective('Go into the Town Hall for the All-Hands meeting.');
}

// ---------------------------------------------------------------- All-Hands
function* allHands(g) {
  const s = g.state;
  yield g.say(null, 'The lights dim. A screen glows. Someone in the back coughs in a way that sounds like a question.');
  yield g.face('player', 'up');
  yield g.say('Dale', ['Good morning. I am Dale. Vice President of Compliance. Please silence your phones. Please silence your thoughts.',
    'Agenda. Item one: the groundbreaking for Bellwether Heights is tomorrow at 9 a.m., to coincide with the Bellwether Day Parade.',
    'There will be a marching band. The marching band has signed a waiver.']);
  yield g.say('Dale', ['Item two: Phase 2. "Root Remediation." Our survey drill has located a legacy root obstruction beneath the site.',
    'Tomorrow, we remove it. Completely. A clean foundation. A finished park. No more cracked fountains. No more surprises.']);
  yield g.emote('player', '!');
  if (s.party.includes('quack')) yield g.say('Quack', '(whispering) That\'s... that\'s the Heartroot. They\'re going to pull out the Heartroot.');
  yield g.say('Hazel', '(whispering) Every tree. Every hedge. Every acorn I ever buried is plugged into that thing.');
  yield g.say('Dale', ['A brief message from our founder.']);
  yield g.flash('#cfe0ff');
  yield g.say('Victor (on screen)', ['Thirty years ago I promised this city a park it would never have to worry about.',
    'Every fountain I built down there, something underneath cracked it. Every path heaved. Every year.',
    'Tomorrow we finish what we started. I\'m sorry it took so long.']);
  yield g.say(null, 'The screen goes dark. Nobody claps, then everybody claps, out of fear that someone else would clap.');
  yield g.say('Dale', 'Item three: Q&A. There are no questions. Thank you.');
  const q = yield g.ask('Raise a flipper?', ['Ask a question.', 'Stay quiet.']);
  if (q === 0) {
    yield g.say('Shelly', ['Excuse me.', '...', 'Does the park want to be finished?']);
    yield g.say(null, 'Silence. Forty employees turn around in their chairs at the same time, very slowly, like sunflowers.');
    yield g.say('Dale', ['That is... not a question for this forum. Please take it offline.', 'Please take it very far offline.']);
  } else {
    yield g.say(null, 'Shelly stays quiet. But the Rootphone in Pip\'s bag picks that exact moment to crackle, loudly, across the whole Town Hall:');
    yield g.say('Rootphone', '"ow. stop. please."');
    yield g.say('Dale', 'Whose phone is that. Phones were to be silenced. I said that. It was item zero.');
  }
  yield g.emote('lumen_dale_ah', '!');
  yield g.say('Dale', ['...Wait.', 'Is that a duck? Is that a hamster? Is that a TURTLE? Why does that badge have an elbow on it?',
    'This is a COMPLIANCE matter. I am noting your names. I am noting your elbow. You will be hearing from Compliance. I am Compliance.']);
  yield g.say('Dale', 'This All-Hands is adjourned. Do not leave.');
  yield g.walk('lumen_dale_ah', [[22, 6], [21, 6], [21, 11], [21, 13], [16, 13], [14, 4]]);
  g.npc('lumen_dale_ah')?.hide();
  s.set('lumen.allhands');
  yield g.say('Spike', 'He took the elevator up. Up. Nobody storms out of a meeting going UP unless they have an office up there.');
  yield g.say('Pip', 'We need someone who knows how this place works. Someone who actually does stuff. Does anybody here actually do stuff?');
  yield g.say('Specialist', '(whispering) ...Kendall. Ask Kendall. Floor 4, by the printer. She\'s an intern. She does everything.');
  yield g.objective('Find Kendall the intern by the printers on Floor 4.');
}
