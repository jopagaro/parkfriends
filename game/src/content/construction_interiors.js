// Lumen Site 1 interiors: orientation trailer, Rex's site office, Warehouse B, scaffold/crane.
import { defineMap } from '../world/map.js';
import { T } from '../art/terrain.js';
import { P, hasProp, room, line, stage, LOOK, siteFoes } from './construction_kit.js';

// ================================================================== orientation trailer
function* orientation(g) {
  const S = 'Bernie (Safety)', L = 'Lumen Larry (on TV)';
  yield g.say(S, ['Welcome, welcome! Bernadette Okafor, Site Safety. Call me Bernie. Everybody calls me Bernie. The signs say B.O. That\'s to save space. Please don\'t make it a thing. Dennis made it a thing.',
    'Please, take a seat. Any seat. Not that one. That one\'s Dennis\'s.']);
  yield g.say('Dennis', 'It\'s fine. I\'ve been here a while.');
  yield g.say(S, 'Lights!');
  yield g.fade('out', 0.4);
  yield g.say(null, ['The lights go down. The TV hums to life.', 'A cartoon gecko in a hard hat gives a thumbs up. The thumbs up is slightly out of sync with everything.']);
  yield g.fade('in', 0.4);
  yield g.say(L, ['Hi there, Team Member! I\'m Lumen Larry, the Safety Gecko!',
    'At Lumen Development, safety is our number one priority!', 'Our number two priority is Synergy! Our number three priority is also safety, but more expensively!']);
  const a = yield g.ask(L, 'Question one! When you see a hole, you should:', ['Look in it', 'Avoid it', 'Tell my supervisor']);
  yield g.say(L, ['WRONG! Never look into a hole! The hole looks back! That\'s not a metaphor! Larry has seen things!',
    'Correct! Avoid it! Unless your job is the hole! Then: put a cone near it and think about your choices!',
    'Correct! Your supervisor will then look into the hole. That\'s called Delegation!'][a]);
  yield g.say(L, ['Chapter Two: Lifting!', 'Always lift with your legs, not your back! If you do not have legs, lift with your feelings!']);
  yield g.say('Shelly', 'I have legs. They are short. They are very sure.');
  yield* line(g, 'spike', 'I lift with my feelings exclusively. It\'s why I\'m exhausted.');
  yield g.say(L, ['Chapter Three: The Ground!', 'The ground is your friend! The ground does not move! The ground does not have opinions!']);
  yield g.shake(0.6, 1);
  yield g.say(null, 'The floor of the trailer hums. Very faintly. It sounds like it disagrees.');
  yield* line(g, 'pip', 'It\'s doing the thing. The ground. It\'s doing the thing during the video about the ground.');
  yield g.say('Dennis', 'It does that every time this part comes on. Forty-one times now. I\'ve started to take its side.');
  const b = yield g.ask(L, 'Question two! What is the most important piece of safety equipment?', ['A hard hat', 'Common sense', 'A friend']);
  if (b === 0) yield g.say(L, 'Correct! Hard hats! Available in one size!');
  else if (b === 1) yield g.say(L, 'Lumen Development does not provide that. Next question!');
  else {
    yield g.say(L, ['...', '......', 'Larry has never been asked that.']);
    yield g.say(null, 'Larry freezes mid-thumbs-up. The video holds on his face for a long, long moment.');
    yield g.say(L, 'Larry will think about that one for a while. Next question!');
  }
  const c = yield g.ask(L, 'Final question! If you hear the ground talking, you should:', ['Listen to it', 'Keep working', 'Tell Larry']);
  if (c === 0) {
    yield g.say(L, ['ERROR. ERROR. That answer is not on Larry\'s card.', '...But Larry wrote it down. In pen.']);
    yield* line(g, 'hazel', 'It is NOT a hard question. Why is that the wrong answer. Why does a gecko have a card.');
  } else if (c === 1) yield g.say(L, 'Correct! Productivity!');
  else yield g.say(L, 'Larry does not want to hear about it! Larry has enough going on!');
  yield g.say(L, ['That\'s it! You are now SAFETY CERTIFIED for the rest of today, or until something happens, whichever comes first!',
    'Larry loves you! Larry is legally required to say that!']);
  yield g.say(null, 'The video ends. Then it starts again from the beginning. Dennis settles in.');
  yield g.say(S, ['Wonderful! Wonderful. Everybody passes.', 'Dennis, you pass too.']);
  yield g.say('Dennis', 'Really?');
  yield g.say(S, 'No.');
  g.set('ch6.oriented');
  yield g.say(S, ['Now. Hats. Nobody goes past Phil without a hat. It\'s not a rule. It\'s a sign. A sign is stronger than a rule, because a sign is a rule that someone cared enough to paint.']);
  const nHats = Math.max(1, g.state.party.length);
  g.give('construction_hardhat', nHats, { silent: true });
  yield g.say(null, `Bernie hands out ${nHats} hard hats from the shelf, one for everybody. ("Site Hard Hat" — equip it as a charm.)`);
  yield g.say(S, 'Write your name inside the band, in case you lose it. The hat. In case you lose the hat.');
  yield* line(g, 'pip', 'I can\'t see. Everything is yellow. Is this what being safe is like? It\'s very dark and very safe.');
  yield* line(g, 'spike', 'Somebody punched holes in mine for the quills. Someone thought ahead. I\'m... I\'m touched. Nobody touch me.');
  yield* line(g, 'hazel', 'Mine has room for Steven. Steven, you\'re wearing a hard hat now. You\'re a professional.');
  yield g.say(S, ['You can wear them from the menu. Technically the sign only says WEAR, not WHERE, but I\'d go with "on the head."',
    'Oh! And: if you read every sign on this site — every single one — come find me in the yard. There\'s a prize.', 'The prize is a vest. The vest is also a sign, if you think about it. Everything is, a little.']);
  g.set('ch6.hardhats');
  yield g.objective('Hard hats on! Find Foreman Rex in the site office trailer (southeast corner of the site).');
}

