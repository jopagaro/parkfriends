// Lumen HQ — Floor 12 (Synergy Lab · Server Room · Compliance, boss: Dale) and
// Floor 30 (Executive Suite: Victor Lumen and the scale model). Chapter 7 finale.
import { defineMap } from '../world/map.js';
import { T } from '../art/terrain.js';
import {
  P, PA, shell, hwall, vwall, panel, rug, couch, plant, window_, worker, pod,
  LOOK, elevatorBank, post7, post8, critter,
} from './lumen_common.js';

const inParty = (s, id) => s.party.includes(id);
// the Stair Guy's look (same in lumen.js) — post-ch8 running gag: lobby → 12F → 30F
const STAIR_GUY = { skin: 'b', hair: '#5a3a20', shirt: '#e8dca0', pants: '#3a3a4a', accent: '#3a6a3a', accentStyle: 'tie' };
// gray metal filing cabinets, w tiles, solid (falls back to a goods-less shelf)
function cabinets(m, x, y, w, seed = 0, color = '#a8aebc') {
  m.solid(x, y, w, 1);
  if (!PA(m, ['filing_cabinet', 'shelf'], x, y, { w, color, goods: false, seed, dx: -8, solid: false })) m.rect(T.CONCRETE, x, y, w, 1);
}
// a mixed storage row: same solid footprint as a cabinet run, but broken up so
// it reads as a lab, not an archive. segs: ['cab', n] | ['rack'] (2) | ['bench'] (2) | ['spill'] (1)
function mixRow(m, x, y, segs, seed = 0) {
  let cx = x;
  for (const [kind, n = 1] of segs) {
    if (kind === 'cab') { cabinets(m, cx, y, n, seed + cx); cx += n; }
    else if (kind === 'rack') { racks(m, cx, y, 1); cx += 2; }
    else if (kind === 'bench') {
      m.solid(cx, y, 2, 1);
      if (!PA(m, ['table'], cx, y, { dx: 8, color: '#c8ccd8', mug: true, solid: false })) m.rect(T.CONCRETE, cx, y, 2, 1);
      P(m, 'papers', cx, y, { dx: 8, dy: -9, solid: false });
      cx += 2;
    } else if (kind === 'spill') {
      cabinets(m, cx, y, 1, seed + 5);
      P(m, 'papers', cx, y + 1, { dy: -10, solid: false });
      cx += 1;
    }
  }
}
// a vertical interior wall that reads as a wall (not a hole): a column of
// cubicle-style panels on a concrete base, one per row, all solid
function pcol(m, x, y, h, color = '#c6ccda') {
  for (let j = y; j < y + h; j++) {
    m.rect(T.CONCRETE, x, j, 1, 1);
    m.solid(x, j, 1, 1);
    P(m, 'cubicle', x, j, { w: 1, dx: -8, solid: false, color, seed: j });
  }
}
// a server rack row: blinking lab machines, 2 tiles each
function racks(m, x, y, n) {
  m.solid(x, y, n * 2, 1);
  let any = false;
  for (let i = 0; i < n; i++) any = !!P(m, 'labmachine', x + i * 2, y, { dx: 8, color: '#8a92a8', solid: false }) || any;
  if (!any) m.rect(T.CONCRETE, x, y, n * 2, 1);
}
// the sad office fern: critter art if the plant enemy has art, else a pot + check
function fern(m, id, x, y, talk, when) {
  const a = critter('plant', null);
  if (a.enemyArt) return m.npc(id, x, y, { enemyArt: 'plant', dir: 'left', talk, when });
  plant(m, x, y, { pot: '#7a6a5a' });
  m.check(x, y, talk, { when });
  return null;
}

