// BONUS 1, part 2 — PUTT-PUTT PURGATORY: The Back Nine + Hole 18 (the pirate ship).
// Loaded from bonus_minigolf.js (which registers the shared bonus_golf_* items/enemies/encounters).
//   bonus_minigolf_back   spawns: fromFront (south edge, via the windmill tunnel), fromShip
//   bonus_minigolf_ship   spawns: entrance
// Puzzles:
//   A. Hole 11 loop-de-loop: putt a party member through it at "Medium-and-a-bit" -> bonus.golf.loop
//      (the castle drawbridge over the moat comes down).
//   B. Holes 15-17: sink a golf ball in each cup (bonus.golf.cup1..3) -> bonus.golf.plank (gangplank down).
//      Balls: bonus.golf.ball1 (front nine), ball2 (Cousin Gordon, the water hazard), ball3 (Kenneth the crow).
// Boss: Captain Mulligan (bonus_golf_mulligan) -> bonus.golf.captain, bonus.golf.reward (putter), bonus.golf.done
import { defineMap } from '../world/map.js';
import { T } from '../art/terrain.js';
import { ENEMY_ART_IDS } from '../art/enemies.js';
import { register, ITEMS, ENEMIES, ENCOUNTERS } from '../game/data/registry.js';
import { has, P, PA, PS, gate, shell, wallArt, treeBorder, LOOKS } from './bonus_common.js';

// ===================================================================== data
register(ITEMS, {
  bonus_golf_putter: {
    name: `Captain Mulligan's Putter`, kind: 'gear', price: 0,
    stats: { off: 14, luck: 5 },
    desc: `A brass-headed putter with a foam cutlass duct-taped to the shaft. Engraved: "FOR MY FIRST AUDIENCE IN NINE YEARS. YARR." Anyone can swing it. Everyone does, a little dramatically.`,
  },
});

const mv = (w, name, text, kind, o = {}) => ({ w, name, text, kind, ...o });
register(ENEMIES, {
  bonus_golf_parrot: {
    name: 'Polly-Gone', art: 'pigeon',
    lv: 11, hp: 120, pp: 0, off: 26, def: 16, spd: 24, guts: 8, luck: 10,
    exp: 150, coins: 20,
    moves: [
      mv(3, 'Peck Of The Sea', `{user} pecked {target} with a beak that is mostly hinge!`, 'damage', { power: 1, target: 'one' }),
      mv(2, 'Repeat After Me', `{user} repeated the last thing {target} said, but meaner.`, 'status', { status: 'embarrassed', chance: 0.4, target: 'one' }),
      mv(1, 'Squawk On A Loop', `{user} squawked "PIECES OF EIGHT" eight times. Everyone lost count. Everyone lost focus.`, 'status', { status: 'distracted', chance: 0.35, target: 'all' }),
      mv(1, 'Sit On Shoulder', `{user} returned to the Captain's shoulder and sat there, emotionally.`, 'nothing'),
    ],
    drops: [{ item: 'crumbs', chance: 0.3 }],
    flavor: `An animatronic parrot. Under the paint it is a real pigeon who took the job in 2011 "for the exposure."`,
    defeat: `{user} flapped up to a rafter and said "pieces of eight" quietly to itself, as a treat.`,
  },
  bonus_golf_mulligan: {
    name: 'Captain Mulligan', the: false, art: ENEMY_ART_IDS.includes('mulligan') ? 'mulligan' : 'manager',   // 'mulligan' requested from enemy art; gnorman read as the Ch2 boss
    lv: 13, hp: 950, pp: 16, off: 34, def: 26, spd: 18, guts: 14, luck: 12,
    exp: 1250, coins: 210,
    moves: [
      mv(3, 'Foam Cutlass', `{user} swung his foam cutlass at {target} with nine years of pent-up stagecraft!`, 'damage', { power: 1.35, target: 'one' }),
      mv(2, 'Cannon (Confetti)', `{user} fired the confetti cannon. It still had confetti in it. It had SO much confetti in it.`, 'damage', { power: 0.85, target: 'all', status: 'distracted', chance: 0.2 }),
      mv(2, 'Yarr— Yarr— Yarr—', `{user} got stuck on "Yarr." It went on for a while. Things got weird.`, 'status', { status: 'weird', chance: 0.4, target: 'all' }),
      mv(1, 'Walk The Plank', `{user} made everyone walk an imaginary plank. Everyone slowed down to be careful.`, 'debuff', { stat: 'spd', amount: 1, target: 'all' }),
      mv(1, 'Sea Shanty', `{user} sang the first verse of a sea shanty. Only the first verse. Again. Everyone got drowsy.`, 'status', { status: 'dozing', chance: 0.3, target: 'all' }),
      mv(1, 'Squawk For Polly', `{user} whistled for his parrot. Polly-Gone flapped in, on cue for once.`, 'call', { call: 'bonus_golf_parrot' }),
      mv(1, 'WD-40', `{user} oiled his own elbow mid-show. He looked refreshed.`, 'heal', { power: 0.12, target: 'self' }),
    ],
    drops: [{ item: 'sundae', chance: 1.0 }, { item: 'gold_bowtie', chance: 0.25 }],
    flavor: `Animatronic. Pirate. Captain of Hole 18 since 1991. His beard is a mop head. His show runs four minutes. He has not had an audience since June 2016.`,
    intro: `THE SHOW HAS ENTERED: DUEL MODE. Captain Mulligan drew his foam cutlass. His eyes lit up. He looked happier than he had in nine years.`,
    defeat: `{user} lowered his cutlass, bowed deeply, and creaked: "...and THAT, me hearties, is the end of the show."`,
    boss: true, bg: 'suburb', music: 'boss',
  },
});

register(ENCOUNTERS, {
  bonus_golf_mulligan: { enemies: ['bonus_golf_parrot', 'bonus_golf_mulligan'], bg: 'suburb', music: 'boss', boss: true, canRun: false },
});

// ===================================================================== helpers
const say = (g, who, text) => g.say(who, text);
function* chime(g, id, text) { if (g.inParty(id)) yield g.say(g.name(id), text); }
const look = (m, x, y, text, o = {}) => m.check(x, y, function* (g) { yield g.say(null, text); }, o);
// a sign (prop + examine); text may be a string, array, or a generator for flag-dependent signs
function sign(m, x, y, text, o = {}) {
  P(m, o.prop || 'sign', x, y, o.propOpts || {});
  if (typeof text === 'function') m.check(x, y, text);
  else m.check(x, y, function* (g) { yield g.say(null, text); });
}
const balls = g => g.count('bonus_golf_ball');
const cupsDone = s => s.flag('bonus.golf.cup1') && s.flag('bonus.golf.cup2') && s.flag('bonus.golf.cup3');

// rough & decorative scatter (only on free tiles; never solid)
function scatter(m, names, pts) { pts.forEach(([x, y], i) => P(m, names[i % names.length], x, y, { solid: false, seed: x * 13 + y })); }