function* bernieIn(g) {
  if (!g.flag('ch6.permitShown') && !g.flag('ch6.hardhats')) {
    yield g.say('Bernie (Safety)', ['Orientation is for checked-in persons only. Please see the gate booth outside.', 'There\'s a sign about it. There\'s also a sign about the sign.']);
    return;
  }
  yield* orientation(g);
}

function* dennis(g) {
  const st = stage(g);
  if (st <= 1) yield g.say('Dennis', ['Forty-one times. I\'ve watched it forty-one times. Every time, the quiz, I answer C.', 'It\'s never C. But one day it\'s going to be C, and I\'m going to be here.']);
  else if (st <= 3) yield g.say('Dennis', ['You passed on your first try? ...Good for you. Really. I mean it. I mean it in a sad way, but I mean it.']);
  else if (st <= 5) yield g.say('Dennis', 'Bernie says with the Wildlife Delay I can stop watching. I don\'t know how to stop watching. Larry\'s all I have now.');
  else yield g.say('Dennis', ['I PASSED. Forty-sixth try. I answered "A friend."', 'Larry stopped for a really long time and then he said "correct." I think he\'d been waiting for someone to say it.']);
}

function* mo(g) {
  const st = stage(g);
  if (st <= 3) yield g.say('Mo (New Hire)', ['First day. Bernie says the video changes your life. Dennis says it changed his forty-one times.', 'I\'m sitting next to Dennis so I can learn from his experience. He has so much of it. All of it is this video.']);
  else yield g.say('Mo (New Hire)', 'My first week and there\'s been a talking floor, a duck, and a paid delay. Dennis says this is normal. Dennis has never seen anything else.');
}

defineMap('construction_orientation', {
  name: 'Orientation Trailer', w: 16, h: 11, music: 'interior', ground: T.CARPET,
  build(m) {
    room(m, 16, 11, T.CARPET, { exitX: 8, wall: '#e6e8ee' });
    m.rect(T.TILE, 7, 9, 3, 1);
    P(m, ['window'], 4, 2); P(m, ['window'], 12, 2, { curtain: '#5a8ad0' });
    P(m, ['tv'], 8, 3);
    m.check(8, 3, function* (g) {
      if (g.flag('ch6.oriented')) yield g.say(null, ['On the TV, Lumen Larry is explaining lifting again. "If you do not have legs, lift with your feelings!"', 'You realize you have started mouthing along.']);
      else yield g.say(null, ['The TV is paused on a cartoon gecko giving a thumbs up.', 'Somebody has put a sticky note over his face. It says "not now, Larry."']);
    });
    P(m, ['watercooler'], 1, 3);
    P(m, ['shelf'], 2, 3, { w: 2, color: '#d8d0c0' , dx: -8 });
    m.check(2, 3, function* (g) { yield g.say(null, 'A shelf of hard hats, stacked like bowls. A label: ONE SIZE FITS ALL. Someone has added "(BELIEVE IN YOURSELF)."'); }, { w: 2 });
    P(m, ['vending'], 14, 3, { color: '#3a7ae0' });
    m.check(14, 3, function* (g) { yield g.say('SNAX-O-MATIC', 'HELLO. I AM A VENDING MACHINE. I AM NOT A NOTARY. WHY DOES EVERYONE ASK. WHAT HAPPENED DOWNTOWN.'); yield g.shop('construction_vending'); });
    P(m, ['plant'], 13, 3);
    P(m, ['rug'], 7, 4, { w: 3, h: 4, color: '#3a6ab8', dx: -8, dy: -16 });
    for (const x of [3, 4, 11, 12, 13]) P(m, ['chair'], x, 6, { color: '#5a6a8a' });
    for (const x of [3, 4, 11, 12, 13]) P(m, ['chair'], x, 8, { color: '#5a6a8a' });
    P(m, ['plant'], 1, 9); P(m, ['plant'], 14, 9);
    P(m, ['bin', 'trashcan'], 14, 7);
    m.check(6, 2, function* (g) { yield g.say(null, 'A poster: LUMEN LARRY SAYS "SAFETY ISN\'T AN ACCIDENT!" Below, smaller: "ACCIDENTS ARE ACCIDENTS. LARRY WANTS TO BE CLEAR."'); });
    m.check(10, 2, function* (g) { yield g.say(null, 'A framed certificate: "BERNADETTE OKAFOR — 22 YEARS — ZERO INCIDENTS." Under it, a much smaller frame: "ONE (1) INCIDENT. IT WAS A GOOSE. IT WAS NOT HER FAULT." Added in pen: "(THE GOOSE HAS SINCE BEEN CROWNED.)"'); });
    m.npc('bernie_in', 10, 4, { look: LOOK.bernie, dir: 'down', talk: bernieIn, when: s => !s.flag('ch6.hardhats') });
    m.npc('dennis', 5, 6, { look: LOOK.dennis, dir: 'up', talk: dennis });
    m.npc('mo', 5, 8, { look: { ...LOOK.dennis, skin: 'c', hair: '#1a1a1a', hatColor: '#f4f4f4', shirt: '#c86a3a' }, dir: 'up', talk: mo });
    m.spawn('entrance', 8, 9, 'up');
    m.warp(8, 10, 1, 1, 'construction', 'fromOrientation');
    m.start(8, 9, 'up');
  },
});