// ======================================================================= FLOOR 12 — SYNERGY LAB / SERVERS / COMPLIANCE
defineMap('lumen_lab', {
  name: 'Lumen HQ — 12F Synergy Lab', w: 30, h: 24, music: 'office', bg: 'office', ground: T.OFFICE,
  build(m) {
    shell(m, 1, 1, 28, 22, T.OFFICE, 'lab');
    // zone floors (before walls so walls draw on top)
    m.rect(T.TILE, 1, 7, 10, 16);            // server room (cold tile)
    m.rect(T.CARPET, 23, 14, 6, 9);          // Dale's office
    // ---- elevator hub (x1..10, y3..6)
    elevatorBank(m, 'lumen_lab', 3, 2, 4);
    m.spawn('elevator', 4, 4, 'down');
    m.start(4, 4, 'down');
    rug(m, 2, 3, 6, 2, '#5a7ab8');
    m.check(8, 2, function* (g) {
      yield g.say(null, ['FLOOR 12 — SYNERGY LAB · SERVER ROOM · COMPLIANCE',
        'Small print: "Synergy Lab is a judgment-free zone. Judgments may be filed with Compliance."']);
    });
    P(m, 'city_poster', 1, 2, { kind: 'concert', big: true, frame: '#3a3a4a', dx: 8, solid: false }); // IDEATION print
    P(m, 'city_poster', 8, 2, { kind: 'sign', big: true, solid: false });                          // floor sign
    P(m, 'city_poster', 17, 2, { kind: 'chart', big: true, frame: '#8a92a8', dx: 8, solid: false }); // sprint board
    P(m, 'city_poster', 28, 2, { kind: 'soap', solid: false });                                    // BLUE SKY
    P(m, 'city_radiator', 9, 3, { dx: 2 });
    m.check(9, 3, function* (g) {
      yield g.say(null, post8(g.state)
        ? 'The radiator. Someone has set a seed tray on top of it. Twelve sprouts lean toward it like it\'s telling a story.'
        : 'A radiator, painted over so many times it no longer opens or closes. It is the only warm thing on Floor 12. Nikhil visits it on his breaks. He calls it "networking."');
    }, { w: 2 });
    m.check(1, 2, function* (g) {
      yield g.say(null, 'A framed print of a lightbulb with a brain inside it. Or a brain with a lightbulb inside it. It is titled "IDEATION." Neither the brain nor the lightbulb looks well.');
    }, { w: 2 });
    plant(m, 1, 6);
    PA(m, ['printer'], 9, 6, {});
    m.solid(9, 6, 1, 1);
    m.check(9, 6, function* (g) {
      const s = g.state;
      if (post8(s)) return yield g.say(null, 'The printer is printing a single page: a pressed leaf, very carefully photocopied. Someone has taped it to the wall.');
      yield g.say(null, ['The printer prints a page by itself as you approach. It says "OW" in 72-point Helvetica.',
        'Then it prints a second page: "SORRY. PAPER JAM." Then a third: "NOT SORRY ABOUT THE FIRST ONE."']);
    });
    PA(m, ['vending'], 11, 3, {});
    m.solid(11, 3, 1, 1);
    m.check(11, 3, function* (g) {
      yield g.say(null, ['A vending machine that sells only one item: "IDEA FUEL™ (it\'s gum)."',
        'The coil is empty. Somebody had all the ideas.']);
    });
    worker(m, 'lumen_lab_ray', 7, 5, {
      look: LOOK.janitor, name: 'Custodian Ray', wander: 2, dir: 'left',
      lines: [["I clean all thirty floors. Thirty's the cleanest. Nobody up there touches anything.",
        "Except Mr. Lumen. He tracks dirt onto that carpet from watering his plants. I never say anything. I kind of like it. It's the only dirt in the building that's on purpose."]],
      post7: ["Somebody took the private elevator down. The one I'm not allowed to clean.",
        "You know there's roots coming through the bottom of that shaft? Little white ones. I never told anybody. Nobody ever asked the custodian about roots."],
      post8: "Less dirt on the thirtieth floor carpet these days. Mr. Lumen's outside more. I... miss it a little. I've started tracking some in myself.",
    });
    worker(m, 'lumen_lab_waiter', 2, 5, {
      look: LOOK.worker4, name: 'Deck Associate', dir: 'up',
      lines: [["I build the slides for the thirtieth floor. Not the words. Someone else does the words. A third guy makes the words smaller.",
        "My best work is slide fourteen of the Bellwether deck: a stock-photo family laughing at a salad. I found that salad. It took me a week."],
        ["Elevator's slow. I'm presenting on 30. They said \"bring the deck.\" Nobody said which deck. I brought all of them. They're the same deck in different fonts."]],
      post8: "A guy passed me on the stairs this morning going UP. Wheezing. Wouldn't take a granola bar. Said he was \"doing it properly.\"",
    });
    worker(m, 'lumen_stairguy_12', 1, 4, {
      look: STAIR_GUY, name: 'Accounts Receivable', dir: 'right', when: post8,
      lines: '(winded) Twelve. It\'s Thursday. I\'ve befriended a fire extinguisher. His name is Rick. Go on without me.',
    });

    // ---- SERVER ROOM (x1..10, y9..22) behind a wall with a door at x5..6
    hwall(m, 1, 8, 4, 'lab'); hwall(m, 7, 8, 4, 'lab');
    pcol(m, 11, 9, 14, '#b8c2d4');
    P(m, 'city_poster', 2, 8, { kind: 'notice', dx: 8, solid: false });
    m.check(1, 7, function* (g) {
      yield g.say(null, ['SERVER ROOM. KEEP DOOR CLOSED. (There is no door.)', 'TEMPERATURE: 61 degrees. HOODIES: RECOMMENDED. FEELINGS: DISCOURAGED.']);
    }, { w: 4, h: 2 });
    racks(m, 2, 11, 3);
    mixRow(m, 2, 14, [['cab', 3], ['rack'], ['spill']], 3);
    racks(m, 2, 17, 3);
    mixRow(m, 2, 20, [['cab', 2], ['bench'], ['cab', 2]], 7);
    m.check(2, 11, function* (g) {
      yield g.say(null, g.random([
        'A server rack. Green lights blink in no pattern. Then, briefly, in a pattern. Then not.',
        'A label on the rack: "LUMEN-PROD-07 — DO NOT TOUCH — this means you, Todd."',
        'The rack is warm. It is humming. If you put your ear close, the hum is very low, and very slow, like breathing.',
      ]));
    }, { w: 6 });
    m.check(2, 17, function* (g) {
      yield g.say(null, ['A server rack labeled "BELLWETHER HEIGHTS — SITE TELEMETRY."',
        'A small screen shows the drill shaft at Site 1: DEPTH 40 ft. TARGET 212 ft. A line on the graph labeled "OBSTRUCTION" pulses, slowly.']);
    }, { w: 6 });
    m.check(2, 14, function* (g) {
      yield g.say(null, 'Tape backups. Shelves of them. Each labeled with a quarter and a year. A gap in the middle where Q3 should be. A sticky note: "Q3 is still happening. Please stop asking."');
    }, { w: 6 });
    m.check(2, 20, function* (g) {
      yield g.say(null, 'More tapes, labeled "ARCHIVE: PARK SURVEYS 1991-1996 (V.L.)." A spider has lived here a long time and has made it very nice.');
    }, { w: 6 });
    worker(m, 'lumen_nikhil', 9, 12, {
      look: LOOK.nikhil, name: 'Nikhil', dir: 'left',
      lines: ["IT. Nikhil. Server room's kept at 61 degrees. I wear two hoodies. One's for me. One's for the servers, emotionally.",
        "You know what's weird? After hours, when the building's empty, the servers hum. Low. And it's not the fans. I've checked the fans. I've replaced the fans.",
        "It's the same hum you hear standing in the park at night. Under your feet. Like the ground is thinking about something and doesn't want to bother you with it."],
      post7: ["The hum stopped the second the private elevator went down. Up here, anyway. Put your ear to the basement floor and it's still going down there. Louder.", "I put on a third hoodie. It didn't help. It's not a cold-type problem."],
      post8: ["Hum's different now. Softer. Like a cat that's decided you're okay.", "I've stopped wearing hoodies. Well. I wear one. For the servers."],
      extra: function* (g) {
        const s = g.state;
        if (!post7(s) && inParty(s, 'quack') && !s.flag('lumen.nikhilQuack')) {
          s.set('lumen.nikhilQuack');
          yield g.say('Quack', "That's it. That's the hum. That's what it sounds like by the reeds. It's coming up through the building?");
          yield g.say('Nikhil', "...Through the foundations, I guess. This whole tower's sitting on the same bedrock as the park. Huh. I've been listening to a park for six years.");
        }
      },
    });
    worker(m, 'lumen_deb', 9, 18, {
      look: LOOK.worker2, name: 'Joyce from Backups', dir: 'left',
      lines: ["Backups. Everything in this building gets copied to tape and stored in a mountain in another state.",
        "If the whole city vanished tomorrow, there'd still be a perfect copy of the Q2 synergy report. In a mountain. Forever.",
        "...Nobody backed up the park. I just thought of that. Huh. That's going to keep me up."],
      post7: "I tried to back up the park. I put a tape recorder on the lawn overnight. It recorded nine hours of a very quiet hum and one goose.",
      post8: ["I asked the park if it wanted to be backed up. Professor Plumb lent me a Rootphone.", "The park said \"no thank you.\" Very polite. I'm respecting its wishes."],
    });
    worker(m, 'lumen_sysadmin', 1, 15, {
      look: LOOK.worker1, name: 'Sysadmin (On Call)', dir: 'right',
      lines: [["(He is asleep on a pile of spare keyboards. His pager is taped to his forehead.)", "Zzz... ticket closed... resolution... user was a goose... zzz..."],
        ["Zzz... everybody's password... is their dog's name... and every dog... is named Password1... zzz..."]],
      post8: "Zzz... it was a tree... zzz... the whole network... it was a tree the whole time...",
    });
    m.check(11, 9, function* (g) {
      yield g.say(null, 'A thermostat, locked in a clear plastic box. The box is also locked in a box. The setting is 61 degrees. Someone has scratched "WHY" into the outer box.');
    });
    m.present(2, 22, 'lumen_reply_all', 'lumen.present.replyall');
    m.enemy('printer', 5, 16, { wander: 2, encounter: 'lumen_paperjam' });

    // ---- SYNERGY LAB (x12..28, y3..11)
    pod(m, 13, 3, [
      { id: 'lumen_wen', name: 'Data Scientist', look: LOOK.priya,
        lines: [["I built a model that predicts which meetings could have been an email.", "It's been running for a week. It only ever outputs one word. The word is \"yes.\""]],
        post7: "New model: predicts whether Victor comes back. It keeps outputting a picture of a tree. I didn't train it on trees. I didn't train it on pictures.",
        post8: ["I'm modeling root networks now. Turns out the whole neighborhood is one organism.", "My manager asked for a slide. I sent him a leaf."] },
      { id: 'lumen_tyler', name: 'Growth Hacker', look: LOOK.worker1,
        lines: [["Growth hacker. My OKR is \"up.\" Not up what. Just up. Every Friday I chart it, and it's always up, because I make the chart.", "Last quarter I grew the newsletter 400% by subscribing everyone who has ever walked past the building. Including a dog. He opens every email."]],
        post8: "Growth hacking's different now. I planted a tomato. It's growing. I didn't hack it at all. I'm scared of how good it feels." },
    ], 1);
    pod(m, 24, 3, [
      { id: 'lumen_marisol', name: 'Innovation Associate', look: LOOK.worker3,
        lines: ["We're putting the park on the blockchain. Every tree is a token. You can own a tree.", "You can't touch the tree. Or visit it. Or see it. But you own it. Spiritually. On a server."],
        extra: function* (g) { if (inParty(g.state, 'pip')) yield g.say('Pip', "...How much for the Old Oak. Hypothetically. Asking for my business. Which is me."); },
        post7: "We took the park off the blockchain. The trees didn't notice they were on it. Honestly nobody did. That's the whole history of the blockchain.",
        post8: "New idea: you can own a tree by going and sitting under it. No tokens. Disruptive. Nobody can figure out how to charge for it." },
      { id: 'lumen_bea', name: 'UX Researcher', look: LOOK.kendall,
        lines: [["I'm testing the Bellwether Heights resident app. You tap a button and somewhere, a hedge gets trimmed.", "Users love it. Nobody ever asks which hedge."]],
        post8: "New app: you tap a button and it tells you to go outside. Average session: four seconds. Best-reviewed app we've ever shipped." },
    ], 4);
    // 3D printer printing tiny trees
    PA(m, ['labmachine'], 19, 3, { dx: 8, color: '#e8eef4' });
    m.solid(19, 3, 2, 1);
    m.check(19, 3, function* (g) {
      const s = g.state;
      if (post8(s)) return yield g.say(null, 'The 3D printer has been unplugged. A real seedling sits in the print tray, in a little cup of real dirt. The label says "PROTOTYPE (DO NOT ITERATE)."');
      yield g.say(null, ['A 3D printer, printing a tiny plastic tree. Beside it: four hundred tiny plastic trees, all identical, all perfectly straight.',
        'The label on the bin: "BELLWETHER HEIGHTS LANDSCAPING — APPROVED TREE (1 MODEL)."']);
      if (inParty(s, 'hazel')) yield g.say('Hazel', "One model? ONE?? There are FOURTEEN kinds of oak alone. I know because I've buried acorns from all of them. Steven is a bur oak. He would never be this straight.");
    }, { w: 2 });
    // whiteboards / signs on the wall
    m.check(17, 2, function* (g) {
      yield g.say(null, ['A whiteboard: the Sprint Board. Columns: TO DO / DOING / DONE / BLOCKED.',
        'DONE: "Rebrand mud." DOING: "Root Remediation (big)." BLOCKED: "Root Remediation (it\'s really big)."',
        'In the corner, small, in green marker: "has anyone asked the root?"']);
    }, { w: 2 });
    window_(m, 22, 2);
    m.check(21, 2, function* (g) {
      yield g.say(null, ['A neon sign hangs in front of the window: FAIL FAST.', 'Behind it, through the glass, twelve floors down, the park sits very still, failing slowly, which is how it has always done everything.']);
    }, { w: 2 });
    m.check(28, 2, function* (g) {
      yield g.say(null, 'A whiteboard of sticky notes titled "BLUE SKY." Every sticky note is blue. Every one says "sky." It was a long workshop.');
    });
    // the sprint (a meeting in progress around a table)
    PA(m, ['table'], 19, 8, { color: '#e4e6ee', mug: true });
    m.solid(18, 8, 3, 1);
    m.check(18, 8, function* (g) {
      yield g.say(null, 'The sprint table. Laptops, a half-eaten bagel, and a printout of a dashboard where every number is green except one, which just says "ROOT."');
    }, { w: 3 });
    const sprint = [
      ['lumen_scrum', 17, 8, 'right', 'Scrum Master', LOOK.worker4,
        ["Sprint planning. Somebody said \"let's do this one standing, keep it snappy.\" That was before lunch. Yesterday's lunch.", "Nobody wants to be the first one to sit. It's a whole thing now. Carl's legs are shaking. We're all watching Carl."]],
      ['lumen_po', 21, 8, 'left', 'Product Owner', LOOK.worker2,
        ["The ticket says \"Remove root (big).\" Estimated at three points.", "I think it might be more than three points. I think it might be all the points."]],
      ['lumen_eng', 19, 7, 'down', 'Engineer', LOOK.nikhil,
        ["I asked what \"the root\" is. They added me to a channel called #root-sync. Two hundred people. No messages. Everyone's waiting for someone else to say it first.", "They say it \"blocks the critical path.\" I said, literally? They said yes. Literally."]],
      ['lumen_carl', 19, 9, 'up', 'Carl', LOOK.gary,
        ["(Carl's legs are shaking.)", "I'm fine. I'm totally fine. I'm the last one standing. I mean everybody's standing. I mean I'll be the last one. I have to be."]],
    ];
    for (const [id, x, y, dir, name, look, lines] of sprint) {
      worker(m, id, x, y, {
        look, name, dir, lines,
        post7: id === 'lumen_carl' ? 'I sat down. Everyone cheered. It was the best moment of my career. The sprint is cancelled. We are doing a retro about the sitting.'
          : ['Sprint cancelled. Retro in progress.', 'What went well: Carl sat. What went badly: the root. Action items: go outside? We\'ve never had an action item that was a place.'],
        post8: "The sprint board has one column now. It says LATER. Everything's in it. Velocity has never been lower. Nobody has ever looked more rested.",
      });
    }
    // beanbag lounge + wandering synergist
    PA(m, ['sofa'], 13, 9, { dx: 8, color: '#e8a040', pillow: '#5ab0e0' });
    m.solid(13, 9, 2, 1);
    m.check(13, 9, function* (g) {
      yield g.say(null, 'A beanbag couch, orange, shaped like a lightbulb. It has a dent in it shaped exactly like a person who has had an idea and then lain down until it went away.');
    }, { w: 2 });
    PA(m, ['sofa'], 25, 9, { dx: 8, color: '#8ad060', pillow: '#f06aa0' });
    m.solid(25, 9, 2, 1);
    m.check(25, 9, function* (g) {
      yield g.say(null, 'A green beanbag labeled "THINK SPACE." Someone is asleep in the think space. No—it\'s a coat. Somebody left their coat to think on their behalf.');
    }, { w: 2 });
    worker(m, 'lumen_cso', 23, 7, {
      look: LOOK.brett, name: 'Chief Synergy Officer', wander: 2,
      lines: [["Synergy is when one plus one equals three. I've been asked to produce the third one by Friday."],
        ["I synergize. I align. I leverage. On weekends I fish. Just regular fishing. It's the only thing I do that isn't a metaphor."],
        ["My business card says CHIEF SYNERGY OFFICER on the front, and CHIEF SYNERGY OFFICER on the back. Front and back, fully aligned. That's the job, really."]],
      post7: "Victor's gone dark. In a company this size, a founder going dark creates a vacuum. I'm filling it with synergy. It's not working. It just makes the vacuum feel aligned.",
      post8: "Synergy is when a turtle, a squirrel, a hedgehog, a hamster and a duck walk into a skyscraper and fix it. I've been asked to produce a slide about it. I'm just going to put a picture of you.",
    });
    plant(m, 12, 6); plant(m, 28, 7); plant(m, 12, 11);
    PA(m, ['watercooler'], 28, 10, {});
    m.solid(28, 10, 1, 1);
    m.check(28, 10, function* (g) {
      yield g.say(null, 'A watercooler with a sign: "HYDRATION IS A GROWTH LEVER." The water tastes like the inside of a very clean idea.');
    });
    m.present(27, 10, 'lumen_kombucha', 'lumen.present.kombucha12');
    P(m, 'lumen_banner', 22, 11, { text: 'ALIGN', solid: false }); m.solid(22, 11, 1, 1);
    m.check(22, 11, function* (g) {
      yield g.say(null, ['A banner on a chrome pole: ALIGN.',
        'It was meant to say ALIGNMENT. The print shop ran out of banner. Leadership decided the short version was "more agile" and gave the print shop an award.']);
    });
    worker(m, 'lumen_thoughtleader', 17, 10, {
      look: LOOK.worker1, name: 'Thought Leader', dir: 'right',
      lines: [['(filming himself on his phone) —and THAT is why I wake up at 4 a.m. to journal about synergy. ...Take nine.',
        'Sorry. I post daily. Forty thousand followers. Thirty-nine thousand of them are other thought leaders. We all comment "Agreed." It\'s a whole ecosystem.'],
        ['Today\'s post: "What a Broken Printer Taught Me About Leadership." I haven\'t found out what yet. I post first. The lesson usually turns up in the comments.']],
      post7: 'Today\'s post: "What Our Founder Leaving Taught Me About Leadership." Four thousand likes. I still don\'t know where he went. Nobody in the comments does either.',
      post8: 'I posted a photo of a tomato. No caption. Most engagement I\'ve ever had. I\'ve been doing it wrong for nine years.',
    });
    m.enemy('synergy', 21, 10, { wander: 3, encounter: 'lumen_alignment' });

    // ---- COMPLIANCE (x12..21, y14..22) — a filing-cabinet maze to Dale's office
    hwall(m, 12, 13, 2, 'lab'); hwall(m, 16, 13, 13, 'lab');   // door at x14..15
    P(m, 'city_poster', 16, 13, { kind: 'sign', dx: 8, solid: false });
    m.check(16, 12, function* (g) {
      yield g.say(null, ['COMPLIANCE ▶', 'Under it, a smaller sign: "Please have your forms ready. Please have your forms\' forms ready."']);
    }, { w: 2, h: 2 });
    mixRow(m, 12, 16, [['cab', 4], ['rack'], ['spill'], ['cab', 1]], 2);       // gap at x20..21
    mixRow(m, 14, 19, [['cab', 2], ['spill'], ['bench'], ['cab', 3]], 5);       // gap at x12..13
    m.check(12, 16, function* (g) {
      yield g.say(null, g.random([
        'Filing cabinets. Drawer labels: "A-F," "G-M," "N-Z," and "?"',
        'A drawer labeled "INCIDENTS — GEESE." It is very full. A second drawer: "INCIDENTS — GEESE (CONT.)."',
        'A drawer labeled "FORMS THAT DO NOT EXIST YET." It has a lock.',
      ]));
    }, { w: 8 });
    m.check(14, 19, function* (g) {
      yield g.say(null, g.random([
        'A drawer labeled "WAIVERS — MARCHING BAND." Every waiver is signed with a little drawing of a trombone.',
        'A drawer labeled "PERMITS — PENDING." Inside: one permit, very old, for "a fountain (4th)." It was never closed out.',
        'A drawer labeled "COMPLAINTS ABOUT COMPLIANCE." It is empty. A sticky note: "Route to Compliance."',
      ]));
    }, { w: 8 });
    worker(m, 'lumen_comp1', 12, 14, {
      look: LOOK.worker1, name: 'Compliance Associate', dir: 'right',
      lines: ["Compliance. I check that people have checked things.", "Somebody checks me. I've never met them. I assume it's Dale. It might be a box."],
      mid: { when: s => s.flag('lumen.daleBeaten'), text: "Dale gave his lanyard away. Without a lanyard he's technically a visitor, so I signed him out. He thanked me. Very formally. I think he'd been waiting years for someone to sign him out." },
      post8: "Compliance has a suggestion box now. A real one. Yesterday someone suggested \"more of this.\" I don't know what \"this\" is. I approved it.",
    });
    m.present(13, 15, 'lumen_ergo_cushion', 'lumen.present.ergo');
    worker(m, 'lumen_comp2', 12, 22, {
      look: LOOK.janet, name: 'Records Clerk', dir: 'right',
      lines: ["Every document in this wing is filed in triplicate. The three copies go in three different cabinets.", "None of the cabinets are labeled. That's for security. Mostly from me."],
      post8: ["Kendall labeled the cabinets. All of them. In one afternoon.", "I've been here fourteen years. I sat on the floor and cried a little. Then I filed the crying."],
    });
    worker(m, 'lumen_comp_wait', 18, 21, {
      look: LOOK.desmond, name: 'Visitor', dir: 'right',
      lines: ["I've been waiting to see Dale since Tuesday. I'm here to report that someone has been waiting to see Dale since Tuesday.", "It's me. It's a loop. I've accepted the loop."],
      mid: { when: s => s.flag('lumen.daleBeaten'), text: "Dale left. Should I keep waiting? I'm good at waiting. It's the only thing anybody here has ever said I'm compliant at." },
      post8: "I finally got my meeting with Dale. He listened. He took notes. He said \"that's a valid concern.\" I've never been so frightened in my life.",
    });
    // the waiting area: heal couch + company phone before Dale's door
    couch(m, 14, 22, { color: '#6a7aa8' });
    PA(m, ['table'], 16, 22, { color: '#c8ccd8', mug: true });
    m.solid(16, 22, 1, 1);
    m.check(16, 22, function* (g) {
      yield g.say(null, 'A coffee table with a single magazine: "COMPLIANCE TODAY." The cover story: "Is Your Fun Within Tolerance?" Someone has filled in the quiz. They scored "Acceptable."');
    });
    m.phone(21, 22);
    P(m, 'sign', 20, 22, { color: '#8a8aa0', face: '#ffffff' });
    m.solid(20, 22, 1, 1);
    m.check(20, 22, function* (g) {
      yield g.say(null, ['COMPANY PHONE (COMPLIANCE WING). Please keep calls under 2 minutes.',
        'All calls must be logged and justified. JUSTIFICATION: ________', 'Someone has written "mom." Someone else has stamped it APPROVED.']);
    });
    m.enemy('poster', 17, 17, { wander: 3, encounter: 'lumen_wall' });
    m.enemy('manager', 18, 14, { wander: 2, encounter: 'lumen_offsite' });

    // ---- DALE'S OFFICE (x23..28, y14..22), door at x22 y20..21
    pcol(m, 22, 14, 6, '#c8a8b8'); pcol(m, 22, 22, 1, '#c8a8b8');
    m.check(22, 19, function* (g) {
      yield g.say(null, ['A nameplate: DALE — VICE PRESIDENT, COMPLIANCE. "Please knock in triplicate."',
        'There is a lock on the door. On the outside of that lock, there is a second, smaller lock.']);
    });
    cabinets(m, 23, 14, 2, 9);
    cabinets(m, 27, 14, 2, 11);
    PA(m, ['desk'], 25, 16, { dx: 8, color: '#8a8a9a' });
    PA(m, ['flowerpot', 'plant'], 26, 16, { solid: false, dx: 6, dy: -12 });
    m.solid(25, 16, 2, 1);
    m.check(25, 16, function* (g) {
      const s = g.state;
      yield g.say(null, s.flag('lumen.daleBeaten')
        ? 'Dale\'s desk. Every pen is parallel. In the top drawer: a stack of index cards, each one a concern, in Dale\'s tiny handwriting. The top card says "ow" with a source citation.'
        : ['Dale\'s desk. Every pen is parallel to every other pen. A label maker. A label on the label maker: "LABEL MAKER."',
          'A small desk plant, very sad, labeled "PLANT (APPROVED)." It is leaning toward the door as far as a plant can lean.']);
    }, { w: 2 });
    P(m, 'city_poster', 25, 13, { kind: 'photo', frame: '#c8a040', dx: 8, solid: false });
    m.check(25, 13, function* (g) {
      yield g.say(null, ['A framed certificate: EMPLOYEE OF THE MONTH — DALE.', 'Every month since 2013. Nominated by: Dale. Seconded by: a second, smaller Dale, drawn in pencil.']);
    }, { w: 2 });
    m.check(27, 14, function* (g) {
      const s = g.state;
      if (s.flag('lumen.daleBeaten')) return yield g.say(null, ['The drawer marked CONCERNS hangs open. It is full.',
        'Kendall\'s memo. Janet\'s forwards. A geologist\'s report with "LOAD-BEARING???" circled three times. A child\'s crayon drawing of a sad tree, mailed to "THE BUILDING."',
        'And on top, in Dale\'s handwriting: "ROOT REMEDIATION — RISK: unknown. Possibly: everything."']);
      yield g.say(null, 'A filing cabinet. The top drawer is labeled CONCERNS. It is locked with three locks. Concerns go in. Concerns do not come out.');
    }, { w: 2 });
    m.check(23, 14, function* (g) {
      const s = g.state;
      yield g.say(null, ['A filing cabinet: KORVAC — SHIPPING. Invoices, in order, every edge squared.',
        '"KORVAC FOODS TO RANGER STATION, ATTN: CHIEF THORNE. 400 cases." "KORVAC FOODS TO OFFICE OF THE MAYOR. FREE SAMPLES. 1,200 cases."',
        'The last one: "KORVAC FOODS TO LUMEN HQ, FLOOR 7 VENDING. NOT FOR EXECUTIVE CONSUMPTION."']);
      s.set('conspiracy.korvac');
    }, { w: 2 });
    // a case of the product, which Dale does not eat
    P(m, 'crate', 28, 20, { stack: 2 }); m.solid(28, 20, 1, 1);
    m.check(28, 20, function* (g) {
      yield g.say(null, post8(g.state)
        ? 'Where the Krisps case was: a crate of carrots, stenciled "FOR INTERNAL CONSUMPTION." Someone has eaten three.'
        : ['A case of Korvac Krisps. Stenciled on the side: "JUST GO ALONG WITH IT." Stenciled under that: "NOT FOR INTERNAL CONSUMPTION."',
          'Tucked behind it, Dale\'s own snack: one box of rice cakes. Unsalted. Labeled "RICE CAKES (MINE)."']);
    });
    plant(m, 28, 22, { pot: '#5a6a8a' });
    plant(m, 28, 18, { pot: '#5a6a8a' });
    cabinets(m, 28, 16, 1, 13, '#9aa0b0');
    // server-rack pair with a stern sign
    m.solid(23, 17, 2, 1);
    if (!P(m, 'labmachine', 23, 17, { dx: 8, color: '#7a8298', solid: false })) m.rect(T.CONCRETE, 23, 17, 2, 1);
    m.check(23, 17, function* (g) {
      const s = g.state;
      if (post8(s)) return yield g.say(null, ['Dale\'s private server. The sign now reads: "PLEASE FEED THE AI (vegetables only)."', 'Someone has left it a radish. The lights blink in a way that might be gratitude.']);
      yield g.say(null, ['Dale\'s private server rack. A laminated sign: "DO NOT FEED THE AI."',
        'Below that: "THE AI IS NOT HUNGRY. THE AI DOES NOT GET HUNGRY. IF THE AI ASKS FOR A SANDWICH, REPORT IT TO COMPLIANCE."', 'Below that, much smaller: "it asked again."',
        'A thick cable runs from the rack up into the ceiling. Its tag: "SYNERGY SIGNAL — PILOT. FOR CHANGE MANAGEMENT EMERGENCIES ONLY. — D."']);
    }, { w: 2 });
    P(m, 'papers', 24, 19, { solid: false });
    PA(m, ['chair'], 24, 22, { color: '#5a6a8a' });
    m.solid(24, 22, 1, 1);
    m.check(24, 22, function* (g) { yield g.say(null, 'A visitor\'s chair. It is slightly shorter than Dale\'s chair. This was a decision.'); });
    m.npc('lumen_dale', 26, 19, {
      look: LOOK.dale, dir: 'left', when: s => !s.flag('lumen.daleBeaten') || s.flag('ch8.done'),
      talk: function* (g) {
        const s = g.state;
        if (post8(s)) return yield g.say('Dale', ['I have been reassigned to Community Joy. I kept the towel. Kendall has me reviewing frog compliance for the lobby fountain. Joyfully.',
          'Frogs are extremely compliant. They sit exactly where you put them. Then they don\'t.', 'I\'ve made my peace with it. I\'ve made a form for making peace with it. It\'s mostly a picture of a frog.']);
        if (!s.flag('lumen.daleBeaten')) return yield* daleBoss(g);
      },
    });
    m.trigger(23, 20, 1, 2, daleBoss, { when: s => s.flag('lumen.labAccess') && !s.flag('lumen.daleBeaten') });

    // ---- wandering enemies (Lv22-24 band)
    m.spawns([{ x: 12, y: 6, w: 17, h: 5 }, { x: 1, y: 9, w: 10, h: 13 }, { x: 12, y: 17, w: 10, h: 2 }],
      [['synergy', 3], ['manager', 2], ['poster', 2], ['printer', 1], ['intern', 1], ['plant', 1]], 4);

    // ---- first arrival
    m.onEnter(function* (g) {
      const s = g.state;
      if (!s.flag('lumen.labAccess') || s.flag('lumen.daleBeaten') || s.flag('lumen.labArrive')) return;
      s.set('lumen.labArrive');
      yield g.wait(0.3);
      yield g.say(null, 'Floor 12 smells like whiteboard markers and a server that has been running since before any of you were born. Except Shelly.');
      if (inParty(s, 'spike')) yield g.say('Spike', 'A "Synergy Lab." I once shared a green room with a poodle who called herself "a brand." She won Best in Show. I have never fully recovered.');
      if (inParty(s, 'pip')) yield g.say('Pip', 'Look at all these beanbags. This is where the ideas happen. I can feel my business growing just standing here. It\'s growing sideways.');
      yield g.say('Shelly', 'Compliance is at the far end. Dale is there.');
      yield g.objective('Find Dale\'s office in Compliance (southeast corner of Floor 12).');
    });
  },
});

