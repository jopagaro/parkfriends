// Lumen Site 1 — the construction site west of downtown. Chapter 6 "Hard Hats".
// Maps: construction (outdoor) + interiors in construction_interiors.js.
// Flags set here: ch6.started, ch6.permitShown, ch6.oriented, ch6.hardhats, ch6.rexBeaten,
//   ch6.quackScene, ch6.splinterLit, ch6.quackFound, ch6.done, construction.* (side content)
import { defineMap } from '../world/map.js';
import { T } from '../art/terrain.js';
import { ENEMY_ART_IDS } from '../art/enemies.js';
import { P, hasProp, hfence, vfence, big, doorTo, line, stage, LOOK, siteFoes } from './construction_kit.js';
import './construction_interiors.js';
import { dressConstruction } from './construction_dress.js';

const W = 80, H = 56;

// ------------------------------------------------------------------ signs (Bernie's side quest)
// every sign on site counts toward the Hi-Vis Vest
export const SIGNS = {
  s1: 'CAUTION: SIGNS AHEAD.',
  s2: 'THIS SIGN HAS BEEN INSPECTED. — B.O., Site Safety',
  s3: ['HARD HAT AREA.', 'Underneath, in smaller letters: "ALSO A SOFT HEART AREA." (Somebody added this. Nobody has taken it down.)'],
  s4: 'WATCH YOUR STEP. WATCH YOUR OTHER STEP.',
  s5: ['FORKLIFTS HAVE THE RIGHT OF WAY.', 'FORKLIFTS ALSO HAVE FEELINGS. — B.O.'],
  s6: ['DO NOT STAND UNDER THE CRANE.', 'DO NOT STAND ON THE CRANE.', 'CONSIDER STANDING NEAR THE CRANE.'],
  s7: 'NO LOITERING. LINGERING PERMITTED 12:00 - 1:00.',
  s8: ['DEEP HOLE.', 'No. Deeper than that.'],
};
export const SIGN_IDS = Object.keys(SIGNS);
export function signsRead(g) { return SIGN_IDS.filter(k => g.flag('construction.sign.' + k)).length; }
function signCheck(m, id, x, y) {
  P(m, ['sign'], x, y, { face: '#fff2b0', color: '#e8a83a' });
  m.check(x, y, function* (g) {
    yield g.say(null, SIGNS[id]);
    if (!g.flag('construction.sign.' + id)) {
      g.set('construction.sign.' + id);
      const n = signsRead(g);
      if (g.flag('ch6.hardhats') && !g.flag('construction.vest')) {
        if (n === SIGN_IDS.length) yield g.say(null, `(That's every sign on site. All ${n}. Out in the yard, Bernie\'s laminator gives a small, hopeful beep.)`);
        else yield g.toast(`Signs read: ${n}/${SIGN_IDS.length}`);
      }
    }
  });
}

// a bench made of pallets (heals like a bench)
function palletBench(m, x, y) {
  if (!P(m, ['pallets'], x, y, { n: 3 })) return m.bench(x, y);
  m.check(x, y, null, { w: 1 });
  m.checks[m.checks.length - 1].kind = 'bench';
}

// ------------------------------------------------------------------ story: arrival
function* arrival(g) {
  if (g.flag('ch5.done') && !g.flag('ch6.started') && !g.flag('ch6.done')) {
    g.set('ch6.started');
    yield g.chapter(6, 'Hard Hats');
    yield g.say(null, ['Lumen Site 1.', 'It smells like diesel, wet concrete and somebody\'s microwaved fish.',
      'Somewhere under all the noise, very faintly, the ground is humming.']);
    yield* line(g, 'hazel', 'That hum. It\'s louder here. It\'s like the park is standing behind a door yelling "ow" and we\'re finally in the right hallway.');
    yield* line(g, 'spike', 'Charming. They\'ve put a fence around some dirt. Presumably so no one steals it.');
    yield* line(g, 'pip', 'Business idea: hard hats for hamsters. Little ones. Okay it\'s just a thimble. It\'s a thimble business.');
    yield g.say('Shelly', ['Quack is close.', 'It\'s a nervous kind of quiet here. That\'s Quack\'s kind.']);
    yield g.objective('Show the permit at the site gate booth.');
  }
  if (g.flag('ch7.done') && !g.flag('construction.ch8intro')) {
    g.set('construction.ch8intro');
    yield g.shake(0.8, 2);
    yield g.say(null, ['The ground is shaking. Not humming anymore. Shaking.',
      'Over at the drill shaft, Rex\'s chains have been cut. Something very big went down the hole at dawn, and the lift cable is still swaying.']);
    yield* line(g, 'quack', 'He\'s down there. With the heart. I can hear it being scared.');
    yield* line(g, 'hazel', 'Then we go down. Nobody panic. I\'m panicking a normal amount. Steven is panicking for both of us.');
    yield g.objective('Go down the drill shaft after Victor Lumen.');
  }
}