// ===================================================================== puzzle A — the loop-de-loop
function* loopScript(g) {
  if (g.flag('bonus.golf.loop')) {
    yield g.say(null, `The Loop-de-Loop of Destiny. It's still humming faintly from the last putt. Across the moat, the castle drawbridge is down.`);
    yield* chime(g, 'spike', `I'd go around again. For the crowd. There is no crowd. I'd still do it.`);
    return;
  }
  if (!g.flag('bonus.golf.loopSeen')) {
    g.set('bonus.golf.loopSeen');
    yield g.say(null, [
      `HOLE 11: THE LOOP-DE-LOOP OF DESTINY. A full vertical loop of fiberglass track, painted like a rainbow that lost a bet.`,
      `The exit chute points straight across the moat, at a big red lever inside the castle gate. Someone built this course with a lot of confidence.`,
      `There are no golf balls here. There is a rack of rusty putters. You are, technically, a group of round-ish animals.`,
    ]);
    yield* chime(g, 'pip', `Shelly. Shelly. We don't need a ball. We ARE the ball. I've been waiting my whole life for someone to say that so I'm saying it.`);
  }
  const who = [['shelly', 'Shelly']];
  if (g.inParty('spike')) who.push(['spike', 'Spike']);
  if (g.inParty('pip')) who.push(['pip', 'Pip']);
  if (g.inParty('hazel')) who.push(['hazel', 'Hazel']);
  const opts = who.map(w => g.name(w[0])).concat(['Never mind']);
  const pick = yield g.ask('Who gets putted through the loop?', opts);
  if (pick >= who.length) { yield g.say(null, `You decide to think about it. The loop waits. The loop has been waiting since 2016. It's fine.`); return; }
  const [id] = who[pick];
  const nm = g.name(id);
  if (id === 'hazel') {
    yield g.say('Hazel', `Okay. Okay okay. I'll curl up. I'm curling. Am I round? Tell me I'm round.`);
    yield g.say(null, `Hazel is not round. Hazel is a squirrel shaped like an exclamation point. She uncurls on her own after two seconds.`);
    yield g.say('Hazel', `I CAN'T. My tail sticks out. It's a whole extra squirrel back there. Pick someone spherical.`);
    return;
  }
  if (id === 'shelly') yield g.say(null, `Shelly tucked her head, arms and legs into her shell. "Ready," said the shell.`);
  if (id === 'spike') yield g.say('Spike', [`Fine. I've been a ball professionally. Westminster, 2017. Floor routine. Ask anyone.`, `Hold the putter by the end that isn't pointed at me.`]);
  if (id === 'pip') yield g.say('Pip', `YES. Finally. I've been training for this in a wheel for three years. Every hamster's dream is a loop that goes somewhere.`);
  const power = yield g.ask(`How hard do you putt ${nm}?`, ['Gentle', 'Medium', 'Medium-and-a-bit', 'Hard', `Pip's Recommendation`]);
  g.set('bonus.golf.loopTries', (g.state.flags['bonus.golf.loopTries'] || 0) + 1);
  g.sfx('blip', 1.4);
  if (power === 0) {
    yield g.say(null, `*tap.* ${nm} rolled about a foot, stopped politely at the base of the loop, and rolled back.`);
    if (id === 'shelly') yield g.say('Shelly', `...Again.`);
    else yield g.say(nm, `That wasn't a putt. That was a suggestion.`);
  } else if (power === 1) {
    yield g.say(null, `*tock.* ${nm} rolled up the loop, three-quarters of the way around, and hung upside down at the very top for a long, quiet moment.`);
    yield g.say(null, `${nm} had time to consider a lot of things up there. Then ${nm} rolled back down the way they came.`);
    yield* chime(g, 'quack', `...So close. It was so close. Wasn't it? It looked close.`);
  } else if (power === 3) {
    yield g.shake(0.3);
    yield g.say(null, [`*TONK.* ${nm} went around the loop so fast the loop whistled, shot off the exit ramp, missed the lever completely,`,
      `bounced off the concrete dinosaur, and landed back at the tee. The dinosaur did not react. Nobody ever asks the dinosaur how it feels.`]);
    yield g.say(nm, `I'm fine. I saw the whole course. It's worse from above.`);
  } else if (power === 4) {
    if (g.inParty('pip')) yield g.say('Pip', `Hardest possible. Then a little harder. Then close your eyes. Trust me. This is going to work.`);
    else yield g.say(null, `You can hear Pip's recommendation in your heart even though Pip isn't here. It says: as hard as possible.`);
    yield g.shake(0.5);
    yield g.say(null, `*KRAKK.* ${nm} left the loop at a speed no fiberglass was designed for, sailed over the castle, the moat and most of the course, and landed in the water hazard. *SPLOOSH.*`);
    yield g.say(null, `The water hazard took this personally.`);
    const r = yield g.battle('bonus_golf_mowing', { canLose: true });
    if (r === 'lose') { g.heal(); yield g.say(null, `Everyone was fished out of the pond by a very patient turtle and set on the grass to dry. HP restored. Pride, less so.`); }
    yield g.say(null, `${nm} climbed back to the tee, dripping.`);
    if (g.inParty('pip')) yield g.say('Pip', `Okay. That was a learning experience. What we learned is it works, we just aimed it at a pond.`);
  } else {
    // power === 2: the right answer
    yield g.say(null, `*tunk.* Just a little more than you'd think.`);
    yield g.say(null, `${nm} rolled up the loop, over the top, around and down, picked up speed on the exit ramp, and sailed over the moat in a beautiful, gentle arc...`);
    yield g.shake(0.3);
    yield g.say(null, `...and bonked squarely into the big red lever inside the castle gate. *KA-CHUNK.*`);
    g.set('bonus.golf.loop');
    yield g.shake(0.6);
    yield g.say(null, `With a groan of old chains and an awful lot of rust, the castle drawbridge came down over the moat. Somewhere a recorded trumpet played two notes of a fanfare and gave up.`);
    if (id === 'shelly') yield g.say('Shelly', `...I was a ball. I'd do it again. Not today.`);
    if (id === 'spike') yield g.say('Spike', `Ten out of ten. The judges are weeping. I am the judges.`);
    if (id === 'pip') yield g.say('Pip', `I TOLD you. I told everyone. Nobody listens to the hamster and the hamster was right about the loop.`);
    yield g.say(null, `${nm} walked back across the lowered drawbridge, slightly dizzy, to rejoin the group.`);
    yield* chime(g, 'hazel', `Brenda K. would be proud. I don't know Brenda K. I feel like I know her now.`);
    return;
  }
  // after a miss, nudge toward the records board
  const tries = g.state.flags['bonus.golf.loopTries'] || 0;
  if (tries === 2) yield* chime(g, 'hazel', `Wait. Wait wait. The records board by the bench. It had a quote on it for this hole. Somebody named Brenda. Brenda knew something.`);
  else if (tries >= 3) yield g.say(null, `(The COURSE RECORDS board by the bench has one name on it for Hole 11. It has been bragging about her since 1997.)`);
}

// ===================================================================== puzzle B — the three cups
const CUPS = {
  1: { hole: 15, name: 'Mount Par-suvius', sink: [`The ball rolled up the side of the volcano, teetered at the crater, and dropped in.`, `Deep inside the volcano, something went *bloop*. A puff of orange crepe paper rose out of the top. The volcano is satisfied.`] },
  2: { hole: 16, name: `Grandma's Cottage`, sink: [`The ball rolled up the garden path, through the little door, and into Grandma's cottage.`, `A recorded voice from inside: "Oh! Company! I just put the kettle on!" The kettle does not exist. Grandma does not exist. It still felt nice.`] },
  3: { hole: 17, name: 'The Gauntlet', sink: [`The ball bounced off a speed bump, a rubber tire, two barrels and a cone, lost almost all hope, and then fell in anyway.`, `A small bell rang somewhere. HOLE 17: PAR. The first par on Hole 17 since a family from Ohio in 2004.`] },
};
function cupScript(n) {
  return function* (g) {
    const c = CUPS[n];
    if (g.flag('bonus.golf.cup' + n)) {
      yield g.say(null, `HOLE ${c.hole}: ${c.name.toUpperCase()}. There's a golf ball in the cup. It looks like it's staying.`);
      return;
    }
    if (balls(g) <= 0) {
      const hints = [];
      if (!g.flag('bonus.golf.ball1')) hints.push(`somewhere on the Front Nine`);
      if (!g.flag('bonus.golf.ball2')) hints.push(`at the water hazard, where a very old turtle is sitting on a lot of them`);
      if (!g.flag('bonus.golf.ball3')) hints.push(`up north, where a crow is "collecting" one`);
      yield g.say(null, [`HOLE ${c.hole}: ${c.name.toUpperCase()}. The cup is empty. A little sign on the flagstick says "BALL REQUIRED. PUTTER OPTIONAL. HOPE ENCOURAGED."`,
        hints.length ? `You don't have a golf ball. (Golf balls: ${hints.join('; ')}.)` : `You don't have a golf ball. You've used them all. Every cup that needs one should have one.`]);
      return;
    }
    const r = yield g.ask(`Putt a golf ball into Hole ${c.hole}?`, ['Putt', 'Not yet']);
    if (r !== 0) return;
    g.take('bonus_golf_ball');
    yield g.say(null, `Shelly lined up the putt. Slowly. Extremely slowly. A cloud went by. ...*tok.*`);
    yield g.say(null, c.sink);
    g.set('bonus.golf.cup' + n);
    if (cupsDone(g.state)) {
      yield g.wait(0.3);
      yield g.shake(0.6);
      g.set('bonus.golf.plank');
      yield g.say(null, `Up north, over the lagoon, something huge creaked. The pirate ship's gangplank came down with a sound like a long, relieved sigh.`);
      yield* chime(g, 'spike', `Three for three. If anyone asks, I was the one who believed.`);
    } else {
      const left = [1, 2, 3].filter(i => !g.flag('bonus.golf.cup' + i)).length;
      yield g.say(null, `(${left} more cup${left > 1 ? 's' : ''} to go. The pirate ship's gangplank twitched, hopefully.)`);
    }
  };
}