// ---------------------------------------------------------------- the K file (Korvac Foods evidence; sets conspiracy.korvac)
function* korvacFile(g) {
  g.state.set('conspiracy.korvac');
  yield g.say(null, ['Inside: a share certificate. KORVAC FOODS, INC., a wholly owned subsidiary of LUMEN DEVELOPMENT CORP. Managing director (on the side): Dale.',
    'A spec sheet: "ADDITIVE K-7 (agreeableness). Formulated by Dr. L. Brine, Test Kitchen (Hedgerow). Applied at Depot B: 4 mg per FREE SAMPLE bag. Retail bags: none. Side effects: nodding, signing things, saying \"Sounds good!\""',
    'Stamped at the bottom, in green ink: "Approved. — D."',
    'And a memo: "SYNERGY SIGNAL — PILOT. Broadcast is effective only where Krisps saturation exceeds 80%. Bellwether: 91% and rising."']);
}

// ---------------------------------------------------------------- Dale, VP of Compliance (boss)
function* daleBoss(g) {
  const s = g.state;
  if (!s.flag('lumen.labAccess') || s.flag('lumen.daleBeaten')) return;
  yield g.face('lumen_dale', 'left');
  yield g.emote('lumen_dale', '!');
  if (s.flag('lumen.daleBinder')) {
    // retry after a loss: skip the full binder reading
    yield g.say('Dale', ['You again. I have re-tabbed the binder.', 'Compliance policy 1.1. Again. Firmly.']);
  } else {
    yield g.say('Dale', ['Stop. Right there. On the tape.', '...There is tape on the floor. You are standing on the tape. Thank you.',
      'I have been expecting you. I have prepared a binder.']);
    yield g.say(null, 'Dale opens a three-inch binder. It has tabs. The tabs have tabs.');
    yield g.say('Dale', ['Item one. Turtle. You are on the premises without a lanyard. Badges must be worn at chest height.',
      'You do not have a chest height. You have a shell height. That is not in the handbook. You are, in a sense, outside the handbook.']);
    yield g.say('Shelly', '...Yes.');
    if (inParty(s, 'hazel')) {
      yield g.say('Dale', 'Item two. Squirrel. Unauthorized acorn storage in a corporate plant. Four acorns. In the lobby ficus.');
      yield g.say('Hazel', 'Their names are Gordon, Little Gordon, Pam, and Steven Two. Steven Two is NOT a replacement for Steven. Steven Two is his own acorn.');
      yield g.say('Dale', 'Noted. Named. Still unauthorized.');
    }
    if (inParty(s, 'spike')) {
      yield g.say('Dale', 'Item three. Hedgehog. Unapproved spikes. Each spike requires a Form 9-S. You have approximately five thousand spikes.');
      yield g.say('Spike', 'Five thousand and twelve. If you\'re going to cite me, cite me correctly.');
    }
    if (inParty(s, 'pip')) {
      yield g.say('Dale', ['Item four. Hamster.', '...', 'You are a hamster.']);
      yield g.say('Pip', 'That\'s it? That\'s the whole item?');
      yield g.say('Dale', 'It is a significant item.');
    }
    if (inParty(s, 'quack')) {
      yield g.say('Dale', ['Item five. Duck.', '(Dale flips several pages. He flips them back.)', 'Your paperwork is... fine, actually. It\'s very neat. Thank you. Nobody ever... thank you.']);
      yield g.say('Quack', 'I like forms. They tell you what to do. When you don\'t know what to do.');
      yield g.say('Dale', '...Yes. Exactly. That is exactly what they are for.');
      yield g.wait(0.4);
    }
    yield g.say('Dale', ['Item six. At the All-Hands, one of you asked a question. During Q&A.',
      'Concerns must be submitted in writing, through the proper channel, which is me.']);
    const c = yield g.ask('Dale', 'Do you have a concern to submit?', ['The park is hurt.', 'Ow.', 'No.']);
    if (c === 0) {
      yield g.say('Shelly', 'The park is hurt.');
      yield g.say('Dale', 'Submitted. Received. ...Filed. In the folder. Thank you for your concern.');
    } else if (c === 1) {
      yield g.say('Shelly', 'Ow.');
      yield g.say(null, 'Dale writes it down on an index card. He looks at it for a long moment.');
      yield g.say('Dale', 'That is technically in writing now. Because I wrote it. Filed. In the folder.');
    } else {
      yield g.say('Shelly', 'No.');
      yield g.say('Dale', 'Good. Good. No concerns. That is what I like to... that is what I always...');
    }
    yield g.say('Dale', ['Compliance policy 1.1 states that non-compliant parties are to be escorted from the premises.',
      'Firmly. With a binder. I have a laminated card that says so.']);
    s.set('lumen.daleBinder');
  }
  const r = yield Promise.resolve(g.battle('dale', { canRun: false })).catch(() => 'win');
  if (r === 'run') return;
  // ---- aftermath
  yield g.say(null, ['Dale reviews the situation. Dale finds the situation compliant. Dale sits down.', 'On the floor. Very slowly. Exactly on the tape.']);
  yield g.say('Dale', ['...Employee of the Month. Every month since 2013.', 'Nobody has ever complied at me back.']);
  yield g.say('Dale', ['You want to know about the folder. Everybody wants to know about the folder eventually.']);
  yield g.walk('lumen_dale', [[27, 18], [27, 15]]);
  yield g.face('lumen_dale', 'up');
  yield g.say(null, 'Dale unlocks the drawer marked CONCERNS. All three locks. It takes a while.');
  yield g.say('Dale', ['Every concern about the dig. Kendall\'s memo. Janet\'s forwards. The geologist. A crayon drawing of a sad tree that came in the mail, addressed to "THE BUILDING."',
    'And mine. The form has a box for risk. I wrote: "Risk: unknown. Possibly: everything." Then I approved it. The form does not have a box for "stop."',
    'Then I filed it. Because that\'s where concerns go. Into the folder. I own the folder.',
    'I thought if I filed it carefully enough, somebody would read it.']);
  yield g.say('Shelly', 'We read it.');
  yield g.face('lumen_dale', 'left');
  yield g.say('Dale', '...');
  // ---- the K drawer: Korvac Foods belongs to Lumen (Ch7 evidence)
  yield g.say(null, 'Under CONCERNS there is one more drawer. It is labeled K. Just K. It has one lock, and the key is in it.');
  const k = yield g.ask('What do you do?', ['Open the K drawer.', 'Ask Dale what K is.']);
  if (k === 1) yield g.say('Dale', 'K is a separate line of business. It is fully compliant. I wrote the compliance.');
  yield* korvacFile(g);
  yield g.say('Dale', ['Free samples. For weeks. Every bench, every bake sale, every town meeting.',
    'People who eat Korvac Krisps go along with things. Closures. Rezonings. Forms they did not read. It is not mind control. It is alignment.']);
  if (inParty(s, 'pip')) yield g.say('Pip', 'Those are the crates from the ranger station! The Mayor, the Chief and Rex shook hands over a stack of those. Additive K-7. THAT\'S what made me agree with the mop.');
  // the batch log under Thorne's garage was signed "Approved. — D." (Test Kitchen, Ch5 part 2)
  if (s.flag('conspiracy.lab')) {
    if (inParty(s, 'hazel')) yield g.say('Hazel', '"Approved. — D." Same as every page of the batch log under the Chief\'s garage. D is DALE. You signed every single batch!');
    else yield g.say('Shelly', '"Approved. — D." Like the batch log under the Chief\'s garage. You are D.');
    yield g.say('Dale', 'I initial everything. It is a best practice.');
  }
  if (s.flag('boss.brine')) {
    yield g.say('Shelly', 'Dr. Brine was arrested. I asked if he would come quietly. He said "Sounds good."');
    yield g.say('Dale', '...That\'s on brand.');
  }
  yield g.say('Shelly', 'Does Victor know?');
  yield g.say('Dale', 'Mr. Lumen asked the Mayor to "make it easy." He did not ask how. Nobody ever asks me how. That is the beauty of a process.');
  if (inParty(s, 'quack')) yield g.say('Quack', 'You could give it to him. To Mr. Lumen. The folder. You could just... carry it upstairs.');
  yield g.say('Dale', ['I am not authorized to escalate the folder.', '...However.',
    'Policy states that a Vice President found to be out of compliance must surrender his credentials.']);
  yield g.say(null, 'Dale lifts the lanyard over his head. Underneath, it turns out, is a completely normal neck.');
  s.set('lumen.daleBeaten');
  s.set('lumen.keycard');
  yield g.give('keycard');
  yield g.say('Dale', ['Executive keycard. Floor 30. He\'ll see you. He sees everyone, eventually. He just doesn\'t look up.',
    'I am going to go sit in my car now. It\'s a very orderly car. Everything in it is exactly where I put it.', '...I think I\'d like that, for a bit.',
    'But understand. Whatever he decides up there goes through change management. Change without a process is just things moving while nobody is looking. I will not allow that.']);
  yield g.walk('lumen_dale', [[27, 20], [23, 20], [21, 20], [21, 18]]);
  g.npc('lumen_dale')?.hide();
  g.refresh();
  if (inParty(s, 'pip')) yield g.say('Pip', 'I feel like we should have offered him a business opportunity. He seems like a guy who\'d be great at a business. Any business. Mine.');
  if (inParty(s, 'hazel')) yield g.say('Hazel', ['Floor thirty. The model-park guy. The pull-out-the-Heartroot guy.', 'Steven, if this goes badly, you were a great acorn. ARE. You ARE a great acorn. Present tense.']);
  yield g.objective('Take the elevator up to the Executive Floor (30).');
}