// ================================================================== Rex's site office
function* rex(g) {
  const st = stage(g), S = 'Foreman Rex';
  if (st <= 1) { yield g.say(S, 'Who let you in here? No hat. No orientation. Out. OUT. Go see Bernie. Everybody goes to see Bernie eventually.'); return; }
  if (st === 2) {
    yield g.say(S, ['...', 'Who are you. You\'re not on the schedule.']);
    yield g.say(S, ['Everything not on the schedule is a delay. I\'ve had eleven delays this week.',
      'A pigeon. A permit. A drill bit that glows. A floor that hums. A duck in my warehouse that screams every time we start the old crane.']);
    yield g.say('Shelly', '...A duck.');
    yield g.say(S, ['Thirty-one hours. I\'m on my third shift of overtime.', 'I\'ve had nine coffees and one feeling, and the feeling was about the coffees.']);
    yield* line(g, 'hazel', 'We\'re looking for our friend! A duck! White, blue on the wingtips, scared of — of most things, honestly, but brave about it —');
    yield g.say('Shelly', 'And the ground is hurting, Mr. Rex. Something under it.');
    yield g.say(S, ['...', 'I\'ve been building this park for 30 years. You\'re not going to tell me what\'s under it.']);
    yield g.say(S, ['NO. No ducks. No delays. The groundbreaking is on schedule, and the schedule is ON SCHEDULE.',
      'You want in my warehouse, you go through me.', 'And I\'m — (he yawns enormously) — I\'m VERY awake.']);
    const r = yield g.battle('rex');
    if (r !== 'win') return;
    yield g.say(null, 'Rex sits down on the edge of his cot. Slowly. Like a building being lowered by a crane.');
    yield g.say(S, ['...Okay. I\'m so tired, little turtle.',
      'You know what this corner was, before Lumen? A park. Before that, a forest. Before that...',
      '...something older. Thirty years I\'ve had my hands in this dirt. Stand still long enough and you can feel it. Something old, holding its breath.']);
    yield g.say(S, ['Tuesday night, in the ranger station, I shook on it. Mayor Johnson. Chief Thorne. Me.',
      'Thorne closes the park "for safety." Johnson rezones it. I dig it out. Overtime till I retire. A pension that doesn\'t vanish.',
      'And I was scared. Of them. Of what\'s down there. Of being sixty with nothing. So I never asked what was under it. I just dug.']);
    yield g.say(null, ['Rex unclips the clipboard from his belt and holds it out. Three lines, in three handwritings:', 'CLOSE IT. — Thorne\nREZONE IT. — Johnson\nDIG IT. — Rex']);
    yield g.give('construction_rexclipboard');
    g.set('conspiracy.clipboard');
    yield* line(g, 'pip', ['THAT\'S THEM. That\'s the handshake! I was IN the vending machine! I SNEEZED!', 'This is the most important sneeze of my life.']);
    yield g.say(S, ['Take it. I\'m done digging.', 'The duck\'s in Warehouse B, behind the old crane. Since Tuesday. Won\'t let anybody near. She\'s got something with her. It glows.',
      'Warehouse B isn\'t even mine. I rent it to Korvac. The chip people. Vans bring drums in at two in the morning, and they run the big tumbler till dawn. Only the free bags. Never the ones in the shops.',
      'Never ate one. Union rule: never eat anything that\'s free and has a slogan. I stopped asking what\'s in the drums.']);
    yield g.give('construction_warehousekey');
    yield g.say(S, ['Be gentle. She\'s had a week.', 'I\'m gonna sit here. Just for a minute. Don\'t tell Pam.']);
    yield g.say('Pam (Scheduling)', 'I can hear you.');
    g.set('ch6.rexBeaten');
    yield g.objective('Find Quack in Warehouse B (south-center of the site).');
    return;
  }
  const lines = {
    3: ['Warehouse B. Behind the old crane. Go.', '...Be gentle with her.'],
    4: ['Biggest Wildlife Delay in Lumen history. Chief Thorne has called nine times. The Mayor\'s called twice.', 'I haven\'t picked up. Thirty years, I\'ve never not picked up. I have never felt so rested, and I haven\'t even slept yet.'],
    5: ['Corporate overrode my Wildlife Delay at dawn. Lowered the big excavator down the shaft. I chained it. They cut the chain.', 'Victor\'s already down there. Came in some private way, straight from the tower. He\'s driving it himself. I\'m a foreman. He\'s a whole corporation.', 'Go get him, little turtle. And... bring him back up. He used to be all right.'],
    6: 'Community service. I\'m out in the garden most days. I just came back for my mug.',
    7: 'Community service. I\'m out in the garden most days. I just came back for my mug.',
  };
  yield g.say(S, lines[st]);
}

function* pam(g) {
  const st = stage(g), S = 'Pam (Scheduling)';
  const lines = {
    1: 'He\'s not taking visitors. He\'s not taking anything. He took a nap standing up an hour ago and it went badly for the filing cabinet.',
    2: ['Rex is on his third shift of overtime. Technically fourth.', 'I stopped counting at three, because counting is also overtime, and I\'m salaried.'],
    3: 'He\'s resting. First time in four days. I\'m guarding the door. Gently. With a stapler.',
    4: 'I put "WILDLIFE DELAY" on the schedule in red marker. Then I put it on every day for the rest of the month. Nobody has stopped me. I\'m mad with power. Mildly. With a marker.',
    5: 'Mr. Lumen didn\'t make an appointment. Everybody makes an appointment. I would have made one for him. I would have given him a good slot.',
    6: ['Rex\'s community service is four hours a day in the garden. He shows up at six and stays till dark.', 'Officer Grumble says that\'s not how a sentence works. Rex says it\'s how a garden works.'],
    7: 'The parade was scheduled for ten o\'clock exactly. Officer Grumble arrested Rex at ten-fifty-one. I checked both off. I\'ve never seen Rex look so relieved.',
  };
  yield g.say(S, lines[st || 1]);
}