// ------------------------------------------------------------------ NPC talk scripts
function* marisol(g) {
  const st = stage(g), S = 'Marisol (Gate)';
  if (st === 0) { yield g.say(S, 'Site\'s closed to the public. You\'d need a permit. And to not be a turtle. One of those is negotiable.'); return; }
  if (!g.flag('ch6.permitShown')) {
    yield g.say(S, ['Lumen Site 1, check-in. Name, company, reason for visit.', '...', 'Grumble radioed ahead about you. He said, and I\'m reading this off my clipboard: "ugh."']);
    const i = yield g.ask('Show the permit?', ['Show it', 'Not yet']);
    if (i !== 0) { yield g.say(S, 'Take your time. I\'ve been in this booth since 6 AM. I\'ve got a stool and a radio and I\'ve come to terms with both.'); return; }
    if (g.has('permit')) {
      yield g.say(null, 'Shelly slides Form 27B/6 through the booth window. It has three stamps on it, one slightly feathered.');
      yield g.say(S, ['...', '......', 'She is reading the back.']);
      yield* line(g, 'pip', 'She\'s reading the BACK. Nobody reads the back. There\'s nothing on the back!');
      yield g.say(S, ['There\'s a coffee ring on the back.', 'I\'ll allow it.']);
      g.sfx('stamp');
      yield g.say(null, 'KA-CHUNK. A fourth stamp: CHECKED IN (VISITOR, SMALL).');
    } else {
      yield g.say(S, 'No permit on you? ...Huh. Grumble put you on the list anyway. Under "ugh." That counts.');
    }
    g.set('ch6.permitShown');
    yield g.say(S, ['Next step: Safety Orientation. White trailer, right behind me.',
      'The video\'s forty minutes. It\'s mostly a lizard.', 'Nobody goes past Phil and the boom gate without orientation and a hard hat. Bernie runs it. She\'ll find you. She always finds you.']);
    yield g.objective('Watch the Safety Orientation video in the white trailer.');
    return;
  }
  if (st === 1) { yield g.say(S, g.flag('ch6.oriented') ? 'Hats. Bernie\'s got the hats. She has a hat for every head on this site, plus four spares in case somebody grows one.' : 'Trailer. Video. Lizard. In that order.'); return; }
  const lines = {
    2: ['Hats on. Have a safe day. Statistically, you will.', 'If you\'re looking for the foreman, Rex is in the site office, southeast corner. Thirty-one hours on shift. Approach him like a bear that has been awake for thirty-one hours.'],
    3: 'You got Rex to sit down? Rex doesn\'t sit. His desk chair has never once been warm. Pam checks.',
    4: ['Wildlife Delay. Whole site, paid. I\'m still in the booth. Nobody told the booth.', 'Good luck downtown. Lumen HQ is the tall one that looks like it\'s judging the other buildings.'],
    5: ['A work order came through at dawn: LOWER THE BIG EXCAVATOR DOWN THE SHAFT. Signed V. LUMEN.', 'He never signed in. Nobody came through my gate. I\'d have seen. I have a clipboard.'],
    6: 'They\'re turning the lot into a garden. I keep the booth. Now I check in tomatoes. Name, company, reason for visit. "Tomato." "Tomato." "To be delicious." Approved.',
    7: ['Parade went right past the gate. I waved the clipboard. Nine hundred people waved back.', 'Nobody has ever waved back at the clipboard. I checked them all in anyway. Reason for visit: \"parade.\" Approved. Approved. Approved.'],
  };
  yield g.say(S, lines[st]);
}

function* phil(g) {
  const st = stage(g), S = 'Phil (Flagger)';
  if (st <= 1) {
    yield g.say(null, 'Phil holds a pole with a sign on it. The sign says STOP.');
    yield g.say(S, ['STOP.', '...', '(He flips it.) SLOW.', '(He flips it back.) STOP.', 'I don\'t decide which side, kid. The sign decides. I\'m just the stick it\'s on.']);
    if (g.flag('ch6.oriented')) yield g.say(S, 'You did orientation? Then get a hat. No hat, the sign stays on STOP. That\'s not me. That\'s the sign.');
    else yield g.say(S, 'Orientation first. White trailer. Then a hat. Then the sign might feel differently about you.');
    return;
  }
  const lines = {
    2: ['SLOW.', 'Go on through. Slowly. Like the sign says.', '...You were already doing that. You might be the first person who ever did what the sign says.'],
    3: 'SLOW. Heard you got Rex to sit down. Fourteen years I\'ve worked here. I didn\'t know he bent in the middle.',
    4: 'Wildlife Delay. Both sides of the sign say SLOW now. I took a marker to the STOP side. Felt good. Felt like a crime.',
    5: 'They lowered the big excavator down the shaft at dawn. I showed it STOP. It went down anyway, like the sign was a suggestion. ...Is it? Have I been holding a suggestion for fourteen years?',
    6: 'I\'m the flagger for the garden now. Bees ignore the sign completely. The snails, though. The snails have never once let me down.',
    7: 'I held SLOW for the whole parade. Every float went slow. I\'ve never felt so listened to.',
  };
  yield g.say(S, lines[st]);
}

function* bernieOut(g) {
  const S = 'Bernie (Safety)', st = stage(g);
  const n = signsRead(g), all = SIGN_IDS.length;
  if (!g.flag('construction.vest') && n >= all) {
    yield g.say(S, ['You... you read them. All of them.', 'Even the one by the hole. Even the one by the porta-potties, which nobody reads, because of where it is.']);
    yield g.say(S, 'Twenty-two years in site safety, and nobody has ever read all the signs. I put them up anyway. Every morning. For no one.');
    yield* line(g, 'spike', 'Madam. I once groomed for six hours for a judge who looked straight past me at a schnauzer.');
    yield* line(g, 'spike', '...We read every one. Some of us twice.');
    yield g.say(S, 'Here. The Hi-Vis Vest. It\'s my old one. It\'s seen things. Mostly signs.');
    yield g.give('construction_safetyvest');
    g.set('construction.vest');
    yield g.say(S, 'Wear it with pride. It\'s visible from four hundred feet. Pride is visible from about ten.');
    return;
  }
  if (st <= 3) {
    yield g.say(S, ['A sign is a promise you make to someone you\'ll never meet.', `You've read ${n} of the ${all} signs on site. The rest are out there. Waiting. Being signs.`]);
    if (st === 3) yield g.say(S, 'I heard about Rex. I\'m putting up a new sign in the trailer: QUIET, FOREMAN RECOVERING.');
    return;
  }
  const lines = {
    4: [`New sign by Warehouse B: QUIET, DUCK RECOVERING. (Signs read: ${n}/${all}.)`, 'The duck asked if she could have the sign. I made her a copy. It\'s laminated.'],
    5: 'I put a sign at the shaft: DO NOT GO DOWN HERE. Then I added, underneath: UNLESS YOU HAVE TO. I think you have to. I made it laminated too.',
    6: 'Garden signs! KEEP OFF THE GRASS. Then underneath: ACTUALLY, COME ON THE GRASS. THE GRASS MISSED YOU.',
    7: 'I made a sign for the parade. It said HELLO. A little girl read it out loud. To her dad. Nobody has ever read one of my signs out loud.',
  };
  yield g.say(S, lines[st]);
}

