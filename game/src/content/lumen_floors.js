// Lumen HQ — Floor 4 (Open Office, "The Hive") and Floor 7 (Wellness · Nourish™ · Town Hall · HR).
import { defineMap } from '../world/map.js';
import { T } from '../art/terrain.js';
import { P, PA, has, shell, panel, rug, couch, plant, window_, worker, pod, LOOK, elevatorBank, post7, post8, critter } from './lumen_common.js';

// vertical divider: a column of cubicle panels (reads as a wall, not a hole)
function pcol(m, x, y, h, color = '#9aa4bc') {
  for (let j = y; j < y + h; j++) {
    m.rect(T.CONCRETE, x, j, 1, 1);
    m.solid(x, j, 1, 1);
    P(m, 'cubicle', x, j, { w: 1, dx: -8, solid: false, color, seed: j });
  }
}
// a wall poster: just an examine spot on the wall band
function poster(m, x, y, lines) { P(m, 'city_poster', x, y, { solid: false }); m.check(x, y, function* (g) { yield g.say(null, lines); }); }
// a 2-tile table (prop centred on x+1), solid, optional examine
function table2(m, x, y, o = {}, text) {
  if (!PA(m, ['table'], x, y, { dx: 8, solid: false, ...o })) m.rect(T.WOOD, x, y, 2, 1);
  m.solid(x, y, 2, 1);
  if (text) m.check(x, y, function* (g) { yield g.say(null, text); }, { w: 2 });
}
function cabinets(m, x, y, w) {
  if (!PA(m, ['filing_cabinet'], x, y, { w, dx: -8, solid: false })) PA(m, ['shelf'], x, y, { w, dx: -8, solid: false });
  m.solid(x, y, w, 1);
}
const her = s => s.party.includes('quack');