defineMap('construction_trailer', {
  name: 'Site Office', w: 16, h: 11, music: 'interior', ground: T.TILE,
  build(m) {
    room(m, 16, 11, T.TILE, { exitX: 8, wall: '#cfd4de' });
    m.rect(T.CARPET, 4, 4, 8, 5);
    P(m, ['window'], 4, 2, { curtain: '#a8a8b8' }); P(m, ['window'], 10, 2, { curtain: '#a8a8b8' });
    P(m, ['bookshelf'], 1, 3, { color: '#8a8ea0' });
    P(m, ['shelf'], 3, 3, { w: 2, color: '#b8bcc8', goods: false, dx: -8 });
    m.check(3, 3, function* (g) { yield g.say(null, 'Filing cabinets. One drawer is labeled DELAYS. It won\'t close.'); }, { w: 2 });
    m.check(6, 2, function* (g) {
      const st = stage(g);
      if (st >= 4) yield g.say(null, ['A whiteboard: DAYS WITHOUT A DELAY: 0.', 'Someone has crossed out "DELAY" and written "DUCK." DAYS WITHOUT A DUCK: 0. It has a little heart next to it.']);
      else yield g.say(null, ['A whiteboard: DAYS WITHOUT A DELAY: 0.', 'Under it, the schedule. Tomorrow is circled three times: GROUNDBREAKING — BELLWETHER DAY — DURING PARADE — MR. LUMEN — GOLD SHOVEL.']);
    });
    P(m, ['counter'], 12, 3, { w: 3, color: '#8a8ea0' , dx: -8 });
    m.check(12, 3, function* (g) { yield g.say(null, ['The coffee maker. Nine cups have been made today. The pot is a little bit scorched, emotionally.', 'A sticky note: "REX: NO MORE. — PAM." Another, in different handwriting: "one more — rex."']); }, { w: 3 });
    P(m, ['desk'], 10, 5, { color: '#8a6a4a' });
    m.check(10, 5, function* (g) {
      if (g.flag('ch6.done')) yield g.say(null, 'On the desk, a Lumen memo has been folded into a paper boat. It is sailing a coffee ring.');
      else yield g.say(null, ['Blueprints for BELLWETHER HEIGHTS. A tower where the park\'s south lawn should be. The Old Oak is drawn as a dotted line labeled "TBD."', 'Clipped to the corner, a work order: "SITE 1 — SURVEY SHAFT — DO NOT DISCLOSE TO PUBLIC." It is extremely disclosed.']);
    });
    m.check(11, 5, function* (g) {
      yield g.say(null, 'A desk phone. The light is blinking: 41 messages from CORPORATE. 1 message from FLORIDA.');
      const i = yield g.ask('Press FLORIDA?', ['Press it', 'Leave it']);
      if (i !== 0) return;
      yield g.say('Voicemail', ['"Hello, this is Shelly\'s mother. I\'m calling every number in Bellwether. This is number two hundred and six."',
        '"If a very short turtle comes in, she\'s mine. Make her wear a hat. She won\'t want to. Make her."']);
      yield g.say(null, 'On a sticky note next to the phone, in Rex\'s handwriting: "HAT??"');
      yield g.say('Shelly', '...I am wearing the hat, Mother.');
    });
    P(m, ['chair'], 10, 6, { color: '#3a3a4a' });
    P(m, ['bed'], 2, 9, { color: '#6a7a5a', wood: '#5a5a6a' });
    m.check(2, 8, function* (g) { yield g.say(null, 'An army cot. The pillow is a rolled-up safety vest. There is a dent in it the exact shape of a very tired man.'); });
    P(m, ['table'], 6, 7, { color: '#a8a8b8' });
    P(m, ['chair'], 5, 7, { color: '#c86a9a' });
    P(m, ['printer'], 14, 6);
    m.check(14, 6, function* (g) { yield g.say(null, 'The printer has jammed on page 1 of 400 of "GROUNDBREAKING CEREMONY: RUN OF SHOW." Good for the printer.'); });
    P(m, ['watercooler'], 14, 8);
    P(m, ['plant'], 13, 9, { pot: '#5a5a6a' });
    P(m, ['bin', 'trashcan'], 4, 9);
    m.check(4, 9, function* (g) { yield g.say(null, 'The trash: empty coffee cups and a crumpled drawing of a duck. It\'s a good drawing. Someone tried.'); });
    m.npc('rex', 8, 5, { look: LOOK.rex, dir: 'down', talk: rex, when: s => (!s.flag('ch6.splinterLit') || s.flag('ch6.done')) && !s.flag('ch8.done') });
    m.npc('pam', 5, 6, { look: LOOK.pam, dir: 'right', talk: pam });
    m.spawn('entrance', 8, 9, 'up');
    m.warp(8, 10, 1, 1, 'construction', 'fromTrailer');
    m.start(8, 9, 'up');
  },
});