// ======================================================================= FLOOR 30 — EXECUTIVE SUITE
defineMap('lumen_exec', {
  name: 'Lumen HQ — 30F Executive Suite', w: 26, h: 20, music: 'office', bg: 'office', ground: T.CARPET,
  build(m) {
    shell(m, 1, 1, 24, 18, T.CARPET, 'wood');
    m.rect(T.WOOD, 10, 3, 15, 16);              // Victor's office floor
    m.rect(T.TILE, 1, 13, 8, 6);                // boardroom
    // ---- foyer (x1..8)
    elevatorBank(m, 'lumen_exec', 3, 2, 4);
    m.spawn('elevator', 4, 4, 'down');
    m.start(4, 4, 'down');
    rug(m, 2, 3, 6, 3, '#6a2a3a');
    window_(m, 1, 2, { curtain: '#6a2a3a' });
    m.check(1, 2, function* (g) {
      yield g.say(null, 'Thirty floors up. The city looks like a circuit board. Bellwether Park looks like the one part of the circuit board somebody spilled something green on, and is glad they did.');
    });
    P(m, 'city_poster', 7, 2, { kind: 'soap', big: true, frame: '#c8a040', dx: 8, solid: false });
    m.check(7, 2, function* (g) {
      yield g.say(null, ['A painting of a fountain, painted from memory. The water is a little too blue. The stone is a little too clean.', 'Signed in the corner: V.L., 1991.']);
    }, { w: 2 });
    plant(m, 8, 3, { pot: '#4a3a3a' });
    // Margaret's desk
    PA(m, ['desk'], 5, 7, { dx: 8, color: '#6a3a2a' });
    m.solid(5, 7, 2, 1);
    m.npc('lumen_margaret', 5.5, 6, { look: LOOK.margaret, dir: 'down', talk: margaretTalk });
    m.npc('lumen_stairguy_30', 7, 4, {
      look: STAIR_GUY, dir: 'left', when: post8, talk: function* (g) {
        yield g.say('Accounts Receivable', '(gasping) THIRTY. I made it. ...Where is everybody?');
        yield g.say('Margaret', 'Outside, dear. Everybody\'s outside now.');
      },
    });
    m.check(5, 7, margaretTalk, { w: 2 });
    couch(m, 1, 9, { color: '#4a3a5a', pillow: '#c8a040' });
    PA(m, ['table'], 1, 10, { dx: 8, color: '#c8d0d8', mug: false });
    m.solid(1, 10, 2, 1);
    m.check(1, 10, function* (g) {
      yield g.say(null, 'A glass coffee table. On it: a single, very expensive book titled "PARKS." It has never been opened. The spine crackles when you look at it.');
    }, { w: 2 });
    // waiting chairs beside the lounge (row 10: row 11 sits behind the boardroom glass;
    // x7-8 rows 10-13 stays clear for the boardroom doorway)
    PA(m, ['chair'], 3, 10, { color: '#4a3a5a' }); m.solid(3, 10, 1, 1);
    PA(m, ['chair'], 4, 10, { color: '#4a3a5a' }); m.solid(4, 10, 1, 1);
    worker(m, 'lumen_exec_wait', 5, 10, {
      look: LOOK.worker3, name: 'The 2:15', dir: 'up',
      lines: [['I have a 2:15 with Mr. Lumen. I booked it in 2019.',
        'Margaret says he\'s "running a little behind." From this chair I have watched three interns become managers. One of them brought me a muffin.']],
      post7: 'He left. Margaret says my 2:15 is "on hold." I\'ve been on hold before. On hold is just waiting, with music. I hum the music myself now.',
      post8: ['He came out, shook my hand, and asked what I wanted to talk about. I had completely forgotten.', 'We talked about marigolds for an hour. Best meeting of my career. I booked another one. For 2:15. Next week.'],
    });
    worker(m, 'lumen_vp_call', 7, 9, {
      look: LOOK.todd, name: 'VP of Strategy', wander: 2, dir: 'left',
      lines: [["(on a call) —no, I hear you, I hear you, I'm just saying, what if the park was smaller. Not gone. Smaller. Like a park, but a little one. Like a garnish.",
        "(covers phone) Sorry. Standing call. I've been standing on it since 2019. They won't let me hang up. I'm not sure who \"they\" is."]],
      post7: "(on a call) —he just LEFT. Took the private elevator. No, I don't know where. Down. It only goes down. ...Hello? Hello? (they hung up) (it's the first time anyone has ever hung up on me) (I feel free)",
      post8: "(on a call) —it's a community garden now. Yes. A GARDEN. ...No, Mom, I'm not upset. I think I'm going to get a plot. A small one. Like a garnish.",
    });
    // glass boardroom (x1..8, y13..18) — a meeting in progress
    panel(m, 1, 12, 6, { color: '#a8c8e0' });
    m.check(1, 12, function* (g) {
      yield g.say(null, 'The boardroom\'s glass wall. Someone has drawn a little door on it in dry-erase marker, then a little doorknob, then a sign: "THIS IS NOT A DOOR (yet)."');
    }, { w: 6 });
    PA(m, ['table'], 4, 15, { color: '#5a3a2a', mug: true });
    m.solid(3, 15, 3, 1);
    m.check(3, 15, function* (g) {
      yield g.say(null, ['The boardroom table. A speakerphone shaped like a starfish. A printed agenda. Item 1: "Finishing." Item 2: "Afterwards?" Item 3: "Lunch (pending Item 2)."', 'The board has never once made it to lunch.']);
    }, { w: 3 });
    const board = [
      ['lumen_ex_cfo', 2, 15, 'right', 'CFO', LOOK.worker4,
        ["The numbers are excellent. Every number is excellent. I've checked them all. I've checked the checking.", "There's one line I can't make balance. It says \"Heartroot (est. value).\" The value field just says \"?\""],
        "The board is in recess until Victor returns. We're not sure what we're recessing from. We've been sitting here not deciding things. It's the most relaxed I've been in years.",
        "New budget line: \"Trees (keep).\" The value is now \"yes.\" I've never written \"yes\" in a cell before. My hands were shaking."],
      ['lumen_ex_coo', 6, 15, 'left', 'COO', LOOK.janet,
        ["Operations. Tomorrow at 9 a.m. the excavator goes in, the band plays, the mayor cuts a ribbon, the ribbon is biodegradable.", "I've planned every minute. I didn't plan for a turtle. Nobody plans for a turtle."],
        "Victor took the private elevator. Down. Thirty years of plans and he's never once been down. I've rescheduled everything to \"pending turtle.\"",
        "I've planned the next quarter: planting days. Every Thursday. Attendance optional. Fourteen people came to the first one. Fourteen! Voluntarily!"],
      ['lumen_ex_cmo', 4, 14, 'down', 'CMO', LOOK.skyler,
        ["Marketing. The tagline for Bellwether Heights is \"Above It All.\"", "Focus groups loved it. One man in the focus group cried and said \"but I like being in it.\" We had him leave. I think about him every day."],
        "We're workshopping a new tagline. \"Back Down To Earth.\" Or \"Sorry.\" Victor suggested \"Sorry.\" He's never suggested a tagline before.",
        "New tagline: \"It Was Here First.\" I tested it on the focus group man. He cried again. A different kind."],
      ['lumen_ex_cto', 4, 16, 'up', 'CTO', LOOK.nikhil,
        ["Technology. The survey drill is my department. It was supposed to go down 212 feet. It got to forty and hit something that... registered.", "Not on the instruments. On me. I felt it. I'm a CTO, I'm not supposed to feel things. I submitted a ticket about it."],
        "The drill shaft telemetry's been doing something odd since he went down. It's pulsing. Slowly. Like a heartbeat, if a heartbeat took a minute.",
        "We've repurposed the survey drill. It's a well now. For watering the community garden. It's the best thing I've ever engineered and it's a hole."],
    ];
    for (const [id, x, y, dir, name, look, lines, p7, p8] of board) worker(m, id, x, y, { look, name, dir, lines, post7: p7, post8: p8 });
    worker(m, 'lumen_carol', 7, 16, {
      look: LOOK.worker2, name: 'Carol', dir: 'left',
      lines: [['Carol. It\'s not my birthday. It\'s never been my birthday. I\'m a September.',
        'There\'s a half-eaten sheet cake on 7 with my name on it. I\'ve never met any of the people eating it. I take the minutes. Nobody reads the minutes.'],
        ['Minutes, item four: "Turtle entered boardroom. Turtle looked at each of us in turn. Everyone felt seen." I\'m underlining it twice.']],
      post7: ['Minutes: "Founder exited via private elevator. Board did not know there was a private elevator. Board is upset mostly about the elevator."',
        'Someone wrote HAPPY BIRTHDAY CAROL on the whiteboard. Still not my birthday. I left it up. It\'s nice to be thought about, even wrong.'],
      post8: 'They put my real birthday in the company calendar. September ninth. It\'s a Thursday. Planting day. I have never looked forward to a Thursday before.',
    });
    PA(m, ['tv'], 1, 13, {}); // inside corner; x7-8 on rows 12-13 is the boardroom doorway: keep clear
    m.solid(1, 13, 1, 1);
    m.check(1, 13, function* (g) {
      const s = g.state;
      yield g.say(null, post8(s)
        ? 'The boardroom TV shows a live feed of the community garden site. A goose wearing a sash is supervising a row of radishes. Nobody has changed the channel in days.'
        : 'The boardroom TV shows a slide: "BELLWETHER HEIGHTS — Groundbreaking T-minus 1 day." Below, a rendering: towers, a tidy rectangle of lawn, and one tree, perfectly straight.');
    });
    plant(m, 8, 18);

    // ---- wall between foyer and Victor's office, door at y10..11
    pcol(m, 9, 3, 7, '#a88a6a'); pcol(m, 9, 12, 7, '#a88a6a');
    m.rect(T.CARPET, 9, 10, 1, 2);
    m.check(9, 9, function* (g) {
      yield g.say(null, 'A brass plate by the door: VICTOR LUMEN — FOUNDER. Below it, older, smaller, and screwed on crooked: "V. Lumen, Landscape Architect, City of Bellwether Parks Dept."');
    });

    // ---- Victor's office (x10..24, y3..18)
    for (const x of [11, 17, 20, 24]) window_(m, x, 2, { curtain: '#3a5a3a' });
    for (const x of [11, 17, 20, 24]) m.check(x, 2, function* (g) {
      yield g.say(null, g.random([
        'Through the window, far below: the park. The pond is a thumbprint. The Old Oak is a dot of dark green with its own shadow.',
        'From here you can see the whole park at once. It is shaped, very faintly, like it is curled up around something.',
        'Through the window: the construction site, west of the city. A crane. A fence. A hole in the middle, very small from up here, very deep.',
      ]));
    });
    P(m, 'city_poster', 13, 2, { kind: 'photo', frame: '#5a3020', dx: -6, solid: false });        // 1994 photo
    P(m, 'city_poster', 15, 2, { kind: 'photo', big: true, frame: '#5a3020', dx: 6, solid: false }); // the four fountains
    P(m, 'city_poster', 18, 2, { kind: 'notice', dx: 8, solid: false });                            // master plan sketch
    m.check(12, 2, function* (g) {
      yield g.say(null, ['A photo, 1994: a young man with a lot of dark hair, kneeling in a flower bed in Bellwether Park, planting marigolds around a brand-new fountain.',
        'He has dirt up to his elbows. He is grinning like he has never grinned since.']);
    }, { w: 2 });
    m.check(15, 2, function* (g) {
      const s = g.state;
      yield g.say(null, ['Four framed photos in a row: four fountains, all in the same spot in Bellwether Park.',
        'Fountain One (1966): stone, crooked. Fountain Two (1979): concrete, cracked. Fountain Three (1994): marble, beautiful. Fountain Four (2001): granite, perfect.',
        'Under each photo, a little brass plate with the date it cracked.']);
      if (inParty(s, 'shelly')) yield g.say('Shelly', 'I was there for all four. One, I was very small. Three was the best. Ducks liked it.');
    }, { w: 2 });
    m.check(18, 2, function* (g) {
      yield g.say(null, ['A framed pencil sketch: "BELLWETHER PARK — MASTER PLAN, rev. 1." The first drawing he ever did of it.',
        'In the margin, tiny, next to a big circle around the Old Oak: "don\'t touch this one. it was here first."']);
    }, { w: 2 });
    // private elevator (the only way down to the site)
    P(m, 'elevator', 22, 2, { dx: 8, solid: false });
    m.check(22, 2, function* (g) {
      const s = g.state;
      if (post8(s)) return yield g.say(null, 'The private elevator. Someone has taped a handwritten sign to it: "GOING DOWN? Take the stairs. Then go outside. — V."');
      yield g.say(null, post7(s)
        ? 'The private elevator. The display reads B-212 and is still counting. The doors are slightly warm. There is soil in the track.'
        : ['The private elevator. It has no buttons. Just a keyhole and a small brass arrow pointing down.', 'A plaque: "PRIVATE — SITE ACCESS." It only goes one way. Down. A long way down.']);
    }, { w: 2 });
    // Victor's desk
    PA(m, ['chair'], 19.5, 3, { color: '#3a2418', solid: false });
    PA(m, ['desk'], 18, 5, { dx: 8, color: '#5a3020' });
    PA(m, ['desk'], 20, 5, { dx: 8, color: '#5a3020' });
    m.solid(18, 5, 4, 1);
    m.check(18, 5, victorDesk, { w: 3 });
    m.check(21, 5, function* (g) {
      const s = g.state;
      if (s.flag('lumen.keycard') && !s.flag('ch7.done')) return yield* victorScene(g);
      yield g.say(null, post8(s)
        ? 'A goldfish bowl. The goldfish now has a tiny plastic plant, a tiny rock, and a tiny bench. It sits by the bench a lot.'
        : ['A goldfish bowl on the corner of the desk. One goldfish. No gravel, no plant, no castle. Just water, perfectly clear.', 'The goldfish swims to the side of the bowl nearest the window and stays there.']);
    });
    m.npc('lumen_victor', 19.5, 4, {
      look: LOOK.victor, dir: 'up', when: s => !s.flag('ch7.done') || s.flag('ch8.done'), talk: victorTalk,
    });
    fern(m, 'lumen_fern', 24, 5, function* (g) {
      const s = g.state;
      if (post8(s)) return yield g.say(null, 'The fern has been repotted into a pot twice the size. A new frond is uncurling, very slowly, like it\'s reading something.');
      yield g.say(null, ['A fern in a very expensive pot. It is dying. Not fast. Politely.',
        'A watering can sits beside it, full. The soil is soaked. It is being watered every day, very carefully, by someone who doesn\'t know what else to do.']);
      if (inParty(s, 'quack') && !s.flag('lumen.fernMoved')) {
        s.set('lumen.fernMoved');
        yield g.say(null, 'Quack pushes the pot toward the window with her head. Six inches. It takes a while.');
        yield g.say('Quack', 'There.');
      }
    });
    // the scale model: the "finished" park
    m.rect(T.CONCRETE, 12, 8, 9, 6);
    m.rect(T.LAWN, 13, 9, 7, 4);
    m.rect(T.PLAZA, 13, 10, 7, 1);
    m.rect(T.PLAZA, 16, 9, 1, 4);
    m.rect(T.WATER, 18, 11, 2, 2);
    m.solid(12, 8, 9, 6);
    for (const [x, y] of [[14, 9], [15, 12], [17, 9], [19, 9]]) P(m, 'flowers', x, y, { solid: false, colors: ['#f2d24a', '#ffffff', '#f2d24a'] });
    for (const [x, y] of [[13, 12], [14, 11]]) P(m, 'tuft', x, y, { solid: false });
    P(m, 'bush', 13, 9, { size: 0.45, solid: false, dx: -2 });
    P(m, 'tuft', 13, 12, { solid: false, when: post8, dx: 4 });
    P(m, 'flowers', 13, 11, { solid: false, when: post8, colors: ['#7ad060', '#5ab04a'] });
    m.check(12, 8, modelLook, { w: 9, h: 6 });
    // lounge corner + bookshelves + sketchbook
    PA(m, ['bookshelf'], 11, 18, { color: '#5a3020', seed: 3 });
    PA(m, ['bookshelf'], 13, 18, { color: '#5a3020', seed: 8 });
    m.solid(10, 18, 4, 1);
    m.check(10, 18, function* (g) {
      yield g.say(null, g.random([
        'Books: "Olmsted: A Life." "The Well-Tempered Hedge." "Concrete: Making It Last." "Concrete: Why It Doesn\'t." "Trees of North America" (heavily underlined).',
        'A shelf of binders: "BELLWETHER HEIGHTS — PHASE 1." "PHASE 2." "PHASE 3." And at the end, older, faded: "BELLWETHER PARK — PLANTING LOG, 1991-2001." It is the most worn binder on the shelf.',
      ]));
    }, { w: 4 });
    PA(m, ['sofa'], 21, 15, { dx: 8, color: '#2e4a3a', pillow: '#c8a040' });
    m.solid(21, 15, 2, 1);
    m.check(21, 15, function* (g) { yield g.say(null, 'A green leather couch. A brass card on the arm: "EXECUTIVE SEATING (CEREMONIAL)." Nobody has ever felt senior enough to sit on it. That includes the man who bought it.'); }, { w: 2 });
    PA(m, ['table'], 17, 16, { color: '#7a4a30', mug: false });
    m.solid(16, 16, 3, 1);
    m.check(16, 16, function* (g) {
      const s = g.state;
      if (post8(s)) return yield g.say(null, ['Victor\'s sketchbook, open. A new drawing: the park, from the ground this time, not from above.',
        'A turtle on a log. A squirrel mid-sentence. A hedgehog posing. A hamster holding a bag. A duck, saying good morning.', 'Under it: "rev. 2 — ask first."']);
      yield g.say(null, ['Victor\'s sketchbook. Hundreds of drawings of fountains. Each one more reinforced than the last. Steel cores. Root barriers. Concrete skirts eight feet deep.',
        'The last page: just the fountain basin, empty, drawn over and over, with nothing in it, not even water.']);
    }, { w: 3 });
    worker(m, 'lumen_designer', 19, 17, {
      look: LOOK.worker2, name: 'Interior Designer', dir: 'up',
      lines: [['I was hired to make this office feel "finished." I\'ve added nine throw pillows. He walks in, looks around, and says "almost."',
        'I\'ve been on "almost" for two years. I am running out of pillow.'],
        ['Everything on this floor has to be "intentional." I spent a month choosing the right beige for a pen. He has never touched the pen.']],
      post7: 'He left without saying "almost." First time in two years. I don\'t know what to do with my hands. I\'m just holding a pillow.',
      post8: 'He asked for a beanbag made of burlap, filled with dirt. I said, sir, that\'s a sack of dirt. He said "perfect." He has never said "perfect."',
    });
    PA(m, ['chair'], 23, 17, { color: '#2e4a3a' });
    m.solid(23, 17, 1, 1);
    plant(m, 24, 18, { pot: '#4a3a3a' });
    P(m, 'city_hatstand', 10, 3, {});
    m.check(10, 2, function* (g) {
      yield g.say(null, 'A coat rack by the door. One coat, very good. One pair of rubber garden boots underneath, very old, still muddy. They are the only thing on this floor that isn\'t new.');
    }, { h: 2 });
    plant(m, 10, 4, { pot: '#6a5040' });

    // trophy case (with a self-awarded frame) against the north wall
    PA(m, ['bookshelf'], 14, 3, { color: '#3a2418', seed: 17 });
    m.solid(14, 3, 1, 1);
    m.check(14, 3, function* (g) {
      const s = g.state;
      yield g.say(null, ['A trophy case. Crystal obelisks: "DEVELOPER OF THE YEAR." "TOWER OF THE YEAR." "PARKING STRUCTURE OF THE YEAR (REGIONAL)."',
        'Top shelf, center, in a gold frame: "VISIONARY OF THE YEAR — awarded by Lumen Development Corp to Victor Lumen." Presented by: Victor Lumen.',
        post8(s) ? 'A new item has been added at the very front: a blue ribbon, slightly muddy, from the Bellwether Day Parade. "BEST FLOAT (HONORABLE)."'
          : 'Bottom shelf, pushed to the back: a small wooden plaque. "CITY PARKS DEPT — 1994 — THANK YOU FOR THE MARIGOLDS."']);
    });
    // the indoor birdbath (an "amenity")
    P(m, 'birdbath', 13, 6, { solid: false });
    m.solid(13, 6, 1, 1);
    m.check(13, 6, function* (g) {
      if (post8(g.state)) return yield g.say(null, ['The indoor birdbath. The ceramic sparrow has company now: a real pigeon, who rides the elevator up every morning, has a drink, and rides back down.',
        'Facilities has upgraded the birdbath from "underutilized" to "utilized." There was a small ceremony.']);
      yield g.say(null, ['An indoor birdbath, thirty floors up. A brass plaque: "AMENITY."',
        'No bird has ever been up here. The sparrow on the rim is ceramic. Facilities added it after an audit rated the birdbath "underutilized."']);
    });
    // the putting green
    if (!P(m, 'rug', 12, 15, { w: 3, h: 2, color: '#3a9a4a', dx: -8, dy: -16, solid: false })) m.rect(T.LAWN, 12, 15, 3, 2);
    P(m, 'pebbles', 14, 15, { solid: false, dy: -4 });
    m.check(12, 15, function* (g) {
      const s = g.state;
      yield g.say(null, post8(s)
        ? 'The putting green has been rolled up. Underneath, someone has planted a row of radishes. A tiny flag on a toothpick: "HOLE 1 (DO NOT PUTT)."'
        : ['An indoor putting green. Synthetic grass, perfectly level, perfectly green, perfectly dead. A ball sits two inches from the hole.',
          'A tiny card on a tee: "PAR 1." The CEO has never made it. It has been sitting two inches from the hole for a long time. Nobody wants to be the one to finish it.']);
      if (!s.flag('lumen.putt') && inParty(s, 'pip')) {
        s.set('lumen.putt');
        yield g.say('Pip', '(nudges the ball in with his nose) ...Did that count? That counted. I\'m putting it on my resume. "Executive golf."');
      }
    }, { w: 3, h: 2 });
    // espresso cart
    m.solid(23, 8, 1, 1);
    if (!PA(m, ['counter'], 23, 8, { w: 1, dx: -8, top: '#c8a060', color: '#5a3020' })) m.rect(T.CONCRETE, 23, 8, 1, 1);
    P(m, 'register', 23, 8, { solid: false, color: '#8a7050' });
    m.check(23, 8, function* (g) {
      yield g.say(null, ['An espresso cart, brass and walnut. It makes one kind of coffee: "Founder\'s Reserve." The beans come from a single farm, on a single slope, picked by a single man named Teo.',
        'A handwritten note from Teo is taped to the grinder: "Mr. Lumen, please visit sometime. The slope is very beautiful. It is not finished either."']);
    });
    // reading nook
    PA(m, ['chair'], 22, 11, { color: '#2e4a3a' }); m.solid(22, 11, 1, 1);
    PA(m, ['table'], 23, 11, { color: '#7a4a30', mug: true }); m.solid(23, 11, 1, 1);
    PA(m, ['chair'], 24, 11, { color: '#2e4a3a' }); m.solid(24, 11, 1, 1);
    m.check(23, 11, function* (g) {
      yield g.say(null, 'A side table with a stack of seed catalogs, unopened, still in the plastic. The top one is from 1996. He has been not-reading them for a long time.');
    });
    plant(m, 24, 13, { pot: '#4a3a3a' });
    // the executive assistant who hovers
    worker(m, 'lumen_hover', 23, 6, {
      look: LOOK.desmond, name: 'Associate Assistant', dir: 'left',
      lines: [['I\'m Margaret\'s assistant\'s assistant. I hover. That\'s the job. If Mr. Lumen needs something, I\'m within six feet of it.',
        'He has never needed anything. Eight years. I\'ve hovered for eight years. I\'m the best-rested person in the building.'],
        ['Shh. He\'s looking out the window. When he looks out the window, we don\'t talk. When he stops, we still don\'t talk. We just stop hovering as hard.']],
      post7: ['He left. I didn\'t hover. I didn\'t know whether to follow. Nobody tells you whether to hover into an elevator.', 'I\'m hovering near where he was. It\'s all I know how to do.'],
      post8: ['He asked me to hold his trowel yesterday. Hold it! An actual object!', 'I held it for an hour. I didn\'t want to put it down. I think I\'m a gardener now.'],
    });

    // ---- the Victor scene (approach the desk)
    m.trigger(16, 3, 8, 5, victorScene, { once: 'lumen.victorTalk', when: s => s.flag('lumen.keycard') && !s.flag('ch7.done') });

    // ---- first arrival
    m.onEnter(function* (g) {
      const s = g.state;
      if (!s.flag('lumen.keycard') || s.flag('ch7.done') || s.flag('lumen.execArrive')) return;
      s.set('lumen.execArrive');
      yield g.wait(0.4);
      yield g.say(null, 'The thirtieth floor is very quiet. The carpet is so thick that Pip briefly disappears into it.');
      if (inParty(s, 'pip')) yield g.say('Pip', '(from somewhere in the carpet) I\'m okay! I\'m fine! I\'ve found a quarter!');
      if (inParty(s, 'spike')) yield g.say('Spike', 'This is the kind of floor where they don\'t put prices on anything. I\'ve been on floors like this. They\'re lonely.');
      yield g.say('Shelly', 'His office is through there.');
      yield g.objective('Talk to Victor Lumen in his office.');
    });
  },
});