// ===================================================================== MAP — THE BACK NINE
defineMap('bonus_minigolf_back', {
  name: 'Putt-Putt Purgatory — The Back Nine', w: 56, h: 44, music: 'minigolf', ground: T.GRASS,
  build(m) {
    // ---------------- terrain
    // putting greens (striped lawn) — one per hole
    m.rect(T.LAWN, 3, 31, 13, 10);   // 10 clown
    m.rect(T.LAWN, 3, 23, 15, 7);    // 11 loop
    m.rect(T.LAWN, 37, 34, 16, 7);   // 12 dinosaur
    m.rect(T.LAWN, 20, 14, 16, 6);   // 13 castle courtyard
    m.rect(T.LAWN, 3, 4, 13, 13);    // 15 volcano
    m.rect(T.LAWN, 38, 3, 15, 9);    // 16 cottage
    m.rect(T.LAWN, 38, 13, 15, 6);   // 17 gauntlet
    // the moat (castle, Hole 13) — full width; crossing only by the drawbridge
    m.rect(T.WATER, 1, 20, 54, 2);
    m.rect(T.WOOD, 27, 20, 2, 2);
    // water hazard (Hole 14)
    m.ellipse(T.WATER, 45, 28.5, 6.5, 3.6);
    m.ellipse(T.SAND, 37.5, 31, 2.2, 1.4);   // a bunker, for realism
    // the lagoon around the pirate ship (Hole 18)
    m.rect(T.WATER, 20, 3, 16, 10);
    m.rect(T.WOOD, 27, 9, 1, 4);             // gangplank
    // volcano soil
    m.ellipse(T.SOIL, 9.5, 10.5, 3.5, 2.6);
    // concrete walkways
    m.path(T.PLAZA, [[27.5, 43], [27.5, 22]], 2);
    m.path(T.PLAZA, [[27.5, 19], [27.5, 13.5]], 2);
    m.rect(T.PLAZA, 21, 33, 13, 7);                   // the hub
    m.path(T.PLAZA, [[21, 36], [16, 36]], 2);          // -> hole 10
    m.path(T.PLAZA, [[22, 33], [17, 27]], 2);          // -> hole 11
    m.path(T.PLAZA, [[33, 36], [37, 37]], 2);          // -> hole 12
    m.path(T.PLAZA, [[29, 24], [36, 25]], 2);          // -> hole 14
    m.path(T.PLAZA, [[26, 16], [16, 12]], 2);          // -> hole 15
    m.path(T.PLAZA, [[29, 16], [38, 15]], 2);          // -> hole 17
    m.path(T.PLAZA, [[37, 14], [44, 10]], 2);          // -> hole 16
    m.path(T.PLAZA, [[16, 13], [24, 13], [27, 13]], 1.5);

    // ---------------- border (trees) — gap at the south for the windmill tunnel
    treeBorder(m, [{ side: 's', from: 26, to: 29 }]);
    P(m, 'pine', 24, 43, { seed: 4 }); P(m, 'pine', 31, 43, { seed: 8 });
    m.warp(26, 43, 4, 1, 'bonus_minigolf_front', 'fromBack');
    m.spawn('fromFront', 27, 40, 'up');
    m.start(27, 40, 'up');
    sign(m, 25, 41, `↓ FRONT NINE (VIA THE WINDMILL TUNNEL). The windmill is still going round behind you. You can hear it. It sounds like a very tired clock.`);

    // ---------------- THE HUB (bench, phone, records)
    m.bench(24, 38);
    m.phone(32, 38);
    P(m, 'lamp', 21, 33); P(m, 'lamp', 33, 33); P(m, 'lamp', 21, 39); P(m, 'lamp', 33, 39);
    P(m, 'trashcan', 22, 38);
    look(m, 22, 38, `A trash can with a little roof on it. Inside: four scorecards, a single flip-flop, and a sense that the summer of 2016 ended abruptly.`);
    P(m, 'umbrellatable', 31, 35, { color: '#e04a50' });
    look(m, 31, 35, `A patio table with a striped umbrella. Somebody left a half-finished game of tic-tac-toe in ketchup on it. X was winning. X will always be winning.`);
    P(m, 'cart', 30, 40, { color: '#f2c43a' });
    look(m, 30, 40, [`A shopping cart with a cardboard sign zip-tied to it: "BACK NINE BEVERAGE CART. COLD DRINKS · $2." Current stock: one (1) lemon.`, `The lemon has been here long enough to have opinions.`]);
    P(m, 'noticeboard', 24, 34);
    m.check(24, 34, function* (g) {
      yield g.say(null, [
        `COURSE RECORDS (BACK NINE). Hand-lettered. Faded. Laminated twice.`,
        `HOLE 10 — "DUSTIN, AGE 7." HE CRIED. HE WON. BOTH THINGS ARE TRUE.`,
        `HOLE 11 — BRENDA K., 1997: HOLE-IN-ONE. "JUST A LITTLE MORE THAN YOU THINK."`,
        `HOLE 12 — GREG. STILL IN PROGRESS. (PLEASE DO NOT DISTURB GREG.)`,
        `HOLE 17 — PAR (2): THE HENDERSONS OF DAYTON, OHIO, 2004. WE THINK ABOUT THEM A LOT.`,
        `HOLE 18 — "NOBODY HAS EVER BEATEN THE CAPTAIN." — THE CAPTAIN`,
      ]);
      yield* chime(g, 'hazel', `"Just a little more than you think." That's how I bury acorns. That's how I bury ALL my acorns. Brenda gets it.`);
    });
    P(m, 'sign', 30, 34);
    m.check(30, 34, function* (g) {
      yield g.say(null, [`WELCOME TO THE BACK NINE. HOLES 10-18.`, `PLEASE REPLACE ALL DIVOTS. (THERE ARE NO DIVOTS. IT IS CARPET.) (PLEASE REPLACE THEM ANYWAY.)`,
        `NO RUNNING. NO CLIMBING THE DINOSAUR. NO ASKING THE DINOSAUR HOW IT FEELS.`]);
    });
    P(m, 'flowerpot', 23, 33); P(m, 'flowerpot', 31, 33);
    scatter(m, ['flowers', 'tuft', 'daisies'], [[20, 35], [34, 34], [20, 38], [34, 39]]);
    P(m, 'papers', 26, 36, { solid: false });
    look(m, 26, 36, `A soggy scorecard. Under PLAYER 1 someone wrote "DAD" and under PLAYER 2 "ALSO DAD (LEFT HANDED)". Both Dads lost.`);
    P(m, 'balloons', 23, 40, { colors: ['#e04a50', '#f2c43a', '#5a9ad0'] });
    look(m, 23, 40, `Three helium balloons tied to the railing. They've been here so long they've stopped trying to float and now just sort of hover, sadly, at chest height.`);

    // Tanner, the Back Nine Marshal
    m.npc('bonus_golf_tanner', 29, 37, {
      look: { ...LOOKS.teen, hat: 'cap', hatColor: '#3a8a5a', shirt: '#3a8a5a', accent: '#f6f0e2', accentStyle: 'badge' }, wander: 1,
      talk: function* (g) {
        if (g.flag('bonus.golf.done')) {
          yield g.say('Tanner', [`You beat the Captain? You FINISHED THE COURSE? I have to write this down. Where's my— I don't have a pencil. I've never had a pencil. I'm the marshal.`,
            `Nine years I've been marshalling this course. You're the first group I've ever been able to say "nice round" to. Nice round. ...Wow. That felt good.`]);
          return;
        }
        if (!g.flag('bonus.golf.metTanner')) {
          g.set('bonus.golf.metTanner');
          yield g.say('Tanner', [`Oh! Players! Welcome to the back nine. I'm Tanner. I'm the Course Marshal. Technically the course closed in 2016.`,
            `I keep coming in because Dakota keeps coming in. Dakota keeps coming in because I do. We've never discussed it. Anyway: pace of play is zero. I'm keeping it there.`]);
          yield* chime(g, 'spike', `Nine years at a closed course. Even I retired, and I had a fan club.`);
          yield g.say('Tanner', `Ten in March. They still pay me, I think? Something goes into my account. I'm afraid to look at what.`);
        }
        if (!g.flag('bonus.golf.loop')) {
          yield g.say('Tanner', [`So the back nine's kind of a puzzle now. Drawbridge on the castle's up. Lever's inside. The only thing that ever hit that lever was a ball off the Hole 11 loop.`,
            `No balls left out here, though. The crow got 'em. And the turtle. Between the two of them they've got like every golf ball in the county.`]);
          if ((g.state.flags['bonus.golf.loopTries'] || 0) >= 2) yield g.say('Tanner', `Have you checked the records board? Brenda K. Hole 11. That lady knew the loop.`);
        } else if (!g.flag('bonus.golf.plank')) {
          yield g.say('Tanner', [`Drawbridge is DOWN? Somebody write that down. Not me. I've never had a pencil. Big day for the back nine.`,
            `Next thing: the ship's gangplank. It only comes down when holes 15, 16 and 17 all have a ball in the cup. Captain's rules. He's very strict about it. He's a robot.`]);
        } else {
          yield g.say('Tanner', `Gangplank's down. The Captain's waiting. Go see him. Please. He's been doing his show for nobody for nine years and I've been listening to it through the hull. I know it by heart. I'll be honest, the second verse is rough.`);
        }
      },
    });
    // a pigeon working the empty patio
    m.npc('bonus_golf_patiopigeon', 33, 40, {
      critter: 'sparrow', wander: 2,
      talk: function* (g) { yield g.say(null, `A sparrow is going over the patio inch by inch looking for fries. It has found three fries since 2016. It considers this a career.`); },
    });

    // ---------------- HOLE 10: THE CLOWN'S MOUTH (south-west)
    for (let x = 3; x <= 13; x += 2) P(m, 'fence', x, 30, { w: 2, dx: -8, color: '#f6f0e2' });
    m.solid(3, 30, 12, 1);
    P(m, 'tent', 9, 36, { color: '#e04a50' });
    P(m, 'balloons', 7, 35, { colors: ['#f2c43a', '#5a9ad0', '#50a060'] }); P(m, 'balloons', 11, 35, { colors: ['#e04a50', '#f4a2c2'] });
    m.check(8, 36, function* (g) {
      if (!g.flag('bonus.golf.clown')) {
        g.set('bonus.golf.clown');
        yield g.say(null, [`HOLE 10: THE CLOWN'S MOUTH. A little big-top tent with a clown face painted over the flap. The flap is the mouth. You putt into the mouth, and it laughs.`,
          `You walk up to the mouth. It laughs. "HA. HA. HA." It's been laughing since 1991. It sounds so tired.`]);
        yield* chime(g, 'quack', `...I don't like it. I don't like it at all. Can we be quick here.`);
        yield* chime(g, 'shelly', `It's doing its best.`);
      } else yield g.say(null, `"HA. HA. HA." The clown would like you to know that it is having a wonderful time.`);
    }, { w: 3 });
    sign(m, 15, 32, `HOLE 10: THE CLOWN'S MOUTH. PAR 2. PLEASE DO NOT FEED THE CLOWN. THE CLOWN IS NOT HUNGRY. THE CLOWN HAS NEVER BEEN HUNGRY.`);
    P(m, 'flagpole', 13, 38, { colors: ['#e04a50'] });
    look(m, 13, 38, `The flag for Hole 10. The cup under it is full of rainwater and a single gummy worm, which has become part of the ecosystem.`);
    P(m, 'crate', 4, 37); P(m, 'crate', 4, 38, { stack: true });
    look(m, 4, 37, `A crate labeled "SPARE CLOWN NOSES (48)". It contains 47 clown noses. Nobody wants to know about the 48th.`);
    m.present(4, 33, 'sweatband', 'bonus.golf.b1');
    scatter(m, ['daisies', 'flowers', 'clover', 'tuft'], [[6, 32], [11, 33], [6, 39], [11, 39], [14, 35]]);
    P(m, 'bush', 3, 40, { seed: 2 }); P(m, 'bush', 15, 40, { seed: 5 });
    m.npc('bonus_golf_snail', 7, 39, {
      critter: 'snail', wander: 1,
      talk: function* (g) {
        yield g.say(null, `A snail is crossing the green of Hole 10. It started in June.`);
        yield* chime(g, 'shelly', `Take your time.`);
      },
    });

    // ---------------- HOLE 11: THE LOOP-DE-LOOP (west, south of the moat)
    m.ellipse(T.CONCRETE, 10.5, 26.5, 3.2, 2.2);
    m.ellipse(T.LAWN, 10.5, 26.5, 1.6, 1.0);
    P(m, 'scaffold', 10, 27);
    P(m, 'slide', 7, 28, { solid: true });
    P(m, 'slide', 14, 28, { solid: true });
    m.check(9, 27, loopScript, { w: 3 });
    P(m, 'barrel', 4, 25, { color: '#8a5a3c' });
    m.check(4, 25, function* (g) {
      yield g.say(null, [`A barrel full of rusty putters. Each one is a slightly different length, and every one of them is wrong for you.`,
        `There's a laminated note taped to the side: "HOLE 11 TIP FROM STAFF: IF IT DOESN'T GO AROUND, YOU WEREN'T BRAVE ENOUGH. IF IT GOES TO THE POND, YOU WERE TOO BRAVE."`]);
    });
    sign(m, 16, 24, `HOLE 11: THE LOOP-DE-LOOP OF DESTINY. PAR 3. EXIT CHUTE AIMED AT CASTLE LEVER (HOLE 13) FOR "SYNERGY." The word synergy has been underlined twice by someone who was proud of it.`);
    P(m, 'flamingo', 5, 28); P(m, 'flamingo', 16, 28);
    look(m, 5, 28, `A plastic flamingo, standing guard at the loop. It has seen everything. It has seen Brenda K.`);
    look(m, 16, 28, `A plastic flamingo with a tiny visor. A sun-faded sticker on its leg says "STAFF."`);
    scatter(m, ['tuft', 'clover', 'flowers'], [[3, 24], [13, 24], [7, 24], [17, 29], [3, 29]]);
    m.enemy('bonus_golf_scorecard', 18, 26, { encounter: 'bonus_golf_paper', wander: 2 });

    // ---------------- HOLE 12: THE DINOSAUR (south-east) — Greg
    for (let x = 37; x <= 51; x += 2) if (x !== 37) P(m, 'fence', x, 33, { w: 2, dx: -8, color: '#f6f0e2' });
    m.solid(39, 33, 14, 1);
    P(m, 'crane', 46, 38);
    m.check(45, 38, function* (g) {
      yield g.say(null, [`A twelve-foot brontosaurus. If you squint, it's a decommissioned construction crane with a dinosaur face bolted to the end of the arm. If you don't squint, it's also that.`,
        `You can tell it used to be a crane. It knows you can tell. One eye has been repainted by somebody who was not, primarily, a painter.`,
        `Its tail forms a bridge over the Hole 12 green. A plaque at its feet: "GERTRUDE. PLEASE DO NOT CLIMB GERTRUDE."`]);
      if (g.flag('bonus.golf.loop')) yield g.say(null, `There's a fresh scuff on Gertrude's flank, about the size of a party member. Gertrude has not mentioned it.`);
      yield* chime(g, 'pip', `Imagine her as a business. Gertrude's. Dinosaur-themed smoothies. Under her. In the shade. I'm writing it down.`);
    }, { w: 3 });
    P(m, 'dirtpile', 50, 39);
    look(m, 50, 39, `A pile of dirt with three concrete eggs in it. One egg is cracked open. There's a golf ball inside. It's glued in. You tried.`);
    P(m, 'flagpole', 41, 36, { colors: ['#5a9ad0'] });
    look(m, 41, 36, `The Hole 12 flag. The cup is guarded, very seriously, by a man named Greg.`);
    sign(m, 38, 35, `HOLE 12: GERTRUDE'S GARDEN. PAR 3. THE DINOSAUR IS NOT AN OBSTACLE. THE DINOSAUR IS A FRIEND. PUTT ACCORDINGLY.`);
    m.npc('bonus_golf_greg', 42, 38, {
      look: LOOKS.dad, dir: 'up',
      talk: function* (g) {
        if (g.flag('bonus.golf.done')) {
          yield g.say('Greg', [`My son called. Just now. On the pay phone. He's thirty. He said, "Dad, are you still at the mini-golf?"`,
            `I said yes. He said, "Did you finish the hole?" I said not yet. He said, "Okay. Love you." ...Stroke forty-one thousand and six. I'll get it.`]);
          return;
        }
        if (!g.flag('bonus.golf.metGreg')) {
          g.set('bonus.golf.metGreg');
          yield g.say('Greg', [`Shh. Shh shh. I'm lining it up.`, `...`, `...Okay, I lost it. That's fine. Hi. Greg. I'm on Hole 12.`,
            `I've been on Hole 12 since August 2016. Family outing. The kids finished. My wife finished. Everyone went to the car. I said, "I'll be right there."`,
            `Stroke forty-one thousand and four. I'm close. I can feel it. I've been able to feel it for nine years.`]);
          yield* chime(g, 'shelly', `Some things take a while.`);
          yield g.say('Greg', `Thank you. Finally, somebody gets it. Is that a turtle? You get it.`);
          return;
        }
        yield g.say('Greg', g.random([
          `Forty-one thousand and five. Lipped out. Gertrude saw. She won't say anything. That's what I like about Gertrude.`,
          `People ask, "Greg, why not just pick the ball up and drop it in?" And I say: then what was it all for.`,
          `The Captain on Hole 18 does his show every fifteen minutes. I've heard it 300,000 times. I could do it. I won't. It's his.`,
          `My kids are grown. My son's an accountant. My daughter does something with boats. I'm on Hole 12. Everybody's where they need to be.`,
        ]));
      },
    });
    m.present(51, 35, 'burrito', 'bonus.golf.b2');
    scatter(m, ['flowers', 'daisies', 'tuft', 'clover'], [[39, 39], [44, 35], [48, 40], [52, 37], [37, 40]]);
    P(m, 'bush', 52, 40, { seed: 11 }); P(m, 'fern', 37, 41);
    m.enemy('bonus_golf_mole', 48, 36, { encounter: 'bonus_golf_paper', wander: 2 });

    // ---------------- HOLE 14: THE WATER HAZARD (east, south of the moat) — Cousin Gordon
    P(m, 'dock', 49, 30, { dx: -8, dy: -16, solid: false });
    for (const [x, y] of [[42, 27], [44, 30], [47, 27], [49, 29], [41, 29], [46, 29]]) P(m, 'lilypad', x, y, { solid: false, seed: x + y });
    for (const [x, y] of [[38, 26], [39, 31], [51, 26], [52, 29], [50, 32], [40, 25]]) PA(m, ['cattails', 'reeds'], x, y, { solid: false, seed: x * y });
    sign(m, 36, 27, `HOLE 14: THE WATER HAZARD. PAR 3. This is the hole. The whole thing. The pond IS the hole. GOOD LUCK.`);
    m.npc('bonus_golf_gordon', 37, 28, {
      critter: 'turtle_small', dir: 'right',
      talk: function* (g) {
        if (g.flag('bonus.golf.ball2')) {
          const gift = g.state.flags['bonus.golf.gordonGift'];
          yield g.say('Gordon', g.random([
            `...Shelly. Still here. Still sitting on the balls. Two thousand nine hundred and ninety-nine now. I noticed.`,
            gift === 'Blue Slushie' ? `The slushie was good. My tongue is blue. I'm going to be blue for a while. I've earned it.` : `The ${gift || 'cold thing'} was good. Cold. I'd forgotten cold. I'm going to think about it for about a decade.`,
            `Tell your mother I said hello. Don't tell her where I live. She'll send soup.`,
          ]));
          return;
        }
        if (!g.flag('bonus.golf.metGordon')) {
          g.set('bonus.golf.metGordon');
          yield g.say(null, `A small, very old turtle is sunning himself on a rock at the edge of the water hazard. Under him, and the rock, and most of the pond, are golf balls.`);
          yield g.say('Shelly', `...Gordon.`);
          yield g.say('Gordon', `...Shelly.`);
          yield g.wait(1.2);
          yield g.say('Gordon', `You look well.`);
          yield g.say('Shelly', `I'm a rock, basically.`);
          yield g.say('Gordon', [`Ha. Same. Cousin Gordon. I live in the water hazard. Moved in 1998. Never moved out. The golf balls keep coming.`,
            `About three thousand of them down there. I sit on them. It's a whole thing. You sit on something long enough, it becomes your position.`]);
          yield* chime(g, 'hazel', `That's not hoarding. That's a CACHE. Three thousand. Shelly, your cousin is my hero.`);
        }
        yield g.say('Gordon', `You need a ball? I could part with one. It's warm in the pond these days, though. Has been since 2009. If you had something cold... I'd think about it.`);
        const offer = [['bonus_golf_slushie', 'Blue Slushie'], ['juice', 'Juice'], ['sundae', 'Sundae'], ['coffee', 'Coffee']].filter(([id]) => g.has(id));
        if (!offer.length) {
          yield g.say('Gordon', `The snack bar on the front nine sells slushies. Blue ones. I've seen them go by in the water. Never had one on purpose.`);
          return;
        }
        const i = yield g.ask('Give Gordon something?', offer.map(o => o[1]).concat(['Nothing']));
        if (i >= offer.length) { yield g.say('Gordon', `That's fine. I'll be here. I'm always here. The pond is very consistent.`); return; }
        const [id, nm] = offer[i];
        if (id === 'coffee') { yield g.say('Gordon', `...That's hot, Shelly. I said cold. You were always like this. Thanksgiving 1987, you brought soup to a picnic.`); return; }
        g.take(id);
        yield g.say(null, `Gordon accepted the ${nm} with great dignity and a little slurping.`);
        yield g.say('Gordon', `...Oh, that's cold. Oh, that's wonderful. Here. One ball. Don't tell the crow. The crow thinks it's in charge of the balls.`);
        const ok = yield g.give('bonus_golf_ball');
        if (ok) { g.set('bonus.golf.ball2'); g.set('bonus.golf.gordonGift', nm); } else g.give(id, 1, { silent: true });
      },
    });
    m.npc('bonus_golf_frog', 46, 32, {
      critter: 'frog', solid: false,
      talk: function* (g) { yield g.say(null, `A frog sitting on a golf ball like it's a throne. It looks at you as if you're interrupting a meeting.`); },
    });
    // decorative water critters (they live IN the pond; examine them from the south shore)
    m.npc('bonus_golf_koi', 44, 29, { critter: 'koi', solid: false, wander: 0 });
    m.check(43, 31, function* (g) {
      yield g.say(null, `A koi as big as a loaf of bread, circling slowly out in the middle. A former carnival prize. It won.`);
      yield* chime(g, 'pip', `Koi are worth a LOT of money, Shelly. That's not a plan. That's just a fact I carry around.`);
    }, { w: 3 });
    // running gag: the retainer (paid off by the mall claw-machine kid)
    m.check(47, 31, function* (g) {
      if (g.flag('bonus.golf.retainer')) {
        yield g.say(null, `The spot where the retainer was. The water hazard looks a little emptier. Approximately one retainer emptier.`);
        return;
      }
      yield g.say(null, `A retainer glints at the bottom of the water hazard. It has a dinosaur sticker. Somewhere, somebody's mom is going to be SO calm about this.`);
      const r = yield g.ask('Fish it out?', ['Fish it out', 'Leave it']);
      if (r !== 0) { yield g.say(null, `You leave the retainer where it is. It has been through enough.`); return; }
      g.set('bonus.golf.retainer');
      yield g.say(null, [`Shelly reached in, very slowly, and came out with the retainer. It's pink. It's tiny. It has seen things.`,
        `You don't have a case for it. You wrap it in a scorecard and put it somewhere safe. Somewhere, a kid is about to have a very good day.`]);
      yield* chime(g, 'hazel', `We're keeping it? We're keeping it. It's evidence. Of what, I don't know. That's what makes it evidence.`);
      yield* chime(g, 'spike', `Carrying a stranger's retainer around. This is where my career has led me.`);
    }, { w: 2 });
    P(m, 'rock', 37, 29, { size: 1.1 }); P(m, 'rock', 52, 31);
    m.present(52, 25, 'energy', 'bonus.golf.b5');
    m.enemy('bonus_golf_hazard', 40, 32, { encounter: 'bonus_golf_mowing', wander: 2 });

    // ---------------- south moat bank (between the moat and the water hazard)
    scatter(m, ['tuft', 'clover', 'flowers', 'daisies', 'pebbles'], [[31, 22], [38, 22], [42, 23], [46, 22], [50, 22], [53, 24], [35, 23]]);
    P(m, 'bush', 53, 22, { seed: 14 }); P(m, 'rock', 44, 22, { size: 0.9 });
    P(m, 'bucket', 40, 23);
    look(m, 40, 23, `A range bucket labeled "BALLS - BACK NINE." It is empty. A single black feather is stuck to the rim. Kenneth has been here.`);
    m.npc('bonus_golf_chipmunk', 49, 24, { critter: 'chipmunk', wander: 2, talk: function* (g) {
      yield g.say(null, `A chipmunk with both cheeks full of something round and dimpled. It is not food. The chipmunk is aware. The chipmunk has made a choice.`);
      yield* chime(g, 'hazel', `Respect. Absolute respect. Don't swallow it, buddy.`);
    } });
    // a kite tree between the lagoon and Grandma's cottage
    P(m, 'kitetree', 37, 6, { seed: 21 });
    look(m, 37, 6, `A tree with a kite stuck in it. Stuck in the kite: a golf ball. Stuck to the golf ball: a note reading "HOLE 16 IS THAT WAY." Someone gave up, but helpfully.`);

    // ---------------- south rough: a lost mower, scattered stuff
    m.enemy('bonus_golf_mower', 47, 23, { encounter: 'bonus_golf_mowing', wander: 3 });
    P(m, 'leafpile', 33, 23, { solid: false }); P(m, 'leaves', 20, 31, { solid: false });
    P(m, 'skateboard', 19, 33, { solid: false });
    look(m, 19, 33, `A kid's skateboard with a sticker that says "PUTT-PUTT PURGATORY: I SURVIVED HOLE 18." It's the only merch left. It's not for sale. You ask anyway, in your heart.`);
    P(m, 'birdbath', 35, 31);
    look(m, 35, 31, `A birdbath shaped like a golf ball on a tee. The water is clear. Somebody still fills it. Probably Tanner.`);

    // ---------------- HOLE 13: CASTLE PUTTSWORTH (the moat + drawbridge)
    gate(m, 'fence', 27, 21, 2, s => !s.flag('bonus.golf.loop'));
    P(m, 'pallet', 27, 21, { dx: 8, solid: false, when: s => s.flag('bonus.golf.loop') });
    m.check(27, 21, function* (g) {
      if (g.flag('bonus.golf.loop')) { yield g.say(null, `The drawbridge is down. It creaks pleasantly underfoot, like a porch.`); return; }
      yield g.say(null, [`The drawbridge of Castle Puttsworth is UP. Across the moat, just inside the gate, you can see the big red lever that lowers it.`,
        `There is no way to reach the lever from here. A small sign on this side: "LEVER OPERATED BY BALL (SEE HOLE 11)."`]);
      yield* chime(g, 'spike', `A moat. At a mini-golf course. Somebody in 1991 had a vision and no one stopped them.`);
    }, { w: 2, h: 2 });
    sign(m, 25, 23, `HOLE 13: CASTLE PUTTSWORTH. PAR 4. DRAWBRIDGE OPERATED BY LEVER (INSIDE). THE LEVER IS INSIDE. YOU ARE OUTSIDE. THAT'S THE HOLE.`);
    P(m, 'house', 23, 18, { w: 4, wall: '#b4b0c8', roof: '#8a5ab0', door: '#6a4030', shutter: '#8a5ab0' });
    P(m, 'house', 32, 18, { w: 4, wall: '#b4b0c8', roof: '#8a5ab0', door: '#6a4030', shutter: '#8a5ab0' });
    m.solid(21, 16, 5, 3); m.solid(30, 16, 5, 3);
    P(m, 'flagpole', 22, 14, { colors: ['#8a5ab0', '#f2c43a'] });
    P(m, 'flagpole', 33, 14, { colors: ['#8a5ab0', '#f2c43a'] });
    look(m, 22, 18, `A castle tower made of painted plywood and ambition. A tiny window at the top has a cardboard princess in it. She's been waiting for a hole-in-one since 1991.`, { w: 2 });
    look(m, 31, 18, `The other castle tower. Its window has a cardboard dragon in it. The princess and the dragon have been looking at each other across the gate for thirty years. It's very romantic, if you think about it, which you shouldn't.`, { w: 2 });
    // the lever, visible across the moat
    P(m, 'hydrant', 26, 18, { color: '#e04a50' });
    look(m, 26, 18, `The drawbridge lever. Big and red. Under it, a dent the exact shape of a ball. Or of a turtle. Or of a hedgehog.`);
    P(m, 'flagpole', 29, 17, { colors: ['#e04a50'] });
    look(m, 29, 17, `The Hole 13 cup, in the castle courtyard. There's a little "YOU MADE IT!" banner over it. You did make it. You feel this.`);
    scatter(m, ['flowers', 'gardenbed'], [[21, 19], [34, 19]]);
    // the moat's resident
    m.npc('bonus_golf_moatduck', 12, 21, { critter: 'duck_swim', solid: false, wander: 0 });
    m.check(11, 21, function* (g) {
      yield g.say(null, `A duck paddling around the moat like she owns it. She does not. Nobody owns it. The deed is in a drawer somewhere.`);
      yield* chime(g, 'quack', `...Hi. Hello. You're doing great. The moat looks good on you.`);
    }, { w: 3 });
    m.enemy('bonus_golf_scab', 20, 24, { encounter: 'bonus_golf_gnomes', wander: 2 });

    // ---------------- NORTH OF THE MOAT ----------------
    // bench + phone before the ship
    m.bench(33, 14);
    m.phone(20, 14);
    P(m, 'lamp', 19, 15); P(m, 'lamp', 36, 14);

    // ---------------- HOLE 15: MOUNT PAR-SUVIUS (north-west) — cup 1
    P(m, 'dirtpile', 9, 11);
    for (const [x, y] of [[7, 10], [12, 10], [8, 12], [11, 12]]) P(m, 'crystal', x, y, { color: '#e8783a' });
    P(m, 'glowshroom', 6, 8, { solid: false }); P(m, 'glowshroom', 13, 8, { solid: false });
    m.check(9, 11, function* (g) {
      yield g.say(null, [`HOLE 15: MOUNT PAR-SUVIUS. A volcano made of dirt, chicken wire and orange crepe paper. A little motor inside used to make it rumble.`,
        `A placard: "DORMANT SINCE 2014 (BREAKER TRIPPED)." The "lava" crystals are painted rocks. The glowing mushrooms are real. Nobody knows how. Nobody asks.`]);
      yield* chime(g, 'pip', `If we restart the volcano we could charge admission. To the volcano. Separately. I'm just brainstorming. It's a brainstorm.`);
    }, { w: 2 });
    P(m, 'flagpole', 9, 14, { colors: ['#e8783a'] });
    m.check(9, 14, cupScript(1));
    sign(m, 4, 15, `HOLE 15: MOUNT PAR-SUVIUS. PAR 3. WARNING: VOLCANO. (DECORATIVE.) (MOSTLY.)`);
    m.present(13, 5, 'sundae', 'bonus.golf.b3');
    m.npc('bonus_golf_caddy', 13, 16, {
      enemyArt: 'gnome', dir: 'up',
      talk: function* (g) {
        if (g.flag('bonus.golf.done')) { yield g.say('Gnome Caddy', `You finished the course. I carried nothing. I've never carried anything. Caddying is a state of mind. Good work out there.`); return; }
        yield g.say('Gnome Caddy', [`Gnome caddy. Non-union. Sympathetic to the strike, though. Very sympathetic. I wear a little pin about it, under my hat, where nobody can see it.`,
          `Hole 15 tip: the volcano cup's on the south side. Putt from the path. Gently. The volcano is sensitive. It's been through a lot. The breaker.`]);
        yield* chime(g, 'spike', `"Sympathetic, but non-union." That's the most suburban sentence I've heard in my life.`);
      },
    });
    scatter(m, ['mushroom', 'tuft', 'clover', 'fern'], [[4, 6], [5, 12], [13, 15], [3, 10], [15, 9]]);
    P(m, 'rock', 4, 8); P(m, 'stump', 15, 16);
    m.enemy('bonus_golf_mole', 12, 14, { encounter: 'bonus_golf_paper', wander: 2 });

    // ---------------- THE FLAMINGO BOOK CLUB (north, between 15 and the ship)
    P(m, 'picnicblanket', 17, 7, { solid: false });
    P(m, 'papers', 17, 6, { solid: false });
    const FLAMINGOS = [
      [16, 5, `Flamingo #1 (Linda, president): "We're on The Old Man and the Sea. We've been on it since 2016. Nobody wants to be the first to say they didn't finish it."`],
      [18, 5, `Flamingo #2 (Pat): "I think the fish is a metaphor." Flamingo #2 has been saying this every meeting for nine years. Flamingo #2 is right, technically.`],
      [15, 7, `Flamingo #3 (Deb): "I just come for the snacks." There are no snacks. There have never been snacks. Deb knows. Deb comes anyway.`],
      [19, 7, `Flamingo #4 (Carol): "Next month I'd like us to try something lighter." Carol has proposed this every month. The vote is always 4 to 1.`],
      [17, 9, `Flamingo #5 (Rhonda, new member, joined 2019): "Are we... are we ever going to start a new book?" The other flamingos do not look at Rhonda.`],
    ];
    for (const [x, y, t] of FLAMINGOS) { P(m, 'flamingo', x, y); look(m, x, y, t); }
    sign(m, 19, 10, `FLAMINGO BOOK CLUB. MEETS: ALWAYS. CURRENT BOOK: "THE OLD MAN AND THE SEA." (STILL.) NEW MEMBERS WELCOME. (NOT REALLY.)`);
    m.check(17, 6, function* (g) {
      yield g.say(null, `A paperback of The Old Man and the Sea, bloated from nine years of dew, with a bookmark on page 6.`);
      yield* chime(g, 'quack', `...I read it. At the library, through the window. The fish doesn't make it. I'm not going to tell them.`);
    });
    m.enemy('bonus_golf_flamingo', 16, 11, { encounter: 'bonus_golf_flock', wander: 2 });

    // ---------------- HOLE 16: GRANDMA'S COTTAGE (north-east) — cup 2
    const cottage = P(m, 'house', 45, 8, { w: 5, wall: '#f4c4d0', roof: '#5a9ad0', door: '#f2c43a', shutter: '#f6f0e2' });
    if (!cottage) m.solid(43, 6, 5, 3);
    m.check(44, 8, cupScript(2), { w: 3 });
    P(m, 'flagpole', 47, 10, { colors: ['#f4a2c2'] });
    look(m, 47, 10, `The Hole 16 flag, by Grandma's front step. The cup is the front door. You putt through the door. Grandma doesn't know you're coming.`);
    sign(m, 40, 10, `HOLE 16: GRANDMA'S COTTAGE. PAR 3. PUTT THROUGH THE DOOR. WIPE YOUR FEET. SHE JUST VACUUMED. (1991.)`);
    P(m, 'gardenbed', 41, 5); P(m, 'birdbath', 50, 10); P(m, 'flowerpot', 43, 10); P(m, 'flowerpot', 48, 10);
    P(m, 'laundryline', 51, 6);
    look(m, 51, 6, `A laundry line with one fiberglass cardigan on it. It has been drying since 1991. It is not going to get any drier.`);
    P(m, 'chair', 42, 10, { color: '#8a5a3c' });
    look(m, 42, 10, `A rocking chair on Grandma's porch, rocking very slightly in no wind at all. You decide that's charming and not anything else.`);
    m.present(52, 4, 'sports_socks', 'bonus.golf.b4');
    P(m, 'birdhouse', 39, 6);
    look(m, 39, 6, `A birdhouse shaped like a smaller Grandma's Cottage. Inside, an even smaller cup. Someone went too far on Hole 16.`);
    m.npc('bonus_golf_rabbit', 49, 11, { critter: 'rabbit', wander: 2, talk: function* (g) { yield g.say(null, `A rabbit is eating the decorative lettuce in Grandma's garden. The lettuce is plastic. The rabbit doesn't care. It's about the ritual.`); } });

    // ---------------- HOLE 17: THE GAUNTLET (east, north of the moat) — cup 3
    P(m, 'sandbags', 41, 15); P(m, 'sandbags', 45, 17);
    P(m, 'barrel', 43, 14, { color: '#e04a50' }); P(m, 'barrel', 47, 15, { color: '#5a9ad0' });
    P(m, 'conestack', 44, 16); P(m, 'conestack', 48, 17);
    P(m, 'crate', 49, 14);
    P(m, 'flagpole', 51, 16, { colors: ['#50a060'] });
    m.check(51, 16, cupScript(3));
    m.check(50, 16, cupScript(3));
    sign(m, 39, 13, `HOLE 17: THE GAUNTLET. PAR 6. NOBODY HAS EVER MADE PAR. A FAMILY FROM OHIO GOT A 2 IN 2004 AND WE HAVE NEVER RECOVERED.`);
    look(m, 43, 14, `A barrel with "OBSTACLE" stenciled on it. Then, smaller: "SORRY."`);
    look(m, 44, 16, `A stack of traffic cones. They were a speed bump until somebody got bored. Then a pyramid. Now they're just tired.`);
    look(m, 49, 14, `A crate labeled "SPARE GAUNTLET." There is no spare gauntlet. There's a juice box from 2004. Ohio, probably.`);

    // Kenneth the crow — ball 3
    P(m, 'bin', 35, 18);
    m.npc('bonus_golf_kenneth', 36, 18, {
      critter: 'crow', dir: 'left',
      talk: function* (g) {
        if (g.flag('bonus.golf.ball3')) {
          yield g.say('Kenneth', g.random([`CAW. (We're square. Square is a shape. I don't like it. But we're square.)`,
            `CAW. (I've already started a new collection. Bottle caps. Don't look at it.)`,
            `CAW CAW. (The turtle gave you one too? The turtle's a hoarder. I'm a collector. There's a difference. I can't explain it.)`]));
          return;
        }
        yield g.say(null, `A crow is perched on a bin with a golf ball held tight in one foot. It looks at you the way a jeweler looks at a teenager.`);
        yield g.say('Kenneth', `CAW. (Kenneth. Course Crow. This is my ball. I've collected four thousand one hundred and eighteen of them. This is my favorite. It's pink.)`);
        yield* chime(g, 'hazel', `You can't just TAKE things and call it collecting. ...Okay I do that. I do exactly that. Carry on. Actually no, we need the ball.`);
        const r = yield g.ask('Kenneth', `CAW? (You want it? Make an offer.)`, ['Offer something shiny (20 coins)', 'Challenge him for it', 'Leave him be']);
        if (r === 0) {
          if (g.state.coins < 20) { yield g.say('Kenneth', `CAW. (That's not enough shiny. I can count shiny. It's all I can count.)`); return; }
          g.coins(-20);
          yield g.say(null, `You set twenty coins on the bin, one at a time. Kenneth watched every single one land.`);
          yield g.say('Kenneth', `CAW... CAW. (...Deal. Don't tell the others. They'll think I've gone soft.)`);
        } else if (r === 1) {
          yield g.say('Kenneth', `CAW!! (Fine! You and me! And my associates, who are flamingos, for some reason!)`);
          const b = yield g.battle('bonus_golf_lawn', { canLose: true });
          if (b === 'lose') { g.heal(); yield g.say('Kenneth', `CAW. (Ha. Come back when you're shinier.) Kenneth flew a small victory lap and landed on the bin again.`); return; }
          if (b === 'run') return;
          yield g.say('Kenneth', `caw. (...Okay. That was fair. That was a fair scuffle. Take it. Take the pink one.)`);
        } else { yield g.say('Kenneth', `CAW. (Smart. Leaving is smart. Most people don't leave. They try to grab. Nobody grabs Kenneth.)`); return; }
        const ok = yield g.give('bonus_golf_ball');
        if (ok) g.set('bonus.golf.ball3');
      },
    });
    m.enemy('bonus_golf_crow', 41, 12, { encounter: 'bonus_golf_lawn', wander: 2 });

    // ---------------- HOLE 18: CAPTAIN MULLIGAN'S REVENGE (the pirate ship, top centre)
    // the Bogey Roger (pirateship prop; door {x:0,w:16} sits on tile 27). Fallback: a brown house + flagpoles.
    const ship = PA(m, ['pirateship', 'house'], 27, 8, { w: 5, wall: '#8a5a3c', roof: '#3a3850', door: '#4a2a1a', shutter: '#2a2030' });
    if (!ship) m.solid(25, 5, 5, 4);
    if (ship && ship.name !== 'pirateship') {
      P(m, 'flagpole', 26, 5, { colors: ['#2a2030', '#f6f0e2'] });
      P(m, 'flagpole', 29, 5, { colors: ['#2a2030', '#e04a50'] });
    }
    // the hull's collision ends just above row 9, so the door warp is the top plank tile (lined up with the door)
    m.warp(27, 9, 1, 1, 'bonus_minigolf_ship', 'entrance');
    m.spawn('fromShip', 27, 11, 'down');
    gate(m, 'chain', 27, 12, 1, s => !s.flag('bonus.golf.plank'));
    m.check(27, 11, function* (g) {
      if (g.flag('bonus.golf.plank')) return;
      yield g.say(null, [`The pirate ship's gangplank is chained up. A wooden sign hangs from the chain:`,
        `"THE CAPTAIN WILL RECEIVE VISITORS WHEN HOLES 15, 16 AND 17 HAVE BEEN COMPLETED. THEM'S THE RULES. — MGMT (THE CAPTAIN)"`]);
      const done = [1, 2, 3].filter(i => g.flag('bonus.golf.cup' + i)).length;
      if (done) yield g.say(null, `(${done} of 3 cups complete.)`);
    }, { h: 2 });
    // two little piers (walkable) with barrels, either side of the gangplank
    m.rect(T.WOOD, 20, 10, 3, 3); m.rect(T.WOOD, 33, 10, 3, 3);
    for (const [x, y, c] of [[21, 10, '#8a5a3c'], [22, 10, '#6a4030'], [34, 10, '#8a5a3c']]) P(m, 'barrel', x, y, { color: c });
    P(m, 'crate', 35, 10);
    look(m, 21, 10, `A barrel stenciled "GROG." Inside: root beer syrup that has become something else. Something powerful. Do not.`);
    look(m, 34, 10, `A barrel labeled "CANNONBALLS." It's full of golf balls. Old ones. Every single one has a tiny skull drawn on it in Sharpie. These are the Captain's. You leave them alone. Some things are sacred.`);
    const shipLook = function* (g) {
      yield g.say(null, [`The Bogey Roger. Plywood hull, two coats of brown paint, one coat of optimism. It has never once floated.`,
        `It sits in eighteen inches of lagoon and calls it the high seas. The sail has a patch on it shaped like Ohio. Nobody will say why.`]);
      yield* chime(g, 'quack', `...I could float it. I could float that. I won't. But I could.`);
    };
    m.check(23, 9, shipLook, { w: 1, h: 3 });   // from the west pier
    m.check(32, 9, shipLook, { w: 1, h: 3 });   // from the east pier
    sign(m, 25, 13, `HOLE 18: CAPTAIN MULLIGAN'S REVENGE. PAR 5. ALL BALLS BECOME PROPERTY OF THE CAPTAIN. SHOWS EVERY 15 MINUTES.`);
    for (const [x, y] of [[23, 7], [31, 8], [24, 4], [32, 5]]) P(m, 'lilypad', x, y, { solid: false, seed: x * 3 + y });
    m.npc('bonus_golf_firstmate', 29, 13, {
      enemyArt: 'pigeon', dir: 'left',
      talk: function* (g) {
        if (g.flag('bonus.golf.captain')) { yield g.say('First Mate', `Arr. The Captain's got an audience now. He's been humming. He doesn't have a humming function. He's doing it anyway. I'm proud of him. I'm a pigeon.`); return; }
        yield g.say('First Mate', [`Arr. I'm the First Mate. I'm a seagull.`, `...I'm a pigeon. The Captain needed a seagull. I needed a job. Look, it's a pirate ship at a closed mini-golf. Nobody here is what they say they are.`]);
        if (!g.flag('bonus.golf.plank')) yield g.say('First Mate', `Gangplank's up till the last three holes are sunk. Fifteen, sixteen, seventeen. You'll want balls. The turtle has 'em. The crow has one. The crow won't shut up about it.`);
        else yield g.say('First Mate', `Gangplank's down. Go on up. Be nice to him. He's been doing the show alone for a long time. He's gonna be so excited. Arr.`);
      },
    });
    m.npc('bonus_golf_gull', 35, 12, { critter: 'seagull', wander: 2, talk: function* (g) { yield g.say(null, `An actual seagull. It applied for the First Mate job. It did not get it. It has been here ever since, holding a grudge, which is what seagulls do instead of hobbies.`); } });

    // ---------------- ambient north
    scatter(m, ['tuft', 'clover', 'flowers', 'daisies'], [[24, 16], [31, 17], [36, 13], [17, 15], [25, 18], [53, 8], [42, 18], [50, 13], [46, 13], [52, 12], [39, 17]]);
    // ---- polish: east verge (x53-54), dead-end grass only
    scatter(m, ['flowers', 'tuft', 'daisies', 'clover'], [[53, 4], [54, 9], [53, 14], [54, 24], [52, 30], [54, 33], [53, 39]]);
    PS(m, ['portapotty', 'house'], 54, 27, {});
    look(m, 54, 27, ['A portable toilet. The Back Nine\'s only restroom. A laminated sign: "OUT OF ORDER BY POPULAR REQUEST."', 'Inside, faintly, a recorded voice says "Yarr." Nobody knows how it got wired in here. Nobody is going to check.']);
    PS(m, ['conestack', 'crate'], 54, 37, {});
    look(m, 54, 37, 'A pyramid of traffic cones, slowly losing its shape. Eight years ago it was a pyramid. Now it is more of a suggestion. Soon it will be a pile, and then a memory.');
    look(m, 54, 24, 'Wildflowers, growing in the shape of a golf ball someone lost here in 2015. Nature is healing. Nature is also keeping score.');
    scatter(m, ['tuft', 'daisies'], [[53, 35], [50, 41], [54, 40]]);
    PS(m, ['sunflower', 'flowers'], 54, 6, {});
    look(m, 54, 6, 'A sunflower that seeded itself in 2017 and has come back every year since. The only thing on the course with a perfect attendance record.');
    P(m, 'hose', 52, 18, { solid: false });
    look(m, 52, 18, `A garden hose coiled into the shape of the number 17. Somebody cared, once, a lot.`);
    P(m, 'bush', 36, 3, { seed: 3 }); P(m, 'bush', 19, 3, { seed: 6 }); P(m, 'pine', 53, 18, { seed: 9 });

    // ---------------- random enemies (off the main walk)
    m.spawns([{ x: 3, y: 15, w: 10, h: 3 }, { x: 39, y: 22, w: 14, h: 2 }, { x: 16, y: 29, w: 4, h: 4 }, { x: 4, y: 5, w: 8, h: 3 }],
      [['bonus_golf_flamingo', 3], ['bonus_golf_crow', 2], ['bonus_golf_scorecard', 2], ['bonus_golf_mole', 2], ['bonus_golf_mower', 1], ['bonus_golf_scab', 1]], 4);

    m.onEnter(function* (g) {
      if (!g.flag('bonus.golf.backSeen')) {
        g.set('bonus.golf.backSeen');
        yield g.say(null, [`THE BACK NINE. A moat. A castle. A volcano. A pirate ship sitting in a lagoon at the far end, flying a flag that's mostly holes.`,
          `Somewhere out on the water, a recorded voice says "Yarr" and then, after a pause, "Yarr" again.`]);
        yield* chime(g, 'spike', `Nine more holes. I spent my whole career avoiding themed restaurants and now I'm inside one that has a volcano.`);
      }
    });
  },
});