// ================================================================== Warehouse B (Quack)
function* quackScene(g) {
  if (g.flag('ch6.quackScene') || !g.flag('ch6.rexBeaten')) return;
  g.set('ch6.quackScene');
  yield g.music(null);
  yield g.say(null, 'Something behind the old crane flinches. A small blue-green glow trembles in the dark.');
  yield g.emote('quack', '!');
  yield g.say('???', 'Q-QUACK! That means GO AWAY. I have a heron. Right here. It is a very big heron and it is on MY side.');
  yield* line(g, 'pip', 'That\'s a crane.');
  yield g.say('???', '...It\'s a heron to ME.');
  yield g.say('Shelly', '...Quack?');
  yield g.wait(0.6);
  yield g.walk('quack', [[17, 3], [17, 6], [15, 6]]);
  yield g.face('quack', 'down');
  yield g.say('Quack', 'Shelly?');
  yield g.wait(0.5);
  yield g.say('Quack', '...Good morning.');
  yield g.say('Shelly', 'Good morning, Quack.');
  yield g.say(null, 'It is two in the afternoon. Nobody mentions it.');
  yield* line(g, 'hazel', 'Okay. Okay okay okay. Nobody make it weird. ...I\'m going to hug her. I\'m making it weird. I don\'t care.');
  yield g.say('Quack', ['It was Tuesday night. The Professor came back to the pond. With peas. I\'d waited up.', 'Then the ground jumped. And I flew. I don\'t know why. I followed the hum all the way here. There was a drill. A big one. It went down and down and then it hit something, and the whole ground went —']);
  yield g.say('Quack', '...ow.');
  yield g.say('Quack', ['A piece came flying up out of the hole. Glowing. I caught it. I don\'t know why. It felt like it shouldn\'t be alone.',
    'A truck had followed me the whole way. Lights off. LUMEN on the door. A man leaned out and grabbed. He got my tag. Not me. I hid behind the heron.']);
  yield* line(g, 'pip', 'Crane.');
  yield g.say('Quack', ['Heron. Nothing bothers a heron.', 'Every night trucks come, and men load crates of those chips. KORVAC. They never look behind the heron. They never look at anything.', 'I\'ve been holding it since Tuesday. It\'s scared. I\'m scared. We\'ve been scared together. Shelly, you hold it. You\'re slower than me. I mean that nicely. Slow is safe.']);
  yield g.give('splinter');
  if (g.has('rootphone')) {
    yield g.say(null, 'In the bag, Professor Plumb\'s Rootphone starts to buzz, and the splinter pulses with it. Shelly slots the splinter into its little brass cradle.');
  } else yield g.say(null, 'Somewhere in the bag, the Rootphone starts buzzing. The splinter answers it.');
  yield g.flash('#bff8d8');
  yield g.shake(1.0, 2);
  yield g.say('The Park', 'ow.');
  yield g.wait(0.6);
  yield g.say('The Park', 'ow. stop.');
  yield g.wait(0.4);
  yield g.say('The Park', 'please.');
  yield g.wait(0.9);
  yield g.say('The Park', 'they want to take out my heart.');
  yield g.wait(1.0);
  yield* line(g, 'pip', '...That\'s a lot more words than usual.');
  yield* line(g, 'hazel', 'It said please. It\'s been saying please this whole time. We just couldn\'t hear the rest of it.');
  const hear = yield g.ask('What do you say?', ['We hear you now.', '(Say nothing. Listen.)']);
  if (hear === 0) yield g.say('Shelly', 'We hear you now.');
  else yield g.say(null, 'Shelly says nothing. She just listens. The floor goes quiet, like it noticed.');
  yield g.say('The Park', '...tomorrow. the music day. they come with the shiny shovel. then the big one.');
  yield* line(g, 'quack', 'The music day... the parade. Bellwether Day is tomorrow.');
  // Rex comes in
  g.set('ch6.splinterLit');
  yield g.wait(0.3);
  yield g.walk('rex', [[12, 17], [12, 9]]);
  yield g.face('rex', 'right');
  yield g.emote('rex', '?');
  yield g.say('Foreman Rex', ['Did... did the floor just say please? I heard it from the trailer. Through the floor. Through my BOOTS.',
    'It\'s the groundbreaking. Tomorrow, timed with the Bellwether Day parade. Crowds. Cameras. A gold shovel. Mr. Lumen takes the first scoop on the hill by the Old Oak. Then we roll in. The whole park.']);
  yield* line(g, 'hazel', 'The OAK hill?! That\'s — there are acorns there that I haven\'t even NAMED yet —');
  yield g.say('Foreman Rex', 'Victor\'s at Lumen HQ tonight. Downtown, the tall glass one. He practices the speech on the top floor. He practices it to the elevator.');
  yield g.say('Shelly', 'Then we will go and talk to him.');
  yield g.say('Foreman Rex', 'He doesn\'t see turtles without an appointment. Here, my site pass. Won\'t get you upstairs. Nothing gets you upstairs. But the front desk will at least give you a form. The photo\'s of me. Hold it at an angle.');
  if (!g.has('site_pass')) yield g.give('site_pass');
  yield g.say('Foreman Rex', 'And I\'m calling a Wildlife Delay. Whole site. Paid. Corporate is going to lose its mind. That\'s fine. They\'ve got spares.');
  yield g.say('Quack', ['Shelly... Can I come? I\'m scared of the city. And towers. And most shovels.', 'But I\'m more scared of hiding behind a heron forever.']);
  yield g.say('Shelly', 'Come on, then. We\'ll be scared over there. Together.');
  yield g.join('quack', 17);
  if (g.has('quack_tag')) {
    yield g.say('Shelly', 'The raccoons had this.');
    yield g.say('Quack', '...My tag. Keep it, Shelly. It says "call pond." You are the pond.');
  }
  g.set('ch6.quackFound');
  yield g.say('Quack', 'I know some things. Bandages. Humming. Things feel better when I hum. That\'s not science.');
  yield* line(g, 'hazel', 'Welcome to the party. There\'s one rule, and the rule is Steven. Don\'t eat Steven.');
  yield g.say('Quack', 'I would never eat a friend.');
  yield* line(g, 'spike', '...I like her.');
  g.set('ch6.done');
  yield g.say(null, 'Rex heads off to call corporate. Behind the racks, the dust bunnies settle into the corners one by one, like they heard it too.');
  // soft reload of the room: Rex and the (now gated) dust bunnies are gone, nobody gets ambushed mid-reunion
  yield g.warp('construction_warehouse', 14, 8, 'down');
  yield g.music('construction');
  yield g.objective('Go to Lumen HQ downtown and find Victor Lumen before the groundbreaking.');
}

function* lint(g) {
  const st = stage(g);
  if (st <= 3) yield g.say('Lint (Dust Bunny)', ['...fff.', 'The dust bunny drifts closer. It smells like the inside of a sock drawer. It points, with what might be an ear, at the old crane at the back.']);
  else if (st <= 5) yield g.say('Lint (Dust Bunny)', ['...fff ♪', 'It seems to miss the duck. It has gathered itself into a small, duck-shaped pile.']);
  else yield g.say('Lint (Dust Bunny)', 'The dust bunny has a tiny hard hat now. It\'s a thimble. Somebody started a thimble business.');
}

// the seasoning tumbler: where the K-7 from the Test Kitchen goes onto the FREE SAMPLE bags (STORY.md, step 3)
function* tumbler(g) {
  if (g.flag('epilogue.done')) {
    yield g.say(null, ['The tumbler is switched off. Police tape across the hopper: EVIDENCE.', 'Someone has added, in Officer Grumble\'s handwriting: "DO NOT SEASON."']);
    return;
  }
  yield g.say(null, ['KORVAC — SEASONING TUMBLER. A big steel drum on a stand, turning slowly, with a hopper on top. Orange dust puffs out every time it goes round.',
    'In on the left: plain Korvac Krisps from the factory. Out of the chute: the same chips, dusted orange, sealed into bags that say FREE SAMPLE! Just Go Along With It.',
    'A label on the hopper: "ZESTY (K) — FREE BAGS ONLY. RETAIL STAYS PLAIN. NIGHT SHIFT ONLY."']);
  yield* line(g, 'hazel', ['Plain chips in. Free bags out.', 'The ones in the shops are just chips. They only put the stuff on the ones they GIVE you. Every bench. Every bake sale.']);
}