// ---------------------------------------------------------------- Margaret
function* margaretTalk(g) {
  const s = g.state;
  if (post8(s)) return yield g.say('Margaret', ['He\'s in. He\'s always in now. He has dirt on his knees and he takes calls from a goose.',
    'Bellwether Heights is going to be a community garden. He drew the plans himself. By hand. On the back of the old ones.',
    'Thirty-one years I\'ve worked for him. I\'ve never seen him late for anything. Yesterday he was late because he was watching a frog. Go on in.']);
  if (post7(s)) return yield g.say('Margaret', ['He took the private elevator. He hasn\'t been down to a site himself in thirty years.',
    'He left his coat. He left his phone. He took the old garden boots. And before he went, he emptied the vending machine on seven himself. Bag by bag. In a suit.', 'Whatever you\'re going to do down there—please bring him back up. He\'s not a bad man. He just... loved something too hard and too tidily.']);
  if (s.flag('lumen.victorTalk')) return yield g.say('Margaret', 'Go on. He\'s right there. He\'s been right there for thirty years.');
  yield g.say('Margaret', ['Margaret. Executive Assistant to Mr. Lumen. Thirty-one years.',
    'He\'s expecting you.', '...He\'s been expecting someone for thirty years. I think it might be you. I don\'t think he knows that.']);
  if (inParty(s, 'shelly')) yield g.say('Shelly', 'Thank you.');
  yield g.say('Margaret', 'Through the door on the right. If he\'s looking out the window, wait. He\'ll turn around. He always does, eventually.');
}