function* deb(g) {
  const st = stage(g), S = 'Deb (Union Steward)';
  if (st <= 2) {
    yield g.say(S, ['This is my fifteen.', 'Article 9, Section 3: a fifteen-minute break may not be interrupted for anything short of fire, flood, or a really good sandwich.']);
    const i = yield g.ask(S, 'Do you have a really good sandwich?', ['Yes', 'No']);
    if (i === 0) yield g.say(S, '...You don\'t. I can tell. You have honest eyes and no sandwich.');
    else yield g.say(S, 'Honest. I respect that. You can stand there. Standing next to a break is allowed under Article 9, Section 4. Quietly.');
    if (g.has('stamp_union') && !g.flag('construction.debGift')) {
      yield g.say(S, ['Hold on. That stamp on your permit. Rooftop Flock Local 212?', 'Big Sal\'s outfit. Those pigeons ran a sixty-day sit-in on the courthouse roof in \'09. Legends.', 'Solidarity, little turtle. Take a couple of these. Union coffee. Contractually hot.']);
      yield g.give('construction_thermos', 2);
      g.set('construction.debGift');
    }
    return;
  }
  const lines = {
    3: 'Rex lost? To a turtle? Under the contract I have to file that as an Act of Nature. I\'m going to need a bigger form.',
    4: ['Wildlife Delay, paid. Twenty-six years in this union, I have never seen a paid Wildlife Delay.', 'I\'m framing the memo. I\'m framing the envelope it came in.'],
    5: 'Victor Lumen is running an excavator under my site without signing in. Under it still counts. That\'s a violation. I wrote him up. I don\'t know who I give it to. I\'ll find out. I always find out.',
    6: ['Rex is doing his community service in the garden. Unpaid. I filed a grievance on his behalf.', 'He asked me to withdraw it. He LIKES it. Thirty years I\'ve known that man. I never once saw him like anything.'],
    7: 'We marched in the parade. Local 40 and the pigeons, side by side. Sal cried. He says it was dust. There\'s no dust in the air, Sal.',
  };
  yield g.say(S, lines[st]);
}

function* vonda(g) {
  // Gary is never seen. Gary is the jackhammer's owner. Gary went on break in March.
  const st = stage(g), S = 'Vonda';
  if (st <= 3) {
    if (!g.flag('construction.garyQuest')) {
      yield g.say(S, ['Don\'t touch that. That\'s Gary\'s jackhammer.', 'Gary went on break in March. We keep his jackhammer warm.']);
      yield* line(g, 'hazel', 'Gary? ...Which Gary. Is he small? Brown? Kind of round? ...He has a JACKHAMMER. Different Gary. Okay. Steven, stop looking at me.');
      yield g.say(S, ['Which March? ...Yes.', 'He said he was about to start. That was three years ago. That\'s Gary. Always about to. Never early, never late. Just about to.']);
      if (st >= 2) {
        const i = yield g.ask(S, 'My arms are tired. Could you hold Gary\'s jackhammer for a second? It has to stay warm.', ['Hold it', 'Absolutely not']);
        if (i !== 0) { yield g.say(S, 'Fair. That\'s what Gary said. Every morning. For three years.'); return; }
        yield g.say(null, 'Shelly puts one front foot on the jackhammer. It is warm. It is vibrating. It is, somehow, offended.');
        yield g.shake(0.5, 2);
        yield g.say(S, 'Oh no. It\'s never done that. I think it was waiting for Gary, and you\'re not Gary.');
        const r = yield g.battle('construction_garyhammer');
        if (r !== 'win') return;
        yield g.say(S, ['That jackhammer did more work in thirty seconds than it\'s done in three years.', 'Here. I pack Gary a lunch every day, in case he comes back. He doesn\'t. Take today\'s.']);
        yield g.give('construction_lunchpail');
        g.set('construction.garyQuest');
      } else yield g.say(S, 'Come back with a hat. Nobody touches Gary\'s jackhammer without a hat. That was his one rule. He only had the one.');
      return;
    }
    yield g.say(S, st === 3 ? 'I watched you talk Rex down. Gary would have loved that. He loved anything that meant less jackhammering.' : 'Jackhammer\'s never been this warm. When Gary comes back, he\'s going to feel so supported.');
    return;
  }
  const lines = {
    4: 'Wildlife Delay. Rex sent everybody home. I\'m staying. If Gary comes back and his jackhammer\'s cold, he\'ll take it personally.',
    5: 'They sent the big excavator down the hole with no warm-up. No stretches. Nothing. Gary would have hated that. Gary believed in being about to start. Three years, he believed in it.',
    6: 'Garden beds go in Monday. I left Gary a note next to his other note. It says "GARDEN, MONDAY." Now they can keep each other company.',
    7: ['Gary sent a postcard! No picture. Just two words: "I STARTED."', 'No return address. No idea what he started. I\'m so proud of him I could cry. I\'m keeping the jackhammer warm anyway. Just in case it\'s a short thing.'],
  };
  yield g.say(S, lines[st]);
}

function* rosa(g) {
  const st = stage(g), S = 'Rosa (Mixer)';
  const lines = {
    1: ['The drum has to keep turning. If it stops, it sets.', 'I haven\'t let it stop in six years. That\'s true of a lot of things.'],
    3: ['The drum has to keep turning. If it stops, it sets.', 'I haven\'t let it stop in six years. That\'s true of a lot of things.'],
    4: 'Rex said go home. I can\'t. The drum won\'t fit in my driveway. I measured. Twice.',
    5: ['Ground\'s been shaking all morning. The drum loves it. Spins smoother than it has in years.', 'I\'m not telling it the ground is scared. Let it have one good day.'],
    6: 'Pouring garden paths now. Curvy ones. Paths that go nowhere in particular. The drum has never been happier. I think. It\'s a drum.',
    7: 'I let the drum stop. Last night. Just to see. ...It was fine. I was fine. We\'re both fine.',
  };
  yield g.say(S, lines[Math.max(1, st === 2 ? 1 : st)]);
}