// ===================================================================== MAP — THE PIRATE SHIP (Hole 18)
// give with a proper-noun item name ("got Captain Mulligan's Putter!", not "got the Captain...")
function* giveNamed(g, id, flag) {
  const ok = yield g.give(id, 1, { silent: true });
  const who = g.name(g.state.party[0]);
  if (ok) { if (flag) g.set(flag); yield g.say(null, `${who} got ${ITEMS[id]?.name || id}!`); }
  else yield g.say(null, `${who} couldn't carry ${ITEMS[id]?.name || id}... the bag is full. (Make some room and come back.)`);
  return ok;
}
function* mulliganTalk(g) {
  if (g.flag('bonus.golf.captain')) {
    if (!g.flag('bonus.golf.reward')) {
      yield g.say('Captain Mulligan', `Arr! Me audience returns! I owe ye a treasure, I do. Make room in yer bag, me hearties!`);
      yield* giveNamed(g, 'bonus_golf_putter', 'bonus.golf.reward');
      return;
    }
    yield g.say('Captain Mulligan', g.random([
      `Arr! Welcome back, me audience! I've cut the show down to ninety seconds. Tighter. Punchier. All killer. Mostly Yarr.`,
      `Ye'll be leavin' a review, aye? Somewhere? Anywhere? On a napkin? I'd take a napkin.`,
      `Greg on Hole 12 waved at me today. Nine years and he's never waved. I think the whole course feels different now. Lighter. Like a show that ended properly.`,
      `I've been workin' on a new bit. "Why did the pirate go to the mini-golf?" ...I haven't got the end. I've got nine more years. I'll find it.`,
    ]));
    const r = yield g.ask('Captain Mulligan', `How would ye rate the show, me hearty?`, ['Five stars', 'Four stars', 'It was a show', 'Arr']);
    const back = [
      `FIVE?! *creak* ...Polly. Polly, write that down. Polly can't write. Remember it, Polly.`,
      `Four! Four's honest. Four means there's room to grow. I'm a robot. I don't grow. But I could try.`,
      `"It was a show." Aye. It WAS a show. That's all I ever wanted it to be.`,
      `ARR! ...Arr. Arr arr. We understand each other perfectly.`,
    ];
    yield g.say('Captain Mulligan', back[r] || back[2]);
    return;
  }
  if (!g.flag('bonus.golf.metMulligan')) {
    g.set('bonus.golf.metMulligan');
    yield g.say(null, `At the far end of the cabin, on a tiny stage, an animatronic pirate stands under a single working spotlight. He's mid-gesture. He's been mid-gesture for a long time.`);
    yield g.say('Captain Mulligan', `Yarr, ye've found me treasure— Yarr, ye've found me treas— Yarr, ye've f— Yarr.`);
    yield g.shake(0.3);
    yield g.say(null, `*CLUNK.* His head turned toward you with the sound of a car door from the 1980s. His eyes lit up. Both of them. One of them a little late.`);
    yield g.say('Captain Mulligan', [`...AUDIENCE DETECTED.`, `...`, `...Oh. Oh my stars and barnacles. An AUDIENCE. A real one. With faces.`,
      `Nine years. Nine years I've done this show every fifteen minutes for a lagoon. The lagoon's a tough crowd. The lagoon never laughs.`,
      `Sit down! Sit down, sit down, the show's about to start! It's about to start in— *checks wrist, which has no watch* —now! It's starting NOW!`]);
    yield* chime(g, 'shelly', `We have time.`);
    yield* chime(g, 'quack', `...He's so happy. Oh no. Oh no, I'm going to cry at a robot.`);
  }
  const r = yield g.ask('Captain Mulligan', `Will ye watch the show?`, ['Watch the show', 'Not right now']);
  if (r !== 0) {
    yield g.say('Captain Mulligan', `Aye... aye, that's alright. The next show's in fifteen minutes. And the one after that. There's always a show. That's the problem with me.`);
    return;
  }
  yield g.music('none');
  yield g.say(null, `The spotlight swung around. A tape deck somewhere clicked on. Waves. Gulls. A single accordion.`);
  yield g.say('Captain Mulligan', [`YARR! Welcome aboard the Bogey Roger, ye landlubbers! I be Captain Mulligan, scourge of the Back Nine!`,
    `Many a putter has sailed these waters, seekin' me legendary treasure: the HOLE-IN-ONE!`,
    `But no scurvy dog has ever bested me! For I am— I am— I am—`]);
  yield g.shake(0.5);
  yield g.flash('#ffe080');
  yield g.say('Captain Mulligan', [`I AM— *bzzt* —EN GARDE! THE SHOW HAS ENTERED: DUEL MODE!`, `(...Oh! Oh, this is the part I've never gotten to! Nobody's ever stayed for the duel! HAVE AT YE!)`]);
  if (g.inParty('spike')) yield g.say('Spike', `He's having the best day of his life and we're about to scuffle with him. Fine. Let's give him a show.`);
  const res = yield g.battle('bonus_golf_mulligan', { canLose: true });
  if (res === 'lose') {
    g.heal();
    yield g.say('Captain Mulligan', [`INTERMISSION! *creak* Take five, me hearties. Grab a slushie. Stretch yer legs.`,
      `The second act's better. I've been rehearsin' it for nine years. In me head. Come back when ye're ready. I'll be here. I'm bolted down.`]);
    yield g.say(null, `(Everyone feels rested. The Captain hums the intermission music, badly, on purpose.)`);
    return;
  }
  if (res !== 'win') return;
  g.set('bonus.golf.captain');
  yield g.music('minigolf');
  yield g.say('Captain Mulligan', [`*creak*... Arr. Ye've bested me. Ye've bested Captain Mulligan, in his own show.`,
    `...Which means. Which means I get to do the ENDING.`]);
  yield g.say(null, `The Captain straightened. The spotlight steadied. The tape deck found the right track on the first try, which it had never done before.`);
  yield g.say('Captain Mulligan', [`"And so the brave crew claimed the treasure of the Back Nine — not gold, not jewels, but the greatest treasure of all:`,
    `...a fun afternoon, with friends, at reasonable prices. YARRRRR."`, `...`, `...That's the show.`]);
  yield g.wait(0.5);
  for (const id of g.state.party) yield g.emote(id, '♥', 0.6);
  yield g.say(null, `The party clapped. Shelly clapped very slowly, which is the most a turtle can clap, and it meant a lot.`);
  yield* chime(g, 'hazel', `BRAVO! BRAVO! Encore! No, not encore, we're tired. BRAVO!`);
  yield* chime(g, 'pip', `I'd invest. In the show. I'd take it on tour. I'm going to say this to him later and mean it.`);
  yield* chime(g, 'quack', `(sniff) ...That was beautiful. Was it? It was. It was beautiful.`);
  yield g.say('Captain Mulligan', [`...Applause. *bzzt* I— I don't have a programmed response for applause. I'll... I'll just stand here and feel it.`,
    `...Arr. Ye were me first audience in nine years. Ye deserve a real treasure. Here. Me own putter. Swung it every show since 1991. It's never once hit a ball. Ye'll do better.`]);
  yield* giveNamed(g, 'bonus_golf_putter', 'bonus.golf.reward');
  g.set('bonus.golf.done');
  yield g.toast('★ Putt-Putt Purgatory: course complete!');
}