// ---------------------------------------------------------------- the model
function* modelLook(g) {
  const s = g.state;
  if (post8(s)) return yield g.say(null, ['The scale model is being rebuilt. The towers are gone, set aside in a shoebox marked "NO."',
    'In their place: little garden plots. And at one end, where nothing was before, a tiny painted Old Oak, carefully, lovingly out of scale.',
    'Next to it, a single green sprout, made of a twist of real moss.']);
  yield g.say(null, ['A scale model of Bellwether Park. The "finished" version.',
    'Perfect lawns in perfect rectangles. Paths in a perfect cross. A reflecting pool with no ducks, because ducks are not to scale. No reeds. No mud. No log.',
    'Where the Old Oak should be, there is a small, neat plaza with a bench facing nothing.']);
  if (!s.flag('lumen.modelSeen')) {
    s.set('lumen.modelSeen');
    if (inParty(s, 'hazel')) yield g.say('Hazel', 'Where\'s the Oak. WHERE is the OAK. It\'s the biggest thing in the park! It\'s the MOST thing in the park!');
    if (inParty(s, 'spike')) yield g.say('Spike', 'There\'s no slope. The slope by the swings is where I won my first ribbon. He has graded my slope.');
    if (inParty(s, 'shelly')) yield g.say('Shelly', 'There is no log. ...Where do I sit.');
  }
}
function* victorDesk(g) {
  const s = g.state;
  if (s.flag('lumen.keycard') && !s.flag('ch7.done')) return yield* victorScene(g);
  if (post8(s)) return yield g.say(null, 'Victor\'s desk. Seed catalogs, a trowel, a mug that says WORLD\'S OKAYEST GARDENER. A sticky note on the monitor: "ask the turtle."');
  yield g.say(null, 'An enormous, empty desk. A pen. A blotter. A single acorn, set very precisely in the middle of the blotter, like a paperweight that doesn\'t know it is one.');
}
function* victorTalk(g) {
  const s = g.state;
  if (post8(s)) {
    return yield g.say('Victor', ['Oh! Hello. Sorry—dirt. I keep getting dirt on everything. Margaret has given up.',
      'Bellwether Heights is going to be a community garden. Plots for anyone who asks. No foundations deeper than a carrot.',
      'Korvac recalled every bag. I signed the recall myself. It\'s the first memo I ever wrote that said how.',
      'I went back down yesterday. Just to sit. It doesn\'t say "ow" anymore. It mostly just hums. I think it\'s humming at me. I hum back. I\'m very bad at it.',
      'It was down there before any of us, you know. I used to say that like it was a problem. Now I just say it.']);
  }
  if (s.flag('lumen.keycard') && !s.flag('ch7.done')) return yield* victorScene(g);
  yield g.say('Victor', 'Hm? Margaret can help you with anything you need. I\'m... looking at something.');
}