function* pat(g) {
  const st = stage(g), S = 'Wendy (Surveyor)';
  if (st <= 3) {
    yield g.say(S, ['The ground here moves half an inch a day.', 'Toward the park.', 'I\'ve checked the instrument. I\'ve checked myself. I\'ve had my eyes checked. I got new glasses. It\'s still moving.']);
    yield g.say('Shelly', '...It wants to go home.');
    yield g.say(S, 'That\'s not a surveying term. ...I\'m going to write it down anyway.');
    return;
  }
  const lines = {
    4: ['It stopped moving. The second that duck walked out of the warehouse.', 'Half an inch a day for nine days, then nothing. Like a dog that just heard the car pull into the driveway.'],
    5: 'It\'s moving again. Downward. That\'s not a direction ground is supposed to choose.',
    6: 'A quarter inch a day now. Toward the garden. I\'ve decided to find that sweet.',
    7: 'It moved an inch during the parade. Toward the music. I wrote down "dancing." I\'m keeping it.',
  };
  yield g.say(S, lines[st]);
}

function* brayden(g) {
  const st = stage(g), S = 'Brayden (Lumen Intern)';
  const lines = {
    1: ['Hi! Brayden. Lumen Development. Associate Synergy Intern.', 'I\'m doing a vibe audit of the site. The vibe is... mm. "Construction." I\'ll put "construction."'],
    2: ['Hi! Brayden. Lumen Development. Associate Synergy Intern.', 'I\'m doing a vibe audit of the site. The vibe is... mm. "Construction." I\'ll put "construction."'],
    3: 'Did a turtle just out-stubborn the foreman? Is there a box for that? There\'s no box for "turtle." ...I\'m putting "construction."',
    4: ['I emailed corporate that the ground said "please."', 'They replied "Love this energy." Just that. I\'ve been staring at it for an hour.'],
    5: 'Mr. Lumen radioed up from the bottom of the shaft. He said "good work, Brendan." That\'s not my name. But he said good work!! ...To Brendan.',
    6: 'I quit Lumen. I\'m a garden intern now. Still unpaid. But now when I do a vibe audit, I get to write \"zucchini.\"',
    7: 'I marched in the parade holding a sunflower. Mr. Lumen marched right behind me. He said "good work, Brayden." He got it right. I\'m going to frame the sound.',
  };
  yield g.say(S, lines[st || 1]);
}

function* june(g) {
  const st = stage(g), S = 'June (Drill Engineer)';
  const lines = {
    1: ['That\'s the survey drill. Went down forty feet Tuesday night and hit something that wasn\'t on any map.', 'The bit came up glowing. It\'s still glowing. I don\'t love that.'],
    4: 'Rex shut down the rig. Good. Every time I put my hand on it, it\'s warm. Drills aren\'t supposed to be warm on the outside.',
    5: 'The big excavator went down the shaft at dawn. Now it\'s digging from the bottom, and somebody\'s driving. The hole\'s bigger than it was an hour ago. Holes don\'t do that on their own.',
    6: 'We filled the shaft. Mostly. Left a little hole. For breathing. Felt right.',
    7: 'Something grew out of the little hole overnight. A sprout. I put a cone around it. A nice cone. The good cone.',
  };
  yield g.say(S, lines[st <= 3 ? 1 : st]);
}

function* hector(g) {
  const st = stage(g), S = 'Hector';
  if (st <= 3) {
    yield g.say(S, ['Are you a site inspector? You\'re very low to the ground for an inspector.', 'Respectfully. Low is good. Low is where the problems are.']);
    yield g.say(S, 'I eat lunch over here by Warehouse B. Every time somebody starts the old crane in there, it QUACKS. I think I\'m losing it.');
    return;
  }
  const lines = {
    4: 'There was a duck in Warehouse B this whole time? I thought the crane was quacking. I booked a whole appointment about it. ...I\'m keeping the appointment. It\'s been a long week.',
    5: 'Big shake an hour ago. Knocked my sandwich right off the bucket. Five second rule doesn\'t apply when the ground does it. That\'s just the ground taking it back.',
    6: ['I\'m in charge of mulch now. My dad was a mulch guy. His dad was a mulch guy.', 'We don\'t talk about Uncle Ray. Uncle Ray went into gravel.'],
    7: 'Mulch float in the parade. Just a truck full of mulch. People cheered. People cheer for mulch if you let them.',
  };
  yield g.say(S, lines[st]);
}

function* kev(g) {
  const st = stage(g), S = 'Kev (The Lunch Box)';
  if (st >= 6) yield g.say(S, ['Garden crew shows up muddy to the elbows and orders salads. From a FOOD TRUCK.', 'I had to learn what arugula is. It\'s a leaf that went to college.']);
  else if (st >= 4) yield g.say(S, ['Paid Wildlife Delay. Forty people, nothing to do and one food truck. I sold out of calzones by ten.', 'At eleven a man bought the menu board. Not the food. The board. He said he wanted something to read.']);
  else yield g.say(S, ['The Lunch Box! Rolling since 2009!', 'Well. Parked since 2011. The engine\'s fine. I just like it here.']);
  yield g.shop('construction_foodtruck');
}

function* walt(g) {
  const st = stage(g), S = 'Walt (Site Supply)';
  if (st >= 6) yield g.say(S, 'Site Supply is Garden Supply now. Same boots. Now they\'re "heritage gardening boots." The word "heritage" costs forty dollars.');
  else if (st >= 3) yield g.say(S, ['Gnome Local 9 got dental. Gnomes. They\'re ceramic. They don\'t have TEETH.', 'I\'ve been asking for dental since \'04.']);
  else yield g.say(S, ['Site Supply. Everything in this container is Lumen property.', 'Everything in this container is also for sale.', 'Those two facts live together in peace. Don\'t poke them.']);
  yield g.shop('construction_supply');
}