// ======================================================================= FLOOR 4 — OPEN OFFICE
defineMap('lumen_office', {
  name: 'Lumen HQ — 4F Open Office', w: 30, h: 24, music: 'hq', bg: 'office', ground: T.OFFICE,
  build(m) {
    shell(m, 1, 1, 28, 22, T.OFFICE, 'office');
    elevatorBank(m, 'lumen_office', 13, 2, 4);
    m.spawn('elevator', 14, 4, 'down');
    m.start(14, 4, 'down');
    rug(m, 12, 3, 6, 2, '#4a64a8');
    for (const x of [3, 6, 9, 20, 23, 26]) window_(m, x, 2);
    m.check(9, 2, function* (g) {
      yield g.say(null, 'Through the window: the city, then the trees of Bellwether Park, small and green. From up here it looks like a rug somebody forgot to roll up.');
    });

    // ---- posters on the wall band
    poster(m, 2, 2, ['A poster: two rowboats tied together on a misty lake. "SYNERGY: Two boats. One direction. Zero oars."',
      'Someone has drawn a third rowboat, very small, rowing away as fast as it can.']);
    poster(m, 11, 2, ['A poster: an eagle mid-flight. "INITIATIVE: Somebody should really do something."', 'Signed by eleven people who did not.']);
    poster(m, 18, 2, ['A poster: a lone climber on a summit. "PERSEVERANCE: Every peak is just the base of a taller peak."', 'Someone has written underneath, very small: "please."']);
    P(m, 'city_clock', 12, 2, { solid: false });
    m.check(12, 2, function* (g) { yield g.say(null, 'A wall clock, set four minutes fast so meetings start "on time." Everyone knows. Everyone adds four minutes. The meetings start eight minutes late.'); });
    poster(m, 27, 2, ['A poster: a single dew drop on a blade of grass. "OWNERSHIP: If you touched it, it\'s on your roadmap."',
      'The grass in the photo is from a stock site. It is captioned "generic lawn (corporate use)."']);

    // ---- cubicle farm: 8 pods, every desk staffed or explained
    pod(m, 2, 5, [
      { id: 'lumen_gary', name: 'Glenn', look: LOOK.gary,
        lines: ['Shh. I\'m on hold with IT. Day nineteen.', 'The hold music\'s good, though. Around hour six a flute comes in. You haven\'t lived.',
          'If they pick up, tell them my mouse is "doing the thing again." They\'ll know. They know.'],
        post7: 'Day 22 on hold. The hold music changed key. I think it\'s a sign. Of what, I\'m afraid to ask.',
        post8: ['IT picked up. After 23 days. A human voice. She said "thank you for your patience."', 'I said "you\'re welcome." My computer still doesn\'t work. I have never been happier.'] },
      { id: 'lumen_priya', name: 'Priya', look: LOOK.priya,
        lines: ['Standing desk. Month ten. I don\'t sit anymore. I\'ve forgotten how. I tried at a restaurant and folded wrong.',
          'You\'re a turtle, right? You\'ve basically been standing at a desk for sixty years. Respect.'],
        post7: 'Month eleven of the standing desk. My knees have formed a union. Their demands are reasonable.',
        post8: 'I sat down. For the first time in eleven months. In the park. On a bench. The bench remembered me, somehow.',
        extra: function* (g) { if (!post7(g.state) && g.state.party.includes('shelly')) yield g.say('Shelly', 'Sixty-two. And I lie down a lot. You should lie down.'); } },
    ], 0);
    pod(m, 7, 5, [
      { id: 'lumen_desmond', name: 'Desmond', look: LOOK.desmond,
        lines: ['Do NOT reply-all. Somebody replied-all "please remove me from this list" and four hundred people have replied-all "please remove me from this list."',
          'It\'s been three days. It\'s a community now. Two people in the thread are getting married.'],
        post7: ['I accidentally replied-all to "Root Remediation — CONFIDENTIAL" with "ow".', '...I didn\'t type that. I\'ve been staring at it for an hour. I didn\'t type that.'],
        post8: 'The reply-all thread is now a gardening club. Four hundred people. Somebody sent a photo of a tomato and I cried at my desk.' },
      { id: 'lumen_temp', name: 'Temp', look: LOOK.worker2,
        lines: ['I\'m a temp. They hired me for one afternoon in 2017.', 'Nobody ever told me to stop. I\'ve just been... temporarily here. I have a plant now. I have a pension.'],
        post7: 'They made me permanent. I wanted to stay a temp. Temps can leave. It\'s right there in the word.',
        post8: 'I put in my notice. Effective "sometime." It\'s the most temporary thing I\'ve ever done. I feel incredible.' },
    ], 1);
    pod(m, 19, 5, [
      { id: 'lumen_hal', name: 'Hal', look: LOOK.worker4,
        lines: [['I\'ve been building this spreadsheet for four years. It has forty tabs. Tab 31 is just the word "why."'],
          ['Tab 12 calculates team morale. The formula references itself. Excel warns me every morning: "circular reference."', 'I click "ignore." That\'s also how I handle morale.']],
        post7: 'I ran the numbers on "removing the root obstruction." There\'s a cell that just says #REF!. I\'ve never been so scared of a cell.',
        post8: 'New tab. "Trees, Bellwether, Count of." It keeps going up. I don\'t know who\'s planting them. I don\'t want to know. I want it to keep going up.' },
      { id: 'lumen_lanyard_guy', name: 'Curtis', look: LOOK.worker1,
        lines: [['I collect lanyards. Every conference. Every offsite. I have two hundred and six.', 'I\'ve never been to a conference. I buy them from other people. It\'s a whole market.'],
          ['Your badge is on one of those flimsy clip things. That\'s fine. That\'s fine. (It\'s not fine.)']],
        post7: 'Dale gave his lanyard to a turtle. The executive navy. To a TURTLE. Do you know what that\'s worth? I\'m going to think about it a lot.',
        post8: 'I made a lanyard out of grass. From the park. It isn\'t holding anything. It\'s the best one I own.' },
    ], 2);
    pod(m, 24, 5, [
      { empty: 'An empty desk. A sticky note on the monitor: "OUT OF OFFICE: INDEFINITELY." The chair is still slightly warm, which is the scariest thing on this floor.' },
      { id: 'lumen_mindful', name: 'Wes', look: LOOK.worker3,
        lines: [['I\'m doing a mindfulness app. Every ten minutes it says "notice your breath." I keep noticing it. I can\'t stop noticing it. Help.'],
          ['The app says to picture a peaceful place. I picture a park. Not this one. One where nobody\'s building anything.']],
        post7: 'The app told me to "listen to the ground." I didn\'t install that update.',
        post8: 'Deleted the app. I just go outside now. It\'s the same thing but there are ducks.' },
    ], 0);
    pod(m, 2, 10, [
      { id: 'lumen_vanessa', name: 'Vanessa', look: LOOK.worker2,
        lines: ['I print my emails. All of them. Then I file them. Then I scan them, and email the scan to myself.', 'Then I print that. It\'s called "a system."'],
        post7: 'Kendall un-haunted the printer and now it only prints what I ask for. I don\'t know what to do with my afternoons.',
        post8: 'I composted forty pounds of printed emails. The garden committee said it\'s "very rich." I\'ve never been called rich.' },
      { empty: 'A desk with a dead plant on it. Its tag reads "LOW-MAINTENANCE." Someone has added: "they said that about me too."' },
    ], 1);
    pod(m, 7, 10, [
      { id: 'lumen_ken', name: 'Ken', look: LOOK.worker4,
        lines: [['Ken. Accounts. Inside sales. Inside everything. I haven\'t seen the sun since the spring re-org.', 'Is it still... round?'],
          ['I sit next to Vanessa. The printer and I have a lot in common. We both make a noise when we\'re overwhelmed.']],
        post8: 'I saw the sun. Bellwether Day. It was round. It was so round. I can\'t believe they let us have it for free.' },
      { id: 'lumen_doreen', name: 'Doreen', look: LOOK.janet,
        lines: ['Twenty-four years at Lumen. Before the tower, this lot was a meadow. I used to eat lunch out there. Goldenrod up to your knees.',
          'Mr. Lumen ate out there too, back then. Sketchbook on his lap. He drew the clover. Just the clover, over and over.'],
        post7: 'He came by my desk on his way out. Asked if I still had the clover drawing he gave me in \'93. I do. It\'s in my drawer. He looked at it a long time.',
        post8: 'He\'s planting goldenrod on the roof. Up there, thirty floors up, on his knees. I took him a sandwich. He drew the clover on the napkin.' },
    ], 2);
    pod(m, 19, 10, [
      { id: 'lumen_brandon', name: 'Brandon', look: LOOK.worker1,
        lines: [['Brandon. I started today too! Well, three years ago. But they lost my onboarding, so technically I\'m still onboarding.'],
          ['There were three Brandons in my cohort. I\'m Brandon Two. Brandon One is a VP. Brandon Three is a legend. Nobody says what happened.']],
        post7: 'I finally finished onboarding. Kendall found my file. It was under the vending machine on 7, holding it level.',
        post8: 'I\'m on the garden team now. Brandon One and Brandon Three are too. We\'re called "the Brandons." We\'re thriving.' },
      { id: 'lumen_circle', name: 'Lisa', look: LOOK.worker3,
        lines: [['I\'ve circled back so many times today I\'m dizzy. I touched base twice. I moved the needle. I don\'t know where the needle is now.'],
          ['Let\'s take this offline. Not you—I say it to everyone. I say it to my cat.']],
        post7: 'Nobody\'s scheduled a meeting since Mr. Lumen left. I don\'t know what to do. I\'ve been circling my desk. Physically.',
        post8: 'I touched base. In the park. It was an actual base. Softball. We lost. I was so happy.' },
    ], 0);
    pod(m, 24, 10, [
      { id: 'lumen_jeff', name: 'Jeff (Legal)', look: LOOK.desmond,
        lines: [['Jeff, Legal. Before we talk, please sign this NDA. It\'s about this conversation. It\'s blank. That\'s the point.'],
          ['Technically you\'re all in breach of the building\'s No Animals policy. Technically I\'m in breach of the No Sadness At Desk policy. Let\'s call it even.']],
        post7: 'I\'ve been reviewing the dig permits. Form 27B/6 is perfect. Somebody went to a lot of trouble. I just don\'t like it. (Is that a thing people say?)',
        post8: 'Drafting the deed to give Bellwether Heights back to the neighborhood. Everyone\'s signed except the other party. The other party is the park. I\'ve sent it to a professor for translation.' },
      { id: 'lumen_plantdad', name: 'Omar', look: LOOK.ron,
        lines: [['I have nineteen plants on this desk. Not allowed. I call them "monitors" on the inventory. Nobody\'s checked.'],
          ['Office plants are the bravest things in this building. They didn\'t sign anything. They just showed up and grew.']],
        post7: 'My plants have all turned to face the window. West. Toward the construction site. They\'ve never agreed on anything before.',
        post8: 'My plants turned back around. They\'re facing me again. I don\'t know what that means but I said "you\'re welcome."' },
    ], 1);

    // ---- central column: coffee bar, watercooler, an endless standup
    if (has('counter')) m.prop('counter', 16, 5, { w: 2, dx: -8, solid: false, top: '#d8d8e0', color: '#6a7088' });
    m.solid(16, 5, 2, 1);
    P(m, 'register', 17, 5, { solid: false, dy: -2 });
    m.check(16, 5, function* (g) {
      yield g.say(null, ['The coffee machine. It makes one kind of coffee, called "Coffee." A laminated sign: "IF YOU TAKE THE LAST CUP, YOU MAKE THE NEXT POT." Under it: "WE KNOW, GARY."',
        'Nobody named Gary works on this floor. The sign went up anyway. It seems to be working.']);
    }, { w: 2 });
    PA(m, ['watercooler'], 11, 7, {});
    m.solid(11, 7, 1, 1);
    m.check(11, 7, function* (g) {
      yield g.say(null, ['The watercooler glugs. A sticky note: "PLEASE DO NOT DISCUSS THE WEEKEND HERE. — Mgmt."',
        'A second sticky note, below it: "this is where the weekend is discussed. — Ron"']);
    });
    worker(m, 'lumen_ron', 12, 8, { name: 'Ron', look: LOOK.ron, dir: 'left', wander: 1,
      lines: [['How was my weekend? Thanks for asking. Kayaking. I went kayaking.', 'The river was... you know. It was a river. You had to be there. You won\'t be. Nobody comes.'],
        ['Kayak tip: the paddle has a front. I learned that on day four.'],
        ['You know what this watercooler needs? A current. Little rapids. Think about it.']],
      post8: ['I didn\'t kayak this weekend. I went to the park. Sat by the pond.', 'A duck said good morning to me. Like, actually said it. Nobody believes me. I don\'t need them to.'] });
    plant(m, 18, 5); plant(m, 11, 13); plant(m, 18, 13);
    // the standup that never ended
    PA(m, ['noticeboard'], 15, 10, {});
    m.solid(14, 10, 3, 1);
    m.check(14, 10, function* (g) {
      yield g.say(null, ['A whiteboard: "DAILY STANDUP — 9:00 to 9:15." Below, in increasingly tired handwriting: "9:40." "10:30." "lunch?" "LUNCH IS A BLOCKER."',
        'In the corner: a drawing of a tree with a frowny face. Nobody will say who drew it.']);
    }, { w: 3 });
    const standup = [
      [13.5, 11, 'worker1', 'Scrum Master', ['Standup. Three questions each: what you did yesterday, what you\'ll do today, any blockers.', 'We\'re still on the first person. Her blocker is "the standup."']],
      [15, 11.6, 'worker4', 'Developer', ['Yesterday I moved my ticket from "In Progress" to "Blocked." Today I\'ll move it back to "In Progress." That\'s called velocity.']],
      [16.5, 11, 'worker2', 'Designer', ['My update is I made the logo 4% more trustworthy. Nobody can tell. That\'s how you know it worked.']],
    ];
    for (const [x, y, lk, nm, lines] of standup) worker(m, 'lumen_su_' + nm.replace(/ /g, ''), x, y, { name: nm, look: LOOK[lk], dir: 'up', lines,
      post7: 'Standup\'s over. It ended when Mr. Lumen left. Nobody said "we\'re done." We just... sat down. All at once. Like birds.',
      post8: 'Our standup is outdoors now. In the park. It\'s a walk-and-talk. Mostly walk. The blockers are geese.' });
    worker(m, 'lumen_brett', 14, 13, { name: 'Brett', look: LOOK.brett, dir: 'down', wander: 2,
      lines: ['Brett. External. Synergy consultant. I came in to audit their synergy.',
        'Terrible news: there\'s too much synergy. Everything is aligned with everything. Nothing can move. It\'s a traffic jam made of handshakes.',
        'I\'ve billed them for it. Synergy has to go somewhere.'],
      post8: 'Pivoting my consultancy. "Synergy" is out. "Photosynthesis" is in. I\'m calling it Photosynergy. I have no notes.' });
    m.npc('lumen_pigeon', 21, 3, {
      ...critter('pigeon', LOOK.worker1), dir: 'down', when: s => s.flag('ch5.done'), talk: function* (g) {
        const s = g.state;
        if (post8(s)) return yield g.say('Pigeon', 'Contract ratified. Lumen recognizes Local 212 as a "bird-adjacent workforce." We get the ledges. All the ledges.');
        if (s.flag('lumen.labAccess')) return yield g.say('Pigeon', ['Coo. Page 212? That\'s our local number.', 'Big Sal says there\'s no such thing as coincidence. Only bylaws.']);
        yield g.say('Pigeon', ['Coo. Local 212, organizing desk. Big Sal sent me.',
          'These people got no union. They got a "Culture Committee." The Culture Committee is one lady with a ukulele.',
          'I give it a week. Then: ledge rights for everybody.']);
      },
    });

    // ---- Todd's glass office (bottom left)
    panel(m, 1, 15, 4, { color: '#a8c0d8' });
    pcol(m, 6, 15, 8, '#a8c0d8');
    rug(m, 1, 16, 5, 7, '#8a5a8a');
    PA(m, ['bookshelf'], 1, 16, {});
    m.solid(1, 16, 1, 1);
    m.check(1, 16, function* (g) {
      yield g.say(null, ['Todd\'s bookshelf: "Who Moved My Cheese," "Who Moved My Cheese (Workbook)," and "I Moved Your Cheese: A Memoir." All three still in shrink-wrap.',
        'On top, two plaques. "TODD — 5 YEARS OF SERVICE." And, slightly shinier: "CARDBOARD TODD — 3 YEARS OF SERVICE."']);
    });
    if (!PA(m, ['desk'], 2, 18, { dx: 8, solid: false })) m.rect(T.WOOD, 2, 18, 2, 1);
    m.solid(2, 18, 2, 1);
    m.check(2, 18, function* (g) {
      if (g.flag('lumen.orientation')) return yield* toddTalk(g);
      yield g.say(null, ['Todd\'s desk. A framed photo of Todd shaking hands with Todd (a cardboard cutout of Todd, from the 2021 offsite).',
        'A mug: "WORLD\'S OKAYEST MANAGER." A sticky note on the mug: "Not funny, Kendall." Another: "It\'s a little funny. —T"',
        'A nameplate: TODD — MANAGER OF MANAGERS. He manages one manager. It is also Todd.']);
    }, { w: 2 });
    PA(m, ['chair'], 3, 20, { color: '#5a6a8a' });
    m.solid(3, 20, 1, 1);
    plant(m, 5, 21);
    m.npc('lumen_todd', 14, 6, { look: LOOK.todd, dir: 'up', when: s => !s.flag('lumen.orientation'), talk: toddTalk });
    m.npc('lumen_todd2', 2.5, 17, { look: LOOK.todd, dir: 'down', when: s => s.flag('lumen.orientation'), talk: toddTalk });
    m.npc('lumen_todd_report', 4, 19, { look: LOOK.worker1, dir: 'up', talk: function* (g) {
      const s = g.state;
      yield g.say('Direct Report', post8(s) ? 'My one-on-one with Todd is in the park now. He brings two sandwiches. He gives me the better one. Every time.'
        : ['I\'m in my one-on-one. It\'s been going since Tuesday.', 'Todd keeps saying "and how does that make you feel?" I\'m a data analyst. I have so many feelings now.']);
    } });

    // ---- Ideation Pod (glass conference room): a meeting in progress
    panel(m, 7, 15, 3, { color: '#a8c0d8' }); panel(m, 12, 15, 3, { color: '#a8c0d8' });
    pcol(m, 15, 15, 8, '#a8c0d8');
    m.check(7, 15, function* (g) { yield g.say(null, 'A sign on the glass: "IDEATION POD — IN USE." It has said IN USE since the pod was built. There is no OUT OF USE side.'); }, { w: 3 });
    rug(m, 7, 17, 8, 5, '#3a6a7a');
    table2(m, 9, 19, { color: '#e8e4dc', mug: true });
    table2(m, 11, 19, { color: '#e8e4dc', mug: false });
    PA(m, ['tv'], 8, 16, {});
    m.solid(8, 16, 1, 1);
    m.check(8, 16, function* (g) {
      yield g.say(null, g.state.flag('ch7.done')
        ? 'The screen shows a single slide: "WHAT IF WE DIDN\'T." Nobody remembers making it. Everybody agrees with it.'
        : ['The screen shows a slide titled "BLUE SKY THINKING." It is a photograph of a gray sky.', 'The next slide says "NO BAD IDEAS." The slide after that is a list of bad ideas, crossed out.']);
    });
    const meet = [
      [9.5, 18, 'down', 'worker2', 'VP of Ideas', ['What if... Bellwether Heights... but with a moat.', 'Write that down. Somebody write that down.']],
      [11.5, 18, 'down', 'worker4', 'Associate', ['I take the notes. Every idea gets a sticky note. We ran out of wall at 11. We\'re on the ceiling now. The moat is on the ceiling.']],
      [9.5, 20, 'up', 'worker3', 'Strategist', ['We\'re in the "no bad ideas" phase. It\'s been the "no bad ideas" phase since March.', 'There have been SO many bad ideas. We\'re not allowed to throw any of them away. One of them is a zipline.']],
      [11.5, 20, 'up', 'brett', 'Intern (Marketing)', ['I suggested "maybe don\'t dig up the park" and they all laughed and said "classic intern." Then nobody looked at me for a while.']],
      [13, 19, 'left', 'desmond', 'Facilitator', ['Let\'s park that. Ha. "Park" that. Okay, nobody laughed at that in the meeting either.']],
    ];
    for (const [x, y, d, lk, nm, lines] of meet) worker(m, 'lumen_mt_' + nm.replace(/[^a-z]/gi, ''), x, y, { name: nm, look: LOOK[lk], dir: d, lines,
      post7: nm === 'Intern (Marketing)' ? 'They all came and found me. Said "classic intern" again, but quieter. Like an apology. I\'ll take it.'
        : 'The meeting is still going. We\'re just not sure what it\'s about anymore. Somebody said "the park" and everybody nodded.',
      post8: 'We moved the Ideation Pod under a tree. First idea out there: "leave the tree." Unanimous. Four minutes. We didn\'t know what to do with the rest of the hour.' });

    // ---- bottom centre: restructuring, phones, filing
    cabinets(m, 16, 22, 3);
    m.check(16, 22, function* (g) { yield g.say(null, 'Filing cabinets labeled Q1, Q2, Q3, and "Q5??". The Q5 drawer is locked. It hums faintly.'); }, { w: 3 });
    PA(m, ['noticeboard'], 18, 17, {});
    m.solid(17, 17, 3, 1);
    m.check(17, 17, function* (g) {
      yield g.say(null, post8(g.state) ? 'EMPLOYEE OF THE MONTH: the photo is of a duck. The caption just says "SHE KNOWS WHAT SHE DID."'
        : 'EMPLOYEE OF THE MONTH: [ blank ]. A small note: "Pending Compliance review." The pending has been going since 2016.');
    }, { w: 3 });
    PA(m, ['pallets', 'pallet'], 21, 19, {});
    PA(m, ['crate'], 21, 19, { solid: false, dy: -6 });
    PA(m, ['crate'], 22, 20, { solid: false });
    m.solid(21, 19, 2, 2);
    m.check(21, 19, function* (g) { yield g.say(null, 'Boxes stamped RESTRUCTURING. They contain more boxes, flat-packed. The restructuring is just boxes all the way down.'); }, { w: 2, h: 2 });
    PA(m, ['bin'], 20, 22, {}); PA(m, ['bin'], 21, 22, { color: '#3a8a5a' });
    m.solid(20, 22, 2, 1);
    m.check(20, 22, function* (g) { yield g.say(null, 'Two bins: TRASH and RECYCLING. Both contain the same thing: a printed copy of the reply-all thread.'); }, { w: 2 });
    PA(m, ['papers'], 18, 20, { solid: false });
    worker(m, 'lumen_phone1', 18, 19, { name: 'Account Exec', look: LOOK.worker4, wander: 2,
      lines: [['(on phone) Yes. Yes. No. Totally. Let\'s circle— no, YOU circle. I circled last time.'],
        ['(on phone) Sorry, you cut out. You said "per my last email" and then I lost you. ...Per your WHICH last email? You\'ve sent nine last emails.']],
      post8: '(on phone) Mom? Yeah. No, nothing\'s wrong. I just wanted to call. ...I know. I know. I love you too.' });
    worker(m, 'lumen_phone2', 20, 18, { name: 'Project Lead', look: LOOK.worker3, dir: 'left', wander: 2,
      lines: [['(on phone) The excavator is booked for tomorrow at nine. Yes, during the parade. No, I don\'t know why it has to be during the parade.', '...Because Victor said it has to be "finished by Bellwether Day." He says it like it\'s a birthday.']],
      post7: '(on phone) Cancel the excavator. ...What do you mean it\'s already down there? Who\'s driving it? ...Oh. Oh no.',
      post8: '(on phone) Yes, I\'d like to order four hundred tulip bulbs. For a corporation. ...It\'s a long story. It ends with tulips.' });

    // ---- printer alcove + Kendall's desk (bottom right)
    pcol(m, 23, 15, 4);
    rug(m, 24, 16, 5, 7, '#6a6a7a');
    PA(m, ['printer'], 25, 16, {});
    PA(m, ['printer'], 27, 16, {});
    m.solid(24, 15, 5, 2);
    m.check(24, 16, function* (g) {
      const s = g.state;
      if (s.flag('lumen.printerFixed')) return yield g.say(null, 'The printer hums contentedly. A sign taped to it: "FIXED BY KENDALL. DO NOT THANK THE PRINTER."');
      yield g.say(null, ['PC LOAD LETTER.', 'The printer\'s display then reads: "I KNOW WHAT YOU DID." Then: "PAPER JAM IN TRAY 2."']);
    }, { w: 5 });
    PA(m, ['crate'], 28, 18, {}); m.solid(28, 18, 1, 1);
    m.check(28, 18, function* (g) { yield g.say(null, 'Toner, by the case. Each box says "HIGH YIELD." Kendall has written underneath: "low gratitude."'); });
    PA(m, ['papers'], 24, 18, { solid: false });
    if (!PA(m, ['desk'], 25, 20, { dx: 8, solid: false })) m.rect(T.WOOD, 25, 20, 2, 1);
    m.solid(25, 20, 2, 1);
    PA(m, ['noticeboard'], 28, 21, {});
    m.solid(28, 21, 1, 1);
    m.check(28, 21, function* (g) {
      yield g.say(null, ['Kendall\'s whiteboard. A flowchart of the whole company. Every arrow eventually points to a small box labeled "KENDALL."',
        'In the corner: "ENV. REPORT — p. 212 — HEARTROOT = LOAD-BEARING?? who reads these. (me.)"']);
    });
    m.npc('lumen_kendall', 25.5, 19, { look: LOOK.kendall, dir: 'down', talk: kendallTalk });
    m.check(25, 20, kendallTalk, { w: 2 });
    plant(m, 24, 22);

    // ---- secrets
    m.present(28, 3, 'lumen_stress_ball', 'lumen.present.stressball');
    m.present(1, 8, 'lumen_coldbrew', 'lumen.present.coldbrew4');

    // ---- enemies (Lv19-21 band). Visible ones use real enemy ids + encounter groups.
    m.enemy('printer', 19, 21, { encounter: 'lumen_paperjam', wander: 1, when: s => !s.flag('lumen.printerFixed') });
    m.enemy('plant', 12, 14, { encounter: 'lumen_greenery', wander: 2 });
    m.enemy('intern', 26, 13, { encounter: 'lumen_cohort', wander: 3 });
    m.spawns([{ x: 1, y: 8, w: 10, h: 2 }, { x: 19, y: 8, w: 10, h: 2 }, { x: 1, y: 13, w: 10, h: 2 }, { x: 19, y: 13, w: 10, h: 2 }],
      [['intern', 4], ['manager', 2], ['poster', 2], ['printer', 1], ['synergy', 1]], 3);

    // ---- orientation (first arrival with a badge)
    m.onEnter(function* (g) {
      const s = g.state;
      if (!s.flag('ch7.started') || s.flag('lumen.orientation') || !s.flag('lumen.badge')) return;
      yield g.wait(0.3);
      yield g.emote('lumen_todd', '!');
      yield g.say('Todd', ['There they are! The 9:30 cohort! At... 4:40. Love it. Love the flexibility.',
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
        'Have a look around, meet the team, then head up. Oh—and if the printer talks to you? Do not engage.']);
      s.set('lumen.orientation');
      yield g.walk('lumen_todd', [[14, 7], [12, 7]]);
      g.npc('lumen_todd')?.hide();
      yield g.objective('Attend Mandatory Fun and the All-Hands meeting on Floor 7.');
    });
  },
});