// ---------------------------------------------------------------- Victor Lumen: the Chapter 7 finale (not a fight)
function* victorScene(g) {
  const s = g.state;
  if (s.flag('ch7.done')) return;
  s.set('lumen.victorTalk');
  yield g.walk('player', [[19, 7], [19, 6]]);
  yield g.face('player', 'up');
  yield g.say(null, 'A man with white hair stands at the window with his back to the room, holding a watering can. He is not watering anything. He is just holding it.');
  yield g.say('Victor', 'Margaret, I said no more—');
  yield g.face('lumen_victor', 'down');
  yield g.emote('lumen_victor', '?');
  yield g.say('Victor', ['Oh. You\'re the animals.', 'Dale called. From his car. He said you were "extraordinarily compliant." Then he asked who signs off on a radio tower for the company parade float. I said nobody signs off on that. We talked about it for some time. He said "understood." I didn\'t love how he said it.',
    'Please, sit, if— the chairs are too tall. Nobody\'s ever brought a turtle up here. I\'ll have Margaret put that in a memo. "Get chairs for turtles."']);
  yield g.wait(0.4);
  yield g.say('Shelly', ['...', 'I know you.']);
  yield g.say('Victor', 'I don\'t think we\'ve—');
  yield g.say('Shelly', 'You built the third fountain.');
  yield g.say(null, 'Victor puts down the watering can.');
  yield g.say('Victor', '...Nobody remembers the third fountain.');
  yield g.say('Shelly', 'I sat by it for seven years. It was a good fountain.');
  yield g.emote('lumen_victor', '...');
  yield g.say('Victor', ['It was. It was a good fountain. It cracked in two years. I kept it going five more with epoxy and denial.', 'The fourth was granite. Steel core. A root barrier eight feet deep. It lasted eighteen months.']);
  yield g.say('Victor', ['Thirty years ago I was the city\'s landscape architect. That park was my whole job. My whole... I planted the marigolds. I laid every path by hand with a string and two stakes.',
    'And every spring I\'d come back and something had moved. A path heaved. A bench tilted. The fountain cracked. Like the park was rearranging itself every time I looked away.',
    'I just wanted to finish it. One time. One spring where everything was exactly where I put it.']);
  const a = yield g.ask('What do you say?', ['Stop the dig.', 'What do you want?', '(Say nothing.)']);
  if (a === 0) {
    yield g.say('Shelly', 'Stop the dig.');
    yield g.say('Victor', ['Stop. It\'s tomorrow. There\'s a marching band. They signed a waiver.', 'I\'ve been trying to finish that park for thirty years. You\'re asking me to leave it unfinished forever.']);
    yield g.say('Shelly', 'Yes.');
  } else if (a === 1) {
    yield g.say('Shelly', 'What do you want?');
    yield g.say('Victor', ['What do I want.', '...', 'I want to walk through it once and not see anything wrong.']);
  } else {
    yield g.say(null, 'Shelly says nothing. She is very good at it. The silence stretches out across the carpet like a cat.');
    yield g.say('Victor', '...You\'re very good at that. I pay consultants to make silences like that go away. They never manage it.');
  }
  // the model
  yield g.walk('lumen_victor', [[22, 4], [22, 7], [20, 7]]);
  yield g.face('lumen_victor', 'down');
  yield g.face('player', 'right');
  yield g.say('Victor', 'Look. Look at it. This is it. The finished park. No roots under the fountain. Paths that stay where you put them. Nothing cracks. Nothing heaves. Nothing moves while you\'re not looking.');
  if (inParty(s, 'hazel')) {
    yield g.say('Hazel', 'Where\'s the Old Oak.');
    yield g.say('Victor', '...It\'s a model. It wouldn\'t fit.');
    yield g.say('Hazel', 'It\'s the BIGGEST THING. It\'s the MOST IMPORTANT— there are acorns in that tree whose grandparents knew Steven\'s grandparents! Figuratively! Acorn-wise!');
  }
  if (inParty(s, 'spike')) {
    yield g.say('Spike', 'Where are the reeds? Where are the geese? Where is the dramatic slope by the swings where I won my first ribbon?');
    yield g.say('Victor', 'Graded. For accessibility.');
    yield g.say('Spike', '...I respect accessibility. I resent it, here, specifically, today.');
  }
  if (inParty(s, 'pip')) {
    yield g.say('Pip', 'Can I buy the model?');
    yield g.say('Victor', 'No.');
    yield g.say('Pip', 'Can I rent the model?');
    yield g.say('Victor', 'No.');
    yield g.say('Pip', 'Can I be in the model? Like, as a little guy?');
    yield g.say('Victor', '...Maybe.');
  }
  // the Rootphone
  yield g.wait(0.5);
  if (g.has('rootphone')) {
    yield g.shake(0.3, 1);
    yield g.say(null, 'In Shelly\'s bag, the Rootphone crackles. With the splinter in it, it is loud enough for the whole office: "ow."');
  } else {
    yield g.shake(0.3, 1);
    yield g.say(null, 'Under the carpet, under thirty floors of steel and glass, something hums. Low. It sounds, very faintly, like a word: "ow."');
  }
  yield g.emote('lumen_victor', '!');
  yield g.say('Victor', 'What was that.');
  yield g.say('Shelly', 'The park.');
  yield g.say('Victor', ['...It always said that.', 'Late at night, down by the fountain beds, when I was working late. Every time I dug. I thought it was the pipes. I had the pipes replaced four times.']);
  if (g.has('rootphone')) yield g.say('Rootphone', '"ow. stop. please. they want to take out my heart."');
  if (inParty(s, 'quack')) {
    yield g.say('Quack', ['I-I saw it. That night. I followed the hum all the way to your fence. Your drill went down and hit something, and the whole ground flinched. The puddles. The weeds. The crane. Me.',
      'And this little glowing piece came up in the mud. It was warm. Like it was alive. Because it is alive. And it\'s been saying ow ever since. Very politely. It\'s a very polite park.']);
  }
  yield g.wait(0.6);
  yield g.say(null, 'Victor looks at the model for a long time. Then out the window, at the real one.');
  yield g.say('Victor', ['The survey drill found it. A root mass, under the whole site. Under the whole park, they think. The engineers called it an "obstruction." I signed the memo myself. "Root Remediation."',
    'It was down there before any of us, you know.',
    'Before the fountains. Before the paths. Before the city. I knew that. I\'ve always known that. Every crack in every fountain I ever built was just it saying "I\'m still here." And I took it personally.']);
  const b = yield g.ask('What do you say?', ['It\'s not too late.', 'Go and listen to it.']);
  if (b === 0) {
    yield g.say('Shelly', 'It is not too late.');
    yield g.say('Victor', ['You\'re a turtle. You\'ve never been early for anything in your life. And you\'re still here.', '...I suppose that\'s your point.']);
  } else {
    yield g.say('Shelly', 'Go and listen to it.');
    yield g.say('Victor', 'Listen. Thirty years, and I never once just... went down there and listened.');
  }
  // the K file: Victor never knew about the chips
  if (s.flag('conspiracy.korvac')) {
    const k = yield g.ask('Dale\'s K file is in Shelly\'s bag.', ['Show him.', 'Ask about the chips.']);
    if (k === 1) yield g.say('Shelly', 'Do you know about the chips?');
    yield g.say(null, 'Shelly sets Dale\'s file on the model, right on top of the little fountain.');
    yield g.say('Victor', ['Korvac Foods. "A wholly owned subsidiary of Lumen Development." ...Us. That\'s us.', '"Additive K-7. Agreeableness." Free samples. At every bench in my park.']);
    yield g.say('Victor', ['I asked the Mayor to make it easy. That was all I said. "Make it easy."', 'I didn\'t ask how. I never ask how. I have people for how.']);
    yield g.say(null, 'Victor turns the file face down, as if it might look back at him. For the first time in thirty years, he can\'t look at the model either.');
    yield g.say('Victor', ['(into the intercom) Margaret. Empty the vending machines. Every floor. Every bag. Tonight.', '...No. I\'ll do the seventh myself.']);
  }
  yield g.say('Victor', ['The excavator goes in at dawn. Through the survey shaft at Site One—the construction site, west of the city. The drill shaft goes straight down. Straight to it.',
    'Nobody\'s ever been down there. I\'ve only seen the core samples. They glow. Did you know they glow?',
    'I have to see it. Myself. Before tomorrow. Thirty years, and I\'ve never actually looked at the thing I was fighting.']);
  yield g.say('Victor', 'Tomorrow I finish it. One way or the other.');
  yield g.walk('lumen_victor', [[22, 7], [22, 4], [22.5, 3]]);
  yield g.face('lumen_victor', 'down');
  yield g.say('Victor', ['Margaret will validate your parking.', '...You don\'t have a car. Margaret will validate you anyway. She\'s very good at it.']);
  yield g.face('lumen_victor', 'up');
  g.sfx('door');
  yield g.wait(0.6);
  g.npc('lumen_victor')?.hide();
  yield g.say(null, 'The private elevator doors close. The little brass arrow lights up. It only points one way.');
  s.set('ch7.done');
  g.refresh();
  yield g.wait(0.4);
  // party reactions
  if (inParty(s, 'hazel')) yield g.say('Hazel', ['He\'s going down there. He\'s going DOWN there. In a SUIT.', 'So we follow him. We follow a man down a hole. That\'s a normal sentence. I\'ve said worse sentences. I said one this morning.']);
  if (inParty(s, 'spike')) yield g.say('Spike', 'That is the saddest model I have ever seen. And I have been to dog shows where the dogs are mostly hair.');
  if (inParty(s, 'pip')) yield g.say('Pip', 'I\'m going to be honest. I still kind of want the model.');
  if (inParty(s, 'quack')) yield g.say('Quack', ['The drill shaft. That\'s where it all— I don\'t want to go back there.', '...We\'re going back there, aren\'t we.']);
  yield g.say('Shelly', ['Yes.', 'It has been saying "ow" for a long time.', 'Somebody should go down and listen.']);
  yield g.objective('Go down the drill shaft at the construction site (west of the city).');
}