function* pigeon(g) {
  const st = stage(g), S = 'Pigeon (Local 212)';
  if (st <= 3) {
    yield g.say(S, ['Coo.', 'Sal sent me. Rooftop Flock Local 212 has a reciprocal agreement with the Operating Engineers.', 'I observe. They tell us when it\'s lunch. Everybody wins. Mostly us.']);
    if (!g.has('stamp_union')) yield g.say(S, 'You don\'t have our stamp? Coo. Bold. Very bold of you to be standing here.');
  } else if (st <= 5) yield g.say(S, ['Coo. Sal says good work.', 'Sal never says good work. He said it to me to say to you. That\'s how you know he means it.']);
  else yield g.say(S, ['Coo. The garden has worms now.', 'Local 212 has opened negotiations with the garden. Our opening position is "all the worms." It\'s a strong position. We may come down to "most of the worms."']);
}

// ------------------------------------------------------------------ the map
defineMap('construction', {
  name: 'Lumen Site 1', w: W, h: H, music: 'construction', bg: 'construction', ground: T.SOIL,
  build(m) {
    // ---------------- terrain
    m.fill(T.SOIL);
    // outside the fence: park treeline north, grass west, city street south and east
    m.rect(T.FOREST, 0, 0, W, 3);
    m.rect(T.GRASS, 0, 3, 2, H - 6);
    m.rect(T.SIDEWALK, 0, 53, 74, 1); m.rect(T.ROAD, 0, 54, W, 2);
    m.rect(T.SIDEWALK, 73, 3, 3, 51); m.rect(T.ROAD, 76, 0, 4, 56);
    m.rect(T.CROSSWALK, 76, 20, 4, 6);
    // mud, gravel and haul roads inside
    m.ellipse(T.MUD, 12, 11, 6, 3.5); m.ellipse(T.MUD, 24, 38, 3.5, 2); m.ellipse(T.MUD, 50, 29, 3, 1.8);
    m.ellipse(T.SAND, 5, 47, 2.2, 1.6); m.ellipse(T.MUD, 66, 49, 3, 1.5);
    m.path(T.PATH, [[56, 23], [6, 23]], 3);
    m.path(T.PATH, [[32, 23], [32, 13]], 3);
    m.path(T.PATH, [[44, 23], [44, 45]], 3);
    m.path(T.PATH, [[20, 23], [20, 42], [30, 47]], 2);
    m.path(T.PATH, [[50, 23], [55, 14], [62, 12]], 2);
    m.path(T.PATH, [[50, 34], [58, 42], [63, 44]], 2);
    // concrete pads
    m.ellipse(T.CONCRETE, 32, 8.5, 6.5, 4.2);
    m.ellipse(T.MUD, 32, 8.5, 3.2, 2.2);              // churned mud around the drill shaft
    m.rect(T.CONCRETE, 35, 43, 18, 3);                // warehouse forecourt
    m.rect(T.CONCRETE, 58, 39, 13, 8);                // site office pad
    m.rect(T.CONCRETE, 59, 4, 12, 7);                 // crane base
    m.rect(T.CONCRETE, 58, 18, 14, 9);                // check-in yard
    m.rect(T.CONCRETE, 3, 26, 9, 6);                  // break area
    m.rect(T.CONCRETE, 3, 38, 9, 5);                  // supply container
    // garden (after the story)
    const garden = s => s.flag('ch8.done');

    // ---------------- outside the fence (scenery, blocked)
    for (let x = 0; x < W - 4; x += 3) P(m, ['tree'], x + 1, 1, { seed: x, size: x % 2 ? 0.9 : 1.15 });
    for (let y = 6; y < 52; y += 4) P(m, ['tree', 'bush'], 0, y, { seed: y + 3 });
    for (let x = 4; x < 72; x += 9) P(m, ['streetlight', 'lamp'], x, 53);
    m.solid(0, 0, W, 3); m.solid(0, 0, 2, H); m.solid(0, 53, W, 3);
    m.solid(73, 0, 7, 19); m.solid(73, 27, 7, 29);
    P(m, ['streetlight', 'lamp'], 74, 18); P(m, ['streetlight', 'lamp'], 74, 27);
    P(m, ['hydrant'], 75, 26);
    P(m, ['newsbox'], 74, 19, { color: '#3a7ae0' });
    m.check(74, 19, function* (g) {
      const st = stage(g);
      const head = st >= 6 ? 'BELLWETHER BUGLE: "GARDEN GROWS WHERE TOWER WAS GOING TO GO" — page 1, above the fold, next to a very large photo of a duck.'
        : st >= 4 ? 'BELLWETHER BUGLE: "LUMEN GROUNDBREAKING SET FOR PARADE DAY" — "A gift to the city," says Victor Lumen. Page 6: "Ground Reported Saying \'Please\'; Experts Say Ground Can\'t Do That."'
          : 'BELLWETHER BUGLE: "LUMEN PROMISES \'BELLWETHER HEIGHTS\' WILL BE \'VERY TALL.\'" Page 3: "Local Geese Wearing Clothes: Should We Be Worried? (Yes.)"';
      yield g.say(null, head);
    });

    // ---------------- perimeter fence (gate on the east at y=21..24)
    hfence(m, 2, 72, 3);
    hfence(m, 2, 72, 52);
    vfence(m, 2, 4, 51);
    vfence(m, 72, 4, 20);
    vfence(m, 72, 25, 51);
    P(m, ['barrier'], 73, 20); P(m, ['barrier'], 73, 25);
    const gateSign = P(m, ['sign'], 71, 19, { face: '#fff2b0', color: '#e8a83a' });
    m.check(71, 19, function* (g) {
      yield g.say(null, ['LUMEN DEVELOPMENT CORP. — SITE 1 — "BELLWETHER HEIGHTS"', 'ALL VISITORS MUST CHECK IN AT THE BOOTH.', 'HARD HATS REQUIRED BEYOND THIS POINT. (THIS POINT IS FURTHER IN. YOU\'LL KNOW IT.)']);
    });

    // big Lumen billboard by the gate
    P(m, ['billboard', 'noticeboard'], 66, 26, { text: 'BELLWETHER HEIGHTS' });
    m.check(66, 26, function* (g) {
      const st = stage(g);
      if (st >= 6) yield g.say(null, ['The billboard has been painted over.', 'In very careful letters it now says: BELLWETHER COMMUNITY GARDEN. BRING A TROWEL. BRING A FRIEND. BRING A DUCK.']);
      else yield g.say(null, ['A billboard. A painting of a glass tower where the park should be, with tiny happy people walking tiny happy dogs.', '"BELLWETHER HEIGHTS. Luxury. Living. Lumen." ', 'In the painting, the Old Oak is gone. Somebody painted a very nice fountain over it.']);
      if (st < 6) yield* line(g, 'hazel', 'They painted over the OAK. You can\'t paint over an oak. That\'s... you can\'t do that. Can they do that?');
    });

    // ---------------- check-in yard (x 58..71, y 13..33)
    hfence(m, 57, 71, 12);
    hfence(m, 57, 71, 34);
    vfence(m, 57, 13, 21);
    vfence(m, 57, 26, 33); m.solid(57, 25, 1, 1);
    // booth
    big(m, ['gatebooth', 'booth', 'building'], 69, 19, 3, 2, { w: 3, floors: 1, color: '#e8e4ee', roof: '#3a3a5a', sign: 'GATE', ac: false });
    m.npc('marisol', 69, 20, { look: LOOK.marisol, dir: 'down', talk: marisol, face: true });
    // orientation trailer
    const ot = big(m, ['trailer'], 63, 16, 5, 3, { sign: 'ORIENTATION', color: '#f4f2f8' });
    doorTo(m, ot, 63, 17, 'construction_orientation', 'entrance');
    m.spawn('fromOrientation', 63, 18, 'down');
    // Bernie's sign forest + phone + pallet bench
    signCheck(m, 's1', 60, 29);
    signCheck(m, 's2', 64, 29);
    P(m, ['sign'], 61, 31, { face: '#ffd0d0' });
    m.check(61, 31, function* (g) { yield g.say(null, ['THIS SIGN HAS NO MESSAGE.', 'IT IS JUST HERE SO THE OTHER SIGNS DON\'T FEEL ALONE. — B.O.']); });
    P(m, ['sign'], 59, 32, { face: '#d0f0ff' });
    m.check(59, 32, function* (g) { yield g.say(null, 'IN CASE OF EMERGENCY, READ THIS SIGN. (Good. You\'re reading it. You\'re already a little calmer. That\'s the whole sign. — B.O.)'); });
    m.phone(70, 30);
    palletBench(m, 68, 31);
    m.check(67, 32, function* (g) { yield g.say(null, ['A stack of pallets, arranged into something that is legally a bench. Somebody put a cushion on it. Somebody loves this bench.', 'It has only been a bench since Tuesday. It remembers you anyway.']); });
    P(m, ['cone'], 59, 19); P(m, ['cone'], 61, 19); P(m, ['cone'], 66, 19);
    P(m, ['bin', 'trashcan'], 70, 27);
    P(m, ['dumpster'], 58, 14);
    m.check(58, 14, function* (g) { yield g.say(null, ['A dumpster full of orientation pamphlets, every one still folded.', 'Except one, which has been unfolded, read, highlighted and folded back very carefully. There is a little D on it.']); });
    // Bernie after orientation, out in the yard with her signs
    m.npc('bernie', 63, 31, { look: LOOK.bernie, dir: 'down', talk: bernieOut, when: s => s.flag('ch6.hardhats') });
    // flagger Phil + the boom gate in the divider gap (x=57, y=22..24)
    m.npc('phil', 59, 21, { look: LOOK.phil, dir: 'left', talk: phil });
    P(m, ['barrier'], 56, 22, { when: s => !s.flag('ch6.hardhats') });
    P(m, ['barrier'], 56, 24, { when: s => !s.flag('ch6.hardhats') });
    m.trigger(56, 21, 2, 4, function* (g) {
      yield g.say('Phil (Flagger)', g.flag('ch6.oriented') ? 'STOP. No hat, no site. Bernie\'s got hats. It\'s the sign, kid, not me.' : 'STOP. Orientation, then a hard hat. White trailer. The sign\'s very firm about it.');
      yield g.walk('player', [[59, 23]]);
    }, { when: s => !s.flag('ch6.hardhats') });

    // ---------------- NW: excavator & dirt
    const ex = big(m, ['excavator'], 10, 10, 4, 2);
    m.check(9, 9, function* (g) { yield g.say(null, ['An excavator. The keys are in it. The keys are always in it.', 'Nobody has ever stolen an excavator. Where would you even go? Slowly, to jail?']); }, { w: 3 });
    big(m, ['dirtpile'], 5, 8, 2, 1, { seed: 3 });
    big(m, ['dirtpile'], 17, 7, 2, 1, { seed: 8 });
    big(m, ['dirtpile'], 15, 14, 2, 1, { seed: 13 });
    m.check(17, 6, function* (g) { yield g.say(null, 'A dirt pile with a shovel planted in the top like a flag. Somebody conquered it at 11:58 and went straight to lunch.'); });
    P(m, ['rock'], 7, 13); P(m, ['rock'], 20, 10); P(m, ['stump'], 4, 15);
    // bulldozer
    big(m, ['bulldozer', 'excavator'], 23, 8, 4, 2, { color: '#4a7ae0' });
    m.check(23, 7, function* (g) { yield g.say(null, 'Written on the blade in marker: DOZY. Underneath, in different handwriting: "she\'s doing her best."'); }, { w: 2 });
    signCheck(m, 's4', 16, 18);

    // ---------------- the dig: drill rig over the shaft
    const rig = big(m, ['drill'], 32, 7, 3, 2);
    m.solid(29, 6, 7, 4); // the shaft itself + rig body
    m.check(29, 10, function* (g) {
      const st = stage(g);
      if (st >= 6) yield g.say(null, 'The drill rig is wrapped in garden twine. Somebody has hung a little birdhouse off the mast.');
      else if (st >= 5) yield g.say(null, 'The rig is shuddering. The cable to the lift cage runs straight down into the dark, swaying.');
      else yield g.say(null, ['A survey drill rig, parked over a hole.', 'The drill bit hanging off the mast is chipped. Where it\'s chipped, it glows a soft, scared green.']);
    }, { w: 7 });
    for (const [cx, cy] of [[27, 11], [37, 11], [27, 6], [37, 6]]) P(m, ['cone'], cx, cy);
    P(m, ['barrier'], 29, 11, { when: s => !s.flag('ch7.done') }); P(m, ['barrier'], 35, 11, { when: s => !s.flag('ch7.done') });
    signCheck(m, 's8', 30, 13);
    const shaft = m.warp(31, 10, 3, 1, 'under_entry', 'fromDrill');
    shaft.when = s => s.flag('ch7.done');
    shaft.blocked = function* (g) {
      const st = stage(g);
      if (st >= 4) {
        yield g.say(null, 'The lift cage is chained shut. Rex has hung four cones and a strongly worded sign off it: NOBODY DOWN THE HOLE. NOT EVEN ME. — REX');
        yield* line(g, 'quack', 'Not yet. Not until we know what Victor wants. The heart is down there and it\'s scared, and scared things bite. I would know. I bit the heron.');
        yield* line(g, 'pip', 'Crane.');
      } else {
        yield g.say(null, ['A lift cage at the lip of the shaft. It goes straight down into the dark.', 'Something down there hums. It sounds like it is trying very hard not to cry.']);
        yield g.say('Shelly', 'Not yet.');
      }
      yield g.walk('player', [[32, 12]]);
    };
    m.spawn('fromUnder', 32, 13, 'down');
    m.npc('june', 28, 13, { look: LOOK.june, dir: 'right', talk: june });
    m.npc('brayden', 37, 15, { look: LOOK.brayden, dir: 'down', talk: brayden, wander: 2 });

    // ---------------- NE: tower crane + scaffold (x 58..71, y 4..11)
    big(m, ['crane'], 65, 9, 2, 1);
    m.check(64, 8, function* (g) { yield g.say(null, ['The tower crane. Way, way up in the little cab, somebody waves.', 'Then they hold up a sandwich and point at it, sadly.']); }, { w: 3 });
    big(m, ['scaffold'], 61, 9, 2, 2);
    P(m, ['sign'], 59, 10, { face: '#fff2b0' });
    m.check(59, 10, function* (g) { yield g.say(null, 'SCAFFOLD ACCESS. PROPERTY OF THE SCAFFOLDING DEPARTMENT. CRANE DEPARTMENT: DO NOT USE THIS LADDER. (We mean it, Lou.)'); });
    m.warp(61, 10, 1, 1, 'construction_crane', 'bottom');
    m.spawn('fromCrane', 61, 11, 'down');
    if (!hasProp('scaffold')) { P(m, ['fenceV'], 60, 9, { h: 3, color: '#b8b8cc' }); P(m, ['fenceV'], 62, 9, { h: 3, color: '#b8b8cc' }); }
    signCheck(m, 's6', 68, 9);
    P(m, ['pipes'], 69, 6, { color: '#c8a070' });
    m.present(70, 9, 'pro_slingshot', 'construction.present.crane');
    m.npc('pigeon212', 66, 5, { enemyArt: ENEMY_ART_IDS.includes('pigeon') ? 'pigeon' : undefined, look: ENEMY_ART_IDS.includes('pigeon') ? undefined : LOOK.lou, dir: 'down', talk: pigeon, wander: 1 });

    // ---------------- west: union break container + supply container
    big(m, ['container', 'building'], 6, 28, 5, 2, { w: 4, floors: 1, color: '#c8483a', roof: '#8a2a22', sign: 'BREAK ROOM', ac: false });
    m.check(4, 28, function* (g) { yield g.say(null, ['The Break Container. Taped inside the door: the union contract, Article 9, highlighted in three colors.', 'Yellow is "breaks." Pink is "more breaks." Green just says "Deb."']); }, { w: 4 });
    P(m, ['picnic'], 9, 31);
    m.npc('deb', 7, 31, { look: LOOK.deb, dir: 'right', talk: deb });
    m.npc('hector', 50, 46, { look: LOOK.hector, dir: 'left', talk: hector });
    big(m, ['container', 'building'], 6, 40, 5, 2, { w: 4, floors: 1, color: '#3a6ab8', roof: '#24427a', sign: 'SUPPLY', ac: false });
    m.npc('walt', 9, 42, { look: LOOK.walt, dir: 'down', talk: walt });
    P(m, ['barrier'], 4, 36);

    // ---------------- center: cones, barriers, Vonda (Gary's jackhammer), surveyor
    for (let x = 9; x <= 29; x += 4) P(m, ['cone'], x, 20);
    for (let x = 36; x <= 42; x += 3) P(m, ['barrier'], x, 27);
    m.npc('vonda', 40, 29, { look: LOOK.vonda, dir: 'down', talk: vonda });
    P(m, ['jackhammer', 'cone'], 41, 29);
    m.check(41, 29, function* (g) { yield g.say(null, 'Gary\'s jackhammer. There\'s a sticky note on it: "TOMORROW." The sticky note is yellowed with age.'); });
    m.npc('pat', 49, 18, { look: LOOK.pat, dir: 'left', talk: pat });
    P(m, ['tripod', 'lamp'], 48, 18);
    m.check(48, 18, function* (g) { yield g.say(null, 'A survey tripod. The little bubble in the level is drifting, very slowly, toward the park.'); });
    signCheck(m, 's3', 34, 21);
    // porta-potties
    P(m, ['portapotty', 'vending'], 54, 31, { color: '#3a7ae0' });
    P(m, ['portapotty', 'vending'], 56, 31, { color: '#3a7ae0' });
    m.check(54, 31, function* (g) {
      const st = stage(g);
      if (st >= 7) yield g.say(null, ['Vacant.', 'A note on the seat: "Gone to the parade. — The Voice."']);
      else if (st === 5) yield g.say(null, ['A voice from inside: "Occupied. I felt that shake. I\'m safer in here."', '"This is the most inspected room on site. B.O. said so."']);
      else if (st >= 4) yield g.say(null, ['A voice from inside: "Occupied."', '"...Is it still the Wildlife Delay? Then I\'m staying."']);
      else yield g.say(null, ['Occupied.', 'A voice from inside: "Occupied."', 'It sounds like it has been a long week in there.']);
    });
    m.check(56, 31, function* (g) {
      if (!g.flag('construction.portaSign')) { yield g.say(null, 'Taped to the door, a sign: "PLEASE WASH YOUR HANDS. YOUR HANDS WORK SO HARD FOR YOU." — B.O.'); g.set('construction.portaSign'); }
      else yield g.say(null, 'Vacant. You decide you\'re good, actually.');
    });
    // dump truck + mixer (Rosa)
    big(m, ['dumptruck', 'pickup'], 15, 37, 3, 2, { color: '#f2a23a' });
    m.check(14, 36, function* (g) { yield g.say(null, 'A dump truck. In the bed, a single dandelion is growing out of the dirt. Nobody has the heart to dump it.'); }, { w: 3 });
    big(m, ['cementmixer', 'pickup'], 22, 43, 3, 2, { color: '#e8e4ee' });
    m.npc('rosa', 25, 44, { look: LOOK.rosa, dir: 'left', talk: rosa });

    // ---------------- south: pipes, pallets, food truck
    big(m, ['pipes'], 9, 48, 3, 1);
    big(m, ['pipes'], 15, 49, 3, 1, { color: '#a8a4b8' });
    m.check(8, 47, function* (g) { yield g.say(null, 'Concrete pipes. You can see right through them. At the other end of one, a cat is looking back at you. It does not blink first.'); }, { w: 3 });
    m.present(12, 50, 'feast', 'construction.present.pipes');
    P(m, ['pallets', 'crate'], 22, 49); P(m, ['pallets', 'crate'], 24, 50);
    signCheck(m, 's7', 26, 47);
    big(m, ['foodtruck', 'pickup'], 31, 44, 4, 2, { color: '#e84a52', text: 'THE LUNCH BOX' });
    m.npc('kev', 31, 46, { look: LOOK.kev, dir: 'down', talk: kev });
    palletBench(m, 35, 48);
    m.phone(37, 48);

    // ---------------- warehouse B
    const wh = big(m, ['warehouse', 'building'], 44, 41, 14, 6, { w: 14, floors: 2, color: '#8a90a4', roof: '#5a5e72', sign: 'WAREHOUSE B', ac: true, doorAt: 0.5 });
    const whDoor = doorTo(m, wh, 44, 42, 'construction_warehouse', 'entrance');
    whDoor.when = s => s.flag('ch6.rexBeaten') || s.flag('ch6.done');
    whDoor.blocked = function* (g) {
      yield g.say(null, ['Locked. A sign on the door: WAREHOUSE B — AUTHORIZED PERSONNEL ONLY.', 'Underneath, handwritten: "and the duck, I guess."']);
      yield* line(g, 'hazel', 'The DUCK. Shelly. The duck! Who has the key? Somebody here always has the key.');
      if (g.flag('ch6.hardhats')) yield g.objective('Get the warehouse key from Foreman Rex (site office, southeast).');
    };
    m.spawn('fromWarehouse', 44, 43, 'down');
    signCheck(m, 's5', 38, 44);
    P(m, ['barrier'], 52, 44);

    // ---------------- SE: Rex's site office
    const so = big(m, ['trailer'], 64, 43, 5, 3, { sign: 'SITE OFFICE', color: '#e8e4ee' });
    doorTo(m, so, 64, 44, 'construction_trailer', 'entrance');
    m.spawn('fromTrailer', 64, 45, 'down');
    P(m, ['pickup'], 69, 47, { color: '#f4f4f4' });
    m.check(68, 47, function* (g) { yield g.say(null, 'Rex\'s pickup. On the dashboard: nine empty coffee cups, arranged by size. A nest of a man.'); }, { w: 2 });
    P(m, ['cone'], 60, 47); P(m, ['cone'], 61, 49);
    m.present(70, 50, 'sports_socks', 'construction.present.office');

    // ---------------- crowds, critters, clutter
    dressConstruction(m);

    // ---------------- enemies (Lv 15-19)
    // fixed foes only, each with an encounter id (so every fight gets the site backdrop)
    siteFoes(m, [
      ['cone', 12, 16, 'construction_cones'], ['jackhammer', 22, 15, 'construction_demo'], ['tape', 6, 18, 'construction_tapes'],
      ['hardhat', 18, 18, 'construction_conehat', 4],
      ['tape', 40, 21, 'construction_tapes'], ['cone', 45, 17, 'construction_cones'], ['hardhat', 48, 25, 'construction_hardhats', 4],
      ['dustbunny', 15, 34, 'construction_bunnies', 2],
      ['jackhammer', 28, 30, 'construction_crew'],
      ['cone', 49, 36, 'construction_conehat'],
      ['tape', 60, 37, 'construction_tapes'], ['dustbunny', 63, 38, 'construction_dust', 2],
      ['mixer', 18, 46, 'construction_mix', 2], ['dustbunny', 66, 6, 'construction_bunnies', 2],
    ], { when: s => !s.flag('ch8.done') });   // once it's a garden, the equipment stops picking fights

    // ---------------- links
    m.spawn('fromCity', 76, 22, 'left');
    m.warp(79, 19, 1, 8, 'city', 'fromConstruction');
    m.start(70, 22, 'left');
    m.onEnter(arrival);
  },
});