// ---------------------------------------------------------------- Todd (after orientation)
function* toddTalk(g) {
  const s = g.state;
  if (post8(s)) return yield g.say('Todd', ['New quarterly values: Listen. Plant Something. Go Outside. And Lumen.',
    'We kept "Lumen." Some things you can\'t change all at once. But I took cardboard me home. He\'s in my garden now. Scaring crows. He\'s great at it.']);
  if (post7(s)) return yield g.say('Todd', ['Victor\'s gone down to the site himself. Dale\'s "taking a personal day" in his car. Kendall\'s running the building.',
    'Honestly? Best day we\'ve ever had. Nobody\'s told me what to say in a while. I\'m saying this. Is this okay?']);
  if (s.flag('lumen.allhands')) return yield g.say('Todd', ['Rough All-Hands. Dale gets... intense about compliance.',
    'If you need something done around here, don\'t ask me. Ask Kendall. Everybody asks Kendall. I ask Kendall. Kendall asks nobody.']);
  yield g.say('Todd', g.random([
    ['Head up to 7 for the All-Hands! Let\'s circle back after. Let\'s circle back on everything. That\'s my whole job. I\'m a circle.'],
    ['My door is always open. It\'s glass. You can see me in here not doing anything. Transparency!'],
    ['Pro tip: never schedule a meeting called "Quick Sync." The last Quick Sync went four hours. Two people got engaged. One of them was the projector.'],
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
    if (her(s)) yield g.say('Quack', 'It\'s not an obstruction. It\'s the Heartroot. It\'s hurt. It keeps saying so.');
    yield g.say('Kendall', ['Okay. Here\'s what you need. Dale\'s on 12, in Compliance. He has the executive keycard. Victor\'s on 30. Victor can stop this. Victor\'s the only one who can.',
      'Interns have access to every floor, because we restock the toner on every floor. Here—I\'ll add your elbow to the 12 access list.']);
    yield g.say(null, 'Kendall types for four seconds. Somewhere in the building, a lock decides it likes you.');
    s.set('lumen.labAccess');
    if (!s.flag('lumen.printerFixed')) {
      s.set('lumen.printerFixed');
      const ow = g.game?.overworld;   // the haunted printer foe only checks its `when` on map load
      if (ow) for (const f of ow.foes) if (f.enc === 'lumen_paperjam') f.gone = true;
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
  name: 'Lumen HQ — 7F Wellness', w: 28, h: 22, music: 'hq', bg: 'office', ground: T.TILE,
  build(m) {
    shell(m, 1, 1, 26, 20, T.TILE, 'office');
    elevatorBank(m, 'lumen_breakroom', 12, 2, 4);
    m.spawn('elevator', 13, 4, 'down');
    m.start(13, 4, 'down');
    rug(m, 11, 3, 6, 2, '#5a9a7a');
    window_(m, 10, 2); window_(m, 16, 2);
    m.check(11, 2, function* (g) {
      yield g.say(null, ['A sign: "FLOOR 7 — WELLNESS. You are now entering a mandatory relaxation zone."', 'Underneath: "Relaxation is tracked."']);
    });

    // ---- Nourish™ cafeteria (left): kitchen behind a counter, a lunch line, tables of diners
    m.rect(T.WOOD, 1, 3, 8, 2);
    PA(m, ['stove'], 2, 4, {}); PA(m, ['stove'], 3, 4, {});
    PA(m, ['fridge'], 7, 4, {});
    m.solid(1, 3, 8, 2);
    if (!PA(m, ['counter'], 1, 5, { w: 7, dx: -8, solid: false, top: '#e8e0d0', color: '#8a9a6a' })) m.rect(T.CONCRETE, 1, 5, 7, 1);
    m.solid(1, 5, 7, 1);
    P(m, 'register', 6, 5, { solid: false, dy: -2 });
    m.solid(8, 3, 1, 3);
    PA(m, ['fridge'], 8, 5, { color: '#c8d8e8' });
    m.check(8, 5, function* (g) { yield g.say(null, 'A drinks fridge. Every bottle is sparkling water in a flavor nobody asked for: "Cucumber Ambition," "Lime Pivot," "Unflavored (Bold)."'); });
    m.npc('lumen_chef', 4, 4, { look: LOOK.chef, dir: 'down', talk: chefTalk });
    m.check(1, 5, chefTalk, { w: 5 });
    P(m, 'city_menuboard', 2, 2, { dx: -8, solid: false });
    P(m, 'city_poster', 9, 2, { solid: false });
    m.check(9, 2, function* (g) {
      yield g.say(null, ['TODAY AT NOURISH™:', 'Grain Bowl (it\'s grains) · Kombucha (Jory\'s) · Cold Brew (20 hrs) · Leftover Catering (from a meeting that ended, we think)',
        'SOUP OF THE DAY: Soup of Yesterday. (Pairs well with Bread of Last Week.)']);
    });
    // the lunch line (facing the register)
    const line = [[6, 6, 'worker1', 'Hungry Analyst', 'I\'ve been in this line since 11:30. I\'ve made friends. I\'ve made enemies. I don\'t remember what I ordered.'],
      [6, 7, 'worker3', 'Recruiter', 'Taco Tuesday is the only day people come in on time. I\'m putting it in the job listings. "Culture: tacos."']];
    for (const [x, y, lk, nm, l] of line) worker(m, 'lumen_line_' + y, x, y, { name: nm, look: LOOK[lk], dir: 'up', lines: l,
      post8: 'The line\'s gone. Everybody eats in the park now. I still queue here at 11:30. I\'m not hungry. I just miss my enemies.' });
    m.npc('lumen_cardboard_todd_line', 6, 8, { look: LOOK.todd, dir: 'up', talk: function* (g) {
      yield g.say(null, post8(g.state) ? 'The spot in the lunch line where Cardboard Todd stood is marked with tape. Nobody stands on it. Out of respect.'
        : 'Cardboard Todd is in the lunch line. He has been in the lunch line since the 2021 offsite. Nobody cuts him.');
    }, when: s => !post8(s) });
    // tables with diners
    table2(m, 2, 11, { cloth: '#e0c8a0' });
    table2(m, 6, 11, { cloth: '#a8c8e0' });
    table2(m, 2, 14, { cloth: '#e0a8b8' });
    table2(m, 6, 14, { cloth: '#c8e0a8' });
    table2(m, 2, 17, {});
    table2(m, 6, 17, {});
    for (const [x, y] of [[2, 12], [3, 12], [7, 15], [6, 18], [3, 18]]) PA(m, ['chair'], x, y, { solid: false, color: '#6a7088' });
    worker(m, 'lumen_eater', 2.5, 10, { name: 'Accountant', look: LOOK.worker4, dir: 'down',
      lines: ['I eat lunch at my desk. This isn\'t my desk. This is a table I\'m treating like my desk.',
        'Wellness says we\'re supposed to "unplug." I unplugged my monitor and brought it here. It\'s on my lap.'],
      post8: 'I ate lunch outside today. A squirrel took my chip. It was the best thing that\'s happened to me all fiscal year.',
      extra: function* (g) { if (!post8(g.state) && g.state.party.includes('hazel')) yield g.say('Hazel', 'Is that a chip. Is that one chip. I\'m not asking for it. I\'m just noting the chip.'); } });
    worker(m, 'lumen_salad', 6.5, 10, { name: 'Analyst', look: LOOK.worker3, dir: 'down', pick: true,
      lines: [['Do you know how hard it is to get a seat on Taco Tuesday? People camp. Literally. Someone brought in a tent.'],
        ['I\'m doing a cleanse. It\'s just kombucha. I\'ve been cleansed for nine days. I can see through time.']] });
    worker(m, 'lumen_diner3', 2.5, 13, { name: 'Sales', look: LOOK.desmond, dir: 'down',
      lines: [['Lunch-and-learn. Today\'s topic: "Unlocking Your Inner Stakeholder." I unlocked mine. He wants to go home.']],
      post7: 'Did you hear? Mr. Lumen went down the shaft himself. In a suit. Without a hard hat. Legal\'s having kittens. Real ones, I think. Floor 9 smells like kittens.' });
    worker(m, 'lumen_diner4', 6.5, 16, { name: 'Payroll', look: LOOK.worker2, dir: 'down',
      lines: [['There\'s an intern who runs payroll. I\'m Payroll. I don\'t know what I do. I eat lunch here and I\'m very nice to Kendall.']],
      post8: 'Kendall is getting paid now. I processed it myself. First thing I\'ve processed in three years. I needed a tutorial. Kendall made the tutorial.' });
    worker(m, 'lumen_diner5', 3.5, 16, { name: 'Facilities', look: LOOK.janitor, dir: 'down',
      lines: [['Facilities. I fix the building. Last week the elevator went to the basement by itself. There\'s no basement button. I went down to look.', 'It was humming down there. Like a fridge. Like a big, sad fridge.']],
      post8: 'Elevator stopped going to the basement on its own. Everything down there\'s quiet now. Good quiet. Fridge-turned-off quiet.' });
    // salad bar + bins
    if (!PA(m, ['counter'], 1, 20, { w: 4, dx: -8, solid: false, top: '#c8e0b0', color: '#7a8a6a' })) m.rect(T.CONCRETE, 1, 20, 4, 1);
    m.solid(1, 20, 4, 1);
    m.check(1, 20, function* (g) { yield g.say(null, 'The salad bar. A card says "LOCALLY SOURCED." Underneath, smaller: "from the walk-in fridge, which is local."'); }, { w: 4 });
    PA(m, ['bin'], 7, 20, {}); PA(m, ['bin'], 8, 20, { color: '#3a8a5a' });
    m.solid(7, 20, 2, 1);
    m.check(7, 20, function* (g) { yield g.say(null, 'TRASH / RECYCLING / COMPOST. The compost bin has a hand-written addition: "& feelings."'); }, { w: 2 });
    // vending machine with two interns queued
    PA(m, ['vending'], 10, 4, { color: '#e8862a' });
    m.solid(10, 4, 1, 1);
    m.check(10, 4, function* (g) {
      const s = g.state;
      if (post8(s)) return yield g.say(null, ['Korvac recalled every bag. The machine sells apples now, for "1 Lumen Credit." Nobody knows what a Lumen Credit is.',
        'The granola bar is still hanging off its spiral. It has outlasted a snack brand.']);
      if (post7(s)) return yield g.say(null, ['The vending machine is empty. A note on the glass, in fountain pen: "EMPTY ALL OF THEM. — V.L."',
        'He left the granola bar. Nobody is brave enough.']);
      yield g.say(null, ['A vending machine. Every slot: KORVAC KRISPS. "Just Go Along With It." FREE FOR EMPLOYEES. The coin slot has been taped over.',
        'Except one spiral, where a granola bar has been hanging for six years. It is now part of the building\'s structure.']);
    });
    worker(m, 'lumen_krisps', 11, 4, { name: 'Intern', look: LOOK.worker2, dir: 'left',
      talk: function* (g) {
        const s = g.state;
        if (post8(s)) return yield g.say('Intern', ['Somebody asked if I wanted to work the weekend. I said "no." Out loud. With my mouth.', 'Then I said "sorry." Then I said "no" again. I\'m getting better at it.']);
        if (post7(s)) return yield g.say('Intern', ['The machine\'s empty. I had an apple. I have opinions now.', 'I don\'t like the carpet. I\'ve never not liked anything. It\'s incredible.']);
        yield g.say('Intern', ['(She is eating Korvac Krisps out of a family-size bag. There are six empty bags folded neatly beside her.)', 'Sounds good!']);
        const a = yield g.ask('Intern', 'Sounds good!', ['How many have you had?', 'Are you okay?']);
        yield g.say('Intern', a === 0 ? ['Sounds good!', '...Seven. Is it seven? Sounds good!'] : ['Sounds good!', '(For a second something behind her eyes waves for help. Then she eats another chip.)']);
      } });
    worker(m, 'lumen_vend1', 10, 5, { name: 'Intern', look: LOOK.kendall, dir: 'up',
      lines: [['I\'ve been trying to get the granola bar for a week. If I get it, I get a full-time offer. That\'s not official. But we all know.']],
      post8: 'Kendall said we\'re all getting paid now. I don\'t need the granola bar anymore. I\'m going to get it anyway. For closure.' });
    worker(m, 'lumen_vend2', 10, 6, { name: 'Intern', look: LOOK.worker1, dir: 'up',
      lines: [['We\'re the other interns. Kendall\'s the good one. We\'re the "learning experience" ones.', 'I\'ve learned a lot. Mostly about which stairwell has the best echo for crying.']] });

    // ---- middle: communal lunch table + microwaves
    table2(m, 12, 8, { cloth: '#f0e0b0' });
    table2(m, 14, 8, { cloth: '#f0e0b0', mug: false });
    worker(m, 'lumen_comm1', 12.5, 7, { name: 'Engineer', look: LOOK.nikhil, dir: 'down',
      lines: [['Communal table. The idea is you sit with strangers and synergize. We\'ve been sitting together for two years. We still haven\'t said our names.']],
      post8: 'His name is Neil. I asked. It took two years and one park. Hi, Neil.' });
    worker(m, 'lumen_comm2', 14.5, 9, { name: 'Neil', look: LOOK.worker4, dir: 'up',
      lines: [['(He nods at you. He is eating a sandwich with great concentration. He nods again, to show it is a different nod.)']],
      post8: 'I told him my name. It felt like jumping into a lake. Hi. I\'m Neil.' });
    if (has('counter')) m.prop('counter', 14, 5, { w: 2, dx: -8, solid: false, top: '#d8d8e0', color: '#7a7a92' });
    m.solid(14, 5, 2, 1);
    P(m, 'tv', 15, 5, { solid: false, dy: -8 });
    m.check(14, 5, function* (g) {
      yield g.say(null, ['The microwaves. A sign: "NO FISH." Under it: "NO POPCORN." Under that: "NO SOUP OVER 3 MIN." Under that: "NO."',
        'One microwave is running with nothing in it. It has been for a while. Nobody wants to be the one to open it.']);
    }, { w: 2 });
    worker(m, 'lumen_micro', 16, 6, { name: 'Coordinator', look: LOOK.worker2, dir: 'left', wander: 1,
      lines: [['Waiting for the microwave. It\'s been running empty for twenty minutes. Facilities says it\'s "warming up the room for Q4."', 'I have a frozen burrito. It has been here longer than the temp.']],
      post8: 'Somebody finally opened the microwave. It was empty. We all clapped. Big day for Floor 7.' });
    plant(m, 9, 7); plant(m, 16, 9);

    // ---- lounge (wood floor): ping-pong, nap pod, Carol's cake, kombucha, Fun Committee
    m.rect(T.WOOD, 9, 12, 11, 9);
    PA(m, ['noticeboard'], 10, 12, {});
    m.solid(10, 12, 1, 1);
    m.check(10, 12, function* (g) {
      yield g.say(null, ['FUN COMMITTEE corkboard. Upcoming: "Hawaiian Shirt Friday (Mandatory)." "Bring Your Dog To Work Day (Cancelled — see: The Incident)." "Trust Fall Tuesday."',
        'A flyer for the Bellwether Day Parade, with "WE ARE NOT ALLOWED TO GO (groundbreaking)" written across it in sad pencil.']);
    });
    if (P(m, 'lumen_banner', 13, 12, {})) {
      m.solid(13, 12, 1, 1);
      m.check(13, 12, function* (g) {
        yield g.say(null, post8(g.state) ? 'The SYNERGY banner has been turned around. On the back, in paint marker: "GONE TO THE PARK. BACK NEVER (KIDDING) (MOSTLY)."'
          : 'A SYNERGY banner with a smiley face. Four committees approved the smile. Each one made it a little smaller. It is now legally a "neutral expression."');
      });
    }
    table2(m, 12, 15, { color: '#3a8a5a', mug: false });
    table2(m, 14, 15, { color: '#3a8a5a', mug: false });
    m.check(12, 15, function* (g) {
      yield g.say(null, ['A ping-pong table. A plaque: "CULTURE INVESTMENT, 2016." Taped beside it, a tournament sign-up sheet. Everyone on the floor has signed it. Nobody has gone first.',
        'The ball is still in its original packaging.']);
      if (g.state.party.includes('pip')) yield g.say('Pip', 'I could play ping-pong. I\'d have to be the ball. I\'ve thought about it a lot. I\'d be a great ball.');
    }, { w: 4 });
    worker(m, 'lumen_pingpong', 16.5, 15, { name: 'Dana', look: LOOK.worker3, dir: 'left',
      lines: [['I\'m playing ping-pong against myself. I\'m up 21 to 21. I\'m also down 21 to 21.', 'I put it in my self-review. "Exceeds expectations. Also meets them. Also fails to."']],
      post8: 'Somebody finally played me. Todd. He\'s terrible. He apologizes after every point, including the ones he wins. We\'re on game forty.' });
    couch(m, 10, 19, { color: '#5a8ac8' });
    PA(m, ['bed'], 12, 19, { color: '#c8d8e8', wood: '#d8dce8' });
    m.solid(12, 19, 1, 1);
    m.check(12, 19, function* (g) {
      yield g.say(null, 'A NAP POD. "Sleep is a growth lever." Inside: a pillow, a fan, and a sticky note with a stopwatch drawn on it. 20 minutes max. Shelly has not taken a twenty-minute nap since 1974. It did not count.');
    });
    PA(m, ['sofa'], 17, 19, { dx: 8, color: '#e8a040' });
    m.solid(17, 19, 2, 1);
    m.check(17, 19, function* (g) { yield g.say(null, 'Two beanbags, fused together by years of synergy. Sitting in them is easy. Leaving them is a two-person job.'); }, { w: 2 });
    table2(m, 17, 17, { cloth: '#f0f0f0' });
    m.check(17, 17, function* (g) {
      const s = g.state;
      if (!s.flag('lumen.cake')) {
        s.set('lumen.cake');
        yield g.say(null, ['A half-eaten sheet cake. The frosting says "HAPPY BIRTHDAY CA" — the rest has been eaten by people who have never met Carol.',
          'A card next to it has forty signatures. Twenty say "Happy birthday!!" One says "Who is Carol?" One says "I\'m Carol, this isn\'t my birthday."']);
        yield g.give('lumen_sheetcake', 2);
      } else yield g.say(null, '"HAPPY BIRTHDAY C" — someone has had another slice. The cake grows smaller. Carol remains a mystery.');
    }, { w: 2 });
    PA(m, ['fridge'], 19, 13, { color: '#c8b090' });
    m.solid(19, 13, 1, 1);
    m.check(19, 13, function* (g) {
      yield g.say(null, 'The kombucha keg. Labeled "JORY\'S BATCH #44 — DO NOT TOUCH (ok you can touch)." It burbles to itself like it\'s thinking.');
    });
    worker(m, 'lumen_jory', 18, 15, { name: 'Jory', look: LOOK.nikhil, dir: 'left', wander: 1,
      lines: ['Jory. I brew the office kombucha. It\'s not my job. My job is "Data." But the kombucha needs me more.',
        'Batch forty-four is alive. Like, alive. It has preferences. It doesn\'t like Todd.'],
      post8: 'I took my SCOBY to the park. I set it free in the pond. Is that bad? The ducks seemed into it.',
      extra: function* (g) { if (!post8(g.state) && g.state.party.includes('spike')) yield g.say('Spike', 'A beverage with opinions. I was a beverage with opinions once. ...Leave Todd alone. Todd is trying.'); } });
    worker(m, 'lumen_ukulele', 14, 19, { name: 'Culture Committee', look: LOOK.worker2, dir: 'up',
      talk: function* (g) {
        const s = g.state;
        if (post8(s)) return yield g.say('Culture Committee', 'The Culture Committee has two members now. A pigeon joined. He can\'t play the ukulele. He sits on it. It\'s the best our sound has ever been.');
        yield g.say('Culture Committee', ['I am the Culture Committee. All of it. I have a ukulele.',
          s.flag('ch5.done') ? 'A pigeon has been leaving me pamphlets. Strong arguments. Great penmanship, for a bird.' : 'Would you like to hear our company song? It\'s two chords. I\'m still looking for the third.']);
      } });
    plant(m, 9, 11); // (20,11) is the Town Hall doorway: keep it clear
    plant(m, 9, 20);

    // ---- HR (bottom right)
    panel(m, 21, 15, 2, { color: '#b8a0c8' }); panel(m, 24, 15, 3, { color: '#b8a0c8' });
    pcol(m, 21, 16, 5, '#b8a0c8');
    rug(m, 22, 16, 5, 5, '#8a6aa8');
    m.check(21, 15, function* (g) { yield g.say(null, 'A sign: "HR — please knock softly." Below it, smaller: "We hear everything. Everything."'); }, { w: 2 });
    PA(m, ['bookshelf'], 22, 16, {});
    m.solid(22, 16, 1, 1);
    m.check(22, 16, function* (g) { yield g.say(null, 'HR\'s bookshelf: twelve binders labeled POLICY and one labeled "POLICY (FUN)." The fun one is the thickest. It is all waivers.'); });
    cabinets(m, 26, 16, 1);
    m.check(26, 16, function* (g) {
      yield g.say(null, ['A filing cabinet labeled FORMS. Inside: Form 27B/6, Form 27B/7 ("Re: 27B/6"), and a form for requesting more forms.',
        'And, at the back: an empty folder labeled "CONCERNS (ROUTED TO COMPLIANCE)."']);
    });
    if (!PA(m, ['desk'], 24, 18, { dx: 8, solid: false })) m.rect(T.WOOD, 24, 18, 2, 1);
    m.solid(24, 18, 2, 1);
    PA(m, ['chair'], 23, 19, { color: '#8a6aa8', solid: false });
    plant(m, 22, 20);
    m.npc('lumen_janet', 24.5, 17, { look: LOOK.janet, dir: 'down', talk: janetTalk });
    m.check(24, 18, janetTalk, { w: 2 });
    worker(m, 'lumen_hr_wait', 26, 20, { name: 'Employee', look: LOOK.worker1, dir: 'up',
      lines: [['I\'m here to file a complaint about the complaint process. Janet says there\'s a form. The form is for complaining about forms. We\'re getting close.']],
      post8: 'I withdrew my complaint. I don\'t remember what it was about. I think I was just sad. I\'m less sad. Is there a form for that? Janet says she\'s working on it.' });

    // ---- Town Hall (top right): stage, screen, rows of chairs. Doorway at x20-21 on row 11.
    pcol(m, 17, 3, 8, '#c6ccda');
    panel(m, 17, 11, 3); panel(m, 22, 11, 5);
    m.rect(T.CARPET, 18, 3, 9, 8);
    m.rect(T.WOOD, 18, 3, 9, 2);
    PA(m, ['tv'], 22, 3, {});
    PA(m, ['tv'], 24, 3, {});
    m.solid(22, 3, 3, 1);
    m.check(22, 3, function* (g) {
      const s = g.state;
      yield g.say(null, post7(s)
        ? 'The projector still shows the last slide: "Q&A." Someone has added, in marker on the wall beneath it: "A: no."'
        : s.flag('lumen.allhands')
          ? 'The screen shows "ROOT REMEDIATION — PHASE 2." A small cartoon shovel gives a thumbs-up. Someone in Marketing gave it a face. The face is sweating.'
          : ['The screen reads: "Q3 ALL-HANDS — Finishing What Nature Started." A countdown clock reads 00:00. It has read 00:00 for a while.',
            'Next slide preview: "Q4 OKRs: increase vibes 40%."']);
    }, { w: 3 });
    P(m, 'city_clock', 20, 2, { solid: false });
    m.check(20, 2, function* (g) {
      yield g.say(null, 'The Town Hall clock. It has a second, smaller face underneath labeled "ALL-HANDS TIME," which runs at about a third of the speed.');
    });
    PA(m, ['bookshelf'], 19, 4, { color: '#7a5a3a' });
    m.solid(19, 4, 1, 1);
    m.check(19, 4, function* (g) { yield g.say(null, 'A lectern\'s worth of printed agendas. Every one has "Item 3: Q&A" — and under it, pre-printed: "(no questions)."'); });
    for (const y of [6, 8]) for (const x of [18, 19, 20, 24, 25, 26]) PA(m, ['chair'], x, y, { solid: false, color: '#4a5a8a' });
    m.solid(18, 6, 3, 1); m.solid(24, 6, 3, 1); m.solid(18, 8, 3, 1); m.solid(24, 8, 3, 1);
    // seated attendees (they stay; nobody told them they could leave)
    const seats = [
      [18, 6, 'worker1', 'Analyst', ['I\'m here for the pastries. Pastry consumption is an engagement KPI. We\'re down 12% in croissants this quarter.', 'I\'ve had four. I\'m doing my part. For the team.']],
      [20, 6, 'worker4', 'Associate', ['I prepare a question for Q&A every quarter. Six years. Never asked one.', 'This quarter\'s: "Is the parking garage haunted?" It is. I just want it in the minutes.']],
      [25, 6, 'worker3', 'Coordinator', ['I\'m live-posting the All-Hands to the company intranet. Four followers. Three are bots. One is my manager, who is mostly a bot.']],
      [19, 8, 'worker2', 'Specialist', ['I\'m the one who starts the clapping. It\'s in my job description: "Initiates applause."', 'Too early is a disaster. Too late is a different disaster. I have trained my whole life for this.']],
      [24, 8, 'desmond', 'Director', ['Directors sit in the back row so we can leave early "for a call." There is no call.', 'I go sit in the stairwell. It\'s lovely in the stairwell. Nobody\'s aligned in there.']],
    ];
    for (const [x, y, lk, title, pre] of seats) {
      m.npc('lumen_seat_' + x + '_' + y, x, y, {
        look: LOOK[lk], dir: 'up', talk: function* (g) {
          const s = g.state;
          if (post8(s)) return yield g.say(title, 'Someone finally told us we could leave. It was a duck. Through the window. She was very clear about it.');
          if (s.flag('lumen.allhands')) return yield g.say(title, g.random([
            ['The meeting ended forty minutes ago. Nobody has told us we can leave.', 'I\'ve missed two other meetings because I\'m in this one. It\'s fine. They\'re also about this one.'],
            ['Dale said "take it offline." I took it offline. It\'s in my car. I don\'t know what to do with it.'],
            ['Did the turtle ask a question? I\'ve never seen anyone ask a question. I didn\'t know we could.'],
          ]));
          yield g.say(title, pre);
        },
      });
    }
    m.npc('lumen_cardboard_todd', 26, 8, { look: LOOK.todd, dir: 'up', talk: function* (g) {
      yield g.say(null, post8(g.state) ? 'Cardboard Todd\'s seat is empty. A note on the chair: "Gone to the garden. — T (cardboard)." In real Todd\'s handwriting.'
        : 'Cardboard Todd, back row. He has never missed an All-Hands. He has never asked a question. He is up for promotion.');
    }, when: s => !post8(s) });
    m.npc('lumen_dale_ah', 22, 5, { look: LOOK.dale, dir: 'down', when: s => !s.flag('lumen.allhands'),
      talk: function* (g) { yield g.say('Dale', 'The All-Hands will begin when all hands are present. I am counting hands. You are... affecting my count.'); } });
    m.present(26, 4, 'lumen_lanyard', 'lumen.present.lanyard');

    // ---- Skyler & Mandatory Fun beside the Town Hall door
    m.npc('lumen_skyler', 19, 13, { look: LOOK.skyler, dir: 'right', when: s => !s.flag('lumen.fun'), talk: skylerFun });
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
    // the doorway: blocked until Mandatory Fun is done
    m.trigger(20, 11, 2, 2, function* (g) {
      if (!g.flag('lumen.orientation')) {
        yield g.say(null, 'A sign on the Town Hall door: "ALL-HANDS IN PROGRESS SOON. ALL HANDS ONLY." Maybe find out where you\'re supposed to be first. (Orientation is on Floor 4.)');
        yield g.walk('player', [[20, 14]]);
        return;
      }
      yield g.say('Skyler', 'WAIT! Whoa whoa whoa. Nobody enters the All-Hands without completing Mandatory Fun! It\'s in the handbook! Page one! The handbook is one page!');
      yield g.walk('player', [[20, 14]]);
      yield* skylerFun(g);
    }, { when: s => !s.flag('lumen.fun') });
    // the All-Hands itself, as soon as you step inside
    m.trigger(18, 9, 9, 2, allHands, { once: 'lumen.allhands', when: s => s.flag('lumen.fun') && s.flag('ch7.started') });

    // ---- enemies: the wellness floor is tame-ish
    m.enemy('synergy', 11, 13, { encounter: 'lumen_alignment', wander: 2 });
    m.spawns([{ x: 9, y: 11, w: 8, h: 2 }, { x: 4, y: 8, w: 2, h: 10 }], [['synergy', 2], ['poster', 2], ['intern', 2], ['manager', 1]], 2);
    m.present(1, 8, 'lumen_catering', 'lumen.present.catering');
  },
});

// ---------------------------------------------------------------- chef
function* chefTalk(g) {
  const s = g.state;
  if (post8(s)) yield g.say('Chef Ines', 'New menu! Everything\'s from the community garden. The garden doesn\'t exist yet. So today it\'s just a radish. It\'s a great radish.');
  else yield g.say('Chef Ines', g.random([
    ['Nourish™! I used to have a restaurant. It had a name. Now it has a ™.'],
    ['Corporate says the food has to "tell a story." The grain bowl\'s story is: it\'s a bowl. Of grain. Spoiler.'],
    ['Late lunch? Good. The early people take all the dressing. There\'s a guy on 4 with a whole drawer of ranch.'],
  ]));
  yield g.shop('lumen_cafeteria');
}

// ---------------------------------------------------------------- HR
function* janetTalk(g) {
  const s = g.state;
  if (post8(s)) return yield g.say('Janet', ['I\'ve opened a new file. "Things That Went Right."', 'It\'s very thin. I\'m so proud of it. I take it out and look at it.']);
  if (post7(s)) return yield g.say('Janet', ['Mr. Lumen came by before he left. He asked if there was a form for "changing your mind."',
    'There isn\'t. I\'ve worked here nineteen years. I\'m drafting one now. It\'s mostly blank space.']);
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
  if (s.flag('lumen.fun')) return;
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
  if (s.party.includes('hazel')) {
    yield g.say('Hazel', 'Hazel. Fun fact: I have buried four hundred and twelve acorns this year and I remember where every one is. Their names are—');
    yield g.say('Skyler', 'Let\'s keep it moving!');
  }
  if (s.party.includes('spike')) yield g.say('Spike', 'Spike. Three-time Best In Show. Fun fact: I was robbed of a fourth.');
  if (s.party.includes('pip')) yield g.say('Pip', 'Pip. Fun fact: I own a business. Fun fact two: I own a second business. That one\'s mostly in the first business.');
  if (her(s)) yield g.say('Quack', 'Quack. Fun fact: I... I can fly. I don\'t like to. Lately.');
  yield g.say('Skyler', 'Wow. What a team. I\'m tearing up. I\'m allowed to, it\'s the wellness floor.');
  // 3. Trust fall
  yield g.say('Skyler', 'Activity three: TRUST FALL! Turtle! Fall backwards, and trust that your team will catch you!');
  const c = yield g.ask('Fall backwards?', ['Fall.', 'Fall, but slowly.']);
  yield g.say(null, c === 0
    ? 'Shelly falls backwards. Nobody catches her. She lands on her shell, which is what it\'s for. She spins gently for a while.'
    : 'Shelly falls backwards over the course of nine seconds. Everyone has time to get into position. Hazel catches her and immediately regrets it.');
  yield g.say('Shelly', '...That was fine. I trust the floor.');
  yield g.say('Skyler', ['TEAM! That\'s MANDATORY FUN COMPLETE! You are now cleared for the All-Hands!',
    'Go on in. Sit anywhere. Dale\'s presenting. Dale is... intense. Not fun intense. Spreadsheet intense.']);
  s.set('lumen.fun');
  g.refresh();
  yield g.objective('Go into the Town Hall for the All-Hands meeting.');
}

// ---------------------------------------------------------------- All-Hands
function* allHands(g) {
  const s = g.state;
  yield g.walk('player', [[21, 9], [21, 7]]);
  yield g.face('player', 'up');
  yield g.say(null, 'The lights dim. A screen glows. Someone in the back coughs in a way that sounds like a question.');
  yield g.say('Dale', ['Good afternoon. I am Dale. Vice President of Compliance. Please silence your phones. Please silence your thoughts.',
    'Agenda. Item one: the groundbreaking for Bellwether Heights is tomorrow at 9 a.m., to coincide with the Bellwether Day Parade.',
    'There will be a marching band. The marching band has signed a waiver.']);
  yield g.say('Dale', ['Item two: Phase 2. "Root Remediation." Our survey drill has located a legacy root obstruction beneath the site.',
    'Tomorrow, we remove it. Completely. A clean foundation. A finished park. No more cracked fountains. No more surprises.']);
  yield g.emote('player', '!');
  if (her(s)) yield g.say('Quack', '(whispering) That\'s... that\'s the Heartroot. They\'re going to pull out the Heartroot.');
  if (s.party.includes('hazel')) yield g.say('Hazel', '(whispering) Every tree. Every hedge. Every acorn I ever buried is plugged into that thing.');
  yield g.say('Dale', 'A brief message from our founder.');
  yield g.flash('#cfe0ff');
  yield g.say('Victor (on screen)', ['Thirty years ago I promised this city a park it would never have to worry about.',
    'Every fountain I built down there, something underneath cracked it. Every path heaved. Every year.',
    'Tomorrow we finish what we started. I\'m sorry it took so long.']);
  yield g.say(null, 'The screen goes dark. Nobody claps. Then everybody claps, in case somebody else was about to.');
  yield g.say('Dale', 'Item three: Q&A. There are no questions. Thank you.');
  const q = yield g.ask('Raise a foot?', ['Ask a question.', 'Stay quiet.']);
  if (q === 0) {
    yield g.say('Shelly', ['Excuse me.', '...', 'Does the park want to be finished?']);
    yield g.say(null, 'Silence. Forty employees turn around in their chairs at the same time, very slowly, like sunflowers.');
    yield g.say('Dale', ['That is... not a question for this forum. Please take it offline.', 'Please take it very far offline.']);
  } else {
    yield g.say(null, 'Shelly stays quiet. But the Rootphone in Shelly\'s bag picks that exact moment to crackle, loudly, across the whole Town Hall:');
    yield g.say('Rootphone', '"ow. stop. please."');
    yield g.say('Dale', 'Whose phone is that. Phones were to be silenced. I said that. It was item zero.');
  }
  yield g.emote('lumen_dale_ah', '!');
  yield g.say('Dale', ['...Wait.', 'Is that a duck? Is that a hamster? Is that a TURTLE? Why does that badge have an elbow on it?',
    'This is a COMPLIANCE matter. I am noting your names. I am noting your elbow. You will be hearing from Compliance. I am Compliance.']);
  yield g.say('Dale', 'This All-Hands is adjourned. Do not leave.');
  yield g.walk('lumen_dale_ah', [[22, 10], [21, 10], [21, 13], [14, 13]]);
  g.npc('lumen_dale_ah')?.hide();
  g.sfx('door');
  s.set('lumen.allhands');
  if (s.party.includes('spike')) yield g.say('Spike', 'Hear that? The elevator went up. Nobody storms out of a meeting going UP unless they have an office up there.');
  if (s.party.includes('pip')) yield g.say('Pip', 'Every business has one person who actually does everything. In mine, it\'s me. Who is it here?');
  yield g.say('Specialist', '(whispering) ...Kendall. Ask Kendall. Floor 4, by the printers. She\'s an intern. She does everything.');
  yield g.objective('Find Kendall the intern by the printers on Floor 4.');
}