defineMap('bonus_minigolf_ship', {
  name: 'Hole 18 — The Bogey Roger', w: 20, h: 14, music: 'minigolf', ground: T.WOOD,
  build(m) {
    shell(m, 1, 1, 18, 12, T.WOOD, T.WOOD, 'wood');
    m.rect(T.WOOD, 9, 13, 2, 1);
    m.warp(9, 13, 2, 1, 'bonus_minigolf_back', 'fromShip');
    m.spawn('entrance', 9, 11, 'up');
    m.start(9, 11, 'up');
    // the stage
    m.rect(T.CARPET, 6, 3, 8, 3);
    PA(m, ['rug'], 7, 3, { w: 3, h: 2, color: '#b8383e', solid: false, dx: -8, dy: -16 });
    m.npc('bonus_golf_mulligan', 9, 4, {
      ...(ENEMY_ART_IDS.includes('mulligan') ? { enemyArt: 'mulligan' } : { look: { skin: 'a', hair: '#3a2a20', hairStyle: 'wild', hat: 'beanie', hatColor: '#2a2030', shirt: '#c83a3a', pants: '#2a2030', shoes: '#4a2a1a', coat: true, accent: '#f2c43a', accentStyle: 'vest' } }),
      dir: 'down', talk: mulliganTalk,
    });
    m.npc('bonus_golf_polly', 11, 4, {
      critter: 'parrot', dir: 'left',
      talk: function* (g) {
        if (g.flag('bonus.golf.captain')) { yield g.say('Polly-Gone', `PIECES OF EIGHT. (...It's a pigeon in green paint. It whispers:) "Thanks for staying for the whole show. He really needed that."`); return; }
        yield g.say('Polly-Gone', `SQUAWK. PIECES OF EIGHT. PIECES OF EIGHT.`);
        yield g.say(null, `Up close, the parrot is a pigeon painted green. The paint is a lie. The pigeon knows. It whispers: "Took the job in 2011. For the exposure. Don't tell him."`);
      },
    });
    // stage dressing
    P(m, 'stringlights', 5, 3, { w: 10, colors: ['#e04a50', '#f2c43a', '#5a9ad0'], solid: false, dy: -24 });
    P(m, 'barrel', 5, 5, { color: '#8a5a3c' }); P(m, 'barrel', 14, 5, { color: '#6a4030' });
    P(m, 'crate', 3, 4); P(m, 'crate', 3, 5, { stack: true }); P(m, 'crate', 16, 9);
    look(m, 3, 4, `A crate stenciled "TREASURE (PROP)". Inside: plastic gold coins, a foam crown, and a note: "RETURN PROPS AFTER SHOW. — MGMT." Nobody's returned anything since 2016. Nobody's borrowed anything either.`);
    look(m, 14, 5, `A barrel full of eye patches. Small, medium, large, and one labeled "GREG".`);
    P(m, 'tv', 16, 4);
    look(m, 16, 4, `A tube TV on a cart, playing the show schedule on loop: "NEXT SHOW: 2:15 · 2:30 · 2:45 · 3:00..." The times have been scrolling for nine years. It's always almost showtime.`);
    P(m, 'piano', 3, 8);
    m.check(3, 8, function* (g) {
      yield g.say(null, `A player piano that only knows the first nine notes of a sea shanty. You press a key. It plays the nine notes. Then it waits, hopefully, for someone to know the tenth.`);
      yield* chime(g, 'spike', `I know the tenth. I'm not going to tell it. Some mysteries keep a ship afloat.`);
    });
    P(m, 'table', 13, 9, { color: '#8a5a3c' }); P(m, 'chair', 12, 9); P(m, 'chair', 14, 9);
    look(m, 13, 9, `A table set for a pirate feast: plastic turkey leg, plastic grapes, one real fork. The fork is the most suspicious thing on this ship.`);
    P(m, 'shelf', 5, 9, { color: '#6a4030' });
    look(m, 5, 9, `A bookshelf holding forty copies of Treasure Island, one root beer bottle labeled "GROG," and a stack of comment cards. The comment cards are all blank. Mint condition.`);
    // audience seating: rows of empty chairs facing the stage, centre aisle left clear
    for (const [x, y] of [[6, 7], [7, 7], [11, 7], [12, 7], [6, 8], [7, 8], [11, 8], [12, 8]]) P(m, 'chair', x, y, { color: '#b8383e' });
    look(m, 7, 7, `Audience seating. Eight folding chairs, all facing the stage, all empty. One has a windbreaker draped over it from June 2016. Someone was coming right back.`);
    look(m, 11, 7, `A folding chair with a little plaque: "RESERVED FOR GREG." Greg has never left Hole 12. The Captain keeps it reserved anyway.`);
    for (const x of [4, 15]) PA(m, ['window'], x, 2, { color: '#6a4030', solid: false, dy: 1 });
    look(m, 4, 2, `A porthole. Through it: the lagoon, the castle, and Greg, still on Hole 12, lining it up.`);
    look(m, 15, 2, `A porthole with a tiny sign: "VIEW OF THE SEA." It's a view of the parking lot. You can see the windmill turning.`);
    P(m, 'flagpole', 16, 7, { colors: ['#2a2030', '#f6f0e2'] });
    look(m, 16, 7, `A flagpole flying a checkered racing flag. The Captain calls it "the wheel." Nobody has corrected him in thirty years and nobody is going to start today.`);
    P(m, 'papers', 7, 10, { solid: false });
    look(m, 7, 10, `The show script, all four minutes of it, on a clipboard. The last page has never been dog-eared. It's titled "ENDING (IF ANYONE STAYS)."`);
    m.present(16, 11, 'gold_bowtie', 'bonus.golf.chest');
    P(m, 'cooler', 3, 11);
    look(m, 3, 11, `A cooler marked "CREW SNACKS." Inside: one (1) frozen Blue Slushie, frozen solid since the power went out in 2016 and came back in 2016 and went out again. It is the shape of history.`);
  },
});