// drums of K-7, trucked in from under Chief Thorne's garage
function* k7Drums(g) {
  yield g.say(null, ['Steel drums with bright orange labels: ZESTY (K). Seasoning, concentrated.', 'Stencilled on every lid: FROM: HEDGEROW CT. NIGHT DELIVERY. DO NOT STACK. DO NOT LICK.']);
  if (!g.flag('boss.brine')) return;
  if (g.inParty('pip')) yield g.say(g.name('pip'), ['That\'s MY mop powder.', 'Those are the drums from the Vat Room! Under the Chief\'s garage! They drive them here and shake them on the free ones!']);
  else yield* line(g, 'hazel', 'Those are the drums from the Vat Room. Under the Chief\'s garage. They bring them here at night.');
}

defineMap('construction_warehouse', {
  name: 'Warehouse B', w: 28, h: 20, music: 'construction', ground: T.CONCRETE, dark: 0.35,
  build(m) {
    room(m, 28, 20, T.CONCRETE, { exitX: 14, wall: '#9a9aac' });
    m.rect(T.MUD, 12, 3, 5, 3);   // oil-stained floor around the old crane
    for (let x = 4; x < 26; x += 6) P(m, ['window'], x, 2, { curtain: '#6a6a7a' });
    // the old crane at the back; Quack hides behind it (row 3)
    P(m, ['crane'], 14, 5, { color: '#c89a3a' });
    m.solid(12, 4, 5, 2);
    m.check(13, 6, function* (g) {
      if (g.flag('ch6.quackFound')) yield g.say(null, 'The old crane. With the light behind it, it does look a little like a heron. A tired, kind heron.');
      else yield g.say(null, 'The old crane. Something behind it is breathing very fast, very quietly.');
    }, { w: 3 });
    m.light(14, 3, 46, '#9ff0c8');
    m.light(6, 8, 40); m.light(22, 8, 40); m.light(14, 14, 50);
    // steel racks (west + east aisles): half stocked, half loaded with crates
    for (const y of [5, 9, 13]) {
      P(m, ['palletrack', 'shelf'], 2, y, { w: 3, color: '#a8acb8', goods: false, dx: -8 });
      for (const x of [2, 3, 4]) P(m, ['korvac_crate', 'crate'], x, y, { w: 1, dy: 2, solid: false, stack: (x + y) % 2 ? 2 : 1 });
      P(m, ['palletrack', 'shelf'], 6, y, { w: 3, color: '#a8acb8', goods: false, dx: -8 });
      for (const x of [6, 7, 8]) P(m, ['barrel', 'crate'], x, y, { dy: 2, solid: false, color: ['#3a7ae0', '#e84a3a', '#f2a23a'][(x + y) % 3] });
      P(m, ['palletrack', 'shelf'], 19, y, { w: 3, color: '#a8acb8', goods: false, dx: -8 });
      for (const x of [19, 20, 21]) P(m, ['sandbags', 'crate'], x, y, { dy: 2, solid: false });
      P(m, ['palletrack', 'shelf'], 23, y, { w: 3, color: '#a8acb8', goods: false, dx: -8 });
      for (const x of [23, 24, 25]) P(m, ['korvac_crate', 'crate'], x, y, { w: 1, dy: 2, solid: false, stack: (x + y) % 2 ? 1 : 2 });
    }
    // pallets of stuff along the walls and aisles (kept clear of the centre aisle x=11..17)
    for (const [x, y] of [[1, 7], [1, 11], [26, 7], [26, 11], [9, 3], [18, 3]]) {
      P(m, ['pallet'], x, y, { dy: -6 });
      P(m, ['korvac_crate', 'crate'], x, y, { stack: 2 });
    }
    for (const [x, y] of [[5, 7], [5, 11], [22, 11]]) P(m, ['barrel'], x, y, { color: (x + y) % 2 ? '#3a7ae0' : '#e8762a' });
    P(m, ['sandbags'], 10, 18); P(m, ['sandbags'], 18, 18);
    P(m, ['conestack'], 9, 16); P(m, ['conestack'], 19, 16);
    P(m, ['toolbox'], 21, 4, { color: '#e84a52' });
    P(m, ['ladder'], 1, 4); P(m, ['ladder'], 26, 15);
    P(m, ['cart'], 7, 15);
    P(m, ['bucket'], 20, 7); P(m, ['bucket'], 8, 11, { kind: 'mop' });
    P(m, ['hose'], 4, 15);
    m.check(1, 7, function* (g) { yield g.say(null, ['Crates of KORVAC KRISPS, shrink-wrapped. Every bag says "Just Go Along With It." in a very friendly font.', 'A sticker on each crate: FREE SAMPLE. NOT FOR RESALE. PLEASE ENJOY WITHOUT READING.']); });
    m.check(26, 11, function* (g) { yield g.say(null, ['Shipping slips, stapled in a fat stack. KORVAC FOODS → RANGER STATION (ATTN: CHIEF THORNE). 40 CASES.', 'KORVAC FOODS → CITY HALL LOBBY. 40 CASES. KORVAC FOODS → EVERY PARK BENCH. Somebody wants this whole town snacking.']); });
    m.check(24, 9, function* (g) { yield g.say(null, ['One Korvac crate has been opened. Every bag inside is still full.', 'Taped to it, in Deb\'s handwriting: "LOCAL 40 RULE: NEVER EAT ANYTHING THAT IS FREE AND HAS A SLOGAN."']); }, { w: 2 });
    P(m, ['sign'], 17, 17, { face: '#ffd8a0' });
    m.check(17, 17, function* (g) { yield g.say(null, ['KORVAC FOODS — REGIONAL DISTRIBUTION — DEPOT B.', '"Just Go Along With It." Below, smaller: SITE 1 PERSONNEL, PLEASE DO NOT EAT THE INVENTORY.']); });
    m.check(2, 9, function* (g) { yield g.say(null, 'Boxes labeled BELLWETHER HEIGHTS — LOBBY FOUNTAIN (DECORATIVE). Inside: a small fountain with no water hookup. It is just for looking at. It looks lonely.'); }, { w: 3 });
    m.check(23, 13, function* (g) { yield g.say(null, 'A crate stenciled CEREMONIAL SHOVEL (GOLD) — EMPTY. Someone already picked it up.'); }, { w: 3 });
    m.check(19, 5, function* (g) { yield g.say(null, 'A rack of bread crusts, neatly arranged by size. Someone has been feeding someone. A note: "for the duck — H." '); }, { w: 3 });
    P(m, ['pipes'], 4, 17, { color: '#a8a4b8' });
    P(m, ['barrier'], 10, 16); P(m, ['barrier'], 18, 16);
    P(m, ['cone'], 11, 11); P(m, ['cone'], 17, 11);
    P(m, ['forklift', 'pickup'], 9, 17, { color: '#f2a23a' });
    // ---- the dosing line (southeast): plain Krisps in, K-7 from the Test Kitchen on, FREE SAMPLE bags out
    P(m, ['seasoning_tumbler', 'labmachine'], 22, 16, { color: '#9aa0b0' });
    m.solid(21, 15, 3, 2);
    m.light(22, 15, 34, '#ffb060');
    m.check(21, 15, tumbler, { w: 3, h: 2 });
    P(m, ['crate'], 20, 16, { stack: 2 });                     // in: plain chips from the factory
    m.check(20, 16, function* (g) { yield g.say(null, ['A crate stamped KORVAC KRISPS — PLAIN — FROM FACTORY. Ordinary chips. The same ones they sell in the shops.', 'An arrow on the side points at the tumbler: THIS WAY TO "FREE."']); });
    for (const [x, y] of [[22, 17], [23, 17]]) P(m, ['korvac_bag'], x, y, { solid: false, flip: x === 23 });   // out: free bags, still warm
    for (const [x, y] of [[25, 16], [26, 16], [26, 17]]) P(m, ['k7_drum', 'barrel'], x, y, { color: '#e8762a' });
    m.check(25, 16, k7Drums, { w: 2 });
    m.check(26, 17, k7Drums);
    m.check(9, 16, function* (g) { yield g.say(null, 'A forklift. On the seat, a sticky note: "FORKLIFTS HAVE FEELINGS. — B.O." It is the most cared-for forklift you have ever seen.'); });
    P(m, ['counter'], 22, 3, { w: 3, color: '#6a6a7a', top: '#8a8a9a' , dx: -8 });
    m.check(22, 3, function* (g) { yield g.say(null, 'A workbench. A half-built birdhouse, very good, in the shape of a pond. It has a tiny wooden duck on the roof.'); }, { w: 3 });
    m.present(1, 17, 'friendship_bracelet', 'construction.present.warehouse');
    m.present(26, 4, 'gourmet', 'construction.present.warehouse2');
    // Quack, hiding behind the crane
    m.npc('quack', 14, 3, { party: 'quack', dir: 'down', talk: quackScene, when: s => !s.flag('ch6.quackFound') });
    m.trigger(11, 7, 7, 2, quackScene, { when: s => s.flag('ch6.rexBeaten') && !s.flag('ch6.quackScene') });
    // Rex follows you in once the park speaks
    m.npc('rex', 14, 17, { look: LOOK.rex, dir: 'up', when: s => s.flag('ch6.splinterLit') && !s.flag('ch6.done'), talk: function* (g) { yield g.say('Foreman Rex', 'Floor said please. I keep thinking about that.'); } });
    // friendly dust bunnies
    m.npc('lint', 8, 15, { enemyArt: 'dustbunny', dir: 'left', wander: 1, talk: lint });
    m.npc('pigeon_rafters', 25, 8, { enemyArt: 'pigeon', dir: 'left', wander: 1, talk: function* (g) { yield g.say('Pigeon', ['Coo.', 'Since Tuesday, something behind the crane hums at night. I figured it was the crane. It\'s nice. Don\'t tell anybody I said it was nice.']); } });
    // dust bunnies in the side aisles; they settle down for good once the park speaks
    siteFoes(m, [['dustbunny', 3, 7, 'construction_wh_dust'], ['tape', 7, 11, 'construction_wh_tape'],
      ['dustbunny', 24, 7, 'construction_bunnies'], ['dustbunny', 20, 11, 'construction_wh_dust'],
      ['hardhat', 10, 11, 'construction_wh_hat', 2], ['cone', 24, 15, 'construction_wh_cone', 2]], { when: s => !s.flag('ch6.quackScene') });
    m.spawn('entrance', 14, 18, 'up');
    m.warp(14, 19, 1, 1, 'construction', 'fromWarehouse');
    m.start(14, 18, 'up');
  },
});

// ================================================================== scaffold + crane cab
function* lou(g) {
  const st = stage(g), S = 'Lou (Crane Operator)';
  if (st <= 3) {
    yield g.say(S, ['Oh! Company! Hi! I\'ve been up here since Tuesday.',
      'The ladder belongs to Scaffolding. The cab belongs to Crane. I\'m Crane. I can\'t use Scaffolding\'s ladder without a work order from Scaffolding.']);
    yield g.say(S, ['You came up Scaffolding\'s ladder? ...Bold. I respect it. I can\'t do it, but I respect it.', 'Iggy sends my sandwiches up on the hook. Iggy\'s Scaffolding. He\'s not allowed to bring them up by hand either. It\'s a good system. It\'s a terrible system.']);
    return;
  }
  const lines = {
    4: 'Rex called the Wildlife Delay over the radio. I\'ll come down when Scaffolding signs off. Iggy says maybe Thursday. Iggy always says Thursday.',
    5: 'From up here I watched them lower the big excavator down the shaft at dawn. Then the ground shook so hard my sandwich came back up the hook.',
    6: 'Scaffolding finally signed my work order. I stayed up anyway. I like it up here. Bring a sandwich sometime. Use the ladder. It\'s okay. You\'re not Crane.',
    7: 'I watched the whole parade from up here. Best seat in town. I waved to everybody. Nobody looked up. That\'s fine. I saw them.',
  };
  yield g.say(S, lines[st]);
}
function* iggy(g) {
  const st = stage(g), S = 'Iggy (Scaffolding)';
  if (st <= 5) yield g.say(S, ['Lou\'s up top. Lou\'s Crane. I\'m Scaffolding. We don\'t mix. It\'s in the contract. It\'s also personal, a little.',
    'I send him a sandwich on the hook every day at noon. Tuna. He hates tuna. He has never said. I know. He knows I know. That\'s friendship, out here.']);
  else yield g.say(S, 'I signed Lou\'s work order. He didn\'t come down. I went up instead. We had lunch. Not tuna. He cried a little. I did too. Don\'t put that in a sign.');
}

defineMap('construction_crane', {
  name: 'Scaffold & Crane', w: 16, h: 30, music: 'construction', ground: T.VOID,
  build(m) {
    m.fill(T.VOID);
    // level 1 (base)
    m.rect(T.WOOD, 3, 22, 10, 6);
    m.rect(T.CONCRETE, 3, 26, 10, 2);
    // level 2 (scaffold deck)
    m.rect(T.WOOD, 2, 12, 12, 6);
    // level 3 (crane cab deck)
    m.rect(T.WOOD, 3, 2, 10, 6);
    m.rect(T.TILE, 6, 2, 5, 2);
    // railings
    for (const [y, x0, x1] of [[21, 3, 12], [11, 2, 13], [1, 3, 12]]) P(m, ['chainfence'], x0, y, { w: x1 - x0 + 1, dx: -8, solid: false });
    // level 1 contents
    P(m, ['pipes'], 5, 25, { color: '#c8a070' });
    P(m, ['cone'], 11, 25); P(m, ['cone'], 12, 27);
    P(m, ['counter'], 9, 23, { w: 3, color: '#7a6a5a', top: '#a89070' , dx: -8 });
    m.check(9, 23, function* (g) { yield g.say(null, 'A toolbox the size of a coffin. Inside, every tool is labeled SCAFFOLDING. One wrench is labeled CRANE, and has been put in a little separate box, like a quarantine.'); }, { w: 3 });
    P(m, ['ladder'], 12, 22, { solid: false }); P(m, ['ladder'], 12, 17, { solid: false });
    P(m, ['ladder'], 3, 12, { solid: false }); P(m, ['ladder'], 11, 7, { solid: false });
    P(m, ['toolbox'], 4, 23, { color: '#3a7ae0' }); P(m, ['bucket'], 10, 26); P(m, ['crate'], 4, 26, { stack: 2 });
    P(m, ['conestack'], 3, 27); P(m, ['sandbags'], 5, 27);
    P(m, ['toolbox'], 9, 12, { color: '#e84a52' }); P(m, ['bucket'], 3, 16); P(m, ['crate'], 13, 15, { stack: 2 });
    P(m, ['papers'], 6, 14, { solid: false }); P(m, ['cooler'], 10, 13, { color: '#3a7ae0' });
    P(m, ['cooler'], 5, 4, { color: '#e84a52' }); P(m, ['crate'], 12, 3, { stack: 2 }); P(m, ['toolbox'], 12, 5, { color: '#f2c43a' });
    m.check(5, 4, function* (g) { yield g.say(null, 'Lou\'s lunch cooler. A tower of tuna sandwiches, all lovingly wrapped by Iggy. On every wrapper: a little drawn smiley face. Lou has not eaten one. Lou has kept every wrapper.'); });
    m.check(10, 13, function* (g) { yield g.say(null, 'A cooler with IGGY written on it. Inside: tuna, tuna, tuna, and one peanut butter sandwich labeled "IN CASE LOU EVER SAYS."'); });
    m.npc('iggy', 7, 24, { look: LOOK.iggy, dir: 'down', talk: iggy });
    m.warp(12, 22, 1, 1, 'construction_crane', 'l2down');
    m.check(12, 21, function* (g) { yield g.say(null, 'LADDER — PROPERTY OF SCAFFOLDING. (Step on the top rung to climb.)'); });
    m.spawn('l1up', 12, 24, 'down');
    m.spawn('bottom', 8, 26, 'up');
    m.warp(8, 27, 1, 1, 'construction', 'fromCrane');
    // level 2 contents
    P(m, ['barrier'], 6, 16); P(m, ['dirtpile'], 9, 17, { seed: 9 });
    P(m, ['pipes'], 4, 14, { color: '#a8a4b8' });
    m.present(12, 13, 'tiny_skates', 'construction.present.scaffold');
    m.npc('scaff_pigeon', 9, 14, { enemyArt: 'pigeon', dir: 'left', wander: 1, talk: function* (g) { yield g.say('Pigeon (Local 212)', ['Coo. Second floor. The wind up here is excellent.', 'I\'m not working. I\'m observing. Observing IS working. Read the contract.']); } });
    m.check(7, 12, function* (g) { yield g.say(null, 'You look out between the scaffold poles. The whole park is out there, green and humming. The Old Oak looks small from up here. It is not used to looking small.'); }, { w: 2 });
    m.warp(12, 17, 1, 1, 'construction_crane', 'l1up');
    m.spawn('l2down', 11, 16, 'up');
    m.warp(3, 12, 1, 1, 'construction_crane', 'l3down');
    m.check(3, 11, function* (g) { yield g.say(null, 'Another ladder, up to the crane cab. Taped to it: "CRANE DEPT ONLY." Taped over that: "SCAFFOLDING ALLOWS IT. — IGGY."'); });
    m.spawn('l2up', 4, 13, 'down');
    // level 3: Lou's cab
    P(m, ['desk'], 8, 3, { color: '#c89a3a' });
    m.check(8, 3, function* (g) { yield g.say(null, ['The crane controls. Two joysticks, one labeled UP and one labeled ALSO UP?', 'A thermos, and a paperback with a crane on the cover. The bird kind. He bought it by mistake. He\'s on his third read.']); });
    P(m, ['chair'], 6, 4, { color: '#3a3a4a' });
    P(m, ['plant'], 11, 4, { pot: '#7a7a8a' });
    m.check(4, 2, function* (g) { yield g.say(null, ['From the cab you can see everything: the city to the east, Lumen HQ catching the sun like it\'s trying to blind somebody,', 'the park to the north, and — very small — a pond. The pond is very still. It is waiting for someone to come home.']); }, { w: 2 });
    m.npc('lou', 9, 5, { look: LOOK.lou, dir: 'down', talk: lou });
    m.present(4, 6, 'pep', 'construction.present.cab');
    m.warp(11, 7, 1, 1, 'construction_crane', 'l2up');
    m.spawn('l3down', 10, 6, 'left');
    m.start(8, 26, 'up');
  },
});
